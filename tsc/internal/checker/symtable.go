package checker

import (
	"slices"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
)

// symTableId is a compact 4-byte checker-local handle to either:
//   - 0: nil / empty table
//   - bit 31 == 0: borrowed immutable binder ast.SymbolTable in c.symTables[id]
//   - bit 31 == 1: checker-owned noscan checkerSymTable in c.checkerSymTables[id &^ checkerSymTableBit]
type symTableId uint32

const (
	checkerSymTableBit        symTableId = 1 << 31
	checkerSymTableLinearMax             = 8
	checkerSymIndexPosMask               = uint32(0xfffff)
	checkerSymHashMul                    = 0x9e3779b9
	checkerSymIndexMaxPoolCap            = 256
	checkerSymIndexTagShift              = 20
)

// checkerSymEntry is 8 bytes, zero Go pointers (100% noscan).
// 8 entries fit in one 64-byte CPU cache line.
type checkerSymEntry struct {
	key core.Atom
	sym SymId
}

// checkerSymTable is a checker-owned symbol table with 100% noscan backing slices.
// Entries are kept in insertion order; past checkerSymTableLinearMax entries an
// open-addressing uint32 index packs (tag12 << 20) | (pos+1) so probes reject
// collisions without touching entries[].
type checkerSymTable struct {
	entries []checkerSymEntry
	index   []uint32 // open addressing table of (tag12<<20)|(pos+1); 0 is empty.
}

func newCheckerSymTableWithCapacity(capacity int) checkerSymTable {
	var m checkerSymTable
	if capacity > 0 {
		m.entries = make([]checkerSymEntry, 0, capacity)
		if capacity > checkerSymTableLinearMax && capacity < int(checkerSymIndexPosMask) {
			m.index = make([]uint32, checkerSymTableIndexSizeFor(capacity))
		}
	}
	return m
}

func checkerSymTableIndexSizeFor(n int) int {
	size := 16
	for size*3 < n*4 {
		size *= 2
	}
	return size
}

func (m *checkerSymTable) Len() int {
	return len(m.entries)
}

func (m *checkerSymTable) KeyAtomAt(i int) core.Atom {
	return m.entries[i].key
}

func (m *checkerSymTable) SymAt(i int) SymId {
	return m.entries[i].sym
}

func (m *checkerSymTable) FindAtom(key core.Atom) int {
	entries := m.entries
	if len(m.index) != 0 {
		index := m.index
		mask := uint32(len(index) - 1)
		h := uint32(key) * checkerSymHashMul
		tag := h >> checkerSymIndexTagShift
		for slot := (h ^ (h >> 16)) & mask; ; slot = (slot + 1) & mask {
			p := index[slot]
			if p == 0 {
				return -1
			}
			if p>>checkerSymIndexTagShift == tag {
				if i := int(p&checkerSymIndexPosMask) - 1; entries[i].key == key {
					return i
				}
			}
		}
	}
	for i := range entries {
		if entries[i].key == key {
			return i
		}
	}
	return -1
}

func (m *checkerSymTable) Find(key string) int {
	if len(m.entries) == 0 {
		return -1
	}
	atom, ok := core.LookupAtom(key)
	if !ok {
		return -1
	}
	return m.FindAtom(atom)
}

func (m *checkerSymTable) GetAtom(key core.Atom) SymId {
	if i := m.FindAtom(key); i >= 0 {
		return m.entries[i].sym
	}
	return NoSym
}

func (m *checkerSymTable) Get(key string) SymId {
	if i := m.Find(key); i >= 0 {
		return m.entries[i].sym
	}
	return NoSym
}

func (m *checkerSymTable) LookupAtom(key core.Atom) (SymId, bool) {
	if i := m.FindAtom(key); i >= 0 {
		return m.entries[i].sym, true
	}
	return NoSym, false
}

func (m *checkerSymTable) Lookup(key string) (SymId, bool) {
	if i := m.Find(key); i >= 0 {
		return m.entries[i].sym, true
	}
	return NoSym, false
}

func (m *checkerSymTable) SetAtom(key core.Atom, sym SymId) {
	m.setOrAddAtom(key, sym, true)
}

func (m *checkerSymTable) Set(key string, sym SymId) {
	m.setOrAddAtom(core.InternAtom(key), sym, true)
}

func (m *checkerSymTable) AddIfAbsentAtom(key core.Atom, sym SymId) bool {
	return m.setOrAddAtom(key, sym, false)
}

func (m *checkerSymTable) setOrAddAtom(key core.Atom, sym SymId, replace bool) bool {
	if i := m.FindAtom(key); i >= 0 {
		if replace {
			m.entries[i].sym = sym
		}
		return replace
	}
	i := len(m.entries)
	if cap(m.entries) == 0 {
		m.entries = make([]checkerSymEntry, 0, 2)
	}
	m.entries = append(m.entries, checkerSymEntry{key: key, sym: sym})
	if len(m.index) != 0 && len(m.entries)*4 <= len(m.index)*3 {
		m.insertIndex(key, i)
	} else if len(m.entries) > checkerSymTableLinearMax {
		m.buildIndex()
	}
	return true
}

// appendUniqueAtom appends an entry whose key is guaranteed not yet present.
func (m *checkerSymTable) appendUniqueAtom(key core.Atom, sym SymId) {
	i := len(m.entries)
	if cap(m.entries) == 0 {
		m.entries = make([]checkerSymEntry, 0, 2)
	}
	m.entries = append(m.entries, checkerSymEntry{key: key, sym: sym})
	if len(m.index) != 0 && len(m.entries)*4 <= len(m.index)*3 {
		m.insertIndex(key, i)
	} else if len(m.entries) > checkerSymTableLinearMax {
		m.buildIndex()
	}
}

func (m *checkerSymTable) insertIndex(key core.Atom, i int) {
	mask := uint32(len(m.index) - 1)
	h := uint32(key) * checkerSymHashMul
	slot := (h ^ (h >> 16)) & mask
	for m.index[slot] != 0 {
		slot = (slot + 1) & mask
	}
	m.index[slot] = ((h >> checkerSymIndexTagShift) << checkerSymIndexTagShift) | uint32(i+1)
}

func (m *checkerSymTable) buildIndex() {
	if len(m.entries) >= int(checkerSymIndexPosMask) {
		m.index = nil
		return
	}
	indexLen := checkerSymTableIndexSizeFor(len(m.entries))
	if cap(m.index) >= indexLen {
		clear(m.index)
		m.index = m.index[:indexLen]
	} else {
		m.index = make([]uint32, indexLen)
	}
	for i := range m.entries {
		m.insertIndex(m.entries[i].key, i)
	}
}

func (m *checkerSymTable) Clone() checkerSymTable {
	if len(m.entries) == 0 {
		return checkerSymTable{}
	}
	var clone checkerSymTable
	clone.entries = slices.Clone(m.entries)
	if len(m.entries) > checkerSymTableLinearMax {
		if len(m.index) == checkerSymTableIndexSizeFor(len(m.entries)) {
			clone.index = slices.Clone(m.index)
		} else {
			clone.buildIndex()
		}
	}
	return clone
}

func (m *checkerSymTable) Clear() {
	if len(m.entries) == 0 {
		return
	}
	if len(m.index) != 0 {
		if cap(m.index) <= checkerSymIndexMaxPoolCap {
			clear(m.index)
			m.index = m.index[:0]
		} else {
			m.index = nil
		}
	}
	m.entries = m.entries[:0]
}

// Checker symTableId helpers (bit-31 dispatch between borrowed binder ast.SymbolTable and checkerSymTable).

func (c *Checker) newSymTableId(tbl ast.SymbolTable) symTableId {
	if tbl == nil {
		return 0
	}
	if len(c.symTables) == 0 {
		c.symTables = append(c.symTables, nil)
	}
	id := symTableId(len(c.symTables))
	c.symTables = append(c.symTables, tbl)
	return id
}

func (c *Checker) newCheckerSymTable(capacity int) symTableId {
	idx, slot := c.checkerSymTables.alloc()
	if capacity > 0 {
		*slot = newCheckerSymTableWithCapacity(capacity)
	}
	return checkerSymTableBit | symTableId(idx)
}

func (c *Checker) addCheckerSymTable(tbl checkerSymTable) symTableId {
	if len(tbl.entries) == 0 {
		return 0
	}
	idx, slot := c.checkerSymTables.alloc()
	*slot = tbl
	return checkerSymTableBit | symTableId(idx)
}

func (c *Checker) checkerSymTableAt(id symTableId) *checkerSymTable {
	idx := uint32(id &^ checkerSymTableBit)
	return &c.checkerSymTables.chunks[idx>>arenaChunkShift][idx&arenaChunkMask]
}

func (c *Checker) symTableLen(id symTableId) int {
	if id == 0 {
		return 0
	}
	if id&checkerSymTableBit != 0 {
		return len(c.checkerSymTableAt(id).entries)
	}
	return c.symTables[id].Len()
}

func (c *Checker) symTableFindAtom(id symTableId, key core.Atom) int {
	if id == 0 {
		return -1
	}
	if id&checkerSymTableBit != 0 {
		return c.checkerSymTableAt(id).FindAtom(key)
	}
	return c.symTables[id].FindAtom(key)
}

func (c *Checker) symTableFind(id symTableId, key string) int {
	if id == 0 {
		return -1
	}
	if id&checkerSymTableBit != 0 {
		return c.checkerSymTableAt(id).Find(key)
	}
	return c.symTables[id].Find(key)
}

func (c *Checker) symTableGetAtomId(id symTableId, key core.Atom) SymId {
	if id == 0 {
		return NoSym
	}
	if id&checkerSymTableBit != 0 {
		return c.checkerSymTableAt(id).GetAtom(key)
	}
	return c.symToId(c.symTables[id].GetAtom(key))
}

func (c *Checker) symTableGetAtom(id symTableId, key core.Atom) *ast.Symbol {
	if id == 0 {
		return nil
	}
	if id&checkerSymTableBit != 0 {
		return c.symOf(c.checkerSymTableAt(id).GetAtom(key))
	}
	return c.symTables[id].GetAtom(key)
}

func (c *Checker) symTableGet(id symTableId, key string) *ast.Symbol {
	if id == 0 {
		return nil
	}
	if id&checkerSymTableBit != 0 {
		return c.symOf(c.checkerSymTableAt(id).Get(key))
	}
	return c.symTables[id].Get(key)
}

func (c *Checker) symTableKeyAtomAt(id symTableId, index int) core.Atom {
	if id&checkerSymTableBit != 0 {
		return c.checkerSymTableAt(id).entries[index].key
	}
	return c.symTables[id].KeyAtomAt(index)
}

func (c *Checker) symTableSymIdAt(id symTableId, index int) SymId {
	if id&checkerSymTableBit != 0 {
		return c.checkerSymTableAt(id).entries[index].sym
	}
	return c.symToId(c.symTables[id].SymbolAt(index))
}

func (c *Checker) symTableSymAt(id symTableId, index int) *ast.Symbol {
	if id&checkerSymTableBit != 0 {
		return c.symOf(c.checkerSymTableAt(id).entries[index].sym)
	}
	return c.symTables[id].SymbolAt(index)
}

func (c *Checker) symTableSetAtom(id symTableId, key core.Atom, sym *ast.Symbol) {
	if id&checkerSymTableBit != 0 {
		c.checkerSymTableAt(id).SetAtom(key, c.symToId(sym))
		return
	}
	c.symTables[id].SetAtom(key, sym)
}

func (c *Checker) symTableSet(id symTableId, key string, sym *ast.Symbol) {
	if id&checkerSymTableBit != 0 {
		c.checkerSymTableAt(id).Set(key, c.symToId(sym))
		return
	}
	c.symTables[id].Set(key, sym)
}

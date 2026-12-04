package ast

import (
	"iter"
	"slices"
	"strings"
	"sync/atomic"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/debug"
)

// Symbol stores flags, checkFlags, and id uniquely for every symbol instance, but may share
// symbolData with other symbols. This is done so that instantiated symbols in the checker can
// all share the same underlying symbolData. Every Symbol needs its data field initialized either
// through SymbolWithData.Initialize or by explicitly setting it with Symbol.SetSymbolData.
type Symbol struct {
	flags      SymbolFlags
	checkFlags CheckFlags // Non-zero only in transient symbols created by Checker
	id         atomic.Uint64
	data       *symbolData
}

// Every symbol references a symbolData structure that may be shared with other symbols.
type symbolData struct {
	declarations     []*Node
	valueDeclaration *Node
	parent           *Symbol
	extra            *symbolExtra
	name             core.Atom
}

type symbolExtra struct {
	members      SymbolTable
	exports      SymbolTable
	exportSymbol *Symbol
}

// SymbolExtraArena batches optional symbol metadata without adding an allocator
// pointer to every symbol. References from symbolData keep its blocks alive.
type SymbolExtraArena struct {
	arena core.Arena[symbolExtra]
}

func (s *Symbol) Flags() SymbolFlags      { return s.flags }
func (s *Symbol) CheckFlags() CheckFlags  { return s.checkFlags }
func (s *Symbol) Name() string            { return s.data.name.String() }
func (s *Symbol) NameAtom() core.Atom     { return s.data.name }
func (s *Symbol) Declarations() []*Node   { return s.data.declarations }
func (s *Symbol) ValueDeclaration() *Node { return s.data.valueDeclaration }
func (s *Symbol) Parent() *Symbol         { return s.data.parent }

func (s *Symbol) Members() SymbolTable {
	if s.data.extra == nil {
		return nil
	}
	return s.data.extra.members
}

func (s *Symbol) Exports() SymbolTable {
	if s.data.extra == nil {
		return nil
	}
	return s.data.extra.exports
}

func (s *Symbol) ExportSymbol() *Symbol {
	if s.data.extra == nil {
		return nil
	}
	return s.data.extra.exportSymbol
}

func (s *Symbol) SetFlags(value SymbolFlags)      { s.flags = value }
func (s *Symbol) SetCheckFlags(value CheckFlags)  { s.checkFlags = value }
func (s *Symbol) SetName(value string)            { s.data.name = core.InternAtom(value) }
func (s *Symbol) SetNameAtom(value core.Atom)     { s.data.name = value }
func (s *Symbol) SetDeclarations(value []*Node)   { s.data.declarations = value }
func (s *Symbol) SetValueDeclaration(value *Node) { s.data.valueDeclaration = value }
func (s *Symbol) SetParent(value *Symbol)         { s.data.parent = value }

func (s *Symbol) ensureExtra(arena *SymbolExtraArena) *symbolExtra {
	if s.data.extra == nil {
		s.data.extra = arena.arena.New()
	}
	return s.data.extra
}

func (s *Symbol) SetMembers(value SymbolTable, arena *SymbolExtraArena) {
	if value != nil || s.data.extra != nil {
		s.ensureExtra(arena).members = value
	}
}

func (s *Symbol) SetExports(value SymbolTable, arena *SymbolExtraArena) {
	if value != nil || s.data.extra != nil {
		s.ensureExtra(arena).exports = value
	}
}

func (s *Symbol) SetExportSymbol(value *Symbol, arena *SymbolExtraArena) {
	if value != nil || s.data.extra != nil {
		s.ensureExtra(arena).exportSymbol = value
	}
}

// SymbolWithData is a helper structure that contains both a Symbol and its associated symbolData.
type SymbolWithData struct {
	s Symbol
	d symbolData
}

// Initializes a SymbolWithData instance and returns the embedded Symbol.
func (sd *SymbolWithData) Initialize() *Symbol {
	sd.s.data = &sd.d
	return &sd.s
}

func NewSymbol() *Symbol {
	return (&SymbolWithData{}).Initialize()
}

// Initializes a Symbol's data field with the data from another Symbol. This allows multiple
// symbols to share the same underlying symbolData.
func (s *Symbol) SetSymbolData(other *Symbol) {
	s.data = other.data
}

// GetSourceFileOfSymbol returns the owning file of a published binder symbol, or
// nil for a non-file-owned symbol, even if it borrows declarations from a file.
// Ownership recovery walks only the first declaration's AST parents.
func GetSourceFileOfSymbol(symbol *Symbol) *SourceFile {
	debug.Assert(symbol != nil, "Expected a symbol")
	if symbol.Flags()&SymbolFlagsTransient != 0 {
		return nil
	}
	if len(symbol.Declarations()) == 0 {
		// A class's implicit prototype has no declaration of its own.
		debug.Assert(symbol.Flags()&SymbolFlagsPrototype != 0, "File-bound symbol has no declarations")
		debug.Assert(symbol.Parent() != nil && symbol.Parent().Flags()&SymbolFlagsClass != 0, "Prototype has no declaring class")
		symbol = symbol.Parent()
		debug.Assert(symbol.Flags()&SymbolFlagsTransient == 0, "Prototype parent is not file-bound")
		debug.Assert(len(symbol.Declarations()) != 0, "Prototype parent has no declarations")
	}
	file := GetSourceFileOfNode(symbol.Declarations()[0])
	debug.Assert(file != nil, "File-bound declaration has no source file")
	return file
}

func (s *Symbol) IsExternalModule() bool {
	return s.Flags()&SymbolFlagsModule != 0 && IsAmbientModuleSymbolName(s.Name())
}

func (s *Symbol) IsStatic() bool {
	if s.ValueDeclaration() == nil {
		return false
	}
	modifierFlags := s.ValueDeclaration().ModifierFlags()
	return modifierFlags&ModifierFlagsStatic != 0
}

// See comment on `declareModuleMember` in `binder.go`.
func (s *Symbol) CombinedLocalAndExportSymbolFlags() SymbolFlags {
	if s.ExportSymbol() != nil {
		return s.Flags() | s.ExportSymbol().Flags()
	}
	return s.Flags()
}

// SymbolTable
//
// A SymbolTable maps interned names (core.Atom) to symbols and iterates in insertion order,
// like Strada's Map, so that iterating a table is deterministic and visits symbols in the order
// the binder and checker added them. A nil SymbolTable is an empty table that can be read and
// iterated but not written, like a nil map.
//
// Entries are kept in insertion order in one slice of (key, sym) pairs. Linear scan compares
// 4-byte atoms directly without dereferencing symbols or strings; past symbolTableLinearMax
// entries, an open-addressing int32 index hashed by atom is maintained.
//
// A table must not be changed with Set or Delete while it is being iterated.
type SymbolTable = *SymbolMap

const symbolTableLinearMax = 8

const (
	symbolIndexPosMask  = uint32(0xfffff)
	symbolIndexHashMul  = 0x9e3779b9
	symbolIndexTagShift = 20
)

type symbolEntry struct {
	key core.Atom
	sym *Symbol
}

type SymbolMap struct {
	entries []symbolEntry
	index   []uint32 // open addressing table of (tag12<<20)|(pos+1); 0 is empty, only past symbolTableLinearMax
}

func NewSymbolTable() SymbolTable {
	return NewSymbolTableWithCapacity(0)
}

func NewSymbolTableWithCapacity(capacity int) SymbolTable {
	m := &SymbolMap{}
	if capacity > 0 {
		m.entries = make([]symbolEntry, 0, capacity)
		if capacity > symbolTableLinearMax && capacity < int(symbolIndexPosMask) {
			m.index = make([]uint32, indexSizeFor(capacity))
		}
	}
	return m
}

// SymbolTableOf returns a new table holding symbol under name.
func SymbolTableOf(name string, symbol *Symbol) SymbolTable {
	m := NewSymbolTableWithCapacity(1)
	m.Set(name, symbol)
	return m
}

func (m *SymbolMap) KeyAt(i int) string {
	return m.entries[i].key.String()
}

func (m *SymbolMap) KeyAtomAt(i int) core.Atom {
	return m.entries[i].key
}

func (m *SymbolMap) SymbolAt(i int) *Symbol {
	return m.entries[i].sym
}

func (m *SymbolMap) FindAtom(key core.Atom) int {
	if m == nil {
		return -1
	}
	entries := m.entries
	if len(m.index) != 0 {
		index := m.index
		mask := uint32(len(index) - 1)
		h := uint32(key) * symbolIndexHashMul
		tag := h >> symbolIndexTagShift
		for slot := (h ^ (h >> 16)) & mask; ; slot = (slot + 1) & mask {
			p := index[slot]
			if p == 0 {
				return -1
			}
			if p>>symbolIndexTagShift == tag {
				if i := int(p&symbolIndexPosMask) - 1; entries[i].key == key {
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

func (m *SymbolMap) Find(key string) int {
	if m == nil || len(m.entries) == 0 {
		return -1
	}
	atom, ok := core.LookupAtom(key)
	if !ok {
		return -1
	}
	return m.FindAtom(atom)
}

func (m *SymbolMap) Len() int {
	if m == nil {
		return 0
	}
	return len(m.entries)
}

func (m *SymbolMap) Get(key string) *Symbol {
	if i := m.Find(key); i >= 0 {
		return m.entries[i].sym
	}
	return nil
}

func (m *SymbolMap) GetAtom(key core.Atom) *Symbol {
	if i := m.FindAtom(key); i >= 0 {
		return m.entries[i].sym
	}
	return nil
}

func (m *SymbolMap) Lookup(key string) (*Symbol, bool) {
	if i := m.Find(key); i >= 0 {
		return m.entries[i].sym, true
	}
	return nil, false
}

func (m *SymbolMap) LookupAtom(key core.Atom) (*Symbol, bool) {
	if i := m.FindAtom(key); i >= 0 {
		return m.entries[i].sym, true
	}
	return nil, false
}

// Set replaces the symbol of an existing key in place, keeping its position, or adds the key at the end.
func (m *SymbolMap) Set(key string, symbol *Symbol) {
	m.setOrAddAtom(core.InternAtom(key), symbol, true)
}

// SetAtom replaces or adds the symbol under an already-interned key.
func (m *SymbolMap) SetAtom(key core.Atom, symbol *Symbol) {
	m.setOrAddAtom(key, symbol, true)
}

// AddIfAbsent adds the symbol only if the key is not already present and returns true if the symbol was added.
func (m *SymbolMap) AddIfAbsent(key string, symbol *Symbol) bool {
	return m.setOrAddAtom(core.InternAtom(key), symbol, false)
}

// AddIfAbsentAtom adds the symbol under an already-interned key if absent.
func (m *SymbolMap) AddIfAbsentAtom(key core.Atom, symbol *Symbol) bool {
	return m.setOrAddAtom(key, symbol, false)
}

func (m *SymbolMap) setOrAddAtom(key core.Atom, symbol *Symbol, replace bool) bool {
	if i := m.FindAtom(key); i >= 0 {
		if replace {
			m.entries[i].sym = symbol
		}
		return replace
	}
	i := len(m.entries)
	if cap(m.entries) == 0 {
		// Most tables hold one or two entries, so start with room for two rather than growing from one.
		m.entries = make([]symbolEntry, 0, 2)
	}
	m.entries = append(m.entries, symbolEntry{key: key, sym: symbol})
	if len(m.index) != 0 && len(m.entries)*4 <= len(m.index)*3 {
		m.insertIndex(key, i)
	} else if len(m.entries) > symbolTableLinearMax {
		m.buildIndex()
	}
	return true
}

func indexSizeFor(n int) int {
	size := 16
	for size*3 < n*4 {
		size *= 2
	}
	return size
}

func (m *SymbolMap) insertIndex(key core.Atom, i int) {
	mask := uint32(len(m.index) - 1)
	h := uint32(key) * symbolIndexHashMul
	slot := (h ^ (h >> 16)) & mask
	for m.index[slot] != 0 {
		slot = (slot + 1) & mask
	}
	m.index[slot] = ((h >> symbolIndexTagShift) << symbolIndexTagShift) | uint32(i+1)
}

func (m *SymbolMap) buildIndex() {
	if len(m.entries) >= int(symbolIndexPosMask) {
		m.index = nil
		return
	}
	indexLen := indexSizeFor(len(m.entries))
	if len(m.index) < indexLen {
		m.index = make([]uint32, indexLen)
	}
	for i := range m.entries {
		m.insertIndex(m.entries[i].key, i)
	}
}

func (m *SymbolMap) Delete(key string) {
	d := m.Find(key)
	if d < 0 {
		return
	}
	m.entries = slices.Delete(m.entries, d, d+1)
	if len(m.index) != 0 {
		clear(m.index)
		m.buildIndex()
	}
}

// All iterates over the keys and symbols of the table in insertion order.
func (m *SymbolMap) All() iter.Seq2[string, *Symbol] {
	return func(yield func(string, *Symbol) bool) {
		if m == nil {
			return
		}
		entries := m.entries
		for i := range entries {
			if !yield(entries[i].key.String(), entries[i].sym) {
				return
			}
		}
	}
}

// AllAtoms iterates over the interned keys and symbols of the table in insertion order.
func (m *SymbolMap) AllAtoms() iter.Seq2[core.Atom, *Symbol] {
	return func(yield func(core.Atom, *Symbol) bool) {
		if m == nil {
			return
		}
		entries := m.entries
		for i := range entries {
			if !yield(entries[i].key, entries[i].sym) {
				return
			}
		}
	}
}

func (m *SymbolMap) Keys() iter.Seq[string] {
	return func(yield func(string) bool) {
		if m == nil {
			return
		}
		entries := m.entries
		for i := range entries {
			if !yield(entries[i].key.String()) {
				return
			}
		}
	}
}

func (m *SymbolMap) Values() iter.Seq[*Symbol] {
	return func(yield func(*Symbol) bool) {
		if m == nil {
			return
		}
		entries := m.entries
		for i := range entries {
			if !yield(entries[i].sym) {
				return
			}
		}
	}
}

func (m *SymbolMap) Clone() SymbolTable {
	if m == nil {
		return nil
	}
	clone := &SymbolMap{}
	clone.entries = slices.Clone(m.entries)
	if len(m.entries) > symbolTableLinearMax {
		clone.buildIndex()
	}
	return clone
}

func (m *SymbolMap) Clear() {
	if m != nil && len(m.entries) != 0 {
		clear(m.entries)
		clear(m.index)
		m.entries = m.entries[:0]
	}
}

const InternalSymbolNamePrefix = "\xFE" // Invalid UTF8 sequence, will never occur as IdentifierName

const (
	InternalSymbolNameCall                    = InternalSymbolNamePrefix + "call"                    // Call signatures
	InternalSymbolNameConstructor             = InternalSymbolNamePrefix + "constructor"             // Constructor implementations
	InternalSymbolNameNew                     = InternalSymbolNamePrefix + "new"                     // Constructor signatures
	InternalSymbolNameIndex                   = InternalSymbolNamePrefix + "index"                   // Index signatures
	InternalSymbolNameExportStar              = InternalSymbolNamePrefix + "export"                  // Module export * declarations
	InternalSymbolNameGlobal                  = InternalSymbolNamePrefix + "global"                  // Global self-reference
	InternalSymbolNameMissing                 = InternalSymbolNamePrefix + "missing"                 // Indicates missing symbol
	InternalSymbolNameType                    = InternalSymbolNamePrefix + "type"                    // Anonymous type literal symbol
	InternalSymbolNameObject                  = InternalSymbolNamePrefix + "object"                  // Anonymous object literal declaration
	InternalSymbolNameJSXAttributes           = InternalSymbolNamePrefix + "jsxAttributes"           // Anonymous JSX attributes object literal declaration
	InternalSymbolNameClass                   = InternalSymbolNamePrefix + "class"                   // Unnamed class expression
	InternalSymbolNameFunction                = InternalSymbolNamePrefix + "function"                // Unnamed function expression
	InternalSymbolNameComputed                = InternalSymbolNamePrefix + "computed"                // Computed property name declaration with dynamic name
	InternalSymbolNameAssignmentDeclaration   = InternalSymbolNamePrefix + "assignment"              // Assignment declarations
	InternalSymbolNameInstantiationExpression = InternalSymbolNamePrefix + "instantiationExpression" // Instantiation expressions
	InternalSymbolNameImportAttributes        = InternalSymbolNamePrefix + "importAttributes"
	InternalSymbolNameExportEquals            = "export=" // Export assignment symbol
	InternalSymbolNameDefault                 = "default" // Default export symbol (technically not wholly internal, but included here for usability)
	InternalSymbolNameThis                    = "this"
	InternalSymbolNameModuleExports           = "module.exports"
)

func SymbolName(symbol *Symbol) string {
	if symbol.ValueDeclaration() != nil && IsPrivateIdentifierClassElementDeclaration(symbol.ValueDeclaration()) {
		return symbol.ValueDeclaration().Name().Text()
	}
	return symbol.Name()
}

// EscapeAllInternalSymbolNames replaces internal symbol name markers ("\xFE") with "__".
func EscapeAllInternalSymbolNames(name string) string {
	return strings.ReplaceAll(name, InternalSymbolNamePrefix, "__")
}

func EscapeInternalSymbolName(name string) string {
	if rest, ok := strings.CutPrefix(name, InternalSymbolNamePrefix); ok {
		return "__" + rest
	}
	return name
}

// EscapeSymbolName converts a binder symbol name into its escaped "__String"
// form. Internal names (prefixed with the "\xFE" sentinel) become "__"-prefixed,
// and user names that already begin with "__" gain an extra leading underscore
// so they can be distinguished from internal names.
func EscapeSymbolName(name string) string {
	if rest, ok := strings.CutPrefix(name, InternalSymbolNamePrefix); ok {
		return "__" + rest
	}
	if len(name) >= 2 && name[0] == '_' && name[1] == '_' {
		return "_" + name
	}
	return name
}

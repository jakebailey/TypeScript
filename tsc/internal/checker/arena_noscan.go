package checker

import (
	"runtime"
	"sync"
	"sync/atomic"
	"weak"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
)

// checkerTable maps a compact uint16 checkerSlot (stored inside noscan Types, Signatures, etc.)
// back to the owning *Checker using weak.Pointer so Checkers are never leaked in tests or LSP.
const maxCheckerSlots = 65536

var (
	checkerSlots     [maxCheckerSlots]atomic.Pointer[weak.Pointer[Checker]]
	checkerSlotsMu   sync.Mutex
	checkerSlotsFree []uint16
	checkerSlotsNext uint32 = 1 // 0 reserved as invalid
)

func registerCheckerSlot(c *Checker) uint16 {
	checkerSlotsMu.Lock()
	var slot uint16
	if n := len(checkerSlotsFree); n > 0 {
		slot = checkerSlotsFree[n-1]
		checkerSlotsFree = checkerSlotsFree[:n-1]
	} else {
		if checkerSlotsNext >= maxCheckerSlots {
			// Trigger GC to run cleanups if all 65535 slots were somehow occupied.
			checkerSlotsMu.Unlock()
			runtime.GC()
			checkerSlotsMu.Lock()
			if n := len(checkerSlotsFree); n > 0 {
				slot = checkerSlotsFree[n-1]
				checkerSlotsFree = checkerSlotsFree[:n-1]
			} else {
				checkerSlotsMu.Unlock()
				panic("checker slot table exhausted")
			}
		} else {
			slot = uint16(checkerSlotsNext)
			checkerSlotsNext++
		}
	}
	wp := weak.Make(c)
	checkerSlots[slot].Store(&wp)
	checkerSlotsMu.Unlock()
	runtime.AddCleanup(c, releaseCheckerSlot, slot)
	return slot
}

func releaseCheckerSlot(slot uint16) {
	checkerSlots[slot].Store(nil)
	checkerSlotsMu.Lock()
	checkerSlotsFree = append(checkerSlotsFree, slot)
	checkerSlotsMu.Unlock()
}

func lookupCheckerSlot(slot uint16) *Checker {
	if p := checkerSlots[slot].Load(); p != nil {
		return p.Value()
	}
	return nil
}

// sliceRef is an 8-byte pointer-free reference into a chunked idPool[T].
// off encodes (chunkIdx << poolChunkShift) | startOffset.
type sliceRef struct {
	off uint32
	len uint32
}

const (
	poolChunkShift = 14 // 16384 uint32s = 64 KiB per chunk (100% noscan)
	poolChunkSize  = 1 << poolChunkShift
	poolChunkMask  = poolChunkSize - 1
)

type idPool[T ~uint32] struct {
	chunks [][]T
	cur    []T
	curIdx uint32
}

func (p *idPool[T]) alloc(n int) (sliceRef, []T) {
	if n == 0 {
		return sliceRef{}, nil
	}
	if n > poolChunkSize {
		chunkIdx := uint32(len(p.chunks))
		buf := make([]T, n)
		p.chunks = append(p.chunks, buf)
		return sliceRef{off: chunkIdx << poolChunkShift, len: uint32(n)}, buf
	}
	if len(p.cur)+n > cap(p.cur) {
		p.curIdx = uint32(len(p.chunks))
		buf := make([]T, 0, poolChunkSize)
		p.chunks = append(p.chunks, buf[:poolChunkSize])
		p.cur = buf
	}
	start := uint32(len(p.cur))
	end := start + uint32(n)
	p.cur = p.cur[:end]
	return sliceRef{off: (p.curIdx << poolChunkShift) | start, len: uint32(n)}, p.cur[start:end:end]
}

func (p *idPool[T]) get(ref sliceRef) []T {
	if ref.len == 0 {
		return nil
	}
	chunk := p.chunks[ref.off>>poolChunkShift]
	start := ref.off & poolChunkMask
	return chunk[start : start+ref.len : start+ref.len]
}

// chunkedArena allocates fixed-size 1024-element chunks so element addresses never move.
// When T contains zero Go pointers, every chunk is allocated in a Go runtime noscan span.
const (
	arenaChunkShift = 10
	arenaChunkSize  = 1 << arenaChunkShift
	arenaChunkMask  = arenaChunkSize - 1
)

type chunkedArena[T any] struct {
	chunks []*[arenaChunkSize]T
	count  uint32 // index 0 is reserved as nil/dummy
}

func (a *chunkedArena[T]) alloc() (uint32, *T) {
	id := a.count
	if id == 0 {
		a.chunks = append(a.chunks, new([arenaChunkSize]T))
		a.count = 2
		return 1, &a.chunks[0][1]
	}
	ci := id >> arenaChunkShift
	if int(ci) >= len(a.chunks) {
		a.chunks = append(a.chunks, new([arenaChunkSize]T))
	}
	a.count = id + 1
	return id, &a.chunks[ci][id&arenaChunkMask]
}

func (a *chunkedArena[T]) get(id uint32) *T {
	if id == 0 {
		return nil
	}
	return &a.chunks[id>>arenaChunkShift][id&arenaChunkMask]
}

// SymId is a compact 4-byte checker-local handle to an *ast.Symbol (0 = nil).
// Bit 31 marks checker-owned transient symbols; lower bits index c.transientSyms.
// Otherwise the value indexes c.boundSyms.
type SymId uint32

const NoSym SymId = 0

func (c *Checker) symToId(sym *ast.Symbol) SymId {
	if sym == nil {
		return NoSym
	}
	slot := c.boundSymIds.Get(sym)
	if *slot == NoSym {
		if len(c.boundSyms) == 0 {
			c.boundSyms = append(c.boundSyms, nil)
		}
		id := SymId(len(c.boundSyms))
		c.boundSyms = append(c.boundSyms, sym)
		*slot = id
		return id
	}
	return *slot
}

func (c *Checker) symOf(id SymId) *ast.Symbol {
	if id == NoSym {
		return nil
	}
	return c.boundSyms[id]
}

func (c *Checker) sigOf(id SignatureId) *Signature {
	if id == 0 {
		return nil
	}
	return c.sigById[id>>arenaChunkShift][id&arenaChunkMask]
}

func (c *Checker) registerSig(s *Signature) {
	id := s.id
	ci := id >> arenaChunkShift
	for int(ci) >= len(c.sigById) {
		c.sigById = append(c.sigById, new([arenaChunkSize]*Signature))
	}
	c.sigById[ci][id&arenaChunkMask] = s
}

func sigIdOf(s *Signature) SignatureId {
	if s == nil {
		return 0
	}
	return s.id
}

func (c *Checker) typeOf(id TypeId) *Type {
	if id == 0 {
		return nil
	}
	return c.typeById[id>>arenaChunkShift][id&arenaChunkMask]
}

func (c *Checker) registerType(t *Type) {
	id := t.id
	ci := id >> arenaChunkShift
	for int(ci) >= len(c.typeById) {
		c.typeById = append(c.typeById, new([arenaChunkSize]*Type))
	}
	c.typeById[ci][id&arenaChunkMask] = t
}

func typeIdOf(t *Type) TypeId {
	if t == nil {
		return 0
	}
	return t.id
}

func (c *Checker) allocTypeIdSlice(types []*Type) sliceRef {
	if len(types) == 0 {
		return sliceRef{}
	}
	ref, dst := c.typeIdPool.alloc(len(types))
	for i, t := range types {
		if t != nil {
			dst[i] = t.id
		}
	}
	return ref
}

type inferScope struct {
	start   int
	escaped bool
}

func (c *Checker) beginInferScope() int {
	depth := len(c.inferScopes)
	c.inferScopes = append(c.inferScopes, inferScope{start: len(c.inferenceContexts)})
	return depth
}

func (c *Checker) endInferScope(depth int) {
	scope := c.inferScopes[depth]
	c.inferScopes = c.inferScopes[:depth]
	if !scope.escaped && scope.start < len(c.inferenceContexts) {
		clear(c.inferenceContexts[scope.start:])
		c.inferenceContexts = c.inferenceContexts[:scope.start]
	}
}

func (c *Checker) escapeMapper(m MapperId) {
	if m == NoMapper || len(c.inferScopes) == 0 {
		return
	}
	if m&mapperInferenceBit != 0 {
		ctxIdx := int(uint32(m&^mapperInferenceBit) >> 1)
		for i := len(c.inferScopes) - 1; i >= 0; i-- {
			if ctxIdx < c.inferScopes[i].start {
				break
			}
			c.inferScopes[i].escaped = true
		}
		return
	}
	md := *c.mappers.get(uint32(m))
	if md.kind == TypeMapperKindMerged || md.kind == TypeMapperKindComposite {
		c.escapeMapper(MapperId(md.a))
		c.escapeMapper(MapperId(md.b))
	}
}

func (c *Checker) escapeMapperToContext(m MapperId, owner *InferenceContext) {
	if m == NoMapper || len(c.inferScopes) == 0 {
		return
	}
	ownerIdx := int(uint32(owner.mapper&^mapperInferenceBit) >> 1)
	c.escapeMapperAbove(m, ownerIdx)
}

func (c *Checker) escapeMapperAbove(m MapperId, ownerIdx int) {
	if m == NoMapper {
		return
	}
	if m&mapperInferenceBit != 0 {
		ctxIdx := int(uint32(m&^mapperInferenceBit) >> 1)
		for i := len(c.inferScopes) - 1; i >= 0; i-- {
			start := c.inferScopes[i].start
			if ctxIdx < start {
				break
			}
			if ownerIdx < start {
				c.inferScopes[i].escaped = true
			}
		}
		return
	}
	md := *c.mappers.get(uint32(m))
	if md.kind == TypeMapperKindMerged || md.kind == TypeMapperKindComposite {
		c.escapeMapperAbove(MapperId(md.a), ownerIdx)
		c.escapeMapperAbove(MapperId(md.b), ownerIdx)
	}
}

func (c *Checker) hasMappedSymbolLinks(sym *ast.Symbol) bool {
	if len(c.mappedSymbolLinks) == 0 {
		return false
	}
	_, ok := c.mappedSymbolLinks[c.symToId(sym)]
	return ok
}

func (c *Checker) getMappedSymbolLinks(sym *ast.Symbol) MappedSymbolLinks {
	return c.mappedSymbolLinks[c.symToId(sym)]
}

func (c *Checker) setMappedSymbolLinks(sym *ast.Symbol, links MappedSymbolLinks) {
	if c.mappedSymbolLinks == nil {
		c.mappedSymbolLinks = make(map[SymId]MappedSymbolLinks)
	}
	c.mappedSymbolLinks[c.symToId(sym)] = links
}

func (c *Checker) typeIdSliceToTypes(ref sliceRef) []*Type {
	ids := c.typeIdPool.get(ref)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Type, len(ids))
	for i, id := range ids {
		res[i] = c.typeOf(id)
	}
	return res
}

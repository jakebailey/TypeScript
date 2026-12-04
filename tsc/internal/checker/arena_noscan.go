package checker

import (
	"runtime"
	"sync"
	"sync/atomic"
	"weak"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/jsnum"
)

// checkerTable maps a compact uint16 checkerSlot (stored inside noscan Types, Signatures, etc.)
// back to the owning *Checker using weak.Pointer so Checkers are never leaked in tests or LSP.
const maxCheckerSlots = 65536

var (
	checkerSlots       [maxCheckerSlots]atomic.Pointer[weak.Pointer[Checker]]
	checkerSlotsActive [maxCheckerSlots]atomic.Pointer[Checker]
	checkerSlotsMu     sync.Mutex
	checkerSlotsFree   []uint16
	checkerSlotsNext   uint32 = 1 // 0 reserved as invalid
)

func (c *Checker) pinCheckerSlot() {
	if c.slotPinCount == 0 && c.checkerSlot != 0 {
		checkerSlotsActive[c.checkerSlot].Store(c)
	}
	c.slotPinCount++
}

func (c *Checker) unpinCheckerSlot() {
	c.slotPinCount--
	if c.slotPinCount == 0 && c.checkerSlot != 0 {
		checkerSlotsActive[c.checkerSlot].Store(nil)
	}
}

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
	if c := checkerSlotsActive[slot].Load(); c != nil {
		return c
	}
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

type idPool[T ~uint32 | ~int32] struct {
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

// smallSlicePool is a 100% noscan chunked slice pool for 8-12 byte value elements
// such as strRef and TupleElementInfo (4096 elements per chunk).
const (
	smallPoolChunkShift = 12
	smallPoolChunkSize  = 1 << smallPoolChunkShift
	smallPoolChunkMask  = smallPoolChunkSize - 1
)

type smallSlicePool[T any] struct {
	chunks [][]T
	cur    []T
	curIdx uint32
}

func (p *smallSlicePool[T]) alloc(n int) (sliceRef, []T) {
	if n == 0 {
		return sliceRef{}, nil
	}
	if n > smallPoolChunkSize {
		chunkIdx := uint32(len(p.chunks))
		buf := make([]T, n)
		p.chunks = append(p.chunks, buf)
		return sliceRef{off: chunkIdx << smallPoolChunkShift, len: uint32(n)}, buf
	}
	if len(p.cur)+n > cap(p.cur) {
		p.curIdx = uint32(len(p.chunks))
		buf := make([]T, 0, smallPoolChunkSize)
		p.chunks = append(p.chunks, buf[:smallPoolChunkSize])
		p.cur = buf
	}
	start := uint32(len(p.cur))
	end := start + uint32(n)
	p.cur = p.cur[:end]
	return sliceRef{off: (p.curIdx << smallPoolChunkShift) | start, len: uint32(n)}, p.cur[start:end:end]
}

func (p *smallSlicePool[T]) get(ref sliceRef) []T {
	if ref.len == 0 {
		return nil
	}
	chunk := p.chunks[ref.off>>smallPoolChunkShift]
	start := ref.off & smallPoolChunkMask
	return chunk[start : start+ref.len : start+ref.len]
}

// strRef is a 1-based index into litStringPool.strings (0 = "").
type strRef uint64

type litStringPool struct {
	strings []string
}

func (p *litStringPool) add(s string) strRef {
	if len(s) == 0 {
		return 0
	}
	if len(p.strings) == 0 {
		p.strings = append(p.strings, "")
	}
	idx := strRef(len(p.strings))
	p.strings = append(p.strings, s)
	return idx
}

func (p *litStringPool) get(ref strRef) string {
	if ref == 0 {
		return ""
	}
	return p.strings[ref]
}

// nodeIdx is a compact 4-byte checker-local handle to an *ast.Node (0 = nil).
type nodeIdx uint32

// IndexInfoId is a 1-based index into Checker.indexInfoArena (0 = nil).
type IndexInfoId uint32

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

// typeChunkArena allocates 4096-element (256 KiB) noscan chunks of 64-byte typeSlots so
// c.typeArena.chunks stays L1-resident even with millions of types per checker.
const (
	typeChunkShift = 12
	typeChunkSize  = 1 << typeChunkShift
	typeChunkMask  = typeChunkSize - 1
)

type typeChunkArena struct {
	chunks []*[typeChunkSize]typeSlot
	count  uint32 // index 0 is reserved as nil/dummy
}

func (a *typeChunkArena) alloc() (uint32, *typeSlot) {
	id := a.count
	if id == 0 {
		a.chunks = append(a.chunks, new([typeChunkSize]typeSlot))
		a.count = 2
		return 1, &a.chunks[0][1]
	}
	ci := id >> typeChunkShift
	if int(ci) >= len(a.chunks) {
		a.chunks = append(a.chunks, new([typeChunkSize]typeSlot))
	}
	a.count = id + 1
	return id, &a.chunks[ci][id&typeChunkMask]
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
	return &c.sigArena.chunks[id>>arenaChunkShift][id&arenaChunkMask]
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
	return &c.typeArena.chunks[id>>typeChunkShift][id&typeChunkMask].Type
}

func typeIdOf(t *Type) TypeId {
	if t == nil {
		return 0
	}
	return t.id
}

func (c *Checker) indexInfoOf(id IndexInfoId) *IndexInfo {
	if id == 0 {
		return nil
	}
	return &c.indexInfoArena.chunks[id>>arenaChunkShift][id&arenaChunkMask]
}

func indexInfoIdOf(info *IndexInfo) IndexInfoId {
	if info == nil {
		return 0
	}
	return info.id
}

func aliasIdOf(a *TypeAlias) uint32 {
	if a == nil {
		return 0
	}
	return a.id
}

func (c *Checker) nodeToIdx(n *ast.Node) nodeIdx {
	if n == nil {
		return 0
	}
	slot := c.astNodeIds.Get(n)
	if *slot != 0 {
		return *slot
	}
	if len(c.astNodes) == 0 {
		c.astNodes = append(c.astNodes, nil)
	}
	idx := nodeIdx(len(c.astNodes))
	c.astNodes = append(c.astNodes, n)
	*slot = idx
	return idx
}

func (c *Checker) nodeOf(idx nodeIdx) *ast.Node {
	if idx == 0 {
		return nil
	}
	return c.astNodes[idx]
}

func (c *Checker) instantiationMapIsInit(id uint32) bool {
	if id == 0 {
		return false
	}
	return c.instantiationMaps[id].isInit()
}

func (c *Checker) instantiationMapGet(id uint32, key CacheHashKey) TypeId {
	if id == 0 {
		return 0
	}
	return c.instantiationMaps[id].get(key)
}

func (c *Checker) instantiationMapLookup(id uint32, key CacheHashKey) (TypeId, bool) {
	if id == 0 {
		return 0, false
	}
	return c.instantiationMaps[id].lookup(key)
}

func (c *Checker) instantiationMapSet(id *uint32, key CacheHashKey, val TypeId) {
	if *id == 0 {
		if len(c.instantiationMaps) == 0 {
			c.instantiationMaps = append(c.instantiationMaps, flatTypeMap{})
		}
		*id = uint32(len(c.instantiationMaps))
		c.instantiationMaps = append(c.instantiationMaps, flatTypeMap{})
	}
	c.instantiationMaps[*id].set(key, val)
}

func (c *Checker) newConstituentMap(m map[TypeId]TypeId) uint32 {
	if m == nil {
		return 0
	}
	if len(c.constituentMaps) == 0 {
		c.constituentMaps = append(c.constituentMaps, nil)
	}
	id := uint32(len(c.constituentMaps))
	c.constituentMaps = append(c.constituentMaps, m)
	return id
}

func (c *Checker) constituentMapGet(id uint32, key TypeId) TypeId {
	if id == 0 {
		return 0
	}
	return c.constituentMaps[id][key]
}

func (c *Checker) addBigInt(v jsnum.PseudoBigInt) uint32 {
	if len(c.bigInts) == 0 {
		c.bigInts = append(c.bigInts, jsnum.PseudoBigInt{})
	}
	idx := uint32(len(c.bigInts))
	c.bigInts = append(c.bigInts, v)
	return idx
}

func (c *Checker) bigIntOf(idx uint32) jsnum.PseudoBigInt {
	if idx == 0 {
		return jsnum.PseudoBigInt{}
	}
	return c.bigInts[idx]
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

func (c *Checker) allocTypeIdSliceFromIds(ids []TypeId) sliceRef {
	if len(ids) == 0 {
		return sliceRef{}
	}
	ref, dst := c.typeIdPool.alloc(len(ids))
	copy(dst, ids)
	return ref
}

func (c *Checker) allocSymIdSlice(syms []*ast.Symbol) sliceRef {
	if len(syms) == 0 {
		return sliceRef{}
	}
	ref, dst := c.symIdPool.alloc(len(syms))
	for i, s := range syms {
		dst[i] = c.symToId(s)
	}
	return ref
}

func (c *Checker) allocSymIdSliceFromIds(ids []SymId) sliceRef {
	if len(ids) == 0 {
		return sliceRef{}
	}
	ref, dst := c.symIdPool.alloc(len(ids))
	copy(dst, ids)
	return ref
}

func (c *Checker) symIdSliceToSyms(ref sliceRef) []*ast.Symbol {
	ids := c.symIdPool.get(ref)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*ast.Symbol, len(ids))
	for i, id := range ids {
		res[i] = c.symOf(id)
	}
	return res
}

func (c *Checker) allocSigIdSlice(sigs []*Signature) sliceRef {
	if len(sigs) == 0 {
		return sliceRef{}
	}
	ref, dst := c.sigIdPool.alloc(len(sigs))
	for i, s := range sigs {
		dst[i] = sigIdOf(s)
	}
	return ref
}

func (c *Checker) sigIdSliceToSigs(ref sliceRef) []*Signature {
	ids := c.sigIdPool.get(ref)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Signature, len(ids))
	for i, id := range ids {
		res[i] = c.sigOf(id)
	}
	return res
}

func (c *Checker) allocIndexInfoIdSlice(infos []*IndexInfo) sliceRef {
	if len(infos) == 0 {
		return sliceRef{}
	}
	ref, dst := c.indexInfoIdPool.alloc(len(infos))
	for i, info := range infos {
		dst[i] = indexInfoIdOf(info)
	}
	return ref
}

func (c *Checker) indexInfoIdSliceToInfos(ref sliceRef) []*IndexInfo {
	ids := c.indexInfoIdPool.get(ref)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*IndexInfo, len(ids))
	for i, id := range ids {
		res[i] = c.indexInfoOf(id)
	}
	return res
}

func (c *Checker) allocNodeIdxSlice(nodes []*ast.Node) sliceRef {
	if len(nodes) == 0 {
		return sliceRef{}
	}
	ref, dst := c.nodeIdxPool.alloc(len(nodes))
	for i, n := range nodes {
		dst[i] = c.nodeToIdx(n)
	}
	return ref
}

func (c *Checker) nodeIdxSliceToNodes(ref sliceRef) []*ast.Node {
	ids := c.nodeIdxPool.get(ref)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*ast.Node, len(ids))
	for i, id := range ids {
		res[i] = c.nodeOf(id)
	}
	return res
}

func (c *Checker) allocInt32Slice(vals []int32) sliceRef {
	if len(vals) == 0 {
		return sliceRef{}
	}
	ref, dst := c.int32Pool.alloc(len(vals))
	copy(dst, vals)
	return ref
}

func (c *Checker) allocStrRefSlice(strs []string) sliceRef {
	if len(strs) == 0 {
		return sliceRef{}
	}
	ref, dst := c.strRefPool.alloc(len(strs))
	for i, s := range strs {
		dst[i] = c.litStringBuf.add(s)
	}
	return ref
}

func (c *Checker) strRefSliceToStrings(ref sliceRef) []string {
	refs := c.strRefPool.get(ref)
	if len(refs) == 0 {
		return nil
	}
	res := make([]string, len(refs))
	for i, r := range refs {
		res[i] = c.litStringBuf.get(r)
	}
	return res
}

func (c *Checker) allocTupleElemSlice(infos []TupleElementInfo) sliceRef {
	if len(infos) == 0 {
		return sliceRef{}
	}
	ref, dst := c.tupleElemPool.alloc(len(infos))
	copy(dst, infos)
	return ref
}

func (c *Checker) someTypeId(ids []TypeId, fn func(*Type) bool) bool {
	for _, id := range ids {
		if fn(c.typeOf(id)) {
			return true
		}
	}
	return false
}

func (c *Checker) everyTypeId(ids []TypeId, fn func(*Type) bool) bool {
	for _, id := range ids {
		if !fn(c.typeOf(id)) {
			return false
		}
	}
	return true
}

func (c *Checker) getPropagatingFlagsOfTypeIds(ids []TypeId, excludeKinds TypeFlags) ObjectFlags {
	result := ObjectFlagsNone
	for _, id := range ids {
		t := c.typeOf(id)
		if t.flags&excludeKinds == 0 {
			result |= t.objectFlags
		}
	}
	return result & ObjectFlagsPropagatingFlags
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
	if links := c.valueSymbolLinks.TryGet(sym); links != nil && links.extra != 0 {
		return c.valueSymbolExtras.get(links.extra).hasMappedLinks
	}
	return false
}

func (c *Checker) getMappedSymbolLinks(sym *ast.Symbol) MappedSymbolLinks {
	if links := c.valueSymbolLinks.TryGet(sym); links != nil && links.extra != 0 {
		e := c.valueSymbolExtras.get(links.extra)
		return MappedSymbolLinks{keyType: e.mappedKeyType, syntheticOrigin: e.syntheticOrigin}
	}
	return MappedSymbolLinks{}
}

func (c *Checker) setMappedSymbolLinks(sym *ast.Symbol, links MappedSymbolLinks) {
	e := c.valueSymbolLinks.Get(sym).ensureExtra(c)
	e.mappedKeyType = links.keyType
	e.syntheticOrigin = links.syntheticOrigin
	e.hasMappedLinks = true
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

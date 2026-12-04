package checker

import (
	"slices"

	"github.com/microsoft/TypeScript/tsc/internal/core"
)

// MapperId is a compact 4-byte handle to a type mapper stored in Checker.mappers
// (0 = nil). Inference mappers are not stored; their IDs encode the inference
// context index and fixing flag directly with mapperInferenceBit set.
type MapperId uint32

const (
	NoMapper           MapperId = 0
	mapperInferenceBit MapperId = 1 << 31
)

type TypeMapperKind uint8

const (
	TypeMapperKindUnknown TypeMapperKind = iota
	TypeMapperKindSimple
	TypeMapperKindArray
	TypeMapperKindArrayToSingle
	TypeMapperKindDeferred
	TypeMapperKindFunction
	TypeMapperKindMerged
	TypeMapperKindComposite
	TypeMapperKindInference
)

// mapperData is 16 bytes and contains zero Go pointers (noscan).
type mapperData struct {
	kind TypeMapperKind
	_    [3]byte
	a    uint32
	b    uint32
	c    uint32
}

func makeInferenceMapperId(ctxIdx uint32, fixing bool) MapperId {
	var fix uint32
	if fixing {
		fix = 1
	}
	return mapperInferenceBit | MapperId((ctxIdx<<1)|fix)
}

func (c *Checker) mapperKind(m MapperId) TypeMapperKind {
	if m == NoMapper {
		return TypeMapperKindUnknown
	}
	if m&mapperInferenceBit != 0 {
		return TypeMapperKindInference
	}
	return c.mappers.get(uint32(m)).kind
}

func (c *Checker) allocMapper(md mapperData) MapperId {
	id, slot := c.mappers.alloc()
	*slot = md
	return MapperId(id)
}

func (c *Checker) mapTypeWithMapper(t *Type, m MapperId) *Type {
	if m == NoMapper {
		return t
	}
	if m&mapperInferenceBit != 0 {
		v := uint32(m &^ mapperInferenceBit)
		ctx := c.inferenceContexts[v>>1]
		fixing := v&1 != 0
		for i, inference := range ctx.inferences {
			if t == inference.typeParameter {
				if fixing && !inference.isFixed {
					c.inferFromIntraExpressionSites(ctx)
					clearCachedInferences(ctx.inferences)
					inference.isFixed = true
				}
				return c.getInferredType(ctx, i)
			}
		}
		return t
	}
	md := *c.mappers.get(uint32(m))
	switch md.kind {
	case TypeMapperKindSimple:
		if t.id == TypeId(md.a) {
			return c.typeOf(TypeId(md.b))
		}
		return t
	case TypeMapperKindMerged:
		return c.mapTypeWithMapper(c.mapTypeWithMapper(t, MapperId(md.a)), MapperId(md.b))
	case TypeMapperKindArray:
		sources := c.typeIdPool.get(sliceRef{off: md.a, len: md.c})
		tid := t.id
		for i, sid := range sources {
			if tid == sid {
				targets := c.typeIdPool.get(sliceRef{off: md.b, len: md.c})
				return c.typeOf(targets[i])
			}
		}
		return t
	case TypeMapperKindArrayToSingle:
		sources := c.typeIdPool.get(sliceRef{off: md.a, len: md.c})
		if slices.Contains(sources, t.id) {
			return c.typeOf(TypeId(md.b))
		}
		return t
	case TypeMapperKindComposite:
		t1 := c.mapTypeWithMapper(t, MapperId(md.a))
		if t1 != t {
			return c.instantiateType(t1, MapperId(md.b))
		}
		return c.mapTypeWithMapper(t, MapperId(md.b))
	case TypeMapperKindFunction:
		return c.fnMappers[md.a](t)
	case TypeMapperKindDeferred:
		sources := c.typeIdPool.get(sliceRef{off: md.a, len: md.c})
		tid := t.id
		for i, sid := range sources {
			if tid == sid {
				return c.deferredMappers[md.b][i]()
			}
		}
		return t
	default:
		panic("Invalid type mapper kind")
	}
}

func (c *Checker) mapperMapsThisOnly(m MapperId) bool {
	if m == NoMapper || m&mapperInferenceBit != 0 {
		return false
	}
	md := *c.mappers.get(uint32(m))
	switch md.kind {
	case TypeMapperKindSimple:
		return isThisTypeParameter(c.typeOf(TypeId(md.a)))
	case TypeMapperKindArray, TypeMapperKindArrayToSingle, TypeMapperKindDeferred:
		if md.c == 1 {
			sources := c.typeIdPool.get(sliceRef{off: md.a, len: 1})
			return isThisTypeParameter(c.typeOf(sources[0]))
		}
		return false
	default:
		return false
	}
}

// Factory functions

func (c *Checker) getMappedType(t *Type, mapper MapperId) *Type {
	return c.mapTypeWithMapper(getNonDistributedTypeParameter(t), mapper)
}

func (c *Checker) newTypeMapper(sources []*Type, targets []*Type) MapperId {
	if len(sources) == 1 {
		return c.newSimpleTypeMapper(sources[0], targets[0])
	}
	return c.newArrayTypeMapper(sources, targets)
}

func (c *Checker) newTypeMapperFromSourceRef(sRef sliceRef, targets []*Type) MapperId {
	if sRef.len == 1 {
		src := c.typeIdPool.get(sRef)[0]
		return c.allocMapper(mapperData{
			kind: TypeMapperKindSimple,
			a:    uint32(src),
			b:    uint32(typeIdOf(targets[0])),
		})
	}
	if uint32(len(targets)) > sRef.len {
		targets = targets[:sRef.len]
	}
	var tRef sliceRef
	if len(targets) > 0 {
		tRef = c.allocTypeIdSlice(targets)
	}
	return c.allocMapper(mapperData{
		kind: TypeMapperKindArray,
		a:    sRef.off,
		b:    tRef.off,
		c:    sRef.len,
	})
}

func (c *Checker) newTypeMapperFromIdPair(sRef sliceRef, targetIds []TypeId, extraTarget *Type) MapperId {
	if sRef.len == 1 {
		src := c.typeIdPool.get(sRef)[0]
		var dst TypeId
		if len(targetIds) > 0 {
			dst = targetIds[0]
		} else if extraTarget != nil {
			dst = extraTarget.id
		}
		return c.allocMapper(mapperData{
			kind: TypeMapperKindSimple,
			a:    uint32(src),
			b:    uint32(dst),
		})
	}
	n := len(targetIds)
	if extraTarget != nil {
		n++
	}
	if uint32(n) > sRef.len {
		n = int(sRef.len)
	}
	var tRef sliceRef
	if n > 0 {
		var dst []TypeId
		tRef, dst = c.typeIdPool.alloc(n)
		copied := copy(dst, targetIds)
		if copied < n && extraTarget != nil {
			dst[copied] = extraTarget.id
		}
	}
	return c.allocMapper(mapperData{
		kind: TypeMapperKindArray,
		a:    sRef.off,
		b:    tRef.off,
		c:    sRef.len,
	})
}

func (c *Checker) newArrayToSingleTypeMapperFromRef(sRef sliceRef, target *Type) MapperId {
	return c.allocMapper(mapperData{
		kind: TypeMapperKindArrayToSingle,
		a:    sRef.off,
		b:    uint32(typeIdOf(target)),
		c:    sRef.len,
	})
}

func (c *Checker) combineTypeMappers(m1 MapperId, m2 MapperId) MapperId {
	if m1 != NoMapper {
		return c.newCompositeTypeMapper(m1, m2)
	}
	return m2
}

func (c *Checker) mapTypeWithCompositeMapper(t *Type, m1 MapperId, m2 MapperId) *Type {
	if m1 == NoMapper {
		return c.getMappedType(t, m2)
	}
	t1 := c.getMappedType(t, m1)
	if t1 != t {
		return c.instantiateType(t1, m2)
	}
	return c.getMappedType(t, m2)
}

func (c *Checker) mergeTypeMappers(m1 MapperId, m2 MapperId) MapperId {
	if m1 != NoMapper {
		return c.newMergedTypeMapper(m1, m2)
	}
	return m2
}

func (c *Checker) prependTypeMapping(source *Type, target *Type, mapper MapperId) MapperId {
	s := getNonDistributedTypeParameter(source)
	if mapper == NoMapper {
		return c.newSimpleTypeMapper(s, target)
	}
	return c.newMergedTypeMapper(c.newSimpleTypeMapper(s, target), mapper)
}

func (c *Checker) appendTypeMapping(mapper MapperId, source *Type, target *Type) MapperId {
	s := getNonDistributedTypeParameter(source)
	if mapper == NoMapper {
		return c.newSimpleTypeMapper(s, target)
	}
	return c.newMergedTypeMapper(mapper, c.newSimpleTypeMapper(s, target))
}

// Maps forward-references to later types parameters to the empty object type.
// This is used during inference when instantiating type parameter defaults.
func (c *Checker) newBackreferenceMapper(context *InferenceContext, index int) MapperId {
	forwardInferences := context.inferences[index:]
	typeParameters := core.Map(forwardInferences, func(i *InferenceInfo) *Type {
		return i.typeParameter
	})
	return c.newArrayToSingleTypeMapper(typeParameters, c.unknownType)
}

func (c *Checker) newSimpleTypeMapper(source *Type, target *Type) MapperId {
	return c.allocMapper(mapperData{
		kind: TypeMapperKindSimple,
		a:    uint32(typeIdOf(source)),
		b:    uint32(typeIdOf(target)),
	})
}

func (c *Checker) newArrayTypeMapper(sources []*Type, targets []*Type) MapperId {
	if len(targets) > len(sources) {
		targets = targets[:len(sources)]
	}
	sRef := c.allocTypeIdSlice(sources)
	var tRef sliceRef
	if len(targets) > 0 {
		tRef = c.allocTypeIdSlice(targets)
	}
	return c.allocMapper(mapperData{
		kind: TypeMapperKindArray,
		a:    sRef.off,
		b:    tRef.off,
		c:    sRef.len,
	})
}

func (c *Checker) newArrayToSingleTypeMapper(sources []*Type, target *Type) MapperId {
	sRef := c.allocTypeIdSlice(sources)
	return c.allocMapper(mapperData{
		kind: TypeMapperKindArrayToSingle,
		a:    sRef.off,
		b:    uint32(typeIdOf(target)),
		c:    sRef.len,
	})
}

func (c *Checker) newDeferredTypeMapper(sources []*Type, targets []func() *Type) MapperId {
	sRef := c.allocTypeIdSlice(sources)
	idx := uint32(len(c.deferredMappers))
	c.deferredMappers = append(c.deferredMappers, targets)
	return c.allocMapper(mapperData{
		kind: TypeMapperKindDeferred,
		a:    sRef.off,
		b:    idx,
		c:    sRef.len,
	})
}

func (c *Checker) newFunctionTypeMapper(fn func(*Type) *Type) MapperId {
	idx := uint32(len(c.fnMappers))
	c.fnMappers = append(c.fnMappers, fn)
	return c.allocMapper(mapperData{
		kind: TypeMapperKindFunction,
		a:    idx,
	})
}

func (c *Checker) newMergedTypeMapper(m1 MapperId, m2 MapperId) MapperId {
	return c.allocMapper(mapperData{
		kind: TypeMapperKindMerged,
		a:    uint32(m1),
		b:    uint32(m2),
	})
}

func (c *Checker) newCompositeTypeMapper(m1 MapperId, m2 MapperId) MapperId {
	return c.allocMapper(mapperData{
		kind: TypeMapperKindComposite,
		a:    uint32(m1),
		b:    uint32(m2),
	})
}

func (c *Checker) registerInferenceContext(n *InferenceContext) uint32 {
	idx := uint32(len(c.inferenceContexts))
	c.inferenceContexts = append(c.inferenceContexts, n)
	return idx
}

func (c *Checker) mapTypesWithMapper(types []*Type, m MapperId) []*Type {
	if len(types) == 0 {
		return nil
	}
	res := make([]*Type, len(types))
	for i, t := range types {
		res[i] = c.mapTypeWithMapper(t, m)
	}
	return res
}

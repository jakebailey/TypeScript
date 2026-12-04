package checker

import (
	"encoding/binary"
	"reflect"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"testing"
	"unsafe"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/race"
	"github.com/zeebo/xxh3"
	"gotest.tools/v3/assert"
)

func TestCheckerNodeLinkStores(t *testing.T) {
	t.Parallel()
	f := ast.NewNodeFactory(ast.NodeFactoryHooks{})
	first := &Checker{}
	second := &Checker{}
	nodes := make([]*ast.Node, 4096)
	for i := range nodes {
		node := f.NewIdentifier(strconv.Itoa(i))
		if i%2 == 0 {
			ast.GetNodeId(node)
		}
		nodes[i] = node
		assert.Assert(t, !first.typeNodeLinks.Has(node))
		assert.Assert(t, !first.signatureLinks.Has(node))
		first.typeNodeLinks.Get(node).resolvedType = TypeId(i + 1)
		first.signatureLinks.Get(node).resolvedSignature = SignatureId(i + 1)
		second.typeNodeLinks.Get(node).resolvedType = TypeId(i + 2)
		second.signatureLinks.Get(node).resolvedSignature = SignatureId(i + 2)
	}
	f.ReleaseArenas()
	runtime.GC()
	for i, node := range nodes {
		assert.Equal(t, first.typeNodeLinks.Get(node).resolvedType, TypeId(i+1))
		assert.Equal(t, first.signatureLinks.Get(node).resolvedSignature, SignatureId(i+1))
		assert.Equal(t, second.typeNodeLinks.Get(node).resolvedType, TypeId(i+2))
		assert.Equal(t, second.signatureLinks.Get(node).resolvedSignature, SignatureId(i+2))
	}
	clone := nodes[0].Clone(f)
	assert.Assert(t, !first.typeNodeLinks.Has(clone))
	assert.Assert(t, !first.signatureLinks.Has(clone))
}

func TestTypeCasts(t *testing.T) {
	t.Parallel()
	tests := []struct {
		kind          typeKind
		cast          func(*Type) any
		isConstrained bool
		isStructured  bool
		isObject      bool
		isTypeRef     bool
		isInterface   bool
		isUnionOrInt  bool
	}{
		{typeKindIntrinsic, func(t *Type) any { return t.AsIntrinsicType() }, false, false, false, false, false, false},
		{typeKindLiteral, func(t *Type) any { return t.AsLiteralType() }, false, false, false, false, false, false},
		{typeKindUniqueESSymbol, func(t *Type) any { return t.AsUniqueESSymbolType() }, false, false, false, false, false, false},
		{typeKindTypeParameter, func(t *Type) any { return t.AsTypeParameter() }, true, false, false, false, false, false},
		{typeKindIndex, func(t *Type) any { return t.AsIndexType() }, true, false, false, false, false, false},
		{typeKindIndexedAccess, func(t *Type) any { return t.AsIndexedAccessType() }, true, false, false, false, false, false},
		{typeKindTemplateLiteral, func(t *Type) any { return t.AsTemplateLiteralType() }, true, false, false, false, false, false},
		{typeKindStringMapping, func(t *Type) any { return t.AsStringMappingType() }, true, false, false, false, false, false},
		{typeKindSubstitution, func(t *Type) any { return t.AsSubstitutionType() }, true, false, false, false, false, false},
		{typeKindConditional, func(t *Type) any { return t.AsConditionalType() }, true, false, false, false, false, false},
		{typeKindObject, func(t *Type) any { return t.AsObjectType() }, true, true, true, false, false, false},
		{typeKindTypeReference, func(t *Type) any { return t.AsTypeReference() }, true, true, true, true, false, false},
		{typeKindInterface, func(t *Type) any { return t.AsInterfaceType() }, true, true, true, true, true, false},
		{typeKindTuple, func(t *Type) any { return t.AsTupleType() }, true, true, true, true, true, false},
		{typeKindInstantiationExpression, func(t *Type) any { return t.AsInstantiationExpressionType() }, true, true, true, false, false, false},
		{typeKindMapped, func(t *Type) any { return t.AsMappedType() }, true, true, true, false, false, false},
		{typeKindReverseMapped, func(t *Type) any { return t.AsReverseMappedType() }, true, true, true, false, false, false},
		{typeKindEvolvingArray, func(t *Type) any { return t.AsEvolvingArrayType() }, true, true, true, false, false, false},
		{typeKindUnion, func(t *Type) any { return t.AsUnionType() }, true, true, false, false, false, true},
		{typeKindIntersection, func(t *Type) any { return t.AsIntersectionType() }, true, true, false, false, false, true},
	}
	c := &Checker{}
	c.checkerSlot = registerCheckerSlot(c)
	for _, test := range tests {
		typ := c.allocType(TypeFlagsAny, ObjectFlagsNone, test.kind)
		runtime.GC()
		assert.Assert(t, test.cast(typ) != nil)
		assert.Equal(t, typ.AsConstrainedType() != nil, test.isConstrained)
		assert.Equal(t, typ.AsStructuredType() != nil, test.isStructured)
		assert.Equal(t, typ.AsObjectType() != nil, test.isObject)
		assert.Equal(t, typ.AsTypeReference() != nil, test.isTypeRef)
		assert.Equal(t, typ.AsInterfaceType() != nil, test.isInterface)
		assert.Equal(t, typ.AsUnionOrIntersectionType() != nil, test.isUnionOrInt)
		typ.flags = TypeFlagsNever
		typ.objectFlags = ObjectFlagsReference
		assert.Assert(t, test.cast(typ) != nil)
		assert.Assert(t, didPanic(func() { typ.AsLiteralType() }) == (test.kind != typeKindLiteral))
	}
}

func didPanic(f func()) (panicked bool) {
	defer func() { panicked = recover() != nil }()
	f()
	return false
}

func TestTypeHeaderSize(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(Type{}), uintptr(24))
	assert.Equal(t, unsafe.Sizeof(typeSlot{}), uintptr(64))
	assert.Equal(t, unsafe.Sizeof(typeSlot{}), uintptr(typeSlotSize))
	for _, s := range []struct {
		name string
		size uintptr
	}{
		{"IntrinsicType", unsafe.Sizeof(IntrinsicType{})},
		{"LiteralType", unsafe.Sizeof(LiteralType{})},
		{"UniqueESSymbolType", unsafe.Sizeof(UniqueESSymbolType{})},
		{"TypeParameter", unsafe.Sizeof(TypeParameter{})},
		{"IndexType", unsafe.Sizeof(IndexType{})},
		{"IndexedAccessType", unsafe.Sizeof(IndexedAccessType{})},
		{"TemplateLiteralType", unsafe.Sizeof(TemplateLiteralType{})},
		{"StringMappingType", unsafe.Sizeof(StringMappingType{})},
		{"SubstitutionType", unsafe.Sizeof(SubstitutionType{})},
		{"ConditionalType", unsafe.Sizeof(ConditionalType{})},
		{"ObjectType", unsafe.Sizeof(ObjectType{})},
		{"TypeReference", unsafe.Sizeof(TypeReference{})},
		{"InterfaceType", unsafe.Sizeof(InterfaceType{})},
		{"TupleType", unsafe.Sizeof(TupleType{})},
		{"InstantiationExpressionType", unsafe.Sizeof(InstantiationExpressionType{})},
		{"MappedType", unsafe.Sizeof(MappedType{})},
		{"ReverseMappedType", unsafe.Sizeof(ReverseMappedType{})},
		{"EvolvingArrayType", unsafe.Sizeof(EvolvingArrayType{})},
		{"UnionType", unsafe.Sizeof(UnionType{})},
		{"IntersectionType", unsafe.Sizeof(IntersectionType{})},
	} {
		t.Logf("%s: %d bytes", s.name, s.size)
		assert.Assert(t, s.size <= 64, "%s size %d > 64", s.name, s.size)
	}
}

func assertZeroPointers(t *testing.T, rt reflect.Type, path string) {
	t.Helper()
	switch rt.Kind() {
	case reflect.Bool, reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr,
		reflect.Float32, reflect.Float64, reflect.Complex64, reflect.Complex128:
		return
	case reflect.Array:
		assertZeroPointers(t, rt.Elem(), path+"[]")
		return
	case reflect.Struct:
		for i := range rt.NumField() {
			f := rt.Field(i)
			assertZeroPointers(t, f.Type, path+"."+f.Name)
		}
		return
	default:
		t.Errorf("noscan violation: %s has pointer-containing kind %s (%s)", path, rt.Kind(), rt)
	}
}

func TestNoscanStructsHaveZeroPointers(t *testing.T) {
	t.Parallel()
	typesToCheck := []reflect.Type{
		reflect.TypeFor[Type](),
		reflect.TypeFor[typeSlot](),
		reflect.TypeFor[ConstrainedType](),
		reflect.TypeFor[StructuredType](),
		reflect.TypeFor[UnionOrIntersectionType](),
		reflect.TypeFor[IntrinsicType](),
		reflect.TypeFor[LiteralType](),
		reflect.TypeFor[UniqueESSymbolType](),
		reflect.TypeFor[TypeParameter](),
		reflect.TypeFor[IndexType](),
		reflect.TypeFor[IndexedAccessType](),
		reflect.TypeFor[TemplateLiteralType](),
		reflect.TypeFor[StringMappingType](),
		reflect.TypeFor[SubstitutionType](),
		reflect.TypeFor[ConditionalType](),
		reflect.TypeFor[ObjectType](),
		reflect.TypeFor[TypeReference](),
		reflect.TypeFor[InterfaceType](),
		reflect.TypeFor[TupleType](),
		reflect.TypeFor[InstantiationExpressionType](),
		reflect.TypeFor[MappedType](),
		reflect.TypeFor[ReverseMappedType](),
		reflect.TypeFor[EvolvingArrayType](),
		reflect.TypeFor[UnionType](),
		reflect.TypeFor[IntersectionType](),
		reflect.TypeFor[Signature](),
		reflect.TypeFor[signatureExtra](),
		reflect.TypeFor[IndexInfo](),
		reflect.TypeFor[structuredTypeExtra](),
		reflect.TypeFor[LazyState](),
		reflect.TypeFor[TypeAlias](),
		reflect.TypeFor[ConditionalRoot](),
		reflect.TypeFor[ast.FlowNode](),
		reflect.TypeFor[FlowLoopKey](),
		reflect.TypeFor[interfaceData](),
		reflect.TypeFor[tupleData](),
		reflect.TypeFor[TupleElementInfo](),
		reflect.TypeFor[mappedData](),
		reflect.TypeFor[compositeExtra](),
		reflect.TypeFor[conditionalExtra](),
		reflect.TypeFor[TypePredicate](),
		reflect.TypeFor[CompositeSignature](),
		reflect.TypeFor[checkerSymEntry](),
	}
	for _, rt := range typesToCheck {
		assertZeroPointers(t, rt, rt.Name())
	}
}

func TestKeyBuilder(t *testing.T) {
	t.Parallel()
	for _, count := range []int{0, 1, 46, 47, 256, 4096} {
		t.Run(strconv.Itoa(count), func(t *testing.T) {
			t.Parallel()
			types := make([]*Type, count)
			var expected []byte
			prefix := strings.Repeat("x", count)
			expected = append(expected, prefix...)
			expected = append(expected, 17)
			expected = binary.LittleEndian.AppendUint32(expected, 123)
			expected = binary.LittleEndian.AppendUint64(expected, uint64(count))
			for i := range types {
				types[i] = &Type{id: TypeId(i + 1)}
				expected = binary.LittleEndian.AppendUint32(expected, uint32(i+1))
			}
			expected = append(expected, "suffix"...)
			var builder keyBuilder
			builder.writeString(prefix)
			builder.writeByte(17)
			builder.writeUint32(123)
			builder.writeTypes(types)
			builder.writeString("suffix")
			assert.Equal(t, builder.hash(), CacheHashKey(xxh3.Hash128(expected)))
			assert.Equal(t, builder.hash(), CacheHashKey(xxh3.Hash128(expected)))
		})
	}
}

func TestTypeListKeyAllocations(t *testing.T) { //nolint:paralleltest
	if race.Enabled {
		t.Skip("race instrumentation changes hashing allocations")
	}
	for _, count := range []int{8, 46, 47, 256, 4096} {
		types := make([]*Type, count)
		for i := range types {
			types[i] = &Type{id: TypeId(i + 1)}
		}
		allocations := testing.AllocsPerRun(10, func() { getTypeListKey(types) })
		expected := float64(0)
		if count > 46 {
			expected = 1
		}
		assert.Equal(t, allocations, expected, "type list length %d", count)
	}
}

func BenchmarkTypeListKey(b *testing.B) {
	for _, count := range []int{8, 46, 47, 256, 4096} {
		b.Run(strconv.Itoa(count), func(b *testing.B) {
			types := make([]*Type, count)
			for i := range types {
				types[i] = &Type{id: TypeId(i + 1)}
			}
			b.ReportAllocs()
			for b.Loop() {
				getTypeListKey(types)
			}
		})
	}
}

func newCompositeTestChecker() (*Checker, []*Type) {
	c := &Checker{
		strictNullChecks:      true,
		unionOfUnionTypes:     make(map[UnionOfUnionKey]TypeId),
		subtypeReductionCache: make(map[CacheHashKey][]*Type),
	}
	c.checkerSlot = registerCheckerSlot(c)
	c.compareSymbols = c.compareSymbolsWorker
	c.compareSymIds = c.compareSymIdsWorker
	c.neverType = c.newIntrinsicType(TypeFlagsNever, "never")
	c.unknownType = c.newIntrinsicType(TypeFlagsUnknown, "unknown")
	types := []*Type{
		c.newIntrinsicType(TypeFlagsString, "string"),
		c.newIntrinsicType(TypeFlagsNumber, "number"),
		c.newIntrinsicType(TypeFlagsESSymbol, "symbol"),
	}
	return c, types
}

func TestCompositeTypeOwnsConstituents(t *testing.T) {
	t.Parallel()
	c, types := newCompositeTestChecker()
	borrowed := slices.Clone(types)
	union := c.getUnionTypeFromSortedList(borrowed, ObjectFlagsNone, nil, nil)
	borrowed[0] = c.neverType
	assert.Assert(t, slices.Equal(union.Types(), types))
	objects := []*Type{
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
	}
	intersection := c.getIntersectionType(objects)
	objects[0] = c.neverType
	assert.Assert(t, intersection.Types()[0] != c.neverType)
	reduced := c.removeSubtypes(borrowed, false)
	expected := slices.Clone(reduced)
	borrowed[0] = types[0]
	assert.Assert(t, slices.Equal(reduced, expected))
}

func TestCompositeTypeCacheHitAllocations(t *testing.T) { //nolint:paralleltest
	if race.Enabled {
		t.Skip("race instrumentation changes hashing allocations")
	}
	c, types := newCompositeTestChecker()
	union := c.getUnionType(types)
	filtered := c.removeType(union, types[1])
	objects := []*Type{
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
	}
	intersection := c.getIntersectionType(objects)
	assert.Equal(t, testing.AllocsPerRun(10, func() { c.getUnionType(types) }), float64(0))
	assert.Equal(t, testing.AllocsPerRun(10, func() { c.getIntersectionType(objects) }), float64(0))
	assert.Equal(t, testing.AllocsPerRun(10, func() { c.mapType(union, func(t *Type) *Type { return t }) }), float64(0))
	assert.Equal(t, testing.AllocsPerRun(10, func() {
		c.mapType(union, func(t *Type) *Type {
			if t == types[1] {
				return nil
			}
			return t
		})
	}), float64(0))
	assert.Equal(t, testing.AllocsPerRun(10, func() { c.removeType(union, types[1]) }), float64(0))
	assert.Equal(t, c.removeType(union, types[1]), filtered)
	assert.Equal(t, c.getIntersectionType(objects), intersection)
}

func TestTemporaryTypeSetReuse(t *testing.T) {
	t.Parallel()
	c, primitives := newCompositeTestChecker()
	for _, count := range []int{3, 17, 80, 300, 5000, 3} {
		objects := make([]*Type, count)
		for i := range objects {
			objects[i] = c.newObjectType(ObjectFlagsInterface, nil)
		}
		intersection := c.getIntersectionType(objects)
		assert.Assert(t, slices.Equal(intersection.Types(), objects))
		union := c.getUnionType(objects)
		assert.Assert(t, slices.Equal(union.Types(), objects))
		mapped := c.mapType(union, func(typ *Type) *Type {
			c.getIntersectionType(objects[:2])
			if typ == objects[1] {
				return nil
			}
			return typ
		})
		expected := slices.Clone(objects)
		expected = slices.Delete(expected, 1, 2)
		assert.Assert(t, slices.Equal(mapped.Types(), expected))
		assert.Equal(t, c.removeType(union, objects[1]), mapped)
		assert.Assert(t, c.mapType(union, func(*Type) *Type { return nil }) == nil)
		assert.Equal(t, c.getIntersectionType(objects), intersection)
		for set := c.freeTypeSets; set != nil; set = set.next {
			assert.Equal(t, len(set.values), 0)
			assert.Assert(t, !set.active)
			assert.Assert(t, cap(set.values) <= 4096)
			for _, typ := range set.values[:cap(set.values)] {
				assert.Assert(t, typ == nil)
			}
			for _, typ := range set.inline {
				assert.Assert(t, typ == nil)
			}
		}
	}
	left := c.getUnionType(primitives[:2])
	right := c.getUnionType(primitives[1:])
	assert.Equal(t, c.getIntersectionType([]*Type{left, right}), primitives[1])
}

func TestIntersectionReductionAllocations(t *testing.T) { //nolint:paralleltest
	if race.Enabled {
		t.Skip("race instrumentation changes hashing allocations")
	}
	c, _ := newCompositeTestChecker()
	members := ast.NewSymbolTable()
	for i := range 128 {
		name := strconv.Itoa(i)
		members.Set(name, c.newSymbol(ast.SymbolFlagsProperty, name))
	}
	object := c.newAnonymousType(nil, members, nil, nil, nil)
	intersection := c.newIntersectionType(ObjectFlagsNone, []*Type{object, object})
	assert.Assert(t, !c.somePropertyReducesToNever(intersection))
	assert.Equal(t, testing.AllocsPerRun(10, func() {
		assert.Assert(t, !c.somePropertyReducesToNever(intersection))
	}), float64(0))
}

func TestTemporaryPropertyCounts(t *testing.T) {
	t.Parallel()
	c := &Checker{}
	names := func(p *temporaryPropertyCounts) []string {
		var result []string
		for _, e := range p.entries {
			result = append(result, e.name.String())
		}
		return result
	}
	outer := c.getTemporaryPropertyCounts()
	outer.Add("second")
	outer.Add("first")
	outer.Add("second")
	assert.Assert(t, slices.Equal(names(outer), []string{"second", "first"}))
	inner := c.getTemporaryPropertyCounts()
	assert.Assert(t, inner != outer)
	inner.Add("first")
	assert.Equal(t, outer.Count("first"), 1)
	assert.Equal(t, outer.Count("second"), 2)
	c.releaseTemporaryPropertyCounts(inner)
	assert.Equal(t, inner.Size(), 0)
	assert.Equal(t, inner.Count("first"), 0)
	reused := c.getTemporaryPropertyCounts()
	assert.Equal(t, reused, inner)
	reused.Add("second")
	reused.Add("first")
	assert.Assert(t, slices.Equal(names(reused), []string{"second", "first"}))
	assert.Equal(t, outer.Count("first"), 1)
	c.releaseTemporaryPropertyCounts(reused)
	c.releaseTemporaryPropertyCounts(outer)
	runtime.GC()
	reused = c.getTemporaryPropertyCounts()
	assert.Equal(t, reused.Size(), 0)
	assert.Equal(t, reused.Count("second"), 0)
	for i := range 4097 {
		reused.Add(strconv.Itoa(i))
	}
	c.releaseTemporaryPropertyCounts(reused)
	for counts := c.freePropertyCounts; counts != nil; counts = counts.next {
		assert.Assert(t, counts != reused)
		assert.Equal(t, counts.Size(), 0)
	}
	assert.Assert(t, c.getTemporaryPropertyCounts() != reused)
	other := &Checker{}
	assert.Assert(t, other.getTemporaryPropertyCounts() != outer)
}

func TestIntersectionReductionReentrancy(t *testing.T) {
	t.Parallel()
	c, _ := newCompositeTestChecker()
	property := c.newSymbol(ast.SymbolFlagsProperty, "value")
	object := c.newAnonymousType(nil, ast.SymbolTableOf("value", property), nil, nil, nil)
	inner := c.newIntersectionType(ObjectFlagsNone, []*Type{object, object})
	outer := c.newIntersectionType(ObjectFlagsNone, []*Type{inner, object})
	assert.Equal(t, c.getReducedType(outer), outer)
	assert.Equal(t, c.getReducedType(inner), inner)
	assert.Equal(t, c.getPropertyOfUnionOrIntersectionType(outer, "value", true), property)
	assert.Assert(t, c.freePropertyCounts != nil)
	assert.Assert(t, c.freePropertyCounts.next != nil)
	workspace := c.freePropertyCounts
	conflicting := c.newSymbolEx(ast.SymbolFlagsProperty, "value", ast.CheckFlagsContainsPrivate)
	c.symTableSet(outer.AsUnionOrIntersectionType().getPropertyCacheWithoutFunctionPropertyAugment(c), "value", conflicting)
	assert.Assert(t, c.somePropertyReducesToNever(outer))
	assert.Equal(t, c.freePropertyCounts, workspace)
	for counts := c.freePropertyCounts; counts != nil; counts = counts.next {
		assert.Equal(t, counts.Size(), 0)
		assert.Equal(t, counts.Count("value"), 0)
	}
}

func BenchmarkCompositeTypeCacheHit(b *testing.B) {
	c, types := newCompositeTestChecker()
	union := c.getUnionType(types)
	objects := []*Type{
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
		c.newObjectType(ObjectFlagsInterface, nil),
	}

	c.getIntersectionType(objects)
	c.removeType(union, types[1])
	b.ReportAllocs()
	for b.Loop() {
		c.getUnionType(types)
		c.getIntersectionType(objects)
		c.mapType(union, func(t *Type) *Type { return t })
		c.removeType(union, types[1])
	}
}

func TestTypeMapperDispatch(t *testing.T) {
	t.Parallel()
	c, types := newCompositeTestChecker()
	source, target, other := types[0], types[1], types[2]
	simple := c.newSimpleTypeMapper(source, target)
	array := c.newArrayTypeMapper([]*Type{source, other}, []*Type{target, source})
	merged := c.newMergedTypeMapper(simple, array)
	for _, test := range []struct {
		mapper MapperId
		kind   TypeMapperKind
		result *Type
	}{
		{simple, TypeMapperKindSimple, target},
		{array, TypeMapperKindArray, target},
		{merged, TypeMapperKindMerged, target},
		{c.newArrayToSingleTypeMapper([]*Type{source}, target), TypeMapperKindArrayToSingle, target},
		{c.newDeferredTypeMapper([]*Type{source}, []func() *Type{func() *Type { return target }}), TypeMapperKindDeferred, target},
		{c.newFunctionTypeMapper(func(typ *Type) *Type {
			if typ == source {
				return target
			}
			return typ
		}), TypeMapperKindFunction, target},
		{c.newCompositeTypeMapper(c.newSimpleTypeMapper(other, target), simple), TypeMapperKindComposite, target},
	} {
		assert.Equal(t, c.mapperKind(test.mapper), test.kind)
		assert.Equal(t, c.mapTypeWithMapper(source, test.mapper), test.result)
		assert.Assert(t, !c.mapperMapsThisOnly(test.mapper))
	}
	assert.Equal(t, c.compareTypeMappers(simple, c.newSimpleTypeMapper(source, target)), 0)
	assert.Equal(t, c.compareTypeMappers(array, c.newArrayTypeMapper([]*Type{source, other}, []*Type{target, source})), 0)
	assert.Equal(t, c.compareTypeMappers(merged, c.newMergedTypeMapper(simple, array)), 0)
	this := c.newTypeParameter(nil)
	this.AsTypeParameter().isThisType = true
	for _, mapper := range []MapperId{
		c.newSimpleTypeMapper(this, target),
		c.newArrayTypeMapper([]*Type{this}, []*Type{target}),
		c.newArrayToSingleTypeMapper([]*Type{this}, target),
		c.newDeferredTypeMapper([]*Type{this}, []func() *Type{func() *Type { return target }}),
	} {
		assert.Assert(t, c.mapperMapsThisOnly(mapper))
		assert.Equal(t, c.mapTypeWithMapper(this, mapper), target)
		assert.Equal(t, c.mapTypeWithMapper(other, mapper), other)
	}
}

func TestCompactTypeMapperLayout(t *testing.T) {
	t.Parallel()
	assert.Assert(t, unsafe.Sizeof(mapperData{}) <= 2*unsafe.Sizeof(uintptr(0)))
	c, types := newCompositeTestChecker()
	mapper := c.newSimpleTypeMapper(types[0], types[1])
	runtime.GC()
	assert.Equal(t, c.mapTypeWithMapper(types[0], mapper), types[1])
	runtime.KeepAlive(c)
}

func TestInferenceContextMappers(t *testing.T) { //nolint:paralleltest
	c, types := newCompositeTestChecker()
	c.errorType = types[0]
	info := newInferenceInfo(types[0])
	info.inferredType = types[1]
	info.candidates = []*Type{types[1]}
	context := c.newInferenceContextWorker([]*InferenceInfo{info}, nil, InferenceFlagsNone, nil)
	assert.Equal(t, c.mapTypeWithMapper(types[0], context.nonFixingMapper), types[1])
	assert.Assert(t, !info.isFixed)
	clone := c.cloneInferenceContext(context, InferenceFlagsNone)
	clone.inferences[0].candidates[0] = types[2]
	assert.Equal(t, info.candidates[0], types[1])
	assert.Equal(t, c.mapTypeWithMapper(types[0], context.mapper), types[0])
	assert.Assert(t, info.isFixed)
	assert.Assert(t, !clone.inferences[0].isFixed)
	assert.Equal(t, c.mapTypeWithMapper(types[2], context.mapper), types[2])
	runtime.GC()
	assert.Equal(t, c.mapTypeWithMapper(types[0], context.nonFixingMapper), types[0])
}

func TestCompactValueSymbolLinksLayout(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(ValueSymbolLinks{}), uintptr(16))
	assert.Equal(t, unsafe.Sizeof(valueSymbolExtra{}), uintptr(24))
	c, types := newCompositeTestChecker()
	var links ValueSymbolLinks
	assert.Assert(t, links.getWriteType(c) == nil)
	assert.Assert(t, links.getNameType(c) == nil)
	assert.Assert(t, links.getContainingType(c) == nil)
	links.setWriteType(c, nil)
	links.setNameType(c, nil)
	links.setContainingType(c, nil)
	assert.Assert(t, links.extra == 0)
	links.setWriteType(c, types[0])
	extra := links.extra
	links.setNameType(c, types[1])
	links.setContainingType(c, types[2])
	assert.Equal(t, links.extra, extra)
	for range 1024 {
		var other ValueSymbolLinks
		other.setNameType(c, types[2])
	}
	runtime.GC()
	assert.Equal(t, links.getWriteType(c), types[0])
	assert.Equal(t, links.getNameType(c), types[1])
	assert.Equal(t, links.getContainingType(c), types[2])
	links.setNameType(c, nil)
	assert.Assert(t, links.getNameType(c) == nil)
	assert.Equal(t, links.getWriteType(c), types[0])
	assert.Equal(t, links.getContainingType(c), types[2])
}

func TestUnionIntersectionPropertyCacheSharing(t *testing.T) {
	t.Parallel()
	for _, intersection := range []bool{false, true} {
		for _, augmentedFirst := range []bool{false, true} {
			t.Run(strconv.FormatBool(intersection)+"/"+strconv.FormatBool(augmentedFirst), func(t *testing.T) {
				t.Parallel()
				c, _ := newCompositeTestChecker()
				members := ast.NewSymbolTable()
				for i := range 300 {
					name := strconv.Itoa(i)
					members.Set(name, c.newSymbol(ast.SymbolFlagsProperty, name))
				}
				members.Set("", c.newSymbol(ast.SymbolFlagsProperty, ""))
				object := c.newAnonymousType(nil, members, nil, nil, nil)
				var typ *Type
				if intersection {
					typ = c.newIntersectionType(ObjectFlagsNone, []*Type{object, object})
				} else {
					typ = c.newUnionType(ObjectFlagsNone, []*Type{object, object})
				}
				data := typ.AsUnionOrIntersectionType()
				for name, symbol := range members.All() {
					assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, !augmentedFirst), symbol)
					assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, augmentedFirst), symbol)
				}
				assert.Equal(t, c.symTableLen(data.getPropertyCacheWithoutFunctionPropertyAugment(c)), members.Len())
				if !augmentedFirst {
					assert.Assert(t, data.propertyCache == 0)
				}
				runtime.GC()
				for name, symbol := range members.All() {
					assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, true), symbol)
					assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, false), symbol)
				}
				runtime.KeepAlive(c)
			})
		}
	}
}

func TestUnionIntersectionPropertyCacheModes(t *testing.T) {
	t.Parallel()
	for _, intersection := range []bool{false, true} {
		t.Run(strconv.FormatBool(intersection), func(t *testing.T) {
			t.Parallel()
			c, _ := newCompositeTestChecker()
			var typ *Type
			if intersection {
				typ = c.newIntersectionType(ObjectFlagsNone, nil)
			} else {
				typ = c.newUnionType(ObjectFlagsNone, nil)
			}
			data := typ.AsUnionOrIntersectionType()
			assert.Assert(t, c.getUnionOrIntersectionProperty(typ, "missing", true) == nil)
			assert.Assert(t, c.getUnionOrIntersectionProperty(typ, "missing", false) == nil)
			assert.Assert(t, data.propertyCache == 0)
			assert.Assert(t, data.getPropertyCacheWithoutFunctionPropertyAugment(c) == 0)
			noAugCache := c.newCheckerSymTable(0)
			data.ensureCompositeExtra(c).propertyCacheWithoutFunctionPropertyAugment = noAugCache
			data.propertyCache = c.newCheckerSymTable(0)
			for _, flags := range []ast.CheckFlags{ast.CheckFlagsReadPartial, ast.CheckFlagsWritePartial} {
				name := strconv.Itoa(int(flags))
				partial := c.newSymbolEx(ast.SymbolFlagsProperty, name, flags)
				complete := c.newSymbol(ast.SymbolFlagsProperty, name)
				c.symTableSet(noAugCache, name, partial)
				assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, true), partial)
				assert.Assert(t, c.getUnionOrIntersectionProperty(typ, name, false) == nil)
				assert.Equal(t, c.getPropertyOfUnionOrIntersectionType(typ, name, true) == nil, flags&ast.CheckFlagsReadPartial != 0)
				c.symTableSet(data.propertyCache, name, complete)
				assert.Equal(t, c.getUnionOrIntersectionProperty(typ, name, false), complete)
			}
			nonAugmented := c.newSymbol(ast.SymbolFlagsProperty, "different")
			augmented := c.newSymbol(ast.SymbolFlagsProperty, "different")
			c.symTableSet(noAugCache, "different", nonAugmented)
			c.symTableSet(data.propertyCache, "different", augmented)
			assert.Equal(t, c.getUnionOrIntersectionProperty(typ, "different", true), nonAugmented)
			assert.Equal(t, c.getUnionOrIntersectionProperty(typ, "different", false), augmented)
		})
	}
}

func TestCompactStructuredTypeLayout(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(StructuredType{}), unsafe.Sizeof(ConstrainedType{})+16)
}

func TestStructuredTypeExtra(t *testing.T) {
	t.Parallel()
	c, types := newCompositeTestChecker()
	data := c.newAnonymousType(nil, nil, nil, nil, nil).AsStructuredType()
	assert.Assert(t, data.extra == 0)
	assert.Assert(t, data.CallSignatures() == nil)
	assert.Assert(t, data.ConstructSignatures() == nil)
	assert.Assert(t, data.getIndexInfos(c) == nil)
	c.setStructuredTypeSignatures(data, nil, nil, nil)
	assert.Assert(t, data.extra == 0)

	call := c.newSignature(SignatureFlagsNone, nil, nil, nil, nil, nil, nil, 0)
	construct := c.newSignature(SignatureFlagsNone, nil, nil, nil, nil, nil, nil, 0)
	info := c.newIndexInfo(types[0], types[1], false, nil, nil)
	c.setStructuredTypeSignatures(data, []*Signature{call}, []*Signature{construct}, []*IndexInfo{info})
	assert.Equal(t, data.CallSignatures()[0], call)
	assert.Equal(t, data.ConstructSignatures()[0], construct)
	assert.Equal(t, cap(data.CallSignatures()), 1)
	assert.Equal(t, cap(data.ConstructSignatures()), 1)
	assert.Equal(t, data.getIndexInfos(c)[0], info)
	extraId := data.extra
	c.structuredTypeExtraArena.get(extraId).objectTypeWithoutAbstractConstructSignatures = types[2].id
	for range 1024 {
		other := c.newAnonymousType(nil, nil, []*Signature{call}, nil, nil)
		assert.Assert(t, other.AsStructuredType().extra != extraId)
	}
	runtime.GC()
	assert.Equal(t, data.CallSignatures()[0], call)
	assert.Equal(t, data.ConstructSignatures()[0], construct)
	assert.Equal(t, data.getIndexInfos(c)[0], info)
	assert.Equal(t, c.structuredTypeExtraArena.get(data.extra).objectTypeWithoutAbstractConstructSignatures, types[2].id)
	c.setStructuredTypeSignatures(data, nil, []*Signature{construct}, nil)
	assert.Equal(t, len(data.CallSignatures()), 0)
	assert.Equal(t, data.ConstructSignatures()[0], construct)
	assert.Assert(t, data.getIndexInfos(c) == nil)
	c.setStructuredTypeSignatures(data, nil, nil, nil)
	assert.Assert(t, data.CallSignatures() == nil)
	assert.Assert(t, data.ConstructSignatures() == nil)
	assert.Equal(t, data.extra, extraId)
	assert.Equal(t, c.structuredTypeExtraArena.get(extraId).objectTypeWithoutAbstractConstructSignatures, types[2].id)
	c.setStructuredTypeSignatures(data, nil, nil, []*IndexInfo{})
	assert.Assert(t, data.getIndexInfos(c) != nil)
	runtime.KeepAlive(c)
}

func TestCompactTypeNodeLinksLayout(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(TypeNodeLinks{}), uintptr(12))
	c, types := newCompositeTestChecker()
	var links TypeNodeLinks
	links.resolvedType = types[0].id
	assert.Assert(t, links.getOuterTypeParameters(c) == nil)
	links.setOuterTypeParameters(c, nil)
	assert.Assert(t, links.outerLenPlus1 == 0)
	links.setOuterTypeParameters(c, []*Type{})
	assert.Assert(t, links.getOuterTypeParameters(c) != nil)
	assert.Equal(t, len(links.getOuterTypeParameters(c)), 0)
	list := slices.Clone(types)
	links.setOuterTypeParameters(c, list)
	assert.Equal(t, links.getOuterTypeParameters(c)[0], types[0])
	for range 1024 {
		var other TypeNodeLinks
		other.setOuterTypeParameters(c, types)
	}
	runtime.GC()
	assert.Equal(t, links.getOuterTypeParameters(c)[0], types[0])
	assert.Equal(t, links.resolvedType, types[0].id)
	links.setOuterTypeParameters(c, nil)
	assert.Assert(t, links.getOuterTypeParameters(c) == nil)
	assert.Equal(t, links.resolvedType, types[0].id)
	runtime.KeepAlive(c)
}

func TestCompactSignatureLayout(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(Signature{}), uintptr(48))
	assert.Equal(t, unsafe.Sizeof(signatureExtra{}), uintptr(24))
}

func TestSignatureExtra(t *testing.T) {
	t.Parallel()
	c, types := newCompositeTestChecker()
	c.noTypePredicate = c.newTypePredicate(TypePredicateKindIdentifier, "", 0, nil)
	sig := c.newSignature(SignatureFlagsHasRestParameter, nil, nil, nil, nil, types[0], nil, 1)
	assert.Assert(t, sig.extra == 0)
	assert.Assert(t, sig.TypeParameters() == nil)
	assert.Assert(t, sig.ThisParameter() == nil)
	assert.Assert(t, sig.getComposite(c) == nil)
	assert.Assert(t, sig.getIsolatedSignatureType(c) == nil)
	assert.Assert(t, sig.getResolvedTypePredicate(c) == nil)
	assert.Equal(t, sig.resolvedMinArgumentCount, int32(-1))
	sig.setTypeParameters(c, nil)
	sig.setThisParameter(c, nil)
	sig.setComposite(c, nil)
	sig.setResolvedTypePredicate(c, nil)
	assert.Assert(t, sig.extra == 0)
	assert.Assert(t, c.getTypePredicateOfSignature(sig) == nil)
	assert.Equal(t, sig.getResolvedTypePredicate(c), c.noTypePredicate)
	assert.Assert(t, sig.extra == 0)
	assert.Assert(t, sig.flags&SignatureFlagsHasRestParameter != 0)
	assert.Equal(t, sig.Flags(), SignatureFlagsHasRestParameter)
	sig.setResolvedTypePredicate(c, nil)
	assert.Assert(t, sig.getResolvedTypePredicate(c) == nil)
	sig.setTypeParameters(c, []*Type{})
	assert.Assert(t, sig.TypeParameters() != nil)
	entry := sig.extra
	list := slices.Clone(types)
	sig.setTypeParameters(c, list)
	list[0] = types[1]
	assert.Equal(t, sig.TypeParameters()[0], types[0])
	parameter := &ast.Symbol{}
	sig.setThisParameter(c, parameter)
	predicate := c.newTypePredicate(TypePredicateKindIdentifier, "p", 0, types[0])
	sig.setResolvedTypePredicate(c, predicate)
	assert.Equal(t, c.getTypePredicateOfSignature(sig), predicate)
	composite := c.newCompositeSignature(true, []*Signature{sig})
	sig.setComposite(c, composite)
	sig.ensureExtra(c).isolatedSignatureType = types[2].id
	clone := c.cloneSignature(sig)
	assert.Assert(t, clone.extra != entry)
	assert.Equal(t, clone.getComposite(c), composite)
	assert.Equal(t, clone.ThisParameter(), parameter)
	assert.Equal(t, clone.TypeParameters()[0], types[0])
	assert.Assert(t, clone.getResolvedTypePredicate(c) == nil)
	assert.Assert(t, clone.getIsolatedSignatureType(c) == nil)
	clone.setThisParameter(c, nil)
	assert.Equal(t, sig.ThisParameter(), parameter)
	sig.setResolvedTypePredicate(c, c.noTypePredicate)
	assert.Assert(t, c.getTypePredicateOfSignature(sig) == nil)
	assert.Assert(t, c.signatureExtraArena.get(entry).resolvedTypePredicate == 0)
	sig.setResolvedTypePredicate(c, predicate)
	for range 1024 {
		other := c.newSignature(SignatureFlagsNone, nil, types, parameter, nil, nil, predicate, 0)
		other.setComposite(c, composite)
	}
	runtime.GC()
	assert.Equal(t, sig.extra, entry)
	assert.Equal(t, sig.getResolvedTypePredicate(c), predicate)
	assert.Equal(t, sig.Flags(), SignatureFlagsHasRestParameter)
	assert.Equal(t, sig.getIsolatedSignatureType(c), types[2])
	sig.setTypeParameters(c, nil)
	sig.setThisParameter(c, nil)
	sig.setComposite(c, nil)
	assert.Equal(t, sig.extra, entry)
	assert.Assert(t, sig.TypeParameters() == nil)
	assert.Equal(t, sig.resolvedReturnType, types[0].id)
	assert.Equal(t, sig.minArgumentCount, int32(1))
	assert.Equal(t, sig.getResolvedTypePredicate(c), predicate)
	runtime.KeepAlive(c)
}

func TestCheckerSymTable(t *testing.T) {
	t.Parallel()
	assert.Equal(t, unsafe.Sizeof(checkerSymEntry{}), uintptr(8))

	var tbl checkerSymTable
	for i := range 32 {
		k := core.InternAtom("k" + strconv.Itoa(i))
		assert.Assert(t, tbl.AddIfAbsentAtom(k, SymId(i+1)))
		assert.Assert(t, !tbl.AddIfAbsentAtom(k, SymId(i+100)))
		assert.Equal(t, tbl.FindAtom(k), i)
		assert.Equal(t, tbl.GetAtom(k), SymId(i+1))
	}
	assert.Equal(t, tbl.Len(), 32)
	k0 := core.InternAtom("k0")
	tbl.SetAtom(k0, SymId(999))
	assert.Equal(t, tbl.GetAtom(k0), SymId(999))
	assert.Equal(t, tbl.FindAtom(k0), 0)

	clone := tbl.Clone()
	assert.Equal(t, clone.Len(), 32)
	assert.Equal(t, clone.GetAtom(k0), SymId(999))
	tbl.SetAtom(k0, SymId(1))
	assert.Equal(t, clone.GetAtom(k0), SymId(999))

	// Clear and reuse across linear and indexed sizes.
	tbl.Clear()
	assert.Equal(t, tbl.Len(), 0)
	assert.Equal(t, tbl.FindAtom(k0), -1)
	for i := range 4 {
		k := core.InternAtom("small" + strconv.Itoa(i))
		tbl.SetAtom(k, SymId(i+10))
		assert.Equal(t, tbl.GetAtom(k), SymId(i+10))
	}
	smallClone := tbl.Clone()
	assert.Equal(t, smallClone.Len(), 4)
	assert.Equal(t, len(smallClone.index), 0)
	for i := range 20 {
		k := core.InternAtom("med" + strconv.Itoa(i))
		tbl.SetAtom(k, SymId(i+50))
		assert.Equal(t, tbl.GetAtom(k), SymId(i+50))
	}

	// Verify bit-31 dispatch between borrowed ast.SymbolTable and checkerSymTable.
	c, _ := newCompositeTestChecker()
	s1 := c.newSymbol(ast.SymbolFlagsProperty, "alpha")
	s2 := c.newSymbol(ast.SymbolFlagsProperty, "beta")
	astTbl := ast.SymbolTableOf("alpha", s1)
	astId := c.newSymTableId(astTbl)
	assert.Assert(t, astId != 0 && astId&checkerSymTableBit == 0)
	assert.Equal(t, c.symTableLen(astId), 1)
	assert.Equal(t, c.symTableGetAtom(astId, s1.NameAtom()), s1)
	assert.Assert(t, c.symTableGetAtom(astId, s2.NameAtom()) == nil)

	chkId := c.newCheckerSymTable(2)
	assert.Assert(t, chkId&checkerSymTableBit != 0)
	c.symTableSetAtom(chkId, s2.NameAtom(), s2)
	assert.Equal(t, c.symTableLen(chkId), 1)
	assert.Equal(t, c.symTableGetAtom(chkId, s2.NameAtom()), s2)
	assert.Equal(t, c.symTableGetAtomId(chkId, s2.NameAtom()), c.symToId(s2))

	// Regression check: setting symbol on a string literal preserves litKind in subKind.
	lit := c.newLiteralType(TypeFlagsStringLiteral|TypeFlagsEnumLiteral, "hello", nil)
	lit.setSymbol(c, s1)
	assert.Equal(t, lit.AsLiteralType().valueWith(c), any("hello"))
}

func TestClearableU32SetAndPool(t *testing.T) {
	t.Parallel()
	c := &Checker{}

	// Clear and reinsert without stale membership.
	s := c.getTempU32Set()
	assert.Assert(t, s.add(10))
	assert.Assert(t, !s.add(10))
	assert.Assert(t, s.has(10))
	assert.Assert(t, !s.has(20))
	s.clear()
	assert.Assert(t, !s.has(10))
	assert.Assert(t, s.add(10))
	assert.Assert(t, s.has(10))

	// Growth after clearing and strided keys (e.g. 1 + 64*i).
	s.clear()
	for i := range uint32(200) {
		k := 1 + 64*i
		assert.Assert(t, s.add(k))
		assert.Assert(t, !s.add(k))
	}
	for i := range uint32(200) {
		assert.Assert(t, s.has(1+64*i))
	}
	assert.Assert(t, !s.has(2))

	// Forced generation rollover wraps safely without exposing stale entries.
	s.gen = ^uint32(0)
	s.clear()
	assert.Equal(t, s.gen, uint32(1))
	assert.Assert(t, !s.has(1))
	assert.Assert(t, s.add(1))
	assert.Assert(t, s.has(1))

	// Pool reuse and isolation between nested borrows.
	c.putTempU32Set(s)
	reused := c.getTempU32Set()
	assert.Assert(t, reused == s)
	assert.Assert(t, !reused.has(1))
	assert.Assert(t, reused.add(42))
	nested := c.getTempU32Set()
	assert.Assert(t, nested != reused)
	assert.Assert(t, !nested.has(42))
	c.putTempU32Set(nested)
	c.putTempU32Set(reused)

	// Oversized sets are excluded from the pool.
	big := &clearableU32Set{}
	for i := range uint32(clearableU32SetMaxPoolSlots) {
		big.add(i + 1)
	}
	assert.Assert(t, len(big.slots) > clearableU32SetMaxPoolSlots)
	c.freeU32Sets = nil
	c.putTempU32Set(big)
	assert.Assert(t, c.freeU32Sets == nil)
}

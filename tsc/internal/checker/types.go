package checker

import (
	"math"
	"math/bits"
	"strings"
	"unsafe"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/evaluator"
	"github.com/microsoft/TypeScript/tsc/internal/jsnum"
)

//go:generate npx hereby generate:checker

type RelationCacheSizes struct {
	Assignable    int `json:"assignable"`
	Identity      int `json:"identity"`
	Subtype       int `json:"subtype"`
	StrictSubtype int `json:"strictSubtype"`
}

// ParseFlags

type ParseFlags uint32

const (
	ParseFlagsNone                   ParseFlags = 0
	ParseFlagsYield                  ParseFlags = 1 << 0
	ParseFlagsAwait                  ParseFlags = 1 << 1
	ParseFlagsType                   ParseFlags = 1 << 2
	ParseFlagsIgnoreMissingOpenBrace ParseFlags = 1 << 4
	ParseFlagsJSDoc                  ParseFlags = 1 << 5
)

type SignatureKind int32

const (
	SignatureKindCall SignatureKind = iota
	SignatureKindConstruct
)

type IndexKind int32

const (
	IndexKindString IndexKind = iota
	IndexKindNumber
)

type MemberOverrideStatus int32

const (
	MemberOverrideStatusNone MemberOverrideStatus = iota
	MemberOverrideStatusNeedsOverride
	MemberOverrideStatusHasInvalidOverride
)

type ContextFlags uint32

const (
	ContextFlagsNone                 ContextFlags = 0
	ContextFlagsSignature            ContextFlags = 1 << 0 // Obtaining contextual signature
	ContextFlagsNoConstraints        ContextFlags = 1 << 1 // Don't obtain type variable constraints
	ContextFlagsIgnoreNodeInferences ContextFlags = 1 << 2 // Ignore inference to current node and parent nodes out to the containing call for, for example, completions
	ContextFlagsSkipBindingPatterns  ContextFlags = 1 << 3 // Ignore contextual types applied by binding patterns
)

type TypeFormatFlags uint32

const (
	TypeFormatFlagsNone                               TypeFormatFlags = 0
	TypeFormatFlagsNoTruncation                       TypeFormatFlags = 1 << 0 // Don't truncate typeToString result
	TypeFormatFlagsWriteArrayAsGenericType            TypeFormatFlags = 1 << 1 // Write Array<T> instead T[]
	TypeFormatFlagsGenerateNamesForShadowedTypeParams TypeFormatFlags = 1 << 2 // When a type parameter T is shadowing another T, generate a name for it so it can still be referenced
	TypeFormatFlagsUseStructuralFallback              TypeFormatFlags = 1 << 3 // When an alias cannot be named by its symbol, rather than report an error, fallback to a structural printout if possible
	// hole because there's a hole in node builder flags
	TypeFormatFlagsWriteTypeArgumentsOfSignature TypeFormatFlags = 1 << 5 // Write the type arguments instead of type parameters of the signature
	TypeFormatFlagsUseFullyQualifiedType         TypeFormatFlags = 1 << 6 // Write out the fully qualified type name (eg. Module.Type, instead of Type)
	// hole because `UseOnlyExternalAliasing` is here in node builder flags, but functions which take old flags use `SymbolFormatFlags` instead
	TypeFormatFlagsSuppressAnyReturnType TypeFormatFlags = 1 << 8 // If the return type is any-like, don't offer a return type.
	// hole because `WriteTypeParametersInQualifiedName` is here in node builder flags, but functions which take old flags use `SymbolFormatFlags` for this instead
	TypeFormatFlagsMultilineObjectLiterals             TypeFormatFlags = 1 << 10 // Always print object literals across multiple lines (only used to map into node builder flags)
	TypeFormatFlagsWriteClassExpressionAsTypeLiteral   TypeFormatFlags = 1 << 11 // Write a type literal instead of (Anonymous class)
	TypeFormatFlagsUseTypeOfFunction                   TypeFormatFlags = 1 << 12 // Write typeof instead of function type literal
	TypeFormatFlagsOmitParameterModifiers              TypeFormatFlags = 1 << 13 // Omit modifiers on parameters
	TypeFormatFlagsUseAliasDefinedOutsideCurrentScope  TypeFormatFlags = 1 << 14 // For a `type T = ... ` defined in a different file, write `T` instead of its value, even though `T` can't be accessed in the current scope.
	TypeFormatFlagsUseSingleQuotesForStringLiteralType TypeFormatFlags = 1 << 28 // Use single quotes for string literal type
	TypeFormatFlagsNoTypeReduction                     TypeFormatFlags = 1 << 29 // Don't call getReducedType
	TypeFormatFlagsUseInstantiationExpressions         TypeFormatFlags = 1 << 30 // Use instantiation expressions for qualified instantiated names like Foo<string>.Bar
	TypeFormatFlagsOmitThisParameter                   TypeFormatFlags = 1 << 25
	TypeFormatFlagsWriteCallStyleSignature             TypeFormatFlags = 1 << 27 // Write construct signatures as call style signatures
	// Error Handling
	TypeFormatFlagsAllowUniqueESSymbolType TypeFormatFlags = 1 << 20 // This is bit 20 to align with the same bit in `NodeBuilderFlags`
	// TypeFormatFlags exclusive
	TypeFormatFlagsAddUndefined             TypeFormatFlags = 1 << 17 // Add undefined to types of initialized, non-optional parameters
	TypeFormatFlagsWriteArrowStyleSignature TypeFormatFlags = 1 << 18 // Write arrow style signature
	// State
	TypeFormatFlagsInArrayType         TypeFormatFlags = 1 << 19 // Writing an array element type
	TypeFormatFlagsInElementType       TypeFormatFlags = 1 << 21 // Writing an array or union element type
	TypeFormatFlagsInFirstTypeArgument TypeFormatFlags = 1 << 22 // Writing first type argument of the instantiated type
	TypeFormatFlagsInTypeAlias         TypeFormatFlags = 1 << 23 // Writing type in type alias declaration

	TypeFormatFlagsNodeBuilderFlagsMask = TypeFormatFlagsNoTruncation | TypeFormatFlagsWriteArrayAsGenericType | TypeFormatFlagsGenerateNamesForShadowedTypeParams | TypeFormatFlagsUseStructuralFallback | TypeFormatFlagsWriteTypeArgumentsOfSignature |
		TypeFormatFlagsUseFullyQualifiedType | TypeFormatFlagsSuppressAnyReturnType | TypeFormatFlagsMultilineObjectLiterals | TypeFormatFlagsWriteClassExpressionAsTypeLiteral |
		TypeFormatFlagsUseTypeOfFunction | TypeFormatFlagsOmitParameterModifiers | TypeFormatFlagsUseAliasDefinedOutsideCurrentScope | TypeFormatFlagsAllowUniqueESSymbolType | TypeFormatFlagsInTypeAlias |
		TypeFormatFlagsUseInstantiationExpressions | TypeFormatFlagsUseSingleQuotesForStringLiteralType | TypeFormatFlagsNoTypeReduction | TypeFormatFlagsOmitThisParameter
)

type SymbolFormatFlags uint32

const (
	SymbolFormatFlagsNone SymbolFormatFlags = 0
	// Write symbols's type argument if it is instantiated symbol
	// eg. class C<T> { p: T }   <-- Show p as C<T>.p here
	//     var a: C<number>;
	//     var p = a.p; <--- Here p is property of C<number> so show it as C<number>.p instead of just C.p
	SymbolFormatFlagsWriteTypeParametersOrArguments SymbolFormatFlags = 1 << 0
	// Use only external alias information to get the symbol name in the given context
	// eg.  module m { export class c { } } import x = m.c;
	// When this flag is specified m.c will be used to refer to the class instead of alias symbol x
	SymbolFormatFlagsUseOnlyExternalAliasing SymbolFormatFlags = 1 << 1
	// Build symbol name using any nodes needed, instead of just components of an entity name
	SymbolFormatFlagsAllowAnyNodeKind SymbolFormatFlags = 1 << 2
	// Prefer aliases which are not directly visible
	SymbolFormatFlagsUseAliasDefinedOutsideCurrentScope SymbolFormatFlags = 1 << 3
	// { [E.A]: 1 }
	/** @internal */
	SymbolFormatFlagsWriteComputedProps SymbolFormatFlags = 1 << 4
	// Skip building an accessible symbol chain
	/** @internal */
	SymbolFormatFlagsDoNotIncludeSymbolChain SymbolFormatFlags = 1 << 5
)

type ExternalEmitHelpers uint32

const (
	ExternalEmitHelpersRest                                     ExternalEmitHelpers           = 1 << iota // __rest (used by ESNext object rest transformation)
	ExternalEmitHelpersDecorate                                                                           // __decorate (used by TypeScript decorators transformation)
	ExternalEmitHelpersMetadata                                                                           // __metadata (used by TypeScript decorators transformation)
	ExternalEmitHelpersParam                                                                              // __param (used by TypeScript decorators transformation)
	ExternalEmitHelpersAwaiter                                                                            // __awaiter (used by ES2017 async functions transformation)
	ExternalEmitHelpersAwait                                                                              // __await (used by ES2017 async generator transformation)
	ExternalEmitHelpersAsyncGenerator                                                                     // __asyncGenerator (used by ES2017 async generator transformation)
	ExternalEmitHelpersAsyncDelegator                                                                     // __asyncDelegator (used by ES2017 async generator yield* transformation)
	ExternalEmitHelpersAsyncValues                                                                        // __asyncValues (used by ES2017 for..await..of transformation)
	ExternalEmitHelpersExportStar                                                                         // __exportStar (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersImportStar                                                                         // __importStar (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersImportDefault                                                                      // __importDefault (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersMakeTemplateObject                                                                 // __makeTemplateObject (used for constructing template string array objects)
	ExternalEmitHelpersClassPrivateFieldGet                                                               // __classPrivateFieldGet (used by the class private field transformation)
	ExternalEmitHelpersClassPrivateFieldSet                                                               // __classPrivateFieldSet (used by the class private field transformation)
	ExternalEmitHelpersClassPrivateFieldIn                                                                // __classPrivateFieldIn (used by the class private field transformation)
	ExternalEmitHelpersSetFunctionName                                                                    // __setFunctionName (used by class fields and ECMAScript decorators)
	ExternalEmitHelpersPropKey                                                                            // __propKey (used by class fields and ECMAScript decorators)
	ExternalEmitHelpersAddDisposableResourceAndDisposeResources                                           // __addDisposableResource and __disposeResources (used by ESNext transformations)
	ExternalEmitHelpersRewriteRelativeImportExtension                                                     // __rewriteRelativeImportExtension (used by --rewriteRelativeImportExtensions)
	ExternalEmitHelpersESDecorateAndRunInitializers             = ExternalEmitHelpersDecorate             // __esDecorate and __runInitializers (used by ECMAScript decorators transformation)

	ExternalEmitHelpersFirstEmitHelper = ExternalEmitHelpersRest
	ExternalEmitHelpersLastEmitHelper  = ExternalEmitHelpersRewriteRelativeImportExtension

	// Helpers included by ES2017 for..await..of
	ExternalEmitHelpersForAwaitOfIncludes = ExternalEmitHelpersAsyncValues

	// Helpers included by ES2017 async generators
	ExternalEmitHelpersAsyncGeneratorIncludes = ExternalEmitHelpersAwait | ExternalEmitHelpersAsyncGenerator

	// Helpers included by yield* in ES2017 async generators
	ExternalEmitHelpersAsyncDelegatorIncludes = ExternalEmitHelpersAwait | ExternalEmitHelpersAsyncDelegator | ExternalEmitHelpersAsyncValues
)

const externalHelpersModuleNameText = "tslib"

// Ids

type (
	TypeId      uint32
	SignatureId uint32
)

// Links for referenced symbols

type SymbolReferenceLinks struct {
	referenceKinds ast.SymbolFlags // Flags for the meanings of the symbol that were referenced
}

// Links for value symbols (16 bytes, zero Go pointers = noscan)

type ValueSymbolLinks struct {
	resolvedType TypeId // Type of value symbol
	target       SymId
	mapper       MapperId
	extra        uint32 // 1-based index into Checker.valueSymbolExtras
}

// 12 bytes, zero Go pointers = noscan
type valueSymbolExtra struct {
	writeType       TypeId
	nameType        TypeId
	containingType  TypeId
	mappedKeyType   TypeId
	syntheticOrigin SymId
	hasMappedLinks  bool
}

func (links *ValueSymbolLinks) getResolvedType(c *Checker) *Type {
	return c.typeOf(links.resolvedType)
}

func (links *ValueSymbolLinks) setResolvedType(t *Type) {
	links.resolvedType = typeIdOf(t)
}

func (links *ValueSymbolLinks) getTarget(c *Checker) *ast.Symbol {
	return c.symOf(links.target)
}

func (links *ValueSymbolLinks) setTarget(c *Checker, sym *ast.Symbol) {
	links.target = c.symToId(sym)
}

func (links *ValueSymbolLinks) getWriteType(c *Checker) *Type {
	if links.extra == 0 {
		return nil
	}
	return c.typeOf(c.valueSymbolExtras.get(links.extra).writeType)
}

func (links *ValueSymbolLinks) getNameType(c *Checker) *Type {
	if links.extra == 0 {
		return nil
	}
	return c.typeOf(c.valueSymbolExtras.get(links.extra).nameType)
}

func (links *ValueSymbolLinks) getContainingType(c *Checker) *Type {
	if links.extra == 0 {
		return nil
	}
	return c.typeOf(c.valueSymbolExtras.get(links.extra).containingType)
}

func (links *ValueSymbolLinks) ensureExtra(c *Checker) *valueSymbolExtra {
	if links.extra == 0 {
		id, slot := c.valueSymbolExtras.alloc()
		links.extra = id
		return slot
	}
	return c.valueSymbolExtras.get(links.extra)
}

func (links *ValueSymbolLinks) setWriteType(c *Checker, typ *Type) {
	if links.extra == 0 && typ == nil {
		return
	}
	links.ensureExtra(c).writeType = typeIdOf(typ)
}

func (links *ValueSymbolLinks) setNameType(c *Checker, typ *Type) {
	if links.extra == 0 && typ == nil {
		return
	}
	links.ensureExtra(c).nameType = typeIdOf(typ)
}

func (links *ValueSymbolLinks) setContainingType(c *Checker, typ *Type) {
	if links.extra == 0 && typ == nil {
		return
	}
	links.ensureExtra(c).containingType = typeIdOf(typ)
}

// Additional links for mapped symbols (8 bytes, zero Go pointers = noscan)

type MappedSymbolLinks struct {
	keyType         TypeId // Key type for mapped type member
	syntheticOrigin SymId  // For a property on a mapped or spread type, points back to the original property
}

// Additional links for deferred type symbols

type DeferredSymbolLinks struct {
	parent            *Type   // Source union/intersection of a deferred type
	constituents      []*Type // Calculated list of constituents for a deferred type
	writeConstituents []*Type // Constituents of a deferred `writeType`
}

// Links for alias symbols

type AliasSymbolLinks struct {
	immediateTarget     *ast.Symbol // Immediate target of an alias. May be another alias. Do not access directly, use `checker.getImmediateAliasedSymbol` instead.
	aliasTarget         *ast.Symbol // Resolved (non-alias) target of an alias
	referenced          bool        // True if alias symbol has been referenced as a value that can be emitted
	typeOnlyDeclaration *ast.Node   // First resolved alias declaration that makes the symbol only usable in type constructs
}

// Links for module symbols

type ModuleSymbolLinks struct {
	resolvedExports       ast.SymbolTable      // Resolved exports of module or combined early- and late-bound static members of a class.
	typeOnlyExportStarMap map[string]*ast.Node // Set on a module symbol when some of its exports were resolved through a 'export type * from "mod"' declaration
	exportsChecked        bool
}

type ReverseMappedSymbolLinks struct {
	propertyType   *Type
	mappedType     *Type // References a mapped type
	constraintType *Type // References an index type
}

// Links for late-bound symbols

type LateBoundLinks struct {
	lateSymbol *ast.Symbol
}

// Links for export type symbols

type ExportTypeLinks struct {
	target            *ast.Symbol // Target symbol
	originatingImport *ast.Node   // Import declaration which produced the symbol, present if the symbol is marked as uncallable but had call signatures in `resolveESModuleSymbol`
}

// Links for type aliases

type TypeAliasLinks struct {
	declaredType                  *Type
	typeParameters                []*Type     // Type parameters of type alias (undefined if non-generic)
	instantiations                flatTypeMap // Instantiations of generic type alias (undefined if non-generic)
	isConstructorDeclaredProperty bool
}

// Links for declared types (type parameters, class types, interface types, enums)

type DeclaredTypeLinks struct {
	declaredType           *Type
	interfaceChecked       bool
	indexSignaturesChecked bool
	typeParametersChecked  bool
	enumChecked            bool
}

// Links for switch clauses

type ExhaustiveState byte

const (
	ExhaustiveStateUnknown   ExhaustiveState = iota // Exhaustive state not computed
	ExhaustiveStateComputing                        // Exhaustive state computation in progress
	ExhaustiveStateFalse                            // Switch statement is not exhaustive
	ExhaustiveStateTrue                             // Switch statement is exhaustive
)

type SwitchStatementLinks struct {
	exhaustiveState     ExhaustiveState // Switch statement exhaustiveness
	switchTypesComputed bool
	witnessesComputed   bool
	switchTypes         []*Type
	witnesses           []string
}

type ArrayLiteralLinks struct {
	indicesComputed  bool
	firstSpreadIndex int // Index of first spread expression (or -1 if none)
	lastSpreadIndex  int // Index of last spread expression (or -1 if none)
}

// Links for late-binding containers

type MembersOrExportsResolutionKind int

const (
	MembersOrExportsResolutionKindResolvedExports MembersOrExportsResolutionKind = 0
	MembersOrExportsResolutionKindResolvedMembers MembersOrExportsResolutionKind = 1
)

type MembersAndExportsLinks [2]ast.SymbolTable // Indexed by MembersOrExportsResolutionKind

// Links for synthetic spread properties

type SpreadLinks struct {
	leftSpread  *ast.Symbol // Left source for synthetic spread property
	rightSpread *ast.Symbol // Right source for synthetic spread property
}

// Links for variances of type aliases and interface types

type VarianceLinks struct {
	variances []VarianceFlags
}

type VarianceFlags uint32

const (
	VarianceFlagsInvariant                VarianceFlags = 0                                                                                                       // Neither covariant nor contravariant
	VarianceFlagsCovariant                VarianceFlags = 1 << 0                                                                                                  // Covariant
	VarianceFlagsContravariant            VarianceFlags = 1 << 1                                                                                                  // Contravariant
	VarianceFlagsBivariant                VarianceFlags = VarianceFlagsCovariant | VarianceFlagsContravariant                                                     // Both covariant and contravariant
	VarianceFlagsIndependent              VarianceFlags = 1 << 2                                                                                                  // Unwitnessed type parameter
	VarianceFlagsVarianceMask             VarianceFlags = VarianceFlagsInvariant | VarianceFlagsCovariant | VarianceFlagsContravariant | VarianceFlagsIndependent // Mask containing all measured variances without the unmeasurable flag
	VarianceFlagsUnmeasurable             VarianceFlags = 1 << 3                                                                                                  // Variance result is unusable - relationship relies on structural comparisons which are not reflected in generic relationships
	VarianceFlagsUnreliable               VarianceFlags = 1 << 4                                                                                                  // Variance result is unreliable - checking may produce false negatives, but not false positives
	VarianceFlagsAllowsStructuralFallback               = VarianceFlagsUnmeasurable | VarianceFlagsUnreliable
)

type MarkedAssignmentSymbolLinks struct {
	lastAssignmentPos     int32
	hasDefiniteAssignment bool // Symbol is definitely assigned somewhere
}

type accessibleChainCacheKey struct {
	useOnlyExternalAliasing bool
	location                *ast.Node
	meaning                 ast.SymbolFlags
}

type ContainingSymbolLinks struct {
	extendedContainersByFile map[ast.NodeId][]*ast.Symbol // Symbols of nodes which which logically contain this one, cached by file the request is made within
	extendedContainers       *[]*ast.Symbol               // Containers (other than the parent) which this symbol is aliased in
	accessibleChainCache     map[accessibleChainCacheKey][]*ast.Symbol
}

type AccessFlags uint32

const (
	AccessFlagsNone                       AccessFlags = 0
	AccessFlagsIncludeUndefined           AccessFlags = 1 << 0
	AccessFlagsNoIndexSignatures          AccessFlags = 1 << 1
	AccessFlagsWriting                    AccessFlags = 1 << 2
	AccessFlagsCacheSymbol                AccessFlags = 1 << 3
	AccessFlagsAllowMissing               AccessFlags = 1 << 4
	AccessFlagsExpressionPosition         AccessFlags = 1 << 5
	AccessFlagsReportDeprecated           AccessFlags = 1 << 6
	AccessFlagsSuppressNoImplicitAnyError AccessFlags = 1 << 7
	AccessFlagsContextual                 AccessFlags = 1 << 8
	AccessFlagsPersistent                             = AccessFlagsIncludeUndefined
)

type NodeCheckFlags uint32

const (
	NodeCheckFlagsNone                                     NodeCheckFlags = 0
	NodeCheckFlagsTypeChecked                              NodeCheckFlags = 1 << 0  // Node has been type checked
	NodeCheckFlagsContextChecked                           NodeCheckFlags = 1 << 6  // Contextual types have been assigned
	NodeCheckFlagsEnumValuesComputed                       NodeCheckFlags = 1 << 10 // Values for enum members have been computed, and any errors have been reported for them.
	NodeCheckFlagsAssignmentsMarked                        NodeCheckFlags = 1 << 17 // Parameter assignments have been marked
	NodeCheckFlagsContainsClassWithPrivateIdentifiers      NodeCheckFlags = 1 << 20 // Marked on all block-scoped containers containing a class with private identifiers.
	NodeCheckFlagsContainsSuperPropertyInStaticInitializer NodeCheckFlags = 1 << 21 // Marked on all block-scoped containers containing a static initializer with 'super.x' or 'super[x]'.
	NodeCheckFlagsInCheckIdentifier                        NodeCheckFlags = 1 << 22
	NodeCheckFlagsInitializerIsUndefined                   NodeCheckFlags = 1 << 24
	NodeCheckFlagsInitializerIsUndefinedComputed           NodeCheckFlags = 1 << 25
)

// Common links

type NodeLinks struct {
	flags                                NodeCheckFlags // Set of flags specific to Node
	declarationRequiresScopeChange       core.Tristate  // Set by `useOuterVariableScopeInParameter` in checker when downlevel emit would change the name resolution scope inside of a parameter.
	hasReportedStatementInAmbientContext bool           // Cache boolean if we report statements in ambient context
}

// 4 bytes, zero Go pointers = noscan
type SymbolNodeLinks struct {
	resolvedSymbol SymId // Resolved symbol associated with node
}

// 12 bytes, zero Go pointers = noscan
type TypeNodeLinks struct {
	resolvedType  TypeId // Resolved type associated with node
	outerOff      uint32 // offset in Checker.typeIdPool
	outerLenPlus1 uint32 // 0 = nil, 1 = empty []*Type{}, n+1 = slice of len n
}

var (
	emptyTypeSlice      = []*Type{}
	emptySymbolSlice    = []*ast.Symbol{}
	emptyIndexInfoSlice = []*IndexInfo{}
)

func (links *TypeNodeLinks) getOuterTypeParameters(c *Checker) []*Type {
	if links.outerLenPlus1 == 0 {
		return nil
	}
	if links.outerLenPlus1 == 1 {
		return emptyTypeSlice
	}
	return c.typeIdSliceToTypes(sliceRef{off: links.outerOff, len: links.outerLenPlus1 - 1})
}

func (links *TypeNodeLinks) getOuterTypeParamIds(c *Checker) ([]TypeId, bool) {
	if links.outerLenPlus1 == 0 {
		return nil, false
	}
	if links.outerLenPlus1 == 1 {
		return nil, true
	}
	return c.typeIdPool.get(sliceRef{off: links.outerOff, len: links.outerLenPlus1 - 1}), true
}

func (links *TypeNodeLinks) setOuterTypeParameters(c *Checker, types []*Type) {
	if types == nil {
		links.outerLenPlus1 = 0
		links.outerOff = 0
		return
	}
	if len(types) == 0 {
		links.outerLenPlus1 = 1
		links.outerOff = 0
		return
	}
	ref := c.allocTypeIdSlice(types)
	links.outerOff = ref.off
	links.outerLenPlus1 = ref.len + 1
}

type ComputedNameNodeLinks struct {
	hasName core.Tristate // If the node has a computable name
	name    string        // Resolved name associated with the type of the node
}

// Links for enum members

type EnumMemberLinks struct {
	value evaluator.Result // Constant value of enum member
}

// Links for assertion expressions

type AssertionLinks struct {
	exprType *Type // Assertion expression type
}

// SourceFile links

type SourceFileLinks struct {
	typeChecked                  bool
	unusedChecked                bool
	externalHelpersModule        *ast.Symbol
	requestedExternalEmitHelpers ExternalEmitHelpers
	deferredNodes                collections.OrderedSet[*ast.Node]
	identifierCheckNodes         []*ast.Node
	localJsxNamespace            string
	localJsxFragmentNamespace    string
	localJsxFactory              *ast.EntityName
	localJsxFragmentFactory      *ast.EntityName
	jsxFragmentType              *Type
}

// Signature specific links (12 bytes, zero Go pointers = noscan)

type SignatureLinks struct {
	resolvedSignature  SignatureId // Cached signature of signature node or call expression
	effectsSignature   SignatureId // Signature with possible control flow effects
	decoratorSignature SignatureId // Signature for decorator as if invoked by the runtime
}

type TypeFlags uint32

// Note that for types of different kinds, the numeric values of TypeFlags determine the order
// computed by the CompareTypes function and therefore the order of constituent types in union types.
// Since union type processing often bails out early when a result is known, it is important to order
// TypeFlags in increasing order of potential type complexity. In particular, indexed access and
// conditional types should sort last as those types are potentially recursive and possibly infinite.

const (
	TypeFlagsNone            TypeFlags = 0
	TypeFlagsAny             TypeFlags = 1 << 0
	TypeFlagsUnknown         TypeFlags = 1 << 1
	TypeFlagsUndefined       TypeFlags = 1 << 2
	TypeFlagsNull            TypeFlags = 1 << 3
	TypeFlagsVoid            TypeFlags = 1 << 4
	TypeFlagsString          TypeFlags = 1 << 5
	TypeFlagsNumber          TypeFlags = 1 << 6
	TypeFlagsBigInt          TypeFlags = 1 << 7
	TypeFlagsBoolean         TypeFlags = 1 << 8
	TypeFlagsESSymbol        TypeFlags = 1 << 9 // Type of symbol primitive introduced in ES6
	TypeFlagsStringLiteral   TypeFlags = 1 << 10
	TypeFlagsNumberLiteral   TypeFlags = 1 << 11
	TypeFlagsBigIntLiteral   TypeFlags = 1 << 12
	TypeFlagsBooleanLiteral  TypeFlags = 1 << 13
	TypeFlagsUniqueESSymbol  TypeFlags = 1 << 14 // unique symbol
	TypeFlagsEnumLiteral     TypeFlags = 1 << 15 // Always combined with StringLiteral, NumberLiteral, or Union
	TypeFlagsEnum            TypeFlags = 1 << 16 // Numeric computed enum member value (must be right after EnumLiteral, see getSortOrderFlags)
	TypeFlagsNonPrimitive    TypeFlags = 1 << 17 // intrinsic object type
	TypeFlagsNever           TypeFlags = 1 << 18 // Never type
	TypeFlagsTypeParameter   TypeFlags = 1 << 19 // Type parameter
	TypeFlagsObject          TypeFlags = 1 << 20 // Object type
	TypeFlagsIndex           TypeFlags = 1 << 21 // keyof T
	TypeFlagsTemplateLiteral TypeFlags = 1 << 22 // Template literal type
	TypeFlagsStringMapping   TypeFlags = 1 << 23 // Uppercase/Lowercase type
	TypeFlagsSubstitution    TypeFlags = 1 << 24 // Type parameter substitution
	TypeFlagsIndexedAccess   TypeFlags = 1 << 25 // T[K]
	TypeFlagsConditional     TypeFlags = 1 << 26 // T extends U ? X : Y
	TypeFlagsUnion           TypeFlags = 1 << 27 // Union (T | U)
	TypeFlagsIntersection    TypeFlags = 1 << 28 // Intersection (T & U)
	TypeFlagsReserved1       TypeFlags = 1 << 29 // Used by union/intersection type construction
	TypeFlagsReserved2       TypeFlags = 1 << 30 // Used by union/intersection type construction
	TypeFlagsReserved3       TypeFlags = 1 << 31

	TypeFlagsAnyOrUnknown                  = TypeFlagsAny | TypeFlagsUnknown
	TypeFlagsNullable                      = TypeFlagsUndefined | TypeFlagsNull
	TypeFlagsLiteral                       = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsBigIntLiteral | TypeFlagsBooleanLiteral
	TypeFlagsUnit                          = TypeFlagsEnum | TypeFlagsLiteral | TypeFlagsUniqueESSymbol | TypeFlagsNullable
	TypeFlagsFreshable                     = TypeFlagsEnum | TypeFlagsLiteral
	TypeFlagsStringOrNumberLiteral         = TypeFlagsStringLiteral | TypeFlagsNumberLiteral
	TypeFlagsStringOrNumberLiteralOrUnique = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsUniqueESSymbol
	TypeFlagsDefinitelyFalsy               = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsBigIntLiteral | TypeFlagsBooleanLiteral | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull
	TypeFlagsPossiblyFalsy                 = TypeFlagsDefinitelyFalsy | TypeFlagsString | TypeFlagsNumber | TypeFlagsBigInt | TypeFlagsBoolean
	TypeFlagsIntrinsic                     = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsString | TypeFlagsNumber | TypeFlagsBigInt | TypeFlagsESSymbol | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull | TypeFlagsNever | TypeFlagsNonPrimitive
	TypeFlagsStringLike                    = TypeFlagsString | TypeFlagsStringLiteral | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	TypeFlagsNumberLike                    = TypeFlagsNumber | TypeFlagsNumberLiteral | TypeFlagsEnum
	TypeFlagsBigIntLike                    = TypeFlagsBigInt | TypeFlagsBigIntLiteral
	TypeFlagsBooleanLike                   = TypeFlagsBoolean | TypeFlagsBooleanLiteral
	TypeFlagsEnumLike                      = TypeFlagsEnum | TypeFlagsEnumLiteral
	TypeFlagsESSymbolLike                  = TypeFlagsESSymbol | TypeFlagsUniqueESSymbol
	TypeFlagsVoidLike                      = TypeFlagsVoid | TypeFlagsUndefined
	TypeFlagsPrimitive                     = TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsEnumLike | TypeFlagsESSymbolLike | TypeFlagsVoidLike | TypeFlagsNull
	TypeFlagsDefinitelyNonNullable         = TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsEnumLike | TypeFlagsESSymbolLike | TypeFlagsObject | TypeFlagsNonPrimitive
	TypeFlagsDisjointDomains               = TypeFlagsNonPrimitive | TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsESSymbolLike | TypeFlagsVoidLike | TypeFlagsNull
	TypeFlagsUnionOrIntersection           = TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsStructuredType                = TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsTypeVariable                  = TypeFlagsTypeParameter | TypeFlagsIndexedAccess
	TypeFlagsInstantiableNonPrimitive      = TypeFlagsTypeVariable | TypeFlagsConditional | TypeFlagsSubstitution
	TypeFlagsInstantiablePrimitive         = TypeFlagsIndex | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	TypeFlagsInstantiable                  = TypeFlagsInstantiableNonPrimitive | TypeFlagsInstantiablePrimitive
	TypeFlagsStructuredOrInstantiable      = TypeFlagsStructuredType | TypeFlagsInstantiable
	TypeFlagsObjectFlagsType               = TypeFlagsAny | TypeFlagsNullable | TypeFlagsNever | TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsSimplifiable                  = TypeFlagsIndexedAccess | TypeFlagsConditional | TypeFlagsIndex
	TypeFlagsSingleton                     = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsString | TypeFlagsNumber | TypeFlagsBoolean | TypeFlagsBigInt | TypeFlagsESSymbol | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull | TypeFlagsNever | TypeFlagsNonPrimitive
	// 'TypeFlagsNarrowable' types are types where narrowing actually narrows.
	// This *should* be every type other than null, undefined, void, and never
	TypeFlagsNarrowable = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsStructuredOrInstantiable | TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsESSymbol | TypeFlagsUniqueESSymbol | TypeFlagsNonPrimitive
	// The following flags are aggregated during union and intersection type construction
	TypeFlagsIncludesMask = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsPrimitive | TypeFlagsNever | TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection | TypeFlagsNonPrimitive | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	// The following flags are used for different purposes during union and intersection type construction
	TypeFlagsIncludesMissingType             = TypeFlagsTypeParameter
	TypeFlagsIncludesNonWideningType         = TypeFlagsIndex
	TypeFlagsIncludesWildcard                = TypeFlagsIndexedAccess
	TypeFlagsIncludesEmptyObject             = TypeFlagsConditional
	TypeFlagsIncludesInstantiable            = TypeFlagsSubstitution
	TypeFlagsIncludesConstrainedTypeVariable = TypeFlagsReserved1
	TypeFlagsIncludesError                   = TypeFlagsReserved2
	TypeFlagsNotPrimitiveUnion               = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsVoid | TypeFlagsNever | TypeFlagsObject | TypeFlagsIntersection | TypeFlagsIncludesInstantiable
)

var typeFlagNames = [...]struct {
	flag TypeFlags
	name string
}{
	{TypeFlagsAny, "Any"},
	{TypeFlagsUnknown, "Unknown"},
	{TypeFlagsUndefined, "Undefined"},
	{TypeFlagsNull, "Null"},
	{TypeFlagsVoid, "Void"},
	{TypeFlagsString, "String"},
	{TypeFlagsNumber, "Number"},
	{TypeFlagsBigInt, "BigInt"},
	{TypeFlagsBoolean, "Boolean"},
	{TypeFlagsESSymbol, "ESSymbol"},
	{TypeFlagsStringLiteral, "StringLiteral"},
	{TypeFlagsNumberLiteral, "NumberLiteral"},
	{TypeFlagsBigIntLiteral, "BigIntLiteral"},
	{TypeFlagsBooleanLiteral, "BooleanLiteral"},
	{TypeFlagsUniqueESSymbol, "UniqueESSymbol"},
	{TypeFlagsEnumLiteral, "EnumLiteral"},
	{TypeFlagsEnum, "Enum"},
	{TypeFlagsNonPrimitive, "NonPrimitive"},
	{TypeFlagsNever, "Never"},
	{TypeFlagsTypeParameter, "TypeParameter"},
	{TypeFlagsObject, "Object"},
	{TypeFlagsIndex, "Index"},
	{TypeFlagsTemplateLiteral, "TemplateLiteral"},
	{TypeFlagsStringMapping, "StringMapping"},
	{TypeFlagsSubstitution, "Substitution"},
	{TypeFlagsIndexedAccess, "IndexedAccess"},
	{TypeFlagsConditional, "Conditional"},
	{TypeFlagsUnion, "Union"},
	{TypeFlagsIntersection, "Intersection"},
}

// FormatTypeFlags returns the individual flag names as a slice of strings.
func FormatTypeFlags(flags TypeFlags) []string {
	result := make([]string, 0, bits.OnesCount32(uint32(flags)))
	for _, fn := range typeFlagNames {
		if flags&fn.flag != 0 {
			result = append(result, fn.name)
		}
	}
	if len(result) == 0 {
		result = append(result, "None")
	}
	return result
}

// String returns a pipe-separated string of flag names.
func (f TypeFlags) String() string {
	return strings.Join(FormatTypeFlags(f), "|")
}

func (v VarianceFlags) String() string {
	variance := v & VarianceFlagsVarianceMask
	var result string
	switch variance {
	case VarianceFlagsInvariant:
		result = "in out"
	case VarianceFlagsBivariant:
		result = "[bivariant]"
	case VarianceFlagsContravariant:
		result = "in"
	case VarianceFlagsCovariant:
		result = "out"
	case VarianceFlagsIndependent:
		result = "[independent]"
	default:
		result = ""
	}
	if v&VarianceFlagsUnmeasurable != 0 {
		result += " (unmeasurable)"
	} else if v&VarianceFlagsUnreliable != 0 {
		result += " (unreliable)"
	}
	return result
}

type ObjectFlags uint32

// Types included in TypeFlags.ObjectFlagsType have an objectFlags property. Some ObjectFlags
// are specific to certain types and reuse the same bit position. Those ObjectFlags require a check
// for a certain TypeFlags value to determine their meaning.
const (
	ObjectFlagsNone                                       ObjectFlags = 0
	ObjectFlagsClass                                      ObjectFlags = 1 << 0  // Class
	ObjectFlagsInterface                                  ObjectFlags = 1 << 1  // Interface
	ObjectFlagsReference                                  ObjectFlags = 1 << 2  // Generic type reference
	ObjectFlagsTuple                                      ObjectFlags = 1 << 3  // Synthesized generic tuple type
	ObjectFlagsAnonymous                                  ObjectFlags = 1 << 4  // Anonymous
	ObjectFlagsMapped                                     ObjectFlags = 1 << 5  // Mapped
	ObjectFlagsInstantiated                               ObjectFlags = 1 << 6  // Instantiated anonymous or mapped type
	ObjectFlagsObjectLiteral                              ObjectFlags = 1 << 7  // Originates in an object literal
	ObjectFlagsEvolvingArray                              ObjectFlags = 1 << 8  // Evolving array type
	ObjectFlagsObjectLiteralPatternWithComputedProperties ObjectFlags = 1 << 9  // Object literal pattern with computed properties
	ObjectFlagsReverseMapped                              ObjectFlags = 1 << 10 // Object contains a property from a reverse-mapped type
	ObjectFlagsJsxAttributes                              ObjectFlags = 1 << 11 // Jsx attributes type
	ObjectFlagsJSLiteral                                  ObjectFlags = 1 << 12 // Object type declared in JS - disables errors on read/write of nonexisting members
	ObjectFlagsFreshLiteral                               ObjectFlags = 1 << 13 // Fresh object literal
	ObjectFlagsArrayLiteral                               ObjectFlags = 1 << 14 // Originates in an array literal
	ObjectFlagsPrimitiveUnion                             ObjectFlags = 1 << 15 // Union of only primitive types
	ObjectFlagsContainsWideningType                       ObjectFlags = 1 << 16 // Type is or contains undefined or null widening type
	ObjectFlagsContainsObjectOrArrayLiteral               ObjectFlags = 1 << 17 // Type is or contains object literal type
	ObjectFlagsNonInferrableType                          ObjectFlags = 1 << 18 // Type is or contains anyFunctionType or silentNeverType
	ObjectFlagsCouldContainTypeVariablesComputed          ObjectFlags = 1 << 19 // CouldContainTypeVariables flag has been computed
	ObjectFlagsCouldContainTypeVariables                  ObjectFlags = 1 << 20 // Type could contain a type variable
	ObjectFlagsMembersResolved                            ObjectFlags = 1 << 21 // Members have been resolved

	ObjectFlagsClassOrInterface   = ObjectFlagsClass | ObjectFlagsInterface
	ObjectFlagsRequiresWidening   = ObjectFlagsContainsWideningType | ObjectFlagsContainsObjectOrArrayLiteral
	ObjectFlagsPropagatingFlags   = ObjectFlagsContainsWideningType | ObjectFlagsContainsObjectOrArrayLiteral | ObjectFlagsNonInferrableType
	ObjectFlagsInstantiatedMapped = ObjectFlagsMapped | ObjectFlagsInstantiated
	// Object flags that uniquely identify the kind of ObjectType
	ObjectFlagsObjectTypeKindMask = ObjectFlagsClassOrInterface | ObjectFlagsReference | ObjectFlagsTuple | ObjectFlagsAnonymous | ObjectFlagsMapped | ObjectFlagsReverseMapped | ObjectFlagsEvolvingArray | ObjectFlagsInstantiationExpressionType | ObjectFlagsSingleSignatureType
	// Flags that require TypeFlags.Object
	ObjectFlagsContainsSpread              = 1 << 22 // Object literal contains spread operation
	ObjectFlagsObjectRestType              = 1 << 23 // Originates in object rest declaration
	ObjectFlagsInstantiationExpressionType = 1 << 24 // Originates in instantiation expression
	ObjectFlagsSingleSignatureType         = 1 << 25 // A single signature type extracted from a potentially broader type
	ObjectFlagsIsClassInstanceClone        = 1 << 26 // Type is a clone of a class instance type
	// Flags that require TypeFlags.Object and ObjectFlags.Reference
	ObjectFlagsIdenticalBaseTypeCalculated = 1 << 27 // has had `getSingleBaseForNonAugmentingSubtype` invoked on it already
	ObjectFlagsIdenticalBaseTypeExists     = 1 << 28 // has a defined cachedEquivalentBaseType member
	ObjectFlagsFromTypeNode                = 1 << 29 // Originates in resolution of AST type node
	// Flags that require TypeFlags.UnionOrIntersection or TypeFlags.Substitution
	ObjectFlagsIsGenericTypeComputed = 1 << 22 // IsGenericObjectType flag has been computed
	ObjectFlagsIsGenericObjectType   = 1 << 23 // Union or intersection contains generic object type
	ObjectFlagsIsGenericIndexType    = 1 << 24 // Union or intersection contains generic index type
	ObjectFlagsIsGenericType         = ObjectFlagsIsGenericObjectType | ObjectFlagsIsGenericIndexType
	// Flags that require TypeFlags.Union
	ObjectFlagsContainsIntersections      = 1 << 25 // Union contains intersections
	ObjectFlagsIsUnknownLikeUnionComputed = 1 << 26 // IsUnknownLikeUnion flag has been computed
	ObjectFlagsIsUnknownLikeUnion         = 1 << 27 // Union of null, undefined, and empty object type
	ObjectFlagsIsUniformEnumComputed      = 1 << 28 // IsUniformEnum flag has been computed
	ObjectFlagsIsUniformEnum              = 1 << 29 // Union contains uniform literal types
	// Flags that require TypeFlags.Intersection
	ObjectFlagsIsNeverIntersectionComputed = 1 << 25 // IsNeverLike flag has been computed
	ObjectFlagsIsNeverIntersection         = 1 << 26 // Intersection reduces to never
	ObjectFlagsIsConstrainedTypeVariable   = 1 << 27 // T & C, where T's constraint and C are primitives, object, or {}
)

// TypeAlias (20 bytes, zero Go pointers = noscan)

type TypeAlias struct {
	id            uint32
	symbol        SymId
	typeArguments sliceRef
	checkerSlot   uint16
}

func (a *TypeAlias) Symbol() *ast.Symbol {
	if a == nil || a.symbol == NoSym {
		return nil
	}
	return lookupCheckerSlot(a.checkerSlot).symOf(a.symbol)
}

func (a *TypeAlias) getSymbol(c *Checker) *ast.Symbol {
	if a == nil {
		return nil
	}
	return c.symOf(a.symbol)
}

func (a *TypeAlias) TypeArguments() []*Type {
	if a == nil || a.typeArguments.len == 0 {
		return nil
	}
	return lookupCheckerSlot(a.checkerSlot).typeIdSliceToTypes(a.typeArguments)
}

func (a *TypeAlias) typeArgIds(c *Checker) []TypeId {
	if a == nil {
		return nil
	}
	return c.typeIdPool.get(a.typeArguments)
}

func (a *TypeAlias) typeArgCount() int {
	if a == nil {
		return 0
	}
	return int(a.typeArguments.len)
}

func (a *TypeAlias) getTypeArguments(c *Checker) []*Type {
	if a == nil {
		return nil
	}
	return c.typeIdSliceToTypes(a.typeArguments)
}

// Type

// The concrete kind is separate from mutable semantic flags. All concrete types
// embed Type at offset zero, so a tag replaces the self-referential interface.
// The ordering groups types by their embedded bases for the base casts below.
type typeKind uint8

const (
	typeKindIntrinsic typeKind = iota + 1
	typeKindLiteral
	typeKindUniqueESSymbol
	typeKindTypeParameter
	typeKindIndex
	typeKindIndexedAccess
	typeKindTemplateLiteral
	typeKindStringMapping
	typeKindSubstitution
	typeKindConditional
	typeKindObject
	typeKindTypeReference
	typeKindInterface
	typeKindTuple
	typeKindInstantiationExpression
	typeKindMapped
	typeKindReverseMapped
	typeKindEvolvingArray
	typeKindUnion
	typeKindIntersection
)

// Type header (24 bytes, zero Go pointers = noscan).
type Type struct {
	flags       TypeFlags
	objectFlags ObjectFlags
	id          TypeId
	kind        typeKind `customlint:"protected"`
	subKind     uint8
	checkerSlot uint16
	symbol      SymId
	alias       uint32 // 1-based index into c.typeAliasArena
}

const typeSlotSize = 64

// typeSlot is the uniform 64-byte, 8-byte-aligned noscan slot in Checker.typeArena.
type typeSlot struct {
	Type
	_ [5]uint64
}

// Enforce the layout required by the pointer conversions and 64-byte typeSlot, on every architecture.
var (
	_ [typeSlotSize - unsafe.Sizeof(typeSlot{})]byte
	_ [unsafe.Sizeof(typeSlot{}) - typeSlotSize]byte

	_ [0 - unsafe.Offsetof(IntrinsicType{}.Type)]byte
	_ [0 - unsafe.Offsetof(LiteralType{}.Type)]byte
	_ [0 - unsafe.Offsetof(UniqueESSymbolType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TypeParameter{}.Type)]byte
	_ [0 - unsafe.Offsetof(IndexType{}.Type)]byte
	_ [0 - unsafe.Offsetof(IndexedAccessType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TemplateLiteralType{}.Type)]byte
	_ [0 - unsafe.Offsetof(StringMappingType{}.Type)]byte
	_ [0 - unsafe.Offsetof(SubstitutionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ConditionalType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ObjectType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TypeReference{}.Type)]byte
	_ [0 - unsafe.Offsetof(InterfaceType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TupleType{}.Type)]byte
	_ [0 - unsafe.Offsetof(InstantiationExpressionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(MappedType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ReverseMappedType{}.Type)]byte
	_ [0 - unsafe.Offsetof(EvolvingArrayType{}.Type)]byte
	_ [0 - unsafe.Offsetof(UnionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(IntersectionType{}.Type)]byte

	_ [typeSlotSize - unsafe.Sizeof(IntrinsicType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(LiteralType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(UniqueESSymbolType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(TypeParameter{})]byte
	_ [typeSlotSize - unsafe.Sizeof(IndexType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(IndexedAccessType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(TemplateLiteralType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(StringMappingType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(SubstitutionType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(ConditionalType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(ObjectType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(TypeReference{})]byte
	_ [typeSlotSize - unsafe.Sizeof(InterfaceType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(TupleType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(InstantiationExpressionType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(MappedType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(ReverseMappedType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(EvolvingArrayType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(UnionType{})]byte
	_ [typeSlotSize - unsafe.Sizeof(IntersectionType{})]byte
)

func castType[T any](t *Type, kind typeKind) *T {
	if t.kind != kind {
		panic("Invalid type cast")
	}
	// SAFETY: Each kind is only assigned by allocType to a typeSlot in Checker.typeArena
	// whose size >= sizeof(T) and alignment >= alignof(T), with Type at offset zero.
	return (*T)(unsafe.Pointer(t))
}

func (t *Type) Id() TypeId {
	return t.id
}

func (t *Type) Flags() TypeFlags {
	return t.flags
}

func (t *Type) ObjectFlags() ObjectFlags {
	return t.objectFlags
}

// Casts for concrete struct types

func (t *Type) AsIntrinsicType() *IntrinsicType { return castType[IntrinsicType](t, typeKindIntrinsic) }
func (t *Type) AsLiteralType() *LiteralType     { return castType[LiteralType](t, typeKindLiteral) }
func (t *Type) AsUniqueESSymbolType() *UniqueESSymbolType {
	return castType[UniqueESSymbolType](t, typeKindUniqueESSymbol)
}
func (t *Type) AsTupleType() *TupleType { return castType[TupleType](t, typeKindTuple) }
func (t *Type) AsInstantiationExpressionType() *InstantiationExpressionType {
	return castType[InstantiationExpressionType](t, typeKindInstantiationExpression)
}
func (t *Type) AsMappedType() *MappedType { return castType[MappedType](t, typeKindMapped) }
func (t *Type) AsReverseMappedType() *ReverseMappedType {
	return castType[ReverseMappedType](t, typeKindReverseMapped)
}

func (t *Type) AsEvolvingArrayType() *EvolvingArrayType {
	return castType[EvolvingArrayType](t, typeKindEvolvingArray)
}

func (t *Type) AsTypeParameter() *TypeParameter {
	return castType[TypeParameter](t, typeKindTypeParameter)
}
func (t *Type) AsUnionType() *UnionType { return castType[UnionType](t, typeKindUnion) }
func (t *Type) AsIntersectionType() *IntersectionType {
	return castType[IntersectionType](t, typeKindIntersection)
}
func (t *Type) AsIndexType() *IndexType { return castType[IndexType](t, typeKindIndex) }
func (t *Type) AsIndexedAccessType() *IndexedAccessType {
	return castType[IndexedAccessType](t, typeKindIndexedAccess)
}

func (t *Type) AsTemplateLiteralType() *TemplateLiteralType {
	return castType[TemplateLiteralType](t, typeKindTemplateLiteral)
}

func (t *Type) AsStringMappingType() *StringMappingType {
	return castType[StringMappingType](t, typeKindStringMapping)
}

func (t *Type) AsSubstitutionType() *SubstitutionType {
	return castType[SubstitutionType](t, typeKindSubstitution)
}

func (t *Type) AsConditionalType() *ConditionalType {
	return castType[ConditionalType](t, typeKindConditional)
}

// Casts for embedded struct types

func (t *Type) AsConstrainedType() *ConstrainedType {
	if t.kind >= typeKindTypeParameter && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed ConstrainedType at offset zero.
		return (*ConstrainedType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsStructuredType() *StructuredType {
	if t.kind >= typeKindObject && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed StructuredType at offset zero.
		return (*StructuredType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsObjectType() *ObjectType {
	if t.kind >= typeKindObject && t.kind <= typeKindEvolvingArray {
		// SAFETY: Types of these kinds are structs that embed ObjectType at offset zero.
		return (*ObjectType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsTypeReference() *TypeReference {
	if t.kind >= typeKindTypeReference && t.kind <= typeKindTuple {
		// SAFETY: Types of these kinds are structs that embed TypeReference at offset zero.
		return (*TypeReference)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsInterfaceType() *InterfaceType {
	if t.kind >= typeKindInterface && t.kind <= typeKindTuple {
		// SAFETY: Types of these kinds are structs that embed InterfaceType at offset zero.
		return (*InterfaceType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsUnionOrIntersectionType() *UnionOrIntersectionType {
	if t.kind >= typeKindUnion && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed UnionOrIntersectionType at offset zero.
		return (*UnionOrIntersectionType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) Distributed() []*Type {
	switch {
	case t.flags&TypeFlagsUnion != 0:
		return t.AsUnionType().Types()
	case t.flags&TypeFlagsNever != 0:
		return nil
	}
	return []*Type{t}
}

// Common accessors

func (t *Type) targetId() TypeId {
	switch {
	case t.flags&TypeFlagsObject != 0:
		return t.AsObjectType().target
	case t.flags&TypeFlagsTypeParameter != 0:
		return t.AsTypeParameter().target
	case t.flags&TypeFlagsIndex != 0:
		return t.AsIndexType().target
	case t.flags&TypeFlagsStringMapping != 0:
		return t.AsStringMappingType().target
	}
	panic("Unhandled case in Type.Target")
}

func (t *Type) targetType(c *Checker) *Type {
	return c.typeOf(t.targetId())
}

func (t *Type) Target() *Type {
	id := t.targetId()
	if id == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(id)
}

func (t *Type) Mapper() MapperId {
	switch {
	case t.flags&TypeFlagsObject != 0:
		return t.AsObjectType().mapper
	case t.flags&TypeFlagsTypeParameter != 0:
		return t.AsTypeParameter().mapper
	case t.flags&TypeFlagsConditional != 0:
		return t.AsConditionalType().mapper
	}
	panic("Unhandled case in Type.Mapper")
}

func (t *Type) TypeIds(c *Checker) []TypeId {
	switch {
	case t.flags&TypeFlagsUnionOrIntersection != 0:
		return c.typeIdPool.get(t.AsUnionOrIntersectionType().types)
	case t.flags&TypeFlagsTemplateLiteral != 0:
		return c.typeIdPool.get(t.AsTemplateLiteralType().types)
	}
	panic("Unhandled case in Type.TypeIds")
}

func (t *Type) TypeCount() int {
	switch {
	case t.flags&TypeFlagsUnionOrIntersection != 0:
		return int(t.AsUnionOrIntersectionType().types.len)
	case t.flags&TypeFlagsTemplateLiteral != 0:
		return int(t.AsTemplateLiteralType().types.len)
	}
	panic("Unhandled case in Type.TypeCount")
}

func (t *Type) Types() []*Type {
	switch {
	case t.flags&TypeFlagsUnionOrIntersection != 0:
		return t.AsUnionOrIntersectionType().Types()
	case t.flags&TypeFlagsTemplateLiteral != 0:
		return t.AsTemplateLiteralType().Types()
	}
	panic("Unhandled case in Type.Types")
}

func (t *Type) typesSlice(c *Checker) []*Type {
	switch {
	case t.flags&TypeFlagsUnionOrIntersection != 0:
		return c.typeIdSliceToTypes(t.AsUnionOrIntersectionType().types)
	case t.flags&TypeFlagsTemplateLiteral != 0:
		return c.typeIdSliceToTypes(t.AsTemplateLiteralType().types)
	}
	panic("Unhandled case in Type.typesSlice")
}

func (t *Type) TargetInterfaceType() *InterfaceType {
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.AsTypeReference().target).AsInterfaceType()
}

func (t *Type) targetInterfaceType(c *Checker) *InterfaceType {
	return c.typeOf(t.AsTypeReference().target).AsInterfaceType()
}

func (t *Type) TargetTupleType() *TupleType {
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.AsTypeReference().target).AsTupleType()
}

func (t *Type) targetTupleType(c *Checker) *TupleType {
	return c.typeOf(t.AsTypeReference().target).AsTupleType()
}

func (t *Type) Symbol() *ast.Symbol {
	if t.symbol == NoSym {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).symOf(t.symbol)
}

func (t *Type) getSymbol(c *Checker) *ast.Symbol {
	return c.symOf(t.symbol)
}

const (
	typeSubKindDeferredRef uint8 = 1 << 0
	typeSubKindValueModule uint8 = 1 << 7
)

func (t *Type) setSymbol(c *Checker, sym *ast.Symbol) {
	t.symbol = c.symToId(sym)
	if t.kind != typeKindLiteral {
		if sym != nil && sym.Flags()&ast.SymbolFlagsValueModule != 0 {
			t.subKind |= typeSubKindValueModule
		} else {
			t.subKind &^= typeSubKindValueModule
		}
	}
}

func (t *Type) Alias() *TypeAlias {
	if t.alias == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeAliasArena.get(t.alias)
}

func (t *Type) getAlias(c *Checker) *TypeAlias {
	return c.typeAliasArena.get(t.alias)
}

func (t *Type) setAlias(a *TypeAlias) {
	t.alias = aliasIdOf(a)
}

func (t *Type) IsUnion() bool {
	return t.flags&TypeFlagsUnion != 0
}

func (t *Type) IsString() bool {
	return t.flags&TypeFlagsString != 0
}

func (t *Type) IsIntersection() bool {
	return t.flags&TypeFlagsIntersection != 0
}

func (t *Type) IsStringLiteral() bool {
	return t.flags&TypeFlagsStringLiteral != 0
}

func (t *Type) IsNumberLiteral() bool {
	return t.flags&TypeFlagsNumberLiteral != 0
}

func (t *Type) IsBigIntLiteral() bool {
	return t.flags&TypeFlagsBigIntLiteral != 0
}

func (t *Type) IsEnumLiteral() bool {
	return t.flags&TypeFlagsEnumLiteral != 0
}

func (t *Type) IsBooleanLike() bool {
	return t.flags&TypeFlagsBooleanLike != 0
}

func (t *Type) IsStringLike() bool {
	return t.flags&TypeFlagsStringLike != 0
}

func (t *Type) IsClass() bool {
	return t.objectFlags&ObjectFlagsClass != 0
}

func (t *Type) IsTypeParameter() bool {
	return t.flags&TypeFlagsTypeParameter != 0
}

func (t *Type) IsIndex() bool {
	return t.flags&TypeFlagsIndex != 0
}

func (t *Type) IsTupleType() bool {
	return isTupleType(t)
}

// TypeBase

type TypeBase struct {
	Type
}

func (t *TypeBase) AsType() *Type                                       { return &t.Type }
func (t *TypeBase) AsConstrainedType() *ConstrainedType                 { return nil }
func (t *TypeBase) AsStructuredType() *StructuredType                   { return nil }
func (t *TypeBase) AsObjectType() *ObjectType                           { return nil }
func (t *TypeBase) AsTypeReference() *TypeReference                     { return nil }
func (t *TypeBase) AsInterfaceType() *InterfaceType                     { return nil }
func (t *TypeBase) AsUnionOrIntersectionType() *UnionOrIntersectionType { return nil }

// IntrinsicTypeData

type IntrinsicType struct {
	TypeBase
	intrinsicName core.Atom
}

func (t *IntrinsicType) IntrinsicName() string { return t.intrinsicName.String() }

// LiteralTypeData

const (
	litKindNil uint8 = iota
	litKindString
	litKindAtomString
	litKindNumber
	litKindBool
	litKindBigInt
)

type LiteralType struct {
	TypeBase
	valLo       uint64 // strRef | Atom | float64bits | 0/1 | bigIntIdx (discriminated by Type.subKind)
	freshType   TypeId // Fresh version of type
	regularType TypeId // Regular version of type
}

func (t *LiteralType) valueWith(c *Checker) any {
	switch t.subKind {
	case litKindAtomString:
		return core.Atom(t.valLo).String()
	case litKindString:
		return c.litStringBuf.get(strRef(t.valLo))
	case litKindNumber:
		return jsnum.Number(math.Float64frombits(t.valLo))
	case litKindBool:
		return t.valLo != 0
	case litKindBigInt:
		return c.bigIntOf(uint32(t.valLo))
	default:
		return nil
	}
}

func (t *LiteralType) Value() any {
	switch t.subKind {
	case litKindAtomString:
		return core.Atom(t.valLo).String()
	case litKindString:
		return lookupCheckerSlot(t.checkerSlot).litStringBuf.get(strRef(t.valLo))
	case litKindNumber:
		return jsnum.Number(math.Float64frombits(t.valLo))
	case litKindBool:
		return t.valLo != 0
	case litKindBigInt:
		return lookupCheckerSlot(t.checkerSlot).bigIntOf(uint32(t.valLo))
	default:
		return nil
	}
}

func (t *LiteralType) stringValue(c *Checker) string {
	if t.subKind == litKindAtomString {
		return core.Atom(t.valLo).String()
	}
	return c.litStringBuf.get(strRef(t.valLo))
}

func (t *LiteralType) atomValue() (core.Atom, bool) {
	if t.subKind == litKindAtomString {
		return core.Atom(t.valLo), true
	}
	return 0, false
}

func (t *LiteralType) numberValue() jsnum.Number {
	return jsnum.Number(math.Float64frombits(t.valLo))
}

func (t *LiteralType) boolValue() bool {
	return t.valLo != 0
}

func (t *LiteralType) bigIntValue(c *Checker) jsnum.PseudoBigInt {
	return c.bigIntOf(uint32(t.valLo))
}

func (t *LiteralType) equalValue(c *Checker, other *LiteralType) bool {
	if t.subKind != other.subKind {
		if (t.subKind == litKindAtomString || t.subKind == litKindString) &&
			(other.subKind == litKindAtomString || other.subKind == litKindString) {
			return t.stringValue(c) == other.stringValue(c)
		}
		return false
	}
	switch t.subKind {
	case litKindNil:
		return true
	case litKindAtomString, litKindBool:
		return t.valLo == other.valLo
	case litKindNumber:
		return t.numberValue() == other.numberValue()
	case litKindString:
		return t.valLo == other.valLo || t.stringValue(c) == other.stringValue(c)
	case litKindBigInt:
		return t.valLo == other.valLo || t.bigIntValue(c) == other.bigIntValue(c)
	}
	return false
}

func (t *LiteralType) FreshType() *Type {
	if t.freshType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.freshType)
}

func (t *LiteralType) RegularType() *Type {
	if t.regularType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.regularType)
}

func (t *LiteralType) String() string {
	return ValueToString(t.Value())
}

// UniqueESSymbolTypeData

type UniqueESSymbolType struct {
	TypeBase
	name core.Atom
}

func (t *UniqueESSymbolType) Name() string { return t.name.String() }

// ConstrainedType (type with computed base constraint)

type ConstrainedType struct {
	TypeBase
	resolvedBaseConstraint TypeId
}

func (t *ConstrainedType) AsConstrainedType() *ConstrainedType { return t }

// StructuredType (base of all types with members, 44 bytes, zero Go pointers = noscan)

type StructuredType struct {
	ConstrainedType
	members       symTableId
	propsOff      uint32
	propsLenPlus1 uint32 // 0 = nil, 1 = empty []*ast.Symbol{}, n+1 = len n
	extra         uint32 // 1-based index into Checker.structuredTypeExtraArena
}

type structuredTypeExtra struct {
	signatures                                   sliceRef // into Checker.sigIdPool (call + construct)
	callSignatureCount                           uint32   // Count of call signatures
	indexInfosOff                                uint32   // into Checker.indexInfoIdPool
	indexInfosLenPlus1                           uint32   // 0 = nil, 1 = empty []*IndexInfo{}, n+1 = len n
	objectTypeWithoutAbstractConstructSignatures TypeId
	instantiations                               uint32  // 1-based index into Checker.instantiationMaps (ObjectType / InterfaceType)
	deferredNode                                 nodeIdx // TypeReferenceNode | ArrayTypeNode | TupleTypeNode when deferred, else 0
	ifaceData                                    uint32  // 1-based index into Checker.interfaceDataArena (InterfaceType / TupleType)
}

func (t *StructuredType) AsStructuredType() *StructuredType { return t }

func (t *StructuredType) CallSigIds(c *Checker) []SignatureId {
	if t.extra == 0 {
		return nil
	}
	extra := c.structuredTypeExtraArena.get(t.extra)
	if extra.callSignatureCount == 0 {
		return nil
	}
	return c.sigIdPool.get(extra.signatures)[:extra.callSignatureCount]
}

func (t *StructuredType) ConstructSigIds(c *Checker) []SignatureId {
	if t.extra == 0 {
		return nil
	}
	extra := c.structuredTypeExtraArena.get(t.extra)
	sigs := c.sigIdPool.get(extra.signatures)
	if int(extra.callSignatureCount) >= len(sigs) {
		return nil
	}
	return sigs[extra.callSignatureCount:]
}

func (t *StructuredType) AllSigIds(c *Checker) []SignatureId {
	if t.extra == 0 {
		return nil
	}
	return c.sigIdPool.get(c.structuredTypeExtraArena.get(t.extra).signatures)
}

func (t *StructuredType) IndexInfoIds(c *Checker) []IndexInfoId {
	if t.extra == 0 {
		return nil
	}
	extra := c.structuredTypeExtraArena.get(t.extra)
	if extra.indexInfosLenPlus1 <= 1 {
		return nil
	}
	return c.indexInfoIdPool.get(sliceRef{off: extra.indexInfosOff, len: extra.indexInfosLenPlus1 - 1})
}

func (t *StructuredType) callSignatures(c *Checker) []*Signature {
	ids := t.CallSigIds(c)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Signature, len(ids))
	for i, id := range ids {
		res[i] = c.sigOf(id)
	}
	return res
}

func (t *StructuredType) constructSignatures(c *Checker) []*Signature {
	ids := t.ConstructSigIds(c)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Signature, len(ids))
	for i, id := range ids {
		res[i] = c.sigOf(id)
	}
	return res
}

func (t *StructuredType) CallSignatures() []*Signature {
	if t.extra == 0 {
		return nil
	}
	return t.callSignatures(lookupCheckerSlot(t.checkerSlot))
}

func (t *StructuredType) ConstructSignatures() []*Signature {
	if t.extra == 0 {
		return nil
	}
	return t.constructSignatures(lookupCheckerSlot(t.checkerSlot))
}

func (t *StructuredType) getMember(c *Checker, name string) *ast.Symbol {
	if t.members != 0 {
		return c.symTableGet(t.members, name)
	}
	lazy := t.getLazyState(c)
	if lazy == nil {
		return nil
	}
	layout := c.memberLayoutArena.get(lazy.layout)
	if len(layout.members.entries) == 0 {
		return nil
	}
	index := layout.members.Find(name)
	if index < 0 {
		return nil
	}
	return t.getLazyPropertyAt(c, lazy, layout, index)
}

func (t *StructuredType) getMemberAtom(c *Checker, name core.Atom) *ast.Symbol {
	if t.members != 0 {
		return c.symTableGetAtom(t.members, name)
	}
	lazy := t.getLazyState(c)
	if lazy == nil {
		return nil
	}
	layout := c.memberLayoutArena.get(lazy.layout)
	if len(layout.members.entries) == 0 {
		return nil
	}
	index := layout.members.FindAtom(name)
	if index < 0 {
		return nil
	}
	return t.getLazyPropertyAt(c, lazy, layout, index)
}

func (t *StructuredType) getMemberAtomId(c *Checker, name core.Atom) SymId {
	if t.members != 0 {
		return c.symTableGetAtomId(t.members, name)
	}
	lazy := t.getLazyState(c)
	if lazy == nil {
		return NoSym
	}
	layout := c.memberLayoutArena.get(lazy.layout)
	if len(layout.members.entries) == 0 {
		return NoSym
	}
	index := layout.members.FindAtom(name)
	if index < 0 {
		return NoSym
	}
	return t.getLazyPropertyIdAt(c, lazy, layout, index)
}

func (t *StructuredType) ensureMembersId(c *Checker) symTableId {
	if t.members == 0 {
		if propIds := t.PropertyIds(c); len(propIds) != 0 {
			tbl := newCheckerSymTableWithCapacity(len(propIds))
			for _, id := range propIds {
				tbl.SetAtom(c.symOf(id).NameAtom(), id)
			}
			t.members = c.addCheckerSymTable(tbl)
		}
	}
	return t.members
}

func (t *StructuredType) getLazyPropertyAt(c *Checker, lazy *LazyState, layout *MemberLayout, index int) *ast.Symbol {
	if t.propsLenPlus1 == 0 {
		n := len(layout.members.entries)
		if n == 0 {
			t.propsLenPlus1 = 1
			return nil
		}
		ref, _ := c.symIdPool.alloc(n)
		t.propsOff = ref.off
		t.propsLenPlus1 = ref.len + 1
	}
	props := c.symIdPool.get(sliceRef{off: t.propsOff, len: t.propsLenPlus1 - 1})
	memberId := props[index]
	if memberId == NoSym {
		entry := layout.members.entries[index]
		baseIndex := c.int32Pool.get(layout.baseIndices)[index]
		var member *ast.Symbol
		if baseIndex < 0 {
			member = c.instantiateSymbol(c.symOf(entry.sym), lazy.mapper)
		} else {
			baseType := c.typeOf(c.typeIdPool.get(lazy.baseTypes)[baseIndex])
			member = c.getPropertyOfTypeAtom(baseType, entry.key)
		}
		props[index] = c.symToId(member)
		return member
	}
	return c.symOf(memberId)
}

func (t *StructuredType) getLazyPropertyIdAt(c *Checker, lazy *LazyState, layout *MemberLayout, index int) SymId {
	if t.propsLenPlus1 == 0 {
		n := len(layout.members.entries)
		if n == 0 {
			t.propsLenPlus1 = 1
			return NoSym
		}
		ref, _ := c.symIdPool.alloc(n)
		t.propsOff = ref.off
		t.propsLenPlus1 = ref.len + 1
	}
	props := c.symIdPool.get(sliceRef{off: t.propsOff, len: t.propsLenPlus1 - 1})
	memberId := props[index]
	if memberId == NoSym {
		entry := layout.members.entries[index]
		baseIndex := c.int32Pool.get(layout.baseIndices)[index]
		var member *ast.Symbol
		if baseIndex < 0 {
			member = c.instantiateSymbol(c.symOf(entry.sym), lazy.mapper)
		} else {
			baseType := c.typeOf(c.typeIdPool.get(lazy.baseTypes)[baseIndex])
			member = c.getPropertyOfTypeAtom(baseType, entry.key)
		}
		memberId = c.symToId(member)
		props[index] = memberId
	}
	return memberId
}

func (t *StructuredType) getPropertyAt(c *Checker, index int) *ast.Symbol {
	lazy := t.getLazyState(c)
	if lazy == nil {
		return c.symOf(c.symIdPool.get(sliceRef{off: t.propsOff, len: t.propsLenPlus1 - 1})[index])
	}
	layout := c.memberLayoutArena.get(lazy.layout)
	return t.getLazyPropertyAt(c, lazy, layout, index)
}

func (t *StructuredType) PropertyIds(c *Checker) []SymId {
	if lazy := t.getLazyState(c); lazy != nil && !lazy.propertiesResolved {
		layout := c.memberLayoutArena.get(lazy.layout)
		if n := len(layout.members.entries); n != 0 {
			for i := range n {
				t.getLazyPropertyIdAt(c, lazy, layout, i)
			}
		}
		lazy.propertiesResolved = true
	}
	if t.propsLenPlus1 <= 1 {
		return nil
	}
	return c.symIdPool.get(sliceRef{off: t.propsOff, len: t.propsLenPlus1 - 1})
}

func (t *StructuredType) setProperties(c *Checker, props []*ast.Symbol) {
	if props == nil {
		t.propsOff = 0
		t.propsLenPlus1 = 0
		return
	}
	if len(props) == 0 {
		t.propsOff = 0
		t.propsLenPlus1 = 1
		return
	}
	ref := c.allocSymIdSlice(props)
	t.propsOff = ref.off
	t.propsLenPlus1 = ref.len + 1
}

func (t *StructuredType) getProperties(c *Checker) []*ast.Symbol {
	ids := t.PropertyIds(c)
	if len(ids) == 0 {
		if t.propsLenPlus1 == 1 {
			return emptySymbolSlice
		}
		return nil
	}
	res := make([]*ast.Symbol, len(ids))
	for i, id := range ids {
		res[i] = c.symOf(id)
	}
	return res
}

func (t *StructuredType) hasProperties(c *Checker) bool {
	if t.propsLenPlus1 > 1 {
		return true
	}
	lazy := t.getLazyState(c)
	if lazy == nil {
		return false
	}
	return len(c.memberLayoutArena.get(lazy.layout).members.entries) != 0
}

func (t *StructuredType) getLazyState(c *Checker) *LazyState {
	if t.objectFlags&(ObjectFlagsClassOrInterface|ObjectFlagsReference) != 0 {
		return c.lazyStateArena.get(t.AsType().AsTypeReference().lazy)
	}
	return nil
}

func (t *StructuredType) getSignatures(c *Checker) []*Signature {
	if t.extra == 0 {
		return nil
	}
	return c.sigIdSliceToSigs(c.structuredTypeExtraArena.get(t.extra).signatures)
}

func (t *StructuredType) getIndexInfos(c *Checker) []*IndexInfo {
	if t.extra == 0 {
		return nil
	}
	extra := c.structuredTypeExtraArena.get(t.extra)
	if extra.indexInfosLenPlus1 == 0 {
		return nil
	}
	if extra.indexInfosLenPlus1 == 1 {
		return emptyIndexInfoSlice
	}
	return c.indexInfoIdSliceToInfos(sliceRef{off: extra.indexInfosOff, len: extra.indexInfosLenPlus1 - 1})
}

func (t *StructuredType) ensureExtra(c *Checker) *structuredTypeExtra {
	if t.extra == 0 {
		id, slot := c.structuredTypeExtraArena.alloc()
		t.extra = id
		return slot
	}
	return c.structuredTypeExtraArena.get(t.extra)
}

func (t *StructuredType) Properties() []*ast.Symbol {
	return t.getProperties(lookupCheckerSlot(t.checkerSlot))
}

// Except for tuple type references and reverse mapped types, all object types have an associated symbol.
// Possible object type instances are listed in the following.

// InterfaceType:
// ObjectFlagsClass: Originating non-generic class type
// ObjectFlagsClass|ObjectFlagsReference: Originating generic class type
// ObjectFlagsInterface: Originating non-generic interface type
// ObjectFlagsInterface|ObjectFlagsReference: Originating generic interface type

// TupleType:
// ObjectFlagsReference|ObjectFlagsTuple: Originating generic tuple type (synthesized)

// TypeReference
// ObjectFlagsReference: Instantiated generic class, interface, or tuple type

// ObjectType:
// ObjectFlagsAnonymous: Originating anonymous object type
// ObjectFlagsAnonymous|ObjectFlagsInstantiated: Instantiated anonymous object type

// MappedType:
// ObjectFlagsMapped: Originating mapped type
// ObjectFlagsMapped|ObjectFlagsInstantiated: Instantiated mapped type

// InstantiationExpressionType:
// ObjectFlagsAnonymous|ObjectFlagsInstantiationExpression: Originating instantiation expression type
// ObjectFlagsAnonymous|ObjectFlagsInstantiated|ObjectFlagsInstantiationExpression: Instantiated instantiation expression type

// ReverseMappedType:
// ObjectFlagsAnonymous|ObjectFlagsReverseMapped: Reverse mapped type

// EvolvingArrayType:
// ObjectFlagsEvolvingArray: Evolving array type

// ObjectType (52 bytes, zero Go pointers = noscan)

type ObjectType struct {
	StructuredType
	target TypeId   // Target of instantiated type
	mapper MapperId // Type mapper for instantiated type
}

func (t *ObjectType) AsObjectType() *ObjectType { return t }

func (t *ObjectType) getInstantiations(c *Checker) uint32 {
	if t.extra == 0 {
		return 0
	}
	return c.structuredTypeExtraArena.get(t.extra).instantiations
}

// TypeReference (instantiation of an InterfaceType, 64 bytes, zero Go pointers = noscan)

type TypeReference struct {
	ObjectType
	typeArgsOff   uint32 // offset into Checker.typeIdPool
	typeArgsLenP1 uint32 // 0 = nil, 1 = empty []*Type{}, n+1 = len n
	lazy          uint32 // 1-based index into Checker.lazyStateArena
}

func (t *TypeReference) isDeferred() bool {
	return t.subKind&typeSubKindDeferredRef != 0
}

func (t *TypeReference) getNode(c *Checker) *ast.Node {
	if t.subKind&typeSubKindDeferredRef == 0 || t.extra == 0 {
		return nil
	}
	return c.nodeOf(c.structuredTypeExtraArena.get(t.extra).deferredNode)
}

func (t *TypeReference) setNode(c *Checker, node *ast.Node) {
	idx := c.nodeToIdx(node)
	if idx != 0 {
		t.subKind |= typeSubKindDeferredRef
		t.ensureExtra(c).deferredNode = idx
	} else {
		t.subKind &^= typeSubKindDeferredRef
		if t.extra != 0 {
			c.structuredTypeExtraArena.get(t.extra).deferredNode = 0
		}
	}
}

func (t *TypeReference) hasResolvedTypeArguments() bool {
	return t.typeArgsLenP1 != 0
}

func (t *TypeReference) resolvedTypeArgIds(c *Checker) []TypeId {
	if t.typeArgsLenP1 <= 1 {
		return nil
	}
	return c.typeIdPool.get(sliceRef{off: t.typeArgsOff, len: t.typeArgsLenP1 - 1})
}

func (t *TypeReference) getResolvedTypeArguments(c *Checker) []*Type {
	if t.typeArgsLenP1 == 0 {
		return nil
	}
	if t.typeArgsLenP1 == 1 {
		return emptyTypeSlice
	}
	return c.typeIdSliceToTypes(sliceRef{off: t.typeArgsOff, len: t.typeArgsLenP1 - 1})
}

func (t *TypeReference) setResolvedTypeArguments(c *Checker, types []*Type) {
	if types == nil {
		t.typeArgsOff = 0
		t.typeArgsLenP1 = 0
		return
	}
	if len(types) == 0 {
		t.typeArgsOff = 0
		t.typeArgsLenP1 = 1
		return
	}
	ref := c.allocTypeIdSlice(types)
	t.typeArgsOff = ref.off
	t.typeArgsLenP1 = ref.len + 1
}

type LazyState struct {
	layout             uint32 // 1-based index into Checker.memberLayoutArena
	mapper             MapperId
	baseTypes          sliceRef // into Checker.typeIdPool
	propertiesResolved bool
}

type MemberLayout struct {
	id               uint32          // Unique identifier for the member layout (1-based index in memberLayoutArena)
	members          checkerSymTable // Inline MemberInfos keyed by property name (backing slices are noscan)
	baseIndices      sliceRef        // into Checker.int32Pool (-1 if locally declared)
	layoutProperties sliceRef        // into Checker.symIdPool (lazily created list of layout properties)
}

func (t *TypeReference) AsTypeReference() *TypeReference { return t }

// InterfaceType (when generic, serves as reference to instantiation of itself, 64 bytes, zero Go pointers = noscan)

type InterfaceType struct {
	TypeReference
}

type interfaceData struct {
	allTypeParameters           sliceRef // Type parameters (outer + local + thisType) into Checker.typeIdPool
	outerTypeParameterCount     uint32   // Count of outer type parameters
	thisType                    TypeId   // The "this" type (0 if none)
	resolvedBaseConstructorType TypeId
	resolvedBaseTypes           sliceRef   // into Checker.typeIdPool
	declaredMembers             symTableId // Declared members
	declaredCallSignatures      sliceRef   // into Checker.sigIdPool
	declaredConstructSignatures sliceRef   // into Checker.sigIdPool
	declaredIndexInfos          sliceRef   // into Checker.indexInfoIdPool
	tupleData                   uint32     // 1-based index into Checker.tupleDataArena (TupleType only)
	baseTypesResolved           bool
	declaredMembersResolved     bool
}

func (t *InterfaceType) AsInterfaceType() *InterfaceType { return t }

func (t *InterfaceType) data(c *Checker) *interfaceData {
	if t.extra == 0 {
		return nil
	}
	return c.interfaceDataArena.get(c.structuredTypeExtraArena.get(t.extra).ifaceData)
}

func (t *InterfaceType) allTypeParamIds(c *Checker) []TypeId {
	d := t.data(c)
	if d == nil {
		return nil
	}
	return c.typeIdPool.get(d.allTypeParameters)
}

func (t *InterfaceType) outerTypeParamIds(c *Checker) []TypeId {
	d := t.data(c)
	if d == nil {
		return nil
	}
	all := c.typeIdPool.get(d.allTypeParameters)
	if len(all) == 0 {
		return nil
	}
	return all[:d.outerTypeParameterCount]
}

func (t *InterfaceType) localTypeParamIds(c *Checker) []TypeId {
	d := t.data(c)
	if d == nil {
		return nil
	}
	all := c.typeIdPool.get(d.allTypeParameters)
	if len(all) == 0 {
		return nil
	}
	return all[d.outerTypeParameterCount : len(all)-1]
}

func (t *InterfaceType) typeParamIds(c *Checker) []TypeId {
	d := t.data(c)
	if d == nil {
		return nil
	}
	all := c.typeIdPool.get(d.allTypeParameters)
	if len(all) == 0 {
		return nil
	}
	return all[:len(all)-1]
}

func (t *InterfaceType) outerTypeParameters(c *Checker) []*Type {
	ids := t.outerTypeParamIds(c)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Type, len(ids))
	for i, id := range ids {
		res[i] = c.typeOf(id)
	}
	return res
}

func (t *InterfaceType) localTypeParameters(c *Checker) []*Type {
	ids := t.localTypeParamIds(c)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Type, len(ids))
	for i, id := range ids {
		res[i] = c.typeOf(id)
	}
	return res
}

func (t *InterfaceType) typeParameters(c *Checker) []*Type {
	ids := t.typeParamIds(c)
	if len(ids) == 0 {
		return nil
	}
	res := make([]*Type, len(ids))
	for i, id := range ids {
		res[i] = c.typeOf(id)
	}
	return res
}

func (t *InterfaceType) OuterTypeParameters() []*Type {
	if t.extra == 0 {
		return nil
	}
	return t.outerTypeParameters(lookupCheckerSlot(t.checkerSlot))
}

func (t *InterfaceType) LocalTypeParameters() []*Type {
	if t.extra == 0 {
		return nil
	}
	return t.localTypeParameters(lookupCheckerSlot(t.checkerSlot))
}

func (t *InterfaceType) TypeParameters() []*Type {
	if t.extra == 0 {
		return nil
	}
	return t.typeParameters(lookupCheckerSlot(t.checkerSlot))
}

func (t *InterfaceType) ThisType() *Type {
	if t.extra == 0 {
		return nil
	}
	c := lookupCheckerSlot(t.checkerSlot)
	return t.thisTypeOf(c)
}

func (t *InterfaceType) thisTypeOf(c *Checker) *Type {
	d := t.data(c)
	if d == nil {
		return nil
	}
	return c.typeOf(d.thisType)
}

// TupleType (64 bytes, zero Go pointers = noscan)

type ElementFlags uint32

const (
	ElementFlagsNone        ElementFlags = 0
	ElementFlagsRequired    ElementFlags = 1 << 0 // T
	ElementFlagsOptional    ElementFlags = 1 << 1 // T?
	ElementFlagsRest        ElementFlags = 1 << 2 // ...T[]
	ElementFlagsVariadic    ElementFlags = 1 << 3 // ...T
	ElementFlagsFixed                    = ElementFlagsRequired | ElementFlagsOptional
	ElementFlagsVariable                 = ElementFlagsRest | ElementFlagsVariadic
	ElementFlagsNonRequired              = ElementFlagsOptional | ElementFlagsRest | ElementFlagsVariadic
	ElementFlagsNonRest                  = ElementFlagsRequired | ElementFlagsOptional | ElementFlagsVariadic
)

// TupleElementInfo (12 bytes, zero Go pointers = noscan)
type TupleElementInfo struct {
	flags              ElementFlags
	labeledDeclaration nodeIdx // NamedTupleMember | ParameterDeclaration | 0
	checkerSlot        uint16
}

func (t *TupleElementInfo) TupleElementFlags() ElementFlags { return t.flags }
func (t *TupleElementInfo) LabeledDeclaration() *ast.Node {
	if t.labeledDeclaration == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).nodeOf(t.labeledDeclaration)
}

func (t *TupleElementInfo) labeledDeclarationNode(c *Checker) *ast.Node {
	return c.nodeOf(t.labeledDeclaration)
}

type TupleType struct {
	InterfaceType
}

type tupleData struct {
	elementInfos  sliceRef // into Checker.tupleElemPool
	minLength     int32    // Number of required or variadic elements
	fixedLength   int32    // Number of initial required or optional elements
	combinedFlags ElementFlags
	readonly      bool
}

func (t *TupleType) tdata(c *Checker) *tupleData {
	d := t.data(c)
	if d == nil {
		return nil
	}
	return c.tupleDataArena.get(d.tupleData)
}

func (t *TupleType) FixedLength() int {
	return int(t.tdata(lookupCheckerSlot(t.checkerSlot)).fixedLength)
}

func (t *TupleType) IsReadonly() bool {
	return t.tdata(lookupCheckerSlot(t.checkerSlot)).readonly
}

func (t *TupleType) ElementFlags() []ElementFlags {
	infos := t.ElementInfos()
	elementFlags := make([]ElementFlags, len(infos))
	for i, info := range infos {
		elementFlags[i] = info.flags
	}
	return elementFlags
}

func (t *TupleType) ElementInfos() []TupleElementInfo {
	c := lookupCheckerSlot(t.checkerSlot)
	return c.tupleElemPool.get(t.tdata(c).elementInfos)
}

func (t *TupleType) elementInfos(c *Checker) []TupleElementInfo {
	return c.tupleElemPool.get(t.tdata(c).elementInfos)
}

// InstantiationExpressionType (56 bytes, zero Go pointers = noscan)

type InstantiationExpressionType struct {
	ObjectType
	node nodeIdx
}

// MappedType (56 bytes, zero Go pointers = noscan)

type MappedType struct {
	ObjectType
	mappedData uint32 // 1-based index into Checker.mappedDataArena
}

type mappedData struct {
	declaration          nodeIdx
	typeParameter        TypeId
	constraintType       TypeId
	nameType             TypeId
	templateType         TypeId
	modifiersType        TypeId
	resolvedApparentType TypeId
	containsError        bool
}

func (t *MappedType) mdata(c *Checker) *mappedData {
	return c.mappedDataArena.get(t.mappedData)
}

func (t *MappedType) TypeParameter() *Type {
	c := lookupCheckerSlot(t.checkerSlot)
	return c.typeOf(c.mappedDataArena.get(t.mappedData).typeParameter)
}

func (t *MappedType) ConstraintType() *Type {
	c := lookupCheckerSlot(t.checkerSlot)
	return c.typeOf(c.mappedDataArena.get(t.mappedData).constraintType)
}

func (t *MappedType) NameType() *Type {
	c := lookupCheckerSlot(t.checkerSlot)
	return c.typeOf(c.mappedDataArena.get(t.mappedData).nameType)
}

func (t *MappedType) TemplateType() *Type {
	c := lookupCheckerSlot(t.checkerSlot)
	return c.typeOf(c.mappedDataArena.get(t.mappedData).templateType)
}

func (t *MappedType) ResolveComponents(c *Checker, typ *Type) {
	c.getTypeParameterFromMappedType(typ)
	c.getConstraintTypeFromMappedType(typ)
	c.getNameTypeFromMappedType(typ)
	c.getTemplateTypeFromMappedType(typ)
}

// ReverseMappedType (64 bytes, zero Go pointers = noscan)

type ReverseMappedType struct {
	ObjectType
	source         TypeId
	mappedType     TypeId
	constraintType TypeId
}

// EvolvingArrayType (60 bytes, zero Go pointers = noscan)

type EvolvingArrayType struct {
	ObjectType
	elementType    TypeId
	finalArrayType TypeId
}

// UnionOrIntersectionType (60 bytes, zero Go pointers = noscan)

type UnionOrIntersectionType struct {
	StructuredType
	types          sliceRef   // into Checker.typeIdPool
	propertyCache  symTableId // Augmented entries, except complete ones already in the non-augmented cache.
	compositeExtra uint32     // 1-based index into Checker.compositeExtraArena (lazy)
}

type compositeExtra struct {
	propertyCacheWithoutFunctionPropertyAugment symTableId
	resolvedPropsOff                            uint32 // into Checker.symIdPool
	resolvedPropsLenP1                          uint32 // 0 = nil, 1 = empty []*ast.Symbol{}, n+1 = len n
	regularType                                 TypeId
	origin                                      TypeId    // Denormalized union, intersection, or index type in which union originates
	keyPropertyName                             core.Atom // Property with unique unit type that exists in every object/intersection in union type
	constituentMap                              uint32    // 1-based index into Checker.constituentMaps
	uniqueLiteralFilledInstantiation            TypeId    // Instantiation with type parameters mapped to never type
}

func (t *UnionOrIntersectionType) AsUnionOrIntersectionType() *UnionOrIntersectionType { return t }

func (t *UnionOrIntersectionType) ensureCompositeExtra(c *Checker) *compositeExtra {
	if t.compositeExtra == 0 {
		id, slot := c.compositeExtraArena.alloc()
		t.compositeExtra = id
		return slot
	}
	return c.compositeExtraArena.get(t.compositeExtra)
}

func (t *UnionOrIntersectionType) getPropertyCacheWithoutFunctionPropertyAugment(c *Checker) symTableId {
	if t.compositeExtra == 0 {
		return 0
	}
	return c.compositeExtraArena.get(t.compositeExtra).propertyCacheWithoutFunctionPropertyAugment
}

func (t *UnionOrIntersectionType) TypeIds(c *Checker) []TypeId {
	return c.typeIdPool.get(t.types)
}

func (t *UnionOrIntersectionType) Types() []*Type {
	if t.types.len == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeIdSliceToTypes(t.types)
}

func (t *UnionOrIntersectionType) typesSlice(c *Checker) []*Type {
	return c.typeIdSliceToTypes(t.types)
}

func (t *UnionOrIntersectionType) hasResolvedProperties(c *Checker) bool {
	return t.compositeExtra != 0 && c.compositeExtraArena.get(t.compositeExtra).resolvedPropsLenP1 != 0
}

func (t *UnionOrIntersectionType) resolvedPropIds(c *Checker) []SymId {
	if t.compositeExtra == 0 {
		return nil
	}
	extra := c.compositeExtraArena.get(t.compositeExtra)
	if extra.resolvedPropsLenP1 <= 1 {
		return nil
	}
	return c.symIdPool.get(sliceRef{off: extra.resolvedPropsOff, len: extra.resolvedPropsLenP1 - 1})
}

func (t *UnionOrIntersectionType) getResolvedProperties(c *Checker) []*ast.Symbol {
	if t.compositeExtra == 0 {
		return nil
	}
	extra := c.compositeExtraArena.get(t.compositeExtra)
	if extra.resolvedPropsLenP1 == 0 {
		return nil
	}
	if extra.resolvedPropsLenP1 == 1 {
		return emptySymbolSlice
	}
	return c.symIdSliceToSyms(sliceRef{off: extra.resolvedPropsOff, len: extra.resolvedPropsLenP1 - 1})
}

func (t *UnionOrIntersectionType) setResolvedProperties(c *Checker, props []*ast.Symbol) {
	if props == nil {
		if t.compositeExtra != 0 {
			extra := c.compositeExtraArena.get(t.compositeExtra)
			extra.resolvedPropsOff = 0
			extra.resolvedPropsLenP1 = 0
		}
		return
	}
	extra := t.ensureCompositeExtra(c)
	if len(props) == 0 {
		extra.resolvedPropsOff = 0
		extra.resolvedPropsLenP1 = 1
		return
	}
	ref := c.allocSymIdSlice(props)
	extra.resolvedPropsOff = ref.off
	extra.resolvedPropsLenP1 = ref.len + 1
}

func (t *UnionOrIntersectionType) setResolvedPropertyIds(c *Checker, ids []SymId) {
	extra := t.ensureCompositeExtra(c)
	if len(ids) == 0 {
		extra.resolvedPropsOff = 0
		extra.resolvedPropsLenP1 = 1
		return
	}
	ref := c.allocSymIdSliceFromIds(ids)
	extra.resolvedPropsOff = ref.off
	extra.resolvedPropsLenP1 = ref.len + 1
}

// UnionType (64 bytes, zero Go pointers = noscan)

type UnionType struct {
	UnionOrIntersectionType
	resolvedReducedType TypeId
}

func (t *UnionType) Origin() *Type {
	if t.compositeExtra == 0 {
		return nil
	}
	c := lookupCheckerSlot(t.checkerSlot)
	return c.typeOf(c.compositeExtraArena.get(t.compositeExtra).origin)
}

func (t *UnionType) getOrigin(c *Checker) *Type {
	if t.compositeExtra == 0 {
		return nil
	}
	return c.typeOf(c.compositeExtraArena.get(t.compositeExtra).origin)
}

func (t *UnionType) setOrigin(c *Checker, origin *Type) {
	if origin == nil && t.compositeExtra == 0 {
		return
	}
	t.ensureCompositeExtra(c).origin = typeIdOf(origin)
}

func (t *UnionType) getRegularTypeId(c *Checker) TypeId {
	if t.compositeExtra == 0 {
		return 0
	}
	return c.compositeExtraArena.get(t.compositeExtra).regularType
}

func (t *UnionType) getKeyPropertyName(c *Checker) core.Atom {
	if t.compositeExtra == 0 {
		return 0
	}
	return c.compositeExtraArena.get(t.compositeExtra).keyPropertyName
}

func (t *UnionType) getConstituentMapId(c *Checker) uint32 {
	if t.compositeExtra == 0 {
		return 0
	}
	return c.compositeExtraArena.get(t.compositeExtra).constituentMap
}

// IntersectionType (64 bytes, zero Go pointers = noscan)

type IntersectionType struct {
	UnionOrIntersectionType
	resolvedApparentType TypeId
}

func (t *IntersectionType) getUniqueLiteralFilledInstantiationId(c *Checker) TypeId {
	if t.compositeExtra == 0 {
		return 0
	}
	return c.compositeExtraArena.get(t.compositeExtra).uniqueLiteralFilledInstantiation
}

// TypeParameter (52 bytes, zero Go pointers = noscan)

type TypeParameter struct {
	ConstrainedType
	constraint          TypeId
	target              TypeId
	mapper              MapperId
	resolvedDefaultType TypeId
	distributedType     TypeId
	isThisType          bool
	isDistributed       bool
}

func (t *TypeParameter) IsThisType() bool { return t.isThisType }

// IndexFlags

type IndexFlags uint32

const (
	IndexFlagsNone              IndexFlags = 0
	IndexFlagsStringsOnly       IndexFlags = 1 << 0
	IndexFlagsNoIndexSignatures IndexFlags = 1 << 1
	IndexFlagsNoReducibleCheck  IndexFlags = 1 << 2
)

// IndexType (36 bytes, zero Go pointers = noscan)

type IndexType struct {
	ConstrainedType
	target     TypeId
	indexFlags IndexFlags
}

func (t *IndexType) Target() *Type {
	if t.target == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.target)
}

// IndexedAccessType (44 bytes, zero Go pointers = noscan)

type IndexedAccessType struct {
	ConstrainedType
	objectType         TypeId
	indexType          TypeId
	accessFlags        AccessFlags // Only includes AccessFlags.Persistent
	resolvedConstraint TypeId
}

func (t *IndexedAccessType) ObjectType() *Type {
	if t.objectType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.objectType)
}

func (t *IndexedAccessType) IndexType() *Type {
	if t.indexType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.indexType)
}

// TemplateLiteralType (44 bytes, zero Go pointers = noscan)

type TemplateLiteralType struct {
	ConstrainedType
	texts sliceRef // into Checker.strRefPool (always one element longer than types)
	types sliceRef // into Checker.typeIdPool (always at least one element)
}

func (t *TemplateLiteralType) textCount() int {
	return int(t.texts.len)
}

func (t *TemplateLiteralType) textAt(c *Checker, i int) string {
	return c.litStringBuf.get(c.strRefPool.get(t.texts)[i])
}

func (t *TemplateLiteralType) textsSlice(c *Checker) []string {
	return c.strRefSliceToStrings(t.texts)
}

func (t *TemplateLiteralType) TypeIds(c *Checker) []TypeId {
	return c.typeIdPool.get(t.types)
}

func (t *TemplateLiteralType) Texts() []string {
	if t.texts.len == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).strRefSliceToStrings(t.texts)
}

func (t *TemplateLiteralType) Types() []*Type {
	if t.types.len == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeIdSliceToTypes(t.types)
}

// StringMappingType (32 bytes, zero Go pointers = noscan)

type StringMappingType struct {
	ConstrainedType
	target TypeId
}

func (t *StringMappingType) Target() *Type {
	if t.target == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.target)
}

// SubstitutionType (36 bytes, zero Go pointers = noscan)

type SubstitutionType struct {
	ConstrainedType
	baseType   TypeId // Target type
	constraint TypeId // Constraint that target type is known to satisfy
}

func (t *SubstitutionType) BaseType() *Type {
	if t.baseType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.baseType)
}

func (t *SubstitutionType) SubstConstraint() *Type {
	if t.constraint == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.constraint)
}

// ConditionalRoot (44 bytes, zero Go pointers = noscan)

type ConditionalRoot struct {
	id                  uint32
	node                nodeIdx
	checkType           TypeId
	extendsType         TypeId
	inferTypeParameters sliceRef // into Checker.typeIdPool
	outerTypeParameters sliceRef // into Checker.typeIdPool
	instantiations      uint32   // 1-based index into Checker.instantiationMaps
	alias               uint32   // 1-based index into Checker.typeAliasArena
	checkerSlot         uint16
	isDistributive      bool
}

func (r *ConditionalRoot) Node() *ast.Node {
	if r.node == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).nodeOf(r.node)
}
func (r *ConditionalRoot) getNode(c *Checker) *ast.Node { return c.nodeOf(r.node) }
func (r *ConditionalRoot) CheckType() *Type {
	if r.checkType == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).typeOf(r.checkType)
}

func (r *ConditionalRoot) ExtendsType() *Type {
	if r.extendsType == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).typeOf(r.extendsType)
}
func (r *ConditionalRoot) IsDistributive() bool { return r.isDistributive }
func (r *ConditionalRoot) InferTypeParameters() []*Type {
	if r.inferTypeParameters.len == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).typeIdSliceToTypes(r.inferTypeParameters)
}

func (r *ConditionalRoot) inferTypeParamIds(c *Checker) []TypeId {
	return c.typeIdPool.get(r.inferTypeParameters)
}

func (r *ConditionalRoot) OuterTypeParameters() []*Type {
	if r.outerTypeParameters.len == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).typeIdSliceToTypes(r.outerTypeParameters)
}

func (r *ConditionalRoot) outerTypeParamIds(c *Checker) []TypeId {
	return c.typeIdPool.get(r.outerTypeParameters)
}

func (r *ConditionalRoot) Alias() *TypeAlias {
	if r.alias == 0 {
		return nil
	}
	return lookupCheckerSlot(r.checkerSlot).typeAliasArena.get(r.alias)
}

func (r *ConditionalRoot) getAlias(c *Checker) *TypeAlias {
	return c.typeAliasArena.get(r.alias)
}

// ConditionalType (64 bytes, zero Go pointers = noscan)

type ConditionalType struct {
	ConstrainedType
	root                      uint32 // 1-based index into Checker.conditionalRootArena
	checkType                 TypeId
	extendsType               TypeId
	resolvedTrueType          TypeId
	resolvedFalseType         TypeId
	resolvedDefaultConstraint TypeId
	mapper                    MapperId
	combinedMapper            MapperId
	extra                     uint32 // 1-based index into Checker.conditionalExtraArena (lazy)
}

type conditionalExtra struct {
	resolvedInferredTrueType         TypeId // The `trueType` instantiated with the `combinedMapper`, if present
	resolvedConstraintOfDistributive TypeId
}

func (t *ConditionalType) ensureExtra(c *Checker) *conditionalExtra {
	if t.extra == 0 {
		id, slot := c.conditionalExtraArena.alloc()
		t.extra = id
		return slot
	}
	return c.conditionalExtraArena.get(t.extra)
}

func (t *ConditionalType) getResolvedInferredTrueType(c *Checker) TypeId {
	if t.extra == 0 {
		return 0
	}
	return c.conditionalExtraArena.get(t.extra).resolvedInferredTrueType
}

func (t *ConditionalType) getResolvedConstraintOfDistributive(c *Checker) TypeId {
	if t.extra == 0 {
		return 0
	}
	return c.conditionalExtraArena.get(t.extra).resolvedConstraintOfDistributive
}

func (t *ConditionalType) getRoot(c *Checker) *ConditionalRoot {
	return c.conditionalRootArena.get(t.root)
}

func (t *ConditionalType) Root() *ConditionalRoot {
	if t.root == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).conditionalRootArena.get(t.root)
}

func (t *ConditionalType) CheckType() *Type {
	if t.checkType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.checkType)
}

func (t *ConditionalType) ExtendsType() *Type {
	if t.extendsType == 0 {
		return nil
	}
	return lookupCheckerSlot(t.checkerSlot).typeOf(t.extendsType)
}

// SignatureFlags

type SignatureFlags uint32

const (
	SignatureFlagsNone SignatureFlags = 0
	// Propagating flags
	SignatureFlagsHasRestParameter SignatureFlags = 1 << 0 // Indicates last parameter is rest parameter
	SignatureFlagsHasLiteralTypes  SignatureFlags = 1 << 1 // Indicates signature is specialized
	SignatureFlagsConstruct        SignatureFlags = 1 << 2 // Indicates signature is a construct signature
	SignatureFlagsAbstract         SignatureFlags = 1 << 3 // Indicates signature comes from an abstract class, abstract construct signature, or abstract constructor type
	// Non-propagating flags
	SignatureFlagsIsInnerCallChain                       SignatureFlags = 1 << 4 // Indicates signature comes from a CallChain nested in an outer OptionalChain
	SignatureFlagsIsOuterCallChain                       SignatureFlags = 1 << 5 // Indicates signature comes from a CallChain that is the outermost chain of an optional expression
	SignatureFlagsIsUntypedSignatureInJSFile             SignatureFlags = 1 << 6 // Indicates signature is from a js file and has no types
	SignatureFlagsIsNonInferrable                        SignatureFlags = 1 << 7 // Indicates signature comes from a non-inferrable type
	SignatureFlagsIsSignatureCandidateForOverloadFailure SignatureFlags = 1 << 8
	signatureFlagsNoTypePredicate                        SignatureFlags = 1 << 9
	// We do not propagate `IsInnerCallChain` or `IsOuterCallChain` to instantiated signatures, as that would result in us
	// attempting to add `| undefined` on each recursive call to `getReturnTypeOfSignature` when
	// instantiating the return type.
	SignatureFlagsPropagatingFlags = SignatureFlagsHasRestParameter | SignatureFlagsHasLiteralTypes | SignatureFlagsConstruct | SignatureFlagsAbstract | SignatureFlagsIsUntypedSignatureInJSFile | SignatureFlagsIsSignatureCandidateForOverloadFailure
	SignatureFlagsCallChainFlags   = SignatureFlagsIsInnerCallChain | SignatureFlagsIsOuterCallChain
)

// Signature (48 bytes, zero Go pointers = noscan)

type Signature struct {
	id                       SignatureId
	flags                    SignatureFlags
	minArgumentCount         int32
	resolvedMinArgumentCount int32
	declaration              nodeIdx
	paramsOff                uint32 // into Checker.symIdPool
	paramsLen                uint32
	resolvedReturnType       TypeId
	target                   SignatureId
	mapper                   MapperId
	extra                    uint32 // 1-based index into Checker.signatureExtraArena
	checkerSlot              uint16
}

// signatureExtra (24 bytes, zero Go pointers = noscan)

type signatureExtra struct {
	typeParamsOff         uint32 // into Checker.typeIdPool
	typeParamsLenP1       uint32 // 0 = nil, 1 = empty []*Type{}, n+1 = len n
	thisParameter         SymId
	resolvedTypePredicate uint32 // 1-based index into Checker.typePredicateArena
	isolatedSignatureType TypeId
	composite             uint32 // 1-based index into Checker.compositeSigArena
}

func (s *Signature) ensureExtra(c *Checker) *signatureExtra {
	if s.extra == 0 {
		id, slot := c.signatureExtraArena.alloc()
		s.extra = id
		return slot
	}
	return c.signatureExtraArena.get(s.extra)
}

func (s *Signature) setTypeParameters(c *Checker, types []*Type) {
	if types == nil && s.extra == 0 {
		return
	}
	extra := s.ensureExtra(c)
	if types == nil {
		extra.typeParamsOff = 0
		extra.typeParamsLenP1 = 0
		return
	}
	if len(types) == 0 {
		extra.typeParamsOff = 0
		extra.typeParamsLenP1 = 1
		return
	}
	ref := c.allocTypeIdSlice(types)
	extra.typeParamsOff = ref.off
	extra.typeParamsLenP1 = ref.len + 1
}

func (s *Signature) setTypeParamIds(c *Checker, ids []TypeId) {
	if len(ids) == 0 {
		if s.extra != 0 {
			extra := c.signatureExtraArena.get(s.extra)
			extra.typeParamsOff = 0
			extra.typeParamsLenP1 = 0
		}
		return
	}
	extra := s.ensureExtra(c)
	ref := c.allocTypeIdSliceFromIds(ids)
	extra.typeParamsOff = ref.off
	extra.typeParamsLenP1 = ref.len + 1
}

func (s *Signature) setThisParameter(c *Checker, parameter *ast.Symbol) {
	if parameter != nil || s.extra != 0 {
		s.ensureExtra(c).thisParameter = c.symToId(parameter)
	}
}

func (s *Signature) getResolvedTypePredicate(c *Checker) *TypePredicate {
	if s.flags&signatureFlagsNoTypePredicate != 0 {
		return c.noTypePredicate
	}
	if s.extra == 0 {
		return nil
	}
	return c.typePredicateArena.get(c.signatureExtraArena.get(s.extra).resolvedTypePredicate)
}

func (s *Signature) setResolvedTypePredicate(c *Checker, predicate *TypePredicate) {
	s.flags &^= signatureFlagsNoTypePredicate
	if predicate != nil && predicate == c.noTypePredicate {
		s.flags |= signatureFlagsNoTypePredicate
		predicate = nil
	}
	if predicate != nil || s.extra != 0 {
		var id uint32
		if predicate != nil {
			id = predicate.id
		}
		s.ensureExtra(c).resolvedTypePredicate = id
	}
}

func (s *Signature) getComposite(c *Checker) *CompositeSignature {
	if s.extra == 0 {
		return nil
	}
	return c.compositeSigArena.get(c.signatureExtraArena.get(s.extra).composite)
}

func (s *Signature) setComposite(c *Checker, composite *CompositeSignature) {
	if composite != nil || s.extra != 0 {
		var id uint32
		if composite != nil {
			id = composite.id
		}
		s.ensureExtra(c).composite = id
	}
}

func (s *Signature) getIsolatedSignatureType(c *Checker) *Type {
	if s.extra == 0 {
		return nil
	}
	return c.typeOf(c.signatureExtraArena.get(s.extra).isolatedSignatureType)
}

func (s *Signature) Id() SignatureId {
	return s.id
}

func (s *Signature) Flags() SignatureFlags {
	return s.flags &^ signatureFlagsNoTypePredicate
}

func (s *Signature) TypeParamIds(c *Checker) []TypeId {
	if s.extra == 0 {
		return nil
	}
	extra := c.signatureExtraArena.get(s.extra)
	if extra.typeParamsLenP1 <= 1 {
		return nil
	}
	return c.typeIdPool.get(sliceRef{off: extra.typeParamsOff, len: extra.typeParamsLenP1 - 1})
}

func (s *Signature) hasTypeParameters(c *Checker) bool {
	if s.extra == 0 {
		return false
	}
	return c.signatureExtraArena.get(s.extra).typeParamsLenP1 > 1
}

func (s *Signature) typeParamCount(c *Checker) int {
	if s.extra == 0 {
		return 0
	}
	lp1 := c.signatureExtraArena.get(s.extra).typeParamsLenP1
	if lp1 <= 1 {
		return 0
	}
	return int(lp1 - 1)
}

func (s *Signature) getTypeParameters(c *Checker) []*Type {
	if s.extra == 0 {
		return nil
	}
	extra := c.signatureExtraArena.get(s.extra)
	if extra.typeParamsLenP1 == 0 {
		return nil
	}
	if extra.typeParamsLenP1 == 1 {
		return emptyTypeSlice
	}
	return c.typeIdSliceToTypes(sliceRef{off: extra.typeParamsOff, len: extra.typeParamsLenP1 - 1})
}

func (s *Signature) TypeParameters() []*Type {
	if s.extra == 0 {
		return nil
	}
	return s.getTypeParameters(lookupCheckerSlot(s.checkerSlot))
}

func (s *Signature) Declaration() *ast.Node {
	if s.declaration == 0 {
		return nil
	}
	return lookupCheckerSlot(s.checkerSlot).nodeOf(s.declaration)
}

func (s *Signature) getDeclaration(c *Checker) *ast.Node {
	return c.nodeOf(s.declaration)
}

func (s *Signature) Target() *Signature {
	if s.target == 0 {
		return nil
	}
	return lookupCheckerSlot(s.checkerSlot).sigOf(s.target)
}

func (s *Signature) getTarget(c *Checker) *Signature {
	return c.sigOf(s.target)
}

func (s *Signature) ThisParameter() *ast.Symbol {
	if s.extra == 0 {
		return nil
	}
	c := lookupCheckerSlot(s.checkerSlot)
	return c.symOf(c.signatureExtraArena.get(s.extra).thisParameter)
}

func (s *Signature) getThisParameter(c *Checker) *ast.Symbol {
	if s.extra == 0 {
		return nil
	}
	return c.symOf(c.signatureExtraArena.get(s.extra).thisParameter)
}

func (s *Signature) ParamIds(c *Checker) []SymId {
	if s.paramsLen == 0 {
		return nil
	}
	return c.symIdPool.get(sliceRef{off: s.paramsOff, len: s.paramsLen})
}

func (s *Signature) paramCount() int {
	return int(s.paramsLen)
}

func (s *Signature) paramAt(c *Checker, i int) *ast.Symbol {
	return c.symOf(c.symIdPool.get(sliceRef{off: s.paramsOff, len: s.paramsLen})[i])
}

func (s *Signature) getParameters(c *Checker) []*ast.Symbol {
	if s.paramsLen == 0 {
		return nil
	}
	return c.symIdSliceToSyms(sliceRef{off: s.paramsOff, len: s.paramsLen})
}

func (s *Signature) Parameters() []*ast.Symbol {
	if s.paramsLen == 0 {
		return nil
	}
	return lookupCheckerSlot(s.checkerSlot).symIdSliceToSyms(sliceRef{off: s.paramsOff, len: s.paramsLen})
}

func (s *Signature) HasRestParameter() bool {
	return s.flags&SignatureFlagsHasRestParameter != 0
}

func (s *Signature) MinArgumentCount() int {
	return int(s.minArgumentCount)
}

// CompositeSignature (16 bytes, zero Go pointers = noscan)

type CompositeSignature struct {
	id          uint32
	signatures  sliceRef // into Checker.sigIdPool
	checkerSlot uint16
	isUnion     bool // True for union, false for intersection
}

func (cs *CompositeSignature) sigIds(c *Checker) []SignatureId {
	return c.sigIdPool.get(cs.signatures)
}

func (cs *CompositeSignature) getSignatures(c *Checker) []*Signature {
	return c.sigIdSliceToSigs(cs.signatures)
}

type TypePredicateKind int32

const (
	TypePredicateKindThis TypePredicateKind = iota
	TypePredicateKindIdentifier
	TypePredicateKindAssertsThis
	TypePredicateKindAssertsIdentifier
)

// TypePredicate (24 bytes, zero Go pointers = noscan)

type TypePredicate struct {
	id             uint32
	kind           TypePredicateKind
	parameterIndex int32
	parameterName  core.Atom
	t              TypeId
	checkerSlot    uint16
}

func NewTypePredicate(kind TypePredicateKind, parameterName string, parameterIndex int32, t *Type) *TypePredicate {
	var slot uint16
	if t != nil {
		slot = t.checkerSlot
	}
	return &TypePredicate{
		kind:           kind,
		parameterName:  core.InternAtom(parameterName),
		parameterIndex: parameterIndex,
		t:              typeIdOf(t),
		checkerSlot:    slot,
	}
}

func (typePredicate *TypePredicate) Type() *Type {
	if typePredicate.t == 0 {
		return nil
	}
	return lookupCheckerSlot(typePredicate.checkerSlot).typeOf(typePredicate.t)
}

func (typePredicate *TypePredicate) typeOf(c *Checker) *Type {
	return c.typeOf(typePredicate.t)
}

func (typePredicate *TypePredicate) Kind() TypePredicateKind {
	return typePredicate.kind
}

func (typePredicate *TypePredicate) ParameterIndex() int32 {
	return typePredicate.parameterIndex
}

func (typePredicate *TypePredicate) ParameterName() string {
	return typePredicate.parameterName.String()
}

// IndexInfo (32 bytes, zero Go pointers = noscan)

type IndexInfo struct {
	id          IndexInfoId
	keyType     TypeId
	valueType   TypeId
	declaration nodeIdx  // IndexSignatureDeclaration
	indexSymbol SymId    // Synthetic property symbol for this index signature
	components  sliceRef // into Checker.nodeIdxPool (ElementWithComputedPropertyName)
	checkerSlot uint16
	isReadonly  bool
}

func NewIndexInfo(keyType *Type, valueType *Type, isReadonly bool, declaration *ast.Node) *IndexInfo {
	var slot uint16
	if keyType != nil {
		slot = keyType.checkerSlot
	} else if valueType != nil {
		slot = valueType.checkerSlot
	}
	if slot != 0 {
		if c := lookupCheckerSlot(slot); c != nil {
			return c.newIndexInfo(keyType, valueType, isReadonly, declaration, nil)
		}
	}
	return &IndexInfo{
		keyType:     typeIdOf(keyType),
		valueType:   typeIdOf(valueType),
		isReadonly:  isReadonly,
		checkerSlot: slot,
	}
}

func (info *IndexInfo) KeyType() *Type {
	if info.keyType == 0 {
		return nil
	}
	return lookupCheckerSlot(info.checkerSlot).typeOf(info.keyType)
}

func (info *IndexInfo) ValueType() *Type {
	if info.valueType == 0 {
		return nil
	}
	return lookupCheckerSlot(info.checkerSlot).typeOf(info.valueType)
}

func (info *IndexInfo) getKeyType(c *Checker) *Type {
	return c.typeOf(info.keyType)
}

func (info *IndexInfo) getValueType(c *Checker) *Type {
	return c.typeOf(info.valueType)
}

func (info *IndexInfo) IsReadonly() bool {
	return info.isReadonly
}

func (info *IndexInfo) Declaration() *ast.Node {
	if info.declaration == 0 {
		return nil
	}
	return lookupCheckerSlot(info.checkerSlot).nodeOf(info.declaration)
}

func (info *IndexInfo) getDeclaration(c *Checker) *ast.Node {
	return c.nodeOf(info.declaration)
}

func (info *IndexInfo) getIndexSymbol(c *Checker) *ast.Symbol {
	return c.symOf(info.indexSymbol)
}

func (info *IndexInfo) setIndexSymbol(c *Checker, sym *ast.Symbol) {
	info.indexSymbol = c.symToId(sym)
}

func (info *IndexInfo) getComponents(c *Checker) []*ast.Node {
	return c.nodeIdxSliceToNodes(info.components)
}

/**
 * Ternary values are defined such that
 * x & y picks the lesser in the order False < Unknown < Maybe < True, and
 * x | y picks the greater in the order False < Unknown < Maybe < True.
 * Generally, Ternary.Maybe is used as the result of a relation that depends on itself, and
 * Ternary.Unknown is used as the result of a variance check that depends on itself. We make
 * a distinction because we don't want to cache circular variance check results.
 */
type Ternary int8

const (
	TernaryFalse   Ternary = 0
	TernaryUnknown Ternary = 1
	TernaryMaybe   Ternary = 3
	TernaryTrue    Ternary = -1
)

type TypeComparer func(s *Type, t *Type, reportErrors bool) Ternary

type LanguageFeatureMinimumTargetMap struct {
	Exponentiation                    core.ScriptTarget
	AsyncFunctions                    core.ScriptTarget
	ForAwaitOf                        core.ScriptTarget
	AsyncGenerators                   core.ScriptTarget
	AsyncIteration                    core.ScriptTarget
	ObjectSpreadRest                  core.ScriptTarget
	RegularExpressionFlagsDotAll      core.ScriptTarget
	BindinglessCatch                  core.ScriptTarget
	BigInt                            core.ScriptTarget
	NullishCoalesce                   core.ScriptTarget
	OptionalChaining                  core.ScriptTarget
	LogicalAssignment                 core.ScriptTarget
	TopLevelAwait                     core.ScriptTarget
	ClassFields                       core.ScriptTarget
	PrivateNamesAndClassStaticBlocks  core.ScriptTarget
	RegularExpressionFlagsHasIndices  core.ScriptTarget
	ShebangComments                   core.ScriptTarget
	UsingAndAwaitUsing                core.ScriptTarget
	ClassAndClassElementDecorators    core.ScriptTarget
	RegularExpressionFlagsUnicodeSets core.ScriptTarget
}

var LanguageFeatureMinimumTarget = LanguageFeatureMinimumTargetMap{
	Exponentiation:                    core.ScriptTargetES2016,
	AsyncFunctions:                    core.ScriptTargetES2017,
	ForAwaitOf:                        core.ScriptTargetES2018,
	AsyncGenerators:                   core.ScriptTargetES2018,
	AsyncIteration:                    core.ScriptTargetES2018,
	ObjectSpreadRest:                  core.ScriptTargetES2018,
	RegularExpressionFlagsDotAll:      core.ScriptTargetES2018,
	BindinglessCatch:                  core.ScriptTargetES2019,
	BigInt:                            core.ScriptTargetES2020,
	NullishCoalesce:                   core.ScriptTargetES2020,
	OptionalChaining:                  core.ScriptTargetES2020,
	LogicalAssignment:                 core.ScriptTargetES2021,
	TopLevelAwait:                     core.ScriptTargetES2022,
	ClassFields:                       core.ScriptTargetES2022,
	PrivateNamesAndClassStaticBlocks:  core.ScriptTargetES2022,
	RegularExpressionFlagsHasIndices:  core.ScriptTargetES2022,
	ShebangComments:                   core.ScriptTargetESNext,
	UsingAndAwaitUsing:                core.ScriptTargetESNext,
	ClassAndClassElementDecorators:    core.ScriptTargetESNext,
	RegularExpressionFlagsUnicodeSets: core.ScriptTargetESNext,
}

// Aliases for types
type StringLiteralType = Type

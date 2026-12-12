// Code generated from tools/scripts/tsc/parser/*.tsg by tools/scripts/tsc/generate-ts-parser.ts; DO NOT EDIT.

import {
    type ASTNode, type Diagnostic, type NodeList, type TextRange,
    Diagnostic as Diag, ModifierFlags, ModuleKind, NodeFlags, ParseFlags,
    ParserRuntime, Precedence, PropertyLikeParse, TokenFlags, Tristate,
    append, lastOrNil, len, makeList, newDiagnostic, some, textRange,
} from "./runtime.ts";
const Diagnostic = Diag;

export const SyntaxKind = {
    Unknown: 0,
    EndOfFile: 1,
    Identifier: 2,
    PrivateIdentifier: 3,
    NumericLiteral: 4,
    BigIntLiteral: 5,
    StringLiteral: 6,
    RegularExpressionLiteral: 7,
    NoSubstitutionTemplateLiteral: 8,
    TemplateHead: 9,
    TemplateMiddle: 10,
    TemplateTail: 11,
    JsxText: 12,
    JsxTextAllWhiteSpaces: 13,
    OpenBraceToken: 14,
    CloseBraceToken: 15,
    OpenParenToken: 16,
    CloseParenToken: 17,
    OpenBracketToken: 18,
    CloseBracketToken: 19,
    DotToken: 20,
    DotDotDotToken: 21,
    SemicolonToken: 22,
    CommaToken: 23,
    QuestionDotToken: 24,
    LessThanToken: 25,
    LessThanSlashToken: 26,
    GreaterThanToken: 27,
    LessThanEqualsToken: 28,
    GreaterThanEqualsToken: 29,
    EqualsEqualsToken: 30,
    ExclamationEqualsToken: 31,
    EqualsEqualsEqualsToken: 32,
    ExclamationEqualsEqualsToken: 33,
    EqualsGreaterThanToken: 34,
    PlusToken: 35,
    MinusToken: 36,
    AsteriskToken: 37,
    AsteriskAsteriskToken: 38,
    SlashToken: 39,
    PercentToken: 40,
    PlusPlusToken: 41,
    MinusMinusToken: 42,
    LessThanLessThanToken: 43,
    GreaterThanGreaterThanToken: 44,
    GreaterThanGreaterThanGreaterThanToken: 45,
    AmpersandToken: 46,
    BarToken: 47,
    CaretToken: 48,
    ExclamationToken: 49,
    TildeToken: 50,
    AmpersandAmpersandToken: 51,
    BarBarToken: 52,
    QuestionToken: 53,
    ColonToken: 54,
    AtToken: 55,
    QuestionQuestionToken: 56,
    EqualsToken: 57,
    PlusEqualsToken: 58,
    MinusEqualsToken: 59,
    AsteriskEqualsToken: 60,
    AsteriskAsteriskEqualsToken: 61,
    SlashEqualsToken: 62,
    PercentEqualsToken: 63,
    LessThanLessThanEqualsToken: 64,
    GreaterThanGreaterThanEqualsToken: 65,
    GreaterThanGreaterThanGreaterThanEqualsToken: 66,
    AmpersandEqualsToken: 67,
    BarEqualsToken: 68,
    BarBarEqualsToken: 69,
    AmpersandAmpersandEqualsToken: 70,
    QuestionQuestionEqualsToken: 71,
    CaretEqualsToken: 72,
    HashToken: 73,
    BacktickToken: 74,
    WhitespaceTrivia: 75,
    NewLineTrivia: 76,
    ArrayType: 77,
    Block: 78,
    EmptyStatement: 79,
    IfStatement: 80,
    DoStatement: 81,
    WhileStatement: 82,
    BreakStatement: 83,
    ContinueStatement: 84,
    ReturnStatement: 85,
    WithStatement: 86,
    CaseClause: 87,
    DefaultClause: 88,
    CaseBlock: 89,
    SwitchStatement: 90,
    ThrowStatement: 91,
    TryStatement: 92,
    CatchClause: 93,
    DebuggerStatement: 94,
    LabeledStatement: 95,
    ExpressionStatement: 96,
    ForOfStatement: 97,
    ForInStatement: 98,
    ForStatement: 99,
    VariableDeclarationList: 100,
    VariableDeclaration: 101,
    MissingDeclaration: 102,
    VariableStatement: 103,
    ArrayBindingPattern: 104,
    BindingElement: 105,
    ObjectBindingPattern: 106,
    InterfaceDeclaration: 107,
    TypeAliasDeclaration: 108,
    EnumMember: 109,
    EnumDeclaration: 110,
    ModuleBlock: 111,
    NamespaceImport: 112,
    NamedImports: 113,
    NamespaceExport: 114,
    NamedExports: 115,
    ClassStaticBlockDeclaration: 116,
    Decorator: 117,
    ClassDeclaration: 118,
    ClassExpression: 119,
    HeritageClause: 120,
    QualifiedName: 121,
    TypeReference: 122,
    ExpressionWithTypeArguments: 123,
    Constructor: 124,
    MethodDeclaration: 125,
    PropertyDeclaration: 126,
    ModuleDeclaration: 127,
    ImportEqualsDeclaration: 128,
    ExternalModuleReference: 129,
    ImportClause: 130,
    ImportSpecifier: 131,
    ExportAssignment: 132,
    NamespaceExportDeclaration: 133,
    ExportDeclaration: 134,
    ExportSpecifier: 135,
    FunctionDeclaration: 136,
    SemicolonClassElement: 137,
    GetAccessor: 138,
    SetAccessor: 139,
    ImportDeclaration: 140,
    ConditionalType: 141,
    TypeOperator: 142,
    InferType: 143,
    TypeParameter: 144,
    JSDocNonNullableType: 145,
    JSDocNullableType: 146,
    IndexedAccessType: 147,
    ThisType: 148,
    TypePredicate: 149,
    JSDocAllType: 150,
    TypeQuery: 151,
    MappedType: 152,
    CallSignature: 153,
    ConstructSignature: 154,
    IndexSignature: 155,
    TypeLiteral: 156,
    TupleType: 157,
    NamedTupleMember: 158,
    ParenthesizedType: 159,
    TemplateLiteralType: 160,
    TemplateLiteralTypeSpan: 161,
    JSDocVariadicType: 162,
    JSDocOptionalType: 163,
    PrefixUnaryExpression: 164,
    LiteralType: 165,
    ImportAttribute: 166,
    Parameter: 167,
    ComputedPropertyName: 168,
    MethodSignature: 169,
    PropertySignature: 170,
    ConstructorType: 171,
    FunctionType: 172,
    UnionType: 173,
    IntersectionType: 174,
    ImportType: 175,
    ImportAttributes: 176,
    RestType: 177,
    OptionalType: 178,
    YieldExpression: 179,
    PostfixUnaryExpression: 180,
    DeleteExpression: 181,
    TypeOfExpression: 182,
    VoidExpression: 183,
    AwaitExpression: 184,
    TypeAssertionExpression: 185,
    ParenthesizedExpression: 186,
    ArrayLiteralExpression: 187,
    ObjectLiteralExpression: 188,
    JsxAttributes: 189,
    JsxAttribute: 190,
    JsxSpreadAttribute: 191,
    JsxNamespacedName: 192,
    JsxClosingFragment: 193,
    ArrowFunction: 194,
    ConditionalExpression: 195,
    JsxExpression: 196,
    JsxClosingElement: 197,
    JsxOpeningFragment: 198,
    JsxOpeningElement: 199,
    JsxSelfClosingElement: 200,
    PropertyAccessExpression: 201,
    MetaProperty: 202,
    NonNullExpression: 203,
    ElementAccessExpression: 204,
    CallExpression: 205,
    OmittedExpression: 206,
    SpreadElement: 207,
    TaggedTemplateExpression: 208,
    TemplateExpression: 209,
    TemplateSpan: 210,
    SpreadAssignment: 211,
    ShorthandPropertyAssignment: 212,
    PropertyAssignment: 213,
    FunctionExpression: 214,
    NewExpression: 215,
    BinaryExpression: 216,
    SatisfiesExpression: 217,
    AsExpression: 218,
    JsxElement: 219,
    JsxFragment: 220,
    ConflictMarkerTrivia: 221,
    JSDocTypeExpression: 222,
    JSDocNameReference: 223,
    JSDocUnknownTag: 224,
    JSDocPropertyTag: 225,
    JSDocParameterTag: 226,
    JSDocTemplateTag: 227,
    JSDocTypeLiteral: 228,
    JSDocReturnTag: 229,
    JSDocTypeTag: 230,
    JSDocImplementsTag: 231,
    JSDocAugmentsTag: 232,
    JSDocSatisfiesTag: 233,
    JSDocThrowsTag: 234,
    JSDocImportTag: 235,
    JSDocThisTag: 236,
    JSDocSignature: 237,
    JSDocPublicTag: 238,
    JSDocPrivateTag: 239,
    JSDocProtectedTag: 240,
    JSDocReadonlyTag: 241,
    JSDocOverrideTag: 242,
    JSDocDeprecatedTag: 243,
    BreakKeyword: 244,
    CaseKeyword: 245,
    CatchKeyword: 246,
    ContinueKeyword: 247,
    DebuggerKeyword: 248,
    DefaultKeyword: 249,
    DoKeyword: 250,
    ElseKeyword: 251,
    ExportKeyword: 252,
    FinallyKeyword: 253,
    ForKeyword: 254,
    IfKeyword: 255,
    ImportKeyword: 256,
    ReturnKeyword: 257,
    SwitchKeyword: 258,
    ThrowKeyword: 259,
    TryKeyword: 260,
    WhileKeyword: 261,
    WithKeyword: 262,
    ClassKeyword: 263,
    ConstKeyword: 264,
    EnumKeyword: 265,
    FunctionKeyword: 266,
    VarKeyword: 267,
    DeleteKeyword: 268,
    InKeyword: 269,
    InstanceOfKeyword: 270,
    NewKeyword: 271,
    TypeOfKeyword: 272,
    VoidKeyword: 273,
    TrueKeyword: 274,
    FalseKeyword: 275,
    NullKeyword: 276,
    ThisKeyword: 277,
    SuperKeyword: 278,
    ExtendsKeyword: 279,
    LastReservedWord: 279,
    YieldKeyword: 280,
    AwaitKeyword: 281,
    FromKeyword: 282,
    AsKeyword: 283,
    SatisfiesKeyword: 284,
    AssertsKeyword: 285,
    AssertKeyword: 286,
    InterfaceKeyword: 287,
    LetKeyword: 288,
    ModuleKeyword: 289,
    NamespaceKeyword: 290,
    TypeKeyword: 291,
    UsingKeyword: 292,
    AbstractKeyword: 293,
    AccessorKeyword: 294,
    AsyncKeyword: 295,
    DeclareKeyword: 296,
    OverrideKeyword: 297,
    PrivateKeyword: 298,
    ProtectedKeyword: 299,
    PublicKeyword: 300,
    ReadonlyKeyword: 301,
    StaticKeyword: 302,
    OutKeyword: 303,
    OfKeyword: 304,
    KeyOfKeyword: 305,
    InferKeyword: 306,
    IsKeyword: 307,
    UniqueKeyword: 308,
    AnyKeyword: 309,
    BigIntKeyword: 310,
    BooleanKeyword: 311,
    IntrinsicKeyword: 312,
    NeverKeyword: 313,
    NumberKeyword: 314,
    ObjectKeyword: 315,
    StringKeyword: 316,
    SymbolKeyword: 317,
    UndefinedKeyword: 318,
    UnknownKeyword: 319,
    ImplementsKeyword: 320,
    GetKeyword: 321,
    SetKeyword: 322,
    ConstructorKeyword: 323,
    GlobalKeyword: 324,
    DeferKeyword: 325,
    SourceKeyword: 326,
    RequireKeyword: 327,
    PackageKeyword: 328,
} as const;

const binaryOperatorPrecedence: number[] = new Array(329).fill(Precedence.Invalid);
binaryOperatorPrecedence[SyntaxKind.QuestionQuestionToken] = Precedence.Coalesce;
binaryOperatorPrecedence[SyntaxKind.BarBarToken] = Precedence.LogicalOR;
binaryOperatorPrecedence[SyntaxKind.AmpersandAmpersandToken] = Precedence.LogicalAND;
binaryOperatorPrecedence[SyntaxKind.BarToken] = Precedence.BitwiseOR;
binaryOperatorPrecedence[SyntaxKind.CaretToken] = Precedence.BitwiseXOR;
binaryOperatorPrecedence[SyntaxKind.AmpersandToken] = Precedence.BitwiseAND;
binaryOperatorPrecedence[SyntaxKind.EqualsEqualsToken] = Precedence.Equality;
binaryOperatorPrecedence[SyntaxKind.ExclamationEqualsToken] = Precedence.Equality;
binaryOperatorPrecedence[SyntaxKind.EqualsEqualsEqualsToken] = Precedence.Equality;
binaryOperatorPrecedence[SyntaxKind.ExclamationEqualsEqualsToken] = Precedence.Equality;
binaryOperatorPrecedence[SyntaxKind.LessThanToken] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.GreaterThanToken] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.LessThanEqualsToken] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.GreaterThanEqualsToken] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.InstanceOfKeyword] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.InKeyword] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.AsKeyword] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.SatisfiesKeyword] = Precedence.Relational;
binaryOperatorPrecedence[SyntaxKind.LessThanLessThanToken] = Precedence.Shift;
binaryOperatorPrecedence[SyntaxKind.GreaterThanGreaterThanToken] = Precedence.Shift;
binaryOperatorPrecedence[SyntaxKind.GreaterThanGreaterThanGreaterThanToken] = Precedence.Shift;
binaryOperatorPrecedence[SyntaxKind.PlusToken] = Precedence.Additive;
binaryOperatorPrecedence[SyntaxKind.MinusToken] = Precedence.Additive;
binaryOperatorPrecedence[SyntaxKind.AsteriskToken] = Precedence.Multiplicative;
binaryOperatorPrecedence[SyntaxKind.SlashToken] = Precedence.Multiplicative;
binaryOperatorPrecedence[SyntaxKind.PercentToken] = Precedence.Multiplicative;
binaryOperatorPrecedence[SyntaxKind.AsteriskAsteriskToken] = Precedence.Exponentiation;
function shouldConsumeBinaryOperator(op: number, newPrecedence: number, currentPrecedence: number): boolean {
    return (op === SyntaxKind.AsteriskAsteriskToken) ? newPrecedence >= currentPrecedence : newPrecedence > currentPrecedence;
}
function isAsyncModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.AsyncKeyword; }
function isDeclareModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.DeclareKeyword; }
function isExportModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.ExportKeyword; }
const min = Math.min;
function nodeIsMissing(node: any): boolean {
    return !node || (node.Pos() === node.End() && node.Kind !== SyntaxKind.EndOfFile);
}
function typeHasArrowFunctionBlockingParseError(node: any): boolean {
    if (!node) return false;
    if (node.Kind === SyntaxKind.TypeReference) { return nodeIsMissing(node.args?.[0]); }
    if (node.Kind === SyntaxKind.FunctionType) { return Boolean(node.args?.[1]?.isMissing) || typeHasArrowFunctionBlockingParseError(node.args?.[2]); }
    if (node.Kind === SyntaxKind.ConstructorType) { return Boolean(node.args?.[2]?.isMissing) || typeHasArrowFunctionBlockingParseError(node.args?.[3]); }
    if (node.Kind === SyntaxKind.ParenthesizedType) { return typeHasArrowFunctionBlockingParseError(node.args?.[0]); }
    return false;
}

const FACTORY_TO_KIND: Record<string, string> = {
    ArrayTypeNode: "ArrayType",
    CallSignatureDeclaration: "CallSignature",
    ConditionalTypeNode: "ConditionalType",
    ConstructorDeclaration: "Constructor",
    ConstructorTypeNode: "ConstructorType",
    ConstructSignatureDeclaration: "ConstructSignature",
    FunctionTypeNode: "FunctionType",
    GetAccessorDeclaration: "GetAccessor",
    ImportTypeNode: "ImportType",
    IndexedAccessTypeNode: "IndexedAccessType",
    IndexSignatureDeclaration: "IndexSignature",
    InferTypeNode: "InferType",
    IntersectionTypeNode: "IntersectionType",
    LiteralTypeNode: "LiteralType",
    MappedTypeNode: "MappedType",
    MethodSignatureDeclaration: "MethodSignature",
    OptionalTypeNode: "OptionalType",
    ParameterDeclaration: "Parameter",
    ParenthesizedTypeNode: "ParenthesizedType",
    PropertySignatureDeclaration: "PropertySignature",
    RestTypeNode: "RestType",
    SetAccessorDeclaration: "SetAccessor",
    TemplateLiteralTypeNode: "TemplateLiteralType",
    ThisTypeNode: "ThisType",
    TupleTypeNode: "TupleType",
    TypeAssertion: "TypeAssertionExpression",
    TypeLiteralNode: "TypeLiteral",
    TypeOperatorNode: "TypeOperator",
    TypeParameterDeclaration: "TypeParameter",
    TypePredicateNode: "TypePredicate",
    TypeQueryNode: "TypeQuery",
    TypeReferenceNode: "TypeReference",
    UnionTypeNode: "UnionType",
};
const DYNAMIC_KIND_FACTORIES = new Set<string>(["BindingPattern", "ForInOrOfStatement", "JSDocParameterOrPropertyTag", "KeywordExpression", "KeywordTypeNode", "Modifier", "Token"]);

const NAME_BY_KIND: Record<number, string> = {};
for (const [name, id] of Object.entries(SyntaxKind)) NAME_BY_KIND[id] = name;
const KIND_TO_TEXT: Record<number, string> = {
    [SyntaxKind.BreakKeyword]: "break",
    [SyntaxKind.CaseKeyword]: "case",
    [SyntaxKind.CatchKeyword]: "catch",
    [SyntaxKind.ContinueKeyword]: "continue",
    [SyntaxKind.DebuggerKeyword]: "debugger",
    [SyntaxKind.DefaultKeyword]: "default",
    [SyntaxKind.DoKeyword]: "do",
    [SyntaxKind.ElseKeyword]: "else",
    [SyntaxKind.ExportKeyword]: "export",
    [SyntaxKind.FinallyKeyword]: "finally",
    [SyntaxKind.ForKeyword]: "for",
    [SyntaxKind.IfKeyword]: "if",
    [SyntaxKind.ImportKeyword]: "import",
    [SyntaxKind.ReturnKeyword]: "return",
    [SyntaxKind.SwitchKeyword]: "switch",
    [SyntaxKind.ThrowKeyword]: "throw",
    [SyntaxKind.TryKeyword]: "try",
    [SyntaxKind.WhileKeyword]: "while",
    [SyntaxKind.WithKeyword]: "with",
    [SyntaxKind.YieldKeyword]: "yield",
    [SyntaxKind.AwaitKeyword]: "await",
    [SyntaxKind.FromKeyword]: "from",
    [SyntaxKind.AsKeyword]: "as",
    [SyntaxKind.SatisfiesKeyword]: "satisfies",
    [SyntaxKind.AssertsKeyword]: "asserts",
    [SyntaxKind.AssertKeyword]: "assert",
    [SyntaxKind.ClassKeyword]: "class",
    [SyntaxKind.ConstKeyword]: "const",
    [SyntaxKind.EnumKeyword]: "enum",
    [SyntaxKind.FunctionKeyword]: "function",
    [SyntaxKind.InterfaceKeyword]: "interface",
    [SyntaxKind.LetKeyword]: "let",
    [SyntaxKind.ModuleKeyword]: "module",
    [SyntaxKind.NamespaceKeyword]: "namespace",
    [SyntaxKind.TypeKeyword]: "type",
    [SyntaxKind.UsingKeyword]: "using",
    [SyntaxKind.VarKeyword]: "var",
    [SyntaxKind.AbstractKeyword]: "abstract",
    [SyntaxKind.AccessorKeyword]: "accessor",
    [SyntaxKind.AsyncKeyword]: "async",
    [SyntaxKind.DeclareKeyword]: "declare",
    [SyntaxKind.OverrideKeyword]: "override",
    [SyntaxKind.PrivateKeyword]: "private",
    [SyntaxKind.ProtectedKeyword]: "protected",
    [SyntaxKind.PublicKeyword]: "public",
    [SyntaxKind.ReadonlyKeyword]: "readonly",
    [SyntaxKind.StaticKeyword]: "static",
    [SyntaxKind.OutKeyword]: "out",
    [SyntaxKind.DeleteKeyword]: "delete",
    [SyntaxKind.InKeyword]: "in",
    [SyntaxKind.InstanceOfKeyword]: "instanceof",
    [SyntaxKind.NewKeyword]: "new",
    [SyntaxKind.OfKeyword]: "of",
    [SyntaxKind.TypeOfKeyword]: "typeof",
    [SyntaxKind.VoidKeyword]: "void",
    [SyntaxKind.KeyOfKeyword]: "keyof",
    [SyntaxKind.InferKeyword]: "infer",
    [SyntaxKind.IsKeyword]: "is",
    [SyntaxKind.UniqueKeyword]: "unique",
    [SyntaxKind.AnyKeyword]: "any",
    [SyntaxKind.BigIntKeyword]: "bigint",
    [SyntaxKind.BooleanKeyword]: "boolean",
    [SyntaxKind.IntrinsicKeyword]: "intrinsic",
    [SyntaxKind.NeverKeyword]: "never",
    [SyntaxKind.NumberKeyword]: "number",
    [SyntaxKind.ObjectKeyword]: "object",
    [SyntaxKind.StringKeyword]: "string",
    [SyntaxKind.SymbolKeyword]: "symbol",
    [SyntaxKind.UndefinedKeyword]: "undefined",
    [SyntaxKind.UnknownKeyword]: "unknown",
    [SyntaxKind.TrueKeyword]: "true",
    [SyntaxKind.FalseKeyword]: "false",
    [SyntaxKind.NullKeyword]: "null",
    [SyntaxKind.ThisKeyword]: "this",
    [SyntaxKind.SuperKeyword]: "super",
    [SyntaxKind.ExtendsKeyword]: "extends",
    [SyntaxKind.ImplementsKeyword]: "implements",
    [SyntaxKind.GetKeyword]: "get",
    [SyntaxKind.SetKeyword]: "set",
    [SyntaxKind.ConstructorKeyword]: "constructor",
    [SyntaxKind.GlobalKeyword]: "global",
    [SyntaxKind.DeferKeyword]: "defer",
    [SyntaxKind.SourceKeyword]: "source",
    [SyntaxKind.RequireKeyword]: "require",
    [SyntaxKind.PackageKeyword]: "package",
    [SyntaxKind.OpenBraceToken]: "{",
    [SyntaxKind.CloseBraceToken]: "}",
    [SyntaxKind.OpenParenToken]: "(",
    [SyntaxKind.CloseParenToken]: ")",
    [SyntaxKind.OpenBracketToken]: "[",
    [SyntaxKind.CloseBracketToken]: "]",
    [SyntaxKind.DotToken]: ".",
    [SyntaxKind.DotDotDotToken]: "...",
    [SyntaxKind.SemicolonToken]: ";",
    [SyntaxKind.CommaToken]: ",",
    [SyntaxKind.QuestionDotToken]: "?.",
    [SyntaxKind.LessThanToken]: "<",
    [SyntaxKind.LessThanSlashToken]: "</",
    [SyntaxKind.GreaterThanToken]: ">",
    [SyntaxKind.LessThanEqualsToken]: "<=",
    [SyntaxKind.GreaterThanEqualsToken]: ">=",
    [SyntaxKind.EqualsEqualsToken]: "==",
    [SyntaxKind.ExclamationEqualsToken]: "!=",
    [SyntaxKind.EqualsEqualsEqualsToken]: "===",
    [SyntaxKind.ExclamationEqualsEqualsToken]: "!==",
    [SyntaxKind.EqualsGreaterThanToken]: "=>",
    [SyntaxKind.PlusToken]: "+",
    [SyntaxKind.MinusToken]: "-",
    [SyntaxKind.AsteriskToken]: "*",
    [SyntaxKind.AsteriskAsteriskToken]: "**",
    [SyntaxKind.SlashToken]: "/",
    [SyntaxKind.PercentToken]: "%",
    [SyntaxKind.PlusPlusToken]: "++",
    [SyntaxKind.MinusMinusToken]: "--",
    [SyntaxKind.LessThanLessThanToken]: "<<",
    [SyntaxKind.GreaterThanGreaterThanToken]: ">>",
    [SyntaxKind.GreaterThanGreaterThanGreaterThanToken]: ">>>",
    [SyntaxKind.AmpersandToken]: "&",
    [SyntaxKind.BarToken]: "|",
    [SyntaxKind.CaretToken]: "^",
    [SyntaxKind.ExclamationToken]: "!",
    [SyntaxKind.TildeToken]: "~",
    [SyntaxKind.AmpersandAmpersandToken]: "&&",
    [SyntaxKind.BarBarToken]: "||",
    [SyntaxKind.QuestionToken]: "?",
    [SyntaxKind.ColonToken]: ":",
    [SyntaxKind.AtToken]: "@",
    [SyntaxKind.QuestionQuestionToken]: "??",
    [SyntaxKind.EqualsToken]: "=",
    [SyntaxKind.PlusEqualsToken]: "+=",
    [SyntaxKind.MinusEqualsToken]: "-=",
    [SyntaxKind.AsteriskEqualsToken]: "*=",
    [SyntaxKind.AsteriskAsteriskEqualsToken]: "**=",
    [SyntaxKind.SlashEqualsToken]: "/=",
    [SyntaxKind.PercentEqualsToken]: "%=",
    [SyntaxKind.LessThanLessThanEqualsToken]: "<<=",
    [SyntaxKind.GreaterThanGreaterThanEqualsToken]: ">>=",
    [SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken]: ">>>=",
    [SyntaxKind.AmpersandEqualsToken]: "&=",
    [SyntaxKind.BarEqualsToken]: "|=",
    [SyntaxKind.BarBarEqualsToken]: "||=",
    [SyntaxKind.AmpersandAmpersandEqualsToken]: "&&=",
    [SyntaxKind.QuestionQuestionEqualsToken]: "??=",
    [SyntaxKind.CaretEqualsToken]: "^=",
    [SyntaxKind.HashToken]: "#",
    [SyntaxKind.BacktickToken]: "`",
};

export const ParsingContext = {
    SourceElements: 0,
    BlockStatements: 1,
    SwitchClauses: 2,
    SwitchClauseStatements: 3,
    TypeMembers: 4,
    ClassMembers: 5,
    EnumMembers: 6,
    HeritageClauseElement: 7,
    VariableDeclarations: 8,
    ObjectBindingElements: 9,
    ArrayBindingElements: 10,
    ArgumentExpressions: 11,
    ObjectLiteralMembers: 12,
    JsxAttributes: 13,
    JsxChildren: 14,
    ArrayLiteralMembers: 15,
    Parameters: 16,
    JSDocParameters: 17,
    RestProperties: 18,
    TypeParameters: 19,
    TypeArguments: 20,
    TupleElementTypes: 21,
    HeritageClauses: 22,
    ImportOrExportSpecifiers: 23,
    ImportAttributes: 24,
    JSDocComment: 25,
} as const;

export class GeneratedParser extends ParserRuntime {
    constructor() {
        super();
        this.kindByName = SyntaxKind as Record<string, number>;
        this.nameByKind = NAME_BY_KIND;
        this.factoryToKind = FACTORY_TO_KIND;
        this.dynamicKindFactories = DYNAMIC_KIND_FACTORIES;
    }

    override tokenToString(kind: number): string {
        return KIND_TO_TEXT[kind] ?? NAME_BY_KIND[kind] ?? String(kind);
    }

    override getBinaryOperatorPrecedence(kind: number): number {
        return binaryOperatorPrecedence[kind] ?? Precedence.Invalid;
    }

    override isAssignmentOperator(kind: number): boolean {
        switch (kind) {
            case SyntaxKind.EqualsToken:
            case SyntaxKind.PlusEqualsToken:
            case SyntaxKind.MinusEqualsToken:
            case SyntaxKind.AsteriskAsteriskEqualsToken:
            case SyntaxKind.AsteriskEqualsToken:
            case SyntaxKind.SlashEqualsToken:
            case SyntaxKind.PercentEqualsToken:
            case SyntaxKind.LessThanLessThanEqualsToken:
            case SyntaxKind.GreaterThanGreaterThanEqualsToken:
            case SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken:
            case SyntaxKind.AmpersandEqualsToken:
            case SyntaxKind.BarEqualsToken:
            case SyntaxKind.CaretEqualsToken:
            case SyntaxKind.BarBarEqualsToken:
            case SyntaxKind.AmpersandAmpersandEqualsToken:
            case SyntaxKind.QuestionQuestionEqualsToken:
                return true;
            default: return false;
        }
    }

    override isModifierKind(kind: number): boolean {
        switch (kind) {
            case SyntaxKind.AbstractKeyword:
            case SyntaxKind.AccessorKeyword:
            case SyntaxKind.AsyncKeyword:
            case SyntaxKind.ConstKeyword:
            case SyntaxKind.DeclareKeyword:
            case SyntaxKind.DefaultKeyword:
            case SyntaxKind.ExportKeyword:
            case SyntaxKind.InKeyword:
            case SyntaxKind.OutKeyword:
            case SyntaxKind.OverrideKeyword:
            case SyntaxKind.PrivateKeyword:
            case SyntaxKind.ProtectedKeyword:
            case SyntaxKind.PublicKeyword:
            case SyntaxKind.ReadonlyKeyword:
            case SyntaxKind.StaticKeyword:
                return true;
            default: return false;
        }
    }

    override lookupKeyword(word: string): number {
        switch (word) {
            case "break": return SyntaxKind.BreakKeyword;
            case "case": return SyntaxKind.CaseKeyword;
            case "catch": return SyntaxKind.CatchKeyword;
            case "continue": return SyntaxKind.ContinueKeyword;
            case "debugger": return SyntaxKind.DebuggerKeyword;
            case "default": return SyntaxKind.DefaultKeyword;
            case "do": return SyntaxKind.DoKeyword;
            case "else": return SyntaxKind.ElseKeyword;
            case "export": return SyntaxKind.ExportKeyword;
            case "finally": return SyntaxKind.FinallyKeyword;
            case "for": return SyntaxKind.ForKeyword;
            case "if": return SyntaxKind.IfKeyword;
            case "import": return SyntaxKind.ImportKeyword;
            case "return": return SyntaxKind.ReturnKeyword;
            case "switch": return SyntaxKind.SwitchKeyword;
            case "throw": return SyntaxKind.ThrowKeyword;
            case "try": return SyntaxKind.TryKeyword;
            case "while": return SyntaxKind.WhileKeyword;
            case "with": return SyntaxKind.WithKeyword;
            case "yield": return SyntaxKind.YieldKeyword;
            case "await": return SyntaxKind.AwaitKeyword;
            case "from": return SyntaxKind.FromKeyword;
            case "as": return SyntaxKind.AsKeyword;
            case "satisfies": return SyntaxKind.SatisfiesKeyword;
            case "asserts": return SyntaxKind.AssertsKeyword;
            case "assert": return SyntaxKind.AssertKeyword;
            case "class": return SyntaxKind.ClassKeyword;
            case "const": return SyntaxKind.ConstKeyword;
            case "enum": return SyntaxKind.EnumKeyword;
            case "function": return SyntaxKind.FunctionKeyword;
            case "interface": return SyntaxKind.InterfaceKeyword;
            case "let": return SyntaxKind.LetKeyword;
            case "module": return SyntaxKind.ModuleKeyword;
            case "namespace": return SyntaxKind.NamespaceKeyword;
            case "type": return SyntaxKind.TypeKeyword;
            case "using": return SyntaxKind.UsingKeyword;
            case "var": return SyntaxKind.VarKeyword;
            case "abstract": return SyntaxKind.AbstractKeyword;
            case "accessor": return SyntaxKind.AccessorKeyword;
            case "async": return SyntaxKind.AsyncKeyword;
            case "declare": return SyntaxKind.DeclareKeyword;
            case "override": return SyntaxKind.OverrideKeyword;
            case "private": return SyntaxKind.PrivateKeyword;
            case "protected": return SyntaxKind.ProtectedKeyword;
            case "public": return SyntaxKind.PublicKeyword;
            case "readonly": return SyntaxKind.ReadonlyKeyword;
            case "static": return SyntaxKind.StaticKeyword;
            case "out": return SyntaxKind.OutKeyword;
            case "delete": return SyntaxKind.DeleteKeyword;
            case "in": return SyntaxKind.InKeyword;
            case "instanceof": return SyntaxKind.InstanceOfKeyword;
            case "new": return SyntaxKind.NewKeyword;
            case "of": return SyntaxKind.OfKeyword;
            case "typeof": return SyntaxKind.TypeOfKeyword;
            case "void": return SyntaxKind.VoidKeyword;
            case "keyof": return SyntaxKind.KeyOfKeyword;
            case "infer": return SyntaxKind.InferKeyword;
            case "is": return SyntaxKind.IsKeyword;
            case "unique": return SyntaxKind.UniqueKeyword;
            case "any": return SyntaxKind.AnyKeyword;
            case "bigint": return SyntaxKind.BigIntKeyword;
            case "boolean": return SyntaxKind.BooleanKeyword;
            case "intrinsic": return SyntaxKind.IntrinsicKeyword;
            case "never": return SyntaxKind.NeverKeyword;
            case "number": return SyntaxKind.NumberKeyword;
            case "object": return SyntaxKind.ObjectKeyword;
            case "string": return SyntaxKind.StringKeyword;
            case "symbol": return SyntaxKind.SymbolKeyword;
            case "undefined": return SyntaxKind.UndefinedKeyword;
            case "unknown": return SyntaxKind.UnknownKeyword;
            case "true": return SyntaxKind.TrueKeyword;
            case "false": return SyntaxKind.FalseKeyword;
            case "null": return SyntaxKind.NullKeyword;
            case "this": return SyntaxKind.ThisKeyword;
            case "super": return SyntaxKind.SuperKeyword;
            case "extends": return SyntaxKind.ExtendsKeyword;
            case "implements": return SyntaxKind.ImplementsKeyword;
            case "get": return SyntaxKind.GetKeyword;
            case "set": return SyntaxKind.SetKeyword;
            case "constructor": return SyntaxKind.ConstructorKeyword;
            case "global": return SyntaxKind.GlobalKeyword;
            case "defer": return SyntaxKind.DeferKeyword;
            case "source": return SyntaxKind.SourceKeyword;
            case "require": return SyntaxKind.RequireKeyword;
            case "package": return SyntaxKind.PackageKeyword;
            default: return SyntaxKind.Identifier;
        }
    }

    override isKeyword(kind: number): boolean {
        switch (kind) {
            case SyntaxKind.BreakKeyword:
            case SyntaxKind.CaseKeyword:
            case SyntaxKind.CatchKeyword:
            case SyntaxKind.ContinueKeyword:
            case SyntaxKind.DebuggerKeyword:
            case SyntaxKind.DefaultKeyword:
            case SyntaxKind.DoKeyword:
            case SyntaxKind.ElseKeyword:
            case SyntaxKind.ExportKeyword:
            case SyntaxKind.FinallyKeyword:
            case SyntaxKind.ForKeyword:
            case SyntaxKind.IfKeyword:
            case SyntaxKind.ImportKeyword:
            case SyntaxKind.ReturnKeyword:
            case SyntaxKind.SwitchKeyword:
            case SyntaxKind.ThrowKeyword:
            case SyntaxKind.TryKeyword:
            case SyntaxKind.WhileKeyword:
            case SyntaxKind.WithKeyword:
            case SyntaxKind.YieldKeyword:
            case SyntaxKind.AwaitKeyword:
            case SyntaxKind.FromKeyword:
            case SyntaxKind.AsKeyword:
            case SyntaxKind.SatisfiesKeyword:
            case SyntaxKind.AssertsKeyword:
            case SyntaxKind.AssertKeyword:
            case SyntaxKind.ClassKeyword:
            case SyntaxKind.ConstKeyword:
            case SyntaxKind.EnumKeyword:
            case SyntaxKind.FunctionKeyword:
            case SyntaxKind.InterfaceKeyword:
            case SyntaxKind.LetKeyword:
            case SyntaxKind.ModuleKeyword:
            case SyntaxKind.NamespaceKeyword:
            case SyntaxKind.TypeKeyword:
            case SyntaxKind.UsingKeyword:
            case SyntaxKind.VarKeyword:
            case SyntaxKind.AbstractKeyword:
            case SyntaxKind.AccessorKeyword:
            case SyntaxKind.AsyncKeyword:
            case SyntaxKind.DeclareKeyword:
            case SyntaxKind.OverrideKeyword:
            case SyntaxKind.PrivateKeyword:
            case SyntaxKind.ProtectedKeyword:
            case SyntaxKind.PublicKeyword:
            case SyntaxKind.ReadonlyKeyword:
            case SyntaxKind.StaticKeyword:
            case SyntaxKind.OutKeyword:
            case SyntaxKind.DeleteKeyword:
            case SyntaxKind.InKeyword:
            case SyntaxKind.InstanceOfKeyword:
            case SyntaxKind.NewKeyword:
            case SyntaxKind.OfKeyword:
            case SyntaxKind.TypeOfKeyword:
            case SyntaxKind.VoidKeyword:
            case SyntaxKind.KeyOfKeyword:
            case SyntaxKind.InferKeyword:
            case SyntaxKind.IsKeyword:
            case SyntaxKind.UniqueKeyword:
            case SyntaxKind.AnyKeyword:
            case SyntaxKind.BigIntKeyword:
            case SyntaxKind.BooleanKeyword:
            case SyntaxKind.IntrinsicKeyword:
            case SyntaxKind.NeverKeyword:
            case SyntaxKind.NumberKeyword:
            case SyntaxKind.ObjectKeyword:
            case SyntaxKind.StringKeyword:
            case SyntaxKind.SymbolKeyword:
            case SyntaxKind.UndefinedKeyword:
            case SyntaxKind.UnknownKeyword:
            case SyntaxKind.TrueKeyword:
            case SyntaxKind.FalseKeyword:
            case SyntaxKind.NullKeyword:
            case SyntaxKind.ThisKeyword:
            case SyntaxKind.SuperKeyword:
            case SyntaxKind.ExtendsKeyword:
            case SyntaxKind.ImplementsKeyword:
            case SyntaxKind.GetKeyword:
            case SyntaxKind.SetKeyword:
            case SyntaxKind.ConstructorKeyword:
            case SyntaxKind.GlobalKeyword:
            case SyntaxKind.DeferKeyword:
            case SyntaxKind.SourceKeyword:
            case SyntaxKind.RequireKeyword:
            case SyntaxKind.PackageKeyword:
                return true;
            default: return false;
        }
    }

    override scanPunctuation(text: string, n: number, ch: number): number {
        switch (ch) {
            case 123: {
            this.pos += 1; this.tokenValue = "{"; return (this.token = SyntaxKind.OpenBraceToken);
            break; }
            case 125: {
            this.pos += 1; this.tokenValue = "}"; return (this.token = SyntaxKind.CloseBraceToken);
            break; }
            case 40: {
            this.pos += 1; this.tokenValue = "("; return (this.token = SyntaxKind.OpenParenToken);
            break; }
            case 41: {
            this.pos += 1; this.tokenValue = ")"; return (this.token = SyntaxKind.CloseParenToken);
            break; }
            case 91: {
            this.pos += 1; this.tokenValue = "["; return (this.token = SyntaxKind.OpenBracketToken);
            break; }
            case 93: {
            this.pos += 1; this.tokenValue = "]"; return (this.token = SyntaxKind.CloseBracketToken);
            break; }
            case 46: {
            if (this.pos + 1 < n && text.charCodeAt(this.pos + 1) === 46) {
                if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 46) {
                    this.pos += 3; this.tokenValue = "..."; return (this.token = SyntaxKind.DotDotDotToken);
                }
            }
            this.pos += 1; this.tokenValue = "."; return (this.token = SyntaxKind.DotToken);
            break; }
            case 59: {
            this.pos += 1; this.tokenValue = ";"; return (this.token = SyntaxKind.SemicolonToken);
            break; }
            case 44: {
            this.pos += 1; this.tokenValue = ","; return (this.token = SyntaxKind.CommaToken);
            break; }
            case 63: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 46: {
                    if (!(this.pos + 2 < n && text.charCodeAt(this.pos + 2) >= 48 && text.charCodeAt(this.pos + 2) <= 57)) {
                        this.pos += 2; this.tokenValue = "?."; return (this.token = SyntaxKind.QuestionDotToken);
                    }
                    break; }
                    case 63: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "??="; return (this.token = SyntaxKind.QuestionQuestionEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "??"; return (this.token = SyntaxKind.QuestionQuestionToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "?"; return (this.token = SyntaxKind.QuestionToken);
            break; }
            case 60: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 61: {
                    this.pos += 2; this.tokenValue = "<="; return (this.token = SyntaxKind.LessThanEqualsToken);
                    break; }
                    case 60: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "<<="; return (this.token = SyntaxKind.LessThanLessThanEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "<<"; return (this.token = SyntaxKind.LessThanLessThanToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "<"; return (this.token = SyntaxKind.LessThanToken);
            break; }
            case 62: {
            this.pos += 1; this.tokenValue = ">"; return (this.token = SyntaxKind.GreaterThanToken);
            break; }
            case 61: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 61: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "==="; return (this.token = SyntaxKind.EqualsEqualsEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "=="; return (this.token = SyntaxKind.EqualsEqualsToken);
                    break; }
                    case 62: {
                    this.pos += 2; this.tokenValue = "=>"; return (this.token = SyntaxKind.EqualsGreaterThanToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "="; return (this.token = SyntaxKind.EqualsToken);
            break; }
            case 33: {
            if (this.pos + 1 < n && text.charCodeAt(this.pos + 1) === 61) {
                if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                    this.pos += 3; this.tokenValue = "!=="; return (this.token = SyntaxKind.ExclamationEqualsEqualsToken);
                }
                this.pos += 2; this.tokenValue = "!="; return (this.token = SyntaxKind.ExclamationEqualsToken);
            }
            this.pos += 1; this.tokenValue = "!"; return (this.token = SyntaxKind.ExclamationToken);
            break; }
            case 43: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 43: {
                    this.pos += 2; this.tokenValue = "++"; return (this.token = SyntaxKind.PlusPlusToken);
                    break; }
                    case 61: {
                    this.pos += 2; this.tokenValue = "+="; return (this.token = SyntaxKind.PlusEqualsToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "+"; return (this.token = SyntaxKind.PlusToken);
            break; }
            case 45: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 45: {
                    this.pos += 2; this.tokenValue = "--"; return (this.token = SyntaxKind.MinusMinusToken);
                    break; }
                    case 61: {
                    this.pos += 2; this.tokenValue = "-="; return (this.token = SyntaxKind.MinusEqualsToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "-"; return (this.token = SyntaxKind.MinusToken);
            break; }
            case 42: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 42: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "**="; return (this.token = SyntaxKind.AsteriskAsteriskEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "**"; return (this.token = SyntaxKind.AsteriskAsteriskToken);
                    break; }
                    case 61: {
                    this.pos += 2; this.tokenValue = "*="; return (this.token = SyntaxKind.AsteriskEqualsToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "*"; return (this.token = SyntaxKind.AsteriskToken);
            break; }
            case 47: {
            if (this.pos + 1 < n && text.charCodeAt(this.pos + 1) === 61) {
                this.pos += 2; this.tokenValue = "/="; return (this.token = SyntaxKind.SlashEqualsToken);
            }
            this.pos += 1; this.tokenValue = "/"; return (this.token = SyntaxKind.SlashToken);
            break; }
            case 37: {
            if (this.pos + 1 < n && text.charCodeAt(this.pos + 1) === 61) {
                this.pos += 2; this.tokenValue = "%="; return (this.token = SyntaxKind.PercentEqualsToken);
            }
            this.pos += 1; this.tokenValue = "%"; return (this.token = SyntaxKind.PercentToken);
            break; }
            case 38: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 38: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "&&="; return (this.token = SyntaxKind.AmpersandAmpersandEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "&&"; return (this.token = SyntaxKind.AmpersandAmpersandToken);
                    break; }
                    case 61: {
                    this.pos += 2; this.tokenValue = "&="; return (this.token = SyntaxKind.AmpersandEqualsToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "&"; return (this.token = SyntaxKind.AmpersandToken);
            break; }
            case 124: {
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 124: {
                    if (this.pos + 2 < n && text.charCodeAt(this.pos + 2) === 61) {
                        this.pos += 3; this.tokenValue = "||="; return (this.token = SyntaxKind.BarBarEqualsToken);
                    }
                    this.pos += 2; this.tokenValue = "||"; return (this.token = SyntaxKind.BarBarToken);
                    break; }
                    case 61: {
                    this.pos += 2; this.tokenValue = "|="; return (this.token = SyntaxKind.BarEqualsToken);
                    break; }
                }
            }
            this.pos += 1; this.tokenValue = "|"; return (this.token = SyntaxKind.BarToken);
            break; }
            case 94: {
            if (this.pos + 1 < n && text.charCodeAt(this.pos + 1) === 61) {
                this.pos += 2; this.tokenValue = "^="; return (this.token = SyntaxKind.CaretEqualsToken);
            }
            this.pos += 1; this.tokenValue = "^"; return (this.token = SyntaxKind.CaretToken);
            break; }
            case 126: {
            this.pos += 1; this.tokenValue = "~"; return (this.token = SyntaxKind.TildeToken);
            break; }
            case 58: {
            this.pos += 1; this.tokenValue = ":"; return (this.token = SyntaxKind.ColonToken);
            break; }
            case 64: {
            this.pos += 1; this.tokenValue = "@"; return (this.token = SyntaxKind.AtToken);
            break; }
            case 35: {
            this.pos += 1; this.tokenValue = "#"; return (this.token = SyntaxKind.HashToken);
            break; }
            case 96: {
            this.pos += 1; this.tokenValue = "`"; return (this.token = SyntaxKind.BacktickToken);
            break; }
        }
        this.pos++;
        return (this.token = SyntaxKind.Unknown);
    }

    override reScanLessThanToken(): number {
        if (this.token === SyntaxKind.LessThanLessThanToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = SyntaxKind.LessThanToken);
        }
        return this.token;
    }

    override reScanQuestionToken(): number {
        if (this.token === SyntaxKind.QuestionQuestionToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = SyntaxKind.QuestionToken);
        }
        return this.token;
    }

    override reScanHashToken(): number {
        if (this.token === SyntaxKind.PrivateIdentifier) {
            this.pos = this.tokenStart + 1;
            return (this.token = SyntaxKind.HashToken);
        }
        return this.token;
    }

    override reScanAsteriskEqualsToken(): number {
        if (this.token === SyntaxKind.AsteriskEqualsToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = SyntaxKind.EqualsToken);
        }
        return this.token;
    }

    override reScanGreaterThanToken(): number {
        if (this.token === SyntaxKind.GreaterThanToken) {
            const text = this.sourceText;
            const n = text.length;
            this.pos = this.tokenStart;
            if (this.pos + 1 < n) {
                switch (text.charCodeAt(this.pos + 1)) {
                    case 61: {
                    this.pos += 2; this.tokenValue = ">="; return (this.token = SyntaxKind.GreaterThanEqualsToken);
                    break; }
                    case 62: {
                    if (this.pos + 2 < n) {
                        switch (text.charCodeAt(this.pos + 2)) {
                            case 62: {
                            if (this.pos + 3 < n && text.charCodeAt(this.pos + 3) === 61) {
                                this.pos += 4; this.tokenValue = ">>>="; return (this.token = SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken);
                            }
                            this.pos += 3; this.tokenValue = ">>>"; return (this.token = SyntaxKind.GreaterThanGreaterThanGreaterThanToken);
                            break; }
                            case 61: {
                            this.pos += 3; this.tokenValue = ">>="; return (this.token = SyntaxKind.GreaterThanGreaterThanEqualsToken);
                            break; }
                        }
                    }
                    this.pos += 2; this.tokenValue = ">>"; return (this.token = SyntaxKind.GreaterThanGreaterThanToken);
                    break; }
                }
            }
            this.pos = this.tokenStart + 1;
        }
        return this.token;
    }

    override reScanJsxToken(_allowMultilineJsxText = true): number {
        this.pos = this.fullStartPos;
        const text = this.sourceText;
        const n = text.length;
        this.tokenStart = this.pos;
        if (this.pos >= n) return (this.token = SyntaxKind.EndOfFile);
        const c = text.charCodeAt(this.pos);
        if (c === 60) {
            if (text.charCodeAt(this.pos + 1) === 47) {
                this.pos += 2;
                return (this.token = SyntaxKind.LessThanSlashToken);
            }
            this.pos++;
            return (this.token = SyntaxKind.LessThanToken);
        }
        if (c === 123) {
            this.pos++;
            return (this.token = SyntaxKind.OpenBraceToken);
        }
        const start = this.pos;
        while (this.pos < n && text.charCodeAt(this.pos) !== 60 && text.charCodeAt(this.pos) !== 123) {
            this.pos++;
        }
        this.tokenValue = text.slice(start, this.pos);
        return (this.token = SyntaxKind.JsxText);
    }

    override decodeSingleEscape(ch: number): string | undefined {
        switch (ch) {
            case 98: return "\b";
            case 116: return "\t";
            case 110: return "\n";
            case 118: return "\u000b";
            case 102: return "\f";
            case 114: return "\r";
            case 39: return "'";
            case 34: return "\"";
        }
        return undefined;
    }

    protected override isWhiteSpaceSingleLine(ch: number): boolean {
        switch (ch) {
            case 0x0020:
            case 0x0009:
            case 0x000B:
            case 0x000C:
            case 0x00A0:
            case 0x1680:
            case 0x2000:
            case 0x2001:
            case 0x2002:
            case 0x2003:
            case 0x2004:
            case 0x2005:
            case 0x2006:
            case 0x2007:
            case 0x2008:
            case 0x2009:
            case 0x200A:
            case 0x202F:
            case 0x205F:
            case 0x3000:
            case 0xFEFF:
                return true;
        }
        return false;
    }

    protected override isLineBreak(ch: number): boolean {
        switch (ch) {
            case 0x000A:
            case 0x000D:
            case 0x2028:
            case 0x2029:
                return true;
        }
        return false;
    }

    override isListElement(parsingContext: number, inErrorRecovery: boolean): boolean {
        switch (parsingContext) {
            case ParsingContext.SourceElements:
            return (!((this.token === SyntaxKind.SemicolonToken && inErrorRecovery)) && this.isStartOfStatement());
            case ParsingContext.BlockStatements:
            return (!((this.token === SyntaxKind.SemicolonToken && inErrorRecovery)) && this.isStartOfStatement());
            case ParsingContext.SwitchClauses:
            return (this.token === SyntaxKind.CaseKeyword || this.token === SyntaxKind.DefaultKeyword);
            case ParsingContext.SwitchClauseStatements:
            return (!((this.token === SyntaxKind.SemicolonToken && inErrorRecovery)) && this.isStartOfStatement());
            case ParsingContext.TypeMembers:
            return this.lookAhead(p => p.scanTypeMemberStart());
            case ParsingContext.ClassMembers:
            return (this.lookAhead(p => p.scanClassMemberStart()) || (this.token === SyntaxKind.SemicolonToken && !(inErrorRecovery)));
            case ParsingContext.EnumMembers:
            return (this.token === SyntaxKind.OpenBracketToken || this.isLiteralPropertyName());
            case ParsingContext.HeritageClauseElement:
            switch (this.token) {
                case SyntaxKind.OpenBraceToken:
                    return this.isValidHeritageClauseObjectLiteral();
            }
            return ((!(inErrorRecovery) && this.isStartOfLeftHandSideExpression() && !(this.isHeritageClauseExtendsOrImplementsKeyword())) || (inErrorRecovery && this.isIdentifier() && !(this.isHeritageClauseExtendsOrImplementsKeyword())));
            case ParsingContext.VariableDeclarations:
            return this.isBindingIdentifierOrPrivateIdentifierOrPattern();
            case ParsingContext.ObjectBindingElements:
            return ((this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.DotDotDotToken) || this.isLiteralPropertyName());
            case ParsingContext.ArrayBindingElements:
            return ((this.token === SyntaxKind.CommaToken || this.token === SyntaxKind.DotDotDotToken) || this.isBindingIdentifierOrPrivateIdentifierOrPattern());
            case ParsingContext.ArgumentExpressions:
            return (this.token === SyntaxKind.DotDotDotToken || this.isStartOfExpression());
            case ParsingContext.ObjectLiteralMembers:
            return ((this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.DotDotDotToken || this.token === SyntaxKind.DotToken) || this.isLiteralPropertyName());
            case ParsingContext.JsxAttributes:
            return (this.tokenIsIdentifierOrKeyword(this.token) || this.token === SyntaxKind.OpenBraceToken);
            case ParsingContext.JsxChildren:
            return true;
            case ParsingContext.ArrayLiteralMembers:
            return ((this.token === SyntaxKind.CommaToken || this.token === SyntaxKind.DotToken || this.token === SyntaxKind.DotDotDotToken) || this.isStartOfExpression());
            case ParsingContext.Parameters:
            return this.isStartOfParameter(false);
            case ParsingContext.JSDocParameters:
            return this.isStartOfParameter(true);
            case ParsingContext.RestProperties:
            return this.isLiteralPropertyName();
            case ParsingContext.TypeParameters:
            return ((this.token === SyntaxKind.InKeyword || this.token === SyntaxKind.ConstKeyword) || this.isIdentifier());
            case ParsingContext.TypeArguments:
            return (this.token === SyntaxKind.CommaToken || this.isStartOfType(false));
            case ParsingContext.TupleElementTypes:
            return (this.token === SyntaxKind.CommaToken || this.isStartOfType(false));
            case ParsingContext.HeritageClauses:
            return this.isHeritageClause();
            case ParsingContext.ImportOrExportSpecifiers:
            switch (this.token) {
                case SyntaxKind.FromKeyword:
                    return !(this.lookAhead(p => p.nextTokenIsTokenStringLiteral()));
                case SyntaxKind.StringLiteral:
                    return true;
            }
            return this.tokenIsIdentifierOrKeyword(this.token);
            case ParsingContext.ImportAttributes:
            return this.isImportAttributeName();
            case ParsingContext.JSDocComment:
            return true;
        }
        return false;
    }

    override isListTerminator(parsingContext: number): boolean {
        if (this.token === SyntaxKind.EndOfFile) return true;
        switch (parsingContext) {
            case ParsingContext.SourceElements:
            return false;
            case ParsingContext.BlockStatements:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.SwitchClauses:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.SwitchClauseStatements:
            return (this.token === SyntaxKind.CloseBraceToken || this.token === SyntaxKind.CaseKeyword || this.token === SyntaxKind.DefaultKeyword);
            case ParsingContext.TypeMembers:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.ClassMembers:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.EnumMembers:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.HeritageClauseElement:
            return (this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.ExtendsKeyword || this.token === SyntaxKind.ImplementsKeyword);
            case ParsingContext.VariableDeclarations:
            return (this.canParseSemicolon() || (this.token === SyntaxKind.InKeyword || this.token === SyntaxKind.OfKeyword || this.token === SyntaxKind.EqualsGreaterThanToken));
            case ParsingContext.ObjectBindingElements:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.ArrayBindingElements:
            return this.token === SyntaxKind.CloseBracketToken;
            case ParsingContext.ArgumentExpressions:
            return (this.token === SyntaxKind.CloseParenToken || this.token === SyntaxKind.SemicolonToken);
            case ParsingContext.ObjectLiteralMembers:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.JsxAttributes:
            return (this.token === SyntaxKind.GreaterThanToken || this.token === SyntaxKind.SlashToken);
            case ParsingContext.JsxChildren:
            return (this.token === SyntaxKind.LessThanToken && this.lookAhead(p => p.nextTokenIsSlash()));
            case ParsingContext.ArrayLiteralMembers:
            return this.token === SyntaxKind.CloseBracketToken;
            case ParsingContext.Parameters:
            return (this.token === SyntaxKind.CloseParenToken || this.token === SyntaxKind.CloseBracketToken);
            case ParsingContext.JSDocParameters:
            return (this.token === SyntaxKind.CloseParenToken || this.token === SyntaxKind.CloseBracketToken);
            case ParsingContext.RestProperties:
            return (this.token === SyntaxKind.CloseParenToken || this.token === SyntaxKind.CloseBracketToken);
            case ParsingContext.TypeParameters:
            return (this.token === SyntaxKind.GreaterThanToken || this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.ExtendsKeyword || this.token === SyntaxKind.ImplementsKeyword);
            case ParsingContext.TypeArguments:
            return this.token !== SyntaxKind.CommaToken;
            case ParsingContext.TupleElementTypes:
            return this.token === SyntaxKind.CloseBracketToken;
            case ParsingContext.HeritageClauses:
            return (this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.CloseBraceToken);
            case ParsingContext.ImportOrExportSpecifiers:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.ImportAttributes:
            return this.token === SyntaxKind.CloseBraceToken;
            case ParsingContext.JSDocComment:
            return false;
        }
        return false;
    }

    override parsingContextErrors(context: number): void {
        switch (context) {
            case ParsingContext.SourceElements: {
            if (this.token === SyntaxKind.DefaultKeyword) {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, "export");
                return;
            }
            this.parseErrorAtCurrentToken(Diagnostic.Declaration_or_statement_expected);
            return; }
            case ParsingContext.BlockStatements: {
            this.parseErrorAtCurrentToken(Diagnostic.Declaration_or_statement_expected);
            return; }
            case ParsingContext.SwitchClauses: {
            this.parseErrorAtCurrentToken(Diagnostic.X_case_or_default_expected);
            return; }
            case ParsingContext.SwitchClauseStatements: {
            this.parseErrorAtCurrentToken(Diagnostic.Statement_expected);
            return; }
            case ParsingContext.TypeMembers: {
            this.parseErrorAtCurrentToken(Diagnostic.Property_or_signature_expected);
            return; }
            case ParsingContext.ClassMembers: {
            this.parseErrorAtCurrentToken(Diagnostic.Unexpected_token_A_constructor_method_accessor_or_property_was_expected);
            return; }
            case ParsingContext.EnumMembers: {
            this.parseErrorAtCurrentToken(Diagnostic.Enum_member_expected);
            return; }
            case ParsingContext.HeritageClauseElement: {
            this.parseErrorAtCurrentToken(Diagnostic.Expression_expected);
            return; }
            case ParsingContext.VariableDeclarations: {
            if (this.isKeyword(this.token)) {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_is_not_allowed_as_a_variable_declaration_name, this.tokenToString(this.token));
                return;
            }
            this.parseErrorAtCurrentToken(Diagnostic.Variable_declaration_expected);
            return; }
            case ParsingContext.ObjectBindingElements: {
            this.parseErrorAtCurrentToken(Diagnostic.Property_destructuring_pattern_expected);
            return; }
            case ParsingContext.ArrayBindingElements: {
            this.parseErrorAtCurrentToken(Diagnostic.Array_element_destructuring_pattern_expected);
            return; }
            case ParsingContext.ArgumentExpressions: {
            this.parseErrorAtCurrentToken(Diagnostic.Argument_expression_expected);
            return; }
            case ParsingContext.ObjectLiteralMembers: {
            this.parseErrorAtCurrentToken(Diagnostic.Property_assignment_expected);
            return; }
            case ParsingContext.JsxAttributes: {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
            return; }
            case ParsingContext.JsxChildren: {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
            return; }
            case ParsingContext.ArrayLiteralMembers: {
            this.parseErrorAtCurrentToken(Diagnostic.Expression_or_comma_expected);
            return; }
            case ParsingContext.Parameters: {
            if (this.isKeyword(this.token)) {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_is_not_allowed_as_a_parameter_name, this.tokenToString(this.token));
                return;
            }
            this.parseErrorAtCurrentToken(Diagnostic.Parameter_declaration_expected);
            return; }
            case ParsingContext.JSDocParameters: {
            this.parseErrorAtCurrentToken(Diagnostic.Parameter_declaration_expected);
            return; }
            case ParsingContext.RestProperties: {
            this.parseErrorAtCurrentToken(Diagnostic.Property_or_signature_expected);
            return; }
            case ParsingContext.TypeParameters: {
            this.parseErrorAtCurrentToken(Diagnostic.Type_parameter_declaration_expected);
            return; }
            case ParsingContext.TypeArguments: {
            this.parseErrorAtCurrentToken(Diagnostic.Type_argument_expected);
            return; }
            case ParsingContext.TupleElementTypes: {
            this.parseErrorAtCurrentToken(Diagnostic.Type_expected);
            return; }
            case ParsingContext.HeritageClauses: {
            this.parseErrorAtCurrentToken(Diagnostic.Unexpected_token_expected);
            return; }
            case ParsingContext.ImportOrExportSpecifiers: {
            if (this.token === SyntaxKind.FromKeyword) {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, "}");
                return;
            }
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
            return; }
            case ParsingContext.ImportAttributes: {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_or_string_literal_expected);
            return; }
            case ParsingContext.JSDocComment: {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
            return; }
        }
    }

    isLiteralPropertyName(): boolean {
        return (this.tokenIsIdentifierOrKeyword(this.token) || (this.token === SyntaxKind.StringLiteral || this.token === SyntaxKind.NumericLiteral || this.token === SyntaxKind.BigIntLiteral));
    }

    isImportAttributeName(): boolean {
        return (this.tokenIsIdentifierOrKeyword(this.token) || this.token === SyntaxKind.StringLiteral);
    }

    isContextualTypePrefixKeyword(token: number): boolean {
        switch (token) {
            case SyntaxKind.KeyOfKeyword:
            case SyntaxKind.UniqueKeyword:
            case SyntaxKind.ReadonlyKeyword:
            case SyntaxKind.InferKeyword:
                return true;
        }
        return false;
    }

    isUpdateExpression(): boolean {
        switch (this.token) {
            case SyntaxKind.PlusToken:
            case SyntaxKind.MinusToken:
            case SyntaxKind.TildeToken:
            case SyntaxKind.ExclamationToken:
            case SyntaxKind.DeleteKeyword:
            case SyntaxKind.TypeOfKeyword:
            case SyntaxKind.VoidKeyword:
            case SyntaxKind.AwaitKeyword:
                return false;
            case SyntaxKind.LessThanToken:
                return this.jsx;
        }
        return true;
    }

    isStartOfStatement(): boolean {
        switch (this.token) {
            case SyntaxKind.AtToken:
            case SyntaxKind.SemicolonToken:
            case SyntaxKind.OpenBraceToken:
            case SyntaxKind.VarKeyword:
            case SyntaxKind.LetKeyword:
            case SyntaxKind.UsingKeyword:
            case SyntaxKind.FunctionKeyword:
            case SyntaxKind.ClassKeyword:
            case SyntaxKind.EnumKeyword:
            case SyntaxKind.IfKeyword:
            case SyntaxKind.DoKeyword:
            case SyntaxKind.WhileKeyword:
            case SyntaxKind.ForKeyword:
            case SyntaxKind.ContinueKeyword:
            case SyntaxKind.BreakKeyword:
            case SyntaxKind.ReturnKeyword:
            case SyntaxKind.WithKeyword:
            case SyntaxKind.SwitchKeyword:
            case SyntaxKind.ThrowKeyword:
            case SyntaxKind.TryKeyword:
            case SyntaxKind.DebuggerKeyword:
            case SyntaxKind.CatchKeyword:
            case SyntaxKind.FinallyKeyword:
                return true;
            case SyntaxKind.ImportKeyword:
                return (this.isStartOfDeclaration() || this.isNextTokenOpenParenOrLessThanOrDot());
            case SyntaxKind.ConstKeyword:
            case SyntaxKind.ExportKeyword:
                return this.isStartOfDeclaration();
            case SyntaxKind.AsyncKeyword:
            case SyntaxKind.DeclareKeyword:
            case SyntaxKind.InterfaceKeyword:
            case SyntaxKind.ModuleKeyword:
            case SyntaxKind.NamespaceKeyword:
            case SyntaxKind.TypeKeyword:
            case SyntaxKind.GlobalKeyword:
            case SyntaxKind.DeferKeyword:
            case SyntaxKind.SourceKeyword:
                return true;
            case SyntaxKind.AccessorKeyword:
            case SyntaxKind.PublicKeyword:
            case SyntaxKind.PrivateKeyword:
            case SyntaxKind.ProtectedKeyword:
            case SyntaxKind.StaticKeyword:
            case SyntaxKind.ReadonlyKeyword:
                return (this.isStartOfDeclaration() || !(this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOnSameLine())));
        }
        return this.isStartOfExpression();
    }

    isStartOfExpression(): boolean {
        return (this.isStartOfLeftHandSideExpression() || (this.token === SyntaxKind.PlusToken || this.token === SyntaxKind.MinusToken || this.token === SyntaxKind.TildeToken || this.token === SyntaxKind.ExclamationToken || this.token === SyntaxKind.DeleteKeyword || this.token === SyntaxKind.TypeOfKeyword || this.token === SyntaxKind.VoidKeyword || this.token === SyntaxKind.PlusPlusToken || this.token === SyntaxKind.MinusMinusToken || this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.AwaitKeyword || this.token === SyntaxKind.YieldKeyword || this.token === SyntaxKind.PrivateIdentifier || this.token === SyntaxKind.AtToken) || this.isBinaryOperator() || this.isIdentifier());
    }

    isStartOfLeftHandSideExpression(): boolean {
        switch (this.token) {
            case SyntaxKind.ThisKeyword:
            case SyntaxKind.SuperKeyword:
            case SyntaxKind.NullKeyword:
            case SyntaxKind.TrueKeyword:
            case SyntaxKind.FalseKeyword:
            case SyntaxKind.NumericLiteral:
            case SyntaxKind.BigIntLiteral:
            case SyntaxKind.StringLiteral:
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            case SyntaxKind.TemplateHead:
            case SyntaxKind.OpenParenToken:
            case SyntaxKind.OpenBracketToken:
            case SyntaxKind.OpenBraceToken:
            case SyntaxKind.FunctionKeyword:
            case SyntaxKind.ClassKeyword:
            case SyntaxKind.NewKeyword:
            case SyntaxKind.SlashToken:
            case SyntaxKind.SlashEqualsToken:
            case SyntaxKind.Identifier:
                return true;
            case SyntaxKind.ImportKeyword:
                return this.isNextTokenOpenParenOrLessThanOrDot();
        }
        return this.isIdentifier();
    }

    isStartOfType(inStartOfParameter: boolean): boolean {
        switch (this.token) {
            case SyntaxKind.AnyKeyword:
            case SyntaxKind.UnknownKeyword:
            case SyntaxKind.StringKeyword:
            case SyntaxKind.NumberKeyword:
            case SyntaxKind.BigIntKeyword:
            case SyntaxKind.BooleanKeyword:
            case SyntaxKind.ReadonlyKeyword:
            case SyntaxKind.SymbolKeyword:
            case SyntaxKind.UniqueKeyword:
            case SyntaxKind.VoidKeyword:
            case SyntaxKind.UndefinedKeyword:
            case SyntaxKind.NullKeyword:
            case SyntaxKind.ThisKeyword:
            case SyntaxKind.TypeOfKeyword:
            case SyntaxKind.NeverKeyword:
            case SyntaxKind.OpenBraceToken:
            case SyntaxKind.OpenBracketToken:
            case SyntaxKind.LessThanToken:
            case SyntaxKind.BarToken:
            case SyntaxKind.AmpersandToken:
            case SyntaxKind.NewKeyword:
            case SyntaxKind.StringLiteral:
            case SyntaxKind.NumericLiteral:
            case SyntaxKind.BigIntLiteral:
            case SyntaxKind.TrueKeyword:
            case SyntaxKind.FalseKeyword:
            case SyntaxKind.ObjectKeyword:
            case SyntaxKind.AsteriskToken:
            case SyntaxKind.QuestionToken:
            case SyntaxKind.ExclamationToken:
            case SyntaxKind.DotDotDotToken:
            case SyntaxKind.InferKeyword:
            case SyntaxKind.ImportKeyword:
            case SyntaxKind.AssertsKeyword:
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            case SyntaxKind.TemplateHead:
                return true;
            case SyntaxKind.FunctionKeyword:
                return !(Boolean(inStartOfParameter));
            case SyntaxKind.MinusToken:
                return (!(Boolean(inStartOfParameter)) && this.lookAhead(p => p.nextTokenIsNumericOrBigIntLiteral()));
            case SyntaxKind.OpenParenToken:
                return (!(Boolean(inStartOfParameter)) && this.lookAhead(p => p.nextIsParenthesizedOrFunctionType()));
        }
        return this.isIdentifier();
    }

    isStartOfParameter(isJSDocParameter: boolean): boolean {
        return (this.token === SyntaxKind.DotDotDotToken || this.isBindingIdentifierOrPrivateIdentifierOrPattern() || this.isModifierKind(this.token) || this.token === SyntaxKind.AtToken || this.isStartOfType(!isJSDocParameter));
    }

    isBindingIdentifierOrPrivateIdentifierOrPattern(): boolean {
        return ((this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.PrivateIdentifier) || this.isBindingIdentifier());
    }

    isIdentifier(): boolean {
        return (this.token === SyntaxKind.Identifier || (!(((this.token === SyntaxKind.YieldKeyword && this.inYieldContext()) || (this.token === SyntaxKind.AwaitKeyword && this.inAwaitContext()))) && this.token > SyntaxKind.LastReservedWord));
    }

    isBindingIdentifier(): boolean {
        return (this.token === SyntaxKind.Identifier || this.token > SyntaxKind.LastReservedWord);
    }

    isBinaryOperator(): boolean {
        return (!((this.inDisallowInContext() && this.token === SyntaxKind.InKeyword)) && this.getBinaryOperatorPrecedence(this.token) != Precedence.Invalid);
    }

    nextTokenIsNumericOrBigIntLiteral(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.NumericLiteral || this.token === SyntaxKind.BigIntLiteral);
    }

    nextIsParenthesizedOrFunctionType(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.CloseParenToken || this.isStartOfParameter(false) || this.isStartOfType(false));
    }

    nextTokenIsOpenParenOrLessThanOrDot(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.DotToken);
    }

    nextTokenIsIdentifierOnSameLine(): boolean {
        this.nextToken();
        return (this.isIdentifier() && !this.hasPrecedingLineBreak());
    }

    nextTokenIsIdentifierOrStringLiteralOnSameLine(): boolean {
        this.nextToken();
        return ((this.isIdentifier() || this.token === SyntaxKind.StringLiteral) && !this.hasPrecedingLineBreak());
    }

    nextTokenIsBindingIdentifierOrStartOfDestructuring(): boolean {
        this.nextToken();
        return (this.isBindingIdentifier() || (this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.OpenBracketToken));
    }

    nextTokenIsOpenParen(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.OpenParenToken;
    }

    nextTokenIsDot(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.DotToken;
    }

    nextTokenIsSlash(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.SlashToken;
    }

    nextTokenIsOpenBrace(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.OpenBraceToken;
    }

    nextTokenIsNewKeyword(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.NewKeyword;
    }

    nextTokenIsTokenStringLiteral(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.StringLiteral;
    }

    nextTokenIsIdentifier(): boolean {
        this.nextToken();
        return this.isIdentifier();
    }

    nextTokenIsOpenParenOrLessThan(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken);
    }

    nextIsStartOfType(): boolean {
        this.nextToken();
        return this.isStartOfType(false);
    }

    nextIsStartOfExpression(): boolean {
        this.nextToken();
        return this.isStartOfExpression();
    }

    isLetDeclaration(): boolean {
        return this.lookAhead(p => p.nextTokenIsBindingIdentifierOrStartOfDestructuring());
    }

    nextIsIdentifierAndCloseParen(): boolean {
        return (this.nextTokenIsIdentifier() && this.nextToken() == SyntaxKind.CloseParenToken);
    }

    isImplementsClause(): boolean {
        return (this.token === SyntaxKind.ImplementsKeyword && this.lookAhead(p => p.nextTokenIsIdentifierOrKeyword()));
    }

    nextTokenIsFromKeywordOrEqualsToken(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.FromKeyword || this.token === SyntaxKind.EqualsToken);
    }

    shouldParseImportPhaseModifier(): boolean {
        switch (this.token) {
            case SyntaxKind.CommaToken:
            case SyntaxKind.EqualsToken:
                return false;
            case SyntaxKind.FromKeyword:
                return !(this.lookAhead(p => p.nextTokenIsTokenStringLiteral()));
        }
        return true;
    }

    tokenAfterImportDefinitelyProducesImportDeclaration(): boolean {
        return (this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.OpenBraceToken);
    }

    tokenAfterImportedIdentifierAllowsImportEqualsDeclaration(): boolean {
        switch (this.token) {
            case SyntaxKind.CommaToken:
            case SyntaxKind.FromKeyword:
                return false;
        }
        return true;
    }

    canParseModuleExportName(): boolean {
        return (this.tokenIsIdentifierOrKeyword(this.token) || this.token === SyntaxKind.StringLiteral);
    }

    nextIsStartOfTypeOfImportType(): boolean {
        this.nextToken();
        return this.token === SyntaxKind.ImportKeyword;
    }

    isParameterNameStart(): boolean {
        return (this.isBindingIdentifier() || (this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.OpenBraceToken));
    }

    scanStartOfNamedTupleElement(): boolean {
        return ((this.token === SyntaxKind.DotDotDotToken && this.tokenIsIdentifierOrKeyword(this.nextToken()) && this.nextTokenIsColonOrQuestionColon()) || (this.token !== SyntaxKind.DotDotDotToken && this.tokenIsIdentifierOrKeyword(this.token) && this.nextTokenIsColonOrQuestionColon()));
    }

    nextTokenIsColonOrQuestionColon(): boolean {
        return (this.nextToken() == SyntaxKind.ColonToken || (this.token === SyntaxKind.QuestionToken && this.nextToken() == SyntaxKind.ColonToken));
    }

    isStartOfFunctionTypeOrConstructorType(): boolean {
        return (this.token === SyntaxKind.LessThanToken || (this.token === SyntaxKind.OpenParenToken && this.lookAhead(p => p.nextIsUnambiguouslyStartOfFunctionType())) || this.token === SyntaxKind.NewKeyword || (this.token === SyntaxKind.AbstractKeyword && this.lookAhead(p => p.nextTokenIsNewKeyword())));
    }

    nextTokenCanFollowDefaultKeyword(): boolean {
        this.nextToken();
        switch (this.token) {
            case SyntaxKind.ClassKeyword:
            case SyntaxKind.FunctionKeyword:
            case SyntaxKind.InterfaceKeyword:
            case SyntaxKind.AtToken:
                return true;
            case SyntaxKind.AbstractKeyword:
                return this.lookAhead(p => p.nextTokenIsClassKeywordOnSameLine());
            case SyntaxKind.AsyncKeyword:
                return this.lookAhead(p => p.nextTokenIsFunctionKeywordOnSameLine());
        }
        return false;
    }

    nextTokenIsIdentifierOrKeyword(): boolean {
        return this.tokenIsIdentifierOrKeyword(this.nextToken());
    }

    nextTokenIsIdentifierOrKeywordOrGreaterThan(): boolean {
        return this.tokenIsIdentifierOrKeywordOrGreaterThan(this.nextToken());
    }

    nextTokenIsIdentifierOrKeywordOnSameLine(): boolean {
        return (this.nextTokenIsIdentifierOrKeyword() && !this.hasPrecedingLineBreak());
    }

    nextTokenIsIdentifierOrKeywordOrLiteralOnSameLine(): boolean {
        return ((this.nextTokenIsIdentifierOrKeyword() || (this.token === SyntaxKind.NumericLiteral || this.token === SyntaxKind.BigIntLiteral || this.token === SyntaxKind.StringLiteral)) && !this.hasPrecedingLineBreak());
    }

    nextTokenIsClassKeywordOnSameLine(): boolean {
        return (this.nextToken() == SyntaxKind.ClassKeyword && !this.hasPrecedingLineBreak());
    }

    nextTokenIsFunctionKeywordOnSameLine(): boolean {
        return (this.nextToken() == SyntaxKind.FunctionKeyword && !this.hasPrecedingLineBreak());
    }

    nextTokenCanFollowExportModifier(): boolean {
        this.nextToken();
        return this.canFollowExportModifier();
    }

    canFollowExportModifier(): boolean {
        return (this.token === SyntaxKind.AtToken || ((this.token !== SyntaxKind.AsteriskToken && this.token !== SyntaxKind.AsKeyword && this.token !== SyntaxKind.OpenBraceToken) && this.canFollowModifier()));
    }

    canFollowModifier(): boolean {
        return ((this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.DotDotDotToken) || this.isLiteralPropertyName());
    }

    canFollowGetOrSetKeyword(): boolean {
        return (this.token === SyntaxKind.OpenBracketToken || this.isLiteralPropertyName());
    }

    nextTokenIsOnSameLineAndCanFollowModifier(): boolean {
        this.nextToken();
        return (!this.hasPrecedingLineBreak() && this.canFollowModifier());
    }

    isAwaitExpression(): boolean {
        return (this.token === SyntaxKind.AwaitKeyword && (this.inAwaitContext() || this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOrLiteralOnSameLine())));
    }

    isTemplateStartOfTaggedTemplate(): boolean {
        return (this.token === SyntaxKind.NoSubstitutionTemplateLiteral || this.token === SyntaxKind.TemplateHead);
    }

    canFollowTypeArgumentsInExpression(): boolean {
        switch (this.token) {
            case SyntaxKind.OpenParenToken:
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            case SyntaxKind.TemplateHead:
                return true;
            case SyntaxKind.LessThanToken:
            case SyntaxKind.GreaterThanToken:
            case SyntaxKind.PlusToken:
            case SyntaxKind.MinusToken:
                return false;
        }
        return (this.hasPrecedingLineBreak() || this.isBinaryOperator() || !(this.isStartOfExpression()));
    }

    isStartOfOptionalPropertyOrElementAccessChain(): boolean {
        return (this.token === SyntaxKind.QuestionDotToken && this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOrOpenBracketOrTemplate()));
    }

    nextTokenIsIdentifierOrKeywordOrOpenBracketOrTemplate(): boolean {
        this.nextToken();
        return (this.tokenIsIdentifierOrKeyword(this.token) || this.token === SyntaxKind.OpenBracketToken || this.isTemplateStartOfTaggedTemplate());
    }

    isDeclareModifier(modifier: any): boolean {
        return modifier.Kind === SyntaxKind.DeclareKeyword;
    }

    isExportModifier(modifier: any): boolean {
        return modifier.Kind === SyntaxKind.ExportKeyword;
    }

    isAsyncModifier(modifier: any): boolean {
        return modifier.Kind === SyntaxKind.AsyncKeyword;
    }

    isTypeHeritageClause(isInterface: boolean, token: number): boolean {
        return ((Boolean(isInterface) && token == SyntaxKind.ExtendsKeyword) || (!(Boolean(isInterface)) && token == SyntaxKind.ImplementsKeyword));
    }

    modifierListHasAsync(modifiers: any): boolean {
        return (modifiers != null && some(modifiers.Nodes, isAsyncModifier));
    }

    nextIsNotDot(): boolean {
        this.nextToken();
        return this.token !== SyntaxKind.DotToken;
    }

    nextIsStartOfMappedType(): boolean {
        this.nextToken();
        if ((this.token === SyntaxKind.PlusToken || this.token === SyntaxKind.MinusToken)) {
            return this.nextToken() == SyntaxKind.ReadonlyKeyword;
        }
        if (this.token === SyntaxKind.ReadonlyKeyword) {
            this.nextToken();
        }
        return ((this.token == SyntaxKind.OpenBracketToken) && this.nextTokenIsIdentifier()) && (this.nextToken() == SyntaxKind.InKeyword);
    }

    isIndexSignature(): boolean {
        return (this.token === SyntaxKind.OpenBracketToken && this.lookAhead(p => p.nextIsUnambiguouslyIndexSignature()));
    }

    nextIsUnambiguouslyIndexSignature(): boolean {
        this.nextToken();
        if ((this.token === SyntaxKind.DotDotDotToken || this.token === SyntaxKind.CloseBracketToken)) {
            return true;
        }
        if (this.isModifierKind(this.token)) {
            this.nextToken();
            if (this.isIdentifier()) {
                return true;
            }
        }
        else {
            if (!(this.isIdentifier())) {
                return false;
            }
            else {
                this.nextToken();
            }
        }
        if ((this.token === SyntaxKind.ColonToken || this.token === SyntaxKind.CommaToken)) {
            return true;
        }
        if (this.token !== SyntaxKind.QuestionToken) {
            return false;
        }
        this.nextToken();
        return ((this.token == SyntaxKind.ColonToken) || (this.token == SyntaxKind.CommaToken)) || (this.token == SyntaxKind.CloseBracketToken);
    }

    nextIsUnambiguouslyStartOfFunctionType(): boolean {
        this.nextToken();
        if ((this.token === SyntaxKind.CloseParenToken || this.token === SyntaxKind.DotDotDotToken)) {
            return true;
        }
        if (this.skipParameterStart()) {
            if ((this.token === SyntaxKind.ColonToken || this.token === SyntaxKind.CommaToken || this.token === SyntaxKind.QuestionToken || this.token === SyntaxKind.EqualsToken)) {
                return true;
            }
            if ((this.token === SyntaxKind.CloseParenToken && this.nextToken() == SyntaxKind.EqualsGreaterThanToken)) {
                return true;
            }
        }
        return false;
    }

    skipParameterStart(): boolean {
        if (this.isModifierKind(this.token)) {
            this.parseModifiers();
        }
        this.parseOptional(SyntaxKind.DotDotDotToken);
        if ((this.isIdentifier() || this.token === SyntaxKind.ThisKeyword)) {
            this.nextToken();
            return true;
        }
        if ((this.token === SyntaxKind.OpenBracketToken || this.token === SyntaxKind.OpenBraceToken)) {
            let previousErrorCount: any = this.diagnostics.length;
            this.parseIdentifierOrPattern();
            return previousErrorCount == this.diagnostics.length;
        }
        return false;
    }

    nextTokenCanFollowModifier(): boolean {
        switch (this.token) {
            case SyntaxKind.ConstKeyword:
            {
            return this.nextToken() == SyntaxKind.EnumKeyword;
            break;
            }
            case SyntaxKind.ExportKeyword:
            {
            this.nextToken();
            if (this.token === SyntaxKind.DefaultKeyword) {
                return this.lookAhead((p: GeneratedParser) => p.nextTokenCanFollowDefaultKeyword());
            }
            if (this.token === SyntaxKind.TypeKeyword) {
                return this.lookAhead((p: GeneratedParser) => p.nextTokenCanFollowExportModifier());
            }
            return this.canFollowExportModifier();
            break;
            }
            case SyntaxKind.DefaultKeyword:
            {
            return this.nextTokenCanFollowDefaultKeyword();
            break;
            }
            case SyntaxKind.StaticKeyword:
            {
            this.nextToken();
            return this.canFollowModifier();
            break;
            }
            case SyntaxKind.GetKeyword:
            case SyntaxKind.SetKeyword:
            {
            this.nextToken();
            return this.canFollowGetOrSetKeyword();
            break;
            }
            default: {
            return this.nextTokenIsOnSameLineAndCanFollowModifier();
            break; }
        }
    }

    isYieldExpression(): boolean {
        if (this.token === SyntaxKind.YieldKeyword) {
            if (this.inYieldContext()) {
                return true;
            }
            return this.lookAhead((p: GeneratedParser) => p.nextTokenIsIdentifierOrKeywordOrLiteralOnSameLine());
        }
        return false;
    }

    isParenthesizedArrowFunctionExpression(): number {
        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.AsyncKeyword)) {
            const state = this.mark();
            let result = this.nextIsParenthesizedArrowFunctionExpression();
            this.rewind(state);
            return result;
        }
        if (this.token === SyntaxKind.EqualsGreaterThanToken) {
            return Tristate.True;
        }
        return Tristate.False;
    }

    isArrowFunctionInJsxLookahead(): boolean {
        this.parseOptional(SyntaxKind.ConstKeyword);
        let third = this.nextToken();
        if (third == SyntaxKind.ExtendsKeyword) {
            let fourth = this.nextToken();
            switch (fourth) {
                case SyntaxKind.EqualsToken:
                case SyntaxKind.GreaterThanToken:
                case SyntaxKind.SlashToken:
                {
                return false;
                break;
                }
            }
            return true;
        }
        else {
            if ((third == SyntaxKind.CommaToken || third == SyntaxKind.EqualsToken)) {
                return true;
            }
        }
        return false;
    }

    nextIsParenthesizedArrowFunctionExpression(): number {
        if (this.token === SyntaxKind.AsyncKeyword) {
            this.nextToken();
            if (this.hasPrecedingLineBreak()) {
                return Tristate.False;
            }
            if ((this.token !== SyntaxKind.OpenParenToken && this.token !== SyntaxKind.LessThanToken)) {
                return Tristate.False;
            }
        }
        let first = this.token;
        let second = this.nextToken();
        if (first == SyntaxKind.OpenParenToken) {
            if (second == SyntaxKind.CloseParenToken) {
                let third = this.nextToken();
                switch (third) {
                    case SyntaxKind.EqualsGreaterThanToken:
                    case SyntaxKind.ColonToken:
                    case SyntaxKind.OpenBraceToken:
                    {
                    return Tristate.True;
                    break;
                    }
                }
                return Tristate.False;
            }
            if ((second == SyntaxKind.OpenBracketToken || second == SyntaxKind.OpenBraceToken)) {
                return Tristate.Unknown;
            }
            if (second == SyntaxKind.DotDotDotToken) {
                return Tristate.True;
            }
            if ((this.isModifierKind(second) && second != SyntaxKind.AsyncKeyword && this.lookAhead(p => p.nextTokenIsIdentifier()))) {
                if (this.nextToken() == SyntaxKind.AsKeyword) {
                    return Tristate.False;
                }
                return Tristate.True;
            }
            if ((!(this.isIdentifier()) && second != SyntaxKind.ThisKeyword)) {
                return Tristate.False;
            }
            switch (this.nextToken()) {
                case SyntaxKind.ColonToken:
                {
                return Tristate.True;
                break;
                }
                case SyntaxKind.QuestionToken:
                {
                this.nextToken();
                if ((this.token === SyntaxKind.ColonToken || this.token === SyntaxKind.CommaToken || this.token === SyntaxKind.EqualsToken || this.token === SyntaxKind.CloseParenToken)) {
                    return Tristate.True;
                }
                return Tristate.False;
                break;
                }
                case SyntaxKind.CommaToken:
                case SyntaxKind.EqualsToken:
                case SyntaxKind.CloseParenToken:
                {
                return Tristate.Unknown;
                break;
                }
            }
            return Tristate.False;
        }
        else {
            if ((!(this.isIdentifier()) && this.token !== SyntaxKind.ConstKeyword)) {
                return Tristate.False;
            }
            if (this.jsx) {
                if (this.lookAhead(p => p.isArrowFunctionInJsxLookahead())) {
                    return Tristate.True;
                }
                return Tristate.False;
            }
            return Tristate.Unknown;
        }
    }

    isStartOfExpressionStatement(): boolean {
        return ((this.token !== SyntaxKind.OpenBraceToken && this.token !== SyntaxKind.FunctionKeyword && this.token !== SyntaxKind.ClassKeyword && this.token !== SyntaxKind.AtToken) && this.isStartOfExpression());
    }

    nextIsUnParenthesizedAsyncArrowFunction(): boolean {
        if (this.token === SyntaxKind.AsyncKeyword) {
            this.nextToken();
            if ((this.hasPrecedingLineBreak() || this.token === SyntaxKind.EqualsGreaterThanToken)) {
                return false;
            }
            if (!(this.isIdentifier())) {
                return false;
            }
            this.nextTokenWithoutCheck();
            return !this.hasPrecedingLineBreak() && (this.token == SyntaxKind.EqualsGreaterThanToken);
        }
        return false;
    }

    canParseSemicolon(): boolean {
        return ((this.token === SyntaxKind.SemicolonToken || this.token === SyntaxKind.CloseBraceToken || this.token === SyntaxKind.EndOfFile) || this.hasPrecedingLineBreak());
    }

    tryParseSemicolon(): boolean {
        if (!(this.canParseSemicolon())) {
            return false;
        }
        if (this.token === SyntaxKind.SemicolonToken) {
            this.nextToken();
        }
        return true;
    }

    parseSemicolon(): boolean {
        return (this.tryParseSemicolon() || this.parseExpected(SyntaxKind.SemicolonToken));
    }

    isStartOfDeclaration(): boolean {
        return this.lookAhead(p => p.scanStartOfDeclaration());
    }

    scanStartOfDeclaration(): boolean {
        while (true) {
            switch (this.token) {
                case SyntaxKind.VarKeyword:
                case SyntaxKind.LetKeyword:
                case SyntaxKind.ConstKeyword:
                case SyntaxKind.FunctionKeyword:
                case SyntaxKind.ClassKeyword:
                case SyntaxKind.EnumKeyword:
                {
                return true;
                break;
                }
                case SyntaxKind.UsingKeyword:
                {
                return this.isUsingDeclaration();
                break;
                }
                case SyntaxKind.AwaitKeyword:
                {
                return this.isAwaitUsingDeclaration();
                break;
                }
                case SyntaxKind.InterfaceKeyword:
                case SyntaxKind.TypeKeyword:
                case SyntaxKind.DeferKeyword:
                case SyntaxKind.SourceKeyword:
                {
                return this.nextTokenIsIdentifierOnSameLine();
                break;
                }
                case SyntaxKind.ModuleKeyword:
                case SyntaxKind.NamespaceKeyword:
                {
                return this.nextTokenIsIdentifierOrStringLiteralOnSameLine();
                break;
                }
                case SyntaxKind.AbstractKeyword:
                case SyntaxKind.AccessorKeyword:
                case SyntaxKind.AsyncKeyword:
                case SyntaxKind.DeclareKeyword:
                case SyntaxKind.PrivateKeyword:
                case SyntaxKind.ProtectedKeyword:
                case SyntaxKind.PublicKeyword:
                case SyntaxKind.ReadonlyKeyword:
                {
                let previousToken = this.token;
                this.nextToken();
                if (this.hasPrecedingLineBreak()) {
                    return false;
                }
                if ((previousToken == SyntaxKind.DeclareKeyword && this.token === SyntaxKind.TypeKeyword)) {
                    return true;
                }
                continue;
                break;
                }
                case SyntaxKind.GlobalKeyword:
                {
                this.nextToken();
                return ((this.token == SyntaxKind.OpenBraceToken) || (this.token == SyntaxKind.Identifier)) || (this.token == SyntaxKind.ExportKeyword);
                break;
                }
                case SyntaxKind.ImportKeyword:
                {
                this.nextToken();
                return (((((this.token == SyntaxKind.DeferKeyword) || (this.token == SyntaxKind.SourceKeyword)) || (this.token == SyntaxKind.StringLiteral)) || (this.token == SyntaxKind.AsteriskToken)) || (this.token == SyntaxKind.OpenBraceToken)) || this.tokenIsIdentifierOrKeyword(this.token);
                break;
                }
                case SyntaxKind.ExportKeyword:
                {
                this.nextToken();
                if ((this.token === SyntaxKind.EqualsToken || this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.OpenBraceToken || this.token === SyntaxKind.DefaultKeyword || this.token === SyntaxKind.AsKeyword || this.token === SyntaxKind.AtToken)) {
                    return true;
                }
                if (this.token === SyntaxKind.TypeKeyword) {
                    this.nextToken();
                    return ((this.token == SyntaxKind.AsteriskToken) || (this.token == SyntaxKind.OpenBraceToken)) || (this.isIdentifier() && !this.hasPrecedingLineBreak());
                }
                continue;
                break;
                }
                case SyntaxKind.StaticKeyword:
                {
                this.nextToken();
                continue;
                break;
                }
            }
            return false;
        }
    }

    isNextTokenOpenParenOrLessThanOrDot(): boolean {
        return this.lookAhead(p => p.nextTokenIsOpenParenOrLessThanOrDot());
    }

    isValidHeritageClauseObjectLiteral(): boolean {
        return this.lookAhead(p => p.nextIsValidHeritageClauseObjectLiteral());
    }

    nextIsValidHeritageClauseObjectLiteral(): boolean {
        if (this.nextToken() == SyntaxKind.CloseBraceToken) {
            let next = this.nextToken();
            return (((next == SyntaxKind.CommaToken) || (next == SyntaxKind.OpenBraceToken)) || (next == SyntaxKind.ExtendsKeyword)) || (next == SyntaxKind.ImplementsKeyword);
        }
        return true;
    }

    isHeritageClause(): boolean {
        return (this.token === SyntaxKind.ExtendsKeyword || this.token === SyntaxKind.ImplementsKeyword);
    }

    isHeritageClauseExtendsOrImplementsKeyword(): boolean {
        return (this.isHeritageClause() && this.lookAhead(p => p.nextIsStartOfExpression()));
    }

    nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLineAllowOf(): boolean {
        return this.nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLine(false);
    }

    isUsingDeclaration(): boolean {
        return this.lookAhead(p => p.nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLineAllowOf());
    }

    nextTokenIsEqualsOrSemicolonOrColonToken(): boolean {
        this.nextToken();
        return (this.token === SyntaxKind.EqualsToken || this.token === SyntaxKind.SemicolonToken || this.token === SyntaxKind.ColonToken);
    }

    nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLine(disallowOf: boolean): boolean {
        this.nextToken();
        if ((Boolean(disallowOf) && this.token === SyntaxKind.OfKeyword)) {
            return this.lookAhead((p: GeneratedParser) => p.nextTokenIsEqualsOrSemicolonOrColonToken());
        }
        return (this.isBindingIdentifier() || (this.token == SyntaxKind.OpenBraceToken)) && !this.hasPrecedingLineBreak();
    }

    nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLineDisallowOf(): boolean {
        return this.nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLine(true);
    }

    isAwaitUsingDeclaration(): boolean {
        return this.lookAhead(p => p.nextIsUsingKeywordThenBindingIdentifierOrStartOfObjectDestructuringOnSameLine());
    }

    nextIsUsingKeywordThenBindingIdentifierOrStartOfObjectDestructuringOnSameLine(): boolean {
        return (this.nextToken() == SyntaxKind.UsingKeyword && this.nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLine(false));
    }

    scanTypeMemberStart(): boolean {
        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.GetKeyword || this.token === SyntaxKind.SetKeyword)) {
            return true;
        }
        let idToken: any = false;
        while (this.isModifierKind(this.token)) {
            idToken = true;
            this.nextToken();
        }
        if (this.token === SyntaxKind.OpenBracketToken) {
            return true;
        }
        if (this.isLiteralPropertyName()) {
            idToken = true;
            this.nextToken();
        }
        if (Boolean(idToken)) {
            if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.QuestionToken || this.token === SyntaxKind.ColonToken || this.token === SyntaxKind.CommaToken)) {
                return true;
            }
            return this.canParseSemicolon();
        }
        return false;
    }

    scanClassMemberStart(): boolean {
        let idToken: any = SyntaxKind.Unknown;
        if (this.token === SyntaxKind.AtToken) {
            return true;
        }
        while (this.isModifierKind(this.token)) {
            idToken = this.token;
            if ((idToken == SyntaxKind.PublicKeyword || idToken == SyntaxKind.PrivateKeyword || idToken == SyntaxKind.ProtectedKeyword || idToken == SyntaxKind.ReadonlyKeyword || idToken == SyntaxKind.OverrideKeyword || idToken == SyntaxKind.StaticKeyword || idToken == SyntaxKind.AccessorKeyword)) {
                return true;
            }
            this.nextToken();
        }
        if (this.token === SyntaxKind.AsteriskToken) {
            return true;
        }
        if (this.isLiteralPropertyName()) {
            idToken = this.token;
            this.nextToken();
        }
        if (this.token === SyntaxKind.OpenBracketToken) {
            return true;
        }
        if (idToken != SyntaxKind.Unknown) {
            if ((!(this.isKeyword(idToken)) || idToken == SyntaxKind.SetKeyword || idToken == SyntaxKind.GetKeyword)) {
                return true;
            }
            switch (this.token) {
                case SyntaxKind.OpenParenToken:
                case SyntaxKind.LessThanToken:
                case SyntaxKind.ExclamationToken:
                case SyntaxKind.ColonToken:
                case SyntaxKind.EqualsToken:
                case SyntaxKind.QuestionToken:
                {
                return true;
                break;
                }
            }
            return this.canParseSemicolon();
        }
        return false;
    }

    isNextNonwhitespaceTokenEndOfFile(): boolean {
        while (true) {
            this.nextTokenJSDoc();
            if (this.token === SyntaxKind.EndOfFile) {
                return true;
            }
            if ((this.token !== SyntaxKind.WhitespaceTrivia && this.token !== SyntaxKind.NewLineTrivia)) {
                return false;
            }
        }
    }

    isJSDocLinkTag(kind: string): boolean {
        return (kind == "link" || kind == "linkcode" || kind == "linkplain");
    }

    isObjectOrObjectArrayTypeReference(node: any): boolean {
        switch (node.Kind) {
            case SyntaxKind.ObjectKeyword:
            {
            return true;
            break;
            }
            case SyntaxKind.ArrayType:
            {
            return this.isObjectOrObjectArrayTypeReference(node.AsArrayTypeNode().ElementType);
            break;
            }
            default: {
            if (this.isTypeReferenceNode(node)) {
                let ref: any = node.AsTypeReferenceNode();
                return (this.isIdentifierNode(ref.TypeName) && (ref.TypeName.Text() == "Object")) && (ref.TypeArguments == null);
            }
            return false;
            break; }
        }
    }

    parseOptionalJsdoc(t: number): boolean {
        if (this.token == t) {
            this.nextTokenJSDoc();
            return true;
        }
        return false;
    }

    parseStatement(): any {
        switch (this.token) {
            case SyntaxKind.SemicolonToken:
            {
            return this.parseEmptyStatement();
            break;
            }
            case SyntaxKind.OpenBraceToken:
            {
            return this.parseBlock(false, null);
            break;
            }
            case SyntaxKind.VarKeyword:
            {
            return this.parseVariableStatement(this.nodePos(), this.jsdocScannerInfo(), null);
            break;
            }
            case SyntaxKind.LetKeyword:
            {
            if (this.isLetDeclaration()) {
                return this.parseVariableStatement(this.nodePos(), this.jsdocScannerInfo(), null);
            }
            break;
            }
            case SyntaxKind.AwaitKeyword:
            {
            if (this.isAwaitUsingDeclaration()) {
                return this.parseVariableStatement(this.nodePos(), this.jsdocScannerInfo(), null);
            }
            break;
            }
            case SyntaxKind.UsingKeyword:
            {
            if (this.isUsingDeclaration()) {
                return this.parseVariableStatement(this.nodePos(), this.jsdocScannerInfo(), null);
            }
            break;
            }
            case SyntaxKind.FunctionKeyword:
            {
            return this.parseFunctionDeclaration(this.nodePos(), this.jsdocScannerInfo(), null);
            break;
            }
            case SyntaxKind.ClassKeyword:
            {
            return this.parseClassDeclaration(this.nodePos(), this.jsdocScannerInfo(), null);
            break;
            }
            case SyntaxKind.IfKeyword:
            {
            return this.parseIfStatement();
            break;
            }
            case SyntaxKind.DoKeyword:
            {
            return this.parseDoStatement();
            break;
            }
            case SyntaxKind.WhileKeyword:
            {
            return this.parseWhileStatement();
            break;
            }
            case SyntaxKind.ForKeyword:
            {
            return this.parseForOrForInOrForOfStatement();
            break;
            }
            case SyntaxKind.ContinueKeyword:
            {
            return this.parseContinueStatement();
            break;
            }
            case SyntaxKind.BreakKeyword:
            {
            return this.parseBreakStatement();
            break;
            }
            case SyntaxKind.ReturnKeyword:
            {
            return this.parseReturnStatement();
            break;
            }
            case SyntaxKind.WithKeyword:
            {
            return this.parseWithStatement();
            break;
            }
            case SyntaxKind.SwitchKeyword:
            {
            return this.parseSwitchStatement();
            break;
            }
            case SyntaxKind.ThrowKeyword:
            {
            return this.parseThrowStatement();
            break;
            }
            case SyntaxKind.TryKeyword:
            case SyntaxKind.CatchKeyword:
            case SyntaxKind.FinallyKeyword:
            {
            return this.parseTryStatement();
            break;
            }
            case SyntaxKind.DebuggerKeyword:
            {
            return this.parseDebuggerStatement();
            break;
            }
            case SyntaxKind.AtToken:
            {
            return this.parseDeclaration();
            break;
            }
            case SyntaxKind.AsyncKeyword:
            case SyntaxKind.InterfaceKeyword:
            case SyntaxKind.TypeKeyword:
            case SyntaxKind.ModuleKeyword:
            case SyntaxKind.NamespaceKeyword:
            case SyntaxKind.DeclareKeyword:
            case SyntaxKind.ConstKeyword:
            case SyntaxKind.EnumKeyword:
            case SyntaxKind.ExportKeyword:
            case SyntaxKind.ImportKeyword:
            case SyntaxKind.PrivateKeyword:
            case SyntaxKind.ProtectedKeyword:
            case SyntaxKind.PublicKeyword:
            case SyntaxKind.AbstractKeyword:
            case SyntaxKind.AccessorKeyword:
            case SyntaxKind.StaticKeyword:
            case SyntaxKind.ReadonlyKeyword:
            case SyntaxKind.GlobalKeyword:
            {
            if (this.isStartOfDeclaration()) {
                return this.parseDeclaration();
            }
            break;
            }
        }
        return this.parseExpressionOrLabeledStatement();
    }

    parseBlock(ignoreMissingOpenBrace: boolean, diagnosticMessage: string): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let multiline: any = false;
        let statements: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenBraceToken);
        statements = this.parseList(ParsingContext.BlockStatements, (p: GeneratedParser) => p.parseStatement());
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenBraceToken, SyntaxKind.CloseBraceToken, openParsed, openPos);
        let result = this.withJSDoc(this.finishNode(this.factory.NewBlock(statements, multiline), pos), jsdoc);
        if (this.token === SyntaxKind.EqualsToken) {
            this.parseErrorAtCurrentToken(Diagnostic.Declaration_or_statement_expected_This_follows_a_block_of_statements_so_if_you_intended_to_write_a_destructuring_assignment_you_might_need_to_wrap_the_whole_assignment_in_parentheses);
            this.nextToken();
        }
        return result;
    }

    parseEmptyStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.SemicolonToken);
        return this.withJSDoc(this.finishNode(this.factory.NewEmptyStatement(), pos), jsdoc);
    }

    parseIfStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.IfKeyword);
        let expression: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenParenToken);
        expression = this.parseExpressionAllowIn();
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenParenToken, SyntaxKind.CloseParenToken, openParsed, openPos);
        let thenStatement = this.parseStatement();
        let elseStatement: any = null;
        if (this.parseOptional(SyntaxKind.ElseKeyword)) {
            elseStatement = this.parseStatement();
        }
        return this.withJSDoc(this.finishNode(this.factory.NewIfStatement(expression, thenStatement, elseStatement), pos), jsdoc);
    }

    parseDoStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.DoKeyword);
        let statement = this.parseStatement();
        this.parseExpected(SyntaxKind.WhileKeyword);
        let expression: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenParenToken);
        expression = this.parseExpressionAllowIn();
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenParenToken, SyntaxKind.CloseParenToken, openParsed, openPos);
        this.parseOptional(SyntaxKind.SemicolonToken);
        return this.withJSDoc(this.finishNode(this.factory.NewDoStatement(statement, expression), pos), jsdoc);
    }

    parseWhileStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.WhileKeyword);
        let expression: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenParenToken);
        expression = this.parseExpressionAllowIn();
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenParenToken, SyntaxKind.CloseParenToken, openParsed, openPos);
        let statement = this.parseStatement();
        return this.withJSDoc(this.finishNode(this.factory.NewWhileStatement(expression, statement), pos), jsdoc);
    }

    parseBreakStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.BreakKeyword);
        let label = this.parseIdentifierUnlessAtSemicolon();
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewBreakStatement(label), pos), jsdoc);
    }

    parseContinueStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.ContinueKeyword);
        let label = this.parseIdentifierUnlessAtSemicolon();
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewContinueStatement(label), pos), jsdoc);
    }

    parseIdentifierUnlessAtSemicolon(): any {
        if (!(this.canParseSemicolon())) {
            return this.parseIdentifier();
        }
        return null;
    }

    parseReturnStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.ReturnKeyword);
        let expression: any = null;
        if (!(this.canParseSemicolon())) {
            expression = this.parseExpressionAllowIn();
        }
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewReturnStatement(expression), pos), jsdoc);
    }

    parseWithStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.WithKeyword);
        let expression: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenParenToken);
        expression = this.parseExpressionAllowIn();
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenParenToken, SyntaxKind.CloseParenToken, openParsed, openPos);
        let statement: any;
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.InWithStatement, true);
        statement = this.parseStatement();
        this.contextFlags = _savedCtx; }
        return this.withJSDoc(this.finishNode(this.factory.NewWithStatement(expression, statement), pos), jsdoc);
    }

    parseCaseClause(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.CaseKeyword);
        let expression = this.parseExpressionAllowIn();
        this.parseExpected(SyntaxKind.ColonToken);
        let statements = this.parseList(ParsingContext.SwitchClauseStatements, (p: GeneratedParser) => p.parseStatement());
        return this.withJSDoc(this.finishNode(this.factory.NewCaseClause(expression, statements), pos), jsdoc);
    }

    parseDefaultClause(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.DefaultKeyword);
        this.parseExpected(SyntaxKind.ColonToken);
        let statements = this.parseList(ParsingContext.SwitchClauseStatements, (p: GeneratedParser) => p.parseStatement());
        return this.withJSDoc(this.finishNode(this.factory.NewDefaultClause(statements), pos), jsdoc);
    }

    parseCaseOrDefaultClause(): any {
        if (this.token === SyntaxKind.CaseKeyword) {
            return this.parseCaseClause();
        }
        return this.parseDefaultClause();
    }

    parseCaseBlock(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.OpenBraceToken);
        let clauses = this.parseList(ParsingContext.SwitchClauses, (p: GeneratedParser) => p.parseCaseOrDefaultClause());
        this.parseExpected(SyntaxKind.CloseBraceToken);
        return this.withJSDoc(this.finishNode(this.factory.NewCaseBlock(clauses), pos), jsdoc);
    }

    parseSwitchStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.SwitchKeyword);
        this.parseExpected(SyntaxKind.OpenParenToken);
        let expression = this.parseExpressionAllowIn();
        this.parseExpected(SyntaxKind.CloseParenToken);
        let caseBlock = this.parseCaseBlock();
        return this.withJSDoc(this.finishNode(this.factory.NewSwitchStatement(expression, caseBlock), pos), jsdoc);
    }

    parseThrowStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.ThrowKeyword);
        let expression: any = null;
        if (!this.hasPrecedingLineBreak()) {
            expression = this.parseExpressionAllowIn();
        }
        else {
            expression = this.createMissingIdentifier();
        }
        if (!this.tryParseSemicolon()) {
            this.parseErrorForMissingSemicolonAfter(expression);
        }
        return this.withJSDoc(this.finishNode(this.factory.NewThrowStatement(expression), pos), jsdoc);
    }

    parseTryStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.TryKeyword);
        let tryBlock = this.parseBlock(false, null);
        let catchClause: any = null;
        if (this.token === SyntaxKind.CatchKeyword) {
            catchClause = this.parseCatchClause();
        }
        let finallyBlock: any = null;
        if ((catchClause == null || this.token === SyntaxKind.FinallyKeyword)) {
            this.parseExpected(SyntaxKind.FinallyKeyword, Diagnostic.X_catch_or_finally_expected);
            finallyBlock = this.parseBlock(false, null);
        }
        return this.withJSDoc(this.finishNode(this.factory.NewTryStatement(tryBlock, catchClause, finallyBlock), pos), jsdoc);
    }

    parseCatchClause(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.CatchKeyword);
        let variableDeclaration: any = null;
        if (this.parseOptional(SyntaxKind.OpenParenToken)) {
            variableDeclaration = this.parseVariableDeclaration();
            this.parseExpected(SyntaxKind.CloseParenToken);
        }
        let block = this.parseBlock(false, null);
        return this.finishNode(this.factory.NewCatchClause(variableDeclaration, block), pos);
    }

    parseDebuggerStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.DebuggerKeyword);
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewDebuggerStatement(), pos), jsdoc);
    }

    parseExpressionOrLabeledStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let hasParen: any = this.token == SyntaxKind.OpenParenToken;
        let expression = this.parseExpression();
        if ((expression.Kind == SyntaxKind.Identifier && this.parseOptional(SyntaxKind.ColonToken))) {
            let labeledBody = this.parseStatement();
            return this.withJSDoc(this.finishNode(this.factory.NewLabeledStatement(expression, labeledBody), pos), jsdoc);
        }
        if (!this.tryParseSemicolon()) {
            this.parseErrorForMissingSemicolonAfter(expression);
        }
        let result = this.finishNode(this.factory.NewExpressionStatement(expression), pos);
        if (Boolean(hasParen)) {
            jsdoc &= ~(1);
        }
        this.withJSDoc(result, jsdoc);
        return result;
    }

    parseForOrForInOrForOfStatement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.ForKeyword);
        let awaitToken = this.parseOptionalToken(SyntaxKind.AwaitKeyword);
        this.parseExpected(SyntaxKind.OpenParenToken);
        let initializer: any = null;
        if (this.token !== SyntaxKind.SemicolonToken) {
            if (((this.token === SyntaxKind.VarKeyword || this.token === SyntaxKind.LetKeyword || this.token === SyntaxKind.ConstKeyword) || (this.token === SyntaxKind.UsingKeyword && this.lookAhead(p => p.nextTokenIsBindingIdentifierOrStartOfDestructuringOnSameLineDisallowOf())) || (this.token === SyntaxKind.AwaitKeyword && this.lookAhead(p => p.nextIsUsingKeywordThenBindingIdentifierOrStartOfObjectDestructuringOnSameLine())))) {
                initializer = this.parseVariableDeclarationList(true);
            }
            else {
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowInContext, true);
                initializer = this.parseExpression();
                this.contextFlags = _savedCtx; }
            }
        }
        let result: any = null;
        if (((awaitToken != null && this.parseExpected(SyntaxKind.OfKeyword)) || (awaitToken == null && this.parseOptional(SyntaxKind.OfKeyword)))) {
            let expression: any;
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowInContext, false);
            expression = this.parseAssignmentExpressionOrHigher();
            this.contextFlags = _savedCtx; }
            this.parseExpected(SyntaxKind.CloseParenToken);
            let stmt = this.parseStatement();
            result = this.factory.NewForInOrOfStatement(SyntaxKind.ForOfStatement, awaitToken, initializer, expression, stmt);
        }
        else {
            if (this.parseOptional(SyntaxKind.InKeyword)) {
                let expression = this.parseExpressionAllowIn();
                this.parseExpected(SyntaxKind.CloseParenToken);
                let stmt = this.parseStatement();
                result = this.factory.NewForInOrOfStatement(SyntaxKind.ForInStatement, null, initializer, expression, stmt);
            }
            else {
                this.parseExpected(SyntaxKind.SemicolonToken);
                let condition: any = null;
                if ((this.token !== SyntaxKind.SemicolonToken && this.token !== SyntaxKind.CloseParenToken)) {
                    condition = this.parseExpressionAllowIn();
                }
                this.parseExpected(SyntaxKind.SemicolonToken);
                let incrementor: any = null;
                if (this.token !== SyntaxKind.CloseParenToken) {
                    incrementor = this.parseExpressionAllowIn();
                }
                this.parseExpected(SyntaxKind.CloseParenToken);
                let stmt = this.parseStatement();
                result = this.factory.NewForStatement(initializer, condition, incrementor, stmt);
            }
        }
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        return result;
    }

    parseVariableDeclarationList(inForStatementInitializer: boolean): any {
        let pos = this.nodePos();
        let flags: any = 0;
        switch (this.token) {
            case SyntaxKind.VarKeyword:
            {
            flags = NodeFlags.None;
            break;
            }
            case SyntaxKind.LetKeyword:
            {
            flags = NodeFlags.Let;
            break;
            }
            case SyntaxKind.ConstKeyword:
            {
            flags = NodeFlags.Const;
            break;
            }
            case SyntaxKind.UsingKeyword:
            {
            flags = NodeFlags.Using;
            break;
            }
            case SyntaxKind.AwaitKeyword:
            {
            if (!(this.isAwaitUsingDeclaration())) {
                break;
            }
            flags = NodeFlags.AwaitUsing;
            this.nextToken();
            break;
            }
            default: {
            throw new Error("Unhandled case in parseVariableDeclarationList");
            break; }
        }
        this.nextToken();
        let declarations: any = null;
        if ((this.token === SyntaxKind.OfKeyword && this.lookAhead(p => p.nextIsIdentifierAndCloseParen()))) {
            declarations = this.createMissingList();
        }
        else {
            const saveContextFlags_0 = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowInContext, inForStatementInitializer);
            declarations = this.parseDelimitedList(ParsingContext.VariableDeclarations, (inForStatementInitializer ? (p: GeneratedParser) => p.parseVariableDeclaration() : (p: GeneratedParser) => p.parseVariableDeclarationAllowExclamation()));
            this.contextFlags = saveContextFlags_0;
        }
        return this.finishNode(this.factory.NewVariableDeclarationList(declarations, flags), pos);
    }

    parseVariableDeclaration(): any {
        return this.parseVariableDeclarationWorker(false);
    }

    parseVariableDeclarationAllowExclamation(): any {
        return this.parseVariableDeclarationWorker(true);
    }

    parseVariableDeclarationWorker(allowExclamation: boolean): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let name = this.parseIdentifierOrPatternWithDiagnostic(Diagnostic.Private_identifiers_are_not_allowed_in_variable_declarations);
        let exclamationToken: any = null;
        if ((Boolean(allowExclamation) && name.Kind === SyntaxKind.Identifier && this.token === SyntaxKind.ExclamationToken && !this.hasPrecedingLineBreak())) {
            exclamationToken = this.parseTokenNode();
        }
        let typeNode = this.parseTypeAnnotation();
        let initializer: any = null;
        if ((this.token !== SyntaxKind.InKeyword && this.token !== SyntaxKind.OfKeyword)) {
            initializer = this.parseInitializer();
        }
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewVariableDeclaration(name, exclamationToken, typeNode, initializer), pos), jsdoc));
    }

    parseIdentifierOrPattern(): any {
        return this.parseIdentifierOrPatternWithDiagnostic(null);
    }

    parseIdentifierOrPatternWithDiagnostic(privateIdentifierDiagnosticMessage: string): any {
        if (this.token === SyntaxKind.OpenBracketToken) {
            return this.parseArrayBindingPattern();
        }
        if (this.token === SyntaxKind.OpenBraceToken) {
            return this.parseObjectBindingPattern();
        }
        return this.parseBindingIdentifierWithDiagnostic(privateIdentifierDiagnosticMessage);
    }

    parseDeclarationWorker(pos: number, jsdoc: number, modifiers: any): any {
        switch (this.token) {
            case SyntaxKind.VarKeyword:
            case SyntaxKind.LetKeyword:
            case SyntaxKind.ConstKeyword:
            case SyntaxKind.UsingKeyword:
            {
            return this.parseVariableStatement(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.AwaitKeyword:
            {
            if (this.isAwaitUsingDeclaration()) {
                return this.parseVariableStatement(pos, jsdoc, modifiers);
            }
            break;
            }
            case SyntaxKind.FunctionKeyword:
            {
            return this.parseFunctionDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.ClassKeyword:
            {
            return this.parseClassDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.InterfaceKeyword:
            {
            return this.parseInterfaceDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.TypeKeyword:
            {
            return this.parseTypeAliasDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.EnumKeyword:
            {
            return this.parseEnumDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.GlobalKeyword:
            case SyntaxKind.ModuleKeyword:
            case SyntaxKind.NamespaceKeyword:
            {
            return this.parseModuleDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.ImportKeyword:
            {
            return this.parseImportDeclarationOrImportEqualsDeclaration(pos, jsdoc, modifiers);
            break;
            }
            case SyntaxKind.ExportKeyword:
            {
            this.nextToken();
            switch (this.token) {
                case SyntaxKind.DefaultKeyword:
                case SyntaxKind.EqualsToken:
                {
                return this.parseExportAssignment(pos, jsdoc, modifiers);
                break;
                }
                case SyntaxKind.AsKeyword:
                {
                return this.parseNamespaceExportDeclaration(pos, jsdoc, modifiers);
                break;
                }
                default: {
                return this.parseExportDeclaration(pos, jsdoc, modifiers);
                break; }
            }
            break;
            }
        }
        if (modifiers != null) {
            this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.Declaration_expected);
            return this.finishNode(this.factory.NewMissingDeclaration(modifiers), pos);
        }
        throw new Error("Unhandled case in parseDeclarationWorker");
    }

    parseVariableStatement(pos: number, jsdoc: number, modifiers: any): any {
        let declarationList = this.parseVariableDeclarationList(false);
        this.parseSemicolon();
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewVariableStatement(modifiers, declarationList), pos), jsdoc));
    }

    parseArrayBindingPattern(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenBracketToken);
        let elements: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext, false);
        elements = this.parseDelimitedList(ParsingContext.ArrayBindingElements, (p: GeneratedParser) => p.parseArrayBindingElement());
        this.contextFlags = saveContextFlags_0;
        this.parseExpected(SyntaxKind.CloseBracketToken);
        return this.finishNode(this.factory.NewBindingPattern(SyntaxKind.ArrayBindingPattern, elements), pos);
    }

    parseArrayBindingElement(): any {
        let pos = this.nodePos();
        let dotDotDotToken: any = null;
        let name: any = null;
        let initializer: any = null;
        if (this.token !== SyntaxKind.CommaToken) {
            dotDotDotToken = this.parseOptionalToken(SyntaxKind.DotDotDotToken);
            name = this.parseIdentifierOrPattern();
            initializer = this.parseInitializer();
        }
        return this.finishNode(this.factory.NewBindingElement(dotDotDotToken, null, name, initializer), pos);
    }

    parseObjectBindingPattern(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenBraceToken);
        let elements: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext, false);
        elements = this.parseDelimitedList(ParsingContext.ObjectBindingElements, (p: GeneratedParser) => p.parseObjectBindingElement());
        this.contextFlags = saveContextFlags_0;
        this.parseExpected(SyntaxKind.CloseBraceToken);
        return this.finishNode(this.factory.NewBindingPattern(SyntaxKind.ObjectBindingPattern, elements), pos);
    }

    parseObjectBindingElement(): any {
        let pos = this.nodePos();
        let dotDotDotToken = this.parseOptionalToken(SyntaxKind.DotDotDotToken);
        let tokenIsIdentifier: any = this.isBindingIdentifier();
        let propertyName = this.parsePropertyName();
        let name: any = null;
        if ((Boolean(tokenIsIdentifier) && this.token !== SyntaxKind.ColonToken)) {
            name = propertyName;
            propertyName = null;
        }
        else {
            this.parseExpected(SyntaxKind.ColonToken);
            name = this.parseIdentifierOrPattern();
        }
        let initializer = this.parseInitializer();
        return this.finishNode(this.factory.NewBindingElement(dotDotDotToken, propertyName, name, initializer), pos);
    }

    parseInitializer(): any {
        if (this.parseOptional(SyntaxKind.EqualsToken)) {
            return this.parseAssignmentExpressionOrHigher();
        }
        return null;
    }

    parseTypeAnnotation(): any {
        if (this.parseOptional(SyntaxKind.ColonToken)) {
            return this.parseType();
        }
        return null;
    }

    parseInterfaceDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.InterfaceKeyword);
        let name = this.parseIdentifier();
        let typeParameters = this.parseTypeParameters();
        let heritageClauses = this.parseHeritageClauses(true);
        let members = this.parseObjectTypeMembers();
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewInterfaceDeclaration(modifiers, name, typeParameters, heritageClauses, members), pos), jsdoc));
    }

    parseTypeAliasDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.TypeKeyword);
        if (this.hasPrecedingLineBreak()) {
            this.parseErrorAtCurrentToken(Diagnostic.Line_break_not_permitted_here);
        }
        let name = this.parseIdentifier();
        let typeParameters = this.parseTypeParameters();
        this.parseExpected(SyntaxKind.EqualsToken);
        let typeNode: any = null;
        if ((this.token === SyntaxKind.IntrinsicKeyword && this.lookAhead(p => p.nextIsNotDot()))) {
            typeNode = this.parseKeywordTypeNode();
        }
        else {
            typeNode = this.parseType();
        }
        this.parseSemicolon();
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewTypeAliasDeclaration(modifiers, name, typeParameters, typeNode), pos), jsdoc));
    }

    parseEnumMember(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let name = this.parsePropertyName();
        let initializer: any;
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext, false);
        initializer = this.parseInitializer();
        this.contextFlags = _savedCtx; }
        return this.withJSDoc(this.finishNode(this.factory.NewEnumMember(name, initializer), pos), jsdoc);
    }

    parseEnumDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let saveHasAwaitIdentifier: any = this.statementHasAwaitIdentifier;
        this.parseExpected(SyntaxKind.EnumKeyword);
        let name = this.parseIdentifier();
        let members: any = null;
        if (this.parseExpected(SyntaxKind.OpenBraceToken)) {
            const saveContextFlags_0 = this.contextFlags;
            this.setContextFlags(NodeFlags.YieldContext | NodeFlags.AwaitContext, false);
            members = this.parseDelimitedList(ParsingContext.EnumMembers, (p: GeneratedParser) => p.parseEnumMember());
            this.contextFlags = saveContextFlags_0;
            this.parseExpected(SyntaxKind.CloseBraceToken);
        }
        else {
            members = this.createMissingList();
        }
        let result = this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewEnumDeclaration(modifiers, name, members), pos), jsdoc));
        this.statementHasAwaitIdentifier = saveHasAwaitIdentifier;
        return result;
    }

    parseModuleBlock(): any {
        let pos = this.nodePos();
        let statements: any = null;
        if (this.parseExpected(SyntaxKind.OpenBraceToken)) {
            statements = this.parseList(ParsingContext.BlockStatements, (p: GeneratedParser) => p.parseStatement());
            this.parseExpected(SyntaxKind.CloseBraceToken);
        }
        else {
            statements = this.createMissingList();
        }
        return this.finishNode(this.factory.NewModuleBlock(statements), pos);
    }

    parseModuleReference(): any {
        if ((this.token === SyntaxKind.RequireKeyword && this.lookAhead(p => p.nextTokenIsOpenParen()))) {
            return this.parseExternalModuleReference();
        }
        return this.parseEntityName(false, false, null);
    }

    parseModuleSpecifier(): any {
        if (this.token === SyntaxKind.StringLiteral) {
            return this.parseLiteralExpression();
        }
        return this.parseExpression();
    }

    parseNamespaceImport(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.AsteriskToken);
        this.parseExpected(SyntaxKind.AsKeyword);
        let name = this.parseIdentifier();
        return this.finishNode(this.factory.NewNamespaceImport(name), pos);
    }

    parseNamedImports(): any {
        let pos = this.nodePos();
        let imports = this.parseBracketedList(ParsingContext.ImportOrExportSpecifiers, (p: GeneratedParser) => p.parseImportSpecifier(), SyntaxKind.OpenBraceToken, SyntaxKind.CloseBraceToken);
        return this.finishNode(this.factory.NewNamedImports(imports), pos);
    }

    parseNamespaceExport(pos: number): any {
        let [exportName, _unused1] = this.parseModuleExportName(false);
        return this.finishNode(this.factory.NewNamespaceExport(exportName), pos);
    }

    parseNamedExports(): any {
        let pos = this.nodePos();
        let exports = this.parseBracketedList(ParsingContext.ImportOrExportSpecifiers, (p: GeneratedParser) => p.parseExportSpecifier(), SyntaxKind.OpenBraceToken, SyntaxKind.CloseBraceToken);
        return this.finishNode(this.factory.NewNamedExports(exports), pos);
    }

    parseClassStaticBlockDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.StaticKeyword);
        let body = this.parseClassStaticBlockBody();
        return this.withJSDoc(this.finishNode(this.factory.NewClassStaticBlockDeclaration(modifiers, body), pos), jsdoc);
    }

    parseDecorator(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.AtToken);
        let expression: any;
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.DecoratorContext, true);
        expression = this.parseDecoratorExpression();
        this.contextFlags = _savedCtx; }
        return this.finishNode(this.factory.NewDecorator(expression), pos);
    }

    parseClassDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        return this.parseClassDeclarationOrExpression(pos, jsdoc, modifiers, SyntaxKind.ClassDeclaration);
    }

    parseClassExpression(): any {
        return this.parseClassDeclarationOrExpression(this.nodePos(), this.jsdocScannerInfo(), null, SyntaxKind.ClassExpression);
    }

    parseNameOfClassDeclarationOrExpression(): any {
        if ((this.isBindingIdentifier() && !(this.isImplementsClause()))) {
            let id: any = null;
            const saveHasAwait_0 = this.statementHasAwaitIdentifier;
            id = this.createIdentifier(this.isBindingIdentifier());
            this.statementHasAwaitIdentifier = saveHasAwait_0;
            return id;
        }
        return null;
    }

    parseHeritageClauses(isInterface: boolean): any {
        if (this.isHeritageClause()) {
            return this.parseList(ParsingContext.HeritageClauses, (p: GeneratedParser) => { return this.parseHeritageClause(isInterface); });
        }
        return null;
    }

    parseHeritageClause(isInterface: boolean): any {
        let pos = this.nodePos();
        let kind = this.token;
        this.nextToken();
        let parseElement: any = (p: GeneratedParser) => p.parseExpressionWithTypeArguments();
        if (this.isTypeHeritageClause(isInterface, kind)) {
            parseElement = (p: GeneratedParser) => p.parseTypeHeritageClauseElement();
        }
        let types = this.parseDelimitedList(ParsingContext.HeritageClauseElement, parseElement);
        return this.checkJSSyntax(this.finishNode(this.factory.NewHeritageClause(kind, types), pos));
    }

    parseTypeHeritageClauseElement(): any {
        let pos = this.nodePos();
        if (this.isIdentifier()) {
            const state = this.mark();
            let typeName: any = this.parseIdentifier();
            let isEntityName: any = true;
            while (this.token === SyntaxKind.DotToken) {
                this.nextToken();
                if (!(this.tokenIsIdentifierOrKeyword(this.token))) {
                    isEntityName = false;
                    break;
                }
                let right = this.parseRightSideOfDot(true, false, true);
                if (!(this.nodeIsPresent(right))) {
                    isEntityName = false;
                    break;
                }
                typeName = this.finishNode(this.factory.NewQualifiedName(typeName, right), pos);
            }
            if (Boolean(isEntityName)) {
                let typeArguments: any = null;
                if ((this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.LessThanLessThanToken)) {
                    typeArguments = this.tryParseTypeArgumentsInExpression();
                    if ((typeArguments == null && (this.token === SyntaxKind.LessThanToken || this.token === SyntaxKind.LessThanLessThanToken))) {
                        typeArguments = this.parseTypeArguments();
                    }
                }
                switch (this.token) {
                    case SyntaxKind.DotToken:
                    case SyntaxKind.QuestionDotToken:
                    case SyntaxKind.OpenBracketToken:
                    case SyntaxKind.OpenParenToken:
                    case SyntaxKind.NoSubstitutionTemplateLiteral:
                    case SyntaxKind.TemplateHead:
                    case SyntaxKind.LessThanToken:
                    case SyntaxKind.LessThanLessThanToken:
                    {
                    break;
                    }
                    case SyntaxKind.ExclamationToken:
                    {
                    if (this.hasPrecedingLineBreak()) {
                        return this.finishNode(this.factory.NewTypeReferenceNode(typeName, typeArguments), pos);
                    }
                    break;
                    }
                    default: {
                    return this.finishNode(this.factory.NewTypeReferenceNode(typeName, typeArguments), pos);
                    break; }
                }
            }
            this.rewind(state);
        }
        return this.parseExpressionWithTypeArguments();
    }

    parseExpressionWithTypeArguments(): any {
        let pos = this.nodePos();
        let expression = this.parseLeftHandSideExpressionOrHigher();
        if (this.isExpressionWithTypeArguments(expression)) {
            return expression;
        }
        let typeArguments = this.parseTypeArguments();
        return this.finishNode(this.factory.NewExpressionWithTypeArguments(expression, typeArguments), pos);
    }

    parseClassStaticBlockBody(): any {
        let body: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.YieldContext, false);
        this.setContextFlags(NodeFlags.AwaitContext, true);
        body = this.parseBlock(false, null);
        this.contextFlags = saveContextFlags_0;
        return body;
    }

    tryParseConstructorDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        const state = this.mark();
        if ((this.token === SyntaxKind.ConstructorKeyword || (this.token === SyntaxKind.StringLiteral && this.scanner.TokenValue() == "constructor" && this.lookAhead(p => p.nextTokenIsOpenParen())))) {
            this.nextToken();
            let typeParameters = this.parseTypeParameters();
            let parameters = this.parseParameters(ParseFlags.None);
            let returnType = this.parseReturnType(SyntaxKind.ColonToken, false);
            let body = this.parseFunctionBlockOrSemicolon(ParseFlags.None, Diagnostic.X_or_expected);
            return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewConstructorDeclaration(modifiers, typeParameters, parameters, returnType, null, body), pos), jsdoc));
        }
        this.rewind(state);
        return null;
    }

    parsePropertyOrMethodDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let asteriskToken = this.parseOptionalToken(SyntaxKind.AsteriskToken);
        let name = this.parsePropertyName();
        let questionToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
        if ((asteriskToken != null || (this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken))) {
            return this.parseMethodDeclaration(pos, jsdoc, modifiers, asteriskToken, name, questionToken, Diagnostic.X_or_expected);
        }
        return this.parsePropertyDeclaration(pos, jsdoc, modifiers, name, questionToken);
    }

    parseMethodDeclaration(pos: number, jsdoc: number, modifiers: any, asteriskToken: any, name: any, questionToken: any, diagnosticMessage: string): any {
        let signatureFlags: any = (asteriskToken != null ? ParseFlags.Yield : ParseFlags.None) | (this.modifierListHasAsync(modifiers) ? ParseFlags.Await : ParseFlags.None);
        let typeParameters = this.parseTypeParameters();
        let parameters = this.parseParameters(signatureFlags);
        let typeNode = this.parseReturnType(SyntaxKind.ColonToken, false);
        let body = this.parseFunctionBlockOrSemicolon(signatureFlags, diagnosticMessage);
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewMethodDeclaration(modifiers, asteriskToken, name, questionToken, typeParameters, parameters, typeNode, null, body), pos), jsdoc));
    }

    parsePropertyDeclaration(pos: number, jsdoc: number, modifiers: any, name: any, questionToken: any): any {
        let postfixToken: any = questionToken;
        if ((postfixToken == null && !this.hasPrecedingLineBreak())) {
            postfixToken = this.parseOptionalToken(SyntaxKind.ExclamationToken);
        }
        let typeNode = this.parseTypeAnnotation();
        let initializer: any;
        { const _savedCtx = this.contextFlags;
        this.setContextFlags((NodeFlags.YieldContext | NodeFlags.AwaitContext) | NodeFlags.DisallowInContext, false);
        initializer = this.parseInitializer();
        this.contextFlags = _savedCtx; }
        this.parseSemicolonAfterPropertyName(name, typeNode, initializer);
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewPropertyDeclaration(modifiers, name, postfixToken, typeNode, initializer), pos), jsdoc));
    }

    parseModuleDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let keyword: any = SyntaxKind.ModuleKeyword;
        if (this.token === SyntaxKind.GlobalKeyword) {
            return this.parseAmbientExternalModuleDeclaration(pos, jsdoc, modifiers);
        }
        else {
            if (this.parseOptional(SyntaxKind.NamespaceKeyword)) {
                keyword = SyntaxKind.NamespaceKeyword;
            }
            else {
                this.parseExpected(SyntaxKind.ModuleKeyword);
                if (this.token === SyntaxKind.StringLiteral) {
                    return this.parseAmbientExternalModuleDeclaration(pos, jsdoc, modifiers);
                }
            }
        }
        return this.parseModuleOrNamespaceDeclaration(pos, jsdoc, modifiers, false, keyword);
    }

    parseAmbientExternalModuleDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let name: any = null;
        let keyword: any = SyntaxKind.ModuleKeyword;
        let result: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        if (this.token === SyntaxKind.GlobalKeyword) {
            name = this.parseIdentifier();
            keyword = SyntaxKind.GlobalKeyword;
        }
        else {
            name = this.parseLiteralExpression();
        }
        let attributes: any = null;
        if ((keyword == SyntaxKind.ModuleKeyword && this.parseOptional(SyntaxKind.WithKeyword))) {
            attributes = this.parseTypeLiteral();
        }
        let body: any = null;
        if (this.token === SyntaxKind.OpenBraceToken) {
            body = this.parseModuleBlock();
        }
        else {
            this.parseSemicolon();
        }
        result = this.withJSDoc(this.finishNode(this.factory.NewModuleDeclaration(modifiers, keyword, name, attributes, body), pos), jsdoc);
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return result;
    }

    parseImportEqualsDeclaration(pos: number, jsdoc: number, modifiers: any, identifier: any, isTypeOnly: boolean): any {
        this.parseExpected(SyntaxKind.EqualsToken);
        let moduleReference = this.parseModuleReference();
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewImportEqualsDeclaration(modifiers, isTypeOnly, identifier, moduleReference), pos), jsdoc);
    }

    parseExternalModuleReference(): any {
        let result: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.RequireKeyword);
        this.parseExpected(SyntaxKind.OpenParenToken);
        let expression = this.parseModuleSpecifier();
        this.parseExpected(SyntaxKind.CloseParenToken);
        result = this.finishNode(this.factory.NewExternalModuleReference(expression), pos);
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return result;
    }

    tryParseImportClause(identifier: any, pos: number, phaseModifier: number, skipJSDocLeadingAsterisks: boolean): any {
        if ((identifier != null || (this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.OpenBraceToken))) {
            let importClause = this.parseImportClause(identifier, pos, phaseModifier, skipJSDocLeadingAsterisks);
            this.parseExpected(SyntaxKind.FromKeyword);
            return importClause;
        }
        if ((phaseModifier == SyntaxKind.DeferKeyword || phaseModifier == SyntaxKind.SourceKeyword)) {
            return this.finishNode(this.factory.NewImportClause(phaseModifier, null, null), pos);
        }
        return null;
    }

    parseImportClause(identifier: any, pos: number, phaseModifier: number, skipJSDocLeadingAsterisks: boolean): any {
        let namedBindings: any = null;
        let result: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        if ((identifier == null || this.parseOptional(SyntaxKind.CommaToken))) {
            if (Boolean(skipJSDocLeadingAsterisks)) {
                this.scanner.SetSkipJSDocLeadingAsterisks(true);
            }
            if (this.token === SyntaxKind.AsteriskToken) {
                namedBindings = this.parseNamespaceImport();
            }
            else {
                namedBindings = this.parseNamedImports();
            }
            if (Boolean(skipJSDocLeadingAsterisks)) {
                this.scanner.SetSkipJSDocLeadingAsterisks(false);
            }
        }
        result = this.finishNode(this.factory.NewImportClause(phaseModifier, identifier, namedBindings), pos);
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return result;
    }

    parseImportSpecifier(): any {
        let pos = this.nodePos();
        let [isTypeOnly, propertyName, name] = this.parseImportOrExportSpecifier(SyntaxKind.ImportSpecifier);
        let identifierName: any = null;
        if (name.Kind === SyntaxKind.Identifier) {
            identifierName = name;
        }
        else {
            this.parseErrorAtRange(this.skipRangeTrivia(name.Loc), Diagnostic.Identifier_expected);
            identifierName = this.newIdentifier("");
            this.finishNode(identifierName, name.Pos());
        }
        return this.checkJSSyntax(this.finishNode(this.factory.NewImportSpecifier(isTypeOnly, propertyName, identifierName), pos));
    }

    tryParseImportAttributes(): any {
        if ((this.token === SyntaxKind.WithKeyword || (this.token === SyntaxKind.AssertKeyword && !this.hasPrecedingLineBreak()))) {
            if (this.token === SyntaxKind.AssertKeyword) {
                this.parseErrorAtCurrentToken(Diagnostic.Import_assertions_have_been_replaced_by_import_attributes_Use_with_instead_of_assert);
            }
            return this.parseImportAttributes(this.token, false);
        }
        return null;
    }

    parseExportAssignment(pos: number, jsdoc: number, modifiers: any): any {
        let isExportEquals: any = false;
        let expression: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.AwaitContext, true);
        const saveHasAwait_1 = this.statementHasAwaitIdentifier;
        if (this.parseOptional(SyntaxKind.EqualsToken)) {
            isExportEquals = true;
        }
        else {
            this.parseExpected(SyntaxKind.DefaultKeyword);
        }
        expression = this.parseAssignmentExpressionOrHigher();
        this.parseSemicolon();
        this.statementHasAwaitIdentifier = saveHasAwait_1;
        this.contextFlags = saveContextFlags_0;
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewExportAssignment(modifiers, isExportEquals, null, expression), pos), jsdoc));
    }

    parseNamespaceExportDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.AsKeyword);
        this.parseExpected(SyntaxKind.NamespaceKeyword);
        let name: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        name = this.parseIdentifier();
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        this.parseSemicolon();
        return this.withJSDoc(this.finishNode(this.factory.NewNamespaceExportDeclaration(modifiers, name), pos), jsdoc);
    }

    parseExportDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let exportClause: any = null;
        let moduleSpecifier: any = null;
        let attributes: any = null;
        let isTypeOnly: any = false;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.AwaitContext, true);
        const saveHasAwait_1 = this.statementHasAwaitIdentifier;
        isTypeOnly = this.parseOptional(SyntaxKind.TypeKeyword);
        let namespaceExportPos = this.nodePos();
        if (this.parseOptional(SyntaxKind.AsteriskToken)) {
            if (this.parseOptional(SyntaxKind.AsKeyword)) {
                exportClause = this.parseNamespaceExport(namespaceExportPos);
            }
            this.parseExpected(SyntaxKind.FromKeyword);
            moduleSpecifier = this.parseModuleSpecifier();
        }
        else {
            exportClause = this.parseNamedExports();
            if ((this.token === SyntaxKind.FromKeyword || (this.token === SyntaxKind.StringLiteral && !this.hasPrecedingLineBreak()))) {
                this.parseExpected(SyntaxKind.FromKeyword);
                moduleSpecifier = this.parseModuleSpecifier();
            }
        }
        if ((moduleSpecifier != null && (this.token === SyntaxKind.WithKeyword || this.token === SyntaxKind.AssertKeyword) && !this.hasPrecedingLineBreak())) {
            if (this.token === SyntaxKind.AssertKeyword) {
                this.parseErrorAtCurrentToken(Diagnostic.Import_assertions_have_been_replaced_by_import_attributes_Use_with_instead_of_assert);
            }
            attributes = this.parseImportAttributes(this.token, false);
        }
        this.parseSemicolon();
        this.statementHasAwaitIdentifier = saveHasAwait_1;
        this.contextFlags = saveContextFlags_0;
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewExportDeclaration(modifiers, isTypeOnly, exportClause, moduleSpecifier, attributes), pos), jsdoc));
    }

    parseExportSpecifier(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let [isTypeOnly, propertyName, name] = this.parseImportOrExportSpecifier(SyntaxKind.ExportSpecifier);
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewExportSpecifier(isTypeOnly, propertyName, name), pos), jsdoc));
    }

    parseModifiersEx(allowDecorators: boolean, permitConstAsModifier: boolean, stopOnStartOfClassStaticBlock: boolean): any {
        if ((!(this.isModifierKind(this.token)) && (!(Boolean(allowDecorators)) || this.token !== SyntaxKind.AtToken) && (!(Boolean(permitConstAsModifier)) || this.token !== SyntaxKind.ConstKeyword))) {
            return null;
        }
        let hasLeadingModifier: any = false;
        let hasTrailingDecorator: any = false;
        let hasTrailingModifier: any = false;
        let hasStaticModifier: any = false;
        let pos = this.nodePos();
        let list: any = makeList(0, 16);
        while (true) {
            if ((Boolean(allowDecorators) && this.token === SyntaxKind.AtToken && !(Boolean(hasTrailingModifier)))) {
                let decorator: any = this.parseDecorator();
                list = append(list, decorator);
                if (Boolean(hasLeadingModifier)) {
                    hasTrailingDecorator = true;
                }
            }
            else {
                let modifier: any = this.tryParseModifier(hasStaticModifier, permitConstAsModifier, stopOnStartOfClassStaticBlock);
                if (modifier == null) {
                    break;
                }
                if (modifier.Kind === SyntaxKind.StaticKeyword) {
                    hasStaticModifier = true;
                }
                list = append(list, modifier);
                if (Boolean(hasTrailingDecorator)) {
                    hasTrailingModifier = true;
                }
                else {
                    hasLeadingModifier = true;
                }
            }
        }
        if (len(list) != 0) {
            return this.newModifierList(textRange(pos, this.nodePos()), [...(list)]);
        }
        return null;
    }

    parseResolutionMode(mode: string, pos: number, end: number): number {
        if (mode == "import") {
            return ModuleKind.ESNext;
        }
        if (mode == "require") {
            return ModuleKind.CommonJS;
        }
        this.parseErrorAtPosition(pos, (end) - (pos), Diagnostic.X_resolution_mode_should_be_either_require_or_import);
        return ModuleKind.None;
    }

    parseDeclaration(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers: any = this.parseModifiersEx(true, false, false);
        let isAmbient: any = (modifiers != null) && some(modifiers.Nodes, isDeclareModifier);
        if (Boolean(isAmbient)) {
            let result: any = null;
            const saveContextFlags_0 = this.contextFlags;
            this.setContextFlags(NodeFlags.Ambient, true);
            result = this.parseDeclarationWorker(pos, jsdoc, modifiers);
            this.contextFlags = saveContextFlags_0;
            return result;
        }
        else {
            return this.parseDeclarationWorker(pos, jsdoc, modifiers);
        }
    }

    parseFunctionDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.FunctionKeyword);
        let asteriskToken = this.parseOptionalToken(SyntaxKind.AsteriskToken);
        let name: any = null;
        if ((modifiers == null || (modifiers.ModifierFlags & ModifierFlags.Default) == 0 || this.isBindingIdentifier())) {
            name = this.parseBindingIdentifier();
        }
        let signatureFlags: any = (asteriskToken != null ? ParseFlags.Yield : ParseFlags.None) | ((modifiers != null) && ((modifiers.ModifierFlags & ModifierFlags.Async) != 0) ? ParseFlags.Await : ParseFlags.None);
        let typeParameters: any = this.parseTypeParameters();
        let parameters: any = null;
        let returnType: any = null;
        let body: any = null;
        const saveContextFlags_0 = this.contextFlags;
        if ((modifiers != null && (modifiers.ModifierFlags & ModifierFlags.Export) != 0)) {
            this.setContextFlags(NodeFlags.AwaitContext, true);
        }
        parameters = this.parseParameters(signatureFlags);
        returnType = this.parseReturnType(SyntaxKind.ColonToken, false);
        body = this.parseFunctionBlockOrSemicolon(signatureFlags, Diagnostic.X_or_expected);
        this.contextFlags = saveContextFlags_0;
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewFunctionDeclaration(modifiers, asteriskToken, name, typeParameters, parameters, returnType, null, body), pos), jsdoc));
    }

    parseClassDeclarationOrExpression(pos: number, jsdoc: number, modifiers: any, kind: number): any {
        let saveHasAwaitIdentifier: any = this.statementHasAwaitIdentifier;
        let name: any = null;
        let typeParameters: any = null;
        let heritageClauses: any = null;
        let members: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.parseExpected(SyntaxKind.ClassKeyword);
        name = this.parseNameOfClassDeclarationOrExpression();
        typeParameters = this.parseTypeParameters();
        if ((modifiers != null && (this.parsingContexts & (1 << ParsingContext.SourceElements)) != 0 && (this.parsingContexts & ((1 << ParsingContext.BlockStatements) | (1 << ParsingContext.SwitchClauseStatements))) == 0 && some(modifiers.Nodes, isExportModifier))) {
            this.setContextFlags(NodeFlags.AwaitContext, true);
        }
        heritageClauses = this.parseHeritageClauses(false);
        if (this.parseExpected(SyntaxKind.OpenBraceToken)) {
            members = this.parseList(ParsingContext.ClassMembers, (p: GeneratedParser) => p.parseClassElement());
            this.parseExpected(SyntaxKind.CloseBraceToken);
        }
        else {
            members = this.createMissingList();
        }
        this.contextFlags = saveContextFlags_0;
        let result: any = null;
        if ((modifiers != null && (this.modifiersToFlags(modifiers.Nodes) & ModifierFlags.Ambient) != 0)) {
            this.statementHasAwaitIdentifier = saveHasAwaitIdentifier;
        }
        if (kind == SyntaxKind.ClassDeclaration) {
            result = this.factory.NewClassDeclaration(modifiers, name, typeParameters, heritageClauses, members);
        }
        else {
            result = this.factory.NewClassExpression(modifiers, name, typeParameters, heritageClauses, members);
        }
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        if ((result.Flags & NodeFlags.JavaScriptFile) != 0) {
            this.checkJSSyntax(result);
            if (heritageClauses != null) {
            }
        }
        return result;
    }

    parseClassElement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        if (this.token === SyntaxKind.SemicolonToken) {
            this.nextToken();
            return this.withJSDoc(this.finishNode(this.factory.NewSemicolonClassElement(), pos), jsdoc);
        }
        let modifiers: any = this.parseModifiersEx(true, true, true);
        if ((this.token === SyntaxKind.StaticKeyword && this.lookAhead(p => p.nextTokenIsOpenBrace()))) {
            return this.parseClassStaticBlockDeclaration(pos, jsdoc, modifiers);
        }
        if (this.parseContextualModifier(SyntaxKind.GetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.GetAccessor, ParseFlags.None);
        }
        if (this.parseContextualModifier(SyntaxKind.SetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.SetAccessor, ParseFlags.None);
        }
        if ((this.token === SyntaxKind.ConstructorKeyword || this.token === SyntaxKind.StringLiteral)) {
            let constructorDeclaration: any = this.tryParseConstructorDeclaration(pos, jsdoc, modifiers);
            if (constructorDeclaration != null) {
                return constructorDeclaration;
            }
        }
        if (this.isIndexSignature()) {
            return this.checkJSSyntax(this.parseIndexSignatureDeclaration(pos, jsdoc, modifiers));
        }
        if ((this.tokenIsIdentifierOrKeyword(this.token) || (this.token === SyntaxKind.StringLiteral || this.token === SyntaxKind.NumericLiteral || this.token === SyntaxKind.BigIntLiteral || this.token === SyntaxKind.AsteriskToken || this.token === SyntaxKind.OpenBracketToken))) {
            let isAmbient: any = (modifiers != null) && some(modifiers.Nodes, isDeclareModifier);
            if (Boolean(isAmbient)) {
                let result: any = null;
                const saveContextFlags_0 = this.contextFlags;
                this.setContextFlags(NodeFlags.Ambient, true);
                result = this.parsePropertyOrMethodDeclaration(pos, jsdoc, modifiers);
                this.contextFlags = saveContextFlags_0;
                return result;
            }
            else {
                return this.parsePropertyOrMethodDeclaration(pos, jsdoc, modifiers);
            }
        }
        if (modifiers != null) {
            this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.Declaration_expected);
            let name = this.createMissingIdentifier();
            return this.parsePropertyDeclaration(pos, jsdoc, modifiers, name, null);
        }
        throw new Error("Should not have attempted to parse class member declaration.");
    }

    parseSemicolonAfterPropertyName(name: any, typeNode: any, initializer: any): void {
        if ((this.token === SyntaxKind.AtToken && !this.hasPrecedingLineBreak())) {
            this.parseErrorAtCurrentToken(Diagnostic.Decorators_must_precede_the_name_and_all_keywords_of_property_declarations);
            return;
        }
        if (this.token === SyntaxKind.OpenParenToken) {
            this.parseErrorAtCurrentToken(Diagnostic.Cannot_start_a_function_call_in_a_type_annotation);
            this.nextToken();
            return;
        }
        if ((typeNode != null && !(this.canParseSemicolon()))) {
            if (initializer != null) {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, this.tokenToString(SyntaxKind.SemicolonToken));
            }
            else {
                this.parseErrorAtCurrentToken(Diagnostic.Expected_for_property_initializer);
            }
            return;
        }
        if (this.tryParseSemicolon()) {
            return;
        }
        if (initializer != null) {
            this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, this.tokenToString(SyntaxKind.SemicolonToken));
            return;
        }
        this.parseErrorForMissingSemicolonAfter(name);
    }

    parseModuleOrNamespaceDeclaration(pos: number, jsdoc: number, modifiers: any, nested: boolean, keyword: number): any {
        let result: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        let name: any = null;
        if (Boolean(nested)) {
            name = this.parseIdentifierName();
        }
        else {
            name = this.parseIdentifier();
        }
        let body: any = null;
        if (this.parseOptional(SyntaxKind.DotToken)) {
            let implicitExport = this.factory.NewModifier(SyntaxKind.ExportKeyword);
            implicitExport.Loc = textRange(this.nodePos(), this.nodePos());
            implicitExport.Flags = NodeFlags.Reparsed;
            let implicitModifiers = this.newModifierList(implicitExport.Loc, [implicitExport]);
            body = this.parseModuleOrNamespaceDeclaration(this.nodePos(), 0, implicitModifiers, true, keyword);
        }
        else {
            body = this.parseModuleBlock();
        }
        result = this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewModuleDeclaration(modifiers, keyword, name, null, body), pos), jsdoc));
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return result;
    }

    parseImportDeclarationOrImportEqualsDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        this.parseExpected(SyntaxKind.ImportKeyword);
        let afterImportPos = this.nodePos();
        let saveHasAwaitIdentifier: any = this.statementHasAwaitIdentifier;
        let phaseModifierCandidate = this.currentImportPhaseModifier();
        let identifier: any = null;
        let phaseModifier: any = SyntaxKind.Unknown;
        if (this.isIdentifier()) {
            if ((this.token === SyntaxKind.TypeKeyword || this.scanner.TokenValue() == "type" || phaseModifierCandidate != SyntaxKind.Unknown)) {
                let idPos = this.nodePos();
                let idText: any = this.scanner.TokenValue();
                this.nextTokenWithoutCheck();
                if ((idText == "type" && (this.token !== SyntaxKind.FromKeyword || (this.isIdentifier() && this.lookAhead(p => p.nextTokenIsFromKeywordOrEqualsToken()))) && (this.isIdentifier() || this.tokenAfterImportDefinitelyProducesImportDeclaration()))) {
                    phaseModifier = SyntaxKind.TypeKeyword;
                    if (this.isIdentifier()) {
                        identifier = this.parseIdentifier();
                    }
                }
                else {
                    if ((phaseModifierCandidate != SyntaxKind.Unknown && this.shouldParseImportPhaseModifier())) {
                        phaseModifier = phaseModifierCandidate;
                        if (this.isIdentifier()) {
                            identifier = this.parseIdentifier();
                        }
                    }
                    else {
                        identifier = this.finishNode(this.newIdentifier(idText), idPos);
                    }
                }
            }
            else {
                identifier = this.parseIdentifier();
            }
        }
        if ((identifier != null && this.tokenAfterImportedIdentifierAllowsImportEqualsDeclaration() && phaseModifier != SyntaxKind.DeferKeyword && phaseModifier != SyntaxKind.SourceKeyword)) {
            let importEquals = this.checkJSSyntax(this.parseImportEqualsDeclaration(pos, jsdoc, modifiers, identifier, phaseModifier == SyntaxKind.TypeKeyword));
            this.statementHasAwaitIdentifier = saveHasAwaitIdentifier;
            return importEquals;
        }
        let importClause: any = this.tryParseImportClause(identifier, afterImportPos, phaseModifier, false);
        this.statementHasAwaitIdentifier = saveHasAwaitIdentifier;
        let moduleSpecifier: any = this.parseModuleSpecifier();
        let attributes: any = this.tryParseImportAttributes();
        this.parseSemicolon();
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewImportDeclaration(modifiers, importClause, moduleSpecifier, attributes), pos), jsdoc));
    }

    currentImportPhaseModifier(): number {
        if (this.scanner.TokenText() == "defer") {
            return SyntaxKind.DeferKeyword;
        }
        if (this.scanner.TokenText() == "source") {
            return SyntaxKind.SourceKeyword;
        }
        return SyntaxKind.Unknown;
    }

    parseImportOrExportSpecifier(kind: number): [boolean, any, any] {
        let isTypeOnly: any = false;
        let propertyName: any = null;
        let name: any = null;
        let canParseAsKeyword: any = true;
        let disallowKeywords: any = kind == SyntaxKind.ImportSpecifier;
        let nameOk: any = false;
        if ((this.token === SyntaxKind.TypeKeyword || (this.token === SyntaxKind.Identifier && this.scanner.TokenValue() == "type"))) {
            let typePos = this.identifierPos();
            let typeText: any = this.scanner.TokenValue();
            this.nextTokenWithoutCheck();
            let typeEnd = this.nodePos();
            if (this.token === SyntaxKind.AsKeyword) {
                let firstAsPos = this.identifierPos();
                let firstAsText: any = this.scanner.TokenValue();
                this.nextTokenWithoutCheck();
                let firstAsEnd = this.nodePos();
                if (this.token === SyntaxKind.AsKeyword) {
                    let secondAsPos = this.identifierPos();
                    let secondAsText: any = this.scanner.TokenValue();
                    this.nextTokenWithoutCheck();
                    let secondAsEnd = this.nodePos();
                    if (this.canParseModuleExportName()) {
                        isTypeOnly = true;
                        propertyName = this.finishNodeWithEnd(this.newIdentifier(firstAsText), firstAsPos, firstAsEnd);
                        [name, nameOk] = this.parseModuleExportName(disallowKeywords);
                        canParseAsKeyword = false;
                    }
                    else {
                        propertyName = this.finishNodeWithEnd(this.newIdentifier(typeText), typePos, typeEnd);
                        name = this.finishNodeWithEnd(this.newIdentifier(secondAsText), secondAsPos, secondAsEnd);
                        nameOk = true;
                        canParseAsKeyword = false;
                    }
                }
                else {
                    if (this.canParseModuleExportName()) {
                        propertyName = this.finishNodeWithEnd(this.newIdentifier(typeText), typePos, typeEnd);
                        canParseAsKeyword = false;
                        [name, nameOk] = this.parseModuleExportName(disallowKeywords);
                    }
                    else {
                        isTypeOnly = true;
                        name = this.finishNodeWithEnd(this.newIdentifier(firstAsText), firstAsPos, firstAsEnd);
                        nameOk = true;
                    }
                }
            }
            else {
                if (this.canParseModuleExportName()) {
                    isTypeOnly = true;
                    [name, nameOk] = this.parseModuleExportName(disallowKeywords);
                }
                else {
                    name = this.finishNodeWithEnd(this.newIdentifier(typeText), typePos, typeEnd);
                    nameOk = true;
                }
            }
        }
        else {
            [name, nameOk] = this.parseModuleExportName(disallowKeywords);
        }
        if ((Boolean(canParseAsKeyword) && this.token === SyntaxKind.AsKeyword)) {
            propertyName = name;
            this.parseExpected(SyntaxKind.AsKeyword);
            [name, nameOk] = this.parseModuleExportName(disallowKeywords);
        }
        if (!(Boolean(nameOk))) {
            this.parseErrorAtRange(this.skipRangeTrivia(name.Loc), Diagnostic.Identifier_expected);
        }
        return [isTypeOnly, propertyName, name];
    }

    parseModuleExportName(disallowKeywords: boolean): [any, boolean] {
        let node: any = null;
        let nameOk: any = false;
        nameOk = true;
        if (this.token === SyntaxKind.StringLiteral) {
            return [this.parseLiteralExpression(), nameOk];
        }
        if ((Boolean(disallowKeywords) && this.isKeyword(this.token) && !(this.isIdentifier()))) {
            nameOk = false;
        }
        return [this.parseIdentifierName(), nameOk];
    }

    parseType(): any {
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.TypeExcludesFlags, false);
        let typeNode: any = null;
        if (this.isStartOfFunctionTypeOrConstructorType()) {
            typeNode = this.parseFunctionOrConstructorType();
        }
        else {
            let pos = this.nodePos();
            typeNode = this.parseUnionTypeOrHigher();
            if ((!(this.inDisallowConditionalTypesContext()) && !this.hasPrecedingLineBreak() && this.parseOptional(SyntaxKind.ExtendsKeyword))) {
                let extendsType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, true);
                extendsType = this.parseType();
                this.contextFlags = _savedCtx; }
                this.parseExpected(SyntaxKind.QuestionToken);
                let trueType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
                trueType = this.parseType();
                this.contextFlags = _savedCtx; }
                this.parseExpected(SyntaxKind.ColonToken);
                let falseType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
                falseType = this.parseType();
                this.contextFlags = _savedCtx; }
                typeNode = this.finishNode(this.factory.NewConditionalTypeNode(typeNode, extendsType, trueType, falseType), pos);
            }
        }
        this.contextFlags = saveContextFlags_0;
        return typeNode;
    }

    parseUnionTypeOrHigher(): any {
        return this.parseUnionOrIntersectionType(SyntaxKind.BarToken, (p: GeneratedParser) => p.parseIntersectionTypeOrHigher());
    }

    parseIntersectionTypeOrHigher(): any {
        return this.parseUnionOrIntersectionType(SyntaxKind.AmpersandToken, (p: GeneratedParser) => p.parseTypeOperatorOrHigher());
    }

    parseTypeOperatorOrHigher(): any {
        if ((this.isContextualTypePrefixKeyword(this.token) && this.lookAhead(p => p.nextTokenIsDot()))) {
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
            const _ret = this.parsePostfixTypeOrHigher();
            this.contextFlags = _savedCtx;
            return _ret; }
        }
        let operator = this.token;
        switch (operator) {
            case SyntaxKind.KeyOfKeyword:
            case SyntaxKind.UniqueKeyword:
            case SyntaxKind.ReadonlyKeyword:
            {
            return this.parseTypeOperator(operator);
            break;
            }
            case SyntaxKind.InferKeyword:
            {
            return this.parseInferType();
            break;
            }
        }
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
        const _ret = this.parsePostfixTypeOrHigher();
        this.contextFlags = _savedCtx;
        return _ret; }
    }

    parseTypeOperator(operator: number): any {
        let pos = this.nodePos();
        this.parseExpected(operator);
        let typeNode = this.parseTypeOperatorOrHigher();
        return this.finishNode(this.factory.NewTypeOperatorNode(operator, typeNode), pos);
    }

    parseInferType(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.InferKeyword);
        let typeParameter = this.parseTypeParameterOfInferType();
        return this.finishNode(this.factory.NewInferTypeNode(typeParameter), pos);
    }

    parseTypeParameterOfInferType(): any {
        let pos = this.nodePos();
        let name = this.parseIdentifier();
        let constraint: any = this.tryParseConstraintOfInferType();
        return this.finishNode(this.factory.NewTypeParameterDeclaration(null, name, constraint, null, null), pos);
    }

    parsePostfixTypeOrHigher(): any {
        let [typeNode, _unused1] = this.parsePostfixTypeOrHigherEx(false);
        return typeNode;
    }

    parsePostfixTypeOrHigherEx(deferTrailingQuestion: boolean): [any, boolean] {
        let typeNode: any = null;
        let isOptional: any = false;
        let pos = this.nodePos();
        typeNode = this.parseNonArrayType();
        while (!this.hasPrecedingLineBreak()) {
            switch (this.token) {
                case SyntaxKind.ExclamationToken:
                {
                this.nextToken();
                typeNode = this.finishNode(this.factory.NewJSDocNonNullableType(typeNode), pos);
                break;
                }
                case SyntaxKind.QuestionToken:
                {
                if (this.lookAhead(p => p.nextIsStartOfType())) {
                    return [typeNode, false];
                }
                this.nextToken();
                if ((Boolean(deferTrailingQuestion) && this.token !== SyntaxKind.BarToken && this.token !== SyntaxKind.AmpersandToken && !((this.token === SyntaxKind.ExtendsKeyword && !this.hasPrecedingLineBreak())) && (this.hasPrecedingLineBreak() || (this.token !== SyntaxKind.OpenBracketToken && this.token !== SyntaxKind.ExclamationToken && this.token !== SyntaxKind.QuestionToken)))) {
                    return [typeNode, true];
                }
                typeNode = this.finishNode(this.factory.NewJSDocNullableType(typeNode), pos);
                break;
                }
                case SyntaxKind.OpenBracketToken:
                {
                this.parseExpected(SyntaxKind.OpenBracketToken);
                if (this.isStartOfType(false)) {
                    let indexType = this.parseType();
                    this.parseExpected(SyntaxKind.CloseBracketToken);
                    typeNode = this.finishNode(this.factory.NewIndexedAccessTypeNode(typeNode, indexType), pos);
                }
                else {
                    this.parseExpected(SyntaxKind.CloseBracketToken);
                    typeNode = this.finishNode(this.factory.NewArrayTypeNode(typeNode), pos);
                }
                break;
                }
                default: {
                return [typeNode, false];
                break; }
            }
        }
        return [typeNode, false];
    }

    parseNonArrayType(): any {
        switch (this.token) {
            case SyntaxKind.AnyKeyword:
            case SyntaxKind.UnknownKeyword:
            case SyntaxKind.StringKeyword:
            case SyntaxKind.NumberKeyword:
            case SyntaxKind.BigIntKeyword:
            case SyntaxKind.SymbolKeyword:
            case SyntaxKind.BooleanKeyword:
            case SyntaxKind.UndefinedKeyword:
            case SyntaxKind.NeverKeyword:
            case SyntaxKind.ObjectKeyword:
            {
            const state = this.mark();
            let keywordTypeNode = this.parseKeywordTypeNode();
            if (this.token !== SyntaxKind.DotToken) {
                return keywordTypeNode;
            }
            this.rewind(state);
            return this.parseTypeReference();
            break;
            }
            case SyntaxKind.AsteriskEqualsToken:
            {
            this.reScanAsteriskEqualsToken();
            }
            case SyntaxKind.AsteriskToken:
            {
            return this.parseJSDocAllType();
            break;
            }
            case SyntaxKind.QuestionQuestionToken:
            {
            this.reScanQuestionToken();
            }
            case SyntaxKind.QuestionToken:
            {
            return this.parseJSDocNullableType();
            break;
            }
            case SyntaxKind.ExclamationToken:
            {
            return this.parseJSDocNonNullableType();
            break;
            }
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            case SyntaxKind.StringLiteral:
            case SyntaxKind.NumericLiteral:
            case SyntaxKind.BigIntLiteral:
            case SyntaxKind.TrueKeyword:
            case SyntaxKind.FalseKeyword:
            case SyntaxKind.NullKeyword:
            {
            return this.parseLiteralTypeNode(false);
            break;
            }
            case SyntaxKind.MinusToken:
            {
            if (this.lookAhead(p => p.nextTokenIsNumericOrBigIntLiteral())) {
                return this.parseLiteralTypeNode(true);
            }
            return this.parseTypeReference();
            break;
            }
            case SyntaxKind.VoidKeyword:
            {
            return this.parseKeywordTypeNode();
            break;
            }
            case SyntaxKind.ThisKeyword:
            {
            let thisKeyword = this.parseThisTypeNode();
            if ((this.token === SyntaxKind.IsKeyword && !this.hasPrecedingLineBreak())) {
                return this.parseThisTypePredicate(thisKeyword);
            }
            return thisKeyword;
            break;
            }
            case SyntaxKind.TypeOfKeyword:
            {
            if (this.lookAhead(p => p.nextIsStartOfTypeOfImportType())) {
                return this.parseImportType();
            }
            return this.parseTypeQuery();
            break;
            }
            case SyntaxKind.OpenBraceToken:
            {
            if (this.lookAhead(p => p.nextIsStartOfMappedType())) {
                return this.parseMappedType();
            }
            return this.parseTypeLiteral();
            break;
            }
            case SyntaxKind.OpenBracketToken:
            {
            return this.parseTupleType();
            break;
            }
            case SyntaxKind.OpenParenToken:
            {
            return this.parseParenthesizedType();
            break;
            }
            case SyntaxKind.ImportKeyword:
            {
            return this.parseImportType();
            break;
            }
            case SyntaxKind.AssertsKeyword:
            {
            if (this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOnSameLine())) {
                return this.parseAssertsTypePredicate();
            }
            return this.parseTypeReference();
            break;
            }
            case SyntaxKind.TemplateHead:
            {
            return this.parseTemplateType();
            break;
            }
            default: {
            return this.parseTypeReference();
            break; }
        }
    }

    parseKeywordTypeNode(): any {
        let pos = this.nodePos();
        let result = this.factory.NewKeywordTypeNode(this.token);
        this.nextToken();
        return this.finishNode(result, pos);
    }

    parseThisTypeNode(): any {
        let pos = this.nodePos();
        this.nextToken();
        return this.finishNode(this.factory.NewThisTypeNode(), pos);
    }

    parseThisTypePredicate(lhs: any): any {
        this.nextToken();
        let typeNode = this.parseType();
        return this.finishNode(this.factory.NewTypePredicateNode(null, lhs, typeNode), lhs.Pos());
    }

    parseJSDocAllType(): any {
        let pos = this.nodePos();
        this.nextToken();
        return this.finishNode(this.factory.NewJSDocAllType(), pos);
    }

    parseJSDocNonNullableType(): any {
        let pos = this.nodePos();
        this.nextToken();
        let typeNode = this.parseTypeOperatorOrHigher();
        return this.finishNode(this.factory.NewJSDocNonNullableType(typeNode), pos);
    }

    parseJSDocNullableType(): any {
        let pos = this.nodePos();
        this.nextToken();
        let typeNode = this.parseTypeOperatorOrHigher();
        return this.finishNode(this.factory.NewJSDocNullableType(typeNode), pos);
    }

    parseTypeReference(): any {
        let pos = this.nodePos();
        let typeName = this.parseEntityNameOfTypeReference();
        let typeArguments = this.parseTypeArgumentsOfTypeReference();
        return this.finishNode(this.factory.NewTypeReferenceNode(typeName, typeArguments), pos);
    }

    parseEntityNameOfTypeReference(): any {
        return this.parseEntityName(true, false, Diagnostic.Type_expected);
    }

    parseTypeArgumentsOfTypeReference(): any {
        if ((!this.hasPrecedingLineBreak() && this.reScanLessThanToken() === SyntaxKind.LessThanToken)) {
            return this.parseTypeArguments();
        }
        return null;
    }

    parseTypeArguments(): any {
        if (this.token === SyntaxKind.LessThanToken) {
            return this.parseBracketedList(ParsingContext.TypeArguments, (p: GeneratedParser) => p.parseType(), SyntaxKind.LessThanToken, SyntaxKind.GreaterThanToken);
        }
        return null;
    }

    parseTypeQuery(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.TypeOfKeyword);
        let entityName = this.parseEntityName(true, true, null);
        let typeArguments: any = null;
        if (!this.hasPrecedingLineBreak()) {
            typeArguments = this.parseTypeArguments();
        }
        return this.finishNode(this.factory.NewTypeQueryNode(entityName, typeArguments), pos);
    }

    parseMappedType(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenBraceToken);
        let readonlyToken: any = null;
        if ((this.token === SyntaxKind.ReadonlyKeyword || this.token === SyntaxKind.PlusToken || this.token === SyntaxKind.MinusToken)) {
            readonlyToken = this.parseTokenNode();
            if (readonlyToken.Kind !== SyntaxKind.ReadonlyKeyword) {
                this.parseExpected(SyntaxKind.ReadonlyKeyword);
            }
        }
        this.parseExpected(SyntaxKind.OpenBracketToken);
        let typeParameter = this.parseMappedTypeParameter();
        let nameType: any = null;
        if (this.parseOptional(SyntaxKind.AsKeyword)) {
            nameType = this.parseType();
        }
        this.parseExpected(SyntaxKind.CloseBracketToken);
        let questionToken: any = null;
        if ((this.token === SyntaxKind.QuestionToken || this.token === SyntaxKind.PlusToken || this.token === SyntaxKind.MinusToken)) {
            questionToken = this.parseTokenNode();
            if (questionToken.Kind !== SyntaxKind.QuestionToken) {
                this.parseExpected(SyntaxKind.QuestionToken);
            }
        }
        let typeNode = this.parseTypeAnnotation();
        this.parseSemicolon();
        let members = this.parseList(ParsingContext.TypeMembers, (p: GeneratedParser) => p.parseTypeMember());
        this.parseExpected(SyntaxKind.CloseBraceToken);
        return this.finishNode(this.factory.NewMappedTypeNode(readonlyToken, typeParameter, nameType, questionToken, typeNode, members), pos);
    }

    parseMappedTypeParameter(): any {
        let pos = this.nodePos();
        let name = this.parseIdentifierName();
        this.parseExpected(SyntaxKind.InKeyword);
        let typeNode = this.parseType();
        return this.finishNode(this.factory.NewTypeParameterDeclaration(null, name, typeNode, null, null), pos);
    }

    parseTypeMember(): any {
        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken)) {
            return this.parseSignatureMember(SyntaxKind.CallSignature);
        }
        if ((this.token === SyntaxKind.NewKeyword && this.lookAhead(p => p.nextTokenIsOpenParenOrLessThan()))) {
            return this.parseSignatureMember(SyntaxKind.ConstructSignature);
        }
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers = this.parseModifiers();
        if (this.parseContextualModifier(SyntaxKind.GetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.GetAccessor, ParseFlags.Type);
        }
        if (this.parseContextualModifier(SyntaxKind.SetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.SetAccessor, ParseFlags.Type);
        }
        if (this.isIndexSignature()) {
            return this.parseIndexSignatureDeclaration(pos, jsdoc, modifiers);
        }
        return this.parsePropertyOrMethodSignature(pos, jsdoc, modifiers);
    }

    parseTypeParameters(): any {
        if (this.token === SyntaxKind.LessThanToken) {
            return this.parseBracketedList(ParsingContext.TypeParameters, (p: GeneratedParser) => p.parseTypeParameter(), SyntaxKind.LessThanToken, SyntaxKind.GreaterThanToken);
        }
        return null;
    }

    parseTypeParameter(): any {
        let pos = this.nodePos();
        let modifiers = this.parseModifiersEx(false, true, false);
        let name = this.parseIdentifier();
        let constraint: any = null;
        let expression: any = null;
        if (this.parseOptional(SyntaxKind.ExtendsKeyword)) {
            if ((this.isStartOfType(false) || !(this.isStartOfExpression()))) {
                constraint = this.parseType();
            }
            else {
                expression = this.parseUnaryExpressionOrHigher();
            }
        }
        let defaultType: any = null;
        if (this.parseOptional(SyntaxKind.EqualsToken)) {
            defaultType = this.parseType();
        }
        return this.finishNode(this.factory.NewTypeParameterDeclaration(modifiers, name, constraint, expression, defaultType), pos);
    }

    parseIndexSignatureDeclaration(pos: number, jsdoc: number, modifiers: any): any {
        let parameters = this.parseBracketedList(ParsingContext.Parameters, (p: GeneratedParser) => p.parseParameter(), SyntaxKind.OpenBracketToken, SyntaxKind.CloseBracketToken);
        let typeNode = this.parseTypeAnnotation();
        this.parseSemicolonAfterTypeMember();
        return this.withJSDoc(this.finishNode(this.factory.NewIndexSignatureDeclaration(modifiers, parameters, typeNode), pos), jsdoc);
    }

    parseTypeLiteral(): any {
        let pos = this.nodePos();
        let members = this.parseObjectTypeMembers();
        return this.finishNode(this.factory.NewTypeLiteralNode(members), pos);
    }

    parseObjectTypeMembers(): any {
        if (this.parseExpected(SyntaxKind.OpenBraceToken)) {
            let members = this.parseList(ParsingContext.TypeMembers, (p: GeneratedParser) => p.parseTypeMember());
            this.parseExpected(SyntaxKind.CloseBraceToken);
            return members;
        }
        return this.createMissingList();
    }

    parseTupleType(): any {
        let pos = this.nodePos();
        let elements = this.parseBracketedList(ParsingContext.TupleElementTypes, (p: GeneratedParser) => p.parseTupleElementNameOrTupleElementType(), SyntaxKind.OpenBracketToken, SyntaxKind.CloseBracketToken);
        return this.finishNode(this.factory.NewTupleTypeNode(elements), pos);
    }

    parseTupleElementNameOrTupleElementType(): any {
        if (this.lookAhead(p => p.scanStartOfNamedTupleElement())) {
            let pos = this.nodePos();
            let jsdoc = this.jsdocScannerInfo();
            let dotDotDotToken = this.parseOptionalToken(SyntaxKind.DotDotDotToken);
            let name = this.parseIdentifierName();
            let questionToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
            this.parseExpected(SyntaxKind.ColonToken);
            let typeNode = this.parseTupleElementType();
            return this.withJSDoc(this.finishNode(this.factory.NewNamedTupleMember(dotDotDotToken, name, questionToken, typeNode), pos), jsdoc);
        }
        return this.parseTupleElementType();
    }

    parseParenthesizedType(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenParenToken);
        let typeNode = this.parseType();
        this.parseExpected(SyntaxKind.CloseParenToken);
        return this.finishNode(this.factory.NewParenthesizedTypeNode(typeNode), pos);
    }

    parseAssertsTypePredicate(): any {
        let pos = this.nodePos();
        let assertsModifier = this.parseExpectedToken(SyntaxKind.AssertsKeyword);
        let parameterName: any = null;
        if (this.token === SyntaxKind.ThisKeyword) {
            parameterName = this.parseThisTypeNode();
        }
        else {
            parameterName = this.parseIdentifier();
        }
        let typeNode: any = null;
        if (this.parseOptional(SyntaxKind.IsKeyword)) {
            typeNode = this.parseType();
        }
        return this.finishNode(this.factory.NewTypePredicateNode(assertsModifier, parameterName, typeNode), pos);
    }

    parseTemplateType(): any {
        let pos = this.nodePos();
        let head = this.parseTemplateHead(false);
        let spans = this.parseTemplateTypeSpans();
        return this.finishNode(this.factory.NewTemplateLiteralTypeNode(head, spans), pos);
    }

    parseTemplateTypeSpan(): any {
        let pos = this.nodePos();
        let typeNode = this.parseType();
        let literal = this.parseLiteralOfTemplateSpan(false);
        return this.finishNode(this.factory.NewTemplateLiteralTypeSpan(typeNode, literal), pos);
    }

    tryParseConstraintOfInferType(): any {
        const state = this.mark();
        if (this.parseOptional(SyntaxKind.ExtendsKeyword)) {
            let constraint: any;
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, true);
            constraint = this.parseType();
            this.contextFlags = _savedCtx; }
            if ((this.inDisallowConditionalTypesContext() || this.token !== SyntaxKind.QuestionToken)) {
                return constraint;
            }
        }
        this.rewind(state);
        return null;
    }

    parseJSDocType(): any {
        this.scanner.SetSkipJSDocLeadingAsterisks(true);
        let pos = this.nodePos();
        let hasDotDotDot = this.parseOptional(SyntaxKind.DotDotDotToken);
        let t = this.parseTypeOrTypePredicate();
        this.scanner.SetSkipJSDocLeadingAsterisks(false);
        if (Boolean(hasDotDotDot)) {
            t = this.finishNode(this.factory.NewJSDocVariadicType(t), pos);
        }
        if (this.token === SyntaxKind.EqualsToken) {
            this.nextToken();
            return this.finishNode(this.factory.NewJSDocOptionalType(t), pos);
        }
        return t;
    }

    parseLiteralTypeNode(negative: boolean): any {
        let pos = this.nodePos();
        if (Boolean(negative)) {
            this.nextToken();
        }
        let expression: any = null;
        if ((this.token === SyntaxKind.TrueKeyword || this.token === SyntaxKind.FalseKeyword || this.token === SyntaxKind.NullKeyword)) {
            expression = this.parseKeywordExpression();
        }
        else {
            expression = this.parseLiteralExpression();
        }
        if (Boolean(negative)) {
            expression = this.finishNode(this.factory.NewPrefixUnaryExpression(SyntaxKind.MinusToken, expression), pos);
        }
        return this.finishNode(this.factory.NewLiteralTypeNode(expression), pos);
    }

    parseEntityName(allowReservedWords: boolean, allowPrivateName: boolean, diagnosticMessage: string): any {
        let pos = this.nodePos();
        let entity: any = null;
        if (Boolean(allowReservedWords)) {
            entity = this.parseIdentifierNameWithDiagnostic(diagnosticMessage);
        }
        else {
            entity = this.parseIdentifierWithDiagnostic(diagnosticMessage, null);
        }
        while (this.parseOptional(SyntaxKind.DotToken)) {
            if (this.token === SyntaxKind.LessThanToken) {
                break;
            }
            let right = this.parseRightSideOfDot(allowReservedWords, allowPrivateName, true);
            entity = this.finishNode(this.factory.NewQualifiedName(entity, right), pos);
        }
        return entity;
    }

    parsePrivateIdentifier(): any {
        let pos = this.nodePos();
        let text = this.scanner.TokenValue();
        this.nextToken();
        return this.finishNode(this.factory.NewPrivateIdentifier(text), pos);
    }

    parseImportAttribute(): any {
        let pos = this.nodePos();
        let name: any = null;
        if (this.tokenIsIdentifierOrKeyword(this.token)) {
            name = this.parseIdentifierName();
        }
        else {
            if (this.token === SyntaxKind.StringLiteral) {
                name = this.parseLiteralExpression();
            }
        }
        if (name != null) {
            this.parseExpected(SyntaxKind.ColonToken);
        }
        else {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_or_string_literal_expected);
        }
        let value = this.parseAssignmentExpressionOrHigher();
        return this.finishNode(this.factory.NewImportAttribute(name, value), pos);
    }

    parseSignatureMember(kind: number): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        if (kind == SyntaxKind.ConstructSignature) {
            this.parseExpected(SyntaxKind.NewKeyword);
        }
        let typeParameters = this.parseTypeParameters();
        let parameters = this.parseParameters(ParseFlags.Type);
        let typeNode = this.parseReturnType(SyntaxKind.ColonToken, true);
        this.parseSemicolonAfterTypeMember();
        let result: any = null;
        if (kind == SyntaxKind.CallSignature) {
            result = this.factory.NewCallSignatureDeclaration(typeParameters, parameters, typeNode);
        }
        else {
            result = this.factory.NewConstructSignatureDeclaration(typeParameters, parameters, typeNode);
        }
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        return result;
    }

    parseParameters(flags: number): any {
        if (this.parseExpected(SyntaxKind.OpenParenToken)) {
            let parameters = this.parseParametersWorker(flags, true);
            this.parseExpected(SyntaxKind.CloseParenToken);
            return parameters;
        }
        return this.createMissingList();
    }

    parseParameter(): any {
        return this.parseParameterEx(false, true);
    }

    parseParameterEx(inOuterAwaitContext: boolean, allowAmbiguity: boolean): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.AwaitContext, inOuterAwaitContext);
        modifiers = this.parseModifiersEx(true, false, false);
        this.contextFlags = saveContextFlags_0;
        if (this.token === SyntaxKind.ThisKeyword) {
            let thisId = this.createIdentifier(true);
            let thisType = this.parseTypeAnnotation();
            let result = this.factory.NewParameterDeclaration(modifiers, null, thisId, null, thisType, null);
            if (modifiers != null) {
                this.parseErrorAtRange(modifiers.Nodes[0].Loc, Diagnostic.Neither_decorators_nor_modifiers_may_be_applied_to_this_parameters);
            }
            this.finishNode(result, pos);
            this.withJSDoc(result, jsdoc);
            return result;
        }
        let dotDotDotToken = this.parseOptionalToken(SyntaxKind.DotDotDotToken);
        if ((!(Boolean(allowAmbiguity)) && !(this.isParameterNameStart()))) {
            return null;
        }
        let paramName = this.parseNameOfParameter(modifiers);
        let questionToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
        let typeNode = this.parseTypeAnnotation();
        let initializer = this.parseInitializer();
        return this.withJSDoc(this.finishNode(this.factory.NewParameterDeclaration(modifiers, dotDotDotToken, paramName, questionToken, typeNode, initializer), pos), jsdoc);
    }

    parseNameOfParameter(modifiers: any): any {
        let name = this.parseIdentifierOrPatternWithDiagnostic(Diagnostic.Private_identifiers_cannot_be_used_as_parameters);
        if ((name.Loc.Len() == 0 && modifiers == null && this.isModifierKind(this.token))) {
            this.nextToken();
        }
        return name;
    }

    parseReturnType(returnToken: number, isType: boolean): any {
        if (this.shouldParseReturnType(returnToken, isType)) {
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
            const _ret = this.parseTypeOrTypePredicate();
            this.contextFlags = _savedCtx;
            return _ret; }
        }
        return null;
    }

    shouldParseReturnType(returnToken: number, isType: boolean): boolean {
        if (returnToken == SyntaxKind.EqualsGreaterThanToken) {
            this.parseExpected(returnToken);
            return true;
        }
        else {
            if (this.parseOptional(SyntaxKind.ColonToken)) {
                return true;
            }
            else {
                if ((Boolean(isType) && this.token === SyntaxKind.EqualsGreaterThanToken)) {
                    this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, this.tokenToString(SyntaxKind.ColonToken));
                    this.nextToken();
                    return true;
                }
            }
        }
        return false;
    }

    parseTypeOrTypePredicate(): any {
        if (this.isIdentifier()) {
            const state = this.mark();
            let pos = this.nodePos();
            let id = this.parseIdentifier();
            if ((this.token === SyntaxKind.IsKeyword && !this.hasPrecedingLineBreak())) {
                this.nextToken();
                let t = this.parseType();
                return this.finishNode(this.factory.NewTypePredicateNode(null, id, t), pos);
            }
            this.rewind(state);
        }
        return this.parseType();
    }

    parseTypeMemberSemicolon(): void {
        if (this.parseOptional(SyntaxKind.CommaToken)) {
            return;
        }
        this.parseSemicolon();
    }

    parseAccessorDeclaration(pos: number, jsdoc: number, modifiers: any, kind: number, flags: number): any {
        let name = this.parsePropertyName();
        let typeParameters = this.parseTypeParameters();
        let parameters = this.parseParameters(ParseFlags.None);
        let returnType = this.parseReturnType(SyntaxKind.ColonToken, false);
        let body = this.parseFunctionBlockOrSemicolon(flags, null);
        let result: any = null;
        if (kind == SyntaxKind.GetAccessor) {
            result = this.factory.NewGetAccessorDeclaration(modifiers, name, typeParameters, parameters, returnType, null, body);
        }
        else {
            result = this.factory.NewSetAccessorDeclaration(modifiers, name, typeParameters, parameters, returnType, null, body);
        }
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        if ((flags & ParseFlags.Type) == 0) {
            this.checkJSSyntax(result);
        }
        return result;
    }

    parsePropertyName(): any {
        let prop: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        prop = this.parsePropertyNameWorker(true);
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return prop;
    }

    parsePropertyNameWorker(allowComputedPropertyNames: boolean): any {
        if ((this.token === SyntaxKind.StringLiteral || this.token === SyntaxKind.NumericLiteral || this.token === SyntaxKind.BigIntLiteral)) {
            return this.parseLiteralExpression();
        }
        if ((Boolean(allowComputedPropertyNames) && this.token === SyntaxKind.OpenBracketToken)) {
            return this.parseComputedPropertyName();
        }
        if (this.token === SyntaxKind.PrivateIdentifier) {
            return this.parsePrivateIdentifier();
        }
        return this.parseIdentifierName();
    }

    parseComputedPropertyName(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenBracketToken);
        let expression = this.parseExpressionAllowIn();
        this.parseExpected(SyntaxKind.CloseBracketToken);
        return this.finishNode(this.factory.NewComputedPropertyName(expression), pos);
    }

    parseFunctionBlockOrSemicolon(flags: number, diagnosticMessage: string): any {
        if (this.token !== SyntaxKind.OpenBraceToken) {
            if ((flags & ParseFlags.Type) != 0) {
                this.parseSemicolonAfterTypeMember();
                return null;
            }
            if (this.canParseSemicolon()) {
                this.parseSemicolon();
                return null;
            }
        }
        return this.parseFunctionBlock(flags, diagnosticMessage);
    }

    parseFunctionBlock(flags: number, diagnosticMessage: string): any {
        let block: any = null;
        const saveContextFlags_0 = this.contextFlags;
        const saveHasAwait_1 = this.statementHasAwaitIdentifier;
        this.setContextFlags(NodeFlags.YieldContext, (flags & ParseFlags.Yield) != 0);
        this.setContextFlags(NodeFlags.AwaitContext, (flags & ParseFlags.Await) != 0);
        this.setContextFlags(NodeFlags.DecoratorContext, false);
        block = this.parseBlock((flags & ParseFlags.IgnoreMissingOpenBrace) != 0, diagnosticMessage);
        this.statementHasAwaitIdentifier = saveHasAwait_1;
        this.contextFlags = saveContextFlags_0;
        return block;
    }

    parsePropertyOrMethodSignature(pos: number, jsdoc: number, modifiers: any): any {
        let name = this.parsePropertyName();
        let questionToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
        let result: any = null;
        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken)) {
            let typeParameters = this.parseTypeParameters();
            let parameters = this.parseParameters(ParseFlags.Type);
            let returnType = this.parseReturnType(SyntaxKind.ColonToken, true);
            result = this.factory.NewMethodSignatureDeclaration(modifiers, name, questionToken, typeParameters, parameters, returnType);
        }
        else {
            let typeNode = this.parseTypeAnnotation();
            let initializer: any = null;
            if (this.token === SyntaxKind.EqualsToken) {
                initializer = this.parseInitializer();
            }
            result = this.factory.NewPropertySignatureDeclaration(modifiers, name, questionToken, typeNode, initializer);
        }
        this.parseSemicolonAfterTypeMember();
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        return result;
    }

    parseTemplateHead(isTaggedTemplate: boolean): any {
        if ((!(Boolean(isTaggedTemplate)) && (this.scanner.TokenFlags() & TokenFlags.IsInvalid) !== 0)) {
            this.reScanTemplateToken(false);
        }
        let pos = this.nodePos();
        let result = this.factory.NewTemplateHead(this.scanner.TokenValue(), this.getTemplateLiteralRawText(2), this.scanner.TokenFlags());
        this.nextToken();
        return this.finishNode(result, pos);
    }

    parseLiteralOfTemplateSpan(isTaggedTemplate: boolean): any {
        if (this.token === SyntaxKind.CloseBraceToken) {
            this.reScanTemplateToken(isTaggedTemplate);
            return this.parseTemplateMiddleOrTail();
        }
        this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, this.tokenToString(SyntaxKind.CloseBraceToken));
        let pos = this.nodePos();
        return this.finishNode(this.factory.NewTemplateTail("", "", TokenFlags.None), pos);
    }

    parseTemplateMiddleOrTail(): any {
        let pos = this.nodePos();
        let result: any = null;
        if (this.token === SyntaxKind.TemplateMiddle) {
            result = this.factory.NewTemplateMiddle(this.scanner.TokenValue(), this.getTemplateLiteralRawText(2), this.scanner.TokenFlags());
        }
        else {
            result = this.factory.NewTemplateTail(this.scanner.TokenValue(), this.getTemplateLiteralRawText(1), this.scanner.TokenFlags());
        }
        this.nextToken();
        return this.finishNode(result, pos);
    }

    parseFunctionOrConstructorType(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers = this.parseModifiersForConstructorType();
        let isConstructorType = this.parseOptional(SyntaxKind.NewKeyword);
        let typeParameters = this.parseTypeParameters();
        let parameters = this.parseParameters(ParseFlags.Type);
        let returnType = this.parseReturnType(SyntaxKind.EqualsGreaterThanToken, false);
        let result: any = null;
        if (Boolean(isConstructorType)) {
            result = this.factory.NewConstructorTypeNode(modifiers, typeParameters, parameters, returnType);
        }
        else {
            result = this.factory.NewFunctionTypeNode(typeParameters, parameters, returnType);
        }
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        return result;
    }

    parseModifiers(): any {
        return this.parseModifiersEx(false, false, false);
    }

    parseDecoratorExpression(): any {
        if ((this.inAwaitContext() && this.token === SyntaxKind.AwaitKeyword)) {
            let pos = this.nodePos();
            let awaitExpression = this.parseIdentifierWithDiagnostic(Diagnostic.Expression_expected, null);
            this.nextToken();
            let memberExpression = this.parseMemberExpressionRest(pos, awaitExpression, true);
            return this.parseCallExpressionRest(pos, memberExpression);
        }
        return this.parseLeftHandSideExpressionOrHigher();
    }

    tryParseModifier(hasSeenStaticModifier: boolean, permitConstAsModifier: boolean, stopOnStartOfClassStaticBlock: boolean): any {
        let pos = this.nodePos();
        let kind = this.token;
        if ((this.token === SyntaxKind.ConstKeyword && Boolean(permitConstAsModifier))) {
            if (!(this.lookAhead(p => p.nextTokenIsOnSameLineAndCanFollowModifier()))) {
                return null;
            }
            else {
                this.nextToken();
            }
        }
        else {
            if ((Boolean(stopOnStartOfClassStaticBlock) && this.token === SyntaxKind.StaticKeyword && this.lookAhead(p => p.nextTokenIsOpenBrace()))) {
                return null;
            }
            else {
                if ((Boolean(hasSeenStaticModifier) && this.token === SyntaxKind.StaticKeyword)) {
                    return null;
                }
                else {
                    if (!(this.parseAnyContextualModifier())) {
                        return null;
                    }
                }
            }
        }
        return this.finishNode(this.factory.NewModifier(kind), pos);
    }

    parseContextualModifier(t: number): boolean {
        if (this.token != t) {
            return false;
        }
        const state = this.mark();
        if (this.nextTokenCanFollowModifier()) {
            return true;
        }
        this.rewind(state);
        return false;
    }

    parseAnyContextualModifier(): boolean {
        if (!(this.isModifierKind(this.token))) {
            return false;
        }
        const state = this.mark();
        if (this.nextTokenCanFollowModifier()) {
            return true;
        }
        this.rewind(state);
        return false;
    }

    parseUnionOrIntersectionTypeRest(pos: number, operator: number, typeNode: any, parseConstituentType: (p: GeneratedParser) => any): any {
        let isUnionType: any = operator == SyntaxKind.BarToken;
        let types: any = makeList(1, 8);
        types[0] = typeNode;
        while (this.parseOptional(operator)) {
            types = append(types, this.parseFunctionOrConstructorTypeToError(isUnionType, parseConstituentType));
        }
        typeNode = this.createUnionOrIntersectionTypeNode(operator, this.newNodeList(textRange(pos, this.nodePos()), [...(types)]));
        this.finishNode(typeNode, pos);
        return typeNode;
    }

    parseUnionOrIntersectionType(operator: number, parseConstituentType: (p: GeneratedParser) => any): any {
        let pos = this.nodePos();
        let isUnionType: any = operator == SyntaxKind.BarToken;
        let hasLeadingOperator = this.parseOptional(operator);
        let typeNode: any = null;
        if (Boolean(hasLeadingOperator)) {
            typeNode = this.parseFunctionOrConstructorTypeToError(isUnionType, parseConstituentType);
        }
        else {
            typeNode = parseConstituentType(this);
        }
        if ((this.token == operator || Boolean(hasLeadingOperator))) {
            return this.parseUnionOrIntersectionTypeRest(pos, operator, typeNode, parseConstituentType);
        }
        return typeNode;
    }

    createUnionOrIntersectionTypeNode(operator: number, types: any): any {
        switch (operator) {
            case SyntaxKind.BarToken:
            {
            return this.factory.NewUnionTypeNode(types);
            break;
            }
            case SyntaxKind.AmpersandToken:
            {
            return this.factory.NewIntersectionTypeNode(types);
            break;
            }
            default: {
            throw new Error("Unhandled case in createUnionOrIntersectionType");
            break; }
        }
    }

    parseImportType(): any {
        this.sourceFlags |= NodeFlags.PossiblyContainsDynamicImport;
        let pos = this.nodePos();
        let isTypeOf = this.parseOptional(SyntaxKind.TypeOfKeyword);
        this.parseExpected(SyntaxKind.ImportKeyword);
        this.parseExpected(SyntaxKind.OpenParenToken);
        let typeNode: any = this.parseType();
        let attributes: any = null;
        if (this.parseOptional(SyntaxKind.CommaToken)) {
            let openBracePosition: any = this.scanner.TokenStart();
            this.parseExpected(SyntaxKind.OpenBraceToken);
            let currentToken = this.token;
            if ((currentToken == SyntaxKind.WithKeyword || currentToken == SyntaxKind.AssertKeyword)) {
                if (currentToken == SyntaxKind.AssertKeyword) {
                    this.parseErrorAtCurrentToken(Diagnostic.Import_assertions_have_been_replaced_by_import_attributes_Use_with_instead_of_assert);
                }
                this.nextToken();
            }
            else {
                this.parseErrorAtCurrentToken(Diagnostic.X_0_expected, this.tokenToString(SyntaxKind.WithKeyword));
            }
            this.parseExpected(SyntaxKind.ColonToken);
            attributes = this.parseImportAttributes(currentToken, true);
            this.parseOptional(SyntaxKind.CommaToken);
            if (!(this.parseExpected(SyntaxKind.CloseBraceToken))) {
                if (this.diagnostics.length != 0) {
                    let lastDiagnostic: any = this.diagnostics[this.diagnostics.length - 1];
                    if (lastDiagnostic.Code() == Diagnostic.X_0_expected.Code()) {
                        let related: any = newDiagnostic(null, textRange(openBracePosition, openBracePosition), Diagnostic.The_parser_expected_to_find_a_1_to_match_the_0_token_here, "{", "}");
                        lastDiagnostic.AddRelatedInfo(related);
                    }
                }
            }
        }
        this.parseExpected(SyntaxKind.CloseParenToken);
        let qualifier: any = null;
        if (this.parseOptional(SyntaxKind.DotToken)) {
            qualifier = this.parseEntityNameOfTypeReference();
        }
        let typeArguments: any = this.parseTypeArgumentsOfTypeReference();
        return this.finishNode(this.factory.NewImportTypeNode(isTypeOf, typeNode, attributes, qualifier, typeArguments), pos);
    }

    parseImportAttributes(token: number, skipKeyword: boolean): any {
        let pos = this.nodePos();
        if (!(Boolean(skipKeyword))) {
            this.parseExpected(token);
        }
        let elements: any = null;
        let multiLine: any = false;
        let openBracePosition: any = this.scanner.TokenStart();
        if (this.parseExpected(SyntaxKind.OpenBraceToken)) {
            multiLine = this.hasPrecedingLineBreak();
            elements = this.parseDelimitedList(ParsingContext.ImportAttributes, (p: GeneratedParser) => p.parseImportAttribute());
            if (!(this.parseExpected(SyntaxKind.CloseBraceToken))) {
                if (this.diagnostics.length != 0) {
                    let lastDiagnostic: any = this.diagnostics[this.diagnostics.length - 1];
                    if (lastDiagnostic.Code() == Diagnostic.X_0_expected.Code()) {
                        let related: any = newDiagnostic(null, textRange(openBracePosition, openBracePosition), Diagnostic.The_parser_expected_to_find_a_1_to_match_the_0_token_here, "{", "}");
                        lastDiagnostic.AddRelatedInfo(related);
                    }
                }
            }
        }
        else {
            elements = this.parseEmptyNodeList();
        }
        return this.finishNode(this.factory.NewImportAttributes(token, elements, multiLine), pos);
    }

    parseTupleElementType(): any {
        let pos = this.nodePos();
        if (this.parseOptional(SyntaxKind.DotDotDotToken)) {
            return this.finishNode(this.factory.NewRestTypeNode(this.parseType()), pos);
        }
        if ((this.isStartOfFunctionTypeOrConstructorType() || this.token === SyntaxKind.BarToken || this.token === SyntaxKind.AmpersandToken || (this.isContextualTypePrefixKeyword(this.token) && !(this.lookAhead(p => p.nextTokenIsDot()))))) {
            return this.parseType();
        }
        let typeNode: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.TypeExcludesFlags, false);
        let isOptional: any = false;
        const saveContextFlags_1 = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
        [typeNode, isOptional] = this.parsePostfixTypeOrHigherEx(true);
        if (Boolean(isOptional)) {
            typeNode = this.finishNode(this.factory.NewOptionalTypeNode(typeNode), pos);
        }
        this.contextFlags = saveContextFlags_1;
        if (!(Boolean(isOptional))) {
            if (this.token === SyntaxKind.AmpersandToken) {
                typeNode = this.parseUnionOrIntersectionTypeRest(pos, SyntaxKind.AmpersandToken, typeNode, (p: GeneratedParser) => p.parseTypeOperatorOrHigher());
            }
            if (this.token === SyntaxKind.BarToken) {
                typeNode = this.parseUnionOrIntersectionTypeRest(pos, SyntaxKind.BarToken, typeNode, (p: GeneratedParser) => p.parseIntersectionTypeOrHigher());
            }
            if ((!(this.inDisallowConditionalTypesContext()) && !this.hasPrecedingLineBreak() && this.parseOptional(SyntaxKind.ExtendsKeyword))) {
                let extendsType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, true);
                extendsType = this.parseType();
                this.contextFlags = _savedCtx; }
                this.parseExpected(SyntaxKind.QuestionToken);
                let trueType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
                trueType = this.parseType();
                this.contextFlags = _savedCtx; }
                this.parseExpected(SyntaxKind.ColonToken);
                let falseType: any;
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowConditionalTypesContext, false);
                falseType = this.parseType();
                this.contextFlags = _savedCtx; }
                typeNode = this.finishNode(this.factory.NewConditionalTypeNode(typeNode, extendsType, trueType, falseType), pos);
            }
        }
        this.contextFlags = saveContextFlags_0;
        return typeNode;
    }

    parseTemplateTypeSpans(): any {
        let pos = this.nodePos();
        let list: any = [];
        while (true) {
            let span: any = this.parseTemplateTypeSpan();
            list = append(list, span);
            if (span.AsTemplateLiteralTypeSpan().Literal.Kind != SyntaxKind.TemplateMiddle) {
                break;
            }
        }
        return this.newNodeList(textRange(pos, this.nodePos()), list);
    }

    parseFunctionOrConstructorTypeToError(isInUnionType: boolean, parseConstituentType: (p: GeneratedParser) => any): any {
        if (this.isStartOfFunctionTypeOrConstructorType()) {
            let typeNode: any = this.parseFunctionOrConstructorType();
            let diagnostic: any = null;
            if (typeNode.Kind === SyntaxKind.FunctionType) {
                diagnostic = (isInUnionType ? Diagnostic.Function_type_notation_must_be_parenthesized_when_used_in_a_union_type : Diagnostic.Function_type_notation_must_be_parenthesized_when_used_in_an_intersection_type);
            }
            else {
                diagnostic = (isInUnionType ? Diagnostic.Constructor_type_notation_must_be_parenthesized_when_used_in_a_union_type : Diagnostic.Constructor_type_notation_must_be_parenthesized_when_used_in_an_intersection_type);
            }
            this.parseErrorAtRange(typeNode.Loc, diagnostic);
            return typeNode;
        }
        return parseConstituentType(this);
    }

    parseModifiersForConstructorType(): any {
        if (this.token === SyntaxKind.AbstractKeyword) {
            let pos = this.nodePos();
            let modifier = this.factory.NewModifier(this.token);
            this.nextToken();
            this.finishNode(modifier, pos);
            return this.newModifierList(modifier.Loc, [modifier]);
        }
        return null;
    }

    parseParametersWorker(flags: number, allowAmbiguity: boolean): any {
        let inAwaitContext: any = (this.contextFlags & NodeFlags.AwaitContext) != 0;
        let parameters: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.YieldContext, (flags & ParseFlags.Yield) != 0);
        this.setContextFlags(NodeFlags.AwaitContext, (flags & ParseFlags.Await) != 0);
        parameters = this.parseDelimitedList(ParsingContext.Parameters, (p: GeneratedParser) => { let parameter = this.parseParameterEx(inAwaitContext, allowAmbiguity); if ((parameter != null && (flags & ParseFlags.Type) == 0)) {     this.checkJSSyntax(parameter); } return parameter; });
        this.contextFlags = saveContextFlags_0;
        return parameters;
    }

    parseExpression(): any {
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.DecoratorContext, false);
        let pos = this.nodePos();
        let expr = this.parseAssignmentExpressionOrHigher();
        while (true) {
            let operatorToken = this.parseOptionalToken(SyntaxKind.CommaToken);
            if (operatorToken == null) {
                break;
            }
            let right = this.parseAssignmentExpressionOrHigher();
            expr = this.makeBinaryExpression(expr, operatorToken, right, pos);
        }
        this.contextFlags = saveContextFlags_0;
        return expr;
    }

    parseExpressionAllowIn(): any {
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext, false);
        const _ret = this.parseExpression();
        this.contextFlags = _savedCtx;
        return _ret; }
    }

    parseAssignmentExpressionOrHigher(): any {
        return this.parseAssignmentExpressionOrHigherWorker(true);
    }

    parseYieldExpression(): any {
        let pos = this.nodePos();
        this.nextToken();
        let result: any = null;
        if ((!this.hasPrecedingLineBreak() && (this.token === SyntaxKind.AsteriskToken || this.isStartOfExpression()))) {
            let asteriskToken = this.parseOptionalToken(SyntaxKind.AsteriskToken);
            let expr = this.parseAssignmentExpressionOrHigher();
            result = this.factory.NewYieldExpression(asteriskToken, expr);
        }
        else {
            result = this.factory.NewYieldExpression(null, null);
        }
        return this.finishNode(result, pos);
    }

    parseUnaryExpressionOrHigher(): any {
        if (this.isUpdateExpression()) {
            let pos = this.nodePos();
            let updateExpression = this.parseUpdateExpression();
            if (this.token === SyntaxKind.AsteriskAsteriskToken) {
                return this.parseBinaryExpressionRest(binaryOperatorPrecedence[this.token], updateExpression, pos);
            }
            return updateExpression;
        }
        let unaryOperator = this.token;
        let simpleUnaryExpression = this.parseSimpleUnaryExpression();
        if (this.token === SyntaxKind.AsteriskAsteriskToken) {
            this.reportInvalidExponentiationLeftOperand(simpleUnaryExpression, unaryOperator);
        }
        return simpleUnaryExpression;
    }

    parseUpdateExpression(): any {
        let pos = this.nodePos();
        if ((this.token === SyntaxKind.PlusPlusToken || this.token === SyntaxKind.MinusMinusToken)) {
            let operator = this.token;
            this.nextToken();
            let operand = this.parseLeftHandSideExpressionOrHigher();
            return this.finishNode(this.factory.NewPrefixUnaryExpression(operator, operand), pos);
        }
        else {
            if ((this.jsx && this.token === SyntaxKind.LessThanToken && this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOrGreaterThan()))) {
                return this.parseJsxElementOrSelfClosingElementOrFragment(true, -1, null, false);
            }
        }
        let expression = this.parseLeftHandSideExpressionOrHigher();
        if (((this.token === SyntaxKind.PlusPlusToken || this.token === SyntaxKind.MinusMinusToken) && !this.hasPrecedingLineBreak())) {
            let operator = this.token;
            this.nextToken();
            return this.finishNode(this.factory.NewPostfixUnaryExpression(expression, operator), pos);
        }
        return expression;
    }

    parseSimpleUnaryExpression(): any {
        switch (this.token) {
            case SyntaxKind.PlusToken:
            case SyntaxKind.MinusToken:
            case SyntaxKind.TildeToken:
            case SyntaxKind.ExclamationToken:
            {
            return this.parsePrefixUnaryExpression();
            break;
            }
            case SyntaxKind.DeleteKeyword:
            {
            return this.parseDeleteExpression();
            break;
            }
            case SyntaxKind.TypeOfKeyword:
            {
            return this.parseTypeOfExpression();
            break;
            }
            case SyntaxKind.VoidKeyword:
            {
            return this.parseVoidExpression();
            break;
            }
            case SyntaxKind.LessThanToken:
            {
            if (this.jsx) {
                return this.parseJsxElementOrSelfClosingElementOrFragment(true, -1, null, true);
            }
            return this.parseTypeAssertion();
            break;
            }
            case SyntaxKind.AwaitKeyword:
            {
            if (this.isAwaitExpression()) {
                return this.parseAwaitExpression();
            }
            }
            default: {
            return this.parseUpdateExpression();
            break; }
        }
    }

    parsePrefixUnaryExpression(): any {
        let pos = this.nodePos();
        let operator = this.token;
        this.nextToken();
        let operand = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewPrefixUnaryExpression(operator, operand), pos);
    }

    parseDeleteExpression(): any {
        let pos = this.nodePos();
        this.nextToken();
        let expr = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewDeleteExpression(expr), pos);
    }

    parseTypeOfExpression(): any {
        let pos = this.nodePos();
        this.nextToken();
        let expr = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewTypeOfExpression(expr), pos);
    }

    parseVoidExpression(): any {
        let pos = this.nodePos();
        this.nextToken();
        let expr = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewVoidExpression(expr), pos);
    }

    parseAwaitExpression(): any {
        let pos = this.nodePos();
        this.nextToken();
        let expr = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewAwaitExpression(expr), pos);
    }

    parseTypeAssertion(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.LessThanToken);
        let typeNode = this.parseType();
        this.parseExpected(SyntaxKind.GreaterThanToken);
        let expression = this.parseSimpleUnaryExpression();
        return this.finishNode(this.factory.NewTypeAssertion(typeNode, expression), pos);
    }

    parsePrimaryExpression(): any {
        switch (this.token) {
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            {
            if ((this.scanner.TokenFlags() & TokenFlags.IsInvalid) !== 0) {
                this.reScanTemplateToken(false);
            }
            }
            case SyntaxKind.NumericLiteral:
            case SyntaxKind.BigIntLiteral:
            case SyntaxKind.StringLiteral:
            {
            return this.parseLiteralExpression();
            break;
            }
            case SyntaxKind.ThisKeyword:
            case SyntaxKind.SuperKeyword:
            case SyntaxKind.NullKeyword:
            case SyntaxKind.TrueKeyword:
            case SyntaxKind.FalseKeyword:
            {
            return this.parseKeywordExpression();
            break;
            }
            case SyntaxKind.OpenParenToken:
            {
            return this.parseParenthesizedExpression();
            break;
            }
            case SyntaxKind.OpenBracketToken:
            {
            return this.parseArrayLiteralExpression();
            break;
            }
            case SyntaxKind.OpenBraceToken:
            {
            return this.parseObjectLiteralExpression();
            break;
            }
            case SyntaxKind.AsyncKeyword:
            {
            if (!(this.lookAhead(p => p.nextTokenIsFunctionKeywordOnSameLine()))) {
                break;
            }
            return this.parseFunctionExpression();
            break;
            }
            case SyntaxKind.AtToken:
            {
            return this.parseDecoratedExpression();
            break;
            }
            case SyntaxKind.ClassKeyword:
            {
            return this.parseClassExpression();
            break;
            }
            case SyntaxKind.FunctionKeyword:
            {
            return this.parseFunctionExpression();
            break;
            }
            case SyntaxKind.NewKeyword:
            {
            return this.parseNewExpressionOrNewDotTarget();
            break;
            }
            case SyntaxKind.SlashToken:
            case SyntaxKind.SlashEqualsToken:
            {
            if (this.reScanSlashToken() === SyntaxKind.RegularExpressionLiteral) {
                return this.parseLiteralExpression();
            }
            break;
            }
            case SyntaxKind.TemplateHead:
            {
            return this.parseTemplateExpression(false);
            break;
            }
            case SyntaxKind.PrivateIdentifier:
            {
            return this.parsePrivateIdentifier();
            break;
            }
        }
        return this.parseIdentifierWithDiagnostic(Diagnostic.Expression_expected, null);
    }

    parseParenthesizedExpression(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        this.parseExpected(SyntaxKind.OpenParenToken);
        let expression = this.parseExpressionAllowIn();
        this.parseExpected(SyntaxKind.CloseParenToken);
        return this.withJSDoc(this.finishNode(this.factory.NewParenthesizedExpression(expression), pos), jsdoc);
    }

    parseArrayLiteralExpression(): any {
        let pos = this.nodePos();
        let multiLine: any = false;
        let elements: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenBracketToken);
        multiLine = this.hasPrecedingLineBreak();
        elements = this.parseDelimitedList(ParsingContext.ArrayLiteralMembers, (p: GeneratedParser) => p.parseArgumentOrArrayLiteralElement());
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenBracketToken, SyntaxKind.CloseBracketToken, openParsed, openPos);
        return this.finishNode(this.factory.NewArrayLiteralExpression(elements, multiLine), pos);
    }

    parseObjectLiteralExpression(): any {
        let pos = this.nodePos();
        let multiLine: any = false;
        let properties: any = null;
        const openPos = this.scanner.TokenStart();
        const openParsed = this.parseExpected(SyntaxKind.OpenBraceToken);
        multiLine = this.hasPrecedingLineBreak();
        properties = this.parseDelimitedList(ParsingContext.ObjectLiteralMembers, (p: GeneratedParser) => p.parseObjectLiteralElement());
        this.parseExpectedMatchingBrackets(SyntaxKind.OpenBraceToken, SyntaxKind.CloseBraceToken, openParsed, openPos);
        return this.finishNode(this.factory.NewObjectLiteralExpression(properties, multiLine), pos);
    }

    parseJsxAttributes(): any {
        let pos = this.nodePos();
        let attrs = this.parseList(ParsingContext.JsxAttributes, (p: GeneratedParser) => p.parseJsxAttribute());
        return this.finishNode(this.factory.NewJsxAttributes(attrs), pos);
    }

    parseJsxAttribute(): any {
        if (this.token === SyntaxKind.OpenBraceToken) {
            return this.parseJsxSpreadAttribute();
        }
        let pos = this.nodePos();
        let name = this.parseJsxAttributeName();
        let initializer = this.parseJsxAttributeValue();
        return this.finishNode(this.factory.NewJsxAttribute(name, initializer), pos);
    }

    parseJsxSpreadAttribute(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.OpenBraceToken);
        this.parseExpected(SyntaxKind.DotDotDotToken);
        let expression = this.parseExpression();
        this.parseExpected(SyntaxKind.CloseBraceToken);
        return this.finishNode(this.factory.NewJsxSpreadAttribute(expression), pos);
    }

    parseJsxAttributeName(): any {
        let pos = this.nodePos();
        this.scanJsxIdentifier();
        let attrName = this.parseJsxIdentifierName();
        if (this.parseOptional(SyntaxKind.ColonToken)) {
            this.scanJsxIdentifier();
            let name = this.parseJsxIdentifierName();
            return this.finishNode(this.factory.NewJsxNamespacedName(attrName, name), pos);
        }
        return attrName;
    }

    parseJsxClosingFragment(inExpressionContext: boolean): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.LessThanSlashToken);
        if (this.parseExpected(SyntaxKind.GreaterThanToken, Diagnostic.Expected_corresponding_closing_tag_for_JSX_fragment, false)) {
            if (Boolean(inExpressionContext)) {
                this.nextToken();
            }
            else {
                this.scanJsxText();
            }
        }
        return this.finishNode(this.factory.NewJsxClosingFragment(), pos);
    }

    parseSimpleArrowFunctionExpression(pos: number, identifier: any, allowReturnTypeInArrowFunction: boolean, jsdoc: number, asyncModifier: any): any {
        let parameter = this.finishNode(this.factory.NewParameterDeclaration(null, null, identifier, null, null, null), identifier.Pos());
        let parameters = this.newNodeList(parameter.Loc, [parameter]);
        let equalsGreaterThanToken = this.parseExpectedToken(SyntaxKind.EqualsGreaterThanToken);
        let body = this.parseArrowFunctionExpressionBody(asyncModifier != null, allowReturnTypeInArrowFunction);
        return this.withJSDoc(this.finishNode(this.factory.NewArrowFunction(asyncModifier, null, parameters, null, null, equalsGreaterThanToken, body), pos), jsdoc);
    }

    parseConditionalExpressionRest(leftOperand: any, pos: number, allowReturnTypeInArrowFunction: boolean): any {
        let questionToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
        if (questionToken == null) {
            return leftOperand;
        }
        let trueExpression: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext, false);
        trueExpression = this.parseAssignmentExpressionOrHigherWorker(false);
        this.contextFlags = saveContextFlags_0;
        let colonToken = this.parseExpectedToken(SyntaxKind.ColonToken);
        let falseExpression: any = null;
        if (this.nodeIsPresent(colonToken)) {
            falseExpression = this.parseAssignmentExpressionOrHigherWorker(allowReturnTypeInArrowFunction);
        }
        else {
            falseExpression = this.createMissingIdentifier();
        }
        return this.finishNode(this.factory.NewConditionalExpression(leftOperand, questionToken, trueExpression, colonToken, falseExpression), pos);
    }

    parseBinaryExpressionOrHigher(precedence: number): any {
        let pos = this.nodePos();
        let leftOperand = this.parseUnaryExpressionOrHigher();
        return this.parseBinaryExpressionRest(precedence, leftOperand, pos);
    }

    parseJsxText(): any {
        let pos = this.nodePos();
        let result = this.factory.NewJsxText(this.scanner.TokenValue(), this.token == SyntaxKind.JsxTextAllWhiteSpaces);
        this.scanJsxText();
        return this.finishNode(result, pos);
    }

    parseJsxExpression(inExpressionContext: boolean): any {
        let pos = this.nodePos();
        if (!(this.parseExpected(SyntaxKind.OpenBraceToken))) {
            return null;
        }
        let dotDotDotToken: any = null;
        let expression: any = null;
        if (this.token !== SyntaxKind.CloseBraceToken) {
            if (!(Boolean(inExpressionContext))) {
                dotDotDotToken = this.parseOptionalToken(SyntaxKind.DotDotDotToken);
            }
            expression = this.parseExpression();
        }
        if (Boolean(inExpressionContext)) {
            this.parseExpected(SyntaxKind.CloseBraceToken);
        }
        else {
            if (this.parseExpectedWithoutAdvancing(SyntaxKind.CloseBraceToken)) {
                this.scanJsxText();
            }
        }
        return this.finishNode(this.factory.NewJsxExpression(dotDotDotToken, expression), pos);
    }

    parseJsxClosingElement(open: any, inExpressionContext: boolean): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.LessThanSlashToken);
        let tagName = this.parseJsxElementName();
        if (this.parseExpectedWithDiagnostic(SyntaxKind.GreaterThanToken, null, false)) {
            if ((Boolean(inExpressionContext) || !(this.tagNamesAreEquivalent(open.TagName(), tagName)))) {
                this.nextToken();
            }
            else {
                this.scanJsxText();
            }
        }
        return this.finishNode(this.factory.NewJsxClosingElement(tagName), pos);
    }

    parseJsxOpeningOrSelfClosingElementOrOpeningFragment(inExpressionContext: boolean): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.LessThanToken);
        if (this.token === SyntaxKind.GreaterThanToken) {
            this.scanJsxText();
            return this.finishNode(this.factory.NewJsxOpeningFragment(), pos);
        }
        let tagName = this.parseJsxElementName();
        let typeArguments: any = null;
        if ((this.contextFlags & NodeFlags.JavaScriptFile) == 0) {
            typeArguments = this.parseTypeArguments();
        }
        let attributes = this.parseJsxAttributes();
        let result: any = null;
        if (this.token === SyntaxKind.GreaterThanToken) {
            this.scanJsxText();
            result = this.factory.NewJsxOpeningElement(tagName, typeArguments, attributes);
        }
        else {
            this.parseExpected(SyntaxKind.SlashToken);
            if (this.parseExpectedWithoutAdvancing(SyntaxKind.GreaterThanToken)) {
                if (Boolean(inExpressionContext)) {
                    this.nextToken();
                }
                else {
                    this.scanJsxText();
                }
            }
            result = this.factory.NewJsxSelfClosingElement(tagName, typeArguments, attributes);
        }
        return this.finishNode(result, pos);
    }

    parseJsxElementName(): any {
        let pos = this.nodePos();
        let initialExpression = this.parseJsxTagName();
        if (this.isJsxNamespacedName(initialExpression)) {
            return initialExpression;
        }
        let expression: any = initialExpression;
        while (this.parseOptional(SyntaxKind.DotToken)) {
            let right = this.parseRightSideOfDot(true, false, false);
            expression = this.finishNode(this.factory.NewPropertyAccessExpression(expression, null, right, NodeFlags.None), pos);
        }
        return expression;
    }

    parseJsxTagName(): any {
        let pos = this.nodePos();
        this.scanJsxIdentifier();
        if ((this.token === SyntaxKind.ThisKeyword && !(this.scanner.HasUnicodeEscape()) && !(this.scanner.HasExtendedUnicodeEscape()))) {
            this.nextToken();
            let thisEnd = this.nodePos();
            if (this.parseOptional(SyntaxKind.ColonToken)) {
                let tagName = this.finishNodeWithEnd(this.newIdentifier("this"), pos, thisEnd);
                this.scanJsxIdentifier();
                let name = this.parseJsxIdentifierName();
                return this.finishNode(this.factory.NewJsxNamespacedName(tagName, name), pos);
            }
            return this.finishNode(this.factory.NewKeywordExpression(SyntaxKind.ThisKeyword), pos);
        }
        let isThis: any = this.token == SyntaxKind.ThisKeyword;
        let tagName = this.parseJsxIdentifierName();
        if (this.parseOptional(SyntaxKind.ColonToken)) {
            this.scanJsxIdentifier();
            let name = this.parseJsxIdentifierName();
            return this.finishNode(this.factory.NewJsxNamespacedName(tagName, name), pos);
        }
        if (Boolean(isThis)) {
            return this.finishNode(this.factory.NewKeywordExpression(SyntaxKind.ThisKeyword), pos);
        }
        return tagName;
    }

    parseJsxIdentifierName(): any {
        if (this.token === SyntaxKind.PrivateIdentifier) {
            this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
            this.nextToken();
            return this.createMissingIdentifier();
        }
        return this.parseIdentifierNameErrorOnUnicodeEscapeSequence();
    }

    parseJsxAttributeValue(): any {
        if (this.token === SyntaxKind.EqualsToken) {
            if (this.scanJsxAttributeValue() == SyntaxKind.StringLiteral) {
                return this.parseLiteralExpression();
            }
            if (this.token === SyntaxKind.OpenBraceToken) {
                return this.parseJsxExpression(true);
            }
            if (this.token === SyntaxKind.LessThanToken) {
                return this.parseJsxElementOrSelfClosingElementOrFragment(true, -1, null, true);
            }
            this.parseErrorAtCurrentToken(Diagnostic.X_or_JSX_element_expected);
        }
        return null;
    }

    parseLeftHandSideExpressionOrHigher(): any {
        let pos = this.nodePos();
        let expression: any = null;
        if (this.token === SyntaxKind.ImportKeyword) {
            if (this.lookAhead(p => p.nextTokenIsOpenParenOrLessThan())) {
                this.sourceFlags |= NodeFlags.PossiblyContainsDynamicImport;
                expression = this.parseKeywordExpression();
            }
            else {
                if (this.lookAhead(p => p.nextTokenIsDot())) {
                    this.nextToken();
                    this.nextToken();
                    let metaName = this.parseImportMetaPropertyName();
                    expression = this.finishNode(this.factory.NewMetaProperty(SyntaxKind.ImportKeyword, metaName), pos);
                    if (this.isImportPhaseMetaProperty(expression)) {
                        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken)) {
                            this.sourceFlags |= NodeFlags.PossiblyContainsDynamicImport;
                        }
                    }
                    else {
                        this.sourceFlags |= NodeFlags.PossiblyContainsImportMeta;
                    }
                }
                else {
                    expression = this.parsePrimaryExpression();
                }
            }
        }
        else {
            if (this.token === SyntaxKind.SuperKeyword) {
                expression = this.parseSuperExpression();
            }
            else {
                expression = this.parsePrimaryExpression();
            }
        }
        return this.parseCallExpressionRest(pos, expression);
    }

    parseImportMetaPropertyName(): any {
        switch (this.token) {
            case SyntaxKind.DeferKeyword:
            case SyntaxKind.SourceKeyword:
            {
            if (this.currentImportPhaseModifier() == SyntaxKind.Unknown) {
                this.parseErrorAtCurrentToken(Diagnostic.Keywords_cannot_contain_escape_characters);
            }
            break;
            }
        }
        return this.parseIdentifierName();
    }

    tryParseTypeArgumentsInExpression(): any {
        if (((this.contextFlags & NodeFlags.JavaScriptFile) != 0 || (this.token !== SyntaxKind.LessThanToken && this.token !== SyntaxKind.LessThanLessThanToken))) {
            return null;
        }
        const state = this.mark();
        if (this.reScanLessThanToken() === SyntaxKind.LessThanToken) {
            this.nextToken();
            let typeArguments = this.parseDelimitedList(ParsingContext.TypeArguments, (p: GeneratedParser) => p.parseType());
            if (this.reScanGreaterThanToken() === SyntaxKind.GreaterThanToken) {
                this.nextToken();
                if (this.canFollowTypeArgumentsInExpression()) {
                    return typeArguments;
                }
            }
        }
        this.rewind(state);
        return null;
    }

    parseMemberExpressionOrHigher(): any {
        let pos = this.nodePos();
        let expression = this.parsePrimaryExpression();
        return this.parseMemberExpressionRest(pos, expression, true);
    }

    parseMemberExpressionRest(pos: number, expression: any, allowOptionalChain: boolean): any {
        let [expr, _unused1] = this.parseMemberExpressionRestEx(pos, expression, allowOptionalChain, false);
        return expr;
    }

    parseMemberExpressionRestEx(pos: number, expression: any, allowOptionalChain: boolean, deferTypeArgs: boolean): [any, any] {
        let expr: any = null;
        let typeArgs: any = null;
        while (true) {
            let questionDotToken: any = null;
            let isPropertyAccess: any = false;
            if ((Boolean(allowOptionalChain) && this.isStartOfOptionalPropertyOrElementAccessChain())) {
                questionDotToken = this.parseExpectedToken(SyntaxKind.QuestionDotToken);
                isPropertyAccess = this.tokenIsIdentifierOrKeyword(this.token);
            }
            else {
                isPropertyAccess = this.parseOptional(SyntaxKind.DotToken);
            }
            if (Boolean(isPropertyAccess)) {
                expression = this.parsePropertyAccessExpressionRest(pos, expression, questionDotToken);
                continue;
            }
            if (((questionDotToken != null || !(this.inDecoratorContext())) && this.parseOptional(SyntaxKind.OpenBracketToken))) {
                expression = this.parseElementAccessExpressionRest(pos, expression, questionDotToken);
                continue;
            }
            if (this.isTemplateStartOfTaggedTemplate()) {
                expression = this.parseTaggedTemplateRest(pos, expression, questionDotToken, null);
                continue;
            }
            if (questionDotToken == null) {
                if ((this.token === SyntaxKind.ExclamationToken && !this.hasPrecedingLineBreak())) {
                    this.nextToken();
                    expression = this.checkJSSyntax(this.finishNode(this.factory.NewNonNullExpression(expression, NodeFlags.None), pos));
                    continue;
                }
                let typeArguments: any = this.tryParseTypeArgumentsInExpression();
                if (typeArguments != null) {
                    if (this.isTemplateStartOfTaggedTemplate()) {
                        expression = this.parseTaggedTemplateRest(pos, expression, null, typeArguments);
                        continue;
                    }
                    if (Boolean(deferTypeArgs)) {
                        if (Boolean(allowOptionalChain)) {
                            if (this.token === SyntaxKind.OpenParenToken) {
                                return [expression, typeArguments];
                            }
                        }
                        else {
                            switch (this.token) {
                                case SyntaxKind.DotToken:
                                case SyntaxKind.OpenBracketToken:
                                case SyntaxKind.LessThanToken:
                                case SyntaxKind.LessThanLessThanToken:
                                {
                                break;
                                }
                                case SyntaxKind.ExclamationToken:
                                {
                                if (this.hasPrecedingLineBreak()) {
                                    return [expression, typeArguments];
                                }
                                break;
                                }
                                default: {
                                return [expression, typeArguments];
                                break; }
                            }
                        }
                    }
                    expression = this.finishNode(this.factory.NewExpressionWithTypeArguments(expression, typeArguments), pos);
                    continue;
                }
            }
            return [expression, null];
        }
    }

    parseElementAccessExpressionRest(pos: number, expression: any, questionDotToken: any): any {
        let argumentExpression: any = null;
        if (this.token === SyntaxKind.CloseBracketToken) {
            argumentExpression = this.createMissingIdentifier();
            this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.An_element_access_expression_should_take_an_argument);
        }
        else {
            argumentExpression = this.parseExpressionAllowIn();
        }
        this.parseExpected(SyntaxKind.CloseBracketToken);
        let isOptionalChain: any = (questionDotToken != null) || this.tryReparseOptionalChain(expression);
        return this.finishNode(this.factory.NewElementAccessExpression(expression, questionDotToken, argumentExpression, (isOptionalChain ? NodeFlags.OptionalChain : NodeFlags.None)), pos);
    }

    parseCallExpressionRest(pos: number, expression: any): any {
        while (true) {
            let typeArguments: any = null;
            [expression, typeArguments] = this.parseMemberExpressionRestEx(pos, expression, true, true);
            let questionDotToken: any = null;
            if (typeArguments == null) {
                questionDotToken = this.parseOptionalToken(SyntaxKind.QuestionDotToken);
                if (questionDotToken != null) {
                    typeArguments = this.tryParseTypeArgumentsInExpression();
                    if (this.isTemplateStartOfTaggedTemplate()) {
                        expression = this.parseTaggedTemplateRest(pos, expression, questionDotToken, typeArguments);
                        continue;
                    }
                }
            }
            if ((typeArguments != null || this.token === SyntaxKind.OpenParenToken)) {
                let argumentList = this.parseArgumentList();
                let isOptionalChain: any = (questionDotToken != null) || this.tryReparseOptionalChain(expression);
                expression = this.checkJSSyntax(this.finishNode(this.factory.NewCallExpression(expression, questionDotToken, typeArguments, argumentList, (isOptionalChain ? NodeFlags.OptionalChain : NodeFlags.None)), pos));
                continue;
            }
            if (questionDotToken != null) {
                this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected);
                let name = this.createMissingIdentifier();
                expression = this.finishNode(this.factory.NewPropertyAccessExpression(expression, questionDotToken, name, NodeFlags.OptionalChain), pos);
            }
            break;
        }
        return expression;
    }

    parseArgumentList(): any {
        this.parseExpected(SyntaxKind.OpenParenToken);
        let result = this.parseDelimitedList(ParsingContext.ArgumentExpressions, (p: GeneratedParser) => p.parseArgumentExpression());
        this.parseExpected(SyntaxKind.CloseParenToken);
        return result;
    }

    parseArgumentExpression(): any {
        { const _savedCtx = this.contextFlags;
        this.setContextFlags(NodeFlags.DisallowInContext | NodeFlags.DecoratorContext, false);
        const _ret = this.parseArgumentOrArrayLiteralElement();
        this.contextFlags = _savedCtx;
        return _ret; }
    }

    parseArgumentOrArrayLiteralElement(): any {
        switch (this.token) {
            case SyntaxKind.DotDotDotToken:
            {
            return this.parseSpreadElement();
            break;
            }
            case SyntaxKind.CommaToken:
            {
            let pos = this.nodePos();
            return this.finishNode(this.factory.NewOmittedExpression(), pos);
            break;
            }
        }
        return this.parseAssignmentExpressionOrHigher();
    }

    parseSpreadElement(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.DotDotDotToken);
        let expression = this.parseAssignmentExpressionOrHigher();
        return this.finishNode(this.factory.NewSpreadElement(expression), pos);
    }

    parseTaggedTemplateRest(pos: number, tag: any, questionDotToken: any, typeArguments: any): any {
        let template: any = null;
        if (this.token === SyntaxKind.NoSubstitutionTemplateLiteral) {
            this.reScanTemplateToken(true);
            template = this.parseLiteralExpression();
        }
        else {
            template = this.parseTemplateExpression(true);
        }
        let isOptionalChain: any = (questionDotToken != null) || ((tag.Flags & NodeFlags.OptionalChain) != 0);
        return this.checkJSSyntax(this.finishNode(this.factory.NewTaggedTemplateExpression(tag, questionDotToken, typeArguments, template, (isOptionalChain ? NodeFlags.OptionalChain : NodeFlags.None)), pos));
    }

    parseTemplateExpression(isTaggedTemplate: boolean): any {
        let pos = this.nodePos();
        let head = this.parseTemplateHead(isTaggedTemplate);
        let spans = this.parseTemplateSpans(isTaggedTemplate);
        return this.finishNode(this.factory.NewTemplateExpression(head, spans), pos);
    }

    parseTemplateSpan(isTaggedTemplate: boolean): any {
        let pos = this.nodePos();
        let expression = this.parseExpressionAllowIn();
        let literal = this.parseLiteralOfTemplateSpan(isTaggedTemplate);
        return this.finishNode(this.factory.NewTemplateSpan(expression, literal), pos);
    }

    parseObjectLiteralElement(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        if (this.parseOptional(SyntaxKind.DotDotDotToken)) {
            let expression = this.parseAssignmentExpressionOrHigher();
            return this.withJSDoc(this.finishNode(this.factory.NewSpreadAssignment(expression), pos), jsdoc);
        }
        let modifiers = this.parseModifiersEx(true, false, false);
        if (this.parseContextualModifier(SyntaxKind.GetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.GetAccessor, ParseFlags.None);
        }
        if (this.parseContextualModifier(SyntaxKind.SetKeyword)) {
            return this.parseAccessorDeclaration(pos, jsdoc, modifiers, SyntaxKind.SetAccessor, ParseFlags.None);
        }
        let asteriskToken = this.parseOptionalToken(SyntaxKind.AsteriskToken);
        let tokenIsIdentifier: any = this.isIdentifier();
        let name = this.parsePropertyName();
        let postfixToken = this.parseOptionalToken(SyntaxKind.QuestionToken);
        if (postfixToken == null) {
            postfixToken = this.parseOptionalToken(SyntaxKind.ExclamationToken);
        }
        if ((asteriskToken != null || (this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.LessThanToken))) {
            return this.parseMethodDeclaration(pos, jsdoc, modifiers, asteriskToken, name, postfixToken, null);
        }
        let node: any = null;
        let isShorthandPropertyAssignment: any = tokenIsIdentifier && (this.token != SyntaxKind.ColonToken);
        if (Boolean(isShorthandPropertyAssignment)) {
            let equalsToken = this.parseOptionalToken(SyntaxKind.EqualsToken);
            let initializer: any = null;
            if (equalsToken != null) {
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.DisallowInContext, false);
                initializer = this.parseAssignmentExpressionOrHigher();
                this.contextFlags = _savedCtx; }
            }
            node = this.factory.NewShorthandPropertyAssignment(modifiers, name, postfixToken, null, equalsToken, initializer);
        }
        else {
            this.parseExpected(SyntaxKind.ColonToken);
            let initializer: any;
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.DisallowInContext, false);
            initializer = this.parseAssignmentExpressionOrHigher();
            this.contextFlags = _savedCtx; }
            node = this.factory.NewPropertyAssignment(modifiers, name, postfixToken, null, initializer);
        }
        this.finishNode(node, pos);
        this.withJSDoc(node, jsdoc);
        return node;
    }

    parseFunctionExpression(): any {
        let result: any = null;
        let pos: any = 0;
        let jsdoc: any = 0;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.DecoratorContext, false);
        pos = this.nodePos();
        jsdoc = this.jsdocScannerInfo();
        let modifiers = this.parseModifiers();
        this.parseExpected(SyntaxKind.FunctionKeyword);
        let asteriskToken = this.parseOptionalToken(SyntaxKind.AsteriskToken);
        let isGenerator: any = asteriskToken != null;
        let isAsync: any = this.modifierListHasAsync(modifiers);
        let signatureFlags: any = (isGenerator ? ParseFlags.Yield : ParseFlags.None) | (isAsync ? ParseFlags.Await : ParseFlags.None);
        let name: any = null;
        if ((Boolean(isGenerator) && Boolean(isAsync))) {
            { const _savedCtx = this.contextFlags;
            this.setContextFlags(NodeFlags.YieldContext | NodeFlags.AwaitContext, true);
            name = this.parseOptionalBindingIdentifier();
            this.contextFlags = _savedCtx; }
        }
        else {
            if (Boolean(isGenerator)) {
                { const _savedCtx = this.contextFlags;
                this.setContextFlags(NodeFlags.YieldContext, true);
                name = this.parseOptionalBindingIdentifier();
                this.contextFlags = _savedCtx; }
            }
            else {
                if (Boolean(isAsync)) {
                    { const _savedCtx = this.contextFlags;
                    this.setContextFlags(NodeFlags.AwaitContext, true);
                    name = this.parseOptionalBindingIdentifier();
                    this.contextFlags = _savedCtx; }
                }
                else {
                    name = this.parseOptionalBindingIdentifier();
                }
            }
        }
        let typeParameters = this.parseTypeParameters();
        let parameters = this.parseParameters(signatureFlags);
        let returnType = this.parseReturnType(SyntaxKind.ColonToken, false);
        let body = this.parseFunctionBlock(signatureFlags, null);
        result = this.factory.NewFunctionExpression(modifiers, asteriskToken, name, typeParameters, parameters, returnType, null, body);
        this.contextFlags = saveContextFlags_0;
        this.finishNode(result, pos);
        this.withJSDoc(result, jsdoc);
        this.checkJSSyntax(result);
        return result;
    }

    parseOptionalBindingIdentifier(): any {
        if (this.isBindingIdentifier()) {
            return this.parseBindingIdentifier();
        }
        return null;
    }

    parseDecoratedExpression(): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers = this.parseModifiersEx(true, false, false);
        if (this.token === SyntaxKind.ClassKeyword) {
            return this.parseClassDeclarationOrExpression(pos, jsdoc, modifiers, SyntaxKind.ClassExpression);
        }
        this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.Expression_expected);
        return this.createMissingIdentifier();
    }

    parseNewExpressionOrNewDotTarget(): any {
        let pos = this.nodePos();
        this.parseExpected(SyntaxKind.NewKeyword);
        if (this.parseOptional(SyntaxKind.DotToken)) {
            let name = this.parseIdentifierName();
            return this.finishNode(this.factory.NewMetaProperty(SyntaxKind.NewKeyword, name), pos);
        }
        let expressionPos = this.nodePos();
        let primary = this.parsePrimaryExpression();
        let [expression, typeArguments] = this.parseMemberExpressionRestEx(expressionPos, primary, false, true);
        if (this.token === SyntaxKind.QuestionDotToken) {
            this.parseErrorAtCurrentToken(Diagnostic.Invalid_optional_chain_from_new_expression_Did_you_mean_to_call_0, this.getTextOfNode(this.sourceText, expression, false));
        }
        let argumentList: any = null;
        if (this.token === SyntaxKind.OpenParenToken) {
            argumentList = this.parseArgumentList();
        }
        return this.checkJSSyntax(this.finishNode(this.factory.NewNewExpression(expression, typeArguments, argumentList), pos));
    }

    parseKeywordExpression(): any {
        let pos = this.nodePos();
        let result = this.factory.NewKeywordExpression(this.token);
        this.nextToken();
        return this.finishNode(result, pos);
    }

    parseLiteralExpression(): any {
        let pos = this.nodePos();
        let text = this.scanner.TokenValue();
        let tokenFlags = this.scanner.TokenFlags();
        let result: any = null;
        switch (this.token) {
            case SyntaxKind.StringLiteral:
            {
            result = this.factory.NewStringLiteral(text, tokenFlags);
            break;
            }
            case SyntaxKind.NumericLiteral:
            {
            result = this.factory.NewNumericLiteral(text, tokenFlags);
            break;
            }
            case SyntaxKind.BigIntLiteral:
            {
            result = this.factory.NewBigIntLiteral(text, tokenFlags);
            break;
            }
            case SyntaxKind.RegularExpressionLiteral:
            {
            result = this.factory.NewRegularExpressionLiteral(text, tokenFlags);
            break;
            }
            case SyntaxKind.NoSubstitutionTemplateLiteral:
            {
            result = this.factory.NewNoSubstitutionTemplateLiteral(text, tokenFlags);
            break;
            }
            default: {
            throw new Error("Unhandled case in parseLiteralExpression");
            break; }
        }
        this.nextToken();
        return this.finishNode(result, pos);
    }

    parseIdentifierNameErrorOnUnicodeEscapeSequence(): any {
        if ((this.scanner.HasUnicodeEscape() || this.scanner.HasExtendedUnicodeEscape())) {
            this.parseErrorAtCurrentToken(Diagnostic.Unicode_escape_sequence_cannot_appear_here);
        }
        return this.createIdentifier(this.tokenIsIdentifierOrKeyword(this.token));
    }

    parseBindingIdentifier(): any {
        return this.parseBindingIdentifierWithDiagnostic(null);
    }

    parseBindingIdentifierWithDiagnostic(privateIdentifierDiagnosticMessage: string): any {
        let id: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        id = this.createIdentifierWithDiagnostic(this.isBindingIdentifier(), null, privateIdentifierDiagnosticMessage);
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return id;
    }

    parseIdentifierName(): any {
        return this.parseIdentifierNameWithDiagnostic(null);
    }

    parseIdentifierNameWithDiagnostic(diagnosticMessage: string): any {
        return this.createIdentifierWithDiagnostic(this.tokenIsIdentifierOrKeyword(this.token), diagnosticMessage, null);
    }

    parseIdentifier(): any {
        return this.parseIdentifierWithDiagnostic(null, null);
    }

    parseIdentifierWithDiagnostic(diagnosticMessage: string, privateIdentifierDiagnosticMessage: string): any {
        return this.createIdentifierWithDiagnostic(this.isIdentifier(), diagnosticMessage, privateIdentifierDiagnosticMessage);
    }

    parseRightSideOfDot(allowIdentifierNames: boolean, allowPrivateIdentifiers: boolean, allowUnicodeEscapeSequenceInIdentifierName: boolean): any {
        if ((this.hasPrecedingLineBreak() && this.tokenIsIdentifierOrKeyword(this.token) && this.lookAhead(p => p.nextTokenIsIdentifierOrKeywordOnSameLine()))) {
            this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.Identifier_expected);
            return this.createMissingIdentifier();
        }
        if (this.token === SyntaxKind.PrivateIdentifier) {
            let node: any = this.parsePrivateIdentifier();
            if (Boolean(allowPrivateIdentifiers)) {
                return node;
            }
            this.parseErrorAtPosition(this.nodePos(), 0, Diagnostic.Identifier_expected);
            return this.createMissingIdentifier();
        }
        if (Boolean(allowIdentifierNames)) {
            if (Boolean(allowUnicodeEscapeSequenceInIdentifierName)) {
                return this.parseIdentifierName();
            }
            return this.parseIdentifierNameErrorOnUnicodeEscapeSequence();
        }
        let id: any = null;
        const saveHasAwait_0 = this.statementHasAwaitIdentifier;
        id = this.parseIdentifier();
        this.statementHasAwaitIdentifier = saveHasAwait_0;
        return id;
    }

    parseAssignmentExpressionOrHigherWorker(allowReturnTypeInArrowFunction: boolean): any {
        if (this.isYieldExpression()) {
            return this.parseYieldExpression();
        }
        let arrowExpression: any = this.tryParseParenthesizedArrowFunctionExpression(allowReturnTypeInArrowFunction);
        if (arrowExpression != null) {
            return arrowExpression;
        }
        arrowExpression = this.tryParseAsyncSimpleArrowFunctionExpression(allowReturnTypeInArrowFunction);
        if (arrowExpression != null) {
            return arrowExpression;
        }
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let expr: any = this.parseBinaryExpressionOrHigher(Precedence.Lowest);
        if ((expr.Kind === SyntaxKind.Identifier && this.token === SyntaxKind.EqualsGreaterThanToken)) {
            return this.parseSimpleArrowFunctionExpression(pos, expr, allowReturnTypeInArrowFunction, jsdoc, null);
        }
        if ((this.isLeftHandSideExpression(expr) && this.isAssignmentOperator(this.reScanGreaterThanToken()))) {
            return this.makeBinaryExpression(expr, this.parseTokenNode(), this.parseAssignmentExpressionOrHigherWorker(allowReturnTypeInArrowFunction), pos);
        }
        return this.parseConditionalExpressionRest(expr, pos, allowReturnTypeInArrowFunction);
    }

    tryParseParenthesizedArrowFunctionExpression(allowReturnTypeInArrowFunction: boolean): any {
        let tristate = this.isParenthesizedArrowFunctionExpression();
        if (tristate == Tristate.False) {
            return null;
        }
        if (tristate == Tristate.True) {
            return this.parseParenthesizedArrowFunctionExpression(true, true);
        }
        const state = this.mark();
        let result: any = this.parsePossibleParenthesizedArrowFunctionExpression(allowReturnTypeInArrowFunction);
        if (result == null) {
            this.rewind(state);
        }
        return result;
    }

    parseParenthesizedArrowFunctionExpression(allowAmbiguity: boolean, allowReturnTypeInArrowFunction: boolean): any {
        let pos = this.nodePos();
        let jsdoc = this.jsdocScannerInfo();
        let modifiers: any = this.parseModifiersForArrowFunction();
        let isAsync: any = this.modifierListHasAsync(modifiers);
        let signatureFlags: any = (isAsync ? ParseFlags.Await : ParseFlags.None);
        let typeParameters: any = this.parseTypeParameters();
        let parameters: any = null;
        if (!(this.parseExpected(SyntaxKind.OpenParenToken))) {
            if (!(Boolean(allowAmbiguity))) {
                return null;
            }
            parameters = this.createMissingList();
        }
        else {
            if (!(Boolean(allowAmbiguity))) {
                let maybeParameters: any = this.parseParametersWorker(signatureFlags, allowAmbiguity);
                if (maybeParameters == null) {
                    return null;
                }
                parameters = maybeParameters;
            }
            else {
                parameters = this.parseParametersWorker(signatureFlags, allowAmbiguity);
            }
            if ((!(this.parseExpected(SyntaxKind.CloseParenToken)) && !(Boolean(allowAmbiguity)))) {
                return null;
            }
        }
        let hasReturnColon: any = this.token == SyntaxKind.ColonToken;
        let returnType: any = this.parseReturnType(SyntaxKind.ColonToken, false);
        if ((returnType != null && !(Boolean(allowAmbiguity)) && typeHasArrowFunctionBlockingParseError(returnType))) {
            return null;
        }
        if ((!(Boolean(allowAmbiguity)) && (this.token !== SyntaxKind.EqualsGreaterThanToken && this.token !== SyntaxKind.OpenBraceToken))) {
            return null;
        }
        let lastToken = this.token;
        let equalsGreaterThanToken = this.parseExpectedToken(SyntaxKind.EqualsGreaterThanToken);
        let body: any = null;
        if ((lastToken == SyntaxKind.EqualsGreaterThanToken || lastToken == SyntaxKind.OpenBraceToken)) {
            body = this.parseArrowFunctionExpressionBody(isAsync, allowReturnTypeInArrowFunction);
        }
        else {
            body = this.parseIdentifier();
        }
        if ((!(Boolean(allowReturnTypeInArrowFunction)) && Boolean(hasReturnColon))) {
            if (this.token !== SyntaxKind.ColonToken) {
                return null;
            }
        }
        return this.checkJSSyntax(this.withJSDoc(this.finishNode(this.factory.NewArrowFunction(modifiers, typeParameters, parameters, returnType, null, equalsGreaterThanToken, body), pos), jsdoc));
    }

    parseModifiersForArrowFunction(): any {
        if (this.token === SyntaxKind.AsyncKeyword) {
            let pos = this.nodePos();
            this.nextToken();
            let modifier = this.finishNode(this.factory.NewModifier(SyntaxKind.AsyncKeyword), pos);
            return this.newModifierList(modifier.Loc, [modifier]);
        }
        return null;
    }

    parseArrowFunctionExpressionBody(isAsync: boolean, allowReturnTypeInArrowFunction: boolean): any {
        if (this.token === SyntaxKind.OpenBraceToken) {
            return this.parseFunctionBlock((isAsync ? ParseFlags.Await : ParseFlags.None), null);
        }
        if (((this.token !== SyntaxKind.SemicolonToken && this.token !== SyntaxKind.FunctionKeyword && this.token !== SyntaxKind.ClassKeyword) && this.isStartOfStatement() && !(this.isStartOfExpressionStatement()))) {
            return this.parseFunctionBlock(ParseFlags.IgnoreMissingOpenBrace | (isAsync ? ParseFlags.Await : ParseFlags.None), null);
        }
        let node: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.AwaitContext, isAsync);
        this.setContextFlags(NodeFlags.YieldContext, false);
        node = this.parseAssignmentExpressionOrHigherWorker(allowReturnTypeInArrowFunction);
        this.contextFlags = saveContextFlags_0;
        return node;
    }

    parsePossibleParenthesizedArrowFunctionExpression(allowReturnTypeInArrowFunction: boolean): any {
        let tokenPos: any = this.scanner.TokenStart();
        if (this.notParenthesizedArrow.Has(tokenPos)) {
            return null;
        }
        let result: any = this.parseParenthesizedArrowFunctionExpression(false, allowReturnTypeInArrowFunction);
        if (result == null) {
            this.notParenthesizedArrow.Add(tokenPos);
        }
        return result;
    }

    tryParseAsyncSimpleArrowFunctionExpression(allowReturnTypeInArrowFunction: boolean): any {
        if ((this.token === SyntaxKind.AsyncKeyword && this.lookAhead(p => p.nextIsUnParenthesizedAsyncArrowFunction()))) {
            let pos = this.nodePos();
            let jsdoc = this.jsdocScannerInfo();
            let asyncModifier: any = this.parseModifiersForArrowFunction();
            let expr: any = this.parseBinaryExpressionOrHigher(Precedence.Lowest);
            return this.parseSimpleArrowFunctionExpression(pos, expr, allowReturnTypeInArrowFunction, jsdoc, asyncModifier);
        }
        return null;
    }

    parseBinaryExpressionRest(precedence: number, leftOperand: any, pos: number): any {
        let lastOperand: any = leftOperand;
        while (true) {
            let operator = this.reScanGreaterThanToken();
            let newPrecedence: any = binaryOperatorPrecedence[operator];
            if (!(shouldConsumeBinaryOperator(operator, newPrecedence, precedence))) {
                break;
            }
            if ((this.hasPrecedingLineBreak() && (this.scanner.HasUnicodeEscape() || this.scanner.HasExtendedUnicodeEscape()) && this.nodeIsPresent(leftOperand))) {
                break;
            }
            if ((operator == SyntaxKind.InKeyword && this.inDisallowInContext())) {
                break;
            }
            if ((operator == SyntaxKind.AsKeyword || operator == SyntaxKind.SatisfiesKeyword)) {
                if (this.hasPrecedingLineBreak()) {
                    break;
                }
                else {
                    this.nextToken();
                    let lastPrecedence: any = Precedence.Highest;
                    let unaryOperator: any = SyntaxKind.Unknown;
                    switch (lastOperand.Kind) {
                        case SyntaxKind.BinaryExpression:
                        {
                        lastPrecedence = this.getBinaryOperatorPrecedence(lastOperand.AsBinaryExpression().OperatorToken.Kind);
                        break;
                        }
                        case SyntaxKind.PrefixUnaryExpression:
                        {
                        let op: any = lastOperand.AsPrefixUnaryExpression().Operator;
                        if ((op != SyntaxKind.PlusPlusToken && op != SyntaxKind.MinusMinusToken)) {
                            unaryOperator = op;
                        }
                        break;
                        }
                        case SyntaxKind.DeleteExpression:
                        {
                        unaryOperator = SyntaxKind.DeleteKeyword;
                        break;
                        }
                        case SyntaxKind.TypeOfExpression:
                        {
                        unaryOperator = SyntaxKind.TypeOfKeyword;
                        break;
                        }
                        case SyntaxKind.VoidExpression:
                        {
                        unaryOperator = SyntaxKind.VoidKeyword;
                        break;
                        }
                        case SyntaxKind.AwaitExpression:
                        {
                        unaryOperator = SyntaxKind.AwaitKeyword;
                        break;
                        }
                        case SyntaxKind.TypeAssertionExpression:
                        {
                        unaryOperator = SyntaxKind.LessThanToken;
                        break;
                        }
                    }
                    if (operator == SyntaxKind.SatisfiesKeyword) {
                        leftOperand = this.makeSatisfiesExpression(leftOperand, this.parseType());
                    }
                    else {
                        leftOperand = this.makeAsExpression(leftOperand, this.parseType());
                    }
                    let nextOperator = this.reScanGreaterThanToken();
                    let nextPrecedence: any = binaryOperatorPrecedence[nextOperator];
                    if ((nextOperator == SyntaxKind.AsteriskAsteriskToken && unaryOperator != SyntaxKind.Unknown)) {
                        this.reportInvalidExponentiationLeftOperand(lastOperand, unaryOperator);
                    }
                    if (shouldConsumeBinaryOperator(nextOperator, nextPrecedence, lastPrecedence)) {
                        break;
                    }
                }
            }
            else {
                leftOperand = this.makeBinaryExpression(leftOperand, this.parseTokenNode(), this.parseBinaryExpressionOrHigher(newPrecedence), pos);
                lastOperand = leftOperand;
            }
        }
        return leftOperand;
    }

    makeSatisfiesExpression(expression: any, typeNode: any): any {
        return this.checkJSSyntax(this.finishNode(this.factory.NewSatisfiesExpression(expression, typeNode), expression.Pos()));
    }

    makeAsExpression(left: any, right: any): any {
        return this.checkJSSyntax(this.finishNode(this.factory.NewAsExpression(left, right), left.Pos()));
    }

    parseJsxElementOrSelfClosingElementOrFragment(inExpressionContext: boolean, topInvalidNodePosition: number, openingTag: any, mustBeUnary: boolean): any {
        let pos = this.nodePos();
        let opening: any = this.parseJsxOpeningOrSelfClosingElementOrOpeningFragment(inExpressionContext);
        let result: any = null;
        switch (opening.Kind) {
            case SyntaxKind.JsxOpeningElement:
            {
            let children: any = this.parseJsxChildren(opening);
            let closingElement: any = null;
            let lastChild: any = lastOrNil(children.Nodes);
            if ((lastChild != null && lastChild.Kind === SyntaxKind.JsxElement && !(this.tagNamesAreEquivalent(lastChild.AsJsxElement().OpeningElement.TagName(), lastChild.AsJsxElement().ClosingElement.TagName())) && this.tagNamesAreEquivalent(opening.TagName(), lastChild.AsJsxElement().ClosingElement.TagName()))) {
                let end: any = lastChild.Children().End();
                let missingIdentifier = this.finishNodeWithEnd(this.newIdentifier(""), end, end);
                let newClosingElement = this.finishNodeWithEnd(this.factory.NewJsxClosingElement(missingIdentifier), end, end);
                let newLast = this.finishNodeWithEnd(this.factory.NewJsxElement(lastChild.AsJsxElement().OpeningElement, lastChild.Children(), newClosingElement), lastChild.AsJsxElement().OpeningElement.Pos(), end);
                if (lastChild.AsJsxElement().OpeningElement != null) {
                    void (lastChild.AsJsxElement().OpeningElement, newLast);
                }
                if (lastChild.Children() != null) {
                }
                void (newClosingElement, newLast);
                children = this.newNodeList(textRange(children.Pos(), newLast.End()), append(children.Nodes.slice(0, len(children.Nodes) - 1), newLast));
                closingElement = lastChild.AsJsxElement().ClosingElement;
            }
            else {
                closingElement = this.parseJsxClosingElement(opening, inExpressionContext);
                if (!(this.tagNamesAreEquivalent(opening.TagName(), closingElement.TagName()))) {
                    if ((openingTag != null && this.isJsxOpeningElement(openingTag) && this.tagNamesAreEquivalent(closingElement.TagName(), openingTag.TagName()))) {
                        this.parseErrorAtRange(opening.TagName().Loc, Diagnostic.JSX_element_0_has_no_corresponding_closing_tag, this.getTextOfNode(this.sourceText, opening.TagName(), false));
                    }
                    else {
                        this.parseErrorAtRange(closingElement.TagName().Loc, Diagnostic.Expected_corresponding_JSX_closing_tag_for_0, this.getTextOfNode(this.sourceText, opening.TagName(), false));
                    }
                }
            }
            result = this.finishNode(this.factory.NewJsxElement(opening, children, closingElement), pos);
            void (closingElement, result);
            break;
            }
            case SyntaxKind.JsxOpeningFragment:
            {
            result = this.finishNode(this.factory.NewJsxFragment(opening, this.parseJsxChildren(opening), this.parseJsxClosingFragment(inExpressionContext)), pos);
            break;
            }
            case SyntaxKind.JsxSelfClosingElement:
            {
            result = opening;
            break;
            }
            default: {
            throw new Error("Unhandled case in parseJsxElementOrSelfClosingElementOrFragment");
            break; }
        }
        if ((!(Boolean(mustBeUnary)) && Boolean(inExpressionContext) && this.token === SyntaxKind.LessThanToken)) {
            let topBadPos: any = topInvalidNodePosition;
            if (topBadPos < 0) {
                topBadPos = result.Pos();
            }
            let invalidElement: any = this.parseJsxElementOrSelfClosingElementOrFragment(true, topBadPos, null, false);
            let operatorToken = this.factory.NewToken(SyntaxKind.CommaToken);
            operatorToken.Loc = textRange(invalidElement.Pos(), invalidElement.Pos());
            this.parseErrorAtPosition(this.skipTrivia(this.sourceText, topBadPos), (invalidElement.End()) - (this.skipTrivia(this.sourceText, topBadPos)), Diagnostic.JSX_expressions_must_have_one_parent_element);
            result = this.finishNode(this.factory.NewBinaryExpression(null, result, null, operatorToken, invalidElement), pos);
        }
        return result;
    }

    parseJsxChildren(openingTag: any): any {
        let pos = this.nodePos();
        let saveParsingContexts: any = this.parsingContexts;
        this.parsingContexts |= 1 << ParsingContext.JsxChildren;
        let list: any = [];
        while (true) {
            let currentToken = this.reScanJsxToken(true);
            let child: any = this.parseJsxChild(openingTag, currentToken);
            if (child == null) {
                break;
            }
            list = append(list, child);
            if ((this.isJsxOpeningElement(openingTag) && child.Kind === SyntaxKind.JsxElement && !(this.tagNamesAreEquivalent(child.AsJsxElement().OpeningElement.TagName(), child.AsJsxElement().ClosingElement.TagName())) && this.tagNamesAreEquivalent(openingTag.TagName(), child.AsJsxElement().ClosingElement.TagName()))) {
                break;
            }
        }
        this.parsingContexts = saveParsingContexts;
        return this.newNodeList(textRange(pos, this.nodePos()), list);
    }

    parseJsxChild(openingTag: any, token: number): any {
        switch (token) {
            case SyntaxKind.EndOfFile:
            {
            if (this.isJsxOpeningFragment(openingTag)) {
                this.parseErrorAtRange(openingTag.Loc, Diagnostic.JSX_fragment_has_no_corresponding_closing_tag);
            }
            else {
                let tag: any = openingTag.TagName();
                let start: any = min(this.skipTrivia(this.sourceText, tag.Pos()), tag.End());
                this.parseErrorAtPosition(start, (tag.End()) - (start), Diagnostic.JSX_element_0_has_no_corresponding_closing_tag, this.getTextOfNode(this.sourceText, openingTag.TagName(), false));
            }
            return null;
            break;
            }
            case SyntaxKind.LessThanSlashToken:
            case SyntaxKind.ConflictMarkerTrivia:
            {
            return null;
            break;
            }
            case SyntaxKind.JsxText:
            case SyntaxKind.JsxTextAllWhiteSpaces:
            {
            return this.parseJsxText();
            break;
            }
            case SyntaxKind.OpenBraceToken:
            {
            return this.parseJsxExpression(false);
            break;
            }
            case SyntaxKind.LessThanToken:
            {
            return this.parseJsxElementOrSelfClosingElementOrFragment(false, -1, openingTag, false);
            break;
            }
        }
        throw new Error("Unhandled case in parseJsxChild");
    }

    parseSuperExpression(): any {
        let pos = this.nodePos();
        let expression: any = this.parseKeywordExpression();
        if (this.token === SyntaxKind.LessThanToken) {
            let startPos = this.nodePos();
            let typeArguments: any = this.tryParseTypeArgumentsInExpression();
            if (typeArguments != null) {
                if (this.isTemplateStartOfTaggedTemplate()) {
                    this.parseErrorAtCurrentToken(Diagnostic.X_super_must_be_followed_by_an_argument_list_or_member_access);
                    let name = this.createMissingIdentifierAt(startPos);
                    let access = this.finishNodeWithEnd(this.factory.NewPropertyAccessExpression(expression, null, name, NodeFlags.None), pos, startPos);
                    return this.parseTaggedTemplateRest(pos, access, null, typeArguments);
                }
                this.parseErrorAtPosition(startPos, (this.nodePos()) - (startPos), Diagnostic.X_super_may_not_use_type_arguments);
                if (this.token === SyntaxKind.OpenParenToken) {
                    let argumentList = this.parseArgumentList();
                    return this.checkJSSyntax(this.finishNode(this.factory.NewCallExpression(expression, null, typeArguments, argumentList, NodeFlags.None), pos));
                }
                expression = this.finishNode(this.factory.NewExpressionWithTypeArguments(expression, typeArguments), pos);
            }
        }
        if ((this.token === SyntaxKind.OpenParenToken || this.token === SyntaxKind.DotToken || this.token === SyntaxKind.OpenBracketToken)) {
            return expression;
        }
        this.parseErrorAtCurrentToken(Diagnostic.X_super_must_be_followed_by_an_argument_list_or_member_access);
        return this.finishNode(this.factory.NewPropertyAccessExpression(expression, null, this.parseRightSideOfDot(true, true, true), NodeFlags.None), pos);
    }

    parsePropertyAccessExpressionRest(pos: number, expression: any, questionDotToken: any): any {
        let name: any = this.parseRightSideOfDot(true, true, true);
        let isOptionalChain: any = (questionDotToken != null) || this.tryReparseOptionalChain(expression);
        let propertyAccess = this.factory.NewPropertyAccessExpression(expression, questionDotToken, name, (isOptionalChain ? NodeFlags.OptionalChain : NodeFlags.None));
        if ((Boolean(isOptionalChain) && this.isPrivateIdentifier(name))) {
            this.parseErrorAtRange(this.skipRangeTrivia(name.Loc), Diagnostic.An_optional_chain_cannot_contain_private_identifiers);
        }
        if (this.isExpressionWithTypeArguments(expression)) {
            let typeArguments: any = expression.TypeArgumentList();
            if (typeArguments != null) {
                let loc: any = textRange(typeArguments.Pos() - 1, this.skipTrivia(this.sourceText, typeArguments.End()) + 1);
                this.parseErrorAtRange(loc, Diagnostic.An_instantiation_expression_cannot_be_followed_by_a_property_access);
            }
        }
        return this.finishNode(propertyAccess, pos);
    }

    parseTemplateSpans(isTaggedTemplate: boolean): any {
        let pos = this.nodePos();
        let list: any = [];
        while (true) {
            let span: any = this.parseTemplateSpan(isTaggedTemplate);
            list = append(list, span);
            if (span.AsTemplateSpan().Literal.Kind != SyntaxKind.TemplateMiddle) {
                break;
            }
        }
        return this.newNodeList(textRange(pos, this.nodePos()), list);
    }

    parseJSDocTypeExpression(mayOmitBraces: boolean): any {
        let pos = this.nodePos();
        let hasBrace: any = false;
        if (Boolean(mayOmitBraces)) {
            hasBrace = this.parseOptional(SyntaxKind.OpenBraceToken);
        }
        else {
            hasBrace = this.parseExpected(SyntaxKind.OpenBraceToken);
        }
        let t: any = null;
        const saveContextFlags_0 = this.contextFlags;
        this.setContextFlags(NodeFlags.JSDoc, true);
        t = this.parseJSDocType();
        this.contextFlags = saveContextFlags_0;
        if (Boolean(hasBrace)) {
            this.parseExpectedJSDoc(SyntaxKind.CloseBraceToken);
        }
        return this.finishNode(this.factory.NewJSDocTypeExpression(t), pos);
    }

    parseJSDocNameReference(): any {
        let pos = this.nodePos();
        let hasBrace = this.parseOptional(SyntaxKind.OpenBraceToken);
        let entityName = this.parseJSDocLinkName();
        if (Boolean(hasBrace)) {
            this.parseExpectedJSDoc(SyntaxKind.CloseBraceToken);
        }
        this.scanner.ResetPos(this.scanner.TokenFullStart());
        this.nextTokenJSDoc();
        return this.finishNode(this.factory.NewJSDocNameReference(entityName), pos);
    }

    parseJSDocLinkName(): any {
        if (this.tokenIsIdentifierOrKeyword(this.token)) {
            let pos = this.nodePos();
            let name = this.parseIdentifierName();
            while (this.parseOptional(SyntaxKind.DotToken)) {
                let right: any = null;
                if (this.token === SyntaxKind.PrivateIdentifier) {
                    right = this.createMissingIdentifier();
                }
                else {
                    right = this.parseIdentifierName();
                }
                name = this.finishNode(this.factory.NewQualifiedName(name, right), pos);
            }
            while (this.token === SyntaxKind.PrivateIdentifier) {
                this.scanner.ReScanHashToken();
                this.nextTokenJSDoc();
                name = this.finishNode(this.factory.NewQualifiedName(name, this.parseIdentifier()), pos);
            }
            return name;
        }
        return null;
    }

    parseJSDocLinkPrefix(): [string, boolean] {
        let kind: any = null;
        let ok: any = false;
        this.skipWhitespaceOrAsterisk();
        if ((this.token === SyntaxKind.OpenBraceToken && this.nextTokenJSDoc() == SyntaxKind.AtToken && this.tokenIsIdentifierOrKeyword(this.nextTokenJSDoc()))) {
            kind = this.scanner.TokenValue();
            if (this.isJSDocLinkTag(kind)) {
                return [kind, true];
            }
        }
        return ["NONE", false];
    }

    parseUnknownTag(start: number, tagName: any, indent: number, indentText: string): any {
        let comments = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        return this.finishNode(this.factory.NewJSDocUnknownTag(tagName, comments), start);
    }

    parseBracketNameInPropertyAndParamTag(target: any): [any, boolean] {
        let name: any = null;
        let isBracketed: any = false;
        isBracketed = this.parseOptionalJsdoc(SyntaxKind.OpenBracketToken);
        if (Boolean(isBracketed)) {
            this.skipWhitespace();
        }
        let isBackquoted: any = this.parseOptionalJsdoc(SyntaxKind.BacktickToken);
        name = this.parseJSDocEntityName((target == PropertyLikeParse.Parameter ? null : Diagnostic.Identifier_expected));
        if (Boolean(isBackquoted)) {
            this.parseExpectedJSDoc(SyntaxKind.BacktickToken);
        }
        if (Boolean(isBracketed)) {
            this.skipWhitespace();
            if (this.parseOptional(SyntaxKind.EqualsToken)) {
                this.parseExpression();
            }
            this.parseExpected(SyntaxKind.CloseBracketToken);
        }
        return [name, isBracketed];
    }

    parseParameterOrPropertyTag(start: number, tagName: any, target: any, indent: number): any {
        let typeExpression = this.tryParseTypeExpression();
        let isNameFirst: any = typeExpression == null;
        this.skipWhitespaceOrAsterisk();
        let [name, isBracketed] = this.parseBracketNameInPropertyAndParamTag(target);
        let indentText = this.skipWhitespaceOrAsterisk();
        if (Boolean(isNameFirst)) {
            typeExpression = this.tryParseTypeExpression();
        }
        let comment = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        let nestedTypeLiteral = this.parseNestedTypeLiteral(typeExpression, name, target, indent);
        if (nestedTypeLiteral != null) {
            typeExpression = nestedTypeLiteral;
            isNameFirst = true;
        }
        let kind: any = (target == PropertyLikeParse.Property ? SyntaxKind.JSDocPropertyTag : SyntaxKind.JSDocParameterTag);
        return this.finishNode(this.factory.NewJSDocParameterOrPropertyTag(kind, tagName, name, isBracketed, typeExpression, isNameFirst, comment), start);
    }

    parseNestedTypeLiteral(typeExpression: any, name: any, target: any, indent: number): any {
        if ((typeExpression != null && this.isObjectOrObjectArrayTypeReference(typeExpression.Type()))) {
            let pos = this.nodePos();
            let children: any = [];
            while (true) {
                const state = this.mark();
                let child = this.parseChildParameterOrPropertyTag(target, indent, name);
                if (child == null) {
                    this.rewind(state);
                    break;
                }
                switch (child.Kind) {
                    case SyntaxKind.JSDocParameterTag:
                    case SyntaxKind.JSDocPropertyTag:
                    {
                    children = append(children, child);
                    break;
                    }
                    case SyntaxKind.JSDocTemplateTag:
                    {
                    this.parseErrorAtRange(child.TagName().Loc, Diagnostic.A_JSDoc_template_tag_may_not_follow_a_typedef_callback_or_overload_tag);
                    break;
                    }
                }
            }
            if (children != null) {
                let literal = this.finishNode(this.factory.NewJSDocTypeLiteral(children, typeExpression.Type().Kind == SyntaxKind.ArrayType), pos);
                return this.finishNode(this.factory.NewJSDocTypeExpression(literal), pos);
            }
        }
        return null;
    }

    parseReturnTag(previousTags: any[], start: number, tagName: any, indent: number, indentText: string): any {
        if (some(previousTags, this.isJSDocReturnTag.bind(this))) {
            this.parseErrorAt(tagName.Pos(), this.scanner.TokenStart(), Diagnostic.X_0_tag_already_specified, tagName.Text());
        }
        let typeExpression = this.tryParseTypeExpression();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        return this.finishNode(this.factory.NewJSDocReturnTag(tagName, typeExpression, comments), start);
    }

    parseTypeTag(previousTags: any[], start: number, tagName: any, indent: number, indentText: string): any {
        if (some(previousTags, this.isJSDocTypeTag.bind(this))) {
            this.parseErrorAt(tagName.Pos(), this.scanner.TokenStart(), Diagnostic.X_0_tag_already_specified, tagName.Text());
        }
        let typeExpression = this.parseJSDocTypeExpression(true);
        let comments: any = null;
        if (indent != -1) {
            comments = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        }
        return this.finishNode(this.factory.NewJSDocTypeTag(tagName, typeExpression, comments), start);
    }

    parseImplementsTag(start: number, tagName: any, margin: number, indentText: string): any {
        let className = this.parseJSDocHeritageTypeReference();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocImplementsTag(tagName, className, comments), start);
    }

    parseAugmentsTag(start: number, tagName: any, margin: number, indentText: string): any {
        let className = this.parseJSDocHeritageTypeReference();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocAugmentsTag(tagName, className, comments), start);
    }

    parseSatisfiesTag(start: number, tagName: any, margin: number, indentText: string): any {
        let typeExpression = this.parseJSDocTypeExpression(false);
        let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocSatisfiesTag(tagName, typeExpression, comments), start);
    }

    parseThrowsTag(start: number, tagName: any, margin: number, indentText: string): any {
        let typeExpression = this.tryParseTypeExpression();
        let comment = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocThrowsTag(tagName, typeExpression, comment), start);
    }

    parseImportTag(start: number, tagName: any, margin: number, indentText: string): any {
        let afterImportTagPos: any = this.scanner.TokenFullStart();
        let identifier: any = null;
        if (this.isIdentifier()) {
            identifier = this.parseIdentifier();
        }
        let importClause = this.tryParseImportClause(identifier, afterImportTagPos, SyntaxKind.TypeKeyword, true);
        let moduleSpecifier = this.parseModuleSpecifier();
        let attributes = this.tryParseImportAttributes();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocImportTag(tagName, importClause, moduleSpecifier, attributes, comments), start);
    }

    parseJSDocHeritageTypeReference(): any {
        let usedBrace = this.parseOptional(SyntaxKind.OpenBraceToken);
        let pos = this.nodePos();
        let typeName: any = this.parseJSDocIdentifierName(Diagnostic.Identifier_expected);
        while (this.parseOptional(SyntaxKind.DotToken)) {
            let name = this.parseJSDocIdentifierName(Diagnostic.Identifier_expected);
            typeName = this.finishNode(this.factory.NewQualifiedName(typeName, name), pos);
        }
        this.scanner.SetSkipJSDocLeadingAsterisks(true);
        let typeArguments = this.parseTypeArguments();
        this.scanner.SetSkipJSDocLeadingAsterisks(false);
        let node = this.finishNode(this.factory.NewTypeReferenceNode(typeName, typeArguments), pos);
        if (Boolean(usedBrace)) {
            this.skipWhitespace();
            this.parseExpected(SyntaxKind.CloseBraceToken);
        }
        return node;
    }

    parseThisTag(start: number, tagName: any, margin: number, indentText: string): any {
        let typeExpression = this.parseJSDocTypeExpression(true);
        this.skipWhitespace();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
        return this.finishNode(this.factory.NewJSDocThisTag(tagName, typeExpression, comments), start);
    }

    parseJSDocTypeNameWithNamespace(nested: boolean): any {
        let start: any = this.scanner.TokenStart();
        if (!(this.tokenIsIdentifierOrKeyword(this.token))) {
            return null;
        }
        let typeNameOrNamespaceName = this.parseJSDocIdentifierName(null);
        if (this.parseOptionalJsdoc(SyntaxKind.DotToken)) {
            let body = this.parseJSDocTypeNameWithNamespace(true);
            let jsDocNamespaceNode: any = this.factory.NewModuleDeclaration(null, SyntaxKind.NamespaceKeyword, typeNameOrNamespaceName, null, body);
            if (Boolean(nested)) {
                jsDocNamespaceNode.Flags |= NodeFlags.NestedNamespace;
            }
            return this.finishNode(jsDocNamespaceNode, start);
        }
        if (Boolean(nested)) {
            typeNameOrNamespaceName.Flags |= NodeFlags.IdentifierIsInJSDocNamespace;
        }
        return typeNameOrNamespaceName;
    }

    parseCallbackTagParameters(indent: number): any {
        let child: any = null;
        let parameters: any = [];
        let pos = this.nodePos();
        while (true) {
            const state = this.mark();
            child = this.parseChildParameterOrPropertyTag(PropertyLikeParse.CallbackParameter, indent, null);
            if (child == null) {
                this.rewind(state);
                break;
            }
            if (child.Kind === SyntaxKind.JSDocTemplateTag) {
                this.parseErrorAtRange(child.TagName().Loc, Diagnostic.A_JSDoc_template_tag_may_not_follow_a_typedef_callback_or_overload_tag);
            }
            else {
                parameters = append(parameters, child);
            }
        }
        return this.newNodeList(textRange(pos, this.nodePos()), parameters);
    }

    parseJSDocSignature(start: number, indent: number): any {
        let parameters = this.parseCallbackTagParameters(indent);
        let returnTag: any = null;
        const state = this.mark();
        if (this.parseOptionalJsdoc(SyntaxKind.AtToken)) {
            let tag = this.parseTag(null, indent);
            if (tag.Kind === SyntaxKind.JSDocReturnTag) {
                returnTag = tag;
            }
        }
        if (returnTag == null) {
            this.rewind(state);
        }
        return this.finishNode(this.factory.NewJSDocSignature(null, parameters, returnTag), start);
    }

    parseCallbackTag(start: number, tagName: any, indent: number, indentText: string): any {
        let fullName = this.parseJSDocTypeNameWithNamespace(false);
        if (fullName == null) {
            fullName = this.parseJSDocIdentifierName(Diagnostic.Identifier_expected);
        }
        this.skipWhitespace();
        let comment = this.parseTagComments(indent, null);
        let typeExpression = this.parseJSDocSignature(this.nodePos(), indent);
        if (comment == null) {
            comment = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        }
        let end: any = 0;
        if (comment != null) {
            end = this.nodePos();
        }
        else {
            end = typeExpression.End();
        }
        return this.finishNodeWithEnd(this.factory.NewJSDocCallbackTag(tagName, typeExpression, fullName, comment), start, end);
    }

    parseOverloadTag(start: number, tagName: any, indent: number, indentText: string): any {
        this.skipWhitespace();
        let comment = this.parseTagComments(indent, null);
        let typeExpression = this.parseJSDocSignature(start, indent);
        if (comment == null) {
            comment = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        }
        let end: any = 0;
        if (comment != null) {
            end = this.nodePos();
        }
        else {
            end = typeExpression.End();
        }
        return this.finishNodeWithEnd(this.factory.NewJSDocOverloadTag(tagName, typeExpression, comment), start, end);
    }

    parseTemplateTagTypeParameter(): any {
        let typeParameterPos = this.nodePos();
        let isBracketed: any = this.parseOptionalJsdoc(SyntaxKind.OpenBracketToken);
        if (Boolean(isBracketed)) {
            this.skipWhitespace();
        }
        let modifiers = this.parseModifiersEx(false, true, false);
        let name = this.parseJSDocIdentifierName(Diagnostic.Unexpected_token_A_type_parameter_name_was_expected_without_curly_braces);
        let defaultType: any = null;
        if (Boolean(isBracketed)) {
            this.skipWhitespace();
            this.parseExpected(SyntaxKind.EqualsToken);
            const saveContextFlags_0 = this.contextFlags;
            this.setContextFlags(NodeFlags.JSDoc, true);
            defaultType = this.parseJSDocType();
            this.contextFlags = saveContextFlags_0;
            this.parseExpected(SyntaxKind.CloseBracketToken);
        }
        if (this.nodeIsMissing(name)) {
            return null;
        }
        return this.finishNode(this.factory.NewTypeParameterDeclaration(modifiers, name, null, null, defaultType), typeParameterPos);
    }

    parseTemplateTag(start: number, tagName: any, indent: number, indentText: string): any {
        let constraint: any = null;
        if (this.token === SyntaxKind.OpenBraceToken) {
            constraint = this.parseJSDocTypeExpression(false);
        }
        let typeParameters = this.parseTemplateTagTypeParameters();
        let comments = this.parseTrailingTagComments(start, this.nodePos(), indent, indentText);
        return this.finishNode(this.factory.NewJSDocTemplateTag(tagName, constraint, typeParameters, comments), start);
    }

    parseJSDocEntityName(diagnosticMessage: string): any {
        let entity: any = this.parseJSDocIdentifierName(diagnosticMessage);
        if (this.parseOptional(SyntaxKind.OpenBracketToken)) {
            this.parseExpected(SyntaxKind.CloseBracketToken);
        }
        while (this.parseOptional(SyntaxKind.DotToken)) {
            let name = this.parseJSDocIdentifierName(Diagnostic.Identifier_expected);
            if (this.parseOptional(SyntaxKind.OpenBracketToken)) {
                this.parseExpected(SyntaxKind.CloseBracketToken);
            }
            let pos: any = entity.Pos();
            entity = this.finishNode(this.factory.NewQualifiedName(entity, name), pos);
        }
        return entity;
    }

    parseJSDocIdentifierName(diagnosticMessage: string): any {
        if (!(this.tokenIsIdentifierOrKeyword(this.token))) {
            if (diagnosticMessage != null) {
                this.parseErrorAtCurrentToken(diagnosticMessage);
            }
            else {
                if (this.isReservedWord(this.token)) {
                    this.parseErrorAtCurrentToken(Diagnostic.Identifier_expected_0_is_a_reserved_word_that_cannot_be_used_here, this.scanner.TokenText());
                }
            }
            return this.finishNode(this.newIdentifier(""), this.nodePos());
        }
        let pos: any = this.scanner.TokenStart();
        let end: any = this.scanner.TokenEnd();
        let text: any = this.scanner.TokenValue();
        this.nextTokenJSDoc();
        return this.finishNodeWithEnd(this.newIdentifier(text), pos, end);
    }

    parseTag(tags: any[], margin: number): any {
        if (this.token !== SyntaxKind.AtToken) {
            throw new Error("should be called only at the start of a tag");
        }
        let start: any = this.scanner.TokenStart();
        this.nextTokenJSDoc();
        let tagName = this.parseJSDocIdentifierName(Diagnostic.Identifier_expected);
        let indentText = this.skipWhitespaceOrAsterisk();
        let tag: any = null;
        switch (tagName.Text()) {
            case "implements":
            {
            tag = this.parseImplementsTag(start, tagName, margin, indentText);
            break;
            }
            case "augments":
            case "extends":
            {
            tag = this.parseAugmentsTag(start, tagName, margin, indentText);
            break;
            }
            case "public":
            {
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocPublicTag(tagName, comments), start);
            break;
            }
            case "private":
            {
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocPrivateTag(tagName, comments), start);
            break;
            }
            case "protected":
            {
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocProtectedTag(tagName, comments), start);
            break;
            }
            case "readonly":
            {
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocReadonlyTag(tagName, comments), start);
            break;
            }
            case "override":
            {
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocOverrideTag(tagName, comments), start);
            break;
            }
            case "deprecated":
            {
            this.hasDeprecatedTag = true;
            let comments = this.parseTrailingTagComments(start, this.nodePos(), margin, indentText);
            tag = this.finishNode(this.factory.NewJSDocDeprecatedTag(tagName, comments), start);
            break;
            }
            case "this":
            {
            tag = this.parseThisTag(start, tagName, margin, indentText);
            break;
            }
            case "arg":
            case "argument":
            case "param":
            {
            tag = this.parseParameterOrPropertyTag(start, tagName, PropertyLikeParse.Parameter, margin);
            break;
            }
            case "return":
            case "returns":
            {
            tag = this.parseReturnTag(tags, start, tagName, margin, indentText);
            break;
            }
            case "template":
            {
            tag = this.parseTemplateTag(start, tagName, margin, indentText);
            break;
            }
            case "type":
            {
            tag = this.parseTypeTag(tags, start, tagName, margin, indentText);
            break;
            }
            case "typedef":
            {
            tag = this.parseTypedefTag(start, tagName, margin, indentText);
            break;
            }
            case "callback":
            {
            tag = this.parseCallbackTag(start, tagName, margin, indentText);
            break;
            }
            case "overload":
            {
            tag = this.parseOverloadTag(start, tagName, margin, indentText);
            break;
            }
            case "satisfies":
            {
            tag = this.parseSatisfiesTag(start, tagName, margin, indentText);
            break;
            }
            case "see":
            {
            tag = this.parseSeeTag(start, tagName, margin, indentText);
            break;
            }
            case "exception":
            case "throws":
            {
            tag = this.parseThrowsTag(start, tagName, margin, indentText);
            break;
            }
            case "import":
            {
            tag = this.parseImportTag(start, tagName, margin, indentText);
            break;
            }
            default: {
            tag = this.parseUnknownTag(start, tagName, margin, indentText);
            break; }
        }
        if (tag == null) {
            throw new Error("tag should not be nil");
        }
        return tag;
    }

}

export function parseSourceFile(sourceText: string, jsx = false): { statements: ASTNode[]; diagnostics: Diagnostic[]; } {
    const parser = new GeneratedParser();
    parser.init(sourceText, jsx);
    const statements = parser.parseSourceFileStatements(p => p.parseStatement());
    return { statements, diagnostics: parser.diagnostics };
}

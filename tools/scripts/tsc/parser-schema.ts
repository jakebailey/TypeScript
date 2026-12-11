/** Shared type definitions, loader, and validator for the machine-readable TypeScript parser spec. */

import * as fs from "node:fs";
import * as path from "node:path";
import { repoRoot as ROOT } from "../gen/utils.mts";
import {
    GRAMMAR_FILES,
    parseGrammarFiles,
} from "./grammar-parser.ts";
import { api as astApi } from "./schema.ts";

// ────────────────────────────────────────────────────────────────────────────
// Spec type definitions
// ────────────────────────────────────────────────────────────────────────────

export interface KeywordEntry {
    kind: string;
    text: string;
    scope?: string;
}

export interface KeywordGroup {
    scope: string;
    tokens: KeywordEntry[];
}

export interface LiteralSpec {
    scope: string;
    pattern: string;
}

export interface CommentsSpec {
    line: string;
    blockStart: string;
    blockEnd: string;
    jsdocStart: string;
    tripleSlashAttributes?: string[];
}

export interface RescanRule {
    name: string;
    from: string;
    to?: string;
    prefix?: string;
    advance?: number;
    strict?: boolean;
}

export interface JsxModeSpec {
    delimiters: Record<string, string>;
    invalid: Record<string, string>;
    text: string;
    whitespaceText: string;
}

export interface JSDocModeSpec {
    tokens: Record<string, string>;
}

export interface TokensSpec {
    keywords: Record<string, KeywordGroup>;
    punctuation: Record<string, string>;
    literals: Record<string, LiteralSpec>;
    comments: CommentsSpec;
    rescans: RescanRule[];
    jsxMode?: JsxModeSpec;
    jsdocMode?: JSDocModeSpec;
    escapes?: Record<string, string>;
    regexFlags?: Record<string, string>;
    lexical?: Record<string, string>;
    chars?: {
        whitespaceSingleLine: number[];
        lineBreaks: number[];
    };
}

export interface OperatorEntry {
    kind: string;
    text: string;
    scope?: string;
    disallowIn?: boolean;
    noLineTerminator?: boolean;
    rhsIsType?: boolean;
}

export interface PrecedenceLevel {
    name: string;
    assoc: "left" | "right" | "nonassoc";
    sameLevelAs?: string;
    operators: OperatorEntry[];
}

export interface GrammarPrecedenceSpec {
    belowBinary: string[];
    aboveBinary: string[];
    type: string[];
}

export interface PrecedenceSpec {
    levels: PrecedenceLevel[];
    grammarOrder?: GrammarPrecedenceSpec;
}

// ────────────────────────────────────────────────────────────────────────────
// Target-independent Type and Expression IR
// ────────────────────────────────────────────────────────────────────────────

export type EnumGroup =
    | "NodeFlags"
    | "ModifierFlags"
    | "ParseFlags"
    | "TokenFlags"
    | "Tristate"
    | "Precedence"
    | "ModuleKind"
    | "Diagnostic"
    | "Context"
    | "PropertyLikeParse";

export type TypeRef =
    | { kind: "named"; name: string; }
    | { kind: "list"; elem: TypeRef; }
    | { kind: "fn"; ret: TypeRef; }
    | { kind: "tuple"; fields: { name: string; type: TypeRef; }[]; };

export type Expr =
    | { kind: "ident"; name: string; }
    | { kind: "int"; value: number; }
    | { kind: "bool"; value: boolean; }
    | { kind: "string"; value: string; }
    | { kind: "null"; }
    | { kind: "token"; token: string; }
    | { kind: "enum"; group: EnumGroup; member: string; }
    | { kind: "state"; name: string; }
    | { kind: "ruleRef"; rule: string; }
    | { kind: "unary"; op: "!" | "-"; arg: Expr; }
    | { kind: "binary"; op: string; left: Expr; right: Expr; }
    | { kind: "ternary"; cond: Expr; then: Expr; else: Expr; }
    | { kind: "field"; target: Expr; name: string; }
    | { kind: "index"; target: Expr; index: Expr; }
    | { kind: "slice"; target: Expr; start: Expr; end: Expr; }
    | { kind: "call"; callee: Expr; args: Expr[]; }
    | { kind: "listLit"; elements: Expr[]; }
    | { kind: "tuple"; elements: Expr[]; }
    | { kind: "lambda"; body: Step[]; };

export type Condition =
    | { const: boolean; }
    | { token: string; }
    | { notToken: string; }
    | { tokenIn: string[]; }
    | { tokenNotIn: string[]; }
    | { tokenGt: string; }
    | { predicate: string; args?: Expr[]; }
    | { fn: Expr; args?: Expr[]; op?: string; value?: Expr; }
    | { lookAhead: string; }
    | { flag: string; }
    | { optional: string; }
    | { expect: string; diagnostic?: string; shouldAdvance?: boolean; }
    | { var: Expr; op?: string; value?: Expr; }
    | { tokenFlag: string; }
    | { rescan: "LessThanToken" | "GreaterThanToken" | "SlashToken" | "QuestionToken" | "AsteriskEqualsToken" | "HashToken"; equals: string; }
    | { nodeKind: Expr; is?: string; isNot?: string; }
    | { not: Condition; }
    | { and: Condition[]; }
    | { or: Condition[]; }
    | {
        switch: {
            on?: Expr;
            cases: { tokens: string[]; result: Condition; }[];
            default: Condition;
        };
    };

export interface ContextErrorRule {
    cond: Condition;
    diagnostic: string;
    args?: Expr[];
}

export interface ContextErrorSpec {
    default: string;
    defaultArgs?: Expr[];
    when?: ContextErrorRule[];
}

export interface ParsingContextSpec {
    comment?: string;
    element: Condition;
    terminator: Condition;
    error: ContextErrorSpec;
}

export interface ParamSpec {
    name: string;
    type: TypeRef;
}

export interface PredicateSpec {
    pure?: boolean;
    params?: ParamSpec[];
    returnType?: TypeRef;
    advance?: boolean;
    body?: Condition;
    steps?: Step[];
    comment?: string;
}

export interface ConstructSpec {
    node: string;
    args: Expr[];
    posVar?: Expr;
    finish?: boolean;
    jsdoc?: boolean;
    jsdocVar?: string;
    checkJS?: boolean;
    checkCJS?: boolean;
    return?: boolean;
    bind?: string;
    declare?: boolean;
}

export interface BracketedSpec {
    open: string;
    close: string;
    openDiagnostic?: Expr;
    ignoreMissingOpen?: Expr;
    captureMultiline?: string;
    body: Step[];
    missingBody?: Step[];
}

export interface ListStepSpec {
    kind: "list" | "delimited" | "bracketed";
    context: string;
    element: string;
    open?: string;
    close?: string;
    bind?: string;
    declare?: boolean;
    return?: boolean;
}

export type Step =
    | { expect: string; diagnostic?: string; shouldAdvance?: boolean; asTokenNode?: boolean; bind?: string; declare?: boolean; }
    | { expectVar: Expr; }
    | { optional: string; bind?: string; declare?: boolean; }
    | { optionalToken: string; bind: string; declare?: boolean; }
    | { tokenNode: true; bind: string; declare?: boolean; }
    | { captureToken: string; declare?: boolean; }
    | { nodePos: string; declare?: boolean; }
    | { jsdocInfo: string; declare?: boolean; }
    | { captureLineBreak: string; declare?: boolean; }
    | { bracketed: BracketedSpec; }
    | { ref: string; args?: Expr[]; bind?: string | string[]; declare?: boolean; return?: boolean; withContext?: { flag: Expr; value: boolean; }; }
    | { helper: string; args?: Expr[]; bind?: string | string[]; declare?: boolean; return?: boolean; }
    | { list: ListStepSpec; }
    | { semicolon: "required" | "tryWithErrorAfter" | "typeMember"; after?: Expr; }
    | { switch: { on?: Expr; cases: { tokens?: string[]; values?: string[]; body: Step[]; fallthrough?: boolean; }[]; default?: Step[]; }; }
    | { if: { cond: Condition; then: Step[]; else?: Step[]; }; }
    | { while: { cond: Condition; body: Step[]; }; }
    | { loop: Step[]; }
    | { forRange: { elem: string; slice: Expr; body: Step[]; }; }
    | { break: true; }
    | { continue: true; }
    | { declare: { name: string | string[]; type?: TypeRef; init?: Expr; }; }
    | { assign: { target: Expr; expr: Expr; op?: string; }; }
    | { construct: ConstructSpec; }
    | { finish: { node: Expr; posVar?: Expr; bind?: string; declare?: boolean; return?: boolean; }; }
    | { return: Expr | null; }
    | { nextToken: true; bind?: string; declare?: boolean; }
    | { rescan: "AsteriskEqualsToken" | "QuestionToken" | "GreaterThanToken" | "LessThanToken" | "SlashToken" | "TemplateToken" | "TemplateTokenTagged" | "JsxIdentifier" | "JsxText" | "JsxToken" | "JsxAttributeValue"; bind?: string; declare?: boolean; }
    | { mark: string; }
    | { rewind: string; }
    | { error: { diagnostic: string; at?: "current" | "pos" | "range" | "span"; range?: Expr; start?: Expr; end?: Expr; args?: Expr[]; }; }
    | { assert: { cond: Condition; message: string; }; }
    | { panic: string; }
    | { saveContextFlags: { clear?: Expr; set?: Expr; flags?: { flag: string; value: Expr; }[]; body: Step[]; }; }
    | { saveAwaitIdentifier: Step[]; }
    | { call: { expr: Expr; bind?: string | string[]; declare?: boolean; return?: boolean; }; };

export interface ProductionSpec {
    returnType: TypeRef;
    grammar?: string;
    grammarParams?: string[];
    params?: ParamSpec[];
    pos?: boolean;
    jsdoc?: boolean;
    category?: "statement" | "declaration" | "type" | "expression" | "jsx" | "helper";
    treesitterName?: string;
    steps: Step[];
    comment?: string;
}

export interface HostMemberContract {
    type: string;
    description: string;
}

export interface HostMethodContract {
    params: string;
    returns: string;
    description: string;
}

/**
 * Explicit host runtime contract required by any target language generator
 * (Go, TypeScript, Rust, C#, etc.) consuming the `.tsg` parser specification.
 * `validateParserSpec` enforces that every host state access, host helper call,
 * and builtin call in `.tsg` is declared here or defined as a spec rule/predicate.
 */
export const HOST_CONTRACT = {
    states: {
        token: { type: "Kind", description: "Current lookahead token kind" },
        pos: { type: "int", description: "Full start byte/code-unit offset of the current token (including leading trivia)" },
        tokenStart: { type: "int", description: "Start offset of the current token excluding leading trivia" },
        tokenEnd: { type: "int", description: "End offset of the current token" },
        tokenFullStart: { type: "int", description: "Full start offset of the current token including leading trivia" },
        tokenText: { type: "string", description: "Raw source slice of the current token" },
        tokenValue: { type: "string", description: "Decoded value of the current identifier/literal token" },
        tokenFlags: { type: "TokenFlags", description: "Scanner flags on the current token (line break, unicode escape, etc.)" },
        hasLineBreak: { type: "bool", description: "Whether a line terminator preceded the current token" },
        sourceText: { type: "string", description: "Full input source text" },
        sourceFlags: { type: "NodeFlags", description: "Accumulated source-file-level flags (e.g. dynamic import, import.meta)" },
        contextFlags: { type: "NodeFlags", description: "Active grammar context flags (Yield, Await, DisallowIn, Ambient, etc.)" },
        parsingContexts: { type: "uint32", description: "Bitmask of enclosing ParsingContext error-recovery frames" },
        jsdoc: { type: "JSDocInfo", description: "Leading JSDoc trivia summary captured before a node" },
        hasDeprecatedTag: { type: "bool", description: "Whether the current JSDoc comment contains an @deprecated tag" },
        hasAwaitId: { type: "bool", description: "Whether the current top-level statement saw an 'await' identifier" },
        importPhase: { type: "Kind", description: "Unescaped import phase keyword ('defer'/'source') on the current token" },
        diagnosticCount: { type: "int", description: "Number of parse diagnostics emitted so far" },
        lastDiagnostic: { type: "Diagnostic", description: "Most recently emitted parse diagnostic" },
        notParenthesizedArrow: { type: "Set<int>", description: "Memoization set of token positions ruled out as arrow-function heads" },
        scanner: { type: "Scanner", description: "Underlying lexical scanner handle (for rescan and JSDoc asterisk mode)" },
    } as Record<string, HostMemberContract>,
    methods: {
        "nextToken": { params: "", returns: "Kind", description: "Advance to the next token (reporting escaped-keyword errors)" },
        "nextTokenWithoutCheck": { params: "", returns: "Kind", description: "Advance to the next token without keyword-escape diagnostics" },
        "lookAhead": { params: "callback: () -> bool", returns: "bool", description: "Speculatively run callback and always restore parser/scanner state" },
        "setContextFlags": { params: "flags: NodeFlags, value: bool", returns: "void", description: "Set or clear the given NodeFlags bits in contextFlags" },
        "parseExpected": { params: "kind: Kind", returns: "bool", description: "Consume token if it matches kind, otherwise emit missing-token diagnostic" },
        "parseOptional": { params: "kind: Kind", returns: "bool", description: "Consume token and return true if it matches kind" },
        "parseList": { params: "ctx: ParsingContext, elem: () -> Node", returns: "NodeList", description: "Parse a list of elements with error recovery until ctx terminator" },
        "parseDelimitedList": { params: "ctx: ParsingContext, elem: () -> Node", returns: "NodeList", description: "Parse a comma-delimited list with error recovery; returns null if elem returns null" },
        "parseEmptyNodeList": { params: "", returns: "NodeList", description: "Create a zero-length non-missing NodeList at the current position" },
        "createMissingList": { params: "", returns: "NodeList", description: "Create a zero-length missing NodeList sentinel at the current position" },
        "newNodeList": { params: "loc: TextRange, nodes: Node[]", returns: "NodeList", description: "Wrap a node slice and span into a NodeList" },
        "newModifierList": { params: "loc: TextRange, nodes: Node[]", returns: "ModifierList", description: "Wrap modifier/decorator nodes into a ModifierList with precomputed ModifierFlags" },
        "newIdentifier": { params: "text: string", returns: "Node", description: "Allocate an Identifier node (tracking top-level 'await' identifiers)" },
        "createIdentifier": { params: "isId: bool", returns: "Node", description: "Consume current token as Identifier if isId, otherwise create missing Identifier" },
        "createIdentifierWithDiagnostic": { params: "isId: bool, diag: DiagnosticMessage", returns: "Node", description: "Like createIdentifier with a custom diagnostic on missing identifier" },
        "createMissingIdentifier": { params: "", returns: "Node", description: "Create a zero-length missing Identifier at the current position" },
        "createMissingIdentifierAt": { params: "pos: int", returns: "Node", description: "Create a zero-length missing Identifier at pos" },
        "finishNodeWithEnd": { params: "node: Node, pos: int, end: int", returns: "Node", description: "Attach explicit [pos, end) span, context flags, and error bit to node" },
        "withJSDoc": { params: "node: Node, info: JSDocInfo", returns: "Node", description: "Associate leading JSDoc comments with node" },
        "checkJSSyntax": { params: "node: Node", returns: "Node", description: "Attach JS-mode diagnostics when parsing JavaScript files" },
        "canParseSemicolon": { params: "", returns: "bool", description: "Return true if a semicolon or ASI boundary is present" },
        "parseSemicolonAfterPropertyName": { params: "name: Node, type: Node, init: Node", returns: "void", description: "Consume semicolon or emit property-declaration semicolon diagnostic" },
        "parseErrorAtRange": { params: "loc: TextRange, msg: DiagnosticMessage, ...args", returns: "void", description: "Emit a parse diagnostic at loc" },
        "parseErrorForMissingSemicolonAfter": { params: "node: Node", returns: "void", description: "Emit a missing-semicolon diagnostic after node" },
        "skipRangeTrivia": { params: "loc: TextRange", returns: "TextRange", description: "Trim leading trivia from loc.Pos()" },
        "makeBinaryExpression": { params: "left: Node, op: Node, right: Node, pos: int", returns: "Node", description: "Construct and finish a BinaryExpression (checking CJS module indicators)" },
        "reportInvalidExponentiationLeftOperand": { params: "expr: Node, op: Kind", returns: "void", description: "Report unary-before-** grammar error" },
        "convertEntityNameExpressionToEntityName": { params: "expr: Node", returns: "Node", description: "Convert PropertyAccessExpression chain into QualifiedName" },
        "unparseExpressionWithTypeArguments": { params: "expr: Node, typeArgs: NodeList, parent: Node", returns: "void", description: "Reparent expression and type arguments unwrapped from ExpressionWithTypeArguments" },
        "tryReparseOptionalChain": { params: "expr: Node", returns: "bool", description: "Return true if expr is part of an optional chain" },
        "getTemplateLiteralRawText": { params: "start: int, end: int", returns: "string", description: "Compute raw template literal text with normalized CRLF" },
        "reScanTemplateToken": { params: "isTagged: bool", returns: "Kind", description: "Rescan template literal token or continuation after '}'" },
        "scanJsxAttributeValue": { params: "", returns: "Kind", description: "Scan JSX attribute string (non-escaping) or expression token" },
        "scanner.SetSkipJSDocLeadingAsterisks": { params: "skip: bool", returns: "void", description: "Toggle skipping leading '*' inside JSDoc type expressions" },
        "scanner.ResetPos": { params: "pos: int", returns: "void", description: "Reposition the scanner to pos" },
        "scanner.ReScanHashToken": { params: "", returns: "Kind", description: "Rescan '#id' as '#' followed by identifier" },
        "scanner.TokenFlags": { params: "", returns: "TokenFlags", description: "Read scanner flags on the current token" },
        "scanner.TokenValue": { params: "", returns: "string", description: "Read decoded value of the current token" },
        "nextTokenJSDoc": { params: "", returns: "Kind", description: "Advance to the next JSDoc comment token" },
        "parseExpectedJSDoc": { params: "kind: Kind", returns: "bool", description: "Consume kind in JSDoc mode or emit missing-token diagnostic" },
        "parseExpectedTokenJSDoc": { params: "kind: Kind", returns: "Node", description: "Consume kind as a token node in JSDoc mode" },
        "parseOptionalToken": { params: "kind: Kind", returns: "Node", description: "Consume kind as a token node if present, else return null" },
        "skipWhitespace": { params: "", returns: "void", description: "Skip JSDoc whitespace and newlines unless followed by EOF" },
        "skipWhitespaceOrAsterisk": { params: "", returns: "string", description: "Skip JSDoc whitespace/leading asterisks and return indentation text" },
        "parseTrailingTagComments": { params: "pos: int, end: int, margin: int, indentText: string", returns: "NodeList", description: "Parse trailing comment text/links after a JSDoc tag" },
        "parseTagComments": { params: "indent: int, initialMargin: *string", returns: "NodeList", description: "Parse JSDoc comment body lines and inline {@link} tags" },
        "tryParseTypeExpression": { params: "", returns: "Node", description: "Parse a braced JSDoc {Type} expression unless starting an inline {@link}" },
        "parseTypedefTag": { params: "start: int, tagName: IdentifierNode, indent: int, indentText: string", returns: "Node", description: "Parse @typedef tag and child @property/@type tags" },
        "parseSeeTag": { params: "start: int, tagName: IdentifierNode, indent: int, indentText: string", returns: "Node", description: "Parse @see tag with optional entity reference and comments" },
        "parseChildParameterOrPropertyTag": { params: "target: PropertyLikeParse, indent: int, name: EntityName", returns: "Node", description: "Parse a nested @param/@property tag belonging to a parent tag" },
        "parseTemplateTagTypeParameters": { params: "", returns: "TypeParameterList", description: "Parse comma-separated @template type parameters" },
        "parseErrorAt": { params: "pos: int, end: int, msg: DiagnosticMessage, ...args", returns: "void", description: "Emit a parse diagnostic covering [pos, end)" },
        "parseErrorAtCurrentToken": { params: "msg: DiagnosticMessage, ...args", returns: "void", description: "Emit a parse diagnostic at the current token" },
    } as Record<string, HostMethodContract>,
    builtins: {
        append: { params: "list: T[], ...items: T", returns: "T[]", description: "Append items to a mutable node list" },
        newList: { params: "len: int, cap: int", returns: "Node[]", description: "Allocate a node buffer with initial length and capacity hint" },
        cloneList: { params: "list: Node[]", returns: "Node[]", description: "Finalize/copy a temporary node buffer into durable AST storage" },
        singleList: { params: "node: Node", returns: "Node[]", description: "Create a durable 1-element node slice" },
        newNode: { params: "KindName, ...args", returns: "Node", description: "Instantiate an AST node without finishing its span" },
        setParent: { params: "child: Node, parent: Node", returns: "void", description: "Update child's parent pointer when target AST tracks parent links" },
        textRange: { params: "pos: int, end: int", returns: "TextRange", description: "Create a [pos, end) source span" },
        lastOrNil: { params: "list: T[]", returns: "T | null", description: "Return last element of list or null if empty" },
        len: { params: "list: T[]", returns: "int", description: "Return length of list" },
        min: { params: "a: int, b: int", returns: "int", description: "Return minimum of two integers" },
        some: { params: "list: T[], pred: (T) -> bool", returns: "bool", description: "Return true if any element satisfies pred" },
        skipTrivia: { params: "text: string, pos: int", returns: "int", description: "Advance pos past leading whitespace and comments" },
        getTextOfNode: { params: "text: string, node: Node, includeTrivia: bool", returns: "string", description: "Extract source text for node" },
        tokenToString: { params: "kind: Kind", returns: "string", description: "Map SyntaxKind to its canonical source spelling" },
        tokenIsIdentifierOrKeyword: { params: "kind: Kind", returns: "bool", description: "Return true if kind is Identifier or any keyword" },
        isReservedWord: { params: "kind: Kind", returns: "bool", description: "Return true if kind is a reserved word" },
        getBinaryOperatorPrecedence: { params: "kind: Kind", returns: "Precedence", description: "Look up binary operator precedence from precedence.tsg" },
        modifiersToFlags: { params: "nodes: Node[]", returns: "ModifierFlags", description: "Compute ModifierFlags bitmask from modifier nodes" },
        nodeIsPresent: { params: "node: Node", returns: "bool", description: "Return true if node is non-null and non-missing" },
        nodeIsMissing: { params: "node: Node", returns: "bool", description: "Return true if node is zero-length missing" },
        isOptionalChainNode: { params: "node: Node", returns: "bool", description: "Return true if node has NodeFlags.OptionalChain" },
        isPropertyAccessExpression: { params: "node: Node", returns: "bool", description: "Return true if node.Kind == PropertyAccessExpression" },
        isTypeReferenceNode: { params: "node: Node", returns: "bool", description: "Return true if node.Kind == TypeReference" },
        isIdentifierNode: { params: "node: Node", returns: "bool", description: "Return true if node.Kind == Identifier" },
        isJSDocReturnTag: { params: "node: Node", returns: "bool", description: "Return true if node.Kind == JSDocReturnTag" },
        isJSDocTypeTag: { params: "node: Node", returns: "bool", description: "Return true if node.Kind == JSDocTypeTag" },
        newDiagnostic: { params: "file: Node, loc: TextRange, msg: DiagnosticMessage, ...args", returns: "Diagnostic", description: "Construct a detached Diagnostic" },
        next: { params: "", returns: "Kind", description: "Shorthand for nextToken()" },
        tokenNode: { params: "", returns: "Node", description: "Consume current token as a finished Token AST node" },
        rescanGreaterThan: { params: "", returns: "Kind", description: "Rescan '>' into '>=', '>>', '>>>', '>>=', or '>>>='" },
        invokeRule: { params: "ruleFn: () -> Node", returns: "Node", description: "Invoke a first-class rule callback" },
    } as Record<string, HostMethodContract>,
} as const;

export function deriveCamelMethodName(ruleName: string): string {
    if (/^(TryParse|Parse|Should|Create|Make|Current)/.test(ruleName)) {
        return ruleName[0].toLowerCase() + ruleName.slice(1);
    }
    return `parse${ruleName}`;
}

export interface ParserSpec {
    tokens: TokensSpec;
    precedence: PrecedenceSpec;
    contexts: Record<string, ParsingContextSpec>;
    predicates: Record<string, PredicateSpec>;
    productions: Record<string, ProductionSpec>;
    syntaxRules?: Record<string, string>;
}

// ────────────────────────────────────────────────────────────────────────────
// Spec file discovery & loading
// ────────────────────────────────────────────────────────────────────────────

export const PARSER_SPEC_DIR = path.join(ROOT, "tools/scripts/tsc/parser");

export const SPEC_PART_FILES = GRAMMAR_FILES;

export function getSpecInputFiles(): string[] {
    return SPEC_PART_FILES
        .map(f => path.join(PARSER_SPEC_DIR, f))
        .filter(f => fs.existsSync(f));
}

export function loadParserSpec(): ParserSpec {
    const spec = parseGrammarFiles(PARSER_SPEC_DIR, SPEC_PART_FILES);
    validateParserSpec(spec);
    return spec;
}

// ────────────────────────────────────────────────────────────────────────────
// Cross-validation against ast.json
// ────────────────────────────────────────────────────────────────────────────

export function validateParserSpec(spec: ParserSpec): void {
    const errors: string[] = [];
    const validKinds = new Set<string>();
    for (const el of astApi.kindElements()) {
        if (el.name) validKinds.add(el.name);
    }
    for (const marker of astApi.kindMarkers()) {
        validKinds.add(marker.name);
    }

    const validNodes = new Set<string>(astApi.nodes().map(n => n.name));
    validNodes.add("Modifier");

    const checkKind = (kind: string, where: string) => {
        if (!validKinds.has(kind)) {
            throw new Error(`Parser spec references unknown SyntaxKind "${kind}" in ${where}`);
        }
    };

    const checkCondition = (cond: Condition, where: string) => {
        if ("token" in cond) checkKind(cond.token, where);
        else if ("notToken" in cond) checkKind(cond.notToken, where);
        else if ("tokenIn" in cond) cond.tokenIn.forEach(k => checkKind(k, where));
        else if ("tokenNotIn" in cond) cond.tokenNotIn.forEach(k => checkKind(k, where));
        else if ("tokenGt" in cond) checkKind(cond.tokenGt, where);
        else if ("optional" in cond) checkKind(cond.optional, where);
        else if ("not" in cond) checkCondition(cond.not, where);
        else if ("and" in cond) cond.and.forEach(c => checkCondition(c, where));
        else if ("or" in cond) cond.or.forEach(c => checkCondition(c, where));
        else if ("switch" in cond) {
            for (const c of cond.switch.cases) {
                c.tokens.forEach(k => checkKind(k, where));
                checkCondition(c.result, where);
            }
            checkCondition(cond.switch.default, where);
        }
    };

    const checkSteps = (steps: Step[], where: string) => {
        for (const step of steps) {
            if ("expect" in step) checkKind(step.expect, where);
            else if ("optional" in step) checkKind(step.optional, where);
            else if ("optionalToken" in step) checkKind(step.optionalToken, where);
            else if ("ref" in step) {
                const target = spec.productions[step.ref];
                if (target) {
                    const expectedArgs = target.params?.length ?? 0;
                    const gotArgs = step.args?.length ?? 0;
                    if (gotArgs !== expectedArgs) {
                        errors.push(`${where}: call to '${step.ref}' passes ${gotArgs} arg(s), expected ${expectedArgs}`);
                    }
                }
            }
            else if ("bracketed" in step) {
                checkKind(step.bracketed.open, where);
                checkKind(step.bracketed.close, where);
                checkSteps(step.bracketed.body, where);
                if (step.bracketed.missingBody) checkSteps(step.bracketed.missingBody, where);
            }
            else if ("list" in step) {
                if (Object.keys(spec.contexts).length > 0 && !spec.contexts[step.list.context]) {
                    throw new Error(`Unknown ParsingContext "${step.list.context}" in ${where}`);
                }
                if (step.list.open) checkKind(step.list.open, where);
                if (step.list.close) checkKind(step.list.close, where);
            }
            else if ("switch" in step) {
                for (const c of step.switch.cases) {
                    if (c.tokens) c.tokens.forEach(k => checkKind(k, where));
                    checkSteps(c.body, where);
                }
                if (step.switch.default) checkSteps(step.switch.default, where);
            }
            else if ("if" in step) {
                checkCondition(step.if.cond, where);
                checkSteps(step.if.then, where);
                if (step.if.else) checkSteps(step.if.else, where);
            }
            else if ("while" in step) {
                checkCondition(step.while.cond, where);
                checkSteps(step.while.body, where);
            }
            else if ("construct" in step) {
                if (!validNodes.has(step.construct.node)) {
                    throw new Error(`Unknown AST node "${step.construct.node}" in ${where}`);
                }
            }
            else if ("saveContextFlags" in step) {
                checkSteps(step.saveContextFlags.body, where);
            }
            else if ("saveAwaitIdentifier" in step) {
                checkSteps(step.saveAwaitIdentifier, where);
            }
            else if ("loop" in step) {
                checkSteps(step.loop, where);
            }
            else if ("forRange" in step) {
                checkSteps(step.forRange.body, where);
            }
        }
    };

    // Validate tokens
    for (const [groupName, group] of Object.entries(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            checkKind(tok.kind, `tokens.keywords.${groupName}`);
        }
    }
    for (const kind of Object.keys(spec.tokens.punctuation)) {
        checkKind(kind, "tokens.punctuation");
    }
    for (const r of spec.tokens.rescans) {
        checkKind(r.from, `tokens.rescans.${r.name}.from`);
        if (r.to) checkKind(r.to, `tokens.rescans.${r.name}.to`);
    }
    if (spec.tokens.jsxMode) {
        for (const kind of Object.keys(spec.tokens.jsxMode.delimiters)) {
            checkKind(kind, "tokens.jsxMode.delimiters");
        }
        checkKind(spec.tokens.jsxMode.text, "tokens.jsxMode.text");
        checkKind(spec.tokens.jsxMode.whitespaceText, "tokens.jsxMode.whitespaceText");
    }
    if (spec.tokens.jsdocMode) {
        for (const kind of Object.keys(spec.tokens.jsdocMode.tokens)) {
            checkKind(kind, "tokens.jsdocMode.tokens");
        }
    }

    // Validate precedence operators
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            checkKind(op.kind, `precedence.${level.name}`);
        }
    }

    // Validate contexts
    for (const [ctxName, ctx] of Object.entries(spec.contexts)) {
        checkCondition(ctx.element, `contexts.${ctxName}.element`);
        checkCondition(ctx.terminator, `contexts.${ctxName}.terminator`);
        if (ctx.error.when) {
            for (const rule of ctx.error.when) {
                checkCondition(rule.cond, `contexts.${ctxName}.error.when`);
            }
        }
    }

    // Validate predicates
    for (const [predName, pred] of Object.entries(spec.predicates)) {
        if (pred.steps) {
            checkSteps(pred.steps, `predicates.${predName}`);
        }
        else if (pred.body) {
            checkCondition(pred.body, `predicates.${predName}`);
        }
        else {
            errors.push(`predicates.${predName}: must define body or steps`);
        }
    }

    // Validate productions
    for (const [prodName, prod] of Object.entries(spec.productions)) {
        checkSteps(prod.steps, `productions.${prodName}`);
    }

    // Validate all host states, host helper calls, and builtin calls against HOST_CONTRACT + spec
    const knownProdMethods = new Set<string>(
        Object.keys(spec.productions).flatMap(n => [n, deriveCamelMethodName(n)]),
    );
    const knownPredicates = new Set<string>(Object.keys(spec.predicates));
    const checkHostExpr = (obj: unknown, where: string) => {
        if (!obj || typeof obj !== "object") return;
        if (Array.isArray(obj)) {
            for (const x of obj) checkHostExpr(x, where);
            return;
        }
        const r = obj as Record<string, unknown>;
        if (r.kind === "state" && typeof r.name === "string") {
            const name = r.name;
            if (
                !(name in HOST_CONTRACT.states) &&
                !(name in HOST_CONTRACT.methods) &&
                !knownProdMethods.has(name) &&
                !knownPredicates.has(name)
            ) {
                errors.push(`${where}: undeclared host state/method '@${name}' (add to HOST_CONTRACT or define in .tsg)`);
            }
        }
        if (typeof r.helper === "string") {
            const name = r.helper;
            if (
                !(name in HOST_CONTRACT.methods) &&
                !knownProdMethods.has(name) &&
                !knownPredicates.has(name)
            ) {
                errors.push(`${where}: undeclared host helper '@${name}' (add to HOST_CONTRACT or define in .tsg)`);
            }
        }
        if (r.kind === "call" && r.callee && typeof r.callee === "object" && (r.callee as Record<string, unknown>).kind === "ident") {
            const name = (r.callee as Record<string, unknown>).name as string;
            if (
                !(name in HOST_CONTRACT.builtins) &&
                !(name in HOST_CONTRACT.methods) &&
                !knownProdMethods.has(name) &&
                !knownPredicates.has(name)
            ) {
                errors.push(`${where}: undeclared builtin/call '${name}' (add to HOST_CONTRACT or define in .tsg)`);
            }
        }
        for (const v of Object.values(r)) checkHostExpr(v, where);
    };
    for (const [ctxName, ctx] of Object.entries(spec.contexts)) checkHostExpr(ctx, `contexts.${ctxName}`);
    for (const [predName, pred] of Object.entries(spec.predicates)) checkHostExpr(pred, `predicates.${predName}`);
    for (const [prodName, prod] of Object.entries(spec.productions)) checkHostExpr(prod, `productions.${prodName}`);

    if (errors.length > 0) {
        throw new Error(`Parser spec validation failed:\n  ${errors.join("\n  ")}`);
    }
}

/** Build a lookup map from SyntaxKind name to its literal text (for TextMate / Tree-sitter / Grammarkdown). */
export function buildTokenTextMap(spec: ParserSpec): Map<string, string> {
    const map = new Map<string, string>();
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            map.set(tok.kind, tok.text);
        }
    }
    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        map.set(kind, text);
    }
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            if (!map.has(op.kind)) {
                map.set(op.kind, op.text);
            }
        }
    }
    return map;
}

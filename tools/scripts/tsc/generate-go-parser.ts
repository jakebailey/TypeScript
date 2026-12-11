/**
 * Go Parser code generator: reads tools/scripts/tsc/parser/*.json and produces
 * tsc/internal/parser/parser_generated.go
 *
 * Generates:
 *   - Compact L1-cache-resident [ast.KindCount] bitmask tables for list terminators
 *     and token classification / start-of-construct predicates
 *   - ParsingContext enum and graceful error-recovery functions
 *     (parsingContextErrors, isListElement, isListTerminator)
 *   - Declarative token and lookahead predicates
 *   - Recursive-descent grammar production methods with graceful error recovery
 */

import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { GeneratedFile } from "../gen/generatedFile.mts";
import {
    formatFilesSync,
    parseGeneratorArgs,
    repoRoot as ROOT,
} from "../gen/utils.mts";
import {
    type Condition,
    deriveCamelMethodName,
    type Expr,
    getSpecInputFiles,
    loadParserSpec,
    type ParserSpec,
    type PredicateSpec,
    type ProductionSpec,
    type Step,
    type TypeRef,
} from "./parser-schema.ts";

function goContextName(ctx: string): string {
    return ctx.startsWith("PC") ? ctx : `PC${ctx}`;
}

const OUTPUT_PATH = path.join(ROOT, "tsc/internal/parser/parser_generated.go");
export const outputs = [OUTPUT_PATH];

// ────────────────────────────────────────────────────────────────────────────
// CodeWriter helper
// ────────────────────────────────────────────────────────────────────────────

class CodeWriter {
    private lines: string[] = [];
    private indent = 0;

    write(line = "") {
        if (line === "") {
            this.lines.push("");
        }
        else {
            this.lines.push("\t".repeat(this.indent) + line);
        }
    }

    push() {
        this.indent++;
    }

    pop() {
        this.indent--;
    }

    toString(): string {
        return this.lines.join("\n") + "\n";
    }
}

// ────────────────────────────────────────────────────────────────────────────
// Target-independent IR -> Go lowering (Types & Expressions)
// ────────────────────────────────────────────────────────────────────────────

const GO_TYPE_MAP: Record<string, string> = {
    Node: "*ast.Node",
    Expression: "*ast.Expression",
    TypeNode: "*ast.TypeNode",
    Statement: "*ast.Statement",
    NodeList: "*ast.NodeList",
    ModifierList: "*ast.ModifierList",
    IdentifierNode: "*ast.IdentifierNode",
    EntityName: "*ast.EntityName",
    TypeParameterList: "*ast.TypeParameterList",
    ForInitializer: "*ast.ForInitializer",
    HeritageClauseElement: "*ast.HeritageClauseElement",
    ExpressionWithTypeArguments: "*ast.ExpressionWithTypeArguments",
    TypeLiteralNode: "*ast.TypeLiteralNodeNode",
    PropertyLikeParse: "propertyLikeParse",
    Kind: "ast.Kind",
    Flags: "ast.NodeFlags",
    Precedence: "ast.OperatorPrecedence",
    Tristate: "core.Tristate",
    ResolutionMode: "core.ResolutionMode",
    TextRange: "core.TextRange",
    DiagnosticMessage: "*diagnostics.Message",
    Diagnostic: "*ast.Diagnostic",
    ParseFlags: "ParseFlags",
    JSDocInfo: "jsdocScannerInfo",
    bool: "bool",
    int: "int",
    string: "string",
    void: "",
};

function emitGoType(t: TypeRef): string {
    switch (t.kind) {
        case "named": {
            const mapped = GO_TYPE_MAP[t.name];
            if (mapped === undefined) throw new Error(`Unknown IR type: ${t.name}`);
            return mapped;
        }
        case "list":
            return `[]${emitGoType(t.elem)}`;
        case "fn":
            return `func(*Parser) ${emitGoType(t.ret)}`;
        case "tuple":
            return `(${t.fields.map(f => `${f.name} ${emitGoType(f.type)}`).join(", ")})`;
    }
}

const GO_STATE_MAP: Record<string, string> = {
    token: "p.token",
    pos: "p.nodePos()",
    jsdoc: "p.jsdocScannerInfo()",
    hasLineBreak: "p.hasPrecedingLineBreak()",
    tokenStart: "p.scanner.TokenStart()",
    tokenEnd: "p.scanner.TokenEnd()",
    tokenFullStart: "p.scanner.TokenFullStart()",
    tokenText: "p.scanner.TokenText()",
    tokenValue: "p.scanner.TokenValue()",
    tokenFlags: "p.scanner.TokenFlags()",
    sourceFlags: "p.sourceFlags",
    contextFlags: "p.contextFlags",
    parsingContexts: "p.parsingContexts",
    diagnosticCount: "len(p.diagnostics)",
    lastDiagnostic: "p.diagnostics[len(p.diagnostics)-1]",
    importPhase: "p.currentImportPhaseModifier",
    hasAwaitId: "p.statementHasAwaitIdentifier",
    hasDeprecatedTag: "p.hasDeprecatedTag",
    sourceText: "p.sourceText",
};

const GO_BUILTIN_MAP: Record<string, string> = {
    some: "core.Some",
    isKeyword: "ast.IsKeyword",
    isModifierKind: "ast.IsModifierKind",
    isExpressionWithTypeArguments: "ast.IsExpressionWithTypeArguments",
    modifiersToFlags: "ast.ModifiersToFlags",
    isJSDocNullableType: "ast.IsJSDocNullableType",
    isJSDocReturnTag: "ast.IsJSDocReturnTag",
    isJSDocTypeTag: "ast.IsJSDocTypeTag",
    isTypeReferenceNode: "ast.IsTypeReferenceNode",
    nodeIsPresent: "ast.NodeIsPresent",
    nodeIsMissing: "ast.NodeIsMissing",
    tagNamesAreEquivalent: "ast.TagNamesAreEquivalent",
    isJsxNamespacedName: "ast.IsJsxNamespacedName",
    isImportPhaseMetaProperty: "ast.IsImportPhaseMetaProperty",
    isLeftHandSideExpression: "ast.IsLeftHandSideExpression",
    isAssignmentOperator: "ast.IsAssignmentOperator",
    getBinaryOperatorPrecedence: "ast.GetBinaryOperatorPrecedence",
    isJsxOpeningElement: "ast.IsJsxOpeningElement",
    isJsxOpeningFragment: "ast.IsJsxOpeningFragment",
    isPrivateIdentifier: "ast.IsPrivateIdentifier",
    isIdentifierNode: "ast.IsIdentifier",
    isPropertyAccessExpression: "ast.IsPropertyAccessExpression",
    isOptionalChainNode: "ast.IsOptionalChain",
};

function emitGoExpr(e: Expr, wrapBinary = false): string {
    switch (e.kind) {
        case "ident":
            return GO_BUILTIN_MAP[e.name] ?? e.name;
        case "int":
            return String(e.value);
        case "bool":
            return e.value ? "true" : "false";
        case "string":
            return JSON.stringify(e.value);
        case "null":
            return "nil";
        case "token":
            return `ast.Kind${e.token}`;
        case "enum":
            switch (e.group) {
                case "NodeFlags":
                    return `ast.NodeFlags${e.member}`;
                case "ModifierFlags":
                    return `ast.ModifierFlags${e.member}`;
                case "ParseFlags":
                    return `ParseFlags${e.member}`;
                case "TokenFlags":
                    return `ast.TokenFlags${e.member}`;
                case "Tristate":
                    return `core.TS${e.member}`;
                case "Precedence":
                    return `ast.OperatorPrecedence${e.member}`;
                case "ModuleKind":
                    return `core.ModuleKind${e.member}`;
                case "Diagnostic":
                    return `diagnostics.${e.member}`;
                case "Context":
                    return goContextName(e.member);
                case "PropertyLikeParse":
                    return `propertyLikeParse${e.member}`;
            }
        case "state":
            return GO_STATE_MAP[e.name] ?? `p.${e.name}`;
        case "ruleRef": {
            const fnName = /^[A-Z]/.test(e.rule) ? deriveCamelMethodName(e.rule) : e.rule;
            return `(*Parser).${fnName}`;
        }
        case "unary": {
            const inner = emitGoExpr(e.arg, true);
            return `${e.op}${inner}`;
        }
        case "binary": {
            const s = `${emitGoExpr(e.left, true)} ${e.op} ${emitGoExpr(e.right, true)}`;
            return wrapBinary ? `(${s})` : s;
        }
        case "ternary":
            return `core.IfElse(${emitGoExpr(e.cond)}, ${emitGoExpr(e.then)}, ${emitGoExpr(e.else)})`;
        case "field":
            return `${emitGoExpr(e.target, true)}.${e.name}`;
        case "index":
            return `${emitGoExpr(e.target, true)}[${emitGoExpr(e.index)}]`;
        case "slice":
            return `${emitGoExpr(e.target, true)}[${emitGoExpr(e.start)}:${emitGoExpr(e.end)}]`;
        case "listLit":
            return `[]*ast.Node{${e.elements.map(x => emitGoExpr(x)).join(", ")}}`;
        case "tuple":
            return e.elements.map(x => emitGoExpr(x)).join(", ");
        case "lambda": {
            const sub = new CodeWriter();
            emitSteps(sub, e.body, { returnType: { kind: "named", name: "Node" }, steps: e.body });
            const body = sub.toString().trim().replace(/\n/g, "; ");
            return `func(p *Parser) *ast.Node { ${body} }`;
        }
        case "call": {
            const args = e.args.map(a => emitGoExpr(a));
            if (e.callee.kind === "ident") {
                switch (e.callee.name) {
                    case "textRange":
                        return `core.NewTextRange(${args.join(", ")})`;
                    case "lastOrNil":
                        return `core.LastOrNil(${args.join(", ")})`;
                    case "some":
                        return `core.Some(${args.join(", ")})`;
                    case "newList":
                        return `make([]*ast.Node, ${args.join(", ")})`;
                    case "cloneList":
                        return `p.nodeSliceArena.Clone(${args.join(", ")})`;
                    case "singleList":
                        return `p.nodeSliceArena.NewSlice1(${args.join(", ")})`;
                    case "newNode": {
                        const nodeName = e.args[0]?.kind === "ident" ? e.args[0].name : args[0];
                        return `p.factory.New${nodeName}(${args.slice(1).join(", ")})`;
                    }
                    case "setParent":
                        return `${args[0]}.Parent = ${args[1]}`;
                    case "newDiagnostic":
                        return `ast.NewDiagnostic(${args.join(", ")})`;
                    case "tokenToString":
                        return `scanner.TokenToString(${args.join(", ")})`;
                    case "skipTrivia":
                        return `scanner.SkipTrivia(${args.join(", ")})`;
                    case "getTextOfNode":
                        return `scanner.GetTextOfNodeFromSourceText(${args.join(", ")})`;
                    case "next":
                        return "p.nextToken()";
                    case "tokenNode":
                        return "p.parseTokenNode()";
                    case "rescanGreaterThan":
                        return "p.reScanGreaterThanToken()";
                    case "invokeRule":
                        return `${args[0]}(p)`;
                    default:
                        if (e.callee.name in GO_BUILTIN_MAP) {
                            return `${GO_BUILTIN_MAP[e.callee.name]}(${args.join(", ")})`;
                        }
                        if (/^[A-Z]/.test(e.callee.name)) {
                            return `p.${deriveCamelMethodName(e.callee.name)}(${args.join(", ")})`;
                        }
                        if (e.callee.name.startsWith("parse") || e.callee.name.startsWith("tryParse")) {
                            return `p.${e.callee.name}(${args.join(", ")})`;
                        }
                        return `${e.callee.name}(${args.join(", ")})`;
                }
            }
            return `${emitGoExpr(e.callee, true)}(${args.join(", ")})`;
        }
    }
}

function emitGoBind(bind: string | string[]): string {
    return Array.isArray(bind) ? bind.join(", ") : bind;
}

// ────────────────────────────────────────────────────────────────────────────
// Condition emitter
// ────────────────────────────────────────────────────────────────────────────

function emitCondition(cond: Condition, tokenExpr = "p.token"): string {
    if ("const" in cond) return cond.const ? "true" : "false";
    if ("token" in cond) return `${tokenExpr} == ast.Kind${cond.token}`;
    if ("notToken" in cond) return `${tokenExpr} != ast.Kind${cond.notToken}`;
    if ("tokenIn" in cond) {
        if (cond.tokenIn.length === 1) return `${tokenExpr} == ast.Kind${cond.tokenIn[0]}`;
        return "(" + cond.tokenIn.map(t => `${tokenExpr} == ast.Kind${t}`).join(" || ") + ")";
    }
    if ("tokenNotIn" in cond) {
        return "(" + cond.tokenNotIn.map(t => `${tokenExpr} != ast.Kind${t}`).join(" && ") + ")";
    }
    if ("tokenGt" in cond) return `${tokenExpr} > ast.Kind${cond.tokenGt}`;
    if ("tokenFlag" in cond) return `p.scanner.TokenFlags()&ast.TokenFlags${cond.tokenFlag} != 0`;
    if ("rescan" in cond) {
        const rescanCall = cond.rescan === "AsteriskEqualsToken" || cond.rescan === "QuestionToken" || cond.rescan === "HashToken"
            ? `p.scanner.ReScan${cond.rescan}()`
            : `p.reScan${cond.rescan}()`;
        return `${rescanCall} == ast.Kind${cond.equals}`;
    }
    if ("nodeKind" in cond) {
        const nk = emitGoExpr(cond.nodeKind, true);
        if (cond.is) return `${nk}.Kind == ast.Kind${cond.is}`;
        if (cond.isNot) return `${nk}.Kind != ast.Kind${cond.isNot}`;
        throw new Error(`nodeKind condition requires is or isNot: ${JSON.stringify(cond)}`);
    }
    if ("predicate" in cond) {
        const args = (cond.args ?? []).map(a => emitGoExpr(a)).join(", ");
        return `p.${cond.predicate}(${args})`;
    }
    if ("fn" in cond) {
        const args = (cond.args ?? []).map(a => emitGoExpr(a)).join(", ");
        const call = `${emitGoExpr(cond.fn)}(${args})`;
        if (cond.op && cond.value !== undefined) {
            return `${call} ${cond.op} ${emitGoExpr(cond.value)}`;
        }
        return call;
    }
    if ("lookAhead" in cond) {
        return `p.lookAhead((*Parser).${cond.lookAhead})`;
    }
    if ("flag" in cond) {
        switch (cond.flag) {
            case "inErrorRecovery":
                return "inErrorRecovery";
            case "noLineBreak":
                return "!p.hasPrecedingLineBreak()";
            case "hasLineBreak":
                return "p.hasPrecedingLineBreak()";
            case "isJSX":
                return "p.languageVariant == core.LanguageVariantJSX";
            case "inDisallowIn":
                return "p.inDisallowInContext()";
            case "inDisallowConditionalTypes":
                return "p.inDisallowConditionalTypesContext()";
            case "inYield":
                return "p.inYieldContext()";
            case "inAwait":
                return "p.inAwaitContext()";
            case "inDecorator":
                return "p.inDecoratorContext()";
            default:
                throw new Error(`Unknown condition flag: ${cond.flag}`);
        }
    }
    if ("optional" in cond) {
        return `p.parseOptional(ast.Kind${cond.optional})`;
    }
    if ("expect" in cond) {
        if (cond.diagnostic) {
            const adv = cond.shouldAdvance !== false ? "true" : "false";
            return `p.parseExpectedWithDiagnostic(ast.Kind${cond.expect}, diagnostics.${cond.diagnostic}, ${adv})`;
        }
        return `p.parseExpected(ast.Kind${cond.expect})`;
    }
    if ("var" in cond) {
        if (cond.op && cond.value !== undefined) {
            return `${emitGoExpr(cond.var, true)} ${cond.op} ${emitGoExpr(cond.value, true)}`;
        }
        return emitGoExpr(cond.var);
    }
    if ("not" in cond) {
        const inner = emitCondition(cond.not, tokenExpr);
        if (inner.startsWith("!")) return inner.slice(1);
        return `!(${inner})`;
    }
    if ("and" in cond) {
        return "(" + cond.and.map(c => emitCondition(c, tokenExpr)).join(" && ") + ")";
    }
    if ("or" in cond) {
        return "(" + cond.or.map(c => emitCondition(c, tokenExpr)).join(" || ") + ")";
    }
    throw new Error(`Cannot emit switch condition inline: ${JSON.stringify(cond)}`);
}

function emitReturnCondition(w: CodeWriter, cond: Condition, tokenExpr = "p.token") {
    if ("switch" in cond) {
        const target = cond.switch.on ? emitGoExpr(cond.switch.on) : tokenExpr;
        w.write(`switch ${target} {`);
        for (const c of cond.switch.cases) {
            const kinds = c.tokens.map(t => `ast.Kind${t}`).join(", ");
            w.write(`case ${kinds}:`);
            w.push();
            emitReturnCondition(w, c.result, tokenExpr);
            w.pop();
        }
        w.write("}");
        emitReturnCondition(w, cond.switch.default, tokenExpr);
        return;
    }
    w.write(`return ${emitCondition(cond, tokenExpr)}`);
}

// ────────────────────────────────────────────────────────────────────────────
// Table-driven fast paths
// ────────────────────────────────────────────────────────────────────────────

interface TableAnalysis {
    /** Tokens that unconditionally terminate a given ParsingContext bit. */
    terminatorTokenBits: Map<string, string[]>;
    /** Contexts where every token EXCEPT excluded tokens terminates. */
    negatedTerminatorContexts: Map<string, string>;
    /** Contexts requiring dynamic fallback checks in isListTerminator. */
    dynamicTerminatorContexts: string[];
    /** Fast token-flag bit assignments. */
    tokenFlagMap: Map<string, Set<string>>;
}

function analyzeTables(spec: ParserSpec): TableAnalysis {
    const terminatorTokenBits = new Map<string, string[]>();
    const negatedTerminatorContexts = new Map<string, string>();
    const dynamicTerminatorContexts: string[] = [];

    const addTermToken = (tok: string, ctx: string) => {
        let list = terminatorTokenBits.get(tok);
        if (!list) {
            list = [];
            terminatorTokenBits.set(tok, list);
        }
        list.push(ctx);
    };

    for (const [ctxName, ctx] of Object.entries(spec.contexts)) {
        const term = ctx.terminator;
        if ("const" in term) {
            continue;
        }
        else if ("token" in term) {
            addTermToken(term.token, ctxName);
        }
        else if ("tokenIn" in term) {
            for (const t of term.tokenIn) addTermToken(t, ctxName);
        }
        else if ("notToken" in term) {
            negatedTerminatorContexts.set(ctxName, term.notToken);
        }
        else {
            // Dynamic terminator: also extract any static tokenIn branches from top-level `or`
            if ("or" in term) {
                for (const branch of term.or) {
                    if ("token" in branch) addTermToken(branch.token, ctxName);
                    else if ("tokenIn" in branch) {
                        for (const t of branch.tokenIn) addTermToken(t, ctxName);
                    }
                }
            }
            dynamicTerminatorContexts.push(ctxName);
        }
    }

    // Build [ast.KindCount]uint16 token classification bitset from predicates
    const tokenFlagMap = new Map<string, Set<string>>();
    const addFlag = (tok: string, flag: string) => {
        let set = tokenFlagMap.get(tok);
        if (!set) {
            set = new Set();
            tokenFlagMap.set(tok, set);
        }
        set.add(flag);
    };

    const collectTrueSwitchTokens = (predName: string, flagName: string) => {
        const pred = spec.predicates[predName];
        if (!pred?.body || !("switch" in pred.body)) return;
        for (const c of pred.body.switch.cases) {
            if ("const" in c.result && c.result.const === true) {
                for (const t of c.tokens) addFlag(t, flagName);
            }
        }
    };

    collectTrueSwitchTokens("isContextualTypePrefixKeyword", "tokFlagContextualTypePrefix");
    collectTrueSwitchTokens("isStartOfLeftHandSideExpression", "tokFlagStartOfLHS");
    collectTrueSwitchTokens("isStartOfType", "tokFlagStartOfTypeDirect");
    collectTrueSwitchTokens("isStartOfStatement", "tokFlagStartOfStmtDirect");

    // isUpdateExpression false tokens
    const updatePred = spec.predicates["isUpdateExpression"];
    if (updatePred?.body && "switch" in updatePred.body) {
        for (const c of updatePred.body.switch.cases) {
            if ("const" in c.result && c.result.const === false) {
                for (const t of c.tokens) addFlag(t, "tokFlagNotUpdateExpr");
            }
        }
    }

    // isStartOfExpression direct unary/prefix tokens
    const exprPred = spec.predicates["isStartOfExpression"];
    if (exprPred?.body && "or" in exprPred.body) {
        for (const branch of exprPred.body.or) {
            if ("tokenIn" in branch) {
                for (const t of branch.tokenIn) addFlag(t, "tokFlagStartOfExprDirect");
            }
        }
    }

    // Expression fast-path flags for parseBinaryExpressionOrHigher:
    // - tokFlagExprFastExit: delimiters that cannot continue an expression or binary operator.
    // - tokFlagExprPrimaryContinue: tokens that can continue a primary Identifier
    //   (member/call/tagged-template/type-arg/non-null/postfix-update/exponentiation).
    const binaryOps = new Set<string>();
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            binaryOps.add(typeof op === "string" ? op : op.kind);
        }
    }
    const exprFastExitTokens = [
        "CommaToken",
        "CloseParenToken",
        "SemicolonToken",
        "CloseBraceToken",
        "CloseBracketToken",
        "ColonToken",
    ];
    for (const t of exprFastExitTokens) {
        if (binaryOps.has(t)) throw new Error(`Fast-exit token ${t} is a binary operator in precedence.tsg`);
        addFlag(t, "tokFlagExprFastExit");
    }
    const exprPrimaryContinueTokens = [
        "DotToken",
        "QuestionDotToken",
        "OpenBracketToken",
        "OpenParenToken",
        "NoSubstitutionTemplateLiteral",
        "TemplateHead",
        "LessThanToken",
        "LessThanLessThanToken",
        "ExclamationToken",
        "PlusPlusToken",
        "MinusMinusToken",
        "AsteriskAsteriskToken",
    ];
    for (const t of exprPrimaryContinueTokens) addFlag(t, "tokFlagExprPrimaryContinue");

    // Type fast-path flags for parseType:
    // - tokFlagTypeFastExit: delimiters that terminate a simple primitive/identifier type
    //   without postfix operators, unions/intersections, conditionals, or type arguments.
    // - tokFlagSimplePrimitiveType: keyword types that never take arguments or start compound types.
    const typeFastExitTokens = [
        "CommaToken",
        "CloseParenToken",
        "SemicolonToken",
        "CloseBraceToken",
        "CloseBracketToken",
        "GreaterThanToken",
        "EqualsToken",
        "EqualsGreaterThanToken",
    ];
    const simplePrimitiveTypeTokens = [
        "AnyKeyword",
        "UnknownKeyword",
        "StringKeyword",
        "NumberKeyword",
        "BigIntKeyword",
        "SymbolKeyword",
        "BooleanKeyword",
        "UndefinedKeyword",
        "NeverKeyword",
        "ObjectKeyword",
        "VoidKeyword",
    ];
    for (const t of typeFastExitTokens) addFlag(t, "tokFlagTypeFastExit");
    for (const t of simplePrimitiveTypeTokens) addFlag(t, "tokFlagSimplePrimitiveType");

    return {
        terminatorTokenBits,
        negatedTerminatorContexts,
        dynamicTerminatorContexts,
        tokenFlagMap,
    };
}

function generateTables(w: CodeWriter, spec: ParserSpec, tables: TableAnalysis) {
    // ParsingContext enum
    const ctxNames = Object.keys(spec.contexts);
    w.write("type ParsingContext int");
    w.write();
    w.write("const (");
    w.push();
    ctxNames.forEach((name, idx) => {
        const goName = goContextName(name);
        const comment = spec.contexts[name].comment ? ` // ${spec.contexts[name].comment}` : "";
        if (idx === 0) {
            w.write(`${goName} ParsingContext = iota${comment}`);
        }
        else {
            w.write(`${goName}${comment}`);
        }
    });
    w.write("PCCount // Number of parsing contexts");
    w.pop();
    w.write(")");
    w.write();

    // Token property bitflags
    w.write("type tokenPropFlag uint16");
    w.write();
    w.write("const (");
    w.push();
    w.write("tokFlagContextualTypePrefix tokenPropFlag = 1 << iota");
    w.write("tokFlagStartOfLHS");
    w.write("tokFlagStartOfExprDirect");
    w.write("tokFlagExprFastExit");
    w.write("tokFlagExprPrimaryContinue");
    w.write("tokFlagTypeFastExit");
    w.write("tokFlagSimplePrimitiveType");
    w.write("tokFlagStartOfTypeDirect");
    w.write("tokFlagStartOfStmtDirect");
    w.write("tokFlagNotUpdateExpr");
    w.pop();
    w.write(")");
    w.write();

    // Precomputed [ast.KindCount]tokenPropFlag lookup table
    w.write("var tokenPropFlags = [ast.KindCount]tokenPropFlag{");
    w.push();
    for (const [tok, flags] of tables.tokenFlagMap.entries()) {
        w.write(`ast.Kind${tok}: ${[...flags].join(" | ")},`);
    }
    w.pop();
    w.write("}");
    w.write();

    // Precomputed [ast.KindCount]uint32 terminator bitmask table
    w.write("var parsingContextTerminatorMask = [ast.KindCount]uint32{");
    w.push();
    w.write("ast.KindEndOfFile: ^uint32(0),");
    for (const [tok, ctxs] of tables.terminatorTokenBits.entries()) {
        const expr = ctxs.map(c => `(1 << uint(${goContextName(c)}))`).join(" | ");
        w.write(`ast.Kind${tok}: ${expr},`);
    }
    w.pop();
    w.write("}");
    w.write();

    // Precomputed [ast.KindCount]ast.OperatorPrecedence table from precedence.tsg.
    // Non-binary-operator entries default to 0 (OperatorPrecedenceLowest),
    // which never satisfies shouldConsumeBinaryOperator when currentPrecedence >= 0.
    w.write("var binaryOperatorPrecedence = [ast.KindCount]ast.OperatorPrecedence{");
    w.push();
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            w.write(`ast.Kind${op.kind}: ast.OperatorPrecedence${level.name},`);
        }
    }
    w.pop();
    w.write("}");
    w.write();

    const rightAssocOps = spec.precedence.levels
        .filter(level => level.assoc === "right")
        .flatMap(level => level.operators.map(op => `operator == ast.Kind${op.kind}`));
    w.write("// shouldConsumeBinaryOperator reports whether an operator binds before currentPrecedence.");
    w.write("func shouldConsumeBinaryOperator(operator ast.Kind, operatorPrecedence ast.OperatorPrecedence, currentPrecedence ast.OperatorPrecedence) bool {");
    w.push();
    w.write("if operatorPrecedence > currentPrecedence {");
    w.push();
    w.write("return true");
    w.pop();
    w.write("}");
    if (rightAssocOps.length > 0) {
        w.write(`return operatorPrecedence == currentPrecedence && (${rightAssocOps.join(" || ")})`);
    }
    else {
        w.write("return false");
    }
    w.pop();
    w.write("}");
    w.write();
}

// ────────────────────────────────────────────────────────────────────────────
// ParsingContext recovery methods
// ────────────────────────────────────────────────────────────────────────────

function generateParsingContextMethods(w: CodeWriter, spec: ParserSpec, tables: TableAnalysis) {
    // 1. parsingContextErrors
    w.write("func (p *Parser) parsingContextErrors(context ParsingContext) {");
    w.push();
    w.write("switch context {");
    for (const [ctxName, ctx] of Object.entries(spec.contexts)) {
        w.write(`case ${goContextName(ctxName)}:`);
        w.push();
        const err = ctx.error;
        if (err.when && err.when.length > 0) {
            err.when.forEach((rule, idx) => {
                const kw = idx === 0 ? "if" : "} else if";
                w.write(`${kw} ${emitCondition(rule.cond)} {`);
                w.push();
                const args = rule.args && rule.args.length > 0 ? ", " + rule.args.map(a => emitGoExpr(a)).join(", ") : "";
                w.write(`p.parseErrorAtCurrentToken(diagnostics.${rule.diagnostic}${args})`);
                w.pop();
            });
            w.write("} else {");
            w.push();
            const defArgs = err.defaultArgs && err.defaultArgs.length > 0 ? ", " + err.defaultArgs.map(a => emitGoExpr(a)).join(", ") : "";
            w.write(`p.parseErrorAtCurrentToken(diagnostics.${err.default}${defArgs})`);
            w.pop();
            w.write("}");
        }
        else {
            const defArgs = err.defaultArgs && err.defaultArgs.length > 0 ? ", " + err.defaultArgs.map(a => emitGoExpr(a)).join(", ") : "";
            w.write(`p.parseErrorAtCurrentToken(diagnostics.${err.default}${defArgs})`);
        }
        w.pop();
    }
    w.write("default:");
    w.push();
    w.write(`panic("Unhandled case in parsingContextErrors")`);
    w.pop();
    w.write("}");
    w.pop();
    w.write("}");
    w.write();

    // 2. isListElement
    w.write("func (p *Parser) isListElement(parsingContext ParsingContext, inErrorRecovery bool) bool {");
    w.push();
    w.write("switch parsingContext {");
    for (const [ctxName, ctx] of Object.entries(spec.contexts)) {
        w.write(`case ${goContextName(ctxName)}:`);
        w.push();
        emitReturnCondition(w, ctx.element);
        w.pop();
    }
    w.write("}");
    w.write(`panic("Unhandled case in isListElement")`);
    w.pop();
    w.write("}");
    w.write();

    // 3. isListTerminator (bitmask fast-path + dynamic fallback!)
    w.write("func (p *Parser) isListTerminator(kind ParsingContext) bool {");
    w.push();
    w.write("if parsingContextTerminatorMask[p.token]&(1<<uint(kind)) != 0 {");
    w.push();
    w.write("return true");
    w.pop();
    w.write("}");
    if (tables.negatedTerminatorContexts.size > 0 || tables.dynamicTerminatorContexts.length > 0) {
        w.write("switch kind {");
        for (const [ctxName, excludedTok] of tables.negatedTerminatorContexts.entries()) {
            w.write(`case ${goContextName(ctxName)}:`);
            w.push();
            w.write(`return p.token != ast.Kind${excludedTok}`);
            w.pop();
        }
        for (const ctxName of tables.dynamicTerminatorContexts) {
            w.write(`case ${goContextName(ctxName)}:`);
            w.push();
            emitReturnCondition(w, spec.contexts[ctxName].terminator);
            w.pop();
        }
        w.write("}");
    }
    w.write("return false");
    w.pop();
    w.write("}");
    w.write();
}

// ────────────────────────────────────────────────────────────────────────────
// Predicates emitter (with table-driven fast paths)
// ────────────────────────────────────────────────────────────────────────────

function generatePredicate(w: CodeWriter, name: string, pred: PredicateSpec) {
    const params = (pred.params ?? []).map(p => `${p.name} ${emitGoType(p.type)}`).join(", ");
    const recv = pred.pure ? "" : "(p *Parser) ";
    const retType: TypeRef = pred.returnType ?? { kind: "named", name: "bool" };
    const ret = emitGoType(retType);
    w.write(`func ${recv}${name}(${params}) ${ret} {`);
    w.push();

    // Fast-path table checks for hot token-classification predicates
    if (name === "isContextualTypePrefixKeyword") {
        w.write("return tokenPropFlags[token]&tokFlagContextualTypePrefix != 0");
        w.pop();
        w.write("}");
        w.write();
        return;
    }
    if (name === "isUpdateExpression") {
        w.write("if tokenPropFlags[p.token]&tokFlagNotUpdateExpr != 0 {");
        w.push();
        w.write("return false");
        w.pop();
        w.write("}");
        w.write("if p.token == ast.KindLessThanToken {");
        w.push();
        w.write("return p.languageVariant == core.LanguageVariantJSX");
        w.pop();
        w.write("}");
        w.write("return true");
        w.pop();
        w.write("}");
        w.write();
        return;
    }
    if (name === "isStartOfLeftHandSideExpression") {
        w.write("if tokenPropFlags[p.token]&tokFlagStartOfLHS != 0 {");
        w.push();
        w.write("return true");
        w.pop();
        w.write("}");
        w.write("if p.token == ast.KindImportKeyword {");
        w.push();
        w.write("return p.isNextTokenOpenParenOrLessThanOrDot()");
        w.pop();
        w.write("}");
        w.write("return p.isIdentifier()");
        w.pop();
        w.write("}");
        w.write();
        return;
    }
    if (name === "isStartOfExpression") {
        w.write("if tokenPropFlags[p.token]&(tokFlagStartOfLHS|tokFlagStartOfExprDirect) != 0 {");
        w.push();
        w.write("return true");
        w.pop();
        w.write("}");
        w.write("if p.token == ast.KindImportKeyword {");
        w.push();
        w.write("return p.isNextTokenOpenParenOrLessThanOrDot()");
        w.pop();
        w.write("}");
        w.write("return p.isBinaryOperator() || p.isIdentifier()");
        w.pop();
        w.write("}");
        w.write();
        return;
    }
    if (name === "isStartOfType") {
        w.write("if tokenPropFlags[p.token]&tokFlagStartOfTypeDirect != 0 {");
        w.push();
        w.write("return true");
        w.pop();
        w.write("}");
        w.write("switch p.token {");
        w.write("case ast.KindFunctionKeyword:");
        w.push();
        w.write("return !inStartOfParameter");
        w.pop();
        w.write("case ast.KindMinusToken:");
        w.push();
        w.write("return !inStartOfParameter && p.lookAhead((*Parser).nextTokenIsNumericOrBigIntLiteral)");
        w.pop();
        w.write("case ast.KindOpenParenToken:");
        w.push();
        w.write("return !inStartOfParameter && p.lookAhead((*Parser).nextIsParenthesizedOrFunctionType)");
        w.pop();
        w.write("}");
        w.write("return p.isIdentifier()");
        w.pop();
        w.write("}");
        w.write();
        return;
    }
    if (name === "isStartOfStatement") {
        w.write("if tokenPropFlags[p.token]&tokFlagStartOfStmtDirect != 0 {");
        w.push();
        w.write("return true");
        w.pop();
        w.write("}");
        w.write("switch p.token {");
        w.write("case ast.KindImportKeyword:");
        w.push();
        w.write("return p.isStartOfDeclaration() || p.isNextTokenOpenParenOrLessThanOrDot()");
        w.pop();
        w.write("case ast.KindConstKeyword, ast.KindExportKeyword:");
        w.push();
        w.write("return p.isStartOfDeclaration()");
        w.pop();
        w.write("case ast.KindAccessorKeyword, ast.KindPublicKeyword, ast.KindPrivateKeyword, ast.KindProtectedKeyword, ast.KindStaticKeyword, ast.KindReadonlyKeyword:");
        w.push();
        w.write("return p.isStartOfDeclaration() || !p.lookAhead((*Parser).nextTokenIsIdentifierOrKeywordOnSameLine)");
        w.pop();
        w.write("}");
        w.write("return p.isStartOfExpression()");
        w.pop();
        w.write("}");
        w.write();
        return;
    }

    if (pred.advance) {
        w.write("p.nextToken()");
    }
    if (pred.steps) {
        emitSteps(w, pred.steps, { returnType: retType, steps: pred.steps });
    }
    else if (pred.body) {
        emitReturnCondition(w, pred.body);
    }
    w.pop();
    w.write("}");
    w.write();
}

// ────────────────────────────────────────────────────────────────────────────
// Grammar production step emitter
// ────────────────────────────────────────────────────────────────────────────

function emitSteps(w: CodeWriter, steps: Step[], prod: ProductionSpec) {
    let bracketCounter = 0;
    let saveContextDepth = 0;

    const emitStepList = (list: Step[]) => {
        for (const step of list) {
            if ("expect" in step) {
                const kind = `ast.Kind${step.expect}`;
                let call: string;
                if (step.asTokenNode) {
                    call = `p.parseExpectedToken(${kind})`;
                }
                else if (step.diagnostic) {
                    const advance = step.shouldAdvance !== false ? "true" : "false";
                    call = `p.parseExpectedWithDiagnostic(${kind}, diagnostics.${step.diagnostic}, ${advance})`;
                }
                else {
                    call = `p.parseExpected(${kind})`;
                }
                if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${step.bind} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("expectVar" in step) {
                w.write(`p.parseExpected(${emitGoExpr(step.expectVar)})`);
            }
            else if ("optional" in step) {
                const call = `p.parseOptional(ast.Kind${step.optional})`;
                if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${step.bind} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("optionalToken" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.bind} ${op} p.parseOptionalToken(ast.Kind${step.optionalToken})`);
            }
            else if ("tokenNode" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.bind} ${op} p.parseTokenNode()`);
            }
            else if ("captureToken" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.captureToken} ${op} p.token`);
            }
            else if ("nodePos" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.nodePos} ${op} p.nodePos()`);
            }
            else if ("jsdocInfo" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.jsdocInfo} ${op} p.jsdocScannerInfo()`);
            }
            else if ("captureLineBreak" in step) {
                const op = step.declare === false ? "=" : ":=";
                w.write(`${step.captureLineBreak} ${op} p.hasPrecedingLineBreak()`);
            }
            else if ("bracketed" in step) {
                const b = step.bracketed;
                const suffix = bracketCounter++ === 0 ? "" : `${bracketCounter}`;
                const posVar = `openPos${suffix}`;
                const parsedVar = `openParsed${suffix}`;
                w.write(`${posVar} := p.scanner.TokenStart()`);
                if (b.openDiagnostic) {
                    w.write(`${parsedVar} := p.parseExpectedWithDiagnostic(ast.Kind${b.open}, ${emitGoExpr(b.openDiagnostic)}, true)`);
                }
                else {
                    w.write(`${parsedVar} := p.parseExpected(ast.Kind${b.open})`);
                }
                if (b.ignoreMissingOpen || b.missingBody) {
                    const guard = b.ignoreMissingOpen ? `${parsedVar} || ${emitGoExpr(b.ignoreMissingOpen)}` : parsedVar;
                    w.write(`if ${guard} {`);
                    w.push();
                    if (b.captureMultiline) {
                        w.write(`${b.captureMultiline} = p.hasPrecedingLineBreak()`);
                    }
                    emitStepList(b.body);
                    w.write(`p.parseExpectedMatchingBrackets(ast.Kind${b.open}, ast.Kind${b.close}, ${parsedVar}, ${posVar})`);
                    w.pop();
                    if (b.missingBody && b.missingBody.length > 0) {
                        w.write("} else {");
                        w.push();
                        emitStepList(b.missingBody);
                        w.pop();
                    }
                    w.write("}");
                }
                else {
                    emitStepList(b.body);
                    w.write(`p.parseExpectedMatchingBrackets(ast.Kind${b.open}, ast.Kind${b.close}, ${parsedVar}, ${posVar})`);
                }
            }
            else if ("ref" in step) {
                const methodName = /^[A-Z]/.test(step.ref) ? deriveCamelMethodName(step.ref) : step.ref;
                let call: string;
                if (step.withContext) {
                    call = `p.doInContext(${emitGoExpr(step.withContext.flag)}, ${step.withContext.value}, (*Parser).${methodName})`;
                }
                else {
                    const args = (step.args ?? []).map(a => emitGoExpr(a)).join(", ");
                    call = `p.${methodName}(${args})`;
                }
                if (step.return) {
                    w.write(`return ${call}`);
                }
                else if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${emitGoBind(step.bind)} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("helper" in step) {
                const args = (step.args ?? []).map(a => emitGoExpr(a)).join(", ");
                const call = `p.${step.helper}(${args})`;
                if (step.return) {
                    w.write(`return ${call}`);
                }
                else if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${emitGoBind(step.bind)} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("list" in step) {
                const l = step.list;
                const goCtx = goContextName(l.context);
                const elemFn = /^[A-Z]/.test(l.element) ? deriveCamelMethodName(l.element) : l.element;
                let call: string;
                if (l.kind === "list") {
                    call = `p.parseList_${goCtx}_${elemFn}()`;
                }
                else if (l.kind === "delimited") {
                    call = `p.parseDelimited_${goCtx}_${elemFn}()`;
                }
                else {
                    call = `p.parseBracketed_${goCtx}_${elemFn}_${l.open}_${l.close}()`;
                }
                if (l.return) {
                    w.write(`return ${call}`);
                }
                else if (l.bind) {
                    const op = l.declare === false ? "=" : ":=";
                    w.write(`${l.bind} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("semicolon" in step) {
                if (step.semicolon === "required") {
                    w.write("p.parseSemicolon()");
                }
                else if (step.semicolon === "typeMember") {
                    w.write("p.parseTypeMemberSemicolon()");
                }
                else {
                    w.write("if !p.tryParseSemicolon() {");
                    w.push();
                    w.write(`p.parseErrorForMissingSemicolonAfter(${emitGoExpr(step.after!)})`);
                    w.pop();
                    w.write("}");
                }
            }
            else if ("switch" in step) {
                const on = step.switch.on ? emitGoExpr(step.switch.on) : "p.token";
                w.write(`switch ${on} {`);
                for (const c of step.switch.cases) {
                    const labels = c.values
                        ? c.values.map(v => JSON.stringify(v)).join(", ")
                        : (c.tokens ?? []).map(t => `ast.Kind${t}`).join(", ");
                    w.write(`case ${labels}:`);
                    w.push();
                    if (c.body.length === 0 && !c.fallthrough) {
                        w.write("// intentionally empty");
                    }
                    else {
                        emitStepList(c.body);
                    }
                    if (c.fallthrough) {
                        w.write("fallthrough");
                    }
                    w.pop();
                }
                if (step.switch.default) {
                    w.write("default:");
                    w.push();
                    emitStepList(step.switch.default);
                    w.pop();
                }
                w.write("}");
            }
            else if ("if" in step) {
                w.write(`if ${emitCondition(step.if.cond)} {`);
                w.push();
                emitStepList(step.if.then);
                w.pop();
                if (step.if.else && step.if.else.length > 0) {
                    w.write("} else {");
                    w.push();
                    emitStepList(step.if.else);
                    w.pop();
                }
                w.write("}");
            }
            else if ("while" in step) {
                w.write(`for ${emitCondition(step.while.cond)} {`);
                w.push();
                emitStepList(step.while.body);
                w.pop();
                w.write("}");
            }
            else if ("loop" in step) {
                w.write("for {");
                w.push();
                emitStepList(step.loop);
                w.pop();
                w.write("}");
            }
            else if ("forRange" in step) {
                w.write(`for _, ${step.forRange.elem} := range ${emitGoExpr(step.forRange.slice)} {`);
                w.push();
                emitStepList(step.forRange.body);
                w.pop();
                w.write("}");
            }
            else if ("break" in step) {
                w.write("break");
            }
            else if ("continue" in step) {
                w.write("continue");
            }
            else if ("declare" in step) {
                const lhs = emitGoBind(step.declare.name);
                if (step.declare.init !== undefined) {
                    w.write(`${lhs} := ${emitGoExpr(step.declare.init)}`);
                }
                else {
                    w.write(`var ${lhs} ${emitGoType(step.declare.type!)}`);
                }
            }
            else if ("assign" in step) {
                const op = step.assign.op ?? "=";
                w.write(`${emitGoExpr(step.assign.target)} ${op} ${emitGoExpr(step.assign.expr)}`);
            }
            else if ("construct" in step) {
                const c = step.construct;
                let expr = `p.factory.New${c.node}(${c.args.map(a => emitGoExpr(a)).join(", ")})`;
                if (c.finish !== false) {
                    expr = `p.finishNode(${expr}, ${c.posVar ? emitGoExpr(c.posVar) : "pos"})`;
                }
                if (c.checkJS) {
                    expr = `p.checkJSSyntax(${expr})`;
                }
                if (c.checkCJS) {
                    expr = `p.checkCommonJSModuleIndicator(${expr})`;
                }
                const wantsJSDoc = c.jsdoc ?? prod.jsdoc ?? false;
                if (wantsJSDoc) {
                    const bindVar = c.bind ?? "result";
                    const op = c.declare === false ? "=" : ":=";
                    w.write(`${bindVar} ${op} ${expr}`);
                    w.write(`p.withJSDoc(${bindVar}, ${c.jsdocVar ?? "jsdoc"})`);
                    if (c.return !== false && !c.bind) {
                        w.write(`return ${bindVar}`);
                    }
                    else if (c.return === true) {
                        w.write(`return ${bindVar}`);
                    }
                }
                else if (c.bind) {
                    const op = c.declare === false ? "=" : ":=";
                    w.write(`${c.bind} ${op} ${expr}`);
                    if (c.return === true) {
                        w.write(`return ${c.bind}`);
                    }
                }
                else if (c.return !== false) {
                    w.write(`return ${expr}`);
                }
                else {
                    w.write(expr);
                }
            }
            else if ("finish" in step) {
                const f = step.finish;
                const expr = `p.finishNode(${emitGoExpr(f.node)}, ${f.posVar ? emitGoExpr(f.posVar) : "pos"})`;
                if (f.return) {
                    w.write(`return ${expr}`);
                }
                else if (f.bind) {
                    const op = f.declare === false ? "=" : ":=";
                    w.write(`${f.bind} ${op} ${expr}`);
                }
                else {
                    w.write(expr);
                }
            }
            else if ("return" in step) {
                w.write(step.return ? `return ${emitGoExpr(step.return)}` : "return");
            }
            else if ("nextToken" in step) {
                if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${step.bind} ${op} p.nextToken()`);
                }
                else {
                    w.write("p.nextToken()");
                }
            }
            else if ("rescan" in step) {
                let call: string;
                switch (step.rescan) {
                    case "AsteriskEqualsToken":
                        call = "p.scanner.ReScanAsteriskEqualsToken()";
                        break;
                    case "QuestionToken":
                        call = "p.scanner.ReScanQuestionToken()";
                        break;
                    case "GreaterThanToken":
                        call = "p.reScanGreaterThanToken()";
                        break;
                    case "LessThanToken":
                        call = "p.reScanLessThanToken()";
                        break;
                    case "SlashToken":
                        call = "p.reScanSlashToken()";
                        break;
                    case "TemplateToken":
                        call = "p.reScanTemplateToken(false)";
                        break;
                    case "TemplateTokenTagged":
                        call = "p.reScanTemplateToken(true)";
                        break;
                    case "JsxIdentifier":
                        call = "p.scanJsxIdentifier()";
                        break;
                    case "JsxText":
                        call = "p.scanJsxText()";
                        break;
                    case "JsxToken":
                        call = "p.scanner.ReScanJsxToken(true)";
                        break;
                    case "JsxAttributeValue":
                        call = "p.scanJsxAttributeValue()";
                        break;
                }
                if (step.bind) {
                    const op = step.declare === false ? "=" : ":=";
                    w.write(`${step.bind} ${op} ${call}`);
                }
                else {
                    w.write(call);
                }
            }
            else if ("mark" in step) {
                w.write(`${step.mark} := p.mark()`);
            }
            else if ("rewind" in step) {
                w.write(`p.rewind(${step.rewind})`);
            }
            else if ("error" in step) {
                const args = step.error.args && step.error.args.length > 0 ? ", " + step.error.args.map(a => emitGoExpr(a)).join(", ") : "";
                if (step.error.at === "pos") {
                    w.write(`p.parseErrorAt(p.nodePos(), p.nodePos(), diagnostics.${step.error.diagnostic}${args})`);
                }
                else if (step.error.at === "range") {
                    w.write(`p.parseErrorAtRange(${emitGoExpr(step.error.range!)}, diagnostics.${step.error.diagnostic}${args})`);
                }
                else if (step.error.at === "span") {
                    w.write(`p.parseErrorAt(${emitGoExpr(step.error.start!)}, ${emitGoExpr(step.error.end!)}, diagnostics.${step.error.diagnostic}${args})`);
                }
                else {
                    w.write(`p.parseErrorAtCurrentToken(diagnostics.${step.error.diagnostic}${args})`);
                }
            }
            else if ("assert" in step) {
                w.write(`debug.Assert(${emitCondition(step.assert.cond)}, ${JSON.stringify(step.assert.message)})`);
            }
            else if ("panic" in step) {
                w.write(`panic(${JSON.stringify(step.panic)})`);
            }
            else if ("saveContextFlags" in step) {
                const saveVar = saveContextDepth === 0 ? "saveContextFlags" : `saveContextFlags${saveContextDepth}`;
                saveContextDepth++;
                w.write(`${saveVar} := p.contextFlags`);
                if (step.saveContextFlags.clear) {
                    w.write(`p.setContextFlags(${emitGoExpr(step.saveContextFlags.clear)}, false)`);
                }
                if (step.saveContextFlags.set) {
                    w.write(`p.setContextFlags(${emitGoExpr(step.saveContextFlags.set)}, true)`);
                }
                if (step.saveContextFlags.flags) {
                    for (const f of step.saveContextFlags.flags) {
                        const goFlag = f.flag.startsWith("NodeFlags") ? f.flag : `NodeFlags${f.flag}`;
                        w.write(`p.setContextFlags(ast.${goFlag}, ${emitGoExpr(f.value)})`);
                    }
                }
                emitStepList(step.saveContextFlags.body);
                w.write(`p.contextFlags = ${saveVar}`);
                saveContextDepth--;
            }
            else if ("saveAwaitIdentifier" in step) {
                w.write("saveHasAwaitIdentifier := p.statementHasAwaitIdentifier");
                emitStepList(step.saveAwaitIdentifier);
                w.write("p.statementHasAwaitIdentifier = saveHasAwaitIdentifier");
            }
            else if ("call" in step) {
                const expr = emitGoExpr(step.call.expr);
                if (step.call.return) {
                    w.write(`return ${expr}`);
                }
                else if (step.call.bind) {
                    const op = step.call.declare === false ? "=" : ":=";
                    w.write(`${emitGoBind(step.call.bind)} ${op} ${expr}`);
                }
                else {
                    w.write(expr);
                }
            }
            else {
                throw new Error(`Unknown step in production: ${JSON.stringify(step)}`);
            }
        }
    };

    emitStepList(steps);
}

function generateSpecializedListHelpers(w: CodeWriter, spec: ParserSpec, tables: TableAnalysis) {
    const listSpecs = new Map<string, { kind: "list" | "delimited" | "bracketed"; context: string; elemFn: string; open?: string; close?: string; }>();
    const walk = (o: unknown) => {
        if (!o || typeof o !== "object") return;
        if (Array.isArray(o)) {
            o.forEach(walk);
            return;
        }
        const r = o as Record<string, unknown>;
        if (r.list && typeof r.list === "object") {
            const l = r.list as { kind: "list" | "delimited" | "bracketed"; context: string; element: string; open?: string; close?: string; };
            const elemFn = /^[A-Z]/.test(l.element) ? deriveCamelMethodName(l.element) : l.element;
            const key = `${l.kind}:${l.context}:${elemFn}:${l.open ?? ""}:${l.close ?? ""}`;
            if (!listSpecs.has(key)) listSpecs.set(key, { kind: l.kind, context: l.context, elemFn, open: l.open, close: l.close });
            if (l.kind === "bracketed") {
                const dKey = `delimited:${l.context}:${elemFn}::`;
                if (!listSpecs.has(dKey)) listSpecs.set(dKey, { kind: "delimited", context: l.context, elemFn });
            }
        }
        for (const v of Object.values(r)) walk(v);
    };
    walk(spec.productions);

    const emitTerminatorExpr = (ctx: string): string => {
        const goCtx = goContextName(ctx);
        const ctxSpec = spec.contexts[ctx];
        if (!ctxSpec) return `p.isListTerminator(${goCtx})`;
        if (tables.dynamicTerminatorContexts.includes(ctx)) {
            return `p.token == ast.KindEndOfFile || (${emitCondition(ctxSpec.terminator)})`;
        }
        const excludedTok = tables.negatedTerminatorContexts.get(ctx);
        if (excludedTok) {
            return `p.token == ast.KindEndOfFile || p.token != ast.Kind${excludedTok}`;
        }
        return `parsingContextTerminatorMask[p.token]&(1<<uint(${goCtx})) != 0`;
    };

    const hasInlineableElementCond = (c: Condition): boolean => {
        if ("switch" in c) return false;
        if ("flag" in c && c.flag === "inErrorRecovery") return false;
        if ("not" in c) return hasInlineableElementCond(c.not);
        if ("and" in c) return c.and.every(hasInlineableElementCond);
        if ("or" in c) return c.or.every(hasInlineableElementCond);
        return true;
    };

    const emitElementExpr = (ctx: string): string => {
        const goCtx = goContextName(ctx);
        const ctxSpec = spec.contexts[ctx];
        if (ctxSpec && hasInlineableElementCond(ctxSpec.element)) {
            return emitCondition(ctxSpec.element);
        }
        return `p.isListElement(${goCtx}, false)`;
    };

    for (const key of [...listSpecs.keys()].sort()) {
        const s = listSpecs.get(key)!;
        const goCtx = goContextName(s.context);
        if (s.kind === "list") {
            w.write(`func (p *Parser) parseList_${goCtx}_${s.elemFn}() *ast.NodeList {`);
            w.push();
            w.write("pos := p.nodePos()");
            w.write("saveParsingContexts := p.parsingContexts");
            w.write(`p.parsingContexts |= 1 << ${goCtx}`);
            w.write("outerReparseList := p.reparseList");
            w.write("p.reparseList = nil");
            w.write("var stackBuf [16]*ast.Node");
            w.write("list := stackBuf[:0]");
            w.write(`for !(${emitTerminatorExpr(s.context)}) {`);
            w.push();
            w.write(`if ${emitElementExpr(s.context)} {`);
            w.push();
            w.write(`elt := p.${s.elemFn}()`);
            w.write("if len(p.reparseList) != 0 {");
            w.push();
            w.write("for _, e := range p.reparseList {");
            w.push();
            if (goCtx !== "PCSourceElements" && goCtx !== "PCBlockStatements") {
                w.write("if ast.IsJSTypeAliasDeclaration(e) || ast.IsJSImportDeclaration(e) {");
                w.push();
                w.write("outerReparseList = append(outerReparseList, e)");
                w.pop();
                w.write("} else {");
                w.push();
                w.write("list = append(list, e)");
                w.pop();
                w.write("}");
            }
            else {
                w.write("list = append(list, e)");
            }
            w.pop();
            w.write("}");
            w.write("p.reparseList = nil");
            w.pop();
            w.write("}");
            w.write("list = append(list, elt)");
            w.write("continue");
            w.pop();
            w.write("}");
            w.write(`if p.abortParsingListOrMoveToNextToken(${goCtx}) {`);
            w.push();
            w.write("break");
            w.pop();
            w.write("}");
            w.pop();
            w.write("}");
            w.write("p.reparseList = outerReparseList");
            w.write("p.parsingContexts = saveParsingContexts");
            w.write("return p.newNodeList(core.NewTextRange(pos, p.nodePos()), p.nodeSliceArena.Clone(list))");
            w.pop();
            w.write("}");
            w.write();
        }
        else if (s.kind === "delimited") {
            w.write(`func (p *Parser) parseDelimited_${goCtx}_${s.elemFn}() *ast.NodeList {`);
            w.push();
            w.write("pos := p.nodePos()");
            w.write("saveParsingContexts := p.parsingContexts");
            w.write(`p.parsingContexts |= 1 << ${goCtx}`);
            w.write("var stackBuf [16]*ast.Node");
            w.write("list := stackBuf[:0]");
            w.write("for {");
            w.push();
            w.write(`if ${emitElementExpr(s.context)} {`);
            w.push();
            w.write("startPos := p.nodePos()");
            w.write(`element := p.${s.elemFn}()`);
            w.write("if element == nil {");
            w.push();
            w.write("p.parsingContexts = saveParsingContexts");
            w.write("return nil");
            w.pop();
            w.write("}");
            w.write("list = append(list, element)");
            w.write("if p.parseOptional(ast.KindCommaToken) {");
            w.push();
            w.write("continue");
            w.pop();
            w.write("}");
            w.write(`if ${emitTerminatorExpr(s.context)} {`);
            w.push();
            w.write("break");
            w.pop();
            w.write("}");
            if (goCtx === "PCEnumMembers") {
                w.write("if p.token != ast.KindCommaToken {");
                w.push();
                w.write("p.parseErrorAtCurrentToken(diagnostics.An_enum_member_name_must_be_followed_by_a_or)");
                w.pop();
                w.write("} else {");
                w.push();
                w.write("p.parseExpected(ast.KindCommaToken)");
                w.pop();
                w.write("}");
            }
            else {
                w.write("p.parseExpected(ast.KindCommaToken)");
            }
            if (goCtx === "PCObjectLiteralMembers" || goCtx === "PCImportAttributes") {
                w.write("if p.token == ast.KindSemicolonToken && !p.hasPrecedingLineBreak() {");
                w.push();
                w.write("p.nextToken()");
                w.pop();
                w.write("}");
            }
            w.write("if startPos == p.nodePos() {");
            w.push();
            w.write("p.nextToken()");
            w.pop();
            w.write("}");
            w.write("continue");
            w.pop();
            w.write("}");
            w.write(`if ${emitTerminatorExpr(s.context)} {`);
            w.push();
            w.write("break");
            w.pop();
            w.write("}");
            w.write(`if p.abortParsingListOrMoveToNextToken(${goCtx}) {`);
            w.push();
            w.write("break");
            w.pop();
            w.write("}");
            w.pop();
            w.write("}");
            w.write("p.parsingContexts = saveParsingContexts");
            w.write("return p.newNodeList(core.NewTextRange(pos, p.nodePos()), p.nodeSliceArena.Clone(list))");
            w.pop();
            w.write("}");
            w.write();
        }
        else {
            w.write(`func (p *Parser) parseBracketed_${goCtx}_${s.elemFn}_${s.open}_${s.close}() *ast.NodeList {`);
            w.push();
            w.write(`if p.parseExpected(ast.Kind${s.open}) {`);
            w.push();
            w.write(`result := p.parseDelimited_${goCtx}_${s.elemFn}()`);
            w.write(`p.parseExpected(ast.Kind${s.close})`);
            w.write("return result");
            w.pop();
            w.write("}");
            w.write("return p.createMissingList()");
            w.pop();
            w.write("}");
            w.write();
        }
    }
}

function generateSpecializedHotProduction(w: CodeWriter, name: string): boolean {
    if (name === "ParametersWorker") {
        // Monomorphized PCParameters loop: avoids per-call closure and heap slice setup.
        w.write("func (p *Parser) parseParametersWorker(flags ParseFlags, allowAmbiguity bool) *ast.NodeList {");
        w.push();
        w.write("inAwaitContext := p.contextFlags&ast.NodeFlagsAwaitContext != 0");
        w.write("saveContextFlags := p.contextFlags");
        w.write("p.setContextFlags(ast.NodeFlagsYieldContext, flags&ParseFlagsYield != 0)");
        w.write("p.setContextFlags(ast.NodeFlagsAwaitContext, flags&ParseFlagsAwait != 0)");
        w.write("pos := p.nodePos()");
        w.write("saveParsingContexts := p.parsingContexts");
        w.write("p.parsingContexts |= 1 << PCParameters");
        w.write("var stackBuf [16]*ast.Node");
        w.write("list := stackBuf[:0]");
        w.write("isType := flags&ParseFlagsType != 0");
        w.write("for {");
        w.push();
        w.write("if p.isStartOfParameter(false) {");
        w.push();
        w.write("startPos := p.nodePos()");
        w.write("element := p.parseParameterEx(inAwaitContext, allowAmbiguity)");
        w.write("if element == nil {");
        w.push();
        w.write("p.parsingContexts = saveParsingContexts");
        w.write("p.contextFlags = saveContextFlags");
        w.write("return nil");
        w.pop();
        w.write("}");
        w.write("if !isType {");
        w.push();
        w.write("p.checkJSSyntax(element)");
        w.pop();
        w.write("}");
        w.write("list = append(list, element)");
        w.write("if p.parseOptional(ast.KindCommaToken) {");
        w.push();
        w.write("continue");
        w.pop();
        w.write("}");
        w.write("if parsingContextTerminatorMask[p.token]&(1<<uint(PCParameters)) != 0 {");
        w.push();
        w.write("break");
        w.pop();
        w.write("}");
        w.write("p.parseExpected(ast.KindCommaToken)");
        w.write("if startPos == p.nodePos() {");
        w.push();
        w.write("p.nextToken()");
        w.pop();
        w.write("}");
        w.write("continue");
        w.pop();
        w.write("}");
        w.write("if parsingContextTerminatorMask[p.token]&(1<<uint(PCParameters)) != 0 {");
        w.push();
        w.write("break");
        w.pop();
        w.write("}");
        w.write("if p.abortParsingListOrMoveToNextToken(PCParameters) {");
        w.push();
        w.write("break");
        w.pop();
        w.write("}");
        w.pop();
        w.write("}");
        w.write("p.parsingContexts = saveParsingContexts");
        w.write("p.contextFlags = saveContextFlags");
        w.write("return p.newNodeList(core.NewTextRange(pos, p.nodePos()), p.nodeSliceArena.Clone(list))");
        w.pop();
        w.write("}");
        w.write();
        return true;
    }
    if (name === "Type") {
        // Fast path for non-qualified primitive keyword types and simple identifiers
        // followed by a clear type terminator (',', ')', ';', '}', ']', '>', '=', '=>').
        w.write("func (p *Parser) parseType() *ast.TypeNode {");
        w.push();
        w.write("if tokenPropFlags[p.token]&tokFlagSimplePrimitiveType != 0 && !p.scanner.HasUnicodeEscape() && !p.scanner.HasExtendedUnicodeEscape() {");
        w.push();
        w.write("scanState := p.scanner.Mark()");
        w.write("diagLen := len(p.diagnostics)");
        w.write("hasErr := p.hasParseError");
        w.write("tok := p.token");
        w.write("pos := p.nodePos()");
        w.write("next := p.scanner.Scan()");
        w.write("if tokenPropFlags[next]&tokFlagTypeFastExit != 0 {");
        w.push();
        w.write("p.token = next");
        w.write("saveContextFlags := p.contextFlags");
        w.write("p.contextFlags &^= ast.NodeFlagsTypeExcludesFlags");
        w.write("res := p.finishNode(p.factory.NewKeywordTypeNode(tok), pos)");
        w.write("p.contextFlags = saveContextFlags");
        w.write("return res");
        w.pop();
        w.write("}");
        w.write("p.scanner.Rewind(scanState)");
        w.write("if len(p.diagnostics) != diagLen { p.diagnostics = p.diagnostics[:diagLen]; p.hasParseError = hasErr }");
        w.pop();
        w.write("} else if p.token == ast.KindIdentifier {");
        w.push();
        w.write("scanState := p.scanner.Mark()");
        w.write("diagLen := len(p.diagnostics)");
        w.write("hasErr := p.hasParseError");
        w.write("pos := p.nodePos()");
        w.write("text := p.scanner.TokenValue()");
        w.write("next := p.scanner.Scan()");
        w.write("if tokenPropFlags[next]&tokFlagTypeFastExit != 0 {");
        w.push();
        w.write("p.token = next");
        w.write("saveContextFlags := p.contextFlags");
        w.write("p.contextFlags &^= ast.NodeFlagsTypeExcludesFlags");
        w.write("id := p.finishNode(p.newIdentifier(text), pos)");
        w.write("res := p.finishNode(p.factory.NewTypeReferenceNode(id, nil), pos)");
        w.write("p.contextFlags = saveContextFlags");
        w.write("return res");
        w.pop();
        w.write("}");
        w.write("p.scanner.Rewind(scanState)");
        w.write("if len(p.diagnostics) != diagLen { p.diagnostics = p.diagnostics[:diagLen]; p.hasParseError = hasErr }");
        w.pop();
        w.write("}");
        w.write("saveContextFlags := p.contextFlags");
        w.write("p.contextFlags &^= ast.NodeFlagsTypeExcludesFlags");
        w.write("var typeNode *ast.TypeNode");
        w.write("if p.isStartOfFunctionTypeOrConstructorType() {");
        w.push();
        w.write("typeNode = p.parseFunctionOrConstructorType()");
        w.pop();
        w.write("} else {");
        w.push();
        w.write("pos := p.nodePos()");
        w.write("typeNode = p.parseUnionTypeOrHigher()");
        w.write("if !p.inDisallowConditionalTypesContext() && !p.hasPrecedingLineBreak() && p.parseOptional(ast.KindExtendsKeyword) {");
        w.push();
        w.write("extendsType := p.doInContext(ast.NodeFlagsDisallowConditionalTypesContext, true, (*Parser).parseType)");
        w.write("p.parseExpected(ast.KindQuestionToken)");
        w.write("trueType := p.doInContext(ast.NodeFlagsDisallowConditionalTypesContext, false, (*Parser).parseType)");
        w.write("p.parseExpected(ast.KindColonToken)");
        w.write("falseType := p.doInContext(ast.NodeFlagsDisallowConditionalTypesContext, false, (*Parser).parseType)");
        w.write("typeNode = p.finishNode(p.factory.NewConditionalTypeNode(typeNode, extendsType, trueType, falseType), pos)");
        w.pop();
        w.write("}");
        w.pop();
        w.write("}");
        w.write("p.contextFlags = saveContextFlags");
        w.write("return typeNode");
        w.pop();
        w.write("}");
        w.write();
        return true;
    }
    if (name === "BinaryExpressionOrHigher") {
        // Fast path for Identifier operands: skips Unary -> Update -> LHS -> Member -> Primary
        // when the following token is a clear delimiter or binary operator.
        w.write("func (p *Parser) parseBinaryExpressionOrHigher(precedence ast.OperatorPrecedence) *ast.Expression {");
        w.push();
        w.write("pos := p.nodePos()");
        w.write("var leftOperand *ast.Expression");
        w.write("if p.token == ast.KindIdentifier {");
        w.push();
        w.write("leftOperand = p.parseIdentifier()");
        w.write("flags := tokenPropFlags[p.token]");
        w.write("if flags&tokFlagExprFastExit != 0 {");
        w.push();
        w.write("return leftOperand");
        w.pop();
        w.write("}");
        w.write("if flags&tokFlagExprPrimaryContinue != 0 {");
        w.push();
        w.write("leftOperand = p.parseCallExpressionRest(pos, leftOperand)");
        w.write("if (p.token == ast.KindPlusPlusToken || p.token == ast.KindMinusMinusToken) && !p.hasPrecedingLineBreak() {");
        w.push();
        w.write("operator := p.token");
        w.write("p.nextToken()");
        w.write("leftOperand = p.finishNode(p.factory.NewPostfixUnaryExpression(leftOperand, operator), pos)");
        w.pop();
        w.write("}");
        w.write("if p.token == ast.KindAsteriskAsteriskToken {");
        w.push();
        w.write("leftOperand = p.parseBinaryExpressionRest(ast.GetBinaryOperatorPrecedence(p.token), leftOperand, pos)");
        w.pop();
        w.write("}");
        w.pop();
        w.write("}");
        w.pop();
        w.write("} else {");
        w.push();
        w.write("leftOperand = p.parseUnaryExpressionOrHigher()");
        w.pop();
        w.write("}");
        w.write("return p.parseBinaryExpressionRest(precedence, leftOperand, pos)");
        w.pop();
        w.write("}");
        w.write();
        return true;
    }
    return false;
}

function generateProduction(w: CodeWriter, name: string, prod: ProductionSpec) {
    if (generateSpecializedHotProduction(w, name)) {
        return;
    }
    const goName = deriveCamelMethodName(name);
    const params = (prod.params ?? []).map(p => `${p.name} ${emitGoType(p.type)}`).join(", ");
    const hasPosParam = (prod.params ?? []).some(p => p.name === "pos");
    const hasJsdocParam = (prod.params ?? []).some(p => p.name === "jsdoc");
    const ret = emitGoType(prod.returnType);
    w.write(`func (p *Parser) ${goName}(${params})${ret ? " " + ret : ""} {`);
    w.push();
    if (prod.pos && !hasPosParam) {
        w.write("pos := p.nodePos()");
    }
    if (prod.jsdoc && !hasJsdocParam) {
        w.write("jsdoc := p.jsdocScannerInfo()");
    }
    emitSteps(w, prod.steps, prod);
    w.pop();
    w.write("}");
    w.write();
}

// ────────────────────────────────────────────────────────────────────────────
// Entry point
// ────────────────────────────────────────────────────────────────────────────

export function buildGoParserSource(spec: ParserSpec): string {
    const tables = analyzeTables(spec);

    const w = new CodeWriter();
    w.write("// Code generated by tools/scripts/tsc/generate-go-parser.ts; DO NOT EDIT.");
    w.write();
    w.write("package parser");
    w.write();
    w.write("import (");
    w.push();
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/ast"`);
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/core"`);
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/debug"`);
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/diagnostics"`);
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/scanner"`);
    w.pop();
    w.write(")");
    w.write();

    generateTables(w, spec, tables);
    generateParsingContextMethods(w, spec, tables);
    generateSpecializedListHelpers(w, spec, tables);

    for (const [name, pred] of Object.entries(spec.predicates)) {
        generatePredicate(w, name, pred);
    }

    for (const [name, prod] of Object.entries(spec.productions)) {
        generateProduction(w, name, prod);
    }

    return w.toString();
}

export function buildGoScannerTablesSource(spec: ParserSpec): string {
    const keywords: { text: string; kind: string; }[] = [];
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            keywords.push({ text: tok.text, kind: tok.kind });
        }
    }
    keywords.sort((a, b) => a.text.localeCompare(b.text));

    let minLen = Infinity;
    let maxLen = 0;
    for (const kw of keywords) {
        if (kw.text.length < minLen) minLen = kw.text.length;
        if (kw.text.length > maxLen) maxLen = kw.text.length;
    }

    // Find an odd multiplier >= 0x9E3779B1 giving a collision-free 256-slot hash.
    let multiplier = 0x9E3779B1 >>> 0;
    let slots: ({ text: string; kind: string; } | undefined)[] = [];
    while (true) {
        slots = new Array(256);
        let collided = false;
        for (const kw of keywords) {
            const s = kw.text;
            const x = (s.length | (s.charCodeAt(0) << 8) | (s.charCodeAt(1) << 16) | (s.charCodeAt(s.length - 1) << 24)) >>> 0;
            const h = (Math.imul(x, multiplier) >>> 24) & 0xFF;
            if (slots[h]) {
                collided = true;
                break;
            }
            slots[h] = kw;
        }
        if (!collided) break;
        multiplier = (multiplier + 2) >>> 0;
    }

    const w = new CodeWriter();
    w.write("// Code generated by tools/scripts/tsc/generate-go-parser.ts; DO NOT EDIT.");
    w.write();
    w.write("package scanner");
    w.write();
    w.write("import (");
    w.push();
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/ast"`);
    if (spec.tokens.jsxMode) {
        w.write(`"github.com/microsoft/TypeScript/tsc/internal/diagnostics"`);
    }
    w.write(`"github.com/microsoft/TypeScript/tsc/internal/stringutil"`);
    w.pop();
    w.write(")");
    w.write();
    w.write("var textToKeyword = map[string]ast.Kind{");
    w.push();
    for (const kw of keywords) {
        w.write(`${JSON.stringify(kw.text)}: ast.Kind${kw.kind},`);
    }
    w.pop();
    w.write("}");
    w.write();
    w.write("const (");
    w.push();
    w.write(`minKeywordLength = ${minLen}`);
    w.write(`maxKeywordLength = ${maxLen}`);
    w.write("// keywordHashMultiplier gives keywordHash no collisions over textToKeyword.");
    w.write(`keywordHashMultiplier = 0x${multiplier.toString(16).toUpperCase().padStart(8, "0")}`);
    w.pop();
    w.write(")");
    w.write();
    w.write("type keywordEntry struct {");
    w.push();
    w.write("text string");
    w.write("kind ast.Kind");
    w.pop();
    w.write("}");
    w.write();
    w.write("// keywordTable is a perfect hash of textToKeyword, indexed by keywordHash,");
    w.write("// so a lookup is one hash plus one comparison.");
    w.write("// keywordTable is a static perfect hash of textToKeyword, indexed by keywordHash.");
    w.write("var keywordTable = [256]keywordEntry{");
    w.push();
    for (let i = 0; i < 256; i++) {
        const entry = slots[i];
        if (entry) {
            w.write(`0x${i.toString(16).toUpperCase().padStart(2, "0")}: {text: ${JSON.stringify(entry.text)}, kind: ast.Kind${entry.kind}},`);
        }
    }
    w.pop();
    w.write("}");
    w.write();
    w.write("// keywordHash requires len(s) >= 2.");
    w.write("func keywordHash(s string, multiplier uint32) uint8 {");
    w.push();
    w.write("x := uint32(len(s)) | uint32(s[0])<<8 | uint32(s[1])<<16 | uint32(s[len(s)-1])<<24");
    w.write("return uint8((x * multiplier) >> 24)");
    w.pop();
    w.write("}");
    w.write();
    w.write("func lookupKeyword(str string) ast.Kind {");
    w.push();
    w.write("if len(str) >= minKeywordLength && len(str) <= maxKeywordLength && str[0] >= 'a' && str[0] <= 'z' {");
    w.push();
    w.write("if entry := &keywordTable[keywordHash(str, keywordHashMultiplier)]; entry.text == str {");
    w.push();
    w.write("return entry.kind");
    w.pop();
    w.write("}");
    w.pop();
    w.write("}");
    w.write("return ast.KindUnknown");
    w.pop();
    w.write("}");
    w.write();

    const allTokens: { text: string; kind: string; }[] = [];
    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        allTokens.push({ text, kind });
    }
    for (const kw of keywords) {
        allTokens.push(kw);
    }

    w.write("var textToToken = map[string]ast.Kind{");
    w.push();
    for (const tok of allTokens) {
        w.write(`${JSON.stringify(tok.text)}: ast.Kind${tok.kind},`);
    }
    w.pop();
    w.write("}");
    w.write();

    w.write("var tokenToText = [ast.KindCount]string{");
    w.push();
    for (const tok of allTokens) {
        w.write(`ast.Kind${tok.kind}: ${JSON.stringify(tok.text)},`);
    }
    w.pop();
    w.write("}");
    w.write();

    // Build punctuation trie for scanPunctuation and reScanGreaterThanTokenInner.
    interface GoPunctTrieNode {
        kind?: string;
        children: Map<string, GoPunctTrieNode>;
    }
    const trieRoot: GoPunctTrieNode = { children: new Map() };
    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        let cur = trieRoot;
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            let next = cur.children.get(ch);
            if (!next) {
                next = { children: new Map() };
                cur.children.set(ch, next);
            }
            cur = next;
        }
        cur.kind = kind;
    }

    const emitGoTrieNode = (node: GoPunctTrieNode, depth: number, baseOffset: number): void => {
        const entries = [...node.children.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        const charExpr = (d: number) => (d - baseOffset === 0 ? "s.char()" : `s.charAt(${d - baseOffset})`);
        if (entries.length === 0) {
            if (node.kind) {
                const advance = depth - baseOffset;
                w.write(advance === 1 ? "s.pos++" : `s.pos += ${advance}`);
                w.write(`s.token = ast.Kind${node.kind}`);
            }
            return;
        }
        for (let i = 0; i < entries.length; i++) {
            const [ch, child] = entries[i];
            const guard = child.kind === "QuestionDotToken"
                ? `${charExpr(depth)} == '${ch}' && !stringutil.IsDigit(${charExpr(depth + 1)})`
                : `${charExpr(depth)} == '${ch}'`;
            w.write(`${i === 0 ? "if" : "} else if"} ${guard} {`);
            w.push();
            emitGoTrieNode(child, depth + 1, baseOffset);
            w.pop();
        }
        if (node.kind) {
            w.write("} else {");
            w.push();
            const advance = depth - baseOffset;
            w.write(advance === 1 ? "s.pos++" : `s.pos += ${advance}`);
            w.write(`s.token = ast.Kind${node.kind}`);
            w.pop();
        }
        w.write("}");
    };

    // Characters whose punctuation tokens have no trivia/comment/literal/JSX special cases in Scan().
    const specialFirstChars = new Set(["*", "/", ".", "<", ">", "#", "`"]);
    const pureFirstChars = [...trieRoot.children.keys()]
        .filter(c => !specialFirstChars.has(c))
        .sort();

    w.write("// scanPunctuation scans punctuation tokens whose dispatch follows tokens.tsg directly.");
    w.write("func (s *Scanner) scanPunctuation(ch rune) {");
    w.push();
    w.write("switch ch {");
    for (const ch of pureFirstChars) {
        w.write(`case '${ch}':`);
        w.push();
        emitGoTrieNode(trieRoot.children.get(ch)!, 1, 0);
        w.pop();
    }
    w.write("}");
    w.pop();
    w.write("}");
    w.write();

    // Emit declarative rescan methods from tokens.tsg.
    for (const r of spec.tokens.rescans) {
        if (r.prefix) {
            const pNode = trieRoot.children.get(r.prefix);
            if (!pNode) continue;
            const innerName = r.name[0].toLowerCase() + r.name.slice(1) + "Inner";
            w.write(`func (s *Scanner) ${r.name}() ast.Kind {`);
            w.push();
            w.write(`if s.token == ast.Kind${r.from} {`);
            w.push();
            w.write(`s.${innerName}()`);
            w.pop();
            w.write("}");
            w.write("return s.token");
            w.pop();
            w.write("}");
            w.write();
            w.write(`func (s *Scanner) ${innerName}() {`);
            w.push();
            w.write(`s.pos = s.tokenStart + ${r.prefix.length}`);
            const entries = [...pNode.children.entries()].sort((a, b) => a[0].localeCompare(b[0]));
            for (let i = 0; i < entries.length; i++) {
                const [ch, child] = entries[i];
                w.write(`${i === 0 ? "if" : "} else if"} s.char() == '${ch}' {`);
                w.push();
                emitGoTrieNode(child, r.prefix.length + 1, r.prefix.length);
                w.pop();
            }
            w.write("}");
            w.pop();
            w.write("}");
            w.write();
        }
        else if (r.to) {
            const adv = r.advance ?? 1;
            w.write(`func (s *Scanner) ${r.name}() ast.Kind {`);
            w.push();
            if (r.strict) {
                w.write(`if s.token != ast.Kind${r.from} {`);
                w.push();
                w.write(`panic(${JSON.stringify(`'${r.name}' should only be called on ${r.from}`)})`);
                w.pop();
                w.write("}");
                w.write(`s.pos = s.tokenStart + ${adv}`);
                w.write(`s.token = ast.Kind${r.to}`);
            }
            else {
                w.write(`if s.token == ast.Kind${r.from} {`);
                w.push();
                w.write(`s.pos = s.tokenStart + ${adv}`);
                w.write(`s.token = ast.Kind${r.to}`);
                w.pop();
                w.write("}");
            }
            w.write("return s.token");
            w.pop();
            w.write("}");
            w.write();
        }
    }

    if (spec.tokens.jsxMode) {
        const jsx = spec.tokens.jsxMode;
        // Group delimiters by first character so multi-char delimiters like "</" nest under "<".
        const byFirst = new Map<string, { text: string; kind: string; }[]>();
        for (const [kind, text] of Object.entries(jsx.delimiters)) {
            const c0 = text[0];
            let list = byFirst.get(c0);
            if (!list) {
                list = [];
                byFirst.set(c0, list);
            }
            list.push({ text, kind });
        }
        const stopChars = [...byFirst.keys()].sort();
        const invalidEntries = Object.entries(jsx.invalid).sort((a, b) => a[0].localeCompare(b[0]));

        w.write("func (s *Scanner) ReScanJsxToken(allowMultilineJsxText bool) ast.Kind {");
        w.push();
        w.write("s.pos = s.fullStartPos");
        w.write("s.tokenStart = s.fullStartPos");
        w.write("s.token = s.ScanJsxTokenEx(allowMultilineJsxText)");
        w.write("return s.token");
        w.pop();
        w.write("}");
        w.write();

        w.write("func (s *Scanner) ScanJsxToken() ast.Kind {");
        w.push();
        w.write("return s.ScanJsxTokenEx(true)");
        w.pop();
        w.write("}");
        w.write();

        w.write("func (s *Scanner) ScanJsxTokenEx(allowMultilineJsxText bool) ast.Kind {");
        w.push();
        w.write("s.fullStartPos = s.pos");
        w.write("s.tokenStart = s.pos");
        w.write("ch := s.char()");
        w.write("switch {");
        w.write("case ch < 0:");
        w.push();
        w.write("s.token = ast.KindEndOfFile");
        w.pop();
        for (const c0 of stopChars) {
            const list = byFirst.get(c0)!.sort((a, b) => b.text.length - a.text.length);
            w.write(`case ch == '${c0}':`);
            w.push();
            if (list.length === 1 && list[0].text.length === 1) {
                w.write("s.pos++");
                w.write(`s.token = ast.Kind${list[0].kind}`);
            }
            else {
                for (let i = 0; i < list.length; i++) {
                    const entry = list[i];
                    if (entry.text.length > 1) {
                        const conds: string[] = [];
                        for (let j = 1; j < entry.text.length; j++) {
                            conds.push(`s.charAt(${j}) == '${entry.text[j]}'`);
                        }
                        w.write(`${i === 0 ? "if" : "} else if"} ${conds.join(" && ")} {`);
                        w.push();
                        w.write(`s.pos += ${entry.text.length}`);
                        w.write(`s.token = ast.Kind${entry.kind}`);
                        w.pop();
                    }
                    else {
                        w.write("} else {");
                        w.push();
                        w.write("s.pos++");
                        w.write(`s.token = ast.Kind${entry.kind}`);
                        w.pop();
                    }
                }
                w.write("}");
            }
            w.pop();
        }
        w.write("default:");
        w.push();
        w.write("firstNonWhitespace := 0");
        w.write("for {");
        w.push();
        w.write("ch, size := s.charAndSize()");
        const plainStopConds = stopChars.filter(c => c !== "<").map(c => `ch == '${c}'`);
        w.write(`if size == 0${plainStopConds.length ? " || " + plainStopConds.join(" || ") : ""} {`);
        w.push();
        w.write("break");
        w.pop();
        w.write("}");
        if (byFirst.has("<")) {
            w.write("if ch == '<' {");
            w.push();
            w.write("if isConflictMarkerTrivia(s.text, s.pos) {");
            w.push();
            w.write("s.pos = scanConflictMarkerTrivia(s.text, s.pos, s.errorAt)");
            w.write("s.token = ast.KindConflictMarkerTrivia");
            w.write("return s.token");
            w.pop();
            w.write("}");
            w.write("break");
            w.pop();
            w.write("}");
        }
        if (invalidEntries.length > 0) {
            for (let i = 0; i < invalidEntries.length; i++) {
                const [invCh, diag] = invalidEntries[i];
                w.write(`${i === 0 ? "if" : "} else if"} ch == '${invCh}' {`);
                w.push();
                w.write(`s.errorAt(diagnostics.${diag}, s.pos, 1)`);
                w.pop();
            }
            w.write("}");
        }
        w.write("if stringutil.IsLineBreak(ch) && firstNonWhitespace == 0 {");
        w.push();
        w.write("firstNonWhitespace = -1");
        w.pop();
        w.write("} else if !allowMultilineJsxText && stringutil.IsLineBreak(ch) && firstNonWhitespace > 0 {");
        w.push();
        w.write("break");
        w.pop();
        w.write("} else if !stringutil.IsWhiteSpaceLike(ch) {");
        w.push();
        w.write("firstNonWhitespace = s.pos");
        w.pop();
        w.write("}");
        w.write("s.pos += size");
        w.pop();
        w.write("}");
        w.write("s.tokenValue = s.text[s.fullStartPos:s.pos]");
        w.write(`s.token = ast.Kind${jsx.text}`);
        w.write("if firstNonWhitespace == -1 {");
        w.push();
        w.write(`s.token = ast.Kind${jsx.whitespaceText}`);
        w.pop();
        w.write("}");
        w.pop();
        w.write("}");
        w.write("return s.token");
        w.pop();
        w.write("}");
        w.write();

        w.write("func (s *Scanner) ScanJsxAttributeValue() ast.Kind {");
        w.push();
        w.write("s.fullStartPos = s.pos");
        w.write("for ch, size := s.charAndSize(); size > 0 && stringutil.IsWhiteSpaceLike(ch); ch, size = s.charAndSize() {");
        w.push();
        w.write("s.pos += size");
        w.pop();
        w.write("}");
        w.write("s.tokenStart = s.pos");
        w.write("switch s.char() {");
        w.write(`case '"', '\\'':`);
        w.push();
        w.write("s.tokenValue = s.scanString(true)");
        w.write("s.token = ast.KindStringLiteral");
        w.write("return s.token");
        w.pop();
        w.write("default:");
        w.push();
        w.write("return s.Scan()");
        w.pop();
        w.write("}");
        w.pop();
        w.write("}");
        w.write();

        w.write("func (s *Scanner) ReScanJsxAttributeValue() ast.Kind {");
        w.push();
        w.write("s.pos = s.fullStartPos");
        w.write("s.tokenStart = s.fullStartPos");
        w.write("return s.ScanJsxAttributeValue()");
        w.pop();
        w.write("}");
        w.write();
    }

    if (spec.tokens.jsdocMode) {
        const jsdocEntries = Object.entries(spec.tokens.jsdocMode.tokens);
        w.write("func (s *Scanner) ScanJSDocToken() ast.Kind {");
        w.push();
        w.write("s.fullStartPos = s.pos");
        w.write("s.tokenFlags = ast.TokenFlagsNone");
        w.write("if s.pos >= len(s.text) {");
        w.push();
        w.write("s.token = ast.KindEndOfFile");
        w.write("return s.token");
        w.pop();
        w.write("}");
        w.write("s.tokenStart = s.pos");
        w.write("ch, size := s.charAndSize()");
        w.write("s.pos += size");
        w.write("switch ch {");
        w.write(`case '\\t', '\\v', '\\f', ' ':`);
        w.push();
        w.write("for ch2, size2 := s.charAndSize(); size2 > 0 && stringutil.IsWhiteSpaceSingleLine(ch2); ch2, size2 = s.charAndSize() {");
        w.push();
        w.write("s.pos += size2");
        w.pop();
        w.write("}");
        w.write("s.token = ast.KindWhitespaceTrivia");
        w.write("return s.token");
        w.pop();
        w.write(`case '\\r':`);
        w.push();
        w.write(`if s.char() == '\\n' {`);
        w.push();
        w.write("s.pos++");
        w.pop();
        w.write("}");
        w.write("fallthrough");
        w.pop();
        w.write(`case '\\n':`);
        w.push();
        w.write("s.tokenFlags |= ast.TokenFlagsPrecedingLineBreak");
        w.write("s.token = ast.KindNewLineTrivia");
        w.write("return s.token");
        w.pop();
        for (const [kind, text] of jsdocEntries) {
            const lit = text === "'" ? `'\\''` : `'${text}'`;
            w.write(`case ${lit}:`);
            w.push();
            w.write(`s.token = ast.Kind${kind}`);
            w.write("return s.token");
            w.pop();
        }
        w.write("}");
        w.write("s.pos = s.tokenStart");
        w.write("if s.scanIdentifier(0, identifierVariantJSX) {");
        w.push();
        w.write("s.token = GetIdentifierToken(s.tokenValue)");
        w.write("return s.token");
        w.pop();
        w.write("}");
        w.write("s.pos = s.tokenStart + size");
        w.write("s.token = ast.KindUnknown");
        w.write("return s.token");
        w.pop();
        w.write("}");
        w.write();
    }

    if (spec.tokens.escapes) {
        w.write("var singleCharEscape = [128]string{");
        w.push();
        for (const [from, to] of Object.entries(spec.tokens.escapes)) {
            const keyLit = from === "'" ? `'\\''` : `'${from}'`;
            w.write(`${keyLit}: ${JSON.stringify(to)},`);
        }
        w.pop();
        w.write("}");
        w.write();
    }

    if (spec.tokens.regexFlags) {
        w.write("var charCodeToRegExpFlag = map[rune]regularExpressionFlags{");
        w.push();
        for (const [ch, flag] of Object.entries(spec.tokens.regexFlags)) {
            w.write(`'${ch}': regularExpressionFlags${flag},`);
        }
        w.pop();
        w.write("}");
        w.write();
    }

    return w.toString();
}

const SCANNER_TABLES_PATH = path.resolve(import.meta.dirname, "../../../tsc/internal/scanner/tables_generated.go");

export default function generateGoParser(force = false) {
    const inputs = [
        import.meta.filename,
        path.join(import.meta.dirname, "grammar-parser.ts"),
        path.join(import.meta.dirname, "parser-schema.ts"),
        path.join(import.meta.dirname, "ast.json"),
        ...getSpecInputFiles(),
    ];
    const generatedParser = new GeneratedFile(OUTPUT_PATH, inputs);
    const generatedScanner = new GeneratedFile(SCANNER_TABLES_PATH, inputs);
    if (generatedParser.isCurrent(force) && generatedScanner.isCurrent(force)) return;

    const spec = loadParserSpec();
    const toFormat: string[] = [];
    if (!generatedParser.isCurrent(force)) {
        generatedParser.write(buildGoParserSource(spec));
        toFormat.push(OUTPUT_PATH);
    }
    if (!generatedScanner.isCurrent(force)) {
        generatedScanner.write(buildGoScannerTablesSource(spec));
        toFormat.push(SCANNER_TABLES_PATH);
    }
    if (toFormat.length > 0) {
        formatFilesSync(toFormat);
    }
    generatedParser.markCurrent();
    generatedScanner.markCurrent();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    generateGoParser(parseGeneratorArgs({}).force);
}

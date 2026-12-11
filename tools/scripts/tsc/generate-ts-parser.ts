import fs from "node:fs";
import path from "node:path";
import { formatFilesSync } from "../gen/utils.mts";
import {
    type Condition,
    deriveCamelMethodName,
    type Expr,
    type ParserSpec,
    type PredicateSpec,
    type ProductionSpec,
    type Step,
    type TypeRef,
} from "./parser-schema.ts";

class CodeWriter {
    private lines: string[] = [];
    private indent = 0;

    write(line = ""): void {
        if (line === "") this.lines.push("");
        else this.lines.push("    ".repeat(this.indent) + line);
    }

    block(header: string, fn: () => void): void {
        this.write(`${header} {`);
        this.indent++;
        fn();
        this.indent--;
        this.write("}");
    }

    toString(): string {
        return this.lines.join("\n") + "\n";
    }
}

// ────────────────────────────────────────────────────────────────────────────
// Target-neutral TypeRef & Expr lowering to TypeScript
// ────────────────────────────────────────────────────────────────────────────

const TS_TYPE_MAP: Record<string, string> = {
    Node: "any",
    Expression: "any",
    TypeNode: "any",
    Statement: "any",
    NodeList: "any",
    ModifierList: "any",
    ForInitializer: "any",
    HeritageClauseElement: "any",
    ExpressionWithTypeArguments: "any",
    TypeLiteralNode: "any",
    Kind: "number",
    Flags: "number",
    Precedence: "number",
    Tristate: "number",
    ResolutionMode: "number",
    TextRange: "TextRange",
    DiagnosticMessage: "string",
    Diagnostic: "Diagnostic",
    ParseFlags: "number",
    JSDocInfo: "number",
    bool: "boolean",
    int: "number",
    string: "string",
    void: "void",
};

function emitTsType(t: TypeRef): string {
    switch (t.kind) {
        case "named":
            return TS_TYPE_MAP[t.name] ?? "any";
        case "list":
            return `${emitTsType(t.elem)}[]`;
        case "fn":
            return `(p: GeneratedParser) => ${emitTsType(t.ret)}`;
        case "tuple":
            return `[${t.fields.map(e => emitTsType(e.type)).join(", ")}]`;
    }
}

const TS_STATE_MAP: Record<string, string> = {
    token: "this.token",
    pos: "this.nodePos()",
    jsdoc: "this.jsdocScannerInfo()",
    hasLineBreak: "this.hasPrecedingLineBreak()",
    tokenStart: "this.scanner.TokenStart()",
    tokenEnd: "this.scanner.TokenEnd()",
    tokenFullStart: "this.scanner.TokenFullStart()",
    tokenText: "this.scanner.TokenText()",
    tokenValue: "this.scanner.TokenValue()",
    tokenFlags: "this.scanner.TokenFlags()",
    sourceFlags: "this.sourceFlags",
    contextFlags: "this.contextFlags",
    parsingContexts: "this.parsingContexts",
    diagnosticCount: "this.diagnostics.length",
    lastDiagnostic: "this.diagnostics[this.diagnostics.length - 1]",
    importPhase: "this.currentImportPhaseModifier",
    hasAwaitId: "this.statementHasAwaitIdentifier",
    hasDeprecatedTag: "this.hasDeprecatedTag",
    sourceText: "this.sourceText",
};

const TS_RUNTIME_METHODS = new Set([
    "tokenToString",
    "tokenIsIdentifierOrKeyword",
    "tokenIsIdentifierOrKeywordOrGreaterThan",
    "isKeyword",
    "isReservedWord",
    "isModifierKind",
    "isAssignmentOperator",
    "getBinaryOperatorPrecedence",
    "nodeIsPresent",
    "nodeIsMissing",
    "isIdentifierNode",
    "isPrivateIdentifier",
    "isPropertyAccessExpression",
    "isOptionalChainNode",
    "isExpressionWithTypeArguments",
    "isJSDocNullableType",
    "isJSDocReturnTag",
    "isJSDocTypeTag",
    "isTypeReferenceNode",
    "isJsxNamespacedName",
    "isJsxOpeningElement",
    "isJsxOpeningFragment",
    "isImportPhaseMetaProperty",
    "isLeftHandSideExpression",
    "tagNamesAreEquivalent",
    "modifiersToFlags",
    "skipTrivia",
    "getTextOfNode",
    "isTypeHeritageClause",
    "isLetDeclaration",
    "isUsingDeclaration",
    "isAwaitUsingDeclaration",
    "isValidHeritageTypeReferenceExpression",
    "modifierListHasAsync",
]);

function makeExprEmitter(spec: ParserSpec, hasReceiver: boolean) {
    const self = hasReceiver ? "this" : "p";
    const predNames = new Set(Object.keys(spec.predicates));
    const prodMethodNames = new Set(Object.keys(spec.productions).map(deriveCamelMethodName));

    function emitState(name: string): string {
        if (name in TS_STATE_MAP) return TS_STATE_MAP[name].replace(/\bthis\b/g, self);
        return `${self}.${name}`;
    }

    function emitExpr(e: Expr, wrapBinary = false): string {
        switch (e.kind) {
            case "ident":
                if (e.name === "some") return "some";
                if (e.name === "jsdocScannerInfoHasJSDoc") return "1";
                if (e.name.startsWith("ParseFlags")) return `ParseFlags.${e.name.slice("ParseFlags".length)}`;
                if (/^PC[A-Z]/.test(e.name)) return `ParsingContext.${e.name}`;
                if (TS_RUNTIME_METHODS.has(e.name)) return `${self}.${e.name}.bind(${self})`;
                return e.name;
            case "int":
                return String(e.value);
            case "bool":
                return e.value ? "true" : "false";
            case "string":
                return JSON.stringify(e.value);
            case "null":
                return "null";
            case "token":
                return `SyntaxKind.${e.token}`;
            case "enum":
                switch (e.group) {
                    case "NodeFlags":
                        return `NodeFlags.${e.member}`;
                    case "ModifierFlags":
                        return `ModifierFlags.${e.member}`;
                    case "ParseFlags":
                        return `ParseFlags.${e.member}`;
                    case "TokenFlags":
                        return `TokenFlags.${e.member}`;
                    case "Tristate":
                        return `Tristate.${e.member}`;
                    case "Precedence":
                        return `Precedence.${e.member}`;
                    case "ModuleKind":
                        return `ModuleKind.${e.member}`;
                    case "Diagnostic":
                        return `Diagnostic.${e.member}`;
                    case "Context":
                        return `ParsingContext.${e.member}`;
                    case "PropertyLikeParse":
                        return `PropertyLikeParse.${e.member}`;
                }
            case "state":
                return emitState(e.name);
            case "ruleRef": {
                const fnName = /^[A-Z]/.test(e.rule) ? deriveCamelMethodName(e.rule) : e.rule;
                return `(p: GeneratedParser) => p.${fnName}()`;
            }
            case "unary":
                return `${e.op}${emitExpr(e.arg, true)}`;
            case "binary": {
                const s = `${emitExpr(e.left, true)} ${e.op} ${emitExpr(e.right, true)}`;
                return wrapBinary ? `(${s})` : s;
            }
            case "ternary":
                return `(${emitExpr(e.cond)} ? ${emitExpr(e.then)} : ${emitExpr(e.else)})`;
            case "field":
                return `${emitExpr(e.target, true)}.${e.name}`;
            case "index":
                return `${emitExpr(e.target, true)}[${emitExpr(e.index)}]`;
            case "slice":
                return `${emitExpr(e.target, true)}.slice(${emitExpr(e.start)}, ${emitExpr(e.end)})`;
            case "listLit":
                return `[${e.elements.map(x => emitExpr(x)).join(", ")}]`;
            case "tuple":
                return `[${e.elements.map(x => emitExpr(x)).join(", ")}]`;
            case "lambda": {
                const sub = new CodeWriter();
                emitSteps(sub, e.body, spec, { returnType: { kind: "named", name: "Node" }, steps: e.body }, hasReceiver);
                const body = sub.toString().trim().replace(/\n/g, " ");
                return `(p: GeneratedParser) => { ${body} }`;
            }
            case "call": {
                const args = e.args.map(a => emitExpr(a));
                if (e.callee.kind === "ident") {
                    const name = e.callee.name;
                    switch (name) {
                        case "textRange":
                            return `textRange(${args.join(", ")})`;
                        case "lastOrNil":
                            return `lastOrNil(${args.join(", ")})`;
                        case "some":
                            return `some(${args.join(", ")})`;
                        case "newList":
                            return `makeList(${args.join(", ")})`;
                        case "cloneList":
                            return `[...(${args[0]})]`;
                        case "singleList":
                            return `[${args[0]}]`;
                        case "newNode": {
                            const nodeName = e.args[0]?.kind === "ident" ? e.args[0].name : args[0];
                            return `${self}.factory.New${nodeName}(${args.slice(1).join(", ")})`;
                        }
                        case "setParent":
                            return `void (${args[0]}, ${args[1]})`;
                        case "newDiagnostic":
                            return `newDiagnostic(${args.join(", ")})`;
                        case "append":
                            return `append(${args.join(", ")})`;
                        case "len":
                            return `len(${args.join(", ")})`;
                        case "next":
                            return `${self}.nextToken()`;
                        case "tokenNode":
                            return `${self}.parseTokenNode()`;
                        case "rescanGreaterThan":
                            return `${self}.reScanGreaterThanToken()`;
                        case "invokeRule":
                            return `${args[0]}(${self})`;
                        default:
                            if (TS_RUNTIME_METHODS.has(name)) {
                                return `${self}.${name}(${args.join(", ")})`;
                            }
                            if (/^[A-Z]/.test(name)) {
                                return `${self}.${deriveCamelMethodName(name)}(${args.join(", ")})`;
                            }
                            if (predNames.has(name) || prodMethodNames.has(name) || name.startsWith("parse") || name.startsWith("tryParse")) {
                                return `${self}.${name}(${args.join(", ")})`;
                            }
                            return `${name}(${args.join(", ")})`;
                    }
                }
                return `${emitExpr(e.callee, true)}(${args.join(", ")})`;
            }
        }
    }

    function emitCondition(cond: Condition): string {
        if ("const" in cond) return cond.const ? "true" : "false";
        if ("token" in cond) return `${self}.token === SyntaxKind.${cond.token}`;
        if ("notToken" in cond) return `${self}.token !== SyntaxKind.${cond.notToken}`;
        if ("tokenIn" in cond) {
            return `(${cond.tokenIn.map(t => `${self}.token === SyntaxKind.${t}`).join(" || ")})`;
        }
        if ("tokenNotIn" in cond) {
            return `(${cond.tokenNotIn.map(t => `${self}.token !== SyntaxKind.${t}`).join(" && ")})`;
        }
        if ("tokenGt" in cond) return `${self}.token > SyntaxKind.${cond.tokenGt}`;
        if ("tokenFlag" in cond) return `(${self}.scanner.TokenFlags() & TokenFlags.${cond.tokenFlag}) !== 0`;
        if ("flag" in cond) {
            switch (cond.flag) {
                case "inDisallowIn":
                    return `${self}.inDisallowInContext()`;
                case "inDisallowConditionalTypes":
                    return `${self}.inDisallowConditionalTypesContext()`;
                case "inYield":
                    return `${self}.inYieldContext()`;
                case "inAwait":
                    return `${self}.inAwaitContext()`;
                case "inDecorator":
                    return `${self}.inDecoratorContext()`;
                case "inErrorRecovery":
                    return "inErrorRecovery";
                case "hasLineBreak":
                    return `${self}.hasPrecedingLineBreak()`;
                case "noLineBreak":
                    return `!${self}.hasPrecedingLineBreak()`;
                case "jsx":
                case "isJSX":
                    return `${self}.jsx`;
                case "inAmbient":
                    return `(${self}.contextFlags & NodeFlags.Ambient) !== 0`;
                case "inJS":
                    return `(${self}.sourceFlags & NodeFlags.JavaScriptFile) !== 0`;
                case "notInJS":
                    return `(${self}.sourceFlags & NodeFlags.JavaScriptFile) === 0`;
                default:
                    throw new Error(`Unknown condition flag: ${cond.flag}`);
            }
        }
        if ("predicate" in cond) {
            const args = cond.args?.map(a => emitExpr(a)).join(", ") ?? "";
            return `${self}.${cond.predicate}(${args})`;
        }
        if ("lookAhead" in cond) {
            return `${self}.lookAhead(p => p.${cond.lookAhead}())`;
        }
        if ("optional" in cond) return `${self}.parseOptional(SyntaxKind.${cond.optional})`;
        if ("expect" in cond) {
            if (cond.diagnostic && cond.shouldAdvance !== undefined) {
                return `${self}.parseExpected(SyntaxKind.${cond.expect}, Diagnostic.${cond.diagnostic}, ${cond.shouldAdvance})`;
            }
            if (cond.diagnostic) {
                return `${self}.parseExpected(SyntaxKind.${cond.expect}, Diagnostic.${cond.diagnostic})`;
            }
            return `${self}.parseExpected(SyntaxKind.${cond.expect})`;
        }
        if ("rescan" in cond) {
            const m = ({
                GreaterThanToken: "reScanGreaterThanToken()",
                SlashToken: "reScanSlashToken()",
                TemplateToken: "reScanTemplateToken(false)",
                TemplateTokenTagged: "reScanTemplateToken(true)",
                LessThanToken: "reScanLessThanToken()",
                HashToken: "reScanHashToken()",
                QuestionToken: "reScanQuestionToken()",
                AsteriskEqualsToken: "reScanAsteriskEqualsToken()",
                JsxToken: "reScanJsxToken(true)",
                JsxAttributeValue: "reScanJsxAttributeValue()",
            } as Record<string, string>)[cond.rescan] ?? "token";
            return `${self}.${m} === SyntaxKind.${cond.equals}`;
        }
        if ("fn" in cond) {
            const args = cond.args?.map(a => emitExpr(a)).join(", ") ?? "";
            let callee: string;
            if (cond.fn.kind === "ident" && (TS_RUNTIME_METHODS.has(cond.fn.name) || predNames.has(cond.fn.name))) {
                callee = `${self}.${cond.fn.name}`;
            }
            else {
                callee = emitExpr(cond.fn, true);
            }
            const call = `${callee}(${args})`;
            return cond.op ? `${call} ${cond.op} ${emitExpr(cond.value!)}` : call;
        }
        if ("var" in cond) {
            const v = emitExpr(cond.var, true);
            return cond.op ? `${v} ${cond.op} ${emitExpr(cond.value!)}` : `Boolean(${v})`;
        }
        if ("nodeKind" in cond) {
            const node = emitExpr(cond.nodeKind, true);
            if ("is" in cond) return `${node}.Kind === SyntaxKind.${cond.is}`;
            return `${node}.Kind !== SyntaxKind.${cond.isNot}`;
        }
        if ("not" in cond) return `!(${emitCondition(cond.not)})`;
        if ("and" in cond) return `(${cond.and.map(emitCondition).join(" && ")})`;
        if ("or" in cond) return `(${cond.or.map(emitCondition).join(" || ")})`;
        if ("switch" in cond) return "false";
        return "false";
    }

    return { emitExpr, emitCondition };
}

function emitReturnCondition(w: CodeWriter, cond: Condition, spec: ParserSpec, hasReceiver = true): void {
    const { emitExpr, emitCondition } = makeExprEmitter(spec, hasReceiver);
    if ("switch" in cond) {
        const target = cond.switch.on ? emitExpr(cond.switch.on) : "this.token";
        w.block(`switch (${target})`, () => {
            for (const c of cond.switch.cases) {
                for (const t of c.tokens) w.write(`case SyntaxKind.${t}:`);
                w.write(`    return ${emitCondition(c.result)};`);
            }
        });
        w.write(`return ${emitCondition(cond.switch.default)};`);
        return;
    }
    w.write(`return ${emitCondition(cond)};`);
}

function emitSteps(w: CodeWriter, steps: Step[], spec: ParserSpec, prod: ProductionSpec, hasReceiver = true): void {
    const { emitExpr, emitCondition } = makeExprEmitter(spec, hasReceiver);
    const self = hasReceiver ? "this" : "p";
    let bracketCounter = 0;

    function emitBind(bind: string | string[], declare: boolean | undefined, expr: string): void {
        if (Array.isArray(bind)) {
            const names = bind.map((n, i) => (n === "_" ? `_unused${i}` : n)).join(", ");
            if (declare === false) w.write(`[${names}] = ${expr};`);
            else w.write(`let [${names}] = ${expr};`);
        }
        else {
            if (declare === false) w.write(`${bind} = ${expr};`);
            else w.write(`let ${bind} = ${expr};`);
        }
    }

    function emitStepList(list: Step[]): void {
        for (const step of list) {
            if ("expect" in step) {
                let expr: string;
                if (step.asTokenNode) {
                    expr = `${self}.parseExpectedToken(SyntaxKind.${step.expect})`;
                }
                else if (step.diagnostic && step.shouldAdvance !== undefined) {
                    expr = `${self}.parseExpected(SyntaxKind.${step.expect}, Diagnostic.${step.diagnostic}, ${step.shouldAdvance})`;
                }
                else if (step.diagnostic) {
                    expr = `${self}.parseExpected(SyntaxKind.${step.expect}, Diagnostic.${step.diagnostic})`;
                }
                else {
                    expr = `${self}.parseExpected(SyntaxKind.${step.expect})`;
                }
                if (step.bind) emitBind(step.bind, step.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("expectVar" in step) {
                w.write(`${self}.parseExpected(${emitExpr(step.expectVar)});`);
            }
            else if ("optional" in step) {
                const expr = `${self}.parseOptional(SyntaxKind.${step.optional})`;
                if (step.bind) emitBind(step.bind, step.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("optionalToken" in step) {
                emitBind(step.bind, step.declare, `${self}.parseOptionalToken(SyntaxKind.${step.optionalToken})`);
            }
            else if ("nextToken" in step) {
                const expr = `${self}.nextToken()`;
                if (step.bind) emitBind(step.bind, step.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("tokenNode" in step) {
                emitBind(step.bind, step.declare, `${self}.parseTokenNode()`);
            }
            else if ("rescan" in step) {
                const m = ({
                    GreaterThanToken: "reScanGreaterThanToken()",
                    SlashToken: "reScanSlashToken()",
                    TemplateToken: "reScanTemplateToken(false)",
                    TemplateTokenTagged: "reScanTemplateToken(true)",
                    LessThanToken: "reScanLessThanToken()",
                    HashToken: "reScanHashToken()",
                    QuestionToken: "reScanQuestionToken()",
                    AsteriskEqualsToken: "reScanAsteriskEqualsToken()",
                    JsxIdentifier: "scanJsxIdentifier()",
                    JsxText: "scanJsxText()",
                    JsxToken: "reScanJsxToken(true)",
                    JsxAttributeValue: "reScanJsxAttributeValue()",
                } as Record<string, string>)[step.rescan] ?? "token";
                const expr = `${self}.${m}`;
                if (step.bind) emitBind(step.bind, step.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("semicolon" in step) {
                if (step.semicolon === "required") w.write(`${self}.parseSemicolon();`);
                else if (step.semicolon === "typeMember") w.write(`${self}.parseSemicolonAfterTypeMember();`);
                else {
                    w.block(`if (!${self}.tryParseSemicolon())`, () => {
                        w.write(`${self}.parseErrorForMissingSemicolonAfter(${emitExpr(step.after!)});`);
                    });
                }
            }
            else if ("nodePos" in step) {
                emitBind(step.nodePos, step.declare, `${self}.nodePos()`);
            }
            else if ("jsdocInfo" in step) {
                emitBind(step.jsdocInfo, step.declare, `${self}.jsdocScannerInfo()`);
            }
            else if ("captureToken" in step) {
                emitBind(step.captureToken, step.declare, `${self}.token`);
            }
            else if ("captureLineBreak" in step) {
                emitBind(step.captureLineBreak, step.declare, `${self}.hasPrecedingLineBreak()`);
            }
            else if ("ref" in step) {
                const method = /^[A-Z]/.test(step.ref) ? deriveCamelMethodName(step.ref) : step.ref;
                const args = step.args?.map(a => emitExpr(a)).join(", ") ?? "";
                const call = `${self}.${method}(${args})`;
                if (step.withContext) {
                    const flag = emitExpr(step.withContext.flag);
                    if (step.bind && step.declare !== false && !Array.isArray(step.bind)) {
                        w.write(`let ${step.bind}: any;`);
                    }
                    w.write(`{ const _savedCtx = ${self}.contextFlags;`);
                    w.write(`${self}.setContextFlags(${flag}, ${step.withContext.value});`);
                    if (step.return) {
                        w.write(`const _ret = ${call};`);
                        w.write(`${self}.contextFlags = _savedCtx;`);
                        w.write(`return _ret; }`);
                    }
                    else {
                        if (step.bind) emitBind(step.bind, false, call);
                        else w.write(`${call};`);
                        w.write(`${self}.contextFlags = _savedCtx; }`);
                    }
                }
                else if (step.return) {
                    w.write(`return ${call};`);
                }
                else if (step.bind) {
                    emitBind(step.bind, step.declare, call);
                }
                else {
                    w.write(`${call};`);
                }
            }
            else if ("helper" in step) {
                const args = step.args?.map(a => emitExpr(a)).join(", ") ?? "";
                const call = `${self}.${step.helper}(${args})`;
                if (step.return) w.write(`return ${call};`);
                else if (step.bind) emitBind(step.bind, step.declare, call);
                else w.write(`${call};`);
            }
            else if ("list" in step) {
                const l = step.list;
                const elemMethod = /^[A-Z]/.test(l.element) ? deriveCamelMethodName(l.element) : l.element;
                const elemFn = `(p: GeneratedParser) => p.${elemMethod}()`;
                let expr: string;
                if (l.kind === "list") {
                    expr = `${self}.parseList(ParsingContext.${l.context}, ${elemFn})`;
                }
                else if (l.kind === "delimited") {
                    expr = `${self}.parseDelimitedList(ParsingContext.${l.context}, ${elemFn}${l.considerSemicolon ? ", true" : ""})`;
                }
                else {
                    expr = `${self}.parseBracketedList(ParsingContext.${l.context}, ${elemFn}, SyntaxKind.${l.open!}, SyntaxKind.${l.close!})`;
                }
                if (l.return) w.write(`return ${expr};`);
                else if (l.bind) emitBind(l.bind, l.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("bracketed" in step) {
                const b = step.bracketed;
                const suffix = bracketCounter++ === 0 ? "" : String(bracketCounter);
                const posVar = `openPos${suffix}`;
                const parsedVar = `openParsed${suffix}`;
                w.write(`const ${posVar} = ${self}.scanner.TokenStart();`);
                w.write(`const ${parsedVar} = ${self}.parseExpected(SyntaxKind.${b.open});`);
                emitStepList(b.body);
                w.write(`${self}.parseExpectedMatchingBrackets(SyntaxKind.${b.open}, SyntaxKind.${b.close}, ${parsedVar}, ${posVar});`);
            }
            else if ("if" in step) {
                w.block(`if (${emitCondition(step.if.cond)})`, () => emitStepList(step.if.then));
                if (step.if.else) {
                    w.block("else", () => emitStepList(step.if.else!));
                }
            }
            else if ("switch" in step) {
                const target = step.switch.on ? emitExpr(step.switch.on) : `${self}.token`;
                w.block(`switch (${target})`, () => {
                    for (const c of step.switch.cases) {
                        if (c.values) {
                            for (const v of c.values) w.write(`case ${JSON.stringify(v)}:`);
                        }
                        else {
                            for (const t of c.tokens ?? []) w.write(`case SyntaxKind.${t}:`);
                        }
                        w.write("{");
                        emitStepList(c.body);
                        if (!c.fallthrough) w.write("break;");
                        w.write("}");
                    }
                    if (step.switch.default) {
                        w.write("default: {");
                        emitStepList(step.switch.default);
                        w.write("break; }");
                    }
                });
            }
            else if ("while" in step) {
                w.block(`while (${emitCondition(step.while.cond)})`, () => emitStepList(step.while.body));
            }
            else if ("loop" in step) {
                w.block("while (true)", () => emitStepList(step.loop));
            }
            else if ("forEach" in step) {
                w.block(`for (const ${step.forEach.elem} of (${emitExpr(step.forEach.slice)} ?? []))`, () => emitStepList(step.forEach.body));
            }
            else if ("break" in step) {
                w.write("break;");
            }
            else if ("continue" in step) {
                w.write("continue;");
            }
            else if ("declare" in step) {
                const d = step.declare;
                if (Array.isArray(d.name)) {
                    emitBind(d.name, true, emitExpr(d.init!));
                }
                else if (d.init !== undefined) {
                    w.write(`let ${d.name}: any = ${emitExpr(d.init)};`);
                }
                else {
                    let defVal = "null";
                    if (d.type?.kind === "named") {
                        if (d.type.name === "bool") defVal = "false";
                        else if (d.type.name === "int" || d.type.name === "Kind" || d.type.name === "Flags" || d.type.name === "Precedence" || d.type.name === "Tristate" || d.type.name === "JSDocInfo") defVal = "0";
                        else if (d.type.name === "string") defVal = '""';
                    }
                    else if (d.type?.kind === "list") {
                        defVal = "[]";
                    }
                    w.write(`let ${d.name}: any = ${defVal};`);
                }
            }
            else if ("assign" in step) {
                const target = emitExpr(step.assign.target);
                const rhs = emitExpr(step.assign.expr);
                if (step.assign.op === "&^=") {
                    w.write(`${target} &= ~(${rhs});`);
                }
                else {
                    w.write(`${target} ${step.assign.op ?? "="} ${rhs};`);
                }
            }
            else if ("error" in step) {
                const args = step.error.args?.length ? `, ${step.error.args.map(a => emitExpr(a)).join(", ")}` : "";
                if (step.error.at === "pos") {
                    w.write(`${self}.parseErrorAtPosition(${self}.nodePos(), 0, Diagnostic.${step.error.diagnostic}${args});`);
                }
                else if (step.error.at === "range") {
                    w.write(`${self}.parseErrorAtRange(${emitExpr(step.error.range!)}, Diagnostic.${step.error.diagnostic}${args});`);
                }
                else if (step.error.at === "span") {
                    w.write(`${self}.parseErrorAtPosition(${emitExpr(step.error.start!)}, (${emitExpr(step.error.end!)}) - (${emitExpr(step.error.start!)}), Diagnostic.${step.error.diagnostic}${args});`);
                }
                else {
                    w.write(`${self}.parseErrorAtCurrentToken(Diagnostic.${step.error.diagnostic}${args});`);
                }
            }
            else if ("assert" in step) {
                // Debug assertions are no-ops in the TS runtime.
            }
            else if ("mark" in step) {
                w.write(`const ${step.mark} = ${self}.mark();`);
            }
            else if ("rewind" in step) {
                w.write(`${self}.rewind(${step.rewind});`);
            }
            else if ("panic" in step) {
                w.write(`throw new Error(${JSON.stringify(step.panic)});`);
            }
            else if ("saveContextFlags" in step) {
                const saveVar = `saveContextFlags_${bracketCounter++}`;
                w.write(`const ${saveVar} = ${self}.contextFlags;`);
                if (step.saveContextFlags.clear) {
                    w.write(`${self}.setContextFlags(${emitExpr(step.saveContextFlags.clear)}, false);`);
                }
                if (step.saveContextFlags.set) {
                    w.write(`${self}.setContextFlags(${emitExpr(step.saveContextFlags.set)}, true);`);
                }
                if (step.saveContextFlags.flags) {
                    for (const f of step.saveContextFlags.flags) {
                        const flagName = f.flag.replace(/^NodeFlags/, "");
                        w.write(`${self}.setContextFlags(NodeFlags.${flagName}, ${emitExpr(f.value)});`);
                    }
                }
                emitStepList(step.saveContextFlags.body);
                w.write(`${self}.contextFlags = ${saveVar};`);
            }
            else if ("saveAwaitIdentifier" in step) {
                const saveVar = `saveHasAwait_${bracketCounter++}`;
                w.write(`const ${saveVar} = ${self}.statementHasAwaitIdentifier;`);
                emitStepList(step.saveAwaitIdentifier);
                w.write(`${self}.statementHasAwaitIdentifier = ${saveVar};`);
            }
            else if ("call" in step) {
                const expr = emitExpr(step.call.expr);
                if (step.call.return) w.write(`return ${expr};`);
                else if (step.call.bind) emitBind(step.call.bind, step.call.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("construct" in step) {
                const c = step.construct;
                const args = c.args.map(a => emitExpr(a)).join(", ");
                let expr = `${self}.factory.New${c.node}(${args})`;
                if (c.finish !== false) {
                    expr = `${self}.finishNode(${expr}, ${c.posVar ? emitExpr(c.posVar) : "pos"})`;
                }
                if (c.jsdoc ?? prod.jsdoc) {
                    expr = `${self}.withJSDoc(${expr}, jsdoc)`;
                }
                if (c.checkJS) {
                    expr = `${self}.checkJSSyntax(${expr})`;
                }
                if (c.bind) {
                    emitBind(c.bind, c.declare, expr);
                }
                else {
                    w.write(`return ${expr};`);
                }
            }
            else if ("finish" in step) {
                const f = step.finish;
                const expr = `${self}.finishNode(${emitExpr(f.node)}, ${f.posVar ? emitExpr(f.posVar) : "pos"})`;
                if (f.return) w.write(`return ${expr};`);
                else if (f.bind) emitBind(f.bind, f.declare, expr);
                else w.write(`${expr};`);
            }
            else if ("return" in step) {
                w.write(step.return ? `return ${emitExpr(step.return)};` : "return;");
            }
        }
    }

    emitStepList(steps);
}

export function buildTsParserSource(spec: ParserSpec): string {
    const w = new CodeWriter();
    w.write("// Code generated from tools/scripts/tsc/parser/*.tsg by tools/scripts/tsc/generate-ts-parser.ts; DO NOT EDIT.");
    w.write("");
    w.write(`import {`);
    w.write(`    type ASTNode, type Diagnostic, type NodeList, type TextRange,`);
    w.write(`    Diagnostic as Diag, ModifierFlags, ModuleKind, NodeFlags, ParseFlags,`);
    w.write(`    ParserRuntime, Precedence, PropertyLikeParse, TokenFlags, Tristate,`);
    w.write(`    append, lastOrNil, len, makeList, newDiagnostic, some, textRange,`);
    w.write(`} from "./runtime.ts";`);
    w.write("const Diagnostic = Diag;");
    w.write("");

    // Load canonical factory-name -> SyntaxKind mappings from ast.json
    const astJson = JSON.parse(fs.readFileSync(new URL("./ast.json", import.meta.url), "utf8")) as {
        nodes: { definitions: Record<string, { kind?: string | string[]; members?: { name: string; type?: unknown; }[]; }>; };
    };
    const factoryToKind: Record<string, string> = {};
    const dynamicKindFactories = new Set<string>(["Modifier"]);
    for (const [defName, def] of Object.entries(astJson.nodes.definitions)) {
        const kindMember = def.members?.find(m => m.name === "Kind");
        if (kindMember) {
            dynamicKindFactories.add(defName);
            continue;
        }
        const canonical = Array.isArray(def.kind) ? def.kind[0] : def.kind;
        if (canonical && canonical !== defName) {
            factoryToKind[defName] = canonical;
        }
    }

    // Collect all SyntaxKind names referenced across tokens.tsg + AST node kinds
    const kindNames = new Set<string>([
        "Unknown",
        "EndOfFile",
        "Identifier",
        "PrivateIdentifier",
        "NumericLiteral",
        "BigIntLiteral",
        "StringLiteral",
        "RegularExpressionLiteral",
        "NoSubstitutionTemplateLiteral",
        "TemplateHead",
        "TemplateMiddle",
        "TemplateTail",
        "JsxText",
        "JsxTextAllWhiteSpaces",
    ]);
    for (const k of Object.keys(spec.tokens.punctuation)) kindNames.add(k);
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) kindNames.add(tok.kind);
    }
    // Scan spec JSON for any other token/node kind names
    const scanKinds = (obj: unknown): void => {
        if (!obj || typeof obj !== "object") return;
        if (Array.isArray(obj)) {
            for (const x of obj) scanKinds(x);
            return;
        }
        const r = obj as Record<string, unknown>;
        for (const key of ["token", "notToken", "tokenGt", "expect", "optional", "optionalToken", "open", "close", "is", "isNot", "equals"]) {
            if (typeof r[key] === "string") kindNames.add(r[key] as string);
        }
        if (typeof r.node === "string") {
            const mapped = factoryToKind[r.node] ?? r.node;
            if (!dynamicKindFactories.has(r.node)) kindNames.add(mapped);
        }
        for (const key of ["tokenIn", "tokenNotIn", "tokens"]) {
            if (Array.isArray(r[key])) {
                for (const t of r[key] as string[]) kindNames.add(t);
            }
        }
        for (const v of Object.values(r)) scanKinds(v);
    };
    scanKinds(spec.contexts);
    scanKinds(spec.predicates);
    scanKinds(spec.productions);
    scanKinds(spec.precedence);
    for (const canonical of Object.values(factoryToKind)) kindNames.add(canonical);

    const reservedWords = new Set<string>([
        "BreakKeyword",
        "CaseKeyword",
        "CatchKeyword",
        "ClassKeyword",
        "ConstKeyword",
        "ContinueKeyword",
        "DebuggerKeyword",
        "DefaultKeyword",
        "DeleteKeyword",
        "DoKeyword",
        "ElseKeyword",
        "EnumKeyword",
        "ExportKeyword",
        "ExtendsKeyword",
        "FalseKeyword",
        "FinallyKeyword",
        "ForKeyword",
        "FunctionKeyword",
        "IfKeyword",
        "ImportKeyword",
        "InKeyword",
        "InstanceOfKeyword",
        "NewKeyword",
        "NullKeyword",
        "ReturnKeyword",
        "SuperKeyword",
        "SwitchKeyword",
        "ThisKeyword",
        "ThrowKeyword",
        "TrueKeyword",
        "TryKeyword",
        "TypeOfKeyword",
        "VarKeyword",
        "VoidKeyword",
        "WhileKeyword",
        "WithKeyword",
    ]);
    const nonKeywords: string[] = [];
    const reservedList: string[] = [];
    const contextualKeywords: string[] = [];
    for (const k of kindNames) {
        if (k === "LastReservedWord") continue;
        if (reservedWords.has(k)) reservedList.push(k);
        else if (k.endsWith("Keyword")) contextualKeywords.push(k);
        else nonKeywords.push(k);
    }

    w.write("export const SyntaxKind = {");
    let kindId = 0;
    for (const k of nonKeywords) {
        w.write(`    ${k}: ${kindId++},`);
    }
    let lastReservedId = kindId;
    for (const k of reservedList) {
        lastReservedId = kindId;
        w.write(`    ${k}: ${kindId++},`);
    }
    w.write(`    LastReservedWord: ${lastReservedId},`);
    for (const k of contextualKeywords) {
        w.write(`    ${k}: ${kindId++},`);
    }
    w.write("} as const;");
    w.write("");

    w.write(`const binaryOperatorPrecedence: number[] = new Array(${kindId}).fill(Precedence.Invalid);`);
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            const tok = typeof op === "string" ? op : op.kind;
            w.write(`binaryOperatorPrecedence[SyntaxKind.${tok}] = Precedence.${level.name};`);
        }
    }
    const rightAssocOps = spec.precedence.levels
        .filter(level => level.assoc === "right")
        .flatMap(level => level.operators.map(op => `op === SyntaxKind.${typeof op === "string" ? op : op.kind}`));
    w.write("function shouldConsumeBinaryOperator(op: number, newPrecedence: number, currentPrecedence: number): boolean {");
    if (rightAssocOps.length > 0) {
        w.write(`    return (${rightAssocOps.join(" || ")}) ? newPrecedence >= currentPrecedence : newPrecedence > currentPrecedence;`);
    }
    else {
        w.write("    return newPrecedence > currentPrecedence;");
    }
    w.write("}");
    w.write("function isAsyncModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.AsyncKeyword; }");
    w.write("function isDeclareModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.DeclareKeyword; }");
    w.write("function isExportModifier(n: any): boolean { return n != null && n.Kind === SyntaxKind.ExportKeyword; }");
    w.write("const min = Math.min;");
    w.write("function nodeIsMissing(node: any): boolean {");
    w.write("    return !node || (node.Pos() === node.End() && node.Kind !== SyntaxKind.EndOfFile);");
    w.write("}");
    w.write("function typeHasArrowFunctionBlockingParseError(node: any): boolean {");
    w.write("    if (!node) return false;");
    w.write("    if (node.Kind === SyntaxKind.TypeReference) { return nodeIsMissing(node.args?.[0]); }");
    w.write("    if (node.Kind === SyntaxKind.FunctionType) { return Boolean(node.args?.[1]?.isMissing) || typeHasArrowFunctionBlockingParseError(node.args?.[2]); }");
    w.write("    if (node.Kind === SyntaxKind.ConstructorType) { return Boolean(node.args?.[2]?.isMissing) || typeHasArrowFunctionBlockingParseError(node.args?.[3]); }");
    w.write("    if (node.Kind === SyntaxKind.ParenthesizedType) { return typeHasArrowFunctionBlockingParseError(node.args?.[0]); }");
    w.write("    return false;");
    w.write("}");
    w.write("");
    w.write("const FACTORY_TO_KIND: Record<string, string> = {");
    for (const [fn, kind] of Object.entries(factoryToKind).sort((a, b) => a[0].localeCompare(b[0]))) {
        w.write(`    ${fn}: ${JSON.stringify(kind)},`);
    }
    w.write("};");
    w.write(`const DYNAMIC_KIND_FACTORIES = new Set<string>([${[...dynamicKindFactories].sort().map(x => JSON.stringify(x)).join(", ")}]);`);
    w.write("");

    w.write("const NAME_BY_KIND: Record<number, string> = {};");
    w.write("for (const [name, id] of Object.entries(SyntaxKind)) NAME_BY_KIND[id] = name;");
    w.write("const KIND_TO_TEXT: Record<number, string> = {");
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            w.write(`    [SyntaxKind.${tok.kind}]: ${JSON.stringify(tok.text)},`);
        }
    }
    for (const [k, text] of Object.entries(spec.tokens.punctuation)) {
        w.write(`    [SyntaxKind.${k}]: ${JSON.stringify(text)},`);
    }
    w.write("};");
    w.write("");

    // ParsingContext enum
    w.write("export const ParsingContext = {");
    let ctxId = 0;
    for (const name of Object.keys(spec.contexts)) {
        w.write(`    ${name}: ${ctxId++},`);
    }
    w.write("} as const;");
    w.write("");

    w.block("export class GeneratedParser extends ParserRuntime", () => {
        w.block("constructor()", () => {
            w.write("super();");
            w.write("this.kindByName = SyntaxKind as Record<string, number>;");
            w.write("this.nameByKind = NAME_BY_KIND;");
            w.write("this.factoryToKind = FACTORY_TO_KIND;");
            w.write("this.dynamicKindFactories = DYNAMIC_KIND_FACTORIES;");
        });
        w.write("");

        w.block("override tokenToString(kind: number): string", () => {
            w.write("return KIND_TO_TEXT[kind] ?? NAME_BY_KIND[kind] ?? String(kind);");
        });
        w.write("");

        w.block("override getBinaryOperatorPrecedence(kind: number): number", () => {
            w.write("return binaryOperatorPrecedence[kind] ?? Precedence.Invalid;");
        });
        w.write("");

        w.block("override isAssignmentOperator(kind: number): boolean", () => {
            w.block("switch (kind)", () => {
                for (const op of [
                    "EqualsToken",
                    "PlusEqualsToken",
                    "MinusEqualsToken",
                    "AsteriskAsteriskEqualsToken",
                    "AsteriskEqualsToken",
                    "SlashEqualsToken",
                    "PercentEqualsToken",
                    "LessThanLessThanEqualsToken",
                    "GreaterThanGreaterThanEqualsToken",
                    "GreaterThanGreaterThanGreaterThanEqualsToken",
                    "AmpersandEqualsToken",
                    "BarEqualsToken",
                    "CaretEqualsToken",
                    "BarBarEqualsToken",
                    "AmpersandAmpersandEqualsToken",
                    "QuestionQuestionEqualsToken",
                ]) {
                    w.write(`case SyntaxKind.${op}:`);
                }
                w.write("    return true;");
                w.write("default: return false;");
            });
        });
        w.write("");

        w.block("override isModifierKind(kind: number): boolean", () => {
            w.block("switch (kind)", () => {
                for (const mk of [
                    "AbstractKeyword",
                    "AccessorKeyword",
                    "AsyncKeyword",
                    "ConstKeyword",
                    "DeclareKeyword",
                    "DefaultKeyword",
                    "ExportKeyword",
                    "InKeyword",
                    "OutKeyword",
                    "OverrideKeyword",
                    "PrivateKeyword",
                    "ProtectedKeyword",
                    "PublicKeyword",
                    "ReadonlyKeyword",
                    "StaticKeyword",
                ]) {
                    w.write(`case SyntaxKind.${mk}:`);
                }
                w.write("    return true;");
                w.write("default: return false;");
            });
        });
        w.write("");

        // Generated scanner tables from tokens.tsg
        w.block("override lookupKeyword(word: string): number", () => {
            w.block("switch (word)", () => {
                for (const group of Object.values(spec.tokens.keywords)) {
                    for (const tok of group.tokens) {
                        w.write(`case ${JSON.stringify(tok.text)}: return SyntaxKind.${tok.kind};`);
                    }
                }
                w.write("default: return SyntaxKind.Identifier;");
            });
        });
        w.write("");

        w.block("override isKeyword(kind: number): boolean", () => {
            w.block("switch (kind)", () => {
                for (const group of Object.values(spec.tokens.keywords)) {
                    for (const tok of group.tokens) {
                        w.write(`case SyntaxKind.${tok.kind}:`);
                    }
                }
                w.write("    return true;");
                w.write("default: return false;");
            });
        });
        w.write("");

        interface PunctTrieNode {
            kind?: string;
            text?: string;
            children: Map<number, PunctTrieNode>;
        }
        const trieRoot: PunctTrieNode = { children: new Map() };
        for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
            if (kind === "LessThanSlashToken") continue;
            let cur = trieRoot;
            for (let i = 0; i < text.length; i++) {
                const code = text.charCodeAt(i);
                let next = cur.children.get(code);
                if (!next) {
                    next = { children: new Map() };
                    cur.children.set(code, next);
                }
                cur = next;
            }
            cur.kind = kind;
            cur.text = text;
        }
        const emitTrieChildren = (node: PunctTrieNode, depth: number): void => {
            if (node.children.size === 1) {
                const [[code, child]] = node.children.entries();
                const digitGuard = child.kind === "QuestionDotToken"
                    ? ` && !(this.pos + ${depth + 1} < n && text.charCodeAt(this.pos + ${depth + 1}) >= 48 && text.charCodeAt(this.pos + ${depth + 1}) <= 57)`
                    : "";
                w.block(`if (this.pos + ${depth} < n && text.charCodeAt(this.pos + ${depth}) === ${code}${digitGuard})`, () => {
                    emitTrieChildren(child, depth + 1);
                    if (child.kind) {
                        w.write(`this.pos += ${depth + 1}; this.tokenValue = ${JSON.stringify(child.text)}; return (this.token = SyntaxKind.${child.kind});`);
                    }
                });
            }
            else if (node.children.size > 1) {
                w.block(`if (this.pos + ${depth} < n)`, () => {
                    w.block(`switch (text.charCodeAt(this.pos + ${depth}))`, () => {
                        for (const [code, child] of node.children.entries()) {
                            w.write(`case ${code}: {`);
                            if (child.kind === "QuestionDotToken") {
                                w.block(`if (!(this.pos + ${depth + 1} < n && text.charCodeAt(this.pos + ${depth + 1}) >= 48 && text.charCodeAt(this.pos + ${depth + 1}) <= 57))`, () => {
                                    emitTrieChildren(child, depth + 1);
                                    w.write(`this.pos += ${depth + 1}; this.tokenValue = ${JSON.stringify(child.text)}; return (this.token = SyntaxKind.${child.kind});`);
                                });
                            }
                            else {
                                emitTrieChildren(child, depth + 1);
                                if (child.kind) {
                                    w.write(`this.pos += ${depth + 1}; this.tokenValue = ${JSON.stringify(child.text)}; return (this.token = SyntaxKind.${child.kind});`);
                                }
                            }
                            w.write("break; }");
                        }
                    });
                });
            }
        };
        const rescanPrefixCodes = new Set(
            spec.tokens.rescans.filter(r => r.prefix).map(r => r.prefix!.charCodeAt(0)),
        );
        w.block("override scanPunctuation(text: string, n: number, ch: number): number", () => {
            w.block("switch (ch)", () => {
                for (const [code, child] of trieRoot.children.entries()) {
                    w.write(`case ${code}: {`);
                    if (!rescanPrefixCodes.has(code)) {
                        emitTrieChildren(child, 1);
                    }
                    if (child.kind) {
                        w.write(`this.pos += 1; this.tokenValue = ${JSON.stringify(child.text)}; return (this.token = SyntaxKind.${child.kind});`);
                    }
                    w.write("break; }");
                }
            });
            w.write("this.pos++;");
            w.write("return (this.token = SyntaxKind.Unknown);");
        });
        w.write("");

        // Emit declarative rescan methods from tokens.tsg.
        for (const r of spec.tokens.rescans) {
            const tsName = r.name[0].toLowerCase() + r.name.slice(1);
            if (r.prefix) {
                const pNode = trieRoot.children.get(r.prefix.charCodeAt(0));
                if (!pNode) continue;
                w.block(`override ${tsName}(): number`, () => {
                    w.block(`if (this.token === SyntaxKind.${r.from})`, () => {
                        w.write("const text = this.sourceText;");
                        w.write("const n = text.length;");
                        w.write("this.pos = this.tokenStart;");
                        emitTrieChildren(pNode, r.prefix!.length);
                        w.write(`this.pos = this.tokenStart + ${r.prefix!.length};`);
                    });
                    w.write("return this.token;");
                });
                w.write("");
            }
            else if (r.to) {
                const adv = r.advance ?? 1;
                w.block(`override ${tsName}(): number`, () => {
                    w.block(`if (this.token === SyntaxKind.${r.from})`, () => {
                        w.write(`this.pos = this.tokenStart + ${adv};`);
                        w.write(`return (this.token = SyntaxKind.${r.to});`);
                    });
                    w.write("return this.token;");
                });
                w.write("");
            }
        }

        if (spec.tokens.jsxMode) {
            const jsx = spec.tokens.jsxMode;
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
            w.block("override reScanJsxToken(_allowMultilineJsxText = true): number", () => {
                w.write("this.pos = this.fullStartPos;");
                w.write("const text = this.sourceText;");
                w.write("const n = text.length;");
                w.write("this.tokenStart = this.pos;");
                w.write("if (this.pos >= n) return (this.token = SyntaxKind.EndOfFile);");
                w.write("const c = text.charCodeAt(this.pos);");
                for (const c0 of stopChars) {
                    const list = byFirst.get(c0)!.sort((a, b) => b.text.length - a.text.length);
                    w.block(`if (c === ${c0.charCodeAt(0)})`, () => {
                        for (const entry of list) {
                            if (entry.text.length > 1) {
                                const conds: string[] = [];
                                for (let j = 1; j < entry.text.length; j++) {
                                    conds.push(`text.charCodeAt(this.pos + ${j}) === ${entry.text.charCodeAt(j)}`);
                                }
                                w.block(`if (${conds.join(" && ")})`, () => {
                                    w.write(`this.pos += ${entry.text.length};`);
                                    w.write(`return (this.token = SyntaxKind.${entry.kind});`);
                                });
                            }
                            else {
                                w.write("this.pos++;");
                                w.write(`return (this.token = SyntaxKind.${entry.kind});`);
                            }
                        }
                    });
                }
                w.write("const start = this.pos;");
                const stopCond = stopChars.map(c => `text.charCodeAt(this.pos) !== ${c.charCodeAt(0)}`).join(" && ");
                w.block(`while (this.pos < n && ${stopCond})`, () => {
                    w.write("this.pos++;");
                });
                w.write("this.tokenValue = text.slice(start, this.pos);");
                w.write(`return (this.token = SyntaxKind.${jsx.text});`);
            });
            w.write("");
        }

        if (spec.tokens.escapes) {
            w.block("override decodeSingleEscape(ch: number): string | undefined", () => {
                w.block("switch (ch)", () => {
                    for (const [from, to] of Object.entries(spec.tokens.escapes!)) {
                        w.write(`case ${from.charCodeAt(0)}: return ${JSON.stringify(to)};`);
                    }
                });
                w.write("return undefined;");
            });
            w.write("");
        }

        if (spec.tokens.chars) {
            w.block("protected override isWhiteSpaceSingleLine(ch: number): boolean", () => {
                w.block("switch (ch)", () => {
                    for (const cp of spec.tokens.chars!.whitespaceSingleLine) {
                        w.write(`case 0x${cp.toString(16).toUpperCase().padStart(4, "0")}:`);
                    }
                    w.write("    return true;");
                });
                w.write("return false;");
            });
            w.write("");
            w.block("protected override isLineBreak(ch: number): boolean", () => {
                w.block("switch (ch)", () => {
                    for (const cp of spec.tokens.chars!.lineBreaks) {
                        w.write(`case 0x${cp.toString(16).toUpperCase().padStart(4, "0")}:`);
                    }
                    w.write("    return true;");
                });
                w.write("return false;");
            });
            w.write("");
        }

        // Context tables
        w.block("override isListElement(parsingContext: number, inErrorRecovery: boolean): boolean", () => {
            w.block("switch (parsingContext)", () => {
                for (const [name, ctx] of Object.entries(spec.contexts)) {
                    w.write(`case ParsingContext.${name}:`);
                    emitReturnCondition(w, ctx.element, spec);
                }
            });
            w.write("return false;");
        });
        w.write("");

        w.block("override isListTerminator(parsingContext: number): boolean", () => {
            w.write("if (this.token === SyntaxKind.EndOfFile) return true;");
            w.block("switch (parsingContext)", () => {
                for (const [name, ctx] of Object.entries(spec.contexts)) {
                    if (!ctx.terminator) continue;
                    w.write(`case ParsingContext.${name}:`);
                    emitReturnCondition(w, ctx.terminator, spec);
                }
            });
            w.write("return false;");
        });
        w.write("");

        w.block("override parsingContextErrors(context: number): void", () => {
            const { emitExpr, emitCondition } = makeExprEmitter(spec, true);
            w.block("switch (context)", () => {
                for (const [name, ctx] of Object.entries(spec.contexts)) {
                    w.write(`case ParsingContext.${name}: {`);
                    for (const rule of ctx.error.when ?? []) {
                        w.block(`if (${emitCondition(rule.cond)})`, () => {
                            const args = rule.args?.length ? `, ${rule.args.map(a => emitExpr(a)).join(", ")}` : "";
                            w.write(`this.parseErrorAtCurrentToken(Diagnostic.${rule.diagnostic}${args});`);
                            w.write("return;");
                        });
                    }
                    const defArgs = ctx.error.defaultArgs?.length ? `, ${ctx.error.defaultArgs.map(a => emitExpr(a)).join(", ")}` : "";
                    w.write(`this.parseErrorAtCurrentToken(Diagnostic.${ctx.error.default}${defArgs});`);
                    w.write("return; }");
                }
            });
        });
        w.write("");

        // Predicates
        for (const [name, pred] of Object.entries(spec.predicates)) {
            const params = pred.params?.map(p => `${p.name}: ${emitTsType(p.type)}`).join(", ") ?? "";
            const ret = pred.returnType ? emitTsType(pred.returnType) : "boolean";
            w.block(`${name}(${params}): ${ret}`, () => {
                if (pred.advance) w.write("this.nextToken();");
                if (pred.steps) {
                    emitSteps(w, pred.steps, spec, { returnType: pred.returnType ?? { kind: "named", name: "bool" }, steps: pred.steps });
                }
                else if (pred.body) {
                    emitReturnCondition(w, pred.body, spec);
                }
            });
            w.write("");
        }

        // Productions
        for (const [name, prod] of Object.entries(spec.productions)) {
            const params = prod.params?.map(p => `${p.name}: ${emitTsType(p.type)}`).join(", ") ?? "";
            const paramNames = new Set(prod.params?.map(p => p.name) ?? []);
            const ret = emitTsType(prod.returnType);
            w.block(`${deriveCamelMethodName(name)}(${params}): ${ret}`, () => {
                if (prod.returnType.kind === "tuple") {
                    for (const elem of prod.returnType.fields) {
                        if (elem.name && !paramNames.has(elem.name)) {
                            const init = elem.type.kind === "named" && elem.type.name === "bool" ? "false" : "null";
                            w.write(`let ${elem.name}: any = ${init};`);
                        }
                    }
                }
                if (prod.pos && !paramNames.has("pos")) w.write("let pos = this.nodePos();");
                if (prod.jsdoc && !paramNames.has("jsdoc")) w.write("let jsdoc = this.jsdocScannerInfo();");
                emitSteps(w, prod.steps, spec, prod);
            });
            w.write("");
        }
    });
    w.write("");

    w.block("export function parseSourceFile(sourceText: string, jsx = false): { statements: ASTNode[]; diagnostics: Diagnostic[]; }", () => {
        w.write("const parser = new GeneratedParser();");
        w.write("parser.init(sourceText, jsx);");
        w.write("const statements = parser.parseSourceFileStatements(p => p.parseStatement());");
        w.write("return { statements, diagnostics: parser.diagnostics };");
    });

    return w.toString();
}

export function buildApiScannerTablesSource(spec: ParserSpec): string {
    const w = new CodeWriter();
    w.write("// Code generated by tools/scripts/tsc/generate-ts-parser.ts; DO NOT EDIT.");
    w.write("");
    w.write(`import { RegularExpressionFlags } from "../../enums/regularExpressionFlags.js";`);
    w.write(`import { SyntaxKind } from "../../enums/syntaxKind.js";`);
    w.write(`import type { KeywordSyntaxKind } from "./ast.ts";`);
    w.write("");

    const allKeywords: { text: string; kind: string; }[] = [];
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const kw of group.tokens) {
            allKeywords.push(kw);
        }
    }

    w.write("export const textToKeywordObj: Record<string, KeywordSyntaxKind> = {");
    for (const kw of allKeywords) {
        const key = kw.text === "constructor" ? `["" + "constructor"]` : kw.text;
        w.write(`    ${key}: SyntaxKind.${kw.kind},`);
    }
    w.write("};");
    w.write("");
    w.write("export const textToKeyword: ReadonlyMap<string, KeywordSyntaxKind> = new Map(Object.entries(textToKeywordObj));");
    w.write("");

    w.write("export const textToToken: ReadonlyMap<string, SyntaxKind> = new Map(Object.entries({");
    w.write("    ...textToKeywordObj,");
    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        w.write(`    ${JSON.stringify(text)}: SyntaxKind.${kind},`);
    }
    w.write("} as Record<string, SyntaxKind>));");
    w.write("");

    w.write("const _tokenStrings: (string | undefined)[] = [];");
    w.write("textToToken.forEach((value, name) => {");
    w.write("    _tokenStrings[value] = name;");
    w.write("});");
    w.write("export const tokenStrings: readonly (string | undefined)[] = _tokenStrings;");
    w.write("");

    // Punctuation trie for operator characters. Excludes LessThanSlashToken (`</`, JSX-only)
    // and first-chars `#`, `` ` ``, `>` (private identifier, template literal, single-char `>`).
    interface TrieNode {
        kind?: string;
        children: Map<string, TrieNode>;
    }
    const root: TrieNode = { children: new Map() };
    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        let cur = root;
        for (const ch of text) {
            let next = cur.children.get(ch);
            if (!next) {
                next = { children: new Map() };
                cur.children.set(ch, next);
            }
            cur = next;
        }
        cur.kind = kind;
    }

    const excludedFirstChars = new Set([">", "#", "`"]);
    const emitPackedTrie = (node: TrieNode, depth: number, baseOffset: number, skipLessThanSlash = false): void => {
        const entries = [...node.children.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        for (const [ch, child] of entries) {
            if (skipLessThanSlash && depth === 1 && ch === "/" && child.kind === "LessThanSlashToken") continue;
            const code = ch.charCodeAt(0);
            const offset = depth - baseOffset;
            const lookup = offset === 0 ? "text.charCodeAt(pos)" : `text.charCodeAt(pos + ${offset})`;
            const extraGuard = child.kind === "QuestionDotToken"
                ? ` && !(text.charCodeAt(pos + ${offset + 1}) >= 48 && text.charCodeAt(pos + ${offset + 1}) <= 57)`
                : "";
            w.block(`if (${lookup} === ${code}${extraGuard})`, () => {
                emitPackedTrie(child, depth + 1, baseOffset, skipLessThanSlash);
            });
        }
        if (node.kind) {
            const adv = depth - baseOffset;
            w.write(`return (${adv} << 16) | SyntaxKind.${node.kind};`);
        }
    };

    w.block("export function scanPunctuationToken(text: string, pos: number, ch: number): number", () => {
        w.block("switch (ch)", () => {
            const firstEntries = [...root.children.entries()]
                .filter(([ch]) => !excludedFirstChars.has(ch))
                .sort((a, b) => a[0].localeCompare(b[0]));
            for (const [ch, child] of firstEntries) {
                w.write(`case ${ch.charCodeAt(0)}:`);
                w.block("", () => {
                    emitPackedTrie(child, 1, 0, ch === "<");
                });
            }
        });
        w.write("return 0;");
    });
    w.write("");

    if (spec.tokens.regexFlags) {
        w.write("export const charCodeToRegExpFlag: ReadonlyMap<number, RegularExpressionFlags> = new Map<number, RegularExpressionFlags>([");
        for (const [ch, flag] of Object.entries(spec.tokens.regexFlags)) {
            w.write(`    [${ch.charCodeAt(0)}, RegularExpressionFlags.${flag}],`);
        }
        w.write("]);");
        w.write("");
    }

    // GreaterThan prefix rescan from tokens.tsg `rescan` rules.
    const gtRule = spec.tokens.rescans.find(r => r.prefix === ">");
    if (gtRule) {
        const gtNode = root.children.get(">")!;
        w.block("export function reScanGreaterThanToken(text: string, pos: number): number", () => {
            const entries = [...gtNode.children.entries()].sort((a, b) => a[0].localeCompare(b[0]));
            for (const [ch, child] of entries) {
                w.block(`if (text.charCodeAt(pos) === ${ch.charCodeAt(0)})`, () => {
                    emitPackedTrie(child, 2, 1);
                });
            }
            w.write("return 0;");
        });
        w.write("");
    }

    if (spec.tokens.escapes) {
        w.block("export function lookupSingleCharEscape(ch: number): string | undefined", () => {
            w.block("switch (ch)", () => {
                for (const [from, to] of Object.entries(spec.tokens.escapes!)) {
                    w.write(`case ${from.charCodeAt(0)}: return ${JSON.stringify(to)};`);
                }
            });
            w.write("return undefined;");
        });
        w.write("");
    }

    if (spec.tokens.jsdocMode) {
        w.block("export function lookupJSDocSingleCharToken(ch: number): SyntaxKind | undefined", () => {
            w.block("switch (ch)", () => {
                for (const [kind, text] of Object.entries(spec.tokens.jsdocMode!.tokens)) {
                    w.write(`case ${text.charCodeAt(0)}: return SyntaxKind.${kind};`);
                }
            });
            w.write("return undefined;");
        });
        w.write("");
    }

    if (spec.tokens.jsxMode) {
        const byFirst = new Map<string, { text: string; kind: string; }[]>();
        for (const [kind, text] of Object.entries(spec.tokens.jsxMode.delimiters)) {
            const c0 = text[0];
            let list = byFirst.get(c0);
            if (!list) {
                list = [];
                byFirst.set(c0, list);
            }
            list.push({ text, kind });
        }
        w.block("export function scanJsxDelimiter(text: string, pos: number, ch: number): number", () => {
            for (const [c0, list] of [...byFirst.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
                const sorted = list.sort((a, b) => b.text.length - a.text.length);
                w.block(`if (ch === ${c0.charCodeAt(0)})`, () => {
                    for (const entry of sorted) {
                        if (entry.text.length > 1) {
                            const conds: string[] = [];
                            for (let j = 1; j < entry.text.length; j++) {
                                conds.push(`text.charCodeAt(pos + ${j}) === ${entry.text.charCodeAt(j)}`);
                            }
                            w.block(`if (${conds.join(" && ")})`, () => {
                                w.write(`return (${entry.text.length} << 16) | SyntaxKind.${entry.kind};`);
                            });
                        }
                        else {
                            w.write(`return (1 << 16) | SyntaxKind.${entry.kind};`);
                        }
                    }
                });
            }
            w.write("return 0;");
        });
        w.write("");
    }

    return w.toString();
}

export function generateApiScannerTables(spec: ParserSpec, repoRoot: string): string {
    const outPath = path.join(repoRoot, "packages/typescript/src/ast/scannerTables.generated.ts");
    const src = buildApiScannerTablesSource(spec);
    fs.writeFileSync(outPath, src);
    formatFilesSync([outPath]);
    return outPath;
}

export function generateTsParser(spec: ParserSpec, repoRoot: string): string {
    const outPath = path.join(repoRoot, "grammars/ts-parser/parser_generated.ts");
    const src = buildTsParserSource(spec);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, src);
    return outPath;
}

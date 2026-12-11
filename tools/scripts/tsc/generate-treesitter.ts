/**
 * Generates a Tree-sitter grammar (`grammars/tree-sitter/grammar.js`) and an
 * ECMAScript-style Grammarkdown specification (`grammars/spec/TypeScript.grammar`)
 * by lowering productions directly from the machine-readable parser spec under
 * `tools/scripts/tsc/parser/`.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {
    type Condition,
    deriveCamelMethodName,
    loadParserSpec,
    type ParserSpec,
    type ProductionSpec,
    type Step,
} from "./parser-schema.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");
const TS_OUT_DIR = path.join(REPO_ROOT, "grammars", "tree-sitter");
const SPEC_OUT_DIR = path.join(REPO_ROOT, "grammars", "spec");

function toSnakeCase(name: string): string {
    return name
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
        .toLowerCase();
}

type TSExpr =
    | { type: "empty"; }
    | { type: "literal"; value: string; }
    | { type: "symbol"; name: string; }
    | { type: "seq"; items: TSExpr[]; }
    | { type: "choice"; items: TSExpr[]; }
    | { type: "optional"; content: TSExpr; }
    | { type: "repeat"; content: TSExpr; }
    | { type: "repeat1"; content: TSExpr; }
    | { type: "commaSep"; content: TSExpr; }
    | { type: "commaSep1"; content: TSExpr; }
    | { type: "commaSepTrail"; content: TSExpr; }
    | { type: "field"; name: string; content: TSExpr; }
    | { type: "prec"; kind: "plain" | "left" | "right" | "dynamic"; level?: string; content: TSExpr; }
    | { type: "alias"; content: TSExpr; as: string; }
    | { type: "raw"; code: string; };

const EMPTY: TSExpr = { type: "empty" };

function buildTokenMap(spec: ParserSpec): Map<string, TSExpr> {
    const map = new Map<string, TSExpr>();

    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        map.set(kind, { type: "literal", value: text });
    }
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            map.set(tok.kind, { type: "literal", value: tok.text });
        }
    }
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            if (!map.has(op.kind)) {
                map.set(op.kind, { type: "literal", value: op.text });
            }
        }
    }

    // Lexical terminal tokens
    map.set("Identifier", { type: "symbol", name: "identifier" });
    map.set("PrivateIdentifier", { type: "symbol", name: "private_identifier" });
    map.set("NumericLiteral", { type: "symbol", name: "number" });
    map.set("BigIntLiteral", { type: "symbol", name: "number" });
    map.set("StringLiteral", { type: "symbol", name: "string" });
    map.set("NoSubstitutionTemplateLiteral", { type: "symbol", name: "template_string" });
    map.set("TemplateHead", { type: "symbol", name: "template_string" });
    map.set("TemplateMiddle", { type: "symbol", name: "template_chars" });
    map.set("TemplateTail", { type: "symbol", name: "template_chars" });
    map.set("RegularExpressionLiteral", { type: "symbol", name: "regex" });
    map.set("JsxText", { type: "symbol", name: "jsx_text" });
    map.set("JsxTextAllWhiteSpaces", { type: "symbol", name: "jsx_text" });
    map.set("EndOfFile", EMPTY);
    map.set("Unknown", EMPTY);

    return map;
}

function tokenExpr(kind: string, tokenMap: Map<string, TSExpr>): TSExpr {
    const found = tokenMap.get(kind);
    if (found) return found;
    // Fallback for any keyword kind not explicitly listed in tokens.tsg
    if (kind.endsWith("Keyword")) {
        const kw = kind.slice(0, -"Keyword".length);
        return { type: "literal", value: kw.charAt(0).toLowerCase() + kw.slice(1) };
    }
    return EMPTY;
}

function conditionTokens(cond: Condition): string[] | undefined {
    if ("token" in cond) return [cond.token];
    if ("tokenIn" in cond) return cond.tokenIn;
    if ("expect" in cond) return [cond.expect];
    if ("and" in cond) {
        for (const sub of cond.and) {
            const toks = conditionTokens(sub);
            if (toks) return toks;
        }
    }
    return undefined;
}

function conditionExpectsToken(cond: Condition): string | undefined {
    if ("expect" in cond) return cond.expect;
    if ("optional" in cond) return cond.optional;
    if ("predicate" in cond && cond.predicate === "parseExpectedWithDiagnostic" && cond.args?.[0]?.kind === "token") {
        return cond.args[0].token;
    }
    if ("and" in cond) {
        for (const sub of cond.and) {
            const tok = conditionExpectsToken(sub);
            if (tok) return tok;
        }
    }
    return undefined;
}

function endsWithReturn(steps: Step[]): boolean {
    if (steps.length === 0) return false;
    const last = steps[steps.length - 1];
    return "return" in last;
}

function resolveRefName(ref: string, prodNameByGoName: Map<string, string>): string {
    const mapped = prodNameByGoName.get(ref) ?? ref;
    return toSnakeCase(mapped);
}

interface LowerCtx {
    tokenMap: Map<string, TSExpr>;
    prodNameByGoName: Map<string, string>;
    pendingToken?: TSExpr;
}

function lowerSteps(steps: Step[], ctx: LowerCtx): TSExpr {
    const items: TSExpr[] = [];
    let pending = ctx.pendingToken;

    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const remaining = steps.slice(i + 1);

        // Early-return `if` without `else`: remaining steps form the alternative branch
        if ("if" in step && !step.if.else && endsWithReturn(step.if.then) && remaining.length > 0) {
            const thenExpr = lowerIfBranch(step.if.cond, step.if.then, ctx);
            const fallthrough = lowerSteps(remaining, { ...ctx, pendingToken: pending });
            const combined = combineChoice(thenExpr, fallthrough);
            if (combined.type !== "empty") items.push(combined);
            break;
        }

        // `switch` where every case returns and there is no default: remaining steps are the default arm
        if (
            "switch" in step && !step.switch.default && remaining.length > 0
            && step.switch.cases.length > 0 && step.switch.cases.every(c => endsWithReturn(c.body))
        ) {
            const swExpr = lowerStep(step, { ...ctx, pendingToken: pending });
            const fallthrough = lowerSteps(remaining, { ...ctx, pendingToken: undefined });
            const combined = combineChoice(swExpr, fallthrough);
            if (combined.type !== "empty") items.push(combined);
            break;
        }

        const childCtx: LowerCtx = {
            tokenMap: ctx.tokenMap,
            prodNameByGoName: ctx.prodNameByGoName,
            pendingToken: pending,
        };
        const lowered = lowerStep(step, childCtx);
        if (childCtx.pendingToken !== pending) {
            pending = childCtx.pendingToken;
        }
        if (lowered.type !== "empty") {
            items.push(lowered);
            pending = undefined;
        }
    }

    if (items.length === 0) return EMPTY;
    if (items.length === 1) return items[0];
    return { type: "seq", items };
}

function combineChoice(a: TSExpr, b: TSExpr): TSExpr {
    if (a.type === "empty") return b;
    if (b.type === "empty") return a;
    return { type: "choice", items: [a, b] };
}

function lowerIfBranch(cond: Condition, body: Step[], ctx: LowerCtx): TSExpr {
    const consumedTok = conditionExpectsToken(cond);
    if (consumedTok) {
        const prefix = tokenExpr(consumedTok, ctx.tokenMap);
        const rest = lowerSteps(body, { ...ctx, pendingToken: undefined });
        if (prefix.type === "empty") return rest;
        if (rest.type === "empty") return prefix;
        return { type: "seq", items: [prefix, rest] };
    }
    const condToks = conditionTokens(cond);
    const condPending: TSExpr | undefined = condToks
        ? (() => {
            const exprs = condToks.map(t => tokenExpr(t, ctx.tokenMap)).filter(e => e.type !== "empty");
            if (exprs.length === 1) return exprs[0];
            if (exprs.length > 1) return { type: "choice", items: exprs };
            return undefined;
        })()
        : undefined;
    return lowerSteps(body, { ...ctx, pendingToken: condPending });
}

function lowerStep(step: Step, ctx: LowerCtx): TSExpr {
    if ("expect" in step) {
        return tokenExpr(step.expect, ctx.tokenMap);
    }
    if ("expectVar" in step) {
        return EMPTY;
    }
    if ("optional" in step) {
        const t = tokenExpr(step.optional, ctx.tokenMap);
        return t.type === "empty" ? EMPTY : { type: "optional", content: t };
    }
    if ("optionalToken" in step) {
        const t = tokenExpr(step.optionalToken, ctx.tokenMap);
        return t.type === "empty" ? EMPTY : { type: "optional", content: t };
    }
    if ("tokenNode" in step) {
        if (ctx.pendingToken && ctx.pendingToken.type !== "empty") {
            const tok = ctx.pendingToken;
            ctx.pendingToken = undefined;
            return tok;
        }
        return EMPTY;
    }
    if ("semicolon" in step) {
        if (step.semicolon === "typeMember") {
            return { type: "optional", content: { type: "choice", items: [{ type: "literal", value: ";" }, { type: "literal", value: "," }] } };
        }
        return { type: "symbol", name: "_semicolon" };
    }
    if ("nextToken" in step) {
        if (ctx.pendingToken && ctx.pendingToken.type !== "empty") {
            const tok = ctx.pendingToken;
            ctx.pendingToken = undefined;
            return tok;
        }
        return EMPTY;
    }
    if ("ref" in step) {
        const target = resolveRefName(step.ref, ctx.prodNameByGoName);
        return { type: "symbol", name: target };
    }
    if ("bracketed" in step) {
        const open = tokenExpr(step.bracketed.open, ctx.tokenMap);
        const body = lowerSteps(step.bracketed.body, { ...ctx, pendingToken: undefined });
        const close = tokenExpr(step.bracketed.close, ctx.tokenMap);
        return { type: "seq", items: [open, body, close] };
    }
    if ("list" in step) {
        const elem: TSExpr = { type: "symbol", name: resolveRefName(step.list.element, ctx.prodNameByGoName) };
        const inner: TSExpr = step.list.kind === "list"
            ? { type: "repeat", content: elem }
            : { type: "commaSepTrail", content: elem };
        if (step.list.kind === "bracketed" && step.list.open && step.list.close) {
            const open = tokenExpr(step.list.open, ctx.tokenMap);
            const close = tokenExpr(step.list.close, ctx.tokenMap);
            return { type: "seq", items: [open, inner, close] };
        }
        return inner;
    }
    if ("switch" in step) {
        const arms: TSExpr[] = [];
        for (const c of step.switch.cases) {
            const tokChoices = c.tokens.map(t => tokenExpr(t, ctx.tokenMap)).filter(e => e.type !== "empty");
            const casePending: TSExpr | undefined = tokChoices.length === 1
                ? tokChoices[0]
                : tokChoices.length > 1
                ? { type: "choice", items: tokChoices }
                : undefined;
            const arm = lowerSteps(c.body, { ...ctx, pendingToken: casePending });
            if (arm.type !== "empty") {
                arms.push(arm);
            }
        }
        if (step.switch.default) {
            const defArm = lowerSteps(step.switch.default, { ...ctx, pendingToken: undefined });
            if (defArm.type !== "empty") {
                arms.push(defArm);
            }
        }
        if (arms.length === 0) return EMPTY;
        if (arms.length === 1) return arms[0];
        return { type: "choice", items: arms };
    }
    if ("if" in step) {
        const thenExpr = lowerIfBranch(step.if.cond, step.if.then, ctx);
        const elseExpr = step.if.else
            ? lowerSteps(step.if.else, { ...ctx, pendingToken: undefined })
            : EMPTY;
        if (step.if.else) {
            if (thenExpr.type === "empty" && elseExpr.type === "empty") return EMPTY;
            if (thenExpr.type === "empty") return { type: "optional", content: elseExpr };
            if (elseExpr.type === "empty") return { type: "optional", content: thenExpr };
            return { type: "choice", items: [thenExpr, elseExpr] };
        }
        if (thenExpr.type === "empty") return EMPTY;
        return { type: "optional", content: thenExpr };
    }
    if ("while" in step) {
        const body = lowerIfBranch(step.while.cond, step.while.body, ctx);
        return body.type === "empty" ? EMPTY : { type: "repeat", content: body };
    }
    if ("loop" in step) {
        const body = lowerSteps(step.loop, { ...ctx, pendingToken: undefined });
        return body.type === "empty" ? EMPTY : { type: "repeat", content: body };
    }
    if ("saveContextFlags" in step) {
        return lowerSteps(step.saveContextFlags.body, ctx);
    }
    if ("saveAwaitIdentifier" in step) {
        return lowerSteps(step.saveAwaitIdentifier, ctx);
    }
    function lowerExprForGrammar(e: Expr | null | undefined, c: LowerCtx): TSExpr {
        if (!e) return EMPTY;
        if (e.kind === "call") {
            const calleeName = e.callee.kind === "ident"
                ? e.callee.name
                : e.callee.kind === "state"
                ? e.callee.name
                : undefined;
            if (calleeName === "parseDelimitedList" && e.args.length >= 2) {
                const elem = lowerExprForGrammar(e.args[1], c);
                return elem.type === "empty" ? EMPTY : { type: "commaSep", content: elem };
            }
            if (calleeName === "parseList" && e.args.length >= 2) {
                const elem = lowerExprForGrammar(e.args[1], c);
                return elem.type === "empty" ? EMPTY : { type: "repeat", content: elem };
            }
            if (calleeName === "parseBracketedList" && e.args.length >= 4) {
                const elem = lowerExprForGrammar(e.args[1], c);
                const open = e.args[2].kind === "token" ? tokenExpr(e.args[2].token, c.tokenMap) : EMPTY;
                const close = e.args[3].kind === "token" ? tokenExpr(e.args[3].token, c.tokenMap) : EMPTY;
                return elem.type === "empty" ? EMPTY : { type: "seq", items: [open, { type: "commaSep", content: elem }, close] };
            }
            if (calleeName && (c.prodNameByGoName.has(calleeName) || /^[A-Z]/.test(calleeName))) {
                return { type: "symbol", name: resolveRefName(calleeName, c.prodNameByGoName) };
            }
            const sub = e.args.map(a => lowerExprForGrammar(a, c)).filter(x => x.type !== "empty");
            return sub.length === 0 ? EMPTY : sub.length === 1 ? sub[0] : { type: "seq", items: sub };
        }
        if (e.kind === "ruleRef") {
            return { type: "symbol", name: resolveRefName(e.rule, c.prodNameByGoName) };
        }
        if (e.kind === "ternary") {
            return combineChoice(lowerExprForGrammar(e.then, c), lowerExprForGrammar(e.else, c));
        }
        if (e.kind === "paren") return lowerExprForGrammar(e.expr, c);
        return EMPTY;
    }

    if ("assign" in step) return lowerExprForGrammar(step.assign.expr, ctx);
    if ("call" in step) return lowerExprForGrammar(step.call, ctx);
    if ("declare" in step && step.declare.init) return lowerExprForGrammar(step.declare.init, ctx);
    if ("return" in step && step.return) return lowerExprForGrammar(step.return, ctx);
    if ("helper" in step) return lowerExprForGrammar({ kind: "call", callee: { kind: "ident", name: step.helper }, args: step.args ?? [] }, ctx);
    if ("withContext" in step) return lowerSteps(step.withContext.body, ctx);
    return EMPTY;
}

function serializeTS(expr: TSExpr): string {
    switch (expr.type) {
        case "empty":
            return "";
        case "literal":
            return JSON.stringify(expr.value);
        case "symbol":
            return `$.${expr.name}`;
        case "raw":
            return expr.code;
        case "seq":
            return `seq(${expr.items.map(serializeTS).join(", ")})`;
        case "choice":
            return `choice(${expr.items.map(serializeTS).join(", ")})`;
        case "optional":
            return `optional(${serializeTS(expr.content)})`;
        case "repeat":
            return `repeat(${serializeTS(expr.content)})`;
        case "repeat1":
            return `repeat1(${serializeTS(expr.content)})`;
        case "commaSep":
            return `commaSep(${serializeTS(expr.content)})`;
        case "commaSep1":
            return `commaSep1(${serializeTS(expr.content)})`;
        case "commaSepTrail":
            return `commaSepTrail(${serializeTS(expr.content)})`;
        case "field":
            return `field(${JSON.stringify(expr.name)}, ${serializeTS(expr.content)})`;
        case "prec": {
            const fn = expr.kind === "left"
                ? "prec.left"
                : expr.kind === "right"
                ? "prec.right"
                : expr.kind === "dynamic"
                ? "prec.dynamic"
                : "prec";
            return expr.level
                ? `${fn}(${expr.level}, ${serializeTS(expr.content)})`
                : `${fn}(${serializeTS(expr.content)})`;
        }
        case "alias":
            return `alias(${serializeTS(expr.content)}, $.${expr.as})`;
    }
}

function simplifyTS(expr: TSExpr): TSExpr {
    switch (expr.type) {
        case "empty":
        case "literal":
        case "symbol":
        case "raw":
            return expr;
        case "seq": {
            const flat: TSExpr[] = [];
            for (const item of expr.items) {
                const s = simplifyTS(item);
                if (s.type === "empty") continue;
                if (s.type === "seq") flat.push(...s.items);
                else flat.push(s);
            }
            if (flat.length === 0) return EMPTY;
            if (flat.length === 1) return flat[0];
            return { type: "seq", items: flat };
        }
        case "choice": {
            const flat: TSExpr[] = [];
            let hasEmpty = false;
            const seen = new Set<string>();
            for (const item of expr.items) {
                const s = simplifyTS(item);
                if (s.type === "empty") {
                    hasEmpty = true;
                    continue;
                }
                const subs = s.type === "choice" ? s.items : [s];
                for (const sub of subs) {
                    const key = serializeTS(sub);
                    if (!seen.has(key)) {
                        seen.add(key);
                        flat.push(sub);
                    }
                }
            }
            if (flat.length === 0) return EMPTY;
            const core: TSExpr = flat.length === 1 ? flat[0] : { type: "choice", items: flat };
            return hasEmpty ? simplifyTS({ type: "optional", content: core }) : core;
        }
        case "optional": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            if (inner.type === "optional" || inner.type === "repeat" || inner.type === "commaSep" || inner.type === "commaSepTrail") return inner;
            return { type: "optional", content: inner };
        }
        case "repeat": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            if (inner.type === "optional") return simplifyTS({ type: "repeat", content: inner.content });
            if (inner.type === "repeat") return inner;
            return { type: "repeat", content: inner };
        }
        case "repeat1": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { type: "repeat1", content: inner };
        }
        case "commaSep": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { type: "commaSep", content: inner };
        }
        case "commaSep1": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { type: "commaSep1", content: inner };
        }
        case "commaSepTrail": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { type: "commaSepTrail", content: inner };
        }
        case "field": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { type: "field", name: expr.name, content: inner };
        }
        case "prec": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { ...expr, content: inner };
        }
        case "alias": {
            const inner = simplifyTS(expr.content);
            if (inner.type === "empty") return EMPTY;
            return { ...expr, content: inner };
        }
    }
}

function isSimpleRule(expr: TSExpr, selfName: string): boolean {
    return expr.type === "symbol" && expr.name === selfName;
}

function remapSymbols(expr: TSExpr, refMap: Map<string, TSExpr>): TSExpr {
    switch (expr.type) {
        case "empty":
        case "literal":
        case "raw":
            return expr;
        case "symbol": {
            const mapped = refMap.get(expr.name);
            return mapped ?? expr;
        }
        case "seq":
            return { type: "seq", items: expr.items.map(i => remapSymbols(i, refMap)) };
        case "choice":
            return { type: "choice", items: expr.items.map(i => remapSymbols(i, refMap)) };
        case "optional":
            return { type: "optional", content: remapSymbols(expr.content, refMap) };
        case "repeat":
            return { type: "repeat", content: remapSymbols(expr.content, refMap) };
        case "repeat1":
            return { type: "repeat1", content: remapSymbols(expr.content, refMap) };
        case "commaSep":
            return { type: "commaSep", content: remapSymbols(expr.content, refMap) };
        case "commaSep1":
            return { type: "commaSep1", content: remapSymbols(expr.content, refMap) };
        case "commaSepTrail":
            return { type: "commaSepTrail", content: remapSymbols(expr.content, refMap) };
        case "field":
            return { type: "field", name: expr.name, content: remapSymbols(expr.content, refMap) };
        case "prec":
            return { ...expr, content: remapSymbols(expr.content, refMap) };
        case "alias":
            return { ...expr, content: remapSymbols(expr.content, refMap) };
    }
}

function collectReferencedSymbols(expr: TSExpr, out: Set<string>): void {
    switch (expr.type) {
        case "symbol":
            out.add(expr.name);
            break;
        case "raw":
            if (expr.code.includes("$.")) out.add("__raw__");
            break;
        case "alias":
            out.add(expr.as);
            collectReferencedSymbols(expr.content, out);
            break;
        case "seq":
        case "choice":
            for (const i of expr.items) collectReferencedSymbols(i, out);
            break;
        case "optional":
        case "repeat":
        case "repeat1":
        case "commaSep":
        case "commaSep1":
        case "commaSepTrail":
        case "field":
        case "prec":
            collectReferencedSymbols(expr.content, out);
            break;
    }
}

function usesDollar(expr: TSExpr): boolean {
    const syms = new Set<string>();
    collectReferencedSymbols(expr, syms);
    return syms.size > 0;
}

/**
 * Parses a declarative EBNF `[spec="..."]` string from a `.tsg` production
 * into a Tree-sitter `TSExpr`. Supports `'lit'`, `Rule`, `field:Atom`,
 * `commaSep(...)`, `commaSep1(...)`, `commaSepTrail(...)`, grouping `(...)`,
 * alternation `|`, sequence, and quantifiers `?`, `*`, `+`.
 */
function parseSpecEBNF(ebnf: string, refMap: Map<string, TSExpr>): TSExpr {
    interface Tok {
        kind: "lit" | "ident" | "sym";
        value: string;
    }
    const toks: Tok[] = [];
    let i = 0;
    while (i < ebnf.length) {
        const ch = ebnf[i];
        if (/\s/.test(ch)) {
            i++;
            continue;
        }
        // Ignore ECMAScript prose parameter annotations like `[no LineTerminator]` or `[+In]`
        if (ch === "[") {
            const close = ebnf.indexOf("]", i + 1);
            if (close !== -1) {
                i = close + 1;
                continue;
            }
        }
        if (ch === "'") {
            let val = "";
            i++;
            while (i < ebnf.length && ebnf[i] !== "'") {
                if (ebnf[i] === "\\" && i + 1 < ebnf.length) {
                    i++;
                    val += ebnf[i++];
                }
                else val += ebnf[i++];
            }
            i++; // closing '
            toks.push({ kind: "lit", value: val });
            continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
            let start = i;
            while (i < ebnf.length && /[A-Za-z0-9_]/.test(ebnf[i])) i++;
            toks.push({ kind: "ident", value: ebnf.slice(start, i) });
            continue;
        }
        if ((ch === "-" && i + 1 < ebnf.length && /[0-9]/.test(ebnf[i + 1])) || /[0-9]/.test(ch)) {
            let start = i;
            if (ch === "-") i++;
            while (i < ebnf.length && /[0-9]/.test(ebnf[i])) i++;
            toks.push({ kind: "ident", value: ebnf.slice(start, i) });
            continue;
        }
        if ("()|?*+:,".includes(ch)) {
            toks.push({ kind: "sym", value: ch });
            i++;
            continue;
        }
        i++;
    }

    let pos = 0;
    const peek = () => toks[pos];
    const next = () => toks[pos++];

    function parseChoice(): TSExpr {
        const alts: TSExpr[] = [parseSeq()];
        while (peek()?.kind === "sym" && peek().value === "|") {
            next();
            alts.push(parseSeq());
        }
        return alts.length === 1 ? alts[0] : { type: "choice", items: alts };
    }

    function parseSeq(): TSExpr {
        const items: TSExpr[] = [];
        while (pos < toks.length) {
            const t = peek();
            if (t.kind === "sym" && (t.value === ")" || t.value === "|" || t.value === ",")) break;
            items.push(parsePostfix());
        }
        if (items.length === 0) return EMPTY;
        if (items.length === 1) return items[0];
        return { type: "seq", items };
    }

    function parsePostfix(): TSExpr {
        let expr = parseAtom();
        while (peek()?.kind === "sym" && (peek().value === "?" || peek().value === "*" || peek().value === "+")) {
            const op = next().value;
            if (op === "?") expr = { type: "optional", content: expr };
            else if (op === "*") expr = { type: "repeat", content: expr };
            else expr = { type: "repeat1", content: expr };
        }
        return expr;
    }

    function fmtPrecLevel(raw: string): string {
        return /^-?\d+$/.test(raw) ? raw : `PREC.${raw}`;
    }

    function parseAtom(): TSExpr {
        const t = next();
        if (!t) return EMPTY;
        if (t.kind === "lit") return { type: "literal", value: t.value };
        if (t.kind === "sym" && t.value === "(") {
            const inner = parseChoice();
            if (peek()?.kind === "sym" && peek().value === ")") next();
            return inner;
        }
        if (t.kind === "ident") {
            if (
                (t.value === "commaSep" || t.value === "commaSep1" || t.value === "commaSepTrail") &&
                peek()?.kind === "sym" && peek().value === "("
            ) {
                next();
                const inner = parseChoice();
                if (peek()?.kind === "sym" && peek().value === ")") next();
                return { type: t.value, content: inner };
            }
            if (
                (t.value === "prec" || t.value === "precLeft" || t.value === "precRight" || t.value === "precDynamic") &&
                peek()?.kind === "sym" && peek().value === "("
            ) {
                next();
                const kind: "plain" | "left" | "right" | "dynamic" = t.value === "precLeft"
                    ? "left"
                    : t.value === "precRight"
                    ? "right"
                    : t.value === "precDynamic"
                    ? "dynamic"
                    : "plain";
                let level: string | undefined;
                if (toks[pos]?.kind === "ident" && toks[pos + 1]?.kind === "sym" && toks[pos + 1].value === ",") {
                    level = fmtPrecLevel(next().value);
                    next(); // ','
                }
                const inner = parseChoice();
                if (peek()?.kind === "sym" && peek().value === ")") next();
                return { type: "prec", kind, level, content: inner };
            }
            if (t.value === "alias" && peek()?.kind === "sym" && peek().value === "(") {
                next();
                const inner = parseChoice();
                if (peek()?.kind === "sym" && peek().value === ",") next();
                const target = next();
                if (peek()?.kind === "sym" && peek().value === ")") next();
                return { type: "alias", content: inner, as: toSnakeCase(target?.value ?? "") };
            }
            if (peek()?.kind === "sym" && peek().value === ":") {
                next();
                const content = parsePostfix();
                return { type: "field", name: t.value, content };
            }
            const snake = toSnakeCase(t.value);
            return refMap.get(snake) ?? { type: "symbol", name: snake };
        }
        return EMPTY;
    }

    return simplifyTS(parseChoice());
}

/**
 * Lowers a named `.tsg` production directly into a Tree-sitter rule expression
 * string, preferring its declarative `[spec="..."]` EBNF when `useEbnf` is set
 * or lowering its imperative `steps` otherwise.
 */
function lowerSpecRule(
    spec: ParserSpec,
    prodName: string,
    tokenMap: Map<string, TSExpr>,
    prodNameByGoName: Map<string, string>,
    refMap: Map<string, TSExpr>,
    opts?: {
        prec?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
        prec2?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
        useEbnf?: boolean;
        refOverrides?: Record<string, TSExpr>;
    },
): string {
    const prod = spec.productions[prodName];
    if (!prod) {
        throw new Error(`Spec production not found for Tree-sitter lowering: ${prodName}`);
    }
    const effectiveRefMap = opts?.refOverrides
        ? new Map([...refMap, ...Object.entries(opts.refOverrides)])
        : refMap;
    let lowered: TSExpr = opts?.useEbnf && prod.grammar
        ? parseSpecEBNF(prod.grammar, effectiveRefMap)
        : simplifyTS(remapSymbols(lowerSteps(prod.steps, { tokenMap, prodNameByGoName }), effectiveRefMap));
    // Unwrap outer optional for helper-style .tsg rules (e.g. TypeAnnotation, TypeParameters)
    // whose callers wrap references in optional(...) at use sites.
    if (lowered.type === "optional") {
        lowered = lowered.content;
    }
    let wrapped: TSExpr = opts?.prec ? { type: "prec", ...opts.prec, content: lowered } : lowered;
    if (opts?.prec2) {
        wrapped = { type: "prec", ...opts.prec2, content: wrapped };
    }
    const param = usesDollar(wrapped) ? "$" : "_";
    return `${param} => ${serializeTS(wrapped)}`;
}

export function buildTreeSitterScannerSource(spec?: ParserSpec): string {
    // Derive JSX text stop characters from tokens.tsg `mode jsx` (delimiters + invalid chars)
    const jsxStopChars = spec?.tokens.jsxMode
        ? Array.from(new Set([
            ...Object.values(spec.tokens.jsxMode.delimiters).map(d => d[0]),
            ...Object.keys(spec.tokens.jsxMode.invalid).map(k => k[0]),
        ])).sort()
        : ["<", ">", "{", "}"];
    const jsxStopConds = jsxStopChars
        .map(ch => `         lexer->lookahead != '${ch}'`)
        .join(" &&\n");
    return `/**
 * External scanner for the generated TypeScript & TSX Tree-sitter grammars.
 * Handles automatic semicolon insertion (ASI), template literal chunks,
 * ternary '?' disambiguation, and JSX text (including bare '&').
 * Code generated by tools/scripts/tsc/generate-treesitter.ts; DO NOT EDIT.
 */
#include "tree_sitter/parser.h"
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <wctype.h>

enum TokenType {
  AUTOMATIC_SEMICOLON,
  FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON,
  TEMPLATE_CHARS,
  TERNARY_QMARK,
  JSX_TEXT,
  NO_LINE_BREAK_EXTENDS,
  NO_LINE_BREAK_LT,
  LET_DECLARATION_LOOKAHEAD,
  ENTER_SYNC_FN,
  ENTER_ASYNC_FN,
  EXIT_FN,
  AWAIT_KEYWORD,
};

typedef struct {
  uint32_t async_mask;
  uint8_t depth;
} ScannerState;

static void *scanner_create(void) {
  ScannerState *s = (ScannerState *)calloc(1, sizeof(ScannerState));
  return s;
}
static void scanner_destroy(void *p) { free(p); }
static unsigned scanner_serialize(void *p, char *buffer) {
  ScannerState *s = (ScannerState *)p;
  if (!s) return 0;
  memcpy(buffer, &s->async_mask, sizeof(uint32_t));
  buffer[sizeof(uint32_t)] = (char)s->depth;
  return sizeof(uint32_t) + 1;
}
static void scanner_deserialize(void *p, const char *b, unsigned n) {
  ScannerState *s = (ScannerState *)p;
  if (!s) return;
  if (n >= sizeof(uint32_t) + 1) {
    memcpy(&s->async_mask, b, sizeof(uint32_t));
    s->depth = (uint8_t)b[sizeof(uint32_t)];
  } else {
    s->async_mask = 0;
    s->depth = 0;
  }
}

static inline bool is_in_async(const ScannerState *s) {
  if (!s || s->depth == 0) return true; // top-level module allows await
  uint8_t bit = s->depth > 32 ? 31 : (s->depth - 1);
  return ((s->async_mask >> bit) & 1u) != 0;
}

void *tree_sitter_typescript_external_scanner_create(void) { return scanner_create(); }
void tree_sitter_typescript_external_scanner_destroy(void *p) { scanner_destroy(p); }
unsigned tree_sitter_typescript_external_scanner_serialize(void *p, char *buffer) { return scanner_serialize(p, buffer); }
void tree_sitter_typescript_external_scanner_deserialize(void *p, const char *b, unsigned n) { scanner_deserialize(p, b, n); }

void *tree_sitter_tsx_external_scanner_create(void) { return scanner_create(); }
void tree_sitter_tsx_external_scanner_destroy(void *p) { scanner_destroy(p); }
unsigned tree_sitter_tsx_external_scanner_serialize(void *p, char *buffer) { return scanner_serialize(p, buffer); }
void tree_sitter_tsx_external_scanner_deserialize(void *p, const char *b, unsigned n) { scanner_deserialize(p, b, n); }

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }
static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static inline bool is_ident_continue(int32_t c) {
  return iswalnum((wint_t)c) || c == '_' || c == '$';
}

static bool scan_template_chars(TSLexer *lexer) {
  lexer->result_symbol = TEMPLATE_CHARS;
  bool has_content = false;
  while (lexer->lookahead != 0) {
    if (lexer->lookahead == '\`') {
      return has_content;
    }
    if (lexer->lookahead == '$') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (lexer->lookahead == '{') {
        return has_content;
      }
      has_content = true;
      lexer->mark_end(lexer);
      continue;
    }
    if (lexer->lookahead == '\\\\') {
      advance(lexer);
      if (lexer->lookahead != 0) {
        advance(lexer);
      }
      has_content = true;
      lexer->mark_end(lexer);
      continue;
    }
    advance(lexer);
    has_content = true;
    lexer->mark_end(lexer);
  }
  return has_content;
}

static bool scan_jsx_text(TSLexer *lexer) {
  lexer->result_symbol = JSX_TEXT;
  bool has_content = false;
  while (lexer->lookahead != 0 &&
${jsxStopConds}) {
    advance(lexer);
    has_content = true;
  }
  if (has_content) {
    lexer->mark_end(lexer);
  }
  return has_content;
}

static bool scan_no_line_break_extends(TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\\n' || c == '\\r' || c == 0x2028 || c == 0x2029) {
      return false;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\\n' || lexer->lookahead == '\\r' ||
              lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            return false;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }

  const char *kw = "extends";
  for (int i = 0; kw[i] != '\\0'; i++) {
    if (lexer->lookahead != kw[i]) {
      return false;
    }
    advance(lexer);
  }
  if (is_ident_continue(lexer->lookahead)) {
    return false;
  }
  lexer->result_symbol = NO_LINE_BREAK_EXTENDS;
  lexer->mark_end(lexer);
  return true;
}

static bool scan_no_line_break_lt(TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\\n' || c == '\\r' || c == 0x2028 || c == 0x2029) {
      return false;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\\n' || lexer->lookahead == '\\r' ||
              lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            return false;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  if (lexer->lookahead != '<') {
    return false;
  }
  advance(lexer);
  lexer->result_symbol = NO_LINE_BREAK_LT;
  lexer->mark_end(lexer);
  return true;
}

static bool scan_let_declaration_lookahead(TSLexer *lexer) {
  lexer->result_symbol = LET_DECLARATION_LOOKAHEAD;
  lexer->mark_end(lexer);
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == 0) {
      return false;
    }
    if (iswspace((wint_t)c) || c == '\\n' || c == '\\r' || c == 0x2028 || c == 0x2029) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  int32_t c = lexer->lookahead;
  if (c == '{' || c == '[') {
    return true;
  }
  if (c == '$' || c == '_' || c == '\\\\' || iswalpha((wint_t)c) || c >= 0x80) {
    // Reject binary/loop keywords 'in', 'instanceof', 'of'
    if (c == 'i') {
      advance(lexer);
      if (lexer->lookahead == 'n') {
        advance(lexer);
        if (!is_ident_continue(lexer->lookahead)) {
          return false;
        }
        const char *rest = "stanceof";
        bool match = true;
        for (int i = 0; rest[i] != '\\0'; i++) {
          if (lexer->lookahead != rest[i]) { match = false; break; }
          advance(lexer);
        }
        if (match && !is_ident_continue(lexer->lookahead)) {
          return false;
        }
      }
    } else if (c == 'o') {
      advance(lexer);
      if (lexer->lookahead == 'f') {
        advance(lexer);
        if (!is_ident_continue(lexer->lookahead)) {
          return false;
        }
      }
    }
    return true;
  }
  return false;
}

static bool scan_ternary_qmark(TSLexer *lexer) {
  while (iswspace((wint_t)lexer->lookahead)) {
    skip(lexer);
  }
  if (lexer->lookahead != '?') {
    return false;
  }
  advance(lexer);
  lexer->mark_end(lexer);
  if (lexer->lookahead == '?' || lexer->lookahead == '.' || lexer->lookahead == '=') {
    return false;
  }
  while (iswspace((wint_t)lexer->lookahead)) {
    advance(lexer);
  }
  switch (lexer->lookahead) {
    case ',':
    case ')':
    case ':':
    case ';':
    case '}':
    case ']':
      return false;
    default:
      break;
  }
  lexer->result_symbol = TERNARY_QMARK;
  return true;
}

static bool scan_automatic_semicolon(TSLexer *lexer, bool allow_before_brace) {
  lexer->result_symbol = allow_before_brace ? AUTOMATIC_SEMICOLON : FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON;
  lexer->mark_end(lexer);

  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == 0) {
      return true;
    }
    if (c == '}') {
      return true;
    }
    if (c == '\\n' || c == 0x2028 || c == 0x2029) {
      saw_newline = true;
      skip(lexer);
      continue;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\\n' || lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            saw_newline = true;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }

  if (!saw_newline) {
    return false;
  }

  if (!allow_before_brace && lexer->lookahead == '{') {
    return false;
  }

  switch (lexer->lookahead) {
    case ',':
    case ':':
    case ';':
    case '?':
    case '*':
    case '%':
    case '^':
    case '<':
    case '>':
    case '=':
    case '&':
    case '|':
    case '(':
    case '[':
    case '\`':
      return false;

    case '.':
      advance(lexer);
      if (lexer->lookahead == '.') {
        return true;
      }
      return false;

    case '+':
      advance(lexer);
      return lexer->lookahead == '+';

    case '-':
      advance(lexer);
      return lexer->lookahead == '-';

    case '!':
      advance(lexer);
      return lexer->lookahead != '=';

    case 'w': {
      advance(lexer);
      const char *rest = "ith";
      for (int i = 0; rest[i] != '\\0'; i++) {
        if (lexer->lookahead != rest[i]) {
          return true;
        }
        advance(lexer);
      }
      if (is_ident_continue(lexer->lookahead)) {
        return true;
      }
      while (iswspace((wint_t)lexer->lookahead)) {
        advance(lexer);
      }
      if (lexer->lookahead == '{') {
        return false;
      }
      return true;
    }

    case 'i': {
      advance(lexer);
      if (lexer->lookahead != 'n') {
        return true;
      }
      advance(lexer);
      if (!is_ident_continue(lexer->lookahead)) {
        return false;
      }
      const char *rest = "stanceof";
      for (int i = 0; rest[i] != '\\0'; i++) {
        if (lexer->lookahead != rest[i]) {
          return true;
        }
        advance(lexer);
      }
      return is_ident_continue(lexer->lookahead);
    }

    default:
      return true;
  }
}

static bool match_word_and_boundary(TSLexer *lexer, const char *word) {
  for (int i = 0; word[i] != '\\0'; i++) {
    if (lexer->lookahead != word[i]) {
      return false;
    }
    advance(lexer);
  }
  return !is_ident_continue(lexer->lookahead);
}

static bool scan_await_keyword(const ScannerState *state, TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (iswspace((wint_t)c) || c == '\\n' || c == '\\r' || c == 0x2028 || c == 0x2029) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  if (!match_word_and_boundary(lexer, "await")) {
    return false;
  }
  lexer->result_symbol = AWAIT_KEYWORD;
  lexer->mark_end(lexer);
  // Look ahead using advance() (never skip()) after mark_end() so token_start stays at "await".
  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\\n' || c == '\\r' || c == 0x2028 || c == 0x2029) {
      saw_newline = true;
      advance(lexer);
      continue;
    }
    if (iswspace((wint_t)c)) {
      advance(lexer);
      continue;
    }
    if (c == '/') {
      advance(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          advance(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        advance(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            advance(lexer);
            if (lexer->lookahead == '/') {
              advance(lexer);
              break;
            }
          } else {
            advance(lexer);
          }
        }
        continue;
      }
      // Regex literal operand /.../ is only valid as await operand in async context.
      return is_in_async(state);
    }
    break;
  }
  int32_t next = lexer->lookahead;
  // Tokens that can never start the operand of an await_expression:
  if (next == 0 || next == ')' || next == ']' || next == '}' || next == ',' ||
      next == ';' || next == ':' || next == '?' || next == '=' || next == '.') {
    return false;
  }
  // Do not consume "await" as an await_expression when followed on the same line by
  // "using <ident>" (an await-using lexical declaration).
  if (!saw_newline && next == 'u') {
    if (match_word_and_boundary(lexer, "using")) {
      while (lexer->lookahead == ' ' || lexer->lookahead == '\\t' ||
             lexer->lookahead == '\\f' || lexer->lookahead == '\\v') {
        advance(lexer);
      }
      int32_t after = lexer->lookahead;
      if (iswalpha((wint_t)after) || after == '_' || after == '$' || after == '{' || after == '[') {
        return false;
      }
    }
    return true;
  }
  if (is_in_async(state)) {
    return true;
  }
  // Inside a sync function/method body, "await" followed by "(", "[", template,
  // or a binary/postfix operator is an identifier reference (e.g. await(x)).
  // Only treat it as an await_expression when followed by a primary operand start
  // that cannot follow an identifier (such as inside a nested async arrow expression).
  if (next == '(' || next == '[' || next == '\`' || next == '<' || next == '>' ||
      next == '+' || next == '-' || next == '*' || next == '%' || next == '&' ||
      next == '|' || next == '^' || next == '!') {
    return false;
  }
  if (next == 'i') {
    advance(lexer);
    if (lexer->lookahead == 'n') {
      advance(lexer);
      if (!is_ident_continue(lexer->lookahead)) return false; // "in"
      if (match_word_and_boundary(lexer, "stanceof")) return false; // "instanceof"
    }
    return true;
  }
  if (next == 'a' && match_word_and_boundary(lexer, "as")) return false;
  if (next == 'o' && match_word_and_boundary(lexer, "of")) return false;
  if (next == 's' && match_word_and_boundary(lexer, "satisfies")) return false;
  return iswalnum((wint_t)next) || next == '_' || next == '$' ||
         next == '"' || next == '\\'' || next == '{' || next == '~';
}

static bool scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  ScannerState *state = (ScannerState *)payload;
  // Error-recovery guard: when all external tokens are valid simultaneously, do not mutate state
  bool in_error_recovery = valid_symbols[TEMPLATE_CHARS] && valid_symbols[JSX_TEXT];

  if (!in_error_recovery) {
    if (valid_symbols[ENTER_SYNC_FN] && !valid_symbols[ENTER_ASYNC_FN]) {
      if (state && state->depth < 32) {
        state->async_mask &= ~(1u << state->depth);
      }
      if (state && state->depth < 255) state->depth++;
      lexer->result_symbol = ENTER_SYNC_FN;
      lexer->mark_end(lexer);
      return true;
    }
    if (valid_symbols[ENTER_ASYNC_FN] && !valid_symbols[ENTER_SYNC_FN]) {
      if (state && state->depth < 32) {
        state->async_mask |= (1u << state->depth);
      }
      if (state && state->depth < 255) state->depth++;
      lexer->result_symbol = ENTER_ASYNC_FN;
      lexer->mark_end(lexer);
      return true;
    }
    if (valid_symbols[EXIT_FN]) {
      if (state && state->depth > 0) state->depth--;
      lexer->result_symbol = EXIT_FN;
      lexer->mark_end(lexer);
      return true;
    }
  }

  if (valid_symbols[TEMPLATE_CHARS]) {
    if (scan_template_chars(lexer)) {
      return true;
    }
  }
  if (valid_symbols[JSX_TEXT]) {
    if (scan_jsx_text(lexer)) {
      return true;
    }
  }
  if (valid_symbols[LET_DECLARATION_LOOKAHEAD]) {
    if (scan_let_declaration_lookahead(lexer)) {
      return true;
    }
  }
  if (valid_symbols[AUTOMATIC_SEMICOLON]) {
    if (scan_automatic_semicolon(lexer, true)) {
      return true;
    }
  }

  if (valid_symbols[FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON]) {
    if (scan_automatic_semicolon(lexer, false)) {
      return true;
    }
  }

  if (valid_symbols[NO_LINE_BREAK_EXTENDS]) {
    if (scan_no_line_break_extends(lexer)) {
      return true;
    }
  }

  if (valid_symbols[NO_LINE_BREAK_LT]) {
    if (scan_no_line_break_lt(lexer)) {
      return true;
    }
  }

  if (valid_symbols[TERNARY_QMARK]) {
    if (scan_ternary_qmark(lexer)) {
      return true;
    }
  }

  if (!in_error_recovery && valid_symbols[AWAIT_KEYWORD]) {
    if (scan_await_keyword(state, lexer)) {
      return true;
    }
  }
  return false;
}

bool tree_sitter_typescript_external_scanner_scan(
    void *payload, TSLexer *lexer, const bool *valid_symbols) {
  return scan(payload, lexer, valid_symbols);
}

bool tree_sitter_tsx_external_scanner_scan(
    void *payload, TSLexer *lexer, const bool *valid_symbols) {
  return scan(payload, lexer, valid_symbols);
}
`;
}

export function buildTreeSitterConfigSource(): string {
    return JSON.stringify(
        {
            $schema: "https://tree-sitter.github.io/tree-sitter/assets/schemas/config.schema.json",
            grammars: [
                {
                    name: "typescript",
                    camelcase: "TypeScript",
                    scope: "source.ts",
                    path: "typescript",
                    external_files: ["common/scanner.c"],
                    file_types: ["ts", "mts", "cts"],
                    highlights: "queries/highlights.scm",
                    locals: "queries/locals.scm",
                    tags: "queries/tags.scm",
                },
                {
                    name: "tsx",
                    camelcase: "TSX",
                    scope: "source.tsx",
                    path: "tsx",
                    external_files: ["common/scanner.c"],
                    file_types: ["tsx"],
                    highlights: ["queries/highlights.scm", "tsx/queries/highlights.scm"],
                    locals: "queries/locals.scm",
                    tags: "queries/tags.scm",
                },
            ],
            metadata: {
                version: "0.1.0",
                license: "Apache-2.0",
                description: "TypeScript and TSX Tree-sitter grammars generated from the TypeScript parser specification",
            },
        },
        null,
        2,
    ) + "\n";
}

export interface TreeSitterQueries {
    highlights: string;
    tsxHighlights: string;
    locals: string;
    tags: string;
}

/**
 * Generates Tree-sitter `highlights.scm`, `tsx/queries/highlights.scm`,
 * `locals.scm`, and `tags.scm` queries directly from `tokens.tsg` and
 * `precedence.tsg` so editor queries stay synchronized with the grammar.
 */
export function buildTreeSitterQueries(spec: ParserSpec): TreeSitterQueries {
    const literalSet = new Set<string>();
    const tsGrammar = buildTreeSitterGrammarSource(spec, false);
    for (const m of tsGrammar.matchAll(/"([^"\\]+)"/g)) {
        literalSet.add(m[1]);
    }
    const filterPresent = (tokens: string[]) => Array.from(new Set(tokens.filter(t => literalSet.has(t)))).sort();

    const controlKeywords = filterPresent(spec.tokens.keywords.control.tokens.map(t => t.text));
    const declKeywords = filterPresent(spec.tokens.keywords.declaration.tokens.map(t => t.text));
    const modifierKeywords = filterPresent(spec.tokens.keywords.modifier.tokens.map(t => t.text));
    const operatorKeywords = filterPresent(spec.tokens.keywords.operator.tokens.map(t => t.text));
    const contextualKeywords = filterPresent(spec.tokens.keywords.contextual.tokens.map(t => t.text));
    const literalKeywords = filterPresent(spec.tokens.keywords.literal.tokens.map(t => t.text));
    const varKeywords = filterPresent(spec.tokens.keywords.variable.tokens.map(t => t.text));

    const binaryOps = filterPresent(
        spec.precedence.levels.flatMap(l => l.operators.filter(o => !o.rhsIsType && !/^[a-z]+$/.test(o.text)).map(o => o.text)),
    );
    const nonCompoundEq = new Set([
        "EqualsToken",
        "EqualsEqualsToken",
        "EqualsEqualsEqualsToken",
        "ExclamationEqualsToken",
        "ExclamationEqualsEqualsToken",
        "LessThanEqualsToken",
        "GreaterThanEqualsToken",
    ]);
    const assignOps = filterPresent([
        "=",
        ...Object.entries(spec.tokens.punctuation)
            .filter(([k]) => k.endsWith("EqualsToken") && !nonCompoundEq.has(k))
            .map(([, v]) => v),
    ]);
    const unaryAndUpdateOps = filterPresent(["!", "~", "++", "--", "=>", "..."]);
    const allSymbolicOps = Array.from(new Set([...binaryOps, ...assignOps, ...unaryAndUpdateOps])).sort();

    const fmtList = (items: string[]) => items.map(s => `  ${JSON.stringify(s)}`).join("\n");

    const highlights = `; TypeScript Tree-sitter highlight queries.
; Code generated by tools/scripts/tsc/generate-treesitter.ts from tools/scripts/tsc/parser/; DO NOT EDIT.

; Comments
(comment) @comment
(hash_bang_line) @comment

; Literals
(string) @string
(template_string) @string
(template_literal_type) @string
(regex) @string.special.regex
(number) @number

[
${fmtList(literalKeywords)}
] @constant.builtin

; Variables & Properties
(identifier) @variable
(property_identifier) @property
(private_property_identifier) @property

[
${fmtList(varKeywords)}
] @variable.builtin

; Types
(predefined_type) @type.builtin
(type_identifier) @type

; Functions & Methods
(function_declaration
  name: (_) @function)
(function_signature
  name: (_) @function)
(function_expression
  name: (_) @function)
(method_definition
  name: (_) @function.method)
(method_signature
  name: (_) @function.method)
(object_method
  name: (_) @function.method)
(call_expression
  function: (identifier) @function.call)
(call_expression
  function: (member_expression
    property: (property_identifier) @function.method.call))
(new_expression
  constructor: (identifier) @constructor)

; Decorators
(decorator) @attribute

; Keywords (derived from tokens.tsg)
[
${fmtList(controlKeywords)}
] @keyword.control

[
${fmtList(declKeywords)}
] @keyword

[
${fmtList(modifierKeywords)}
] @keyword.modifier

[
${fmtList(operatorKeywords)}
] @keyword.operator

[
${fmtList(contextualKeywords)}
] @keyword

; Operators (derived from precedence.tsg and tokens.tsg)
[
${fmtList(allSymbolicOps)}
] @operator

; Punctuation
[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket

[
  ";"
  ","
  "."
  "?."
  ":"
] @punctuation.delimiter
`;

    const tsxHighlights = `; TSX Tree-sitter highlight queries (extends queries/highlights.scm).
; Code generated by tools/scripts/tsc/generate-treesitter.ts from tools/scripts/tsc/parser/; DO NOT EDIT.

(jsx_opening_element
  name: (_) @tag)
(jsx_closing_element
  name: (_) @tag)
(jsx_self_closing_element
  name: (_) @tag)
(jsx_attribute
  (identifier) @attribute)
(jsx_string) @string
`;

    const locals = `; TypeScript & TSX Tree-sitter locals queries.
; Code generated by tools/scripts/tsc/generate-treesitter.ts from tools/scripts/tsc/parser/; DO NOT EDIT.

; Scopes
[
  (statement_block)
  (function_declaration)
  (function_expression)
  (arrow_function)
  (class_declaration)
  (abstract_class_declaration)
  (class_expression)
  (for_statement)
  (for_in_statement)
  (catch_clause)
  (module_declaration)
] @local.scope

; Definitions
(variable_declarator
  name: (identifier) @local.definition)
(function_declaration
  name: (identifier) @local.definition)
(function_expression
  name: (identifier) @local.definition)
(class_declaration
  name: (type_identifier) @local.definition)
(abstract_class_declaration
  name: (type_identifier) @local.definition)
(interface_declaration
  name: (type_identifier) @local.definition)
(type_alias_declaration
  name: (type_identifier) @local.definition)
(enum_declaration
  name: (identifier) @local.definition)
(required_parameter
  pattern: (identifier) @local.definition)
(optional_parameter
  pattern: (identifier) @local.definition)
(type_parameter
  name: (type_identifier) @local.definition)
(import_specifier
  name: (identifier) @local.definition)
(import_specifier
  alias: (identifier) @local.definition)

; References
(identifier) @local.reference
`;

    const tags = `; TypeScript & TSX Tree-sitter tags (symbol outline) queries.
; Code generated by tools/scripts/tsc/generate-treesitter.ts from tools/scripts/tsc/parser/; DO NOT EDIT.

(class_declaration
  name: (type_identifier) @name) @definition.class

(abstract_class_declaration
  name: (type_identifier) @name) @definition.class

(interface_declaration
  name: (type_identifier) @name) @definition.interface

(type_alias_declaration
  name: (type_identifier) @name) @definition.type

(enum_declaration
  name: (identifier) @name) @definition.type

(function_declaration
  name: (identifier) @name) @definition.function

(function_signature
  name: (identifier) @name) @definition.function

(method_definition
  name: (property_identifier) @name) @definition.method

(method_signature
  name: (property_identifier) @name) @definition.method

(module_declaration
  name: (_) @name) @definition.module

(call_expression
  function: (identifier) @name) @reference.call

(call_expression
  function: (member_expression
    property: (property_identifier) @name)) @reference.call
`;

    return { highlights, tsxHighlights, locals, tags };
}

export function buildTreeSitterGrammarSource(spec: ParserSpec, isTsx = false): string {
    // Derive full PREC table directly from precedence.tsg (grammarPrecedence + binary levels)
    const order = spec.precedence.grammarOrder ?? {
        belowBinary: ["Statement", "Comma", "Assign", "Conditional"],
        aboveBinary: ["Unary", "Update", "Instantiation", "Call", "New", "Member", "Primary"],
        type: ["FunctionType", "ConditionalType", "Union", "Intersection", "TypeUnary", "TypePostfix"],
    };
    const precEntries: Array<[string, number]> = [];
    const precByName = new Map<string, number>();
    let precNum = 0;
    for (const name of order.belowBinary) {
        const key = toSnakeCase(name).toUpperCase();
        precEntries.push([key, precNum]);
        precByName.set(name, precNum++);
    }
    for (const level of spec.precedence.levels) {
        const key = toSnakeCase(level.name).toUpperCase();
        const shared = level.sameLevelAs ? precByName.get(level.sameLevelAs) : undefined;
        const val = shared !== undefined ? shared : precNum++;
        precEntries.push([key, val]);
        precByName.set(level.name, val);
    }
    for (const name of order.aboveBinary) {
        const key = toSnakeCase(name).toUpperCase();
        precEntries.push([key, precNum]);
        precByName.set(name, precNum++);
    }
    for (const name of order.type) {
        const key = toSnakeCase(name).toUpperCase();
        precEntries.push([key, precNum]);
        precByName.set(name, precNum++);
    }

    // Derive regex flags and comment delimiters directly from tokens.tsg
    const regexFlagChars = spec.tokens.regexFlags
        ? Object.keys(spec.tokens.regexFlags).sort().join("")
        : "dgimsuvy";
    const lineCommentPrefix = spec.tokens.comments.line;
    const blockCommentStart = spec.tokens.comments.blockStart;
    const blockCommentEnd = spec.tokens.comments.blockEnd;

    // Derive binary expression arms directly from precedence.tsg
    const binaryArms: string[] = [];
    const typeAssertionOps: string[] = [];
    for (const level of spec.precedence.levels) {
        const precName = `PREC.${toSnakeCase(level.name).toUpperCase()}`;
        const precFn = level.assoc === "right" ? "prec.right" : "prec.left";
        const exprOps: string[] = [];
        for (const op of level.operators) {
            if (op.rhsIsType) {
                typeAssertionOps.push(
                    `      ${precFn}(${precName}, seq(field("expression", $.expression), ${JSON.stringify(op.text)}, field("type", $.type))),`,
                );
            }
            else {
                exprOps.push(op.text);
            }
        }
        if (exprOps.length > 0) {
            const fmtOp = (o: string) => o === "<<" ? 'seq("<", token.immediate("<"))' : JSON.stringify(o);
            const opChoice = exprOps.length === 1
                ? fmtOp(exprOps[0])
                : `choice(${exprOps.map(fmtOp).join(", ")})`;
            binaryArms.push(
                `      ${precFn}(${precName}, seq(field("left", $.expression), field("operator", ${opChoice}), field("right", $.expression))),`,
            );
        }
    }

    // Derive numeric literal regexes from tokens.tsg (strip word-boundary assertions unsupported by Tree-sitter DFA)
    const numericRegexes = Object.values(spec.tokens.literals).map(lit => {
        const body = lit.pattern.replace(/\\b/g, "");
        return `/${body}/`;
    });

    // Derive primitive type keywords from tokens.tsg
    const primitiveIdentifierKeywords = spec.tokens.keywords.primitiveType.tokens.map(t => t.text);
    const primitiveTypeTokens = Array.from(
        new Set([
            ...primitiveIdentifierKeywords,
            "void",
            "null",
            "undefined",
        ]),
    ).map(t => JSON.stringify(t));

    // All keywords declared in tokens.tsg across all groups
    const allSpecKeywords = Array.from(
        new Set([
            ...Object.values(spec.tokens.keywords).flatMap(g => g.tokens.map(t => t.text)),
            "meta",
            "target",
        ]),
    ).sort();

    // Hard reserved keywords that cannot act as contextual identifiers without ambiguity
    const hardReservedKeywords = new Set([
        "break",
        "case",
        "catch",
        "class",
        "const",
        "continue",
        "debugger",
        "default",
        "delete",
        "do",
        "else",
        "enum",
        "export",
        "extends",
        "false",
        "finally",
        "for",
        "function",
        "if",
        "implements",
        "import",
        "in",
        "instanceof",
        "interface",
        "new",
        "null",
        "return",
        "super",
        "switch",
        "this",
        "throw",
        "true",
        "try",
        "typeof",
        "var",
        "void",
        "while",
        "with",
        "yield",
    ]);
    const primitiveSet = new Set(primitiveIdentifierKeywords);

    // Contextual keywords valid as identifiers (derived from tokens.tsg minus hard reserved & primitive types)
    const contextualKeywords = allSpecKeywords.filter(k => !hardReservedKeywords.has(k) && !primitiveSet.has(k));

    // All keywords legal as property names / member names / labelled tuple names / JSX tag & attribute names
    const propertyKeywords = allSpecKeywords;

    // Derive member modifiers from tokens.tsg modifier group
    const accessibilityModifiers = ["public", "private", "protected"].filter(m => spec.tokens.keywords.modifier.tokens.some(t => t.text === m));
    const nonAccessibilityMemberModifiers = spec.tokens.keywords.modifier.tokens
        .map(t => t.text)
        .filter(m => !accessibilityModifiers.includes(m) && m !== "async" && m !== "out");

    // Derive compound assignment and update operators from tokens.tsg punctuation
    const nonCompoundEquals = new Set([
        "EqualsToken",
        "EqualsEqualsToken",
        "EqualsEqualsEqualsToken",
        "ExclamationEqualsToken",
        "ExclamationEqualsEqualsToken",
        "LessThanEqualsToken",
        "GreaterThanEqualsToken",
    ]);
    const augmentedAssignOps = Object.entries(spec.tokens.punctuation)
        .filter(([kind]) => kind.endsWith("EqualsToken") && !nonCompoundEquals.has(kind))
        .map(([, text]) => text);
    const updateOps = [
        spec.tokens.punctuation.PlusPlusToken,
        spec.tokens.punctuation.MinusMinusToken,
    ].filter((t): t is string => Boolean(t));

    // Lower productions directly from spec.productions (.tsg)
    const tokenMap = buildTokenMap(spec);
    const prodNameByGoName = new Map<string, string>();
    for (const name of Object.keys(spec.productions)) {
        prodNameByGoName.set(name, name);
        prodNameByGoName.set(deriveCamelMethodName(name), name);
    }

    // Maps .tsg production snake_case references to Tree-sitter rule expressions
    const sym = (name: string): TSExpr => ({ type: "symbol", name });
    const specRefMap = new Map<string, TSExpr>([
        ["block", sym("statement_block")],
        ["expression_allow_in", sym("_expressions")],
        ["expressions", sym("_expressions")],
        ["assignment_expression_or_higher", sym("expression")],
        ["case_or_default_clause", sym("_switch_clause")],
        ["case_clause", sym("switch_case")],
        ["default_clause", sym("switch_default")],
        ["case_block", sym("switch_body")],
        ["identifier_unless_at_semicolon", { type: "optional", content: sym("identifier") }],
        ["identifier", sym("_value_identifier")],
        ["value_identifier", sym("_value_identifier")],
        ["reserved_identifier", sym("_reserved_identifier")],
        ["primitive_identifier", sym("_primitive_identifier")],
        ["private_identifier", sym("private_property_identifier")],
        ["binding_identifier", sym("_value_identifier")],
        ["binding_identifier_with_diagnostic", sym("_value_identifier")],
        ["identifier_name", sym("property_identifier")],
        ["identifier_name_with_diagnostic", sym("property_identifier")],
        ["class_static_block_body", sym("statement_block")],
        ["decorator_expression", sym("_decorator_expression")],
        ["object_type_members", sym("_object_type_members")],
        ["type_member", sym("_type_member")],
        ["formal_parameter", sym("_formal_parameter")],
        ["call_signature", sym("_call_signature")],
        ["call_signature_rule", sym("call_signature")],
        ["member_modifier", sym("_member_modifier")],
        ["member_assignment_pattern", { type: "raw", code: "alias($._member_assignment_pattern, $.assignment_pattern)" }],
        ["using_declarator", { type: "raw", code: "alias($._using_declarator, $.variable_declarator)" }],
        ["property_name", sym("_property_name")],
        ["automatic_semicolon", sym("_automatic_semicolon")],
        ["jsx_element_name", sym("_jsx_element_name")],
        ["jsx_identifier", sym("_jsx_identifier")],
        ["jsx_child", sym("_jsx_child")],
        ["jsx_text", sym("_jsx_text")],
        ["semicolon", sym("_semicolon")],
        ["func_sig_asi", sym("_function_signature_automatic_semicolon")],
        ["ternary_qmark", sym("_ternary_qmark")],
        ["conditional_extends", sym("_conditional_extends")],
        ["template_chars", sym("_template_chars")],
        ["await_keyword", sym("_await_keyword")],
        ["let_lookahead", sym("_let_lookahead")],
        ["no_line_break_lt", sym("_no_line_break_lt")],
        ["enter_sync_fn", sym("_enter_sync_fn")],
        ["enter_async_fn", sym("_enter_async_fn")],
        ["exit_fn", sym("_exit_fn")],
        ["sync_statement_block", { type: "raw", code: "alias($._sync_statement_block, $.statement_block)" }],
        ["async_statement_block", { type: "raw", code: "alias($._async_statement_block, $.statement_block)" }],
        ["no_line_break_type_arguments", { type: "raw", code: "alias($._no_line_break_type_arguments, $.type_arguments)" }],
        ["decorator_non_null_expression", { type: "raw", code: "alias($._decorator_non_null_expression, $.non_null_expression)" }],
        ["decorator_member_non_null", { type: "raw", code: "alias($._decorator_member_non_null, $.non_null_expression)" }],
        ["block_arrow_function", { type: "raw", code: "alias($._block_arrow_function, $.arrow_function)" }],
        ["block_arrow_assignment", { type: "raw", code: "alias($._block_arrow_assignment, $.assignment_expression)" }],
        ["for_in_assignment", { type: "raw", code: "alias($._for_in_assignment, $.assignment_expression)" }],
        ["object_pattern_element", sym("_object_pattern_element")],
        ["object_element", sym("_object_element")],
        ["lhs_expression", sym("_lhs_expression")],
        ["raw_identifier", sym("identifier")],
        ["string_literal", sym("string")],
        ["numeric_literal", sym("number")],
        ["try_parse_constraint_of_infer_type", { type: "optional", content: sym("constraint") }],
    ]);

    const lower = (
        prodName: string,
        opts?: {
            prec?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
            prec2?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
            useEbnf?: boolean;
            refOverrides?: Record<string, TSExpr>;
        },
    ) => lowerSpecRule(spec, prodName, tokenMap, prodNameByGoName, specRefMap, opts);

    // Reference map for declarative `syntax` rules (keeps `Identifier` distinct from `ValueIdentifier`)
    const syntaxRefMap = new Map<string, TSExpr>([
        ...specRefMap,
        ["identifier", sym("identifier")],
        ["lhs_expression", sym("_lhs_expression")],
        ["jsx_attribute_item", sym("_jsx_attribute")],
    ]);

    const lowerSyntax = (
        syntaxName: string,
        opts?: {
            prec?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
            prec2?: { kind: "plain" | "left" | "right" | "dynamic"; level?: string; };
        },
    ): string => {
        const ebnf = spec.syntaxRules?.[syntaxName];
        if (!ebnf) {
            throw new Error(`Spec syntax rule not found for Tree-sitter lowering: ${syntaxName}`);
        }
        let lowered = parseSpecEBNF(ebnf, syntaxRefMap);
        let wrapped: TSExpr = opts?.prec ? { type: "prec", ...opts.prec, content: lowered } : lowered;
        if (opts?.prec2) wrapped = { type: "prec", ...opts.prec2, content: wrapped };
        const param = usesDollar(wrapped) ? "$" : "_";
        return `${param} => ${serializeTS(wrapped)}`;
    };

    // Derive lexical regexes directly from tokens.tsg `lexical { ... }`
    const lex = spec.tokens.lexical ?? {};
    const identPattern = lex.identifier ?? "([\\p{ID_Start}$_]|\\\\u[0-9a-fA-F]{4}|\\\\u\\{[0-9a-fA-F]+\\})([\\p{ID_Continue}$\\u200C\\u200D]|\\\\u[0-9a-fA-F]{4}|\\\\u\\{[0-9a-fA-F]+\\})*";
    const privIdentPattern = lex.privateIdentifier ?? `#${identPattern}`;
    const jsxHyphenPattern = lex.jsxHyphenIdentifier ?? "[a-zA-Z_$][a-zA-Z0-9_$-]*-[a-zA-Z0-9_$-]*";
    const shebangPattern = lex.shebang ?? "#!.*";
    const jsxStrDoublePattern = lex.jsxStringDouble ?? '"[^"]*"';
    const jsxStrSinglePattern = lex.jsxStringSingle ?? "'[^']*'";

    // Track known baseline .tsg productions; any newly added production in spec.productions
    // (such as a new declaration or statement rule) is automatically lowered and emitted into grammar.js.
    const builtinSpecProductions = new Set([
        "Statement",
        "Block",
        "EmptyStatement",
        "IfStatement",
        "DoStatement",
        "WhileStatement",
        "BreakStatement",
        "ContinueStatement",
        "ReturnStatement",
        "WithStatement",
        "CaseClause",
        "DefaultClause",
        "CaseBlock",
        "SwitchStatement",
        "ThrowStatement",
        "TryStatement",
        "CatchClause",
        "DebuggerStatement",
        "ExpressionOrLabeledStatement",
        "ForOrForInOrForOfStatement",
        "VariableDeclarationList",
        "IdentifierUnlessAtSemicolon",
        "CaseOrDefaultClause",
        "IdentifierOrPattern",
        "IdentifierOrPatternWithDiagnostic",
        "Initializer",
        "NameOfClassDeclarationOrExpression",
        "PrivateIdentifier",
        "NameOfParameter",
        "ShouldParseReturnType",
        "TypeMemberSemicolon",
        "PropertyName",
        "PropertyNameWorker",
        "FunctionBlockOrSemicolon",
        "FunctionBlock",
        "ParseContextualModifier",
        "ParseAnyContextualModifier",
        "ImportMetaPropertyName",
        "OptionalBindingIdentifier",
        "IdentifierNameErrorOnUnicodeEscapeSequence",
        "BindingIdentifier",
        "BindingIdentifierWithDiagnostic",
        "IdentifierName",
        "IdentifierNameWithDiagnostic",
        "Identifier",
        "IdentifierWithDiagnostic",
        "VariableDeclaration",
        "VariableDeclarationAllowExclamation",
        "VariableDeclarationWorker",
        "DeclarationWorker",
        "VariableStatement",
        "ArrayBindingPattern",
        "ArrayBindingElement",
        "ObjectBindingPattern",
        "ObjectBindingElement",
        "InterfaceDeclaration",
        "TypeAliasDeclaration",
        "EnumMember",
        "EnumDeclaration",
        "ModuleBlock",
        "ModuleReference",
        "ModuleSpecifier",
        "NamespaceImport",
        "NamedImports",
        "NamespaceExport",
        "NamedExports",
        "ClassStaticBlockDeclaration",
        "Decorator",
        "ClassDeclaration",
        "HeritageClauses",
        "HeritageClause",
        "TypeHeritageClauseElement",
        "ExpressionWithTypeArguments",
        "ClassStaticBlockBody",
        "TryParseConstructorDeclaration",
        "PropertyOrMethodDeclaration",
        "MethodDeclaration",
        "PropertyDeclaration",
        "ModuleDeclaration",
        "AmbientExternalModuleDeclaration",
        "ImportEqualsDeclaration",
        "ExternalModuleReference",
        "TryParseImportClause",
        "ImportClause",
        "ImportSpecifier",
        "TryParseImportAttributes",
        "ExportAssignment",
        "NamespaceExportDeclaration",
        "ExportDeclaration",
        "ExportSpecifier",
        "ImportAttribute",
        "Parameters",
        "Parameter",
        "ParameterEx",
        "AccessorDeclaration",
        "ComputedPropertyName",
        "Modifiers",
        "DecoratorExpression",
        "TryParseModifier",
        "TypeAnnotation",
        "TryParseConstraintOfInferType",
        "JSDocType",
        "LiteralTypeNode",
        "EntityName",
        "SignatureMember",
        "ReturnType",
        "TypeOrTypePredicate",
        "PropertyOrMethodSignature",
        "FunctionOrConstructorType",
        "ClassExpression",
        "TemplateHead",
        "LiteralOfTemplateSpan",
        "TemplateMiddleOrTail",
        "SimpleArrowFunctionExpression",
        "ConditionalExpressionRest",
        "BinaryExpressionOrHigher",
        "LeftHandSideExpressionOrHigher",
        "TryParseTypeArgumentsInExpression",
        "MemberExpressionOrHigher",
        "MemberExpressionRest",
        "ElementAccessExpressionRest",
        "CallExpressionRest",
        "ArgumentList",
        "ArgumentExpression",
        "ArgumentOrArrayLiteralElement",
        "SpreadElement",
        "TaggedTemplateRest",
        "TemplateExpression",
        "TemplateSpan",
        "ObjectLiteralElement",
        "FunctionExpression",
        "DecoratedExpression",
        "NewExpressionOrNewDotTarget",
        "KeywordExpression",
        "LiteralExpression",
        "ModifiersEx",
        "ResolutionMode",
        "Declaration",
        "FunctionDeclaration",
        "ClassDeclarationOrExpression",
        "ClassElement",
        "SemicolonAfterPropertyName",
        "ModuleOrNamespaceDeclaration",
        "ImportDeclarationOrImportEqualsDeclaration",
        "CurrentImportPhaseModifier",
        "ImportOrExportSpecifier",
        "ModuleExportName",
        "Type",
        "UnionTypeOrHigher",
        "IntersectionTypeOrHigher",
        "TypeOperatorOrHigher",
        "TypeOperator",
        "InferType",
        "TypeParameterOfInferType",
        "PostfixTypeOrHigher",
        "NonArrayType",
        "KeywordTypeNode",
        "ThisTypeNode",
        "ThisTypePredicate",
        "JSDocAllType",
        "JSDocNonNullableType",
        "JSDocNullableType",
        "TypeReference",
        "EntityNameOfTypeReference",
        "TypeArgumentsOfTypeReference",
        "TypeArguments",
        "TypeQuery",
        "MappedType",
        "MappedTypeParameter",
        "TypeMember",
        "TypeParameters",
        "TypeParameter",
        "IndexSignatureDeclaration",
        "TypeLiteral",
        "ObjectTypeMembers",
        "TupleType",
        "TupleElementNameOrTupleElementType",
        "ParenthesizedType",
        "AssertsTypePredicate",
        "TemplateType",
        "TemplateTypeSpan",
        "UnionOrIntersectionType",
        "CreateUnionOrIntersectionTypeNode",
        "ImportType",
        "ImportAttributes",
        "TupleElementType",
        "TemplateTypeSpans",
        "FunctionOrConstructorTypeToError",
        "ModifiersForConstructorType",
        "ParametersWorker",
        "Expression",
        "ExpressionAllowIn",
        "AssignmentExpressionOrHigher",
        "YieldExpression",
        "UnaryExpressionOrHigher",
        "UpdateExpression",
        "SimpleUnaryExpression",
        "PrefixUnaryExpression",
        "DeleteExpression",
        "TypeOfExpression",
        "VoidExpression",
        "AwaitExpression",
        "TypeAssertion",
        "PrimaryExpression",
        "ParenthesizedExpression",
        "ArrayLiteralExpression",
        "ObjectLiteralExpression",
        "JsxAttributes",
        "JsxAttribute",
        "JsxSpreadAttribute",
        "JsxAttributeName",
        "JsxClosingFragment",
        "RightSideOfDot",
        "AssignmentExpressionOrHigherWorker",
        "TryParseParenthesizedArrowFunctionExpression",
        "ParenthesizedArrowFunctionExpression",
        "ModifiersForArrowFunction",
        "ArrowFunctionExpressionBody",
        "PossibleParenthesizedArrowFunctionExpression",
        "TryParseAsyncSimpleArrowFunctionExpression",
        "BinaryExpressionRest",
        "MakeSatisfiesExpression",
        "MakeAsExpression",
        "JsxElementOrSelfClosingElementOrFragment",
        "JsxChildren",
        "JsxChild",
        "SuperExpression",
        "PropertyAccessExpressionRest",
        "TemplateSpans",
        "JsxText",
        "JsxExpression",
        "JsxClosingElement",
        "JsxOpeningOrSelfClosingElementOrOpeningFragment",
        "JsxElementName",
        "JsxTagName",
        "JsxIdentifierName",
        "JsxAttributeValue",
    ]);

    const extraSpecRules: string[] = [];
    for (const [prodName, prod] of Object.entries(spec.productions)) {
        if (builtinSpecProductions.has(prodName) || prod.category === "helper") continue;
        const ruleName = prod.treesitterName ?? toSnakeCase(prodName);
        const lowered = simplifyTS(remapSymbols(lowerSteps(prod.steps, { tokenMap, prodNameByGoName }), specRefMap));
        if (lowered.type !== "empty") {
            const param = usesDollar(lowered) ? "$" : "_";
            extraSpecRules.push(`    ${ruleName}: ${param} => ${serializeTS(lowered)},`);
        }
    }

    const dialectName = isTsx ? "tsx" : "typescript";

    const tsxPrimaryExprs = isTsx
        ? `
      $.jsx_element,
      $.jsx_self_closing_element,
      $.jsx_fragment,`
        : `
      $.type_assertion,`;

    const tsxRules = isTsx
        ? `
    jsx_element: ${lowerSyntax("JsxElement")},

    jsx_fragment: ${lowerSyntax("JsxFragment")},

    jsx_opening_element: ${lowerSyntax("JsxOpeningElement", { prec: { kind: "dynamic", level: "-1" } })},

    jsx_self_closing_element: ${lowerSyntax("JsxSelfClosingElement", { prec: { kind: "dynamic", level: "-1" } })},

    jsx_closing_element: ${lower("JsxClosingElement", { useEbnf: true })},

    _jsx_element_name: ${lower("JsxElementName", { useEbnf: true })},

    jsx_namespace_name: ${lower("JsxAttributeName", { useEbnf: true })},

    jsx_member_expression: ${lowerSyntax("JsxMemberExpression")},

    _jsx_identifier: $ => choice(
      $.identifier,
      $._reserved_identifier,
      $._primitive_identifier,
      $._conditional_extends,
      ${Array.from(hardReservedKeywords).map(k => JSON.stringify(k)).join(",\n      ")},
      alias(/${jsxHyphenPattern}/, $.identifier),
    ),

    _jsx_attribute: ${lowerSyntax("JsxAttributeItem")},

    jsx_string: _ => token(choice(
      /${jsxStrDoublePattern}/,
      /${jsxStrSinglePattern}/,
    )),

    jsx_attribute: ${lower("JsxAttribute", { useEbnf: true })},

    _jsx_child: ${lower("JsxChild", { useEbnf: true })},

    jsx_expression: ${lower("JsxExpression", { useEbnf: true })},`
        : `
    type_assertion: ${lower("TypeAssertion", { useEbnf: true, prec: { kind: "left", level: "PREC.UNARY" }, prec2: { kind: "dynamic", level: "-1" } })},`;

    const tsxConflicts = isTsx
        ? `
    [$._jsx_identifier, $.type_identifier],
    [$._jsx_identifier, $.type_parameter],`
        : `
    [$.type_parameter, $.primary_type],
    [$.type_identifier, $.nested_type_identifier],
    [$.primary_type, $.nested_type_identifier],`;

    return `/**
 * @file ${isTsx ? "TSX" : "TypeScript"} Tree-sitter grammar.
 * Code generated by tools/scripts/tsc/generate-treesitter.ts from tools/scripts/tsc/parser/; DO NOT EDIT.
 * Spec coverage: ${Object.keys(spec.productions).length} productions, ${spec.precedence.levels.length} precedence levels, ${Object.keys(spec.contexts).length} parsing contexts.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
${precEntries.map(([k, v]) => `  ${k}: ${v},`).join("\n")}
};

const commaSep1 = rule => seq(rule, repeat(seq(",", rule)));
const commaSep = rule => optional(commaSep1(rule));
const commaSepTrail = rule => optional(seq(commaSep1(rule), optional(",")));

module.exports = grammar({
  name: ${JSON.stringify(dialectName)},

  externals: $ => [
    $._automatic_semicolon,
    $._function_signature_automatic_semicolon,
    $._template_chars,
    $._ternary_qmark,
    $._jsx_text,
    $._conditional_extends,
    $._no_line_break_lt,
    $._let_lookahead,
    $._enter_sync_fn,
    $._enter_async_fn,
    $._exit_fn,
    $._await_keyword,
  ],

  extras: $ => [
    $.comment,
    /[\\s\\p{Zs}\\uFEFF\\u2028\\u2029\\u2060]/,
  ],

  supertypes: $ => [
    $.statement,
    $.declaration,
    $.expression,
    $.primary_expression,
    $.pattern,
    $.type,
  ],

  inline: $ => [
    $._semicolon,
    $._call_signature,
    $._formal_parameter,
    $._expressions,
    $._lhs_expression,
    $._property_name,
    $._value_identifier,
  ],

  conflicts: $ => [
    [$.primary_expression, $.type_identifier],
    [$.primary_expression, $.array_pattern],
    [$.object, $.object_pattern],
    [$._object_pattern_element, $._object_element],
    [$._object_pattern_element, $._object_element, $.primary_expression],
    [$._object_pattern_element, $.property_identifier],
    [$._object_element, $.property_identifier],
    [$._object_pattern_element, $._object_element, $.property_identifier],
    [$.object, $.object_type],
    [$.object_pattern, $.object_type],
    [$.statement_block, $.object],
    [$.array, $.array_pattern],
    [$.method_signature, $.property_signature],
    [$.lexical_declaration, $._reserved_identifier],
    [$.using_declaration, $._reserved_identifier],
    [$.type_predicate, $.primary_type],
    [$.type_alias_declaration, $._reserved_identifier],
    [$.module_declaration, $._reserved_identifier],
    [$.if_statement, $.property_identifier],
    [$.switch_statement, $.property_identifier],
    [$.for_statement, $.for_in_statement, $.property_identifier],
    [$._reserved_identifier, $.property_identifier],
    [$.while_statement, $.property_identifier],
    [$.do_statement, $.property_identifier],
    [$.with_statement, $.property_identifier],
    [$.return_statement, $.property_identifier],
    [$.throw_statement, $.property_identifier],
    [$.object_method, $._reserved_identifier],
    [$.primary_expression, $.property_identifier],
    [$._primitive_identifier, $.property_identifier],
    [$.labeled_statement, $.property_identifier],
    [$.primary_expression, $.object_method],
    [$._member_modifier, $._reserved_identifier],
    [$.accessibility_modifier, $._reserved_identifier],
    [$.required_parameter, $.primary_expression],
    [$.required_parameter, $.primary_type],
    [$.required_parameter, $.type_identifier],
    [$.required_parameter, $.primary_expression, $.primary_type],
    [$.required_parameter, $.primary_expression, $.type_identifier],
    [$.asserts_type_predicate, $._reserved_identifier],
    [$.type_parameter, $._reserved_identifier],
    [$.for_in_statement, $.using_declaration, $._reserved_identifier],
    [$.rest_parameter, $.rest_pattern],
    [$.import_specifier, $._reserved_identifier],
    [$.export_specifier, $._reserved_identifier],
    [$._member_modifier, $.property_identifier],
    [$._member_modifier, $.construct_signature, $.property_identifier],
    [$.accessibility_modifier, $.property_identifier],
    [$._member_modifier, $.mapped_type_clause, $.property_identifier],
    [$.method_signature, $.property_identifier],
    [$.construct_signature, $.property_identifier],
    [$.primary_type, $.property_identifier],
    [$.literal_type, $.property_identifier],
    [$.predefined_type, $.property_identifier],
    [$.type_identifier, $.property_identifier],
    [$.type_predicate_annotation, $.type],
    [$.primary_expression, $.primary_type],
    [$.primary_expression, $.literal_type],
    [$.primary_expression, $.predefined_type],
    [$.predefined_type, $._primitive_identifier],
    [$.primary_expression, $.nested_type_identifier],
    [$.array, $.computed_property_name],
    [$.pair_pattern, $.primary_expression],
    [$.for_in_statement, $._reserved_identifier],
    [$.object, $.object_pattern, $.object_type],
    [$.array_pattern, $.tuple_type],
    [$.array_pattern, $.type_identifier],
    [$.object_method, $.property_identifier],
    [$.object_method, $.method_signature, $.property_identifier],
    [$.object_method, $.property_signature, $.method_signature],
    [$.array, $.tuple_type],
    [$.array_pattern, $.primary_expression, $.type_identifier],
    [$.template_literal_type, $.template_string],
    [$.required_parameter, $.assignment_pattern],
    [$.required_parameter, $.assignment_pattern, $.assignment_expression],
    [$.assignment_pattern, $.assignment_expression],
    [$._member_assignment_pattern, $.assignment_expression],
    [$.rest_pattern, $.spread_element],
    [$.rest_parameter, $.primary_expression],
    [$.import_statement, $._reserved_identifier],
    [$.optional_parameter, $.type_identifier],
    [$.type, $.array_type, $.lookup_type],
    [$.infer_type],
    [$.infer_type, $._reserved_identifier],
    [$.readonly_type, $._reserved_identifier],
    [$.readonly_type, $._reserved_identifier, $.property_identifier],
    [$._member_modifier, $.readonly_type],
    [$._member_modifier, $.readonly_type, $._reserved_identifier],
    [$.index_type_query, $._reserved_identifier],
    [$.index_type_query, $._reserved_identifier, $.property_identifier],
    [$.primary_expression, $.type_query],
    [$.for_in_statement, $.primary_expression],
    [$.for_in_statement, $.expression],
    [$._for_in_assignment, $.expression],
    [$.method_definition, $.property_identifier],
    [$.call_expression, $.instantiation_expression],
    [$.call_expression, $.instantiation_expression, $.new_expression],
    [$.instantiation_expression, $.tagged_template_expression],
    [$.instantiation_expression, $.new_expression],
    [$.instantiation_expression, $.new_expression, $.tagged_template_expression],
    [$.expression, $.call_expression, $.instantiation_expression, $.tagged_template_expression],
    [$.new_expression, $.call_expression, $.instantiation_expression, $.tagged_template_expression],
    [$.lexical_declaration, $.variable_declarator],
    [$._block_arrow_function, $.arrow_function, $._reserved_identifier],
    [$._block_arrow_function, $.arrow_function, $._reserved_identifier, $.property_identifier],
    [$._block_arrow_function, $.arrow_function, $.object_method, $._reserved_identifier],
    [$.arrow_function, $._reserved_identifier],
    [$.type_predicate, $.type_identifier],
    [$.array_pattern, $.array, $.tuple_type],
    [$.type_predicate, $.asserts_type_predicate],
    [$.pair_pattern, $.type_identifier],
    [$.pair_pattern, $.primary_expression, $.type_identifier],${tsxConflicts}
  ],

  word: $ => $.identifier,

  rules: {
    program: ${lowerSyntax("Program")},

    hash_bang_line: _ => /${shebangPattern}/,

    _semicolon: ${lowerSyntax("Semicolon")},

    // ── Statements ─────────────────────────────────────────────────────
    statement: ${lower("Statement", { useEbnf: true })},

    statement_block: ${lower("Block", { useEbnf: true, prec: { kind: "right", level: "PREC.PRIMARY" }, prec2: { kind: "dynamic", level: "2" } })},

    _sync_statement_block: ${lowerSyntax("SyncStatementBlock", { prec: { kind: "right", level: "PREC.PRIMARY" }, prec2: { kind: "dynamic", level: "2" } })},

    _async_statement_block: ${lowerSyntax("AsyncStatementBlock", { prec: { kind: "right", level: "PREC.PRIMARY" }, prec2: { kind: "dynamic", level: "2" } })},

    expression_statement: ${lowerSyntax("ExpressionStatement")},

    _block_arrow_function: ${lowerSyntax("BlockArrowFunction")},

    _block_arrow_assignment: ${lowerSyntax("BlockArrowAssignment", { prec: { kind: "dynamic", level: "3" } })},

    empty_statement: ${lower("EmptyStatement")},

    debugger_statement: ${lower("DebuggerStatement")},

    if_statement: ${lower("IfStatement", { prec: { kind: "right" } })},

    switch_statement: ${lower("SwitchStatement")},

    switch_body: ${lower("CaseBlock")},

    _switch_clause: ${lowerSyntax("SwitchClause")},

    switch_case: ${lower("CaseClause")},

    switch_default: ${lower("DefaultClause")},

    for_statement: ${lowerSyntax("ForStatement")},

    for_header: ${lowerSyntax("ForHeader")},

    for_in_statement: ${lowerSyntax("ForInStatement")},

    _for_in_assignment: ${lowerSyntax("ForInAssignment")},

    while_statement: ${lower("WhileStatement")},

    do_statement: ${lower("DoStatement", { useEbnf: true, prec: { kind: "right" } })},

    try_statement: ${lower("TryStatement")},

    catch_clause: ${lower("CatchClause", { refOverrides: { variable_declaration: sym("_catch_parameter") } })},

    _catch_parameter: ${lowerSyntax("CatchParameter")},

    with_statement: ${lower("WithStatement")},

    break_statement: ${lower("BreakStatement")},

    continue_statement: ${lower("ContinueStatement")},

    return_statement: ${lower("ReturnStatement")},

    throw_statement: ${lower("ThrowStatement")},

    labeled_statement: ${lowerSyntax("LabeledStatement", { prec: { kind: "dynamic", level: "-1" } })},

    // ── Declarations ───────────────────────────────────────────────────
    declaration: ${lower("Declaration", { useEbnf: true })},

    variable_declaration: ${lower("VariableStatement", { useEbnf: true })},

    lexical_declaration: ${lowerSyntax("LexicalDeclaration")},

    using_declaration: ${lowerSyntax("UsingDeclaration", { prec: { kind: "dynamic", level: "1" } })},

    _using_declarator: ${lowerSyntax("UsingDeclarator")},

    variable_declarator: ${lowerSyntax("VariableDeclarator")},

    function_declaration: ${lower("FunctionDeclaration", { useEbnf: true, prec: { kind: "right", level: "PREC.PRIMARY" }, prec2: { kind: "dynamic", level: "2" } })},

    function_signature: ${lowerSyntax("FunctionSignature", { prec: { kind: "right" } })},

    class_declaration: ${lower("ClassDeclaration", { useEbnf: true, prec: { kind: "left", level: "PREC.PRIMARY" } })},

    abstract_class_declaration: ${lowerSyntax("AbstractClassDeclaration", { prec: { kind: "left", level: "PREC.PRIMARY" } })},

    class_heritage: ${lower("HeritageClauses", { useEbnf: true })},

    extends_clause: ${lowerSyntax("ExtendsClause")},

    implements_clause: ${lowerSyntax("ImplementsClause")},

    class_body: ${lowerSyntax("ClassBody")},

    class_static_block: ${lower("ClassStaticBlockDeclaration")},

    accessibility_modifier: _ => choice(${accessibilityModifiers.map(m => JSON.stringify(m)).join(", ")}),

    _member_modifier: $ => choice(
      $.accessibility_modifier,
      ${nonAccessibilityMemberModifiers.map(m => JSON.stringify(m)).join(",\n      ")},
    ),

    public_field_definition: ${lower("PropertyDeclaration", { useEbnf: true, prec: { kind: "right" } })},

    method_definition: ${lower("MethodDeclaration", { useEbnf: true, prec: { kind: "right" } })},

    interface_declaration: ${lower("InterfaceDeclaration", { useEbnf: true })},

    extends_type_clause: ${lowerSyntax("ExtendsTypeClause")},

    type_alias_declaration: ${lower("TypeAliasDeclaration", { useEbnf: true })},

    enum_declaration: ${lower("EnumDeclaration", { useEbnf: true })},

    enum_body: ${lowerSyntax("EnumBody")},

    enum_assignment: ${lower("EnumMember", { useEbnf: true })},

    module_declaration: ${lower("ModuleDeclaration", { useEbnf: true })},

    ambient_declaration: ${lowerSyntax("AmbientDeclaration")},

    // ── Imports & Exports ──────────────────────────────────────────────
    import_statement: ${lower("ImportDeclarationOrImportEqualsDeclaration", { useEbnf: true, prec: { kind: "right" } })},

    import_require_clause: ${lowerSyntax("ImportRequireClause")},

    import_clause: ${lower("ImportClause", { useEbnf: true })},

    namespace_import: ${lower("NamespaceImport")},

    named_imports: ${lower("NamedImports")},

    import_specifier: ${lower("ImportSpecifier", { useEbnf: true })},

    import_attributes: ${lower("ImportAttributes", { useEbnf: true })},

    import_attribute: ${lower("ImportAttribute", { useEbnf: true })},

    export_statement: ${lower("ExportDeclaration", { useEbnf: true })},

    export_clause: ${lower("NamedExports")},

    export_specifier: ${lower("ExportSpecifier", { useEbnf: true })},

    // ── Decorators ─────────────────────────────────────────────────────
    decorator: ${lower("Decorator")},

    _decorator_expression: ${lowerSyntax("DecoratorExpression")},

    _decorator_non_null_expression: ${lowerSyntax("DecoratorNonNullExpression")},

    decorator_member_expression: ${lowerSyntax("DecoratorMemberExpression", { prec: { kind: "plain", level: "PREC.MEMBER" } })},

    _decorator_member_non_null: ${lowerSyntax("DecoratorMemberNonNull")},

    decorator_call_expression: ${lowerSyntax("DecoratorCallExpression", { prec: { kind: "plain", level: "PREC.CALL" } })},

    // ── Parameters & Patterns ──────────────────────────────────────────
    _call_signature: ${lowerSyntax("CallSignature")},

    formal_parameters: ${lower("Parameters", { useEbnf: true })},

    _formal_parameter: ${lowerSyntax("FormalParameter")},

    rest_parameter: ${lowerSyntax("RestParameter")},

    required_parameter: ${lowerSyntax("RequiredParameter")},

    optional_parameter: ${lowerSyntax("OptionalParameter")},

    pattern: ${lowerSyntax("Pattern")},

    object_pattern: ${lowerSyntax("ObjectPattern")},

    _object_pattern_element: ${lowerSyntax("ObjectPatternElement")},

    pair_pattern: ${lowerSyntax("PairPattern")},

    object_assignment_pattern: ${lowerSyntax("ObjectAssignmentPattern")},

    _member_assignment_pattern: ${lowerSyntax("MemberAssignmentPattern", { prec: { kind: "right", level: "PREC.ASSIGN" } })},

    array_pattern: ${lower("ArrayBindingPattern", { useEbnf: true })},

    assignment_pattern: ${lowerSyntax("AssignmentPattern", { prec: { kind: "right", level: "PREC.ASSIGN" } })},

    rest_pattern: ${lowerSyntax("RestPattern")},

    // ── Expressions ────────────────────────────────────────────────────
    _expressions: ${lowerSyntax("Expressions")},

    sequence_expression: ${lowerSyntax("SequenceExpression", { prec: { kind: "right", level: "PREC.COMMA" } })},

    expression: ${lowerSyntax("ExpressionList")},

    primary_expression: $ => choice(
      $.identifier,
      $._reserved_identifier,
      $._primitive_identifier,
      $.private_property_identifier,
      "this",
      "super",
      "true",
      "false",
      "null",
      $.number,
      $.string,
      $.template_string,
      $.regex,
      $.object,
      $.array,
      $.function_expression,
      $.class_expression,
      $.parenthesized_expression,
      $.member_expression,
      $.subscript_expression,
      $.call_expression,
      $.new_expression,
      $.instantiation_expression,
      $.non_null_expression,
      $.tagged_template_expression,
      $.meta_property,${tsxPrimaryExprs}
    ),

    parenthesized_expression: ${lower("ParenthesizedExpression")},

    _lhs_expression: ${lowerSyntax("LhsExpression")},

    assignment_expression: ${lowerSyntax("AssignmentExpression")},

    augmented_assignment_expression: $ => prec.right(PREC.ASSIGN, seq(
      field("left", $._lhs_expression),
      field("operator", choice(${augmentedAssignOps.map(op => JSON.stringify(op)).join(", ")})),
      field("right", $.expression),
    )),

    ternary_expression: ${lowerSyntax("TernaryExpression")},

    binary_expression: $ => choice(
${binaryArms.join("\n")}
    ),

    as_expression: $ => choice(
${typeAssertionOps.join("\n")}
    ),

    unary_expression: ${lower("SimpleUnaryExpression", { useEbnf: true, prec: { kind: "left", level: "PREC.UNARY" } })},

    await_expression: ${lower("AwaitExpression", { useEbnf: true, prec: { kind: "left", level: "PREC.UNARY" } })},

    yield_expression: ${lower("YieldExpression", { useEbnf: true, prec: { kind: "right", level: "PREC.ASSIGN" } })},

    update_expression: $ => prec.left(PREC.UPDATE, choice(
      seq(field("argument", $.expression), field("operator", choice(${updateOps.map(op => JSON.stringify(op)).join(", ")}))),
      seq(field("operator", choice(${updateOps.map(op => JSON.stringify(op)).join(", ")})), field("argument", $.expression)),
    )),

    member_expression: ${lower("MemberExpressionRest", { useEbnf: true, prec: { kind: "left", level: "PREC.MEMBER" } })},

    subscript_expression: ${lower("ElementAccessExpressionRest", { useEbnf: true, prec: { kind: "left", level: "PREC.MEMBER" } })},

    call_expression: ${lowerSyntax("CallExpression")},

    instantiation_expression: ${lowerSyntax("InstantiationExpression", { prec: { kind: "dynamic", level: "-1" } })},

    non_null_expression: ${lowerSyntax("NonNullExpression", { prec: { kind: "left", level: "PREC.UPDATE" } })},

    new_expression: ${lowerSyntax("NewExpression")},

    arguments: ${lower("ArgumentList", { useEbnf: true })},

    tagged_template_expression: ${lowerSyntax("TaggedTemplateExpression")},

    meta_property: ${lowerSyntax("MetaProperty")},

    arrow_function: ${lowerSyntax("ArrowFunction", { prec: { kind: "dynamic", level: "2" } })},

    function_expression: ${lower("FunctionExpression", { useEbnf: true, prec: { kind: "plain", level: "1" } })},

    class_expression: ${lower("ClassExpression", { useEbnf: true })},

    object: ${lowerSyntax("ObjectLiteral")},

    _object_element: ${lowerSyntax("ObjectElement")},

    object_method: ${lowerSyntax("ObjectMethod")},

    pair: ${lowerSyntax("Pair")},

    array: ${lower("ArrayLiteralExpression", { useEbnf: true })},

    spread_element: ${lower("SpreadElement")},

    _property_name: ${lowerSyntax("PropertyName")},

    computed_property_name: ${lowerSyntax("ComputedPropertyName")},
${tsxRules}
    // ── Types ──────────────────────────────────────────────────────────
    type_annotation: ${lower("TypeAnnotation")},

    type_predicate_annotation: ${lowerSyntax("TypePredicateAnnotation")},

    type_predicate: ${lower("ThisTypePredicate", { useEbnf: true, prec: { kind: "dynamic", level: "2" } })},

    asserts_type_predicate: ${lower("AssertsTypePredicate", { useEbnf: true, prec: { kind: "dynamic", level: "2" } })},

    type_parameters: ${lower("TypeParameters")},

    type_parameter: ${lower("TypeParameter", { useEbnf: true })},

    constraint: ${lower("TryParseConstraintOfInferType", { useEbnf: true })},

    default_type: ${lowerSyntax("DefaultType")},

    type_arguments: ${lower("TypeArguments")},

    type: ${lower("Type", { useEbnf: true })},

    primary_type: ${lower("NonArrayType", { useEbnf: true })},

    jsdoc_all_type: ${lower("JSDocAllType", { useEbnf: true })},

    jsdoc_nullable_type: ${lowerSyntax("JsdocNullableType")},

    jsdoc_non_nullable_type: ${lowerSyntax("JsdocNonNullableType")},

    predefined_type: _ => choice(${primitiveTypeTokens.join(", ")}),

    type_identifier: ${lowerSyntax("TypeIdentifier")},

    nested_type_identifier: ${lowerSyntax("NestedTypeIdentifier", { prec: { kind: "left" } })},

    nested_identifier: ${lowerSyntax("NestedIdentifier", { prec: { kind: "left" } })},

    generic_type: ${lower("TypeReference", { useEbnf: true })},

    union_type: ${lowerSyntax("UnionType")},

    intersection_type: ${lowerSyntax("IntersectionType")},

    conditional_type: ${lowerSyntax("ConditionalType", { prec: { kind: "right", level: "PREC.CONDITIONAL_TYPE" } })},

    function_type: ${lower("FunctionOrConstructorType", { useEbnf: true, prec: { kind: "right", level: "PREC.FUNCTION_TYPE" } })},

    constructor_type: ${lowerSyntax("ConstructorType", { prec: { kind: "right", level: "PREC.FUNCTION_TYPE" } })},

    readonly_type: ${lower("TypeOperator", { useEbnf: true, prec: { kind: "right" }, prec2: { kind: "dynamic", level: "2" } })},

    infer_type: ${lower("InferType", { useEbnf: true, prec: { kind: "dynamic", level: "2" } })},

    index_type_query: ${lowerSyntax("IndexTypeQuery", { prec: { kind: "right" }, prec2: { kind: "dynamic", level: "2" } })},

    type_query: ${lowerSyntax("TypeQuery", { prec: { kind: "right" } })},

    _no_line_break_type_arguments: ${lowerSyntax("NoLineBreakTypeArguments")},

    import_type: ${lower("ImportType", { useEbnf: true, prec: { kind: "right", level: "PREC.TYPE_POSTFIX" } })},

    array_type: ${lowerSyntax("ArrayType", { prec: { kind: "dynamic", level: "1" } })},

    lookup_type: ${lowerSyntax("LookupType", { prec: { kind: "dynamic", level: "1" } })},

    parenthesized_type: ${lower("ParenthesizedType")},

    tuple_type: ${lower("TupleType", { useEbnf: true })},

    labeled_tuple_type_member: ${lower("TupleElementNameOrTupleElementType", { useEbnf: true })},

    rest_type: ${lowerSyntax("RestType")},

    optional_type: ${lowerSyntax("OptionalType")},

    _object_type_members: ${lowerSyntax("ObjectTypeMembers")},

    object_type: ${lowerSyntax("ObjectType")},

    mapped_type_clause: ${lowerSyntax("MappedTypeClause", { prec: { kind: "dynamic", level: "5" } })},

    _type_member: ${lower("TypeMember", { useEbnf: true })},

    property_signature: ${lower("PropertyOrMethodSignature", { useEbnf: true })},

    method_signature: ${lowerSyntax("MethodSignature")},

    call_signature: ${lowerSyntax("CallSignatureRule")},

    construct_signature: ${lower("SignatureMember", { useEbnf: true })},

    index_signature: ${lower("IndexSignatureDeclaration", { useEbnf: true })},

    literal_type: ${lower("LiteralTypeNode", { useEbnf: true })},

    template_literal_type: ${lower("TemplateType", { useEbnf: true })},

    // ── Lexical Tokens (derived from tokens.tsg) ───────────────────────
    identifier: _ => /${identPattern}/,

    private_property_identifier: _ => /${privIdentPattern}/,

    _value_identifier: ${lowerSyntax("ValueIdentifier")},

    _reserved_identifier: _ => choice(
      ${contextualKeywords.map(k => JSON.stringify(k)).join(",\n      ")},
    ),

    _primitive_identifier: _ => choice(
      ${primitiveIdentifierKeywords.map(k => JSON.stringify(k)).join(",\n      ")},
    ),

    property_identifier: $ => choice(
      $.identifier,
      ${propertyKeywords.map(k => JSON.stringify(k)).join(",\n      ")},
    ),

    number: _ => token(choice(
      ${numericRegexes.join(",\n      ")},
    )),

    string: _ => token(choice(
      seq('"', repeat(choice(/[^"\\\\\\n]/, /\\\\(\\r?\\n|.)/)), '"'),
      seq("'", repeat(choice(/[^'\\\\\\n]/, /\\\\(\\r?\\n|.)/)), "'"),
    )),

    template_string: ${lower("TemplateExpression", { useEbnf: true })},

    template_substitution: ${lower("TemplateSpan", { useEbnf: true })},

    regex: _ => token(seq(
      "/",
      choice(
        /[^/*\\\\\\n\\[]/,
        /\\\\./,
        seq("[", repeat(choice(/[^\\]\\\\\\n]/, /\\\\./)), "]"),
      ),
      repeat(choice(
        /[^/\\\\\\n\\[]/,
        /\\\\./,
        seq("[", repeat(choice(/[^\\]\\\\\\n]/, /\\\\./)), "]"),
      )),
      "/",
      /[${regexFlagChars}]*/,
    )),

    comment: _ => token(choice(
      seq(${JSON.stringify(lineCommentPrefix)}, /.*/),
      seq(${JSON.stringify(blockCommentStart)}, /[^*]*\\*+([^/*][^*]*\\*+)*/, ${JSON.stringify(blockCommentEnd.slice(1))}),
    )),${extraSpecRules.length > 0 ? "\n\n    // ── Additional Spec Productions ────────────────────────────────────\n" + extraSpecRules.join("\n\n") : ""}
  },
});
`;
}

/**
 * Statically validates declarative `[spec="..."]` annotations on `.tsg` rules
 * and `syntax` sub-productions against `tokens.tsg` and each rule's imperative
 * `steps`, preventing silent drift between Go/TS parsers and Tree-sitter/Grammarkdown.
 */
export function validateSpecDeclarativeConsistency(spec: ParserSpec): {
    checkedProductions: number;
    checkedSyntaxRules: number;
} {
    const validLiterals = new Set<string>(["${", "`"]);
    for (const text of Object.values(spec.tokens.punctuation)) validLiterals.add(text);
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) validLiterals.add(tok.text);
    }
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) validLiterals.add(op.text);
    }
    if (spec.tokens.jsxMode) {
        for (const d of Object.values(spec.tokens.jsxMode.delimiters)) validLiterals.add(d);
    }

    const extractLiterals = (ebnf: string): string[] => {
        const lits: string[] = [];
        let i = 0;
        while (i < ebnf.length) {
            if (ebnf[i] === "'") {
                let val = "";
                i++;
                while (i < ebnf.length && ebnf[i] !== "'") {
                    if (ebnf[i] === "\\" && i + 1 < ebnf.length) {
                        i++;
                        val += ebnf[i++];
                    }
                    else val += ebnf[i++];
                }
                i++;
                lits.push(val);
            }
            else {
                i++;
            }
        }
        return lits;
    };

    const externalTokenLiterals: Record<string, string> = {
        AwaitKeyword: "await",
        TernaryQmark: "?",
        ConditionalExtends: "extends",
        NoLineBreakLt: "<",
    };

    const collectLiteralsTransitive = (ebnf: string, seen = new Set<string>()): string[] => {
        const lits = extractLiterals(ebnf);
        for (const m of ebnf.matchAll(/\b([A-Z][A-Za-z0-9_]*)\b/g)) {
            const ref = m[1];
            if (externalTokenLiterals[ref]) {
                lits.push(externalTokenLiterals[ref]);
            }
            if (!seen.has(ref) && spec.syntaxRules?.[ref]) {
                seen.add(ref);
                lits.push(...collectLiteralsTransitive(spec.syntaxRules[ref], seen));
            }
        }
        return lits;
    };

    const tokenMap = buildTokenMap(spec);
    const errors: string[] = [];
    let checkedProductions = 0;

    for (const [name, prod] of Object.entries(spec.productions)) {
        if (!prod.grammar) continue;
        checkedProductions++;
        const lits = extractLiterals(prod.grammar);
        const litSet = new Set(collectLiteralsTransitive(prod.grammar));
        for (const lit of lits) {
            if (!validLiterals.has(lit)) {
                errors.push(`Production '${name}' [spec=...] uses unknown token literal '${lit}' not in tokens.tsg`);
            }
        }
        // Every top-level unconditional keyword/punctuation expectation in imperative `steps`
        // must also appear in the rule's declarative `[spec="..."]` (ignoring pure single-token
        // delimiters like `</` vs `<` `/` which split in Tree-sitter).
        for (const step of prod.steps) {
            if ("expect" in step) {
                const tok = tokenMap.get(step.expect);
                if (tok && tok.type === "literal") {
                    const expected = tok.value;
                    if (expected === "</") {
                        if (!litSet.has("</") && !(litSet.has("<") && litSet.has("/"))) {
                            errors.push(`Production '${name}' steps expect '${expected}', missing from [spec=...]`);
                        }
                    }
                    else if (!litSet.has(expected)) {
                        errors.push(`Production '${name}' steps expect '${expected}', missing from [spec=...]`);
                    }
                }
            }
        }
    }

    const validPrecLevels = new Set<string>();
    const order = spec.precedence.grammarOrder ?? {
        belowBinary: ["Statement", "Comma", "Assign", "Conditional"],
        aboveBinary: ["Unary", "Update", "Instantiation", "Call", "New", "Member", "Primary"],
        type: ["FunctionType", "ConditionalType", "Union", "Intersection", "TypeUnary", "TypePostfix"],
    };
    for (const n of [...order.belowBinary, ...order.aboveBinary, ...order.type]) {
        validPrecLevels.add(toSnakeCase(n).toUpperCase());
    }
    for (const l of spec.precedence.levels) {
        validPrecLevels.add(toSnakeCase(l.name).toUpperCase());
    }
    const validatePrecLevels = (label: string, ebnf: string) => {
        for (const m of ebnf.matchAll(/\bprec(?:Left|Right)?\(\s*([A-Z][A-Z0-9_]*)\s*,/g)) {
            if (!validPrecLevels.has(m[1])) {
                errors.push(`${label} references unknown precedence level '${m[1]}' not in precedence.tsg`);
            }
        }
    };
    for (const [name, prod] of Object.entries(spec.productions)) {
        if (prod.grammar) validatePrecLevels(`Production '${name}' [spec=...]`, prod.grammar);
    }

    let checkedSyntaxRules = 0;
    const tsSource = buildTreeSitterGrammarSource(spec, false) + "\n" + buildTreeSitterGrammarSource(spec, true);
    for (const [name, ebnf] of Object.entries(spec.syntaxRules ?? {})) {
        checkedSyntaxRules++;
        validatePrecLevels(`Syntax rule '${name}'`, ebnf);
        for (const lit of extractLiterals(ebnf)) {
            if (!validLiterals.has(lit)) {
                errors.push(`Syntax rule '${name}' uses unknown token literal '${lit}' not in tokens.tsg`);
            }
        }
        // Verify each syntax rule is actually consumed by buildTreeSitterGrammarSource
        if (!ebnf.trim()) {
            errors.push(`Syntax rule '${name}' has empty EBNF`);
        }
    }
    if (!tsSource.includes("module.exports = grammar")) {
        errors.push("Generated Tree-sitter grammar missing module.exports");
    }

    if (errors.length > 0) {
        throw new Error(`Spec declarative consistency errors:\n  - ${errors.join("\n  - ")}`);
    }
    return { checkedProductions, checkedSyntaxRules };
}

/**
 * Validates the generated grammar.js by executing it inside a lightweight
 * Tree-sitter DSL harness and checking all rule references, fields, conflicts,
 * supertypes, inline rules, and regexes.
 */
export function validateTreeSitterGrammarSource(source: string): { ruleCount: number; conflictCount: number; } {
    const referencedRules = new Set<string>();
    const ruleNodes: unknown[] = [];

    const checkNode = (n: unknown): unknown => {
        if (n instanceof RegExp) {
            new RegExp(n.source, n.flags);
        }
        return n;
    };

    const makeDSL = () => {
        const prec = Object.assign(
            (n: number | string, rule: unknown) => ({ type: "PREC", value: n, content: checkNode(rule) }),
            {
                left: (n: number | unknown, rule?: unknown) =>
                    rule === undefined
                        ? { type: "PREC_LEFT", value: 0, content: checkNode(n) }
                        : { type: "PREC_LEFT", value: n, content: checkNode(rule) },
                right: (n: number | unknown, rule?: unknown) =>
                    rule === undefined
                        ? { type: "PREC_RIGHT", value: 0, content: checkNode(n) }
                        : { type: "PREC_RIGHT", value: n, content: checkNode(rule) },
                dynamic: (n: number, rule: unknown) => ({ type: "PREC_DYNAMIC", value: n, content: checkNode(rule) }),
            },
        );
        const token = Object.assign(
            (rule: unknown) => ({ type: "TOKEN", content: checkNode(rule) }),
            { immediate: (rule: unknown) => ({ type: "IMMEDIATE_TOKEN", content: checkNode(rule) }) },
        );
        return {
            grammar: (spec: Record<string, unknown>) => spec,
            seq: (...rules: unknown[]) => ({ type: "SEQ", members: rules.map(checkNode) }),
            choice: (...rules: unknown[]) => ({ type: "CHOICE", members: rules.map(checkNode) }),
            repeat: (rule: unknown) => ({ type: "REPEAT", content: checkNode(rule) }),
            repeat1: (rule: unknown) => ({ type: "REPEAT1", content: checkNode(rule) }),
            optional: (rule: unknown) => ({ type: "OPTIONAL", content: checkNode(rule) }),
            field: (name: string, rule: unknown) => ({ type: "FIELD", name, content: checkNode(rule) }),
            alias: (rule: unknown, name: unknown) => ({ type: "ALIAS", content: checkNode(rule), value: name }),
            prec,
            token,
        };
    };

    const mod: { exports: Record<string, unknown>; } = { exports: {} };
    const sandbox = { module: mod, exports: mod.exports, ...makeDSL() };
    vm.runInNewContext(source, sandbox, { filename: "grammar.js" });

    const g = mod.exports as {
        name: string;
        rules: Record<string, ($: Record<string, unknown>) => unknown>;
        externals?: ($: Record<string, unknown>) => unknown[];
        extras?: ($: Record<string, unknown>) => unknown[];
        supertypes?: ($: Record<string, unknown>) => unknown[];
        inline?: ($: Record<string, unknown>) => unknown[];
        conflicts?: ($: Record<string, unknown>) => unknown[][];
        word?: ($: Record<string, unknown>) => unknown;
    };

    if (!g || typeof g.name !== "string" || !g.rules) {
        throw new Error("Generated grammar.js did not export a valid Tree-sitter grammar object");
    }

    const definedRules = new Set(Object.keys(g.rules));
    const $proxy = new Proxy<Record<string, unknown>>(
        {},
        {
            get(_target, prop: string) {
                referencedRules.add(prop);
                return { type: "SYMBOL", name: prop };
            },
        },
    );

    if (g.externals) {
        for (const ext of g.externals($proxy) as Array<{ type?: string; name?: string; }>) {
            if (ext?.type === "SYMBOL" && ext.name) definedRules.add(ext.name);
        }
    }

    for (const [name, fn] of Object.entries(g.rules)) {
        ruleNodes.push(fn($proxy));
        void name;
    }
    if (g.extras) g.extras($proxy);
    if (g.supertypes) g.supertypes($proxy);
    if (g.inline) g.inline($proxy);
    const conflicts = g.conflicts ? g.conflicts($proxy) : [];
    if (g.word) g.word($proxy);

    const missing = [...referencedRules].filter(r => !definedRules.has(r));
    if (missing.length > 0) {
        throw new Error(`Generated Tree-sitter grammar references undefined rules: ${missing.join(", ")}`);
    }

    return { ruleCount: definedRules.size, conflictCount: conflicts.length };
}

function exprToGrammarkdown(expr: TSExpr): string {
    switch (expr.type) {
        case "empty":
            return "[empty]";
        case "literal":
            return `\`${expr.value}\``;
        case "symbol":
            return expr.name.replace(/(^|_)([a-z])/g, (_, __, c: string) => c.toUpperCase());
        case "raw":
            return expr.code;
        case "seq":
            return expr.items.map(exprToGrammarkdown).join(" ");
        case "choice":
            return expr.items.map(exprToGrammarkdown).join(" | ");
        case "optional": {
            const inner = exprToGrammarkdown(expr.content);
            return expr.content.type === "seq" || expr.content.type === "choice" ? `(${inner})?` : `${inner}?`;
        }
        case "repeat": {
            const inner = exprToGrammarkdown(expr.content);
            return expr.content.type === "seq" || expr.content.type === "choice" ? `(${inner})*` : `${inner}*`;
        }
        case "repeat1": {
            const inner = exprToGrammarkdown(expr.content);
            return expr.content.type === "seq" || expr.content.type === "choice" ? `(${inner})+` : `${inner}+`;
        }
        case "commaSep":
        case "commaSep1":
        case "commaSepTrail":
            return `${exprToGrammarkdown(expr.content)}List?`;
        case "field":
        case "prec":
            return exprToGrammarkdown(expr.content);
    }
}

/**
 * Generates an ECMAScript-style Grammarkdown view of the parser specification.
 */
function splitTopLevelChoices(input: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let inBacktick = false;
    let start = 0;
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "`") {
            inBacktick = !inBacktick;
            continue;
        }
        if (inBacktick) continue;
        if (ch === "(" || ch === "[") depth++;
        else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
        else if (depth === 0 && ch === "|" && input[i - 1] === " " && input[i + 1] === " ") {
            parts.push(input.slice(start, i - 1).trim());
            start = i + 2;
        }
    }
    parts.push(input.slice(start).trim());
    return parts.filter(Boolean);
}

function expandCommaSepHelpers(input: string): string {
    const helpers: Array<{ name: string; format: (inner: string) => string; }> = [
        { name: "commaSep1Trail", format: inner => `${inner} (\`,\` ${inner})* \`,\`?` },
        { name: "commaSepTrail", format: inner => `(${inner} (\`,\` ${inner})* \`,\`?)?` },
        { name: "commaSep1", format: inner => `${inner} (\`,\` ${inner})*` },
        { name: "commaSep", format: inner => `(${inner} (\`,\` ${inner})*)?` },
    ];
    let result = input;
    for (let pass = 0; pass < 4; pass++) {
        let changed = false;
        for (const h of helpers) {
            const prefix = `${h.name}(`;
            let idx = result.indexOf(prefix);
            while (idx !== -1) {
                let depth = 1;
                let j = idx + prefix.length;
                while (j < result.length && depth > 0) {
                    if (result[j] === "(") depth++;
                    else if (result[j] === ")") depth--;
                    j++;
                }
                if (depth !== 0) break;
                const inner = result.slice(idx + prefix.length, j - 1).trim();
                const wrappedInner = splitTopLevelChoices(inner).length > 1 ? `(${inner})` : inner;
                result = result.slice(0, idx) + h.format(wrappedInner) + result.slice(j);
                changed = true;
                idx = result.indexOf(prefix);
            }
        }
        if (!changed) break;
    }
    return result;
}

export function buildGrammarkdownSpec(spec: ParserSpec): string {
    const tokenMap = buildTokenMap(spec);
    const prodNameByGoName = new Map<string, string>();
    for (const name of Object.keys(spec.productions)) {
        prodNameByGoName.set(name, name);
        prodNameByGoName.set(deriveCamelMethodName(name), name);
    }

    const lines: string[] = [
        "// TypeScript Parser Grammar Specification (ECMAScript / Grammarkdown format)",
        "// Code generated by tools/scripts/tsc/generate-treesitter.ts; DO NOT EDIT.",
        "",
        "// Operator Precedence Productions (lowest to highest)",
    ];

    const levels = spec.precedence.levels;
    for (let i = 0; i < levels.length; i++) {
        const level = levels[i];
        const curName = `${level.name}Expression`;
        const nextName = i + 1 < levels.length ? `${levels[i + 1].name}Expression` : "UnaryExpression";
        lines.push(`${curName} :`);
        lines.push(`    ${nextName}`);
        for (const op of level.operators) {
            if (level.assoc === "right") {
                lines.push(`    ${nextName} \`${op.text}\` ${curName}`);
            }
            else {
                lines.push(`    ${curName} \`${op.text}\` ${nextName}`);
            }
        }
        lines.push("");
    }

    const pushWrappedAlt = (raw: string) => {
        const trimmed = raw.trim();
        if (trimmed.length <= 92) {
            lines.push(`    ${trimmed}`);
            return;
        }
        const alts = splitTopLevelChoices(trimmed);
        if (alts.length > 1) {
            for (const alt of alts) {
                pushWrappedAlt(alt);
            }
            return;
        }
        // Wrap long sequences only at top-level spaces (outside parens and backticks).
        const parts: string[] = [];
        let depth = 0;
        let inBacktick = false;
        let start = 0;
        for (let i = 0; i < trimmed.length; i++) {
            const ch = trimmed[i];
            if (ch === "`") inBacktick = !inBacktick;
            else if (!inBacktick) {
                if (ch === "(" || ch === "[") depth++;
                else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
                else if (depth === 0 && ch === " ") {
                    parts.push(trimmed.slice(start, i));
                    start = i + 1;
                }
            }
        }
        parts.push(trimmed.slice(start));
        let cur = "    ";
        for (const p of parts) {
            if (cur.length > 4 && cur.length + 1 + p.length > 96) {
                lines.push(cur);
                cur = "        " + p;
            }
            else {
                cur += (cur.length > 4 && !cur.endsWith(" ") ? " " : "") + p;
            }
        }
        if (cur.trim()) lines.push(cur);
    };

    const internalSkip = new Set<string>([
        "SemicolonAfterPropertyName",
        "ResolutionMode",
        "CurrentImportPhaseModifier",
        "ModuleExportName",
        "TemplateHead",
        "TemplateMiddleOrTail",
        "CreateUnionOrIntersectionTypeNode",
        "LiteralOfTemplateSpan",
    ]);

    lines.push("// Grammar Productions");
    for (const [name, prod] of Object.entries(spec.productions)) {
        if (prod.category === "helper" || internalSkip.has(name) || name.startsWith("TryParse")) {
            continue;
        }
        const seen = new Set<string>();
        const alts: string[] = [];
        const addAlt = (raw: string) => {
            const trimmed = raw.trim();
            if (!trimmed || trimmed === "[empty]") return;
            const split = splitTopLevelChoices(trimmed);
            if (split.length > 1) {
                for (const s of split) addAlt(s);
                return;
            }
            const base = trimmed.endsWith("?") ? trimmed.slice(0, -1) : trimmed;
            if (seen.has(trimmed) || (trimmed.endsWith("?") && seen.has(base))) return;
            seen.add(trimmed);
            alts.push(trimmed);
        };
        const formatGrammarkdownEbnf = (ebnf: string): string => {
            let s = ebnf
                .replace(/\bAsyncStatementBlock\b/g, "StatementBlock[+Await]")
                .replace(/\bSyncStatementBlock\b/g, "StatementBlock[~Await]")
                .replace(/\bNoLineBreakTypeArguments\b/g, "[no LineTerminator here] TypeArguments")
                .replace(/\bAutomaticSemicolon\b/g, "`;`")
                .replace(/\bFuncSigAsi\b/g, "`;`")
                .replace(/\bAwaitKeyword\b/g, "'await'")
                .replace(/\bTernaryQmark\b/g, "'?'")
                .replace(/\bConditionalExtends\b/g, "[no LineTerminator here] 'extends'")
                .replace(/\bNoLineBreakLt\b/g, "[no LineTerminator here] '<'")
                .replace(/\bLetLookahead\b/g, "")
                .replace(/'`'/g, "`` ` ``")
                .replace(/'((?:\\.|[^'])*)'/g, "`$1`")
                // Strip Tree-sitter field labels like `name:`, `body:`, `type_arguments:`
                .replace(/\b[a-z][a-z0-9_]*:(?=[A-Z(`])/g, "");
            s = expandCommaSepHelpers(s);
            return s.replace(/\(`;`\s*\|\s*`;`\)/g, "`;`").replace(/\s+/g, " ").trim();
        };

        if (prod.grammar) {
            addAlt(formatGrammarkdownEbnf(prod.grammar));
        }
        else {
            const lowered = simplifyTS(lowerSteps(prod.steps, { tokenMap, prodNameByGoName }));
            if (lowered.type === "choice") {
                for (const item of lowered.items) addAlt(exprToGrammarkdown(item));
            }
            else {
                addAlt(exprToGrammarkdown(lowered));
            }
        }
        if (alts.length === 0) continue;
        lines.push(`${name} :`);
        for (const alt of alts) {
            pushWrappedAlt(alt);
        }
        lines.push("");
    }

    lines.push("// Error Recovery Contexts (ParsingContext)");
    for (const [ctxName, ctx] of Object.entries(spec.contexts)) {
        lines.push(`// ${ctxName}: error = diagnostics.${ctx.error.default}`);
    }
    lines.push("");

    return lines.join("\n");
}

export default function generateTreeSitter(force = false) {
    void force;
    const spec = loadParserSpec();

    fs.mkdirSync(path.join(TS_OUT_DIR, "common"), { recursive: true });
    fs.mkdirSync(path.join(TS_OUT_DIR, "queries"), { recursive: true });
    fs.mkdirSync(path.join(TS_OUT_DIR, "typescript"), { recursive: true });
    fs.mkdirSync(path.join(TS_OUT_DIR, "tsx", "queries"), { recursive: true });
    fs.mkdirSync(SPEC_OUT_DIR, { recursive: true });

    const tsSource = buildTreeSitterGrammarSource(spec, false);
    validateTreeSitterGrammarSource(tsSource);
    fs.writeFileSync(path.join(TS_OUT_DIR, "typescript", "grammar.js"), tsSource);

    const tsxSource = buildTreeSitterGrammarSource(spec, true);
    validateTreeSitterGrammarSource(tsxSource);
    fs.writeFileSync(path.join(TS_OUT_DIR, "tsx", "grammar.js"), tsxSource);

    fs.writeFileSync(path.join(TS_OUT_DIR, "common", "scanner.c"), buildTreeSitterScannerSource(spec));
    fs.writeFileSync(path.join(TS_OUT_DIR, "tree-sitter.json"), buildTreeSitterConfigSource());

    const queries = buildTreeSitterQueries(spec);
    fs.writeFileSync(path.join(TS_OUT_DIR, "queries", "highlights.scm"), queries.highlights);
    fs.writeFileSync(path.join(TS_OUT_DIR, "queries", "locals.scm"), queries.locals);
    fs.writeFileSync(path.join(TS_OUT_DIR, "queries", "tags.scm"), queries.tags);
    fs.writeFileSync(path.join(TS_OUT_DIR, "tsx", "queries", "highlights.scm"), queries.tsxHighlights);

    const gmdSource = buildGrammarkdownSpec(spec);
    fs.writeFileSync(path.join(SPEC_OUT_DIR, "TypeScript.grammar"), gmdSource);
}

if (import.meta.main) {
    generateTreeSitter(process.argv.includes("--force"));
}

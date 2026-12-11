import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    describe,
    it,
} from "node:test";
import { fileURLToPath } from "node:url";
import { buildGoParserSource } from "./generate-go-parser.ts";
import {
    buildTextMateGrammar,
    type TmGrammar,
    type TmPattern,
} from "./generate-textmate.ts";
import {
    buildGrammarkdownSpec,
    buildTreeSitterConfigSource,
    buildTreeSitterGrammarSource,
    buildTreeSitterQueries,
    buildTreeSitterScannerSource,
    validateSpecDeclarativeConsistency,
    validateTreeSitterGrammarSource,
} from "./generate-treesitter.ts";
import {
    loadParserSpec,
    type ParserSpec,
} from "./parser-schema.ts";

describe("parser specification and generators", () => {
    const spec = loadParserSpec();

    it("loads and cross-validates against ast.json", () => {
        assert.equal(Object.keys(spec.contexts).length, 26);
        assert.equal(spec.precedence.levels.length, 12);
        assert.ok(Object.keys(spec.predicates).length >= 29);
        assert.ok(Object.keys(spec.productions).length >= 95);
        const consistency = validateSpecDeclarativeConsistency(spec);
        assert.ok(consistency.checkedProductions >= 70, `expected >= 70 [spec=...] productions, got ${consistency.checkedProductions}`);
        assert.ok(consistency.checkedSyntaxRules >= 50, `expected >= 50 syntax rules, got ${consistency.checkedSyntaxRules}`);
    });

    it("generates valid TextMate grammars for TypeScript and TSX", () => {
        const ts = buildTextMateGrammar(spec, false);
        const tsx = buildTextMateGrammar(spec, true);

        assert.equal(ts.scopeName, "source.ts");
        assert.equal(tsx.scopeName, "source.tsx");
        assert.ok(!("jsx" in ts.repository));
        assert.ok("jsx" in tsx.repository);

        // Verify generated operator regexes match multi-character operators before single-character prefixes
        const opPatterns = ts.repository.operators.patterns ?? [];
        const matchOp = (s: string) => opPatterns.find(p => p.match && new RegExp(`^(?:${p.match})$`).test(s));
        assert.ok(matchOp(">>>="), "matches >>>=");
        assert.ok(matchOp("??="), "matches ??=");
        assert.ok(matchOp("==="), "matches ===");
        assert.ok(matchOp("=>"), "matches =>");
    });

    it("generates valid Tree-sitter grammars and scanner verified by the DSL harness", () => {
        const tsSource = buildTreeSitterGrammarSource(spec, false);
        const tsxSource = buildTreeSitterGrammarSource(spec, true);
        const tsResult = validateTreeSitterGrammarSource(tsSource);
        const tsxResult = validateTreeSitterGrammarSource(tsxSource);

        assert.ok(tsResult.ruleCount >= 90, `expected >= 90 TS Tree-sitter rules, got ${tsResult.ruleCount}`);
        assert.ok(tsxResult.ruleCount >= 95, `expected >= 95 TSX Tree-sitter rules, got ${tsxResult.ruleCount}`);
        assert.ok(tsSource.includes("binary_expression:"), "includes precedence-driven binary_expression");
        assert.ok(tsSource.includes("type_assertion:"), "TS dialect includes angle-bracket type_assertion");
        assert.ok(!tsSource.includes("jsx_element:"), "TS dialect excludes JSX rules");
        assert.ok(tsxSource.includes("jsx_element:"), "TSX dialect includes JSX rules");
        assert.ok(!tsxSource.includes("type_assertion:"), "TSX dialect excludes angle-bracket type_assertion");

        const scanner = buildTreeSitterScannerSource();
        assert.ok(scanner.includes("tree_sitter_typescript_external_scanner_scan"), "scanner exports TypeScript entry point");
        assert.ok(scanner.includes("tree_sitter_tsx_external_scanner_scan"), "scanner exports TSX entry point");

        const config = JSON.parse(buildTreeSitterConfigSource()) as { grammars: Array<{ name: string; highlights?: string | string[]; locals?: string; tags?: string; }>; };
        assert.deepEqual(config.grammars.map(g => g.name), ["typescript", "tsx"]);
        assert.equal(config.grammars[0].highlights, "queries/highlights.scm");
        assert.equal(config.grammars[0].locals, "queries/locals.scm");
        assert.equal(config.grammars[0].tags, "queries/tags.scm");

        const queries = buildTreeSitterQueries(spec);
        assert.ok(queries.highlights.includes("@keyword.control"), "highlights query captures control keywords");
        assert.ok(queries.highlights.includes('"defer"'), "highlights query includes TS 7 keywords from tokens.tsg");
        assert.ok(queries.tsxHighlights.includes("@tag"), "TSX highlights query captures JSX tags");
        assert.ok(queries.locals.includes("@local.scope"), "locals query defines scopes");
        assert.ok(queries.tags.includes("@definition.function"), "tags query captures function definitions");
    });

    it("generates an ECMAScript-style Grammarkdown specification", () => {
        const gmd = buildGrammarkdownSpec(spec);
        assert.ok(gmd.includes("CoalesceExpression :"));
        assert.ok(gmd.includes("ExponentiationExpression :"));
        assert.ok(gmd.includes("Statement :"));
        assert.ok(gmd.includes("Type :"));
        assert.ok(gmd.includes("Expression :"));
        assert.ok(gmd.includes("SourceElements"));
        assert.ok(!gmd.includes("commaSep"), "should not leak Tree-sitter commaSep helpers");
        assert.ok(!gmd.includes("FuncSigAsi"), "should not leak Tree-sitter FuncSigAsi helper");
        assert.ok(!gmd.includes("[empty]"), "should not emit empty internal helper productions");

        // Every production line must have balanced parentheses outside backtick literals
        for (const line of gmd.split("\n")) {
            if (line.startsWith("//")) continue;
            let depth = 0;
            let inBt = false;
            for (let i = 0; i < line.length; i++) {
                const ch = line[i];
                if (ch === "`") inBt = !inBt;
                else if (!inBt) {
                    if (ch === "(") depth++;
                    else if (ch === ")") depth--;
                    assert.ok(depth >= 0, `unbalanced ')' in Grammarkdown line: ${line}`);
                }
            }
            assert.equal(depth, 0, `unbalanced '(' in Grammarkdown line: ${line}`);
        }
    });

    it("propagates a new spec production to Go, Tree-sitter, TextMate, and Grammarkdown", () => {
        const extended: ParserSpec = {
            ...spec,
            productions: {
                ...spec.productions,
                RecordDeclaration: {
                    returnType: { kind: "named", name: "Node" },
                    pos: true,
                    steps: [
                        { expect: "RecordKeyword" },
                        { ref: "BindingIdentifier", bind: "name" },
                        { bracketed: { open: "OpenBraceToken", close: "CloseBraceToken", body: [{ ref: "ObjectTypeMembers", bind: "members" }] } },
                        { return: { kind: "ident", name: "name" } },
                    ],
                },
            },
        };

        const goSrc = buildGoParserSource(extended);
        assert.ok(goSrc.includes("func (p *Parser) parseRecordDeclaration() *ast.Node"), "Go parser method generated");

        const tsSrc = buildTreeSitterGrammarSource(extended, false);
        validateTreeSitterGrammarSource(tsSrc);
        assert.ok(tsSrc.includes(`Spec coverage: ${Object.keys(extended.productions).length} productions`), "Tree-sitter grammar tracks spec coverage");
        assert.ok(tsSrc.includes("record_declaration:"), "Tree-sitter grammar lowers new spec production into a rule");
        assert.ok(tsSrc.includes('"record"'), "Tree-sitter grammar includes new production keyword");

        const tm = buildTextMateGrammar(extended, false);
        const declPattern = (tm.repository.declarations.patterns ?? []).find(p => p.name === "meta.record-declaration.ts");
        assert.ok(declPattern?.match, "TextMate declaration pattern generated");
        assert.ok(new RegExp(declPattern.match).test("record Point"), "TextMate pattern matches new syntax");

        const gmd = buildGrammarkdownSpec(extended);
        assert.ok(gmd.includes("RecordDeclaration :"), "Grammarkdown entry generated");
        assert.ok(gmd.includes("`record` BindingIdentifier `{` ObjectTypeMembers `}`"), "Grammarkdown RHS lowered from steps");
    });

    interface TmToken {
        start: number;
        end: number;
        text: string;
        scopes: string[];
    }

    function compileTextMateGrammar(grammar: TmGrammar) {
        const expandCache = new WeakMap<TmPattern[], TmPattern[]>();
        const expand = (pats: TmPattern[], seen = new Set<string>()): TmPattern[] => {
            if (seen.size === 0) {
                const cached = expandCache.get(pats);
                if (cached) return cached;
            }
            const out: TmPattern[] = [];
            for (const p of pats) {
                if (p.include && p.include.startsWith("#")) {
                    const key = p.include.slice(1);
                    if (seen.has(key)) continue;
                    const nextSeen = new Set(seen);
                    nextSeen.add(key);
                    const target = grammar.repository[key];
                    if (!target) continue;
                    if (target.match || target.begin) out.push(target);
                    else if (target.patterns) out.push(...expand(target.patterns, nextSeen));
                }
                else {
                    out.push(p);
                }
            }
            if (seen.size === 0) expandCache.set(pats, out);
            return out;
        };

        const reCache = new Map<string, RegExp | null>();
        const getRe = (src: string): RegExp | null => {
            let rx = reCache.get(src);
            if (rx === undefined) {
                try {
                    const cleanSrc = src.startsWith("\\A") ? "^" + src.slice(2) : src;
                    rx = new RegExp(cleanSrc, "gd");
                }
                catch {
                    rx = null;
                }
                reCache.set(src, rx);
            }
            return rx;
        };

        return { grammar, expand, getRe };
    }

    function tokenizeTextMateLines(compiled: ReturnType<typeof compileTextMateGrammar>, lines: string[]): TmToken[][] {
        interface Frame {
            patterns: TmPattern[];
            end?: string;
            endCaptures?: TmPattern["endCaptures"];
            scope?: string;
        }

        const { grammar, expand, getRe } = compiled;
        const stack: Frame[] = [{ patterns: grammar.patterns, scope: grammar.scopeName }];
        const lineTokens: TmToken[][] = [];

        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
            const line = lines[lineIdx];
            const tokens: TmToken[] = [];

            const emitCaptures = (
                match: RegExpExecArray,
                captures: TmPattern["captures"],
                baseScopes: string[],
                fallbackScope?: string,
            ) => {
                const indices = (match as unknown as { indices?: Array<[number, number] | undefined>; }).indices;
                if (captures && indices) {
                    let cursor = match.index;
                    const groupEntries: Array<{ start: number; end: number; scope: string; }> = [];
                    for (const [k, v] of Object.entries(captures)) {
                        const idx = Number(k);
                        if (idx === 0 || !v.name || !indices[idx]) continue;
                        const [start, end] = indices[idx]!;
                        if (end > start) groupEntries.push({ start, end, scope: v.name });
                    }
                    groupEntries.sort((a, b) => a.start - b.start || b.end - a.end);
                    for (const g of groupEntries) {
                        if (g.start < cursor) continue;
                        if (g.start > cursor) {
                            tokens.push({ start: cursor, end: g.start, text: line.slice(cursor, g.start), scopes: fallbackScope ? [...baseScopes, fallbackScope] : [...baseScopes] });
                        }
                        tokens.push({ start: g.start, end: g.end, text: line.slice(g.start, g.end), scopes: [...baseScopes, ...(fallbackScope ? [fallbackScope] : []), g.scope] });
                        cursor = g.end;
                    }
                    const fullEnd = match.index + match[0].length;
                    if (cursor < fullEnd) {
                        const cap0 = captures["0"]?.name ?? fallbackScope;
                        tokens.push({ start: cursor, end: fullEnd, text: line.slice(cursor, fullEnd), scopes: cap0 ? [...baseScopes, cap0] : [...baseScopes] });
                    }
                    return;
                }
                const sc = captures?.["0"]?.name ?? fallbackScope;
                if (match[0].length > 0) {
                    tokens.push({ start: match.index, end: match.index + match[0].length, text: match[0], scopes: sc ? [...baseScopes, sc] : [...baseScopes] });
                }
            };

            let pos = 0;
            let guard = 0;
            while (pos <= line.length && guard++ < 1000) {
                const top = stack[stack.length - 1];
                const baseScopes = stack.map(f => f.scope).filter((x): x is string => Boolean(x));

                let bestIdx = line.length + 1;
                let bestKind: "end" | "match" | "begin" | undefined;
                let bestMatch: RegExpExecArray | undefined;
                let bestPat: TmPattern | undefined;

                if (top.end) {
                    const rx = getRe(top.end);
                    if (rx) {
                        rx.lastIndex = pos;
                        const m = rx.exec(line);
                        if (m && m.index < bestIdx) {
                            bestIdx = m.index;
                            bestKind = "end";
                            bestMatch = m;
                        }
                    }
                }

                const active = expand(top.patterns);
                for (const pat of active) {
                    const src = pat.match ?? pat.begin;
                    if (!src) continue;
                    if (src.startsWith("\\A") && lineIdx > 0) continue;
                    const rx = getRe(src);
                    if (!rx) continue;
                    rx.lastIndex = pos;
                    const m = rx.exec(line);
                    if (m && m.index < bestIdx) {
                        bestIdx = m.index;
                        bestKind = pat.match !== undefined ? "match" : "begin";
                        bestMatch = m;
                        bestPat = pat;
                    }
                }

                if (!bestKind || !bestMatch) {
                    if (pos < line.length) {
                        tokens.push({ start: pos, end: line.length, text: line.slice(pos), scopes: baseScopes });
                    }
                    break;
                }

                if (bestMatch.index > pos) {
                    tokens.push({ start: pos, end: bestMatch.index, text: line.slice(pos, bestMatch.index), scopes: baseScopes });
                }

                const nextPos = bestMatch.index + bestMatch[0].length;
                if (bestKind === "end") {
                    emitCaptures(bestMatch, top.endCaptures, baseScopes);
                    stack.pop();
                }
                else if (bestKind === "match" && bestPat) {
                    emitCaptures(bestMatch, bestPat.captures, baseScopes, bestPat.name);
                }
                else if (bestKind === "begin" && bestPat) {
                    const frameScopes = bestPat.name ? [...baseScopes, bestPat.name] : baseScopes;
                    emitCaptures(bestMatch, bestPat.beginCaptures, frameScopes);
                    stack.push({
                        patterns: bestPat.patterns ?? [],
                        end: bestPat.end,
                        endCaptures: bestPat.endCaptures,
                        scope: bestPat.name,
                    });
                }

                if (nextPos === pos && bestKind !== "end" && bestKind !== "begin") {
                    pos++;
                    continue;
                }
                pos = nextPos;
                if (pos === line.length && bestMatch[0].length === 0 && bestKind !== "end") break;
            }
            lineTokens.push(tokens);
        }

        return lineTokens;
    }

    function tokenizeTextMate(grammar: TmGrammar, source: string): TmToken[] {
        return tokenizeTextMateLines(compileTextMateGrammar(grammar), source.split("\n")).flat();
    }

    function formatTextMateBaseline(grammarFile: string, lines: string[], lineTokens: TmToken[][]): string {
        const out: string[] = [`Grammar: ${grammarFile}`, "-----------------------------------"];
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            out.push(`>${line}`);
            for (const tok of lineTokens[i] ?? []) {
                if (!tok.text.trim()) continue;
                out.push(` ${" ".repeat(tok.start)}${"^".repeat(tok.end - tok.start)}`);
                out.push(` ${tok.scopes.join(" ")}`);
            }
        }
        return out.join("\n") + "\n";
    }

    it("tokenizes stateful TypeScript and TSX constructs accurately", () => {
        const findToken = (tokens: TmToken[], text: string) => {
            const tok = tokens.find(t => t.text === text);
            assert.ok(tok, `expected token "${text}" in ${JSON.stringify(tokens.map(t => [t.text, t.scopes[t.scopes.length - 1]]))}`);
            return tok;
        };

        const ts = buildTextMateGrammar(spec, false);
        const tsx = buildTextMateGrammar(spec, true);

        // 1. Contextual keywords used as identifiers in expressions must NOT highlight as keywords
        const ctxTokens = tokenizeTextMate(ts, "const type = from + get + set + of;");
        assert.ok(findToken(ctxTokens, "type").scopes.includes("variable.other.constant.ts"));
        assert.ok(findToken(ctxTokens, "from").scopes.includes("variable.other.readwrite.ts"));
        assert.ok(findToken(ctxTokens, "get").scopes.includes("variable.other.readwrite.ts"));
        assert.ok(findToken(ctxTokens, "set").scopes.includes("variable.other.readwrite.ts"));
        assert.ok(findToken(ctxTokens, "of").scopes.includes("variable.other.readwrite.ts"));

        // 2. Import statement scopes contextual keywords properly
        const impTokens = tokenizeTextMate(ts, 'import type { Foo as Bar } from "./mod" with { type: "json" };');
        assert.ok(findToken(impTokens, "import").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(impTokens, "type").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(impTokens, "as").scopes.includes("keyword.control.as.ts"));
        assert.ok(findToken(impTokens, "from").scopes.includes("keyword.control.from.ts"));
        assert.ok(findToken(impTokens, "with").scopes.includes("keyword.control.with.ts"));
        assert.ok(findToken(impTokens, "Foo").scopes.includes("variable.other.readwrite.alias.ts"));

        // 3. Class declaration with generics, heritage, member modifiers, getters, methods, types
        const clsTokens = tokenizeTextMate(
            ts,
            [
                "abstract class Service<T extends Base> implements Disposable {",
                "  private readonly #id: number;",
                "  get name(): string { return ''; }",
                "}",
            ].join("\n"),
        );
        assert.ok(findToken(clsTokens, "Service").scopes.includes("entity.name.type.class.ts"));
        assert.ok(findToken(clsTokens, "Base").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(clsTokens, "Disposable").scopes.includes("entity.other.inherited-class.ts"));
        assert.ok(findToken(clsTokens, "private").scopes.includes("storage.modifier.ts"));
        assert.ok(findToken(clsTokens, "readonly").scopes.includes("storage.modifier.ts"));
        assert.ok(findToken(clsTokens, "number").scopes.includes("support.type.primitive.ts"));
        assert.ok(findToken(clsTokens, "get").scopes.includes("storage.type.property.ts"));
        assert.ok(findToken(clsTokens, "name").scopes.includes("entity.name.function.ts"));
        assert.ok(findToken(clsTokens, "string").scopes.includes("support.type.primitive.ts"));

        // 4. Type alias with mapped/conditional types and type assertions
        const typeTokens = tokenizeTextMate(
            ts,
            [
                "type ReadonlyKeys<T> = { readonly [K in keyof T]: T[K] extends Function ? never : K };",
                "const x = val as MyType satisfies OtherType;",
            ].join("\n"),
        );
        assert.ok(findToken(typeTokens, "ReadonlyKeys").scopes.includes("entity.name.type.alias.ts"));
        assert.ok(findToken(typeTokens, "keyof").scopes.includes("keyword.operator.expression.keyof.ts"));
        assert.ok(findToken(typeTokens, "never").scopes.includes("support.type.builtin.ts"));
        assert.ok(findToken(typeTokens, "MyType").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(typeTokens, "OtherType").scopes.includes("entity.name.type.ts"));

        // 5. For-of loop scopes `of` as operator keyword inside `for (...)`
        const forTokens = tokenizeTextMate(ts, "for (const item of items) { console.log(item); }");
        assert.ok(findToken(forTokens, "of").scopes.includes("keyword.operator.expression.of.ts"));
        assert.ok(findToken(forTokens, "item").scopes.includes("variable.other.constant.ts"));
        assert.ok(findToken(forTokens, "log").scopes.includes("entity.name.function.ts"));

        // 6. TSX component vs intrinsic tags, type arguments, attributes
        const tsxTokens = tokenizeTextMate(tsx, '<MyComponent<string> title="hi" onClick={fn}><div>{x}</div></MyComponent>');
        assert.ok(findToken(tsxTokens, "MyComponent").scopes.includes("support.class.component.tsx"));
        assert.ok(findToken(tsxTokens, "string").scopes.includes("support.type.primitive.tsx"));
        assert.ok(findToken(tsxTokens, "title").scopes.includes("entity.other.attribute-name.tsx"));
        assert.ok(findToken(tsxTokens, "div").scopes.includes("entity.name.tag.tsx"));

        // 7. Multiline leading-`|` union types stay in type scope, and ASI terminates before the next statement
        const multiUnion = tokenizeTextMate(
            ts,
            [
                "type Result =",
                "  | Foo",
                "  | Bar",
                "const nextStmt = 1;",
            ].join("\n"),
        );
        assert.ok(findToken(multiUnion, "Foo").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(multiUnion, "Bar").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(multiUnion, "const").scopes.includes("storage.type.ts"));
        assert.ok(findToken(multiUnion, "nextStmt").scopes.includes("variable.other.constant.ts"));

        // 8. EOL `as`/`satisfies` keeps the following line in type scope, while `as` as an identifier stays a variable
        const eolAssert = tokenizeTextMate(
            ts,
            [
                "const a = val as",
                "  MyType;",
                "const b = val satisfies",
                "  OtherType;",
                "const c = from + as;",
            ].join("\n"),
        );
        assert.ok(findToken(eolAssert, "MyType").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(eolAssert, "OtherType").scopes.includes("entity.name.type.ts"));
        const asTokens = eolAssert.filter(t => t.text === "as");
        assert.ok(asTokens.some(t => t.scopes.includes("keyword.control.as.ts")));
        assert.ok(asTokens.some(t => t.scopes.includes("variable.other.readwrite.ts")));

        // 9. Triple-slash directive `preserve="true"` attribute
        const directiveTokens = tokenizeTextMate(ts, '/// <reference types="node" preserve="true" />');
        assert.ok(findToken(directiveTokens, "types").scopes.includes("entity.other.attribute-name.directive.ts"));
        assert.ok(findToken(directiveTokens, "preserve").scopes.includes("entity.other.attribute-name.directive.ts"));

        // 10. JSDoc `@import` and `@default`
        const jsdocTokens = tokenizeTextMate(
            ts,
            [
                '/** @import { Foo } from "./mod" */',
                '/** @default {"key": "value"} */',
            ].join("\n"),
        );
        assert.ok(findToken(jsdocTokens, "@import").scopes.includes("storage.type.class.jsdoc"));
        assert.ok(findToken(jsdocTokens, "from").scopes.includes("keyword.control.from.ts"));
        assert.ok(findToken(jsdocTokens, "@default").scopes.includes("storage.type.class.jsdoc"));
        assert.ok(!jsdocTokens.some(t => t.scopes.includes("entity.name.type.instance.jsdoc")));

        // 11. `String.raw` does not treat backslash sequences as escape characters
        const rawTokens = tokenizeTextMate(ts, "const s = String.raw`\\n\\u0041${x}`;");
        assert.ok(findToken(rawTokens, "String").scopes.includes("support.class.builtin.ts"));
        assert.ok(findToken(rawTokens, "raw").scopes.includes("entity.name.function.ts"));
        assert.ok(!rawTokens.some(t => t.scopes.includes("constant.character.escape.ts")));
        assert.ok(findToken(rawTokens, "x").scopes.includes("variable.other.readwrite.ts"));

        // 12. Regex control escapes `\ca` and `\cA`
        const regexTokens = tokenizeTextMate(ts, "const r = /\\ca\\cA/;");
        assert.ok(findToken(regexTokens, "\\ca").scopes.includes("constant.character.escape.ts"));
        assert.ok(findToken(regexTokens, "\\cA").scopes.includes("constant.character.escape.ts"));

        // 13. TSX generic arrow functions with default, constraint, or trailing comma are not JSX tags
        const tsxGenericTokens = tokenizeTextMate(
            tsx,
            [
                "const f1 = <T = string>(x: T) => x;",
                "const f2 = <T extends Foo>(x: T) => x;",
                "const f3 = <T,>(x: T) => x;",
            ].join("\n"),
        );
        assert.ok(!tsxGenericTokens.some(t => t.scopes.includes("support.class.component.tsx")));

        // 14. `as const satisfies {}` preserves variable scope and distinguishes `satisfies`
        const asConstTokens = tokenizeTextMate(ts, "let a = {} as const satisfies {};");
        assert.ok(findToken(asConstTokens, "as").scopes.includes("keyword.control.as.ts"));
        assert.ok(findToken(asConstTokens, "const").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(asConstTokens, "satisfies").scopes.includes("keyword.control.satisfies.ts"));
        assert.ok(findToken(asConstTokens, "satisfies").scopes.includes("meta.var.expr.ts"));

        // 15. Multi-line generic arrow function with block body
        const multiArrowTokens = tokenizeTextMate(
            ts,
            [
                "const method1 = async <T extends Foo>(",
                "    param1: T,",
                "): Promise<T> => {",
                "    return param1;",
                "};",
            ].join("\n"),
        );
        assert.ok(findToken(multiArrowTokens, "async").scopes.includes("storage.modifier.async.ts"));
        assert.ok(findToken(multiArrowTokens, "param1").scopes.includes("variable.parameter.ts"));
        assert.ok(findToken(multiArrowTokens, "Promise").scopes.includes("meta.return.type.arrow.ts"));
        assert.ok(findToken(multiArrowTokens, "return").scopes.includes("keyword.control.flow.ts"));

        // 16. Nested generic calls parse type arguments without splitting `>>>` into a shift operator
        const genericCallTokens = tokenizeTextMate(ts, "bar<Map<string, Set<number>>>(x);");
        assert.ok(findToken(genericCallTokens, "bar").scopes.includes("entity.name.function.ts"));
        assert.ok(findToken(genericCallTokens, "string").scopes.includes("support.type.primitive.ts"));
        assert.ok(findToken(genericCallTokens, "number").scopes.includes("support.type.primitive.ts"));
        assert.ok(!genericCallTokens.some(t => t.scopes.includes("keyword.operator.bitwise.shift.ts")));

        // 17. `await using` expression vs declaration
        const awaitUsingTokens = tokenizeTextMate(ts, "await using x = a;\nawait using;");
        const usingTokens = awaitUsingTokens.filter(t => t.text === "using");
        assert.strictEqual(usingTokens.length, 2);
        assert.ok(usingTokens[0].scopes.includes("storage.type.ts"));
        assert.ok(usingTokens[1].scopes.includes("variable.other.readwrite.ts"));

        // 18. Paired JSX elements enter JSX children mode and flag invalid `>` / `}`
        const jsxChildTokens = tokenizeTextMate(tsx, "<Outer><Inner>const a = 1 > }</Inner></Outer>");
        assert.ok(!jsxChildTokens.some(t => t.scopes.includes("storage.type.tsx")));
        assert.ok(jsxChildTokens.some(t => t.text === ">" && t.scopes.includes("invalid.illegal.tsx")));
        assert.ok(jsxChildTokens.some(t => t.text === "}" && t.scopes.includes("invalid.illegal.tsx")));

        // 19. Statement blocks inside control flow, function-typed return types, and private method calls
        const blockAndPrivTokens = tokenizeTextMate(
            ts,
            [
                "function f(): () => number {",
                "    if (a) { let x = obj.#run(); return x; }",
                "}",
            ].join("\n"),
        );
        assert.ok(findToken(blockAndPrivTokens, "number").scopes.includes("support.type.primitive.ts"));
        assert.ok(findToken(blockAndPrivTokens, "let").scopes.includes("storage.type.ts"));
        assert.ok(findToken(blockAndPrivTokens, "#run").scopes.includes("entity.name.function.ts"));
        assert.ok(findToken(blockAndPrivTokens, "return").scopes.includes("keyword.control.flow.ts"));

        // 20. Semicolon-less declarations, function overloads, and object-literal return types
        const asiAndObjRetTokens = tokenizeTextMate(
            ts,
            [
                "var a = 1",
                "const b = 2",
                "export function ov(p: number): new () => any",
                "export function ov(p: string): { a: Foo, b: Bar } { return { a: x, b: y }; }",
            ].join("\n"),
        );
        assert.ok(findToken(asiAndObjRetTokens, "const").scopes.includes("storage.type.ts"));
        assert.strictEqual(asiAndObjRetTokens.filter(t => t.text === "function" && t.scopes.includes("storage.type.function.ts")).length, 2);
        assert.ok(findToken(asiAndObjRetTokens, "Foo").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(asiAndObjRetTokens, "Bar").scopes.includes("entity.name.type.ts"));
        assert.ok(findToken(asiAndObjRetTokens, "return").scopes.includes("keyword.control.flow.ts"));

        // 21. TS 7 syntax: import defer/source, ambient module with import attributes, using/await using, accessor, variance
        const ts7Tokens = tokenizeTextMate(
            ts,
            [
                'import defer * as ns from "./a.js";',
                'import source mod from "./a.wasm" with { type: "webassembly" };',
                'declare module "*.css" with { type: "css" } { export const s: string; }',
                "await using res = getRes();",
                "class Store<const in out T> { accessor value: T = x satisfies T; }",
            ].join("\n"),
        );
        assert.ok(findToken(ts7Tokens, "defer").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(ts7Tokens, "source").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(ts7Tokens, "with").scopes.includes("keyword.control.with.ts"));
        assert.ok(findToken(ts7Tokens, "using").scopes.includes("storage.type.ts"));
        assert.ok(findToken(ts7Tokens, "accessor").scopes.includes("storage.modifier.ts"));
        assert.ok(findToken(ts7Tokens, "satisfies").scopes.includes("keyword.control.satisfies.ts"));

        // 22. Upstream TypeScript-TmLanguage regressions (#1028, #1029, #1041, #1043, #1053, #1056, #1074, #1079)
        const tmRegTokens = tokenizeTextMate(
            ts,
            [
                "/** @typeParam T description",
                " * @see [Some URL](https://google.com/)",
                " */",
                "let value:",
                "  | { x: number }",
                "  | undefined",
                "for (let i = 0; i < 3; ++i) {}",
                "class Foo { foo():",
                "  | string",
                "  | Array<number> { return [1]; }",
                "}",
                "const myObj = { test<",
                "  A extends Record<string, any>,",
                ">(a: A): A[] { return [a]; } };",
                "const clearSet =",
                "(",
                "  set: Set<string>",
                ") => {};",
            ].join("\n"),
        );
        assert.ok(findToken(tmRegTokens, "@typeParam").scopes.includes("storage.type.class.jsdoc"));
        assert.ok(findToken(tmRegTokens, "https://google.com/").scopes.includes("markup.underline.link.markdown"));
        assert.ok(findToken(tmRegTokens, "for").scopes.includes("keyword.control.loop.ts"));
        assert.strictEqual(tmRegTokens.filter(t => t.text === "return" && t.scopes.includes("keyword.control.flow.ts")).length, 2);
        assert.ok(findToken(tmRegTokens, "set").scopes.includes("variable.parameter.ts"));
        assert.ok(findToken(tmRegTokens, "Set").scopes.includes("entity.name.type.ts"));
    });

    it("matches TextMate baseline corpus", () => {
        const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
        const casesDir = path.join(repoRoot, "grammars/textmate/tests/cases");
        const refDir = path.join(repoRoot, "grammars/textmate/tests/baselines/reference");
        const localDir = path.join(repoRoot, "grammars/textmate/tests/baselines/local");
        const update = process.env.UPDATE_TEXTMATE_BASELINES === "1";

        const tsCompiled = compileTextMateGrammar(buildTextMateGrammar(spec, false));
        const tsxCompiled = compileTextMateGrammar(buildTextMateGrammar(spec, true));

        const cases = fs.readdirSync(casesDir).filter(f => f.endsWith(".ts") || f.endsWith(".tsx")).sort();
        assert.ok(cases.length >= 466, `expected >= 466 TextMate cases, got ${cases.length}`);

        const mismatches: string[] = [];
        for (const file of cases) {
            const isTsx = file.endsWith(".tsx");
            const grammarFile = isTsx ? "TypeScriptReact.tmLanguage.json" : "TypeScript.tmLanguage.json";
            const src = fs.readFileSync(path.join(casesDir, file), "utf-8").replace(/\r\n/g, "\n");
            const lines = src.split("\n");
            const actual = formatTextMateBaseline(grammarFile, lines, tokenizeTextMateLines(isTsx ? tsxCompiled : tsCompiled, lines));
            const baseName = file.replace(/\.tsx?$/, ".baseline.txt");
            const refPath = path.join(refDir, baseName);

            if (update) {
                fs.mkdirSync(refDir, { recursive: true });
                fs.writeFileSync(refPath, actual, "utf-8");
                continue;
            }

            const expected = fs.existsSync(refPath) ? fs.readFileSync(refPath, "utf-8").replace(/\r\n/g, "\n") : undefined;
            if (actual !== expected) {
                fs.mkdirSync(localDir, { recursive: true });
                fs.writeFileSync(path.join(localDir, baseName), actual, "utf-8");
                mismatches.push(baseName);
            }
        }

        assert.deepEqual(
            mismatches,
            [],
            `${mismatches.length} TextMate baseline(s) differed (first 10: ${mismatches.slice(0, 10).join(", ")}). Re-run with UPDATE_TEXTMATE_BASELINES=1 to accept.`,
        );
    });

    it("keeps .tsg specification files language-agnostic and free of Go-specific syntax", () => {
        const specDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "parser");
        const tsgFiles = fs.readdirSync(specDir).filter(f => f.endsWith(".tsg"));
        assert.ok(tsgFiles.length > 0);
        for (const file of tsgFiles) {
            const text = fs.readFileSync(path.join(specDir, file), "utf-8");
            const code = text.replace(/"(?:\\.|[^"\\])*"|\/\/.*$/gm, "");
            assert.ok(!code.includes("`"), `${file} should not contain backtick raw-code escapes`);
            assert.ok(!/\*ast\.|\bcore\.[A-Z]|\bdiagnostics\.[A-Z]|\(\*Parser\)|\bfunc\(/.test(code), `${file} should not contain Go-specific syntax`);
            assert.ok(!/\bgo=|\breceiver=|\[norecv\]/.test(code), `${file} should not contain Go target overrides`);
            assert.ok(!/\bPC[A-Z]\w*|\bnodeSliceArena\b|\bmakeList\b|@factory\.New|\bParseFlags[A-Z]|\bNodeFlags[A-Z]/.test(code), `${file} should not contain Go-specific enum/runtime names`);
            assert.ok(!/\.Parent\s*=/.test(code), `${file} should use setParent(...) instead of raw .Parent mutation`);
        }
    });

    it("generates a runnable TypeScript parser from the same .tsg spec", async () => {
        const { parseSourceFile } = await import("../../../grammars/ts-parser/parser_generated.ts");
        const validCases: Array<{ src: string; jsx?: boolean; expected: string[]; }> = [
            {
                src: "function add<T extends number>(a: T, b: T): number { return a + b; }",
                expected: ["FunctionDeclaration"],
            },
            {
                src: "interface User { readonly id: number; name?: string; [key: string]: unknown; }",
                expected: ["InterfaceDeclaration"],
            },
            {
                src: "class Box<T> implements Iterable<T> { #value: T; constructor(v: T) { this.#value = v; } }",
                expected: ["ClassDeclaration"],
            },
            {
                src: "type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;",
                expected: ["TypeAliasDeclaration"],
            },
            {
                src: "const greet = async (name: string): Promise<string> => `Hello, ${name}!`;",
                expected: ["VariableStatement"],
            },
            {
                src: 'export const el = <div className="hi"><span>{1 + 2}</span></div>;',
                jsx: true,
                expected: ["VariableStatement"],
            },
            {
                src: 'import defer * as ns from "./a.js"; import source mod from "./a.wasm" with { type: "webassembly" };',
                expected: ["ImportDeclaration", "ImportDeclaration"],
            },
            {
                src: 'import ts = require("typescript"); export type T = Array<Promise<Record<string, number>>>;',
                expected: ["ImportEqualsDeclaration", "TypeAliasDeclaration"],
            },
            {
                src: "const v = a().b().c() ?? d || e; interface string { abstract: number; } const \\u0078 = 1;",
                expected: ["VariableStatement", "InterfaceDeclaration", "VariableStatement"],
            },
            {
                src: "async function f() { return await { x: 1 }; } export const g = await { y: 2 };",
                expected: ["FunctionDeclaration", "VariableStatement"],
            },
            {
                src: "export {}; const a = await { bar: 42 }; declare class C extends await {}",
                expected: ["ExportDeclaration", "VariableStatement", "ClassDeclaration"],
            },
            {
                src: "type Infer<T> = T extends infer U extends number ? U : never; class D</**doc*/ T> {}",
                expected: ["TypeAliasDeclaration", "ClassDeclaration"],
            },
            {
                src: "const fn = () => ({ test: <T = undefined>(v: T): T => v }); foo<number>``; foo `${1}`; 2..toFixed(0);",
                expected: ["VariableStatement", "ExpressionStatement", "ExpressionStatement", "ExpressionStatement"],
            },
            {
                src: "\u00A0var\u00A0x\u00A0=\u00A01\u00A0;",
                expected: ["VariableStatement"],
            },
            {
                src: 'const jsx = !ok ? (v) : (<Comp label={<div>{fn({ a: 1 })}</div>} />); const s = <div attr="a\\"></div>; const c = </**/div></div>;',
                jsx: true,
                expected: ["VariableStatement", "VariableStatement", "VariableStatement"],
            },
        ];
        for (const tc of validCases) {
            const res = parseSourceFile(tc.src, tc.jsx ?? false);
            assert.deepEqual(res.statements.map((n: { kindName: string; }) => n.kindName), tc.expected, tc.src);
            assert.equal(res.diagnostics.length, 0, `${tc.src}: unexpected diagnostics ${JSON.stringify(res.diagnostics)}`);
        }

        // Canonical AST kinds: TypeReference vs ExpressionWithTypeArguments (with optional chain) and QualifiedName
        const heritage = parseSourceFile("class A implements Foo.Bar<number> {} class B implements C?.D {}", false);
        assert.equal(heritage.diagnostics.length, 0);
        const clauseA = heritage.statements[0].args[3].Nodes[0];
        const elemA = clauseA.args[1].Nodes[0];
        assert.equal(elemA.kindName, "TypeReference");
        assert.equal(elemA.args[0].kindName, "QualifiedName");
        const clauseB = heritage.statements[1].args[3].Nodes[0];
        const elemB = clauseB.args[1].Nodes[0];
        assert.equal(elemB.kindName, "ExpressionWithTypeArguments");

        // Error recovery: reports diagnostic on malformed expression and still parses following declaration
        const recovered = parseSourceFile("const x = 1 + ; function ok() { return 42; }", false);
        assert.deepEqual(recovered.statements.map((n: { kindName: string; }) => n.kindName), ["VariableStatement", "FunctionDeclaration"]);
        assert.equal(recovered.diagnostics.length, 1);
        assert.equal(recovered.diagnostics[0].message, "Expression_expected");
    });
});

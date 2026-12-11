/**
 * Generates stateful TextMate grammars (`TypeScript.tmLanguage.json` and
 * `TypeScriptReact.tmLanguage.json`) from the machine-readable parser spec
 * under `tools/scripts/tsc/parser/`.
 */
import fs from "node:fs";
import path from "node:path";
import {
    type Condition,
    getSpecInputFiles,
    loadParserSpec,
    type ParserSpec,
    type ProductionSpec,
    type Step,
    type TokenSpec,
} from "./parser-schema.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");
const OUT_DIR = path.join(REPO_ROOT, "grammars", "textmate");

export interface TmPattern {
    name?: string;
    contentName?: string;
    match?: string;
    begin?: string;
    end?: string;
    include?: string;
    captures?: Record<string, { name?: string; patterns?: TmPattern[]; }>;
    beginCaptures?: Record<string, { name?: string; patterns?: TmPattern[]; }>;
    endCaptures?: Record<string, { name?: string; patterns?: TmPattern[]; }>;
    patterns?: TmPattern[];
}

export interface TmGrammar {
    $schema: string;
    name: string;
    scopeName: string;
    fileTypes: string[];
    comment: string;
    patterns: TmPattern[];
    repository: Record<string, TmPattern>;
}

function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scopeFor(baseScope: string, ext: "ts" | "tsx"): string {
    if (ext === "ts") return baseScope;
    return baseScope.endsWith(".ts") ? `${baseScope.slice(0, -3)}.tsx` : baseScope;
}

function toKebabCase(name: string): string {
    return name
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
        .toLowerCase();
}

function groupByScope(tokens: TokenSpec[], defaultScope: string, ext: "ts" | "tsx"): Map<string, string[]> {
    const groups = new Map<string, string[]>();
    for (const tok of tokens) {
        const s = scopeFor(tok.scope ?? defaultScope, ext);
        let list = groups.get(s);
        if (!list) {
            list = [];
            groups.set(s, list);
        }
        list.push(tok.text);
    }
    return groups;
}

function keywordMatchPatterns(tokens: TokenSpec[], defaultScope: string, ext: "ts" | "tsx"): TmPattern[] {
    const groups = groupByScope(tokens, defaultScope, ext);
    const patterns: TmPattern[] = [];
    for (const [scope, words] of groups) {
        const sorted = [...new Set(words)].sort((a, b) => b.length - a.length || a.localeCompare(b));
        if (sorted.length === 0) continue;
        patterns.push({
            name: scope,
            match: `(?<![.$])\\b(?:${sorted.map(escapeRegex).join("|")})\\b(?!\\$)`,
        });
    }
    return patterns;
}

// ────────────────────────────────────────────────────────────────────────────
// Spec analysis: derive context-specific token sets and production patterns
// ────────────────────────────────────────────────────────────────────────────

const IDENTIFIER_REFS = new Set([
    "Identifier",
    "IdentifierName",
    "IdentifierWithDiagnostic",
    "IdentifierNameWithDiagnostic",
    "BindingIdentifier",
    "BindingIdentifierWithDiagnostic",
    "OptionalBindingIdentifier",
    "EntityName",
    "EntityNameOfTypeReference",
    "PropertyName",
]);

function collectKeywordKindsFromSteps(steps: Step[], out: Set<string>): void {
    for (const step of steps) {
        if ("expect" in step && step.expect.endsWith("Keyword")) out.add(step.expect);
        else if ("optional" in step && step.optional.endsWith("Keyword")) out.add(step.optional);
        else if ("optionalToken" in step && step.optionalToken.endsWith("Keyword")) out.add(step.optionalToken);
        else if ("bracketed" in step) collectKeywordKindsFromSteps(step.bracketed.body, out);
        else if ("if" in step) {
            collectKeywordKindsFromCond(step.if.cond, out);
            collectKeywordKindsFromSteps(step.if.then, out);
            if (step.if.else) collectKeywordKindsFromSteps(step.if.else, out);
        }
        else if ("switch" in step) {
            for (const c of step.switch.cases) {
                for (const t of c.tokens) {
                    if (t.endsWith("Keyword")) out.add(t);
                }
                collectKeywordKindsFromSteps(c.body, out);
            }
            if (step.switch.default) collectKeywordKindsFromSteps(step.switch.default, out);
        }
        else if ("while" in step) {
            collectKeywordKindsFromCond(step.while.cond, out);
            collectKeywordKindsFromSteps(step.while.body, out);
        }
        else if ("loop" in step) collectKeywordKindsFromSteps(step.loop, out);
        else if ("saveContextFlags" in step) collectKeywordKindsFromSteps(step.saveContextFlags.body, out);
        else if ("saveAwaitIdentifier" in step) collectKeywordKindsFromSteps(step.saveAwaitIdentifier, out);
    }
}

function collectKeywordKindsFromCond(cond: Condition, out: Set<string>): void {
    if ("token" in cond && cond.token.endsWith("Keyword")) out.add(cond.token);
    else if ("expect" in cond && cond.expect.endsWith("Keyword")) out.add(cond.expect);
    else if ("optional" in cond && cond.optional.endsWith("Keyword")) out.add(cond.optional);
    else if ("tokenIn" in cond) {
        for (const t of cond.tokenIn) {
            if (t.endsWith("Keyword")) out.add(t);
        }
    }
    else if ("and" in cond) cond.and.forEach(c => collectKeywordKindsFromCond(c, out));
    else if ("or" in cond) cond.or.forEach(c => collectKeywordKindsFromCond(c, out));
    else if ("not" in cond) collectKeywordKindsFromCond(cond.not, out);
}

function extractLeadingTokens(steps: Step[]): { keyword?: string; hasAsterisk?: boolean; hasIdent?: boolean; } {
    let keyword: string | undefined;
    let hasAsterisk = false;
    let hasIdent = false;

    for (const step of steps) {
        if ("pos" in step || "var" in step || "assign" in step || "setFlags" in step || "jsdocInfo" in step) {
            continue;
        }
        if ("expect" in step) {
            if (!keyword && step.expect.endsWith("Keyword")) {
                keyword = step.expect;
                continue;
            }
            break;
        }
        if ("optional" in step || "optionalToken" in step) {
            const tok = "optional" in step ? step.optional : step.optionalToken;
            if (keyword && tok === "AsteriskToken") {
                hasAsterisk = true;
                continue;
            }
            continue;
        }
        if ("ref" in step) {
            if (keyword && IDENTIFIER_REFS.has(step.ref)) {
                hasIdent = true;
                break;
            }
            if (!keyword && (step.ref === "Modifiers" || step.ref === "ModifiersEx")) {
                continue;
            }
            break;
        }
        if ("saveContextFlags" in step) return extractLeadingTokens(step.saveContextFlags.body);
        if ("saveAwaitIdentifier" in step) return extractLeadingTokens(step.saveAwaitIdentifier);
        if ("if" in step && !keyword) {
            const cond: Condition = step.if.cond;
            if ("token" in cond && cond.token.endsWith("Keyword")) {
                const sub = extractLeadingTokens(step.if.then);
                if (sub.hasIdent) return { keyword: cond.token, hasAsterisk: sub.hasAsterisk, hasIdent: true };
            }
            continue;
        }
        break;
    }

    return { keyword, hasAsterisk, hasIdent };
}

function buildOperatorPatterns(spec: ParserSpec, ext: "ts" | "tsx"): TmPattern[] {
    const byScope = new Map<string, Set<string>>();
    const add = (scope: string, text: string) => {
        const s = scopeFor(scope, ext);
        let set = byScope.get(s);
        if (!set) {
            set = new Set();
            byScope.set(s, set);
        }
        set.add(text);
    };

    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            if (/^[a-z]+$/.test(op.text)) continue;
            add(op.scope ?? "keyword.operator.ts", op.text);
        }
    }

    for (const [kind, text] of Object.entries(spec.tokens.punctuation)) {
        if (kind === "EqualsGreaterThanToken") add("storage.type.function.arrow.ts", text);
        else if (kind === "DotDotDotToken") add("keyword.operator.spread.ts", text);
        else if (kind === "QuestionDotToken") add("punctuation.accessor.optional.ts", text);
        else if (
            kind.endsWith("EqualsToken")
            && !kind.startsWith("EqualsEquals")
            && !kind.startsWith("ExclamationEquals")
            && !kind.startsWith("LessThanEquals")
            && !kind.startsWith("GreaterThanEquals")
        ) {
            add("keyword.operator.assignment.ts", text);
        }
        else if (kind === "PlusPlusToken") add("keyword.operator.increment.ts", text);
        else if (kind === "MinusMinusToken") add("keyword.operator.decrement.ts", text);
        else if (kind === "ExclamationToken") add("keyword.operator.logical.ts", text);
        else if (kind === "TildeToken") add("keyword.operator.bitwise.ts", text);
        else if (kind === "QuestionToken" || kind === "ColonToken") add("keyword.operator.ternary.ts", text);
    }

    const byLen = new Map<number, Map<string, string[]>>();
    for (const [scope, texts] of byScope) {
        for (const text of texts) {
            let lenMap = byLen.get(text.length);
            if (!lenMap) {
                lenMap = new Map();
                byLen.set(text.length, lenMap);
            }
            let list = lenMap.get(scope);
            if (!list) {
                list = [];
                lenMap.set(scope, list);
            }
            list.push(text);
        }
    }

    const patterns: TmPattern[] = [];
    for (const len of [...byLen.keys()].sort((a, b) => b - a)) {
        const lenMap = byLen.get(len)!;
        for (const [scope, ops] of [...lenMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
            patterns.push({
                name: scope,
                match: [...ops].sort().map(escapeRegex).join("|"),
            });
        }
    }
    return patterns;
}

function buildPunctuationPatterns(spec: ParserSpec, ext: "ts" | "tsx"): TmPattern[] {
    const s = (scope: string) => scopeFor(scope, ext);
    const p = spec.tokens.punctuation;
    const patterns: TmPattern[] = [];
    if (p.SemicolonToken) patterns.push({ name: s("punctuation.terminator.statement.ts"), match: escapeRegex(p.SemicolonToken) });
    if (p.CommaToken) patterns.push({ name: s("punctuation.separator.comma.ts"), match: escapeRegex(p.CommaToken) });
    if (p.DotToken) patterns.push({ name: s("punctuation.accessor.ts"), match: escapeRegex(p.DotToken) });
    if (p.OpenBraceToken && p.CloseBraceToken) {
        patterns.push({ name: s("punctuation.definition.block.ts"), match: `[${escapeRegex(p.OpenBraceToken)}${escapeRegex(p.CloseBraceToken)}]` });
    }
    if (p.OpenParenToken && p.CloseParenToken) {
        patterns.push({ name: s("meta.brace.round.ts"), match: `[${escapeRegex(p.OpenParenToken)}${escapeRegex(p.CloseParenToken)}]` });
    }
    if (p.OpenBracketToken && p.CloseBracketToken) {
        patterns.push({ name: s("meta.brace.square.ts"), match: `[${escapeRegex(p.OpenBracketToken)}${escapeRegex(p.CloseBracketToken)}]` });
    }
    return patterns;
}

function buildCustomSpecProductionPatterns(
    spec: ParserSpec,
    tokenInfo: Map<string, { text: string; scope: string; }>,
    ext: "ts" | "tsx",
    ident: string,
): { declarationPatterns: TmPattern[]; extraKeywordPatterns: TmPattern[]; } {
    const s = (scope: string) => scopeFor(scope, ext);
    // Built-in declaration keywords that already have dedicated stateful begin/end rules
    const statefulDecls = new Set(["class", "interface", "type", "enum", "namespace", "module", "function"]);
    const declarationPatterns: TmPattern[] = [];
    const extraKeywordPatterns: TmPattern[] = [];
    const seenDeclKeys = new Set<string>();
    const seenExtraKeywords = new Set<string>();

    for (const [prodName, prod] of Object.entries<ProductionSpec>(spec.productions)) {
        const info = extractLeadingTokens(prod.steps);
        if (!info.keyword) continue;

        const known = tokenInfo.get(info.keyword);
        const kwText = known
            ? known.text
            : (() => {
                const raw = info.keyword.slice(0, -"Keyword".length);
                return raw.charAt(0).toLowerCase() + raw.slice(1);
            })();
        const kwScope = known ? s(known.scope) : s("storage.type.ts");

        if (info.hasIdent && !statefulDecls.has(kwText)) {
            const key = `${kwText}:${info.hasAsterisk ? "*" : ""}`;
            if (!seenDeclKeys.has(key)) {
                seenDeclKeys.add(key);
                declarationPatterns.push({
                    name: s(`meta.${toKebabCase(prodName)}.ts`),
                    match: `\\b(${escapeRegex(kwText)})\\s+(${ident})`,
                    captures: {
                        "1": { name: kwScope },
                        "2": { name: s(prodName.endsWith("Declaration") ? "entity.name.type.ts" : "entity.name.other.ts") },
                    },
                });
            }
        }
        else if (!known && !seenExtraKeywords.has(kwText)) {
            seenExtraKeywords.add(kwText);
            extraKeywordPatterns.push({
                name: s(`meta.${toKebabCase(prodName)}.ts`),
                match: `(?<![.$])\\b(${escapeRegex(kwText)})\\b(?!\\$)`,
                captures: {
                    "1": { name: s("keyword.control.ts") },
                },
            });
        }
    }

    return { declarationPatterns, extraKeywordPatterns };
}

// ────────────────────────────────────────────────────────────────────────────
// Stateful TextMate Grammar Builder
// ────────────────────────────────────────────────────────────────────────────

export function buildTextMateGrammar(spec: ParserSpec, jsx: boolean): TmGrammar {
    const ext: "ts" | "tsx" = jsx ? "tsx" : "ts";
    const s = (scope: string) => scopeFor(scope, ext);
    const id = "[_$a-zA-Z][_$a-zA-Z0-9]*";

    // Build TokenKind -> { text, scope } lookup from tokens.tsg
    const tokenInfo = new Map<string, { text: string; scope: string; }>();
    for (const group of Object.values(spec.tokens.keywords)) {
        for (const tok of group.tokens) {
            tokenInfo.set(tok.kind, { text: tok.text, scope: tok.scope ?? group.scope });
        }
    }

    // Collect keyword kinds used in type productions from spec.productions
    const typeProdKeywordKinds = new Set<string>();
    for (const [name, prod] of Object.entries(spec.productions)) {
        if (name.includes("Type") || name.includes("Signature") || name.includes("Parameter")) {
            collectKeywordKindsFromSteps(prod.steps, typeProdKeywordKinds);
        }
    }

    // Derive type-assertion operators (`as`, `satisfies`, etc.) from precedence.tsg
    const typeAssertionOps: string[] = [];
    for (const level of spec.precedence.levels) {
        for (const op of level.operators) {
            if (op.rhsIsType) typeAssertionOps.push(op.text);
        }
    }

    // Strictly reserved control-flow keywords (exclude contextual keywords: from, as, satisfies, asserts, assert, export, import)
    const contextualControl = new Set(["FromKeyword", "AsKeyword", "SatisfiesKeyword", "AssertsKeyword", "AssertKeyword", "ExportKeyword", "ImportKeyword"]);
    const controlFlowTokens = spec.tokens.keywords.control.tokens.filter(t => !contextualControl.has(t.kind));

    // Derive statement-starting keyword lookahead from tokens.tsg for multi-line ASI boundaries
    const stmtStarterWords = [
        ...new Set([
            ...spec.tokens.keywords.declaration.tokens.map(t => t.text),
            ...controlFlowTokens.map(t => t.text),
            "import",
            "export",
            "declare",
            "abstract",
            "async",
        ]),
    ].sort((a, b) => b.length - a.length || a.localeCompare(b));
    const stmtStartLookahead = `(?=^\\s*(?:(?:${stmtStarterWords.map(escapeRegex).join("|")})\\b|@|\\}))`;

    const tripleSlashAttrs = spec.tokens.comments.tripleSlashAttributes
        ?? ["path", "types", "lib", "no-default-lib", "resolution-mode", "preserve", "name"];

    // Strictly reserved expression operator keywords (exclude contextual: of, keyof, infer, is, unique)
    const contextualOps = new Set(["OfKeyword", "KeyOfKeyword", "InferKeyword", "IsKeyword", "UniqueKeyword"]);
    const exprOperatorTokens = spec.tokens.keywords.operator.tokens.filter(t => !contextualOps.has(t.kind));

    // Type-position operator keywords derived from spec.tokens + type productions
    const typeOperatorKinds = new Set([
        "KeyOfKeyword",
        "TypeOfKeyword",
        "ReadonlyKeyword",
        "UniqueKeyword",
        "InferKeyword",
        "ExtendsKeyword",
        "IsKeyword",
        "AssertsKeyword",
        "InKeyword",
        "OutKeyword",
        "NewKeyword",
        "AbstractKeyword",
        "AsKeyword",
        "ImportKeyword",
    ]);
    for (const k of typeProdKeywordKinds) {
        if (["KeyOfKeyword", "TypeOfKeyword", "ReadonlyKeyword", "UniqueKeyword", "InferKeyword", "IsKeyword", "AssertsKeyword"].includes(k)) {
            typeOperatorKinds.add(k);
        }
    }
    const typeOperatorTokens: TokenSpec[] = [...typeOperatorKinds]
        .map(kind => {
            const info = tokenInfo.get(kind);
            return info ? { kind, text: info.text, scope: info.scope } : undefined;
        })
        .filter((t): t is TokenSpec => t !== undefined);

    // Type-position primitive keywords (from tokens.tsg + void)
    const primitiveTypeTokens: TokenSpec[] = [
        ...spec.tokens.keywords.primitiveType.tokens,
        { kind: "VoidKeyword", text: "void", scope: "support.type.primitive.ts" },
    ];

    // Member-position modifiers derived from tokens.tsg
    const memberModifierTokens: TokenSpec[] = [
        ...spec.tokens.keywords.modifier.tokens,
        { kind: "GetKeyword", text: "get", scope: "storage.type.property.ts" },
        { kind: "SetKeyword", text: "set", scope: "storage.type.property.ts" },
    ];

    // Import/export-position contextual keywords derived from tokens.tsg
    const importExportCtxKinds = [
        "FromKeyword",
        "AsKeyword",
        "TypeKeyword",
        "DefaultKeyword",
        "WithKeyword",
        "AssertKeyword",
        "DeferKeyword",
        "SourceKeyword",
        "RequireKeyword",
    ];
    const importExportCtxTokens: TokenSpec[] = importExportCtxKinds
        .map(kind => {
            const info = tokenInfo.get(kind);
            if (!info) return undefined;
            const scope = kind === "TypeKeyword" ? "keyword.control.import.ts" : info.scope;
            return { kind, text: info.text, scope };
        })
        .filter((t): t is TokenSpec => t !== undefined);

    // Derive comment delimiters, shebang, parameter modifiers, declare lookahead,
    // import attribute keywords, and type parameter modifiers from .tsg
    const lineComment = escapeRegex(spec.tokens.comments.line);
    const blockStart = escapeRegex(spec.tokens.comments.blockStart);
    const blockEnd = escapeRegex(spec.tokens.comments.blockEnd);
    const jsdocStart = escapeRegex(spec.tokens.comments.jsdocStart);
    const paramModifierWords = spec.tokens.keywords.modifier.tokens
        .map(t => t.text)
        .filter(w => ["public", "private", "protected", "readonly", "override"].includes(w));
    const declareTargets = [
        ...new Set([
            ...spec.tokens.keywords.declaration.tokens.map(t => t.text).filter(w => w !== "using"),
            "abstract",
            "async",
            "global",
        ]),
    ];
    const importAttrKeywords = [...(spec.productions.ImportAttributes?.grammar?.matchAll(/'(with|assert)'/g) ?? [])]
        .map(m => m[1]);
    const importAttrAlt = importAttrKeywords.length > 0 ? [...new Set(importAttrKeywords)].join("|") : "with|assert";
    const typeParamModMatches = [...(spec.productions.TypeParameter?.grammar?.matchAll(/'(const|in|out)'/g) ?? [])]
        .map(m => m[1]);
    const typeParamModAlt = typeParamModMatches.length > 0 ? [...new Set(typeParamModMatches)].join("|") : "const|in|out";

    const numericPatterns: TmPattern[] = Object.values(spec.tokens.literals).map(lit => ({
        name: s(lit.scope),
        match: lit.pattern,
    }));

    const { declarationPatterns: customSpecDeclPatterns, extraKeywordPatterns } = buildCustomSpecProductionPatterns(
        spec,
        tokenInfo,
        ext,
        id,
    );

    const repository: Record<string, TmPattern> = {
        "shebang": {
            name: s("comment.line.shebang.ts"),
            match: `\\A${spec.tokens.lexical?.shebang ?? "#!.*"}` + "$",
        },

        "comments": {
            patterns: [
                {
                    name: s("comment.line.triple-slash.directive.ts"),
                    begin: "(///)(?=\\s*<)",
                    beginCaptures: { "1": { name: s("punctuation.definition.comment.ts") } },
                    end: "$",
                    patterns: [
                        {
                            match: "(<)(reference|amd-module|amd-dependency)\\b",
                            captures: {
                                "1": { name: s("punctuation.definition.tag.directive.ts") },
                                "2": { name: s("entity.name.tag.directive.ts") },
                            },
                        },
                        {
                            match: `\\b(${tripleSlashAttrs.map(escapeRegex).join("|")})\\s*(=)\\s*("[^"]*"|'[^']*')`,
                            captures: {
                                "1": { name: s("entity.other.attribute-name.directive.ts") },
                                "2": { name: s("punctuation.separator.key-value.ts") },
                                "3": { name: s("string.quoted.double.ts") },
                            },
                        },
                        { name: s("punctuation.definition.tag.directive.ts"), match: "/?>" },
                    ],
                },
                {
                    name: s("comment.block.documentation.ts"),
                    begin: `${jsdocStart}(?!/)`,
                    beginCaptures: { "0": { name: s("punctuation.definition.comment.ts") } },
                    end: blockEnd,
                    endCaptures: { "0": { name: s("punctuation.definition.comment.ts") } },
                    patterns: [
                        {
                            match: "(@import)\\s+([^\\n*]+?)\\s+(from)\\s+(\"[^\"]*\"|'[^']*')",
                            captures: {
                                "1": { name: s("storage.type.class.jsdoc") },
                                "2": { name: s("variable.other.jsdoc") },
                                "3": { name: s("keyword.control.from.ts") },
                                "4": { name: s("string.quoted.double.ts") },
                            },
                        },
                        {
                            match: "(@default)\\b",
                            captures: {
                                "1": { name: s("storage.type.class.jsdoc") },
                            },
                        },
                        {
                            match: "(@(?:param|arg|argument|template|typeParam|property|prop|typedef|callback))\\s+(?:(\\{)([^}]*)(\\})\\s+)?(\\[?\\s*(?:\\.\\.\\.)?[a-zA-Z_$][a-zA-Z0-9_$.]*\\s*(?:=[^\\]]*)?\\]?)",
                            captures: {
                                "1": { name: s("storage.type.class.jsdoc") },
                                "2": { name: s("punctuation.definition.bracket.curly.begin.jsdoc") },
                                "3": { name: s("entity.name.type.instance.jsdoc") },
                                "4": { name: s("punctuation.definition.bracket.curly.end.jsdoc") },
                                "5": { name: s("variable.other.jsdoc") },
                            },
                        },
                        {
                            match: "(@[a-zA-Z][a-zA-Z0-9_-]*)(?:\\s+(\\{)([^}]*)(\\}))?",
                            captures: {
                                "1": { name: s("storage.type.class.jsdoc") },
                                "2": { name: s("punctuation.definition.bracket.curly.begin.jsdoc") },
                                "3": { name: s("entity.name.type.instance.jsdoc") },
                                "4": { name: s("punctuation.definition.bracket.curly.end.jsdoc") },
                            },
                        },
                        {
                            match: "(\\[)([^\\]]+)(\\])(\\()([^)\\s]+)(\\))",
                            captures: {
                                "1": { name: "punctuation.definition.string.begin.markdown" },
                                "2": { name: "string.other.link.title.markdown" },
                                "3": { name: "punctuation.definition.string.end.markdown" },
                                "4": { name: "punctuation.definition.metadata.markdown" },
                                "5": { name: "markup.underline.link.markdown" },
                                "6": { name: "punctuation.definition.metadata.markdown" },
                            },
                        },
                    ],
                },
                {
                    name: s("comment.block.ts"),
                    begin: blockStart,
                    beginCaptures: { "0": { name: s("punctuation.definition.comment.ts") } },
                    end: blockEnd,
                    endCaptures: { "0": { name: s("punctuation.definition.comment.ts") } },
                },
                {
                    name: s("comment.line.double-slash.ts"),
                    begin: lineComment,
                    beginCaptures: { "0": { name: s("punctuation.definition.comment.ts") } },
                    end: "$",
                },
            ],
        },

        "strings": {
            patterns: [
                {
                    name: s("string.template.raw.ts"),
                    begin: "\\b(String)(\\.)(raw)\\s*(`)",
                    beginCaptures: {
                        "1": { name: s("support.class.builtin.ts") },
                        "2": { name: s("punctuation.accessor.ts") },
                        "3": { name: s("entity.name.function.ts") },
                        "4": { name: s("punctuation.definition.string.template.begin.ts") },
                    },
                    end: "`",
                    endCaptures: { "0": { name: s("punctuation.definition.string.template.end.ts") } },
                    patterns: [{ include: "#template-substitution" }],
                },
                {
                    name: s("string.quoted.double.ts"),
                    begin: '"',
                    beginCaptures: { "0": { name: s("punctuation.definition.string.begin.ts") } },
                    end: '"',
                    endCaptures: { "0": { name: s("punctuation.definition.string.end.ts") } },
                    patterns: [{ include: "#string-escape" }],
                },
                {
                    name: s("string.quoted.single.ts"),
                    begin: "'",
                    beginCaptures: { "0": { name: s("punctuation.definition.string.begin.ts") } },
                    end: "'",
                    endCaptures: { "0": { name: s("punctuation.definition.string.end.ts") } },
                    patterns: [{ include: "#string-escape" }],
                },
                {
                    name: s("string.template.ts"),
                    begin: "`",
                    beginCaptures: { "0": { name: s("punctuation.definition.string.template.begin.ts") } },
                    end: "`",
                    endCaptures: { "0": { name: s("punctuation.definition.string.template.end.ts") } },
                    patterns: [
                        { include: "#string-escape" },
                        { include: "#template-substitution" },
                    ],
                },
            ],
        },

        "string-escape": {
            patterns: [
                {
                    name: s("constant.character.escape.ts"),
                    match: `\\\\(?:x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|u\\{[0-9a-fA-F]+\\}|[${escapeRegex(Object.keys(spec.tokens.escapes ?? {}).join(""))}0\\\\]|.)`,
                },
            ],
        },

        "template-substitution": {
            name: s("meta.template.expression.ts"),
            begin: "\\$\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.template-expression.begin.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.template-expression.end.ts") } },
            patterns: [{ include: "#expression" }],
        },

        "regex": {
            name: s("string.regexp.ts"),
            begin: "(?:^|(?<=[=(:,\\[!&|?{};]|\\breturn\\b|\\bcase\\b|\\bthrow\\b))\\s*(/)(?![/*])",
            beginCaptures: { "1": { name: s("punctuation.definition.string.begin.ts") } },
            end: `(/)([${escapeRegex(Object.keys(spec.tokens.regexFlags ?? {}).join("") || "dgimsuvy")}]*)`,
            endCaptures: {
                "1": { name: s("punctuation.definition.string.end.ts") },
                "2": { name: s("keyword.other.ts") },
            },
            patterns: [
                { name: "constant.character.character-class.regexp", match: "\\\\[dDwWsSbB]" },
                { name: s("constant.character.escape.ts"), match: "\\\\(?:c[a-zA-Z]|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|u\\{[0-9a-fA-F]+\\}|.)" },
                {
                    name: s("constant.other.character-class.set.regexp"),
                    begin: "\\[",
                    end: "\\]",
                    patterns: [
                        { name: "constant.character.character-class.regexp", match: "\\\\[dDwWsSbB]" },
                        { name: s("constant.character.escape.ts"), match: "\\\\(?:c[a-zA-Z]|.)" },
                    ],
                },
                { name: "keyword.control.anchor.regexp", match: "[\\^$]" },
                { name: "keyword.operator.quantifier.regexp", match: "(?:[?*+]|\\{\\d+(?:,\\d*)?\\})\\??" },
                { name: "keyword.operator.or.regexp", match: "\\|" },
            ],
        },

        "numbers": {
            patterns: numericPatterns,
        },

        "decorators": {
            patterns: [
                {
                    name: s("meta.decorator.ts"),
                    match: `(@)(${id}(?:\\.${id})*)(?=\\s*(?:<[^>=]*>)?\\s*\\()`,
                    captures: {
                        "1": { name: s("punctuation.decorator.ts") },
                        "2": { name: s("entity.name.function.ts") },
                    },
                },
                {
                    name: s("meta.decorator.ts"),
                    match: `(@)(${id}(?:\\.${id})*)`,
                    captures: {
                        "1": { name: s("punctuation.decorator.ts") },
                        "2": { name: s("variable.other.readwrite.ts") },
                    },
                },
            ],
        },

        // ── Import / Export statements ─────────────────────────────────────
        "import-export": {
            patterns: [
                {
                    name: s("meta.import.ts"),
                    begin: "\\b(import)\\b(?!\\s*[.(])",
                    beginCaptures: { "1": { name: s("keyword.control.import.ts") } },
                    end: ";|(?=$|\\n)(?<=['\"])",
                    endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#strings" },
                        { include: "#import-export-block" },
                        { include: "#import-attributes" },
                        ...keywordMatchPatterns(importExportCtxTokens, "keyword.control.import.ts", ext),
                        { name: s("constant.language.import-export-all.ts"), match: "\\*" },
                        { name: s("keyword.operator.assignment.ts"), match: "=" },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                        { name: s("meta.brace.round.ts"), match: "[()]" },
                        { name: s("variable.other.readwrite.alias.ts"), match: `\\b${id}\\b` },
                    ],
                },
                {
                    name: s("meta.export.ts"),
                    begin: "\\b(export)\\b(?=\\s+(?:type\\s*\\{|\\{|\\*|from\\b|as\\s+namespace\\b|=))",
                    beginCaptures: { "1": { name: s("keyword.control.export.ts") } },
                    end: ";|(?=$|\\n)(?<=['\"])",
                    endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#strings" },
                        { include: "#import-export-block" },
                        { include: "#import-attributes" },
                        ...keywordMatchPatterns(importExportCtxTokens, "keyword.control.export.ts", ext),
                        { name: s("storage.type.namespace.ts"), match: "\\bnamespace\\b" },
                        { name: s("constant.language.import-export-all.ts"), match: "\\*" },
                        { name: s("keyword.operator.assignment.ts"), match: "=" },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                        { name: s("variable.other.readwrite.alias.ts"), match: `\\b${id}\\b` },
                    ],
                },
                {
                    name: s("keyword.control.export.ts"),
                    match: "(?<![.$])\\bexport\\b(?!\\$)",
                },
            ],
        },

        "import-export-block": {
            name: s("meta.block.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#strings" },
                { name: s("keyword.control.import.ts"), match: "\\btype\\b(?=\\s+[a-zA-Z_$'\"])" },
                { name: s("keyword.control.as.ts"), match: "\\bas\\b" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
                { name: s("variable.other.readwrite.alias.ts"), match: `\\b${id}\\b` },
            ],
        },

        "import-attributes": {
            name: s("meta.import-attributes.ts"),
            begin: `\\b(${importAttrAlt})\\s*(\\{)`,
            beginCaptures: {
                "1": { name: s("keyword.control.with.ts") },
                "2": { name: s("punctuation.definition.block.ts") },
            },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#strings" },
                { name: s("punctuation.separator.key-value.ts"), match: ":" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
                { name: s("meta.object-literal.key.ts"), match: `\\b${id}\\b` },
            ],
        },

        // ── Stateful Declarations ──────────────────────────────────────────
        "class-declaration": {
            name: s("meta.class.ts"),
            begin: `(?<![.$])\\b(?:(abstract)\\s+)?(class)\\b(?:\\s+(${id}))?`,
            beginCaptures: {
                "1": { name: s("storage.modifier.ts") },
                "2": { name: s("storage.type.class.ts") },
                "3": { name: s("entity.name.type.class.ts") },
            },
            end: "(?<=\\})",
            patterns: [
                { include: "#comments" },
                { include: "#type-parameters" },
                { include: "#heritage-clause" },
                { include: "#class-body" },
            ],
        },

        "class-body": {
            name: s("meta.class.body.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#decorators" },
                // Static initialization block: static { ... }
                {
                    name: s("meta.block.static.ts"),
                    begin: "\\b(static)\\s*(?=\\{)",
                    beginCaptures: { "1": { name: s("storage.modifier.ts") } },
                    end: "(?<=\\})",
                    patterns: [{ include: "#block" }],
                },
                // Constructor
                {
                    name: s("meta.method.declaration.ts"),
                    begin: "\\b(constructor)\\s*(?=\\()",
                    beginCaptures: { "1": { name: s("storage.type.ts") } },
                    end: "(?<=\\})|;|(?=$)(?<![({[,:])",
                    endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#parameters" },
                        { include: "#block" },
                    ],
                },
                // Index signature: [key: Type]: Type
                {
                    name: s("meta.indexer.declaration.ts"),
                    begin: "\\[(?=\\s*[a-zA-Z_$][a-zA-Z0-9_$]*\\s*:)",
                    beginCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    end: "\\]",
                    endCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    patterns: [
                        { include: "#comments" },
                        {
                            match: `\\b(${id})\\s*(?=:)`,
                            captures: { "1": { name: s("variable.parameter.ts") } },
                        },
                        { include: "#type-annotation" },
                    ],
                },
                // Computed member name: [expr]
                {
                    begin: "\\[",
                    beginCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    end: "\\]",
                    endCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    patterns: [{ include: "#expression" }],
                },
                // Member modifiers (only active inside class body!)
                ...keywordMatchPatterns(memberModifierTokens, "storage.modifier.ts", ext),
                // Method declaration: name<T>(...) : Ret { ... }
                {
                    name: s("meta.method.declaration.ts"),
                    begin: `(?:(\\*?)\\s*)(#?${id})(\\?)?(?=\\s*(?:<[^>]*>\\s*)?\\()`,
                    beginCaptures: {
                        "1": { name: s("keyword.generator.asterisk.ts") },
                        "2": { name: s("entity.name.function.ts") },
                        "3": { name: s("keyword.operator.optional.ts") },
                    },
                    end: "(?<=\\})|;|(?=$)(?<![({[,:|&=>])",
                    endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-parameters" },
                        { include: "#parameters" },
                        { include: "#return-type" },
                        { include: "#block" },
                    ],
                },
                // Field declaration: #?prop[?!]?: Type = expr;
                {
                    name: s("meta.field.declaration.ts"),
                    match: `(#?${id})([?!])?(?=\\s*(?:[:=;}]|$))`,
                    captures: {
                        "1": { name: s("variable.object.property.ts") },
                        "2": { name: s("keyword.operator.optional.ts") },
                    },
                },
                { include: "#type-annotation" },
                {
                    begin: "=",
                    beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                    end: ";|(?=[}])|(?=$)(?<![=,({[+\\-*/&|?:])",
                    endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
                    patterns: [{ include: "#expression" }],
                },
                { include: "#strings" },
                { include: "#numbers" },
                { include: "#block" },
                { name: s("punctuation.terminator.statement.ts"), match: ";" },
            ],
        },

        "interface-declaration": {
            name: s("meta.interface.ts"),
            begin: `(?<![.$])\\b(interface)\\s+(${id})`,
            beginCaptures: {
                "1": { name: s("storage.type.interface.ts") },
                "2": { name: s("entity.name.type.interface.ts") },
            },
            end: "(?<=\\})",
            patterns: [
                { include: "#comments" },
                { include: "#type-parameters" },
                { include: "#heritage-clause" },
                { include: "#interface-body" },
            ],
        },

        "interface-body": {
            name: s("meta.interface.body.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [{ include: "#type-members" }],
        },

        "type-members": {
            patterns: [
                { include: "#comments" },
                { name: s("storage.modifier.ts"), match: "(?<![.$])\\b(?:readonly|new)\\b(?!\\$)" },
                { name: s("keyword.operator.type.modifier.ts"), match: "[+-](?=readonly\\b|\\?)" },
                // Mapped type / index signature: [K in keyof T as P] or [key: Type]
                {
                    begin: "\\[",
                    beginCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    end: "\\]",
                    endCaptures: { "0": { name: s("meta.brace.square.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { name: s("keyword.operator.expression.in.ts"), match: "\\bin\\b" },
                        { name: s("keyword.control.as.ts"), match: "\\bas\\b" },
                        {
                            match: `\\b(${id})\\s*(?=:)`,
                            captures: { "1": { name: s("variable.parameter.ts") } },
                        },
                        { include: "#type-annotation" },
                        { include: "#type" },
                    ],
                },
                // Method signature: name?<T>(params): ReturnType
                {
                    match: `(${id})(\\?)?(?=\\s*(?:<[^>]*>\\s*)?\\()`,
                    captures: {
                        "1": { name: s("entity.name.function.ts") },
                        "2": { name: s("keyword.operator.optional.ts") },
                    },
                },
                // Property signature: name?: Type
                {
                    match: `(${id})(\\?)?(?=\\s*:)`,
                    captures: {
                        "1": { name: s("variable.object.property.ts") },
                        "2": { name: s("keyword.operator.optional.ts") },
                    },
                },
                { include: "#strings" },
                { include: "#numbers" },
                { include: "#type-parameters" },
                { include: "#parameters" },
                { include: "#return-type" },
                { name: s("punctuation.terminator.statement.ts"), match: "[;,]" },
            ],
        },

        "type-alias-declaration": {
            name: s("meta.type.declaration.ts"),
            begin: `(?<![.$])\\b(type)\\s+(${id})(?=\\s*[<=])`,
            beginCaptures: {
                "1": { name: s("storage.type.type.ts") },
                "2": { name: s("entity.name.type.alias.ts") },
            },
            end: `;|${stmtStartLookahead}`,
            endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#type-parameters" },
                {
                    begin: "=",
                    beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                    end: `(?=;)|${stmtStartLookahead}`,
                    patterns: [{ include: "#type" }],
                },
            ],
        },

        "enum-declaration": {
            name: s("meta.enum.declaration.ts"),
            begin: `(?<![.$])\\b(?:(const)\\s+)?(enum)\\s+(${id})`,
            beginCaptures: {
                "1": { name: s("storage.modifier.ts") },
                "2": { name: s("storage.type.enum.ts") },
                "3": { name: s("entity.name.type.enum.ts") },
            },
            end: "(?<=\\})",
            patterns: [
                { include: "#comments" },
                {
                    begin: "\\{",
                    beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
                    end: "\\}",
                    endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
                    patterns: [
                        { include: "#comments" },
                        {
                            match: `\\b(${id})\\b(?=\\s*(?:[=,}]|$))`,
                            captures: { "1": { name: s("variable.other.enummember.ts") } },
                        },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: ",|(?=\\})",
                            endCaptures: { "0": { name: s("punctuation.separator.comma.ts") } },
                            patterns: [{ include: "#expression" }],
                        },
                        { include: "#strings" },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
            ],
        },

        "namespace-declaration": {
            name: s("meta.namespace.declaration.ts"),
            begin: `(?<![.$])\\b(namespace|module)\\s+(?:(${id}(?:\\.${id})*)|("[^"]*"|'[^']*'))`,
            beginCaptures: {
                "1": { name: s("storage.type.namespace.ts") },
                "2": { name: s("entity.name.type.module.ts") },
                "3": { name: s("string.quoted.double.ts") },
            },
            end: "(?<=\\})|;",
            endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#import-attributes" },
                { include: "#block" },
            ],
        },

        "function-declaration": {
            name: s("meta.function.ts"),
            begin: `(?<![.$])\\b(?:(async)\\s+)?(function)\\s*(\\*?)\\s*(?:(${id}))?(?=\\s*[(<])`,
            beginCaptures: {
                "1": { name: s("storage.modifier.async.ts") },
                "2": { name: s("storage.type.function.ts") },
                "3": { name: s("keyword.generator.asterisk.ts") },
                "4": { name: s("entity.name.function.ts") },
            },
            end: "(?<=\\})|;|(?=$)(?<![({[,:|&=>])",
            endCaptures: { "0": { name: s("punctuation.terminator.statement.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#type-parameters" },
                { include: "#parameters" },
                { include: "#return-type" },
                { include: "#block" },
            ],
        },

        "variable-declaration": {
            patterns: [
                {
                    name: s("meta.var.expr.ts"),
                    begin: "(?<![.$])\\b(const)\\b(?!\\s+enum\\b)",
                    beginCaptures: { "1": { name: s("storage.type.ts") } },
                    end: `(?=[;})])|(?=$)(?<![=,({[+\\-*/&|?:])|(?=\\bin\\b|\\bof\\b)|${stmtStartLookahead}`,
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern-const" },
                        {
                            match: `\\b(${id})(!)?(?=\\s*(?:/\\*.*?\\*/\\s*)*(?:[:=,;]|$)|\\s+(?:in|of)\\b)`,
                            captures: {
                                "1": { name: s("variable.other.constant.ts") },
                                "2": { name: s("keyword.operator.definiteassignment.ts") },
                            },
                        },
                        { include: "#type-annotation" },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[;})])|(?=$)(?<![=,({[+\\-*/&|?:])|,(?=\\s*(?:[a-zA-Z_$[{]))",
                            endCaptures: { "0": { name: s("punctuation.separator.comma.ts") } },
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
                {
                    name: s("meta.var.expr.ts"),
                    begin: "(?<![.$])\\b(?:(?:(await)[ \\t]+)?(using)(?=[ \\t]+[a-zA-Z_$])|(let|var)\\b)",
                    beginCaptures: {
                        "1": { name: s("keyword.control.flow.ts") },
                        "2": { name: s("storage.type.ts") },
                        "3": { name: s("storage.type.ts") },
                    },
                    end: `(?=[;})])|(?=$)(?<![=,({[+\\-*/&|?:])|(?=\\bin\\b|\\bof\\b)|${stmtStartLookahead}`,
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern" },
                        {
                            match: `\\b(${id})(!)?(?=\\s*(?:/\\*.*?\\*/\\s*)*(?:[:=,;]|$)|\\s+(?:in|of)\\b)`,
                            captures: {
                                "1": { name: s("variable.other.readwrite.ts") },
                                "2": { name: s("keyword.operator.definiteassignment.ts") },
                            },
                        },
                        { include: "#type-annotation" },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[;})])|(?=$)(?<![=,({[+\\-*/&|?:])|,(?=\\s*(?:[a-zA-Z_$[{]))",
                            endCaptures: { "0": { name: s("punctuation.separator.comma.ts") } },
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
            ],
        },

        "binding-pattern-const": {
            patterns: [
                {
                    begin: "\\{",
                    beginCaptures: { "0": { name: s("punctuation.definition.binding-pattern.object.ts") } },
                    end: "\\}",
                    endCaptures: { "0": { name: s("punctuation.definition.binding-pattern.object.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern-const" },
                        { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                        {
                            match: `\\b(${id})\\s*(:)`,
                            captures: {
                                "1": { name: s("meta.object-literal.key.ts") },
                                "2": { name: s("punctuation.separator.key-value.ts") },
                            },
                        },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[,}])",
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("variable.other.constant.object.ts"), match: `\\b${id}\\b` },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
                {
                    begin: "\\[",
                    beginCaptures: { "0": { name: s("punctuation.definition.binding-pattern.array.ts") } },
                    end: "\\]",
                    endCaptures: { "0": { name: s("punctuation.definition.binding-pattern.array.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern-const" },
                        { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[,\\]])",
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("variable.other.constant.ts"), match: `\\b${id}\\b` },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
            ],
        },

        "binding-pattern": {
            patterns: [
                {
                    begin: "\\{",
                    beginCaptures: { "0": { name: s("punctuation.definition.binding-pattern.object.ts") } },
                    end: "\\}",
                    endCaptures: { "0": { name: s("punctuation.definition.binding-pattern.object.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern" },
                        { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                        {
                            match: `\\b(${id})\\s*(:)`,
                            captures: {
                                "1": { name: s("meta.object-literal.key.ts") },
                                "2": { name: s("punctuation.separator.key-value.ts") },
                            },
                        },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[,}])",
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("variable.other.readwrite.ts"), match: `\\b${id}\\b` },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
                {
                    begin: "\\[",
                    beginCaptures: { "0": { name: s("punctuation.definition.binding-pattern.array.ts") } },
                    end: "\\]",
                    endCaptures: { "0": { name: s("punctuation.definition.binding-pattern.array.ts") } },
                    patterns: [
                        { include: "#comments" },
                        { include: "#binding-pattern" },
                        { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                        {
                            begin: "=",
                            beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                            end: "(?=[,\\]])",
                            patterns: [{ include: "#expression" }],
                        },
                        { name: s("variable.other.readwrite.ts"), match: `\\b${id}\\b` },
                        { name: s("punctuation.separator.comma.ts"), match: "," },
                    ],
                },
            ],
        },

        // ── Heritage, Parameters, Type Parameters, Type Annotations ────────
        "heritage-clause": {
            name: s("meta.heritage-clause.ts"),
            begin: "\\b(extends|implements)\\b",
            beginCaptures: { "1": { name: s("storage.modifier.ts") } },
            end: "(?=\\{|\\bimplements\\b)",
            patterns: [
                { include: "#comments" },
                { include: "#type-arguments" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
                { name: s("punctuation.accessor.ts"), match: "\\." },
                { name: s("entity.other.inherited-class.ts"), match: `\\b${id}\\b` },
            ],
        },

        "parameters": {
            name: s("meta.parameters.ts"),
            begin: "\\(",
            beginCaptures: { "0": { name: s("punctuation.definition.parameters.begin.ts") } },
            end: "\\)",
            endCaptures: { "0": { name: s("punctuation.definition.parameters.end.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#decorators" },
                { name: s("storage.modifier.ts"), match: `(?<![.$])\\b(?:${paramModifierWords.map(escapeRegex).join("|")})\\b(?!\\$)` },
                { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                { name: s("variable.language.this.ts"), match: "\\bthis\\b(?=\\s*:)" },
                { include: "#binding-pattern" },
                {
                    match: `\\b(${id})(\\?)?(?=\\s*[:,=)])`,
                    captures: {
                        "1": { name: s("variable.parameter.ts") },
                        "2": { name: s("keyword.operator.optional.ts") },
                    },
                },
                { include: "#type-annotation" },
                {
                    begin: "=",
                    beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                    end: "(?=[,)])",
                    patterns: [{ include: "#expression" }],
                },
                { name: s("punctuation.separator.parameter.ts"), match: "," },
            ],
        },

        "type-parameters": {
            name: s("meta.type.parameters.ts"),
            begin: "<",
            beginCaptures: { "0": { name: s("punctuation.definition.typeparameters.begin.ts") } },
            end: ">",
            endCaptures: { "0": { name: s("punctuation.definition.typeparameters.end.ts") } },
            patterns: [
                { include: "#comments" },
                { name: s("storage.modifier.ts"), match: `\\b(?:${typeParamModAlt})\\b` },
                {
                    begin: "\\b(extends)\\b",
                    beginCaptures: { "1": { name: s("storage.modifier.ts") } },
                    end: "(?=[=,>])",
                    patterns: [{ include: "#type" }],
                },
                {
                    begin: "=",
                    beginCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                    end: "(?=[,>])",
                    patterns: [{ include: "#type" }],
                },
                { name: s("entity.name.type.ts"), match: `\\b${id}\\b` },
                { name: s("punctuation.separator.comma.ts"), match: "," },
            ],
        },

        "type-annotation": {
            name: s("meta.type.annotation.ts"),
            begin: ":",
            beginCaptures: { "0": { name: s("keyword.operator.type.annotation.ts") } },
            end: `(?=[;,)}]|=(?!>)|\\]$)|${stmtStartLookahead}`,
            patterns: [{ include: "#type" }],
        },

        "return-type": {
            name: s("meta.return.type.ts"),
            begin: ":",
            beginCaptures: { "0": { name: s("keyword.operator.type.annotation.ts") } },
            end: "(?=[;,)}]|=(?!>))|(?=$)(?<![:|&=>])|(?:(?<=[^:|&>\\s])|(?<=[^=]>))\\s*(?=\\{)",
            patterns: [
                { include: "#comments" },
                {
                    match: `\\b(asserts)\\s+(this|${id})(?:\\s+(is)\\b)?`,
                    captures: {
                        "1": { name: s("keyword.control.asserts.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("keyword.operator.expression.is.ts") },
                    },
                },
                {
                    match: `\\b(this|${id})\\s+(is)\\b`,
                    captures: {
                        "1": { name: s("variable.parameter.ts") },
                        "2": { name: s("keyword.operator.expression.is.ts") },
                    },
                },
                { include: "#type" },
            ],
        },

        "arrow-return-type": {
            name: s("meta.return.type.arrow.ts"),
            begin: ":",
            beginCaptures: { "0": { name: s("keyword.operator.type.annotation.ts") } },
            end: "(?=[{;,)}=]|=>)",
            patterns: [
                { include: "#comments" },
                {
                    match: `\\b(asserts)\\s+(this|${id})(?:\\s+(is)\\b)?`,
                    captures: {
                        "1": { name: s("keyword.control.asserts.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("keyword.operator.expression.is.ts") },
                    },
                },
                {
                    match: `\\b(this|${id})\\s+(is)\\b`,
                    captures: {
                        "1": { name: s("variable.parameter.ts") },
                        "2": { name: s("keyword.operator.expression.is.ts") },
                    },
                },
                { include: "#type" },
            ],
        },

        // ── Type Context (lowered from types.tsg + tokens.tsg) ─────────────
        "type": {
            patterns: [
                { include: "#comments" },
                { include: "#type-primitives" },
                { include: "#type-operators" },
                { include: "#type-template-literal" },
                { include: "#strings" },
                { include: "#numbers" },
                { include: "#type-tuple" },
                { include: "#type-object" },
                { include: "#type-paren-or-fn" },
                { include: "#type-arguments" },
                { include: "#type-reference" },
            ],
        },

        "type-primitives": {
            patterns: [
                ...keywordMatchPatterns(primitiveTypeTokens, spec.tokens.keywords.primitiveType.scope, ext),
                ...keywordMatchPatterns(spec.tokens.keywords.literal.tokens, spec.tokens.keywords.literal.scope, ext),
                { name: s("variable.language.this.ts"), match: "(?<![.$])\\bthis\\b(?!\\$)" },
            ],
        },

        "type-operators": {
            patterns: [
                ...keywordMatchPatterns(typeOperatorTokens, "keyword.operator.expression.ts", ext),
                { name: s("storage.type.function.arrow.ts"), match: "=>" },
                { name: s("keyword.operator.rest.ts"), match: "\\.\\.\\." },
                { name: s("keyword.operator.type.ts"), match: "[|&]" },
                { name: s("keyword.operator.ternary.ts"), match: "[?:]" },
            ],
        },

        "type-tuple": {
            name: s("meta.type.tuple.ts"),
            begin: "\\[",
            beginCaptures: { "0": { name: s("meta.brace.square.ts") } },
            end: "\\]",
            endCaptures: { "0": { name: s("meta.brace.square.ts") } },
            patterns: [
                { include: "#comments" },
                {
                    match: `(\\.\\.\\.)?\\s*(${id})(\\?)?\\s*(:)`,
                    captures: {
                        "1": { name: s("keyword.operator.rest.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("keyword.operator.optional.ts") },
                        "4": { name: s("keyword.operator.type.annotation.ts") },
                    },
                },
                { include: "#type" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
            ],
        },

        "type-object": {
            name: s("meta.object.type.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [{ include: "#type-members" }],
        },

        "type-paren-or-fn": {
            name: s("meta.type.paren.cover.ts"),
            begin: "\\(",
            beginCaptures: { "0": { name: s("meta.brace.round.ts") } },
            end: "\\)",
            endCaptures: { "0": { name: s("meta.brace.round.ts") } },
            patterns: [
                { include: "#comments" },
                {
                    match: `(\\.\\.\\.)?\\s*(${id})(\\?)?\\s*(:)`,
                    captures: {
                        "1": { name: s("keyword.operator.rest.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("keyword.operator.optional.ts") },
                        "4": { name: s("keyword.operator.type.annotation.ts") },
                    },
                },
                { include: "#type" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
            ],
        },

        "type-template-literal": {
            name: s("string.template.ts"),
            begin: "`",
            beginCaptures: { "0": { name: s("punctuation.definition.string.template.begin.ts") } },
            end: "`",
            endCaptures: { "0": { name: s("punctuation.definition.string.template.end.ts") } },
            patterns: [
                { include: "#string-escape" },
                {
                    name: s("meta.template.expression.ts"),
                    begin: "\\$\\{",
                    beginCaptures: { "0": { name: s("punctuation.definition.template-expression.begin.ts") } },
                    end: "\\}",
                    endCaptures: { "0": { name: s("punctuation.definition.template-expression.end.ts") } },
                    patterns: [{ include: "#type" }],
                },
            ],
        },

        "type-arguments": {
            name: s("meta.type.parameters.ts"),
            begin: "<",
            beginCaptures: { "0": { name: s("punctuation.definition.typeparameters.begin.ts") } },
            end: ">",
            endCaptures: { "0": { name: s("punctuation.definition.typeparameters.end.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#type" },
                { name: s("punctuation.separator.comma.ts"), match: "," },
            ],
        },

        "type-reference": {
            patterns: [
                {
                    match: `\\b(${id})\\s*(\\.)`,
                    captures: {
                        "1": { name: s("entity.name.type.module.ts") },
                        "2": { name: s("punctuation.accessor.ts") },
                    },
                },
                {
                    name: s("entity.name.type.ts"),
                    match: `\\b${id}\\b`,
                },
            ],
        },

        // ── Type Assertions (derived from precedence.tsg rhsIsType ops) ────
        "type-assertion": {
            patterns: [
                {
                    match: "\\b(as)\\s+(const)\\b",
                    captures: {
                        "1": { name: s("keyword.control.as.ts") },
                        "2": { name: s("entity.name.type.ts") },
                    },
                },
                ...typeAssertionOps.map(op => ({
                    name: s("meta.type.assertion.ts"),
                    begin: `(?<=[\\w$)\\]'"\`}])\\s+(${escapeRegex(op)})\\b(?=\\s*(?:$|[a-zA-Z_$([{\`'"]|typeof\\b|keyof\\b|readonly\\b))`,
                    beginCaptures: { "1": { name: s(`keyword.control.${op}.ts`) } },
                    end: `(?=[;,)}\\]])|(?=\\s*(?:&&|\\|\\||\\?\\?|===|!==|==|!=|=>))|(?=\\s+(?:${typeAssertionOps.map(escapeRegex).join("|")})\\b)|${stmtStartLookahead}`,
                    patterns: [{ include: "#type" }],
                })),
            ],
        },

        // ── Control Statements & For Loops ─────────────────────────────────
        "for-loop": {
            name: s("meta.for.ts"),
            begin: "(?<![.$])\\b(for)\\b(?:\\s+(await)\\b)?\\s*(\\()",
            beginCaptures: {
                "1": { name: s("keyword.control.loop.ts") },
                "2": { name: s("keyword.control.flow.ts") },
                "3": { name: s("meta.brace.round.ts") },
            },
            end: "\\)",
            endCaptures: { "0": { name: s("meta.brace.round.ts") } },
            patterns: [
                { include: "#comments" },
                { include: "#variable-declaration" },
                { name: s("keyword.operator.expression.of.ts"), match: "(?<![.$])\\bof\\b(?!\\$)" },
                { include: "#expression" },
            ],
        },

        "control-statements": {
            patterns: [
                { include: "#for-loop" },
                ...keywordMatchPatterns(controlFlowTokens, spec.tokens.keywords.control.scope, ext),
            ],
        },

        // ── Expressions ────────────────────────────────────────────────────
        "arrow-function": {
            patterns: [
                {
                    name: s("meta.arrow.ts"),
                    begin: jsx
                        ? `(?<![.$])(?:\\b(async)\\s+(?=<(?:[^<>;={}]|<[^<>;={}]*>)*>\\s*\\()|(?=<(?:const\\s+)?${id}(?:\\s*,|\\s+extends\\b)(?:[^<>;={}]|<[^<>;={}]*>)*>\\s*\\())`
                        : `(?<![.$])(?:\\b(async)\\s+)?(?=<(?:const\\s+|in\\s+|out\\s+)?${id}(?:[^<>;={}]|<[^<>;={}]*>)*>\\s*\\()`,
                    beginCaptures: {
                        "1": { name: s("storage.modifier.async.ts") },
                    },
                    end: "(?<=\\})|=>(?!\\s*\\{)|(?=[;{}])",
                    endCaptures: {
                        "0": { name: s("storage.type.function.arrow.ts") },
                    },
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-parameters" },
                        { include: "#parameters" },
                        { include: "#arrow-return-type" },
                        {
                            name: s("meta.block.ts"),
                            begin: "(=>)\\s*(\\{)",
                            beginCaptures: {
                                "1": { name: s("storage.type.function.arrow.ts") },
                                "2": { name: s("punctuation.definition.block.ts") },
                            },
                            end: "\\}",
                            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
                            patterns: [{ include: "#statements" }],
                        },
                    ],
                },
                {
                    name: s("meta.arrow.ts"),
                    begin: `(?<![.$])(?:\\b(async)\\s+)?(?=\\([^()]*\\)\\s*(?::\\s*[^=>{;]+)?\\s*=>|\\(\\s*(?:\\.\\.\\.${id}|${id}\\??\\s*:))`,
                    beginCaptures: {
                        "1": { name: s("storage.modifier.async.ts") },
                    },
                    end: "(?<=\\})|=>(?!\\s*\\{)|(?=[;{}])",
                    endCaptures: {
                        "0": { name: s("storage.type.function.arrow.ts") },
                    },
                    patterns: [
                        { include: "#comments" },
                        { include: "#parameters" },
                        { include: "#arrow-return-type" },
                        {
                            name: s("meta.block.ts"),
                            begin: "(=>)\\s*(\\{)",
                            beginCaptures: {
                                "1": { name: s("storage.type.function.arrow.ts") },
                                "2": { name: s("punctuation.definition.block.ts") },
                            },
                            end: "\\}",
                            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
                            patterns: [{ include: "#statements" }],
                        },
                    ],
                },
                {
                    name: s("meta.arrow.ts"),
                    begin: `(?<![.$])\\b(?:(async)\\s+)?(${id})\\s*(=>)\\s*(\\{)`,
                    beginCaptures: {
                        "1": { name: s("storage.modifier.async.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("storage.type.function.arrow.ts") },
                        "4": { name: s("punctuation.definition.block.ts") },
                    },
                    end: "\\}",
                    endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
                    patterns: [{ include: "#statements" }],
                },
                {
                    name: s("meta.arrow.ts"),
                    match: `(?<![.$])\\b(?:(async)\\s+)?(${id})\\s*(=>)`,
                    captures: {
                        "1": { name: s("storage.modifier.async.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("storage.type.function.arrow.ts") },
                    },
                },
            ],
        },

        "object-literal": {
            name: s("meta.objectliteral.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [
                { include: "#comments" },
                // Object method with multiline generic type parameters: name<\n...>(...) { ... }
                {
                    name: s("meta.method.declaration.ts"),
                    begin: `(?<![.$])\\b(?:(async)\\s+)?(?:(\\*?)\\s*)(${id})(?=\\s*<\\s*$)`,
                    beginCaptures: {
                        "1": { name: s("storage.modifier.async.ts") },
                        "2": { name: s("keyword.generator.asterisk.ts") },
                        "3": { name: s("entity.name.function.ts") },
                    },
                    end: "(?<=\\})",
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-parameters" },
                        { include: "#parameters" },
                        { include: "#return-type" },
                        { include: "#block" },
                    ],
                },
                {
                    match: `(?<![.$])\\b(${id})\\s*(:)(?!:)`,
                    captures: {
                        "1": { name: s("meta.object-literal.key.ts") },
                        "2": { name: s("punctuation.separator.key-value.ts") },
                    },
                },
                { include: "#expression" },
            ],
        },

        "paren-expression": {
            begin: "\\(",
            beginCaptures: { "0": { name: s("meta.brace.round.ts") } },
            end: "\\)",
            endCaptures: { "0": { name: s("meta.brace.round.ts") } },
            patterns: [
                // Multiline typed arrow parameters when '(' starts on its own line
                {
                    begin: `^\\s*(?:(\\.\\.\\.)\\s*)?(${id})(\\?)?\\s*(:)(?!:)`,
                    beginCaptures: {
                        "1": { name: s("keyword.operator.rest.ts") },
                        "2": { name: s("variable.parameter.ts") },
                        "3": { name: s("keyword.operator.optional.ts") },
                        "4": { name: s("keyword.operator.type.annotation.ts") },
                    },
                    end: "(?=[,)])|=(?!>)|$",
                    endCaptures: { "0": { name: s("keyword.operator.assignment.ts") } },
                    patterns: [{ include: "#type" }],
                },
                { include: "#expression" },
            ],
        },

        "new-expression": {
            name: s("meta.new.ts"),
            match: `(?<![.$])\\b(new)\\s+(${id})`,
            captures: {
                "1": { name: s("keyword.operator.new.ts") },
                "2": { name: s("entity.name.type.ts") },
            },
        },

        "block": {
            name: s("meta.block.ts"),
            begin: "\\{",
            beginCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            end: "\\}",
            endCaptures: { "0": { name: s("punctuation.definition.block.ts") } },
            patterns: [{ include: "#statements" }],
        },

        "function-calls": {
            patterns: [
                {
                    begin: `(?<![.$])\\b(${id})(?=\\s*<(?:[^<>;={}]|<(?:[^<>;={}]|<[^<>;={}]*>)*>)*>\\s*\\()`,
                    beginCaptures: {
                        "1": { name: s("entity.name.function.ts") },
                    },
                    end: "(?=\\s*\\()",
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-arguments" },
                    ],
                },
                {
                    match: `(?<![.$])\\b(${id})(?=\\s*\\()`,
                    captures: {
                        "1": { name: s("entity.name.function.ts") },
                    },
                },
            ],
        },

        "property-access": {
            patterns: [
                {
                    begin: `(\\?\\.|\\.)\\s*(${id})(?=\\s*<(?:[^<>;={}]|<(?:[^<>;={}]|<[^<>;={}]*>)*>)*>\\s*\\()`,
                    beginCaptures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("entity.name.function.ts") },
                    },
                    end: "(?=\\s*\\()",
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-arguments" },
                    ],
                },
                {
                    match: `(\\?\\.|\\.)\\s*(${id})(?=\\s*\\()`,
                    captures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("entity.name.function.ts") },
                    },
                },
                {
                    begin: `(\\?\\.|\\.)\\s*(#${id})(?=\\s*<(?:[^<>;={}]|<(?:[^<>;={}]|<[^<>;={}]*>)*>)*>\\s*\\()`,
                    beginCaptures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("entity.name.function.ts") },
                    },
                    end: "(?=\\s*\\()",
                    patterns: [
                        { include: "#comments" },
                        { include: "#type-arguments" },
                    ],
                },
                {
                    match: `(\\?\\.|\\.)\\s*(#${id})(?=\\s*\\()`,
                    captures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("entity.name.function.ts") },
                    },
                },
                {
                    match: `(\\?\\.|\\.)\\s*(#${id})`,
                    captures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("variable.other.property.private.ts") },
                    },
                },
                {
                    match: `(\\?\\.|\\.)\\s*(${id})`,
                    captures: {
                        "1": { name: s("punctuation.accessor.ts") },
                        "2": { name: s("variable.other.property.ts") },
                    },
                },
            ],
        },

        "private-identifiers": {
            name: s("variable.other.property.private.ts"),
            match: `#${id}`,
        },

        "expression-keywords": {
            patterns: [
                ...keywordMatchPatterns(exprOperatorTokens, spec.tokens.keywords.operator.scope, ext),
                ...keywordMatchPatterns(spec.tokens.keywords.literal.tokens, spec.tokens.keywords.literal.scope, ext),
                ...keywordMatchPatterns(spec.tokens.keywords.variable.tokens, spec.tokens.keywords.variable.scope, ext),
                { name: s("keyword.control.flow.ts"), match: "(?<![.$])\\b(?:await|yield)\\b(?!\\$)" },
                { name: s("storage.modifier.async.ts"), match: "(?<![.$])\\basync\\b(?=\\s*(?:function\\b|[<(]|[a-zA-Z_$]))" },
                { name: s("constant.language.undefined.ts"), match: "(?<![.$])\\bundefined\\b(?!\\$)" },
                { name: s("constant.language.nan.ts"), match: "(?<![.$])\\bNaN\\b(?!\\$)" },
                { name: s("constant.language.infinity.ts"), match: "(?<![.$])\\bInfinity\\b(?!\\$)" },
                ...extraKeywordPatterns,
            ],
        },

        "operators": {
            patterns: buildOperatorPatterns(spec, ext),
        },

        "identifiers": {
            patterns: [
                {
                    match: `\\b([A-Z][A-Z0-9_]+)\\b`,
                    name: s("variable.other.constant.ts"),
                },
                {
                    match: `\\b(${id})\\b(?=\\s*(?:\\?\\.|\\.))`,
                    name: s("variable.other.object.ts"),
                },
                {
                    match: `\\b(${id})\\b`,
                    name: s("variable.other.readwrite.ts"),
                },
            ],
        },

        "punctuation": {
            patterns: buildPunctuationPatterns(spec, ext),
        },

        "declarations": {
            patterns: [
                { name: s("storage.modifier.ts"), match: `(?<![.$])\\bdeclare\\b(?=\\s+(?:${declareTargets.map(escapeRegex).join("|")})\\b)` },
                { include: "#class-declaration" },
                { include: "#interface-declaration" },
                { include: "#type-alias-declaration" },
                { include: "#enum-declaration" },
                { include: "#namespace-declaration" },
                { include: "#function-declaration" },
                { include: "#variable-declaration" },
                ...customSpecDeclPatterns,
            ],
        },

        "statements": {
            patterns: [
                { include: "#shebang" },
                { include: "#comments" },
                { include: "#decorators" },
                { include: "#import-export" },
                { include: "#declarations" },
                { include: "#control-statements" },
                { include: "#block" },
                { include: "#expression" },
            ],
        },

        "expression": {
            patterns: [
                { include: "#comments" },
                { include: "#strings" },
                { include: "#regex" },
                { include: "#numbers" },
                { include: "#decorators" },
                ...(jsx ? [{ include: "#jsx" }] : []),
                { include: "#function-declaration" },
                { include: "#class-declaration" },
                { include: "#arrow-function" },
                { include: "#type-assertion" },
                { include: "#new-expression" },
                { include: "#property-access" },
                { include: "#expression-keywords" },
                { include: "#function-calls" },
                { include: "#object-literal" },
                { include: "#paren-expression" },
                { include: "#private-identifiers" },
                { include: "#operators" },
                { include: "#identifiers" },
                { include: "#punctuation" },
            ],
        },
    };

    if (jsx) {
        repository.jsx = {
            patterns: [
                {
                    name: "meta.tag.jsx.tsx",
                    begin: "(<)(>)",
                    beginCaptures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "punctuation.definition.tag.end.tsx" },
                    },
                    end: "(</)(>)",
                    endCaptures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "punctuation.definition.tag.end.tsx" },
                    },
                    patterns: [{ include: "#jsx-children" }],
                },
                {
                    name: "meta.tag.tsx",
                    begin: `(<)([A-Z][_$a-zA-Z0-9]*(?:\\.${id})*)(?!\\s*(?:extends\\b|=|,))`,
                    beginCaptures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "support.class.component.tsx" },
                    },
                    end: "(/>)|(?<=</[^>]+>)",
                    endCaptures: {
                        "1": { name: "punctuation.definition.tag.end.tsx" },
                    },
                    patterns: [
                        { include: "#type-arguments" },
                        { include: "#jsx-attributes" },
                        {
                            name: "meta.jsx.children.tsx",
                            begin: ">",
                            beginCaptures: { "0": { name: "punctuation.definition.tag.end.tsx" } },
                            end: `(</)([A-Z][_$a-zA-Z0-9]*(?:\\.${id})*)(>)`,
                            endCaptures: {
                                "1": { name: "punctuation.definition.tag.begin.tsx" },
                                "2": { name: "support.class.component.tsx" },
                                "3": { name: "punctuation.definition.tag.end.tsx" },
                            },
                            patterns: [{ include: "#jsx-children" }],
                        },
                    ],
                },
                {
                    name: "meta.tag.tsx",
                    begin: `(<)([a-z][_$a-zA-Z0-9:-]*)`,
                    beginCaptures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "entity.name.tag.tsx" },
                    },
                    end: "(/>)|(?<=</[^>]+>)",
                    endCaptures: {
                        "1": { name: "punctuation.definition.tag.end.tsx" },
                    },
                    patterns: [
                        { include: "#jsx-attributes" },
                        {
                            name: "meta.jsx.children.tsx",
                            begin: ">",
                            beginCaptures: { "0": { name: "punctuation.definition.tag.end.tsx" } },
                            end: `(</)([a-z][_$a-zA-Z0-9:-]*)(>)`,
                            endCaptures: {
                                "1": { name: "punctuation.definition.tag.begin.tsx" },
                                "2": { name: "entity.name.tag.tsx" },
                                "3": { name: "punctuation.definition.tag.end.tsx" },
                            },
                            patterns: [{ include: "#jsx-children" }],
                        },
                    ],
                },
                {
                    name: "meta.tag.tsx",
                    match: `(</)([A-Z][_$a-zA-Z0-9]*(?:\\.${id})*)(>)`,
                    captures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "support.class.component.tsx" },
                        "3": { name: "punctuation.definition.tag.end.tsx" },
                    },
                },
                {
                    name: "meta.tag.tsx",
                    match: `(</)([a-z][_$a-zA-Z0-9:-]*)(>)`,
                    captures: {
                        "1": { name: "punctuation.definition.tag.begin.tsx" },
                        "2": { name: "entity.name.tag.tsx" },
                        "3": { name: "punctuation.definition.tag.end.tsx" },
                    },
                },
            ],
        };
        repository["jsx-attributes"] = {
            patterns: [
                {
                    name: "meta.embedded.expression.tsx",
                    begin: "\\{",
                    beginCaptures: { "0": { name: "punctuation.section.embedded.begin.tsx" } },
                    end: "\\}",
                    endCaptures: { "0": { name: "punctuation.section.embedded.end.tsx" } },
                    patterns: [{ include: "#expression" }],
                },
                {
                    name: "entity.other.attribute-name.tsx",
                    match: `${id}(?:[:-]${id})*`,
                },
                { name: "keyword.operator.assignment.tsx", match: "=" },
                { include: "#strings" },
            ],
        };
        repository["jsx-children"] = {
            patterns: [
                { include: "#jsx" },
                {
                    name: "meta.embedded.expression.tsx",
                    begin: "\\{",
                    beginCaptures: { "0": { name: "punctuation.section.embedded.begin.tsx" } },
                    end: "\\}",
                    endCaptures: { "0": { name: "punctuation.section.embedded.end.tsx" } },
                    patterns: [{ include: "#expression" }],
                },
                ...(spec.tokens.jsxMode && Object.keys(spec.tokens.jsxMode.invalid).length > 0
                    ? [{
                        name: "invalid.illegal.tsx",
                        match: `[${escapeRegex(Object.keys(spec.tokens.jsxMode.invalid).join(""))}]`,
                    }]
                    : []),
            ],
        };
    }

    const grammar: TmGrammar = {
        $schema: "https://raw.githubusercontent.com/martinring/tmlanguage/master/tmlanguage.json",
        name: jsx ? "TypeScriptReact" : "TypeScript",
        scopeName: jsx ? "source.tsx" : "source.ts",
        fileTypes: jsx ? ["tsx"] : ["ts", "mts", "cts"],
        comment: `Generated from tools/scripts/tsc/parser/ (${Object.keys(spec.productions).length} grammar productions, ${spec.precedence.levels.length} precedence levels).`,
        patterns: [{ include: "#statements" }],
        repository,
    };

    validateTmGrammar(grammar);
    return grammar;
}

function validateTmGrammar(grammar: TmGrammar): void {
    const repoKeys = new Set(Object.keys(grammar.repository));
    const check = (p: TmPattern, where: string) => {
        if (p.include && p.include.startsWith("#")) {
            const target = p.include.slice(1);
            if (!repoKeys.has(target)) {
                throw new Error(`TextMate grammar "${grammar.name}" references unknown repository rule "#${target}" in ${where}`);
            }
        }
        for (const field of ["match", "begin", "end"] as const) {
            const rx = p[field];
            if (rx !== undefined) {
                try {
                    new RegExp(rx);
                }
                catch (err) {
                    throw new Error(`Invalid regex in TextMate grammar "${grammar.name}" (${where}.${field}): ${rx}\n${err}`);
                }
            }
        }
        if (p.patterns) {
            p.patterns.forEach((child, i) => check(child, `${where}.patterns[${i}]`));
        }
        for (const capField of ["captures", "beginCaptures", "endCaptures"] as const) {
            const caps = p[capField];
            if (caps) {
                for (const [k, v] of Object.entries(caps)) {
                    if (v.patterns) {
                        v.patterns.forEach((child, i) => check(child, `${where}.${capField}[${k}].patterns[${i}]`));
                    }
                }
            }
        }
    };

    grammar.patterns.forEach((p, i) => check(p, `patterns[${i}]`));
    for (const [k, v] of Object.entries(grammar.repository)) {
        check(v, `repository.${k}`);
    }
}

export default function generateTextMate(force = false) {
    void force;
    void getSpecInputFiles;
    const spec = loadParserSpec();
    fs.mkdirSync(OUT_DIR, { recursive: true });

    const tsGrammar = buildTextMateGrammar(spec, false);
    const tsxGrammar = buildTextMateGrammar(spec, true);

    fs.writeFileSync(path.join(OUT_DIR, "TypeScript.tmLanguage.json"), JSON.stringify(tsGrammar, null, 2) + "\n");
    fs.writeFileSync(path.join(OUT_DIR, "TypeScriptReact.tmLanguage.json"), JSON.stringify(tsxGrammar, null, 2) + "\n");
}

if (import.meta.main) {
    generateTextMate(process.argv.includes("--force"));
}

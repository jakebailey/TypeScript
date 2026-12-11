/**
 * Target-independent `.tsg` TypeScript Grammar DSL parser.
 *
 * Parses `tools/scripts/tsc/parser/*.tsg` into the target-neutral `ParserSpec`
 * IR (with typed `TypeRef` and `Expr` nodes and zero raw target-language code)
 * consumed by all code generators (Go, TypeScript, Tree-sitter, TextMate,
 * Grammarkdown).
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type {
    BracketedSpec,
    Condition,
    ConstructSpec,
    ContextErrorRule,
    EnumGroup,
    Expr,
    KeywordEntry,
    ListStepSpec,
    OperatorEntry,
    ParamSpec,
    ParserSpec,
    ParsingContextSpec,
    PrecedenceLevel,
    PredicateSpec,
    ProductionSpec,
    RescanRule,
    Step,
    TokensSpec,
    TypeRef,
} from "./parser-schema.ts";

// ────────────────────────────────────────────────────────────────────────────
// Lexer (zero raw-code escapes: backticks are intentionally unsupported)
// ────────────────────────────────────────────────────────────────────────────

type TokKind =
    | "ident"
    | "int"
    | "toklit" // 'return', '(', ...
    | "kindlit" // %Identifier, %EndOfFile, ...
    | "string" // "..."
    | "sym" // punctuation / operators
    | "eof";

interface Tok {
    kind: TokKind;
    value: string;
    line: number;
    col: number;
}

const MULTI_SYMS = new Set([
    "->",
    "=>",
    ":=",
    "&&",
    "||",
    "==",
    "!=",
    "<=",
    ">=",
    "|=",
    "+=",
    "-=",
    "&=",
    "<<",
    ">>",
]);

const ENUM_GROUPS = new Set<EnumGroup>([
    "NodeFlags",
    "ModifierFlags",
    "ParseFlags",
    "TokenFlags",
    "Tristate",
    "Precedence",
    "ModuleKind",
    "Diagnostic",
    "Context",
    "PropertyLikeParse",
]);

function tokenize(source: string, fileName: string): Tok[] {
    const out: Tok[] = [];
    let i = 0;
    let line = 1;
    let col = 1;
    const len = source.length;

    const advance = () => {
        const ch = source[i++];
        if (ch === "\n") {
            line++;
            col = 1;
        }
        else {
            col++;
        }
        return ch;
    };

    while (i < len) {
        const ch = source[i];
        if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
            advance();
            continue;
        }
        if (ch === "/" && source[i + 1] === "/") {
            while (i < len && source[i] !== "\n") advance();
            continue;
        }
        const startLine = line;
        const startCol = col;

        if (ch === "`") {
            throw new Error(`${fileName}:${startLine}:${startCol}: Raw backtick code escapes are forbidden in target-neutral .tsg files`);
        }

        // Single-quoted token literal: 'return', '(', etc.
        if (ch === "'") {
            advance();
            let val = "";
            while (i < len && source[i] !== "'") {
                if (source[i] === "\\") {
                    advance();
                    if (i >= len) throw new Error(`${fileName}:${startLine}:${startCol}: Unterminated token literal`);
                    const esc = advance();
                    val += esc === "n" ? "\n" : esc === "t" ? "\t" : esc;
                }
                else {
                    val += advance();
                }
            }
            if (i >= len) throw new Error(`${fileName}:${startLine}:${startCol}: Unterminated token literal`);
            advance();
            out.push({ kind: "toklit", value: val, line: startLine, col: startCol });
            continue;
        }

        // Double-quoted JSON string literal
        if (ch === '"') {
            let raw = advance();
            while (i < len && source[i] !== '"') {
                if (source[i] === "\\") {
                    raw += advance();
                    if (i < len) raw += advance();
                }
                else {
                    raw += advance();
                }
            }
            if (i >= len) throw new Error(`${fileName}:${startLine}:${startCol}: Unterminated string literal`);
            raw += advance();
            out.push({ kind: "string", value: JSON.parse(raw) as string, line: startLine, col: startCol });
            continue;
        }

        // %KindName
        if (ch === "%") {
            advance();
            let val = "";
            while (i < len && /[A-Za-z0-9_]/.test(source[i])) val += advance();
            if (!val) throw new Error(`${fileName}:${startLine}:${startCol}: Expected Kind name after %`);
            out.push({ kind: "kindlit", value: val, line: startLine, col: startCol });
            continue;
        }

        // Integer literal (decimal or 0x hex)
        if (/[0-9]/.test(ch)) {
            let val = "";
            if (ch === "0" && (source[i + 1] === "x" || source[i + 1] === "X")) {
                val += advance();
                val += advance();
                while (i < len && /[0-9a-fA-F]/.test(source[i])) val += advance();
            }
            else {
                while (i < len && /[0-9]/.test(source[i])) val += advance();
            }
            out.push({ kind: "int", value: val, line: startLine, col: startCol });
            continue;
        }

        // Identifier
        if (/[A-Za-z_]/.test(ch)) {
            let val = "";
            while (i < len && /[A-Za-z0-9_]/.test(source[i])) val += advance();
            out.push({ kind: "ident", value: val, line: startLine, col: startCol });
            continue;
        }

        // 3-char symbols
        if (source.slice(i, i + 3) === "&^=") {
            advance();
            advance();
            advance();
            out.push({ kind: "sym", value: "&^=", line: startLine, col: startCol });
            continue;
        }

        // 2-char symbols
        const two = source.slice(i, i + 2);
        if (MULTI_SYMS.has(two)) {
            advance();
            advance();
            out.push({ kind: "sym", value: two, line: startLine, col: startCol });
            continue;
        }

        // 1-char symbol
        advance();
        out.push({ kind: "sym", value: ch, line: startLine, col: startCol });
    }

    out.push({ kind: "eof", value: "", line, col });
    return out;
}

// ────────────────────────────────────────────────────────────────────────────
// Parser
// ────────────────────────────────────────────────────────────────────────────

class GrammarParser {
    private pos = 0;
    private tokens: Tok[];
    private fileName: string;
    private textToKind: Map<string, string>;

    constructor(tokens: Tok[], fileName: string, textToKind: Map<string, string>) {
        this.tokens = tokens;
        this.fileName = fileName;
        this.textToKind = textToKind;
    }

    private peek(offset = 0): Tok {
        return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
    }

    private next(): Tok {
        return this.tokens[this.pos++];
    }

    private err(msg: string, tok = this.peek()): never {
        throw new Error(`${this.fileName}:${tok.line}:${tok.col}: ${msg} (got ${tok.kind} "${tok.value}")`);
    }

    private isSym(v: string, offset = 0): boolean {
        const t = this.peek(offset);
        return t.kind === "sym" && t.value === v;
    }

    private isIdent(v: string, offset = 0): boolean {
        const t = this.peek(offset);
        return t.kind === "ident" && t.value === v;
    }

    private eatSym(v: string): boolean {
        if (this.isSym(v)) {
            this.next();
            return true;
        }
        return false;
    }

    private eatIdent(v: string): boolean {
        if (this.isIdent(v)) {
            this.next();
            return true;
        }
        return false;
    }

    private expectSym(v: string): void {
        if (!this.eatSym(v)) this.err(`Expected '${v}'`);
    }

    private expectIdent(v?: string): string {
        const t = this.peek();
        if (t.kind !== "ident" || (v !== undefined && t.value !== v)) {
            this.err(v ? `Expected '${v}'` : "Expected identifier");
        }
        return this.next().value;
    }

    private expectString(): string {
        const t = this.peek();
        if (t.kind !== "string") this.err("Expected string literal");
        return this.next().value;
    }

    private expectNumber(): string {
        const t = this.peek();
        if (t.kind !== "int") this.err("Expected numeric literal");
        return this.next().value;
    }

    private expectTokenKind(): string {
        const t = this.peek();
        if (t.kind === "kindlit") {
            this.next();
            return t.value;
        }
        if (t.kind === "toklit") {
            this.next();
            const kind = this.textToKind.get(t.value);
            if (!kind) this.err(`Unknown token literal '${t.value}' (use %KindName or define it in tokens.tsg)`, t);
            return kind;
        }
        this.err("Expected token literal ('...') or %KindName");
    }

    private isTokenLit(offset = 0): boolean {
        const k = this.peek(offset).kind;
        return k === "toklit" || k === "kindlit";
    }

    // ── Top-level file parsing ──────────────────────────────────────────────

    parseFile(spec: ParserSpec): void {
        while (this.peek().kind !== "eof") {
            if (this.eatIdent("keywords")) this.parseKeywords(spec.tokens);
            else if (this.eatIdent("punctuation")) this.parsePunctuation(spec.tokens);
            else if (this.eatIdent("literal")) this.parseLiteral(spec.tokens);
            else if (this.eatIdent("comments")) this.parseComments(spec.tokens);
            else if (this.eatIdent("rescan")) this.parseRescans(spec.tokens);
            else if (this.eatIdent("mode")) this.parseMode(spec.tokens);
            else if (this.eatIdent("escapes")) this.parseEscapes(spec.tokens);
            else if (this.eatIdent("regexFlags")) this.parseRegexFlags(spec.tokens);
            else if (this.eatIdent("lexical")) this.parseLexical(spec.tokens);
            else if (this.eatIdent("chars")) this.parseChars(spec.tokens);
            else if (this.eatIdent("precedence")) this.parsePrecedence(spec);
            else if (this.eatIdent("grammarPrecedence")) this.parseGrammarPrecedence(spec);
            else if (this.eatIdent("context")) this.parseContext(spec);
            else if (this.eatIdent("predicate")) this.parsePredicate(spec);
            else if (this.eatIdent("syntax")) this.parseSyntaxRule(spec);
            else if (this.eatIdent("rule")) this.parseProduction(spec);
            else this.err("Expected top-level declaration");
        }
    }

    // ── tokens.tsg ──────────────────────────────────────────────────────────

    private parseKeywords(tokens: TokensSpec): void {
        const groupName = this.expectIdent();
        let scope = "";
        if (this.eatSym("[")) {
            this.expectIdent("scope");
            scope = this.expectString();
            this.expectSym("]");
        }
        this.expectSym("{");
        const list: KeywordEntry[] = [];
        while (!this.isSym("}")) {
            const kind = this.expectIdent();
            this.expectSym("=");
            const text = this.expectString();
            const entry: KeywordEntry = { kind, text };
            if (this.eatSym("[")) {
                this.expectIdent("scope");
                entry.scope = this.expectString();
                this.expectSym("]");
            }
            list.push(entry);
            this.textToKind.set(text, kind);
            this.eatSym(",");
        }
        this.expectSym("}");
        tokens.keywords[groupName] = { scope, tokens: list };
    }

    private parsePunctuation(tokens: TokensSpec): void {
        this.expectSym("{");
        while (!this.isSym("}")) {
            const kind = this.expectIdent();
            this.expectSym("=");
            const text = this.expectString();
            tokens.punctuation[kind] = text;
            this.textToKind.set(text, kind);
            this.eatSym(",");
        }
        this.expectSym("}");
    }

    private parseLiteral(tokens: TokensSpec): void {
        const kind = this.expectIdent();
        let scope = "";
        if (this.eatSym("[")) {
            this.expectIdent("scope");
            scope = this.expectString();
            this.expectSym("]");
        }
        this.expectSym("=");
        const pattern = this.expectString();
        tokens.literals[kind] = { scope, pattern };
    }

    private parseComments(tokens: TokensSpec): void {
        this.expectSym("{");
        while (!this.isSym("}")) {
            const key = this.expectIdent();
            this.expectSym("=");
            if (key === "tripleSlashAttributes") {
                this.expectSym("[");
                const attrs: string[] = [];
                while (!this.isSym("]")) {
                    attrs.push(this.expectString());
                    this.eatSym(",");
                }
                this.expectSym("]");
                tokens.comments.tripleSlashAttributes = attrs;
            }
            else {
                const val = this.expectString();
                if (key === "line") tokens.comments.line = val;
                else if (key === "blockStart") tokens.comments.blockStart = val;
                else if (key === "blockEnd") tokens.comments.blockEnd = val;
                else if (key === "jsdocStart") tokens.comments.jsdocStart = val;
                else this.err(`Unknown comments property '${key}'`);
            }
            this.eatSym(",");
        }
        this.expectSym("}");
    }

    private parseRescans(tokens: TokensSpec): void {
        this.expectSym("{");
        while (!this.isSym("}")) {
            const name = this.expectIdent();
            this.expectSym(":");
            const from = this.expectIdent();
            this.expectSym("->");
            const rule: RescanRule = { name, from };
            if (this.eatIdent("prefix")) {
                rule.prefix = this.expectString();
            }
            else {
                rule.to = this.expectIdent();
            }
            if (this.eatSym("[")) {
                while (!this.isSym("]")) {
                    const attr = this.expectIdent();
                    if (attr === "advance") {
                        rule.advance = Number(this.expectNumber());
                    }
                    else if (attr === "strict") {
                        rule.strict = true;
                    }
                    else {
                        this.err(`Unknown rescan attribute '${attr}'`);
                    }
                    this.eatSym(",");
                }
                this.expectSym("]");
            }
            tokens.rescans.push(rule);
            this.eatSym(",");
        }
        this.expectSym("}");
    }

    private parseMode(tokens: TokensSpec): void {
        const modeName = this.expectIdent();
        this.expectSym("{");
        if (modeName === "jsx") {
            const jsx: { delimiters: Record<string, string>; invalid: Record<string, string>; text: string; whitespaceText: string; } = {
                delimiters: {},
                invalid: {},
                text: "JsxText",
                whitespaceText: "JsxTextAllWhiteSpaces",
            };
            while (!this.isSym("}")) {
                const key = this.expectIdent();
                if (key === "delimiters") {
                    this.expectSym("{");
                    while (!this.isSym("}")) {
                        const kind = this.expectIdent();
                        this.expectSym("=");
                        jsx.delimiters[kind] = this.expectString();
                        this.eatSym(",");
                    }
                    this.expectSym("}");
                }
                else if (key === "invalid") {
                    this.expectSym("{");
                    while (!this.isSym("}")) {
                        const ch = this.expectString();
                        this.expectSym("=");
                        jsx.invalid[ch] = this.expectIdent();
                        this.eatSym(",");
                    }
                    this.expectSym("}");
                }
                else if (key === "text") {
                    this.expectSym("=");
                    jsx.text = this.expectIdent();
                }
                else if (key === "whitespaceText") {
                    this.expectSym("=");
                    jsx.whitespaceText = this.expectIdent();
                }
                else {
                    this.err(`Unknown jsx mode property '${key}'`);
                }
                this.eatSym(",");
            }
            tokens.jsxMode = jsx;
        }
        else if (modeName === "jsdoc") {
            const jsdocTokens: Record<string, string> = {};
            while (!this.isSym("}")) {
                const key = this.expectIdent();
                if (key === "tokens") {
                    this.expectSym("{");
                    while (!this.isSym("}")) {
                        const kind = this.expectIdent();
                        this.expectSym("=");
                        jsdocTokens[kind] = this.expectString();
                        this.eatSym(",");
                    }
                    this.expectSym("}");
                }
                else {
                    this.err(`Unknown jsdoc mode property '${key}'`);
                }
                this.eatSym(",");
            }
            tokens.jsdocMode = { tokens: jsdocTokens };
        }
        else {
            this.err(`Unknown lexical mode '${modeName}'`);
        }
        this.expectSym("}");
    }

    private parseEscapes(tokens: TokensSpec): void {
        this.expectSym("{");
        const escapes: Record<string, string> = {};
        while (!this.isSym("}")) {
            const from = this.expectString();
            this.expectSym("=");
            escapes[from] = this.expectString();
            this.eatSym(",");
        }
        this.expectSym("}");
        tokens.escapes = escapes;
    }

    private parseRegexFlags(tokens: TokensSpec): void {
        this.expectSym("{");
        const flags: Record<string, string> = {};
        while (!this.isSym("}")) {
            const ch = this.expectString();
            this.expectSym("=");
            flags[ch] = this.expectIdent();
            this.eatSym(",");
        }
        this.expectSym("}");
        tokens.regexFlags = flags;
    }

    private parseLexical(tokens: TokensSpec): void {
        this.expectSym("{");
        const lexical: Record<string, string> = { ...(tokens.lexical ?? {}) };
        while (!this.isSym("}")) {
            const name = this.expectIdent();
            this.expectSym("=");
            lexical[name] = this.expectString();
            this.eatSym(",");
        }
        this.expectSym("}");
        tokens.lexical = lexical;
    }

    private parseChars(tokens: TokensSpec): void {
        this.expectSym("{");
        const chars = tokens.chars ?? { whitespaceSingleLine: [], lineBreaks: [] };
        while (!this.isSym("}")) {
            const key = this.expectIdent();
            this.expectSym("=");
            this.expectSym("[");
            const list: number[] = [];
            while (!this.isSym("]")) {
                const tok = this.next();
                if (tok.kind !== "int") this.err(`Expected codepoint integer in chars.${key}`);
                list.push(Number(tok.value));
                this.eatSym(",");
            }
            this.expectSym("]");
            if (key === "whitespaceSingleLine") chars.whitespaceSingleLine = list;
            else if (key === "lineBreaks") chars.lineBreaks = list;
            else this.err(`Unknown chars table '${key}'`);
            this.eatSym(",");
        }
        this.expectSym("}");
        tokens.chars = chars;
    }

    private parseSyntaxRule(spec: ParserSpec): void {
        const name = this.expectIdent();
        this.expectSym("=");
        const ebnf = this.expectString();
        spec.syntaxRules ??= {};
        if (spec.syntaxRules[name]) this.err(`Duplicate syntax rule '${name}'`);
        spec.syntaxRules[name] = ebnf;
    }

    // ── precedence.tsg ──────────────────────────────────────────────────────

    private parsePrecedence(spec: ParserSpec): void {
        this.expectSym("{");
        while (!this.isSym("}")) {
            const assoc = this.expectIdent() as PrecedenceLevel["assoc"];
            const name = this.expectIdent();
            let sameLevelAs: string | undefined;
            if (this.eatSym("[")) {
                const attr = this.expectIdent();
                if (attr === "sameLevelAs") sameLevelAs = this.expectIdent();
                else this.err(`Unknown precedence level attribute '${attr}'`);
                this.expectSym("]");
            }
            this.expectSym(":");
            const operators: OperatorEntry[] = [];
            do {
                const kind = this.expectIdent();
                this.expectSym("=");
                const text = this.expectString();
                const op: OperatorEntry = { kind, text };
                if (this.eatSym("[")) {
                    while (!this.isSym("]")) {
                        const attr = this.expectIdent();
                        if (attr === "scope") op.scope = this.expectString();
                        else if (attr === "disallowIn") op.disallowIn = true;
                        else if (attr === "noLineTerminator") op.noLineTerminator = true;
                        else if (attr === "rhsIsType") op.rhsIsType = true;
                        else this.err(`Unknown operator attribute '${attr}'`);
                        this.eatSym(",");
                    }
                    this.expectSym("]");
                }
                operators.push(op);
                if (!this.textToKind.has(text)) this.textToKind.set(text, kind);
            }
            while (this.eatSym(","));
            spec.precedence.levels.push(sameLevelAs ? { name, assoc, sameLevelAs, operators } : { name, assoc, operators });
        }
        this.expectSym("}");
    }

    private parseGrammarPrecedence(spec: ParserSpec): void {
        this.expectSym("{");
        const order: { belowBinary: string[]; aboveBinary: string[]; type: string[]; } = {
            belowBinary: [],
            aboveBinary: [],
            type: [],
        };
        while (!this.isSym("}")) {
            const key = this.expectIdent();
            this.expectSym(":");
            const items: string[] = [];
            do {
                items.push(this.expectIdent());
            }
            while (this.eatSym(","));
            if (key === "belowBinary") order.belowBinary = items;
            else if (key === "aboveBinary") order.aboveBinary = items;
            else if (key === "type") order.type = items;
            else this.err(`Unknown grammarPrecedence key '${key}'`);
        }
        this.expectSym("}");
        spec.precedence.grammarOrder = order;
    }

    // ── contexts.tsg ────────────────────────────────────────────────────────

    private parseContext(spec: ParserSpec): void {
        const name = this.expectIdent();
        let comment: string | undefined;
        if (this.peek().kind === "string") comment = this.next().value;
        this.expectSym("{");
        let element: Condition | undefined;
        let terminator: Condition | undefined;
        let defaultDiag = "";
        let defaultArgs: Expr[] | undefined;
        const when: ContextErrorRule[] = [];

        while (!this.isSym("}")) {
            if (this.eatIdent("element")) {
                this.expectSym(":");
                element = this.parseCondition();
            }
            else if (this.eatIdent("terminator")) {
                this.expectSym(":");
                terminator = this.parseCondition();
            }
            else if (this.eatIdent("error")) {
                this.expectSym(":");
                defaultDiag = this.expectIdent();
                if (this.eatSym("(")) defaultArgs = this.parseExprList(")");
            }
            else if (this.eatIdent("when")) {
                const cond = this.parseCondition();
                this.expectSym(":");
                const diagnostic = this.expectIdent();
                let args: Expr[] | undefined;
                if (this.eatSym("(")) args = this.parseExprList(")");
                when.push(args && args.length > 0 ? { cond, diagnostic, args } : { cond, diagnostic });
            }
            else {
                this.err("Expected element, terminator, error, or when in context");
            }
        }
        this.expectSym("}");
        if (!element || !terminator || !defaultDiag) {
            this.err(`Context '${name}' requires element, terminator, and error`);
        }
        spec.contexts[name] = {
            ...(comment ? { comment } : {}),
            element,
            terminator,
            error: {
                default: defaultDiag,
                ...(defaultArgs && defaultArgs.length > 0 ? { defaultArgs } : {}),
                ...(when.length > 0 ? { when } : {}),
            },
        };
    }

    // ── predicates.tsg ──────────────────────────────────────────────────────

    private parsePredicate(spec: ParserSpec): void {
        const name = this.expectIdent();
        const pred: PredicateSpec = {};
        if (this.eatSym("[")) {
            while (!this.isSym("]")) {
                const attr = this.expectIdent();
                if (attr === "pure") pred.pure = true;
                else if (attr === "advance") pred.advance = true;
                else this.err(`Unknown predicate attribute '${attr}'`);
                this.eatSym(",");
            }
            this.expectSym("]");
        }
        if (this.eatSym("(")) pred.params = this.parseParams();
        if (this.eatSym("->")) pred.returnType = this.parseTypeRef();
        if (this.eatSym(":")) pred.body = this.parseCondition();
        else if (this.eatSym("{")) pred.steps = this.parseSteps("}");
        else this.err(`Expected ':' or '{' in predicate '${name}'`);
        spec.predicates[name] = pred;
    }

    // ── productions (*.tsg) ─────────────────────────────────────────────────

    private parseProduction(spec: ParserSpec): void {
        const name = this.expectIdent();
        let pos = false;
        let jsdoc = false;
        let category: ProductionSpec["category"];
        let treesitterName: string | undefined;
        let grammar: string | undefined;
        let grammarParams: string[] | undefined;

        if (this.eatSym("[")) {
            while (!this.isSym("]")) {
                const attr = this.expectIdent();
                if (attr === "pos") pos = true;
                else if (attr === "jsdoc") jsdoc = true;
                else if (attr === "cat") {
                    this.expectSym("=");
                    category = this.expectIdent() as ProductionSpec["category"];
                }
                else if (attr === "ts") {
                    this.expectSym("=");
                    treesitterName = this.expectIdent();
                }
                else if (attr === "spec") {
                    this.expectSym("=");
                    grammar = this.expectString();
                }
                else if (attr === "grammar") {
                    this.expectSym("=");
                    this.expectSym("[");
                    grammarParams = [];
                    while (!this.isSym("]")) {
                        grammarParams.push(this.expectIdent());
                        this.eatSym(",");
                    }
                    this.expectSym("]");
                }
                else {
                    this.err(`Unknown rule attribute '${attr}'`);
                }
                this.eatSym(",");
            }
            this.expectSym("]");
        }

        let params: ParamSpec[] | undefined;
        if (this.eatSym("(")) params = this.parseParams();

        let returnType: TypeRef = { kind: "named", name: "void" };
        if (this.eatSym("->")) returnType = this.parseTypeRef();

        let steps: Step[];
        if (this.eatSym("=")) {
            const decl = this.parseDeclarativeRuleBody();
            steps = decl.steps;
            if (!grammar) grammar = decl.grammar;
        }
        else {
            this.expectSym("{");
            steps = this.parseSteps("}");
        }

        if (spec.productions[name]) this.err(`Duplicate rule '${name}'`);
        spec.productions[name] = {
            returnType,
            ...(params && params.length > 0 ? { params } : {}),
            ...(pos ? { pos } : {}),
            ...(jsdoc ? { jsdoc } : {}),
            ...(category ? { category } : {}),
            ...(treesitterName ? { treesitterName } : {}),
            ...(grammar ? { grammar } : {}),
            ...(grammarParams ? { grammarParams } : {}),
            steps,
        };
    }

    /**
     * Parses a unified declarative rule body (`= <items> => AstCtor(args)`) that
     * synthesizes both imperative `steps` (for Go and TS recursive-descent parsers)
     * and a declarative EBNF `grammar` string (for Tree-sitter and Grammarkdown)
     * from a single definition.
     */
    private parseDeclarativeRuleBody(): { steps: Step[]; grammar: string; } {
        const steps: Step[] = [];
        const ebnfParts: string[] = [];

        while (!this.isSym("=>")) {
            // `next('lit')`: consumes the already-matched token with nextToken() while
            // recording `'lit'` in the declarative grammar.
            if (this.isIdent("next") && this.isSym("(", 1)) {
                this.next();
                this.expectSym("(");
                const litTok = this.peek();
                if (litTok.kind !== "toklit") this.err("Expected token literal inside next('...')");
                this.next();
                this.expectSym(")");
                steps.push({ nextToken: true });
                ebnfParts.push(`'${litTok.value}'`);
                continue;
            }
            // `semicolon`: parseSemicolon() in Go/TS, Semicolon in declarative EBNF.
            if (this.eatIdent("semicolon")) {
                steps.push({ semicolon: "required" });
                ebnfParts.push("Semicolon");
                continue;
            }
            // `'lit'` or `'lit'?`
            if (this.peek().kind === "toklit") {
                const rawLit = this.peek().value;
                const tok = this.expectTokenKind();
                if (this.eatSym("?")) {
                    steps.push({ optional: tok });
                    ebnfParts.push(`'${rawLit}'?`);
                }
                else {
                    steps.push({ expect: tok });
                    ebnfParts.push(`'${rawLit}'`);
                }
                continue;
            }
            // `bind:Rule` / `bind:Rule(args)` / `bind:'lit'?` / `Rule` / `Rule(args)`
            if (this.peek().kind === "ident") {
                if (this.isSym(":", 1)) {
                    const bind = this.expectIdent();
                    this.expectSym(":");
                    if (this.peek().kind === "toklit") {
                        const rawLit = this.peek().value;
                        const tok = this.expectTokenKind();
                        if (this.eatSym("?")) {
                            steps.push({ optionalToken: tok, bind });
                            ebnfParts.push(`'${rawLit}'?`);
                        }
                        else {
                            this.err(`Bound token literal '${rawLit}' must be optional ('${rawLit}'?)`);
                        }
                    }
                    else {
                        const ruleName = this.expectIdent();
                        let args: Expr[] | undefined;
                        if (this.eatSym("(")) {
                            args = this.parseExprList(")");
                        }
                        steps.push({ ref: ruleName, ...(args && args.length > 0 ? { args } : {}), bind });
                        ebnfParts.push(ruleName);
                    }
                    continue;
                }
                const ruleName = this.expectIdent();
                let args: Expr[] | undefined;
                if (this.eatSym("(")) {
                    args = this.parseExprList(")");
                }
                steps.push({ ref: ruleName, ...(args && args.length > 0 ? { args } : {}) });
                ebnfParts.push(ruleName);
                continue;
            }
            this.err(`Unexpected token '${this.peek().value}' in declarative rule body`);
        }

        this.expectSym("=>");
        const construct = this.parseConstruct();
        steps.push({ construct });
        return { steps, grammar: ebnfParts.join(" ") };
    }

    private parseParams(): ParamSpec[] {
        const params: ParamSpec[] = [];
        while (!this.isSym(")")) {
            const pName = this.expectIdent();
            this.expectSym(":");
            const pType = this.parseTypeRef();
            params.push({ name: pName, type: pType });
            this.eatSym(",");
        }
        this.expectSym(")");
        return params;
    }

    // ── Target-independent Types ────────────────────────────────────────────

    private parseTypeRef(): TypeRef {
        if (this.isSym("(") && this.isSym(")", 1) && this.isSym("->", 2)) {
            this.next();
            this.next();
            this.next();
            return { kind: "fn", ret: this.parseTypeRef() };
        }
        if (this.eatSym("(")) {
            const fields: { name: string; type: TypeRef; }[] = [];
            while (!this.isSym(")")) {
                const name = this.expectIdent();
                this.expectSym(":");
                const type = this.parseTypeRef();
                fields.push({ name, type });
                this.eatSym(",");
            }
            this.expectSym(")");
            return { kind: "tuple", fields };
        }
        let base: TypeRef = { kind: "named", name: this.expectIdent() };
        while (this.isSym("[") && this.isSym("]", 1)) {
            this.next();
            this.next();
            base = { kind: "list", elem: base };
        }
        return base;
    }

    // ── Target-independent Expressions ──────────────────────────────────────

    private parseExprList(closeSym: string): Expr[] {
        const args: Expr[] = [];
        while (!this.isSym(closeSym)) {
            args.push(this.parseExpr());
            this.eatSym(",");
        }
        this.expectSym(closeSym);
        return args;
    }

    private parseExpr(): Expr {
        return this.parseTernaryExpr();
    }

    private parseTernaryExpr(): Expr {
        const cond = this.parseLogicalOrExpr();
        if (this.eatSym("?")) {
            const thenExpr = this.parseExpr();
            this.expectSym(":");
            const elseExpr = this.parseExpr();
            return { kind: "ternary", cond, then: thenExpr, else: elseExpr };
        }
        return cond;
    }

    private parseLogicalOrExpr(): Expr {
        let left = this.parseLogicalAndExpr();
        while (this.eatSym("||")) {
            left = { kind: "binary", op: "||", left, right: this.parseLogicalAndExpr() };
        }
        return left;
    }

    private parseLogicalAndExpr(): Expr {
        let left = this.parseEqExpr();
        while (this.eatSym("&&")) {
            left = { kind: "binary", op: "&&", left, right: this.parseEqExpr() };
        }
        return left;
    }

    private parseEqExpr(): Expr {
        let left = this.parseRelExpr();
        while (this.isSym("==") || this.isSym("!=")) {
            const op = this.next().value;
            left = { kind: "binary", op, left, right: this.parseRelExpr() };
        }
        return left;
    }

    private parseRelExpr(): Expr {
        let left = this.parseBitOrExpr();
        while (this.isSym("<") || this.isSym(">") || this.isSym("<=") || this.isSym(">=")) {
            const op = this.next().value;
            left = { kind: "binary", op, left, right: this.parseBitOrExpr() };
        }
        return left;
    }

    private parseBitOrExpr(): Expr {
        let left = this.parseBitAndExpr();
        while (this.eatSym("|")) {
            left = { kind: "binary", op: "|", left, right: this.parseBitAndExpr() };
        }
        return left;
    }

    private parseBitAndExpr(): Expr {
        let left = this.parseShiftExpr();
        while (this.eatSym("&")) {
            left = { kind: "binary", op: "&", left, right: this.parseShiftExpr() };
        }
        return left;
    }

    private parseShiftExpr(): Expr {
        let left = this.parseAddExpr();
        while (this.isSym("<<") || this.isSym(">>")) {
            const op = this.next().value;
            left = { kind: "binary", op, left, right: this.parseAddExpr() };
        }
        return left;
    }

    private parseAddExpr(): Expr {
        let left = this.parseUnaryExpr();
        while (this.isSym("+") || this.isSym("-")) {
            const op = this.next().value;
            left = { kind: "binary", op, left, right: this.parseUnaryExpr() };
        }
        return left;
    }

    private parseUnaryExpr(): Expr {
        if (this.eatSym("!")) return { kind: "unary", op: "!", arg: this.parseUnaryExpr() };
        if (this.eatSym("-")) {
            const next = this.peek();
            if (next.kind === "int") {
                this.next();
                return { kind: "int", value: -Number(next.value) };
            }
            return { kind: "unary", op: "-", arg: this.parseUnaryExpr() };
        }
        if (this.eatSym("&")) {
            return { kind: "ruleRef", rule: this.expectIdent() };
        }
        return this.parsePostfixExpr();
    }

    private parsePostfixExpr(): Expr {
        let expr = this.parsePrimaryExpr();
        while (true) {
            const prevLine = this.tokens[this.pos - 1]?.line ?? 0;
            if (this.eatSym(".")) {
                const field = this.expectIdent();
                expr = { kind: "field", target: expr, name: field };
            }
            else if (this.peek().line === prevLine && this.eatSym("(")) {
                const args = this.parseExprList(")");
                expr = { kind: "call", callee: expr, args };
            }
            else if (this.peek().line === prevLine && this.eatSym("[")) {
                const first = this.parseExpr();
                if (this.eatSym(":")) {
                    const end = this.parseExpr();
                    this.expectSym("]");
                    expr = { kind: "slice", target: expr, start: first, end };
                }
                else {
                    this.expectSym("]");
                    expr = { kind: "index", target: expr, index: first };
                }
            }
            else {
                break;
            }
        }
        return expr;
    }

    private parsePrimaryExpr(): Expr {
        if (this.isSym("(") && this.isSym(")", 1) && this.isSym("=>", 2)) {
            this.next();
            this.next();
            this.next();
            if (this.eatSym("{")) {
                return { kind: "lambda", body: this.parseSteps("}") };
            }
            return { kind: "lambda", body: [{ return: this.parseExpr() }] };
        }
        if (this.eatSym("(")) {
            const first = this.parseExpr();
            if (this.eatSym(",")) {
                const elements = [first];
                while (!this.isSym(")")) {
                    elements.push(this.parseExpr());
                    this.eatSym(",");
                }
                this.expectSym(")");
                return { kind: "tuple", elements };
            }
            this.expectSym(")");
            return first;
        }
        if (this.eatSym("[")) {
            const elements = this.parseExprList("]");
            return { kind: "listLit", elements };
        }
        if (this.eatSym("@")) {
            return { kind: "state", name: this.expectIdent() };
        }
        if (this.isTokenLit()) {
            return { kind: "token", token: this.expectTokenKind() };
        }
        const t = this.peek();
        if (t.kind === "int") {
            this.next();
            return { kind: "int", value: Number(t.value) };
        }
        if (t.kind === "string") {
            this.next();
            return { kind: "string", value: t.value };
        }
        if (this.eatIdent("true")) return { kind: "bool", value: true };
        if (this.eatIdent("false")) return { kind: "bool", value: false };
        if (this.eatIdent("null")) return { kind: "null" };
        if (t.kind === "ident") {
            const name = this.next().value;
            if (ENUM_GROUPS.has(name as EnumGroup) && this.isSym(".")) {
                this.next();
                const member = this.expectIdent();
                return { kind: "enum", group: name as EnumGroup, member };
            }
            return { kind: "ident", name };
        }
        this.err("Expected expression");
    }

    // ── Conditions ──────────────────────────────────────────────────────────

    private parseCondition(): Condition {
        if (this.eatIdent("switch")) {
            let on: Expr | undefined;
            if (!this.isSym("{")) on = this.parseExpr();
            this.expectSym("{");
            const cases: { tokens: string[]; result: Condition; }[] = [];
            let def: Condition = { const: false };
            while (!this.isSym("}")) {
                if (this.eatIdent("case")) {
                    const tokens: string[] = [];
                    do {
                        tokens.push(this.expectTokenKind());
                    }
                    while (this.eatSym(","));
                    this.expectSym(":");
                    cases.push({ tokens, result: this.parseCondition() });
                }
                else if (this.eatIdent("default")) {
                    this.expectSym(":");
                    def = this.parseCondition();
                }
                else {
                    this.err("Expected 'case' or 'default' in switch condition");
                }
            }
            this.expectSym("}");
            return { switch: { ...(on ? { on } : {}), cases, default: def } };
        }
        return this.parseOrCond();
    }

    private parseOrCond(): Condition {
        const items: Condition[] = [this.parseAndCond()];
        while (this.eatSym("||") || this.eatSym("|")) {
            items.push(this.parseAndCond());
        }
        if (items.length === 1) return items[0];
        if (items.every(c => "token" in c)) {
            return { tokenIn: items.map(c => (c as { token: string; }).token) };
        }
        return { or: items };
    }

    private parseAndCond(): Condition {
        const items: Condition[] = [this.parseUnaryCond()];
        while (this.eatSym("&&")) {
            items.push(this.parseUnaryCond());
        }
        if (items.length === 1) return items[0];
        if (items.every(c => "notToken" in c)) {
            return { tokenNotIn: items.map(c => (c as { notToken: string; }).notToken) };
        }
        return { and: items };
    }

    private parseUnaryCond(): Condition {
        if (this.eatSym("!")) {
            const inner = this.parseUnaryCond();
            if ("token" in inner) return { notToken: inner.token };
            if ("tokenIn" in inner) return { tokenNotIn: inner.tokenIn };
            return { not: inner };
        }
        return this.parsePrimaryCond();
    }

    private parsePrimaryCond(): Condition {
        if (this.eatSym("(")) {
            const inner = this.parseCondition();
            this.expectSym(")");
            return inner;
        }
        if (this.isTokenLit()) return { token: this.expectTokenKind() };
        if (this.eatIdent("true")) return { const: true };
        if (this.eatIdent("false")) return { const: false };
        if (this.eatSym("@")) return { flag: this.expectIdent() };
        if (this.eatIdent("tokenGt")) {
            this.expectSym("(");
            const k = this.expectTokenKind();
            this.expectSym(")");
            return { tokenGt: k };
        }
        if (this.eatIdent("tokenFlag")) {
            this.expectSym("(");
            const f = this.expectIdent();
            this.expectSym(")");
            return { tokenFlag: f };
        }
        if (this.eatIdent("lookAhead")) {
            this.expectSym("(");
            const name = this.expectIdent();
            this.expectSym(")");
            return { lookAhead: name };
        }
        if (this.eatIdent("opt")) {
            this.expectSym("(");
            const k = this.expectTokenKind();
            this.expectSym(")");
            return { optional: k };
        }
        if (this.eatIdent("expect")) {
            this.expectSym("(");
            const k = this.expectTokenKind();
            let diagnostic: string | undefined;
            let shouldAdvance: boolean | undefined;
            if (this.eatSym(",")) {
                diagnostic = this.expectIdent();
                if (this.eatSym(",")) shouldAdvance = this.expectIdent() === "true";
            }
            this.expectSym(")");
            return {
                expect: k,
                ...(diagnostic ? { diagnostic } : {}),
                ...(shouldAdvance !== undefined ? { shouldAdvance } : {}),
            };
        }
        if (this.eatIdent("rescan")) {
            this.expectSym("(");
            const which = this.expectIdent() as Extract<Condition, { rescan: string; }>["rescan"];
            this.expectSym(")");
            this.expectSym("==");
            const eq = this.expectTokenKind();
            return { rescan: which, equals: eq };
        }
        if (this.eatIdent("fn")) {
            this.expectSym("(");
            const fnExpr = this.parseExpr();
            const args: Expr[] = [];
            while (this.eatSym(",")) args.push(this.parseExpr());
            this.expectSym(")");
            if (this.isComparisonOp()) {
                const op = this.next().value;
                const value = this.parseBitOrExpr();
                return { fn: fnExpr, ...(args.length > 0 ? { args } : {}), op, value };
            }
            return { fn: fnExpr, ...(args.length > 0 ? { args } : {}) };
        }
        if (this.eatIdent("var")) {
            this.expectSym("(");
            const v = this.parseExpr();
            this.expectSym(")");
            if (this.isComparisonOp()) {
                const op = this.next().value;
                const value = this.parseBitOrExpr();
                return { var: v, op, value };
            }
            return { var: v };
        }
        if (this.eatIdent("kind")) {
            this.expectSym("(");
            const node = this.parseExpr();
            this.expectSym(")");
            if (this.eatSym("==")) return { nodeKind: node, is: this.expectTokenKind() };
            if (this.eatSym("!=")) return { nodeKind: node, isNot: this.expectTokenKind() };
            this.err("Expected == or != after kind(...)");
        }
        if (this.peek().kind === "ident" && this.isSym("(", 1)) {
            const name = this.next().value;
            this.expectSym("(");
            const args = this.parseExprList(")");
            return { predicate: name, ...(args.length > 0 ? { args } : {}) };
        }
        const expr = this.parseExpr();
        return { var: expr };
    }

    private isComparisonOp(): boolean {
        const t = this.peek();
        return t.kind === "sym" && (t.value === "==" || t.value === "!=" || t.value === "<" || t.value === ">" || t.value === "<=" || t.value === ">=");
    }

    // ── Steps ───────────────────────────────────────────────────────────────

    private parseSteps(closeSym: string): Step[] {
        const steps: Step[] = [];
        while (!this.isSym(closeSym) && this.peek().kind !== "eof") {
            if (closeSym === "case_end" && (this.isIdent("case") || this.isIdent("default") || this.isSym("}"))) {
                break;
            }
            steps.push(this.parseStep());
        }
        if (closeSym !== "case_end") this.expectSym(closeSym);
        return steps;
    }

    private parseStep(): Step {
        if (this.eatSym(";")) {
            if (this.eatIdent("type")) return { semicolon: "typeMember" };
            if (this.eatIdent("after")) {
                this.expectSym("(");
                const after = this.parseExpr();
                this.expectSym(")");
                return { semicolon: "tryWithErrorAfter", after };
            }
            return { semicolon: "required" };
        }

        if (this.eatSym("=>")) return { construct: this.parseConstruct() };

        if (this.eatIdent("if")) {
            const cond = this.parseCondition();
            this.expectSym("{");
            const thenSteps = this.parseSteps("}");
            let elseSteps: Step[] | undefined;
            if (this.eatIdent("else")) {
                if (this.isIdent("if")) elseSteps = [this.parseStep()];
                else {
                    this.expectSym("{");
                    elseSteps = this.parseSteps("}");
                }
            }
            return { if: { cond, then: thenSteps, ...(elseSteps ? { else: elseSteps } : {}) } };
        }

        if (this.eatIdent("switch")) {
            let on: Expr | undefined;
            if (!this.isSym("{")) on = this.parseExpr();
            this.expectSym("{");
            const cases: { tokens?: string[]; values?: string[]; body: Step[]; fallthrough?: boolean; }[] = [];
            let def: Step[] | undefined;
            while (!this.isSym("}")) {
                if (this.eatIdent("case")) {
                    if (this.peek().kind === "string") {
                        const values: string[] = [];
                        do {
                            values.push(this.expectString());
                        }
                        while (this.eatSym(","));
                        this.expectSym(":");
                        const body: Step[] = [];
                        let fallthrough = false;
                        while (!this.isIdent("case") && !this.isIdent("default") && !this.isSym("}")) {
                            if (this.eatIdent("fallthrough")) {
                                fallthrough = true;
                                break;
                            }
                            body.push(this.parseStep());
                        }
                        cases.push({ values, body, ...(fallthrough ? { fallthrough } : {}) });
                    }
                    else {
                        const tokens: string[] = [];
                        do {
                            tokens.push(this.expectTokenKind());
                        }
                        while (this.eatSym(","));
                        this.expectSym(":");
                        const body: Step[] = [];
                        let fallthrough = false;
                        while (!this.isIdent("case") && !this.isIdent("default") && !this.isSym("}")) {
                            if (this.eatIdent("fallthrough")) {
                                fallthrough = true;
                                break;
                            }
                            body.push(this.parseStep());
                        }
                        cases.push({ tokens, body, ...(fallthrough ? { fallthrough } : {}) });
                    }
                }
                else if (this.eatIdent("default")) {
                    this.expectSym(":");
                    def = this.parseSteps("case_end");
                }
                else {
                    this.err("Expected 'case' or 'default' in switch");
                }
            }
            this.expectSym("}");
            return { switch: { ...(on ? { on } : {}), cases, ...(def ? { default: def } : {}) } };
        }

        if (this.eatIdent("while")) {
            const cond = this.parseCondition();
            this.expectSym("{");
            return { while: { cond, body: this.parseSteps("}") } };
        }

        if (this.eatIdent("loop")) {
            this.expectSym("{");
            return { loop: this.parseSteps("}") };
        }

        if (this.eatIdent("for")) {
            const elem = this.expectIdent();
            this.expectIdent("in");
            const slice = this.parseExpr();
            this.expectSym("{");
            return { forRange: { elem, slice, body: this.parseSteps("}") } };
        }

        if (this.eatIdent("break")) return { break: true };
        if (this.eatIdent("continue")) return { continue: true };

        if (this.eatIdent("var")) {
            const name = this.expectIdent();
            this.expectSym(":");
            const type = this.parseTypeRef();
            let init: Expr | undefined;
            if (this.eatSym("=")) init = this.parseExpr();
            return { declare: { name, type, ...(init !== undefined ? { init } : {}) } };
        }

        if (this.eatIdent("mark")) return { mark: this.expectIdent() };
        if (this.eatIdent("rewind")) return { rewind: this.expectIdent() };
        if (this.eatIdent("panic")) return { panic: this.expectString() };

        if (this.eatIdent("assert")) {
            const cond = this.parseCondition();
            this.expectSym(",");
            const message = this.expectString();
            return { assert: { cond, message } };
        }

        if (this.eatIdent("error")) {
            let at: "current" | "pos" | "range" | "span" | undefined;
            let range: Expr | undefined;
            let start: Expr | undefined;
            let end: Expr | undefined;
            if (this.eatSym("@")) {
                const mode = this.expectIdent();
                if (mode === "pos") at = "pos";
                else if (mode === "range") {
                    at = "range";
                    this.expectSym("(");
                    range = this.parseExpr();
                    this.expectSym(")");
                }
                else if (mode === "span") {
                    at = "span";
                    this.expectSym("(");
                    start = this.parseExpr();
                    this.expectSym(",");
                    end = this.parseExpr();
                    this.expectSym(")");
                }
                else {
                    this.err(`Unknown error mode '@${mode}'`);
                }
            }
            const diagnostic = this.expectIdent();
            let args: Expr[] | undefined;
            if (this.eatSym("(")) args = this.parseExprList(")");
            return {
                error: {
                    diagnostic,
                    ...(at ? { at } : {}),
                    ...(range ? { range } : {}),
                    ...(start ? { start } : {}),
                    ...(end ? { end } : {}),
                    ...(args && args.length > 0 ? { args } : {}),
                },
            };
        }

        if (this.isIdent("bracketed") && !this.isSym("<", 1)) {
            this.next();
            const open = this.expectTokenKind();
            const close = this.expectTokenKind();
            const b: BracketedSpec = { open, close, body: [] };
            if (this.eatSym("[")) {
                while (!this.isSym("]")) {
                    const attr = this.expectIdent();
                    this.expectSym("=");
                    if (attr === "err") b.openDiagnostic = this.parseExpr();
                    else if (attr === "ignoreMissing") b.ignoreMissingOpen = this.parseExpr();
                    else if (attr === "multiline") b.captureMultiline = this.expectIdent();
                    else this.err(`Unknown bracketed attribute '${attr}'`);
                    this.eatSym(",");
                }
                this.expectSym("]");
            }
            this.expectSym("{");
            b.body = this.parseSteps("}");
            if (this.eatIdent("else")) {
                this.expectSym("{");
                b.missingBody = this.parseSteps("}");
            }
            return { bracketed: b };
        }

        if (this.eatIdent("withFlags")) {
            let clear: Expr | undefined;
            let set: Expr | undefined;
            const flags: { flag: string; value: Expr; }[] = [];
            if (this.eatSym("(")) {
                while (!this.isSym(")")) {
                    const k = this.expectIdent();
                    this.expectSym("=");
                    if (k === "clear") clear = this.parseExpr();
                    else if (k === "set") set = this.parseExpr();
                    else flags.push({ flag: k, value: this.parseExpr() });
                    this.eatSym(",");
                }
                this.expectSym(")");
            }
            this.expectSym("{");
            return {
                saveContextFlags: {
                    ...(clear ? { clear } : {}),
                    ...(set ? { set } : {}),
                    ...(flags.length > 0 ? { flags } : {}),
                    body: this.parseSteps("}"),
                },
            };
        }

        if (this.eatIdent("saveAwait")) {
            this.expectSym("{");
            return { saveAwaitIdentifier: this.parseSteps("}") };
        }

        if (this.eatIdent("expectVar")) {
            this.expectSym("(");
            const v = this.parseExpr();
            this.expectSym(")");
            return { expectVar: v };
        }

        if (this.eatIdent("return")) return this.parseReturnStep();

        if (this.isSym("(") && this.isMultiBindLookahead()) {
            this.next();
            const names: string[] = [];
            while (!this.isSym(")")) {
                names.push(this.expectIdent());
                this.eatSym(",");
            }
            this.expectSym(")");
            const op = this.next().value;
            return this.parseBoundRhs(names, op === ":=");
        }

        const assignCheck = this.tryParseLValueAssign();
        if (assignCheck) {
            const { target, op } = assignCheck;
            if (target.kind === "ident" && (op === ":=" || op === "=")) {
                return this.parseBoundRhs(target.name, op === ":=");
            }
            return { assign: { target, op: op === "=" ? undefined : op, expr: this.parseExpr() } };
        }

        return this.parseBoundRhs(undefined, true);
    }

    private isMultiBindLookahead(): boolean {
        let i = 1;
        while (this.peek(i).kind === "ident") {
            i++;
            if (this.isSym(",", i)) i++;
            else break;
        }
        return this.isSym(")", i) && (this.isSym(":=", i + 1) || this.isSym("=", i + 1));
    }

    private tryParseLValueAssign(): { target: Expr; op: string; } | undefined {
        const saved = this.pos;
        if (this.peek().kind !== "ident" && !this.isSym("@")) return undefined;
        let target: Expr;
        if (this.eatSym("@")) {
            target = { kind: "state", name: this.expectIdent() };
        }
        else {
            target = { kind: "ident", name: this.next().value };
        }
        while (true) {
            if (this.eatSym(".")) {
                if (this.peek().kind !== "ident") {
                    this.pos = saved;
                    return undefined;
                }
                target = { kind: "field", target, name: this.next().value };
            }
            else if (this.isSym("(") && this.isSym(")", 1) && this.isSym(".", 2)) {
                this.next();
                this.next();
                target = { kind: "call", callee: target, args: [] };
            }
            else if (this.eatSym("[")) {
                const index = this.parseExpr();
                if (!this.eatSym("]")) {
                    this.pos = saved;
                    return undefined;
                }
                target = { kind: "index", target, index };
            }
            else {
                break;
            }
        }
        const opTok = this.peek();
        if (opTok.kind === "sym" && (opTok.value === ":=" || opTok.value === "=" || opTok.value === "|=" || opTok.value === "+=" || opTok.value === "-=" || opTok.value === "&=" || opTok.value === "&^=")) {
            this.next();
            return { target, op: opTok.value };
        }
        this.pos = saved;
        return undefined;
    }

    private parseReturnStep(): Step {
        if (this.isSym("}") || this.isIdent("case") || this.isIdent("default") || this.peek().kind === "eof") {
            return { return: null };
        }
        if (this.eatSym("=>")) {
            const c = this.parseConstruct();
            c.return = true;
            return { construct: c };
        }
        if (this.eatIdent("finish")) {
            const f = this.parseFinishArgs();
            f.return = true;
            return { finish: f };
        }
        if (this.eatIdent("call")) {
            return { call: { expr: this.parseExpr(), return: true } };
        }
        if ((this.isIdent("list") || this.isIdent("delimited") || this.isIdent("bracketed")) && this.isSym("<", 1)) {
            const l = this.parseListSpec();
            l.return = true;
            return { list: l };
        }
        if (this.isSym("@") && this.isHelperCallAhead()) {
            this.next();
            let name = this.expectIdent();
            while (this.eatSym(".")) name += "." + this.expectIdent();
            this.expectSym("(");
            const args = this.parseExprList(")");
            return { helper: name, ...(args.length > 0 ? { args } : {}), return: true };
        }
        if (this.peek().kind === "ident" && this.isSym("(", 1) && this.isPureRefCallAhead()) {
            const refStep = this.parseRefStep(undefined, true);
            (refStep as Extract<Step, { ref: string; }>).return = true;
            return refStep;
        }
        return { return: this.parseExpr() };
    }

    private isHelperCallAhead(): boolean {
        let i = 1;
        if (this.peek(i).kind !== "ident") return false;
        i++;
        while (this.isSym(".", i) && this.peek(i + 1).kind === "ident") i += 2;
        if (!this.isSym("(", i)) return false;
        const after = this.skipBalancedParens(i);
        return !this.isExprContinuation(after);
    }

    private isPureRefCallAhead(): boolean {
        const name = this.peek().value;
        if (!/^[A-Z]/.test(name)) return false;
        if (!this.isSym("(", 1)) return false;
        const after = this.skipBalancedParens(1);
        if (this.isSym("[", after) && this.isIdent("ctx", after + 1) && this.isSym(":", after + 2)) {
            return true;
        }
        return !this.isExprContinuation(after);
    }

    private skipBalancedParens(openIdx: number): number {
        let depth = 0;
        let i = openIdx;
        while (i < this.tokens.length) {
            if (this.isSym("(", i)) depth++;
            else if (this.isSym(")", i)) {
                depth--;
                if (depth === 0) return i + 1;
            }
            i++;
        }
        return i;
    }

    private isExprContinuation(offset: number): boolean {
        const t = this.peek(offset);
        if (t.kind !== "sym") return false;
        return t.value === "." || t.value === "[" || t.value === "==" || t.value === "!=" ||
            t.value === "&&" || t.value === "||" || t.value === "|" || t.value === "&" ||
            t.value === "+" || t.value === "-" || t.value === "?" || t.value === "<" || t.value === ">";
    }

    private parseBoundRhs(bind: string | string[] | undefined, declare: boolean): Step {
        const bindFields = bind ? { bind, ...(declare ? {} : { declare: false }) } : {};
        const singleBind = typeof bind === "string" ? bind : undefined;

        if (this.isSym("@")) {
            if (this.isHelperCallAhead()) {
                this.next();
                let name = this.expectIdent();
                while (this.eatSym(".")) name += "." + this.expectIdent();
                this.expectSym("(");
                const args = this.parseExprList(")");
                return { helper: name, ...(args.length > 0 ? { args } : {}), ...bindFields };
            }
            if (singleBind && this.peek(1).kind === "ident" && !this.isExprContinuation(2) && !this.isSym("(", 2)) {
                const name = this.peek(1).value;
                if (name === "token" || name === "pos" || name === "jsdoc" || name === "lineBreak") {
                    this.next();
                    this.next();
                    const decl = declare ? {} : { declare: false };
                    if (name === "token") return { captureToken: singleBind, ...decl };
                    if (name === "pos") return { nodePos: singleBind, ...decl };
                    if (name === "jsdoc") return { jsdocInfo: singleBind, ...decl };
                    return { captureLineBreak: singleBind, ...decl };
                }
            }
        }

        if (this.eatSym("=>")) {
            const c = this.parseConstruct();
            if (singleBind) {
                c.bind = singleBind;
                if (!declare) c.declare = false;
            }
            return { construct: c };
        }

        if (this.isIdent("next") && this.isSym("(", 1) && this.isSym(")", 2) && !this.isExprContinuation(3)) {
            this.next();
            this.next();
            this.next();
            return { nextToken: true, ...(singleBind ? { bind: singleBind, ...(declare ? {} : { declare: false }) } : {}) };
        }

        if (this.isIdent("tokenNode") && this.isSym("(", 1) && this.isSym(")", 2)) {
            this.next();
            this.next();
            this.next();
            if (!singleBind) this.err("tokenNode() requires a binding");
            return { tokenNode: true, bind: singleBind, ...(declare ? {} : { declare: false }) };
        }

        if (this.isIdent("rescan") && this.isSym("(", 1) && !this.isExprContinuation(this.skipBalancedParens(1))) {
            this.next();
            this.expectSym("(");
            const which = this.expectIdent() as Extract<Step, { rescan: string; }>["rescan"];
            this.expectSym(")");
            return { rescan: which, ...(singleBind ? { bind: singleBind, ...(declare ? {} : { declare: false }) } : {}) };
        }

        if (this.isIdent("finish") && this.isSym("(", 1)) {
            this.next();
            const f = this.parseFinishArgs();
            if (singleBind) {
                f.bind = singleBind;
                if (!declare) f.declare = false;
            }
            return { finish: f };
        }

        if (this.eatIdent("call")) {
            return { call: { expr: this.parseExpr(), ...bindFields } };
        }

        if ((this.isIdent("list") || this.isIdent("delimited") || this.isIdent("bracketed")) && this.isSym("<", 1)) {
            const l = this.parseListSpec();
            if (singleBind) {
                l.bind = singleBind;
                if (!declare) l.declare = false;
            }
            return { list: l };
        }

        if (this.isIdent("token") && this.isSym("(", 1)) {
            this.next();
            this.expectSym("(");
            const k = this.expectTokenKind();
            this.expectSym(")");
            return { expect: k, asTokenNode: true, ...(singleBind ? { bind: singleBind, ...(declare ? {} : { declare: false }) } : {}) };
        }

        if (this.isTokenLit() && (!this.isExprContinuation(1) || this.isSym("?", 1) || this.isSym("[", 1)) && !(bind && this.peek().kind === "kindlit" && !this.isSym("?", 1) && !this.isSym("[", 1))) {
            const k = this.expectTokenKind();
            if (this.eatSym("?")) {
                if (this.eatIdent("token")) {
                    if (!singleBind) this.err("optional token node ('?'?token) requires a binding");
                    return { optionalToken: k, bind: singleBind, ...(declare ? {} : { declare: false }) };
                }
                return { optional: k, ...(singleBind ? { bind: singleBind, ...(declare ? {} : { declare: false }) } : {}) };
            }
            let diagnostic: string | undefined;
            let shouldAdvance: boolean | undefined;
            if (this.eatSym("[")) {
                while (!this.isSym("]")) {
                    const attr = this.expectIdent();
                    if (attr === "err") {
                        this.expectSym("=");
                        diagnostic = this.expectIdent();
                    }
                    else if (attr === "noadvance") {
                        shouldAdvance = false;
                    }
                    else {
                        this.err(`Unknown expect attribute '${attr}'`);
                    }
                    this.eatSym(",");
                }
                this.expectSym("]");
            }
            return {
                expect: k,
                ...(diagnostic ? { diagnostic } : {}),
                ...(shouldAdvance !== undefined ? { shouldAdvance } : {}),
                ...(singleBind ? { bind: singleBind, ...(declare ? {} : { declare: false }) } : {}),
            };
        }

        if (this.peek().kind === "ident" && this.isSym("(", 1) && this.isPureRefCallAhead()) {
            return this.parseRefStep(bind, declare);
        }

        if (bind) {
            const expr = this.parseExpr();
            if (declare) {
                return { declare: { name: bind, init: expr } };
            }
            if (Array.isArray(bind)) {
                return { call: { expr, bind, declare: false } };
            }
            return { assign: { target: { kind: "ident", name: bind }, expr } };
        }

        return { call: { expr: this.parseExpr() } };
    }

    private parseRefStep(bind: string | string[] | undefined, declare: boolean): Step {
        const ref = this.expectIdent();
        this.expectSym("(");
        const args = this.parseExprList(")");
        let withContext: { flag: Expr; value: boolean; } | undefined;
        if (this.eatSym("[")) {
            this.expectIdent("ctx");
            this.expectSym(":");
            const flag = this.parseExpr();
            this.expectSym("=");
            const value = this.expectIdent() === "true";
            this.expectSym("]");
            withContext = { flag, value };
        }
        return {
            ref,
            ...(args.length > 0 ? { args } : {}),
            ...(bind ? { bind, ...(declare ? {} : { declare: false }) } : {}),
            ...(withContext ? { withContext } : {}),
        };
    }

    private parseListSpec(): ListStepSpec {
        const kind = this.expectIdent() as ListStepSpec["kind"];
        this.expectSym("<");
        const context = this.expectIdent();
        this.expectSym(",");
        const element = this.expectIdent();
        let open: string | undefined;
        let close: string | undefined;
        if (kind === "bracketed") {
            this.expectSym(",");
            open = this.expectTokenKind();
            this.expectSym(",");
            close = this.expectTokenKind();
        }
        this.expectSym(">");
        return { kind, context, element, ...(open ? { open } : {}), ...(close ? { close } : {}) };
    }

    private parseFinishArgs(): Extract<Step, { finish: unknown; }>["finish"] {
        this.expectSym("(");
        const node = this.parseExpr();
        let posVar: Expr | undefined;
        if (this.eatSym(",")) posVar = this.parseExpr();
        this.expectSym(")");
        return { node, ...(posVar ? { posVar } : {}) };
    }

    private parseConstruct(): ConstructSpec {
        const node = this.expectIdent();
        this.expectSym("(");
        const args = this.parseExprList(")");
        const c: ConstructSpec = { node, args };
        if (this.eatSym("[")) {
            while (!this.isSym("]")) {
                const attr = this.expectIdent();
                if (attr === "nofinish") c.finish = false;
                else if (attr === "jsdoc") c.jsdoc = true;
                else if (attr === "nojsdoc") c.jsdoc = false;
                else if (attr === "checkJS") c.checkJS = true;
                else if (attr === "checkCJS") c.checkCJS = true;
                else if (attr === "noreturn") c.return = false;
                else if (attr === "return") c.return = true;
                else if (attr === "pos") {
                    this.expectSym("=");
                    c.posVar = this.parseExpr();
                }
                else if (attr === "jsdocVar") {
                    this.expectSym("=");
                    c.jsdocVar = this.expectIdent();
                }
                else {
                    this.err(`Unknown construct attribute '${attr}'`);
                }
                this.eatSym(",");
            }
            this.expectSym("]");
        }
        return c;
    }
}

// ────────────────────────────────────────────────────────────────────────────
// Public loader
// ────────────────────────────────────────────────────────────────────────────

export const GRAMMAR_FILES = [
    "tokens.tsg",
    "precedence.tsg",
    "contexts.tsg",
    "predicates.tsg",
    "statements.tsg",
    "declarations.tsg",
    "types.tsg",
    "expressions.tsg",
    "jsdoc.tsg",
] as const;

export function parseGrammarFiles(specDir: string, files: readonly string[] = GRAMMAR_FILES): ParserSpec {
    const spec: ParserSpec = {
        tokens: {
            keywords: {},
            punctuation: {},
            literals: {},
            comments: { line: "//", blockStart: "/*", blockEnd: "*/", jsdocStart: "/**" },
            rescans: [],
        },
        precedence: { levels: [] },
        contexts: {},
        predicates: {},
        productions: {},
    };
    const textToKind = new Map<string, string>();

    for (const file of files) {
        const fullPath = path.join(specDir, file);
        if (!fs.existsSync(fullPath)) continue;
        const src = fs.readFileSync(fullPath, "utf8");
        const toks = tokenize(src, file);
        const parser = new GrammarParser(toks, file, textToKind);
        parser.parseFile(spec);
    }

    return spec;
}

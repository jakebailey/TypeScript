// Minimal runtime for the TypeScript parser generated from tools/scripts/tsc/parser/*.tsg.

export interface TextRange {
    pos: number;
    end: number;
    Pos(): number;
    End(): number;
    Len(): number;
}

export function textRange(pos: number, end: number): TextRange {
    return {
        pos,
        end,
        Pos: () => pos,
        End: () => end,
        Len: () => Math.max(0, end - pos),
    };
}

export interface ASTNode {
    Kind: number;
    kindName: string;
    Loc: TextRange;
    Flags: number;
    ModifierFlags: number;
    text?: string;
    args: any[];
    Nodes?: ASTNode[];
    OperatorToken?: ASTNode;
    OpeningElement?: ASTNode;
    ClosingElement?: ASTNode;
    Literal?: ASTNode;
    Pos(): number;
    End(): number;
    Text(): string;
    Name(): ASTNode | null;
    Expression(): ASTNode | null;
    Type(): ASTNode | null;
    TagName(): ASTNode | null;
    AsBinaryExpression(): ASTNode;
    AsJsxElement(): ASTNode;
    AsTemplateSpan(): ASTNode;
    AsNode(): ASTNode;
}

export interface NodeList {
    Loc: TextRange;
    Nodes: ASTNode[];
    ModifierFlags: number;
    isMissing?: boolean;
    Pos(): number;
    End(): number;
    AsNode(): NodeList;
}

export interface Diagnostic {
    pos: number;
    len: number;
    message: string;
    args: any[];
}

export const NodeFlags = {
    None: 0,
    Let: 1 << 0,
    Const: 1 << 1,
    Using: 1 << 2,
    AwaitUsing: (1 << 2) | (1 << 1),
    NestedNamespace: 1 << 3,
    Synthesized: 1 << 4,
    Namespace: 1 << 5,
    OptionalChain: 1 << 6,
    ExportContext: 1 << 7,
    ContainsThis: 1 << 8,
    HasImplicitReturn: 1 << 9,
    HasExplicitReturn: 1 << 10,
    GlobalAugmentation: 1 << 11,
    HasAsyncFunctions: 1 << 12,
    DisallowInContext: 1 << 13,
    YieldContext: 1 << 14,
    DecoratorContext: 1 << 15,
    AwaitContext: 1 << 16,
    DisallowConditionalTypesContext: 1 << 17,
    ThisNodeHasError: 1 << 18,
    JavaScriptFile: 1 << 19,
    ThisNodeOrAnySubNodesHasError: 1 << 20,
    HasAggregatedChildData: 1 << 21,
    InWithStatement: 1 << 22,
    Ambient: 1 << 23,
    JSDoc: 1 << 24,
    IdentifierIsInJSDocNamespace: 1 << 25,
    TypeExcludesFlags: (1 << 14) | (1 << 16),
    ContextFlags: (1 << 13) | (1 << 14) | (1 << 15) | (1 << 16) | (1 << 17) | (1 << 19) | (1 << 22) | (1 << 23) | (1 << 24),
} as const;

export const PropertyLikeParse = {
    Property: 1 << 0,
    Parameter: 1 << 1,
    CallbackParameter: 1 << 2,
} as const;

export const ModifierFlags = {
    None: 0,
    Public: 1 << 0,
    Private: 1 << 1,
    Protected: 1 << 2,
    Readonly: 1 << 3,
    Override: 1 << 4,
    Export: 1 << 5,
    Abstract: 1 << 6,
    Ambient: 1 << 7,
    Static: 1 << 8,
    Accessor: 1 << 9,
    Async: 1 << 10,
    Default: 1 << 11,
    Const: 1 << 12,
    In: 1 << 13,
    Out: 1 << 14,
    Decorator: 1 << 15,
} as const;

export const ParseFlags = {
    None: 0,
    Yield: 1 << 0,
    Await: 1 << 1,
    Type: 1 << 2,
    IgnoreMissingOpenBrace: 1 << 4,
    JSDoc: 1 << 5,
} as const;

export const TokenFlags = {
    None: 0,
    PrecedingLineBreak: 1 << 0,
    PrecedingJSDocComment: 1 << 1,
    Unterminated: 1 << 2,
    ExtendedUnicodeEscape: 1 << 3,
    Scientific: 1 << 4,
    Octal: 1 << 5,
    HexSpecifier: 1 << 6,
    BinarySpecifier: 1 << 7,
    OctalSpecifier: 1 << 8,
    ContainsSeparator: 1 << 9,
    UnicodeEscape: 1 << 10,
    ContainsInvalidEscape: 1 << 11,
    HexEscape: 1 << 12,
    ContainsLeadingZero: 1 << 13,
    ContainsInvalidSeparator: 1 << 14,
    PrecedingJSDocLeadingAsterisks: 1 << 15,
    SingleQuote: 1 << 16,
    NumericLiteralFlags: (1 << 4) | (1 << 5) | (1 << 6) | (1 << 7) | (1 << 8) | (1 << 9) | (1 << 13) | (1 << 14),
} as const;

export const Tristate = {
    False: 0,
    True: 1,
    Unknown: 2,
} as const;

export const ModuleKind = {
    None: 0,
    CommonJS: 1,
    AMD: 2,
    UMD: 3,
    System: 4,
    ES2015: 5,
    ES2020: 6,
    ES2022: 7,
    ESNext: 99,
    Node16: 100,
    Node18: 101,
    Node20: 102,
    NodeNext: 199,
    Preserve: 200,
} as const;

export const Precedence = {
    Invalid: -1,
    Lowest: 0,
    Comma: 1,
    Spread: 2,
    Yield: 2,
    Assignment: 3,
    Conditional: 4,
    Coalesce: 5,
    LogicalOR: 5,
    LogicalAND: 6,
    BitwiseOR: 7,
    BitwiseXOR: 8,
    BitwiseAND: 9,
    Equality: 10,
    Relational: 11,
    Shift: 12,
    Additive: 13,
    Multiplicative: 14,
    Exponentiation: 15,
    Unary: 16,
    Update: 17,
    LeftHandSide: 18,
    Member: 19,
    Primary: 20,
    Highest: 20,
    DisallowComma: 2,
} as const;

export const Diagnostic: Record<string, string> = new Proxy(
    {},
    {
        get(_t, prop) {
            return String(prop);
        },
    },
);

export function lastOrNil<T>(arr: T[] | null | undefined): T | null {
    return arr && arr.length > 0 ? arr[arr.length - 1] : null;
}

export function some<T>(arr: T[] | null | undefined, pred?: (x: T) => boolean): boolean {
    if (!arr || arr.length === 0) return false;
    return pred ? arr.some(pred) : true;
}

export function makeList(_len: number, _cap?: number): ASTNode[] {
    return [];
}

export function newDiagnostic(pos: number, len: number, message: string, ...args: any[]): Diagnostic {
    return { pos, len, message, args };
}

export function append<T>(arr: T[] | null | undefined, ...items: T[]): T[] {
    return arr ? [...arr, ...items] : [...items];
}

export function len(x: { length: number; } | null | undefined): number {
    return x ? x.length : 0;
}

export function createNode(kind: number, kindName: string, args: any[], text?: string): ASTNode {
    const loc = textRange(0, 0);
    const node: ASTNode = {
        Kind: kind,
        kindName,
        Loc: loc,
        Flags: 0,
        ModifierFlags: 0,
        text,
        args,
        Pos: () => node.Loc.pos,
        End: () => node.Loc.end,
        Text: () => node.text ?? "",
        Name: () => {
            for (const a of node.args) {
                if (a && typeof a === "object" && "Kind" in a && (a.kindName === "Identifier" || a.kindName === "PrivateIdentifier" || a.kindName === "StringLiteral")) {
                    return a;
                }
            }
            return node.args[1] ?? node.args[0] ?? null;
        },
        Expression: () => node.args[0] ?? null,
        Type: () => {
            if (kindName === "FunctionType") return node.args[2] ?? null;
            if (kindName === "ConstructorType") return node.args[3] ?? null;
            return node.args[0] ?? null;
        },
        TagName: () => node.args[0] ?? null,
        TypeArgumentList: () => node.kindName === "ExpressionWithTypeArguments" ? (node.args[1] ?? null) : null,
        AsBinaryExpression: () => node,
        AsJsxElement: () => node,
        AsTemplateSpan: () => node,
        AsExpressionWithTypeArguments: () => ({
            Expression: node.args[0] ?? null,
            TypeArguments: node.args[1] ?? null,
            AsNode: () => proxy,
        }),
        AsNode: () => node,
    };
    if (kindName === "BinaryExpression") {
        node.OperatorToken = args[1];
    }
    if (kindName === "JsxElement") {
        node.OpeningElement = args[0];
        node.ClosingElement = args[2];
    }
    if (kindName === "TemplateSpan" || kindName === "TemplateLiteralTypeSpan") {
        node.Literal = args[1];
    }
    const proxy: ASTNode = new Proxy(node, {
        get(target, prop, receiver) {
            if (prop in target) return Reflect.get(target, prop, receiver);
            if (typeof prop === "string" && prop.startsWith("As")) {
                return () => proxy;
            }
            return undefined;
        },
    });
    return proxy;
}

export function createNodeList(loc: TextRange, nodes: ASTNode[]): NodeList {
    const list: NodeList = {
        Loc: loc,
        Nodes: nodes,
        ModifierFlags: 0,
        Pos: () => list.Loc.pos,
        End: () => list.Loc.end,
        AsNode: () => list,
    };
    return list;
}

interface ScannerSnapshot {
    pos: number;
    fullStartPos: number;
    tokenStart: number;
    token: number;
    tokenFlags: number;
    tokenValue: string;
}

export class ParserRuntime {
    sourceText = "";
    token = 0;
    pos = 0;
    fullStartPos = 0;
    tokenStart = 0;
    tokenFlags = 0;
    tokenValue = "";
    sourceFlags = 0;
    contextFlags = 0;
    parsingContexts = 0;
    diagnostics: Diagnostic[] = [];
    importPhaseModifier = 0;
    statementHasAwaitIdentifier = false;
    hasDeprecatedTag = false;
    hasParseError = false;
    notParenthesizedArrow = (() => {
        const s = new Set<number>();
        return {
            Has: (k: number) => s.has(k),
            Add: (k: number) => {
                s.add(k);
            },
            clear: () => s.clear(),
        };
    })();
    jsx = false;
    jsdocScannerInfoVal = 0;

    protected kindByName: Record<string, number> = {};
    protected nameByKind: Record<number, string> = {};
    protected factoryToKind: Record<string, string> = {};
    protected dynamicKindFactories: Set<string> = new Set();

    readonly factory: Record<string, (...args: any[]) => ASTNode>;
    readonly scanner = {
        TokenStart: () => this.tokenStart,
        TokenEnd: () => this.pos,
        TokenFullStart: () => this.fullStartPos,
        TokenText: () => this.sourceText.slice(this.tokenStart, this.pos),
        TokenValue: () => this.tokenValue,
        TokenFlags: () => this.tokenFlags,
        HasUnicodeEscape: () => (this.tokenFlags & TokenFlags.UnicodeEscape) !== 0,
        HasExtendedUnicodeEscape: () => (this.tokenFlags & TokenFlags.ExtendedUnicodeEscape) !== 0,
        SetSkipJSDocLeadingAsterisks: (_v: boolean) => {},
        ResetPos: (p: number) => {
            this.pos = p;
        },
        ReScanHashToken: () => this.reScanHashToken(),
    };

    constructor() {
        this.factory = new Proxy({} as Record<string, (...args: any[]) => ASTNode>, {
            get: (_target, prop) => {
                const name = String(prop);
                const rawName = name.startsWith("New") ? name.slice(3) : name;
                return (...args: any[]) => {
                    if (this.dynamicKindFactories.has(rawName) && typeof args[0] === "number") {
                        const kind = args[0];
                        const kindName = this.nameByKind[kind] ?? rawName;
                        return createNode(kind, kindName, args.slice(1));
                    }
                    const kindName = this.factoryToKind[rawName] ?? rawName;
                    const kind = this.kindByName[kindName] ?? 0;
                    const text = typeof args[0] === "string" ? args[0] : undefined;
                    const node = createNode(kind, kindName, args, text);
                    if (
                        (kindName === "PropertyAccessExpression" ||
                            kindName === "ElementAccessExpression" ||
                            kindName === "CallExpression" ||
                            kindName === "TaggedTemplateExpression" ||
                            kindName === "NonNullExpression") &&
                        typeof args[args.length - 1] === "number"
                    ) {
                        node.Flags |= args[args.length - 1];
                    }
                    return node;
                };
            },
        });
    }

    init(sourceText: string, jsx = false): void {
        this.sourceText = sourceText;
        this.jsx = jsx;
        this.pos = 0;
        this.fullStartPos = 0;
        this.tokenStart = 0;
        this.tokenFlags = 0;
        this.tokenValue = "";
        this.diagnostics = [];
        this.contextFlags = 0;
        this.parsingContexts = 0;
        this.importPhaseModifier = 0;
        this.statementHasAwaitIdentifier = false;
        this.hasParseError = false;
        this.notParenthesizedArrow.clear();
        this.nextToken();
    }

    // ── Scanner ─────────────────────────────────────────────────────────────

    nextToken(): number {
        this.fullStartPos = this.pos;
        this.tokenFlags = 0;
        this.tokenValue = "";
        const text = this.sourceText;
        const n = text.length;

        if (this.pos === 0 && text.charCodeAt(0) === 35 && text.charCodeAt(1) === 33) {
            this.pos = 2;
            while (this.pos < n && text.charCodeAt(this.pos) !== 10 && text.charCodeAt(this.pos) !== 13) {
                this.pos++;
            }
        }

        while (this.pos < n) {
            const ch = text.charCodeAt(this.pos);
            if (this.isWhiteSpaceSingleLine(ch)) {
                this.pos++;
            }
            else if (ch === 10 || ch === 13 || ch === 0x2028 || ch === 0x2029) {
                this.tokenFlags |= TokenFlags.PrecedingLineBreak;
                if (ch === 13 && text.charCodeAt(this.pos + 1) === 10) this.pos += 2;
                else this.pos++;
            }
            else if (ch === 47 && text.charCodeAt(this.pos + 1) === 47) {
                this.pos += 2;
                while (this.pos < n && !this.isLineBreak(text.charCodeAt(this.pos))) {
                    this.pos++;
                }
            }
            else if (ch === 47 && text.charCodeAt(this.pos + 1) === 42) {
                this.pos += 2;
                while (this.pos < n && !(text.charCodeAt(this.pos) === 42 && text.charCodeAt(this.pos + 1) === 47)) {
                    if (this.isLineBreak(text.charCodeAt(this.pos))) {
                        this.tokenFlags |= TokenFlags.PrecedingLineBreak;
                    }
                    this.pos++;
                }
                if (this.pos < n) this.pos += 2;
            }
            else {
                break;
            }
        }

        this.tokenStart = this.pos;
        if (this.pos >= n) {
            return (this.token = this.kindByName.EndOfFile);
        }

        const ch = text.charCodeAt(this.pos);

        if (ch === 34 || ch === 39) {
            const quote = ch;
            if (quote === 39) this.tokenFlags |= TokenFlags.SingleQuote;
            this.pos++;
            let val = "";
            while (this.pos < n && text.charCodeAt(this.pos) !== quote) {
                if (text.charCodeAt(this.pos) === 92 && this.pos + 1 < n) {
                    val += this.scanEscapeSequence();
                }
                else {
                    val += text[this.pos++];
                }
            }
            if (this.pos < n) this.pos++;
            this.tokenValue = val;
            return (this.token = this.kindByName.StringLiteral);
        }

        if (ch === 96) {
            return this.scanTemplate(false);
        }

        if ((ch >= 48 && ch <= 57) || (ch === 46 && text.charCodeAt(this.pos + 1) >= 48 && text.charCodeAt(this.pos + 1) <= 57)) {
            const start = this.pos;
            if (ch === 48 && (text[this.pos + 1] === "x" || text[this.pos + 1] === "X")) {
                this.pos += 2;
                while (this.pos < n && /[0-9a-fA-F_]/.test(text[this.pos])) this.pos++;
            }
            else if (ch === 48 && (text[this.pos + 1] === "b" || text[this.pos + 1] === "B")) {
                this.pos += 2;
                while (this.pos < n && /[01_]/.test(text[this.pos])) this.pos++;
            }
            else if (ch === 48 && (text[this.pos + 1] === "o" || text[this.pos + 1] === "O")) {
                this.pos += 2;
                while (this.pos < n && /[0-7_]/.test(text[this.pos])) this.pos++;
            }
            else {
                while (this.pos < n && /[0-9_]/.test(text[this.pos])) this.pos++;
                if (text[this.pos] === ".") {
                    this.pos++;
                    while (this.pos < n && /[0-9_]/.test(text[this.pos])) this.pos++;
                }
                if (text[this.pos] === "e" || text[this.pos] === "E") {
                    this.pos++;
                    if (text[this.pos] === "+" || text[this.pos] === "-") this.pos++;
                    while (this.pos < n && /[0-9_]/.test(text[this.pos])) this.pos++;
                }
            }
            if (text[this.pos] === "n") {
                this.pos++;
                this.tokenValue = text.slice(start, this.pos);
                return (this.token = this.kindByName.BigIntLiteral);
            }
            this.tokenValue = text.slice(start, this.pos);
            return (this.token = this.kindByName.NumericLiteral);
        }

        if (ch === 35 && (this.isIdentStart(text.charCodeAt(this.pos + 1)) || (text.charCodeAt(this.pos + 1) === 92 && text.charCodeAt(this.pos + 2) === 117))) {
            let word = "#";
            this.pos++;
            while (this.pos < n) {
                const c = text.charCodeAt(this.pos);
                if (c === 92 && text.charCodeAt(this.pos + 1) === 117) {
                    word += this.scanEscapeSequence();
                }
                else if (this.isIdentPart(c)) {
                    word += text[this.pos++];
                }
                else {
                    break;
                }
            }
            this.tokenValue = word;
            return (this.token = this.kindByName.PrivateIdentifier);
        }

        if (this.isIdentStart(ch) || (ch === 92 && text.charCodeAt(this.pos + 1) === 117)) {
            let hasEscape = false;
            let word = "";
            while (this.pos < n) {
                const c = text.charCodeAt(this.pos);
                if (c === 92 && text.charCodeAt(this.pos + 1) === 117) {
                    hasEscape = true;
                    word += this.scanEscapeSequence();
                }
                else if (this.isIdentPart(c)) {
                    word += text[this.pos++];
                }
                else {
                    break;
                }
            }
            this.tokenValue = word;
            if (hasEscape) {
                this.tokenFlags |= TokenFlags.UnicodeEscape;
                return (this.token = this.kindByName.Identifier);
            }
            return (this.token = this.lookupKeyword(word));
        }

        return this.scanPunctuation(text, n, ch);
    }

    protected lookupKeyword(_word: string): number {
        return this.kindByName.Identifier;
    }

    protected scanPunctuation(_text: string, _n: number, _ch: number): number {
        this.pos++;
        return (this.token = this.kindByName.Unknown);
    }

    decodeSingleEscape(_ch: number): string | undefined {
        return undefined;
    }

    private scanEscapeSequence(): string {
        const text = this.sourceText;
        const n = text.length;
        this.pos++; // skip '\'
        if (this.pos >= n) return "";
        const ch = text.charCodeAt(this.pos++);
        const single = this.decodeSingleEscape(ch);
        if (single !== undefined) return single;
        if (ch === 48) return "\0"; // '0'
        if (ch === 120 && this.pos + 2 <= n) { // 'x'
            const hex = parseInt(text.slice(this.pos, this.pos + 2), 16);
            if (!Number.isNaN(hex)) {
                this.pos += 2;
                return String.fromCharCode(hex);
            }
        }
        if (ch === 117) { // 'u'
            if (text.charCodeAt(this.pos) === 123) { // '{'
                const close = text.indexOf("}", this.pos + 1);
                if (close !== -1) {
                    const cp = parseInt(text.slice(this.pos + 1, close), 16);
                    this.pos = close + 1;
                    if (!Number.isNaN(cp) && cp <= 0x10FFFF) return String.fromCodePoint(cp);
                }
            }
            else if (this.pos + 4 <= n) {
                const hex = parseInt(text.slice(this.pos, this.pos + 4), 16);
                if (!Number.isNaN(hex)) {
                    this.pos += 4;
                    return String.fromCharCode(hex);
                }
            }
        }
        if (ch === 13) {
            if (text.charCodeAt(this.pos) === 10) this.pos++;
            return "";
        }
        if (ch === 10 || ch === 0x2028 || ch === 0x2029) return "";
        return String.fromCharCode(ch);
    }

    private scanTemplate(isTaggedContinuation: boolean): number {
        const text = this.sourceText;
        const n = text.length;
        if (!isTaggedContinuation) this.pos++;
        let val = "";
        while (this.pos < n) {
            const c = text[this.pos];
            if (c === "\\") {
                val += this.scanEscapeSequence();
                continue;
            }
            if (c === "`") {
                this.tokenValue = val;
                this.pos++;
                return (this.token = isTaggedContinuation
                    ? this.kindByName.TemplateTail
                    : this.kindByName.NoSubstitutionTemplateLiteral);
            }
            if (c === "$" && text[this.pos + 1] === "{") {
                this.tokenValue = val;
                this.pos += 2;
                return (this.token = isTaggedContinuation
                    ? this.kindByName.TemplateMiddle
                    : this.kindByName.TemplateHead);
            }
            if (c === "\r") {
                this.pos++;
                if (text[this.pos] === "\n") this.pos++;
                val += "\n";
                continue;
            }
            val += c;
            this.pos++;
        }
        this.tokenValue = val;
        return (this.token = isTaggedContinuation
            ? this.kindByName.TemplateTail
            : this.kindByName.NoSubstitutionTemplateLiteral);
    }

    protected isLineBreak(ch: number): boolean {
        return ch === 10 || ch === 13;
    }

    protected isWhiteSpaceSingleLine(ch: number): boolean {
        return ch === 32 || ch === 9;
    }

    private isIdentStart(ch: number): boolean {
        return (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch === 95 || ch === 36 ||
            (ch >= 128 && !this.isWhiteSpaceSingleLine(ch) && !this.isLineBreak(ch));
    }

    private isIdentPart(ch: number): boolean {
        return this.isIdentStart(ch) || (ch >= 48 && ch <= 57);
    }

    nextTokenWithoutCheck(): number {
        return this.nextToken();
    }

    reScanGreaterThanToken(): number {
        const k = this.kindByName;
        if (
            this.token === k.GreaterThanGreaterThanToken
            || this.token === k.GreaterThanGreaterThanGreaterThanToken
            || this.token === k.GreaterThanEqualsToken
            || this.token === k.GreaterThanGreaterThanEqualsToken
            || this.token === k.GreaterThanGreaterThanGreaterThanEqualsToken
        ) {
            this.pos = this.tokenStart + 1;
            return (this.token = k.GreaterThanToken);
        }
        return this.token;
    }

    reScanSlashToken(): number {
        if (this.token === this.kindByName.SlashToken || this.token === this.kindByName.SlashEqualsToken) {
            this.pos = this.tokenStart + 1;
            const text = this.sourceText;
            const n = text.length;
            let inClass = false;
            while (this.pos < n) {
                const c = text[this.pos++];
                if (c === "\\") {
                    if (this.pos < n) this.pos++;
                }
                else if (c === "[") {
                    inClass = true;
                }
                else if (c === "]") {
                    inClass = false;
                }
                else if (c === "/" && !inClass) {
                    while (this.pos < n && /[a-zA-Z]/.test(text[this.pos])) this.pos++;
                    this.tokenValue = text.slice(this.tokenStart, this.pos);
                    return (this.token = this.kindByName.RegularExpressionLiteral);
                }
            }
        }
        return this.token;
    }

    reScanTemplateToken(_isTaggedTemplate = false): number {
        if (this.sourceText[this.tokenStart] === "}") {
            this.pos = this.tokenStart + 1;
            return this.scanTemplate(true);
        }
        this.pos = this.tokenStart;
        return this.scanTemplate(false);
    }

    reScanLessThanToken(): number {
        const k = this.kindByName;
        if (this.token === k.LessThanLessThanToken || this.token === k.LessThanLessThanEqualsToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = k.LessThanToken);
        }
        return this.token;
    }

    reScanHashToken(): number {
        return this.token;
    }

    reScanQuestionToken(): number {
        const k = this.kindByName;
        if (this.token === k.QuestionQuestionToken || this.token === k.QuestionQuestionEqualsToken || this.token === k.QuestionDotToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = k.QuestionToken);
        }
        return this.token;
    }

    reScanAsteriskEqualsToken(): number {
        const k = this.kindByName;
        if (this.token === k.AsteriskEqualsToken) {
            this.pos = this.tokenStart + 1;
            return (this.token = k.EqualsToken);
        }
        return this.token;
    }

    scanJsxIdentifier(): number {
        if (this.tokenIsIdentifierOrKeyword(this.token)) {
            const text = this.sourceText;
            const n = text.length;
            while (this.pos < n && (text[this.pos] === "-" || this.isIdentPart(text.charCodeAt(this.pos)))) {
                this.pos++;
            }
            this.tokenValue = text.slice(this.tokenStart, this.pos);
        }
        return this.token;
    }

    scanJsxText(): number {
        this.fullStartPos = this.pos;
        return this.reScanJsxToken(true);
    }

    reScanJsxToken(_allowMultilineJsxText = true): number {
        return this.token;
    }

    reScanJsxAttributeValue(): number {
        this.pos = this.fullStartPos;
        this.tokenStart = this.fullStartPos;
        return this.scanJsxAttributeValue();
    }

    scanJsxAttributeValue(): number {
        const text = this.sourceText;
        const n = text.length;
        this.fullStartPos = this.pos;
        this.tokenFlags = 0;
        while (this.pos < n) {
            const ch = text.charCodeAt(this.pos);
            if (this.isWhiteSpaceSingleLine(ch)) {
                this.pos++;
            }
            else if (this.isLineBreak(ch)) {
                this.tokenFlags |= TokenFlags.PrecedingLineBreak;
                if (ch === 13 && text.charCodeAt(this.pos + 1) === 10) this.pos += 2;
                else this.pos++;
            }
            else {
                break;
            }
        }
        this.tokenStart = this.pos;
        if (this.pos < n) {
            const quote = text.charCodeAt(this.pos);
            if (quote === 34 || quote === 39) {
                if (quote === 39) this.tokenFlags |= TokenFlags.SingleQuote;
                this.pos++;
                const start = this.pos;
                while (this.pos < n && text.charCodeAt(this.pos) !== quote) {
                    this.pos++;
                }
                this.tokenValue = text.slice(start, this.pos);
                if (this.pos < n) this.pos++;
                return (this.token = this.kindByName.StringLiteral);
            }
        }
        return this.nextToken();
    }

    // ── Speculation / Lookahead ─────────────────────────────────────────────

    private saveState(): ScannerSnapshot {
        return {
            pos: this.pos,
            fullStartPos: this.fullStartPos,
            tokenStart: this.tokenStart,
            token: this.token,
            tokenFlags: this.tokenFlags,
            tokenValue: this.tokenValue,
        };
    }

    private restoreState(s: ScannerSnapshot): void {
        this.pos = s.pos;
        this.fullStartPos = s.fullStartPos;
        this.tokenStart = s.tokenStart;
        this.token = s.token;
        this.tokenFlags = s.tokenFlags;
        this.tokenValue = s.tokenValue;
    }

    mark(): { snap: any; diagLen: number; ctx: number; awaitId: boolean; hasErr: boolean; } {
        return { snap: this.saveState(), diagLen: this.diagnostics.length, ctx: this.contextFlags, awaitId: this.statementHasAwaitIdentifier, hasErr: this.hasParseError };
    }

    rewind(state: { snap: any; diagLen: number; ctx: number; awaitId: boolean; hasErr: boolean; }): void {
        this.restoreState(state.snap);
        this.diagnostics.length = state.diagLen;
        this.contextFlags = state.ctx;
        this.statementHasAwaitIdentifier = state.awaitId;
        this.hasParseError = state.hasErr;
    }

    lookAhead<T>(callback: (p: any) => T): T {
        const snap = this.saveState();
        const diagLen = this.diagnostics.length;
        const ctx = this.contextFlags;
        const awaitId = this.statementHasAwaitIdentifier;
        const hasErr = this.hasParseError;
        const result = callback(this);
        this.restoreState(snap);
        this.diagnostics.length = diagLen;
        this.contextFlags = ctx;
        this.statementHasAwaitIdentifier = awaitId;
        this.hasParseError = hasErr;
        return result;
    }

    tryParse<T>(callback: (p: any) => T): T {
        const snap = this.saveState();
        const diagLen = this.diagnostics.length;
        const ctx = this.contextFlags;
        const awaitId = this.statementHasAwaitIdentifier;
        const hasErr = this.hasParseError;
        const result = callback(this);
        if (!result) {
            this.restoreState(snap);
            this.diagnostics.length = diagLen;
            this.contextFlags = ctx;
            this.statementHasAwaitIdentifier = awaitId;
            this.hasParseError = hasErr;
        }
        return result;
    }

    // ── Core parser helpers ─────────────────────────────────────────────────

    nodePos(): number {
        return this.fullStartPos;
    }

    jsdocScannerInfo(): number {
        return this.jsdocScannerInfoVal;
    }

    hasPrecedingLineBreak(): boolean {
        return (this.tokenFlags & TokenFlags.PrecedingLineBreak) !== 0;
    }

    inDisallowInContext(): boolean {
        return (this.contextFlags & NodeFlags.DisallowInContext) !== 0;
    }

    inDisallowConditionalTypesContext(): boolean {
        return (this.contextFlags & NodeFlags.DisallowConditionalTypesContext) !== 0;
    }

    inYieldContext(): boolean {
        return (this.contextFlags & NodeFlags.YieldContext) !== 0;
    }

    inAwaitContext(): boolean {
        return (this.contextFlags & NodeFlags.AwaitContext) !== 0;
    }

    inDecoratorContext(): boolean {
        return (this.contextFlags & NodeFlags.DecoratorContext) !== 0;
    }

    inErrorRecovery(): boolean {
        return false;
    }

    setContextFlags(flags: number, val: boolean): void {
        if (val) this.contextFlags |= flags;
        else this.contextFlags &= ~flags;
    }

    finishNode<T extends ASTNode>(node: T, pos: number): T {
        node.Loc = textRange(pos, this.fullStartPos);
        node.Flags |= this.contextFlags & NodeFlags.ContextFlags;
        if (this.hasParseError) {
            node.Flags |= NodeFlags.ThisNodeHasError;
            this.hasParseError = false;
        }
        return node;
    }

    finishNodeWithEnd<T extends ASTNode>(node: T, pos: number, end: number): T {
        node.Loc = textRange(pos, end);
        node.Flags |= this.contextFlags & NodeFlags.ContextFlags;
        if (this.hasParseError) {
            node.Flags |= NodeFlags.ThisNodeHasError;
            this.hasParseError = false;
        }
        return node;
    }

    withJSDoc<T>(node: T, _jsdoc: number): T {
        return node;
    }

    checkJSSyntax(node: any): any {
        return node;
    }

    parseExpected(kind: number, diagnostic?: string, shouldAdvance = true): boolean {
        if (this.token === kind) {
            if (shouldAdvance) this.nextToken();
            return true;
        }
        this.parseErrorAtCurrentToken(diagnostic ?? "X_0_expected", this.tokenToString(kind));
        return false;
    }

    parseExpectedWithoutAdvancing(kind: number, diagnostic?: string): boolean {
        return this.parseExpected(kind, diagnostic, false);
    }

    parseExpectedWithDiagnostic(kind: number, diagnostic?: string | null, shouldAdvance = true): boolean {
        return this.parseExpected(kind, diagnostic ?? undefined, shouldAdvance);
    }

    parseExpectedToken(kind: number): ASTNode {
        const pos = this.nodePos();
        if (this.token === kind) {
            this.nextToken();
            return this.finishNode(createNode(kind, this.nameByKind[kind] ?? "Token", []), pos);
        }
        this.parseErrorAtCurrentToken("X_0_expected", this.tokenToString(kind));
        return this.finishNode(createNode(kind, this.nameByKind[kind] ?? "Token", []), pos);
    }

    parseExpectedMatchingBrackets(open: number, close: number, openParsed: boolean, _openPos: number): boolean {
        if (this.token === close) {
            this.nextToken();
            return true;
        }
        if (openParsed) {
            this.parseErrorAtCurrentToken("X_0_expected", this.tokenToString(close));
        }
        else {
            this.parseErrorAtCurrentToken("X_0_expected", this.tokenToString(open));
        }
        return false;
    }

    parseOptional(kind: number): boolean {
        if (this.token === kind) {
            this.nextToken();
            return true;
        }
        return false;
    }

    parseOptionalToken(kind: number): ASTNode | null {
        if (this.token === kind) {
            const pos = this.nodePos();
            this.nextToken();
            return this.finishNode(createNode(kind, this.nameByKind[kind] ?? "Token", []), pos);
        }
        return null;
    }

    parseTokenNode(): ASTNode {
        const pos = this.nodePos();
        const k = this.token;
        const text = this.scanner.TokenText();
        this.nextToken();
        return this.finishNode(createNode(k, this.nameByKind[k] ?? "Token", [], text), pos);
    }

    canParseSemicolon(): boolean {
        return this.token === this.kindByName.SemicolonToken ||
            this.token === this.kindByName.CloseBraceToken ||
            this.token === this.kindByName.EndOfFile ||
            this.hasPrecedingLineBreak();
    }

    parseSemicolon(): boolean {
        if (this.token === this.kindByName.SemicolonToken) {
            this.nextToken();
            return true;
        }
        if (this.canParseSemicolon()) return true;
        this.parseErrorAtCurrentToken("X_0_expected", ";");
        return false;
    }

    parseSemicolonAfterTypeMember(): boolean {
        if (this.token === this.kindByName.SemicolonToken || this.token === this.kindByName.CommaToken) {
            this.nextToken();
            return true;
        }
        return this.parseSemicolon();
    }

    tryParseSemicolon(): boolean {
        if (this.token === this.kindByName.SemicolonToken) {
            this.nextToken();
            return true;
        }
        return this.canParseSemicolon();
    }

    parseErrorForMissingSemicolonAfter(_node: any): void {
        this.parseErrorAtCurrentToken("X_0_expected", ";");
    }

    parseSemicolonAfterPropertyName(): void {
        this.parseSemicolon();
    }

    parseErrorAtCurrentToken(message: string, ...args: any[]): void {
        this.hasParseError = true;
        this.diagnostics.push({ pos: this.tokenStart, len: Math.max(0, this.pos - this.tokenStart), message, args });
    }

    parseErrorAtPosition(pos: number, len: number, message: string, ...args: any[]): void {
        this.hasParseError = true;
        this.diagnostics.push({ pos, len, message, args });
    }

    parseErrorAtRange(range: TextRange, message: string, ...args: any[]): void {
        this.hasParseError = true;
        this.diagnostics.push({ pos: range.pos, len: range.Len(), message, args });
    }

    skipRangeTrivia(range: TextRange): TextRange {
        return range;
    }

    // ── List combinators with error recovery ────────────────────────────────

    protected isListElement(_context: number, _inErrorRecovery: boolean): boolean {
        return false;
    }

    protected isListTerminator(_context: number): boolean {
        return this.token === this.kindByName.EndOfFile;
    }

    protected parsingContextErrors(_context: number): void {
        this.parseErrorAtCurrentToken("Expression_expected");
    }

    protected isInSomeParsingContext(): boolean {
        for (let c = 0; c < 32; c++) {
            if ((this.parsingContexts & (1 << c)) !== 0) {
                if (this.isListElement(c, true) || this.isListTerminator(c)) return true;
            }
        }
        return false;
    }

    parseList(context: number, parseElement: (p: any) => ASTNode): NodeList {
        const saveContexts = this.parsingContexts;
        this.parsingContexts |= 1 << context;
        const pos = this.nodePos();
        const nodes: ASTNode[] = [];
        while (!this.isListTerminator(context)) {
            if (this.isListElement(context, false)) {
                const startPos = this.pos;
                const el = parseElement(this);
                if (el) nodes.push(el);
                if (this.pos === startPos && this.token !== this.kindByName.EndOfFile) {
                    this.nextToken();
                }
                continue;
            }
            if (this.abortParsingListOrMoveToNextToken(context)) break;
        }
        this.parsingContexts = saveContexts;
        return createNodeList(textRange(pos, this.fullStartPos), nodes);
    }

    parseSourceFileStatements(parseStatement: (p: any) => ASTNode): ASTNode[] {
        const saveContexts = this.parsingContexts;
        this.parsingContexts |= 1 << 0; // PCSourceElements
        const nodes: ASTNode[] = [];
        const possibleAwaitSpans: number[] = [];
        while (!this.isListTerminator(0)) {
            if (this.isListElement(0, false)) {
                const startPos = this.pos;
                this.statementHasAwaitIdentifier = false;
                const stmt = parseStatement(this);
                if (stmt) {
                    const idx = nodes.length;
                    nodes.push(stmt);
                    if (this.statementHasAwaitIdentifier && (stmt.Flags & NodeFlags.AwaitContext) === 0) {
                        if (possibleAwaitSpans.length === 0 || possibleAwaitSpans[possibleAwaitSpans.length - 1] !== idx) {
                            possibleAwaitSpans.push(idx, idx + 1);
                        }
                        else {
                            possibleAwaitSpans[possibleAwaitSpans.length - 1] = idx + 1;
                        }
                    }
                }
                if (this.pos === startPos && this.token !== this.kindByName.EndOfFile) {
                    this.nextToken();
                }
                continue;
            }
            if (this.abortParsingListOrMoveToNextToken(0)) break;
        }
        if (possibleAwaitSpans.length > 0 && this.hasExternalModuleIndicator(nodes)) {
            const reparsed = this.reparseTopLevelAwait(nodes, possibleAwaitSpans, parseStatement);
            this.parsingContexts = saveContexts;
            return reparsed;
        }
        this.parsingContexts = saveContexts;
        return nodes;
    }

    private hasExternalModuleIndicator(statements: ASTNode[]): boolean {
        const k = this.kindByName;
        for (const stmt of statements) {
            if (
                stmt.Kind === k.ImportDeclaration ||
                stmt.Kind === k.ExportDeclaration ||
                stmt.Kind === k.ExportAssignment ||
                stmt.Kind === k.NamespaceExportDeclaration
            ) {
                return true;
            }
            if (stmt.Kind === k.ImportEqualsDeclaration) {
                const ref = stmt.args[2];
                if (ref && ref.Kind === k.ExternalModuleReference) return true;
            }
            const firstArg = stmt.args[0];
            if (firstArg && typeof firstArg.ModifierFlags === "number" && (firstArg.ModifierFlags & ModifierFlags.Export) !== 0) {
                return true;
            }
        }
        return false;
    }

    private reparseTopLevelAwait(origStatements: ASTNode[], spans: number[], parseStatement: (p: any) => ASTNode): ASTNode[] {
        const out: ASTNode[] = [];
        const savedDiags = this.diagnostics;
        const newDiags: Diagnostic[] = [];
        let afterAwait = 0;
        for (let i = 0; i < spans.length; i += 2) {
            const startIdx = spans[i];
            if (startIdx < afterAwait) continue;
            for (let j = afterAwait; j < startIdx; j++) {
                out.push(origStatements[j]);
            }
            const firstStmt = origStatements[startIdx];
            const prevEnd = afterAwait > 0 ? origStatements[afterAwait - 1].End() : 0;
            for (const d of savedDiags) {
                if (d.pos >= prevEnd && d.pos < firstStmt.Pos()) newDiags.push(d);
            }
            const saveCtx = this.contextFlags;
            this.contextFlags |= NodeFlags.AwaitContext;
            this.diagnostics = [];
            this.pos = firstStmt.Pos();
            this.nextToken();
            afterAwait = spans[i + 1];
            while (this.token !== this.kindByName.EndOfFile) {
                const startPos = this.fullStartPos;
                const stmt = parseStatement(this);
                out.push(stmt);
                if (startPos === this.fullStartPos) this.nextToken();
                if (afterAwait < origStatements.length) {
                    const lastAwait = origStatements[afterAwait - 1];
                    if (stmt.End() === lastAwait.End()) break;
                    if (stmt.End() > lastAwait.End()) {
                        while (i + 2 < spans.length && origStatements[spans[i + 2]].Pos() < stmt.End()) {
                            i += 2;
                            afterAwait = spans[i + 1];
                        }
                        if (stmt.End() <= origStatements[afterAwait - 1].End()) break;
                    }
                }
            }
            for (const d of this.diagnostics) newDiags.push(d);
            this.contextFlags = saveCtx;
        }
        if (afterAwait < origStatements.length) {
            const tailStart = origStatements[afterAwait].Pos();
            for (const d of savedDiags) {
                if (d.pos >= tailStart) newDiags.push(d);
            }
            for (let j = afterAwait; j < origStatements.length; j++) {
                out.push(origStatements[j]);
            }
        }
        this.diagnostics = newDiags;
        return out;
    }

    parseDelimitedList(context: number, parseElement: (p: any) => ASTNode, _considerSemicolonAsDelimiter = false): NodeList {
        const saveContexts = this.parsingContexts;
        this.parsingContexts |= 1 << context;
        const pos = this.nodePos();
        const nodes: ASTNode[] = [];
        while (true) {
            if (this.isListElement(context, false)) {
                const startPos = this.pos;
                const el = parseElement(this);
                if (el == null) {
                    this.parsingContexts = saveContexts;
                    return null as any;
                }
                nodes.push(el);
                if (this.parseOptional(this.kindByName.CommaToken)) {
                    continue;
                }
                if (this.isListTerminator(context)) break;
                this.parseErrorAtCurrentToken("X_0_expected", ",");
                if (this.pos === startPos && this.token !== this.kindByName.EndOfFile) {
                    this.nextToken();
                }
                continue;
            }
            if (this.isListTerminator(context)) break;
            if (this.abortParsingListOrMoveToNextToken(context)) break;
        }
        this.parsingContexts = saveContexts;
        return createNodeList(textRange(pos, this.fullStartPos), nodes);
    }

    parseBracketedList(context: number, parseElement: (p: any) => ASTNode, open: number, close: number): NodeList {
        const openPos = this.tokenStart;
        const parsed = this.parseExpected(open);
        const list = this.parseDelimitedList(context, parseElement);
        this.parseExpectedMatchingBrackets(open, close, parsed, openPos);
        return list;
    }

    private abortParsingListOrMoveToNextToken(context: number): boolean {
        this.parsingContextErrors(context);
        if (this.isInSomeParsingContext()) return true;
        if (this.token === this.kindByName.EndOfFile) return true;
        this.nextToken();
        return false;
    }

    // ── Identifier & NodeList helpers ───────────────────────────────────────

    createIdentifier(isIdentifier: boolean, diagnostic?: string): ASTNode {
        const pos = this.nodePos();
        if (isIdentifier) {
            const text = this.tokenValue || this.scanner.TokenText();
            if (text === "await") this.statementHasAwaitIdentifier = true;
            this.nextToken();
            return this.finishNode(createNode(this.kindByName.Identifier, "Identifier", [text], text), pos);
        }
        return this.createMissingIdentifier(diagnostic);
    }

    createIdentifierWithDiagnostic(isIdentifier: boolean, diagnostic: string): ASTNode {
        return this.createIdentifier(isIdentifier, diagnostic);
    }

    createMissingIdentifier(diagnostic?: string): ASTNode {
        if (diagnostic) this.parseErrorAtCurrentToken(diagnostic);
        const pos = this.nodePos();
        return this.finishNode(createNode(this.kindByName.Identifier, "Identifier", [""], ""), pos);
    }

    createMissingIdentifierAt(pos: number): ASTNode {
        return this.finishNodeWithEnd(createNode(this.kindByName.Identifier, "Identifier", [""], ""), pos, pos);
    }

    newIdentifier(text: string): ASTNode {
        if (text === "await") this.statementHasAwaitIdentifier = true;
        return createNode(this.kindByName.Identifier, "Identifier", [text], text);
    }

    newNodeList(loc: TextRange, nodes: ASTNode[]): NodeList {
        return createNodeList(loc, nodes);
    }

    newModifierList(loc: TextRange, nodes: ASTNode[]): NodeList {
        const list = createNodeList(loc, nodes);
        list.ModifierFlags = this.modifiersToFlags(nodes);
        return list;
    }

    createMissingList(): NodeList {
        const pos = this.nodePos();
        const list = createNodeList(textRange(pos, pos), []);
        list.isMissing = true;
        return list;
    }

    parseEmptyNodeList(): NodeList {
        return this.createMissingList();
    }

    // ── Expression & AST helpers ────────────────────────────────────────────

    makeBinaryExpression(left: ASTNode, op: ASTNode, right: ASTNode): ASTNode {
        return this.finishNode(this.factory.NewBinaryExpression(left, op, right), left.Pos());
    }

    makeAsExpression(left: ASTNode, typeNode: ASTNode): ASTNode {
        return this.finishNode(this.factory.NewAsExpression(left, typeNode), left.Pos());
    }

    makeSatisfiesExpression(left: ASTNode, typeNode: ASTNode): ASTNode {
        return this.finishNode(this.factory.NewSatisfiesExpression(left, typeNode), left.Pos());
    }

    convertEntityNameExpressionToEntityName(expr: ASTNode): ASTNode {
        if (expr && expr.Kind === this.kindByName.PropertyAccessExpression) {
            const left = this.convertEntityNameExpressionToEntityName(expr.args[0]);
            const right = expr.args[2];
            const qn = this.factory.NewQualifiedName(left, right);
            qn.Loc = expr.Loc;
            return qn;
        }
        return expr;
    }

    unparseExpressionWithTypeArguments(expr: ASTNode): ASTNode {
        return expr;
    }

    tryReparseOptionalChain(_expr: ASTNode): ASTNode | null {
        return null;
    }

    getTemplateLiteralRawText(_start: number, _end: number): string {
        return this.tokenValue;
    }

    reportInvalidExponentiationLeftOperand(_left: ASTNode): void {
        this.parseErrorAtCurrentToken("Invalid_left_hand_side_of_exponentiation");
    }

    // ── Token / AST predicates ──────────────────────────────────────────────

    tokenToString(kind: number): string {
        return this.nameByKind[kind] ?? String(kind);
    }

    tokenIsIdentifierOrKeyword(kind: number): boolean {
        return kind === this.kindByName.Identifier || kind === this.kindByName.PrivateIdentifier || this.isKeyword(kind);
    }

    tokenIsIdentifierOrKeywordOrGreaterThan(kind: number): boolean {
        return this.tokenIsIdentifierOrKeyword(kind) || kind === this.kindByName.GreaterThanToken;
    }

    isKeyword(_kind: number): boolean {
        return false;
    }

    isModifierKind(_kind: number): boolean {
        return false;
    }

    isAssignmentOperator(_kind: number): boolean {
        return false;
    }

    getBinaryOperatorPrecedence(_kind: number): number {
        return Precedence.Invalid;
    }

    nodeIsPresent(node: ASTNode | null | undefined): boolean {
        return node != null;
    }

    nodeIsMissing(node: ASTNode | null | undefined): boolean {
        return node == null || (node.Pos() === node.End() && node.Kind !== this.kindByName.EndOfFile);
    }

    isReservedWord(kind: number): boolean {
        return kind <= this.kindByName.LastReservedWord && this.isKeyword(kind);
    }

    isJSDocReturnTag(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JSDocReturnTag;
    }

    isJSDocTypeTag(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JSDocTypeTag;
    }

    isTypeReferenceNode(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.TypeReference;
    }

    nextTokenJSDoc(): number {
        return this.nextToken();
    }

    parseExpectedJSDoc(kind: number): boolean {
        return this.parseExpected(kind);
    }

    parseExpectedTokenJSDoc(kind: number): ASTNode {
        return this.parseExpectedToken(kind);
    }

    skipWhitespace(): void {}

    skipWhitespaceOrAsterisk(): string {
        return "";
    }

    parseTrailingTagComments(_pos: number, _end: number, _margin: number, _indentText: string): NodeList | null {
        return null;
    }

    parseTagComments(_indent: number, _initialMargin: any): NodeList | null {
        return null;
    }

    tryParseTypeExpression(): ASTNode | null {
        return null;
    }

    parseTypedefTag(_start: number, _tagName: ASTNode, _indent: number, _indentText: string): ASTNode | null {
        return null;
    }

    parseSeeTag(_start: number, _tagName: ASTNode, _indent: number, _indentText: string): ASTNode | null {
        return null;
    }

    parseChildParameterOrPropertyTag(_target: number, _indent: number, _name: ASTNode | null): ASTNode | null {
        return null;
    }

    parseTemplateTagTypeParameters(): NodeList {
        return this.createMissingList();
    }

    parseErrorAt(pos: number, end: number, message: string, ...args: any[]): void {
        this.parseErrorAtPosition(pos, Math.max(0, end - pos), message, ...args);
    }

    isIdentifierNode(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.Identifier;
    }

    isPrivateIdentifier(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.PrivateIdentifier;
    }

    isPropertyAccessExpression(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.PropertyAccessExpression;
    }

    isOptionalChainNode(node: ASTNode | null | undefined): boolean {
        return node != null && (node.Flags & NodeFlags.OptionalChain) !== 0;
    }

    isExpressionWithTypeArguments(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.ExpressionWithTypeArguments;
    }

    isJSDocNullableType(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JSDocNullableType;
    }

    isJsxNamespacedName(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JsxNamespacedName;
    }

    isJsxOpeningElement(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JsxOpeningElement;
    }

    isJsxOpeningFragment(node: ASTNode | null | undefined): boolean {
        return node != null && node.Kind === this.kindByName.JsxOpeningFragment;
    }

    isImportPhaseMetaProperty(_node: ASTNode | null | undefined): boolean {
        return false;
    }

    isLeftHandSideExpression(_node: ASTNode | null | undefined): boolean {
        return true;
    }

    tagNamesAreEquivalent(a: ASTNode | null | undefined, b: ASTNode | null | undefined): boolean {
        return (a?.Text() ?? "") === (b?.Text() ?? "");
    }

    modifiersToFlags(nodes: ASTNode[] | null | undefined): number {
        let flags = 0;
        if (!nodes) return flags;
        const k = this.kindByName;
        for (const n of nodes) {
            switch (n.Kind) {
                case k.PublicKeyword:
                    flags |= ModifierFlags.Public;
                    break;
                case k.PrivateKeyword:
                    flags |= ModifierFlags.Private;
                    break;
                case k.ProtectedKeyword:
                    flags |= ModifierFlags.Protected;
                    break;
                case k.ReadonlyKeyword:
                    flags |= ModifierFlags.Readonly;
                    break;
                case k.OverrideKeyword:
                    flags |= ModifierFlags.Override;
                    break;
                case k.ExportKeyword:
                    flags |= ModifierFlags.Export;
                    break;
                case k.AbstractKeyword:
                    flags |= ModifierFlags.Abstract;
                    break;
                case k.DeclareKeyword:
                    flags |= ModifierFlags.Ambient;
                    break;
                case k.StaticKeyword:
                    flags |= ModifierFlags.Static;
                    break;
                case k.AccessorKeyword:
                    flags |= ModifierFlags.Accessor;
                    break;
                case k.AsyncKeyword:
                    flags |= ModifierFlags.Async;
                    break;
                case k.DefaultKeyword:
                    flags |= ModifierFlags.Default;
                    break;
                case k.ConstKeyword:
                    flags |= ModifierFlags.Const;
                    break;
                case k.InKeyword:
                    flags |= ModifierFlags.In;
                    break;
                case k.OutKeyword:
                    flags |= ModifierFlags.Out;
                    break;
                case k.Decorator:
                    flags |= ModifierFlags.Decorator;
                    break;
            }
        }
        return flags;
    }

    skipTrivia(text: string, pos: number): number {
        while (pos < text.length && /\s/.test(text[pos])) pos++;
        return pos;
    }

    getTextOfNode(text: string, node: ASTNode): string {
        return text.slice(node.Pos(), node.End()).trim();
    }

    isTypeHeritageClause(isInterface: boolean, kind: number): boolean {
        return isInterface || kind === this.kindByName.ImplementsKeyword;
    }
}

/**
 * Unified parser code generator entry point.
 * Runs all generators driven by `tools/scripts/tsc/parser/`:
 *   - Go parser (`tsc/internal/parser/parser_generated.go`)
 *   - TextMate grammars (`grammars/textmate/TypeScript{,React}.tmLanguage.json`)
 *   - Tree-sitter grammar (`grammars/tree-sitter/grammar.js`)
 *   - Grammarkdown spec (`grammars/spec/TypeScript.grammar`)
 */
import path from "node:path";
import generateGoParser from "./generate-go-parser.ts";
import generateTextMate from "./generate-textmate.ts";
import generateTreeSitter from "./generate-treesitter.ts";
import {
    generateApiScannerTables,
    generateTsParser,
} from "./generate-ts-parser.ts";
import { loadParserSpec } from "./parser-schema.ts";

export const outputs = [
    "tsc/internal/parser/parser_generated.go",
    "tsc/internal/scanner/tables_generated.go",
    "packages/typescript/src/ast/scannerTables.generated.ts",
    "grammars/ts-parser/parser_generated.ts",
    "grammars/textmate/TypeScript.tmLanguage.json",
    "grammars/textmate/TypeScriptReact.tmLanguage.json",
    "grammars/tree-sitter/tree-sitter.json",
    "grammars/tree-sitter/common/scanner.c",
    "grammars/tree-sitter/typescript/grammar.js",
    "grammars/tree-sitter/tsx/grammar.js",
    "grammars/spec/TypeScript.grammar",
];

export default function generateParser(force = false) {
    generateGoParser(force);
    const spec = loadParserSpec();
    const repoRoot = path.resolve(import.meta.dirname, "../../..");
    generateTsParser(spec, repoRoot);
    generateApiScannerTables(spec, repoRoot);
    generateTextMate(force);
    generateTreeSitter(force);
}

if (import.meta.main) {
    generateParser(process.argv.includes("--force"));
}

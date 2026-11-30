import ts from 'typescript';
import { resolve } from 'node:path';
import { escapeHtml } from '../html.mjs';
import { publicDeclarationText } from './reference-declarations.mjs';

export function renderPublicReference(root) {
  const entry = resolve(root, 'build/index.d.ts');
  const program = ts.createProgram([entry], {
    module: ts.ModuleKind.NodeNext,
    strict: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  const moduleSymbol = source && checker.getSymbolAtLocation(source);
  if (!moduleSymbol) throw Error('Build the public package entry before generating documentation');
  const symbols = checker
    .getExportsOfModule(moduleSymbol)
    .sort((left, right) => left.name.localeCompare(right.name, 'en'));
  return symbols
    .map((symbol) =>
      renderSymbol(symbol, {
        checker,
        root,
        symbolNames: new Set(symbols.map((entry) => entry.name)),
      }),
    )
    .join('\n');
}

function renderSymbol(symbol, context) {
  const target =
    symbol.flags === ts.SymbolFlags.Alias ? context.checker.getAliasedSymbol(symbol) : symbol;
  const body =
    symbol.name === 'encodingPreferencesSchema'
      ? '<p>Validates <a href="#api-EncodingPreferences">EncodingPreferences</a>. parse(value) returns validated preferences or throws; safeParse(value) returns a success/data or error result.</p>'
      : '<pre><code>' + escapeHtml(publicDeclarationText(target, context)) + '</code></pre>';
  return (
    '<details id="api-' +
    escapeHtml(symbol.name) +
    '" data-api-symbol="' +
    escapeHtml(symbol.name) +
    '"><summary><code>' +
    escapeHtml(symbol.name) +
    '</code></summary>' +
    body +
    '</details>'
  );
}

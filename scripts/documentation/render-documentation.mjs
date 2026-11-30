import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { escapeHtml } from './html.mjs';
import { renderPublicReference } from './reference/public-reference.mjs';

const CHAPTERS = ['overview', 'encoding', 'preflight', 'lifecycle', 'verification', 'reference'];
const RECIPES = ['encodeRgba', 'pngInputs', 'preflight', 'lifecycle', 'verification'];

export function renderDocumentation(root, version) {
  const chapters = CHAPTERS.map((chapter) =>
    readFileSync(resolve(root, 'docs/site/chapters', chapter + '.html'), 'utf8'),
  ).join('\n');
  const template = readFileSync(resolve(root, 'docs/site/index.html'), 'utf8');
  const html = template
    .replaceAll('__PACKAGE_VERSION__', escapeHtml(version))
    .replace('<!-- CHAPTERS -->', () => chapters);
  return insertRecipes(html, root)
    .replaceAll('__PACKAGE_VERSION__', escapeHtml(version))
    .replace('<!-- API_REFERENCE -->', () => renderPublicReference(root));
}

function insertRecipes(html, root) {
  return RECIPES.reduce((current, recipe) => {
    const source = readFileSync(resolve(root, 'docs/site/recipes', recipe + '.ts'), 'utf8');
    return current.replace(
      '<!-- RECIPE:' + recipe + ' -->',
      () =>
        '<div class="snippet"><pre><button type="button" class="copy-button" data-copy>Copy</button><code>' +
        escapeHtml(source) +
        '</code></pre></div>',
    );
  }, html);
}

export function inlineDocumentationAssets(html, root) {
  const style = readFileSync(resolve(root, 'docs/site/sources/styles.css'), 'utf8');
  const source = readFileSync(resolve(root, 'docs/site/sources/interface.ts'), 'utf8');
  const script = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.None,
      moduleDetection: ts.ModuleDetectionKind.Legacy,
    },
  }).outputText;
  return html
    .replace('/* DOCUMENTATION_STYLES */', () => style.replaceAll('</style', '<\\/style'))
    .replace('/* DOCUMENTATION_SCRIPT */', () => script.replaceAll('</script', '<\\/script'));
}

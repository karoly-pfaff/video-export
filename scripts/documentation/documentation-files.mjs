import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join, dirname, basename } from 'node:path';
import { createRequire } from 'node:module';

export function prepareDocumentation(root) {
  const identity = JSON.parse(readFileSync(resolve(root, 'docs/site/site.json'), 'utf8'));
  const manifest = JSON.parse(
    readFileSync(
      createRequire(resolve(root, 'package.json')).resolve(identity.name + '/package.json'),
      'utf8',
    ),
  );
  if (identity.version !== manifest.version || identity.name !== manifest.name)
    throw Error('Documentation/package version mismatch');
  mkdirSync(resolve(root, '.local'), { recursive: true });
  const source = mkdtempSync(join(resolve(root, '.local'), 'documentation-'));
  return { root, source, output: resolve(root, 'docs/site/build'), identity };
}

export function disposeDocumentationSource(context) {
  if (
    dirname(context.source) !== resolve(context.root, '.local') ||
    !basename(context.source).startsWith('documentation-')
  )
    throw Error('Unexpected owned documentation directory');
  rmSync(context.source, { recursive: true, force: true });
}

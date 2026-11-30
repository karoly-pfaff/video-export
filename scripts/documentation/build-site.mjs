import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { prepareDocumentation, disposeDocumentationSource } from './documentation-files.mjs';
import { renderDocumentation, inlineDocumentationAssets } from './render-documentation.mjs';

export async function buildSite(root) {
  const context = prepareDocumentation(root);
  try {
    const html = inlineDocumentationAssets(
      renderDocumentation(root, context.identity.version),
      root,
    );
    publishSite(context, html);
  } finally {
    disposeDocumentationSource(context);
  }
}

function publishSite(context, html) {
  if (context.output !== resolve(context.root, 'docs/site/build'))
    throw Error('Documentation output must stay in docs/site/build');
  rmSync(context.output, { recursive: true, force: true });
  mkdirSync(context.output, { recursive: true });
  writeFileSync(resolve(context.output, 'index.html'), html);
  writeFileSync(resolve(context.output, '.nojekyll'), '');
}

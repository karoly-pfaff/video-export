import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderPublicReference } from './reference/public-reference.mjs';

export function verifyDocumentationArtifacts(root) {
  const html = readFileSync(resolve(root, 'docs/site/build/index.html'), 'utf8');
  assert.ok(!/<(?:script|link)\b[^>]*(?:src|href)=/i.test(html), 'Guide must be self-contained');
  assert.ok(
    !/<!-- (CHAPTERS|API_REFERENCE|RECIPE:)|\/\* DOCUMENTATION_/.test(html),
    'Incomplete documentation template',
  );
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, 'Expected one inline documentation script');
  execFileSync(process.execPath, ['--check', '--input-type=commonjs'], {
    input: scripts[0][1],
    windowsHide: true,
    timeout: 5000,
  });
  verifyReference(html, renderPublicReference(root));
  assert.ok(
    !/VerifiedTiming|EncoderFields|z\.infer|node_modules|file:\/\//.test(html),
    'Private reference detail leaked',
  );
}

function verifyReference(html, expected) {
  const symbols = [...expected.matchAll(/data-api-symbol="([^"]+)"/g)].map((match) => match[1]);
  const actual = [...html.matchAll(/data-api-symbol="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(actual, symbols, 'Public API reference is missing, stale or duplicated');
  assert.ok(symbols.length > 0, 'Empty public reference');
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { renderPublicReference } from './public-reference.mjs';

const DECLARATIONS =
  'import type { HiddenTiming, HiddenFields } from "./internal.js";\nexport interface Result extends HiddenTiming { readonly title: string; }\nexport type Candidate = HiddenFields & ({ readonly kind: "cpu" } | { readonly kind: "gpu" });\nexport declare function inspect(): Result;';

function withDeclarations(inspect) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'video-export-reference-'));
  try {
    mkdirSync(join(root, 'build'));
    writeFileSync(join(root, 'build/index.d.ts'), DECLARATIONS);
    writeFileSync(
      join(root, 'build/internal.d.ts'),
      'export interface HiddenTiming { readonly durationSeconds: number; } export interface HiddenFields { readonly threads: number; }',
    );
    inspect(root);
  } finally {
    assert.equal(dirname(root), realpathSync(tmpdir()));
    assert.ok(basename(root).startsWith('video-export-reference-'));
    rmSync(root, { recursive: true, force: true });
  }
}

function assertCompleteReference(root) {
  const html = renderPublicReference(root);
  const names = [...html.matchAll(/data-api-symbol="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(names, ['Candidate', 'inspect', 'Result']);
  assert.match(html, /readonly durationSeconds: number/);
  assert.match(html, /readonly threads: number/);
  assert.match(html, /kind: &quot;cpu&quot;/);
  assert.ok(!/HiddenTiming|HiddenFields|node_modules/.test(html));
}

function assertMissingEntry(root) {
  rmSync(join(root, 'build/index.d.ts'));
  assert.throws(() => renderPublicReference(root), /Build the public package entry/);
}

test('generates every public symbol and resolves inherited and intersected private shapes', () => {
  withDeclarations(assertCompleteReference);
});

test('refuses to document a missing compiled entry', () => {
  withDeclarations(assertMissingEntry);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { buildSite } from './build-site.mjs';

test('cleans temporary documentation sources when initial asset preparation fails', async () => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'video-export-docs-lifecycle-'));
  try {
    mkdirSync(join(root, 'docs/site'), { recursive: true });
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: '@karoly-pfaff/video-export',
        version: '0.1.0',
        type: 'module',
        exports: { './package.json': './package.json' },
      }),
    );
    writeFileSync(
      join(root, 'docs/site/site.json'),
      JSON.stringify({ name: '@karoly-pfaff/video-export', version: '0.1.0' }),
    );
    await assert.rejects(buildSite(root));
    assert.deepEqual(readdirSync(join(root, '.local')), []);
  } finally {
    assert.equal(dirname(root), realpathSync(tmpdir()));
    assert.ok(basename(root).startsWith('video-export-docs-lifecycle-'));
    rmSync(root, { recursive: true, force: true });
  }
});

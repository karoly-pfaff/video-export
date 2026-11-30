import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { verifySite } from './verify-site.mjs';

function withSite(html, inspect) {
  const root = mkdtempSync(join(tmpdir(), 'sdk-docs-test-'));
  mkdirSync(join(root, 'docs/site/build'), { recursive: true });
  writeFileSync(join(root, 'docs/site/site.json'), JSON.stringify({ version: '0.1.0' }));
  writeFileSync(join(root, 'docs/site/build/index.html'), html);
  writeFileSync(join(root, 'docs/site/build/.nojekyll'), '');
  try {
    inspect(root);
  } finally {
    removeFixture(root);
  }
}

const VALID =
  '<html><head><meta name="package-version" content="0.1.0"></head><body><h1 id="intro">SDK</h1><a href="#intro">Start</a></body></html>';

test('accepts a complete versioned offline site with resolvable navigation', () => {
  withSite(VALID, (root) => {
    assert.equal(verifySite(root).htmlFiles, 1);
  });
});

test('rejects missing versions, duplicate IDs, missing files/fragments, escapes and remote runtime assets', () => {
  const invalid = [
    VALID.replace('0.1.0', '9.0.0'),
    VALID.replace('</body>', '<p id="intro">duplicate</p></body>'),
    VALID.replace('#intro', '#missing'),
    VALID.replace('#intro', 'missing.html'),
    VALID.replace('#intro', '../../outside.html'),
    VALID.replace('</head>', '<script src="https://example.invalid/script.js"></script></head>'),
    VALID.replace('SDK', '__PACKAGE_VERSION__'),
  ];
  for (const html of invalid)
    assert.throws(() => {
      withSite(html, verifySite);
    });
});

function removeFixture(root) {
  const absolute = realpathSync(root);
  if (
    dirname(absolute) !== realpathSync(tmpdir()) ||
    !basename(absolute).startsWith('sdk-docs-test-')
  )
    throw Error('Unexpected test directory');
  rmSync(absolute, { recursive: true, force: true });
}

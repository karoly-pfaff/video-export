import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPackageIdentity, assertPackageContents } from './package-contract.mjs';
import { readJson, PACKAGE_ROOT } from './package-tools.mjs';
import { resolve } from 'node:path';

test('requires independent exact encoding dependencies and MIT identity', () => {
  const manifest = readJson(resolve(PACKAGE_ROOT, 'package.json'));
  assertPackageIdentity(manifest);
  assert.throws(() =>
    assertPackageIdentity({
      ...manifest,
      dependencies: { ...manifest.dependencies, three: '0.186.1' },
    }),
  );
});

test('requires runnable formats and rejects development and generated-site contents', () => {
  const required = [
    'package.json',
    'README.md',
    'LICENSE',
    'build/index.js',
    'build/index.d.ts',
    'examples/rgba-stream.ts',
    'build/examples/rgba-stream.js',
    'build/examples/png-stream.js',
    'build/examples/png-sequence.js',
    'examples/png-stream.ts',
    'examples/png-sequence.ts',
  ];
  const files = [
    ...required,
    ...Array.from({ length: 60 }, (_, index) => 'build/module' + index + '.js'),
  ].map((path) => ({ path }));
  assertPackageContents(files);
  assert.throws(() => assertPackageContents([]));
  for (const invalid of [
    'sources/private.ts',
    'docs/site/build/index.html',
    'node_modules/other/index.js',
    'scripts/deploy.mjs',
  ])
    assert.throws(() => assertPackageContents([...files, { path: invalid }]));
});

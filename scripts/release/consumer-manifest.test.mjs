import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { createConsumerManifest } from './consumer-manifest.mjs';
import { PACKAGE_ROOT, readJson } from './package-tools.mjs';

const LIBRARY = readJson(resolve(PACKAGE_ROOT, 'package.json'));

test('derives exact consumer tool versions while installing the SDK only from its archive', () => {
  const archive = resolve(PACKAGE_ROOT, 'artifacts/video-export.tgz');
  const manifest = createConsumerManifest(archive);

  assert.deepEqual(manifest.dependencies, {
    [LIBRARY.name]: 'file:' + archive,
    pngjs: LIBRARY.dependencies.pngjs,
  });
  for (const [name, version] of Object.entries(manifest.devDependencies))
    assert.equal(version, LIBRARY.devDependencies[name]);
  assert.equal(manifest.private, true);
  assert.equal(manifest.type, 'module');
});

test('metadata preparation never asks the registry for the unpublished SDK', () => {
  const manifest = createConsumerManifest();

  assert.deepEqual(manifest.dependencies, { pngjs: LIBRARY.dependencies.pngjs });
  assert.equal(Object.hasOwn(manifest.dependencies, LIBRARY.name), false);
});

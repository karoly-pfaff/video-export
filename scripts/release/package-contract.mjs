import assert from 'node:assert/strict';

export function assertPackageIdentity(manifest) {
  assert.equal(manifest.name, '@karoly-pfaff/video-export');
  assert.equal(manifest.version, '0.1.0');
  assert.equal(manifest.license, 'MIT');
  assert.deepEqual(manifest.dependencies, { pngjs: '7.0.0', zod: '4.6.7' });
  assert.equal(manifest.peerDependencies, undefined);
}

export function assertPackageContents(files) {
  assert.ok(Array.isArray(files) && files.length > 50, 'Complete inventory required');
  const paths = files.map((file) => file.path);
  for (const required of [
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
  ])
    assert.ok(paths.includes(required), 'Missing ' + required);
  assert.ok(
    paths.every(
      (file) =>
        !/(?:^|\/)(?:node_modules|tests|\.local|scripts)(?:\/|$)|^sources(?:\/|$)|\.test(?:-support)?\.|^docs\/site\//.test(
          file,
        ),
    ),
    'Development/source/site-build leak',
  );
}

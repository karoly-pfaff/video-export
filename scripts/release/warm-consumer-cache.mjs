import { resolve } from 'node:path';
import { withConsumerWorkspace } from './consumer-workspace.mjs';
import { createConsumerManifest } from './consumer-manifest.mjs';
import { PACKAGE_ROOT, readJson, writeJson, runPackageManager } from './package-tools.mjs';

const library = readJson(resolve(PACKAGE_ROOT, 'package.json'));

await withConsumerWorkspace((root) => {
  const manifest = createConsumerManifest();

  writeJson(resolve(root, 'package.json'), { ...manifest, dependencies: library.dependencies });
  runPackageManager(
    [
      'install',
      '--lockfile-only',
      '--ignore-scripts',
      '--child-concurrency=1',
      '--network-concurrency=1',
    ],
    root,
  );
});
console.log('Consumer dependency metadata cached; no SDK installed or published.');

import { createConsumerManifest } from './consumer-manifest.mjs';
import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { PACKAGE_ROOT, writeJson, runPackageManager } from './package-tools.mjs';

export function prepareConsumer(root, candidate) {
  writeJson(resolve(root, 'package.json'), createConsumerManifest(candidate.archive));
  installConsumer(root);
  copyConsumerSources(root);
  writeJson(resolve(root, 'tsconfig.json'), {
    compilerOptions: {
      strict: true,
      noEmit: true,
      module: 'NodeNext',
      target: 'ES2023',
      lib: ['ES2023'],
      types: ['node'],
      skipLibCheck: false,
      allowImportingTsExtensions: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      noFallthroughCasesInSwitch: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      verbatimModuleSyntax: true,
      erasableSyntaxOnly: true,
    },
    include: ['types.ts', 'examples/**/*.ts'],
  });
}

function installConsumer(root) {
  const store = resolve(runPackageManager(['store', 'path']).trim(), '..');
  runPackageManager(
    [
      'install',
      '--offline',
      '--store-dir=' + store,
      '--ignore-scripts',
      '--child-concurrency=1',
      '--network-concurrency=1',
    ],
    root,
  );
}

function copyConsumerSources(root) {
  for (const file of ['types.ts', 'smoke.mjs'])
    cpSync(resolve(PACKAGE_ROOT, 'tests/integration/consumer', file), resolve(root, file));
  cpSync(
    resolve(root, 'node_modules/@karoly-pfaff/video-export/examples'),
    resolve(root, 'examples'),
    { recursive: true },
  );
}

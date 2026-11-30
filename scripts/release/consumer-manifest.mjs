import { resolve } from 'node:path';
import { PACKAGE_ROOT, readJson } from './package-tools.mjs';

export function createConsumerManifest(archive) {
  const library = readJson(resolve(PACKAGE_ROOT, 'package.json'));

  return {
    name: 'video-export-clean-consumer',
    type: 'module',
    private: true,
    dependencies: {
      ...(archive === undefined ? {} : { [library.name]: 'file:' + archive }),
      pngjs: library.dependencies.pngjs,
    },
    devDependencies: Object.fromEntries(
      ['typescript', '@types/node', '@types/pngjs'].map((name) => [
        name,
        library.devDependencies[name],
      ]),
    ),
  };
}

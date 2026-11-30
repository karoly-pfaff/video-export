import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PACKAGE_ROOT, readJson, writeJson, digest, runPackageManager } from './package-tools.mjs';
import { assertPackageIdentity, assertPackageContents } from './package-contract.mjs';

const manifest = readJson(resolve(PACKAGE_ROOT, 'package.json'));

assertPackageIdentity(manifest);
mkdirSync(resolve(PACKAGE_ROOT, 'artifacts'), { recursive: true });

const output = runPackageManager(['pack', '--json', '--out', 'artifacts/video-export.tgz']);

const result = JSON.parse(output),
  packed = Array.isArray(result) ? result[0] : result;

assertPackageContents(packed.files);

const archive = resolve(PACKAGE_ROOT, 'artifacts/video-export.tgz');

writeJson(resolve(PACKAGE_ROOT, 'artifacts/package-report.json'), {
  name: manifest.name,
  version: manifest.version,
  archive,
  sourceCommit: process.env.GITHUB_SHA ?? null,
  sha256: digest(readFileSync(archive)),
  files: packed.files,
});
console.log('Packed local candidate: ' + manifest.name + '@' + manifest.version);

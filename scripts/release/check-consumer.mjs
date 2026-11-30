import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { withConsumerWorkspace } from './consumer-workspace.mjs';
import { prepareConsumer } from './prepare-consumer.mjs';
import { PACKAGE_ROOT, readJson, writeJson, digest } from './package-tools.mjs';

const candidate = readJson(resolve(PACKAGE_ROOT, 'artifacts/package-report.json'));

if (digest(readFileSync(candidate.archive)) !== candidate.sha256)
  throw Error('Candidate archive digest mismatch');

await withConsumerWorkspace((root) => {
  prepareConsumer(root, candidate);
  verifyConsumer(root);
});
writeJson(resolve(PACKAGE_ROOT, 'artifacts/consumer-report.json'), {
  candidateSha256: candidate.sha256,
  nodeImport: true,
  declarations: true,
  installedExamples: true,
  nativeEncoding: false,
  cleanupComplete: true,
});

function verifyConsumer(root) {
  execFileSync(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '--noEmit'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 45000,
    windowsHide: true,
  });
  execFileSync(process.execPath, ['smoke.mjs'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  });
}

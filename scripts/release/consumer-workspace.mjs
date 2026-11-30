import { mkdtempSync, writeFileSync, rmSync, existsSync, realpathSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { PACKAGE_ROOT, writeJson } from './package-tools.mjs';

/** Own the complete consumer lifetime, including failed installation/type/runtime checks. */
export async function withConsumerWorkspace(operation) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'video-export-consumer-'));
  const identity = lstatSync(root);
  try {
    writeJson(join(root, '.video-export-consumer.json'), { owner: PACKAGE_ROOT });
    writeFileSync(join(root, '.npmrc'), '@karoly-pfaff:registry=https://npm.pkg.github.com\n');
    return await operation(root);
  } finally {
    disposeConsumerWorkspace(root, identity);
  }
}

function disposeConsumerWorkspace(root, identity) {
  if (!existsSync(root)) return;
  validateConsumerLocation(root);
  const current = lstatSync(root);
  if (current.dev !== identity.dev || current.ino !== identity.ino)
    throw Error('Consumer directory identity changed; refusing cleanup');
  rmSync(root, { recursive: true, force: true });
}

function validateConsumerLocation(root) {
  if (
    dirname(root) !== realpathSync(tmpdir()) ||
    !basename(root).startsWith('video-export-consumer-')
  )
    throw Error('Consumer cleanup escaped its owned temporary directory');
  if (lstatSync(root).isSymbolicLink() || realpathSync(root) !== root)
    throw Error('Consumer cleanup refuses redirected directories');
}

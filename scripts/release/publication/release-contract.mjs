import assert from 'node:assert/strict';
import { assertPackageIdentity } from '../package-contract.mjs';

const REPOSITORY = 'karoly-pfaff/video-export';
export const REGISTRY = 'https://npm.pkg.github.com';

export function assertReleaseIdentity(manifest) {
  assertPackageIdentity(manifest);
  assert.equal(manifest.publishConfig?.registry, REGISTRY, 'Unexpected release registry');
  assert.equal(manifest.repository?.url, 'git+https://github.com/' + REPOSITORY + '.git');
  assert.notEqual(manifest.private, true, 'Release package cannot be private');
  assert.deepEqual(manifest.exports, {
    '.': { types: './build/index.d.ts', import: './build/index.js' },
    './package.json': './package.json',
  });
}

export function assertReleaseVersion(manifest, version) {
  assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u);
  assert.equal(version, manifest.version, 'Requested version differs from package.json');
}

export function assertPublishContext(manifest, context) {
  assertReleaseIdentity(manifest);
  assertReleaseVersion(manifest, context.RELEASE_VERSION);
  assert.deepEqual(
    [context.GITHUB_ACTIONS, context.GITHUB_EVENT_NAME, context.PUBLISH_REQUESTED],
    ['true', 'workflow_dispatch', 'true'],
    'Explicit GitHub Actions publish dispatch required',
  );
  assert.equal(context.GITHUB_REPOSITORY, REPOSITORY, 'Unexpected owning repository');
  assert.equal(
    context.GITHUB_REF,
    'refs/tags/v' + manifest.version,
    'Matching version tag required',
  );
  assert.match(context.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/u, 'Workflow commit identity required');
}

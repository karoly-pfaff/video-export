import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson, PACKAGE_ROOT } from '../package-tools.mjs';
import { resolve } from 'node:path';
import {
  assertReleaseIdentity,
  assertReleaseVersion,
  assertPublishContext,
} from './release-contract.mjs';

const MANIFEST = readJson(resolve(PACKAGE_ROOT, 'package.json'));

const CONTEXT = {
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_ACTIONS: 'true',
  PUBLISH_REQUESTED: 'true',
  RELEASE_VERSION: '0.1.0',
  GITHUB_REPOSITORY: 'karoly-pfaff/video-export',
  GITHUB_REF: 'refs/tags/v0.1.0',
  GITHUB_SHA: 'a'.repeat(40),
};

test('accepts only the scoped MIT package with its compiled public entries', () => {
  assertReleaseIdentity(MANIFEST);
  for (const override of [
    { name: 'video-export' },
    { license: 'ISC' },
    { repository: {} },
    { publishConfig: { registry: 'https://registry.npmjs.org' } },
    { private: true },
    { exports: {} },
  ])
    assert.throws(() => assertReleaseIdentity({ ...MANIFEST, ...override }));
});

test('rejects a different version or prerelease from the first stable release', () => {
  assertReleaseVersion(MANIFEST, '0.1.0');
  assert.throws(() => assertReleaseVersion(MANIFEST, '0.2.0'));
  assert.throws(() =>
    assertReleaseVersion({ ...MANIFEST, version: '0.1.0-beta.1' }, '0.1.0-beta.1'),
  );
});

test('requires an explicit owning-repository dispatch from the exact version tag', () => {
  assertPublishContext(MANIFEST, CONTEXT);
  for (const override of [
    { GITHUB_ACTIONS: undefined },
    { PUBLISH_REQUESTED: 'false' },
    { GITHUB_REPOSITORY: 'other/video-export' },
    { GITHUB_REF: 'refs/heads/main' },
    { GITHUB_REF: 'refs/tags/v0.2.0' },
    { RELEASE_VERSION: '0.2.0' },
    { GITHUB_SHA: undefined },
    { GITHUB_SHA: 'not-a-commit' },
  ])
    assert.throws(() => assertPublishContext(MANIFEST, { ...CONTEXT, ...override }));
});

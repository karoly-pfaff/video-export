import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readJson, PACKAGE_ROOT, runPackageManager } from '../package-tools.mjs';
import { assertPublishContext, REGISTRY } from './release-contract.mjs';
import { readVerifiedCandidate } from './candidate-report.mjs';

const manifest = readJson(resolve(PACKAGE_ROOT, 'package.json'));

assertPublishContext(manifest, process.env);
assert.ok(process.env.NODE_AUTH_TOKEN, 'GitHub Packages authentication is unavailable');

const candidate = readVerifiedCandidate(manifest);

assert.equal(candidate.sourceCommit, process.env.GITHUB_SHA, 'Candidate workflow commit mismatch');
console.log(
  runPackageManager([
    'publish',
    candidate.archive,
    '--ignore-scripts',
    '--no-git-checks',
    '--registry',
    REGISTRY,
    '--tag',
    'latest',
  ]),
);

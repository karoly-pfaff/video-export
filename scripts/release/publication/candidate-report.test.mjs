import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';
import { PACKAGE_ROOT, digest } from '../package-tools.mjs';
import { assertCandidateReport } from './candidate-report.mjs';

const BYTES = Buffer.from('verified archive');
const MANIFEST = { name: '@karoly-pfaff/video-export', version: '0.1.0' };

const REPORT = {
  ...MANIFEST,
  archive: resolve(PACKAGE_ROOT, 'artifacts/video-export.tgz'),
  sha256: digest(BYTES),
  sourceCommit: 'a'.repeat(40),
};

test('binds the candidate to its identity, owned path, bytes and source commit', () => {
  assertCandidateReport(REPORT, MANIFEST, BYTES);
  for (const override of [
    { name: 'other' },
    { version: '0.2.0' },
    { archive: resolve(PACKAGE_ROOT, 'other.tgz') },
    { sha256: '0'.repeat(64) },
    { sourceCommit: undefined },
  ])
    assert.throws(() => assertCandidateReport({ ...REPORT, ...override }, MANIFEST, BYTES));
  assert.throws(() => assertCandidateReport(REPORT, MANIFEST, Buffer.from('changed archive')));
});

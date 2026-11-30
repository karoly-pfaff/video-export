import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PACKAGE_ROOT, readJson, digest } from '../package-tools.mjs';

export function assertCandidateReport(report, manifest, bytes) {
  assert.equal(report.name, manifest.name, 'Candidate package name mismatch');
  assert.equal(report.version, manifest.version, 'Candidate version mismatch');
  assert.equal(report.archive, resolve(PACKAGE_ROOT, 'artifacts/video-export.tgz'));
  assert.equal(report.sha256, digest(bytes), 'Candidate archive digest mismatch');
  if (report.sourceCommit !== null)
    assert.match(report.sourceCommit ?? '', /^[a-f0-9]{40}$/u, 'Candidate commit identity missing');
}

export function readVerifiedCandidate(manifest) {
  const report = readJson(resolve(PACKAGE_ROOT, 'artifacts/package-report.json'));
  const archive = resolve(PACKAGE_ROOT, 'artifacts/video-export.tgz');

  assertCandidateReport(report, manifest, readFileSync(archive));
  const consumer = readJson(resolve(PACKAGE_ROOT, 'artifacts/consumer-report.json'));

  assert.equal(consumer.candidateSha256, report.sha256, 'Consumer checked a different archive');
  for (const field of ['nodeImport', 'declarations', 'installedExamples', 'cleanupComplete'])
    assert.equal(consumer[field], true, 'Consumer check missing: ' + field);
  return report;
}

import { resolve } from 'node:path';
import { readJson, PACKAGE_ROOT } from '../package-tools.mjs';
import {
  assertReleaseIdentity,
  assertReleaseVersion,
  assertPublishContext,
} from './release-contract.mjs';
import { readVerifiedCandidate } from './candidate-report.mjs';

const manifest = readJson(resolve(PACKAGE_ROOT, 'package.json'));

assertReleaseIdentity(manifest);
assertReleaseVersion(manifest, process.env.RELEASE_VERSION ?? manifest.version);
if (process.env.PUBLISH_REQUESTED === 'true') assertPublishContext(manifest, process.env);
readVerifiedCandidate(manifest);
console.log('Release candidate and independent consumer verified; no publication performed.');

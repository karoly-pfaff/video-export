import assert from 'node:assert/strict';
import * as sdk from '@karoly-pfaff/video-export';
import manifest from '@karoly-pfaff/video-export/package.json' with { type: 'json' };

assert.equal(manifest.version, '0.1.0');
for (const name of [
  'encodeVideo',
  'inspectEncoders',
  'createEncodingPreferences',
  'VideoExportError',
])
  assert.equal(typeof sdk[name], 'function');
assert.deepEqual(sdk.reduceFrameRate({ numerator: 48000, denominator: 2002 }), {
  numerator: 24000,
  denominator: 1001,
});
assert.equal(sdk.createEncodingPreferences().mode, 'automatic');
await assert.rejects(sdk.encodeVideo({}, new AbortController().signal), {
  code: 'invalid-request',
});

assert.throws(() => sdk.verifyAudioSamples(new Float32Array(64), new Float32Array(64).fill(NaN)), {
  code: 'verification-failed',
});
assert.throws(
  () => sdk.verifyAudioSamples(new Float32Array(64).fill(Infinity), new Float32Array(64)),
  { code: 'verification-failed' },
);
assert.equal(sdk.verifyAudioSamples(new Float32Array(64), new Float32Array(64)).length, 3);

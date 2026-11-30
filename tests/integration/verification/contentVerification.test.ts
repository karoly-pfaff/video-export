import { beforeAll, afterAll, expect, it } from 'vitest';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { encodeVideo, verifyVideoFile, ImageVerificationError } from '../../../sources/index.ts';
import type { VideoVerificationRequest } from '../../../sources/index.ts';
import { nativeFixture, assertCallerFiles } from '../fixtures/nativeFixture.test-support.ts';
import type { NativeFixture } from '../fixtures/nativeFixture.test-support.ts';
import { writeSyntheticAudio } from '../fixtures/syntheticAudio.test-support.ts';
import { rgbaFrames, frameFingerprints } from '../fixtures/syntheticFrames.test-support.ts';

let fixture: NativeFixture | undefined, request: VideoVerificationRequest | undefined;
const saved = new Map<string, string>();

function verificationRequest(): VideoVerificationRequest {
  if (!request) throw Error('Missing native verification fixture');
  return request;
}

beforeAll(async () => {
  fixture = await nativeFixture();
  const audio = join(fixture.directory, 'source.wav'),
    reference = join(fixture.directory, 'offset-reference.wav');
  await writeSyntheticAudio(audio);
  await writeSyntheticAudio(reference, { durationSeconds: 2, offsetSeconds: 0.25 });
  await writeSyntheticAudio(join(fixture.directory, 'wrong.wav'), {
    durationSeconds: 2,
    pitch: 2.31,
  });
  const result = await encodeVideo(
    {
      ...fixture.request,
      frameCount: 48,
      input: {
        kind: 'rgba-stream',
        frames: rgbaFrames(Array.from({ length: 48 }, (_, index) => index)),
      },
      audio: { path: audio, offsetSeconds: 0.25 },
    },
    new AbortController().signal,
  );
  expect(result).toMatchObject({
    frameCount: 48,
    sampleRate: 48000,
    channels: 1,
    cleanupComplete: true,
  });
  request = {
    tools: fixture.tools,
    path: fixture.request.outputPath,
    width: 64,
    height: 48,
    frameRate: { numerator: 24, denominator: 1 },
    frameCount: 48,
    fingerprints: frameFingerprints(48),
    audio: { path: reference, format: 'wav', durationSeconds: 2 },
  };
  for (const file of [audio, reference, request.path])
    saved.set(
      file,
      createHash('sha256')
        .update(await readFile(file))
        .digest('hex'),
    );
}, 15000);
afterAll(async () => {
  try {
    for (const [file, sha] of saved)
      expect(
        createHash('sha256')
          .update(await readFile(file))
          .digest('hex'),
      ).toBe(sha);
    if (fixture) await assertCallerFiles(fixture.directory);
  } finally {
    await fixture?.dispose();
  }
});
it('verifies every decoded frame, original cadence and aligned non-silent audio', async () => {
  const result = await verifyVideoFile(verificationRequest(), new AbortController().signal);
  expect(result.timing).toMatchObject({
    frameCount: 48,
    sampleRate: 48000,
    channels: 1,
    videoStartSeconds: 0,
    audioStartSeconds: 0,
  });
  expect(result.content.verifiedFrames).toBe(48);
  expect(result.content.maximumTimestampErrorSeconds).toBeLessThanOrEqual(0.000001);
  expect(result.content.maximumImageError).toBeLessThanOrEqual(0.04);
  expect(result.content.audioAnchors).toHaveLength(3);
  for (const anchor of result.content.audioAnchors) {
    expect(anchor.silent).toBe(false);
    expect(Math.abs(anchor.lagSeconds)).toBeLessThanOrEqual(1 / 24);
    expect(anchor.correlation).toBeGreaterThan(0.9);
  }
});
it('rejects incorrect image references and retains the failing frame index', async () => {
  const current = verificationRequest();
  try {
    await verifyVideoFile(
      { ...current, fingerprints: new Uint8Array(current.fingerprints.length).fill(255) },
      new AbortController().signal,
    );
    throw Error('Bad image unexpectedly accepted');
  } catch (error) {
    expect(error).toBeInstanceOf(ImageVerificationError);
    expect(error).toMatchObject({ code: 'verification-failed', frameIndex: 0 });
  }
});
it.each(['geometry', 'frame-count'] as const)('rejects incorrect %s metadata', async (kind) => {
  const current = verificationRequest(),
    changed =
      kind === 'geometry'
        ? { width: 66 }
        : { frameCount: 47, fingerprints: current.fingerprints.slice(0, 47 * 432) };
  await expect(
    verifyVideoFile({ ...current, ...changed }, new AbortController().signal),
  ).rejects.toMatchObject({ code: 'verification-failed' });
});
it('rejects unrelated source audio despite valid video frames', async () => {
  const current = verificationRequest();
  await expect(
    verifyVideoFile(
      {
        ...current,
        audio: { ...current.audio, path: join(fixture?.directory ?? '', 'wrong.wav') },
      },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: 'verification-failed' });
});

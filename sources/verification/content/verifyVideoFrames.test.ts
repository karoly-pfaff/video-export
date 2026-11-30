import { expect, it } from 'vitest';
import { createImageFingerprintVerifier, verifyFrameTimestamps } from './verifyVideoFrames.ts';
import { ImageVerificationError } from './ImageVerificationError.ts';

it('checks every decoded timestamp including fractional-song final frames', () => {
  const times = Array.from({ length: 121 }, (_, index) => (index / 30).toFixed(6));
  expect(verifyFrameTimestamps(times.join('\n'), 121)).toBeLessThan(0.000001);
  expect(() => verifyFrameTimestamps(times.slice(1).join('\n'), 121)).toThrow();
  times[45] = times[44] ?? '';
  expect(() => verifyFrameTimestamps(times.join('\n'), 121)).toThrow();
  expect(() => verifyFrameTimestamps('NaN', 1)).toThrow();
});

it('compares all image channels across arbitrary chunks and rejects missing, extra, blank and changed content', () => {
  const reference = new Uint8Array(864).fill(100);
  const verifier = createImageFingerprintVerifier(reference);
  verifier.acceptChunk(Buffer.alloc(119, 101));
  verifier.acceptChunk(Buffer.alloc(745, 101));
  expect(verifier.finish()).toMatchObject({ verifiedFrames: 2 });
  expect(() => createImageFingerprintVerifier(reference).finish()).toThrow();
  expect(() => {
    createImageFingerprintVerifier(reference).acceptChunk(Buffer.alloc(864, 0));
  }).toThrow();
  expect(() => {
    createImageFingerprintVerifier(reference).acceptChunk(Buffer.alloc(865, 100));
  }).toThrow();
  const blank = createImageFingerprintVerifier(new Uint8Array(432));
  blank.acceptChunk(Buffer.alloc(432));
  expect(() => blank.finish()).toThrow();
});

it('retains the exact failing frame and normalized error across split decoder chunks', () => {
  const verifier = createImageFingerprintVerifier(new Uint8Array(864).fill(100));
  verifier.acceptChunk(Buffer.alloc(432, 101));
  verifier.acceptChunk(Buffer.alloc(431, 120));
  expect(() => {
    verifier.acceptChunk(Buffer.from([120]));
  }).toThrow(ImageVerificationError);
  const failed = createImageFingerprintVerifier(new Uint8Array(864).fill(100));
  failed.acceptChunk(Buffer.alloc(432, 100));
  expect(() => {
    failed.acceptChunk(Buffer.alloc(432, 120));
  }).toThrow('Frame 1: normalized image error ' + String(20 / 255) + ' exceeds 0.04.');
});

it('verifies sixty-frame cadence instead of accepting thirty-frame timing', () => {
  const csv = Array.from({ length: 6 }, (_, index) => (index / 60).toFixed(6)).join('\n');
  expect(verifyFrameTimestamps(csv, 6, 60)).toBeLessThan(0.000001);
  expect(() => verifyFrameTimestamps(csv, 6, 30)).toThrow();
});

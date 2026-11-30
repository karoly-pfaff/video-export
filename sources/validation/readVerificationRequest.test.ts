import { expect, it } from 'vitest';
import { readVerificationRequest } from './readVerificationRequest.ts';
import { createVerificationRequest } from '../../tests/fixtures/createVerificationRequest.test-support.ts';

it('owns reference pixels and reduces cadence without modifying the caller', () => {
  const source = createVerificationRequest({ frameRate: { numerator: 60, denominator: 2 } }),
    parsed = readVerificationRequest(source);
  expect(parsed.frameRate).toEqual({ numerator: 30, denominator: 1 });
  source.fingerprints.fill(0);
  expect(parsed.fingerprints[0]).toBe(100);
});

it.each([
  { path: 'relative.mp4' },
  { frameCount: 108001 },
  { width: 16384, height: 16384 },
  { fingerprints: new Uint8Array(0) },
  { audio: { path: '/audio.wav', durationSeconds: 1801 } },
])('rejects invalid or unbounded verification requests %j', (change) => {
  expect(() => readVerificationRequest({ ...createVerificationRequest(), ...change })).toThrow(
    'invalid-request',
  );
});

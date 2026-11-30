import { expect, it } from 'vitest';
import { verifyAudioSamples } from './verifyAudioSamples.ts';

const SOURCE = Float32Array.from(
  { length: 32000 },
  (_, index) => 0.2 * Math.sin(index * index * 0.00013),
);

it('recognizes aligned soundtrack and rejects dropped, silenced, replaced and shifted audio', () => {
  expect(verifyAudioSamples(SOURCE, SOURCE).every((anchor) => anchor.correlation > 0.99)).toBe(
    true,
  );
  expect(() => verifyAudioSamples(SOURCE, new Float32Array(100))).toThrow();
  expect(verifyAudioSamples(SOURCE.subarray(0, 4000), SOURCE.subarray(0, 4000))).toHaveLength(3);
  expect(() => verifyAudioSamples(SOURCE, new Float32Array(32000))).toThrow();
  const shifted = new Float32Array(32000);
  shifted.set(SOURCE.subarray(0, 30400), 1600);
  expect(() => verifyAudioSamples(SOURCE, shifted)).toThrow();
  const replaced = Float32Array.from(SOURCE, (_, index) => 0.2 * Math.sin(index * 0.5));
  expect(() => verifyAudioSamples(SOURCE, replaced)).toThrow();
});

it('reports silent source anchors explicitly and rejects audible replacement', () => {
  const silence = new Float32Array(32000);
  expect(verifyAudioSamples(silence, silence).every((anchor) => anchor.silent)).toBe(true);
  expect(() => verifyAudioSamples(silence, SOURCE)).toThrow();
});

it('rejects nearly missing decoded output audio', () => {
  expect(() => verifyAudioSamples(new Float32Array(64).fill(0.2), new Float32Array(1))).toThrow(
    'verification-failed',
  );
});

it.each([NaN, Infinity, -Infinity])(
  'rejects non-finite source and output samples (%s)',
  (sample) => {
    const silence = new Float32Array(8000),
      invalid = new Float32Array(8000);
    // Deliberately outside the correlation stride and window margins: validate every input sample.
    invalid[1] = sample;
    expect(() => verifyAudioSamples(silence, invalid)).toThrow('verification-failed');
    expect(() => verifyAudioSamples(invalid, silence)).toThrow('verification-failed');
  },
);

import { expect, it } from 'vitest';
import { createPcmCollector } from './decodeVerificationAudio.ts';

it('collects bounded little-endian PCM across partial chunks and rejects malformed output', () => {
  const collector = createPcmCollector(1);
  const bytes = Buffer.alloc(8);
  bytes.writeFloatLE(0.25, 0);
  bytes.writeFloatLE(-0.5, 4);
  collector.acceptChunk(bytes.subarray(0, 3));
  collector.acceptChunk(bytes.subarray(3));
  expect([...collector.finish()]).toEqual([0.25, -0.5]);
  expect(() => {
    createPcmCollector(1).acceptChunk(Buffer.alloc(50000));
  }).toThrow();
  expect(() => createPcmCollector(1).finish()).toThrow();
  const partial = createPcmCollector(1);
  partial.acceptChunk(Buffer.alloc(3));
  expect(() => partial.finish()).toThrow();
});

it('rejects unbounded durations and nonfinite decoded samples', () => {
  for (const duration of [0, NaN, 1801])
    expect(() => createPcmCollector(duration)).toThrow('verification-failed');
  const collector = createPcmCollector(1),
    bytes = Buffer.alloc(4);
  bytes.writeFloatLE(NaN);
  collector.acceptChunk(bytes);
  expect(() => collector.finish()).toThrow('verification-failed');
});

import { expect, it } from 'vitest';
import { createEncodingPreferences, encodingPreferencesSchema } from './encodingPreferences.ts';

it('keeps compression preferences independent from render detail and output geometry', () => {
  expect(createEncodingPreferences()).toEqual({
    version: 'h264-aac-v1',
    quality: 'high',
    speed: 'balanced',
    mode: 'automatic',
  });
  expect(
    createEncodingPreferences({ quality: 'maximum', speed: 'thorough', mode: 'software' }),
  ).toMatchObject({ quality: 'maximum', speed: 'thorough', mode: 'software' });
  expect(createEncodingPreferences({ quality: 'compact', mode: 'intel-qsv' })).toMatchObject({
    quality: 'compact',
    mode: 'intel-qsv',
  });
});

it.each([
  { version: 'h264-aac-v2' },
  { quality: 'lossless' },
  { speed: 'veryfast' },
  { mode: 'cuda' },
  { width: 3840 },
  { fps: 60 },
  { particleCount: 1000 },
])('rejects unknown or unrelated encoding preferences: %j', (invalid) => {
  expect(
    encodingPreferencesSchema.safeParse({ ...createEncodingPreferences(), ...invalid }).success,
  ).toBe(false);
});

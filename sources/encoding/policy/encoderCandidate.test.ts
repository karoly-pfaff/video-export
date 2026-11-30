import { expect, it } from 'vitest';
import { createEncoderCandidate, minimumEncoderSsim } from './encoderCandidate.ts';
import { createEncodingPreferences } from '../../contracts/encodingPreferences.ts';

it.each(
  (
    [
      ['compact', 23, 24, 0.95],
      ['high', 18, 18, 0.98],
      ['maximum', 16, 14, 0.99],
    ] as const
  ).map(([quality, software, hardware, minimum]) => ({ quality, software, hardware, minimum })),
)(
  'retains current %s quantization and probe thresholds',
  ({ quality, software, hardware, minimum }) => {
    const settings = createEncodingPreferences({ quality, speed: 'thorough' });
    expect(createEncoderCandidate(settings, false, 1)).toMatchObject({
      quantizer: software,
      preset: 'slow',
      encoder: 'libx264',
      audioBitrateKbps: 320,
      threads: 1,
    });
    expect(createEncoderCandidate(settings, true, 1)).toMatchObject({
      quantizer: hardware,
      preset: 'slow',
      encoder: 'h264_qsv',
      asyncDepth: 4,
    });
    expect(minimumEncoderSsim(settings)).toBeCloseTo(minimum);
    expect(createEncoderCandidate({ ...settings, speed: 'balanced' }, false, 2).preset).toBe(
      'medium',
    );
  },
);
it('preserves the explicit legacy encoding identity instead of migrating recorded settings', () => {
  expect(createEncoderCandidate('legacy-libx264-v1', true, 8)).toMatchObject({
    id: 'legacy-libx264-v1',
    encoder: 'libx264',
    preset: 'fast',
    threads: 2,
    quantizer: 18,
    audioBitrateKbps: 192,
    legacy: true,
  });
  expect(minimumEncoderSsim('legacy-libx264-v1')).toBeCloseTo(0.98);
});

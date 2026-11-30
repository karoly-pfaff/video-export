import { expect, it } from 'vitest';
import { createEncoderCandidate } from './encoderCandidate.ts';
import { encoderVideoArguments } from './encoderVideoArguments.ts';
import { createEncodingPreferences } from '../../contracts/encodingPreferences.ts';

it('retains CRF/thread and QSV CQP/target-usage flags without enabling other hardware backends', () => {
  const preferences = createEncodingPreferences();
  const software = encoderVideoArguments(createEncoderCandidate(preferences, false, 1));
  expect(software).toContain('-crf');
  expect(software).toContain('yuv420p');
  expect(software).toContain('-threads:v');
  const hardware = encoderVideoArguments(createEncoderCandidate(preferences, true, 1));
  expect(hardware).toContain('nv12');
  expect(hardware).toContain('-q:v');
  expect(hardware).toContain('-async_depth');
  expect(encoderVideoArguments(createEncoderCandidate('legacy-libx264-v1', false, 2))).toContain(
    '20M',
  );
});

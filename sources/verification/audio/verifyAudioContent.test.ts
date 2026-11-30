import { expect, it, vi } from 'vitest';
import { verifyAudioContent } from './verifyAudioContent.ts';
import { verifyAudioSamples } from './verifyAudioSamples.ts';
import { decodeVerificationAudio } from './decodeVerificationAudio.ts';
import { readVerificationRequest } from '../../validation/readVerificationRequest.ts';
import { createVerificationRequest } from '../../../tests/fixtures/createVerificationRequest.test-support.ts';

vi.mock('./verifyAudioSamples.ts', () => ({ verifyAudioSamples: vi.fn() }));
vi.mock('./decodeVerificationAudio.ts', () => ({ decodeVerificationAudio: vi.fn() }));

it('rejects audio lag larger than one frame at the requested cadence', async () => {
  vi.mocked(decodeVerificationAudio).mockResolvedValue(new Float32Array(64));
  vi.mocked(verifyAudioSamples).mockReturnValue([
    { sourceStartSeconds: 0, lagSeconds: 0.02, correlation: 1, silent: false },
  ]);
  const request = readVerificationRequest(
    createVerificationRequest({ frameRate: { numerator: 60, denominator: 1 } }),
  );
  await expect(verifyAudioContent(request, new AbortController().signal)).rejects.toThrow(
    'verification-failed',
  );
});

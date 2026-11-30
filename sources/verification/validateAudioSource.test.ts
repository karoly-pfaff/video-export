import { beforeEach, expect, it, vi } from 'vitest';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateAudioSource } from './validateAudioSource.ts';
import { readAudioMetadata } from '../tools/runToolCommand.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';

vi.mock('node:fs/promises', () => ({ stat: vi.fn() }));
vi.mock('../tools/runToolCommand.ts', () => ({ readAudioMetadata: vi.fn() }));

function audioRequest() {
  return readEncodeRequest(
    createVideoRequest({
      frameCount: 300,
      audio: { path: resolve('audio.wav'), offsetSeconds: 2 },
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(stat).mockResolvedValue({ isFile: () => true } as Awaited<ReturnType<typeof stat>>);
  vi.mocked(readAudioMetadata).mockResolvedValue({
    streams: [{ codec_type: 'audio', duration: '12' }],
    format: { duration: '12' },
  });
});
it('skips absent audio and accepts a sufficiently long local audio track', async () => {
  const signal = new AbortController().signal;
  await validateAudioSource(readEncodeRequest(createVideoRequest()), signal);
  expect(vi.mocked(stat)).not.toHaveBeenCalled();
  await validateAudioSource(audioRequest(), signal);
  expect(vi.mocked(readAudioMetadata)).toHaveBeenCalledOnce();
  vi.mocked(readAudioMetadata).mockResolvedValue({
    streams: [{ codec_type: 'video' }, { codec_type: 'audio' }],
    format: { duration: 12 },
  });
  await validateAudioSource(audioRequest(), signal);
});
it.each([
  { streams: [], format: { duration: 12 } },
  { streams: [{ codec_type: 'audio' }], format: {} },
  { streams: [{ codec_type: 'audio', duration: 2 }], format: { duration: 12 } },
  { streams: [{ codec_type: 'audio', duration: 'invalid' }], format: {} },
])('rejects missing, invalid or insufficient audio: %j', async (probe) => {
  vi.mocked(readAudioMetadata).mockResolvedValue(probe);
  await expect(validateAudioSource(audioRequest(), new AbortController().signal)).rejects.toThrow(
    'invalid-request',
  );
});
it('rejects non-file sources', async () => {
  vi.mocked(stat).mockResolvedValue({ isFile: () => false } as Awaited<ReturnType<typeof stat>>);
  await expect(validateAudioSource(audioRequest(), new AbortController().signal)).rejects.toThrow(
    'invalid-request',
  );
});

import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { videoArguments } from './videoArguments.ts';
import { createEncoderCandidate } from '../policy/encoderCandidate.ts';
import { readEncodeRequest } from '../../validation/readEncodeRequest.ts';
import { createVideoRequest } from '../../../tests/fixtures/createVideoRequest.test-support.ts';

it('maps exact raw frame cadence/count and silent output through separate FFmpeg tokens', () => {
  const request = readEncodeRequest(
    createVideoRequest({ frameRate: { numerator: 24000, denominator: 1001 } }),
  );
  const argv = videoArguments(
    request,
    createEncoderCandidate(request.encoding, false, 1),
    resolve('output with spaces.mp4'),
  );
  expect(argv[argv.indexOf('-framerate') + 1]).toBe('24000/1001');
  expect(argv[argv.indexOf('-frames:v') + 1]).toBe('1');
  expect(argv).toContain('-an');
  expect(argv.at(-1)).toBe(resolve('output with spaces.mp4'));
  expect(argv).toContain('pipe:0');
  expect(argv).toContain('pipe:1');
});
it('places optional soundtrack offset at source input and preserves current and legacy AAC settings', () => {
  const request = readEncodeRequest(
    createVideoRequest({ audio: { path: resolve('audio.wav'), offsetSeconds: 0.5 } }),
  );
  const current = videoArguments(
    request,
    createEncoderCandidate(request.encoding, false, 1),
    resolve('movie.mp4'),
  );
  expect(current[current.indexOf('-ss') + 1]).toBe('0.5');
  expect(current).toContain('320k');
  expect(current).toContain('1:a:0');
  expect(current[current.indexOf('-af') + 1]).toContain('asetpts=PTS-STARTPTS');
  expect(
    videoArguments(
      request,
      createEncoderCandidate('legacy-libx264-v1', false, 1),
      resolve('legacy.mp4'),
    ),
  ).toContain('192k');
});

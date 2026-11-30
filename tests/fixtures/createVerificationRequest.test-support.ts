import { resolve } from 'node:path';
import type { VideoVerificationRequest } from '../../sources/contracts/verificationTypes.ts';
import { createVideoRequest } from './createVideoRequest.test-support.ts';
import { createProbe } from './createProbe.test-support.ts';
import { readEncodeRequest } from '../../sources/validation/readEncodeRequest.ts';

export function createVerificationRequest(
  overrides: Partial<VideoVerificationRequest> = {},
): VideoVerificationRequest {
  const base = createVideoRequest();
  return {
    tools: base.tools,
    path: base.outputPath,
    width: 2,
    height: 2,
    frameRate: base.frameRate,
    frameCount: 30,
    fingerprints: new Uint8Array(30 * 432).fill(100),
    audio: { path: resolve('.local/source.wav'), durationSeconds: 1 },
    ...overrides,
  };
}

export function createCompactProbe(request = createVerificationRequest()): string {
  const probe = createProbe(
    readEncodeRequest(
      createVideoRequest({
        width: request.width,
        height: request.height,
        frameRate: request.frameRate,
        frameCount: request.frameCount,
        audio: { path: request.audio.path },
      }),
    ),
  );
  const frames = Array.from(
    { length: request.frameCount },
    (_, index) =>
      'frame|media_type=video|best_effort_timestamp_time=' +
      ((index * request.frameRate.denominator) / request.frameRate.numerator).toFixed(6),
  );
  return (
    [
      ...frames,
      'frame|media_type=audio|best_effort_timestamp_time=0',
      ...probe.streams.map(
        (stream) =>
          'stream|' +
          Object.entries(stream)
            .map(([key, value]) => key + '=' + String(value))
            .join('|'),
      ),
      'format|duration=' + probe.format.duration,
    ].join('\n') + '\n'
  );
}

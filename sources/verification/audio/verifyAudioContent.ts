import type { VideoAudioAnchor } from '../../contracts/verificationTypes.ts';
import type { ValidatedVerificationRequest } from '../../validation/readVerificationRequest.ts';
import { VideoExportError } from '../../VideoExportError.ts';
import { decodeVerificationAudio } from './decodeVerificationAudio.ts';
import { verifyAudioSamples } from './verifyAudioSamples.ts';

export async function verifyAudioContent(
  request: ValidatedVerificationRequest,
  signal: AbortSignal,
): Promise<readonly VideoAudioAnchor[]> {
  const options = { duration: request.audio.durationSeconds, tools: request.tools };
  const source = await decodeVerificationAudio(
    {
      ...options,
      path: request.audio.path,
      ...(request.audio.format ? { format: request.audio.format } : {}),
    },
    signal,
  );
  const output = await decodeVerificationAudio({ ...options, path: request.path }, signal);
  const anchors = verifyAudioSamples(source, output);
  if (
    anchors.some(
      (anchor) =>
        Math.abs(anchor.lagSeconds) > request.frameRate.denominator / request.frameRate.numerator,
    )
  )
    throw new VideoExportError('verification-failed');
  return Object.freeze(anchors.map((anchor) => Object.freeze(anchor)));
}

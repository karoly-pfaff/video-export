import type { VerificationMetadata } from './createVerificationMetadataCollector.ts';
import type { ValidatedVerificationRequest } from '../../validation/readVerificationRequest.ts';
import type { VerifiedTiming } from '../verifyOutputProbe.ts';
import { VideoExportError } from '../../VideoExportError.ts';
import { verifyOutputProbe } from '../verifyOutputProbe.ts';

export function verifyDecodedTiming(
  metadata: VerificationMetadata,
  request: ValidatedVerificationRequest,
  decodedFrameCount: number,
): VerifiedTiming {
  const streams = metadata.streams.map((stream) =>
    stream.codec_type === 'video'
      ? { ...stream, nb_read_frames: String(decodedFrameCount) }
      : stream,
  );
  const timing = verifyOutputProbe({ ...metadata, streams }, request);
  const tolerance = request.frameRate.denominator / request.frameRate.numerator + 1024 / 48000;
  if (Math.abs(Number(timing.audioDurationSeconds) - request.audio.durationSeconds) > tolerance)
    throw new VideoExportError('verification-failed');
  return timing;
}

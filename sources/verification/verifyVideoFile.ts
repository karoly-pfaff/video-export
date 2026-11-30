import type {
  VideoVerificationRequest,
  VideoFileVerification,
} from '../contracts/verificationTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';
import type { ValidatedVerificationRequest } from '../validation/readVerificationRequest.ts';
import { readVerificationRequest } from '../validation/readVerificationRequest.ts';
import { readVerificationMetadata } from './probe/readVerificationMetadata.ts';
import { verifyDecodedTiming } from './probe/verifyDecodedTiming.ts';
import { verifyVideoContent } from './content/verifyVideoContent.ts';
import { verifyAudioContent } from './audio/verifyAudioContent.ts';

export async function verifyVideoFile(
  input: VideoVerificationRequest,
  signal: AbortSignal,
): Promise<VideoFileVerification> {
  try {
    signal.throwIfAborted();
    return await verifyValidatedVideoFile(readVerificationRequest(input), signal);
  } catch (cause) {
    if (signal.aborted) throw new VideoExportError('cancelled', { cause: signal.reason });
    if (cause instanceof VideoExportError) throw cause;
    throw new VideoExportError('verification-failed', { cause });
  }
}

async function verifyValidatedVideoFile(
  request: ValidatedVerificationRequest,
  signal: AbortSignal,
): Promise<VideoFileVerification> {
  const metadata = await readVerificationMetadata(request, signal);
  const frames = await verifyVideoContent(request, signal);
  const timing = verifyDecodedTiming(metadata, request, frames.verifiedFrames);
  const audioAnchors = await verifyAudioContent(request, signal);
  return Object.freeze({
    timing,
    content: Object.freeze({
      ...frames,
      audioSampleRate: 8000,
      audioAnchors,
    }),
  });
}

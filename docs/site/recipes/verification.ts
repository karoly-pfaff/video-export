import {
  verifyVideoFile,
  createImageFingerprintVerifier,
  decodeVerificationAudio,
  verifyAudioSamples,
} from '@karoly-pfaff/video-export';
import type {
  VideoVerificationRequest,
  VideoFileVerification,
  MediaTools,
  VideoAudioAnchor,
} from '@karoly-pfaff/video-export';

/** Host publication is allowed only after this resolves. Verification does not modify the file. */
export async function verifyExistingFile(
  request: VideoVerificationRequest,
  signal: AbortSignal,
): Promise<VideoFileVerification> {
  return await verifyVideoFile(request, signal);
}

/** The host has already decoded RGB24 16x9 samples, in original frame order. */
export function verifyDecodedImages(
  reference: Uint8Array,
  decodedChunks: readonly Buffer[],
): { readonly verifiedFrames: number; readonly maximumImageError: number } {
  const verifier = createImageFingerprintVerifier(reference);
  for (const chunk of decodedChunks) verifier.acceptChunk(chunk);
  return verifier.finish();
}

export async function compareSoundtrack(
  input: {
    readonly sourcePath: string;
    readonly outputPath: string;
    readonly durationSeconds: number;
    readonly tools: MediaTools;
  },
  signal: AbortSignal,
): Promise<readonly VideoAudioAnchor[]> {
  const options = { tools: input.tools, duration: input.durationSeconds };
  const source = await decodeVerificationAudio({ ...options, path: input.sourcePath }, signal);
  const output = await decodeVerificationAudio({ ...options, path: input.outputPath }, signal);
  return verifyAudioSamples(source, output);
}

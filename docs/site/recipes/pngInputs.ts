import { encodeVideo } from '@karoly-pfaff/video-export';
import type { EncodeVideoRequest, VideoFrame, VideoExportResult } from '@karoly-pfaff/video-export';

/** Files must be absolute, ordered explicitly and match request.frameCount and geometry. */
export async function exportPngFiles(
  request: EncodeVideoRequest,
  files: readonly string[],
  signal: AbortSignal,
): Promise<VideoExportResult> {
  return await encodeVideo({ ...request, input: { kind: 'png-sequence', files } }, signal);
}

/** Yield validated PNG packets indexed 0..frameCount-1; honor cancellation in the producer. */
export async function exportPngStream(
  request: EncodeVideoRequest,
  frames: AsyncIterable<VideoFrame>,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  return await encodeVideo({ ...request, input: { kind: 'png-stream', frames } }, signal);
}

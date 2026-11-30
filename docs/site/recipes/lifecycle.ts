import { encodeVideo, VideoExportError } from '@karoly-pfaff/video-export';
import type {
  EncodeVideoRequest,
  VideoExportResult,
  VideoProgress,
} from '@karoly-pfaff/video-export';

/** The host owns the controller and updates UI synchronously from progress notifications. */
export async function exportWithProgress(
  request: EncodeVideoRequest,
  controls: {
    readonly signal: AbortSignal;
    readonly onProgress: (progress: VideoProgress) => void;
  },
): Promise<VideoExportResult | undefined> {
  try {
    return await encodeVideo({ ...request, onProgress: controls.onProgress }, controls.signal);
  } catch (error) {
    if (error instanceof VideoExportError && error.code === 'cancelled') return undefined;
    throw error;
  }
}

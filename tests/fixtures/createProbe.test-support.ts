import type { z } from 'zod';
import type {
  videoStreamSchema,
  audioStreamSchema,
  outputProbeSchema,
} from '../../sources/verification/probeSchemas.ts';
import type { ValidatedRequest } from '../../sources/validation/readEncodeRequest.ts';
import { formatFrameRate, frameDurationSeconds } from '../../sources/contracts/frameRate.ts';

export function createVideoStream(request: ValidatedRequest): z.input<typeof videoStreamSchema> {
  return {
    codec_type: 'video' as const,
    codec_name: 'h264' as const,
    pix_fmt: 'yuv420p' as const,
    width: request.width,
    height: request.height,
    r_frame_rate: formatFrameRate(request.frameRate),
    avg_frame_rate: formatFrameRate(request.frameRate),
    nb_read_frames: String(request.frameCount),
    duration: String(frameDurationSeconds(request)),
    start_time: '0',
  };
}

export function createAudioStream(request: ValidatedRequest): z.input<typeof audioStreamSchema> {
  return {
    codec_type: 'audio' as const,
    codec_name: 'aac' as const,
    sample_rate: '48000' as const,
    channels: 2,
    duration: String(frameDurationSeconds(request)),
    start_time: '0',
  };
}

export function createProbe(request: ValidatedRequest): z.input<typeof outputProbeSchema> {
  return {
    streams: [createVideoStream(request), ...(request.audio ? [createAudioStream(request)] : [])],
    format: { duration: String(frameDurationSeconds(request)) },
  };
}

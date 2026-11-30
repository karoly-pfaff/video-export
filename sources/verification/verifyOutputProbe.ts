import type { z } from 'zod';
import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import type { FrameRate } from '../contracts/videoTypes.ts';
import type { videoStreamSchema, audioStreamSchema } from './probeSchemas.ts';
import { outputProbeSchema } from './probeSchemas.ts';
import { frameDurationSeconds, reduceFrameRate, formatFrameRate } from '../contracts/frameRate.ts';
import { VideoExportError } from '../VideoExportError.ts';

type ExpectedVideoOutput = Pick<
  ValidatedRequest,
  'width' | 'height' | 'frameRate' | 'frameCount' | 'audio'
>;

export interface VerifiedTiming {
  readonly videoStartSeconds: number;
  readonly audioStartSeconds: number | null;
  readonly frameCount: number;
  readonly durationSeconds: number;
  readonly audioDurationSeconds: number | null;
  readonly sampleRate: 48000 | null;
  readonly channels: number | null;
}

export function verifyOutputProbe(input: unknown, request: ExpectedVideoOutput): VerifiedTiming {
  const parsed = outputProbeSchema.safeParse(input);
  if (!parsed.success) throw new VideoExportError('verification-failed', { cause: parsed.error });
  const { video, audio } = selectOutputStreams(parsed.data.streams, Boolean(request.audio));
  validateVideoStream(video, request);
  if (audio) validateAudioStream(audio, request);
  validateContainerDuration(parsed.data.format.duration, request);
  return createVerifiedTiming(video, audio);
}

function selectOutputStreams(
  streams: z.infer<typeof outputProbeSchema>['streams'],
  wantsAudio: boolean,
) {
  const video = streams.find((stream) => stream.codec_type === 'video'),
    audio = streams.find((stream) => stream.codec_type === 'audio');
  if (!video || Boolean(audio) !== wantsAudio || streams.length !== (wantsAudio ? 2 : 1))
    throw new VideoExportError('verification-failed');
  return { video, audio };
}

function createVerifiedTiming(
  video: z.infer<typeof videoStreamSchema>,
  audio: z.infer<typeof audioStreamSchema> | undefined,
): VerifiedTiming {
  return Object.freeze({
    videoStartSeconds: video.start_time,
    ...createVerifiedAudioTiming(audio),
    frameCount: video.nb_read_frames,
    durationSeconds: video.duration,
  });
}

function validateContainerDuration(duration: number, request: ExpectedVideoOutput): void {
  const tolerance = request.frameRate.denominator / request.frameRate.numerator + 1024 / 48000;
  if (Math.abs(duration - frameDurationSeconds(request)) > tolerance)
    throw new VideoExportError('verification-failed');
}

function validateVideoStream(
  video: z.infer<typeof videoStreamSchema>,
  request: ExpectedVideoOutput,
): void {
  if (
    video.width !== request.width ||
    video.height !== request.height ||
    video.nb_read_frames !== request.frameCount
  )
    throw new VideoExportError('verification-failed');
  if (
    !hasExactRate(video.r_frame_rate, request.frameRate) ||
    !hasExactRate(video.avg_frame_rate, request.frameRate)
  )
    throw new VideoExportError('verification-failed');
  validateVideoTiming(video, request);
}

function validateVideoTiming(
  video: z.infer<typeof videoStreamSchema>,
  request: ExpectedVideoOutput,
): void {
  if (
    Math.abs(video.duration - frameDurationSeconds(request)) > 0.001 ||
    Math.abs(video.start_time) > 0.001
  )
    throw new VideoExportError('verification-failed');
}

function validateAudioStream(
  audio: z.infer<typeof audioStreamSchema>,
  request: ExpectedVideoOutput,
): void {
  const tolerance = request.frameRate.denominator / request.frameRate.numerator + 1024 / 48000;
  if (
    Math.abs(audio.duration - frameDurationSeconds(request)) > tolerance ||
    Math.abs(audio.start_time) > 0.001
  )
    throw new VideoExportError('verification-failed');
}

function hasExactRate(text: string, expected: FrameRate): boolean {
  const fields = /^(\d+)\/(\d+)$/.exec(text);
  if (!fields) return false;
  try {
    return (
      formatFrameRate(
        reduceFrameRate({ numerator: Number(fields[1]), denominator: Number(fields[2]) }),
      ) === formatFrameRate(expected)
    );
  } catch {
    return false;
  }
}

function createVerifiedAudioTiming(
  audio: z.infer<typeof audioStreamSchema> | undefined,
): Pick<VerifiedTiming, 'audioStartSeconds' | 'audioDurationSeconds' | 'sampleRate' | 'channels'> {
  return audio
    ? {
        audioStartSeconds: audio.start_time,
        audioDurationSeconds: audio.duration,
        sampleRate: 48000,
        channels: audio.channels,
      }
    : { audioStartSeconds: null, audioDurationSeconds: null, sampleRate: null, channels: null };
}

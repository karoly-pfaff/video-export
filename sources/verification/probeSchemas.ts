import { z } from 'zod';

const FINITE_TEXT = z.string().transform(Number).pipe(z.number());

export const videoStreamSchema = z.object({
  codec_type: z.literal('video'),
  codec_name: z.literal('h264'),
  width: z.number().int(),
  height: z.number().int(),
  pix_fmt: z.literal('yuv420p'),
  r_frame_rate: z.string(),
  avg_frame_rate: z.string(),
  nb_read_frames: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)),
  start_time: FINITE_TEXT,
  duration: FINITE_TEXT.pipe(z.number().positive()),
});

export const audioStreamSchema = z.object({
  codec_type: z.literal('audio'),
  codec_name: z.literal('aac'),
  sample_rate: z.literal('48000'),
  channels: z.number().int().min(1).max(8),
  start_time: FINITE_TEXT,
  duration: FINITE_TEXT.pipe(z.number().positive()),
});

export const outputProbeSchema = z.object({
  streams: z
    .array(z.discriminatedUnion('codec_type', [videoStreamSchema, audioStreamSchema]))
    .min(1)
    .max(2),
  format: z.object({ duration: FINITE_TEXT.pipe(z.number().positive()) }),
});

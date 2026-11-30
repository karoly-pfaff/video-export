import { isEncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import type { EncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import { isAbsolute } from 'node:path';
import { z } from 'zod';
import type { ProgressCallback, VideoFrame } from '../contracts/videoTypes.ts';
import {
  encodingPreferencesSchema,
  createEncodingPreferences,
} from '../contracts/encodingPreferences.ts';

const localPathSchema = z
  .string()
  .min(1)
  .max(32768)
  .refine((value) => !value.includes('\0') && isAbsolute(value));

export const mediaToolsSchema = z.strictObject({
  ffmpeg: localPathSchema,
  ffprobe: localPathSchema,
});

const POSITIVE_INTEGER = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const STREAM = z.custom<AsyncIterable<VideoFrame>>(hasAsyncIterator);

const FRAME_INPUT = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('png-stream'), frames: STREAM }),
  z.strictObject({
    kind: z.literal('rgba-stream'),
    frames: STREAM,
    alphaMode: z.enum(['straight', 'opaque']).optional(),
  }),
  z.strictObject({ kind: z.literal('png-sequence'), files: z.array(localPathSchema).min(1) }),
]);

export const requestSchema = z.strictObject({
  preflightCache: z.custom<EncoderPreflightCache>(isEncoderPreflightCache).optional(),
  tools: mediaToolsSchema,
  width: z.number().int().min(2).max(16384).multipleOf(2),
  height: z.number().int().min(2).max(16384).multipleOf(2),
  frameRate: z.strictObject({ numerator: POSITIVE_INTEGER, denominator: POSITIVE_INTEGER }),
  frameCount: POSITIVE_INTEGER,
  input: FRAME_INPUT,
  audio: z
    .strictObject({ path: localPathSchema, offsetSeconds: z.number().nonnegative().default(0) })
    .optional(),
  outputPath: localPathSchema.refine((value) => value.toLowerCase().endsWith('.mp4')),
  encoding: z
    .union([encodingPreferencesSchema, z.literal('legacy-libx264-v1')])
    .default(createEncodingPreferences),
  threads: z.number().int().min(1).max(8).default(2),
  background: z
    .tuple([
      z.number().int().min(0).max(255),
      z.number().int().min(0).max(255),
      z.number().int().min(0).max(255),
    ])
    .default([0, 0, 0]),
  onProgress: z.custom<ProgressCallback>((value) => typeof value === 'function').optional(),
});

function hasAsyncIterator(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    Symbol.asyncIterator in value &&
    typeof value[Symbol.asyncIterator] === 'function'
  );
}

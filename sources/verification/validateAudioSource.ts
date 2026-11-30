import { stat } from 'node:fs/promises';
import { z } from 'zod';
import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import { readAudioMetadata } from '../tools/runToolCommand.ts';
import { frameDurationSeconds } from '../contracts/frameRate.ts';
import { VideoExportError } from '../VideoExportError.ts';

const DURATION = z.union([z.string(), z.number()]).transform(Number).pipe(z.number().positive());

const AUDIO_PROBE = z.object({
  streams: z.array(z.object({ codec_type: z.string(), duration: DURATION.optional() })),
  format: z.object({ duration: DURATION.optional() }),
});

export async function validateAudioSource(
  request: ValidatedRequest,
  signal: AbortSignal,
): Promise<void> {
  if (!request.audio) return;
  const file = await stat(request.audio.path);
  if (!file.isFile()) throw new VideoExportError('invalid-request');
  const parsed = AUDIO_PROBE.safeParse(
    await readAudioMetadata(request.tools, request.audio.path, signal),
  );
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  validateAudioDuration(parsed.data, request, request.audio.offsetSeconds);
}

function validateAudioDuration(
  probe: z.infer<typeof AUDIO_PROBE>,
  request: ValidatedRequest,
  offset: number,
): void {
  const audio = probe.streams.find((stream) => stream.codec_type === 'audio');
  const duration = audio?.duration ?? probe.format.duration;
  if (!audio || duration === undefined || !hasSufficientAudio(duration, request, offset))
    throw new VideoExportError('invalid-request');
}

function hasSufficientAudio(duration: number, request: ValidatedRequest, offset: number): boolean {
  return (
    duration - offset >=
    frameDurationSeconds(request) -
      (request.frameRate.denominator / request.frameRate.numerator + 1024 / 48000)
  );
}

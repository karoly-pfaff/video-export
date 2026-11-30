import { VideoExportError } from '../../VideoExportError.ts';
import type { MediaTools } from '../../contracts/videoTypes.ts';
import { runToolCommand } from '../../tools/runToolCommand.ts';

export async function decodeVerificationAudio(
  input: {
    readonly path: string;
    readonly format?: 'mp3' | 'wav';
    readonly duration: number;
    readonly tools: MediaTools;
  },
  signal: AbortSignal,
): Promise<Float32Array> {
  const collector = createPcmCollector(input.duration);
  await runToolCommand(
    {
      executable: input.tools.ffmpeg,
      args: audioPcmArguments(input),
      onOutput: collector.acceptChunk,
    },
    signal,
  );
  return collector.finish();
}

function audioPcmArguments(input: {
  readonly path: string;
  readonly format?: 'mp3' | 'wav';
  readonly duration: number;
}): readonly string[] {
  return [
    '-v',
    'error',
    '-nostdin',
    '-protocol_whitelist',
    'file,pipe',
    ...(input.format ? ['-f', input.format] : []),
    '-i',
    input.path,
    '-map',
    '0:a:0',
    '-vn',
    '-t',
    String(input.duration),
    '-ac',
    '1',
    '-ar',
    '8000',
    '-af',
    'highpass=f=20',
    '-f',
    'f32le',
    'pipe:1',
  ];
}

export function createPcmCollector(duration: number): {
  readonly acceptChunk: (chunk: Buffer) => void;
  readonly finish: () => Float32Array;
} {
  if (!Number.isFinite(duration) || duration <= 0 || duration > 1800)
    throw new VideoExportError('verification-failed');
  const storage = Buffer.alloc((Math.ceil(duration * 8000) + 2048) * 4);
  let offset = 0;
  return {
    acceptChunk: (chunk) => {
      if (offset + chunk.length > storage.length) throw new VideoExportError('verification-failed');
      storage.set(chunk, offset);
      offset += chunk.length;
    },
    finish: () => readSongSamples(storage.subarray(0, offset)),
  };
}

function readSongSamples(bytes: Buffer): Float32Array {
  if (bytes.length === 0 || bytes.length % 4 !== 0)
    throw new VideoExportError('verification-failed');
  const samples = new Float32Array(bytes.length / 4);
  for (let index = 0; index < samples.length; index += 1) {
    const sample = bytes.readFloatLE(index * 4);
    if (!Number.isFinite(sample)) throw new VideoExportError('verification-failed');
    samples[index] = sample;
  }
  return samples;
}

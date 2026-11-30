import { resolve, isAbsolute } from 'node:path';
import { createEncodingPreferences } from '@karoly-pfaff/video-export';
import type { EncodeVideoRequest, FrameInput } from '@karoly-pfaff/video-export';

export function readExampleRequest(input: FrameInput, outputPath: string): EncodeVideoRequest {
  const tools = { ffmpeg: readToolPath('FFMPEG_PATH'), ffprobe: readToolPath('FFPROBE_PATH') };
  const audio = process.argv[3];
  return {
    tools,
    width: 320,
    height: 180,
    frameCount: 24,
    frameRate: { numerator: 24, denominator: 1 },
    input,
    outputPath,
    encoding: createEncodingPreferences({ mode: 'software' }),
    threads: 1,
    ...(audio ? { audio: { path: resolve(audio), offsetSeconds: 0 } } : {}),
  };
}

function readToolPath(name: string): string {
  const value = process.env[name];
  if (!value || !isAbsolute(value)) throw Error(name + ' must be an absolute executable path');
  return value;
}

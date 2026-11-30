import { resolve } from 'node:path';
import { encodeVideo } from '@karoly-pfaff/video-export';
import type { FrameInput } from '@karoly-pfaff/video-export';
import { prepareExampleInput } from '../frames/prepareExampleInput.ts';
import { readExampleRequest } from './readExampleRequest.ts';

export async function runVideoExample(kind: FrameInput['kind']): Promise<void> {
  const output = process.argv[2];
  if (!output) throw Error('Supply output.mp4 and optional soundtrack path');
  const prepared = await prepareExampleInput(
    kind,
    { width: 320, height: 180, frameCount: 24 },
    resolve(output),
  );
  try {
    await encodeExample(prepared.input, resolve(output));
  } finally {
    await prepared.dispose();
  }
}

async function encodeExample(input: FrameInput, outputPath: string): Promise<void> {
  const controller = new AbortController();
  const cancel = () => {
    controller.abort();
  };
  process.once('SIGINT', cancel);
  try {
    console.log(await encodeVideo(readExampleRequest(input, outputPath), controller.signal));
  } finally {
    process.removeListener('SIGINT', cancel);
  }
}

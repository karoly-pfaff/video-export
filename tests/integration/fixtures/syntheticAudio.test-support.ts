import { writeFile } from 'node:fs/promises';

interface AudioOptions {
  readonly durationSeconds?: number;
  readonly offsetSeconds?: number;
  readonly pitch?: number;
}

export async function writeSyntheticAudio(file: string, options: AudioOptions = {}): Promise<void> {
  const length = Math.round((options.durationSeconds ?? 3) * 48000),
    pcm = Buffer.alloc(length * 2);
  for (let sample = 0; sample < length; sample++)
    pcm.writeInt16LE(audioSample(sample, options), sample * 2);
  await writeFile(file, Buffer.concat([waveHeader(pcm.length), pcm]));
}

function audioSample(sample: number, options: AudioOptions): number {
  const time = sample / 48000 + (options.offsetSeconds ?? 0),
    phase = 2 * Math.PI * (220 * time + 180 * time * time) * (options.pitch ?? 1);
  return Math.round((Math.sin(phase) * 0.4 + Math.sin(phase * 1.73) * 0.2) * 32767);
}

function waveHeader(length: number): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(length + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(48000, 24);
  header.writeUInt32LE(96000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(length, 40);
  return header;
}

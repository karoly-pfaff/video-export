import { VideoExportError } from '../../VideoExportError.ts';
import { ImageVerificationError } from './ImageVerificationError.ts';

export function verifyFrameTimestamps(csv: string, frameCount: number, fps = 30): number {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length !== frameCount) throw new VideoExportError('verification-failed');
  let maximum = 0;
  for (const [index, line] of lines.entries()) {
    const error = Math.abs(Number(line.split(',')[0]) - index / fps);
    if (!Number.isFinite(error) || error > 0.000001)
      throw new VideoExportError('verification-failed');
    maximum = Math.max(maximum, error);
  }
  return maximum;
}

export function createImageFingerprintVerifier(expected: Uint8Array): {
  readonly acceptChunk: (chunk: Buffer) => void;
  readonly finish: () => { verifiedFrames: number; maximumImageError: number };
} {
  const state = { offset: 0, error: 0, maximum: 0, brightness: 0 };
  return {
    acceptChunk: (chunk) => {
      for (const byte of chunk) acceptImageByte(state, expected, byte);
    },
    finish: () => {
      if (state.offset !== expected.length || state.offset % 432 !== 0 || state.brightness < 8)
        throw new VideoExportError('verification-failed');
      return { verifiedFrames: state.offset / 432, maximumImageError: state.maximum };
    },
  };
}

function acceptImageByte(
  ownedState: { offset: number; error: number; maximum: number; brightness: number },
  expected: Uint8Array,
  byte: number,
) {
  const state = ownedState;
  const reference = expected[state.offset];
  if (reference === undefined) throw new VideoExportError('verification-failed');
  state.error += Math.abs(byte - reference);
  state.brightness = Math.max(state.brightness, byte);
  state.offset += 1;
  if (state.offset % 432 === 0) finishImageFrame(state);
}

function finishImageFrame(state: { offset: number; error: number; maximum: number }) {
  const owned = state;
  const error = owned.error / (432 * 255);
  if (error > 0.04) throw new ImageVerificationError(state.offset / 432 - 1, error);
  owned.maximum = Math.max(owned.maximum, error);
  owned.error = 0;
}

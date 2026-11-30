import { createBoundedLineCollector } from '../lines/createBoundedLineCollector.ts';
import { VideoExportError } from '../../VideoExportError.ts';
import { verifyFrameTimestamps } from './verifyVideoFrames.ts';

interface TimestampState {
  timeBase: readonly [number, number] | undefined;
  readonly timestamps: string[];
}

export function createDecodedTimestampCollector(
  frameCount: number,
  fps: number,
): {
  readonly acceptChunk: (chunk: Buffer) => void;
  readonly finish: () => number;
} {
  const state: TimestampState = { timeBase: undefined, timestamps: [] };
  const lines = createBoundedLineCollector((line) => {
    acceptDiagnosticLine(state, line, frameCount);
  });
  return {
    acceptChunk: lines.acceptChunk,
    finish: () => {
      lines.finish();
      return verifyFrameTimestamps(state.timestamps.join('\n'), frameCount, fps);
    },
  };
}

function acceptDiagnosticLine(state: TimestampState, line: string, maximum: number): void {
  const diagnostic = /^\[showinfo@verification @ [^\]]+\] (.*)$/.exec(line.trimEnd())?.[1];
  if (diagnostic === undefined) return;
  if (diagnostic.startsWith('config in time_base:')) {
    acceptTimeBase(state, diagnostic);
    return;
  }
  if (diagnostic.startsWith('n:')) acceptTimestamp(state, diagnostic, maximum);
}

function acceptTimeBase(target: TimestampState, diagnostic: string): void {
  const state = target,
    match = /^config in time_base:\s*(\d+)\/(\d+),/.exec(diagnostic);
  if (!match || state.timeBase) throw new VideoExportError('verification-failed');
  const numerator = Number(match[1]),
    denominator = Number(match[2]);
  if (!isPositiveSafeInteger(numerator) || !isPositiveSafeInteger(denominator))
    throw new VideoExportError('verification-failed');
  state.timeBase = [numerator, denominator];
}

function isPositiveSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function acceptTimestamp(state: TimestampState, diagnostic: string, maximum: number): void {
  const match = /^n:\s*(\d+)\s+pts:\s*(-?\d+)(?:\s|$)/.exec(diagnostic);
  if (!match || !state.timeBase) throw new VideoExportError('verification-failed');
  const index = Number(match[1]),
    pts = Number(match[2]);
  if (!Number.isSafeInteger(pts) || index !== state.timestamps.length || index >= maximum)
    throw new VideoExportError('verification-failed');
  // Match FFprobe's six-decimal best-effort timestamp representation, using exact integer PTS/time base.
  state.timestamps.push(((pts * state.timeBase[0]) / state.timeBase[1]).toFixed(6));
}

import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { readEncoderProbeRequest } from './encoderProbeRequest.ts';

function request() {
  return {
    tools: { ffmpeg: resolve('.local/ffmpeg.exe'), ffprobe: resolve('.local/ffprobe.exe') },
    width: 64,
    height: 48,
    frameRate: { numerator: 60, denominator: 2 },
  };
}

it('normalizes time and owns/freeze settings without freezing caller data', () => {
  const input = request();
  const result = readEncoderProbeRequest(input);
  expect(result.frameRate).toEqual({ numerator: 30, denominator: 1 });
  expect(Object.isFrozen(result)).toBe(true);
  expect(Object.isFrozen(result.tools)).toBe(true);
  expect(Object.isFrozen(input.tools)).toBe(false);
});
it.each([
  null,
  {},
  { ...request(), input: 'not part of preflight' },
  { ...request(), width: 16384, height: 16384 },
])('rejects invalid or oversized requests %#', (input) => {
  expect(() => readEncoderProbeRequest(input)).toThrow('invalid-request');
});

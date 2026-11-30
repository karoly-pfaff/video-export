import { expect, it } from 'vitest';
import { reduceFrameRate, formatFrameRate, frameDurationSeconds } from './frameRate.ts';

it('reduces exact cadence and retains NTSC time without rounding or accumulated deltas', () => {
  expect(reduceFrameRate({ numerator: 60000, denominator: 2002 })).toEqual({
    numerator: 30000,
    denominator: 1001,
  });
  expect(reduceFrameRate({ numerator: 6000000000, denominator: 2000000000 })).toEqual({
    numerator: 3,
    denominator: 1,
  });
  expect(formatFrameRate({ numerator: 24000, denominator: 1001 })).toBe('24000/1001');
  expect(
    frameDurationSeconds({ frameCount: 24, frameRate: { numerator: 24000, denominator: 1001 } }),
  ).toBeCloseTo(1.001);
});
it.each([
  { numerator: 0, denominator: 1 },
  { numerator: 1, denominator: 0 },
  { numerator: NaN, denominator: 1 },
  { numerator: 1, denominator: Infinity },
  { numerator: 1.5, denominator: 1 },
  { numerator: Number.MAX_SAFE_INTEGER + 1, denominator: 1 },
  { numerator: 2147483648, denominator: 1 },
])('rejects unsafe or unsupported cadence %j', (rate) => {
  expect(() => reduceFrameRate(rate)).toThrow('invalid-request');
});
it('rejects inexact safe-integer tick products', () => {
  expect(() =>
    frameDurationSeconds({
      frameCount: Number.MAX_SAFE_INTEGER,
      frameRate: { numerator: 1, denominator: 2 },
    }),
  ).toThrow('invalid-request');
});

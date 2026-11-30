import type { FrameRate } from './videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';

export function reduceFrameRate(rate: FrameRate): FrameRate {
  if (!isPositiveInteger(rate.numerator) || !isPositiveInteger(rate.denominator))
    throw new VideoExportError('invalid-request');
  const divisor = greatestCommonDivisor(rate.numerator, rate.denominator);
  const reduced = { numerator: rate.numerator / divisor, denominator: rate.denominator / divisor };
  if (Math.max(reduced.numerator, reduced.denominator) > 2147483647)
    throw new VideoExportError('invalid-request');
  return Object.freeze(reduced);
}

function isPositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function greatestCommonDivisor(first: number, second: number): number {
  let left = first,
    right = second;
  while (right !== 0) {
    const remainder = left % right;
    left = right;
    right = remainder;
  }
  return left;
}

export function formatFrameRate(rate: FrameRate): string {
  return String(rate.numerator) + '/' + String(rate.denominator);
}

export function frameDurationSeconds(shape: {
  readonly frameCount: number;
  readonly frameRate: FrameRate;
}): number {
  const ticks = shape.frameCount * shape.frameRate.denominator;
  if (!Number.isSafeInteger(ticks)) throw new VideoExportError('invalid-request');
  return ticks / shape.frameRate.numerator;
}

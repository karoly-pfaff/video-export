import { VideoExportError } from '../../VideoExportError.ts';
import type { VideoAudioAnchor } from '../../contracts/verificationTypes.ts';

/** Compare the strongest one-second source window in each third, after identical filtering. */
export function verifyAudioSamples(
  source: Float32Array,
  output: Float32Array,
): readonly VideoAudioAnchor[] {
  if (Math.abs(source.length - output.length) > 440 || source.length < 64)
    throw new VideoExportError('verification-failed');
  validateFiniteSamples(source);
  validateFiniteSamples(output);
  return [0, 1, 2].map((third) => verifyAudioAnchor(source, output, third));
}

function validateFiniteSamples(samples: Float32Array): void {
  if (!samples.every(Number.isFinite)) throw new VideoExportError('verification-failed');
}

function verifyAudioAnchor(
  source: Float32Array,
  output: Float32Array,
  third: number,
): VideoAudioAnchor {
  const start = strongestAudioWindow(source, third);
  const reference = source.subarray(start, start + 8000);
  const energy = audioDot(reference, reference, 0);
  if (energy < 0.000001)
    return verifySilentAnchor(reference, output.subarray(start, start + 8000), start);
  const best = findAudioLag(reference, output.subarray(start, start + 8264));
  if (best.correlation < 0.9) throw new VideoExportError('verification-failed');
  return {
    sourceStartSeconds: start / 8000,
    lagSeconds: best.lag / 8000,
    correlation: best.correlation,
    silent: false,
  };
}

function findAudioLag(reference: Float32Array, output: Float32Array) {
  let best = { correlation: audioCorrelation(reference, output, 0), lag: 0 };
  const limit = Math.min(264, Math.floor(reference.length / 4));
  for (let lag = -limit; lag <= limit; lag += 1) {
    const correlation = audioCorrelation(reference, output, lag);
    if (correlation > best.correlation + 0.000001) best = { correlation, lag };
  }
  return best;
}

function strongestAudioWindow(samples: Float32Array, third: number): number {
  const from = Math.floor((samples.length * third) / 3);
  const end = Math.min(
    Math.max(0, samples.length - 8000),
    Math.floor((samples.length * (third + 1)) / 3),
  );
  let best = {
    start: end,
    energy: audioDot(samples.subarray(end, end + 8000), samples.subarray(end, end + 8000), 0),
  };
  for (
    let start = Math.min(from, Math.max(0, samples.length - 8000));
    start <= end;
    start += 4000
  ) {
    const window = samples.subarray(start, start + 8000);
    const energy = audioDot(window, window, 0);
    if (energy > best.energy) best = { start, energy };
  }
  return best.start;
}

function audioCorrelation(source: Float32Array, output: Float32Array, lag: number): number {
  const cross = audioDot(source, output, lag);
  const energy = audioDot(source, source, 0) * audioShiftEnergy(output, source.length, lag);
  return energy > 0 ? cross / Math.sqrt(energy) : 0;
}

function audioDot(source: Float32Array, output: Float32Array, lag: number): number {
  let sum = 0;
  const margin = Math.min(264, Math.floor(source.length / 4));
  for (let index = margin; index < source.length - margin; index += 7)
    sum += Number(source[index]) * (output[index + lag] ?? 0);
  return sum;
}

function audioShiftEnergy(samples: Float32Array, length: number, lag: number): number {
  let sum = 0;
  const margin = Math.min(264, Math.floor(length / 4));
  for (let index = margin; index < length - margin; index += 7)
    sum += (samples[index + lag] ?? 0) ** 2;
  return sum;
}

function verifySilentAnchor(
  source: Float32Array,
  output: Float32Array,
  start: number,
): VideoAudioAnchor {
  if (audioDot(output, output, 0) > 0.00001 + audioDot(source, source, 0))
    throw new VideoExportError('verification-failed');
  return { sourceStartSeconds: start / 8000, lagSeconds: 0, correlation: 1, silent: true };
}

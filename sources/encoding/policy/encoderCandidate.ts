import type { EncodingPreferences } from '../../contracts/encodingPreferences.ts';

interface EncoderFields {
  readonly quantizer: number;
  readonly threads: number;
  readonly asyncDepth: 4;
  readonly audioBitrateKbps: 192 | 320;
}

export type EncoderCandidate = EncoderFields &
  (
    | {
        readonly id: 'legacy-libx264-v1';
        readonly encoder: 'libx264';
        readonly preset: 'fast';
        readonly legacy: true;
      }
    | {
        readonly id: 'software-h264-v1';
        readonly encoder: 'libx264';
        readonly preset: 'medium' | 'slow';
        readonly legacy: false;
      }
    | {
        readonly id: 'intel-qsv-h264-v1';
        readonly encoder: 'h264_qsv';
        readonly preset: 'medium' | 'slow';
        readonly legacy: false;
      }
  );

export function createEncoderCandidate(
  encoding: EncodingPreferences | 'legacy-libx264-v1',
  hardware: boolean,
  threads: number,
): EncoderCandidate {
  if (encoding === 'legacy-libx264-v1')
    return Object.freeze({
      id: encoding,
      encoder: 'libx264',
      preset: 'fast',
      quantizer: 18,
      threads: 2,
      asyncDepth: 4,
      audioBitrateKbps: 192,
      legacy: true,
    });
  const settings = {
    preset: encoding.speed === 'balanced' ? ('medium' as const) : ('slow' as const),
    threads,
    asyncDepth: 4 as const,
    audioBitrateKbps: 320 as const,
    legacy: false as const,
  };
  const candidate: EncoderCandidate = hardware
    ? {
        ...settings,
        id: 'intel-qsv-h264-v1',
        encoder: 'h264_qsv',
        quantizer: { compact: 24, high: 18, maximum: 14 }[encoding.quality],
      }
    : {
        ...settings,
        id: 'software-h264-v1',
        encoder: 'libx264',
        quantizer: { compact: 23, high: 18, maximum: 16 }[encoding.quality],
      };
  return Object.freeze(candidate);
}

export function minimumEncoderSsim(encoding: EncodingPreferences | 'legacy-libx264-v1'): number {
  return encoding === 'legacy-libx264-v1'
    ? 0.98
    : { compact: 0.95, high: 0.98, maximum: 0.99 }[encoding.quality];
}

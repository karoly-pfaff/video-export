import { VideoExportError } from '../../VideoExportError.ts';

const MAXIMUM_DIAGNOSTIC_BYTES = 65536;

export interface EncoderDiagnostics {
  readonly accept: (chunk: Buffer) => void;
  readonly read: () => string;
}

export function createEncoderDiagnostics(): EncoderDiagnostics {
  const chunks: Buffer[] = [];
  let bytes = 0;
  return {
    accept: (chunk: Buffer): void => {
      const accepted = chunk.subarray(0, MAXIMUM_DIAGNOSTIC_BYTES - bytes);
      if (accepted.byteLength === 0) return;
      chunks.push(Buffer.from(accepted));
      bytes += accepted.byteLength;
    },
    read: (): string => Buffer.concat(chunks).toString('utf8'),
  };
}

export function verifyQsvDiagnostics(
  text: string,
  expected: { readonly quantizer: number; readonly preset: 'medium' | 'slow' },
): void {
  if (
    !text.includes('hardware accelerated implementation') ||
    !text.includes('RateControlMethod: CQP')
  )
    throw new VideoExportError('encoder-unavailable');
  const match = /QPI:\s*(\d+);\s*QPP:\s*(\d+);\s*QPB:\s*(\d+)/.exec(text);
  if (!match || match.slice(1).some((value) => Number(value) !== expected.quantizer))
    throw new VideoExportError('encoder-unavailable');
  if (!hasExpectedTargetUsage(text, expected.preset))
    throw new VideoExportError('encoder-unavailable');
}

function hasExpectedTargetUsage(text: string, preset: 'medium' | 'slow'): boolean {
  return text.includes('TargetUsage: ' + String(preset === 'medium' ? 4 : 3) + ';');
}

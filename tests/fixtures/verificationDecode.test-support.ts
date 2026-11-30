import { createCompactProbe } from './createVerificationRequest.test-support.ts';

export function createMetadataText(): string {
  return createCompactProbe()
    .split('\n')
    .filter((line) => !line.startsWith('frame|'))
    .join('\n')
    .replace(/\|nb_read_frames=\d+/g, '');
}

export function diagnosticLine(text: string): string {
  return '[showinfo@verification @ 000001dbdac21b40] ' + text + '\n';
}

export function createDecodedDiagnostics(count = 30, timeBase = '1/15360', step = 512): string {
  return (
    diagnosticLine('config in time_base: ' + timeBase + ', frame_rate: 30/1') +
    Array.from({ length: count }, (_, index) =>
      diagnosticLine(
        'n: ' + String(index) + ' pts: ' + String(index * step) + ' pts_time:ignored fmt:yuv420p',
      ),
    ).join('')
  );
}

import { VideoExportError } from '../../VideoExportError.ts';

export function createBoundedLineCollector(acceptLine: (line: string) => void): {
  readonly acceptChunk: (chunk: Buffer) => void;
  readonly finish: () => void;
} {
  let pending = '';
  const acceptBoundedLine = (line: string): void => {
    if (line.length > 65536) throw new VideoExportError('verification-failed');
    acceptLine(line);
  };
  return {
    acceptChunk: (chunk) => {
      const lines = (pending + chunk.toString('utf8')).split('\n');
      pending = lines.splice(-1).join('');
      if (pending.length > 65536) throw new VideoExportError('verification-failed');
      for (const line of lines) acceptBoundedLine(line);
    },
    finish: () => {
      if (pending) acceptBoundedLine(pending);
    },
  };
}

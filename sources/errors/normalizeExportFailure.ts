import { VideoExportError } from '../VideoExportError.ts';

export function normalizeExportFailure(cause: unknown, signal: AbortSignal): VideoExportError {
  if (signal.aborted) return new VideoExportError('cancelled', { cause: signal.reason });
  if (cause instanceof VideoExportError) return cause;
  if (hasSystemCode(cause, 'ENOSPC')) return new VideoExportError('insufficient-space', { cause });
  if (hasSystemCode(cause, 'EEXIST')) return new VideoExportError('output-exists', { cause });
  return new VideoExportError('export-failed', { cause });
}

export function hasSystemCode(value: unknown, code: string): boolean {
  return value instanceof Error && 'code' in value && value.code === code;
}

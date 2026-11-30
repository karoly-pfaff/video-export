import { expect, it } from 'vitest';
import { VideoExportError } from './VideoExportError.ts';

it('exposes a stable code and optional cause without interpolating private diagnostics', () => {
  const cause = Error('secret');
  const error = new VideoExportError('export-failed', { cause });
  expect(error.name).toBe('VideoExportError');
  expect(error.cause).toBe(cause);
  expect(error.message).toBe('Video export failed: export-failed.');
  expect(new VideoExportError('cancelled').code).toBe('cancelled');
});

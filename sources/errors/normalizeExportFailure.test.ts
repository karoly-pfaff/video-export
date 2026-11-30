import { expect, it } from 'vitest';
import { VideoExportError } from '../VideoExportError.ts';
import { normalizeExportFailure, hasSystemCode } from './normalizeExportFailure.ts';

it('keeps public messages sanitized, retains causes and respects cancellation over OS errors', () => {
  const signal = new AbortController().signal,
    error = Error('private file details');
  expect(normalizeExportFailure(error, signal)).toMatchObject({
    code: 'export-failed',
    cause: error,
  });
  expect(normalizeExportFailure(error, signal).message).not.toContain('private');
  expect(normalizeExportFailure(new VideoExportError('invalid-frame'), signal).code).toBe(
    'invalid-frame',
  );
  expect(normalizeExportFailure(Object.assign(error, { code: 'ENOSPC' }), signal).code).toBe(
    'insufficient-space',
  );
  expect(normalizeExportFailure(Object.assign(error, { code: 'EEXIST' }), signal).code).toBe(
    'output-exists',
  );
  expect(hasSystemCode({}, 'ENOENT')).toBe(false);
  expect(hasSystemCode(Error('plain'), 'ENOENT')).toBe(false);
  const aborted = new AbortController();
  aborted.abort(error);
  expect(normalizeExportFailure(error, aborted.signal).code).toBe('cancelled');
});

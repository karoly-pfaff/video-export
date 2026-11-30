export class MediaProcessError extends Error {
  readonly code: 'tool-unavailable' | 'process-failed' | 'invalid-media' | 'cancelled';

  constructor(code: MediaProcessError['code']) {
    super('Media process failed: ' + code + '.');
    this.name = 'MediaProcessError';
    this.code = code;
  }
}

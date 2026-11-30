export type VideoExportErrorCode =
  | 'invalid-request'
  | 'invalid-frame'
  | 'tool-unavailable'
  | 'encoder-unavailable'
  | 'hardware-encode-failed'
  | 'output-exists'
  | 'insufficient-space'
  | 'verification-failed'
  | 'cancelled'
  | 'export-failed';

export class VideoExportError extends Error {
  readonly code: VideoExportErrorCode;

  constructor(code: VideoExportErrorCode, options?: ErrorOptions) {
    super('Video export failed: ' + code + '.', options);
    this.name = 'VideoExportError';
    this.code = code;
  }
}

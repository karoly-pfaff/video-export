import { VideoExportError } from '../../VideoExportError.ts';

/** Numeric capture diagnostics stay local; API failures retain the safe export error code. */
export class ImageVerificationError extends VideoExportError {
  readonly frameIndex: number;
  readonly imageError: number;

  constructor(frameIndex: number, imageError: number) {
    super('verification-failed');
    this.name = 'ImageVerificationError';
    this.frameIndex = frameIndex;
    this.imageError = imageError;
    this.message += ` Frame ${String(frameIndex)}: normalized image error ${String(imageError)} exceeds 0.04.`;
  }
}

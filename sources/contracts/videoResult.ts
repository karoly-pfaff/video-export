import type { EncoderCapabilities, FrameRate } from './videoTypes.ts';
import type { SelectedEncoder } from '../encoding/preflight/selectEncoder.ts';
import type { VerifiedTiming } from '../verification/verifyOutputProbe.ts';

export interface VideoExportResult extends VerifiedTiming {
  readonly outputPath: string;
  readonly byteLength: number;
  readonly width: number;
  readonly height: number;
  readonly frameRate: FrameRate;
  readonly encoder: SelectedEncoder;
  readonly tools: EncoderCapabilities;
  readonly cleanupComplete: boolean;
}

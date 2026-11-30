import type { EncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import type { EncodingPreferences } from './encodingPreferences.ts';

export interface MediaTools {
  readonly ffmpeg: string;
  readonly ffprobe: string;
}

export interface FrameRate {
  readonly numerator: number;
  readonly denominator: number;
}

export interface VideoFrame {
  readonly index: number;
  readonly bytes: Uint8Array;
}

export type FrameInput =
  | { readonly kind: 'png-stream'; readonly frames: AsyncIterable<VideoFrame> }
  | {
      readonly kind: 'rgba-stream';
      readonly frames: AsyncIterable<VideoFrame>;
      /** Opaque ignores alpha bytes and background; omitted means straight-alpha compositing. */
      readonly alphaMode?: 'straight' | 'opaque';
    }
  | { readonly kind: 'png-sequence'; readonly files: readonly string[] };

export type VideoProgressStage = 'preflight' | 'encoding' | 'verifying' | 'publishing';

export interface VideoProgress {
  readonly stage: VideoProgressStage;
  readonly acceptedFrames: number;
  readonly encodedFrames: number;
  readonly totalFrames: number;
}

export type ProgressCallback = (progress: VideoProgress) => void;

export interface AudioSource {
  readonly path: string;
  readonly offsetSeconds?: number;
}

export interface EncodeVideoRequest {
  readonly preflightCache?: EncoderPreflightCache;
  readonly tools: MediaTools;
  readonly width: number;
  readonly height: number;
  readonly frameRate: FrameRate;
  readonly frameCount: number;
  readonly input: FrameInput;
  readonly audio?: AudioSource;
  readonly outputPath: string;
  readonly encoding?: EncodingPreferences | 'legacy-libx264-v1';
  readonly threads?: number;
  readonly background?: readonly [number, number, number];
  readonly onProgress?: ProgressCallback;
}

export interface ToolIdentity {
  readonly version: string;
  readonly configuration: string;
  readonly sha256: string;
}

export interface EncoderAvailability {
  readonly available: boolean;
  readonly reason: 'qualified' | 'not-listed' | 'probe-failed';
}

export interface EncoderCapabilities {
  readonly ffmpeg: ToolIdentity;
  readonly ffprobe: ToolIdentity;
  readonly software: EncoderAvailability;
  readonly intelQsv: EncoderAvailability;
}

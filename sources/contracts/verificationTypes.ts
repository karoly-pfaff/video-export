import type { FrameRate, MediaTools } from './videoTypes.ts';
import type { VerifiedTiming } from '../verification/verifyOutputProbe.ts';

export interface VideoVerificationRequest {
  readonly tools: MediaTools;
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly frameRate: FrameRate;
  readonly frameCount: number;
  /** Ordered RGB24 16x9 area-scaled reference samples, 432 bytes per frame. */
  readonly fingerprints: Uint8Array;
  readonly audio: {
    readonly path: string;
    readonly format?: 'mp3' | 'wav';
    readonly durationSeconds: number;
  };
}

export interface VideoAudioAnchor {
  readonly sourceStartSeconds: number;
  readonly lagSeconds: number;
  readonly correlation: number;
  readonly silent: boolean;
}

export interface VideoContentVerification {
  readonly verifiedFrames: number;
  readonly maximumTimestampErrorSeconds: number;
  readonly maximumImageError: number;
  readonly audioSampleRate: 8000;
  readonly audioAnchors: readonly VideoAudioAnchor[];
}

export interface VideoFileVerification {
  readonly timing: VerifiedTiming;
  readonly content: VideoContentVerification;
}

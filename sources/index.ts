export { encodeVideo } from './session/encodeVideo.ts';
export { inspectEncoders } from './tools/inspectEncoders.ts';
export { VideoExportError } from './VideoExportError.ts';
export type { VideoExportErrorCode } from './VideoExportError.ts';
export {
  createEncodingPreferences,
  encodingPreferencesSchema,
} from './contracts/encodingPreferences.ts';
export type { EncodingPreferences } from './contracts/encodingPreferences.ts';
export { reduceFrameRate, formatFrameRate, frameDurationSeconds } from './contracts/frameRate.ts';
export type {
  EncodeVideoRequest,
  MediaTools,
  FrameRate,
  VideoFrame,
  FrameInput,
  AudioSource,
  VideoProgress,
  VideoProgressStage,
  ProgressCallback,
  EncoderCapabilities,
  ToolIdentity,
  EncoderAvailability,
} from './contracts/videoTypes.ts';
export type { VideoExportResult } from './contracts/videoResult.ts';
export type { SelectedEncoder } from './encoding/preflight/selectEncoder.ts';
export type { EncoderCandidate } from './encoding/policy/encoderCandidate.ts';

export { createEncoderPreflightCache } from './cache/createEncoderPreflightCache.ts';
export type {
  EncoderPreflightCache,
  EncoderPreflightCacheOptions,
} from './cache/createEncoderPreflightCache.ts';

export { verifyVideoFile } from './verification/verifyVideoFile.ts';
export type {
  VideoVerificationRequest,
  VideoFileVerification,
  VideoContentVerification,
  VideoAudioAnchor,
} from './contracts/verificationTypes.ts';
export { createImageFingerprintVerifier } from './verification/content/verifyVideoFrames.ts';
export { ImageVerificationError } from './verification/content/ImageVerificationError.ts';
export { decodeVerificationAudio } from './verification/audio/decodeVerificationAudio.ts';
export { verifyAudioSamples } from './verification/audio/verifyAudioSamples.ts';

export { qualifyVideoEncoder } from './encoding/preflight/qualifyVideoEncoder.ts';
export type { EncoderProbeRequest } from './encoding/preflight/encoderProbeRequest.ts';

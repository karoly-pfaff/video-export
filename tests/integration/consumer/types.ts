import {
  createEncoderPreflightCache,
  createEncodingPreferences,
  encodeVideo,
  inspectEncoders,
  reduceFrameRate,
  formatFrameRate,
  frameDurationSeconds,
  VideoExportError,
  verifyVideoFile,
  verifyAudioSamples,
} from '@karoly-pfaff/video-export';
import type {
  EncoderPreflightCache,
  EncoderPreflightCacheOptions,
  EncodeVideoRequest,
  FrameInput,
  VideoFrame,
  MediaTools,
  VideoProgress,
  VideoExportResult,
  EncoderCapabilities,
  EncoderCandidate,
  SelectedEncoder,
  VideoExportErrorCode,
  FrameRate,
  AudioSource,
  EncodingPreferences,
  ToolIdentity,
  ProgressCallback,
  VideoProgressStage,
  EncoderAvailability,
  VideoVerificationRequest,
  VideoFileVerification,
  VideoAudioAnchor,
} from '@karoly-pfaff/video-export';

interface ConsumerSources {
  readonly tools: MediaTools;
  readonly frames: AsyncIterable<VideoFrame>;
  readonly files: readonly string[];
}

export async function exerciseApi(
  sources: ConsumerSources,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  const options: EncoderPreflightCacheOptions = {
    environmentIdentity: 'consumer-runtime',
    hardwareIdentity: 'host-driver-revision',
  };
  const cache: EncoderPreflightCache = createEncoderPreflightCache(options);
  const request = createConsumerRequest(sources, cache);
  const capabilities: EncoderCapabilities = await inspectEncoders(sources.tools, signal, cache);
  inspectCapabilityTypes(capabilities);
  const result: VideoExportResult = await encodeVideo(request, signal);
  inspectEncoderTypes(result.encoder);
  return result;
}

function createConsumerInputs(sources: ConsumerSources): readonly FrameInput[] {
  return [
    { kind: 'rgba-stream', frames: sources.frames, alphaMode: 'opaque' },
    { kind: 'rgba-stream', frames: sources.frames, alphaMode: 'straight' },
    { kind: 'rgba-stream', frames: sources.frames },
    { kind: 'png-stream', frames: sources.frames },
    { kind: 'png-sequence', files: sources.files },
  ];
}

function createConsumerRequest(
  sources: ConsumerSources,
  preflightCache: EncoderPreflightCache,
): EncodeVideoRequest {
  const frameRate: FrameRate = reduceFrameRate({ numerator: 24000, denominator: 1001 });
  const encoding: EncodingPreferences = createEncodingPreferences({ mode: 'software' });
  const audio: AudioSource = { path: '/audio.wav', offsetSeconds: 0 };
  const input = createConsumerInputs(sources)[0];
  if (!input) throw Error('Missing consumer input');
  return {
    preflightCache,
    tools: sources.tools,
    width: 64,
    height: 48,
    frameRate,
    frameCount: 6,
    input,
    outputPath: '/video.mp4',
    encoding,
    audio,
    onProgress: inspectProgressTypes,
  };
}

function inspectCapabilityTypes(capabilities: EncoderCapabilities): {
  readonly identity: ToolIdentity;
  readonly availability: EncoderAvailability;
} {
  return { identity: capabilities.ffmpeg, availability: capabilities.software };
}

function inspectEncoderTypes(selected: SelectedEncoder): EncoderCandidate {
  const code: VideoExportErrorCode = new VideoExportError('cancelled').code;
  if (code !== 'cancelled') throw Error('Unexpected consumer error code');
  return selected.candidate;
}

const inspectProgressTypes: ProgressCallback = (progress: VideoProgress): void => {
  const stage: VideoProgressStage = progress.stage;
  if (stage === 'encoding' && progress.acceptedFrames < 0) throw Error('Invalid progress');
};

export async function exerciseVerification(
  tools: MediaTools,
  signal: AbortSignal,
): Promise<VideoFileVerification> {
  const request: VideoVerificationRequest = {
    tools,
    path: '/output.mp4',
    width: 64,
    height: 48,
    frameRate: { numerator: 30, denominator: 1 },
    frameCount: 30,
    fingerprints: new Uint8Array(30 * 432),
    audio: { path: '/source.wav', durationSeconds: 1 },
  };
  return await verifyVideoFile(request, signal);
}

export function exerciseAudioComparison(): readonly VideoAudioAnchor[] {
  const anchors: readonly VideoAudioAnchor[] = verifyAudioSamples(
    new Float32Array(64),
    new Float32Array(64),
  );
  return anchors;
}

export function exerciseFrameTime(request: EncodeVideoRequest): {
  readonly frameRate: string;
  readonly durationSeconds: number;
} {
  return {
    frameRate: formatFrameRate(request.frameRate),
    durationSeconds: frameDurationSeconds(request),
  };
}

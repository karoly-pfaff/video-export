import {
  createEncoderPreflightCache,
  readPreflightCache,
} from '../cache/createEncoderPreflightCache.ts';
import { reusePreflightProbe } from '../cache/reusePreflightProbe.ts';
import { beforeEach, expect, it, vi } from 'vitest';
import { encodeVideo } from './encodeVideo.ts';
import { inspectEncoders } from '../tools/inspectEncoders.ts';
import { createOutputStaging } from '../output/createOutputStaging.ts';
import { selectEncoder } from '../encoding/preflight/selectEncoder.ts';
import { openVideoEncoder } from '../encoding/process/openVideoEncoder.ts';
import { validateAudioSource } from '../verification/validateAudioSource.ts';
import { verifyStagedOutput } from './verifyStagedOutput.ts';
import { VideoExportError } from '../VideoExportError.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';
import {
  createCapabilities,
  createSelection,
} from '../../tests/fixtures/createEncodingContext.test-support.ts';

vi.mock('../tools/inspectEncoders.ts', () => ({ inspectEncoders: vi.fn() }));
vi.mock('../output/createOutputStaging.ts', () => ({ createOutputStaging: vi.fn() }));
vi.mock('../encoding/preflight/selectEncoder.ts', () => ({ selectEncoder: vi.fn() }));
vi.mock('../encoding/process/openVideoEncoder.ts', () => ({ openVideoEncoder: vi.fn() }));
vi.mock('../verification/validateAudioSource.ts', () => ({ validateAudioSource: vi.fn() }));
vi.mock('./verifyStagedOutput.ts', () => ({ verifyStagedOutput: vi.fn() }));

function staging() {
  return {
    videoPath: 'staged.mp4',
    probePath: 'probe.mp4',
    publish: vi.fn<() => Promise<void>>().mockResolvedValue(),
    dispose: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
  };
}

function encoder(signal = new AbortController().signal) {
  return {
    failureSignal: signal,
    write: vi.fn<(bytes: Buffer) => Promise<void>>().mockResolvedValue(),
    finish: vi.fn<() => Promise<void>>().mockResolvedValue(),
    dispose: vi.fn<() => Promise<void>>().mockResolvedValue(),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(inspectEncoders).mockResolvedValue(createCapabilities());
  vi.mocked(createOutputStaging).mockResolvedValue(staging());
  vi.mocked(selectEncoder).mockResolvedValue(createSelection());
  vi.mocked(openVideoEncoder).mockResolvedValue(encoder());
  vi.mocked(validateAudioSource).mockResolvedValue();
  vi.mocked(verifyStagedOutput).mockImplementation((context) =>
    Promise.resolve({
      outputPath: context.request.outputPath,
      byteLength: 100,
      width: 2,
      height: 2,
      frameRate: context.request.frameRate,
      frameCount: 1,
      durationSeconds: 1 / 30,
      sampleRate: null,
      channels: null,
      audioDurationSeconds: null,
      videoStartSeconds: 0,
      audioStartSeconds: null,
      encoder: createSelection(),
      tools: context.capabilities,
    }),
  );
});
it('streams once, verifies before publication, reports progress and owns cleanup', async () => {
  const output = staging();
  const process = encoder();
  vi.mocked(createOutputStaging).mockResolvedValue(output);
  vi.mocked(openVideoEncoder).mockResolvedValue(process);
  const progress = vi.fn();
  const result = await encodeVideo(
    createVideoRequest({ onProgress: progress }),
    new AbortController().signal,
  );
  expect(result.cleanupComplete).toBe(true);
  expect(process.write).toHaveBeenCalledOnce();
  expect(process.finish).toHaveBeenCalledOnce();
  expect(process.dispose).toHaveBeenCalledOnce();
  expect(output.publish).toHaveBeenCalledOnce();
  expect(output.dispose).toHaveBeenCalledOnce();
  expect(progress.mock.calls.map(([value]) => (value as { stage: string }).stage)).toEqual([
    'preflight',
    'encoding',
    'verifying',
    'publishing',
  ]);
  expect(vi.mocked(verifyStagedOutput).mock.invocationCallOrder[0]).toBeLessThan(
    output.publish.mock.invocationCallOrder[0] ?? 0,
  );
});
it('does not relabel a committed output after cancellation, and reports incomplete cleanup', async () => {
  const controller = new AbortController();
  const output = staging();
  output.publish.mockImplementation(() => {
    controller.abort('late');
    return Promise.resolve();
  });
  output.dispose.mockResolvedValue(false);
  vi.mocked(createOutputStaging).mockResolvedValue(output);
  expect((await encodeVideo(createVideoRequest(), controller.signal)).cleanupComplete).toBe(false);
});
it('cancels before publication and cleans owned work without publishing', async () => {
  const controller = new AbortController();
  const output = staging();
  vi.mocked(createOutputStaging).mockResolvedValue(output);
  await expect(
    encodeVideo(
      createVideoRequest({
        onProgress: (progress) => {
          if (progress.stage === 'publishing') controller.abort('stop');
        },
      }),
      controller.signal,
    ),
  ).rejects.toThrow('cancelled');
  expect(output.publish).not.toHaveBeenCalled();
  expect(output.dispose).toHaveBeenCalledOnce();
});
it('does not retry the producer on runtime hardware failure', async () => {
  const output = staging();
  const process = encoder();
  process.write.mockRejectedValue(new VideoExportError('hardware-encode-failed'));
  vi.mocked(createOutputStaging).mockResolvedValue(output);
  vi.mocked(openVideoEncoder).mockResolvedValue(process);
  await expect(encodeVideo(createVideoRequest(), new AbortController().signal)).rejects.toThrow(
    'hardware-encode-failed',
  );
  expect(vi.mocked(openVideoEncoder)).toHaveBeenCalledOnce();
  expect(process.dispose).toHaveBeenCalledOnce();
  expect(output.dispose).toHaveBeenCalledOnce();
});
it('interrupts an uncooperative pending producer when the encoder exits', async () => {
  const failure = new AbortController();
  const process = encoder(failure.signal);
  vi.mocked(openVideoEncoder).mockResolvedValue(process);
  const input = {
    kind: 'rgba-stream' as const,
    frames: {
      [Symbol.asyncIterator]: () => ({
        next: () => {
          failure.abort(new VideoExportError('export-failed'));
          return new Promise<IteratorResult<{ index: number; bytes: Uint8Array }>>(() => undefined);
        },
      }),
    },
  };
  await expect(
    encodeVideo(createVideoRequest({ input }), new AbortController().signal),
  ).rejects.toThrow('export-failed');
  expect(process.dispose).toHaveBeenCalledOnce();
});
it('rejects cancellation and invalid requests before allocating work', async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(encodeVideo(createVideoRequest(), controller.signal)).rejects.toThrow('cancelled');
  await expect(
    encodeVideo(createVideoRequest({ width: 3 }), new AbortController().signal),
  ).rejects.toThrow('invalid-request');
  expect(vi.mocked(inspectEncoders)).not.toHaveBeenCalled();
});
it('cleans preflight and verification failures without publishing', async () => {
  const output = staging();
  vi.mocked(createOutputStaging).mockResolvedValue(output);
  vi.mocked(selectEncoder).mockRejectedValue(new VideoExportError('encoder-unavailable'));
  await expect(encodeVideo(createVideoRequest(), new AbortController().signal)).rejects.toThrow(
    'encoder-unavailable',
  );
  expect(output.dispose).toHaveBeenCalledOnce();
  expect(vi.mocked(openVideoEncoder)).not.toHaveBeenCalled();
  expect(output.publish).not.toHaveBeenCalled();
});

it('invalidates successful preflight entries after a runtime hardware failure without replaying input', async () => {
  const cache = createEncoderPreflightCache({
      environmentIdentity: 'runtime',
      hardwareIdentity: 'driver',
    }),
    signal = new AbortController().signal;
  await reusePreflightProbe(
    { cache, key: 'prior-success', hardware: true },
    () => Promise.resolve(1),
    signal,
  );
  expect(readPreflightCache(cache)?.entries.size).toBe(1);
  const process = encoder();
  process.write.mockRejectedValue(new VideoExportError('hardware-encode-failed'));
  vi.mocked(openVideoEncoder).mockResolvedValue(process);
  await expect(encodeVideo(createVideoRequest({ preflightCache: cache }), signal)).rejects.toThrow(
    'hardware-encode-failed',
  );
  expect(readPreflightCache(cache)?.entries.size).toBe(0);
  expect(vi.mocked(openVideoEncoder)).toHaveBeenCalledOnce();
});

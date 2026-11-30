import type { MediaCommand } from '../processes/mediaProcess.ts';
import { beforeEach, expect, it, vi } from 'vitest';
import { verifyVideoFile } from './verifyVideoFile.ts';
import { runToolCommand } from '../tools/runToolCommand.ts';
import { VideoExportError } from '../VideoExportError.ts';
import { createVerificationRequest } from '../../tests/fixtures/createVerificationRequest.test-support.ts';

import {
  createMetadataText,
  createDecodedDiagnostics,
} from '../../tests/fixtures/verificationDecode.test-support.ts';

vi.mock('../tools/runToolCommand.ts', () => ({ runToolCommand: vi.fn() }));

const SOURCE = Float32Array.from(
  { length: 8000 },
  (_, index) => 0.2 * Math.sin(index * index * 0.00013),
);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(runToolCommand).mockImplementation(respondVerificationCommand);
});

function respondVerificationCommand(command: MediaCommand): Promise<Buffer> {
  if (command.executable.endsWith('ffprobe.exe')) {
    command.onOutput?.(Buffer.from(createMetadataText()));
    return Promise.resolve(Buffer.alloc(0));
  }
  if (command.args.includes('rawvideo')) {
    emitDecodedVideo(command);
    return Promise.resolve(Buffer.alloc(0));
  }
  command.onOutput?.(Buffer.from(SOURCE.buffer));
  return Promise.resolve(Buffer.alloc(0));
}

function emitDecodedVideo(command: MediaCommand): void {
  command.onDiagnostic?.(Buffer.from(createDecodedDiagnostics()));
  command.onOutput?.(Buffer.alloc(30 * 432, 100));
}

it('verifies all frames/timestamps, images and source/output audio using metadata-only FFprobe and one video decode', async () => {
  const result = await verifyVideoFile(createVerificationRequest(), new AbortController().signal);
  expect(result.content).toMatchObject({
    verifiedFrames: 30,
    maximumImageError: 0,

    audioSampleRate: 8000,
  });
  expect(result.content.audioAnchors.every((anchor) => anchor.correlation > 0.99)).toBe(true);
  expect(runToolCommand).toHaveBeenCalledTimes(4);
  const probes = vi
    .mocked(runToolCommand)
    .mock.calls.filter(([command]) => command.executable.endsWith('ffprobe.exe'));
  expect(probes).toHaveLength(1);
  expect(probes[0]?.[0].args).not.toContain('-count_frames');
  expect(probes[0]?.[0].args).not.toContain('-show_frames');
  expect(Object.isFrozen(result.content.audioAnchors[0])).toBe(true);
});

it('passes an explicit source format hint while keeping source and output audio decodes independent', async () => {
  const request = createVerificationRequest();
  await verifyVideoFile(
    { ...request, audio: { ...request.audio, format: 'mp3' } },
    new AbortController().signal,
  );
  expect(vi.mocked(runToolCommand).mock.calls[2]?.[0].args).toEqual(
    expect.arrayContaining(['-f', 'mp3']),
  );
  expect(vi.mocked(runToolCommand).mock.calls[3]?.[0].args).not.toContain('mp3');
});

it.each([new VideoExportError('tool-unavailable'), Error('broken decoder')])(
  'does not accept failed decodes or downgrade verification failures',
  async (cause) => {
    vi.mocked(runToolCommand).mockRejectedValue(cause);
    await expect(
      verifyVideoFile(createVerificationRequest(), new AbortController().signal),
    ).rejects.toHaveProperty(
      'code',
      cause instanceof VideoExportError ? 'tool-unavailable' : 'verification-failed',
    );
  },
);

it('honors cancellation before starting and during native verification', async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(
    verifyVideoFile(createVerificationRequest(), controller.signal),
  ).rejects.toHaveProperty('code', 'cancelled');
  expect(runToolCommand).not.toHaveBeenCalled();
  const active = new AbortController();
  vi.mocked(runToolCommand).mockImplementation(() => {
    active.abort();
    throw Error('aborted process');
  });
  await expect(verifyVideoFile(createVerificationRequest(), active.signal)).rejects.toHaveProperty(
    'code',
    'cancelled',
  );
});

it('preserves the source-duration gate as well as the encoded frame-duration gate', async () => {
  const request = createVerificationRequest();
  await expect(
    verifyVideoFile(
      { ...request, audio: { ...request.audio, durationSeconds: 0.9 } },
      new AbortController().signal,
    ),
  ).rejects.toHaveProperty('code', 'verification-failed');
});

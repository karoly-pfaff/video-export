import { beforeEach, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { preflightEncoder } from './preflightEncoder.ts';
import { createEncoderCandidate } from '../policy/encoderCandidate.ts';
import { readEncodeRequest } from '../../validation/readEncodeRequest.ts';
import { runToolCommand, readMediaProbe } from '../../tools/runToolCommand.ts';
import { createVideoRequest } from '../../../tests/fixtures/createVideoRequest.test-support.ts';
import { createProbe } from '../../../tests/fixtures/createProbe.test-support.ts';
import { createEncodingPreferences } from '../../contracts/encodingPreferences.ts';

vi.mock('node:fs/promises', () => ({ rm: vi.fn(() => Promise.resolve()) }));
vi.mock('../../tools/runToolCommand.ts', () => ({
  runToolCommand: vi.fn(),
  readMediaProbe: vi.fn(),
}));

const request = readEncodeRequest(createVideoRequest({ frameCount: 6 }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readMediaProbe).mockResolvedValue(createProbe(request));
  vi.mocked(runToolCommand).mockImplementation((command) => {
    command.onDiagnostic?.(
      Buffer.from(
        command.args.includes('-filter_complex')
          ? 'SSIM All:0.9999'
          : 'hardware accelerated implementation\nRateControlMethod: CQP\nQPI: 18; QPP: 18; QPB: 18\nTargetUsage: 4;',
      ),
    );
    return Promise.resolve(Buffer.alloc(0));
  });
});
it('checks the exact requested surface/rate and perceptual preflight before consuming user frames', async () => {
  const context = {
    request,
    candidate: createEncoderCandidate(request.encoding, false, 1),
    path: resolve('.local/probe.mp4'),
  };
  expect(await preflightEncoder(context, new AbortController().signal)).toBeCloseTo(0.9999);
  expect(vi.mocked(runToolCommand).mock.calls[0]?.[0].args).toContain(
    'testsrc2=size=2x2:rate=30/1',
  );
  const hardwareRequest = readEncodeRequest(
    createVideoRequest({
      frameCount: 6,
      encoding: createEncodingPreferences({ mode: 'intel-qsv' }),
    }),
  );
  expect(
    await preflightEncoder(
      {
        ...context,
        request: hardwareRequest,
        candidate: createEncoderCandidate(hardwareRequest.encoding, true, 1),
      },
      new AbortController().signal,
    ),
  ).toBeCloseTo(0.9999);
});
it.each(['SSIM All:0.1', 'no SSIM', 'SSIM All:2.0'])(
  'rejects absent or unacceptable actual probe quality: %s',
  async (diagnostic) => {
    vi.mocked(runToolCommand).mockImplementation((command) => {
      command.onDiagnostic?.(Buffer.from(diagnostic));
      return Promise.resolve(Buffer.alloc(0));
    });
    await expect(
      preflightEncoder(
        {
          request,
          candidate: createEncoderCandidate(request.encoding, false, 1),
          path: resolve('.local/probe.mp4'),
        },
        new AbortController().signal,
      ),
    ).rejects.toThrow();
  },
);

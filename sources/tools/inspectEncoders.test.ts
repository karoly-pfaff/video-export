import { createEncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import { readToolCacheIdentity } from '../cache/readToolCacheIdentity.ts';
import { beforeEach, expect, it, vi } from 'vitest';
import { inspectEncoders } from './inspectEncoders.ts';
import { runToolCommand } from './runToolCommand.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';

vi.mock('../cache/readToolCacheIdentity.ts', () => ({ readToolCacheIdentity: vi.fn() }));

vi.mock('./runToolCommand.ts', () => ({ runToolCommand: vi.fn() }));

const HARDWARE =
  'hardware accelerated implementation\nRateControlMethod: CQP\nQPI: 18; QPP: 18; QPB: 18\nTargetUsage: 4;';

function successfulTool(command: Parameters<typeof runToolCommand>[0]): Promise<Buffer> {
  if (command.args.includes('-version'))
    return Promise.resolve(
      Buffer.from(
        command.executable.endsWith('ffprobe.exe')
          ? 'ffprobe version fixture'
          : 'ffmpeg version fixture',
      ),
    );
  if (command.args.includes('-encoders'))
    return Promise.resolve(Buffer.from(' V....D libx264 software\n V....D h264_qsv hardware\n'));
  command.onDiagnostic?.(Buffer.from(HARDWARE));
  return Promise.resolve(Buffer.alloc(0));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readToolCacheIdentity).mockResolvedValue('tools-one');
  vi.mocked(runToolCommand).mockImplementation(successfulTool);
});
it('qualifies actual listed software/QSV implementations and records both supplied tool identities', async () => {
  const capabilities = await inspectEncoders(
    createVideoRequest().tools,
    new AbortController().signal,
  );
  expect(capabilities.software).toEqual({ available: true, reason: 'qualified' });
  expect(capabilities.intelQsv.available).toBe(true);
  expect(capabilities.ffmpeg.sha256).toHaveLength(64);
  expect(
    vi.mocked(runToolCommand).mock.calls.some(([command]) => command.args.includes('h264_qsv')),
  ).toBe(true);
});
it('does not equate listed hardware with a successfully initialized encoder', async () => {
  vi.mocked(runToolCommand).mockImplementation((command) => {
    if (command.args.includes('h264_qsv')) {
      return Promise.reject(Error('hardware denied'));
    }
    return successfulTool(command);
  });
  expect(
    (await inspectEncoders(createVideoRequest().tools, new AbortController().signal)).intelQsv,
  ).toEqual({ available: false, reason: 'probe-failed' });
  vi.mocked(runToolCommand).mockImplementation((command) =>
    command.args.includes('-encoders')
      ? Promise.resolve(Buffer.from('none'))
      : successfulTool(command),
  );
  expect(
    (await inspectEncoders(createVideoRequest().tools, new AbortController().signal)).software
      .reason,
  ).toBe('not-listed');
});
it('propagates invalid tool contracts and cancellation rather than reporting synthetic availability', async () => {
  await expect(
    inspectEncoders({ ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' }, new AbortController().signal),
  ).rejects.toThrow('invalid-request');
  const controller = new AbortController();
  vi.mocked(runToolCommand).mockImplementation((command) => {
    if (command.args.includes('h264_qsv')) {
      controller.abort();
      return Promise.reject(Error('cancelled'));
    }
    return successfulTool(command);
  });
  await expect(inspectEncoders(createVideoRequest().tools, controller.signal)).rejects.toThrow(
    'cancelled',
  );
});

it('reuses positive generic probes but still reads versions/listing and binds changed tool identities', async () => {
  const tools = createVideoRequest().tools,
    signal = new AbortController().signal,
    cache = createEncoderPreflightCache({
      environmentIdentity: 'runtime',
      hardwareIdentity: 'driver-one',
    });
  await inspectEncoders(tools, signal, cache);
  await inspectEncoders(tools, signal, cache);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('libx264')),
  ).toHaveLength(1);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('h264_qsv')),
  ).toHaveLength(1);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('-version')),
  ).toHaveLength(4);
  vi.mocked(readToolCacheIdentity).mockResolvedValue('tools-two');
  await inspectEncoders(tools, signal, cache);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('libx264')),
  ).toHaveLength(2);
  cache.clear();
  await inspectEncoders(tools, signal, cache);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('libx264')),
  ).toHaveLength(3);
});
it('does not remember unavailable hardware and never caches hardware without its explicit identity', async () => {
  const tools = createVideoRequest().tools,
    signal = new AbortController().signal,
    cache = createEncoderPreflightCache({ environmentIdentity: 'runtime' });
  await inspectEncoders(tools, signal, cache);
  await inspectEncoders(tools, signal, cache);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('h264_qsv')),
  ).toHaveLength(2);
  const identified = createEncoderPreflightCache({
    environmentIdentity: 'runtime',
    hardwareIdentity: 'driver',
  });
  vi.mocked(runToolCommand).mockImplementation((command) =>
    command.args.includes('h264_qsv')
      ? Promise.reject(Error('unavailable'))
      : successfulTool(command),
  );
  await inspectEncoders(tools, signal, identified);
  await inspectEncoders(tools, signal, identified);
  expect(
    vi.mocked(runToolCommand).mock.calls.filter(([command]) => command.args.includes('h264_qsv')),
  ).toHaveLength(4);
  vi.mocked(readToolCacheIdentity).mockResolvedValue(undefined);
  await inspectEncoders(tools, signal, identified);
  await expect(inspectEncoders(tools, signal, { clear: () => undefined })).rejects.toThrow(
    'invalid-request',
  );
});

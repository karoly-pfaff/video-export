import { beforeEach, expect, it, vi } from 'vitest';
import { openVideoEncoder } from './openVideoEncoder.ts';
import { startMediaProcess } from '../../processes/mediaProcess.ts';
import { MediaProcessError } from '../../processes/MediaProcessError.ts';
import { VideoExportError } from '../../VideoExportError.ts';
import {
  createSelection,
  createSelectionContext,
} from '../../../tests/fixtures/createEncodingContext.test-support.ts';
import { createProgressReporter } from '../../progress/createProgressReporter.ts';

vi.mock('../../processes/mediaProcess.ts', () => ({ startMediaProcess: vi.fn() }));

function createContext(hardware = false) {
  return {
    request: createSelectionContext().request,
    selected: createSelection(hardware),
    path: 'video.mp4',
    progress: createProgressReporter(1),
  };
}

function createProcess() {
  return {
    completed: new Promise<Buffer>(() => undefined),
    writeInput: vi.fn<(...args: readonly unknown[]) => Promise<void>>().mockResolvedValue(),
    finish: vi.fn<() => Promise<Buffer>>().mockResolvedValue(Buffer.alloc(0)),
    dispose: vi.fn<() => Promise<void>>().mockResolvedValue(),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});
it('forwards ordered writes, progress and process cleanup', async () => {
  const process = createProcess();
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const context = createContext();
  context.progress.acceptFrame();
  const encoder = await openVideoEncoder(context, new AbortController().signal);
  vi.mocked(startMediaProcess).mock.calls[0]?.[0].onOutput?.(Buffer.from('frame=1\n'));
  await encoder.write(Buffer.alloc(16));
  await encoder.finish();
  await encoder.dispose();
  expect(process.writeInput).toHaveBeenCalledOnce();
  expect(process.dispose).toHaveBeenCalledOnce();
  expect(encoder.failureSignal.aborted).toBe(false);
});
it.each([
  { cause: Error('encode'), hardware: false, code: 'export-failed' },
  { cause: Error('encode'), hardware: true, code: 'hardware-encode-failed' },
  { cause: new MediaProcessError('tool-unavailable'), hardware: false, code: 'tool-unavailable' },
  { cause: new VideoExportError('invalid-frame'), hardware: true, code: 'invalid-frame' },
])('classifies process failures as $code', async ({ cause, hardware, code }) => {
  const process = createProcess();
  process.writeInput.mockRejectedValue(cause);
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const encoder = await openVideoEncoder(createContext(hardware), new AbortController().signal);
  await expect(encoder.write(Buffer.alloc(0))).rejects.toThrow(code);
});
it('detects split and late disk diagnostics independently of the diagnostic prefix cap', async () => {
  const process = createProcess();
  process.finish.mockRejectedValue(Error('exit'));
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const encoder = await openVideoEncoder(createContext(), new AbortController().signal);
  const command = vi.mocked(startMediaProcess).mock.calls[0]?.[0];
  command?.onDiagnostic?.(Buffer.from('x'.repeat(70000) + 'No space '));
  command?.onDiagnostic?.(Buffer.from('left on device'));
  await expect(encoder.finish()).rejects.toThrow('insufficient-space');
});
it('requires hardware/CQP diagnostics after QSV completion', async () => {
  const process = createProcess();
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const encoder = await openVideoEncoder(createContext(true), new AbortController().signal);
  await expect(encoder.finish()).rejects.toThrow('hardware-encode-failed');
  vi.mocked(startMediaProcess).mock.calls[0]?.[0].onDiagnostic?.(
    Buffer.from(
      'hardware accelerated implementation\nRateControlMethod: CQP\nQPI: 18; QPP: 18; QPB: 18\nTargetUsage: 4;',
    ),
  );
  await encoder.finish();
});
it('signals early encoder death even while the producer is stalled', async () => {
  const process = createProcess();
  let rejectFailure: (reason: unknown) => void = (_reason: unknown) => undefined;
  process.completed = new Promise<Buffer>((_resolve, reject) => {
    rejectFailure = reject;
  });
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const encoder = await openVideoEncoder(createContext(), new AbortController().signal);
  rejectFailure(Error('early exit'));
  await Promise.resolve();
  expect(encoder.failureSignal.aborted).toBe(true);
  expect(encoder.failureSignal.reason).toMatchObject({ code: 'export-failed' });
});
it('maps startup failures and gives caller cancellation priority', async () => {
  vi.mocked(startMediaProcess).mockRejectedValue(Error('spawn'));
  await expect(openVideoEncoder(createContext(), new AbortController().signal)).rejects.toThrow(
    'tool-unavailable',
  );
  const controller = new AbortController();
  controller.abort('stop');
  await expect(openVideoEncoder(createContext(), controller.signal)).rejects.toThrow('cancelled');
  const process = createProcess();
  process.finish.mockRejectedValue(Error('killed'));
  vi.mocked(startMediaProcess).mockResolvedValue(process);
  const encoder = await openVideoEncoder(createContext(), controller.signal);
  await expect(encoder.finish()).rejects.toThrow('cancelled');
});

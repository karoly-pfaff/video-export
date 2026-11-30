import { afterEach, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import * as childProcesses from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { runMediaCommand, startMediaProcess } from './mediaProcess.ts';

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof childProcesses>();
  return { ...actual, spawn: vi.fn(actual.spawn) };
});

it('streams diagnostics and propagates diagnostic consumer failures without an orphan child', async () => {
  const diagnostic: Buffer[] = [];
  await runMediaCommand(
    {
      executable: process.execPath,
      args: ['-e', "process.stderr.write('codec evidence')"],
      onDiagnostic: (chunk) => {
        diagnostic.push(chunk);
      },
    },
    new AbortController().signal,
  );
  expect(Buffer.concat(diagnostic).toString()).toBe('codec evidence');
  await expect(
    runMediaCommand(
      {
        executable: process.execPath,
        args: ['-e', "process.stderr.write('bad codec');setInterval(() => {}, 1000)"],
        onDiagnostic: () => {
          throw new Error('diagnostic rejected');
        },
      },
      new AbortController().signal,
    ),
  ).rejects.toThrow('diagnostic rejected');
});

it('streams stdin with an awaited write and observes child exit', async () => {
  const process = await startMediaProcess(
    { executable: globalThis.process.execPath, args: ['-e', 'process.stdin.pipe(process.stdout)'] },
    new AbortController().signal,
  );
  try {
    await process.writeInput(Buffer.from('ordered frames'));
    expect((await process.finish()).toString()).toBe('ordered frames');
  } finally {
    await process.dispose();
  }
});

it('rejects an absent executable and nonzero exits', async () => {
  await expect(
    runMediaCommand(
      { executable: 'particle-score-missing-ffmpeg', args: [] },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: 'tool-unavailable' });
  await expect(
    runMediaCommand(
      { executable: process.execPath, args: ['-e', 'process.exit(2)'] },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: 'process-failed' });
});

it('kills and reaps a hanging child on cancellation', async () => {
  const controller = new AbortController();
  const child = await startMediaProcess(
    { executable: process.execPath, args: ['-e', 'setInterval(() => {}, 1000)'] },
    controller.signal,
  );
  const finished = child.finish();
  controller.abort();
  await expect(finished).rejects.toMatchObject({ code: 'cancelled' });
  await child.dispose();
});

it('bounds collected output and propagates streaming verification failures', async () => {
  await expect(
    runMediaCommand(
      { executable: process.execPath, args: ['-e', 'process.stdout.write(Buffer.alloc(9000000))'] },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: 'invalid-media' });
  await expect(
    runMediaCommand(
      {
        executable: process.execPath,
        args: ['-e', "process.stdout.write('bad image')"],
        onOutput: () => {
          throw new Error('bad marker');
        },
      },
      new AbortController().signal,
    ),
  ).rejects.toThrow('bad marker');
});

it('observes write-after-end pipe errors and reaps a live owned child on disposal', async () => {
  const child = await startMediaProcess(
    { executable: process.execPath, args: ['-e', 'process.stdin.resume()'] },
    new AbortController().signal,
  );
  const completed = child.finish();
  await expect(child.writeInput(Buffer.from('late'))).rejects.toMatchObject({
    code: 'process-failed',
  });
  await completed;
  await child.dispose();
  const hanging = await startMediaProcess(
    { executable: process.execPath, args: ['-e', 'setInterval(()=>{},1000)'] },
    new AbortController().signal,
  );
  await hanging.dispose();
  await expect(hanging.completed).rejects.toMatchObject({ code: 'process-failed' });
});

it('normalizes non-Error exceptions from external diagnostic callbacks', async () => {
  const rejectDiagnostic = (): never => {
    const violation: unknown = 'external non-Error exception';
    throw violation;
  };
  await expect(
    runMediaCommand(
      {
        executable: process.execPath,
        args: ['-e', "process.stderr.write('diagnostic')"],
        onDiagnostic: rejectDiagnostic,
      },
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: 'invalid-media' });
});

afterEach(() => {
  vi.clearAllMocks();
});

function createProcessEvents() {
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(() => true),
    exitCode: null as number | null,
    signalCode: null,
  });
  // Controlled double: only the event/stream surface consumed by this module is implemented.
  vi.mocked(childProcesses.spawn).mockReturnValueOnce(
    child as unknown as ChildProcessWithoutNullStreams,
  );
  return child;
}

it('preserves the first stdout verification failure and stops buffered callbacks after kill', async () => {
  const child = createProcessEvents(),
    first = new Error('frame zero'),
    output = vi.fn(() => {
      throw first;
    }),
    diagnostic = vi.fn();
  const opening = startMediaProcess(
    { executable: 'fixture', args: [], onOutput: output, onDiagnostic: diagnostic },
    new AbortController().signal,
  );
  child.emit('spawn');
  const process = await opening;
  child.stdout.emit('data', Buffer.from('first'));
  child.stdout.emit('data', Buffer.from('buffered'));
  child.stderr.emit('data', Buffer.from('buffered diagnostic'));
  child.emit('error', new Error('late shutdown'));
  child.exitCode = 1;
  child.emit('close', 1);
  await expect(process.completed).rejects.toBe(first);
  expect(output).toHaveBeenCalledOnce();
  expect(diagnostic).not.toHaveBeenCalled();
  expect(child.kill).toHaveBeenCalledOnce();
  await process.dispose();
});
it('retains a diagnostic failure when stdout or process errors arrive later', async () => {
  const child = createProcessEvents(),
    first = new Error('invalid timestamp'),
    output = vi.fn(),
    diagnostic = vi.fn(() => {
      throw first;
    });
  const opening = startMediaProcess(
    { executable: 'fixture', args: [], onOutput: output, onDiagnostic: diagnostic },
    new AbortController().signal,
  );
  child.emit('spawn');
  const process = await opening;
  child.stderr.emit('data', Buffer.from('first'));
  child.stderr.emit('data', Buffer.from('buffered'));
  child.stdout.emit('data', Buffer.from('buffered pixels'));
  child.emit('error', new Error('late shutdown'));
  child.exitCode = 1;
  child.emit('close', 1);
  await expect(process.completed).rejects.toBe(first);
  expect(diagnostic).toHaveBeenCalledOnce();
  expect(output).not.toHaveBeenCalled();
  await process.dispose();
});

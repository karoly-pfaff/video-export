import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { MediaProcessError } from './MediaProcessError.ts';

export interface MediaCommand {
  readonly executable: string;
  readonly args: readonly string[];
  readonly onOutput?: (chunk: Buffer) => void;
  readonly onDiagnostic?: (chunk: Buffer) => void;
}

export interface MediaProcess {
  readonly completed: Promise<Buffer>;
  readonly writeInput: (bytes: Uint8Array) => Promise<void>;
  readonly finish: () => Promise<Buffer>;
  readonly dispose: () => Promise<void>;
}

interface ProcessState {
  failure: Error | undefined;
}

export async function startMediaProcess(
  command: MediaCommand,
  signal: AbortSignal,
): Promise<MediaProcess> {
  signal.throwIfAborted();
  const child = spawn(command.executable, [...command.args], {
    windowsHide: true,
    shell: false,
    signal,
    killSignal: 'SIGKILL',
  });
  const completion = observeMediaProcess(child, { command, signal });

  // A process may fail while its caller is capturing the next GPU frame.
  void completion.catch(() => undefined);
  await awaitProcessSpawn(child);
  return ownMediaProcess(child, completion);
}

function awaitProcessSpawn(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', () => {
      reject(new MediaProcessError('tool-unavailable'));
    });
  });
}

function observeMediaProcess(
  child: ChildProcessWithoutNullStreams,
  context: {
    readonly command: MediaCommand;
    readonly signal: AbortSignal;
  },
): Promise<Buffer> {
  // Buffered stdout/stderr may arrive after kill; preserve the first terminal failure.
  const state: ProcessState = { failure: undefined };
  const output = createMediaOutput(context.command.onOutput);
  if (context.command.onDiagnostic) {
    const acceptDiagnostic = context.command.onDiagnostic;
    child.stderr.on('data', (chunk: Buffer) => {
      state.failure ??= collectMediaOutput(child, acceptDiagnostic, chunk);
    });
  } else child.stderr.resume();
  child.stdin.on('error', () => undefined);
  child.stdout.on('data', (chunk: Buffer) => {
    state.failure ??= collectMediaOutput(child, output.acceptChunk, chunk);
  });
  return new Promise((resolve, reject) => {
    child.on('error', () => {
      state.failure ??= new MediaProcessError('process-failed');
    });
    child.once('close', (code) => {
      const failure = processFailure({ signal: context.signal, state }, code);
      if (failure) reject(failure);
      else resolve(output.finish());
    });
  });
}

function processFailure(
  context: { readonly signal: AbortSignal; readonly state: ProcessState },
  code: number | null,
): Error | undefined {
  if (context.signal.aborted) return new MediaProcessError('cancelled');
  if (context.state.failure) return context.state.failure;
  if (code !== 0) return new MediaProcessError('process-failed');
  return undefined;
}

function collectMediaOutput(
  child: ChildProcessWithoutNullStreams,
  acceptChunk: (chunk: Buffer) => void,
  chunk: Buffer,
): Error | undefined {
  try {
    acceptChunk(chunk);
    return undefined;
  } catch (error) {
    child.kill('SIGKILL');
    return error instanceof Error ? error : new MediaProcessError('invalid-media');
  }
}

function createMediaOutput(onOutput: MediaCommand['onOutput']) {
  const chunks: Buffer[] = [];
  let bytes = 0;
  return {
    acceptChunk: (chunk: Buffer) => {
      if (onOutput) {
        onOutput(chunk);
        return;
      }
      bytes += chunk.length;
      if (bytes > 8_388_608) throw new MediaProcessError('invalid-media');
      chunks.push(chunk);
    },
    finish: () => Buffer.concat(chunks),
  };
}

function ownMediaProcess(
  child: ChildProcessWithoutNullStreams,
  completion: Promise<Buffer>,
): MediaProcess {
  return {
    completed: completion,
    writeInput: (bytes) =>
      new Promise((resolve, reject) => {
        child.stdin.write(bytes, (error) => {
          if (error) reject(new MediaProcessError('process-failed'));
          else resolve();
        });
      }),
    finish: () => {
      child.stdin.end();
      return completion;
    },
    dispose: async () => {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      await completion.catch(() => undefined);
    },
  };
}

export async function runMediaCommand(command: MediaCommand, signal: AbortSignal): Promise<Buffer> {
  const process = await startMediaProcess(command, signal);
  try {
    return await process.finish();
  } finally {
    await process.dispose();
  }
}

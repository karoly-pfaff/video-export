/** Structural cancellation port usable by browser and Node consumers without DOM dependencies. */
export interface CancellationSignal {
  readonly aborted: boolean;
  readonly reason: unknown;
  readonly addEventListener: (
    type: 'abort',
    listener: () => void,
    options: { readonly once: boolean },
  ) => void;
  readonly removeEventListener: (type: 'abort', listener: () => void) => void;
}

export async function awaitAbortable<T>(
  operation: Promise<T>,
  signal: CancellationSignal,
  createAbortError: (reason: unknown) => Error,
): Promise<T> {
  let rejectAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError(signal.reason));
      return;
    }
    rejectAbort = () => {
      reject(createAbortError(signal.reason));
    };
    signal.addEventListener('abort', rejectAbort, { once: true });
  });

  try {
    return await Promise.race([aborted, operation]);
  } finally {
    if (rejectAbort) signal.removeEventListener('abort', rejectAbort);
  }
}

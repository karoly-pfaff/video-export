import { expect, it, vi } from 'vitest';
import { awaitAbortable } from './awaitAbortable.ts';

it('returns settled results and removes the temporary abort listener', async () => {
  const signal = new AbortController().signal;
  const remove = vi.spyOn(signal, 'removeEventListener');
  await expect(awaitAbortable(Promise.resolve(7), signal, () => Error('abort'))).resolves.toBe(7);
  expect(remove).toHaveBeenCalledOnce();
});
it('rejects pre-aborted and subsequently aborted operations while observing late failures', async () => {
  const controller = new AbortController();
  const pending = awaitAbortable(new Promise(() => undefined), controller.signal, (reason) =>
    Error(String(reason)),
  );
  controller.abort('stop');
  await expect(pending).rejects.toThrow('stop');
  await expect(
    awaitAbortable(Promise.reject(Error('late')), controller.signal, () =>
      Error('already stopped'),
    ),
  ).rejects.toThrow('already stopped');
});

import { beforeEach, expect, it, vi } from 'vitest';
import { stat } from 'node:fs/promises';
import { verifyStagedOutput } from './verifyStagedOutput.ts';
import { readMediaProbe } from '../tools/runToolCommand.ts';
import { createProbe } from '../../tests/fixtures/createProbe.test-support.ts';
import {
  createSelection,
  createSelectionContext,
} from '../../tests/fixtures/createEncodingContext.test-support.ts';
import { createProgressReporter } from '../progress/createProgressReporter.ts';
import { VideoExportError } from '../VideoExportError.ts';

vi.mock('node:fs/promises', () => ({ stat: vi.fn() }));
vi.mock('../tools/runToolCommand.ts', () => ({ readMediaProbe: vi.fn() }));

function context() {
  const base = createSelectionContext();
  return {
    ...base,
    progress: createProgressReporter(1),
    staging: {
      videoPath: 'staged.mp4',
      probePath: 'probe.mp4',
      publish: vi.fn(),
      dispose: vi.fn(),
    },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(stat).mockResolvedValue({ size: 123, isFile: () => true } as Awaited<
    ReturnType<typeof stat>
  >);
  vi.mocked(readMediaProbe).mockReturnValue(
    Promise.resolve(createProbe(createSelectionContext().request)),
  );
});
it('returns immutable observed metadata after verifying the actual file', async () => {
  const result = await verifyStagedOutput(
    context(),
    createSelection(),
    new AbortController().signal,
  );
  expect(result.byteLength).toBe(123);
  expect(Object.isFrozen(result)).toBe(true);
});
it.each([
  { size: 0, isFile: () => true },
  { size: 12, isFile: () => false },
])('rejects empty or non-file staged outputs', async (file) => {
  vi.mocked(stat).mockResolvedValue(file as Awaited<ReturnType<typeof stat>>);
  await expect(
    verifyStagedOutput(context(), createSelection(), new AbortController().signal),
  ).rejects.toThrow('verification-failed');
});
it('normalizes unknown verification failures and preserves public errors', async () => {
  vi.mocked(readMediaProbe).mockRejectedValue(Error('ffprobe failed'));
  await expect(
    verifyStagedOutput(context(), createSelection(), new AbortController().signal),
  ).rejects.toThrow('verification-failed');
  vi.mocked(readMediaProbe).mockRejectedValue(new VideoExportError('cancelled'));
  await expect(
    verifyStagedOutput(context(), createSelection(), new AbortController().signal),
  ).rejects.toThrow('cancelled');
});

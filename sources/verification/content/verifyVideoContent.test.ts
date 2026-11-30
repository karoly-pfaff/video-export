import { beforeEach, expect, it, vi } from 'vitest';
import { verifyVideoContent } from './verifyVideoContent.ts';
import { runToolCommand } from '../../tools/runToolCommand.ts';
import { readVerificationRequest } from '../../validation/readVerificationRequest.ts';
import { createVerificationRequest } from '../../../tests/fixtures/createVerificationRequest.test-support.ts';
import { createDecodedDiagnostics } from '../../../tests/fixtures/verificationDecode.test-support.ts';

vi.mock('../../tools/runToolCommand.ts', () => ({ runToolCommand: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
});

it('streams RGB and every original timestamp from exactly one bounded video decode', async () => {
  vi.mocked(runToolCommand).mockImplementation((command) => {
    command.onDiagnostic?.(Buffer.from(createDecodedDiagnostics()));
    command.onOutput?.(Buffer.alloc(30 * 432, 100));
    return Promise.resolve(Buffer.alloc(0));
  });
  const result = await verifyVideoContent(
    readVerificationRequest(createVerificationRequest()),
    new AbortController().signal,
  );
  expect(result).toMatchObject({ verifiedFrames: 30, maximumImageError: 0 });
  expect(runToolCommand).toHaveBeenCalledTimes(1);
  const args = vi.mocked(runToolCommand).mock.calls[0]?.[0].args;
  expect(args).toEqual(
    expect.arrayContaining([
      '-copyts',
      '-threads:v',
      '2',
      '-fps_mode',
      'passthrough',
      'showinfo@verification=checksum=0,scale=16:9:flags=area',
    ]),
  );
  expect(args).not.toContain('-r');
});

it.each([
  {
    label: 'missing image',
    bytes: Buffer.alloc(29 * 432, 100),
    diagnostics: createDecodedDiagnostics(),
  },
  {
    label: 'extra image byte',
    bytes: Buffer.alloc(30 * 432 + 1, 100),
    diagnostics: createDecodedDiagnostics(),
  },
  { label: 'black image', bytes: Buffer.alloc(30 * 432), diagnostics: createDecodedDiagnostics() },
  {
    label: 'wrong image',
    bytes: Buffer.alloc(30 * 432, 120),
    diagnostics: createDecodedDiagnostics(),
  },
  { label: 'missing timestamps', bytes: Buffer.alloc(30 * 432, 100), diagnostics: '' },
  {
    label: 'extra timestamp',
    bytes: Buffer.alloc(30 * 432, 100),
    diagnostics: createDecodedDiagnostics(31),
  },
])('rejects $label even when the other output is complete', async ({ bytes, diagnostics }) => {
  vi.mocked(runToolCommand).mockImplementation((command) => {
    command.onDiagnostic?.(Buffer.from(diagnostics));
    command.onOutput?.(bytes);
    return Promise.resolve(Buffer.alloc(0));
  });
  await expect(
    verifyVideoContent(
      readVerificationRequest(createVerificationRequest()),
      new AbortController().signal,
    ),
  ).rejects.toThrow();
});

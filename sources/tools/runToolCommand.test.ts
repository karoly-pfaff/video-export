import { beforeEach, expect, it, vi } from 'vitest';
import { runToolCommand, readMediaProbe, readAudioMetadata } from './runToolCommand.ts';
import { runMediaCommand } from '../processes/mediaProcess.ts';
import { MediaProcessError } from '../processes/MediaProcessError.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';

vi.mock('../processes/mediaProcess.ts', () => ({ runMediaCommand: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
});
it('uses separated command tokens and parses probe JSON as unknown at its boundary', async () => {
  const tools = createVideoRequest().tools,
    signal = new AbortController().signal;
  vi.mocked(runMediaCommand).mockResolvedValue(Buffer.from('{"streams":[]}'));
  expect(await readMediaProbe(tools, createVideoRequest().outputPath, signal)).toEqual({
    streams: [],
  });
  expect(vi.mocked(runMediaCommand).mock.calls[0]?.[0].args).toContain('-count_frames');
  vi.mocked(runMediaCommand).mockResolvedValueOnce(Buffer.from('bad JSON'));
  await expect(readMediaProbe(tools, createVideoRequest().outputPath, signal)).rejects.toThrow(
    'verification-failed',
  );
});
it('classifies unavailable tools and caller cancellation while retaining other execution failures', async () => {
  const command = { executable: createVideoRequest().tools.ffmpeg, args: ['-version'] },
    controller = new AbortController();
  vi.mocked(runMediaCommand).mockRejectedValueOnce(new MediaProcessError('tool-unavailable'));
  await expect(runToolCommand(command, controller.signal)).rejects.toThrow('tool-unavailable');
  const failure = Error('process');
  vi.mocked(runMediaCommand).mockRejectedValueOnce(failure);
  await expect(runToolCommand(command, controller.signal)).rejects.toBe(failure);
  controller.abort();
  vi.mocked(runMediaCommand).mockRejectedValueOnce(failure);
  await expect(runToolCommand(command, controller.signal)).rejects.toThrow('cancelled');
});

it('requests audio duration metadata without counting frames and retains output frame counting', async () => {
  vi.mocked(runMediaCommand).mockResolvedValue(Buffer.from('{"streams":[]}'));
  const request = createVideoRequest(),
    signal = new AbortController().signal;
  await readAudioMetadata(request.tools, request.outputPath, signal);
  expect(vi.mocked(runMediaCommand).mock.calls[0]?.[0].args).not.toContain('-count_frames');
  await readMediaProbe(request.tools, request.outputPath, signal);
  expect(vi.mocked(runMediaCommand).mock.calls[1]?.[0].args).toContain('-count_frames');
});

import { createHash } from 'node:crypto';
import type { ToolIdentity } from '../contracts/videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';

export function readToolIdentity(output: Buffer): ToolIdentity {
  const text = output.toString('utf8'),
    version = text.split(/\r?\n/)[0];
  if (!version || !/^ff(?:mpeg|probe) version /.test(version))
    throw new VideoExportError('tool-unavailable');
  const configuration = text.split(/\r?\n/).find((line) => line.startsWith('configuration:')) ?? '';
  return Object.freeze({
    version,
    configuration,
    sha256: createHash('sha256').update(output).digest('hex'),
  });
}

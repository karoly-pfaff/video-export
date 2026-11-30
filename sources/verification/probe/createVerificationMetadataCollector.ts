import { createBoundedLineCollector } from '../lines/createBoundedLineCollector.ts';
import { VideoExportError } from '../../VideoExportError.ts';

export interface VerificationMetadata {
  readonly streams: Record<string, string | number>[];
  readonly format: Record<string, string>;
}

interface MetadataState {
  readonly streams: Record<string, string | number>[];
  format: Record<string, string>;
}

export function createVerificationMetadataCollector(): {
  readonly acceptChunk: (chunk: Buffer) => void;
  readonly finish: () => VerificationMetadata;
} {
  const state: MetadataState = { streams: [], format: {} };
  const lines = createBoundedLineCollector((line) => {
    acceptMetadataLine(state, line);
  });
  return {
    acceptChunk: lines.acceptChunk,
    finish: () => {
      lines.finish();
      return { streams: state.streams, format: state.format };
    },
  };
}

function acceptMetadataLine(target: MetadataState, line: string): void {
  const [section, ...fields] = line.trim().split('|');
  if (!section) return;
  const values = Object.fromEntries(fields.filter(Boolean).map(readMetadataField));
  acceptMetadataSection(target, section, values);
}

function acceptMetadataSection(
  target: MetadataState,
  section: string,
  values: Record<string, string>,
): void {
  const state = target;
  if (section === 'format') {
    state.format = values;
    return;
  }
  if (section !== 'stream' || state.streams.length >= 2)
    throw new VideoExportError('verification-failed');
  state.streams.push(
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [
        key,
        ['width', 'height', 'channels'].includes(key) ? Number(value) : value,
      ]),
    ),
  );
}

function readMetadataField(field: string): [string, string] {
  const fields = field.split('=');
  if (fields.length !== 2 || !fields[0] || fields[1] === undefined)
    throw new VideoExportError('verification-failed');
  return [fields[0], fields[1]];
}

import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import type { EncoderCapabilities } from '../contracts/videoTypes.ts';
import type { OutputStaging } from '../output/createOutputStaging.ts';
import type { ProgressReporter } from '../progress/createProgressReporter.ts';

export interface ExportContext {
  readonly request: ValidatedRequest;
  readonly capabilities: EncoderCapabilities;
  readonly staging: OutputStaging;
  readonly progress: ProgressReporter;
}

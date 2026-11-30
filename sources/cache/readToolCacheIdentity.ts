import { realpath, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import type { MediaTools, ToolIdentity } from '../contracts/videoTypes.ts';

export async function readToolCacheIdentity(
  tools: MediaTools,
  versions: { readonly ffmpeg: ToolIdentity; readonly ffprobe: ToolIdentity },
): Promise<string | undefined> {
  const ffmpeg = await readFileIdentity(tools.ffmpeg),
    ffprobe = await readFileIdentity(tools.ffprobe);
  if (ffmpeg === undefined || ffprobe === undefined) return undefined;
  return createHash('sha256')
    .update(JSON.stringify([ffmpeg, ffprobe, versions.ffmpeg.sha256, versions.ffprobe.sha256]))
    .digest('hex');
}

async function readFileIdentity(file: string): Promise<string | undefined> {
  try {
    const path = await realpath(file);
    const metadata = await stat(path, { bigint: true });
    if (!metadata.isFile()) return undefined;
    return JSON.stringify([
      path,
      metadata.dev.toString(),
      metadata.ino.toString(),
      metadata.size.toString(),
      metadata.mtimeNs.toString(),
      metadata.ctimeNs.toString(),
    ]);
  } catch {
    return undefined;
  }
}

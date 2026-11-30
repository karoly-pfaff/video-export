import { PNG } from 'pngjs';
import type { VideoFrame } from '@karoly-pfaff/video-export';

export interface ExampleShape {
  readonly width: number;
  readonly height: number;
  readonly frameCount: number;
}

export async function* createGradientFrames(
  shape: ExampleShape,
  png = false,
): AsyncGenerator<VideoFrame> {
  for (let index = 0; index < shape.frameCount; index++) {
    const pixels = createGradientPixels(shape, index);
    const bytes = png
      ? PNG.sync.write(
          Object.assign(new PNG({ width: shape.width, height: shape.height }), {
            ['data']: pixels,
          }),
        )
      : pixels;
    yield await Promise.resolve({ index, bytes });
  }
}

function createGradientPixels(shape: ExampleShape, index: number): Buffer {
  const pixels = Buffer.alloc(shape.width * shape.height * 4);
  for (let offset = 0; offset < pixels.length; offset += 4)
    writeGradientPixel(pixels, offset, { shape, index });
  return pixels;
}

function writeGradientPixel(
  pixels: Buffer,
  offset: number,
  frame: { shape: ExampleShape; index: number },
): void {
  const target = pixels;
  target[offset] = Math.round((255 * ((offset / 4) % frame.shape.width)) / frame.shape.width);
  target[offset + 1] = Math.round((255 * frame.index) / frame.shape.frameCount);
  target[offset + 2] = 180;
  target[offset + 3] = 192;
}

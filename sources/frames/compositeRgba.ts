export function compositeRgba(
  surface: Buffer,
  background: readonly [number, number, number],
): Buffer {
  for (let offset = 0; offset < surface.length; offset += 4)
    compositePixel(surface, offset, background);
  return surface;
}

function compositePixel(
  surface: Buffer,
  offset: number,
  background: readonly [number, number, number],
): void {
  const opacity = surface.readUInt8(offset + 3);
  if (opacity === 255) return;
  for (const channel of [0, 1, 2] as const)
    surface.writeUInt8(
      Math.round(
        (surface.readUInt8(offset + channel) * opacity) / 255 +
          background[channel] * (1 - opacity / 255),
      ),
      offset + channel,
    );
  surface.writeUInt8(255, offset + 3);
}

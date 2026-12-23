import "server-only";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import UPNG from "upng-js";
import { HttpError } from "./http";

/** Decoded frames sit in memory at 4 bytes a pixel, so a small file can still be huge. */
const MAX_PIXELS = 40_000_000;

/**
 * Discord only animates emotes stored as GIF (or WebP), so an animated PNG is re-encoded
 * as a GIF, frame by frame with its own timings. Transparency is kept as a 1-bit mask,
 * which is all GIF can hold.
 */
export function apngToGif(bytes: Buffer) {
  const img = UPNG.decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  if (img.width * img.height * img.frames.length > MAX_PIXELS) throw new HttpError(422, "Animation is too large to convert");
  const frames = UPNG.toRGBA8(img);
  const gif = GIFEncoder();
  frames.forEach((frame, i) => {
    const rgba = new Uint8Array(frame);
    const palette = quantize(rgba, 256, { format: "rgba4444", oneBitAlpha: true });
    const index = applyPalette(rgba, palette, "rgba4444");
    const transparentIndex = palette.findIndex((c) => c[3] === 0);
    gif.writeFrame(index, img.width, img.height, {
      palette,
      delay: img.frames[i]?.delay ?? 100,
      transparent: transparentIndex >= 0,
      transparentIndex: Math.max(0, transparentIndex),
    });
  });
  gif.finish();
  return Buffer.from(gif.bytes());
}

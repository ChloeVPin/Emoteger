/** Bayer's 4×4 ordered-dither thresholds. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const EDGE = 12;

/**
 * The stand-in for a server without an icon: a gray gradient in dither dots, as an SVG path on a
 * 12×12 grid. The id picks the angle and the balance, so a server keeps its pattern everywhere.
 */
export function ditherPath(id: string) {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  // Mixed once more: neighbouring ids would otherwise land on neighbouring patterns.
  hash = Math.imul(hash ^ (hash >>> 15), 2246822519) >>> 0;
  const angle = ((hash % 16) / 16) * Math.PI * 2;
  const balance = 0.4 + (((hash >>> 8) % 8) / 8) * 0.25;
  let path = "";
  for (let y = 0; y < EDGE; y++) {
    for (let x = 0; x < EDGE; x++) {
      const along = (((x + 0.5) / EDGE - 0.5) * Math.cos(angle) + ((y + 0.5) / EDGE - 0.5) * Math.sin(angle)) * 1.3 + balance;
      if (along > (BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return path;
}

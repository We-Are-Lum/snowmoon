// The flower of light (ep1 Study "Items and tech"): a reference picture drawn in code, not by a model.
// Exactly three large petals evenly spaced (pointing up, down-left, down-right), exactly three small
// petals in the gaps between them (down, up-left, up-right), a ring at the centre, warm light on a plain
// dark ground, 1536x1024, no text. Used as the shape reference for S3 and P11.
//
// Run: npx tsx scripts/groups/iris-flower.ts [out.png|out.webp] [webp quality, default 90]
// (default out: images-out/ep1-items-and-tech/iris-flower.png). The group Version was made with: iris-flower.webp 40
// Written by a coding agent (Claude, Anthropic). DRAFT.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";

export const PARAMS = {
  width: 1536,
  height: 1024,
  large: { inner: 70, outer: 400, width: 150 },
  small: { inner: 70, outer: 215, width: 70 },
  ring: { radius: 52, stroke: 14 },
  ground: "#0d0a08",
  light: "#ffd28a",
  core: "#fff3d6",
} as const;

// One petal pointing straight up from the centre, rotated by `deg` (clockwise on screen).
function petal(p: { inner: number; outer: number; width: number }, deg: number): string {
  const { inner: a, outer: b, width: w } = p;
  const s = a + (b - a) * 0.35;
  const t = a + (b - a) * 0.85;
  const d = [
    `M 0 ${-a}`,
    `C ${w} ${-s} ${w * 0.75} ${-t} 0 ${-b}`,
    `C ${-w * 0.75} ${-t} ${-w} ${-s} 0 ${-a}`,
    "Z",
  ].join(" ");
  return `<path d="${d}" transform="rotate(${deg})"/>`;
}

export function flowerSvg(): string {
  const P = PARAMS;
  const cx = P.width / 2;
  const cy = P.height / 2;
  const large = [0, 120, 240].map((deg) => petal(P.large, deg)).join("");
  const small = [60, 180, 300].map((deg) => petal(P.small, deg)).join("");
  const shape = `${large}${small}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${P.width}" height="${P.height}" viewBox="0 0 ${P.width} ${P.height}">
  <defs>
    <radialGradient id="fill" cx="0" cy="0" r="420" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${P.core}"/>
      <stop offset="0.45" stop-color="${P.light}"/>
      <stop offset="1" stop-color="#e88f3a"/>
    </radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="${P.ground}"/>
  <g transform="translate(${cx} ${cy})">
    <g fill="${P.light}" opacity="0.55" filter="url(#glow)">${shape}</g>
    <g fill="url(#fill)" opacity="0.92" filter="url(#soft)">${shape}</g>
    <circle r="${P.ring.radius}" fill="none" stroke="${P.core}" stroke-width="${P.ring.stroke}" filter="url(#soft)"/>
  </g>
</svg>`;
}

async function main() {
  const out = process.argv[2] ?? "images-out/ep1-items-and-tech/iris-flower.png";
  mkdirSync(dirname(out), { recursive: true });
  const img = sharp(Buffer.from(flowerSvg()));
  const quality = Number(process.argv[3] ?? 90);
  await (out.endsWith(".webp") ? img.webp({ quality }) : img.png()).toFile(out);
  console.log(out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

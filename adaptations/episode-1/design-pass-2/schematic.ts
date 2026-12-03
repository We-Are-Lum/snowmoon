/**
 * DRAFT. The Minpentai arena's fixed schematic (this edition's invention), drawn in code so every picture can follow one
 * layout: a plan from above and a side section. Nate, 2 December 2026: "we need a fixed schematic of the arena, the pods
 * and how they work, so every image stays faithful in perspective… players face outward toward the audience with a
 * concave shell behind them so they can't see each other. Each player's hologram floats above their pod with clear space
 * between them." Coding agent (Claude, Anthropic), 2026-12-02.
 *
 *   npx tsx adaptations/episode-1/design-pass-2/schematic.ts
 * writes images-out/ep1-design-pass-2/schematic/arena-schematic-labelled.png (for people; lettering drawn here, in code)
 * and arena-schematic-ref.png (the same drawing with no lettering at all, sent to the image model as a reference).
 * Not to exact scale. The book has consoles and a large map for the audience (c4-b78 to b80, c4-b114); the pods, the
 * player holograms and the floor hologram are this edition's.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'images-out/ep1-design-pass-2/schematic');
mkdirSync(OUT, { recursive: true });

const W = 1536, H = 1024;
const SHELL = '#c9b89a', SHELL_DARK = '#8f7d60', GLOW = '#ffb84d', HOLO = '#7fd4ff', BOARD = '#4aa8ff', FLOOR = '#34343c', INK = '#222';
const f = (n: number) => n.toFixed(1);

function plan(): string {
  const cx = 360, cy = 520, floorR = 228, tierR = 328;
  const parts: string[] = [];
  // Tiers: rings of seats with the crowd as dots.
  for (let i = 0; i < 5; i++) {
    const r = tierR - i * 20;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 ? '#d6cebd' : '#cbc1ad'}"/>`);
  }
  for (let ring = 0; ring < 4; ring++) {
    const r = floorR + 14 + ring * 22;
    for (let a = 0; a < 360; a += 5 + ring) {
      const t = (a * Math.PI) / 180;
      parts.push(`<circle cx="${f(cx + r * Math.cos(t))}" cy="${f(cy + r * Math.sin(t))}" r="4" fill="#7a6f60"/>`);
    }
  }
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${floorR}" fill="${FLOOR}"/>`);
  // Lit paths from the lift to each pod (diagonals).
  const diag = [45, 135, 225, 315].map((d) => (d * Math.PI) / 180);
  for (const t of diag) parts.push(`<line x1="${cx}" y1="${cy}" x2="${f(cx + 190 * Math.cos(t))}" y2="${f(cy + 190 * Math.sin(t))}" stroke="${GLOW}" stroke-width="5" opacity="0.8"/>`);
  // The game hologram: a square between the pods, hovering just above the floor, see-through.
  const half = 110;
  parts.push(`<rect x="${cx - half}" y="${cy - half}" width="${2 * half}" height="${2 * half}" fill="${BOARD}" fill-opacity="0.28" stroke="${BOARD}" stroke-width="3"/>`);
  for (let g = -half + 22; g < half; g += 22) {
    parts.push(`<line x1="${cx + g}" y1="${cy - half}" x2="${cx + g}" y2="${cy + half}" stroke="${BOARD}" stroke-opacity="0.45" stroke-width="1"/>`);
    parts.push(`<line x1="${cx - half}" y1="${cy + g}" x2="${cx + half}" y2="${cy + g}" stroke="${BOARD}" stroke-opacity="0.45" stroke-width="1"/>`);
  }
  const lands = [[-70, -55, '#ffb347'], [62, -66, '#ff5a5a'], [-62, 62, '#5aa0ff'], [70, 52, '#b56cff'], [5, -10, '#9fe6ff']] as const;
  for (const [dx, dy, c] of lands) parts.push(`<polygon points="${cx + dx},${cy + dy - 18} ${cx + dx + 16},${cy + dy + 10} ${cx + dx - 16},${cy + dy + 10}" fill="${c}" fill-opacity="0.45" stroke="${c}" stroke-width="1.5"/>`);
  // The lift in the middle (down during play).
  parts.push(`<circle cx="${cx}" cy="${cy}" r="38" fill="none" stroke="#e8e0cc" stroke-width="3" stroke-dasharray="7 5"/>`);
  // Pods at the four corners: a C-shaped shell whose open side faces OUT, a seat, the facing arrow, the hologram above.
  for (const t of diag) {
    const px = cx + 190 * Math.cos(t), py = cy + 190 * Math.sin(t);
    const back = t + Math.PI; // the shell's back points to the centre
    const a0 = back - (110 * Math.PI) / 180, a1 = back + (110 * Math.PI) / 180, r = 25;
    parts.push(`<path d="M ${f(px + r * Math.cos(a0))} ${f(py + r * Math.sin(a0))} A ${r} ${r} 0 1 1 ${f(px + r * Math.cos(a1))} ${f(py + r * Math.sin(a1))}" fill="none" stroke="${SHELL}" stroke-width="10" stroke-linecap="round"/>`);
    parts.push(`<circle cx="${f(px)}" cy="${f(py)}" r="9" fill="${SHELL_DARK}"/>`);
    const ax = px + 50 * Math.cos(t), ay = py + 50 * Math.sin(t);
    parts.push(`<line x1="${f(px + 10 * Math.cos(t))}" y1="${f(py + 10 * Math.sin(t))}" x2="${f(ax)}" y2="${f(ay)}" stroke="${GLOW}" stroke-width="4"/>`);
    const l = t + 2.6, rr = t - 2.6;
    parts.push(`<polygon points="${f(ax + 4 * Math.cos(t))},${f(ay + 4 * Math.sin(t))} ${f(ax + 12 * Math.cos(l))},${f(ay + 12 * Math.sin(l))} ${f(ax + 12 * Math.cos(rr))},${f(ay + 12 * Math.sin(rr))}" fill="${GLOW}"/>`);
    parts.push(`<circle cx="${f(px)}" cy="${f(py)}" r="19" fill="${HOLO}" fill-opacity="0.18" stroke="${HOLO}" stroke-width="2.5" stroke-dasharray="5 4"/>`);
  }
  return parts.join('\n');
}

function figure(x: number, ground: number, dir: number): string {
  // A seated person facing dir (-1 left, +1 right): head, torso, thighs, shins; a small console in front.
  const hx = x - dir * 2, hy = ground - 62;
  return [
    `<circle cx="${hx}" cy="${hy}" r="9" fill="${INK}"/>`,
    `<line x1="${hx + dir * 1}" y1="${hy + 9}" x2="${x + dir * 3}" y2="${ground - 30}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    `<line x1="${x + dir * 3}" y1="${ground - 30}" x2="${x + dir * 24}" y2="${ground - 30}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    `<line x1="${x + dir * 24}" y1="${ground - 30}" x2="${x + dir * 26}" y2="${ground - 4}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    `<rect x="${x + dir * 30 - (dir > 0 ? 0 : 6)}" y="${ground - 58}" width="6" height="22" fill="#4aa8ff" fill-opacity="0.8"/>`,
  ].join('\n');
}

function holo(x: number, bottom: number, dir: number): string {
  // A head-and-shoulders hologram, see-through, facing the same way as the player.
  const hx = x, hy = bottom - 52;
  return [
    `<path d="M ${x - 36} ${bottom} Q ${x - 34} ${bottom - 26} ${x - 12} ${bottom - 30} L ${x + 12} ${bottom - 30} Q ${x + 34} ${bottom - 26} ${x + 36} ${bottom} Z" fill="${HOLO}" fill-opacity="0.22" stroke="${HOLO}" stroke-width="2.5" stroke-dasharray="5 4"/>`,
    `<ellipse cx="${hx}" cy="${hy}" rx="17" ry="21" fill="${HOLO}" fill-opacity="0.22" stroke="${HOLO}" stroke-width="2.5" stroke-dasharray="5 4"/>`,
    `<path d="M ${hx + dir * 17} ${hy - 2} l ${dir * 6} 6 l ${-dir * 6} 3" fill="none" stroke="${HOLO}" stroke-width="2"/>`,
  ].join('\n');
}

function pod(x: number, ground: number, dir: number): string {
  // Side view: the shell curves up behind the player (toward the centre) and over the top; open toward the crowd (dir).
  const back = -dir; // the side the shell's back is on
  const top = ground - 118;
  const p = [
    `<rect x="${x - 46}" y="${ground - 8}" width="92" height="8" fill="${SHELL_DARK}"/>`,
    `<path d="M ${x + back * 34} ${ground - 8} C ${x + back * 52} ${ground - 70}, ${x + back * 30} ${top}, ${x - back * 4} ${top} C ${x - back * 26} ${top}, ${x - back * 36} ${top + 14}, ${x - back * 40} ${top + 30}" fill="none" stroke="${SHELL}" stroke-width="11" stroke-linecap="round"/>`,
    `<path d="M ${x + back * 34} ${ground - 8} C ${x + back * 52} ${ground - 70}, ${x + back * 30} ${top}, ${x - back * 4} ${top}" fill="none" stroke="${GLOW}" stroke-width="2.5" opacity="0.9"/>`,
    figure(x, ground - 8, dir),
    holo(x, top - 34, dir),
  ];
  return p.join('\n');
}

function section(): string {
  const ground = 760, x0 = 920, x1 = 1300, cx = (x0 + x1) / 2;
  const parts: string[] = [];
  // Tiers on both sides: a barrier wall, then steps rising high, the crowd on them.
  const tiers = (edge: number, dir: number) => {
    const out: string[] = [];
    out.push(`<rect x="${dir < 0 ? edge - 14 : edge}" y="${ground - 70}" width="14" height="70" fill="#b8ad98"/>`);
    for (let i = 0; i < 6; i++) {
      const sx = edge + dir * (14 + i * 22), sy = ground - 70 - i * 42;
      out.push(`<rect x="${dir < 0 ? sx - 22 : sx}" y="${sy - 42}" width="22" height="${42 + i * 42 + 70}" fill="${i % 2 ? '#d6cebd' : '#cbc1ad'}"/>`);
      out.push(`<circle cx="${sx + dir * 11}" cy="${sy - 56}" r="7" fill="#7a6f60"/><rect x="${sx + dir * 11 - 6}" y="${sy - 49}" width="12" height="9" fill="#7a6f60"/>`);
    }
    return out.join('\n');
  };
  parts.push(tiers(x0 - 50, -1), tiers(x1 + 50, 1));
  parts.push(`<rect x="${x0 - 50}" y="${ground}" width="${x1 - x0 + 100}" height="10" fill="${FLOOR}"/>`);
  // Crowd sightlines down to the game.
  for (const [hx, hy] of [[x0 - 50 - 14 - 5 * 22 - 11, ground - 70 - 5 * 42 - 56], [x1 + 50 + 14 + 5 * 22 + 11, ground - 70 - 5 * 42 - 56], [x0 - 50 - 14 - 2 * 22 - 11, ground - 70 - 2 * 42 - 56]]) {
    parts.push(`<line x1="${hx}" y1="${hy}" x2="${cx}" y2="${ground - 24}" stroke="#7a6f60" stroke-width="1.5" stroke-dasharray="6 5"/>`);
  }
  // The game hologram: a thin glowing slab hovering just above the floor, its lands see-through.
  parts.push(`<rect x="${x0 + 70}" y="${ground - 24}" width="${x1 - x0 - 140}" height="5" fill="${BOARD}" fill-opacity="0.65"/>`);
  for (const [dx, h, c] of [[-120, 26, '#5aa0ff'], [-60, 16, '#ffb347'], [-5, 34, '#9fe6ff'], [55, 20, '#ff5a5a'], [115, 28, '#b56cff']] as const) {
    parts.push(`<polygon points="${cx + dx - 14},${ground - 24} ${cx + dx},${ground - 24 - h} ${cx + dx + 14},${ground - 24}" fill="${c}" fill-opacity="0.4" stroke="${c}" stroke-width="1.5"/>`);
  }
  for (const dx of [-150, 0, 150]) parts.push(`<line x1="${cx + dx}" y1="${ground - 18}" x2="${cx + dx}" y2="${ground}" stroke="${BOARD}" stroke-width="1" stroke-dasharray="2 3"/>`);
  // The two pods at the floor's edges, each open toward its own tiers; the players' sightlines go out to the crowd.
  parts.push(pod(x0 + 10, ground, -1), pod(x1 - 10, ground, 1));
  parts.push(`<line x1="${x0 - 4}" y1="${ground - 72}" x2="${x0 - 120}" y2="${ground - 150}" stroke="${GLOW}" stroke-width="2" stroke-dasharray="3 4"/>`);
  parts.push(`<line x1="${x1 + 4}" y1="${ground - 72}" x2="${x1 + 120}" y2="${ground - 150}" stroke="${GLOW}" stroke-width="2" stroke-dasharray="3 4"/>`);
  return parts.join('\n');
}

const LABEL = (x: number, y: number, s: string, size = 19, anchor = 'start', weight = 'normal') =>
  `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}">${s}</text>`;
const LEAD = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="1.3"/>`;

const MARK = (x: number, y: number, n: number) =>
  `<circle cx="${x}" cy="${y}" r="13" fill="${INK}"/><text x="${x}" y="${y + 6}" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="bold" fill="#fff" text-anchor="middle">${n}</text>`;

function labels(): string {
  const key = (x: number, y: number, icon: string, text: string) => `${icon}${LABEL(x + 36, y + 6, text, 17)}`;
  const px = 70, py = 884;
  return [
    LABEL(40, 56, 'Minpentai arena: plan and side view (this edition’s invention) · DRAFT', 28, 'start', 'bold'),
    LABEL(40, 88, 'One layout for every picture. Not to exact scale. Drawn in code by the coding agent (Claude, by Anthropic), 2 December 2026, from Nate’s notes.', 17),
    LABEL(360, 160, 'From above', 22, 'middle', 'bold'),
    LABEL(1110, 160, 'Side view, through two opposite pods', 22, 'middle', 'bold'),
    // Key for the plan
    key(px, py, `<circle cx="${px + 12}" cy="${py}" r="11" fill="none" stroke="#999" stroke-width="3" stroke-dasharray="5 4"/>`, 'The lift in the middle (down during play)'),
    key(px, py + 28, `<rect x="${px}" y="${py + 18}" width="24" height="20" fill="${BOARD}" fill-opacity="0.35" stroke="${BOARD}" stroke-width="2"/>`, 'The game hologram, between the pods'),
    key(px, py + 56, `<path d="M ${px + 20} ${py + 46} A 11 11 0 1 0 ${px + 20} ${py + 66}" fill="none" stroke="${SHELL}" stroke-width="6"/>`, 'A pod: a shell behind the player, open toward the crowd'),
    key(px, py + 84, `<line x1="${px}" y1="${py + 84}" x2="${px + 22}" y2="${py + 84}" stroke="${GLOW}" stroke-width="4"/>`, 'The way each player faces: out, toward the crowd'),
    key(px, py + 112, `<circle cx="${px + 12}" cy="${py + 112}" r="10" fill="${HOLO}" fill-opacity="0.2" stroke="${HOLO}" stroke-width="2.5" stroke-dasharray="4 3"/>`, 'Each player’s hologram, floating above the pod'),
    // Numbered marks in the side view, and their key
    MARK(735, 388, 1), MARK(992, 560, 2), MARK(1000, 704, 3), MARK(1110, 676, 4),
    MARK(752, 840, 1), LABEL(774, 846, 'The crowd sits high in the tiers, looking down on the game.', 16),
    MARK(752, 872, 2), LABEL(774, 878, 'Each player’s hologram: head and shoulders, floating above the pod with space between.', 16),
    MARK(752, 904, 3), LABEL(774, 910, 'The shell is behind the player: he faces the crowd, and can’t see the game or the others.', 16),
    MARK(752, 936, 4), LABEL(774, 942, 'The game hovers just above the floor between the pods; its lands are slightly see-through.', 16),
  ].join('\n');
}

function svg(withLabels: boolean): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#f4f1ea"/>
${plan()}
${section()}
${withLabels ? labels() : ''}
</svg>`;
}

for (const [name, lab] of [['arena-schematic-labelled', true], ['arena-schematic-ref', false]] as const) {
  const s = svg(lab);
  writeFileSync(path.join(OUT, `${name}.svg`), s);
  await sharp(Buffer.from(s)).png().toFile(path.join(OUT, `${name}.png`));
  console.log(path.relative(ROOT, path.join(OUT, `${name}.png`)));
}

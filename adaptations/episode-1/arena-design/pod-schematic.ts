/**
 * DRAFT. The player pod and the holograms, drawn in code (this edition's invention, built on the book's details):
 * a pod sheet (front, side and top views with the player's space and tools) and a hologram sheet (the player hologram,
 * the teammate hologram, the battlefield hologram). Each comes in two copies: -labelled (lettering drawn here, in code,
 * for people) and -ref (no lettering, sent to the image model). Coding agent (Claude, Anthropic), 2026-12-02 night.
 *
 *   npx tsx adaptations/episode-1/arena-design/pod-schematic.ts
 *
 * From the book: "a giant game console with a chair" (c4-b78); drones scan the player (c4-b81); "A tray slid out from
 * under the game console, offering glasses attached to a long cable… so that the cable would rest behind him" (c4-b82);
 * his symbol "in the corner of his display" (c4-b93); teammates normally speak "by voice chat" (c4-b99).
 * This edition's: the shell, the headset, the hologram emitters and the holograms.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'images-out/ep1-arena-design/schematic');
mkdirSync(OUT, { recursive: true });
const W = 1536, H = 1024, S = 120; // pixels per metre
const SHELL = '#c9b89a', SHELL_IN = '#8f7d60', RIM = '#ffb84d', HOLO = '#7fd4ff', SCREEN = '#4aa8ff', INK = '#222', SKIN = '#c58b5c', JACKET = '#ff9a2e';
const T = (x: number, y: number, s: string, size = 16, anchor = 'start', weight = 'normal') =>
  `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}">${s}</text>`;
const MARK = (x: number, y: number, n: number) => `<circle cx="${x}" cy="${y}" r="12" fill="${INK}"/><text x="${x}" y="${y + 5}" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="bold" fill="#fff" text-anchor="middle">${n}</text>`;
const DIM = (x1: number, y1: number, x2: number, y2: number, s: string, side = 1) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#777" stroke-width="1.2" marker-start="url(#a)" marker-end="url(#a)"/>` +
    `<text x="${mx + (y1 === y2 ? 0 : side * 8)}" y="${my + (y1 === y2 ? -6 : 4)}" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#555" text-anchor="${y1 === y2 ? 'middle' : side > 0 ? 'start' : 'end'}">${s}</text>`;
};
const DEFS = `<defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 2 L5 5 L0 8" fill="none" stroke="#777"/></marker></defs>`;

/** A head-and-shoulders hologram: see-through, glowing, with scan lines; facing: 'front' or 'left'/'right' profile or 'back'. */
function holo(cx: number, bottom: number, w: number, facing: 'front' | 'left' | 'right' | 'back', clipId: string) {
  const hh = w * 0.42, sh = w * 0.34; // head height, shoulders height
  const headCx = cx + (facing === 'left' ? -w * 0.04 : facing === 'right' ? w * 0.04 : 0);
  const outline = `<path d="M ${cx - w / 2} ${bottom} Q ${cx - w / 2 + 4} ${bottom - sh} ${cx - w * 0.16} ${bottom - sh - 6} L ${cx + w * 0.16} ${bottom - sh - 6} Q ${cx + w / 2 - 4} ${bottom - sh} ${cx + w / 2} ${bottom} Z"/>` +
    `<ellipse cx="${headCx}" cy="${bottom - sh - hh * 0.62}" rx="${w * 0.16}" ry="${hh * 0.6}"/>`;
  const lines = Array.from({ length: Math.floor((sh + hh * 1.3) / 6) }, (_, i) => `<line x1="${cx - w / 2}" y1="${bottom - i * 6}" x2="${cx + w / 2}" y2="${bottom - i * 6}" stroke="${HOLO}" stroke-opacity="0.55" stroke-width="1"/>`).join('');
  const face = facing === 'front' ? `<circle cx="${headCx - w * 0.06}" cy="${bottom - sh - hh * 0.7}" r="2.5" fill="${HOLO}"/><circle cx="${headCx + w * 0.06}" cy="${bottom - sh - hh * 0.7}" r="2.5" fill="${HOLO}"/>`
    : facing === 'back' ? '' : `<path d="M ${headCx + (facing === 'left' ? -1 : 1) * w * 0.16} ${bottom - sh - hh * 0.65} l ${(facing === 'left' ? -1 : 1) * 7} 8 l ${(facing === 'left' ? 1 : -1) * 7} 3" fill="none" stroke="${HOLO}" stroke-width="2"/>`;
  return `<clipPath id="${clipId}">${outline}</clipPath><g fill="${HOLO}" fill-opacity="0.2" stroke="${HOLO}" stroke-width="2">${outline}</g><g clip-path="url(#${clipId})">${lines}</g>${face}`;
}

function podFront(cx: number, ground: number, labels: boolean) {
  const w = 2.1 * S, h = 2.8 * S, top = ground - h, open = 0.78;
  const p: string[] = [];
  p.push(`<rect x="${cx - 1.4 * S}" y="${ground - 0.15 * S}" width="${2.8 * S}" height="${0.15 * S}" fill="#6d6253"/>`);
  // The shell seen from the front: its inner back wall shows through the opening.
  p.push(`<path d="M ${cx - w / 2} ${ground - 0.15 * S} C ${cx - w / 2} ${top + h * 0.35}, ${cx - w * 0.3} ${top}, ${cx} ${top} C ${cx + w * 0.3} ${top}, ${cx + w / 2} ${top + h * 0.35}, ${cx + w / 2} ${ground - 0.15 * S} Z" fill="${SHELL}"/>`);
  const ow = w * 0.8, oy = top + h * (1 - open) * 0.95;
  p.push(`<path d="M ${cx - ow / 2} ${ground - 0.15 * S} L ${cx - ow / 2} ${oy + 0.5 * S} Q ${cx - ow / 2} ${oy} ${cx} ${oy} Q ${cx + ow / 2} ${oy} ${cx + ow / 2} ${oy + 0.5 * S} L ${cx + ow / 2} ${ground - 0.15 * S} Z" fill="${SHELL_IN}" stroke="${RIM}" stroke-width="5"/>`);
  // Seat, player (seated, facing us), headset, glasses, console with its screen (back to us), cable, tray.
  const seatTop = ground - 0.5 * S;
  p.push(`<rect x="${cx - 0.38 * S}" y="${oy + 0.35 * S}" width="${0.76 * S}" height="${seatTop - oy - 0.35 * S}" rx="10" fill="#4b4038"/>`);
  p.push(`<rect x="${cx - 0.24 * S}" y="${seatTop - 0.75 * S}" width="${0.48 * S}" height="${0.75 * S}" rx="12" fill="${JACKET}"/>`);
  p.push(`<circle cx="${cx}" cy="${seatTop - 0.92 * S}" r="${0.13 * S}" fill="${SKIN}"/>`);
  p.push(`<rect x="${cx - 0.12 * S}" y="${seatTop - 0.96 * S}" width="${0.24 * S}" height="${0.06 * S}" rx="3" fill="#123" stroke="${SCREEN}" stroke-width="2"/>`);
  p.push(`<path d="M ${cx - 0.14 * S} ${seatTop - 0.98 * S} A ${0.15 * S} ${0.15 * S} 0 0 1 ${cx + 0.14 * S} ${seatTop - 0.98 * S}" fill="none" stroke="#333" stroke-width="4"/><path d="M ${cx - 0.14 * S} ${seatTop - 0.92 * S} q 0 ${0.12 * S} ${0.1 * S} ${0.14 * S}" fill="none" stroke="#333" stroke-width="2.5"/>`);
  p.push(`<path d="M ${cx + 0.12 * S} ${seatTop - 0.9 * S} C ${cx + 0.35 * S} ${seatTop - 0.6 * S}, ${cx + 0.32 * S} ${seatTop - 0.1 * S}, ${cx + 0.2 * S} ${ground - 0.3 * S}" fill="none" stroke="#111" stroke-width="2.5"/>`);
  p.push(`<rect x="${cx - 0.45 * S}" y="${ground - 0.7 * S}" width="${0.9 * S}" height="${0.55 * S}" rx="6" fill="#5c5046"/>`);
  p.push(`<rect x="${cx - 0.42 * S}" y="${ground - 0.95 * S}" width="${0.84 * S}" height="${0.25 * S}" fill="#2c3d55" stroke="${SCREEN}" stroke-width="3"/>`);
  p.push(`<rect x="${cx - 0.3 * S}" y="${ground - 0.32 * S}" width="${0.6 * S}" height="${0.06 * S}" fill="#888"/>`);
  // Emitters: a ring on the shell's top (player hologram), a slot on the console's top edge (teammate hologram).
  p.push(`<ellipse cx="${cx}" cy="${top + 4}" rx="${0.35 * S}" ry="6" fill="${HOLO}" fill-opacity="0.8"/>`);
  p.push(`<rect x="${cx - 0.12 * S}" y="${ground - 0.99 * S}" width="${0.24 * S}" height="5" fill="${HOLO}"/>`);
  // Teammate hologram: a small head above the screen, facing the player (from here, the back of her head).
  p.push(`<ellipse cx="${cx + 0.22 * S}" cy="${ground - 1.1 * S}" rx="${0.07 * S}" ry="${0.09 * S}" fill="#e04bd0" fill-opacity="0.35" stroke="${HOLO}" stroke-width="1.5"/>`);
  // Player hologram above with clear space: head and shoulders, about twice life size, facing the crowd.
  p.push(holo(cx, top - 0.6 * S, 1.9 * S * 0.6, 'front', 'hf'));
  if (labels) {
    p.push(DIM(cx - w / 2 - 30, ground, cx - w / 2 - 30, top, '2.8 m', -1), DIM(cx - w / 2, ground + 28, cx + w / 2, ground + 28, '2.1 m'));
    p.push(DIM(cx + w / 2 + 30, top, cx + w / 2 + 30, top - 0.6 * S, '0.6 m clear', 1));
    p.push(MARK(cx + 0.95 * S, top - 1.0 * S, 1), MARK(cx + 0.55 * S, top + 2, 2), MARK(cx + 0.5 * S, ground - 1.2 * S, 3), MARK(cx - 0.62 * S, ground - 0.85 * S, 4),
      MARK(cx - 0.42 * S, seatTop - 0.98 * S, 5), MARK(cx + 0.42 * S, seatTop - 0.3 * S, 6), MARK(cx - 0.55 * S, ground - 0.29 * S, 7), MARK(cx - w / 2 + 14, top + h * 0.45, 8));
  }
  return p.join('');
}

function podSide(cx: number, ground: number, labels: boolean) {
  // Side view: the crowd is to the LEFT; the middle of the arena (and the game) to the RIGHT, behind the shell.
  const d = 2.3 * S, h = 2.8 * S, top = ground - h;
  const p: string[] = [];
  p.push(`<rect x="${cx - 1.4 * S}" y="${ground - 0.15 * S}" width="${2.8 * S}" height="${0.15 * S}" fill="#6d6253"/>`);
  p.push(`<path d="M ${cx + d / 2} ${ground - 0.15 * S} C ${cx + d / 2 + 10} ${top + h * 0.3}, ${cx + d * 0.25} ${top}, ${cx - d * 0.05} ${top} C ${cx - d * 0.3} ${top}, ${cx - d * 0.45} ${top + h * 0.12}, ${cx - d * 0.48} ${top + h * 0.24}" fill="none" stroke="${SHELL}" stroke-width="16" stroke-linecap="round"/>`);
  p.push(`<path d="M ${cx - d * 0.48} ${top + h * 0.24} L ${cx - d * 0.5} ${top + h * 0.26}" stroke="${RIM}" stroke-width="6" stroke-linecap="round"/>`);
  // Seat (back toward the middle), seated player facing LEFT (the crowd), console and screen in front.
  const seatTop = ground - 0.5 * S, sx = cx + 0.25 * S;
  p.push(`<rect x="${sx}" y="${seatTop - 1.0 * S}" width="${0.16 * S}" height="${1.0 * S}" rx="6" fill="#4b4038"/><rect x="${sx - 0.5 * S}" y="${seatTop}" width="${0.66 * S}" height="${0.12 * S}" fill="#4b4038"/>`);
  p.push(`<path d="M ${sx - 0.05 * S} ${seatTop - 0.05 * S} L ${sx - 0.02 * S} ${seatTop - 0.72 * S}" stroke="${JACKET}" stroke-width="${0.26 * S}" stroke-linecap="round"/>`);
  p.push(`<circle cx="${sx - 0.06 * S}" cy="${seatTop - 0.92 * S}" r="${0.13 * S}" fill="${SKIN}"/>`);
  p.push(`<path d="M ${sx - 0.05 * S} ${seatTop} L ${sx - 0.55 * S} ${seatTop} L ${sx - 0.6 * S} ${ground - 0.18 * S}" fill="none" stroke="#555" stroke-width="${0.14 * S}" stroke-linecap="round"/>`);
  p.push(`<rect x="${sx - 0.2 * S}" y="${seatTop - 0.97 * S}" width="${0.09 * S}" height="${0.05 * S}" fill="#123" stroke="${SCREEN}" stroke-width="2"/>`);
  p.push(`<path d="M ${sx - 0.12 * S} ${seatTop - 0.93 * S} C ${sx + 0.05 * S} ${seatTop - 0.7 * S}, ${sx + 0.12 * S} ${seatTop - 0.2 * S}, ${sx + 0.05 * S} ${ground - 0.35 * S} L ${cx - 0.75 * S} ${ground - 0.32 * S}" fill="none" stroke="#111" stroke-width="2.5"/>`);
  const conX = cx - 0.85 * S;
  p.push(`<rect x="${conX - 0.12 * S}" y="${ground - 0.7 * S}" width="${0.24 * S}" height="${0.55 * S}" fill="#5c5046"/>`);
  p.push(`<line x1="${conX + 0.06 * S}" y1="${ground - 0.7 * S}" x2="${conX - 0.06 * S}" y2="${ground - 0.97 * S}" stroke="${SCREEN}" stroke-width="7"/>`);
  p.push(`<rect x="${conX + 0.12 * S}" y="${ground - 0.34 * S}" width="${0.35 * S}" height="0.05" fill="#888"/><rect x="${conX + 0.12 * S}" y="${ground - 0.36 * S}" width="${0.35 * S}" height="${0.05 * S}" fill="#888"/>`);
  p.push(`<ellipse cx="${conX + 0.02 * S}" cy="${ground - 1.1 * S}" rx="${0.07 * S}" ry="${0.09 * S}" fill="#e04bd0" fill-opacity="0.35" stroke="${HOLO}" stroke-width="1.5"/><path d="M ${conX + 0.09 * S} ${ground - 1.12 * S} l 6 4 l -6 3" fill="none" stroke="${HOLO}" stroke-width="1.5"/>`);
  p.push(`<ellipse cx="${cx - d * 0.05}" cy="${top + 4}" rx="${0.3 * S}" ry="5" fill="${HOLO}" fill-opacity="0.8"/>`);
  p.push(holo(cx - d * 0.05, top - 0.6 * S, 1.9 * S * 0.6 * 0.55, 'left', 'hs'));
  // Sightlines: the player looks out to the crowd; the shell hides the middle.
  p.push(`<line x1="${sx - 0.2 * S}" y1="${seatTop - 0.92 * S}" x2="${cx - 2.0 * S}" y2="${seatTop - 1.4 * S}" stroke="${RIM}" stroke-width="2" stroke-dasharray="4 4"/>`);
  if (labels) {
    p.push(DIM(cx - d / 2, ground + 28, cx + d / 2, ground + 28, '2.3 m'));
    p.push(T(cx - 1.95 * S, ground - 2.0 * S, '← the crowd', 15), T(cx + 1.25 * S, ground - 2.0 * S, 'the middle, the game →', 15));
    p.push(MARK(cx + 0.55 * S, top - 0.95 * S, 1), MARK(cx + 0.45 * S, top + 2, 2), MARK(conX + 0.28 * S, ground - 1.25 * S, 3), MARK(conX - 0.35 * S, ground - 0.85 * S, 4),
      MARK(sx - 0.42 * S, seatTop - 1.05 * S, 5), MARK(sx + 0.3 * S, seatTop - 0.25 * S, 6), MARK(conX + 0.6 * S, ground - 0.2 * S, 7), MARK(cx + d / 2 + 22, top + h * 0.45, 8));
  }
  return p.join('');
}

function podTop(cx: number, cy: number, labels: boolean) {
  // From above: the C of the shell, open toward the crowd (LEFT); seat, player, console; the hologram above (dashed).
  const r = 1.1 * S;
  const p: string[] = [];
  p.push(`<path d="M ${cx - r * Math.cos(1.08)} ${cy - r * Math.sin(1.08)} A ${r} ${r} 0 1 1 ${cx - r * Math.cos(1.08)} ${cy + r * Math.sin(1.08)}" fill="none" stroke="${SHELL}" stroke-width="16" stroke-linecap="round"/>`);
  p.push(`<path d="M ${cx - r * Math.cos(1.08)} ${cy - r * Math.sin(1.08)} A ${r} ${r} 0 1 1 ${cx - r * Math.cos(1.08)} ${cy + r * Math.sin(1.08)}" fill="none" stroke="${RIM}" stroke-width="3" stroke-dasharray="0" opacity="0.6"/>`);
  p.push(`<rect x="${cx + 0.15 * S}" y="${cy - 0.35 * S}" width="${0.3 * S}" height="${0.7 * S}" rx="8" fill="#4b4038"/>`);
  p.push(`<ellipse cx="${cx + 0.05 * S}" cy="${cy}" rx="${0.22 * S}" ry="${0.28 * S}" fill="${JACKET}"/><circle cx="${cx}" cy="${cy}" r="${0.12 * S}" fill="#222"/>`);
  p.push(`<rect x="${cx - 0.7 * S}" y="${cy - 0.42 * S}" width="${0.22 * S}" height="${0.84 * S}" fill="#5c5046"/><line x1="${cx - 0.47 * S}" y1="${cy - 0.4 * S}" x2="${cx - 0.47 * S}" y2="${cy + 0.4 * S}" stroke="${SCREEN}" stroke-width="5"/>`);
  p.push(`<ellipse cx="${cx}" cy="${cy}" rx="${0.75 * S}" ry="${0.6 * S}" fill="${HOLO}" fill-opacity="0.12" stroke="${HOLO}" stroke-width="2.5" stroke-dasharray="6 5"/>`);
  p.push(`<line x1="${cx - 0.2 * S}" y1="${cy}" x2="${cx - 1.6 * S}" y2="${cy}" stroke="${RIM}" stroke-width="4"/><polygon points="${cx - 1.6 * S},${cy} ${cx - 1.5 * S},${cy - 8} ${cx - 1.5 * S},${cy + 8}" fill="${RIM}"/>`);
  if (labels) p.push(T(cx - 1.65 * S, cy - 14, 'the crowd', 14), T(cx + 0.3 * S, cy + 1.3 * S, 'the middle →', 14));
  return p.join('');
}

function podSheet(labels: boolean) {
  const parts = [`<rect width="${W}" height="${H}" fill="#f4f1ea"/>`, DEFS, podFront(330, 820, labels), podSide(860, 820, labels), podTop(1290, 560, labels)];
  if (labels) {
    parts.push(T(40, 48, 'The player pod: front, side and top (this edition’s invention, on the book’s console and chair) · DRAFT', 26, 'start', 'bold'));
    parts.push(T(40, 76, 'Drawn in code by the coding agent (Claude, by Anthropic), 2 December 2026, from Nate’s notes. Measures are a proposal.', 15));
    parts.push(T(330, 130, 'Front (as the crowd sees it)', 19, 'middle', 'bold'), T(860, 130, 'Side', 19, 'middle', 'bold'), T(1290, 380, 'From above', 19, 'middle', 'bold'));
    const key = [
      '1  His hologram: head and shoulders, about twice life size, see-through, copying him live; faces the crowd. (invented)',
      '2  The emitter ring on top of the shell that projects it. (invented)',
      '3  The teammate hologram: a fist-sized head over the screen, facing him; only he sees it. (invented)',
      '4  The console and a low screen tilted up to him, so the crowd still sees his face: “a giant game console with a chair” (c4-b78). He plays through the glasses; the screen repeats his view.',
      '5  Glasses on a long cable (c4-b82) and a headset with a microphone for the team’s voice chat (c4-b99; the headset is invented).',
      '6  The cable runs under and behind his arm so it rests behind him (c4-b82).',
      '7  The tray that slides out from under the console (c4-b82).',
      '8  The shell: behind and over him, open toward the crowd; he can’t see the game or the other players. (invented)',
    ];
    key.forEach((k, i) => parts.push(T(40, 900 + i * 15.5, k, 13.5)));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

function holoSheet(labels: boolean) {
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#1b1b22"/>`, DEFS];
  // Panel 1: the player hologram from the front, the side and the back, over a pod top.
  const base = 560;
  ([['front', 200], ['left', 420], ['back', 640]] as const).forEach(([f, x], i) => {
    parts.push(`<path d="M ${x - 110} ${base + 60} Q ${x} ${base - 10} ${x + 110} ${base + 60} Z" fill="${SHELL}"/><ellipse cx="${x}" cy="${base + 22}" rx="40" ry="5" fill="${HOLO}" fill-opacity="0.8"/>`);
    parts.push(holo(x, base - 50, 200, f, `p${i}`));
  });
  // Panel 2: the teammate hologram over the screen, from behind the player and from the side.
  parts.push(`<rect x="860" y="470" width="220" height="120" fill="#2c3d55" stroke="${SCREEN}" stroke-width="3"/><ellipse cx="970" cy="430" rx="26" ry="32" fill="#e04bd0" fill-opacity="0.3" stroke="${HOLO}" stroke-width="2"/><circle cx="962" cy="424" r="3" fill="${HOLO}"/><circle cx="978" cy="424" r="3" fill="${HOLO}"/>`);
  parts.push(`<circle cx="970" cy="660" r="46" fill="#222"/>`);
  // Panel 3: the battlefield hologram in side view: hovering over the floor, lands see-through.
  const gy = 960;
  parts.push(`<rect x="120" y="${gy}" width="1300" height="14" fill="#3a3a44"/>`);
  parts.push(`<rect x="180" y="${gy - 30}" width="1180" height="5" fill="${SCREEN}" fill-opacity="0.7"/>`);
  for (const [x, hgt, c] of [[260, 40, '#5aa0ff'], [380, 70, '#5aa0ff'], [520, 30, '#b56cff'], [660, 85, '#9fe6ff'], [800, 50, '#ffb347'], [940, 65, '#ff5a5a'], [1080, 40, '#ff5a5a'], [1220, 75, '#b56cff']] as const)
    parts.push(`<polygon points="${x - 40},${gy - 30} ${x},${gy - 30 - hgt} ${x + 40},${gy - 30}" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="2"/>`);
  for (let x = 200; x < 1360; x += 80) parts.push(`<line x1="${x}" y1="${gy}" x2="${x}" y2="${gy - 26}" stroke="${SCREEN}" stroke-opacity="0.35" stroke-width="2"/>`);
  for (const x of [300, 560, 1000]) parts.push(`<circle cx="${x}" cy="${gy - 40}" r="4" fill="#fff"/><line x1="${x - 40}" y1="${gy - 40}" x2="${x}" y2="${gy - 40}" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>`);
  if (labels) {
    const L = (x: number, y: number, s: string, size = 15, a = 'start', w = 'normal') => `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${w}" fill="#eee" text-anchor="${a}">${s}</text>`;
    parts.push(L(40, 48, 'The holograms (this edition’s invention) · DRAFT', 26, 'start', 'bold'));
    parts.push(L(40, 76, 'Drawn in code by the coding agent (Claude, by Anthropic), 2 December 2026, from Nate’s notes.', 15));
    parts.push(L(420, 150, '1. Each player’s hologram, over the pod', 19, 'middle', 'bold'));
    parts.push(L(420, 178, 'Head and shoulders only, about twice life size, see-through with scan lines,', 15, 'middle'), L(420, 198, 'copying the player live (no extra gestures). It faces the way the player faces: out, to the crowd.', 15, 'middle'));
    parts.push(L(420, 222, 'From the front · the side · behind (the far side of the arena sees the back of the head)', 14, 'middle'));
    parts.push(L(970, 150, '2. The teammate hologram', 19, 'middle', 'bold'), L(970, 178, 'A fist-sized head just above the screen,', 15, 'middle'), L(970, 198, 'facing the player; only he sees it.', 15, 'middle'), L(970, 246, 'From behind him we see her face;', 14, 'middle'), L(970, 264, 'from the crowd, the back of her head.', 14, 'middle'));
    parts.push(L(1290, 300, 'The book: teammates talk', 15, 'middle'), L(1290, 320, '“by voice chat” (c4-b99).', 15, 'middle'));
    parts.push(L(770, 700, '3. The battlefield, laid over the floor between the pods (side view)', 19, 'middle', 'bold'));
    parts.push(L(770, 726, 'Hovers about 35 cm above the floor; light rises from the floor beneath it. Raised lands and crystal rocks are see-through.', 15, 'middle'));
    parts.push(L(770, 746, 'Gliders are moving points of light; each player’s colour glows where that player can see (within thirty squares of a symbol, c4-b93).', 15, 'middle'));
    parts.push(L(770, 766, 'The audience sees all of it: “a large detailed map of everything that was happening” (c4-b114); the players see only their own screens.', 15, 'middle'));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

for (const [name, svg] of [['pod-labelled', podSheet(true)], ['pod-ref', podSheet(false)], ['holograms-labelled', holoSheet(true)], ['holograms-ref', holoSheet(false)]] as const) {
  await sharp(Buffer.from(svg)).png().toFile(path.join(OUT, `${name}.png`));
  console.log(name);
}

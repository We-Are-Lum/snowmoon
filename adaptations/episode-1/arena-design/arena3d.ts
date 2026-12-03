/**
 * DRAFT. A grey-box 3D blocking model of the Minpentai arena (this edition's invention), rendered in code from each
 * storyboard shot's camera, so every picture can follow one exact perspective. No model is called; the renders are
 * flat-shaded polygons (painter's algorithm) written as SVG and turned into PNG.
 * Coding agent (Claude, Anthropic), 2026-12-02/03, from Nate's notes.
 *
 *   npx tsx adaptations/episode-1/arena-design/arena3d.ts
 * writes images-out/ep1-arena-design/previs/<shot>.png (no lettering: sent to the image model), <shot>-labelled.png
 * (for people), camera-map.png, and shots.json: for each shot, a description written from the geometry of where each
 * pod stands in the picture and which way it opens, who is where and which way they face or walk (for the prompts).
 *
 * Version 2 (3 December, Nate: the model still turned pods inward, put Zei in the crowd, walked people the wrong way):
 * pod interiors are warm and lit and their openings outlined in glowing orange, backs plain stone; each player and
 * each hologram in that player's own colour, with eyes showing which way it faces; spinning 3D heads at the rise
 * instead of flat cards ("spinning holograms of their heads"); the teammate's hologram tiny, above and to the side of
 * the screen; one fixed game board (home bases, walls of many shapes, rocks, symbols, gliders, a spaceship), the same
 * in every shot. Version 1's renders are kept in images-out/ep1-arena-design/previs-v1/.
 *
 * Measures (metres; README.md): floor radius 16.5; the game 17 x 17, hovering 0.35 above the floor; pods at radius 14 on
 * the diagonals, 2.8 tall, open outward; player holograms head and shoulders from 3.4 m; 12 steep rows of seats rising
 * from 2.4 m to 10.8 m. Corners follow the book's home bases: Zei south-east (bottom right, c4-b94), Bai south-west
 * (bottom left, c4-b94), Dza north-east (c4-b113), Pan north-west (c4-b125).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'images-out/ep1-arena-design/previs');
mkdirSync(OUT, { recursive: true });
const W = 1536, H = 1024;

type V = [number, number, number];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => mul(a, 1 / Math.hypot(...a));
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (az: number): V => [Math.cos(rad(az)), Math.sin(rad(az)), 0];

// ---- The measures ----------------------------------------------------------------------------------------------------
export const M = {
  floorR: 16.5, boardHalf: 8.5, boardZ: 0.35, liftR: 2.2, liftUpZ: 0.6, podR: 14, podW: 1.05, podD: 1.15, podH: 2.8, podOpen: 62,
  holoBottom: 3.4, wallH: 2.4, rows: 12, rowDepth: 0.9, rowRise: 0.7,
};
export const PLAYERS = [
  { name: 'Zei', az: 315, body: '#ff9a2e', hair: '#20202e', team: '#4aa8ff', mate: 'Bai' },
  { name: 'Bai', az: 225, body: '#b8d84a', hair: '#e04bd0', team: '#b56cff', mate: 'Zei' },
  { name: 'Dza', az: 45, body: '#5a7a9a', hair: '#4a3020', team: '#ff5a5a', mate: 'Pan' },
  { name: 'Pan', az: 135, body: '#d8c040', hair: '#6a4020', team: '#ffb347', mate: 'Dza' },
];
type Player = (typeof PLAYERS)[number];
const byName = (n: string) => PLAYERS.find((p) => p.name === n)!;

type Face = { pts: V[]; fill: string; opacity?: number; stroke?: string; sw?: number; layer: number; shade?: boolean; dot?: number; inner?: string; facing?: V };
const quad = (a: V, b: V, c: V, d: V, fill: string, extra: Partial<Face> = {}): Face => ({ pts: [a, b, c, d], fill, layer: 2, shade: true, ...extra });
function box(c: V, sx: number, sy: number, sz: number, fill: string, yaw = 0, extra: Partial<Face> = {}): Face[] {
  const ux = dir(yaw), uy = dir(yaw + 90);
  const p = (i: number, j: number, k: number): V => add(add(add(c, mul(ux, (i - 0.5) * sx)), mul(uy, (j - 0.5) * sy)), [0, 0, k * sz]);
  return [quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), fill, extra), quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), fill, extra),
    quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1), fill, extra), quad(p(1, 1, 0), p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), fill, extra), quad(p(0, 1, 0), p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), fill, extra)];
}
function ellipsoid(c: V, rx: number, ry: number, rz: number, fill: string, yaw = 0, extra: Partial<Face> = {}, n = 10, upperOnly = false): Face[] {
  const ux = dir(yaw), uy = dir(yaw + 90);
  const pt = (th: number, ph: number): V => add(c, add(add(mul(ux, rx * Math.cos(ph) * Math.cos(th)), mul(uy, ry * Math.cos(ph) * Math.sin(th))), [0, 0, rz * Math.sin(ph)]));
  const out: Face[] = [];
  for (let i = 0; i < 2 * n; i++) for (let j = upperOnly ? n / 2 : 0; j < n; j++) {
    const t0 = (i / (2 * n)) * 2 * Math.PI, t1 = ((i + 1) / (2 * n)) * 2 * Math.PI, p0 = -Math.PI / 2 + (j / n) * Math.PI, p1 = -Math.PI / 2 + ((j + 1) / n) * Math.PI;
    out.push(quad(pt(t0, p0), pt(t1, p0), pt(t1, p1), pt(t0, p1), fill, extra));
  }
  return out;
}
const eyes = (head: V, fwd: V, side: V, r: number, colour = '#ffffff'): Face[] =>
  [-1, 1].map((s) => ({ pts: [add(add(head, mul(fwd, r * 0.92)), add(mul(side, s * r * 0.36), [0, 0, r * 0.12]))], fill: colour, layer: 2, dot: r * 0.08, facing: fwd }));
const line = (a: V, b: V, stroke: string, sw = 2, opacity = 1): Face => ({ pts: [a, b], fill: 'none', stroke, sw, layer: 2, opacity });

// ---- The game board: one fixed state, the same in every shot (this edition's; the pieces are the book's) -------------
function board(): Face[] {
  const F: Face[] = [];
  const h = M.boardHalf, z = M.boardZ;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Symbols: each player's home base near its own corner, two more in its own area; Zei has one deep in Dza's (c4-b113).
  const corner = (p: Player, k: number): [number, number] => [Math.cos(rad(p.az)) * k * h, Math.sin(rad(p.az)) * k * h];
  const symbols: { owner: Player; x: number; y: number; home?: boolean }[] = [];
  for (const p of PLAYERS) {
    const [hx, hy] = corner(p, 0.72); symbols.push({ owner: p, x: hx, y: hy, home: true });
    const ux = Math.sign(Math.cos(rad(p.az))), uy = Math.sign(Math.sin(rad(p.az)));
    symbols.push({ owner: p, x: ux * h * 0.28, y: uy * h * 0.62 }, { owner: p, x: ux * h * 0.62, y: uy * h * 0.22 });
  }
  symbols.push({ owner: byName('Zei'), x: h * 0.45, y: h * 0.5 });
  const seen = (x: number, y: number) => symbols.find((s) => Math.hypot(s.x - x, s.y - y) < 3.4)?.owner;
  const n = 16;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x0 = -h + (2 * h * i) / n, x1 = x0 + (2 * h) / n, y0 = -h + (2 * h * j) / n, y1 = y0 + (2 * h) / n;
    const o = seen((x0 + x1) / 2, (y0 + y1) / 2);
    F.push({ pts: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fill: o ? o.team : '#12203a', opacity: o ? 0.42 : 0.4, stroke: '#4aa8ff', sw: 0.5, layer: 2 });
  }
  for (const s of symbols) for (const [dx, dy] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0.2, -0.3]]) F.push({ pts: [[s.x + dx, s.y + dy, z + 0.03]], fill: '#ffffff', layer: 2, dot: 0.09 });
  // Walls of many shapes, standing up from the board, see-through, in their owner's colour.
  const wall = (pts: [number, number][], p: Player, ht = 0.32) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      F.push({ pts: [[ax, ay, z], [bx, by, z], [bx, by, z + ht], [ax, ay, z + ht]], fill: p.team, opacity: 0.6, stroke: p.team, sw: 1.5, layer: 2 });
    }
  };
  for (const s of symbols.filter((q) => q.home)) { // a broken ring round each home base
    const ring: [number, number][] = []; for (let a = 20; a <= 300; a += 40) ring.push([s.x + 1.3 * Math.cos(rad(a)), s.y + 1.3 * Math.sin(rad(a))]);
    wall(ring, s.owner, 0.42);
  }
  for (const p of PLAYERS) {
    const ux = Math.sign(Math.cos(rad(p.az))), uy = Math.sign(Math.sin(rad(p.az)));
    wall([[ux * 2.0, uy * 4.2], [ux * 3.6, uy * 4.2], [ux * 3.6, uy * 5.6]], p); // an L
    wall(Array.from({ length: 6 }, (_, k) => [ux * (5.2 + k * 0.45), uy * (2.6 + (k % 2) * 0.5)] as [number, number]), p); // a zigzag
    wall(Array.from({ length: 6 }, (_, k) => [ux * (1.6 + 1.4 * Math.cos(rad(k * 18))), uy * (1.6 + 1.4 * Math.sin(rad(k * 18)))] as [number, number]), p, 0.26); // an arc
  }
  // Rock formations: clusters of crystals of many sizes.
  for (let k = 0; k < 14; k++) {
    const cx = (rnd() - 0.5) * 2 * h * 0.85, cy = (rnd() - 0.5) * 2 * h * 0.85, m = 3 + Math.floor(rnd() * 4);
    for (let q = 0; q < m; q++) {
      const x = cx + (rnd() - 0.5) * 1.2, y = cy + (rnd() - 0.5) * 1.2, s = 0.15 + rnd() * 0.3, ht = 0.25 + rnd() * 0.55;
      const base: V[] = [[x - s, y - s, z], [x + s, y - s, z], [x + s, y + s, z], [x - s, y + s, z]], top: V = [x + (rnd() - 0.5) * 0.1, y, z + ht];
      for (let e = 0; e < 4; e++) F.push({ pts: [base[e], base[(e + 1) % 4], top], fill: '#bfefff', opacity: 0.45, stroke: '#dff8ff', sw: 0.7, layer: 2, shade: true });
    }
  }
  // Gliders: points of light with short trails; one spaceship from Zei's base toward Pan's (c4-b125).
  for (let k = 0; k < 30; k++) {
    const x = (rnd() - 0.5) * 2 * h * 0.9, y = (rnd() - 0.5) * 2 * h * 0.9, d: V = dir(rnd() * 360);
    F.push(line([x, y, z + 0.12], add([x, y, z + 0.12], mul(d, -0.7)), '#ffffff', 1.5, 0.7), { pts: [[x, y, z + 0.12]], fill: '#ffffff', layer: 2, dot: 0.08 });
  }
  const sc: V = [h * 0.1, -h * 0.1, z + 0.15], sd = norm([-1, 1, 0] as V), sp = mul(sd, 0.6), ss = mul([-sd[1], sd[0], 0] as V, 0.22);
  F.push({ pts: [add(sc, sp), add(sc, ss), add(sc, mul(sp, -1)), add(sc, mul(ss, -1))], fill: '#4aa8ff', opacity: 0.85, stroke: '#ffffff', sw: 1.5, layer: 2 });
  F.push(line(sc, add(sc, mul(sd, -2.4)), '#9fd0ff', 2, 0.6));
  return F;
}

// ---- The arena -------------------------------------------------------------------------------------------------------
type Scene = 'play' | 'rise' | 'walk';
type Cam = { pos: V; target: V; fov: number };
const yawOf = (v: V) => (Math.atan2(v[1], v[0]) * 180) / Math.PI;
function arena(scene: Scene, cam: Cam): Face[] {
  const F: Face[] = [];
  const seg = 72;
  F.push({ pts: Array.from({ length: seg }, (_, i) => [M.floorR * Math.cos((i / seg) * 2 * Math.PI), M.floorR * Math.sin((i / seg) * 2 * Math.PI), 0] as V), fill: '#3a3a44', layer: 0 });
  for (const p of PLAYERS) {
    const u = dir(p.az), w = mul(dir(p.az + 90), 0.18), a = mul(u, M.liftR), b = mul(u, M.podR - 1.3);
    F.push({ pts: [add(a, w), add(b, w), sub(b, w), sub(a, w)], fill: '#ffb84d', layer: 1, opacity: 0.9 });
  }
  const ringPts = (r: number, z: number, n = 36): V[] => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI), z] as V);
  if (scene === 'play') F.push({ pts: ringPts(M.liftR, 0.01), fill: '#55556a', layer: 1 });
  else {
    for (let i = 0; i < 36; i++) {
      const t0 = (i / 36) * 2 * Math.PI, t1 = ((i + 1) / 36) * 2 * Math.PI;
      const a: V = [M.liftR * Math.cos(t0), M.liftR * Math.sin(t0), 0], b: V = [M.liftR * Math.cos(t1), M.liftR * Math.sin(t1), 0];
      F.push(quad(a, b, add(b, [0, 0, M.liftUpZ]), add(a, [0, 0, M.liftUpZ]), '#8a8a96'));
    }
    F.push({ pts: ringPts(M.liftR, M.liftUpZ), fill: '#c8c0b0', layer: 2, stroke: '#ffb84d', sw: 3 });
  }
  // Tiers, the crowd, and the hall's back wall.
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * 2 * Math.PI, t1 = ((i + 1) / seg) * 2 * Math.PI;
    const ring = (r: number, z: number, t: number): V => [r * Math.cos(t), r * Math.sin(t), z];
    F.push(quad(ring(M.floorR, 0, t0), ring(M.floorR, 0, t1), ring(M.floorR, M.wallH, t1), ring(M.floorR, M.wallH, t0), '#8c7f6a'));
    for (let k = 0; k < M.rows; k++) {
      const r0 = M.floorR + k * M.rowDepth, r1 = r0 + M.rowDepth, z = M.wallH + k * M.rowRise;
      F.push(quad(ring(r0, z, t0), ring(r0, z, t1), ring(r1, z, t1), ring(r1, z, t0), k % 2 ? '#cfc5b2' : '#c3b8a2'));
      F.push(quad(ring(r1, z, t0), ring(r1, z, t1), ring(r1, z + M.rowRise, t1), ring(r1, z + M.rowRise, t0), '#a99d86'));
    }
    const R = M.floorR + M.rows * M.rowDepth, z0 = M.wallH + M.rows * M.rowRise;
    F.push(quad(ring(R, z0, t0), ring(R, z0, t1), ring(R, z0 + 5, t1), ring(R, z0 + 5, t0), i % 6 === 0 ? '#5a4a6a' : '#7d705c'));
  }
  for (let k = 0; k < M.rows; k++) {
    const r = M.floorR + k * M.rowDepth + 0.5, z = M.wallH + k * M.rowRise + 1.0, n = Math.floor((2 * Math.PI * r) / 0.6);
    for (let i = 0; i < n; i++) { const t = ((i + (k % 2) * 0.5) / n) * 2 * Math.PI; F.push({ pts: [[r * Math.cos(t), r * Math.sin(t), z]], fill: ['#5d5346', '#6e5a48', '#4d4a52', '#7a6a55'][(i * 7 + k) % 4], layer: 2, dot: 0.17 }); }
  }
  if (scene === 'play') F.push(...board());
  // Pods, players and holograms.
  for (const p of PLAYERS) {
    const c = mul(dir(p.az), M.podR), yaw = p.az, ux = dir(yaw), uy = dir(yaw + 90);
    for (let i = 0; i < 24; i++) {
      const t0 = (i / 24) * 2 * Math.PI, t1 = ((i + 1) / 24) * 2 * Math.PI, r = 1.4;
      F.push(quad(add(c, [r * Math.cos(t0), r * Math.sin(t0), 0]), add(c, [r * Math.cos(t1), r * Math.sin(t1), 0]), add(c, [r * Math.cos(t1), r * Math.sin(t1), 0.15]), add(c, [r * Math.cos(t0), r * Math.sin(t0), 0.15]), '#6d6253'));
    }
    // Shell: plain stone outside; warm and lit inside (seen through the opening); open across the front below the hood.
    const nTh = 24, nPh = 10, hood = 0.78;
    const pt = (th: number, ph: number): V => add(c, add(add(mul(ux, M.podD * Math.cos(ph) * Math.cos(th)), mul(uy, M.podW * Math.cos(ph) * Math.sin(th))), [0, 0, 0.15 + M.podH * Math.sin(ph)]));
    for (let i = 0; i < nTh; i++) for (let j = 0; j < nPh; j++) {
      const th0 = (i / nTh) * 2 * Math.PI, th1 = ((i + 1) / nTh) * 2 * Math.PI, ph0 = (j / nPh) * (Math.PI / 2), ph1 = ((j + 1) / nPh) * (Math.PI / 2);
      const mid = ((th0 + th1) / 2) * (180 / Math.PI), front = Math.min(Math.abs(mid), Math.abs(360 - mid)) < M.podOpen + 8;
      if (front && Math.sin((ph0 + ph1) / 2) < hood) continue;
      F.push(quad(pt(th0, ph0), pt(th1, ph0), pt(th1, ph1), pt(th0, ph1), '#b8b0a2', { inner: '#ffd59a' }));
    }
    // The glowing rim round the opening: both sides and the hood's edge.
    const edge = rad(M.podOpen + 8), phH = Math.asin(hood);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) F.push(line(pt(s * edge, (k / 6) * phH), pt(s * edge, ((k + 1) / 6) * phH), '#ffb84d', 4));
    for (let k = -8; k < 8; k++) F.push(line(pt((k / 8) * edge, phH), pt(((k + 1) / 8) * edge, phH), '#ffb84d', 4));
    // The emitter ring on top, and its beam up to the hologram.
    const top = add(c, [0, 0, 0.15 + M.podH]);
    F.push({ pts: Array.from({ length: 16 }, (_, i) => add(top, [0.35 * Math.cos((i / 16) * 2 * Math.PI), 0.35 * Math.sin((i / 16) * 2 * Math.PI), 0.02])), fill: '#7fd4ff', layer: 2, opacity: 0.95 });
    F.push(line(top, add(top, [0, 0, M.holoBottom - M.podH - 0.15]), '#7fd4ff', 3, 0.45));
    if (scene === 'play') {
      F.push(...box(add(c, mul(ux, -0.38)), 0.22, 0.7, 1.35, '#4b4038', yaw)); // chair back (toward the middle)
      F.push(...box(add(c, mul(ux, -0.08)), 0.55, 0.7, 0.5, '#4b4038', yaw)); // seat
      F.push(...box(add(c, mul(ux, -0.12)), 0.3, 0.42, 1.25, p.body, yaw)); // seated body
      const head = add(c, add(mul(ux, -0.08), [0, 0, 1.43]));
      F.push(...ellipsoid(head, 0.13, 0.12, 0.15, p.hair, yaw, {}, 6), ...eyes(head, ux, uy, 0.13));
      F.push(...box(add(c, mul(ux, 0.5)), 0.22, 0.85, 0.7, '#4b4038', yaw)); // low console
      F.push(quad(add(c, add(mul(ux, 0.4), add(mul(uy, -0.4), [0, 0, 0.7]))), add(c, add(mul(ux, 0.4), add(mul(uy, 0.4), [0, 0, 0.7]))),
        add(c, add(mul(ux, 0.5), add(mul(uy, 0.4), [0, 0, 0.98]))), add(c, add(mul(ux, 0.5), add(mul(uy, -0.4), [0, 0, 0.98]))), '#4aa8ff', { opacity: 0.95 }));
      // The teammate's tiny hologram: above and to the side of the screen, facing the player.
      const mate = byName(p.mate), th = add(c, add(mul(ux, 0.45), add(mul(uy, 0.42), [0, 0, 1.18])));
      F.push(...ellipsoid(th, 0.08, 0.075, 0.095, mate.hair, yaw, { opacity: 0.55, stroke: '#7fd4ff', sw: 0.4 }, 6), ...eyes(th, mul(ux, -1), uy, 0.08, '#e8fbff'));
      // His hologram: a 3D bust, head and shoulders, in his colours, see-through, facing out.
      const hc = add(c, [0, 0, M.holoBottom]);
      F.push(...ellipsoid(hc, 0.32, 0.88, 0.42, '#7fd4ff', yaw, { opacity: 0.3, stroke: '#7fd4ff', sw: 0.4 }, 10, true));
      F.push(...ellipsoid(add(hc, [0, 0, 0.48]), 0.22, 0.2, 0.16, p.body, yaw, { opacity: 0.35 }, 6)); // collar in his colour
      const hh = add(hc, [0, 0, 0.9]);
      F.push(...ellipsoid(hh, 0.36, 0.32, 0.44, '#9fe0ff', yaw, { opacity: 0.32, stroke: '#7fd4ff', sw: 0.4 }, 8));
      F.push(...ellipsoid(add(hh, [0, 0, 0.22]), 0.34, 0.33, 0.26, p.hair, yaw, { opacity: 0.45 }, 8, true)); // hair
      F.push(...eyes(hh, ux, uy, 0.36, '#e8fbff'));
    } else {
      // Before play: a spinning hologram of the player's head above each pod, caught facing the camera.
      const hh = add(c, [0, 0, M.holoBottom + 0.7]), toCam = norm([cam.pos[0] - hh[0], cam.pos[1] - hh[1], 0]), yc = yawOf(toCam);
      F.push(...ellipsoid(hh, 0.55, 0.5, 0.66, '#9fe0ff', yc, { opacity: 0.35, stroke: '#7fd4ff', sw: 0.5 }, 8));
      F.push(...ellipsoid(add(hh, [0, 0, 0.32]), 0.52, 0.52, 0.4, p.hair, yc, { opacity: 0.5 }, 8, true));
      F.push(...eyes(hh, toCam, dir(yc + 90), 0.55, '#e8fbff'));
      F.push({ pts: Array.from({ length: 24 }, (_, i) => add(hh, [0.8 * Math.cos((i / 24) * 2 * Math.PI), 0.8 * Math.sin((i / 24) * 2 * Math.PI), -0.75])), fill: 'none', stroke: '#7fd4ff', sw: 2, layer: 2, opacity: 0.6 });
    }
  }
  // People on the lift (rise) or walking out to their own pods (walk), each in their colours, eyes showing the way they face.
  if (scene !== 'play') {
    for (const p of PLAYERS) {
      const pos = scene === 'rise' ? add(mul(dir(p.az), 0.8), [0, 0, M.liftUpZ]) : mul(dir(p.az), 7.5);
      const fwd = scene === 'rise' ? norm([cam.pos[0] - pos[0], cam.pos[1] - pos[1], 0]) : dir(p.az);
      const yaw = yawOf(fwd);
      F.push(...box(pos, 0.3, 0.45, 1.45, p.body, yaw));
      const head = add(pos, [0, 0, 1.6]);
      F.push(...ellipsoid(head, 0.13, 0.12, 0.15, p.hair, yaw, {}, 6), ...eyes(head, fwd, dir(yaw + 90), 0.13));
    }
  }
  return F;
}

// ---- Rendering -------------------------------------------------------------------------------------------------------
function basis(cam: Cam) { const f = norm(sub(cam.target, cam.pos)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f); return { f, r, u, F: H / 2 / Math.tan(rad(cam.fov) / 2) }; }
function project(cam: Cam, p: V) { const { f, r, u, F } = basis(cam); const d = sub(p, cam.pos); const z = dot(d, f); return { x: W / 2 + (dot(d, r) / z) * F, y: H / 2 - (dot(d, u) / z) * F, z }; }
function render(faces: Face[], cam: Cam): string {
  const { F } = basis(cam), near = 0.3, L = norm([0.35, -0.45, 0.82] as V);
  const items: { depth: number; layer: number; svg: string }[] = [];
  for (const face of faces) {
    const pp = face.pts.map((p) => project(cam, p));
    if (pp.some((q) => q.z < near)) continue;
    if (pp.every((q) => q.x < -200 || q.x > W + 200) || pp.every((q) => q.y < -200 || q.y > H + 200)) continue;
    const depth = pp.reduce((s, q) => s + q.z, 0) / pp.length;
    if (face.dot) {
      if (depth < 3) continue;
      if (face.facing && dot(face.facing, sub(cam.pos, face.pts[0])) < 0) continue; // eyes on the far side of a head
      const rr = Math.min(28, Math.max(0.6, (face.dot / depth) * F));
      items.push({ depth: depth - 0.05, layer: face.layer, svg: `<circle cx="${pp[0].x.toFixed(1)}" cy="${pp[0].y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${face.fill}"/>` });
      continue;
    }
    if (face.pts.length === 2) { items.push({ depth: depth - 0.02, layer: face.layer, svg: `<line x1="${pp[0].x.toFixed(1)}" y1="${pp[0].y.toFixed(1)}" x2="${pp[1].x.toFixed(1)}" y2="${pp[1].y.toFixed(1)}" stroke="${face.stroke}" stroke-width="${face.sw ?? 2}" stroke-linecap="round"${face.opacity !== undefined ? ` stroke-opacity="${face.opacity}"` : ''}/>` }); continue; }
    let fill = face.fill;
    if (face.shade && face.pts.length >= 3) {
      let nrm = norm(cross(sub(face.pts[1], face.pts[0]), sub(face.pts[2], face.pts[0])));
      const centre = mul(face.pts.reduce((s, q) => add(s, q), [0, 0, 0] as V), 1 / face.pts.length);
      const facing = dot(nrm, sub(cam.pos, centre)) > 0;
      if (!facing && face.inner) fill = shadeHex(face.inner, 0.92);
      else { if (!facing) nrm = mul(nrm, -1); fill = shadeHex(face.fill, (facing ? 0.5 : 0.32) + (facing ? 0.5 : 0.25) * Math.max(0, dot(nrm, L))); }
    }
    const d = pp.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ') + ' Z';
    items.push({ depth, layer: face.layer, svg: `<path d="${d}" fill="${fill}"${face.opacity !== undefined ? ` fill-opacity="${face.opacity}"` : ''}${face.stroke ? ` stroke="${face.stroke}" stroke-width="${face.sw ?? 1}"` : ` stroke="${fill}" stroke-width="0.6"`}/>` });
  }
  items.sort((a, b) => (a.layer < 2 || b.layer < 2 ? (a.layer - b.layer) || (b.depth - a.depth) : b.depth - a.depth));
  return items.map((i) => i.svg).join('\n');
}
function shadeHex(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---- The words: where everything is in the picture, from the geometry ---------------------------------------------------
function where(x: number, y: number) {
  const h = x < W * 0.34 ? 'left' : x > W * 0.66 ? 'right' : 'middle', v = y < H * 0.42 ? 'upper' : y > H * 0.68 ? 'lower' : 'middle';
  return v === 'middle' && h === 'middle' ? 'the middle' : v === 'middle' ? `the ${h}` : h === 'middle' ? `the ${v} middle` : `the ${v} ${h}`;
}
function describe(scene: Scene, cam: Cam): string {
  const out: string[] = [];
  if (Math.hypot(cam.pos[0], cam.pos[1]) > M.floorR) out.push(`We are among the crowd, in the tiers, ${cam.pos[2] > 6 ? 'high above' : 'just above'} the floor: the heads in the foreground are spectators; the pods stand on the arena floor below the barrier wall, never among the spectators.`);
  const pods = PLAYERS.map((p) => { const c = mul(dir(p.az), M.podR), s = project(cam, add(c, [0, 0, 1.4])); return { p, c, s, inView: s.z > 0 && s.x > -40 && s.x < W + 40 && s.y > -40 && s.y < H + 40 }; });
  for (const { p, c, s, inView } of pods.sort((a, b) => a.s.x - b.s.x)) {
    if (!inView) continue;
    const toCam = norm([cam.pos[0] - c[0], cam.pos[1] - c[1], 0]), d = dot(dir(p.az), toCam);
    const side = project(cam, add(c, add(mul(dir(p.az), 1.5), [0, 0, 1.4]))).x > s.x ? 'right' : 'left';
    let open: string;
    if (d > 0.35) open = scene === 'play' ? `its opening faces us: we see ${p.name} inside, facing us` : 'its opening faces us: we see into it, empty';
    else if (d < -0.35) open = 'it shows us only its closed, rounded back; its opening faces away from us';
    else open = `we see it from the side: its opening faces to the ${side} of the picture`;
    const holo = scene === 'play'
      ? (d > 0.35 ? `above it, ${p.name}'s hologram faces us` : d < -0.35 ? `above it, we see the back of ${p.name}'s hologram's head` : `above it, ${p.name}'s hologram is seen in profile, facing to the ${side}`)
      : `above it, ${p.name}'s spinning hologram head, facing us`;
    out.push(`At ${where(s.x, s.y)} of the picture: ${p.name}'s pod; ${open}; ${holo}.`);
  }
  if (scene === 'rise') {
    const order = PLAYERS.map((p) => ({ p, x: project(cam, add(add(mul(dir(p.az), 0.8), [0, 0, M.liftUpZ]), [0, 0, 1.2])).x })).sort((a, b) => a.x - b.x);
    out.push(`On the lift, from left to right: ${order.map((o) => o.p.name).join(', ')}, all four facing us.`);
  }
  if (scene === 'walk') {
    for (const p of PLAYERS) {
      const a = project(cam, mul(dir(p.az), 7.5)), b = project(cam, mul(dir(p.az), 9.5));
      const dx = b.x - a.x, dy = b.y - a.y, h = Math.abs(dx) > 8 ? (dx > 0 ? 'right' : 'left') : '', v = Math.abs(dy) > 8 ? (dy > 0 ? 'down' : 'up') : '';
      out.push(`${p.name} walks away from the middle, toward ${where(b.x, b.y)} of the picture (${[v, h].filter(Boolean).join(' and ')}), to ${p.name}'s own pod.`);
    }
  }
  return out.join(' ');
}

// ---- The shots -------------------------------------------------------------------------------------------------------
const at = (az: number, r: number, z: number): V => [r * Math.cos(rad(az)), r * Math.sin(rad(az)), z];
const ZEI = PLAYERS[0], BAI = PLAYERS[1];
const rowAt = (k: number) => ({ r: M.floorR + k * M.rowDepth + 0.45, z: M.wallH + k * M.rowRise + 1.2 });
export const SHOTS: { id: string; what: string; scene: Scene; cam: Cam }[] = [
  { id: 'wide-play', what: 'The arena during play, from the back row of the south tiers (X20)', scene: 'play', cam: { pos: at(270, 27, 12), target: [0, 1.5, 0], fov: 58 } },
  { id: 'wide-rise', what: 'The four rise, from the back row of the south tiers (X22, Q03)', scene: 'rise', cam: { pos: at(270, 27, 12), target: [0, 1.5, 0], fov: 58 } },
  { id: 'rise-low', what: 'The lift rising, from the floor (Q03b)', scene: 'rise', cam: { pos: at(250, 6.5, 0.7), target: [0, 0, 2.2], fov: 62 } },
  { id: 'walk-overhead', what: 'Walking out to the pods, from high above the middle (Q07)', scene: 'walk', cam: { pos: [0, -9, 30], target: [0, 0, 0], fov: 60 } },
  { id: 'zei-pod-front', what: 'Zei in his pod, from the second row in front of it (Q08)', scene: 'play', cam: { pos: at(ZEI.az, rowAt(2).r, rowAt(2).z), target: at(ZEI.az, 14, 2.9), fov: 66 } },
  { id: 'zei-front-row', what: "The game from the eighth row, over Zei's pod (Q10)", scene: 'play', cam: { pos: at(ZEI.az, rowAt(8).r, rowAt(8).z), target: [0, 0, 0.5], fov: 60 } },
  { id: 'bai-pod-front', what: 'Bai in her pod, from the second row in front of it (Q12)', scene: 'play', cam: { pos: at(BAI.az, rowAt(2).r, rowAt(2).z), target: at(BAI.az, 14, 2.9), fov: 66 } },
  { id: 'side-level', what: "Side view at a player's eye level across the floor (checks heights and sizes)", scene: 'play', cam: { pos: at(270, 16.3, 1.6), target: [0, 0, 2.5], fov: 75 } },
];

const label = (s: string) => `<rect x="0" y="0" width="${W}" height="44" fill="#000" fill-opacity="0.6"/><text x="16" y="30" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#fff">${s}</text>`;
const words: Record<string, { what: string; text: string }> = {};
for (const s of SHOTS) {
  const body = render(arena(s.scene, s.cam), s.cam);
  for (const [name, extra] of [[s.id, ''], [`${s.id}-labelled`, label(`${s.id} · ${s.what} · grey-box blocking render v2, this edition's arena · DRAFT`)]] as const) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#1b1b22"/>${body}${extra}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(OUT, `${name}.png`));
  }
  words[s.id] = { what: s.what, text: describe(s.scene, s.cam) };
  console.log('rendered', s.id);
}
writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(words, null, 1) + '\n');

// The camera map: the plan from above with each camera and the way it looks.
{
  const S = 13, cx = W / 2, cy = H / 2 + 20;
  const P = (v: V) => [cx + v[0] * S, cy - v[1] * S];
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#f4f1ea"/>`];
  const outerR = M.floorR + M.rows * M.rowDepth;
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${outerR * S}" fill="#cbc1ad"/><circle cx="${cx}" cy="${cy}" r="${M.floorR * S}" fill="#3a3a44"/>`);
  parts.push(`<rect x="${cx - M.boardHalf * S}" y="${cy - M.boardHalf * S}" width="${2 * M.boardHalf * S}" height="${2 * M.boardHalf * S}" fill="#4aa8ff" fill-opacity="0.3" stroke="#4aa8ff"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${M.liftR * S}" fill="none" stroke="#eee" stroke-dasharray="6 4"/>`);
  for (const p of PLAYERS) {
    const [x, y] = P(mul(dir(p.az), M.podR)); const [ox, oy] = P(mul(dir(p.az), M.podR + 2.6));
    parts.push(`<circle cx="${x}" cy="${y}" r="${1.2 * S}" fill="#d8c7a4"/><line x1="${x}" y1="${y}" x2="${ox}" y2="${oy}" stroke="#ffb84d" stroke-width="4"/>`);
    parts.push(`<text x="${x}" y="${y + 6}" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="bold" text-anchor="middle" fill="#222">${p.name}</text>`);
  }
  SHOTS.forEach((s, i) => {
    const [x, y] = P(s.cam.pos); const f = norm(sub(s.cam.target, s.cam.pos)); const fl = Math.hypot(f[0], f[1]) || 1;
    const [tx, ty] = [x + (f[0] / fl) * 60, y - (f[1] / fl) * 60];
    parts.push(`<line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="#c0392b" stroke-width="3"/><circle cx="${x}" cy="${y}" r="14" fill="#c0392b"/><text x="${x}" y="${y + 6}" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="bold" text-anchor="middle" fill="#fff">${i + 1}</text>`);
    parts.push(`<text x="40" y="${120 + i * 26}" font-family="Helvetica, Arial, sans-serif" font-size="17" fill="#222">${i + 1}. ${s.id}: ${s.what.replace(/'/g, '’')} (height ${s.cam.pos[2].toFixed(1)} m)</text>`);
  });
  parts.push(`<text x="40" y="56" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="bold" fill="#222">Minpentai arena: where each storyboard camera stands (this edition’s invention) · DRAFT</text>`);
  parts.push(`<text x="40" y="86" font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#222">North is up. Orange: the way each pod opens. Red: cameras, with the way they look. Drawn in code by the coding agent (Claude, by Anthropic).</text>`);
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join('')}</svg>`)).png().toFile(path.join(OUT, 'camera-map.png'));
  console.log('rendered camera-map');
}

/**
 * DRAFT. A grey-box 3D blocking model of the Minpentai arena (this edition's invention), rendered in code from each
 * storyboard shot's camera, so every picture can follow one exact perspective: where the pods stand, which way they
 * open, how big a person is beside them, how high the crowd sits, where the holograms float. No model is called; the
 * renders are flat-shaded polygons (painter's algorithm) written as SVG and turned into PNG.
 * Coding agent (Claude, Anthropic), 2026-12-02 night, from Nate's notes ("a longer run with schematics of the arena and
 * working out perspective and a clear design for the pods, player space and tools, and the 3d holograms").
 *
 *   npx tsx adaptations/episode-1/arena-design/arena3d.ts
 * writes images-out/ep1-arena-design/previs/<shot>.png (no lettering: sent to the image model as a reference) and
 * <shot>-labelled.png (with the shot's name, for people), plus camera-map.png (the plan with every camera).
 *
 * Measures (metres; see README.md): floor radius 16.5; the game 17 x 17, hovering 0.35 above the floor; pods at radius
 * 14 on the four diagonals, 2.8 tall, open outward; player holograms head and shoulders, 3.4 to 5.0 above the floor;
 * the crowd in 12 steep rows rising from 2.4 m to 10.8 m (over a thousand people, c4-b78). Players' corners follow their home bases in the book: Zei south-east
 * (bottom right, c4-b94), Bai south-west (bottom left, c4-b94), Dza north-east (c4-b113), Pan north-west (c4-b125).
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
  { name: 'Zei', az: 315, colour: '#ff9a2e', team: '#4aa8ff' },
  { name: 'Bai', az: 225, colour: '#e04bd0', team: '#b56cff' },
  { name: 'Dza', az: 45, colour: '#7a8aa0', team: '#ff5a5a' },
  { name: 'Pan', az: 135, colour: '#d8c040', team: '#ffb347' },
];

type Face = { pts: V[]; fill: string; opacity?: number; stroke?: string; sw?: number; layer: number; shade?: boolean; dot?: number };

function quad(a: V, b: V, c: V, d: V, fill: string, layer = 2, extra: Partial<Face> = {}): Face { return { pts: [a, b, c, d], fill, layer, shade: true, ...extra }; }
function box(c: V, sx: number, sy: number, sz: number, fill: string, yaw = 0, extra: Partial<Face> = {}): Face[] {
  // An axis box centred at c (z from c[2] to c[2]+sz), turned by yaw degrees.
  const ux = dir(yaw), uy = dir(yaw + 90);
  const p = (i: number, j: number, k: number): V => add(add(add(c, mul(ux, (i - 0.5) * sx)), mul(uy, (j - 0.5) * sy)), [0, 0, k * sz]);
  return [
    quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), fill, 2, extra),
    quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), fill, 2, extra),
    quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1), fill, 2, extra),
    quad(p(1, 1, 0), p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), fill, 2, extra),
    quad(p(0, 1, 0), p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), fill, 2, extra),
  ];
}
function ellipsoid(c: V, rx: number, ry: number, rz: number, fill: string, yaw = 0, extra: Partial<Face> = {}, n = 10): Face[] {
  const ux = dir(yaw), uy = dir(yaw + 90);
  const pt = (th: number, ph: number): V => add(c, add(add(mul(ux, rx * Math.cos(ph) * Math.cos(th)), mul(uy, ry * Math.cos(ph) * Math.sin(th))), [0, 0, rz * Math.sin(ph)]));
  const out: Face[] = [];
  for (let i = 0; i < 2 * n; i++) for (let j = 0; j < n; j++) {
    const t0 = (i / (2 * n)) * 2 * Math.PI, t1 = ((i + 1) / (2 * n)) * 2 * Math.PI, p0 = -Math.PI / 2 + (j / n) * Math.PI, p1 = -Math.PI / 2 + ((j + 1) / n) * Math.PI;
    out.push(quad(pt(t0, p0), pt(t1, p0), pt(t1, p1), pt(t0, p1), fill, 2, extra));
  }
  return out;
}

// ---- The arena -------------------------------------------------------------------------------------------------------
type Scene = 'play' | 'rise' | 'walk';
function arena(scene: Scene): Face[] {
  const F: Face[] = [];
  const seg = 72;
  // Floor (layer 0) and the lit paths from the middle to each pod.
  F.push({ pts: Array.from({ length: seg }, (_, i) => [M.floorR * Math.cos((i / seg) * 2 * Math.PI), M.floorR * Math.sin((i / seg) * 2 * Math.PI), 0] as V), fill: '#3a3a44', layer: 0 });
  for (const p of PLAYERS) {
    const u = dir(p.az), w = mul(dir(p.az + 90), 0.18);
    const a = mul(u, M.liftR), b = mul(u, M.podR - 1.3);
    F.push({ pts: [add(a, w), add(b, w), sub(b, w), sub(a, w)], fill: '#ffb84d', layer: 1, opacity: 0.9 });
  }
  // The lift: a ring on the floor when down; a raised drum when up.
  if (scene === 'play') F.push({ pts: Array.from({ length: 36 }, (_, i) => [M.liftR * Math.cos((i / 36) * 2 * Math.PI), M.liftR * Math.sin((i / 36) * 2 * Math.PI), 0.01] as V), fill: '#55556a', layer: 1 });
  else {
    for (let i = 0; i < 36; i++) {
      const t0 = (i / 36) * 2 * Math.PI, t1 = ((i + 1) / 36) * 2 * Math.PI;
      const a: V = [M.liftR * Math.cos(t0), M.liftR * Math.sin(t0), 0], b: V = [M.liftR * Math.cos(t1), M.liftR * Math.sin(t1), 0];
      F.push(quad(a, b, add(b, [0, 0, M.liftUpZ]), add(a, [0, 0, M.liftUpZ]), '#8a8a96'));
    }
    F.push({ pts: Array.from({ length: 36 }, (_, i) => [M.liftR * Math.cos((i / 36) * 2 * Math.PI), M.liftR * Math.sin((i / 36) * 2 * Math.PI), M.liftUpZ] as V), fill: '#c8c0b0', layer: 2, stroke: '#ffb84d', sw: 3 });
  }
  // Tiers: a barrier wall, then rows rising; the crowd as heads.
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * 2 * Math.PI, t1 = ((i + 1) / seg) * 2 * Math.PI;
    const ring = (r: number, z: number, t: number): V => [r * Math.cos(t), r * Math.sin(t), z];
    F.push(quad(ring(M.floorR, 0, t0), ring(M.floorR, 0, t1), ring(M.floorR, M.wallH, t1), ring(M.floorR, M.wallH, t0), '#8c7f6a'));
    for (let k = 0; k < M.rows; k++) {
      const r0 = M.floorR + k * M.rowDepth, r1 = r0 + M.rowDepth, z = M.wallH + k * M.rowRise;
      F.push(quad(ring(r0, z, t0), ring(r0, z, t1), ring(r1, z, t1), ring(r1, z, t0), k % 2 ? '#cfc5b2' : '#c3b8a2'));
      F.push(quad(ring(r1, z, t0), ring(r1, z, t1), ring(r1, z + M.rowRise, t1), ring(r1, z + M.rowRise, t0), '#a99d86'));
    }
  }
  // The hall's back wall above the top row.
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * 2 * Math.PI, t1 = ((i + 1) / seg) * 2 * Math.PI, R = M.floorR + M.rows * M.rowDepth, z0 = M.wallH + M.rows * M.rowRise;
    F.push(quad([R * Math.cos(t0), R * Math.sin(t0), z0], [R * Math.cos(t1), R * Math.sin(t1), z0], [R * Math.cos(t1), R * Math.sin(t1), z0 + 5], [R * Math.cos(t0), R * Math.sin(t0), z0 + 5], i % 6 === 0 ? '#5a4a6a' : '#7d705c'));
  }
  for (let k = 0; k < M.rows; k++) {
    const r = M.floorR + k * M.rowDepth + 0.5, z = M.wallH + k * M.rowRise + 1.0;
    const n = Math.floor((2 * Math.PI * r) / 0.6);
    for (let i = 0; i < n; i++) { const t = ((i + (k % 2) * 0.5) / n) * 2 * Math.PI; F.push({ pts: [[r * Math.cos(t), r * Math.sin(t), z]], fill: ['#5d5346', '#6e5a48', '#4d4a52', '#7a6a55'][(i * 7 + k) % 4], layer: 2, dot: 0.17 }); }
  }
  // The game: a see-through grid hovering above the floor, its lands translucent; only during play.
  if (scene === 'play') {
    const h = M.boardHalf, z = M.boardZ, n = 12;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x0 = -h + (2 * h * i) / n, x1 = -h + (2 * h * (i + 1)) / n, y0 = -h + (2 * h * j) / n, y1 = -h + (2 * h * (j + 1)) / n;
      const owner = PLAYERS.find((p) => Math.sign(Math.cos(rad(p.az))) === Math.sign(x0 + x1) && Math.sign(Math.sin(rad(p.az))) === Math.sign(y0 + y1));
      const lit = Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) > 4.5;
      F.push({ pts: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fill: lit && owner ? owner.team : '#1d3a66', opacity: lit ? 0.45 : 0.35, stroke: '#4aa8ff', sw: 0.6, layer: 2 });
    }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const x = -h + 1 + rnd() * (2 * h - 2), y = -h + 1 + rnd() * (2 * h - 2), s = 0.4 + rnd() * 0.6, ht = 0.3 + rnd() * 0.6;
      const base: V[] = [[x - s, y - s, z], [x + s, y - s, z], [x + s, y + s, z], [x - s, y + s, z]], top: V = [x, y, z + ht];
      for (let k = 0; k < 4; k++) F.push({ pts: [base[k], base[(k + 1) % 4], top], fill: '#9fe6ff', opacity: 0.4, stroke: '#9fe6ff', sw: 0.8, layer: 2, shade: true });
    }
  }
  // Pods, players, holograms or cards.
  for (const p of PLAYERS) {
    const c = mul(dir(p.az), M.podR), yaw = p.az; // local x = outward (the opening), local y = sideways
    const ux = dir(yaw), uy = dir(yaw + 90);
    // Plinth
    for (let i = 0; i < 24; i++) {
      const t0 = (i / 24) * 2 * Math.PI, t1 = ((i + 1) / 24) * 2 * Math.PI, r = 1.4;
      F.push(quad(add(c, [r * Math.cos(t0), r * Math.sin(t0), 0]), add(c, [r * Math.cos(t1), r * Math.sin(t1), 0]), add(c, [r * Math.cos(t1), r * Math.sin(t1), 0.15]), add(c, [r * Math.cos(t0), r * Math.sin(t0), 0.15]), '#6d6253'));
    }
    // Shell: a half-egg, open across the front (the outward side) below the hood.
    const n = 24, m = 10;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const th0 = (i / n) * 2 * Math.PI, th1 = ((i + 1) / n) * 2 * Math.PI, ph0 = (j / m) * (Math.PI / 2), ph1 = ((j + 1) / m) * (Math.PI / 2);
      const mid = ((th0 + th1) / 2) * (180 / Math.PI), front = Math.min(Math.abs(mid), Math.abs(360 - mid)) < M.podOpen + 8;
      const zMid = M.podH * Math.sin((ph0 + ph1) / 2);
      if (front && zMid < M.podH * 0.78) continue; // the opening
      const pt = (th: number, ph: number): V => add(c, add(add(mul(ux, M.podD * Math.cos(ph) * Math.cos(th)), mul(uy, M.podW * Math.cos(ph) * Math.sin(th))), [0, 0, 0.15 + M.podH * Math.sin(ph)]));
      F.push(quad(pt(th0, ph0), pt(th1, ph0), pt(th1, ph1), pt(th0, ph1), '#d8c7a4'));
    }
    // The opening's glowing rim
    const rim: V[] = [];
    for (let k = -8; k <= 8; k++) { const th = rad((k / 8) * (M.podOpen + 8)); const ph = Math.asin(Math.min(1, 0.78)); rim.push(add(c, add(add(mul(ux, M.podD * Math.cos(ph) * Math.cos(th)), mul(uy, M.podW * Math.cos(ph) * Math.sin(th))), [0, 0, 0.15 + M.podH * 0.78]))); }
    for (let k = 0; k < rim.length - 1; k++) F.push({ pts: [rim[k], rim[k + 1]], fill: 'none', stroke: '#ffb84d', sw: 3, layer: 2 });
    if (scene === 'play') {
      // Seat (back toward the middle), the player facing out, the console and its screen in front of him.
      F.push(...box(add(c, mul(ux, -0.35)), 0.25, 0.7, 1.3, '#4b4038', yaw));
      F.push(...box(add(c, mul(ux, -0.05)), 0.55, 0.7, 0.55, '#4b4038', yaw));
      F.push(...box(add(c, mul(ux, -0.1)), 0.32, 0.42, 1.25, p.colour, yaw)); // seated body
      F.push(...ellipsoid(add(c, add(mul(ux, -0.08), [0, 0, 1.45])), 0.13, 0.12, 0.15, p.colour === '#e04bd0' ? '#e04bd0' : '#222', yaw, {}, 6));
      F.push(...box(add(c, mul(ux, 0.55)), 0.2, 0.8, 0.95, '#4b4038', yaw));
      F.push(quad(add(c, add(mul(ux, 0.45), add(mul(uy, -0.38), [0, 0, 0.95]))), add(c, add(mul(ux, 0.45), add(mul(uy, 0.38), [0, 0, 0.95]))), add(c, add(mul(ux, 0.5), add(mul(uy, 0.38), [0, 0, 1.4]))), add(c, add(mul(ux, 0.5), add(mul(uy, -0.38), [0, 0, 1.4]))), '#4aa8ff', 2, { opacity: 0.9 }));
      // His hologram: a head-and-shoulders silhouette, see-through, above the pod with clear space, facing out (a flat
      // bust in the plane across the outward direction; a round 3D lens read as a disc from below, so it is drawn flat).
      const hc = add(c, [0, 0, M.holoBottom]);
      const bust: [number, number][] = [[-0.95, 0], [-0.9, 0.35], [-0.6, 0.6], [-0.22, 0.68], [-0.2, 0.8], [-0.34, 1.05], [-0.36, 1.35], [-0.26, 1.58], [0, 1.66], [0.26, 1.58], [0.36, 1.35], [0.34, 1.05], [0.2, 0.8], [0.22, 0.68], [0.6, 0.6], [0.9, 0.35], [0.95, 0]];
      F.push({ pts: bust.map(([y, z]) => add(hc, add(mul(uy, y), [0, 0, z]))), fill: '#7fd4ff', opacity: 0.32, stroke: '#7fd4ff', sw: 2, layer: 2 });
      F.push({ pts: [add(hc, add(mul(uy, -0.12), [0, 0, 1.3])), add(hc, add(mul(uy, -0.1), [0, 0, 1.33]))], fill: 'none', stroke: '#e8fbff', sw: 3, layer: 2 });
      F.push({ pts: [add(hc, add(mul(uy, 0.1), [0, 0, 1.33])), add(hc, add(mul(uy, 0.12), [0, 0, 1.3]))], fill: 'none', stroke: '#e8fbff', sw: 3, layer: 2 });
    } else {
      // Before play: a flat player card above each pod, facing out.
      const cc = add(c, [0, 0, M.holoBottom]), half = 0.8;
      F.push({ pts: [add(cc, mul(uy, -half)), add(cc, mul(uy, half)), add(add(cc, mul(uy, half)), [0, 0, 2.1]), add(add(cc, mul(uy, -half)), [0, 0, 2.1])], fill: p.team, opacity: 0.45, stroke: '#7fd4ff', sw: 2, layer: 2 });
    }
  }
  // People on the lift (rise) or walking out (walk).
  if (scene !== 'play') {
    PLAYERS.forEach((p, i) => {
      const at = scene === 'rise' ? add(mul(dir(p.az), 0.8), [0, 0, M.liftUpZ]) : mul(dir(p.az), 7.5);
      F.push(...box(at, 0.3, 0.45, 1.45, p.colour, p.az));
      F.push(...ellipsoid(add(at, [0, 0, 1.6]), 0.13, 0.12, 0.15, '#222', p.az, {}, 6));
    });
  }
  return F;
}

// ---- Rendering -------------------------------------------------------------------------------------------------------
type Cam = { pos: V; target: V; fov: number };
function render(faces: Face[], cam: Cam): string {
  const f = norm(sub(cam.target, cam.pos)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
  const F = H / 2 / Math.tan(rad(cam.fov) / 2), near = 0.3;
  const L = norm([0.35, -0.45, 0.82] as V);
  const proj = (p: V) => { const d = sub(p, cam.pos); const z = dot(d, f); return { x: W / 2 + (dot(d, r) / z) * F, y: H / 2 - (dot(d, u) / z) * F, z }; };
  const items: { depth: number; layer: number; svg: string }[] = [];
  for (const face of faces) {
    const pp = face.pts.map(proj);
    if (pp.some((q) => q.z < near)) continue;
    if (pp.every((q) => q.x < -200 || q.x > W + 200) || pp.every((q) => q.y < -200 || q.y > H + 200)) continue;
    const depth = pp.reduce((s, q) => s + q.z, 0) / pp.length;
    let fill = face.fill;
    if (face.dot) { if (depth < 3) continue; const rr = Math.min(28, Math.max(0.6, (face.dot / depth) * F)); items.push({ depth, layer: face.layer, svg: `<circle cx="${pp[0].x.toFixed(1)}" cy="${pp[0].y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${fill}"/>` }); continue; }
    if (face.pts.length === 2) { items.push({ depth, layer: face.layer, svg: `<line x1="${pp[0].x.toFixed(1)}" y1="${pp[0].y.toFixed(1)}" x2="${pp[1].x.toFixed(1)}" y2="${pp[1].y.toFixed(1)}" stroke="${face.stroke}" stroke-width="${face.sw ?? 2}"/>` }); continue; }
    if (face.shade && face.pts.length >= 3) {
      let nrm = norm(cross(sub(face.pts[1], face.pts[0]), sub(face.pts[2], face.pts[0])));
      const centre = mul(face.pts.reduce((s, q) => add(s, q), [0, 0, 0] as V), 1 / face.pts.length);
      const facing = dot(nrm, sub(cam.pos, centre)) > 0;
      if (!facing) nrm = mul(nrm, -1);
      const k = (facing ? 0.5 : 0.32) + (facing ? 0.5 : 0.25) * Math.max(0, dot(nrm, L));
      fill = shadeHex(face.fill, k);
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

// ---- The shots -------------------------------------------------------------------------------------------------------
const at = (az: number, r: number, z: number): V => [r * Math.cos(rad(az)), r * Math.sin(rad(az)), z];
const ZEI = PLAYERS[0], BAI = PLAYERS[1];
export const SHOTS: { id: string; what: string; scene: Scene; cam: Cam }[] = [
  { id: 'wide-play', what: 'The arena during play, from the back row of the south tiers (X20)', scene: 'play', cam: { pos: at(270, 27, 12), target: [0, 1.5, 0], fov: 58 } },
  { id: 'wide-rise', what: 'The four rise, from the back row of the south tiers (X22, Q03)', scene: 'rise', cam: { pos: at(270, 27, 12), target: [0, 1.5, 0], fov: 58 } },
  { id: 'rise-low', what: 'The lift rising, from the floor (Q03b)', scene: 'rise', cam: { pos: at(250, 6.5, 0.7), target: [0, 0, 2.2], fov: 62 } },
  { id: 'walk-overhead', what: 'Walking out to the pods, from high above the middle (Q07)', scene: 'walk', cam: { pos: [0, -9, 30], target: [0, 0, 0], fov: 60 } },
  { id: 'zei-pod-front', what: "Zei in his pod, from the front row in front of it (Q08)", scene: 'play', cam: { pos: at(ZEI.az, 17.6, 3.7), target: at(ZEI.az, 14, 3.1), fov: 64 } },
  { id: 'zei-front-row', what: "The game from the fourth row, over Zei's pod (Q10)", scene: 'play', cam: { pos: at(ZEI.az, 19.6, 5.7), target: [0, 0, 0.5], fov: 60 } },
  { id: 'bai-pod-front', what: "Bai in her pod, from the front row in front of it (Q12)", scene: 'play', cam: { pos: at(BAI.az, 17.6, 3.7), target: at(BAI.az, 14, 3.1), fov: 64 } },
  { id: 'side-level', what: 'Side view at a player\'s eye level across the floor (checks heights and sizes)', scene: 'play', cam: { pos: at(270, 16.3, 1.6), target: [0, 0, 2.5], fov: 75 } },
];

const label = (s: string) => `<rect x="0" y="0" width="${W}" height="44" fill="#000" fill-opacity="0.6"/><text x="16" y="30" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#fff">${s}</text>`;
for (const s of SHOTS) {
  const body = render(arena(s.scene), s.cam);
  for (const [name, extra] of [[s.id, ''], [`${s.id}-labelled`, label(`${s.id} · ${s.what} · grey-box blocking render, this edition's arena · DRAFT`)]] as const) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#1b1b22"/>${body}${extra}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(OUT, `${name}.png`));
  }
  console.log('rendered', s.id);
}

// The camera map: the plan from above with each camera and the way it looks.
{
  const S = 13, cx = W / 2, cy = H / 2 + 20; // pixels per metre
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

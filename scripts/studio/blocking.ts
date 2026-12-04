/**
 * Code-made references: a small grey-box 3D renderer for blocking a set, and words written from its geometry. When an
 * image model can't keep a layout (in the Episode 1 storyboard, pods turned the wrong way and holograms floated over the
 * wrong pods until every picture was drawn over a render like these), render the set from the shot's camera, send the
 * render as Picture 1, and put the words from `facing()` / `where()` in the prompt. No model is called.
 * Studio kit, phase 0 of docs/proposals/working-groups-studio.md; grown from the Minpentai arena's blocking model
 * (adaptations/episode-1/arena-design/arena3d.ts on the storyboard branch). Coding agent (Claude, Anthropic), 2026-12-03.
 *
 * Coordinates are metres: x east, y north, z up. A scene is a list of Faces; `render()` turns it into SVG (painter's
 * algorithm: layers 0 and 1 are the ground and marks on it, drawn first; everything else is sorted far to near).
 * Lessons kept here: show which way a thing opens or faces (a lit inside and a coloured rim; eyes on heads); give each
 * person and each object of theirs one colour; draw holograms and screens as flat or simple shapes, since a round lens
 * came back as a glowing disc; leave crowds out of the render and describe them in words (rows of identical dots came back
 * as a samey crowd).
 */
export type V = [number, number, number];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V): V => mul(a, 1 / Math.hypot(...a));
export const rad = (d: number) => (d * Math.PI) / 180;
/** The horizontal unit vector at an azimuth in degrees (0 = east, 90 = north). */
export const dir = (az: number): V => [Math.cos(rad(az)), Math.sin(rad(az)), 0];
export const yawOf = (v: V) => (Math.atan2(v[1], v[0]) * 180) / Math.PI;

/**
 * One thing to draw: a polygon (3+ points), a line (2 points, `stroke`), or a dot (1 point, `dot` = radius in metres).
 * `inner` colours the back of a face (the inside of a shell seen through its opening); `facing` hides a dot when its
 * direction points away from the camera (eyes on the far side of a head).
 */
export type Face = { pts: V[]; fill: string; opacity?: number; stroke?: string; sw?: number; layer: number; shade?: boolean; dot?: number; inner?: string; facing?: V };
export type Cam = { pos: V; target: V; fov: number };

export const quad = (a: V, b: V, c: V, d: V, fill: string, extra: Partial<Face> = {}): Face => ({ pts: [a, b, c, d], fill, layer: 2, shade: true, ...extra });
export const line = (a: V, b: V, stroke: string, sw = 2, opacity = 1): Face => ({ pts: [a, b], fill: 'none', stroke, sw, layer: 2, opacity });

/** A box standing on `c` (z from c[2] to c[2]+sz), turned by `yaw` degrees. */
export function box(c: V, sx: number, sy: number, sz: number, fill: string, yaw = 0, extra: Partial<Face> = {}): Face[] {
  const ux = dir(yaw), uy = dir(yaw + 90);
  const p = (i: number, j: number, k: number): V => add(add(add(c, mul(ux, (i - 0.5) * sx)), mul(uy, (j - 0.5) * sy)), [0, 0, k * sz]);
  return [quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), fill, extra), quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), fill, extra),
    quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1), fill, extra), quad(p(1, 1, 0), p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), fill, extra), quad(p(0, 1, 0), p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), fill, extra)];
}

/** An ellipsoid centred on `c`; `upperOnly` keeps the top half (a dome). */
export function ellipsoid(c: V, rx: number, ry: number, rz: number, fill: string, yaw = 0, extra: Partial<Face> = {}, n = 10, upperOnly = false): Face[] {
  const ux = dir(yaw), uy = dir(yaw + 90);
  const pt = (th: number, ph: number): V => add(c, add(add(mul(ux, rx * Math.cos(ph) * Math.cos(th)), mul(uy, ry * Math.cos(ph) * Math.sin(th))), [0, 0, rz * Math.sin(ph)]));
  const out: Face[] = [];
  for (let i = 0; i < 2 * n; i++) for (let j = upperOnly ? n / 2 : 0; j < n; j++) {
    const t0 = (i / (2 * n)) * 2 * Math.PI, t1 = ((i + 1) / (2 * n)) * 2 * Math.PI, p0 = -Math.PI / 2 + (j / n) * Math.PI, p1 = -Math.PI / 2 + ((j + 1) / n) * Math.PI;
    out.push(quad(pt(t0, p0), pt(t1, p0), pt(t1, p1), pt(t0, p1), fill, extra));
  }
  return out;
}

/** Two eyes on a head of radius `r`, looking along `fwd`: they show which way a person faces. */
export const eyes = (head: V, fwd: V, side: V, r: number, colour = '#ffffff'): Face[] =>
  [-1, 1].map((s) => ({ pts: [add(add(head, mul(fwd, r * 0.92)), add(mul(side, s * r * 0.36), [0, 0, r * 0.12]))], fill: colour, layer: 2, dot: r * 0.08, facing: fwd }));

/** A flat ring of points (a floor circle, a platform's top). */
export const ring = (c: V, r: number, n = 36): V[] => Array.from({ length: n }, (_, i) => add(c, [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI), 0]));

export function basis(cam: Cam, H: number) { const f = norm(sub(cam.target, cam.pos)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f); return { f, r, u, F: H / 2 / Math.tan(rad(cam.fov) / 2) }; }
/** Where a point lands in a W x H picture (z: its depth along the camera's view; negative means behind the camera). */
export function project(cam: Cam, p: V, W = 1536, H = 1024) { const { f, r, u, F } = basis(cam, H); const d = sub(p, cam.pos); const z = dot(d, f); return { x: W / 2 + (dot(d, r) / z) * F, y: H / 2 - (dot(d, u) / z) * F, z }; }

export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** The scene as SVG elements (without the <svg> wrapper), seen from `cam`. */
export function render(faces: Face[], cam: Cam, W = 1536, H = 1024): string {
  const { F } = basis(cam, H), near = 0.3, L = norm([0.35, -0.45, 0.82] as V);
  const items: { depth: number; layer: number; svg: string }[] = [];
  for (const face of faces) {
    const pp = face.pts.map((p) => project(cam, p, W, H));
    if (pp.some((q) => q.z < near)) continue;
    if (pp.every((q) => q.x < -200 || q.x > W + 200) || pp.every((q) => q.y < -200 || q.y > H + 200)) continue;
    const depth = pp.reduce((s, q) => s + q.z, 0) / pp.length;
    if (face.dot) {
      if (depth < 3) continue;
      if (face.facing && dot(face.facing, sub(cam.pos, face.pts[0])) < 0) continue;
      const rr = Math.min(28, Math.max(0.6, (face.dot / depth) * F));
      items.push({ depth: depth - 0.05, layer: face.layer, svg: `<circle cx="${pp[0].x.toFixed(1)}" cy="${pp[0].y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${face.fill}"/>` });
      continue;
    }
    if (face.pts.length === 2) {
      items.push({ depth: depth - 0.02, layer: face.layer, svg: `<line x1="${pp[0].x.toFixed(1)}" y1="${pp[0].y.toFixed(1)}" x2="${pp[1].x.toFixed(1)}" y2="${pp[1].y.toFixed(1)}" stroke="${face.stroke}" stroke-width="${face.sw ?? 2}" stroke-linecap="round"${face.opacity !== undefined ? ` stroke-opacity="${face.opacity}"` : ''}/>` });
      continue;
    }
    let fill = face.fill;
    if (face.shade && face.pts.length >= 3) {
      let nrm = norm(cross(sub(face.pts[1], face.pts[0]), sub(face.pts[2], face.pts[0])));
      const centre = mul(face.pts.reduce((s, q) => add(s, q), [0, 0, 0] as V), 1 / face.pts.length);
      const facing = dot(nrm, sub(cam.pos, centre)) > 0;
      if (!facing && face.inner) fill = shade(face.inner, 0.92);
      else { if (!facing) nrm = mul(nrm, -1); fill = shade(face.fill, (facing ? 0.5 : 0.32) + (facing ? 0.5 : 0.25) * Math.max(0, dot(nrm, L))); }
    }
    const d = pp.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ') + ' Z';
    items.push({ depth, layer: face.layer, svg: `<path d="${d}" fill="${fill}"${face.opacity !== undefined ? ` fill-opacity="${face.opacity}"` : ''}${face.stroke ? ` stroke="${face.stroke}" stroke-width="${face.sw ?? 1}"` : ` stroke="${fill}" stroke-width="0.6"`}/>` });
  }
  items.sort((a, b) => (a.layer < 2 || b.layer < 2 ? (a.layer - b.layer) || (b.depth - a.depth) : b.depth - a.depth));
  return items.map((i) => i.svg).join('\n');
}

export const svg = (body: string, W = 1536, H = 1024, background = '#1b1b22') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${background}"/>${body}</svg>`;

/** Where a point of the picture is, in words: "the upper left", "the middle"… */
export function where(x: number, y: number, W = 1536, H = 1024) {
  const h = x < W * 0.34 ? 'left' : x > W * 0.66 ? 'right' : 'middle', v = y < H * 0.42 ? 'upper' : y > H * 0.68 ? 'lower' : 'middle';
  return v === 'middle' && h === 'middle' ? 'the middle' : v === 'middle' ? `the ${h}` : h === 'middle' ? `the ${v} middle` : `the ${v} ${h}`;
}

/**
 * Which way a thing at `pos`, facing (or opening) along `out`, is turned as the camera sees it: toward us, away, or to
 * the left or right of the picture. `at` is where it is in the picture, in words.
 */
export function facing(cam: Cam, pos: V, out: V, W = 1536, H = 1024): { at: string; turned: 'toward us' | 'away from us' | 'to the left' | 'to the right'; inView: boolean } {
  const s = project(cam, pos, W, H), toCam = norm([cam.pos[0] - pos[0], cam.pos[1] - pos[1], 0]), d = dot(norm([out[0], out[1], 0]), toCam);
  const side = project(cam, add(pos, mul(norm([out[0], out[1], 0]), 1.5)), W, H).x > s.x ? 'to the right' : 'to the left';
  return { at: where(s.x, s.y, W, H), turned: d > 0.35 ? 'toward us' : d < -0.35 ? 'away from us' : side, inView: s.z > 0 && s.x > -40 && s.x < W + 40 && s.y > -40 && s.y < H + 40 };
}

// The land of the map in 3D, for the view from a train's cab: the ground, the line, its bridges and tunnels, the houses and the woods.
import {WHERE} from './atlas.js';
import {biome, central} from './biomes.js';
import {CELL, rgb, rng} from './ground.js';
import {glowing, lamplit} from './daylight.js';
import {DECK, HALF as PIER, STAGE_AT} from './isles.js';
import {AIR, BEAM, CONCRETE, FORK, FRAME, KEEL, PROPS, SIDE, STEEL, TEAL, TOP as HELD, arm, behind, posts, stem} from './monorail.js';
import {scatter} from './paint.js';
import {faces, grounded} from './shapes.js';
import {dice} from './traffic.js';
import {CAR, MOUTH, WARM, gate} from './voxel.js';

export const KIND = {PLAIN: 0, SHEET: 1, OWN: 2, BRIDGE: 3, RAIL: 4, TUNNEL: 5, BANK: 6, ROCK: 7, POOL: 8, PLANT: 9, BUILT: 10, FACE: 11};
export const FLOATS = 16;  // each corner's: place 3, aside 2, in the picture 2, data 4, and kind, when its lights come on, asleep, up, and four bytes for the colour and the material of a FACE
export const THING = [3, 2, 2, 4, 4, 'bytes'];
const {PLAIN, SHEET, OWN, BRIDGE, RAIL, TUNNEL, BANK, ROCK, POOL, PLANT, BUILT} = KIND, ZERO = [[0, 0], [0, 0], [0, 0], [0, 0]], NONE = [0, 0, 0, 0];
const blank = (width, height) => Object.assign(document.createElement('canvas'), {width, height}), css = h => `#${h.toString(16).padStart(6, '0')}`;

// Four-sided faces, gathered for the graphics card.
export class Mesh {
  constructor() { this.v = new Float32Array(FLOATS * 4096), this.bytes = new Uint8Array(this.v.buffer), this.n = 0, this.i = []; }
  // `at` is four corners, or one for a picture that always faces you, which reaches `aside` of it.
  quad(kind, at, {uv = ZERO, data = NONE, aside = ZERO, wake = 0, asleep = 0, up = 0, ink = null} = {}) {
    if ((this.n + 4) * FLOATS > this.v.length) { const more = new Float32Array(this.v.length * 2); more.set(this.v), this.v = more, this.bytes = new Uint8Array(more.buffer); }
    for (let k = 0, o = this.n * FLOATS; k < 4; k++, o += FLOATS) {
      const p = at.length === 1 ? at[0] : at[k], d = data.length === 4 && typeof data[0] === 'number' ? data : data[k];
      this.v.set([p[0], p[1], p[2], aside[k][0], aside[k][1], uv[k][0], uv[k][1], d[0], d[1], d[2], d[3], kind, wake, asleep, up], o);
      if (ink) this.bytes.set(ink, (o + FLOATS - 1) * 4);  // [red, green, blue, material], whole numbers up to 255
    }
    this.i.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3);
    this.n += 4;
  }
  // A flat picture that stands at p, `w` by `h` tiles, `low` of them under it.
  stand(kind, p, [x, y, w, h], wide = w / 16, tall = h / 16, low = 0, more = {}) {
    const a = wide / 2;
    this.quad(kind, [p], {uv: [[x, y + h], [x + w, y + h], [x + w, y], [x, y]], aside: [[-a, -low], [a, -low], [a, tall - low], [-a, tall - low]], ...more});
  }
}

// Something carved from tiny cubes, see voxel.js, as the sides of them that show. Those next to each other in the same colour are one face.
// `place` says where each spot of it goes, and has to keep straight lines straight.
const SIDES = [[0, 1, .98], [0, 0, .8], [1, 1, .92], [1, 0, .84], [2, 1, 1.08], [2, 0, .5]];  // which way each faces: along which axis, whether forwards, and how bright it is
export function carved(mesh, [long, wide, high], paint, place = (u, v, z) => [u / 16, v / 16, z / 16]) {
  const size = [Math.ceil(long), Math.ceil(wide), high], [nu, nv] = size, inks = new Map([[null, 0]]), looks = [null], cubes = new Uint16Array(nu * nv * high);
  for (let z = 0, n = 0; z < high; z++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++, n++) {
    const ink = paint(i - (nu - 1) / 2, j - (nv - 1) / 2, z), key = ink ? ink.join() : null;
    if (!inks.has(key)) inks.set(key, looks.push(ink) - 1);
    cubes[n] = inks.get(key);
  }
  const at = p => p.some((v, k) => v < 0 || v >= size[k]) ? 0 : cubes[(p[2] * nv + p[1]) * nu + p[0]];
  for (const [axis, ahead, shade] of SIDES) {
    const [p, q] = [0, 1, 2].filter(k => k !== axis), [P, Q] = [size[p], size[q]], spot = (d, a, b) => { const o = [0, 0, 0]; o[axis] = d, o[p] = a, o[q] = b; return o; };
    for (let d = 0; d < size[axis]; d++) {
      const shows = new Uint16Array(P * Q);
      for (let b = 0; b < Q; b++) for (let a = 0; a < P; a++) if (!at(spot(d + (ahead ? 1 : -1), a, b))) shows[b * P + a] = at(spot(d, a, b));
      for (let b = 0; b < Q; b++) for (let a = 0; a < P; a++) {
        const look = shows[b * P + a];
        if (!look) continue;
        let w = 1, h = 1;
        while (a + w < P && shows[b * P + a + w] === look) w++;
        while (b + h < Q && shows.subarray((b + h) * P + a, (b + h) * P + a + w).every(v => v === look)) h++;
        for (let k = 0; k < h; k++) shows.fill(0, (b + k) * P + a, (b + k) * P + a + w);
        const ink = looks[look], four = [[a, b], [a + w, b], [a + w, b + h], [a, b + h]].map(([u, v]) => { const [x, y, z] = spot(d + ahead, u, v); return place(x - nu / 2, y - nv / 2, z); });
        mesh.quad(PLAIN, four, {data: [...ink.slice(0, 3).map(v => Math.min(1, v / 255 * (ink[3] ? 1 : shade))), ink[3] ? 1 : 0], up: +(axis === 2 && ahead)});
      }
    }
  }
}

// A coach of a train that hangs: a tube with eight sides, and at the `end` of the train, 1 for its front and -1 for its back, a nose with a ring of
// panes and one that closes it. It's as large as the one that monorail.js carves for the map.
const EIGHT = [[2.5, 9.4], [4.6, 7], [4.6, 2.6], [2.5, 0]], FACED = [1, .92, .66, .5, .62, .84, .98, 1.08], NOSE = [CAR / 2 - 6.5, CAR / 2, .6];  // its corners at one side, how bright each face is, and where the nose begins and ends, and how much slimmer it is there
export function tube(mesh, end) {
  const spot = (x, size, k) => { const [y, z] = EIGHT[k % 8 < 4 ? k % 8 : 7 - k % 8]; return [x, (k % 8 < 4 ? y : -y) * size, 4.6 + (z - 4.6) * size]; };
  const face = (four, ink, dim = 1, way = end || 1) => mesh.quad(PLAIN, four.map(([x, y, z]) => [x * way / 16, y / 16, z / 16]), {data: [...ink.slice(0, 3).map(v => Math.min(1, v / 255 * (ink[3] ? 1 : dim))), ink[3] ? 1 : 0]});
  const box = ([l, r], [b, f], [lo, hi], ink) => { for (const [p, q, dim] of [[[r, b], [r, f], .95], [[l, f], [l, b], .8], [[r, f], [l, f], 1], [[l, b], [r, b], .85]]) face([[...p, lo], [...q, lo], [...q, hi], [...p, hi]], ink, dim); for (const [h, dim] of [[hi, 1.08], [lo, .5]]) face([[l, b, h], [r, b, h], [r, f, h], [l, f, h]], ink, dim); };
  const back = .3 - CAR / 2, to = end ? NOSE[0] : -back, cap = (x, ink, dim) => { const p = k => spot(x, 1, k); face([p(0), p(1), p(6), p(7)], ink, dim), face([p(1), p(2), p(5), p(6)], ink, dim), face([p(2), p(3), p(4), p(5)], ink, dim); };
  const DARK = [44, 46, 60], PANE = [[62, 80, 112], [40, 52, 80], [28, 34, 54]], out = 1.012;  // `out` is what lies on the tube
  for (let k = 0; k < 8; k++) {
    face([spot(back, 1, k), spot(back, 1, k + 1), spot(to, 1, k + 1), spot(to, 1, k)], k === 3 ? KEEL : STEEL, FACED[k]);
    for (let x = back + 2; x < to; x += 5) face([spot(x, out, k), spot(x, out, k + 1), spot(x + .4, out, k + 1), spot(x + .4, out, k)], FRAME, FACED[k]);  // ribs
  }
  cap(back, DARK, .8), end || cap(to, DARK, .9);
  for (const y of [-1, 1]) {
    const lie = (x, X, lo, hi, ink, off) => face([[x, y * (4.6 + off), lo], [X, y * (4.6 + off), lo], [X, y * (4.6 + off), hi], [x, y * (4.6 + off), hi]], ink, y > 0 ? .95 : .85);
    lie(back, to, 3, 3.7, TEAL, .07);
    for (let x = back + 2.8; x + 3.4 < to + .4; x += 5) lie(x, x + 3.8, 4.5, 6.8, DARK, .09), lie(x + .3, x + 3.5, 4.8, 6.5, WARM, .12);
  }
  for (const x of [-6, 6]) box([x - .9, x + .9], [-.9, .9], [9, 12], FRAME), box([x - 3.2, x + 3.2], [-2.3, 2.3], [11.4, BEAM - AIR - .1], DARK);  // what holds on to the beam
  if (!end) return;
  // A pane, smaller than the frame it's in, and a little in front of it.
  const pane = (four, ink, off = .1) => { const mid = [0, 1, 2].map(k => four.reduce((s, p) => s + p[k], 0) / 4), way = [mid[0] - 2, mid[1], mid[2] - 4.6], far = Math.hypot(...way); face(four.map(p => p.map((v, k) => mid[k] + (v - mid[k]) * .8 + way[k] / far * off)), ink); };
  const [x, X, slim] = NOSE, tip = [0, 1, 2, 3].map(k => [7 - k, k].map(k => spot(X, slim, k)));
  for (let k = 0; k < 8; k++) {
    const four = [spot(x, 1, k), spot(x, 1, k + 1), spot(X, slim, k + 1), spot(X, slim, k)];
    face(four, STEEL, FACED[k]), k !== 3 && pane(four, PANE[[0, 6, 7].includes(k) ? 0 : k === 1 || k === 5 ? 1 : 2]);
  }
  for (let k = 0; k < 3; k++) {  // the last pane, and the frame it's in
    const four = [...tip[k + 1], tip[k][1], tip[k][0]];
    face(four, STEEL), face(four.map(([, y, z]) => [X + .1, y * .84, 4.6 + (z - 4.6) * .84]), PANE[k]);
  }
  for (const y of [-2.4, 2.4]) box([X - 2, X + .15], [y - .7, y + .7], [.9, 1.9], end > 0 ? [255, 240, 190, 1] : [255, 84, 66, 1]);
}

// The corners `i` of faces, once for each of WAYS ways to look along the land, nearest first that way. So what's behind, such as the back of a
// house, is hidden by the time it's drawn, and isn't worked out. Each of `ranges`, as [from, many], is put in order by itself.
export const WAYS = 8;
export function ordered(v, i, ranges) {
  const out = new Uint32Array(i.length * WAYS), long = Math.max(...ranges.map(r => r[1])) / 6, mid = [new Float32Array(long), new Float32Array(long)], bin = new Uint16Array(long), BINS = 512, first = new Uint32Array(BINS + 1);
  for (const [from, many] of ranges) {
    const n = many / 6;
    for (let q = 0; q < n; q++) for (const k of [0, 1]) mid[k][q] = [0, 1, 2, 5].reduce((sum, c) => sum + v[i[from + q * 6 + c] * FLOATS + k], 0) / 4;
    for (let way = 0; way < WAYS; way++) {
      const c = Math.cos(way / WAYS * 2 * Math.PI), s = Math.sin(way / WAYS * 2 * Math.PI), far = q => mid[0][q] * c + mid[1][q] * s;
      let low = Infinity, high = -Infinity;
      for (let q = 0; q < n; q++) { const d = far(q); if (d < low) low = d; if (d > high) high = d; }
      const scale = (BINS - 1) / Math.max(1e-6, high - low), base = way * i.length + from;
      first.fill(0);
      for (let q = 0; q < n; q++) first[(bin[q] = Math.floor((far(q) - low) * scale)) + 1]++;
      for (let b = 0; b < BINS; b++) first[b + 1] += first[b];
      for (let q = 0; q < n; q++) { const to = base + first[bin[q]]++ * 6; for (let c = 0; c < 6; c++) out[to + c] = i[from + q * 6 + c]; }
    }
  }
  return out;
}

// Faces that are see-through are drawn from the furthest to the nearest, each as far off as its middle, so their order is found again for every
// picture. Given where the eyes are, how far anything shows and what's in view, it gives the corners `i` to draw, and how `many`.
export function panes({v, n, i}) {
  const faces = n / 4, mid = new Float32Array(faces * 4), BINS = 4096, first = new Uint32Array(BINS), bin = new Int16Array(faces), out = new Uint32Array(i.length);
  for (let q = 0; q < faces; q++) {
    const at = k => v[(q * 4 + k) * FLOATS], to = k => v[(q * 4 + k) * FLOATS + 1], up = k => v[(q * 4 + k) * FLOATS + 2], x = (at(0) + at(1) + at(2) + at(3)) / 4, y = (to(0) + to(1) + to(2) + to(3)) / 4;
    mid.set([x, y, (up(0) + up(1) + up(2) + up(3)) / 4, Math.max(...[0, 1, 2, 3].map(k => Math.hypot(at(k) - x, to(k) - y)))], q * 4);
  }
  return ([ex, ey, ez], most, inView) => {
    first.fill(0);
    for (let q = 0; q < faces; q++) {
      const x = mid[q * 4], y = mid[q * 4 + 1], r = mid[q * 4 + 3], off = Math.hypot(x - ex, y - ey, mid[q * 4 + 2] - ez);
      bin[q] = off - r < most && inView(x, y, r) ? BINS - 1 - Math.floor(Math.sqrt(Math.min(1, off / most) * .999999) * BINS) : -1;  // finer near by
      if (bin[q] >= 0) first[bin[q]]++;
    }
    let many = 0;
    for (let b = 0; b < BINS; b++) { const here = first[b]; first[b] = many, many += here; }
    for (let q = 0; q < faces; q++) if (bin[q] >= 0) { const to = first[bin[q]]++ * 6; for (let c = 0; c < 6; c++) out[to + c] = i[q * 6 + c]; }
    return {i: out, many: many * 6};
  };
}

// Puts the triangles of one part of the land after another, in squares of so many tiles, so that only those in view have to be drawn. What
// reaches far, like the land past the edge of the map, is a part of its own. Each has its middle, how far it reaches, and
// `levels`: which triangles to draw from `off` tiles away.
export function parted(v, floats, i, size = 14) {
  const all = new Map(), at = k => [v[k * floats], v[k * floats + 1]];
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [at(i[k]), at(i[k + 1]), at(i[k + 2])], key = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - a[0], c[1] - a[1]) > size ? 'far' : Math.floor(a[0] / size) * 1000 + Math.floor(a[1] / size);
    const had = all.get(key) ?? all.set(key, {list: [], l: Infinity, r: -Infinity, t: Infinity, b: -Infinity}).get(key);
    had.list.push(i[k], i[k + 1], i[k + 2]);
    for (const [x, y] of [a, b, c]) had.l = Math.min(had.l, x), had.r = Math.max(had.r, x), had.t = Math.min(had.t, y), had.b = Math.max(had.b, y);
  }
  const out = new Uint32Array(i.length), parts = [];
  let from = 0;
  for (const {list, l, r, t, b} of all.values()) out.set(list, from), parts.push({x: (l + r) / 2, y: (t + b) / 2, r: Math.hypot(r - l, b - t) / 2 + 1, levels: [{off: 0, from, many: list.length}]}), from += list.length;
  return {i: out, parts};
}

// Pictures that aren't on the sheet, packed onto one of their own.
class Album {
  constructor() { this.canvas = blank(1024, 1024), this.c = this.canvas.getContext('2d'), this.x = this.y = this.row = 0, this.c.imageSmoothingEnabled = false; }
  add(img, w = img.width, h = img.height) {
    if (this.x + w + 1 > 1024) this.x = 0, this.y += this.row + 1, this.row = 0;
    if (this.y + h > 1024) return null;  // full, and whatever it is stays out
    this.c.drawImage(img, this.x, this.y, w, h);
    const at = [this.x, this.y, w, h];
    this.x += w + 1, this.row = Math.max(this.row, h);
    return at;
  }
}

// ---------- the line ----------

// Where the line is so many tiles along it: x, y, how high, and the way it goes.
export function course({rail: {line, step}, land: {track}}) {
  const N = line.length, spot = d => { const u = (d / step % N + N) % N, n = Math.floor(u), f = u - n, a = line[n % N], b = line[(n + 1) % N]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  return (d, look = .3) => {
    const [x, y] = spot(d), a = spot(d - look), b = spot(d + look);
    return {x, y, z: (track(d - .25) + track(d) + track(d + .25)) / 48, way: Math.atan2(b[1] - a[1], b[0] - a[0])};
  };
}
const across = ({x, y, z, way}, v, up = 0) => [x - Math.sin(way) * v, y + Math.cos(way) * v, z + up];
const EDGE = .5, FOOT = 1.15, BED = -.04;  // how far the ballast and the bank under it reach, and how high the ballast is

// With trains that hang from a beam, the bed is only there in the tunnels and by their mouths, and has no track on it.
const bedded = ({rail: {line, bores}, hung}) => n => !hung || bores.some(b => ((n - b.from + 8) % line.length + line.length) % line.length <= b.to - b.from + 16);
function railway(mesh, map, at, stones) {
  const {rail: {line, step, bores}, land: {bridge, spans}, hung} = map, N = line.length, bank = [.15, .27, .165, 0], bed = bedded(map), off = hung ? 1.5 : 0;
  const inside = n => { for (const b of bores) { const k = ((n - b.from) % N + N) % N, deep = b.to - b.from; if (k <= deep) return Math.min(k, deep - k) * step; } return -1; };
  const SKIP = 3;
  for (let n = 0; n < N; n += SKIP) {
    if (!bed(n)) continue;
    const m = Math.min(n + SKIP, N), p = at(n * step), q = at(m * step), [i, j] = [inside(n), inside(m % N)].map(d => d < 0 ? 1 : Math.exp(-d * 1.6));
    const four = [[p, -EDGE], [p, EDGE], [q, EDGE], [q, -EDGE]].map(([o, v]) => across(o, v, BED));
    mesh.quad(RAIL, four, {uv: [[off - EDGE, n * step], [off + EDGE, n * step], [off + EDGE, m * step], [off - EDGE, m * step]], data: [[i, 0, 0, 0], [i, 0, 0, 0], [j, 0, 0, 0], [j, 0, 0, 0]], up: 1});
    if (i === 1 && j === 1 && !bridge[n] && !bridge[m % N]) for (const s of [-1, 1]) mesh.quad(BANK, [across(p, s * EDGE, BED), across(q, s * EDGE, BED), across(q, s * FOOT, -.7), across(p, s * FOOT, -.7)], {data: bank, up: 1});
  }
  if (hung) return;
  for (const [a, b] of spans) viaduct(mesh, map.land, n => at(n * step), step, a, b, stones);
}

// A bridge from point `a` of the line to `b`, of stone all through: arches with a vault under each, piers down to the ground or the water, and a
// coping along both sides. It's a few flat faces, each as bright as the way it faces. The stones go by `uv`: how far along and how far under the
// top, in sixteenths of a tile. Nothing of it comes up through the ballast but the coping, which is outside of that.
const SUN = [-.55, .62, .56], WALL_AT = .6, PIER_AT = .68, LEDGE_AT = .72, TOP = .15, UNDER = -.08;  // how far out its parts are, how high the coping is, and how low all else begins
const SPRING = -.775, RISE = .59, RING = .13, BENDS = 6, OVER = 3;  // where an arch begins, how much higher its middle is, the stones round it, its flat parts, and how many points a bridge goes on over the land
const GREY = [[.6, .565, .505], [.67, .635, .57], [.76, .73, .67]];  // a bridge's stones, those round its arches, and its coping
function viaduct(mesh, land, at, step, a, b, [STONES, ARCHED, COPING] = GREY) {
  const arches = Math.max(1, Math.round((b - a) / 20)), long = (b - a) / arches, half = long * .09;
  const spot = (n, v, h) => across(at(n), v, h), under = h => (TOP - h) * 16, along = n => (n - a) * step * 16;
  const face = (four, uv, ink, [x, y, z]) => { const dim = .76 + .3 * (x * SUN[0] + y * SUN[1] + z * SUN[2]); mesh.quad(BRIDGE, four, {uv, data: [...ink.map(v => v * dim), +(ink === ARCHED)], up: +(z > .9)}); };
  const aside = (n, s) => { const {way} = at(n); return [-Math.sin(way) * s, Math.cos(way) * s, 0]; }, ahead = (n, s) => { const {way} = at(n); return [Math.cos(way) * s, Math.sin(way) * s, 0]; };
  // A block from one point to another and `out` to both sides, from `low` up to `y` and `z` at its ends, which are how high they are on the map.
  const block = (n, m, out, low, y, z, lid) => {
    const p = (k, v, h) => [...spot(k, v, 0).slice(0, 2), h], mid = (n + m) / 2, top = at(mid).z, deep = h => under(h - top);
    for (const s of [-1, 1]) face([p(n, out * s, y), p(m, out * s, z), p(m, out * s, low), p(n, out * s, low)], [[along(n), deep(y)], [along(m), deep(z)], [along(m), deep(low)], [along(n), deep(low)]], STONES, aside(mid, s));
    for (const [k, s, h] of [[n, -1, y], [m, 1, z]]) face([p(k, -out, h), p(k, out, h), p(k, out, low), p(k, -out, low)], [[-out * 16, deep(h)], [out * 16, deep(h)], [out * 16, deep(low)], [-out * 16, deep(low)]], STONES, ahead(k, s));
    if (lid) face([p(n, -out, y), p(m, -out, z), p(m, out, z), p(n, out, y)], [[along(n), -out * 16], [along(m), -out * 16], [along(m), out * 16], [along(n), out * 16]], STONES, [0, 0, 1]);
  };
  for (let k = 0; k <= arches; k++) {
    const mid = a + k * long, n = k ? mid - half : a - OVER, m = k < arches ? mid + half : b + OVER, low = Math.min(...[[n, -1], [n, 1], [m, -1], [m, 1], [mid, 0]].map(([d, s]) => { const [x, y] = spot(d, PIER_AT * s, 0); return (land.high(x, y) - (land.field(land.pond, ...land.at(x, y)) > -.4 ? land.sunk : 0)) / 16; }));
    block(n, m, PIER_AT, low - .5, at(n).z + UNDER, at(m).z + UNDER);
    if (k && k < arches && at(mid).z + SPRING - low > .3) block(n - .1 / step, m + .1 / step, PIER_AT + .12, low - .5, low + .13, low + .13, true);
  }
  for (let k = 0; k < arches; k++) {
    const mid = a + (k + .5) * long, wide = long / 2 - half, bend = (more, q) => { const u = q / BENDS * Math.PI; return {n: mid - Math.cos(u) * (wide + more / step), h: SPRING + Math.sin(u) * (RISE + more)}; };
    for (let q = 0, round = 0; q < BENDS; q++) {
      const [p, o, P, O] = [bend(0, q), bend(0, q + 1), bend(RING, q), bend(RING, q + 1)], run = (o.n - p.n) * step, l = Math.hypot(run, o.h - p.h), more = round + l * 16, m = (p.n + o.n) / 2;
      for (const s of [-1, 1]) {
        const v = WALL_AT * s, out = aside(m, s);
        face([spot(P.n, v, UNDER), spot(O.n, v, UNDER), spot(O.n, v, Math.min(UNDER, O.h)), spot(P.n, v, Math.min(UNDER, P.h))], [[along(P.n), under(UNDER)], [along(O.n), under(UNDER)], [along(O.n), under(O.h)], [along(P.n), under(P.h)]], STONES, out);
        face([spot(P.n, v, P.h), spot(O.n, v, O.h), spot(o.n, v, o.h), spot(p.n, v, p.h)], [[round, 0], [more, 0], [more, RING * 16], [round, RING * 16]], ARCHED, out);
      }
      const [x, y] = ahead(m, (o.h - p.h) / l);  // the vault looks down, and towards the middle of the arch
      face([spot(p.n, -WALL_AT, p.h), spot(o.n, -WALL_AT, o.h), spot(o.n, WALL_AT, o.h), spot(p.n, WALL_AT, p.h)], [[-WALL_AT * 16, round], [-WALL_AT * 16, more], [WALL_AT * 16, more], [WALL_AT * 16, round]], STONES, [x, y, -run / l]);
      round = more;
    }
  }
  // The coping, from the ballast up, over, and back in under its edge, a bit further down than where the piers end, and its ends.
  const COURSE = [[.5, BED - .02], [.5, TOP], [LEDGE_AT, TOP], [LEDGE_AT, .04], [WALL_AT, UNDER - .05]], NORMAL = [[-1, 0], [0, 1], [1, 0], [.7, -.7]], from = a - OVER, to = b + OVER, pieces = Math.max(1, Math.round((to - from) / 5));
  for (const s of [-1, 1]) {
    for (let k = 0; k < pieces; k++) for (let q = 0; q < 4; q++) {
      const [n, m] = [k, k + 1].map(q => from + (to - from) * q / pieces), [[v, h], [w, g]] = [COURSE[q], COURSE[q + 1]], [x, y] = aside((n + m) / 2, s * NORMAL[q][0]);
      face([spot(n, v * s, h), spot(m, v * s, h), spot(m, w * s, g), spot(n, w * s, g)], [[along(n), 1.5], [along(m), 1.5], [along(m), 3], [along(n), 3]], COPING, [x, y, NORMAL[q][1]]);
    }
    for (const [n, way] of [[from, -1], [to, 1]]) face([[.5, UNDER], [.5, TOP], [LEDGE_AT, TOP], [LEDGE_AT, .04]].map(([v, h]) => spot(n, v * s, h)), [[1, 3], [1, 1.5], [3, 1.5], [3, 3]], COPING, ahead(n, way));
  }
}

// The beam that trains hang from, as [across, up] of its corners all round, in sixteenths of a tile: a rail with a wide deck over it and fins along both
// edges, and in a tunnel only the rail. The map has a slimmer one, or it would hide the train.
const BROAD = 4.2, FIN = 4, RAILED = [[-1.4, BEAM], [1.4, BEAM], [1.4, BEAM + 1.2], [-1.4, BEAM + 1.2]];
const DECKED = [[-1.6, BEAM], [1.6, BEAM], [1.6, BEAM + 1], [BROAD - 1, BEAM + 1], [BROAD, BEAM + 2], [BROAD, BEAM + 3], [-BROAD, BEAM + 3], [-BROAD, BEAM + 2], [1 - BROAD, BEAM + 1], [-1.6, BEAM + 1]];
function overhead(mesh, small, {rail, land}, at, shady) {
  const {line, step} = rail, N = line.length, SKIP = 3, bored = n => land.bored[(n % N + N) % N], spot = (p, [v, h]) => across(p, v / 16, h / 16);
  for (let n = 0; n < N; n += SKIP) {
    const m = Math.min(n + SKIP, N), p = at(n * step), q = at(m * step), dug = bored(n) || bored(m), all = dug ? RAILED : DECKED;
    all.forEach((a, k) => {
      const b = all[(k + 1) % all.length], flat = a[1] === b[1], top = flat && a[0] > b[0], rail = !k, wide = Math.hypot(b[0] - a[0], b[1] - a[1]) / 16, light = rail ? .3 : top ? 1.08 : flat ? .62 : .9;
      mesh.quad(BUILT, [spot(p, a), spot(q, a), spot(q, b), spot(p, b)], {uv: [[n * step, 0], [m * step, 0], [m * step, wide], [n * step, wide]], data: [...CONCRETE.map(v => v / 255 * light), rail ? MADE.METAL : MADE.SLABS], up: +top});
    });
    if (!dug) shady.push([p.x + AWAY[0] * LONG * HELD / 16, p.y + AWAY[1] * LONG * HELD / 16, .3, 0]);
  }
  for (let d = 0; d < N * step; d += FIN / 16) {
    if (bored(Math.round(d / step)) || bored(Math.round(d / step) + SKIP)) continue;
    const p = at(d), q = at(d + 1.2 / 16);
    for (const v of [-BROAD, BROAD]) small.quad(PLAIN, [[p, 3], [q, 3], [q, 4.6], [p, 4.6]].map(([o, h]) => spot(o, [v, BEAM + h])), {data: [...CONCRETE.map(c => c / 255 * .8), 0]});
  }
  for (const d of posts(rail)) {
    const {x, y, z, way} = at(d), turn = behind(way), [c, s] = [Math.cos(turn), Math.sin(turn)], foot = [x - s * SIDE / 16, y + c * SIDE / 16], deep = Math.max(0, (z - land.high(...foot) / 16) * 16) + (land.field(land.pond, ...land.at(...foot)) > -.4 ? land.sunk : 0) + 3;
    const {box, face} = builder(mesh, x, y, z, turn), ring = ({u, v, r}, h, side = 1) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [u * side + a, v + b, h]);
    const limb = (a, b) => [0, 1, 2, 3].forEach(k => face([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], CONCRETE, MADE.SLABS, [.85, .95, 1.02, .8][k]));
    box([-3.2, 3.2], [SIDE - 3.2, SIDE + 3.2], [-deep, 2 - deep + 3], CONCRETE.map(v => v * .75), MADE.SLABS);
    limb(ring(stem(-deep), -deep), ring(stem(0), 0)), limb(ring(stem(0), 0), ring(stem(FORK), FORK));
    for (const side of [-1, 1]) limb(ring(arm(FORK), FORK, side), ring(arm(HELD), HELD, side));
    shady.push([...foot, .14, 1.3]);
  }
}

// Smooth noise from 0 to 1, for the shape of a mountain.
function lumps(r) {
  const all = Float32Array.from({length: 4096}, r), ease = t => t * t * (3 - 2 * t), at = (i, j) => all[(j & 63) * 64 + (i & 63)];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), a = at(i, j), b = at(i, j + 1); return (a + (at(i + 1, j) - a) * u) * (1 - v) + (b + (at(i + 1, j + 1) - b) * u) * v; };
}

// What kind of mountain it is, which the graphics card gives other colours.
const SORT = {PLAIN: 0, VOLCANO: 1, STACK: 2};  // what a train.js calls `sort`: 3 is one that's green all over
// A mountain with ridges and gullies, `R` tiles from its middle to its foot and `H` high, in squares of `G`. `cut` may change how high a spot is.
function mountain(mesh, {x: mx, y: my, R, H, G, r, base, sort = SORT.PLAIN, cut = (x, y, z) => z}) {
  const n = Math.ceil(R * 1.15 / G), W = 2 * n + 1, rough = lumps(r), high = new Float32Array(W * W), low = new Float32Array(W * W), foot = base(mx, my);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = mx + (i - n) * G, y = my + (j - n) * G, u = x + (rough(x * .9, y * .9) - .5) * 1.1, v = y + (rough(y * .9 + 9, x * .9) - .5) * 1.1, on = low[j * W + i] = base(x, y);
    const ridge = [[.55, .5], [1.2, .28], [2.6, .15], [5.4, .07]].reduce((sum, [f, w]) => sum + w * (1 - Math.abs(2 * rough(u * f, v * f) - 1)), 0);
    const up = Math.max(0, 1 - Math.hypot(x - mx, y - my) / R * (1.12 - .34 * (rough(u * .8 + 5, v * .8) - .5)));
    high[j * W + i] = cut(x, y, up ? on - .3 + H * up ** 1.15 * (.52 + .7 * ridge) + .3 * Math.min(1, up * 6) : on - .5, ridge);
  }
  const near = v => Math.max(0, Math.min(W - 1, v)), get = (i, j) => high[near(j) * W + near(i)], spot = (i, j) => [mx + (i - n) * G, my + (j - n) * G, get(i, j)];
  const data = (i, j) => { const a = (get(i - 1, j) - get(i + 1, j)) / 2 / G, c = (get(i, j - 1) - get(i, j + 1)) / 2 / G, l = Math.hypot(a, c, 1); return [(get(i, j) - foot) / H, a / l, c / l, 1 / l]; };
  for (let j = 0; j < 2 * n; j++) for (let i = 0; i < 2 * n; i++) {
    const four = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    if (four.some(([p, q]) => get(p, q) > low[q * W + p] - .45)) mesh.quad(ROCK, four.map(p => spot(...p)), {data: four.map(p => data(...p)), wake: sort});
  }
}

// The same twice, one after the other: as it is, and in larger squares for a long way off. `parts` says where each of them is, like parted() does.
const PLAIN_ROCK = 45;
function peak({mesh, parts}, o, seed) {
  const from = mesh.i.length;
  mountain(mesh, {...o, r: rng(seed)});
  const half = mesh.i.length;
  mountain(mesh, {...o, r: rng(seed), G: o.G * 2.4});
  parts.push({x: o.x, y: o.y, r: o.R * 1.7 + 1, levels: [{off: 0, from, many: half - from}, {off: PLAIN_ROCK, from: half, many: mesh.i.length - half}]});
}

// One that's as round as if it came from a lathe: `rings` from the middle of its top on down, each as [how far out, how high] in parts of R and H, with so
// many corners round each, and `rough(way, high)` for how much further out it is on that side.
function turned(mesh, {x, y, R, H, foot, rings, round, rough, sort}) {
  const spots = rings.map(([r, h]) => Array.from({length: round}, (_, n) => { const a = n / round * 2 * Math.PI, out = r * R * (1 + rough(a, h)); return [x + Math.cos(a) * out, y + Math.sin(a) * out, foot + h * H]; }));
  const get = (k, n) => spots[k][(n + round) % round], data = (k, n) => {
    if (!rings[k][0]) return [rings[k][1], 0, 0, 1];
    const [a, b, c, d] = [get(k, n + 1), get(k, n - 1), get(Math.max(0, k - 1), n), get(Math.min(rings.length - 1, k + 1), n)], [p, q, s] = [0, 1, 2].map(i => a[i] - b[i]), [u, v, w] = [0, 1, 2].map(i => c[i] - d[i]);
    const out = [q * w - s * v, s * u - p * w, p * v - q * u], l = Math.hypot(...out) || 1;
    return [rings[k][1], ...out.map(v => v / l)];
  };
  for (let k = 1; k < rings.length; k++) for (let n = 0; n < round; n++) {
    const four = [[k - 1, n], [k - 1, n + 1], [k, n + 1], [k, n]], at = four.map(p => get(...p));
    mesh.quad(ROCK, at, {uv: at.map(p => [(p[0] - x) / R, (p[1] - y) / R]), data: four.map(p => data(...p)), wake: sort});
  }
}
// The archipelago's volcano and the rocks in its sea, as in isles.js, near by and from afar.
function outcrop({mesh, parts}, {x, y, kind, wide, high, seed}, foot) {
  const r = rng(seed), R = wide / 22.6, volcano = kind === 'volcano', lump = lumps(rng(`${seed} in 3d`)), from = mesh.i.length;
  const dome = wide * (.45 + r() * .25), a = r() * 6, b = r() * 6, MOUTH = .17;
  const half = t => { const v = t * high, bow = v < dome ? Math.sqrt(1 - ((dome - v) / dome) ** 2) : 1; return bow * (.86 + .1 * Math.sin(t * 5 + a) + .05 * Math.sin(t * 13 + b)); };
  const rough = volcano ? (w, h) => (lump(Math.cos(w) * 2.6 + 9, Math.sin(w) * 2.6 + 9 + h) - .5) * .34 * (1 - h) : (w, h) => (lump(Math.cos(w) * 1.7 + 9, Math.sin(w) * 1.7 + 9 + h * 2.4) - .5) * .5;
  const shape = volcano ? {R, H: high / 10, sort: SORT.VOLCANO, rough} : {R, H: high / 8.5, sort: SORT.STACK, rough};
  const rings = all => volcano ? [[0, .9], [MOUTH * .7, .9], [MOUTH, 1], ...all.map(t => [MOUTH + (1 - MOUTH) * (t * .42 + t ** 2.3 * .58), 1 - t]), [1.06, -.08]] : [...all.map(t => [half(t), 1 - t]), [half(1), -.25]];
  turned(mesh, {...shape, x, y, foot, round: volcano ? 22 : 10, rings: rings(volcano ? [.04, .1, .2, .32, .45, .58, .7, .82, .92, 1] : [0, .04, .12, .24, .4, .58, .78, 1])});
  const more = mesh.i.length;
  turned(mesh, {...shape, x, y, foot, round: volcano ? 12 : 5, rings: rings(volcano ? [.12, .35, .65, 1] : [0, .12, .45, 1])});
  parts.push({x, y, r: R * 1.4 + 1, levels: [{off: 0, from, many: more - from}, {off: PLAIN_ROCK, from: more, many: mesh.i.length - more}]});
}

const WALL = .5625, HALF = .37;  // how high a tunnel's wall is before it bends into the arch, and half its width: as in its mouth
const arched = up => [[-HALF, BED], [-HALF, WALL + up], ...[1, 2, 3, 4, 5, 6, 7].map(k => [-HALF * Math.cos(k * Math.PI / 8), WALL + up + HALF * Math.sin(k * Math.PI / 8)]), [HALF, WALL + up], [HALF, BED]];
function tunnels(mesh, detailed, map, at, up) {
  const {rail: {line, step, bores}, land} = map, N = line.length, mouths = [], long = N * step, sort = biome(land.biome).train.tunnel, high = up * 16, ARCH = arched(up), portal = gate(high), wall = 9 + high;
  bores.forEach((b, which) => {
    const from = b.from * step, to = b.to * step;
    for (let d = from - .1; d < to + .1; d += .24) {
      const e = Math.min(to + .1, d + .24), p = at(d), q = at(e), open = [d, e].map(k => Math.exp(-Math.max(0, Math.min(k - from, to - k)) * 1.6));
      for (let k = 0, round = 0; k < ARCH.length - 1; k++) {
        const [a, c] = [ARCH[k], ARCH[k + 1]], more = round + Math.hypot(c[0] - a[0], c[1] - a[1]);
        mesh.quad(TUNNEL, [across(p, ...a), across(q, ...a), across(q, ...c), across(p, ...c)], {uv: [[d - from, round], [e - from, round], [e - from, more], [d - from, more]], data: [[open[0], a[1] - up, 0, 0], [open[1], a[1] - up, 0, 0], [open[1], c[1] - up, 0, 0], [open[0], c[1] - up, 0, 0]]});
        round = more;
      }
    }
    for (const [d, sign] of [[from, -1], [to, 1]]) {
      const {x, y, z, way} = at(d), [c, s] = [Math.cos(way) * sign, Math.sin(way) * sign];
      mouths.push([x, y, z + up, Math.atan2(s, c)]);
      if (!biome(land.biome).train.mouth) carved(mesh, [MOUTH[0], MOUTH[1], MOUTH[2] + high], (u, v, w) => u < 7 || (w < wall ? Math.abs(v) < 5.8 : v * v + (w - wall) ** 2 < 34) ? null : portal(u, v, w), (u, v, w) => [x + ((u / 16 - .55) * c - v / 16 * s), y + ((u / 16 - .55) * s + v / 16 * c), z - .06 + w / 16]);
    }

    // The mountain over it. The line comes up to its mouths through a cutting.
    const near = [], base = land.high(b.x, b.y) / 16;
    for (let k = b.from - 40; k <= b.to + 40; k += 2) near.push([...line[(k + 2 * N) % N], k]);
    peak(detailed, {x: b.x, y: b.y, R: b.wide / 22.6 + .35, H: b.high / 8, G: .11, sort, base: () => base, cut: (x, y, z, ridge) => {
      let best = 99, which = 0;
      for (const [p, q, k] of near) { const d = Math.hypot(p - x, q - y); if (d < best) best = d, which = k; }
      const track = land.track(which * step) / 16;
      return which < b.from || which > b.to ? Math.min(z, track - .5 + Math.max(0, best - .72) * (2.2 + ridge)) : best < 1.1 ? Math.max(z, track + 1.25 + up + ridge * .5 - Math.max(0, best - .7)) : z;
    }}, `tunnel ${which} in 3d`);
  });
  return {mouths, inside: d => bores.reduce((most, b) => { const u = ((d - b.from * step) % long + long) % long, deep = (b.to - b.from) * step; return u < deep ? Math.max(most, Math.min(u, deep - u)) : most; }, -1)};
}

// ---------- the ground ----------

// Its corners are the cells of ground.js, as [x, y, height, water, green, light]. Past the edge of the map it goes on as it was there.
// It's in blocks, each with fewer corners from so many tiles off: every so many columns and rows. Between a finer and a coarser one there
// would be gaps, so the sides of every block go down a bit.
const BLOCK = [48, 24], COARSER = [[0, 1, 1], [22, 2, 1], [45, 4, 2], [90, 8, 4]], SKIRT = .6;
function ground(map, past) {
  const {land, rail: {line}} = map, bed = bedded(map);
  const {cols, rows, cells, X, Y, rise, pond, green, run, bridge, bored, at, sunk} = land, rim = 2 * (cols + rows), v = new Float32Array((cells + rim + (Math.ceil(cols / BLOCK[0]) + 1) * rows + (Math.ceil(rows / BLOCK[1]) + 1) * cols) * 6), low = Float32Array.from(rise), i = [], parts = [];
  // Where the line runs, the ground keeps below it.
  const own = !!biome(land.biome).train.railway;  // it may have no bridges where the usual one does
  line.forEach(([x, y], n) => {
    if (bridge[n] && !own || !bed(n)) return;
    const [u, w] = at(x, y).map(k => k / CELL), z = run[n] - (bored[n] ? 6 : 2.2);
    for (let r = Math.max(0, Math.floor(w - 3)); r <= Math.min(rows - 1, w + 3); r++) for (let c = Math.max(0, Math.floor(u - 5)); c <= Math.min(cols - 1, u + 5); c++) {
      const k = r * cols + c;
      if (low[k] > z && Math.hypot(X[k] - x, Y[k] - y) < 1.2) low[k] = z;
    }
  });
  for (let k = 0; k < cells; k++) {
    const c = k % cols, r = Math.floor(k / cols), e = c && c < cols - 1 ? (rise[k + 1] - rise[k - 1]) / 16 : 0, s = r && r < rows - 1 ? (rise[k + cols] - rise[k - cols]) / 32 : 0;
    v.set([X[k], Y[k], (low[k] - (pond[k] > -.4 ? sunk : 0)) / 16, pond[k], green[k], e * .62 - s * .16], k * 6);
  }
  const under = new Map(), below = k => {  // the same corner, but lower
    if (!under.has(k)) {
      const n = cells + rim + under.size;
      v.copyWithin(n * 6, k * 6, k * 6 + 6), v[n * 6 + 2] -= SKIRT, under.set(k, n);
    }
    return under.get(k);
  };
  const stops = (from, to, by) => { const out = []; for (let n = from; n < to; n += by) out.push(n); return [...out, to]; };
  for (let t = 0; t < rows - 1; t += BLOCK[1]) for (let l = 0; l < cols - 1; l += BLOCK[0]) {
    const r = Math.min(cols - 1, l + BLOCK[0]), b = Math.min(rows - 1, t + BLOCK[1]), ends = [[l, t], [r, t], [r, b], [l, b]].map(([c, w]) => w * cols + c), x = (X[ends[0]] + X[ends[2]]) / 2, y = (Y[ends[0]] + Y[ends[2]]) / 2;
    const levels = COARSER.map(([off, a, d]) => {
      const from = i.length, cs = stops(l, r, a), rs = stops(t, b, d), at = (c, w) => w * cols + c;
      for (let from = 1; from < cs.length; from += 10) for (let m = 1; m < rs.length; m++) for (let n = from; n < Math.min(from + 10, cs.length); n++) { const [p, q, s, u] = [at(cs[n - 1], rs[m - 1]), at(cs[n], rs[m - 1]), at(cs[n], rs[m]), at(cs[n - 1], rs[m])]; i.push(p, q, s, p, s, u); }
      const side = all => { for (let n = 1; n < all.length; n++) { const [p, q] = [all[n - 1], all[n]]; i.push(p, q, below(q), p, below(q), below(p)); } };
      side(cs.map(c => at(c, t))), side(cs.map(c => at(c, b))), side(rs.map(w => at(l, w))), side(rs.map(w => at(r, w)));
      return {off, from, many: i.length - from};
    });
    parts.push({x, y, r: Math.max(...ends.map(k => Math.hypot(X[k] - x, Y[k] - y))) + .5, levels});
  }
  const edge = [...Array(cols).keys(), ...Array.from({length: rows}, (_, r) => r * cols + cols - 1), ...Array.from({length: cols}, (_, c) => cells - 1 - c), ...Array.from({length: rows}, (_, r) => (rows - 1 - r) * cols)];
  const mid = [X[cells >> 1], Y[cells >> 1]];
  const from = i.length;
  edge.forEach((k, n) => {
    const d = Math.hypot(X[k] - mid[0], Y[k] - mid[1]) || 1, out = cells + n, next = (n + 1) % edge.length;
    v.set([X[k] + (X[k] - mid[0]) / d * 160, Y[k] + (Y[k] - mid[1]) / d * 160, ...past(pond[k], low[k]), green[k], 0], out * 6);  // what's out there
    i.push(k, edge[next], cells + next, k, cells + next, out);
  });
  parts.push({x: mid[0], y: mid[1], r: 1e4, levels: [{off: 0, from, many: i.length - from}]});
  return {v, i: new Uint32Array(i), parts};
}

// The streets, squares and fields from right above, see-through where there's only grass. `of` is [left, top, wide, high] in tiles.
function streets(land) {
  const {biome: key, X, Y, yards, streets, fields} = land, {paint: {paving: PAVING, dirt: DIRT, crops: CROPS, streets: bare}, train: {streets: own}} = biome(key);
  const span = f => { let [lo, hi] = [Infinity, -Infinity]; for (const v of f) lo = Math.min(lo, v), hi = Math.max(hi, v); return [lo, hi]; }, [[l, r], [t, b]] = [span(X), span(Y)];
  const S = Math.min(10, 4096 / Math.max(r - l, b - t)), canvas = blank(Math.ceil((r - l) * S), Math.ceil((b - t) * S)), c = canvas.getContext('2d');
  c.setTransform(S, 0, 0, S, -l * S, -t * S);
  c.lineJoin = c.lineCap = 'round';
  for (const q of fields) {
    const [furrow, ridge] = CROPS[q.crop].map(ink => `rgb(${ink})`);
    c.save(), c.transform(q.c, q.s, -q.s, q.c, q.x, q.y);
    c.fillStyle = ridge, c.fillRect(-q.long, -q.wide, 2 * q.long, 2 * q.wide);
    c.fillStyle = furrow;
    for (let v = -q.wide; v < q.wide; v += q.step) c.fillRect(-q.long, v, 2 * q.long, Math.min(q.step / 2, q.wide - v));
    c.restore();
  }
  const slabs = PAVING.map(([pave, paler]) => {
    const one = blank(16, 16), k = one.getContext('2d'), r = rng('slabs');
    for (let n = 0; n < 16; n++) k.fillStyle = css(r() < .4 ? paler : pave), k.fillRect(n % 4 * 4, (n >> 2) * 4, 4, 4);
    const ink = c.createPattern(one, 'repeat');
    ink.setTransform(new DOMMatrix().scale(1 / S));
    return ink;
  });
  const usual = () => {  // the paving and the streets
    for (const [x, y, r, awake] of yards) c.fillStyle = slabs[+!!awake], c.beginPath(), c.arc(x, y, r, 0, 7), c.fill();
    const stroke = (s, paved, wide, ink, dash = []) => {
      c.strokeStyle = ink, c.lineWidth = wide, c.setLineDash(dash), c.beginPath();
      let on = false;
      for (const [x, y] of s.points) {
        const now = Math.hypot(x - s.mid[0], y - s.mid[1]) < s.until === paved;
        if (now) on ? c.lineTo(x, y) : c.moveTo(x, y);
        on = now;
      }
      c.stroke();
    };
    for (const s of streets) stroke(s, false, .6, css(DIRT)), stroke(s, true, 3, slabs[+!!s.awake]);
    for (const [k, wide] of [[2, 1.44], [3, 1.2]]) for (const s of streets) stroke(s, true, wide, css(PAVING[+!!s.awake][k]));
    c.lineCap = 'butt';
    for (const s of streets) stroke(s, true, .07, css(PAVING[+!!s.awake][4]), [.5, .5]);
  };
  own ? own(c, land, usual) : bare !== false && usual();
  return {canvas, of: [l, t, canvas.width / S, canvas.height / S]};
}

// ---------- what stands on it ----------

// Clumps of grass, reeds and flowers, some looks each.
function tufts(album, {greens: GREENS, tips: TIPS}) {
  const r = rng('blades');
  return TIPS.map((tip, n) => {
    const one = blank(13, 10), c = one.getContext('2d'), greens = GREENS[n === 3 ? 2 : n % 2];
    for (let k = 0; k < 9; k++) {
      const x = 2 + Math.floor(r() * 9), tall = 3 + Math.floor(r() * (n === 2 || n === 3 ? 7 : 4)), bend = r() < .4 ? Math.sign(x - 6) : 0, ink = Math.floor(r() * 3);
      c.fillStyle = greens[Math.min(ink, 1)], c.fillRect(x, 10 - tall, 1, tall), c.fillStyle = greens[ink], c.fillRect(x + bend, 10 - tall, 1, Math.ceil(tall / 3));
      if (tip && k % 3 === 0) c.fillStyle = tip, c.fillRect(x + bend, 9 - tall, 2, 2), c.fillStyle = '#fff1c4', c.fillRect(x + bend, 9 - tall, 1, 1);
    }
    return album.add(one);
  });
}
// A sign with a station's name.
function board(album, text, [edge, line, ground, ink]) {
  const pad = blank(1, 1).getContext('2d'), font = '10px "Office Pixel",system-ui,sans-serif';
  pad.font = font;
  let said = text;
  while (said.length > 3 && pad.measureText(said).width > 150) said = `${said.replace(/…$/, '').slice(0, -1)}…`;
  const one = blank(Math.ceil(pad.measureText(said).width) + 12, 17), c = one.getContext('2d'), {width: w, height: h} = one;
  for (const [ink, n] of [[edge, 0], [line, 1], [ground, 2]]) c.fillStyle = ink, c.fillRect(n, n, w - 2 * n, h - 2 * n);
  c.font = font, c.fillStyle = ink, c.textBaseline = 'middle', c.fillText(said, 6, h / 2 + .5);
  return album.add(one);
}

// Everything that stays where it is. `names` has what each city is called.
// `things` is what stands in the cities. The mountains and the lamps, which are simpler from afar, are apart in `detailed`, and what's too small to see from afar in `small`.
// `up` is how much higher than the line the trains run, in tiles: the map says so.
export function build(map, names, things = [], up = 0) {
  const {land, rail, hung} = map, mesh = new Mesh(), small = new Mesh(), detailed = {mesh: new Mesh(), parts: []}, pools = new Mesh(), album = new Album(), at = course(map), {mouths, inside} = tunnels(mesh, detailed, map, at, up);
  const look = biome(land.biome).train, high = (x, y) => land.high(x, y), shady = [], outcrops = [];  // `shady` is what throws a shadow: x, y, how wide and how high
  mesh.plants = small.plants = detailed.mesh.plants = look.plants;
  // What a biome's own builders are given, see its train.js.
  const tools = {Mesh, KIND, MADE, carved, turned, peak, outcrop, jetty, builder, plant, sprite, pool, across, mesh, small, detailed, pools, album, high, at, up, inside, mouths, shady, outcrops, glass: look.glass && new Mesh(), railway: stones => railway(mesh, map, at, stones), beam: () => overhead(mesh, small, map, at, shady)};
  look.railway ? look.railway(tools, map) : tools.railway();
  if (look.mouth) for (const [x, y, z, way] of mouths) look.mouth(tools, {x, y, z, way}, map);

  // The platforms, with their names over them and the people who wait.
  for (const s of rail.stops) {
    const [u, v] = s.along, way = Math.atan2(v, u), side = Math.sign(u * s.dir[1] - v * s.dir[0]), x = s.x - s.dir[0] * .98, y = s.y - s.dir[1] * .98, z = land.track(s.at) / 16 - .06 + up;
    if (look.platform) look.platform(tools, {x, y, z, way, side, stop: s}, map);
    else platform(mesh, x, y, z, way, side), up && legs(mesh, x, y, z, way, up * 16);
    crowd(detailed, map.works.still.filter(t => t.waits === s.key), way + side * Math.PI / 2, look);
    const sign = board(album, names.get(s.key) ?? '', look.board);
    if (sign) mesh.stand(OWN, [x, y, z + 1.3], sign, sign[2] / 40, sign[3] / 40, 0, {data: [0, 0, 1, 0]});
  }

  if (hung && !look.railway) tools.beam();
  const grown = scatter(land, undefined, true);
  let all = grown.next();
  while (!all.done) all = grown.next();
  for (const [u, v, what, z] of all.value) {
    const [x, y] = land.tile(u, v);
    if (!what.width) { sprite(mesh, what, x, y, z), shady.push([x, y, ...look.plants[what]?.shadow ?? [.3, .3]]); continue; }
    if (what.kind) { outcrops.push([x, y, what]), shady.push([x, y, what.wide / 26, what.high / 12]); continue; }  // the biome builds these, see stand()
    const R = what.wide / 27;
    peak(detailed, {x, y, R, H: what.high / 14, G: R / 13, base: (x, y) => land.high(x, y) / 16}, `peak ${x} ${y}`), shady.push([x, y, R * .8, R * .9]);
  }
  // Along the line: grass, flowers and stones, more of them close by, and poles with wires, but for a beam.
  const looks = look.tufts && tufts(album, look.tufts), {stone} = look, r = rng('tufts'), {line, step} = rail, free = (x, y) => { const [i, j] = land.at(x, y); return land.field(land.clear, i, j) > .35 && land.field(land.pond, i, j) < look.dry; };
  for (let n = 0; n < line.length; n++) for (let k = 0; k < 5; k++) {
    const p = at(n * step), out = (.95 + r() * r() * 4.6) * (r() < .5 ? -1 : 1), luck = r(), tuft = looks?.[Math.floor(luck < .72 ? luck * 5.5 : 4 + r() * 4)], size = .75 + r() * .6, [x, y] = across(p, out);
    if (!free(x, y)) continue;
    if (luck > .985 && stone) { const s = stone.size * (.4 + r() * .9); plant(mesh, s, stone, x, y, high(x, y) / 16), shady.push([x, y, stone.shadow[0] * s, stone.shadow[1] * s]); } else if (tuft) small.stand(OWN, [x, y, high(x, y) / 16], tuft, tuft[2] / 58 * size, tuft[3] / 58 * size, .02);
  }
  const GAP = Math.max(1, Math.round(5 / step)), poles = [];
  for (let n = 0; look.poles && !hung && n + GAP <= line.length; n += GAP) {
    const p = at(n * step), [x, y] = across(p, 1.3), ok = !land.bridge[n] && inside(n * step) < 0 && free(x, y);
    poles.push(ok ? pole(mesh, x, y, high(x, y) / 16 - .05, p.way) : null);
    if (ok) shady.push([x, y, .05, 1.2]);
  }
  poles.forEach((ends, n) => { const next = poles[n + 1]; if (ends && next) ends.forEach((a, k) => wire(small, a, next[k])); });

  // Lamps along the streets that are awake, by turns on either side, and the light under each.
  for (const [n, s] of lamplit(land).entries()) {
    if (!s.awake) continue;
    const paved = s.points.filter(p => Math.hypot(p[0] - s.mid[0], p[1] - s.mid[1]) < s.until), first = dice(`${s.key} street ${n}`) * .7;
    const lit = [];
    for (let k = 5; k < paved.length - 1; k += 13) {
      const [x, y] = paved[k], [a, b] = [paved[k + 1][0] - x, paved[k + 1][1] - y], far = (Math.hypot(a, b) || 1) * (k % 2 ? 1.2 : -1.2), [u, v] = [x - b / far, y + a / far], wake = first + k / paved.length * .3;
      lit.push([u, v, high(u, v), wake, Math.atan2(b, a)]);
      pool(pools, u, v, high(u, v) / 16 + .07, 1.15, wake);
    }
    if (lit.length) look.lamps ? look.lamps(tools, lit) : lamps(detailed, lit);
  }
  look.stand?.(tools, map), look.glass?.(tools, map);
  if (biome(land.biome).map.glow !== false) for (const s of rail.stops) pool(pools, s.x - s.dir[0], s.y - s.dir[1], land.track(s.at) / 16 + .15 + up, 1.5, .2);
  return {mesh, small, detailed, pools, glass: tools.glass?.n ? tools.glass : null, mouths, inside, at, ground: ground(map, look.edge), streets: streets(land), shade: shade(land, shady, things), album: album.canvas};
}
// Puts something together from boxes, in sixteenths of a tile from its foot and turned `way`. The graphics card draws what each is made of.
const MADE = {SLABS: 1, BRICK: 2, ROOF: 3, WINDOW: 4, METAL: 5, STRIP: 6, WOOD: 7, GLASS: 8, POSTER: 9};
function builder(mesh, x, y, z, way, wake = 0) {
  const [c, s] = [Math.cos(way), Math.sin(way)], spot = ([u, v, h]) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16], far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k])) / 16;
  // One face, by its corners. What it's made of is drawn as large as it is, or once all over it when it's `whole`.
  const face = (four, ink, made, dim = 1, {whole = false, up = 0} = {}) => {
    const [w, h] = whole ? [1, 1] : [far(four[0], four[1]), far(four[1], four[2])];
    mesh.quad(BUILT, four.map(spot), {uv: [[0, 0], [w, 0], [w, h], [0, h]], data: [...ink.map(v => v / 255 * dim), made], wake, up});
  };
  const box = ([l, r], [b, f], [lo, hi], ink, made, more) => {
    for (const [p, q, dim] of [[[r, b], [r, f], .95], [[l, f], [l, b], .8], [[r, f], [l, f], 1], [[l, b], [r, b], .85]]) face([[...p, lo], [...q, lo], [...q, hi], [...p, hi]], ink, made, dim, more);
    if (!more?.whole) face([[l, b, hi], [r, b, hi], [r, f, hi], [l, f, hi]], ink, made, 1.08, {up: 1});
  };
  return {face, box};
}
// A pier of boards on posts, from the beach out to a landing stage. `z` is how high the beach is there.
function jetty(mesh, {from: [x, y], to, way: [a, b]}, z) {
  const {face, box} = builder(mesh, x, y, 0, Math.atan2(b, a)), long = Math.hypot(to[0] - x, to[1] - y) * 16, last = long - STAGE_AT * 16, [thin, wide] = PIER.map(v => v * 16), RAMP = 9, low = z * 16 + .4;
  const BOARDS = [186, 138, 86], EDGE = [142, 98, 62], POSTS = [86, 58, 46];
  const deck = (l, r, w, h, g) => {  // the boards lie across, and what holds them shows along the sides
    face([[l, w, h], [l, -w, h], [r, -w, g], [r, w, g]].map(([u, v, k]) => [u, v, k]), BOARDS, MADE.WOOD, 1.06, {up: 1});
    for (const s of [-1, 1]) face([[l, w * s, h - 1.1], [r, w * s, g - 1.1], [r, w * s, g], [l, w * s, h]], EDGE, MADE.WOOD, s > 0 ? 1 : .8);
    face([[l, w, h - 1.1], [l, -w, h - 1.1], [r, -w, g - 1.1], [r, w, g - 1.1]], EDGE, MADE.WOOD, .55);
  };
  deck(0, RAMP, thin, low, DECK), deck(RAMP, last, thin, DECK, DECK), deck(last, long, wide, DECK, DECK);
  for (const u of [last, long]) face([[u, -wide, DECK - 1.1], [u, wide, DECK - 1.1], [u, wide, DECK], [u, -wide, DECK]], EDGE, MADE.WOOD, u === long ? .95 : .8);
  const post = (u, v, up) => box([u - .7, u + .7], [v - .7, v + .7], [-14, up], POSTS, MADE.WOOD);
  for (let u = RAMP; u < last - 4; u += 12.8) for (const s of [-1, 1]) post(u, (thin + .3) * s, DECK + .3);
  for (const u of [last + 1, long - .6]) for (const s of [-1, 1]) post(u, (wide - .4) * s, DECK + 3.4);  // to tie a boat to
}
// What a boat leaves behind it on the water, as a model of its own.
export function wake() {
  const mesh = new Mesh();
  for (let k = 0; k < 13; k++) for (const s of [-1, 1]) {
    const d = -.4 - k * .13, w = (.13 + k * .032) * s, l = .055 + (k % 3) * .012, t = .016 + .016 * (1 - k / 13), dim = 1 - k * .022;
    if ((k + s) % 5) mesh.quad(PLAIN, [[d - l, w - t, 0], [d + l, w - t, 0], [d + l, w + t, 0], [d - l, w + t, 0]], {data: [.84 * dim, .93 * dim, .91 * dim, 0]});
  }
  return mesh;
}
// A station's platform: a waiting room of brick at the back, benches, and a roof on iron posts. `side` is where the track is, 1 or -1 across.
const STONE = [140, 142, 158], IRON = [52, 74, 80], TIN = [94, 168, 152], BRICKS = [158, 92, 74], PLANKS = [148, 100, 66], LIGHT = [255, 214, 132];
function platform(mesh, x, y, z, way, side) {
  const {face, box} = builder(mesh, x, y, z, way), across = ([a, b]) => side > 0 ? [a, b] : [-b, -a], block = (u, v, ...more) => box(u, across(v), ...more), wall = (l, r, v, lo, hi, ...more) => face([[l, v * side, lo], [r, v * side, lo], [r, v * side, hi], [l, v * side, hi]], ...more);
  block([-29, 29], [-6.5, 6.5], [-3, 3], STONE, MADE.SLABS);
  for (const [a, b, ink, made] of [[4.3, 5.7, [222, 180, 78], MADE.STRIP], [6, 6.5, [226, 226, 222], MADE.SLABS]]) face([[-29, a * side, 3.06], [29, a * side, 3.06], [29, b * side, 3.06], [-29, b * side, 3.06]], ink, made, 1, {up: 1});
  // The waiting room, with a door between its windows, and posters on both ends of the wall.
  block([-13, 13], [-6, -4.7], [3, 14.6], BRICKS, MADE.BRICK), block([-13.3, 13.3], [-6.2, -4.5], [3, 4.1], [112, 108, 116], MADE.SLABS);
  for (const v of [-4.66, -6.04]) {
    for (const u of [-8.6, -4.4, 4.4, 8.6]) wall(u - 1.6, u + 1.6, v, 6, 11.4, LIGHT, MADE.WINDOW, 1, {whole: true});
    wall(-1.9, 1.9, v, 3, 12.8, [70, 104, 92], MADE.WINDOW, .9, {whole: true});
  }
  for (const [u, ink] of [[-11.7, [196, 84, 70]], [11.7, [82, 128, 176]]]) wall(u - .9, u + .9, -4.66, 6.8, 10, ink, MADE.POSTER, 1, {whole: true});
  for (const u of [-6.5, 6.5]) {  // benches
    block([u - 3, u + 3], [-3.9, -2.6], [4.7, 5.1], PLANKS, MADE.WOOD);
    for (const d of [-2.5, 2.5]) block([u + d - .2, u + d + .2], [-3.7, -2.8], [3, 4.7], IRON, MADE.METAL);
  }
  for (const u of [-18.5, -9.5, 9.5, 18.5]) {  // posts, each with a foot, a head and a lamp that hangs beside it
    block([u - .75, u + .75], [2, 3.5], [3, 4], IRON, MADE.METAL), block([u - .38, u + .38], [2.37, 3.13], [4, 15], IRON, MADE.METAL), block([u - .9, u + .9], [1.8, 3.7], [14, 14.8], IRON, MADE.METAL);
    block([u + 3.4, u + 5.4], [-.6, .6], [13.4, 14.4], LIGHT, MADE.GLASS, {whole: true});
  }
  // The roof: two slopes with an edge all round, and boards under it.
  const [L, F, B, LOW, TOP] = [21, 5.4, -6.6, 15, 18.4], ridge = -.6 * side, [f, b] = [F * side, B * side];
  for (const [v, dim] of [[f, 1.06], [b, .86]]) face([[-L, v, LOW + .7], [L, v, LOW + .7], [L, ridge, TOP], [-L, ridge, TOP]], TIN, MADE.ROOF, dim, {up: 1});
  for (const [u, dim] of [[L, .8], [-L, .7]]) face([[u, f, LOW + .7], [u, b, LOW + .7], [u, ridge, TOP], [u, ridge, TOP]], [214, 206, 184], MADE.WOOD, dim);
  for (const [p, q, dim] of [[[-L, f], [L, f], 1], [[-L, b], [L, b], .8], [[L, f], [L, b], .9], [[-L, f], [-L, b], .75]]) face([[...p, LOW - .2], [...q, LOW - .2], [...q, LOW + .8], [...p, LOW + .8]], [58, 104, 98], MADE.METAL, dim);
  face([[-L, f, LOW], [L, f, LOW], [L, b, LOW], [-L, b, LOW]], [116, 88, 70], MADE.WOOD, .8);
  for (const u of [-6, 6]) block([u - .3, u + .3], [-.9, -.3], [18, 21], IRON, MADE.METAL);  // they hold the sign
}
// What holds a platform that's as high as a hanging train: legs, and a lift in the middle.
function legs(mesh, x, y, z, way, high) {
  const {box} = builder(mesh, x, y, z, way), low = -high - 3;
  for (const u of PROPS.flatMap(p => [-p, p])) box([u - 1.6, u + 1.6], [-2.2, 2.2], [low, -3], CONCRETE, MADE.SLABS);
  box([-3.4, 3.4], [-3, 3], [low, -3], LIGHT, MADE.GLASS, {whole: true});
}
// Someone who waits, 26 cubes tall. They look the way of u.
const SKINS = [[242, 200, 168], [222, 170, 130], [168, 112, 80], [112, 74, 56]], HAIR = [[58, 40, 36], [112, 66, 40], [206, 156, 84], [40, 38, 50], [150, 150, 160], [164, 74, 48]];
const TOPS = [[196, 84, 70], [82, 128, 176], [96, 160, 144], [226, 170, 74], [138, 104, 168], [226, 222, 212], [72, 82, 110]], LEGS = [[52, 58, 88], [74, 70, 78], [110, 92, 74], [44, 46, 58]], DEEP = .78;
function person(seed) {
  const pick = (all, n) => all[Math.floor(dice(`${seed} ${n}`) * all.length)], luck = n => dice(`${seed} ${n}`), skin = pick(SKINS, 'skin'), hair = pick(HAIR, 'hair'), top = pick(TOPS, 'top'), legs = pick(LEGS, 'legs'), dim = (c, k = DEEP) => c.map(v => v * k);
  const long = luck('long') < .45, coat = luck('coat') < .4, bag = luck('bag') < .5 ? Math.sign(luck('hand') - .5) : 0, hat = luck('hat') < .25, scarf = luck('scarf') < .35 && pick(TOPS, 'scarf');
  return (u, v, z) => {
    const a = Math.abs(v), out = u ** 2 / 9 + v ** 2 / 12;
    if (bag && v * bag > 5 && v * bag < 7 && a < 7) { if (z > 4 && z < 9 && Math.abs(u) < 3) return z === 8 ? [92, 60, 44] : [142, 92, 60]; }
    if (z < 2) return a > .4 && a < 3 && u > -2 && u < 3.4 ? [40, 36, 46] : null;  // shoes
    if (z < 9) return a > (z > 7 ? -1 : .4) && a < 3 && Math.abs(u) < 2 ? coat && z > 5 ? dim(top, .9) : a > 2 ? dim(legs) : legs : null;
    if (a > 3.2) {  // arms, down to the hands
      if (a > 5 || Math.abs(u) > 1.2 || z > 16 || z < 8) return null;
      return z < 10 ? skin : dim(top, z > 14 ? 1 : .86);
    }
    if (z < 17) {
      if (Math.abs(u) > 2 || z === 16 && a > 2.6) return null;
      if (z === 9 && !coat) return [60, 46, 44];  // a belt
      if (scarf && z > 14) return scarf;
      if (u > 1 && a < 1) return coat ? z % 3 === 0 ? [236, 214, 150] : dim(top) : z > 13 ? [240, 236, 226] : top;
      return top;
    }
    if (z === 17) return Math.abs(u) < 1.2 && a < 1.2 ? scarf || dim(skin, .85) : long && u < -1 && a < 3 && u > -3 ? hair : null;
    if (z < 24) {  // the head
      if (out > 1.02) return null;
      if (hat && z > 22) return pick(TOPS, 'cap');
      if (z > 22 || u < -.6 && (long || z > 19) || z > 20 && a > 2.2) return z % 2 ? hair : dim(hair, .9);
      if (u > 1.8 && z === 20 && a > .8 && a < 2) return [38, 32, 44];  // eyes
      if (u > 1.8 && z === 18 && a < 1) return dim(skin, .72);
      return u > 1 && z === 19 && a > 1.4 ? [skin[0], skin[1] * .86, skin[2] * .84] : skin;
    }
    return z === 24 && out < .62 ? hat ? dim(pick(TOPS, 'cap'), 1.1) : hair : null;
  };
}
// Those on a platform, who face the track, and from afar the map's own figures.
function crowd({mesh, parts}, all, way, look) {
  if (!all.length) return;
  const from = mesh.i.length, SMALLER = 48;
  for (const t of all) {
    const seed = `${t.x} ${t.y}`, turn = way + (dice(`${seed} turn`) - .5) * 1.3, [c, s] = [Math.cos(turn), Math.sin(turn)], size = SMALLER / (.94 + dice(`${seed} tall`) * .14);
    const spot = (u, v, h) => [t.x + .5 + (u * c - v * s) / size, t.y + .5 + (u * s + v * c) / size, (t.z + .1) / 16 + h / size];
    const paint = (look.people ?? person)(seed, mesh, p => spot(...p)); if (paint) carved(mesh, [8, 14, 25], paint, spot);
  }
  const half = mesh.i.length, mid = k => all.reduce((sum, t) => sum + t[k] + .5, 0) / all.length;
  for (const t of all) sprite(mesh, t.name, t.x + .5, t.y + .5, t.z);
  parts.push({x: mid('x'), y: mid('y'), r: 3, levels: [{off: 0, from, many: half - from}, {off: 26, from: half, many: mesh.i.length - half}]});
}
// The lamps along a street, as [x, y, how high the ground is, when it comes on, which way]: a post with a lantern, and from afar the map's own.
function lamps({mesh, parts}, all) {
  const from = mesh.i.length, DARK = [58, 60, 76];
  for (const [x, y, z, wake, way] of all) {
    const {face, box} = builder(mesh, x, y, z / 16, way, wake), ring = (r, h) => [[-r, -r, h], [r, -r, h], [r, r, h], [-r, r, h]];
    const cone = (r, lo, R, hi, ink, made, more) => { const [a, b] = [ring(r, lo), ring(R, hi)]; for (let k = 0; k < 4; k++) face([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], ink, made, [.85, 1, .95, .75][k], more); };
    box([-.95, .95], [-.95, .95], [-1, 1.2], DARK, MADE.METAL), cone(.7, 1.2, .34, 3, DARK, MADE.METAL), cone(.34, 3, .28, 14, DARK, MADE.METAL);
    box([-.6, .6], [-.6, .6], [8.6, 9.1], DARK, MADE.METAL), cone(.3, 14, 1, 15, DARK, MADE.METAL);
    cone(.95, 15, 1.4, 18, LIGHT, MADE.GLASS, {whole: true}), cone(1.8, 18, .3, 19.4, DARK, MADE.METAL, {up: 1}), cone(.3, 19.4, .1, 20.4, DARK, MADE.METAL);
  }
  const half = mesh.i.length, [l, r, t, b] = [[Math.min, 0], [Math.max, 0], [Math.min, 1], [Math.max, 1]].map(([f, k]) => f(...all.map(o => o[k])));
  for (const [x, y, z, wake] of all) sprite(mesh, 'lamppost', x, y, z, {wake, data: [1, 0, 0, 0]});
  parts.push({x: (l + r) / 2, y: (t + b) / 2, r: Math.hypot(r - l, b - t) / 2 + 1, levels: [{off: 0, from, many: half - from}, {off: 28, from: half, many: mesh.i.length - half}]});
}
// A pole along the line, in blocks, with an arm. Gives where its wires hang.
function pole(mesh, x, y, z, way) {
  const [c, s] = [Math.cos(way), Math.sin(way)], TALL = 1.75, spot = (u, v, h) => [x + u * c - v * s, y + u * s + v * c, z + h];
  const box = (u, v, a, w, d, b, ink) => [[[-1, -1], [1, -1], .8], [[1, -1], [1, 1], 1], [[1, 1], [-1, 1], .9], [[-1, 1], [-1, -1], .65]].forEach(([p, q, dim]) => mesh.quad(PLAIN, [[p, a], [q, a], [q, b], [p, b]].map(([[i, j], h]) => spot(u + i * w, v + j * d, h)), {data: [...ink.map(k => k / 255 * dim), 0]}));
  box(0, 0, 0, .032, .032, TALL, [112, 82, 62]), box(0, 0, TALL - .2, .022, .27, TALL - .15, [92, 66, 52]);
  const ends = [-.24, .24].map(v => (box(0, v, TALL - .15, .016, .016, TALL - .09, [201, 212, 216]), spot(0, v, TALL - .1)));
  return ends;
}
function wire(mesh, a, b) {
  const at = t => a.map((v, k) => v + (b[k] - v) * t - (k === 2 ? .5 * t * (1 - t) : 0));
  for (let k = 0; k < 6; k++) { const [p, q] = [at(k / 6), at((k + 1) / 6)], down = ([x, y, z]) => [x, y, z - .016]; mesh.quad(PLAIN, [down(p), down(q), q, p], {data: [.11, .1, .14, 0]}); }
}
// Where the sun doesn't get to, from right above, over the same ground as the streets.
const AWAY = [.66, -.75], LONG = .8;  // which way shadows fall, and how long they are for what's one high
function shade({X, Y}, shady, things) {
  const span = f => { let [lo, hi] = [Infinity, -Infinity]; for (const v of f) lo = Math.min(lo, v), hi = Math.max(hi, v); return [lo, hi]; }, [[l, r], [t, b]] = [span(X), span(Y)], S = Math.min(10, 4096 / Math.max(r - l, b - t));
  const canvas = blank(Math.ceil((r - l) * S), Math.ceil((b - t) * S)), c = canvas.getContext('2d');
  c.fillStyle = '#000', c.fillRect(0, 0, canvas.width, canvas.height), c.setTransform(S, 0, 0, S, -l * S, -t * S), c.fillStyle = '#fff';
  const turn = Math.atan2(AWAY[1], AWAY[0]);
  for (const [x, y, w, h] of shady) { const far = h * LONG / 2; c.beginPath(), c.ellipse(x + AWAY[0] * far, y + AWAY[1] * far, w * .8 + far, w, turn, 0, 7), c.fill(); }
  const tall = new Map();
  for (const {name, x, y, z = 0} of things) if (name && WHERE[name][6] > 1) { const key = `${x} ${y}`, was = tall.get(key); tall.set(key, {x, y, wide: 2.75, high: Math.max(was?.high ?? 0, z / 16 + .9)}); }
  for (const {x, y, wide, high} of tall.values()) for (let far = 0, end = Math.min(3.5, high * LONG); far <= end; far += .25) c.fillRect(x + .1 + AWAY[0] * far, y + .1 + AWAY[1] * far, wide, wide);
  return canvas;
}
const pool = (mesh, x, y, z, r, wake) => mesh.quad(POOL, [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]], {uv: [[-1, -1], [1, -1], [1, 1], [-1, 1]], wake});
// A sprite one tile wide that looks the same from any side: its foot is in the middle of the tile, eight rows under where the sheet says.
// People and sheep are drawn large on the map, to be seen at all. Next to a house of the same size they're about half that.
const SMALL = /^(walker|sheep)/;
function sprite(mesh, name, x, y, z, more) {
  const round = mesh.plants?.[name];  // the biome's own, see its train.js
  if (round) return plant(mesh, round.size * (.85 + dice(`${x} ${y} size`) * .4), round, x, y, z / 16, more);
  const size = (SMALL.test(name) ? .5 : 1) / 16;
  const [sx, sy, w, h, , ay] = WHERE[name];
  mesh.stand(SHEET, [x, y, z / 16], [sx, sy, w, h], w * size, h * size, (h - ay - 8) * size, more);
}
// Something round, which the graphics card works out, by default from a few balls: `what` says which, and `reach` how far it gets aside and up.
function plant(mesh, size, {what, reach}, x, y, z, more) {
  const [a, h] = reach.map(v => v * size);
  mesh.quad(PLANT, [[x, y, z]], {aside: [[-a, -.08], [a, -.08], [a, h], [-a, h]], data: [size, dice(`${x} ${y}`), what, 0], ...more});
}

// The map's own things, a city at a time, with its data center apart as the lights of that change all the time. Pictures without a name have no shape
// to build: what they show is for the biome's `stand` to build.
export function sorted(scene) {
  const sets = new Map();
  for (const t of scene.things) if (t.name) { const key = `${t.group} ${central(t.name) ? 'dc' : ''}`; sets.has(key) ? sets.get(key).push(t) : sets.set(key, [t]); }
  return sets;
}
// The houses among them. The map has them a pixel above the land, which would show from down here, so the walls of those that stand right on it go on
// into the ground.
const DEEP_IN = .15;
export function houses(scene, all, far = false) {
  const mesh = new Mesh();
  mesh.plants = biome(scene.site.land.biome).train.plants;
  for (const t of all) {
    const asleep = +(scene.dusk.get(t.group) > .5), name = asleep && t.dark || t.name, all = faces(name, far), z = (t.z ?? 0) / 16;
    if (!all) { if (WHERE[name][6] === 1) sprite(mesh, name, t.x + .5, t.y + .5, t.z ?? 0, {asleep}); continue; }
    const wake = dice(`${t.x} ${t.y}`), sunk = grounded(name) ? DEEP_IN : 0;
    for (const f of all) mesh.quad(SHEET, f.at.map(p => [t.x + p[0], t.y + p[1], z + (p[2] || -sunk)]), {uv: f.uv, wake, asleep, up: +f.up, data: f.slope === undefined ? NONE : f.high.map(h => [0, f.slope, h, 1])});
  }
  return mesh;
}
// The lights of the sprites in use go on a sheet of their own, by `put(x, y, image)`. `had` says what's on it already.
export function light(had, names, put) {
  for (const name of names) {
    if (had.has(name)) continue;
    had.add(name);
    const on = name === 'lamppost' ? null : glowing(name);
    if (!on) continue;
    const [x, y, w, h] = WHERE[name], image = new ImageData(w, h);
    new Uint32Array(image.data.buffer).set(on);
    put(x, y, image);
  }
}

// The cars on the streets and the boats on the sea. The map works out where all of them are at once, along with its trains and what each looks like from above. That takes
// longer than all else a picture from a train needs, and only the cars near by show in it. So it's asked where they'll be a BEAT from now, and until
// then they go straight there from where they were.
export const BEAT = .25;
export class Traffic {
  at(s, clock) {
    const now = s.clock;
    s.clock = clock, s.tick(0), s.clock = now;
    const {autos, afloat, carved} = biome(s.site.land.biome).map, driven = new Set([...autos, ...afloat, ...carved]);
    return s.moving.filter(t => driven.has(t.art));
  }
  // Those that are `near(x, y, art)`, each to `show(art, x, y, z, way, ahead)`.
  each(s, near, show) {
    const beat = Math.floor(s.clock / BEAT), f = s.clock / BEAT - beat;
    if (this.s !== s || this.beat !== beat) Object.assign(this, {from: this.s === s && this.beat === beat - 1 ? this.to : this.at(s, beat * BEAT), to: this.at(s, (beat + 1) * BEAT), s, beat});
    this.from.forEach((a, k) => {
      if (!near(a.x, a.y, a.art)) return;
      const b = this.to[k], turn = Math.atan2(Math.sin(b.way - a.way), Math.cos(b.way - a.way));
      if (Math.abs(turn) > 1) { const {x, y, z, way} = f < .5 ? a : b; return show(a.art, x, y, z, way, a.ahead); }  // it turns back at the end of a street
      show(a.art, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, a.way + turn * f, a.ahead);
    });
  }
}

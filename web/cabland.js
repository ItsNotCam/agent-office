// The land of the map in 3D, for the view from a train's cab: the ground, the line, its bridges and tunnels, the houses and the woods.
import {WHERE} from './atlas.js';
import {CELL, rgb, rng} from './ground.js';
import {glowing} from './daylight.js';
import {CROPS, DIRT, PAVING, scatter} from './paint.js';
import {faces} from './shapes.js';
import {dice} from './traffic.js';
import {MOUTH, PLATFORM, platform, portal} from './voxel.js';

export const KIND = {PLAIN: 0, SHEET: 1, OWN: 2, BRIDGE: 3, RAIL: 4, TUNNEL: 5, BANK: 6, ROCK: 7, POOL: 8, PLANT: 9};
export const FLOATS = 15;  // each corner's: place 3, aside 2, in the picture 2, data 4, and kind, when its lights come on, asleep, up
const {PLAIN, SHEET, OWN, BRIDGE, RAIL, TUNNEL, BANK, ROCK, POOL, PLANT} = KIND, ZERO = [[0, 0], [0, 0], [0, 0], [0, 0]], NONE = [0, 0, 0, 0];
const blank = (width, height) => Object.assign(document.createElement('canvas'), {width, height}), css = h => `#${h.toString(16).padStart(6, '0')}`;

// Four-sided faces, gathered for the graphics card.
export class Mesh {
  constructor() { this.v = new Float32Array(FLOATS * 4096), this.n = 0, this.i = []; }
  // `at` is four corners, or one for a picture that always faces you, which reaches `aside` of it.
  quad(kind, at, {uv = ZERO, data = NONE, aside = ZERO, wake = 0, asleep = 0, up = 0} = {}) {
    if ((this.n + 4) * FLOATS > this.v.length) { const more = new Float32Array(this.v.length * 2); more.set(this.v), this.v = more; }
    for (let k = 0, o = this.n * FLOATS; k < 4; k++, o += FLOATS) {
      const p = at.length === 1 ? at[0] : at[k], d = data.length === 4 && typeof data[0] === 'number' ? data : data[k];
      this.v.set([p[0], p[1], p[2], aside[k][0], aside[k][1], uv[k][0], uv[k][1], d[0], d[1], d[2], d[3], kind, wake, asleep, up], o);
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

// Something carved from tiny cubes, see voxel.js, as the sides of them that show. `place` says where each spot of it goes.
export function carved(mesh, [long, wide, high], paint, place = (u, v, z) => [u / 16, v / 16, z / 16]) {
  const [nu, nv] = [long, wide].map(Math.ceil), at = (i, j, z) => z < 0 || z >= high || i < 0 || j < 0 || i >= nu || j >= nv ? null : paint(i - (nu - 1) / 2, j - (nv - 1) / 2, z);
  const SIDES = [[1, 0, 0, .98], [-1, 0, 0, .8], [0, 1, 0, .92], [0, -1, 0, .84], [0, 0, 1, 1.08], [0, 0, -1, .5]];
  for (let z = 0; z < high; z++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const ink = at(i, j, z);
    if (!ink) continue;
    const u = i - nu / 2, v = j - nv / 2;
    for (const [a, b, c, shade] of SIDES) {
      if (at(i + a, j + b, z + c)) continue;
      const four = a ? [[a > 0, 0, 0], [a > 0, 1, 0], [a > 0, 1, 1], [a > 0, 0, 1]] : b ? [[0, b > 0, 0], [1, b > 0, 0], [1, b > 0, 1], [0, b > 0, 1]] : [[0, 0, c > 0], [1, 0, c > 0], [1, 1, c > 0], [0, 1, c > 0]];
      mesh.quad(PLAIN, four.map(([x, y, w]) => place(u + +x, v + +y, z + +w)), {data: [...ink.slice(0, 3).map(q => Math.min(1, q / 255 * (ink[3] ? 1 : shade))), ink[3] ? 1 : 0], up: +(c > 0)});
    }
  }
}

// Puts the triangles of one part of the land after another, in squares of so many tiles, so that only those in view have to be drawn. What
// reaches far, like the land past the edge of the map, is a part of its own. Each has its middle, how far it reaches, and which triangles.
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
  for (const {list, l, r, t, b} of all.values()) out.set(list, from), parts.push({x: (l + r) / 2, y: (t + b) / 2, r: Math.hypot(r - l, b - t) / 2 + 1, from, many: list.length}), from += list.length;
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

function railway(mesh, map, at) {
  const {rail: {line, step, bores}, land: {bridge, spans, natural, run}} = map, N = line.length, bank = [.15, .27, .165, 0];
  const inside = n => { for (const b of bores) { const k = ((n - b.from) % N + N) % N, deep = b.to - b.from; if (k <= deep) return Math.min(k, deep - k) * step; } return -1; };
  const SKIP = 3;
  for (let n = 0; n < N; n += SKIP) {
    const m = Math.min(n + SKIP, N), p = at(n * step), q = at(m * step), [i, j] = [inside(n), inside(m % N)].map(d => d < 0 ? 1 : Math.exp(-d * 1.6));
    const four = [[p, -EDGE], [p, EDGE], [q, EDGE], [q, -EDGE]].map(([o, v]) => across(o, v, BED));
    mesh.quad(RAIL, four, {uv: [[-EDGE, n * step], [EDGE, n * step], [EDGE, m * step], [-EDGE, m * step]], data: [[i, 0, 0, 0], [i, 0, 0, 0], [j, 0, 0, 0], [j, 0, 0, 0]], up: 1});
    if (i === 1 && j === 1 && !bridge[n] && !bridge[m % N]) for (const s of [-1, 1]) mesh.quad(BANK, [across(p, s * EDGE, BED), across(q, s * EDGE, BED), across(q, s * FOOT, -.7), across(p, s * FOOT, -.7)], {data: bank, up: 1});
  }
  // Bridges have a stone wall with arches on both sides. `uv` is how far along an arch, and how many sixteenths of a tile below its top.
  for (const [a, b] of spans) for (const side of [-EDGE, EDGE]) {
    const arches = Math.max(1, Math.round((b - a) / 20));
    for (let n = a; n < b; n += 2) {
      const m = Math.min(b, n + 2), ends = [n, m].map(k => {
        const w = (k + N) % N, top = across(at(k * step), side, .1), deep = Math.max(2, run[w] - Math.min(run[w], natural[w]) + 14);
        return {top, low: [top[0], top[1], top[2] - deep / 16], deep, t: (k - a) / (b - a) * arches};
      });
      mesh.quad(BRIDGE, [ends[0].top, ends[1].top, ends[1].low, ends[0].low], {uv: [[ends[0].t, 0], [ends[1].t, 0], [ends[1].t, ends[1].deep], [ends[0].t, ends[0].deep]]});
    }
  }
}

// Smooth noise from 0 to 1, for the shape of a mountain.
function lumps(r) {
  const all = Float32Array.from({length: 4096}, r), ease = t => t * t * (3 - 2 * t), at = (i, j) => all[(j & 63) * 64 + (i & 63)];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), a = at(i, j), b = at(i, j + 1); return (a + (at(i + 1, j) - a) * u) * (1 - v) + (b + (at(i + 1, j + 1) - b) * u) * v; };
}

// A mountain with ridges and gullies, `R` tiles from its middle to its foot and `H` high, in squares of `G`. `cut` may change how high a spot is.
function mountain(mesh, {x: mx, y: my, R, H, G, r, base, cut = (x, y, z) => z}) {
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
    if (four.some(([p, q]) => get(p, q) > low[q * W + p] - .45)) mesh.quad(ROCK, four.map(p => spot(...p)), {data: four.map(p => data(...p))});
  }
}

const WALL = .5625, HALF = .37;  // how high a tunnel's wall is before it bends into the arch, and half its width: as in its mouth
const ARCH = [[-HALF, BED], [-HALF, WALL], ...[1, 2, 3, 4, 5, 6, 7].map(k => [-HALF * Math.cos(k * Math.PI / 8), WALL + HALF * Math.sin(k * Math.PI / 8)]), [HALF, WALL], [HALF, BED]];
function tunnels(mesh, map, at) {
  const {rail: {line, step, bores}, land} = map, N = line.length, mouths = [], long = N * step;
  bores.forEach((b, which) => {
    const from = b.from * step, to = b.to * step, r = rng(`tunnel ${which} in 3d`);
    for (let d = from - .1; d < to + .1; d += .24) {
      const e = Math.min(to + .1, d + .24), p = at(d), q = at(e), open = [d, e].map(k => Math.exp(-Math.max(0, Math.min(k - from, to - k)) * 1.6));
      for (let k = 0, round = 0; k < ARCH.length - 1; k++) {
        const [a, c] = [ARCH[k], ARCH[k + 1]], more = round + Math.hypot(c[0] - a[0], c[1] - a[1]);
        mesh.quad(TUNNEL, [across(p, ...a), across(q, ...a), across(q, ...c), across(p, ...c)], {uv: [[d - from, round], [e - from, round], [e - from, more], [d - from, more]], data: [[open[0], a[1], 0, 0], [open[1], a[1], 0, 0], [open[1], c[1], 0, 0], [open[0], c[1], 0, 0]]});
        round = more;
      }
    }
    for (const [d, sign] of [[from, -1], [to, 1]]) {
      const {x, y, z, way} = at(d), [c, s] = [Math.cos(way) * sign, Math.sin(way) * sign];
      mouths.push([x, y, z, Math.atan2(s, c)]);
      carved(mesh, MOUTH, (u, v, w) => u < 7 || (w < 9 ? Math.abs(v) < 5.8 : v * v + (w - 9) ** 2 < 34) ? null : portal(u, v, w), (u, v, w) => [x + ((u / 16 - .55) * c - v / 16 * s), y + ((u / 16 - .55) * s + v / 16 * c), z - .06 + w / 16]);
    }

    // The mountain over it. The line comes up to its mouths through a cutting.
    const near = [], base = land.high(b.x, b.y) / 16;
    for (let k = b.from - 40; k <= b.to + 40; k += 2) near.push([...line[(k + 2 * N) % N], k]);
    mountain(mesh, {x: b.x, y: b.y, R: b.wide / 22.6 + .35, H: b.high / 8, G: .11, r, base: () => base, cut: (x, y, z, ridge) => {
      let best = 99, which = 0;
      for (const [p, q, k] of near) { const d = Math.hypot(p - x, q - y); if (d < best) best = d, which = k; }
      const track = land.track(which * step) / 16;
      return which < b.from || which > b.to ? Math.min(z, track - .5 + Math.max(0, best - .72) * (2.2 + ridge)) : best < 1.1 ? Math.max(z, track + 1.25 + ridge * .5 - Math.max(0, best - .7)) : z;
    }});
  });
  return {mouths, inside: d => bores.reduce((most, b) => { const u = ((d - b.from * step) % long + long) % long, deep = (b.to - b.from) * step; return u < deep ? Math.max(most, Math.min(u, deep - u)) : most; }, -1)};
}

// ---------- the ground ----------

// Its corners are the cells of ground.js, as [x, y, height, water, green, light]. Past the edge of the map it goes on as it was there.
function ground({land, rail: {line}}) {
  const {cols, rows, cells, X, Y, rise, pond, green, run, bridge, bored, at} = land, v = new Float32Array((cells + 2 * (cols + rows)) * 6), low = Float32Array.from(rise), i = [];
  // Where the line runs, the ground keeps below it.
  line.forEach(([x, y], n) => {
    if (bridge[n]) return;
    const [u, w] = at(x, y).map(k => k / CELL), z = run[n] - (bored[n] ? 6 : 2.2);
    for (let r = Math.max(0, Math.floor(w - 3)); r <= Math.min(rows - 1, w + 3); r++) for (let c = Math.max(0, Math.floor(u - 5)); c <= Math.min(cols - 1, u + 5); c++) {
      const k = r * cols + c;
      if (low[k] > z && Math.hypot(X[k] - x, Y[k] - y) < 1.2) low[k] = z;
    }
  });
  for (let k = 0; k < cells; k++) {
    const c = k % cols, r = Math.floor(k / cols), e = c && c < cols - 1 ? (rise[k + 1] - rise[k - 1]) / 16 : 0, s = r && r < rows - 1 ? (rise[k + cols] - rise[k - cols]) / 32 : 0;
    v.set([X[k], Y[k], low[k] / 16, pond[k], green[k], e * .62 - s * .16], k * 6);
    if (c < cols - 1 && r < rows - 1) i.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols);
  }
  const rim = [...Array(cols).keys(), ...Array.from({length: rows}, (_, r) => r * cols + cols - 1), ...Array.from({length: cols}, (_, c) => cells - 1 - c), ...Array.from({length: rows}, (_, r) => (rows - 1 - r) * cols)];
  const mid = [X[cells >> 1], Y[cells >> 1]];
  rim.forEach((k, n) => {
    const d = Math.hypot(X[k] - mid[0], Y[k] - mid[1]) || 1, out = cells + n, next = (n + 1) % rim.length;
    v.set([X[k] + (X[k] - mid[0]) / d * 160, Y[k] + (Y[k] - mid[1]) / d * 160, low[k] / 16, Math.min(-.5, pond[k]), green[k], 0], out * 6);
    i.push(k, rim[next], cells + next, k, cells + next, out);
  });
  return {v, i: new Uint32Array(i)};
}

// The streets, squares and fields from right above, see-through where there's only grass. `of` is [left, top, wide, high] in tiles.
function streets({X, Y, yards, streets, fields}) {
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
  return {canvas, of: [l, t, canvas.width / S, canvas.height / S]};
}

// ---------- what stands on it ----------

// Clumps of grass, reeds and flowers, some looks each.
function tufts(album) {
  const r = rng('blades'), GREENS = [['#2b5531', '#42733c', '#6a9c4b'], ['#23472c', '#356336', '#4f8a45'], ['#4a6b35', '#7d8f45', '#b9ad5c']], TIPS = [null, null, null, null, '#e8c266', '#e9e6f2', '#d98aa0', '#9fb4e8'];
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
function board(album, text) {
  const pad = blank(1, 1).getContext('2d'), font = '10px "Office Pixel",system-ui,sans-serif';
  pad.font = font;
  let said = text;
  while (said.length > 3 && pad.measureText(said).width > 150) said = `${said.replace(/…$/, '').slice(0, -1)}…`;
  const one = blank(Math.ceil(pad.measureText(said).width) + 12, 17), c = one.getContext('2d'), {width: w, height: h} = one;
  for (const [ink, n] of [['#0c1f17', 0], ['#5d9a63', 1], ['#25503a', 2]]) c.fillStyle = ink, c.fillRect(n, n, w - 2 * n, h - 2 * n);
  c.font = font, c.fillStyle = '#f3f8e6', c.textBaseline = 'middle', c.fillText(said, 6, h / 2 + .5);
  return album.add(one);
}

// Everything that stays where it is. `names` has what each city is called.
// `things` is what stands in the cities.
export function build(map, names, things = []) {
  const {land, rail} = map, mesh = new Mesh(), pools = new Mesh(), album = new Album(), at = course(map), {mouths, inside} = tunnels(mesh, map, at);
  railway(mesh, map, at);

  // The platforms, with their names over them and the people who wait.
  for (const s of rail.stops) {
    const [u, v] = s.along, way = Math.atan2(v, u), side = Math.sign(u * s.dir[1] - v * s.dir[0]), [c, n] = [Math.cos(way), Math.sin(way)], x = s.x - s.dir[0] * .98, y = s.y - s.dir[1] * .98, z = land.track(s.at) / 16 - .06;
    carved(mesh, PLATFORM, platform(side), (a, b, h) => [x + (a * c - b * n) / 16, y + (a * n + b * c) / 16, z + h / 16]);
    const sign = board(album, names.get(s.key) ?? '');
    if (sign) mesh.stand(OWN, [x, y, z + 1.25], sign, sign[2] / 40, sign[3] / 40, 0, {data: [0, 0, 1, 0]});
  }
  const people = map.works.still.filter(t => t.name);
  for (const t of people) sprite(mesh, t.name, t.x + .5, t.y + .5, t.z);

  const high = (x, y) => land.high(x, y), shady = [];  // `shady` is what throws a shadow: x, y, how wide and how high
  const grown = scatter(land, undefined, true);
  let all = grown.next();
  while (!all.done) all = grown.next();
  for (const [u, v, what, z] of all.value) {
    const [x, y] = land.tile(u, v);
    if (!what.width) { sprite(mesh, what, x, y, z), shady.push([x, y, what === 'tree' ? .55 : .3, what === 'tree' ? 1 : .3]); continue; }
    const R = what.wide / 27;
    mountain(mesh, {x, y, R, H: what.high / 14, G: R / 13, r: rng(`peak ${x} ${y}`), base: (x, y) => land.high(x, y) / 16}), shady.push([x, y, R * .8, R * .9]);
  }
  // Along the line: grass, flowers and stones, more of them close by, and poles with wires.
  const looks = tufts(album), r = rng('tufts'), {line, step} = rail, free = (x, y) => { const [i, j] = land.at(x, y); return land.field(land.clear, i, j) > .35 && land.field(land.pond, i, j) < -.4; };
  for (let n = 0; n < line.length; n++) for (let k = 0; k < 5; k++) {
    const p = at(n * step), out = (.95 + r() * r() * 4.6) * (r() < .5 ? -1 : 1), luck = r(), look = looks[Math.floor(luck < .72 ? luck * 5.5 : 4 + r() * 4)], size = .75 + r() * .6, [x, y] = across(p, out);
    if (!free(x, y)) continue;
    if (luck > .985) { const s = .4 + r() * .9; plant(mesh, s, 2, x, y, high(x, y) / 16), shady.push([x, y, .2 * s, .12 * s]); } else mesh.stand(OWN, [x, y, high(x, y) / 16], look, look[2] / 58 * size, look[3] / 58 * size, .02);
  }
  const GAP = Math.max(1, Math.round(5 / step)), poles = [];
  for (let n = 0; n + GAP <= line.length; n += GAP) {
    const p = at(n * step), [x, y] = across(p, 1.3), ok = !land.bridge[n] && inside(n * step) < 0 && free(x, y);
    poles.push(ok ? pole(mesh, x, y, high(x, y) / 16 - .05, p.way) : null);
    if (ok) shady.push([x, y, .05, 1.2]);
  }
  poles.forEach((ends, n) => { const next = poles[n + 1]; if (ends && next) ends.forEach((a, k) => wire(mesh, a, next[k])); });

  // Lamps along the streets that are awake, by turns on either side, and the light under each.
  for (const [n, s] of land.streets.entries()) {
    if (!s.awake) continue;
    const paved = s.points.filter(p => Math.hypot(p[0] - s.mid[0], p[1] - s.mid[1]) < s.until), first = dice(`${s.key} street ${n}`) * .7;
    for (let k = 5; k < paved.length - 1; k += 13) {
      const [x, y] = paved[k], [a, b] = [paved[k + 1][0] - x, paved[k + 1][1] - y], far = (Math.hypot(a, b) || 1) * (k % 2 ? 1.2 : -1.2), [u, v] = [x - b / far, y + a / far], wake = first + k / paved.length * .3;
      sprite(mesh, 'lamppost', u, v, high(u, v), {wake, data: [1, 0, 0, 0]});
      pool(pools, u, v, high(u, v) / 16 + .07, 1.15, wake);
    }
  }
  for (const s of rail.stops) pool(pools, s.x - s.dir[0], s.y - s.dir[1], land.track(s.at) / 16 + .15, 1.5, .2);
  return {mesh, pools, mouths, inside, at, ground: ground(map), streets: streets(land), shade: shade(land, shady, things), album: album.canvas};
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
  for (const {name, x, y, z = 0} of things) if (WHERE[name][6] > 1) { const key = `${x} ${y}`, was = tall.get(key); tall.set(key, {x, y, wide: 2.75, high: Math.max(was?.high ?? 0, z / 16 + .9)}); }
  for (const {x, y, wide, high} of tall.values()) for (let far = 0, end = Math.min(3.5, high * LONG); far <= end; far += .25) c.fillRect(x + .1 + AWAY[0] * far, y + .1 + AWAY[1] * far, wide, wide);
  return canvas;
}
const pool = (mesh, x, y, z, r, wake) => mesh.quad(POOL, [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]], {uv: [[-1, -1], [1, -1], [1, 1], [-1, 1]], wake});
// A sprite one tile wide that looks the same from any side: its foot is in the middle of the tile, eight rows under where the sheet says.
// People and sheep are drawn large on the map, to be seen at all. Next to a house of the same size they're about half that.
const SMALL = /^(walker|sheep)/, PLANTS = {tree: [1, 0], 'tree-small': [.7, 0], bush: [1, 1]};
function sprite(mesh, name, x, y, z, more) {
  if (PLANTS[name]) return plant(mesh, PLANTS[name][0] * (.85 + dice(`${x} ${y} size`) * .4), PLANTS[name][1], x, y, z / 16, more);
  const size = (SMALL.test(name) ? .5 : 1) / 16;
  const [sx, sy, w, h, , ay] = WHERE[name];
  mesh.stand(SHEET, [x, y, z / 16], [sx, sy, w, h], w * size, h * size, (h - ay - 8) * size, more);
}
// Something round, which the graphics card works out from a few balls: 0 a tree, 1 a bush, 2 a stone.
function plant(mesh, size, what, x, y, z, more) {
  const a = (what ? .56 : .8) * size, h = (what ? .56 : 1.5) * size;
  mesh.quad(PLANT, [[x, y, z]], {aside: [[-a, -.08], [a, -.08], [a, h], [-a, h]], data: [size, dice(`${x} ${y}`), what, 0], ...more});
}

// The map's own things, a city at a time, with its data center apart as the lights of that change all the time.
export function sorted(scene) {
  const sets = new Map();
  for (const t of scene.things) { const key = `${t.group} ${t.name.startsWith('dc') ? 'dc' : ''}`; sets.has(key) ? sets.get(key).push(t) : sets.set(key, [t]); }
  return sets;
}
// The houses among them.
export function houses(scene, all) {
  const mesh = new Mesh();
  for (const t of all) {
    const asleep = +(scene.dusk.get(t.group) > .5), name = asleep && t.dark || t.name, all = faces(name), z = (t.z ?? 0) / 16;
    if (!all) { if (WHERE[name][6] === 1) sprite(mesh, name, t.x + .5, t.y + .5, t.z ?? 0, {asleep}); continue; }
    const wake = dice(`${t.x} ${t.y}`);
    for (const f of all) mesh.quad(SHEET, f.at.map(p => [t.x + p[0], t.y + p[1], z + p[2]]), {uv: f.uv, wake, asleep, up: +f.up, data: f.slope === undefined ? NONE : f.high.map(h => [0, f.slope, h, 1])});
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

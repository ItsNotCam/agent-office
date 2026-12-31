// What stands in the wasteland as those on a wagon see it: for every sprite of the map a shape of flat faces, each made of something that skins.js draws. A place is laid out by the very function that draws it on the map, in
// places.js, so it's the same from both. SHAPES has one entry for each sort of sprite, by what its name says it is, and whatever has none stays a flat picture, such as people and dead trees.
import {rng} from '../../ground.js';
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {GATE, kinds} from './places.js';
import {DECK, HALF} from './reach.js';
import {MADE} from './skins.js';

const {PI, abs, cos, floor, hypot, max, min, round, sin} = Math, {PLAIN, TIN, PLANK, STONE, FLATS, BRICK, HOUSE, PAINT, PANES, ROAD, ROCK, LAMP, IRON, EARTH, FLAT} = MADE;
// A colour, and what's made of it. `as` has the same colour for something else, and `dim` a darker one.
const as = (ink, made) => [ink[0], ink[1], ink[2], made], dim = (ink, by) => [ink[0] * by, ink[1] * by, ink[2] * by, ink[3]];
const BOULDER = [150, 141, 122, ROCK], CON = [128, 119, 103, STONE], DIM = [98, 91, 80, STONE], PALE = [146, 136, 116, STONE], SOIL = [100, 87, 63, EARTH], ASPHALT = [84, 80, 76, ROAD];
const RUST = [138, 72, 45, TIN], OLD = [100, 54, 38, TIN], SCRAP = [116, 88, 64, TIN], STEEL = [112, 110, 106, TIN], CREAM = [172, 162, 138, TIN], TEAL = [74, 110, 104, TIN], BLUE = [70, 86, 106, TIN], RED = [138, 60, 46, TIN], WOOD = [92, 72, 52, PLANK], BOARDS = [118, 94, 68, PLANK];
const MUST = [168, 130, 58, PAINT], GREEN = [86, 96, 66, PLAIN], DARK = [36, 31, 32, PLAIN], TYRE = [46, 41, 40, PLAIN], COG = [67, 85, 102, IRON], SHEEN = [95, 117, 136, IRON], BRONZE = [128, 96, 44, IRON], PIPE = [104, 62, 44, IRON];
const LIGHT = [255, 213, 113, LAMP], CALM = [196, 146, 76, LAMP], ALARM = [255, 84, 66, LAMP], GLOW = [139, 187, 47, FLAT], FIRE = [255, 168, 72, FLAT], EMBER = [214, 92, 44, FLAT], SLUDGE = [96, 140, 40, FLAT], SHEETS = [RUST, SCRAP, STEEL, OLD, RUST, CREAM, TEAL, WOOD, RED, BLUE];

// ---------- faces ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, middle = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length), SUN = unit([-.55, .62, .5]);
// Turns places given in sixteenths of a tile from x, y, z, and turned `way`, into tiles.
export const here = (x, y, z, way = 0) => { const c = cos(way) / 16, s = sin(way) / 16; return ([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, z + h / 16]; };
// Builds into `mesh`. A face is four corners of one thing, lit by which way it's turned, away from `from`. Its first side is its foot. What gives light does so from when `wake` says.
export function kit(mesh, wake = 0) {
  let count = 0;
  const face = (four, ink, from) => {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (dot(n, n) < 1e-12) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    if (dot(n, n) < 1e-14) return;
    const l = dot(n, SUN) / hypot(...n) * (from && dot(n, sub(middle(four), from)) < 0 ? -1 : 1), made = ink[3] ?? PLAIN, light = made === ROCK ? .78 + l * .34 : l > .62 ? 1.08 : l > .25 ? .94 : l > -.1 ? .76 : .56;
    // Where each corner is on it, along its foot and up from there, in sixteenths.
    let a = sub(four[1], four[0]);
    if (dot(a, a) < 1e-10) a = sub(four[2], four[3]);
    a = unit(a);
    let b = unit(cross(n, a));
    if (dot(b, sub(four[3], four[0])) < 0) b = b.map(v => -v);
    let uv = four.map(p => { const d = sub(p, four[0]); return [dot(d, a) * 16, dot(d, b) * 16]; });
    const [l0, b0] = [0, 1].map(k => min(...uv.map(p => p[k])));
    uv = uv.map(([p, q]) => [p - l0, q - b0]);
    const [W, H] = [0, 1].map(k => max(...uv.map(p => p[k]))), square = uv.every(([p, q]) => min(p, W - p) < .4 && min(q, H - q) < .4);
    count = (count + .618034) % 1;
    mesh.quad(7, four, {uv, data: [square ? W : -W, H, made, count], wake, asleep: (round(min(255, ink[0])) << 16) + (round(min(255, ink[1])) << 8) + round(min(255, ink[2])) + .25, up: light});  // 7 is KIND.ROCK
  };
  // A block with any eight corners: four below and the four above them.
  const hexa = (low, high, ink, top = ink, under = false) => {
    const from = middle([...low, ...high]);
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; face([low[k], low[m], high[m], high[k]], ink, from); }
    face(high, top, from);
    if (under) face(low, ink, from);
  };
  const box = (spot, [u, U], [v, V], [h, H], ink, top = ink) => { const at = z => [[u, v, z], [U, v, z], [U, V, z], [u, V, z]].map(spot); hexa(at(h), at(H), ink, top, h > 3); };
  // A sheet from corner to corner, `thick` upwards.
  const sheet = (spot, four, thick, ink, top = ink) => hexa(four.map(spot), four.map(([u, v, h]) => spot([u, v, h + thick])), ink, top, true);
  // As if from a lathe: `rings` are [how far out, how high] from the bottom up, and `ink` a colour or (ring, side) => one.
  const lathe = (spot, rings, sides, ink, turn = .5) => {
    const at = ([r, h], k) => { const a = (k + turn) / sides * 2 * PI; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
      const [p, q] = [rings[n - 1], rings[n]];
      face([at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)], typeof ink === 'function' ? ink(n - 1, k) : ink, spot([0, 0, p[1] === q[1] ? p[1] - 1 : (p[1] + q[1]) / 2]));
    }
  };
  // Skin over ribs one behind another, each a list of as many places [u, v, h], from the bottom on one side over the top to the bottom on the other. `ink` is (rib, strip) => a colour, and the ends are closed in `ends`.
  const loft = (spot, ribs, ink, ends) => {
    const all = ribs.map(rib => rib.map(spot)), mids = ribs.map(rib => spot(middle(rib)));
    for (let n = 1; n < all.length; n++) for (let k = 1; k < all[n].length; k++) {
      const [a, b, c, d] = [all[n - 1][k - 1], all[n][k - 1], all[n][k], all[n - 1][k]], of = ink(n - 1, k - 1);
      if (of) face(k * 2 > all[n].length + 1 ? [d, c, b, a] : [a, b, c, d], of, middle([mids[n - 1], mids[n]]));
    }
    if (ends) for (const [n, m] of [[0, 1], [all.length - 1, all.length - 2]]) { const rib = all[n], L = rib.length; for (let k = 0; k < floor(L / 2); k++) if (L - 2 - k > k) face([rib[k], rib[L - 1 - k], rib[L - 2 - k], rib[k + 1]], ends, mids[m]); }
  };
  // A bar from p to q, `w` thick.
  const bar = (spot, a, b, w, ink) => {
    const [p, q] = [spot(a), spot(b)], d = sub(q, p), s = unit(abs(d[0]) + abs(d[1]) < 1e-4 ? [1, 0, 0] : cross(d, [0, 0, 1])), t = unit(cross(s, d)), four = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => o.map((v, k) => v + (s[k] * m + t[k] * n) * w / 32)), [e, f] = [four(p), four(q)], from = middle([p, q]);
    for (let k = 0; k < 4; k++) face([e[k], f[k], f[(k + 1) % 4], e[(k + 1) % 4]], ink, from);
  };
  return {face, hexa, box, sheet, lathe, loft, bar};
}

// ---------- what much of it is made of ----------

const wide = name => WHERE[`ws-m-${name}`][2];
// `s`, moved by u, v and h, or turned there: `yaw` round what's upright, and `tip` over its own v.
const by = (s, a, b, c = 0) => ([u, v, h]) => s([u + a, v + b, h + c]);
const turned = (s, a, b, c, yaw, tip = 0) => { const [p, q, m, n] = [cos(yaw), sin(yaw), cos(tip), sin(tip)]; return ([u, v, h]) => { const w = u * m - h * n; return s([a + w * p - v * q, b + w * q + v * p, c + u * n + h * m]); }; };
// A rock: walls that stand almost upright, in layers that jut out by turns, and broken off at a slant on top.
function rock({face}, spot, wide, deep, high, seed, ink = BOULDER, sides = 7) {
  const r = rng(seed), turn = r(), lean = [(r() - .5) * .5, (r() - .5) * .5], out = Array.from({length: sides}, () => .8 + r() * .36), rings = [[1.06, -.1], [1, .3], [1.04 - r() * .1, .36], [.86, .72], [.9 - r() * .12, .77], [.56, .97]];
  const all = rings.map(([o, up], n) => out.map((l, k) => { const a = (k + turn) / sides * 2 * PI, m = o * l * (.96 + r() * .08), [u, v] = [cos(a) * m, sin(a) * m]; return [u * wide, v * deep, high * (up + (n > 1 ? (u * lean[0] + v * lean[1]) * up + (r() - .5) * .06 : 0))]; }));
  all.push(out.map(() => [lean[0] * wide * -.1, lean[1] * deep * -.1, high * 1.02]));
  const mid = spot([0, 0, high * .25]);
  for (let n = 1; n < all.length; n++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; face([all[n - 1][k], all[n - 1][m], all[n][m], all[n][k]].map(spot), ink, mid); }
}
// Many of them on an ellipse, the tallest in the middle. `room(u, v)` says where one may lie.
function boulders(k, s, n, wide, deep, high, seed, room = () => true) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), d = Math.sqrt((i + .4) / n), u = cos(a) * d * wide, v = sin(a) * d * deep, tall = high * (1.08 - d * .85) * (.75 + r() * .4), across = high * (.26 + r() * .16) * (1.25 - d * .45);
    if (room(u, v, across)) rock(k, by(s, u, v), across, across * (.8 + r() * .3), tall, `${seed} ${i}`);
  }
}
// What came down: a low heap of earth and dust with slabs, blocks and bent iron sticking out of it.
function rubble(k, s, wide, deep, seed, n = 14, ink = CON) {
  const r = rng(`${seed} rubble`), N = 12, edge = Array.from({length: N}, () => .84 + r() * .3), ring = (o, h) => edge.map((l, i) => { const a = i / N * 2 * PI; return [cos(a) * wide * l * o, sin(a) * deep * l * o, h * (.7 + r() * .6)]; }), rings = [ring(.92, -2), ring(.66, 3), ring(.3, 5.5)];
  for (let m = 1; m < 3; m++) for (let i = 0; i < N; i++) k.face([rings[m - 1][i], rings[m - 1][(i + 1) % N], rings[m][(i + 1) % N], rings[m][i]].map(s), DIM, s([0, 0, -20]));
  k.face([0, 3, 6, 9].map(i => rings[2][i]).map(s), DIM, s([0, 0, -20]));
  for (let i = 0; i < n; i++) {
    const a = r() * 6.3, d = .35 + r() * .62, t = turned(s, cos(a) * wide * d, sin(a) * deep * d, 1 + (1 - d) * 5, r() * 6.3, (r() - .4) * 1.1), [u, v, h] = [3 + r() * 6, 2.5 + r() * 4, 1 + r() * 1.6];
    k.box(t, [-u, u], [-v, v], [-h, h], i % 4 ? dim(ink, .8 + r() * .3) : as(ink, PLAIN));
    if (i % 5 === 1) k.bar(t, [u - 1, 0, 0], [u + 4 + r() * 4, 2 - r() * 4, 3], .6, PIPE);
  }
}
// Tongues of fire, the tallest in the middle, each red outside and yellow further in.
const flames = (k, s, wide, z, high) => { for (let i = 0; i < 6; i++) { const a = i * 2.4, d = i ? wide * .52 : 0, t = high * (i ? .42 + (i * 37 % 10) * .04 : 1), w = wide * (i ? .4 : .56), u = cos(a) * d, v = sin(a) * d; k.lathe(by(s, u, v), [[w * .7, z], [w, z + t * .3], [w * .5, z + t * .66]], 5, i % 2 ? EMBER : FIRE), k.lathe(by(s, u, v), [[w * .5, z + t * .66], [.1, z + t]], 5, i % 2 ? FIRE : [255, 224, 138, FLAT]); } };
const window_ = look => ({on: LIGHT, calm: CALM, red: ALARM})[look] ?? DARK;
const legs = (k, spot, low, high, tall, ink, w = 1.6) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar(spot, [a * low, b * low, -2], [a * high, b * high, tall], w, ink); };
// What's left of a block of flats: walls with a thickness, standing highest at one corner and broken off lower and lower away from it, and behind them the floors that still hang there.
// `gone` leaves out its front, so that they all show.
function block(k, s, a, b, floors, seed, ink = CON, gone = false) {
  const r = rng(seed), F = 14, skin = as(ink, ink[3] === BRICK ? HOUSE : FLATS), T = 2.4, best = floor(r() * 4), top = [0, 1, 2, 3].map(n => floors * F * (n === best ? 1 : (n - best + 4) % 4 === 2 ? .42 + r() * .25 : .6 + r() * .36)), low = min(...top), high = max(...top);
  const at = [[-a, -b], [a, -b], [a, b], [-a, b]], out = [[0, 1], [-1, 0], [0, -1], [1, 0]];  // the corners, and which way it is from each wall to the inside
  for (let n = 0; n < 4; n++) {
    if (gone && n === 2) continue;
    const m = (n + 1) % 4, [p, q] = [at[n], at[m]], long = hypot(q[0] - p[0], q[1] - p[1]), many = max(1, round(long / 9.5)), [i, j] = out[n];
    let from = 0, tall = null;
    const crown = c => { const f = (c + .5) / many, v = top[n] + (top[m] - top[n]) * f; return max(5, round((v - (c && c < many - 1 ? r() * 13 : r() * 4)) / 4.7) * 4.7); }, all = Array.from({length: many}, (_, c) => crown(c));
    for (let c = 0; c <= many; c++) {
      if (c < many && (tall === null || all[c] === tall)) { tall = all[c]; continue; }
      const [e, f] = [from / many, c / many].map(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]), low4 = [e, f, [f[0] + i * T, f[1] + j * T], [e[0] + i * T, e[1] + j * T]];
      k.hexa(low4.map(([u, v]) => s([u, v, -3])), low4.map(([u, v]) => s([u, v, tall])), skin, as(ink, PLAIN));
      from = c, tall = all[c];
    }
    if (n === best) for (let i = 0; i < 3; i++) k.bar(s, [p[0] * .95, p[1] * (.95 - i * .1), high - 5], [p[0] * .95 + r() * 4 - 2, p[1] * (.95 - i * .1), high + 4 + r() * 6], .7, PIPE);  // iron that sticks out
  }
  // The floors, whole as far up as all four walls go, and only near the highest corner above that.
  for (let n = 1; n < floors; n++) {
    const z = n * F, [cu, cv] = at[best], left = z < low - 3 ? 1 : 1 - (z - low) / (high - low + 1) * .85;
    if (!gone && z < low - 20) continue;
    const u = [cu, cu - Math.sign(cu) * 2 * a * left].sort((p, q) => p - q), v = [cv, cv - Math.sign(cv) * 2 * b * min(1, left * 1.15)].sort((p, q) => p - q);
    k.box(s, [u[0] + .5, u[1] - .5], [v[0] + .5, v[1] - .5], [z - 2, z], as(dim(ink, .9), STONE), DIM);
    if (gone) for (let e = -a + 9; e < a - 4; e += 15) if (e > u[0] && e < u[1]) k.box(s, [e, e + 2], [-b, v[1] - 5], [z, z + F - 2], as(dim(ink, .8), PLAIN));
  }
  k.box(s, [-a + 1, a - 1], [-b + 1, b - 1], [-3, 2], DIM);
}
// A frame of beams.
function frame(k, s, a, floors, ink) {
  for (let n = 0; n < floors; n++) { const z = n * 16, q = [[-a, -a], [a, -a], [a, a], [-a, a]]; q.forEach(([u, v], i) => { const [x, y] = q[(i + 1) % 4]; if (n < floors - 1 || i < 2) k.bar(s, [u, v, z], [u, v, z + 16], 2.4, ink); if (n < floors - 1 || !i) k.bar(s, [u, v, z + 16], [x, y, z + 16], 2, ink); if ((n + i) % 3 === 0) k.bar(s, [u, v, z], [x, y, z + 16], 1.2, ink); }); if (n && n < floors - 1) k.box(s, n % 2 ? [-a, a * .3] : [-a * .2, a], n % 3 ? [-a, a * .4] : [-a, a], [z - 1, z + .5], DIM); }
}
// A ring of whatever sheets there were, with a gap for the way in and a beam over it, and `towers` to look out from.
const WAY = 1.29;
function ring(k, s, R, high, seed, towers = 0) {
  const r = rng(seed), n = Math.ceil(2 * PI * R / 13), gap = max(9, R * .13);
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1.06].map(q => WAY + q / n * 2 * PI), [p, q] = [a, b].map(t => [cos(t) * R, sin(t) * R]), tall = high * (.78 + r() * .5), ink = SHEETS[floor(r() * SHEETS.length)], m = (a + b) / 2 - WAY;
    if (min(m, 2 * PI - m) * R < gap) continue;
    const o = r() * 1.6 - .8, foot = [[p[0], p[1]], [q[0], q[1]], [q[0] * .975, q[1] * .975], [p[0] * .975, p[1] * .975]], up = [tall, tall * (.92 + r() * .12)];
    k.hexa(foot.map(([u, v]) => s([u, v, -5])), foot.map(([u, v], c) => s([u + o, v, up[+(c === 1 || c === 2)]])), ink);
    if (i % 2) k.bar(s, [p[0] * 1.01, p[1] * 1.01, -4], [p[0] * 1.01, p[1] * 1.01, tall + 4], 1.8, WOOD);
    if (i % 3 === 0) k.bar(s, [p[0] * 1.015, p[1] * 1.015, high * .66], [q[0] * 1.015, q[1] * 1.015, high * .6], 1.4, WOOD);
    if (i % 4 === 1) k.bar(s, [p[0] * .8, p[1] * .8, -2], [p[0] * .97, p[1] * .97, high * .7], 1.8, WOOD);  // props behind it
    if (i % 5 === 2) for (let e = 0; e < 3; e++) { const t = a + (b - a) * (e + .5) / 3; k.bar(s, [cos(t) * R, sin(t) * R, tall - 2], [cos(t) * R * 1.05, sin(t) * R * 1.05, tall + 5], .8, PIPE); }  // spikes
  }
  const post = e => { const a = WAY + e * gap / R; return [cos(a) * R, sin(a) * R]; };
  for (const e of [-1, 1]) { const [u, v] = post(e); k.box(s, [u - 3.4, u + 3.4], [v - 3.4, v + 3.4], [-4, high + 14], as(OLD, IRON)), k.box(s, [u - 4.4, u + 4.4], [v - 4.4, v + 4.4], [high + 12, high + 14], PIPE), k.box(s, [u - 1.5, u + 1.5], [v - 1.5, v + 1.5], [high + 14, high + 18], LIGHT, PIPE); }
  k.bar(s, [...post(-1), high + 9], [...post(1), high + 9], 5, BOARDS), k.bar(s, [...post(-1), high + 3], [...post(1), high + 3], 2, PIPE);
  for (let i = 0; i < towers; i++) {
    const a = WAY + PI * (.62 + i / max(1, towers - 1) * .76), at = by(s, cos(a) * (R - 5), sin(a) * (R - 5)), T = high + 12;
    legs(k, at, 8, 6, T, WOOD, 2);
    for (const e of [-1, 1]) k.bar(at, [-7.5, e * 7.5, 2], [6.6, e * 6.6, T * .6], 1, WOOD), k.bar(at, [e * 7.5, 7.5, T * .3], [e * 6.4, -6.4, T - 3], 1, WOOD);
    k.box(at, [-9, 9], [-9, 9], [T, T + 2], WOOD, BOARDS);
    for (const e of [-1, 1]) k.box(at, [-8, 8], e > 0 ? [7, 8] : [-8, -7], [T + 2, T + 8], e > 0 ? RUST : SCRAP), k.box(at, e > 0 ? [7, 8] : [-8, -7], [-8, 8], [T + 2, T + 7], e > 0 ? TEAL : OLD);
    legs(k, by(at, 0, 0, T), 7, 7, 17, WOOD, 1.2), k.sheet(at, [[-10, -10, T + 15], [10, -10, T + 15], [10, 10, T + 19], [-10, 10, T + 19]], 1, OLD, RUST), k.box(at, [-1.6, 1.6], [-1.6, 1.6], [T + 10, T + 13], as(LIGHT, FLAT));
  }
}
// A shed of one or two storeys, no two storeys quite above each other, with a lean-to, a pipe, and light in it when somebody's at work.
function shed(k, spot, look, seed, storeys, stilts, tank) {
  const r = rng(seed), paint = () => SHEETS[floor(r() * 8)];
  let z = 0, a = 12 + r() * 3, b = 10 + r() * 2;
  if (stilts) { legs(k, spot, 9, 8, 16, WOOD, 2), z = 16, a = 10, b = 9, k.box(spot, [-12, 12], [-11, 14], [14, 16], WOOD, BOARDS); for (let n = 0; n < 6; n++) k.bar(spot, [-2, 21 - n * 1.3, n * 2.7], [3, 21 - n * 1.3, n * 2.7], .8, WOOD); for (const u of [-2, 3]) k.bar(spot, [u, 21.5, -1], [u, 13.6, 16], 1, WOOD); }
  for (let n = 0; n < storeys; n++) {
    const s = by(spot, (r() - .5) * 4 * n, (r() - .5) * 4 * n), w = window_(look), z0 = z - (n || stilts ? 0 : 4);
    // Each wall is of something else, with a post at every corner.
    const wall = [[-a, -b], [a, -b], [a, b], [-a, b]], drop = 2 + r() * 2.5;
    for (let c = 0; c < 4; c++) { const [p, q] = [wall[c], wall[(c + 1) % 4]], up = v => z + 13 + (v < 0 ? drop : 0); k.face([[...p, z0], [...q, z0], [...q, up(q[1])], [...p, up(p[1])]].map(s), paint(), s([0, 0, z + 6])), k.bar(s, [...p, z0], [...p, up(p[1])], 1.8, WOOD); }
    for (const e of [-1, 1]) {
      // A frame round every window, and a board or a flap of tin over it.
      const V = e > 0 ? [b, b + .5] : [-b - .5, -b], U = e > 0 ? [a, a + .5] : [-a - .5, -a], fly = e > 0 ? b : -b;
      k.box(s, [-a * .66, -a * .06], V, [z + 4, z + 10.6], WOOD), k.box(s, [-a * .6, -a * .12], V.map(v => v + e * .3), [z + 4.8, z + 9.8], w);
      k.box(s, U, [-b * .46, b * .36], [z + 4, z + 10.6], WOOD), k.box(s, U.map(u => u + e * .3), [-b * .4, b * .3], [z + 4.8, z + 9.8], w);
      k.sheet(s, [[-a * .74, fly, z + 11.4], [a * .02, fly, z + 11.4], [a * .02, fly + e * 4, z + 9.6], [-a * .74, fly + e * 4, z + 9.6]], .5, OLD);
      if (!n) k.box(s, [a * .26, a * .82], V, [z0, z + 11], WOOD), k.box(s, [a * .32, a * .76], V.map(v => v + e * .3), [z, z + 10.2], e > 0 && look !== 'off' ? as(dim(w, .8), FLAT) : BOARDS), e > 0 && look !== 'off' && k.box(s, [a * .32, a * .5], [b + .8, b + 1.2], [z, z + 10.2], BOARDS);
    }
    // A roof of two sheets that hang over and don't meet, with a tyre and a stone on it against the wind.
    const m = (r() - .5) * a, H = v => z + 13.4 + (v < 0 ? drop : 0) - (abs(v) > b ? Math.sign(v) * .5 : 0), top = [paint(), paint()];
    k.sheet(s, [[-a - 2.4, -b - 2, H(-b - 2)], [m, -b - 2, H(-b - 2)], [m, b + 3, H(b + 3)], [-a - 2.4, b + 3, H(b + 3)]], .9, OLD, top[0]), k.sheet(s, [[m - 1.5, -b - 1, H(-b - 1) + .9], [a + 2, -b - 1, H(-b - 1) + .9], [a + 2, b + 2, H(b + 2) + .9], [m - 1.5, b + 2, H(b + 2) + .9]], .9, OLD, top[1]);
    k.lathe(by(s, -a * .4, b * .1), [[3.2, z + 14], [3.4, z + 15.8], [2, z + 16.4], [1.7, z + 15]], 8, TYRE);
    z += 15, a -= 2, b -= 1.4;
  }
  if (!stilts && r() < .6) { const [p, q] = [paint(), paint()]; for (const v of [-8, 6]) k.face([[12, v, -3], [22, v, -3], [22, v, 6], [12, v, 10]].map(spot), p, spot([16, -1, 3])); k.box(spot, [21, 22], [-8, 6], [-3, 6], q), k.sheet(spot, [[11, -9, 10.4], [23.5, -9, 5.8], [23.5, 7, 5.8], [11, 7, 10.4]], .8, OLD, q); }
  if (tank) { legs(k, by(spot, 2, -2, z), 4, 4, 4, WOOD, 1), k.lathe(by(spot, 2, -2), [[5, z + 3], [5, z + 12], [.2, z + 14]], 10, TEAL); for (const h of [5, 10]) k.lathe(by(spot, 2, -2), [[5.3, z + h], [5.3, z + h + .8]], 10, PIPE); }
  else k.lathe(by(spot, -5, -4), [[1.2, z - 3], [1.2, z + 8]], 6, PIPE), k.lathe(by(spot, -5, -4), [[2.2, z + 8], [.2, z + 10]], 6, OLD);
}
// A wheel that stands across u: a tyre round a rim, or only the rim.
const wheel = (k, s, u, v, r, bald) => k.lathe(([a, b, h]) => s([u + a, v + h, r - .8 + b]), [[.2, -1.4], [r * .5, -1.3], [r * .55, -1.5], [r, -1.3], [r, 1.3], [r * .55, 1.5], [r * .5, 1.3], [.2, 1.4]].map(([a, h]) => [bald && a > r * .6 ? r * .62 : a, h]), 10, n => n < 1 || n > 5 ? STEEL_ : TYRE);
const STEEL_ = [120, 104, 88, IRON];
// An old car: long in front, with a cabin that leans back, fins, and round holes where its lights were. What's loose on it hangs differently on each.
function wreck(k, s, seed) {
  const r = rng(`${seed} wreck`), ink = [[150, 142, 118], [142, 78, 48], [84, 116, 108], [112, 62, 44], [146, 120, 62], [122, 60, 50]][floor(r() * 6)].concat(PAINT), W = 6.6, open = r() < .45, roofless = r() < .2;
  const rib = (u, w, lo, hi, over = .9) => [[u, -w + .5, lo], [u, -w, lo + 1.6], [u, -w, hi - 1.4], [u, -w + over, hi], [u, w - over, hi], [u, w, hi - 1.4], [u, w, lo + 1.6], [u, w - .5, lo]];
  k.loft(s, [rib(-15.4, W - 1, 3, 6.6), rib(-14, W, 2.4, 7.6), rib(-7, W, 2, 7.9), rib(3.6, W, 2, 7.9), rib(11, W - .2, 2.2, 7.1), rib(14.4, W - .9, 2.8, 6.2)], (n, m) => m === 3 && n === 1 || m === 3 && n === 3 && open ? null : ink, as(ink, IRON));
  k.box(s, [-13.4, -7], [-W + 1, W - 1], [6.8, 7.8], dim(ink, .9));
  if (open) k.box(s, [3.8, 11], [-W + 1, W - 1], [4, 5], DARK), k.box(s, [5, 9.6], [-2.4, 2.4], [5, 7.6], PIPE), k.sheet(s, [[4, -W + 1, 8], [4.6, -W + 1, 8.4], [4.6, W - 1, 8.4], [4, W - 1, 8]], 1, ink), k.hexa([[3.6, -W + 1.2, 8], [4.4, -W + 1.2, 8], [4.4, W - 1.2, 8], [3.6, W - 1.2, 8]].map(s), [[.4, -W + 1.2, 14.6], [1.2, -W + 1.2, 14.8], [1.2, W - 1.2, 14.8], [.4, W - 1.2, 14.6]].map(s), ink);
  // The cabin: panes that lean in, posts at their corners, and a roof with a rim.
  const low = [[-7.4, -5.9, 7.8], [4, -5.9, 7.8], [4, 5.9, 7.8], [-7.4, 5.9, 7.8]], high = [[-5, -4.8, 12.2], [.6, -4.8, 12.2], [.6, 4.8, 12.2], [-5, 4.8, 12.2]], pane = [90, 90, 90, PANES];
  if (roofless) k.box(s, [-6.8, 3], [-5, 5], [5, 7.9], DARK), k.box(s, [-3.4, -1.6], [-4.6, 4.6], [6, 10.6], [92, 66, 50]);
  else { for (let n = 0; n < 4; n++) k.face([low[n], low[(n + 1) % 4], high[(n + 1) % 4], high[n]].map(s), pane, s([-2, 0, 9])); k.sheet(s, [[-5.6, -5, 12], [1, -5, 12], [1, 5, 12], [-5.6, 5, 12]], .9, ink); }
  low.forEach((p, n) => { if (!roofless || n % 3) k.bar(s, p, high[n], 1, ink); });
  for (const v of [-1, 1]) {
    k.hexa([[-15.4, v * 5.6, 7], [-7, v * 5.8, 7.4], [-7, v * 6.5, 7.4], [-15.4, v * 6.3, 7]].map(s), [[-16.4, v * 5.8, 9.4], [-8, v * 6, 7.9], [-8, v * 6.4, 7.9], [-16.4, v * 6.2, 9.4]].map(s), ink);  // a fin
    k.box(s, [-6.6, 3.2], v > 0 ? [W, W + .25] : [-W - .25, -W], [5, 5.7], STEEL_);
    k.box(s, [14, 14.7], [v * 4.1 - 1.2, v * 4.1 + 1.2], [4, 6.2], r() < .4 ? as(CREAM, PLAIN) : DARK), k.box(s, [-15.9, -15.2], [v * 4.6 - .9, v * 4.6 + .9], [5, 6.6], [130, 44, 38]);
    for (const [n, u] of [-9.4, 9].entries()) { k.lathe(([a, b, h]) => s([u + a, v * (W + .06) + v * h, max(2, 2.4 + b)]), [[3.3, 0], [.1, .02]], 10, DARK); if (r() < .82) wheel(k, s, u, v * (W - .9), 2.7, r() < .3); }
  }
  k.box(s, [-14, 13.6], [-W + .7, W - .7], [2.2, 3.2], DARK), k.bar(s, [-14, 1.6, 2], [6, 1.6, 2], 1.1, PIPE), k.box(s, [2, 9], [-2.6, 2.6], [1.4, 3], PIPE);  // from below
  k.box(s, [14.4, 15.4], [-W + .4, W - .4], [2.4, 3.8], STEEL_), k.box(s, [14, 14.8], [-2.6, 2.6], [4, 5.8], DARK), r() < .7 && k.bar(s, [-15.8, -W + .4, 3.4], [-16, W - .4, r() < .5 ? 3.4 : 1], 1.3, STEEL_);
}

// ---------- one entry for each sort of piece on the map ----------

// Each gets the kit, the place, its number, its look, and a seed: `at(way)` gives a place turned by `way`. They're as large as the pieces are drawn, in dots.
export const SHAPES = {
  // A hill of boulders, and one door: a cog of blue steel in a round collar with a yellow edge, as on the map. Whoever's at work has it rolled aside, and light falls out.
  hill(k, at, n, look, seed) {
    const W = wide(`hill${n}-off`), s = at(-PI / 4), d = at(), R = W * (n ? .085 : .1), [x, y] = [-W * .055, W * (n ? .14 : .17)], M = R + 1, N = 12, open = look === 'on' || look === 'red', spot = (a, r, v, u = 0) => d([x + u + cos(a) * r, y + v, M + sin(a) * r]), heart = spot(0, 0, -6), lamp = {on: LIGHT, red: ALARM, calm: GLOW}[look];
    // None of them before the door, whichever way it's looked at. In `s` a place lies turned by an eighth.
    const clear = (u, v, r) => { const p = (u + v) * Math.SQRT1_2, q = (v - u) * Math.SQRT1_2; return abs(p - x) > R * 1.9 + r || q + r < y - R * .4; };
    boulders(k, s, 16 + n * 5, W * .34, W * .2, W * .27, `${seed} hill`, clear);
    for (const e of [-1, 1]) rock(k, by(d, x + e * R * 2.7, y - R * .5), R * .95, R * 1.2, R * 2.3, `${seed} by ${e}`), rock(k, by(d, x + e * R * 2.6, y + R * 1.1), R * .5, R * .6, R * .7, `${seed} low ${e}`);
    rock(k, by(d, x, y - R * 2), R * 2.3, R * 1.3, R * 3.1, `${seed} over`, BOULDER, 9);
    // The front: a wall let into the rock, with a thick frame of eight sides round the door, buttresses, a roof of iron, and a stripe over it.
    k.box(d, [x - R * 1.75, x + R * 1.75], [y - R * 2, y - 2], [-4, M + R * 1.3], CON);
    const E = 8, eight = (q, r) => { const a = (q + .5) / E * 2 * PI; return [cos(a) * r, sin(a) * r]; };
    for (let q = 0; q < E; q++) {
      const [a, b, c, e] = [eight(q, R * 1.52), eight(q + 1, R * 1.52), eight(q + 1, R * 1.24), eight(q, R * 1.24)], put = v => ([u, h]) => d([x + u, y + v, max(-4, M + h)]);
      k.face([a, b, c, e].map(put(4)), PALE, heart), k.face([put(4)(a), put(4)(b), put(-2)(b), put(-2)(a)], CON, heart), k.face([put(4)(e), put(4)(c), put(-1)(c), put(-1)(e)], DIM, spot(0, R * 3, 0));
    }
    for (const e of [-1, 1]) {
      const [p, q] = e > 0 ? [R * 1.5, R * 1.86] : [-R * 1.86, -R * 1.5];
      k.hexa([[p, -2, -4], [q, -2, -4], [q, R * .8, -4], [p, R * .8, -4]].map(([u, v, h]) => d([x + u, y + v, h])), [[p, -2, M + R], [q, -2, M + R], [q, 2, M + R], [p, 2, M + R]].map(([u, v, h]) => d([x + u, y + v, h])), CON, PALE);
      k.box(d, [x + e * R * 1.68 - 1.6, x + e * R * 1.68 + 1.6], [y - 1, y + 2.2], [M + R, M + R * 1.12 + 2], PIPE), k.box(d, [x + e * R * 1.68 - 2, x + e * R * 1.68 + 2], [y - 1.4, y + 2.6], [M + R * 1.12 + 2, M + R * 1.12 + 5.5], lamp && lamp[3] === LAMP ? lamp : lamp ?? DARK, PIPE);
    }
    k.box(d, [x - R * 2, x + R * 2], [y - R, y + 3.4], [M + R * 1.34, M + R * 1.5], as(OLD, IRON), OLD);
    for (let q = 0; q < 10; q++) { const w = R * 3 / 10, u = x - R * 1.5 + q * w; k.face([[u, M + R * 1.53], [u + w, M + R * 1.53], [u + w + 2, M + R * 1.53 + 4], [u + 2, M + R * 1.53 + 4]].map(([a, h]) => d([a, y + 1, h])), q % 2 ? MUST : DARK, heart); }
    const disc = (u, r, v, ink) => { for (let q = 0; q < N; q++) { const [a, b] = [q, q + 1].map(e => e * PI / N * 2); k.face([spot(a, 0, v, u), spot(a, r, v, u), spot(b, r, v, u), spot(b, 0, v, u)], ink, heart); } };
    const hoop = (u, r, o, v, ink, deep = 0) => { for (let q = 0; q < N * 2; q++) { const [a, b] = [q, q + 1].map(e => e * PI / N), of = typeof ink === 'function' ? ink(q) : ink; k.face([spot(a, o, v, u), spot(b, o, v, u), spot(b, r, v, u), spot(a, r, v, u)], of, heart); if (deep) k.face([spot(a, o, v, u), spot(b, o, v, u), spot(b, o, v - deep, u), spot(a, o, v - deep, u)], of, spot(0, 0, v - deep / 2, u)); } };
    // The cog, as thick as a wall: teeth, a rim with bolts in it, spokes, and a hub.
    const cog = (u, v) => {
      for (let q = 0; q < N; q++) {
        const a = q * PI / N * 2, [e, f] = [a - .15, a + .15], [g, h] = [a - .1, a + .1], T = R * 1.12;
        k.face([spot(e, R * .86, v, u), spot(f, R * .86, v, u), spot(h, T, v, u), spot(g, T, v, u)], SHEEN, heart);
        for (const [p, w, m, o] of [[g, h, T, T], [e, g, R * .86, T], [h, f, T, R * .86]]) k.face([spot(p, m, v, u), spot(w, o, v, u), spot(w, o, v - 5, u), spot(p, m, v - 5, u)], COG, spot(a, R * .8, v - 2, u));
        const m = a + PI / N; k.box(([p, b, c]) => spot(m + c * .05, R * .74 + p, v + .3 + b, u), [-1.1, 1.1], [0, 1.2], [-1, 1], BRONZE);
      }
      hoop(u, R * .6, R * .9, v + .3, COG, 5), hoop(u, R * .54, R * .62, v + 1, MUST, 1), disc(u, R * .56, v - .6, dim(COG, .7));
      for (let q = 0; q < 6; q++) { const a = q * PI / 3; k.bar(p => p, spot(a, R * .1, v + .4, u), spot(a, R * .54, v + .4, u), R * .13, SHEEN); }
      hoop(u, R * .02, R * .36, v + 1.8, MUST, 2.4), hoop(u, R * .08, R * .17, v + 2.4, BRONZE, .6);
    };
    // Behind it a tunnel with ribs, brighter the further in it goes, with a floor and a doorway at its end.
    const far = look === 'red' ? ALARM : LIGHT;
    disc(0, R * 1.24, -1.6, open ? [92, 62, 40] : DARK), hoop(0, R * 1.08, R * 1.26, .6, q => q % 2 ? MUST : DARK);
    if (open) {
      for (const [n, o, by] of [[1, .98, .5], [2, .78, .66], [3, .6, .84]]) hoop(0, R * (o - .13), R * o, -1.6 + n * .15, as(dim(far, by), FLAT)), hoop(0, R * (o - .2), R * (o - .13), -1.6 + n * .15, [104, 74, 48]);
      disc(0, R * .42, -.9, as(far, FLAT)), k.face([[-R * .86, -R * .56], [R * .86, -R * .56], [R * .3, -R * .3], [-R * .3, -R * .3]].map(([a, h]) => d([x + a, y - .7, M + h])), [118, 84, 54], heart), k.box(d, [x - R * .62, x + R * .62], [y - .6, y - .4], [M - R * .8, M - R * .55], [84, 60, 42]);
    }
    // Rolled aside it stands before the frame, in a groove of its own.
    cog(open ? -R * 1.5 : 0, open ? 9 : 2.6);
    k.box(d, [x - R * 2.7, x + R * 1.2], [y + 5.4, y + 9.6], [-5, .9], PIPE);
    k.hexa([[-R * 1.2, 4, -5], [R * 1.2, 4, -5], [R * 1.5, R * 2.4, -5], [-R * 1.5, R * 2.4, -5]].map(([u, v, h]) => d([x + u, y + v, h])), [[-R * 1.2, 4, 1], [R * 1.2, 4, 1], [R * 1.5, R * 2.4, -1], [-R * 1.5, R * 2.4, -1]].map(([u, v, h]) => d([x + u, y + v, h])), CON, DIM);
    // A desk with a lever beside it, and two drums.
    k.box(d, [x + R * 1.5, x + R * 1.5 + 5], [y + R * 1.2, y + R * 1.2 + 4], [-3, 7], as(TEAL, IRON)), k.box(d, [x + R * 1.5 + 1, x + R * 1.5 + 4], [y + R * 1.2 + 4, y + R * 1.2 + 4.4], [4, 6], lamp ? as(lamp, FLAT) : DARK);
    for (const [u, v, ink] of [[1.95, .9, MUST], [2.1, 1.5, RED]]) k.lathe(by(d, x - R * u, y + R * v), [[3, -2], [3, 3], [3.2, 3.4], [3, 3.8], [3, 8], [.1, 8.1]], 10, as(ink, PAINT));
  },
  crag(k, at, n, look, seed) { boulders(k, at(-PI / 4), 13, 48, 30, 100, `${seed} crag`); },
  ridge(k, at, n, look, seed) { boulders(k, at(-PI / 12), 13, 74, 16, 40, `${seed} ridge`); },
  heap(k, at, n, look, seed) { boulders(k, at(-PI / 4), 10, 42, 22, 38, `${seed} heap`); },
  rubble(k, at, n, look, seed) { rubble(k, at(), 13, 12, seed, 7); },
  yard: (k, at, n, look, seed) => ring(k, at(), wide(`yard${n}`) * .345, 21, seed, 2),
  town: (k, at, n, look, seed) => ring(k, at(), wide(`town${n}`) * .345, 32, seed, 3 + n),
  // It's down in the ground, of which only the wall round it can be seen from a wagon.
  bowl: (k, at, n, look, seed) => ring(k, at(), wide(`bowl${n}`) * .345, 23, seed),
  // The old ball park: seats in steps along two sides, a low wall along the others, and floodlights, some of them out.
  park(k, at, n, look, seed) {
    const s = at(), h = wide(`park${n}`) * .245, r = rng(seed), gate = -h * .3;
    for (const side of [s, at(-PI / 2)]) {
      const turned = side === s ? ([u, v, z]) => s([u, v, z]) : ([u, v, z]) => s([v, u, z]);
      for (let i = 0; i < 5; i++) for (let p = -h; p < h - 2; p += h / 4) if (r() < .9) k.box(turned, [p, p + h / 4], [-h - i * 6, -h - i * 6 + 6], [-3, 8 + i * 6 - (r() < .2 ? 5 : 0)], i % 2 ? RUST : SCRAP, i % 2 ? OLD : DIM);
      k.box(turned, [-h - 30, h], [-h - 33, -h - 30], [-3, 37], TEAL);
      for (let p = -h; p < h - 8; p += 18) k.box(turned, [p, p + 9], [-h - 33.5, -h - 33], [6, 19], DARK);
    }
    for (const [p, q] of [[-h, gate - 9], [gate + 9, h]]) k.box(s, [p, q], [h, h + 4], [-3, 15], CON), k.box(s, [p, q], [h - .3, h + 4.3], [9, 14], TEAL);
    for (let p = -h; p < h; p += h / 5) k.box(s, [h, h + 4], [p, p + h / 5], [-3, 13 + r() * 4], r() < .6 ? TEAL : RUST);
    for (const e of [-9, 9]) k.box(s, [gate + e - 2, gate + e + 2], [h - 1, h + 5], [-3, 24], OLD);
    for (const [u, v, turn] of [[-h - 20, h - 8, .8], [-h - 20, -h - 20, 0], [h - 8, -h - 20, -.8]]) { const p = by(s, u, v); k.bar(p, [0, 0, 0], [turn * 2, 0, 84], 2.6, OLD), k.box(p, [-9, 9], [-1, 2], [84, 98], DIM); for (const a of [-6, 0, 6]) for (const z of [86, 92]) k.box(p, [a - 2, a + 2], [2, 2.5], [z, z + 4], r() < .4 ? LIGHT : DARK); }
  },
  // A motorway that leads nowhere any more, on its last pillars: a road with its walls, girders under it, and ends that broke off lane by lane, with iron hanging out of them.
  deck(k, at, n) {
    const s = at(), T = DECK, half = HALF[n], gap = n === 1 ? [-6, 12] : null, r = rng(`deck ${n}`), LANES = 5, W = 17 / LANES * 2;
    for (const [p, q] of gap ? [[-half, gap[0]], [gap[1], half]] : [[-half, half]]) {
      const ends = Array.from({length: LANES}, () => [p + r() * 9, q - r() * 9]);
      k.box(s, [p + 9, q - 9], [-17, 17], [T, T + 7], CON, ASPHALT);
      ends.forEach(([a, b], i) => { const v = [-17 + i * W, -17 + (i + 1) * W]; for (const [c, d, e, way] of [[a, p + 9, a, -1], [q - 9, b, b, 1]]) { k.box(s, [c, d], v, [T, T + 7], CON, as(ASPHALT, STONE)); for (const f of [.3, .75]) k.bar(s, [e, v[0] + W * f, T + 4], [e + way * (3 + r() * 6), v[0] + W * f + r() * 2 - 1, T + 4 - r() * 7], .7, PIPE); } });
      for (const v of [-11, 0, 11]) k.box(s, [p + 9, q - 9], [v - 1.6, v + 1.6], [T - 6, T], v ? PALE : DIM);
      // The walls at its sides, in lengths, of which some are gone and some lean.
      for (const v of [-16, 16]) for (let u = p + 9; u < q - 18; u += 14) { const luck = r(), o = luck < .3 ? Math.sign(v) * 2.4 : 0; if (luck > .1) k.hexa([[u, v - 1.2, T + 7], [u + 13.4, v - 1.2, T + 7], [u + 13.4, v + 1.2, T + 7], [u, v + 1.2, T + 7]].map(s), [[u, v - .8 + o, T + 12], [u + 13.4, v - .8 + o, T + 12], [u + 13.4, v + .8 + o, T + 12], [u, v + .8 + o, T + 12]].map(s), luck > .8 ? as(RUST, IRON) : PALE); }
      for (let u = p + 30; u < q - 20; u += 62) k.bar(s, [u, -16, T + 7], [u, -16, T + 32], 1.4, PIPE), k.bar(s, [u, -16, T + 31], [u + r() * 6, -6, T + 33], 1.1, PIPE);  // lamps, all of them out
    }
    // Pillars that widen upwards into the beam that carries it.
    for (const u of [[-104, 0, 104], [-100, 76], [-28, 30]][n]) {
      const slab = (a, b, z, Z, c = a, d = b, ink = CON) => k.hexa([[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => s([u + p, q, z])), [[-c, -d], [c, -d], [c, d], [-c, d]].map(([p, q]) => s([u + p, q, Z])), ink, ink, z > 3);
      slab(8, 10, -5, 4, 8, 10, DIM), slab(5.6, 7, 4, T - 20), slab(5.6, 7, T - 20, T - 11, 6.4, 15), slab(6.4, 15, T - 11, T - 6, 6.4, 15, PALE);
      for (const v of [-4, 3]) k.bar(s, [u + 5.8, v, 8], [u + 6, v + 1, 20 + r() * 9], .7, PIPE);
    }
    rubble(k, by(s, half + 4, 0), 15, 17, `deck ${n} end`, 11), rubble(k, by(s, -half - 4, 2), 12, 15, `deck ${n} start`, 9);
    if (gap) rubble(k, by(s, 3, 0), 13, 18, 'deck gap', 12);
    // A length of it that came down and leans on what still stands.
    if (n < 2) { const t = turned(s, half + 13, 1, 15, 0, -.62); k.box(t, [-22, 22], [-14, 13], [-3, 3], CON, ASPHALT), k.box(t, [-20, 6], [-14, -12], [3, 7], PALE); }
    for (const [u, v, way] of n < 2 ? [[half * .4, 7, .1], [half * .62, -7, 3], [half * .26, -6, .3], [-half * .5, 6, 2.9], [-half * .72, -7, -.4]] : [[4, -5, .4]]) wreck(k, turned(s, u, v, T + 7, way), `deck ${n} ${u}`);
  },
  // A plane with propellers that came down and broke in two, with one wing beside it.
  plane(k, at) {
    const s = at(PI - 1.33), N = 12, SKIN = [168, 162, 146, IRON], pane = [90, 90, 90, PANES], ring = (u, r, h) => Array.from({length: N}, (_, n) => { const a = (n + .5) * PI * 2 / N; return [u, cos(a) * r, h + sin(a) * r]; });
    // Every length of it is of its own plates, and a few of those came off, so that its ribs show.
    const tube = (list, turn, seed) => { const all = list.map(q => ring(...q).map(turn)); for (let n = 1; n < all.length; n++) for (let m = 0; m < N; m++) { const luck = dice(`${seed} ${n} ${m}`); k.face([all[n - 1][m], all[n][m], all[n][(m + 1) % N], all[n - 1][(m + 1) % N]], luck < .1 ? DARK : luck < .24 ? as(RUST, IRON) : m > 5 && m < 11 ? [122, 118, 110, IRON] : SKIN, turn([(list[n - 1][0] + list[n][0]) / 2, 0, list[n][2]])); } };
    const back = ([u, v, h]) => s([u - 6, v - 9 - u * .08, h]);
    tube([[14, 15, 14], [28, 15, 14], [42, 15, 14], [57, 15, 14], [72, 14.2, 13.4], [84, 11.6, 12], [93, 8, 10.6], [99, 2, 9]], s, 'front'), tube([[-14, 15, 14], [-30, 14.4, 14.6], [-46, 12.8, 16], [-64, 10, 18.4], [-82, 7, 21], [-98, 3.6, 23.4]], back, 'back');
    // Where it broke: dark inside, a floor, and ribs that stick out all round.
    for (const [e, t] of [[1, s], [-1, back]]) {
      const o = ring(e * 18, 14, 14).map(t); for (let m = 0; m < N; m++) k.face([o[m], o[(m + 1) % N], t([e * 18, 0, 14]), t([e * 18, 0, 14])], DARK, t([0, 0, 14]));
      ring(e * 14, 15, 14).forEach(([u, v, h], m) => { const d = dice(`rib ${e} ${m}`); k.face([[u, v, h], [u, v * .9 + (h - 14) * .2, 14 + (h - 14) * .9], [u - e * (2 + d * 9), v * .96, 14 + (h - 14) * .96], [u - e * (2 + d * 8), v * .97, 14 + (h - 14) * .97]].map(t), SKIN, t([u, 0, 14])); });
      k.box(t, e > 0 ? [6, 20] : [-20, -8], [-11, 11], [6, 7.4], DIM);
    }
    for (const v of [-1, 1]) for (const [a, b, r, h, t] of [[20, 70, 14.7, 17.4, s], [-46, -18, 13.9, 17.6, back]]) for (let u = a; u < b - 4; u += 7.4) { const V = v > 0 ? [r - 1, r + .1] : [-r - .1, 1 - r]; k.box(t, [u, u + 4.4], V, [h - .5, h + 4.6], STEEL_), k.box(t, [u + .7, u + 3.7], V.map(q => q + v * .2), [h, h + 4], dice(`pane ${a} ${u} ${v}`) < .6 ? DARK : [70, 84, 86]); }
    for (let q = 0; q < 4; q++) { const f = o => [-1 + q * .5, -.5 + q * .5].map(e => [83 + (1 - abs(e)) * 4 + o * 2, e * 9.6, 0]), [a, b] = f(0), [c, d] = f(-3); k.face([[...a.slice(0, 2), 19.6], [...b.slice(0, 2), 19.6], [d[0], d[1] * .8, 24.4], [c[0], c[1] * .8, 24.4]].map(s), pane, s([60, 0, 14])); }
    k.box(s, [66, 80], [-8, 8], [22, 24.6], SKIN);
    k.hexa([[-96, -1.8, 24], [-68, -1.8, 27], [-68, 1.8, 27], [-96, 1.8, 24]].map(back), [[-106, -.7, 64], [-92, -.7, 64], [-92, .7, 64], [-106, .7, 64]].map(back), as(TEAL, PAINT)), k.box(back, [-104, -84], [-1.5, 1.5], [44, 49], as(CREAM, PAINT));
    const wing = (four, thick, t, ink = SKIN) => k.sheet(t, four, thick, ink, ink);
    for (const e of [-1, 1]) wing([[-94, e * 3, 25], [-76, e * 3, 24], [-88, e * 34, 27], [-99, e * 34, 27]], 1.6, back);
    // One wing still on, low, with its engine, and the other thrown aside.
    wing([[60, -13, 6], [28, -13, 6], [24, -40, 3], [50, -40, 3]], 3, s), wing([[50, -40, 3], [24, -40, 3], [21, -66, 0], [39, -66, 0]], 2, s, [128, 122, 112, IRON]), wing([[24, 26, 1], [-4, 30, 1], [-24, 66, 3], [-3, 66, 4]], 3, s), wing([[-3, 66, 4], [-24, 66, 3], [-46, 104, 0], [-32, 108, 1]], 2.2, s, as(CREAM, IRON));
    const nacelle = (u, v, h) => { const t = ([a, b, z]) => s([u + z, v + a, h + b]); k.lathe(t, [[2, -18], [5.6, -6], [6.2, 6], [5, 10], [1.6, 13], [.1, 15]], 10, r => r > 2 ? as(OLD, IRON) : r === 1 ? SKIN : [122, 118, 110, IRON]); for (const [a, l] of [[.5, 13], [2.6, 13], [4.7, 7]]) k.hexa([[u + 12, v + cos(a) * 1.4 - sin(a) * 1.1, h + sin(a) * 1.4 + cos(a) * 1.1], [u + 12, v + cos(a) * l - sin(a) * 1.4, h + sin(a) * l + cos(a) * 1.4], [u + 12, v + cos(a) * l + sin(a) * 1.4, h + sin(a) * l - cos(a) * 1.4], [u + 12, v + cos(a) * 1.4 + sin(a) * 1.1, h + sin(a) * 1.4 - cos(a) * 1.1]].map(s), [[u + 12.8, v + cos(a) * 1.4 - sin(a) * 1.1, h + sin(a) * 1.4 + cos(a) * 1.1], [u + 14, v + cos(a) * l - sin(a) * 1.4, h + sin(a) * l + cos(a) * 1.4], [u + 14, v + cos(a) * l + sin(a) * 1.4, h + sin(a) * l - cos(a) * 1.4], [u + 12.8, v + cos(a) * 1.4 + sin(a) * 1.1, h + sin(a) * 1.4 - cos(a) * 1.1]].map(s), [66, 58, 54, IRON]); };
    nacelle(56, -32, 9), nacelle(4, 50, 6);
    for (let n = 0; n < 9; n++) { const d = m => dice(`bit ${n} ${m}`); k.box(turned(s, -14 + d(1) * 34, -30 + d(2) * 62, 0, d(3) * 6, d(4) - .5), [-3 - d(5) * 4, 3], [-2, 2], [-.4, .5], n % 3 ? SKIN : as(RUST, IRON)); }
  },
  // The radio dish, tilted at a sky that says nothing any more.
  dish(k, at) {
    const s = at(PI / 4 + .5), t = .75, tip = ([u, v, h]) => s([u * cos(t) + h * sin(t), v, 74 + h * cos(t) - u * sin(t)]), rings = [[5, 0], [24, 5], [40, 15], [51, 29]];
    legs(k, s, 20, 8, 62, OLD, 3), legs(k, s, 14, 14, 26, RUST, 2), k.box(s, [-15, 15], [-15, 15], [24, 28], SCRAP), k.box(s, [-9, 9], [-9, 9], [58, 70], OLD), k.box(s, [-12, 4], [-12, 6], [-3, 14], RUST);
    for (let n = 1; n < rings.length; n++) for (let m = 0; m < 14; m++) {
      if (n === 3 && m === 4) continue;
      const on = ([r, h], q, o = 0) => { const a = q / 14 * 2 * PI; return tip([cos(a) * r, sin(a) * r, h + o]); }, four = o => [on(rings[n - 1], m, o), on(rings[n - 1], m + 1, o), on(rings[n], m + 1, o), on(rings[n], m, o)], ink = (m * 3 + n) % 5 ? CON : RUST;
      k.face(four(.6), as(ink, IRON), tip([0, 0, -40])), k.face(four(-.6), as(OLD, IRON), tip([0, 0, 90]));
    }
    for (const a of [0, 2.1, 4.2]) k.bar(tip, [cos(a) * 42, sin(a) * 42, 18], [0, 0, 44], 1.6, OLD);
    k.box(tip, [-3, 3], [-3, 3], [40, 48], RUST);
  },
  tank(k, at) { const s = at(); legs(k, s, 17, 12, 62, OLD, 2.6); for (const h of [18, 40]) for (const e of [-1, 1]) k.bar(s, [-15, e * 15, h], [15, e * 14, h + 16], 1, RUST), k.bar(s, [e * 15, -15, h], [e * 14, 15, h + 16], 1, RUST); k.lathe(s, [[2, -2], [2, 62]], 6, RUST), k.lathe(s, [[1, 60], [17, 62], [17, 88], [19, 88], [1, 100]], 14, (n, m) => n > 1 ? OLD : m % 5 ? as(CREAM, PAINT) : as(SCRAP, IRON)); for (const h of [66, 75, 84]) k.lathe(s, [[17.4, h], [17.4, h + 1]], 14, PIPE); k.lathe(s, [[17, 60], [21, 60], [21, 61.5], [17, 61.5]], 14, WOOD); for (let a = 0; a < 14; a += 2) k.bar(s, [cos(a * .449) * 20.6, sin(a * .449) * 20.6, 61], [cos(a * .449) * 20.6, sin(a * .449) * 20.6, 66], .7, PIPE); for (const e of [-1.6, 1.6]) k.bar(s, [e, 17.6, -2], [e, 17.6, 62], .7, PIPE); },
  // A tower of junk, one hut on another, with a fire on top.
  mast(k, at, n, look, seed) {
    const s = at(), r = rng('mast');
    let z = 0;
    for (const [w, h] of [[22, 16], [17, 15], [20, 13], [13, 15], [9, 16], [6, 22]]) { const u = (r() - .5) * 5, v = (r() - .5) * 5, ink = SHEETS[floor(r() * 5)]; k.box(by(s, u, v), [-w, w], [-w, w], [z - (z ? 0 : 4), z + h], ink); for (const p of [-w, w]) for (const q of [-w, w]) k.bar(by(s, u, v), [p, q, z], [p, q, z + h], 2, WOOD); if (w > 9) k.sheet(by(s, u, v), [[-w * .9, w, z + 12], [w * .2, w, z + 12], [w * .2, w + 5, z + 9], [-w * .9, w + 5, z + 9]], .7, RUST), k.box(by(s, u, v), [-w - 3, w + 3], [-w - 3, w + 3], [z + h, z + h + 2], WOOD, BOARDS); for (const e of [-1, 1]) if (w > 8) k.box(by(s, u, v), [-w * .5, -w * .1], e > 0 ? [w, w + .4] : [-w - .4, -w], [z + 5, z + 10], LIGHT), k.box(by(s, u, v), e > 0 ? [w, w + .4] : [-w - .4, -w], [w * .1, w * .5], [z + 5, z + 10], DARK); z += h + 2; }
    k.lathe(s, [[7, z], [9, z + 6]], 7, OLD), flames(k, s, 6.4, z + 5, 15), k.bar(s, [8, 0, 60], [26, 0, 66], 1.6, WOOD);
  },
  // Blocks of the old city. One leans on the next, one has lost its front, and of some there's only the frame, or the ground floor.
  tower(k, at, n, look, seed) {
    const s = at(), lean = t => ([u, v, h]) => s([u + 20 - h * t, v + 6, h]);
    rubble(k, s, [26, 38, 44, 40, 38, 34, 50, 50][n], [26, 36, 36, 36, 36, 32, 42, 42][n], `${seed} foot`, 26);
    if (n === 0) block(k, s, 13, 13, 10, 'tower 0');
    if (n === 1) block(k, by(s, -8, -8), 24, 19, 9, 'tower 1'), block(k, by(s, 20, 6), 9, 15, 4, 'tower 1 low');
    if (n === 2) block(k, by(s, 8, -16), 13, 13, 9, 'tower 2'), block(k, by(lean(-.2), -34, 22), 12, 11, 7, 'tower 2 leans');
    if (n === 3) block(k, by(s, -4, -6), 31, 17, 7, 'tower 3', CON, true);
    if (n === 4) rubble(k, by(s, 0, 0, 4), 26, 26, 'tower 4 low', 18), rubble(k, by(s, 0, 0, 9), 17, 17, 'tower 4 high', 12), block(k, by(s, 0, 0, 16), 9, 9, 5, 'tower 4');
    if (n === 5) frame(k, s, 16, 7, PIPE);
    if (n > 5) for (const [u, v, a, b, f] of n === 6 ? [[0, -26, 42, 9, 2], [-34, 6, 9, 22, 2], [32, 4, 9, 20, 2]] : [[-8, -28, 32, 4, 3], [-40, 0, 4, 24, 2], [36, -14, 4, 12, 3], [4, 30, 18, 4, 1]]) block(k, by(s, u, v), a, b, f, `${seed} ${u}`);
  },
  // Houses that burnt down, a chimney that's all there is of one, a row of bricks, a diner, a factory, and a church.
  ruin(k, at, n, look, seed) {
    const s = at(), brick = [122, 76, 58, BRICK], soot = [112, 102, 90, STONE], pipe = (u, v, h, w = 4) => { k.hexa([[-w, -w], [w, -w], [w, w], [-w, w]].map(([p, q]) => s([u + p * 1.25, v + q * 1.25, -2])), [[-w, -w], [w, -w], [w, w], [-w, w]].map(([p, q]) => s([u + p, v + q, h])), brick, DARK), k.box(by(s, u, v), [-w * 1.25, w * 1.25], [-w * 1.25, w * .3], [h, h + 3], brick); };
    rubble(k, s, 38, 32, `${seed} foot`, 20, n === 4 ? [122, 76, 58, BRICK] : CON);
    if (n === 0) block(k, by(s, -6, -4), 18, 15, 3, 'ruin 0', soot), pipe(-14, -12, 50);
    if (n === 1) block(k, by(s, -8, 0), 17, 15, 2, 'ruin 1', soot), k.face([[-27, -16, 24], [-27, 16, 24], [18, 16, 4], [18, -16, 4]].map(s), DIM, s([0, 0, 0])), k.bar(s, [-26, 0, 34], [16, 0, 8], 2, WOOD);
    if (n === 2) pipe(-4, -4, 56, 5), k.bar(s, [14, -4, 0], [14, -4, 22], 2, WOOD), k.bar(s, [26, -4, 0], [26, -4, 24], 2, WOOD), k.bar(s, [12, -4, 22], [28, -4, 24], 2, WOOD);
    if (n === 3) block(k, s, 22, 16, 2, 'ruin 3', soot), pipe(-8, -6, 30, 3);
    if (n === 4) block(k, by(s, -6, -4), 38, 10, 3, 'ruin 4', brick);
    if (n === 5) k.box(s, [-20, 18], [-15, 13], [-3, 15], as(CREAM, PAINT)), k.box(s, [-22, 20], [-17, 15], [14, 18], as(TEAL, PAINT), DIM), k.box(s, [-17, 5], [13, 13.6], [4, 12], [90, 90, 90, PANES]), k.box(s, [8, 14], [13, 13.6], [-2, 12], DARK), k.box(s, [18, 18.6], [-10, 9], [4, 12], [90, 90, 90, PANES]), k.bar(s, [-15, 8, 18], [-15, 8, 38], 2, PIPE), k.box(s, [-24, -6], [7, 9], [28, 37], as(RED, PAINT)), pipe(-8, -8, 26, 3);
    if (n === 6) block(k, by(s, 2, 2), 27, 17, 2, 'ruin 6', soot), pipe(-20, -14, 62), pipe(8, -16, 48), k.lathe(by(s, -34, 12), [[8, -2], [8, 14], [1, 18]], 8, RUST);
    if (n === 7) block(k, by(s, 4, 6), 25, 13, 2, 'ruin 7', soot), block(k, by(s, 26, -14), 8, 8, 3, 'ruin 7 tower', soot), k.lathe(by(s, 26, -14), [[10, 34], [8, 40], [.2, 74]], 4, OLD);
    if (n === 8) for (const [u, U, v, V, h] of [[-30, 28, -24, -21, 9], [-30, -27, -24, 22, 7], [-30, 10, 20, 23, 5], [25, 28, -24, 6, 6], [-4, -1, -22, 12, 7], [6, 14, -20, -12, 13]]) k.box(s, [u, U], [v, V], [-3, h], brick);
  },
  shack: (k, at, n, look, seed) => shed(k, at(), look, `shack ${n}`, [2, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1][n], n === 4, n === 1 || n === 10),
  // A coach that stopped for good, down at one corner: a row of windows, a door that hangs open, a hatch and a rack on its roof.
  bus(k, at, n, look, seed) {
    const r = rng(`${seed} bus`), s = turned(at(), 0, 0, r() < .5 ? 0 : -1, 0, .035), ink = [[156, 118, 56], [150, 142, 118], [112, 62, 44], [78, 106, 100]][floor(r() * 4)].concat(PAINT), lower = as(ink, IRON), W = 8.4, pane = [90, 90, 90, PANES];
    const rib = (u, w, lo, top) => [[u, -w, lo], [u, -w, lo + 7], [u, -w + .3, top - 3.4], [u, -w + 2, top - .8], [u, -w * .4, top], [u, w * .4, top], [u, w - 2, top - .8], [u, w - .3, top - 3.4], [u, w, lo + 7], [u, w, lo]];
    k.loft(s, [rib(-26, W - .5, 3, 20.4), rib(-24.4, W, 2.6, 21.4), rib(22.6, W, 2.6, 21.4), rib(25.6, W - .5, 3, 20)], (i, m) => i === 1 && (m === 1 || m === 7) ? pane : m === 0 || m === 8 ? lower : ink, lower);
    for (const v of [-1, 1]) {
      k.box(s, [-24.4, 22.6], v > 0 ? [W, W + .3] : [-W - .3, -W], [8.6, 9.6], STEEL_), k.box(s, [-24.4, 22.6], v > 0 ? [W, W + .3] : [-W - .3, -W], [4.4, 5], STEEL_);
      for (const u of [-16.5, -11, 14]) { k.lathe(([a, b, h]) => s([u + a, v * (W + .06) + v * h, max(2.6, 2.8 + b)]), [[4, 0], [.1, .02]], 10, DARK); if (r() < .85) wheel(k, s, u, v * (W - 1.2), 3.3, r() < .3); }
      k.box(s, [25.4, 26.2], [v * 5.6 - 1.2, v * 5.6 + 1.2], [5, 7.4], r() < .5 ? as(CREAM, PLAIN) : DARK);
    }
    k.face([[25.9, -7, 10.4], [25.9, 7, 10.4], [25.6, 6.8, 17], [25.6, -6.8, 17]].map(s), pane, s([0, 0, 12])), k.face([[-26.3, -6, 11], [-26.3, 6, 11], [-26.2, 5.8, 16.6], [-26.2, -5.8, 16.6]].map(s), pane, s([0, 0, 12]));
    k.box(s, [25.6, 26.4], [-5, 5], [17.4, 19.6], DARK), k.box(s, [25.4, 27], [-8, 8], [2.4, 4.2], STEEL_), k.box(s, [25.8, 26.3], [-3, 3], [5, 8.6], DARK);
    k.box(s, [17, 21.4], [W, W + .4], [2.8, 17], DARK), k.sheet(s, [[21.4, W, 3], [22, W + 4.4, 3], [22, W + 4.4, 3.5], [21.4, W, 3.5]], 13, ink);  // the door
    k.box(s, [-6, 0], [-3, 3], [21, 22.4], lower), k.box(s, [8, 18], [-5.6, 5.6], [21.2, 22], PIPE);
    if (r() < .6) k.box(s, [9, 13], [-4, 1], [22, 26], BOARDS), k.box(s, [13.6, 17], [-2, 4], [22, 24.6], RUST), k.lathe(by(s, 11, 3.6), [[2.8, 22], [2.8, 23.6], [1.4, 23.6]], 8, TYRE);
  },
  // A car on its wheels, or one on its side.
  car(k, at, n, look, seed) { const on = at(dice(seed) * 6.3); wreck(k, n ? ([u, v, h]) => on([u, 7 - h, v + 6.4]) : on, seed); },
  tyres(k, at) { const s = at(); for (const [u, v, n] of [[0, 0, 5], [-10, 3, 3], [9, 5, 3], [3, -10, 4], [-5, 12, 2], [13, -6, 1]]) for (let i = 0; i < n; i++) { const o = by(s, u + (i * 7 + n) % 3 - 1, v + (i * 5 + n) % 3 - 1, i * 3); k.lathe(o, [[5.2, 0], [5.7, 1.4], [5, 2.8], [2.8, 2.8]], 9, r => r ? TYRE : DARK), i === n - 1 && k.lathe(o, [[2.8, 1.6], [.1, 1.6]], 9, DARK); } },
  board(k, at, n, look, seed) { const s = at(dice(seed) * 1.2 - .6); for (const u of [-12, 11]) k.bar(s, [u, 0, -3], [u + 1, 0, 40], 2.2, WOOD); k.box(s, [-14, 14], [-1, 1], [21, 37], BOARDS), k.box(s, [-12, 3], [1, 1.4], [24, 34], CREAM), k.box(s, [5, 12], [1, 1.4], [23, 31], RUST); },
  camp(k, at) { const s = at(); for (let n = 0; n < 7; n++) { const a = n * .9; rock(k, by(s, cos(a) * 11, sin(a) * 11), 3.4, 3, 4, `camp ${n}`, BOULDER, 5); } k.lathe(s, [[5, -1], [5.4, 8], [4.4, 8]], 7, OLD), flames(k, s, 4.2, 7, 11); },
  pylon(k, at, n, look, seed) {
    const s = at(floor(dice(seed) * 4) * PI / 2), up = (a, b, t) => [a * 9 * (1 - t * .88) + 5.8 * t, b * 9 * (1 - t * .88), 90 * t], feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    feet.forEach(([a, b], n) => { const [c, d] = feet[(n + 1) % 4]; k.bar(s, up(a, b, -.03), up(a, b, 1), 1.8, DIM); for (const t of [0, .25, .5]) k.bar(s, up(a, b, t), up(c, d, t + .25), 1, OLD); });
    for (const [t, half] of [[.78, 20], [.94, 14]]) { k.bar(s, [5.8 * t, -half, 90 * t], [5.8 * t, half, 90 * t - (t < .8 ? 5 : 0)], 1.8, DIM); for (const v of [-half, half]) k.bar(s, [5.8 * t, v, 90 * t], [5.8 * t, v, 90 * t - 14], .6, DARK); }
  },
  fallen(k, at) { const s = at(-.35), feet = [[-7, 1], [7, 1], [6, 13], [-6, 13]], tip = [58, 0, 5]; feet.forEach(([v, h], n) => { const [w, i] = feet[(n + 1) % 4]; k.bar(s, [-34, v, h], tip, 1.8, DIM), k.bar(s, [-34, v, h], [-34, w, i], 1.4, OLD), k.bar(s, [-34, v, h], [4, w * .6, i * .7 + 2], 1, OLD); }); k.bar(s, [30, -20, 1], [32, 18, 12], 1.8, DIM), k.bar(s, [44, -12, 1], [45, 12, 9], 1.6, DIM); },
  // Stalls, washing, water, a tank on wheels, beds of something green, a tent, a table, crates, an old lamp, and scrap.
  junk(k, at, n, look, seed) {
    const s = at(), posts = (a, b, h) => { for (const u of [-a, a]) for (const v of [-b, b]) k.bar(s, [u, v, -2], [u, v, h], 1.4, WOOD); }, crate = (u, v, z, w, ink = BOARDS) => k.box(by(s, u, v), [-w, w], [-w, w], [z, z + w * 1.8], ink);
    if (n < 2) { posts(12, 9, 19), k.box(s, [-11, 11], [2, 8], [-2, 8], BOARDS); for (let q = 0; q < 6; q++) k.face([[-15 + q * 5, -11, 24], [-10 + q * 5, -11, 24], [-10 + q * 5, 12, 17], [-15 + q * 5, 12, 17]].map(s), n && q % 2 ? RED : CREAM, s([0, 0, 0])); crate(-5, 4, 8, 2, GREEN), crate(4, 5, 8, 2.4, MUST), k.box(s, [-1, 1], [-1, 1], [13, 16], LIGHT); }
    if (n === 2) { const t = at(-PI / 4); for (const u of [-20, 20]) k.bar(t, [u, 0, -2], [u, 0, 24], 1.8, WOOD); k.bar(t, [-20, 0, 22], [20, 0, 22], .5, DIM), [CREAM, BLUE, CREAM, RED, TEAL].forEach((ink, q) => k.box(t, [-17 + q * 7, -12 + q * 7], [-.3, .3], [12 - q % 2 * 3, 22], ink)); }
    if (n === 3) k.lathe(s, [[2.4, -1], [2, 26], [3.4, 27], [.2, 31]], 7, TEAL), k.bar(s, [0, 0, 24], [11, 0, 18], 2, TEAL), k.lathe(by(s, -10, 4), [[5, -1], [5, 13], [.2, 13.2]], 8, TEAL), k.lathe(by(s, 9, 8), [[4.4, -1], [4.4, 11], [.2, 11.2]], 8, RUST);
    if (n === 4) { const lie = ([u, v, h]) => s([h - 14, v, u + 11]); k.lathe(lie, [[.2, -1], [8, 0], [8, 12], [8, 26], [.2, 27]], 9, (r, m) => r === 2 && m % 4 === 0 ? RUST : CREAM); for (const u of [-9, 8]) k.box(s, [u - 3, u + 3], [-8, 8], [-1, 5], DARK); }
    if (n === 5 || n === 6) { k.box(s, [-17, 17], [-11, 11], [-2, 5], RUST, [70, 56, 42]); for (let u = -12; u <= 12; u += 8) for (const v of [-6, 0, 6]) k.lathe(by(s, u, v), [[2.4, 4], [2.6, 7], [.3, 10]], 5, (u + v) % 3 ? GREEN : [116, 108, 62]); }
    if (n === 7) for (const e of [-1, 1]) k.face([[-16, 0, 23], [16, 0, 22], [18, e * 14, -1], [-17, e * 13, -1]].map(s), e > 0 ? CREAM : SCRAP, s([0, 0, 0])), k.bar(s, [e * 16, 0, -1], [e * 16, 0, 25], 1.4, WOOD);
    if (n === 8) k.box(s, [-15, 15], [-6, 6], [8, 10], BOARDS), posts(12, 4, 8), k.box(s, [-14, 14], [9, 13], [4, 6], BOARDS), k.box(s, [-14, 14], [-13, -9], [4, 6], BOARDS);
    if (n === 9) crate(-9, -5, -1, 7), crate(7, -6, -1, 6, SCRAP), crate(-1, 8, -1, 5, RUST), crate(-4, -5, 11.6, 5, WOOD);
    if (n === 10) k.bar(s, [0, 0, -2], [1, 0, 42], 2, OLD), k.bar(s, [1, 0, 41], [9, 0, 43], 1.6, OLD), k.box(s, [7, 11], [-2, 2], [39, 42], LIGHT);
    if (n === 11) for (let q = 0; q < 9; q++) { const a = q * 2.4, d = q * 1.6; k.box(by(at(q), 0, d), [-5, 5], [-2, 2], [-2, 13 - q], SHEETS[q % 9]); }
  },
  // A crater: a rim of earth with a pool in it that glows.
  pit(k, at, n) { const r = [16, 26, 40][n], s = at(); k.lathe(s, [[r * 1.4, -1], [r * 1.05, r * .16], [r * .74, 1.2]], 14, n => n ? dim(SOIL, 1) : SOIL), k.lathe(s, [[r * .75, 1.3], [r * .4, 1.4], [.1, 1.5]], 14, n => n ? GLOW : SLUDGE); },
};
const NAME = /^ws-(?:m-)?([a-z]+)(\d*)(?:-([a-z]+))?$/;
export const sort = name => { const [, what, n, look] = NAME.exec(name) ?? []; return SHAPES[what] ? [what, +n, look] : null; };
export const shaped = name => !!sort(name);

// ---------- all of it ----------

// Puts everything up, each thing or place with how far off it still has to be drawn.
export function stand(tools, {land, all}) {
  const {detailed: {mesh, parts}, high, pool, pools, shady, sprite} = tools;
  const part = (x, y, r, make) => { const from = mesh.i.length; make(), parts.push({x, y, r, levels: [{off: 0, from, many: mesh.i.length - from}]}); };
  const put = (name, x, y, z) => {
    const [what, n, look] = sort(name) ?? [];
    if (!what) return sprite(mesh, name, x, y, z);
    SHAPES[what](kit(mesh, dice(`${x} ${y} wakes`) * .6), way => here(x, y, z / 16, way), n, look, `${name} ${x} ${y}`);
  };
  for (const c of all) {
    const draw = kinds[c.kind]?.map.town;
    if (!draw) continue;
    const ground = high(c.x, c.y), up = !land.awake || land.awake.has(c.key), looks = Array(c.k ?? 3).fill(up ? 'on' : 'off');
    part(c.x, c.y, c.ext + 6, () => draw({stand: (name, x, y, z) => put(name, x, y, max(ground, z)), ground}, c, {looks, awake: up ? looks.length : 0}));
    shady.push([c.x, c.y, .1, 0]);
    if (up) for (let n = 0; n < 5; n++) pool(pools, c.x + cos(n * 1.257 + GATE) * c.ext * .6, c.y + sin(n * 1.257 + GATE) * c.ext * .6, ground / 16 + .06, 2.6, .1 + n * .06);
    // A few who live there, by the way in.
    const r = rng(`${c.key} at the gate`);
    for (let n = 0; n < 4; n++) { const a = GATE + (r() - .5) * .9, d = c.ext + .6 + r() * 1.4, [x, y] = [c.x + cos(a) * d, c.y + sin(a) * d]; sprite(mesh, `ws-folk-${floor(r() * 4)}-${n % 2}`, x, y, high(x, y)); }
  }
  // Boulders along the track.
  const r = rng('waste boulders');
  land.line.forEach(([x, y], n) => {
    if (n % 5 || r() > .2) return;
    const a = r() * 2 * PI, d = 1.3 + r() * 4, u = x + cos(a) * d, v = y + sin(a) * d, [i, j] = land.at(u, v), size = 2.5 + r() * r() * 9;
    if (land.field(land.clear, i, j) < .35 || land.line.some(([p, q]) => hypot(p - u, q - v) < 1.2)) return;
    part(u, v, 1, () => rock(kit(mesh), here(u, v, high(u, v) / 16), size, size * (.7 + r() * .4), size * (.7 + r() * .7), `boulder ${n}`)), shady.push([u, v, size / 18, size / 24]);
  });
  for (const p of [...land.wild ?? [], ...land.pits ?? []]) if (shaped(p.name)) part(p.x, p.y, /tower|ruin|crag|ridge|deck|dish/.test(p.name) ? 9 : 5, () => put(p.name, p.x, p.y, high(p.x, p.y)));
}

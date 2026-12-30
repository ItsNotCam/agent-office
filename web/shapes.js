// The buildings in 3D. Their sprites are drawn by pixel/city.py from simple solids: these are the same ones, in sixteenths of a tile, and each
// wears its own sprite. The two sides the sprite shows go on as they are, and those at the back get them once more, turned half round.
import {WHERE} from './atlas.js';

const ring = (n, r, turn = 0, x = 24, y = 24) => Array.from({length: n}, (_, k) => { const t = k / n * 2 * Math.PI + turn * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const square = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const rounded = (lo, hi, r) => [[hi - r, hi - r], [lo + r, hi - r], [lo + r, lo + r], [hi - r, lo + r]].flatMap(([x, y], k) => [0, 30, 60, 90].map(a => { const t = (k * 90 + a) * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }));
const fan = r => [[4, 4], ...Array.from({length: 10}, (_, k) => [4 + r * Math.cos(k * Math.PI / 18), 4 + r * Math.sin(k * Math.PI / 18)])];
const box = (x, y, z, w, d, h, front = false) => ({points: square(x, y, w, d), z, h, front}), tube = (x, y, z, r, h) => ({points: ring(12, r, 15, x, y), z, h}), ball = (x, y, z, r, up = r) => ({ball: [x, y, z, r, up]});

const INSET = {sand: 2}, SHAPES = {  // the outline on floor k, `o` outside the wall, and how far a ledge round each floor sticks out
  round: [(k, o) => ring(20, 20.5 + o), 0], facet: [(k, o) => ring(8, 21.5 + o, 22.5), 0], twist: [(k, o) => ring(4, 21.5 + o, 45 + 13 * k), 0],
  curve: [(k, o) => rounded(5 - o, 43 + o, 15), 2.6], fan: [(k, o) => fan(40 + o), .8],
};
const ROOFS = {
  glass: () => [box(12, 12, 2, 22, 22, 6), box(22, 22, 8, 2, 2, 18)],
  brick: () => [box(11, 11, 2, 1.4, 1.4, 5), box(21, 11, 2, 1.4, 1.4, 5), box(11, 21, 2, 1.4, 1.4, 5), box(21, 21, 2, 1.4, 1.4, 5), tube(16.7, 16.7, 7, 8, 10), tube(16.7, 16.7, 17, 8.4, 1.5), tube(16.7, 16.7, 18.5, 5, 1.5), box(31, 12, 2, 9, 9, 6)],
  white: () => [tube(24, 24, 2, 17, 3)],
  sand: () => [...[17, 13, 9, 5].map((r, k) => box(24 - r, 24 - r, 2 + 5 * k, 2 * r, 2 * r, 5)), box(23.3, 23.3, 22, 1.4, 1.4, 6)],
  stone: () => [box(7, 27, 2, 15, 13, 7), box(27, 27, 2, 13, 13, 7), box(21, 13, 2, 3, 3, 8), ball(22.5, 14.5, 15, 8, 7)],
  round: () => [tube(24, 24, 2, 14, 6), tube(24, 24, 8, 9.5, 5), tube(24, 24, 13, 5, 4)],
  facet: () => [tube(24, 24, 2, 15, 4), ball(24, 24, 6, 14, 13), box(23.5, 23.5, 19, 1, 1, 5)],
  twist: k => [...[0, 1, 2, 3].map(q => ({points: ring(4, 14 - 3.4 * q, 45 + 13 * (k + q + 1)), z: 2 + 4 * q, h: 4})), box(23.5, 23.5, 18, 1, 1, 7)],
  curve: k => [{points: rounded(9, 39, 12), z: 2, h: 2}, ...[[14, 14, 5], [25, 12, 4], [35, 15, 4], [13, 25, 4], [15, 35, 4], [26, 36, 4], [35, 34, 5], [24, 24, 3]].map(([x, y, q]) => ball(x, y, 7, q))],
  fan: () => [tube(19, 19, 2, 11, 2), ...[[34, 9], [9, 34], [30, 27]].flatMap(([x, y]) => [tube(x, y, 2, .7, 6), tube(x, y, 8, 4, 1)])],
};
const block = (x, y, w, d, h) => [box(x, y, 0, w, d, h), box(x - .8, y - .8, h, w + 1.6, d + 1.6, 1.4)];
// They hide parts of each other. `like` is how far off the same wall shows in full, for the one that faces x and the one that faces y.
const LOW = {
  'low-shops': [...block(0, 0, 40, 16, 15), ...block(0, 24, 40, 15, 9), box(6, 4, 16.4, 8, 6, 3)],
  'low-depot': [...block(0, 0, 40, 40, 14), ...[3, 15, 27].map(y => box(4, y, 15.4, 32, 7, 2.4))],
  'low-school': [...block(0, 0, 40, 15, 19), ...block(0, 15, 15, 25, 12)],
  'low-flats': [...block(0, 0, 17, 17, 22), ...block(22, 20, 17, 18, 15), box(4, 4, 23.4, 6, 6, 3)],
  'low-houses': [[0, 0, [23, 22], [23, 22]], [23, 0, [0, 0], [-23, 22]], [0, 22, [23, -22], [0, 0]], [23, 22, [0, 0], [0, 0]]].flatMap(([x, y, ...like]) => [{...box(x + 1, y + 1, 0, 14, 14, 8), like}, ...[0, 1, 2, 3, 4].map(k => ({...box(x, y + 1.6 * k, 8 + 1.4 * k, 16, 16 - 3.2 * k, 1.4), layer: k}))]),
};
const PANELS = ['cpu', 'gpu', 'ram', 'disk'];  // the data center's gauges, which lie on its walls

// The solids a sprite is made of, or null when it isn't a building.
export function solids(name) {
  if (LOW[name]) return LOW[name];
  if (/^dc(-hot)?$/.test(name)) return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
  if (name.startsWith('dc-up')) return [box(3, 3, 0, 42, 42, 14)];
  if (name.startsWith('dc-roof')) return [box(2, 2, 0, 44, 44, 2), ...[6, 25].flatMap(x => [6, 25].map(y => box(x, y, 2, 16, 16, 7)))];
  const gauge = PANELS.indexOf(name.match(/^dc-([a-z]+)/)?.[1]);
  if (gauge >= 0) return [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
  const [, style, part, turn = 0] = name.match(/^([a-z]+)-(base|roof|on|on2|on3|off|red|calm)(?:-(\d))?$/) ?? [];
  if (!ROOFS[style]) return null;
  const inset = INSET[style] ?? 0, [shape, ledge] = SHAPES[style] ?? [(k, o) => square(3 + inset - o, 3 + inset - o, 42 - 2 * inset + 2 * o, 42 - 2 * inset + 2 * o), 0];
  if (part === 'base') return [{points: SHAPES[style] ? shape(0, 1.5) : square(2, 2, 44, 44), z: 0, h: 14}];
  if (part === 'roof') return [{points: shape(+turn, 1), z: 0, h: 2}, ...ROOFS[style](+turn)];
  return [{points: shape(+turn, 0), z: 0, h: 11}, ...ledge ? [{points: shape(+turn, ledge), z: 0, h: 2}] : []];
}

// A sprite as four-sided faces, {at: four corners in tiles, uv: where those are in the sheet, up: whether it's a top}. Null when it isn't a building.
// With `far` it's a simpler one for a long way off, with fewer faces: without what's too small to see from there or covered by the next storey.
const made = new Map();
export function faces(name, far = false) {
  const key = far ? `${name} far` : name;
  if (!made.has(key)) made.set(key, build(name, far));
  return made.get(key);
}
const span = (points, k) => Math.max(...points.map(p => p[k])) - Math.min(...points.map(p => p[k]));
const simpler = all => all.filter(s => !(s.layer % 2)).map(s => s.layer < 4 ? {...s, h: 2 * s.h} : s).filter(s => s.ball || Math.max(span(s.points, 0), span(s.points, 1)) > 3).map(s => s.points?.length > 9 ? {...s, points: s.points.filter((_, k) => k % 2 === 0)} : s);
function build(name, far) {
  const solid = solids(name), all = solid && far ? simpler(solid) : solid, bare = far && /-(base|on|on2|on3|off|red|calm)(-\d)?$/.test(name);
  if (!all) return null;
  const [sx, sy, , , ax, ay] = WHERE[name], out = [], dot = ([x, y, z]) => [sx + ax + x - y, sy + ay + (x + y) / 2 - z];
  const add = (at, from, up = false) => out.push({at: at.map(p => p.map(v => v / 16)), uv: from.map(dot), up});
  // A wall also says how it slants in the sprite, and how high each corner is there.
  add.wall = (at, from) => { const [a, b] = from.map(dot); add(at, from), Object.assign(out.at(-1), {slope: (b[1] - a[1]) / (b[0] - a[0]), high: from.map(p => p[2])}); };
  for (const s of all) s.ball ? globe(add, far, ...s.ball) : prism(add, s, LOW[name] && !far && all, bare);
  return out;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Whether anything stands between this spot of a sprite and whoever looks at it, who is the same way off along x, y and z.
const covered = (all, p) => all.some(({points, z, h}) => {
  const lo = [points[0][0], points[0][1], z], hi = [points[2][0], points[2][1], z + h];
  return Math.min(...hi.map((v, k) => v - p[k])) > Math.max(.01, ...lo.map((v, k) => v - p[k])) + .01;
});
const BAY = 5, FLOOR = 7;  // how far apart the windows of the small houses are, along and up
// A wall of a small house, a window at a time. Those that the sprite has something in front of look like another that shows.
function bays(add, all, p, q, from, z, top) {
  const n = +(from.p[0] === from.q[0]), start = from.p[n], way = Math.sign(from.q[n] - start), lo = Math.min(start, from.q[n]), hi = Math.max(start, from.q[n]), cuts = (a, b, by) => [a, ...Array.from({length: 20}, (_, k) => k * by).filter(v => v > a && v < b), b];
  const spot = (v, up) => { const s = [...from.p, up]; s[n] = v; return s; }, clear = (a, b, c, d) => a >= lo && b <= hi && c >= z && d <= top && [a + .5, (a + b) / 2, b - .5].every(v => [c + .5, (c + d) / 2, d - .5].every(up => !covered(all, spot(v, up))));
  const xs = cuts(lo, hi, BAY), zs = cuts(z, top, FLOOR);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const [a, b, c, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
    let [u, v] = [0, 0], best = clear(a, b, c, d) ? 0 : 99;
    if (best) for (let k = -8; k <= 8; k++) for (let m = -3; m <= 3; m++) { const far = Math.abs(k) + Math.abs(m) * 3; if (far < best && clear(a + k * BAY, b + k * BAY, c + m * FLOOR, d + m * FLOOR)) best = far, [u, v] = [k * BAY, m * FLOOR]; }
    const four = way > 0 ? [[a, c], [b, c], [b, d], [a, d]] : [[b, c], [a, c], [a, d], [b, d]], e = .02, [mx, mz] = [(a + b) / 2, (c + d) / 2];
    add.wall(four.map(([s, up]) => [...mix(p, q, (s - start) / (from.q[n] - start)), up]), four.map(([s, up]) => spot(s + (mx - s) * e + u, up + (mz - up) * e + v)));
  }
}
function prism(add, {points, z, h, front, like: twin}, low, bare) {
  const mid = [0, 1].map(k => points.reduce((s, p) => s + p[k], 0) / points.length), top = z + h;
  const sides = points.map((p, k) => {
    const q = points[(k + 1) % points.length], long = Math.hypot(q[0] - p[0], q[1] - p[1]), [u, v] = [(p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1]], [nx, ny] = [(q[1] - p[1]) / long, (p[0] - q[0]) / long];
    return {p, q, long, seen: (nx + ny) * Math.sign(nx * u + ny * v) / Math.SQRT2 > .5};
  });
  const seen = sides.filter(s => s.seen), wall = (p, q, from) => {
    if (low && z === 0 && h > 8) return bays(add, low, p, q, from, z, top);
    if (twin) { const [x, y] = twin[+(from.p[1] === from.q[1])]; from = {...from, p: [from.p[0] + x, from.p[1] + y], q: [from.q[0] + x, from.q[1] + y]}; }
    const slim = Math.min(.45, .8 / from.long), a = mix(from.p, from.q, slim), b = mix(from.p, from.q, 1 - slim), lo = z + Math.min(.7, h * .3), hi = top - (twin ? 1.2 : Math.min(.6, h * .3));  // a bit within its edges, as those are the outline
    add.wall([[...p, z], [...q, z], [...q, top], [...p, top]], [[...a, lo], [...b, lo], [...b, hi], [...a, hi]]);
  };
  sides.forEach((s, k) => {
    if (s.seen) return wall(s.p, s.q, s);
    if (front) return;
    const like = seen.filter(o => Math.abs(o.long - s.long) < s.long * .12);
    if (like.length) return wall(s.p, s.q, like[k % like.length]);
    const mean = seen.reduce((sum, o) => sum + o.long, 0) / seen.length, parts = Math.max(1, Math.round(s.long / mean));  // nothing like it shows: it's made up of what does
    for (let n = 0; n < parts; n++) wall(mix(s.p, s.q, n / parts), mix(s.p, s.q, (n + 1) / parts), seen[n % seen.length]);
  });
  if (front || bare) return;
  const tight = p => [...mix(p, mid, .04), top];
  for (let k = 1; k < points.length - 1; k += 2) {
    const four = [points[0], points[k], points[k + 1], points[Math.min(k + 2, points.length - 1)]];
    add(four.map(p => [...p, top]), four.map(tight), true);
  }
}
function globe(add, far, x, y, z, r, up) {
  const [LAT, LONG] = far ? [3, 6] : [5, 10], spot = (i, j) => { const a = i / LAT * (Math.PI / 2 + .55) - .55, t = j / LONG * 2 * Math.PI; return [Math.cos(a) * Math.cos(t), Math.cos(a) * Math.sin(t), Math.sin(a)]; };
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LONG; j++) {
    const four = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)], way = four.reduce((s, p) => s + p[0] + p[1], 0) < 0 ? -1 : 1;
    const place = ([a, b, c], s, k) => [x + a * r * s * k, y + b * r * s * k, z + c * up * k];
    add(four.map(p => place(p, 1, 1)), four.map(p => place(p, way, .82)), i > 1);
  }
}

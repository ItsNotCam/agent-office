// The buildings in 3D. Their sprites are drawn by pixel/city.py from simple solids: these are the same ones, in sixteenths of a tile, and each
// wears its own sprite. The two sides the sprite shows go on as they are, and those at the back get them once more, turned half round.
import {WHERE} from './atlas.js';
import {central, looks} from './biomes.js';
import {square} from './solids.js';

// Whether a sprite stands on the ground itself, so that its walls may go on down into it: a small house, and the ground floor of a building or a data center.
export function grounded(name) {
  const center = central(name);
  return !!looks.low[name] || (center ? name === center || name === `${center}-hot` : name.endsWith('-base') && !!looks.styles[name.slice(0, -5)]);
}

// The solids a sprite is made of, or null when it isn't a building. The biomes say what each is made of, see biomes/meadow/looks.js.
export function solids(name) {
  if (looks.low[name]) return looks.low[name].solids ?? null;
  const center = central(name);
  if (center) return looks.centers[center]?.solids?.(name.slice(center.length)) ?? null;
  const [, style, part, turn = 0] = name.match(/^([a-z]+)-(base|roof|on|on2|on3|off|red|calm)(?:-(\d))?$/) ?? [], is = looks.styles[style];
  if (!is) return null;
  const {inset = 0, ledge = 0, outline} = is, shape = outline ?? ((k, o) => square(3 + inset - o, 3 + inset - o, 42 - 2 * inset + 2 * o, 42 - 2 * inset + 2 * o));
  if (part === 'base') return is.base?.() ?? [{points: outline ? shape(0, 1.5) : square(2, 2, 44, 44), z: 0, h: 14}];
  if (part === 'roof') return [{points: shape(+turn, 1), z: 0, h: 2}, ...is.roof?.(+turn) ?? []];
  return is.floor?.(+turn) ?? [{points: shape(+turn, 0), z: 0, h: 11}, ...ledge ? [{points: shape(+turn, ledge), z: 0, h: 2}] : []];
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
  for (const s of all) s.ball ? globe(add, far, ...s.ball) : prism(add, s, looks.low[name] && !far && all, bare);
  return out;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Whether anything stands between this spot of a sprite and whoever looks at it, who is the same way off along x, y and z.
const covered = (all, p) => all.some(solid => {
  const {z, h} = solid, [from, to] = solid.reach ??= [Math.min, Math.max].map(f => [0, 1].map(k => f(...solid.points.map(q => q[k])))), lo = [...from, z], hi = [...to, z + h];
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
    if (low && z === 0 && h > 8 && (from.p[0] === from.q[0] || from.p[1] === from.q[1])) return bays(add, low, p, q, from, z, top);
    if (twin) { const [x, y] = twin[+(from.p[1] === from.q[1])]; from = {...from, p: [from.p[0] + x, from.p[1] + y], q: [from.q[0] + x, from.q[1] + y]}; }
    const slim = Math.min(.45, .8 / from.long), a = mix(from.p, from.q, slim), b = mix(from.p, from.q, 1 - slim), lo = z + Math.min(.7, h * .3), hi = top - (twin ? 1.2 : Math.min(.6, h * .3));  // a bit within its edges, as those are the outline
    add.wall([[...p, z], [...q, z], [...q, top], [...p, top]], [[...a, lo], [...b, lo], [...b, hi], [...a, hi]]);
  };
  sides.forEach((s, k) => {
    if (s.seen) return wall(s.p, s.q, s);
    if (front || !seen.length) return;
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
function globe(add, far, x, y, z, r, up, dip) {
  const [LAT, LONG] = far ? [3, 6] : [5, 10], spot = (i, j) => { const a = i / LAT * (Math.PI / 2 + dip) - dip, t = j / LONG * 2 * Math.PI; return [Math.cos(a) * Math.cos(t), Math.cos(a) * Math.sin(t), Math.sin(a)]; };
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LONG; j++) {
    const four = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)], way = four.reduce((s, p) => s + p[0] + p[1], 0) < 0 ? -1 : 1;
    const place = ([a, b, c], s, k) => [x + a * r * s * k, y + b * r * s * k, z + c * up * k];
    add(four.map(p => place(p, 1, 1)), four.map(p => place(p, way, .82)), i > 1);
  }
}

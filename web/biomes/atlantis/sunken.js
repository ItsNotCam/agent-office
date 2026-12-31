// What stands on the sea floor, for the view from a train: the tunnels and domes of the cities, and what was there long before them.
import {dice} from '../../dice.js';
import {ICE} from './glass.js';
import {network, relics} from './land.js';
import {towersOf} from './map.js';
import {INK} from './railway.js';
import {walks} from './walks.js';

const TAU = 2 * Math.PI, DULL = [[27, 52, 56], [36, 69, 74], [47, 90, 94], [60, 104, 106]], STONE = [[70, 98, 100], [92, 122, 120], [116, 146, 138]];

// A tunnel to walk through, half a pipe of pale glass on the ground from a to b, with a dark hoop round it every tile and a half.
function walk({mesh, KIND, high}, a, b, r, lively, free) {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (far < .2) return;
  const u = [(b[0] - a[0]) / far, (b[1] - a[1]) / far], z = high((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) / 16, inks = lively ? ICE.slice(1) : DULL, many = Math.max(1, Math.round(far / 1.5));
  const spot = (d, k, size = r) => { const t = k / 5 * Math.PI, v = Math.cos(t) * size; return [a[0] + u[0] * d - u[1] * v, a[1] + u[1] * d + u[0] * v, z + .08 + Math.sin(t) * size * 1.05]; };
  for (let n = 0; n < many; n++) for (let k = 0; k < 5; k++) {
    const d = far * n / many, e = far * (n + 1) / many, half = (d + e) / 2;
    if (!free(a[0] + u[0] * half, a[1] + u[1] * half, .5)) continue;
    const ink = inks[[1, 2, 3, 2, 1][k]], put = (d, e, size, ink, glow) => mesh.quad(KIND.PLAIN, [spot(d, k, size), spot(e, k, size), spot(e, k + 1, size), spot(d, k + 1, size)], {data: [...ink.map(v => v / 255), glow], up: +(k === 2)});
    put(d, e, r, ink, lively ? .8 : 0), put(d, d + .1, r * 1.08, ICE[0], 0);
  }
}
function bulb({mesh, KIND, high}, x, y, r, lively) {
  const z = high(x, y) / 16, N = 12, spot = (n, k) => { const a = n / N * TAU, t = k / 4 * Math.PI / 2; return [x + Math.cos(a) * Math.cos(t) * r, y + Math.sin(a) * Math.cos(t) * r, z + .06 + Math.sin(t) * r]; }, inks = lively ? ICE.slice(1) : DULL;
  for (let n = 0; n < N; n++) for (let k = 0; k < 4; k++) mesh.quad(KIND.PLAIN, [spot(n, k), spot(n + 1, k), spot(n + 1, k + 1), spot(n, k + 1)], {data: [...(n % 3 || k > 2 ? inks[Math.min(3, Math.max(0, k - (n > 1 && n < 8 ? 1 : 0) + 1))] : ICE[0]).map(v => v / 255), lively && n % 3 ? .8 : 0], up: +(k > 2)});
}

// A round post with eight sides, by sixteenths of a tile.
const post = (face, u, v, r, lo, hi, ink, end = r) => { for (let k = 0; k < 8; k++) { const [a, b] = [k / 8 * TAU, (k + 1) / 8 * TAU], at = (a, r, h) => [u + Math.cos(a) * r, v + Math.sin(a) * r, h]; face([at(a, r, lo), at(b, r, lo), at(b, end, hi), at(a, end, hi)], ink, 1, .8 + .25 * Math.sin(a + 1)); } };
const RUINS = {
  'atl-temple'({face, box}, luck) {  // steps, two rows of columns, of which some fell, and what's left of the gable
    for (const [w, d, h] of [[28, 19, 2], [25, 16, 4], [22, 13, 6]]) box([-w, w], [-d, d], [h - 3, h], STONE[0], 1);
    for (let n = 0; n < 5; n++) for (const s of [-1, 1]) { const tall = luck(n * 2 + s) < .3 ? 8 + luck(n + 30) * 10 : 30, u = n * 9 - 18, v = s * 9; box([u - 2.6, u + 2.6], [v - 2.6, v + 2.6], [6, 7.4], STONE[1], 1), post(face, u, v, 1.9, 7.4, tall, STONE[2], 1.6), tall === 30 && box([u - 2.6, u + 2.6], [v - 2.6, v + 2.6], [30, 31.6], STONE[1], 1); }
    box([-22, 6], [-11, 11], [31.6, 35], STONE[1], 1);
    face([[-22, -11, 35], [-22, 11, 35], [-22, 0, 43], [-22, 0, 43]], STONE[1], 1), face([[-22, -11, 35], [-4, -11, 35], [-4, 0, 43], [-22, 0, 43]], STONE[0], 1), face([[-22, 11, 35], [-4, 11, 35], [-4, 0, 43], [-22, 0, 43]], STONE[2], 1);
  },
  'atl-colossus'({face, box}) {  // a king of old up to his knees in silt, one arm raised
    box([-9, 9], [-9, 9], [-2, 4], STONE[0], 1);
    for (const s of [-1, 1]) post(face, 0, s * 4, 3.4, 4, 26, STONE[1], 4.2);
    box([-5.4, 5.4], [-8, 8], [25, 33], STONE[0], 1), post(face, 0, 0, 7, 33, 52, STONE[2], 9.4), box([-4.4, 4.4], [-11, 11], [50, 55], STONE[1], 1), post(face, 0, 0, 2.6, 55, 58, STONE[1]), post(face, 0, 0, 4.2, 58, 68, STONE[2], 4.8), post(face, 0, 0, 5.4, 67, 70, STONE[1], 6.2);
    post(face, 1, -11, 2.4, 34, 54, STONE[1], 3), post(face, 0, 12, 2.8, 52, 74, STONE[1], 2.2), post(face, 0, 12.4, .8, 40, 96, STONE[0]), box([-.8, .8], [6, 18.6], [88, 90], STONE[0], 1);
    for (const v of [6.4, 18.2]) box([-.8, .8], [v - .8, v + .8], [88, 98], STONE[0], 1);
  },
  'atl-ribs'({face}) {  // the bones of a whale
    const bone = [150, 172, 158], bow = (u, s, r, k) => { const a = k / 5 * 2; return [u + k * .6, s * Math.sin(a) * r, 2 + r * (1.05 - Math.cos(a)) * .92]; };
    for (let n = 0; n < 8; n++) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const u = n * 6 - 22, r = 12 - Math.abs(n - 3) * 1.6, [a, b] = [bow(u, s, r, k), bow(u, s, r, k + 1)], w = 1 - k * .12; face([[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]]], bone, 1, .8 + .1 * k), face([[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1] - s * .8, b[2] + w], [b[0], b[1] - s * .8, b[2] - w]], bone, 1, .7 + .08 * k); }
    post(face, 32, 0, 5, -1, 5, bone, 3);
  },
  'atl-wreck'({face, box}, luck) {  // an iron ship that lies on the floor, her back broken
    const hull = [58, 76, 80], rust = [104, 74, 62], half = u => 9.5 * Math.sqrt(Math.max(0, 1 - (u / 46) ** 4)), N = 10;
    for (let n = 0; n < N; n++) for (const s of [-1, 1]) {
      const u = -44 + n * 8.8, U = u + 8.8, drop = u => u > 10 ? -(u - 10) * .16 : 0;
      if (n === 6) continue;  // where she broke
      face([[u, s * half(u) * .5, -3 + drop(u)], [U, s * half(U) * .5, -3 + drop(U)], [U, s * half(U), 13 + drop(U)], [u, s * half(u), 13 + drop(u)]], luck(n + s) < .4 ? rust : hull, 5, s > 0 ? 1 : .8), s > 0 && face([[u, half(u), 12 + drop(u)], [U, half(U), 12 + drop(U)], [U, -half(U), 12 + drop(U)], [u, -half(u), 12 + drop(u)]], [78, 88, 84], 7, 1, {up: 1});
    }
    box([-26, -8], [-5, 5], [12, 21], hull, 5), box([-23, -12], [-4, 4], [21, 26], rust, 5), post(face, -2, 0, 3, 12, 30, rust, 3.2), post(face, 24, 0, .9, 8, 44, hull, .5), post(face, -34, 0, .9, 12, 40, hull, .5);
  },
};
// A walkway between two towers, `z` tiles up: an eight sided tube of lit glass with a brass rib every so often.
function bridge({mesh, KIND}, [x0, y0], [x1, y1], z) {
  const long = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / long, v = (y1 - y0) / long, many = Math.max(1, Math.round(long / .55));
  const at = (d, k, r) => { const a = (k + .5) / 8 * 2 * Math.PI, side = Math.cos(a) * r; return [x0 + u * d - v * side, y0 + v * d + u * side, z + Math.sin(a) * r]; };
  for (let n = 0; n < many; n++) for (const [from, to, r, rib] of [[n, n + .22, .29, true], [n + .22, n + 1, .25, false]]) for (let k = 0; k < 8; k++) {
    const [d, e] = [from, to].map(f => f * long / many), high = Math.sin((k + 1) / 8 * 2 * Math.PI), glass = !rib && Math.abs(high) < .8;
    mesh.quad(KIND.BANK, [at(d, k, r), at(e, k, r), at(e, k + 1, r), at(d, k + 1, r)], {uv: [[0, 0], [1, 0], [1, 1], [0, 1]], up: 0, data: [glass ? INK.LAMP : INK.BRASS, .8 + .25 * high, glass ? .75 : 0, 1]});
  }
}

export function stand(tools, map) {
  const {mesh, small, plant, builder, high, at, inside, across} = tools, {land, rail} = map;
  // None of them goes on into a station or the railway's tube.
  const free = (x, y, r) => rail.stops.every(s => { const u = x - s.x + s.dir[0] * .5, v = y - s.y + s.dir[1] * .5; return Math.abs(u * s.along[0] + v * s.along[1]) > 2.2 + r || Math.abs(u * s.dir[0] + v * s.dir[1]) > 1.4 + r; }) && rail.line.every(([a, b], n) => n % 4 || Math.hypot(a - x, b - y) > 1 + r);
  for (const {x, y, lively, lines, knots, many} of network(land)) {
    for (const l of lines) walk(tools, l[0], l[1], l.thin ? .27 : .36, lively, free);
    const seen = new Set();
    for (const [u, v] of knots) { const key = `${u.toFixed(1)} ${v.toFixed(1)}`; if (!seen.has(key) && free(u, v, .5)) seen.add(key), bulb(tools, u, v, .5, lively); }
    if (many > 1) bulb(tools, x, y, 1.35, lively);
  }
  for (const c of map.all) {
    const z = high(c.x, c.y) + 1;  // the foot of its towers, in pixels
    for (const w of walks(towersOf(c), c.hut ? [{x: c.x + c.hut[0], y: c.y + c.hut[1]}] : [])) bridge(tools, w.from, w.to, (z + 14 + 11 * w.k + 7) / 16);
  }
  for (const [x, y, name, z] of relics.get(land) ?? []) RUINS[name]?.(builder(mesh, x, y, z / 16, dice(`${x} ${y} turn`) * TAU), n => dice(`${x} ${y} ${n}`));
  // Stones along the line, and shoals a little way off on either side, none of them in the tube.
  const off = (x, y) => rail.line.reduce((m, [a, b], n) => n % 4 ? m : Math.min(m, Math.hypot(a - x, b - y)), 99);
  for (let d = 0, n = 0; d < rail.long; d += 2.2, n++) {
    const [x, y] = across(at(d), (dice(`stone ${n}`) < .5 ? 1 : -1) * (2 + dice(`far ${n}`) * 3));
    if (off(x, y) > 1.8 && land.field(land.clear, ...land.at(x, y)) > .35) plant(small, .5 + dice(`size ${n}`), {what: 2, reach: [.6, .56]}, x, y, high(x, y) / 16);
  }
  // Jellyfish, which only show in their own weather: near the line on either side, and higher up over all of it.
  for (let d = 2, n = 0; d < rail.long; d += 1.5 + dice(`jelly ${n}`) * 1.5, n++) {
    const [x, y] = across(at(d), (n % 2 ? 1 : -1) * (2.6 + dice(`aside ${n}`) ** 2 * 15)), size = .3 + dice(`bell ${n}`) ** 2 * .75;
    if (off(x, y) > 1.3 + size * 1.5) plant(mesh, size, {what: 5, reach: [2.1, 5.2]}, x, y, Math.max(high(x, y) / 16, 0) + dice(`depth ${n}`) * 4.5 - size);
  }
  for (let d = 5, n = 0; d < rail.long; d += 9 + dice(`gap ${n}`) * 8, n++) {
    if (inside(d) > -2 || rail.stops.some(s => Math.abs(s.at - d) < 4)) continue;
    const p = at(d), [x, y] = across(p, (n % 2 ? 1 : -1) * (2.5 + dice(`side ${n}`) * 2.2));
    if (off(x, y) < 2.4) continue;  // the line comes by again
    plant(small, 1, {what: 3, reach: [1.5, 1.7]}, x, y, Math.max(high(x, y) / 16 + .4, p.z + dice(`up ${n}`) * 1.1 - .4));
  }
}

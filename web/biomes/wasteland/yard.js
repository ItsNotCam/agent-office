// The towns, settlements and shanty towns of the wasteland close by. Each chat is a tower of old tin on the grid of every city, and round them all goes a wall or a fence, with what the
// place is known for behind the towers: the dish that sank into a crater, a tower of junk, a water tank, a broken motorway or a plane.
import {dice} from '../../dice.js';
import {hills} from '../../ground.js';
import {PITCH} from '../../traffic.js';
import {bombs} from './bombs.js';
import {WIDE, afar, bridge, caravan, heart, ink, litter, paint, place, walker} from './dust.js';

const {PI, abs, atan2, ceil, cos, floor, hypot, max, min, round, sin} = Math, TAU = 2 * PI, GATE = PI / 3;
const spin = a => ((a % TAU) + TAU) % TAU, WAY = 6;  // where the lanes between the blocks run, counted from the start of one
const PATH = [0x867654, 0x958560].map(h => ink(h)), LOT = [0x51463a, 0x64573f].map(h => ink(h)), PIT = [0x4a3f34, 0x5a4d3b, 0x33271c, 0x867654].map(h => ink(h)), LAWN = [0x5a5636, 0x67613e, 0x867654, 0xa39c8b].map(h => ink(h)), POOL = [0x2f4a17, 0x55801f, 0x8bbb2f].map(h => ink(h));

// What each kind of place has. `wall` is the piece its ring is made of and `gate` what stands in the gap. `big` is what it's known for, as [sprite, tiles of room, how high in pixels], and `more`
// what else stands about, the first ones first. `folk` are those who walk there, besides ordinary people.
export const YARDS = {
  crater: {wall: true, deep: true, big: () => ['dish', 3.4, 150], more: ['camp', 'junk1', 'junk5', 'tyres', 'junk0', 'car0', 'junk4', 'junk3', 'rubble', 'junk1', 'junk11', 'bones', 'junk8'], folk: ['robot', 'folk1', 'dog', 'wanderer']},
  fair: {wall: true, big: () => ['mast', 2.6, 165], more: ['junk1', 'camp', 'junk0', 'junk8', 'junk6', 'junk1', 'bus', 'junk2', 'junk7', 'junk9', 'junk3'], folk: ['wanderer', 'folk3', 'dog', 'robot']},
  settlement: {wall: true, big: (key, n) => heart(key, n > 8) === 'mast' ? ['mast', 2.6, 165] : ['tank', 2, 124], more: ['junk9', 'junk3', 'junk2', 'junk5', 'junk0', 'camp', 'junk4', 'junk8', 'junk11', 'car1', 'junk2', 'junk7'], folk: ['folk3', 'dog', 'wanderer', 'robot']},
  shanty: {wall: false, big: key => bridge(key) ? ['deck2', 3.4, 112] : ['plane', 5.4, 120], more: ['camp', 'junk2', 'tyres', 'junk7', 'car0', 'junk11', 'junk5', 'bones', 'junk6', 'stump', 'junk3', 'rubble', 'board'], folk: ['dog', 'folk2', 'rat', 'wanderer']},
};
const ROOM = {junk7: 1.7, junk9: 1.8, junk11: 1.8, junk5: 1.8, bus: 1.9, tyres: 1.5};

// ---------- the plan ----------

let last = null;
function layout(plan, kind, key) {
  const {used, from} = plan, id = [kind, key, plan.n, from, ...[...used].sort()].join(' ');
  if (last?.id === id) return last;
  const own = YARDS[kind], homes = [...used].map(p => p.split(',').map(v => +v * PITCH + 2.5)), mean = k => (min(...homes.map(h => h[k])) + max(...homes.map(h => h[k]))) / 2;
  const x = mean(0) - 1.6, y = mean(1) - 1.6, near = (a, b, more) => homes.some(([u, v]) => max(abs(u - a), abs(v - b)) < 2.3 + more);
  let r = max(...homes.map(([u, v]) => hypot(u - x, v - y))) + 3.6, big = null;
  const [sprite, room, high] = own.big(key, homes.length);
  // The place for what it's known for: behind all towers that it would hide, and as near them as can be. If there's none, the ring gets wider.
  const hides = (a, b) => homes.some(([u, v]) => { const across = (u - v - a + b) * 16, up = (a + b - u - v) * 8; return abs(across) < 48 + room * 16 && up > -8 && up < high + 44; });
  for (; !big; r += 1.4) for (let q = 0; q < 500; q++) {
    const a = q * 2.4, d = Math.sqrt(q / 500) * (r - room - .8), u = x + cos(a) * d, v = y + sin(a) * d;
    if (near(u, v, room - .6) || hides(u, v)) continue;
    const cost = hypot(u - x + 2, v - y + 2);
    if (!big || cost < big.cost) big = {name: sprite, x: u, y: v, room, cost};
  }
  const taken = [big], spots = [];  // and then the small things, in what room is left off the lanes
  for (let q = 0, k = 0; q < 900 && k < 6 + homes.length * 1.5; q++) {
    const name = own.more[k % own.more.length], size = ROOM[name] ?? 1.4, a = dice(`${key} spot ${q}`) * TAU, d = Math.sqrt(dice(`${key} far ${q}`)) * (r - size - 1.3), u = x + cos(a) * d, v = y + sin(a) * d, lane = w => abs((w % PITCH + PITCH) % PITCH - WAY) < size + .4;
    if (near(u, v, size - .3) || lane(u) || lane(v) || taken.some(t => hypot(t.x - u, t.y - v) < t.room + size)) continue;
    const one = {name, x: u, y: v, room: size};
    taken.push(one), spots.push(one), k++;
  }
  // The lanes that people take: those that go between the towers, as far as the ring.
  const lanes = [];
  for (const w of [0, 1]) for (let k = floor((w ? y - r : x - r) / PITCH) - 1; k * PITCH < (w ? y : x) + r; k++) {
    const at = k * PITCH + WAY, off = at - (w ? y : x), half = Math.sqrt(max(0, (r - 2) ** 2 - off * off));
    if (half < 4) continue;
    const mid = w ? x : y;
    if (homes.some(h => abs(h[w] - at) < 4)) lanes.push(w ? [[mid - half, at], [mid + half, at]] : [[at, mid - half], [at, mid + half]]);
  }
  return last = {id, kind, key, x, y, r, own, homes, big, spots, lanes, road: y + r + 3.6, ground: null};
}

// ---------- the floor ----------

function floorOf(all) {
  const {x: X, y: Y, r: R, kind, homes, lanes, own} = all, gate = [X + cos(GATE) * (R - 2), Y + sin(GATE) * (R - 2)];
  const rough = hills(`${kind} rough`, 3.4);
  return (x, y, d, b) => {
    if (d > R - 1 && !own.wall) { if ((d - R + 1) + b * .8 > 1) return null; }
    const lot = homes.some(([u, v]) => max(abs(u - x), abs(v - y)) < 2.05);
    if (lot) return LOT[(floor(x * 1.5) + floor(y * 1.5)) & 1];
    const wob = Math.sin(x * 1.7) * .07 + Math.sin(y * 2.1) * .07;
    // The lanes are trodden near the towers and what the place is known for, and lost in the dust further off.
    const trodden = homes.some(([u, v]) => hypot(u - x, v - y) + wob * 9 + b < 6.4) || hypot(all.big.x - x, all.big.y - y) + b < all.big.room + 2.4;
    if (trodden && lanes.some(([[a, e], [u, v]]) => a === u ? abs(x - a) + wob < .62 && y > e && y < v : abs(y - e) + wob < .62 && x > a && x < u) || abs(d - R + 2) + wob < .55 && own.wall) return PATH[b > .6 ? 1 : 0];
    if (abs(x - gate[0]) + wob < .8 && y > gate[1] - 5) return PATH[0];
    if (own.deep) {
      const wet = hypot(x - all.big.x - .6, y - all.big.y - .6) + wob * 3;  // the sludge that the dish stands in
      if (wet < 3.4) return wet > 3 ? PIT[2] : POOL[wet + b * .5 > 2.4 ? 0 : (floor(x * 2 + y) + floor(y * 3)) % 7 ? 1 : 2];
      // Ledges of old earth, one step down to the next, crooked and broken off in places, with light on those that face it.
      const rag = (rough(x, y) - .5) * 5, q = (R - 1 - d + rag) / 5.2, f = q - floor(q), away = atan2(y - Y, x - X);
      return q < 0 || f > .09 + (rough(y, x) - .42) * .1 ? f > .5 && b > 1.7 - f ? PIT[0] : null : cos(away - PI / 4) < 0 ? PIT[2] : PIT[3];
    }
    if (kind !== 'fair' || d > R - 1) return null;
    // The field, of which most of the grass is dead, with a square of sand between four plates, and a line from the home plate along both sides.
    const u = x - X + R * .62, v = Y + R * .62 - y, base = [0, R * .7].some(p => [0, R * .7].some(q => hypot(u - p, v - q) < 1.3));
    if (u > -.1 && v > -.1 && min(u, v) < .16 && rough(x * 2, y * 2) > .44) return LAWN[3];
    if (base || u > 0 && v > 0 && max(u, v) < R * .7 && min(u, v, R * .7 - u, R * .7 - v) < .7 + rough(x, y) * .5) return LAWN[2];
    return rough(x * .5, y * .5) * .7 + rough(x * 2, y * 2) * .3 + b * .1 > .55 ? LAWN[rough(y, x) + b * .16 > .6 ? 1 : 0] : null;
  };
}

// ---------- all of it ----------

const FOLK = ['folk0', 'folk1', 'folk3', 'folk2'];
export const ground = kind => (s, plan) => {
  const key = plan.own?.group.slice(5) ?? kind, all = layout(plan, kind, key), {x: X, y: Y, r: R, own, big, spots, lanes, road} = all;
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, wide = R * WIDE + 26, more = (...sides) => sides.map(k => max(0, ceil(k)));
  plan.widen(...more(wide - u, wide * .5 + 60 - v, u + wide - s.w, v + wide * .5 + 34 - s.h));
  paint(s, plan, {...all, own: floorOf(all)});
  litter(s, plan, all);
  if (own.wall) {
    const n = round(TAU * R * 16 / 21);
    for (let k = 0; k < n; k++) {
      const a = spin(GATE + k / n * TAU), off = min(k, n - k) / n * TAU * R, q = floor(spin(a - PI / 4) / PI * 16 + .5) % 16;
      if (off > 1.75) place(s, `ws-wall${+(cos(a - PI / 4) > .1)}-${q}`, X + cos(a) * R, Y + sin(a) * R);
    }
    place(s, 'ws-way', X + cos(GATE) * R, Y + sin(GATE) * R, {order: X + Y + (cos(GATE) + sin(GATE)) * R + .3});
  }
  if (kind === 'fair') for (const a of [-2.9, -2.1, -1.1, 2.2]) place(s, 'ws-m-junk10', X + cos(a) * (R + 1.6), Y + sin(a) * (R + 1.6));  // its old lamps
  for (const p of [big, ...spots]) place(s, `ws-m-${p.name}`, p.x, p.y);
  for (const p of [big, ...spots]) if (/camp|junk[015]$|mast/.test(p.name)) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: p.x, y: p.y, r: 60});
  const many = lanes.length ? min(24, 4 + all.homes.length * 2) : 0;
  const walkers = Array.from({length: many}, (_, k) => {
    const [[a, b], [c, d]] = lanes[floor(dice(`${key} lane ${k}`) * lanes.length)], side = (dice(`${key} side ${k}`) - .5) * .7, p = dice(`${key} a ${k}`) * .4, q = 1 - dice(`${key} b ${k}`) * .4, at = f => a === c ? [a + side, b + (d - b) * f] : [a + (c - a) * f, b + side];
    return walker(k < own.folk.length ? own.folk[k] : FOLK[k % 4], [at(p), at(q)], `${key} ${k}`);
  });
  const E = R + 5.4, beast = walker('scorpion', [[X - E, Y + E * .3], [X - E, Y - E * .7], [X - E * .5, Y - E * .7]], `${key} beast`, {fade: .85}), convoy = caravan(all, plan.hung), falling = bombs(s, afar(all));
  return {
    step() {},
    moving(now) {
      return [...walkers.map(w => w(s.clock)), beast(s.clock), ...convoy(s.clock), ...falling(now)];
    },
  };
};
// Two towers of one chat hang together by a bridge of planks.
export function gangway(s, {plot, stand, roof}, {group, a, b}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [k, l] = i === a[0] && j === a[1] ? b : a, [x, y] = plot(i, j), way = i === k ? 'y' : 'x', z = min(roof(i, j), roof(k, l)) - 9;
  Object.assign(stand(`ws-gang-${way}`, x + (way === 'x' ? 5 : 1.5), y + (way === 'x' ? 1.5 : 5), z), {group, order: x + y + 6.4});
}

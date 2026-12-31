// The towns, settlements and shanty towns of the wasteland close by. Each chat is a tower of old tin on the grid of every city, and round them all goes a wall or a fence, with what the
// place is known for behind the towers: a bomb that never went off, the boiler of an old ball field, a red filling station, a broken motorway or a plane.
import {dice} from '../../dice.js';
import {PITCH} from '../../traffic.js';
import {bombs} from './bombs.js';
import {WIDE, afar, caravan, ink, litter, paint, place, red, walker} from './dust.js';

const {PI, abs, atan2, ceil, cos, floor, hypot, max, min, round, sin} = Math, TAU = 2 * PI, GATE = PI / 3;
const spin = a => ((a % TAU) + TAU) % TAU, WAY = 6;  // where the lanes between the blocks run, counted from the start of one
const PATH = [0x928260, 0x9b8b66].map(h => ink(h)), LOT = [0x5d5440, 0x6f654c].map(h => ink(h)), PIT = [0x5f5341, 0x6d5f49, 0x44382c, 0x8a7a5e].map(h => ink(h)), LAWN = [0x546638, 0x5f7340, 0xa3936c, 0xdfcb9e].map(h => ink(h));

// What each kind of place has. `wall` is the piece its ring is made of and `gate` what stands in the gap. `big` is what it's known for, as [sprite, tiles of room, how high in pixels], and `more`
// what else stands about, the first ones first. `folk` are those who walk there, besides ordinary people.
export const YARDS = {
  crater: {wall: 'scrap', gate: 'ws-gate', deep: true, big: () => ['ws-relic', 4, 90], more: ['ws-believer', 'ws-stall0', 'ws-drum', 'ws-stall1', 'ws-believer', 'ws-tank', 'ws-barrel1', 'ws-believer', 'ws-lovers', 'ws-drum', 'ws-stall2', 'ws-barrel0', 'ws-washing', 'ws-dead1'], folk: ['knight', 'dog', 'wanderer', 'armour']},
  fair: {wall: 'park', gate: 'ws-parkgate', big: () => ['ws-boiler', 3, 80], more: ['ws-stall2', 'ws-stall0', 'ws-stall1', 'ws-drum', 'ws-deckchair', 'ws-stall1', 'ws-gnomes', 'ws-stall0', 'ws-lovers', 'ws-stall2', 'ws-drive'], folk: ['armour', 'butler', 'windup', 'dog']},
  settlement: {wall: 'fence', gate: null, big: key => red(key) ? ['ws-redstation', 4.4, 130] : ['ws-pump', 2, 84], more: ['ws-crops', 'ws-tower', 'ws-crops', 'ws-tank', 'ws-stargazer', 'ws-crops', 'ws-autumn0', 'ws-plant', 'ws-crops', 'ws-washing', 'ws-autumn1', 'ws-crops'], folk: ['urn', 'dog', 'knight']},
  shanty: {wall: null, gate: null, big: key => dice(`${key} bridge`) < .55 ? ['ws-motorway', 5.4, 150] : ['ws-airliner', 5.4, 110], more: ['ws-drum', 'ws-washing', 'ws-barrel0', 'ws-drum', 'ws-wreck1', 'ws-gnomes', 'ws-washing', 'ws-dead2', 'ws-barrel1', 'ws-wreck0', 'ws-drum', 'ws-deckchair', 'ws-dead0'], folk: ['dog', 'windup', 'wanderer']},
};
const ROOM = {'ws-crops': 2.1, 'ws-tank': 1.5, 'ws-tower': 1.3, 'ws-washing': 1.5}, TURNS = {'ws-pump': 4, 'ws-drum': 3}, SPEED = {'ws-pump': 7, 'ws-drum': 7};

// ---------- the plan ----------

let last = null;
function layout(plan, kind, key) {
  const {used, from} = plan, id = [kind, key, plan.n, from, ...[...used].sort()].join(' ');
  if (last?.id === id) return last;
  const own = YARDS[kind], homes = [...used].map(p => p.split(',').map(v => +v * PITCH + 2.5)), mean = k => (min(...homes.map(h => h[k])) + max(...homes.map(h => h[k]))) / 2;
  const x = mean(0) - 1.6, y = mean(1) - 1.6, near = (a, b, more) => homes.some(([u, v]) => max(abs(u - a), abs(v - b)) < 2.3 + more);
  let r = max(...homes.map(([u, v]) => hypot(u - x, v - y))) + 3.6, big = null;
  const [sprite, room, high] = own.big(key);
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
    const name = own.more[k % own.more.length], size = ROOM[name] ?? 1, a = dice(`${key} spot ${q}`) * TAU, d = Math.sqrt(dice(`${key} far ${q}`)) * (r - size - 1.3), u = x + cos(a) * d, v = y + sin(a) * d, lane = w => abs((w % PITCH + PITCH) % PITCH - WAY) < size + .4;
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
  return (x, y, d, b) => {
    if (d > R - 1 && !own.wall) { if ((d - R + 1) + b * .8 > 1) return null; }
    const lot = homes.some(([u, v]) => max(abs(u - x), abs(v - y)) < 2.05);
    if (lot) return LOT[(floor(x * 1.5) + floor(y * 1.5)) & 1];
    const wob = Math.sin(x * 1.7) * .07 + Math.sin(y * 2.1) * .07;
    // The lanes are trodden near the towers and what the place is known for, and lost in the dust further off.
    const trodden = homes.some(([u, v]) => hypot(u - x, v - y) + wob * 9 + b < 6.4) || hypot(all.big.x - x, all.big.y - y) + b < all.big.room + 2.4;
    if (trodden && lanes.some(([[a, e], [u, v]]) => a === u ? abs(x - a) + wob < .62 && y > e && y < v : abs(y - e) + wob < .62 && x > a && x < u) || abs(d - R + 2) + wob < .55 && own.wall) return PATH[b > .6 ? 1 : 0];
    if (abs(x - gate[0]) + wob < .8 && y > gate[1] - 5) return PATH[0];
    if (own.deep) {  // rings of old earth, one step to the next, with light on the edges that face it
      const q = (R - 1 - d) / 4.2, f = q - floor(q), away = atan2(y - Y, x - X);
      return q < 0 ? PIT[1] : f < .07 ? cos(away - PI / 4) < 0 ? PIT[2] : PIT[3] : floor(q) % 2 ? PIT[0] : PIT[1];
    }
    if (kind !== 'fair' || d > R - 1) return null;
    // The field, in stripes, with a square of sand between four plates, and a line from the home plate along both sides.
    const u = x - X + R * .62, v = Y + R * .62 - y, base = [0, R * .7].some(p => [0, R * .7].some(q => hypot(u - p, v - q) < 1.3));
    if (u > -.1 && v > -.1 && min(u, v) < .12) return LAWN[3];
    return base || u > 0 && v > 0 && max(u, v) < R * .7 && min(u, v, R * .7 - u, R * .7 - v) < .9 ? LAWN[2] : LAWN[floor((u - v) / 2.6 + 40) & 1];
  };
}

// ---------- all of it ----------

const FOLK = ['folk0', 'folk1', 'folk2'];
export const ground = kind => (s, plan) => {
  const key = plan.own?.group.slice(5) ?? kind, all = layout(plan, kind, key), {x: X, y: Y, r: R, own, big, spots, lanes, road} = all;
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, wide = R * WIDE + 26, more = (...sides) => sides.map(k => max(0, ceil(k)));
  plan.widen(...more(wide - u, wide * .5 + 60 - v, u + wide - s.w, v + wide * .5 + 34 - s.h));
  paint(s, plan, {...all, own: floorOf(all)});
  litter(s, plan, all);
  if (own.wall) {
    const n = round(TAU * R * 16 / (own.wall === 'fence' ? 16 : 22.6));
    for (let k = 0; k < n; k++) {
      const a = spin(GATE + k / n * TAU), off = min(k, n - k) / n * TAU * R, q = floor(spin(a - PI / 4) / PI * 16 + .5) % 16;
      if (off > 1.75) place(s, own.wall === 'fence' ? `ws-fence-${q}` : `ws-${own.wall}${+(cos(a - PI / 4) > .1)}-${q}`, X + cos(a) * R, Y + sin(a) * R);
    }
    if (own.gate) place(s, own.gate, X + cos(GATE) * R, Y + sin(GATE) * R, {order: X + Y + (cos(GATE) + sin(GATE)) * R + .3});
  }
  if (kind === 'fair') for (const a of [-2.9, -2.1, -1.1, 2.2]) place(s, `ws-flood-${cos(a) < -.6 ? 'r' : 'l'}`, X + cos(a) * (R + 1.6), Y + sin(a) * (R + 1.6));
  if (kind === 'crater') place(s, 'ws-pool', big.x, big.y, {order: big.x + big.y - 6});
  const alive = [big, ...spots].map((p, k) => { const t = place(s, TURNS[p.name] ? `${p.name}0` : p.name, p.x, p.y); return TURNS[p.name] && {t, name: p.name, from: k}; }).filter(Boolean);
  for (const p of [big, ...spots]) if (/drum|redstation|stall|relic|boiler/.test(p.name)) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: p.x, y: p.y, r: 60});
  const many = lanes.length ? min(24, 4 + all.homes.length * 2) : 0;
  const walkers = Array.from({length: many}, (_, k) => {
    const [[a, b], [c, d]] = lanes[floor(dice(`${key} lane ${k}`) * lanes.length)], side = (dice(`${key} side ${k}`) - .5) * .7, p = dice(`${key} a ${k}`) * .4, q = 1 - dice(`${key} b ${k}`) * .4, at = f => a === c ? [a + side, b + (d - b) * f] : [a + (c - a) * f, b + side];
    return walker(k < own.folk.length ? own.folk[k] : FOLK[k % 3], [at(p), at(q)], `${key} ${k}`);
  });
  const E = R + 5.4, beast = walker('moss', [[X - E, Y + E * .3], [X - E, Y - E * .7], [X - E * .5, Y - E * .7]], `${key} moss`, {fade: .85}), convoy = caravan(all, plan.hung), falling = bombs(s, afar(all));
  return {
    step() {},
    moving(now) {
      for (const {t, name, from} of alive) t.name = `${name}${floor(s.clock * SPEED[name] + from) % TURNS[name]}`;
      return [...walkers.map(w => w(s.clock)), beast(s.clock), ...convoy(s.clock), ...falling(now)];
    },
  };
};
// Two towers of one chat hang together by a bridge of planks.
export function gangway(s, {plot, stand, roof}, {group, a, b}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [k, l] = i === a[0] && j === a[1] ? b : a, [x, y] = plot(i, j), way = i === k ? 'y' : 'x', z = min(roof(i, j), roof(k, l)) - 9;
  Object.assign(stand(`ws-gang-${way}`, x + (way === 'x' ? 5 : 1.5), y + (way === 'x' ? 1.5 : 5), z), {group, order: x + y + 6.4});
}

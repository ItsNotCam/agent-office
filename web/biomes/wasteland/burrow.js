// A shelter close by: its mountain cut open. Behind the one great door is a lift, and off that a room for every chat, in rows over one another. How a room is lit says how its chat is, and
// so does the sign along the top of its wall, by its shape: a long white bar is at work, two amber blocks are waiting, a short green one is done, and a small dark one asleep.
import {dice} from '../../dice.js';
import {pen, sheetOf} from '../../ground.js';
import {bombs} from './bombs.js';
import {afar, caravan, ink, litter, paint, place, walker} from './dust.js';

const {abs, ceil, floor, hypot, max, min, round, sin} = Math;
const ACROSS = 112, UP = 86, LIFT = 30, FIRST = -1.5;  // a room and the wall to the next, a row and the rock to the one above, in pixels. And the row of blocks where the lowest rooms are
const column = ([a, b]) => a + (FIRST - b), row = ([, b]) => (FIRST - b) * 2, block = (c, r) => [c - r / 2, FIRST - r / 2];

// Rooms stand in columns and rows. A row is half a block further back and higher, which on the page is straight up.
export const plots = {
  near: (p, q) => abs(p[0] - q[0]) + abs(p[1] - q[1]) < .9,
  slots: rows => Array.from({length: rows}, (_, r) => Array.from({length: rows + 2}, (_, k) => block(k - (rows >> 1) - 2, r))).flat(),
  size(cells, tall) {
    const own = cells.filter(p => p[0] || p[1]), c = own.map(column), r = own.map(row);
    if (!own.length) return 0;
    const wide = max(...c) - min(...c) + 1, high = max(...r) + 1, gaps = wide * high - own.length;
    return max((wide * ACROSS + 190) / (tall ? .8 : 1.45), high * UP + wide * ACROSS / 2 + 120) + gaps * 3 + r.reduce((a, b) => a + b, 0);  // low rows fill up first
  },
  out: p => hypot(column(p) + 1.5, row(p) * .8),
  beside: ([a, b]) => { const up = [a - .5, b - .5], down = [a + .5, b + .5]; return [[a + 1, b], [a - 1, b], up, ...b < FIRST ? [down] : []]; },
  keeps: ([, b]) => b <= FIRST && Number.isInteger(b * 2 - FIRST * 2),
  frame: cells => [floor(min(...cells.flat())), ceil(max(...cells.flat()))],
};

const KINDS = ['desks', 'diner', 'garden', 'workshop', 'music', 'school'], WORST = ['red', 'on', 'calm', 'off'], rooms = new WeakMap();
const plain = look => /^on/.test(look) ? 'on' : look;
// One chat's room, and in it someone for every agent it has at work.
export function room(s, plan, b) {
  const [x, y] = plan.plot(b.i, b.j), r = round((FIRST - (b.j + plan.from)) * 2), z = r * LIFT + 1, looks = b.floors.map(plain), look = WORST.find(l => looks.includes(l)) ?? 'off', kind = look === 'off' ? 'bunks' : KINDS[floor(dice(`${b.group} room`) * KINDS.length)];
  const put = (name, u, w, up, k) => Object.assign(plan.stand(name, x + u / 16, y + w / 16, z + up), {group: b.group, order: x + y + 3 + k});
  put(`ws-room-${kind}-${look}`, 0, 0, 0, 0), put(`ws-say-${look}`, 0, 2, 42, .01);
  const awake = looks.filter(l => l !== 'off'), folk = awake.map((l, n) => ({n, l, group: b.group, x: x + (awake.length > 1 ? 16 + 72 * n / (awake.length - 1) : 48) / 16, y: y + (n % 2 ? 24 : 33) / 16, z, order: x + y + 3.1 + n * .01, seed: `${b.group} ${n}`}));
  if (!rooms.has(plan)) rooms.set(plan, []);
  rooms.get(plan).push({x, y, z, r, folk});
  return {roof: z + 40, sign: [x + 52 / 16, y + 4 / 16, z + 60]};
}
// What joins two rooms of one chat: a passage to the next, or a ladder to the one above.
export function join(s, plan, {group, a, b}) {
  const lower = a[1] >= b[1] ? a : b, first = a[0] < b[0] ? a : b, [i, j] = a[1] === b[1] ? first : lower, [x, y] = plan.plot(i, j), z = round((FIRST - (j + plan.from)) * 2) * LIFT + 1;
  if (a[1] === b[1]) Object.assign(plan.stand('ws-join-x', x + 99 / 16, y + 20 / 16, z), {group, order: x + y + 3.5});
  else Object.assign(plan.stand('ws-join-z', x + 80 / 16, y + 8 / 16, z), {group, order: x + y + 3.05});
}

// ---------- the mountain ----------

const ROCK = [0x45474d, 0x64666a, 0x878884, 0xa9a89d, 0xc8c5b6].map(h => ink(h)), EARTH = [0x3d2f29, 0x54423a, 0x604d42, 0x6d584c].map(h => ink(h)), LINE = ink(0x2b2c34);
// Fills a shape of straight sides, dot for dot.
function fill(px, W, H, pts, colour) {
  const lo = max(0, floor(min(...pts.map(p => p[1])))), hi = min(H - 1, ceil(max(...pts.map(p => p[1]))));
  for (let y = lo; y <= hi; y++) {
    const cuts = [];
    pts.forEach(([a, b], k) => { const [c, d] = pts[(k + 1) % pts.length], v = y + .5; if (b <= v !== d <= v) cuts.push(a + (c - a) * (v - b) / (d - b)); });
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = max(0, round(cuts[k])); x < min(W, round(cuts[k + 1])); x++) { const c = typeof colour === 'function' ? colour(x, y) : colour; if (c !== null) px[y * W + x] = c; }
  }
}
const kept = new Map();
// The mountain round rooms from 0 to `wide` and `high` over the ground, in pixels along its foot and up. Its foot runs down to the right, as the rooms do.
function mountain(wide, high) {
  const key = `${wide} ${high}`;
  if (kept.has(key)) return kept.get(key);
  const L = 236, R = 190, T = 230 + round(wide * .14), W = L + wide + R, H = high + T + ceil((wide + R) / 2) + 8, sheet = sheetOf(W, H), c = pen(sheet), image = c.createImageData(W, H), px = new Uint32Array(image.data.buffer);
  const at = ([u, z]) => [u + L, high + T + u / 2 - z], shape = (pts, colour) => fill(px, W, H, pts.map(at), colour), edge = (a, b) => { const [p, q] = [at(a), at(b)], n = ceil(max(abs(q[0] - p[0]), abs(q[1] - p[1]))); for (let k = 0; k <= n; k++) { const x = round(p[0] + (q[0] - p[0]) * k / n), y = round(p[1] + (q[1] - p[1]) * k / n); if (x >= 0 && x < W && y >= 0 && y < H) px[y * W + x] = LINE; } };
  // The peaks behind it: each has a light side and a dark one.
  const peak = (u, z, l, r, foot) => { const ridge = [u + (r - u) * .22, foot]; shape([[u, z], [l, foot], ridge], ROCK[3]), shape([[u, z], ridge, [r, foot]], ROCK[1]), edge([u, z], ridge), edge([u, z], [l, foot]), edge([u, z], [r, foot]); };
  const top = high + 34, w = wide + 60;
  peak(w * .84, top + 96 + wide * .05, w * .46, w + 66, high * .5), peak(w * .08 - 20, top + 104 + wide * .03, -176, w * .46, high * .5), peak(w * .46, top + 170 + wide * .08, -10, w * .9, high * .5), peak(w * .64, top + 92 + wide * .05, w * .3, w * .98, high * .5);
  // Its face: rock on the left for the door, a rim over the rooms, and a dark side.
  const face = [[-226, 0], [-196, high * .5 + 40], [-120, top + 12], [w * .3, top + 40], [w * .74, top + 26], [w + 34, top - 16], [w + 74, high * .5], [w + 92, 0]];
  shape(face, ROCK[2]), shape([[-120, top + 12], [w * .3, top + 40], [w * .22, top - 6], [-70, top - 26]], ROCK[4]), shape([[w * .3, top + 40], [w * .74, top + 26], [w * .7, top - 12], [w * .22, top - 6]], ROCK[3]), shape([[-226, 0], [-196, high * .5 + 40], [-150, high * .4], [-178, 0]], ROCK[3]);
  shape([[w * .74, top + 26], [w + 34, top - 16], [w + 74, high * .5], [w + 92, 0], [w + 14, 0], [w - 6, top - 30], [w * .7, top - 12]], ROCK[1]);
  for (let k = 0; k < face.length - 1; k++) edge(face[k], face[k + 1]);
  // And where it's cut open, earth in layers with stones in it.
  const cut = [[-52, -2], [-50, high * .6], [-30, top - 26], [w * .5, top - 18], [w - 8, top - 34], [w + 6, high * .5], [w + 8, -2]], bends = x => sin(x / 47) * 5 + sin(x / 19 + 1) * 2;
  shape(cut, (x, y) => { const z = high + T + (x - L) / 2 - y + bends(x), n = floor(z / 43 + 40), stone = dice(`stone ${x >> 5} ${floor(z / 24)}`); return stone < .1 && hypot((x & 31) - 16, ((z % 24 + 24) % 24 - 12) * 1.5) < 5 + stone * 40 ? EARTH[3] : EARTH[z % 43 < 2.4 && z > 0 ? 0 : n % 2 ? 1 : 2]; });
  for (let k = 0; k < cut.length - 1; k++) edge(cut[k], cut[k + 1]);
  c.putImageData(image, 0, 0);
  if (kept.size > 7) kept.clear();
  const out = {img: sheet, ax: L, ay: high + T};
  kept.set(key, out);
  return out;
}

// ---------- all of it ----------

export function ground(s, plan) {
  const all = rooms.get(plan) ?? [], {dc, from} = plan, key = plan.own?.group.slice(5) ?? 'shelter', [dx, dy] = plan.plot(...dc);
  const cells = plan.blocks.map(b => [b.i + from, b.j + from]), lo = cells.length ? min(...cells.map(column)) : -2, hi = cells.length ? max(...cells.map(column)) : -1, rows = cells.length ? max(...cells.map(row)) + 1 : 1;
  const [fx, fy] = plan.plot(round(lo) - from, FIRST - from), wide = round(hi - lo + 1) * ACROSS - 8, high = rows * UP, Fy = fy + 44 / 16;  // the front of the lowest room on the left, and how large they all are
  // The whole mountain shows, and the yard before it.
  const u = s.left + (fx - Fy) * 16, v = s.top + (fx + Fy) * 8, more = (...sides) => sides.map(k => max(0, ceil(k)));
  plan.widen(...more(250 - u, high + 230 + wide * .14 - v, u + wide + 180 - s.w, v + wide / 2 + 110 - s.h));
  const X = (fx + wide / 32 + dx + 1.5) / 2, Y = (Fy + dy + 1.5) / 2 + .5, R = max(11, hypot(wide / 32 + 5, 7)), here = {x: X, y: Y, r: R, road: max(dy + 8, Y + 9)};
  const apron = [ink(0x7d7a70), ink(0x74716a)], door = fx - 132 / 16;
  const path = [ink(0x9b8b66), ink(0xa3936c)];
  paint(s, plan, {...here, own: (x, y, d, b) => y > Fy && y < Fy + 3.4 && x > door - 3 && x < fx + wide / 16 + 1 ? apron[(floor(x / 1.5) + floor(y / 1.5)) & 1] : abs(x - door + sin(y) * .12) < .8 && y > Fy || max(abs(x - dx - 1.5), abs(y - dy - 1.5)) < 2.2 || y > Fy && abs(y - Fy - 4.6 + sin(x) * .1) < .6 && x > door && x < dx + 4 ? path[b > .6 ? 1 : 0] : null});
  litter(s, plan, here, (x, y) => { const a = (x - y) * 16 - (fx - Fy) * 16, up = (fx + Fy) * 8 + a / 2 - (x + y) * 8; return a > -240 && a < wide + 200 && up > -20 && up < high + 260; });
  s.things.push({...mountain(wide, high), x: fx, y: Fy, z: 0, order: -300});
  const looks = plan.blocks.flatMap(b => b.floors.map(plain)), whole = ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off', order = fx + Fy;
  place(s, `ws-shutter-${whole}`, door, Fy + .2, {order: order - 200});
  // The lift: its shaft goes up past every row, and the cage calls at one after another.
  const lift = fx - 34 / 16, shaft = [];
  for (let r = rows - 1; r >= 0; r--) shaft.push(place(s, 'ws-shaft', lift, Fy - .2, {z: r * UP, order: order - 100 + (rows - r) * .01}));
  const calls = n => n ? floor(dice(`${key} lift ${n}`) * rows) : 0, cage = clock => { const EVERY = 6, n = floor(clock / EVERY), f = max(0, min(1, (clock / EVERY - n) * 2.4 - .6)), soft = f * f * (3 - 2 * f), a = calls(n), b = calls(n + 1); return {name: 'ws-cage', x: lift, y: Fy - .2, z: (a + (b - a) * soft) * UP, order: order - 50, moves: true, fade: 1}; };
  s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: door, y: Fy + 2, r: 90});
  for (const [name, x, y] of [['ws-tower', door - 5, Fy + 3], ['ws-drum0', door + 3, Fy + 5.6], ['ws-crops', dx + 7, dy + 2], ['ws-washing', dx + 6, dy + 5.6]]) place(s, name, x, y);
  const at = Fy + 1.4, end = fx + wide / 16 - 1, walkers = [walker('knight', [[door - 1.6, at + .4], [door + 4, at + .4]], `${key} guard`), walker('urn', [[door + 1, at + 1], [end, at + 1]], `${key} urn`), walker('dog', [[door, at + 3.4], [door, here.road - 2.4]], `${key} dog`),
    ...['folk0', 'folk1', 'wanderer', 'folk2'].map((who, k) => walker(who, k % 2 ? [[door + .4, Fy + 1], [door + .4, Fy + 4.6], [dx + 3.6, Fy + 4.6]] : [[door + 3 + k, at + k * .3], [end - k, at + k * .3]], `${key} ${k}`))];
  const convoy = caravan(here, plan.hung), falling = bombs(s, afar(here)), people = all.flatMap(r => r.folk);
  return {
    step() {},
    moving(now) {
      const t = s.clock, out = [cage(t), ...walkers.map(w => w(t)), ...convoy(t), ...falling(now)];
      for (const p of people) {  // at work they shift from one foot to the other, and now and then hop for joy
        const k = dice(p.seed), busy = p.l === 'on', beat = floor(t * (busy ? 2.2 : .7) + k * 9), hop = busy && (t * .35 + k * 7) % 5 < .4 ? abs(sin(t * 9)) * 4 : 0;
        out.push({name: `ws-dweller-${floor(k * 3)}-${busy ? beat & 1 : 0}`, x: p.x + (busy ? sin(t * .5 + k * 30) * .16 : 0), y: p.y, z: p.z + hop, order: p.order, group: p.group, moves: true, fade: 1});
      }
      return out;
    },
  };
}

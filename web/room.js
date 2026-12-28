// One chat's office: a square room that grows with the team, furnished along the walls and wherever a desk would be empty.
import {Scene} from './scene.js';

export const hash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(), 16777619) >>> 0, 2166136261) / 2 ** 32;

// Places 0, 1, 2... as [column, row], in the order a growing square room gets space for them. So a bigger room never moves anyone.
const need = (c, r) => Math.max(10, 2 + 4 * (c + 1), 3 + 3 * (r + 1));
const CELLS = [...Array(24 * 32)].map((_, k) => [k % 24, Math.floor(k / 24)]).sort((p, q) => need(...p) - need(...q) || p[1] - q[1] || p[0] - q[0]);
export const cell = n => CELLS[n];
export const seatOf = n => [2 + 4 * CELLS[n][0], 2 + 3 * CELLS[n][1]];
export const door = s => [s.wide - 3, 0];

// What stands along a wall between two windows, at most 4 tiles: [thing, how far along, how wide], and what hangs above it.
const BAYS = {
  r: [[['coffee-r', 0], ['cooler-r', 3]], [['cabinet-r', 0], ['cabinet-r', 1], ['+board-r', 2.4], ['plant', 3]], [['bookcase-r', 0], ['+chart-r', 2.2], ['snakeplant', 3]], [['printer-r', 0], ['+print-r', 0], ['+chart-r', 2.4], ['plant', 3]]],
  l: [[['bookcase-l', 0], ['+sconce-l', 2.2], ['snakeplant', 3]], [['printer-l', 0], ['+picture-l', 1.8], ['rack-l', 3]], [['cabinet-l', 0], ['cabinet-l', 1], ['+print-l', 2.6], ['plant', 3]], [['plant', 0], ['+board-l', 1.2], ['bookcase-l', 2]]]};
const LONG = {coffee: 3, bookcase: 2, printer: 2, board: 1.5};
const TOPS = ['tumbler', 'cup', 'succulent', 'headphones', 'tablet'], DESKS = ['desk-white', 'desk-oak', 'desk-white', 'desk-black'];

export const roomSize = team => Math.max(10, ...team.map(p => need(...cell(p.n))));
// `team` is [{n: place, off: screen dark}].
export function furnish(canvas, id, team) {
  const S = roomSize(team), s = new Scene(canvas, S, S), h = Math.floor(hash(id) * 997);
  for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) s.lay(`floor-${Math.floor(hash(x * 31 + y * 17) * 4)}`, x, y);
  const rw = S - 2, rd = S - 3;
  for (let i = 0; i < rw; i++) for (let j = 0; j < rd; j++) s.lay(`rug-${+(i === 0)}${+(j === 0)}${+(i === rw - 1)}${+(j === rd - 1)}`, 1 + i, 2 + j);
  for (let v = 0; v < S; v++) s.lay('lip-r', v, S + .06), s.lay('lip-l', S + .06, v);

  // Walls first: they stand behind everything.
  const hang = (name, side, u, order) => { s.put(name, side === 'r' ? u : 0, side === 'r' ? 0 : u, {solid: false}).order = order; };
  hang('corner', 'r', 0, -10);
  for (const [side, from, to] of [['r', 1, S - 3], ['l', 2, S]]) {
    const taken = new Set();
    const wide = (name, u) => { hang(`${name}-${side}`, side, u, -10); taken.add(u).add(u + 1); };
    if (side === 'r') wide('door', S - 3), hang('clock-r', 'r', S - 1, -5);
    for (let u = from, k = h; u < to; u += 6, k++) {
      if (u + 2 <= to) wide('window', u), s.lights.push({kind: 'window', where: 'floor', side, u});
      for (const [name, at] of BAYS[side][k % 4]) {
        const flat = name[0] === '+', bare = name.replace('+', ''), x = u + 2 + at;
        if (x + (LONG[bare.split('-')[0]] ?? 1) > to) continue;
        flat ? hang(bare, side, x, -5) : s.put(bare, side === 'r' ? x : 0, side === 'r' ? 0 : x);
        if (bare.startsWith('sconce')) s.lights.push({kind: 'lamp', where: 'air', x: .3, y: x + .5, z: 38, r: 34});
      }
    }
    for (let u = 0; u < S; u++) if (!taken.has(u)) hang(`wall-${side}`, side, u, -10);
  }

  const full = new Set(team.map(p => p.n));
  for (const {n, off} of team) {
    const [x, y] = seatOf(n), k = n + h;
    s.put(DESKS[k % 4], x, y + .95);
    s.put(off ? 'pc-off' : k % 5 === 3 ? 'laptop' : 'pc', x, y + .95, {solid: false, on: 1});
    s.put(TOPS[(k * 3 + 1) % 5], x, y + .95, {solid: false, on: 2});
    s.blocked.add(`${x},${y}`);  // their chair
  }
  for (let n = 0, k = h; n < CELLS.length && need(...cell(n)) <= S; n++) if (!full.has(n)) {  // somewhere to sit instead of an empty desk
    const [x, y] = seatOf(n);
    [() => { s.put('sofa-r', x, y); s.put('lowtable-r', x + .5, y + 1.2); },
      () => { s.put('plant', x, y + 1); s.put('snakeplant', x + 1, y + 1); },
      () => s.put('meeting', x, y),
      () => { s.put('plant', x + 1, y + 1); }][k++ % 4]();
  }
  for (const [x, y] of [[S - 3, 0], [S - 2, 0]]) s.blocked.delete(`${x},${y}`);  // the way out
  return s;
}

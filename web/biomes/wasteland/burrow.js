// A vault close by, seen from above without its ceiling: steel rooms in the solid rock, one for every chat, along corridors that all lead to the hall with the great door. How a room is lit says how
// its chat is, and so does the sign over its back wall, by its shape: a long white bar is at work, a split amber board waits for you, a green one with a tick is done, a small dark one is asleep.
import {dice} from '../../dice.js';
import {gate} from './dust.js';

const {abs, ceil, floor, max, min, round} = Math;

// ---------- where everything is ----------

// A chat's block [a, b] is the number of a lot, not a place. The main corridor runs down the page from the great door, at x 0 to 3 in tiles, with the lots a = 0, 1, 2 … on its right and -1, -2 … on
// its left. Corridors cross it, and of the rows b the even ones lie behind one and the odd ones before it. A lot's place and size only follow from its number, so no room moves because of another.
const WAY = 3, BACK = 8, FRONT = 5, WIDE = 9, SLIM = 5;                          // how wide a corridor is, how deep the rows behind and before one are, and how wide lots are
const HIGH = 28, CORE = {x: 3, y: -7, w: 7, h: 7}, GATE = {x: -1, y: -14, w: 6, h: 6};  // how high a wall is in pixels, and the two rooms that are always there
const wide = a => (a >= 0 ? a % 3 === 0 : (-1 - a) % 3 === 1) ? WIDE : SLIM, path = c => c * (WAY + FRONT + BACK);
const left = a => { let x = a >= 0 ? WAY : 0; for (let k = 0; k < a; k++) x += wide(k); for (let k = -1; k >= a; k--) x -= wide(k); return x; };
const lot = ([a, b]) => ({x: left(a), y: b % 2 ? path((b - 1) / 2) + WAY : path(b / 2) - BACK, w: wide(a), h: b % 2 ? FRONT : BACK});
const holds = ({w, h}) => w * h > 60 ? Infinity : w * h > 30 ? 5 : 3;             // how many agents a lot has room for
const size = (n, l) => [min(l.w, n < 2 ? 4 : n < 4 ? 5 : n < 6 ? l.w > SLIM ? 7 : 5 : 9), min(l.h, n < 2 ? 4 : n < 4 ? 5 : n < 6 ? l.w > SLIM ? 6 : 7 : 8)];
// The room of a chat with `n` agents: against its corridor, on the side of the main one. What it leaves of its lot is rock.
const roomIn = ([a, b], n) => { const l = lot([a, b]), [w, h] = size(n, l); return {x: a >= 0 ? l.x : l.x + l.w - w, y: b % 2 ? l.y : l.y + l.h - h, w, h}; };

export const plots = {
  near: (p, q) => p[0] === q[0] && p[1] === q[1],
  slots: rows => Array.from({length: rows}, (_, b) => Array.from({length: 2 * rows}, (_, k) => [k - rows, b])).flat().filter(([a, b]) => a || b),
  // How large the vault is. It counts for little, as a room that's there shouldn't move when another chat goes: only once all of it could be less than half as large does it close up.
  size(cells) {
    const all = cells.map(lot), of = k => all.map(l => l[k]), across = max(12, ...all.map(l => l.x + l.w)) - min(-5, ...of('x')), down = max(8, ...all.map(l => l.y + l.h)) + 14;
    return (across + down) ** .32 / 100;
  },
  out: ([a, b]) => { const l = lot([a, b]); return (abs(l.x + l.w / 2 - WAY / 2) + abs(l.y + l.h / 2)) / 100; },
  // What's beside a room: the next one along the corridor, or the one at its back. Not across a corridor.
  beside: ([a, b]) => [[a + 1, b], [a - 1, b], ...b % 2 ? [[a, b + 1]] : b ? [[a, b - 1]] : []].filter(([c]) => c >= 0 === a >= 0),
  keeps: ([a, b]) => Number.isInteger(a) && Number.isInteger(b) && b >= 0 && !!(a || b),
  fits: (p, n) => { const l = lot(p), [w, h] = size(n, l); return n > holds(l) ? Infinity : (l.w * l.h - w * h) / 180; },
};

// ---------- a room ----------

const WORST = ['red', 'on', 'calm', 'off'], plain = look => /^on/.test(look) ? 'on' : look, ROOMS = {small: ['bunk', 'clinic', 'shop', 'radio'], large: ['hall', 'green', 'water', 'school']}, SMALL = 3;  // which rooms there are, and for how many agents a small one is
const about = b => { const looks = (b.looks ?? b.floors).map(plain); const kinds = ROOMS[looks.length > SMALL ? 'large' : 'small']; return {looks, look: WORST.find(l => looks.includes(l)) ?? 'off', kind: kinds[floor(dice(`${b.id ?? b.group} room`) * kinds.length)]}; };  // the same chat always has the same kind
const number = (plan, i, j) => [i - plan.dc[0], j - plan.dc[1]];                 // a block of the plan as the lot it is
const origin = plan => { const [x, y] = plan.plot(...plan.dc); return [x - CORE.x - 2, y - CORE.y - 2]; };  // the data center stands in the middle of its room

// Only says where its sign goes: all rooms are drawn together in `ground`, as they share their walls.
export function room(s, plan, b) {
  const [ox, oy] = origin(plan), r = roomIn(number(plan, b.i, b.j), about(b).looks.length);
  return {roof: HIGH, sign: [ox + r.x + r.w / 2, oy + r.y, HIGH + 18]};
}
export const join = () => {};                                                    // the same goes for the passage between two rooms of one chat

// Tables in the common hall for so large a room, and the chairs round one: where, which picture, and how its sitter looks.
const TABLES = ({w, h}) => w > 7 ? [[2.4, 2.9], [5.9, 2.9], [2.4, 5.5], [5.9, 5.5]] : w > SLIM ? [[2, 2.7], [5, 2.7]] : [[2.5, 2.4], [2.4, 4.8]].filter(([, y]) => y < h - 1);
const CHAIRS = [[-1, 0, 'chair', 'sit', ''], [0, 1, 'chairback', 'back', '-l'], [0, -1, 'chair-l', 'sit', '-l'], [1, 0, 'chairback-l', 'back', '']];
const SPOTS = [[2.2, 2.9], [3, 1.9], [1.7, 3.7]];         // where whoever has a bunk room stands
// How much of the floor each thing takes up to either side of its middle, for whoever has to stand somewhere else.
const FOOT = {
  sickbed: [.95, .5], screen: [.7, .2], cabinet: [.5, .3], bench: [1.1, .45], lathe: [.9, .4], hoist: [.8, 1.1], bank: [.35, 1.25], mic: [.7, .4], reels: [.6, .35], trough: [1.2, .4], barrel: [.4, .4],
  tank: [.9, .9], valve: [.5, .4], pipe: [1.1, .25], pupil: [.5, .35], chairback: [.3, .3], board: [1, .2], globe: [.5, .35],
};
// `n` places to stand on free floor, spread over the room. The first ones stay where they are when another comes.
const free = ({w, h}, things, n) => {
  const taken = things.filter(([name]) => name !== 'tube').map(([name, x, y]) => { const [a, b] = FOOT[name.replace('-l', '')], turned = name.endsWith('-l'); return [x, y, (turned ? b : a) + .2, (turned ? a : b) + .2]; }), spots = [];
  for (let x = .6; x < w - .3; x += .8) for (let y = .7; y < h - .3; y += .8) if (!taken.some(([u, v, a, b]) => abs(x - u) < a && abs(y - v) < b)) spots.push([x, y]);
  spots.map(p => [p, dice(`stand ${p}`)]).sort((p, q) => p[1] - q[1]).forEach(([p], k) => { spots[k] = p; });
  return Array.from({length: n}, (_, k) => { const [x, y] = spots[k % spots.length], more = floor(k / spots.length) * .13; return [x + more, y + more, 'stand', k % 2 ? '-l' : '']; });
};
const grid = (xs, ys) => ys.flatMap(y => xs.map(x => [x, y]));
// What stands in a room, as [name, x, y, z], and who is in it, as [x, y, pose, turned]. Where the door may be, in the last column, is kept clear.
const FURNISH = {
  clinic(r, look, n) {
    const {w, h} = r, things = [['sickbed', 1.15, .75], ['screen', 1.2, h > 4 ? 1.95 : 1.8], ['sickbed', 1.15, h > 4 ? 3.2 : 2.9], ['cabinet', w - 1.55, .5]];
    return {things, people: free(r, things, n)};
  },
  shop(r, look, n) {
    const {w, h} = r, things = [['bench', 1.7, .6], ['lathe-l', .55, h > 4 ? 2.9 : 2.3], ...w > 4 ? [['hoist', 2.9, 2.7]] : []];
    return {things, people: free(r, things, n)};
  },
  radio(r, look, n) {
    const {w, h} = r, things = [['bank-l', 1.5, .45], ['reels-l', .5, h - 1.6], ['mic', w - 1.85, h - 1.9]];
    return {things, people: free(r, things, n)};
  },
  green(r, look, n) {
    const {w, h} = r, rows = grid(w > 7 ? [1.6, 4.6] : w > SLIM ? [1.5, 4.2] : [1.7], h > 7 ? [1, 2.8, 4.6, 6.4] : h > 6 ? [1, 2.7, 4.4] : [1, 2.7, 4.4].filter(y => y < h - 1.2));
    const things = rows.flatMap(([x, y], k) => [['trough', x, y], ...(k + floor(k / 2)) % 2 ? [] : [['tube', x, y, 21]]]);
    things.push(['barrel', .55, h - .55]);
    return {things, people: free(r, things, n)};
  },
  water(r, look, n) {
    const {w, h} = r, things = [['tank', 1.2, 1.2], ['pipe-l', 1.2, 2.5], ['tank', 1.2, 3.7]];
    if (w > SLIM) things.push(['pipe', 2.6, 1.2], ['tank', 4, 1.2], ['valve', 3.7, 3.4]); else things.push(['valve', 3.3, 2.5]);
    if (h > 7) things.push(['pipe-l', 1.2, 5], ['tank', 1.2, 6.3]);
    if (w > 7) things.push(['pipe', 5.4, 1.2], ['tank', 6.8, 1.2]);
    return {things, people: free(r, things, n)};
  },
  school(r, look, n) {
    const {w, h} = r, desks = grid(w > 7 ? [1.4, 3.1, 4.8, 6.5] : w > SLIM ? [1.3, 3, 4.7] : [1.2, 2.9], [2.3, 4, 5.7].filter(y => y < h - 1.1)), things = [['board', w > 7 ? 3 : 2.2, .4], ['globe-l', .5, 1.2]];
    for (const [x, y] of desks) things.push(['pupil', x, y], ['chairback', x, y + .75]);
    const sat = desks.slice(0, max(0, n - 1)).map(([x, y]) => [x, y + .75, 'back', '-l']);  // one stands, who teaches
    return {things, people: [...sat, ...n ? [[w > 7 ? 4.6 : 3.6, .9, 'stand', '']] : [], ...free(r, [...things, ['globe', w > 7 ? 4.6 : 3.6, .9]], max(0, n - 1 - sat.length))]};
  },
  bunk({w, h}, look, n) {
    const things = [[look === 'off' ? 'bed' : 'bunk', 1.6, .8], ['locker-l', .5, 2.1], ['trunk', .85, h - .75], ['desk', w - 1.1, 2.6]];
    if (w > 4) things.push(['stool', w - 2.2, 3.4], ['sprout', w - .5, h - .5]);
    return {things, people: Array.from({length: n}, (_, k) => { const [x, y] = SPOTS[k % SPOTS.length]; return [x, y, 'stand', k % 2 ? '-l' : '']; })};
  },
  hall(r, look, n) {
    const {w, h} = r, tables = TABLES(r), things = [['jukebox', w > 7 ? 2.2 : 1.5, .7], ['plant', .5, .5], ...w > 7 ? [['sofa', 7.4, .8]] : []], people = [];
    for (const [x, y] of tables) things.push(['table', x, y]), CHAIRS.forEach(([u, v, name]) => things.push([name, x + u, y + v]));
    for (let k = 0; k < n; k++) {
      const [x, y] = tables[k % tables.length], c = CHAIRS[floor(k / tables.length)];
      if (c) people.push([x + c[0], y + c[1], c[3], c[4]]);
      else { const m = k - 4 * tables.length; people.push([w - .7 - floor(m / 6) * .9, 1.9 + m % 6 * (h - 3.4) / 5, 'stand', m % 2 ? '-l' : '']); }  // when all chairs are taken
    }
    return {things, people};
  },
};
const PLATES = [[.74, 'plain'], [.82, 'dark'], [.88, 'stain'], [.935, 'crack'], [.97, 'chip'], [1, 'gone']], PANELS = ['plain', 'plain2', 'vent', 'pipes', 'screen', 'box', 'torn', 'rust', 'plain2', 'plain'];
const pick = (list, v) => list.find(([to]) => v < to)[1];

// ---------- all of it ----------

export function ground(s, plan) {
  const [ox, oy] = origin(plan), key = plan.own?.group.slice(5) ?? 'vault', cells = new Map(), at = (x, y) => cells.get(`${x},${y}`), doors = new Map(), roll = (...v) => dice(`vault ${v.join(' ')}`);
  const area = (r, of) => { for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) cells.set(`${x},${y}`, of); };
  const rooms = plan.blocks.map(b => { const p = number(plan, b.i, b.j), it = about(b); return {...it, ...roomIn(p, it.looks.length), p, id: `${p}`, group: b.group}; }), looks = rooms.flatMap(r => r.looks);
  const put = (name, x, y, z, order, group) => { const t = Object.assign(s.put(`wv-${name}`, ox + x, oy + y, {solid: false, z}), {order: ox + oy + order}); if (group !== undefined) t.group = group; return t; };

  // The rooms, and corridors as far as the last room on each.
  const HALL = {id: 'hall', look: 'hall', path: true}, core = {id: 'core', look: 'on', kind: 'core', ...CORE}, rows = [];
  const reach = (b, r) => { const c = floor(b / 2), had = rows[c] ?? [0, WAY]; rows[c] = [min(had[0], r.x), max(had[1], r.x + r.w)]; };
  area(GATE, {id: 'gate', look: 'hall', path: true}), area(core, core), reach(0, CORE);
  for (const r of rooms) area(r, r), reach(r.p[1], r);
  for (const [c, ends] of rows.entries()) if (ends) area({x: ends[0], y: path(c), w: ends[1] - ends[0], h: WAY}, HALL);
  area({x: 0, y: GATE.y + GATE.h, w: WAY, h: path(rows.length - 1) + WAY - GATE.y - GATE.h}, HALL);
  for (let x = 0; x < WAY; x++) doors.set(`${x},${GATE.y + GATE.h},y`, 'open');
  // A door is in the wall between a room and its corridor, which is always the room's back or front one.
  const way = r => r.w > 7 ? 5 : r.w - 1;
  doors.set(`${CORE.x + 5},0,y`, 'door');
  for (const r of rooms) doors.set(`${r.x + (r.p[1] % 2 ? way(r) : r.w - 1)},${r.p[1] % 2 ? r.y : r.y + r.h},y`, 'door');
  // Two rooms of one chat have an open way between them, through the rock if there's any.
  for (const {group, a, b} of plan.spans) {
    const [p, q] = [a, b].map(v => rooms.find(r => r.id === `${number(plan, ...v)}`)).sort((p, q) => p.x + p.y - q.x - q.y);
    if (!p || !q) continue;
    const along = p.p[1] === q.p[1], [one, two] = along ? [p, q].sort((p, q) => p.x - q.x) : [p, q].sort((p, q) => p.y - q.y), look = WORST.find(l => one.look === l || two.look === l);
    const lo = along ? max(one.y, two.y) : max(one.x, two.x), hi = along ? min(one.y + one.h, two.y + two.h) : min(one.x + one.w, two.x + two.w), v = min(hi - 1, lo + 1), from = along ? one.x + one.w : one.y + one.h, to = along ? two.x : two.y;
    if (to > from) area(along ? {x: from, y: v, w: to - from, h: 1} : {x: v, y: from, w: 1, h: to - from}, {id: `join ${one.id} ${two.id}`, look, group, path: true});
    for (const e of new Set([from, to])) doors.set(along ? `${e},${v},x` : `${v},${e},y`, 'open');
  }

  // The floors first. Then walls: a high one at the back of every tile where another room or corridor begins, and a low one where the rock begins in front.
  const kerb = (name, x, y, order, group) => { feet.push([`wv-foot${name}`, ox + x, oy + y]), put(`kerb${name}`, x, y, 0, order, group); }, feet = [], paths = [];  // what's below the floors is laid before them
  const walls = new Set(), kerbs = new Set(), wallAt = (x, y, side) => walls.has(`${x},${y},${side}`);
  for (const [k, c] of cells) {
    const [x, y] = k.split(',').map(Number);
    if (c.path) {
      const v = roll('path', x, y), line = c.id === 'hall' && y >= 0 ? (y % (WAY + FRONT + BACK) < WAY ? 'y' : 'x') : '', mid = line === 'y' ? y % (WAY + FRONT + BACK) === 1 : line === 'x' && x === 1;
      const name = `wv-path-${mid || c.id !== 'hall' && c.id !== 'gate' ? v < .12 ? 'grate2' : 'grate' : v < .12 ? 'plate2' : v < .22 ? 'plate3' : 'plate'}`;
      if (c.group) put(name.slice(3), x, y, 0, -1e5 + (x + y) * .01, c.group); else paths.push([name, ox + x, oy + y]);
    } else {
      const front = min(c.x + c.w - 1 - x, c.y + c.h - 1 - y), dim = front < 1 ? 0 : front < 2 ? 1 : roll('dim', x >> 1, y >> 1) < .5 ? 3 : 2, plate = pick(PLATES, roll('plate', x, y)), taken = doors.has(`${x},${y},y`);
      const tile = put(`floor-${c.kind}-${taken && plate === 'gone' ? 'plain' : plate}-${dim}-${c.look}`, x, y, 0, -1e5 + (x + y) * .01, c.group);
      if (c === core) tile.group = plan.own?.group;
    }
    for (const [side, bx, by] of [['y', x, y - 1], ['x', x - 1, y]]) {
      const back = at(bx, by), door = doors.get(`${k},${side}`);
      if (back?.id === c.id || door === 'open' || back && back.id !== c.id && back.path && c.path && !back.group && !c.group) continue;
      walls.add(`${k},${side}`);
      if (c.id === 'gate' && side === 'x' && y > GATE.y && y < GATE.y + GATE.h - 1) continue;  // the great door is there
      const run = side === 'y' ? x : y, name = run % 3 === 1 ? 'lamp' : PANELS[floor(roll('panel', side, x, y) * PANELS.length)], group = c.group ?? (c === core ? plan.own?.group : back?.group ?? (back === core ? plan.own?.group : undefined));
      const shown = door ? c.path ? `way-${side === 'y' ? 'x' : 'y'}-${back?.look ?? 'on'}` : `wall-${side === 'y' ? 'x' : 'y'}-door-${c.look}` : `wall-${side === 'y' ? 'x' : 'y'}-${name}-${c.look}`;
      put(shown, x, y, 0, x + y + .4, group);
    }
    for (const [side, fx, fy] of [['x', x, y + 1], ['y', x + 1, y]]) if (!at(fx, fy)) {
      const v = roll('kerb', side, x, y);
      kerbs.add(`${fx},${fy},${side}`), kerb(`-${side}-${v < .16 ? 'rust' : v < .3 ? 'hatch' : 'plain'}`, fx, fy, fx + fy + .6, c.group);
    }
  }
  // The corners, where two walls meet and neither reaches.
  const T = 6 / 16;
  for (const k of walls) {
    const [x, y, side] = k.split(','), X = +x, Y = +y;
    if (side === 'y' && wallAt(X, Y, 'x') && !wallAt(X - 1, Y, 'y') && !wallAt(X, Y - 1, 'x')) put('post', X, Y, 0, X + Y - .3, at(X, Y).group);
    if (side === 'x' && kerbs.has(`${X},${Y + 1},x`)) kerb('post', X - T, Y + 1, X + Y + 1.3, at(X, Y).group);
    if (side === 'y' && kerbs.has(`${X + 1},${Y},y`)) kerb('post', X + 1, Y - T, X + Y + 1.3, at(X, Y).group);
  }
  for (const k of kerbs) {
    const [x, y, side] = k.split(','), X = +x + 1, Y = +y;
    if (side === 'x' && kerbs.has(`${X},${Y - 1},y`)) kerb('post', X, Y, X + Y + .7, at(X - 1, Y - 1)?.group);
  }
  for (const p of [...feet.sort((p, q) => p[1] + p[2] - q[1] - q[2]), ...paths]) s.lay(...p);
  put(gate(key, looks), GATE.x, GATE.y + GATE.h / 2, 0, GATE.x + GATE.y + 1.6);

  // What's in the rooms, and who.
  const people = [];
  for (const r of rooms) {
    const awake = r.looks.filter(l => l !== 'off').length, {things, people: all} = FURNISH[r.kind](r, r.look, awake);
    for (const [name, x, y, z = 0] of things) put(`${name}-${r.look}`, r.x + x, r.y + y, z, r.x + r.y + x + y - (name.startsWith('chairback') ? -.02 : 0), r.group);
    put(`say-${r.look}`, r.x + r.w / 2, r.y - .2, HIGH, r.x + r.y + r.w / 2 + 1, r.group);
    all.forEach(([x, y, pose, turned], k) => people.push({x: r.x + x, y: r.y + y, z: pose === 'back' ? 5 : pose === 'sit' ? 3 : 0, pose, turned, look: r.look, group: r.group, busy: r.look === 'on', seed: roll('who', r.group, r.id, k)}));
  }

  // The rock: dark, and no light falls on it. It goes on for a while past the last wall.
  const all = [...cells.keys()].map(k => k.split(',').map(Number)), U = all.map(([x, y]) => (x + ox - y - oy) * 16), V = all.map(([x, y]) => (x + ox + y + oy) * 8), EDGE = 44;
  const box = [min(...U) - 16 - EDGE, min(...V) - HIGH - 46 - EDGE, max(...U) + 16 + EDGE, max(...V) + 28 + EDGE];
  plan.widen(-box[0] - s.left, -box[1] - s.top, box[2] - (s.w - s.left), box[3] - (s.h - s.top));
  const past = max(s.w, s.h * 2, 900);
  s.bounds = [-past, -past / 2, s.w + past, s.h + past / 2].map(round), s.fade = {x: s.w / 2, y: s.h / 2, r: past * 1.5, at: f => min(1, max(0, (1 - f) * 2.4))}, s.outskirts = 'rgba(0,0,0,0)', s.buried = true, s.dozes = true;
  s.land = (l, t, r, b) => {
    const out = [];
    for (let i = floor(l / 96); i <= r / 96; i++) for (let j = floor(t / 96); j <= b / 96; j++) { const u = (i * 96 - s.left) / 16, v = (j * 96 - s.top) / 8; out.push({name: `wv-rock${floor(roll('rock', i, j) * 4)}`, x: (u + v) / 2, y: (v - u) / 2, z: 0}); }
    return out;
  };

  // Whoever has something to do elsewhere walks along the middle of a corridor and back.
  const walks = rows.flatMap((ends, c) => ends && ends[1] - ends[0] > 9 ? [[[ends[0] + .8, path(c) + 1.5], [ends[1] - .8, path(c) + 1.5]]] : []);
  walks.push([[1.5, GATE.y + 3], [1.5, path(rows.length - 1) + 2.2]]);
  const stroll = walks.map(([a, b], k) => {
    const long = abs(b[0] - a[0]) + abs(b[1] - a[1]), pace = .8 + roll(key, 'pace', k) * .3, rest = 2.5, every = 2 * (long / pace + rest), who = floor(roll(key, 'walker', k) * 3), off = roll(key, 'off', k) * every, x = a[0] !== b[0];
    return clock => {
      const t = (clock + off) % every, out = t < every / 2, f = min(1, (out ? t : t - every / 2) * pace / long), far = out ? f : 1 - f, step = f < 1 ? floor(clock * 3.2) & 1 : 0, side = (out ? 1 : -1) * .32;
      const pose = out ? `stand${step}${x ? '' : '-l'}` : `away${step}${x ? '-l' : ''}`;
      return {name: `wv-folk${who}-${pose}-on`, x: a[0] + (b[0] - a[0]) * far + (x ? 0 : side), y: a[1] + (b[1] - a[1]) * far + (x ? side : 0), z: 0};
    };
  });
  return {
    step() {},
    moving() {
      const t = s.clock, out = [];
      for (const p of people) {
        const beat = floor(t * (p.busy ? 1.9 : .5) + p.seed * 9) & 1;
        out.push({name: `wv-folk${floor(p.seed * 3)}-${p.pose}${p.busy ? beat : 0}${p.turned}-${p.look}`, x: ox + p.x, y: oy + p.y, z: p.z, order: ox + oy + p.x + p.y + (p.pose === 'back' ? -.01 : .01), group: p.group, moves: true, fade: 1});
      }
      for (const go of stroll) { const w = go(t); out.push({...w, x: ox + w.x, y: oy + w.y, order: ox + oy + w.x + w.y, moves: true, fade: 1}); }
      return out;
    },
  };
}

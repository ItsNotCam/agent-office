// One chat's office, growing with the team. The chat's id picks which kind of room it is, so it always gets the same
// one: its shape, where the desks go and which way they face, the floor and walls, and the big furniture.
// Whoever leads the chat has a corner office in it, behind glass. With the room to themselves, it's a smaller one of the
// same kind, laid out as their own office.
import {WHERE} from './atlas.js';
import {PRIVATE} from './private.js';
import {SCENERY} from './rack.js';
import {Scene} from './scene.js';

export const hash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(), 16777619) >>> 0, 2166136261) / 2 ** 32;
export const door = s => [s.wide - 3, 0];

// ---------- where the desks go ----------
// Each kind lists its desks as [chair column, chair row, turned], in the order a growing square room gets space for
// them. So a bigger room never moves anyone. A desk and its chair take 2 by 2 tiles. Turned ones face down to the right.

const upTo = n => [...Array(n).keys()];
const grid = (cols, rows, at) => upTo(rows).flatMap(r => upTo(cols).map(c => at(c, r)));
const SQUARE = s => [s, s];
// The smallest size of this kind of room that holds a desk. A kind's `size` turns that one number into [wide, deep],
// and `cut` is how big a square is missing from the front corner. Both only ever grow, so a desk that fits keeps fitting.
function roomFor([x, y], {size = SQUARE, cut = () => 0, edge = 4, least = 10}) {
  for (let s = least; s < 80; s++) {
    const [wide, deep] = size(s), gone = cut(s);
    if (x + edge <= wide && y + edge <= deep && !(gone && x + 2 >= wide - gone && y + 2 >= deep - gone)) return s;
  }
  return Infinity;
}
const inOrder = (seats, kind = {}) => seats.map(s => ({x: s[0], y: s[1], turn: !!s[2], need: roomFor(s, kind)})).sort((p, q) => p.need - q.need || p.y - q.y || p.x - q.x);

// Wall pieces: [thing, how far along, how wide is left to chance]. See `walls`.
const BAYS = {
  r: [[['coffee-r', 0], ['cooler-r', 3]], [['cabinet-r', 0], ['cabinet-r', 1], ['+board-r', 2.4], ['plant', 3]], [['bookcase-r', 0], ['+chart-r', 2.2], ['snakeplant', 3]], [['printer-r', 0], ['+print-r', 0], ['+chart-r', 2.4], ['plant', 3]]],
  l: [[['bookcase-l', 0], ['+sconce-l', 2.2], ['snakeplant', 3]], [['printer-l', 0], ['+picture-l', 1.8], ['rack-l', 3]], [['cabinet-l', 0], ['cabinet-l', 1], ['+print-l', 2.6], ['plant', 3]], [['plant', 0], ['+board-l', 1.2], ['bookcase-l', 2]]]};
const LONG = {coffee: 3, bookcase: 2, printer: 2, board: 1.5, tank: 2, critterbed: 2, cropbed: 2};

const rug = (s, x, y, wide, deep, colour) => {
  const on = (i, j) => i >= 0 && j >= 0 && i < wide && j < deep && s.floored(x + i, y + j);
  for (let i = 0; i < wide; i++) for (let j = 0; j < deep; j++) if (on(i, j)) s.lay(`rug-${colour ? `${colour}-` : ''}${[on(i - 1, j), on(i, j - 1), on(i + 1, j), on(i, j + 1)].map(v => +!v).join('')}`, x + i, y + j);
};
const plants = (s, x, y) => { s.put('plant', x, y + 1); s.put('snakeplant', x + 1, y); };
const chairs = (s, x, y) => { s.put('armchair', x, y); s.put('floorlamp', x + 1, y); s.put('plant', x + 1, y + 1); };
const couch = (s, x, y) => { s.put('armchair', x, y + 1); s.put('planter', x, y); };
const corner = (s, x, y) => s.put('plant', x + 1, y + 1);

const PODS = grid(16, 12, (c, r) => [2 + 7 * Math.floor(c / 2) + 3 * (c % 2), 2 + 4 * r]);
const ringed = [0, 1, 2, 3, 4, 5].flatMap(k => {  // benches along the two back walls, then another pair inside them, and so on
  const d = 1 + 5 * k;
  return upTo(10).flatMap(i => [[d + 2 + 3 * i, d, 0], [d, d + 2 + 3 * i, 1]]);
});
const ROUND = [[3, 1, 0], [6, 1, 0], [1, 3, 1], [1, 6, 1], [5, 7, 0], [7, 5, 1]];  // desks round one table, in its 10 by 10

export const KINDS = [
  {key: 'classic', name: 'Open studio', floor: 'floor', wall: '', rug: '', desks: ['desk-white', 'desk-oak', 'desk-white', 'desk-black'],
    seats: inOrder(grid(12, 16, (c, r) => [2 + 4 * c, 2 + 3 * r])),
    fill: [(s, x, y) => { s.put('sofa-r', x, y); s.put('lowtable-r', x, y + 1); }, plants, (s, x, y) => s.put('meeting', x, y), corner],
    ground: (s, S) => rug(s, 1, 2, S - 2, S - 3)},

  {key: 'pods', name: 'Team pods', floor: 'floor-carpet', wall: 'white', rug: 'teal', desks: ['desk-white'],
    size: d => [d + Math.floor(d / 2), d], least: 8,
    seats: inOrder(PODS, {size: d => [d + Math.floor(d / 2), d], least: 8}), fill: [plants, couch, corner, chairs],
    ground: (s) => {  // a rug and a screen behind each pair of desks
      for (let j = 0; 2 + 4 * j + 4 <= s.deep; j++) for (let i = 0; 2 + 7 * i + 7 <= s.wide; i++) {
        const x = 2 + 7 * i, y = 2 + 4 * j;
        rug(s, x, y, 5, 2, ['teal', 'navy', 'steel'][(i + j) % 3]);
        s.put('lowscreen', x, y - 1);
        s.put('lowscreen', x + 3, y - 1);
      }
    }},

  {key: 'loft', name: 'Brick loft', floor: 'floor-concrete', wall: 'brick', rug: 'red', desks: ['desk-oak', 'desk-black'], glass: 'l',
    size: d => [d, d + Math.floor(d / 2)], least: 9,
    seats: inOrder(grid(12, 18, (c, r) => [2 + 3 * c, 2 + 4 * r + 2 * (c % 2), 1]), {size: d => [d, d + Math.floor(d / 2)], least: 9}),
    fill: [(s, x, y) => s.put('boxes', x, y + 1), corner, chairs, plants],
    ground: (s) => { for (let x = 2; x + 4 <= s.wide; x += 6) rug(s, x, 2, 2, s.deep - 3, 'red'); }},

  {key: 'benches', name: 'Wall benches', floor: 'floor-parquet', wall: 'slat', rug: 'navy', desks: ['desk-black', 'desk-white'],
    seats: inOrder(ringed), fill: [corner, (s, x, y) => s.put('planter', x, y + 1), plants],
    ground: (s, S) => {
      if (S < 10) return;
      rug(s, 4, 4, Math.min(S - 5, 5), Math.min(S - 5, 5), 'navy');
      s.put('lowtable-r', 5.5, 5.5);
      s.put('armchair', 5, 4);
      s.put('armchair', 7, 4);
      s.put('plant', 4, 7);
    }, centre: (x, y) => x < 9 && x + 2 > 4 && y < 9 && y + 2 > 4},  // nothing else goes where the seating is

  {key: 'round', name: 'Round table', floor: 'floor-ash', wall: 'sage', rug: 'sand', desks: ['desk-white', 'desk-oak'],
    seats: inOrder(grid(4, 4, (i, j) => ROUND.map(([x, y, t]) => [10 * i + x, 10 * j + y, t])).flat(), {edge: 3}),
    fill: [corner, couch, chairs, (s, x, y) => s.put('planter', x, y + 1)],
    ground: (s, S) => {
      for (let y = 0; y + 9 <= S; y += 10) for (let x = 0; x + 9 <= S; x += 10) {
        rug(s, x + 3, y + 3, 4, 4, 'sand');
        s.put('roundtable', x + 3.5, y + 3.5);
      }
    }},

  {key: 'lounge', name: 'Lounge studio', floor: 'floor-terrazzo', wall: 'plum', rug: 'plum', desks: ['desk-white', 'desk-black'], cut: d => Math.floor(d * .4),
    seats: inOrder(grid(10, 14, (c, r) => [6 + 4 * c, 1 + 3 * r + (c % 2)]), {edge: 3, cut: d => Math.floor(d * .4)}),
    fill: [couch, plants, corner],
    ground: (s, S) => {  // a lounge down the left side, one corner of it after another
      rug(s, 6, 1, S - 7, S - 2, 'steel');
      for (let y = 2, k = 0; y + 4 <= S; y += 6, k++) {
        rug(s, 1, y, 4, 4, ['plum', 'teal'][k % 2]);
        if (k % 2) { s.put('pingpong', 1, y + 1); continue; }
        s.put('sofa-r', 1, y);
        s.put('lowtable-r', 1.5, y + 1.5);
        s.put('armchair', 1, y + 3);
        s.put('floorlamp', 4, y);
        s.lights.push({kind: 'lamp', where: 'air', x: 4.5, y: y + .5, z: 34, r: 34});
      }
    }},

  {key: 'bridge', name: 'Starship bridge', floor: 'floor-deck', wall: 'hull', rug: 'glow', desks: ['desk-console'], screen: 'pc-holo', glass: 'r',
    // tiers that run straight across the screen, each console angled in towards the middle
    seats: inOrder(grid(16, 16, (c, r) => [2 + 3 * c, 2 + 3 * r, c < r]).filter(([x, y]) => (x + y - 4) % 6 === 0 && !(x === 5 && y === 5))),
    fill: [(s, x, y) => s.put('core', x, y), (s, x, y) => { s.put('rack-r', x, y); s.put('rack-r', x + 1, y); }, (s, x, y) => s.put('boxes', x, y + 1)],
    bays: {r: [[['rack-r', 0], ['rack-r', 1], ['core', 3]]], l: [[['core', 0], ['rack-l', 2], ['rack-l', 3]], [['rack-l', 0], ['core', 3]]]},
    ground: (s, S) => { rug(s, 4, 4, 5, 5, 'glow'); s.put('holotable', 5, 5); }, centre: (x, y) => x === 5 && y === 5},

  {key: 'moon', name: 'Moon base', floor: 'floor-lab', wall: 'pod', rug: 'glow', desks: ['desk-pod'], screen: 'pc-holo',
    size: d => [d + Math.floor(d / 2), d], least: 9,
    // aisles of desks facing each other across beds of plants
    seats: inOrder(grid(12, 12, (c, r) => [2 + 5 * c, 2 + 3 * r, c % 2]), {size: d => [d + Math.floor(d / 2), d], least: 9}),
    fill: [(s, x, y) => s.put('core', x + 1, y + 1), (s, x, y) => s.put('boxes', x, y + 1), (s, x, y) => s.put('planter', x, y)],
    bays: {r: [[['rack-r', 0], ['core', 2]], [['boxes', 0], ['boxes', 1], ['core', 3]]], l: [[['core', 0], ['boxes', 2]], [['rack-l', 0], ['rack-l', 1]]]},
    ground: s => {
      for (let x = 5; x + 2 <= s.wide - 1; x += 10) for (let y = 2; y + 2 <= s.deep - 1; y += 3) s.put('hydro', x, y), s.lights.push({kind: 'lamp', where: 'air', x: x + .5, y: y + 1, z: 24, r: 22});
    }},

  {key: 'reef', name: 'Underwater lab', floor: 'floor-reef', wall: 'reef', rug: 'teal', desks: ['desk-reef'], screen: 'pc-holo', cut: d => Math.floor(d * .35),
    // waves: each row half a step along from the one behind it
    seats: inOrder(grid(12, 14, (c, r) => [2 + 4 * c + 2 * (r % 2), 2 + 3 * r]), {cut: d => Math.floor(d * .35)}),
    fill: [(s, x, y) => s.put('coral', x + 1, y + 1), (s, x, y) => s.put('tank', x, y), (s, x, y) => { s.put('coral', x, y + 1); s.put('coral', x + 1, y); }],
    bays: {r: [[['tank', 0], ['coral', 3]], [['coral', 0], ['tank', 1]]], l: [[['tank-t', 0], ['coral', 3]], [['coral', 0], ['coral', 1], ['rack-l', 3]]]},
    ground: () => {}},

  {key: 'wizard', name: 'Wizard’s study', floor: 'floor-flag', wall: 'stone', rug: 'red', desks: ['desk-wiz'], screen: 'book', dark: 'book-shut',
    size: d => [d, d + Math.floor(d / 3)],
    // a great hall: desks in pairs of columns, with a long red runner between one pair and the next
    seats: inOrder(grid(8, 16, (c, r) => [2 + 8 * Math.floor(c / 2) + 3 * (c % 2), 2 + 3 * r]), {size: d => [d, d + Math.floor(d / 3)]}),
    fill: [(s, x, y) => s.put('cauldron', x + 1, y + 1), (s, x, y) => { s.put('candles', x, y + 1); s.put('candles', x + 1, y); }, (s, x, y) => s.put('orb', x, y)],
    bays: {r: [[['bookcase-r', 0], ['bookcase-r', 2]], [['bookcase-r', 0], ['candles', 3]]], l: [[['bookcase-l', 0], ['bookcase-l', 2]], [['cauldron', 1], ['candles', 3]]]},
    ground: s => {
      for (let x = 7; x + 2 <= s.wide; x += 8) rug(s, x, 1, 2, s.deep - 2, 'red');
    }},

  {key: 'neon', name: 'Cyberpunk den', floor: 'floor-grid', wall: 'neon', rug: 'pink', desks: ['desk-neon'], screen: 'pc-neon',
    // little crews of three round a lit patch of floor
    seats: inOrder(grid(5, 5, (i, j) => [[4, 1, 0], [1, 3, 1], [5, 5, 0]].map(([x, y, t]) => [8 * i + x, 8 * j + y, t])).flat(), {edge: 3}),
    fill: [(s, x, y) => s.put('arcade', x, y + 1), (s, x, y) => { s.put('vend', x, y); s.put('vend', x + 1, y); }, (s, x, y) => s.put('boxes', x + 1, y + 1)],
    bays: {r: [[['vend', 0], ['vend', 1], ['+neonsign-r', 2.3]], [['arcade', 0], ['arcade', 1], ['rack-r', 3]]], l: [[['rack-l', 0], ['+neonsign-l', 1.5], ['arcade', 3]], [['vend', 0], ['rack-l', 2], ['rack-l', 3]]]},
    ground: (s, S) => {
      for (let y = 0; y + 8 <= S; y += 8) for (let x = 0; x + 8 <= S; x += 8) rug(s, x + 3, y + 3, 3, 3, 'pink'), s.lights.push({kind: 'lamp', where: 'air', x: x + 4.5, y: y + 4.5, z: 4, r: 30, flat: true});
    }},

  {key: 'clinic', name: 'Creature clinic', floor: 'floor-clinic', wall: 'clinic', rug: 'red', desks: ['desk-clinic'],
    size: d => [d + Math.floor(d / 3), d],
    // the healing counter at the top, then rows of desks that face one way and then the other
    seats: inOrder(grid(12, 14, (c, r) => [2 + 4 * c + 2 * (r % 2), 4 + 3 * r, r % 2]), {edge: 3, size: d => [d + Math.floor(d / 3), d]}),
    fill: [(s, x, y) => s.put('critterbed', x, y), (s, x, y) => { s.put('eggpod', x, y + 1); s.put('plant', x + 1, y); }, (s, x, y) => s.put('sofa-red', x - (x > 2), y)],
    bays: {r: [[['eggpod', 0], ['eggpod', 1], ['+pawsign-r', 2.4], ['plant', 3]], [['rack-r', 0], ['+pawsign-r', 1.4], ['eggpod', 3]]], l: [[['critterbed-t', 0], ['eggpod', 3]], [['plant', 0], ['+pawsign-l', 1.3], ['critterbed-t', 2]]]},
    ground: s => {
      rug(s, 2, 1, 6, 3, 'red');
      s.put('healer', 3, 1);
    }},

  {key: 'farm', name: 'Barn farm', floor: 'floor-barn', wall: 'barn', rug: 'sand', desks: ['desk-farm'],
    // a fenced pen takes the top corner, and the desks wrap round two sides of it
    seats: inOrder(grid(12, 16, (c, r) => [2 + 4 * c, 2 + 3 * r]).filter(([x, y]) => x > 5 || y > 6), {edge: 3}),
    fill: [(s, x, y) => s.put('cropbed', x, y), (s, x, y) => { s.put('haystack', x, y + 1); s.put('barrel', x + 1, y); }, (s, x, y) => { s.put('haybale', x, y); s.put('squash', x + 1, y + 1); }],
    bays: {r: [[['haystack', 0], ['haybale', 1], ['+toolrack-r', 2.4], ['barrel', 3]], [['barrel', 0], ['barrel', 1], ['+toolrack-r', 2.4]]], l: [[['haybale', 0], ['haystack', 1], ['+toolrack-l', 2.2]], [['cropbed-t', 0], ['barrel', 3]]]},
    ground: s => {
      rug(s, 1, 1, 5, 5, '');
      for (let v = 1; v < 6; v++) s.put('fence', v, 5), v < 5 && s.put('fence-t', 5, v);
      s.put('cow', 2, 2);
      s.put('sheep', 1, 4);
      s.put('hens', 3, 4);
    }},
];

// ---------- the leader's corner ----------
// The leader's office is the top CORNER by CORNER tiles of a team's room. The team's floor, laid out as above, starts beyond it
// along the shorter side of the room, and in the strip that leaves beside the office there are a few more desks.
const CORNER = 6;
for (const kind of KINDS) {
  const size = kind.size ?? SQUARE, [wide, deep] = size(20), along = deep > wide, [dx, dy] = kind.shift = along ? [CORNER, 0] : [0, CORNER], turn = kind.seats[0].turn;
  const all = kind.seats.map(q => ({...q, x: q.x + dx, y: q.y + dy}));
  // On screen, someone's label has to clear the others' sideways or up and down.
  const label = q => q.turn ? [q.x + 1.6, q.y + 1.2] : [q.x + 1.2, q.y + 1.6], [x, y, t] = PRIVATE[kind.key].seat, near = all.slice(0, 60).concat({x, y, turn: !!t}).map(label);
  const clear = q => { const [a, b] = label(q); return near.every(([c, d]) => Math.abs((a - b) - (c - d)) >= 3 || Math.abs((a + b) - (c + d)) >= 3); };
  for (let v = CORNER + 2; v < 60; v += 4) for (const u of [2, 5]) {
    const q = along ? {x: u, y: v, turn} : {x: v, y: u, turn};
    if (!clear(q)) continue;
    let need = kind.least ?? 10;
    while (along ? v + 4 > size(need)[1] : v + 2 > size(need)[0] - 3) need++;  // short of the front, or of the door
    all.push({...q, need});
  }
  kind.places = all.sort((p, q) => p.need - q.need || p.y - q.y || p.x - q.x);
}

export const kindOf = id => KINDS[Math.floor(hash(`${id} room`) * KINDS.length)];
export const OWN = 'own';  // the place of someone who has the room to themselves: their own office, see private.js
export const LEAD = 'lead';  // the leader's place in a team's room: the corner office
const alone = team => team.length === 1 && team[0].n === OWN;
const sized = (kind, team) => Math.max(kind.least ?? 10, ...team.filter(p => p.n !== LEAD).map(p => kind.places[p.n].need));
export const roomSize = (id, team) => alone(team) ? OWN : sized(kindOf(id), team);

// Where place `n` is: the chair's tile, where its person sits and which way they face, and where their label hangs.
export function seatOf(id, n, kind = kindOf(id)) {
  const [a, b, c] = PRIVATE[kind.key].seat, {x, y, turn} = n === OWN || n === LEAD ? {x: a, y: b, turn: !!c} : kind.places[n];
  const swap = ([a, b]) => turn ? [x + b, y + a] : [x + a, y + b];
  return {at: [x, y], turn, sit: swap([.45, -.02]), tag: swap([1.2, 1.6])};
}

const hang = (s, name, side, u, order) => { s.put(name, side === 'r' ? u : 0, side === 'r' ? 0 : u, {solid: false}).order = order; };
// The two back walls with their corner, the door and the windows at `windows`.
function shell(s, kind, windows) {
  const look = kind.wall ? `-${kind.wall}` : '';
  hang(s, `corner${look}`, 'r', 0, -10);
  for (const [side, long] of [['r', s.wide], ['l', s.deep]]) {
    const taken = new Set(), wide = (name, u) => { hang(s, `${name}${look}-${side}`, side, u, -10); taken.add(u).add(u + 1); };
    if (side === 'r') wide('door', s.wide - 3);
    for (const u of windows[side]) wide('window', u), s.lights.push({kind: 'window', where: 'floor', side, u});
    for (let u = 0; u < long; u++) if (!taken.has(u)) hang(s, `wall${look}-${side}`, side, u, -10);
  }
}
function walls(s, h, kind) {  // past the leader's office, which has its own
  const sides = [['r', CORNER + 1, s.wide - 3], ['l', CORNER + 1, s.deep]], had = PRIVATE[kind.key].windows, windows = {r: had.r.filter(inside), l: had.l.filter(inside)};
  for (const [side, from, to] of sides) for (let u = from; u + 2 <= to; u += kind.glass === side ? 2 : 6) windows[side].push(u);
  shell(s, kind, windows);
  if (!kind.bays) hang(s, 'clock-r', 'r', s.wide - 1, -5);
  for (const [side, from, to] of sides) if (kind.glass !== side) {
    for (let u = from, k = h; u < to; u += 6, k++) {
      for (const [name, at] of (kind.bays ?? BAYS)[side][k % (kind.bays ?? BAYS)[side].length]) {
        const flat = name[0] === '+', bare = name.replace('+', ''), x = u + 2 + at;
        if (x + (LONG[bare.split('-')[0]] ?? 1) > to) continue;
        const spot = side === 'r' ? [x, 0] : [0, x];
        if (!flat && s.blocked.has(spot.map(Math.round).join())) continue;
        flat ? hang(s, bare, side, x, -5) : s.put(bare, ...spot);
        if (bare.startsWith('sconce')) s.lights.push({kind: 'lamp', where: 'air', x: .3, y: x + .5, z: 38, r: 34});
      }
    }
  }
}

// An empty room `W` by `D`, with a square `gone` from its front corner.
function empty(canvas, kind, W, D, gone) {
  const s = new Scene(canvas, W, D);
  s.kind = kind.key;
  s.floored = (x, y) => x >= 0 && y >= 0 && x < W && y < D && !(x >= W - gone && y >= D - gone);
  for (let x = 0; x < W; x++) for (let y = 0; y < D; y++) s.floored(x, y) ? s.lay(`${kind.floor}-${Math.floor(hash(x * 31 + y * 17) * 4)}`, x, y) : s.blocked.add(`${x},${y}`);
  for (let x = 0; x < W; x++) s.lay('lip-r', x, (x < W - gone ? D : D - gone) + .06);
  for (let y = 0; y < D; y++) s.lay('lip-l', (y < D - gone ? W : W - gone) + .06, y);
  return s;
}

// Someone's desk with what's on it, and their chair. `k` varies the desk and the things.
function desk(s, kind, {x, y, turn}, k, off, extra) {
  const put = (name, opts) => s.put(name + (turn ? '-t' : ''), x + (turn ? .95 : 0), y + (turn ? 0 : .95), opts);
  put(kind.desks[k % kind.desks.length]);
  put(off ? kind.dark ?? 'pc-off' : kind.screen ?? (k % 5 === 3 ? 'laptop' : 'pc'), {solid: false, on: 1});
  put(['tumbler', 'cup', 'succulent', 'headphones', 'tablet'][(k * 3 + 1) % 5], {solid: false, on: 2});
  if (extra) put(extra, {solid: false, on: 3});
  s.blocked.add(`${x},${y}`);
}

const inside = u => u + 2 <= CORNER;
// What makes an office somebody's own: rugs, things and their desk. `fits` says whether there's space for a thing `w` by `d` at x, y.
// The server rack is out with the team when there is one, and something else takes its place.
function own(s, kind, h, off, fits = () => true) {
  const plan = PRIVATE[kind.key], things = s.corner ? plan.things.map(([name, ...at]) => [name.startsWith('rack-') ? SCENERY[kind.key] ?? 'plant' : name, ...at]) : plan.things, [x, y, t] = plan.seat, turn = !!t;
  if (plan.rug) rug(s, ...plan.rug.slice(1), plan.rug[0]);
  if (plan.round) s.lay(`roundrug-${plan.round[0]}`, plan.round[1] - 2.5, plan.round[2] - 2.5);
  for (const [name, a, b] of things) {
    if (name[0] === '+') { if (fits(a, 0, 1.5, 1)) hang(s, name.slice(1), name.at(-1), a, -5); continue; }
    if (!fits(a, b, ...WHERE[name].slice(6))) continue;
    s.put(name, a, b);
    if (LAMPS[name]) s.lights.push({kind: 'lamp', where: 'air', x: a + .5, y: b + .5, z: LAMPS[name], r: 30});
  }
  desk(s, kind, {x, y, turn}, h, off, plan.extra);
  // More desk at one end of it, or both, at a right angle to it.
  const at = (i, j) => turn ? [x + j, y + i] : [x + i, y + j], end = turn ? '' : '-t';
  const more = (i, ...on) => { s.put(kind.desks[h % kind.desks.length] + end, ...at(i, 0)); on.forEach((name, k) => s.put(name + end, ...at(i, 0), {solid: false, on: k + 1})); };
  if (plan.side) more(2, ...kind.screen ? [off ? kind.dark ?? 'pc-off' : kind.screen] : ['desklamp', 'tablet']);
  if (plan.side === 'both') more(-1, off ? 'pc-off' : kind.screen);
}

// One person's own office.
function office(canvas, kind, h, off) {
  const plan = PRIVATE[kind.key], s = empty(canvas, kind, ...plan.size, 0);
  shell(s, kind, plan.windows);
  own(s, kind, h, off);
  return s;
}

// The leader's office in a team's room, with a way in on the side of the strip.
function cornerOffice(s, kind, h, off) {
  const {floor, glass, way = 4} = PRIVATE[kind.key], front = CORNER - 1, along = !!kind.shift[0];
  for (let x = 0; x < CORNER; x++) for (let y = 0; y < CORNER; y++) s.lay(`${floor}-${Math.floor(hash(x * 31 + y * 17) * 4)}`, x, y);
  const [i, j] = along ? [way, front] : [front, way], floored = s.floored;
  s.corner = (x, y) => x < CORNER && y < CORNER;
  s.floored = (x, y) => s.corner(x, y);  // so its rug ends at the glass
  own(s, kind, h, off, (x, y, w, d) => x + w <= CORNER && y + d <= CORNER && !(x <= i && i < x + w && y <= j && j < y + d));
  s.floored = floored;
  for (let v = 0; v < CORNER; v++) {
    if (!along || v !== way) s.put(`glass-${glass}`, v, CORNER), s.shutOff([v, front], [v, CORNER]);
    if (along || v !== way) s.put(`glass-${glass}-t`, CORNER, v), s.shutOff([front, v], [CORNER, v]);
  }
  for (const [x, y] of [[CORNER, CORNER], ...[way, way + 1].map(v => along ? [v, CORNER] : [CORNER, v])]) s.put(`glasspost-${glass}`, x, y);
}
const LAMPS = {floorlamp: 34, candles: 30};

// `team` is [{n: place, off: screen dark}].
export function furnish(canvas, id, team, kind = kindOf(id)) {
  const h = Math.floor(hash(id) * 997);
  if (alone(team)) return office(canvas, kind, h, team[0].off);
  const S = sized(kind, team), [w, d] = (kind.size ?? SQUARE)(S), [dx, dy] = kind.shift, [W, D] = [w + dx, d + dy], s = empty(canvas, kind, W, D, kind.cut?.(S) ?? 0);
  cornerOffice(s, kind, h, team.find(p => p.n === LEAD)?.off ?? true);
  // Where the desks and their chairs are comes first, so nothing against a wall is put on top of one.
  const taken = kind.places.filter(q => q.need <= S), tiles = f => { for (const {x, y} of taken) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) f(`${x + i},${y + j}`); };
  tiles(t => s.blocked.add(t));
  walls(s, h, kind);  // walls first: they stand behind everything
  tiles(t => s.blocked.delete(t));
  kind.ground({wide: w, deep: d, floored: (x, y) => x >= 0 && y >= 0 && s.floored(x + dx, y + dy), put: (name, x, y, how) => s.put(name, x + dx, y + dy, how), lay: (name, x, y) => s.lay(name, x + dx, y + dy),
    lights: {push: l => s.lights.push({...l, x: l.x + dx, y: l.y + dy})}}, S);  // it only knows the team's floor

  const full = new Set(team.map(p => p.n));
  for (const {n, off} of team) if (n !== LEAD) desk(s, kind, kind.places[n], n + h, off);
  taken.forEach(({x, y}, n) => {  // something to look at instead of an empty desk
    if (!full.has(n) && !kind.centre?.(x - dx, y - dy)) kind.fill[(n + h) % kind.fill.length](s, x, y);
  });
  for (const x of [W - 3, W - 2]) s.blocked.delete(`${x},0`);  // the way out
  return s;
}

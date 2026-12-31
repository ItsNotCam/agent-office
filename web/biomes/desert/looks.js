// What there is to know about the desert's sprites, drawn by pixel/medina.py and pixel/desert.py. See the head of biomes/meadow/looks.js.
// The solids have to be what each was drawn from, as the view from a train wraps the sprite round them.
import {ball, box, rounded, ring, tube} from '../../solids.js';

const same = () => '', still = () => '-0';
const LOBBY = 'c5742e eba349 fbd07d fff1c4 e68a22 f8b23c ffd873 c06216';
const GAUGES = ['cpu', 'gpu', 'ram', 'disk'];

// A wind catcher, its cap and all.
const catcher = (x, y, z, w, h) => [box(x, y, z, w, w, h), box(x - .9, y - .9, z + h, w + 1.8, w + 1.8, 1.4)];
// A dome, and its knob of brass, as pixel/medina.py builds them.
const dome = (x, y, z, r, tall, knob = true) => [ball(x, y, z, r, tall), ...knob ? [ball(x, y, z + tall + .6, 1.3), box(x - .3, y - .3, z + tall + 1.4, .6, .6, 4)] : []];
// The teeth all round a crenellated edge.
const merlons = (x0, x1, z, step, size, high) => {
  const along = Math.floor((x1 - x0 - size) / step), at = k => x0 + k * step;
  return [...Array.from({length: along + 1}, (_, k) => [[at(k), x0], [at(k), x1 - size]]), ...Array.from({length: Math.max(0, along - 1)}, (_, k) => [[x0, at(k + 1)], [x1 - size, at(k + 1)]])]
    .flat().map(([x, y]) => box(x, y, z, size, size, high));
};
const jar = (x, y, z = 0) => [ball(x, y, z + 2, 2, 2.4)];
const pot = (x, y, z) => [tube(x, y, z, 1.6, 2), ball(x, y, z + 3.2, 1.84, 1.6)];

// What's here has to be what pixel/medina.py draws, as `test_the_desert_has_no_solid_that_nothing_is_drawn_on` checks.
const styles = {
  dzkasbah: {above: 20, turn: same, lobby: LOBBY, roof: () => [...merlons(2, 46, 2, 12, 4, 4), box(14, 14, 2, 20, 20, 7), box(13, 13, 9, 22, 22, 1.4)]},
  dzarcade: {above: 17, turn: same, lobby: LOBBY, roof: () => [...[10, 36].flatMap(x => [10, 36].map(y => box(x, y, 2, 1.6, 1.6, 9))), box(8, 8, 11, 31.6, 31.6, 1.6)]},
  dzwhite: {above: 24, turn: same, lobby: LOBBY, roof: () => [tube(24, 24, 2, 13, 3), ...dome(24, 24, 5, 12.4, 12)]},
  dzrose: {above: 28, turn: same, lobby: LOBBY, roof: () => [box(13, 13, 2, 22, 22, 8), ...dome(24, 24, 10, 10, 11)]},
  dzsolar: {above: 24, turn: same, lobby: LOBBY,
    roof: () => [...[8, 22].flatMap(y => [0, 1, 2, 3].map(k => box(8, y + k * 2.6, 6.4 - k * 1.1, 20, 2.6, .7))), tube(36, 34, 2, 6, 9), tube(36, 34, 11, 6.6, 1)]},
  dzdome: {above: 33, turn: still, lobby: LOBBY, outline: (k, o) => ring(8, 21.5 + o, 22.5),
    roof: () => [tube(24, 24, 2, 15, 6), tube(24, 24, 8, 16, 1.4), ...dome(24, 24, 9.4, 14.6, 15), ...dome(24, 41.4, 2, 3, 3.4, false), ...dome(41.4, 24, 2, 3, 3.4, false)]},
  dzbadgir: {above: 33, turn: still, lobby: LOBBY, outline: (k, o) => rounded(5 - o, 43 + o, 4),
    roof: () => [...merlons(6, 42, 2, 6.6, 2.8, 3.4), ...catcher(10, 10, 2, 15, 28), ...catcher(28, 12, 2, 9, 17), ball(16, 34, 2, 7, 6), ...jar(34, 34, 2)]},
  dzminar: {above: 37, turn: still, lobby: LOBBY, outline: (k, o) => ring(20, 19 + o), ledge: 1.2,
    roof: () => [tube(24, 24, 2, 11, 10), tube(24, 24, 12, 13.4, 1.6), tube(24, 24, 13.6, 8, 3), ball(24, 24, 21, 10.4, 8), ball(24, 24, 28, 4.4, 4), ball(24, 24, 32.6, 1.6), box(23.6, 23.6, 34, .8, .8, 6),
      ...ring(8, 17.4, 22.5).flatMap(([x, y]) => [box(x - .9, y - .9, 2, 1.8, 1.8, 5), ball(x, y, 7, 1.4)])]},
  dzpigeon: {above: 19, turn: still, lobby: LOBBY, outline: (k, o) => ring(20, 20.5 + o),
    roof: () => [...ring(10, 18, 9).flatMap(([x, y]) => [tube(x, y, 2, 2.6, 5), ball(x, y, 7, 2.6, 2.4)]), tube(24, 24, 2, 11, 7),
      ...ring(6, 8, 30).flatMap(([x, y]) => [tube(x, y, 9, 1.9, 4), ball(x, y, 13, 1.9, 1.8)]), ...dome(24, 24, 9, 6, 7)]},
  dzriad: {above: 17, turn: still, lobby: LOBBY, outline: (k, o) => rounded(5 - o, 43 + o, 15),
    roof: () => [box(15, 15, 2, 18, 18, 2.6), ...[[10, 10], [38, 12], [11, 37]].flatMap(([x, y]) => [box(x - .7, y - .7, 3, 1.4, 1.4, 12), ball(x, y, 14, 5, 3)]),
      ...[34, 41].flatMap(x => [30, 39].map(y => box(x, y, 3, .8, .8, 9))), box(33.4, 29.4, 12, 9, 11, .8), ...pot(24, 37, 3), ...pot(37, 22, 3), ...pot(20, 8, 3)]},
};

// A small house's walls and the lip round its roof, and its windows, of which those in indigo are lit at night.
const house = (x, y, w, d, h) => [box(x, y, 0, w, d, h), box(x - .4, y - .4, h, w + .8, d + .8, 1.2)];
const small = solids => ({windows: ['', '221e4e', '221e4e'], solids});
// A camel lying down, as pixel/medina.py builds it: anything looser than this smears its picture over blank sides.
const camel = (x, y) => [box(x, y, 0, 7, 4, 3.4), ball(x + 3, y + 2, 3.6, 2.2, 1.8), box(x + 6.4, y + 1.2, 2.4, 1.6, 1.6, 5), box(x + 6.4, y + 1.2, 6.6, 3.4, 1.6, 1.8)];
// A market stall, its posts under a striped awning and its counter, and a jar.
const stall = (x, y) => [...[x, x + 13].flatMap(u => [box(u, y, 0, .8, .8, 8), box(u, y + 9, 0, .8, .8, 8)]), box(x + 1, y + 7, 0, 12, 3, 5), box(x - .4, y - .4, 8, 14.8, 10.8, 2.4)];
const low = {
  'dz-low-souk': small([...house(0, 0, 40, 9, 12), ...stall(2, 13), ...stall(23, 13), ...jar(19, 32), ...jar(20, 37), ...jar(37, 25)]),
  'dz-low-riad': small([...house(0, 0, 40, 9, 15), ...house(0, 9, 9, 22, 13), ...house(31, 9, 9, 22, 13), ...house(0, 31, 40, 9, 10), box(14, 14, 0, 12, 12, 1.6)]),
  'dz-low-houses': small([...house(1, 1, 17, 16, 11), ...house(22, 0, 17, 17, 16), ...house(0, 22, 16, 16, 9), ...house(23, 23, 16, 15, 12), ball(9.5, 9, 12, 6, 5), ball(30.5, 8, 17, 6.4, 6)]),
  'dz-low-caravan': small([...house(0, 0, 40, 10, 13), ...house(0, 10, 8, 30, 9), box(8, 36, 0, 9, 4, 10), box(29, 36, 0, 11, 4, 10), box(17, 36, 9, 12, 4, 3), ...camel(12, 14), ...camel(24, 19), ...camel(14, 26), box(30, 28, 0, 7, 5, 4), box(31, 29, 4, 5, 3, 2.4)]),
  'dz-low-hammam': small([...house(0, 4, 34, 32, 9), ...[7, 18, 28].flatMap(x => [11, 28].map(y => ball(x, y, 10.2, 5.4, 5))), ball(18, 20, 10.2, 8, 8), tube(37, 8, 0, 2.6, 24), tube(37, 8, 24, 3.2, 1.6)]),
  'dz-low-tower': small([...house(0, 0, 20, 22, 22), ...catcher(4, 4, 23.2, 10, 18), ...house(22, 14, 17, 24, 12), box(22.4, 16, 16, 16, 14, 1.6)]),
};

export default {
  styles,
  low,
  centers: {
    dzdc: {
      lights: '43bea3 4a72bf 73a0da 8fe3c4 9f7db4 cbb0d6 e0735a f3a88a f8b23c ffd873',
      solids(rest) {
        const towers = (z, h) => [[2.6, 45.4], [45.4, 2.6], [45.6, 45.6], [2.6, 2.6]].map(([x, y]) => tube(x, y, z, 2.6, h));
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26), ...towers(0, 34)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), tube(24, 24, 2, 8, 6), ...[[7, 7], [31, 7], [7, 31], [31, 31]].flatMap(([x, y]) => catcher(x, y, 2, 10, 16))];
        const gauge = GAUGES.indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {},
  tiles: {'dz-pave': 'paved', 'dz-court': 'land', 'dz-sand': 'land', 'dz-water': 'clear', 'dz-lane': 'street', 'dz-lane-x': 'street', 'dz-lane-y': 'street', 'dz-fountain': 'bare'},
  others: {'dz-lantern': {glow: 'fbd07d eba349 fff1c4'}, 'dz-citytower': {glow: 'eba349 fbd07d'}, 'dz-gate': {glow: 'eba349 fbd07d fff1c4'}, 'dz-string': {glow: 'fbd07d fff1c4 eba349 da5c48 f08b66 43bea3 8fe3c4'}},
  shine: 'ffe8aa e85c38 ffd87a ffca6e',
};

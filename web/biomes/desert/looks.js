// What there is to know about the desert's sprites, drawn by pixel/medina.py and pixel/desert.py. See the head of biomes/meadow/looks.js.
// The solids have to be what each was drawn from, as the view from a train wraps the sprite round them.
import {ball, box, rounded, ring, tube} from '../../solids.js';

const same = () => '', still = () => '-0';
const LOBBY = 'c5742e eba349 fbd07d fff1c4 e68a22 f8b23c ffd873 c06216';
const GAUGES = ['cpu', 'gpu', 'ram', 'disk'];

// A wind catcher, its cap and all.
const catcher = (x, y, z, w, h) => [box(x, y, z, w, w, h), box(x - .9, y - .9, z + h, w + 1.8, w + 1.8, 1.4)];
// A pavilion of four posts, with a dome on top.
const pavilion = (x, y, r) => {
  const w = 12 * r, tall = 9 * r;
  return [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => box(x + u * w / 2 - .8, y + v * w / 2 - .8, 2, 1.6, 1.6, tall + 1)), box(x - w / 2 - 1.6, y - w / 2 - 1.6, tall + 3, w + 3.2, w + 3.2, 1.2), ball(x, y, tall + 4.2, w / 2 + .4, w / 2 + 1)];
};

const styles = {
  dzkasbah: {above: 20, turn: same, lobby: LOBBY,
    roof: () => [...[[2, 2], [38, 2], [2, 38]].map(([x, y]) => box(x, y, 2, 8, 8, 8)), box(27, 26, 2, 11, 11, 7), box(26.2, 25.2, 9, 12.6, 12.6, 1.4), box(13.4, 23.4, 8, 11.4, 13.6, .8)]},
  dzarcade: {above: 17, turn: same, lobby: LOBBY,
    roof: () => [...[7, 18, 29].flatMap(x => [8, 21].map(y => box(x, y, 2, 1.6, 1.6, 9))), box(5.6, 6.6, 11, 26.6, 17.4, 2)]},
  dzwhite: {above: 24, turn: same, lobby: LOBBY, roof: () => [tube(16, 16, 2, 11, 3), ball(16, 16, 5, 10.4, 10), box(15.4, 15.4, 15, 1.2, 1.2, 6)]},
  dzrose: {above: 28, turn: same, lobby: LOBBY,
    roof: () => [...pavilion(24, 24, 1), ...[[8.4, 37.6], [37.6, 8.4], [37.6, 37.6], [8.4, 8.4]].flatMap(([x, y]) => pavilion(x, y, .5))]},
  dzsolar: {above: 24, turn: same, lobby: LOBBY,
    roof: () => [...[7, 17, 27].flatMap(y => [7, 19].map(x => box(x, y, 2, 10.6, 7.2, 4))), ...catcher(32, 30, 2, 9, 17), tube(37, 13, 4, 5, 8), tube(37, 13, 12, 5.6, 1)]},
  dzdome: {above: 33, turn: still, lobby: LOBBY, outline: (k, o) => ring(8, 21.5 + o, 22.5), ledge: 1.2,
    roof: () => [tube(24, 24, 2, 15, 6), tube(24, 24, 8, 16, 1.4), ball(24, 24, 9.4, 14.6, 15), box(23.5, 23.5, 24, 1, 1, 8)]},
  dzbadgir: {above: 33, turn: still, lobby: LOBBY, outline: (k, o) => rounded(5 - o, 43 + o, 4),
    roof: () => [...catcher(10, 10, 2, 15, 28), ...catcher(28, 12, 2, 9, 17), ball(16, 34, 2, 7, 6)]},
  dzminar: {above: 37, turn: still, lobby: LOBBY, outline: (k, o) => ring(20, 19 + o), ledge: 2.8,
    roof: () => [tube(24, 24, 2, 11, 10), tube(24, 24, 12, 13.4, 1.6), tube(24, 24, 13.6, 8, 3), ball(24, 24, 21, 10.4, 8), ball(24, 24, 28, 4.4, 4), box(23.6, 23.6, 32, .8, .8, 8)]},
  dzpigeon: {above: 19, turn: still, lobby: LOBBY, outline: (k, o) => ring(20, 20.5 + o), ledge: 1.4,
    roof: () => [...ring(10, 18, 9).map(([x, y]) => tube(x, y, 2, 2.6, 7)), tube(24, 24, 2, 11, 7), ball(24, 24, 9, 6, 7)]},
  dzriad: {above: 17, turn: still, lobby: LOBBY, outline: (k, o) => rounded(5 - o, 43 + o, 15), ledge: 2.4,
    roof: () => [box(15, 15, 2, 18, 18, 2.6), ...[[10, 10], [38, 12], [11, 37]].flatMap(([x, y]) => [box(x - .7, y - .7, 2, 1.4, 1.4, 13), ball(x, y, 13, 5.4, 4)]), box(33.4, 29.4, 12, 9, 11, .8)]},
};

// A small house's walls and the lip round its roof, and its windows, of which those in indigo are lit at night.
const house = (x, y, w, d, h) => [box(x, y, 0, w, d, h), box(x - .4, y - .4, h, w + .8, d + .8, 1.2)];
const small = solids => ({windows: ['', '221e4e', '221e4e'], solids});
const low = {
  'dz-low-souk': small([...house(0, 0, 40, 9, 12), ...[[2, 13], [23, 13], [3, 28], [24, 29]].flatMap(([x, y]) => [box(x, y + 7, 0, 13, 3, 5), box(x - .4, y - .4, 8, 14.8, 10.8, 2.4)])]),
  'dz-low-riad': small([...house(0, 0, 40, 9, 15), ...house(0, 9, 9, 22, 13), ...house(31, 9, 9, 22, 13), ...house(0, 31, 40, 9, 10), box(14, 14, 0, 12, 12, 1.6), ball(27.7, 27.7, 16, 6, 5)]),
  'dz-low-houses': small([...house(1, 1, 17, 16, 11), ...house(22, 0, 17, 17, 16), ...house(0, 22, 16, 16, 9), ...house(23, 23, 16, 15, 12), ball(9.5, 9, 12, 6, 5), ball(30.5, 8, 17, 6.4, 6)]),
  'dz-low-caravan': small([...house(0, 0, 40, 10, 13), ...house(0, 10, 8, 30, 9), box(8, 36, 0, 9, 4, 10), box(29, 36, 0, 11, 4, 10), box(17, 36, 9, 12, 4, 3), box(12, 14, 0, 9, 4, 6), box(24, 19, 0, 9, 4, 6), box(14, 26, 0, 9, 4, 6)]),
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

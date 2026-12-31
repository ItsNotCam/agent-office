// Facts about its sprites: their shapes in 3D and their lights. pixel/solar.py draws them. No snow lies on any of them, as they're under glass.
import {ball, block, box, ring, rounded, tube} from '../../solids.js';

const same = () => '', still = () => '-0', two = k => `-${k % 2}`, eight = k => `-${Math.min(7, k)}`;
const LOBBY = 'f0fbfb b7e2ec 7fbdd2 4a8dab ffe08a fff4c9', LAMPS = 'ffe08a fff4c9 f0fbfb';
const disc = (r, x = 24, y = 24) => ring(20, r, 0, x, y), slab = (points, z, h) => ({points, z, h});
const tree = (x, y, z, r, trunk = 3) => ball(x, y, z + trunk + r * .8, r);
const tier = k => Math.max(12, 21.5 - 1.3 * k), CORNERS = [[15, 32, 11], [32, 15, 11], [30, 30, 12]];
const GLOW = {glow: 'ffe08a fff4c9'};

export default {
  styles: {
    sunspire: {above: 46, turn: still, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => disc(16.4 + o), roof: () => [ball(24, 24, 2, 15.6, 36, 0), box(23.5, 23.5, 36, 1, 1, 9)]},
    tiers: {above: 24, turn: eight, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => disc(tier(k) + o), roof: k => [slab(disc(tier(k) * .58), 2, 6.6), ball(24, 24, 8.6, tier(k) * .5, tier(k) * .42, 0)]},
    terrace: {above: 18, turn: two, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => rounded(5 - o, 43 + o, 9), ledge: 1.4, roof: () => [slab(rounded(7.5, 27.5, 6), 2, 9.4), box(10, 10, 11.4, 15, 14, 3), tree(35, 21, 1.8, 3.6), tree(15, 36, 1.8, 4), tree(24, 38, 1.8, 2.8)]},
    crystal: {above: 25, turn: still, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => ring(8, 21 + o, 22.5), roof: () => [ball(24, 24, 2.2, 19, 17, 0), tube(24, 24, 18, 3.6, 2)]},
    villa: {above: 16, turn: two, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => rounded(5 - o, 43 + o, 15), roof: () => [slab(rounded(8.5, 28.5, 9), 2.3, 8.6), box(11, 11, 10.6, 15, 14, 3), tree(34, 20, 2.3, 3), tree(18, 36, 2.3, 4), tree(27, 39, 2.3, 2.6)]},
    frame: {above: 14, turn: two, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => [[44 + o, 44 + o], [4 - o, 44 + o], [4 - o, 4 - o], [44 + o, 4 - o]], roof: () => [box(6, 25, 9.4, 36, 17, 2), box(8, 7, 2.3, 15, 14, 3), box(26, 7, 2.3, 15, 14, 3)]},
    lattice: {above: 12, turn: two, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => rounded(5 - o, 43 + o, 5), roof: () => [box(9, 9, 2.4, 17, 12, 3), box(9, 23, 2.4, 17, 12, 3), ...[[34, 12], [35, 24], [33, 36], [22, 39]].map(([x, y]) => tree(x, y, 2.4, 3.4))]},
    petal: {above: 37, turn: still, lobby: LOBBY, lamps: LAMPS, outline: (k, o) => disc(20.5 + o), base: () => [slab(disc(23), 0, 14)], floor: () => CORNERS.map(([x, y, r]) => slab(disc(r, x, y), 0, 11)),
      roof: () => CORNERS.map(([x, y, r], n) => ball(x, y, 1.6, r, n === 2 ? 31 : 20, 0))},
  },
  low: {
    'sol-rotunda': {windows: ['', '9c906e', '9d9988'], solids: [slab(disc(18, 20, 20), 0, 12.8), slab(disc(10.6, 20, 20), 12.8, 6.6), ball(20, 20, 19.4, 9, 8, 0)]},
    'sol-villa': {windows: ['', '9c906e', '9d9988'], solids: [slab(rounded(2, 26, 8), 0, 13.8), box(6, 6, 13.8, 16, 14, 3), slab(rounded(0, 19, 6).map(([x, y]) => [x + 1, y + 20]), 0, 9.8), slab(rounded(0, 14, 5).map(([x, y]) => [x + 24, y + 24]), 0, 1)]},
    'sol-row': {windows: ['', '9c906e', '9d9988'], solids: [[2, 15], [15, 11], [28, 15]].flatMap(([y, h]) => [box(4, y, 0, 32, 12, h + 1.4), box(6, y + 1.5, h + 1.4, 13, 9, 3)])},
    'sol-glass': {windows: ['', '9c906e', '9d9988'], solids: [box(1, 5, 0, 38, 28, 1.4), box(2, 6, 1.4, 36, 26, 8), ...[0, 1, 2, 3, 4, 5].map(k => box(2, 6 + 2 * k, 9.4 + 1.5 * k, 36, 26 - 4 * k, 1.5))]},
    'sol-market': {windows: ['', '9c906e', '9d9988'], solids: [slab(rounded(1, 39, 12), 0, .8), ball(14, 14, 12, 7), ...[[22, 4], [4, 24], [23, 23]].flatMap(([x, y]) => [box(x, y, .8, 13, 9, 4), box(x - 1, y - 1, 10, 15, 12, 3)])]},
    'sol-orchard': {windows: ['', '9c906e', '9d9988'], solids: [slab(rounded(0, 40, 9), 0, .6), slab(disc(9, 13, 13), .6, 8), ball(13, 13, 8.6, 12, 7, 0), ...[[33, 7], [33, 19], [33, 31], [8, 33], [20, 33]].map(([x, y]) => ball(x, y, 7, 4.4))]},
  },
  centers: {
    glade: {
      lights: '90e4d1 d9faf0 ea6cab f8a4ca 74b0d9 bde0f1 ffe08a fff4c9 e0735a f3a88a',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [slab(rounded(2.2, 45.8, 7), 0, 4), slab(rounded(3, 45, 7), 4, 26)];
        if (rest.startsWith('-up')) return [slab(rounded(3.4, 44.6, 7), 0, 14)];
        if (rest.startsWith('-roof')) return [slab(rounded(2, 46, 7), 0, 2), slab(disc(11.4, 31, 31), 2, .8), slab(disc(10.6, 15, 15), 2, 3), ball(15, 15, 5, 9.8, 10, 0)];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {'sol-ruin': {snow: null, part: .16}, 'sol-dead': {snow: null, part: .3}, 'sol-wreck': {snow: null, part: .3}, 'sol-stump': {snow: null, part: .4}, 'sol-rubble': {snow: null, part: .4}},
  tiles: {}, others: {},
  shine: 'ffe08a ffd68a fff0be ff604c 80ecde',
};

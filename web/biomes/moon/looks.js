// What there is to know about the sprites that only the moon has, see looks.js of the meadow. The shapes are those of pixel/luna.py.
import {ball, box, ring, rounded, tube} from '../../solids.js';

const still = () => '-0', LOBBY = 'fbd07d fff1c4 eba349 cbe4e9 e6f4f3 9fe0f3', cross = (k, o) => { const [w, d] = k % 2 ? [9, 3] : [3, 9]; return [[48 - w + o, 48 - d + o], [w - o, 48 - d + o], [w - o, d - o], [48 - w + o, d - o]]; };

export default {
  styles: {
    lunahab: {above: 21, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => rounded(4 - o, 44 + o, 13), roof: () => [{points: rounded(11, 37, 9), z: 2, h: 5}, tube(18, 30, 7, 4, 3), box(27, 14, 7, 7, 7, 4)]},
    lunacan: {above: 26, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => ring(20, 20 + o), roof: () => [tube(24, 24, 2, 16, 3), tube(24, 24, 5, 12, 2), ball(24, 24, 18, 9, 8, .9)]},
    lunaobs: {above: 22, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => ring(8, 21.5 + o, 22.5), roof: () => [tube(24, 24, 2, 17, 4), ball(24, 24, 6, 16, 15, 0)]},
    lunagarden: {above: 15, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => rounded(8 - o, 40 + o, 9), ledge: 3.4, roof: () => [{points: rounded(9, 39, 10), z: 2, h: 2}, ...[[16, 17, 4], [27, 14, 3.4], [33, 24, 4], [18, 30, 3.4], [28, 32, 4], [24, 23, 3]].map(([x, y, q]) => ball(x, y, 6.4, q))]},
    lunafoil: {above: 27, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => ring(6, 21.5 + o, 30), roof: () => [tube(24, 24, 2, 9, 4), box(23, 23, 6, 2, 2, 11), box(2, 14, 15, 18, 20, 1.2), box(28, 14, 15, 18, 20, 1.2)]},
    lunacross: {above: 21, turn: k => `-${k % 2}`, lobby: LOBBY, snow: '', outline: cross, roof: () => [box(12, 12, 2, 24, 24, 3), box(13, 13, 5, 8, 23, 8), box(23, 13, 5, 8, 23, 8)]},
    lunadisk: {above: 28, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => ring(20, 18 + o), ledge: 4, roof: () => [ball(24, 24, 2, 19, 8, 0), tube(24, 24, 8, 6, 3), tube(24, 24, 11, 3.4, 4)]},
    lunaspire: {above: 34, turn: still, lobby: LOBBY, snow: '', outline: (k, o) => ring(20, 16 + o), roof: () => [[14.6, 0], [12.6, 1], [10, 2], [7, 3], [4, 4]].map(([r, q]) => tube(24, 24, 2 + 4 * q, r, 4))},
  },
  low: {
    'luna-low-vault': {snow: null, solids: [11, 30].map(y => box(2, y - 8.5, 0, 37.4, 17, 9))},
    'luna-low-green': {snow: null, solids: [[14, 14, 13], [31, 31, 9], [32, 9, 7], [9, 33, 7]].map(([x, y, r]) => ball(x, y, 0, r + 1, r * .9, 0))},
    'luna-low-homes': {snow: null, solids: [[12, 11, 11], [31, 13, 8], [13, 31, 8.6], [32, 32, 8]].map(([x, y, r]) => ball(x, y, 0, r, r * .95, 0))},
    'luna-low-lab': {snow: null, solids: [box(2, 4, 0, 36, 20, 16), box(24, 28, 0, 12, 9, 6), box(12, 32, 0, 2, 2, 6), ball(13, 33, 9, 7, 6, .9)]},
    'luna-low-tanks': {snow: null, solids: [[12, 12, 9], [32, 12, 7.5], [12, 32, 7.5], [32, 32, 7.5]].flatMap(([x, y, r]) => [tube(x, y, 0, r * .6, 5), ball(x, y, 4 + r, r, r, 1)])},
    'luna-low-power': {snow: null, solids: [box(26, 26, 0, 13, 13, 8), box(2, 2, 0, 18, 12, 6.2), box(22, 2, 0, 18, 12, 6.2), box(2, 20, 0, 18, 12, 6.2)]},
  },
  centers: {
    lunavault: {
      lights: '76c2d8 b4e6ef f2ffff 64b5a4 a3dcc4 e0735a f3a88a fbd07d fff1c4 9f7db4 cbb0d6 53769b 8bb0cf', snow: '',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), ...[0, 1, 2, 3, 4, 5].map(k => box(6 + k * 6.4, 6, 2, 1.8, 36, 10.4))];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {}, tiles: {}, others: {'luna-': {snow: null}, 'lunarail-': {snow: null}, 'lunamag-': {snow: null}}, shine: '',
};

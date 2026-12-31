// What there is to know about the sprites that only the station has, see looks.js of the meadow. The shapes are those of pixel/station.py.
import {ball, box, ring, rounded, tube} from '../../solids.js';

const {min} = Math, still = () => '-0', LOBBY = 'fbd07d fff1c4 eba349';
const can = r => (k, o) => ring(20, r + o), soft = (half, r = 13) => (k, o) => rounded(24 - half - o, 24 + half + o, r), steps = (k, o) => soft(21 - 1.7 * min(7, k), 14 - .8 * min(7, k))(k, o);
const cap = (r, high) => k => [ball(24, 24, 2, typeof r === 'function' ? r(min(7, k)) : r, high, 0), tube(24, 24, high - .6, 5.4, 3.6), tube(24, 24, high + 3, 3.8, 1.6)], slimmer = k => 19 - 1.7 * k;
const style = (above, outline, roof, turn = still) => ({above, turn, lobby: LOBBY, snow: '', outline, roof});

export default {
  styles: {
    stnband: style(26, can(20), cap(18.4, 11), k => `-${k % 2}`),
    stnteal: style(24, steps, cap(slimmer, 9), k => `-${min(7, k)}`),
    stncoral: style(20, soft(20), () => [...[12, 19, 26].map(y => box(9, y, 2, 21, 1.4, 9)), ball(37, 14, 7, 5), ball(37, 27, 7, 5)]),
    stnrose: style(28, can(20.6), cap(19, 13)),
    stndish: style(34, soft(19, 11), () => [tube(24, 24, 2, 7, 4), ball(24, 24, 16, 13, 10, .9)]),
    stnslate: style(26, soft(19.5, 12), () => [tube(24, 24, 2, 9, 4), box(22.6, 22.6, 6, 2.8, 2.8, 9), box(17, -8, 14, 14, 27, 1), box(17, 29, 14, 14, 27, 1)]),
    stnamber: style(24, steps, cap(slimmer, 9), k => `-${min(7, k)}`),
  },
  low: {
    'stn-low-green': {snow: null, solids: [box(0, 2, 0, 42, 38, 2), ...[11.5, 30.5].flatMap(y => [7, 21, 35].map(x => ball(x, y, 2, 8.6, 9.5, 0)))]},
    'stn-low-crates': {snow: null, solids: [box(2, 3, 0, 18, 11, 9), box(23, 4, 0, 16, 11, 9), box(3, 20, 0, 18, 11, 9), box(5, 21, 9, 14, 9, 8), box(26, 22, 0, 11, 16, 9)]},
    'stn-low-vents': {snow: null, solids: [box(2, 4, 0, 36, 32, 8), ...[[11, 13], [29, 13], [11, 28], [29, 28]].map(([x, y]) => tube(x, y, 8, 6.4, 2.6))]},
    'stn-low-cafe': {snow: null, solids: [box(1, 1, 0, 40, 40, 1.6), tube(21, 21, 1.6, 17.4, 9.6), ball(21, 21, 11.2, 15, 9, 0), tube(21, 21, 19.6, 3.4, 2)]},
    'stn-low-tanks': {snow: null, solids: [[12, 12, 8.4, 15], [30, 12, 7, 11], [12, 30, 7, 11], [30, 30, 7.6, 13]].flatMap(([x, y, r, h]) => [tube(x, y, 0, r, h + 1.6), tube(x, y, 1.6 + h, r * .6, 2)])},
    'stn-low-pad': {snow: null, solids: [box(0, 0, 0, 42, 42, 2.2), box(10, 9, 6, 9, 24, 1.4), ball(21, 21, 7, 6, 4, .9)]},
  },
  centers: {
    stnhub: {
      lights: '64b5a4 a3dcc4 e0735a f3a88a fbd07d fff1c4 9f7db4 cbb0d6 68bde0 9fe0f3', snow: '',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [tube(24, 24, 0, 23, 4), tube(24, 24, 4, 21.5, 26)];
        if (rest.startsWith('-up')) return [tube(24, 24, 0, 21.5, 14)];
        if (rest.startsWith('-roof')) return [tube(24, 24, 0, 22.6, 2), ...[[13.5, 13.5], [34.5, 13.5], [13.5, 34.5], [34.5, 34.5]].map(([x, y]) => tube(x, y, 2, 8.4, 3)), tube(24, 24, 2, 3.4, 8)];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        if (gauge < 0) return null;
        const at = (a, r) => { const t = (108 - 42 * gauge + a) * Math.PI / 180; return [24 + r * Math.cos(t), 24 + r * Math.sin(t)]; };
        return [{points: [at(-15, 21.9), at(-5, 21.9), at(5, 21.9), at(15, 21.9), at(15, 20), at(-15, 20)], z: 6.6, h: 19.4, front: true}];
      },
    },
  },
  plants: {}, tiles: {}, others: {'stn-': {snow: null}}, shine: '',
};

// What there is to know about the sprites that only the station has, see looks.js of the meadow. The shapes are those of pixel/station.py.
import {ball, box, ring, tube} from '../../solids.js';

const {min} = Math, still = () => '-0', LOBBY = 'fbd07d fff1c4 eba349';
const block = half => (k, o) => { const [x, y, w] = [24 - half - o, 24 - half - o, 2 * (half + o)]; return [[x + w, y + w], [x, y + w], [x, y], [x + w, y]]; };
const steps = (k, o) => block(21 - 2.1 * min(7, k))(k, o), stacked = () => [box(19, 19, 2, 10, 10, 6)], lantern = () => [tube(24, 24, 2, 11, 5), tube(24, 24, 7, 6, 4)];
const style = (above, outline, roof, turn = still) => ({above, turn, lobby: LOBBY, snow: '', outline, roof});

export default {
  styles: {
    stnband: style(24, (k, o) => ring(20, 20 + o), lantern, k => `-${k % 2}`),
    stnteal: style(22, steps, stacked, k => `-${min(7, k)}`),
    stncoral: style(20, block(20), () => [box(10, 12, 2, 13, 11, 5), tube(33, 17, 2, 5, 3), box(14, 29, 2, 18, 8, 4)]),
    stnrose: style(24, (k, o) => ring(6, 21.5 + o, 30), lantern),
    stndish: style(34, block(18.5), () => [box(20, 20, 2, 8, 8, 4), ball(24, 24, 16, 13, 10, .9)]),
    stnslate: style(26, block(19.5), () => [box(13, 13, 2, 22, 22, 6), box(18, 18, 8, 12, 12, 5)]),
    stnamber: style(22, steps, stacked, k => `-${min(7, k)}`),
  },
  low: {
    'stn-low-green': {snow: null, solids: [box(1, 3, 0, 40, 34, 2), ...[5, 21].map(y => box(3, y, 2, 36, 13, 6))]},
    'stn-low-crates': {snow: null, solids: [box(2, 3, 0, 18, 11, 9), box(23, 4, 0, 16, 11, 9), box(3, 20, 0, 18, 11, 9), box(5, 21, 9, 14, 9, 8), box(26, 22, 0, 11, 16, 9)]},
    'stn-low-vents': {snow: null, solids: [box(2, 4, 0, 36, 32, 8), ...[[11, 13], [29, 13], [11, 28], [29, 28]].map(([x, y]) => tube(x, y, 8, 6.4, 2.6))]},
    'stn-low-cafe': {snow: null, solids: [box(4, 4, 0, 26, 18, 11), box(3, 3, 11, 28, 20, 2)]},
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

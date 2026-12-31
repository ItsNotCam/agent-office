// What there is to know about the sprites that only the station has, see looks.js of the meadow. The shapes are those of pixel/station.py.
import {ball, box, square, tube} from '../../solids.js';

const {min} = Math, LOBBY = 'fbd07d fff1c4 eba349';
const octo = (half, cut, at = 24) => { const a = at - half, b = at + half; return [[b, b - cut], [b - cut, b], [a + cut, b], [a, b - cut], [a, a + cut], [a + cut, a], [b - cut, a], [b, a + cut]]; };
const style = (above, turn, more) => ({above, turn, lobby: LOBBY, snow: '', ...more});
const PLACES = [[[4, 29, 14, 12], [20, 33, 14, 14], [32, 12, 15, 14]], [[10, 30, 13, 15], [31, 25, 14, 12], [32, 8, 11, 14]]], SLIM = [21, 21, 18, 18, 15, 15, 12, 12];
const near = all => all.map(s => ({...s, layer: 5}));  // what's left out from afar, see shapes.js
const DISH = () => [...near([box(17, 17, 2, 14, 14, 4)]), ball(24, 24, 18, 13, 10, .9)], FINS = () => [box(10, 10, 2, 18, 12, 6), ...near([box(32, 8, 2, 2, 30, 11), box(12, 30, 2, 8, 8, 4)]), box(38, 8, 2, 2, 30, 11)];
// The three kinds of towers there are, as pixel/station.py builds them.
const block = (above, roof) => style(above, k => `-${k % 2}`, {outline: (k, o) => octo(20 + o, 7), roof});
const rack = () => style(28, k => `-${k % 4}`, {
  outline: () => square(9, 9, 30, 30),
  base: () => [box(8, 8, 0, 32, 32, 14)], floor: k => [box(12, 12, 0, 24, 24, 11), ...PLACES[k % 2].map(([x, y, w, d], n) => ({...box(x, y, 1, w, d, 9), layer: n < 2 ? 4 : 5}))],
  roof: () => [...near([box(12, 12, 2.4, 13, 13, 7), box(28, 16, 2.4, 8, 16, 4)]), box(17, 17, 9, 6, 6, 14), box(14, -10, 16, 12, 24, 1), box(14, 26, 16, 12, 24, 1)],
});
const spire = () => style(32, k => `-${min(7, k)}`, {outline: (k, o) => octo(SLIM[min(7, k)] + o, SLIM[min(7, k)] * .42), roof: () => [box(17, 17, 3, 14, 14, 8), ...near([box(20, 20, 11, 8, 8, 6)])]});

export default {
  styles: {stnband: rack(), stnteal: spire(), stncoral: rack(), stnrose: block(24, FINS), stndish: block(34, DISH), stnslate: spire(), stnamber: block(24, FINS)},
  low: {
    'stn-low-green': {snow: null, solids: [box(0, 1, 0, 42, 40, 2), ...[3, 23].flatMap(y => [box(2, y, 2, 38, 16, 4), box(2, y + 2, 6, 38, 12, 3), box(2, y + 5, 9, 38, 6, 4)])]},
    'stn-low-crates': {snow: null, solids: [box(2, 3, 0, 18, 11, 9), box(23, 4, 0, 16, 11, 9), box(3, 20, 0, 18, 11, 9), box(5, 21, 9, 14, 9, 8), box(26, 22, 0, 11, 16, 9)]},
    'stn-low-vents': {snow: null, solids: [box(2, 4, 0, 36, 32, 8), ...[[11, 13], [29, 13], [11, 28], [29, 28]].map(([x, y]) => tube(x, y, 8, 6.4, 2.6))]},
    'stn-low-cafe': {snow: null, solids: [box(1, 1, 0, 40, 40, 1.6), {points: octo(18, 7, 21), z: 1.6, h: 9.6}, {points: octo(13, 5, 21), z: 11.2, h: 3}, {points: octo(8, 3, 21), z: 14.2, h: 3.4}]},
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

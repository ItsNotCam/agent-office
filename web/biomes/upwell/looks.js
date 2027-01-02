// What there is to know about the sprites that only the Upwell has, see looks.js of the meadow. The shapes are those of pixel/upwell.py.
import {ball, box, ring, rounded, tube} from '../../solids.js';

const LOBBY = 'cf7d22 ffb338 ffd76a fff2bd', LAMP = `${LOBBY} 7a4317`, prism = (points, z, h) => ({points, z, h});
// From `lo` to as far from the other side both ways, `out` more all round, from height z up by h.
const block = (lo, z, h, out = 0) => box(lo - out, lo - out, z, 48 - 2 * lo + 2 * out, 48 - 2 * lo + 2 * out, h);
const hip = (x, y, z, w, d, levels, h = 1.6, inx = 2, iny = 2) => Array.from({length: levels}, (_, k) => ({...box(x + k * inx, y + k * iny, z + k * h, w - 2 * k * inx, d - 2 * k * iny, h), layer: k}));
const dome = (x, y, z, r, high, knob = true) => [ball(x, y, z, r, high, 0), ...knob ? [{...tube(x, y, z + high - .6, Math.max(1.3, r * .2), 4), layer: 5}] : []];
const chimney = (x, y, z, h) => [box(x, y, z, 5, 5, h), box(x - .8, y - .8, z + h, 6.6, 6.6, 1.8)];
const drum = o => ring(20, 18.5 + o), slim = o => ring(8, 16 + o, 22.5), soft = o => rounded(6 - o, 42 + o, 11), porch = (y, w) => [box(24 - w / 2, y - 5, 0, w, 6, 12), box(23 - w / 2, y - 5, 12, w + 2, 7, 1.6)];
const gear = (x, y, z, r, h) => [tube(x, y, z, r, h), ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ({...box(x + Math.cos(k * Math.PI / 4) * r - 1.5, y + Math.sin(k * Math.PI / 4) * r - 1.5, z, 3, 3, h), layer: 5}))];
const square = (inset, above, more) => ({above, turn: () => '', inset, ledge: .8, lobby: LOBBY, snow: '', bridge: '', ...more}), alone = (above, more) => ({above, turn: () => '-0', lobby: LOBBY, snow: '', ...more});

const styles = {
  upwguild: square(2, 28, {
    base: () => [block(5, 0, 2.4, 2), block(5, 2.4, 11.6), ...[0, 1].map(k => box(17, 47 - 2 * k, 0, 14, 2, 1.2 + 1.2 * k))],
    roof: () => [...[[5, 5], [5, 36], [36, 5], [36, 36]].flatMap(([x, y]) => [box(x, y, 2.4, 7, 7, 3.4), ...dome(x + 3.5, y + 3.5, 5.8, 3.6, 3.6)]), tube(24, 24, 2.4, 15, 5), tube(24, 24, 7.4, 15.8, 1.4), ...dome(24, 24, 8.8, 14.6, 13)]}),
  upwforge: square(0, 29, {
    base: () => [block(3, 0, 14), block(3, 0, 2, 1), block(3, 12, 2, .8)],
    roof: () => [...hip(2, 2, 2, 44, 44, 8, 1.8, 0, 2.7), box(2, 22.6, 16, 44, 2.8, 1.4), ...chimney(8, 9, 6, 20), ...chimney(31, 9, 6, 15)]}),
  upwelder: square(3, 32, {
    base: () => [0, 1, 2].map(k => block(6, k * 1.6, 1.6, 3 - k)).concat([block(6, 4.8, 9.2), block(6, 12.4, 1.6, 1.8)]),
    roof: () => [...hip(5, 5, 2, 38, 38, 5, 1.7, 2.6, 2.6), box(14, 14, 10.5, 20, 20, 6), ...hip(12.4, 12.4, 16.5, 23.2, 23.2, 5, 1.7, 2.2, 2.2), tube(24, 24, 25, 1.6, 6)]}),
  upwworks: square(1, 24, {
    base: () => [block(4, 0, 3, 1.4), block(4, 3, 11), ...[9, 36].map(u => tube(u, 45.4, 0, 1.8, 14))],
    roof: () => [tube(25, 25, 2, 7, 6), ...gear(25, 25, 8, 14, 3), tube(9, 9, 2, 4, 15), ...dome(9, 9, 17, 4, 3.6)]}),
  upwrotunda: alone(28, {outline: (k, o) => drum(o), ledge: 1.4, lamps: LAMP,
    base: () => [prism(drum(3), 0, 3), prism(drum(0), 3, 11), prism(drum(1.6), 12.4, 1.6), ...porch(43.4, 12)],
    roof: () => [prism(drum(2.4), 0, 2.4), ball(24, 24, 2.4, 19.4, 12, 0), tube(24, 24, 12.4, 6, 5.4), tube(24, 24, 17.8, 7, 1.2), ...dome(24, 24, 19, 6, 5)]}),
  upwbeacon: alone(41, {outline: (k, o) => slim(o), ledge: 1.4, lamps: LAMP,
    base: () => [prism(ring(8, 21.5, 22.5), 0, 3), prism(ring(8, 18, 22.5), 3, 11), ...porch(41.4, 11)],
    roof: () => [prism(slim(3), 0, 2.4), prism(ring(8, 11.5, 22.5), 2.4, 13), ...Array.from({length: 7}, (_, k) => ({...prism(ring(8, 13.6 - k * 1.9, 22.5), 15.4 + k * 2.7, 2.7), layer: k})), tube(24, 24, 33.6, 1, 7)]}),
  upwcrystal: alone(30, {outline: (k, o) => soft(o), ledge: 1.6, lamps: '63ecd0 affdeb effffb',
    base: () => [prism(soft(2.4), 0, 3), prism(soft(0), 3, 11), ...porch(42.4, 12)],
    roof: () => [prism(soft(2), 0, 2.4), prism(soft(-2), 2.4, 1.4), ...[[17, 15, 16, 3.4], [24, 21, 26, 4.6], [31, 16, 13, 3], [17, 27, 12, 3], [31, 29, 17, 3.6], [22, 34, 9, 2.6]].flatMap(([x, y, h, r]) => [prism(ring(6, r, 15, x, y), 3.4, h * .7), prism(ring(6, r * .6, 15, x, y), 3.4 + h * .7, h * .3)])]}),
};

const low = {
  forge: [box(3, 3, 0, 30, 22, 11), ...hip(1.5, 1.5, 11, 33, 25, 6, 1.8, 0, 2), ...chimney(24, 5, 12, 13), box(8.4, 31.6, 0, 7.6, 3.6, 5), tube(24, 32, 0, 2.4, 4.6), tube(29, 34, 0, 2.4, 4.6)],
  huts: [[11, 11, 8.5], [31, 12, 7], [12, 31, 7], [31, 32, 8]].flatMap(([x, y, r]) => [tube(x, y, 0, r + 1, 1.4), tube(x, y, 1.4, r - .6, 7), tube(x, y, 8.4, r + .4, 1.2), ball(x, y, 9.6, r - .4, r * .8, 0)]),
  mill: [box(2, 2, 0, 26, 24, 10), ...hip(.5, .5, 10, 29, 27, 6, 1.8, 2.2, 2.2), ...Array.from({length: 10}, (_, k) => box(31, 8.5 + Math.cos(k / 5 * Math.PI) * 8, 7.5 + Math.sin(k / 5 * Math.PI) * 8, 4, 3, 3)), box(28, 9, 8, 9, 2, 2), box(6, 31, 0, 12, 7, 4)],
  store: [box(2, 3, 0, 36, 14, 10), ...[2, 19, 36].map(x => box(x, 27, 0, 2, 2, 10)), ...hip(.5, 1.5, 10, 39, 29, 5, 1.6, 0, 2.8), ...[5, 22, 30].map(x => box(x, 20, 0, 6, 6, 4.6)), box(8, 33, 0, 11.4, 3, 2.2)],
  caps: [box(1, 1, 0, 38, 38, 2), ...[[11, 11, 12, 7], [27, 9, 8, 5], [29, 25, 14, 7.5], [11, 28, 8, 5.4], [20, 19, 5, 3.4], [20, 33, 5, 3.4]].flatMap(([x, y, h, r]) => [tube(x, y, 2, r * .24, h), ball(x, y, h + 1.4, r, r * .6, 0)]), box(16, 37, 0, 8, 2.6, 3.4)],
  pump: [box(2, 2, 0, 36, 36, 2), tube(15, 15, 2, 11, 12), ball(15, 15, 14, 10.8, 6.4, 0), tube(15, 15, 20, 2, 5), ...[[31, 9], [31, 16], [9, 32]].map(([x, y]) => tube(x, y, 2, 2, 9)), box(22, 25, 2, 13, 11, 8), ...hip(21, 24, 10, 15, 13, 3)],
};

export default {
  styles, low: Object.fromEntries(Object.entries(low).map(([name, solids]) => [`upw-low-${name}`, {windows: ['', 'cf7d22', 'ffb338'], snow: null, solids}])),
  centers: {
    upwdc: {
      above: 26, lights: `${LOBBY} 14776f 27b9a6 63ecd0 affdeb d93831 ff5b45 ff9070 9f7db4 cbb0d6 68bde0 9fe0f3`, snow: '',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [block(3, 0, 3.4, 1.6), block(3, 3.4, 26.6)];
        if (rest.startsWith('-up')) return [block(3, 0, 14)];
        if (rest.startsWith('-roof')) return [block(3, 0, 2.4, 1.6), tube(22, 22, 2.4, 14.6, 5), tube(22, 22, 7.4, 15.4, 1.6), ...dome(22, 22, 9, 14.2, 12.6), ...gear(11, 38, 2.6, 6, 2.4), ...gear(38, 11, 2.6, 6, 2.4), tube(38, 38, 2.4, 5, 4), ...dome(38, 38, 6.4, 5.2, 4.6)];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {'upw-cap': {snow: null, glow: '27b9a6 63ecd0 affdeb'}, 'upw-gem': {snow: null, glow: '27b9a6 63ecd0 affdeb effffb'}, 'upw-rock': {snow: null}},
  tiles: {upwpave: 'paved', upwmoss: 'land', upwrock: 'land', upwwater: 'clear', upwroad: 'street', 'upwroad-x': 'street', 'upwroad-y': 'street', 'upwzebra-x': 'street', 'upwzebra-y': 'street'},
  others: {upwlantern: {snow: null, glow: 'ffb338 ffd76a fff2bd'}, upwsignal: {snow: null}, upwshelter: {snow: null, glow: 'ffb338 ffd76a fff2bd'}, upwbench: {snow: null}, upwpool: {snow: null, glow: '63ecd0 affdeb effffb'}, upwmarket: {snow: null}, upwcart: {snow: null}, upwhand: {snow: null}, upwtram: {snow: null, glow: 'ffb338 ffd76a fff2bd'}, 'upw-dwarf': {snow: null}},
  shine: 'ffcd62 fff0be 63ecd0',
};

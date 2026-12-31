// The sprites that only the archipelago has.
import {ball, box, ring, rounded, tube} from '../../solids.js';

// The islands' small houses, as pixel/isles.py draws them, in sixteenths of a tile. Windows that are lit at night are navy in all of them.
const WINDOWS = ['', '26344e', '192134'];
// A roof in steps, each a little smaller, and with `inx` or `iny` 0 it has gables there. `hip` in isles.py is the same.
const hip = (x, y, z, w, d, levels, h = 1.6, inx = 2, iny = 2) => Array.from({length: levels}, (_, k) => ({...box(x + k * inx, y + k * iny, z + k * h, w - 2 * k * inx, d - 2 * k * iny, h), layer: k}));
const tiers = (x, y, z, radii, h) => radii.map((r, k) => ({...tube(x, y, z + k * h, r, h), layer: k}));
// The inks of a roof that show from above and from the front: snow lies on them.
const CORAL = 'e0735a c24a3b 953030 f3a88a', TEAL = '64b5a4 3b8d86 256666 a3dcc4', SKY = '68bde0 3f8cba 2b5a86 9fe0f3', STRAW = 'd8bd84 b59a66 8f7a50 e9d6a2';

const SHOPS = [[0, 16], [13.5, 20], [27, 14]];
const VERANDAS = [[0, 0], [21, 20]];
const BUNGALOWS = [[1, 1], [25, 2], [2, 25]];
const COTTAGES = [[0, 0], [23, 0], [0, 22], [23, 22]];

const low = {
  'low-isle-shops': {snow: `${CORAL} ${TEAL}`, solids: SHOPS.flatMap(([x, tall]) => [box(x, 8, 0, 13, 18, tall), ...hip(x - .5, 7.5, tall, 14, 19, 3, 1.6, 1.8, 2.6),
    box(x + .5, 26, 8.4, 12, 4, 1), box(x + .5, 29.4, 7.4, 12, .6, 1)]).concat([box(3, 33, 0, 3, 3, 3), box(30, 33, 0, 3, 3, 3)])},
  'low-isle-veranda': {snow: CORAL, solids: VERANDAS.flatMap(([x, y]) => [box(x, y, 0, 18, 15, 13), ...hip(x - 1.5, y - 1.5, 13, 21, 18, 5, 1.6, 2, 1.8),
    box(x, y + 15, 0, 18, 4.5, 2), ...[.2, 5.3, 11.7, 16.8].map(u => box(x + u, y + 18, 2, 1, 1, 8.4)), box(x - .5, y + 15, 10.4, 19, 4.5, 1)]).concat([box(4, 30, 0, 4, 4, 3)])},
  'low-isle-bungalows': {snow: `${STRAW} d49a68`, solids: BUNGALOWS.flatMap(([x, y]) => [...[.3, 10.3].flatMap(u => [.3, 10.3].map(v => box(x + u, y + v, 0, 1.4, 1.4, 4))),
    box(x - .5, y - .5, 4, 13, 13, 1.4), box(x + .8, y + .8, 5.4, 10.4, 10.4, 7), box(x + 7, y + 12.5, 1, 2.6, 1.8, 1), box(x + 7, y + 14, 0, 2.6, 1.8, .8),
    ...hip(x - 1.2, y - 1.2, 12.4, 14.4, 14.4, 5, 1.8, 1.5, 1.5)]).concat([box(27.8, 22, 0, 2.4, 3, 2.6), box(27, 25, 0, 4, 10, 2.6), box(27.8, 35, 0, 2.4, 3, 2.6)])},
  'low-isle-bar': {snow: `${STRAW} ${TEAL}`, solids: [tube(14, 26, 0, 7.5, 7), tube(14, 26, 7, 8.6, 1.2), ...[[-9, 0], [9, 0], [0, -9], [0, 9]].map(([u, v]) => box(13.4 + u, 25.4 + v, 0, 1.2, 1.2, 14)),
    box(13, 25, 8, 2, 2, 6), ...tiers(14, 26, 14, [13, 10, 7, 4], 2.2), ...[[26, 33], [22, 37]].flatMap(([x, y]) => [box(x, y, 0, .8, .8, 3), tube(x + .4, y + .4, 3, 1.8, 1)]),
    box(22, 2, 0, 17, 14, 12), ...hip(20.5, .5, 12, 20, 17, 4, 1.6, 2.4, 2), ...[23.5, 28].flatMap(x => [box(x, 17, 0, 3, 1.2, 10), box(x + .6, 17, 10, 1.8, 1.2, 1.6)])]},
  'low-isle-chapel': {snow: SKY, solids: [box(8, 2, 0, 22, 30, 13), ...hip(6.5, 1, 13, 25, 32, 6, 1.7, 2.1, 0), box(9, 29, 0, 11, 9, 21), ...hip(8, 28, 21, 13, 11, 4, 1.6, 1.6, 1.35),
    box(14, 33, 27.4, 1, 1, 5), box(12.6, 33, 30, 3.8, 1, 1), box(33, 33, 0, 3, 3, 2), box(3, 36, 0, 3, 3, 2)]},
  'low-isle-boats': {snow: `${TEAL} ${CORAL}`, solids: [box(2, 1, 0, 22, 19, 12), ...hip(.5, 0, 12, 25, 21, 6, 1.6, 2.1, 0), ...[0, 1, 2, 3, 4].map(k => box(6, 20 + k * 4, 0, 14, 4, 2.6 - k * .5)),
    box(10, 23, 2.6, 6, 14, 3), box(9.6, 23, 5.6, 6.8, 14, 1), box(11, 37, 3, 4, 2.6, 3.6), box(11.4, 25, 6.6, 3.2, 5, 3), box(11, 24.6, 9.6, 4, 5.8, .8),
    ...[[29, 6], [34, 7], [31, 11]].map(([x, y]) => tube(x, y, 0, 2.6, 5.6)), box(29, 22, 0, 8, 3.6, 1), box(28, 26, 0, 10, 5, 2.4)]},
  'low-isle-market': {snow: `${TEAL} fffbf0 efe7d9 d9d0c6 b5adb0`, solids: [box(1, 4, 0, 38, 24, 1), box(2, 5, 1, 36, 8, 10), ...[2, 13.6, 25.2, 36.8].map(x => box(x, 26, 1, 1.4, 1.4, 11)),
    ...[4, 15.5, 27].flatMap(x => [box(x, 19, 1, 9, 5, 4), box(x + .5, 19.5, 5, 8, 4, .6)]), ...hip(0, 3, 12, 40, 26, 5, 1.6, 0, 2.6),
    ...[[5, 32], [12, 33], [30, 32]].map(([x, y]) => box(x, y, 0, 5, 4, 3.6))]},
  'low-isle-cottages': {snow: `${CORAL} ${TEAL}`, solids: COTTAGES.flatMap(([x, y]) => [box(x + 1, y + 1, 0, 14, 14, 9), ...hip(x, y, 9, 16, 16, 5, 1.6, 1.6, 1.6)])},
};

// ---------- the buildings, as pixel/islecity.py draws them ----------

const same = () => '', still = () => '-0';
const LOBBY = 'd8f6fb cbe4e9 a9cbd8 83aabf 5f86a0 fbd07d eba349';
// From `lo` to `hi` both ways, from height z up by h.
const block = (lo, z, h, out = 0) => box(lo - out, lo - out, z, 48 - 2 * lo + 2 * out, 48 - 2 * lo + 2 * out, h);
const prism = (points, z, h) => ({points, z, h});
const eaves = lo => [0, 1].map(k => block(lo, k * 1.1, 1.1, 3 - k * 1.5));
const round = o => ring(16, 18.5 + o), slim = o => ring(12, 14.5 + o), wave = o => rounded(8 - o, 40 + o, 13);
const sail = o => [[6 - o, 6 - o], [34 + o, 6 - o], ...Array.from({length: 9}, (_, k) => { const a = .12 + k * (Math.PI / 2 - .24) / 8; return [6 - o + (34 + 2 * o) * Math.cos(a) ** .62 * 1.04, 6 - o + (34 + 2 * o) * Math.sin(a) ** .62 * 1.04]; }), [6 - o, 34 + o]];
const porch = (y, w) => box(24 - w / 2, y - 5, 0, w, 6, 11);

const styles = {
  islecolonial: {above: 30, turn: same, inset: 1, ledge: .8, lobby: LOBBY, snow: 'f3a88a e0735a c24a3b 953030', bridge: 'f3a88a e0735a c24a3b 953030',
    base: () => [block(4, 0, 14)],
    roof: () => [...hip(3.5, 3.5, 2, 41, 41, 7, 1.7, 2.5, 2.5), box(20, 20, 13.9, 8, 8, 6), ...hip(19, 19, 19.9, 10, 10, 3, 1.6, 1.7, 1.7), box(23.5, 23.5, 24.7, 1, 1, 4)]},
  isleterrace: {above: 19, turn: same, inset: 4, ledge: 3.4, lobby: LOBBY, snow: 'ecca94 d2a56b b3824d f6ebc8', bridge: 'f6ebc8 e9d6a2 d8bd84 b59a66',
    base: () => [block(4, 0, 3), block(7, 3, 11), box(16, 41, 11.6, 16, 6, 1.4)],
    roof: () => [box(24, 11, 2, 14, 17, 1.8), box(12, 12, 2, 1.4, 1.4, 13), ball(12.7, 12.7, 16, 6, 3), ball(9, 24, 4.4, 3), ball(32, 7, 4.4, 2.6), ball(9, 32, 4.4, 2.6),
      ...[18, 34].flatMap(x => [box(x - .3, 33.7, 2.4, .7, .7, 6), tube(x, 34, 8.4, 4, 2.3)])]},
  islestilts: {above: 30, turn: same, inset: 6, ledge: 2.4, lobby: LOBBY, snow: 'f6ebc8 e9d6a2 d8bd84 b59a66', bridge: 'f6ebc8 e9d6a2 d8bd84 b59a66',
    base: () => [...[0, 1, 2, 3].flatMap(i => [0, 1, 2, 3].filter(j => !i || !j || i === 3 || j === 3).map(j => box(9 + i * 9.2, 9 + j * 9.2, 0, 2.4, 2.4, 9))), block(6, 9, 2), block(11, 11, 3), box(20, 36, 0, 8, 8, 6)],
    roof: () => [...eaves(9), ...hip(9, 9, 3.3, 30, 30, 8, 2.1, 2, 2), box(23, 23, 20, 2, 2, 5), box(25, 23.5, 23, 6, .6, 2.6)]},
  islehall: {above: 24, turn: same, ledge: .6, lobby: LOBBY, snow: 'ecca94 d2a56b b3824d a3dcc4 64b5a4 3b8d86', bridge: 'ecca94 d2a56b b3824d',
    base: () => [block(3, 0, 14)],
    roof: () => [...Array.from({length: 6}, (_, k) => ({...box(2, 2 + k * 3, 2 + k * 1.6, 44, 44 - k * 6, 1.6), layer: k})), box(10, 17, 11.6, 28, 14, 5), ...Array.from({length: 4}, (_, k) => box(8, 15 + k * 2.4, 16.6 + k * 1.4, 32, 18 - k * 4.8, 1.4))]},
  isledome: {above: 32, turn: same, inset: 3, ledge: .8, lobby: LOBBY, snow: 'a3dcc4 64b5a4 3b8d86 d8f6fb', bridge: 'a3dcc4 64b5a4 3b8d86',
    base: () => [block(4, 0, 3), block(6, 3, 11)],
    roof: () => [...[[6, 36], [36, 6], [36, 36], [6, 6]].flatMap(([x, y]) => [box(x, y, 2, 6, 6, 4), ball(x + 3, y + 3, 6, 3.4, 4, 0)]), tube(24, 24, 2, 13, 5), ball(24, 24, 7, 13.5, 13, 0), box(23.4, 23.4, 19.6, 1.2, 1.2, 7), box(24.6, 24, 25, 5, .6, 2.4)]},
  islerondo: {above: 24, turn: still, lobby: LOBBY, lamps: 'fbd07d eba349 fff1c4', snow: 'f6ebc8 e9d6a2 d8bd84 b59a66', outline: (k, o) => round(o), ledge: 3,
    base: () => [prism(round(2.4), 0, 3), prism(round(0), 3, 11), porch(43.6, 12), prism(round(3), 12.4, 1.6)],
    floor: () => [prism(round(0), 0, 11), prism(round(3), 0, 1.8)],
    roof: () => [prism(round(3), 0, 1.6), ...[23, 19.5, 16, 12.5, 9, 5.5].map((r, k) => ({...tube(24, 24, 1.6 + k * 2.4, r, 2.4), layer: k})), tube(24, 24, 16, 3, 3), tube(24, 24, 19, 4.6, 1.4)]},
  islebeacon: {above: 30, turn: still, lobby: LOBBY, lamps: 'fbd07d eba349 fff1c4 c5742e', snow: 'f3a88a e0735a c24a3b d8f6fb 9fe0f3', outline: (k, o) => slim(o), ledge: 1.6,
    base: () => [prism(ring(8, 23, 22.5), 0, 4), prism(ring(8, 19, 22.5), 4, 10), porch(41.4, 11)],
    floor: () => [prism(slim(0), 0, 11), prism(slim(1.6), 0, 3.2)],
    roof: () => [prism(slim(4), 0, 2.4), tube(24, 24, 2.4, 11, 2), tube(24, 24, 4.4, 9, 9), ...[11.5, 8.5, 5.5, 2.8].map((r, k) => tube(24, 24, 13.4 + k * 2.2, r, 2.2)), box(23.5, 23.5, 22.2, 1, 1, 6)]},
  islesail: {above: 40, turn: still, lobby: LOBBY, snow: 'fffbf0 efe7d9 d9d0c6', outline: (k, o) => sail(o), ledge: 1.2,
    base: () => [prism(sail(2.5), 0, 4), prism(sail(0), 4, 10), porch(37, 11)],
    floor: () => [prism(sail(0), 0, 11), prism(sail(1.2), 0, 1.4)],
    roof: () => [...Array.from({length: 14}, (_, k) => { const w = 2 + 25 * (1 - k / 14) ** .8; return [box(9, 9, 2.4 + k * 2.1, w, 2, 2.1), box(9, 9, 2.4 + k * 2.1, 2, w, 2.1)]; }).flat(),
      box(8.6, 8.6, 2.4, 1.4, 1.4, 34), box(26.7, 26.7, 2.4, .7, .7, 6), tube(27, 27, 8.4, 4, 2.3)]},
  islewave: {above: 18, turn: still, lobby: LOBBY, snow: 'fffbf0 efe7d9 d9d0c6 f6ebc8 e9d6a2 f3a88a e0735a fff1c4 fbd07d', outline: (k, o) => wave(o), ledge: 3.2,
    base: () => [prism(wave(3), 0, 3), prism(wave(0), 3, 11), porch(40, 12), box(15, 37, 12, 18, 8, 1.4)],
    floor: () => [prism(wave(0), 0, 11), prism(wave(3.2), 0, 1.8)],
    roof: () => [prism(wave(3.4), 0, 2), tube(21, 27, 2.4, 10, 1.4), ...[[12, 10], [27, 9]].flatMap(([x, y]) => [...[0, 8].flatMap(u => [box(x + u, y, 2, 1, 1, 7), box(x + u, y + 8, 2, 1, 1, 7)]), ...hip(x - 1, y - 1, 9, 11, 11, 3, 1.6, 1.7, 1.7)]), box(37, 32, 2.4, 1.4, 1.4, 11), ball(37.7, 32.7, 14, 5, 2.6)]},
};

export default {
  styles,
  // The data center: its gauges are where the meadow's are.
  centers: {
    isledc: {
      lights: '64b5a4 a3dcc4 e0735a f3a88a a9cbd8 fbd07d fff1c4 9f7db4 cbb0d6 68bde0 9fe0f3', snow: 'fffbf0 efe7d9 d2a56b b3824d',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [...[3, 16, 29, 42].flatMap(x => [3, 16, 29, 42].filter(y => x === 3 || x === 42 || y === 3 || y === 42).map(y => box(x, y, 0, 3, 3, 4))), box(1, 1, 4, 46, 46, 2.4), box(3, 3, 6.4, 42, 42, 23.6), tube(46.6, 19, 0, 1.5, 30), tube(46.6, 23, 0, 1.5, 30)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(1.6, 1.6, 0, 44.8, 44.8, 2), tube(14, 33, 2, 9, 5.6), tube(33, 14, 2, 9, 5.6),
          ...[[6, 6, 17], [28, 28, 14]].flatMap(([x, y, high]) => [...[[0, 0, high], [15, 0, high - 5], [0, 15, high - 5], [15, 15, high - 8]].map(([u, v, z]) => box(x + u, y + v, 2, .9, .9, z)),
            ...[0, 1, 2, 3, 4].flatMap(u => [0, 1, 2, 3, 4].filter(v => u + v < 8).map(v => box(x + u * 3, y + v * 3, 2 + high - (u + v) * 1.1, 3.1, 3.1, .9)))])];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  }, plants: {}, tiles: {islewater: 'clear', sand: 'land', lawn: 'land', cobble: 'paved', isleboards: 'street', isleroad: 'street', 'isleroad-x': 'street', 'isleroad-y': 'street', 'islezebra-x': 'street', 'islezebra-y': 'street'}, others: {islelantern: {glow: 'eba349 fbd07d fff1c4 c5742e'}, islesignal: {snow: 'd8bd84 b59a66'}, isleshelter: {snow: 'd8bd84 b59a66 e9d6a2'}, islebuggy: {snow: null, part: .3}, islebus: {snow: 'e9d6a2 f6ebc8 d8bd84'},
    islemarket: {snow: 'fffbf0 efe7d9', part: .7}, islehibiscus: {snow: null, part: .4}, islebougain: {snow: null, part: .4}, islelounger: {snow: 'fffbf0'}, parasol: {snow: null, part: .3}, hut: {snow: null, part: .4}, 'span-': {snow: 'b9ac98 d4c9b4'}}, shine: '',
  low: Object.fromEntries(Object.entries(low).map(([name, v]) => [name, {windows: WINDOWS, ...v}])),
};

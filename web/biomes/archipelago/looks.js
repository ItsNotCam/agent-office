// The sprites that only the archipelago has.
import {box, tube} from '../../solids.js';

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

export default {
  styles: {}, centers: {}, plants: {}, tiles: {sand: 'land', lawn: 'land', cobble: 'paved'}, others: {parasol: {snow: null, part: .3}, hut: {snow: null, part: .4}, 'span-': {snow: 'b9ac98 d4c9b4'}}, shine: '',
  low: Object.fromEntries(Object.entries(low).map(([name, v]) => [name, {windows: WINDOWS, ...v}])),
};

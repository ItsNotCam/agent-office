// What there is to know about the sprites that came first: every kind of office building, the small houses, the data center, and what stands about.
// The biomes' lists are put together, as a sprite is only known by its name: a name means the same everywhere, and a biome lists only its own.
// Inks are colours of the sprites, as 'rrggbb rrggbb'. Everything but `above` and `turn` of a style can be left out.
//
// Shapes are lists of solids, in sixteenths of a tile, made with what's in solids.js: a box, a tube, a ball or a dome, or a floor of any outline that bulges
// everywhere. They're for the view from a train, which wraps each sprite round its solids, so they have to be what the sprite was drawn from.
// What stands on the ground has its walls go on down into it: every small building, the base of a style and the first part of a data center, see grounded().
//
// styles: {name: …}  The office buildings. A name is one lower-case word without hyphens. The sprites are name-base, name-(on|on2|on3|off|red|calm)[-turn],
//                    name-roof[-turn] and name-over-(x|y)-(under|on…|roof). Below, k is the one digit a sprite's name ends with, as `turn` has it, or 0.
//   above            how high it reaches over its top floor, in pixels
//   turn: k => ''    what the sprites of floor k (and the roof on k floors) end with
//   outline: (k, o) => points    the shape of floor k, `o` outside the wall. A square without one
//   inset            how far a square one stands back from the edge
//   ledge            how far a ledge round each floor sticks out, 0 for none
//   roof: k => solids            what stands on the roof's slab, which is 2 high
//   base: () => solids, floor: k => solids    instead of the outline, for a ground floor or floors of any solids, such as a dome
//   lobby            inks of the ground floor that light up
//   lamps            inks of the roof that give light
//   snow             inks of the roof that face up, for snow to lie on
//   bridge           the same for the roofs of its bridges, name-over-…-roof
//   (The windows of the floors are what differs from name-off.)
// low: {name: …}     The small buildings.
//   solids           what it's made of. Without them it's a flat picture from a train
//   windows          [ink of the left wall or '', of the windows in it, of those in the right wall or '']
//   snow
// centers: {name: …} The data centers, by what their sprites begin with: name, name-hot, name-up-…, name-roof-…, name-cpu-… and so on. `above` is how far the roof reaches over the top floor, in pixels, for the plane.
//   solids: rest => solids or null    for the sprite name + rest
//   lights           inks that give light
//   snow             of name-roof…
// plants, others: {beginning: …}    What grows, and the rest, for every sprite whose name begins so.
//   snow             inks that face up, or null when any may
//   part             how far down from the top of the picture they do, when that's less than all the way. Snow lies there as early as on the ground
//   glow             inks that give light
// tiles: {name: …}   What a city's floor is made of, for the snow on it: 'paved', 'land', 'clear' (none lies, as on water), 'street', or 'bare' for what
//                    lies on the floor and stays bare. Tiles whose name begins bank- are the edges of water and count for nothing.
// shine              inks that give light in pictures that aren't from the sheet: trains, cars and stations
import {ball, block, box, fan, ring, rounded, tube} from '../../solids.js';

const same = () => '', still = () => '-0';  // one sprite for all floors: square buildings show the same sides anyway, and the round ones have a number
const LOBBY = 'd8f6fb cbe4e9 a9cbd8 83aabf fbd07d eba349 3f8cba c5742e', BRIDGE = '3f3e4d';
const GREEN = {snow: '74a850 478244 2c5e38', part: .46};
const GAUGES = ['cpu', 'gpu', 'ram', 'disk'];  // the data center's, which lie on its walls

export default {
  styles: {
    glass: {above: 26, turn: same, lobby: LOBBY, snow: '53769b 3f3e4d', bridge: BRIDGE, roof: () => [box(12, 12, 2, 22, 22, 6), box(22, 22, 8, 2, 2, 18)]},
    brick: {above: 22, turn: same, lobby: LOBBY, snow: 'ecca94 9ca1b0 3f3e4d', bridge: BRIDGE,
      roof: () => [box(11, 11, 2, 1.4, 1.4, 5), box(21, 11, 2, 1.4, 1.4, 5), box(11, 21, 2, 1.4, 1.4, 5), box(21, 21, 2, 1.4, 1.4, 5), tube(16.7, 16.7, 7, 8, 10), tube(16.7, 16.7, 17, 8.4, 1.5), tube(16.7, 16.7, 18.5, 5, 1.5), box(31, 12, 2, 9, 9, 6)]},
    sand: {above: 28, turn: same, inset: 2, lobby: LOBBY, snow: 'a3dcc4 64b5a4 3f3e4d', bridge: BRIDGE, roof: () => [...[17, 13, 9, 5].map((r, k) => box(24 - r, 24 - r, 2 + 5 * k, 2 * r, 2 * r, 5)), box(23.3, 23.3, 22, 1.4, 1.4, 6)]},
    stone: {above: 24, turn: same, lobby: LOBBY, snow: '9ca1b0 efe7d9 3f3e4d', bridge: BRIDGE, roof: () => [box(7, 27, 2, 15, 13, 7), box(27, 27, 2, 13, 13, 7), box(21, 13, 2, 3, 3, 8), ball(22.5, 14.5, 15, 8, 7)]},
    white: {above: 7, turn: same, lobby: LOBBY, snow: '3f3e4d', bridge: BRIDGE, roof: () => [tube(24, 24, 2, 17, 3)]},
    round: {above: 18, turn: still, lobby: LOBBY, snow: 'd8f6fb cbe4e9 9fe0f3 e6f4f3 3f3e4d', outline: (k, o) => ring(20, 20.5 + o), roof: () => [tube(24, 24, 2, 14, 6), tube(24, 24, 8, 9.5, 5), tube(24, 24, 13, 5, 4)]},
    facet: {above: 26, turn: still, lobby: LOBBY, snow: 'a3dcc4 3f3e4d', outline: (k, o) => ring(8, 21.5 + o, 22.5), roof: () => [tube(24, 24, 2, 15, 4), ball(24, 24, 6, 14, 13), box(23.5, 23.5, 19, 1, 1, 5)]},
    twist: {above: 27, turn: k => `-${k}`, lobby: LOBBY, snow: '6d6673 a3dcc4 64b5a4 3f3e4d', outline: (k, o) => ring(4, 21.5 + o, 45 + 13 * k),
      roof: k => [...[0, 1, 2, 3].map(q => ({points: ring(4, 14 - 3.4 * q, 45 + 13 * (k + q + 1)), z: 2 + 4 * q, h: 4})), box(23.5, 23.5, 18, 1, 1, 7)]},
    curve: {above: 14, turn: still, lobby: LOBBY, snow: '74a850 478244 3f3e4d', outline: (k, o) => rounded(5 - o, 43 + o, 15), ledge: 2.6,
      roof: () => [{points: rounded(9, 39, 12), z: 2, h: 2}, ...[[14, 14, 5], [25, 12, 4], [35, 15, 4], [13, 25, 4], [15, 35, 4], [26, 36, 4], [35, 34, 5], [24, 24, 3]].map(([x, y, q]) => ball(x, y, 7, q))]},
    fan: {above: 11, turn: still, lobby: LOBBY, lamps: 'fbd07d fff1c4 eba349', snow: 'fffbf0 fbd07d 3f3e4d', outline: (k, o) => fan(40 + o), ledge: .8,
      roof: () => [tube(19, 19, 2, 11, 2), ...[[34, 9], [9, 34], [30, 27]].flatMap(([x, y]) => [tube(x, y, 2, .7, 6), tube(x, y, 8, 4, 1)])]},
  },
  low: {
    'low-shops': {windows: ['6d3d2d', '4a2a27', '2b1a20'], snow: '383a49', solids: [...block(0, 0, 40, 16, 15), ...block(0, 24, 40, 15, 9), box(6, 4, 16.4, 8, 6, 3)]},
    'low-depot': {windows: ['', '8bb0cf', ''], snow: '53769b 8bb0cf', solids: [...block(0, 0, 40, 40, 14), ...[3, 15, 27].map(y => box(4, y, 15.4, 32, 7, 2.4))]},
    'low-school': {windows: ['644029', '3d2622', '18231f'], snow: '334a3a', solids: [...block(0, 0, 40, 15, 19), ...block(0, 15, 15, 25, 12)]},
    'low-flats': {windows: ['256666', '194449', '10292f'], snow: '383a49', solids: [...block(0, 0, 17, 17, 22), ...block(22, 20, 17, 18, 15), box(4, 4, 23.4, 6, 6, 3)]},
    // Four of them. They hide parts of each other. `like` is how far off the same wall shows in full, for the one that faces x and the one that faces y.
    'low-houses': {windows: ['', 'eba349', 'c5742e'], snow: '905236 c5742e 385070 775592 553a70',
      solids: [[0, 0, [23, 22], [23, 22]], [23, 0, [0, 0], [-23, 22]], [0, 22, [23, -22], [0, 0]], [23, 22, [0, 0], [0, 0]]].flatMap(([x, y, ...like]) => [{...box(x + 1, y + 1, 0, 14, 14, 8), like}, ...[0, 1, 2, 3, 4].map(k => ({...box(x, y + 1.6 * k, 8 + 1.4 * k, 16, 16 - 3.2 * k, 1.4), layer: k}))])},
  },
  centers: {
    dc: {
      lights: '64b5a4 a3dcc4 e0735a f3a88a a9cbd8 fbd07d fff1c4 9f7db4 cbb0d6 53769b 8bb0cf', snow: '9ca1b0 c9ced8 3f3e4d',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), ...[6, 25].flatMap(x => [6, 25].map(y => box(x, y, 2, 16, 16, 7)))];
        const gauge = GAUGES.indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {tree: GREEN, bush: GREEN},
  tiles: {pave: 'paved', grass: 'land', dirt: 'land', water: 'clear', road: 'street', 'road-x': 'street', 'road-y': 'street', 'zebra-x': 'street', 'zebra-y': 'street', pond: 'bare'},
  others: {shelter: {snow: 'a3dcc4'}, bench: {snow: 'd49a68'}, site: {snow: 'c9ced8 9ca1b0'}, 'metro-station': {snow: '9ca1b0 c9ced8'}, 'car-': {snow: null, part: .4}},
  shine: 'ffce78 fff0be ffecb4 ff5442 e65040',
};

// The lie of the meadow, where its cities are, and how it's painted.
import {rgb} from '../../ground.js';

const GRASS = [0x23472c, 0x2b5531, 0x356336, 0x42733c].map(rgb), WATER = [0x17406a, 0x1e5080, 0x2c6a9a].map(rgb), SHORE = rgb(0x8a7a4c);
const EARTH = [0x3d2c22, 0x523b29].map(rgb);  // the side of a bank
const CROPS = [[0x5a4227, 0x6b4f2c], [0x3f7038, 0x4e8440], [0x8a6f2e, 0xa1843a], [0x35623a, 0x457a42]].map(p => p.map(rgb));
// Where each of them begins among the inks.
const INKS = [...WATER, SHORE, ...GRASS, ...CROPS.flat(), ...EARTH], WET = 0, SAND = 3, GREEN = 4, CROP = 8, BARE = 16;
// The same as `meadowly` in wasm/land.c.
const pick = (deep, tint, i, v, b, crop, face) => face ? BARE + +(face > 1 + b) : deep > 0 ? WET + Math.min(2, Math.max(0, Math.floor(2.4 - deep * 2.2 + b))) : deep > -.28 ? SAND : crop ? CROP + crop - 1 : GREEN + Math.max(0, Math.min(3, Math.floor(tint + b * .5 + .25)));

export const towns = {across: 34, down: 26, gap: 0, level: [8, 60], plan: null, grown: null, keep: null, hut: true};
export const land = {
  shape: null, bare: null, bores: null,
  shore: false, sunk: 8, cut: true, river: true, fields: true,
  lift: 5, aloft: 0, float: 0,
  tree: r => r() < .75 ? 'tree' : 'bush',
};
export const paint = {
  inks: INKS, pick, quick: 0, lights: null,
  coarse: (deep, tint) => deep > 0 ? WET + 1 : GREEN + Math.max(0, Math.min(3, Math.floor(tint + .5))),
  grass: GRASS, water: WATER, crops: CROPS,
  // Paving stones, paler ones, curb, road and the line on it: asleep, and awake.
  paving: [[0x34333f, 0x393945, 0x474755, 0x23222b, 0x4b4840], [0x56566a, 0x5e5f74, 0x9091a6, 0x3b3b4a, 0xe8c266]], dirt: 0x4a4234,
  rails: {sleeper: 0x64503f, rail: 0xaab0c0, cope: 0xaaa190, ballast: [0x3b3841, 0x45414a]},
  bridge: {stone: [0x8d8577, 0x7b7468, 0x69635a], dim: [0x4a4640, 0x3f3b37]},  // its wall in front, and the one behind it
  scatter: null, grows: ['tree', 'bush', 'sheep'], over: null, streets: null, lamps: true, railway: null,
};

// Flat grey land in squares of a tile, pink streets and rails, and a pink cube here and there where something could grow or stand.
import {rgb, rng} from '../../ground.js';

const FLOOR = [0x5d606b, 0x666975].map(rgb), PINKS = [0xd43f9f, 0x541440].map(rgb), INKS = [...FLOOR, ...PINKS];
const {floor} = Math;
// Water and the sides of banks are pink too: there's none here, but a biome may have some and not say how it looks.
const pick = (deep, tint, i, v, b, crop, face) => deep > 0 || crop || face ? 2 + (floor(i / 4) + floor(v / 2)) % 2 : (floor((i / 8 + v / 4) / 2) + floor((i / 8 - v / 4) / 2 + 4000)) % 2;

export const towns = {across: 34, down: 26, gap: 0, level: [0, 0], plan: null, grown: null, keep: null, hut: true};
export const land = {
  shape(g, made) { made.rise.fill(0), made.pond.fill(-9), made.green.fill(0); }, bare: null, bores: () => [],
  shore: false, sunk: 0, cut: false, river: false, fields: false,
  lift: 0, aloft: 0, float: 0,
  tree: () => 'debug-tree',
};
export const paint = {
  inks: INKS, pick, coarse: deep => deep > 0 ? 2 : 0, quick: null, lights: null,
  grass: PINKS, water: PINKS, crops: [PINKS, PINKS, PINKS, PINKS],
  paving: [[0x7a2560, 0x8a2c6d, 0x541440, 0x3a0c2c, 0xd42a98], [0xc23a93, 0xd64aa5, 0x541440, 0x66184c, 0xff8ed6]], dirt: 0x8a2c6d,
  rails: {sleeper: 0x541440, rail: 0xff8ed6, cope: 0xff5ec8, ballast: [0xa8307f, 0x541440]},
  bridge: {stone: [0xff5ec8, 0xd42a98, 0x541440], dim: [0x66184c, 0x3a0c2c]},
  *scatter({W, H, tile, edge, field, rise, clear}, hidden) {
    const r = rng('debug cubes'), all = [];
    for (let py = 0; py < H; py += 70) for (let px = 0; px < W; px += 130) {
      const u = px + r() * 60, v = py + r() * 30;
      if (field(clear, u, v) < 1.6 || edge(u, v) < .1) continue;
      const z = field(rise, u, v);
      if (!hidden?.(u, v, Math.round(v - z) - 2)) all.push([u, v, 'debug-tree', z]);
    }
    return all;
  },
  grows: ['debug-tree'], over: null, streets: null, lamps: true, railway: null,
};

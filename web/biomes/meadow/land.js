// The lie of the meadow, where its cities are, and how it's painted.
import {rgb} from '../../ground.js';

export const towns = {across: 34, down: 26, gap: 0, level: [8, 60], plan: null};
export const land = {shape: null, lift: 5, sunk: 8, cut: true, river: true, fields: true, bores: null, bare: null, tree: r => r() < .75 ? 'tree' : 'bush'};
export const paint = {
  grass: [0x23472c, 0x2b5531, 0x356336, 0x42733c].map(rgb), water: [0x17406a, 0x1e5080, 0x2c6a9a].map(rgb),
  crops: [[0x5a4227, 0x6b4f2c], [0x3f7038, 0x4e8440], [0x8a6f2e, 0xa1843a], [0x35623a, 0x457a42]].map(p => p.map(rgb)),
  paving: [[0x34333f, 0x393945, 0x474755, 0x23222b, 0x4b4840], [0x56566a, 0x5e5f74, 0x9091a6, 0x3b3b4a, 0xe8c266]], dirt: 0x4a4234,
  scatter: null, grows: ['tree', 'bush', 'sheep'], over: null,
};

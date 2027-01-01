// The ground of the islands that people have laid, the same on the map as close by: pale coral sand on the streets, and slabs of sandstone round them. What the sea, the beaches and the grass look like is in isles.js.
const {floor, imul} = Math;
export const hash = (a, b) => { let h = imul(a, 374761393) + imul(b, 668265263) | 0; h = imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Slabs, pale slabs, kerb, street, its worn middle. First as they are in a town where nobody's at work, then where somebody is. The numbers are those of the flat map, see paint.js.
export const PAVING = [[0xa8946e, 0xb7a47c, 0xcdbd97, 0x8f7753, 0x9c8560], [0xc9b083, 0xd9c599, 0xf0e3c0, 0xa88a5c, 0xb6996a]];
export const slab = (x, y) => { const i = floor(x * 2), j = floor(y * 2); return hash(i, j) < .34 ? 2 : 1; };  // which of them a spot's slab is, two to a tile

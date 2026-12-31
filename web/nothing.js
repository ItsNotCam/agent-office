// What a biome gets when it says `ground: false`, before anything of the debug world: there's no land under its cities, only sky. Whatever would lie, grow, fall or shine on the ground is left out, and what the biome itself says still
// counts. See "No ground" in docs/BIOMES.md. All of it lies at height 0, as the land of such a map is dry and flat, see `survey` in ground.js.
const none = () => [];
export default {
  towns: {level: [0, 0]},
  land: {shape: none, bare: null, bores: none, shore: false, sunk: 0, cut: false, river: false, fields: false, lift: 0, aloft: 0, float: 0, tree: () => null},
  paint: {scatter: function* () { return []; }, grows: [], lamps: false},
  map: {afloat: [], glow: false},
  train: {holes: true, horizon: '', tufts: null, stone: null, poles: false, plants: {}},
  air: {clouds: false, hits: false},
};

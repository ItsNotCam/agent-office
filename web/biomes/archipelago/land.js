// Where the islands are and how the sea is painted. What it takes to work that out is in isles.js.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';

export const towns = {...meadow.towns, across: 124, down: 74, gap: 9, level: [9, 11]};  // an island is low
export const land = {...meadow.land, shape: isles.sea, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: isles.ashore, bare: isles.open, tree: isles.plant};
export const paint = {...meadow.paint, inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1, scatter: isles.wilds, grows: isles.GROWS, over: isles.decks,
  // Paths worn into the grass, with plain pale stone round the buildings: greener and lighter where somebody is at work.
  paving: [[0x7f786d, 0x858072, 0x525e45, 0x697451, 0x727d58], [0xb9ac98, 0xbfb29e, 0x73845a, 0x93a06f, 0x9eaa79]], dirt: 0x78865c};

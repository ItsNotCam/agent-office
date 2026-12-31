// Where the islands are and how the sea is painted. What it takes to work that out is in isles.js.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';

export const towns = {...meadow.towns, across: 124, down: 74, gap: 9, level: [9, 11]};  // an island is low
export const land = {...meadow.land, shape: isles.sea, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: isles.ashore, bare: isles.open, tree: isles.plant};
export const paint = {...meadow.paint, inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1, scatter: isles.wilds, grows: isles.GROWS, over: isles.decks,
  // Streets of coral stone, warmer where somebody is at work.
  paving: [[0x6e5d5c, 0x766564, 0x877472, 0x5e4e4f, 0x83726a], [0xa68a7d, 0xb09386, 0xc5a999, 0x90756b, 0xe8dab9]], dirt: 0x9e8a62};

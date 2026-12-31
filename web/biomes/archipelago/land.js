// Where the islands are and how the sea is painted. What it takes to work that out is in isles.js.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';

export const towns = {...meadow.towns, across: 124, down: 74, gap: 9, level: [9, 11]};  // an island is low
export const land = {...meadow.land, shape: isles.sea, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: isles.ashore, bare: isles.open, tree: isles.plant};
export const paint = {...meadow.paint, inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1, scatter: isles.wilds, grows: isles.GROWS, over: isles.decks,
  // Streets of coral stone: pale by day where somebody is at work, and duller where nobody is.
  paving: [[0x8f7a72, 0x97827a, 0xa89084, 0x7c6a66, 0x9c877c], [0xcfae9a, 0xd9bba6, 0xf1d6bf, 0xb99486, 0xfff6e0]], dirt: 0xb59a66};

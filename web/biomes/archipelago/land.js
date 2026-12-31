// Where the islands are and how the sea is painted. What it takes to work that out is in isles.js.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';

export const towns = {...meadow.towns, across: 124, down: 74, gap: 9, level: [9, 11]};  // an island is low
export const land = {...meadow.land, shape: isles.sea, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: isles.ashore, bare: isles.open, tree: isles.plant};
export const paint = {...meadow.paint, inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1, scatter: isles.wilds, grows: isles.GROWS, over: isles.decks,
  // Streets of coral stone, warmer where somebody is at work.
  paving: [[0x4e4244, 0x55484a, 0x65565a, 0x40363a, 0x6a5c56], [0x7d665e, 0x856d64, 0x9a8276, 0x685350, 0xd2bd92]], dirt: 0x86724e};

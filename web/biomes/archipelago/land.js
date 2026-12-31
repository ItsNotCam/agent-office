// Where the islands are and how the sea is painted. What it takes to work that out is in isles.js.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';
import {some} from '../../some.js';

export const towns = {across: 124, down: 74, gap: 9, level: [9, 11]};  // an island is low
export const land = {shape: isles.sea, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: isles.ashore, bare: isles.open, tree: isles.plant};
export const paint = {...some(meadow.paint, 'bridge crops dirt grass paving rails water'), inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1, scatter: isles.wilds, grows: isles.GROWS, over: isles.decks};

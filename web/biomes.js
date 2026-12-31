// The kinds of land the map can have, and which one is picked in this browser.
import {dots} from './icons.js';

export const BIOMES = [['meadow', 'Meadow'], ['archipelago', 'Archipelago']];
export const picked = () => { const kept = localStorage.getItem('biome'); return BIOMES.some(([k]) => k === kept) ? kept : 'meadow'; };
export function pick(biome) {
  localStorage.setItem('biome', biome);
  document.dispatchEvent(new Event('biome'));  // the map listens
}

const INK = {g: '#74a850', d: '#3d7a40', t: '#8a5a3c', s: '#e2c98a', b: '#3f8fd8', w: '#a5d8ee', y: '#f2b63c'};
const PICTURES = {
  meadow: ['         ', '  ggg    ', ' ggggg   ', ' ggggd   ', '  gdd  y ', '   t  yyy', '   t   y ', 'ggggggggg', 'ddddddddd'],
  archipelago: ['  gg gg  ', ' gggggdg ', ' g gtg d ', '   gt  d ', '    t    ', '    tt   ', '  sssss  ', 'bsssssssb', 'wbbwwbbww'],
};
// The picture for each choice in the menu.
export const icon = biome => dots(PICTURES[biome], INK);

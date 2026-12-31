// The kinds of land the office can stand on, and which one is picked in this browser. Each has a folder of its own in biomes/, see docs/BIOMES.md.
// A worker loads this too, so nothing here or in those folders may touch the page while it's being loaded.
import archipelago from './biomes/archipelago/index.js';
import desert from './biomes/desert/index.js';
import atlantis from './biomes/atlantis/index.js';
import meadow from './biomes/meadow/index.js';
import moon from './biomes/moon/index.js';
import solarpunk from './biomes/solarpunk/index.js';
import {dots} from './icons.js';

const ALL = [meadow, archipelago, desert, atlantis, moon, solarpunk];
export const BIOMES = ALL.map(b => [b.key, b.name]);
export const biome = key => ALL.find(b => b.key === key) ?? meadow;
export const picked = () => biome(localStorage.getItem('biome')).key;
export function pick(key) {
  localStorage.setItem('biome', key);
  document.dispatchEvent(new Event('biome'));  // the map listens
}
// What something is kept under for this biome. The meadow came first, so for that it's the name alone.
export const named = (name, key) => key === meadow.key ? name : `${name} ${key}`;
// The picture for each choice in the menu.
export const icon = key => dots(biome(key).picture, biome(key).ink);

// What there is to know about sprites, of all biomes together, as a sprite is only known by its name.
const all = part => Object.assign({}, ...ALL.map(b => b.looks[part]));
export const looks = {styles: all('styles'), low: all('low'), centers: all('centers'), plants: all('plants'), tiles: all('tiles'), others: all('others'), shine: ALL.map(b => b.looks.shine ?? '').join(' ')};
// Which data center a sprite belongs to, as what its name begins with, or undefined when it's something else.
const CENTERS = [...new Set([...ALL.map(b => b.city.center), ...Object.keys(looks.centers)])];
export const central = name => CENTERS.find(c => name === c || name.startsWith(`${c}-`));

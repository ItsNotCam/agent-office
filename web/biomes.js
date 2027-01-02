// The kinds of land the office can stand on, and which one is picked in this browser. Each has a folder of its own in biomes/, see docs/BIOMES.md.
// A worker loads this too, so nothing here or in those folders may touch the page while it's being loaded.
import archipelago from './biomes/archipelago/index.js';
import neo from './biomes/neo/index.js';
import gaps from './biomes/debug/index.js';
import desert from './biomes/desert/index.js';
import atlantis from './biomes/atlantis/index.js';
import meadow from './biomes/meadow/index.js';
import moon from './biomes/moon/index.js';
import solarpunk from './biomes/solarpunk/index.js';
import station from './biomes/station/index.js';
import wasteland from './biomes/wasteland/index.js';
import overgrowth from './biomes/overgrowth/index.js';
import upwell from './biomes/upwell/index.js';
import {dots} from './icons.js';
import nothing from './nothing.js';

// What a biome leaves out is a pink checkered cube, field by field, see biomes/debug/. All but its `looks`, which are only of sprites of its own.
const PARTS = ['towns', 'land', 'paint', 'map', 'train', 'city', 'air', 'plane'];
const over = (base, own, parts) => ({...base, ...own, ...Object.fromEntries(parts.map(p => [p, {...base[p], ...own[p]}]))});
// Cities of another kind than the biome's own say what's different about them in the same way, see `kinds` in docs/BIOMES.md.
const OF_CITIES = ['towns', 'land', 'map', 'city'];
function whole(own) {
  const b = over(over(gaps, own.ground === false ? nothing : {}, PARTS), {looks: {}, kinds: null, sprites: null, hidden: false, ...own}, PARTS);
  if (!b.train.consts.ROCKS) b.train.consts = {...gaps.train.consts, ...b.train.consts};  // rock is drawn in these
  return {...b, each: Object.fromEntries(Object.entries(b.kinds ?? {}).map(([kind, it]) => [kind, over(b, it, OF_CITIES)]))};
}
const ALL = [meadow, archipelago, neo, desert, atlantis, moon, solarpunk, wasteland, station, overgrowth, upwell, gaps].map(whole);  // as they come in the menu
const [first] = ALL;
export const BIOMES = ALL.filter(b => !b.hidden).map(b => [b.key, b.name]);  // the menu
// The biome with this key, or what it is for a city of this `kind`. The first one when there's no such biome.
export function biome(key, kind) {
  const b = ALL.find(b => b.key === key) ?? first;
  return b.each[kind] ?? b;
}
let now = null;  // the one on show, which stays when another tab of the browser picks one
export const picked = () => now ??= biome(localStorage.getItem('biome')).key;
// Only for sheet.js, whose `change` has the biome's sprites there first. `keep` is whether it's picked for the next time too.
export function pick(key, keep = true) {
  now = biome(key).key;
  if (keep) localStorage.setItem('biome', now);
  document.dispatchEvent(new Event('biome'));  // the map listens
}
// What something is kept under for this biome. The meadow came first, so for that it's the name alone.
export const named = (name, key) => key === first.key ? name : `${name} ${key}`;
// The picture for each choice in the menu.
export const icon = key => dots(biome(key).picture, biome(key).ink);

// What there is to know about sprites, of all biomes together, as a sprite is only known by its name.
const all = part => Object.assign({}, ...ALL.map(b => b.looks[part]));
export const looks = {styles: all('styles'), low: all('low'), centers: all('centers'), plants: all('plants'), tiles: all('tiles'), others: all('others'), shine: ALL.map(b => b.looks.shine ?? '').join(' ')};
// Which data center a sprite belongs to, as what its name begins with, or undefined when it's something else.
const CENTERS = [...new Set([...ALL.flatMap(b => [b, ...Object.values(b.each)].map(o => o.city.center)), ...Object.keys(looks.centers)])];
export const central = name => CENTERS.find(c => name === c || name.startsWith(`${c}-`));

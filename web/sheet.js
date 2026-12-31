// The sprite sheet: what all biomes share and, right below that, the sprites of the biome on show. Those are a picture of their own, so nobody loads those of a biome they don't see.
// It's one canvas that stays the same one, so a sprite is always where WHERE says, and whoever draws needn't know of the two parts.
import {SHEET, SIZE, WHERE} from './atlas.js';
import * as biomes from './biomes.js';
import {lay} from './own.js';

const blank = () => Object.assign(document.createElement('canvas'), {width: SIZE[0], height: SIZE[1]});
export const sheet = blank();
export let loaded = null;  // what's on the sheet, as {key, high, all, own}: the biome, how many of its rows the train view needs, and the two pictures. Null until they're there

// The pictures, each loaded once, or again when that went wrong.
const got = new Map();
function picture(src) {
  if (!got.has(src)) {
    const img = Object.assign(new Image(), {src});
    got.set(src, img.decode().then(() => img)), got.get(src).catch(() => got.delete(src));
  }
  return got.get(src);
}
async function load(key) {
  const {key: known, sprites} = biomes.biome(key), [all, own] = await Promise.all([picture(SHEET), sprites && picture(sprites.src)]);
  return {key: known, high: sprites?.high ?? 0, all, own};
}

// Whether a sprite is on the sheet now. Those of other biomes have a place in WHERE too, but something else is there.
export const here = name => WHERE[name]?.[1] < SIZE[1] || !!loaded && !!biomes.biome(loaded.key).sprites?.names.has(name);
// `f` is called whenever something else is on the sheet, for what has copies of it.
const copies = [];
export const renewed = f => { copies.push(f); };
function show(found) {
  loaded = found, lay(sheet, found.all, found.own);
  for (const f of copies) f();
}
// A sheet as it is for this biome, for whoever still paints land that's no longer on show.
export async function sheetFor(key) {
  const {all, own} = await load(key);
  return lay(blank(), all, own);
}

let last = 0;  // which change was asked for last
// Goes over to another biome as soon as its sprites are there. Until then all stays as it is, and also when they can't be loaded, which is an error. `keep` is for the one who picked it.
export async function change(key, keep = true) {
  const mine = ++last, found = await load(key);
  if (mine === last) show(found), biomes.pick(found.key, keep);
}
// Whether the first ones are there. When those of the biome that was picked can't be loaded, it's the first biome, which has none of its own, and this gives the name of the one that's missing.
export const ready = load(biomes.picked()).then(found => { if (!loaded) show(found); }, async e => {
  const {key, name} = biomes.biome(biomes.picked());
  if (!biomes.biome(key).sprites) throw e;
  const found = await load(undefined);
  if (!loaded) show(found), biomes.pick(undefined, false);
  return name;
});

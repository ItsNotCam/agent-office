// The sprite sheet: what all biomes share and, right below that, the sprites of the biome on show. Those are a picture of their own, so nobody loads those of a biome they don't see.
// It's one canvas that stays the same one, so a sprite is always where WHERE says, and whoever draws needn't know of the two parts.
import {SHEET, SIZE, WHERE} from './atlas.js';
import * as biomes from './biomes.js';
import {AWAY, lay} from './own.js';

const blank = () => Object.assign(document.createElement('canvas'), {width: SIZE[0], height: SIZE[1]});
export const sheet = blank();
export let loaded = null;  // what's on the sheet, as {key, high, all, own, parts}: the biome, how many of its rows the train view needs, the two pictures, and those of its parts so far. Null until they're there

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
  return {key: known, high: sprites?.high ?? 0, all, own, parts: []};
}

// Whether a sprite is on the sheet now. Those of other biomes have a place in WHERE too, but something else is there.
const mine = () => loaded && biomes.biome(loaded.key).sprites;
export const here = name => WHERE[name]?.[1] < SIZE[1] || !!mine() && (mine().names.has(name) || mine().partOf.has(name) && WHERE[name][1] < AWAY);
// Its row, for what goes by that and has to be the same each time: for one of a part that's the row in its own picture, as the parts lie on the sheet in the order they came.
export const rowOf = name => mine()?.partOf.get(name)?.rows.find(([n]) => n === name)[1] ?? WHERE[name][1];
// `f` is called whenever something else is on the sheet, for what has copies of it.
const copies = [];
export const renewed = f => { copies.push(f); };
function show(found) {
  away(), coming = new Set(), missed.clear(), batch = null, loaded = found, lay(sheet, found.all, found.own);
  for (const f of copies) f();
  settled();
}

// ---------- the parts of a biome's own that wait in files of their own ----------

const AGAIN = 5000;  // ms until one that didn't load is asked for again
let coming = new Set(), batch = null;  // the parts that are on the sheet or on their way, and those asked for just now, which go onto it together
const missed = new Set();  // those that didn't load when last asked for, so nobody waits for them
export let grew = 0;  // how often parts came onto the sheet
const more = [];
export const grown = f => { more.push(f); };  // `f` is called when they did, and when one didn't load. All that was on the sheet is still where it was, but the sheet is higher
let held = [];  // whoever waits in `need`
const settled = () => { const all = held; held = []; for (const f of all) f(); };
// None of them is on the sheet any more.
function away() {
  for (const {rows} of loaded?.parts ?? []) for (const [name, y] of rows) WHERE[name][1] = AWAY + y;
}
// Whether a sprite waits in a part that isn't there, so it can't be drawn yet. Then this also asks for that part.
export function lacks(name) {
  if (!(WHERE[name]?.[1] >= AWAY)) return false;
  const part = (loaded ? mine() : biomes.biome(biomes.picked()).sprites)?.partOf.get(name);  // none when it's another biome's
  if (part && !loaded) picture(part.src).catch(() => {});  // it loads along with the rest, so the first map comes no later for it
  else if (part && !coming.has(part)) {
    coming.add(part);
    if (!batch) { const all = batch = [], to = loaded; setTimeout(() => { if (loaded === to) batch = null, bring(all, to); }); }
    batch.push(part);
  }
  return true;
}
// Whether it's worth waiting for: it's on its way, or about to be.
export const waits = name => !!loaded && lacks(name) && !!mine()?.partOf.has(name) && !missed.has(mine().partOf.get(name));
// A promise that's kept once all of these are there, or can't be had, or another biome is on show. Null when there's nothing to wait for.
export function need(names) {
  const left = names.filter(waits);  // which asks for all of them
  return left.length ? new Promise(done => held.push(done)).then(() => need(left)) : null;
}
async function bring(all, to) {
  const found = (await Promise.all(all.map(part => picture(part.src).then(img => ({...part, img}), () => part)))), there = found.filter(p => p.img), gone = found.filter(p => !p.img);
  if (loaded !== to) return;  // another biome is on show by now
  let top = sheet.height;
  for (const {img, rows} of there) {
    for (const [name, y] of rows) WHERE[name][1] = top + y;
    top += img.height;
  }
  if (there.length) to.parts.push(...there), grew++, lay(sheet, to.all, to.own, to.parts.map(p => p.img));
  const tell = () => { for (const f of more) f(); };
  if (gone.length) gone.forEach(p => missed.add(p)), setTimeout(() => { if (loaded === to) gone.forEach(p => coming.delete(p)), tell(); }, AGAIN);  // drawing it asks again
  tell(), settled();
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
  if (mine !== last) return;
  if (loaded?.key !== found.key) show(found);  // or its parts would be gone for a moment
  biomes.pick(found.key, keep);
}
// Whether the first ones are there. When those of the biome that was picked can't be loaded, it's the first biome, which has none of its own, and this gives the name of the one that's missing.
export const ready = load(biomes.picked()).then(found => { if (!loaded) show(found); }, async e => {
  const {key, name} = biomes.biome(biomes.picked());
  if (!biomes.biome(key).sprites) throw e;
  const found = await load(undefined);
  if (!loaded) show(found), biomes.pick(undefined, false);
  return name;
});

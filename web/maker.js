// A worker that charts the land of one map and paints it, while the page goes on. It says how the land lies as soon as it knows, and then hands over the
// picture: ['laid', {rail, land, wild}] and ['painted', {image, spots}].
import {SHEET} from './atlas.js';
import {biome} from './biomes.js';
import {lay, wake} from './chart.js';
import {load} from './fast.js';
import {alive, pen, sheetOf, still} from './ground.js';
import {save} from './mapcache.js';
import {lay as laid} from './own.js';
import {paint} from './paint.js';

const picture = src => fetch(src).then(found => { if (!found.ok) throw new Error(`${src}: ${found.status}`); return found.blob(); }).then(createImageBitmap);
const shared = picture(SHEET);  // it's needed whatever the biome is
async function sheet(key) {
  const {sprites} = biome(key), [base, own] = await Promise.all([shared, sprites && picture(sprites.src)]);
  return laid(sheetOf(1, 1), base, own);
}
const quick = load();
const all = job => { let step; while (!(step = job.next()).done); return step.value; };

// With `land` it only has to be painted again, as other cities are `awake` now or other trains run, which are `hung` or not. The picture is kept under `key`.
async function chart({map, land: known, awake, hung, key}) {
  await quick;
  let land = known && alive(known);
  if (!land) {
    const laid = all(lay(map));
    land = laid.land;
    postMessage(['laid', {...laid, land: still(land)}]);
  }
  const picture = all(paint(await sheet(land.biome), wake(land, awake, hung))), {spots} = picture, kind = key && spots.kind.slice(), image = picture.transferToImageBitmap();
  if (key) pen(picture).drawImage(image, 0, 0);
  postMessage(['painted', {image, spots}], [image, spots.kind.buffer]);
  if (key) await save(key, Object.assign(picture, {spots: {...spots, kind}}));  // making a file of it takes a while, so nobody waits for that
}
// Should anything go wrong, the page does what's left.
onmessage = ({data}) => chart(data).catch(e => { console.error(e), postMessage(['laid', null]), postMessage(['painted', null]); }).finally(close);

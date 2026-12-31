// The sprites that only one biome has, see `sprites` in docs/BIOMES.md. This knows nothing of biomes, as each one's sprites.js needs it, and nothing of the page, as the worker does too.
import {SIZE, WHERE} from './atlas.js';

// Adds where they are to all others', as on the sheet, where they lie right below what all share. `src` is their picture, of which the train view needs the upper `high` rows.
export function own(src, high, where) {
  for (const [name, [x, y, ...rest]] of Object.entries(where)) WHERE[name] = [x, SIZE[1] + y, ...rest];
  return {src, high, names: new Set(Object.keys(where))};
}
// Makes a canvas the sheet with the sprites that all share and, where there are any, a biome's own. It's kept in the computer's own memory, as many small parts of it are read back: for the light of
// the hour, for snow and for what's dormant.
export function lay(canvas, all, mine) {
  Object.assign(canvas, {width: SIZE[0], height: SIZE[1] + (mine?.height ?? 0)});  // which also empties it
  const c = canvas.getContext('2d', {willReadFrequently: true});
  c.drawImage(all, 0, 0), mine && c.drawImage(mine, 0, SIZE[1]);
  return canvas;
}

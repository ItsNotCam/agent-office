// The sprites that only one biome has, see `sprites` in docs/BIOMES.md. This knows nothing of biomes, as each one's sprites.js needs it, and nothing of the page, as the worker does too.
import {SIZE, WHERE} from './atlas.js';

export const AWAY = 1e6;  // the row of the sheet from which on nothing is there: it's where the sprites of a part are that isn't loaded

// Adds where they are to all others', as on the sheet, where they lie right below what all share. `src` is their picture, of which the train view needs the upper `high` rows. `parts` are
// more of them in pictures of their own, {name: [src, where]}, which sheet.js only loads once something draws one. How large those are is known from the start, but not where they are.
export function own(src, high, where, parts = {}) {
  for (const [name, [x, y, ...rest]] of Object.entries(where)) WHERE[name] = [x, SIZE[1] + y, ...rest];
  const partOf = new Map();
  for (const [src, where] of Object.values(parts)) {
    const part = {src, rows: Object.entries(where).map(([name, [, y]]) => [name, y])};
    for (const [name, [x, y, ...rest]] of Object.entries(where)) WHERE[name] = [x, AWAY + y, ...rest], partOf.set(name, part);
  }
  return {src, high, names: new Set(Object.keys(where)), partOf};
}
// Makes a canvas the sheet with the sprites that all share and, where there are any, a biome's own, and below those the pictures of its `parts`. It's kept in the computer's own memory, as many small parts of it are read back: for the light of
// the hour, for snow and for what's dormant.
export function lay(canvas, all, mine, parts = []) {
  let y = SIZE[1] + (mine?.height ?? 0);
  Object.assign(canvas, {width: SIZE[0], height: parts.reduce((n, p) => n + p.height, y)});  // which also empties it
  const c = canvas.getContext('2d', {willReadFrequently: true});
  c.drawImage(all, 0, 0), mine && c.drawImage(mine, 0, SIZE[1]);
  for (const p of parts) c.drawImage(p, 0, y), y += p.height;
  return canvas;
}

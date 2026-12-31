// The chat's icons, drawn on a grid, two screen pixels to a square, like the office's own.
const DRAWN = {
  check: '.......# ......## #....##. ##..##.. .####... ..##....',
  close: '##...## ###.### .#####. ..###.. .#####. ###.### ##...##',
  prev: '...## ..##. .##.. ##... .##.. ..##. ...##',
  next: '##... .##.. ..##. ...## ..##. .##.. ##...',
  fold: '#... ##.. ###. #### ###. ##.. #...',
  up: '...##... ..####.. .######. ######## ...##... ...##... ...##...',
  down: '...##... ...##... ...##... ######## .######. ..####.. ...##...',
  bash: '##...... .##..... ..##.... .##..... ##...... ....####',
  read: '#####.. #...##. #....## #.##..# #.....# #.###.# #.....# #######',
  edit: '.....##. ....#### ...####. ..####.. .####... ###..... ##......',
  write: '#####.. #...##. #..#.## #..#..# #.###.# #..#..# #.....# #######',
  search: '.####... #....#.. #....#.. #....#.. .#####.. .....##. ......##',
  web: '..####.. .#.##.#. #..##..# ######## #..##..# .#.##.#. ..####..',
  gear: '...###... .#.###.#. .#######. ###...### ###...### ###...### .#######. .#.###.#. ...###...',
  helper: '..###.. ..###.. ..###.. ....... .#####. ####### #######',
};
export function icon(name, n = 2) {
  const rows = DRAWN[name].split(' '), w = rows[0].length, h = rows.length;
  let d = '';
  rows.forEach((r, y) => { for (const m of r.matchAll(/#+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
  return `<svg class="px i-${name}" width="${w * n}" height="${h * n}" viewBox="0 0 ${w} ${h}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`;
}
// A small picture in colours, from rows of dots: a letter is one of the `inks` and a space is nothing.
export const dots = (rows, inks) => `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" aria-hidden="true" shape-rendering="crispEdges">${rows.flatMap((row, y) => [...row].map((c, x) => c === ' ' ? '' : `<path fill="${inks[c]}" d="M${x} ${y}h1v1h-1z"/>`)).join('')}</svg>`;

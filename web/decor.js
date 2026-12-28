// What makes the office cosy: a theme for every room, the pictures, and where each one goes.
// A piece is only put down where it stays clear of every mascot, symbol, tag and card, so decor can't get in the way.
// The pictures are cut by decor/build.py, which also fills in SIZE.
import {live} from './common.js';

const SIZE = {lamp: [159, 347], monstera: [266, 337], fig: [201, 347], snake: [156, 346], gold: [305, 250], teal: [308, 250], cattree: [238, 294], boxes: [222, 309], stack: [249, 260], blankets: [291, 225], teatable: [230, 247], pouf: [298, 224], 'p-greenhouse': [300, 235], 'p-nook': [296, 235], 'p-whale': [298, 235], 'p-cake': [296, 235], 'p-leaf': [243, 302], 'p-books': [242, 302], 'p-lighthouse': [248, 302], 'p-bread': [244, 302], 'p-cacti': [262, 246], 'p-story': [258, 246], 'p-goldfish': [258, 245], 'p-doughnut': [258, 246], 'p-planet': [282, 246], 'p-park': [283, 247], 'p-shapes': [284, 247], 'p-piano': [281, 247], 'p-rocket': [255, 286], 'p-maple': [255, 286], 'p-vase': [257, 286], 'p-guitar': [251, 286], 'p-moon': [269, 251], 'p-pumpkins': [269, 251], 'p-sunset': [269, 251], 'p-record': [268, 251], 'r-garden': [265, 263], 'r-books': [294, 230], 'r-ocean': [270, 268], 'r-bakery': [268, 266], 'r-space': [268, 269], 'r-autumn': [270, 270], 'r-studio': [273, 253], 'r-music': [269, 267], 'r-cream': [303, 248], 'r-jute': [268, 266], 'r-paw': [279, 271], 'r-teal': [298, 249], 's-garden': [375, 207], 's-books': [377, 179], 's-ocean': [394, 173], 's-bakery': [365, 174], 's-space': [373, 149], 's-autumn': [379, 178], 's-studio': [362, 204], 's-music': [377, 175], 'w-cork': [307, 195], 'w-photos': [377, 125], 'w-pegs': [308, 204], 'w-macrame': [259, 220], cactus: [210, 313], ladder: [230, 318], geranium: [298, 234], bookcase: [190, 350], globe: [158, 256], wingchair: [267, 273], aquarium: [274, 264], chest: [221, 230], lighthouse: [115, 308], cart: [265, 293], baguettes: [185, 281], flour: [324, 221], telescope: [260, 273], rocket: [192, 289], planet: [244, 297], maple: [262, 318], pumpkins: [251, 240], apples: [283, 253], easel: [209, 271], paints: [201, 288], canvases: [190, 285], guitar: [164, 319], records: [240, 294], drum: [322, 225], 'd-yarn': [173, 123], 'd-fish': [156, 123], 'd-mug': [158, 137], 'd-post': [131, 156], 'd-tin': [157, 107], 'd-bowl': [166, 162], 'd-lily': [182, 146], 'd-pearl': [148, 163], 'd-pebbles': [153, 153], 'd-shell': [180, 158], 'd-bamboo': [147, 179], 'd-apples': [182, 131], 'd-acorns': [134, 127], 'd-mushrooms': [173, 152], 'd-cactus': [124, 177], 'd-lamp': [147, 171], 'd-pencils': [109, 170], 'd-succulent': [132, 153], 'd-books': [172, 151], 'd-globe': [148, 172], sofa: [285, 259], armchair: [223, 261], coffeetable: [259, 211], lowcase: [289, 275], kitchen: [299, 285], fridge: [200, 319], coffeebar: [269, 303], meeting: [307, 247], bench: [256, 255], bed: [279, 240], rack: [212, 286], stool: [162, 185], bonsai: [245, 279], paperlamp: [166, 278], tealow: [356, 265], tent: [341, 279], backpack: [254, 267], campfire: [170, 272], arcade: [242, 277], boardgames: [288, 262], tv: [300, 261], xmas: [182, 277], sled: [173, 279], stove: [279, 271], 'p-fuji': [312, 223], 'p-lake': [312, 223], 'p-castle': [313, 223], 'p-cabin': [311, 223], 'p-tea': [251, 301], 'p-firs': [251, 301], 'p-knight': [252, 301], 'p-mittens': [251, 301], 'p-bamboo': [252, 245], 'p-campfire': [255, 246], 'p-puzzle': [271, 246], 'p-snowflake': [252, 245], 's-tea': [311, 195], 's-camp': [313, 197], 's-games': [313, 144], 's-winter': [321, 200], 'r-tea': [251, 238], 'r-camp': [295, 235], 'r-games': [262, 259], 'r-winter': [260, 261], coats: [132, 311], umbrellas: [123, 296], sideboard: [241, 311], folders: [250, 279], bush: [239, 219], hedge: [303, 177], flowerbush: [248, 216], daisies: [259, 212], tree: [232, 262], blossom: [237, 253], fir: [207, 257], post: [123, 263], tulips: [230, 188], rocks: [286, 159], pond: [306, 168], lantern: [172, 231]};

export const U = 30;  // one floor unit
export const iso = (x, y, z = 0) => [(x - y) * U, (x + y) * U / 2 - z];
export const hash = t => [...String(t)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(), 16777619), 2166136261) >>> 9;

const n = v => Math.round(v * 10) / 10;
const INK = '#5c3722';
const G = (s, t = '', c = '') => `<g pointer-events="none"${c && ` class="${c}"`}${t && ` transform="${t}"`}>${s}</g>`;
const image = (name, x, y, w, h, t = '') => `<image href="/img/decor-${name}.webp?v=${encodeURIComponent(live.ver ?? '')}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${t && ` transform="${t}"`}/>`;

// ---------- one picture ----------

// How wide each standing piece is in an entered room, next to a mascot of about 80, so everything is in proportion.
const WIDE = {lamp: 42, monstera: 54, fig: 48, snake: 28, gold: 60, teal: 60, cattree: 56, boxes: 44, stack: 36, blankets: 46, teatable: 46, pouf: 50,
  cactus: 44, ladder: 50, geranium: 46, bookcase: 46, globe: 38, wingchair: 62, aquarium: 64, chest: 44, lighthouse: 30, cart: 60, baguettes: 38, flour: 54,
  telescope: 58, rocket: 46, planet: 50, maple: 54, pumpkins: 56, apples: 42, easel: 48, paints: 42, canvases: 34, guitar: 38, records: 50, drum: 58,
  bonsai: 50, paperlamp: 28, tealow: 66, tent: 66, backpack: 42, campfire: 34, arcade: 44, boardgames: 42, tv: 62, xmas: 50, sled: 32, stove: 54, coats: 40, umbrellas: 26, sideboard: 48, folders: 48,
  sofa: 78, armchair: 60, coffeetable: 54, lowcase: 70, kitchen: 84, fridge: 50, coffeebar: 68, meeting: 104, bench: 58, bed: 72, rack: 52, stool: 28,
  bush: 40, hedge: 54, flowerbush: 42, daisies: 32, tree: 70, blossom: 72, fir: 60, post: 25, tulips: 34, rocks: 42, pond: 76, lantern: 26};

const ANGLED = new Set(['sofa', 'armchair', 'coffeetable', 'kitchen', 'fridge', 'coffeebar', 'meeting', 'bench', 'bed', 'stool', 'boxes', 'stack']);
// Standing on the floor, foot at x, y, with a soft shadow. A name with `-` in front faces the other way.
const size = (name, w) => { const [a, b] = SIZE[name.replace(/^-/, '')]; return [w, w * b / a]; };
function stand(name, x, y, w, shade = true) {
  const [a, b] = size(name, w), back = name[0] === '-';
  const deep = ANGLED.has(name.replace(/^-/, '')) ? .23 : .13;
  return (shade ? `<ellipse cx="${n(x)}" cy="${n(y - a * (deep - .05))}" rx="${n(a * .52)}" ry="${n(a * deep)}" fill="#6b4226" opacity=".15"/>` : '')
    + image(back ? name.slice(1) : name, x - a / 2, y - b, a, b, back ? `matrix(-1 0 0 1 ${n(2 * x)} 0)` : '');
}
// Flat on a back wall: `side` is -1 for the left one, `u` the middle in floor units, `z` the bottom.
function hang(name, side, u, z, w, h) {
  const [p, q] = SIZE[name], f = Math.min(w / .85 / p, h / q), a = p * f, b = q * f;
  return image(name, -a / 2, -b, a, b, `matrix(.85 ${side * .425} 0 1 ${n(side * U * u)} ${n(U / 2 * u - z)})`);
}
// Flat on the floor, `d` units across.
const lay = (name, x, y, d) => image(name, -d / 2, -d / 2, d, d * SIZE[name][1] / SIZE[name][0], `matrix(30 15 -30 15 ${iso(x, y).map(n).join(' ')})`);

// ---------- themes ----------

// tint: wall right, wall left, then the panelling and cubicle cloth (light, dark, deep). Every theme has two, so twins are rare.
const THEMES = [
  {tint: [['#fbf6e2', '#f0e8ca', '#cfdfbf', '#b6cca4', '#7d9a69'], ['#eef4e2', '#dde8cc', '#f0cdb0', '#e2b793', '#b17d57']], floor: '#f0e4c9', top: 'leaves',
    rug: 'r-garden', art: ['p-greenhouse', 'p-leaf', 'p-cacti'], shelf: 's-garden', pair: ['ladder', 'cactus'], corner: ['monstera', 'cactus'], nook: ['ladder', 'geranium', 'stool']},
  {tint: [['#f9ecd6', '#ecdabb', '#dfb49c', '#cd9b81', '#94604a'], ['#e6e8ea', '#d3d8de', '#d6b796', '#c09d7a', '#876343']], floor: '#ecd9bb', top: 'bulbs',
    rug: 'r-books', art: ['p-nook', 'p-books', 'p-story'], shelf: 's-books', pair: ['bookcase', 'globe'], corner: ['bookcase', 'globe'], nook: ['lamp', 'wingchair', 'stack']},
  {tint: [['#e9f4f2', '#d5e8e7', '#aed6d5', '#93c3c4', '#50898e'], ['#fbf0da', '#efe0c1', '#b9d2e5', '#9fbcd4', '#5f84a5']], floor: '#f3e8cf', top: 'pennants',
    rug: 'r-ocean', art: ['p-whale', 'p-lighthouse', 'p-goldfish'], shelf: 's-ocean', pair: ['lighthouse', 'aquarium'], corner: ['lighthouse', 'snake'], nook: ['fig', 'aquarium', 'chest']},
  {tint: [['#fff3e6', '#f8e4cf', '#f6cfca', '#ecbab5', '#c58480'], ['#fdebe7', '#f3d8d2', '#c4e2d3', '#a9cfbe', '#6b9b88']], floor: '#f6e8d3', top: 'pennants',
    rug: 'r-bakery', art: ['p-cake', 'p-bread', 'p-doughnut'], shelf: 's-bakery', pair: ['cart', 'baguettes'], corner: ['baguettes', 'lamp'], nook: ['snake', 'cart', 'flour']},
  {tint: [['#e7e3f2', '#d5cfe6', '#98a5ca', '#828fb7', '#505c88'], ['#e0e6f2', '#cdd5e6', '#c0afd8', '#a997c5', '#735f96']], floor: '#e9e0dc', top: 'bulbs',
    rug: 'r-space', art: ['p-planet', 'p-rocket', 'p-moon'], shelf: 's-space', pair: ['rocket', 'telescope'], corner: ['rocket', 'fig'], nook: ['planet', 'teal', 'telescope']},
  {tint: [['#fdf0d8', '#f3e0ba', '#f1c593', '#e3af77', '#ae743e'], ['#f8e4d1', '#ebcfb5', '#dbc88c', '#c9b372', '#8e783b']], floor: '#f0dfc0', top: 'leaves',
    rug: 'r-autumn', art: ['p-park', 'p-maple', 'p-pumpkins'], shelf: 's-autumn', pair: ['maple', 'pumpkins'], corner: ['maple', 'coats'], nook: ['lamp', 'pumpkins', 'apples']},
  {tint: [['#fdfaf3', '#f2ecdd', '#f6dfa0', '#e9cd83', '#b3903f'], ['#fbf5ec', '#efe5d5', '#f2bdab', '#e4a793', '#b56b55']], floor: '#f3ead8', top: 'pennants',
    rug: 'r-studio', art: ['p-shapes', 'p-vase', 'p-sunset'], shelf: 's-studio', pair: ['easel', 'paints'], corner: ['canvases', 'fig'], nook: ['easel', 'pouf', 'paints']},
  {tint: [['#f7e6e7', '#ead1d4', '#c8a4bc', '#b38ca7', '#7c5371'], ['#f4ebde', '#e6d9c5', '#a1c6bb', '#88b2a7', '#4b7a6e']], floor: '#ecdcc8', top: 'bulbs',
    rug: 'r-music', art: ['p-piano', 'p-guitar', 'p-record'], shelf: 's-music', pair: ['guitar', 'records'], corner: ['guitar', 'monstera'], nook: ['lamp', 'records', 'drum']},
  {tint: [['#f2f1e2', '#e2e2cd', '#c3cfae', '#aab996', '#6d7c57'], ['#f6ecdf', '#e8dac8', '#d9b7b0', '#c79f98', '#8c5f59']], floor: '#eee2c3', top: 'bulbs',
    rug: 'r-tea', art: ['p-fuji', 'p-tea', 'p-bamboo'], shelf: 's-tea', pair: ['paperlamp', 'bonsai'], corner: ['bonsai', 'fig'], nook: ['paperlamp', 'tealow', 'snake']},
  {tint: [['#f3f0dc', '#e3dfc4', '#b0bf95', '#98a97d', '#5f7048'], ['#f6e9d8', '#e8d7c0', '#cfae83', '#ba9769', '#7f5f36']], floor: '#ead9b8', top: 'leaves',
    rug: 'r-camp', art: ['p-lake', 'p-firs', 'p-campfire'], shelf: 's-camp', pair: ['tent', 'backpack'], corner: ['backpack', 'coats'], nook: ['fig', 'tent', 'campfire']},
  {tint: [['#e9f3ee', '#d6e6df', '#f0b9ab', '#e0a393', '#ac6658'], ['#fdf3e2', '#f1e3cb', '#9ccbc4', '#83b5ae', '#477d77']], floor: '#ece2d2', top: 'pennants',
    rug: 'r-games', art: ['p-castle', 'p-knight', 'p-puzzle'], shelf: 's-games', pair: ['arcade', 'tv'], corner: ['boardgames', 'lamp'], nook: ['arcade', 'tv', 'gold']},
  {tint: [['#eef4f8', '#dbe6ee', '#bcd0e0', '#a3bbce', '#62809a'], ['#f8efe6', '#ebdccd', '#dfaaa2', '#cc938b', '#965750']], floor: '#eadbc6', top: 'bulbs',
    rug: 'r-winter', art: ['p-cabin', 'p-mittens', 'p-snowflake'], shelf: 's-winter', pair: ['xmas', 'stove'], corner: ['sled', 'coats'], nook: ['xmas', 'wingchair', 'stove']}];
const GUESTS = THEMES.flatMap(t => t.art);
const SHARED = ['w-photos', 'w-macrame', 'w-cork', 'w-pegs'];

// A chat's look comes from its id alone, so it never changes.
const looks = new Map();
export function lookOf(id) {
  if (!looks.has(id)) {
    const seed = hash(id), theme = THEMES[seed % 12], [right, left, ...cloth] = theme.tint[(seed >> 5) % 2];
    looks.set(id, {...theme, seed, right, left, cloth});
  }
  return looks.get(id);
}

// ---------- keeping clear ----------

const hits = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const shift = (b, [x, y]) => [b[0] + x, b[1] + y, b[2] + x, b[3] + y];
// Standing pieces as [name, x, y, scale, most], minus any that would come near a block.
const place = (pieces, blocks, shade) => pieces.map(([name, x, y, scale = 1, most = 999]) => [name, x, y, Math.min(most, WIDE[name.replace(/^-/, '')] * scale)]).filter(([name, x, y, w]) => {
  const [a, b] = size(name, w);
  return !blocks.some(c => hits([x - a / 2, y - b, x + a / 2, y + a * .08], c));
}).map(p => stand(...p, shade)).join('');

// The same decor is asked for every second, so remember it.
const made = new Map();
function once(key, make) {
  if (made.size > 300) made.clear();
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
}

// ---------- walls ----------

const DOTS = {bulbs: ['#ffe9a8', '#ffd98a'], leaves: ['#a9c290', '#8fae78'], pennants: ['#f3d695', '#b5d3cb', '#f6e7d3']};
function trim(L, H, look) {
  const kind = look.top, colors = kind === 'leaves' && look.rug === 'r-autumn' ? ['#eab26a', '#d98a58'] : DOTS[kind], step = 2.35, line = [], dots = colors.map(() => '');
  for (const side of [-1, 1]) for (let i = 0; (i + 1) * step < L; i++) {
    const at = t => { const u = (i + t) * step; return [side * U * u, U / 2 * u - H + 7 + 34 * t * (1 - t)].map(n); };
    const u = (i + .5) * step;
    line.push(`M${at(0)}Q${n(side * U * u)},${n(U / 2 * u - H + 24)} ${at(1)}`);
    for (let j = 0; j < 5; j++) {
      const [x, y] = at((j + .5) / 5), k = (i * 5 + j) % colors.length;
      dots[k] += kind === 'pennants' ? `M${n(x - 4)},${n(y - side * 2)}l8,${side * 4}l-4,8Z` : kind === 'leaves' ? `M${x},${y}q-5,1 -4,7q5,0 4,-7q5,2 4,6q-4,0 -4,-6Z` : `M${x},${n(y + 3)}h0`;
    }
  }
  const round = 'fill="none" stroke-linecap="round"';
  return `<path d="${line.join('')}" ${round} stroke="${INK}" stroke-width="1" opacity=".7"/>` + dots.map((d, i) => kind === 'bulbs'
    ? `<path d="${d}" ${round} stroke="${INK}" stroke-width="7"/><path class="dc-glow" d="${d}" ${round} stroke="${colors[i]}" stroke-width="5.2"/>`
    : `<path d="${d}" fill="${colors[i]}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`).join('');
}
const pane = (side, u, z, w, h, sky) => {
  const p = (a, b) => [side * U * (u + a), U / 2 * (u + a) - b].map(n), box = `M${p(-w / 2, z)}L${p(w / 2, z)}L${p(w / 2, z + h)}L${p(-w / 2, z + h)}Z`;
  const bars = `${box}M${p(0, z)}L${p(0, z + h)}M${p(-w / 2, z + h * .58)}L${p(w / 2, z + h * .58)}`;
  return `<path d="${box}" fill="${sky}"/><path d="${bars}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="${bars}" fill="none" stroke="#e6bd8a" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M${p(-w / 2 - .12, z - 2)}L${p(w / 2 + .12, z - 2)}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M${p(-w / 2 - .12, z - 2)}L${p(w / 2 + .12, z - 2)}" stroke="#f0cfa0" stroke-width="4" stroke-linecap="round"/>`;
};

export const WALL = 144;  // an entered room's walls. Pictures hang above the heads.

// Two places per desk along each wall: one above the desk, one beside it, where there's more height.
function pictures(look, across, desk) {
  const {seed, art, shelf} = look, extra = i => GUESTS[(seed + i * 7) % 36], shared = i => SHARED[(seed + i) % 4], out = [];
  const plan = {'-1': [art[0], 0, shelf, art[1], shared(0), 0], 1: [shared(1), 0, art[2], shared(2), extra(3), 0]};
  for (const side of [-1, 1]) for (let b = 0; b < across; b++) for (const slot of [0, 1]) {
    if (slot && b === across - 1) continue;  // a tall piece stands in this corner
    const i = b * 2 + slot, u = b * desk + (slot ? 3.65 : 1.5), what = i < 6 ? plan[side][i] : i % 4 === 3 ? 0 : i % 4 === 1 ? shared(b + side) : extra(i * 2 + side);
    const z = slot ? 62 : side < 0 ? 72 : 85;
    out.push(what ? hang(what, side, u, z, 58, 125 - z) : pane(side, u, 54, 1.9, 66, '#d9ebee'));
  }
  return out.join('');
}

// ---------- an entered room ----------

// What a free desk's corner turns into: a rug, one tall piece at the back and two low ones in front.
const seat = (look, i = 0) => ['gold', 'teal', 'pouf'][(look.seed + i) % 3];
const spare = (look, ...names) => names.find(x => !look.corner.includes(x) && !look.nook.includes(x));  // one the room hasn't got yet
const NOOKS = [
  look => [look.rug, ...look.nook],
  look => ['r-jute', spare(look, 'lamp', 'monstera', 'fig'), seat(look), 'teatable'],
  look => [look.nook[1] === 'cart' ? 'r-jute' : 'r-teal', 0, '-stool', 'coffeebar'],
  look => ['r-paw', 'cattree', seat(look, 1), 'blankets'],
  look => ['r-cream', spare(look, 'ladder', 'lamp'), '-armchair', 'stack'],
  look => [look.rug, spare(look, 'fig', 'coats', 'monstera'), 'sofa', 'coffeetable']];
const EDGE = ['geranium', 'boxes', 'umbrellas', 'folders', 'snake', 'sideboard'];

// Everything in a room but the desks, as rows for the back layer. `k` is how much the tags are enlarged.
export function roomDecor(look, side, desk, k, taken) {
  const here = new Set(taken), L = side * desk + .6, at = (i, j) => iso(.8 + i * desk, .8 + j * desk), slim = k > 1.75, half = Math.min(126 * k, slim ? 226 : 205) / 2;
  // What every desk needs to itself, whether or not someone sits there: mascot and desk, symbol, tag.
  const own = [[-47, -60, 47, 43], [26, -68, 77, -2], [-half - 3 * k, 30 - 12 * k, half, 32 + (slim ? 16 : 26) * k]], spots = [...Array(side * side).keys()].map(s => {
    const q = Math.floor(Math.sqrt(s)), r = s - q * q;
    return r < q ? [q, r] : [r - q, q];
  });
  const blocks = skip => spots.flatMap((p, s) => s === skip ? [] : own.map(b => shift(b, at(...p))));
  const key = `${look.seed} ${side} ${n(k)}`, rows = [['art', once(`${key} art`, () => G(trim(L, WALL, look) + pictures(look, side, desk)))]];
  rows.push(['edge', once(`${key} edge`, () => {
    const all = blocks(-1), [x, y] = at(0, side - 1), pieces = [[look.corner[0], x - 136, y + 60, 1, 44], [look.corner[1], -x + 136, y + 60, 1, 44]];
    for (let i = 0; i < side - 1; i++) for (const s of [1, -1]) {
      const [a, b] = at(i, side - 1);
      const what = EDGE[(look.seed + i * 2 + (s < 0 ? 1 : 0)) % EDGE.length];
      pieces.push([what, s * (a - 9), b + 120, .84, 42 * SIZE[what][0] / SIZE[what][1]]);
    }
    return G(place(pieces, all));
  })]);
  for (const [s, p] of spots.entries()) if (!here.has(s)) rows.push([`nook:${s}`, once(`${key} nook ${s}`, () => {
    const [rug, tall, left, right] = NOOKS[(s + look.seed) % NOOKS.length](look), [x, y] = at(...p);
    return G(lay(rug, .8 + p[0] * desk + 1.5, .8 + p[1] * desk + 1.55, 2.9)
      + place([tall && [tall, x + 1, y + 30, 1, 50], [left, x - 33, y + 66], [right, x + (left === 'sofa' ? 50 : 43), y + 67]].filter(Boolean), blocks(s)));
  })]);
  return rows;
}

// ---------- the main floor ----------

export const ROOM = 7, GAP = 1.3;  // a room on the floor, and the aisle around it
const PITCH = ROOM + GAP;

const small = (name, x, y, w, h) => stand(name, x, y, Math.min(w, h * SIZE[name][0] / SIZE[name][1]));
// A room on the floor shows its theme with a rug, a few pictures and two pieces.
export const roomArt = look => once(`${look.seed} floor`, () => G(lay(look.rug, 3, 3, 4.7)
  + hang(look.art[0], -1, 3.45, 23, 44, 27) + hang(look.shelf, -1, 5.6, 24, 50, 27) + hang(look.art[1], 1, 4.55, 23, 40, 28) + hang(look.art[2], 1, 6.05, 23, 40, 28)
  + small(look.pair[0], -120, 96, 58, 66) + small(look.pair[1], 136, 97, 54, 62)));

const quad = (a, b, w, d, fill, x = '') => `<path d="M${iso(a, b).map(n)}L${iso(a + w, b).map(n)}L${iso(a + w, b + d).map(n)}L${iso(a, b + d).map(n)}Z" fill="${fill}"${x}/>`;
const edging = c => ` stroke="${c}" stroke-width="1.2" stroke-linejoin="round"`;
const tiles = () => {
  let d = '';
  for (let i = 0; i < 6; i++) for (let j = i % 2; j < 6; j += 2) d += `M${iso(.5 + i, .5 + j)}l30,15l-30,15l-30,-15Z`;
  return quad(.5, .5, 6, 6, '#fbf3e4', edging('#cbb08d')) + `<path d="${d}" fill="#cfe2d8"/>`;
};
const boards = (fill, line) => quad(.5, .5, 6, 6, fill, edging('#cbb08d')) + `<path d="${[1, 2, 3, 4, 5].map(i => `M${iso(.5, .5 + i)}l180,90`).join('')}" stroke="${line}" fill="none"/>`;
// What an empty plot is until a chat needs it: its ground, a rug, then pieces around the point (0, 200).
const PLOTS = [
  [tiles, 0, ['fridge', -4, 94, 1.25], ['kitchen', 62, 150, 1.25], ['-coffeebar', -64, 148, 1.25], ['teatable', 0, 194]],
  [() => quad(.5, .5, 6, 6, '#c8d2a2', edging('#8fa06b')), 0, ['blossom', 0, 94, 1.25], ['bed', 68, 146, 1.25], ['-bench', -66, 144, 1.4], ['pond', 0, 194, 1.15], ['tulips', -106, 124], ['daisies', 114, 126]],
  [() => boards('#ecd9bb', '#dcc39f'), ['r-cream', 3.95, 4.6], ['lamp', -14, 88, 1.25], ['sofa', 60, 150, 1.35], ['-armchair', -62, 146, 1.35], ['coffeetable', -2, 190, 1.15], ['snake', 124, 126]],
  [() => boards('#f0e2cb', '#dfcaa8'), ['r-jute', 4.2, 4.8], ['fig', 0, 92, 1.35], ['meeting', 0, 188, 1.3], ['snake', 104, 128, 1.1], ['canvases', -104, 128]]];

// The yard behind the office, its empty plots, the plants and benches along its edge, and the flower beds in front.
// `free` lists the empty plots as spots, and `at` turns a spot into a place.
const FRONT = ['hedge', 'tulips', 'flowerbush', 'rocks', 'bush', 'daisies'], BACK = ['tree', 'fir', 'blossom', 'bush'], GRASS = 'light-dark(#c9cfa6,#2d3527)';
export function floorDecor(side, k, free, at) {
  const L = side * PITCH + GAP, put = (i, j) => iso(GAP + i * PITCH, GAP + j * PITCH), tall = (k > 1.4 ? 56 : 74) * k, far = L * U;
  const own = [[-70, -50, 70, 108], [36, -52, 112, 42], [-197, 98, 197, 102 + tall]], spots = [...Array(side * side).keys()];
  const blocks = skip => spots.flatMap(s => s === skip ? [] : own.map(b => shift(b, put(...at(s)))));
  const key = `floor ${side} ${n(k)}`, all = blocks(-1), both = [1, -1];
  const rows = {
    yard: () => {
      const trees = [];
      for (let v = 3, i = 0; v < L - 3; v += 3.6, i++) for (const s of both) trees.push([BACK[(i * 3 + (s > 0 ? 1 : 0)) % 4], s * (v + 1.4) * U, (v - 1.4) * U / 2]);
      return quad(-2, -2, L + 4, L + 4, GRASS, ` stroke="${GRASS}" stroke-width="60" stroke-linejoin="round"`) + place(trees, all);
    },
    edge: () => {
      const pieces = [['fig', -far + 44, far / 2 + 3, 1.2], ['monstera', far - 46, far / 2 + 3, 1.15], ['snake', -24, far - 22], ['geranium', 24, far - 20, .9]];
      for (let i = 0; i < side - 1; i++) for (const s of both) {
        const [x, y] = put(i, side - 1);
        pieces.push([i % 2 ? 'snake' : s > 0 ? 'bench' : '-bench', s * x, y + 240]);
      }
      return place(pieces, all);
    },
    beds: () => {
      const pieces = both.map(s => ['post', s * 82, far - 8]);
      for (let v = 1.6, i = 0; v < L - 3.4; v += 3.2, i++) for (const s of both) pieces.push([FRONT[(i + (s < 0 ? 3 : 0)) % 6], s * (v - L - 1.2) * U, (v + L + 1.2) * U / 2 + 4]);
      return place(pieces, all);
    }};
  const [yard, edge, beds] = Object.entries(rows).map(([name, make]) => [name, once(`${key} ${name}`, () => G(make(), '', name === 'edge' ? '' : 'dc-yard'))]);
  const plots = free.map(s => [`plot:${s}`, once(`${key} plot ${s}`, () => {
    const [ground, rug, ...pieces] = PLOTS[s % 4], p = at(s), [x, y] = put(...p), z = Math.min(1, (200 - tall + 16) / 146), mid = c => GAP + c * PITCH + 6.67 - (6.67 - rug[1]) * z;
    return G(G(ground(), `translate(${x} ${y})`) + (rug ? lay(rug[0], mid(p[0]), mid(p[1]), rug[2] * z) : '')
      + place(pieces.map(([name, px, py, w = 1]) => [name, x + px * z, y + 200 - (200 - py) * z, w * z]), blocks(s)));
  })]);
  return [yard, plots, edge, beds];
}

// ---------- on the desks ----------

const LIKES = {cat: ['yarn', 'fish', 'mug', 'tin', 'post'], axolotl: ['bowl', 'lily', 'pearl', 'pebbles'], otter: ['shell', 'pebbles', 'pearl', 'fish'],
  panda: ['bamboo', 'apples', 'acorns', 'mug'], fox: ['acorns', 'mushrooms', 'apples', 'books'], fennec: ['cactus', 'shell', 'books', 'mug']};
const HERDS = {axolotl: 'charlie pearl otis maude walter dot gus inky', otter: 'brook pebble kelp skipper marina ripple cove drift',
  panda: 'maple chai ember sorrel rooibos saffron paprika clove', fox: 'juniper truffle birch tango frost onyx hex', fennec: 'fennel'};  // everyone else is a cat
const KIND = Object.fromEntries(Object.entries(HERDS).flatMap(([kind, names]) => names.split(' ').map(name => [name, kind])));
const TALL = ['lamp', 'pencils', 'succulent', 'globe', 'bamboo', 'cactus'], LOW = ['books', 'mug', 'pebbles', 'succulent'];
// Two or three small things that suit whoever sits there. They stay on the desk's ends and front edge, clear of paws and tails.
export function clutter(a) {
  const h = hash(`${a.id} desk`), likes = LIKES[KIND[a.art] ?? 'cat'], own = likes[h % likes.length], ends = TALL.filter(t => t !== own), tall = ends[(h >> 4) % ends.length];
  const rest = [...likes.slice(0, 3), ...LOW].filter(t => t !== own && t !== tall), low = rest[(h >> 7) % rest.length];
  const put = (name, x, y, w, high) => { const [a, b] = SIZE[`d-${name}`]; return stand(`d-${name}`, x, y, Math.min(w, high * a / b), false); };
  return put(own, -39.2, 6.4, 11.4, 12.4) + put(tall, 42, 6.4, 10, 17) + ((h >> 10) % 2 ? put(low, (h >> 11) % 2 ? 27 : -26, 8.8, 13, 12) : '');
}

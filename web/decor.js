// What makes it an office: a look for every room, the furniture and pictures, and where each one goes.
// A piece is only put down where it stays clear of every mascot, symbol, tag and card, so decor can't get in the way.
// The pictures are cut by decor/build.py, which also fills in SIZE.
import {live} from './common.js';

const SIZE = {lamp: [159, 347], monstera: [266, 337], fig: [201, 347], snake: [156, 346], gold: [305, 250], teal: [308, 250], cattree: [238, 294], boxes: [222, 309], stack: [249, 260], blankets: [291, 225], teatable: [230, 247], pouf: [298, 224], 'p-greenhouse': [300, 235], 'p-nook': [296, 235], 'p-whale': [298, 235], 'p-cake': [296, 235], 'p-leaf': [243, 302], 'p-books': [242, 302], 'p-lighthouse': [248, 302], 'p-bread': [244, 302], 'p-cacti': [262, 246], 'p-story': [258, 246], 'p-goldfish': [258, 245], 'p-doughnut': [258, 246], 'p-planet': [282, 246], 'p-park': [283, 247], 'p-shapes': [284, 247], 'p-piano': [281, 247], 'p-rocket': [255, 286], 'p-maple': [255, 286], 'p-vase': [257, 286], 'p-guitar': [251, 286], 'p-moon': [269, 251], 'p-pumpkins': [269, 251], 'p-sunset': [269, 251], 'p-record': [268, 251], 'r-garden': [265, 263], 'r-books': [294, 230], 'r-ocean': [270, 268], 'r-bakery': [268, 266], 'r-space': [268, 269], 'r-autumn': [270, 270], 'r-studio': [273, 253], 'r-music': [269, 267], 'r-cream': [303, 248], 'r-jute': [268, 266], 'r-paw': [279, 271], 'r-teal': [298, 249], 's-garden': [375, 207], 's-books': [377, 179], 's-ocean': [394, 173], 's-bakery': [365, 174], 's-space': [373, 149], 's-autumn': [379, 178], 's-studio': [362, 204], 's-music': [377, 175], 'w-cork': [307, 195], 'w-photos': [377, 125], 'w-pegs': [308, 204], 'w-macrame': [259, 220], cactus: [210, 313], ladder: [230, 318], geranium: [298, 234], bookcase: [190, 350], globe: [158, 256], wingchair: [267, 273], aquarium: [274, 264], chest: [221, 230], lighthouse: [115, 308], cart: [265, 293], baguettes: [185, 281], flour: [324, 221], telescope: [260, 273], rocket: [192, 289], planet: [244, 297], maple: [262, 318], pumpkins: [251, 240], apples: [283, 253], easel: [209, 271], paints: [201, 288], canvases: [190, 285], guitar: [164, 319], records: [240, 294], drum: [322, 225], 'd-yarn': [173, 123], 'd-fish': [156, 123], 'd-mug': [158, 137], 'd-post': [131, 156], 'd-tin': [157, 107], 'd-bowl': [166, 162], 'd-lily': [182, 146], 'd-pearl': [148, 163], 'd-pebbles': [153, 153], 'd-shell': [180, 158], 'd-bamboo': [147, 179], 'd-apples': [182, 131], 'd-acorns': [134, 127], 'd-mushrooms': [173, 152], 'd-cactus': [124, 177], 'd-lamp': [147, 171], 'd-pencils': [109, 170], 'd-succulent': [132, 153], 'd-books': [172, 151], 'd-globe': [148, 172], sofa: [285, 259], armchair: [223, 261], coffeetable: [259, 211], lowcase: [289, 275], kitchen: [299, 285], fridge: [200, 319], coffeebar: [269, 303], meeting: [307, 247], bench: [256, 255], bed: [279, 240], rack: [212, 286], stool: [162, 185], bonsai: [245, 279], paperlamp: [166, 278], tealow: [356, 265], tent: [341, 279], backpack: [254, 267], campfire: [170, 272], arcade: [242, 277], boardgames: [288, 262], tv: [300, 261], xmas: [182, 277], sled: [173, 279], stove: [279, 271], 'p-fuji': [312, 223], 'p-lake': [312, 223], 'p-castle': [313, 223], 'p-cabin': [311, 223], 'p-tea': [251, 301], 'p-firs': [251, 301], 'p-knight': [252, 301], 'p-mittens': [251, 301], 'p-bamboo': [252, 245], 'p-campfire': [255, 246], 'p-puzzle': [271, 246], 'p-snowflake': [252, 245], 's-tea': [311, 195], 's-camp': [313, 197], 's-games': [313, 144], 's-winter': [321, 200], 'r-tea': [251, 238], 'r-camp': [295, 235], 'r-games': [262, 259], 'r-winter': [260, 261], coats: [132, 311], umbrellas: [123, 296], sideboard: [241, 311], folders: [250, 279], cooler: [142, 316], copier: [262, 289], cabinet: [165, 303], server: [181, 311], board: [276, 246], vending: [212, 265], bins: [234, 204], archive: [188, 251], officeplant: [127, 299], binders: [201, 287], swivel: [200, 283], screen: [261, 269], 'o-whiteboard': [305, 212], 'o-kanban': [300, 204], 'o-cork': [300, 204], 'o-map': [301, 202], 'o-screen': [299, 201], 'o-planner': [288, 199], 'o-shelf': [312, 195], 'o-mail': [301, 199], 'o-clock': [203, 202], 'o-cert': [232, 191], 'o-poster': [202, 236], 'o-chart': [221, 198], conference: [337, 243], lounge: [255, 227], loungechair: [180, 193], lowtable: [237, 178], printer: [258, 260], files: [247, 264], kitchenette: [271, 284], booth: [171, 317], reception: [282, 250], roundtable: [258, 181], binderlow: [248, 265], planter: [260, 270], bush: [239, 219], hedge: [303, 177], flowerbush: [248, 216], daisies: [259, 212], tree: [232, 262], blossom: [237, 253], fir: [207, 257], post: [123, 263], tulips: [230, 188], rocks: [286, 159], pond: [306, 168], lantern: [172, 231]};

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
  cooler: 30, copier: 58, cabinet: 34, server: 38, board: 62, vending: 46, bins: 42, archive: 34, officeplant: 32, binders: 44, swivel: 38, screen: 60,
  conference: 118, lounge: 84, loungechair: 58, lowtable: 60, printer: 68, files: 66, kitchenette: 84, booth: 48, reception: 84, roundtable: 84, binderlow: 70, planter: 72,
  bush: 40, hedge: 54, flowerbush: 42, daisies: 32, tree: 70, blossom: 72, fir: 60, post: 25, tulips: 34, rocks: 42, pond: 76, lantern: 26};

const ANGLED = new Set(['sofa', 'armchair', 'coffeetable', 'kitchen', 'fridge', 'coffeebar', 'meeting', 'bench', 'bed', 'stool', 'boxes', 'stack',
  'conference', 'lounge', 'loungechair', 'lowtable', 'printer', 'files', 'kitchenette', 'booth', 'reception', 'binderlow', 'planter']);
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

// ---------- looks ----------

const CLOTH = [['#b9c6d2', '#9fafbe', '#5f7387'], ['#a9c7c6', '#8fb2b1', '#4f7b7c'], ['#bccab4', '#a2b398', '#667a5c'], ['#cfc8bd', '#b8b0a3', '#7d7468'],
  ['#8fa3bf', '#788da9', '#3f5473'], ['#d8bd97', '#c2a57d', '#84683f'], ['#d4aa98', '#be9280', '#855a4a'], ['#b3b5ba', '#9a9da3', '#5f636b']];
const PAINT = [['#f7f5ef', '#eae7df'], ['#f1f4f5', '#e2e7ea'], ['#f4f2ec', '#e5e3dc']], CARPET = ['#dcd9d2', '#d5dade', '#dfd8cc', '#d3d9d2'];
const WALLS = ['whiteboard', 'planner', 'poster', 'kanban', 'clock', 'screen', 'cork', 'chart', 'map', 'shelf', 'cert', 'mail'].map(x => `o-${x}`);
const PRINTS = ['p-greenhouse', 'p-lighthouse', 'p-planet', 'p-park', 'p-shapes', 'p-maple', 'p-vase', 'p-sunset', 'p-fuji', 'p-lake', 'p-leaf', 'p-bamboo'];  // one painting a room, so rooms stay easy to tell apart
const CORNERS = ['officeplant', 'cabinet', 'binders', 'server', 'coats'], PAIRS = ['copier', 'cabinet', 'binders', 'officeplant', 'server', 'vending'];

// A chat's look comes from its id alone, so it never changes.
const looks = new Map();
export function lookOf(id) {
  if (!looks.has(id)) {
    const seed = hash(id), [right, left] = PAINT[(seed >> 4) % 3];
    looks.set(id, {seed, right, left, cloth: CLOTH[seed % 8], floor: CARPET[(seed >> 6) % 4], print: PRINTS[(seed >> 3) % 12]});
  }
  return looks.get(id);
}
const onWall = (look, i) => WALLS[(look.seed + i * 5) % 12];
const quad = (a, b, w, d, fill, x = '') => `<path d="M${iso(a, b).map(n)}L${iso(a + w, b).map(n)}L${iso(a + w, b + d).map(n)}L${iso(a, b + d).map(n)}Z" fill="${fill}"${x}/>`;
const edging = c => ` stroke="${c}" stroke-width="1.2" stroke-linejoin="round"`;
const carpet = (look, a, b, w, d = w) => quad(a, b, w, d, look.cloth[0], ' opacity=".55"') + quad(a + .14, b + .14, w - .28, d - .28, 'none', ` stroke="${look.cloth[2]}" stroke-width="1.2" opacity=".45"`);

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

// A wide office window: the city outside, white frames, and a blind pulled part of the way down.
function pane(side, u, z, w, h, seed = 0) {
  const p = (a, b) => [side * U * (u + a), U / 2 * (u + a) - z - b].map(n), box = (a, b, c, d) => `M${p(a, b)}L${p(c, b)}L${p(c, d)}L${p(a, d)}Z`;
  const l = -w / 2, far = [], near = [], line = (d, c, t) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${t}" stroke-linejoin="round" stroke-linecap="round"/>`;
  for (let a = l, i = seed; a < w / 2 - .05; i++) {
    const b = Math.min(w / 2, a + .28 + (i * 7 % 4) * .07);
    far.push(box(a, 0, b, h * (.34 + (i * 5 % 7) * .055)));
    if (i % 3) near.push(box(a, 0, b, h * (.14 + (i * 3 % 5) * .06)));
    a = b;
  }
  const blind = h * .74, slats = [1, 2, 3].map(i => `M${p(l, blind + (h - blind) * i / 4)}L${p(w / 2, blind + (h - blind) * i / 4)}`).join('');
  const posts = [1, 2].map(i => `M${p(l + w * i / 3, 0)}L${p(l + w * i / 3, h)}`).join(''), frame = box(l, 0, w / 2, h), sill = `M${p(l - .08, -3)}L${p(w / 2 + .08, -3)}`;
  return `<path d="${frame}" fill="#d8e9f1"/><path d="${far.join('')}" fill="#b9cfdc"/><path d="${near.join('')}" fill="#98b3c5"/>${line(posts, INK, 3.6)}${line(posts, '#fbfaf6', 2)}`
    + `<path d="${box(l, blind, w / 2, h)}" fill="#f3efe6"/>${line(slats, '#cfc8ba', 1)}${line(`M${p(l, blind)}L${p(w / 2, blind)}`, '#a89f90', 1.6)}`
    + line(frame, INK, 5) + line(frame, '#fbfaf6', 3) + line(sill, INK, 5.6) + line(sill, '#fbfaf6', 3.6);
}

export const WALL = 144;  // an entered room's walls. Pictures hang above the heads.

// Along each wall: something useful above every desk, and a window between one desk and the next.
function pictures(look, across, desk) {
  const out = [];
  for (const side of [-1, 1]) for (let b = 0; b < across; b++) {
    const z = side < 0 ? 72 : 85, i = b * 2 + (side > 0 ? 1 : 0);
    out.push(hang(i === 1 ? look.print : onWall(look, i), side, b * desk + 1.5, z, 58, 126 - z));
    if (b < across - 1) out.push(pane(side, b * desk + 3.9, 64, 2.35, 58, look.seed % 9 + i));  // a tall piece stands in the last corner
  }
  return out.join('');
}

// ---------- an entered room ----------

// What a free desk's corner is used for, as [piece, x, y, scale, most] from the corner's middle. The back piece comes first.
const NOOKS = [
  [['screen', 1, 28, 1, 50], ['conference', 2, 74]],                             // meeting table
  [['officeplant', 1, 28], ['lounge', -30, 66], ['lowtable', 42, 72, .8]],       // somewhere to sit
  [['copier', 1, 30, 1, 50], ['archive', -44, 62], ['bins', 42, 64]],            // copy corner
  [['vending', 1, 30], ['roundtable', 2, 74]],                                   // break table
  [['booth', 1, 32], ['loungechair', -40, 66], ['officeplant', 42, 62]],         // phone booth
  [['board', 1, 28, 1, 50], ['swivel', -38, 64], ['swivel', 38, 66]],            // stand-up spot
  [['server', 1, 30], ['files', -34, 66], ['archive', 42, 66]],                  // files and servers
  [['officeplant', 1, 26, .9], ['kitchenette', -6, 72, .9], ['bins', 48, 62, .75]]];         // coffee
const EDGE = ['officeplant', 'archive', 'bins', 'cabinet', 'folders', 'umbrellas'];

// Everything in a room but the desks, as rows for the back layer. `k` is how much the tags are enlarged.
export function roomDecor(look, side, desk, k, taken) {
  const here = new Set(taken), L = side * desk + .6, at = (i, j) => iso(.8 + i * desk, .8 + j * desk), slim = k > 1.75, half = Math.min(126 * k, slim ? 226 : 205) / 2;
  // What every desk needs to itself, whether or not someone sits there: mascot and desk, symbol, tag.
  const own = [[-47, -60, 47, 43], [26, -68, 77, -2], [-half - 3 * k, 30 - 12 * k, half, 32 + (slim ? 16 : 26) * k]], spots = [...Array(side * side).keys()].map(s => {
    const q = Math.floor(Math.sqrt(s)), r = s - q * q;
    return r < q ? [q, r] : [r - q, q];
  });
  const blocks = skip => spots.flatMap((p, s) => s === skip ? [] : own.map(b => shift(b, at(...p))));
  const key = `${look.seed} ${side} ${n(k)}`, rows = [['art', once(`${key} art`, () => G(pictures(look, side, desk)))]];
  rows.push(['edge', once(`${key} edge`, () => {
    const all = blocks(-1), [x, y] = at(0, side - 1), pieces = [[CORNERS[look.seed % 5], x - 136, y + 60, 1, 44], ['cooler', -x + 136, y + 60, 1.1]];
    for (let i = 0; i < side - 1; i++) for (const s of [1, -1]) {
      const [a, b] = at(i, side - 1);
      const what = EDGE[(look.seed + i * 2 + (s < 0 ? 1 : 0)) % EDGE.length];
      pieces.push([what, s * (a - 9), b + 120, .84, 42 * SIZE[what][0] / SIZE[what][1]]);
    }
    return G(place(pieces, all));
  })]);
  for (const [s, p] of spots.entries()) if (!here.has(s)) rows.push([`nook:${s}`, once(`${key} nook ${s}`, () => {
    const [x, y] = at(...p), c = [.8 + p[0] * desk + .1, .8 + p[1] * desk + .1];
    const set = place(NOOKS[(s * 3 + look.seed) % NOOKS.length].map(([name, a, b, ...more]) => [name, x + a, y + b, ...more]), blocks(s));
    return G((set.split('<image').length > 2 ? carpet(look, ...c, 2.8) : '') + set);  // no carpet for a single leftover piece
  })]);
  return rows;
}

// ---------- the main floor ----------

export const ROOM = 7, GAP = 1.3;  // a room on the floor, and the aisle around it
const PITCH = ROOM + GAP;

const small = (name, x, y, w, h) => stand(name, x, y, Math.min(w, h * SIZE[name][0] / SIZE[name][1]));
// A room on the floor shows a window, what's on its walls, and two pieces. Every room has its water cooler.
export const roomArt = look => once(`${look.seed} floor`, () => G(carpet(look, .8, .8, 4.6) + pane(-1, 4.35, 21, 2.3, 28, look.seed % 9)
  + hang(onWall(look, 0), 1, 4.55, 23, 40, 28) + hang(look.print, 1, 6.05, 23, 40, 28) + small(PAIRS[look.seed % 6], -124, 96, 54, 62) + small('cooler', 136, 97, 40, 62)));

const tiles = () => {
  let d = '';
  for (let i = 0; i < 6; i++) for (let j = i % 2; j < 6; j += 2) d += `M${iso(.5 + i, .5 + j)}l30,15l-30,15l-30,-15Z`;
  return quad(.5, .5, 6, 6, '#fbf3e4', edging('#cbb08d')) + `<path d="${d}" fill="#cfe2d8"/>`;
};
const boards = (fill, line) => quad(.5, .5, 6, 6, fill, edging('#cbb08d')) + `<path d="${[1, 2, 3, 4, 5].map(i => `M${iso(.5, .5 + i)}l180,90`).join('')}" stroke="${line}" fill="none"/>`;
// What an empty plot is until a chat needs it: its ground, a rug, then pieces around the point (0, 200).
const PLOTS = [
  [tiles, 0, ['vending', -4, 94, 1.25], ['kitchenette', 62, 150, 1.2], ['cooler', -70, 140, 1.3], ['roundtable', 0, 194]],
  [() => quad(.5, .5, 6, 6, '#c8d2a2', edging('#8fa06b')), 0, ['blossom', 0, 94, 1.25], ['bed', 68, 146, 1.25], ['-bench', -66, 144, 1.4], ['pond', 0, 194, 1.15], ['tulips', -106, 124], ['daisies', 114, 126]],
  [() => boards('#dcd9d2', '#c9c5bc'), 0, ['officeplant', -14, 88, 1.25], ['lounge', 60, 150, 1.25], ['-loungechair', -62, 146, 1.3], ['lowtable', -2, 190, 1.1]],
  [() => boards('#d5dade', '#c0c8ce'), 0, ['screen', 0, 88, 1.3], ['conference', 0, 180, 1.4], ['officeplant', 108, 128, 1.1], ['cabinet', -108, 128]]];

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

// What stands and moves on the map of the desert: town walls, camel caravans, a jeep and its dust, a balloon, vultures and dust devils.
import {rng, sheetOf} from '../../ground.js';
import {facing} from '../../voxel.js';
import meadow from '../meadow/map.js';
import {mesa} from './wild.js';
import {walls} from './walls.js';
import {AIR, high, mouth, station, tall, trains} from './coaches.js';

// ---------- cars ----------

const DARK = [44, 34, 40], GLASS = [62, 74, 92], LAMP = [255, 232, 170, 1], TAIL = [232, 92, 56, 1], RACK = [96, 62, 44], KIT = [150, 106, 66];
// A high old four-by-four, dusty up to its windows, with what it needs on the roof.
const rover = (body, dusty) => facing([10, 6, 8], (u, v, z) => {
  const wheel = Math.abs(u) > 2.2 && Math.abs(u) < 4.4;
  if (z === 0) return wheel ? DARK : null;
  if (z === 1) return wheel ? DARK : u > 4.2 && Math.abs(v) > 1.4 ? LAMP : u < -4.2 && Math.abs(v) > 1.4 ? TAIL : dusty;
  if (z === 2) return u > 4.4 ? null : dusty;
  if (z === 3) return u > 2 ? null : body;
  if (z === 4) return u > 1.6 || u < -4.6 ? null : Math.abs(v) > 1.9 && (u + 40) % 3 < 2 || u > .6 ? GLASS : body;
  if (z === 5) return u > 1 || u < -4.6 ? null : body;
  if (z === 6) return u > .6 || u < -4.4 || Math.abs(v) > 2.6 ? null : Math.abs(v) > 1.6 || u > -.4 || u < -3.6 ? RACK : u < -2 ? KIT : null;
  if (z === 7) return u < -2 && u > -3.6 && Math.abs(v) < 1.4 ? [86, 118, 96] : null;
  return null;
});
const autos = [[[46, 150, 156], [28, 104, 116]], [[248, 244, 232], [196, 190, 190]], [[196, 56, 48], [134, 36, 40]], [[52, 92, 174], [34, 58, 118]], [[240, 180, 60], [184, 122, 40]]].map(([a, b]) => rover(a, b));

// ---------- what moves, painted dot by dot ----------

const INK = '#1d1622';
// A picture drawn with `paint(put)`, with a dark line round it unless it's soft. `ax`, `ay` is where it stands.
function picture(w, h, ax, ay, paint, lined = true) {
  const img = sheetOf(w, h), c = img.getContext('2d'), had = new Map();
  paint((x, y, ink) => { if (x >= 0 && y >= 0 && x < w && y < h) had.set(`${x},${y}`, [x, y, ink]); });
  if (lined) {
    c.fillStyle = INK;
    for (const [x, y] of had.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!had.has(`${x + a},${y + b}`)) c.fillRect(x + a, y + b, 1, 1);
  }
  for (const [x, y, ink] of had.values()) c.fillStyle = ink, c.fillRect(x, y, 1, 1);
  return {img, ax, ay};
}
const balloon = () => picture(36, 52, 18, 50, put => {
  const cloth = [['#a5352a', '#d24b32', '#ec7441'], ['#d9bd8a', '#f3dcae', '#fff0cc'], ['#1f6f78', '#2a9a98', '#55c4b4']];
  for (let y = 0; y < 36; y++) {
    const t = y / 35, half = Math.round(t < .62 ? 16 * Math.sqrt(Math.max(0, 1 - ((t - .42) / .44) ** 2)) : 16 * .89 * Math.max(.18, 1 - (t - .62) / .42));
    for (let x = -half; x <= half; x++) {
      const gore = Math.floor((Math.asin(Math.max(-1, Math.min(1, x / Math.max(1, half)))) / Math.PI + .5) * 7), tone = x < -half * .35 ? 2 : x > half * .45 ? 0 : 1;
      put(18 + x, y + 1, y > 17 && y < 21 ? '#e8b04a' : cloth[[0, 1, 2, 1, 0, 1, 2][Math.min(6, gore)]][tone]);
    }
  }
  for (let y = 37; y < 43; y++) put(16, y, '#4a3020'), put(20, y, '#4a3020');
  put(18, 38, '#ffd060'), put(18, 39, '#ff9030');
  for (let y = 43; y < 49; y++) for (let x = 14; x <= 22; x++) put(x, y, y === 43 ? '#c58a52' : x < 17 ? '#a06a40' : (x + y) % 2 ? '#7a4c30' : '#8a5a38');
});
const shade = () => picture(26, 13, 13, 6, put => { for (let y = 0; y < 13; y++) for (let x = 0; x < 26; x++) if (((x - 12.5) / 13) ** 2 + ((y - 6) / 6.5) ** 2 < 1 && (x + y) % 2 === 0) put(x, y, '#3a1c24'); }, false);
// A vulture seen from below: wings level, then raised.
const vultures = () => [["..............", "dd..........dd", ".dddd....dddd.", "...ddddDDdd...", "......DpD.....", "......DD......"], ["dd..........dd", ".dd........dd.", "..ddd....ddd..", "....ddDDdd....", "......DpD.....", "......DD......"]]
  .map(rows => picture(16, 8, 8, 4, put => rows.forEach((row, y) => [...row].forEach((q, x) => q !== '.' && put(x + 1, y + 1, q === 'p' ? '#d98a7a' : q === 'D' ? '#2c2026' : '#4a3436')))));
// A column of sand that's turning, in so many steps.
const devils = () => Array.from({length: 6}, (_, f) => picture(30, 54, 15, 50, put => {
  const r = rng(`devil ${f}`);
  for (let y = 0; y < 50; y++) {
    const t = 1 - y / 49, wide = 2 + t * t * 10 + t * 1.5, sway = Math.sin(t * 7 + f * 1.047) * t * 2.4;
    for (let x = Math.round(-wide); x <= wide; x++) {
      const spin = Math.sin(x / wide * 2.2 + y * .55 - f * 1.047);
      if (r() < .42 + spin * .4 - Math.abs(x) / wide * .15) put(Math.round(15 + sway + x), y + 1, spin > .45 ? '#f4d29a' : spin > -.2 ? '#d8a468' : '#a9724a');
    }
  }
  for (let n = 0; n < 40; n++) put(Math.round(15 + (r() - .5) * 26), Math.round(48 - r() * r() * 14), r() < .5 ? '#d8a468' : '#a9724a');
}, false));
const puffs = () => Array.from({length: 5}, (_, n) => {
  const R = 3 + n * 2;
  return picture(R * 2 + 2, R * 2, R + 1, R + 2, put => {
    const r = rng(`dust ${n}`);
    for (let y = -R; y < R; y++) for (let x = -R; x <= R; x++) if ((x / R) ** 2 + (y / R * 1.3) ** 2 < 1 - r() * .7) put(x + R + 1, y + R, y < -R * .2 ? '#f1cf9a' : r() < .5 ? '#d6a36c' : '#c28e5c');
  }, false);
});
// The jeep that's out on the sand, open, red and bigger than what drives in town, so it's seen from far off.
const expedition = () => facing([17, 10, 11], (u, v, z) => {
  const a = Math.abs(v), wheel = Math.abs(u) > 3.5 && Math.abs(u) < 7.2 && a > 2.6;
  if (z < 3) return wheel ? DARK : z === 2 && a < 4.4 && Math.abs(u) < 8 ? [120, 62, 46] : null;
  if (z === 3) return a > 4.6 || u > 8 ? null : u > 7 && a > 2.4 ? LAMP : u < -7.4 && a > 2.4 ? TAIL : [210, 76, 48];
  if (z === 4) return a > 4.4 || u > 7.6 || u < -7.6 ? null : u > 1.6 ? [226, 98, 62] : a > 3.2 || u < -6 ? [210, 76, 48] : RACK;
  if (z === 5) return u < -5 && u > -7.6 && a < 3 ? KIT : u > -3 && u < 0 && a > .6 && a < 3 ? [232, 218, 190] : u > 1 && u < 2.2 && a < 4.4 ? GLASS : null;
  if (z === 6) return u > -2.4 && u < -.8 && a > .9 && a < 2.7 ? [190, 120, 90] : u > 1 && u < 2.2 && a < 4.4 ? GLASS : u < -3.6 && u > -4.6 && a > 3 && a < 4.4 ? DARK : null;
  if (z === 7) return u > -2.4 && u < -1 && a > 1 && a < 2.6 ? [240, 226, 196] : u < -3.6 && u > -4.6 && a > 3 && a < 4.4 ? DARK : u > 1 && u < 2.2 && a < 4.4 ? RACK : null;
  if (z === 8) return u < -3.6 && u > -4.6 && a < 4.4 ? DARK : null;
  return null;
});
let drawn = null;
const art = () => drawn ??= {balloon: balloon(), shade: shade(), vultures: vultures(), devils: devils(), puffs: puffs(), jeep: expedition()};

// ---------- the walls ----------

const HALL = 2.6;
const spots = c => c.plots.map(q => [c.x + q.x, c.y + q.y]);
// The walls round a town, with openings where a street, the railway, water or rock comes by.
function ring(c, land) {
  const {field, wet, pond, at, line, mesas = [], pyramids = []} = land;
  const rail = line.filter(([x, y]) => Math.abs(x - c.x) < c.ext + 9 && Math.abs(y - c.y) < c.ext + 9);
  const roads = (c.drives ?? []).flat();
  return walls(c.key === null ? [[-HALL, -HALL], [HALL, -HALL], [-HALL, HALL], [HALL, HALL]].map(([a, b]) => [c.x + a, c.y + b]) : spots(c), (x, y) => {
    const p = at(x, y);
    return field(wet, ...p) < 1 || field(pond, ...p) > -.4 || rail.some(([u, v]) => Math.hypot(u - x, v - y) < 1.4) || roads.some(([u, v]) => Math.hypot(u - x, v - y) < 1.1) || [...mesas, ...pyramids].some(m => Math.hypot(m.x - x, m.y - y) < m.wide / 20);
  });
}

// ---------- on the move ----------

// The spot `d` tiles along a ring, and which way it goes there.
function round(ring) {
  const long = [0];
  for (let n = 1; n <= ring.length; n++) long.push(long[n - 1] + Math.hypot(ring[n % ring.length][0] - ring[n - 1][0], ring[n % ring.length][1] - ring[n - 1][1]));
  const all = long.at(-1);
  return Object.assign(d => {
    const u = (d % all + all) % all;
    let lo = 0, hi = ring.length;
    while (hi - lo > 1) { const mid = lo + hi >> 1; if (long[mid] <= u) lo = mid; else hi = mid; }
    const a = ring[lo], b = ring[(lo + 1) % ring.length], f = (u - long[lo]) / (long[lo + 1] - long[lo] || 1);
    return {x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, way: Math.atan2(b[1] - a[1], b[0] - a[0])};
  }, {all});
}
const heading = way => { const [c, s] = [Math.cos(way), Math.sin(way)]; return Math.abs(c) > Math.abs(s) ? c > 0 ? 'dr' : 'ul' : s > 0 ? 'dl' : 'ur'; };

function moving(s, land, unseen, cities) {
  const {routes = [], high, tile, W, H, mesas = [], oases = []} = land, r = rng('desert moving');
  const caravans = routes.map((line, n) => ({path: round(line), many: 3 + n % 3 + Math.floor(r() * 2), from: r() * 60, pace: .32 + r() * .12})).filter((_, n) => n !== 0 || routes.length < 2);
  const drive = routes.length > 1 ? round(routes[0]) : null;
  // Birds circle over the biggest rocks, and whirlwinds cross open sand.
  const perches = [...mesas].sort((a, b) => b.wide - a.wide).slice(0, 2), whirls = routes.slice(1, 4).map((line, n) => ({at: line[Math.floor(line.length / 3)], from: n * 17 + r() * 9, way: r() * 6.29}));
  for (const c of cities) for (const g of ring(c, land).gates) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: g.x, y: g.y, z: high(g.x, g.y), r: 13});
  for (const o of oases) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: o.x, y: o.y, z: high(o.x, o.y), r: 22});
  return () => {
    if (unseen()) return [];
    const t = s.clock, out = [], a = art();
    for (const {path, many, from, pace} of caravans) {
      const head = from + t * pace;
      for (let k = 0; k < many; k++) {
        const d = head - k * .85, {x, y, way} = path(d);
        out.push({name: `dz-${k ? 'camel' : 'rider'}-${heading(way)}-${Math.floor(d * 2.6 + k) & 1}`, x: x - .5, y: y - .5, z: high(x, y), order: x + y, moves: true, fade: 1});
      }
    }
    if (drive) {
      const d = t * 1.25, {x, y, way} = drive(d);
      out.push({...a.jeep(way), art: a.jeep, way, x, y, z: high(x, y) + 1, order: x + y, beam: .75});
      for (let k = 1; k <= 12; k++) {  // the dust hangs where it went by, growing and fading
        const age = (k - (d / .3 % 1)) / 12, p = drive(d - age * 3.6 - .35), side = Math.sin(Math.floor(d / .3 - k) * 2.4) * .14;
        out.push({...a.puffs[Math.min(4, Math.floor(age * 5.5))], x: p.x + side, y: p.y - side, z: high(p.x, p.y) + age * 11, order: p.x + p.y - .3, moves: true, fade: .85 * (1 - age) ** 1.2});
      }
    }
    for (const [n, {at: [u, v], from, way}] of whirls.entries()) {
      const life = (t + from) % 46;
      if (life > 17) continue;
      const x = u + Math.cos(way) * (life - 8) * .22, y = v + Math.sin(way) * (life - 8) * .22;
      out.push({...a.devils[Math.floor(t * 11 + n) % 6], x, y, z: high(x, y), order: x + y, moves: true, fade: Math.min(1, life / 2.5, (17 - life) / 3.5) * .85});
    }
    for (const [n, m] of perches.entries()) {
      for (let k = 0; k < 3 - n; k++) {
        const turn = t * (.34 + k * .04) + k * 2.2 + n, x = m.x - 2.4 + Math.cos(turn) * (1.7 + k * .5), y = m.y - 2.4 + Math.sin(turn) * (1.7 + k * .5), flap = (t + k * 1.7) % 5 < 1.2 ? Math.floor(t * 5 + k) & 1 : 0;
        out.push({...a.vultures[flap], x, y, z: high(m.x, m.y) + m.high * 2 + 6 + Math.sin(turn * 1.7) * 5, order: m.x + m.y + 6, moves: true, fade: 1});
      }
    }
    // The balloon crosses the whole map, and comes round again.
    const u = (t * 7 + W * .28) % (W + 240) - 120, v = H * .3 + Math.sin(t * .045) * H * .08, [x, y] = tile(u, v + 130), ground = high(x, y);
    out.push({...a.shade, x: x + 1.6, y: y - 1.6, z: high(x + 1.6, y - 1.6), order: -1e5, moves: true, fade: .5});
    out.push({...a.balloon, x, y, z: ground + 130 + Math.sin(t * .7) * 3, order: 1e6, moves: true, fade: 1});
    return out;
  };
}

// The old express runs on the rails, and the sleek one hangs from a beam of copper on piers of sandstone.
const KITS = {
  default: {train: trains.default, station, mouth, up: 0, hung: false},
  futuristic: {train: trains.futuristic, station: high, mouth: tall, up: AIR, hung: true, iron: [182, 112, 76], stone: [218, 170, 118]},
};

export default {
  ...meadow,
  autos,
  trains: type => KITS[type],
  walkers: 'dz-walker',
  hill: (r, wide, high, f) => mesa(r, wide + 6, Math.round(high * .9), f, true),
  still(land, figure, cities, spot, dc) {
    const out = [], {high} = land;
    for (const c of [...cities, dc]) {
      const {runs, towers} = ring(c, land), town = c.key === null ? undefined : `town:${c.key}`;
      const stand = (name, x, y) => out.push(figure({name, town}, x, y, high(x + .5, y + .5), x + y + 1));
      for (const q of runs) stand(`dz-wall-${q.along}`, q.x, q.y);
      for (const q of towers) stand('dz-wall-tower', q.x - .5, q.y - .5);
    }
    return out;
  },
  moving,
};

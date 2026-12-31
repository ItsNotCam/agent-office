// The ground round and under a place of the wasteland that you've zoomed into: dull earth with patches of dry grass, the old road that runs past, and what lies about. And the ways of
// everyone who walks there. burrow.js and yard.js both stand on it.
import {dice} from '../../dice.js';
import {BAYER, hills, pen, rgb, sheetOf} from '../../ground.js';
import {KITS} from './caravan.js';

const {PI, abs, atan2, ceil, floor, hypot, max, min, round} = Math;
export const WIDE = 16 * Math.SQRT2;  // pixels to a tile, straight across the page
export const cap = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
export const ink = (h, dim = 1) => { const [r, g, b] = rgb(h).map(v => round(v * dim)); return (0xff000000 | b << 16 | g << 8 | r) >>> 0; };
const FAR = 26, DARKER = .74;  // how many tiles of land there are round a place before it's all dark, and how much less light there is out there
const LAND = [0x6f654c, 0x807558, 0x918666, 0x6c643e, 0x80774b, 0xa3936c, 0x6c7174, 0x858a89, 0xcab07a, 0x41454b], OUT = LAND.map(h => ink(h, DARKER)), IN = LAND.map(h => ink(h));

// Paints all of it as one picture, in dots of two by two. The place is a disc round `x`, `y`, `r` tiles far, and `road` the y of the road past it. `own(x, y, d, b)` may say another ink for a
// spot of the place, `d` tiles from its middle, with `b` from 0 to 1 to mix two inks by.
export function paint(s, plan, {x: X, y: Y, r: R, road, own}) {
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, far = ceil((R + FAR) * WIDE), W = 2 * far, H = far, off = plan.from * 7;
  const [cx, cy] = [round(u), round(v)], w = W >> 1, h = H >> 1, small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), d = new Uint32Array(image.data.buffer);
  const dull = hills('waste ground', 7), dry = hills('waste grass', 6), rough = hills('waste road', 1.3);
  s.bounds = [cx - far, cy - (far >> 1), cx - far + W, cy - (far >> 1) + H], s.fade = {x: cx, y: cy, r: far, at: f => left(f * (R + FAR), R)};
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const a = (i * 2 + 1 - far) / 16, e = (j * 2 + 1 - (far >> 1)) / 8, x = X + (a + e) / 2, y = Y + (e - a) / 2, away = hypot(x - X, y - Y);
    if (away > R + FAR) continue;
    const b = BAYER[(j & 3) * 4 + (i & 3)], to = away + (b - .5) * 3 < R ? IN : OUT, wx = x + off, wy = y + off;
    let q = null;
    const lane = abs(y - road);
    if (lane < 1.15) { const worn = rough(wx, wy); if (lane < 1.05 || worn > .5) q = to[lane < .05 && (wx % 2.4 + 2.4) % 2.4 < 1.3 ? 8 : lane > .95 ? 7 : worn > .74 && lane > .7 ? 1 : 6]; }
    else if (lane < 1.3 && y > road) q = to[9];
    q ??= away < R ? own?.(x, y, away, b) : null;
    if (q === null || q === undefined) { const g = dry(wx, wy), n = dull(wx, wy) + (b - .5) * .06; q = to[g + (b - .5) * .05 > .62 ? (n < .42 ? 3 : 4) : n < .42 ? 0 : 1]; }
    d[k] = q;
  }
  c.putImageData(image, 0, 0);
  const sheet = sheetOf(W, H), p = pen(sheet), haze = p.createRadialGradient(far, 0, 0, far, 0, far);
  p.imageSmoothingEnabled = false, p.drawImage(small, 0, 0, W, H);
  for (let f = 0; f <= 1.001; f += .04) haze.addColorStop(min(1, f), `rgba(0,0,0,${1 - left(f * (R + FAR), R)})`);
  p.save(), p.globalCompositeOperation = 'destination-out', p.translate(0, far >> 1), p.scale(1, .5), p.fillStyle = haze, p.fillRect(0, -far * 2, W, far * 4), p.restore();
  sheet.reach = s.bounds, s.backdrop = sheet;
}
export const left = (d, R) => { const t = cap((R + FAR - d) / (FAR - 4)); return t * t * (3 - 2 * t); };  // how much light there is so far out

// What stands at a spot, its middle at x, y.
export const place = (s, name, x, y, more = {}) => Object.assign(s.put(name, x, y, {solid: false, z: more.z ?? 0}), {order: x + y, ...more});
const LITTER = ['ws-dead0', 'ws-dead1', 'ws-dead2', 'ws-dead3', 'ws-dead1', 'ws-autumn0', 'ws-autumn1', 'ws-wreck0', 'ws-wreck1', 'ws-wreck2', 'ws-barrel0', 'ws-barrel1', 'ws-pylon', 'ws-pylon', 'ws-pylon'];
// Dead trees, wrecks and the like round a place, few and far apart. `taken(x, y)` says where nothing may be.
export function litter(s, plan, {x: X, y: Y, r: R, road}, taken = () => false) {
  const off = plan.from * 7, STEP = 6;
  for (let i = floor((X - R - FAR + off) / STEP); i * STEP - off < X + R + FAR; i++) for (let j = floor((Y - R - FAR + off) / STEP); j * STEP - off < Y + R + FAR; j++) {
    const roll = k => dice(`waste ${i} ${j} ${k}`), x = (i + roll('x')) * STEP - off, y = (j + roll('y')) * STEP - off, d = hypot(x - X, y - Y), fade = left(d, R);
    if (roll('is') > .42 || d < R + 2.6 || abs(y - road) < 2.4 || fade < .08 || taken(x, y)) continue;
    const name = roll('peak') < .1 && y + x < X + Y - R ? `ws-m-${['crag', 'ridge', 'heap'][floor(roll('what') * 3)]}` : LITTER[floor(roll('what') * (x + y > X + Y ? LITTER.length - 3 : LITTER.length))];  // nothing tall in front of the place
    place(s, name, x, y, {moves: true, fade: fade * .86});
  }
}

// Where a bomb may come down: far behind the place.
export const afar = ({x: X, y: Y, r: R}) => k => { const a = -PI * .75 + (dice(`bomb side ${k}`) < .5 ? -1 : 1) * (.55 + dice(`bomb ${k}`) * .5), d = R + 5 + dice(`bomb far ${k}`) * 5; return [X + Math.cos(a) * d, Y + Math.sin(a) * d]; };

// ---------- what a place is like, on the map as close by ----------

// Whatever needs somebody comes first, then whoever is at work.
const whole = looks => ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off';
export const cog = (key, looks) => `ws-cog${floor(dice(`${key} number`) * 3)}-${whole(looks)}`;  // the door of a vault, always with the same number
export const red = key => dice(`${key} pumps`) < .45;                                         // whether a settlement is round a filling station

// ---------- who's about ----------

const FRAMES = {folk0: 2, folk1: 2, folk2: 2, moss: 2, horned: 2, butler: 2}, PACE = {moss: .45, urn: .9, dog: 1.5, knight: .6, windup: .55, armour: .5, horned: .6, butler: .6};
// Someone who walks back and forth over `legs`, a list of [x, y] joined by straight lines along x or y, and stands still a while at each end.
export function walker(who, line, seed, more = {}) {
  const legs = line.slice(1).map(([x, y], k) => { const [a, b] = line[k], long = hypot(x - a, y - b); return {a, b, x, y, long, way: round(atan2(y - b, x - a) / PI * 2 + 4) % 4}; }), whole = legs.reduce((n, l) => n + l.long, 0);
  const pace = (PACE[who] ?? .7) * (.85 + dice(`${seed} pace`) * .3), REST = 2 + dice(`${seed} rest`) * 5, turn = whole / pace + REST, from = dice(`${seed} from`) * 2 * turn, frames = FRAMES[who] ?? 4;
  return clock => {
    const t = (clock + from) % (2 * turn), back = t >= turn, go = min(whole, (t % turn) * pace), still = go >= whole;
    let d = back ? whole - go : go, k = 0;
    while (k < legs.length - 1 && d > legs[k].long) d -= legs[k++].long;
    const l = legs[k], f = l.long ? min(1, d / l.long) : 0, x = l.a + (l.x - l.a) * f, y = l.b + (l.y - l.b) * f;
    return {name: `ws-go-${who}-${back ? (l.way + 2) % 4 : l.way}-${still ? 0 : floor((clock + from) * 6 * pace / .7) % frames}`, x, y, z: 0, order: x + y, moves: true, fade: 1, ...more};
  };
}
// The caravan on the road: one from either side by turns, from dark to dark.
export function caravan({x: X, r: R, road}, hung) {
  const {train} = KITS[hung ? 'futuristic' : 'default'], coaches = [train.front, train.middle, train.middle, train.back], reach = R + FAR + 4, PACE = 2.4, trip = (2 * reach + 14) / PACE + 6;
  return clock => {
    const t = clock + trip * .32, n = floor(t / trip), go = (t - n * trip) * PACE - reach, way = n % 2 ? -1 : 1;
    return coaches.map((coach, k) => { const d = go - k * 1.72, x = X + way * d, y = road + way * .5; return {...coach(way > 0 ? 0 : PI), x, y, z: 0, order: x + y, moves: true, fade: left(abs(d), R)}; }).filter(f => f.fade > .03);
  };
}

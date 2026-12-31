// The ground round and under a place of the wasteland that you've zoomed into: the same burnt and dusty earth as on the map, the ruts that run past, and what lies about. And the ways of
// everyone who walks there. burrow.js and yard.js both stand on it.
import {dice} from '../../dice.js';
import {BAYER, hills, pen, rgb, sheetOf} from '../../ground.js';
import {KITS} from './caravan.js';
import {SOIL, hash, pick} from './soil.js';

const {PI, abs, atan2, ceil, floor, hypot, max, min, round} = Math;
export const WIDE = 16 * Math.SQRT2;  // pixels to a tile, straight across the page
export const cap = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
export const ink = (h, dim = 1) => { const [r, g, b] = rgb(h).map(v => round(v * dim)); return (0xff000000 | b << 16 | g << 8 | r) >>> 0; };
const FAR = 26, DARKER = .74;  // how many tiles of land there are round a place before it's all dark, and how much less light there is out there
const tones = dim => SOIL.map(([r, g, b]) => ink(r << 16 | g << 8 | b, dim)), OUT = tones(DARKER), IN = tones(1);

// Paints all of it as one picture, in dots of two by two. The place is a disc round `x`, `y`, `r` tiles far, and `road` the y of the road past it. `own(x, y, d, b)` may say another ink for a
// spot of the place, `d` tiles from its middle, with `b` from 0 to 1 to mix two inks by.
export function paint(s, plan, {x: X, y: Y, r: R, road, own}) {
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, far = ceil((R + FAR) * WIDE), W = 2 * far, H = far, off = plan.from * 7;
  const [cx, cy] = [round(u), round(v)], w = W >> 1, h = H >> 1, small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), d = new Uint32Array(image.data.buffer);
  const dull = hills('waste ground', 9), dry = hills('waste grass', 5), rag = hills('waste rags', 1.6);
  s.bounds = [cx - far, cy - (far >> 1), cx - far + W, cy - (far >> 1) + H], s.fade = {x: cx, y: cy, r: far, at: f => left(f * (R + FAR), R)};
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const a = (i * 2 + 1 - far) / 16, e = (j * 2 + 1 - (far >> 1)) / 8, x = X + (a + e) / 2, y = Y + (e - a) / 2, away = hypot(x - X, y - Y);
    if (away > R + FAR) continue;
    const b = BAYER[(j & 3) * 4 + (i & 3)], to = away + (b - .5) * 3 < R ? IN : OUT, wx = x + off, wy = y + off;
    let q = null;
    const tint = max(-3, (dull(wx, wy) - .5) * 7 + (dry(wx, wy) - .5) * 4.4 + (rag(wx, wy) - .5) * 1.3), lane = abs(abs(y - road) - .5);
    // Two carts keep to a side each, so there are four ruts, worn away in places.
    if (lane > .16 && lane < .3 && hash(floor(wx / 1.1) + (y > road ? 90 : 0), lane > .23 ? 5 : 9) > .22) q = to[max(0, pick(0, tint, i, j, b) - 1)];
    q ??= away < R ? own?.(x, y, away, b) : null;
    if (q === null || q === undefined) q = to[pick(0, abs(y - road) < 1.3 ? tint * .5 + .4 : tint, i, j, b)];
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
const LITTER = ['dead0', 'dead1', 'dead2', 'dead3', 'stump', 'dead0', 'bones', 'fence', 'rubble', 'tyres', 'car0', 'car1', 'bus', 'board', 'fallen', 'pylon', 'pylon', 'heap'];
// Dead trees, wrecks and the like round a place, few and far apart. `taken(x, y)` says where nothing may be.
export function litter(s, plan, {x: X, y: Y, r: R, road}, taken = () => false) {
  const off = plan.from * 7, STEP = 6;
  for (let i = floor((X - R - FAR + off) / STEP); i * STEP - off < X + R + FAR; i++) for (let j = floor((Y - R - FAR + off) / STEP); j * STEP - off < Y + R + FAR; j++) {
    const roll = k => dice(`waste ${i} ${j} ${k}`), x = (i + roll('x')) * STEP - off, y = (j + roll('y')) * STEP - off, d = hypot(x - X, y - Y), fade = left(d, R);
    if (roll('is') > .42 || d < R + 2.6 || abs(y - road) < 2.4 || fade < .08 || taken(x, y)) continue;
    const name = roll('peak') < .1 && y + x < X + Y - R ? `ws-m-${['crag', 'ridge', 'ruin2'][floor(roll('what') * 3)]}` : `ws-m-${LITTER[floor(roll('what') * (x + y > X + Y ? LITTER.length - 4 : LITTER.length))]}`;  // nothing tall in front of the place
    place(s, name, x, y, {moves: true, fade: fade * .86});
  }
}

// Where a bomb may come down: far behind the place.
export const afar = ({x: X, y: Y, r: R}) => k => { const a = -PI * .75 + (dice(`bomb side ${k}`) < .5 ? -1 : 1) * (.55 + dice(`bomb ${k}`) * .5), d = R + 5 + dice(`bomb far ${k}`) * 5; return [X + Math.cos(a) * d, Y + Math.sin(a) * d]; };

// ---------- what a place is like, on the map as close by ----------

// Whatever needs somebody comes first, then whoever is at work.
const whole = looks => ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off';
export const gate = (key, looks) => `gate${floor(dice(`${key} number`) * 3)}-${whole(looks)}`;  // the door of a vault, always with the same colour on it
export const red = key => dice(`${key} pumps`) < .45;                                         // which of two walls a small settlement has
export const heart = (key, big) => big || dice(`${key} heart`) < .5 ? 'mast' : 'tank';       // what it's round
export const bridge = key => dice(`${key} bridge`) < .55;                                    // whether a shanty town is under a motorway, or by a plane

// ---------- who's about ----------

const PACE = {scorpion: .8, dog: 1.5, rat: 1.1, robot: .5, wanderer: .6};
// Someone who walks back and forth over `legs`, a list of [x, y] joined by straight lines along x or y, and stands still a while at each end.
export function walker(who, line, seed, more = {}) {
  const legs = line.slice(1).map(([x, y], k) => { const [a, b] = line[k], long = hypot(x - a, y - b); return {a, b, x, y, long, way: round(atan2(y - b, x - a) / PI * 2 + 4) % 4}; }), whole = legs.reduce((n, l) => n + l.long, 0);
  const pace = (PACE[who] ?? .7) * (.85 + dice(`${seed} pace`) * .3), REST = 2 + dice(`${seed} rest`) * 5, turn = whole / pace + REST, from = dice(`${seed} from`) * 2 * turn;
  return clock => {
    const t = (clock + from) % (2 * turn), back = t >= turn, go = min(whole, (t % turn) * pace), still = go >= whole;
    let d = back ? whole - go : go, k = 0;
    while (k < legs.length - 1 && d > legs[k].long) d -= legs[k++].long;
    const l = legs[k], f = l.long ? min(1, d / l.long) : 0, x = l.a + (l.x - l.a) * f, y = l.b + (l.y - l.b) * f;
    return {name: `ws-go-${who}-${back ? (l.way + 2) % 4 : l.way}-${still ? 0 : floor((clock + from) * 6 * pace / .7) % 4}`, x, y, z: 0, order: x + y, moves: true, fade: 1, ...more};
  };
}
// The caravan on the road: one from either side by turns, from dark to dark.
export function caravan({x: X, r: R, road}, hung) {
  const {train: coaches} = KITS[hung ? 'futuristic' : 'default'], reach = R + FAR + 4, PACE = 2.4, trip = (2 * reach + 14) / PACE + 6;
  return clock => {
    const t = clock + trip * .32, n = floor(t / trip), go = (t - n * trip) * PACE - reach, way = n % 2 ? -1 : 1;
    return coaches.map((coach, k) => { const d = go - k * 1.72, x = X + way * d, y = road + way * .5; return {...coach(way > 0 ? 0 : PI), x, y, z: 0, order: x + y, moves: true, fade: left(abs(d), R)}; }).filter(f => f.fade > .03);
  };
}

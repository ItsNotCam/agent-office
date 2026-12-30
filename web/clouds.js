// Clouds over the map: see-through, made of big pixels, drifting with the wind over their own shadows. They part around the pointer.
import {BAYER, rng} from './ground.js';

const DOT = 2, KINDS = 9;  // a cloud's pixel in the drawing's, and how many shapes there are
const MOST = 44, FEW = 6;  // clouds under a grey sky, and on a clear day
const HOLE = 150;  // how far they part around the pointer, in the page's pixels
const SHADOW = [-26, 110];  // where a cloud's shadow falls
const RIM = 260;  // over how much of the edge of the map they fade
const TONES = {fair: [[255, 255, 255], [228, 238, 248], [196, 212, 232], [164, 184, 212]], grey: [[206, 214, 226], [170, 180, 198], [136, 146, 168], [108, 116, 140]]};
const sheetOf = (width, height) => Object.assign(document.createElement('canvas'), {width, height});

// One cloud: round tufts along a flat bottom, lit from the upper left, in four tones, with an edge that comes apart in dots.
const shapes = new Map();
function shape(look, n) {
  const id = `${look} ${n}`;
  if (shapes.has(id)) return shapes.get(id);
  const r = rng(`cloud ${n}`), w = Math.round(84 + n * 13 + r() * 26), h = Math.round(w * .5), foot = h * .74, tufts = [];
  for (let k = 0, most = 9 + n; k < most; k++) {
    const f = (k + .5) / most, mid = 1 - Math.abs(f - .5) * 2, size = w * (.07 + mid * .1) * (.8 + r() * .5);
    tufts.push([w * (.1 + f * .8) + (r() - .5) * 8, foot - size * .5 - r() * mid * h * .26, size]);
  }
  const img = sheetOf(w, h), dark = sheetOf(w, h), c = img.getContext('2d'), all = c.createImageData(w, h), under = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let best = 0, light = 0;
    for (const [u, v, size] of tufts) {
      const a = (x - u) / size, b = (y - v) / size * (y > v ? 1.7 : 1.05), up = 1 - a * a - b * b;
      if (up > best) best = up, light = -b * .62 - a * .3 + Math.sqrt(up) * .3 + (foot - y) / h * .5;
    }
    const b = BAYER[(y & 3) * 4 + (x & 3)], m = (y * w + x) * 4;
    if (best < .02 + b * .3) continue;
    all.data.set([...TONES[look][Math.max(0, Math.min(3, Math.floor(2.3 - light * 2.6 + (b - .5) * .9)))], 255], m);
    under.data[m + 3] = 255;
  }
  c.putImageData(all, 0, 0);
  dark.getContext('2d').putImageData(under, 0, 0);
  const made = {img, dark, w, h};
  shapes.set(id, made);
  return made;
}

// ---------- where they are ----------

// Spread evenly, as a share of the width and the height of the sky. `on` is how far each has faded in.
const all = Array.from({length: MOST}, (_, n) => ({u: (.5 + n * .7548776662) % 1, v: (.5 + n * .569840291) % 1, kind: n * 4 % KINDS, on: 0}));
const blown = [0, 0], hole = {x: 0, y: 0, open: 0, at: 0};
const toward = (v, goal, most) => v + Math.max(-most, Math.min(most, goal - v));
let pointer = null, grey = 0, stirred = false;  // `stirred` while the opening is still on the move

export const point = at => { pointer = at, stirred = true; };  // {x, y} on the page, or null when it's elsewhere
export const parting = () => stirred;
// Moves them on. `cloud` is how much of the sky they fill, from 0 to 1, or null for none at all, and `wind` is in the drawing's pixels a second.
export function step(dt, {cloud, wind, gloomy}) {
  blown[0] += wind[0] * dt, blown[1] += wind[1] * dt;
  grey = toward(grey, +gloomy, dt / 2);
  all.forEach((p, n) => { p.on = toward(p.on, +(cloud !== null && n < FEW + (MOST - FEW) * cloud), dt / 1.2); });
}
// The opening follows the pointer, a little behind it.
export function aim(s) {
  const now = performance.now(), dt = Math.min(.1, (now - hole.at) / 1000), fresh = !hole.open;
  hole.at = now;
  hole.open = toward(hole.open, +!!pointer, dt / .2);
  stirred = hole.open !== +!!pointer;
  if (!pointer) return;
  const [l, t] = s.part, box = s.canvas.getBoundingClientRect(), near = fresh ? 1 : 1 - Math.exp(-dt / .07);
  const x = l + (pointer.x - box.left) / s.zoom, y = t + (pointer.y - box.top) / s.zoom;
  hole.x += (x - hole.x) * near;
  hole.y += (y - hole.y) * near;
  stirred ||= Math.hypot(x - hole.x, y - hole.y) > 1;
}

// ---------- drawing ----------

// How far they've been blown, as finely as shows when the drawing is `k` times its size.
const offset = k => { const fine = k < 1 ? k * 4 : k; return blown.map(v => Math.round(v * fine) / fine); };
// Differs whenever they'd look different.
export const mark = k => all.some(p => p.on) && [...offset(k), grey, all.reduce((n, p) => n + p.on, 0), hole.open, ...hole.open ? [Math.round(hole.x), Math.round(hole.y)] : []].join();

export function draw(c, s, k) {
  const [l, t, r, b] = s.part, [L, T, R, B] = s.bounds.map(v => Math.round(v / DOT) * DOT), ROOM = 440;  // what comes in on one side starts out past the edge
  const [ox, oy] = offset(k), seen = [];
  // Where one is without the wind. Whatever is blown out on one side comes back in on the other.
  const place = (f, size, moved, from) => { const v = Math.round(f * size / DOT) * DOT; return v + from - Math.floor((v + moved) / size) * size; };
  const wide = R - L + ROOM, high = B - T + ROOM / 2;
  c.save();
  c.imageSmoothingEnabled = k < 1;
  for (const p of all) {
    if (!p.on) continue;
    const {dark, w, h} = shape('fair', p.kind), x = place(p.u, wide - wide % DOT, ox, L - ROOM) + ox, y = place(p.v, high - high % DOT, oy, T - ROOM / 2) + oy;
    if (x > r || x + w * DOT < l || y > b || y + h * DOT + SHADOW[1] < t) continue;
    const u = x + w, v = y + h, on = p.on * Math.max(0, Math.min(1, Math.min(u - L, R - u, v - T, B - v) / RIM));
    if (!on) continue;
    c.globalAlpha = .17 * on;
    c.drawImage(dark, x + SHADOW[0], y + SHADOW[1], w * DOT, h * DOT);
    seen.push({kind: p.kind, x, y, w, h, on});
  }
  const reach = HOLE / s.zoom * Math.sqrt(hole.open), looks = [['fair', 1 - grey], ['grey', grey]].filter(([, much]) => much);
  for (const {kind, x, y, w, h, on} of seen) {
    const near = hole.open && Math.hypot(Math.max(x - hole.x, 0, hole.x - x - w * DOT), Math.max(y - hole.y, 0, hole.y - y - h * DOT)) < reach;
    for (const [look, much] of looks) {
      const {img} = shape(look, kind);
      c.globalAlpha = .46 * on * much;
      c.drawImage(near ? cut(img, w, h, (hole.x - x) / DOT, (hole.y - y) / DOT, reach / DOT) : img, 0, 0, w, h, x, y, w * DOT, h * DOT);
    }
  }
  c.restore();
}

const pad = document.createElement('canvas'), brush = pad.getContext('2d');
let dots = null;  // one see-through pattern for each step of the dither
const patterns = () => dots ??= [...BAYER.keys()].sort((a, b) => BAYER[a] - BAYER[b]).map(n => {
  const t = sheetOf(4, 4);
  t.getContext('2d').fillRect(n & 3, n >> 2, 1, 1);
  return brush.createPattern(t, 'repeat');
});
// A cloud with an opening around x, y. Towards the middle more and more of its dots are gone, all but one in sixteen.
function cut(img, w, h, x, y, size) {
  if (pad.width < w || pad.height < h) Object.assign(pad, {width: Math.max(pad.width, w), height: Math.max(pad.height, h)});
  brush.globalCompositeOperation = 'copy';
  brush.drawImage(img, 0, 0);
  brush.globalCompositeOperation = 'destination-out';
  patterns().slice(0, 15).forEach((ink, n) => {
    brush.fillStyle = ink;
    brush.beginPath();
    brush.arc(x, y, size * (1 - n / 15 * .62), 0, 7);
    brush.fill();
  });
  return pad;
}

// Meteors: a shower of shooting stars high above the land, and a storm of burning rocks that come down on it. All of it is for show.
import {calm} from './common.js';
import {BAYER, rng} from './ground.js';

const cap = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), any = (lo, hi) => lo + Math.random() * (hi - lo), times = (n, f) => Array.from({length: n}, (_, k) => f(k));
const sheetOf = (width, height) => Object.assign(document.createElement('canvas'), {width, height});
// Colours from hot to cold, for fire, water and the tails of stars.
export const HOT = [0xffffff, 0xfff2b8, 0xffd458, 0xffa02e, 0xea5a1e, 0xa82c16, 0x5e1a14], WET = [0xffffff, 0xd6ecfb, 0x9accee, 0x5c9fd6, 0x356fa8];
export const TAILS = [[0xffffff, 0xd8eeff, 0x9accff, 0x5b93e6, 0x3a5fb4], [0xffffff, 0xfff0b0, 0xffc64e, 0xf0852c, 0xb04420]], SMOKE = [[0x6a6370, 0x4c4653, 0x342f3b], [0xe6eef7, 0xbccadb, 0x93a5bd]];
const at = (list, cold) => list[cap(Math.floor(cold * list.length), 0, list.length - 1)];
// Ways to go, with a length of 1: stars glide, rocks fall. Everything below that has three numbers has one for each size, small to large.
const GLIDE = [-.88, .475], FALL = [-.5, .866], STAR = [34, 58, 88], ROCK = [1.8, 3.2, 5], FIRE = [34, 58, 92], BLAST = [8, 15, 25], RING = [15, 30, 52], MARK = [6, 11, 18];
const SMOOTH = 5, STEPS = 9;  // how many pictures there are of something that thins out, and of a blast

// ---------- the pictures, a pixel to a dot ----------

// Rough patches, from 0 to 1.
const rough = Float32Array.from({length: 1024}, rng('meteors'));
const grain = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, v = (p, q) => rough[(q & 31) << 5 | p & 31];
  return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b;
};
// Makes every picture and finds it a place on one canvas. `ink` gives the colour of a dot, counted from the picture's own middle, or nothing.
function paint() {
  const all = [], piece = (box, ink) => {
    const [l, t, r, b] = box.map(Math.round), p = {w: r - l + 1, h: b - t + 1, ax: -l, ay: -t, x: 0, y: 0, data: null}, d = p.data = new Uint32Array(p.w * p.h);
    for (let y = t, n = 0; y <= b; y++) for (let x = l; x <= r; x++, n++) {
      const h = ink(x, y, BAYER[(y & 3) * 4 + (x & 3)]);
      if (h !== undefined) d[n] = (255 << 24 | (h & 255) << 16 | h & 0xff00 | h >> 16) >>> 0;
    }
    all.push(p);
    return p;
  };
  const rocky = (x, y, n, f) => Math.hypot(x, y) < ROCK[n] * (.82 + .3 * grain(Math.atan2(y, x) * 1.3 + 9 + f * 1.7, n * 5));
  const set = {
    stars: TAILS.map(inks => STAR.map((long, n) => times(SMOOTH, f => piece([-3, -long * GLIDE[1] - 3, -long * GLIDE[0] + 3, 3], (x, y, b) => {
      const s = -(x * GLIDE[0] + y * GLIDE[1]) / long, off = Math.abs(x * GLIDE[1] - y * GLIDE[0]), thick = .6 + n * .4;
      if (Math.hypot(x, y) <= thick) return f < 3 ? inks[0] : inks[1];
      if (n && !f && (!x || !y) && Math.abs(x + y) <= n + 1) return inks[2];
      if (s > 0 && off <= .55 + thick * (1 - s) * .8 && (1 - s) * (2.2 - f * .4) > b) return at(inks, s * 1.05 + f * .1 + off * .15);
    })))),
    // The fire around a rock and behind it, and the rock itself, which leaves a hole in the fire.
    fire: FIRE.map((long, n) => times(4, f => piece([-ROCK[n] - 3, -long * FALL[1] - ROCK[n], -long * FALL[0] + ROCK[n] + 3, ROCK[n] + 3], (x, y, b) => {
      const s = -(x * FALL[0] + y * FALL[1]), off = x * FALL[1] - y * FALL[0], g = s / long, round = ROCK[n] + 1.6, lick = grain(s * .22 + f * 8, off * .5 + f * 5 + 16);
      if (g > 1 || rocky(x, y, n, f) && s > -ROCK[n] * .35) return;
      const wide = s < 0 ? Math.sqrt(Math.max(0, round * round - s * s)) : round * (1 - g) ** .6 * (.7 + lick * .65);
      if (Math.abs(off) <= wide && b > (g - .55) * 2.1) return at(HOT, g * 1.1 + Math.abs(off) / wide * .4 - lick * .3 + (b - .5) * .2);
    }))),
    rocks: ROCK.map((size, n) => times(4, f => piece([-size - 1, -size - 1, size + 1, size + 1], (x, y, b) => rocky(x, y, n, f) && x * FALL[0] + y * FALL[1] < size * .35 ? [0x7a4030, 0x54303a, 0x33222e][cap(Math.floor(1.6 + (x - y) / size * .8 + b * .8), 0, 2)] : undefined))),
    // Three pictures of a burst of light, then a ball of fire that rises and comes apart.
    blasts: BLAST.map((size, n) => times(STEPS, f => piece([-size * 1.3, -size * 1.6, size * 1.3, size * .6], (x, y, b) => {
      if (f < 3) {
        const d = Math.hypot(x, y > 0 ? y * 2 : y) / size / [.75, 1.25, 1.05][f] / (.5 + .5 * Math.abs(Math.cos(Math.atan2(y, x) * 4 + f * .5)) ** 3);
        return d < 1 ? at(HOT, d * .55 - .12 + f * .1 + (b - .5) * .16) : undefined;
      }
      const g = (f - 2) / (STEPS - 2), lump = grain(x / size * 3.2 + n * 9 + 20, y / size * 3.2 + f * .5 + 20), d = Math.hypot(x, (y + size * (.2 + g * .5)) * 1.1) / size / (.75 + g * .3);
      if (y <= size * .3 && d < .6 + lump * .6 && lump + b * .35 > g * 1.05) return at(HOT, .2 + g * .55 + d * .35 - lump * .3);
    }))),
    rings: [HOT, WET].map(inks => RING.map(size => times(STEPS, f => {
      const g = (f + 1) / STEPS, wide = size * (1 - (1 - g) ** 2);
      return piece([-wide - 3, -wide / 2 - 2, wide + 3, wide / 2 + 2], (x, y, b) => Math.abs(Math.hypot(x, y * 2) - wide) < 2.6 - g * 1.3 && b > g * 1.2 - .45 ? at(inks, g * .85 + .05) : undefined);
    }))),
    // What's left on the ground, and the embers in it.
    marks: MARK.map((size, n) => times(SMOOTH, f => piece([-size * 1.2, -size * .6, size * 1.2, size * .6], (x, y, b) => {
      const lump = grain(x * .4 + n * 9 + 16, y * .8 + 16), d = Math.hypot(x, y * 2) / size + (lump - .5) * .5;
      return (1 - d) * 2.6 > b && b >= f / SMOOTH ? (lump > .5 ? 0x2d2229 : 0x1c1620) : undefined;
    }))),
    embers: MARK.map((size, n) => times(STEPS, f => piece([-size, -size * .5, size, size * .5], (x, y, b) => {
      const heat = 1 - Math.hypot(x, y * 2) / size * .8 + (grain(x * .7 + n * 7 + 16, y * 1.4 + 9) - .5) * .9 - f / STEPS * 1.15 + (b - .5) * .25;
      return heat > .12 ? at(HOT, 1.02 - heat * .75) : undefined;
    }))),
    puffs: SMOKE.map(inks => times(8, r => times(SMOOTH, f => piece([-r - 1, -r - 1, r + 1, r + 1], (x, y, b) => {
      const d = Math.hypot(x, y) / (r + .6) + (grain(x * .6 + r * 5 + 16, y * .6 + 16) - .5) * .4;
      return (1 - d) * 3 > b * .8 && b >= f / SMOOTH * .95 ? inks[cap(Math.floor(1.1 + (x * .5 + y * .85) / (r + 1) * 1.5 + (b - .5) * .7), 0, 2)] : undefined;
    })))),
    // Light from far away, over the edge of what you see.
    glows: times(STEPS, f => piece([-64, 0, 64, 18], (x, y, b) => { const d = Math.hypot(x / 64, y / 18) + f / STEPS * .7; return (1 - d) * 1.1 > b ? at(HOT, .3 + d * .6) : undefined; })),
  };
  let x = 0, y = 0, row = 0;
  for (const p of all.sort((p, q) => q.h - p.h)) {
    if (x + p.w > 1024) x = 0, y += row, row = 0;
    [p.x, p.y] = [x, y], x += p.w, row = Math.max(row, p.h);
  }
  const canvas = sheetOf(1024, y + row), c = canvas.getContext('2d'), image = c.createImageData(1024, y + row), out = new Uint32Array(image.data.buffer);
  for (const p of all) { for (let j = 0; j < p.h; j++) out.set(p.data.subarray(j * p.w, (j + 1) * p.w), (p.y + j) * 1024 + p.x); p.data = null; }
  c.putImageData(image, 0, 0);
  return {...set, plain: canvas, canvas: null, u: 0};
}
let art = null, u = 1, k = 1, dot = 0;  // `u` is how many pixels of the canvas a dot takes, `k` how many one of the scene takes, and `dot` how many of the scene a dot is
// Gets the pictures ready at the size they're drawn, since enlarging them takes long.
function fit(unit) {
  u = Math.max(1, Math.round(unit * 1.3)), k = scene.zoom * Math.min(2, window.devicePixelRatio || 1), dot = u / k;
  art ??= paint();
  if (art.u === u) return;
  const {width, height} = art.plain, large = sheetOf(width * u, height * u), c = large.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.drawImage(art.plain, 0, 0, large.width, large.height);
  art.canvas = large, art.u = u;
}

// ---------- what flies ----------

// Everything has its place in the scene's pixels, and its speed in dots a second. `h` is how high it is above that place, in dots.
const MOST = 600, GONE = 0, SPARK = 1, DROP = 2, PUFF = 3, STEAM = 4, G = 210, WIND = 7;
const [X, Y, H, VX, VY, VH, AGE, LIFE] = times(8, () => new Float32Array(MOST)), WHAT = new Uint8Array(MOST), SIZE = new Uint8Array(MOST);
let next = 0, scene = null, where = '', kind = 0, clock = 0, wait = 0, more = 0, rested = 0, moving = 0;
let stars = [], rocks = [], blasts = [], rings = [], marks = [], glows = [];
const flashes = [-9, -9, -9];  // when the last three were

// Lets go of one bit, in place of the oldest when there are too many.
function toss(what, x, y, h, vx, vy, vh, life, size) {
  const n = next = (next + 1) % MOST;
  X[n] = x, Y[n] = y, H[n] = h, VX[n] = vx, VY[n] = vy, VH[n] = vh, AGE[n] = 0, LIFE[n] = life, WHAT[n] = what, SIZE[n] = size;
}
// Whether there may be a bright flash now: no more than three in any second.
function bright() {
  if (clock - flashes[0] < 1.2) return false;
  flashes.shift(), flashes.push(clock);
  return true;
}
function star(warm, size) {
  const [l, t, r, b] = scene.part, life = any(.8, 1.5), v = any(260, 400) * (.8 + size * .2), way = v * life / 2 * dot;
  stars.push({x: l + any(.05, 1.05) * (r - l) - GLIDE[0] * way, y: t + any(.05, .8) * (b - t) - GLIDE[1] * way, v, size, warm: +warm, age: 0, life});
}
// Finds open land for a rock of this size, or water. Nothing tall may stand right in front of it.
const ROOM = [1.3, 2, 3];
function spot(size) {
  const {part: [l, t, r, b], bounds: [L, T], site: {land: m}} = scene, free = (x, y) => m.field(m.clear, x, y);
  for (let n = 0; n < 40; n++) {
    const u = any(l, r) - L, v = any(t, b + 40) - T, y = v + T - m.field(m.rise, u, v);
    if (y < t + (b - t) * .1 || y > b - 12 || m.edge(u, v) < .3 || free(u, v) < ROOM[size] || [35, 65, 95].some(d => free(u, v + d) < .4)) continue;
    return {x: u + L, y, wet: m.field(m.pond, u, v) > 0};
  }
  return null;
}
function rock() {
  const chance = Math.random(), size = chance > .84 && clock > rested ? 2 : chance > .5 ? 1 : 0, to = spot(size);
  if (!to) return star(true, size);
  if (size === 2) rested = clock + 2.4;
  rocks.push({...to, size, v: [300, 370, 430][size] * any(.92, 1.08), far: (to.y - scene.part[1]) / dot / FALL[1] + FIRE[size] * .6, left: 0});
}
// A rock hits the ground: light, a ring, sparks and smoke, or a splash.
function crash({x, y, size, wet}) {
  const force = [48, 76, 112][size];
  const out = (what, n, life, big) => times(n, () => {
    const a = Math.random() * 6.283, v = force * Math.random() ** .7;
    toss(what, x, y, 0, Math.cos(a) * v + FALL[0] * force * .25, Math.sin(a) * v * .5, force * any(.35, what === DROP ? 1.35 : 1.6), any(...life), Math.random() < big ? 2 : 1);
  });
  const smoke = (what, n, life) => times(n, () => {
    const a = Math.random() * 6.283, v = any(.1, .5) * force;
    toss(what, x + Math.cos(a) * size * 2 * dot, y, any(0, 4 + size * 5), Math.cos(a) * v, Math.sin(a) * v * .4, any(8, 14 + size * 9), any(...life), 1 + size + Math.floor(Math.random() * 3));
  });
  rings.push({x, y, size, wet: +wet, age: 0, life: .42 + size * .08});
  if (wet) out(DROP, [16, 34, 66][size], [.5, 1.2], .3), smoke(STEAM, [3, 6, 11][size], [.7, 1.6]);
  else {
    out(SPARK, [20, 44, 92][size], [.5, 1.35], .28), smoke(PUFF, [4, 8, 15][size], [1.2, 2.8]);
    const life = .45 + size * .06;
    blasts.push({x, y, size, age: bright() ? 0 : life * 3.1 / STEPS, life});
    marks.push({x, y, size, age: 0, life: 5 + size * 1.5});
  }
  if (size === 2) scene.canvas.parentElement.animate(['0 0', '-3px 2px', '2px -2px', '-1px 1px', '0 0'].map(translate => ({translate, easing: 'step-end'})), 170);
}

// ---------- as time goes by ----------

const clear = () => { stars = [], rocks = [], blasts = [], rings = [], marks = [], glows = [], moving = 0, WHAT.fill(GONE); };
// Whatever is still there is gone within this many seconds.
function hush(soon) {
  for (const r of rocks) for (let n = 0; n < 5; n++) toss(n < 3 ? SPARK : PUFF, r.x - FALL[0] * r.far * dot, r.y - FALL[1] * r.far * dot, 0, any(-30, 20), any(-10, 30), 0, soon, 1 + n % 2);
  rocks = [];
  const short = (age, life) => { const t = age / life, all = soon / (1 - t); return life - age > soon ? [t * all, all] : [age, life]; };
  for (const p of [...stars, ...marks]) [p.age, p.life] = short(p.age, p.life);
  for (let n = 0; n < MOST; n++) if (WHAT[n]) [AGE[n], LIFE[n]] = short(AGE[n], LIFE[n]);
}
const older = (list, dt) => list.filter(p => (p.age += dt) < p.life);
// Moves everything on, and sends the next one when it's time. `to` is 1 for a shower and 2 for a storm, and `over` the scene it's above.
// Where there's no ground none of them `hits` any: they all go past.
export function drift(dt, to, over, hits = true) {
  const place = [!!over.site, ...over.bounds].join();
  scene = over;
  if (place !== where) clear(), where = place;
  if (to !== kind) hush(.6), kind = to, wait = .2, more = 4;
  const storm = kind > 1, on = kind > 0;
  if (!on && !moving && !marks.length) {
    if (art) Object.assign(art, {canvas: null, u: 0});  // its memory goes back
    return void (dot = 0);
  }
  if (!dot) return;  // until it has been drawn once
  clock += dt, wait -= dt;
  if (on && wait <= 0) !storm ? shower() : hits ? strike() : swarm();
  for (const s of stars) s.x += GLIDE[0] * s.v * dot * dt, s.y += GLIDE[1] * s.v * dot * dt;
  for (const r of rocks) {
    r.far -= r.v * dt, r.left -= r.v * dt;
    if (r.far <= 0) { crash(r); continue; }
    while (r.left <= 0) {  // it leaves smoke behind
      r.left += [8, 6.5, 5][r.size];
      const d = (r.far + any(4, 14) + r.size * 4) * dot;
      toss(PUFF, r.x - FALL[0] * d, r.y - FALL[1] * d, 0, any(-5, 5), any(-4, 4), any(0, 5), any(.5, .9 + r.size * .25), r.size + Math.floor(Math.random() * 2));
    }
  }
  rocks = rocks.filter(r => r.far > 0);
  [stars, blasts, rings, marks, glows] = [stars, blasts, rings, marks, glows].map(list => older(list, dt));
  moving = stars.length + rocks.length + blasts.length + rings.length + glows.length;
  for (let n = 0; n < MOST; n++) {
    const what = WHAT[n];
    if (!what) continue;
    if ((AGE[n] += dt) >= LIFE[n]) { WHAT[n] = GONE; continue; }
    moving++;
    if (what < PUFF) VH[n] -= G * dt;
    else VX[n] += (WIND - VX[n]) * dt * 2.2, VY[n] -= VY[n] * dt * 2.2, VH[n] -= VH[n] * dt * .5;
    X[n] += VX[n] * dot * dt, Y[n] += VY[n] * dot * dt, H[n] += VH[n] * dt;
    if (H[n] < 0 && what === DROP) WHAT[n] = GONE;
    else if (H[n] < 0) H[n] = 0, VH[n] = VH[n] < -40 ? VH[n] * -.35 : 0, VX[n] *= .45, VY[n] *= .45;
  }
}
// Stars come in ones and twos, and now and then in a burst.
function shower() {
  star(Math.random() < .2, Math.floor(Math.random() ** 1.3 * 3));
  if (more > 0) return void (more--, wait = any(.08, .35));
  const chance = Math.random();
  more = chance < .15 ? Math.floor(any(4, 9)) : chance < .5 ? 1 : 0, wait = any(.12, .5);
}
// Rocks on the map, and in a city only streaks, with light from far away.
function strike() {
  wait = any(.16, .62);
  if (scene.site) return rock();
  star(true, Math.floor(Math.random() * 3));
  const [l, t, r] = scene.part;
  if (Math.random() < .4 && bright()) glows.push({x: any(l, r), y: t, age: 0, life: .5});
}

// A storm of them where there's nothing to hit: large ones, close together.
function swarm() {
  wait = any(.05, .28);
  star(Math.random() < .7, 1 + Math.floor(Math.random() * 2));
}

// ---------- drawing ----------

const show = (c, p, x, y) => c.drawImage(art.canvas, p.x * u, p.y * u, p.w * u, p.h * u, Math.round(x * k) - p.ax * u, Math.round(y * k) - p.ay * u, p.w * u, p.h * u);
const step = (p, n) => Math.min(n - 1, Math.floor(p.age / p.life * n)), turn = () => Math.floor(clock * 12);
const css = h => `#${h.toString(16).padStart(6, '0')}`, SPARKS = [...HOT, 0x3a2128].map(css), DROPS = WET.map(css);
// Draws bits of one sort, a colour at a time. Each has a cooler one right behind it.
function bits(c, what, inks) {
  const last = inks.length;
  for (let q = last; q >= 0; q--) {
    c.fillStyle = inks[Math.min(q, last - 1)];
    for (let n = 0; n < MOST; n++) {
      if (WHAT[n] !== what) continue;
      const t = AGE[n] / LIFE[n], ink = Math.floor(t * last), size = (t < .55 ? SIZE[n] : 1) * u;
      if (ink === q) c.fillRect(Math.round(X[n] * k), Math.round((Y[n] - H[n] * dot) * k), size, size);
      else if (ink + 1 === q && H[n] > 0) c.fillRect(Math.round((X[n] - VX[n] * dot * .022) * k), Math.round((Y[n] - (H[n] - VH[n] * .022) * dot) * k), u, u);
    }
  }
}
// Whether there's nothing to draw, now or soon. With reduced motion there never is.
const idle = () => !scene || calm() || !moving && !marks.length && !kind;
// Differs whenever it would look different.
export const look = () => calm() ? '' : !moving ? [kind, ...marks.map(p => step(p, 45))].join() : clock;
// Draws what doesn't shine: burnt ground, splashes, smoke and the rocks.
export function draw(c, unit) {
  if (idle()) return;
  fit(unit);
  for (const p of marks) show(c, art.marks[p.size][Math.max(0, step(p, SMOOTH * 3) - SMOOTH * 2)], p.x, p.y);
  for (const p of rings) if (p.wet) show(c, art.rings[1][p.size][step(p, STEPS)], p.x, p.y);
  bits(c, DROP, DROPS);
  for (let n = 0; n < MOST; n++) {
    if (WHAT[n] < PUFF) continue;
    const t = AGE[n] / LIFE[n];
    show(c, art.puffs[WHAT[n] - PUFF][Math.min(7, SIZE[n] + Math.floor(t * 3))][Math.min(SMOOTH - 1, Math.floor(Math.max(0, t * 1.5 - .5) * SMOOTH))], X[n], Y[n] - H[n] * dot);
  }
  for (const r of rocks) show(c, art.rocks[r.size][turn() & 3], r.x - FALL[0] * r.far * dot, r.y - FALL[1] * r.far * dot);
}
// Draws what shines: embers, rings, blasts, fire, sparks and stars.
export function glow(c, unit) {
  if (idle()) return;
  fit(unit);
  for (const p of marks) { const n = Math.floor(p.age / p.life * STEPS * 1.5); if (n < STEPS) show(c, art.embers[p.size][n], p.x, p.y); }
  for (const p of glows) show(c, art.glows[step(p, STEPS)], p.x, p.y);
  for (const p of rings) if (!p.wet) show(c, art.rings[0][p.size][step(p, STEPS)], p.x, p.y);
  for (const p of blasts) show(c, art.blasts[p.size][step(p, STEPS)], p.x, p.y);
  bits(c, SPARK, SPARKS);
  for (const r of rocks) show(c, art.fire[r.size][turn() & 3], r.x - FALL[0] * r.far * dot, r.y - FALL[1] * r.far * dot);
  for (const s of stars) {
    const t = s.age / s.life;
    show(c, art.stars[s.warm][s.size][cap(Math.floor(Math.max(.15 - t, (t - .55) * .75) * 14), 0, SMOOTH - 1)], s.x, s.y);
  }
}

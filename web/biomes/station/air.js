// The light and the weather round the station. There's no air, so no cloud, rain or snow, but the nebula has moods of its own: a wind of light from its stars, storms with
// lightning deep inside it, and gas that drifts by. What each looks like on the map and in a city is here, and from a train in train.js.
import {dice} from '../../dice.js';
import {BAYER, ashore, pen, rng, sheetOf} from '../../ground.js';
import {below, outline, reach} from './wheel.js';

const {abs, cos, floor, hypot, max, min, round, sin, PI} = Math, TAU = 2 * PI;
const NIGHT = [.36, .35, .52], hues = [NIGHT, [.5, .47, .64], [.74, .7, .82], [.93, .9, .95], [1, 1, 1]];
const wrap = (v, n) => (v % n + n) % n, kept = {};
// A picture made dot by dot, once: `ink(x, y, dither)` is [r, g, b, a] or nothing.
const drawn = (name, W, H, ink) => kept[name] ??= (() => { const img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const one = ink(x, y, BAYER[(y & 3) * 4 + (x & 3)]); if (one) image.data.set(one, (y * W + x) * 4); } return c.putImageData(image, 0, 0), img; })();

// ---------- solar wind ----------

// Long ribbons of light that stream by, turquoise at their foot and rose where they end, and sparks that they carry along.
const LONG = 960, TALL = 170, SIDE = 480;
const ribbon = () => { const wave = (x, n, p) => sin(x / LONG * TAU * n + p); return drawn('ribbon', LONG, TALL, (x, y, b) => {
  const up = (128 + wave(x, 1, 0) * 26 + wave(x, 3, 1) * 10 - y) / 104, much = max(0, .46 + .34 * wave(x, 2, 2) + .18 * wave(x, 5, 5) + .14 * wave(x, 29, 0) + .1 * wave(x, 67, 4)), v = up < 0 ? max(0, 1 + up * 9) : (1 - up) ** 1.3;
  return up < 1 && v * much > b * .9 + .08 ? up < .13 ? [186, 255, 244, 215] : up < .42 ? [84, 208, 218, 190] : up < .7 ? [140, 126, 232, 170] : [232, 112, 176, 160] : null;
}); };
function solar(c, [l, t, r, b], unit, clock, much) {
  const dot = 2 * max(1, round(unit)), img = ribbon(), wide = LONG * dot, high = TALL * dot;
  for (let n = 0, y = t - 40 * dot; y < b; n++, y += round(high * 1.6)) {
    c.globalAlpha = much * (.68 + .14 * sin(clock * .6 + n * 2));
    for (let x = l - wrap(l - round(clock * (9 + n % 3 * 3) + n * 590) * dot, wide); x < r; x += wide) c.drawImage(img, x, y, wide, high);
  }
  const all = kept.sparks ??= (r => Array.from({length: 80}, () => [r() * SIDE, r() * SIDE, r()]))(rng('station sparks')), size = max(1, round(unit)), span = round(SIDE * unit);
  all.forEach(([x, y, luck], n) => {
    c.globalAlpha = much * (.4 + .6 * luck), c.fillStyle = n % 3 ? '#a8f4ec' : '#f4b4d6';
    const long = size * (3 + floor(luck * 7)), u = l + wrap(round((x + clock * (50 + 60 * luck)) * unit) - l, span), v = t + wrap(round(y * unit) - t, span);
    for (let q = v; q < b; q += span) for (let p = u; p < r + long; p += span) c.fillRect(p - long, q, long, size);
  });
}

// ---------- drifting gas ----------

// Banks of it, like those of the nebula itself, but nearer.
const GAS = 512, gas = () => { const s = (v, n, p) => sin(v / GAS * TAU * n + p); return drawn('gas', GAS, GAS, (x, y, b) => {
  const u = x + s(y, 1, 1) * 34 + s(x + y, 2, 4) * 12, v = y + s(x, 1, 0) * 46 + s(x - y, 2, 2) * 16 + s(x * 2 + y, 3, 1) * 5;
  const thick = .02 + .24 * s(v * 2 + u, 1, 0) + .16 * s(v * 3 + u, 1, 2.4) + .1 * s(v * 5 + u * 2, 1, 1) + .05 * s(v * 9 + u * 2, 1, 3) + .12 * s(u - v, 1, 5), step = floor(thick * 8 + b);
  return step > 0 ? [[118, 66, 122, 60], [150, 82, 124, 92], [186, 104, 122, 118], [216, 136, 130, 140]][min(3, step - 1)] : null;
}); };
function drifting(c, [l, t, r, b], unit, clock, much) {
  const img = gas(), side = GAS * 2 * max(1, round(unit));
  for (const [go, down, one] of [[7, 0, .9], [-4, 211, .6]]) {
    c.globalAlpha = much * one;
    for (let y = t - wrap(t - down * side / GAS, side); y < b; y += side) for (let x = l - wrap(l - round(clock * go * unit), side); x < r; x += side) c.drawImage(img, x, y, side, side);
  }
}

// ---------- an ion storm ----------

// Lightning inside the nebula: a heap of gas that lights up from within, and the bolt that does it. It's behind the wheels: they are cut out of it, as the nebula and their decks are one picture by then.
const WIDE = 210, HIGH = 130, KINDS = 4, bolt = k => drawn(`bolt ${k}`, WIDE, HIGH, (x, y, b) => {
  const r = kept[`way ${k}`] ??= (r => { let at = WIDE / 2 - 20 + r() * 40; const way = Array.from({length: HIGH}, () => at += (r() - .5) * 5.4 + (r() < .1 ? (r() - .5) * 15 : 0)); return {way, side: r() < .5 ? -1 : 1, from: 40 + r() * 25}; })(rng(`ion ${k}`));
  if (y > 22 && y < HIGH - 24) { const a = r.way[y], n = r.way[y - 1]; if (x >= min(a, n) - .8 && x <= max(a, n) + .8) return [255, 250, 255, 255]; if (y > r.from && y < r.from + 28 && abs(x - r.way[floor(r.from)] - r.side * (y - r.from) * 1.3) < 1) return [214, 206, 255, 255]; }
  const u = (x / WIDE - .5) * 2, v = (y / HIGH - .5) * 2, puff = 1 - hypot(u, v) + .16 * sin(x * .045 + k * 2) * cos(y * .07 + k) + .07 * sin(x * .06 - y * .09 + k), step = floor(puff * 4.4 + b * 1.1);
  return step > 0 ? [[112, 96, 214, 70], [136, 126, 236, 105], [170, 166, 250, 140], [206, 206, 255, 170]][min(3, step - 1)] : null;
});
// How bright it is `t` seconds after it struck: twice in a row, and then it fades.
const flash = t => t < .08 ? 1 : t < .15 ? .35 : t < .25 ? .95 : max(0, .8 - (t - .25) * 1.5);
const flare = {};
function lightning(c, clock, much, scene) {
  const {site} = scene, wheels = site ? site.land.wheels : scene.wheels, home = site ? null : wheels?.[0], W = WIDE * 2, H = HIGH * 2;
  if (!wheels) return;
  let ready = 0;
  while (ready < wheels.length && outline(wheels[ready])) ready++;  // does a little of the first that isn't
  c.imageSmoothingEnabled = false;
  for (let n = 0; n < 5; n++) {
    const every = 2.1 + n * .83, one = floor(clock / every), on = flash(clock - one * every), luck = id => dice(`ion ${n} ${one} ${id}`);
    if (!on) continue;
    let x, y;
    if (home) { const a = luck('way') * TAU, far = home.r * .75 + luck('far') * 24; x = home.x + cos(a) * far, y = home.y + sin(a) * far; }
    else { const {W, H, tile, edge} = site.land, u = luck('u') * W, v = luck('v') * H; [x, y] = tile(u, v); if (edge(u, v) < .8) continue; }
    if (wheels.some(w => hypot(w.x - x, w.y - y) < (w.rings.at(-1)?.out ?? w.hub) * .7)) continue;  // none would be left to see
    const at = (x, y) => [round(scene.left + (x - y) * 16), round(scene.top + (x + y) * 8)], [u, v] = at(x, y).map((k, i) => k - [W, H][i] / 2);
    const near = wheels.filter(w => { const [wide, high] = reach(w), [p, q] = at(w.x, w.y); return p + wide >= u && p - wide <= u + W && q + high + below(w) >= v && q - high <= v + H; });
    if (near.some(w => wheels.indexOf(w) >= ready)) continue;
    const img = flare.img ??= sheetOf(W, H), f = pen(img);
    f.imageSmoothingEnabled = false, f.globalCompositeOperation = 'copy', f.drawImage(bolt(floor(luck('kind') * KINDS)), 0, 0, W, H), f.globalCompositeOperation = 'destination-out';
    for (const w of near) { const o = outline(w), [p, q] = at(w.x, w.y); f.drawImage(o.img, p - o.ax - u, q - o.ay - v); }
    c.globalAlpha = much * on, c.drawImage(img, u, v);
  }
}

const WIND = ['bb   bbb ', '  bbbb  b', '         ', 'www   ww ', '   www  w', '         ', 'rr    rrr', '  rrrr   ', '         '], IONS = ['  ddddd  ', ' ddddddd ', 'dddddwddd', 'ddddwdddd', ' ddwwwdd ', '    w    ', '   ww    ', '   w     ', '  w      '];
export default {
  hues: {dusk: hues, dawn: hues},
  kinds: {clear: 'Calm', solarwind: ['Solar wind', WIND], storm: ['Ion storm', IONS], fog: 'Drifting gas', meteors: 'Meteor shower', meteorstorm: 'Meteor storm'},
  sorts: {solarwind: {as: 'clear', solar: 1, often: 1}, storm: {as: 'clear', ions: 1}, fog: {as: 'clear', gas: 1}, meteorstorm: {gloomy: false}},
  draw(c, part, unit, clock, {solar: wind = 0, ions = 0, gas: thick = 0}, scene) {
    if (!wind && !ions && !thick) return;
    if (ions) { const [l, t, r, b] = part; c.globalAlpha = .34 * ions, c.fillStyle = '#0c0a2c', c.fillRect(l, t, r - l, b - t); }
    if (thick) drifting(c, part, unit, clock, thick);
    if (wind) solar(c, part, unit, clock, wind);
    c.globalAlpha = 1, ashore(c, part, scene);
  },
  behind(c, clock, {ions = 0}, scene) { if (ions && clock) lightning(c, clock, ions, scene); },
  look: (clock, {solar: wind, ions, gas: thick}) => wind || thick ? clock : ions || '',  // the lightning isn't in there
};

// The light and the weather over the moon. There's no air that could turn the light red or blue: the sun is white until it's gone, and then only the Earth
// shines, faint and cool. Nor are there clouds, rain or snow. What comes instead is dust and ice that sparkle, grains from space, and storms from the sun.
import {BAYER, rng, sheetOf, pen} from '../../ground.js';
import meadow from '../meadow/air.js';

const {abs, floor, max, min, round, sin, PI} = Math;
const NIGHT = [.17, .19, .27], hues = [NIGHT, [.36, .35, .43], [.72, .69, .72], [.93, .9, .88], [1, 1, 1]];
const COMES = {cloudy: 'motes', rain: 'grains', storm: 'solar', snow: 'ice'};  // what there is in place of what
// How strong each is right now, from 0 to 1. The domes shimmer with the last, see map.js.
export const amount = {motes: 0, grains: 0, solar: 0, ice: 0};
let last = 0;
function ease(clock, asked) {
  const by = clock && last ? max(0, min(.25, clock - last)) / 2 : 1;
  last = clock;
  for (const k in amount) amount[k] = max(0, min(1, amount[k] + (COMES[asked] === k ? by : -by)));
}

const SIDE = 480, kept = {}, specks = (name, many) => kept[name] ??= (r => Array.from({length: many}, () => [r() * SIDE, r() * SIDE, r(), r()]))(rng(`moon ${name}`));
const wrap = (v, n) => (v % n + n) % n, luck = (k, n) => (Math.imul(k + 1, 48271) ^ Math.imul(n + 7, 16807)) >>> 0;
// Calls `each` with every place in view where this spot is.
function everywhere([l, t, r, b], x, y, unit, each) {
  const wide = round(SIDE * unit), left = l + wrap(round(x * unit) - l, wide), top = t + wrap(round(y * unit) - t, wide);
  for (let v = top; v < b; v += wide) for (let h = left; h < r; h += wide) each(h, v);
}
const star = (c, h, v, u, k) => { c.fillRect(h, v, u, u); if (k) c.fillRect(h - k * u, v, (2 * k + 1) * u, u), c.fillRect(h, v - k * u, u, (2 * k + 1) * u); };
// Fine dust that floats by, lit by the sun.
function motes(c, part, unit, u, clock) {
  specks('motes', 90).forEach(([x, y, a, b], n) => { c.globalAlpha = amount.motes * (.25 + .5 * a), c.fillStyle = n % 4 ? '#b9b6c6' : '#e9e6ee', everywhere(part, x + clock * (5 + a * 9), y + sin(clock * .3 + b * 9) * 7, unit, (h, v) => c.fillRect(h, v, u, u)); });
}
// Ice as fine as flour, that sinks slowly and sparkles now and then.
function ice(c, part, unit, u, clock) {
  specks('ice', 260).forEach(([x, y, a, b], n) => {
    const shine = sin(clock * (.8 + a) + b * 40), k = shine > .9 ? 2 : shine > .7 ? 1 : 0;
    c.globalAlpha = amount.ice * (k ? .95 : .3 + .35 * a), c.fillStyle = k ? '#ffffff' : n % 3 ? '#9fdbe8' : '#d6f3f8';
    everywhere(part, x + sin(clock * .2 + b * 7) * 12 + clock * 2, y + clock * (5 + 9 * b), unit, (h, v) => star(c, h, v, u, k));
  });
}
// Grains of rock from space. Each is a short bright streak, and where it hits the dust jumps up.
const LEAN = .42;  // how far aside for each step down
function grains(c, part, unit, u, clock) {
  c.globalAlpha = amount.grains;
  for (let k = 0; k < 64; k++) {
    const t = clock * (.55 + (k % 5) * .06) + k * .618, n = floor(t), age = t % 1, x = luck(k, n) % SIDE, y = luck(k + 50, n) % SIDE;
    if (age < .22) everywhere(part, x, y, unit, (h, v) => {
      const up = round((.22 - age) * 900), long = 13 + k % 3 * 7;
      for (let i = 0; i < long; i++) c.fillStyle = i < 2 ? '#ffffff' : i < long * .5 ? '#ffd9a0' : '#c97a45', c.fillRect(h - round((up + i) * LEAN) * u, v - (up + i) * u, u, u);
    });
    else if (age < .62) everywhere(part, x, y, unit, (h, v) => {
      const f = (age - .22) / .4;
      if (f < .18) return c.fillStyle = '#fff4cf', star(c, h, v, u, 2);
      c.fillStyle = f < .6 ? '#d9d6e2' : '#9b98aa';
      for (let i = 0; i < 6; i++) { const w = (i - 2.5) * f * 3.4, up = f * (1 - f) * (18 - abs(i - 2.5) * 4); c.fillRect(h + round(w) * u, v - round(up) * u, u, u); }
    });
  }
}
// A storm from the sun: curtains of green and violet light that sway over it all, and what the sun throws, in fast thin streaks.
const TALL = 128;
function curtain() {
  const img = sheetOf(SIDE, TALL), c = pen(img), image = c.createImageData(SIDE, TALL), wave = (x, n, p) => sin(x / SIDE * 2 * PI * n + p);
  for (let x = 0; x < SIDE; x++) {
    const foot = 92 + wave(x, 2, 0) * 16 + wave(x, 5, 1) * 6, much = max(0, .5 + .3 * wave(x, 3, 2) + .22 * wave(x, 11, 0) + .16 * wave(x, 24, 4));
    for (let y = 0; y < TALL; y++) {
      const up = (foot - y) / 88, v = up < 0 ? max(0, 1 + up * 9) : (1 - up) ** 1.4;
      if (up < 1 && v * much > BAYER[(y & 3) * 4 + (x & 3)] * .9 + .08) image.data.set(up < .16 ? [170, 255, 214, 150] : up < .5 ? [84, 214, 168, 130] : [150, 104, 226, 120], (y * SIDE + x) * 4);
    }
  }
  return c.putImageData(image, 0, 0), img;
}
function solar(c, part, unit, u, clock) {
  const [l, t, r, b] = part, img = kept.curtain ??= curtain(), wide = SIDE * u, high = TALL * u;
  for (let n = 0, y = t - 40 * u; y < b; n++, y += round(high * .86)) {
    c.globalAlpha = amount.solar * (.3 + .1 * sin(clock * .7 + n * 2));
    for (let x = l - wrap(l - round(clock * (n % 2 ? -16 : 11) + n * 190) * u, wide); x < r; x += wide) c.drawImage(img, x, y, wide, high);
  }
  c.fillStyle = '#c8ffe8';
  specks('solar', 46).forEach(([x, y, a]) => { c.globalAlpha = amount.solar * (.3 + .4 * a), everywhere(part, x + clock * (260 + 240 * a), y + clock * 60, unit, (h, v) => { for (let i = 0; i < 3; i++) c.fillRect(h + i * 4 * u, v + i * u, 4 * u, u); }); });
}

export default {
  ...meadow, hues: {dusk: hues, dawn: hues}, clouds: false, weather: {cloudy: 'clear', rain: 'clear', storm: 'clear', snow: 'clear'},
  draw(c, part, unit, clock, {kind, asked}) {
    ease(clock, kind === 'off' ? null : asked);
    const u = max(1, round(unit));
    for (const [name, make] of Object.entries({solar, motes, ice, grains})) if (amount[name]) make(c, part, unit, u, clock);
    c.globalAlpha = 1;
  },
  look: (clock, {kind, asked}) => kind !== 'off' && COMES[asked] || Object.values(amount).some(Boolean) ? clock : '',
};
// The same from a train, where it's all round you.
export const falls = ({kind, asked, fog}) => {
  const what = kind === 'off' ? null : COMES[asked];
  return what === 'grains' ? {much: .22, speed: 26, long: .5, ink: [1, .85, .62, .8]} : what === 'ice' ? {much: .7, speed: .22, long: 0, ink: [.78, .95, 1, .9]} : what === 'solar' ? {much: .3, speed: 5, long: .3, ink: [.55, 1, .8, .55]}
    : {much: what === 'motes' ? .16 : fog * .3, speed: .1, long: 0, ink: [.75, .73, .8, .7]};
};

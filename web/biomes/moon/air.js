// The light and the weather over the moon. There's no air that could turn the light red or blue: the sun is white until it's gone, and then only the Earth
// shines, faint and cool. Nor are there clouds, fog, rain or snow. There are meteors, like everywhere, and now and then a storm from the sun.
import {BAYER, rng, sheetOf, pen} from '../../ground.js';
import meadow from '../meadow/air.js';

const {floor, max, min, round, sin, PI} = Math;
const NIGHT = [.17, .19, .27], hues = [NIGHT, [.36, .35, .43], [.72, .69, .72], [.93, .9, .88], [1, 1, 1]];
// How strong the storm from the sun is right now, from 0 to 1. The domes shimmer with it, see map.js.
export const amount = {solar: 0};
let last = 0;
function ease(clock, on) {
  const by = clock && last ? max(0, min(.25, clock - last)) / 2 : 1;
  last = clock, amount.solar = max(0, min(1, amount.solar + (on ? by : -by)));
}

const SIDE = 480, kept = {}, specks = (name, many) => kept[name] ??= (r => Array.from({length: many}, () => [r() * SIDE, r() * SIDE, r(), r()]))(rng(`moon ${name}`));
const wrap = (v, n) => (v % n + n) % n;
// Calls `each` with every place in view where this spot is.
function everywhere([l, t, r, b], x, y, unit, each) {
  const wide = round(SIDE * unit), left = l + wrap(round(x * unit) - l, wide), top = t + wrap(round(y * unit) - t, wide);
  for (let v = top; v < b; v += wide) for (let h = left; h < r; h += wide) each(h, v);
}
// A storm from the sun: curtains of green and violet light that sway over it all, and glowing specks between them.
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
    c.globalAlpha = amount.solar * (.46 + .14 * sin(clock * .7 + n * 2));
    for (let x = l - wrap(l - round(clock * (n % 2 ? -16 : 11) + n * 190) * u, wide); x < r; x += wide) c.drawImage(img, x, y, wide, high);
  }
  // Specks that drift by and light up now and then
  specks('solar', 90).forEach(([x, y, a, b], n) => {
    const shine = sin(clock * (1.1 + a) + b * 40), k = shine > .8 ? 1 : 0;
    c.globalAlpha = amount.solar * (k ? .95 : .25 + .35 * a), c.fillStyle = k ? '#eafff4' : n % 3 ? '#7fe8c0' : '#b48cf0';
    everywhere(part, x + clock * (9 + 12 * a), y + sin(clock * .4 + b * 9) * 9, unit, (h, v) => { c.fillRect(h, v, u, u); if (k) c.fillRect(h - u, v, 3 * u, u), c.fillRect(h, v - u, u, 3 * u); });
  });
}

const stormy = ({kind, asked}) => kind !== 'off' && asked === 'storm';
const FLARE = ['    y    ', '  y y  y ', '   yyy  o', ' yyyyyoor', '  yyyoor ', ' yyyyyoor', '   yyy  o', '  y y  y ', '    y    '];
export default {
  ...meadow, hues: {dusk: hues, dawn: hues}, clouds: false, weather: {storm: 'clear'},
  kinds: {real: null, clear: 'Clear skies', storm: ['Solar storm', FLARE], meteors: 'Meteor shower', meteorstorm: 'Meteor storm'},
  draw(c, part, unit, clock, now) {
    ease(clock, stormy(now));
    if (amount.solar) solar(c, part, unit, max(1, round(unit)), clock);
    c.globalAlpha = 1;
  },
  look: (clock, now) => stormy(now) || amount.solar ? clock : '',
};
// The same from a train, where it's all round you.
export const falls = now => stormy(now) ? {much: .4, speed: .3, long: 0, ink: [.6, 1, .85, .9]} : {much: 0, speed: .1, long: 0, ink: [0, 0, 0, 0]};

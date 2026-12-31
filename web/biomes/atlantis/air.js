// The light in the deep and what drifts through the water. Each kind of weather is something else down here:
//   clear        specks that drift, and shafts of light from far above     cloudy   none of that light
//   fog          clouds of silt                                            rain     bubbles that stream up
//   storm        a strong current, with bubbles, and lamps that flicker    snow     flakes that sink from above and never lie
//   meteors      a swarm of jellyfish that glow                            meteorstorm   the glowing tide, see tide.js
import {BAYER, patches, pen, rng, sheetOf, tiled} from '../../ground.js';
import {SIDE, jellies} from './jelly.js';
import {turn} from './tide.js';
import {end} from './water.js';

const TAU = 2 * Math.PI, wrap = (v, n) => (v % n + n) % n, r = rng('drift');
// What drifts is in tiles that come again and again, each moved as a whole, so a picture takes as many fills as there are tiles and not one for every speck.
// `paint(put, x, y)` draws one of them, and `many` are on each.
const SIDES = [307, 349, 383, 431], tiles = new Map();
function tile(id, k, many, paint) {
  if (tiles.has(id)) return tiles.get(id);
  const side = SIDES[k % 4], img = sheetOf(side, side), c = pen(img), q = rng(id);
  for (let n = 0; n < many; n++) {
    const x = Math.floor(q() * side), y = Math.floor(q() * side), put = (ink, i, j, w, h) => { c.fillStyle = ink; for (const p of [0, side]) for (const o of [0, side]) c.fillRect(x + i - p, y + j - o, w, h); };  // what goes over an edge comes in at the other
    paint(put, q());
  }
  tiles.set(id, c.createPattern(img, 'repeat'));
  return tiles.get(id);
}
// One of these over all that's in view, `x` and `y` dots of `u` further than where it began.
const over = (c, [l, t, right, b], u, fill, x, y) => { const i = Math.round(x) * u, j = Math.round(y) * u; c.save(), c.translate(i, j), c.scale(u, u), c.fillStyle = fill, c.fillRect((l - i) / u, (t - j) / u, (right - l) / u, (b - t) / u), c.restore(); };
// Calls `each` with every place in view where a spot is that comes again every `side` dots.
function everywhere([l, t, right, b], x, y, unit, side, each) {
  const wide = Math.round(side * unit), left = l + wrap(Math.round(x * unit) - l, wide), top = t + wrap(Math.round(y * unit) - t, wide);
  for (let v = top - wide; v < b; v += wide) for (let h = left - wide; h < right; h += wide) each(h, v);
}
// A shaft of light that leans, brightest along its middle. It fades in below the top, and out again the deeper it gets.
let ray = null;
function shaft() {
  if (ray) return ray;
  const [w, h] = [200, 160], img = sheetOf(w, h), c = pen(img), image = c.createImageData(w, h);
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n += 4) {
    const half = 15 + y * .06, much = Math.max(0, 1 - Math.abs(x - 178 + y * .92) / half) * Math.min(1, y / 40) * (1 - y / h);
    image.data.set([150, 245, 220, much * 235], n);
  }
  c.putImageData(image, 0, 0);
  return ray = img;
}
// Clouds of silt, in a picture that fits against itself.
const SILT = [512, 256];
let silt = null;
function cloud(c, u) {
  if (silt?.u === u) return silt.fill;
  const [w, h] = SILT, small = sheetOf(w, h), k = pen(small), image = k.createImageData(w, h), p = patches();
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n += 4) {
    const v = (p[tiled(x >> 1, y)] + p[tiled(x + 1 >> 1, y)]) / 2 - .42;
    if (Math.min(.88, v * 2.8) > BAYER[(y >> 1 & 3) * 4 + (x >> 1 & 3)]) image.data.set(v > .16 ? [104, 158, 138, 96] : [70, 126, 114, 92], n);
  }
  k.putImageData(image, 0, 0);
  const large = sheetOf(w * u, h * u), big = pen(large);
  big.imageSmoothingEnabled = false, big.drawImage(small, 0, 0, w * u, h * u);
  silt = {u, fill: c.createPattern(large, 'repeat')};
  return silt.fill;
}
// Their names down here, and their pictures for the menu, in the letters of INK in weather.js.
const kinds = {
  clear: ['Clear water', [' ww   ww ', 'w  www  w', '  y  y  y', '  y  y  y', ' y  y  y ', ' y  y  y ', 'y  y  y  ', '         ', 'bbbbbbbbb']],
  cloudy: ['Dim light', ['         ', ' gg   gg ', 'g  ggg  g', '         ', ' dd   dd ', 'd  ddd  d', '         ', ' kk   kk ', 'k  kkk  k']],
  fog: ['Silt', ['         ', '  ooo    ', ' ooooo o ', 'ooooooooo', ' ddooooo ', 'o  dddo o', '  o  o   ', ' o  o  o ', '         ']],
  rain: ['Bubbles', ['     bbb ', '    bw  b', '    b   b', ' bb  bbb ', 'bw b     ', 'b  b  b  ', ' bb  b b ', '      b  ', '  b      ']],
  storm: ['Strong current', ['         ', '     ww  ', '    w  w ', 'bbbbbbbw ', '         ', 'wwwwwwww ', '        w', 'bbbbb ww ', '         ']],
  snow: ['Marine snow', ['  w    g ', '     w   ', ' g     w ', '   w     ', '      g  ', 'w   w    ', '       w ', '  g  w   ', ' w     g ']],
  meteors: ['Jellyfish', ['  rrrrr  ', ' rwrrrrr ', 'rrrrrrrrr', 'rrrrrrrrr', ' r r r r ', ' o o o o ', '  o o o  ', ' o o o o ', '         ']],
  meteorstorm: ['Glowing tide', ['         ', '  bbb    ', ' bwwwb  b', 'bww bwwww', 'bw   bbb ', ' b     w ', '  w bbb  ', 'bbbbwwwbb', 'wwww   ww']],
};

const WATER = {as: 'clear'};
export default {
  tint: null, kinds, clouds: false, hits: true, haze: 1.7,
  // None of it falls from a sky: `draw` and train.js show what each is. `glow` is what shines by itself, jellyfish above 0 and the tide below
  sorts: {cloudy: {gloomy: true}, fog: WATER, rain: WATER, storm: {...WATER, gloomy: true}, snow: WATER, meteors: {...WATER, glow: .8}, meteorstorm: {...WATER, glow: -1}}, shelter: null, hues: {
    dusk: [[.17, .36, .46], [.26, .46, .54], [.46, .66, .68], [.74, .87, .85], [1, 1, 1]],
    dawn: [[.17, .36, .46], [.27, .50, .56], [.49, .73, .71], [.77, .92, .88], [1, 1, 1]],
  },
  draw(c, part, unit, clock, {kind}, scene) {
    const u = Math.max(1, Math.round(unit)), [l, t, right, b] = part, w = right - l, h = b - t, current = kind === 'storm';
    turn(kind === 'meteorstorm', clock);
    if (kind === 'cloudy' || current) c.fillStyle = `rgba(6,20,26,${current ? .22 + (Math.sin(clock * 31) * Math.sin(clock * 7.3) > .55 ? .16 : 0) : .3})`, c.fillRect(l, t, w, h);
    if (['off', 'clear', 'meteors'].includes(kind)) {  // they come and go
      c.imageSmoothingEnabled = true;
      for (let n = 0; n < 5; n++) {
        const x = l + wrap((n * .23 + clock * .004 * (n % 2 ? 1 : -1)) * w, w * 1.3) - w * .25, wide = h * (.5 + n * .37 % .5);
        c.globalAlpha = .2 * (.55 + .45 * Math.sin(clock * .5 + n * 2.1)), c.drawImage(shaft(), x, t, wide, h);
      }
      c.globalAlpha = 1, c.imageSmoothingEnabled = false;
    }
    if (kind === 'fog') {
      const fine = Math.max(1, Math.round(unit * 1.3)), fill = cloud(c, fine);
      c.fillStyle = 'rgba(58,112,100,.24)', c.fillRect(l, t, w, h), c.fillStyle = fill;
      for (const [pace, dx, dy] of [[9, 0, 0], [-5, 190, 120]]) {
        const i = Math.round(clock * pace * unit) + dx * fine, j = Math.round(clock * pace * .2 * unit) + dy * fine;
        c.translate(i, j), c.fillRect(l - i, t - j, w, h), c.translate(-i, -j);
      }
    }
    for (let k = 0; k < 4; k++) {  // what always drifts there: grey in the back, pale in front
      const near = k > 1, long = current ? near ? 9 : 5 : 1, fill = tile(`specks ${k} ${long}`, k, near ? 3 : 9, put => put(near ? 'rgba(190,236,222,.55)' : 'rgba(120,190,176,.4)', 0, 0, long, 1));
      over(c, part, u, fill, clock * (current ? 130 + 55 * k : 2 + 1.6 * k), Math.sin(clock * (.4 + k * .13) + k * 2) * 5 + clock * (current ? 20 + 5 * k : 1.4 + k * .5));
    }
    if (kind === 'snow') for (let k = 0; k < 6; k++) {
      const big = k % 3 === 2 ? 2 : 1;
      over(c, part, u, tile(`flakes ${k}`, k, big > 1 ? 50 : 90, put => put(big > 1 ? 'rgba(226,250,240,.92)' : 'rgba(150,204,192,.8)', 0, 0, big, big)), Math.sin(clock * (.22 + k * .05) + k * 1.7) * 12, clock * (8 + 2.6 * k));
    }
    if (kind === 'rain' || current) for (let k = 0; k < 6; k++) {
      const big = [1, 1, 3, 3, 5, 5][k], ink = big > 1 ? 'rgba(178,250,232,.85)' : 'rgba(150,226,210,.75)';
      const fill = tile(`bubbles ${k}`, k, [46, 46, 13, 13, 4, 4][k], put => {
        if (big === 1) return put(ink, 0, 0, 1, 1);
        for (const e of [0, big - 1]) put(ink, 1, e, big - 2, 1), put(ink, e, 1, 1, big - 2);
        put('#f0fffb', 1, 1, 1, 1);
      });
      over(c, part, u, fill, Math.sin(clock * (.9 + k * .2) + k) * (3 + k) + (current ? clock * (62 + 6 * k) : 0), -clock * (40 + 12 * k));
    }
    if (scene?.site || scene?.fade) { const k = (part[2] - part[0]) / (scene.part[2] - scene.part[0]); end(c, scene, scene.part[0] - part[0] / k, scene.part[1] - part[1] / k, k); }  // there's no water over the black beyond
  },
  glow(c, part, unit, clock, {kind}, scene) {
    if (kind !== 'meteors') return;
    const u = Math.max(1, Math.round(unit)), {part: [l, t, r], bounds: [L, T, R, B], site, fade} = scene, k = (part[2] - part[0]) / (r - l);
    jellies(clock, ({img, W, H, x0, y0}, x, y) => everywhere(part, x, y, u, SIDE, (h, v) => {
      const a = (h - part[0]) / k + l, b = (v - part[1]) / k + t, near = site ? Math.min(a - L, R - a, b - T, B - b) / 260 : fade?.at(Math.min(1, Math.hypot(a - fade.x, 2 * (b - fade.y)) / fade.r)) ?? 1;  // none swim beyond where the land ends
      if (near > 0) c.globalAlpha = Math.min(1, near), c.drawImage(img, h - Math.round(x0) * u, v - Math.round(y0) * u, W * u, H * u);
    }));
  },
  look: null,
};

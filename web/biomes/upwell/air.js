// The light in the cavern and what hangs in its air. Shafts of emerald light come down through cracks in the ceiling and move on slowly, and mineral dust that glows drifts up through
// them. Its kinds of weather are its own: rain that rises, mist over the lake, and the upwell itself, when all of the lake comes up in drops. Those are drawn by lake.js.
import {ashore, patches, pen, rng, sheetOf, tiled} from '../../ground.js';

const {ceil, floor, max, min, round, sin} = Math, wrap = (v, n) => (v % n + n) % n;
// Tiles that fit against themselves, each moved as a whole, as in the air of atlantis.
const SIDES = [311, 353, 389, 433], tiles = new Map();
function tile(id, k, many, paint) {
  if (tiles.has(id)) return tiles.get(id);
  const side = SIDES[k % 4], img = sheetOf(side, side), c = pen(img), r = rng(id);
  for (let n = 0; n < many; n++) {
    const x = floor(r() * side), y = floor(r() * side);
    paint((ink, i, j, w, h) => { c.fillStyle = ink; for (const p of [0, side]) for (const q of [0, side]) c.fillRect(x + i - p, y + j - q, w, h); }, r());
  }
  tiles.set(id, c.createPattern(img, 'repeat'));
  return tiles.get(id);
}
const over = (c, [l, t, right, b], u, fill, x, y) => { const i = round(x) * u, j = round(y) * u; c.save(), c.translate(i, j), c.scale(u, u), c.fillStyle = fill, c.fillRect((l - i) / u, (t - j) / u, (right - l) / u, (b - t) / u), c.restore(); };

// A shaft that leans to the left as it comes down, in a few flat steps like everything here. Its edges are frayed, and it's lost before it gets to the bottom.
let ray = null;
function shaft() {
  if (ray) return ray;
  const [w, h] = [260, 200], img = sheetOf(w, h), c = pen(img), image = c.createImageData(w, h), p = patches();
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n += 4) {
    const half = 11 + y * .13, off = Math.abs(x - 214 + y * .62) / half, thread = p[tiled(round(x + y * .62) * 3, 40)] * .5 + .6, much = max(0, 1 - off) ** .7 * thread * min(1, y / 16) * (1 - y / h) ** .8;
    image.data.set([150, 255, 205, round(much * 6) / 6 * 255], n);
  }
  c.putImageData(image, 0, 0);
  return ray = img;
}
let fog = null;
function mist(c) {
  if (fog) return fog;
  const [w, h] = [512, 256], img = sheetOf(w, h), k = pen(img), image = k.createImageData(w, h), p = patches();
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n += 4) { const v = (p[tiled(x >> 1, y)] + p[tiled((x >> 1) + 1, y)]) / 2; image.data.set([158, 226, 204, min(4, max(0, floor((v - .36) * 11))) * 30], n); }
  k.putImageData(image, 0, 0);
  return fog = c.createPattern(img, 'repeat');
}

const STILL = {as: 'clear'}, kinds = {
  clear: ['Still air', ['bb     bb', ' bb   bb ', '  b   b  ', '    w    ', '  b   b  ', '         ', ' b  w  b ', '         ', 'bbbbbbbbb']],
  rain: ['Rising rain', ['  w   w  ', '  b   b  ', '  b w b  ', ' w  b    ', ' b  b  w ', ' b     b ', '   w   b ', '   b     ', 'bbbbbbbbb']],
  fog: ['Lake mist', ['         ', '  ggggg  ', '         ', 'gggg gggg', '         ', ' ggggggg ', '         ', 'bbbbbbbbb', ' bbbbbbb ']],
  upwell: ['The upwell', ['  w  b  w', 'b   w    ', '  b   b w', 'w  w b   ', ' b  w  w ', '  w b b  ', ' bwbbbwb ', 'bbbbbbbbb', 'bbbbbbbbb']],
};
export default {
  tint: null, kinds, clouds: false, hits: false, haze: 1.3, hues: {
    dusk: [[.34, .47, .5], [.42, .55, .55], [.6, .72, .68], [.82, .9, .86], [1, 1, 1]],
    dawn: [[.34, .47, .5], [.42, .56, .56], [.6, .74, .7], [.82, .92, .88], [1, 1, 1]],
  },
  // `lift` is how much of it rises like rain, `mist` how thick that lies and `upwell` how far the lake has come up.
  sorts: {clear: {cloud: 0, often: 10}, rain: {...STILL, lift: 1, often: 4}, fog: {...STILL, mist: 1, often: 4}, upwell: {...STILL, upwell: 1, often: 1}},
  draw(c, part, unit, clock, now, scene) {
    const u = max(1, round(unit)), [l, t, right, b] = part, w = right - l, h = b - t, {lift = 0, mist: thick = 0, upwell = 0} = now;
    c.imageSmoothingEnabled = false;
    for (let n = 0; n < 7; n++) {
      const x = l + wrap((n * .23 + .1 + clock * .0022 * (n % 2 ? 1 : -1)) * w, w * 1.3) - w * .32, wide = h * (.72 + n * .37 % .5);
      c.globalAlpha = (.24 + .08 * upwell) * (.62 + .38 * sin(clock * .21 + n * 2.1)) * (1 - thick * .4), c.drawImage(shaft(), x, t, wide, h * (.8 + n * .29 % .2));
    }
    c.globalAlpha = 1;
    for (let k = 0; k < 4; k++) {  // the dust
      const near = k > 1, fill = tile(`dust ${k}`, k, near ? 12 : 22, (put, luck) => put(near ? luck < .3 ? 'rgba(255,214,110,.75)' : 'rgba(175,253,235,.8)' : 'rgba(99,236,208,.42)', 0, 0, 1, 1));
      over(c, part, u, fill, sin(clock * (.16 + k * .05) + k * 2) * 9 + clock * (k - 1.5) * .7, -clock * (1.6 + k * 1.1));
    }
    if (thick > .01) {
      c.globalAlpha = thick * .8;
      for (const [pace, y, n] of [[5, 0, 2], [-3.4, 90, 3]]) over(c, part, u * n, mist(c), clock * pace / n, y);
      c.globalAlpha = 1;
    }
    if (lift > .01) for (let k = 0; k < 4; k++) {
      const long = 4 + k * 2;
      c.globalAlpha = lift * (.5 + k * .13);
      over(c, part, u, tile(`rising ${k}`, k, [70, 54, 38, 24][k], put => { put('#effffb', 0, 0, 1, 2), put('rgba(99,236,208,.75)', 0, 2, 1, long >> 1), put('rgba(99,236,208,.35)', 0, 2 + (long >> 1), 1, long); }), sin(clock * .3 + k) * 3, -clock * (46 + k * 20));
      c.globalAlpha = 1;
    }
    ashore(c, part, scene);
  },
  glow: null, behind: null, look: null, shelter: null,
};

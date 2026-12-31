// A mountain in pixel art: a jagged outline, a lit side and a shaded one, gullies, and snow on top.
import {STAGE, pen, rgb, sheetOf} from './ground.js';

const LIT = [0x7d7f8a, 0x6b6d79, 0x5a5c68].map(rgb), SHADED = [0x3f404d, 0x353643, 0x2b2c38].map(rgb);
const WHITE = [0xe6ecf4, 0xc3cfe0].map(rgb), BLUE = [0x8797b6, 0x6d7d9e].map(rgb);  // snow in the light, and in the shade
const FOOT = [0x356336, 0x2b5531].map(rgb), INK = rgb(0x17151f);
const ROCKY = {lit: LIT, shaded: SHADED, white: WHITE, blue: BLUE};
export const GREEN = {lit: [0x5f9544, 0x4b823c, 0x3a743a].map(rgb), shaded: [0x2a5e35, 0x1f4a31, 0x183b2b].map(rgb), white: [0x8fb858, 0x74a14b].map(rgb), blue: [0x3a743a, 0x2a5e35].map(rgb)};  // overgrown, up to its top

// `r` rolls its dice, and `f` fades it into the dark around the map, from 1 to 0. Each of its pixels, which `wide` and `high` count, is two by two in the picture.
export function mountain(r, wide, high, f, {lit, shaded, white, blue, foot = FOOT} = ROCKY) {
  const W = wide + 4, H = high + 14, small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
  const put = (x, y, ink) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = (y * W + x) * 4;
    for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k + 3] = 255;
  };

  // One peak: its top is at `px`, `py` and its foot at `base`, `left` and `right` pixels to either side.
  const peak = (px, py, left, right, base) => {
    const tall = base - py;
    // How far a slope of `n` pixels has got to the side on every row down: in steps, some steep and some long.
    const steps = n => {
      const list = [0];
      let at = 0, hold = 0, pace = 1;
      for (let y = 1; y <= tall + 6; y++) {
        if (--hold < 0) hold = 1 + Math.floor(r() * 4), pace = r() < .3 ? 0 : r() < .45 ? 2 : 1;
        at += pace * n / tall * 1.02;
        list.push(at);
      }
      const all = list[tall];
      return list.map((v, y) => Math.round(all ? v * n / all : y * n / tall));
    };
    const west = steps(left), east = steps(right), crest = [0];  // the crest winds down between the lit side and the shaded one
    for (let y = 1, bend = 0, hold = 0, way = 1; y <= tall + 6; y++) {
      if (--hold < 0) hold = 2 + Math.floor(r() * 5), way = r() < .62 ? 1 : -1;
      if (r() < .7) bend += way;
      crest.push(Math.max(-west[y] * .5, Math.min(east[y] * .55, bend)));
    }
    const cap = high * (.3 + r() * .12) - (py - 2) * .75, teeth = [];  // the snow comes down to here, in teeth
    for (let x = 0, t = 0, go = 1; x < W; x++) {
      t += go;
      if (t > 2 + r() * 4) go = -1; else if (t < -1 - r() * 2) go = 1;
      teeth.push(t);
    }
    const gullies = Array.from({length: 3 + Math.floor(wide / 16)}, () => {
      const y = Math.floor(tall * (.16 + r() * .7)), long = 4 + Math.floor(r() * tall * .3), side = r() < .5 ? -1 : 1, off = r();
      return {y, long, side, from: crest[y] + side * (side < 0 ? west[y] : east[y]) * off * .8, fall: .5 + r() * .6};
    });
    for (let y = 0; y <= tall + 6; y++) for (let x = -west[y]; x <= east[y]; x++) {
      const X = px + x, bow = Math.round(5 - 5 * ((X - W / 2) / (W / 2)) ** 2 + (X * 7 % 5 > 2 ? 1 : 0));  // the foot is round, and a bit uneven
      if (y > tall - 1 + bow) continue;
      const bright = x < crest[y], near = Math.abs(x - crest[y]) < 1 + y * .16, snow = y < cap + teeth[(X + W) % W] * (bright ? 1 : 1.3), rock = near ? 0 : y / tall > .72 ? 2 : 1;
      let ink = snow ? bright ? white[+(!near && x < -west[y] * .55)] : blue[+!near] : (bright ? lit : shaded)[rock];
      for (const g of gullies) {
        const v = y - g.y;
        if (v >= 0 && v <= g.long && Math.abs(x - g.from - g.side * v * g.fall) < 1 && (g.side < 0) === bright) ink = snow ? blue[+!bright] : bright ? shaded[0] : lit[2];
      }
      if (y > tall - 5 + bow - (X * 5 % 7 > 3 ? 2 : 0) - (X * 3 % 11 > 7 ? 2 : 0)) ink = foot[+!bright];
      if ((x === -west[y] || x === east[y] || y === 0) && y < tall - 4) ink = snow && bright ? blue[0] : INK;
      put(X, py + y, ink);
    }
  };

  // Two lower peaks at the sides, the main one in front of them, and often a small one before that.
  const top = Math.round(W * (.4 + r() * .2)), base = H - 9, low = () => Math.round(high * (.38 + r() * .26));
  const a = Math.round(W * (.17 + r() * .08)), b = Math.round(W * (.76 + r() * .08));
  peak(a, low(), a - 2, Math.round(W * .3), base);
  peak(b, low(), Math.round(W * .3), W - b - 3, base);
  peak(top, 2, Math.round(top * .82), Math.round((W - top) * .82), base);
  if (r() < .75) peak(Math.round(W * (r() < .5 ? .3 : .64)), Math.round(high * (.6 + r() * .1)), Math.round(W * .2), Math.round(W * .2), base + 1);
  c.putImageData(image, 0, 0);
  const out = sheetOf(W * 2, H * 2), k = pen(out);
  k.imageSmoothingEnabled = false;
  k.drawImage(small, 0, 0, W * 2, H * 2);
  return out;
}

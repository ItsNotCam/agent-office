// The light and the weather. All of it stays outside: it rains, snows and blows over the waste, runs down the glass or lies on it, and the gardens stay green.
import {BAYER, rng, sheetOf} from '../../ground.js';
import {WALL, domes, front, onGlass, outline, rim} from './domes.js';

// Every dome in a drawing with where the middle of its city is in it, on the map as well as in the one city you're in.
const seen = new WeakMap();
function all(scene) {
  const list = scene.site ? scene.site.land ? domes(scene.site.land) : [] : scene.domes ?? [], key = `${scene.left} ${scene.top}`, had = seen.get(list);
  if (had?.key === key) return had.all;
  const out = list.map(d => { const u = scene.left + (d.x - d.y) * 16, v = scene.top + (d.x + d.y) * 8 - d.level; return {d, u, v, line: outline(d).map(([x, y]) => [u + x, v + y])}; });
  seen.set(list, {key, all: out});
  return out;
}

// Water that runs down the glass, along lines from the hub to the wall: which line, where on it, how fast, and how long it is.
const STREAMS = (r => Array.from({length: 420}, () => [r() * 2 * Math.PI, r(), .16 + r() * .16, .05 + r() * .1]))(rng('streams'));
function streams(c, {d, u, v}, k, dot, clock, much) {
  const tall = d.wall ?? WALL;
  c.fillStyle = 'rgba(214,232,244,.5)';
  for (const [a, from, pace, long] of STREAMS.slice(0, Math.round(d.R * 5 * much))) {
    const at = (from + clock * pace) % 1.15;
    for (let n = 0; n < 2; n++) {  // two dashes each, one after the other
      const t = (1 - at + n * long) * 1.35;
      if (t < 0 || t > 1.35 || !front(d, a, t)) continue;
      const [x, y] = onGlass(d, a, t);
      c.fillRect(Math.round((u + x) * k), Math.round((v - tall + y) * k), dot, dot * (3 + 2 * n));
    }
  }
}
// The snow that lies on a dome: a thin layer that one sees through, and only by the rim at the top, as what's inside has to stay in sight.
const hats = new WeakMap();
function hat(d) {
  if (hats.has(d)) return hats.get(d);
  const wide = Math.ceil(d.R * 22.63) + 2, high = Math.ceil(Math.hypot(d.R * 11.32, d.high) + 4), img = sheetOf(2 * wide, high + 4), c = img.getContext('2d'), r = rng(`snow on ${d.x}`), waves = Array.from({length: 5}, (_, n) => [n + 2, r() * 7, .05 / (1 + n * .3)]);
  for (let t = Math.PI / 2; t > .5; t -= .55 / d.high) for (let a = 0, step = .8 / Math.max(3, d.R * 22 * Math.cos(t)); a < 2 * Math.PI; a += step) {
    if (!front(d, a, t)) continue;
    const edge = .72 + waves.reduce((sum, [n, p, m]) => sum + Math.sin(a * n * 2 + p) * m, 0), [x, y] = onGlass(d, a, t), i = Math.round(x), j = Math.round(y), b = BAYER[(j & 3) * 4 + (i & 3)], much = (rim(d, a, t) - edge) * 4 + Math.min(0, (t - .8) * 3) + .5;
    if (much < b) continue;
    c.fillStyle = much > 1.2 + b * .3 ? '#f3f7fd' : '#dfe8f4', c.fillRect(wide + i, high + j, 1, 1);
  }
  const out = {img, ax: wide, ay: high};
  hats.set(d, out);
  return out;
}
const lying = scene => (scene.caps?.step ?? 0) / 31;

export default {
  // No meteor storm: it would be the end of so much glass.
  kinds: {clear: 'Clear skies', cloudy: 'Cloudy', fog: 'Sea mist', rain: 'Rain', storm: 'Storm', snow: 'Snow', meteors: 'Meteor shower'},
  tint: null, weather: {}, clouds: true, haze: 1.1,
  shelter: {
    // Within its wall no snow lies, on the floor or on the wall behind it.
    ground(land) {
      const list = domes(land).map(d => [...land.at(d.x, d.y), d]);
      return (u, v) => list.some(([x, y, d]) => { const i = (u - x) / (d.R * 22.63), j = (v - y + d.level) / (d.R * 11.31); return i * i + j * j < 1 || j < 0 && i * i + (j + WALL / d.R / 11.31) ** 2 < 1; });
    },
    sky: scene => all(scene).map(q => q.line),
  },
  look: (clock, now, scene) => [now.rain ? clock : 0, lying(scene)].join(),
  draw(c, [l, t, r, b], unit, clock, now, scene) {
    const k = (r - l) / (scene.part[2] - scene.part[0]), snow = lying(scene), dot = Math.max(1, Math.round(unit));
    let fresh = 0;  // one new cap of snow a picture, as each takes a moment to draw
    for (const q of all(scene)) {
      if ((q.u + q.d.R * 23) * k < l || (q.u - q.d.R * 23) * k > r) continue;
      if (snow && (hats.has(q.d) || !fresh++)) { const {img, ax, ay} = hat(q.d); c.globalAlpha = Math.min(1, snow * 1.6) * .3, c.drawImage(img, Math.round((q.u - ax) * k), Math.round((q.v - (q.d.wall ?? WALL) - ay) * k), img.width * k, img.height * k), c.globalAlpha = 1; }
      if (now.rain) streams(c, q, k, dot, clock, now.rain);
    }
  },
};

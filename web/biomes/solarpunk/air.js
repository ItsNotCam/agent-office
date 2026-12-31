// The light and the weather. The land died of drought, so it never rains or snows here. There's dust in the air, which stays out of the domes, and now and then
// their seeds go out on the wind, see bloom.js.
import {rng} from '../../ground.js';
import meadow from '../meadow/air.js';
import {BLOOM, bloom, streams, told} from './bloom.js';
import {domes, outline} from './domes.js';

// Every dome in a drawing with where the middle of its city is in it, on the map as well as in the one city you're in.
const seen = new WeakMap(), none = [];
function all(scene) {
  const list = scene.site ? scene.site.land ? domes(scene.site.land) : none : scene.domes ?? none, key = `${scene.left} ${scene.top}`, had = seen.get(list);
  if (had?.key === key) return had.all;
  const out = list.map(d => { const u = scene.left + (d.x - d.y) * 16, v = scene.top + (d.x + d.y) * 8 - d.level; return {line: outline(d).map(([x, y]) => [u + x, v + y]), u, v, wide: d.R * 22.63, high: Math.hypot(d.R * 11.32, d.high) + 15, low: d.R * 11.32 + 4}; });
  seen.set(list, {key, all: out});
  return out;
}
// Streaks of dust and sand that a storm drives over the land.
const GUSTS = (r => Array.from({length: 520}, () => [r(), r(), .7 + r() * .6, 5 + Math.floor(r() ** 2 * 22), r()]))(rng('dust storm')), SAND = ['rgba(226,190,140,.5)', 'rgba(196,152,104,.55)', 'rgba(244,216,172,.4)'];

function dusty(c, [l, t, r, b], unit, clock, now, storm, k, dot, inside) {
  // The fog and the clouds are of dust here.
  c.globalCompositeOperation = 'source-atop', c.fillStyle = `rgba(${storm ? '188,138,88' : '206,168,122'},${now.fog * (storm ? .85 : .7)})`, c.fillRect(l, t, r - l, b - t), c.globalCompositeOperation = 'source-over';
  if (!storm) return;
  const W = r - l + 120, H = b - t;
  for (const [n, [x, y, pace, long, luck]] of GUSTS.entries()) {
    if (luck > now.fog) continue;
    const u = l - 60 + (x * W + clock * pace * 520 * unit / 2) % W, v = t + (y * H + u * .12 + Math.sin(clock * 2 + n) * 6) % H;
    if (inside(u, v)) continue;
    c.fillStyle = SAND[n % 3], c.fillRect(Math.round(u), Math.round(v), dot * long, dot);
  }
}

export default {
  ...meadow,
  kinds: {
    clear: 'Clear skies', fog: 'Dust haze', storm: ['Dust storm', ['  oooooo ', ' oyyyyyyo', 'oyyyyyoo ', ' oooooo  ', '  oyyyyo ', '   oooo  ', '  oyyo   ', '   oo    ', '    o    ']], meteors: 'Meteor shower',
    [BLOOM]: ['Seed storm', ['  w w w  ', ' w  w  w ', '  w w w  ', '   www   ', ' w  y  w ', '    y    ', ' w  o    ', '    o  w ', '    o    ']],
  },
  weather: {storm: 'fog', [BLOOM]: 'clear'},
  tint: null, clouds: true, haze: 1.1,
  shelter: scene => all(scene).map(q => q.line),
  look: (clock, now) => { told(now); return now.fog || bloom().flying ? [clock, now.fog, now.asked].join() : ''; },
  draw(c, [l, t, r, b], unit, clock, now, scene) {
    told(now);
    const {flying} = bloom();
    if (!now.fog && !flying) return;
    const storm = now.asked === 'storm', k = (r - l) / (scene.part[2] - scene.part[0]), dot = Math.max(1, Math.round(unit)), roofs = all(scene);
    const inside = (x, y) => roofs.some(q => { const i = (x / k - q.u) / q.wide, j = y / k - q.v, h = j < 0 ? j / q.high : j / q.low; return i * i + h * h < 1; });
    if (flying) streams(c, [l, t, r, b], unit, clock, inside);
    if (now.fog) dusty(c, [l, t, r, b], unit, clock, now, storm, k, dot, inside);
    // On the map all of it ends where the land does, bit by bit.
    if (!scene.site || !scene.bounds) return;
    const [L, T, R, B] = scene.bounds.map(v => v * k), soft = 260 * k;
    c.globalCompositeOperation = 'destination-out';
    for (const [x0, y0, x1, y1, box] of [[L, 0, L + soft, 0, [l, t, L + soft - l, b - t]], [R, 0, R - soft, 0, [R - soft, t, r - R + soft, b - t]], [0, T, 0, T + soft, [l, t, r - l, T + soft - t]], [0, B, 0, B - soft, [l, B - soft, r - l, b - B + soft]]]) {
      if (box[2] <= 0 || box[3] <= 0) continue;
      const fade = c.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, '#000'), fade.addColorStop(1, 'rgba(0,0,0,0)'), c.fillStyle = fade, c.fillRect(...box);
    }
    c.globalCompositeOperation = 'source-over';
  },
};

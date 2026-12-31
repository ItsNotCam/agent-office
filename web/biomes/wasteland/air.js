// The light and the weather of the wasteland: haze of dust, ash that comes down like snow, a storm that glows green, and bombs, which are in bombs.js. None of it lies on the ground, and in a
// storm the light comes and goes softly.
import {rng} from '../../ground.js';
import meadow from '../meadow/air.js';

const {PI, floor, max, min, round, sin} = Math, SIDE = 487, wrap = (v, n) => (v % n + n) % n;  // how far apart the same speck is again, in dots
const specks = (() => { const r = rng('waste specks'); return Array.from({length: 620}, (_, n) => ({x: r() * SIDE, y: r() * SIDE, pace: .6 + r() * .8, long: 1 + floor(r() * r() * 9), ink: n % 3, phase: r() * 6.3})); })();
// What each kind is: its veil, how many specks, their colours, and how fast they go across and down, in dots a second. `asked` is the kind in weather.js that it stands in for.
const KINDS = {
  fog: {veil: [150, 122, 78, .3], many: 150, inks: ['rgba(120,100,68,.6)', 'rgba(196,172,124,.6)', 'rgba(222,204,160,.6)'], go: [70, 8], streak: 2},
  storm: {veil: [104, 142, 34, .27], many: 480, inks: ['rgba(75,120,36,.75)', 'rgba(150,214,60,.8)', 'rgba(214,248,130,.85)'], go: [190, 46], streak: 2, bolts: true},
  snow: {veil: [92, 88, 92, .24], many: 620, inks: ['rgba(70,66,72,.8)', 'rgba(176,170,168,.8)', 'rgba(214,208,202,.85)'], go: [14, 34], streak: 0},
};
const RIM = 260;  // pixels of the drawing over which it thins out towards the end of the land, past which there's only black
function ashore(c, [l, t, r, b], {part, bounds}) {
  const k = (r - l) / (part[2] - part[0]), [x, y, x2, y2] = bounds.map(v => v * k), rim = RIM * k;
  c.globalCompositeOperation = 'destination-out', c.globalAlpha = 1;
  for (const [from, to, left, top, right, bottom] of [[[x, 0], [x + rim, 0], l, t, x + rim, b], [[x2, 0], [x2 - rim, 0], x2 - rim, t, r, b], [[0, y], [0, y + rim], l, t, r, y + rim], [[0, y2], [0, y2 - rim], l, y2 - rim, r, b]]) {
    if (right <= left || bottom <= top) continue;
    const fade = c.createLinearGradient(...from, ...to);
    fade.addColorStop(0, '#000'), fade.addColorStop(1, 'rgba(0,0,0,0)'), c.fillStyle = fade, c.fillRect(left, top, right - left, bottom - top);
  }
}
const much = now => max(now.fog ?? 0, now.asked === 'snow' ? min(1, (now.cloud ?? 0) + .3) : 0);
function draw(c, view, unit, clock, now, scene) {
  const how = now.kind !== 'off' && KINDS[now.asked], thick = how ? how === KINDS.snow ? 1 : much(now) : 0;
  if (!(thick > 0)) return;
  const [l, t, r, b] = view, [red, green, blue, a] = how.veil, u = max(2, round(unit)), wide = SIDE * u;
  c.save(), c.fillStyle = `rgba(${red},${green},${blue},${(a * thick).toFixed(3)})`, c.fillRect(l, t, r - l, b - t), c.globalAlpha = thick;
  for (let ink = 0; ink < 3; ink++) {
    c.fillStyle = how.inks[ink];
    for (let n = ink; n < how.many; n += 3) {
      const g = specks[n], x = round((g.x + clock * how.go[0] * g.pace + sin(clock * .9 + g.phase) * 5) * u), y = round((g.y + clock * how.go[1] * g.pace + sin(clock * 1.7 + g.phase) * 4) * u), long = how.streak ? g.long * how.streak * u : u * (1 + (g.ink > 0) + (g.long > 6));
      for (let v = t + wrap(y - t, wide); v < b; v += wide) for (let h = l + wrap(x - l, wide); h < r; h += wide) c.fillRect(h, v, long, how.streak ? u : long);
    }
  }
  if (scene?.site) ashore(c, view, scene);
  c.restore();
}
// Green lightning: a thin bolt now and then, somewhere over the land. It comes up and goes in half a second, and lights only what's near it.
const EVERY = 5.3, LAST = .55;
function glow(c, [l, t, r, b], unit, clock, now, scene) {
  if (now.asked !== 'storm' || now.kind === 'off' || !clock) return;
  const n = floor(clock / EVERY), since = clock - n * EVERY, roll = rng(`bolt ${n}`), k = (r - l) / (scene.part[2] - scene.part[0]), [x, y, x2, y2] = scene.bounds.map(v => v * k);
  if (since > LAST) return;
  let u = x + (x2 - x) * (.2 + roll() * .6), v = y + (y2 - y) * (.02 + roll() * .2);
  const foot = v + (y2 - y) * (.2 + roll() * .3), size = max(2, round(unit)) * 2;
  c.save(), c.globalAlpha = sin(since / LAST * PI) * .8;
  const shine = c.createRadialGradient(u, foot, 0, u, foot, 170 * k);
  shine.addColorStop(0, 'rgba(196,255,110,.5)'), shine.addColorStop(1, 'rgba(196,255,110,0)'), c.fillStyle = shine, c.fillRect(u - 170 * k, foot - 170 * k, 340 * k, 340 * k);
  c.fillStyle = '#e6ffb0';
  while (v < foot) { const down = size * (2 + floor(roll() * 5)), side = roll() < .5 ? -size : size; c.fillRect(round(u), round(v), size, down), v += down, u += side, c.fillRect(round(min(u, u - side)), round(v - size), size * 2, size); }
  c.restore();
}

const HAZE = ['         ', ' ooooooo ', '         ', 'yyyyy yyy', '         ', ' ooo oooo', '         ', 'yyyyyyy  ', '         '];
const ASH = ['  ddddd  ', ' ddddddd ', 'ddddddddd', '         ', ' g  d  g ', '    g    ', 'd  g   d ', '  d   g  ', ' g   d   '];
const BOMB = ['    d    ', '   ddd   ', '    d    ', '   www   ', '  wwwww  ', '  rrrrr  ', '  wwwww  ', '   www   ', '    w    '];
export default {
  ...meadow, clouds: true, thunder: false, draw, glow,
  weather: {storm: 'fog', snow: 'cloudy', meteorstorm: 'cloudy'},  // it's `draw` that shows what these are
  kinds: {clear: 'Clear skies', cloudy: 'Overcast', fog: ['Dust haze', HAZE], rain: 'Rain', snow: ['Falling ash', ASH], storm: 'Radiation storm', meteorstorm: ['Falling bombs', BOMB]},
};

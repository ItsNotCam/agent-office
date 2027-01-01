// The weather of the overgrown city. Now and then the forest in it lets go of all its spores at once: the air turns a sickly gold, they blow through the streets in gusts and glow, leaves go with them, and
// here and there a cap somewhere down between the houses bursts and sends up a cloud of its own. On calmer days there's pollen, or fluff from the poplars. In the ride `spores` says how much of it there is, see ride.js.
import {some} from '../../some.js';
import meadow from '../meadow/air.js';
import {ashore, rng} from '../../ground.js';

const {PI, cos, floor, max, min, round, sin} = Math, SIDE = 419, wrap = (v, n) => (v % n + n) % n;  // how far apart the same speck is again, in dots
const specks = (() => { const r = rng('overgrown specks'); return Array.from({length: 420}, () => ({x: r() * SIDE, y: r() * SIDE, pace: .6 + r() * .8, big: r(), phase: r() * 6.3})); })();
// Calls `at` with where each of the first `many` specks is, wherever that's in view. They sway, and all of them speed up and slow down together, in gusts.
function drift([l, t, r, b], u, clock, from, many, [across, down], sway, at) {
  const wide = SIDE * u, gone = clock + sin(clock * .5) * .7;
  for (let n = from; n < from + many; n++) {
    const g = specks[n % specks.length], x = (g.x + gone * across * g.pace + sin(clock * .8 + g.phase) * sway) * u, y = (g.y + gone * down * g.pace + sin(clock * 1.3 * g.pace + g.phase * 2) * sway) * u;
    for (let v = t + wrap(y - t, wide); v < b; v += wide) for (let h = l + wrap(x - l, wide); h < r; h += wide) at(round(h), round(v), g, n);
  }
}
// A soft light for a spore, made once for each size.
const halos = new Map();
function halo(size, ink) {
  const key = `${size} ${ink}`;
  if (halos.has(key)) return halos.get(key);
  const one = Object.assign(document.createElement('canvas'), {width: size * 2, height: size * 2}), c = one.getContext('2d'), shine = c.createRadialGradient(size, size, 0, size, size, size);
  shine.addColorStop(0, `rgba(${ink},.42)`), shine.addColorStop(.45, `rgba(${ink},.13)`), shine.addColorStop(1, `rgba(${ink},0)`), c.fillStyle = shine, c.fillRect(0, 0, size * 2, size * 2);
  if (halos.size > 24) halos.clear();
  halos.set(key, one);
  return one;
}
// Keeps it to where there's land, or in a city to where that hasn't faded into the dark yet.
function within(c, view, scene) {
  ashore(c, view, scene);
  const {site, fade, part} = scene, [l, t, r, b] = view;
  if (site || !fade || fade.r > 1e5) return;
  const k = (r - l) / (part[2] - part[0]), dark = c.createRadialGradient(fade.x * k, 0, 0, fade.x * k, 0, fade.r * k);
  for (let f = 0; f < 1; f += .05) dark.addColorStop(f, `rgba(0,0,0,${1 - fade.at(f)})`);
  dark.addColorStop(1, '#000');
  c.save(), c.globalCompositeOperation = 'destination-out', c.globalAlpha = 1, c.translate(0, fade.y * k), c.scale(1, .5), c.fillStyle = dark, c.fillRect(l, (t - fade.y * k) * 2, r - l, (b - t) * 2), c.restore();
}
const LEAVES = ['#5f7a34', '#8a6a30', '#a8863c', '#3f5a2a'];

function draw(c, view, unit, clock, now, scene) {
  const storm = now.spores ?? 0, haze = now.kind === 'fog' ? now.fog ?? 0 : 0, u = max(2, round(unit)), [l, t, r, b] = view;
  if (!(storm > .01 || haze > .01)) return;
  c.save();
  if (storm > .01) {
    // The veil comes and goes in broad bands that move with the wind
    c.fillStyle = `rgba(118,112,34,${(.24 * storm).toFixed(3)})`, c.fillRect(l, t, r - l, b - t), c.globalAlpha = storm;
    const wide = 300 * u;
    for (let n = 0; n < 2; n++) {
      const shift = wrap(clock * (34 + n * 22) * u - l, wide);
      for (let x = l - wide + shift - wide; x < r + wide; x += wide) { const band = c.createLinearGradient(x, 0, x + wide, 0); band.addColorStop(0, 'rgba(206,190,84,0)'), band.addColorStop(.5, `rgba(206,190,84,${n ? .1 : .14})`), band.addColorStop(1, 'rgba(206,190,84,0)'), c.fillStyle = band, c.fillRect(x, t, wide, b - t); }
    }
    // Leaves that tumble: long, short, and from the side
    drift(view, u, clock, 300, 46, [120, 30], 14, (x, y, g, n) => { const turn = floor(clock * 7 * g.pace + g.phase) % 4; c.fillStyle = LEAVES[n % 4], turn % 2 ? c.fillRect(x, y, u * 3, u) : c.fillRect(x, y, u * 2, u * 2), turn === 2 && c.fillRect(x + u * 2, y - u, u, u); });
  } else c.fillStyle = `rgba(196,176,104,${(.2 * haze).toFixed(3)})`, c.fillRect(l, t, r - l, b - t), c.globalAlpha = haze, c.fillStyle = 'rgba(244,226,150,.75)', drift(view, u, clock, 0, 110, [16, 4], 6, (x, y, g) => c.fillRect(x, y, u, g.big > .8 ? u * 2 : u));
  c.restore(), within(c, view, scene);
}
// The spores themselves are after the light, as they glow. Every few seconds a cap bursts somewhere: a flash low down, and a ring of spores that spreads, rises and is blown off.
const EVERY = 3.1, LAST = 5.6;
function glow(c, view, unit, clock, now, scene) {
  const storm = now.spores ?? 0;
  if (!(storm > .01)) return;
  const u = max(2, round(unit)), [l, t, r, b] = view, k = (r - l) / (scene.part[2] - scene.part[0]);
  c.save();
  drift(view, u, clock, 0, 270, [74, 13], 11, (x, y, g, n) => {
    const shine = .55 + .45 * sin(clock * 2.2 * g.pace + g.phase * 3), big = g.big > .7;
    if (big) { const h = halo(9 * u, n % 3 ? '232,226,96' : '168,232,112'); c.globalAlpha = storm * shine, c.drawImage(h, x - h.width / 2 + u, y - h.height / 2 + u); }
    c.globalAlpha = storm * (.35 + .6 * shine), c.fillStyle = n % 3 ? '#f1e98a' : '#c4f08c', big ? (c.fillRect(x, y - u, u * 2, u * 4), c.fillRect(x - u, y, u * 4, u * 2)) : c.fillRect(x, y, g.big > .45 ? u * 2 : u, u);
  });
  if (scene.bounds) for (let n = floor((clock - LAST) / EVERY); n <= floor(clock / EVERY); n++) {
    const since = clock - n * EVERY;
    if (since < 0 || since > LAST) continue;
    const roll = rng(`burst ${n}`), [x, y, x2, y2] = scene.bounds.map(v => v * k), a = x + (x2 - x) * (.16 + roll() * .68), e = y + (y2 - y) * (.2 + roll() * .6), s = since / LAST, open = 1 - (1 - s) ** 3, fade = storm * (1 - s) ** 1.4;
    const h = halo(max(8, round(46 * k)), '224,232,104');
    c.globalAlpha = fade * min(1, since * 4), c.drawImage(h, a - h.width / 2, e - h.height / 2);
    for (let m = 0; m < 44; m++) {
      const way = roll() * 2 * PI, far = (.35 + roll() * .65) * 74 * k * open, p = round(a + cos(way) * far + s * s * 90 * k), q = round(e + sin(way) * far * .5 - open * 34 * k * roll());
      c.fillStyle = m % 3 ? '#f4ee9c' : '#c4f08c', c.fillRect(p, q, m % 5 ? u : u * 2, u);
    }
  }
  c.restore(), within(c, view, scene);
}

const SPORES = ['  y   g  ', 'g   y   y', '  ggggg  ', ' ggyggyg ', 'ggggggggg', 'y  www  y', '   www   ', ' y www g ', '   www   '];
const POLLEN = ['         ', ' yyyyyyy ', '         ', 'ooooo ooo', '  y    y ', ' yyy yyyy', '         ', 'ooooooo  ', '    y    '];
export default {
  ...some(meadow, 'clouds hits'), draw, glow,
  sorts: {storm: {as: 'cloudy', spores: 1, wind: [26, 5]}},
  kinds: {clear: 'Clear skies', cloudy: 'Overcast', fog: ['Pollen haze', POLLEN], rain: 'Rain', snow: 'Snow', storm: ['Spore storm', SPORES]},
};

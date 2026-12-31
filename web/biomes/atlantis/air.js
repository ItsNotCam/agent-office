// The light in the deep and what drifts through the water. Each kind of weather is something else down here:
//   clear        specks that drift, and shafts of light from far above     cloudy   none of that light
//   fog          clouds of silt                                            rain     bubbles that stream up
//   storm        a strong current, with bubbles, and lamps that flicker    snow     flakes that sink from above and never lie
//   meteors      jellyfish that glow                                       meteorstorm   a whole swarm of them
import {BAYER, patches, pen, rng, sheetOf, tiled} from '../../ground.js';

const TAU = 2 * Math.PI, wrap = (v, n) => (v % n + n) % n, r = rng('drift'), many = n => Array.from({length: n}, () => ({x: r(), y: r(), pace: .7 + r() * .6, phase: r() * TAU, slow: .3 + r() * .7}));
const SPECKS = [many(170), many(70)], BUBBLES = [many(150), many(46), many(14)], JELLIES = many(26), SIDE = [613, 487, 701];
// Calls `each` with every place in view where a spot is that comes again every `side` dots.
function everywhere([l, t, right, b], x, y, unit, side, each) {
  const wide = Math.round(side * unit), left = l + wrap(Math.round(x * unit) - l, wide), top = t + wrap(Math.round(y * unit) - t, wide);
  for (let v = top - wide; v < b; v += wide) for (let h = left - wide; h < right; h += wide) each(h, v);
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
// A jellyfish, a letter for each dot. It draws its bell in as it rises.
const BELLS = [
  ['   eeeee   ', '  eddddde  ', ' edddddddde', ' eddwdwddde', 'edddddddddde', 'e e e e e e', ' c  c c  c ', ' c c  c  c ', '  c c  c c ', '  c  c c   ', ' c   c  c  ', '     c     '],
  ['    eee    ', '   eddde   ', '  eddddde  ', '  edwdwde  ', '  eddddde  ', '  edddddde ', '  e e e e  ', '   c c c   ', '   c c c   ', '   c c c   ', '    c c    ', '    c c    '],
];
const HUES = [{e: '#d6bfff', d: 'rgba(150,110,240,.62)', w: '#fff0ff', c: 'rgba(190,150,255,.75)'}, {e: '#a9fbf0', d: 'rgba(50,190,190,.6)', w: '#f0fffb', c: 'rgba(120,240,230,.75)'}, {e: '#ffd0b0', d: 'rgba(235,110,120,.6)', w: '#fff2e2', c: 'rgba(255,160,140,.75)'}];
function jelly(c, x, y, u, look, hue) {
  BELLS[look].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== ' ') c.fillStyle = HUES[hue][row[i]], c.fillRect(x + i * u, y + j * u, u, u); });
}
const swarm = asked => asked === 'meteorstorm' ? 26 : asked === 'meteors' ? 8 : 0;

export default {
  tint: null, weather: {fog: 'clear', rain: 'clear', storm: 'clear', snow: 'clear', meteors: 'clear', meteorstorm: 'clear'}, clouds: false, haze: 1.7,
  hours: {
    dusk: [[.17, .36, .46], [.26, .46, .54], [.46, .66, .68], [.74, .87, .85], [1, 1, 1]],
    dawn: [[.17, .36, .46], [.27, .50, .56], [.49, .73, .71], [.77, .92, .88], [1, 1, 1]],
  },
  draw(c, part, unit, clock, {kind, asked}) {
    const u = Math.max(1, Math.round(unit)), [l, t, right, b] = part, w = right - l, h = b - t, off = kind === 'off', current = asked === 'storm' && !off;
    if (off) asked = 'clear';
    if (asked === 'cloudy' || current) c.fillStyle = `rgba(6,20,26,${current ? .22 + (Math.sin(clock * 31) * Math.sin(clock * 7.3) > .55 ? .16 : 0) : .3})`, c.fillRect(l, t, w, h);
    if (asked === 'clear' || asked === 'meteors') for (let n = 0; n < 5; n++) {  // shafts of light that lean, and come and go
      const x = l + wrap((n * .23 + clock * .004 * (n % 2 ? 1 : -1)) * w, w * 1.3) - w * .1, wide = (22 + n * 13 % 40) * u, bright = .045 * (.55 + .45 * Math.sin(clock * .5 + n * 2.1)), step = 4 * u;
      for (let y = 0; y < 12; y++) {  // they fade in below the top, and out again the deeper they get
        const v = t + Math.round(h * y / 12), tall = Math.round(h * (y + 1) / 12) + t - v;
        c.fillStyle = `rgba(150,245,220,${(bright * Math.min(1, (y + .5) / 3) * (1 - y / 12)).toFixed(4)})`;
        for (let q = 0; q < tall; q += step) for (const part of [1, .66, .33]) {  // brightest along the middle
          const across = Math.round((wide + (v + q - t) * .06) * part / u) * u;
          c.fillRect(Math.round((x - (v + q - t) * .42 - across / 2) / u) * u, v + q, across, Math.min(step, tall - q));
        }
      }
    }
    if (asked === 'fog') {
      const fine = Math.max(1, Math.round(unit * 1.3)), fill = cloud(c, fine);
      c.fillStyle = 'rgba(58,112,100,.24)', c.fillRect(l, t, w, h), c.fillStyle = fill;
      for (const [pace, dx, dy] of [[9, 0, 0], [-5, 190, 120]]) {
        const i = Math.round(clock * pace * unit) + dx * fine, j = Math.round(clock * pace * .2 * unit) + dy * fine;
        c.translate(i, j), c.fillRect(l - i, t - j, w, h), c.translate(-i, -j);
      }
    }
    SPECKS.forEach((all, n) => {  // what always drifts there: grey in the back, pale in front
      c.fillStyle = ['rgba(120,190,176,.5)', 'rgba(206,246,230,.72)'][n];
      const long = current ? 5 + 4 * n : 1;
      for (const p of all) everywhere(part, p.x * SIDE[n] + clock * (current ? 150 + 90 * n : 3 + 3 * n) * p.pace, p.y * SIDE[n] + Math.sin(clock * p.slow + p.phase) * 5 + clock * (current ? 26 : 2) * p.pace, unit, SIDE[n], (x, y) => c.fillRect(x, y, long * u, u));
    });
    if (asked === 'snow') SPECKS.forEach((all, n) => {
      c.fillStyle = ['rgba(150,204,192,.8)', 'rgba(226,250,240,.92)'][n];
      const s = (n + 1) * u;
      for (let m = 0; m < 2; m++) for (const p of all) everywhere(part, p.y * SIDE[m] + Math.sin(clock * p.slow * .7 + p.phase) * 9, p.x * SIDE[m] + clock * (9 + 8 * n) * p.pace, unit, SIDE[m], (x, y) => c.fillRect(x, y, s, s));
    });
    if (asked === 'rain' || current) BUBBLES.forEach((all, n) => {
      const big = [1, 3, 5][n];
      for (const p of all) everywhere(part, p.x * SIDE[n] + Math.sin(clock * 2 * p.slow + p.phase) * (3 + n) + (current ? clock * 70 : 0), p.y * SIDE[n] - clock * (42 + 26 * n) * p.pace, unit, SIDE[n], (x, y) => {
        c.fillStyle = n ? 'rgba(178,250,232,.85)' : 'rgba(150,226,210,.75)';
        if (!n) return c.fillRect(x, y, u, u);
        c.fillRect(x + u, y, (big - 2) * u, u), c.fillRect(x + u, y + (big - 1) * u, (big - 2) * u, u), c.fillRect(x, y + u, u, (big - 2) * u), c.fillRect(x + (big - 1) * u, y + u, u, (big - 2) * u);
        c.fillStyle = '#f0fffb', c.fillRect(x + u, y + u, u, u);
      });
    });
  },
  glow(c, part, unit, clock, {kind, asked}) {
    const u = Math.max(1, Math.round(unit * 1.2));
    if (kind !== 'off') for (const [n, p] of JELLIES.slice(0, swarm(asked)).entries()) everywhere(part, p.x * 760 + Math.sin(clock * .3 + p.phase) * 14, p.y * 760 - clock * 11 * p.pace, unit, 760, (x, y) => jelly(c, x, y, u, Math.sin(clock * 2.4 * p.pace + p.phase) > .2 ? 1 : 0, n % 3));
  },
  look: null,
};

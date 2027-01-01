// The light and the weather over the sea.
import meadow from '../meadow/air.js';
import {at, raging} from './storm.js';
import {some} from '../../some.js';

// ---------- the hurricane, seen from above ----------

const DOT = 2, STEP = 1 / 12;  // it's made of dots as large as a cloud's, and turns a little twelve times a second
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const TONES = [[112, 122, 146], [146, 156, 178], [184, 194, 212], [220, 228, 240], [248, 251, 255]];  // thin to thick

// Smooth noise from 0 to 1, for the torn edges of the cloud.
function lumpy(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)], f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), of = (a, b) => hash(a * 57 + b * 113);
  return (of(i, j) * (1 - u) + of(i + 1, j) * u) * (1 - v) + (of(i, j + 1) * (1 - u) + of(i + 1, j + 1) * u) * v;
}

// For every dot of one so large: how far out it is, which way, and how ragged the cloud is there. Worked out once.
let made = null;
function grid(wide) {
  if (made?.wide === wide) return made;
  const w = wide * 2, h = wide, far = new Float32Array(w * h), turn = new Float32Array(w * h), ragged = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = y * w + x, dx = (x - wide + .5) / wide, dy = (y - h / 2 + .5) / (h / 2);  // flat, as the ground is
    far[n] = Math.hypot(dx, dy);
    turn[n] = Math.atan2(dy, dx) - Math.log(far[n] + .02) * 3;
    ragged[n] = (lumpy(x / 11, y / 7) - .5) * 1.1 + (lumpy(x / 4, y / 3) - .5) * .6;
  }
  const canvas = Object.assign(document.createElement('canvas'), {width: w, height: h});
  return made = {wide, w, h, far, turn, ragged, canvas, image: canvas.getContext('2d').createImageData(w, h), step: null};
}
function painted(wide, clock) {
  const g = grid(wide), step = Math.floor(clock / STEP);
  if (g.step === step) return g.canvas;
  g.step = step;
  const data = g.image.data, round = step * STEP * 1.6;
  for (let n = 0; n < g.w * g.h; n++) {
    const far = g.far[n], a = g.turn[n] + round, m = n * 4;
    data[m + 3] = 0;
    if (far > 1 || far < .085) continue;  // past its edge, and its eye
    const band = Math.cos(a * 2) * .75 + Math.cos(a * 5 + far * 14) * .25 + g.ragged[n] * .45;
    const wall = Math.max(0, 1 - Math.abs(far - .18) * 9), core = Math.max(0, 1 - far * 2.2);
    const much = (Math.max(0, band + .25) * .8 + wall + core * .5) * Math.min(1, (1 - far) * 2.4);
    const dot = BAYER[(Math.floor(n / g.w) & 3) * 4 + (n % g.w & 3)] / 16;
    if (much < .1 + dot * .14) continue;
    const tone = TONES[Math.max(0, Math.min(4, Math.floor(much * 3.4 + dot - .5)))];
    data[m] = tone[0], data[m + 1] = tone[1], data[m + 2] = tone[2], data[m + 3] = Math.min(250, 30 + much * 220);
  }
  g.canvas.getContext('2d').putImageData(g.image, 0, 0);
  return g.canvas;
}

const hash = n => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
// Streaks of rain that the wind drives along, over all of the part.
function streaks(c, [l, t, r, b], unit, clock, many, strength) {
  const w = r - l, h = b - t;
  c.globalAlpha = strength, c.fillStyle = '#cfe0f0';
  for (let n = 0; n < many; n++) {
    const pace = 300 * (.7 + hash(n) * .6) * unit;
    const x = l + (hash(n + 1) * w + clock * pace) % w, y = t + (hash(n + 2) * h + clock * pace * .35) % h;
    for (let k = 0; k < 3; k++) c.fillRect(Math.round(x + k * 3 * unit), Math.round(y + k * unit), 3 * unit, unit);
  }
}
// Leaves off the palms, caught up and whirled round the eye.
function leaves(c, x, y, wide, unit, clock) {
  c.globalAlpha = .9;
  for (let n = 0; n < 40; n++) {
    const far = wide * (.15 + hash(n + 5) * .7), a = hash(n + 7) * 6.283 - clock * (1.9 - far / wide);
    const [u, v] = [Math.round(x + Math.cos(a) * far), Math.round(y + Math.sin(a) * far / 2)], flip = Math.floor(clock * 8 + n) % 2 ? 1 : -1;
    c.fillStyle = n % 2 ? '#4f8a45' : '#7a9a48';
    for (let k = -2; k <= 2; k++) c.fillRect(u + k * unit, v + flip * Math.round(k / 2) * unit, unit, unit);
  }
}

function draw(c, part, unit, clock, now, scene) {
  if (!raging(now)) return;
  if (!scene.site) return;  // in a city the storm's own rain is all there is: from in it, its shape isn't to be seen
  // On the map it's in one place, so what the storm would put over all of the sky is taken away again.
  c.clearRect(part[0], part[1], part[2] - part[0], part[3] - part[1]);
  c.save();
  {
    const k = (part[2] - part[0]) / (scene.part[2] - scene.part[0]), eye = at(scene, clock), wide = Math.round(eye.wide / DOT);
    const [x, y, far] = [eye.x * k, eye.y * k, eye.wide * k];
    if (x + far > part[0] && x - far < part[2] && y + far / 2 > part[1] && y - far / 2 < part[3]) {
      // It darkens all that's under it, rains in there, and throws leaves about.
      c.save(), c.beginPath(), c.ellipse(x, y, far * .92, far * .46, 0, 0, 7), c.clip();
      const shade = c.createRadialGradient(x, y * 2, far * .2, x, y * 2, far);
      shade.addColorStop(0, 'rgba(12, 20, 40, .36)'), shade.addColorStop(1, 'rgba(12, 20, 40, 0)');
      c.save(), c.scale(1, .5), c.fillStyle = shade, c.fillRect(x - far, y * 2 - far, far * 2, far * 2), c.restore();
      streaks(c, [x - far, y - far / 2, x + far, y + far / 2], unit, clock, 90, .55), c.restore();
      c.imageSmoothingEnabled = k < 1, c.globalAlpha = .82;
      c.drawImage(painted(wide, clock), x - far, y - far / 2, far * 2, far);
      leaves(c, x, y, far, unit, clock);
    }
  }
  c.restore();
}

// No snow on these islands: mist off the sea, warm rain, and a hurricane in place of a storm.
export default {...some(meadow, 'clouds hits'), draw, look: (clock, now) => raging(now) ? clock : 'still',
  kinds: {clear: 'Clear skies', cloudy: 'Cloudy', fog: 'Sea mist', rain: 'Tropical rain', storm: 'Hurricane', meteors: 'Meteor shower', real: 'Real time'}};

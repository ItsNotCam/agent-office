// The light and the weather over the sea.
import meadow from '../meadow/air.js';

// How much of a hurricane there is: it comes with the storm's rain, which is the only rain that heavy.
const blowing = now => now.kind === 'storm' ? Math.max(0, Math.min(1, (now.rain - .7) / .3)) : 0;

// Its arms of cloud, seen from above, painted once: two broad spirals and their ragged edges round a clear eye, in a few steps of thickness.
let arms = null;
const SIZE = 192;
function spiral() {
  const canvas = Object.assign(document.createElement('canvas'), {width: SIZE, height: SIZE}), c = canvas.getContext('2d'), image = c.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const dx = x / SIZE * 2 - 1, dy = y / SIZE * 2 - 1, far = Math.hypot(dx, dy);
    if (far > 1 || far < .1) continue;
    const turn = Math.atan2(dy, dx) - Math.log(far) * 2.6, ragged = Math.sin(x * .23 + y * .09) * Math.sin(y * .19 - x * .06) + Math.sin(x * .61 - y * .47) * .4;
    const band = Math.cos(turn * 2) + Math.cos(turn * 6 + far * 11) * .22 + ragged * .3, wall = Math.max(0, 1 - Math.abs(far - .17) * 12);
    const much = Math.min(1, Math.max(0, band) + wall) * Math.min(1, (far - .1) * 16) * Math.min(1, (1 - far) * 2.2), step = Math.round(much * 4);
    if (step) image.data.set([206 + step * 11, 216 + step * 9, 232 + step * 5, step * 62], (y * SIZE + x) * 4);
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

const hash = n => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
// What the wind has taken along: spray, and leaves off the palms.
function flying(c, [l, t, r, b], unit, clock, much) {
  const w = r - l, h = b - t, many = Math.min(260, Math.round(w * h / (unit * unit * 1500)));
  for (let n = 0; n < many; n++) {
    const leaf = n % 9 === 0, pace = (leaf ? 110 : 260) * (.7 + hash(n) * .6) * unit;
    const x = l + (hash(n + 1) * w + clock * pace) % w, y = t + (hash(n + 2) * h + clock * pace * .2 + (leaf ? Math.sin(clock * 3 + n) * 14 * unit : 0) + h) % h;
    c.globalAlpha = much * (leaf ? .95 : .4);
    if (!leaf) { c.fillStyle = '#e8f2fa', c.fillRect(Math.round(x), Math.round(y), 9 * unit, unit); continue; }
    const flip = Math.floor(clock * 6 + n) % 2 ? 1 : -1;  // it tumbles
    c.fillStyle = n % 2 ? '#4f8a45' : '#7a9a48';
    for (let k = -3; k <= 3; k++) c.fillRect(Math.round(x + k * unit), Math.round(y + flip * Math.round(k / 2) * unit), unit, (3 - Math.abs(k) > 1 ? 2 : 1) * unit);
  }
}

// The arms, turning about their eye, which wanders about the middle of what's in view. They're flattened as the ground is.
function whirl(c, [l, t, r, b], clock, much) {
  const across = Math.hypot(r - l, b - t) * 1.15;
  c.save(), c.imageSmoothingEnabled = false, c.globalAlpha = .55 * much;
  c.translate((l + r) / 2 + Math.sin(clock * .07) * (r - l) * .12, (t + b) / 2 + Math.cos(clock * .05) * (b - t) * .1);
  c.scale(1, .62), c.rotate(clock * .22), c.drawImage(arms ??= spiral(), -across / 2, -across / 2, across, across);
  c.restore();
}

// On the map they thin out towards where the land ends, as the clouds do. That takes a canvas of their own.
const FADE = 260;  // pixels of the drawing
let own = null;
function faded(c, part, clock, much, {bounds, part: seen}) {
  const [l, t, r, b] = part, w = Math.ceil(r - l), h = Math.ceil(b - t), k = (r - l) / (seen[2] - seen[0]);
  own ??= document.createElement('canvas');
  if (own.width !== w || own.height !== h) Object.assign(own, {width: w, height: h});
  const o = own.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0), o.globalCompositeOperation = 'source-over', o.clearRect(0, 0, w, h), o.translate(-l, -t);
  whirl(o, part, clock, much);
  o.globalCompositeOperation = 'destination-in';
  for (const axis of [0, 1]) {
    const from = bounds[axis] * k, to = bounds[axis + 2] * k, edge = Math.min(.5, FADE * k / (to - from));
    const shade = axis ? o.createLinearGradient(0, from, 0, to) : o.createLinearGradient(from, 0, to, 0);
    for (const [at, solid] of [[0, 0], [edge, 1], [1 - edge, 1], [1, 0]]) shade.addColorStop(at, `rgba(0, 0, 0, ${solid})`);
    o.fillStyle = shade, o.fillRect(l, t, w, h);
  }
  c.drawImage(own, l, t);
}

function draw(c, part, unit, clock, now, scene) {
  const much = blowing(now);
  if (!much) return;
  if (scene?.site) faded(c, part, clock, much, scene);
  else whirl(c, part, clock, much);
  c.save(), flying(c, part, unit, clock, much), c.restore();
}

// No snow on these islands: mist off the sea, warm rain, and a hurricane in place of a storm.
export default {...meadow, draw, look: (clock, now) => blowing(now) ? clock : 'still',
  kinds: {clear: 'Clear skies', cloudy: 'Cloudy', fog: 'Sea mist', rain: 'Tropical rain', storm: 'Hurricane', meteors: 'Meteor shower', real: 'Real time'}};

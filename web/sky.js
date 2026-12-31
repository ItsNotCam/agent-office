// Clouds, weather and whatever else the biome has in the air, on a canvas of their own above the drawing. It's drawn at a pace of its own, so they move smoothly while the drawing is made less often.
import {biome, picked} from './biomes.js';
import * as clouds from './clouds.js';
import {$, calm} from './common.js';
import * as daylight from './daylight.js';
import {due} from './limits.js';
import {during} from './timing.js';
import * as weather from './weather.js';

const DOT = 1.4;  // how large a pixel of the weather is on the page, unless the drawing's own are larger
let scene = null, going = 0, last = 0, drawn = '';

// Goes over this scene, or away when it's null. Only the map, which has a `site`, has clouds over it.
export function over(s) {
  scene = s;
  $('sky').hidden = !s;
  if (s) s.behind = c => { const {air} = biome(picked()); if (air.behind && !s.buried && !calm()) air.behind(c, weather.time(), weather.now, s); }, light(s);
  if (s && !going) last = performance.now(), going = requestAnimationFrame(tick);
}

// The map gets the light of the hour from office.js. A city is drawn again here when the biome has a tint, or no longer has one.
function light(s, again = false) {
  if (s.site) return;
  const hour = daylight.inCity();
  if (hour !== s.hour || again && hour) s.hour = hour, s.draw();
}
document.addEventListener('biome', () => { if (scene) light(scene, true); });

// Multiplies what's drawn by a colour, and leaves the empty parts empty.
const copy = document.createElement('canvas');
function tint(c, colour) {
  const {width, height} = c.canvas, k = copy.getContext('2d');
  if (copy.width !== width || copy.height !== height) Object.assign(copy, {width, height});
  k.globalCompositeOperation = 'copy';
  k.drawImage(c.canvas, 0, 0);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = colour;
  c.fillRect(0, 0, width, height);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(copy, 0, 0);
  c.restore();
}

// Catches up in the same frame once the drawing under it has been moved or sized, as by a zoom. Its own turn may have come before
// that, and it would show the clouds where they were for as long as the zoom goes on.
export function follow() {
  if (!going) return;
  cancelAnimationFrame(going);
  tick(performance.now());
}

function tick(at) {
  going = 0;
  const canvas = $('sky');
  if (!scene || !canvas.offsetParent) return;
  going = requestAnimationFrame(tick);
  // The settings say how often it's drawn. It's every frame while the clouds part, which follows the pointer, and at once when the drawing under it has moved.
  const moved = ['left', 'top', 'width', 'height'].some(k => canvas.style[k] !== scene.canvas.style[k]);
  if (!moved && !(clouds.parting() && document.hasFocus()) && !due('world', at, last)) return;
  during('sky', () => draw(canvas, at));
}
function draw(canvas, at) {
  const dt = Math.max(0, Math.min(.25, (at - last) / 1000)), still = calm(), clouded = !!scene.site, lit = clouded ? daylight.now : scene.hour, veil = lit?.veil ?? null, air = biome(picked()).air;
  last = at;
  if (!still) weather.drift(dt, scene);
  const {kind, cloud, wind, gloomy} = weather.now;
  clouds.step(still ? 9 : dt, {cloud: kind === 'off' || !air.clouds ? null : cloud, wind: still ? [0, 0] : wind, gloomy});  // with nothing moving, they're all there at once
  clouds.aim(scene);
  const {style} = scene.canvas, sharp = Math.min(1.5, window.devicePixelRatio || 1), k = scene.zoom * sharp, [l, t, r, b] = scene.part, [w, h] = [r - l, b - t].map(v => Math.round(v * k));
  const box = [style.left, style.top, style.width, style.height], time = still ? 0 : weather.time(), key = [...box, w, h, clouded && air.clouds && clouds.mark(k), weather.look(), veil, air.draw && [picked(), air.look ? air.look(time, weather.now, scene) : [time, weather.now.kind]]].join();
  if (key === drawn) return;  // nothing has moved by enough to see
  drawn = key;
  [canvas.style.left, canvas.style.top, canvas.style.width, canvas.style.height] = box;
  const c = canvas.getContext('2d');
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, {width: w, height: h});
  else c.setTransform(1, 0, 0, 1, 0, 0), c.clearRect(0, 0, w, h);
  if (scene.buried) return;  // no weather underground
  const [x, y] = [Math.round(l * k), Math.round(t * k)], part = [x, y, x + w, y + h], unit = Math.max(DOT, scene.zoom) * sharp;
  const over = () => { if (clouded && air.clouds) c.setTransform(k, 0, 0, k, -l * k, -t * k), clouds.draw(c, scene, k); };
  if (!air.shelter) over();
  c.setTransform(1, 0, 0, 1, -x, -y);
  weather.draw(c, part, unit);
  if (air.shelter) {  // what's under a roof is cut out of it again, and the clouds come after that
    c.globalCompositeOperation = 'destination-out', c.fillStyle = '#000';
    if (weather.now.rain || weather.now.snow || weather.now.fog) for (const line of air.shelter(scene)) c.beginPath(), line.forEach(([u, v], n) => c[n ? 'lineTo' : 'moveTo'](u * k, v * k)), c.fill();
    c.globalCompositeOperation = 'source-over', over(), c.setTransform(1, 0, 0, 1, -x, -y);
  }
  if (air.draw) c.save(), c.imageSmoothingEnabled = false, air.draw(c, part, unit, time, weather.now, scene), c.restore();  // at a standstill with reduced motion, as `time` stays 0
  if (veil && weather.now.meteors > 1) return tint(c, lit.tint), weather.glow(c, part, unit);  // its smoke is dark, and the veil is for what's pale
  copy.width &&= 0;  // only that needs it
  if (veil) c.globalCompositeOperation = 'source-atop', c.fillStyle = veil, c.fillRect(x, y, w, h), c.globalCompositeOperation = 'source-over';
  weather.glow(c, part, unit);
  if (air.glow) c.save(), air.glow(c, part, unit, time, weather.now, scene), c.restore();
}

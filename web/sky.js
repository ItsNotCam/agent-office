// What's over the map, on a canvas of its own above the drawing. It's drawn at the screen's own pace, so it moves smoothly while the drawing is made less often.
import * as clouds from './clouds.js';
import {$, calm} from './common.js';

const FAIR = {cloud: .12, wind: [8, 2], gloomy: false}, STILL = [0, 0];
let scene = null, going = 0, last = 0, drawn = '';

// Goes over this scene, or away when it's null.
export function over(s) {
  scene = s;
  $('sky').hidden = !s;
  if (s && !going) last = performance.now(), going = requestAnimationFrame(tick);
}

function tick(at) {
  going = 0;
  const canvas = $('sky');
  if (!scene || !canvas.offsetParent) return;
  going = requestAnimationFrame(tick);
  const dt = Math.max(0, Math.min(.1, (at - last) / 1000)), still = calm();
  last = at;
  clouds.step(still ? 9 : dt, still ? {...FAIR, wind: STILL} : FAIR);  // with nothing moving, they're all there at once
  clouds.aim(scene);
  const {style} = scene.canvas, k = scene.zoom * Math.min(2, window.devicePixelRatio || 1), [l, t, r, b] = scene.part, [w, h] = [r - l, b - t].map(v => Math.round(v * k));
  const box = [style.left, style.top, style.width, style.height], key = [...box, w, h, clouds.mark(k)].join();
  if (key === drawn) return;  // nothing has moved by enough to see
  drawn = key;
  [canvas.style.left, canvas.style.top, canvas.style.width, canvas.style.height] = box;
  const c = canvas.getContext('2d');
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, {width: w, height: h});
  else c.setTransform(1, 0, 0, 1, 0, 0), c.clearRect(0, 0, w, h);
  c.setTransform(k, 0, 0, k, -l * k, -t * k);
  clouds.draw(c, scene, k);
}

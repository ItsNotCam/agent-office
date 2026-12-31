"""The land under the map, and what's carved to stand on it, drawn by the page's own code in a headless browser. Skipped where there's none."""
import unittest

from test_rooms import CHROME, result

START = """
import {rng, survey} from '/ground.js';
import {mountain} from '/mountain.js';
import {paint, sketch} from '/paint.js';
import {CAR, autos, mouth, station, train} from '/voxel.js';
import {Scene, sheet} from '/scene.js';
const bad = new Set(), say = m => bad.add(m), r = rng('test'), filled = img => { const {width: w, height: h} = img, d = img.getContext('2d').getImageData(0, 0, w, h).data; let n = 0; for (let k = 3; k < d.length; k += 4) n += d[k] > 0; return n; };
if (!sheet.complete) await new Promise(done => sheet.onload = done);
"""
END = """
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

LAND = """
const STEP = .12, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// The same line with its points evenly spaced.
function even(points) {
  const out = [];
  let left = 0;
  points.forEach((a, k) => { const b = points[(k + 1) % points.length], d = far(a, b); for (; left < d; left += STEP) out.push([a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d]); left -= d; });
  return out;
}
// A railway round a few towns, with a mountain on it, and a river that crosses it.
function world(towns) {
  const size = 9 + towns * 5, a = r() * 6, b = r() * 6, wave = t => size * (1 + .12 * Math.sin(2 * t + a) + .08 * Math.sin(3 * t + b));
  const line = even(Array.from({length: 720}, (_, k) => { const t = k / 720 * 2 * Math.PI; return [Math.cos(t) * wave(t), Math.sin(t) * wave(t)]; })), N = line.length, every = Math.floor(N / towns);
  const middles = Array.from({length: towns}, (_, k) => line[k * every].map(v => v * (1 + 7 / size))), streets = middles.flatMap(([x, y], k) => [0, 1].map(d => ({mid: [x, y], until: 6, awake: k % 2 === 0, points: Array.from({length: 100}, (_, n) => d ? [x, y + n * .16 - 8] : [x + n * .16 - 8, y])})));
  const high = middles.map(() => 5 + r() * 60), pads = middles.map(([x, y], k) => ({level: high[k], spots: [[x + 2, y + 2, 2.7], ...streets.filter(s => s.mid[0] === x && s.mid[1] === y).flatMap(s => s.points.filter(p => far(p, s.mid) < s.until).map(p => [...p, 1.5]))]}));
  const from = Math.floor(every / 2) - 20, [bx, by] = line[from + 20], px = line.map(([x, y]) => [(x - y) * 16, (x + y) * 8]), reach = [0, 1].map(i => Math.max(...px.map(p => Math.abs(p[i]))) + 330);
  return [[-reach[0], -reach[1], reach[0], reach[1]], [0, 0], {
    yards: middles.map(([x, y], k) => [x + 2, y + 2, 2.7, k % 2 === 0]), streets, levels: middles.map(([x, y], k) => [x, y, 7, high[k]]), pads, river: Array.from({length: 300}, (_, k) => [k * .3 - 45, Math.sin(k * .1) * 2]),
    rail: {line, step: STEP, stops: middles.map((_, k) => ({x: line[k * every][0], y: line[k * every][1], at: k * every * STEP})), bores: [{x: bx, y: by, r: 1.6, from, to: from + 40}]}}];
}
const done = job => { let step; while (!(step = job.next()).done); return step.value; };
for (let n = 0; n < 9; n++) {
  const towns = 1 + n % 5, args = world(towns), land = done(survey(...args)), {W, H} = land, {yards, rail, pads} = args[2], name = `map ${n} with ${towns} towns`;
  for (const what of ['rise', 'pond', 'green', 'clear', 'wet', 'run']) if (!land[what].every(Number.isFinite)) say(`${name}: ${what} isn't a number everywhere`);
  for (const [x, y] of yards) if (land.field(land.pond, ...land.at(x, y)) > 0) say(`${name}: a house stands in the water`);
  for (const {level, spots} of pads) for (const [x, y] of spots) if (Math.abs(land.high(x, y) - level) > .1) say(`${name}: a city isn't level`);
  for (const t of rail.stops) if (Math.abs(land.track(t.at) - land.high(t.x, t.y)) > 4) say(`${name}: a station is ${Math.round(land.track(t.at) - land.high(t.x, t.y))} above the ground`);
  land.run.forEach((z, k) => { if (Math.abs(z - land.run[(k + 1) % land.run.length]) > 2.5) say(`${name}: the railway is too steep`); });
  if (!land.spans.length && land.run.some((_, k) => !land.bored[k] && land.field(land.pond, ...land.over(k, 0)) > 0)) say(`${name}: the railway runs through water`);
  const coarse = sketch(land);
  if (filled(coarse) !== coarse.width * coarse.height) say(`${name}: the coarse picture has holes`);
  land.lots = yards.map(([x, y, , awake]) => ({x: x - 1.5, y: y - 1.5, name: 'dc', up: 42}));
  const job = paint(sheet, land);
  let step, slices = 0;
  while (!(step = job.next()).done) slices++;
  const all = filled(step.value);
  if (step.value.width !== W || step.value.height !== H || all < W * H) say(`${name}: ${W * H - all} pixels aren't painted`);
  for (const [kind, what] of [[6, 'no shadow falls'], [7, 'the foot of no wall is shaded'], [8, 'no snow can pile up against a wall']]) if (!step.value.spots.kind.includes(kind)) say(`${name}: by its buildings, ${what}`);
  if (slices < 40) say(`${name}: painted in only ${slices} slices`);
}
"""
CARVED = """
for (let n = 0; n < 400; n++) {
  const wide = 37 + Math.floor(r() * 110), high = Math.round(wide * (.5 + r() * .24)), img = mountain(rng(`mountain ${n}`), wide, high, 1);
  if (img.width !== 2 * (wide + 4) || filled(img) < img.width * img.height * .25) say(`mountain ${n}, ${wide} by ${high}, is hardly there`);
}
const all = {'front coach': train.front, 'middle coach': train.middle, 'back coach': train.back, ...Object.fromEntries(autos.map((a, n) => [`car ${n}`, a])), station: t => station(t, 1), 'station on the other side': t => station(t, -1), mouth};
for (const [name, make] of Object.entries(all)) for (let k = 0; k < 16; k++) {
  const {img, ax, ay} = make(k * Math.PI / 8);
  if (filled(img) < 40) say(`${name} is hardly there, turned ${k} sixteenths`);
  if (!(ax > 0 && ay > 0 && ax < img.width && ay < img.height)) say(`${name} stands outside its own picture`);
}
const whole = filled(train.middle(0).img), half = filled(train.middle(0, 0, 99).img);
if (half < whole * .4 || half > whole * .7 || train.middle(0, 0, 99) !== train.middle(0, 0, 99)) say(`half a coach is ${half} pixels of ${whole}`);
if (train.middle(0, -CAR, CAR) !== train.middle(2 * Math.PI)) say('a whole coach is carved more than once');
"""
SCENE = """
const scene = (more = {}) => Object.assign(new Scene(document.createElement('canvas'), 4, 4), more), canvas = (w, h, ink) => { const out = Object.assign(document.createElement('canvas'), {width: w, height: h}), c = out.getContext('2d'); c.fillStyle = ink, c.fillRect(0, 0, w, h); return out; };
const pixel = (img, x, y) => [...img.getContext('2d').getImageData(x, y, 1, 1).data];
const s = scene(), [l, t, right, b] = s.bounds, w = right - l, h = b - t;
s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: 2, y: 2, r: 40});
s.backdrop = canvas(4, 4, '#204020');
s.paint();
if (s.ground === s.backdrop || s.ground.width !== w || s.ground.height !== h || filled(s.ground) !== w * h) say('a coarse backdrop is not spread over the whole scene');
const done = s.backdrop = Object.assign(canvas(w, h, '#204020'), {reach: [l, t, right, b]});
s.ground = null;
s.paint();
const [u, v] = [s.left - l, s.top + 32 - t], once = pixel(done, u, v);
if (s.ground !== done || once[0] <= 0x20) say('a finished backdrop has to be the floor, with its lights in it');
s.ground = null;
s.paint();
if (`${pixel(done, u, v)}` !== `${once}`) say('the lights were added twice');
s.lights = [];
s.moving = [{img: canvas(6, 6, '#ff0000'), ax: 3, ay: 3, x: 2, y: 2, order: 4}];
Object.assign(s.canvas, {width: w, height: h}), Object.assign(s, {part: s.bounds, times: 1, zoom: 1});
s.draw();
if (`${pixel(s.canvas, u, v)}` !== '255,0,0,255') say(`a thing with its own picture isn't where it stands: ${pixel(s.canvas, u, v)}`);
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class GroundTest(unittest.TestCase):
    def test_the_land_of_any_map(self):
        result(self, START + LAND + END)

    def test_mountains_trains_cars_and_stations(self):
        result(self, START + CARVED + END)

    def test_a_scene_on_painted_land(self):
        result(self, START + SCENE + END)


if __name__ == "__main__":
    unittest.main()

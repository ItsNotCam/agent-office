"""The two types of trains, by the page's own code in a headless browser. Skipped where there's none."""
import unittest

from test_map import CAB, END, START
from test_rooms import CHROME, result

# Every import comes first, so the type is picked once all of the page's code is there.
FUTURISTIC = """
import {run} from '/trains.js';
run('futuristic');
"""

CHOICE = """
import {WHERE} from '/atlas.js';
import {outside, step} from '/cab.js';
import * as land from '/cabland.js';
import {Metro, build as metro, show} from '/metro.js';
import {pylon, train as hanging} from '/monorail.js';
import {TYPES, hung, run, running} from '/trains.js';
import {train as ordinary} from '/voxel.js';
let heard = 0;
document.addEventListener('trains', () => heard++);
const canvas = document.createElement('canvas'), list = repos(3, 'trains');
const reads = img => new Uint32Array(img.getContext('2d').getImageData(0, 0, img.width, img.height).data.buffer);
const shown = async () => { await painted(canvas, list, running()); return build(canvas, list, () => {}); };
try {
  if (running() !== 'default' || hung() || TYPES.map(([k]) => k).join() !== 'default,futuristic') say('it starts with other trains');
  const first = await shown(), was = reads(first.site.picture);
  run('default');
  if (heard) say('the same type is news');
  run('futuristic');
  if (heard !== 1 || localStorage.getItem('train-type') !== 'futuristic' || !hung()) say("a choice isn't kept");
  // The map keeps its land and its railway, but the picture of it has no track any more.
  let done = false;
  const again = () => { done ||= !!build(canvas, list, again).site.hung; };
  again();
  for (let n = 0; !done && n < 600; n++) await fetch('/wait'), await new Promise(go => setTimeout(go, 60));
  const second = build(canvas, list, () => {}), now = reads(second.site.picture);
  if (!second.site.hung) say('other trains never come');
  if (JSON.stringify(second.site.rail.line) !== JSON.stringify(first.site.rail.line)) say('the line is another one');
  if (now.length !== was.length || !now.some((v, k) => v !== was[k])) say('the track is still there');
  // Each type has coaches of its own. On a slope they're as high as the next one where they meet.
  for (const [s, art, name] of [[first, ordinary, 'default'], [second, hanging, 'futuristic']]) {
    const kinds = new Set(Object.values(art)), {climb, front, gap, many} = s.trains, {track} = s.site.land;
    let steep = 0;
    for (let k = 0; k < 60; k++) {
      s.clock = k * 7.3, s.tick(0);
      const all = s.moving.filter(t => t.train !== undefined);
      if (!all.length || all.some(t => !kinds.has(t.art))) { say(`${name}: a train of the other type`); break; }
      for (let t = 0; t < many; t++) for (let c = 0; c < 3; c++) {
        const [a, b] = [0, 1].map(q => front(t) - (c + q) * gap), mid = d => (track(d + gap / 2) + track(d - gap / 2)) / 2, half = gap * 8;
        steep = Math.max(steep, Math.abs(climb(a)));
        if (Math.abs(mid(a) - climb(a) * half - mid(b) - climb(b) * half) > .01) say(`${name}: a train comes apart on a slope`);
      }
    }
    if (!(steep > .02)) say(`${name}: no train ever climbs`);
  }
  const tall = [0, 40].map(lift => hanging.middle(0, -99, 99, lift / 25).img.height);
  if (!(tall[1] > tall[0])) say("a coach on a slope isn't tilted");
  if (!(pylon(0, 30).img.height > pylon(0, 0).img.height)) say('a pylon over a valley is no taller');
  for (const end of [-1, 0, 1]) { const m = new land.Mesh(); land.tube(m, end); if (!m.n || !m.v.subarray(0, m.n * land.FLOATS).every(Number.isFinite)) say(`the coach ${end} has a corner nowhere`); }
  if (outside() || (step(true), !outside()) || localStorage.getItem('train-view') !== 'outside' || (step(false), outside())) say("the view from outside isn't kept");
  // Every sprite of a city's metro is there.
  for (const [type] of TYPES) {
    run(type);
    const names = new Set(), s = {put: name => (names.add(name), {}), lay: name => names.add(name), lights: [], left: 0, top: 0}, m = new Metro(4);
    metro(s, 4);
    for (let t = 0; t < 400; t++) m.step(.25), show(m, t, name => names.add(name));
    const lost = [...names].filter(n => !WHERE[n]);
    if (lost.length) say(`${type}: no picture of ${lost}`);
    if ([...names].some(n => /tube|beam|pylon/.test(n)) !== (type === 'futuristic') || names.size < 5) say(`${type}: the metro is of the other type, ${[...names]}`);
  }
} catch (e) { say(e.stack); }
"""

# The beam is laid in parts of about a tile. It goes on right up to a tunnel, wherever along a part the mouth is.
BEAM = """
import {overhead, running} from '/map.js';
const step = .2, track = () => 0, land = {track, high: () => 0, sunk: 0, field: () => -1, at: () => [0, 0]};
try {
  for (let N = 150; N < 156; N++) for (let from = 40; from < 46; from++) {
    const long = N * step, turn = k => k / N * 2 * Math.PI, line = Array.from({length: N}, (_, k) => [Math.cos(turn(k)) * long / 2 / Math.PI, Math.sin(turn(k)) * long / 2 / Math.PI]);
    const name = `${N} steps, a tunnel from ${from}`, rail = {line, long, step, stops: [{at: 0}], bores: [{from, to: from + 30}]}, still = [], part = long / Math.round(long);
    [...overhead(rail, land, still, running(rail, track, [], [{from: from * step, deep: 30 * step, ends: [0, 0]}]))];
    if (!still.every(f => [f.x, f.y, f.z, f.order].every(Number.isFinite))) say(`${name}: a part of the beam is nowhere`);
    // Those that show at all, of which the last ones may be cut short.
    const ends = Array.from({length: Math.round(long)}, (_, k) => [k * part, (k + 1) * part]).filter(([a, b]) => Math.min(b, from * step) - a > 1e-6 || b - Math.max(a, (from + 30) * step) > 1e-6);
    const parts = still.filter(f => !f.bare).length;
    if (parts !== ends.length) say(`${name}: ${parts} parts of the beam and not ${ends.length}`);
  }
} catch (e) { say(e.stack); }
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class TrainsTest(unittest.TestCase):
    def test_a_type_is_kept_and_shown(self):
        result(self, START + CHOICE + END)

    def test_the_beam_goes_on_up_to_a_tunnel(self):
        result(self, START + BEAM + END)

    def test_the_view_from_a_futuristic_train(self):
        result(self, START + FUTURISTIC + CAB + END)


if __name__ == "__main__":
    unittest.main()

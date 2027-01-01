"""The overgrown city, by the page's own code in a headless browser: the shapes of its buildings as those who ride past see them. Skipped where there's no browser."""
import unittest

from test_rooms import CHROME, result

# Two faces in the same plane, one over the other and made of something else, flicker as you move: which one is seen changes from dot to dot.
# Limbs and poles of the same wood that meet are fine.
FLICKER = """
import {change} from '/sheet.js';
import {here, kit} from '/biomes/wasteland/kit.js';
const bad = new Set(), say = m => bad.add(m);
await change('overgrowth');
const {SHAPES} = await import('/biomes/overgrowth/shapes.js');
const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
// How much of two flat shapes lies over each other: one cut by all sides of the other.
const area = all => Math.abs(all.reduce((s, [x, y], k) => { const [u, v] = all[(k + 1) % all.length]; return s + x * v - u * y; }, 0)) / 2, way = all => all.reduce((s, [x, y], k) => { const [u, v] = all[(k + 1) % all.length]; return s + x * v - u * y; }, 0) < 0 ? [...all].reverse() : all;
const both = (p, q) => {
  let left = way(p);
  const by = way(q);
  by.forEach(([a, b], k) => {
    const [c, d] = by[(k + 1) % by.length], off = ([x, y]) => (c - a) * (y - b) - (d - b) * (x - a), next = [];
    left.forEach((u, m) => { const v = left[(m + 1) % left.length], [e, f] = [off(u), off(v)]; if (e >= 0) next.push(u); if (e < 0 !== f < 0) { const t = e / (e - f); next.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } });
    left = next;
  });
  return left.length > 2 ? area(left) : 0;
};
const MANY = {ruin: 9, tower: 6, home: 12, zone: 3, mall: 3, campus: 3, hospital: 3, hotel: 3, deck: 3, heap: 3, car: 4, box: 2, straw: 2, copse: 3};
for (const [what, shape] of Object.entries(SHAPES)) for (let n = 0; n < (MANY[what] ?? 1); n++) {
  const faces = [], mesh = {quad(kind, four, {asleep, data, up}) { faces.push({four: four.map(p => p.map(v => v * 16)), ink: `${asleep} ${data[2]}`, up}); }};
  shape(kit(mesh), w => here(0, 0, 0, w ?? 0), n, 'on', `seed ${what}`, () => {});
  const by = new Map(), had = new Set();
  for (const f of faces) {
    let m = cross(sub(f.four[1], f.four[0]), sub(f.four[3], f.four[0]));
    if (dot(m, m) < 1e-6) m = cross(sub(f.four[2], f.four[1]), sub(f.four[3], f.four[1]));
    const l = Math.hypot(...m);
    if (l < 1e-6) continue;
    f.n = m.map(v => v / l);
    const k = f.n.findIndex(v => Math.abs(v) > .3);
    if (f.n[k] < 0) f.n = f.n.map(v => -v);
    f.d = dot(f.n, f.four[0]);
    const flat = f.n.map(Math.abs), off = flat.indexOf(Math.max(...flat));
    f.flat = f.four.map(p => p.filter((_, k) => k !== off)), f.steep = flat[off];
    const id = f.n.map(v => Math.round(v * 20)).join();
    (by.get(id) ?? by.set(id, []).get(id)).push(f);
  }
  for (const all of by.values()) for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    const [p, q] = [all[i], all[j]];
    if (p.ink === q.ink && / 7$/.test(p.ink) || p.up !== q.up || Math.abs(p.d - q.d) > .24 || dot(p.n, q.n) < .9999) continue;
    const much = both(p.flat, q.flat) / p.steep;
    if (much > 2.5) had.add(`${p.n.map(v => v.toFixed(1))} at ${p.d.toFixed(1)}: ${much.toFixed(0)} of ${p.ink} and ${q.ink}`);
  }
  if (had.size) say(`${what}${n} has ${had.size}, such as ${[...had].slice(0, 6).join('; ')}`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 60).join('|')}|END`;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class OvergrowthTest(unittest.TestCase):
    def test_nothing_flickers(self):
        result(self, FLICKER)


if __name__ == "__main__":
    unittest.main()

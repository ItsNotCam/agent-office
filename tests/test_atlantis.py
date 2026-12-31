"""What lies over the picture in Atlantis: the light on the sea floor, the glowing tide and the jellyfish."""
import unittest

from test_rooms import CHROME, result

START = """
import {biome} from '/biomes.js';
import {SIDE, jellies} from '/biomes/atlantis/jelly.js';
import {glowing, tide, turn} from '/biomes/atlantis/tide.js';
import {rippling, web} from '/biomes/atlantis/water.js';
const bad = new Set(), say = what => bad.add(what), of = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}), dots = (c, x, y, w, h) => c.getImageData(x, y, w, h).data;
// A made-up scene of 1200 by 800, plain grey, with one red tower of 60 by 200 dots in the middle.
const tower = of(60, 200), k = tower.getContext('2d');
k.fillStyle = '#c03020', k.fillRect(0, 0, 60, 200);
const over = more => ({part: [0, 0, 1200, 800], bounds: [0, 0, 1200, 800], left: 600, top: 400, zoom: 1, times: 1, site: true, moving: [], things: [{img: tower, ax: 30, ay: 200, x: 0, y: 0, order: 0}], ...more});
const plain = () => { const c = of(1200, 800).getContext('2d', {willReadFrequently: true}); c.fillStyle = '#406060', c.fillRect(0, 0, 1200, 800); return c; };
// The most that a part of a picture differs from another, over red, green and blue.
const change = (a, b, ...part) => { const p = dots(a, ...part), q = dots(b, ...part); let most = 0; for (let n = 0; n < p.length; n++) most = Math.max(most, Math.abs(p[n] - q[n])); return most; };
try {
"""
END = "\n} catch (e) { say(e.stack); }\ndocument.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;\n"

TIDE = """
  turn(true, 1);
  if (tide.much !== 1) say(`the tide isn't there from the start: ${tide.much}`);
  const scene = over(), [low, high] = glowing(36, () => 0)(7), all = plain(), before = plain();
  const stand = c => c.drawImage(tower, 570, 200);
  low.draw(all, scene, null), stand(all), high.draw(all, scene), stand(before);
  // It goes round the tower: over its feet, and never over the rest of it.
  let washed = 0;
  for (let t = 7; t < 30; t += 2) {  // some of the time a wave is there
    const [a, b] = glowing(36, () => 0)(t), c = plain();
    a.draw(c, scene, null), stand(c), b.draw(c, scene);
    if (change(c, before, 574, 210, 52, 135) > 0) say('the tide covers more than the feet of a tower');
    washed = Math.max(washed, change(c, before, 574, 372, 52, 26));
    // It isn't there where the land ends, and it's in dots of 3, which all have one colour.
    if (change(c, before, 0, 0, 1200, 2) > 6 || change(c, before, 0, 0, 2, 800) > 6) say('the tide stops at a straight line where the land ends');
    const part = dots(c, 300, 300, 201, 90), at = (x, y) => part.slice((y * 201 + x) * 4, (y * 201 + x) * 4 + 3).join();
    let rough = 0, edges = 0;
    for (let y = 0; y < 90; y++) for (let x = 1; x < 201; x++) if (at(x, y) !== at(x - 1, y)) edges++, (300 + x) % 3 && rough++;
    if (edges && rough) say(`the tide isn't in large dots: ${rough} of ${edges} edges are inside one`);
    // Mixed in, not added: nothing gets much brighter than the light of the tide itself, nor darker than its deepest blue.
    if (part.some((v, n) => n % 4 === 0 && v > 240)) say('the tide is blinding');
  }
  if (washed < 25) say("the tide doesn't reach the tower");
  for (let t = 1; t < 9; t += .5) turn(false, t);
  if (tide.much !== 0) say(`the tide doesn't go: ${tide.much}`);
  const [a, b] = glowing(36, () => 20)(3), c = plain();
  a.draw(c, scene, null), b.draw(c, scene);
  if (change(c, plain(), 0, 0, 1200, 800)) say("the tide shows when it isn't there");
"""

LIGHT = """
  // The light on the floor fits against itself, moves, and fades towards where the land ends. In a city it's clearly fainter than on the map.
  const show = (scene, much) => { const c = plain(); rippling(2, much).draw(c, scene, null); return c; }, base = plain(), city = {site: undefined, fade: {x: 600, y: 400, r: 700, at: f => 1 - f}};
  if (web(3) !== web(27) || web(3) === web(4)) say("the light doesn't come round to where it began");
  const map = show(over(), .6);
  if (change(map, base, 400, 250, 400, 300) < 8) say("there's no light on the floor");
  if (change(map, base, 0, 0, 1200, 3) > 2 || change(map, base, 0, 797, 1200, 3) > 2) say('the light stops at a straight line where the land ends');
  if (change(show(over(city), .5), base, 0, 0, 12, 12) > 2) say('the light goes on beyond a city');
  // Every jellyfish fits in its picture and moves on without a jump, up and then up again.
  const was = new Map();
  let n = 0;
  for (let t = 0; t < 9; t += 1 / 30) jellies(t, ({img, W, H}, x, y) => {
    const id = n++ % 10, had = was.get(id);
    if (had && Math.hypot(x - had[0], y - had[1]) > 4) say('a jellyfish jumps');
    if (had && y > had[1] + .01) say('a jellyfish sinks');
    was.set(id, [x, y]);
    if (had?.[2] === img) return;
    was.get(id)[2] = img;
    const c = img.getContext('2d'), edge = [[0, 0, W, 1], [0, 0, 1, H], [W - 1, 0, 1, H]].some(p => dots(c, ...p).some((v, k) => k % 4 === 3 && v > 90)), much = dots(c, 0, 0, W, H).filter((v, k) => k % 4 === 3 && v > 120).length;
    if (edge) say('a jellyfish is cut off');
    if (much < W * H * .04) say(`a jellyfish can hardly be seen: ${much} of ${W * H}`);
  });
  // Down here there's no weather like outside.
  const {kinds} = biome('atlantis').air;
  if (kinds.real) say('Atlantis has the weather from outside');
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class AtlantisTest(unittest.TestCase):
    def test_the_tide_goes_round_the_towers(self):
        result(self, START + TIDE + END)

    def test_light_and_jellyfish(self):
        result(self, START + LIGHT + END)


if __name__ == "__main__":
    unittest.main()

"""How often the page draws, by its own code in a headless browser. Skipped where there's none."""
import unittest

from test_rooms import CHROME, result

CHECK = """
import {CHOICES, FIRST, LINES, debug, dotted, draws, due, limit, lines, set, shows} from '/limits.js';
import {during, time, timed} from '/timing.js';
document.body.innerHTML = '<dl id="timing"></dl>';
const bad = [], say = m => bad.push(m);
let focus = true, at = 1000;
document.hasFocus = () => focus;
// Pictures a second on a screen of so many Hz, and the longest and shortest time between two of them.
const ride = (what, hz, late = 0) => {
  let last = at, count = 0;
  const gaps = [], from = at + 1000;
  for (let k = 0; k < hz * 5; k++) {
    at += 1000 / hz + (late && k % 40 === 39 ? late : 0);  // a slow picture now and then
    if (!due(what, at + (k % 3 - 1) * .2, last)) continue;
    if (last > from) gaps.push(at - last), count++;
    last = at;
  }
  return {fps: gaps.length / gaps.reduce((a, b) => a + b, 0) * 1000, uneven: Math.max(...gaps) - Math.min(...gaps)};
};
try {
  if (FIRST !== 30 || limit('world') !== 30 || limit('train') !== 30) say('they do not start at 30');
  for (const [hz, thirty, sixty] of [[30, 30, 30], [60, 30, 60], [75, 37.5, 75], [120, 30, 60], [144, 28.8, 72], [165, 27.5, 55], [240, 30, 60]]) for (const what of ['world', 'train']) for (const [fps, want] of [[30, thirty], [60, sixty], [0, hz]]) {
    set(what, fps);
    const got = ride(what, hz), other = hz === 165 && fps === 30 ? 33 : want;  // that's between two
    if (Math.abs(got.fps - want) > .6 && Math.abs(got.fps - other) > .6) say(`${what} at ${fps || 'uncapped'} on ${hz} Hz: ${got.fps.toFixed(1)} instead of ${want}`);
    if (got.uneven > 1) say(`${what} at ${fps || 'uncapped'} on ${hz} Hz is uneven by ${got.uneven.toFixed(1)} ms`);
  }
  set('train', 30), ride('train', 60, 90);
  const after = ride('train', 60);
  if (Math.abs(after.fps - 30) > .6) say(`slow pictures leave it at ${after.fps.toFixed(1)}`);
  set('world', 0), set('train', 0), focus = false;
  const [world, train] = [ride('world', 60).fps, ride('train', 60).fps];
  if (Math.abs(train - 15) > .6 || world > 7) say(`without the focus it's ${world.toFixed(1)} and ${train.toFixed(1)}`);
  if (localStorage.getItem('fps-train') !== '0' || limit('train') !== 0) say("a choice isn't kept");
  // How large a dot of the train's view is, for each choice.
  const large = high => LINES.map(([n]) => (draws(n), dotted(high))).join();
  if (lines() !== 380) say(`the view starts at ${lines()}`);
  if (large(1026) !== '4,3,2,1' || large(300) !== '1,1,1,1' || large(2160) !== '7,4,4,1') say(`dots of ${large(300)}, ${large(1026)} and ${large(2160)}`);
  if (lines() !== 0 || localStorage.getItem('train-lines') !== '0') say("a resolution isn't kept");
  if (debug() !== '' || (shows('depth'), debug()) !== 'depth' || localStorage.getItem('train-debug') !== 'depth') say('the debug view');
  // The times of a picture: nothing is counted unless they're asked for, and what's drawn is drawn either way.
  const board = document.getElementById('timing'), busy = ms => { const from = performance.now(); while (performance.now() - from < ms); return 7; };
  if (timed() || during('world', () => busy(1)) !== 7 || board.textContent) say('times that nobody asked for');
  time(true);
  for (let k = 0; k < 160; k++) if (during('world', () => busy(5)) !== 7) say('a picture is lost'); else busy(3);
  const [cpu, gpu, total, fps] = [...board.querySelectorAll('dd')].map(o => o.textContent);
  if (!(parseFloat(cpu) >= 5 && parseFloat(cpu) < 7) || gpu !== 'n/a' || total !== cpu || !(+fps > 80 && +fps <= 126)) say(`the times read ${cpu}, ${gpu}, ${total}, ${fps}`);
  time(false);
  if (!board.hidden || localStorage.getItem('timing') !== '0') say('the times stay');
  if (CHOICES.map(([, said]) => said).join() !== '30,60,Uncapped') say('other choices');
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.length} wrong|${bad.join('|')}|END`;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class LimitsTest(unittest.TestCase):
    def test_an_even_pace_on_any_screen(self):
        result(self, CHECK)


if __name__ == "__main__":
    unittest.main()

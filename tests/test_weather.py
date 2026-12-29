"""The weather over the map and the cities: how it changes by chance, and snow that lies and melts, in a headless browser. Skipped where there's none."""
import unittest

import test_labels

CHANCE = """
const {pick, play, drift, now} = await import('/weather.js');
const say = m => bad.add(m), KINDS = ['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow'], seen = new Set();
let time = 0;
performance.now = () => time;
pick('random');
for (let n = 0, since = 0, last = now.kind; n < 400; time += 1000) {
  drift(1);
  if (now.kind === last) { if (time - since > 361_000) { say(`${last} held for over 6 minutes`); break; } continue; }
  if (time - since < 239_000) say(`${last} held for only ${(time - since) / 1000} s`);
  if (!KINDS.includes(now.kind)) say(`${now.kind} is no kind of weather`);
  seen.add(last = now.kind), since = time, n++;
}
if (seen.size < KINDS.length) say(`in 400 turns there was only ${[...seen]}`);

// Turned off, it stays off, and comes back as it was. What you pick stays.
const was = now.kind;
play(false);
for (let n = 0; n < 900; n++) time += 1000, drift(1);
if (now.kind !== 'off' || now.rain || now.snow || now.fog || now.cloud) say(`turned off there's still ${JSON.stringify(now)}`);
play(true);
if (now.kind !== was) say(`it was ${was} and came back as ${now.kind}`);
pick('snow');
for (let n = 0; n < 900; n++) time += 1000, drift(1);
if (now.kind !== 'snow' || now.snow !== .8) say(`picked snow and got ${JSON.stringify(now)}`);
"""

SNOW = """
const say = m => bad.add(m);
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office'), localStorage.setItem('by-repo', 'true'), localStorage.setItem('weather', 'snow');
const f = Object.assign(document.createElement('iframe'), {width: 1300, height: 820, src: '/'});
document.body.append(f);
await new Promise(r => f.addEventListener('load', r));
const $ = id => f.contentDocument.getElementById(id), until = async (what, test) => { for (let n = 0; n < 400; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}`); };
f.contentWindow.eval("import('/snow.js').then(m => { window.snow = m; })");
await until('the snow', () => f.contentWindow.snow);
// How white the picture is, from 0 to 1.
const small = Object.assign(document.createElement('canvas'), {width: 200, height: 120}).getContext('2d', {willReadFrequently: true});
const white = () => { small.drawImage($('picture'), 0, 0, 200, 120); const d = small.getImageData(0, 0, 200, 120).data; let n = 0; for (let k = 0; k < d.length; k += 4) n += Math.min(d[k], d[k + 1], d[k + 2]) > 140; return n / 24000; };
const more = secs => { for (let n = 0; n < secs; n += 10) f.contentWindow.snow.step({moving: []}, 10); };

await until('the map', () => $('tags').querySelector('.plate') && !$('sky').hidden);
await wait(1500);
const bare = white();
more(150);
await until('a white map', () => white() > bare + .2);
$('tags').querySelector('.plate .tag').click();
await until('a white city', () => !$('to-map').hidden && white() > .05);
$('weather-on').click();
more(10);
await until('a city without snow', () => white() < .05);
$('to-map').click();
await until('a map without snow', () => !$('by-repo').hidden && Math.abs(white() - bare) < .03);
"""


@unittest.skipUnless(test_labels.CHROME, "needs Chrome or Chromium")
class WeatherTest(unittest.TestCase):
    check = test_labels.LabelsTest.check

    def test_random_weather_holds_for_some_minutes_and_is_never_the_same_twice(self):
        self.check(CHANCE)

    def test_snow_lies_on_the_map_and_in_a_city_and_melts_again(self):
        self.check(SNOW, 6)


if __name__ == "__main__":
    unittest.main()

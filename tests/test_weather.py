"""The sky over the map: weather that changes by chance, snow that lies and melts, and the real sun, in a headless browser. Skipped where there's none."""
import unittest
from unittest import mock

import test_labels

forecast = test_labels.demo.office.forecast

CHANCE = """
const {pick, play, drift: move, now} = await import('/weather.js');
const drift = dt => move(dt, {bounds: [0, 0, 900, 600], part: [0, 0, 900, 600]});
const say = m => bad.add(m), KINDS = ['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow', 'meteors', 'meteorstorm'], seen = new Set();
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
pick('hail');
if (!KINDS.includes(now.kind)) say(`an unknown kind makes the weather ${now.kind}`);
drift(1);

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

REAL = """
const {pick, play, kindOf, now} = await import('/weather.js');
const say = m => bad.add(m), until = async (what, test) => { for (let n = 0; n < 200; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}, and was ${now.kind}`); };
for (const [kind, codes] of Object.entries({clear: [0, 1], cloudy: [2, 3], fog: [45, 48], rain: [51, 57, 61, 67, 80, 81], snow: [71, 77, 85, 86], storm: [82, 95, 99]}))
  for (const code of codes) if (kindOf(code) !== kind) say(`code ${code} is ${kindOf(code)}, and should be ${kind}`);
Intl.DateTimeFormat.prototype.resolvedOptions = () => ({timeZone: 'America/New_York'});
pick('real');
await until('the rain there is', () => now.kind === 'rain');
play(false), play(true);
if (now.kind !== 'rain') say(`turned off and on it was ${now.kind}`);
pick('snow');
await wait(200);
if (now.kind !== 'snow') say(`picking snow left ${now.kind}`);
"""

SNOW = """
const say = m => bad.add(m);
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office'), localStorage.setItem('by-repo', 'true'), localStorage.setItem('weather', 'snow'), localStorage.setItem('daylight', 'day');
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

SUN = """
const {sunOn} = await import('/sun.js');
const say = m => bad.add(m), when = t => Date.parse(t + 'Z');
for (const [name, lat, lon, day, rise, set] of [
  ['New York', 40.7, -74, [2024, 5, 20], '2024-06-20T09:25', '2024-06-21T00:31'], ['London', 51.5, -.1, [2024, 11, 21], '2024-12-21T08:04', '2024-12-21T15:53'],
  ['Sydney', -33.9, 151.2, [2024, 11, 21], '2024-12-20T18:41', '2024-12-21T09:05'], ['Tokyo', 35.7, 139.7, [2025, 2, 20], '2025-03-19T20:45', '2025-03-20T08:53'],
]) {
  const sun = sunOn({lat, lon}, ...day);
  for (const [what, got, real] of [['rises', sun.rise, when(rise)], ['sets', sun.set, when(set)]]) if (!(Math.abs(got - real) < 180_000)) say(`in ${name} the sun ${what} at ${new Date(got)}, and it should be ${new Date(real)}`);
}
for (const [month, stays] of [[11, 0], [5, 1]]) if (sunOn({lat: 69.6, lon: 19}, 2024, month, 21).stays !== stays) say(`in month ${month} the sun should ${stays ? 'stay up' : 'not come up'} in the far north`);
"""
OUTSIDE = """
const say = m => bad.add(m);
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office'), localStorage.setItem('by-repo', 'true');
const f = Object.assign(document.createElement('iframe'), {width: 1300, height: 820, src: '/'});
document.body.append(f);
await new Promise(r => f.addEventListener('load', r));
f.contentDocument.addEventListener('securitypolicyviolation', e => say(`it wanted ${e.blockedURI}`));
const $ = id => f.contentDocument.getElementById(id), until = async (what, test) => { for (let n = 0; n < 400; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}`); };
await until('the map', () => $('tags').querySelector('.plate') && !$('sky').hidden);
for (const id of ['daylight', 'weather']) for (const {value} of $(id).options) {
  $(id).value = value, $(id).dispatchEvent(new f.contentWindow.Event('change'));
  await wait(150);
}
if ($('hour').hidden || !/[0-9]:[0-9][0-9]/.test($('clock').textContent) || !/sun/i.test($('clock').title)) say(`the clock says ${$('clock').textContent}, ${$('clock').title}`);
for (const {name} of f.contentWindow.performance.getEntriesByType('resource')) if (new URL(name).origin !== location.origin) say(`it asked for ${name}`);
$('tags').querySelector('.plate .tag').click();
await until('a city', () => !$('to-map').hidden);
if (!$('hour').hidden || $('weather').hidden) say('a city has the wrong buttons');
$('by-repo').click();
await until('the office as one city', () => $('to-map').hidden && $('sky').hidden && $('weather').hidden && $('weather-on').hidden && $('hour').hidden);
"""


# Another biome's weather and light, tried on the sea, which this page alone gives them.
AIR = """
const {biome, pick: land} = await import('/biomes.js'), {pick, play, drift: move, now} = await import('/weather.js'), snow = await import('/snow.js'), daylight = await import('/daylight.js');
const say = m => bad.add(m), go = () => { for (let n = 0; n < 10; n++) move(1, {bounds: [0, 0, 900, 600], part: [0, 0, 900, 600]}); };
localStorage.clear(), sessionStorage.clear();
biome('archipelago').air = {...biome('meadow').air, tint: [.5, .7, 1], sorts: {rain: {as: 'clear'}, snow: {as: 'clear'}}, clouds: false};
daylight.pick('day'), daylight.step(9);
pick('rain'), go();
if (now.kind !== 'rain' || daylight.now.veil || daylight.inCity()) say(`the meadow has ${now.kind} in a light of ${daylight.now.veil}`);
land('archipelago');
if (now.kind !== 'rain' || now.gloomy || now.rain || now.cloud) say(`where rain makes no sense there's ${JSON.stringify(now)}`);
if (daylight.now.light.slice(0, 3).map(v => v.toFixed(2)).join() !== '0.50,0.70,1.00' || !daylight.now.veil) say(`by day the light is ${daylight.now.light}`);
play(false), play(true);
if (now.kind !== 'rain' || now.rain) say(`turned off and on it was ${JSON.stringify(now)}`);
land('meadow');
if (now.kind !== 'rain' || now.rain !== .7 || now.cloud !== .85 || daylight.now.veil || daylight.inCity()) say(`back in the meadow there's ${JSON.stringify(now)} in a light of ${daylight.now.veil}`);
pick('snow'), go(), snow.fall(75);
const lying = snow.depth();
land('archipelago'), snow.fall(1);
if (!lying || snow.depth()) say(`where it never snows, ${snow.depth()} is left of ${lying}`);
// A biome that names its kinds of weather has no others: not in the menu, not by chance, and not when they were picked elsewhere.
land('meadow'), pick('snow');
const {kinds, icon, sort} = await import('/weather.js');
if (kinds().length !== 10 || !sort('snow').snow) say(`the meadow has ${kinds()}`);
biome('archipelago').air = {...biome('meadow').air, kinds: {real: 'Real time', clear: 'Clear skies', storm: 'Sandstorm', fog: ['Haze', Array(9).fill('y'.repeat(9))]}};
land('archipelago');
if (kinds().join() !== 'random,Random,real,Real time,clear,Clear skies,fog,Haze,storm,Sandstorm') say(`the menu has ${kinds()}`);
if (now.kind !== 'clear' || sort('snow').snow || !sort('storm').rain || sort('off').cloud) say(`snow that it doesn't have is ${now.kind}`);
if (icon('fog') === icon('storm') || !icon('fog').includes('#f2b63c')) say('its haze has the wrong picture');
land('meadow'), pick('random');
for (let n = 0; n < 60; n++) { land('meadow'), pick('random'), land('archipelago'); if (!['clear', 'storm', 'fog'].includes(now.kind)) say(`by chance it has ${now.kind}`); pick('random'); if (!['clear', 'storm', 'fog'].includes(now.kind)) say(`and ${now.kind}`); }
biome('archipelago').air = {...biome('meadow').air, kinds: {clear: 'Clear skies', meteors: 'Meteor shower'}}, land('archipelago');
if (kinds().join() !== 'random,Random,clear,Clear skies,meteors,Meteor shower') say(`without the real weather the menu has ${kinds()}`);
// A kind that only this biome has, with a number of its own, which comes and goes as the rest does. It's clear skies in another biome, and back when this one is.
biome('archipelago').air = {...biome('meadow').air, kinds: {clear: 'Clear skies', ash: 'Falling ash'}, sorts: {ash: {cloud: .5, gloomy: true, glow: -1}}}, land('archipelago'), pick('clear'), go(), pick('ash');
if (kinds().at(-1).join() !== 'ash,Falling ash' || !icon('ash') || now.kind !== 'ash' || !now.gloomy || now.glow) say(`its own weather begins as ${JSON.stringify(now)}`);
move(1, {bounds: [0, 0, 900, 600], part: [0, 0, 900, 600]});
if (now.glow !== -.5) say(`halfway it glows ${now.glow}`);
go();
if (now.glow !== -1 || now.cloud !== .5 || sort('ash').rain) say(`its own weather is ${JSON.stringify(now)}`);
land('meadow');
if (now.kind !== 'clear' || now.glow || now.gloomy) say(`in the meadow it's ${JSON.stringify(now)}`);
land('archipelago');
if (now.kind !== 'ash' || now.glow !== -1) say(`back again it's ${JSON.stringify(now)}`);
play(false), go();
if (now.glow || now.cloud) say(`turned off it's ${JSON.stringify(now)}`);
play(true);
biome('archipelago').air = {...biome('meadow').air, tint: [.5, .7, 1], sorts: {rain: {as: 'clear'}, snow: {as: 'clear'}}, clouds: false}, land('archipelago'), pick('snow');
// A city's floor gets the tint, and stays as see-through as it was.
const blank = () => Object.assign(document.createElement('canvas'), {width: 8, height: 8}), ground = Object.assign(blank(), {reach: [0, 0, 8, 8]}), g = ground.getContext('2d');
g.fillStyle = 'rgba(200,200,200,.5)', g.fillRect(0, 0, 4, 8);
const k = blank().getContext('2d');
daylight.inCity().ground(k, {ground, times: 1, frost: null}, 0, 0);
const [r, , b, a] = k.getImageData(0, 0, 1, 1).data, beside = k.getImageData(7, 7, 1, 1).data[3];
if (Math.abs(a - 128) > 2 || beside || !(r < b - 40)) say(`a city's floor comes out as ${[r, b, a]}, and ${beside} beside it`);
"""

DRAWN = """
const say = m => bad.add(m);
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office'), localStorage.setItem('by-repo', 'true'), localStorage.setItem('weather', 'rain'), localStorage.setItem('daylight', 'day');
const f = Object.assign(document.createElement('iframe'), {width: 1300, height: 820, src: '/'});
document.body.append(f);
await new Promise(r => f.addEventListener('load', r));
const $ = id => f.contentDocument.getElementById(id), until = async (what, test) => { for (let n = 0; n < 400; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}`); };
await until('the map', () => $('tags').querySelector('.plate') && !$('sky').hidden);
f.contentWindow.eval("import('/biomes.js').then(b => { const drawn = window.drawn = []; b.biome('archipelago').air = {...b.biome('archipelago').air, sorts: {rain: {as: 'clear'}}, draw: (c, part, unit, clock, now) => drawn.push(`${now.kind} ${now.rain} ${clock}`), look: clock => Math.floor(clock * 10)}; window.land = b.pick; });");
await until('the biomes', () => f.contentWindow.land);
const {drawn, land} = f.contentWindow, moving = () => new Set(drawn).size > 2 && drawn.at(-1).startsWith('rain 0 ');
land('archipelago');
await until('the sky over the map drawn by the biome', moving);
$('tags').querySelector('.plate .tag').click();
await until('a city', () => !$('to-map').hidden);
drawn.length = 0;
await until('the sky over a city drawn by the biome', moving);
"""

DRY = """
const {biome, pick: land} = await import('/biomes.js'), {pick, drift: move, glow, kinds, now} = await import('/weather.js');
const say = m => bad.add(m), scene = {bounds: [0, 0, 900, 600], part: [0, 0, 900, 600]};
localStorage.clear(), sessionStorage.clear();
// How often the sky lights up in a minute of this kind.
const flashes = kind => {
  let lit = 0;
  const sky = new Proxy({fillRect: () => lit++}, {get: (o, k) => o[k] ?? (() => ({})), set: () => true});
  pick(kind);
  for (let n = 0; n < 4; n++) move(.5, scene);  // what's left of a flash of the kind before
  for (let n = 0; n < 120; n++) move(.5, scene), glow(sky, [0, 0, 1, 1], 1);
  return lit;
};
land('meadow');
if (!flashes('storm') || flashes('fog')) say("the meadow's lightning has changed");
land('desert');
if (kinds().some(([k]) => k === 'real')) say('the desert offers the real weather');
for (const [kind, name] of kinds().filter(([k]) => k !== 'random')) {
  const lit = flashes(kind);
  if (now.rain || now.snow || now.cloud) say(`${name} brings ${JSON.stringify(now)} over the desert`);
  if (!!lit !== (kind === 'storm')) say(`${name} has ${lit} flashes`);
}
// On the map its sand ends where the land does, and in a city, where there's no such edge, it covers the view.
for (const [site, outside] of [[{}, false], [undefined, true]]) {
  const c = Object.assign(document.createElement('canvas'), {width: 1200, height: 900}).getContext('2d', {willReadFrequently: true});
  biome('desert').air.draw(c, [0, 0, 1200, 900], 2, 1, {fog: 1, kind: 'storm'}, {site, part: [0, 0, 1200, 900], bounds: [100, 100, 1100, 800]});
  const solid = (x, y) => c.getImageData(x, y, 1, 1).data[3] > 60;
  if ([[10, 10], [1190, 450], [600, 890]].some(([x, y]) => solid(x, y) !== outside)) say(`past the land's edge the storm is ${outside ? 'missing from a city' : 'still there'}`);
  if (!solid(600, 450)) say('there is no storm in the middle');
}
"""


@unittest.skipUnless(test_labels.CHROME, "needs Chrome or Chromium")
class WeatherTest(unittest.TestCase):
    check = test_labels.LabelsTest.check

    def test_random_weather_holds_for_some_minutes_and_is_never_the_same_twice(self):
        self.check(CHANCE)

    def test_real_time_weather_is_what_open_meteo_says(self):
        self.check(REAL)

    def test_the_desert_never_rains_and_its_storm_is_a_dry_one(self):
        self.check(DRY)

    def test_an_answer_is_kept_and_a_bad_place_is_not_asked_about(self):
        asked = []
        with mock.patch.object(forecast, "ask", lambda *spot: asked.append(spot) or 3), mock.patch.dict(forecast.kept, clear=True):
            self.assertEqual([forecast.read("40.7", "-74"), forecast.read("40.71", "-74.0")], [{"code": 3}] * 2)
            for lat, lon in (("", ""), ("nan", "0"), ("91", "0"), ("0", "181")):
                self.assertIsNone(forecast.read(lat, lon))
        self.assertEqual(asked, [(40.7, -74.0)])

    def test_snow_lies_on_the_map_and_in_a_city_and_melts_again(self):
        self.check(SNOW, 6)

    def test_a_biome_has_weather_and_light_of_its_own(self):
        self.check(AIR)

    def test_what_a_biome_has_in_the_air_is_drawn_over_the_map_and_a_city(self):
        self.check(DRAWN, 6)

    def test_the_sun_rises_and_sets_when_it_really_does(self):
        self.check(SUN)

    def test_nothing_is_asked_of_other_sites_and_one_city_has_no_sky(self):
        self.check(OUTSIDE, 6)


if __name__ == "__main__":
    unittest.main()

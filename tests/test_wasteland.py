"""The wasteland, by the page's own code in a headless browser: its places on the map and close by, the shapes they have from a wagon, its weather, and bombs that fall on nobody. Skipped where there's no browser."""
import unittest

from test_map import END, START
from test_rooms import CHROME, result

HERE = START.replace("const BIOME = 'meadow'", "const BIOME = 'wasteland'") + """
import {biome} from '/biomes.js';
import {bombs, falls} from '/biomes/wasteland/bombs.js';
import {here, kit} from '/biomes/wasteland/kit.js';
import {SHAPES, shaped, sort} from '/biomes/wasteland/shapes.js';
import * as weather from '/weather.js';
import * as snow from '/snow.js';
import {WHERE} from '/atlas.js';
localStorage.setItem('by-repo', 'true');
const wide = biome(BIOME), KINDS = Object.keys(wide.kinds), canvas = document.createElement('canvas'), away = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
"""

# Every kind of place on one map: a shelter shows its door and nothing of its inside, and is larger with more chats. Every place has a track to its halt.
MAP = HERE + """
const list = repos(12, 'waste').map((c, n) => { const k = [1, 14, 9, 22, 2, 7, 16, 3, 5, 12, 6, 8][n]; return {...c, k, states: Array.from({length: k}, (_, i) => n === 4 ? 'dormant' : STATES[i % 6])}; });
localStorage.removeItem(KEPT);
await painted(canvas, list, 'the map');
const s = build(canvas, list, () => {}), {land, all} = s.site, of = c => s.things.filter(t => t.group === `town:${c.key}` && t.name);
for (const kind of KINDS) if (!all.some(c => c.kind === kind)) say(`there is no ${kind} among twelve`);
for (const kind of ['crater', 'fair']) if (all.filter(c => c.kind === kind).length > 1) say(`${kind} is there twice`);
const sizes = [];
for (const c of all) {
  const names = of(c).map(t => t.name), homes = names.filter(n => /^ws-m-shack/.test(n));
  if (c.kind === 'shelter') {
    if (homes.length || names.some(n => /room|window|dweller/.test(n))) say(`${c.key} shows its inside`);
    const hill = names.filter(n => n.startsWith('ws-m-hill'));  // with its door in it
    if (hill.length !== 1) say(`${c.key} has ${names}`); else sizes.push([c.k, +hill[0].slice(9, 10)]);
  } else if (homes.length !== c.k) say(`${c.kind} ${c.key} has ${homes.length} houses for ${c.k} chats`);
  if (names.some(n => !WHERE[n])) say(`${c.key} stands on nothing: ${names.filter(n => !WHERE[n])}`);
  const track = land.tracks.find(t => t.key === c.key);
  if (!track) { say(`${c.key} has no track`); continue; }
  if (track.line.some(([x, y], k) => k && Math.hypot(x - track.line[k - 1][0], y - track.line[k - 1][1]) > .3)) say(`the track to ${c.key} has a gap`);
}
sizes.sort((a, b) => a[0] - b[0]).forEach(([, size], n) => { if (n && size < sizes[n - 1][1]) say(`more chats have a smaller mountain: ${JSON.stringify(sizes)}`); });
// What lies about keeps off the places, the road and one another.
for (const p of [...land.wild, ...land.pits]) {
  for (const c of all) if (away(p, c) < c.ext) say(`${p.name} stands in ${c.key}`);
  if (land.line.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 1)) say(`${p.name} stands on the road`);
}
// Whoever walks about is somewhere.
for (let k = 0; k < 40; k++) { s.step(.1); for (const t of s.moving) if (![t.x, t.y, t.z ?? 0].every(Number.isFinite)) say(`${t.name} is nowhere`); else if (t.name && !WHERE[t.name]) say(`no such sprite: ${t.name}`); }
for (const t of s.moving) if (/^ws-go-(scorpion|rat|dog|robot)/.test(t.name ?? '')) for (const c of all) if (away(t, c) < c.ext) say(`${t.name} walks through ${c.key}`);
if (!s.moving.some(t => /^ws-go-/.test(t.name ?? ''))) say('nobody walks about');
"""

# Close by, each kind has a building for every chat, whatever their number.
CITY = HERE + """
import * as city from '/city.js';
import * as plots from '/plots.js';
import {families} from '/families.js';
for (const kind of KINDS) for (const n of [1, 2, 7, 13, 30]) for (const tall of [false, true]) {
  const name = `${kind} of ${n}`, chats = Array.from({length: n}, (_, k) => ({id: `c${k}`, title: `${k}`, state: 'working', from: k % 5 === 3 ? {id: `c${k - 2}`, title: ''} : null, agents: Array.from({length: 1 + k * 5 % 7}, (_, a) => ({id: `${k}-${a}`, state: STATES[(k + a) % 6], steps: [], name: ''}))}));
  const fams = families(chats), {n: size, dc, at, tie, look} = plots.spread(fams, tall, '/src/x', undefined, kind);
  const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(c.agents)})));
  const block = new Map(blocks.map(b => [b.id, b])), spans = fams.flatMap(f => f.slice(1).map(([c]) => { const a = block.get(c.id), b = block.get(tie[c.id]); return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors.slice(0, b.floors.length)}; }));
  if (blocks.length !== n || new Set(blocks.map(b => `${b.i} ${b.j}`)).size !== n) say(`${name}: two chats have one spot`);
  const s = city.build(canvas, size, dc, blocks, spans, {group: 'town:/src/x', busy: 1, failed: 0}, undefined, kind);
  for (let k = 0; k < 5; k++) s.step(.1);
  s.draw();
  for (const b of blocks) if (!s.things.some(t => t.group === b.group)) say(`${name}: ${b.id} isn't there`);
  for (const t of [...s.things, ...s.moving]) if (t.name && !WHERE[t.name]) say(`${name}: no such sprite as ${t.name}`); else if (![t.x, t.y, t.z ?? 0, t.order ?? 0].every(Number.isFinite)) say(`${name}: ${t.name} is nowhere`);
  if (kind === 'shelter' && s.things.filter(t => /^wv-say-/.test(t.name ?? '')).length !== n) say(`${name} has ${s.things.filter(t => /^wv-say-/.test(t.name ?? '')).length} rooms`);
}
"""

# Inside a vault: whoever is awake can be counted, no two rooms share a tile, each has a door to a corridor, everybody is in their own room, and no room moves because another chat comes or goes.
VAULT = HERE + """
import * as city from '/city.js';
import * as plots from '/plots.js';
import {families} from '/families.js';
const chat = (k, from) => ({id: `c${k}`, title: `${k}`, state: 'working', from: from == null ? null : {id: `c${from}`, title: ''}, agents: Array.from({length: [1, 8, 3, 4, 1, 12, 2, 5, 1, 20][k % 10]}, (_, a) => ({id: `${k}-${a}`, state: STATES[(k + a) % 6], steps: [], name: ''}))});
const vault = (chats, tall = true) => {
  const fams = families(chats), {n, dc, at, tie, look} = plots.spread(fams, tall, '/src/v', undefined, 'shelter');
  const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(c.agents), looks: city.each(c.agents)})));
  const block = new Map(blocks.map(b => [b.id, b])), spans = fams.flatMap(f => f.slice(1).map(([c]) => { const a = block.get(c.id), b = block.get(tie[c.id]); return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors.slice(0, b.floors.length)}; }));
  const s = city.build(canvas, n, dc, blocks, spans, {group: 'town:/src/v', busy: 1, failed: 0}, undefined, 'shelter');
  s.step(.1);
  return {s, blocks, lots: Object.fromEntries(blocks.map(b => [b.id, `${b.i - dc[0]},${b.j - dc[1]}`]))};
};
const awake = c => city.each(c.agents).filter(l => l !== 'off').length;
let list = Array.from({length: 14}, (_, k) => chat(k, k === 6 ? 4 : k === 11 ? 1 : null));
const first = vault(list), {s} = first, tiles = new Map();
for (const f of families(list)) {
  const id = f[0][0].id, want = f.reduce((n, [c]) => n + awake(c), 0), folk = s.moving.filter(t => t.group === id && /^wv-folk/.test(t.name));
  if (folk.length !== want) say(`${id} shows ${folk.length} of ${want}`);
  if (new Set(folk.map(t => `${t.x} ${t.y}`)).size !== folk.length) say(`two of ${id} are in one spot`);
  const own = s.things.filter(t => t.group === id && /^wv-(floor|path)/.test(t.name ?? ''));
  for (const t of own) { const k = `${t.x},${t.y}`; if (tiles.has(k)) say(`${id} and ${tiles.get(k)} share ${k}`); tiles.set(k, id); }
  for (const t of folk) if (tiles.get(`${Math.floor(t.x)},${Math.floor(t.y)}`) !== id) say(`someone of ${id} is outside`);
  const doors = s.things.filter(t => t.group === id && /^wv-(way-|wall-.-door)/.test(t.name ?? '')).length;
  if (doors !== f.length) say(`${id} has ${doors} doors for ${f.length} rooms`);
}
const same = (was, now, what) => { for (const [id, at] of Object.entries(now.lots)) if (was.lots[id] && was.lots[id] !== at) say(`${id} moves from ${was.lots[id]} to ${at} when ${what}`); };
const more = vault([...list, chat(14), chat(15), chat(19)]);
same(first, more, 'three more come');
const less = vault([...list, chat(14), chat(15), chat(19)].filter(c => !['c2', 'c5', 'c14'].includes(c.id)));
same(more, less, 'three go');
if (s.things.some(t => t.name && !WHERE[t.name])) say('something has no sprite');
// Every kind of room, small and large: whoever is awake is in it, each on a spot of their own, and nothing stands in the wall, or in the way of its door.
const seen = new Set(), many = [1, 2, 3, 4, 5, 6, 8, 12, 24];
for (let k = 100; k < 200; k += 20) {
  const list = Array.from({length: 20}, (_, i) => ({id: `c${k + i}`, title: '', state: 'working', from: null, agents: Array.from({length: many[(k / 20 + i) % many.length]}, (_, a) => ({id: `${k + i}-${a}`, state: 'working', steps: [], name: ''}))})), {s} = vault(list);
  for (const c of list) {
    const own = s.things.filter(t => t.group === c.id && t.name), floor = own.filter(t => /^wv-floor/.test(t.name)), kind = floor[0].name.split('-')[2], xs = floor.map(t => t.x), ys = floor.map(t => t.y), n = c.agents.length;
    const [l, t, r, b] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1], folk = s.moving.filter(t => t.group === c.id && /^wv-folk/.test(t.name)), is = `the ${kind} of ${n}, ${r - l} by ${b - t},`;
    seen.add(kind);
    if (folk.length !== n || new Set(folk.map(t => `${t.x.toFixed(2)} ${t.y.toFixed(2)}`)).size !== n) say(`${is} has ${folk.length} on ${new Set(folk.map(t => `${t.x} ${t.y}`)).size} spots`);
    if (folk.some(f => f.x < l + .3 || f.y < t + .3 || f.x > r - .2 || f.y > b - .2)) say(`${is} has someone in its wall`);
    for (const f of own.filter(t => !/^wv-(floor|path|wall|way|kerb|post|say)/.test(t.name))) if (f.x < l + .3 || f.y < t + .3 || f.x > r - .3 || f.y > b - .3) say(`${is} has its ${f.name} in the wall`);
    for (const t of own) if (!WHERE[t.name]) say(`no such sprite as ${t.name}`);
  }
}
if (seen.size !== 8) say(`only ${[...seen]} are there`);
"""

# From a wagon everything on the map has a shape, but for people and dead trees, and every shape is somewhere.
SHAPED = HERE + """
const flat = /^ws-(m-(dead|stump|bones|fence)|folk|go|gang|wall|way|boom|bomb)/, seen = new Set();
for (const name of Object.keys(WHERE).filter(n => n.startsWith('ws-'))) {
  if (flat.test(name) === shaped(name)) say(`${name} ${shaped(name) ? 'has a shape for nothing' : 'has no shape'}`);
  if (shaped(name)) seen.add(sort(name)[0]);
  if (shaped(name) && !wide.train.plants[name]) say(`${name} is drawn twice from a wagon`);
}
for (const what of Object.keys(SHAPES)) if (!seen.has(what)) say(`nothing is a ${what}`);
const list = repos(6, 'ride');
localStorage.removeItem(KEPT);
await painted(canvas, list, 'the map');
const {land, all} = build(canvas, list, () => {}).site, faces = [], mesh = {i: [], quad(kind, at, {data}) { faces.push([at, data]), this.i.push(0, 0, 0, 0, 0, 0); }}, parts = [], lit = [];
wide.train.stand({detailed: {mesh, parts}, high: land.high, pool: (...a) => lit.push(a), pools: {}, shady: [], sprite: (m, name) => { if (!WHERE[name]) say(`no such sprite as ${name}`); }}, {land, all});
if (faces.length < 3000 || faces.length > 90000) say(`${faces.length} faces stand by the road`);
if (faces.some(([at, data]) => at.length !== 4 || ![...at.flat(), ...data].every(Number.isFinite))) say('a face is nowhere');
if (parts.reduce((n, p) => n + p.levels[0].many, 0) !== mesh.i.length) say('something is never drawn');
for (const c of all) if (!parts.some(p => away(p, c) < .01 && p.levels[0].many > 60)) say(`${c.kind} ${c.key} isn't there from a wagon`);
"""

# The warship goes through nothing that has a shape: every face is laid out in small squares by how high it reaches, and the whole way round is held against those.
FLIGHT = HERE + """
import {WING} from '/flight.js';
const C = .2, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), DEEP = .19;  // how far the hull reaches under its middle
for (const n of [2, 6, 11]) {
  const list = repos(n, 'fly');
  localStorage.removeItem(KEPT);
  await painted(canvas, list, `the map of ${n}`);
  const s = build(canvas, list, () => {}), {land, all} = s.site, tops = new Map(), key = (i, j) => i * 1e4 + j;
  const mesh = {i: [], quad(kind, [a, b, c, d]) {
    const N = Math.ceil(Math.max(far(a, b), far(d, c)) / C) + 1, M = Math.ceil(Math.max(far(a, d), far(b, c)) / C) + 1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const [u, v] = [i / N, j / M], [x, y, z] = [0, 1, 2].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v), q = key(Math.floor(x / C), Math.floor(y / C)); if (!(tops.get(q) >= z)) tops.set(q, z); }
  }};
  wide.train.stand({detailed: {mesh, parts: []}, high: land.high, pool() {}, pools: {}, shady: [], sprite() {}}, {land, all});
  const from = s.plane.at(0), out = Math.ceil(WING / C), hit = new Set();
  let d = 0;
  for (; d < 3000; d += .2) {
    const p = s.plane.at(d);
    if (d > 5 && far([p.x, p.y], [from.x, from.y]) < .15) break;
    for (let i = -out; i <= out; i++) for (let j = -out; j <= out; j++) if (Math.hypot(i, j) * C <= WING && tops.get(key(Math.floor(p.x / C) + i, Math.floor(p.y / C) + j)) > p.z - DEEP) {
      hit.add([...land.wild, ...all].sort((a, b) => away(a, p) - away(b, p)).map(o => o.name ?? o.kind)[0]);
    }
  }
  if (d < 40 || d >= 3000) say(`with ${n} places its way is ${d} long`);
  if (hit.size) say(`with ${n} places it flies through ${[...hit]}`);
}
"""

# What moves and is seen from close by has shapes of its own: they're all somewhere, as large as what the way is kept clear for, feet and wheels are on the road, and every step of a walk is another one.
RIGS = HERE + """
import {FLOATS, Mesh} from '/cabland.js';
import {frames, model} from '/cockpit.js';
import {WING} from '/flight.js';
import {folk, halt} from '/biomes/wasteland/halt.js';
const spread = (mesh, what) => {
  const v = mesh.v.subarray(0, mesh.n * FLOATS), low = [9, 9, 9], high = [-9, -9, -9];
  if (!mesh.n || !v.every(Number.isFinite)) say(`${what} has a corner nowhere`);
  if (mesh.n / 4 > 12000) say(`${what} has ${mesh.n / 4} faces`);
  for (let k = 0; k < v.length; k += FLOATS) for (let i = 0; i < 3; i++) low[i] = Math.min(low[i], v[k + i]), high[i] = Math.max(high[i], v[k + i]);
  return {low, high};
};
const ship = spread(model(wide.plane, false), 'the ship');
if (Math.max(-ship.low[1], ship.high[1]) > WING + .005 || ship.low[2] < -.19) say(`the ship is ${ship.low} to ${ship.high}`);
spread(model(wide.plane, true), 'the helm');
const turns = frames(wide.plane);
turns.forEach((m, n) => { const {low, high} = spread(m, 'a rotor'); if (Math.max(-low[1], high[1]) > WING) say('a rotor is larger than its cage'); if (m.v.join() === turns[(n + 1) % turns.length].v.join()) say('a rotor stands still'); });
for (const type of ['default', 'futuristic']) wide.map.trains(type).train.forEach((art, k) => {
  const {many, long, build} = art.solid, steps = Array.from({length: many}, (_, n) => { const m = new Mesh(); build(m, n); const {low, high} = spread(m, `${type} ${k}`); if (low[2] < -.02 || low[2] > .03) say(`${type} ${k} is ${low[2]} above the road`); if (high[0] > .95 || low[0] < -.95) say(`${type} ${k} is as long as ${low[0]} to ${high[0]}`); return m.v.join(); });
  if (!(long > 0) || new Set(steps).size !== many) say(`${type} ${k} has ${new Set(steps).size} of ${many} steps`);
});
for (const side of [1, -1]) { const m = new Mesh(); halt(m, p => p.map(v => v / 16), side); spread(m, 'a halt'); }
for (let n = 0; n < 40; n++) { const m = new Mesh(); folk(m, p => p.map(v => v / 48), `${n}`); const {low, high} = spread(m, 'someone'); if (low[2] < -.01 || high[2] > .56) say(`someone is ${low[2]} to ${high[2]} high`); }
"""

# Its weather: what there is, that the map gets done in all of it, that nothing lies on the ground, that what blows fades at the end of the land, and that light comes and goes softly.
WEATHER = HERE + """
const kinds = weather.kinds().map(([k]) => k), list = repos(5, 'weather');
if (kinds.includes('real') || !['clear', 'fog', 'snow', 'storm', 'meteorstorm'].every(k => kinds.includes(k))) say(`its weather is ${kinds}`);
for (const kind of kinds) {
  weather.pick(kind), localStorage.removeItem(KEPT);
  await painted(canvas, list, `the map with ${kind}`);
  build(canvas, list, () => {}).step(.1);
}
if (snow.depth()) say('ash lies like snow');
const s = build(canvas, list, () => {}), {draw, glow} = wide.air, drawn = [], fades = [];
s.part = [...s.bounds];
const pen = {save() {}, restore() {}, set fillStyle(v) {}, set globalAlpha(v) { this.a = v; }, set globalCompositeOperation(v) { fades.push(v); }, createLinearGradient: () => ({addColorStop() {}}), createRadialGradient: () => ({addColorStop() {}}), fillRect(...at) { drawn.push([...at, this.a ?? 1]); }};
const count = (kind, more) => { drawn.length = fades.length = 0; draw(pen, s.part, 1, 3, {kind, fog: 1, cloud: 1, ...more}, s); return drawn.length; };
for (const kind of ['fog', 'storm', 'snow']) { if (count(kind) < 200) say(`${kind} is ${drawn.length} dots`); if (!fades.includes('destination-out')) say(`${kind} hangs over the black beyond the land`); }
if (count('clear', {fog: 0}) || count('off')) say('something blows when it should not');
// Lightning: never bright all at once, less than once in four seconds, and none at a standstill.
let on = false, times = 0, last = 0;
for (let t = 1; t < 60; t += .02) {
  drawn.length = 0, pen.a = 0, glow(pen, s.part, 1, t, {kind: 'storm'}, s);
  const a = drawn.length ? pen.a : 0;
  if (Math.abs(a - last) > .15 || a > .85) say(`the light jumps from ${last.toFixed(2)} to ${a.toFixed(2)}`);
  if (drawn.length && !on) times++;
  on = !!drawn.length, last = a;
}
if (!times || times > 15) say(`it flashes ${times} times a minute`);
drawn.length = 0, glow(pen, s.part, 1, 0, {kind: 'storm'}, s);
if (drawn.length) say('it flashes at a standstill');
"""

BOMBS = HERE + """
const list = repos(9, 'bombs'), now = {kind: 'meteorstorm'};
localStorage.removeItem(KEPT);
await painted(canvas, list, 'the map');
const s = build(canvas, list, () => {}), {land, all, dc} = s.site, move = wide.map.moving(s, land, () => false, all), hit = t => /^ws-(boom|bomb)/.test(t.name ?? ''), seen = new Set(), where = new Set();
for (s.clock = .1; s.clock < 200; s.clock += .25) {
  for (const t of move(now).filter(hit)) {
    seen.add(t.name), where.add(`${t.x} ${t.y}`);
    if (!WHERE[t.name]) say(`no such sprite as ${t.name}`);
    if (!(t.fade >= 0 && t.fade <= 1)) say(`${t.name} fades to ${t.fade}`);
    for (const c of all) if (away(t, c) < c.ext + 1) say(`a bomb falls on ${c.key}`);
    if (land.line.some(([x, y]) => Math.hypot(x - t.x, y - t.y) < 1)) say('a bomb falls on the road');
  }
  if (move({kind: 'clear'}).some(hit)) say('bombs fall out of a clear sky');
}
if (seen.size !== 9 || where.size < 6) say(`${seen.size} pictures of bombs in ${where.size} spots`);
s.clock = 0;
if (move(now).some(hit)) say('bombs fall at a standstill');
if (falls({kind: 'off'}) || !falls(now)) say('bombs come at the wrong time');
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class WastelandTest(unittest.TestCase):
    def test_every_kind_of_place_is_on_the_map(self):
        result(self, MAP + END)

    def test_the_warship_flies_through_nothing(self):
        result(self, FLIGHT + END)

    def test_ship_wagons_and_people_have_shapes_of_their_own(self):
        result(self, RIGS + END)

    def test_every_chat_is_there_close_by(self):
        result(self, CITY + END)

    def test_a_vault_close_by(self):
        result(self, VAULT + END)

    def test_everything_has_a_shape_from_a_wagon(self):
        result(self, SHAPED + END)

    def test_its_weather(self):
        result(self, WEATHER + END)

    def test_bombs_fall_on_nobody(self):
        result(self, BOMBS + END)


if __name__ == "__main__":
    unittest.main()

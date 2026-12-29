"""The city as chats open and close: its plan, parks, traffic and metro, worked out by the page's own code. Skipped where there's no browser."""
import unittest

from test_rooms import CHROME, result

CHECK = """
import {families, settle} from '/families.js';
const bad = new Set(), say = m => bad.add(m);
const chat = (id, from) => ({id, title: id, state: 'working', from: from ? {id: from, title: from} : null, agents: [{id, state: 'working', steps: [], name: id}]});
const far = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
function run(chats, label) {
  const fams = families(chats), p = structuredClone(settle(fams)), used = new Set(chats.map(c => `${p.at[c.id]}`));
  if (used.size !== chats.length) say(`${label}: two chats share a block`);
  if (used.has(`${[p.n - 1, p.n - 1]}`)) say(`${label}: someone is on the data center's block`);
  if (chats.some(c => Math.max(...p.at[c.id]) >= p.n)) say(`${label}: someone is outside the city`);
  for (const f of fams) for (const [c] of f.slice(1)) if (!p.at[p.tie[c.id]] || far(p.at[c.id], p.at[p.tie[c.id]]) !== 1) say(`${label}: ${c.id} is not joined to its building`);
  if (fams.every(f => f.length === 1) && p.n !== Math.max(2, Math.ceil(Math.sqrt(chats.length + 1)))) say(`${label}: ${chats.length} single chats take ${p.n} by ${p.n}`);
  return p;
}
const singles = [...Array(24).keys()].map(i => chat(`s${i}`));
for (const [from, to] of [[8, 3], [15, 3], [24, 8], [24, 1], [8, 0]]) {
  run(singles.slice(0, from), 'before');
  run(singles.slice(from - to, from), `${from} to ${to}, the oldest closed`);
}
const eight = run(singles.slice(0, 8), 'eight'), seven = run(singles.slice(1, 8), 'seven');
if (singles.slice(1, 8).some(c => `${eight.at[c.id]}` !== `${seven.at[c.id]}`)) say('a building moved though the city stayed the same size');
const nine = run(singles.slice(0, 9), 'nine'), inside = p => Math.max(...p) < 3 && Math.min(...p) < 2;
const back = run(singles.slice(1, 9), 'eight again');
if (singles.slice(1, 9).some(c => inside(nine.at[c.id]) && `${nine.at[c.id]}` !== `${back.at[c.id]}`)) say('a building moved that still fits the smaller city');
let s = 1, pool = [];
const dice = () => (s = s * 16807 % 2147483647) / 2147483647, pick = () => pool[Math.floor(dice() * pool.length)];
for (let k = 0; k < 150; k++) {
  if (pool.length < 2 || dice() < .55) pool.push(chat(`z${k}`, pool.length && dice() < .5 ? pick().id : null));
  else pool.splice(pool.indexOf(pick()), 1);
  if (pool.length > 40) pool.splice(0, 30);
  run(pool, `random ${k}`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# Made-up cities, with buildings on random blocks: [how wide, its parks, what to call it, the blocks with buildings].
CITIES = """
import {join, furnish} from '/parks.js';
import {PITCH, Traffic} from '/traffic.js';
const bad = new Set(), say = m => bad.add(m);
function* cities(count) {
  let s = 7;
  const dice = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < count; k++) {
    const n = 2 + k % 8, used = new Set();
    for (let b = 0; b < n * n / 3; b++) used.add(`${Math.floor(dice() * n)},${Math.floor(dice() * n)}`);
    yield [n, join(n, -Math.floor(dice() * 5), (i, j) => used.has(`${i},${j}`)), `city ${k}`, used];
  }
}
"""

PARKS = CITIES + """
for (const [, parks, label, used] of cities(150)) {
  const seen = new Set(), apart = (a, b) => Math.min(...a.cells.flatMap(p => b.cells.map(q => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]))));
  for (const park of parks.all) {
    const {put, ground} = furnish(park, parks.on), under = (x, y) => parks.on(x, y) === park ? ground(Math.floor(x), Math.floor(y)) : 'street';
    for (const c of park.cells) {
      if (used.has(`${c}`) || seen.has(`${c}`)) say(`${label}: a park covers a building or another park`);
      seen.add(`${c}`);
    }
    if (parks.all.some(o => o !== park && o.kind === park.kind && ['pitch', 'cars'].includes(o.kind) && apart(o, park) < 4)) say(`${label}: two of ${park.kind} are close together`);
    for (const {name, x, y} of put) {
      const below = [[.1, .1], [.9, .1], [.1, .9], [.9, .9]].map(([u, v]) => under(x + u, y + v));
      if (name.startsWith('bench') && below.some(g => g !== 'grass')) say(`${label}: a bench stands on ${below}`);
      if (/^(tree|bush)$/.test(name) && ['water', 'street'].includes(under(x + .5, y + .5))) say(`${label}: a ${name} stands on ${under(x + .5, y + .5)}`);
      if (name.startsWith('car') && ['street', 'grass'].includes(under(x + .5, y + .5))) say(`${label}: a car is parked on ${under(x + .5, y + .5)}`);
    }
  }
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

TRAFFIC = CITIES + """
let turns = 0;
for (const [n, parks, label] of cities(16)) {
  const t = new Traffic(n, parks.shut);
  for (let k = 0; k < 6000; k++) {
    t.tick(.05);
    if (k % 20) continue;
    const boxes = [];
    for (const l of t.lanes) for (const v of l.all) {
      const {x, y} = t.spot(l, v), [r, b] = l.way === 'x' ? [x + v.long, y + 1] : [x + 1, y + v.long];
      if (parks.on((x + r) / 2, (y + b) / 2)) say(`${label}: a ${v.kind} drives through a park`);
      if (v.still > 90) say(`${label}: a ${v.kind} is stuck`);
      if (boxes.some(o => Math.min(r, o[2]) - Math.max(x, o[0]) > .15 && Math.min(b, o[3]) - Math.max(y, o[1]) > .15)) say(`${label}: a ${v.kind} runs into another`);
      boxes.push([x, y, r, b]);
    }
  }
  if (t.stops.some(s => !s.made)) say(`${label}: nobody ever waits at a bus stop`);
  for (const j of t.junctions.values()) turns += j.turns;
}
if (!turns) say('nobody ever turns off where a street is gone');
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

METRO = """
import {Metro} from '/metro.js';
const bad = new Set(), say = m => bad.add(m);
for (const n of [2, 3, 7]) {
  const m = new Metro(n), calls = {1: 0, '-1': 0}, aboard = new Set();
  let was = m.called, x = m.x, crowd = 0;
  for (let t = 0; t < 900; t += .05) {
    m.step(.05);
    if (m.called && !was) calls[m.dir]++, m.x === m.stop || say(`${n}: it stops at ${m.x}, not at the platform`);
    if (m.rest <= 0 && Math.abs(m.x - x) > .1 && m.x !== m.from && m.x !== m.to) say(`${n}: the train jumps`);
    if (m.dwell <= 0 && m.people.some(p => p.boards)) say(`${n}: it leaves while someone is getting on`);
    for (const p of m.people) if (p.boards) aboard.add(p);
    crowd = Math.max(crowd, m.people.length);
    if (m.people.some(p => !Object.values(m.where(p)).every(Number.isFinite))) say(`${n}: someone is nowhere`);
    was = m.called, x = m.x;
  }
  if (calls[1] < 3 || calls['-1'] < 3) say(`${n}: too few trains, ${JSON.stringify(calls)}`);
  if (aboard.size < 8) say(`${n}: only ${aboard.size} people ever get on`);
  if (crowd > 6) say(`${n}: ${crowd} people at the station`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class CityTest(unittest.TestCase):
    def test_the_city_grows_and_shrinks(self):
        result(self, CHECK)

    def test_parks_keep_off_the_buildings_and_the_streets(self):
        result(self, PARKS)

    def test_traffic_goes_round_the_parks_and_never_jams(self):
        result(self, TRAFFIC)

    def test_the_metro_calls_both_ways(self):
        result(self, METRO)


if __name__ == "__main__":
    unittest.main()

"""The plan of the city as chats open and close, worked out by the page's own code. Skipped where there's no browser."""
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


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class CityTest(unittest.TestCase):
    def test_the_city_grows_and_shrinks(self):
        result(self, CHECK)


if __name__ == "__main__":
    unittest.main()

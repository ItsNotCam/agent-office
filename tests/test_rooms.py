"""Every kind of room at 1 to 40 people, and everyone's own office, laid out by the page's own code in a headless browser. Skipped where there's none."""
import functools
import http.server
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import unittest

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")
CHROME = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)

CHECK = """
import {furnish, hash, kindOf, roomSize, seatOf, door, KINDS, LEAD, OWN} from '/room.js';
import {WHERE} from '/atlas.js';
import {place} from '/rack.js';
import {place as way} from '/exit.js';
import {PRIVATE} from '/private.js';
const bad = new Set(), say = m => bad.add(m);
// What lies on a desk or hangs on a wall takes no floor of its own.
const flat = /^(wall|corner|window|door(?!mat)|clock|board|chart|glass|picture|print-|sconce|pawsign|toolrack|neonsign|pc($|-)|laptop|book($|-)|tumbler|cup|succulent|headphones|tablet|shelf|diploma|nameplate|desklamp)/;
function layout(kind, team, label) {
  const s = way(place(furnish(document.createElement('canvas'), 'chat', team.map(n => ({n})), kind))), used = new Map();
  if (!s.rack || s.rack.x && s.rack.y || team[0] !== OWN && s.rack.x < 6 && s.rack.y < 6 || s.things.filter(t => t.name.startsWith('rack-')).length !== 1) say(`${label}: not one server rack by a back wall`);
  const tiles = (t, f) => { const [w, d] = WHERE[t.name].slice(6); for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) f(Math.round(t.x) + i, Math.round(t.y) + j); };
  for (const t of s.things) if (!flat.test(t.name)) tiles(t, (x, y) => {
    if (used.has(`${x},${y}`)) say(`${label}: ${t.name} is on top of ${used.get(`${x},${y}`)}`);
    used.set(`${x},${y}`, t.name);
  });
  for (const x of [s.wide - 3, s.wide - 2]) if (used.has(`${x},0`)) say(`${label}: ${used.get(`${x},0`)} is in the doorway`);
  for (const t of s.things) if (!flat.test(t.name)) tiles(t, (x, y) => s.floored(x, y) || say(`${label}: ${t.name} is off the floor`));
  const seats = team.map(n => { const {at: [x, y], turn} = seatOf('chat', n, kind); return {x, y, turn}; }), labelAt = q => q.turn ? [q.x + 1.6, q.y + 1.2] : [q.x + 1.2, q.y + 1.6];
  seats.forEach((q, i) => {
    if (!s.floored(q.x, q.y) || !s.floored(q.x + 1, q.y + 1)) say(`${label}: desk ${team[i]} is off the floor`);
    if (used.has(`${q.x},${q.y}`)) say(`${label}: ${used.get(`${q.x},${q.y}`)} is on chair ${team[i]}`);
    const out = s.path([q.x, q.y], door(s));
    if (!out.length) say(`${label}: no way out from chair ${team[i]}`);
    const steps = out.slice(1).map((b, k) => [out[k], b]), into = ([x, y]) => team[0] !== OWN && x < 6 && y < 6;
    if (steps.filter(([a, b]) => into(a) !== into(b)).length !== +(team[i] === LEAD)) say(`${label}: ${team[i]} walks through the glass`);
    const [a, b] = labelAt(q);
    for (const p of seats.slice(0, i)) {
      const [c, d] = labelAt(p);  // on screen, one label must clear the other sideways or up and down
      if (Math.abs((a - b) - (c - d)) * 16 < 47.9 && Math.abs((a + b) - (c + d)) * 8 < 23.9) say(`${label}: labels of ${team[i]} and another are too close`);
    }
  });
  return s;
}
const plans = new Set();
for (const kind of KINDS) {
  // One person has an office of their own, with a desk well away from the corner. It's smaller than the team's room.
  const own = layout(kind, [OWN], `${kind.key} for one`), [x, y] = PRIVATE[kind.key].seat;
  let size = own.wide * own.deep;
  if (x < 2 || y < 2 || own.wide > 8 || own.deep > 8) say(`${kind.key}: the office for one is a corner of a bigger room`);
  if (furnish(document.createElement('canvas'), 'chat', [{n: LEAD}, {n: 0}], kind).wide * furnish(document.createElement('canvas'), 'chat', [{n: LEAD}, {n: 0}], kind).deep <= size) say(`${kind.key}: the office for one is no smaller than the team's room`);
  if (!own.floored(own.wide - 1, own.deep - 1)) say(`${kind.key}: a piece of the floor is missing from the office for one`);
  if (!own.things.some(t => /^(visitor|haybale)/.test(t.name))) say(`${kind.key}: nowhere for a visitor to sit`);
  if (!furnish(document.createElement('canvas'), 'chat', [{n: OWN, off: true}], kind).things.some(t => t.name.startsWith(kind.dark ?? 'pc-off'))) say(`${kind.key}: the screen never goes dark`);
  // In a team's room the leader has a corner of it behind glass, and nobody else sits in there.
  const team = furnish(document.createElement('canvas'), 'chat', [{n: LEAD, off: true}, {n: 0}], kind), {at} = seatOf('chat', LEAD, kind);
  if (!(at[0] < 6 && at[1] < 6) || team.things.filter(t => /^glass-/.test(t.name)).length !== 11) say(`${kind.key}: no corner office`);
  if (kind.places.slice(0, 60).some(p => p.x < 6 && p.y < 6)) say(`${kind.key}: someone else sits in the corner office`);
  if (!team.things.some(t => t.name.startsWith(kind.dark ?? 'pc-off'))) say(`${kind.key}: the leader's screen never goes dark`);
  if (team.things.filter(t => !flat.test(t.name) && t.x < 6 && t.y < 6).length < 5) say(`${kind.key}: the corner office is bare`);
  plans.add(own.things.filter(t => !flat.test(t.name)).map(t => [t.x, t.y]).join());
  for (let n = 1; n <= 40; n++) {
    const s = layout(kind, [LEAD, ...Array(n).keys()], `${kind.key} with ${n}`), now = s.wide * s.deep;
    if (now < size) say(`${kind.key}: the room shrinks at ${n}`);
    size = now;
  }
  for (const team of [[LEAD, 5], [0, 7, 19], [LEAD, 1, 2, 3, 30], [LEAD]]) layout(kind, team, `${kind.key} with ${team}`);  // after others left
}
if (plans.size < KINDS.length) say('two kinds have the same office for one');
const picked = {};
for (let i = 0; i < 2000; i++) picked[kindOf(`chat-${i}`).key] = (picked[kindOf(`chat-${i}`).key] ?? 0) + 1;
for (const k of KINDS) if (!(picked[k.key] > 1000 / KINDS.length)) say(`${k.key} is hardly ever picked`);
const one = seatOf('chat-1', 3);
if (JSON.stringify(one) !== JSON.stringify(seatOf('chat-1', 3)) || roomSize('chat-1', [{n: 3}]) > roomSize('chat-1', [{n: 3}, {n: 9}])) say('a chat does not keep its room');
document.body.textContent = `RESULT ${bad.size} of ${KINDS.length} kinds|${[...bad].slice(0, 20).join('|')}|END`;
"""

# The office page itself with one made-up chat in it, whose team grows and shrinks. Its clock is ours, so minutes pass at once.
CHANGE = """
const tell = said => { document.title ||= said; }, broke = why => tell(`RESULT 1 |${why}|END`);
addEventListener('error', e => broke(e.message));
addEventListener('unhandledrejection', e => broke(e.reason?.stack));
let ahead = 0;
const real = Date.now, pass = ms => { ahead += ms; };
Date.now = () => real() + ahead;
window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 33);  // a headless page draws no frames of its own
document.body.innerHTML = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html').body.innerHTML;
document.getElementById('office').hidden = false;
sessionStorage.clear();
sessionStorage.setItem('room', 'chat-1'), localStorage.setItem('by-repo', 'false');  // these chats have no repo
const {live} = await import('/common.js'), office = await import('/office.js');
const bad = [], say = m => bad.push(m), wait = ms => new Promise(done => setTimeout(done, ms));
const agent = (id, state = 'working') => ({id, state, lead: id === 'lead', name: id, art: 'nomi', title: id, act: '', steps: [], done: 0, since: 0, last: Date.now(), at: 0});
const show = (...agents) => { live.chats = [{id: 'chat-1', title: 'A chat', state: 'working', since: 0, last: 0, agents}]; office.draw(); };
const place = () => JSON.parse(sessionStorage.getItem('spots') ?? '{}')['chat-1'];
const tags = () => [...document.querySelectorAll('#tags [data-agent]')].map(e => e.dataset.agent);
const view = document.getElementById('scene'), area = () => (parseFloat(view.style.width) / parseFloat(view.style.height)).toFixed(2);  // its shape, whatever the zoom
live.draw = office.draw;
office.start();
show(agent('lead'));
const own = area();
if (!['lead', 'rack', 'exit'].every(id => tags().includes(id))) say(`something has no label in the office for one: ${tags()}`);
show(agent('lead'), agent('a'));
await wait(400);  // the next one comes while they are still walking in
show(agent('lead'), agent('a'), agent('b'));
const team = area();
if (team === own) say('a second person does not make it a team room');
if (!tags().includes('lead')) say('the first person has lost their label');
for (let i = 0; i < 200 && !(tags().includes('a') && tags().includes('b')); i++) await wait(50);
if (!tags().includes('a')) say('whoever walks in never gets to their desk');
show(agent('lead', 'done'), agent('a', 'done'), agent('b'));  // the one left has the second place
if (area() !== team) say('the room changes while people are still walking out');
for (let i = 0; i < 200 && tags().length > 3; i++) await wait(50);
if (area() !== team) say('the room changes the moment someone is alone');
if (place()?.b !== 1) say(`they moved desks too soon: ${JSON.stringify(place())}`);
pass(20_000);
show(agent('b'), agent('c'));  // another one comes before the time is up
if (area() !== team) say('the room flips when the next one comes');
pass(30_000);
show(agent('b'), agent('c'));
show(agent('b'));
pass(30_000);
office.draw();
if (area() !== team) say('the time alone does not start again');
pass(20_000);
office.draw();
if (area() !== own) say('it never becomes their own office again');
if (!tags().includes('b')) say('the last one has no label in their own office');
show(agent('b'), agent('d'));
if (place()?.b !== 0) say('the next team room keeps a place far along');
show(agent('b'), agent('d', 'stopped'));
office.leave();
office.visit('chat-1', null);
if (area() !== own) say('coming in to one person, it is not their own office at once');
tell(`RESULT ${bad.length} |${bad.join('|')}|END`);
"""


# The browser's clock doesn't wait for a picture to be unpacked either: it would run out, and the check with it, whenever that takes a bit longer.
HOLD = """{
  const unpack = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () {
    let busy = true;
    (async () => { while (busy) await fetch('/wait'); })();
    return unpack.call(this).finally(() => busy = false);
  };
}"""


class Pages(http.server.SimpleHTTPRequestHandler):
    check = ""

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == "/wait":  # the browser's clock stands still meanwhile, and it doesn't wait for workers
            time.sleep(.02)
        page = {"/check.html": ("text/html", f'<!DOCTYPE html><meta charset="utf-8"><body><header></header><script>{HOLD}</script><script type="module" src="/check.js"></script>'),
                "/check.js": ("text/javascript", self.check), "/wait": ("text/plain", "")}.get(self.path)
        if not page:
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", page[0])
        self.end_headers()
        self.wfile.write(page[1].encode())


def result(test, check, *more):
    """What a check, run as a script in the page, wrote after RESULT: how many things were wrong, and which. `more` is for the browser."""
    pages = type("Checked", (Pages,), {"check": check})
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(pages, directory=WEB))
    test.addCleanup(server.server_close)
    test.addCleanup(server.shutdown)
    threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
    # A check that waits for a worker uses up this budget with every look, however long the worker takes. With 30000 that was too little on a busy computer, and the rest of it takes no time.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        page = subprocess.run([CHROME, "--headless=new", *(more or ["--disable-gpu"]), f"--user-data-dir={profile}", "--virtual-time-budget=90000", "--dump-dom",
                               f"http://127.0.0.1:{server.server_port}/check.html"], capture_output=True, text=True, timeout=90).stdout
    found = re.search(r"RESULT (\d+)[^|]*\|(.*)\|?END", page, re.S)
    test.assertTrue(found, "the check never finished")
    test.assertEqual(found[1], "0", found[2].replace("|", "\n"))


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class RoomsTest(unittest.TestCase):
    def test_every_room_at_every_size(self):
        result(self, CHECK)

    def test_one_person_and_then_more(self):
        result(self, CHANGE)


if __name__ == "__main__":
    unittest.main()

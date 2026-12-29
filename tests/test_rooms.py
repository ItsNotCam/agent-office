"""Every kind of room at 1 to 40 people, laid out by the page's own code in a headless browser. Skipped where there's none."""
import functools
import http.server
import os
import re
import shutil
import subprocess
import tempfile
import threading
import unittest

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")
CHROME = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)

CHECK = """
import {furnish, hash, kindOf, roomSize, seatOf, door, KINDS} from '/room.js';
import {WHERE} from '/atlas.js';
import {place} from '/rack.js';
const bad = new Set(), say = m => bad.add(m);
// What lies on a desk or hangs on a wall takes no floor of its own.
const flat = /^(wall|corner|window|door(?!mat)|clock|board|chart|picture|print-|sconce|pawsign|toolrack|neonsign|pc($|-)|laptop|book($|-)|tumbler|cup|succulent|headphones|tablet)/;
function layout(kind, team, label) {
  const s = place(furnish(document.createElement('canvas'), 'chat', team.map(n => ({n})), kind)), used = new Map();
  if (!s.rack || s.rack.x && s.rack.y || s.things.filter(t => t.name.startsWith('rack-')).length !== 1) say(`${label}: not one server rack by a back wall`);
  const tiles = (t, f) => { const [w, d] = WHERE[t.name].slice(6); for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) f(Math.round(t.x) + i, Math.round(t.y) + j); };
  for (const t of s.things) if (!flat.test(t.name)) tiles(t, (x, y) => {
    if (used.has(`${x},${y}`)) say(`${label}: ${t.name} is on top of ${used.get(`${x},${y}`)}`);
    used.set(`${x},${y}`, t.name);
  });
  for (const x of [s.wide - 3, s.wide - 2]) if (used.has(`${x},0`)) say(`${label}: ${used.get(`${x},0`)} is in the doorway`);
  const seats = team.map(n => kind.seats[n]), labelAt = q => q.turn ? [q.x + 1.6, q.y + 1.2] : [q.x + 1.2, q.y + 1.6];
  seats.forEach((q, i) => {
    if (!s.floored(q.x, q.y) || !s.floored(q.x + 1, q.y + 1)) say(`${label}: desk ${team[i]} is off the floor`);
    if (used.has(`${q.x},${q.y}`)) say(`${label}: ${used.get(`${q.x},${q.y}`)} is on chair ${team[i]}`);
    if (!s.path([q.x, q.y], door(s)).length) say(`${label}: no way out from chair ${team[i]}`);
    const [a, b] = labelAt(q);
    for (const p of seats.slice(0, i)) {
      const [c, d] = labelAt(p);  // on screen, one label must clear the other sideways or up and down
      if (Math.abs((a - b) - (c - d)) * 16 < 47.9 && Math.abs((a + b) - (c + d)) * 8 < 23.9) say(`${label}: labels of ${team[i]} and another are too close`);
    }
  });
  return s;
}
for (const kind of KINDS) {
  let size = 0;
  for (let n = 1; n <= 40; n++) {
    const s = layout(kind, [...Array(n).keys()], `${kind.key} with ${n}`), now = s.wide * s.deep;
    if (now < size) say(`${kind.key}: the room shrinks at ${n}`);
    size = now;
  }
  for (const team of [[5], [0, 7, 19], [1, 2, 3, 30]]) layout(kind, team, `${kind.key} with ${team}`);  // after others left
}
const picked = {};
for (let i = 0; i < 2000; i++) picked[kindOf(`chat-${i}`).key] = (picked[kindOf(`chat-${i}`).key] ?? 0) + 1;
for (const k of KINDS) if (!(picked[k.key] > 1000 / KINDS.length)) say(`${k.key} is hardly ever picked`);
const one = seatOf('chat-1', 3);
if (JSON.stringify(one) !== JSON.stringify(seatOf('chat-1', 3)) || roomSize('chat-1', [{n: 3}]) > roomSize('chat-1', [{n: 3}, {n: 9}])) say('a chat does not keep its room');
document.body.textContent = `RESULT ${bad.size} of ${KINDS.length} kinds|${[...bad].slice(0, 20).join('|')}|END`;
"""


class Pages(http.server.SimpleHTTPRequestHandler):
    check = ""

    def log_message(self, *args):
        pass

    def do_GET(self):
        page = {"/check.html": ("text/html", '<!DOCTYPE html><meta charset="utf-8"><body><header></header><script type="module" src="/check.js"></script>'),
                "/check.js": ("text/javascript", self.check)}.get(self.path)
        if not page:
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", page[0])
        self.end_headers()
        self.wfile.write(page[1].encode())


def result(test, check):
    """What a check, run as a script in the page, wrote after RESULT: how many things were wrong, and which."""
    pages = type("Checked", (Pages,), {"check": check})
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(pages, directory=WEB))
    test.addCleanup(server.server_close)
    test.addCleanup(server.shutdown)
    threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        page = subprocess.run([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--virtual-time-budget=30000", "--dump-dom",
                               f"http://127.0.0.1:{server.server_port}/check.html"], capture_output=True, text=True, timeout=90).stdout
    found = re.search(r"RESULT (\d+)[^|]*\|(.*)\|?END", page, re.S)
    test.assertTrue(found, "the check never finished")
    test.assertEqual(found[1], "0", found[2].replace("|", "\n"))


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class RoomsTest(unittest.TestCase):
    def test_every_room_at_every_size(self):
        result(self, CHECK)


if __name__ == "__main__":
    unittest.main()

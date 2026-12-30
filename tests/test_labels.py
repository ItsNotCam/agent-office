"""Labels that must stay readable at every window size, checked on the made-up office in a headless browser. Skipped where there's none."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest import mock
from urllib.parse import unquote

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import demo  # noqa: E402

CHROME = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)
SIZES = [(1920, 1080), (1440, 900), (1300, 820), (900, 760), (600, 800), (390, 800)]
START = """
const bad = new Set(), wait = ms => new Promise(r => setTimeout(r, ms));
for (const kind of ['error', 'unhandledrejection']) addEventListener(kind, e => fetch(`/done?${encodeURIComponent(`the check broke: ${e.message ?? e.reason?.stack}`)}`));
const busy = new Set();
// Opens the office at some size and place, and hands over its page once the labels are there.
// No button may lie over another.
const buttons = (say, $) => ['clock', 'daylight', 'zoom', 'weather', 'weather-on', 'by-repo', 'cast', 'list', 'to-map', 'leave'].map(id => ({id, r: $(id).getBoundingClientRect()})).forEach(({id, r}, k, all) => {
  for (const {id: other, r: q} of all.slice(k + 1)) if (Math.min(r.right, q.right) > Math.max(r.left, q.left) && Math.min(r.bottom, q.bottom) > Math.max(r.top, q.top)) say(`${id} covers ${other}`);
});
async function at([w, h], place, open, look, town = null) {  // `town` is a repo's city, or 'map' for the map of them all
  if (busy.size === 4) await Promise.race(busy);  // each keeps a connection, and a browser allows six
  localStorage.setItem('view', 'office');
  localStorage.setItem('list', open);
  localStorage.setItem('by-repo', !!town);
  place ? sessionStorage.setItem('room', place) : sessionStorage.removeItem('room');
  town && town !== 'map' ? sessionStorage.setItem('town', town) : sessionStorage.removeItem('town');
  const f = Object.assign(document.createElement('iframe'), {width: w, height: h, src: '/'});
  f.style.border = 0;
  document.body.append(f);
  const said = `${place || town || 'the city'} at ${w} x ${h}, list ${open ? 'open' : 'closed'}`, $ = id => f.contentDocument.getElementById(id);
  while (!$('tags')?.children.length) await wait(25);  // by now it has read where to go, so the next one can open
  const settled = async () => {
    let last = '';
    for (let n = 0; n < 100; n++) {  // until nothing moves any more
      await wait(100);
      const now = [...$('tags')?.children ?? []].map(e => e.className + e.style.transform).join() + $('tags')?.className;
      if (n > 5 && now === last && $('tags').children.length > 2 && f.contentDocument.fonts.status === 'loaded') break;
      last = now;
    }
    const tags = [...$('tags').children].map(e => ({e, r: e.getBoundingClientRect(), id: e.dataset.agent || e.dataset.chat})).filter(t => t.r.width);
    look(m => bad.add(`${said}: ${m}`), tags, $('view').getBoundingClientRect(), $);
    f.remove();
    busy.delete(done);
  };
  const done = settled();
  busy.add(done);
}
const inside = (say, tags, v) => { for (const {r, id} of tags) if (r.left < v.left || r.right > v.right || r.top < v.top || r.bottom > v.bottom) say(`the label of ${id} runs off the edge`); };
const apart = (say, tags) => tags.forEach(({r: a, id}, k) => { for (const {r: b, id: other} of tags.slice(0, k)) if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > -2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -2) say(`the labels of ${id} and ${other} overlap`); });
"""
CENTER = """
for (const many of [0, 1]) {
  await Promise.all(busy);
  await fetch(`/many?${many}`);
  for (const size of SIZES) for (const open of [true, false]) await at(size, 'datacenter', open, (say, tags, v) => {
    inside(say, tags, v);
    for (const id of ['cpu', 'gpu', 'ram', 'disk', 'net', 'cooling', 'battery']) if (!tags.some(t => t.id === id && t.e.querySelector('.ic')?.getBoundingClientRect().width)) say(`${id} has no icon`);
    if (tags.filter(t => t.id.startsWith('run:')).length !== (many ? 8 : 2)) say('a task server has no label');
    apart(say, tags);
  });
}
"""
CITY = """
for (const size of SIZES) {
  for (const open of [true, false]) await at(size, '', open, (say, tags, v) => {
    inside(say, tags, v);
    apart(say, tags);
  });
}
"""
REPOS = """
const many = new Set((await (await fetch('/api/state')).json()).chats.map(c => c.home.key)).size;
for (const size of SIZES) for (const open of [true, false]) await at(size, '', open, (say, tags, v, $) => {
  const signs = tags.filter(t => t.id.startsWith('town:'));
  if (signs.length !== many) say(`${signs.length} of ${many} cities have a sign`);
  buttons(say, $);
  if (v.width >= 800) inside(say, tags, v), apart(say, signs);  // with less room only a part of the map shows
}, 'map');
"""
TOWN = """
for (const size of SIZES) for (const open of [true, false]) await at(size, '', open, (say, tags, v, $) => {
  buttons(say, $);
  inside(say, tags, v);
  apart(say, tags);
}, '/home/you/projects/web-shop');
"""
ROOMS = """
for (const size of SIZES) {
  for (const open of [true, false]) await at(size, 'c-sales', open, (say, tags, v) => inside(say, tags.filter(t => t.id === 'rack'), v));
  if (size[0] >= 1300) await at(size, 'c-chart', true, (say, tags, v, $) => {
    if ($('show-board').getBoundingClientRect().top > $('title').getBoundingClientRect().bottom) say('the Board button is on a second line');
  });
}
"""
END = """
await Promise.all(busy);
await fetch(`/done?${encodeURIComponent([...bad].join('|'))}`);
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class LabelsTest(unittest.TestCase):
    def check(self, script, repos=None, size=None):  # one window size, or all of them
        sizes = f"const SIZES = {json.dumps([size] if size else SIZES)};"
        for kept, put in ((demo.CHATS, demo.CHATS.extend), (demo.WHERE, demo.WHERE.update)):
            self.addCleanup(put, kept.copy())
            self.addCleanup(kept.clear)
        if repos:
            demo.resize(repos)
        done, found, many = threading.Event(), [], []
        asking = mock.patch.object(demo.office.forecast, "ask", lambda lat, lon: 61)  # no check asks Open-Meteo
        asking.start()
        self.addCleanup(asking.stop)

        class Page(demo.Page):
            live = demo.Demo()

            def guard(self):  # the check looks at the page from a frame around it
                pass

            def do_GET(self):
                path, _, said = self.path.partition("?")
                if path == "/check.html":
                    return self.reply(200, '<!DOCTYPE html><meta charset="utf-8"><body><script type="module" src="/check.js"></script>', "text/html; charset=utf-8")
                if path == "/check.js":
                    return self.reply(200, sizes + START + script + END, "text/javascript; charset=utf-8")
                if path == "/many":
                    many[:] = [c["id"] for c in demo.CHATS if c["state"] != "closed"] if said == "1" else []
                    return self.reply(200, "")
                if path == "/done":
                    found.extend(filter(None, unquote(said).split("|")))
                    done.set()
                    return self.reply(200, "")
                super().do_GET()

        few = Page.live.racks_all()
        Page.live.racks_all = lambda: {"chats": [{**few["chats"][0], "id": c} for c in many]} if many else few
        server = demo.office.Server(("127.0.0.1", 0), Page)
        Page.port = server.server_address[1]
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
        with mock.patch.object(demo.usage, "read", demo.load), tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
            browser = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--window-size=2000,1200", f"--user-data-dir={profile}", "--remote-debugging-port=0", f"http://127.0.0.1:{Page.port}/check.html"],
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                self.assertTrue(done.wait(90), "the check never finished")
            finally:
                browser.terminate()
                browser.wait()
        self.assertEqual(found, [], "\n" + "\n".join(found))


# A test for each check at each size, each with a browser of its own, so they can run side by side.
for name, script, repos in (("every_sign_in_the_city_can_be_read", CITY, None),
                            ("six_cities_on_the_map_have_a_sign", REPOS, 6),
                            ("twelve_cities_on_the_map_have_a_sign", REPOS, 12),
                            ("every_sign_in_the_city_of_one_repo_can_be_read", TOWN, None),
                            ("labels_in_the_data_center_fit", CENTER, None),
                            ("labels_in_a_room_fit", ROOMS, None)):
    for w, h in SIZES:
        setattr(LabelsTest, f"test_{name}_at_{w}x{h}", lambda self, script=script, repos=repos, size=(w, h): self.check(script, repos, size))

if __name__ == "__main__":
    unittest.main()

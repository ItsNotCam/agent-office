import gzip
import http.client
import json
import os
import sys
import tempfile
import threading
import unittest
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import office

CAST = [{"name": n, "art": n.lower()} for n in ("Aki", "Bo", "Cy")]


def chats(*agents):
    return [{"agents": [{"id": i, "state": s, "since": k} for k, (i, s) in enumerate(agents)]}]


class FakeOffice:
    chats = chats(("a", "working"))

    def poll(self, now):
        return json.loads(json.dumps(self.chats))

    def detail(self, aid):
        return {"id": aid} if aid == "a" else None


class PlacesTest(unittest.TestCase):
    def test_a_restart_keeps_where_agents_worked_and_the_home_of_each_chat(self):
        with tempfile.TemporaryDirectory() as tmp:
            place, home = [{"repo": "shop", "branch": "main", "worktree": None, "path": "/src/shop"}, 5], {"key": "/src/shop", "repo": "shop"}
            before, after = (SimpleNamespace(places={}, moved=set(), homes={}, guessed=set(), settled=set()) for _ in range(2))
            db = office.open_db(tmp)
            keeper = office.Places(db, before)
            before.places["a"], before.homes["c"], before.homes["d"] = place, home, home
            before.moved.add("a")
            before.settled.update("ce")
            before.homes["e"], before.guessed = home, {"e"}
            keeper.save()
            db.close()
            db = office.open_db(tmp)
            self.addCleanup(db.close)
            office.Places(db, after)
            self.assertEqual((after.places, after.homes, before.moved, before.settled), ({"a": tuple(place)}, {"c": home, "e": home}, set(), set()))
            self.assertEqual(after.guessed, {"e"})


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = office.open_db(self.tmp.name)
        self.live = office.Live(FakeOffice(), office.Names(self.db, CAST), "v1")
        self.server = office.Server(("127.0.0.1", 0), type("H", (office.Handler,), {"live": self.live}))
        self.port = self.server.RequestHandlerClass.port = self.server.server_port
        threading.Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()
        self.live.tick()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.db.close()
        self.tmp.cleanup()

    def get(self, path, host=None, **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        headers = {k.replace("_", "-"): v for k, v in headers.items()}
        c.request("GET", path, headers={"Host": host or f"127.0.0.1:{self.port}", **headers})
        r = c.getresponse()
        self.addCleanup(c.close)
        return r

    def test_state_and_agent(self):
        self.assertEqual(json.loads(self.get("/api/state").read())["chats"][0]["agents"][0]["id"], "a")
        self.assertEqual(self.get("/api/agent?id=a").status, 200)
        self.assertEqual(self.get("/api/agent?id=zz").status, 404)

    def test_other_names_and_paths_are_refused(self):
        self.assertEqual(self.get("/api/state", host="evil.example:8770").status, 403)
        for path in ("/../server/office.py", "/img/../../server/office.py", "/office.db", "/img/%2e%2e/index.html", "/biomes/../index.html", "/biomes/meadow/../../index.html"):
            self.assertEqual(self.get(path).status, 404, path)
        self.assertEqual(self.get("/biomes/meadow/index.js").status, 200)

    def test_files_are_zipped_and_only_sent_again_once_changed(self):
        with tempfile.TemporaryDirectory() as web, mock.patch.object(office, "WEB", web):
            def write(text):
                with open(web + "/a.js", "w") as f:
                    f.write(text)
            write("let a = 1;\n" * 200)
            r = self.get("/a.js")
            plain, tag = r.read(), r.headers["ETag"]
            self.assertEqual((r.status, r.headers["Content-Encoding"], r.headers["Cache-Control"], r.headers["Vary"]), (200, None, "no-cache", "Accept-Encoding"))
            r = self.get("/a.js", Accept_Encoding="gzip, br")
            zipped = r.headers["ETag"]
            self.assertEqual((r.headers["Content-Encoding"], gzip.decompress(r.read())), ("gzip", plain))
            self.assertNotEqual(tag, zipped)
            r = self.get("/a.js", Accept_Encoding="gzip", If_None_Match=zipped)
            self.assertEqual((r.status, r.read(), r.headers["X-Content-Type-Options"]), (304, b"", "nosniff"))
            self.assertIn("default-src 'self'; script-src 'self' 'wasm-unsafe-eval';", r.headers["Content-Security-Policy"])
            write("let b = 2;\n" * 300)
            r = self.get("/a.js", If_None_Match=tag)
            self.assertEqual((r.status, r.read()), (200, b"let b = 2;\n" * 300))

    def test_events_stream_changes(self):
        r = self.get("/api/events")
        self.assertIn(b'"working"', r.fp.readline())
        FakeOffice.chats[0]["agents"][0]["state"] = "done"
        self.addCleanup(FakeOffice.chats[0]["agents"][0].update, state="working")
        self.live.tick()
        r.fp.readline()
        self.assertIn(b'"done"', r.fp.readline())

    def test_bad_poll_keeps_last_state(self):
        before = self.live.body
        self.live.office = None
        with self.assertRaises(AttributeError):
            self.live.tick()
        self.assertEqual(self.live.body, before)


class MainTest(unittest.TestCase):
    def test_the_page_can_take_out_a_repo(self):
        with tempfile.TemporaryDirectory() as tmp:
            opened, open_db = [], office.open_db
            def db(data=tmp):
                opened.append(open_db(data))
                return opened[-1]
            self.addCleanup(lambda: [d.close() for d in opened])
            self.addCleanup(setattr, office.Handler, "live", office.Handler.live)
            self.addCleanup(setattr, office.Handler, "token", office.Handler.token)
            with mock.patch.object(office, "DATA", tmp), mock.patch.object(office, "HOME", tmp), mock.patch.object(office, "open_db", db), \
                    mock.patch.object(office, "token", lambda: "t"), mock.patch.object(office, "Server"), mock.patch.object(office.threading, "Thread"):
                office.main()
            live = office.Handler.live
            live.chats = [{"id": "s1", "home": {"key": "/src/shop", "repo": "shop"}}]
            self.assertIsNone(live.leave_repo("/src/shop"))
            self.assertIn(("away", "/src/shop"), office.covers(opened[0]))


if __name__ == "__main__":
    unittest.main()

import http.client
import json
import os
import sys
import tempfile
import threading
import unittest
from types import SimpleNamespace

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

    def get(self, path, host=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request("GET", path, headers={"Host": host or f"127.0.0.1:{self.port}"})
        r = c.getresponse()
        self.addCleanup(c.close)
        return r

    def test_state_and_agent(self):
        self.assertEqual(json.loads(self.get("/api/state").read())["chats"][0]["agents"][0]["id"], "a")
        self.assertEqual(self.get("/api/agent?id=a").status, 200)
        self.assertEqual(self.get("/api/agent?id=zz").status, 404)

    def test_other_names_and_paths_are_refused(self):
        self.assertEqual(self.get("/api/state", host="evil.example:8770").status, 403)
        for path in ("/../server/office.py", "/img/../../server/office.py", "/office.db", "/img/%2e%2e/index.html"):
            self.assertEqual(self.get(path).status, 404, path)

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


if __name__ == "__main__":
    unittest.main()

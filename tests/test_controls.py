import http.client
import json
import os
import re
import subprocess
import sys
import threading
import unittest
from unittest import mock

import test_hooks as hooks
from test_hooks import event, office
from test_transcripts import prompt, say

controls = office.controls
AGENT = "Mozilla/5.0 (iPhone) Safari/1"


class Base(hooks.Case):
    """Chat s1 with helper a1, a real server with controls, and a second listener that counts as remote."""

    run_hook = hooks.ScriptTest.run_hook

    def setUp(self):
        super().setUp()
        self.data = self.home + "/data"
        self.token = office.token(self.data)
        db = office.open_db(self.data)
        self.addCleanup(db.close)
        self.steer = controls.Controls(db, self.data)
        self.live = office.Live(self.office, self.names, "v1", self.hooks, controls=self.steer)
        handler = type("H", (office.Handler,), {"live": self.live, "token": self.token, "tailnet": "127.0.0.2", "wary": False})
        self.near = office.Server(("127.0.0.1", 0), handler)
        self.port = handler.port = self.near.server_port
        self.far = office.Server(("127.0.0.2", self.port), handler)
        for s in (self.near, self.far):
            threading.Thread(target=s.serve_forever, args=(0.02,), daemon=True).start()
            self.addCleanup(s.server_close)
            self.addCleanup(s.shutdown)
        self.live.hook({"hook_event_name": "SessionStart", "session_id": "s1"})
        self.live.tick()
        self.cookie, _ = self.steer.pair(self.steer.new_code(), AGENT)

    def request(self, method, path, body=None, ip="127.0.0.1", **change):
        headers = {"Host": f"{ip}:{self.port}", "Origin": f"http://{ip}:{self.port}", "X-Office": "1",
                   "Content-Type": "application/json", "Cookie": f"office={self.cookie}"}
        headers.update({k.replace("_", "-"): v for k, v in change.items()})
        c = http.client.HTTPConnection(ip, self.port, timeout=5)
        self.addCleanup(c.close)
        body = json.dumps(body) if isinstance(body, dict) else body
        c.request(method, path, body, {k: v for k, v in headers.items() if v is not None})
        r = c.getresponse()
        return r.status, r if path == "/api/events" else r.read(), r.headers

    def control(self, what, body, **change):
        status, text, _ = self.request("POST", f"/api/{what}", body, **change)
        return status, json.loads(text)

    def note(self, text="Use tabs", aid="a1"):
        status, said = self.control("note", {"id": aid, "text": text})
        self.assertEqual((status, said["ok"], said["n"]), (200, True, self.steer.notes(aid)[-1]["n"]))

    def stop(self, aid="a1"):
        self.assertEqual(self.control("stop", {"id": aid}), (200, {"ok": True}))

    def tool(self, aid="a1", tool="Bash", name="PreToolUse", **more):
        """A tool hook through the real script. Returns what the agent is told."""
        d = {"hook_event_name": name, "session_id": "s1", "tool_name": tool, **more}
        if aid != "s1":
            d["agent_id"] = aid
        out = self.run_hook(d)[0]
        return json.loads(out)["hookSpecificOutput"] if out else None

    def seen(self, aid="a1"):
        self.live.tick()
        return next(a for c in self.live.chats for a in c["agents"] if a["id"] == aid)

    def marker(self, aid):
        return os.path.exists(f"{self.data}/pending/{aid}")


class NoteTest(Base):
    def test_once_to_the_right_agent(self):
        for who, other in (("a1", "s1"), ("s1", "a1")):
            with self.subTest(who):
                self.note(aid=who)
                self.assertTrue(self.marker(who))
                self.assertEqual(self.seen(who)["note"], "waiting")
                self.assertIsNone(self.tool(other))
                self.assertEqual(self.tool(who), {"hookEventName": "PreToolUse", "additionalContext": controls.NOTE + "Use tabs"})
                self.assertIsNone(self.tool(who))
                self.assertFalse(self.marker(who))
                self.assertEqual(self.seen(who)["note"], "delivered")
        self.steer.dress(self.live.chats, controls.now_ms() + controls.SHOWN)
        self.assertIsNone(self.live.chats[0]["agents"][0]["note"])

    def test_queue_survives_a_restart(self):
        self.note("one")
        self.note("two")
        os.remove(f"{self.data}/pending/a1")
        again = controls.Controls(self.db, self.data)
        again.mark_all()
        self.assertTrue(self.marker("a1"))
        self.assertEqual(self.tool()["additionalContext"], f"{controls.NOTE}one\n{controls.NOTE}two")
        self.assertEqual(os.stat(self.data + "/pending").st_mode & 0o777, 0o700)

    def test_idle_chat_gets_it_on_its_next_turn(self):
        self.note(aid="s1")
        got = self.tool("s1", name="UserPromptSubmit", prompt="hi")
        self.assertEqual((got["hookEventName"], got["additionalContext"]), ("UserPromptSubmit", controls.NOTE + "Use tabs"))

    def test_lead_after_a_call(self):
        self.note(aid="s1")
        self.assertIn("Use tabs", self.tool("s1", name="PostToolUse")["additionalContext"])


class LeaveTest(Base):
    def setUp(self):
        super().setUp()
        self.live.take_out = lambda sid: office.leave(self.db, sid)
        self.live.take_repo_out = lambda *repo: office.leave_repo(self.db, *repo)
        self.office.covers = lambda: [*self.covers, *office.covers(self.db)]

    def shown(self):
        self.live.tick()
        return {c["id"] for c in self.live.chats}

    def test_a_chat_leaves_with_those_nested_under_it(self):
        self.chat(prompt(), sid="kid")
        self.chat(prompt(), sid="other")
        self.office.kin.links = lambda: {"kid": "s1"}
        self.assertEqual(self.shown(), {"s1", "kid", "other"})
        self.assertEqual(self.control("leave", {"id": "s1"}, Cookie=None), (200, {"ok": True}))  # no pairing at this computer
        self.assertEqual(self.shown(), {"other"})

    def test_a_chat_that_was_added_by_itself_leaves_too(self):
        self.db.execute("insert into covers values ('chat', 's1')")
        self.assertEqual(self.control("leave", {"id": "s1"})[0], 200)
        self.assertEqual((self.shown(), office.covers(self.db)), (set(), [("left", "s1")]))

    def test_a_chat_whose_program_has_stopped_leaves_too(self):
        os.remove(self.proc + "/11/stat")
        self.live.tick()
        self.assertEqual([(c["id"], c["state"]) for c in self.live.chats], [("s1", "closed")])
        self.assertEqual(self.control("leave", {"id": "s1"}), (200, {"ok": True}))
        self.assertEqual(self.shown(), set())

    def test_who_and_what(self):
        for who in ("a1", "zz", None, ["s1"]):
            self.assertEqual(self.control("leave", {"id": who})[0], 400, who)
        self.assertEqual(self.control("leave", {"id": "s1"}, ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.control("leave", {"id": "s1"}, Origin="http://evil.example")[0], 403)
        self.assertEqual(self.shown(), {"s1"})

    def test_a_repo_leaves_with_every_chat_in_it(self):
        shop = self.home + "/shop"
        self.write("shop/.git/HEAD", "ref: refs/heads/main")
        for sid in ("mum", "kid", "added"):
            self.chat(prompt(cwd=shop), sid=sid)
        self.office.kin.links = lambda: {"kid": "mum", "mum": "gone"}
        self.db.executemany("insert into covers values ('chat', ?)", [("added",), ("gone",), ("s1",)])
        self.assertEqual(self.shown(), {"s1", "mum", "kid", "added"})
        for key in ("elsewhere", self.home, "s1", None, [shop]):
            self.assertEqual(self.control("leave-repo", {"id": key})[0], 400, key)
        self.assertEqual(self.control("leave-repo", {"id": shop}, ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.control("leave-repo", {"id": shop}, Origin="http://evil.example")[0], 403)
        self.assertEqual(self.shown(), {"s1", "mum", "kid", "added"})
        self.assertEqual(self.control("leave-repo", {"id": shop}, Cookie=None), (200, {"ok": True}))
        self.assertEqual((self.shown(), office.covers(self.db)), ({"s1"}, [("away", shop), ("chat", "s1")]))

    def test_a_repo_leaves_for_chats_off_the_page_but_not_for_those_in_another_city(self):
        shop = self.home + "/shop"
        self.write("shop/.git/HEAD", "ref: refs/heads/main")
        for sid in ("mine", "guest"):
            self.chat(prompt(cwd=shop), sid=sid)
        self.office.kin.links = lambda: {"guest": "s1"}  # so it shows where s1 does
        self.office.homes["old"] = {"key": shop, "repo": "shop"}
        self.db.executemany("insert into covers values ('chat', ?)", [("old",), ("mine",)])
        self.assertEqual(self.shown(), {"s1", "mine", "guest"})
        self.assertEqual(self.control("leave-repo", {"id": shop})[0], 200)
        self.assertEqual(office.covers(self.db), [("away", shop), ("chat", "guest")])
        self.assertEqual(self.shown(), {"s1", "guest"})
        self.office.kin.links = dict  # s1 is no longer known
        self.assertEqual(self.shown(), {"s1", "guest"})


class DismissTest(Base):
    def setUp(self):
        super().setUp()
        self.office.dismissed = self.steer.dismissed

    def fail(self, ago=0):
        self.sub("a1", {**say("API Error: overloaded", ago=ago), "isApiErrorMessage": True})
        self.assertEqual(self.seen()["state"], "failed")

    def test_a_failed_helper_leaves_until_it_fails_again(self):
        self.fail(ago=5)
        self.assertEqual(self.control("dismiss", {"id": "a1"}, Cookie=None), (200, {"ok": True}))  # no pairing at this computer
        self.assertEqual(self.seen()["state"], "stopped")
        self.assertEqual(controls.Controls(self.db, self.data).dismissed(), self.steer.dismissed())  # and after a restart
        self.fail()

    def test_nobody_else_can_be_dismissed(self):
        for who in ("a1", "s1", "zz", None, ["a1"]):
            self.assertEqual(self.control("dismiss", {"id": who})[0], 400, who)
        self.assertEqual(self.steer.dismissed(), {})

    def test_other_devices_and_sites(self):
        self.fail()
        self.assertEqual(self.control("dismiss", {"id": "a1"}, ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.control("dismiss", {"id": "a1"}, Origin="http://evil.example")[0], 403)
        self.assertEqual(self.seen()["state"], "failed")
        self.assertEqual(self.control("dismiss", {"id": "a1"}, ip="127.0.0.2")[0], 200)
        self.assertEqual(self.seen()["state"], "stopped")


class StopTest(Base):
    def test_helper_until_it_has_ended(self):
        self.stop()
        self.assertEqual(self.seen()["stop"], "asked")
        got = self.tool()
        self.assertEqual((got["permissionDecision"], got["permissionDecisionReason"]), ("deny", controls.STOP))
        self.assertEqual(self.seen()["stop"], "refused")
        for report in controls.REPORTS:
            self.assertIsNone(self.tool(tool=report))
        self.assertIsNone(self.tool("s1"))  # not its lead
        self.tool(name="UserPromptSubmit")
        self.assertEqual(self.tool()["permissionDecision"], "deny")
        self.sub("a1", say(), meta={"agentType": "general-purpose", "finished": True})
        self.assertEqual((self.seen()["state"], self.seen()["stop"], self.seen()["can"]), ("done", None, False))
        self.assertFalse(self.marker("a1"))
        self.assertIsNone(self.tool())

    def test_lead_until_the_users_next_message(self):
        self.stop("s1")
        self.assertEqual(self.tool("s1")["permissionDecision"], "deny")
        self.assertIsNone(self.tool())  # helpers carry on
        self.tool("s1", name="UserPromptSubmit", prompt="<task-notification>done</task-notification>")
        self.assertEqual(self.tool("s1")["permissionDecision"], "deny")
        self.tool("s1", name="UserPromptSubmit", prompt="go on")
        self.assertIsNone(self.tool("s1"))
        self.assertIsNone(self.seen("s1")["stop"])

    def test_note_goes_with_the_refusal(self):
        self.note()
        self.stop()
        self.assertIn("Use tabs", self.tool()["permissionDecisionReason"])

    def test_only_a_stop_that_is_there_is_lifted(self):
        self.live.tick()
        chats = [{"id": "s1", "state": "closed", "agents": [{"id": "s1", "state": "closed"}, {"id": "a1", "state": "done"}, {"id": "a2", "state": "done"}]}]
        self.steer.stop("a1", False)
        with mock.patch.object(self.steer, "clear", wraps=self.steer.clear) as clear:
            self.steer.dress(chats, 0)
            self.steer.dress(chats, 0)
        clear.assert_called_once_with("a1")
        self.assertEqual([a["stop"] for a in chats[0]["agents"]], [None, None, None])
        self.assertFalse(self.marker("a1"))

    def test_writing_to_it_ends_the_stop(self):
        self.stop()
        self.tool()
        self.note("Go on, but with tabs")
        self.assertEqual(self.tool(), {"hookEventName": "PreToolUse", "additionalContext": controls.NOTE + "Go on, but with tabs"})
        self.assertIsNone(self.seen()["stop"])


class QuietTest(Base):
    def test_no_marker_no_call(self):
        self.note(aid="s1")  # something is pending, but not for a1
        with mock.patch.object(self.live, "hook", return_value={"say": None}) as hook:
            self.tool()
            self.tool(name="UserPromptSubmit")
            self.tool(aid="../token")
            hook.assert_not_called()
            os.remove(f"{self.data}/pending/s1")
            for name in ("PreToolUse", "UserPromptSubmit"):
                self.tool("s1", name=name)
            hook.assert_not_called()
            self.tool("s1", name="PostToolUse")  # its task list may be behind
            hook.assert_called_once()

    def test_server_down_is_silent(self):
        self.stop()
        out, took = self.run_hook(event("PostToolUse in a helper", hook_event_name="PreToolUse"), port=1)
        self.assertEqual(out, "")
        self.assertLess(took, 4)


class GuardTest(Base):
    def test_control_refusals(self):
        body = {"id": "a1", "text": "x"}
        cases = [({"Cookie": None, "ip": "127.0.0.2"}, 403, "pair"), ({"Cookie": "office=wrong", "ip": "127.0.0.2"}, 403, "pair"), ({"Origin": None}, 403, "wrong origin"),
                 ({"Origin": "http://evil.example"}, 403, "wrong origin"), ({"Origin": "null"}, 403, "wrong origin"),
                 ({"Host": "evil.example"}, 403, "wrong host"), ({"X_Office": None}, 403, "missing header"), ({"Content_Type": "text/plain"}, 400, "not json")]
        for what in ("note", "stop", "answer"):
            for change, status, why in cases:
                with self.subTest(what=what, change=change):
                    self.assertEqual(self.control(what, body, **change), (status, {"error": why}))
        for bad in ({"id": "zz", "text": "x"}, {"id": "a1"}, {"id": "a1", "text": "  "}, {"id": "a1", "text": "x" * 8001},
                    {"id": "a1", "text": "x" * 70000}, "[1]", "{"):
            self.assertEqual(self.control("note", bad)[0], 400, str(bad)[:40])
        self.assertFalse(os.path.isdir(self.data + "/pending") and os.listdir(self.data + "/pending"))

    def test_opening_a_chat_in_the_app(self):
        opened, was = [], office.launch
        self.addCleanup(setattr, office, "launch", was)
        office.launch = lambda url: not opened.append(url)
        self.assertEqual(self.control("open", {"id": "s1"})[0], 404)  # a chat from a terminal
        self.live.chats[0]["app"] = "local_x --flag"
        self.assertEqual(self.control("open", {"id": "s1"})[0], 404)
        self.live.chats[0]["app"] = "local_1a-2b"
        self.assertEqual(self.control("open", {"id": "s1"}, ip="127.0.0.2")[0], 403)  # another device, even a paired one
        self.assertEqual(self.control("open", {"id": "s1"}, Origin="http://evil.example")[0], 403)
        self.assertEqual(self.control("open", {"id": "nope"})[0], 404)
        self.assertEqual(opened, [])
        self.assertEqual(self.control("open", {"id": "s1"}, Cookie=None), (200, {"ok": True}))
        self.assertEqual(opened, ["claude://claude.ai/epitaxy/local_1a-2b"])
        office.launch = was
        with mock.patch.object(office.usage, "windows", return_value="/mnt/c"), mock.patch.object(office.subprocess, "run") as run:
            self.assertEqual(self.control("open", {"id": "s1"})[0], 500)  # so the page opens it itself
            run.assert_not_called()

    def test_a_new_chat_from_a_city(self):
        opened, was = [], office.launch
        self.addCleanup(setattr, office, "launch", was)
        office.launch = lambda url: not opened.append(url)
        db = office.open_db(self.data)
        self.addCleanup(db.close)
        self.live.take_in, self.live.outside = lambda folder: office.take_in(db, folder), self.home + "/else where"
        repo = self.home + "/shop"
        os.makedirs(repo)
        self.live.chats[0]["home"] = {"key": repo, "repo": "shop"}
        self.assertEqual(self.control("new", {"id": "elsewhere"}, ip="127.0.0.2")[0], 403)
        self.assertEqual(self.control("new", {"id": "elsewhere"}, Origin="http://evil.example")[0], 403)
        for key in (self.home, "s1", None, [repo]):  # only a city that's on the page
            self.assertEqual(self.control("new", {"id": key})[0], 404, key)
        self.assertEqual(opened, [])
        db.execute("insert into covers values ('away', ?)", (repo,))
        for key in ("elsewhere", repo, repo):
            self.assertEqual(self.control("new", {"id": key}, Cookie=None), (200, {"ok": True}))
        self.assertEqual(opened[:2], ["claude://code/new?folder=" + office.quote(f, safe="") for f in (self.live.outside, repo)])
        self.assertTrue(os.path.isdir(self.live.outside))
        self.assertEqual(office.covers(db), sorted([("repo", self.live.outside), ("repo", repo)]))

    def test_cannot_reach_a_chat_without_hooks(self):
        self.steer.heard.clear()
        self.assertFalse(self.seen()["can"])
        self.assertEqual(self.control("stop", {"id": "a1"})[0], 400)

    def test_pairing(self):
        code = self.steer.new_code()
        status, _, headers = self.request("POST", "/api/pair", {"code": code}, ip="127.0.0.2", Cookie=None, User_Agent=AGENT)
        self.assertEqual(status, 200)
        for part in ("HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=31536000"):
            self.assertIn(part, headers["Set-Cookie"])
        value = headers["Set-Cookie"].split(";")[0].split("=")[1]
        self.assertNotIn(value, str(self.steer.rows("select * from devices")))
        self.assertEqual(self.control("pair", {"code": code})[0], 403)  # used
        old = self.steer.new_code(controls.now_ms() - controls.CODE_LIFE - 1)
        self.assertEqual(self.control("pair", {"code": old})[0], 403)
        self.assertEqual(self.control("pair", {"code": self.steer.new_code()}, Origin="http://evil.example")[0], 403)
        for _ in range(3):
            self.control("pair", {"code": "no"})
        status, said = self.control("pair", {"code": self.steer.new_code()})
        self.assertEqual((status, said["error"][:8]), (429, "too many"))
        self.assertEqual([d[1] for d in self.steer.devices()], ["iPhone Safari"] * 2)
        self.assertEqual(self.steer.unpair(str(self.steer.devices()[0][0])), 1)
        self.assertEqual(self.control("stop", {"id": "a1"}, ip="127.0.0.2")[0], 403)
        self.assertEqual(self.steer.unpair("all"), 1)

    def test_remote_needs_pairing(self):
        far = lambda path, **change: self.request("GET", path, ip="127.0.0.2", **change)[0]
        for path in ("/", "/app.js", "/api/state", "/api/events", "/api/usage", "/api/agent?id=a1", "/img/x.webp"):
            self.assertEqual(far(path, Cookie=None), 403, path)
        self.assertNotEqual(far("/pair", Cookie=None), 403)
        self.assertNotEqual(far("/common.css", Cookie=None), 403)
        self.assertEqual(far("/api/state"), 200)
        for path in ("/api/who", "/api/hook"):
            self.assertEqual(far(path), 403)
        self.assertEqual(self.request("POST", "/api/hook", "{}", ip="127.0.0.2", X_Office_Token=self.token)[0], 403)
        self.assertEqual(self.control("note", {"id": "a1", "text": "x"}, ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.control("note", {"id": "a1", "text": "x"}, ip="127.0.0.2")[0], 200)
        me = lambda **kw: json.loads(self.request("GET", "/api/me", **kw)[1])
        on = mock.patch.object(office.wiring, "on", return_value=True)
        on.start()
        self.addCleanup(on.stop)
        self.assertEqual(me(Cookie=None), {"paired": False, "local": True, "hooks": True})
        self.assertEqual(me(ip="127.0.0.2", Cookie=None), {"paired": False, "local": False})
        self.assertEqual(me(ip="127.0.0.2"), {"paired": True, "local": False, "hooks": True})

    def test_pairing_page_loads_unpaired(self):
        """One refused file, even one imported by an import, and the whole page stays blank."""
        todo, seen = ["/pair"], set()
        while todo:
            path = todo.pop()
            seen.add(path)
            status, text, _ = self.request("GET", path, ip="127.0.0.2", Cookie=None)
            self.assertEqual(status, 200, path)
            if path == "/pair":
                found = re.findall(r'<(?:link|script|img)[^>]*(?:src|href)="(/[^"]+)"', text.decode())
            elif path.endswith(".js"):
                found = ["/" + n for n in re.findall(r"""(?:from|import)\s*\(?['"]\./([^'"]+)""", text.decode())]
            else:
                found = []
            todo += set(found) - seen
        self.assertLessEqual({"/pair.js", "/common.js", "/pair.css"}, seen)

    def test_tailnet_address(self):
        ran = lambda out, code=0: mock.patch.object(controls.subprocess, "run", return_value=mock.Mock(stdout=out, returncode=code))
        with mock.patch.dict(os.environ, {"OFFICE_TAILNET": ""}):
            for out, want in (("100.101.2.3\n", "100.101.2.3"), ("0.0.0.0\n", None), ("192.168.1.2\n", None), ("", None)):
                with ran(out):
                    self.assertEqual(controls.tailnet_ip(), want, out)
        with mock.patch.dict(os.environ, {"OFFICE_TAILNET": "off"}), ran("100.101.2.3\n"):
            self.assertIsNone(controls.tailnet_ip())


if __name__ == "__main__":
    unittest.main()

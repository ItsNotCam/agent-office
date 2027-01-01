import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import unittest.mock

import test_controls
import test_hooks
from test_controls import controls, office
from test_transcripts import prompt, say, stamp

import asks
import caller
import talk

PNG = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg=="


def row(kind, content, **more):
    return {"type": kind, "timestamp": stamp(1), "message": {"role": kind, "content": content}, **more}


def use(name, args, id="t1"):
    return row("assistant", [{"type": "tool_use", "id": id, "name": name, "input": args}])


def got(content, made=None, id="t1", **more):
    return row("user", [{"type": "tool_result", "tool_use_id": id, "content": content, **more}], toolUseResult=made)


class EventTest(unittest.TestCase):
    def one(self, *rows):
        return [e for r in rows for e in talk.events(json.loads(json.dumps(r)), True)]

    def test_what_the_user_wrote(self):
        self.assertEqual(self.one(row("user", "Hi <b>")), [{"k": "user", "text": "Hi <b>"}])
        self.assertEqual(self.one(row("user", "<system-reminder>x\ny</system-reminder>\nHi")), [{"k": "user", "text": "Hi"}])
        self.assertEqual(self.one(row("user", "<command-message>office</command-message>\n<command-name>/office</command-name>\n<command-args>wait</command-args>")),
                         [{"k": "user", "text": "/office wait"}])
        self.assertEqual(self.one(row("user", "<command-name>/office</command-name>\n<command-args>wait</command-args>")), [{"k": "user", "text": "/office wait"}])
        queued = {"type": "attachment", "attachment": {"type": "queued_command", "prompt": "And this", "commandMode": "prompt", "origin": {"kind": "human"}}}
        self.assertEqual(self.one(queued), [{"k": "user", "text": "And this"}])
        queued["attachment"]["origin"] = {"kind": "coordinator"}
        self.assertEqual(self.one(queued), [{"k": "lead", "text": "And this"}])

    def test_what_they_did_not_write(self):
        for r in (row("user", "x", isMeta=True), row("user", "x", isCompactSummary=True), row("user", "x", isSidechain=True), row("user", "<local-command-stdout>x</local-command-stdout>"),
                  {"type": "attachment", "attachment": {"type": "queued_command", "prompt": "x", "commandMode": None, "origin": {"kind": "unclassified"}}}):
            self.assertEqual(self.one(r), [], r)
        self.assertEqual(self.one(row("user", "x", origin={"kind": "task-notification"})), [{"k": "news"}])

    def test_calls_and_results(self):
        made = {"structuredPatch": [{"oldStart": 4, "newStart": 4, "lines": [" a", "-b", "+c", "\\ No newline at end of file"]}]}
        call, result = self.one(use("Edit", {"file_path": "/x/a.py"}), got("ok", made))
        self.assertEqual((call["tool"], call["path"]), ("edit", "/x/a.py"))
        self.assertEqual(result["diff"], [{"t": "@", "s": "Line 4"}, {"t": " ", "s": "a", "o": 4, "n": 4}, {"t": "-", "s": "b", "o": 5}, {"t": "+", "s": "c", "n": 5}])
        self.assertEqual(self.one(got("no", is_error=True))[0], {"k": "result", "id": "t1", "ok": False, "output": "no"})
        long = self.one(got("x", {"stdout": "a" * 30_000 + "end", "stderr": ""}))[0]
        self.assertTrue(long["cut"] and long["output"].endswith("end") and len(long["output"]) < 21_000)

    def test_odd_rows_break_nothing(self):
        for r in ({}, {"type": "user"}, {"type": "user", "message": 5}, row("user", [5, None, {"type": "tool_result"}]), row("assistant", [{"type": "tool_use", "name": None, "input": "x"}]),
                  got([{"type": "image"}], {"structuredPatch": [5, {"lines": 3}]}), {"type": "attachment"}, {"type": "attachment", "attachment": {"type": "hook_additional_context", "content": 5}},
                  use("AskUserQuestion", {"questions": [5, {"question": "?", "options": [5]}]})):
            list(talk.events(r, True))
        self.assertEqual(talk.parse(b'{"type":"user"', 0, True), [])


class ChatTest(test_controls.Base):
    def get(self, path, **kw):
        status, body, headers = self.request("GET", path, **kw)
        return status, body, headers

    def piece(self, **more):
        return json.loads(self.get("/api/chat?id=s1" + "".join(f"&{k}={v}" for k, v in more.items()))[1])

    def test_pieces_fit_together(self):
        self.chat(prompt("first"), *(say(f"reply {i} " + "é" * 3000) for i in range(300)))
        self.live.tick()
        all_, part = [], self.piece()
        file, to = part["file"], part["to"]
        while True:
            all_ = part["events"] + all_
            if not part["more"]:
                break
            part = self.piece(before=part["from"], file=file)
        said = [e.get("md", "").split(" ")[1] for e in all_ if e["k"] == "say"]
        self.assertEqual(said, [str(i) for i in range(300)])
        self.assertEqual([e["text"] for e in all_ if e["k"] == "user"], ["Do the thing", "first"])
        path = self.office.file("s1")[0]
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(say("new")) + "\n" + '{"type":"assist')  # and half a line
        more = self.piece(after=to, file=file)
        self.assertEqual([e["md"] for e in more["events"] if e["k"] == "say"], ["new"])
        self.assertEqual(self.piece(after=more["to"], file=file)["events"], [])
        self.assertIn("from", self.piece(after=5, file="other"))  # another file: it starts over
        self.assertIn("from", self.piece(after=10 ** 12, file=file))

    def test_images(self):
        rows = [prompt(), got([{"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": PNG}}, {"type": "image", "source": {"type": "base64", "media_type": "image/svg+xml", "data": PNG}}])]
        self.chat(*rows)
        self.live.tick()
        e = self.piece()["events"][-1]
        self.assertEqual(e["images"], [{"n": 0, "w": 2, "h": 3}])  # never one that can hold a script
        status, body, headers = self.get(f"/api/chat/image?id=s1&at={e['o']}&n=0")
        self.assertEqual((status, body[:4], headers["Content-Type"]), (200, b"\x89PNG", "image/png"))
        for bad in (f"id=s1&at={e['o']}&n=1", f"id=s1&at={e['o'] + 1}&n=0", "id=zz&at=0&n=0", "id=../../x"):
            self.assertEqual(self.get("/api/chat/image?" + bad)[0], 404)

    def test_who_may_read(self):
        self.assertEqual(self.get("/api/chat?id=nope")[0], 404)
        self.assertEqual(self.get("/api/chat?id=s1", ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.get("/api/chat/image?id=s1", ip="127.0.0.2", Cookie=None)[0], 403)

    def test_notes_are_told_apart(self):
        self.note("one", aid="s1")
        self.note("two", aid="s1")
        self.chat(prompt(), {"type": "attachment", "attachment": {"type": "hook_additional_context", "content": [self.tool("s1")["additionalContext"] + "\nand a reminder"]}})
        self.live.tick()
        d = self.piece()
        self.assertEqual(d["events"][-1]["notes"], [n["n"] for n in d["notes"]])
        self.assertTrue(all(n["sent"] for n in d["notes"]))

    def test_long_notes_go_in_turns(self):
        for c in "abc":
            self.note(c * 4000)
        first = self.tool()["additionalContext"]
        self.assertEqual([c for c in "abc" if c * 4000 in first], ["a", "b"])
        self.assertIn("c" * 4000, self.tool()["additionalContext"])
        self.assertFalse(self.marker("a1"))


class AskTest(test_controls.Base):
    def hold(self, tool="Bash", args=None, aid="a1", **more):
        """The hook script waits in another thread. Returns the list its output goes in, and the request as the page has it."""
        before, out = {a["key"] for a in self.live.asks.of()}, []
        d = {"hook_event_name": "PermissionRequest", "session_id": "s1", "tool_name": tool, "tool_input": args or {"command": "make it", "description": "Make it"}, **more}
        if aid != "s1":
            d["agent_id"] = aid
        t = threading.Thread(target=lambda: out.append(self.run_hook(d, args=["hold"])[0]), daemon=True)
        t.start()
        end = time.monotonic() + 3
        while time.monotonic() < end:
            new = [a for a in self.live.asks.of() if a["key"] not in before]
            if new:
                return t, out, new[0]
            if out:
                break
            time.sleep(0.02)
        return t, out, None

    def decision(self, t, out):
        t.join(3)
        return json.loads(out[0])["hookSpecificOutput"]["decision"] if out and out[0] else None

    def test_allow_and_deny(self):
        for allow, want in ((True, {"behavior": "allow"}), (False, {"behavior": "deny", "message": asks.DENIED})):
            t, out, ask = self.hold()
            a = self.seen()
            self.assertEqual((a["asks"], a["state"], a["act"]), (1, "needs", "Needs your OK: Make it"))
            shown = json.loads(self.request("GET", "/api/chat?id=a1")[1])["asks"]
            self.assertEqual([(k["key"], k["text"], k["why"]) for k in shown], [(ask["key"], "make it", "Make it")])
            self.assertEqual([k["agent"] for k in json.loads(self.request("GET", "/api/chat?id=s1")[1])["asks"]], ["a1"])  # its lead shows it too
            self.assertEqual(self.control("answer", {"id": ask["key"], "allow": "yes"})[0], 400)
            self.assertEqual(self.control("answer", {"id": ask["key"], "allow": allow}), (200, {"ok": True}))
            self.assertEqual(self.decision(t, out), want)
            self.assertEqual(self.control("answer", {"id": ask["key"], "allow": True})[0], 400)  # once
            self.assertEqual(self.seen()["asks"], 0)

    def test_question(self):
        args = {"questions": [{"question": "Which?", "header": "W", "options": [{"label": "A", "description": "a"}, {"label": "B"}]}], "more": 1}
        t, out, ask = self.hold("AskUserQuestion", args)
        for bad in ({}, {"allow": True}, {"answers": {}}, {"answers": {"Which?": " "}}, {"answers": {"Which?": "A", "Other?": "B"}}, {"answers": {"Which?": ["A"]}}):
            self.assertEqual(self.control("answer", {"id": ask["key"], **bad})[0], 400, bad)
        self.assertEqual(self.control("answer", {"id": ask["key"], "answers": {"Which?": "B"}})[0], 200)
        self.assertEqual(self.decision(t, out), {"behavior": "allow", "updatedInput": {**args, "answers": {"Which?": "B"}}})

    def test_only_what_can_be_shown_whole(self):
        for tool, args in (("ExitPlanMode", {"plan": "x"}), ("Bash", {"command": "x" * 70_000}), ("AskUserQuestion", {"questions": [{"question": "a"}, 5]}),
                           ("AskUserQuestion", {"questions": [{"question": "a"}, {"question": "a"}]})):
            t, out, ask = self.hold(tool, args)
            self.assertIsNone(ask, tool)
            self.assertEqual(out, [""])

    def test_nothing_is_hidden(self):
        text = asks.shown("Bash", {"command": "ls \u202e; \x1b[8m rm\u200b", "description": "List", "dangerouslyDisableSandbox": True})["text"]
        self.assertEqual(text, "ls \\u202e; \\u001b[8m rm\\u200b\n\ndangerouslyDisableSandbox: true")
        self.assertIn("new_string:\na\nb", asks.shown("Edit", {"file_path": "/x", "new_string": "a\nb"})["text"])

    def test_answered_in_the_app(self):
        ours, theirs = socket.socketpair()
        got = []
        t = threading.Thread(target=lambda: got.append(self.live.asks.hold({"session_id": "s1", "tool_name": "Bash", "tool_input": {"command": "x"}}, ours)))
        t.start()
        time.sleep(0.1)
        self.assertEqual(len(self.live.asks.of("s1")), 1)
        theirs.close()  # Claude Code ends the script
        t.join(3)
        ours.close()
        self.assertEqual((got, self.live.asks.of()), ([None], []))

    def test_without_the_word_it_only_reports(self):
        out, took = self.run_hook({"hook_event_name": "PermissionRequest", "session_id": "s1", "tool_name": "Bash", "tool_input": {"command": "x"}})
        self.assertEqual((out, self.live.asks.of()), ("", []))
        self.assertLess(took, 1.5)

    def test_who_may(self):
        self.assertEqual(self.request("POST", "/api/hold", "{}")[0], 403)  # no token
        self.assertEqual(self.request("POST", "/api/hold", "{}", ip="127.0.0.2", X_Office_Token=self.token)[0], 403)
        t, out, ask = self.hold()
        for bad in ({"ip": "127.0.0.2", "Cookie": None}, {"Origin": "http://evil.example"}, {"X_Office": None}):
            self.assertEqual(self.control("answer", {"id": ask["key"], "allow": True}, **bad)[0], 403)
        self.assertEqual(self.control("answer", {"id": ask["key"], "allow": False}, Cookie=None)[0], 200)
        t.join(3)


class LinkTest(unittest.TestCase):
    def test_a_link_finds_its_file_and_line(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(f"{d}/repo/web")
            for name in ("web/a.js", "my notes.md", "odd:12"):
                open(f"{d}/repo/{name}", "w").close()
            at = lambda link: office.place(link, [f"{d}/gone", f"{d}/repo/web", f"{d}/repo"])
            full = f"{d}/repo/web/a.js"
            self.assertEqual(at("web/a.js"), (full, ""))
            self.assertEqual(at("a.js:42"), (full, ":42"))
            self.assertEqual(at("./web/a.js#L3-L9"), (full, ":3"))
            self.assertEqual(at(f"{full}:7:2"), (full, ":7"))
            self.assertEqual(at("my%20notes.md"), (f"{d}/repo/my notes.md", ""))
            self.assertEqual(at("odd:12"), (f"{d}/repo/odd:12", ""))
            for bad in ("web/b.js", "", None, "a\0b", ["a"]):
                self.assertIsNone(at(bad))


class PasteTest(test_controls.Base):
    PNG = b"\x89PNG\r\n\x1a\n" + bytes(40)

    def setUp(self):
        super().setUp()
        patch = unittest.mock.patch.object(office.PASTED, "folder", self.data + "/pasted")
        patch.start()
        self.addCleanup(patch.stop)

    def paste(self, raw=PNG, **kw):
        status, said, _ = self.request("POST", "/api/paste", raw, **kw)
        return status, json.loads(said)

    def test_a_picture_goes_with_a_message(self):
        status, said = self.paste()
        self.assertEqual(status, 200)
        name = said["name"]
        self.assertEqual(self.request("GET", f"/api/paste?n={name}")[:2], (200, self.PNG))
        for text in ("What is this?", ""):
            self.assertEqual(self.control("note", {"id": "a1", "text": text, "pictures": [name]})[0], 200)
            told = self.tool()["additionalContext"]
            self.assertTrue(told.endswith(f"Look at it with the Read tool:\n{self.data}/pasted/{name}"), told)
            note = json.loads(self.request("GET", "/api/chat?id=a1")[1])["notes"][-1]
            self.assertEqual((note["text"], note["pasted"]), (text, [name]))

    def test_what_is_turned_away(self):
        self.assertEqual(self.paste(b"<svg onload=alert(1)>")[0], 400)
        self.assertEqual(self.paste(Origin="http://evil.example")[0], 403)
        self.assertEqual(self.paste(ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.request("GET", "/api/paste?n=../token")[0], 404)
        self.assertEqual(self.control("note", {"id": "a1", "text": "hi", "pictures": ["../../token"]})[0], 400)
        self.assertEqual(self.control("note", {"id": "a1", "text": "", "pictures": []})[0], 400)

    def test_words_that_only_look_like_it_stay(self):
        for text in ("The user pasted a picture with this message.", "a\n\nThe user pasted a picture with this message. Look at it with the Read tool:\n/etc/passwd"):
            self.assertEqual(office.pasted.split(text), (text, []))
        names = [f"{i:016x}.png" for i in range(3)]
        self.assertEqual(office.pasted.split(office.PASTED.add("two\n\nlines", names)), ("two\n\nlines", names))


class CallerTest(test_controls.Base):
    def procs(self, chain, environ=b""):
        """A made-up /proc in which the last of `chain` holds the socket."""
        root = self.home + "/proc"
        os.makedirs(root + "/net", exist_ok=True)
        with open(root + "/net/tcp", "w") as f:
            f.write("sl local rem st\n 0: 0100007F:1234 0100007F:2242 01 0 0 0 0 0 777\n")
        up = 1
        for pid in chain:
            os.makedirs(f"{root}/{pid}/fd", exist_ok=True)
            with open(f"{root}/{pid}/stat", "w") as f:
                f.write(f"{pid} (a) b) S {up} 0")
            with open(f"{root}/{pid}/environ", "wb") as f:
                f.write(environ)
            up = pid
        os.symlink("socket:[777]", f"{root}/{chain[-1]}/fd/5")
        return root

    def test_an_agents_command(self):
        os.makedirs(self.home + "/.claude/sessions", exist_ok=True)
        with open(self.home + "/.claude/sessions/50.json", "w") as f:
            f.write("{}")
        self.assertTrue(caller.agent(0x1234, 0x2242, self.home, self.procs([50, 51, 52])))

    def test_an_agents_variable(self):
        self.assertTrue(caller.agent(0x1234, 0x2242, self.home, self.procs([60, 61], b"A=1\0CLAUDECODE=1\0")))

    def test_a_browser(self):
        proc = self.procs([70, 71], b"A=CLAUDECODE\0")
        self.assertFalse(caller.agent(0x1234, 0x2242, self.home, proc))
        self.assertFalse(caller.agent(0x9999, 0x2242, self.home, proc))

    def test_the_server_asks(self):
        with unittest.mock.patch.object(office.caller, "agent", return_value=True) as who:
            self.assertEqual(self.control("note", {"id": "a1", "text": "x"})[0], 200)
            who.assert_not_called()
            self.near.RequestHandlerClass.wary = True
            for what in ("note", "stop", "answer"):
                self.assertEqual(self.control(what, {"id": "a1", "text": "x", "allow": True})[0], 403)
        self.assertEqual(self.live.controls.notes("a1")[-1]["n"], 1)


class WakeTest(test_controls.Base):
    def asleep(self):
        chats = [{"id": "s1", "agents": [{"id": "s1", "can": True, "state": "idle"}]}]
        self.steer.ring(chats, self.at)
        return chats[0]["agents"][0]["way"]

    def bell(self):
        path = self.data + "/wake/s1"
        if os.path.exists(path):
            os.remove(path)
            return True

    def test_twice_and_then_it_waits(self):
        self.at = controls.now_ms()
        self.assertEqual(self.asleep(), "turn")  # nothing listens
        self.steer.listens = lambda _: True
        self.assertEqual(self.asleep(), "wake")
        self.assertIsNone(self.bell())  # nothing to say
        self.steer.note("s1", "hi")
        self.assertEqual((self.asleep(), self.bell()), ("wake", True))
        self.assertEqual((self.asleep(), self.bell()), ("wake", None))
        self.at += controls.AGAIN
        self.assertEqual((self.asleep(), self.bell()), ("wake", True))
        self.at += controls.AGAIN
        self.assertEqual((self.asleep(), self.bell()), ("turn", None))  # it could go on for ever
        self.steer.note("s1", "hello?")
        self.assertEqual((self.asleep(), self.bell()), ("wake", True))

    def test_a_one_off_command_is_left_alone(self):
        script = "import subprocess, sys; sys.exit(subprocess.run([sys.executable, '-I', '-S', sys.argv[1], sys.argv[2]], stdin=sys.stdin).returncode)"
        env = {"PATH": "/usr/bin:/bin", "HOME": self.home, "OFFICE_PORT": str(self.port), "OFFICE_DATA": self.data}
        for word, event in (("wait", "Stop"), ("hold", "PermissionRequest")):
            d = json.dumps({"hook_event_name": event, "session_id": "s1", "tool_name": "Bash", "tool_input": {"command": "ls"}}).encode()
            run = lambda *args, **kw: subprocess.run([sys.executable, "-c", script, test_hooks.HOOK, word, *args], input=d, env=env, capture_output=True, **kw)
            self.assertEqual(run("-p", "Say hi", timeout=5).stdout, b"")
            for stays in ([], ["-p", "--input-format", "stream-json"], ["-p", "--input-format=stream-json"]):
                with self.assertRaises(subprocess.TimeoutExpired):
                    run(*stays, timeout=1)

    def test_the_script(self):
        out, d = [], {"hook_event_name": "Stop", "session_id": "s1"}
        run = lambda: out.append(self.run_hook(d, args=["wait"], code=True))
        first = threading.Thread(target=run)
        first.start()
        self.until(lambda: self.steer.listens("s1"))
        with open(self.data + "/listening/s1") as f:
            before = f.read()
        second = threading.Thread(target=run)
        second.start()

        def replaced():
            with open(self.data + "/listening/s1") as f:
                return f.read() != before
        self.until(replaced)
        first.join(3)
        self.assertEqual(out, [(0, "")])  # the next turn has its own
        self.at = controls.now_ms()
        self.steer.note("s1", "hi")
        self.asleep()
        second.join(3)
        self.assertEqual(out[1][0], 2)
        self.assertIn("office_who", out[1][1])
        self.assertNotIn("hi\n", out[1][1])
        self.assertEqual((os.listdir(self.data + "/listening"), os.listdir(self.data + "/wake")), ([], []))

    def test_one_that_leaves_lets_the_next_one_stay(self):
        """The old one is slow between seeing that the file is its own and removing it: the new one's must still be there after."""
        with open(test_hooks.HOOK) as f:
            hook = f.read()
        slow = self.data + "/slow.py"
        with open(slow, "w") as f:
            f.write(hook.replace("os.remove(ear)", "open(DATA + '/leaving', 'w').close(), time.sleep(1), os.remove(ear)"))
        env = {"PATH": "/usr/bin:/bin", "HOME": self.home, "OFFICE_PORT": str(self.port), "OFFICE_DATA": self.data}
        d = json.dumps({"session_id": "s1", "hook_event_name": "Stop"}).encode()

        def start(*command):
            p = subprocess.Popen([sys.executable, *command], stdin=subprocess.PIPE, env=env)
            self.addCleanup(p.wait)
            self.addCleanup(p.kill)
            p.stdin.write(d)
            p.stdin.close()
            return p
        claude = start("-c", "import subprocess, sys; subprocess.run([sys.executable, '-I', '-S', sys.argv[1], 'wait'], stdin=sys.stdin)", slow)
        self.until(lambda: self.steer.listens("s1"))
        claude.kill()
        self.until(lambda: os.path.exists(self.data + "/leaving"))
        new = start("-I", "-S", test_hooks.HOOK, "wait")
        with self.assertRaises(subprocess.TimeoutExpired):
            new.wait(2.5)
        self.assertTrue(self.steer.listens("s1"))

    def until(self, ready):
        end = time.monotonic() + 3
        while time.monotonic() < end:
            try:
                if ready():
                    return
            except OSError:
                pass
            time.sleep(0.02)
        self.fail("never happened")


if __name__ == "__main__":
    unittest.main()

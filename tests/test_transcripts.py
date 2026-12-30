import json
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import kin
import transcripts as T

NOW = 1_800_000_000_000
REPO = "/home/x/src/agent-office"


def stamp(ago=0):
    from datetime import datetime, timezone
    return datetime.fromtimestamp((NOW - ago * 1000) / 1000, timezone.utc).isoformat().replace("+00:00", "Z")


def use(name, args=None, id="t1", ago=0, **more):
    return {"type": "assistant", "timestamp": stamp(ago), "message": {"stop_reason": "tool_use", "content": [
        {"type": "tool_use", "id": id, "name": name, "input": args or {}}]}, **more}


def result(id="t1", ago=0, error=False):
    return {"type": "user", "timestamp": stamp(ago), "message": {"content": [{"type": "tool_result", "tool_use_id": id, "is_error": error}]}}


def prompt(text="Do the thing", ago=60, **more):
    return {"type": "user", "timestamp": stamp(ago), "message": {"content": text}, **more}


def say(text="All done", ago=0, stop="end_turn", **more):
    return {"type": "assistant", "timestamp": stamp(ago), "message": {"stop_reason": stop, "content": [{"type": "text", "text": text}]}, **more}


def plan(**args):
    return use("mcp__ccd_turn__update_plan", args, id="p")


class Case(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = self.tmp.name
        self.proc = self.home + "/proc"
        self.covers = [("repo", REPO)]
        self.office = T.Office(self.home, lambda: self.covers, self.proc)
        self.session("s1", pid=11)

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, path, text, mode="w"):
        path = os.path.join(self.home, path)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, mode) as f:
            f.write(text)
        return path

    def session(self, sid, pid, status="busy", cwd=REPO, running=True, started=0, **more):
        self.write(f".claude/sessions/{pid}.json", json.dumps({"pid": pid, "procStart": "77", "sessionId": sid, "cwd": cwd, "status": status,
                                                              "name": "Build it", "updatedAt": 1, "startedAt": started, **more}))
        if running:
            self.write(f"proc/{pid}/stat", f"{pid} (claude) S " + "0 " * 18 + "77 0")

    def chat(self, *rows, sid="s1", folder=None, mode="a"):
        p = self.write(f".claude/projects/{folder or T.slug(REPO)}/{sid}.jsonl", "".join(json.dumps(r) + "\n" for r in rows), mode)
        os.utime(p, (NOW / 1000, NOW / 1000))

    def sub(self, aid, *rows, meta=None, sid="s1"):
        base = f".claude/projects/{T.slug(REPO)}/{sid}/subagents/agent-{aid}"
        self.write(base + ".jsonl", "".join(json.dumps(r) + "\n" for r in rows), "a")
        if meta is not None:
            self.write(base + ".meta.json", json.dumps(meta))

    def app(self, key, sid, start=None, settings=".config", **more):
        return self.write(f"{settings}/Claude/claude-code-sessions/a/b/local_{key}.json", json.dumps({
            "sessionId": f"local_{key}", "cliSessionId": sid, "title": key.title(), "spawnedFrom": start and {"sessionId": f"local_{start}"}, **more}))

    def look(self, aid=None, later=0):
        chats = self.office.poll(NOW + later * 1000)
        agents = {a["id"]: a for c in chats for a in c["agents"]}
        return agents.get(aid) if aid else agents


class TranscriptTest(Case):
    def test_chat_steps_follow_its_task_list(self):
        items = [{"content": c, "status": s} for c, s in (("One", "in_progress"), ("Two", "pending"), ("Three", "pending"))]
        self.chat(prompt(), plan(items=items))
        self.assertEqual([s["s"] for s in self.look("s1")["steps"]], ["now", "wait", "wait"])
        self.chat(plan(advance=True))
        self.assertEqual([s["s"] for s in self.look("s1")["steps"]], ["done", "now", "wait"])
        self.chat(plan(done=[2], start=3))
        self.assertEqual([s["s"] for s in self.look("s1")["steps"]], ["done", "done", "now"])
        self.chat(result("p"), say())
        self.assertEqual(self.look("s1")["done"], 3)

    def test_current_action_and_states(self):
        self.chat(prompt(), use("Bash", {"description": "Run the tests"}))
        a = self.look("s1")
        self.assertEqual((a["state"], a["act"]), ("working", "Run the tests"))
        self.chat(result())
        self.assertEqual(self.look("s1")["state"], "thinking")
        self.chat(use("AskUserQuestion", {"questions": [{"question": "Which one?"}]}, id="q"))
        a = self.look("s1")
        self.assertEqual((a["state"], a["act"]), ("needs", "Which one?"))

    def test_long_command_is_working_but_silence_is_quiet(self):
        self.chat(prompt(ago=900), use("Bash", {"description": "Long build"}, ago=800))
        self.assertEqual(self.look("s1")["state"], "working")
        self.chat(result(ago=700))
        self.assertEqual(self.look("s1")["state"], "quiet")

    def test_half_written_lines_and_files_are_retried(self):
        self.chat(prompt())
        line = json.dumps(use("Bash", {"description": "Later"}))
        path = f".claude/projects/{T.slug(REPO)}/s1.jsonl"
        self.write(path, line[:40], "a")
        self.write(".claude/sessions/99.json", '{"pid": 9')
        self.assertEqual(self.look("s1")["state"], "thinking")
        self.write(path, line[40:] + "\nnot json\n", "a")
        self.assertEqual(self.look("s1")["act"], "Later")

    def test_only_rows_that_say_something_are_read(self):
        path = f".claude/projects/{T.slug(REPO)}/s1.jsonl"
        self.chat(prompt(), {"type": "file-history-snapshot"}, {"type": "custom-title", "customTitle": "Shop fix"})
        self.write(path, json.dumps(say("Done"), separators=(",", ":")) + "\n", "a")  # as Claude Code writes it
        with mock.patch.object(T.json, "loads", wraps=json.loads) as loads:
            tail = T.Tail(os.path.join(self.home, path), T.Log(True))
            tail.poll()
        self.assertEqual((loads.call_count, tail.log.title, tail.log.say, tail.pos), (3, "Shop fix", "Done", os.path.getsize(tail.path)))

    def test_subagent_life(self):
        meta = {"agentType": "general-purpose", "description": "Check links"}
        self.chat(prompt(), use("Agent", {"description": "Check links"}))
        self.sub("a1", prompt(isSidechain=True), use("Read", {"file_path": "/x/y.md"}, isSidechain=True), meta=meta)
        a = self.look("a1")
        self.assertEqual((a["title"], a["state"], a["act"], a["steps"]), ("Check links", "working", "Reading y.md", []))
        self.sub("a1", result(), use("SubagentHandback", {"report": "Two dead links"}, id="h"), result("h"), meta={**meta, "finished": True})
        self.assertEqual(self.look("a1")["state"], "done")
        self.assertEqual(self.office.detail("a1")["report"], "Two dead links")
        self.sub("a1", prompt("One more thing", ago=0))  # resumed
        self.assertEqual(self.look("a1")["state"], "thinking")

    def test_story(self):
        self.chat(prompt("Fix the push. Then test it", ago=90),
                  say("I'll read it **first**:", stop="tool_use"), use("Read", {"file_path": REPO + "/push.py"}, id="r"), result("r"),
                  say("Found it.", stop="tool_use"), use("Edit", {"file_path": REPO + "/push.py"}, id="e"), result("e"),
                  use("Edit", {"file_path": REPO + "/no.py"}, id="f"), result("f", error=True),
                  use("Bash", {"command": "cat > notes.md <<'E'\ncat > fake.md\nE"}, id="c", cwd=REPO), result("c"))
        self.look()
        d = self.office.detail("s1")
        self.assertEqual([c["head"] for c in d["story"]], ["I'll read it first.", "Found it."])
        self.assertEqual((d["story"][1]["sum"], d["story"][1]["bad"]), ("Changed push.py, notes.md", 1))
        self.assertEqual([f["name"] for f in d["files"]], ["notes.md", "push.py"])

    def test_story_of_a_quiet_agent(self):
        rows = [r for k in range(6) for r in (use("Read", {"file_path": f"/r/f{k}.py"}, id=f"r{k}"), result(f"r{k}"))]
        self.chat(prompt(), *rows, use("Edit", {"file_path": "/r/f1.py"}, id="e"), result("e"))
        self.look()
        self.assertEqual([c["head"] for c in self.office.detail("s1")["story"]], ["Looked at f0.py, f1.py, f2.py and 3 more", "Changed f1.py"])

    def test_commands_in_plain_words(self):
        for cmd, words in {"cd /x && python3 -I - <<'E'\nimport os\nE": "Running a Python script", "ssh -o BatchMode=yes me@box 'ls'": "Working on box",
                           "A=1; cat src/a.py | head": "Looking at a.py", "git -C /x commit -m hi": "Running git commit", "git status": "Checking git",
                           "npm run test": "Running the tests", "sleep 5": "Waiting", "": "Running a command", "$PY x": "Running a command"}.items():
            self.assertEqual(T.story.command(cmd)[1], words, cmd)

    def test_only_files_that_are_sure(self):
        for cmd, files in {"cat > a.txt <<E\nx\nE": ["/w/a.txt"], "cd sub && cat > a.txt": ["/w/a.txt"], "cd /a; cd /b; cat > c": [], "ssh box 'cat > /etc/x'": [],
                           "sed -i 's/a/b/' /q/x.py": ["/q/x.py"], "sed -n 5p x.py": [], "ls > /dev/null; cat > $OUT": []}.items():
            self.assertEqual(T.story.written(cmd, "/w"), files, cmd)

    def test_subagent_steps_come_from_its_own_file(self):
        self.chat(prompt())
        self.sub("a1", prompt(), use("mcp__office__office_steps", {"steps": ["A", "B", "C"]}, id="o"), result("o"), meta={})
        self.sub("a1", use("mcp__office__office_steps", {"done": 2}, id="o2"), result("o2"))
        a = self.look("a1")
        self.assertEqual(([s["s"] for s in a["steps"]], a["done"]), (["done", "done", "now"], 2))

    def test_failed_stopped_and_waiting_subagents(self):
        self.chat(prompt())
        self.sub("err", prompt(), say("API Error: overloaded", stop="stop_sequence", isApiErrorMessage=True), meta={"finished": True})
        self.sub("int", prompt(), use("Bash"), prompt("[Request interrupted by user]"), meta={"agentType": "x"})
        self.sub("bg", prompt(), say("Started it"), meta={"agentType": "x"})
        self.sub("nometa", prompt("Old style helper"), say("Report"))
        s = {k: v["state"] for k, v in self.look().items()}
        self.assertEqual((s["err"], s["int"], s["bg"], s["nometa"]), ("failed", "stopped", "waiting", "done"))

    def test_crash_and_restart(self):
        self.chat(prompt(), use("Bash"))
        self.sub("a1", prompt(ago=50), use("Bash", ago=40), meta={"agentType": "x"})
        self.assertEqual(self.look("a1")["state"], "working")
        self.session("s1", pid=11, started=NOW)  # the chat came back in a new process, the helper did not
        self.assertEqual(self.look("a1")["state"], "failed")
        os.remove(self.home + "/proc/11/stat")
        self.assertEqual(self.look("s1")["state"], "closed")

    def test_reused_process_id_is_not_alive(self):
        self.chat(prompt(), use("Bash"))
        self.write("proc/11/stat", "11 (other) S " + "0 " * 18 + "999 0")
        self.assertEqual(self.look("s1")["state"], "closed")

    def test_what_a_helper_was_asked_to_do(self):
        self.assertEqual(T.about("# Job\nFix the **login** bug in `auth.py`.\nKeep it small.\n\n## Files\n- a"), "Fix the login bug in auth.py. Keep it small.")
        first = "Paint the five finished runs, twice each, and commit the pictures when they are done."
        self.assertEqual(T.about(first + " " + "Then a very long second sentence " * 12), first)
        self.assertEqual(len(T.about("word " * 200)), 280)
        self.assertEqual(T.about(""), "")

    def test_a_chat_can_say_what_it_waits_for(self):
        self.session("s1", pid=11, status="idle")
        self.chat(prompt(), say(ago=30))
        at = NOW - 40_000
        self.office.waits = lambda: {"s1": ("the index", at)}
        a = self.look("s1")
        self.assertEqual((a["state"], a["act"], a["since"]), ("waiting", "Waiting: the index", at))
        self.session("s1", pid=11)  # busy again, but no new turn in the transcript yet
        self.chat(use("Bash", {"description": "Look"}, ago=20))
        self.assertEqual(self.look("s1")["act"], "Look")
        self.chat(result(ago=15), prompt("<task-notification>", ago=10), say(ago=5))
        self.session("s1", pid=11, status="idle")
        self.assertEqual(self.look("s1")["state"], "idle")

    def test_a_chat_left_alone_goes_dormant(self):
        self.session("s1", pid=11, status="idle")
        self.chat(prompt(ago=900), say(ago=T.DORMANT / 1000 - 5))
        self.assertEqual(self.look("s1")["state"], "idle")
        self.office.poll(NOW + 6000)
        self.assertEqual(self.office.poll(NOW + 6000)[0]["state"], "dormant")
        self.office.waits = lambda: {"s1": ("the index", NOW)}  # it's waiting for something, so it isn't left alone
        self.assertEqual(self.office.poll(NOW + 6000)[0]["state"], "waiting")
        self.office.waits = dict
        self.session("s1", pid=11)
        self.chat(prompt("More", ago=0))
        self.assertEqual(self.look("s1")["state"], "thinking")

    def test_a_chat_can_be_told_to_go_dormant(self):
        self.chat(prompt(ago=30), use("Bash", {"description": "Look"}, ago=20))
        self.office.rests = lambda: {"s1": NOW - 15_000}
        self.assertEqual(self.look("s1")["state"], "working")  # not in the middle of its turn
        self.chat(result(ago=12), say(ago=10))
        self.session("s1", pid=11, status="idle")
        self.assertEqual(self.look("s1")["state"], "dormant")
        self.office.waits = lambda: {"s1": ("the index", NOW - 20_000)}
        self.assertEqual(self.look("s1")["state"], "dormant")
        self.office.waits = lambda: {"s1": ("the index", NOW - 11_000)}  # said later, so it counts
        self.assertEqual(self.look("s1")["state"], "waiting")
        self.office.waits = dict
        self.chat(prompt("More", ago=5), say(ago=1))
        self.assertEqual(self.look("s1")["state"], "idle")  # its next turn woke it
        self.office.rests = lambda: {"s1": NOW}
        self.sub("a1", prompt(), use("Bash"), meta={"agentType": "x"})
        self.assertEqual(self.look("s1")["state"], "waiting")  # a subagent is still at work

    def test_idle_chat_waits_for_helpers(self):
        self.session("s1", pid=11, status="idle")
        self.chat(prompt(), say())
        self.assertEqual(self.look("s1")["state"], "idle")
        self.sub("a1", prompt(), use("Bash"), meta={"agentType": "x"})
        a = self.look("s1")
        self.assertEqual((a["state"], a["act"]), ("waiting", "Waiting for 1 subagent"))

    def test_open_prompt_shows_without_hooks(self):
        self.chat(prompt(), use("Bash", {"description": "Install it"}))
        self.session("s1", pid=11, status="waiting")
        a = self.look("s1")
        self.assertEqual((a["state"], a["act"]), ("needs", "Needs your OK: Install it"))
        self.session("s1", pid=11)
        self.assertEqual(self.look("s1")["state"], "working")

    def test_open_prompt_without_hooks_finds_the_one_asking(self):
        self.chat(prompt(), use("Agent", {"description": "a task"}, id="h"))
        self.sub("a1", prompt(), use("Bash", {"description": "Install it"}, id="b"), meta={})
        self.sub("a2", prompt(), use("Read", {"file_path": "/x"}, id="r"), result("r"), meta={})
        self.session("s1", pid=11, status="waiting")
        got = self.look()
        self.assertEqual((got["a1"]["state"], got["a1"]["act"]), ("needs", "Needs your OK: Install it"))
        self.assertNotIn("needs", (got["s1"]["state"], got["a2"]["state"]))
        self.sub("a2", use("Bash", {"description": "Run it"}, id="c"))  # now it could be either
        got = self.look()
        self.assertEqual((got["s1"]["state"], got["s1"]["act"]), ("needs", "Needs your OK in the chat"))
        self.sub("a1", result("b"))
        self.sub("a2", result("c"))  # both answered, and the session file is a moment behind
        self.assertNotIn("needs", [x["state"] for x in self.look().values()])

    def test_only_covered_chats_show(self):
        self.chat(prompt())
        self.chat(prompt(), sid="other", folder="-home-x-secret")
        self.chat(prompt(), sid="sibling", folder=T.slug(REPO) + "-two")
        self.chat(prompt(), sid="tree", folder=T.slug(REPO) + "--claude-worktrees-fix")
        self.assertEqual(set(self.look()), {"s1", "tree"})
        self.covers.append(("chat", "other"))
        self.assertIn("other", self.look())
        self.covers += [("left", "other"), ("left", "s1")]  # left out, whether its folder is covered or the chat itself
        self.assertEqual(set(self.look()), {"tree"})
        del self.covers[-2:]
        self.assertEqual(set(self.look()), {"s1", "tree", "other"})

    def test_a_chat_knows_its_page_in_the_app(self):
        self.chat(prompt())
        self.chat(prompt(), sid="terminal")
        self.covers = [("chat", "s1"), ("chat", "terminal")]
        self.app("mine", "s1")
        self.assertEqual({c["id"]: c["app"] for c in self.office.poll(NOW)}, {"s1": "local_mine", "terminal": None})

    def test_the_replies_the_app_offers_last_until_something_is_said(self):
        def box(after, *labels):
            return {"afterUuid": after, "ask": "Commit it?", "actions": [{"label": x} for x in labels]}
        self.session("s1", 41, "idle")
        self.chat(prompt(), {**say("Commit it?"), "uuid": "r1"})
        self.covers = [("chat", "s1")]
        self.app("mine", "s1")
        self.assertEqual(self.look("s1")["offer"]["replies"], [])
        os.utime(self.app("mine", "s1", answerBox=box("r1", "Commit", " Not  yet ", "")), (1, 1))  # a moment later, sooner than it's read again
        self.assertEqual(self.look("s1", 1)["offer"], {"after": "r1", "ask": "Commit it?", "replies": ["Commit", "Not yet"]})
        self.assertEqual([self.look("s1", 1)[k] for k in ("state", "act")], ["needs", "Commit it?"])
        self.chat({**prompt("no"), "uuid": "u2"}, {**say("Fine."), "uuid": "r2"})
        self.assertIsNone(self.look("s1", 2)["offer"])
        for odd in ("x", {}, {"actions": [3, {"label": 4}], "afterUuid": "r2"}, {"actions": None}):
            self.assertEqual(kin.offer(odd), {})

    def test_a_reply_that_ends_on_a_question_needs_you(self):
        self.session("s1", 41, "idle")
        self.chat(prompt(), {**say("I found **two** ways. Is A right?\n\nWant me to add `it` to [pcg](x.md)?"), "uuid": "r1"})
        asked = self.look("s1")
        self.assertEqual((asked["state"], asked["act"], asked["offer"]), ("needs", "Want me to add it to pcg?", {"after": "r1", "ask": "Want me to add it to pcg?", "replies": []}))
        self.assertEqual(self.look("s1", 3600)["state"], "needs")  # however long it takes
        self.chat({**prompt("yes"), "uuid": "u2"})
        self.assertIsNone(self.look("s1")["offer"])
        for text in ("Why? Because it was late.", "Done.", "", "> Is it?", "```\nx ?\n```"):
            self.assertEqual(T.question(text), "", text)
        self.assertEqual(T.question("- Fixed. **Push it now?**"), "Push it now?")

    def test_subchats_follow_their_parent(self):
        self.covers = [("chat", "mum")]
        for sid in ("mum", "kid", "baby", "stranger"):
            self.chat(prompt(), sid=sid, folder="-elsewhere")
        self.app("mum", "mum")
        self.app("kid", "kid", "mum")
        self.app("baby", "baby", "kid")
        self.app("stranger", "stranger")
        self.write(".config/Claude/claude-code-sessions/a/b/local_torn.json", '{"sessionId": "lo')
        self.assertEqual(set(self.look()), {"mum", "kid", "baby"})
        chats = {c["id"]: c["from"] for c in self.office.poll(NOW)}
        self.assertEqual(chats, {"mum": None, "kid": {"id": "mum", "title": "Mum"}, "baby": {"id": "kid", "title": "Kid"}})
        self.covers = [("chat", "mum"), ("left", "kid")]
        self.assertEqual(set(self.look()), {"mum"})
        self.covers = [("left", "mum"), ("chat", "kid")]
        self.assertEqual(set(self.look()), {"kid", "baby"})

    def test_chats_the_app_archived_or_deleted_are_gone(self):
        for settings in (".config", "c/Users/me/AppData/Roaming"):  # the second is an app in Windows, seen from WSL
            with self.subTest(settings):
                self.tearDown()
                self.setUp()
                self.write("proc/mounts", f"C:\\134 {self.home}/c 9p rw 0 0\n")
                everyone = {"paused", "older", "archived", "busy", "deleted", "terminal"}
                for sid in everyone:
                    self.chat(prompt(entrypoint="cli" if sid == "terminal" else "claude-desktop"), sid=sid)
                self.session("busy", pid=12)
                self.assertEqual(set(self.look()), everyone)  # nothing is known about the app yet
                self.write(f"{settings}/Claude/claude-code-sessions/a/b/local_torn.json", '{"sessionId": "lo')
                self.app("paused", "paused", settings=settings, isArchived=False, priorRemoteCliSessionIds=["older"])
                self.app("busy", "busy", settings=settings, isArchived=True)
                archived = self.app("archived", "archived", settings=settings, isArchived=True)
                self.assertEqual(set(self.look(later=20)), everyone - {"archived"})  # one can't be read, and may be the deleted one
                with mock.patch.object(T, "Tail", side_effect=AssertionError("it read a chat again")):
                    self.look(later=21)
                self.app("torn", "another", settings=settings)
                self.assertEqual(set(self.look(later=40)), {"paused", "older", "busy", "terminal"})
                self.app("archived", "archived", settings=settings, isArchived=False)
                os.utime(archived, (1, 1))
                self.assertIn("archived", self.look(later=60))
                os.remove(archived)
                os.remove(self.proc + "/12/stat")
                self.assertEqual(set(self.look(later=80)), {"paused", "older", "terminal"})

    def test_a_loop_of_parents_ends(self):
        self.chat(prompt())
        self.app("one", "s1", "two")
        self.app("two", "s2", "one", priorCliSessionIds=["s0"])
        self.assertEqual(set(self.look()), {"s1"})
        self.assertEqual((list(self.office.kin.above("s1")), self.office.kin.parent("s0")["id"]), (["s2"], "s1"))

    def test_chats_nested_by_hand(self):
        links = {"kid": "mum", "baby": "kid"}
        self.office.kin.links = lambda: links
        self.covers = [("chat", "mum")]
        for sid in ("mum", "kid", "baby", "stranger"):
            self.chat(prompt(f"I am {sid}"), sid=sid, folder="-elsewhere")
        parents = lambda: {c["id"]: c["from"] for c in self.office.poll(NOW)}
        self.assertEqual(parents(), {"mum": None, "kid": {"id": "mum", "title": "I am mum"}, "baby": {"id": "kid", "title": "I am kid"}})
        self.covers = [("chat", "mum"), ("left", "kid")]
        self.assertEqual(set(self.look()), {"mum"})
        self.covers = [("left", "mum"), ("chat", "kid")]
        self.assertEqual(parents(), {"kid": {"id": "mum", "title": "another chat"}, "baby": {"id": "kid", "title": "I am kid"}})
        links.clear()
        self.assertEqual(set(self.look()), {"kid"})

    def test_a_link_set_by_hand_wins_over_the_apps(self):
        links = {}
        self.office.kin.links = lambda: links
        self.covers = [("chat", sid) for sid in ("mum", "aunt", "kid", "terminal")]
        for _, sid in self.covers:
            self.chat(prompt(f"I am {sid}"), sid=sid)
        self.app("mum", "mum")
        self.app("aunt", "aunt", priorCliSessionIds=["aunt0"])
        self.app("kid", "kid", "mum", priorCliSessionIds=["kid0"])
        parent = lambda sid: {c["id"]: c["from"] for c in self.office.poll(NOW)}[sid]
        self.assertEqual(parent("kid"), {"id": "mum", "title": "Mum"})
        links["kid0"] = "aunt0"  # ids these chats had when they were nested
        self.assertEqual(parent("kid"), {"id": "aunt", "title": "Aunt"})
        links["kid0"] = "terminal"  # not in the app
        self.assertEqual(parent("kid"), {"id": "terminal", "title": "I am terminal"})
        links["terminal"] = "mum"
        self.assertEqual(parent("terminal"), {"id": "mum", "title": "Mum"})
        self.assertEqual(list(self.office.kin.above("kid")), ["terminal", "mum"])
        links.clear()
        self.assertEqual((parent("kid"), parent("terminal")), ({"id": "mum", "title": "Mum"}, None))

    def test_forks_follow_the_chat_they_were_copied_from(self):
        own = lambda sid: prompt(f"I am {sid}", sessionId=sid)
        inside = {"type": "user", "timestamp": stamp(), "message": {"content": [{"type": "tool_result", "tool_use_id": "t", "content": "", "sessionId": "stranger"}]}}
        for sid, rows in {"mum": [own("mum")], "kid": [{"type": "mode"}, own("mum"), {"type": "mode"}, own("kid"), own("stranger")],
                          "baby": [own("mum"), own("kid"), own("baby")], "stranger": [inside, own("stranger")], "plain": [inside, own("plain")],
                          "orphan": [own("gone"), own("orphan")]}.items():
            self.chat(*rows, sid=sid, folder="-elsewhere")
        self.covers = [("chat", "mum"), ("chat", "plain"), ("chat", "orphan")]
        parents = {c["id"]: c["from"] and c["from"]["id"] for c in self.office.poll(NOW)}
        self.assertEqual(parents, {"mum": None, "kid": "mum", "baby": "kid", "plain": None, "orphan": "gone"})
        self.covers = [("repo", "/elsewhere"), ("left", "mum")]
        self.assertEqual(set(self.look()), {"stranger", "plain", "orphan"})

    def test_a_fork_is_read_until_its_own_first_entry_and_no_more(self):
        kin = self.office.kin
        look = lambda later: (kin.look(NOW + later * 1000), kin.parent("kid"))[1]
        self.chat(prompt(sessionId="gran"), prompt(sessionId="mum"), sid="kid")
        self.assertIsNone(look(0))
        path, line = f".claude/projects/{T.slug(REPO)}/kid.jsonl", json.dumps(prompt(sessionId="kid")) + "\n"
        self.write(path, line[:-9], "a")
        self.assertIsNone(look(10))
        self.write(path, line[-9:], "a")
        self.assertEqual(look(20), {"id": "mum", "title": ""})
        with mock.patch.object(kin, "read_head") as read:
            self.assertEqual(look(30), {"id": "mum", "title": ""})
            read.assert_not_called()

    def test_which_parent_wins(self):
        links, kin = {}, self.office.kin
        kin.links = lambda: links
        look = lambda later: (kin.look(NOW + later * 1000), (kin.parent("kid") or {}).get("id"))[1]
        self.chat(prompt(sessionId="copied"), prompt(sessionId="kid"), sid="kid")
        self.app("mum", "mum")
        self.app("aunt", "aunt")
        self.app("kid", "kid")
        self.assertEqual(look(0), "copied")
        self.app("kid", "kid", forkedFromSessionId="local_mum")
        self.assertEqual(look(20), "mum")
        self.app("kid", "kid", "aunt", forkedFromSessionId="local_mum")
        self.assertEqual(look(40), "aunt")
        links["kid"] = "hand"
        self.assertEqual(look(60), "hand")

    def test_a_replaced_transcript_keeps_the_fork_link(self):
        self.chat(prompt(sessionId="mum"), prompt(sessionId="old"), sid="old")
        self.chat(prompt(sessionId="mum"), prompt(sessionId="old"), prompt(sessionId="new"), sid="new")
        self.app("kid", "new", priorCliSessionIds=["old"])
        self.office.kin.look(NOW)
        self.assertEqual(self.office.kin.parent("new"), {"id": "mum", "title": ""})

    def test_moved_and_replaced_transcripts(self):
        self.covers.append(("chat", "s1"))
        self.chat(prompt(), use("Bash", {"description": "Before"}), folder="old")
        self.assertEqual(self.look("s1")["act"], "Before")
        os.remove(self.home + "/.claude/projects/old/s1.jsonl")
        self.chat(prompt(), use("Bash", {"description": "After"}))
        a = self.look("s1")
        self.assertEqual((a["act"], a["calls"]), ("After", 1))

    def test_model_and_effort_come_from_the_latest_reply(self):
        def reply(model, effort=None):
            row = say("Hm", **({"effort": effort} if effort else {}))
            row["message"]["model"] = model
            return row

        def shown(aid):
            a = self.look(aid)
            return a["model"], a["model_name"], a["effort"]
        self.chat(prompt())
        self.assertEqual(shown("s1"), ("", "", ""))
        self.chat(reply("claude-opus-5-6", "xhigh"))
        self.assertEqual(shown("s1"), ("claude-opus-5-6", "Opus 5.6", "xhigh"))
        self.chat(reply("claude-sonnet-5-6", "low"), reply("<synthetic>"), {**reply("claude-opus-5-6"), "isApiErrorMessage": True})
        self.assertEqual(shown("s1"), ("claude-sonnet-5-6", "Sonnet 5.6", "low"))
        self.chat(reply("claude-haiku-4-5-20251001"))  # no effort recorded, so none shown
        self.assertEqual(shown("s1"), ("claude-haiku-4-5-20251001", "Haiku 4.5", ""))
        self.sub("a1", prompt(), meta={"model": "sonnet", "effort": "medium"})  # an alias stands in until the first reply
        self.assertEqual(shown("a1"), ("sonnet", "sonnet", "medium"))
        self.sub("a1", reply("claude-opus-5-5"), meta={"model": "sonnet", "effort": "medium", "finished": True})
        self.assertEqual(shown("a1"), ("claude-opus-5-5", "Opus 5.5", ""))

    def test_model_names(self):
        for model, name in (("claude-fable-6", "Fable 6"), ("claude-opus-4-20250514", "Opus 4"), ("claude-opus-5-6[1m]", "Opus 5.6"),
                            ("claude-3-5-sonnet-20241022", "claude-3-5-sonnet-20241022"), ("my-own/model:7b", "my-own/model:7b")):
            self.assertEqual(T.model_name(model), name)


class PlaceTest(Case):
    """Repos here are made-up .git folders, the way git lays them out."""

    def setUp(self):
        super().setUp()
        self.shop = self.home + "/src/shop"
        self.head("src/shop/.git", "main")

    def head(self, git, branch, at=NOW - 3600_000):
        path = self.write(git + "/HEAD", (branch if len(branch) == 40 else f"ref: refs/heads/{branch}") + "\n")
        os.utime(path, (at / 1000, at / 1000))

    def tree(self, path, branch):
        """A linked worktree of the shop repo."""
        name = os.path.basename(path)
        self.head(f"src/shop/.git/worktrees/{name}", branch)
        self.write(f"src/shop/.git/worktrees/{name}/commondir", "../..\n")
        self.write(path + "/.git", f"gitdir: {self.shop}/.git/worktrees/{name}\n")
        return os.path.join(self.home, path)

    def gone(self, path):
        shutil.rmtree(os.path.join(self.home, path))
        shutil.rmtree(f"{self.shop}/.git/worktrees/{os.path.basename(path)}")

    def place(self, aid="s1", later=0):
        w = self.look(aid, later)["where"]
        return w and (w["repo"], w["branch"], w["worktree"])

    def restart(self):
        places, homes, guessed = self.office.places, self.office.homes, self.office.guessed
        self.office = T.Office(self.home, lambda: self.covers, self.proc)
        self.office.places, self.office.homes = json.loads(json.dumps([places, homes]))
        self.office.guessed = guessed

    def homes(self, later=0):
        """Chat id -> the repo it's shown under."""
        return {c["id"]: c["home"]["repo"] for c in self.office.poll(NOW + later * 1000)}

    def test_main_folder_and_linked_worktree(self):
        os.makedirs(self.shop + "/web/css")
        self.chat(prompt(cwd=self.shop + "/web/css"))
        self.assertEqual(self.look("s1")["where"], {"repo": "shop", "branch": "main", "worktree": None, "path": self.shop})
        far = self.tree("src/shop-fix", "fix/the-till")
        self.sub("a1", prompt(cwd=far), meta={})
        self.sub("a2", prompt(cwd=self.tree("src/shop/.claude/worktrees/agent-a2", "worktree-agent-a2")), meta={})
        self.assertEqual(self.look("a1")["where"], {"repo": "shop", "branch": "fix/the-till", "worktree": "shop-fix", "path": far})
        self.assertEqual(self.place("a2"), ("shop", "worktree-agent-a2", "agent-a2"))

    def test_detached_bare_and_broken(self):
        self.head("src/shop/.git", "0123456789abcdef0123456789abcdef01234567")
        self.chat(prompt(cwd=self.shop))
        self.assertEqual(self.place(), ("shop", "0123456", None))
        self.write("src/api.git/worktrees/api/commondir", "../..")
        self.head("src/api.git/worktrees/api", "dev")
        self.write("src/api-dev/.git", "gitdir: ../api.git/worktrees/api")  # git can write these relative
        self.sub("bare", prompt(cwd=self.home + "/src/api-dev"), meta={})
        self.write("src/odd/.git", "gitdir: /nowhere")
        self.sub("odd", prompt(cwd=self.home + "/src/odd"), meta={})
        self.assertEqual((self.place("bare"), self.place("odd")), (("api", "dev", "api-dev"), None))

    def test_no_repo_means_no_label(self):
        os.makedirs(self.home + "/notes")
        self.chat(prompt(cwd=self.home + "/notes"), use("Bash", {"command": "ls"}))
        self.assertIsNone(self.look("s1")["where"])
        self.chat(use("Read", {"file_path": self.shop + "/a.py"}))  # its reads are all there is to go on
        self.assertEqual(self.place(), ("shop", "main", None))

    def test_worktree_it_only_reaches_with_cd_or_edits(self):
        far = self.tree("src/shop-fix", "fix")
        self.head("src/other/.git", "main")
        go = lambda path: use("Bash", {"command": f"cd {path} && make"})
        self.chat(prompt(cwd=self.shop))
        self.sub("a1", prompt(cwd=self.shop), go("../shop-fix"), meta={})
        self.sub("a2", prompt(cwd=self.shop), *[use("Edit", {"file_path": far + "/till.py"})] * 2, meta={})
        self.assertEqual((self.place("a1"), self.place("a2")), (("shop", "main", None), ("shop", "fix", "shop-fix")))
        self.sub("a1", go(f'"{far}"'))
        self.assertEqual(self.place("a1"), ("shop", "fix", "shop-fix"))
        self.sub("a1", go(self.shop), *[use("Read", {"file_path": self.home + "/src/other/a"})] * 9, go("../other"), go("/tmp"))  # quick looks
        self.assertEqual(self.place("a1"), ("shop", "fix", "shop-fix"))
        self.sub("a1", *[go("../other")] * 6)
        self.assertEqual(self.place("a1"), ("other", "main", None))

    def test_entering_a_worktree_shows_at_once(self):
        self.chat(prompt(cwd=self.shop), *[use("Edit", {"file_path": self.shop + "/a"})] * 9)
        self.assertEqual(self.place(), ("shop", "main", None))
        far = self.tree("src/shop/.claude/worktrees/till", "till")
        self.chat(use("EnterWorktree", cwd=self.shop), prompt("Go on", cwd=far))
        self.assertEqual(self.place(later=1), ("shop", "till", "till"))

    def test_branch_switch_shows_while_working_but_not_after(self):
        self.chat(prompt(cwd=self.shop))
        self.sub("a1", prompt(cwd=self.shop), meta={})
        self.assertEqual(self.place("a1"), ("shop", "main", None))
        self.head("src/shop/.git", "next")
        self.assertEqual(self.place("a1", 1), ("shop", "next", None))
        self.sub("a1", say("Done", cwd=self.shop), meta={"finished": True})
        self.assertEqual(self.look("a1", 2)["state"], "done")
        self.head("src/shop/.git", "later", at=NOW + 3000)
        self.assertEqual((self.place("a1", 4), self.place("s1", 4)), (("shop", "next", None), ("shop", "later", None)))
        self.restart()
        self.assertEqual((self.place("a1", 5), self.place("s1", 5)), (("shop", "next", None), ("shop", "later", None)))

    def test_removed_worktree_keeps_its_label(self):
        far = self.tree("src/shop-fix", "fix")
        self.chat(prompt(cwd=self.shop))
        self.sub("a1", prompt(cwd=far), meta={})
        self.assertEqual(self.place("a1"), ("shop", "fix", "shop-fix"))
        self.gone("src/shop-fix")
        self.assertEqual(self.place("a1", 5), ("shop", "fix", "shop-fix"))  # still working
        self.restart()
        self.sub("a1", say("Done", cwd=far), meta={"finished": True})
        self.assertEqual(self.place("a1", 9), ("shop", "fix", "shop-fix"))

    def test_agents_that_left_before_anyone_looked(self):
        far = self.shop + "/.claude/worktrees/agent-a1"
        self.chat(prompt(cwd=self.shop))
        self.sub("a1", prompt(cwd=far), say(), meta={"finished": True, "worktreePath": far, "worktreeBranch": "worktree-agent-a1"})
        self.sub("a2", prompt(cwd=self.shop), *[use("Edit", {"file_path": self.home + "/src/shop-gone/a"})] * 2, say(), result(), meta={"finished": True})
        self.sub("a3", prompt(cwd=self.shop), say(), meta={"finished": True})
        self.assertEqual((self.place("a1"), self.place("a2")), (("shop", "worktree-agent-a1", "agent-a1"), None))  # a2's worktree is anyone's guess
        self.assertEqual(self.place("a3"), ("shop", "main", None))

    def test_branch_switched_before_anyone_looked(self):
        self.chat(prompt(cwd=self.shop))
        self.sub("a1", prompt(cwd=self.shop), say(), meta={"finished": True})
        self.head("src/shop/.git", "later", at=NOW + 60_000)
        self.assertEqual(self.place("a1"), ("shop", None, None))  # no history to tell
        self.restart()
        self.office.places = {}
        when = lambda sec, what: f"{'0' * 40} {'1' * 40} A B <a@b.c> {NOW // 1000 + sec} -0500\t{what}\n"
        self.write("src/shop/.git/logs/HEAD", when(-900, "commit (initial): x") + when(-600, "checkout: moving from old to till") +
                   when(50, "checkout: moving from till to main") + when(60, "checkout: moving from main to later"))
        self.assertEqual((self.place("a1"), self.place("s1")), (("shop", "till", None), ("shop", "later", None)))
        self.restart()
        self.office.places = {}
        self.write("src/shop/.git/logs/HEAD", when(50, "clone: from x") + when(60, "checkout: moving from main to later"))
        self.assertEqual(self.place("a1"), ("shop", None, None))  # this copy is newer than the agent

    def test_network_drives_are_left_alone(self):
        self.chat(prompt(cwd=self.shop))
        with mock.patch.object(T.repos, "far", return_value=(self.home + "/src/",)), mock.patch.object(T.repos, "climb") as climb:
            self.assertIsNone(self.look("s1")["where"])
        climb.assert_not_called()

    def test_home_is_the_main_folder_of_the_repo_it_started_in(self):
        os.makedirs(self.shop + "/web/css")
        self.head("src/other/.git", "main")
        starts = {"top": self.shop, "sub": self.shop + "/web/css", "inside": self.tree("src/shop/.claude/worktrees/till", "till"), "outside": self.tree("src/shop-fix", "fix"),
                  "removed": self.shop + "/.claude/worktrees/gone", "deleted": self.shop + "/old/pages"}
        for sid, cwd in starts.items():
            self.chat(prompt(cwd=cwd), *[use("Edit", {"file_path": self.home + "/src/other/a"})] * 20, sid=sid)
        self.assertEqual({c["id"]: c["home"] for c in self.office.poll(NOW)}, dict.fromkeys(starts, {"key": self.shop, "repo": "shop"}))

    def test_a_repo_reached_through_a_link_is_the_same_one(self):
        os.symlink(self.home + "/src", self.home + "/code")
        for sid, cwd in {"s1": self.shop, "linked": self.home + "/code/shop"}.items():
            self.chat(prompt(cwd=cwd), sid=sid)
        self.assertEqual({c["id"]: c["home"] for c in self.office.poll(NOW)}, dict.fromkeys(("s1", "linked"), {"key": self.shop, "repo": "shop"}))

    def test_home_of_a_bare_repo(self):
        for bare, folder in (("api.git", "api-dev"), ("site/.bare", "site/dev")):
            self.write(f"src/{bare}/worktrees/dev/commondir", "../..")
            self.head(f"src/{bare}/worktrees/dev", "dev")
            self.write(f"src/{folder}/.git", f"gitdir: {self.home}/src/{bare}/worktrees/dev")
            self.chat(prompt(cwd=f"{self.home}/src/{folder}"), sid=folder.replace("/", "-"))
        self.assertEqual({c["home"]["key"]: c["home"]["repo"] for c in self.office.poll(NOW)}, {self.home + "/src/api.git": "api", self.home + "/src/site": "site"})

    def test_a_chat_that_started_outside_a_repo_waits_elsewhere_for_its_first_one(self):
        self.head("src/other/.git", "main")
        os.makedirs(self.home + "/notes")
        self.chat(prompt(cwd=self.home + "/notes"), use("Read", {"file_path": self.home + "/src/other/a"}))
        self.assertEqual(self.office.poll(NOW)[0]["home"], T.ELSEWHERE)  # a look at a file isn't work
        self.chat(use("EnterWorktree"), use("Bash", {"command": f"cd {self.shop} && make"}), use("EnterWorktree"), *[use("Edit", {"file_path": f"{self.home}/src/other/{n}/a"}) for n in range(80)])
        self.assertEqual(self.homes(1), {"s1": "shop"})

    def test_a_home_never_changes(self):
        self.chat(prompt(cwd=self.shop))
        self.assertEqual((self.homes(), self.office.settled), ({"s1": "shop"}, {"s1"}))
        self.office.settled.clear()
        self.head("src/other/.git", "main")
        self.chat(prompt("New", cwd=self.home + "/src/other"), mode="w")
        shutil.rmtree(self.shop)
        self.assertEqual(self.homes(9), {"s1": "shop"})
        self.restart()
        self.assertEqual((self.homes(20), self.office.settled), ({"s1": "shop"}, set()))
        self.app("s1", "s2", priorCliSessionIds=["s1"])  # resumed under a new id
        self.chat(prompt(cwd=self.home + "/src/other"), sid="s2")
        self.assertEqual(self.homes(30)["s2"], "shop")

    def test_a_guessed_home_changes_once_the_chat_moves_to_a_repo(self):
        self.head("src/other/.git", "main")
        os.makedirs(self.home + "/notes")
        self.chat(prompt(cwd=self.home + "/notes"), use("Bash", {"command": f"cd {self.shop} && ls"}))
        self.assertEqual((self.homes(), self.office.guessed), ({"s1": "shop"}, {"s1"}))
        self.restart()
        self.office.settled.clear()
        self.assertEqual((self.homes(9), self.office.settled), ({"s1": "shop"}, set()))
        self.chat(prompt(cwd=self.home + "/src/other"))
        self.assertEqual((self.homes(18), self.office.guessed, self.office.settled), ({"s1": "other"}, set(), {"s1"}))
        self.chat(prompt(cwd=self.shop))
        self.assertEqual(self.homes(27), {"s1": "other"})

    def test_a_family_has_one_home(self):
        links = {"kid": "mum", "baby": "kid"}
        self.office.kin.links = lambda: links
        self.head("src/other/.git", "main")
        os.makedirs(self.home + "/notes")
        self.chat(prompt(cwd=self.home + "/notes"), sid="mum")
        self.chat(prompt(cwd=self.shop), sid="kid")
        self.chat(prompt(cwd=self.home + "/src/other"), sid="baby")
        self.assertEqual(self.homes(), dict.fromkeys(("mum", "kid", "baby"), "Elsewhere"))
        self.chat(use("Bash", {"command": "cd ../src/other; ls"}), sid="mum")
        self.assertEqual(self.homes(1), dict.fromkeys(("mum", "kid", "baby"), "other"))
        self.covers = [("left", "mum"), ("chat", "kid")]
        self.assertEqual(self.homes(2), {"kid": "other", "baby": "other"})  # her home is still known
        links.clear()
        self.covers = [("repo", REPO)]
        self.assertEqual(self.homes(9), {"mum": "other", "kid": "shop", "baby": "other"})

    def test_repos_with_one_name_say_which_is_which(self):
        self.head("work/shop/.git", "main")
        self.chat(prompt(cwd=self.shop))
        self.assertEqual(self.homes(), {"s1": "shop"})
        self.chat(prompt(cwd=self.home + "/work/shop"), sid="s2")
        self.assertEqual(self.homes(1), {"s1": "shop (src)", "s2": "shop (work)"})
        self.assertEqual({h["repo"] for h in self.office.homes.values()}, {"shop"})

    def test_a_repo_that_left_keeps_its_chats_out(self):
        self.head("src/other/.git", "main")
        self.office.kin.links = lambda: {"kid": "s1"}
        self.covers = [("repo", self.home + "/src")]  # covered through a folder above it
        for n, (sid, cwd) in enumerate({"s1": self.shop, "tree": self.tree("src/shop-fix", "fix"), "kid": self.home + "/src/other", "other": self.home + "/src/other"}.items()):
            self.session(sid, pid=20 + n, cwd=cwd, updatedAt=2)  # newer than the one every test starts with
            self.chat(prompt(cwd=cwd), sid=sid, folder=T.slug(cwd))
        self.assertEqual(self.homes(), {"s1": "shop", "tree": "shop", "kid": "shop", "other": "other"})
        self.covers.append(("away", self.shop))
        self.assertEqual(self.homes(1), {"other": "other"})
        self.session("new", pid=30, cwd=self.shop)
        self.chat(prompt(cwd=self.shop), sid="new", folder=T.slug(self.shop))
        self.assertEqual((self.homes(2), set(self.office.chats)), ({"other": "other"}, {"other"}))
        links = self.office.kin.links
        self.restart()
        self.office.kin.links = links
        self.assertEqual(self.homes(3), {"other": "other"})

    def test_a_chat_added_by_itself_shows_though_its_repo_left(self):
        self.office.kin.links = lambda: {"kid": "s1", "baby": "kid"}
        for sid in ("s1", "kid", "baby", "s2"):
            self.chat(prompt(cwd=self.shop), sid=sid)
        self.covers += [("away", self.shop), ("chat", "s1")]
        self.assertEqual(set(self.homes()), {"s1", "kid", "baby"})
        self.covers.append(("left", "kid"))
        self.assertEqual(set(self.homes(1)), {"s1"})

    def test_a_chat_whose_first_repo_has_left_goes_with_its_nested_ones(self):
        os.makedirs(self.home + "/notes")
        self.head("src/other/.git", "main")
        self.office.kin.links = lambda: {"kid": "s1"}
        self.covers.append(("away", self.shop))
        self.chat(prompt(cwd=self.home + "/notes"))
        self.chat(prompt(cwd=self.home + "/src/other"), sid="kid")
        self.assertEqual(self.homes(), {"s1": "Elsewhere", "kid": "Elsewhere"})
        self.chat(use("Bash", {"command": f"cd {self.shop}; ls"}))
        self.assertEqual((self.homes(1), self.office.chats), ({}, {}))


if __name__ == "__main__":
    unittest.main()

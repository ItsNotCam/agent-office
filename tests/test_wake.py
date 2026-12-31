import contextlib
import io
import json
import os
import sqlite3
import tempfile
import threading
import time
import types
import unittest
from unittest import mock

import test_controls as controls_case
import transcripts
import wake
from test_hooks import office
from test_transcripts import NOW, prompt, say, use

SID = "0f0f0f0f-1111-2222-3333-444444444444"


class WakerTest(unittest.TestCase):
    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.folder = os.path.join(home.name, "repo")
        os.makedirs(self.folder)
        project = os.path.join(home.name, transcripts.slug(self.folder))
        os.makedirs(project)
        self.path = os.path.join(project, SID + ".jsonl")
        self.row({"type": "user", "cwd": self.folder})
        self.calls, self.said, self.writes = [], f"backgrounded · {SID[:8]}\n", True
        db = office.open_db(os.path.join(home.name, "data"))
        self.addCleanup(db.close)
        self.waker = wake.Waker(db, program=lambda: "claude", run=self.run_claude, wait=0.2)

    def row(self, row):
        with open(self.path, "a") as f:
            f.write(json.dumps(row, separators=(",", ":")) + "\n")

    def run_claude(self, args, folder):
        self.calls.append((args[1:], folder))
        if self.writes and args[1] == "--bg":
            self.row({"type": "user"})
        return types.SimpleNamespace(returncode=0, stdout=self.said, stderr="")

    def wake(self, running=False):
        return self.waker.wake(SID, self.path, "-go on", lambda: running)

    def test_resumes_in_the_chats_folder_with_the_message(self):
        self.assertIsNone(self.wake())
        self.assertEqual(self.calls, [(["--bg", "--resume", SID, "--", "-go on"], self.folder)])

    def test_a_running_chat_is_left_alone(self):
        self.assertIsNotNone(self.wake(running=True))
        self.assertEqual(self.calls, [])

    def test_a_copy_is_stopped(self):
        self.said = "backgrounded · abcdef01\n"
        self.assertIn("already running", self.wake())
        self.assertEqual(self.calls[-1][0], ["stop", "abcdef01"])

    def test_one_that_never_gets_the_message_is_stopped(self):
        self.writes = False
        self.assertEqual(self.wake(), wake.STUCK)
        self.assertEqual(self.calls[-1][0], ["stop", SID[:8]])

    def test_a_folder_that_has_gone(self):
        os.rmdir(self.folder)
        self.assertIn("gone", self.wake())


class PageTest(controls_case.Base):
    """A message to a chat with no program starts it, in place of a note."""

    def setUp(self):
        super().setUp()
        self.woken = []
        self.live.waker = types.SimpleNamespace(wake=lambda sid, path, text, running: self.woken.append((sid, text)))
        self.steer.wakes = True

    def test_stopped_chat(self):
        chats = [{"id": "s1", "state": "closed", "agents": [{"id": "s1", "state": "closed"}]}]
        self.steer.dress(chats, self.now)
        self.steer.ring(chats, self.now)
        self.assertEqual((chats[0]["agents"][0]["can"], chats[0]["agents"][0]["way"]), (False, "start"))
        self.live.chats = chats
        self.assertEqual(self.control("note", {"id": "s1", "text": "Go on"}), (200, {"ok": True}))
        self.assertEqual((self.woken, self.steer.notes("s1")), ([("s1", "Go on")], []))
        self.assertEqual(self.control("stop", {"id": "s1"})[0], 400)


class ReleaseTest(controls_case.Base):
    """The office stops a chat it started once that has finished, so that the Claude app can open it again."""

    def setUp(self):
        super().setUp()
        self.repo = os.path.join(self.home, "repo")
        os.makedirs(self.repo)
        self.covers.append(("repo", self.repo))
        self.calls, self.fails, self.stopping, self.hold = [], None, threading.Event(), None
        self.write_chat(prompt("Build it", ago=self.ago(60)), say("Built", ago=self.ago(50)))
        self.live.hook({"hook_event_name": "SessionStart", "session_id": SID})
        self.steer.wakes = True
        self.restart()
        self.live.tick()

    def restart(self):
        """The office as it is after a start: what it knows of the chats it woke comes from the database."""
        db = office.open_db(self.data)
        self.addCleanup(db.close)
        self.live.waker = self.waker = wake.Waker(db, program=lambda: "claude", run=self.run_claude, wait=0.5)
        self.office.released = self.waker.released

    @staticmethod
    def ago(seconds=0):
        """What the helpers for transcripts take, which count back from a set time, for so long before the real one."""
        return (NOW - time.time() * 1000) / 1000 + seconds

    def write_chat(self, *rows):
        self.chat(*[{**r, "cwd": self.repo} for r in rows], sid=SID, folder=transcripts.slug(self.repo))

    def program(self, status, pid=500, kind="bg", tasks=0, queued=0, unwatched=True):
        self.session(SID, pid, status, cwd=self.repo, kind=kind, unwatched=unwatched)
        self.write(f".claude/jobs/{SID[:8]}/state.json", json.dumps({"inFlight": {"tasks": tasks, "queued": queued}}))

    def end(self, pid=500):
        os.remove(f"{self.proc}/{pid}/stat")
        os.remove(f"{self.home}/.claude/sessions/{pid}.json")

    def run_claude(self, args, folder):
        self.calls.append(args[1:])
        if args[1] == "--bg":
            self.program("busy", pid=500 + len(self.calls))
            self.write_chat(prompt(args[-1], ago=self.ago()))
            return types.SimpleNamespace(returncode=0, stdout=f"backgrounded · {SID[:8]}\n", stderr="")
        self.stopping.set()
        if self.hold:
            self.hold.wait(5)
        if self.fails:
            return types.SimpleNamespace(returncode=1, stdout="", stderr=self.fails)
        self.end(self.pid())
        return types.SimpleNamespace(returncode=0, stdout=f"stopped {SID[:8]}\n", stderr="")

    def pid(self):
        return self.office.running()[SID]["pid"]

    def wake(self, text="Go on"):
        self.assertIsNone(self.live.start(SID, text))

    def finish(self, text="All done", **more):
        """The chat ends its turn."""
        self.write_chat(say(text, ago=self.ago(), uuid=f"r{len(self.calls)}"))
        self.program("idle", self.pid(), **more)

    def tick(self, hold=0):
        """One poll, after which any stop or start it began has ended too."""
        with mock.patch.object(wake, "HOLD", hold):
            self.live.tick()
        self.settle()
        return next(c for c in self.live.chats if c["id"] == SID)

    def settle(self):
        until = time.monotonic() + 5
        while (self.waker.busy or any(t.name.endswith("(late)") for t in threading.enumerate())) and time.monotonic() < until:
            time.sleep(0.01)
        self.assertEqual(self.waker.busy, {})

    def stops(self):
        return self.calls.count(["stop", SID[:8]])

    def looks(self):
        c = self.tick()
        return c["state"], c["agents"][0]["can"], c["agents"][0]["way"], c["reach"]

    def test_a_finished_chat_is_stopped_once_and_keeps_its_state(self):
        self.wake()
        self.finish()
        self.tick()
        self.assertEqual((self.stops(), SID in self.office.running()), (1, False))
        for _ in range(3):
            self.assertEqual(self.looks(), ("idle", False, "start", False))
        self.assertEqual(self.stops(), 1)

    def test_only_after_a_while(self):
        self.wake()
        self.finish()
        self.tick(hold=30_000)
        self.assertEqual(self.stops(), 0)
        self.waker.since[SID] -= 29_000
        self.tick(hold=30_000)
        self.assertEqual(self.stops(), 0)
        self.program("busy", self.pid())  # it carries on, so the time starts again
        self.tick(hold=30_000)
        self.program("idle", self.pid())
        self.tick(hold=30_000)
        self.assertEqual(self.stops(), 0)
        self.waker.since[SID] -= 30_000
        self.tick(hold=30_000)
        self.assertEqual(self.stops(), 1)

    def test_one_with_something_to_do_is_left_alone(self):
        self.wake()
        self.tick()  # still busy
        self.assertEqual(self.stops(), 0)
        self.program("idle", self.pid())  # not answered yet
        self.tick()
        self.assertEqual(self.stops(), 0)
        for more in ({"tasks": 1}, {"queued": 1}, {"unwatched": None}):  # a command, a subagent or a scheduled job, news it has yet to get, and a terminal it's open in
            self.finish(**more)
            self.tick()
            self.assertEqual(self.stops(), 0, more)
        self.finish()
        os.remove(f"{self.home}/.claude/jobs/{SID[:8]}/state.json")  # there's no telling
        self.tick()
        self.assertEqual(self.stops(), 0)
        self.program("shell", self.pid())
        self.tick()
        self.assertEqual(self.stops(), 0)
        self.finish()
        self.db.execute("insert into waits values (?, 'the server', ?)", (SID, int(time.time() * 1000) + 1000))
        self.db.commit()
        self.office.waits = lambda: office.waits(self.db)
        self.assertEqual((self.tick()["state"], self.stops()), ("waiting", 0))
        self.office.waits = dict
        self.tick()
        self.assertEqual(self.stops(), 1)

    def test_one_that_needs_an_answer_is_left_alone(self):
        self.wake()
        self.write_chat(use("AskUserQuestion", {"questions": [{"question": "Which one?"}]}, ago=self.ago()))
        self.program("waiting", self.pid())
        self.assertEqual((self.tick()["state"], self.stops()), ("needs", 0))
        self.program("idle", self.pid())
        self.assertEqual((self.tick()["state"], self.stops()), ("needs", 0))

    def test_one_with_a_message_to_come_is_left_alone(self):
        self.wake()
        self.finish()
        self.steer.note(SID, "One more thing")
        self.tick()
        self.assertEqual(self.stops(), 0)

    def test_a_question_it_ended_on_stays(self):
        self.wake()
        self.finish("Built it. Shall I ship it?")
        self.tick()
        c = self.tick()
        self.assertEqual((self.stops(), c["state"], c["agents"][0]["act"], c["agents"][0]["way"]), (1, "needs", "Shall I ship it?", "start"))
        self.assertEqual(self.control("note", {"id": SID, "text": "Yes"}), (200, {"ok": True}))
        self.assertEqual((self.calls[-1][-1], self.tick()["state"]), ("Yes", "thinking"))
        self.finish()
        self.assertEqual((self.tick()["state"], self.stops()), ("idle", 2))

    def test_what_the_user_started_is_never_stopped(self):
        self.program("idle", pid=700)  # `claude --bg` in a terminal
        self.tick()
        self.assertEqual(self.calls, [])
        self.end(700)
        self.wake()
        first = self.pid()
        self.finish()
        self.end(first)
        self.program("idle", pid=701)  # the one the office started ended, and the user started it again
        self.tick()
        self.tick()
        self.assertEqual((self.stops(), self.waker.woken), (0, {}))

    def test_opened_in_the_app_and_closed_there(self):
        self.wake()
        self.finish()
        self.tick()
        self.program("idle", pid=702, kind="interactive")
        self.tick()
        self.assertEqual(self.tick()["off"], False)
        self.end(702)
        self.assertEqual((self.tick()["state"], self.stops()), ("closed", 1))

    def test_one_that_ends_by_itself_is_closed(self):
        self.wake()
        self.end(self.pid())
        self.tick()
        self.assertEqual((self.tick()["state"], self.waker.woken, self.stops()), ("closed", {}, 0))

    def test_archived_in_the_app(self):
        self.wake()
        self.finish()
        self.app("mine", SID)
        self.tick()
        self.app("mine", SID, isArchived=True)
        self.office.kin.looked = None  # or it only looks again after a while
        self.live.tick()
        self.assertNotIn(SID, [c["id"] for c in self.live.chats])

    def test_a_failed_stop_is_logged_and_tried_again(self):
        self.wake()
        self.finish()
        self.fails = "No daemon"
        with contextlib.redirect_stdout(io.StringIO()) as said:
            self.assertEqual(self.looks()[0], "idle")
        self.assertIn(f"couldn't stop chat {SID[:8]}: No daemon", said.getvalue())
        self.assertEqual((self.stops(), self.waker.released()), (1, set()))  # so messages go to it as before
        self.fails = None
        self.tick()
        self.assertEqual((self.stops(), self.waker.released()), (2, {SID}))

    def test_a_message_sent_during_a_stop_starts_it_again(self):
        self.wake()
        self.finish()
        self.hold = threading.Event()
        with mock.patch.object(wake, "HOLD", 0):
            self.live.tick()
        self.assertTrue(self.stopping.wait(5))
        self.live.tick()
        threading.Timer(0.2, self.hold.set).start()
        self.assertEqual(self.control("note", {"id": SID, "text": "Wait, also this"}), (200, {"ok": True}))
        self.assertEqual(self.calls[-2:], [["stop", SID[:8]], ["--bg", "--resume", SID, "--", "Wait, also this"]])
        self.assertEqual((self.tick()["state"], self.stops()), ("thinking", 1))

    def test_a_note_left_just_before_a_stop_starts_it_again(self):
        self.wake()
        self.finish()
        self.tick()
        self.steer.note(SID, "One")  # the page still had it running
        self.steer.note(SID, "Two")
        self.tick()
        self.assertEqual(self.calls[-1][-1], "One\n\nTwo")
        self.assertTrue(all(n["sent"] for n in self.steer.notes(SID)))
        self.assertFalse(self.marker(SID))
        self.assertEqual((self.tick()["state"], len(self.calls)), ("thinking", 3))

    def test_a_note_that_cant_start_it_waits(self):
        self.wake()
        self.finish()
        self.tick()
        self.steer.note(SID, "One")
        with mock.patch.object(self.waker, "start", return_value="No room") as start, contextlib.redirect_stdout(io.StringIO()) as said:
            for _ in range(3):
                self.tick()
        self.assertEqual((start.call_count, self.steer.notes(SID)[0]["sent"], self.marker(SID)), (1, None, True))
        self.assertIn("No room", said.getvalue())

    def test_a_restart_forgets_nothing(self):
        self.wake()
        self.finish()
        self.restart()
        self.tick()
        self.assertEqual(self.stops(), 1)
        self.restart()
        self.assertEqual(self.looks()[0], "idle")
        self.assertEqual((self.stops(), wake.released(self.db)), (1, {SID}))

    def test_a_restart_halfway_through_a_stop(self):
        self.wake()
        self.finish()
        self.waker.mark(SID, 1)
        self.restart()
        self.tick()
        self.assertEqual((self.stops(), self.tick()["state"]), (1, "idle"))

    def test_a_locked_database_holds_nothing_up(self):
        other = sqlite3.connect(self.data + "/office.db")
        self.addCleanup(other.close)
        other.execute("begin immediate")
        self.waker.db.execute("pragma busy_timeout = 10")
        with contextlib.redirect_stdout(io.StringIO()) as said:
            self.wake()
        other.rollback()
        self.assertIn("locked", said.getvalue())
        self.assertFalse(self.waker.db.in_transaction)  # or nobody else could write from here on
        self.finish()
        self.tick()
        self.assertEqual(self.stops(), 1)


del controls_case.Base  # or its file's tests would run here too
if __name__ == "__main__":
    unittest.main()

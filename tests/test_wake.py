import json
import os
import tempfile
import types
import unittest

import test_controls as controls_case
import transcripts
import wake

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
        self.waker = wake.Waker(program=lambda: "claude", run=self.run_claude, wait=0.2)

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


del controls_case.Base  # or its file's tests would run here too
if __name__ == "__main__":
    unittest.main()

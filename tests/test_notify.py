import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

import test_transcripts as base

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import notify
import office

NOW, T = base.NOW, base.T
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
URL = "http://127.0.0.1:8770"
LINK = f'\n<a href="{URL}">Open the office</a>'
META = {"agentType": "general-purpose", "description": "Check links"}


class Case(base.Case):
    def setUp(self):
        super().setUp()
        self.sent, self.waits = [], {}
        self.office.waits = lambda: self.waits
        self.db = office.open_db(self.home + "/data")
        self.notifier = notify.Notifier(lambda: notify.settings(self.db), URL, self.sent.append)

    def tearDown(self):
        self.db.close()
        super().tearDown()

    def poll(self, *seconds):
        """Look at the office at each of these moments, counted from NOW."""
        for s in seconds:
            chats = self.office.poll(NOW + int(s * 1000))
            logs = {sid: c.log for sid, c in self.office.chats.items()}
            self.notifier.see(chats, NOW + int(s * 1000), logs, self.office.waits())

    def said(self):
        """(title, body without the link, urgency) of everything sent."""
        return [(a[-2], a[-1].removesuffix(LINK), a[4]) for a in self.sent]

    def working(self):
        self.chat(base.prompt(), base.use("Bash", {"description": "Run the tests"}))
        self.poll(0)

    def finish(self):
        self.chat(base.result(), base.say())
        self.session("s1", pid=11, status="idle")

    def helper(self, aid, description, finished=False):
        rows = [base.result(), base.say()] if finished else [base.prompt(isSidechain=True), base.use("Read", {"file_path": "/x/y.md"})]
        self.sub(aid, *rows, meta={**META, "description": description, "finished": finished})


class TurnTest(Case):
    def test_says_your_turn_once_when_a_chat_ends_its_turn(self):
        self.working()
        self.finish()
        self.poll(1, 2)
        self.assertEqual(self.sent, [])
        self.poll(4, 5, 30)
        self.assertEqual(self.sent, [["notify-send", "--app-name", "Agent Office", "--urgency", "normal", "--",
                                      "Build it", "Your turn" + LINK]])

    def test_says_nothing_when_the_turn_had_already_ended_at_the_first_look(self):
        self.chat(base.prompt(), base.say())
        self.session("s1", pid=11, status="idle")
        self.poll(0, 5, 20)
        self.assertEqual(self.sent, [])

    def test_says_nothing_when_the_user_interrupted_the_turn(self):
        self.working()
        self.chat(base.prompt("[Request interrupted by user]", ago=0))
        self.session("s1", pid=11, status="idle")
        self.poll(1, 5)
        self.assertEqual(self.sent, [])

    def test_says_nothing_when_the_chat_is_in_an_office_wait(self):
        self.working()
        self.waits["s1"] = ("the index", NOW)
        self.finish()
        self.poll(1, 5, 20)
        self.assertEqual(self.sent, [])

    def test_says_nothing_when_helpers_are_still_running(self):
        self.working()
        self.helper("a1", "Check links")
        self.finish()
        self.poll(1, 5, 20)
        self.assertEqual(self.sent, [])


class NeedsTest(Case):
    def ask(self, question, id):
        self.chat(base.use("AskUserQuestion", {"questions": [{"question": question}]}, id=id))

    def test_says_the_question_when_a_chat_asks_one(self):
        self.working()
        self.chat(base.result())
        self.ask("Which one?", "q")
        self.poll(1, 2, 30)
        self.assertEqual(self.said(), [("Build it", "Needs you: Which one?", "normal")])

    def test_says_what_needs_an_ok_when_a_permission_prompt_opens(self):
        self.working()
        self.office.inbox.append((NOW, {"hook_event_name": "PermissionRequest", "session_id": "s1", "tool_name": "Bash",
                                        "tool_input": {"description": "Run the tests"}}))
        self.session("s1", pid=11, status="waiting")
        self.poll(1, 2)
        self.assertEqual(self.said(), [("Build it", "Needs you: Run the tests", "normal")])

    def test_says_one_when_two_questions_come_within_ten_seconds(self):
        self.working()
        self.chat(base.result())
        self.ask("First?", "q1")
        self.poll(1)
        self.chat(base.result("q1"))
        self.ask("Second?", "q2")
        self.poll(6)
        self.assertEqual([b for _, b, _ in self.said()], ["Needs you: First?"])
        self.chat(base.result("q2"))
        self.ask("Third?", "q3")
        self.poll(12)
        self.assertEqual([b for _, b, _ in self.said()], ["Needs you: First?", "Needs you: Third?"])


class HelperTest(Case):
    def test_says_the_helper_at_low_urgency_when_it_finishes(self):
        self.working()
        self.helper("a1", "Check links")
        self.poll(1)
        self.helper("a1", "Check links", finished=True)
        self.poll(2, 3)
        self.assertEqual(self.sent, [])
        self.poll(6, 20)
        self.assertEqual(self.said(), [("Build it", "Subagent finished: Check links", "low")])

    def test_groups_them_when_several_finish_in_a_burst(self):
        self.working()
        for n in range(5):
            self.helper(f"a{n}", f"Job {n}")
        self.poll(1)
        for n in range(5):
            self.helper(f"a{n}", f"Job {n}", finished=True)
            self.poll(2 + n * 0.1)
        self.poll(6)
        (title, body, urgency), = self.said()
        self.assertEqual((title, urgency), ("Build it", "low"))
        self.assertRegex(body, r"^5 subagents finished: Job \d, Job \d, Job \d and 2 more$")

    def test_holds_the_next_group_when_the_last_was_under_ten_seconds_ago(self):
        self.working()
        self.helper("a1", "One")
        self.helper("a2", "Two")
        self.poll(1)
        self.helper("a1", "One", finished=True)
        self.poll(2, 5)
        self.helper("a2", "Two", finished=True)
        self.poll(6, 12)
        self.assertEqual([b for _, b, _ in self.said()], ["Subagent finished: One"])
        self.poll(15)
        self.assertEqual([b for _, b, _ in self.said()], ["Subagent finished: One", "Subagent finished: Two"])


class WaitTest(Case):
    def waiting(self):
        self.working()
        self.waits["s1"] = ("the index", NOW)
        self.finish()
        self.poll(1, 5)

    def test_says_done_waiting_when_a_background_task_starts_the_next_turn(self):
        self.waiting()
        self.chat(base.prompt("<task-notification><task-id>b1</task-id></task-notification>", ago=-20))
        self.session("s1", pid=11)
        self.poll(21, 22)
        self.assertEqual(self.said(), [("Build it", "Done waiting: the index", "normal")])

    def test_says_nothing_when_the_user_starts_the_next_turn(self):
        self.waiting()
        self.chat(base.prompt("How is it going?", ago=-20))
        self.session("s1", pid=11)
        self.poll(21, 22)
        self.assertEqual(self.sent, [])


class LiveTest(Case):
    def test_sends_from_the_poll_when_a_question_is_open(self):
        self.chat(base.prompt(), base.use("AskUserQuestion", {"questions": [{"question": "Which one?"}]}, id="q"))
        names = office.Names(self.db, [{"name": "Aki", "art": "aki"}])
        with mock.patch.object(office.time, "time", return_value=NOW / 1000):
            live = office.Live(self.office, names, "v1", notifier=self.notifier)
            live.tick()
            self.assertEqual(self.sent, [])  # open before anyone looked
            self.chat(base.result("q"), base.use("AskUserQuestion", {"questions": [{"question": "And now?"}]}, id="q2"))
            live.tick()
        self.assertEqual(self.said(), [("Build it", "Needs you: And now?", "normal")])


class OffTest(Case):
    def test_says_nothing_about_a_chat_when_it_has_left_the_office(self):
        self.working()
        self.helper("a1", "Check links")
        self.poll(1)
        self.helper("a1", "Check links", finished=True)
        self.poll(2)  # gathered, not yet said
        self.covers.append(("left", "s1"))
        self.finish()
        self.poll(6, 10, 20)
        self.assertEqual(self.sent, [])

    def test_says_nothing_when_notifications_are_off(self):
        notify.turn(self.db, "on", False)
        self.working()
        self.finish()
        self.poll(1, 5)
        self.assertEqual(self.sent, [])
        notify.turn(self.db, "on", True)  # what happened meanwhile is not said late
        self.poll(6, 20)
        self.assertEqual(self.sent, [])

    def test_says_only_the_other_kinds_when_one_kind_is_off(self):
        notify.turn(self.db, "turn", False)
        self.working()
        self.helper("a1", "Check links")
        self.poll(1)
        self.helper("a1", "Check links", finished=True)
        self.finish()
        self.poll(2, 6, 12)
        self.assertEqual([b for _, b, _ in self.said()], ["Subagent finished: Check links"])


class SendTest(unittest.TestCase):
    def test_passes_the_arguments_when_notify_send_is_there(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake, log = tmp + "/notify-send", tmp + "/log"
            with open(fake, "w") as f:
                f.write(f"#!{sys.executable}\nimport json, sys\njson.dump(sys.argv[1:], open({log!r}, 'w'))\n")
            os.chmod(fake, 0o755)
            notify.send(notify.command("-t", "a <b> & c", "low", URL, fake)).join(10)
            with open(log) as f:
                self.assertEqual(json.load(f), ["--app-name", "Agent Office", "--urgency", "low", "--", "-t",
                                                "a &lt;b&gt; &amp; c" + LINK])

    def test_stays_silent_when_notify_send_is_missing(self):
        out = io.StringIO()
        with contextlib.redirect_stderr(out):
            notify.send(["/nowhere/notify-send", "x"]).join(10)
        self.assertEqual(out.getvalue(), "")


class CliTest(unittest.TestCase):
    def setUp(self):
        load = importlib.machinery.SourceFileLoader("office_cli_notify", os.path.join(REPO, "bin/office"))
        self.cli = importlib.util.module_from_spec(importlib.util.spec_from_loader(load.name, load))
        load.exec_module(self.cli)
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        opened = office.open_db

        def open_db():
            db = opened(self.tmp.name)
            self.addCleanup(db.close)
            return db

        for patch in (mock.patch.object(self.cli.office, "open_db", open_db),
                      mock.patch.object(notify.shutil, "which", return_value="/usr/bin/notify-send")):
            patch.start()
            self.addCleanup(patch.stop)

    def run_cli(self, action, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            action(*args)
        return out.getvalue()

    def test_shows_each_setting_when_one_kind_is_turned_off(self):
        self.assertEqual(self.run_cli(self.cli.notifications, ["helper", "off"]),
                         "Notifications: on (turn on, needs on, helper off, wait on)\n")
        with mock.patch.object(self.cli, "running", return_value=False):
            self.assertIn("Notifications: on (turn on, needs on, helper off, wait on)\n", self.run_cli(self.cli.status))

    def test_shows_off_when_all_are_turned_off(self):
        self.assertEqual(self.run_cli(self.cli.notifications, ["off"]), "Notifications: off\n")
        self.assertEqual(self.run_cli(self.cli.notifications, []), "Notifications: off\n")

    def test_exits_with_the_help_when_the_kind_is_unknown(self):
        for args in (["sound", "off"], ["maybe"], ["turn", "off", "x"]):
            with self.assertRaises(SystemExit) as stop:
                self.cli.notifications(args)
            self.assertIn("office notify on|off", str(stop.exception.code), args)


if __name__ == "__main__":
    unittest.main()

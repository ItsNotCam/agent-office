import json
import os
import sqlite3
import unittest
from unittest import mock

import test_controls as base
from test_hooks import office
from test_transcripts import NOW, prompt, say, use

reports = office.reports


class ReadTest(unittest.TestCase):
    def test_only_a_text_that_opens_with_the_line_is_a_report(self):
        self.assertEqual(reports.read("Progress report 0a1b2c3d: partial\n\nTwo busy."), ("0a1b2c3d", False, "Two busy."))
        self.assertEqual(reports.read("**Progress report 0a1b2c3d: complete**\nAll in."), ("0a1b2c3d", True, "All in."))
        for text in ("Here it is. Progress report 0a1b2c3d: complete", "Progress report: complete", "Progress report 0a1b2c3d: soon", ""):
            self.assertIsNone(reports.read(text), text)

    def test_a_summary_opens_with_its_own_line(self):
        self.assertEqual(reports.read("Summary 0a1b2c3d: complete\n### Goal"), ("0a1b2c3d", True, "### Goal"))
        self.assertIsNone(reports.read("Summary: complete"))

    def test_an_address_is_a_plain_path(self):
        self.assertEqual(reports.address({"messagingSocketPath": "/run/user/1/cc/5.sock"}), "uds:/run/user/1/cc/5.sock")
        for bad in ({}, {"messagingSocketPath": "5.sock"}, {"messagingSocketPath": "/a b\nc"}):
            self.assertIsNone(reports.address(bad))


class SendTest(unittest.TestCase):
    def send(self, out="", **more):
        run = mock.Mock(return_value=mock.Mock(stdout=out), **more)
        with mock.patch.object(reports, "program", lambda: "/bin/claude"), mock.patch.object(reports.subprocess, "run", run), mock.patch.object(reports.os, "makedirs"):
            return reports.send("uds:/x.sock", "Hello", "/desk"), run

    def test_says_whether_it_was_passed_on(self):
        why, run = self.send(json.dumps({"result": "Sent."}))
        self.assertIsNone(why)
        self.assertIn('"uds:/x.sock"', run.call_args.kwargs["input"])
        self.assertIn("no such session", self.send(json.dumps({"result": "There is no such session"}))[0])
        self.assertTrue(self.send(json.dumps({"result": "sent", "is_error": True}))[0])
        self.assertTrue(self.send("not json")[0])
        self.assertIn("too long", self.send(side_effect=reports.subprocess.TimeoutExpired("claude", 1))[0])

    def test_without_the_command(self):
        with mock.patch.object(reports, "program", lambda: None):
            self.assertIn("wasn't found", reports.send("uds:/x", "Hello", "/desk"))


class ReportTest(base.Base):
    """A press of the button, to a report in the chat's transcript."""

    def setUp(self):
        super().setUp()
        self.sent, self.why = [], None
        db = office.open_db(self.data)
        self.addCleanup(db.close)
        self.live.reports = reports.Reports(db, self.data, lambda *a: self.sent.append(a) or self.why)
        self.session("s1", pid=11, messagingSocketPath="/run/s1.sock")
        self.live.tick()

    def ask(self, sid="s1", kind="report", **change):
        status, text, _ = self.request("POST", "/api/" + kind, {"id": sid}, **change)
        for t in reports.threading.enumerate():
            if t.name.endswith("(go)"):
                t.join(5)
        self.live.tick()
        return status, json.loads(text)

    def asks(self):
        return next(c for c in self.live.chats if c["id"] == "s1")["asks"]

    def list(self, **change):
        status, text, _ = self.request("GET", "/api/reports?id=s1", **change)
        return json.loads(text) if status == 200 else status

    def code(self):
        return self.live.reports.rows("select code from reports order by n desc")[0][0]

    def test_a_first_report_is_replaced_by_the_full_one(self):
        self.assertIsNone(self.asks())
        self.assertEqual(self.ask(), (200, {"ok": True}))
        to, text, _ = self.sent[0]
        self.assertEqual(to, "uds:/run/s1.sock")
        self.assertIn(self.code(), text)
        self.assertEqual((self.asks()["state"], self.asks()["open"]), ("asked", True))
        self.chat(say(f"Progress report {self.code()}: partial\nOne busy"))
        self.live.tick()
        self.assertEqual([(r["state"], r["body"]) for r in self.list()], [("partial", "One busy")])
        self.chat(say(f"Progress report {self.code()}: complete\nAll fine"))
        self.live.tick()
        self.assertEqual([(r["state"], r["body"]) for r in self.list()], [("complete", "All fine")])
        self.assertFalse(self.asks()["open"])

    def test_a_second_press_while_one_is_on_its_way_asks_nothing(self):
        self.ask()
        self.assertEqual(self.ask()[0], 200)
        self.assertEqual(len(self.sent), 1)

    def test_a_summary_asks_only_the_chat_itself(self):
        self.assertEqual(self.ask(kind="summary"), (200, {"ok": True}))
        text = self.sent[0][1]
        self.assertIn(f"Summary {self.code()}: complete", text)
        self.assertNotIn("Ask every subagent", text)
        self.assertEqual((self.asks()["kind"], self.asks()["open"]), ("summary", True))
        self.ask()  # one thing at a time
        self.assertEqual(len(self.sent), 1)
        self.chat(say(f"Summary {self.code()}: complete\n### Goal & Context\nA shop"))
        self.live.tick()
        self.assertEqual([(r["kind"], r["state"], r["body"]) for r in self.list()], [("summary", "complete", "### Goal & Context\nA shop")])
        self.assertEqual(self.ask(kind="summary", ip="127.0.0.2", Cookie=None)[0], 403)

    def test_reports_from_before_summaries_are_kept(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("create table reports (n integer primary key autoincrement, chat text, code text, at int, state text, why text, body text, got int)")
        db.execute("insert into reports (chat, code, at, state, body) values ('s1', 'x', 1, 'complete', 'Fine')")
        self.assertEqual([(r["kind"], r["body"]) for r in reports.Reports(db, self.data).list("s1", NOW)], [("report", "Fine")])

    def test_a_code_it_was_never_given_is_ignored(self):
        self.ask()
        self.chat(say("Progress report 00000000: complete\nMade up"))
        self.live.tick()
        self.assertEqual(self.asks()["state"], "asked")

    def test_a_failure_says_why_and_can_be_tried_again(self):
        self.why = "Claude couldn't pass the question on."
        self.ask()
        self.assertEqual([(r["state"], r["why"]) for r in self.list()], [("failed", self.why)])
        self.ask()
        self.assertEqual(len(self.sent), 2)

    def test_no_answer_for_long_frees_the_button(self):
        self.ask()
        later = self.asks()["at"] + reports.LATE
        self.assertFalse(self.live.reports.last("s1", later)["open"])
        self.assertTrue(self.live.reports.list("s1", later)[0]["late"])

    def test_the_question_names_working_chats_started_from_it(self):
        self.session("s2", pid=12, messagingSocketPath="/run/s2.sock")
        self.session("s3", pid=13, status="idle", messagingSocketPath="/run/s3.sock")
        self.chat(prompt(), use("Bash"), sid="s2")
        self.chat(prompt(), say(), sid="s3")
        self.office.kin.parent = lambda sid: None if sid == "s1" else {"id": "s1", "title": "Main"}
        self.live.tick()
        self.ask()
        self.assertIn("uds:/run/s2.sock", self.sent[0][1])
        self.assertNotIn("s3.sock", self.sent[0][1])

    def test_who_may_ask(self):
        self.assertEqual(self.ask("nobody")[0], 400)
        self.assertEqual(self.ask(Cookie=None)[0], 200)  # at this computer
        self.assertEqual(self.ask(ip="127.0.0.2", Cookie=None)[0], 403)
        self.assertEqual(self.ask(Origin="http://evil.example")[0], 403)
        self.assertEqual(self.list(ip="127.0.0.2", Cookie=None), 403)
        self.assertEqual(len(self.sent), 1)

    def test_a_chat_without_an_address_cant_be_asked(self):
        self.session("s1", pid=11)
        self.live.tick()
        self.assertFalse(self.live.chats[0]["reach"])
        self.assertEqual(self.ask()[0], 400)

    def test_a_restart_keeps_reports_and_gives_up_on_an_unsent_one(self):
        self.ask()
        self.live.reports.write("update reports set state = 'sending'")
        again = reports.Reports(self.live.reports.db, self.data)
        self.assertEqual(again.last("s1", NOW)["state"], "failed")


if __name__ == "__main__":
    unittest.main()

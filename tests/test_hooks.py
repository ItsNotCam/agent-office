import http.client
import importlib.machinery
import importlib.util
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
for part in ("server", "mcp", "tests"):
    sys.path.insert(0, os.path.join(REPO, part))
import office
import office_mcp
import test_transcripts as base
from test_transcripts import NOW, prompt, result, say, stamp, use

HOOK, EXAMPLE = (os.path.join(REPO, "hooks", name) for name in ("office_hook.py", "settings.example.json"))
with open(os.path.join(HERE, "hook_inputs.json"), encoding="utf-8") as f:
    REAL = json.load(f)  # what Claude Code 2.1.352 really sent, ids and paths replaced
STEPS = "mcp__office__office_steps"


def event(name, agent="a1", **change):
    """A recorded hook input, pointed at the test chat. A change to None removes the field."""
    d = {**REAL[name], "session_id": "s1", **change}
    if "agent_id" in d:
        d["agent_id"] = agent
    return {k: v for k, v in d.items() if v is not None}


class Case(base.Case):
    """A chat s1 with one helper a1, and the hooks listening."""

    def setUp(self):
        super().setUp()
        self.now = NOW
        self.db = office.open_db(self.home + "/data")
        self.addCleanup(self.db.close)
        self.names = office.Names(self.db, [{"name": "Aki", "art": "aki"}, {"name": "Bo", "art": "bo"}])
        self.hooks = office.Hooks(self.db, self.office, self.names)
        self.chat(prompt(), use("Agent", id="g"))
        self.sub("a1", prompt(), meta={"agentType": "general-purpose"})
        self.look()

    def look(self, aid=None):
        agents = {a["id"]: a for c in self.office.poll(self.now) for a in c["agents"]}
        self.hooks.save()
        return agents.get(aid) if aid else agents

    def state(self, aid="a1"):
        a = self.look(aid)
        return a["state"], a["act"]

    def send(self, name, agent="a1", **change):
        return self.hooks.take(event(name, agent, **change), self.now)

    def ask(self, agent="a1", id="b", **args):
        """The helper's shell command needs an OK: its call is in the transcript, the hook fires, the session file says waiting."""
        call = use("Bash", {"command": "touch x", "description": "Make a file", **args}, id=id)
        self.chat(call) if agent == "s1" else self.sub(agent, call)
        name = "PermissionRequest in " + ("the lead" if agent == "s1" else "a helper")
        self.send(name, agent, tool_input={"command": "touch x", "description": "Make a file", **args})
        self.session("s1", pid=11, status="waiting", waitingFor="permission prompt", statusUpdatedAt=self.now - 50)

    def restart(self):
        self.office = base.T.Office(self.home, lambda: self.covers, self.proc)
        self.hooks = office.Hooks(self.db, self.office, self.names)


class NeedsTest(Case):
    OK = ("needs", "Needs your OK: Make a file")

    def test_helper_needs_you_until_answered(self):
        self.ask()
        self.assertEqual(self.state(), self.OK)
        self.assertEqual(self.state("s1"), ("waiting", "Waiting for 1 subagent"))
        self.now += 3600_000  # nobody looked for an hour
        self.assertEqual(self.state(), self.OK)
        self.session("s1", pid=11, status="busy", statusUpdatedAt=self.now)  # allowed, and the command runs on
        self.assertEqual(self.state(), ("working", "Make a file"))
        self.assertEqual(self.office.flags, [])

    def test_lead_needs_you(self):
        self.ask("s1")
        self.assertEqual(self.state("s1"), self.OK)
        self.assertEqual(self.state("a1")[0], "thinking")
        self.chat(result("b", ago=-1, error=True))
        self.assertNotEqual(self.state("s1")[0], "needs")

    def test_question_is_shown_as_asked(self):
        self.send("PermissionRequest in a helper", tool_name="AskUserQuestion", tool_input={"questions": [{"question": "Red or blue?"}]})
        self.assertEqual(self.state(), ("needs", "Red or blue?"))

    def test_clears_from_the_transcript_alone(self):
        for how, rows in {"refused": [result("b", ago=-1, error=True)], "interrupted": [prompt("[Request interrupted by user]", ago=-1)],
                          "finished": [result("b", ago=-1), say(ago=-1)]}.items():
            with self.subTest(how):
                self.sub(how, prompt(), meta={"agentType": "x", "finished": True})
                self.ask(how)
                self.session("s1", pid=11)  # an older Claude Code that never says waiting
                self.assertEqual(self.state(how), self.OK)
                self.sub(how, *rows)
                self.assertNotEqual(self.state(how)[0], "needs")
                self.assertEqual(self.office.flags, [])

    def test_hook_ahead_of_the_transcript(self):
        self.send("PermissionRequest in a helper", tool_input={"description": "Make a file"})
        self.assertEqual(self.state(), self.OK)
        self.sub("a1", use("Bash", {"description": "Make a file"}, id="b"))
        self.now += 60_000
        self.assertEqual(self.state(), self.OK)

    def test_flag_for_a_call_that_never_shows_up_expires(self):
        self.send("PermissionRequest in a helper")
        self.send("PermissionRequest in a helper", "never-seen")
        self.send("PermissionRequest in a helper", session_id="another-chat")
        self.assertEqual(self.state()[0], "needs")
        self.now += base.T.LAG
        self.assertEqual(self.state()[0], "thinking")
        self.assertEqual(self.office.flags, [])

    def test_late_hook_for_an_answered_call(self):
        self.sub("a1", use("Bash", {"command": "touch x", "description": "Make a file"}, id="b"), result("b", ago=-2, error=True))
        self.send("PermissionRequest in a helper", tool_input={"command": "touch x", "description": "Make a file"})
        self.assertEqual(self.state()[0], "thinking")

    def test_asking_again_after_a_refusal(self):
        self.ask()
        self.sub("a1", result("b", ago=-1, error=True))
        self.session("s1", pid=11, statusUpdatedAt=self.now + 1000)
        self.assertEqual(self.state()[0], "thinking")
        self.now += 5000
        self.sub("a1", use("Bash", {"command": "touch x", "description": "Make a file"}, id="c", ago=-5))
        self.send("PermissionRequest in a helper", tool_input={"command": "touch x", "description": "Make a file"})
        self.assertEqual(self.state(), self.OK)

    def test_two_helpers_and_two_prompts_each_clear_alone(self):
        self.sub("a2", prompt(), meta={"agentType": "x"})
        self.ask("a1")
        self.ask("a2", id="c")
        self.ask("a2", id="d", description="Make another")
        self.assertEqual((self.state("a1")[0], self.state("a2")), ("needs", self.OK))
        self.sub("a2", result("c", ago=-1, error=True))
        self.assertEqual((self.state("a1")[0], self.state("a2")[1]), ("needs", "Needs your OK: Make another"))
        self.sub("a2", result("d", ago=-1, error=True))
        self.assertEqual((self.state("a1")[0], self.state("a2")[0]), ("needs", "thinking"))

    def test_late_notification_is_only_an_echo(self):
        self.ask()
        self.look()
        self.now += 6000
        self.send("Notification permission_prompt")
        self.assertEqual((self.state("s1")[0], self.state("a1")), ("waiting", self.OK))
        self.assertEqual(len(self.office.flags), 1)

    def test_notification_alone_finds_the_agent(self):
        self.sub("a1", use("Bash", id="b"))
        self.send("Notification permission_prompt")
        self.assertEqual(self.state(), ("needs", "Needs your permission to use Bash"))
        self.send("PermissionRequest in a helper", tool_name="Bash", tool_input={"command": "ls"})  # out of order: the exact news replaces it
        self.assertEqual(self.state()[1], "Needs your OK: ls")
        self.send("Notification permission_prompt", notification_type="idle_prompt")
        self.assertEqual(len(self.office.flags), 1)

    def test_mcp_question_finds_the_agent(self):
        self.sub("a1", use("mcp__asker__ask_color", id="q"))
        self.send("Elicitation")
        self.assertEqual(self.state(), ("needs", "Which color should the sign be?"))
        self.assertNotEqual(self.state("s1")[0], "needs")
        self.send("ElicitationResult")
        self.assertEqual(self.state()[0], "working")

    def test_mcp_question_ahead_of_the_transcript_never_blames_the_lead(self):
        self.send("Elicitation")
        self.assertNotEqual(self.state("s1")[0], "needs")
        self.now += 1000
        self.sub("a1", use("mcp__asker__ask_color", id="q"))
        self.assertEqual((self.state("s1")[0], self.state("a1")[0]), ("working", "needs"))

    def test_mcp_answer_before_its_question(self):
        self.send("ElicitationResult")
        self.send("Elicitation")
        self.look()
        self.now += base.T.LAG
        self.assertNotIn("needs", [a["state"] for a in self.look().values()])

    def test_closed_chat_needs_nothing(self):
        self.ask()
        os.remove(self.home + "/proc/11/stat")
        self.assertEqual((self.state("s1")[0], self.state("a1")[0]), ("closed", "failed"))

    def test_restart_keeps_the_flag(self):
        self.ask()
        self.look()
        self.restart()
        self.assertEqual(self.state(), self.OK)
        self.session("s1", pid=11, status="busy", statusUpdatedAt=self.now)
        self.look()
        self.restart()
        self.assertEqual(self.office.flags, [])

    def test_missing_fields_change_nothing(self):
        before = self.look()
        for name in REAL:
            for field in list(REAL[name]):
                if field not in ("hook_event_name", "session_id"):
                    self.send(name, session_id="other", **{field: None})
            self.hooks.take({"hook_event_name": name.split()[0]}, self.now)
        self.hooks.take({"hook_event_name": "PermissionRequest", "session_id": ["s1"], "agent_id": {}, "tool_name": 5, "tool_input": "x"}, self.now)
        self.hooks.take({}, self.now)
        self.assertEqual(self.look(), before)

    def test_without_events_the_view_is_the_same(self):
        self.sub("a1", use("Bash", {"command": "ls"}, id="b"))
        self.session("s1", pid=11, status="waiting", waitingFor="permission prompt")
        plain = base.T.Office(self.home, lambda: self.covers, self.proc)
        self.assertEqual({a["id"]: a for c in plain.poll(self.now) for a in c["agents"]}, self.look())


class ReminderTest(Case):
    def work(self, calls, name="PostToolUse in a helper", agent="a1", **change):
        """The helper makes tool calls. Returns the numbers of the calls that brought a reminder."""
        got = []
        for k in range(1, calls + 1):
            self.n = getattr(self, "n", 0) + 1
            self.sub(agent, use("Read", {"file_path": "/x"}, id=f"r{self.n}"), result(f"r{self.n}"))
            self.look()
            if line := self.send(name, agent, **change):
                got.append((k, line))
        return got

    def report(self, agent="a1", hook=True, **args):
        self.sub(agent, use(STEPS, args, id="o"), result("o"))
        if hook:
            self.assertIsNone(self.send("PostToolUse of office_steps", agent))
        self.look()

    def test_start_line(self):
        self.assertEqual(self.send("SubagentStart"), "start")
        self.assertEqual(self.send("SubagentStart", "brand-new"), "start")
        self.assertIsNone(self.send("SubagentStart", session_id="uncovered"))

    def test_everyone_is_told_who_they_are(self):
        self.assertEqual(self.hooks.answer(event("SubagentStart"), self.now)["say"], "start")
        lead, helper = self.names.name("s1"), self.names.name("a1")
        self.assertNotEqual(lead, helper)
        self.assertEqual(self.hooks.answer(event("SubagentStart"), self.now), {"say": "start", "name": helper, "lead": lead})
        self.assertEqual(self.hooks.answer(event("SubagentStart", agent_type="web-fetch"), self.now), {"say": "name", "name": helper, "lead": lead})
        self.assertEqual(self.hooks.answer({"hook_event_name": "SessionStart", "session_id": "s1"}, self.now), {"say": "hello", "name": lead, "lead": lead})
        self.assertEqual(self.hooks.answer({"hook_event_name": "PostToolUse", "session_id": "s1", "tool_name": "Agent", "helper": "a1"}, self.now),
                         {"say": "helper", "name": helper, "lead": lead})
        self.assertEqual(self.hooks.answer({"hook_event_name": "SessionStart"}, self.now), {"say": None})
        start = lambda sid, cwd: self.hooks.answer({"hook_event_name": "SessionStart", "session_id": sid, "cwd": cwd}, self.now)["say"]
        with mock.patch.object(self.office, "covers", lambda: [("away", "/src/shop/old"), ("chat", "c1"), ("left", "l1"), ("repo", "/src/shop")]):
            said = [start(*x) for x in (("n1", "/src/shop"), ("n1", "/src/shop/web"), ("c1", "/else"), ("n1", "/src/shopping"), ("n1", "/src/shop/old"), ("l1", "/src/shop"))]
        self.assertEqual(said, ["hello", "hello", "hello", None, None, None])  # chats the office doesn't show aren't told about it

    def test_no_steps_three_times_at_most(self):
        self.assertEqual(self.work(60), [(5, "steps"), (10, "steps"), (15, "steps")])

    def test_no_tick(self):
        self.report(steps=["A", "B", "C"])
        self.assertEqual(self.work(100), [(20, "tick"), (40, "tick"), (60, "tick")])

    def test_ticking_resets_the_count_and_limit_is_shared(self):
        self.assertEqual(self.work(6), [(5, "steps")])
        self.report(steps=["A", "B", "C"])
        self.assertEqual(self.work(19), [])
        self.report(done=1)
        self.assertEqual(self.work(70), [(20, "tick"), (40, "tick")])

    def test_restart_remembers_reminders(self):
        self.assertEqual(self.work(10), [(5, "steps"), (10, "steps")])
        self.restart()
        self.look()
        self.assertEqual(len(self.work(30)), 1)

    def test_report_the_hook_missed(self):
        self.report(steps=["A", "B", "C"])
        self.work(18)
        self.report(done=1, hook=False)
        self.assertEqual(self.work(19), [])
        self.assertEqual(self.work(1), [(1, "tick")])

    def test_never_for_types_without_mcp_the_lead_or_strangers(self):
        for kind in office.NO_MCP:
            self.assertEqual(self.work(8, agent_type=kind), [])
            self.assertEqual(self.send("SubagentStart", agent_type=kind), "name")  # told its name, not asked for steps
        self.assertEqual(self.work(8, name="PostToolUse in the lead"), [])
        self.assertEqual(self.work(8, session_id="uncovered"), [])
        self.assertIsNone(self.send("PostToolUse in a helper", "never-seen"))

    def test_failed_calls_count_and_refused_steps_are_no_report(self):
        self.assertEqual(self.work(5, name="PostToolUseFailure of office_steps"), [(5, "steps")])
        self.sub("a1", use(STEPS, {"steps": ["A", "B"]}, id="o"), result("o", error=True))
        self.assertEqual(self.look("a1")["steps"], [])

    def test_calls_at_the_same_moment_bring_one_reminder(self):
        with ThreadPoolExecutor(8) as pool:
            got = list(pool.map(lambda _: self.send("PostToolUse in a helper"), range(9)))
        self.assertEqual(got.count("steps"), 1)


class ListTest(Case):
    """A main chat's own task list."""
    PLAN = "mcp__ccd_turn__update_plan"

    def plan(self, hook=True, **args):
        self.chat(use(self.PLAN, args, id="p"), result("p"))
        self.look()
        if hook:
            self.assertIsNone(self.did(self.PLAN))

    def did(self, tool="Bash", name="PostToolUse"):
        return self.hooks.take({"hook_event_name": name, "session_id": "s1", "tool_name": tool}, self.now)

    def work(self, calls, sec=0):
        got = []
        for k in range(1, calls + 1):
            self.now += sec * 1000
            self.n = getattr(self, "n", 0) + 1
            self.chat(use("Bash", {"command": "ls"}, id=f"r{self.n}"), result(f"r{self.n}"))
            self.look()
            if line := self.did():
                got.append((k, line))
        return got

    def items(self, *states):
        return [{"content": f"Step {k}", "status": s} for k, s in enumerate(states, 1)]

    def test_many_calls_without_a_tick(self):
        self.plan(items=self.items("in_progress", "pending"))
        self.assertEqual(self.work(60), [(10, "list"), (20, "list"), (30, "list")])

    def test_one_long_call_is_enough(self):
        self.plan(items=self.items("in_progress", "pending", "pending"))
        self.assertEqual(self.work(1, sec=100), [(1, "list")])
        self.assertEqual(self.work(2, sec=20), [])

    def test_ticking_starts_over(self):
        self.plan(items=self.items("in_progress", "pending", "pending"))
        self.assertEqual(len(self.work(40)), 3)
        self.plan(advance=True)
        self.assertEqual(self.work(10), [(10, "list")])
        self.plan(hook=False, advance=True)  # nothing left but the last step, which the app ticks
        self.assertEqual(self.work(30, sec=60), [])

    def test_a_tick_the_hook_missed(self):
        self.plan(items=self.items("in_progress", "pending", "pending"))
        self.work(9)
        self.plan(hook=False, advance=True)
        self.assertEqual(self.work(10), [(10, "list")])

    def test_quiet_without_a_list(self):
        self.assertEqual(self.work(30, sec=60), [])
        self.assertIsNone(self.hooks.take({"hook_event_name": "PostToolUse", "session_id": "uncovered", "tool_name": "Bash"}, self.now))

    def test_the_line_names_the_step(self):
        self.plan(items=self.items("completed", "in_progress", "pending"))
        self.now += 100_000
        self.chat(use("Bash", {"command": "ls"}, id="z"), result("z"))
        self.look()
        self.assertEqual(self.hooks.answer({"hook_event_name": "PostToolUse", "session_id": "s1", "tool_name": "Bash"}, self.now), {"say": "list", "step": "Step 2"})


class McpTest(unittest.TestCase):
    def test_input_checks(self):
        three = ["A", "B", "C"]
        good = [{"steps": three}, {"steps": three, "done": 3}, {"done": 0}, {"done": 7}, {"steps": list("ABCDEFG")}]
        bad = [None, [], {}, {"steps": "A, B, C"}, {"steps": ["A", "B"]}, {"steps": list("ABCDEFGH")}, {"steps": ["A", "B", " "]}, {"steps": ["A", "B", 3]},
               {"steps": three, "done": 4}, {"done": -1}, {"done": 8}, {"done": "2"}, {"done": 1.5}, {"done": True}]
        self.assertEqual([office_mcp.report(a)[1] for a in good], [False] * len(good))
        self.assertEqual([office_mcp.report(a)[1] for a in bad], [True] * len(bad))

    def test_conversation(self):
        lines = [{"id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}}, {"method": "notifications/initialized"}, {"id": 2, "method": "tools/list"},
                 {"id": 3, "method": "tools/call", "params": {"name": "office_steps", "arguments": {"steps": ["A", "B", "C"], "done": 1}}},
                 {"id": 4, "method": "tools/call", "params": {"name": "office_steps", "arguments": {"steps": ["A"]}}},
                 {"id": 5, "method": "tools/call", "params": {"name": "other"}}, {"id": 6, "method": "ping"}, {"id": 7, "method": "resources/list", "params": 3}]
        text = "not json\n[1]\n" + "".join(json.dumps({"jsonrpc": "2.0", **x}) + "\n" for x in lines)
        run = subprocess.run([sys.executable, "-I", "-S", office_mcp.__file__], input=text, capture_output=True, text=True, timeout=10)
        got = {r["id"]: r for r in map(json.loads, run.stdout.splitlines())}
        self.assertEqual((run.returncode, run.stderr, list(got)), (0, "", [1, 2, 3, 4, 5, 6, 7]))
        self.assertEqual(got[1]["result"]["serverInfo"]["name"], "office")
        self.assertEqual([(t["name"], t["_meta"]) for t in got[2]["result"]["tools"]], [(n, {"anthropic/alwaysLoad": True}) for n in ("office_steps", "office_who")])
        self.assertEqual((got[3]["result"]["isError"], got[4]["result"]["isError"]), (False, True))
        self.assertTrue("error" in got[5] and "error" in got[7] and got[6]["result"] == {})


class ScriptTest(Case):
    """The real script, talking to a real server."""

    def setUp(self):
        super().setUp()
        self.data = self.home + "/data"
        self.token = office.token(self.data)
        self.live = office.Live(self.office, self.names, "v1", self.hooks)
        self.server = office.Server(("127.0.0.1", 0), type("H", (office.Handler,), {"live": self.live, "token": self.token}))
        self.port = self.server.RequestHandlerClass.port = self.server.server_port
        threading.Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def run_hook(self, given, port=None, data=None, args=(), code=False):
        given = given if isinstance(given, bytes) else json.dumps(given, separators=(",", ":")).encode()
        env = {"PATH": "/usr/bin:/bin", "HOME": self.home, "OFFICE_PORT": str(port or self.port), "OFFICE_DATA": data or self.data}
        start = time.monotonic()
        r = subprocess.run([sys.executable, "-I", "-S", HOOK, *args], input=given, capture_output=True, env=env, timeout=10)
        if code:
            return r.returncode, r.stderr.decode()
        self.assertEqual((r.returncode, r.stderr), (0, b""))
        return r.stdout.decode(), time.monotonic() - start

    def post(self, body=b"{}", path="/api/hook", **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        self.addCleanup(c.close)
        c.request("POST", path, body, {"X-Office-Token": self.token, **{k.replace("_", "-"): v for k, v in headers.items()}})
        return c.getresponse()

    def test_every_recorded_input(self):
        with ThreadPoolExecutor(8) as pool:
            out = dict(zip(REAL, pool.map(lambda name: self.run_hook(event(name))[0], REAL)))
        self.assertIn("this helper is", out.pop("PostToolUse in the lead"))  # it was starting one
        line = json.loads(out.pop("SubagentStart"))["hookSpecificOutput"]
        self.assertEqual(line["hookEventName"], "SubagentStart")
        self.assertIn(STEPS, line["additionalContext"])
        self.assertEqual(set(out.values()), {""})

    def test_nothing_pending_starts_no_python(self):
        with open(EXAMPLE, encoding="utf-8") as f:
            hooks = json.load(f)["hooks"]
        command = hooks["PreToolUse"][0]["hooks"][0]["command"]
        self.assertEqual(command, hooks["UserPromptSubmit"][0]["hooks"][0]["command"])
        app = self.home + "/.local/share/agent-office/app/hooks"
        os.makedirs(app)
        with open(app + "/office_hook.py", "w") as f:
            f.write("import sys; print('ran', len(sys.stdin.read()))")
        big = "x" * 1_000_000  # more than a pipe holds, so it has to be read

        def run(**env):
            r = subprocess.run(["/bin/sh", "-c", command], input=big, capture_output=True, text=True, env={"PATH": "/usr/bin:/bin", "HOME": self.home, **env}, timeout=10)
            self.assertEqual((r.returncode, r.stderr), (0, ""))
            return r.stdout

        self.assertEqual(run(), "")  # no folder
        data = self.home + "/.local/share/agent-office"
        other = self.home + "/other data"
        os.makedirs(data + "/pending"), os.makedirs(other + "/pending")
        self.assertEqual(run(), "")  # an empty one
        open(other + "/pending/a1", "w").close()
        self.assertEqual(run(), "")
        self.assertEqual(run(OFFICE_DATA=other), f"ran {len(big)}\n")
        open(data + "/pending/s1", "w").close()
        self.assertEqual(run(), f"ran {len(big)}\n")
        self.assertEqual(run(OFFICE_DATA=""), f"ran {len(big)}\n")
        os.remove(app + "/office_hook.py")
        self.assertEqual(run(), "")  # gone: Python would end with 2, which blocks the call

    def test_the_session_is_read_without_json(self):
        load = importlib.util.spec_from_file_location("office_hook", HOOK)
        hook = importlib.util.module_from_spec(load)
        load.loader.exec_module(hook)
        for given in (b'{"session_id":"s1","x":1}', b'{"x":1,"session_id":"s1"}', b'{ "session_id": "s1" }'):
            self.assertEqual(hook.session(given), "s1")
        self.assertFalse(hook.named(hook.session(b'{"session_id":"cut sho')))

    def test_reminder_reaches_the_agent(self):
        self.hooks.calls["a1"] = office.NO_STEPS - 1
        line = json.loads(self.run_hook(event("PostToolUse in a helper"))[0])["hookSpecificOutput"]
        self.assertEqual(line["hookEventName"], "PostToolUse")
        self.assertIn("no steps", line["additionalContext"])

    def test_a_list_that_is_behind_reaches_the_chat(self):
        self.chat(use("mcp__ccd_turn__update_plan", {"items": [{"content": "Paint it", "status": "in_progress"}, {"content": "Dry", "status": "pending"}]}, id="p"), result("p"),
                  use("Bash", {"command": "ls"}, id="z"), result("z"))
        self.look()
        done = {"hook_event_name": "PostToolUse", "session_id": "s1", "tool_name": "Bash"}
        self.assertEqual(self.run_hook(done)[0], "")
        self.hooks.lists["s1"][1] -= office.STALE
        self.assertIn("current step there: Paint it.", json.loads(self.run_hook(done)[0])["hookSpecificOutput"]["additionalContext"])

    def test_names_reach_the_agents(self):
        said = lambda d: json.loads(self.run_hook(d)[0])["hookSpecificOutput"]["additionalContext"]
        self.assertIn(f"this chat is {self.names.name('s1')}.", said({"hook_event_name": "SessionStart", "session_id": "s1", "source": "startup"}))
        self.assertIn(f"this agent is {self.names.name('a1')}, working for {self.names.name('s1')}.", said(event("SubagentStart")))
        self.assertIn(f"this helper is {self.names.name('a1')}.", said({"hook_event_name": "PostToolUse", "session_id": "s1", "tool_name": "Agent", "tool_response": {"agentId": "a1"}}))
        self.assertEqual(self.run_hook({"hook_event_name": "PostToolUse", "session_id": "s1", "tool_name": "Agent", "tool_response": "no"})[0], "")

    def ask_who(self, args, port=None):
        call = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "office_who", "arguments": args}}) + "\n"
        env = {"PATH": "/usr/bin:/bin", "OFFICE_PORT": str(port or self.port)}
        got = json.loads(subprocess.run([sys.executable, "-I", "-S", office_mcp.__file__], input=call, capture_output=True, text=True, env=env, timeout=10).stdout)["result"]
        return got["content"][0]["text"], got["isError"]

    def test_who(self):
        self.live.tick()
        lead, helper = self.names.name("s1"), self.names.name("a1")
        text, bad = self.ask_who({"name": helper.lower()})
        self.assertFalse(bad)
        for part in (f"{helper} is a helper", f"led by {lead}", "SendMessage to a1", f"ask {lead}", "session s1"):
            self.assertIn(part, text)
        self.assertIn(f"{lead} leads the chat", self.ask_who({"name": lead})[0])
        self.assertEqual(len(self.ask_who({})[0].splitlines()), 2)
        self.assertIn("Nobody on the board", self.ask_who({"name": "Zed & <co>?"})[0])
        self.assertEqual(self.ask_who({"name": 5})[1], False)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.assertTrue(self.ask_who({"name": "Aki"}, s.getsockname()[1])[1])

    def test_prompt_wakes_the_office(self):
        self.assertFalse(self.live.wake.is_set())
        self.run_hook(event("PermissionRequest in a helper", tool_input={"command": "x" * 500_000, "description": "Make a file", "content": "secret"}))
        self.assertTrue(self.live.wake.is_set())
        self.assertEqual(self.office.inbox[0][1]["tool_input"], {"command": "x" * 2000, "description": "Make a file"})
        self.now = self.office.inbox[0][0]
        self.assertEqual(self.state(), ("needs", "Needs your OK: Make a file"))

    def test_only_what_is_needed_is_sent(self):
        with mock.patch.object(self.hooks, "take", return_value=None) as take:
            self.run_hook(event("PostToolUse in a helper"))
            self.assertEqual(set(take.call_args[0][0]), {"hook_event_name", "session_id", "agent_id", "agent_type", "tool_name"})
            for name in ("PreToolUse", "UserPromptSubmit"):  # nothing is pending
                self.run_hook({"hook_event_name": name, "session_id": "s1", "tool_name": "Bash"})
            take.assert_called_once()

    def test_silent_when_the_office_is_closed_or_stuck(self):
        with socket.create_server(("127.0.0.1", 0)) as stuck, socket.socket() as free:
            free.bind(("127.0.0.1", 0))  # bound but not listening: refuses, like a closed office
            closed, start = free.getsockname()[1], event("SubagentStart")
            cases = [(start, closed), (start, stuck.getsockname()[1]), (start, None, self.home), (b"", None), (b"{half", None), (b"[]", None), (b"\xff{}", None), ({}, None)]
            with ThreadPoolExecutor(8) as pool:
                got = list(pool.map(lambda c: self.run_hook(*c), cases))
        self.assertEqual([out for out, _ in got], [""] * len(cases))
        self.assertLess(max(t for _, t in got), 4)  # the script itself gives up after 1 s

    def test_only_the_script_can_post(self):
        self.assertEqual(self.post().status, 200)
        for bad in ("", "x", self.token[:-1], "é"):
            self.assertEqual(self.post(X_Office_Token=bad.encode()).status, 403)
        self.assertEqual(self.post(Host="evil.example:8770").status, 403)
        self.assertEqual(self.post(path="/api/state").status, 404)
        self.assertEqual(self.post(b"[]").status, 400)
        self.assertEqual(self.post(b"{").status, 400)
        self.assertEqual(self.post(Content_Length=str(office.BIGGEST + 1)).status, 413)
        self.server.RequestHandlerClass.token = None
        self.assertEqual(self.post(X_Office_Token="").status, 403)

    def test_token_file(self):
        path = self.data + "/token"
        self.assertEqual(os.stat(path).st_mode & 0o777, 0o600)
        os.chmod(path, 0o644)
        self.assertEqual(office.token(self.data), self.token)
        self.assertEqual(os.stat(path).st_mode & 0o777, 0o600)
        with open(path, "w"):
            pass  # cut short by a crash
        self.assertGreater(len(office.token(self.data)), 30)


class InstallTest(unittest.TestCase):
    def setUp(self):
        apart = mock.patch.object(office.usage, "windows", return_value=None)  # from the real app's chats
        apart.start()
        self.addCleanup(apart.stop)

    def cli(self):
        load = importlib.machinery.SourceFileLoader("office_cli", os.path.join(REPO, "bin/office"))
        cli = importlib.util.module_from_spec(importlib.util.spec_from_loader("office_cli", load))
        load.exec_module(cli)
        return cli

    def test_hooks_for_every_project(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict(os.environ), mock.patch.object(cli.office, "HOME", tmp), mock.patch("builtins.print"):
            os.environ.pop("CLAUDE_CONFIG_DIR", None)
            file, other = tmp + "/.claude/settings.json", {"hooks": [{"type": "command", "command": "mine"}]}
            read = lambda: json.loads(open(file, encoding="utf-8").read())
            on = lambda: cli.wiring.on(file)
            cli.hooks(["off"])
            self.assertFalse(os.path.exists(file))
            cli.hooks(["on"])
            self.assertTrue(on())
            with open(EXAMPLE, encoding="utf-8") as f:
                self.assertEqual(read(), {"hooks": json.load(f)["hooks"]})
            cli.hooks(["off"])
            self.assertEqual(read(), {})

            before = {"model": "é", "hooks": {"Stop": [other], "Other": [other]}}
            with open(file, "w", encoding="utf-8") as f:
                json.dump(before, f)
            os.chmod(file, 0o640)
            cli.hooks(["on"])
            once = read()
            cli.hooks(["on"])  # never twice
            self.assertEqual(read(), once)
            self.assertEqual((once["model"], once["hooks"]["Stop"][0], len(once["hooks"]["Stop"]), os.stat(file).st_mode & 0o777), ("é", other, 2, 0o640))
            once["hooks"]["Stop"][1]["hooks"][0]["timeout"] = 1  # as an older version had it, next to one of the user's
            once["hooks"]["Stop"][1]["hooks"].append(other["hooks"][0])
            with open(file, "w", encoding="utf-8") as f:
                json.dump(once, f)
            self.assertFalse(on())
            cli.hooks(["on"])
            self.assertTrue(on())
            self.assertEqual(len(read()["hooks"]["Stop"]), 3)
            older = read()  # as installed before the shell looked for something pending
            older["hooks"]["PreToolUse"] = [{"hooks": [dict(older["hooks"]["SessionStart"][0]["hooks"][0])]}]
            with open(file, "w", encoding="utf-8") as f:
                json.dump(older, f)
            self.assertFalse(on())
            cli.hooks(["on"])
            self.assertTrue(on())
            self.assertEqual(len(read()["hooks"]["PreToolUse"]), 1)
            cli.hooks(["off"])
            self.assertEqual(read(), {**before, "hooks": {"Stop": [other, other], "Other": [other]}})

            for broken in ("{", "[]", '{"hooks": []}', '{"hooks": {"Stop": 1}}'):
                with open(file, "w", encoding="utf-8") as f:
                    f.write(broken)
                self.assertRaises(SystemExit, cli.hooks, ["on"])
                self.assertEqual(open(file, encoding="utf-8").read(), broken)
            self.assertRaises(SystemExit, cli.hooks, ["maybe"])

            os.mkdir(tmp + "/shop")
            cli.hooks(["on", tmp + "/shop"])
            self.assertTrue(cli.wiring.on(tmp + "/shop/.claude/settings.local.json"))
            self.assertRaises(SystemExit, cli.hooks, ["on", tmp + "/none"])

    def test_links(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp:
            old, new, path = tmp + "/old", tmp + "/new", tmp + "/skills/office"
            os.mkdir(old), os.mkdir(new)
            self.assertTrue(cli.link(path, old))
            self.assertTrue(cli.link(path, old))
            self.assertFalse(cli.link(path, new))  # someone else's, so it stays
            os.rmdir(old)
            self.assertTrue(cli.link(path, new))  # it led nowhere
            self.assertEqual(os.readlink(path), new)
            self.assertFalse(cli.link(new, tmp))
            self.assertTrue(os.path.isdir(new) and not os.path.islink(new))

    def test_join_opens_the_office(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(tmp + "/.claude/projects/p")
            open(tmp + "/.claude/projects/p/s1.jsonl", "w").close()
            db = office.open_db(tmp + "/data")
            self.addCleanup(db.close)
            with (mock.patch.object(cli.office, "HOME", tmp), mock.patch.object(cli.office, "open_db", return_value=db),
                  mock.patch.object(cli, "up") as up, mock.patch("builtins.print")):
                cli.leave(["s1"])
                up.assert_not_called()
                with mock.patch.object(cli, "shows", side_effect=lambda *_: self.assertFalse(db.in_transaction, "nothing else can write meanwhile")):
                    cli.join(["s1"])
                up.assert_called_once_with()
            self.assertEqual(db.execute("select kind, value from covers").fetchall(), [("chat", "s1")])

    def test_a_repo_that_left_and_the_commands(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp:
            tmp = os.path.realpath(tmp)
            shop, tree, folder = tmp + "/src/shop", tmp + "/src/shop-fix", tmp + "/.claude/projects/" + base.T.slug(tmp + "/src/shop")
            for path, text in {shop + "/.git/HEAD": "ref: refs/heads/main", shop + "/.git/worktrees/shop-fix/HEAD": "ref: refs/heads/fix", shop + "/.git/worktrees/shop-fix/commondir": "../..",
                               tree + "/.git": f"gitdir: {shop}/.git/worktrees/shop-fix", tmp + "/proc/9/stat": "9 (claude) S " + "0 " * 18 + "77 0",
                               tmp + "/.claude/sessions/9.json": json.dumps({"pid": 9, "procStart": "77", "sessionId": "s1", "cwd": shop}),
                               folder + "/s1.jsonl": json.dumps(base.prompt("Build the shop", cwd=shop))}.items():
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w") as f:
                    f.write(text + "\n")
            db = office.open_db(tmp + "/data")
            self.addCleanup(db.close)
            rows = lambda: office.covers(db)
            real = base.T.Office
            with (mock.patch.object(cli.office, "HOME", tmp), mock.patch.object(cli.office, "open_db", return_value=db), mock.patch.object(cli, "up"), mock.patch.object(cli, "running", return_value=False),
                  mock.patch.object(cli.transcripts, "Office", lambda home, covers: real(home, covers, tmp + "/proc")), mock.patch("builtins.print") as say):
                said = lambda: " ".join(str(a) for c in say.call_args_list for a in c.args)
                cli.cover([tmp + "/src"])
                for path in (shop, tree, tmp + "/src"):  # the repo, a worktree of it, and a folder above it
                    office.leave_repo(db, shop, [])
                    cli.cover([shop], add=False)
                    self.assertIn(("away", shop), rows())
                    cli.cover([path])
                    self.assertNotIn(("away", shop), rows(), path)
                    if path != tmp + "/src":
                        cli.cover([path], add=False)
                office.leave_repo(db, shop, [])
                say.reset_mock()
                cli.status()
                self.assertIn("left out: every chat in " + shop, said())
                cli.chats()
                self.assertRegex(said(), "s1  left +Build the shop")
                with mock.patch.dict(os.environ, {"CLAUDE_CODE_SESSION_ID": "s1"}), mock.patch.object(real, "poll", side_effect=AssertionError("it read every chat")):
                    cli.wait(["the shop"])
                self.assertIn("isn't in the office", said())
                self.assertEqual(rows(), [("away", shop), ("repo", tmp + "/src")])
                cli.join(["s1"])
                self.assertEqual(rows(), [("away", shop), ("chat", "s1"), ("repo", tmp + "/src")])
                say.reset_mock()
                cli.chats()
                self.assertRegex(said(), "s1  shown +Build the shop")
                os.rename(shop, shop + "-new")
                cli.cover([shop])
                self.assertEqual(rows(), [("chat", "s1"), ("repo", tmp + "/src")])
                with self.assertRaisesRegex(SystemExit, "No such folder"):
                    cli.cover([shop])

    def test_nest(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(tmp + "/.claude/projects/p")
            for sid in ("a", "b", "c", "d", "e"):
                open(f"{tmp}/.claude/projects/p/{sid}.jsonl", "w").close()
            os.makedirs(tmp + "/.config/Claude/claude-code-sessions/x/y")
            for key, start in (("d", None), ("e", {"sessionId": "app-d"})):
                with open(f"{tmp}/.config/Claude/claude-code-sessions/x/y/local_{key}.json", "w") as f:
                    json.dump({"sessionId": "app-" + key, "cliSessionId": key, "priorCliSessionIds": [key + "0"], "spawnedFrom": start}, f)
            db = office.open_db(tmp + "/data")
            self.addCleanup(db.close)
            with (mock.patch.object(cli.office, "HOME", tmp), mock.patch.object(cli.office, "open_db", return_value=db),
                  mock.patch("builtins.print")):
                cli.nest(["b", "a"])
                cli.nest(["c", "b"])
                self.assertEqual(office.links(db), {"b": "a", "c": "b"})
                for args, said in ((["a", "a"], "under itself"), (["a", "c"], "loop"), (["d", "e"], "loop"), (["a", "nobody"], "No such chat"),
                                   (["nobody", "a"], "No such chat"), (["a"], "Which chats"), (["--clear"], "Which chats"), (["--clear", "a", "b"], "Which chats")):
                    with self.assertRaisesRegex(SystemExit, said):
                        cli.nest(args)
                self.assertEqual(office.links(db), {"b": "a", "c": "b"})
                cli.nest(["c", "a"])
                cli.nest(["--clear", "b"])
                self.assertEqual(office.links(db), {"c": "a"})
                db.execute("insert into links values ('e0', 'a')")  # set under an earlier id of e
                cli.nest(["e", "c"])
                self.assertEqual(office.links(db), {"c": "a", "e": "c"})

    def test_setup_says_what_is_missing(self):
        cli = self.cli()
        with mock.patch.object(cli.sys, "platform", "darwin"):
            self.assertIn("needs Linux", cli.missing())
        for codes, said in (((1,), "Python 3.11"), ((0, 1), "systemd isn't running"), ((0, 0), None)):
            with mock.patch.object(cli.subprocess, "run", side_effect=[mock.Mock(returncode=c, stderr="") for c in codes]):
                got = cli.missing()
                self.assertTrue(got is None if said is None else said in got, got)

    def test_everything_the_example_settings_run_is_installed(self):
        cli = self.cli()
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(cli.subprocess, "run", return_value=mock.Mock(returncode=0)):
            cli.APP = tmp + "/.local/share/agent-office/app"
            cli.install()
            with open(EXAMPLE, encoding="utf-8") as f:
                commands = {h["command"] for groups in json.load(f)["hooks"].values() for g in groups for h in g["hooks"]}
            with open(os.path.join(REPO, "mcp/mcp.example.json"), encoding="utf-8") as f:
                server = json.load(f)["mcpServers"]["office"]["args"][-1]
            self.assertEqual(len(commands), 4)  # most events, those only worth it with something pending, and those that wait for an answer or a note
            for path in (*(c.split('"')[1].replace("$HOME", tmp) for c in commands), server.replace("${HOME}", tmp)):
                self.assertTrue(os.path.isfile(path), path)


if __name__ == "__main__":
    unittest.main()

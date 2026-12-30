"""The server rack: a made-up /proc and made-up transcripts."""
import json
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "server"))
import processes  # noqa: E402
import transcripts  # noqa: E402

SID = "11111111-2222-3333-4444-555555555555"
BOOT = 1_700_000_000
START = BOOT * 1000 + 1_000_000  # when the chat began, ms
TICKS = os.sysconf("SC_CLK_TCK")


def stamp(at):
    from datetime import datetime, timezone
    return datetime.fromtimestamp(at / 1000, timezone.utc).isoformat().replace("+00:00", "Z")


def started(tid, call, description, command, at, name="Bash"):
    key = "backgroundTaskId" if name == "Bash" else "taskId"
    return [{"type": "assistant", "timestamp": stamp(at), "message": {"content": [
                {"type": "tool_use", "id": call, "name": name, "input": {"command": command, "description": description}}]}},
            {"type": "user", "timestamp": stamp(at + 10), "toolUseResult": {key: tid},
             "message": {"content": [{"type": "tool_result", "tool_use_id": call, "content": "ok"}]}}]


def ended(tid, status, at, summary="", event=""):
    text = (f"<task-notification>\n<task-id>{tid}</task-id>\n<status>{status}</status>\n"
            f"<summary>{summary}</summary>\n{event}</task-notification>")
    return {"type": "queue-operation", "operation": "enqueue", "timestamp": stamp(at), "content": text}


def jobs(*rows):
    j = processes.Jobs()
    for row in rows:
        j.feed(row)
    return j


class Transcripts(unittest.TestCase):
    def test_start_and_end(self):
        j = jobs(*started("b1", "t1", "Run the tests", "make test", START), ended("b1", "failed", START + 5000, 'Background command "Run the tests" failed with exit code 2'))
        self.assertEqual(j.tasks["b1"]["title"], "Run the tests")
        self.assertEqual(j.ends["b1"], ("failed", START + 5000, 2))

    def test_monitor_and_stop(self):
        stop = {"type": "user", "timestamp": stamp(START + 100), "toolUseResult": {"task_id": "m1", "task_type": "local_bash"},
                "message": {"content": [{"type": "tool_result", "tool_use_id": "x", "content": "stopped"}]}}
        j = jobs(*started("m1", "t1", "Watch the log", "tail -f a.log", START, "Monitor"), stop)
        self.assertEqual(j.tasks["m1"]["kind"], "monitor")
        self.assertEqual(j.ends["m1"][0], "stopped")

    def test_what_a_task_printed_is_not_its_status(self):
        j = jobs(ended("m1", "nothing", START, event="<event><status>failed</status></event>\n"))
        self.assertEqual(j.ends, {})

    def test_quoted_notification_is_ignored(self):
        row = {"type": "user", "timestamp": stamp(START), "message": {"content": "look: <task-notification><task-id>b1</task-id><status>failed</status></task-notification>"}}
        self.assertEqual(jobs(row).ends, {})

    def test_secrets_are_hidden(self):
        for text in ("curl -H 'Authorization: Bearer abcdef0123456789'", "API_KEY=hunter2hunter2 run", "git clone https://me:hunter2@example.com/x",
                     "deploy --password hunter2", "use sk-abcdefghijklmnop1234", "GET /a?sig=hunter2"):
            self.assertNotIn("hunter2", processes.hide(text))
            self.assertNotIn("abcdef0123456789", processes.hide(text))
            self.assertNotIn("abcdefghijklmnop", processes.hide(text))
        self.assertEqual(processes.hide("Run the office's tests"), "Run the office's tests")

    def test_only_the_program_is_named(self):
        self.assertEqual(processes.label(["/usr/bin/python3", "-B", "app/serve.py", "--token", "hunter2"], "python3"), "python3 serve.py")
        self.assertEqual(processes.label(["python3", "-m", "http.server", "8000"], "python3"), "python3 http.server")
        self.assertEqual(processes.label(["bash", "-c", "echo hunter2"], "bash"), "bash")
        self.assertEqual(processes.label(["curl", "-u", "me:hunter2"], "curl"), "curl")


class Processes(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.proc, self.sessions = os.path.join(temp.name, "proc"), os.path.join(temp.name, "sessions")
        os.makedirs(f"{self.proc}/net")
        os.makedirs(self.sessions)
        with open(f"{self.proc}/stat", "w") as f:
            f.write(f"cpu 0 0\nbtime {BOOT}\n")
        with open(f"{self.proc}/net/tcp", "w") as f:
            f.write("  sl  local rem st\n   0: 0100007F:1F90 00000000:0000 0A 0 0 0 0 0 4242 1\n")
        self.rack = processes.Rack(self.proc)
        self.session = {"pid": 100, "procStart": str(1000 * TICKS), "startedAt": START, "sessionId": SID}
        self.add(100, 1, ["claude"], start=1000)

    def add(self, pid, ppid, words, comm=None, start=1100, mark=SID, out="/dev/null", into="/dev/null", cpu=0, sockets=()):
        d = f"{self.proc}/{pid}"
        os.makedirs(f"{d}/fd", exist_ok=True)
        comm = comm or os.path.basename(words[0])
        fields = ["S", ppid, pid, pid, 0, 0, 0, 0, 0, 0, 0, cpu, 0, 0, 0, 0, 0, 1, 0, start * TICKS, 0, 10]
        with open(f"{d}/stat", "w") as f:
            f.write(f"{pid} ({comm}) " + " ".join(map(str, fields)))
        with open(f"{d}/cmdline", "wb") as f:
            f.write("\0".join(words).encode() + b"\0")
        with open(f"{d}/environ", "wb") as f:
            f.write(b"HOME=/h\0API_KEY=hunter2\0" + (processes.MARK + mark.encode() + b"\0" if mark else b""))
        for n, target in enumerate([into, out, *sockets]):
            if os.path.lexists(f"{d}/fd/{n}"):
                os.remove(f"{d}/fd/{n}")
            os.symlink(target, f"{d}/fd/{n}")

    def shell(self, pid, command, out="socket:[1]", ppid=100, **more):
        quoted = command.replace("'", "'\"'\"'")
        self.add(pid, ppid, ["/bin/bash", "-c", f"source snap && {{ 'eval' '{quoted}' < /dev/null; }}"], out=out, **more)

    def look(self, transcript, live=True, now=START + 100_000):
        return self.rack.look(SID, self.session, live, {SID: transcript}, now, self.sessions)

    def test_running_task_holds_its_processes_and_port(self):
        output = f"/tmp/c/x/{SID}/tasks/b1.output"
        self.shell(200, "python3 -m http.server", out=output)
        self.add(201, 200, ["python3", "-m", "http.server"], out=output, sockets=("socket:[4242]",))
        seen = self.look(jobs(*started("b1", "t1", "Serve the page", "python3 -m http.server", START)))
        task, = seen["tasks"]
        self.assertEqual((task["state"], task["by"], task["title"]), ("running", SID, "Serve the page"))
        row, = task["procs"]
        self.assertEqual((row["name"], row["ports"], row["cpu"], row["since"]), ("python3 http.server", [8080], None, (BOOT + 1100) * 1000))
        self.assertEqual(seen["other"], [])
        self.assertNotIn("hunter2", json.dumps(seen))

    def test_cpu_is_worked_out_between_two_looks(self):
        self.add(200, 100, ["sleeper"], into="/dev/null", cpu=0)
        self.look(jobs())
        self.add(200, 100, ["sleeper"], cpu=TICKS)  # a second of work
        row, = self.look(jobs(), now=START + 102_000)["other"]
        self.assertEqual(row["cpu"], 50)

    def test_finished_and_failed(self):
        seen = self.look(jobs(*started("b1", "t1", "Build", "make", START), *started("b2", "t2", "Test", "make test", START),
                              ended("b1", "completed", START + 1000), ended("b2", "failed", START + 2000, "failed with exit code 1")))
        self.assertEqual({t["id"]: (t["state"], t["code"]) for t in seen["tasks"]}, {"b1": ("done", None), "b2": ("failed", 1)})

    def test_monitor_is_matched_by_its_command(self):
        command = "tail -f a.log | grep --line-buffered 'x'"
        self.shell(200, command)
        self.add(201, 200, ["tail", "-f", "a.log"])
        task, = self.look(jobs(*started("m1", "t1", "Watch", command, START, "Monitor")))["tasks"]
        self.assertEqual([p["name"] for p in task["procs"]], ["tail"])

    def test_command_in_the_foreground(self):
        self.shell(200, "sleep 60")
        self.add(201, 200, ["sleep", "60"])
        call = jobs(started("b1", "t1", "Wait a minute", "sleep 60", START)[0])
        now, = self.look(call)["now"]
        self.assertEqual((now["title"], [p["name"] for p in now["procs"]]), ("Wait a minute", ["sleep"]))

    def test_helpers_are_one_line(self):
        self.add(200, 100, ["python3", "mcp.py"], into="socket:[9]")
        self.add(201, 200, ["node", "child.js"])
        seen = self.look(jobs())
        self.assertEqual((seen["helpers"]["n"], seen["other"]), (2, []))

    def test_detached_process_is_found_by_the_chat_it_names(self):
        self.add(300, 1, ["devserver"])
        self.add(301, 1, ["stranger"], mark="someone-else")
        self.add(302, 1, ["unmarked"], mark="")
        seen = self.look(jobs())
        self.assertEqual([(p["name"], p["away"]) for p in seen["other"]], [("devserver", True)])

    def test_another_chat_is_one_line(self):
        self.add(200, 100, ["claude"])
        open(f"{self.sessions}/200.json", "w").close()
        self.add(201, 200, ["sleep"], mark="other")
        self.assertEqual([p["name"] for p in self.look(jobs())["other"]], ["Claude Code, another chat"])

    def test_reused_process_id(self):
        self.assertTrue(transcripts.alive(self.session, self.proc))
        self.add(100, 1, ["somethingelse"], start=5000, mark="")
        self.assertFalse(transcripts.alive(self.session, self.proc))

    def test_closed_chat(self):
        shutil.rmtree(f"{self.proc}/100")
        self.add(300, 1, ["devserver"])
        seen = self.look(jobs(*started("b1", "t1", "Build", "make", START)), live=False)
        self.assertEqual((seen["open"], seen["tasks"][0]["state"]), (False, "lost"))
        self.assertEqual([p["name"] for p in seen["other"]], ["devserver"])

    def test_task_from_before_the_chat_was_reopened(self):
        task, = self.look(jobs(*started("b1", "t1", "Build", "make", START - 5000)))["tasks"]
        self.assertEqual(task["state"], "lost")

    def test_every_chat_in_one_look(self):
        class Log:
            def __init__(self, j):
                self.jobs = j

        class Chat:
            def __init__(self, j):
                self.log, self.subs = Log(j), {}

        with open(f"{self.sessions}/100.json", "w") as f:
            json.dump(self.session, f)

        class Office:
            claude = os.path.dirname(self.sessions)
            chats = {SID: Chat(jobs(*started("b1", "t1", "Build", "make", START))), "quiet": Chat(jobs())}

            def sessions(_):
                return {SID: self.session}

        office, rack = Office(), processes.Rack(self.proc)
        with mock.patch.object(office, "sessions", wraps=office.sessions) as sessions, mock.patch.object(rack, "net", wraps=rack.net) as net:
            seen = rack.all(office, START + 100_000)
        self.assertEqual([c["id"] for c in seen["chats"]], [SID])
        self.assertEqual((sessions.call_count, net.call_count), (1, 1))  # not once for each chat


if __name__ == "__main__":
    unittest.main()

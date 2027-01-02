"""Run separately from Claude tests so Office imports have an isolated environment."""

import http.client
import json
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import service
from service import Board, Sessions, office


class CodexTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.folder = self.home / "sessions/2027/01/02"
        self.folder.mkdir(parents=True)
        self.sid = str(uuid4())
        self.path = self.create(self.sid)
        self.rooms = Sessions(self.home, ("test", "person"))
        self.now = 1798848000000

    def create(self, sid, part="", **kw):
        meta = dict(
            id=sid,
            cwd=str(self.home),
            source="vscode",
            creator_account_id="test",
            creator_user_id="person",
            timestamp="2027-01-02T00:00:00Z",
        )
        meta.update(kw)
        path = self.folder / f"rollout-date-{sid}{part}.jsonl"
        path.write_text(json.dumps(dict(type="session_meta", payload=meta)) + "\n")
        return path

    def append(self, kind, path=None, **kw):
        with (path or self.path).open("a") as f:
            print(
                json.dumps(
                    dict(
                        type="event_msg",
                        timestamp="2027-01-02T00:00:00Z",
                        payload=dict(type=kind, turn_id="one", **kw),
                    )
                ),
                file=f,
            )

    def test_segments(self):
        self.append("task_started")
        self.append("item_completed", item=dict(type="UserMessage", content=[dict(text="first")]))
        self.rooms.poll(self.now)
        part = self.create(self.sid, "_" + str(uuid4()), timestamp="2027-01-02T00:00:01Z")
        self.append("item_completed", part, item=dict(type="AgentMessage", content=[dict(text="second")]))
        self.append("turn_aborted", part)
        self.assertEqual(len(self.rooms.poll(self.now + 5000)), 1)
        t = self.rooms.by_id[self.sid]
        self.assertEqual(t.action, "Turn interrupted")
        self.assertEqual([e["k"] for e in t.events], ["user", "say", "over", "end"])
        self.rooms.poll(self.now + 6000)
        self.assertEqual(len(t.events), 4)

    def test_filter_and_parent(self):
        self.create(str(uuid4()), source="exec")
        self.create(str(uuid4()), creator_account_id="other")
        self.create(str(uuid4()), thread_source="guardian_review")
        self.create(str(uuid4()), source={"subagent": {"thread_spawn": {"parent_thread_id": self.sid}}})
        chats = self.rooms.poll(self.now)
        self.assertEqual([len(c["agents"]) for c in chats], [2])
        self.assertFalse(chats[0]["agents"][1]["can"])

    def test_partial_and_private(self):
        self.append("task_started")
        self.append("item_completed", item=dict(type="Reasoning", raw_content="hidden"))
        with self.path.open("a") as f:
            f.write('{"type":"event_msg","payload":{"type":"task_complete"}}')
        self.assertEqual(self.rooms.poll(self.now)[0]["state"], "thinking")
        self.assertFalse(self.rooms.by_id[self.sid].events)
        with self.path.open("a") as f:
            f.write("\n")
        self.assertEqual(self.rooms.poll(self.now)[0]["state"], "idle")

    def test_plan_and_story(self):
        self.append(
            "item_completed",
            item=dict(
                type="McpToolCall",
                server="codex_office",
                tool="office_steps",
                arguments={"steps": ["a", "b", "c"], "done": 2},
                status="completed",
            ),
        )
        self.append(
            "item_completed", item=dict(type="CommandExecution", command="echo SECRET", status="completed")
        )
        self.assertEqual(self.rooms.poll(self.now)[0]["agents"][0]["done"], 2)
        self.assertNotIn("SECRET", json.dumps(self.rooms.detail(self.sid)))
        self.assertEqual(
            len(self.rooms.by_id[self.sid].page(None, 2, self.rooms.by_id[self.sid].version)["events"]), 2
        )

    def board(self):
        self.append("task_started")
        db = office.open_db(str(self.home))
        self.addCleanup(db.close)
        names = office.Names(db, json.loads((service.ROOT / "cast/cast.json").read_text()))
        board = Board(self.rooms, names, db)
        board.cli = "codex"
        board.tick()
        return board

    def test_controls(self):
        board = self.board()
        with office.Server(("127.0.0.1", 0), service.Handler) as server:
            port = server.server_port
            service.Handler.port = port
            service.Handler.live = board
            service.Handler.token = "fixture"
            threading.Thread(target=server.serve_forever, daemon=True).start()

            def post(path, key):
                client = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
                try:
                    client.request(
                        "POST",
                        path,
                        json.dumps(dict(id=self.sid, text="hello")),
                        {
                            "Content-Type": "application/json",
                            "Origin": f"http://127.0.0.1:{port}",
                            "X-Office": "1",
                            "X-Codex-Key": key,
                        },
                    )
                    return client.getresponse().status
                finally:
                    client.close()

            try:
                with patch.object(subprocess, "run") as run:
                    run.return_value.returncode = 0
                    self.assertEqual(post("/api/note", "bad"), 403)
                    self.assertEqual(post("/api/unlock", "fixture"), 200)
                    self.assertGreater(board.unlocked_until, time.monotonic())
                    for path in ("/api/stop", "/api/new", "/api/summary", "/api/hook", "/api/hold"):
                        self.assertEqual(post(path, "fixture"), 404)
                    run.assert_not_called()
                    self.assertEqual(post("/api/note", "fixture"), 200)
                    self.assertEqual(
                        run.call_args.args[0], ["codex", "queue", "--thread", self.sid, "--message=hello"]
                    )
            finally:
                server.shutdown()

    def test_managed_turn(self):
        """Exercise the installed Codex binary without using account credentials or paid inference."""
        import http.server
        import os
        import shutil

        cli = shutil.which("codex")
        if not cli:
            self.skipTest("No Codex CLI")
        received = threading.Event()
        finish = threading.Event()

        class Fixture(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.end_headers()
                self.wfile.write(
                    b'event: response.created\ndata: {"type":"response.created","response":{"id":"fixture"}}\n\n'
                )
                self.wfile.flush()
                received.set()
                finish.wait(15)

        b = self.board()
        b.cli = cli
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as model:
            threading.Thread(target=model.serve_forever, daemon=True).start()
            (self.home / "config.toml").write_text(f"""model_provider="fixture"
model="gpt-5"
[model_providers.fixture]
name="fixture"
base_url="http://127.0.0.1:{model.server_port}/v1"
wire_api="responses"
""")
            env = dict(HOME=str(self.home), CODEX_HOME=str(self.home), PATH=os.environ["PATH"])
            try:
                with patch.dict(os.environ, env, clear=True), patch.object(service, "DATA", self.home):
                    sid = b.create("elsewhere", "test")
                    self.assertTrue(received.wait(5))
                    for _ in range(40):
                        b.office.next_scan = 0
                        b.tick()
                        if b.visible(sid):
                            break
                        time.sleep(0.05)
                    self.assertTrue(b.visible(sid))
                    runtime = b.owned[sid]
                    turn = runtime.turn
                    self.assertTrue(turn)
                    self.assertTrue(b.queue(sid, "wrong", "stale"))
                    self.assertIsNone(b.queue(sid, "new instruction", turn))
                    with self.assertRaises(service.RuntimeErrorReply):
                        runtime.interrupt("stale")
                    runtime.interrupt(turn)
                    for _ in range(50):
                        if not runtime.turn:
                            break
                        time.sleep(0.05)
                    self.assertIsNone(runtime.turn)
            finally:
                finish.set()
                for r in b.owned.values():
                    r.close()
                model.shutdown()

    def test_private_hook(self):
        board = self.board()
        board.unlocked_until = time.monotonic() + 60
        path = self.home / ".local/share/codex-office"
        path.mkdir(parents=True)
        with service.socketserver.ThreadingUnixStreamServer(
            str(path / "approvals.sock"), service.Approval
        ) as sock:
            sock.live = board
            threading.Thread(target=sock.serve_forever, daemon=True).start()
            try:
                data = dict(
                    hook_event_name="PermissionRequest",
                    tool_name="Bash",
                    tool_input={"command": "echo demo"},
                    cwd=str(self.home),
                    session_id=self.sid,
                    turn_id="one",
                )
                with subprocess.Popen(
                    [sys.executable, "-I", "-S", str(service.ROOT / "codex/hook.py")],
                    env={"HOME": str(self.home)},
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    text=True,
                ) as p:
                    p.stdin.write(json.dumps(data))
                    p.stdin.close()
                    for _ in range(100):
                        if board.asks.of():
                            break
                        time.sleep(0.02)
                    key = board.chat(self.sid)["asks"][0]["key"]
                    self.assertIsNone(board.asks.answer(key, {"allow": False}))
                    self.assertTrue(board.asks.answer(key, {"allow": True}))
                    self.assertEqual(
                        json.load(p.stdout)["hookSpecificOutput"]["decision"]["behavior"], "deny"
                    )
            finally:
                sock.shutdown()


if __name__ == "__main__":
    unittest.main()

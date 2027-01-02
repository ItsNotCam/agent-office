"""Standalone Codex Office. Shares the Office presentation layer, never the Claude runtime."""

import hmac
import json
import os
import socketserver
import subprocess
import sys
import threading
import time
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
DATA = Path.home() / ".local/share/codex-office"
os.environ.update(OFFICE_DATA=str(DATA), OFFICE_PORT="8771", OFFICE_TAILNET="off")
sys.path[:0] = [str(ROOT / "server"), str(ROOT / "codex")]
import office
from managed import Runtime, RuntimeErrorReply
from sessions import Sessions


class Board(office.Live):
    def __init__(self, source, names, db):
        super().__init__(source, names, office.version())
        self.db = db
        self.controls = self
        self.pending = {}
        self.unlocked_until = 0
        self.owned = {}
        self.creating = threading.Lock()

    def tick(self):
        with self.lock:
            hidden = set(office.covers(self.db))
            self.chats = [
                c
                for c in self.office.poll(int(time.time() * 1000))
                if ("left", c["id"]) not in hidden and ("away", c["home"]["key"]) not in hidden
            ]
            for c in self.chats:
                sid = c["id"]
                if sid in self.owned:
                    runtime = self.owned[sid]
                    a = c["agents"][0]
                    a.update(way="managed", turn=runtime.turn)
                    if runtime.error:
                        a.update(way=None, can=False, state="failed", act=runtime.error)
                        c["state"] = "failed"
                    elif runtime.turn and a["state"] in ("idle", "dormant"):
                        a.update(state="thinking", act="Waiting for Codex")
                        c["state"] = "thinking"
                if sid in self.pending:
                    events = self.office.by_id[sid].events
                    self.pending[sid] = [
                        n
                        for n in self.pending[sid]
                        if not any(
                            e["k"] == "user" and e["at"] >= n["at"] and e["text"] == n["text"]
                            for e in events[-120:]
                        )
                    ]
                    if self.pending[sid]:
                        c["agents"][0]["note"] = "waiting"
            self.names.dress(self.chats)
            self.asks.dress(self.chats)
            body = json.dumps(dict(chats=self.chats, ver=self.ver, provider="codex"), separators=(",", ":"))
        with self.cond:
            if body != self.body:
                self.body = body
                self.n += 1
                self.cond.notify_all()

    def visible(self, aid):
        return any(a["id"] == aid for c in self.chats for a in c["agents"])

    def detail(self, aid):
        with self.lock:
            return self.office.detail(aid) if self.visible(aid) else None

    def chat(self, aid, before=None, after=None, file=None):
        with self.lock:
            if not self.visible(aid):
                return None
            page = self.office.by_id[aid].page(before, after, file)
            page["notes"] = list(self.pending.get(aid, []))
            page["asks"] = [
                dict(key=a["key"], agent=a["agent"], at=a["at"], **a["view"]) for a in self.asks.of(aid)
            ]
            return page

    def leave(self, sid):
        with self.lock:
            if not self.visible(sid):
                return "Unknown thread"
            office.leave(self.db, sid)
        self.wake.set()

    def leave_repo(self, key):
        with self.lock:
            if not any(c["home"]["key"] == key for c in self.chats):
                return "Unknown project"
            office.leave_repo(self.db, key, [])
        self.wake.set()

    def rack(self, sid):
        return dict(id=sid, open=False, tasks=[], now=[], other=[], helpers=dict(n=0, mem=0))

    def racks_all(self):
        return {"chats": []}

    def create(self, key, text):
        with self.creating:
            with self.lock:
                if key == "elsewhere":
                    cwd = DATA / "workspace"
                    cwd.mkdir(mode=0o700, exist_ok=True)
                elif any(c["home"]["key"] == key for c in self.chats) and Path(key).is_dir():
                    cwd = Path(key)
                else:
                    raise RuntimeErrorReply("Choose a visible project")
            runtime = Runtime(self.cli, cwd, self)
            sid = None
            try:
                sid = runtime.start()
                with self.lock:
                    self.owned[sid] = runtime
                    self.office.managed.add(sid)
                runtime.message(text, None)
                self.office.next_scan = 0
                self.wake.set()
                return sid
            except Exception:
                runtime.close()
                with self.lock:
                    self.owned.pop(sid, None)
                    self.office.managed.discard(sid)
                raise

    def queue(self, sid, text, expected=None):
        with self.lock:
            if not any(c["id"] == sid for c in self.chats):
                return "Only a visible lead thread can receive messages"
        if sid in self.owned:
            try:
                self.owned[sid].message(text, expected)
            except RuntimeErrorReply as e:
                return str(e)
            return None
        if expected:
            return "This chat is no longer managed by Office"
        now = int(time.time() * 1000)
        try:
            result = subprocess.run(
                [self.cli, "queue", "--thread", sid, "--message=" + text],
                stdin=subprocess.DEVNULL,
                capture_output=True,
                timeout=12,
                check=False,
            )
        except subprocess.TimeoutExpired:
            return "Delivery uncertain. Check Codex before retrying"
        except (ValueError, OSError):
            return "Could not start the Codex CLI"
        if result.returncode:
            return "Codex could not queue this message. Check the desktop thread"
        with self.lock:
            self.pending[sid] = (
                self.pending.get(sid, [])
                + [dict(n=time.time_ns() // 1000, text=text, at=now, pasted=[], sent=None)]
            )[-50:]
        self.wake.set()


class Handler(office.Handler):
    def paired(self):
        return False

    def do_GET(self):
        if not self.ours() or not self.local():
            return
        path = urlparse(self.path).path
        if path == "/api/me":
            return self.reply(200, json.dumps(dict(local=True, paired=False, hooks=True)), "application/json")
        if path == "/api/reports":
            return self.reply(200, "[]", "application/json")
        if path in ("/api/chat/image", "/api/paste", "/pair", "/pair.html"):
            return self.refuse(404, "Unavailable")
        super().do_GET()

    def do_POST(self):
        self.close_connection = True
        self.connection.settimeout(10)
        if not self.ours() or not self.local():
            return
        if self.path not in (
            "/api/note",
            "/api/answer",
            "/api/leave",
            "/api/leave-repo",
            "/api/managed",
            "/api/interrupt",
            "/api/unlock",
        ):
            return self.refuse(404, "Unsupported Codex action")
        if (
            self.headers.get("Origin") not in ["http://" + h for h in self.hosts()]
            or self.headers.get("X-Office") != "1"
            or self.headers.get_content_type() != "application/json"
            or not hmac.compare_digest(self.headers.get("X-Codex-Key", "").encode(), self.token.encode())
        ):
            return self.refuse(403, "Unlock with the key from ~/.local/share/codex-office/office key")
        try:
            data = json.loads(self.body(office.SMALL))
            if not isinstance(data, dict) or not isinstance(data.get("id"), str):
                raise ValueError()
        except (TypeError, ValueError, RecursionError):
            return self.refuse(400, "Invalid request")
        if self.path == "/api/unlock":
            self.live.unlocked_until = time.monotonic() + 25
            return self.reply(200, '{"ok":true}', "application/json")
        if self.path == "/api/interrupt":
            runtime = self.live.owned.get(data["id"])
            if not runtime or not self.live.visible(data["id"]):
                return self.refuse(400, "Only managed chats can be stopped")
            try:
                runtime.interrupt(data.get("turn"))
                return self.reply(200, '{"ok":true}', "application/json")
            except RuntimeErrorReply as e:
                return self.refuse(409, str(e))
        if self.path in ("/api/note", "/api/managed"):
            text = data.get("text")
            if not isinstance(text, str) or not 0 < len(text.strip()) <= 8000 or data.get("pictures"):
                return self.refuse(400, "Use a text message up to 8000 characters")
            if self.path == "/api/managed":
                try:
                    sid = self.live.create(data["id"], text.strip())
                    return self.reply(200, json.dumps({"id": sid}), "application/json")
                except (RuntimeErrorReply, OSError, KeyError) as e:
                    return self.refuse(400, str(e))
            return self.easy(lambda sid: self.live.queue(sid, text.strip(), data.get("turn")), data)
        if self.path == "/api/answer":
            return self.easy(lambda key: self.live.asks.answer(key, data), data)
        return self.easy(self.live.leave if self.path == "/api/leave" else self.live.leave_repo, data)


class Approval(socketserver.StreamRequestHandler):
    """The private hook socket only accepts requests. Decisions come from the local UI."""

    def handle(self):
        self.connection.settimeout(4)
        try:
            d = json.loads(self.rfile.readline(65536))
            sid = d["session_id"]
            args = d["tool_input"]
            live = self.server.live
            with live.lock:
                t = live.office.by_id.get(sid)
                if (
                    not t
                    or live.unlocked_until < time.monotonic()
                    or sid in live.owned
                    or not live.visible(sid)
                    or d.get("cwd") != t.meta["cwd"]
                    or d.get("tool_name") != "Bash"
                    or not args.get("command")
                    or not d.get("turn_id")
                    or d["turn_id"] != t.turn
                ):
                    return
            request = dict(
                session_id=sid, tool_name="Bash", tool_input={**args, "Working directory": d["cwd"]}
            )
            decision = live.asks.hold(request, self.connection)
            if decision:
                self.wfile.write(json.dumps(decision).encode() + b"\n")
        except (OSError, AttributeError, ValueError, TypeError, KeyError):
            return


def main():
    os.umask(0o077)
    config = json.loads((DATA / "settings.json").read_text())
    db = office.open_db()
    names = office.Names(db, json.loads((ROOT / "cast/cast.json").read_text()))
    live = Board(Sessions(config["home"], config["account"]), names, db)
    live.cli = config["cli"]
    Handler.live, Handler.token = live, office.token()
    http = office.Server(("127.0.0.1", 8771), Handler)
    live.tick()
    path = DATA / "approvals.sock"
    if path.is_socket():
        path.unlink()
    approvals = socketserver.ThreadingUnixStreamServer(str(path), Approval)
    approvals.live = live
    for fn in (live.run, approvals.serve_forever):
        threading.Thread(target=fn, daemon=True).start()
    http.serve_forever()


if __name__ == "__main__":
    main()

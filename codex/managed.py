"""One private stdio runtime per Office-created chat. No attaching to desktop threads."""

import json
import queue
import secrets
import subprocess
import threading
import time

import asks


class RuntimeErrorReply(Exception):
    pass


class Runtime:
    def __init__(self, cli, cwd, board):
        self.board = board
        self.cwd = cwd
        self.sid = self.turn = self.error = None
        self.lock = threading.RLock()
        self.send_lock = threading.Lock()
        self.pending = {}
        self.requests = {}
        self.process = subprocess.Popen(
            [cli, "app-server", "--stdio"],
            cwd=cwd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        threading.Thread(target=self.read, daemon=True).start()

    def write(self, data):
        try:
            with self.send_lock:
                self.process.stdin.write(json.dumps(data) + "\n")
                self.process.stdin.flush()
        except (ValueError, OSError) as e:
            raise RuntimeErrorReply("Codex disconnected") from e

    def rpc(self, method, **params):
        key = secrets.token_hex(12)
        response = queue.Queue()
        with self.lock:
            self.pending[key] = response
        try:
            self.write(dict(method=method, id=key, params=params))
            reply = response.get(timeout=18)
            if "error" in reply:
                raise RuntimeErrorReply(f"Codex rejected {method}. Check the thread before retrying.")
            return reply["result"]
        except queue.Empty as e:
            raise RuntimeErrorReply("Codex response timed out. Check the thread before retrying.") from e
        finally:
            with self.lock:
                self.pending.pop(key, None)

    def start(self):
        self.rpc("initialize", clientInfo=dict(name="codex_office", version="1.0"))
        self.write(dict(method="initialized"))
        self.sid = self.rpc("thread/start", cwd=str(self.cwd), sandbox="read-only")["thread"]["id"]
        return self.sid

    def message(self, text, expected):
        if expected != self.turn:
            raise RuntimeErrorReply("The active turn changed. Refresh and try again.")
        items = [dict(type="text", text=text)]
        if expected:
            self.rpc("turn/steer", threadId=self.sid, expectedTurnId=expected, input=items)
        else:
            self.rpc("turn/start", threadId=self.sid, input=items)

    def interrupt(self, expected):
        if not expected or self.turn != expected:
            raise RuntimeErrorReply("That turn has already ended")
        self.rpc("turn/interrupt", threadId=self.sid, turnId=expected)

    def read(self):
        try:
            for line in self.process.stdout:
                data = json.loads(line)
                if "method" in data:
                    self.event(data)
                else:
                    with self.lock:
                        waiting = self.pending.get(data.get("id"))
                        if waiting:
                            waiting.put(data)
        except (RuntimeErrorReply, ValueError, OSError, KeyError):
            pass
        finally:
            self.error = "Codex disconnected"
            with self.lock:
                for q in self.pending.values():
                    q.put({"error": self.error})
            self.clear()
            self.board.wake.set()

    def clear(self, key=None):
        with self.board.asks.lock:
            for k in list(self.requests) if key is None else [key]:
                entry = self.requests.pop(k, None)
                if entry:
                    self.board.asks.open.pop(entry["key"], None)
                    entry["done"].set()

    def event(self, data):
        method = data["method"]
        p = data.get("params") or {}
        if "id" in data:
            return self.request(data["id"], method, p)
        if not self.sid or p.get("threadId") != self.sid:
            return
        if method == "turn/started":
            self.turn = p["turn"]["id"]
        elif method == "turn/completed" and self.turn == p["turn"]["id"]:
            self.turn = None
            self.clear()
        elif method == "serverRequest/resolved":
            self.clear(p["requestId"])
        else:
            return
        self.board.wake.set()

    def request(self, rid, method, p):
        # Only a complete local command can be approved. Decline broader or unknown grants.
        if method == "item/permissions/requestApproval":
            return self.write(dict(id=rid, result={"permissions": {}}))
        if method not in ("item/commandExecution/requestApproval", "item/fileChange/requestApproval"):
            return self.write(dict(id=rid, error=dict(code=-32601, message="Unsupported Office request")))
        view = None
        if (
            method == "item/commandExecution/requestApproval"
            and self.turn
            and p.get("turnId") == self.turn
            and p.get("threadId") == self.sid
            and p.get("command")
            and p.get("cwd")
            and not p.get("networkApprovalContext")
            and not p.get("additionalPermissions")
            and "accept" in (p.get("availableDecisions") or ["accept"])
        ):
            view = asks.shown(
                "Bash",
                {"command": p["command"], "Working directory": p["cwd"], "Reason": p.get("reason") or ""},
            )
        if not view:
            return self.write(dict(id=rid, result={"decision": "decline"}))
        key = secrets.token_urlsafe(16)
        entry = dict(
            key=key,
            agent=self.sid,
            chat=self.sid,
            tool="Bash",
            view=view,
            at=int(time.time() * 1000),
            done=threading.Event(),
            decision=None,
        )
        with self.board.asks.lock:
            self.requests[rid] = entry
            self.board.asks.open[key] = entry
        self.board.wake.set()
        threading.Thread(target=self.decide, args=(rid, entry), daemon=True).start()

    def decide(self, rid, entry):
        entry["done"].wait(120)
        with self.board.asks.lock:
            if self.requests.get(rid) is not entry:
                return
            decision = entry["decision"] or {}
            self.board.asks.open.pop(entry["key"], None)
            self.requests.pop(rid)
        try:
            self.write(
                dict(
                    id=rid,
                    result={"decision": "accept" if decision.get("behavior") == "allow" else "decline"},
                )
            )
        except RuntimeErrorReply:
            pass
        self.board.wake.set()

    def close(self):
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=4)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()
        self.process.stdin.close()
        self.process.stdout.close()

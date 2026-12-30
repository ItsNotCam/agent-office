"""Start a chat whose program has stopped, with the user's message as its next one: `claude --bg --resume <id>`.

The chat carries on in Claude Code's background service under the same id, and listens for later messages like any other. Only a
message from the page does this, and only for a chat with no program: resuming one that is running would start a copy.
"""
import json
import os
import re
import shutil
import subprocess
import threading
import time

import transcripts
from reports import program

WAIT, START = 45, 30  # seconds for the message to show up in the chat, and for the command to answer
HEAD = 200  # lines read in search of the folder a chat was opened in
STARTED = re.compile(r"backgrounded\W+([0-9a-f]{8})")
STUCK = ("It didn't start, perhaps because Claude Code is asking something first. Open it in the Claude app to see.")


def run(args, folder):
    """Claude Code's own command. In a scope of its own, or what it starts would end whenever the office restarts."""
    scope = ["systemd-run", "--user", "--scope", "--collect", "--quiet", "--"] if shutil.which("systemd-run") else []
    return subprocess.run([*scope, *args], capture_output=True, text=True, timeout=START, cwd=folder, stdin=subprocess.DEVNULL,
                          env={k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")})


def opened_in(path):
    """The folder the chat was opened in, which it has to be resumed from. None if it can't be told or has gone."""
    name = os.path.basename(os.path.dirname(path))
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for _, line in zip(range(HEAD), f):
                try:
                    folder = json.loads(line).get("cwd")
                except (ValueError, AttributeError):
                    continue
                if isinstance(folder, str) and transcripts.slug(folder) == name:
                    return folder if os.path.isdir(folder) else None
    except OSError:
        pass
    return None


def said(path, after):
    """Whether a message has been written to the chat past this many bytes."""
    try:
        with open(path, "rb") as f:
            f.seek(after)
            return re.search(rb'"type": ?"user"', f.read()) is not None
    except OSError:
        return False


class Waker:
    def __init__(self, program=program, run=run, wait=WAIT):
        self.program, self.run, self.wait = program, run, wait
        self.busy, self.lock = set(), threading.Lock()

    def wake(self, sid, path, text, running):
        """Give a stopped chat its next message. `running()` says whether it has a program by now. Returns why it couldn't, or None."""
        with self.lock:
            if sid in self.busy:
                return "It's still waking up. Send that again in a moment."
            self.busy.add(sid)
        try:
            return self.start(sid, path, text, running)
        finally:
            with self.lock:
                self.busy.discard(sid)

    def start(self, sid, path, text, running):
        claude, folder = self.program(), opened_in(path)
        if not claude:
            return "The claude command wasn't found on this computer."
        if not folder:
            return "The folder this chat was opened in is gone."
        if running():
            return "It's running again. Send that once more."
        try:
            before = os.path.getsize(path)
            out = self.run([claude, "--bg", "--resume", sid, "--", text], folder)
        except (OSError, subprocess.SubprocessError):
            return "Claude Code couldn't start this chat."
        found = STARTED.search(out.stdout or "")
        if out.returncode or not found:
            why = " ".join((out.stderr or out.stdout or "").split())[:200]
            return "Claude Code couldn't start this chat" + (f": {why}" if why else ".")
        if found[1] != sid[:8]:  # it was running after all, so this is a copy
            self.stop(claude, found[1], folder)
            return "It was already running, so nothing was sent. Send that once more."
        until = time.monotonic() + self.wait
        while not said(path, before):
            if time.monotonic() > until:
                self.stop(claude, found[1], folder)  # or it would sit there, out of reach
                return STUCK
            time.sleep(0.3)
        return None

    def stop(self, claude, short, folder):
        try:
            self.run([claude, "stop", short], folder)
        except (OSError, subprocess.SubprocessError):
            pass

"""Start a chat whose program has stopped, with the user's message as its next one: `claude --bg --resume <id>`. And stop it again once it has finished.

The chat carries on in Claude Code's background service under the same id, and listens for later messages like any other. Only a
message from the page does this, and only for a chat with no program: resuming one that is running would start a copy.

The Claude app won't open a chat that runs there, and Claude Code leaves it running for about an hour after its turn. So the office
stops the ones it started itself once they have answered and nothing of theirs is going on, and still shows the state they ended in.
"""
import json
import os
import re
import shutil
import sqlite3
import subprocess
import threading
import time

import transcripts
from reports import program

WAIT, START = 45, 30  # seconds for the message to show up in the chat, and for the command to answer
HOLD = 30_000  # ms a chat has to have been finished before it's stopped
GOES = 5  # seconds a program gets to end once it's told to
HEAD = 200  # lines read in search of the folder a chat was opened in
STARTED = re.compile(r"backgrounded\W+([0-9a-f]{8})")
HELPING = ("working", "thinking", "quiet", "waiting", "needs")  # states of a subagent that isn't done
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


def program_of(session):
    """What tells a chat's program from any other: its process id, and when that process started, as ids are used again."""
    return int(session["pid"]), str(session.get("procStart"))


def said(path, after):
    """Whether a message has been written to the chat past this many bytes."""
    try:
        with open(path, "rb") as f:
            f.seek(after)
            return re.search(rb'"type": ?"user"', f.read()) is not None
    except OSError:
        return False


def log(*said):
    print(time.strftime("%H:%M:%S"), *said, flush=True)


def released(db):
    """The chats that were stopped here and not used since."""
    return {sid for sid, in db.execute("select id from woken where off is not null")}


def resting(session, job):
    """Whether a chat in the background service is between turns, with no terminal attached and nothing in flight that would give it another
    turn: a command, a subagent, a scheduled job. `job` is what the service keeps about it. If they don't say, it isn't."""
    flight = (job or {}).get("inFlight")
    return (session.get("kind") == "bg" and session.get("status") == "idle" and session.get("unwatched") is True
            and isinstance(flight, dict) and flight.get("tasks") == flight.get("queued") == 0)


def answered(chat, log, since):
    """Whether a chat on the board has ended the turn it was started for, and it's up to the user to go on."""
    lead, *helpers = chat["agents"]
    return (log.phase in ("ended", "failed", "stopped") and (log.woke or 0) >= since
            and (lead["state"] in ("idle", "dormant", "failed") or bool(lead.get("offer")))
            and not any(a["state"] in HELPING for a in helpers) and not any(a.get("asks") for a in chat["agents"])
            and not (chat.get("asks") or {}).get("open"))  # the chat's own "asks" is a report or summary it has yet to give


class Waker:
    """Starts chats, and stops the ones it started. Those are kept in the database, so a restart of the office doesn't leave them running."""

    def __init__(self, db, program=program, run=run, wait=WAIT):
        self.db, self.program, self.run, self.wait = db, program, run, wait
        self.busy, self.lock = {}, threading.Condition()  # chat id -> "wake" or "stop", while that goes on
        self.since = {}  # chat id -> since when it has been finished
        self.woken = {sid: {"program": (pid, start), "at": at, "off": off} for sid, pid, start, at, off in db.execute("select id, pid, start, at, off from woken")}

    def write(self, sql, *args):
        try:
            with self.lock, self.db:  # a write that fails is undone, or its lock would keep everyone else out of the database
                self.db.execute(sql, args)
        except sqlite3.Error as e:
            log("couldn't save which chats the office started:", repr(e))

    def forget(self, sid):
        self.since.pop(sid, None)
        if self.woken.pop(sid, None):
            self.write("delete from woken where id = ?", sid)

    def mark(self, sid, off):
        """`off`: when the chat was stopped here, or None if it's running after all."""
        self.woken[sid]["off"] = off
        self.write("update woken set off = ? where id = ?", off, sid)

    def released(self):
        return {sid for sid, w in list(self.woken.items()) if w["off"]}

    def wake(self, sid, path, text, running):
        """Give a stopped chat its next message. `running()` gives the session of its program, if it has one by now. Returns why it couldn't, or None."""
        with self.lock:
            self.lock.wait_for(lambda: self.busy.get(sid) != "stop", START + GOES)  # it's only just being stopped, which takes a moment
            if sid in self.busy:
                return "It's still waking up. Send that again in a moment."
            self.busy[sid] = "wake"
        try:
            at = int(time.time() * 1000)
            why = self.start(sid, path, text, running)
            if not why:
                self.keep(sid, running, at)
            return why
        finally:
            self.free(sid)

    def free(self, sid):
        with self.lock:
            del self.busy[sid]
            self.lock.notify_all()

    def keep(self, sid, running, at):
        """Remember which program a chat was started as: only that one may be stopped, never one the user started."""
        until = time.monotonic() + min(self.wait, GOES)
        while not (session := running()) and time.monotonic() < until:
            time.sleep(0.1)
        self.forget(sid)
        if not session or session.get("kind") != "bg":
            return log("can't tell which program chat", sid[:8], "was started as, so it won't be stopped")
        self.woken[sid] = {"program": program_of(session), "at": at, "off": None}
        self.write("insert or replace into woken values (?, ?, ?, ?, null)", sid, *program_of(session), at)

    def see(self, chats, logs, sessions, job, unsent, now):
        """One poll: stop the chats that have been finished for a while. Returns those with a message that came just as they were stopped.

        `sessions()` gives chat id -> session, of those with a program. `job` and `unsent` take a chat id, and give what the background
        service keeps about it and whether it has a message to come."""
        shown, late = {c["id"]: c for c in chats}, []
        with self.lock:  # so none starts or stops halfway through this
            running = sessions()
            for sid, w in list(self.woken.items()):
                session = running.get(sid)
                if sid in self.busy:
                    continue
                if program_of(session) != w["program"] if session else not w["off"] or now - w["off"] > transcripts.KEEP:
                    self.forget(sid)  # with a program: it was opened elsewhere. Without: it ended by itself, or it's off the board by now
                elif not session:
                    if unsent(sid):
                        late.append(sid)
                else:
                    if w["off"]:  # the office was closed while it stopped this one
                        self.mark(sid, None)
                    if not resting(session, job(sid)) or unsent(sid) or sid in shown and not answered(shown[sid], logs[sid], w["at"]):
                        self.since.pop(sid, None)
                    elif now - self.since.setdefault(sid, now) >= HOLD:
                        self.release(sid, lambda sid=sid: sessions().get(sid), now)
        return late

    def release(self, sid, running, now):
        """Stop a finished chat, without holding up the poll. If that fails, it's tried again once the chat has been finished for as long again."""
        with self.lock:
            self.busy[sid] = "stop"
        self.since.pop(sid, None)
        self.mark(sid, now)  # before it stops, so that no poll finds it closed, and nothing is handed to it any more

        def go():
            try:
                why = self.stop(self.program(), sid[:8])
                until = time.monotonic() + (0 if why else GOES)
                while running():
                    if time.monotonic() >= until:
                        why or log("couldn't stop chat", sid[:8] + ": it's still running")
                        return self.mark(sid, None)
                    time.sleep(0.1)
            finally:
                self.free(sid)
        t = threading.Thread(target=go, daemon=True)
        t.start()
        return t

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
            self.stop(claude, found[1])
            return "It was already running, so nothing was sent. Send that once more."
        until = time.monotonic() + self.wait
        while not said(path, before):
            if time.monotonic() > until:
                self.stop(claude, found[1])  # or it would sit there, out of reach
                return STUCK
            time.sleep(0.3)
        return None

    def stop(self, claude, short):
        """Stop a chat in the background service by the start of its id. Returns why it couldn't, or None."""
        try:
            out = self.run([claude or "claude", "stop", short], None)
            why = (" ".join((out.stderr or out.stdout or "").split())[:200] or f"exit code {out.returncode}") if out.returncode else None
        except (OSError, subprocess.SubprocessError) as e:
            why = repr(e)
        if why:
            log("couldn't stop chat", f"{short}:", why)
        return why

"""Controls: notes and stops for agents, sending failed helpers home, and which browsers may send them.

A note or stop waits in SQLite. While one is pending, a marker file <data>/pending/<id>
tells the hook script to ask the office; without it the script leaves at once.
"""
import hashlib
import hmac
import ipaddress
import os
import re
import secrets
import subprocess
import threading
import time

import transcripts

ID = re.compile(r"[A-Za-z0-9_-]{1,128}")  # safe as a file name
GONE = ("done", "stopped", "closed")
REPORTS = ("SubagentHandback", "StructuredOutput")  # a stopped agent may still deliver its report
CARRIES = ("PreToolUse", "PostToolUse", "PostToolUseFailure", "UserPromptSubmit")  # events whose answer can hold a note
SHOWN = 5 * 60_000  # ms "delivered" stays on the page
LONGEST = 8000  # characters in a note
ROOM = 9000  # characters of notes in one answer: Claude Code puts anything over 10,000 in a file instead
NUDGES, AGAIN = 2, 60_000  # tries at waking a chat for a note, and ms between them
ASLEEP = ("idle", "dormant", "waiting", "failed")  # states of a chat between turns
CODE_LIFE = 10 * 60_000
YEAR = 365 * 24 * 3600
TRIES, MINUTE = 5, 60  # wrong codes allowed, per so many seconds
STOP = ("The user stopped this agent from Agent Office. Start nothing new and call no more tools: "
        "report what is finished and what isn't, then end.")
NOTE = "Note from the user, sent through Agent Office: "


def now_ms():
    return int(time.time() * 1000)


def shut(chat):
    """Whether a chat has no program. One the office stopped still shows the state it ended in."""
    return chat.get("state") == "closed" or bool(chat.get("off"))


def digest(secret):
    return hashlib.sha256(secret.encode()).hexdigest()


def label(agent):
    """A short name for a browser, from its user agent."""
    system = next((s for s in ("iPhone", "iPad", "Android", "Windows", "Macintosh", "Linux") if s in agent), "Unknown")
    browser = next((b for b in ("Firefox", "Edg", "Chrome", "Safari") if b in agent), "")
    return f"{system} {'Edge' if browser == 'Edg' else browser}".strip()


def tailnet_ip():
    """This laptop's Tailscale IPv4 address, or None. Only Tailscale's own range counts, so never 0.0.0.0."""
    if os.environ.get("OFFICE_TAILNET") == "off":
        return None
    try:
        out = subprocess.run(["tailscale", "ip", "-4"], capture_output=True, text=True, timeout=5)
        ip = ipaddress.ip_address(out.stdout.split()[0])
    except (OSError, subprocess.SubprocessError, ValueError, IndexError):
        return None
    return str(ip) if out.returncode == 0 and ip in ipaddress.ip_network("100.64.0.0/10") else None


class Controls:
    def __init__(self, db, data):
        self.db, self.folder = db, os.path.join(data, "pending")
        self.ears, self.bells = os.path.join(data, "listening"), os.path.join(data, "wake")
        self.wakes = False  # whether a stopped chat can be started
        self.nudged = {}  # chat id -> (the note it was woken for, how often, when)
        self.lock = threading.RLock()
        self.wrong = []  # when wrong codes came in
        db.execute("create table if not exists notes (n integer primary key, agent text, body text, sent int)")
        if "at" not in [c[1] for c in db.execute("pragma table_info(notes)")]:
            db.execute("alter table notes add column at int")
        db.execute("create table if not exists stops (agent text primary key, lead int, refused int)")
        db.execute("create table if not exists dismissed (agent text primary key, last int)")
        db.execute("create table if not exists heard (chat text primary key)")
        db.execute("create table if not exists codes (hash text primary key, expires int)")
        db.execute("create table if not exists devices (n integer primary key autoincrement, hash text, label text, paired int, used int)")
        db.commit()
        self.heard = {c for c, in db.execute("select chat from heard")}

    def write(self, sql, *args):
        with self.lock:
            n = self.db.execute(sql, args).rowcount
            self.db.commit()
            return n

    def rows(self, sql, *args):
        with self.lock:
            return self.db.execute(sql, args).fetchall()

    # Notes and stops

    def mark(self, agent):
        """Put or take away the agent's marker, to match what is pending."""
        if not ID.fullmatch(agent):
            return
        with self.lock:
            path = os.path.join(self.folder, agent)
            if self.rows("select 1 from notes where agent = ? and sent is null union all select 1 from stops where agent = ?", agent, agent):
                os.makedirs(self.folder, mode=0o700, exist_ok=True)
                os.close(os.open(path, os.O_WRONLY | os.O_CREAT, 0o600))
            elif os.path.exists(path):
                os.remove(path)

    def mark_all(self):
        """At start: make the markers agree with the database."""
        os.makedirs(self.folder, mode=0o700, exist_ok=True)
        os.chmod(self.folder, 0o700)
        for chat in os.listdir(self.ears) if os.path.isdir(self.ears) else []:  # left by scripts that were killed
            if not self.listens(chat):
                os.remove(os.path.join(self.ears, chat))
        for agent in {*os.listdir(self.folder), *(a for a, in self.rows("select agent from notes where sent is null union select agent from stops"))}:
            self.mark(agent)

    def note(self, agent, text):
        """Returns the note's number. Writing to an agent that was stopped means it should carry on, so that ends the stop."""
        with self.lock:
            self.clear(agent)
            self.write("insert into notes (agent, body, at) values (?, ?, ?)", agent, text, now_ms())
            self.mark(agent)
            return self.rows("select max(n) from notes where agent = ?", agent)[0][0]

    def notes(self, agent, few=30):
        """An agent's latest notes, oldest first."""
        rows = self.rows("select n, body, at, sent from notes where agent = ? order by n desc limit ?", agent, few)
        return [{"n": n, "text": body, "at": at or sent, "sent": sent} for n, body, at, sent in reversed(rows)]

    def unsent(self, agent):
        """The number of the latest note the agent hasn't got yet, or None."""
        return self.rows("select max(n) from notes where agent = ? and sent is null", agent)[0][0]

    def take(self, agent):
        """The notes the agent hasn't got yet, as [(number, text)]. They count as sent from now on, so that no hook hands them over as well."""
        with self.lock:
            notes = self.rows("select n, body from notes where agent = ? and sent is null order by n", agent)
            self.write("update notes set sent = ? where agent = ? and sent is null", now_ms(), agent)
            self.mark(agent)
        return notes

    def give_back(self, agent, notes):
        """These didn't arrive after all."""
        with self.lock:
            self.write(f"update notes set sent = null where n in ({', '.join('?' * len(notes))})", *(n for n, _ in notes))
            self.mark(agent)

    def stop(self, agent, lead):
        with self.lock:
            self.write("insert or ignore into stops values (?, ?, 0)", agent, int(lead))
            self.mark(agent)

    def dismiss(self, agent, last):
        """A failed helper may go. `last` is when it last did something: if it does more and fails again, it's back."""
        self.write("insert or replace into dismissed values (?, ?)", agent, last)

    def dismissed(self):
        return dict(self.rows("select agent, last from dismissed"))

    def clear(self, agent):
        with self.lock:
            if self.write("delete from stops where agent = ?", agent):
                self.mark(agent)

    def hook(self, d, now):
        """One hook event. Returns what to tell that agent: {"note": text, "deny": reason}, either or neither."""
        event, chat, aid, tool = (str(d.get(k) or "") for k in ("hook_event_name", "session_id", "agent_id", "tool_name"))
        agent, out = aid or chat, {}
        if not ID.fullmatch(agent):
            return out
        with self.lock:
            if chat and chat not in self.heard:
                self.write("insert or ignore into heard values (?)", chat)
                self.heard.add(chat)
            if event == "UserPromptSubmit" and not aid and not d.get("auto"):
                self.clear(agent)  # the user is talking to this chat again
            if event in CARRIES and not (event.startswith("PostToolUse") and tool in REPORTS):
                notes, size = [], 0
                for n, body in self.rows("select n, body from notes where agent = ? and sent is null order by n", agent):
                    size += len(NOTE) + len(body)
                    if notes and size > ROOM:
                        break  # the rest goes with its next call
                    notes.append((n, body))
                if notes:
                    self.write("update notes set sent = ? where agent = ? and sent is null and n <= ?", now, agent, notes[-1][0])
                    self.mark(agent)
                    out["note"] = "\n".join(NOTE + body for _, body in notes)
            if event == "PreToolUse" and tool not in REPORTS and self.rows("select 1 from stops where agent = ?", agent):
                self.write("update stops set refused = 1 where agent = ?", agent)
                out["deny"] = STOP
        return out

    def dress(self, chats, now):
        """Add "can", "note" and "stop" to every agent, and lift the stop of a helper that has ended."""
        with self.lock:
            # Each agent's note that says most: one still waiting if there is one, else the latest. The big number puts waiting ones on top.
            notes = {a: sent for a, sent, _ in self.rows("select agent, sent, max((sent is null) * (1 << 62) + n) from notes group by agent")}
            stops = dict(self.rows("select agent, refused from stops"))
            for c in chats:
                for i, a in enumerate(c["agents"]):
                    closed = shut(c)
                    if i and (closed or a["state"] in GONE) and stops.pop(a["id"], None) is not None:
                        self.clear(a["id"])
                    ended = closed or a["state"] in GONE or (i > 0 and a["state"] == "failed")
                    a["can"] = c.get("id") in self.heard and not ended and bool(ID.fullmatch(a["id"]))
                    sent = notes.get(a["id"], 0)
                    a["note"] = "waiting" if sent is None else "delivered" if a["id"] in notes and now - sent < SHOWN else None
                    a["stop"] = ("refused" if stops[a["id"]] else "asked") if a["id"] in stops else None

    # Waking a chat between turns. Its last turn left a script running (office_hook.py wait), which ends when its bell file appears.
    # Claude Code then gives the chat a turn, and the note goes along with that as with any other.

    def listens(self, chat):
        """Whether that script is there for this chat."""
        try:
            with open(os.path.join(self.ears, chat), encoding="utf-8") as f:
                pid, started = f.read().split()
        except (OSError, ValueError):
            return False
        return transcripts.alive({"pid": pid, "procStart": started})

    def ring(self, chats, now):
        """Say how a message would reach each agent, and wake the chats that are between turns with one waiting."""
        for c in chats:
            for i, a in enumerate(c["agents"]):
                if not i and shut(c) and self.wakes and ID.fullmatch(a["id"]):
                    a["way"] = "start"  # its program has stopped, and a message starts it again (wake.py)
                elif not a["can"]:
                    a["way"] = None
                elif i or a["state"] not in ASLEEP and not a.get("offer"):  # one that asked you something is between turns too
                    a["way"] = "step"
                else:
                    last, tries, at = self.nudged.get(a["id"], (0, 0, 0))
                    waiting = self.unsent(a["id"])
                    if waiting and waiting == last and (tries >= NUDGES or now - at < AGAIN):
                        a["way"] = "turn" if tries >= NUDGES and now - at >= AGAIN else "wake"
                        continue
                    a["way"] = "wake" if self.listens(a["id"]) else "turn"
                    if waiting and a["way"] == "wake":
                        self.nudged[a["id"]] = waiting, tries + 1 if waiting == last else 1, now
                        os.makedirs(self.bells, mode=0o700, exist_ok=True)
                        os.close(os.open(os.path.join(self.bells, a["id"]), os.O_WRONLY | os.O_CREAT, 0o600))

    # Pairing

    def new_code(self, now=None):
        code = secrets.token_urlsafe(24)
        now = now or now_ms()
        with self.lock:
            self.write("delete from codes where expires <= ?", now)
            self.write("insert into codes values (?, ?)", digest(code), now + CODE_LIFE)
        return code

    def pair(self, code, agent, now=None):
        """Spend a code. Returns (cookie value, None), or (None, why not)."""
        now = now or now_ms()
        with self.lock:
            self.wrong = [t for t in self.wrong if t > time.monotonic() - MINUTE]
            if len(self.wrong) >= TRIES:
                return None, "too many tries, wait a minute"
            given = digest(code)
            live = [h for h, in self.rows("select hash from codes where expires > ?", now) if hmac.compare_digest(h, given)]
            # the delete decides who got it, should two ask at once
            if not live or not self.write("delete from codes where hash = ?", live[0]):
                self.wrong.append(time.monotonic())
                return None, "that link is used up or expired"
            cookie = secrets.token_urlsafe(32)
            self.write("insert into devices (hash, label, paired, used) values (?, ?, ?, ?)", digest(cookie), label(agent), now, now)
        return cookie, None

    def paired(self, cookie, now=None):
        if not cookie:
            return False
        now, given = now or now_ms(), digest(cookie)
        with self.lock:
            for n, kept, paired, used in self.rows("select n, hash, paired, used from devices"):
                if hmac.compare_digest(kept, given) and now - paired < YEAR * 1000:
                    if now - used > 60_000:
                        self.write("update devices set used = ? where n = ?", now, n)
                    return True
        return False

    def devices(self):
        return self.rows("select n, label, paired, used from devices order by n")

    def unpair(self, which):
        """One device by number, or "all". Returns how many went."""
        if which == "all":
            return self.write("delete from devices")
        return self.write("delete from devices where n = ?", int(which)) if which.isdecimal() else 0

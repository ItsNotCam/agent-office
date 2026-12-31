"""Agent Office server: one page about the agents on this laptop.

Standard library only. Reads transcripts through transcripts.py, hands each
agent a mascot, and streams changes to the page. The hook script may add news
(POST /api/hook, token needed); the view works without it, just less promptly.
Someone at this computer, or in a paired browser, may also read a chat (talk.py), write to its
agents or stop them (controls.py), and answer what they ask for (asks.py).
"""
import contextlib
import functools
import gzip
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlparse

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(APP, "server"))
import transcripts  # noqa: E402
from names import Names  # noqa: E402
import asks  # noqa: E402
import caller  # noqa: E402
import controls  # noqa: E402
import forecast  # noqa: E402
import notify  # noqa: E402
import pasted  # noqa: E402
import reports  # noqa: E402
import talk  # noqa: E402
import processes  # noqa: E402
import usage  # noqa: E402
import wake  # noqa: E402
import wiring  # noqa: E402

HOME = os.path.expanduser("~")
DATA = os.environ.get("OFFICE_DATA") or os.path.join(HOME, ".local/share/agent-office")
PORT = int(os.environ.get("OFFICE_PORT") or 8770)
WEB = os.path.join(APP, "web")
TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".wasm": "application/wasm", ".ttf": "font/ttf"}
FILES = re.compile(r"/(?:(?:biomes/[a-z0-9-]+/)?[a-z0-9-]+\.(?:css|js|wasm)|biomes/[a-z0-9-]+/sprites(?:-[a-z0-9]+)?\.webp|img/[a-z0-9-]+\.(?:webp|ttf))")
POLL = 1.0
NO_STEPS, NO_TICK, MOST = 5, 20, 3  # tool calls before a reminder, and reminders per agent
BEHIND, STALE = 10, 90_000  # a main chat's task list: tool calls, or ms, without a change before a reminder
NO_MCP = ("web-fetch", "statusline-setup", "claude-code-guide")  # agent types without MCP tools
BIGGEST = 256 * 1024  # bytes in one hook message
SMALL = 64 * 1024  # bytes in one message from a page
RETRY = 30  # seconds between looks for Tailscale
CONTROLS = ("/api/note", "/api/stop", "/api/answer")
PASTED = pasted.Pasted(os.path.join(DATA, "pasted"))
PAIR_FILES = ("/pair.css", "/pair.js", "/common.css", "/common.js", "/markdown.js", "/img/letters.ttf")  # and what pair.html names. common.js imports markdown.js


def open_db(data=DATA):
    os.makedirs(data, mode=0o700, exist_ok=True)
    db = sqlite3.connect(os.path.join(data, "office.db"), check_same_thread=False, timeout=5)
    db.execute("create table if not exists covers (kind text, value text, primary key (kind, value))")
    db.execute("create table if not exists mascots (id text primary key, name text, art text, temp int, hue int)")
    db.execute("create table if not exists reminders (id text primary key, n int)")
    db.execute("create table if not exists flags (body text)")
    db.execute("create table if not exists waits (id text primary key, body text, at int)")
    db.execute("create table if not exists rests (id text primary key, at int)")
    db.execute("create table if not exists links (id text primary key, parent text)")
    db.execute("create table if not exists woken (id text primary key, pid int, start text, at int, off int)")
    db.execute("create table if not exists places (id text primary key, body text, at int)")
    db.execute("create table if not exists homes (id text primary key, key text, repo text, guess int default 1)")
    if "guess" not in [c[1] for c in db.execute("pragma table_info(homes)")]:
        db.execute("alter table homes add column guess int default 1")
    notify.make_table(db)
    db.commit()
    return db


def token(data=DATA):
    """The secret the hook script shows. Web pages can't read it, so they can't post."""
    path = os.path.join(data, "token")
    try:
        with open(path, encoding="utf-8") as f:
            found = f.read().strip()
        if len(found) >= 32:
            os.chmod(path, 0o600)
            return found
    except OSError:
        pass
    new = secrets.token_urlsafe(32)
    with contextlib.suppress(OSError):
        os.remove(path + ".new")
    with os.fdopen(os.open(path + ".new", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        f.write(new)
    os.replace(path + ".new", path)
    return new


def covers(db):
    return db.execute("select kind, value from covers order by kind, value").fetchall()


def leave(db, sid):
    """Take a chat out of the office. The chat itself carries on."""
    db.execute("delete from covers where kind = 'chat' and value = ?", (sid,))
    db.execute("insert or ignore into covers values ('left', ?)", (sid,))
    db.commit()


def leave_repo(db, key, chats, stay=()):
    """Take a repo out of the office with these chats of it, and keep new ones out. The chats themselves carry on, and those in `stay` are kept."""
    db.executemany("delete from covers where kind = 'chat' and value = ?", [(sid,) for sid in chats])
    db.executemany("insert or ignore into covers values ('chat', ?)", [(sid,) for sid in stay])
    db.execute("insert or ignore into covers values ('away', ?)", (key,))
    db.commit()


def take_in(db, folder):
    """Show the chats of this folder, as `office cover` does, unless it's shown already."""
    db.execute("delete from covers where kind = 'away' and value = ?", (folder,))
    if not any(kind == "repo" and (folder + "/").startswith(value + "/") for kind, value in covers(db)):
        db.execute("insert or ignore into covers values ('repo', ?)", (folder,))
    db.commit()


def waits(db):
    return {chat: (body, at) for chat, body, at in db.execute("select id, body, at from waits")}


def rests(db):
    return dict(db.execute("select id, at from rests"))


def links(db):
    return dict(db.execute("select id, parent from links"))


class Hooks:
    """Listens to the hook script: passes on who is waiting for the user, tells agents their names, and decides who gets a reminder about steps."""

    def __init__(self, db, office, names):
        self.db, self.office, self.names = db, office, names
        self.lock = threading.Lock()
        self.calls = {}  # agent id -> tool calls since it last reported steps or was reminded
        self.asked = dict(db.execute("select id, n from reminders"))
        self.lists = {}  # chat id -> [tool calls, since when, reminders], counted from the last change to its task list
        self.kept = [body for body, in db.execute("select body from flags")]
        office.flags = [json.loads(body) for body in self.kept]

    def take(self, d, now):
        """One hook event. Returns the name of the line to show the agent, or None."""
        event, chat, aid, kind, tool = (str(d.get(k) or "") for k in ("hook_event_name", "session_id", "agent_id", "agent_type", "tool_name"))
        if event in ("PermissionRequest", "Notification", "Elicitation", "ElicitationResult"):
            self.office.inbox.append((now, d))
            return None
        if event == "SessionStart":
            return "hello" if chat and (not d.get("cwd") or self.office.takes(chat, str(d["cwd"]))) else None
        known = self.office.chats.get(chat)
        if known and not aid and d.get("helper"):
            return "helper"
        if known and not aid and event in ("PostToolUse", "PostToolUseFailure"):
            return self.catch_up(chat, known.log, event == "PostToolUse" and tool.endswith(("update_plan", "office_steps")), now)
        if not known or not aid:
            return None
        if event == "SubagentStart":
            self.calls[aid] = 0
            return "name" if kind in NO_MCP else "start"
        if kind in NO_MCP:
            return None
        sub = known.subs.get(aid)
        if event not in ("PostToolUse", "PostToolUseFailure") or not sub or tool == "SubagentHandback":
            return None
        return self.remind(aid, sub["log"], event == "PostToolUse" and tool.endswith("office_steps"))

    def answer(self, d, now):
        """What the hook script needs for the line it shows: which one, and the names in it."""
        say = self.take(d, now)
        if say == "list":
            steps = self.office.chats[d["session_id"]].log.steps
            return {"say": say, "step": next((s["t"] for s in steps if s["s"] == "now"), None) or "none"}
        if say not in ("hello", "start", "name", "helper"):
            return {"say": say}
        about = d["session_id"] if say == "hello" else d["helper"] if say == "helper" else d["agent_id"]
        return {"say": say, "name": self.names.name(str(about)), "lead": self.names.name(d["session_id"])}

    def remind(self, aid, log, reported):
        with self.lock:
            n = self.calls[aid] = 0 if reported else self.calls.get(aid, max(log.quiet, 1) - 1) + 1
            asked = self.asked.get(aid, 0)
            due = min(n, log.quiet) >= NO_TICK if log.steps else n >= NO_STEPS  # the transcript knows of any report a hook missed
            if not due or asked >= MOST:
                return None
            self.calls[aid], self.asked[aid] = 0, asked + 1
            self.db.execute("insert or replace into reminders values (?, ?)", (aid, asked + 1))
            self.db.commit()
            return "tick" if log.steps else "steps"

    def catch_up(self, chat, log, reported, now):
        """Whether a main chat should hear that its task list is behind. The app ticks a last step itself, so only one with more to come can be."""
        with self.lock:
            if reported or chat not in self.lists:
                self.lists[chat] = [0, now, 0]
            row = self.lists[chat]
            row[0] += not reported
            calls, since, asked = row
            if not any(s["s"] == "wait" for s in log.steps) or not log.quiet or asked >= MOST or min(calls, log.quiet) < BEHIND and now - since < STALE:
                return None
            row[:] = 0, now, asked + 1
            return "list"

    def save(self):
        """Keep the flags, so a restart doesn't hide someone who is still waiting."""
        now = [json.dumps(f) for f in self.office.flags]
        if now != self.kept:
            self.db.execute("delete from flags")
            self.db.executemany("insert into flags values (?)", [(body,) for body in now])
            self.db.commit()
            self.kept = now


class Places:
    """Keeps where each agent worked, so one that has finished still says so after a restart, and which repo each chat belongs to."""

    def __init__(self, db, office):
        self.db, self.office = db, office
        office.places = {i: (json.loads(body), at) for i, body, at in db.execute("select id, body, at from places")}
        office.homes = {i: {"key": key, "repo": repo} for i, key, repo in db.execute("select id, key, repo from homes")}
        office.guessed = {i for i, in db.execute("select id from homes where guess")}

    def save(self):
        rows = [(i, json.dumps(self.office.places[i][0]), self.office.places[i][1]) for i in self.office.moved]
        if rows:
            self.db.executemany("insert or replace into places values (?, ?, ?)", rows)
            self.db.commit()
            self.office.moved.clear()
        new = [(i, self.office.homes[i]["key"], self.office.homes[i]["repo"], i in self.office.guessed) for i in self.office.settled]
        if new:
            self.db.executemany("insert or replace into homes values (?, ?, ?, ?)", new)
            self.db.commit()
            self.office.settled.clear()


def version():
    """Changes whenever an installed file does, so open pages know to reload."""
    h = hashlib.sha256()
    for folder in ("server", "web", "cast"):
        for root, dirs, files in os.walk(os.path.join(APP, folder)):
            dirs[:] = sorted(d for d in dirs if d != "__pycache__")
            for f in sorted(files):
                with open(os.path.join(root, f), "rb") as src:
                    h.update(f.encode() + src.read())
    return h.hexdigest()[:10]


class Live:
    """The latest state, and a way to wait for the next one."""

    def __init__(self, office, names, ver, hooks=None, places=None, controls=None, notifier=None, reports=None, leave=None, leave_repo=None, waker=None, take_in=lambda folder: None):
        self.office, self.names, self.ver, self.hooks = office, names, ver, hooks
        self.controls, self.notifier, self.reports = controls, notifier, reports
        self.waker = waker  # starts a chat whose program has stopped, and stops it again when it's done
        self.tried = {}  # chat id -> the last late message it was started for
        if waker:
            office.released = waker.released
        if controls:
            controls.wakes = bool(waker)
        self.take_out = leave  # takes the chat with this id out of the office
        self.take_repo_out = leave_repo  # the same for a repo's key, the ids of its chats, and those that stay
        self.take_in = take_in  # shows the chats of this folder
        self.outside = os.path.join(DATA, "elsewhere")  # where a new chat with no repo starts
        self.racks = processes.Rack(getattr(office, "proc", "/proc"))
        self.chats = []
        self.keep = [k for k in (hooks, places) if k]
        self.cond = threading.Condition()
        self.wake = threading.Event()
        self.asks = asks.Asks(self.wake.set)
        self.lock = threading.Lock()
        self.body, self.n, self.error = None, 0, None

    def tick(self):
        with self.lock:
            chats = self.office.poll(int(time.time() * 1000))
            self.names.dress(chats)
            self.asks.dress(chats)
            if self.controls:
                self.controls.dress(chats, int(time.time() * 1000))
                self.controls.ring(chats, int(time.time() * 1000))
            if self.reports:
                self.reports.dress(chats, {sid: chat.log.told for sid, chat in self.office.chats.items()}, int(time.time() * 1000))
            if self.waker and self.controls:
                logs = {sid: chat.log for sid, chat in self.office.chats.items()}
                for sid in self.waker.see(chats, logs, self.office.running, self.office.job, self.controls.unsent, int(time.time() * 1000)):
                    n = self.controls.unsent(sid)
                    if n and self.tried.get(sid) != n:  # once: if that fails, it waits for the chat's next turn
                        self.tried[sid] = n
                        threading.Thread(target=self.late, args=(sid,), daemon=True).start()
            self.chats = chats
            for k in self.keep:
                k.save()
        body = json.dumps({"ver": self.ver, "chats": chats}, separators=(",", ":"))
        if body != self.body:
            with self.cond:
                self.body = body
                self.n += 1
                self.cond.notify_all()
        if self.notifier:  # after the page has its news, so a fault here can't hold that back
            with self.lock:
                logs = {sid: chat.log for sid, chat in self.office.chats.items()}
                self.notifier.see(chats, int(time.time() * 1000), logs, self.office.waits())

    def run(self):
        while True:
            try:
                self.tick()
                self.error = None
            except Exception as e:  # keep showing the last good state
                if repr(e) != self.error:
                    self.error = repr(e)
                    print(time.strftime("%H:%M:%S"), "poll failed:", self.error, flush=True)
            self.wake.wait(POLL)
            self.wake.clear()

    def wait(self, seen, timeout):
        with self.cond:
            if self.n == seen:
                self.cond.wait(timeout)
            return self.n, self.body

    def detail(self, aid):
        with self.lock:
            return self.office.detail(aid)

    def chat(self, aid, before=None, after=None, file=None):
        """A piece of an agent's conversation, with what it asks and the notes sent to it. None if it isn't here."""
        with self.lock:
            found = self.office.file(aid)
        piece = found and talk.piece(*found, before, after, file)
        if not piece:
            return None
        notes = self.controls.notes(aid) if self.controls else []
        for e in piece["events"]:
            if e["k"] == "note":  # one line of the transcript can hold several, and more than notes
                e["notes"] = [n["n"] for n in notes if controls.NOTE + n["text"] in e["text"]]
                e["text"], e["pasted"] = pasted.split(e["text"].removeprefix(controls.NOTE))
        for n in notes:
            n["text"], n["pasted"] = pasted.split(n["text"])
        return {**piece, "lead": found[1], "notes": notes, "asks": [{"key": a["key"], "agent": a["agent"], "at": a["at"], **a["view"]} for a in self.asks.of() if aid in (a["agent"], a["chat"])]}

    def picture(self, aid, at, n):
        with self.lock:
            found = self.office.file(aid)
        return found and talk.picture(found[0], at, n)

    def answered(self, key, d):
        """The user's answer to a request. Returns why not, or None."""
        ask = next((a for a in self.asks.of() if a["key"] == key), None)
        why = self.asks.answer(key, d)
        if ask and not why:
            self.office.inbox.append((int(time.time() * 1000), {"hook_event_name": "Answered", "session_id": ask["chat"], "agent_id": ask["agent"], "tool_name": ask["tool"]}))
            self.wake.set()
        return why

    def ask(self, sid, kind="report"):
        """Ask an open chat for a progress report or a summary. Returns why not, or None."""
        with self.lock:
            sessions, chats = self.office.sessions(), self.chats
        c = next((c for c in chats if c["id"] == sid), None)
        if not c or not c["reach"] or not reports.address(sessions.get(sid) or {}):
            return "That chat can't be reached right now."
        others = [(o["title"], reports.address(sessions.get(o["id"]) or {})) for o in chats
                  if o["reach"] and o["state"] in reports.BUSY and (o["from"] or {}).get("id") == sid]
        self.reports.ask(sid, reports.address(sessions[sid]), [o for o in others if o[1]], self.wake.set, kind=kind)
        self.wake.set()

    def dismiss(self, aid):
        """Take a failed helper off its desk. Returns why not, or None."""
        a = next((a for c in self.chats for a in c["agents"][1:] if a["id"] == aid), None)
        if not a or a["state"] != "failed":
            return "Only a subagent that failed can be dismissed."
        self.controls.dismiss(aid, a["last"])
        self.wake.set()

    def new_chat(self, key):
        """The folder a new chat for this city starts in, now covered so that the chat shows. None if the city isn't in the office."""
        if key == transcripts.ELSEWHERE["key"]:
            folder = self.outside  # in no repo, so the chat waits Elsewhere until it works in one
            os.makedirs(folder, mode=0o700, exist_ok=True)
        elif any(c["home"]["key"] == key for c in self.chats) and os.path.isdir(key):
            folder = key
        else:
            return None
        with self.lock:
            self.take_in(folder)
        self.wake.set()
        return folder

    def leave(self, sid):
        """Take a chat out of the office. Returns why not, or None."""
        if not any(c["id"] == sid for c in self.chats):
            return "That chat isn't in the office."
        with self.lock:  # the poll reads the same database
            self.take_out(sid)
        self.wake.set()

    def leave_repo(self, key):
        """Take every chat of a repo out of the office. Returns why not, or None."""
        shown = {c["id"]: c["home"]["key"] for c in self.chats}
        ids = {sid for sid, home in shown.items() if home == key}
        if not ids or key == transcripts.ELSEWHERE["key"]:
            return "That repo isn't in the office."
        with self.lock:
            mine = {sid for sid, home in self.office.homes.items() if home["key"] == key}
            stay = {sid for sid in mine if shown.get(sid, key) != key}  # they show in the city of the chat they belong to
            self.take_repo_out(key, mine.union(ids, *map(self.office.kin.above, ids)) - stay, stay)
        self.wake.set()

    def rack(self, sid):
        with self.lock:
            return self.racks.of(self.office, sid, int(time.time() * 1000))

    def racks_all(self):
        with self.lock:
            return self.racks.all(self.office, int(time.time() * 1000))

    def hook(self, d):
        now = int(time.time() * 1000)
        answer = self.hooks.answer(d, now)  # no waiting for a poll: an agent is held up meanwhile
        heard = len(self.controls.heard) if self.controls else 0
        told = self.controls.hook(d, now) if self.controls else {}
        answer.update(told)
        if self.office.inbox or told or (self.controls and len(self.controls.heard) != heard):
            self.wake.set()
        return answer

    def start(self, sid, text):
        """Wake a stopped chat with this message. Returns why not, or None."""
        with self.lock:
            found = self.office.file(sid)
        if not found or not found[1]:
            return "That chat isn't in the office."
        why = self.waker.wake(sid, found[0], text, lambda: self.office.running().get(sid))
        self.wake.set()
        return why

    def late(self, sid):
        """Start a chat again for a message that came just as the office stopped it."""
        notes = self.controls.take(sid)
        why = notes and self.start(sid, "\n\n".join(text for _, text in notes))
        if why:
            self.controls.give_back(sid, notes)
            print(time.strftime("%H:%M:%S"), "a message for chat", sid[:8], "is still waiting:", why, flush=True)

    def folders(self, aid):
        with self.lock:
            return self.office.folders(aid)

    def who(self, ask):
        found, others = self.names.find(ask, self.chats)
        return {"found": found, "others": others}


def place(link, folders):
    """(the file a link such as src/a.py:12 or a%20b.md#L3 means, ":12" or ""), or None."""
    if not isinstance(link, str) or not link or "\0" in link:
        return None
    link = link.removeprefix("file://")
    for text in dict.fromkeys((link, unquote(link))):
        path, line = re.fullmatch(r"(.*?)(?:(?::|#L)(\d+)(?:[:-]L?\d+)*)?", text, re.DOTALL).groups()
        for path, line in ((text, None), (path, line)):  # a name may end that way itself
            for folder in [""] if path.startswith(("/", "~/")) else folders:
                full = os.path.normpath(os.path.join(folder, os.path.expanduser(path)))
                if path and os.path.isabs(full) and os.path.exists(full):
                    return full, f":{line}" if line else ""
    return None


def launch(url):
    """Open a link in its own unit, so that an app it starts isn't part of the office and doesn't stop with it.
    Under WSL only the browser can, as it runs in Windows like the app."""
    if usage.windows():
        return False
    try:
        return subprocess.run(["systemd-run", "--user", "--quiet", "--collect", "xdg-open", url], timeout=10, stdin=subprocess.DEVNULL).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


STATIC = {}  # path -> (when changed and size, {encoding: (bytes, ETag)})
PAGE = WEB + "/index.html"


def biome_files():
    """Every biome's files, as the page asks for them."""
    home = os.path.join(WEB, "biomes")
    return [f"/biomes/{key}/{f}" for key in sorted(os.listdir(home)) if os.path.isdir(os.path.join(home, key)) for f in sorted(os.listdir(os.path.join(home, key))) if f.endswith(".js")]


def biome_pictures(files):
    """Where the picture with each biome's own sprites is, by its key, as pixel/build.py wrote it into the biome's sprites.js."""
    found = {}
    for f in files:
        if f.endswith("/sprites.js"):
            with open(WEB + f, encoding="utf-8") as g:
                src = re.search(r"/biomes/([a-z0-9-]+)/sprites\.webp\?v=\w+", g.read())
            if src:
                found[src[1]] = src[0]
    return found


def read_page(files=None):
    """The page, which asks for the files of every biome at once, but only for the picture of the one that was picked, see early.js. So a new one needs no lines of its own there."""
    files = files or biome_files()
    asks = [f"<script src=\"/early.js\" data-sprites='{json.dumps(biome_pictures(files))}'></script>", *(f'<link rel="modulepreload" href="{f}">' for f in files)]
    with open(PAGE, encoding="utf-8") as f:
        return f.read().replace("<!-- biomes -->", "\n".join(asks))


def static(path):
    """A page's file as {"": (bytes, ETag)}, with "gzip" too where that makes it smaller. Read again only after it changed."""
    st, files = os.stat(path), biome_files() if path == PAGE else None
    stamp = st.st_mtime_ns, st.st_size, files and [(f, os.stat(WEB + f).st_mtime_ns) for f in files]
    kept = STATIC.get(path)
    if not kept or kept[0] != stamp:
        if files:
            raw = read_page(files).encode()
        else:
            with open(path, "rb") as f:
                raw = f.read()
        tag = hashlib.sha256(raw).hexdigest()[:16]
        found = {"": (raw, f'"{tag}"')}
        small = None if path.endswith(".webp") else gzip.compress(raw, 6, mtime=0)
        if small and len(small) < len(raw):
            found["gzip"] = small, f'"{tag}-gz"'
        kept = STATIC[path] = stamp, found
    return kept[1]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    disable_nagle_algorithm = True  # else a reused connection stalls 40 ms between the headers and the body
    live = None
    port = PORT
    token = None  # without one, the hook script can't post
    tailnet = None  # the Tailscale address, once it is listening
    wary = True  # refuse agents' own programs what only the user may do. Tests turn it off, as an agent may be running them

    def log_message(self, *_):
        pass

    def reply(self, code, body, kind="text/plain; charset=utf-8", cache="no-store", cookie=None):
        body = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.guard()
        self.end_headers()
        self.wfile.write(body)

    def asset(self, path, kind, cache):
        """A static file, zipped for a browser that takes that, and only its ETag if the browser has it already."""
        found = static(path)
        coding = "gzip" if "gzip" in found and re.search(r"\bgzip\b(?!\s*;\s*q=0(?![.\d]))", self.headers.get("Accept-Encoding", "")) else ""
        body, tag = found[coding]
        same = tag in [t.strip().removeprefix("W/") for t in self.headers.get("If-None-Match", "").split(",")]
        self.send_response(304 if same else 200)
        if not same:
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            if coding:
                self.send_header("Content-Encoding", coding)
        self.send_header("ETag", tag)
        if "gzip" in found:
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("Cache-Control", cache)
        self.guard()
        self.end_headers()
        if not same:
            self.wfile.write(body)

    def guard(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")

    def hosts(self):
        """The addresses we answer to."""
        ips = ("127.0.0.1", "localhost") + ((self.tailnet,) if self.tailnet else ())
        return tuple(f"{ip}:{self.port}" for ip in ips)

    def ours(self):
        """A web page elsewhere can point its own name at this laptop; only answer to our own."""
        if self.headers.get("Host") in self.hosts():
            return True
        self.refuse(403, "wrong host")

    def local(self):
        """From this laptop, to its loopback listener. Anything else is treated as remote."""
        return self.client_address[0] == "127.0.0.1" and self.server.server_address[0] == "127.0.0.1"

    def paired(self):
        found = re.search(r"(?:^|;)\s*office=([A-Za-z0-9_-]+)", self.headers.get("Cookie", ""))
        return bool(found and self.live.controls and self.live.controls.paired(found[1]))

    def refuse(self, code, why):
        self.reply(code, json.dumps({"error": why}), "application/json")

    def body(self, most):
        """The request body, or None if its size is missing or too big. A big one is read and dropped, so the answer arrives."""
        size = self.headers.get("Content-Length", "")
        if not size.isdecimal():
            return None
        if int(size) <= most:
            return self.rfile.read(int(size))
        if int(size) <= BIGGEST:
            self.rfile.read(int(size))

    def do_POST(self):
        self.close_connection = True
        self.connection.settimeout(10)
        if not self.ours():
            return
        if self.path in ("/api/hook", "/api/hold"):
            return self.post_hook()
        if self.path in ("/api/pair", "/api/open", "/api/open-file", "/api/new", "/api/report", "/api/summary", "/api/dismiss", "/api/leave", "/api/leave-repo") or self.path in CONTROLS:
            return self.post_page()
        if self.path == "/api/paste":
            return self.paste()
        self.refuse(404, "not found")

    def paste(self):
        """A picture for a message that's still being written. Returns the name to send it by."""
        size = self.headers.get("Content-Length", "")
        if self.headers.get("Origin") not in [f"http://{h}" for h in self.hosts()] or self.headers.get("X-Office") != "1":
            return self.refuse(403, "wrong origin")
        if not self.local() and not self.paired():
            return self.refuse(403, "pair")
        if self.wary and self.local() and caller.agent(self.client_address[1], self.port):
            return self.refuse(403, "an agent can't do that: it's for the user")
        if not size.isdecimal() or int(size) > pasted.BIGGEST:
            return self.refuse(413, "a picture can be up to 10 MB")
        name = PASTED.keep(self.rfile.read(int(size)))
        if not name:
            return self.refuse(400, "only PNG, JPEG, GIF and WebP pictures work")
        self.reply(200, json.dumps({"name": name}), "application/json")

    def post_hook(self):
        if not self.local():
            return self.refuse(403, "only from this laptop")
        if not self.token or not hmac.compare_digest(self.headers.get("X-Office-Token", "").encode(), self.token.encode()):
            return self.refuse(403, "only the hook script can post here")
        raw = self.body(BIGGEST)
        if raw is None:
            return self.refuse(413, "too big")
        try:
            news = json.loads(raw)
        except ValueError:
            news = None
        if not isinstance(news, dict):
            return self.refuse(400, "not a hook message")
        if self.path == "/api/hook":
            return self.reply(200, json.dumps(self.live.hook(news)), "application/json")
        decision = self.live.asks.hold(news, self.connection)  # may take hours
        with contextlib.suppress(OSError):
            self.reply(200, json.dumps({"decision": decision}), "application/json")

    def post_page(self):
        """A post from one of our own pages: pairing, or a control."""
        raw = self.body(SMALL)
        control = self.path in CONTROLS
        if self.headers.get("Origin") not in [f"http://{h}" for h in self.hosts()]:
            return self.refuse(403, "wrong origin")
        if self.headers.get("X-Office") != "1":
            return self.refuse(403, "missing header")
        if self.headers.get_content_type() != "application/json":
            return self.refuse(400, "not json")
        if not self.live.controls or (control and not self.local() and not self.paired()):
            return self.refuse(403, "pair")
        if control and self.wary and self.local() and caller.agent(self.client_address[1], self.port):
            return self.refuse(403, "an agent can't do that: it's for the user")
        try:
            d = json.loads(raw) if raw else None
        except (ValueError, RecursionError):
            d = None
        if not isinstance(d, dict):
            return self.refuse(400, "bad or too big message")
        if self.path == "/api/open":
            return self.open(d)
        if self.path == "/api/open-file":
            return self.open_file(d)
        if self.path == "/api/new":
            return self.new_chat(d)
        if self.path == "/api/report":
            return self.easy(self.live.ask, d)
        if self.path == "/api/summary":
            return self.easy(lambda sid: self.live.ask(sid, "summary"), d)
        if self.path == "/api/dismiss":
            return self.easy(self.live.dismiss, d)
        if self.path == "/api/leave":
            return self.easy(self.live.leave, d)
        if self.path == "/api/leave-repo":
            return self.easy(self.live.leave_repo, d)
        if self.path == "/api/answer":
            return self.easy(lambda key: self.live.answered(key, d), d)
        if not control:
            return self.pair(d)
        agent, lead = self.find(d.get("id"))
        stopped = self.path == "/api/note" and bool(agent) and agent.get("way") == "start"
        if not agent or not (agent.get("can") or stopped):
            return self.refuse(400, "can't reach that agent")
        if self.path == "/api/stop":
            self.live.controls.stop(agent["id"], lead)
            n = None
        else:
            text = d.get("text")
            text = text.strip() if isinstance(text, str) else ""
            pictures = d.get("pictures") or []
            if not isinstance(pictures, list) or len(pictures) > pasted.MOST or not all(PASTED.get(p) for p in pictures):
                return self.refuse(400, "a picture is gone: paste it again")
            if len(text) > controls.LONGEST or not (text or pictures):
                return self.refuse(400, "a message is 1 to 8,000 characters")
            try:
                text.encode()
            except UnicodeError:
                return self.refuse(400, "not text")
            if stopped:  # it goes along with starting the chat, and there's no note to keep
                why = self.live.start(agent["id"], PASTED.add(text, pictures))
                if why:
                    return self.refuse(400, why)
                n = None
            else:
                n = self.live.controls.note(agent["id"], PASTED.add(text, pictures))
        self.live.wake.set()
        self.reply(200, json.dumps({"ok": True, **({"n": n} if n else {})}), "application/json")

    def open(self, d):
        """Show a chat in the Claude app, which is on this computer, so only for someone at it."""
        if not self.local():
            return self.refuse(403, "only from this computer")
        app = next((c.get("app") for c in self.live.chats if c["id"] == d.get("id")), None)
        if not app or not re.fullmatch(r"local_[\w-]+", app, re.ASCII):
            return self.refuse(404, "the Claude app doesn't have that chat")
        if not launch("claude://claude.ai/epitaxy/" + app):
            return self.refuse(500, "couldn't open the Claude app")
        self.reply(200, json.dumps({"ok": True}), "application/json")

    def new_chat(self, d):
        """Open a new chat in the Claude app, not yet sent, for the city the page is on. Only for someone at this computer."""
        if not self.local():
            return self.refuse(403, "only from this computer")
        if self.wary and caller.agent(self.client_address[1], self.port):
            return self.refuse(403, "an agent can't do that: it's for the user")
        folder = self.live.new_chat(d.get("id"))
        if not folder:
            return self.refuse(404, "That repo isn't in the office.")
        if not launch("claude://code/new?folder=" + quote(folder, safe="")):
            return self.refuse(500, "Couldn't open the Claude app")
        self.reply(200, json.dumps({"ok": True}), "application/json")

    def open_file(self, d):
        """Show a file that a chat links to in VS Code, which is on this computer. It's only ever shown, never run."""
        if not self.local():
            return self.refuse(403, "only from this computer")
        if self.wary and caller.agent(self.client_address[1], self.port):
            return self.refuse(403, "an agent can't do that: it's for the user")
        found = place(d.get("path"), self.live.folders(d.get("id")))
        if not found:
            return self.refuse(404, "That file isn't there any more")
        if not launch("vscode://file" + quote(found[0]) + found[1]):
            return self.refuse(500, "Couldn't open VS Code")
        self.reply(200, json.dumps({"ok": True}), "application/json")

    def easy(self, act, d):
        """Something with one id that either works or says why not. Someone at this computer needs no pairing."""
        if not self.local() and not self.paired():
            return self.refuse(403, "pair")
        why = act(d.get("id"))
        if why:
            return self.refuse(400, why)
        self.reply(200, json.dumps({"ok": True}), "application/json")

    def find(self, aid):
        """(the agent with this id, whether it leads its chat)"""
        for c in self.live.chats:
            for i, a in enumerate(c["agents"]):
                if a["id"] == aid:
                    return a, i == 0
        return None, False

    def pair(self, d):
        cookie, why = self.live.controls.pair(str(d.get("code") or "")[:200], self.headers.get("User-Agent", ""))
        if not cookie:
            return self.refuse(429 if why.startswith("too many") else 403, why)
        self.reply(200, json.dumps({"ok": True}), "application/json",
                   cookie=f"office={cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age={controls.YEAR}")

    def pairing(self, path):
        """What a browser that isn't paired yet may fetch from elsewhere."""
        if path == "/pair":
            return True
        try:
            with open(WEB + "/pair.html", encoding="utf-8") as f:
                named = {"/" + n.lstrip("./").split("?")[0] for n in re.findall(r'(?:src|href)="([^":]+)"', f.read())}
        except OSError:
            named = set()
        return bool(FILES.fullmatch(path)) and path in named.union(PAIR_FILES)

    def do_GET(self):
        if not self.ours():
            return
        url = urlparse(self.path)
        if url.path == "/api/me":
            me = {"paired": self.paired(), "local": self.local()}
            if self.local() or me["paired"]:
                me["hooks"] = wiring.on(wiring.path(HOME))  # so the page can say how to turn messages on
            return self.reply(200, json.dumps(me), "application/json")  # the pairing page asks too
        if url.path in ("/api/hook", "/api/who") and not self.local():
            return self.refuse(403, "only from this laptop")
        if not self.local() and not self.pairing(url.path) and not self.paired():
            return self.refuse(403, "pair")
        if url.path == "/api/events":
            return self.events()
        if url.path == "/api/state":
            body = self.live.wait(0, 5)[1]
            return self.reply(200, body, "application/json") if body else self.reply(503, "Still starting")
        if url.path == "/api/weather":
            q = parse_qs(url.query)
            found = forecast.read(q.get("lat", [""])[0], q.get("lon", [""])[0])
            return self.reply(200, json.dumps(found), "application/json") if found else self.refuse(400, "no such place")
        if url.path == "/api/usage":
            return self.reply(200, json.dumps(usage.read()), "application/json")
        if url.path == "/api/who":
            return self.reply(200, json.dumps(self.live.who(parse_qs(url.query).get("name", [""])[0])), "application/json")
        if url.path == "/api/reports":
            chat = parse_qs(url.query).get("id", [""])[0]
            return self.reply(200, json.dumps(self.live.reports.list(chat, int(time.time() * 1000))), "application/json")
        if url.path == "/api/racks":
            return self.reply(200, json.dumps(self.live.racks_all()), "application/json")
        if url.path == "/api/rack":
            found = self.live.rack(parse_qs(url.query).get("id", [""])[0])
            return self.reply(200, json.dumps(found), "application/json") if found else self.reply(404, "No such chat")
        if url.path == "/api/agent":
            found = self.live.detail(parse_qs(url.query).get("id", [""])[0])
            return self.reply(200, json.dumps(found), "application/json") if found else self.reply(404, "No such agent")
        if url.path in ("/api/chat", "/api/chat/image"):
            return self.chat(url.path, parse_qs(url.query))
        if url.path == "/api/paste":
            found = PASTED.get(parse_qs(url.query).get("n", [""])[0])
            return self.reply(200, found[1], found[0], "private, max-age=86400") if found else self.reply(404, "Not found")
        path = {"/": "/index.html", "/pair": "/pair.html"}.get(url.path, url.path)
        if url.path != "/pair.html" and path in ("/index.html", "/pair.html") or FILES.fullmatch(path):
            keep = path.endswith(".webp") and url.query.startswith("v=")  # its address changes with the version
            try:
                return self.asset(WEB + path, TYPES[os.path.splitext(path)[1]], "max-age=31536000, immutable" if keep else "no-cache")
            except OSError:
                pass
        self.reply(404, "Not found")

    def chat(self, path, q):
        """A piece of a conversation, or an image in it."""
        one = lambda k: q.get(k, [""])[0]
        num = lambda k: int(one(k)) if re.fullmatch(r"[0-9]{1,15}", one(k)) else None
        if path == "/api/chat":
            found = self.live.chat(one("id"), num("before"), num("after"), one("file"))
            return self.reply(200, json.dumps(found, separators=(",", ":")), "application/json") if found else self.reply(404, "No such agent")
        found = self.live.picture(one("id"), num("at") or 0, num("n") or 0)
        if not found:
            return self.reply(404, "No such image")
        self.reply(200, found[1], found[0], "private, max-age=86400")

    def events(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.guard()
        self.end_headers()
        self.close_connection = True
        seen = 0
        try:
            while self.local() or self.paired():  # unpairing ends an open stream
                n, body = self.live.wait(seen, 10)
                self.wfile.write(f"data: {body}\n\n".encode() if n != seen else b": ping\n\n")
                self.wfile.flush()
                seen = n
        except OSError:
            pass


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exception(), OSError):  # a page closing its connection is normal
            super().handle_error(request, client_address)


def listen_tailnet():
    """A second listener on the Tailscale address, as soon as there is one."""
    said = None
    while True:
        ip = controls.tailnet_ip()
        if ip:
            try:
                server = Server((ip, PORT), Handler)
                break
            except OSError as e:
                if repr(e) != said:
                    said = repr(e)
                    print("can't listen on", ip, said, flush=True)
        time.sleep(RETRY)
    Handler.tailnet = ip
    print(f"Also on http://{ip}:{PORT} for paired devices", flush=True)
    server.serve_forever()


def main():
    db = open_db()
    with open(os.path.join(APP, "cast/cast.json"), encoding="utf-8") as f:
        names = Names(db, json.load(f))
    # Covers are read on every poll, so `office cover` takes effect without a restart.
    rooms = transcripts.Office(HOME, lambda: covers(db))
    rooms.waits = lambda: waits(db)
    rooms.rests = lambda: rests(db)
    rooms.kin.links = lambda: links(db)
    steer = controls.Controls(open_db(), DATA)  # its own connection: page posts write at any moment
    steer.mark_all()
    rooms.dismissed = steer.dismissed
    Handler.live, Handler.token = Live(rooms, names, version(), Hooks(db, rooms, names), Places(db, rooms), steer,
                                      notify.Notifier(lambda: notify.settings(db), f"http://127.0.0.1:{PORT}"),
                                      reports.Reports(open_db(), DATA), functools.partial(leave, db), functools.partial(leave_repo, db),
                                      wake.Waker(open_db()), functools.partial(take_in, db)), token()
    server = Server(("127.0.0.1", PORT), Handler)
    threading.Thread(target=Handler.live.run, daemon=True).start()
    if os.environ.get("OFFICE_TAILNET") != "off":
        threading.Thread(target=listen_tailnet, daemon=True).start()
    print(f"Agent Office on http://127.0.0.1:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

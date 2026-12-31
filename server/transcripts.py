"""Turns the transcripts Claude Code already writes into live agent status.

Read only, standard library only. Nothing here depends on an agent remembering
to report: a chat's steps come from its own task list, and what an agent is
doing comes from its latest tool call.
"""
import glob
import json
import os
import re
from collections import Counter, deque
from datetime import datetime
from functools import lru_cache

import kin
import reports
import processes
import repos
import story

ELSEWHERE = {"key": "elsewhere", "repo": "Elsewhere"}  # the home of chats that haven't worked in a repo
QUIET = 300_000  # ms without news before an agent counts as quiet
DORMANT = 5 * 60_000  # ms after its turn before a chat nobody uses goes dormant
KEEP = 24 * 3600_000  # ms a closed chat stays on the board
LAG = 10_000  # ms the transcript may trail a hook
MOVES = 10  # how many of an agent's latest moves say where it works
CD = re.compile(r'''\s*cd\s+(?:"([^"$`]+)"|'([^']+)'|([^\s"'$`;&|<>()-][^\s"'$`;&|<>()]*))\s*(?:&&|;|\n|$)''')
# The rows a Log reads. A look for these costs far less than reading the line, and a nested one only means it's read after all.
WORTH = re.compile(rb'"type": ?"(?:user|assistant|attachment|queue-operation|custom-title)"')
ASKS = {"AskUserQuestion": "Has a question for you", "ExitPlanMode": "Wants you to approve the plan"}


def read_json(path):
    """The file's JSON object, or None if it is missing or caught mid-write."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def ms(stamp):
    try:
        return int(datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() * 1000)
    except (AttributeError, ValueError):
        return None


def question(text):
    """What a reply asks at its very end, or "". Quoted text and code don't count, nor does a question it goes on from."""
    last = next((x for x in reversed(str(text or "").splitlines()) if x.strip()), "").strip()
    if last.startswith((">", "|", "```")) or not re.search(r"\?[*_)\"'\u201d]*$", last):
        return ""
    last = re.sub(r"^(?:[-*+]|\d+[.)]|#+)\s+|\[([^\]]*)\]\([^)]*\)|[*`]+", r"\1", last)
    return clip(re.split(r"(?<=[.!?:])\s+", last)[-1])


def clip(text, size=160):
    text = " ".join(str(text or "").split())
    return text if len(text) <= size else text[: size - 1].rstrip() + "…"


@lru_cache(4096)  # asked for every helper on every poll, of text that doesn't change
def about(prompt, size=280):
    """What a helper was asked to do: the opening of its instructions, in whole sentences where they fit."""
    lines = [x for x in prompt.strip().split("\n") if not re.match(r"\s*(#|```)", x)]
    text = " ".join(re.split(r"\n\s*\n", "\n".join(lines).strip())[0].split())
    text = re.sub(r"\*\*|`", "", text)
    if len(text) <= size:
        return text
    ends = [m.end() for m in re.finditer(r"[.!?][\"')]*(?= )", text[:size]) if m.end() > 60]
    return text[:ends[-1]] if ends else clip(text, size)


def describe(name, args):
    """One tool call in plain words."""
    args = args if isinstance(args, dict) else {}
    file = os.path.basename(str(args.get("file_path") or args.get("notebook_path") or ""))
    if name == "Bash":
        return clip(args.get("description") or args.get("command") or "Running a command")
    if name in ("Read", "Edit", "Write", "NotebookEdit"):
        return clip(f"{'Reading' if name == 'Read' else 'Writing' if name == 'Write' else 'Editing'} {file or 'a file'}")
    if name in ("Agent", "Task"):
        return clip(f"Starting a subagent: {args.get('description') or 'a task'}")
    if name in ASKS:
        first = (args.get("questions") or [{}])[0] if isinstance(args.get("questions"), list) else {}
        return clip(first.get("question") if isinstance(first, dict) and first.get("question") else ASKS[name])
    if name == "SubagentHandback":
        return "Handing in the report"
    if name == "ToolSearch":
        return "Looking for a tool"
    if name == "Skill":
        return clip(f"Using the {args.get('skill') or ''} skill")
    if name in ("WebFetch", "WebSearch"):
        return "Reading a web page" if name == "WebFetch" else clip(f"Searching the web: {args.get('query') or ''}")
    if name.startswith("mcp__"):
        parts = name.split("__")
        tool = parts[-1].replace("_", " ").replace("-", " ")
        if "Browser" in name or "chrome" in name:
            return "Using the browser"
        return clip(f"Using {tool}")
    return clip(args.get("description") or f"Using {name}")


VERBS = set("""add adjust analyze apply audit build carry change check clean collect compare convert count create debug describe design diagnose document draft draw
    evaluate examine explain explore extract find finish fix gather generate get implement improve inspect investigate list locate look make map measure merge migrate move
    optimize plan polish port prepare produce profile prototype read redesign refactor remove rename render replace report research restyle review rewrite run scan search
    set show summarize survey sweep test trace track translate try tune update validate verify wire write""".split())
FILLER = set("""a about across against all an and any are as at be by do does each every for from how in into is it its new of on one or out over that the their there these
    this to up via was what when where whether which who why with within""".split())


@lru_cache(4096)
def label(title):
    """One or two words for a task: what it's about, without what's to be done to it."""
    words = [re.sub(r"['’]s$|[^\w.+#/-]+$|^[^\w.#/]+", "", w) for w in str(title or "").split()]
    words = [w for w in words if w and w.lower() not in FILLER]
    if len(words) > 1 and words[0].lower() in VERBS:
        words = words[1:]
    pick = " ".join(words[:2])
    pick = pick if len(pick) <= 20 else clip(words[0], 20) if words else ""
    return pick[:1].upper() + pick[1:]


def model_name(model):
    """claude-opus-5-6 as Opus 5.6. An id with another shape is shown as it is."""
    m = re.fullmatch(r"claude-([a-z]+(?:-[a-z]+)*)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[\w+\])?", model)
    return f"{m[1].replace('-', ' ').title()} {m[2]}{'.' + m[3] if m[3] else ''}" if m else model


def folder(name, args, cwd):
    """The folder a tool call works in, when it says so itself."""
    if name == "Bash":
        cd = CD.match(str(args.get("command") or ""))
        return cd and os.path.normpath(os.path.join(cwd or "/", os.path.expanduser(cd[1] or cd[2] or cd[3])))
    file = str(args.get("file_path") or args.get("notebook_path") or "") if name in ("Read", "Edit", "Write", "NotebookEdit") else ""
    return os.path.dirname(os.path.normpath(file)) if file.startswith("/") else None


class Tail:
    """Feeds each new complete line of a growing file to `log`. A half-written last line waits for the next poll."""

    def __init__(self, path, log):
        self.path, self.log = path, log
        self.pos, self.ino = 0, None

    def poll(self):
        try:
            st = os.stat(self.path)
            if st.st_ino != self.ino or st.st_size < self.pos:  # replaced or cut short: start over
                self.pos, self.ino = 0, st.st_ino
                self.log.reset()
            if st.st_size == self.pos:
                return
            with open(self.path, "rb") as f:
                f.seek(self.pos)
                for line in f:  # one at a time: a transcript can be hundreds of megabytes
                    if not line.endswith(b"\n"):  # half written
                        break
                    self.pos += len(line)
                    if not WORTH.search(line):
                        continue
                    try:
                        row = json.loads(line)
                    except ValueError:
                        continue
                    if isinstance(row, dict):
                        self.log.feed(row)
        except OSError:
            return


class Log:
    """What one transcript says about its agent."""

    def __init__(self, main):
        self.main = main
        self.reset()

    def reset(self):
        self.first = self.last = self.turn = None
        self.woke = 0  # when its latest turn began, whatever began it
        self.woke_itself = False  # that was news from a background task, not the user
        self.title = self.prompt = self.say = self.report = self.model = self.effort = ""
        self.calls = self.quiet = 0  # quiet: calls since it last reported steps
        self.steps = []  # [{"t": text, "s": "done" | "now" | "wait"}]
        self.label = ""  # what it calls its work, in a word or two
        self.open = {}  # tool call id -> its entry in acts
        self.acts = deque(maxlen=200)
        self.story = story.Story()
        self.jobs = processes.Jobs()  # background commands and monitors, for the server rack
        self.phase = "thinking"  # thinking, working, ended, stopped, failed
        self.told = {}  # progress reports and summaries: code -> (complete, text, when)
        self.cwd, self.moves, self.reads = None, deque(maxlen=60), deque(maxlen=60)  # folders, oldest first
        self.opened, self.been = {}, {}  # every folder it was open in, and every one it worked in, once each, oldest first
        self.reply = None  # the id of its last reply, until something is said to it
        self.entry = None  # what it was last used from, such as "cli" or "claude-desktop"

    def feed(self, row):
        kind = row.get("type")
        if not (self.main and row.get("isSidechain")):
            self.jobs.feed(row)
        if kind == "custom-title":
            self.title = str(row.get("customTitle") or "")
        if kind not in ("user", "assistant") or (self.main and row.get("isSidechain")):
            return
        self.entry = row.get("entrypoint") or self.entry
        message = row.get("message")
        content = message.get("content") if isinstance(message, dict) else None
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        if not isinstance(content, list):
            return
        at = ms(row.get("timestamp")) or self.last
        self.first = self.first or at
        self.last = max(self.last or 0, at or 0) or None
        blocks = [b for b in content if isinstance(b, dict)]
        cwd = row.get("cwd")
        if isinstance(cwd, str) and cwd != self.cwd:
            self.cwd = cwd
            self.opened.setdefault(cwd)
            if not self.moves or self.moves[-1] != cwd:  # a `cd` already counted
                self.moves.append(cwd)
        self.reply = row.get("uuid") if kind == "assistant" else None
        if kind == "assistant":
            self.assistant(row, message, blocks, at)
        else:
            self.user(row, blocks, at)

    def assistant(self, row, message, blocks, at):
        model = str(message.get("model") or "")
        if model and not model.startswith("<") and not row.get("isApiErrorMessage"):  # <synthetic>: the app wrote it, not a model
            self.model, self.effort = model, str(row.get("effort") or "")
        for b in blocks:
            if b.get("type") == "text" and str(b.get("text") or "").strip():
                self.say = b["text"].strip()
                self.story.said(self.say, at)
                news = reports.read(self.say)
                if news:
                    self.told[news[0]] = (*news[1:], at)
            elif b.get("type") == "tool_use":
                name, args = str(b.get("name")), b.get("input")
                there = folder(name, args, self.cwd) if isinstance(args, dict) else None
                if there:
                    (self.reads if name == "Read" else self.moves).append(there)
                    if name != "Read":
                        self.been.setdefault(there)
                elif name in ("EnterWorktree", "ExitWorktree"):  # a deliberate move, so earlier ones no longer count
                    self.moves.clear()
                    self.cwd = None
                own = name.endswith("office_steps")  # counts once the tool has accepted it
                if not own:
                    self.take_steps(name, args if isinstance(args, dict) else {})
                if name == "SubagentHandback" and isinstance(args, dict):
                    texts = [v for v in args.values() if isinstance(v, str)]
                    self.report = max(texts, key=len, default="")
                act = {"at": at, "end": None, "n": name, "t": describe(name, args), "ok": None, "steps": args if own else None}
                args = args if isinstance(args, dict) else {}
                act["k"], plain = story.kind(name, args)
                act["p"] = plain or act["t"]  # t keeps an undescribed command as it is, for when you're asked to allow it
                act["own"] = name == "Bash" and bool(args.get("description"))
                act["files"], act["new"] = self.writes(name, args), name == "Write"
                self.open[b.get("id")] = act
                self.calls += 1
                self.quiet = 0 if name.endswith("update_plan") else self.quiet + 1
                if not name.endswith(("update_plan", "office_steps")):
                    self.acts.append(act)
                    self.story.act(act, next((s["t"] for s in self.steps if s["s"] == "now"), ""))
        if row.get("isApiErrorMessage"):
            self.phase = "failed"
        elif self.open:
            self.phase = "working"
        elif message.get("stop_reason") in ("end_turn", "stop_sequence"):
            self.end()
        else:
            self.phase = "thinking"

    def user(self, row, blocks, at):
        results = [b for b in blocks if b.get("type") == "tool_result"]
        for b in results:
            act = self.open.pop(b.get("tool_use_id"), None)
            if act:
                act["ok"], act["end"] = not b.get("is_error"), at
                if act["ok"]:
                    self.story.wrote(act["files"], at, act["new"] and "created" in str(b.get("content"))[:300])
                if act["ok"] and isinstance(act["steps"], dict):
                    self.take_steps(act["n"], act["steps"])
                    self.quiet = 0
                if act["n"] == "SubagentHandback" and act["ok"]:
                    return self.end()
        text = " ".join(str(b.get("text") or "") for b in blocks if b.get("type") == "text").strip()
        if text.startswith("[Request interrupted by user"):
            self.drop(at)
            self.phase = "stopped"
        elif results:
            self.phase = "working" if self.open else "thinking"
        elif not row.get("isMeta"):  # a new prompt, or news from a background task
            self.drop(at)
            self.phase, self.woke = "thinking", at
            self.woke_itself = text.startswith("<task-notification")
            if not text.startswith("<"):
                self.turn = at
                self.story.turn()
                self.prompt = self.prompt or text

    def writes(self, name, args):
        if name == "Bash":
            return story.written(str(args.get("command") or ""), folder(name, args, self.cwd) or self.cwd)
        file = str(args.get("file_path") or args.get("notebook_path") or "")
        return [os.path.normpath(file)] if file and name in ("Edit", "Write", "NotebookEdit") else []

    def drop(self, at):
        """Calls still open will never get a result."""
        for act in self.open.values():
            act["end"] = at
        self.open.clear()

    def end(self):
        self.phase = "ended"
        self.report = self.report or ("" if self.main else self.say)
        # The app checks off a last step that was still in progress when the turn ends.
        if self.steps and all(s["s"] == "done" for s in self.steps[:-1]) and self.steps[-1]["s"] == "now":
            self.steps[-1]["s"] = "done"

    def take_steps(self, name, args):
        if name.endswith("update_plan"):
            say = {"completed": "done", "in_progress": "now"}
            if isinstance(args.get("items"), list):
                self.steps = [{"t": clip(i.get("content"), 90), "s": say.get(i.get("status"), "wait")}
                              for i in args["items"] if isinstance(i, dict)]
                return
            now = next((k for k, s in enumerate(self.steps) if s["s"] == "now"), None)
            if args.get("advance"):
                if now is not None:
                    self.steps[now]["s"] = "done"
                following = next((s for s in self.steps if s["s"] == "wait"), None)
                if following:
                    following["s"] = "now"
                return
            for n in args.get("done") if isinstance(args.get("done"), list) else []:
                self.mark(n, "done")
            if args.get("start"):
                self.mark(args["start"], "now")
        elif name.endswith("office_steps"):  # the same agent's own file holds the call, so no id is needed
            self.label = clip(args.get("label"), 24) or self.label
            if isinstance(args.get("steps"), list):
                self.steps = [{"t": clip(t, 90), "s": "wait"} for t in args["steps"]]
            done = args.get("done") if isinstance(args.get("done"), int) else 0
            for k, s in enumerate(self.steps):
                s["s"] = "done" if k < done else "now" if k == done else "wait"

    def mark(self, n, state):
        if isinstance(n, (int, float)) and 1 <= n <= len(self.steps):
            self.steps[int(n) - 1]["s"] = state


def alive(session, proc="/proc"):
    """Is the session's process still running? The start time guards against a reused process id."""
    try:
        with open(f"{proc}/{int(session['pid'])}/stat") as f:
            started = f.read().rsplit(")", 1)[1].split()[19]
        return str(session.get("procStart") or started) == started
    except (OSError, KeyError, ValueError, TypeError, IndexError):
        return False


def slug(path):
    return re.sub(r"[^A-Za-z0-9]", "-", path)


class Chat:
    def __init__(self, sid):
        self.sid = sid
        self.path = None
        self.log = Log(True)
        self.tail = None
        self.subs = {}  # agent id -> {"tail", "log", "meta", "stamp"}

    def poll(self, path):
        if path != self.path:  # a chat that moves folder takes its transcript with it
            self.path, self.tail = path, Tail(path, self.log)
        self.tail.poll()
        for file in glob.glob(glob.escape(path[:-6]) + "/subagents/**/agent-*.jsonl", recursive=True):
            aid = os.path.basename(file)[6:-6]
            sub = self.subs.get(aid)
            if sub is None or sub["tail"].path != file:
                log = Log(False)
                sub = self.subs[aid] = {"log": log, "tail": Tail(file, log), "meta": {}, "stamp": None}
            sub["tail"].poll()
            meta = file[:-6] + ".meta.json"
            try:
                stamp = os.stat(meta).st_mtime_ns
            except OSError:
                continue
            if stamp != sub["stamp"]:
                data = read_json(meta)
                if data is not None:
                    sub["meta"], sub["stamp"] = data, stamp


class Office:
    """Every covered chat and its agents. `covers()` yields ("chat", id), ("repo", path), ("left", chat id) and ("away", key of a repo that left) pairs."""

    def __init__(self, home, covers, proc="/proc"):
        self.claude = os.path.join(home, ".claude")
        self.covers, self.proc = covers, proc
        self.chats = {}
        self.inbox = deque()  # (time, hook input) from the hook script; without hooks it stays empty
        self.flags = []  # who a hook says is waiting for the user: {"chat", "agent", "at", "tool", "t", "act"}
        self.repos = repos.Repos()
        self.home = home
        self.kin = kin.Kin(home, proc)
        self.waits = dict  # gives chat id -> (what it said it's waiting for, when)
        self.rests = dict  # gives chat id -> when it was told to go dormant
        self.released = set  # gives the chats the office stopped itself once they had finished (wake.py)
        self.dismissed = dict  # gives failed helper's id -> when it last did something, once the user has dismissed it
        self.places = {}  # agent id -> (its repo, branch and worktree or None, when that was so)
        self.moved = set()  # agents whose place is worth saving again
        self.homes = {}  # chat id -> {"key", "repo"} of the repo it belongs to, once it has one
        self.guessed = set()  # chats whose home is only the first repo they worked in
        self.settled = set()  # chats whose home isn't saved yet
        self.entries = {}  # chat id -> what it was last used from

    def sessions(self):
        found = {}
        for file in glob.glob(glob.escape(self.claude) + "/sessions/*.json"):
            s = read_json(file)
            sid = s and s.get("sessionId")
            if sid and (s.get("updatedAt") or 0) >= (found.get(sid, {}).get("updatedAt") or 0):
                found[sid] = s
        return found

    def running(self):
        """The sessions of the chats that have a program."""
        return {sid: s for sid, s in self.sessions().items() if alive(s, self.proc)}

    def job(self, sid):
        """What Claude Code's background service keeps about a chat it ran, or None."""
        return read_json(os.path.join(self.claude, "jobs", sid[:8], "state.json"))

    def find(self, sessions, now):
        """Covered chat id -> transcript path. A chat that belongs under another one is in or out with it, unless it was set itself."""
        self.kin.look(now)
        projects = glob.escape(self.claude) + "/projects/"
        files, covers, every = [], self.covers(), {}
        told = {value: kind for kind, value in covers if kind in ("chat", "left")}

        def named(sid):
            """The transcripts with this id. All are listed once a look, not once for each id."""
            if not every:
                for file in glob.glob(projects + "*/*.jsonl"):
                    every.setdefault(os.path.basename(file)[:-6], []).append(file)
            return every.get(sid, [])

        for kind, value in covers:
            if kind in ("left", "away"):
                continue
            if kind == "chat":
                for sid in [value, *self.kin.below(value)]:
                    files += named(sid)
                continue
            files += glob.glob(f"{projects}{slug(value)}/*.jsonl")
            files += glob.glob(f"{projects}{slug(value)}--claude-worktrees-*/*.jsonl")
            for sid, s in sessions.items():
                cwd = str(s.get("cwd") or "")
                if cwd == value or cwd.startswith(value + "/"):
                    files += named(sid)
        out = {}
        for file in set(files):
            sid = os.path.basename(file)[:-6]
            if next((told[x] for x in [sid, *self.kin.above(sid)] if x in told), "") == "left":
                continue
            try:
                at = os.stat(file).st_mtime
            except OSError:
                continue
            sid = os.path.basename(file)[:-6]
            if at * 1000 < now - KEEP and not alive(sessions.get(sid) or {}, self.proc) or self.gone(sid, sessions):
                continue
            if sid not in out or at > out[sid][0]:
                out[sid] = (at, file)
        return self.staying({sid: file for sid, (_, file) in out.items()})

    def takes(self, sid, cwd):
        """Whether a chat that has only just been opened in this folder is one to show."""
        within = lambda folder: (cwd + "/").startswith(folder + "/")
        covers = self.covers()
        if ("left", sid) in covers:
            return False
        if sid in self.chats or ("chat", sid) in covers:
            return True
        return any(kind == "repo" and within(value) for kind, value in covers) and not any(kind == "away" and within(value) for kind, value in covers)

    def staying(self, paths):
        """Leaves out the chats of repos that left, except one that was added itself or belongs under one that was."""
        covers = self.covers()
        away, added = ({value for kind, value in covers if kind == wanted} for wanted in ("away", "chat"))
        return {sid: path for sid, path in paths.items() if self.town(sid, paths)["key"] not in away or added.intersection([sid, *self.kin.above(sid)])}

    def poll(self, now):
        while self.inbox:
            self.hear(*self.inbox.popleft())
        self.repos.tick(now)
        sessions = self.sessions()
        paths = self.find(sessions, now)
        for sid, path in paths.items():
            chat = self.chats.setdefault(sid, Chat(sid))
            chat.poll(path)
            self.entries[sid] = chat.log.entry
            self.settle(sid, chat.log)
        paths = self.staying(paths)  # again, as a chat's repo may have been unknown until now
        paths = {sid: path for sid, path in paths.items() if not self.gone(sid, sessions)}
        self.chats = {sid: chat for sid, chat in self.chats.items() if sid in paths}
        out, waits, rests, dismissed, released = [], self.waits(), self.rests(), self.dismissed(), self.released()
        for sid, chat in self.chats.items():
            if chat.log.first:
                out.append(self.view(chat, sessions.get(sid) or {}, now, waits.get(sid), rests.get(sid), dismissed, sid in released))
        titles = {c["id"]: c["title"] for c in out}
        for up in (c["from"] for c in out if c["from"]):
            up["title"] = up["title"] or titles.get(up["id"]) or "another chat"
        self.house(out)
        self.flags = [f for f in self.flags if f["chat"] in paths or now - f["at"] < LAG]
        return sorted(out, key=lambda c: c["since"])

    def gone(self, sid, sessions):
        """Whether a chat has stopped and the app it was last used from has archived or deleted it. That's known once it has been read.
        One the office stopped was last used from here, but goes too if the app has archived it."""
        return (self.entries.get(sid) == "claude-desktop" or sid in self.kin.app and sid in self.released()) and self.kin.gone(sid) and not alive(sessions.get(sid) or {}, self.proc)

    def home_of(self, sid):
        return next((self.homes[x] for x in self.kin.ids(sid) if x in self.homes), None)

    def settle(self, sid, log):
        """Finds the first repo a chat was open in, and it stays there. Until then the first one it worked in is a guess."""
        known = next((x for x in self.kin.ids(sid) if x in self.homes), None)
        if known and known not in self.guessed:
            return
        sid, first = known or sid, lambda folders: next(filter(None, map(self.repos.home, folders)), None)
        home = first(log.opened)
        if home:
            self.guessed.discard(sid)
        elif not known:
            home = first(log.been)
            if home:
                self.guessed.add(sid)
        if home:
            self.homes[sid] = home
            self.settled.add(sid)

    def town(self, sid, here):
        """The home a chat is shown under: that of its topmost parent, if that one is `here` too or its home is known. So a family stays together."""
        top = next(x for x in reversed([sid, *self.kin.above(sid)]) if x in here or self.home_of(x))
        return self.home_of(top) or ELSEWHERE

    def house(self, chats):
        """Gives each chat its `home`. Repos that share a name get their parent folder added to it."""
        homes = {c["id"]: self.town(c["id"], self.chats) for c in chats}
        names = Counter({h["key"]: h["repo"] for h in homes.values()}.values())
        for c in chats:
            h = homes[c["id"]]
            c["home"] = h if names[h["repo"]] == 1 else {**h, "repo": f"{h['repo']} ({os.path.basename(os.path.dirname(h['key']))})"}

    def hear(self, at, d):
        """A hook says someone may be waiting for the user. Some events don't say which agent."""
        event, chat, agent, tool, server = (str(d.get(k) or "") for k in (
            "hook_event_name", "session_id", "agent_id", "tool_name", "mcp_server_name"))
        t, server = None, "mcp__" + re.sub(r"[^A-Za-z0-9_-]", "_", server) + "__"
        if event == "PermissionRequest":
            t, agent = describe(tool, d.get("tool_input")), agent or chat
            act = t if tool in ASKS else clip("Needs your OK: " + t)
        elif event == "Elicitation":
            tool, act = server, clip(d.get("message")) or "Has a question for you"
        elif event == "Notification" and d.get("notification_type") == "permission_prompt":
            if any(f["chat"] == chat for f in self.flags):
                return  # the late echo of a prompt already known
            tool, act = "", re.sub("^Claude needs", "Needs", clip(d.get("message"))) or "Needs your OK"
        elif event == "ElicitationResult":
            self.flags = [f for f in self.flags if (f["chat"], f["tool"]) != (chat, server)]
            return
        elif event == "Answered":  # on the page
            self.flags = [f for f in self.flags if (f["chat"], f["agent"], f["tool"]) != (chat, agent or chat, tool)]
            return
        else:
            return
        self.flags = [f for f in self.flags if f["chat"] != chat or (f["tool"] and (f["agent"], f["tool"], f["t"]) != (agent, tool, t))]
        self.flags.append({"chat": chat, "agent": agent, "at": at, "tool": tool, "t": t, "act": act})

    def waiting(self, chat, session, now):
        """Agent id -> what it needs from the user. A hook says who; the session file and the transcript say when it's over."""
        logs = {chat.sid: chat.log, **{aid: s["log"] for aid, s in chat.subs.items()}}
        out, over = {}, []
        for f in self.flags:
            if f["chat"] != chat.sid:
                continue
            if not f["agent"]:  # it's the one with that call open
                who = [aid for aid, log in logs.items() if any(self.fits(f, a) and a["n"] not in ("Agent", "Task") for a in log.open.values())]
                f["agent"] = who[0] if len(who) == 1 else ""
                if not f["agent"] and now - f["at"] < 2000:
                    continue  # its transcript may be a moment behind; don't blame the lead yet
            aid = f["agent"] or chat.sid
            if self.holds(f, logs.get(aid), session, now):
                out.setdefault(aid, f["act"])
            else:
                over.append(f)
        self.flags = [f for f in self.flags if f not in over]
        if session.get("status") == "waiting" and not any(f["chat"] == chat.sid for f in self.flags):
            return self.guess(chat.sid, logs)
        return out

    @staticmethod
    def guess(sid, logs):
        """A prompt is open, but no hook said whose: it's the one agent with a call open, or else say so on the lead."""
        calls = [(aid, a) for aid, log in logs.items() if log.phase == "working" for a in log.open.values() if a["n"] not in ("Agent", "Task")]
        if len(calls) == 1:
            aid, a = calls[0]
            return {aid: a["t"] if a["n"] in ASKS else clip("Needs your OK: " + a["t"])}
        who = {aid for aid, _ in calls}
        return {who.pop() if len(who) == 1 else sid: "Needs your OK in the chat"} if calls else {}

    @staticmethod
    def fits(f, act):
        return act["n"].startswith(f["tool"]) and f["t"] in (None, act["t"])

    def holds(self, f, log, session, now):
        waits = session.get("status") == "waiting"
        if not waits and (session.get("statusUpdatedAt") or 0) >= f["at"]:
            return False  # answered; the call itself may go on running
        if log and any(self.fits(f, a) for a in log.open.values()):
            return True
        if log and any(self.fits(f, a) and (a["end"] or 0) >= f["at"] for a in log.acts):
            return False
        return waits or now - f["at"] < LAG  # the transcript may not have the call yet

    def where(self, aid, log, active, now, meta=None):
        """The repo, branch and worktree an agent works in, as {repo, branch, worktree, path}, or None."""
        was, at = self.places.get(aid, (None, 0))
        if not active and at >= log.last:
            return was  # it has left, so nothing that happens to the repo since then matters
        # The rule: an agent works in the worktree where most of its last 10 moves were. A move is a new working folder, a command
        # that starts with `cd`, or a file edit; folders outside any repo don't count. On a tie it stays where it was, so a quick
        # look elsewhere changes nothing. Only an agent with no such move is placed by the files it read.
        for folders in (log.moves, log.reads):
            tops = [t for t in map(self.repos.top, folders) if t][-MOVES:]
            if tops:
                break
        count = Counter(tops)
        top = max(count, key=lambda t: (count[t], bool(was) and t == was["path"]), default=None)
        spot = top and (self.repos.label(top) if active else repos.label(top, log.last))
        if top and not spot and not was and (meta or {}).get("worktreeBranch"):
            spot = repos.removed(str(meta.get("worktreePath")), str(meta["worktreeBranch"]))
        if not spot or was and not spot["branch"] and spot["path"] == was["path"]:
            spot = was
        if spot and (spot != was or not active):
            self.moved.add(aid)
        self.places[aid] = spot, now
        return spot

    def view(self, chat, session, now, wait=None, rest=None, dismissed={}, off=False):
        """`off`: the office has stopped its program, or is about to, as it had finished. It goes on showing the state it ended in."""
        live = alive(session, self.proc)
        needs = self.waiting(chat, session, now)
        subs = [self.sub_view(aid, s, session, live, needs.get(aid), now, dismissed.get(aid, 0)) for aid, s in chat.subs.items() if s["log"].first]
        subs.sort(key=lambda a: a["since"])
        same = Counter()
        for a in subs:  # two that would read alike get a number
            same[a["label"]] += 1
            a["label"] += f" {same[a['label']]}" if same[a["label"]] > 1 else ""
        helpers = sum(a["state"] in ("working", "thinking", "quiet", "waiting", "needs") for a in subs)
        log = chat.log
        ask = next((a for a in log.open.values() if a["n"] in ASKS), None)
        busy = session.get("status") == "busy" and log.phase in ("working", "thinking", "failed")
        asked = self.asked(chat.sid, log, now) if (live or off) and log.phase == "ended" else None
        offer = None
        if not live and not off:
            state, act = "closed", "This chat is closed"
        elif ask:
            state, act = "needs", ask["t"]
        elif chat.sid in needs:
            state, act = "needs", needs[chat.sid]
        elif log.phase == "failed":
            state, act = "failed", clip(log.say) or "Hit an API error"
        elif not busy and not helpers and wait and wait[1] >= log.woke:  # its next turn ends the wait
            state, act = "waiting", clip(f"Waiting: {wait[0]}")
        elif not busy and asked:
            state, act, offer = "needs", asked["ask"] or "Has a question for you", asked
        elif not busy:
            state, act = ("waiting", f"Waiting for {helpers} subagent{'s' * (helpers != 1)}") if helpers else ("idle", "Finished its turn")
        else:
            state, act = self.busy(log, now)
        last = max([log.last] + [a["last"] for a in subs])
        # Told to, unless it has had a turn or started waiting for something since. Or left alone for a while after its turn.
        if (state in ("idle", "failed", "waiting") or offer) and not helpers and rest and rest >= max(log.woke, wait[1] if wait else 0):
            state, act, offer = "dormant", "Set to dormant", None
        elif state == "idle" and now - last >= DORMANT:
            state, act = "dormant", "Not used for a while"
        title = log.title or session.get("name") or clip(log.prompt, 60) or "Untitled chat"
        lead = self.row(chat.sid, log, state, act, title=title, label="", lead=True, kind="chat")
        lead["since"] = wait[1] if act.startswith("Waiting: ") else log.turn or log.first
        lead["where"] = self.where(chat.sid, log, live, now)
        lead["offer"] = offer
        return {"id": chat.sid, "title": title, "from": self.kin.parent(chat.sid), "reach": live and not off and bool(reports.address(session)), "off": off, "app": self.kin.app.get(chat.sid), "state": state, "since": log.first, "last": last,
                "agents": [lead] + subs}

    def asked(self, sid, log, now):
        """{"after", "ask", "replies"}: what a chat's last reply asks the user, until something is said to it. Only the app has replies to offer."""
        said, offer = question(log.say), self.kin.offered(sid, log.reply, log.last or 0, now)
        if offer:
            return {**offer, "ask": offer["ask"] or said}
        return {"after": log.reply, "ask": said, "replies": []} if said and log.reply else None

    def sub_view(self, aid, sub, session, live, need, now, dismissed=0):
        log, meta = sub["log"], sub["meta"]
        orphan = not live or (session.get("startedAt") or 0) > log.last  # its process is gone
        if log.phase == "failed":
            state, act = "failed", clip(log.say) or "Hit an API error"
        elif log.phase == "stopped":
            state, act = "stopped", "Stopped before it finished"
        elif log.phase == "ended" and (meta.get("finished") or not meta or orphan):
            state, act = "done", "Finished"
        elif orphan:
            state, act = "failed", "Its chat closed before it finished"
        elif need:
            state, act = "needs", need
        elif log.phase == "ended":
            state, act = "waiting", "Waiting for its background work"
        else:
            state, act = self.busy(log, now)
        if state == "failed" and dismissed >= log.last:
            state = "stopped"  # it leaves its desk, and the board still lists it with those that have left
        title = clip(meta.get("description") or log.prompt, 90) or "Subagent"
        where = self.where(aid, log, state not in ("done", "stopped", "failed"), now, meta)
        return self.row(aid, log, state, act, meta, title=title, label=log.label or label(title) or "Subagent", about=about(log.prompt), lead=False, kind=meta.get("agentType") or "", where=where)

    @staticmethod
    def busy(log, now):
        if log.open:
            return "working", list(log.open.values())[-1]["p"]
        if now - log.last > QUIET:
            return "quiet", "No recent activity"
        return "thinking", "Thinking"

    @staticmethod
    def row(aid, log, state, act, meta=None, **more):
        done = sum(s["s"] == "done" for s in log.steps)
        plan = meta or {}  # what it was started with, which may be just "sonnet": only until its first reply
        model, effort = (log.model, log.effort) if log.model else (str(plan.get(k) or "") for k in ("model", "effort"))
        return {"id": aid, "state": state, "act": act, "steps": [dict(s) for s in log.steps], "done": done,
                "since": log.first, "last": log.last, "at": list(log.open.values())[-1]["at"] if log.open else log.last, "calls": log.calls, "report": bool(log.report),
                "model": model, "model_name": model_name(model), "effort": effort, **more}

    def file(self, aid):
        """(an agent's transcript, whether it leads its chat), or None."""
        for chat in self.chats.values():
            if chat.sid == aid:
                return chat.path, True
            if aid in chat.subs:
                return chat.subs[aid]["tail"].path, False
        return None

    def folders(self, aid):
        """Where an agent has worked, the latest first: what the paths it writes may be relative to."""
        for chat in self.chats.values():
            log = chat.log if chat.sid == aid else chat.subs.get(aid, {}).get("log")
            if log:
                return list(dict.fromkeys(f for f in [log.cwd, *reversed(log.opened), *reversed(chat.log.opened)] if f))
        return []

    def detail(self, aid):
        """What one agent has been doing, the files it changed, and its final report."""
        for chat in self.chats.values():
            log = chat.log if chat.sid == aid else chat.subs.get(aid, {}).get("log")
            if log:
                told = log.story.tell()
                if log.report and told and not told[-1]["acts"] and told[-1]["head"] == story.headline(log.report):
                    told.pop()  # the report itself, which is shown on its own
                return {"id": aid, "story": told, "files": log.story.changed(self.home), "changed": len(log.story.files),
                        "report": log.report}
        return None

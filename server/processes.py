"""What a chat is running right now: its background tasks, from the transcripts, and its processes, from /proc.

Read only, standard library only. A process belongs to a chat when it is below the chat's own process, or when it
still carries the chat's session id in its environment, which is how one that detached is found again. Nothing else
from an environment is read out, and no command line is sent to the page as it is.
"""
import os
import re
from datetime import datetime

MARK = b"CLAUDE_CODE_SESSION_ID="
SHELLS = {"bash", "zsh", "sh", "dash", "fish"}
RUNNERS = re.compile(r"(python[\d.]*|node|bun|deno|ruby|perl|php|java|bash|sh|zsh)$")
ENDS = {"completed": "done", "failed": "failed", "killed": "stopped", "stopped": "stopped"}
KEPT = 8  # ended tasks listed
MOST = 40  # processes listed under one heading

SECRETS = [(re.compile(p, re.I), with_) for p, with_ in (
    (r"\b([a-z][a-z0-9+.-]*://)[^\s/@'\"]+@", r"\1…@"),  # user:password@host
    (r"([?&][\w.-]*=)[^\s&'\"]+", r"\1…"),  # anything in a query string
    (r"\b(bearer|basic|token)(\s+)[\w.~+/=-]{8,}", r"\1\2…"),
    (r"([\w-]*(?:token|secret|passw(?:or)?d|passwd|pwd|api[_-]?key|access[_-]?key|private[_-]?key|credential|cookie|auth)[\w-]*[\"']?(?:\s*[=:]\s*|\s+(?=[^\s-])))(\"[^\"]*\"|'[^']*'|[^\s\"'&;|]+)", r"\1…"),
    (r"(\s(?:-p|-u)\s+)[^\s-]\S*", r"\1…"),
    (r"\b(?:sk|pk|rk)[-_][\w-]{12,}|\bgh[pousr]_\w{16,}|\bgithub_pat_\w{20,}|\bxox[abprs]-[\w-]{10,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\beyJ[\w-]{8,}\.[\w-]+\.[\w-]+", "…"),
    (r"\b(?=[\w+/=-]*\d)(?=[\w+/=-]*[a-z])[\w+=-]{32,}\b", "…"),  # any long jumble
)]


def hide(text):
    """The text with whatever looks like a token, key or password taken out."""
    for pattern, with_ in SECRETS:
        text = pattern.sub(with_, text)
    return text


def clip(text, size=120):
    text = " ".join(str(text or "").split())
    return text if len(text) <= size else text[: size - 1].rstrip() + "…"


def ms(stamp):
    try:
        return int(datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() * 1000)
    except (AttributeError, ValueError):
        return None


class Jobs:
    """What one transcript says about the commands and tasks its agent has started."""

    def __init__(self):
        self.calls = {}  # tool call id -> (tool, input, when), until its result
        self.tasks = {}  # task id -> {"kind", "title", "command", "at"}
        self.ends = {}  # task id -> (state, when, exit code or None)

    def feed(self, row):
        kind, at = row.get("type"), ms(row.get("timestamp"))
        message = row.get("message")
        content = message.get("content") if isinstance(message, dict) else None
        if kind == "queue-operation":
            return self.news(row.get("content"), at)
        if kind == "attachment":
            attached = row.get("attachment")
            return self.news(attached.get("prompt"), at) if isinstance(attached, dict) else None
        if isinstance(content, str):
            return self.news(content, at) if kind == "user" else None
        if not isinstance(content, list):
            return
        for b in content:
            if not isinstance(b, dict):
                continue
            if kind == "assistant" and b.get("type") == "tool_use" and b.get("name") in ("Bash", "Monitor", "Workflow"):
                args = b.get("input") if isinstance(b.get("input"), dict) else {}
                self.calls[b.get("id")] = (b["name"], args, at)
            elif kind == "user" and b.get("type") == "tool_result":
                self.result(row.get("toolUseResult"), self.calls.pop(b.get("tool_use_id"), None), at)
            elif kind == "user" and b.get("type") == "text":
                self.news(b.get("text"), at)
                if str(b.get("text")).startswith("[Request interrupted by user"):
                    self.calls.clear()

    def result(self, out, call, at):
        if not isinstance(out, dict):
            return
        if out.get("task_type") and out.get("task_id"):  # TaskStop
            self.ends[str(out["task_id"])] = ("stopped", at, None)
            return
        tid = out.get("backgroundTaskId") or out.get("taskId")
        if not call or not isinstance(tid, str):
            return
        name, args, since = call
        command = str(args.get("command") or "")
        title = args.get("description") or args.get("name") or command.strip().split("\n")[0] or "Background task"
        self.tasks[tid] = {"kind": {"Bash": "command", "Monitor": "monitor"}.get(name, "task"),
                           "title": clip(hide(str(title))), "command": command, "at": since or at}

    def news(self, text, at):
        """A <task-notification> saying how a task ended. Text that only quotes one doesn't start with it."""
        if not isinstance(text, str) or not text.startswith("<task-notification"):
            return
        for block in text.split("</task-notification>"):
            block = re.sub(r"<(event|result)>.*?</\1>", "", block, flags=re.S)  # what a task printed isn't a status
            tid, status = re.search(r"<task-id>([\w-]+)</task-id>", block), re.search(r"<status>(\w+)</status>", block)
            if tid and status and status[1] in ENDS:
                code = re.search(r"<summary>.*?exit code (\d+)\)?</summary>", block, re.S)
                self.ends.setdefault(tid[1], (ENDS[status[1]], at, int(code[1]) if code else None))
            lost = re.search(r"didn't finish before the previous session ended\. Task ids: ([\w, -]+)", block)
            for one in re.findall(r"[\w-]+", lost[1]) if lost else []:
                self.ends.setdefault(one, ("lost", at, None))


def read(path, size=1 << 16):
    try:
        with open(path, "rb") as f:
            return f.read(size)
    except OSError:
        return b""


def link(path):
    try:
        return os.readlink(path)
    except OSError:
        return ""


class Procs:
    """The processes on this computer, as far as we need them. Remembers each one between looks, to keep them cheap."""

    def __init__(self, proc="/proc"):
        self.proc = proc
        self.marks = {}  # (pid, start) -> the session id in its environment, or ""
        self.spent = {}  # (pid, start) -> (cpu ticks, when) at the last two looks
        self.ticks = os.sysconf("SC_CLK_TCK")
        self.page = os.sysconf("SC_PAGE_SIZE")

    def all(self):
        """pid -> {ppid, start, cpu, rss, comm, mark}"""
        out = {}
        try:
            names = os.listdir(self.proc)
        except OSError:
            return out
        for name in names:
            if not name.isdigit():
                continue
            text = read(f"{self.proc}/{name}/stat").decode(errors="replace")
            try:
                head, tail = text.rsplit(")", 1)
                f = tail.split()
                p = {"ppid": int(f[1]), "start": int(f[19]), "cpu": int(f[11]) + int(f[12]), "rss": int(f[21]) * self.page,
                     "comm": head.split("(", 1)[1]}
            except (ValueError, IndexError):
                continue
            if f[0] == "Z":
                continue
            key = int(name), p["start"]
            if key not in self.marks:
                env = read(f"{self.proc}/{name}/environ", 1 << 20)
                at = (b"\0" + env).find(b"\0" + MARK)
                self.marks[key] = env[at + len(MARK):].split(b"\0", 1)[0].decode(errors="replace") if at >= 0 else ""
            p["mark"] = self.marks[key]
            out[int(name)] = p
        here = {(pid, p["start"]) for pid, p in out.items()}
        self.marks = {k: v for k, v in self.marks.items() if k in here}
        self.spent = {k: v for k, v in self.spent.items() if k in here}
        return out

    def boot(self):
        found = re.search(rb"^btime (\d+)", read(f"{self.proc}/stat"), re.M)
        return int(found[1]) if found else 0

    def load(self, pid, p, now):
        """Percent of one core since the look before, or None on the first look."""
        key = pid, p["start"]
        seen = self.spent.get(key, [])
        if not seen or now - seen[-1][1] >= 1000:
            seen = [*seen, (p["cpu"], now)][-2:]
            self.spent[key] = seen
        if len(seen) < 2:
            return None
        (a, t), (b, u) = seen
        return max(0, round(100 * (b - a) / self.ticks / ((u - t) / 1000)))

    def listening(self):
        """socket inode -> the port it listens on"""
        out = {}
        for name in ("tcp", "tcp6"):
            for line in read(f"{self.proc}/net/{name}", 1 << 22).split(b"\n")[1:]:
                f = line.split()
                if len(f) > 9 and f[3] == b"0A":
                    out[f"socket:[{f[9].decode()}]"] = int(f[1].rsplit(b":", 1)[1], 16)
        return out

    def ports(self, pid, listening):
        folder = f"{self.proc}/{pid}/fd"
        try:
            fds = os.listdir(folder)
        except OSError:
            return []
        return sorted({listening[x] for x in (link(f"{folder}/{fd}") for fd in fds) if x in listening})

    def words(self, pid):
        return [w.decode(errors="replace") for w in read(f"{self.proc}/{pid}/cmdline", 1 << 17).split(b"\0") if w]


def label(words, comm):
    """A process by its program, and for an interpreter what it runs. Never the rest of the command line."""
    if not words:
        return comm
    first = os.path.basename(words[0].split(" ")[0]) or comm
    if not RUNNERS.match(first):
        return clip(hide(comm if len(words[0]) > 60 else first), 48)
    rest = iter(words[1:])
    for w in rest:
        if w in ("-m", "-jar"):
            what = next(rest, "")
            return clip(hide(f"{first} {os.path.basename(what)}"), 48)
        if w in ("-c", "-e"):
            break
        if not w.startswith("-"):
            return clip(hide(f"{first} {os.path.basename(w)}"), 48)
    return first


class Rack:
    def __init__(self, proc="/proc"):
        self.procs = Procs(proc)
        self.last = {}  # chat id -> (when, what was seen), so several pages looking cost one look
        self.whole = 0, None

    def of(self, office, sid, now, shared=None):
        """Chat `sid`'s rack, or None for a chat the office doesn't show."""
        chat = office.chats.get(sid)
        if not chat:
            return None
        at, seen = self.last.get(sid, (0, None))
        if now - at < 1500:
            return seen
        from transcripts import alive  # it imports us, so not at the top
        sessions, every, net = shared or (office.sessions(), None, None)
        session = sessions.get(sid) or {}
        jobs = {sid: chat.log.jobs, **{aid: s["log"].jobs for aid, s in chat.subs.items()}}
        seen = self.look(sid, session, alive(session, self.procs.proc), jobs, now, os.path.join(office.claude, "sessions"), every, net)
        self.last = {k: v for k, v in self.last.items() if now - v[0] < 60_000}
        self.last[sid] = now, seen
        return seen

    def all(self, office, now):
        """Every shown chat that has something running or a task that failed, from one look at the processes."""
        at, seen = self.whole
        if now - at < 2500:
            return seen
        shared = office.sessions(), self.procs.all(), self.net()  # read once for all the racks
        chats = [self.of(office, sid, now, shared) for sid in list(office.chats)]
        chats = [c for c in chats if c["now"] or c["other"] or any(t["state"] in ("running", "failed") or t["procs"] for t in c["tasks"])]
        self.whole = now, {"chats": chats}
        return self.whole[1]

    def net(self):
        """(what listens on which port, when the computer started)"""
        return self.procs.listening(), self.procs.boot()

    def look(self, sid, session, live, jobs, now, sessions=None, every=None, net=None):
        """Everything chat `sid` is running. `jobs` maps each of its agents' ids to that one's Jobs."""
        every = self.procs.all() if every is None else every
        root = int(session["pid"]) if live else None
        below = {}
        for pid, p in every.items():
            below.setdefault(p["ppid"], []).append(pid)
        # Claude Code processes with a session of their own: another chat, listed as one process.
        try:
            chats = {int(f[:-5]) for f in os.listdir(sessions or "") if f.endswith(".json") and f[:-5].isdigit()} - {root}
        except OSError:
            chats = set()

        def tree(top, seen):
            for pid in below.get(top, []):
                if pid not in seen:
                    seen.add(pid)
                    if pid not in chats:
                        tree(pid, seen)
            return seen

        inside = tree(root, set()) if root else set()
        helpers = set()
        for pid in below.get(root, []) if root else []:  # MCP servers and the like talk to Claude on their input
            if link(f"{self.procs.proc}/{pid}/fd/0").startswith(("socket:", "pipe:")):
                helpers |= {pid} | tree(pid, set())
        marked = {pid for pid, p in every.items() if p["mark"] == sid and pid != root}
        away = set()
        for pid in marked - inside:
            up = every[pid]["ppid"]
            while up in every and up != root and up not in chats:
                up = every[up]["ppid"]
            if up not in chats:  # else it is that chat's business
                away.add(pid)

        tasks = {tid: {**t, "id": tid, "by": aid} for aid, j in jobs.items() for tid, t in j.tasks.items()}
        ends = {}
        for j in jobs.values():
            ends.update(j.ends)
        running = [(tid, t["command"]) for tid, t in tasks.items() if tid not in ends and t["command"]]
        calls = {cid: {"by": aid, "title": clip(hide(str(a.get("description") or str(a.get("command") or "").split("\n")[0]))),
                       "command": str(a.get("command") or ""), "at": at}
                 for aid, j in jobs.items() for cid, (name, a, at) in list(j.calls.items()) if name == "Bash" and live}

        words = {pid: self.procs.words(pid) for pid in inside | away}
        output = re.compile(re.escape(f"/{sid}/tasks/") + r"([\w-]+)\.output$")
        owner = {}  # pid -> task or call id
        for pid in inside | away:
            if pid in helpers:
                continue
            found = output.search(link(f"{self.procs.proc}/{pid}/fd/1"))
            if found and found[1] in tasks:
                owner[pid] = found[1]
            elif every[pid]["comm"] in SHELLS:  # Claude Code runs a command as eval '…', quotes and all
                script = " ".join(words[pid]).replace("'\"'\"'", "'")
                fits = [k for k, command in [*running, *((c, v["command"]) for c, v in calls.items())] if command and command in script]
                if fits:
                    best = max(fits, key=lambda k: len((tasks.get(k) or calls[k])["command"]))
                    if sum((tasks.get(k) or calls[k])["command"] == (tasks.get(best) or calls[best])["command"] for k in fits) == 1:
                        owner[pid] = best

        def whose(pid):
            while pid in every and pid != root:
                if pid in owner:
                    return owner[pid]
                pid = every[pid]["ppid"]

        listening, boot = net or self.net()
        groups, loose = {}, []
        for pid in sorted(inside | away, key=lambda x: (every[x]["start"], x)):
            if pid in helpers:
                continue
            p, key = every[pid], whose(pid)
            name = "Claude Code, another chat" if pid in chats else label(words[pid], p["comm"])
            ports = self.procs.ports(pid, listening)
            if p["comm"] in SHELLS and name == p["comm"] and not ports and any(c in inside | away for c in below.get(pid, [])):
                continue  # only the shell around the command
            row = {"pid": pid, "name": name, "cpu": self.procs.load(pid, p, now), "mem": p["rss"],
                   "since": int((boot + p["start"] / self.procs.ticks) * 1000), "ports": ports, "away": pid in away}
            (groups.setdefault(key, []) if key else loose).append(row)

        began = session.get("startedAt") or 0
        listed = []
        for tid, t in tasks.items():
            end, mine = ends.get(tid), groups.get(tid, [])
            state = end[0] if end else "running" if mine or live and (t["at"] or 0) >= began else "lost"
            listed.append({"id": tid, "kind": t["kind"], "title": t["title"], "by": t["by"], "state": state, "since": t["at"],
                           "end": end and end[1], "code": end and end[2], "procs": mine[:MOST]})
        on = [t for t in listed if t["state"] == "running" or t["procs"]]
        over = sorted((t for t in listed if t not in on), key=lambda t: t["end"] or t["since"] or 0, reverse=True)[:KEPT]
        now_running = [{"id": cid, "title": c["title"], "by": c["by"], "since": c["at"], "procs": groups[cid][:MOST]}
                       for cid, c in calls.items() if cid in groups]
        return {"id": sid, "open": live, "tasks": sorted(on, key=lambda t: t["since"] or 0) + over, "now": now_running,
                "other": loose[:MOST], "helpers": {"n": len(helpers), "mem": sum(every[p]["rss"] for p in helpers)}}

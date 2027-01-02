"""Read Codex desktop rollouts incrementally. Never load or resume a thread in Codex."""

import json
import os
import re
from collections import defaultdict
from pathlib import Path
from uuid import uuid4

import repos
import story
from transcripts import ms

ID = re.compile(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}")
LIMIT = 5000


def metadata(path):
    with path.open("rb") as stream:
        row = json.loads(stream.readline(8 << 20))
    p = row["payload"]
    if (
        row["type"] != "session_meta"
        or not ID.fullmatch(p["id"])
        or not re.search(r"-" + p["id"] + r"(?:_" + ID.pattern + r")?\.jsonl$", path.name)
    ):
        return None
    source = p.get("source")
    spawn = source.get("subagent") if isinstance(source, dict) else None
    child = spawn.get("thread_spawn") if isinstance(spawn, dict) else None
    if p.get("thread_source") == "guardian_review" or (not child and source not in ("vscode", "cli")):
        return None
    if not isinstance(p.get("cwd"), str) or not os.path.isabs(p["cwd"]):
        return None
    return dict(
        id=p["id"],
        cwd=p["cwd"],
        account=(p.get("creator_account_id"), p.get("creator_user_id")),
        parent=(child or {}).get("parent_thread_id"),
        nickname=(child or {}).get("agent_nickname"),
        first=ms(p.get("timestamp") or row.get("timestamp")) or 0,
    )


class Thread:
    def __init__(self, path, meta):
        self.path, self.meta = path, meta
        self.sid = meta["id"]
        self.offset = self.calls = 0
        self.positions = {}
        self.version = uuid4().hex
        self.turn = None
        self.last = self.since = meta["first"]
        self.state, self.action = "idle", "No active turn"
        self.title = self.report = self.model = self.effort = self.label = ""
        self.events, self.steps = [], []
        self.story = story.Story()

    def push(self, kind, **fields):
        self.events.append(
            dict(k=kind, at=self.last, o=self.events[-1]["o"] + 1 if self.events else 0, i=0, **fields)
        )
        if len(self.events) > LIMIT:
            del self.events[:500]
            self.version = uuid4().hex

    def read(self):
        if self.path.stat().st_size == self.offset:
            return
        with self.path.open("rb") as f:
            f.seek(self.offset)
            while line := f.readline(8 << 20):
                if not line.endswith(b"\n"):
                    if len(line) < 8 << 20:
                        break
                    while line and not line.endswith(b"\n"):
                        line = f.readline(8 << 20)
                    if not line.endswith(b"\n"):
                        break
                    self.offset = f.tell()
                    continue
                self.offset = f.tell()
                try:
                    self.consume(json.loads(line))
                except (ValueError, TypeError, AttributeError, KeyError, IndexError, OverflowError):
                    continue

    def consume(self, row):
        p = row.get("payload") or {}
        if row["type"] == "turn_context":
            self.model, self.effort = str(p.get("model") or ""), str(p.get("effort") or "")
            return
        if (
            row["type"] == "response_item"
            and p.get("type") == "function_call"
            and p.get("name") == "update_plan"
        ):
            args = p.get("arguments")
            if isinstance(args, str):
                args = json.loads(args)
            self.plan(args["plan"])
            return
        if row["type"] != "event_msg":
            return
        event = p.get("type")
        at = ms(row.get("timestamp")) or self.last
        if event == "task_started":
            self.turn = p.get("turn_id")
            self.last = self.since = at
            self.steps, self.report = [], ""
            self.state, self.action = "thinking", "Working on a new turn"
            self.story.turn()
        elif self.turn and p.get("turn_id") and p["turn_id"] != self.turn:
            return
        elif event in ("turn_aborted", "task_complete", "turn_failed"):
            self.turn, self.last = None, at
            self.state = "failed" if event == "turn_failed" else "idle"
            self.action = {
                "turn_aborted": "Turn interrupted",
                "task_complete": "Finished its turn",
                "turn_failed": "Turn failed",
            }[event]
            self.push("over")
            if event != "task_complete":
                self.push("end", text=self.action, cut=True)
        elif event == "item_completed":
            self.last = at
            self.item(p["item"])
        elif event == "plan_update":
            self.plan(p.get("plan", []))

    def plan(self, rows):
        self.steps = [
            dict(
                t=str(s.get("step") or s.get("text") or "")[:300],
                s={"completed": "done", "in_progress": "now", "inProgress": "now"}.get(
                    s.get("status"), "wait"
                ),
            )
            for s in rows[:60]
            if isinstance(s, dict)
        ]

    def item(self, item):
        kind = item["type"]
        if kind in ("AgentMessage", "UserMessage"):
            text = "\n".join(
                x["text"] for x in item["content"] if isinstance(x, dict) and isinstance(x.get("text"), str)
            ).strip()[:60000]
            if not text:
                return
            if kind == "UserMessage":
                self.title = self.title or " ".join(text.split())[:75]
                self.push("user", text=text)
            else:
                self.push("say", md=text)
                self.story.said(text, self.last)
                if item.get("phase") == "final_answer":
                    self.report = text
                elif self.turn:
                    self.action = " ".join(text.split())[:110]
            return
        if kind == "ContextCompaction":
            self.push("end", text="Earlier messages were summarized")
            return
        if kind in ("Plan", "PlanUpdate"):
            if item.get("plan") or item.get("steps"):
                self.plan(item.get("plan") or item.get("steps"))
            return
        if kind not in ("CommandExecution", "McpToolCall", "FileChange", "WebSearch", "ImageView"):
            return
        ok = item.get("status") not in ("failed", "declined", "cancelled", "canceled") and not item.get(
            "exit_code"
        )
        tool, group = "other", "tool"
        title = {"ImageView": "Viewed an image", "WebSearch": "Searched the web"}.get(kind, kind)
        if kind == "CommandExecution":
            tool, group = "bash", "run"
            first = str(item.get("command", "")).splitlines()
            cmd = first[0] if first else ""
            cmd = re.sub(r'^.*?bash -lc [\x27"]?', "", cmd)
            program = os.path.basename(cmd.split()[0]).strip("'") if cmd.split() else ""
            title = "Ran " + program if re.fullmatch(r"[\w.+-]{1,40}", program) else "Ran a command"
        elif kind == "FileChange":
            tool, group, title = "edit", "edit", "Edited files"
            changes = item.get("changes", [])
            paths = (
                list(changes) if isinstance(changes, dict) else [f["path"] for f in changes if "path" in f]
            )
            if ok:
                self.story.wrote(paths, self.last)
        elif kind == "McpToolCall":
            title = str(item.get("tool", "Tool call"))[:100]
            if title == "office_steps" and item.get("server") == "codex_office" and ok:
                args = item.get("arguments") or {}
                if isinstance(args, str):
                    args = json.loads(args)
                if args.get("steps") and isinstance(args["steps"], list):
                    self.steps = [dict(t=str(s)[:300], s="wait") for s in args["steps"][:7]]
                done = int(args.get("done", 0))
                for i, s in enumerate(self.steps):
                    s["s"] = "done" if i < done else "now" if i == done else "wait"
                self.label = str(args.get("label") or self.label)[:24]
        self.calls += 1
        if self.turn:
            self.state, self.action = "working", title
        key = str(item.get("id") or self.offset)
        self.push("call", id=key, name=kind, tool=tool, title=title)
        self.push("result", id=key, ok=ok, output="Completed" if ok else "Failed or declined")
        self.story.act(
            dict(
                k=group,
                at=self.last,
                p=title,
                t=title,
                ok=ok,
                files=paths if kind == "FileChange" else [],
                own=True,
            ),
            None,
        )

    def agent(self, now, title, lead, where):
        state, act = self.state, self.action
        if self.turn and now - self.last > 120000:
            state, act = "quiet", "No recent activity. Check Codex for status."
        elif state == "idle" and now - self.last > 300000:
            state = "dormant"
        if not lead and state in ("idle", "dormant"):
            state = "done"
        return dict(
            id=self.sid,
            lead=lead,
            title=title,
            label=self.label or self.meta["nickname"] or "",
            state=state,
            act=act,
            since=self.since,
            last=self.last,
            at=self.last,
            where=where,
            steps=self.steps,
            done=sum(s["s"] == "done" for s in self.steps),
            calls=self.calls,
            report=bool(self.report),
            model=self.model,
            model_name=self.model,
            effort=self.effort,
            kind="chat" if lead else "helper",
            can=lead,
            way="queue" if lead else None,
            offer=None,
        )

    def page(self, before, after, file):
        if file != self.version:
            before = after = None
        n = len(self.events)
        if after is None:
            end = min(n, before if before is not None else n)
            start = max(0, end - 120)
            result = {"from": start, "more": start > 0}
        else:
            start, end = after, min(n, after + 120)
            result = {"behind": end < n}
        return dict(
            result,
            file=self.version,
            to=end,
            events=self.events[start:end],
            notes=[],
            lead=not self.meta["parent"],
            asks=[],
        )


class Sessions:
    def __init__(self, home, account):
        self.home, self.account = Path(home), tuple(account)
        self.files, self.by_id, self.titles = {}, {}, {}
        self.repos = repos.Repos()
        self.next_scan = 0
        self.managed = set()

    def scan(self):
        index = self.home / "session_index.jsonl"
        if index.exists():
            with index.open("rb") as f:
                for line in f:
                    try:
                        r = json.loads(line)
                        self.titles[r["id"]] = str(r["thread_name"])[:140]
                    except (ValueError, KeyError, TypeError):
                        pass
        root = self.home / "sessions"
        paths = set(root.glob("*/*/*/rollout-*.jsonl"))
        for path in self.files.keys() - paths:
            del self.files[path]
        for path in paths - self.files.keys():
            try:
                if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
                    continue
                meta = metadata(path)
                self.files[path] = (
                    meta if meta and (meta["account"] == self.account or meta["id"] in self.managed) else None
                )
            except (OSError, ValueError, TypeError, KeyError, AttributeError):
                continue

    def poll(self, now):
        if now >= self.next_scan:
            self.scan()
            self.next_scan = now + 2500
        self.repos.tick(now)
        live = {}
        # Codex can close a segment and continue the same thread in a UUID-suffixed file.
        groups = defaultdict(list)
        for path, meta in list(self.files.items()):
            if meta:
                groups[meta["id"]].append(path)
        for sid, paths in groups.items():
            paths.sort(key=lambda path: (self.files[path]["first"], path.name))
            try:
                sizes = {p: p.stat().st_size for p in paths if not p.is_symlink()}
                if len(sizes) != len(paths):
                    continue
                t = self.by_id.get(sid)
                if (
                    not t
                    or list(t.positions) != paths[: len(t.positions)]
                    or any(
                        sizes[path] < pos or (path != paths[-1] and sizes[path] != pos)
                        for path, pos in t.positions.items()
                    )
                ):
                    t = Thread(paths[0], self.files[paths[0]])
                for path in paths:
                    t.path = path
                    t.offset = t.positions.get(path, 0)
                    t.read()
                    t.positions[path] = t.offset
                live[sid] = t
            except OSError:
                continue
        self.by_id = live
        chats = {}
        for t in sorted(live.values(), key=lambda t: -t.last):
            if t.meta["parent"]:
                continue
            cwd = t.meta["cwd"]
            home = self.repos.home(cwd) or dict(key="elsewhere", repo="Projectless")
            top = self.repos.top(cwd)
            title = self.titles.get(t.sid) or t.title or "Codex chat"
            a = t.agent(now, title, True, self.repos.label(top) if top else None)
            chats[t.sid] = {
                "id": t.sid,
                "title": title,
                "home": home,
                "agents": [a],
                "state": a["state"],
                "last": t.last,
                "since": t.meta["first"],
                "from": None,
                "app": None,
                "reach": False,
                "off": False,
            }
        for t in live.values():
            key = t.meta["parent"]
            seen = set()
            while key in live and key not in chats and key not in seen:
                seen.add(key)
                key = live[key].meta["parent"]
            if key in chats:
                c = chats[key]
                c["agents"].append(t.agent(now, t.meta["nickname"] or t.title or "Codex helper", False, None))
                c["last"] = max(c["last"], t.last)
        return list(chats.values())

    def detail(self, aid):
        t = self.by_id.get(aid)
        if t:
            return dict(
                id=aid,
                story=t.story.tell(),
                files=t.story.changed(str(Path.home())),
                changed=len(t.story.files),
                report=t.report,
            )

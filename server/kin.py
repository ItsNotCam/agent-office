"""Which chat a chat belongs under: the one the user nested it under, else the one the Claude desktop app says it was started from,
else the one its transcript was forked from. Also which chats the app has archived or deleted, and the replies it offers when one ends on a
question.

The app keeps one JSON file per chat. They can be large, so each is read again only after it changed, and not too often.
Under WSL the app runs in Windows and keeps them on that drive, which is slow, so they're looked at less often.
A fork's transcript starts with a copy of its parent's, in which each entry keeps the `sessionId` of the chat that wrote it. So the
parent is the last other chat named before the fork's own first entry. That part never changes, so it's read once.
"""
import glob
import json
import os
import re

import usage

LOOK, AGAIN = 4_000, 15_000  # ms between looks for new files, and between reads of the same one
JUST = 60_000  # ms after a reply in which the app may still be writing what it offers under it


SID = re.compile(rb'"sessionId": ?"([^"]*)"')


def offer(box):
    """What the app offers under a chat's last reply: {"after": the reply's id, "ask", "replies"}, or {}."""
    if not isinstance(box, dict) or not isinstance(box.get("actions"), list):
        return {}
    said = [" ".join(a["label"].split())[:200] for a in box["actions"] if isinstance(a, dict) and isinstance(a.get("label"), str) and a["label"].strip()]
    return {"after": box.get("afterUuid"), "ask": " ".join(str(box.get("ask") or "").split())[:400], "replies": said[:4]} if said else {}


class Kin:
    def __init__(self, home, proc="/proc"):
        self.home, self.proc = glob.escape(home), proc
        self.transcripts = glob.escape(home) + "/.claude/projects/*/*.jsonl"
        self.forks = {}  # transcript id -> that of the chat it was forked from, or None
        self.heads = {}  # path of a transcript without an entry of its own yet -> (bytes read, the last chat named in them)
        self.files = {}  # path -> (mtime, when read, what it says)
        self.looked = self.asked = None  # when it last looked at anything, and at the app's files
        self.chats = {}  # the app's id -> {"id": transcript id, "ids", "title", "archived", "from": the app's id of its parent}
        self.sure = False  # every chat the app has is in there
        self.app = {}  # transcript id -> the app's id
        self.links = dict  # gives transcript id -> that of the chat the user nested it under
        self.nested = {}  # what it gave last

    def look(self, now):
        self.nested = self.links()
        if self.looked is not None and 0 <= now - self.looked < LOOK:
            return
        self.looked, drive = now, usage.windows(self.proc)
        if not drive or self.asked is None or not 0 <= now - self.asked < AGAIN:
            self.ask(now, drive)
        for path in glob.glob(self.transcripts):
            if os.path.basename(path)[:-6] not in self.forks:
                self.read_head(path)

    def ask(self, now, drive):
        """Reads the app's files that changed. `drive` is where the Windows one is, if there is one."""
        self.asked, found, torn = now, {}, False
        homes = [self.home + "/.config"] + ([glob.escape(drive) + "/Users/*/AppData/Roaming"] if drive else [])
        for path in (p for home in homes for p in glob.glob(home + "/Claude/claude-code-sessions/*/*/local_*.json")):
            old = self.files.get(path)
            try:
                at = os.stat(path).st_mtime_ns
                if old and (old[0] == at or now - old[1] < AGAIN):
                    found[path] = old
                    continue
                found[path] = (at, now, self.read(path))
            except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:  # half written, or not a chat with a transcript yet
                if old:
                    found[path] = old
                elif isinstance(e, (OSError, ValueError)):
                    torn = True
        self.files, self.sure = found, bool(found) and not torn
        self.chats = {c["key"]: c for *_, c in found.values()}
        self.app = {sid: c["key"] for c in self.chats.values() for sid in c["ids"] if isinstance(sid, str)}

    @staticmethod
    def read(path):
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        mine, start = d["cliSessionId"], d.get("spawnedFrom")
        return {"key": d["sessionId"], "id": mine, "ids": [*(d.get("priorCliSessionIds") or []), *(d.get("priorRemoteCliSessionIds") or []), mine],
                "title": d.get("title") or "", "archived": d.get("isArchived") is True, "offer": offer(d.get("answerBox")), "path": path,
                "from": (start.get("sessionId") if isinstance(start, dict) else None) or d.get("forkedFromSessionId")}

    def offered(self, sid, reply, at, now):
        """{"after", "ask", "replies"}: the question the app shows under this reply of a chat, with its buttons. None if there isn't one."""
        c = self.chats.get(self.app.get(sid))
        if not c or not reply:
            return None
        if c["offer"].get("after") != reply and 0 <= now - at < JUST and not c["path"].startswith("/mnt/"):  # it comes a moment after the reply
            try:
                was, new = self.files[c["path"]], os.stat(c["path"]).st_mtime_ns
                if new != was[0]:
                    c["offer"] = self.read(c["path"])["offer"]
                    self.files[c["path"]] = (new, now, c)
            except (OSError, ValueError, KeyError, TypeError, AttributeError):  # half written: the next look tries again
                pass
        return c["offer"] if c["offer"].get("after") == reply else None

    def read_head(self, path):
        """Finds the chat a transcript was forked from, or how far it has got if the transcript has no entry of its own yet."""
        own, (pos, last) = os.path.basename(path)[:-6], self.heads.pop(path, (0, None))
        try:
            with open(path, "rb") as f:
                if os.fstat(f.fileno()).st_size < pos:  # replaced or cut short: start over
                    pos, last = 0, None
                f.seek(pos)
                for line in f:
                    if not line.endswith(b"\n"):  # half written
                        break
                    pos += len(line)
                    if all(found == (last or "").encode() for found in SID.findall(line)):
                        continue  # it names no chat but the one already known, so it isn't worth reading
                    try:
                        row = json.loads(line)
                    except ValueError:
                        continue
                    sid = row.get("sessionId") if isinstance(row, dict) else None
                    if sid == own:
                        self.forks[own] = last
                        return
                    if sid and isinstance(sid, str):
                        last = sid
        except OSError:  # gone or unreadable for now, so the next look tries again
            return
        self.heads[path] = (pos, last)

    def gone(self, sid):
        """Whether the app has archived this chat of its own, or deleted it."""
        c = self.chats.get(self.app.get(sid))
        return c["archived"] if c else self.sure

    def ids(self, sid):
        """Every transcript id this chat has had, the current one last."""
        c = self.chats.get(self.app.get(sid))
        return [x for x in c["ids"] if isinstance(x, str)] if c else [sid]

    def parent(self, sid):
        """{"id", "title"} of the chat this one belongs under, or None. The title is empty if the app doesn't know that chat."""
        ids, c = self.ids(sid), self.chats.get(self.app.get(sid))
        up = next((self.nested[x] for x in ids if x in self.nested), None)
        if not up and c and c["from"] in self.chats:
            up = self.chats[c["from"]]["id"]
        if not up:
            up = next((self.forks[x] for x in reversed(ids) if self.forks.get(x) and self.forks[x] not in ids), None)
        if not up or up in ids:
            return None
        p = self.chats.get(self.app.get(up))
        return {"id": p["id"], "title": p["title"]} if p else {"id": up, "title": ""}

    def above(self, sid):
        """Its parent, the parent's parent, and so on."""
        seen = {sid}
        while (p := self.parent(sid)) and p["id"] not in seen:
            sid = p["id"]
            seen.add(sid)
            yield sid

    def below(self, sid):
        return [other for other in {**self.app, **self.nested, **self.forks} if sid in self.above(other)]

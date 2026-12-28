"""Which chat a chat was started from: the links the Claude desktop app nests its sidebar by.

The app keeps one JSON file per chat. They can be large, so each is read again only after it changed, and not too often.
"""
import glob
import json
import os

LOOK, AGAIN = 4_000, 15_000  # ms between looks for new files, and between reads of the same one


class Kin:
    def __init__(self, home):
        self.pattern = glob.escape(home) + "/.config/Claude/claude-code-sessions/*/*/local_*.json"
        self.files = {}  # path -> (mtime, when read, what it says)
        self.looked = None
        self.chats = {}  # the app's id -> {"id": transcript id, "ids", "title", "from": the app's id of its parent}
        self.app = {}  # transcript id -> the app's id

    def look(self, now):
        if self.looked is not None and 0 <= now - self.looked < LOOK:
            return
        self.looked, found = now, {}
        for path in glob.glob(self.pattern):
            old = self.files.get(path)
            try:
                at = os.stat(path).st_mtime_ns
                if old and (old[0] == at or now - old[1] < AGAIN):
                    found[path] = old
                    continue
                with open(path, encoding="utf-8") as f:
                    d = json.load(f)
                mine, start = d["cliSessionId"], d.get("spawnedFrom")
                found[path] = (at, now, {"key": d["sessionId"], "id": mine, "ids": [*(d.get("priorCliSessionIds") or []), mine],
                                         "title": d.get("title") or "", "from": start.get("sessionId") if isinstance(start, dict) else None})
            except (OSError, ValueError, KeyError, TypeError, AttributeError):  # half written, or not a chat with a transcript yet
                if old:
                    found[path] = old
        self.files = found
        self.chats = {c["key"]: c for *_, c in found.values()}
        self.app = {sid: c["key"] for c in self.chats.values() for sid in c["ids"] if isinstance(sid, str)}

    def parent(self, sid):
        """{"id", "title"} of the chat this one was started from, or None."""
        c = self.chats.get(self.app.get(sid))
        p = c and self.chats.get(c["from"])
        return {"id": p["id"], "title": p["title"]} if p and p is not c else None

    def above(self, sid):
        """Its parent, the parent's parent, and so on."""
        seen = {sid}
        while (p := self.parent(sid)) and p["id"] not in seen:
            sid = p["id"]
            seen.add(sid)
            yield sid

    def below(self, sid):
        return [other for other in self.app if sid in self.above(other)]

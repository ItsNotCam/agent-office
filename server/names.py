"""Who is who: gives every agent a mascot and a name of its own, and finds agents by name."""
import random
import re
import threading
import time
import zlib

GONE = ("done", "stopped", "closed")  # these have left their desk
SOON = 60_000  # ms a name handed out at the start waits for its agent to show up


class Names:
    """A name is given once and kept for good, so the second Brook is "Brook 2". The one unused longest goes first.

    No two agents at a desk have the same mascot. When everyone is taken, or an agent comes back while its
    mascot is in use, the later one is recolored and wears a TEMP badge.
    """

    def __init__(self, db, cast):
        self.db, self.cast = db, cast
        self.poses = {m["art"] for m in cast if m.get("poses")}  # drawn with a pose per state; these go first
        self.lock = threading.Lock()
        if "n" not in [c[1] for c in db.execute("pragma table_info(mascots)")]:
            db.execute("alter table mascots add column n int")
        self.known, self.count, self.used = {}, {}, {}  # agent id -> name and picture; name -> times given; name -> when last given
        for row, aid, name, art, n in db.execute("select rowid, id, name, art, n from mascots order by n is null, rowid").fetchall():
            if n is None:  # from before names had numbers
                n = self.count.get(name, 0) + 1
                db.execute("update mascots set n = ? where rowid = ?", (n, row))
            self.known[aid] = {"base": name, "n": n, "art": art}
            self.count[name], self.used[name] = max(n, self.count.get(name, 0)), max(row, self.used.get(name, 0))
        db.commit()
        self.seats = {}  # picture -> the agent at a desk with it
        self.soon = {}  # agent id -> when it was named, until it shows up

    @staticmethod
    def full(m):
        return m["base"] if m["n"] == 1 else f"{m['base']} {m['n']}"

    def name(self, aid):
        """This agent's name, given now if it has none yet: a hook may ask before the agent shows up."""
        with self.lock:
            if aid not in self.known:
                self.give(aid)
                self.soon[aid] = time.monotonic() * 1000
            return self.full(self.known[aid])

    def give(self, aid):
        taken = {*self.seats, *(self.known[i]["art"] for i in self.soon)}
        free = [m for m in self.cast if m["art"] not in taken]
        pool = [m for m in free if m["art"] in self.poses] or free or self.cast
        oldest = min(self.used.get(m["name"], 0) for m in pool)
        pick = random.choice([m for m in pool if self.used.get(m["name"], 0) == oldest])
        name, n = pick["name"], self.count.get(pick["name"], 0) + 1
        row = self.db.execute("insert into mascots (id, name, art, temp, hue, n) values (?, ?, ?, 0, 0, ?)", (aid, name, pick["art"], n)).lastrowid
        self.db.commit()
        self.known[aid], self.count[name], self.used[name] = {"base": name, "n": n, "art": pick["art"]}, n, row

    def dress(self, chats):
        agents = [a for c in chats for a in c["agents"]]
        here = [a for c in chats if c.get("state") != "closed" for a in c["agents"] if a["state"] not in GONE]
        with self.lock:
            late = time.monotonic() * 1000 - SOON
            seen = {a["id"] for a in agents}
            self.soon = {i: at for i, at in self.soon.items() if i not in seen and at > late}
            sat, self.seats = set(self.seats.values()), {}
            here.sort(key=lambda a: (a["id"] not in sat, a["since"]))  # whoever sat there a moment ago stays
            for a in here:
                if a["id"] in self.known:
                    self.seats.setdefault(self.known[a["id"]]["art"], a["id"])
            for a in here:
                if a["id"] not in self.known:
                    self.give(a["id"])
                    self.seats.setdefault(self.known[a["id"]]["art"], a["id"])
            for a in sorted(agents, key=lambda a: a["since"]):
                if a["id"] not in self.known:  # left before the office opened
                    self.give(a["id"])
            for a in agents:
                m = self.known[a["id"]]
                a.update(name=self.full(m), art=m["art"], poses=m["art"] in self.poses, temp=0, hue=0)
            for a in here:
                if self.seats[a["art"]] != a["id"]:
                    a.update(temp=1, hue=60 + zlib.crc32(a["id"].encode()) % 12 * 20)

    def find(self, ask, chats):
        """Agents that `ask` could mean, best first: (matches, others of that name). Nothing asked means everyone at work.

        A plain "Brook" is the Brook at work now, or else the latest one. Without a matching name, it looks at the tasks.
        """
        ask = " ".join(str(ask or "").casefold().split())
        rows = {}
        for c in sorted(chats, key=lambda c: c["state"] == "closed"):  # an agent also shows in copies of its chat
            for a in c["agents"]:
                at_work = c["state"] != "closed" and a["state"] not in GONE
                rows.setdefault(a["id"], {**{k: a[k] for k in ("id", "name", "state", "act", "title", "lead", "last")}, "here": at_work,
                                          "chat": c["title"], "chat_id": c["id"], "boss": c["agents"][0]["name"]})
        rows = sorted(rows.values(), key=lambda r: (not r["here"], -r["last"]))
        if not ask:
            return [r for r in rows if r["here"]], []
        same = [r for r in rows if self.known[r["id"]]["base"].casefold() == ask]
        if same:
            hits = [r for r in same if r["here"]] or same[:1]
            return hits, [r["name"] for r in same if r not in hits]
        exact = [r for r in rows if r["name"].casefold() == ask or f"{ask} " == f"{self.known[r['id']]['base'].casefold()} {self.known[r['id']]['n']} "]
        if exact:
            return exact, []
        return [r for r in rows if all(re.search(rf"\b{re.escape(w)}", f"{r['title']} {r['chat']}".casefold()) for w in ask.split())][:5], []

"""Desktop notifications: says when a chat finishes its turn or needs the user, a helper finishes, or a wait is over.

Watches the same states the page shows, one poll after another, so a restart or a chat that has just
come in says nothing about what already happened. Sent with notify-send; without it, nothing happens.
There is no telling which chat the user is looking at, so these are sent either way.
"""
import html
import re
import shutil
import subprocess
import threading

KINDS = {"turn": "a chat ends its turn", "needs": "a chat needs you", "helper": "a subagent finishes", "wait": "an `office wait` is over"}
SETTLE = 3000  # ms a turn stays ended before it is said: a helper's news may be about to wake the chat
GATHER = 3000  # ms helpers that finish close together are collected into one
APART = 10_000  # ms between two notifications of one kind for one chat
MOST_NAMED = 3  # helpers named in one notification


def make_table(db):
    db.execute("create table if not exists settings (key text primary key, value text)")


def settings(db):
    """{"on": bool, and one bool per kind}. Everything is on until turned off."""
    off = {key for key, in db.execute("select key from settings where value = 'off'")}
    return {key: "notify." + key not in off for key in ("on", *KINDS)}


def turn(db, key, on):
    """Turn "on" (all notifications) or one kind on or off."""
    db.execute("insert or replace into settings values (?, ?)", ("notify." + key, "on" if on else "off"))
    db.commit()


def describe(db):
    s = settings(db)
    if not s["on"]:
        return "Notifications: off"
    kinds = ", ".join(f"{k} {'on' if s[k] else 'off'}" for k in KINDS)
    return f"Notifications: on ({kinds})" + ("" if shutil.which("notify-send") else ", but notify-send isn't installed")


def command(title, body, urgency, url, program="notify-send"):
    # The link is in the body: an action button would leave a process waiting on every notification.
    body = f'{html.escape(body, quote=False)}\n<a href="{url}">Open the office</a>'
    return [program, "--app-name", "Agent Office", "--urgency", urgency, "--", title, body]


def send(argv):
    """Run it without holding up the poll. A missing or failing notify-send is not an error."""
    def run():
        try:
            subprocess.run(argv, capture_output=True, timeout=10)
        except (OSError, ValueError, subprocess.SubprocessError):
            pass
    thread = threading.Thread(target=run, daemon=True)
    thread.start()
    return thread


def need(act):
    """"Needs your OK: Run the tests" as "Run the tests"."""
    act = re.sub(r"^Needs your (OK: |permission to use )", "", act)
    return "a permission prompt" if re.fullmatch(r"Needs your (OK|permission)( in the chat)?", act) else act


class Notifier:
    def __init__(self, settings, url, run=send):
        self.settings, self.url, self.run = settings, url, run
        self.seen = {}  # chat id -> what it looked like at the last poll
        self.sent = {}  # (chat id, kind) -> when
        self.started = None

    def see(self, chats, now, logs, waits):
        """One poll. `logs` is chat id -> its transcript's Log, `waits` chat id -> (text, when it was set)."""
        self.started = now if self.started is None else self.started
        on = self.settings()
        here = {c["id"] for c in chats if c["state"] != "closed"}
        for cid in [c for c in self.seen if c not in here]:
            del self.seen[cid]  # left or closed, along with anything not yet said about it
        for c in chats:
            if c["id"] in here:
                self.chat(c, now, logs[c["id"]], waits.get(c["id"]), on)

    def chat(self, c, now, log, wait, on):
        cid, lead, subs = c["id"], c["agents"][0], c["agents"][1:]
        ready = c["state"] == "idle" and log.phase == "ended"  # not "stopped": the user did that
        needs = {a["id"]: a["act"] for a in c["agents"] if a["state"] == "needs"}
        old = self.seen.get(cid)
        new = old is None
        if new:
            old = self.seen[cid] = {"told": log.woke if ready else None, "since": None, "needs": needs, "subs": {},
                                    "wait": None, "helpers": [], "gathering": None}

        # A wait is over when something other than the user started the next turn.
        if old["wait"]:
            text, at = old["wait"]
            if not wait or wait[1] != at:
                old["wait"] = None  # cleared or replaced by hand
            elif log.woke > at:
                old["wait"] = None
                if log.woke_itself:
                    self.say(on, cid, "wait", now, c["title"], f"Done waiting: {text}")
        if wait and c["state"] == "waiting" and lead["act"].startswith("Waiting: "):
            old["wait"] = wait

        for aid, act in needs.items():
            if old["needs"].get(aid) != act:
                self.say(on, cid, "needs", now, c["title"], f"Needs you: {need(act)}")
        old["needs"] = needs

        for a in subs:
            was = old["subs"].get(a["id"])
            fresh = was is None and a["last"] >= self.started  # came and went between two polls
            if not new and a["state"] == "done" and (fresh or was not in (None, "done")) and on["on"] and on["helper"]:
                old["helpers"].append(a["title"])
                old["gathering"] = old["gathering"] or now
        old["subs"] = {a["id"]: a["state"] for a in subs}
        names = old["helpers"]
        if names and now - old["gathering"] >= GATHER and now - self.sent.get((cid, "helper"), -APART) >= APART:
            more = f" and {len(names) - MOST_NAMED} more" if len(names) > MOST_NAMED else ""
            body = f"Subagent finished: {names[0]}" if len(names) == 1 else f"{len(names)} subagents finished: {', '.join(names[:MOST_NAMED])}{more}"
            self.say(on, cid, "helper", now, c["title"], body, "low")
            old["helpers"], old["gathering"] = [], None

        if not ready:
            old["since"] = None
            return
        old["since"] = old["since"] or now
        if old["told"] != log.woke and now - old["since"] >= SETTLE:
            old["told"] = log.woke
            self.say(on, cid, "turn", now, c["title"], "Your turn")

    def say(self, on, cid, kind, now, title, body, urgency="normal"):
        if not on["on"] or not on[kind] or now - self.sent.get((cid, kind), -APART) < APART:
            return
        self.sent[cid, kind] = now
        self.run(command(title, body, urgency, self.url))

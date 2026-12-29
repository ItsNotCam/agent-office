"""Progress reports and summaries: asks a room's main chat how everything is going, or to sum itself up, and keeps what it answers.

`claude -p` with a small model hands the question to the chat. For a progress report, that asks its subagents and the chats started from it.
Nothing has to be sent back: a report opens with a line that carries the request's code, and the office reads it in the
chat's own transcript. A first report may come before everyone has answered; a later one with the same code replaces it.
"""
import json
import os
import re
import secrets
import shutil
import subprocess
import threading
import time

MODEL = "haiku"  # it only passes the question on
WAIT = 90  # seconds to hand it over
LATE = 10 * 60_000  # ms without the full report before you can ask again
KEEP = 20  # reports kept for each chat
LONGEST = 20_000  # characters
HEAD = re.compile(r"[\W_]*(?:Progress report|Summary) ([0-9a-f]{8}): (partial|complete)\b[^\n]*(?:\n|$)", re.I)
BUSY = ("working", "thinking", "quiet", "waiting", "needs", "failed")  # a chat in another state would only be woken by the question

ASK = """Progress report request {code}, sent by the user's Agent Office page when they pressed "Progress report" for this chat. It only asks for a status: don't start, stop or change any work for it.

1. Ask every subagent of yours that is still working, with SendMessage, to reply to "main" with SendMessage: what's done, what it's doing now, and anything blocking it, in one or two sentences, then carry on with its work.
{chats}2. End your turn with a first report from what you know now. Their answers will wake you. Once all have answered or finished, end that turn with the full report. If you were in the middle of something, carry on with it after reporting.

Start each report with exactly this line, alone: "Progress report {code}: partial" while answers are missing, or "Progress report {code}: complete" when they are all in, or when there was nobody to ask. After that line write short markdown: one or two sentences on the overall status, then a bullet for each one you asked (its name or task, what's done, what it's doing now), then what's blocked or needs the user, if anything. If someone can't be reached, say so in the report.
"""
CHATS = """   Also ask these chats, which were started from this one, the same about themselves and their subagents, to be sent back to this chat with SendMessage:
{list}
"""

SUM_UP = """Summary request {code}, sent by the user's Agent Office page when they pressed "Summary" for this chat. They want to get back up to speed after time away. It only asks for a summary: don't start, stop or change any work for it, and don't run anything to answer it.

Look back over this whole conversation and work out the original goal, the decisions that were confirmed, the files or code that changed, and exactly where it stopped. If you were in the middle of something, carry on with it after the summary.

End your turn with the summary. Start it with exactly this line, alone: "Summary {code}: complete". After that line write short markdown with only these four sections, factual and without filler:

### Goal & Context
One or two sentences on what was being built or solved.
### What Was Completed
A bullet for each confirmed fact, decision made and working solution. Leave out anything that wasn't confirmed.
### Where We Stopped
The exact blocker, open question or last step in progress.
### Recommended Next Steps
Two or three actions to resume work right now.
"""


def now_ms():
    return int(time.time() * 1000)


def read(text):
    """(code, whether it's complete, the report) if this text is a progress report or a summary, or None."""
    m = HEAD.match(text)
    return (m[1].lower(), m[2].lower() == "complete", text[m.end():].strip()[:LONGEST]) if m else None


def address(session):
    """Where a running chat takes messages, or None."""
    path = str(session.get("messagingSocketPath") or "")
    return "uds:" + path if re.fullmatch(r"/[\w./-]+", path, re.ASCII) else None


def question(code, others):
    """`others`: (title, address) of the chats started from this one."""
    listed = "\n".join(f"   - {json.dumps(' '.join(title.split())[:80], ensure_ascii=False)}: {to}" for title, to in others)
    return ASK.format(code=code, chats=CHATS.format(list=listed) if others else "")


def program():
    home = os.path.expanduser("~/.local/bin/claude")
    return shutil.which("claude") or (home if os.access(home, os.X_OK) else None)


def send(to, text, folder):
    """Hand a message to a running chat through `claude -p`. Returns why it couldn't, or None."""
    claude = program()
    if not claude:
        return "The claude command wasn't found on this computer."
    say = (f"Call SendMessage once, with `to` set to {json.dumps(to)} and `message` set to the text between the <message> tags, copied exactly. "
           f"Then reply with only the word sent, or say in one sentence why it couldn't be sent.\n<message>\n{text}</message>")
    os.makedirs(folder, mode=0o700, exist_ok=True)
    try:
        out = subprocess.run([claude, "-p", "--model", MODEL, "--name", "Agent Office", "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "",
                              "--tools", "SendMessage", "--allowedTools", "SendMessage", "--permission-prompts", "none", "--output-format", "json"],
                             input=say, capture_output=True, text=True, timeout=WAIT, cwd=folder,
                             env={k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")})
        got = json.loads(out.stdout)
        got = got[-1] if isinstance(got, list) else got
        said = str(got.get("result") or "").strip()
    except subprocess.TimeoutExpired:
        return "Passing the question on took too long."
    except (OSError, ValueError, AttributeError, IndexError):
        return "Claude couldn't pass the question on."
    if got.get("is_error") or not re.match(r"\W*sent\b", said, re.I):
        return "Claude couldn't pass the question on" + (f": {said[:200]}" if said else ".")
    return None


class Reports:
    def __init__(self, db, data, send=send):
        self.db, self.folder, self.send = db, os.path.join(data, "desk"), send
        self.lock = threading.RLock()
        db.execute("create table if not exists reports (n integer primary key autoincrement, chat text, code text, at int, state text, why text, body text, got int, kind text default 'report')")
        if "kind" not in [c[1] for c in db.execute("pragma table_info(reports)")]:
            db.execute("alter table reports add column kind text default 'report'")
        db.execute("update reports set state = 'failed', why = 'The office was closed before the question was passed on.' where state = 'sending'")
        db.commit()

    def rows(self, sql, *args):
        with self.lock:
            return self.db.execute(sql, args).fetchall()

    def write(self, sql, *args):
        with self.lock:
            n = self.db.execute(sql, args)
            self.db.commit()
            return n

    def last(self, chat, now):
        """The chat's latest report as the page needs it, without its text."""
        row = self.rows("select n, at, state, got, kind from reports where chat = ? order by n desc limit 1", chat)
        if not row:
            return None
        n, at, state, got, kind = row[0]
        return {"n": n, "kind": kind, "at": at, "state": state, "got": got, "open": state in ("sending", "asked", "partial") and now - at < LATE}

    def list(self, chat, now):
        rows = self.rows("select n, at, state, why, body, got, kind from reports where chat = ? order by n desc limit ?", chat, KEEP)
        return [{"n": n, "kind": kind, "at": at, "state": state, "why": why, "body": body, "got": got, "late": state in ("asked", "partial") and now - at >= LATE}
                for n, at, state, why, body, got, kind in reversed(rows)]

    def ask(self, chat, to, others, wake=lambda: None, now=None, kind="report"):
        """Ask a chat for a report or a summary, unless it's still busy with the last one. The question goes out in the background."""
        now = now or now_ms()
        with self.lock:
            last = self.last(chat, now)
            if last and last["open"]:
                return None
            code = secrets.token_hex(4)
            n = self.write("insert into reports (chat, code, at, state, kind) values (?, ?, ?, 'sending', ?)", chat, code, now, kind).lastrowid
            self.write("delete from reports where chat = ? and n not in (select n from reports where chat = ? order by n desc limit ?)", chat, chat, KEEP)

        def go():
            why = self.send(to, SUM_UP.format(code=code) if kind == "summary" else question(code, others), self.folder)
            # Only if it's still waiting: the report itself may have been faster.
            self.write("update reports set state = ?, why = ? where n = ? and state = 'sending'", "failed" if why else "asked", why, n)
            wake()
        t = threading.Thread(target=go, daemon=True)
        t.start()
        return t

    def dress(self, chats, told, now):
        """Take in what the chats have reported, and add "asks" to each chat. `told`: chat id -> {code: (complete, text, when)}."""
        for n, chat, code, state, body in self.rows("select n, chat, code, state, body from reports where state != 'complete'"):
            new = told.get(chat, {}).get(code)
            now_is = new and ("complete" if new[0] else "partial")
            if new and (now_is, new[1]) != (state, body):
                self.write("update reports set state = ?, body = ?, got = ?, why = null where n = ?", now_is, new[1], new[2], n)
        for c in chats:
            c["asks"] = self.last(c["id"], now)

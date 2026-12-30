"""Permissions and questions that can be answered on the page.

When Claude Code asks for something, it runs the hook script next to its own prompt and takes whichever answer comes first. The script
holds a connection to the office open meanwhile. While it does, the page shows the request, and what the user picks goes back down that
connection. If they answer in the Claude app instead, Claude Code ends the script, the connection closes and the request is gone here too.
Only "allow this once" exists: nothing here changes what an agent may do later.
"""
import json
import secrets
import select
import socket
import threading
import time
import unicodedata

import transcripts
from talk import asked

LONGEST = 60_000  # characters of a request the page shows. A longer one can only be answered in the app, as nothing may be left out
APP_ONLY = ("ExitPlanMode",)  # approving a plan also picks what happens next, which the page can't do
DENIED = "The user said no to this in Agent Office. Don't try it another way: ask them what they'd like instead, or carry on without it."


def plain(text):
    """Text as it is, except that characters which are invisible or change the direction of what follows are spelled out."""
    return "".join(c if c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cf", "Co", "Cn", "Zl", "Zp") else f"\\u{ord(c):04x}" for c in str(text))


def spell(tool, args):
    """Everything a call would do, in words: nothing is left out."""
    rest = dict(args)
    lines = [str(rest.pop("command"))] if tool == "Bash" and "command" in rest else []
    rest.pop("description", None) if tool == "Bash" else None  # shown above it
    for k, v in rest.items():
        v = v if isinstance(v, str) else json.dumps(v, indent=2, ensure_ascii=False)
        lines.append(f"{k}:\n{v}" if "\n" in v else f"{k}: {v}")
    return plain("\n\n".join(lines) if tool == "Bash" else "\n".join(lines))


def shown(tool, args):
    """What the page shows of a request, or None if it can't be answered there."""
    if tool in APP_ONLY or not isinstance(args, dict):
        return None
    if tool == "AskUserQuestion":
        questions = asked(args)
        whole = isinstance(args.get("questions"), list) and len(questions) == len(args["questions"]) and len({q["question"] for q in questions}) == len(questions)
        return {"what": "question", "tool": tool, "title": "", "why": "", "text": "", "questions": questions} if questions and whole else None
    text = spell(tool, args)
    if len(text) > LONGEST:
        return None
    parts = tool.split("__")
    title = f"{parts[-1]} ({parts[1]})" if tool.startswith("mcp__") and len(parts) > 2 else tool
    return {"what": "permission", "tool": tool, "title": plain(title), "why": plain(args.get("description") or "")[:300] if tool == "Bash" else "", "text": text, "questions": []}


def closed(sock):
    """Whether the other side has hung up."""
    try:
        return bool(select.select([sock], [], [], 0)[0]) and sock.recv(1, socket.MSG_PEEK) == b""
    except (OSError, ValueError):
        return True


class Asks:
    def __init__(self, changed=lambda: None):
        self.lock, self.open, self.changed = threading.Lock(), {}, changed  # key -> the request

    def hold(self, d, sock):
        """Keep a request open until it's answered here, or the script hangs up. Returns Claude Code's decision, or None."""
        chat, agent, tool, args = (d.get(k) for k in ("session_id", "agent_id", "tool_name", "tool_input"))
        view = shown(str(tool or ""), args)
        if not chat or not view:
            return None
        ask = {"key": secrets.token_urlsafe(12), "chat": str(chat), "agent": str(agent or chat), "at": int(time.time() * 1000), "view": view, "input": args,
               "tool": str(tool), "done": threading.Event(), "decision": None}
        with self.lock:
            self.open[ask["key"]] = ask
        self.changed()
        try:
            while not ask["done"].wait(0.5):
                if closed(sock):
                    return None
            return ask["decision"]
        finally:
            with self.lock:
                self.open.pop(ask["key"], None)
            self.changed()

    def answer(self, key, d):
        """What the user picked. Returns why it can't be, or None. The first answer counts."""
        with self.lock:
            ask = self.open.get(key) if isinstance(key, str) else None
            if not ask or ask["done"].is_set():
                return "That was already answered."
            if ask["view"]["what"] == "question":
                given = d.get("answers")
                names = [q["question"] for q in ask["view"]["questions"]]
                if not isinstance(given, dict) or set(given) != set(names) or not all(isinstance(v, str) and v.strip() and len(v) <= 4000 for v in given.values()):
                    return "Answer every question first."
                ask["decision"] = {"behavior": "allow", "updatedInput": {**ask["input"], "answers": given}}
            elif d.get("allow") is True:
                ask["decision"] = {"behavior": "allow"}
            elif d.get("allow") is False:
                ask["decision"] = {"behavior": "deny", "message": DENIED}
            else:
                return "Allow it or deny it."
            ask["done"].set()
        return None

    def of(self, agent=None):
        """The open requests, oldest first: of one agent, or all."""
        with self.lock:
            return sorted((a for a in self.open.values() if not a["done"].is_set() and agent in (None, a["agent"])), key=lambda a: a["at"])

    def dress(self, chats):
        """Count each agent's requests. One that has any needs the user, whatever its transcript says so far."""
        count = {}
        for a in self.of():
            count.setdefault((a["chat"], a["agent"]), []).append(a)
        for c in chats:
            for a in c["agents"]:
                mine = count.get((c.get("id"), a["id"]), [])
                a["asks"] = len(mine)
                if mine and a["state"] in ("working", "thinking", "quiet", "waiting"):
                    view = mine[0]["view"]
                    a["state"], a["act"] = "needs", view["questions"][0]["question"] if view["questions"] else transcripts.clip(f"Needs your OK: {view['why'] or view['text']}")
                    if a["lead"]:
                        c["state"] = "needs"

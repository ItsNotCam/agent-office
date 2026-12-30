"""A chat's conversation as the page shows it, read from its transcript a piece at a time.

A transcript can be hundreds of megabytes, so nothing here reads one whole: the page starts at the end and asks for more.
Each piece is a list of events in the order they were written, and the page folds those into what you see (web/talk.js).
A tool call and its result are two events, as they may be in different pieces.
"""
import base64
import json
import os
import re
import struct

import transcripts
from controls import NOTE

FEW = 60  # events that make up a first piece
MOST = 24 * 2 ** 20  # bytes read for one piece, unless a single line is longer
BLOCK = 256 * 1024
LONG = 20_000  # characters of a call's output, or of a file's text
WIDE = 600  # lines of a diff
PICTURES = {"image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp"}
WORTH = re.compile(rb'"type": ?"(?:user|assistant|attachment)"|"compact_boundary"')  # a look before the work of reading the line
KINDS = {"Bash": "bash", "Read": "read", "Edit": "edit", "NotebookEdit": "edit", "Write": "write", "Grep": "search", "Glob": "search", "ToolSearch": "search",
         "WebFetch": "web", "WebSearch": "web", "Agent": "helper", "Task": "helper", "SendMessage": "helper"}
QUIET = ("update_plan", "office_steps", "MarkChapter", "ScheduleWakeup")  # their effect shows elsewhere on the page
REMINDER = re.compile(r"<system-reminder>.*?</system-reminder>\s*", re.S)
COMMAND = re.compile(r"<command-name>\s*(.*?)\s*</command-name>", re.S)
ARGUMENTS = re.compile(r"<command-args>\s*(.*?)\s*</command-args>", re.S)


def shorten(text, most=LONG):
    """(the text, whether it was cut). The end of a long output says more than its middle, so both ends stay."""
    text = str(text or "")
    if len(text) <= most:
        return text, False
    head = most // 4
    return f"{text[:head]}\n\n… {len(text) - most:,} characters left out …\n\n{text[head - most:]}", True


def size(source):
    """A PNG's width and height, from its first bytes, so that the page can hold its place while it loads."""
    try:
        head = base64.b64decode(source["data"][:64])
        if head[:8] == b"\x89PNG\r\n\x1a\n":
            return dict(zip("wh", struct.unpack(">II", head[16:24])))
    except (KeyError, TypeError, ValueError, struct.error):
        pass
    return {}


def pictures(blocks, first=0):
    """The images among a row's blocks. They're fetched one by one, by their number in the row."""
    return [{"n": n, **size(source)} for n, source in enumerate(sources(blocks), first)]


def sources(blocks):
    for b in blocks if isinstance(blocks, list) else []:
        if not isinstance(b, dict):
            continue
        if b.get("type") == "image" and isinstance(b.get("source"), dict) and b["source"].get("type") == "base64" and b["source"].get("media_type") in PICTURES:
            yield b["source"]
        elif b.get("type") == "tool_result":
            yield from sources(b.get("content"))


def texts(blocks):
    return "\n".join(str(b.get("text") or "") for b in blocks if isinstance(b, dict) and b.get("type") == "text")


def patch(found):
    """An edit's changed lines, as the tool recorded them."""
    out = []
    for hunk in found if isinstance(found, list) else []:
        if not isinstance(hunk, dict) or not isinstance(hunk.get("lines"), list):
            continue
        old, new = int(hunk.get("oldStart") or 1), int(hunk.get("newStart") or 1)
        out.append({"t": "@", "s": f"Line {new}"})
        for line in hunk["lines"]:
            line, sign = str(line), str(line)[:1]
            if sign not in "+- " or not sign:
                continue
            row = {"t": sign, "s": line[1:1000]}
            if sign != "+":
                row["o"], old = old, old + 1
            if sign != "-":
                row["n"], new = new, new + 1
            out.append(row)
            if len(out) >= WIDE:
                return [*out, {"t": "@", "s": "The rest isn't shown"}]
    return out


def asked(args):
    """The questions of an AskUserQuestion call."""
    out = []
    for q in args.get("questions") if isinstance(args.get("questions"), list) else []:
        if isinstance(q, dict) and q.get("question"):
            options = [o for o in q.get("options") or [] if isinstance(o, dict)]
            out.append({"question": str(q["question"]), "header": str(q.get("header") or ""), "multi": bool(q.get("multiSelect")),
                        "options": [{"label": str(o.get("label") or ""), "desc": str(o.get("description") or "")} for o in options]})
    return out


def call(name, args):
    """What the page needs of a tool call."""
    kind = KINDS.get(name, "other")
    out = {"tool": kind, "title": transcripts.describe(name, args)}
    if kind == "bash":
        out["command"] = shorten(args.get("command"))[0]
    elif kind in ("read", "edit", "write"):
        out["path"] = str(args.get("file_path") or args.get("notebook_path") or "")
        if kind == "write":
            out["code"] = shorten(args.get("content"))[0]
    elif kind == "helper" and name != "SendMessage":
        out["helper"] = transcripts.clip(args.get("description") or args.get("prompt"), 90)
    elif args:
        out["command"] = shorten(json.dumps(args, indent=2, ensure_ascii=False), 6000)[0]
    if name == "AskUserQuestion":
        out["questions"] = asked(args)
    if name == "ExitPlanMode":
        out["plan"] = str(args.get("plan") or "")
    return out


def result(b, row, first):
    """What the page needs of a tool's result."""
    made = row.get("toolUseResult")
    made = made if isinstance(made, dict) else {}
    content = b.get("content")
    said = content if isinstance(content, str) else texts(content or [])
    out = {"ok": not b.get("is_error")}
    if isinstance(made.get("structuredPatch"), list) and made["structuredPatch"]:
        out["diff"] = patch(made["structuredPatch"])
    elif isinstance(made.get("file"), dict) and isinstance(made["file"].get("content"), str):
        out["code"], cut = shorten(made["file"]["content"])
        out["line"] = made["file"].get("startLine") or 1
        out.update({"cut": True} if cut else {})
    elif isinstance(made.get("agentId"), str):
        out["agent"] = made["agentId"]
    elif isinstance(made.get("answers"), dict):
        out["answers"] = [{"q": str(q), "a": ", ".join(map(str, a)) if isinstance(a, list) else str(a)} for q, a in made["answers"].items()]
    elif made.get("type") != "create":
        if "stdout" in made:
            said = "\n".join(filter(None, (str(made["stdout"] or "").rstrip(), str(made.get("stderr") or "").strip()))) or ("" if out["ok"] else said)
        out["output"], cut = shorten(said)
        out.update({"cut": True} if cut else {})
    if not out["ok"] and "output" not in out:
        out["output"] = shorten(said)[0]
    images = pictures(content, first)
    return {**out, "images": images} if images else out


def events(row, main):
    """What one row of a transcript says. Leaves out what the app adds for the model, and what the page shows elsewhere."""
    kind = row.get("type")
    if main and row.get("isSidechain"):
        return
    if kind == "system":
        if row.get("subtype") == "compact_boundary":
            yield {"k": "end", "text": "Earlier messages were summarized"}
        return
    if kind == "attachment":
        a = row.get("attachment")
        a = a if isinstance(a, dict) else {}
        if a.get("type") == "queued_command" and a.get("commandMode") in (None, "prompt"):  # sent while it was working
            prompt, origin = a.get("prompt"), a.get("origin")
            who = origin.get("kind") if isinstance(origin, dict) else "human" if a.get("commandMode") else ""
            if who == "human":
                yield from typed([{"type": "text", "text": prompt}] if isinstance(prompt, str) else prompt)
            elif who == "coordinator":
                yield {"k": "lead", "text": str(prompt)}
        elif a.get("type") == "hook_additional_context":
            for text in a.get("content") if isinstance(a.get("content"), list) else []:
                if str(text).startswith(NOTE):
                    yield {"k": "note", "text": str(text)}
        return
    message = row.get("message")
    content = message.get("content") if isinstance(message, dict) else None
    if isinstance(content, str):
        content = [{"type": "text", "text": content}]
    if not isinstance(content, list):
        return
    blocks = [b for b in content if isinstance(b, dict)]
    if kind == "assistant":
        for b in blocks:
            name, args = str(b.get("name") or ""), b.get("input")
            args = args if isinstance(args, dict) else {}
            if b.get("type") == "text" and str(b.get("text") or "").strip():
                yield {"k": "say", "md": str(b["text"]).strip()}
            elif b.get("type") == "tool_use" and name == "SubagentHandback":
                yield {"k": "say", "md": max((v for v in args.values() if isinstance(v, str)), key=len, default="")}
            elif b.get("type") == "tool_use" and not name.endswith(QUIET):
                yield {"k": "call", "id": str(b.get("id")), "name": name, **call(name, args)}
        if message.get("stop_reason") in ("end_turn", "stop_sequence") or row.get("isApiErrorMessage"):
            yield {"k": "over"}
        return
    if kind != "user":
        return
    for i, b in enumerate(blocks):
        if b.get("type") == "tool_result":
            yield {"k": "result", "id": str(b.get("tool_use_id")), **result(b, row, len(pictures(blocks[:i])))}
    origin = row.get("origin")
    origin = str(origin.get("kind")) if isinstance(origin, dict) else ""
    if row.get("isCompactSummary") or any(b.get("type") == "tool_result" for b in blocks):
        return
    if origin == "peer":
        yield {"k": "end", "text": "A subagent handed in its report" if row["origin"].get("handback") else "Another chat sent a message"}
    elif origin == "task-notification":
        yield {"k": "news"}
    elif origin == "coordinator":
        yield {"k": "lead", "text": texts(blocks).split("\n", 1)[-1].strip()}  # the first line only says who it's from
    elif not row.get("isMeta"):
        yield from typed(blocks)


def typed(blocks):
    """Something the user sent. Reminders the app put beside their words aren't theirs."""
    blocks = blocks if isinstance(blocks, list) else []
    text = REMINDER.sub("", texts(blocks)).strip()
    command = COMMAND.search(text) if text.startswith("<command-") else None
    if command:
        more = ARGUMENTS.search(text)
        text = f"{command[1]} {more[1] if more else ''}".strip()
    if text.startswith("[Request interrupted by user"):
        yield {"k": "end", "text": "You stopped this turn", "cut": True}
    elif text.startswith("<task-notification"):
        yield {"k": "news"}
    else:
        images = pictures(blocks)
        if images or text and not text.startswith(("<local-command", "<bash-", "<cross-session-message", "<agent-message")):
            yield {"k": "user", "text": text, **({"images": images} if images else {})}


def parse(line, at, main):
    """One line's events. Each has the line's place in the file, which never changes, so the page can tell them apart and order them."""
    if not WORTH.search(line):
        return []
    try:
        row = json.loads(line)
    except ValueError:
        return []
    if not isinstance(row, dict):
        return []
    stamp = transcripts.ms(row.get("timestamp"))
    return [{"o": at, "i": i, "at": stamp, **e} for i, e in enumerate(events(row, main))]


def backwards(f, end):
    """The lines that end before `end`, last one first, as (place, line)."""
    parts, at = [], end  # `parts`: the pieces of a line whose start hasn't been found, last one first
    while at > 0:
        step = min(BLOCK, at)
        at -= step
        f.seek(at)
        block = f.read(step)
        cut = len(block)
        while True:
            n = block.rfind(b"\n", 0, cut)
            if n < 0:
                parts.append(block[:cut])
                break
            line = block[n + 1:cut] + b"".join(reversed(parts))
            parts = []
            if line:
                yield at + n + 1, line
            cut = n
    line = b"".join(reversed(parts))
    if line:
        yield 0, line


def whole(f, size):
    """Where the last complete line ends. The app may be halfway through writing the next one."""
    at = size
    while at > 0:
        step = min(BLOCK, at)
        at -= step
        f.seek(at)
        n = f.read(step).rfind(b"\n")
        if n >= 0:
            return at + n + 1
    return 0


def piece(path, main, before=None, after=None, file=None):
    """A part of the conversation: its latest, or what came before or after a place in the file. None if there's no such file.

    `file` is what the page last heard the file was. When it's another one now, the page has to start over, and gets the latest.
    """
    try:
        with open(path, "rb") as f:
            st = os.fstat(f.fileno())
            name = f"{st.st_dev:x}-{st.st_ino:x}"
            if file and file != name or after is not None and after > st.st_size or before is not None and before > st.st_size:
                before = after = None
            out = {"file": name}
            if after is not None:
                f.seek(after)
                data = f.read(MOST)
                end = data.rfind(b"\n") + 1
                if not end and len(data) == MOST:  # one line longer than that
                    data += f.readline()
                    end = len(data) if data.endswith(b"\n") else 0
                found, at = [], after
                for line in data[:end].split(b"\n")[:-1]:
                    found += parse(line, at, main)
                    at += len(line) + 1
                return {**out, "events": found, "to": after + end, "behind": after + end < st.st_size and end > 0}
            end = whole(f, st.st_size) if before is None else before
            found, start, n = [], end, 0
            for at, line in backwards(f, end):
                new = parse(line, at, main)
                found.append(new)
                n += sum(e["k"] != "result" for e in new)
                start = at
                if n >= FEW or end - start >= MOST:
                    break
            else:
                start = 0
            return {**out, "events": [e for row in reversed(found) for e in row], "from": start, "to": end, "more": start > 0}
    except (OSError, ValueError):
        return None


def picture(path, at, n):
    """(type, bytes) of an image in the line at `at`, or None."""
    try:
        with open(path, "rb") as f:
            if at:
                f.seek(at - 1)
                if f.read(1) != b"\n":
                    return None
            row = json.loads(f.readline())
        a = row.get("attachment")
        blocks = a.get("prompt") if isinstance(a, dict) else row["message"]["content"]
        source = list(sources(blocks))[n]
        return source["media_type"], base64.b64decode(source["data"])
    except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
        return None

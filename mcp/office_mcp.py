"""The `office` MCP server: office_steps shows an agent's steps, office_who finds agents by name.

Standard library only. office_steps just checks its input and answers: the call is
already in the agent's own transcript, which is where the office reads it.
"""
import json
import os
import sys

PORT = int(os.environ.get("OFFICE_PORT") or 8770)

FEW, MANY = 3, 7
TOOL = {
    "name": "office_steps",
    "title": "Report steps",
    "description": "Shows your progress on the Agent Office board. When you start, send steps: the 3-7 short steps of your task. "
                   "Each time you finish one, send done: how many are finished so far. Send steps again if the plan changes.",
    "inputSchema": {
        "type": "object",
        "properties": {
            "steps": {"type": "array", "items": {"type": "string"}, "minItems": FEW, "maxItems": MANY,
                      "description": "The whole list, a few plain words each. Replaces any earlier list."},
            "done": {"type": "integer", "minimum": 0, "maximum": MANY,
                     "description": "How many steps are finished, counted from the first. With steps, leave out for none."},
            "label": {"type": "string", "maxLength": 24, "description": "One or two words for what you work on, such as \"Cart query\". Shown in place of your name."},
        },
        "additionalProperties": False,
    },
    "annotations": {"readOnlyHint": True, "openWorldHint": False},
    "_meta": {"anthropic/alwaysLoad": True},  # listed from the start, so no search is needed to find it
}
WHO = {
    "name": "office_who",
    "title": "Who is who",
    "description": "Finds agents on the Agent Office board by name: what each one is doing and how to reach it. Use it when the user or a message "
                   "mentions an agent by name, such as Brook Biscuit or Nomi 2. A plain name means the one at work now. Leave the name out to list everyone at work.",
    "inputSchema": {
        "type": "object",
        "properties": {"name": {"type": "string", "description": "A name from the board, or a few words from the agent's task."}},
        "additionalProperties": False,
    },
    "annotations": {"readOnlyHint": True, "openWorldHint": False},
    "_meta": {"anthropic/alwaysLoad": True},
}


def who(args):
    """(answer, is it an error)"""
    import _socket  # urllib would load OpenSSL, which this server then holds for as long as the chat lasts
    ask = args.get("name") if isinstance(args, dict) else None
    ask = ask.strip() if isinstance(ask, str) else ""
    try:
        quoted = "".join(f"%{b:02X}" for b in ask.encode())  # every byte, so nothing can end the line
        s = _socket.socket(_socket.AF_INET, _socket.SOCK_STREAM)
        try:
            s.settimeout(3)
            s.connect(("127.0.0.1", PORT))
            s.sendall(f"GET /api/who?name={quoted} HTTP/1.1\r\nHost: 127.0.0.1:{PORT}\r\nConnection: close\r\n\r\n".encode())
            reply = b""
            while part := s.recv(65536):
                reply += part
        finally:
            s.close()
        head, _, body = reply.partition(b"\r\n\r\n")
        if b" 200 " not in head.split(b"\r\n")[0]:
            raise OSError("the office didn't answer")
        got = json.loads(body)
    except (OSError, ValueError):
        return "The Agent Office isn't open, so nobody can be looked up.", True
    if not got["found"]:
        return (f"Nobody on the board goes by {ask!r}, and no task there matches it." if ask else "Nobody is at work right now."), False
    lines = []
    for a in got["found"]:
        doing = a["act"] if a["here"] else {"done": "finished", "stopped": "was stopped"}.get(a["state"], "its chat is closed")
        if a["lead"]:
            lines.append(f"{a['name']} leads the chat {a['chat']!r}. Now: {doing}. "
                         + (f"To reach it from another chat: SendMessage to that chat, as ListAgents names it (session {a['id']})." if a["here"] else f"Session {a['id']}."))
        else:
            lines.append(f"{a['name']} is a helper in the chat {a['chat']!r}, led by {a['boss']}. Task: {a['title']!r}. Now: {doing}. "
                         f"To reach it from that chat: SendMessage to {a['id']}. From any other chat: ask {a['boss']} to pass it on (session {a['chat_id']}).")
    if got["others"]:
        lines.append("Earlier agents with that name: " + ", ".join(got["others"][:8]) + ".")
    return "\n".join(lines), False


def report(args):
    """(answer, is it an error)"""
    args = args if isinstance(args, dict) else {}
    steps, done = args.get("steps"), args.get("done")
    if steps is None and done is None:
        return "Send steps (3-7 short strings), done (how many are finished), or both.", True
    if steps is not None:
        if not isinstance(steps, list) or not all(isinstance(s, str) and s.strip() for s in steps):
            return "steps must be a list of short strings.", True
        if not FEW <= len(steps) <= MANY:
            return f"Send {FEW} to {MANY} steps, not {len(steps)}.", True
    if args.get("label") is not None and not isinstance(args["label"], str):
        return "label must be one or two words.", True
    most = MANY if steps is None else len(steps)
    if done is not None and (type(done) is not int or not 0 <= done <= most):
        return f"done must be a whole number from 0 to {most}.", True
    return (f"{done} done." if steps is None else f"{len(steps)} steps on the board, {done or 0} done."), False


def answer(call):
    """The reply to one JSON-RPC message, or None if it needs none."""
    method, params = call.get("method"), call.get("params")
    params = params if isinstance(params, dict) else {}
    if "id" not in call or not method:
        return None
    if method == "initialize":
        result = {"protocolVersion": params.get("protocolVersion") or "2025-06-18", "capabilities": {"tools": {}},
                  "serverInfo": {"name": "office", "version": "1"}}
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": [TOOL, WHO]}
    elif method == "tools/call" and params.get("name") in (TOOL["name"], WHO["name"]):
        text, bad = (report if params["name"] == TOOL["name"] else who)(params.get("arguments"))
        result = {"content": [{"type": "text", "text": text}], "isError": bad}
    else:
        return {"jsonrpc": "2.0", "id": call["id"], "error": {"code": -32601, "message": f"Unknown request: {method}"}}
    return {"jsonrpc": "2.0", "id": call["id"], "result": result}


def main():
    for line in sys.stdin.buffer:
        try:
            call = json.loads(line)
        except ValueError:
            continue
        reply = answer(call) if isinstance(call, dict) else None
        if reply:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()

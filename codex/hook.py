"""Pass a single Bash approval to Codex Office, falling back to Codex on failure."""

import json
import socket
import sys
from pathlib import Path


def main():
    d = json.load(sys.stdin)
    if d.get("hook_event_name") != "PermissionRequest" or d.get("tool_name") != "Bash":
        return
    keys = ("session_id", "turn_id", "cwd", "tool_name", "tool_input")
    line = json.dumps({k: d[k] for k in keys}).encode() + b"\n"
    if len(line) > 64000:
        return
    with socket.socket(socket.AF_UNIX) as s:
        s.settimeout(1)
        s.connect(str(Path.home() / ".local/share/codex-office/approvals.sock"))
        s.sendall(line)
        s.settimeout(45)
        with s.makefile("rb") as stream:
            value = json.loads(stream.readline(2048)).get("behavior")
    if value in ("allow", "deny"):
        decision = {"behavior": value}
        if value == "deny":
            decision["message"] = "Denied in Codex Office. Do not retry."
        print(json.dumps({"hookSpecificOutput": dict(hookEventName="PermissionRequest", decision=decision)}))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        pass

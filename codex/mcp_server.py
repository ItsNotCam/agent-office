"""Reuse the existing MCP protocol and step validation with a Codex-specific directory."""

import http.client
import json
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mcp"))
import office_mcp as protocol


def who(args):
    client = http.client.HTTPConnection("127.0.0.1", 8771, timeout=3)
    try:
        name = (args or {}).get("name", "")
        client.request("GET", "/api/who?" + urllib.parse.urlencode({"name": name}))
        data = json.load(client.getresponse())
        rows = [
            f"{a['name']} · {a['chat']} · {a['act']} · Codex thread {a['chat_id']}" for a in data["found"]
        ]
        return "\n".join(rows) or "No matching Codex agents.", False
    except (ValueError, KeyError, OSError, http.client.HTTPException, AttributeError):
        return "Codex Office is unavailable.", True
    finally:
        client.close()


if __name__ == "__main__":
    protocol.who = who
    protocol.WHO["description"] = "Find Codex Office agents and their current activities by name or task."
    protocol.main()

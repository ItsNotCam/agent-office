"""The office's hooks in the user's own Claude Code settings, which every project gets, or in one folder's. That's what makes messages, permissions and
"needs you" work. A project can have them in its own settings too: Claude Code runs a hook that is in two places once.
Open chats read the file again when it changes, so they don't need a restart.
"""
import json
import os
import tempfile

SCRIPT = "agent-office/app/hooks/office_hook.py"  # in the command of every hook of ours, and of nobody else's
EXAMPLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hooks", "settings.example.json")


def path(home, folder=None):
    """The user's settings, or a folder's own that aren't shared with anyone."""
    if folder:
        return os.path.join(folder, ".claude", "settings.local.json")
    return os.path.join(os.environ.get("CLAUDE_CONFIG_DIR") or os.path.join(home, ".claude"), "settings.json")


def read(file):
    """The settings. Raises ValueError if the file isn't what it should be, so it's never written over."""
    try:
        with open(file, encoding="utf-8") as f:
            d = json.load(f)
    except FileNotFoundError:
        return {}
    hooks = d.get("hooks", {}) if isinstance(d, dict) else None
    if not isinstance(hooks, dict) or not all(isinstance(groups, list) for groups in hooks.values()):
        raise ValueError("not settings")
    return d


def ours(hook):
    return isinstance(hook, dict) and SCRIPT in str(hook.get("command"))


def without(hooks):
    """These hooks less the office's, and less what is empty without them."""
    out = {}
    for event, groups in hooks.items():
        kept = []
        for g in groups:
            mine = isinstance(g, dict) and isinstance(g.get("hooks"), list) and any(map(ours, g["hooks"]))
            left = [h for h in g["hooks"] if not ours(h)] if mine else None
            if not mine or left:
                kept.append({**g, "hooks": left} if mine else g)
        if kept or not groups:
            out[event] = kept
    return out


def on(file):
    """Whether they're all there, as this version has them."""
    try:
        have = read(file).get("hooks", {})
    except (OSError, ValueError):
        return False
    with open(EXAMPLE, encoding="utf-8") as f:
        return all(g in have.get(event, []) for event, groups in json.load(f)["hooks"].items() for g in groups)


def turn(file, wanted):
    """Add them, or take them out. Everything else in the file stays. Returns whether anything changed."""
    file = os.path.realpath(file)
    d = read(file)
    hooks = without(d.get("hooks", {}))
    if wanted:
        with open(EXAMPLE, encoding="utf-8") as f:
            for event, groups in json.load(f)["hooks"].items():
                hooks[event] = hooks.get(event, []) + groups
    new = {**d, "hooks": hooks}
    if not hooks:
        del new["hooks"]
    if new == d:
        return False
    os.makedirs(os.path.dirname(file), exist_ok=True)
    mode = os.stat(file).st_mode & 0o777 if os.path.exists(file) else 0o600
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(file), prefix=".settings-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(new, f, indent=2, ensure_ascii=False)
            f.write("\n")
        os.chmod(tmp, mode)
        os.replace(tmp, file)  # never half written: open chats are watching it
    except BaseException:
        os.unlink(tmp)
        raise
    return True

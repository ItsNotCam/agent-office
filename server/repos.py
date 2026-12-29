"""Says which repo, branch and worktree a folder belongs to.

Reads git's own files and never runs git: some repos can run commands of their own when git runs in them.
"""
import os
import re

FRESH = 3000  # ms before a folder's repo is looked up again
FAR = {"autofs", "cifs", "smb3", "nfs", "nfs4", "fuse.sshfs", "fuse.rclone", "9p"}
SWITCH = re.compile(r"> (\d+) [+-]\d{4}\tcheckout: moving from (\S+) to ")


def read(*path, most=4096):
    try:
        with open(os.path.join(*path), encoding="utf-8", errors="replace") as f:
            return f.read(most).strip()
    except (OSError, ValueError):
        return ""


def far():
    """Network drives. A drive that's offline can hold up whoever looks at it, and the whole office would wait, so nothing there is looked up."""
    rows = [line.split() for line in read("/proc/self/mounts", most=-1).splitlines()]
    return tuple(r[1].replace("\\040", " ") + "/" for r in rows if len(r) > 2 and r[2] in FAR)


def climb(folder):
    """(the nearest folder with a .git, the topmost folder on the way that doesn't exist). Either can be None."""
    gone = None
    while not os.path.exists(folder + "/.git"):
        if not os.path.isdir(folder):
            gone = folder
        up = os.path.dirname(folder)
        if up == folder:
            return None, gone
        folder = up
    return folder, gone


def branch(git, at=None):
    """The branch checked out now, or at a time (ms) in the past if git's own log goes back that far."""
    head = read(git, "HEAD")
    if at and os.stat(git + "/HEAD").st_mtime * 1000 > at:
        log = read(git, "logs/HEAD", most=-1)
        first = re.search(r"> (\d+) [+-]\d{4}", log)
        if not first or int(first[1]) * 1000 > at:
            return None
        then = next((m[2] for m in SWITCH.finditer(log) if int(m[1]) * 1000 > at), None)
        if then:
            return then[:7] if re.fullmatch("[0-9a-f]{40,64}", then) else then
    name = head.removeprefix("ref: refs/heads/")
    return head[:7] if name == head else name if name != ".invalid" else None  # .invalid: kept in a format this can't read


def source(top):
    """(its git folder, the repo's main folder if `top` is a linked worktree) for a repo's top folder, or None if it's no longer there."""
    git = os.path.join(top, ".git")
    if os.path.isfile(git):
        git = os.path.normpath(os.path.join(top, read(git).removeprefix("gitdir:").strip()))
    if not read(git, "HEAD"):
        return None
    shared = read(git, "commondir")
    main = shared and os.path.normpath(os.path.join(git, shared))
    return git, os.path.dirname(main) if os.path.basename(main).startswith(".") else main


def label(top, at=None):
    """{repo, branch, worktree, path} for a repo's top folder, or None if it's no longer there. A main folder has no worktree name."""
    found = source(top)
    if not found:
        return None
    git, main = found
    return {"repo": named(main or top), "branch": branch(git, at), "worktree": os.path.basename(top) if main else None, "path": top}


def named(main):
    return os.path.basename(main).removesuffix(".git")


def removed(path, name):
    """The label of a worktree that's gone, when its agent's own notes give the branch."""
    top = climb(path)[0]
    main = top and label(top)
    return main and {"repo": main["repo"], "branch": name, "worktree": os.path.basename(path), "path": path}


class Repos:
    """Remembers what it looked up, so asking about hundreds of folders every second stays cheap."""

    def __init__(self):
        self.tops = {}  # folder -> (when it was looked up, its repo's top folder)
        self.tick(0)

    def tick(self, now):
        self.now, self.labels, self.far = now, {}, None  # each poll reads a repo's label, and the list of drives, at most once

    def top(self, folder):
        """The top folder of the repo this is in, or None. A missing folder may have been a worktree, so it counts as a repo of its own."""
        at, was = self.tops.get(folder, (None, None))
        if at is None or self.now - at >= FRESH:
            self.far = far() if self.far is None else self.far
            top, gone = (None, None) if (folder + "/").startswith(self.far) else climb(folder)
            if gone and at is not None:
                top = was  # what it was before it went
            elif gone and (not top or "worktrees" in folder[len(top):].split("/")):
                top = gone
            self.tops[folder], was = (self.now, top), top
        return was

    def home(self, folder):
        """{key, repo} of the repo a folder is in: its main folder and its name. None outside a repo."""
        top = self.top(folder)
        if top and not os.path.exists(top):  # a removed worktree may have been inside its repo
            top = climb(top)[0]
        found = top and source(top)
        main = found and os.path.realpath(found[1] or top)
        return {"key": main, "repo": named(main)} if main else None

    def label(self, top):
        if top not in self.labels:
            self.labels[top] = label(top)
        return self.labels[top]

"""Whether a request from this computer came from an agent.

Someone at this computer may answer permissions and write to chats from the page without pairing. A command an agent runs could send the
same requests, and so approve its own calls or put words in the user's mouth. So the office looks up which program is at the other end, and
refuses one that runs inside a Claude Code session. That stops mistakes and shortcuts, not a program set on hiding where it came from.
"""
import glob
import os
import re


def inode(port, server, proc="/proc"):
    """The socket that connected from this port to ours."""
    for name in ("tcp", "tcp6"):
        try:
            with open(f"{proc}/net/{name}") as f:
                for line in f.readlines()[1:]:
                    p = line.split()
                    if int(p[1].rsplit(":", 1)[1], 16) == port and int(p[2].rsplit(":", 1)[1], 16) == server:
                        return p[9]
        except (OSError, ValueError, IndexError):
            continue
    return None


def owner(number, proc="/proc"):
    """The process that has this socket. None if it isn't ours to look at, as with a browser's shielded processes."""
    for fd in glob.iglob(f"{proc}/[0-9]*/fd/*"):
        try:
            if os.readlink(fd) == f"socket:[{number}]":
                return int(fd.split("/")[-3])
        except OSError:
            continue
    return None


def above(pid, proc="/proc"):
    """This process and those that started it."""
    while pid and pid > 1:
        yield pid
        try:
            with open(f"{proc}/{pid}/stat") as f:
                pid = int(f.read().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):
            return


def agent(port, server, home=os.path.expanduser("~"), proc="/proc"):
    """Whether whoever connected from this port runs inside a Claude Code session."""
    found = inode(port, server, proc)
    pid = found and owner(found, proc)
    if not pid:
        return False
    try:
        with open(f"{proc}/{pid}/environ", "rb") as f:
            if b"CLAUDECODE" in {v.split(b"=", 1)[0] for v in f.read().split(b"\0")}:
                return True
    except OSError:
        pass
    sessions = {int(m[1]) for m in (re.search(r"/(\d+)\.json$", p) for p in glob.glob(glob.escape(home) + "/.claude/sessions/*.json")) if m}
    return any(p in sessions for p in above(pid, proc))

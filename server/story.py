"""What an agent has been doing, as a few chapters instead of a list of tool calls.

A chapter opens when the agent says something, moves to its next step, starts on a new message, or turns from looking around to doing.
Everything here comes from the transcript as it is; nothing is guessed.
"""
import os
import re
from collections import Counter, deque

LONG = 12  # calls in one chapter
TURN = 5  # calls before a change of activity opens a new one
LOOKS = {"cat", "ls", "grep", "rg", "find", "head", "tail", "wc", "diff", "cmp", "stat", "file", "tree", "jq", "awk", "cut", "sort", "less", "du", "df",
         "ps", "pgrep", "ss", "which", "sha256sum", "md5sum", "journalctl", "nvidia-smi", "lscpu", "free", "echo", "printf", "pwd", "sed", "date"}
SKIP = re.compile(r"\s*(?:#[^\n]*\n|cd\s+(?:\"[^\"]*\"|'[^']*'|[^\s;&|]+)\s*(?:&&|;|\n)|(?:export\s+)?\w+=(?:\"[^\"]*\"|'[^']*'|\$\([^()]*\)|[^\s;&|]*)\s*(?:&&|;|\n|(?=\S))|set\s+-\S+\s*(?:&&|;|\n)|(?:timeout\s+\S+|nohup|time|sudo|env|exec)\s+)")
TEST = re.compile(r"\b(?:pytest|unittest|ctest|vitest|jest|(?:npm|pnpm|yarn|bun|cargo|go|make|dotnet)\s+(?:run\s+)?test)\b")
FILE = r"(\"[^\"\n]+\"|'[^'\n]+'|[^\s;&|<>()\"']+)"
WRITES = [re.compile(r"(?:^|[\n;&|(]|\bdo\s)[ \t]*cat[ \t]*(?:<<-?[ \t]*['\"]?\w+['\"]?[ \t]*)?>>?[ \t]*" + FILE), re.compile(r"\btee\s+(?:-a\s+)?" + FILE)]
SED = re.compile(r"\bsed\s+(?:-[A-Za-z]+\s+)*(?:-i\S*|-[A-Za-z]*i)\s+(?:-[eE]\s+)*(?:'[^']*'|\"[^\"]*\")\s+" + FILE)
HEAD = {"look": "Explored the code", "edit": "Made changes", "test": "Ran the tests", "run": "Ran some commands", "web": "Looked things up on the web",
        "page": "Used the browser", "help": "Worked with subagents", "wait": "Waited", "tool": "Used other tools"}


def clip(text, size):
    text = " ".join(str(text or "").split())
    return text if len(text) <= size else text[: size - 1].rstrip() + "…"


def base(path):
    return os.path.basename(str(path).strip("\"'").rstrip("/"))


def command(cmd):
    """(kind, plain words) for a command its agent didn't describe."""
    cmd = cmd[:20_000].strip()
    while (m := SKIP.match(cmd)) and m.end():
        cmd = cmd[m.end():]
    if TEST.search(cmd.split("<<")[0][:400]):
        return "test", "Running the tests"
    made = written(cmd, "/")
    if made and re.match(r"(?:cat|tee|sed)\b", cmd):
        return "edit", f"Writing {base(made[0])}"
    words = cmd.split(None, 12)
    if not words:
        return "run", "Running a command"
    first, rest = os.path.basename(words[0].strip("\"'")), words[1:]
    if first == "ssh":
        host = next((w for k, w in enumerate(rest) if not w.startswith("-") and not (k and rest[k - 1] in ("-o", "-i", "-p", "-l", "-F", "-J"))), "")
        host = host.split("@")[-1]
        return "run", f"Working on {host}" if re.fullmatch(r"[\w.-]+", host) else "Working on another computer"
    if first in ("sleep", "until", "wait"):
        return "wait", "Waiting"
    if first == "git":
        verb = next((w for k, w in enumerate(rest) if not w.startswith("-") and not (k and rest[k - 1] in ("-C", "-c"))), "")
        looks = verb in ("status", "log", "diff", "show", "branch", "grep", "ls-files", "blame", "rev-parse")
        return ("look", "Checking git") if looks or not verb.isalpha() else ("run", f"Running git {verb}")
    if re.fullmatch(r"python[\d.]*|node|bun|bash|sh|perl|ruby", first):
        what = {"py": "Python", "no": "JavaScript", "bu": "JavaScript", "pe": "Perl", "ru": "Ruby"}.get(first[:2], "shell")
        script = next((w for w in rest if not w.startswith("-") and re.search(r"\.\w{1,4}[\"']?$", w)), None) if "<<" not in cmd[:120] else None
        return "run", f"Running {base(script)}" if script else f"Running a {what} script"
    if first in ("curl", "wget"):
        return "web", "Fetching from the web" if not re.search(r"localhost|127\.0\.0\.1", cmd[:400]) else "Asking a local server"
    if first in ("for", "while", "if", "(", "{"):
        return "run", "Running a shell script"
    if first in LOOKS:
        line = re.split(r"[|;&\n]", cmd, maxsplit=1)[0].split()
        files = [w.strip("\"'") for w in line[1:] if re.fullmatch(r"[\"']?[\w./~+-]*\.\w{1,6}[\"']?", w) and re.search(r"[A-Za-z]", w)]
        return "look", f"Looking at {base(files[-1])}" if files else "Looking through files"
    if first in ("mkdir", "touch", "cp", "mv", "ln", "rm", "rsync", "scp", "tar", "unzip"):
        return "run", {"rm": "Deleting files", "mkdir": "Making a folder", "scp": "Copying files", "rsync": "Copying files", "cp": "Copying files",
                       "mv": "Moving files", "tar": "Handling an archive", "unzip": "Handling an archive"}.get(first, "Setting up files")
    return "run", f"Running {first}" if re.fullmatch(r"[\w.+-]{2,30}", first) else "Running a command"


def kind(name, args):
    """(kind, plain words or None) for any tool call. None: its usual description is plain already."""
    if name == "Bash":
        cmd = str(args.get("command") or "")
        k, plain = command(cmd)
        return k, None if args.get("description") else plain
    if name in ("Read", "Grep", "Glob", "LS"):
        return "look", None
    if name in ("Edit", "Write", "NotebookEdit", "MultiEdit"):
        return "edit", None
    if name in ("WebFetch", "WebSearch"):
        return "web", None
    if name in ("Agent", "Task", "SendMessage"):
        return "help", None
    if "Browser" in name or "chrome" in name:
        return "page", None
    return "tool", None


def written(cmd, cwd):
    """The files a command plainly writes. Scripts can write others, which can't be seen from here."""
    out, cmd = [], cmd[:20_000]
    cmd = re.sub(r"(<<-?\s*(['\"]?)(\w+)\2[^\n]*\n).*?(?:\n\s*\3(?=\n|$)|$)", r"\1", cmd, flags=re.S)  # what's inside a file isn't a command
    if len(re.findall(r"\b(?:cd|pushd|ssh)\s", cmd)) > bool(re.match(r"\s*cd\s+[^\s$]+", cmd)):
        cwd = None  # it moves about, so only full paths are sure
    if re.search(r"\bssh\s", cmd):
        return []  # they may be on another computer
    for hit in [m[1] for rule in WRITES for m in rule.finditer(cmd)] + [m[1] for m in SED.finditer(cmd)]:
        path = hit.strip("\"'")
        if path and "$" not in path and "*" not in path and not path.startswith(("/dev/", "&", "-")) and (cwd or path[0] in "/~"):
            out.append(os.path.normpath(os.path.join(cwd or "/", os.path.expanduser(path))))
    return list(dict.fromkeys(out))


def headline(text, size=110, one=True):
    """The agent's own words, cut to the first sentence, or to as many as fit."""
    text = re.sub(r"```.*?(```|$)", " ", text[:4000], flags=re.S)
    lines = [re.sub(r"^\s*(?:[-*]|\d+\.|#+|>)\s+", "", x).strip() for x in text.split("\n")]
    text = next((x for x in lines if re.search(r"\w", x) and not x.startswith("|")), "")
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"\*\*|__|`", "", text).strip()
    if one:
        parts = re.split(r"(?<=[.!?])\s+(?=[A-Z\"'(])", text)
        text = parts.pop(0)
        while parts and len(text) < 28:  # "All good." alone says too little
            text += " " + parts.pop(0)
    if len(text) > size:
        ends = [m.end() for m in re.finditer(r"[.!?][\"')]*(?= )", text[:size]) if m.end() > 25]
        text = text[: ends[-1]] if ends else clip(text, size)
    return re.sub(r":$", ".", text)


class Story:
    def __init__(self):
        self.chapters = deque(maxlen=60)
        self.files = {}  # path -> {"n": times written, "new", "at"}, the latest last
        self.count = 0
        self.fresh = False

    def open(self, at, **more):
        self.count += 1
        self.fresh = False
        self.chapters.append({"id": self.count, "at": at, "say": "", "full": "", "step": "", "acts": [], **more})
        return self.chapters[-1]

    def said(self, text, at):
        last = self.chapters[-1] if self.chapters else None
        full, text = headline(text, 600, False), headline(text)
        if not text:
            return
        if last and not last["acts"] and not self.fresh:
            last["say"], last["full"], last["at"] = text, full, at
        else:
            self.open(at, say=text, full=full)

    def turn(self):
        """A new message came in, so what follows is a new chapter."""
        self.fresh = True

    def act(self, act, step):
        last = self.chapters[-1] if self.chapters else None
        new = not last or self.fresh or len(last["acts"]) >= LONG or bool(last["acts"] and step and step != last["step"])
        if not new and len(last["acts"]) >= TURN and act["k"] in ("edit", "test", "web", "page", "help") and act["k"] != self.main(last["acts"]):
            new = act["k"] not in [a["k"] for a in last["acts"]]
        if new:
            last = self.open(act["at"])
        last["step"] = last["step"] or step
        last["acts"].append(act)

    def wrote(self, paths, at, new=False):
        for path in paths:
            was = self.files.pop(path, None) or {"n": 0, "new": new}
            self.files[path] = {"n": was["n"] + 1, "new": was["new"], "at": at}

    @staticmethod
    def main(acts):
        """What a chapter was mostly for. Changing something counts for more than the looking around it takes."""
        kinds = Counter(a["k"] for a in acts)
        for k in ("edit", "test"):
            if kinds[k] and kinds[k] * 5 >= len(acts):
                return k
        return kinds.most_common(1)[0][0] if kinds else "tool"

    @staticmethod
    def names(all, most=3):
        return ", ".join(all[:most]) + (f" and {len(all) - most} more" if len(all) > most else "")

    def named(self, acts):
        """A headline for a chapter its agent said nothing about: what it looked at, or its own words for the last thing it did."""
        k = self.main(acts)
        if k == "look":
            seen = [m[1] for a in acts if (m := re.fullmatch(r"(?:Reading|Looking at) (\S+\.\w+)", a["p"]))]
            if seen:
                return "Looked at " + self.names(list(dict.fromkeys(seen)))
        own = next((a["t"] for a in reversed(acts) if a["k"] == k and (a["own"] or a["t"].startswith("Searching the web: "))), "")
        return own or HEAD[k]

    def tell(self, most=30):
        out, told = [], None
        for c in list(self.chapters)[-most:]:
            step = c["step"] if c["step"] != told else ""  # a step names its first chapter only
            told = c["step"] or told
            acts, bits = c["acts"], []
            kinds = Counter(a["k"] for a in acts)
            changed = list(dict.fromkeys(base(p) for a in acts for p in a["files"] if a["ok"]))
            head = c["say"] or step
            made = "Changed " + self.names(changed) if changed else ""
            if made and head:
                bits.append(made)
            head = head or made or self.named(acts)
            for k, one, many in (("look", "looked at 1 thing", "looked at {} things"), ("test", "ran the tests", "ran tests {} times"),
                                 ("run", "1 command", "{} commands"), ("web", "1 web lookup", "{} web lookups"), ("page", "used the browser", "used the browser"),
                                 ("help", "worked with a subagent", "worked with subagents"), ("tool", "1 other tool", "{} other tools")):
                if kinds[k]:
                    bits.append(one if kinds[k] == 1 else many.format(kinds[k]))
            text = ", ".join(bits)
            out.append({"id": c["id"], "at": c["at"], "said": bool(c["say"]),
                        "head": head, "more": c["full"] if c["full"] != c["say"] else "", "big": bool(c["say"] or step or changed),
                        "k": self.main(acts) if acts else "say", "n": kinds, "files": changed, "sum": text[:1].upper() + text[1:],
                        "bad": sum(a["ok"] is False for a in acts),
                        "acts": [{"at": a["at"], "t": a["p"], "raw": clip(a["t"], 160) if a["p"] != a["t"] else "", "ok": a["ok"]} for a in acts]})
        return out

    def changed(self, home, most=60):
        out = []
        for path, f in list(self.files.items())[::-1][:most]:
            folder = os.path.dirname(path)
            out.append({"name": os.path.basename(path), "dir": "~" + folder[len(home):] if folder.startswith(home + "/") else folder,
                        "n": f["n"], "new": f["new"], "at": f["at"], "tmp": path.startswith("/tmp/")})
        return sorted(out, key=lambda f: f["tmp"])  # scratch files after the real ones

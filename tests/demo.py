"""An office full of made-up chats, for trying out the page: python3 -B tests/demo.py [port] [how many repos, 0 to 40] [biome]

It reads nothing about this computer's chats or its load, and nothing sent from the page leaves it. The page reloads when a file in
web/ changes. A small box in the corner switches between light and dark. With a biome, the page starts in that until another is picked.
"""
import json
import os
import random
import sqlite3
import sys
import tempfile
import threading
import time
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "server"))
sys.dont_write_bytecode = True
import office  # noqa: E402
import usage  # noqa: E402

PORT = int(sys.argv[1]) if __name__ == "__main__" and len(sys.argv) > 1 else 8871
BIOME = sys.argv[3] if __name__ == "__main__" and len(sys.argv) > 3 else ""
MIN, GB = 60_000, 2 ** 30
START = int(time.time() * 1000)
WHERE = {"shop": ("web-shop", "sign-in-redesign", "sign-in"), "sales": ("sales-reports", "main", ""), "docs": ("docs-site", "move-to-new-site", ""),
         "photos": ("photo-library", "main", ""), "search": ("web-shop", "faster-search", "faster-search")}


def where(k):
    repo, branch, tree = WHERE[k]
    return {"repo": repo, "branch": branch, "worktree": tree, "path": f"~/projects/{repo}" + (f"/.worktrees/{tree}" if tree else "")}


def agent(aid, title, state, act, steps, done, ago, repo, about="", report=False, model="Opus 5.6", effort="high"):
    rows = [{"t": t, "s": "done" if k < done else "now" if k == done and state in ("working", "thinking", "needs") else "wait"} for k, t in enumerate(steps)]
    return {"id": aid, "title": title, "state": state, "act": act, "steps": rows, "done": done, "since": START - ago * MIN, "last": START - 4000, "at": START - 4000, "calls": 12,
            "report": report, "model": model, "model_name": model, "effort": effort, "about": about, "kind": "general-purpose", "where": where(repo), "lead": False}


def chat(cid, title, state, agents, parent=None):
    agents[0].update(lead=True, kind="chat", title=title)
    for a in agents:
        a["label"] = "" if a["lead"] else office.transcripts.label(a["title"])
    if cid == "c-flaky":
        state = "needs"
        agents[0].update(state="needs", act="Should I commit the fix to main?")
        agents[0]["offer"] = {"after": "r1", "ask": "Should I commit the fix to main?", "replies": ["Commit changes", "Show me the diff first"]}
    at = agents[0]["where"]
    home = {"key": f"/home/you/projects/{at['repo']}", "repo": at["repo"]} if at else office.transcripts.ELSEWHERE
    return {"id": cid, "title": title, "home": home, "from": parent and {"id": parent[0], "title": parent[1]}, "reach": state != "closed", "app": "local_demo-" + cid, "state": state,
            "since": agents[0]["since"], "last": max(a["last"] for a in agents), "agents": agents}


SIGN = ["Look at how sign-in works today", "Draw the new form", "Add sign-in with a passkey", "Write the error messages", "Test on a phone", "Update the help page"]
SALES = ["Collect the numbers from each region", "Check them against last quarter", "Draw the charts", "Write the summary"]
CHATS = [
    chat("c-sign", "Sign-in page redesign", "working", [
        agent("a-sign", "", "working", "Editing SignInForm.tsx", SIGN, 3, 42, "shop"),
        agent("a-pass", "Add passkey support to the server", "working", "Running the server's tests", ["Read the sign-in code", "Store passkeys", "Check a passkey at sign-in", "Write tests"], 2, 18, "shop",
              "Add passkeys as a second way to sign in. Keep passwords working, and store one row for each device.", model="Sonnet 5.6", effort="medium"),
        agent("a-words", "Check every error message for plain wording", "needs", "Needs your OK: send a test email to the sample account", ["List the messages", "Rewrite the unclear ones"], 1, 9, "shop",
              "Go through each message a person can see while signing in and make it say what to do next.", model="Haiku 5.5", effort=""),
        agent("a-look", "Find where the old form is still used", "done", "Finished", ["Search the pages", "List what's left"], 2, 30, "shop", report=True, model="Haiku 5.5", effort="")]),
    chat("c-sales", "Quarterly sales report", "working", [
        agent("a-sales", "", "waiting", "Waiting for 3 subagents", SALES, 2, 65, "sales"),
        agent("a-north", "Collect the northern region's numbers", "working", "Reading north-q4.csv", ["Open the export", "Clean the dates", "Add up each month"], 1, 12, "sales"),
        agent("a-south", "Collect the southern region's numbers", "thinking", "Thinking", ["Open the export", "Clean the dates", "Add up each month"], 2, 12, "sales"),
        agent("a-check", "Compare with last quarter", "quiet", "No recent activity", [], 0, 11, "sales", effort="")]),
    chat("c-chart", "Chart colours that print well", "working", [
        agent("a-chart", "", "working", "Drawing the monthly chart", ["Pick six colours", "Test them in grey", "Redraw the charts"], 1, 25, "sales")], ("c-sales", "Quarterly sales report")),
    chat("c-table", "Tables for the appendix", "idle", [
        agent("a-table", "", "idle", "Finished its turn", ["Lay out the tables", "Number them"], 2, 38, "sales")], ("c-chart", "Chart colours that print well")),
    chat("c-search", "Make search faster", "working", [
        agent("a-search", "", "working", "Measuring 1,000 searches", ["Measure it now", "Add an index", "Measure again"], 1, 15, "search")]),
    chat("c-docs", "Move the docs to the new site", "failed", [
        agent("a-docs", "", "failed", "Hit an API error: overloaded, try again in a minute", ["Copy the pages", "Fix the links", "Redirect the old addresses"], 1, 95, "docs"),
        agent("a-links", "Fix links that moved", "working", "Checking 214 links", ["Find broken links", "Fix them"], 1, 20, "docs"),
        agent("a-pics", "Shrink the pictures", "failed", "Its chat closed before it finished", ["List the pictures", "Shrink them"], 1, 50, "docs")]),
    chat("c-flaky", "Fix the upload test that sometimes fails", "idle", [
        agent("a-flaky", "", "idle", "Finished its turn", ["Run it 50 times", "Find the cause", "Fix it"], 3, 130, "shop")]),
    chat("c-photos", "Tidy the photo library", "dormant", [
        agent("a-photos", "", "dormant", "Not used for a while", ["Find copies", "Sort by year"], 1, 400, "photos")]),
    chat("c-old", "Pick a name for the newsletter", "closed", [agent("a-old", "", "closed", "This chat is closed", [], 0, 700, "docs")]),
]
LIVELY = CHATS[0]["agents"][1]  # gets on with its list, so there is something to see moving
MORE = {"phone-app": 5, None: 1, "payments": 2, "design-system": 10, "handbook": 1, "data-pipeline": 3, "build-tools": 1, "newsletter": 2}  # further repos, and how many chats each has. None: outside any repo
TODO = [("Fix a slow page", "working", "Editing list.ts"), ("Write the release notes", "idle", "Finished its turn"), ("Update the packages", "working", "Running the tests"),
        ("Try a new layout", "needs", "Which of these two do you want?"), ("Clean up old files", "dormant", "Not used for a while")]


def resize(repos):
    """Keeps the chats of the first so many repos, and makes up more when there aren't enough."""
    for k in range(repos - len(MORE)):  # a large world, with cities of all sizes
        MORE[f"service-{k + 1}"] = 1 + k * 5 % 7
    for r, (repo, many) in enumerate(MORE.items()):
        if repo:
            WHERE[repo] = (repo, "main", "")
        for n in range(many):
            title, state, act = TODO[(r + n) % len(TODO)]
            made = agent(f"a-{r}-{n}", "", state, act, ["Look around", "Do it", "Check it"], n % 3, 7 + 11 * n + r, repo or "docs")
            made["where"] = made["where"] if repo else None
            CHATS.append(chat(f"c-{r}-{n}", title, state, [made]))
    first = list(dict.fromkeys(c["home"]["key"] for c in CHATS))[:repos]
    CHATS[:] = [c for c in CHATS if c["home"]["key"] in first]


CROWD = ["Cart query cache", "Checkout form layout", "Refund rules", "Tax tables for the new regions", "Receipt emails", "Stock counter", "Discount codes", "Address lookup", "Slow order page"]


def crowd():
    """A chat with nine subagents, and one it started with three, to see how a full room holds up."""
    acts = [("working", "Editing cart.ts"), ("thinking", "Thinking"), ("working", "Running the tests"), ("done", "Finished"), ("needs", "Needs your OK: reset the test shop")]
    many = [agent(f"a-crowd-{k}", t, *acts[k % 5], ["Look", "Change it", "Test it"], k % 4, 20 + k, "shop", model="Sonnet 5.6", effort="medium") for k, t in enumerate(CROWD)]
    CHATS.append(chat("c-crowd", "Checkout that never loses a cart", "working", [agent("a-crowd", "", "waiting", "Waiting for 7 subagents", SIGN, 2, 50, "shop"), *many]))
    CHATS.append(chat("c-kid", "Pay with a gift card", "working", [
        agent("a-kid", "", "working", "Reading payments.ts", SIGN, 1, 12, "shop"),
        *(agent(f"a-kid-{k}", t, "working", "Reading", ["Look", "Change it", "Test it"], 1, 9, "shop") for k, t in enumerate(["Check gift card balance", "Split a payment", "Error wording"]))], ("c-crowd", "Checkout that never loses a cart")))



CAPITAL = ["Plan the new release", "Speed up the start page", "Rework the settings", "Sort out the billing", "Move to the new database", "Clean up the build", "Write the user guide", "Check the backups", "Redraw the icons",
           "Fix the time zones", "Test on old phones", "Answer the open questions", "Trim the pictures", "Translate the menus", "Look into the slow night job", "Tidy the test data", "Renew the certificates", "Count the visitors", "Sketch the next version", "Retire the old API"]


def capital():
    """A large city: twenty chats, of which three have two subchats each, and five others five subagents."""
    WHERE["big-city"] = ("big-city", "main", "")
    acts = [("working", "Editing list.ts"), ("idle", "Finished its turn"), ("working", "Running the tests"), ("needs", "Which of these two do you want?"), ("thinking", "Thinking"), ("dormant", "Not used for a while"), ("working", "Reading the notes")]
    one = lambda aid, title, k, ago: agent(aid, title, *acts[k % 7], ["Look around", "Do it", "Check it"], k % 3, ago, "big-city")
    for n, title in enumerate(CAPITAL):
        team = [one(f"a-big-{n}-{k}", f"{word} for “{title}”", 2 * k, 8 + k) for k, word in enumerate(("Read up", "Try it out", "Write tests", "Compare", "Check"))] if 3 <= n < 8 else []
        state = "working" if team else acts[n % 7][0]
        CHATS.append(chat(f"c-big-{n}", title, state, [one(f"a-big-{n}", "", 0 if team else n, 15 + 4 * n), *team]))
        for k, part in enumerate(("the first half", "the rest")) if n < 3 else ():
            CHATS.append(chat(f"c-big-{n}-{k}", f"{title}: {part}", acts[n + k][0], [one(f"a-big-{n}-{k}-sub", "", n + k, 12 + n)], (f"c-big-{n}", title)))

if __name__ == "__main__" and len(sys.argv) > 2:
    resize(int(sys.argv[2]))
if __name__ == "__main__":
    crowd()
    capital()

REPORT = """Progress is good: **3 of 6 steps** are done and nothing is stuck.

#### Done
- The new form is drawn and works with a keyboard and a screen reader.
- Passwords still work the way they did before.

#### Still to do
1. Finish passkeys. The server side has two tests left.
2. Try it on a phone.

| Page | Before | Now |
|---|---|---|
| Sign in | 1.9 s | 0.8 s |
| Reset password | 2.4 s | 1.1 s |

One question for you: should the *Remember me* box start ticked? It is in `SignInForm.tsx`."""


def chapter(n, ago, k, head, acts=(), files=(), more="", bad=0, said=True):
    return {"id": n, "at": START - ago * MIN, "said": said, "head": head, "more": more, "big": bool(files or more or bad), "k": k, "n": Counter(a[0] for a in acts), "files": list(files), "sum": "", "bad": bad,
            "acts": [{"at": 0, "t": t, "raw": raw, "ok": ok} for _, t, raw, ok in acts]}


STORY = [
    chapter(1, 40, "look", "Reading the sign-in code before changing anything", [("look", "Read auth.py", "", True)], said=False),
    chapter(2, 33, "edit", "The form now has one field at a time, with the password on its own step", [("edit", "Changed SignInForm.tsx", "", True), ("edit", "Changed sign-in.css", "", True), ("look", "Read theme.css", "", True)],
            ["SignInForm.tsx", "sign-in.css"], "It keeps the same address, so links people have saved still open the right page."),
    chapter(3, 21, "test", "Two of the tests failed because they looked for the old button", [("test", "Ran the tests", "npm test -- sign-in", False), ("edit", "Changed sign-in.test.ts", "", True), ("test", "Ran the tests", "npm test -- sign-in", True)],
            ["sign-in.test.ts"], bad=1),
    chapter(4, 12, "help", "Asked a subagent to add passkeys on the server", [("help", "Started a subagent", "", True)]),
    chapter(5, 5, "web", "Looked up how browsers ask for a passkey", [("web", "Searched the web", "", True)], said=False),
    chapter(6, 1, "edit", "Writing the error messages next to the field they are about", [("edit", "Changed errors.ts", "", True)], ["errors.ts"])]
FILES = [{"name": n, "dir": d, "n": 2, "new": new, "at": START, "tmp": False} for n, d, new in
         (("errors.ts", "~/projects/web-shop/src/sign-in", True), ("sign-in.test.ts", "~/projects/web-shop/tests", False), ("SignInForm.tsx", "~/projects/web-shop/src/sign-in", False), ("sign-in.css", "~/projects/web-shop/src/sign-in", False))]


def rack(sid):
    ran = lambda name, ports, cpu, mem, ago: {"pid": 100 + ago, "name": name, "cpu": cpu, "mem": mem * 2 ** 20, "since": START - ago * MIN, "ports": ports, "away": False}
    if sid == "c-sign":
        tasks = [{"id": "t1", "kind": "command", "title": "Preview of the shop", "by": "a-sign", "state": "running", "since": START - 40 * MIN, "end": None, "code": None, "procs": [ran("vite", [5173], 3, 210, 40)]},
                 {"id": "t2", "kind": "command", "title": "Watch the tests", "by": "a-pass", "state": "failed", "since": START - 20 * MIN, "end": START - 6 * MIN, "code": 1, "procs": []}]
        return {"id": sid, "open": True, "tasks": tasks, "now": [{"id": "n1", "title": "Run the server's tests", "by": "a-pass", "since": START - MIN, "procs": [ran("pytest", [], 88, 340, 1)]}], "other": [], "helpers": {"n": 3, "mem": 180 * 2 ** 20}}
    if sid == "c-search":
        return {"id": sid, "open": True, "tasks": [{"id": "t3", "kind": "command", "title": "Search server", "by": "a-search", "state": "running", "since": START - 14 * MIN, "end": None, "code": None,
                                                    "procs": [ran("python3", [9200], 41, 620, 14)]}], "now": [], "other": [], "helpers": {"n": 1, "mem": 60 * 2 ** 20}}
    return {"id": sid, "open": True, "tasks": [], "now": [], "other": [], "helpers": {"n": 0, "mem": 0}}

SUMMARY = """### Goal & Context
Make signing in simpler, with one field at a time and passkeys.
### What Was Completed
- The form shows **one field at a time**
- The tests look for the new button and pass
### Where We Stopped
Error messages next to each field are half done.
### Recommended Next Steps
- Finish the messages in `errors.ts`
- Try a passkey on a phone"""


TALK = """I've changed the form so it asks for **one thing at a time**. The address stays the same, so saved links still work.

```ts
export async function signIn(email: string, key?: Passkey) {
  if (!email.includes('@')) throw new FormError('Enter your email address'); // said next to the field
  return key ? check(key) : askPassword(email);
}
```

| Step | Before | Now |
|---|---|---|
| Open the page | 1.9 s | 0.8 s |
| Send the form | 0.7 s | 0.4 s |

1. The `password` step comes second
2. A passkey skips it

> Nothing is stored until the last step."""


def painting():
    """A small made-up picture, as a PNG in base64."""
    import base64
    import struct
    import zlib
    rows = b"".join(b"\0" + b"".join(bytes((60 + x * 150 // 320, 90 + y, 190 - x // 4)) if (x // 20 + y // 20) % 2 else b"\xf4\xea\xd2" for x in range(320)) for y in range(160))
    part = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return base64.b64encode(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", 320, 160, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(rows)) + part(b"IEND", b"")).decode()


def talked(a):
    """The transcript of a made-up agent."""
    at = [START - 9 * MIN]

    def row(kind, content, step=7000, **more):
        at[0] += step
        return {"type": kind, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(at[0] / 1000)), "message": {"role": kind, "content": content}, **more}
    n = iter(range(99))

    def call(name, args, said="", made=None, content=None, **more):
        i = f"{a['id']}-{next(n)}"
        return [row("assistant", [{"type": "tool_use", "id": i, "name": name, "input": args}]), row("user", [{"type": "tool_result", "tool_use_id": i, "content": content or said, **more}], toolUseResult=made)]
    text = lambda t: row("assistant", [{"type": "text", "text": t}])
    edit = {"structuredPatch": [{"oldStart": 12, "newStart": 12, "lines": [" export function Form() {", "-  return <Everything/>;", "+  const [step, next] = useStep('email');", "+  return <Step name={step} done={next}/>;", " }"]}]}
    out = [row("user", a["about"] or "Make signing in simpler: one field at a time, and let people use a passkey."), text("I'll look at how it works today, then change the form."),
           *call("Read", {"file_path": "/home/you/projects/web-shop/src/sign-in/SignInForm.tsx"}, "x", {"type": "text", "file": {"content": "export function Form() {\n  return <Everything/>;\n}\n", "startLine": 1}}),
           *call("Edit", {"file_path": "/home/you/projects/web-shop/src/sign-in/SignInForm.tsx"}, "ok", edit),
           *call("Bash", {"command": "npm test -- sign-in", "description": "Run the sign-in tests"}, "x", {"stdout": "\x1b[31m✗\x1b[0m shows the old button\n\x1b[32m✓\x1b[0m 41 others passed", "stderr": ""}, is_error=True),
           text(TALK), *call("Read", {"file_path": "/home/you/shot.png"}, content=[{"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": painting()}}]),
           row("user", "Looks good. Can the error sit next to its field?", 60_000)]
    if a["lead"]:
        out += [r for b in next(c for c in CHATS if c["agents"][0] is a)["agents"][1:4] for r in call("Agent", {"description": b["title"], "prompt": b["about"]}, "ok", {"agentId": b["id"]})]
    if a["state"] in ("working", "waiting"):
        return [*out, text("Yes. I'm moving each message to its field now."), row("assistant", [{"type": "tool_use", "id": "open", "name": "Bash", "input": {"command": "npm run dev", "description": a["act"]}}])]
    return [*out, text("Done: each message now sits next to the field it's about.")]


class Demo:
    """Stands in for the parts of the office that read chats, keep reports and reach agents."""

    def __init__(self):
        db = sqlite3.connect(":memory:", check_same_thread=False)
        db.execute("create table mascots (id text primary key, name text, art text, temp int, hue int)")
        random.seed(7)
        with open(os.path.join(office.APP, "cast/cast.json"), encoding="utf-8") as f:
            office.Names(db, json.load(f)).dress(CHATS)
        self.reports = self.controls = self
        self.asked, self.notes, self.stops, self.wake, self.n = {}, {}, {}, threading.Event(), 0
        self.folder = tempfile.TemporaryDirectory()
        office.PASTED.folder = os.path.join(self.folder.name, "pasted")
        self.held = {}  # agent id -> what it asks
        self.asked["c-sign"] = [{"n": 1, "kind": "report", "at": START - 8 * MIN, "state": "complete", "why": None, "body": REPORT, "got": START - 7 * MIN, "late": False}]

    def folders(self, aid):
        return []  # its files are made up

    def state(self):
        now = int(time.time() * 1000)
        for c in CHATS:
            for a in c["agents"]:
                if a["state"] == "needs" and a["id"] not in self.held and not a["lead"]:
                    self.held[a["id"]] = {"key": "ask-" + a["id"], "agent": a["id"], "at": now, "what": "permission", "tool": "Bash", "title": "Bash", "why": a["act"].split(": ")[-1].capitalize(),
                                          "text": "npm run mail -- --to sample@example.com \\\n  --template sign-in-help", "questions": []}
                elif a["state"] == "needs" and a["id"] not in self.held and not a.get("offer"):
                    self.held[a["id"]] = {"key": "ask-" + a["id"], "agent": a["id"], "at": now, "what": "question", "tool": "AskUserQuestion", "title": "", "why": "", "text": "", "questions": [
                        {"question": a["act"], "header": "Layout", "multi": False, "options": [{"label": "Two columns", "desc": "Fits more on a wide screen"}, {"label": "One column", "desc": "Reads the same everywhere"}]}]}
                a["asks"] = int(bool(self.held.get(a["id"])))
                sent, stop = self.notes.get(a["id"], 0), self.stops.get(a["id"], 0)
                a.update(can=c["state"] != "closed" and a["state"] not in ("done", "stopped") and (a["lead"] or a["state"] != "failed"), note="waiting" if now - sent < 4000 else "delivered" if now - sent < 20000 else None,
                         stop="asked" if now - stop < 15000 else None)
            r = self.asked.get(c["id"], [None])[-1]
            if r and r["state"] == "sending" and now - r["at"] > 2500:
                r["state"] = "asked"
            if r and r["state"] == "asked" and now - r["at"] > 7000:
                r.update(state="complete", body=SUMMARY if r["kind"] == "summary" else REPORT, got=now)
            c["asks"] = r and {"n": r["n"], "kind": r["kind"], "at": r["at"], "state": r["state"], "got": r["got"], "open": r["state"] in ("sending", "asked")}
        for a in (a for c in CHATS for a in c["agents"]):
            a["way"] = None if not a["can"] else "step" if not a["lead"] or a["state"] in ("working", "thinking", "needs") and not a.get("offer") else "wake"
        a = LIVELY
        a["done"] = 1 + int((now - START) / 15000) % 4
        for k, s in enumerate(a["steps"]):
            s["s"] = "done" if k < a["done"] else "now" if k == a["done"] else "wait"
        body = json.dumps({"ver": office.version(), "chats": CHATS})
        self.n += body != getattr(self, "body", None)
        self.body, self.chats = body, CHATS
        return self.n, body

    def wait(self, seen, timeout):
        for _ in range(int(timeout)):
            n, body = self.state()
            if n != seen:
                break
            time.sleep(1)
        return n, body

    def detail(self, aid):
        return {"id": aid, "story": STORY, "files": FILES, "changed": 4, "report": REPORT if aid == "a-look" else None}

    def file(self, aid):
        path = os.path.join(self.folder.name, aid)
        a = next((a for c in CHATS for a in c["agents"] if a["id"] == aid), None)
        if a and not os.path.exists(path):
            self.write(aid, talked(a))
        return a and (path, a["lead"])

    def write(self, aid, rows):
        with open(os.path.join(self.folder.name, aid), "a", encoding="utf-8") as f:
            f.writelines(json.dumps(r, separators=(",", ":")) + "\n" for r in rows)

    def chat(self, aid, before=None, after=None, file=None):
        found = self.file(aid)
        if not found:
            return None
        ask = [k for c in CHATS for a in c["agents"] for k in [self.held.get(a["id"])] if k and aid in (a["id"], c["agents"][0]["id"])]
        return {**office.talk.piece(*found, before, after, file), "lead": found[1], "notes": [], "asks": ask}

    def picture(self, aid, at, n):
        return office.talk.picture(self.file(aid)[0], at, n)

    def answered(self, key, d):
        aid = str(key).removeprefix("ask-")
        if not self.held.get(aid):
            return "That was already answered."
        self.held[aid] = None
        a = next(a for c in CHATS for a in c["agents"] if a["id"] == aid)
        a.update(state="working", act="Carrying on", last=int(time.time() * 1000))

    def dismiss(self, aid):
        next(a for c in CHATS for a in c["agents"] if a["id"] == aid)["state"] = "stopped"

    def leave(self, sid):
        CHATS[:] = [c for c in CHATS if c["id"] != sid]

    def leave_repo(self, key):
        CHATS[:] = [c for c in CHATS if c["home"]["key"] != key]

    def rack(self, sid):
        return rack(sid)

    def racks_all(self):
        return {"chats": [rack("c-sign"), rack("c-search")]}

    def ask(self, sid, kind="report"):
        had = self.asked.setdefault(sid, [])
        had.append({"n": len(had) + 1, "kind": kind, "at": int(time.time() * 1000), "state": "sending", "why": None, "body": None, "got": None, "late": False})

    def list(self, sid, now):
        return self.asked.get(sid, [])

    def paired(self, _):
        return True

    def note(self, aid, text):
        self.notes[aid] = now = int(time.time() * 1000)
        self.file(aid)
        a, stamp = next(a for c in CHATS for a in c["agents"] if a["id"] == aid), time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
        a["last"] = now
        self.write(aid, [{"type": "user", "timestamp": stamp, "message": {"content": office.pasted.split(text)[0] or "(A picture)"}}, {"type": "assistant", "timestamp": stamp, "message": {"content": [{"type": "text", "text": "Got it. (A made-up answer.)"}]}}])
        return now

    def stop(self, aid, lead):
        self.stops[aid] = int(time.time() * 1000)

    def pair(self, code, browser):
        return "demo", None


def load():
    t = time.time()
    wave = lambda a, b, s: round((a + b) / 2 + (b - a) / 2 * __import__("math").sin(t / s))
    drive = lambda name, pct, total: {"name": name, "pct": pct, "used": total * pct * GB // 100, "free": total * (100 - pct) * GB // 100, "total": total * GB}
    return {"cpu": {"state": "ok", "pct": wave(22, 64, 9), "threads": 16, "top": wave(60, 97, 7)}, "gpu": {"state": "ok", "name": "Example graphics card", "pct": wave(5, 96, 21), "used": 5 * GB, "total": 16 * GB, "temp": 61},
            "ram": {"state": "ok", "pct": 58, "used": 18 * GB, "total": 32 * GB, "swap": 0, "swap_total": 8 * GB}, "igpu": {"state": "none"},
            "temps": {"state": "ok", "all": [{"name": "CPU", "temp": 67}, {"name": "SSD", "temp": 44}]}, "fans": {"state": "ok", "all": [{"name": "Fan 1", "rpm": 2300}]},
            "battery": {"state": "ok", "pct": 81, "status": "Charging", "watts": 42.0}, "up": {"state": "ok", "seconds": 187000},
            "moved": {"state": "ok", "down": 2.4 * 2 ** 20, "up": 310 * 1024, "read": 12 * 2 ** 20, "write": 3 * 2 ** 20},
            "disks": {"state": "ok", "all": [drive("Main drive", 71, 1000), drive("Archive", 48, 4000)]}, "shares": {"state": "ok", "all": []}}


SWITCH = """
// Added by tests/demo.py only: light or dark.
const root = document.documentElement, box = document.createElement('div');
box.className = 'demo';
for (const [key, all] of [['theme', {auto: 'Auto', light: 'Light', dark: 'Dark'}]]) {
  const pick = document.createElement('select');
  pick.setAttribute('aria-label', key);
  for (const [v, t] of Object.entries(all)) pick.add(new Option(t, v));
  const asked = new URLSearchParams(location.search).get(key);
  if (asked) localStorage.setItem('demo-' + key, asked);
  pick.value = localStorage.getItem('demo-' + key) ?? Object.keys(all)[0];
  const set = () => { root.dataset[key] = pick.value; localStorage.setItem('demo-' + key, pick.value); dispatchEvent(new Event('resize')); };
  pick.onchange = set;
  set();
  box.append(pick);
}
document.body.append(box);
"""


class Page(office.Handler):
    live, port = Demo(), PORT

    def paired(self):
        return True

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/demo.js":
            return self.reply(200, SWITCH, "text/javascript; charset=utf-8")
        if self.path == "/demo-biome.js":
            return self.reply(200, f"if (!localStorage.getItem('biome')) localStorage.setItem('biome', {json.dumps(BIOME)});" if BIOME else "", "text/javascript; charset=utf-8")
        if path == "/demo.css":
            return self.reply(200, ":root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}"
                              ".demo{position:fixed;left:420px;bottom:14px;z-index:4;display:flex;gap:8px}@media(max-width:820px){.demo{left:4px;bottom:4px}}", "text/css; charset=utf-8")
        if path == "/" and self.ours() is True:
            with open(office.WEB + "/index.html", encoding="utf-8") as f:
                return self.reply(200, f.read().replace("</head>", '<link rel="stylesheet" href="/demo.css"><script src="/demo-biome.js"></script></head>').replace("</body>", '<script type="module" src="/demo.js"></script></body>'), "text/html; charset=utf-8")
        super().do_GET()


if __name__ == "__main__":
    office.launch = lambda url: True
    usage.read = load
    print(f"A made-up office on http://127.0.0.1:{PORT}", flush=True)
    office.Server(("127.0.0.1", PORT), Page).serve_forever()

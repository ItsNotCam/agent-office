"""How fast the maps and cities of biomes are, on the real graphics card, with the page's own code. Several copies of the page are timed by turns, so that whatever else the computer does hits them alike.

  python3 -B tests/speed.py web --biome meadow desert                     this copy
  python3 -B tests/speed.py /elsewhere/web web --biome all --rounds 5     another one, such as main, and this one by turns

Times are in ms, and each is the middle one of all rounds: `seen` until the cities show and `first` until the finished map does, both since the page was asked for; a frame by `day`, as night falls
(`nightfall`) and at `night`, each as middle/95%/longest; `city` until the first city shows and a frame there; and how much memory the sheet of sprites takes, in MB, with the map and after that city."""
import argparse
import functools
import http.server
import json
import os
import re
import statistics
import subprocess
import sys
import tempfile
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
CARD = ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-angle=gl"]  # without these a browser that has no window draws all by itself
SHOW = ("seen", "first", "day", "nightfall", "night", "city", "cityDay", "sheet", "sheetAfter")


def once(web, biome, repos, frames, card):
    """The numbers of one new browser."""
    done, got = threading.Event(), {}

    class Page(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wasm": "application/wasm"}

        def log_message(self, *a):
            pass

        def answer(self, kind, body):
            self.send_response(200), self.send_header("Content-Type", kind), self.end_headers(), self.wfile.write(body)

        def do_GET(self):
            if self.path == "/speed.html":
                return self.answer("text/html", b"""<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><header></header><script>
const tell = w => fetch('/bad', {method: 'POST', body: String(w)});
addEventListener('error', e => tell(e.error?.stack ?? e.message)); addEventListener('unhandledrejection', e => tell(e.reason?.stack ?? e.reason));</script><script type="module" src="/speed.js"></script>""")
            if self.path == "/speed.js":
                with open(HERE + "/speed.js", "rb") as f:
                    return self.answer("text/javascript", f.read())
            if self.path == "/ask":
                return self.answer("application/json", json.dumps({"biome": biome, "repos": repos, "frames": frames}).encode())
            if self.path == "/again":
                return self.answer("text/plain", b"")
            super().do_GET()

        def do_POST(self):
            body = self.rfile.read(int(self.headers["Content-Length"])).decode()
            self.answer("text/plain", b"")
            got.update({"wrong": body} if self.path == "/bad" else json.loads(body))
            done.set()

    class Server(http.server.ThreadingHTTPServer):
        def handle_error(self, *a):
            pass  # a browser that was closed as it still asked for something

    server = Server(("127.0.0.1", 0), functools.partial(Page, directory=os.path.abspath(web)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        chrome = subprocess.Popen(["google-chrome", "--headless=new", *card, "--no-first-run", "--window-size=1920,1200", f"--user-data-dir={profile}", f"http://127.0.0.1:{server.server_port}/speed.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        done.wait(90)
        chrome.terminate(), chrome.wait()
    server.shutdown()
    if "wrong" in got or not got:
        sys.exit(f"{web}, {biome}: {got.get('wrong', 'it never finished')}")
    return got


def middle(all_):
    """Of numbers, or of lists of them place by place."""
    if all_[0] is None:
        return "-"
    return [round(statistics.median(v), 1) for v in zip(*all_)] if isinstance(all_[0], list) else round(statistics.median(all_), 1)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("web", nargs="+"), p.add_argument("--biome", nargs="+", default=["meadow"]), p.add_argument("--repos", type=int, default=10), p.add_argument("--rounds", type=int, default=3)
    p.add_argument("--frames", type=int, default=60, help="how many are timed, or 0 for only how soon all is there"), p.add_argument("--no-card", action="store_true", help="have the browser draw all by itself")
    a = p.parse_args()
    with open(a.web[-1] + "/biomes.js", encoding="utf-8") as f:
        every = re.findall(r"^import (\w+) from './biomes/", f.read(), re.M)
    for biome in every if a.biome == ["all"] else a.biome:
        found = {web: [] for web in a.web}
        for n in range(a.rounds):
            for web in a.web if n % 2 == 0 else reversed(a.web):
                found[web].append(once(web, biome, a.repos, a.frames, ["--disable-gpu"] if a.no_card else CARD))
        for web, all_ in found.items():
            print(f"{biome:<12}{web[-40:]:<42}" + "  ".join(f"{k} {'/'.join(map(str, v)) if isinstance(v := middle([one[k] for one in all_]), list) else v}" for k in SHOW), flush=True)
            if a.rounds > 4:
                print(f"{'':<12}{'every round, sorted':<42}" + "  ".join(f"{k} {'/'.join(str(round(v)) for v in sorted(one[k] for one in all_))}" for k in ("seen", "first", "city")), flush=True)
        print(f"{'':<12}{all_[0]['card']}", flush=True)

"""Pictures of every view of a biome, drawn by the page's own code and always the same way.

  python3 -B tests/shots.py WEB OUT --biome meadow [--all] [--only train city]      each view as OUT/<name>.png
  python3 -B tests/shots.py WEB OUT --biome desert --weather storm [...]             the same in some weather
  python3 -B tests/shots.py WEB OUT --biome meadow --sheet out.png --title "..."     and one sheet of them, to show
  python3 -B tests/shots.py WEB OUT --biome station --weather storm --moment       at the brightest moment within half a minute, for a flash of lightning or a meteor
  python3 -B tests/shots.py WEB OUT --biome wasteland --look plane bowl:9:0.7:4      only these, from close by in the ride, by day and by night: name[:tiles off[:side in radians[:eye's height[:which one]]]]
  python3 -B tests/shots.py --same OUT_A OUT_B                                       whether two sets are the same, dot for dot
"""
import argparse, functools, http.server, json, os, subprocess, sys, tempfile, threading
from PIL import Image, ImageChops, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
# Drawing without a stand-in for a graphics card, and clearing up after every picture, takes about half the memory.
LEAN = ["--disable-accelerated-2d-canvas", "--disable-gpu-compositing", "--js-flags=--expose-gc", "--disable-extensions", "--disable-background-networking", "--disable-component-update",
        "--disable-sync", "--no-first-run", "--disable-default-apps"]
VIEWS = [("map-10", "Map"), ("close", "Map, close by"), ("train", "From the train"), ("city", "City"), ("map-night", "Map at night"), ("close-night", "Close by at night"), ("train-night", "Train at night"), ("city-one", "City of one repo")]


def take(web, out, biome, every, only, weather=None, moment=False, look=None):
    done, said = threading.Event(), []

    class Page(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wasm": "application/wasm"}

        def log_message(self, *a):
            pass

        def log_error(self, form, *a):
            if "favicon" not in self.path and not self.path.startswith("/api/"):
                said.append(f"{self.path}: {form % a}")

        def answer(self, kind, body):
            self.send_response(200), self.send_header("Content-Type", kind), self.send_header("Cache-Control", "no-store"), self.end_headers(), self.wfile.write(body)

        def do_GET(self):
            if self.path == "/shot.html":
                return self.answer("text/html", b"""<!DOCTYPE html><meta charset="utf-8"><body><script>
const tell = w => fetch('/bad', {method: 'POST', body: String(w)}), err = console.error;
console.error = (...a) => { err(...a); tell(a.map(x => x?.stack ?? x).join(' ')); };
addEventListener('error', e => tell(e.error?.stack ?? e.message)); addEventListener('unhandledrejection', e => tell(e.reason?.stack ?? e.reason));</script><script type="module" src="/shot.js"></script>""")
            if self.path == "/shot.js":
                return self.answer("text/javascript", open(HERE + "/shots.js", "rb").read())
            if look and self.path == "/cab.js":  # with a camera that shots.js can hold
                had, now = "cockpit.chase(plane, d", "(window.EYE ?? cockpit.chase)(plane, d"
                with open(f"{web}/cab.js", encoding="utf-8") as f:
                    text = f.read()
                if text.count(had) != 1:
                    said.append("cab.js asks for the view from outside in another way now: see do_GET in shots.py"), done.set()
                return self.answer("text/javascript", text.replace(had, now).encode())
            if self.path == "/ask":
                return self.answer("application/json", json.dumps({"biome": biome, "all": every, "only": only, "weather": weather, "moment": moment, "look": look}).encode())
            if self.path == "/done":
                self.answer("text/plain", b"")
                return done.set()
            super().do_GET()

        def do_POST(self):
            body = self.rfile.read(int(self.headers["Content-Length"]))
            self.answer("text/plain", b"")
            if self.path == "/bad":
                said.append(body.decode())
                return done.set()
            with open(f"{out}/{self.path.split('?')[1]}.png", "wb") as f:
                f.write(body)

    os.makedirs(out, exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Page, directory=os.path.abspath(web)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        chrome = subprocess.Popen(["google-chrome", "--headless=new", *LEAN, "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--window-size=1400,900", f"--user-data-dir={profile}", f"http://127.0.0.1:{server.server_port}/shot.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ok = done.wait(400)
        chrome.terminate(), chrome.wait()
    server.shutdown()
    if said or not ok:
        sys.exit("Went wrong:\n" + "\n".join(said or ["it never finished"]))


def sheet(out, to, title, before=None):
    W, H, GAP, TOP, CAP = 640, 400, 12, 54, 30
    font = lambda size, bold=False: ImageFont.truetype(f"/usr/share/fonts/{'google-noto-vf/NotoSans[wght].ttf'}" if os.path.exists("/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf") else ImageFont.load_default(size).path, size)
    views = [v for v in VIEWS if os.path.exists(f"{out}/{v[0]}.png")]
    cols, rows = 4, -(-len(VIEWS) // 4)
    page = Image.new("RGB", (GAP + cols * (W + GAP), TOP + rows * (H + CAP + GAP)), "#15111d")
    d = ImageDraw.Draw(page)
    d.text((GAP + 2, 10), title, font=font(26), fill="#f3f0f8")
    for k, (name, label) in enumerate(VIEWS):
        x, y = GAP + k % cols * (W + GAP), TOP + k // cols * (H + CAP + GAP)
        d.text((x + 2, y + 2), label, font=font(17), fill="#b9b2c9")
        if (name, label) not in views:
            d.rectangle((x, y + CAP, x + W, y + CAP + H), outline="#3a3446"), d.text((x + 230, y + 200), "not there yet", font=font(20), fill="#5d566c")
            continue
        im = Image.open(f"{out}/{name}.png").convert("RGBA")
        back = Image.new("RGBA", im.size, "#15111d")
        im = Image.alpha_composite(back, im).convert("RGB")
        if name.startswith("map"):
            fit = min(W / im.width, H / im.height)
        else:
            fit = max(W / im.width, H / im.height)
        im = im.resize((round(im.width * fit), round(im.height * fit)), Image.LANCZOS)
        l, t = max(0, (im.width - W) // 2), max(0, (im.height - H) // 2)
        im = im.crop((l, t, min(im.width, l + W), min(im.height, t + H)))
        page.paste(im, (x + (W - im.width) // 2, y + CAP + (H - im.height) // 2))
    page.save(to)


def same(a, b):
    names, bad = sorted(set(os.listdir(a)) | set(os.listdir(b))), 0
    for n in names:
        if not (os.path.exists(f"{a}/{n}") and os.path.exists(f"{b}/{n}")):
            bad += 1
            print(f"DIFFERS {n}: only in one of them")
            continue
        p, q = (Image.open(f"{d}/{n}").convert("RGBA") for d in (a, b))
        if p.size != q.size:
            bad += 1
            print(f"DIFFERS {n}: {p.size} and {q.size}")
            continue
        diff = ImageChops.difference(p, q)
        if any(hi for _, hi in diff.getextrema()):
            bad += 1
            many = sum(1 for v in diff.convert("RGB").convert("L").point(lambda v: 255 if v else 0).tobytes() if v)
            print(f"DIFFERS {n}: {many} dots, most {max(hi for _, hi in diff.getextrema())}, within {diff.convert('RGB').getbbox()}")
    print(f"{len(names) - bad} of {len(names)} pictures the same")
    sys.exit(bad > 0)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("paths", nargs="*"), p.add_argument("--biome", default="meadow"), p.add_argument("--all", action="store_true"), p.add_argument("--only", nargs="*"), p.add_argument("--weather"), p.add_argument("--moment", action="store_true"), p.add_argument("--look", nargs="+"), p.add_argument("--sheet"), p.add_argument("--title"), p.add_argument("--same", action="store_true")
    a = p.parse_args()
    if a.same:
        same(*a.paths)
    if a.moment and not a.weather:
        p.error("--moment needs a --weather")
    take(a.paths[0], a.paths[1], a.biome, a.all, a.only, a.weather, a.moment, a.look)
    if a.sheet:
        sheet(a.paths[1], a.sheet, a.title or a.biome)
    print(f"{len(os.listdir(a.paths[1]))} pictures in {a.paths[1]}")

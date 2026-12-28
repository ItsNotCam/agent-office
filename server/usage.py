"""How busy this laptop is: CPU, RAM and graphics cards. Standard library only, Linux.

read() hands back the latest readings at once. Two threads do the measuring: the first read starts
them and they end a few seconds after the last one. The cards have their own thread, so a stuck
nvidia-smi holds up nothing else and never gets a second copy.
"""
import glob
import os
import subprocess
import threading
import time

ASK = "name,utilization.gpu,memory.used,memory.total,temperature.gpu"
MB = 1024 * 1024


def no(why):
    return {"state": "unavailable", "why": why}


def text(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def run_smi(address):
    return subprocess.run(["nvidia-smi", "-i", address, f"--query-gpu={ASK}", "--format=csv,noheader,nounits"],
                          stdin=subprocess.DEVNULL, capture_output=True, text=True, check=True, timeout=3).stdout


def cpu_times(proc):
    """Busy and total time so far, for the whole CPU ("cpu") and each thread ("cpu0" and so on)."""
    out = {}
    for line in text(f"{proc}/stat").splitlines():
        if line.startswith("cpu"):
            name, *t = line.split()
            t = [int(x) for x in t[:8]]  # the rest is guest time, already counted as user time
            out[name] = (sum(t) - t[3] - t[4], sum(t))
    return out


def cpu(was, now):
    def pct(k):
        busy, total = now[k][0] - was[k][0], now[k][1] - was[k][1]
        return min(100, max(0, round(100 * busy / total))) if total > 0 else None
    each = [p for p in (pct(k) for k in now if k != "cpu" and k in was) if p is not None]
    if pct("cpu") is None or not each:
        return no("Linux gave no CPU times.")
    return {"state": "ok", "pct": pct("cpu"), "threads": len(now) - 1, "top": max(each)}


def ram(proc):
    m = {k: int(v.split()[0]) * 1024 for k, v in (line.split(":") for line in text(f"{proc}/meminfo").splitlines())}
    used, total = m["MemTotal"] - m["MemAvailable"], m["MemTotal"]
    return {"state": "ok", "pct": round(100 * used / total), "used": used, "total": total}


def bound(sys, driver):
    """Cards by the driver running them, because card numbers can change after a reboot."""
    return sorted(glob.glob(f"{sys}/bus/pci/drivers/{driver}/*:*:*"))


def asleep(card):
    status = text(f"{card}/power/runtime_status").strip()
    if status not in ("active", "resuming", "unsupported", "suspended", "suspending"):
        raise ValueError(status)  # not sure, so the card is left alone
    return status.startswith("suspend")


def amd(sys):
    card = bound(sys, "amdgpu")[0]
    if asleep(card):  # even reading its files would wake it
        return {"state": "asleep"}
    return {"state": "ok", "pct": int(text(f"{card}/gpu_busy_percent")),
            "used": int(text(f"{card}/mem_info_vram_used")), "total": int(text(f"{card}/mem_info_vram_total"))}


def tried(why, fn, *args):
    try:
        return fn(*args)
    except Exception:
        return no(why)


class Usage:
    def __init__(self, sys="/sys", proc="/proc", smi=run_smi, every=2, linger=4, old=8, rest=15, first=0.25):
        self.sys, self.proc, self.smi = sys, proc, smi
        self.every, self.linger, self.old, self.rest, self.first = every, linger, old, rest, first
        self.lock = threading.Lock()
        self.running, self.got, self.asked = set(), {}, 0
        self.was = None         # CPU times at the last look
        self.name = None        # the NVIDIA card's name, once it has been awake
        self.kept = (0, None)   # leave the NVIDIA card alone until then, and say this meanwhile

    def read(self):
        now = time.monotonic()
        with self.lock:
            self.asked = now
            for loop, step, keys in (("host", self.see_host, ("cpu", "ram")), ("cards", self.see_cards, ("gpu", "igpu"))):
                if loop not in self.running:
                    self.running.add(loop)
                    self.was = None if loop == "host" else self.was  # don't average over the time nobody watched
                    self.got.update((k, (now, {"state": "starting"})) for k in keys)
                    threading.Thread(target=self.run, args=(loop, step), daemon=True).start()
            return {k: v if now - at < self.old else no("It stopped answering.") for k, (at, v) in self.got.items()}

    def run(self, loop, step):
        while self.wanted(loop):
            got = step()
            with self.lock:
                self.got.update((k, (time.monotonic(), v)) for k, v in got.items())
            time.sleep(self.every)

    def wanted(self, loop):
        with self.lock:
            if time.monotonic() - self.asked <= self.linger:
                return True
            self.running.discard(loop)

    def see_host(self):
        return {"cpu": tried("Linux gave no CPU times.", self.see_cpu), "ram": tried("Linux gave no memory figures.", ram, self.proc)}

    def see_cards(self):
        return {"gpu": tried("Linux can't say whether the card is awake.", self.see_nvidia), "igpu": tried("No reading.", amd, self.sys)}

    def see_cpu(self):
        if not self.was:
            self.was = cpu_times(self.proc)
            time.sleep(self.first)
        was, self.was = self.was, cpu_times(self.proc)
        return cpu(was, self.was)

    def see_nvidia(self):
        found = bound(self.sys, "nvidia")
        if not found:
            return no("No NVIDIA card found.")
        if asleep(found[0]):  # nvidia-smi would wake it
            self.kept = (0, None)
            return {"state": "asleep", "name": self.name}
        until, got = self.kept
        if time.monotonic() < until:
            return got
        got = self.measure(os.path.basename(found[0]))
        if not got.get("pct"):  # idle or failing: asking every 2 s could keep it from ever falling asleep
            self.kept = (time.monotonic() + self.rest, got)
        return got

    def measure(self, address):
        try:
            name, *rest = (x.strip() for x in self.smi(address).splitlines()[0].rsplit(",", 4))
            load, used, total, temp = (round(float(x)) if x.replace(".", "", 1).isdecimal() else None for x in rest)
        except FileNotFoundError:
            return no("nvidia-smi isn't installed.")
        except subprocess.TimeoutExpired:
            return no("nvidia-smi took too long.")
        except (OSError, subprocess.SubprocessError, ValueError, IndexError):
            return no("nvidia-smi failed.")
        self.name = name.removeprefix("NVIDIA ").removeprefix("GeForce ")
        if load is None:
            return no("nvidia-smi gave no figure for its load.")
        return {"state": "ok", "pct": load, "name": self.name, "used": used and used * MB, "total": total and total * MB, "temp": temp}


read = Usage().read

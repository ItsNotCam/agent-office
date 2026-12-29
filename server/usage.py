"""How busy this computer is: CPU, RAM, graphics cards, storage, temperatures, network and battery.
Standard library only, Linux.

read() hands back the latest readings at once. A few threads do the measuring: the first read starts
them and they end a few seconds after the last one. The cards and the network drives have their own
threads, so a stuck nvidia-smi or a file server that's switched off holds up nothing else and never
gets a second copy.
"""
import glob
import os
import re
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
    out = {"state": "ok", "pct": round(100 * used / total), "used": used, "total": total}
    if m.get("SwapTotal"):
        out.update(swap=m["SwapTotal"] - m["SwapFree"], swap_total=m["SwapTotal"])
    return out


SHARES = {"cifs", "smb3", "nfs", "nfs4", "fuse.sshfs"}
WINDOWS = re.compile(r"([A-Z]:)\\?")  # a whole Windows drive under WSL, not a folder on one


def mounts(proc, shares):
    """The drives in use as [(name, folder)], or the network drives. Each one once, and not the small ones for starting up.
    Under WSL the Windows drives come first, because the Linux one is a file on one of them and can't outgrow it."""
    windows, out, seen = [], [], set()
    for line in text(f"{proc}/mounts").splitlines():
        device, folder, kind = (re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), x) for x in line.split()[:3])
        drive = kind in ("9p", "drvfs") and WINDOWS.fullmatch(device)
        ours = kind in SHARES if shares else drive or device.startswith("/dev/") and kind not in ("squashfs", "iso9660", "udf")
        if not ours or device in seen or folder == "/boot" or folder.startswith(("/boot/", "/efi", "/var/lib/docker/", "/usr/src/")):
            continue
        seen.add(device)
        if drive:
            windows.append((drive[1], folder))
        else:
            out.append(("Main drive" if folder == "/" else os.path.basename(folder), folder))
    return windows + [("WSL disk" if windows and folder == "/" else name, folder) for name, folder in out]


def windows(proc="/proc"):
    """Where the main Windows drive is, or None if this isn't WSL."""
    try:
        return dict(mounts(proc, False)).get("C:")
    except OSError:
        return None


def space(found):
    out = []
    for name, folder in found:
        try:
            s = os.statvfs(folder)
        except OSError:
            out.append({"name": name})
            continue
        used, free = (s.f_blocks - s.f_bfree) * s.f_frsize, s.f_bavail * s.f_frsize
        if used + free:
            out.append({"name": name, "pct": round(100 * used / (used + free)), "used": used, "free": free, "total": s.f_blocks * s.f_frsize})
    return {"state": "ok", "all": out}


CHIPS = {"k10temp": "CPU", "coretemp": "CPU", "zenpower": "CPU", "cpu_thermal": "CPU", "nvme": "SSD", "drivetemp": "Drive",
         "spd5118": "Memory", "jc42": "Memory", "amdgpu": "AMD graphics"}


def temps(sys):
    """The hottest of each kind. A chip's first sensor is the one that speaks for all of it."""
    hot = {}
    for chip in glob.glob(f"{sys}/class/hwmon/hwmon*"):
        try:
            kind = text(f"{chip}/name").strip()
            if kind not in CHIPS or kind == "amdgpu" and asleep(f"{chip}/device"):
                continue
            hot[CHIPS[kind]] = max(hot.get(CHIPS[kind], 0), round(int(text(f"{chip}/temp1_input")) / 1000))
        except (OSError, ValueError):
            continue  # a sensor that won't answer costs only its own line
    order = list(dict.fromkeys(CHIPS.values()))
    return {"state": "ok", "all": [{"name": k, "temp": hot[k]} for k in order if k in hot]} if hot else no("No temperature sensors found.")


def fans(sys):
    named, plain = [], []
    for path in sorted(glob.glob(f"{sys}/class/hwmon/hwmon*/fan*_input")):
        try:
            speed = int(text(path))
        except (OSError, ValueError):
            continue
        try:
            name = text(path.replace("_input", "_label")).strip().replace("_", " ")
            named.append({"name": re.sub(r"^(cpu|gpu)\b", lambda m: m[0].upper(), name), "rpm": speed})
        except OSError:
            plain.append({"name": f"Fan {len(plain) + 1}", "rpm": speed})
    got = named or plain  # the same fan often shows up twice, once without a name
    return {"state": "ok", "all": got} if got else no("No fans found.")


def moved(proc, sys):
    """Bytes so far, by real network cards and drives only: what a VPN carries has gone through a card already."""
    real = lambda kind, name: os.path.exists(f"{sys}/{kind}/{name}/device")
    net, io = [0, 0], [0, 0]
    for line in text(f"{proc}/net/dev").splitlines()[2:]:
        name, rest = line.split(":")
        if real("class/net", name.strip()):
            n = rest.split()
            net = [net[0] + int(n[0]), net[1] + int(n[8])]
    for line in text(f"{proc}/diskstats").splitlines():
        n = line.split()
        if real("block", n[2]):
            io = [io[0] + int(n[5]) * 512, io[1] + int(n[9]) * 512]
    return net + io


def battery(sys):
    for b in sorted(glob.glob(f"{sys}/class/power_supply/*")):
        def number(name):
            try:
                return int(text(f"{b}/{name}"))
            except (OSError, ValueError):
                return None
        if text(f"{b}/type").strip() != "Battery" or os.path.exists(f"{b}/scope") and text(f"{b}/scope").strip() == "Device":
            continue  # a mouse's, say
        power, amps, volts = number("power_now"), number("current_now"), number("voltage_now")
        watts = power / 1e6 if power is not None else amps * volts / 1e12 if amps is not None and volts else None
        return {"state": "ok", "pct": number("capacity"), "status": text(f"{b}/status").strip(), "watts": watts and round(abs(watts), 1)}
    return {"state": "none"}


def uptime(proc):
    return {"state": "ok", "seconds": int(float(text(f"{proc}/uptime").split()[0]))}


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


# What each thread looks after
LOOPS = {"host": ("cpu", "ram", "temps", "fans", "battery", "up", "moved"), "cards": ("gpu", "igpu"), "disks": ("disks",), "shares": ("shares",)}


class Usage:
    def __init__(self, sys="/sys", proc="/proc", smi=run_smi, every=2, linger=4, old=8, rest=15, first=0.25):
        self.sys, self.proc, self.smi = sys, proc, smi
        self.every, self.linger, self.old, self.rest, self.first = every, linger, old, rest, first
        self.lock = threading.Lock()
        self.running, self.got, self.asked = set(), {}, 0
        self.was = None         # CPU times at the last look
        self.before = None      # and when that was, with the bytes moved by then
        self.far = (0, None)    # leave the network drives alone until then, and say this meanwhile
        self.name = None        # the NVIDIA card's name, once it has been awake
        self.kept = (0, None)   # leave the NVIDIA card alone until then, and say this meanwhile

    def read(self):
        now = time.monotonic()
        with self.lock:
            self.asked = now
            for loop, keys in LOOPS.items():
                if loop not in self.running:
                    self.running.add(loop)
                    if loop == "host":
                        self.was = self.before = None  # don't average over the time nobody watched
                    self.got.update((k, (now, {"state": "starting"})) for k in keys)
                    threading.Thread(target=self.run, args=(loop, getattr(self, f"see_{loop}")), daemon=True).start()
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
        return {"cpu": tried("Linux gave no CPU times.", self.see_cpu), "ram": tried("Linux gave no memory figures.", ram, self.proc),
                "temps": tried("No reading.", temps, self.sys), "fans": tried("No reading.", fans, self.sys),
                "battery": tried("No reading.", battery, self.sys), "up": tried("No reading.", uptime, self.proc),
                "moved": tried("No reading.", self.see_moved)}

    def see_disks(self):
        return {"disks": tried("No reading.", lambda: space(mounts(self.proc, False)))}

    def see_shares(self):
        until, got = self.far
        if time.monotonic() >= until:
            got = tried("No reading.", lambda: space(mounts(self.proc, True)))
            self.far = (time.monotonic() + 2 * self.rest, got)
        return {"shares": got}

    def see_moved(self):
        """Bytes a second since the last look."""
        was, self.before = self.before, (time.monotonic(), moved(self.proc, self.sys))
        if not was:
            return {"state": "starting"}
        secs = max(.001, self.before[0] - was[0])
        return {"state": "ok", **{k: max(0, round((b - a) / secs)) for k, a, b in zip(("down", "up", "read", "write"), was[1], self.before[1])}}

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

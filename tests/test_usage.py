import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "server"))
import usage

NV, AMD = "0000:01:00.0", "0000:65:00.0"
SMI = "NVIDIA GeForce RTX 5070 Laptop GPU, {}, 246, 8151, 59.09\n"
MEM = "MemTotal: 1000 kB\nMemFree: 100 kB\nMemAvailable: 600 kB\nHugePages_Total: 0\n"


class UsageTest(unittest.TestCase):
    """A made-up /proc and /sys, and an nvidia-smi that only counts how often it's asked."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root, self.asked, self.load = tmp.name, 0, 40
        self.put("proc/meminfo", MEM)
        self.put("proc/stat", "cpu  0 0 0 0 0 0 0 0 0 0\ncpu0 0 0 0 0 0 0 0 0 0 0\ncpu1 0 0 0 0 0 0 0 0 0 0\nintr 5\n")
        self.power("active")
        for f, v in (("power/runtime_status", "active"), ("gpu_busy_percent", "7"), ("mem_info_vram_used", "5"), ("mem_info_vram_total", "9")):
            self.put(f"sys/bus/pci/drivers/amdgpu/{AMD}/{f}", v)

    def put(self, path, body):
        path = os.path.join(self.root, path)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path + ".new", "w", encoding="utf-8") as f:
            f.write(body)
        os.replace(path + ".new", path)  # in one go, as someone may be reading it

    def power(self, status):
        self.put(f"sys/bus/pci/drivers/nvidia/{NV}/power/runtime_status", status + "\n")

    def smi(self, address):
        self.assertEqual(address, NV)
        self.asked += 1
        return SMI.format(self.load)

    def usage(self, **more):
        kw = {"smi": self.smi, "every": 0.02, "linger": 0.1, "old": 5, "first": 0.02, **more}
        return usage.Usage(f"{self.root}/sys", f"{self.root}/proc", **kw)

    def until(self, u, good):
        end = time.monotonic() + 3
        while time.monotonic() < end:
            got = u.read()
            if good(got):
                return got
            time.sleep(0.005)
        self.fail(f"never got there: {got}")

    def settled(self, u):
        return self.until(u, lambda g: all(r["state"] != "starting" for r in g.values()))

    def test_cpu(self):
        #                user nice sys idle iowait irq soft steal guest
        was = {"cpu": (0, 0), "cpu0": (0, 0), "cpu1": (0, 0)}
        self.put("proc/stat", "cpu  20 10 5 50 10 2 2 1 20 0\ncpu0 0 0 0 50 0 0 0 0 0 0\ncpu1 45 0 0 5 0 0 0 0 0 0\n")
        self.assertEqual(usage.cpu(was, usage.cpu_times(f"{self.root}/proc")), {"state": "ok", "pct": 40, "threads": 2, "top": 90})
        self.assertEqual(usage.cpu(was, was)["state"], "unavailable")

    def test_ram_and_cards(self):
        got = self.settled(self.usage())
        self.assertEqual(got["ram"], {"state": "ok", "pct": 40, "used": 400 * 1024, "total": 1000 * 1024})
        self.assertEqual(got["gpu"], {"state": "ok", "pct": 40, "name": "RTX 5070 Laptop GPU",
                                      "used": 246 * usage.MB, "total": 8151 * usage.MB, "temp": 59})
        self.assertEqual(got["igpu"], {"state": "ok", "pct": 7, "used": 5, "total": 9})
        self.assertEqual(got["cpu"]["state"], "unavailable")  # its times stand still here
        json.dumps(got)

    def test_missing_files_are_unavailable(self):
        for f in ("proc/stat", "proc/meminfo", f"sys/bus/pci/drivers/amdgpu/{AMD}/gpu_busy_percent"):
            os.remove(os.path.join(self.root, f))
        got = self.settled(self.usage())
        for k in ("cpu", "ram", "igpu"):
            self.assertEqual((got[k]["state"], "pct" in got[k]), ("unavailable", False), k)
        self.assertEqual(got["gpu"]["pct"], 40)

    def test_sleeping_card_is_left_alone(self):
        for status in ("suspended", "suspending"):
            self.power(status)
            self.assertEqual(self.settled(self.usage())["gpu"], {"state": "asleep", "name": None})
        self.assertEqual(self.asked, 0)

    def test_unknown_power_state_is_left_alone(self):
        for status in ("error", "", None):
            self.power(status) if status is not None else os.remove(f"{self.root}/sys/bus/pci/drivers/nvidia/{NV}/power/runtime_status")
            self.assertEqual(self.settled(self.usage())["gpu"]["state"], "unavailable")
        self.assertEqual(self.asked, 0)

    def test_waking_and_sleeping(self):
        u = self.usage()
        self.settled(u)
        self.power("suspended")
        self.assertEqual(self.until(u, lambda g: g["gpu"]["state"] == "asleep")["gpu"]["name"], "RTX 5070 Laptop GPU")
        n = self.asked
        self.power("active")
        self.until(u, lambda g: g["gpu"]["state"] == "ok")
        self.assertGreater(self.asked, n)

    def test_idle_card_may_fall_asleep(self):
        self.load = 0
        u = self.usage(rest=0.3)
        self.assertEqual(self.settled(u)["gpu"]["pct"], 0)
        self.load = 55
        for _ in range(10):
            u.read()
            time.sleep(0.02)
        self.assertEqual(self.asked, 1)
        self.until(u, lambda g: g["gpu"]["pct"] == 55)
        self.until(u, lambda g: self.asked > 4)  # busy: asked every time again

    def test_no_card(self):
        got = self.settled(usage.Usage(f"{self.root}/none", f"{self.root}/proc", self.smi, every=0.02, linger=0.1))
        self.assertEqual((got["gpu"]["state"], got["igpu"]["state"], got["ram"]["state"]), ("unavailable", "unavailable", "ok"))

    def test_failing_smi(self):
        def fails(error):
            def smi(_):
                raise error
            return smi
        for smi in (fails(FileNotFoundError()), fails(subprocess.TimeoutExpired("nvidia-smi", 3)),
                    fails(subprocess.CalledProcessError(9, "nvidia-smi")), lambda _: "", lambda _: "No devices were found\n",
                    lambda _: SMI.format("[N/A]")):
            got = self.settled(self.usage(smi=smi))["gpu"]
            self.assertEqual((got["state"], "pct" in got), ("unavailable", False))

    def test_stuck_smi_holds_up_nothing(self):
        let_go, runs = threading.Event(), []
        self.addCleanup(let_go.set)

        def smi(_):
            runs.append(1)
            let_go.wait(5)
            return SMI.format(40)
        u = self.usage(smi=smi, old=0.2)
        t = time.monotonic()
        u.read()
        self.assertLess(time.monotonic() - t, 0.1)
        got = self.until(u, lambda g: g["gpu"]["state"] == "unavailable")
        self.assertEqual((got["ram"]["state"], len(runs)), ("ok", 1))
        time.sleep(0.15)  # long enough for the other thread to end and start again
        self.until(u, lambda g: g["ram"]["state"] == "ok")
        self.assertEqual(len(runs), 1)
        let_go.set()
        self.until(u, lambda g: g["gpu"]["state"] == "ok")

    def test_measures_only_while_watched(self):
        u = self.usage()
        self.assertEqual((u.running, self.asked), (set(), 0))
        self.settled(u)
        self.assertEqual(u.running, {"host", "cards"})
        end = time.monotonic() + 3
        while u.running and time.monotonic() < end:
            time.sleep(0.01)
        self.assertEqual(u.running, set())
        n = self.asked
        time.sleep(0.1)
        self.assertEqual(self.asked, n)
        self.assertEqual({r["state"] for r in u.read().values()}, {"starting"})  # nothing old is passed off as new
        self.settled(u)

    def test_many_pages_share_one_set_of_threads(self):
        u, before = self.usage(), threading.active_count()
        pages = [threading.Thread(target=u.read) for _ in range(20)]
        for p in pages:
            p.start()
        for p in pages:
            p.join()
        self.assertLessEqual(threading.active_count() - before, 2)


if __name__ == "__main__":
    unittest.main()

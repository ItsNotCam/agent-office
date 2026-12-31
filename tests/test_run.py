"""Two runs of all tests at once take turns, and a run that's killed doesn't keep the next one waiting."""
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
HOLD = "import sys, run\nwith run.turn(sys.argv[1]):\n    print('running', flush=True)\n    sys.stdin.read()"


class TurnTest(unittest.TestCase):
    def start(self, path):
        p = subprocess.Popen([sys.executable, "-B", "-c", HOLD, path], cwd=HERE, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.addCleanup(p.stdout.close)
        self.addCleanup(p.stdin.close)
        self.addCleanup(p.wait)
        self.addCleanup(p.kill)
        return p

    def test_the_next_run_waits(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "turn")
            first = self.start(path)
            self.assertEqual(first.stdout.readline(), "running\n")
            second = self.start(path)
            self.assertEqual(second.stdout.readline(), f"Waiting for the tests of {os.path.dirname(HERE)} to finish...\n")
            self.assertIsNone(second.poll())
            first.kill()
            self.assertEqual(second.stdout.readline(), "running\n")


if __name__ == "__main__":
    unittest.main()

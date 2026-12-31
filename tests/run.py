"""Every test, several at a time, with a count of how far along they are: python3 -B tests/run.py [-j HOW_MANY]

It runs what `python3 -m unittest discover -s tests` runs. Each test goes to whichever worker is free next, and a worker is a
Python of its own, so tests share nothing that they wouldn't share one after another. Failures are shown in full at the end.

Only one run goes at a time on this computer, whichever copy of the folder it's for. The next one waits: each opens many
browsers, and a few at once have used up all the memory.
"""
import argparse
import contextlib
import fcntl
import json
import os
import queue
import subprocess
import sys
import tempfile
import threading
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
# The longest first, so none is left running alone at the end. Only the order depends on this.
SLOW = ("test_map.", "test_trains.", "test_labels.LabelsTest.test_twelve", "test_labels.LabelsTest.test_six", "test_weather.", "test_levels.", "test_labels.", "test_talk.WakeTest.test_a_one_off")
# The browser tests take more than one core each, and give up if they're kept waiting.
JOBS = max(2, min(8, (os.cpu_count() or 2) // 2))
# Whose turn it is. Not in the temporary folder, which isn't the same one for every chat.
RUNTIME = f"/run/user/{os.getuid()}"
TURN = os.path.join(RUNTIME if os.path.isdir(RUNTIME) else tempfile.gettempdir(), "agent-office-tests.lock")


@contextlib.contextmanager
def turn(path=TURN):
    """Waits until no other run is going, and keeps the next one waiting. A run that's killed gives up its turn too."""
    with open(path, "a+") as held:
        try:
            fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            held.seek(0)
            print(f"Waiting for the tests of {held.read().strip() or 'another folder'} to finish...", flush=True)
            fcntl.flock(held, fcntl.LOCK_EX)
        held.truncate(0)
        held.write(os.path.dirname(HERE))
        held.flush()
        yield


def run(tests):
    """What went wrong, as (heading, text), how many ran and how many were skipped."""
    result = unittest.TestResult()
    result.buffer = True  # what a test prints is shown only if it fails
    tests.run(result)
    wrong = [(f"{kind}: {test}", text) for kind, found in (("ERROR", result.errors), ("FAIL", result.failures)) for test, text in found]
    wrong += [(f"UNEXPECTED SUCCESS: {test}", "") for test in result.unexpectedSuccesses]
    return {"wrong": wrong, "ran": result.testsRun, "skipped": len(result.skipped)}


def work():
    """Runs the tests named on stdin, one a line, and answers each with a line of JSON."""
    answers = os.fdopen(os.dup(1), "w")
    os.dup2(2, 1)  # anything else printed stays out of the answers
    for line in sys.stdin:
        answers.write(json.dumps(run(unittest.defaultTestLoader.loadTestsFromName(line.strip()))) + "\n")
        answers.flush()


def aside():
    """Waits between two tests while somebody holds the file that RUN_ASIDE names: a small job that would else have to wait for all of these."""
    if path := os.environ.get("RUN_ASIDE"):
        with open(path, "a") as f:
            fcntl.flock(f, fcntl.LOCK_SH)


def flat(suite):
    for test in suite:
        yield from flat(test) if isinstance(test, unittest.TestSuite) else [test]


def main():
    args = argparse.ArgumentParser(description="Run the tests, several at a time.")
    args.add_argument("-j", "--jobs", type=int, default=JOBS, help=f"how many at once (default {JOBS})")
    jobs = max(1, args.parse_args().jobs)
    began = time.monotonic()
    tests = list(flat(unittest.defaultTestLoader.discover(HERE)))
    total, done, skipped, wrong, running = len(tests), 0, 0, [], {}
    lock, todo, live = threading.Lock(), queue.Queue(), sys.stdout.isatty()
    for test in sorted(tests, key=lambda t: next((n for n, start in enumerate(SLOW) if t.id().startswith(start)), len(SLOW))):
        if test.id().startswith("unittest."):  # a file that wouldn't load has no name a worker could find
            found = run(unittest.TestSuite([test]))
            wrong += found["wrong"]
            done += 1
        else:
            todo.put(test.id())
    shown = [0, 0.0]  # how many had run at the last line, and when

    def show(last=False):
        line = f"  {done}/{total} tests, {time.monotonic() - began:.0f} s" + (f", {len(wrong)} failed" if wrong else "")
        if live:
            slowest = min(running.values(), default=None)
            if slowest and not last and time.monotonic() - slowest[1] > 3:
                line += f", waiting for {slowest[0]}"
            width = os.get_terminal_size().columns - 1
            print(f"\r{line[:width]}\x1b[K", end="\n" if last else "", flush=True)
        elif last or done - shown[0] >= total / 10 or time.monotonic() - shown[1] >= 5:  # in a log, a line now and then
            shown[:] = done, time.monotonic()
            print(line, flush=True)

    def feed(env):
        nonlocal done, skipped
        worker = errors = None
        while True:
            aside()
            try:
                name = todo.get_nowait()
            except queue.Empty:
                break
            if not worker:
                errors = tempfile.TemporaryFile("w+")
                worker = subprocess.Popen([sys.executable, "-B", os.path.abspath(__file__), "--worker"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=errors, text=True, env=env)
            with lock:
                running[worker.pid] = name, time.monotonic()
            try:
                worker.stdin.write(name + "\n")
                worker.stdin.flush()
                answer = worker.stdout.readline()
            except OSError:
                answer = ""
            with lock:
                del running[worker.pid]
                if answer:
                    found = json.loads(answer)
                else:  # it died, so say what it left behind, and go on with a new one
                    worker.kill()
                    worker.wait()
                    errors.seek(0)
                    found = {"wrong": [(f"ERROR: {name}", f"The test's process stopped, with code {worker.returncode}.\n{errors.read()}")], "skipped": 0}
                    worker = None
                wrong.extend(found["wrong"])
                done += 1
                skipped += found["skipped"]
                show()
        if worker:
            worker.stdin.close()
            worker.wait()

    # Chrome leaves files in the temporary folder when it is stopped, so the workers get one of their own, removed afterwards.
    with tempfile.TemporaryDirectory(prefix="office-tests-", ignore_cleanup_errors=True) as scratch:
        env = {**os.environ, "TMPDIR": scratch}
        threads = [threading.Thread(target=feed, args=(env,), daemon=True) for _ in range(jobs)]
        for thread in threads:
            thread.start()
        while any(thread.is_alive() for thread in threads):
            time.sleep(0.5)
            with lock:
                show()
    show(last=True)
    for heading, text in wrong:
        print(f"\n{'=' * 70}\n{heading}\n{'-' * 70}\n{text}")
    said = f"{len(wrong)} failed" if wrong else "All passed"
    print(f"{said}: {total} tests in {time.monotonic() - began:.1f} s" + (f", {skipped} skipped." if skipped else "."))
    sys.exit(1 if wrong else 0)


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    if sys.argv[1:] == ["--worker"]:
        work()
    else:
        try:
            with turn():
                main()
        except KeyboardInterrupt:
            sys.exit(130)

import os
import string
import sys
import tempfile
import unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "pixel"))
import letters


class LettersTest(unittest.TestCase):
    def test_everything_on_a_keyboard_is_drawn(self):
        self.assertEqual(set(string.printable[:95]) - set(letters.TALL), set())
        for c, rows in (letters.TALL | letters.SMALL).items():
            rows = [r for r in rows.split() if not r.isdigit()]
            self.assertEqual(len({len(r) for r in rows}), 1, f"{c!r} has rows of different lengths")

    def test_a_loop_for_every_edge(self):
        self.assertEqual([len(loop) for loop in letters.outline({(0, 0), (1, 0)})], [4])
        ring = {(x, y) for x in range(3) for y in range(3)} - {(1, 1)}
        self.assertEqual(len(letters.outline(ring)), 2)
        self.assertEqual(len(letters.outline({(0, 0), (1, 1)})), 2)  # touching by a corner only

    def test_the_page_has_the_latest(self):
        with tempfile.TemporaryDirectory() as tmp:
            letters.write(tmp)
            for name in os.listdir(tmp):
                with open(os.path.join(tmp, name), "rb") as new, open(os.path.join(ROOT, "web/img", name), "rb") as old:
                    self.assertEqual(new.read(), old.read(), f"{name}: run python3 pixel/build.py")


if __name__ == "__main__":
    unittest.main()

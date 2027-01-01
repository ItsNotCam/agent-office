"""The archipelago, by the page's own code in a headless browser: the shapes of what stands there as those who ride past see them. Skipped where there's no browser."""
import re
import unittest

from test_overgrowth import FLICKER
from test_rooms import CHROME, result

MANY = "{home: 24, temple: 3, fort: 3, harbour: 3, lagoon: 3, hilltown: 3, volcano: 3, karst: 8, shade: 2, jungle: 2}"


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class ArchipelagoTest(unittest.TestCase):
    def test_nothing_flickers(self):
        page = re.sub(r"const MANY = {.*?};", f"const MANY = {MANY};", FLICKER).replace("overgrowth", "archipelago")
        page = page.replace("/ 7$/", "/ (1|3|6|7|15|19)$/")  # walls, wood, stone, cloth and sand that meet look the same on either face
        result(self, page.replace("w => here(0, 0, 0, w ?? 0)", "here(0, 0, 0, 0)"))  # its shapes are turned before they're built


if __name__ == "__main__":
    unittest.main()

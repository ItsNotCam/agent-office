"""The weather somewhere right now, from Open-Meteo.com. Standard library only.

The server asks, not the page, so the page still loads nothing from other sites.
"""
import json
import math
import threading
import time
from urllib.request import urlopen

URL = "https://api.open-meteo.com/v1/forecast?latitude={}&longitude={}&current=weather_code"
KEEP, AGAIN = 600, 60  # seconds an answer is good for, and before asking again after none
lock = threading.Lock()
kept = {}  # (lat, lon) -> (until, weather code or None)


def ask(lat, lon):
    """The WMO weather code there now."""
    with urlopen(URL.format(lat, lon), timeout=5) as r:
        return int(json.loads(r.read(64 * 1024))["current"]["weather_code"])


def read(lat, lon):
    """{"code": ...} for a spot given as text, or None if it's no spot. The code is None when there's no answer."""
    try:
        spot = (round(float(lat), 1), round(float(lon), 1))
    except ValueError:
        return None
    if not (all(map(math.isfinite, spot)) and abs(spot[0]) <= 90 and abs(spot[1]) <= 180):
        return None
    with lock:
        until, code = kept.get(spot, (0, None))
        if time.monotonic() >= until:
            try:
                code, good = ask(*spot), KEEP
            except (OSError, ValueError, KeyError, TypeError):
                code, good = None, AGAIN
            if len(kept) >= 32:
                kept.clear()
            kept[spot] = (time.monotonic() + good, code)
    return {"code": code}

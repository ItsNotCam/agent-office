"""Pictures pasted into a message on the page. Hooks can only pass on text, so a picture is kept as a file and the message says where."""
import os
import re
import secrets
import time

BIGGEST = 10 * 2 ** 20  # bytes in one picture
MOST = 5  # in one message
KEPT = 30 * 86400  # seconds
NAME = re.compile(r"[0-9a-f]{16}\.(?:png|jpg|gif|webp)")
TYPES = {"png": "image/png", "jpg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}
LOOK = "The user pasted {} with this message. Look at {} with the Read tool:"
TAIL = re.compile(r"(?:^|\n\n)The user pasted (?:a picture|\d pictures) with this message\. Look at (?:it|them) with the Read tool:((?:\n[^\n]*/[0-9a-f]{16}\.(?:png|jpg|gif|webp))+)\Z")


def kind(raw):
    """What a picture is by its first bytes, whatever it was said to be."""
    return "png" if raw.startswith(b"\x89PNG\r\n\x1a\n") else "jpg" if raw.startswith(b"\xff\xd8\xff") else "gif" if raw[:6] in (b"GIF87a", b"GIF89a") else "webp" if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP" else None


class Pasted:
    def __init__(self, folder):
        self.folder = folder

    def keep(self, raw):
        """The name it's kept under, or None if it isn't a picture."""
        end = kind(raw)
        if not end:
            return None
        os.makedirs(self.folder, mode=0o700, exist_ok=True)
        for f in os.scandir(self.folder):
            if NAME.fullmatch(f.name) and f.stat().st_mtime < time.time() - KEPT:
                os.unlink(f.path)
        name = f"{secrets.token_hex(8)}.{end}"
        with open(os.path.join(self.folder, name), "xb") as f:
            f.write(raw)
        return name

    def get(self, name):
        """(type, bytes), or None."""
        if not isinstance(name, str) or not NAME.fullmatch(name):
            return None
        try:
            with open(os.path.join(self.folder, name), "rb") as f:
                return TYPES[name.rsplit(".")[-1]], f.read()
        except OSError:
            return None

    def add(self, text, names):
        """A message with its pictures, as the agent gets it."""
        if not names:
            return text
        one = len(names) == 1
        said = LOOK.format("a picture" if one else f"{len(names)} pictures", "it" if one else "them")
        return "\n".join(["\n\n".join(filter(None, [text, said])), *(os.path.join(self.folder, n) for n in names)])


def split(text):
    """(what the user wrote, the names of the pictures) of a message made by `add`."""
    m = TAIL.search(text)
    return (text[:m.start()], [os.path.basename(p) for p in m[1].strip().split("\n")]) if m and m[1].count("\n") <= MOST else (text, [])

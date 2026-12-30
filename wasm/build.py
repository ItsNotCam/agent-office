"""Makes web/land.wasm out of land.c: python3 wasm/build.py. It takes clang, and no linker, as a single object file already is a module that a
browser can run. Only what tells a linker about it is left out. The result is kept in the repository, so nobody needs clang to run the office."""
import os
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FLAGS = ["--target=wasm32", "-O3", "-msimd128", "-mbulk-memory", "-ffp-contract=off", "-ffreestanding", "-nostdlib", "-Wall"]


def number(b, at):
    """The number written at this place, seven bits a byte, and where it ends."""
    n = shift = 0
    while True:
        n |= (b[at] & 127) << shift
        at, shift = at + 1, shift + 7
        if b[at - 1] < 128:
            return n, at


def bare(b):
    """The module without its custom sections, which are kind 0."""
    out, at = b[:8], 8
    while at < len(b):
        size, start = number(b, at + 1)
        if b[at]:
            out += b[at:start + size]
        at = start + size
    return out


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["clang", *FLAGS, "-c", os.path.join(HERE, "land.c"), "-o", tmp + "/land.o"], check=True)
        with open(tmp + "/land.o", "rb") as f:
            made = bare(f.read())
    with open(os.path.join(HERE, "..", "web", "land.wasm"), "wb") as f:
        f.write(made)
    print(f"web/land.wasm, {len(made)} bytes")

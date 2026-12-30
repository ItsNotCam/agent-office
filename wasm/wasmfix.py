"""Turns clang's object file into a module a browser can run: names its exports, and drops what only a linker reads."""
import subprocess, sys
src, out, *flags = sys.argv[1:]
subprocess.run(["clang", "--target=wasm32", "-O3", "-ffp-contract=off", "-mbulk-memory", "-nostdlib", "-ffreestanding", "-c", src, "-o", out + ".o", *flags], check=True)
b = open(out + ".o", "rb").read()
def leb(p):
    n = s = 0
    while True:
        c = b[p]; p += 1; n |= (c & 127) << s; s += 7
        if c < 128: return n, p
def enc(n):
    o = b""
    while True:
        c = n & 127; n >>= 7
        if n: o += bytes([c | 128])
        else: return o + bytes([c])
secs, p = [], 8
while p < len(b):
    i = b[p]; n, p = leb(p + 1); secs.append((i, p, p + n)); p += n
names = {}
for i, a, z in secs:
    if i == 0:
        n, q = leb(a)
        if b[q:q + n] == b"linking":
            q += n; _, q = leb(q)
            while q < z:
                kind = b[q]; size, q = leb(q + 1); e = q + size
                if kind == 8:
                    many, r = leb(q)
                    for _ in range(many):
                        k = b[r]; fl, r = leb(r + 1)
                        if k in (0, 2, 4, 5):
                            idx, r = leb(r); und = fl & 0x10
                            if not und or fl & 0x40:
                                l, r = leb(r); nm = b[r:r + l].decode(); r += l
                                if k == 0 and not und and not fl & 2: names[nm] = idx
                        elif k == 1:
                            l, r = leb(r); r += l
                            if not fl & 0x10:
                                for _ in range(3): _, r = leb(r)
                        else: _, r = leb(r)
                q = e
exp = enc(len(names)) + b"".join(enc(len(k)) + k.encode() + b"\0" + enc(v) for k, v in names.items())
o, done = b[:8], False
for i, a, z in secs:
    if i in (0, 7): continue
    if not done and i in (8, 9, 12, 10, 11): o += b"\7" + enc(len(exp)) + exp; done = True
    o += bytes([i]) + enc(z - a) + b[a:z]
open(out, "wb").write(o); print(out, len(o), "bytes", names)

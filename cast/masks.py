"""Small mask tools for cutting and retouching sheets. Masks are boolean arrays the size of the image."""
import numpy as np
from PIL import Image, ImageDraw


def disk(r):
    return [(dx, dy) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= r * r + r]


def dilate(mask, r):
    h, w = mask.shape
    pad = np.pad(mask, r)
    out = np.zeros_like(mask)
    for dx, dy in disk(r):
        out |= pad[r + dy:r + dy + h, r + dx:r + dx + w]
    return out


def erode(mask, r):
    return ~dilate(~mask, r)


def ellipse(shape, cx, cy, rx, ry):
    yy, xx = np.mgrid[:shape[0], :shape[1]]
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1


def polygon(shape, points):
    im = Image.new("L", (shape[1], shape[0]))
    ImageDraw.Draw(im).polygon(points, fill=255)
    return np.asarray(im) > 0


def components(mask):
    """Label 4-connected regions by joining horizontal runs. Returns a list of run lists."""
    parent, runs, above = [], [], []

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y, row in enumerate(mask):
        edge = np.flatnonzero(np.diff(np.concatenate(([0], row.astype(np.int8), [0]))))
        here = []
        for x0, x1 in zip(edge[::2], edge[1::2]):
            i = len(runs)
            parent.append(i)
            runs.append((y, int(x0), int(x1)))
            here.append(i)
            for j in above:
                if runs[j][1] < x1 and x0 < runs[j][2]:
                    parent[root(j)] = root(i)
        above = here
    groups = {}
    for i, run in enumerate(runs):
        groups.setdefault(root(i), []).append(run)
    return sorted(groups.values(), key=lambda g: -sum(x1 - x0 for _, x0, x1 in g))


def paint_runs(shape, runs):
    out = np.zeros(shape, bool)
    for y, x0, x1 in runs:
        out[y, x0:x1] = True
    return out


def fill(px, where, colour):
    px[where] = colour

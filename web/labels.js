// Where the labels in a room go, so none covers another, a face or a sign, and each stays closest to its own person.

// Offsets from where a label would go by itself, the nearest first, so a search can stop as soon as nothing further could be better.
const NEAR = [];
for (let j = -16; j <= 10; j++) for (let i = -9; i <= 9; i++) NEAR.push([i * 10, j * 7, Math.hypot(i * 10, j * 7) * .4]);
NEAR.sort((p, q) => p[2] - q[2]);

const over = (a, b, gap) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + gap;
  if (w <= 0) return 0;
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + gap;
  return h > 0 ? w * h : 0;
};
// How far a face is from the nearest edge of a label
const reach = (r, o) => Math.hypot(Math.max(r.x - o.hx, 0, o.hx - r.x - r.w), Math.max(r.y - o.hy, 0, o.hy - r.y - r.h));

// Gives each of `all` ({want: {x, y}, w, h, hx, hy, prev?}) an `x` and `y`. `blocks` are boxes to keep off, `s` is the drawing's
// scale, for the size of a figure around `hx`, `hy`, and labels stay between `lo` and `W`, and above `H`. `prev` is where it was.
export function apart(all, blocks, s, lo, W, H) {
  const heads = all.map(o => ({x: o.hx - 13 * s, y: o.hy - 22 * s, w: 26 * s, h: 36 * s}));
  const keep = (o, x, y) => ({x: Math.max(lo + 8, Math.min(x, W - o.w - 8)), y: Math.max(8, Math.min(y, H - o.h - 8)), w: o.w, h: o.h});
  // What's wrong with `o` being at `t`: 0 when nothing is. Gives up once it's past `most`.
  const wrong = (o, t, most) => {
    let cost = 0;
    for (const b of blocks) cost += over(t, b, 4) * 4;
    for (const b of heads) cost += over(t, b, 0) * 2;
    if (cost >= most) return cost;
    const own = reach(t, o);
    for (const other of all) if (other !== o) {
      if (other.x !== undefined) cost += over(t, other, 5) * 4;
      const near = reach(t, other);
      if (near < own + 6) cost += 300 + (own + 6 - near) * 12;  // it would read as someone else's
    }
    return cost;
  };
  const search = o => {
    let best = Infinity, spot;
    for (const [dx, dy, far] of NEAR) {
      if (far >= best) break;
      const t = keep(o, o.want.x + dx, o.want.y + dy), base = far + reach(t, o) * 1.5;
      if (base >= best) continue;
      const cost = base + wrong(o, t, best - base);
      if (cost < best) best = cost, spot = t;
    }
    return spot;
  };
  for (const o of all) o.x = o.y = undefined;
  const tight = a => Math.min(...all.map(b => a === b ? 1e9 : Math.hypot(a.hx - b.hx, a.hy - b.hy)));
  const order = [...all].sort((a, b) => tight(a) - tight(b));  // the most crowded get first pick
  for (const o of order) {
    // Where it would go by itself if that's free, else where it was if that still is, so nothing wanders. Else the best spot.
    let t = keep(o, o.want.x, o.want.y);
    if (wrong(o, t, 1)) {
      const was = o.prev && keep(o, o.prev.x, o.prev.y);
      t = was && reach(was, o) <= reach(t, o) + 80 * Math.max(1, s / 2) && !wrong(o, was, 1) ? was : search(o);
    }
    o.x = t.x, o.y = t.y;
  }
  // A later one may have landed where an earlier one then had no way round, so those still in trouble look again.
  for (let pass = 0; pass < 3; pass++) for (const o of order) if (wrong(o, o, 1)) {
    const t = search(o);
    o.x = t.x, o.y = t.y;
  }
}

// Signs over buildings stand in a row on their spots. Where two would cover each other, both titles are shortened first, and if
// that's not enough the higher one goes up. `signs` are {x, y, w, h, extra, least}: centred on `x`, `w` wide with `least` as short as it
// gets, plus `extra` of buttons at the right. Gives each a `cut` (how much narrower) and a `lift`.
export function unstack(signs, gap = 4) {
  for (const s of signs) s.cut = s.lift = 0;
  const left = s => s.x - (s.w - s.cut) / 2, right = s => s.x + (s.w - s.cut) / 2 + s.extra, level = (a, b) => a.y - a.h < b.y + gap && b.y - b.h < a.y + gap;
  const across = [...signs].sort((a, b) => a.x - b.x);
  for (let i = 0; i < across.length; i++) for (let j = i + 1; j < across.length; j++) {
    const a = across[i], b = across[j], over = right(a) + gap - left(b);
    if (over <= 0 || !level(a, b)) continue;
    const spare = s => s.w - s.cut - s.least, need = over * 2;  // a title loses from both its ends, so only half of it helps
    if (spare(a) + spare(b) < need) continue;  // going up it is, so keep the words
    const one = Math.min(spare(a), Math.max(need - spare(b), need / 2));
    a.cut += one, b.cut += need - one;
  }
  const placed = [];
  for (const s of [...signs].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const y = s.y;
    for (let hit; (hit = placed.find(o => left(s) < right(o) + gap && right(s) + gap > left(o) && level(s, o)));) s.y = hit.y - hit.h - gap;
    s.lift = y - s.y;
    placed.push(s);
  }
  return signs;
}

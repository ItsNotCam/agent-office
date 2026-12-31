// The walls of a town: where they run, round whatever's built, and where they open for a street, the railway or water.

const REACH = 3.2, CLOSE = 2;  // how far out from a building, in tiles, and how much of its jags are smoothed away

// The tiles inside the walls, as 'i,j'.
function inside(plots) {
  const wide = new Set(), out = new Set();
  for (const [x, y] of plots) {
    for (let i = Math.floor(x - REACH - CLOSE); i <= x + REACH + CLOSE; i++) for (let j = Math.floor(y - REACH - CLOSE); j <= y + REACH + CLOSE; j++) {
      if (Math.max(Math.abs(i + .5 - x), Math.abs(j + .5 - y)) <= REACH + CLOSE) wide.add(`${i},${j}`);
    }
  }
  for (const key of wide) {
    const [i, j] = key.split(',').map(Number);
    let all = true;
    for (let a = -CLOSE; a <= CLOSE && all; a++) for (let b = -CLOSE; b <= CLOSE && all; b++) all = wide.has(`${i + a},${j + b}`);
    if (all) out.add(key);
  }
  return out;
}

// What the walls of the town round `plots`, as [x, y] in tiles, are made of: `runs` are pieces a tile long, `towers` stand on corners, and `gates`
// is where the towers flank an opening. `open(x, y)` says that the wall has no business there.
export function walls(plots, open) {
  const set = inside(plots), has = (i, j) => set.has(`${i},${j}`), outside = new Set(), runs = [], towers = new Map(), gates = [];
  const xs = plots.map(p => p[0]), ys = plots.map(p => p[1]), l = Math.floor(Math.min(...xs) - 9), r = Math.ceil(Math.max(...xs) + 9), t = Math.floor(Math.min(...ys) - 9), b = Math.ceil(Math.max(...ys) + 9);
  // Only what can be walked to from far off is outside, so a gap between buildings gets no wall of its own.
  const queue = [[l, t]];
  outside.add(`${l},${t}`);
  for (const [i, j] of queue) for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
    if (u < l || u > r || v < t || v > b || outside.has(`${u},${v}`) || has(u, v)) continue;
    outside.add(`${u},${v}`);
    queue.push([u, v]);
  }
  const out = (i, j) => outside.has(`${i},${j}`), edges = [];
  for (const key of set) {
    const [i, j] = key.split(',').map(Number);
    if (out(i, j - 1)) edges.push({along: 'x', i, j, from: [i, j], to: [i + 1, j]});
    if (out(i, j + 1)) edges.push({along: 'x', i, j: j + 1, from: [i, j + 1], to: [i + 1, j + 1]});
    if (out(i - 1, j)) edges.push({along: 'y', i, j, from: [i, j], to: [i, j + 1]});
    if (out(i + 1, j)) edges.push({along: 'y', i: i + 1, j, from: [i + 1, j], to: [i + 1, j + 1]});
  }
  const ends = new Map(), note = (p, e, shut) => { const k = `${p}`; (ends.get(k) ?? ends.set(k, {p, along: new Set(), shut: 0, gap: 0}).get(k)).along.add(e.along), ends.get(k)[shut ? 'gap' : 'shut']++; };
  for (const e of edges) {
    const x = (e.from[0] + e.to[0]) / 2, y = (e.from[1] + e.to[1]) / 2, gone = open(x, y);
    if (!gone) runs.push({along: e.along, x: e.along === 'x' ? e.i : e.i - .5, y: e.along === 'x' ? e.j - .5 : e.j});
    note(e.from, e, gone), note(e.to, e, gone);
  }
  // Towers stand where the wall turns, and on both sides of an opening. Never two close together.
  const list = [...ends.values()].filter(q => q.shut && (q.gap || q.along.size > 1)).sort((a, b) => b.gap - a.gap || a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  for (const {p: [x, y], gap} of list) {
    if ([...towers.values()].some(q => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < (gap ? 1.6 : 6))) continue;
    towers.set(`${x},${y}`, {x, y});
    if (gap) gates.push({x, y});
  }
  return {runs, towers: [...towers.values()], gates};
}

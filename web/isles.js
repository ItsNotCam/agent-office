// The archipelagos: open sea with an island under every city, and small ones between them. It's another lie of the land for ground.js, and other
// colours and other things that grow for paint.js. What moves on the water is in boats.js.
import {BAYER, LUSH, STAGE, hills, patches, pen, rgb, rng, sheetOf, tiled} from './ground.js';
import {even} from './railway.js';

const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const HEAD = 13;  // how high above the shore the railway crosses the sea, in pixels, so its arches show

// ---------- where the islands are ----------

// How far a spot is outside a small island, in tiles. Below 0 it's on land.
function off(q, x, y, rough) {
  const a = x - q.x, b = y - q.y, u = (a * q.c + b * q.s) / q.long, v = (b * q.c - a * q.s) * q.long, d = Math.sqrt(u * u + v * v);
  if (q.kind !== 'atoll') return d - q.r + (rough - .5) * q.r * .9;
  const t = Math.atan2(v, u), way = t - q.gap, open = (way > Math.PI ? way - 2 * Math.PI : way < -Math.PI ? way + 2 * Math.PI : way) * 2.6;
  const ring = .62 + .3 * Math.sin(t * 2 + q.turn) + .24 * Math.sin(t * 3 + q.turn * 2) - 2.4 * Math.exp(-(open * open));  // open on one side
  const out = Math.abs(d - q.r) - ring + (rough - .5) * .5;
  return d < q.r ? Math.min(out, .72) : out;  // the lagoon inside is shallow all over
}

// Finds room for the small islands: a volcano, some rocks, atolls, and plain ones with palms on them. `peaks` are the pictures that stand on them.
function scattered({W, H, tile, at, edge, field}, clear, line) {
  const r = rng('isles'), all = [], peaks = [], seen = line.map(([x, y]) => at(x, y));
  const spots = Array.from({length: 2600}, () => {
    const u = r() * W, v = r() * H, [x, y] = tile(u, v);
    return {u, v, x, y, rim: edge(u, v), room: Math.min(field(clear, u, v) - 4.9, Math.sqrt(line.reduce((m, p) => Math.min(m, (p[0] - x) ** 2 + (p[1] - y) ** 2), 1e9)) - 1.5)};
  });
  const free = (p, size) => Math.min(p.room, ...all.map(q => Math.hypot(q.x - p.x, q.y - p.y) - q.r * 1.25 - 1.1)) > size;
  // Whether a picture this large would stand before a city or the railway, which are drawn over it.
  const hides = ({u, v}, wide, high) => {
    for (let b = v + 10; b > v - high * 2 - 24; b -= 16) for (let a = u - wide - 12; a <= u + wide + 12; a += 16) if (field(clear, a, b) < 1.6) return true;
    return v - high * 2 < 20 || seen.some(([a, b]) => Math.abs(a - u) < wide + 14 && b < v + 14 && b > v - high * 2 - 20);
  };
  const add = (p, kind, size, more) => { const turn = r() * Math.PI, q = {x: p.x, y: p.y, r: size, kind, turn, gap: r() * 6.28 - 3.14, c: Math.cos(turn), s: Math.sin(turn), long: kind === 'isle' ? 1 + r() * .4 : 1 + r() * .16, ...more}; all.push(q); return q; };
  const rise = (p, kind, wide, high) => peaks.push({u: p.u, v: p.v, x: p.x, y: p.y, kind, wide, high, round: kind === 'volcano', seed: `${kind} ${peaks.length}`});

  for (const wide of [122, 104, 88, 72]) {  // one volcano, as large as there's room for, in sight and rather at the back
    const high = Math.round(wide * .56), size = wide / 18.5;
    const aside = p => Math.abs(p.u / W - .5) * .8 + Math.abs(p.v / H - .34) * 1.5, p = spots.filter(p => p.rim > .8 && free(p, size) && !hides({...p, v: p.v + 14}, wide, high)).sort((a, b) => aside(a) - aside(b))[0];
    if (p) { add(p, 'volcano', size), rise({x: p.x + .875, y: p.y + .875, u: p.u, v: p.v + 14}, 'volcano', wide, high); break; }
  }
  const take = (many, size, kind, ok, then) => {
    for (const p of spots) {
      if (!many) return;
      const s = size();
      if (p.rim < .3 || !free(p, s) || !ok(p, s)) continue;
      then(p, s), many--;
    }
  };
  const area = W * H / 1e6;
  take(Math.round(2 + area * 1.5), () => 1.2 + r() * 1.1, 'rock', p => !hides(p, 34, 44), (p, s) => {
    add(p, 'rock', s, {long: 1});
    const many = 1 + Math.floor(r() * 2.4);
    for (let n = 0; n < many; n++) {
      const wide = Math.round((n ? 9 : 14) + r() * 8), a = r() * 6.28, d = n * s * .62;
      const [x, y] = [p.x + Math.cos(a) * d, p.y + Math.sin(a) * d], [u, v] = at(x, y);
      rise({x, y, u, v}, 'rock', wide, Math.round(wide * (1.25 + r() * .75)));
    }
  });
  take(Math.round(1 + area * .7), () => 2.4 + r() * 1.5, 'atoll', () => true, (p, s) => add(p, 'atoll', s));
  take(Math.round(2 + area * .8), () => 2.8 + r() * 1.6, 'isle', () => true, (p, s) => add(p, 'isle', s));  // a few large ones first
  take(Math.round(3 + area * 2.6), () => .8 + r() ** 2 * 1.8, 'isle', () => true, (p, s) => add(p, 'isle', s));
  return {all, peaks};
}

// How far a spot is from the middle of the strait between the two cities nearest to it, in tiles.
const strait = (levels, x, y) => {
  let a = 1e9, b = 1e9;
  for (const [u, v, r] of levels) { const d = Math.sqrt((x - u) * (x - u) + (y - v) * (y - v)) - r; if (d < a) b = a, a = d; else if (d < b) b = d; }
  return (b - a) / 2;
};
// The mountains that the railway goes through, without those that would fill a strait.
export const ashore = (bores, levels) => bores.filter(b => strait(levels, b.x, b.y) > b.r + 1.8);

// Lays out the sea: how deep it is in `pond`, in tiles from the shore and below 0 on land, and how high the land is. Once the cities
// are level, what it gives back tells what else is known of it.
// `quick` has the loops in WebAssembly, or is null.
const HIGH = {volcano: () => 11, rock: () => 3, atoll: () => 1.5, isle: r => 1 + r * 2};  // how high each kind of small island is
// `find` gives the small islands as `scattered` does, and maybe `shoals`, spots {x, y, r} in the sea with shallow water round them, and where the `smoke` and the `light` are.
export function sea(g, {clear, rise, pond, green}, {levels, streets, rail}, quick, find = scattered) {
  const {W, H, cols, rows, cells, X, Y, at} = g, line = rail.line.filter((_, n) => n % 8 === 0), {all, peaks, shoals = [], ...marks} = find(g, clear, line);
  const track = Float32Array.from(line.flat()), noise = [hills('coast', 5.5), hills('inlets', 2.2), hills('shelf', 11), hills(LUSH, 6), hills('hills', 4)], [coast, inlet, shelf, tone, bump] = noise;
  if (quick) {
    const {take} = quick, small = all.flatMap(q => [q.x, q.y, q.r, q.c, q.s, q.long, q.turn, q.gap, HIGH[q.kind](q.r), +(q.kind === 'atoll')]);
    const them = [...quick.at(X, Y, clear, take(Float64Array, levels.flat())), levels.length * 4, ...quick.at(take(Float64Array, line.length % 2 ? [...track, ...track.slice(-2)] : track)), line.length + line.length % 2, ...quick.at(take(Float64Array, small)), small.length, ...quick.at(...noise.map(f => take(Float32Array, f.at)), rise, pond, green)];
    for (let k = 0; k < cells; k += 20000) quick.sea(k, Math.min(cells, k + 20000), ...them);
  } else for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k], rough = inlet(x, y);
    // A city's island follows its houses and streets, with a wide strand here and a narrow one there. Its middle is never under water.
    let core = clear[k], sum = 0, weight = 0, home = 99;
    for (const [a, b, r, z] of levels) {
      const d = Math.sqrt((x - a) * (x - a) + (y - b) * (y - b)), n = Math.max(.35, d - r), e = 1 / (n * n * n);
      core = Math.min(core, d - (r - 3) * .8), sum += z * e, weight += e, home = Math.min(home, d - r);
    }
    if (home < 3.5) {  // the railway stays on land where it goes round a city
      let d = 1e9;
      for (let n = 0; n < track.length; n += 2) d = Math.min(d, (track[n] - x) * (track[n] - x) + (track[n + 1] - y) * (track[n + 1] - y));
      core = Math.min(core, Math.sqrt(d) - .9 + Math.max(0, home) * .7);
    }
    let deep = Math.max(core - 1.4 - Math.max(0, coast(x, y) - .3) * 5.2 - rough * .7, Math.min(2.1 + rough - strait(levels, x, y), clear[k] - .8)), up = sum / weight, small = false;
    for (const q of all) if (Math.abs(q.x - x) < q.r * 1.5 + 9 && Math.abs(q.y - y) < q.r * 1.5 + 9) {
      const d = off(q, x, y, rough);
      if (d < deep) deep = d, small = true, up = HIGH[q.kind](q.r);
    }
    const inland = -deep;
    pond[k] = deep > 0 ? deep * (.75 + shelf(x, y) * 1.25) : deep;  // the sea floor falls away faster here than there
    rise[k] = inland > 0 ? Math.min(1, inland / .8) * 2.4 + up * ease((inland - .5) / 1.9) + (bump(x, y) - .35) * 20 * ease((Math.min(inland, small ? 99 : clear[k]) - 1.4) / 2.6) : 0;
    green[k] = tone(x, y) * 4.4 - .2 - ease((inland - 1) / 4) * .9;
  }
  // Round what stands in the sea by itself it's shallow.
  for (const q of shoals) {
    const [u, v] = at(q.x, q.y), far = (q.r + 4) * 22.7;
    for (let j = Math.max(0, Math.floor((v - far / 2) / 8)); j <= Math.min(rows - 1, (v + far / 2) / 8); j++) for (let i = Math.max(0, Math.floor((u - far) / 8)); i <= Math.min(cols - 1, (u + far) / 8); i++) {
      const k = j * cols + i, d = Math.hypot(X[k] - q.x, Y[k] - q.y) - q.r + (inlet(X[k], Y[k]) - .5) * 1.6;
      if (pond[k] > 0) { const e = Math.max(0, d); pond[k] = Math.min(pond[k], .75 + e * 1.1 + e ** 3 * .9); }
    }
  }
  return () => {
    const piers = jetties(g, pond, streets, line);
    return {peaks, shoals, piers, ...lanes(g, pond, rail, piers, peaks), smoke: peaks.find(p => p.kind === 'volcano') ?? null, light: 'light' in marks ? null : beacon(g, pond, clear, all), ...marks};
  };
}
// The sea before anything is known but where its cities are.
export const open = levels => (x, y) => Math.min(...levels.map(([a, b, r]) => Math.hypot(x - a, y - b) - r - 1));

// One street of every city goes on as a pier, where that's short, rather at the front, and nothing is in the way.
function jetties({at, field}, pond, streets, line) {
  const best = new Map(), deep = p => field(pond, ...at(...p));
  for (const s of streets) for (const end of [0, 1]) {
    const p = end ? s.points : [...s.points].reverse(), a = p.at(-1), b = p.at(-9);
    if (!b || Math.hypot(a[0] - s.mid[0], a[1] - s.mid[1]) < s.until) continue;  // it ends at the railway, inside the city
    const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, way = [(a[0] - b[0]) / l, (a[1] - b[1]) / l], on = d => [a[0] + way[0] * d, a[1] + way[1] * d];
    let from = 0, to;
    while (from < 9 && deep(on(from)) < -.5) from += .1;
    to = from;
    while (to < 13 && deep(on(to)) < 1) to += .1;
    to += 1;
    if (to > 11 || deep(on(to)) < .8 || line.some(q => [0, .5, 1].some(f => { const o = on(to * f + .6 * f); return Math.hypot(q[0] - o[0], q[1] - o[1]) < 1.7; }))) continue;
    const cost = to - (way[0] + way[1]) * 2.4;
    if (!best.has(s.key) || cost < best.get(s.key).cost) best.set(s.key, {key: s.key, cost, way, a, from: on(from), to: on(to), street: s, last: end, path: on, shore: from});
  }
  return [...best.values()].map(({key, way, from, to, street, last, path, shore}) => {
    for (let d = .16; d < shore + .2; d += .16) last ? street.points.push(path(d)) : street.points.unshift(path(d));  // the track goes on down to it
    return {key, way, from, to};
  });
}
// The lighthouse stands on a small island near the middle, in front of the rest.
function beacon({W, H, at, field}, pond, clear, all) {
  const cost = q => { const [u, v] = at(q.x, q.y); return Math.abs(u / W - .5) + Math.abs(v / H - .62) * 1.2 + (field(pond, u, v) > -.6 ? 9 : 0); };
  const q = all.filter(q => q.kind === 'isle' && q.r > 1.3).sort((a, b) => cost(a) - cost(b))[0];
  return q ? {x: q.x, y: q.y} : null;
}

// ---------- where boats go ----------

// Ferries go from pier to pier, and sailing boats all over the place. They stay clear of land, of the bridges, and of what's drawn over the sea.
function lanes({cols, rows, cells, X, Y, tile, at, field, edge}, pond, {line}, piers, peaks) {
  const shut = new Uint8Array(cells), r = rng('sailing'), key = p => { const [u, v] = at(...p); return cap(Math.round(v / 8), 0, rows - 1) * cols + cap(Math.round(u / 8), 0, cols - 1); };
  for (let k = 0; k < cells; k++) {
    const i = k % cols, j = Math.floor(k / cols);
    shut[k] = +(i < 4 || j < 4 || i > cols - 5 || j > rows - 5 || pond[k] < .5 || pond[Math.min(cells - 1, k + cols)] < .2 || pond[Math.min(cells - 1, k + 2 * cols)] < 0);
  }
  for (const p of line.filter((_, n) => n % 6 === 0)) {
    const [u, v] = at(...p).map(n => Math.round(n / 8));
    for (let j = v - 4; j <= v + 2; j++) for (let i = u - 3; i <= u + 3; i++) if (i >= 0 && j >= 0 && i < cols && j < rows) shut[j * cols + i] = 1;
  }
  for (const {u, v, wide, high, front = 0} of peaks) for (let j = Math.floor((v - 2 * high) / 8); j <= (v + Math.max(20, front)) / 8; j++) for (let i = Math.floor((u - wide) / 8) - 1; i <= (u + wide) / 8 + 1; i++) if (i >= 0 && j >= 0 && i < cols && j < rows) shut[j * cols + i] = 1;
  const part = new Int32Array(cells), size = [0];  // which stretch of water a cell is in, as the railway cuts the sea in pieces
  const near = [-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1];
  for (let k = 0; k < cells; k++) if (!shut[k] && !part[k]) {
    const id = size.length, todo = [k];
    part[k] = id;
    for (const q of todo) for (const d of near) if (!shut[q + d] && !part[q + d]) part[q + d] = id, todo.push(q + d);
    size.push(todo.length);
  }
  const way = (a, b) => {  // the shortest one from cell to cell
    const came = new Int32Array(cells).fill(-1), todo = [b];
    came[b] = b;
    for (const q of todo) {
      if (q === a) break;
      for (const d of near) if (!shut[q + d] && came[q + d] < 0) came[q + d] = q, todo.push(q + d);
    }
    const out = [];
    for (let q = a; came[q] >= 0; q = came[q]) { out.push([X[q], Y[q]]); if (q === b) return out; }
    return null;
  };
  const smooth = (line, closed) => {
    let now = even(line, .4, closed);
    for (let n = 0; n < 5; n++) {
      const N = now.length, next = now.map((p, k) => {
        if (!closed && (k < 1 || k > N - 2)) return p;
        let x = 0, y = 0, many = 0;
        for (let o = -7; o <= 7; o++) { const q = now[closed ? (k + o + N) % N : cap(k + o, 0, N - 1)]; x += q[0], y += q[1], many++; }
        return [x / many, y / many];
      });
      if (next.some(p => field(pond, ...at(...p)) < .4)) break;
      now = next;
    }
    return even(now, .2, closed);
  };
  const dock = p => {  // the open water nearest to the head of a pier
    let best = -1, least = 5;
    for (let k = 0; k < cells; k++) if (!shut[k]) { const d = Math.hypot(X[k] - p.to[0], Y[k] - p.to[1]); if (d < least) least = d, best = k; }
    return best;
  };
  const docks = piers.map(p => ({p, k: dock(p)})).filter(d => d.k >= 0), ferries = [], sails = [];
  docks.forEach((d, n) => docks.slice(n + 1).forEach(e => { if (part[d.k] === part[e.k]) ferries.push([d, e]); }));
  const routes = ferries.map(([d, e]) => way(d.k, e.k)).filter(line => line?.length > 12).sort((a, b) => a.length - b.length).slice(0, Math.max(2, piers.length)).map(line => smooth(line, false));
  const wide = [...Array(cells).keys()].filter(k => !shut[k] && pond[k] > 1.4 && size[part[k]] > 500 && edge(k % cols * 8, Math.floor(k / cols) * 8) > .6);
  const far = (p, q) => Math.hypot(X[p] - X[q], Y[p] - Y[q]), one = ok => { for (let n = 0; n < 200; n++) { const k = wide[Math.floor(r() * wide.length)]; if (ok(k)) return k; } };
  for (let tries = 0; wide.length && tries < 60 && sails.length < Math.min(14, 3 + cells / 9000); tries++) {
    const a = one(() => true), near = (k, q) => part[k] === part[a] && far(k, q) > 7 && far(k, q) < 26, b = one(k => near(k, a)), c = b && one(k => near(k, a) && near(k, b));
    if (!c) continue;
    const legs = [way(a, b), way(b, c), way(c, a)];
    if (legs.every(Boolean)) sails.push(smooth(legs.flatMap(l => l.slice(0, -1)), true));
  }
  const glints = Array.from({length: Math.min(150, Math.round(cells / 420))}, () => wide[Math.floor(r() * wide.length)]).filter(k => k !== undefined).map(k => [X[k], Y[k]]);
  return {ferries: routes, sails, glints};
}

// ---------- its colours ----------

const SEA = [0x66c2b0, 0x3fa3a3, 0x2f8799, 0x276d8b, 0x21577c, 0x1b466c, 0x173a5e].map(rgb), FOAM = [0xe4efe2, 0xa3dcc4].map(rgb), REEF = [0x2c7579, 0x24606d].map(rgb);
const SAND = [0xb59a66, 0xd8bd84, 0xe9d6a2].map(rgb), LEAVES = [0x1f4a31, 0x2a5e35, 0x3a743a, 0x538a40, 0x74a14b].map(rgb);
export const HUES = {SEA, FOAM, REEF, SAND, LEAVES};  // for the view from a train, see cabshaders.js
export const INKS = [...SEA, ...FOAM, ...REEF, ...SAND, ...LEAVES], [SURF, CORAL, DUNE, LEAF] = [7, 9, 11, 14];
// Which of them a spot has: `deep` and `tint` are `pond` and `green` there, and i, v is where it is in the picture. Water has none of the land's light.
export function pick(deep, tint, i, v) {
  const b = BAYER[(v & 3) * 4 + (i & 3)], p = patches(), slow = p[tiled(i >> 1, v)], quick = p[tiled(i * 2 + 90, v * 4 + 40)];
  if (deep > 0) {
    if (deep < .1 + slow * .1) return SURF + +(b > .7);
    if (Math.abs(deep - .42 - slow * .3) < .05 && quick > .42) return SURF + 1;  // a wave that breaks before the shore
    if (deep > .7 && deep < 3 && p[tiled(i * 3 + 30, v * 6 + 70)] > .8 - .12 * b && slow > .45) return CORAL + +(b > .5);
    const tone = deep < 1.2 ? deep * 1.7 : deep < 3 ? 2.04 + (deep - 1.2) * .75 : 3.4 + (deep - 3) * .36;
    if (deep > 2.4 && (i * 7 + v * 131 + (v * v * 17 >> 3)) % 211 < 4 && quick > .5) return cap(Math.floor(tone) - 1, 2, 5);  // the crest of a swell
    return Math.max(0, Math.min(6, Math.floor(tone + (slow - .5) * .9 + (b - .5) * .8 + .25)));
  }
  const strand = .75 + slow * .85;
  if (deep > -.2 - b * .08) return DUNE;
  if (deep > -strand - (b - .5) * .3) return DUNE + 1 + +(b + (quick - .5) * .7 > .62);
  return LEAF + Math.max(0, Math.min(4, Math.floor(tint + (b - .5) * .8 + (deep > -strand - .5 ? 1.1 : .3))));
}

// ---------- what stands there ----------

const PALMS = ['palm-0', 'palm-1', 'palm-2'];
export const GROWS = ['tree', 'bush', ...PALMS];
export const plant = r => r() < .7 ? PALMS[Math.floor(r() * 3)] : r() < .5 ? 'bush' : 'tree';  // between a city's houses
// The palms along the shores, the woods behind them, and the peaks, like `scatter` in paint.js.
export function* wilds(land, hidden, plain) {
  const {W, H, tile, edge, field, rise, pond, clear, peaks} = land, r = rng('trees'), woods = hills('woods', 5), all = [];
  for (let py = 0; py < H; py += 9) for (let px = 0; px < W; px += 17) {
    const u = px + r() * 17, v = py + r() * 9, luck = r(), kind = r(), which = PALMS[Math.floor(r() * 3)], deep = field(pond, u, v);
    if (deep > -.45 || field(clear, u, v) < 1.2 || edge(u, v) < .1) continue;
    const shore = deep > -1.7, dense = woods(...tile(u, v));
    if (luck > (shore ? .34 : dense > .5 ? .88 : dense > .4 ? .5 : .16)) continue;
    const z = field(rise, u, v), at = Math.round(v - z) - 2;
    if (!hidden(u, v, at)) all.push([u, v, shore ? kind < .85 ? which : 'bush' : kind < .5 ? 'tree' : kind < .82 ? which : 'bush', z]);
  }
  yield;
  for (const p of peaks) {
    const {u, v, kind, wide, high, seed} = p;
    if (plain) { all.push([u, v, {...p, width: wide}, 0]); continue; }  // who asks for that builds them in 3D
    all.push([u, v, Object.assign((kind === 'volcano' ? volcano : rock)(rng(seed), wide, high, edge(u, v - high)), {wide, high}), 0]);
    yield;
  }
  return all;
}

// A picture of so many dots, each two by two, and what sets one of them.
function easel(W, H, f) {
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
  const put = (x, y, ink) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = (y * W + x) * 4;
    for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k + 3] = 255;
  };
  const done = () => {
    c.putImageData(image, 0, 0);
    const out = sheetOf(W * 2, H * 2), k = pen(out);
    k.imageSmoothingEnabled = false;
    k.drawImage(small, 0, 0, W * 2, H * 2);
    return out;
  };
  return {put, done, solid: (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0};
}
const INK = rgb(0x17151f), JUNGLE = [0x74a14b, 0x538a40, 0x3a743a, 0x2a5e35, 0x1f4a31, 0x183b2b].map(rgb);
export const PEAKS = {JUNGLE, ASH: [0x8a7468, 0x6d5a55, 0x54464a, 0x3f363f, 0x2e2833].map(rgb), LAVA: [0xfff1c4, 0xfbb04d, 0xe8622f, 0x8b2f26].map(rgb), STONE: [0xc2bba6, 0xa39c8d, 0x837d77, 0x625e62, 0x474550].map(rgb)}, {ASH, LAVA, STONE} = PEAKS;
const SHINE = [0xffecb4, 0xffce78, 0xff5442, 0xe65040].map(rgb);

// A volcano: slopes that get steeper towards a wide crater, woods up to halfway, gullies, and lava that runs down on the lit side.
// With `glow` it's only the lava, in colours that shine at night.
export function volcano(r, wide, high, f, glow = false) {
  const W = wide + 4, H = high + 16, {put: dot, done, solid} = easel(W, H, f), put = (x, y, ink) => { const n = LAVA.indexOf(ink); if (!glow) dot(x, y, ink); else if (n >= 0) dot(x, y, SHINE[n]); }, mid = W * (.46 + r() * .08), top = 3, base = H - 13, tall = base - top, mouth = wide * .085;
  const a = r() * 6, b = r() * 6, half = (y, side) => { const t = (y - top) / tall; return mouth + (wide / 2 - mouth) * (t * .42 + t ** 2.3 * .58) + Math.sin(y * .5 + a * side) * .7 + Math.sin(y * .21 + b * side) * 1.3 * t; };
  const ribs = Array.from({length: 8}, (_, n) => ({at: -1 + (n + .5) / 4 + (r() - .5) * .2, from: .06 + r() * .4, to: .55 + r() * .5, bend: r() * 6})), p = patches();  // gullies, as a part of the way out to the side
  const flow = -.36 - r() * .12, long = tall * (.5 + r() * .16);
  for (let y = top; y < H; y++) {
    const t = Math.min(1, (y - top) / tall), west = half(Math.min(y, base), -1), east = half(Math.min(y, base), 1);
    for (let x = Math.ceil(mid - west); x <= mid + east; x++) {
      const u = (x - mid) / (x < mid ? west : east), bow = 11 * Math.sqrt(Math.max(0, 1 - u * u)) + (x * 7 % 5 > 2 ? 1 : 0), g = BAYER[(y & 3) * 4 + (x & 3)];
      if (y > base + bow) continue;
      if (y - top < 2.4 * (1 - (u * 1.05) ** 2)) continue;  // the crater's far rim is behind its near one
      let shade = 1.5 + u * 1.5 + (g - .5) * .7;  // from the lit side to the shaded one
      for (const q of ribs) {
        const e = (u - q.at - Math.sin(t * 7 + q.bend) * .05 * t) * west;
        if (t < q.from || t > q.to) continue;
        if (Math.abs(e) < .7 + t * .6) shade += .9; else if (e < 0 && e > -3 - t * 2) shade -= .55;
      }
      const lump = p[tiled(x * 5 + 40, y * 8)];
      const green = t > .5 + Math.sin(x * .33 + a) * .05 + Math.sin(x * .9) * .025 + (g - .5) * .1 + (u > .1 ? .03 : 0);
      let ink = green ? JUNGLE[cap(Math.round(shade + 1 + (lump > .68 ? -1 : lump < .3 ? .9 : 0)), 0, 5)] : ASH[cap(Math.round(shade + (lump > .75 ? -.7 : lump < .25 ? .6 : 0)), 0, 4)];
      const run = x - (mid + (flow + Math.sin((y - top) * .23 + b) * .05) * west), far = y - top;
      if (far > 1 && far < long && Math.abs(run) < 1.7 - far / long * 1.1) ink = Math.abs(run) < .6 && far < long * .62 ? LAVA[1] : LAVA[far > long * .72 ? 3 : 2];
      if (x === Math.ceil(mid - west) || x + 1 > mid + east) ink = INK;
      put(x, y, ink);
    }
  }
  for (let x = Math.ceil(mid - mouth); x <= mid + mouth; x++) {  // into the crater
    const u = (x - mid) / mouth, deep = 2.6 * Math.sqrt(Math.max(0, 1 - u * u));
    put(x, Math.round(top - deep * .8), INK), put(x, Math.round(top - deep * .8) + 1, ASH[2]);
    for (let y = Math.round(top - deep * .8) + 2; y < top + deep * .75; y++) put(x, y, LAVA[y > top ? 1 : 2]);
    if (Math.abs(u) < .5) put(x, top + 1, LAVA[0]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid(x, y) && y < base - 6 && (solid(x, y + 1) && y < top + 6)) put(x, y, INK);
  return done();
}

// A rock that stands straight up out of the sea, with streaks down its walls and green on top that hangs over the edge.
export function rock(r, wide, high, f) {
  const W = wide + 6, H = high + 10, {put, done, solid} = easel(W, H, f), mid = W / 2, base = H - 8, top = 2, dome = wide * (.45 + r() * .25), a = r() * 6, b = r() * 6;
  const half = y => { const v = y - top, t = v / (base - top), round = v < dome ? Math.sqrt(1 - ((dome - v) / dome) ** 2) : 1; return wide / 2 * round * (.86 + .1 * Math.sin(t * 5 + a) + .05 * Math.sin(t * 13 + b)) * (t > .93 ? .9 : 1); };
  const drop = Array.from({length: W}, (_, x) => .3 + .12 * Math.sin(x * .7 + a) + .13 * Math.sin(x * 1.9 + b) + r() * .16), streak = Array.from({length: W}, () => r());
  for (let y = top; y < H; y++) {
    const w = half(Math.min(y, base)), lean = Math.round(Math.sin(y * .08 + b) * 1.2);
    for (let x = Math.ceil(mid - w); x <= mid + w; x++) {
      const u = (x - mid) / (w || 1), t = (y - top) / (base - top), g = BAYER[(y & 3) * 4 + (x & 3)], X = cap(x + lean, 0, W - 1);
      if (y > base + 4 * Math.sqrt(Math.max(0, 1 - u * u))) continue;
      let shade = 1.3 + u * 1.7 + (g - .5) * .5 + (streak[X] > .72 ? 1.1 : streak[X] < .2 ? -.7 : 0), ink = STONE[cap(Math.round(shade), 0, 4)];
      if (t < drop[X] || (t > .5 && t < .9 && streak[X] > .5 && Math.sin(y * .8 + X * 2.3) > .86)) ink = JUNGLE[cap(Math.round(1.4 + u * 1.5 + (Math.sin(x * 2.1) * Math.sin(y * 1.7) > .25 ? -1 : 0) + (t > drop[X] - .06 ? 1.6 : 0)), 0, 5)];
      else if (t < drop[X] + .05) ink = STONE[4];
      if (y > base + 1) ink = STONE[3 + +(u > 0)];
      if (x === Math.ceil(mid - w) || x + 1 > mid + w || y === top) ink = INK;
      put(x, y, ink);
    }
  }
  return done();
}

// ---------- the piers ----------

const PLANK = ['#b3824d', '#8d5f38', '#d2a56b'], POST = '#3d2622';
export const DECK = 5, STAGE_AT = .75, HALF = [.34, .85];  // how high they are above the water, how long the landing stage at the end is, and half of how wide a pier is before it and there
// Draws them straight onto the picture.
export function decks(c, {piers, at, field, rise, edge}) {
  for (const {from, to, way} of piers) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), side = [-way[1], way[0]], spots = [];
    const spot = (d, w) => { const [u, v] = at(from[0] + way[0] * d + side[0] * w, from[1] + way[1] * d + side[1] * w); return [Math.round(u), v]; };
    const high = d => Math.max(DECK, field(rise, ...spot(d, 0)) + 1);
    const put = (d, w, z, ink, tall = 1) => { const [u, v] = spot(d, w); c.globalAlpha = edge(u, v), c.fillStyle = ink, c.fillRect(u, Math.round(v - z), 2, tall); };
    const half = d => HALF[+(d > long - STAGE_AT)];  // it ends in a landing stage across
    for (let d = 0; d <= long; d += .05) for (let w = -half(d); w <= half(d); w += .05) put(d, w, -2, 'rgba(18,42,62,.5)');  // its shadow on the water
    for (let d = .3; d <= long; d += .8) for (const s of [-1, 1]) for (const w of new Set([half(d) * s])) put(d, w, high(d), POST, DECK + 2);
    for (const s of [-1, 1]) put(long - .02, .84 * s, high(long), POST, DECK + 2);
    for (let d = 0; d <= long; d += .035) for (let w = -half(d); w <= half(d); w += .04) spots.push([d, w]);
    for (const [d, w] of spots) put(d, w, high(d), Math.abs(w) > half(d) - .06 ? PLANK[2] : PLANK[+(Math.floor(d / .16) % 2 === 0)], 1);
    for (const w of [-.8, .8]) put(long - .06, w, high(long) + 3, POST, 3);
  }
  c.globalAlpha = 1;
}

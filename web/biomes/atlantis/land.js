// The sea floor: where its cities are and what they stand on, how it lies, and how it's painted, down to the glass tunnels between the towers.
import {BAYER, hills, patches, pen, rgb, rng, sheetOf, tiled} from '../../ground.js';
import {mountain} from '../../mountain.js';
import {dome, pipe, tunnel} from './glass.js';

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), ease = t => { const v = clamp(t); return v * v * (3 - 2 * v); };

// ---------- the plan of a city ----------

// Two straight tunnels cross under a garden dome and a third goes round them with eight corners. The towers crowd between, the nearest to the middle first.
const RING = 8.7;
export const towns = {across: 60, down: 40, gap: 10, level: [14, 14], plan(key, r, LOTS) {
  const line = (x, y) => Array.from({length: 293}, (_, n) => { const t = (n - 146) * .16; return [x * t, y * t]; }), c = RING * Math.tan(Math.PI / 8);
  const corners = [[c, RING], [-c, RING], [-RING, c], [-RING, -c], [-c, -RING], [c, -RING], [RING, -c], [RING, c]], round = corners.flatMap(([x, y], k) => {
    const [u, v] = corners[(k + 1) % 8], many = Math.round(Math.hypot(u - x, v - y) / .16);
    return Array.from({length: many}, (_, n) => [x + (u - x) * n / many, y + (v - y) * n / many]);
  });
  const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])), spots = [], lots = [];
  for (let x = -17; x <= 17; x += .55) for (let y = -17; y <= 17; y += .55) { const at = [x + r() * .5, y + r() * .5]; spots.push({at, d: Math.hypot(...at) + r() * 1.5}); }
  for (const {at} of spots.sort((p, q) => p.d - q.d)) {
    if (lots.length === LOTS) break;
    const middle = Math.hypot(...at) < 5 ? 2.5 : 2;  // room for the dome
    if (Math.min(Math.abs(at[0]), Math.abs(at[1])) > middle && !lots.some(o => apart(o, at) < 3.2 + (at[0] + at[1]) % .5) && !round.some(o => apart(o, at) < 2.05)) lots.push(at);
  }
  return {streets: [line(1, 0), line(0, 1), round], lots};
}};

// ---------- how it lies ----------

const EDGE = .5, STEP = 1.15, FALL = 8, STEPS = 3, DEEP = 26;  // the terraces a city stands on: how far past its room the first ends, how wide and high each is, and how much lower the floor is out there
// How far a spot is outside the nearest city's top terrace, and which city that is.
const outside = levels => (x, y) => {
  let best = 99, at = null;
  for (const l of levels) { const d = Math.hypot(x - l[0], y - l[1]) - l[2] - EDGE; if (d < best) best = d, at = l; }
  return [best, at];
};
export const land = {
  shape(g, {rise, pond, green, clear, mean}, {levels, rail}) {
    const {cells, X, Y} = g, dune = hills('dunes', 5), crest = hills('crests', 9), where = hills('where the rock is', 15), gash = hills('trenches', 13), tone = hills('silt', 6), town = outside(levels), far = new Float32Array(cells), own = new Array(cells);
    for (let k = 0; k < cells; k++) {
      const x = X[k], y = Y[k], [d, l] = town(x, y), free = ease((Math.min(clear[k], d) - 1.5) / 5), line = 1 - Math.abs(crest(x, y) - .5) * 2, rock = clamp((line - .8) * 5) * ease((where(x, y) - .4) * 6) * free, cut = ease(1 - Math.abs(gash(x, y) - .5) * 10) * ease((.62 - where(x, y)) * 6) * free;
      far[k] = d, own[k] = l;
      rise[k] = mean(x, y) - DEEP * ease(d / 3) + (Math.sin((x * .9 + y * .4) * 1.3 + dune(x, y) * 8) * 3.4 + (dune(x, y) - .5) * 22) * free + rock * 46 - cut * 46;
      pond[k] = -9 + rock * 5;  // how much of it is bare rock
      green[k] = 3.5 + tone(x, y) * 2.6 - .8 + 3.6 * Math.exp(-Math.max(0, d) / 4.4) - cut * 5.5 - .9 * ease((d - 8) / 14);  // how light it is: by the towns their lamps shine on it
    }
    return () => {  // once the cities are level, their terraces go down evenly, but not where a train stops. The steps are painted on
      const by = rail.stops.flatMap(s => [-24, -18, -12, -6, 0, 6, 12, 18, 24].map(n => rail.line[(Math.round(s.at / rail.step) + n + rail.line.length) % rail.line.length]));
      for (let k = 0; k < cells; k++) {
        const d = far[k], l = own[k];
        if (d <= 0 || d > STEP * STEPS + 2 || !l) continue;
        const stop = by.reduce((m, p) => Math.min(m, Math.hypot(p[0] - X[k], p[1] - Y[k])), 99), low = l[3] - FALL * Math.min(STEPS, d / STEP), t = ease((d - STEP * STEPS) / 2);
        rise[k] += (low + (Math.min(rise[k], low) - low) * t - rise[k]) * ease((stop - 1.6) / 1.2) * (t < 1 ? 1 : 0);
      }
      const r = rng('vents');
      return {vents: Array.from({length: 70}, () => [r(), r()])};
    };
  },
  shore: false, lift: 6, aloft: 24, sunk: 0, cut: false, river: false, fields: false, bores: null, bare: () => () => -9,
  tree: r => r() < .6 ? 'atl-lamp' : r() < .7 ? 'atl-planter' : 'atl-statue',
};
// Where hot water comes up, as [x, y, height, how it looks], clear of all that's built.
export const vents = ({vents: all = [], W, H, tile, field, clear, rise, pond, edge}) => all.map(([a, b], n) => [a * W, b * H, n]).filter(([u, v]) => field(clear, u, v) > 2.6 && edge(u, v) > .4 && field(pond, u, v) < -6)
  .slice(0, 22).map(([u, v, n]) => [...tile(u, v), field(rise, u, v), n % 2]);

// ---------- how it's painted ----------

const SILT = [0x0a1f26, 0x0f3036, 0x174549, 0x215d5d, 0x2e7670, 0x429086, 0x5daa9a, 0x80c3ae, 0xa8d9bf, 0xd0ecd2].map(rgb), ROCK = [0x0c1f27, 0x15323a, 0x22494f, 0x356566, 0x51857f].map(rgb);
const spots = patches();
const pick = (deep, tint, i, v, b) => {
  const rock = (deep + 9) / 5;
  if (rock > .3 + b * .3) return SILT.length + clamp(Math.floor(tint * .45 + rock * 1.3 - .7 + b), 0, 4);
  const web = Math.abs(spots[tiled(i * 2 + (v >> 1), v * 4)] - .5) < .035 && tint > 3.4 ? .9 : 0;  // the light that ripples over the floor
  return clamp(Math.floor(tint + web + b * .9), 0, SILT.length - 1);
};
const cities = ({streets, yards}) => {
  const all = new Map(streets.map(s => [s.key, {key: s.key, x: s.mid[0], y: s.mid[1], r: s.until - 1.9 + 3 + EDGE}]));
  for (const y of yards) if (y.key === null) all.set(null, {key: null, x: y[0], y: y[1], r: 6 + EDGE});
  return [...all.values()];
};
// What each city stands on: slabs in rings round its middle, brass along the edge of every terrace, and further out what's left of the old city's wall.
function* terraces(land, take, {asleep, awake, dirt, grain}) {
  const {W, H, dot, tile, awake: lively} = land, flat = take(Uint8Array, W * H), worn = hills('worn', 1.7);
  for (const {key, x, y, r} of cities(land)) {
    const inks = key === null || lively.has(key) ? awake : asleep, all = r + STEP * STEPS + 3, [u, v] = dot(x, y), a = Math.ceil(all * 22.7);
    for (let j = Math.max(0, v - (a >> 1)); j < Math.min(H, v + (a >> 1)); j++) for (let i = Math.max(0, u - a); i < Math.min(W, u + a); i++) {
      const [p, q] = tile(i, j), e = p - x, f = q - y, d = Math.hypot(e, f), out = d - r, k = j * W + i;
      if (out > STEP * STEPS) {  // the old wall, of which only parts still stand
        const m = out - STEP * STEPS - 1.5;
        if (Math.abs(m) < .42 && worn(p, q) + grain(i, j) * .14 > .54) flat[k] = dirt;
        continue;
      }
      const turn = Math.atan2(f, e) / Math.PI * 8 + 16, front = (e + f) / d;
      if (out <= 0) {  // a floor laid like the rays of a sun, light and dark by turns
        const rays = (Math.floor(turn) + Math.floor(d / 2.1)) % 2, joint = Math.min(d % 2.1, Math.abs((turn + .5) % 1 - .5) * d * .39) < .055;
        flat[k] = out > -.17 ? inks.curb : out > -.62 && out < -.5 ? inks.line : joint ? inks.pave[0] : inks.pave[+(rays * .5 + worn(p * 1.4, q * 1.4) * .7 > grain(i, j) * .5 + .4)];
        continue;
      }
      const step = out % STEP / STEP, last = out > STEP * (STEPS - 1), wall = front > -.7 ? .46 : .8, along = turn * d * .39 % 1.9;  // each terrace: its floor, and then the wall that goes down to the next, here and there with a lit arch
      flat[k] = step < wall - .08 ? inks.pave[+(worn(p, q) > grain(i, j) * .6 + .2)] : step < wall ? last ? inks.line : inks.pave[1] : step > .93 ? asleep.road : front > -.4 && step > wall + .14 && along > .8 && along < 1.04 ? inks.road : along % .95 < .07 ? inks.pave[1] : front > -.7 ? asleep.pave[1] : asleep.pave[0];
    }
    yield;
  }
  return flat;
}
// Its tunnels, painted on it once the ground is there: along the streets, and from each building to the nearest of them.
function tunnels(c, land) {
  const {streets, awake, lots, dot, high, edge} = land, by = new Map();
  for (const s of streets) (by.get(s.key) ?? by.set(s.key, []).get(s.key)).push(s);
  const lay = (a, b, z, r, lively) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .2) return; const p = pipe([...a, 0], [...b, 0], r, tunnel(lively)), [u, v] = dot(...a); c.globalAlpha = edge(u, v), c.drawImage(p.img, u - p.ax, v - z - p.ay); };
  const hub = (x, y, z, r, lively) => { const p = dome(r, lively, x), [u, v] = dot(x, y); c.globalAlpha = edge(u, v), c.drawImage(p.img, u - p.ax, v - z - p.ay); };
  for (const [key, all] of by) {
    const lively = awake.has(key), [x, y] = all[0].mid, z = high(x, y) + 5, until = all[0].until, mine = lots.filter(l => l.key === key).map(l => [l.x + 1.5, l.y + 1.5]), knots = [], lines = [];
    for (const s of all) {  // straight runs of points, from one corner to the next
      const p = s.points.filter(([a, b]) => Math.hypot(a - x, b - y) < until + .9);
      let from = 0;
      for (let n = 1; n < p.length; n++) {
        const next = p[n + 1], here = [p[n][0] - p[n - 1][0], p[n][1] - p[n - 1][1]], on = next && [next[0] - p[n][0], next[1] - p[n][1]];
        if (on && Math.abs(here[0] * on[1] - here[1] * on[0]) < .002 && Math.hypot(...on) < .5) continue;
        if (Math.hypot(...here) < .5 && n - from > 4) lines.push([p[from], p[n]]), knots.push(p[from], p[n]);
        from = on && Math.hypot(...on) < .5 ? n : n + 1;
      }
    }
    for (const at of mine) {  // straight along x or y, past no other building
      let best = null;
      for (const [a, b] of lines) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const long = [b[0] - a[0], b[1] - a[1]], cross = u * long[1] - v * long[0];
        if (Math.abs(cross) < 1e-6) continue;
        const e = a[0] - at[0], f = a[1] - at[1], d = (e * long[1] - f * long[0]) / cross, t = (e * v - f * u) / cross;
        if (d < 1 || t < .02 || t > .98 || d > (best?.d ?? 9)) continue;
        if (mine.some(o => o !== at && Math.abs((o[0] - at[0]) * v - (o[1] - at[1]) * u) < 1.7 && (o[0] - at[0]) * u + (o[1] - at[1]) * v > 0 && (o[0] - at[0]) * u + (o[1] - at[1]) * v < d)) continue;
        best = {d, to: [at[0] + u * d, at[1] + v * d]};
      }
      if (best) lines.push([at, best.to]), lines.at(-1).thin = true;
    }
    const front = l => Math.min(l[0][0] + l[0][1], l[1][0] + l[1][1]);
    for (const l of lines.sort((p, q) => !!q.thin - !!p.thin || front(p) - front(q))) {
      const [a, b] = l[0][0] - l[0][1] <= l[1][0] - l[1][1] ? l : [l[1], l[0]];
      lay(a, b, z, l.thin ? .27 : .36, lively);
    }
    for (const [u, v] of knots.sort((p, q) => p[0] + p[1] - q[0] - q[1])) hub(u, v, z - 5, .5, lively);
    if (all.length > 1) hub(x, y, z - 5, 1.35, lively);
  }
  c.globalAlpha = 1;
}
// What stands out there: kelp in woods, coral by the towns, rocks, ridges, and what sank or was here before.
const pickOf = (r, list) => list[Math.floor(r() * list.length)];
const PEAK = {lit: [0x47807a, 0x35686a, 0x275257].map(rgb), shaded: [0x18383f, 0x122c33, 0x0e2329].map(rgb), white: [0x5f9a8e, 0x47807a].map(rgb), blue: [0x2a575a, 0x1f454b].map(rgb), foot: [0x2e7670, 0x215d5d].map(rgb)};
export const peak = PEAK;
function* scatter(land, hidden, plain) {
  const {W, H, tile, at, edge, rim, field, rise, clear, pond} = land, r = rng('weeds'), woods = hills('kelp', 8), reef = hills('reef', 4), all = [], taken = [], built = cities(land);
  const put = (u, v, name, room = 0) => {
    const z = field(rise, u, v);
    if (edge(u, v) < .12 || taken.some(t => Math.abs(t[0] - u) < t[2] + room && Math.abs(t[1] - v) < (t[2] + room) * .55) || hidden(u, v, Math.round(v - z) - 2)) return false;
    if (room) taken.push([u, v, room]);
    return all.push([u, v, name, z]), true;
  };
  for (const [x, y, , n] of vents(land)) put(...at(x, y), `atl-vent-${n}`, 26);
  const big = [['atl-colossus', 1, 5, 60], ['atl-temple', 3, 4.4, 74], ['atl-wreck', 2, 4.6, 84], ['atl-ribs', 2, 4.2, 80]];
  for (const [name, many, need, room] of big) for (let n = 0, tries = 0; n < many && tries < 400; tries++) {
    const u = W * (.1 + .8 * r()), v = H * (.12 + .76 * r());
    if (field(clear, u, v) > need && field(clear, u, v) < need + 7 && field(pond, u, v) < -7 && edge(u, v) > .7 && put(u, v, name, room)) n++;
  }
  yield;
  for (const {x, y, r: wide} of cities(land)) {  // columns along what was the old city's wall
    const d = wide + STEP * STEPS + 1.5, many = Math.round(d * 2.6), first = r();
    for (let n = 0; n < many; n++) {
      const a = (n + first) / many * 2 * Math.PI, luck = r();
      if (luck < .42) continue;
      const [u, v] = at(x + Math.cos(a) * d, y + Math.sin(a) * d);
      if (field(clear, u, v) > 1) put(u, v, luck < .72 ? 'atl-column-0' : luck < .9 ? 'atl-column-1' : 'atl-column-2', 9);
    }
  }
  yield;
  for (let py = 0; py < H; py += 12) for (let px = 0; px < W; px += 20) {
    const u = px + r() * 20, v = py + r() * 12, luck = r(), open = field(clear, u, v), hard = (field(pond, u, v) + 9) / 5;
    if (open < 1.5) continue;
    const [x, y] = tile(u, v), wood = woods(x, y), bed = reef(x, y);
    if (built.some(b => Math.hypot(x - b.x, y - b.y) < b.r + STEP * STEPS + .4)) continue;  // nothing grows on what's paved
    if (wood > .58 && hard < .5 && luck < .5) put(u, v, `atl-kelp-${clamp(Math.floor((wood - .58) * 15 + r() * 2.2), 0, 3)}`);
    else if (bed > .6 && open < 7 && luck < .3) put(u, v, pickOf(r, ['atl-coral-0', 'atl-coral-1', 'atl-coral-2', 'atl-coral-3', 'atl-coral-4', 'atl-weed']));
    else if (luck > .965) put(u, v, `atl-rock-${Math.floor(r() * 3)}`);
    else if (luck > .95) put(u, v, `atl-kelp-${Math.floor(r() * 2)}`);
  }
  yield;
  const m = rng('ridge'), range = hills('ridges', 10), peaks = [];
  for (let tries = 0; tries < 900 && peaks.length < 34; tries++) {
    const u = m() * W, v = m() * H, away = rim(u, v), wide = 58 + Math.floor(m() * m() * 90), high = Math.round(wide * (.34 + m() * .2)), [x, y] = tile(u, v);
    if (away < .5 || away > .97 || range(x, y) < .46 || field(clear, u, v) < wide / 20 + 1 || field(clear, u, v - high * 1.4) < 3.4 || field(clear, u, v - high * .7) < 3) continue;
    if (peaks.some(q => Math.abs(q.u - u) < (q.wide + wide) * .6 && Math.abs(q.v - v) < 30) || taken.some(t => Math.abs(t[0] - u) < t[2] + wide && Math.abs(t[1] - v) < 60 && t[1] < v + 10)) continue;
    peaks.push({u, v, wide});
    all.push([u, v, Object.assign(mountain(m, wide, high, plain ? 1 : edge(u, v - high), PEAK), {wide, high}), field(rise, u, v)]);
    yield;
  }
  return all.filter(([u, v, what]) => what.width || !peaks.some(q => Math.abs(q.u - u) < q.wide && v < q.v + 8 && v > q.v - q.wide * 1.1));
}
// Light on the floor, in rings with dithered edges, twice as wide as high.
const pools = new Map();
function pool(r, ink) {
  const id = `${r} ${ink}`, w = Math.ceil(r / 2) * 2, h = w / 2;
  if (pools.has(id)) return pools.get(id);
  const small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), out = sheetOf(w * 2, h * 2), k = pen(out);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.min(5, Math.floor((1 - Math.hypot((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1)) * 5 + BAYER[(y & 3) * 4 + (x & 3)] * .9));
    if (v > 0) image.data.set([...rgb(ink), 26 * v], (y * w + x) * 4);
  }
  c.putImageData(image, 0, 0), k.imageSmoothingEnabled = false, k.drawImage(small, 0, 0, w * 2, h * 2), pools.set(id, out);
  return out;
}
// What the windows throw round the foot of every tower, before the tunnels are laid over it.
function over(c, land) {
  const {lots, dot, high, awake} = land;
  c.globalCompositeOperation = 'lighter';
  for (const {key, x, y} of cities(land)) if (key === null || awake.has(key)) {  // all the lamps together, over the middle of each city
    const [u, v] = dot(x, y), p = pool(300, 0x2c8f84);
    c.drawImage(p, u - p.width / 2, v - high(x, y) - p.height / 2);
  }
  for (const l of lots) if (l.key === null || awake.has(l.key)) {
    const [u, v] = dot(l.x + 1.5, l.y + 1.5), z = high(l.x + 1.5, l.y + 1.5), tall = l.up > 20, p = pool(tall ? 58 : 44, tall ? 0xc89a48 : 0x4aa89a);
    c.drawImage(p, u - p.width / 2, v - z - p.height / 2);
  }
  c.globalCompositeOperation = 'source-over';
  tunnels(c, land);
}
// The railway's bed, under the glass that map.js lays over it: a deck of iron with two brass rails, a gold rib round it every tile, and iron legs down to the floor.
const LEG = 20;  // points of the line from one leg to the next
function* railway(land, {spot, glow, pack, grain}) {
  const {line, run, bored, over: beside, field, natural} = land, N = line.length, [dark, deck, plate, brass, gold, pale, leg, edge] = [0x0a171d, 0x142b35, 0x1f424b, 0x7f5421, 0xb57f2f, 0xe2b04e, 0x1d3a42, 0x3b6a6a].map(h => pack(rgb(h)));
  const foot = (n, side, w, ink, lit) => {
    const [u, v] = beside(n % N, side), x = Math.round(u), top = Math.round(v - run[n % N]), low = Math.round(v - Math.min(run[n % N], natural[n % N])), f = field(glow, u, v);
    for (let y = top; y <= low; y++) for (let i = 0; i < w; i++) spot(x + i, y, i ? ink : lit, f);
    return [x, top, low, f];
  };
  for (let n = 10; n < N; n += LEG) {  // pairs of legs with a cross between them
    if (bored[n] || run[n] - natural[n] < 5) continue;
    const [a, b] = [foot(n, -.34, 2, dark, leg), foot(n, .34, 3, leg, edge)], tall = Math.min(a[2] - a[1], b[2] - b[1]);
    for (let y = 6; y < tall; y++) { const t = Math.abs(y / 9 % 2 - 1), x = Math.round(a[0] + (b[0] - a[0]) * t), top = a[1] + (b[1] - a[1]) * t; spot(x, Math.round(top + y), leg, a[3]); }
    for (const q of [a, b]) for (let i = -2; i < 5; i++) spot(q[0] + i, q[2] + 1, edge, q[3]), spot(q[0] + i, q[2] + 2, dark, q[3]);
  }
  yield;
  for (let n = 0; n < N; n += .34) {
    const m = Math.floor(n), t = n - m, next = (m + 1) % N;
    if (bored[m]) continue;
    const rib = m % 6 === 0;
    for (let side = -.5; side <= .5; side += .035) {
      const [u1, v1] = beside(m, side), [u2, v2] = beside(next, side), u = u1 + (u2 - u1) * t, v = v1 + (v2 - v1) * t, sag = Math.round(3.4 * (1 - 4 * side * side)), y = Math.round(v - run[m] - (run[next] - run[m]) * t), a = Math.abs(side), f = field(glow, u, v), x = Math.round(u);
      if (a > .44 || rib) { spot(x, y + sag - (a > .44 ? 1 : 0), a > .44 ? gold : brass, f), spot(x, y + sag + 1, dark, f); continue; }
      spot(x, y, a > .16 && a < .23 ? pale : grain(x, y) > .7 ? plate : deck, f);
      spot(x, y + sag + 1, dark, f);
    }
    if (m % 256 === 0 && t < .34) yield;
  }
}
export const paint = {
  inks: [...SILT, ...ROCK], pick, quick: null, coarse: (deep, tint) => clamp(Math.floor(tint), 0, SILT.length - 1),
  grass: SILT.slice(2, 6), water: SILT.slice(1, 4), crops: [[SILT[2], SILT[3]], [SILT[3], SILT[4]], [ROCK[1], ROCK[2]], [SILT[4], SILT[5]]],
  paving: [[0x15292f, 0x1b343a, 0x4a3b24, 0x0b1a20, 0x2c5a5a], [0x22464c, 0x30605f, 0xc08a3a, 0xf0b04a, 0x7fd8c4]], dirt: 0x3f6f6c,
  rails: {sleeper: 0x7f5421, rail: 0xe2b04e, cope: 0xb57f2f, ballast: [0x183038, 0x24454d]}, bridge: {stone: [0x376169, 0x24454d, 0x183038], dim: [0x12262d, 0x0f2027]},
  scatter, grows: ['atl-kelp-0', 'atl-kelp-1', 'atl-kelp-2', 'atl-kelp-3', 'atl-coral-0', 'atl-coral-1', 'atl-coral-2', 'atl-coral-3', 'atl-coral-4', 'atl-weed', 'atl-rock-0', 'atl-rock-1', 'atl-rock-2', 'atl-vent-0', 'atl-vent-1', 'atl-column-0', 'atl-column-1', 'atl-column-2', 'atl-temple', 'atl-colossus', 'atl-wreck', 'atl-ribs'],
  over, streets: terraces, lamps: false, railway,
};

// The cities on the map: what each one looks like for the chats it has, and where it is.
import {biome, named} from './biomes.js';
import {SQUARE, YARD, paving, roads, until} from './chart.js';
import {top} from './city.js';
import {rng} from './ground.js';
import {kindsOf} from './kinds.js';
import {dice, far, toPx, toTile} from './dice.js';

export {far, toPx, toTile};
const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const LOTS = 46;

// ---------- one city ----------

// Where a city's streets and building plots are, from its middle out. It only depends on the repo, the biome and what kind of city it is, so one that grows gets more of the same,
// and on how large it is, where the biome says how that follows from its chats: smoothly, or in steps.
const plans = new Map();
function plan(key, land, kind, size) {
  const id = `${land} ${kind ?? ''} ${size ?? ''} ${key}`, own = biome(land, kind).towns.plan;
  if (plans.has(id)) return plans.get(id);
  if (own) return plans.set(id, own(key, rng(`plan ${key}`), LOTS, size)).get(id);
  const r = rng(`plan ${key}`), streets = [], first = r() * Math.PI;
  const wave = () => {
    const p = r() * 6, q = r() * 6, m = .9 + r() * 1.3;
    return t => (Math.sin(t * .24 + p) - Math.sin(p)) * m + (Math.sin(t * .57 + q) - Math.sin(q)) * m * .45;
  };
  for (const turn of [first, first + 1.05 + r()]) {  // two main streets that cross in the middle
    const bend = wave(), c = Math.cos(turn), s = Math.sin(turn), line = [];
    for (let t = -22; t <= 22; t += .16) line.push([c * t - s * bend(t), s * t + c * bend(t)]);
    streets.push(line);
  }
  const ring = [], p = r() * 6, q = r() * 6;
  for (let t = 0; t <= 6.29; t += .02) {
    const d = 8.3 + Math.sin(t * 2 + p) * 1.1 + Math.sin(t * 3 + q) * .7;
    ring.push([Math.cos(t) * d, Math.sin(t) * d]);
  }
  streets.push(ring);

  const road = streets.flat(), spots = [], lots = [];
  for (let x = -16; x <= 16; x += .7) for (let y = -16; y <= 16; y += .7) {
    const at = [x + r() * .6, y + r() * .6];
    spots.push({at, d: Math.hypot(...at) * (1 + (r() - .5) * .24) + r() * .8});
  }
  for (const {at} of spots.sort((m, n) => m.d - n.d)) {
    if (lots.length === LOTS) break;
    const room = 3.1 + r() * .5;
    if (!lots.some(o => apart(o, at) < room) && !road.some(o => apart(o, at) < 2.05)) lots.push(at);
  }
  plans.set(id, {streets, lots});
  return plans.get(id);
}

// The city for `k` chats: `used` is its buildings, `hut` the plot of its own data center, `ext` how far out it reaches and `level` how high it lies.
// `box` is the room it takes on the page, from its middle. Subagents make no difference. A plot is `rise` pixels above the city's level, or below it.
function raise({key, k}, land, kind) {
  const {towns: {level: [least, span], grown, hut: own}, city: {one, low}} = biome(land, kind), size = grown?.(k), {streets, lots, ext, up: high = 60} = plan(key, land, kind, size), n = k === 1 ? 5 : Math.min(LOTS, Math.round(4 + k * 2.3)), towers = k === 1 ? 1 : Math.round(k * 1.4), most = Math.min(7, 2 + k * .62);
  const hut = !own ? null : lots.slice(0, 5).reduce((p, q) => q[0] + q[1] > p[0] + p[1] ? q : p);  // rather at the front, with nothing tall before it
  const hides = ([x, y]) => { if (!hut) return false; const u = x - hut[0], v = y - hut[1]; return Math.abs(u - v) < 5.6 && u + v > 0 && u + v < 14; };
  let built = 0;
  const used = lots.filter(q => q !== hut).slice(0, n).map(([x, y, rise = 0], i) => {
    const u = dice(`${key} plot ${i}`), m = hides([x, y]) || built === towers ? Math.max(i, towers) : built++;
    if (m >= towers) return {x, y, rise, tall: 0, name: low[Math.min(low.length - 1, Math.floor(u * 3) + (m > n * .7 ? 2 : 0) + (u * 7 % 1 < .3 ? 1 : 0))]};
    return {x, y, rise, tall: Math.max(1, Math.min(7, Math.round(most * (1 - m / towers * .6) * (.72 + u * .5)))), style: one[Math.floor(dice(`${key} style ${m}`) * one.length)]};
  });
  const plots = [...used, ...hut ? [{x: hut[0], y: hut[1], rise: hut[2] ?? 0, up: 96}] : []], level = least + Math.round(dice(`${key} level`) * span),
     box = [1e9, 1e9, -1e9, -1e9];
  for (const q of plots) {
    const [sx, sy] = toPx(q.x, q.y), up = q.up ??= q.tall ? 30 + q.tall * 11 + top(q.style) : 34;  // kept, for what a biome puts over them
    [sx - 50, sy - up - level - q.rise].forEach((v, i) => { box[i] = Math.min(box[i], v); });
    [sx + 50, sy + 26 - level - q.rise].forEach((v, i) => { box[i + 2] = Math.max(box[i + 2], v); });
  }
  // A plan that says how far it reaches is as large as that, whatever stands in it: then nothing round it moves because of another chat.
  if (ext) return {used, hut, plots, streets, ext, size, set: true, level, box: [-ext * 22.7, -Math.max(high, ext * 11.4) - level, ext * 22.7, ext * 11.4 + 8 - level]};
  return {used, hut, plots, streets, ext: Math.max(...plots.map(b => Math.hypot(b.x, b.y))), size, level, box};
}

// ---------- where they are ----------

const SIGN = 92;  // room above a city for its name
const CENTER = {key: null, wide: 126, high: 126, off: [0, -50], ext: 4};  // the data center takes its place like a city does
const mid = c => [c.sx - c.off[0], c.sy - c.off[1]];
// How near two of them are to each other, on the page or on the ground, whichever is less: at 1 they touch.
function near(p, q) {
  const seen = (Math.abs((p.sx - q.sx) / (p.wide + q.wide)) ** 2.6 + Math.abs((p.sy - q.sy) / (p.high + q.high)) ** 2.6) ** (1 / 2.6);
  return Math.min(seen, far(toTile(...mid(p)), toTile(...mid(q))) / (p.ext + q.ext + 5 + (p.gap ?? 0) / 2 + (q.gap ?? 0) / 2)) || .01;
}
// Pushes apart whatever is nearer than `least`. True if anything was.
function part(all, least = 1) {
  let moved = false;
  for (const [i, p] of all.entries()) for (const q of all.slice(0, i)) {
    const d = near(p, q);
    if (d >= least) continue;
    const push = (least / d - 1) * .5 + .002, u = (p.sx - q.sx || 1) * push * .5, v = (p.sy - q.sy || 1) * push * .5;
    p.sx += u, p.sy += v, q.sx -= u, q.sy -= v;
    moved = true;
  }
  return moved;
}
const edges = all => [Math.min(...all.map(c => c.sx - c.wide)), Math.min(...all.map(c => c.sy - c.high)), Math.max(...all.map(c => c.sx + c.wide)), Math.max(...all.map(c => c.sy + c.high))];
const area = all => { const [l, t, r, b] = edges(all); return (r - l) * (b - t); };

// A map from scratch: a spiral that's pulled together until the cities touch, so nothing lines up.
function fresh(cities) {
  const all = cities.map((c, i) => {
    const a = i * 2.39996 + .6 + dice(`${c.key} turn`) * .7, d = 215 * Math.sqrt(i ? i + .4 : 0) * (.9 + dice(`${c.key} way`) * .3);
    return {...c, sx: Math.cos(a) * d * 1.3, sy: Math.sin(a) * d};
  });
  for (let n = 0; n < 420; n++) {
    if (n < 300) for (const c of all) c.sx *= .994, c.sy *= .991;
    part(all);
  }
  // The data center goes along the bottom, wherever it makes the map grow the least, and clear of the buttons in the corner.
  const [l, , r, b] = edges(all), most = Math.max(l + CENTER.wide, Math.min(r - CENTER.wide, l + (r - l) * .66));
  let best = null;
  for (let sx = l + CENTER.wide; sx <= most; sx += 20) {
    const dc = {...CENTER, sx, sy: b - CENTER.high};
    while (all.some(c => near(dc, c) < 1)) dc.sy += 8;
    const cost = dc.sy + Math.abs(sx - (l + r) / 2) * .12;
    if (!best || cost < best.cost) best = {dc, cost};
  }
  return [...all, best.dc];
}

// The map as it was, with new cities on the free spots nearest the middle. A city that has grown pushes aside what it would run into,
// and as they may come a bit nearer than on a new map, that doesn't go on to the cities behind it.
function carryOn(cities, had) {
  const place = (c, [mx, my]) => ({...c, sx: mx + c.off[0], sy: my + c.off[1]}), all = [...cities.filter(c => had.at[c.key]).map(c => place(c, had.at[c.key])), place(CENTER, had.center)];
  const middle = all.slice(0, -1).reduce(([u, v], c, _, {length}) => [u + c.sx / length, v + c.sy / length], [0, 0]);
  for (const c of cities.filter(c => !had.at[c.key])) {
    const free = d => [...Array(24)].map((_, k) => (k + dice(`${c.key} turn`)) * Math.PI / 12).map(a => ({...c, sx: middle[0] + Math.cos(a) * d * 1.3, sy: middle[1] + Math.sin(a) * d})).find(p => all.every(q => near(p, q) >= 1));
    let d = 0, spot;
    while (!(spot = free(d))) d += 16;
    all.push(spot);
  }
  for (let n = 0; n < 600 && part(all, .9); n++);
  return all;
}

// Cities next to each other can't lie at very different heights, or there would be a cliff between them: they come together until the land from the paving
// of one to that of the other is no steeper than `STEEP`, in pixels per tile. Where hardly any is left between them they're level.
const STEEP = 8, NEXT = 9;  // further apart than `NEXT` tiles, any two heights will do
function even(all) {
  const spots = all.map(c => c.set ? [[c.x, c.y, c.ext]] : c.plots ? [...c.plots.map(q => [c.x + q.x, c.y + q.y, YARD]), ...roads(c).flatMap(line => line.filter((_, n) => n % 6 === 0).map(([x, y]) => paving(c.x + x, c.y + y, [c.x, c.y], until(c))))] : [[c.x, c.y, SQUARE]]);
  const pairs = all.flatMap((p, i) => all.slice(0, i).flatMap((q, j) => {
    if (far([p.x, p.y], [q.x, q.y]) - p.ext - q.ext > NEXT + 8) return [];
    const facing = (all, c) => all.filter(([x, y]) => (x - c.x) ** 2 + (y - c.y) ** 2 < (c.ext + NEXT + 9) ** 2), theirs = facing(spots[j], p);
    let gap = NEXT;
    for (const [x, y, r] of facing(spots[i], q)) for (const [u, v, w] of theirs) gap = Math.min(gap, Math.sqrt((x - u) ** 2 + (y - v) ** 2) - r - w);
    return gap < NEXT ? [[p, q, STEEP * Math.max(0, gap - 1)]] : [];
  }));
  for (let n = 0, moved = true; moved && n < 300; n++) {
    moved = false;
    for (const [p, q, most] of pairs) {
      const over = Math.abs(p.level - q.level) - most, way = Math.sign(p.level - q.level) / 2;
      if (over > .2) p.level -= over * way, q.level += over * way, moved = true;
    }
  }
  for (const c of all) c.level = Math.round(c.level);
}

// Where the cities are, kept between visits by their middles: {at: {key: [x, y]}, center: [x, y]}, in the drawing's pixels.
function saved(name) {
  try { return {at: {}, ...JSON.parse(localStorage.getItem(name))}; } catch { return {at: {}}; }
}
// Every city, `cities` being [{key, k: how many chats}], and the data center: where its middle is as a tile, `x` and `y`, and the room it takes on the page.
// They stay where they were, until the map has become twice as roomy as it has to be.
// How much room there is between them is the biome's to say, and so each biome has places of its own. `kind` is what kind of city it is, where there are several.
export function settle(cities, key) {
  const name = named('map', key), kinds = kindsOf(cities, key);
  const sized = cities.map(c => {
    const kind = kinds.get(c.key), {across, down, gap} = biome(key, kind).towns, made = raise(c, key, kind), [l, t, r, b] = made.box;
    return {key: c.key, k: c.k, ...kind && {kind}, ...made, gap, wide: Math.max((r - l) / 2, 150) + across, high: (b - t + SIGN) / 2 + down, off: [(l + r) / 2, (t - SIGN + b) / 2]};
  });
  const had = saved(name), start = fresh(sized), old = had.center && sized.some(c => had.at[c.key]) ? carryOn(sized, had) : null, placed = old && area(old) <= 2 * area(start) ? old : start;
  const all = placed.filter(c => c.key !== null), dc = placed.find(c => c.key === null);
  localStorage.setItem(name, JSON.stringify({at: Object.fromEntries(all.map(c => [c.key, mid(c)])), center: mid(dc)}));
  for (const c of all) [c.x, c.y] = toTile(...mid(c));
  // The data center is level with the city next to it.
  const next = c => Math.hypot(c.sx - dc.sx, c.sy - dc.sy) - c.wide;
  even(all);
  dc.level = all.reduce((p, q) => next(q) < next(p) ? q : p).level;
  const [mx, my] = mid(dc);
  [dc.x, dc.y] = toTile(mx, my + dc.level);
  even([...all, dc]);
  return {all, dc, edges: edges(placed)};
}

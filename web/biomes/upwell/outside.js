// What stands in the cavern as a cable car's passengers see it, built from flat faces, see kit.js: the rocks that hang and their chains, the crags in the lake, the cable and its gantries,
// the quays, and the lanterns along the streets. Also the streets themselves from right above, and shafts of light.
import {dice} from '../../dice.js';
import {here, kit} from '../../kit.js';
import {MADE, OWN} from '../../skins.js';
import {BRASS, BRONZE, COPPER, DARK, GOLD, LEGS, PALE, STONE, WOOD} from './cars.js';
import {CABLE, PAVING, brink} from './land.js';
import {HUB, RAIL, WIDE, gear} from './plan.js';

const {atan2, cos, floor, hypot, max, min, round, sin, PI} = Math, TAU = 2 * PI, {ROCK, FLAT, PLANK, TIN} = MADE;
export const LAKE = OWN;  // what the lake is made of where there's no ground, see train.js
const CRAG = [90, 130, 120, ROCK], GLOW = [255, 196, 92, FLAT], CYAN = [99, 236, 208, FLAT], COP = [...COPPER, TIN], BOARD = [...WOOD, PLANK];

// How high the houses are that are awake, in tiles, for the lake to mirror: streets() writes it down where each of them stands.
const houses = new WeakMap();
export const STEPS = 24, [LEAST, EACH] = [6, 1];  // how see-through that is, out of 255, from one step to the next, each of half a tile

// ---------- rocks ----------

function hanging({box, face, lathe, bar}, h, n) {
  const SIDES = 40, top = h.z / 16, edge = Array.from({length: SIDES}, (_, k) => { const a = k / SIDES * TAU; let r = h.r; while (r < h.r + 14 && brink(h, h.x + cos(a) * r, h.y + sin(a) * r) < 0) r += .2; return r; });
  const luck = (k, m) => dice(`hang ${n} ${k % SIDES} ${m}`) - .5, LEVELS = [[1.015, .02], [.985, .8], [.82, 1.9], [.58, 2.9], [.3, 3.8], [0, 4.5]];
  const at = (m, k) => { const q = k % SIDES, a = q / SIDES * TAU, [much, deep] = LEVELS[m], r = edge[q] * much * (m > 1 && m < 5 ? 1 + luck(q, m) * .22 : 1); return [h.x + cos(a) * r, h.y + sin(a) * r, top - deep - (m > 0 && m < 5 ? luck(q, m + 9) * .9 : 0)]; };
  for (let m = 1; m < LEVELS.length; m++) for (let k = 0; k < SIDES; k++) face([at(m, k), at(m, k + 1), at(m - 1, k + 1), at(m - 1, k)], CRAG, [h.x, h.y, top]);
  for (let k = 0; k < SIDES; k++) { const rim = (q, much) => { const a = q % SIDES / SIDES * TAU, r = edge[q % SIDES] * much; return [h.x + cos(a) * r, h.y + sin(a) * r, top - .03]; }; face([rim(k, 1.015), rim(k + 1, 1.015), rim(k + 1, .9), rim(k, .9)], CRAG, [h.x, h.y, 0]); }  // its brink
  // Points of rock that hang from it, a few of them with crystals at the end.
  for (let k = 0; k < 26; k++) {
    const q = floor(dice(`drip ${n} ${k}`) * SIDES), m = 1 + k % 3, [x, y, z] = at(m, q), r = 5 + dice(`wide ${n} ${k}`) * 9, long = 14 + dice(`long ${n} ${k}`) * 26, spot = here(x + (h.x - x) * .06, y + (h.y - y) * .06, z + .3), lid = (top - z - .3) * 16 - 2;  // no higher than the rock is thick there
    k % 6 ? lathe(spot, [[0, -long], [r * .45, -long * .5], [r, min(8, lid)]], 6, CRAG) : [[0, 1], [5, .6], [-4, .7]].forEach(([u, much]) => lathe(([a, b, c]) => spot([a + u, b + u * .6, c]), [[0, -30 * much], [3.4 * much, -22 * much], [3, min(14, lid)]], 5, CYAN));
  }
  // The lake goes on below it.
  for (let k = 0; k < SIDES; k++) { const p = q => { const a = q % SIDES / SIDES * TAU, r = edge[q % SIDES] + 1.6; return [h.x + cos(a) * r, h.y + sin(a) * r, -.05]; }; face([[h.x, h.y, -.05], p(k), p(k + 1), [h.x, h.y, -.05]], [14, 66, 60, LAKE], [h.x, h.y, -5]); }
  for (const a of [157, -67].map(a => a * PI / 180)) {  // where the chains are on the map, see map.js
    const spot = here(h.x + cos(a) * (h.r + 1.9), h.y + sin(a) * (h.r + 1.9), top, a);
    box(spot, [-7, 7], [-7, 7], [0, 12], BRASS, GOLD);
    for (let k = 0; k < 26; k++) { const z = 12 + k * 11; for (const e of [-1, 1]) k % 2 ? bar(spot, [e * 2.4, 0, z], [e * 2.4, 0, z + 11], 1, BRASS) : bar(spot, [0, e * 2.4, z], [0, e * 2.4, z + 11], 1, BRONZE); }
  }
}
function crag({lathe}, x, y, {wide, high, seed = ''}, z) {
  const R = wide * .62, steps = 5, rings = [[R * 1.12, -6]];
  for (let n = 0; n < steps; n++) { const r = R * (1 - n / steps * .86) * (.92 + dice(`${seed} ${n}`) * .16); rings.push([r, n / steps * high * 1.9], [r * .82, (n + .82) / steps * high * 1.9]); }
  lathe(here(x, y, z), [...rings, [0, high * 2]], 7, CRAG, dice(seed));
}

// ---------- the cable ----------

const ROPE = .55;
export function railway({mesh, at, high}, {rail: {line, step}, land: {gantries = [], track}}) {
  const {face, box, bar} = kit(mesh), N = line.length, SKIP = 3, spot = (p, a, r) => [p.x - sin(p.way) * cos(a) * r / 16, p.y + cos(p.way) * cos(a) * r / 16, p.z + (CABLE + 1.5 + sin(a) * r) / 16];
  for (let n = 0; n < N; n += SKIP) { const p = at(n * step), q = at(min(n + SKIP, N) * step), from = spot(p, 0, 0); for (let k = 0; k < 4; k++) { const [a, b] = [k / 4 * TAU, (k + 1) / 4 * TAU]; face([spot(p, a, ROPE), spot(q, a, ROPE), spot(q, b, ROPE), spot(p, b, ROPE)], [70, 50, 30, FLAT], from); } }
  for (const {x, y, d, way} of gantries) {
    const ground = max(-2, high(x, y)), top = track(d) - ground + CABLE, s = here(x, y, ground / 16, way);
    for (const e of [-1, 1]) {
      const v = e * LEGS;
      box(s, [-3, 3], [v - 3, v + 3], [-4, 4], STONE, PALE), box(s, [-1.5, 1.5], [v - 1.5, v + 1.5], [4, top + 5], BRASS), box(s, [-1.6, 1.6], [v - 1.6, v + 1.6], [top + 8, top + 12], GLOW), box(s, [-2, 2], [v - 2, v + 2], [top + 12, top + 13.4], BRONZE);
      for (let h = 13; h < top; h += 13) box(s, [-2, 2], [v - 2, v + 2], [h, h + 2], GOLD);
    }
    box(s, [-1.9, 1.9], [-LEGS - 2, LEGS + 2], [top + 4, top + 8], BRASS, GOLD), box(s, [-1, 1], [-1, 1], [top + 1, top + 4], DARK);
    for (let h = 5; h + 26 < top - 16; h += 26) bar(s, [0, -LEGS, h], [0, LEGS, h + 26], .8, BRONZE);
  }
}

// ---------- where they stop ----------

const LINE = 15.7, HALF = 26;
export function platform({mesh, high}, {stop}, {land}) {
  const {box, sheet, bar, lathe} = kit(mesh), [u, v] = stop.along, side = Math.sign(u * stop.dir[1] - v * stop.dir[0]), x = stop.x - stop.dir[0] * .98, y = stop.y - stop.dir[1] * .98, z = land.track(stop.at) / 16, s = here(x, y, z, atan2(v, u)), q = ([a, b, h]) => s([a, b * side, h]);
  box(q, [-HALF, HALF], [-7, 7], [-5, 2.6], STONE, PALE), box(q, [-HALF, HALF], [7, 9], [-5, 3], BRASS, GOLD);
  box(q, [-2.2, 2.2], [-7, -3.4], [3, CABLE + 9], BRASS), box(q, [-1.6, 1.6], [-7, LINE + 1.4], [CABLE + 6, CABLE + 9], BRASS, GOLD), box(q, [-1.2, 1.2], [LINE - 1.2, LINE + 1.2], [CABLE + 2, CABLE + 6], DARK);
  for (const e of [-1, 1]) {
    sheet(q, [[-20, -.8 + e * 7, 15.5], [20, -.8 + e * 7, 15.5], [20, -.8, 19.5], [-20, -.8, 19.5]], 1, COP);
    for (const a of [-16, 16]) bar(q, [a, e * 5 - .8, 2], [a, e * 5 - .8, 16], .8, BRASS);
    lathe(s, [[0, 9.6], [1.4, 11], [1.4, 13], [0, 14.4]].map(([r, h]) => [r, h]), 6, GLOW);
  }
  for (const a of [-11, 11]) box(q, [a - 1.3, a + 1.3], [3, 5.6], [11.6, 15], GLOW), box(q, [a - 4, a + 4], [-5.6, -3.4], [3, 6], BOARD);
}
// Dwarves: broad and short, with a helmet, and a beard down to the belt.
const COATS = [[150, 62, 44], [52, 112, 104], [160, 116, 48], [84, 92, 128]], BEARDS = [[196, 112, 52], [226, 214, 190], [92, 58, 40], [222, 172, 84]];
export function people(seed) {
  const of = (all, k) => all[floor(dice(`${seed} ${k}`) * all.length)], coat = of(COATS, 'coat'), beard = of(BEARDS, 'beard'), SKIN = [224, 168, 128];
  return (u, v, z) => {
    const a = Math.abs(v), b = Math.abs(u);
    if (z > 18) return null;
    if (z < 2) return a > .4 && a < 4 && u < 3.2 && u > -2.4 ? DARK : null;
    if (z < 5) return a > .4 && a < 3.8 && b < 2 ? [70, 56, 50] : null;
    if (z < 12) return a > 4.4 ? a < 6.4 && b < 1.8 ? z < 7 ? SKIN : coat : null : u > 1.8 && u < 3.4 && a < 1 + (z - 4) * .42 && z > 5 ? beard : b > 2.6 ? null : z === 6 ? GOLD : coat;
    if (a > 3.4 || b > 3.2) return z === 15 && a < 4 && b < 3.8 ? BRASS : null;
    if (z < 15) return u > 1.6 ? z === 14 ? a > .8 && a < 2 && u > 2 ? DARK : SKIN : a < .8 && z === 13 ? [206, 140, 104] : beard : z < 14 ? beard : BRASS;
    return hypot(a, b) < 4.4 - (z - 14) * .7 ? z === 15 ? GOLD : BRASS : null;
  };
}
export function lamps({mesh}, all) {
  for (const [x, y, z, wake, way] of all) {
    const {box, lathe} = kit(mesh, wake), s = here(x, y, z / 16, way);
    box(s, [-1.6, 1.6], [-1.6, 1.6], [0, 2], STONE, PALE), box(s, [-.6, .6], [-.6, .6], [2, 14], BRASS), lathe(s, [[1, 14], [2.1, 15], [2.1, 18.6]], 6, GLOW), lathe(s, [[2.6, 18.6], [0, 21.4]], 6, COPPER);
  }
}

export function stand({mesh, outcrops, high, jetty}, map) {
  const {land} = map, k = kit(mesh), all = [];
  (land.hangs ?? []).forEach((h, n) => hanging(k, h, n));
  for (const [x, y, what] of outcrops) crag(k, x, y, what, high(x, y) / 16);
  for (const p of land.piers ?? []) jetty(mesh, p, high(...p.from) / 16);
  for (const c of map.all ?? []) if (land.awake?.has(c.key)) {
    for (const q of c.used ?? []) all.push([c.x + q.x, c.y + q.y, (q.tall ? 34 + q.tall * 11 : 20) / 16]);
    if (c.hut) all.push([c.x + c.hut[0], c.y + c.hut[1], 2.6]);
  }
  houses.set(land, all);
}

// ---------- the streets ----------

export function streets(c, land) {
  const css = h => `#${h.toString(16).padStart(6, '0')}`, slab = (x, y, n) => (floor(x * 1.25) * 7 + floor(y * 1.25) * 13 + n) % 5 < 2, towns = new Map();
  // Flagstones over all of what's been drawn since the last time.
  const square = (x, y, r, [pave, paler, kerb]) => { c.fillStyle = css(kerb), c.fillRect(x - r - .16, y - r - .16, 2 * r + .32, 2 * r + .32); for (let a = -r; a < r; a += .8) for (let b = -r; b < r; b += .8) c.fillStyle = css(slab(x + a, y + b, 0) ? paler : pave), c.fillRect(x + a, y + b, min(.8, r - a), min(.8, r - b)); };
  for (const {x, y, key} of land.lots ?? []) square(x, y, key === null ? 2.2 : 1.9, PAVING[+(key === null || !!land.awake?.has(key))]);
  for (const s of land.streets) (towns.get(s.key) ?? towns.set(s.key, {...s, lines: []}).get(s.key)).lines.push(s.points.filter(p => hypot(p[0] - s.mid[0], p[1] - s.mid[1]) < s.until));
  for (const {mid: [x, y], awake, lines} of towns.values()) {
    const [pave, , kerb, road, line] = PAVING[+!!awake].map(css);
    c.lineCap = 'butt', c.lineJoin = 'round';
    const stroke = (wide, ink, off = 0) => { c.strokeStyle = ink, c.lineWidth = wide; for (const l of lines) { c.beginPath(), l.forEach(([u, v], n) => { const a = l[max(0, n - 1)], b = l[min(l.length - 1, n + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1; c[n ? 'lineTo' : 'moveTo'](u - (b[1] - a[1]) / d * off, v + (b[0] - a[0]) / d * off); }), c.stroke(); } };
    stroke(2 * WIDE + .28, kerb), stroke(2 * WIDE, pave), stroke(.84, road), stroke(.11, line, RAIL), stroke(.11, line, -RAIL);
    for (let a = -HUB; a < HUB; a += .1) for (let b = -HUB; b < HUB; b += .1) { const g = gear(a + .05, b + .05); if (g >= 0) c.fillStyle = g === 2 ? line : g ? road : pave, c.fillRect(x + a, y + b, .11, .11); }
  }
  c.save(), c.globalCompositeOperation = 'copy';
  for (const [x, y, tall] of houses.get(land) ?? []) c.save(), c.beginPath(), c.rect(x - 1.3, y - 1.3, 2.6, 2.6), c.clip(), c.fillStyle = `rgba(90,100,90,${(LEAST + EACH * min(STEPS, round(tall * 2)) + .2) / 255})`, c.fillRect(x - 1.3, y - 1.3, 2.6, 2.6), c.restore();
  c.restore();
}

// ---------- light ----------

// Shafts that stand in the lake and by the towns, each of two sheets that cross. `pane` in train.js says what they look like.
export function glass({glass: all}, {land, rail: {line}}) {
  const N = line.length;
  for (let k = 0, n = 0; k < N; k += 46, n++) {
    const [x, y] = line[k], a = dice(`shaft ${n}`) * TAU, d = 7 + dice(`far ${n}`) * 15, r = 1.6 + dice(`thick ${n}`) * 2.2, u = x + cos(a) * d, v = y + sin(a) * d, low = max(0, land.high(u, v) / 16) + .05, top = 22;
    for (const way of [.4, .4 + PI / 2]) { const [c, s] = [cos(way) * r, sin(way) * r], lean = [5, -4]; all.quad(1, [[u - c, v - s, low], [u + c, v + s, low], [u + c * .6 + lean[0], v + s * .6 + lean[1], top], [u - c * .6 + lean[0], v - s * .6 + lean[1], top]], {uv: [[-1, 0], [1, 0], [1, 1], [-1, 1]], data: [-sin(way), cos(way), 0, 0]}); }
  }
}

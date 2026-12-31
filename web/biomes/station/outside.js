// The station as a train's passengers see it, built from flat faces: the wheels with their lit windows, their spokes and hubs, the cable, and the docks along it. The tops
// of the decks are the only ground there is, see streets() below: past them you look down into the nebula.
import {dice} from '../../dice.js';
import {CREAM, CYAN, DARK, EMBER, GREY, LINE, LONG, ORANGE, PALE, STEEL, TAIL, WARM} from './cars.js';
import {CABLE, HUBS, PAVING} from './land.js';
import {ARM, DOCK, GARDEN, SPOKE, TALL} from './wheel.js';

const {atan2, cos, floor, hypot, max, min, round, sin, PI} = Math, TAU = 2 * PI;
const WALL = [240, 208, 170], INSIDE = [168, 138, 134], FOOT = [112, 90, 106], GAP = [196, 160, 140], HOLE = [122, 98, 112], SHUT = [59, 63, 99], GLOW = [255, 184, 78, 1], HOT = [255, 214, 122, 1], HULL = [111, 113, 134], KEEL = [69, 70, 92];

// ---------- faces ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, middle = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length), SUN = unit([-.55, .62, .5]);
// Builds into `mesh`: `face` is four corners in one colour, lit by which way it's turned, away from `from`. A colour with a 1 behind it glows, more so at night.
function kit(mesh) {
  const face = (four, ink, from) => {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (dot(n, n) < 1e-12) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    const l = dot(n, SUN) / (hypot(...n) || 1) * (from && dot(n, sub(middle(four), from)) < 0 ? -1 : 1), light = ink[3] ? 1 : l > .55 ? 1.05 : l > .1 ? .96 : l > -.35 ? .84 : .7;
    mesh.quad(0, four, {data: [min(1, ink[0] / 255 * light), min(1, ink[1] / 255 * light), min(1, ink[2] / 255 * light), ink[3] ?? 0]});
  };
  const box = (spot, [u, U], [v, V], [h, H], ink, top = ink) => {
    const at = (a, b, c) => spot([a, b, c]), from = at((u + U) / 2, (v + V) / 2, (h + H) / 2);
    for (const [p, q] of [[[u, v], [U, v]], [[U, v], [U, V]], [[U, V], [u, V]], [[u, V], [u, v]]]) face([at(...p, h), at(...q, h), at(...q, H), at(...p, H)], ink, from);
    face([at(u, v, H), at(U, v, H), at(U, V, H), at(u, V, H)], top, from), face([at(u, v, h), at(U, v, h), at(U, V, h), at(u, V, h)], ink, from);
  };
  // As if from a lathe: `rings` are [how far out, how high], from one end to the other, and `ink` a colour or (ring, side) => one.
  const lathe = (spot, rings, sides, ink, turn = .5) => {
    const at = ([r, h], k) => { const a = (k + turn) / sides * TAU; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
      const [p, q] = [rings[n - 1], rings[n]], tell = typeof ink === 'function' ? ink(n - 1, k) : ink;
      if (tell) face([at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)], tell, spot([0, 0, p[1] === q[1] ? p[1] + (n > 1 ? -1 : 1) : (p[1] + q[1]) / 2]));
    }
  };
  return {face, box, lathe};
}
// Turns places given in sixteenths of a tile from x, y, z, and turned `way`, into tiles.
const here = (x, y, z, way = 0) => { const c = cos(way) / 16, s = sin(way) / 16; return ([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, z + h / 16]; };

// ---------- the wheels ----------

const lively = (land, key) => key === null || !!land.awake?.has(key), some = (a, b) => { const v = sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - floor(v); };
// A wall that hangs down from the edge of a deck, by the corners of that edge: a window, a gap, and so on, all round `middle`. Its bands go down from the deck, in pixels:
// a pale lip, the wall, the windows with what's between them, the wall again, and a dark foot. `inside` is the wall of a hole, which looks towards the middle.
const BANDS = [0, 2, 5, 12, 17, 19], CREAMY = [CREAM, WALL, GAP, FOOT], INNER = [GAP, INSIDE, HOLE, FOOT], STEELY = [STEEL, HULL, KEEL, DARK];
function wall({face}, edge, middle, {awake, inks = CREAMY, inside = false, seed = 0}) {
  const [lip, main, between, foot] = inks, at = ([x, y], h) => [x, y, -h / 16];
  for (let n = 1; n < edge.length; n++) {
    const [p, q] = [edge[n - 1], edge[n]], window = n % 2 && !(inside && n % 6 === 1), lit = awake && some(n, seed) > .16;
    const back = inside ? [p[0] + q[0] - middle[0], p[1] + q[1] - middle[1], -.6] : [...middle, -.6];
    BANDS.slice(1).forEach((low, k) => face([at(p, low), at(q, low), at(q, BANDS[k]), at(p, BANDS[k])], k === 0 ? lip : k === 4 ? foot : k !== 2 ? main : !window ? between : !lit ? SHUT : n % 4 === 1 ? HOT : GLOW, back));
  }
}
// Those corners along a circle and along a straight edge: windows of WIDE tiles with gaps between them, or as near to that as comes out.
const WIDE = .55, EVERY = .8, PART = WIDE / EVERY;
const circle = (x, y, r) => { const many = max(8, round(TAU * r / EVERY)); return [0, ...Array.from({length: many}, (_, k) => [k + PART, k + 1]).flat()].map(k => [x + cos(k / many * TAU) * r, y + sin(k / many * TAU) * r]); };
const straight = ([x, y], [X, Y]) => { const many = max(1, round(hypot(X - x, Y - y) / EVERY)); return [0, ...Array.from({length: many}, (_, k) => [k + PART, k + 1]).flat()].map(k => [x + (X - x) * k / many, y + (Y - y) * k / many]); };
function wheel(k, land, w) {
  const {x, y, rings, hub, plots, docks} = w, look = {awake: lively(land, w.key)}, mid = [x, y], low = -.35;  // just under the deck, which has the last word on its own edge
  let from = hub;
  for (const ring of rings) {
    wall(k, circle(x, y, ring.out), mid, {...look, seed: 1}), wall(k, circle(x, y, ring.in), mid, {...look, inks: INNER, inside: true, seed: 2});
    for (let q = 0; q < 4; q++) k.box(here(x, y, 0, q * PI / 2), [(from - .3) * 16, (ring.in + .3) * 16], [-SPOKE * 16, SPOKE * 16], [-TALL[ARM], low], WALL, CREAM);
    from = ring.out;
  }
  for (const [px, py] of plots) {
    const c = [x + px, y + py], G = GARDEN, all = [[-G, -G], [G, -G], [G, G], [-G, G]].map(([a, b]) => [c[0] + a, c[1] + b]);
    all.forEach((p, n) => wall(k, straight(p, all[(n + 1) % 4]), c, {...look, seed: 3 + n}));
  }
  for (const [u, v, far] of docks) k.box(here(x, y, 0, atan2(v, u)), [(from - .6) * 16, far * 16], [-8, 8], [-TALL[DOCK], low], WALL, CREAM);
  // The hub is of steel, and hangs down in steps to a point with a red light on it.
  wall(k, circle(x, y, hub), mid, {...look, inks: STEELY, seed: 9});
  const R = hub * 16;
  k.lathe(here(x, y, 0), [[R, -19], [R * .72, -21], [R * .62, -30], [R * .3, -33], [R * .22, -46], [1.2, -66], [0, -66]], 16, n => n % 2 ? KEEL : HULL), k.box(here(x, y, 0), [-1.2, 1.2], [-1.2, 1.2], [-68.6, -66], TAIL);
}
export function stand({mesh}, {land}) { const k = kit(mesh); for (const w of land.wheels) wheel(k, land, w); }

// ---------- the cable ----------

// A thick rope of steel that the capsules hang from, with a collar where two lengths of it join.
const ROPE = 1.7, COLLAR = 2.5;
export function railway({mesh, at}, {rail: {line, step}}) {
  const {face} = kit(mesh), N = line.length, SKIP = 3, spot = (p, a, r) => [p.x - sin(p.way) * cos(a) * r / 16, p.y + cos(p.way) * cos(a) * r / 16, p.z + (CABLE + 1.5 + sin(a) * r) / 16];
  const length = (p, q, r, ink) => { const from = spot(p, 0, 0); for (let k = 0; k < 6; k++) { const [a, b] = [k / 6 * TAU, (k + 1) / 6 * TAU]; face([spot(p, a, r), spot(q, a, r), spot(q, b, r), spot(p, b, r)], ink, from); } };
  for (let n = 0; n < N; n += SKIP) length(at(n * step), at(min(n + SKIP, N) * step), ROPE, n / SKIP % 2 ? STEEL : [138, 142, 163]);
  for (let d = 0; d < N * step; d += 2.4) length(at(d - .07), at(d + .07), COLLAR, HULL);
}

// ---------- the docks ----------

// A stand of plates beside the cable, as in cars.js, and a gate of orange at each end of it that the train goes through. `v` counts across, towards the line.
const HALF = LONG / 2 - 1, GATE = [7, 10.4], HIGH = [-5, 23];
export function platform({mesh}, {stop}, {land}) {
  const k = kit(mesh), [u, v] = stop.along, side = Math.sign(u * stop.dir[1] - v * stop.dir[0]), spot = here(stop.x - stop.dir[0] * .98, stop.y - stop.dir[1] * .98, land.track(stop.at) / 16, atan2(v, u)), hall = ([a, b, h]) => spot([a, b * side, h]);
  k.box(hall, [-HALF, HALF], [-7, 7], [-1, 3], PALE, CREAM), k.box(hall, [-HALF + 3, HALF - 3], [-5, 6], [-6, -1], HULL);
  for (let a = -HALF, n = 0; a < HALF; a += 4, n++) k.box(hall, [a, min(HALF, a + 4)], [7, 9], [-1, 3], n % 2 ? ORANGE : DARK);
  k.box(hall, [-1.6, 1.6], [-6.8, -3.6], [3, 24], HULL, STEEL), k.box(hall, [-1.4, 1.4], [-3.6, LINE + 1], [21, 23.6], STEEL), k.box(hall, [-1.4, 1.4], [LINE - 1.2, LINE + 1.2], [17.6, 21], HULL);  // what holds the cable
  k.box(hall, [-19, 19], [-7, 5.5], [15.6, 18], EMBER, ORANGE), k.box(hall, [-17, 17], [3.6, 4.6], [15, 15.6], WARM);
  for (const a of [-15, 15]) k.box(hall, [a - .9, a + .9], [-5.6, -4], [3, 15.6], HULL);
  for (const e of [-1, 1]) {
    const [near, far] = GATE, [low, high] = HIGH, a = e * (HALF + 3), put = (b, B, h, H, ink, more = 0) => k.box(hall, [a - 2.4 - more, a + 2.4 + more], [LINE + b, LINE + B], [h, H], ink);
    put(-far, -near, low, high, ORANGE), put(near, far, low, high, ORANGE), put(-far, far, high, high + 3.4, ORANGE), put(-far, far, low - 3.4, low, ORANGE);
    for (const b of [-far, near]) for (const h of [1, 8, 15]) put(b + .8, b + 2.6, h, h + 3.6, WARM, .3);  // lamps on its posts
    put(-far - .6, far + .6, high + 1.1, high + 2.2, CREAM, .25), put(-near, -near + .5, low, high, DARK, -.4), put(near - .5, near, low, high, DARK, -.4), put(-2, 2, high + 3.4, high + 5.2, CYAN, -1);
  }
}

// Who waits there, in a suit: a white helmet with a dark visor, a pack with air on the back, and stripes in the colour of the suit. It's made like person() in cabland.js.
const SUITS = [[236, 112, 52], [79, 166, 162], [226, 178, 84], [98, 132, 188]];
export function people(seed) {
  const suit = SUITS[floor(dice(`${seed} suit`) * SUITS.length)], pale = [240, 234, 222], dim = [204, 196, 188];
  return (u, v, z) => {
    const a = Math.abs(v), out = u * u / 12 + v * v / 16 + (z - 20.4) ** 2 / 17;
    if (z >= 17) return out > 1 ? null : u > 1 && z > 18 && z < 23 && a < 3.2 ? z === 21 && v > .5 && v < 2.6 ? [150, 180, 226] : [36, 42, 74] : z === 17 ? STEEL : pale;
    if (u < -2) return u > -4 && a < 3 && z > 8 && z < 17 ? z === 12 ? suit : STEEL : null;  // the pack
    if (z < 2) return a > .4 && a < 3.6 && u < 3.4 ? GREY : null;
    if (z < 9) return a > (z > 7 ? -1 : .4) && a < 3.6 && u < 2 ? z === 5 ? suit : z < 5 ? dim : pale : null;
    if (a > 3.6) return a < 6 && Math.abs(u) < 1.6 && z > 7 && z < 17 ? z < 10 ? GREY : z === 14 ? suit : dim : null;
    return Math.abs(u) > 2.4 ? null : u > 1.6 && z > 11 && z < 14 && a < 2 ? DARK : z === 9 || z === 15 ? suit : pale;
  };
}

// ---------- the tops of the decks ----------

// All there is of ground, from right above: `c` has a tile for its unit, and where nothing is painted there's nothing to stand on. A shape in the colour of the edge and a
// smaller one on it, for all that belongs to a wheel at once, leave the edge only where the deck ends.
export function streets(c, land) {
  const css = h => `#${h.toString(16).padStart(6, '0')}`, RIM = .16;
  for (const w of land.wheels) {
    const [pave, seam, curb, road, dash] = PAVING[+lively(land, w.key)].map(css), {rings, hub, plots, docks} = w;
    c.save(), c.translate(w.x, w.y), c.lineCap = 'butt';
    const band = (r, R) => { c.beginPath(), c.arc(0, 0, R, 0, 7), c.arc(0, 0, max(.01, r), 7, 0, true), c.fill('evenodd'); }, round = (r, wide, ink, dashes = []) => { c.strokeStyle = ink, c.lineWidth = wide, c.setLineDash(dashes), c.beginPath(), c.arc(0, 0, r, 0, TAU), c.stroke(), c.setLineDash([]); };
    const shape = o => {
      let from = hub;
      for (const q of rings) { band(q.in + o, q.out - o); for (let n = 0; n < 4; n++) c.save(), c.rotate(n * PI / 2), c.fillRect(from - .4, -SPOKE + o, q.in - from + .8, 2 * (SPOKE - o)), c.restore(); from = q.out; }
      for (const [x, y] of plots) c.fillRect(x - GARDEN + o, y - GARDEN + o, 2 * (GARDEN - o), 2 * (GARDEN - o));
      for (const [u, v, far] of docks) c.save(), c.rotate(atan2(v, u)), c.fillRect(from - .5, -.5 + o, far - from + .5 - o, 1 - 2 * o), c.restore();
    };
    c.fillStyle = curb, shape(-.02), c.fillStyle = pave, shape(RIM);
    let from = hub;
    for (const q of rings) {
      c.strokeStyle = seam, c.lineWidth = .1, c.beginPath();
      for (let n = 0, many = floor(q.out * 1.7); n < many; n++) { const a = n / many * TAU; c.moveTo(cos(a) * (q.in + RIM), sin(a) * (q.in + RIM)), c.lineTo(cos(a) * (q.out - RIM), sin(a) * (q.out - RIM)); }
      c.stroke();
      if (q.road !== null) round(q.road, .92, road), round(q.road, .14, dash, [.6, .6]);
      c.strokeStyle = dash, c.lineWidth = .12, c.setLineDash([.6, .6]);
      for (let n = 0; n < 4; n++) c.save(), c.rotate(n * PI / 2), c.beginPath(), c.moveTo(from + .3, 0), c.lineTo(q.in - .3, 0), c.stroke(), c.restore();
      c.setLineDash([]), from = q.out;
    }
    c.fillStyle = curb, c.beginPath(), c.arc(0, 0, hub + .02, 0, 7), c.fill(), c.fillStyle = css(HUBS), c.beginPath(), c.arc(0, 0, hub - RIM, 0, 7), c.fill();
    if (hub > 3) round(hub - .9, .14, css(0x3b3d58));
    c.restore();
  }
}

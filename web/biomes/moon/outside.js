// What stands on the moon as a train's passengers see it, built from flat faces: the domes with their frames, the track, the stations with their airlocks,
// and all that people have put on the dust. Light is hard here, so a face is in the sun or it isn't.
import {rgb} from '../../ground.js';
import {DOOR, EAVES, INKS, LINE, LONG, STRIP, TAIL, crown, ends} from './cars.js';
import {BEAMS, HIGH, RIBS} from './dome.js';
import {FURNISH, INKS as DUSTS, deck} from './dust.js';

const {atan2, cos, floor, hypot, max, min, sin, PI} = Math;
const {WHITE, PALE, STEEL, KEEL, DARK, FLAME, EMBER, GOLD, SOLAR, PANE} = INKS;
const FRAME = [84, 87, 108], EDGE = [142, 146, 168], DEEP = [58, 60, 78], DECK = [185, 187, 201], CURB = [240, 239, 242], SLOT = [53, 53, 74], LAMP = [255, 236, 190, 1];

// ---------- faces ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, middle = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length), SUN = unit([-.55, .62, .5]);
// Builds into `mesh`: `face` is four corners in one colour, lit by which way it's turned, away from `from`. A colour with a 1 behind it glows at night, for which
// `wake` says when. All else is made of those, in places that `spot` turns into tiles, see here().
function kit(mesh) {
  const face = (four, ink, from, wake = 0) => {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (dot(n, n) < 1e-12) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    const l = dot(n, SUN) / (hypot(...n) || 1) * (from && dot(n, sub(middle(four), from)) < 0 ? -1 : 1), light = ink[3] ? 1 : l > .62 ? 1.08 : l > .25 ? .94 : l > -.05 ? .68 : .42;
    mesh.quad(0, four, {data: [min(1, ink[0] / 255 * light), min(1, ink[1] / 255 * light), min(1, ink[2] / 255 * light), ink[3] ?? 0], wake});
  };
  const box = (spot, [u, U], [v, V], [h, H], ink, top = ink) => {
    const at = (a, b, c) => spot([a, b, c]), from = at((u + U) / 2, (v + V) / 2, (h + H) / 2);
    for (const [p, q] of [[[u, v], [U, v]], [[U, v], [U, V]], [[U, V], [u, V]], [[u, V], [u, v]]]) face([at(...p, h), at(...q, h), at(...q, H), at(...p, H)], ink, from);
    face([at(u, v, H), at(U, v, H), at(U, V, H), at(u, V, H)], top, from), face([at(u, v, h), at(U, v, h), at(U, V, h), at(u, V, h)], ink, from);
  };
  // As if from a lathe: `rings` are [how far out, how high], from one end to the other, and `ink` a colour or (ring, side) => one.
  const lathe = (spot, rings, sides, ink, turn = .5) => {
    const at = ([r, h], k) => { const a = (k + turn) / sides * 2 * PI; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
      const [p, q] = [rings[n - 1], rings[n]], tell = typeof ink === 'function' ? ink(n - 1, k) : ink;
      if (tell) face([at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)], tell, spot([0, 0, p[1] === q[1] ? p[1] + (n > 1 ? -1 : 1) : (p[1] + q[1]) / 2]));
    }
  };
  // A bar from p to q, `w` wide and `h` high.
  const bar = (p, q, w, ink, h = w) => {
    const d = sub(q, p), s = unit(abs(d[0]) + abs(d[1]) < 1e-4 ? [1, 0, 0] : cross(d, [0, 0, 1])), t = unit(cross(s, d)), four = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => o.map((v, k) => v + s[k] * a * w / 2 + t[k] * b * h / 2)), [a, b] = [four(p), four(q)], from = middle([p, q]);
    for (let k = 0; k < 4; k++) face([a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]], ink, from);
  };
  return {face, box, lathe, bar};
}
const abs = Math.abs;
// Turns places given in sixteenths of a tile from x, y, z, and turned `way`, into tiles.
const here = (x, y, z, way = 0, size = 1) => { const c = cos(way) * size / 16, s = sin(way) * size / 16; return ([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, z + h * size / 16]; };
// The same, leaning over by `lean` towards its u.
const leaning = (spot, lean, up = 0) => ([u, v, h]) => spot([u * cos(lean) + h * sin(lean), v, up + h * cos(lean) - u * sin(lean)]);

// ---------- the domes ----------

const LOW = .34;  // how high the ring at its foot is, in tiles
const lively = ({streets}, key) => key === null || !!streets.find(s => s.key === key)?.awake;
// A spot of the glass `h` of the way up, at `a` round it, as in dome.js.
const curve = ([x, y, r, z], a, h) => { const flat = r * Math.sqrt(max(0, 1 - h * h)); return [x + cos(a) * flat, y + sin(a) * flat, z / 16 + h * r * HIGH]; };
const ribs = Array.from({length: RIBS}, (_, k) => (k + .5) / RIBS * 2 * PI - PI / 4);
function frame({mesh, pools, pool, shady}, home, awake) {
  const {box, lathe, bar} = kit(mesh), [x, y, r, z] = home, at = here(x, y, z / 16), R = r * 16, many = RIBS * 4;
  // The ring at its foot, pale on top, with a line of light round it and an orange part here and there.
  lathe(at, [[R + 3, -9], [R + 1.6, 3.4]], many, (n, k) => k % 16 < 2 ? FLAME : DEEP, -.5 * RIBS * 4 / 4), lathe(at, [[R + 1.7, 3.4], [R + 1.7, 4.3]], many, STRIP);
  lathe(at, [[R + 1.6, 4.3], [R + 1.6, LOW * 16], [R - 2.4, LOW * 16]], many, CURB), lathe(at, [[R - 2.4, LOW * 16], [R - 2.4, 0]], many, k => EDGE);
  for (const a of ribs) {
    const steps = 9, out = (h, off = 0) => { const p = curve(home, a, h); return [p[0] + cos(a) * off, p[1] + sin(a) * off, p[2]]; };
    for (let n = 0; n < steps; n++) bar(out(sin(n / steps * PI / 2) * .995), out(sin((n + 1) / steps * PI / 2) * .995), .17 - n * .008, FRAME, .22 - n * .012);
    const foot = here(x + cos(a) * (r + .42), y + sin(a) * (r + .42), z / 16, a);  // what it stands on
    box(foot, [-6, 6], [-5, 5], [-8, 4], DEEP, EDGE), bar(foot([4, 0, 2]), out(.16, .06), .16, FRAME);
  }
  for (const h of BEAMS) for (let k = 0; k < 36; k++) bar(curve(home, k / 36 * 2 * PI, h), curve(home, (k + 1) / 36 * 2 * PI, h), .1, FRAME);
  const top = here(x, y, z / 16 + r * HIGH), wide = r * 1.7;
  lathe(top, [[wide, -3], [wide, 2], [wide * .5, 3.4], [0, 3.4]], 12, n => n > 1 ? FLAME : n ? EDGE : FRAME), lathe(top, [[wide, -3], [0, -3]], 12, DEEP);
  bar(top([0, 0, 3]), top([0, 0, 26]), .06, EDGE), box(top, [-1.2, 1.2], [-1.2, 1.2], [26, 28.4], TAIL);
  if (awake) for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI; pool(pools, x + cos(a) * (r + .9), y + sin(a) * (r + .9), z / 16 + .06, 2.6, .1); }  // its light on the dust round it
  shady.push([x, y, r * .1, 0]);
}
function panes(glass, home, awake) {
  const [, , r] = home, W = 24, H = 6, spot = (i, j) => { const a = i / W * 2 * PI, h = sin(j / H * PI / 2), flat = Math.sqrt(1 - h * h); return {p: curve(home, a, h), n: [...unit([cos(a) * flat, sin(a) * flat, h / HIGH]), 0], uv: [a, h]}; };
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const c = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)]; glass.quad(awake ? 1 : 0, c.map(q => q.p), {uv: c.map(q => q.uv), data: c.map(q => q.n)}); }
}

// ---------- the track ----------

// A low white deck with a slot in it, which a train floats over. Each strip is [across, up] to the next, and its colour.
const TOP = [[-.44, .05, CURB], [-.35, .05, STEEL], [-.35, 0, DECK], [-.1, 0, SLOT], [-.1, -.07, SLOT], [.1, -.07, SLOT], [.1, 0, DECK], [.35, 0, STEEL], [.35, .05, CURB], [.44, .05, STEEL]];
const LAID = [...TOP, [.44, -.12, KEEL], [.56, -.6, null], [-.56, -.6, KEEL], [-.44, -.12, STEEL]], HELD = [...TOP, [.44, -.12, KEEL], [.24, -.34, DEEP], [-.24, -.34, KEEL], [-.44, -.12, STEEL]];
export function railway({mesh, small, at, high, shady}, {rail: {line, step}, land: {bridge}}) {
  const {face, box, lathe} = kit(mesh), little = kit(small), N = line.length, SKIP = 3, spot = (p, [v, h]) => [p.x - sin(p.way) * v, p.y + cos(p.way) * v, p.z + h], over = n => bridge[(n % N + N) % N];
  for (let n = 0; n < N; n += SKIP) {
    const m = min(n + SKIP, N), p = at(n * step), q = at(m * step), free = over(n) && over(m), all = free ? HELD : LAID, from = spot(p, [0, -.2]);
    all.forEach((a, k) => { const b = all[(k + 1) % all.length]; if (a[2]) face([spot(p, a), spot(q, a), spot(q, b), spot(p, b)], a[2], k > 1 && k < 7 ? spot(p, [0, a[2] === SLOT && k !== 4 ? -9 : -1]) : from); });
    if (n % 6 === 0) for (const side of [-1, 1]) { const o = here(...spot(at((n + .5) * step), [side * .395, .05]), p.way); little.box(o, [-.8, .8], [-.5, .5], [0, .7], STRIP); }
    if (free) shady.push([p.x, p.y, .3, max(0, p.z - high(p.x, p.y) / 16)]);
  }
  for (let n = 0; n < N; n += 18) {  // the piers, wherever it goes over something
    const p = at(n * step), deep = p.z - high(p.x, p.y) / 16;
    if (!over(n) || !over(n - 3) || !over(n + 3) || deep < .45) continue;
    const o = here(p.x, p.y, p.z, p.way), low = -deep * 16;
    lathe(o, [[3.2, low - 6], [2.5, -8.4], [6, -5.4]], 8, (k, i) => k ? EDGE : i % 2 ? WHITE : PALE), box(o, [-6, 6], [-6, 6], [low - 8, low + 2], KEEL, STEEL), shady.push([p.x, p.y, .2, deep]);
  }
}

// ---------- the stations ----------

// A vault over the platform and the track, shut off by a wall with an airlock at each end, and a tube on to the dome. `v` counts towards the track, whose middle is at LINE.
const HALL = LONG / 2 - 4, BAYS = [-29, -18, -6, 6, 18, 29], SEGMENTS = 8;
const outline = () => { const arch = Array.from({length: SEGMENTS + 1}, (_, k) => crown(PI - k / SEGMENTS * PI)); return [[arch[0][0], 0], ...arch, [arch.at(-1)[0], 0]]; };
function placed({land}, stop) {  // where a station is, and where its tube goes
  const [u, v] = stop.along, side = Math.sign(u * stop.dir[1] - v * stop.dir[0]), way = atan2(v, u), x = stop.x - stop.dir[0] * .98, y = stop.y - stop.dir[1] * .98, z = land.track(stop.at) / 16, home = land.homes.find(h => h[4] === stop.key);
  const far = home ? hypot(x - home[0], y - home[1]) - home[2] + .15 : 0, from = .45, turn = atan2(-stop.dir[1], -stop.dir[0]);
  return {side, way, x, y, z, spot: here(x, y, z, way), hall: ([a, b, h]) => here(x, y, z, way)([a, b * side, h]), tube: here(x, y, z, turn), from: from * 16, to: far * 16};
}
export function platform(tools, {stop}, map) {
  const {mesh, carved, pools, pool, shady} = tools, {box, bar} = kit(mesh), {side, hall, tube, from, to, x, y, z} = placed(map, stop), arch = outline();
  // The floor, its edge in orange and black with a line of light along it, and the bed of the track.
  box(hall, [-HALL, HALL], [-8, 5.4], [-8, 2.4], STEEL, WHITE), box(hall, [-HALL, HALL], [3.6, 4.2], [2.3, 2.6], STRIP);
  for (let u = -HALL; u < HALL; u += 2) box(hall, [u, u + 2], [5.4, 6.9], [-8, 2.5], floor((u + 66) / 2) % 2 ? FLAME : DARK);
  box(hall, [-HALL, HALL], [6.9, 22], [-8, -1.4], KEEL);
  // The frame: hoops over it, and beams from one to the next. The lamps are under the hoops.
  for (const u of BAYS) for (let k = 1; k < arch.length; k++) bar(hall([u, ...arch[k - 1]]), hall([u, ...arch[k]]), .1, FRAME, .13);
  for (const k of [1, 3, 5, 7, 9]) bar(hall([-HALL, ...arch[k]]), hall([HALL, ...arch[k]]), k === 1 || k === 9 ? .12 : .07, k === 5 ? EDGE : FRAME);
  for (const v of [2, 12]) for (const u of [-23.5, -12, 0, 12, 23.5]) box(hall, [u - 3.4, u + 3.4], [v - .5, v + .5], [15, 15.5], LAMP);
  for (const u of [-24, 24]) box(hall, [u - 3, u + 3], [-6.4, -4.6], [2.4, 5], FLAME, [250, 160, 90]);  // benches
  // Its two ends: a white wall with the frame of the airlock, as it is on the map, and a collar of steel round that with lamps that warn.
  carved(mesh, [LONG, 46, 19], (u, v, h) => abs(u) > HALL ? ends(u, v, h) : null, (u, v, h) => hall([u, v, h]));
  for (const e of [-1, 1]) {
    const [l, r, top] = DOOR, out = e * (LONG / 2), put = (a, b, v, V, h, H, ink) => box(hall, e > 0 ? [out + a, out + b] : [out - b, out - a], [v, V], [h, H], ink);
    put(0, 5, l - 3, l - .6, -3, top + 1, DEEP), put(0, 5, r + .6, r + 3, -3, top + 1, DEEP), put(0, 5, l - 3, r + 3, top + 1, top + 3.4, DEEP);
    put(5, 5.4, l - 2.4, l - 1.2, 0, top, FLAME), put(5, 5.4, r + 1.2, r + 2.4, 0, top, FLAME), put(5, 5.4, l, r, top + 1.8, top + 2.8, LAMP);
    for (const v of [l - 1.8, r + 1.8]) for (const h of [3, 7, 11]) put(5.4, 5.8, v - .4, v + .4, h - .6, h + .6, TAIL);
    pool(pools, ...hall([out + e * 12, LINE, 1]), .9, .05);
  }
  // The tube to the dome: a white floor with lights along it, hoops, and a collar where it goes in.
  if (to > from + 4) {
    const long = to - from, many = max(1, Math.round(long / 9)), ring = (u, r, w, ink, h = w) => { for (let k = 0; k < 8; k++) { const at = k => { const a = k / 8 * PI; return tube([u, cos(a) * r, sin(a) * r * 1.3]); }; bar(at(k), at(k + 1), w, ink, h); } };
    box(tube, [from, to], [-4, 4], [-8, 1.6], STEEL, WHITE);
    for (const v of [-3.6, 3.6]) box(tube, [from, to], [v - .3, v + .3], [1.6, 2], STRIP);
    for (let k = 0; k <= many; k++) ring(from + long * k / many, 7, .08, FRAME);
    ring(to - 1, 7.6, .3, FLAME, .2), ring(from + 3.4, 7.6, .3, FLAME, .2);
  }
  shady.push([x, y, 1.1, .7]);
}
function shell(glass, map, stop) {
  const {hall, tube, from, to, x, y, z} = placed(map, stop), arch = outline(), mid = hall([0, 7, 4]);
  const pane = (four, kind, inner) => { let n = unit(cross(sub(four[1], four[0]), sub(four[3], four[0]))); if (dot(n, sub(middle(four), inner)) < 0) n = n.map(v => -v); glass.quad(kind, four, {uv: [[0, 0], [1, 0], [1, 1], [0, 1]], data: [...n, 0]}); };
  for (let b = 1; b < BAYS.length; b++) for (let k = 1; k < arch.length; k++) pane([hall([BAYS[b - 1], ...arch[k - 1]]), hall([BAYS[b], ...arch[k - 1]]), hall([BAYS[b], ...arch[k]]), hall([BAYS[b - 1], ...arch[k]])], 2, hall([(BAYS[b - 1] + BAYS[b]) / 2, 7, 4]));
  if (to <= from + 4) return;
  const parts = max(1, Math.round((to - from) / 18)), at = (u, k) => { const a = k / 6 * PI; return tube([u, cos(a) * 7, sin(a) * 9.1]); };
  for (let n = 0; n < parts; n++) for (let k = 0; k < 6; k++) { const [l, r] = [from + (to - from) * n / parts, from + (to - from) * (n + 1) / parts]; pane([at(l, k), at(r, k), at(r, k + 1), at(l, k + 1)], 2, tube([(l + r) / 2, 0, 0])); }
}

// ---------- out on the dust ----------

const legs = ({box, bar}, spot, many, from, out, low, ink, foot = PALE) => { for (let k = 0; k < many; k++) { const a = (k + .5) / many * 2 * PI, [c, s] = [cos(a), sin(a)]; bar(spot([c * from[0], s * from[0], from[1]]), spot([c * out, s * out, low]), .13, ink), box(([u, v, h]) => spot([u + c * out, v + s * out, h]), [-2.4, 2.4], [-2.4, 2.4], [low - 2, low], foot); } };
// Each is built round the middle of where its sprite stands, `wide` tiles of it.
const BUILT = {
  'luna-lander': {wide: 3, make(k, at) {
    legs(k, at, 4, [13, 14], 24, 1, GOLD, STEEL);
    k.lathe(at, [[4, 6], [8, 9]], 8, KEEL), k.lathe(at, [[8, 9], [17, 11], [17, 19], [14, 21]], 8, (n, i) => n === 1 ? i % 2 ? GOLD : [186, 138, 50] : GOLD), k.lathe(at, [[14, 21], [14.5, 29], [11, 33], [0, 33]], 8, WHITE);
    k.lathe(at, [[14.6, 26.6], [14.8, 27.8]], 8, FLAME), k.lathe(at, [[7, 33], [7, 36], [0, 36]], 8, FLAME);
    for (const a of [0, 1, 2, 3]) { const o = a * PI / 2; k.box(([u, v, h]) => at([cos(o) * u - sin(o) * v, sin(o) * u + cos(o) * v, h]), [13.4, 14.2], [-2.4, 2.4], [23, 26.4], a % 2 ? LAMP : PANE); }
    k.bar(at([-9, 0, 33]), at([-9, 0, 42]), .07, STEEL), k.lathe(leaning(([u, v, h]) => at([u + 8, v, h]), .7, 38), [[5, 3], [3.4, 0], [0, -.6]], 8, EDGE);
  }},
  'luna-first': {wide: 2, make(k, at) { legs(k, at, 4, [9, 9], 14, 1, GOLD, PALE), k.lathe(at, [[7, 5], [11, 6], [11, 12], [0, 12]], 8, (n, i) => n === 1 && i % 2 ? [186, 138, 50] : GOLD), k.box(at, [-6, 6], [-1.6, 1.6], [12, 12.8], KEEL); }},
  'luna-flag': {wide: 1, make(k, at) {
    k.bar(at([-3, 0, 0]), at([-3, 0, 20]), .07, PALE);
    for (let n = 0; n < 5; n++) k.box(at, [-2.6, 9], [-.2, .2], [11 + n * 1.7, 12.7 + n * 1.7], n % 2 ? WHITE : [196, 74, 60]);
    k.box(at, [-2.6, 2], [-.35, .35], [15.4, 19.6], SOLAR);
  }},
  'luna-ear': {wide: 3, make(k, at, turn) {
    k.lathe(at, [[10, -4], [10, 4], [5, 5], [4, 15]], 10, (n, i) => n === 1 ? WHITE : n ? STEEL : PALE);
    const head = leaning(([u, v, h]) => at([u * cos(turn) - v * sin(turn), u * sin(turn) + v * cos(turn), h]), .75, 20), bowl = [[0, 0], [7, 1.6], [13, 5.4], [18, 11.4]];
    k.lathe(head, bowl, 12, (n, i) => i % 3 ? PALE : WHITE), k.lathe(head, bowl.map(([r, h]) => [r * .97, h + .8]).reverse(), 12, (n, i) => (n + i) % 2 ? KEEL : FRAME), k.lathe(head, [[18, 11.4], [17.4, 12.3]], 12, CURB);
    for (const a of [0, 2.1, 4.2]) k.bar(head([cos(a) * 14, sin(a) * 14, 7]), head([0, 0, 21]), .06, STEEL);
    k.lathe(head, [[0, 19.6], [2, 20], [2, 23], [0, 24]], 6, FLAME);
  }},
  'luna-panel': {wide: 2, deep: 1, make(k, at) {
    const lean = leaning(([u, v, h]) => at([-v, u, h]), -.75, 9);  // it looks towards the sun
    k.bar(at([0, 0, -3]), at([0, 0, 9]), .12, STEEL), k.box(lean, [-8, 8], [-15, 15], [0, .8], PALE, PALE);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) { const [u, v] = [-7.4 + a * 5, -14.4 + b * 5.8]; k.face([[u, v], [u + 4.6, v], [u + 4.6, v + 5.4], [u, v + 5.4]].map(p => lean([...p, .9])), (a + b) % 2 ? [58, 86, 178] : [44, 68, 152], lean([0, 0, 0])); }
  }},
  'luna-digger': {wide: 3, make(k, at) {
    for (const v of [-11, 7]) k.box(at, [-17, 11], [v, v + 5], [-1, 7], DARK, KEEL);
    k.box(at, [-18, 10], [-9, 9], [6, 14], FLAME), k.box(at, [-15, -3], [-7, 5], [14, 23], WHITE), k.box(at, [-3.2, -2.6], [-5.4, 3.4], [16.4, 21], PANE), k.box(at, [-14, -4], [4.8, 5.4], [16.4, 21], PANE), k.box(at, [-10, -8], [-2, 0], [23, 25], TAIL);
    k.bar(at([8, 0, 11]), at([22, 0, 11]), .3, GOLD, .24);
    const wheel = ([u, v, h]) => at([23 + h, u, 11 + v]);  // it lies on its side
    k.lathe(wheel, [[0, -3], [9, -3], [11, 0], [9, 3], [0, 3]], 10, (n, i) => i % 2 ? KEEL : STEEL), k.lathe(wheel, [[3, 3.2], [2.6, 4], [0, 4]], 8, FLAME);
  }},
  'luna-heap': {wide: 2, make(k, at) { k.lathe(at, [[17, -3], [13, 5], [6, 11], [0, 12.4]], 9, (n, i) => rgb(DUSTS_AT[1 + (n + i) % 3])); }},
  'luna-drill': {wide: 2, make(k, at) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar(at([a * 13, b * 13, -4]), at([a * 11, b * 11, 13]), .16, PALE), k.bar(at([a * 4.4, b * 4.4, 15]), at([a * 4.4, b * 4.4, 40]), .1, FLAME);
    k.box(at, [-13, 13], [-13, 13], [13, 15], STEEL, EDGE), k.box(at, [-6, 6], [-6, 6], [40, 45], WHITE), k.box(at, [-1, 1], [-1, 1], [45, 49], TAIL), k.lathe(at, [[1.6, -4], [1.6, 40]], 6, KEEL);
    for (let h = 15; h < 40; h += 8.3) for (let n = 0; n < 4; n++) { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][n], b = [[1, -1], [1, 1], [-1, 1], [-1, -1]][n]; k.bar(at([a[0] * 4.4, a[1] * 4.4, h]), at([b[0] * 4.4, b[1] * 4.4, h + 8.3]), .07, EMBER); }
  }},
  'luna-crates': {wide: 1, make(k, at) { k.box(at, [-8, -1], [-3, 4], [-1, 6], GOLD), k.box(at, [1, 8], [-5, 2], [-1, 6], WHITE), k.box(at, [-4, 3], [-4, 3], [6, 12], WHITE), k.box(at, [-4.1, 3.1], [-4.1, 3.1], [8.4, 9.6], FLAME); }},
  'luna-mast': {wide: 1, make(k, at) { k.bar(at([0, 0, -2]), at([0, 0, 16]), .09, STEEL), k.box(at, [-2, 2], [-2, 2], [16, 18.6], LAMP), k.box(at, [-2.4, 2.4], [-2.4, 2.4], [18.6, 19.4], DARK); }},
};
const DUSTS_AT = [0x504e60, 0x615f72, 0x757386, 0x8b899a, 0xa3a1af];
export const HIDDEN = Object.keys(BUILT);
const TALL = {'luna-lander': [1, 2.2], 'luna-first': [.6, .8], 'luna-flag': [.1, 1.2], 'luna-ear': [.9, 2], 'luna-panel': [.7, .8], 'luna-digger': [.9, 1.2], 'luna-heap': [.8, .5], 'luna-drill': [.6, 2.8], 'luna-crates': [.4, .6], 'luna-mast': [.08, 1.1]};
export function stand(tools, {land}) {
  const {mesh, high, pools, pool, shady} = tools, k = kit(mesh);
  for (const h of land.homes) frame(tools, h, lively(land, h[4]));
  for (const p of land.places) {
    for (const [name, dx, dy] of FURNISH[p.kind](p)) {
      const {wide, deep = wide, make} = BUILT[name], x = p.x + dx + wide / 2, y = p.y + dy + deep / 2;
      make(k, here(x, y, high(x, y) / 16), p.turn * 6.28), shady.push([x, y, ...TALL[name]]);
      if (name === 'luna-mast') pool(pools, x, y, high(x, y) / 16 + .07, 1.6, .2);
    }
  }
}
export function glass({glass}, map) {
  for (const h of map.land.homes) panes(glass, h, lively(map.land, h[4]));
  for (const stop of map.rail.stops) shell(glass, map, stop);
}

// ---------- what's painted on the ground ----------

// The decks of the cities as they are on the map, the landing pads, and the tracks of the rovers, from right above. `c` has a tile for its unit.
export function streets(c, land, paving) {
  const DOTS = 10, css = h => `#${h.toString(16).padStart(6, '0')}`;
  c.lineCap = 'butt', c.lineJoin = 'round';
  for (const {line} of land.trails) for (const w of [-.2, .2]) {
    c.strokeStyle = 'rgba(38,36,52,.62)', c.lineWidth = .11, c.setLineDash([.16, .07]), c.beginPath();
    line.forEach(([x, y], n) => { const a = line[max(0, n - 1)], b = line[min(line.length - 1, n + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, p = [x - (b[1] - a[1]) / l * w, y + (b[0] - a[0]) / l * w]; n ? c.lineTo(...p) : c.moveTo(...p); });
    c.stroke();
  }
  c.setLineDash([]);
  const disc = (x, y, r, ink) => { c.fillStyle = ink, c.beginPath(), c.arc(x, y, r, 0, 7), c.fill(); };
  for (const p of land.places) if (p.kind === 'pad' || p.kind === 'rocket') {
    disc(p.x, p.y, 2.75, 'rgba(26,24,38,.5)'), disc(p.x, p.y, 2.6, '#e07a34'), disc(p.x, p.y, 2.42, '#504e60'), disc(p.x, p.y, 1.68, '#c3c6cf'), disc(p.x, p.y, 1.56, '#504e60');
    c.fillStyle = '#c3c6cf', c.fillRect(p.x - .08, p.y - .6, .16, 1.2), c.fillRect(p.x - .6, p.y - .08, 1.2, .16);
  }
  for (const h of land.homes) {
    const [x, y, r, , key] = h, inks = paving[+lively(land, key)].map(rgb), look = {pave: [0, 1], curb: 2, road: 3, line: 4}, tell = deck(land, h, key, look), N = Math.ceil(r * DOTS), one = Object.assign(document.createElement('canvas'), {width: 2 * N, height: 2 * N}), k = one.getContext('2d'), image = k.createImageData(2 * N, 2 * N);
    disc(x, y, r + .7, 'rgba(26,24,38,.22)'), disc(x, y, r + .4, 'rgba(26,24,38,.4)'), disc(x, y, r + .05, css(paving[0][0]));
    for (let j = 0; j < 2 * N; j++) for (let i = 0; i < 2 * N; i++) {
      const u = (i + .5 - N) / DOTS, v = (j + .5 - N) / DOTS;
      if (hypot(u, v) < r - .05) image.data.set([...inks[tell(u, v, (floor(u) + floor(v)) & 1 ? .7 : 0)], 255], (j * 2 * N + i) * 4);
    }
    k.putImageData(image, 0, 0), c.imageSmoothingEnabled = false, c.drawImage(one, x - N / DOTS, y - N / DOTS, 2 * N / DOTS, 2 * N / DOTS);
  }
}

// The railway under the sea, for the view from a train: a tube of glass on iron legs, its brass ribs and the deck in it, the airlocks where trains stop and
// the round doors in the rock. Lengths are in tiles, and angles go round the tube from its right side over the top.
const TAU = 2 * Math.PI, R = .85, MID = .42, DECK = -.03, FLOOR = Math.asin((DECK - MID) / R), PIECE = .8, REACH = 1.95;  // how thick the tube is, how high its middle and its deck are over the line, how long a piece of it is, and how far a station reaches to each side
// What it's all made of, a number for each, see METALS in train.js.
export const INK = {DECK: 0, RAIL: 1, TROUGH: 2, BRASS: 3, DARK: 4, LEG: 5, LAMP: 6, STRIP: 7, IRON: 8, WALL: 9, DOOR: 10, GOLD: 11};
const {DECK: PLATES, RAIL, TROUGH, BRASS, DARK, LEG, LAMP, STRIP, IRON, WALL, DOOR, GOLD} = INK;
const FLAT = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Puts one face of it into a mesh. `open` is how much of the light from outside gets there, for all of it or for each corner.
const put = ({mesh, KIND}, four, ink, {dim = 1, glow = 0, open = 1, uv = FLAT, up = 0} = {}) => mesh.quad(KIND.BANK, four, {uv, up, data: Array.isArray(open) ? open.map(o => [ink, dim, glow, o]) : [ink, dim, glow, open]});
const round = ({x, y, z, way}, a, r) => { const v = Math.cos(a) * r; return [x - Math.sin(way) * v, y + Math.cos(way) * v, z + MID + Math.sin(a) * r]; };
const ahead = (p, d) => ({...p, x: p.x + Math.cos(p.way) * d, y: p.y + Math.sin(p.way) * d});

// A rib round the glass at p, so `wide` and `deep`, with `n` sides.
function rib(tools, p, n, wide, inner, outer, ink) {
  const q = ahead(p, wide), all = Math.PI - 2 * FLOOR;
  for (let k = 0; k < n; k++) {
    const [a, b] = [k, k + 1].map(k => FLOOR + all * k / n), light = .74 + .34 * Math.sin((a + b) / 2);
    put(tools, [round(p, a, inner), round(p, b, inner), round(p, b, outer), round(p, a, outer)], ink, {dim: light});
    put(tools, [round(p, a, inner), round(p, b, inner), round(q, b, inner), round(q, a, inner)], ink, {dim: light * .7});
    if (n > 8) put(tools, [round(p, a, outer), round(p, b, outer), round(q, b, outer), round(q, a, outer)], ink, {dim: light * 1.1, up: 1});
  }
}
// Two legs that stand apart, with a cross between them, down to the floor.
function legs(tools, p) {
  const {across, high} = tools, W = .055, feet = [-1, 1].map(s => { const [x, y] = across(p, s * .82), z = high(x, y) / 16 - .1; return {top: s * .46, low: s * .82, z, tall: p.z - .36 - z}; });
  if (Math.min(...feet.map(f => f.tall)) < .35) return;
  const at = (v, u, z) => { const [x, y] = across(p, v); return [x + Math.cos(p.way) * u, y + Math.sin(p.way) * u, z]; }, top = p.z - .3;
  for (const f of feet) {
    const ring = (v, z, w) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([a, b]) => at(v + a, b, z));
    for (const [v0, z0, w0, v1, z1, w1] of [[f.low, f.z, W, f.top, top, W], [f.low, f.z, .2, f.low, f.z + .2, .1]]) { const a = ring(v0, z0, w0), b = ring(v1, z1, w1); for (let k = 0; k < 4; k++) put(tools, [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], LEG, {dim: [1, .8, 1.15, .9][k]}); }
  }
  const [l, r] = feet;
  for (const [a, b] of [[l, r], [r, l]]) { const h = a.z + a.tall * .2, H = top - .1, v = a.low + (a.top - a.low) * .2, V = b.top; put(tools, [at(v, 0, h), at(V, 0, H), at(V, 0, H + .05), at(v, 0, h + .05)], LEG, {dim: .9}); }
}

export function railway(tools, map) {
  const {at, inside, across, glass} = tools, {rail: {long, stops, bores, step}} = map, wrap = d => (d % long + long) % long;
  // The line in parts, from each end of a tunnel or a station to the next.
  const cuts = [...new Set([0, ...bores.flatMap(b => [b.from * step, b.to * step]), ...stops.flatMap(s => [s.at - REACH, s.at + REACH])].map(d => +wrap(d).toFixed(4)))].sort((a, b) => a - b), berth = d => stops.some(s => Math.abs(wrap(d - s.at + long / 2) - long / 2) < REACH);
  let count = 0;
  cuts.forEach((from, k) => {
    const to = cuts[k + 1] ?? long, many = Math.max(1, Math.round((to - from) / PIECE)), mid = (from + to) / 2, dug = inside(mid) > 0, stop = berth(mid);
    for (let n = 0; n < many; n++, count++) {
      const d = from + (to - from) * n / many, e = from + (to - from) * (n + 1) / many, p = at(d), q = at(e), open = dug ? [d, d, e, e].map(d => Math.exp(-Math.max(0, inside(d)) * 1.6)) : 1;
      const strip = (v, w, h, ink, more) => put(tools, [across(p, v, h), across(p, w, h), across(q, w, h), across(q, v, h)], ink, {open, up: 1, uv: [[v, d], [w, d], [w, e], [v, e]], ...more});
      const half = dug ? .37 : Math.cos(FLOOR) * R;
      strip(-half, half, DECK, PLATES), strip(-.03, .03, DECK + .012, STRIP, {glow: .85});
      for (const s of [-1, 1]) {
        strip(s * .168, s * .226, .03, RAIL, {dim: 1.1});
        put(tools, [across(p, s * .168, DECK), across(q, s * .168, DECK), across(q, s * .168, .03), across(p, s * .168, .03)], DARK, {open: dug ? [open[0], open[2], open[2], open[0]] : 1});
      }
      if (dug) continue;
      for (let k = 0; k < 4; k++) { const [a, b] = [k, k + 1].map(k => Math.PI - FLOOR + (Math.PI + 2 * FLOOR) * k / 4); put(tools, [round(p, a, R), round(q, a, R), round(q, b, R), round(p, b, R)], TROUGH, {dim: k % 3 ? .7 : 1}); }
      if (count % 4 === 2) legs(tools, p);
      if (stop) continue;
      for (const s of [-1, 1]) strip(s * (half - .07), s * (half + .02), DECK + .03, BRASS, {dim: .9});
      for (const [a, w] of [[.62, .035], [Math.PI / 2, .014], [Math.PI - .62, .035]]) put(tools, [round(p, a - w, R - .015), round(q, a - w, R - .015), round(q, a + w, R - .015), round(p, a + w, R - .015)], IRON, {dim: .8});
      const N = 8, all = Math.PI - 2 * FLOOR;
      for (let k = 0; k < N; k++) {
        const [a, b] = [k, k + 1].map(k => FLOOR + all * k / N), out = (p, a) => [-Math.sin(p.way) * Math.cos(a), Math.cos(p.way) * Math.cos(a), Math.sin(a), 0];
        glass.quad(0, [round(p, a, R), round(q, a, R), round(q, b, R), round(p, b, R)], {uv: [[d, k], [e, k], [e, k + 1], [d, k + 1]], data: [out(p, a), out(q, a), out(q, b), out(p, b)]});
      }
      if (count % 6 === 3) rib(tools, p, 10, .05, R - .045, R + .02, DARK);  // few of them, or they'd hide what's outside
      else if (count % 6 === 0) {
        rib(tools, p, 14, .085, R - .08, R + .06, BRASS);
        for (const a of [.62, Math.PI - .62]) {  // a lamp at each side of the large ones
          const spot = (r, w, u) => round(ahead(p, u), a + w, r);
          put(tools, [spot(R - .13, -.05, -.02), spot(R - .13, .05, -.02), spot(R - .1, .05, -.02), spot(R - .1, -.05, -.02)], LAMP, {glow: 1}), put(tools, [spot(R - .13, -.05, .105), spot(R - .13, .05, .105), spot(R - .1, .05, .105), spot(R - .1, -.05, .105)], LAMP, {glow: 1});
          put(tools, [spot(R - .13, -.05, -.02), spot(R - .13, .05, -.02), spot(R - .13, .05, .105), spot(R - .13, -.05, .105)], LAMP, {glow: 1});
        }
      }
    }
  });
}

// ---------- plates with a hole ----------

// How far it is from [v, z] along each angle to where `within` ends.
const edge = (within, v, z, a) => { let lo = 0, hi = 4; for (let n = 0; n < 18; n++) { const mid = (lo + hi) / 2; within(v + Math.cos(a) * mid, z + Math.sin(a) * mid) ? lo = mid : hi = mid; } return lo; };
// A flat plate round [v, z], from `inner(a)` to `outer(a)` out, in `n` parts. `spot(v, z)` says where that is.
function plate(tools, spot, [v, z], inner, outer, n, ink, more) {
  const at = (a, r) => spot(v + Math.cos(a) * r, z + Math.sin(a) * r);
  for (let k = 0; k < n; k++) { const [a, b] = [k / n * TAU, (k + 1) / n * TAU]; put(tools, [at(a, inner(a)), at(b, inner(b)), at(b, outer(b)), at(a, outer(a))], ink, typeof more === 'function' ? more((a + b) / 2) : more); }
}
// A ring that stands out from such a plate, from `u` to `U` ahead, so thick.
function collar(tools, spot, [v, z], r, R, u, U, n, ink) {
  const at = (a, r, u) => spot(v + Math.cos(a) * r, z + Math.sin(a) * r, u), light = a => .78 + .32 * Math.sin(a);
  for (let k = 0; k < n; k++) {
    const [a, b] = [k / n * TAU, (k + 1) / n * TAU], dim = light((a + b) / 2);
    for (const h of [u, U]) put(tools, [at(a, r, h), at(b, r, h), at(b, R, h), at(a, R, h)], ink, {dim});
    put(tools, [at(a, r, u), at(b, r, u), at(b, r, U), at(a, r, U)], ink, {dim: dim * .7}), put(tools, [at(a, R, u), at(b, R, u), at(b, R, U), at(a, R, U)], ink, {dim: dim * 1.1, up: 1});
  }
}
// Bolts round it.
function bolts(tools, spot, [v, z], r, u, n, size = .03) {
  for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU, b = v + Math.cos(a) * r, h = z + Math.sin(a) * r; put(tools, [spot(b - size, h - size, u), spot(b + size, h - size, u), spot(b + size, h + size, u), spot(b - size, h + size, u)], GOLD, {dim: 1.1}); }
}

// Where the line goes into the rock: a round bulkhead of iron and brass that the tube ends in, a little before the rock so that none of it covers that, and
// a sleeve from there to the bore. `way` is the way out.
const OUT = .34;
export function mouth(tools, {x, y, z, way}) {
  const c = Math.cos(way), s = Math.sin(way), spot = (v, h, u = 0) => [x + c * (OUT + u) - s * v, y + s * (OUT + u) + c * v, z + h];
  const arch = (v, h) => h > -.05 && (h < .5625 ? Math.abs(v) < .365 : v * v + (h - .5625) ** 2 < .133), open = a => edge(arch, 0, MID, a);
  plate(tools, spot, [0, MID], open, () => R + .3, 24, IRON, a => ({dim: .8 + .2 * Math.sin(a)}));
  collar(tools, spot, [0, MID], R - .02, R + .14, -.06, .16, 24, BRASS), bolts(tools, spot, [0, MID], R + .06, .165, 16), bolts(tools, spot, [0, MID], R - .16, .012, 16, .022);
  plate(tools, (v, h) => spot(v, h, .02), [0, MID], a => open(a) + .005, a => open(a) + .05, 24, BRASS);
  for (let k = 0; k < 24; k++) { const [a, b] = [k, k + 1].map(k => k / 24 * TAU), at = (a, u) => spot(Math.cos(a) * open(a), MID + Math.sin(a) * open(a), u); put(tools, [at(a, 0), at(b, 0), at(b, -.45), at(a, -.45)], IRON, {dim: .6}); }
  for (const v of [-.6, .6]) plate(tools, (a, h) => spot(a, h, .03), [v, .78], () => 0, () => .07, 8, LAMP, {glow: 1});
}

// ---------- a station ----------

// An airlock under a vault of glass that spans the platform and the track, with round pressure doors along its back. Across it, `v` is from the middle of the
// platform to the track, which is at LINE.
const LINE = .98, VAULT = [(LINE + .1) / 2, 1.27, .3, 1.75], TOP = .1875;  // the middle of the vault, half its width, and where it begins to bend and how much higher its crown is
export function platform(tools, {x, y, z, way, side}) {
  const {builder, MADE, high, glass, pool, pools} = tools, c = Math.cos(way), s = Math.sin(way), spot = (v, h, u = 0) => [x + c * u - s * v * side, y + s * u + c * v * side, z + h], [M, W, LOW, RISE] = VAULT;
  const bend = [[M - W, -.2], ...Array.from({length: 11}, (_, k) => { const a = Math.PI * (1 - k / 10); return [M + Math.cos(a) * W, LOW + Math.sin(a) * RISE]; }), [M + W, -.2]], tube = [LINE, MID + .06];
  const within = (v, h) => h > -.2 && Math.abs(v - M) < W && (h < LOW || ((v - M) / W) ** 2 + ((h - LOW) / RISE) ** 2 < 1);
  // The platform, with a line of brass along its edge.
  const {box, face} = builder(tools.mesh, x, y, z, way), over = ([a, b]) => side > 0 ? [a, b] : [-b, -a], block = (u, v, ...more) => box(u, over(v), ...more), L = REACH * 16, B = (M - W) * 16, F = 10;
  block([-L, L], [B, F], [-9, 3], [52, 88, 92], MADE.SLABS), face([[-L, 8.6 * side, 3.05], [L, 8.6 * side, 3.05], [L, F * side, 3.05], [-L, F * side, 3.05]], [226, 176, 78], MADE.STRIP, 1, {up: 1});
  for (const u of [-1.5, 0, 1.5]) for (const v of [M - W + .15, .4]) {  // what it stands on
    const p = spot(v, 0, u), deep = z - high(p[0], p[1]) / 16;
    if (deep > .7) block([u * 16 - 1.3, u * 16 + 1.3], [v * 16 - 1.3, v * 16 + 1.3], [-deep * 16 - 1, -9], [40, 72, 80], MADE.METAL);
  }
  // The wall at the back: three pressure doors, each a ring of brass round a lit window.
  const back = M - W + .1, wall = (h, u) => spot(back, h, u);
  put(tools, [wall(-.2, -REACH), wall(-.2, REACH), wall(1.2, REACH), wall(1.2, -REACH)], WALL), put(tools, [spot(back, 1.2, -REACH), spot(back, 1.2, REACH), spot(M - W, 1.2, REACH), spot(M - W, 1.2, -REACH)], BRASS, {up: 1}), put(tools, [spot(back + .01, 1.1, -REACH), spot(back + .01, 1.1, REACH), spot(back + .01, 1.2, REACH), spot(back + .01, 1.2, -REACH)], BRASS);
  for (const u of [-1.25, 0, 1.25]) {
    const on = d => (a, h) => spot(back + d, h, u + a), mid = [0, .62];
    plate(tools, on(.012), mid, () => 0, () => .4, 16, IRON, {dim: .75}), plate(tools, on(.03), mid, () => .3, () => .4, 16, BRASS, a => ({dim: .85 + .25 * Math.sin(a)})), plate(tools, on(.03), mid, () => 0, () => .19, 12, DOOR, {glow: 1}), plate(tools, on(.04), mid, () => .17, () => .22, 12, GOLD);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4, w = .022, p = r => [Math.cos(a) * r, .62 + Math.sin(a) * r], [q, r] = [p(.21), p(.31)], n = [-Math.sin(a) * w, Math.cos(a) * w], t = on(.045); put(tools, [t(q[0] - n[0], q[1] - n[1]), t(r[0] - n[0], r[1] - n[1]), t(r[0] + n[0], r[1] + n[1]), t(q[0] + n[0], q[1] + n[1])], GOLD); }
  }
  for (const u of [-.62, .62]) {  // benches, and lamps over the platform
    block([u * 16 - 4, u * 16 + 4], [-6.8, -4.4], [5, 5.8], [128, 84, 52], MADE.WOOD);
    for (const d of [-3, 3]) block([u * 16 + d - .4, u * 16 + d + .4], [-6.4, -4.8], [3, 5], [40, 72, 80], MADE.METAL);
    block([u * 16 - 1.6, u * 16 + 1.6], [-9.6, -6.4], [20, 22.4], [255, 214, 132], MADE.GLASS, {whole: true}), block([u * 16 - .3, u * 16 + .3], [-11, -7.7], [22.4, 23.2], [150, 106, 48], MADE.METAL);
    pool(pools, ...spot(.1, TOP + .02, u), .8, 0);
  }
  // The vault: ribs of brass, and glass between them. Its ends are glass too, with spokes from the ring round the tube.
  const STEPS = 6, turn = k => { const [v, h] = bend[k], n = h <= LOW ? [Math.sign(v - M), 0] : [(v - M) / W / W, (h - LOW) / RISE / RISE], l = Math.hypot(...n); return [-s * n[0] / l * side, c * n[0] / l * side, n[1] / l, 0]; };
  for (let n = 0; n <= STEPS; n++) {
    const u = -REACH + n * 2 * REACH / STEPS, U = u + 2 * REACH / STEPS;
    for (let k = 1; k < bend.length; k++) {
      const [a, b] = [bend[k - 1], bend[k]], small = ([v, h]) => [M + (v - M) * .95, LOW + (h - LOW) * .95], [p, q] = [small(a), small(b)], dim = .75 + .3 * Math.min(1, Math.max(0, (a[1] + b[1]) / 4));
      put(tools, [spot(...p, u - .04), spot(...q, u - .04), spot(...b, u - .04), spot(...a, u - .04)], BRASS, {dim}), put(tools, [spot(...p, u + .04), spot(...q, u + .04), spot(...b, u + .04), spot(...a, u + .04)], BRASS, {dim}), put(tools, [spot(...p, u - .04), spot(...q, u - .04), spot(...q, u + .04), spot(...p, u + .04)], BRASS, {dim: dim * .7});
      if (n < STEPS && !(k === 1)) glass.quad(1, [spot(...a, u), spot(...a, U), spot(...b, U), spot(...b, u)], {uv: [[u, k - 1], [U, k - 1], [U, k], [u, k]], data: [turn(k - 1), turn(k - 1), turn(k), turn(k)]});
    }
  }
  const sill = [spot(M + W, -.2, -REACH), spot(M + W, -.2, REACH), spot(M + W, LOW, REACH), spot(M + W, LOW, -REACH)];
  put(tools, sill, TROUGH, {dim: 1.1});
  for (const end of [-1, 1]) {
    const on = (v, h, u = 0) => spot(v, h, end * (REACH + u));
    const out = a => Math.max(R, edge(within, ...tube, a)), at = (a, r) => on(tube[0] + Math.cos(a) * r, tube[1] + Math.sin(a) * r), N = 28, face = [c * end, s * end, 0, 0];
    for (let k = 0; k < N; k++) {
      const [a, b] = [k / N * TAU, (k + 1) / N * TAU], [p, q] = [out(a), out(b)];
      if (Math.max(p, q) < R + .02) continue;
      if (Math.sin(a) < -.3) { put(tools, [at(a, R), at(b, R), at(b, q), at(a, p)], TROUGH, {dim: 1.1}); continue; }  // it's solid under the platform
      glass.quad(1, [at(a, R), at(b, R), at(b, q), at(a, p)], {uv: [[0, .1], [1, .1], [1, .9], [0, .9]], data: face});
      if (k % 4 === 0) { const w = .022, n = [-Math.sin(a) * w, Math.cos(a) * w], t = (r, s) => on(tube[0] + Math.cos(a) * r + n[0] * s, tube[1] + Math.sin(a) * r + n[1] * s); put(tools, [t(R, -1), t(p, -1), t(p, 1), t(R, 1)], DARK); }
    }
    collar(tools, on, tube, R - .06, R + .08, -.08, .1, 24, BRASS);
  }
}

// What you see from a train, built in 3D: the white viaduct, the domes with their walls and gates, the stations, and what's left of the old world.
import {best, growing, spots} from './bloom.js';
import {rng} from '../../ground.js';
import {RIBS, WALL, domes, ribAt, within} from './domes.js';

// Colours, each from 0 to 1, but for those that a builder's boxes are made of, which are from 0 to 255.
const MARBLE = [.95, .94, .92], TRIM = [.99, .97, .92], GOLD = [.84, .63, .2], STRIP = [1, .87, .54], STEEL = [.3, .34, .41], CAST = [150, 148, 150], LINING = [226, 224, 218], AQUA = [.5, .95, .88];
const WHITE = [246, 244, 239], CREAM = [226, 212, 184], TIMBER = [186, 128, 76], BRASS = [214, 162, 54], LAMP = [255, 222, 150], GREENS = [[.16, .42, .22], [.25, .54, .26], [.4, .66, .32]], PINK = [.9, .42, .66];
const SUN = [-.55, .62, .56], TURN = 2 * Math.PI, bright = ([x, y, z]) => .77 + .27 * (x * SUN[0] + y * SUN[1] + z * SUN[2]);
const TREE = {size: 1, what: 0, reach: [.8, 1.5]}, BUSH = {size: 1, what: 1, reach: [.56, .56]}, BLOSSOM = {size: 1, what: 4, reach: [.8, 1.5]}, FLOWER = {size: 1, what: 7, reach: [.56, .56]};

// Puts boxes and faces together like cabland.js's builder(), but for a `made` of 0 they're in one plain colour.
function maker({mesh, KIND, builder}, x, y, z, way) {
  const usual = builder(mesh, x, y, z, way), c = Math.cos(way), s = Math.sin(way);
  const face = (four, ink, made, dim = 1, more) => made ? usual.face(four, ink, made, dim, more) : mesh.quad(KIND.PLAIN, four.map(([u, v, h]) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16]), {data: [...ink.map(v => Math.min(1, v / 255 * dim)), 0]});
  const box = ([l, r], [b, f], [lo, hi], ink, made, more) => {
    if (made) return usual.box([l, r], [b, f], [lo, hi], ink, made, more);
    for (const [p, q, dim] of [[[r, b], [r, f], .95], [[l, f], [l, b], .8], [[r, f], [l, f], 1], [[l, b], [r, b], .85]]) face([[...p, lo], [...q, lo], [...q, hi], [...p, hi]], ink, 0, dim);
    for (const [h, dim] of [[hi, 1.08], [lo, .6]]) face([[l, b, h], [r, b, h], [r, f, h], [l, f, h]], ink, 0, dim);
  };
  return {face, box};
}

// ---------- the line ----------

// A viaduct of white stone that never ends: arches with a gold line over them, and a low wall along both sides with a strip of light. Where it's under a dome, green
// hangs down over its sides, and there are troughs with flowers.
const HALF = .6, LEDGE = .74, UNDER = -.08, BAY = 3.4, BENDS = 8, PIER = .3, RING = .1;
export function railway({mesh, small, KIND, MADE, at, high, up, across, plant}, map) {
  const {land, rail: {long}} = map, sheltered = within(land.domes), bays = Math.round(long / BAY), bay = long / bays, r = rng('viaduct');
  const spot = (d, v, h) => across(at(d), v, h), way = d => at(d).way, out = (d, s) => { const w = way(d); return [-Math.sin(w) * s, Math.cos(w) * s, 0]; };
  const stone = (four, uv, ink, n, ring = 0) => { const dim = bright(n); mesh.quad(KIND.BRIDGE, four, {uv, data: [...ink.map(v => v * dim), ring]}); };
  const plain = (to, four, ink, n, glow = 0) => { const dim = glow ? 1 : bright(n); to.quad(KIND.PLAIN, four, {data: [...ink.map(v => v * dim), glow]}); };
  const ground = (d, v) => { const [x, y] = spot(d, v, 0); return (high(x, y) - (land.field(land.pond, ...land.at(x, y)) > -.4 ? land.sunk : 0)) / 16; };
  for (let k = 0; k < bays; k++) {
    const mid = (k + .5) * bay, wide = bay / 2 - PIER, top = at(mid).z, foot = Math.min(ground(mid, 0), ground(mid, .6), ground(mid, -.6)), rise = Math.min(1.2, top - foot - .55), open = rise > .15;
    const crown = open ? -.34 - Math.max(0, rise - 1.1) : -9, bend = q => ({d: mid - Math.cos(q / BENDS * Math.PI) * wide, h: open ? crown - rise + Math.sin(q / BENDS * Math.PI) * rise : foot - top - .5});
    // The pier between this arch and the last one.
    const p = k * bay - PIER, q = k * bay + PIER, low = Math.min(...[p, q].flatMap(d => [-.7, .7].map(v => ground(d, v)))) - .5;
    for (const s of [-1, 1]) stone([[p, UNDER], [q, UNDER], [q, null], [p, null]].map(([d, h]) => { const [x, y, z] = spot(d, (HALF + .06) * s, 0); return [x, y, h === null ? low : z + h]; }), [[0, 0], [9.6, 0], [9.6, (at(p).z - low) * 16], [0, (at(p).z - low) * 16]], MARBLE, out(p, s));
    for (const [d, s] of [[p, -1], [q, 1]]) { const w = way(d), z = at(d).z; stone([[-1, UNDER], [1, UNDER], [1, null], [-1, null]].map(([v, h]) => { const [x, y] = spot(d, v * (HALF + .06), 0); return [x, y, h === null ? low : z + h]; }), [[0, 0], [21, 0], [21, (z - low) * 16], [0, (z - low) * 16]], MARBLE, [Math.cos(w) * s, Math.sin(w) * s, 0]); }
    for (let n = 0; n < BENDS; n++) {
      const a = bend(n), b = bend(n + 1), l = Math.hypot(b.d - a.d, b.h - a.h) || 1, [i, j] = [a, b].map(o => (o.d - k * bay) * 16);
      for (const s of [-1, 1]) {
        stone([spot(a.d, HALF * s, UNDER), spot(b.d, HALF * s, UNDER), spot(b.d, HALF * s, b.h), spot(a.d, HALF * s, a.h)], [[i, 0], [j, 0], [j, -b.h * 16], [i, -a.h * 16]], MARBLE, out(mid, s));
        if (open) stone([spot(a.d, (HALF + .02) * s, a.h + RING), spot(b.d, (HALF + .02) * s, b.h + RING), spot(b.d, (HALF + .02) * s, b.h), spot(a.d, (HALF + .02) * s, a.h)], [[i, 0], [j, 0], [j, 2], [i, 2]], TRIM, out(mid, s), 1);
      }
      if (open) { const w = way(mid), f = (b.h - a.h) / l; stone([spot(a.d, -HALF, a.h), spot(b.d, -HALF, b.h), spot(b.d, HALF, b.h), spot(a.d, HALF, a.h)], [[0, i], [0, j], [19, j], [19, i]], MARBLE, [Math.cos(w) * f, Math.sin(w) * f, -(b.d - a.d) / l]); }
    }
  }
  const pieces = Math.round(long / 1.1), piece = long / pieces, maglev = up > 0;
  for (let k = 0; k < pieces; k++) {
    const a = k * piece, b = a + piece, m = a + piece / 2, strip = (from, to, h, g, ink, n, glow, to2 = mesh) => plain(to2, [spot(a, from, h), spot(b, from, h), spot(b, to, g), spot(a, to, g)], ink, n, glow);
    mesh.quad(KIND.BUILT, [spot(a, -.54, -.04), spot(b, -.54, -.04), spot(b, .54, -.04), spot(a, .54, -.04)], {uv: [[a, 0], [b, 0], [b, 1], [a, 1]], data: [.77, .75, .72, MADE.SLABS]});
    for (const s of [-1, 1]) {  // the low wall
      const o = out(m, s), i = out(m, -s);
      strip(.52 * s, .52 * s, -.04, .15, MARBLE, i), strip(.52 * s, LEDGE * s, .15, .15, TRIM, [0, 0, 1]), strip(LEDGE * s, LEDGE * s, .15, .02, TRIM, o), strip(LEDGE * s, HALF * s, .02, -.06, MARBLE, [0, 0, -.6]);
      strip(.515 * s, .515 * s, .07, .105, STRIP, i, 1), strip((HALF + .012) * s, (HALF + .012) * s, -.1, -.15, GOLD, o);
      if (maglev) strip(.17 * s, .27 * s, .05, .05, TRIM, [0, 0, 1]), strip(.17 * s, .17 * s, -.04, .05, STEEL, i), strip(.27 * s, .27 * s, .05, -.04, STEEL, o);
      else strip(.175 * s, .225 * s, .035, .035, [.78, .8, .84], [0, 0, 1]), strip(.225 * s, .225 * s, .035, -.03, GOLD, o), strip(.175 * s, .175 * s, -.03, .035, GOLD, i);
    }
    if (maglev) strip(-.05, .05, -.02, -.02, AQUA, [0, 0, 1], 1);
    else for (let n = 0; n < 3; n++) { const d = a + (n + .5) / 3 * piece; plain(small, [spot(d - .06, -.36, -.03), spot(d + .06, -.36, -.03), spot(d + .06, .36, -.03), spot(d - .06, .36, -.03)], [.62, .43, .27], [0, 0, 1]); }
    const {x, y} = at(m), deep = sheltered(x, y);
    if (deep < .9 || map.rail.stops.some(s => Math.hypot(s.x - x, s.y - y) < 2.6)) continue;
    for (const s of [-1, 1]) {
      strip((LEDGE + .01) * s, (LEDGE + .01) * s, .17, .06, GREENS[k % 2], out(m, s), 0, small);  // green that hangs down over it
      for (let n = 0; n < 9; n++) {
        const d = a + (n + r()) / 9 * piece, w = .025 + r() * .035, l = .14 + r() * r() * .5, v = (LEDGE + .013 + n * .001) * s, ink = r() < .12 ? PINK : GREENS[Math.floor(r() * 3)];
        plain(small, [spot(d - w, v, .16), spot(d + w, v, .16), spot(d + w * .7, v, .16 - l), spot(d - w * .7, v, .16 - l)], ink, out(m, s));
      }
      if (k % 2 === (s > 0 ? 1 : 0)) { const [p, q, z] = spot(m, (LEDGE - .03) * s, .1), luck = r(); plant(small, .3 + r() * .14, luck < .4 ? FLOWER : BUSH, p, q, z); }
    }
  }
}

// ---------- a dome ----------

const SHELL = [0, .16, .31, .46, .62, .78, .94, 1.08, 1.22, 1.5];  // how far up its rows of glass are, as angles
const INNER = 13 / 16, THICK = 5.5 / 16, ASIDE = INNER + THICK, PITCH = 1.95;  // half as wide as a gate is, the towers beside it, how far out those stand, and how high no glass is over the track
// The spot of its glass that's so far round and so far up, and the way it faces there. Its foot is on top of the wall.
const shell = ({x, y, R, level, high}) => { const z = (level + WALL) / 16, H = high / 16; return (a, t, more = 0) => { const c = Math.cos(a) * Math.cos(t), s = Math.sin(a) * Math.cos(t), u = Math.sin(t), l = Math.hypot(c / R, s / R, u / H), n = [c / R / l, s / R / l, u / H / l]; return {n, p: [x + c * R + n[0] * more, y + s * R + n[1] * more, z + u * H + n[2] * more]}; }; };
// Whether a spot is within the way through a gate, where there's no glass.
const throughGate = gates => ([x, y, z]) => gates.some(g => { const a = x - g.x, b = y - g.y, c = Math.cos(g.way), s = Math.sin(g.way); return Math.abs(a * c + b * s) < 1.7 && Math.abs(b * c - a * s) < ASIDE && z < g.z / 16 + PITCH; });

function ribs({mesh, KIND}, dome) {
  const on = shell(dome), gone = throughGate(dome.gates), bar = (one, two, side, w, deep) => {  // a beam from one spot to the next, `w` to each side
    const [a, b] = [one, two].map(({p, n}) => [[-w, 0], [w, 0], [w, -deep], [-w, -deep]].map(([i, j]) => p.map((v, k) => v + side[k] * i + n[k] * j))), {n} = one;
    for (const [i, j, to] of [[0, 1, n], [1, 2, side], [2, 3, n.map(v => -v)], [3, 0, side.map(v => -v)]]) { const dim = bright(to) * (i === 2 ? 1.15 : 1); mesh.quad(KIND.PLAIN, [a[i], a[j], b[j], b[i]], {data: [...STEEL.map(v => v * dim), 0]}); }
  };
  for (let k = 0; k < RIBS; k++) for (let n = 0, a = ribAt(k); n < 11; n++) {
    const [t, u] = [n, n + 1].map(q => q / 11 * 1.5), one = on(a, t, .06);
    if (!gone(one.p)) bar(one, on(a, u, .06), [-Math.sin(a), Math.cos(a), 0], .1, .2);
  }
  for (const [t, w] of [[.02, .09], [.31, .05], [.62, .05], [.94, .05], [1.22, .07]]) for (let k = 0, many = t > 1 ? 16 : 32; k < many; k++) {
    const one = on(k / many * TURN, t, .03), two = on((k + 1) / many * TURN, t, .03), [x, y, z] = two.p.map((v, q) => v - one.p[q]), l = Math.hypot(x, y, z), [a, b, c] = one.n;
    if (!gone(one.p) && !gone(two.p)) bar(one, two, [y * c - z * b, z * a - x * c, x * b - y * a].map(v => v / l), w, .1);
  }
  for (const t of [.31, .62, .94]) for (let k = 0; k < RIBS; k++) {  // a lamp where they cross
    const {p, n} = on(ribAt(k), t, -.18), s = .09;
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) for (const f of [-1, 1]) { const o = 3 - i - j, four = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([g, h]) => { const q = [...p]; q[i] += g * s, q[j] += h * s, q[o] += f * s; return q; }); mesh.quad(KIND.PLAIN, four, {data: [...STRIP, 1]}); }
  }
  // The hub: a ring of steel with a line of gold and a round lantern on it.
  const {x, y, level, high} = dome, z = (level + WALL + high) / 16, r = Math.max(.7, dome.R * .075), ring = (a, p) => [x + Math.cos(a) * p, y + Math.sin(a) * p];
  for (let k = 0; k < 16; k++) {
    const [a, b] = [k, k + 1].map(q => q / 16 * TURN), n = [Math.cos(a), Math.sin(a), 0], wall = (p, q, lo, hi, ink, to, glow = 0) => mesh.quad(KIND.PLAIN, [[...ring(a, p), lo], [...ring(b, p), lo], [...ring(b, q), hi], [...ring(a, q), hi]], {data: [...ink.map(v => v * (glow ? 1 : bright(to))), glow]});
    wall(r, r, z - .12, z + .2, STEEL, n), wall(r * 1.02, r * 1.02, z + .02, z + .1, GOLD, n), wall(r, r * .55, z + .2, z + .26, STEEL, [0, 0, 1]), wall(r, r * .55, z - .12, z - .12, STRIP, [0, 0, -1], 1);
    wall(r * .55, r * .5, z + .26, z + .6, STRIP, n, 1), wall(r * .58, 0, z + .6, z + .95, GOLD, [n[0] * .6, n[1] * .6, .8]);
  }
}
// Its wall of grey stone, white within, from one gate to the next, with a buttress under every rib.
function walls(tools, dome) {
  const {mesh, KIND, MADE, high} = tools;
  const {x: cx, y: cy, R, level, gates} = dome, top = (level + WALL) / 16 + .02, foot = (x, y) => high(x, y) / 16 - .4;
  const stretch = (points, top, sides = [-1, 1]) => {
    let far = 0;
    for (let k = 1; k < points.length; k++) {
      const [a, b] = [points[k - 1], points[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0], T = .16;
      for (const s of sides) {
        const low = [a, b].map(p => foot(p[0] + n[0] * s * .6, p[1] + n[1] * s * .6)), p = (q, z) => [q[0] + n[0] * T * s, q[1] + n[1] * T * s, z], dim = bright(n.map(v => v * s)), ink = s > 0 ? CAST : LINING;
        mesh.quad(KIND.BRIDGE, [p(a, low[0]), p(b, low[1]), p(b, top), p(a, top)], {uv: [[far, low[0]], [far + l, low[1]], [far + l, top], [far, top]].map(([u, v]) => [u * 8, (top - v) * 11]), data: [...ink.map(v => v / 255 * dim), 0]});
        const o = (q, z) => [q[0] + n[0] * (T + .012) * s, q[1] + n[1] * (T + .012) * s, z];
        mesh.quad(KIND.PLAIN, [o(a, top - .17), o(b, top - .17), o(b, top - .11), o(a, top - .11)], {data: [...STRIP, 1]});
      }
      mesh.quad(KIND.PLAIN, [[a, -T], [b, -T], [b, T], [a, T]].map(([q, t]) => [q[0] + n[0] * t, q[1] + n[1] * t, top]), {data: [.74, .73, .73, 0]});
      far += l;
    }
  };
  // The towers of a gate, as seen from the middle: the one that comes first going round, and the other.
  const round = a => ((a % TURN) + TURN) % TURN, sides = g => [-1, 1].map(s => { const x = g.x - Math.sin(g.way) * ASIDE * s, y = g.y + Math.cos(g.way) * ASIDE * s; return {x, y, a: Math.atan2(y - cy, x - cx)}; }).sort((p, q) => Math.sin(p.a - g.a) - Math.sin(q.a - g.a));
  const all = gates.map(g => ({g, a: round(g.a), towers: sides(g)})).sort((p, q) => p.a - q.a), spot = a => [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
  const arc = (from, to) => { const many = Math.max(1, Math.ceil((to - from) * R / .8)); return Array.from({length: many + 1}, (_, k) => spot(from + (to - from) * k / many)); };
  if (!all.length) stretch(arc(0, TURN), top);
  all.forEach((one, k) => {
    const next = all[(k + 1) % all.length], [, p] = one.towers, [q] = next.towers, from = round(p.a), span = round(q.a - p.a) || TURN, line = arc(from, from + span);
    stretch([[p.x, p.y], ...line.slice(1, -1), [q.x, q.y]], top);
    stretch([[one.towers[0].x, one.towers[0].y], [p.x, p.y]], one.g.z / 16 - .12);  // it goes on under the track
  });
  for (let k = 0; k < RIBS; k++) {
    const a = ribAt(k), [x, y] = spot(a);
    if (gates.some(g => Math.hypot(g.x - x, g.y - y) < 1.75)) continue;
    const low = foot(x + Math.cos(a) * .5, y + Math.sin(a) * .5) * 16, {face, box} = maker(tools, x, y, 0, a), lid = level + WALL;
    for (const s of [-1, 1]) face([[2, 3.2 * s, low], [9, 3.2 * s, low], [5, 3.2 * s, lid - 3], [2, 3.2 * s, lid]], CAST, MADE.SLABS, s > 0 ? 1.02 : .86);
    face([[9, -3.2, low], [9, 3.2, low], [5, 3.2, lid - 3], [5, -3.2, lid - 3]], CAST, MADE.SLABS, 1.1), face([[5, -3.2, lid - 3], [5, 3.2, lid - 3], [1, 3.2, lid + 1], [1, -3.2, lid + 1]], CAST, MADE.SLABS, 1.25);
    box([5.4, 6.4], [-.7, .7], [lid - 8, lid - 5], LAMP, MADE.GLASS, {whole: true});
  }
}
// A gate: an arch of white stone lined with gold, between two round towers with golden caps, and light in it all the way through.
function gate(tools, g, level) {
  const {mesh, KIND, MADE, high, pools, pool} = tools, z = g.z / 16, {face, box} = maker(tools, g.x, g.y, z, g.way), W = INNER * 16, SPRING = 13, UP = 10, LID = 30, D = 7, N = 10;
  const arch = k => k <= 0 ? [-W, -1] : k > N ? [W, -1] : [-Math.cos((k - 1) / (N - 1) * Math.PI) * W, SPRING + Math.sin((k - 1) / (N - 1) * Math.PI) * UP];
  const glow = (four, ink = LAMP) => mesh.quad(KIND.PLAIN, four.map(([u, v, h]) => [g.x + (u * Math.cos(g.way) - v * Math.sin(g.way)) / 16, g.y + (u * Math.sin(g.way) + v * Math.cos(g.way)) / 16, z + h / 16]), {data: [...ink.map(v => v / 255), 1]});
  for (let k = 0; k <= N; k++) {
    const [a, b] = [arch(k), arch(k + 1)], out = ([v, h]) => [v * 1.09, h < 0 ? h : SPRING + (h - SPRING) * 1.14 + .3];
    for (const s of [-1, 1]) {
      if (k && k < N) face([[D * s, a[0], a[1]], [D * s, b[0], b[1]], [D * s, b[0], LID], [D * s, a[0], LID]], WHITE, 0, s > 0 ? 1 : .94);
      face([[(D + .5) * s, ...a], [(D + .5) * s, ...b], [(D + .5) * s, ...out(b)], [(D + .5) * s, ...out(a)]], BRASS, 0, 1.05);
    }
    face([[-D - .5, ...a], [D + .5, ...a], [D + .5, ...b], [-D - .5, ...b]], CREAM, 0, .86);
    if (k && k < N) for (const u of [-4, 0, 4]) glow([[u - .6, a[0] * .985, a[1] - .2], [u + .6, a[0] * .985, a[1] - .2], [u + .6, b[0] * .985, b[1] - .2], [u - .6, b[0] * .985, b[1] - .2]]);
  }
  box([-D - .8, D + .8], [-W - 1, W + 1], [LID, LID + 2], WHITE, 0), box([-D - 1, D + 1], [-W - 1, W + 1], [LID - 2.2, LID - 1.2], BRASS, 0);
  for (const s of [-1, 1]) for (const f of [-1, 1]) glow([[(D + .9) * f, s * 5, LID - 1], [(D + .9) * f, s * 1.4, LID - 1], [(D + .9) * f, s * 1.4, LID + .4], [(D + .9) * f, s * 5, LID + .4]]);
  // The towers.
  const TALL = 40, R = THICK * 16 + 1.2, M = 12, ring = (v, r, h) => Array.from({length: M}, (_, k) => { const a = (k + .5) / M * TURN; return [Math.cos(a) * r, v + Math.sin(a) * r, h]; });
  for (const s of [-1, 1]) {
    const v = ASIDE * 16 * s, [x, y] = [g.x - Math.sin(g.way) * ASIDE * s, g.y + Math.cos(g.way) * ASIDE * s], low = Math.min(high(x, y), level) - g.z - 8;
    const band = (r, a, q, b, ink, made, lit) => { const [p, o] = [ring(v, r, a), ring(v, q, b)]; for (let k = 0; k < M; k++) { const n = (k + 1) % M, w = (k + 1) / M * TURN + g.way, dim = bright([Math.cos(w), Math.sin(w), b === a ? 1 : .2]); lit ? glow([p[k], p[n], o[n], o[k]], ink) : face([p[k], p[n], o[n], o[k]], ink, made, dim); } };
    band(R, low, R, TALL - 9, WHITE, 0), band(R * .9, TALL - 9, R * .9, TALL - 4, LAMP, 0, true), band(R, TALL - 4, R, TALL - 2, WHITE, 0), band(R + .9, TALL - 2, R + .9, TALL - .6, BRASS, 0), band(R + .9, TALL - .6, R * .94, TALL - .6, BRASS, 0), band(R + .5, TALL - 10, R + .5, TALL - 9, BRASS, 0), band(R + .5, TALL - 9, R * .8, TALL - 9, BRASS, 0), band(R + .4, 9, R + .4, 10.2, BRASS, 0);
    for (let k = 0; k < M; k += 3) { const a = (k + .5) / M * TURN, b = (k + 1.5) / M * TURN, q = R * .985 + .3, p = [a, b].map(w => [Math.cos(w) * q, v + Math.sin(w) * q]); face([[...p[0], TALL - 9], [...p[1], TALL - 9], [...p[1], TALL - 4], [...p[0], TALL - 4]], WHITE, 0, .9), glow([[...p[0], 14], [...p[1], 14], [...p[1], 24], [...p[0], 24]]); }
    for (let n = 0; n < 4; n++) { const [a, b] = [n, n + 1].map(q => q / 4 * Math.PI / 2); band(R * Math.cos(a), TALL - .6 + Math.sin(a) * R * 1.15, R * Math.cos(b), TALL - .6 + Math.sin(b) * R * 1.15, BRASS.map(c => c * (.86 + n * .06)), 0); }
    box([-.35, .35], [v - .35, v + .35], [TALL + R, TALL + R + 4], BRASS, 0);
    pool(pools, x, y, (Math.max(high(x, y), 0)) / 16 + .12, 2, .1);
  }
  for (const u of [-1.3, 0, 1.3]) pool(pools, g.x + Math.cos(g.way) * u, g.y + Math.sin(g.way) * u, z + .02, 1.1, .1);
}

// ---------- what's left of the old world ----------

// A tower of bare concrete, broken off higher here and lower there, with holes where its windows were.
function ruin(tools, [x, y, {kind, high}], foot) {
  const r = rng(`${kind} ${x.toFixed(2)}`), n = kind === 'sol-ruin-0' || kind === 'sol-ruin-3' ? 2 : 3, wide = 13 + r() * 5, STOREY = 9, top = high * (.75 + r() * .4), {MADE} = tools, {face, box} = maker(tools, x, y, foot / 16 - .3, r() * TURN);
  const lean = Array.from({length: n * n}, () => Math.max(1, Math.round(top * (.3 + .7 * r()) / STOREY))), at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : lean[j * n + i], ink = [[126, 116, 108], [140, 126, 112], [112, 104, 102]][Math.floor(r() * 3)], HOLE = [44, 40, 44], o = n * wide / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [l, b, h] = [i * wide - o, j * wide - o, at(i, j)], R = l + wide, F = b + wide;
    for (const [p, q, near, dim] of [[[R, b], [R, F], at(i + 1, j), .92], [[l, F], [l, b], at(i - 1, j), .8], [[R, F], [l, F], at(i, j + 1), 1.05], [[l, b], [R, b], at(i, j - 1), .74]]) {
      if (near >= h) continue;
      face([[...p, near * STOREY], [...q, near * STOREY], [...q, h * STOREY], [...p, h * STOREY]], ink, MADE.SLABS, dim);
      const [u, v] = [(p[1] - q[1]) / wide * -.25, (q[0] - p[0]) / wide * -.25], on = (f, z) => [p[0] + (q[0] - p[0]) * f + u, p[1] + (q[1] - p[1]) * f + v, z];
      for (let s = near; s < h; s++) for (const [f, g] of [[.1, .45], [.55, .9]]) if (r() < .86) { const lo = s * STOREY + 2.4, hi = lo + (s === h - 1 && r() < .5 ? 7 : 4.8); face([on(f, lo), on(g, lo), on(g, hi), on(f, hi)], HOLE, 0, dim); }
    }
    box([l, R], [b, F], [h * STOREY - .8, h * STOREY], ink, MADE.SLABS);
    for (let k = 0; k < 3; k++) { const a = l + 1 + r() * (wide - 2), c = b + 1 + r() * (wide - 2); box([a - .25, a + .25], [c - .25, c + .25], [h * STOREY, h * STOREY + 2 + r() * 6], [118, 66, 44], 0); }  // iron that sticks out
  }
  for (let k = 0; k < 5; k++) { const a = r() * TURN, d = o + 4 + r() * 12, s = 2 + r() * 4; box([Math.cos(a) * d - s, Math.cos(a) * d + s], [Math.sin(a) * d - s, Math.sin(a) * d + s], [-2, 5 + s * r()], ink, MADE.SLABS, {}); }
}
// A ship that lies on its side where the water left it, red with rust below its line.
function wreck({mesh, KIND}, [x, y, {kind}], foot) {
  const r = rng(`${kind} ${x.toFixed(2)}`), big = kind === 'sol-wreck-2', L = big ? 6.4 : 3.6, W = L * .13, H = L * .17, way = r() * TURN, roll = (.18 + r() * .16) * (r() < .5 ? -1 : 1), pitch = (r() - .5) * .1, [c, s, a, b] = [Math.cos(way), Math.sin(way), Math.cos(roll), Math.sin(roll)];
  const place = ([u, v, h]) => { const q = v * a - h * b, z = v * b + h * a + u * pitch; return [x + u * c - q * s, y + u * s + q * c, foot / 16 + z - H * .22]; };
  const face = (four, ink) => { const p = four.map(place), [e, f] = [1, 3].map(k => p[k].map((v, i) => v - p[0][i])), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, dim = bright(n.map(v => v / l)); mesh.quad(KIND.PLAIN, p, {data: [...ink.map(v => v * dim), 0]}); };
  const RUST = [.5, .27, .18], HULL = [.36, .36, .38], DECK = [.44, .33, .25], PALE = [.66, .62, .56], N = 9;
  const rib = k => { const t = k / N * 2 - 1, w = W * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3)) * (t < -.8 ? .9 : 1), top = H * (1 + .35 * Math.max(0, t) ** 2); return {u: t * L / 2, w, top}; };
  for (let k = 0; k < N; k++) {
    const p = rib(k), q = rib(k + 1), dim = .88 + r() * .2;
    for (const f of [-1, 1]) {
      const strip = (lo, hi, i, j, ink) => { const four = [[p.u, p.w * i * f, p.top * lo], [q.u, q.w * i * f, q.top * lo], [q.u, q.w * j * f, q.top * hi], [p.u, p.w * j * f, p.top * hi]]; if (k !== 3 || lo > .5 || f < 0) face(f > 0 ? four : [...four].reverse(), ink.map(v => v * dim)); };
      strip(0, .2, .25, .75, RUST), strip(.2, .52, .75, 1, RUST), strip(.52, 1, 1, 1.04, k % 4 === 2 ? RUST : HULL);
    }
    face([[p.u, -p.w, p.top * .9], [q.u, -q.w, q.top * .9], [q.u, q.w, q.top * .9], [p.u, p.w, p.top * .9]], DECK);
  }
  const box = (l, R, w, lo, hi, ink) => { for (const [p, q] of [[[R, -w], [R, w]], [[l, w], [l, -w]], [[R, w], [l, w]], [[l, -w], [R, -w]]]) face([[...p, lo], [...q, lo], [...q, hi], [...p, hi]], ink); face([[l, -w, hi], [R, -w, hi], [R, w, hi], [l, w, hi]], ink); };
  box(-L * .38, -L * .18, W * .7, H * .9, H * 1.7, PALE), box(-L * .35, -L * .22, W * .55, H * 1.7, H * 2.15, PALE), box(-L * .31, -L * .27, W * .2, H * 2.1, H * 2.8, RUST), box(L * .16, L * .18, L * .008, H, H * 2.6, HULL), box(-L * .384, -L * .176, W * .715, H * 1.32, H * 1.48, [.14, .13, .16]);
}

// ---------- all of it ----------

export function stand(tools, map) {
  const {land} = map, {outcrops, high, pools, pool, small, mesh, plant} = tools;
  for (const d of domes(land)) {
    ribs(tools, d), walls(tools, d);
    for (const g of d.gates) gate(tools, g, d.level);
  }
  for (const one of outcrops) (one[2].kind.startsWith('sol-ruin') ? ruin : wreck)(tools, one, high(one[0], one[1]));
  // The light in the edges of the paths, and of what lies along them.
  const lit = land.domes;
  for (const s of land.streets) if (s.awake) for (let k = 8; k < s.points.length; k += 15) { const [x, y] = s.points[k]; if (lit.some(d => Math.hypot(d.x - x, d.y - y) < d.R - 2.4)) pool(pools, x, y, high(x, y) / 16 + .07, 1.05, .1 + k / s.points.length * .4); }
  for (const d of lit) for (let k = 0, many = Math.round(d.R * 1.1); k < many; k++) { const a = k * 2.4, q = d.R * Math.sqrt((k + .5) / many) * .92, x = d.x + Math.cos(a) * q, y = d.y + Math.sin(a) * q; pool(pools, x, y, high(x, y) / 16 + .1, 2.4, .1); }  // and of the lamps in the glass
  // The tall flowers of a seed storm, which aren't seen until it comes: those of the map, and more by the line.
  const free = growing(land), tall = (x, y, z, size) => plant(mesh, size, {what: 8, reach: [.72, 2.6]}, x, y, z / 16);
  for (const d of domes(land)) for (const p of best(spots(d, free))) tall(p.x, p.y, p.z, 2.1);
  for (let n = 0; n < map.rail.line.length; n += 9) {
    const luck = rng(`tall ${n}`), [x, y] = map.rail.line[n], a = x + (luck() - .5) * 14, b = y + (luck() - .5) * 14, z = free(a, b);
    if (z !== null) tall(a, b, z, 1 + luck() * .8);
  }
  // Along the line: dry stalks on the waste, and flowers in the gardens.
  const {line, stops} = map.rail, r = rng('beside the line'), inside = within(lit), clear = (x, y) => { const [u, v] = land.at(x, y); return land.field(land.clear, u, v) > .2 && land.field(land.pond, u, v) < -.3; };
  for (let n = 0; n < line.length - 1; n++) {
    const [x, y] = line[n], [p, q] = line[n + 1], l = Math.hypot(p - x, q - y) || 1;
    for (let k = 0; k < 2; k++) {
      const v = (1.05 + r() * r() * 5) * (r() < .5 ? -1 : 1), a = x - (q - y) / l * v, b = y + (p - x) / l * v, deep = inside(a, b), luck = r(), size = r();
      if (Math.abs(deep) < .9 || !clear(a, b) || stops.some(s => Math.hypot(s.x - a, s.y - b) < 2)) continue;
      const z = high(a, b) / 16;
      if (deep > 0) { if (luck < .55) plant(mesh, .35 + size * .4, luck < .3 ? FLOWER : BUSH, a, b, z); continue; }
      if (luck < .1) plant(mesh, .3 + size * .9, {what: 2, reach: [.56, .56]}, a, b, z);
      else if (luck < .7) for (let m = 0; m < 5; m++) {  // a tuft of dry stalks
        const w = r() * TURN, h = .1 + r() * .2, dim = .7 + r() * .4, i = Math.cos(w) * .02, j = Math.sin(w) * .02, lean = .02 + r() * .08;
        small.quad(tools.KIND.PLAIN, [[a + i, b + j, z - .02], [a - i, b - j, z - .02], [a - i * .3 + j * lean * 50, b - j * .3 - i * lean * 50, z + h], [a + i * .3 + j * lean * 50, b + j * .3 - i * lean * 50, z + h]], {data: [.62 * dim, .52 * dim, .34 * dim, 0]});
      }
    }
  }
}
// The panes of the domes, cut small, so that they can be drawn from the furthest to the nearest. Kind 1 is a dome's.
export function glass({glass: panes}, map) {
  for (const d of domes(map.land)) {
    const on = shell(d), gone = throughGate(d.gates), many = d.center ? 16 : 32;
    const put = (a, b, t, u, deep) => {
      const four = [[a, t], [b, t], [b, u], [a, u]].map(p => ({...on(...p), uv: [p[0] / TURN * RIBS * (d.center ? 1 : 2), p[1] / .155]})), cut = [...four.map(q => q.p), on((a + b) / 2, (t + u) / 2).p].filter(gone).length;
      if (cut === 5 || cut && deep > 3) return;
      const wide = d.gates.some(g => Math.hypot(four[0].p[0] - g.x, four[0].p[1] - g.y) < 4 && t < .4);
      if (deep < 4 && (cut || wide && deep < 2)) { const m = (a + b) / 2, n = (t + u) / 2; put(a, m, t, n, deep + 1), put(m, b, t, n, deep + 1), put(a, m, n, u, deep + 1), put(m, b, n, u, deep + 1); return; }
      panes.quad(1, four.map(q => q.p), {uv: four.map(q => q.uv), data: four.map(q => [...q.n, 0])});
    };
    for (let k = 1; k < SHELL.length; k++) { const n = k > 6 ? many / 2 : many; for (let q = 0; q < n; q++) put(q / n * TURN, (q + 1) / n * TURN, SHELL[k - 1], SHELL[k], 0); }
  }
}
// A station: a hall on ribs of timber, with a roof of glass, ferns and flowers along its back and a tree at either end.
export function platform(tools, {x, y, z, way, side}) {
  const {mesh, glass: panes, MADE, KIND, high, plant, pools, pool} = tools, {face, box} = maker(tools, x, y, z, way), c = Math.cos(way), s = Math.sin(way), foot = high(x, y) - z * 16 - 6, across = (v, w) => side > 0 ? [v, w] : [-w, -v], spot = (u, v, h) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16];
  box([-29, 29], [-6.5, 6.5], [-3, 3], CREAM, MADE.SLABS), box([-27, 27], [-5.4, 5.4], [foot, -3], WHITE, MADE.SLABS);
  for (const [a, b, ink, glow] of [[4.3, 5.2, BRASS, 0], [5.6, 6, LAMP, 1]]) mesh.quad(KIND.PLAIN, [spot(-29, a * side, 3.08), spot(29, a * side, 3.08), spot(29, b * side, 3.08), spot(-29, b * side, 3.08)], {data: [...ink.map(v => v / 255), glow]});
  // An arch goes from a foot at the back over to the edge by the track, where it rests on a slim column.
  const N = 8, arch = k => { const a = k / N * Math.PI; return [(-.7 - Math.cos(a) * 5.9) * side, 13 + Math.sin(a) * 9.5]; };
  for (let u = -24; u <= 24; u += 8) {
    for (let k = 0; k < N; k++) {
      const [a, b] = [arch(k), arch(k + 1)], thin = ([v, h]) => [v * .94 - .05 * side, h - 1.3];
      for (const f of [-.5, .5]) face([[u + f, ...a], [u + f, ...b], [u + f, ...thin(b)], [u + f, ...thin(a)]], TIMBER, MADE.WOOD, f > 0 ? .96 : .84);
      face([[u - .5, ...thin(a)], [u + .5, ...thin(a)], [u + .5, ...thin(b)], [u - .5, ...thin(b)]], TIMBER, MADE.WOOD, .72), face([[u - .5, ...a], [u + .5, ...a], [u + .5, ...b], [u - .5, ...b]], TIMBER, MADE.WOOD, 1.1);
      if (u < 24) { const four = [[u + .5, ...a], [u + 7.5, ...a], [u + 7.5, ...b], [u + .5, ...b]], w = (k + .5) / N * Math.PI, n = [s * Math.cos(w) * side, -c * Math.cos(w) * side, Math.sin(w), 0]; panes.quad(2, four.map(p => spot(...p)), {uv: [[0, k / 2], [1, k / 2], [1, (k + 1) / 2], [0, (k + 1) / 2]], data: n}); }
    }
    for (const v of [arch(0)[0], arch(N)[0]]) box([u - .5, u + .5], [v - .5, v + .5], [3, 13.2], WHITE, 0), box([u - .8, u + .8], [v - .8, v + .8], [11.6, 12.4], BRASS, 0);
  }
  for (const v of [arch(0)[0], arch(N)[0], -.7 * side]) box([-25, 25], [v - .45, v + .45], v === -.7 * side ? [21.6, 23] : [12.6, 13.6], v === -.7 * side ? BRASS : TIMBER, 0);
  for (const u of [-20, -4, 12]) box([u - 4, u + 4], across(-6.3, -4.4), [3, 5.2], TIMBER, MADE.WOOD);  // troughs
  for (const u of [-10, 6, 20]) box([u - 3.4, u + 3.4], across(-4.6, -3.2), [4.8, 5.3], TIMBER, MADE.WOOD), box([u - 2.8, u + 2.8], across(-4.2, -3.6), [3, 4.8], WHITE, 0);
  for (const u of [-16, -8, 8, 16]) box([u - .12, u + .12], [-.82, -.58].map(v => v * side).sort((a, b) => a - b), [17, 21.6], BRASS, 0), box([u - 1, u + 1], [-1.6, .2].map(v => v * side).sort((a, b) => a - b), [15.4, 17], LAMP, MADE.GLASS, {whole: true});
  const r = rng(`station ${x.toFixed(1)}`);
  for (const u of [-23, -20.5, -18, -7, -4.5, -2, 9, 11.5, 14]) plant(mesh, .34 + r() * .14, r() < .4 ? FLOWER : BUSH, ...spot(u, -5.4 * side, 4.6));
  for (const u of [-27, 27]) plant(mesh, .72, u < 0 ? TREE : BLOSSOM, ...spot(u, -1 * side, 3)), box([u - 2, u + 2], [-1 * side - 2, -1 * side + 2], [3, 4.4], TIMBER, MADE.WOOD);
  for (const u of [-16, 0, 16]) pool(pools, ...spot(u, 0, 3.2), 1.1, .1);
}

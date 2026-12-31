// The ride in the plane, see cab.js: the plane in 3D as others see it and as its pilot does, and where the eyes are in the cockpit and from outside.
import {FLOATS, KIND, Mesh} from './cabland.js';
import {body, colours, inked, seated} from './planes.js';

const DIAL = [255, 226, 150, 1], NEEDLE = [255, 120, 80, 1];

// ---------- the plane ----------

const SUN = [.18, -.42, .89];
// Flat faces between rings of spots, one after the other, each lit by the way it faces. `ink(i, k)` is the colour from ring i on at its spot k.
function builder(mesh) {
  const face = (four, ink, out) => {
    const [p, q, r, s] = four, a = r.map((v, k) => v - p[k]), b = s.map((v, k) => v - q[k]);
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const far = Math.hypot(...n) || 1, side = out && n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1, light = ink[3] ? 1 : .66 + .42 * Math.max(-.3, (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / far * side);
    mesh.quad(KIND.PLAIN, four.map(o => o.map(v => v / 16)), {data: [...ink.slice(0, 3).map(v => Math.min(1, v / 255 * light)), ink[3] ? 1 : 0]});
  };
  const mean = all => [0, 1, 2].map(k => all.reduce((sum, p) => sum + p[k], 0) / all.length);
  const loft = (rings, ink, closed = true) => {
    const N = rings[0].length;
    rings.slice(1).forEach((to, i) => { const from = rings[i], mid = mean([...from, ...to]); for (let k = 0; k < N; k++) { const four = [from[k], from[(k + 1) % N], to[(k + 1) % N], to[k]]; face(four, ink(i, k), mean(four).map((v, k) => v - mid[k])); } });
    if (closed) for (const [ring, i, on] of [[rings[0], 0, rings[1]], [rings.at(-1), rings.length - 2, rings.at(-2)]]) { const m = mean(ring), out = m.map((v, k) => v - mean(on)[k]); for (let k = 0; k < N; k++) face([m, ring[k], ring[(k + 1) % N], m], ink(i, k), out); }
  };
  const box = ([l, r], [b, f], [lo, hi], ink) => loft([[l, lo], [l, hi]].map(([, h]) => [[l, b, h], [r, b, h], [r, f, h], [l, f, h]]), () => ink);
  return {face, loft, box};
}
const ring = (u, half, tall, mid, many = 12) => Array.from({length: many}, (_, k) => { const a = (k + .5) / many * 2 * Math.PI; return [u, Math.cos(a) * half, mid + Math.sin(a) * tall]; });
const slab = (from, to, at, thick) => [[to, at], [(from + 2 * to) / 3, at + thick], [from + (to - from) * .2, at + thick * .6], [from, at], [from + (to - from) * .2, at - thick * .3], [(from + 2 * to) / 3, at - thick * .5]];

// Parts as they're written in biomes/meadow/plane.js.
function build({loft, box}, plane, parts) {
  const ink = colours(plane);
  for (const part of parts) for (const y of part.both ? [1, -1] : [1]) {
    const {tube, wing, fin, stripe, v: off = 0} = part, look = i => ink[inked(part, i)];
    if (tube) {
      const many = Math.max(...tube.map(r => r[1])) > 1 ? 12 : 8, beside = k => { const up = Math.sin((k + 1) / many * 2 * Math.PI); return up > -.1 && up < .6; };
      loft(tube.map(([u, half, tall, mid]) => ring(u, half, tall, mid, many).map(([u, v, w]) => [u, (v + off) * y, w])), (i, k) => stripe && beside(k) && inked(part, i) === inked(part, 0) ? ink[stripe] : look(i));
    }
    if (wing) loft(wing.map(([v, back, front, w, thick]) => slab(back, front, w, thick).map(([u, w]) => [u, v * y, w])), look);
    if (fin) loft(fin.map(([w, back, front, thick]) => slab(back, front, off * y, thick).map(([u, v]) => [u, v, w])), look);
    if (part.box) box(part.box[0], part.box[1].map(v => v * y).sort((a, b) => a - b), part.box[2], look(0));
  }
}
// All of it but what turns or changes, from its parts. From `within` there's no pilot, as that's you, and there's more to see in front of you.
export function model(plane, within) {
  const mesh = new Mesh(), {face, loft, box} = builder(mesh), ink = colours(plane), lift = seated(plane);
  const {dark: DARK, steel: STEEL, wood: WOOD, pane: PANE, skin: SKIN, cap: CAP, scarf: SCARF} = ink;
  if (plane.solid) return plane.solid.body(mesh, within), mesh;
  build(builder(mesh), plane, plane.parts);
  // The cockpit: its hole with a padded edge, and the windscreen in a frame. The pilot sees the panel in front of the edge.
  const far = within ? .4 : 0;
  const hole = (grow, up) => Array.from({length: 10}, (_, k) => { const a = k / 10 * 2 * Math.PI, u = -.9 - far + Math.cos(a) * (1.75 - far + grow), v = Math.sin(a) * (1.02 + grow), [half, tall, mid] = body(plane, u); return [u, v, mid + tall * Math.sqrt(Math.max(.1, 1 - (v / half) ** 2)) + up]; });
  loft([hole(.12, 0), hole(.1, .28), hole(-.12, .28), hole(-.16, .05)], () => CAP, false);
  const floor = hole(-.14, .08); for (let k = 0; k < 10; k++) face([[-.9, 0, 1.55 + lift], floor[k], floor[(k + 1) % 10], [-.9, 0, 1.55 + lift]], [24, 22, 32]);
  // What stands in it is on a body like the first plane's, and `up` or down as much as this one's is
  const up = mesh.n;
  const foot = [[.95, -1.25, 1.2], [1.75, -.6, 1.72], [1.75, .6, 1.72], [.95, 1.25, 1.2]], head = [[.35, -1.05, 2.75], [1, -.55, 3.3], [1, .55, 3.3], [.35, 1.05, 2.75]].map(([u, v, w]) => within ? [u + .1, v * 1.12, w + .75] : [u, v, w]);
  const thick = within ? .04 : .07, bar = (p, q, r = thick) => loft([p, q].map(([u, v, w]) => [[u - r, v - r, w], [u + r, v - r, w], [u + r, v + r, w], [u - r, v + r, w]]), () => STEEL), rod = (p, q, r = thick) => loft([p, q].map(([u, v, w]) => [[u - r, v, w - r], [u + r, v, w - r], [u + r, v, w + r], [u - r, v, w + r]]), () => STEEL);
  for (let k = 0; k < 4; k++) bar(foot[k], head[k]), k < 3 && rod(head[k], head[k + 1]);
  if (!within) {
    for (let k = 0; k < 3; k++) face([foot[k], foot[k + 1], head[k + 1], head[k]], PANE);
    loft([[1.5, .5], [1.9, .72], [2.5, .78], [3.05, .55], [3.25, .15]].map(([w, r]) => ring(0, r, r, 0, 8).map(([, a, b]) => [-.95 + a, b, w])), i => i ? CAP : SKIN);
    box([-.4, -.1], [-.5, .5], [2.2, 2.55], DARK);  // goggles
    loft([[-1.5, 1.7], [-2.6, 2.1], [-3.9, 1.95], [-5.2, 2.3]].map(([u, w], n) => [[u, -.3, w], [u, .3, w + .15 * (n % 2)], [u, .3, w + .22], [u, -.3, w + .22]]), () => SCARF);
    return raise(mesh, up, lift);
  }
  // The panel under the windscreen, with dials that shine at night.
  const at = 1.18, dial = (v, w, r, turn) => {
    const round = (r, off) => Array.from({length: 10}, (_, k) => [at - off, v + Math.cos(k * Math.PI / 5) * r, w + Math.sin(k * Math.PI / 5) * r]), rim = round(r * 1.25, .02), disc = round(r, .04), mid = [at - .04, v, w];
    for (let k = 0; k < 10; k++) face([[at - .02, v, w], rim[k], rim[(k + 1) % 10], [at - .02, v, w]], STEEL), face([mid, disc[k], disc[(k + 1) % 10], mid], DARK);
    for (let k = 0; k < 8; k++) { const [c, s] = [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)], d = r * .09; face([[at - .05, v + c * r * .72 - s * d, w + s * r * .72 + c * d], [at - .05, v + c * r * .72 + s * d, w + s * r * .72 - c * d], [at - .05, v + c * r * .92 + s * d, w + s * r * .92 - c * d], [at - .05, v + c * r * .92 - s * d, w + s * r * .92 + c * d]], DIAL); }
    const [c, s] = [Math.cos(turn), Math.sin(turn)], d = r * .1;
    face([[at - .06, v - s * d, w + c * d], [at - .06, v + s * d, w - c * d], [at - .06, v + c * r * .75, w + s * r * .75], [at - .06, v + c * r * .75, w + s * r * .75]], NEEDLE);
  };
  loft([[at, 0], [at + .5, .05]].map(([u, up]) => [[u, -1.3, .6], [u, 1.3, .6], [u, 1.3, 1.6 + up], [u, .9, 2.05 + up], [u, 0, 2.2 + up], [u, -.9, 2.05 + up], [u, -1.3, 1.6 + up]]), () => WOOD);
  for (const [v, w, r, turn] of [[-.72, 1.7, .22, 2], [0, 1.78, .27, .9], [.72, 1.7, .22, -.6], [-.36, 1.25, .18, 2.6], [.36, 1.25, .18, .3]]) dial(v, w, r, turn);
  return raise(mesh, up, lift);
}
// Everything from corner `from` on, so many sixteenths higher.
function raise(mesh, from, by) {
  for (let k = from; k < mesh.n; k++) mesh.v[k * FLOATS + 2] += by / 16;
  return mesh;
}
// What turns, each round the middle of its own.
export const propellers = plane => (plane.propellers ?? []).map(one => {
  const mesh = new Mesh(), {loft} = builder(mesh), ink = colours(plane);
  for (let n = 0; n < one.blades; n++) {
    const a = n * 2 * Math.PI / one.blades, [c, s] = [Math.cos(a), Math.sin(a)];
    loft(one.blade.map(([far, wide, thick]) => [[-thick, -wide], [thick, -wide * .6], [thick, wide], [-thick, wide * .6]].map(([u, v]) => [u, v * c + far * s, far * c - v * s])), i => ink[inked(one, i)]);
  }
  return mesh;
});
// What changes, a mesh for each of its frames.
export const frames = plane => (plane.frames ?? []).map((parts, n) => { const mesh = new Mesh(); if (plane.solid) plane.solid.frame(mesh, n); else build(builder(mesh), plane, parts); return mesh; });
export const SPIN = 34;  // radians that it turns each second

// ---------- where the eyes are ----------

const BEHIND = 2.5, OVER = .72, AHEAD = 1.8;             // tiles: from outside, how far behind it the eyes are, how much higher, and how far in front of it they look
const HEAD = [-1.05, 2.95].map(v => v / 16);             // how far in front of the middle of the plane the pilot's eyes are, and above it
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sum = (...all) => [0, 1, 2].map(k => all.reduce((s, [v, by]) => s + v[k] * by, 0));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// How the eyes are: what they look along, and what's to their right and up from there, `lean` over to the right.
function eyes(go, lean, more) {
  const flat = unit([-go[1], go[0], 0]), up = cross(go, flat), [c, s] = [Math.cos(lean), Math.sin(lean)];
  return {go, flat, side: sum([flat, c], [up, -s]), up: sum([up, c], [flat, s]), dug: -1, ...more};
}
const heading = ({way, climb}) => unit([Math.cos(way), Math.sin(way), climb]);
// Where the front, the right and the top of the plane are, for one that leans that far.
export function turn(p, lean) {
  const {go, side, up} = eyes(heading(p), lean);
  return [...go, ...side, ...up];
}
// From the pilot's seat, `d` tiles along the way and `lift` sixteenths higher than in the first plane. The head turns with the plane, and a little into a turn. It leans less than it seems to from outside, as a view that rocks makes you sick.
export function seat(flight, d, {yaw, nod}, still, lift = 0) {
  const p = flight.at(d), lean = still ? 0 : p.lean * .4, ahead = flight.at(d + 1.5), front = heading(p), {side, up} = eyes(front, lean);
  const look = yaw + (still ? 0 : wrap(ahead.way - p.way) * .35), tip = nod - .06, on = sum([front, Math.cos(look)], [side, Math.sin(look)]), go = sum([on, Math.cos(tip)], [up, Math.sin(tip)]);
  return {eye: [p.x, p.y, p.z].map((v, k) => v + front[k] * HEAD[0] + up[k] * (HEAD[1] + lift / 16)), go, flat: unit([-go[1], go[0], 0]), side: sum([side, Math.cos(look)], [front, -Math.sin(look)]), up: sum([up, Math.cos(tip)], [on, -Math.sin(tip)]), ahead: front, dug: -1, way: p.way, roll: lean};
}
// From outside: over the way that it has just come, where there's nothing between the two, and as far round it as you turn. The plane leans, but the eyes stay level. `clear(to, way, far)` is how much of that
// far is free, and `lowest(x, y)` how high the eyes have to be there at least.
export function chase(flight, d, {yaw, nod}, still, clear, lowest) {
  const p = flight.at(d), q = flight.at(d - BEHIND), next = flight.at(d + AHEAD), to = [p.x, p.y, p.z + .08], from = [q.x - to[0], q.y - to[1], q.z + OVER - to[2]], far = Math.max(1.7, Math.hypot(...from));
  const a = Math.atan2(from[1], from[0]) + yaw, b = Math.max(-.5, Math.min(1.35, Math.atan2(from[2], Math.hypot(from[0], from[1])) - nod)), way = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
  const reach = clear(to, way, far), eye = to.map((v, k) => v + way[k] * reach);
  eye[2] = Math.max(eye[2], lowest(eye[0], eye[1]));
  // Once you've turned round it, it's the plane that you look at, and not where it goes.
  const front = Math.max(0, Math.cos(yaw)) ** 2 * .3, look = [next.x, next.y, next.z + .08].map((v, k) => to[k] + (v - to[k]) * front - eye[k]), go = unit(look);
  return eyes(go, 0, {eye, ahead: go, way: p.way, roll: p.lean});
}

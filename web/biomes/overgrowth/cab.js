// The cab you sit in: an old driver's cab, brown with rust, that ivy has found its way into. Its windscreen is cracked, moss lies on the shelf, tape holds what tape can hold, and a lantern does for a lamp.
// See cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const {PI, cos, sin, floor, hypot, max, min} = Math;
const RUST = ['#3b241b', '#4f3022', '#6a4029', '#865436'], PAINT = ['#77715a', '#696752', '#5c5f4d'], DARK = '#1f1d1a', IRON = '#4c4a44', PALE = '#8f8b7a', TAPE = ['#8d8f8a', '#a1a39c'], MOSS = ['#35451f', '#4a5c28', '#637832', '#7f9240'], LEAF = ['#2f4a22', '#42642b', '#5d8236', '#82a348'], WIRE = ['#26241f', '#3a2a22', '#4a3426'];
const luck = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); }, one = (all, a, b) => all[floor(luck(a, b) * all.length)];
// A bar from point to point, `r` thick.
function rod(s, points, r, ink) {
  const ring = k => {
    const [a, b] = [points[max(0, k - 1)], points[min(points.length - 1, k + 1)]], d = b.map((v, n) => v - a[n]), l = hypot(...d), [x, y, z] = d.map(v => v / l), flat = hypot(x, y);
    const u = flat > .05 ? [-y / flat, x / flat, 0] : [0, 1, 0], w = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => points[k].map((v, n) => v + (u[n] * p + w[n] * q) * r));
  };
  for (let k = 0; k + 1 < points.length; k++) s.block(ring(k), ring(k + 1), ink);
}
// An ivy leaf as you see it from your seat, in four parts, two of them darker: five points, and a stem at `p`. `way` is where it points, 0 being down.
function leaf(s, [x, y, z], size, way, n) {
  const at = (a, b) => { const c = cos(way), d = sin(way); return [x - .004 * (n % 3), y + (a * c + b * d) * size, z + (a * d - b * c) * size]; }, i = floor(luck(n, 3) * 3), [low, high] = [LEAF[i], LEAF[i + 1]];
  s.side([at(0, 0), at(-.52, -.1), at(-.62, .36), at(0, .42)], low), s.side([at(0, 0), at(.52, -.1), at(.62, .36), at(0, .42)], high), s.side([at(0, .3), at(-.42, .38), at(-.2, .74), at(0, 1.1)], low), s.side([at(0, .3), at(.42, .38), at(.2, .74), at(0, 1.1)], high);
}
// A stem through these points with leaves along it.
function ivy(s, points, size, seed) {
  rod(s, points, .004, WIRE[2]);
  for (let k = 0, n = 0; k + 1 < points.length; k++) for (const f of [.1, .45, .8]) { const p = points[k].map((v, c) => v + (points[k + 1][c] - v) * f); n++; leaf(s, [p[0] - .012, p[1], p[2]], size * (.65 + luck(n, seed) * .7), (luck(n, seed + 1) - .5) * 2.6 + (n % 2 ? .7 : -.7), n + seed * 7); }
}
// Spots of rust, or of what paint is left. `at(u, v)` is where on a flat piece, a little out of it.
function flakes(s, at, many, inks, seed, size = .1) { for (let n = 0; n < many; n++) { const u = luck(n, seed) * .92, v = luck(n, seed + 1) * .9, w = size * (.4 + luck(n, seed + 2)), h = size * (.3 + luck(n, seed + 3) * .9), p = (a, b) => at(min(1, max(0, a)), min(1, max(0, b))), j = k => (luck(n, seed + 4 + k) - .5) * size * .5; s.side([p(u, v + j(0)), p(u + w, v + j(1)), p(u + w + j(2), v + h), p(u + j(3), v + h + j(4))], one(inks, n, seed + 9)); } }
// The windscreen leans back as it goes up: how far off it is at a height.
const FRONT = z => 1.335 - (z + .345) * .33;
const panes = () => [[[FRONT(-.345), -.95, -.345], [FRONT(-.345), .95, -.345], [FRONT(.455), .88, .455], [FRONT(.455), -.88, .455]]];

function room(s, {SILL, TOP, BACK, POST}) {
  const both = f => { f(1), f(-1); };
  s.box([1.28, -1, -.42], [1.42, 1, -.35], RUST[1]), flakes(s, (u, v) => [1.275, -1 + u * 2, -.42 + v * .07], 26, [RUST[2], RUST[3], PAINT[0]], 5, .05);
  both(k => {
    const at = (x, y, z) => [x, k * y, z];
    s.block([at(1.34, .88, -.42), at(1.34, 1.06, -.42), at(.99, 1.06, -.42), at(1.1, .9, -.42)], [at(1.04, .84, .5), at(1.04, 1.06, .5), at(.7, 1.06, .5), at(.79, .87, .5)], RUST[1]);
    // On what you see of the post: rust in runs, and tape round it.
    const face = (u, v) => { const z = -.4 + v * .88, t = (z + .42) / .92; return [1.095 - t * .31 - .006 - u * .1, k * (.895 - t * .03 + u * .14), z]; };
    flakes(s, face, 46, [RUST[0], RUST[2], RUST[3], RUST[2], PAINT[0], PAINT[1]], 20 + k, .16);
    s.side([face(0, .56), face(1, .5), face(1, .6), face(0, .66)].map(([x, y, z]) => [x - .006, y - k * .003, z]), TAPE[0]), s.side([face(0, .64), face(1, .56), face(1, .575), face(0, .655)].map(([x, y, z]) => [x - .008, y - k * .004, z]), TAPE[1]);
    // The frame of the glass, with moss in its corner
    rod(s, [[FRONT(-.34) - .02, k * .9, -.34], [FRONT(.1) - .02, k * .875, .1], [FRONT(.45) - .02, k * .85, .45]], .012, DARK);
  });
  rod(s, [[FRONT(.45) - .02, -.87, .45], [FRONT(.45) - .02, .87, .45]], .014, DARK);
  s.block([[.78, -1, .43], [.78, 1, .43], [1.1, 1, .455], [1.1, -1, .455]], [[.72, -1, .62], [.72, 1, .62], [1.06, 1, .62], [1.06, -1, .62]], RUST[1]), flakes(s, (u, v) => [.774 - v * .05, -1 + u * 2, .435 + v * .17], 46, [RUST[0], RUST[2], RUST[3], PAINT[1], MOSS[0]], 40, .08);
  // Cracks run over the glass from its edges, each splitting once or twice on its way.
  const on = (y, z) => [FRONT(z) - .012, y, z], split = (y, z, way, long, n) => {
    let p = [y, z];
    for (let k = 0; k < 5; k++) {
      const a = way + (luck(n, k) - .5) * .9, l = long * (.6 + luck(n, k + 9) * .8), q = [min(.87, max(-.87, p[0] + cos(a) * l)), min(.44, max(-.335, p[1] + sin(a) * l))];
      rod(s, [on(...p), on(...q)], .0021 - k * .0002, k % 2 ? '#b4bfb0' : '#dde4d8');
      if (k === 1 && long > .06) split(...q, way + (luck(n, 20) < .5 ? 1 : -1) * .9, long * .55, n + 3);
      p = q;
    }
  };
  split(-.88, -.02, -.5, .13, 1), split(-.6, .44, -1.9, .1, 2), split(.87, -.1, 3.5, .12, 5), split(.5, -.335, 1.2, .07, 6);
  // Roof, back and floor.
  s.side([[.8, -.72, .62], [.8, .72, .62], [-1.55, .72, .62], [-1.55, -.72, .62]], PAINT[2]), flakes(s, (u, v) => [.78 - u * 2.3, -.7 + v * 1.4, .612], 80, [RUST[0], RUST[1], RUST[2], PAINT[1], MOSS[0]], 60, .16);
  both(k => s.side([[.8, k * .97, .46], [.8, k * .72, .62], [-1.55, k * .72, .62], [-1.55, k * .97, .46]], RUST[1]));
  for (const x of [.25, -.35, -.95]) s.box([x - .025, -.74, .59], [x + .025, .74, .63], RUST[0]);
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .62], [-1.55, -1, .62]], RUST[1]), s.box([-1.54, -.4, -1.45], [-1.5, .4, .42], PAINT[2]), flakes(s, (u, v) => [-1.495, -.4 + u * .8, -1.4 + v * 1.8], 40, RUST, 70, .16), flakes(s, (u, v) => [-1.545, -1 + u * 2, -1.4 + v * 2], 50, [...RUST, PAINT[1], MOSS[1]], 72, .14);
  s.side([[-1.55, -1, -1.45], [.9, -1, -1.45], [.9, 1, -1.45], [-1.55, 1, -1.45]], DARK), flakes(s, (u, v) => [-1.5 + u * 2.3, -.95 + v * 1.9, -1.44], 60, [...MOSS, RUST[1], RUST[2]], 74, .12);
  both(k => {
    const box = (x, y, z, X, Y, Z, ink) => s.box([x, min(k * y, k * Y), z], [X, max(k * y, k * Y), Z], ink);
    box(BACK - .25, .95, -1.45, 1, 1.04, SILL - .02, RUST[1]), box(BACK - .25, .87, SILL - .035, .98, 1.05, SILL, RUST[2]);
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .05, RUST[1]), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, RUST[1]), box(POST[0], .935, SILL, POST[1], 1.05, TOP, RUST[2]);
    flakes(s, (u, v) => [BACK + u * (.95 - BACK), k * .944, -1.35 + v * (SILL + 1.28)], 70, [RUST[0], RUST[2], RUST[3], PAINT[0], PAINT[1], PAINT[0]], 80 + k, .1);
    flakes(s, (u, v) => [POST[0] + u * (POST[1] - POST[0]), k * .93, SILL + v * (TOP - SILL)], 16, [RUST[1], RUST[3], PAINT[1]], 90 + k, .2);
    flakes(s, (u, v) => [BACK + u * (.95 - BACK), k * (.88 + v * .06), SILL + .002], 40, [...MOSS, MOSS[1]], 95 + k, .1);
    box(.1, .915, -.95, .6, .952, -.45, PAINT[1]), box(-.9, .915, -.95, -.35, .952, -.45, PAINT[2]);
    // Ivy that came in through the side
    ivy(s, [[.72, k * .93, TOP + .02], [.62, k * .925, .2], [.6, k * .92, .02], [.52, k * .92, SILL + .06]], .075, 11 + k), ivy(s, [[POST[0] - .04, k * .925, TOP], [POST[0] - .1, k * .92, .1], [POST[0] - .06, k * .92, SILL + .02]], .08, 14 + k);
  });
  // Curtains of ivy from over the windscreen, thick in the corners and gone in the middle, and cables that came loose.
  for (const [y, long, n] of [[-.86, .66, 1], [-.79, .42, 2], [-.71, .5, 3], [-.62, .24, 4], [-.5, .3, 5], [-.38, .13, 6], [.86, .56, 7], [.79, .36, 8], [.7, .2, 9], [.58, .12, 10]]) {
    const p = f => { const z = .45 - long * f; return [min(1.03, FRONT(z) - .09) - luck(n, f * 9) * .02, y + (luck(n, f * 5 + 1) - .5) * .09 * f * 2, z]; };
    ivy(s, long > .4 ? [p(0), p(.3), p(.62), p(1)] : [p(0), p(.5), p(1)], .058 + luck(n, 20) * .026, 30 + n);
  }
  for (const [a, b, sag, ink, r] of [[.12, .72, .17, 0, .011], [.2, .82, .11, 1, .008], [.3, .66, .22, 2, .007], [-.3, .24, .07, 0, .008]]) rod(s, Array.from({length: 9}, (_, i) => { const f = i / 8; return [.86 + sin(f * 3.1) * .05, a + (b - a) * f, .45 - sin(f * PI) * sag]; }), r, WIRE[ink]);
  rod(s, [[.88, .5, .3], [.9, .505, .2], [.89, .49, .1]], .005, WIRE[1]);
  // On the shelf: moss along the glass and in heaps, leaves that fell, and tape over a gap.
  const shelf = (x, y) => -.287 - .085 * (x - .92) / .44;
  for (let n = 0; n < 150; n++) { const y = (luck(n, 100) * 2 - 1) * .92, rim = luck(n, 101), x = .93 + (n % 3 ? .4 - rim * rim * .3 : rim * .36), w = .016 + luck(n, 102) * .034, h = .006 + luck(n, 103) * (n % 3 ? .026 : .01), z = shelf(x, y); s.block([[x - w, y - w, z], [x - w, y + w, z], [x + w, y + w, z], [x + w, y - w, z]], [[x - w * .6, y - w * .5, z + h], [x - w * .5, y + w * .6, z + h], [x + w * .6, y + w * .5, z + h], [x + w * .5, y - w * .6, z + h]], one(MOSS, n, 104)); }
  for (let n = 0; n < 60; n++) { const y = (luck(n, 110) - .5) * .5, x = .915 + luck(n, 111) * .06, z = shelf(x, y) + .008 + luck(n, 113) * .02, w = .012 + luck(n, 112) * .016; s.box([x - w, y - w, z - .02], [x + w, y + w, z + .012], one(MOSS, n, 114)); }
  for (let n = 0; n < 16; n++) { const y = (luck(n, 120) * 2 - 1) * .85, x = .98 + luck(n, 121) * .25, z = shelf(x, y) + .02, w = .022; s.side([[x - w, y, z], [x, y - w * .7, z + .006], [x + w, y, z], [x, y + w * .7, z + .008]], one([...LEAF, '#8a7434', '#6e4a26'], n, 122), {to: [0, 0, 1]}); }
  // The lantern, at the right.
  const L = [1.03, .66], z = -.3, glow = (h, r, H, R) => { const at = (k, r, h) => [L[0] + cos(k / 9 * 2 * PI) * r, L[1] + sin(k / 9 * 2 * PI) * r, h]; for (let k = 0; k < 9; k++) s.side([at(k, r, h), at(k + 1, r, h), at(k + 1, R, H), at(k, R, H)], '#ffb650', {from: [...L, (h + H) / 2], glow: .85}); };
  s.tube([...L, z], .058, .03, RUST[2], {sides: 9, end: .05}), s.tube([...L, z + .03], .036, .02, RUST[1], {sides: 9}), glow(z + .05, .034, z + .1, .045), glow(z + .1, .045, z + .145, .032), s.tube([...L, z + .145], .044, .02, RUST[2], {sides: 9, end: .034}), s.tube([...L, z + .165], .028, .035, RUST[1], {sides: 9, end: .036}), s.tube([...L, z + .2], .04, .012, RUST[2], {sides: 9, end: .014});
  s.box([L[0] - .046, L[1] - .012, z + .058], [L[0] - .04, L[1] + .012, z + .105], '#fff0b8', {glow: 1});
  for (const e of [-1, 1]) rod(s, [[L[0], L[1] + e * .056, z + .02], [L[0], L[1] + e * .064, z + .11], [L[0], L[1] + e * .046, z + .18], [L[0], L[1] + e * .03, z + .25], [L[0], L[1], z + .262]], .005, RUST[2]);
  for (const e of [-1, 1]) rod(s, [[L[0] - .046, L[1] - e * .034, z + .05], [L[0] - .052, L[1] + e * .034, z + .14]], .0025, IRON);
  // A tin can with something green in it, at the left.
  s.tube([1.03, -.6, z], .038, .075, PALE, {sides: 9, top: MOSS[0]}), flakes(s, (u, v) => [.99, -.63 + u * .06, z + .005 + v * .06], 8, RUST, 130, .3); for (const [a, h] of [[-.5, .1], [.1, .15], [.6, .11]]) leaf(s, [1.0, -.6 + a * .02, z + .07], h * .6, PI + a, 3 + floor(h * 40)), leaf(s, [1.0, -.6 + a * .05, z + .09], h * .55, PI + a * 2.2, 5 + floor(h * 60));
}
// The desk is as rusty as the rest, with old paint in patches, moss along its upper edge and tape across it.
const wear = (c, box, [W, H], slim) => {
  const spot = (n, seed, x, y, w, h, inks) => { for (let k = 0; k < n; k++) { const l = 2 + floor(luck(k, seed) * 11); box(one(inks, k, seed + 1), floor(x + luck(k, seed + 2) * max(1, w - l)), floor(y + luck(k, seed + 3) * h), l, 1 + floor(luck(k, seed + 4) * 4)); } };
  spot(420, 200, 0, 0, W, H - 3, [RUST[0], RUST[1], RUST[2], RUST[1], PAINT[2]]), spot(120, 210, 0, H - 14, W, 12, [RUST[0], RUST[2], RUST[3]]), spot(240, 220, 0, 0, W, 5, MOSS);
  for (const x of [8, 90, 214, 398, 540]) spot(26, 230 + x, x, 0, 26, 15, MOSS);
  if (slim) return;
  for (const [x, y, w, h] of [[18, 26, 60, 11], [534, 14, 12, 50], [522, 36, 58, 11]]) box(TAPE[0], x, y, w, h), box(TAPE[1], x, y, w, 2), box('#75776f', x, y + h - 2, w, 1);
};
export default {panes, room, desk: [1.36, .95], edges: [RUST[1], RUST[0]], plates: [RUST[1], RUST[2], RUST[0], DARK], wear};

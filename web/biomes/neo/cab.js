// The cab you sit in: the front of an old island tram, all teak and woven palm. A garland hangs along its windscreen, and on the shelf under that stand a dancer that sways, a shell, a chart and a brass lantern.
// See cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const {PI, cos, sin, floor, hypot, max, min, abs} = Math;
const TEAK = ['#3a1d13', '#54291a', '#6e3820', '#8a4a2a', '#a7623a'], REED = ['#8f6a3a', '#b08a50', '#cfa968'], BRASS = ['#6f4a1c', '#a8762c', '#d9a544', '#f6d98a'], LEAF = ['#1f4a2a', '#2f6b34', '#4c8c3c', '#76b04c'], RED = ['#a81a2c', '#e43446', '#ff6a66'], GOLD = ['#d98a1e', '#ffc23e', '#ffe27a'], DARK = '#20140f';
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
// As from a lathe: `rings` are [how far out, how high].
function spun(s, [x, y, z], rings, ink, sides = 10, more = {}) { const at = ([r, h], k) => [x + cos(k / sides * 2 * PI) * r, y + sin(k / sides * 2 * PI) * r, z + h]; for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) s.side([at(rings[n - 1], k), at(rings[n - 1], k + 1), at(rings[n], k + 1), at(rings[n], k)], typeof ink === 'function' ? ink(n - 1, k) : ink, {from: [x, y, z + (rings[n - 1][1] + rings[n][1]) / 2 - (rings[n][1] === rings[n - 1][1] ? .1 : 0)], ...more}); }
// A flower with five petals, and a leaf, as you see them from your seat.
function flower(s, [x, y, z], r, inks, turn) {
  const at = (a, d, o = 0) => [x - o, y + cos(a) * d * r, z + sin(a) * d * r];
  for (let k = 0; k < 5; k++) { const a = turn + k * 1.2566; s.side([at(a, .08), at(a - .56, .78), at(a, 1.02), at(a + .56, .78)], inks[1]), s.side([at(a, .1, .004), at(a - .22, .62, .004), at(a, .84, .004), at(a + .22, .62, .004)], inks[2]), s.side([at(a, .05, .007), at(a - .3, .3, .007), at(a, .4, .007), at(a + .3, .3, .007)], inks[0]); }
  rod(s, [at(0, 0, .008), [x - .03, y + .006, z - .012]], .0045, GOLD[2]);
}
function leaf(s, [x, y, z], size, way, n) { const at = (a, b) => [x + .004 + n % 3 * .002, y + (a * cos(way) + b * sin(way)) * size, z + (a * sin(way) - b * cos(way)) * size], i = floor(luck(n, 3) * 3); s.side([at(0, 0), at(-.34, .4), at(-.2, .8), at(0, 1.15)], LEAF[i]), s.side([at(0, 0), at(.34, .4), at(.2, .8), at(0, 1.15)], LEAF[i + 1]); }
// Woven palm: `at(u, v)` is where on a flat piece, a little out of it.
function woven(s, at, n, m, inks = REED) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = (i + j) % 2 ? .1 : .22, q = (i + j) % 2 ? .22 : .06; s.side([at((i + q) / n, (j + o) / m), at((i + 1 - q) / n, (j + o) / m), at((i + 1 - q) / n, (j + 1 - o) / m), at((i + q) / n, (j + 1 - o) / m)], inks[(i + j) % 2 ? 1 : 2 - (luck(i, j) < .3)]); } }
// Grain along a piece of teak.
function grain(s, at, n, seed, inks = [TEAK[1], TEAK[3], TEAK[2]]) { for (let i = 0; i < n; i++) { const u = luck(i, seed) * .8, v = luck(i, seed + 1) * .94, w = .1 + luck(i, seed + 2) * .24, h = .014 + luck(i, seed + 3) * .03; s.side([at(u, v), at(min(1, u + w), v), at(min(1, u + w), v + h), at(u, v + h)], one(inks, i, seed + 4)); } }
// The windscreen leans back as it goes up: how far off it is at a height.
const FRONT = z => 1.335 - (z + .345) * .33;
const panes = () => [[[FRONT(-.345), -.95, -.345], [FRONT(-.345), .95, -.345], [FRONT(.455), .88, .455], [FRONT(.455), -.88, .455]]];

function room(s, {SILL, TOP, BACK, POST}) {
  const both = f => { f(1), f(-1); };
  s.box([1.28, -1, -.42], [1.42, 1, -.35], TEAK[2]), woven(s, (u, v) => [1.274, -.9 + u * 1.8, -.415 + v * .062], 90, 3);
  both(k => {
    const at = (x, y, z) => [x, k * y, z];
    s.block([at(1.34, .88, -.42), at(1.34, 1.06, -.42), at(.99, 1.06, -.42), at(1.1, .9, -.42)], [at(1.04, .84, .5), at(1.04, 1.06, .5), at(.7, 1.06, .5), at(.79, .87, .5)], TEAK[2]);
    const post = (u, v) => { const z = -.4 + u * .88, t = (z + .42) / .92; return [1.095 - t * .31 - .006 - v * .1, k * (.895 - t * .03 + v * .14), z]; };
    grain(s, post, 26, 20 + k);
    // The frame of the glass, with round corners
    rod(s, [[FRONT(-.34) - .02, k * .9, -.34], [FRONT(.1) - .02, k * .875, .1], [FRONT(.45) - .02, k * .85, .45]], .017, TEAK[3]);
    const corner = (z, e) => { const g = (a, b) => [FRONT(z + e * b) - .03, k * (.9 - (z > 0 ? .045 : 0) - a), z + e * b]; for (let i = 0; i < 5; i++) { const [p, q] = [i / 5 * PI / 2, (i + 1) / 5 * PI / 2], r = .17; s.side([g(0, 0), g(0, 0), g(r * (1 - sin(q)), r * (1 - cos(q))), g(r * (1 - sin(p)), r * (1 - cos(p)))], TEAK[2]); } rod(s, Array.from({length: 7}, (_, i) => { const a = i / 6 * PI / 2; return g(.17 * (1 - sin(a)), .17 * (1 - cos(a))); }), .009, TEAK[4]); };
    corner(.43, -1), corner(-.345, 1);
  });
  rod(s, [[FRONT(.45) - .02, -.87, .45], [FRONT(.45) - .02, .87, .45]], .017, TEAK[3]), rod(s, [[FRONT(-.33) - .02, -.9, -.335], [FRONT(-.33) - .02, .9, -.335]], .014, TEAK[3]);
  s.block([[.78, -1, .43], [.78, 1, .43], [1.1, 1, .455], [1.1, -1, .455]], [[.72, -1, .62], [.72, 1, .62], [1.06, 1, .62], [1.06, -1, .62]], TEAK[2]), grain(s, (u, v) => [.774 - v * .05, -1 + u * 2, .435 + v * .17], 50, 40);
  // Roof, back and floor.
  s.side([[.8, -.72, .62], [.8, .72, .62], [-1.55, .72, .62], [-1.55, -.72, .62]], REED[1]), woven(s, (u, v) => [.72 - u * 2.2, -.7 + v * 1.4, .612], 34, 22);
  both(k => s.side([[.8, k * .97, .46], [.8, k * .72, .62], [-1.55, k * .72, .62], [-1.55, k * .97, .46]], TEAK[2]));
  for (const x of [.25, -.35, -.95]) s.box([x - .025, -.74, .58], [x + .025, .74, .63], TEAK[1]);
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .62], [-1.55, -1, .62]], TEAK[1]), grain(s, (u, v) => [-1.545, -1 + v * 2, -1.4 + u * 2], 50, 72), s.box([-1.54, -.4, -1.45], [-1.5, .4, .42], TEAK[3]), woven(s, (u, v) => [-1.495, -.32 + u * .64, -1.3 + v * .7], 18, 20), s.box([-1.5, -.3, -.35], [-1.49, .3, .3], '#2a4a58');
  s.side([[-1.55, -1, -1.45], [.9, -1, -1.45], [.9, 1, -1.45], [-1.55, 1, -1.45]], TEAK[0]); for (let y = -.95; y < 1; y += .14) s.side([[-1.5, y, -1.445], [.9, y, -1.445], [.9, y + .125, -1.445], [-1.5, y + .125, -1.445]], one([TEAK[1], TEAK[2]], floor(y * 50), 3));
  both(k => {
    const box = (x, y, z, X, Y, Z, ink) => s.box([x, min(k * y, k * Y), z], [X, max(k * y, k * Y), Z], ink);
    box(BACK - .25, .95, -1.45, 1, 1.04, SILL - .02, TEAK[1]), box(BACK - .25, .87, SILL - .035, .98, 1.05, SILL, TEAK[3]);
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .05, TEAK[2]), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, TEAK[2]), box(POST[0], .935, SILL, POST[1], 1.05, TOP, TEAK[2]);
    for (const [a, b] of [[-1.3, -.6], [-.52, .12], [.2, .86]]) { woven(s, (u, v) => [a + u * (b - a), k * .944, -1.3 + v * .9], 24, 30); for (const [x, X, z, Z] of [[a - .02, b + .02, -.4, -.365], [a - .02, a + .01, -1.34, -.4], [b - .01, b + .02, -1.34, -.4]]) box(x, .93, z, X, .95, Z, TEAK[3]); }
    grain(s, (u, v) => [POST[0] + v * (POST[1] - POST[0]), k * .93, SILL + u * (TOP - SILL)], 10, 90 + k);
    rod(s, [[BACK, k * .9, TOP - .05], [.7, k * .9, TOP - .05]], .009, BRASS[2]);  // a rail to hold on to
  });
  // The garland: two bows along the top of the windscreen, and an end that hangs down at either side.
  const bow = y => { const f = (y + .84) / 1.68, g = f * 2 % 1; return .415 - sin((f >= 1 ? 1 : g) * PI) * .085; }, hung = (y, z) => [FRONT(z) - .075, y, z];
  const string = Array.from({length: 41}, (_, i) => { const y = -.84 + i / 40 * 1.68; return hung(y, bow(y)); });
  rod(s, string, .006, LEAF[0]);
  string.forEach((p, i) => { for (const e of [-1, 1]) leaf(s, [p[0] + .004, p[1], p[2]], .05 + luck(i, e + 5) * .025, (luck(i, e + 9) - .5) * 1.6 + e * (i % 2 ? 1.1 : 2.1), i * 2 + e); });
  for (let i = 0; i < 17; i++) { const y = -.82 + i * .1025, big = i % 2 ? .046 : .054; flower(s, [FRONT(bow(y)) - .095, y, bow(y) + (i % 3 - 1) * .01], big, i % 2 ? GOLD : RED, i * .7); }
  both(k => { for (let i = 0; i < 4; i++) { const z = .37 - i * .07, y = k * (.865 + sin(i * 2) * .008); leaf(s, [FRONT(z) - .07, y, z], .06, i % 2 ? .9 : -.9, i + 50), leaf(s, [FRONT(z) - .07, y, z], .055, i % 2 ? 2.4 : -2.4, i + 60); if (i % 2 === 0) flower(s, [FRONT(z) - .095, y, z - .02], .036 - i * .004, i % 4 ? GOLD : RED, i); } });
  // On the shelf
  const Z = -.3, F = [1.03, .33], skin = '#b9744a';
  // The dancer, on a spring
  spun(s, [...F, Z], [[.036, 0], [.036, .016], [.03, .02], [.001, .02]], (n, k) => n ? LEAF[2] : TEAK[3], 12);
  for (const e of [-1, 1]) rod(s, [[F[0], F[1] + e * .012, Z + .02], [F[0] - .004, F[1] + e * .01, Z + .06]], .006, skin);
  spun(s, [...F, Z + .045], [[.036, 0], [.03, .02], [.017, .046]], (n, k) => LEAF[1 + k % 3], 14), spun(s, [...F, Z + .09], [[.018, 0], [.014, .014], [.017, .034], [.008, .046]], skin, 10), spun(s, [...F, Z + .108], [[.0185, 0], [.019, .012]], (n, k) => k % 2 ? RED[1] : GOLD[1], 10), spun(s, [...F, Z + .134], [[.006, 0], [.014, .012], [.014, .028], [.002, .038]], skin, 10), spun(s, [F[0] + .006, F[1], Z + .14], [[.013, -.014], [.017, .01], [.0155, .028], [.002, .037]], '#2b1812', 10);
  rod(s, [[F[0], F[1] - .014, Z + .125], [F[0] - .016, F[1] - .04, Z + .105], [F[0] - .022, F[1] - .058, Z + .122]], .0045, skin), rod(s, [[F[0], F[1] + .014, Z + .125], [F[0] - .016, F[1] + .036, Z + .112], [F[0] - .022, F[1] + .044, Z + .138]], .0045, skin), flower(s, [F[0] - .014, F[1] - .014, Z + .168], .011, RED, 0);
  for (const e of [-1, 1]) s.side([[F[0] - .0145, F[1] + e * .005 - .0015, Z + .152], [F[0] - .0145, F[1] + e * .005 + .0015, Z + .152], [F[0] - .0145, F[1] + e * .005 + .0015, Z + .156], [F[0] - .0145, F[1] + e * .005 - .0015, Z + .156]], DARK);
  // A shell, a brass compass, and a chart that's been unrolled
  for (let i = 0; i < 7; i++) { const r = .034 * (1 - i * .125), y = .46 + i * .013; const ring = (q, w) => Array.from({length: 9}, (_, k) => [1.02 + cos(k / 9 * 2 * PI) * q, w, Z + .03 + sin(k / 9 * 2 * PI) * q * .8]), [a, b] = [ring(r, y), ring(r * .84, y + .014)]; for (let k = 0; k < 9; k++) s.side([a[k], a[(k + 1) % 9], b[(k + 1) % 9], b[k]], (k + i) % 3 ? '#f3dcc4' : '#dd9a80', {from: [1.02, y, Z + .03]}); }
  spun(s, [1.02, -.38, Z], [[.05, 0], [.05, .02], [.043, .026], [.041, .02], [.001, .02]], n => n > 2 ? '#f4ead0' : BRASS[1 + n % 3], 16), s.side([[.99, -.384, Z + .023], [1.02, -.388, Z + .023], [1.05, -.38, Z + .023], [1.02, -.372, Z + .023]], RED[1], {to: [0, 0, 1]});
  const map = (u, v, h = .004) => [.95 + v * .17 + u * .03, -.78 + u * .3, Z + h + .012 * abs(sin(u * 5))]; for (let i = 0; i < 6; i++) { const [a, b] = [i / 6, (i + 1) / 6]; s.side([map(a, 0), map(b, 0), map(b, 1), map(a, 1)], i % 2 ? '#e9d9ae' : '#f2e6c2', {to: [0, 0, 1]}), s.side([map(a + .02, .12, .006), map(b - .0, .12, .006), map(b, .88, .006), map(a + .02, .88, .006)], i % 2 ? '#7cc3c4' : '#8acfcb', {to: [0, 0, 1]}); }
  for (let i = 0; i < 9; i++) { const u = .14 + luck(i, 60) * .7, v = .22 + luck(i, 61) * .5, w = .03 + luck(i, 62) * .05; s.side([map(u, v, .008), map(u + w, v - .03, .008), map(u + w * 1.3, v + .1, .008), map(u + .01, v + .12, .008)], i % 3 ? '#7fae5c' : '#d9bd7c', {to: [0, 0, 1]}); }
  rod(s, [map(0, -.02, .016), map(0, 1.02, .016)], .012, '#e9d9ae');
  // The lantern, at the right: brass, with four rods round its glass.
  const L = [1.03, .7]; spun(s, [...L, Z], [[.058, 0], [.058, .022], [.044, .032], [.04, .05]], n => BRASS[1 + n % 2], 12), spun(s, [...L, Z + .05], [[.034, 0], [.042, .04], [.034, .085]], '#ffb650', 10, {glow: .85}), spun(s, [...L, Z + .135], [[.05, 0], [.046, .014], [.03, .036], [.022, .05], [.028, .056], [.004, .066]], n => BRASS[n % 2 ? 2 : 1], 12);
  s.box([L[0] - .046, L[1] - .01, Z + .07], [L[0] - .041, L[1] + .01, Z + .112], '#fff0b8', {glow: 1}); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .6; rod(s, [[L[0] + cos(a) * .05, L[1] + sin(a) * .05, Z + .03], [L[0] + cos(a) * .05, L[1] + sin(a) * .05, Z + .14]], .0045, BRASS[2]); }
  rod(s, Array.from({length: 7}, (_, i) => { const a = i / 6 * PI; return [L[0], L[1] + cos(a) * .042, Z + .17 + sin(a) * .06]; }), .004, BRASS[2]);
}
// The desk is of varnished teak, with its grain, brass strips along its edges and screws in them.
const wear = (c, box, [W, H], slim) => {
  for (let n = 0; n < 380; n++) { const l = 12 + floor(luck(n, 200) * 60); box(one([TEAK[1], TEAK[2], TEAK[1], TEAK[3]], n, 201), floor(luck(n, 202) * W - 10), floor(luck(n, 203) * H), l, 1); }
  for (const y of [1, H - 4]) box(BRASS[1], 0, y, W, 3), box(BRASS[3], 0, y, W, 1);
  if (slim) return;
  for (let x = 10; x < W; x += 46) for (const y of [1, H - 4]) box(BRASS[0], x, y + 1, 3, 1);
};
export default {panes, room, desk: [1.36, .95], edges: [TEAK[3], BRASS[1]], plates: [TEAK[2], TEAK[4], TEAK[0], DARK], wear};

// The cab: pale wood and brass, a wide curved window all round the front, a skylight, and plants. See `cabin` in the meadow's train.js for what it's given.
const PALE = '#e8cba0', WOOD = '#cfa473', DARKER = '#a67c4f', CREAM = '#f3ede1', BRASS = '#d2a03c', SHINE = '#f0cd7c', LEATHER = '#5d8f7c', POT = '#faf6ee', GREENS = ['#2f7d44', '#4f9f4c', '#83bf5b', '#26694a'], PINK = '#ea6cab';

// The window bends round you. Its lower and upper edge, from the left to the right, leaning back as it goes up.
const MANY = 10, BEND = 1.22, FRONT = 1.36, SIDE = .94, LOW = -.355, HIGH = .5;
const edge = (k, up, off = 0) => { const a = (k / MANY * 2 - 1) * BEND, x = SIDE + (FRONT - SIDE) * (Math.cos(a) - Math.cos(BEND)) / (1 - Math.cos(BEND)); return [x - .24 * up - off, .97 * Math.sin(a) / Math.sin(BEND) * (1 - .05 * up) * (1 - off * .5), LOW + (HIGH - LOW) * up]; };
export const panes = () => Array.from({length: MANY}, (_, k) => [edge(k, 0), edge(k + 1, 0), edge(k + 1, 1), edge(k, 1)]);

// A leaf from `at`, that goes `out` and `up` and bows down at its tip.
function leaf(s, [x, y, z], way, long, up, wide, ink) {
  const c = Math.cos(way), w = Math.sin(way), p = (d, h, v) => [x + c * d * long - w * v * wide, y + w * d * long + c * v * wide, z + h * long];
  s.side([p(0, 0, -.2), p(0, 0, .2), p(.55, up, 1), p(.55, up, -1)], ink), s.side([p(.55, up, -1), p(.55, up, 1), p(1, up * .8 - .1, .12), p(1, up * .8 - .1, -.12)], ink);
}
function pot(s, x, y, z, size = 1) {
  s.tube([x, y, z], .036 * size, .07 * size, POT, {sides: 12, end: .046 * size, top: '#4b3426'}), s.tube([x, y, z + .056 * size], .0475 * size, .014 * size, BRASS, {sides: 12, top: '#4b3426'});
}
function plant(s, x, y, z, size = 1) {
  pot(s, x, y, z, size);
  for (let k = 0; k < 11; k++) leaf(s, [x, y, z + .066 * size], k * 2.4, (.08 + (k * 7 % 5) * .012) * size, .5 + (k * 3 % 4) * .28, .015 * size, GREENS[k % 4]);
  for (const [a, h] of [[.4, .12], [2.6, .14], [4.4, .11]]) s.box([x + Math.cos(a) * .03 * size - .008, y + Math.sin(a) * .03 * size - .008, z + (.066 + h) * size - .008], [x + Math.cos(a) * .03 * size + .008, y + Math.sin(a) * .03 * size + .008, z + (.066 + h) * size + .008], PINK);
}
// What hangs down over an edge: a string of leaves.
function trailing(s, x, y, z, long, seed) {
  for (let k = 0; k * .03 < long; k++) { const a = k * 2.2 + seed, w = .016, p = [x + Math.cos(a) * .008, y + Math.sin(a) * .008, z - k * .03]; s.side([[p[0], p[1] - w, p[2]], [p[0], p[1], p[2] - .02], [p[0], p[1] + w, p[2]], [p[0], p[1], p[2] + .012]], GREENS[(k + Math.floor(seed)) % 4]); }
}

export function room(s, {SILL, TOP, BACK, POST, things, extinguisher}) {
  const both = f => { f(1), f(-1); }, ROOF = .63;
  // A bar along one piece of the window's edge, `w` high and `d` deep.
  const bar = (k, up, w, d, ink, z = 0) => { const four = off => [edge(k, up, off), edge(k + 1, up, off)], [a, b] = four(d), [p, q] = four(-.02), at = (o, h) => [o[0], o[1], o[2] + z + h]; s.block([at(a, -w), at(b, -w), at(q, -w), at(p, -w)], [at(a, w), at(b, w), at(q, w), at(p, w)], ink); };
  for (let k = 0; k < MANY; k++) {
    bar(k, 0, .02, .06, WOOD, .005), bar(k, 0, .006, .066, BRASS, .03), bar(k, 1, .026, .05, PALE), bar(k, 1, .006, .058, BRASS, -.03);
    const [a, b] = [edge(k, 0, .02), edge(k + 1, 0, .02)], shelf = ([x, y]) => [Math.max(.915, x - .34), y * .8, LOW - .004], [p, q] = [edge(k, 1), edge(k + 1, 1)];
    s.side([a, b, shelf(b), shelf(a)], DARKER, {to: [1, 0, 2]});  // the shelf goes on to the glass
    s.side([p, q, [.55, q[1] * .8, ROOF], [.55, p[1] * .8, ROOF]], k % 2 ? CREAM : PALE);  // and boards from over it up to the roof
  }
  for (const k of [2, 8]) {  // only two slim bars stand in the view
    const [x, y, z] = edge(k, 0), [X, Y, Z] = edge(k, 1), w = .009, four = (x, y, z) => [[x - .03, y - w, z], [x + .01, y - w, z], [x + .01, y + w, z], [x - .03, y + w, z]];
    s.block(four(x, y, z), four(X, Y, Z), BRASS);
  }
  both(k => { const at = (x, y, z) => [x, k * y, z]; s.block([at(.98, .9, LOW - .05), at(.98, 1.04, LOW - .05), at(.86, 1.04, LOW - .05), at(.86, .93, LOW - .05)], [at(.74, .87, .52), at(.74, 1.04, .52), at(.62, 1.04, .52), at(.62, .9, .52)], WOOD), s.block([at(.87, .915, LOW), at(.88, .93, LOW), at(.855, .95, LOW), at(.845, .935, LOW)], [at(.63, .885, .52), at(.64, .9, .52), at(.615, .92, .52), at(.605, .905, .52)], BRASS); });

  // The roof: boards, ribs of wood, and a round-ended skylight with a strip of light at either side.
  for (let n = 0; n < 8; n++) { const y = -.72 + n * .18; s.side([[.62, y, ROOF], [.62, y + .18, ROOF], [-1.55, y + .18, ROOF], [-1.55, y, ROOF]], n % 2 ? PALE : CREAM); }
  both(k => s.side([[.8, k * .97, .45], [.62, k * .72, ROOF], [-1.55, k * .72, ROOF], [-1.55, k * .97, .45]], PALE));
  for (const x of [.42, -.14, -.7, -1.26]) { s.box([x - .028, -.72, ROOF - .035], [x + .028, .72, ROOF], WOOD); both(k => s.block([[x - .028, k * .955, .43], [x + .028, k * .955, .43], [x + .028, k * .7, ROOF - .035], [x - .028, k * .7, ROOF - .035]], [[x - .028, k * .99, .45], [x + .028, k * .99, .45], [x + .028, k * .73, ROOF], [x - .028, k * .73, ROOF]], WOOD)); }
  both(k => s.box([-1.2, Math.min(k * .42, k * .45), ROOF - .02], [.36, Math.max(k * .42, k * .45), ROOF - .005], '#ffe3a4', {glow: .7}));
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, ROOF], [-1.55, -1, ROOF]], WOOD), s.box([-1.54, -.4, -1.45], [-1.5, .4, .42], CREAM), s.box([-1.5, -.26, -.12], [-1.485, .26, .3], BRASS), s.box([-1.49, -.23, -.09], [-1.475, .23, .27], '#8ec4c4'), s.tube([-1.47, .33, -.5], .014, .22, BRASS);
  s.side([[-1.55, -1, -1.45], [.9, -1, -1.45], [.9, 1, -1.45], [-1.55, 1, -1.45]], DARKER);

  // The sides: a wall of boards, windows with round corners and a brass rim, a padded bench, and a trough with plants along the sill.
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    for (let x = BACK - .25, n = 0; x < .9; x += .2, n++) box(x, .95, -1.45, Math.min(.98, x + .2), 1.04, SILL - .02, n % 2 ? PALE : WOOD);
    box(BACK - .25, .88, SILL - .035, .92, 1.05, SILL, DARKER), box(BACK - .25, .876, SILL - .03, .92, .884, SILL - .004, BRASS);
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .06, WOOD), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, PALE), box(POST[0], .935, SILL, POST[1], 1.05, TOP, WOOD), box(POST[0] + .05, .928, SILL, POST[1] - .05, .94, TOP, BRASS);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .7]]) {
      for (const [x, way] of [[from, 1], [to, -1]]) for (const [z, up] of [[SILL, 1], [TOP, -1]]) for (const [r, y, ink] of [[.15, .966, PALE], [.172, .975, BRASS]]) {
        const at = (a, b) => [x + way * a * r, k * y, z + up * b * r];
        s.side([at(0, 0), at(1, 0), at(.3, .3), at(0, 1)], ink, {to: [x, 0, z]});
      }
      box(from, .975, SILL, to, 1, SILL + .018, BRASS), box(from, .975, TOP - .018, to, 1, TOP, BRASS), box(from, .975, SILL, from + .016, 1, TOP, BRASS), box(to - .016, .975, SILL, to, 1, TOP, BRASS);
    }
    box(.7, .95, SILL, .95, 1.05, TOP, PALE);
    for (const [from, to] of [[.22, .8], [-.42, .16], [-1.06, -.48]]) box(from, .9, -.98, to, .955, -.44, CREAM), box(from + .04, .885, -.94, to - .04, .905, -.48, LEATHER), box((from + to) / 2 - .012, .878, -.72, (from + to) / 2 + .012, .89, -.7, BRASS);
    box(-1.12, .8, .37, .5, .955, .392, DARKER), box(-1.12, .795, .392, .5, .803, .41, BRASS);  // a rack, with something green on it
    for (const x of [-1.0, -.62, -.3, .06, .36]) { pot(s, x, k * .87, .392, .8); for (let n = 0; n < 5; n++) leaf(s, [x, k * .87, .44], n * 1.3 + x * 5, .07, .5, .014, GREENS[n % 4]); trailing(s, x + .02, k * .815, .43, .1 + (Math.abs(x * 37) % 1) * .16, x * 9 + 10); }
  });
  extinguisher(), things();
  s.block([[.893, -.935, -.313], [.893, .935, -.313], [.962, .935, -.313], [.962, -.935, -.313]], [[.9, -.935, -.268], [.9, .935, -.268], [.956, .935, -.268], [.956, -.935, -.268]], WOOD), s.block([[.695, -.935, -.625], [.695, .935, -.625], [.845, .935, -.625], [.845, -.935, -.625]], [[.715, -.935, -.54], [.715, .935, -.54], [.845, .935, -.483], [.845, -.935, -.483]], PALE);  // wood round the edges of the desk
  plant(s, 1.13, -.33, -.352, 1.15), plant(s, 1.06, .36, -.35, .8);
}
export const cabin = {panes, room, desk: [1.2, .62], plates: ['#c79d6b', '#f0d3a0', '#8f6a42', '#dbb486'], wipers: false};

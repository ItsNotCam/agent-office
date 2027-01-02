// The cab of a cable car: boards and brass, a ceiling of copper with ribs, and a lantern that glows over your head. See cabin.js, which hands over what it's built with.
// Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const WOOD = ['#2b1810', '#43281a', '#5b3823', '#744a2c'], BRASS = ['#5a3a14', '#9c6c24', '#cb9637', '#f0cc70'], COPPER = ['#5c2f1e', '#7d4129', '#a95f3a'], DARK = '#1b120d', GLOW = '#ffd76a', GEM = '#63ecd0';
const [W, B, T] = [.95, -.36, .5], ahead = z => 1.3 - (z - B) * .3, at = (y, z, near = 0) => [ahead(z) - near, y, z];
const panes = () => [[at(-W, B), at(W, B), at(W, T), at(-W, T)]];
function room(s, {SILL, TOP, BACK, POST, extinguisher, things}) {
  const both = f => { f(1), f(-1); }, strip = (y, z, Y, Z, d, D, ink) => s.block([at(y, z, d), at(Y, z, d), at(Y, z, d - .05), at(y, z, d - .05)], [at(y, Z, D), at(Y, Z, D), at(Y, Z, D - .05), at(y, Z, D - .05)], ink);
  // The windscreen: a brass frame, its upper corners cut off, and a bar down the middle that's as thin as it can be.
  strip(-1.05, B - .09, 1.05, B, .03, .03, WOOD[2]), strip(-1.05, B - .012, 1.05, B + .018, .045, .045, BRASS[2]), strip(-1.05, T - .03, 1.05, T + .1, .03, .03, WOOD[1]), strip(-1.05, T - .045, 1.05, T - .02, .045, .045, BRASS[2]);
  both(k => {
    const side = (y, Y) => [Math.min(k * y, k * Y), Math.max(k * y, k * Y)], [a, b] = side(W - .05, 1.07), [c, d] = side(W - .075, W - .045);
    strip(a, B - .05, b, T + .1, .05, .05, WOOD[2]), strip(c, B, d, T, .06, .06, BRASS[2]);
    for (const [r, near, ink] of [[.24, .05, BRASS[2]], [.2, .06, WOOD[1]]]) s.side([at(k * (W - .05), T - .03, near), at(k * (W - .05 - r), T - .03, near), at(k * (W - .05), T - .03 - r * .8, near), at(k * (W - .05), T - .03 - r * .8, near)], ink, {to: [0, 0, 0]});
    for (let n = 0; n < 5; n++) { const z = B + .08 + n * .18, y = k * (W + .005); s.side([at(y - .012, z, .056), at(y + .012, z, .056), at(y + .012, z + .024, .056), at(y - .012, z + .024, .056)], BRASS[3], {to: [0, 0, 0]}); }
  });
  // The ceiling of copper, bent down to the sides, with ribs of brass.
  const roof = [[-1, .47], [-.72, .63], [0, .7], [.72, .63], [1, .47]];
  for (let n = 1; n < roof.length; n++) {
    const [[y, z], [Y, Z]] = [roof[n - 1], roof[n]];
    s.side([[1.15, y, z], [1.15, Y, Z], [-1.55, Y, Z], [-1.55, y, z]], COPPER[n % 2]);
    for (const x of [.55, -.1, -.75, -1.4]) s.block([[x - .03, y, z - .035], [x + .03, y, z - .035], [x + .03, Y, Z - .035], [x - .03, Y, Z - .035]], [[x - .03, y, z], [x + .03, y, z], [x + .03, Y, Z], [x - .03, Y, Z]], BRASS[1]);
  }
  // Boards all round, with a rail of brass along them.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .69], [-1.55, -1, .69]], WOOD[1]), s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], DARK);
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    for (let n = 0; n < 9; n++) { const x = BACK - .25 + n * .25; box(x + .006, .95, -1.45, x + .244, 1.05, SILL, WOOD[2 + n % 2]); }
    box(BACK - .25, .96, -1.45, 1.2, 1.06, SILL, WOOD[0]), box(BACK - .25, .95, TOP, 1.15, 1.05, TOP + .08, WOOD[2]), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, WOOD[1]), box(POST[0], .935, SILL, POST[1], 1.05, TOP, WOOD[2]), box(.78, .945, SILL, 1.15, 1.05, TOP, WOOD[2]);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .78]]) for (const [x, z, X, Z] of [[from, SILL, to, SILL + .03], [from, TOP - .03, to, TOP], [from, SILL, from + .03, TOP], [to - .03, SILL, to, TOP]]) box(x, .945, z, X, 1, Z, BRASS[2]);
    box(BACK - .2, .9, SILL - .12, .8, .93, SILL - .085, BRASS[2]);
  });
  // A lantern on a hook, and on the shelf a lump of glowing crystal in a brass cup.
  const lamp = [.62, -.5];
  s.box([lamp[0] - .005, lamp[1] - .005, .56], [lamp[0] + .005, lamp[1] + .005, .66], BRASS[1]);
  s.tube([...lamp, .54], .06, .02, BRASS[2], {sides: 8}), s.tube([...lamp, .43], .045, .11, GLOW, {sides: 8, glow: 1}), s.tube([...lamp, .41], .055, .02, BRASS[1], {sides: 8});
  s.tube([1.1, -.66, -.35], .05, .04, BRASS[2], {sides: 10});
  for (const [x, y, r, h] of [[1.1, -.66, .016, .12], [1.095, -.685, .012, .075], [1.09, -.635, .012, .09]]) s.tube([x, y, -.32], r, h, GEM, {sides: 5, glow: .9});
  extinguisher();
}
// Dark boards with rivets of brass along the edges.
const wear = (c, box, [w, h], slim) => {
  for (const y of [1, h - 4]) box(BRASS[1], 0, y, w, 3), box(BRASS[3], 0, y, w, 1);
  if (!slim) for (let x = 8; x < w; x += 34) for (const y of [1, h - 4]) box(BRASS[0], x, y + 1, 2, 2);
};
export default {panes, room, desk: [1.3, .95], plates: [WOOD[2], WOOD[3], WOOD[0], DARK], edges: [WOOD[3], BRASS[1]], wipers: false, wear};

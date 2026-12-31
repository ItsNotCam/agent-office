// The cab of the station's capsules: thick and round, cream within orange, with one wide window that has its corners cut off, and large plain things to push and to read on a
// grey desk. See cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const CREAM = '#f6e3c1', SHADE = '#d9bf9c', ORANGE = '#d9691f', EMBER = '#a94c1c', GREY = '#565a6e', PLATE = '#6a6f84', DARK = '#2c2d40', BLACK = '#1d1e2c', STEEL = '#9a9fb4', TEAL = '#4cb1ab', AMBER = '#f7b63c', RED = '#ff6a4a', GREEN = '#4fe08e', DEEP = '#0f3d3a', LAMP = '#ffe9bd';
// The window leans back towards the top: how far ahead it is at `z`, and its corners from the bottom left on.
const ahead = z => 1.29 - (z + .36) * .34, [L, B, T, CUT] = [.95, -.36, .55, .22];
const ROUND = [[-L + CUT, B], [L - CUT, B], [L, B + CUT], [L, T - CUT], [L - CUT, T], [-L + CUT, T], [-L, T - CUT], [-L, B + CUT]];
const at = ([y, z], more = 0, nearer = 0) => { const l = Math.hypot(y, z - .08) || 1, Y = y + y / l * more, Z = z + (z - .08) / l * more; return [ahead(Z) - nearer, Y, Z]; };

export const panes = () => { const p = ROUND.map(q => at(q)); return [[p[0], p[1], p[2], p[7]], [p[7], p[2], p[3], p[6]], [p[6], p[3], p[4], p[5]]]; };
// A round plate that stands up and faces you, `r` across from its middle.
const disc = (s, [x, y, z], r, ink, more, N = 16) => { const p = k => { const a = k / N * 2 * Math.PI; return [x + Math.sin(a) * r * .3, y + Math.cos(a) * r, z + Math.sin(a) * r]; }; for (let k = 0; k < N / 2 - 1; k++) s.side([p(k), p(k + 1), p(N - 2 - k), p((N - 1 - k) % N)], ink, more); };
export function room(s, {SILL, TOP, BACK, POST, extinguisher}) {
  const both = f => { f(1), f(-1); }, N = ROUND.length;
  // Its frame: rubber round the glass, a broad cream ring that leans in, and orange from there to the walls.
  for (let k = 0; k < N; k++) {
    const [p, q] = [ROUND[k], ROUND[(k + 1) % N]], four = (a, b, c, d) => [at(p, a, b), at(q, a, b), at(q, c, d), at(p, c, d)], to = {to: [0, 0, 0]};
    s.side(four(0, 0, .01, .03), BLACK, to), s.side(four(.01, .03, .07, .13), CREAM, to), s.side(four(.07, .13, .1, .13), SHADE, to), s.side(four(.1, .13, .3, .24), ORANGE, to), s.side(four(.3, .24, .6, .24), EMBER, to);
  }
  // The roof, orange with cream ribs, bent down along the sides, and a strip of light on either side.
  s.side([[1.1, -.6, .69], [1.1, .6, .69], [-1.55, .6, .69], [-1.55, -.6, .69]], ORANGE);
  both(k => s.side([[1.1, k * .97, .49], [1.1, k * .6, .69], [-1.55, k * .6, .69], [-1.55, k * .97, .49]], ORANGE));
  for (const x of [.4, -.3, -1]) s.box([x - .05, -.62, .65], [x + .05, .62, .7], CREAM), both(k => s.block([[x - .05, k * .955, .46], [x + .05, k * .955, .46], [x + .05, k * .6, .65], [x - .05, k * .6, .65]], [[x - .05, k * 1, .49], [x + .05, k * 1, .49], [x + .05, k * .62, .7], [x - .05, k * .62, .7]], CREAM));
  both(k => { for (const [x, X] of [[-.2, .3], [-.9, -.4]]) s.block([[x, k * .87, .505], [X, k * .87, .505], [X, k * .74, .575], [x, k * .74, .575]], [[x, k * .88, .54], [X, k * .88, .54], [X, k * .75, .61], [x, k * .75, .61]], LAMP, {glow: .6}); });
  // The back wall, with a hatch.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .69], [-1.55, -1, .69]], EMBER);
  for (const [x, r, ink] of [[-1.53, .62, CREAM], [-1.51, .54, PLATE], [-1.49, .2, BLACK], [-1.48, .15, '#4a5f86']]) disc(s, [x, 0, r > .5 ? -.2 : .02], r, ink, {to: [0, 0, 0]}, 12);
  s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], DARK);
  // The sides, with a window before and one behind the post, their corners cut off as well.
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(BACK - .25, .95, -1.45, 1, 1.05, SILL, ORANGE), box(BACK - .25, .95, TOP, 1.1, 1.05, TOP + .08, ORANGE), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, ORANGE), box(POST[0], .935, SILL, POST[1], 1.05, TOP, CREAM), box(.7, .945, SILL, 1.12, 1.05, TOP, ORANGE);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .7]]) {
      for (const [x, way] of [[from, 1], [to, -1]]) for (const [z, up] of [[SILL, 1], [TOP, -1]]) for (const [r, y, ink] of [[.16, .95, CREAM], [.185, .97, BLACK]]) {
        const spot = (a, b) => [x + way * a * r, k * y, z + up * b * r];
        s.side([spot(0, 0), spot(1, 0), spot(.5, .5), spot(0, 1)], ink, {to: [x, 0, z]});
      }
      for (const [x, z, X, Z] of [[from, SILL, to, SILL + .04], [from, TOP - .04, to, TOP], [from, SILL, from + .04, TOP], [to - .04, SILL, to, TOP]]) box(x, .955, z, X, 1, Z, CREAM);
    }
    box(BACK - .25, .92, -.44, .98, .952, -.37, CREAM);
    for (const [from, to] of [[.3, .84], [-.36, .18], [-1.02, -.48]]) box(from, .92, -1.1, to, .952, -.54, EMBER), box(to - .12, .89, -.86, to - .08, .92, -.74, CREAM);
  });
  // On the desk: three large buttons, a round green radar that looks at you, and a mug.
  for (const [y, r, ink] of [[-.62, .05, ORANGE], [-.47, .042, TEAL], [-.345, .034, AMBER]]) s.block([[.97, y - r - .02, -.32], [.97, y + r + .02, -.32], [1.11, y + r + .02, -.32], [1.11, y - r - .02, -.32]], [[.985, y - r - .012, -.292], [.985, y + r + .012, -.292], [1.1, y + r + .012, -.272], [1.1, y - r - .012, -.272]], DARK), s.tube([1.04, y, -.285], r, .035, ink, {sides: 10, end: r * .92, top: ink});
  const radar = [1.03, .33, -.225];
  s.block([[1.03, .24, -.33], [1.03, .42, -.33], [1.12, .42, -.33], [1.12, .24, -.33]], [[1.04, .27, -.24], [1.04, .39, -.24], [1.12, .39, -.24], [1.12, .27, -.24]], DARK);
  for (const [off, r, ink, glow] of [[0, .105, STEEL], [.004, .088, DEEP], [.006, .062, '#1d7a63', .5], [.008, .057, DEEP], [.01, .032, '#1d7a63', .5], [.012, .027, DEEP]]) disc(s, [radar[0] - off, radar[1], radar[2]], r, ink, glow ? {glow} : {});
  for (const [y, Y, z, Z] of [[-.085, .085, -.0015, .0015], [-.0015, .0015, -.085, .085]]) s.side([[radar[0] - .016 + z * .3, radar[1] + y, radar[2] + z], [radar[0] - .016 + z * .3, radar[1] + Y, radar[2] + z], [radar[0] - .016 + Z * .3, radar[1] + Y, radar[2] + Z], [radar[0] - .016 + Z * .3, radar[1] + y, radar[2] + Z]], '#1d7a63', {glow: .5});
  disc(s, [radar[0] - .024, radar[1] + .03, radar[2] + .022], .012, GREEN, {glow: 1}, 8);
  s.tube([1.04, .62, -.33], .046, .1, CREAM, {sides: 10, top: '#5b3a2a'}), s.tube([1.04, .62, -.262], .0475, .016, ORANGE);
  for (const [x, y, z, X, Y, Z] of [[1.03, .66, -.3, 1.05, .7, -.285], [1.03, .66, -.25, 1.05, .7, -.235], [1.03, .69, -.3, 1.05, .705, -.235]]) s.box([x, y, z], [X, Y, Z], CREAM);
  extinguisher();
}
export default {panes, room, desk: [1.25, .9], plates: [GREY, STEEL, DARK, PLATE], edges: [GREY, STEEL], wipers: false};

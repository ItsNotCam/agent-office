// The cab of a train that hangs from a beam: a steel tube with eight sides, whose nose is all glass in a frame. See cabin.js, which has the other cab and
// draws both. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const FRAME = '#c3c7d0', JOINT = '#9a9fae', RUBBER = '#2b2b38', SKIN = '#d3d2cc', PANEL = '#aeb2be', INSET = '#8d92a2', FLOOR = '#2a2934', TEAL = '#3f9a92', LIGHT = '#ffedc4', CHROME = '#dfe2e8';
// The nose: a ring of panes that lean in from the tube, and one large pane that closes it. Both ends of that ring are how far ahead it is, and its corners at
// the right from the top down, as [y, z].
const TUBE = [.95, [[.6, .66], [.97, .46], [.97, -.32], [.6, -.95]]], TIP = [1.42, [[.4, .45], [.7, .2], [.7, -.27], [.4, -.6]]];
const corner = ([x, right], k) => { const [y, z] = right[k % 8 < 4 ? k % 8 : 7 - k % 8]; return [x, k % 8 < 4 ? y : -y, z]; };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), unit = a => a.map(v => v / Math.hypot(...a));
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];

// Its panes, each by its four corners.
export function panes() {
  const out = [];
  for (let k = 0; k < 8; k++) if (k !== 3) out.push([corner(TUBE, k), corner(TUBE, k + 1), corner(TIP, k + 1), corner(TIP, k)]);  // but for the one under the desk
  for (const [low, high] of [[1, 0], [2, 1], [3, 2]]) out.push([corner(TIP, 7 - low), corner(TIP, low), corner(TIP, high), corner(TIP, 7 - high)]);
  return out;
}
// `s` is what it's built in. The openings at the sides are where those of the other cab are, as the sun comes in by the same ones.
export function room(s, {SILL, TOP, BACK, POST}) {
  const both = f => { f(1), f(-1); };
  // A bar of the frame from p to q, `w` to each side and `d` deep, with a rubber edge behind it that the glass sits in.
  const bar = (p, q, w, d = w) => {
    const way = q.map((v, k) => v - p[k]), t = unit(cross(way, mix(p, q, .5))), n = unit(cross(t, way)), out = n.map((v, k) => v * Math.sign(n.reduce((s, u, k) => s + u * (p[k] + q[k]), 0)));
    const four = (at, w, a, b) => [[-w, a], [w, a], [w, b], [-w, b]].map(([i, j]) => at.map((v, k) => v + t[k] * i + out[k] * j));
    s.block(four(p, w, -d, d * .4), four(q, w, -d, d * .4), FRAME), s.block(four(p, w * 1.7, d * .4, d), four(q, w * 1.7, d * .4, d), RUBBER);
  };
  for (let k = 0; k < 8; k++) bar(corner(TUBE, k), corner(TUBE, k + 1), .045), bar(corner(TIP, k), corner(TIP, k + 1), .015), bar(corner(TUBE, k), corner(TIP, k), .018);
  for (let k = 0; k < 8; k++) { const [x, y, z] = corner(TIP, k), r = .024; s.box([x - r, y - r, z - r], [x + r * .3, y + r, z + r], JOINT); }  // where bars meet

  // The tube behind it: a roof, bent down along the sides, hoops, and a strip of light at each side.
  const [, [[top, high], [wide, bend]]] = TUBE;
  s.side([[.95, -top, high], [.95, top, high], [-1.55, top, high], [-1.55, -top, high]], SKIN);
  both(k => s.side([[.95, k * wide, bend], [.95, k * top, high], [-1.55, k * top, high], [-1.55, k * wide, bend]], SKIN));
  const on = (t, off) => [wide + (top - wide) * t - off * .48, bend + (high - bend) * t - off * .88];  // a spot on the bent part, `off` from it
  const slab = (x, X, from, to, deep, ink, more) => both(k => { const four = x => [[...on(from, 0)], [...on(to, 0)], [...on(to, deep)], [...on(from, deep)]].map(([y, z]) => [x, k * y, z]); s.block(four(x), four(X), ink, more); });
  for (const x of [.62, .02, -.58, -1.18]) s.box([x - .022, -top, high - .03], [x + .022, top, high], FRAME), slab(x - .022, x + .022, 0, 1, .03, FRAME);
  for (const [x, X] of [[.06, .58], [-.54, -.02], [-1.14, -.62]]) slab(x, X, .36, .66, .022, LIGHT, {glow: .6}), slab(x - .012, X + .012, .3, .72, .012, INSET);
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .66], [-1.55, -1, .66]], PANEL), s.box([-1.54, -.38, -1.45], [-1.5, .38, .44], SKIN), s.box([-1.5, -.24, -.08], [-1.48, .24, .3], RUBBER), s.box([-1.49, -.2, -.04], [-1.47, .2, .26], '#5a7088'), s.box([-1.5, .28, -.5], [-1.45, .32, -.26], CHROME);
  s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], FLOOR);
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(BACK - .25, .95, -1.45, .95, 1.04, SILL - .02, PANEL), box(BACK - .25, .9, SILL - .03, .93, 1.05, SILL, FRAME);
    box(BACK - .25, .95, TOP, .95, 1.05, TOP + .04, FRAME), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, SKIN), box(POST[0], .935, SILL, POST[1], 1.05, TOP, SKIN), box(.78, .945, SILL, .95, 1.05, TOP, SKIN);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .78]]) for (const [x, way] of [[from, 1], [to, -1]]) {  // the windows have round corners, and a rubber edge
      for (const [z, up] of [[SILL, 1], [TOP, -1]]) for (const [r, y, ink] of [[.13, .968, SKIN], [.155, .98, RUBBER]]) {
        const at = (a, b) => [x + way * a * r, k * y, z + up * b * r];
        s.side([at(0, 0), at(1, 0), at(.3, .3), at(0, 1)], ink, {to: [x, 0, z]});
      }
      box(Math.min(x, x + way * .02), .975, SILL, Math.max(x, x + way * .02), 1, TOP, RUBBER);
    }
    box(BACK, .975, SILL, .78, 1, SILL + .02, RUBBER), box(BACK, .975, TOP - .02, .78, 1, TOP, RUBBER);
    // Under them: smooth panels with a stripe along them, and a rail to hold on to.
    for (const [from, to] of [[.34, .86], [-.24, .28], [-.82, -.3]]) box(from, .925, -1.05, to, .952, -.5, SKIN), box(from + .05, .915, -1, to - .05, .927, -.56, PANEL);
    box(BACK - .25, .938, -.44, .9, .952, -.39, TEAL);
    for (const x of [-.72, -.12, .5]) box(x, .85, .395, x + .025, .95, .42, JOINT);
    box(-.76, .845, .39, .56, .87, .425, CHROME);
  });
}

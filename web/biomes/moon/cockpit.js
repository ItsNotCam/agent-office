// The cab of the moon's trains: a cockpit that's shut tight, white inside, with thick frames round small windows. See cabin.js, which hands over what it's
// built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const WHITE = '#dfe1e9', PANEL = '#c3c6d2', INSET = '#9a9eb2', STEEL = '#6f7389', DARK = '#33344a', BLACK = '#20202c', ORANGE = '#e07a34', LAMP = '#ffedc4', STRIP = '#7fe3ea', FLOOR = '#3a3b4d', RED = '#ff5a45', GREEN = '#8fd672';
// The windscreen leans back towards the top: how far ahead it is at `z`, and its corners from the bottom left on, cut off.
const ahead = z => 1.27 - (z + .36) * .34, [L, B, T, CUT] = [.92, -.36, .53, .2];
const ROUND = [[-L + CUT, B], [L - CUT, B], [L, B + CUT * .8], [L, T - CUT], [L - CUT, T], [-L + CUT, T], [-L, T - CUT], [-L, B + CUT * .8]];
const at = ([y, z], more = 0, in_ = 0) => { const l = Math.hypot(y, z - .04) || 1, Y = y + y / l * more, Z = z + (z - .04) / l * more; return [ahead(Z) - in_, Y, Z]; };

export const panes = () => { const p = ROUND.map(q => at(q)); return [[p[0], p[1], p[2], p[7]], [p[7], p[2], p[3], p[6]], [p[6], p[3], p[4], p[5]]]; };
export function room(s, {SILL, TOP, BACK, POST, extinguisher}) {
  const both = f => { f(1), f(-1); }, N = ROUND.length;
  // The frame of the windscreen: rubber round the glass, then a deep white ring with a bolt at each corner and between them.
  for (let k = 0; k < N; k++) {
    const [p, q] = [ROUND[k], ROUND[(k + 1) % N]], four = (a, b, c, d) => [at(p, a, b), at(q, a, b), at(q, c, d), at(p, c, d)], to = {to: [0, 0, 0]};
    s.side(four(0, 0, .012, .05), BLACK, to), s.side(four(.012, .05, .03, .12), STEEL, to), s.side(four(.03, .12, .1, .15), WHITE, to), s.side(four(.1, .15, .12, .13), ORANGE, to), s.side(four(.12, .13, .5, .13), PANEL, to);
    for (const t of [.14, .5, .86]) { const [x, y, z] = at([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], .065, .15); s.box([x - .012, y - .011, z - .011], [x, y + .011, z + .011], INSET); }
  }
  // The roof with its ribs, bent down along the sides, and a strip of light on either side.
  s.side([[1.1, -.6, .66], [1.1, .6, .66], [-1.55, .6, .66], [-1.55, -.6, .66]], WHITE);
  both(k => s.side([[1.1, k * .97, .47], [1.1, k * .6, .66], [-1.55, k * .6, .66], [-1.55, k * .97, .47]], PANEL));
  for (const x of [.42, -.2, -.82]) s.box([x - .03, -.62, .625], [x + .03, .62, .67], INSET), both(k => s.block([[x - .03, k * .955, .445], [x + .03, k * .955, .445], [x + .03, k * .6, .625], [x - .03, k * .6, .625]], [[x - .03, k * 1, .47], [x + .03, k * 1, .47], [x + .03, k * .62, .67], [x - .03, k * .62, .67]], INSET));
  both(k => { for (const [x, X] of [[-.14, .36], [-.76, -.26]]) s.block([[x, k * .87, .487], [X, k * .87, .487], [X, k * .74, .554], [x, k * .74, .554]], [[x, k * .88, .52], [X, k * .88, .52], [X, k * .75, .587], [x, k * .75, .587]], LAMP, {glow: .55}); });
  // The back wall, with the door to the train: round corners, a wheel to shut it with, and stripes round it.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .66], [-1.55, -1, .66]], PANEL), s.box([-1.545, -.46, -1.45], [-1.52, .46, .5], ORANGE), s.box([-1.54, -.4, -1.45], [-1.5, .4, .44], WHITE), s.box([-1.5, -.2, -.02], [-1.48, .2, .3], BLACK), s.box([-1.49, -.16, .02], [-1.47, .16, .26], '#5a7088');
  s.box([-1.49, -.13, -.42], [-1.45, .13, -.38], RED), s.box([-1.49, -.02, -.53], [-1.45, .02, -.27], RED);
  s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], FLOOR);
  // The sides, with a round-cornered window before and behind the post.
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(BACK - .25, .95, -1.45, 1, 1.05, SILL, PANEL), box(BACK - .25, .95, TOP, 1.1, 1.05, TOP + .06, PANEL), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, WHITE), box(POST[0], .935, SILL, POST[1], 1.05, TOP, WHITE), box(.7, .945, SILL, 1.12, 1.05, TOP, WHITE);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .7]]) {
      for (const [x, way] of [[from, 1], [to, -1]]) for (const [z, up] of [[SILL, 1], [TOP, -1]]) for (const [r, y, ink] of [[.17, .95, WHITE], [.2, .965, ORANGE], [.225, .98, BLACK]]) {
        const spot = (a, b) => [x + way * a * r, k * y, z + up * b * r];
        s.side([spot(0, 0), spot(1, 0), spot(.3, .3), spot(0, 1)], ink, {to: [x, 0, z]});
      }
      for (const [x, z, X, Z] of [[from, SILL, to, SILL + .025], [from, TOP - .025, to, TOP], [from, SILL, from + .025, TOP], [to - .025, SILL, to, TOP]]) box(x, .965, z, X, 1, Z, BLACK);
    }
    // Under them: lockers with round-cornered lids, an orange line, and a rail.
    box(BACK - .25, .938, -.42, .98, .952, -.38, ORANGE);
    for (const [from, to] of [[.36, .84], [-.2, .28], [-.76, -.28]]) box(from, .92, -1.1, to, .952, -.5, WHITE), box(from + .05, .908, -1.04, to - .05, .922, -.56, PANEL), box(to - .11, .89, -.84, to - .08, .915, -.72, STEEL);
    for (const x of [-.66, -.1, .46]) box(x, .85, .375, x + .03, .95, .405, STEEL);
    box(-.7, .842, .37, .53, .87, .41, ORANGE);
  });
  // Switches over the windscreen, on a panel that hangs down from the roof, with a lamp beside each row.
  s.block([[.6, -.42, .54], [.6, .42, .54], [.72, .42, .52], [.72, -.42, .52]], [[.52, -.42, .66], [.52, .42, .66], [.72, .42, .66], [.72, -.42, .66]], PANEL);
  for (let row = 0; row < 2; row++) for (let n = 0; n < 13; n++) {
    const y = -.375 + n * .06, z = .56 + row * .045, x = .586 - row * .03, on = (n * 7 + row * 5) % 4 < 2;
    if (n === 6) { s.box([x - .012, y - .016, z - .008], [x + .02, y + .024, z + .03], row ? RED : GREEN, {glow: 1}); continue; }
    s.box([x - .005, y - .004, z - .006], [x + .03, y + .032, z + .034], DARK), s.box([x - .024, y + .008, on ? z + .014 : z - .002], [x + .005, y + .02, on ? z + .03 : z + .014], WHITE);
  }
  // On the shelf: a screen at the left that shows the air outside is nought, a mug that's shut, and a small plant in a glass of its own.
  s.block([[1.0, -.74, -.33], [1.0, -.5, -.33], [1.1, -.5, -.33], [1.1, -.74, -.33]], [[1.03, -.74, -.18], [1.03, -.5, -.18], [1.08, -.5, -.18], [1.08, -.74, -.18]], INSET), s.block([[.996, -.725, -.315], [.996, -.515, -.315], [1.0, -.515, -.315], [1.0, -.725, -.315]], [[1.022, -.725, -.195], [1.022, -.515, -.195], [1.028, -.515, -.195], [1.028, -.725, -.195]], BLACK);
  for (let n = 0; n < 7; n++) s.box([.994 + n * .0, -.71 + n * .027, -.3], [1.012, -.692 + n * .027, -.285 + [.03, .05, .04, .065, .05, .07, .045][n]], n === 5 ? ORANGE : STRIP, {glow: .8});
  s.tube([1.04, .5, -.31], .034, .08, WHITE, {top: ORANGE}), s.tube([1.04, .5, -.285], .0355, .018, ORANGE);
  s.tube([1.04, .7, -.31], .045, .04, WHITE), s.tube([1.04, .7, -.27], .012, .05, '#4f8a42', {sides: 5}), s.box([1.01, .67, -.235], [1.07, .73, -.19], '#4f8a42'), s.box([1.02, .655, -.215], [1.06, .69, -.18], '#6aa84f'), s.box([1.0, .7, -.2], [1.05, .75, -.165], '#36703c');
  extinguisher();
}
export default {panes, room, desk: [1.24, .86], plates: ['#c3c6d2', '#eef0f5', '#7e8296', '#9da1b4'], wipers: false};

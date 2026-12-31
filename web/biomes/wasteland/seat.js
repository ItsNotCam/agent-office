// The seat you ride on: the bench of a covered wagon behind an old car's windscreen, with hoops and cloth over your head. Before it goes the cow, over whose back and between whose two heads you look. See
// cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const {PI, cos, sin} = Math;
const WOODEN = {wall: '#7a5c42', panel: '#96744f', dark: '#3a2c26', metal: '#8d9aa2', trim: '#e4a226', roof: '#e6d8b5', hoop: '#a5835c', floor: '#4a382c', back: '#c4b08e', hide: '#8a5a44', patch: '#d2b091', horn: '#ecdeba', pale: '#6fceba', spot: '#e4a226', cloth: '#ca4632'};
const TIN = {wall: '#a8b4b6', panel: '#33a39a', dark: '#3b4048', metal: '#5d6a73', trim: '#ca4632', roof: '#f5e9c6', hoop: '#a8b4b6', floor: '#5a4a44', back: '#ddcfa8', hide: '#6f5a50', patch: '#c4b096', horn: '#f5e9c6', pale: '#e97652', spot: '#f5e9c6', cloth: '#33a39a'};

// The cow, from its harness on: a broad back with patches, a tail, and two necks with a head each, horns out and up.
function cow(s, {hide, patch, horn, dark}) {
  const mid = [3.3, 0, -1.2], at = (a, b) => [mid[0] - cos(a) * cos(b) * 1.25, mid[1] + sin(a) * cos(b) * .62, mid[2] + sin(b) * .66], N = 14, M = 5;
  for (let m = 0; m < M; m++) for (let n = 0; n < N; n++) {
    const [a, b] = [n, n + 1].map(k => k / N * 2 * PI), [c, d] = [m, m + 1].map(k => k / M * PI / 2);
    s.side([at(a, c), at(b, c), at(b, d), at(a, d)], (n * 5 + m * 3) % 11 < 4 ? patch : hide, {from: mid});
  }
  s.block([[2.0, -.03, -.86], [2.0, .03, -.86], [2.06, .03, -.86], [2.06, -.03, -.86]], [[2.12, -.03, -.62], [2.12, .03, -.62], [2.2, .03, -.62], [2.2, -.03, -.62]], hide);
  for (const k of [-1, 1]) {
    const box = (x, y, z, X, Y, Z, ink) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink), four = (x, y, z, X, Y) => [[x, k * y, z], [x, k * Y, z], [X, k * Y, z], [X, k * y, z]];
    s.block(four(4.0, .06, -.9, 4.5, .44), four(4.5, .24, -.36, 4.86, .54), hide);
    box(4.5, .22, -.36, 5.0, .6, -.04, hide), box(4.49, .34, -.2, 4.5, .48, -.05, patch), box(5.0, .28, -.4, 5.4, .54, -.16, '#cf8882');
    for (const e of [-1, 1]) {
      const y = .41 + e * .2, Y = y + e * .2;
      s.block(four(4.62, y - .035, -.06, 4.7, y + .035), four(4.6, Y - .03, .06, 4.67, Y + .03), horn), s.block(four(4.6, Y - .03, .06, 4.67, Y + .03), four(4.66, Y - .014 + e * .03, .24, 4.69, Y + .014 + e * .03), horn);
      box(4.6, y + e * .02 - .05, -.17, 4.7, y + e * .1 + .05, -.1, dark);
    }
    s.block([[1.5, k * .3 - .008, -.62], [1.5, k * .3 + .008, -.62], [1.5, k * .3 + .008, -.6], [1.5, k * .3 - .008, -.6]], [[4.55, k * .62 - .012, -.26], [4.55, k * .62 + .012, -.26], [4.55, k * .62 + .012, -.235], [4.55, k * .62 - .012, -.235]], '#4a382c');  // the reins
  }
}

export const panes = () => [[[1.33, -.92, -.36], [1.33, .92, -.36], [1.02, .88, .44], [1.02, -.88, .44]]];
const room = ink => (s, {SILL, TOP, BACK, POST, extinguisher}) => {
  const both = f => { f(1), f(-1); }, {wall, panel, dark, metal, trim, roof, hoop, floor, back, cloth} = ink;
  cow(s, ink);
  // The windscreen came off an old car: a rounded frame of metal, on a sill of planks, with a post at each side.
  s.box([1.28, -1, -.4], [1.42, 1, -.345], wall), s.box([1.27, -.95, -.347], [1.31, .95, -.334], metal);
  both(k => {
    const at = (x, y, z) => [x, k * y, z];
    s.block([at(1.34, .9, -.42), at(1.34, 1.04, -.42), at(1.0, 1.04, -.42), at(1.1, .925, -.42)], [at(1.03, .86, .5), at(1.03, 1.04, .5), at(.7, 1.04, .5), at(.79, .9, .5)], wall);
    s.block([at(1.34, .78, -.35), at(1.34, .92, -.35), at(1.31, .92, -.35), at(1.31, .78, -.35)], [at(1.3, .9, -.24), at(1.3, .92, -.24), at(1.27, .92, -.24), at(1.27, .9, -.24)], metal);
  });
  s.block([[.8, -1, .44], [.8, 1, .44], [1.08, 1, .455], [1.08, -1, .455]], [[.72, -1, .62], [.72, 1, .62], [1.06, 1, .62], [1.06, -1, .62]], wall), s.box([.79, -.92, .445], [.81, .92, .462], metal);
  // Cloth over hoops, bent down along the sides, with a patch.
  s.side([[.8, -.6, .66], [.8, .6, .66], [-1.55, .6, .66], [-1.55, -.6, .66]], roof), both(k => s.side([[.8, k * .97, .46], [.8, k * .6, .66], [-1.55, k * .6, .66], [-1.55, k * .97, .46]], roof));
  for (const x of [.42, -.2, -.82]) s.box([x - .03, -.62, .63], [x + .03, .62, .665], hoop), both(k => s.block([[x - .03, k * .955, .44], [x + .03, k * .955, .44], [x + .03, k * .6, .63], [x - .03, k * .6, .63]], [[x - .03, k * .99, .46], [x + .03, k * .99, .46], [x + .03, k * .63, .665], [x - .03, k * .63, .665]], hoop));
  s.box([.02, -.34, .645], [.28, -.06, .655], cloth), s.box([-.5, .1, .645], [-.32, .34, .655], panel);
  // Behind you: a curtain that shuts the wagon off, a chest and a rolled blanket.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .66], [-1.55, -1, .66]], back);
  for (let n = 0; n < 9; n++) s.box([-1.54, -.9 + n * .21, -1.3], [-1.5, -.82 + n * .21, .5], n % 2 ? cloth : roof);
  s.box([-1.5, -.8, -1.45], [-1.1, .1, -.9], panel), s.box([-1.09, -.4, -1.1], [-1.07, -.28, -.98], metal);
  s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], floor);
  // The sides, of planks, with openings to look out by and a rope to hold on to.
  both(k => {
    const box = (x, y, z, X, Y, Z, colour, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], colour, more);
    box(BACK - .25, .95, -1.45, 1, 1.04, SILL - .02, wall), box(BACK - .25, .87, SILL - .035, .98, 1.05, SILL, panel);
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .05, hoop), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, hoop), box(POST[0], .935, SILL, POST[1], 1.05, TOP, hoop);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .74]]) box(from, .975, SILL, to, 1, SILL + .022, dark), box(from, .975, TOP - .022, to, 1, TOP, dark);
    for (const z of [-.55, -.78, -1.01]) box(BACK - .25, .935, z, .98, .952, z + .2, z === -.78 ? panel : wall);
    for (let n = 0; n < 4; n++) box(-.9 + n * .5, .92, -.52, -.86 + n * .5, .95, -.48, metal);
    box(-.62, .86, .37, .33, .885, .4, trim), box(-.62, .86, .37, -.59, .95, .4, dark), box(.3, .86, .37, .33, .95, .4, dark);
  });
  // Over the glass hang a lantern and a string of small flags; on the shelf stand a wind-up radio, a mug and a flower in a tin.
  s.box([.9, -.012, .4], [.91, .012, .47], dark), s.tube([.905, 0, .27], .032, .1, '#ffe2a0', {sides: 8}), s.tube([.905, 0, .255], .04, .02, metal, {sides: 8}), s.tube([.905, 0, .37], .042, .03, metal, {sides: 8, end: .014});
  for (let n = 0; n < 12; n++) { const y = -.86 + n * .15, low = .42; if (n > 4 && n < 7) continue; s.side([[.97, y, low], [.97, y + .1, low], [.98, y + .05, low - .075], [.98, y + .05, low - .075]], [ink.cloth, ink.pale, ink.spot, ink.roof][n % 4]); }
  s.up = .04;
  s.box([1.0, -.72, -.35], [1.14, -.44, -.2], cloth), s.box([.99, -.7, -.33], [1.0, -.58, -.22], roof), s.tube([1.02, -.5, -.2], .02, .03, metal, {sides: 8}), s.box([.985, -.56, -.3], [1.0, -.46, -.25], '#ffd571', {glow: .7}), s.box([1.1, -.7, -.2], [1.106, -.694, .02], metal);
  s.tube([1.06, .46, -.35], .034, .08, metal, {top: '#4b2c1e'}), s.box([1.05, .49, -.33], [1.07, .52, -.28], metal);
  s.tube([1.06, .7, -.35], .045, .07, trim, {sides: 8, top: dark}), s.tube([1.06, .7, -.28], .008, .1, '#546638', {sides: 5}), s.tube([1.06, .7, -.19], .034, .018, roof, {sides: 7, top: trim}), s.box([1.055, .7, -.25], [1.065, .75, -.235], '#697d44');
  s.up = 0, extinguisher();
};
const plates = ({panel, trim, dark, hoop}) => [panel, trim, dark, hoop];
const seat = ink => ({panes, room: room(ink), desk: [1.36, .93], plates: plates(ink), wipers: true});
export default {...seat(WOODEN), kinds: {futuristic: seat(TIN)}};

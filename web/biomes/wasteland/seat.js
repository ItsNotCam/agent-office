// The seat you ride on: the bench of a covered wagon behind an old car's windscreen, with hoops and cloth over your head. Before it goes the beetle, whose shell and feelers you look over. See
// cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const {PI, cos, sin} = Math;
const WOODEN = {wall: '#7a5c42', panel: '#96744f', dark: '#3a2c26', metal: '#8d9aa2', trim: '#e4a226', roof: '#e6d8b5', hoop: '#a5835c', floor: '#4a382c', back: '#c4b08e', shell: '#33a39a', pale: '#6fceba', spot: '#e4a226', cloth: '#ca4632'};
const TIN = {wall: '#a8b4b6', panel: '#33a39a', dark: '#3b4048', metal: '#5d6a73', trim: '#ca4632', roof: '#f5e9c6', hoop: '#a8b4b6', floor: '#5a4a44', back: '#ddcfa8', shell: '#ca4632', pale: '#e97652', spot: '#f5e9c6', cloth: '#33a39a'};

// The beetle, from its harness on: a round shell with a seam and spots, a black head, and two feelers that end in knobs.
function beetle(s, {shell, pale, spot, cloth, dark}) {
  const mid = [3.5, 0, -1.12], at = (a, b) => [mid[0] - cos(a) * cos(b) * 1.35, mid[1] + sin(a) * cos(b) * .86, mid[2] + sin(b) * .74], N = 16, M = 5;
  for (let m = 0; m < M; m++) for (let n = 0; n < N; n++) {
    const [a, b] = [n, n + 1].map(k => k / N * 2 * PI), [c, d] = [m, m + 1].map(k => k / M * PI / 2), dot = (m === 2 || m === 3) && n % 4 === 1;
    s.side([at(a, c), at(b, c), at(b, d), at(a, d)], dot ? spot : m > 2 ? pale : shell, {from: mid});
  }
  s.box([2.2, -.02, -.52], [3.4, .02, -.36], '#2c2832'), s.box([4.5, -.34, -1.2], [5.1, .34, -.66], '#2c2832');
  for (const k of [-1, 1]) {
    s.block([[4.7, k * .2 - .03, -.7], [4.7, k * .2 + .03, -.7], [4.78, k * .2 + .03, -.7], [4.78, k * .2 - .03, -.7]], [[5.2, k * .75 - .02, -.12], [5.2, k * .75 + .02, -.12], [5.26, k * .75 + .02, -.12], [5.26, k * .75 - .02, -.12]], '#2c2832');
    s.box([5.17, k * .75 - .06, -.14], [5.3, k * .75 + .06, -.02], spot);
    s.block([[1.5, k * .34 - .02, -.62], [1.5, k * .34 + .02, -.62], [1.5, k * .34 + .02, -.58], [1.5, k * .34 - .02, -.58]], [[2.9, k * .5 - .02, -.56], [2.9, k * .5 + .02, -.56], [2.9, k * .5 + .02, -.52], [2.9, k * .5 - .02, -.52]], cloth);  // the reins
  }
}

export const panes = () => [[[1.33, -.92, -.36], [1.33, .92, -.36], [1.02, .88, .44], [1.02, -.88, .44]]];
const room = ink => (s, {SILL, TOP, BACK, POST, extinguisher}) => {
  const both = f => { f(1), f(-1); }, {wall, panel, dark, metal, trim, roof, hoop, floor, back, cloth} = ink;
  beetle(s, ink);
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

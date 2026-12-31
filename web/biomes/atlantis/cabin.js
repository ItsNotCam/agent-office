// The cabs of the trains under the sea: that of a small submarine, of riveted brass and iron round one great window, and a smooth one of pearl. Both have wide
// panes at the sides.
// Everything is in metres or so from where your head is: x to the front, y to the right and z up. See cabin.js in web/ for what `s` can do.
const TAU = 2 * Math.PI, ROUND = 32;
// Round shapes with corners that are more or less square: 2 is an oval, and more than that nearer to a box.
const curve = (a, w, h, square = 2) => { const c = Math.cos(a), s = Math.sin(a), r = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square); return [c * r * w, s * r * h]; };
const LOOKS = {
  brass: {wall: '#2f4a4c', plate: '#3a595a', ring: '#c6843a', bright: '#efb45c', dark: '#7d4e22', rib: '#98662f', roof: '#36504f', floor: '#131f22', trim: '#6e2f2c', glow: '#ffd884', back: '#2a4143', window: [.87, .455, .06, 2.5], bolts: 28},
  pearl: {wall: '#b9cfc8', plate: '#cadcd5', ring: '#dcebe4', bright: '#f2fbf6', dark: '#5f8583', rib: '#9dbab4', roof: '#d2e2db', floor: '#1b2c30', trim: '#2f6f70', glow: '#8ff4ea', back: '#a8c2bb', window: [.95, .46, .06, 3.2], bolts: 0},
};

const room = look => (s, {SILL, TOP, BACK, things, extinguisher}) => {
  const {wall, plate, ring, bright, dark, rib, roof, floor, trim, glow, back, window: [W, H, MID, SQUARE], bolts} = LOOKS[look], smooth = look === 'pearl';
  // The window in front: a rounded frame that stands out from the wall, and the wall round it.
  const at = (a, more, x) => { const [y, z] = curve(a, W + more, H + more, SQUARE); return [x, y, MID + z]; }, out = a => { const c = Math.cos(a), n = Math.sin(a), r = Math.min(1.06 / Math.max(1e-6, Math.abs(c)), (n > 0 ? .66 - MID : 1.5 + MID) / Math.max(1e-6, Math.abs(n))); return [.95, c * r, MID + n * r]; };
  const turns = [...Array.from({length: ROUND}, (_, k) => k / ROUND * TAU), ...[[1.06, .66 - MID], [-1.06, .66 - MID], [-1.06, -1.5 - MID], [1.06, -1.5 - MID]].map(([y, z]) => (Math.atan2(z, y) + TAU) % TAU)].sort((a, b) => a - b);
  turns.forEach((a, k) => {
    const b = turns[(k + 1) % turns.length], light = Math.sin(a) < 0 ? dark : ring;
    s.side([at(a, 0, 1), at(b, 0, 1), at(b, 0, .93), at(a, 0, .93)], dark, {to: [.9, 0, MID]});
    s.side([at(a, 0, .93), at(b, 0, .93), at(b, .022, .905), at(a, .022, .905)], bright), s.side([at(a, .022, .905), at(b, .022, .905), at(b, .072, .905), at(a, .072, .905)], light), s.side([at(a, .072, .905), at(b, .072, .905), at(b, .085, .945), at(a, .085, .945)], dark);
    s.side([at(a, .085, .945), at(b, .085, .945), out(b), out(a)], wall);
  });
  for (let k = 0; k < bolts; k++) { const [x, y, z] = at((k + .5) / bolts * TAU, .047, .9); s.box([x, y - .009, z - .009], [x + .008, y + .009, z + .009], bright); }
  if (smooth) turns.forEach((a, k) => { const b = turns[(k + 1) % turns.length]; s.side([at(a, .036, .9), at(b, .036, .9), at(b, .048, .9), at(a, .048, .9)], glow, {glow: .85}); });
  // The sides are plain glass from the sill to the roof, nearly all along, with one slim post, as you want to see the sea go by.
  const FROM = -1.36, TO = .9, LOW = SILL - .1, HIGH = TOP + .06;
  for (const k of [-1, 1]) {
    const side = (x, z, X, Z, ink, y = .955) => s.side([[x, k * y, z], [X, k * y, z], [X, k * y, Z], [x, k * y, Z]], ink), bar = (x, z, X, Z, ink) => s.box([x, Math.min(k * .94, k * 1), z], [X, Math.max(k * .94, k * 1), Z], ink);
    side(-1.55, LOW - .02, FROM, HIGH + .06, wall), side(TO, LOW - .02, .96, HIGH + .06, wall);
    bar(FROM, LOW - .022, TO, LOW, ring), bar(FROM, HIGH, TO, HIGH + .022, ring), bar(FROM - .022, LOW - .022, FROM, HIGH + .022, ring), bar(TO, LOW - .022, TO + .022, HIGH + .022, ring), bar(-.16, LOW, -.125, HIGH, ring);
  }
  for (const k of [-1, 1]) {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(-1.55, .93, LOW - .06, .92, 1.02, LOW - .02, ring), box(-1.55, .95, -1.45, .95, 1.04, LOW - .06, wall);
    for (const [from, to] of [[.34, .86], [-.24, .28], [-.82, -.3]]) box(from, .925, -1.05, to, .952, -.52, plate), box(from + .05, .915, -1, to - .05, .927, -.57, trim);
    s.side([[.96, k * .955, HIGH + .06], [.96, k * .66, .7], [-1.55, k * .66, .7], [-1.55, k * .955, HIGH + .06]], roof);
    if (!smooth) for (const [y, z, r] of [[.9, .53, .022], [.84, .565, .016]]) box(-1.55, y - r, z - r, .9, y + r, z + r, rib);  // pipes along the roof
    else box(-1.3, .8, .605, .85, .83, .615, glow, {glow: .7});
  }
  s.side([[.96, -.66, .7], [.96, .66, .7], [-1.55, .66, .7], [-1.55, -.66, .7]], roof);
  for (const x of smooth ? [.1, -.8] : [.62, .1, -.42, -.94]) {  // hoops
    s.box([x - .025, -.66, .665], [x + .025, .66, .7], rib);
    for (const k of [-1, 1]) s.block([[x - .025, k * .95, HIGH + .03], [x + .025, k * .95, HIGH + .03], [x + .025, k * .66, .665], [x - .025, k * .66, .665]], [[x - .025, k * .98, HIGH + .06], [x + .025, k * .98, HIGH + .06], [x + .025, k * .68, .7], [x - .025, k * .68, .7]], rib);
  }
  s.tube([-.35, 0, .6], .1, .06, ring, {end: .13}), s.box([-.42, -.07, .59], [-.28, .07, .6], glow, {glow: .8});
  // The wall at the back with a round door, and its wheel.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .7], [-1.55, -1, .7]], back), s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], floor);
  for (const [r, R, x, ink] of [[.52, .62, -1.53, ring], [0, .52, -1.54, plate], [.14, .17, -1.5, bright]]) for (let k = 0; k < 20; k++) { const p = (k, r) => [x, Math.cos(k / 20 * TAU) * r, -.32 + Math.sin(k / 20 * TAU) * r * 1.25]; s.side([p(k, r), p(k + 1, r), p(k + 1, R), p(k, R)], ink); }
  s.box([-1.52, -.15, -.33], [-1.5, .15, -.31], bright), s.box([-1.52, -.01, -.5], [-1.5, .01, -.14], bright);
  things(), smooth || extinguisher();
};
// What the light does that comes in through the water: it moves over all that faces up or in.
const play = `float play(vec3 p, vec3 n) {
  vec2 q = p.xy * 2.1 + p.z * vec2(1.7, 1.1);
  float t = u_time * .8, a = sin(q.x * 3.1 + t + sin(q.y * 2.3 - t * .7) * 1.7), b = sin(q.y * 3.7 - t * 1.2 + sin(q.x * 2.9 + t * .5) * 1.7), v = pow(1. - abs(a + b) * .5, 7.);
  return floor(v * 4. + .3) / 4. * (.22 + .34 * max(n.z, 0.) + .16 * abs(n.y));
}`;
const panes = ([w, h, mid, square]) => () => [Array.from({length: 4}, (_, k) => { const [y, z] = curve(-Math.PI * .75 + k * Math.PI / 2, w, h, square); return [1.02, y, mid + z]; })];
const cab = (look, plates, edges) => ({room: room(look), panes: panes(LOOKS[look].window), desk: [1.02, .84], plates, edges, wipers: false});
export default {...cab('brass', ['#33494b', '#d9a94e', '#1c2b2d', '#8a672c'], ['#24383a', '#a9702f']), play, kinds: {futuristic: cab('pearl', ['#a9c2bb', '#8ff4ea', '#6d8f8b', '#d8e8e1'], ['#7f9c96', '#dcebe4'])}};

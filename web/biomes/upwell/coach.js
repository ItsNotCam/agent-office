// The cable car as it's built for the ride: a saloon of boards and brass with arched windows and people behind them, a copper roof with a row of lights along the top, and two trolleys whose
// wheels run on the cable. In sixteenths of a tile, from the middle of its floor: u to the front, v to the right, h up. See `solid` in docs/BIOMES.md.
import {dice} from '../../dice.js';
import {kit} from '../../kit.js';
import {MADE} from '../../skins.js';

const {PI, abs, cos, sin} = Math, {FLAT, PLANK} = MADE, STEPS = 4, SPOKES = 5, WHEEL = 1.55, CABLE = 16.5;
const GOLD = [236, 194, 90], BRASS = [203, 150, 55], BRONZE = [122, 84, 30], DARK = [38, 28, 22], NIGHT = [58, 36, 22, FLAT], LIT = [255, 205, 98, FLAT], PALE = [255, 236, 170, FLAT], GEM = [110, 240, 212, FLAT], HEAD = [255, 246, 208, FLAT], TAIL = [255, 96, 62, FLAT];
const at = ([u, v, h]) => [u / 16, v / 16, h / 16];
// Something round that faces sideways (`side` 1 or -1) or ahead: what's `up` for a lathe goes out from there.
const aside = (u, v, h, side) => ([a, b, c]) => at([u + a, v + c * side, h + b]), ahead = (u, v, h, end) => ([a, b, c]) => at([u + c * end, v + a, h + b]);

const L = 12.2, W = 4.5, SILL = 4.4, ARCH = 7.3, TOP = 8.7, EAVE = 9.9, EVERY = 3.9, MANY = 6, HALF = 1.45;
export const built = (end, [body, roof]) => (mesh, step) => {
  const {box, face, lathe, loft, bar, sheet} = kit(mesh, 0, 1, 2.4), board = [...body, PLANK], mids = Array.from({length: MANY}, (_, k) => (k - (MANY - 1) / 2) * EVERY);
  const both = f => { f(1), f(-1); }, span = (side, a, b) => [Math.min(side * a, side * b), Math.max(side * a, side * b)];
  // Below the floor: a beam, rods that keep it straight, two tanks, and lumps of the crystal that makes it weigh next to nothing.
  box(at, [-L, L], [-3.9, 3.9], [.4, 1.5], DARK, DARK, true), box(at, [-L + 1, L - 1], [-.9, .9], [-.7, .4], BRONZE, BRONZE, true);
  both(s => {
    for (const [p, q] of [[[-10.5, .4], [-4, -1.9]], [[-4, -1.9], [4, -1.9]], [[4, -1.9], [10.5, .4]]]) bar(at, [p[0], s * 2.9, p[1]], [q[0], s * 2.9, q[1]], .22, BRASS);
    for (const u of [-4, 4]) box(at, [u - .35, u + .35], span(s, 2.6, 3.2), [-2, .5], BRASS, BRASS, true);
    lathe(([a, b, c]) => at([c, s * 1.9 + a, -.7 + b]), [[0, -3], [.95, -2.7], [.95, 2.7], [0, 3]], 8, k => k === 1 ? [...roof] : GOLD);
  });
  for (const u of [-7.5, 7.5]) lathe(([a, b, c]) => at([u + a, b, c]), [[0, -3.4], [.8, -2], [.9, -.9], [.4, -.4]], 5, GEM), box(at, [u - 1.1, u + 1.1], [-1.1, 1.1], [-.9, .1], BRASS, BRASS, true);
  // Inside it's all light, with the walls in front of that.
  box(at, [-L + .3, L - .3], [-W + .45, W - .45], [1.5, EAVE], LIT, LIT);
  both(s => {
    const v = s * W, out = a => span(s, W - .5, W + a), flat = (four, ink, off = .02) => face(four.map(([u, h]) => at([u, v + s * off, h])), ink, at([four[0][0], 0, 5]));
    for (const [k, u] of [...mids, mids[MANY - 1] + EVERY].entries()) {  // the posts between the windows, and boards below them
      const from = k ? mids[k - 1] + HALF : -L, to = k < MANY ? u - HALF : L;
      box(at, [from, to], out(0), [SILL, EAVE], board), box(at, [(from + to) / 2 - .35, (from + to) / 2 + .35], out(.35), [1.5, EAVE], BRASS, GOLD);
      box(at, [(from + to) / 2 - .6, (from + to) / 2 + .6], out(.5), [TOP - .2, TOP + .5], GOLD);
    }
    box(at, [-L, L], out(0), [1.5, SILL], board);
    for (const u of mids) {
      box(at, [u - HALF - .05, u + HALF + .05], out(0), [TOP, EAVE], board);
      // The arch over it, and its frame.
      const arc = Array.from({length: 7}, (_, k) => { const a = PI * k / 6; return [u - cos(a) * HALF, ARCH + sin(a) * (TOP - ARCH)]; });
      for (let k = 1; k < 7; k++) { const [p, q] = [arc[k - 1], arc[k]], x = k < 4 ? u - HALF : u + HALF; flat([p, q, [k < 4 ? q[0] : x, TOP], [k < 4 ? x : p[0], TOP]], board, -.02); bar(at, [p[0], v + s * .12, p[1]], [q[0], v + s * .12, q[1]], .17, GOLD); }
      both(e => bar(at, [u + e * HALF, v + s * .12, SILL], [u + e * HALF, v + s * .12, ARCH], .17, GOLD));
      bar(at, [u - HALF, v - s * .15, ARCH], [u + HALF, v - s * .15, ARCH], .12, BRONZE), bar(at, [u, v - s * .15, ARCH], [u, v - s * .15, TOP], .12, BRONZE);
      // Somebody who looks out, or only the lamp on the table.
      const luck = dice(`seat ${u} ${s} ${end}`), deep = -.4, who = (a, b, h, H, ink) => flat([[u + a, h], [u + b, h], [u + b, H], [u + a, H]], ink, deep);
      if (luck < .55) { const x = luck - .3; who(x - .75, x + .75, SILL, 5.5, NIGHT), who(x - .5, x + .5, 5.5, 6.5, NIGHT), who(x - .62, x + .62, 6.3, 6.8, [122, 84, 30, FLAT]); }
      else if (luck < .8) who(-.3, .3, SILL, 5.2, NIGHT), who(-.55, .55, 5.2, 6, PALE);
      // A panel below each window.
      for (const [a, b, h, H] of [[-1.2, 1.2, 2.3, 2.5], [-1.2, 1.2, 3.5, 3.7], [-1.2, -1, 2.3, 3.7], [1, 1.2, 2.3, 3.7]]) box(at, [u + a, u + b], out(.14), [h, H], BRONZE);
    }
    // Rails along it with rivets, and a strip of green glass under the eaves.
    for (const [h, H, ink, off] of [[1.3, 1.9, BRASS, .3], [SILL - .5, SILL, BRASS, .45], [EAVE - .5, EAVE, GOLD, .5]]) box(at, [-L - .1, L + .1], out(off), [h, H], ink, GOLD, true);
    for (let u = -L + .6; u < L; u += 1.3) box(at, [u - .14, u + .14], out(.58), [SILL - .36, SILL - .1], PALE.slice(0, 3));
    for (const u of mids) box(at, [u - 1, u + 1], out(.1), [TOP + .25, EAVE - .6], GEM);
    // Its badge: a gear.
    lathe(aside(0, v + s * .1, 2.9, s), [[1.25, 0], [1.25, .4], [.7, .4], [.7, .5], [0, .5]], 12, (ring, k) => ring < 2 ? k % 2 ? GOLD : BRONZE : ring === 2 ? GOLD : roof);
  });
  // The roof, bent, with ribs, and a raised part along the middle with lights on both sides.
  const bow = (r, top, from = EAVE) => Array.from({length: 9}, (_, k) => { const a = PI * k / 8; return [-cos(a) * r, from + sin(a) * (top - from)]; }), ribs = (u, U, r, top, from) => [u, U].map(x => bow(r, top, from).map(([v, h]) => [x, v, h]));
  loft(at, ribs(-L - .5, L + .5, W + 1, 12.3), (_, k) => roof.map(v => v * (k % 2 ? 1 : .93)), roof);
  for (let u = -L - .3; u <= L + .4; u += (2 * L + .6) / 8) loft(at, ribs(u - .22, u + .22, W + 1.12, 12.5), () => BRASS, BRASS);
  box(at, [-8.6, 8.6], [-1.9, 1.9], [11.6, 13.5], LIT);
  for (let u = -8.6; u <= 8.7; u += 17.2 / 9) both(s => box(at, [u - .2, u + .2], span(s, 1.7, 2.1), [11.6, 13.5], BRONZE));
  both(s => box(at, [-8.8, 8.8], span(s, 1.7, 2.15), [13.3, 13.7], GOLD)), loft(at, ribs(-9.2, 9.2, 2.6, 14.8, 13.6), () => roof, BRASS);
  for (const u of [-2.6, 2.6]) lathe(([a, b, c]) => at([u + a, b, c]), [[.45, 14.4], [.45, 15.4], [.85, 15.5], [0, 15.9]], 8, BRASS);

  // The trolleys: two plates on each, and between those two wheels that run on the cable.
  for (const u of [-6, 6]) {
    both(s => {
      for (const e of [-1, 1]) bar(at, [u + e * 2.6, s * 1.7, 12.4], [u + e * .8, s * 1, CABLE + 1.6], .34, BRASS);
      sheet(at, [[u - 3, s * 1 - .15, CABLE + 1.5], [u + 3, s * 1 - .15, CABLE + 1.5], [u + 3, s * 1 + .15, CABLE + 1.5], [u - 3, s * 1 + .15, CABLE + 1.5]], 1.2, BRONZE, GOLD);
      for (const e of [-1, 1]) lathe(aside(u + e * 1.75, s * 1.1, CABLE + .4 + WHEEL, s), [[.5, 0], [.5, .4], [0, .4]], 6, GOLD);
    });
    for (const e of [-1, 1]) {
      const [x, h] = [u + e * 1.75, CABLE + .4 + WHEEL], rim = (a, r, v) => at([x + cos(a) * r, v, h + sin(a) * r]);
      for (let k = 0; k < 12; k++) { const [a, b] = [k / 6 * PI, (k + 1) / 6 * PI]; face([rim(a, WHEEL, -.4), rim(b, WHEEL, -.4), rim(b, WHEEL, .4), rim(a, WHEEL, .4)], BRONZE, at([x, 0, h])); both(s => face([rim(a, WHEEL, s * .4), rim(b, WHEEL, s * .4), rim(b, WHEEL * .74, s * .4), rim(a, WHEEL * .74, s * .4)], GOLD, at([x, 0, h]))); }
      for (let k = 0; k < SPOKES; k++) { const a = -(k + step / STEPS) / SPOKES * 2 * PI; bar(at, [x, 0, h], [x + cos(a) * WHEEL * .8, 0, h + sin(a) * WHEEL * .8], .2, BRASS); }
    }
  }

  // Each end: the door to the next car, or the front with its lamp, or the balcony at the back.
  for (const e of [-1, 1]) {
    const out = (a, b) => span(e, L + a, L + b), wall = (v, V, h, H, ink, a = -.4, b = .1) => box(at, out(a, b), [v, V], [h, H], ink, ink, true);
    for (const s of [-1, 1]) {
      wall(...span(s, 1.5, W), 1.5, EAVE, board), wall(...span(s, 1.3, 1.7), 1.5, EAVE, BRASS, -.4, .4), wall(...span(s, 2.3, 3.8), 5, 8.2, GOLD, 0, .18), wall(...span(s, 2.55, 3.55), 5.25, 7.95, LIT, 0, .24), wall(...span(s, 3, 3.12), 5.25, 7.95, BRONZE, 0, .3);
      const lamp = ([a, b, c]) => at([e * (L + .9) + a, s * 4.9 + b, c]);  // a lantern at every corner
      lathe(lamp, [[.2, 7], [.75, 7.3], [.75, 9], [1, 9.1], [0, 10]], 6, k => k === 1 ? PALE : BRASS);
    }
    wall(-1.5, 1.5, 8.8, EAVE, board), wall(-W, W, EAVE - .4, EAVE + .3, GOLD, -.4, .45), wall(-W - .1, W + .1, 1.2, 1.9, BRASS, -.4, .4);
    if (e !== end) { if (!end || e === -end) wall(-1.5, 1.5, 1.5, 8.8, DARK, -.3, 1.15), [2.6, 4.6, 6.6].forEach(h => wall(-1.6, 1.6, h, h + .35, BRONZE, .2, 1.15)); continue; }
    wall(-1.5, 1.5, 1.5, 4.6, board, -.4, .2), wall(-1.3, 1.3, 4.6, 8.8, LIT, -.3, 0), wall(-.1, .1, 4.6, 8.8, BRONZE, -.2, .15);
    // A step all round it with a rail.
    wall(-3.6, 3.6, .6, 1.4, BRONZE, 0, 3.2), wall(-3.7, 3.7, 1.2, 1.5, GOLD, 3, 3.4);
    for (const v of [-3.3, -1.1, 1.1, 3.3]) bar(at, [e * (L + 3), v, 1.4], [e * (L + 3), v, 4.6], .2, BRASS);
    for (const h of [3, 4.6]) bar(at, [e * (L + 3), -3.4, h], [e * (L + 3), 3.4, h], .22, GOLD), both(s => bar(at, [e * L, s * 3.3, h], [e * (L + 3), s * 3.3, h], .22, GOLD));
    const big = ahead(e * (L + 3.1), 0, 3, e);
    lathe(big, [[0, -.6], [1.1, 0], [1.5, .9], [1.2, .95]], 10, BRASS), lathe(big, [[1.25, .8], [0, .85]], 10, end > 0 ? HEAD : TAIL);
    lathe(ahead(e * (L + .2), 0, 11.1, e), [[1.15, 0], [1.15, .5], [.8, .6], [0, .6]], 12, (ring, k) => ring < 2 ? k % 2 ? GOLD : BRASS : end > 0 ? GEM : TAIL);  // and a round light under the roof
  }
};
export const solid = (end, inks) => ({many: STEPS, long: 2 * PI * WHEEL / SPOKES / STEPS / 16, build: built(end, inks)});

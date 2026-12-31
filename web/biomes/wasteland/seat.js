// The seat you ride on: the front half of a wreck, with a pole lashed to its bonnet and an ox before that. What was the windscreen is a bare frame, scrap and old doors stand along the sides, and a torn cloth
// hangs over bent pipes. See cabin.js, which hands over what it's built with. Everything is in metres or so from where your head is: x to the front, y to the right and z up.
const {PI, cos, sin, floor, hypot, abs, min, max} = Math;
// The paint that's left, its two tones, on the wreck itself. What's rusty, wooden or alive looks alike on both.
const RED = {paint: '#8e8672', faded: '#a59c84', door: '#6e3a2c', stripe: '#7d7763'}, GREEN = {paint: '#5f756b', faded: '#7d8f80', door: '#4c6058', stripe: '#8b7a4c'};
const RUST = ['#4a2c20', '#5e3524', '#74412a', '#8a4e2e'], DARK = '#231c1a', IRON = '#55504a', BRIGHT = '#8d8779', WOOD = ['#5b4a37', '#6a563f', '#4b3c2e'], ROPE = '#8c7650', STRAP = '#3a2820';
const CLOTH = ['#6e6147', '#7c6d4f', '#63573f', '#6b3b2c', '#8a7a58', '#585040'], HIDE = ['#4c3a2b', '#5a4532', '#68503a', '#3f3025'], BALD = ['#94665a', '#a3766a'], HORN = ['#8d8163', '#a59a7a', '#c2b792'];
// Always the same number between 0 and 1 for the same two.
const luck = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); }, one = (all, a, b) => all[floor(luck(a, b) * all.length)];

// A bar from point to point, `r` thick at each, with each piece in the next of `inks`.
function rod(s, points, r, inks) {
  const ring = k => {
    const [a, b] = [points[max(0, k - 1)], points[min(points.length - 1, k + 1)]], d = b.map((v, n) => v - a[n]), l = hypot(...d), [x, y, z] = d.map(v => v / l), flat = hypot(x, y);
    const u = flat > .05 ? [-y / flat, x / flat, 0] : [0, 1, 0], w = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]], t = [].concat(r)[k] ?? [].concat(r).at(-1);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => points[k].map((v, n) => v + (u[n] * p + w[n] * q) * t));
  };
  for (let k = 0; k + 1 < points.length; k++) s.block(ring(k), ring(k + 1), [].concat(inks)[k % [].concat(inks).length]);
}
// Skin round a row of rings, each `[x, y, z, wide, high]` with its middle there, of `n` flat faces that `ink(ring, face)` colours.
function skin(s, rings, n, ink) {
  const at = ([x, y, z, wide, high], k) => { const a = (k + .5) / n * 2 * PI; return [x, y + cos(a) * wide, z + sin(a) * high]; };
  for (let k = 0; k + 1 < rings.length; k++) for (let f = 0; f < n; f++) {
    const [a, b] = [rings[k], rings[k + 1]], from = [0, 1, 2].map(c => (a[c] + b[c]) / 2);
    s.side([at(a, f), at(a, f + 1), at(b, f + 1), at(b, f)], ink(k, f), {from});
  }
  const last = rings.at(-1);
  for (const [r, step] of [[rings[0], 1], [last, -1]]) for (let f = 1; f + 1 < n; f += 2) s.side([at(r, 0), at(r, f), at(r, f + 1), at(r, min(f + 2, n - 1))], ink(0, f), {from: [r[0] + step, r[1], r[2]]});
}

// The ox, from its harness on: hip bones, a sagging back with matted hair and bald spots, and two necks with a head each, horns out and up.
// It's drawn large and then made small enough that you see the way ahead over it and past it.
const FAR = ([x, y, z]) => [2.35 + (x - 2.42) * .66, y * .56, -.47 + (z + .5) * .56];
const small = s => ({side: (four, ink, more) => s.side(four.map(FAR), ink, more?.from ? {...more, from: FAR(more.from)} : more), block: (low, high, ...more) => s.block(low.map(FAR), high.map(FAR), ...more)});
function ox(all) {
  const s = small(all);
  const hair = (k, f) => f > 5 || f < 1 || f === 5 ? HIDE[3] : f === 1 || f === 4 ? HIDE[k % 2] : HIDE[1 + k % 2], body = (k, f) => k === 2 && f === 3 || k === 3 && f === 3 || k === 1 && f === 1 ? BALD[k % 2] : f > 5 ? HIDE[3] : f === 0 || f === 5 ? HIDE[0] : HIDE[1 + (k + f) % 2], tuft = (x, y, z, long, way, k) => { const w = .035 + luck(k, 5) * .03; s.side([[x, y - w, z], [x, y + w, z], [x - long, y + w * .3 + way, z + long * .5], [x - long, y - w * .3 + way, z + long * .5]], one(HIDE, k, 9)); };
  skin(s, [[2.42, 0, -1.2, .3, .34], [2.55, 0, -1.12, .56, .52], [2.8, 0, -1.08, .7, .6], [3.15, 0, -1.12, .72, .55], [3.5, 0, -1.1, .74, .58], [3.85, 0, -1.02, .7, .64], [4.2, 0, -.98, .5, .5]], 12, body);
  for (let k = 0; k < 9; k++) s.block([[2.6 + k * .16, -.03, -.62], [2.6 + k * .16, .03, -.62], [2.68 + k * .16, .03, -.62], [2.68 + k * .16, -.03, -.62]], [[2.62 + k * .16, -.012, -.5], [2.62 + k * .16, .012, -.5], [2.66 + k * .16, .012, -.5], [2.66 + k * .16, -.012, -.5]], HIDE[k % 2 * 3]);  // its spine
  for (let k = 0; k < 34; k++) { const x = 2.7 + luck(k, 1) * 1.3, y = (luck(k, 2) - .5) * 1.1; tuft(x, y, -1.08 + .58 * Math.sqrt(max(0, 1 - (y / .74) ** 2)) - .01, .09 + luck(k, 3) * .07, (luck(k, 4) - .5) * .08, k); }
  rod(s, [[2.44, .02, -.72], [2.32, .05, -.9], [2.3, .02, -1.2]], [.035, .028, .05], [HIDE[0], HIDE[3]]);
  for (const k of [-1, 1]) {
    const many = k > 0 ? 0 : 20;
    skin(s, [[3.8, k * .28, -.86, .32, .36], [4.15, k * .5, -.62, .25, .3], [4.5, k * .66, -.34, .2, .25], [4.72, k * .74, -.16, .17, .2]], 8, hair);
    skin(s, [[4.62, k * .74, -.06, .17, .15], [4.75, k * .76, .0, .25, .2], [5.1, k * .8, -.08, .2, .19], [5.45, k * .84, -.24, .13, .13]], 8, (a, f) => a === 1 && f === 2 && k > 0 ? BALD[0] : hair(a, f));
    for (let n = 0; n < 9; n++) tuft(4.0 + n * .09, k * (.42 + n * .038) + (luck(n, 8) - .5) * .14, -.42 + n * .06, .13, (luck(n, 6) - .5) * .1, n + many + 50);
    // The two in the middle are short, so they don't cross.
    for (const e of [-1, 1]) {
      const out = e === k, y = k * .76 + e * .2, far = out ? 1.15 : .5, up = luck(k + 3, e + 3) * .06;
      rod(s, [[4.72, y, .0], [4.7, y + e * .2 * far, .03], [4.62, y + e * .42 * far, .1 + up], [4.58, y + e * .54 * far, .24 + up], [4.62, y + e * .56 * far, .4 * (out ? 1 : .8) + up]], [.055, .05, .038, .024, .008], [HORN[0], HORN[1], HORN[1], HORN[2]]);
      s.block([[4.66, y, -.13], [4.66, y + e * .02, -.05], [4.7, y + e * .02, -.05], [4.7, y, -.13]], [[4.62, y + e * .17, -.2], [4.62, y + e * .19, -.14], [4.65, y + e * .19, -.14], [4.65, y + e * .17, -.2]], HIDE[3]);
    }
    skin(s, [[4.1, k * .46, -.66, .3, .36], [4.2, k * .53, -.58, .29, .35]], 8, () => STRAP);  // its collar
    rod(all, [[1.02, k * .16, -.275], [1.9, k * .15, -.4], [2.6, k * .15, -.45], FAR([4.5, k * .66, -.1])], .008, STRAP);  // the reins
    rod(s, [[2.12, k * .72, -.62], [2.9, k * .84, -.86], [4.2, k * .72, -.72]], .035, WOOD);  // the shafts at its sides
  }
}

// What the wreck is of: rust that shows through paint, `at(u, v)` of a flat piece being where that is on it, a little out of it.
function flakes(s, at, many, inks, seed, size = .1) {
  for (let n = 0; n < many; n++) {
    const u = luck(n, seed) * .92, v = luck(n, seed + 1) * .9, w = size * (.4 + luck(n, seed + 2)), h = size * (.3 + luck(n, seed + 3) * .8), j = k => (luck(n, seed + 4 + k) - .5) * size * .5;
    const p = (a, b) => at(min(1, max(0, a)), min(1, max(0, b)));
    s.side([p(u, v + j(0)), p(u + w, v + j(1)), p(u + w + j(2), v + h), p(u + j(3), v + h + j(4))], one(inks, n, seed + 9));
  }
}
function bonnet(s, {paint, faded}) {
  // From the windscreen on, highest along its middle, and bent down at the sides.
  const at = (x, y) => { const t = (x - 1.3) / .82, w = 1 - t * .22; return [x, y * w, -.36 - t * .09 - .1 * abs(y) ** 2.2 - .02 * t * t]; }, X = [1.3, 1.72, 2.12], Y = [-.98, -.72, -.36, 0, .36, .72, .98];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) s.side([at(X[i], Y[j]), at(X[i], Y[j + 1]), at(X[i + 1], Y[j + 1]), at(X[i + 1], Y[j])], [paint, RUST[2], faded, paint, RUST[3], paint][(j + i * 4) % 6], {to: [1.5, 0, 3]});
  flakes(s, (u, v) => { const [x, y, z] = at(1.32 + v * .78, -.95 + u * 1.9); return [x, y, z + .006]; }, 46, [...RUST, RUST[1], faded, paint], 21, .13);
  rod(s, [at(1.3, 0), at(1.72, 0), at(2.12, 0)].map(([x, y, z]) => [x, y, z + .012]), .012, [BRIGHT, IRON]);
  for (let j = 0; j < 6; j++) { const [a, b] = [at(2.12, Y[j]), at(2.12, Y[j + 1])]; s.side([a, b, [b[0] + .03, b[1], b[2] - .3], [a[0] + .03, a[1], a[2] - .3]], RUST[j % 3]); }
  // The pole across it, not quite straight, and the rope and chain that hold it.
  for (let k = 0; k < 3; k++) { const [y, Y] = [-.8 + k * .53, -.27 + k * .53], [z, Z] = [k, k + 1].map(n => -.485 + luck(n, 30) * .02); s.block([[2.04, y, z - .05], [2.04, Y, Z - .05], [2.15, Y, Z - .05], [2.15, y, z - .05]], [[2.06, y, z + .04], [2.06, Y, Z + .04], [2.13, Y, Z + .04], [2.13, y, z + .04]], WOOD[k]); }
  for (const y of [-.44, -.4, -.36, .3, .345]) s.box([2.02, y, -.52], [2.16, y + .028, -.425], y > 0 ? IRON : ROPE);
}
export const panes = () => [];
const room = ink => (s, {BACK}) => {
  const both = f => { f(1), f(-1); }, {paint, faded, door, stripe} = ink;
  ox(s), bonnet(s, ink);
  s.box([1.28, -.98, -.42], [1.36, .98, -.352], RUST[1]), flakes(s, (u, v) => [1.275, -.96 + u * 1.92, -.41 + v * .06], 16, [paint, faded, RUST[3]], 60, .06);
  // The bare frame of the windscreen, bent in at the top, with what's left of the glass in two corners.
  const bow = [[1.33, -.93, -.36], [1.24, -.9, -.12], [1.13, -.84, .14], [1.07, -.72, .27], [1.04, -.4, .325], [1.03, .02, .335], [1.05, .42, .305], [1.09, .73, .235], [1.16, .85, .1], [1.25, .9, -.14], [1.33, .93, -.36]];
  rod(s, bow, .02, [BRIGHT, RUST[2], BRIGHT, RUST[1], RUST[3], BRIGHT, RUST[2], BRIGHT, RUST[1], BRIGHT]);
  both(k => {
    const glass = [[1.32, .9, -.345], [1.32, .66, -.345], [1.29, .78, -.27], [1.24, .885, -.12]];
    s.side(glass.map(([x, y, z]) => [x, k * y, z * (k > 0 ? 1 : .96)]), '#93a199', {glow: .12});
    for (const [y, z, Y, Z] of [[.9, -.34, .76, -.28], [.88, -.3, .8, -.33], [.89, -.24, .82, -.27]]) rod(s, [[1.3, k * y, z], [1.29, k * Y, Z]], .003, '#d3dad0');
  });
  // Pipes that carry the cloth, tied to each other with rope.
  both(k => {
    rod(s, [[.84, k * .97, -.42], [.96, k * .96, .1], [1.08, k * .93, .53]], .024, [RUST[1], RUST[2]]), rod(s, [[-.12, k * 1.0, -.5], [-.13, k * .99, .1], [-.1, k * .95, .58]], .022, [RUST[2], IRON]), rod(s, [[-1.3, k * 1.0, -.5], [-1.3, k * .95, .56]], .022, RUST[1]);
    rod(s, [[1.1, k * .95, .53], [.1, k * .96, .585], [-.6, k * .95, .56], [-1.5, k * .95, .56]], .022, [RUST[2], RUST[1], IRON]);
    for (const [x, z] of [[1.07, .47], [1.075, .495], [1.08, .52], [-.1, .53], [-.1, .555]]) s.box([x - .032, min(k * .9, k * .985), z], [x + .032, max(k * .9, k * .985), z + .016], z > .55 ? ROPE : '#75613f');
    rod(s, [[1.07, k * .9, .49], [1.06, k * .885, .38], [1.07, k * .9, .29]], .007, ROPE);
  });
  rod(s, [[1.08, -.99, .53], [1.09, -.3, .515], [1.09, .35, .522], [1.08, .99, .535]], .023, [RUST[1], RUST[2], IRON]), rod(s, [[-.1, -.97, .59], [-.1, 0, .575], [-.1, .97, .59]], .02, RUST[1]);
  // The cloth: patch by patch, sagging between the pipes, two gone altogether, and torn along the front.
  const NX = 6, NY = 8, cloth = (i, j) => { const y = (j / NY * 2 - 1) * 1.04 + (j % NY ? (luck(i, j) - .5) * .12 : 0), x = 1.13 - i / NX * 2.7 + (i % NX ? (luck(i, j + 20) - .5) * .2 : 0); return [x, y, .605 - .06 * max(0, x) - .05 * sin(i * 1.6) ** 2 - .035 * sin(j * 1.3) ** 2]; };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const four = [cloth(i, j), cloth(i, j + 1), cloth(i + 1, j + 1), cloth(i + 1, j)], c = one(CLOTH, i * 5 + 2, j);
    if (i === 0 && j === 5 || i === 1 && j === 2) {  // a hole, with rags round it
      const m = [0, 1, 2].map(n => four.reduce((v, p) => v + p[n], 0) / 4);
      four.forEach((p, n) => { const q = four[(n + 1) % 4], in_ = (a, t) => a.map((v, k) => v + (m[k] - v) * t); s.side([p, q, in_(q, .3 + luck(n, j) * .3), in_(p, .25 + luck(n, i + 4) * .4)], c); });
      continue;
    }
    s.side(four, c);
    if (luck(i, j + 40) < .4) { const p = (u, v) => [0, 1, 2].map(n => (four[0][n] * (1 - u) + four[1][n] * u) * (1 - v) + (four[3][n] * (1 - u) + four[2][n] * u) * v - (n === 2 ? .004 : 0)), u = .1 + luck(i, j + 50) * .3, v = .1 + luck(i, j + 60) * .3; s.side([p(u, v), p(u + .5, v + .06), p(u + .46, v + .55), p(u - .04, v + .48)], one(CLOTH, i + 9, j + 3)); }
  }
  for (let j = 0; j < 23; j++) { const y = -1.02 + j * .09, l = .02 + luck(j, 70) ** 2 * .13, w = .045 + luck(j, 71) * .03; s.side([[1.12, y, .545], [1.12, y + w * 1.6, .545], [1.115, y + w * (.8 + luck(j, 72)), .52 - l], [1.115, y + w * .4, .525 - l * .8]], one(CLOTH, j, 73)); }
  // Behind you: planks up to the cloth, and what's been picked up on the way.
  for (let n = 0; n < 9; n++) s.box([-1.58, -1.02 + n * .227, -1.45], [-1.54, -.81 + n * .227, .4 + luck(n, 80) * .2], WOOD[n % 3]);
  s.box([-1.5, -.85, -1.45], [-1.05, -.15, -.8], WOOD[1]), s.box([-1.04, -.8, -1.1], [-1.03, -.2, -1.04], WOOD[2]), s.box([-1.46, .1, -1.45], [-1.1, .5, -.75], '#4d5238'), s.box([-1.32, .2, -.75], [-1.24, .4, -.7], IRON);
  s.side([[-1.55, -1, -1.45], [.95, -1, -1.45], [.95, 1, -1.45], [-1.55, 1, -1.45]], DARK);
  for (let n = 0; n < 8; n++) s.box([-1.5, -.98 + n * .245, -1.45], [.9, -.755 + n * .245, -1.44 + luck(n, 81) * .01], WOOD[n * 2 % 3]);
  // The sides: a door, bent sheet, boards and an old road sign with nothing left on it, none as high as the next.
  both(k => {
    const box = (x, y, z, X, Y, Z, c) => s.box([x, min(k * y, k * Y), z], [X, max(k * y, k * Y), Z], c), sheet = (x, X, top, inks, seed) => {
      const n = Math.round((X - x) / .05), at = q => [x + (X - x) * q / n, k * (q % 2 ? .955 : .985)];
      for (let q = 0; q < n; q++) { const [a, b] = [at(q), at(q + 1)]; s.side([[a[0], a[1], -1.45], [b[0], b[1], -1.45], [b[0], b[1], top + (luck(q + 1, seed) - .5) * .02], [a[0], a[1], top + (luck(q, seed) - .5) * .02]], inks[floor(luck(floor(q / 3), seed + 1) * inks.length)]); }
    };
    if (k > 0) {
      sheet(.38, 1.24, -.2, [RUST[2], RUST[3], '#7b6a5a', RUST[1]], 90);
      box(-.52, .93, -1.45, .4, 1.0, -.33, door), box(-.46, .92, -.75, .34, .935, -.4, paint), flakes(s, (u, v) => [-.5 + u * .88, .915, -1.2 + v * .86], 26, [...RUST, door, faded], 92, .14), box(.18, .885, -.52, .32, .92, -.49, BRIGHT);
      sheet(-1.55, -.5, -.24, [RUST[1], '#5e6a66', RUST[2]], 94);
    } else {
      for (let n = 0; n < 5; n++) box(.22 + n * .2, .94, -1.45, .41 + n * .2, .975, -.27 + luck(n, 95) * .12, WOOD[n % 3]);
      box(.2, .92, -.52, 1.2, .945, -.46, WOOD[2]), sheet(-.62, .24, -.18, [RUST[3], RUST[2], '#7d7360'], 96);
      box(-.4, .91, -.62, .06, .93, -.32, stripe), flakes(s, (u, v) => [-.39 + u * .44, -.905, -.61 + v * .28], 9, RUST, 98, .1);
      box(-1.55, .94, -1.45, -.6, .99, -.3, door), flakes(s, (u, v) => [-1.5 + u * .86, -.935, -1.2 + v * .88], 24, [...RUST, faded], 99, .14);
    }
    rod(s, [[1.24, k * .97, -.33], [.4, k * .93, -.36], [-.5, k * .92, -.37], [-1.5, k * .94, -.36]], .009, ROPE);
  });
  // A lantern and a water bottle hang at the left, tin lids and tags on a cord at the right.
  const L = [.86, -.56], B = [.84, -.71];
  rod(s, [[.79, L[1], .55], [L[0], L[1], .4]], .005, IRON), s.tube([...L, .16], .05, .035, RUST[2], {sides: 8}), s.tube([...L, .195], .034, .1, '#d8b56a', {sides: 8}), s.tube([...L, .295], .048, .03, RUST[1], {sides: 8, end: .03}), s.tube([...L, .325], .022, .05, RUST[2], {sides: 6, end: .016});
  both(k => rod(s, [[L[0], L[1] + k * .052, .18], [L[0], L[1] + k * .066, .25], [L[0], L[1] + k * .05, .32], [L[0], L[1], .4]], .005, IRON));
  s.tube([...B, .06], .06, .15, '#59665f', {sides: 8}), s.tube([...B, .21], .06, .035, '#59665f', {sides: 8, end: .026}), s.tube([...B, .245], .024, .03, RUST[1], {sides: 6}), s.box([B[0] - .066, B[1] - .062, .11], [B[0] - .058, B[1] + .062, .135], STRAP), rod(s, [[B[0], B[1], .27], [.8, B[1] - .02, .55]], .006, ROPE);
  rod(s, [[.79, .42, .55], [.84, .5, .37], [.83, .6, .33], [.8, .74, .4], [.78, .84, .55]], .005, ROPE);
  for (const [y, z, r, c] of [[.47, .4, .03, '#7a4a35'], [.55, .31, .034, BRIGHT], [.64, .3, .028, '#8a5a3a'], [.74, .36, .032, '#6d675c']]) { const n = 8, p = (a, q = r) => [.815, y + cos(a / n * 2 * PI) * q, z + sin(a / n * 2 * PI) * q]; for (let f = 1; f + 1 < n; f += 2) s.side([p(0), p(f), p(f + 1), p(f + 2)], c); s.box([.81, y - .006, z + r - .004], [.82, y + .006, z + r + .03], ROPE); }
  for (const [y, z] of [[.59, .2], [.68, .17]]) s.box([.812, y - .016, z], [.818, y + .016, z + .062], BRIGHT), rod(s, [[.815, y, z + .062], [.82, y - .01, .32]], .003, IRON);
  // On the dashboard: a counter for what crackles in the ground, a tin, tape, and wires that come out where something was once built in.
  s.up = .03;
  s.block([[1.0, -.72, -.36], [1.0, -.46, -.35], [1.13, -.44, -.36], [1.13, -.7, -.37]], [[1.0, -.72, -.24], [1.0, -.46, -.23], [1.13, -.44, -.24], [1.13, -.7, -.25]], '#8c7430'), s.box([.99, -.69, -.335], [1.0, -.585, -.26], DARK), s.box([.985, -.68, -.325], [.992, -.595, -.27], '#c8bd8a', {glow: .55}), rod(s, [[.983, -.64, -.32], [.983, -.612, -.28]], .002, '#8a2c1e');
  flakes(s, (u, v) => [.997, -.71 + u * .24, -.345 + v * .1], 7, [RUST[2], RUST[3], '#6e5a26'], 110, .035), rod(s, [[1.06, -.66, -.24], [1.06, -.64, -.2], [1.06, -.52, -.195], [1.06, -.5, -.235]], .007, IRON), s.tube([1.05, .62, -.36], .036, .085, RUST[3], {sides: 8, top: DARK}), s.tube([1.05, .62, -.31], .0365, .02, BRIGHT, {sides: 8});
  s.up = 0;
  for (const [y, Y, x, c] of [[.3, .37, .1, '#7a2f24'], [.33, .28, .13, '#3d5666'], [.36, .44, .08, '#8c7430'], [.4, .33, .15, '#2b2624']]) rod(s, [[.93, y, -.275], [.91 - x * .2, (y + Y) / 2 + .02, -.23], [.9 - x * .3, Y, -.27], [.9, Y + .01, -.3]], .0045, c);
  s.block([[.9, .1, -.275], [.9, .19, -.28], [1.02, .2, -.29], [1.02, .1, -.29]], [[.9, .1, -.268], [.9, .19, -.27], [1.02, .2, -.284], [1.02, .1, -.284]], '#87837a');
};
// Where the sun gets at it: everywhere but under the cloth, and there by its holes.
const play = `vec3 play(vec3 p, vec3 n) {
  float up = dot(n, u_sun), t = (.58 - p.z) / max(.05, u_sun.z);
  if (up <= .05) return vec3(0);
  vec2 q = p.xy + u_sun.xy * t;
  bool under = p.z < .58 && q.x < 1.13 && q.x > -1.56 && abs(q.y) < 1.04, hole = length((q - vec2(.9, .39)) * vec2(1., 1.2)) < .13 || length((q - vec2(.45, -.39)) * vec2(1., 1.2)) < .13;
  return under && !hole ? vec3(0) : vec3(1., .9, .72) * min(1., up * 1.4) * .5;
}`;
// The dashboard is as worn as the rest: rust from its edges, scratches, and holes where the vents were, with wires in one and tin over the other.
const wear = ({paint, faded}) => (c, box, [W, H], slim) => {
  const spot = (n, seed, x, y, w, h) => { for (let k = 0; k < n; k++) { const l = 2 + floor(luck(k, seed) * 9); box(one([...RUST, RUST[1], faded, paint], k, seed + 1), x + luck(k, seed + 2) * (w - l), y + luck(k, seed + 3) * h, l, 1 + floor(luck(k, seed + 4) * 3)); } };
  spot(190, 200, 0, 0, W, 7), spot(150, 210, 0, H - 9, W, 8);
  for (const [k, x] of [2, 66, 174, 372, 414, 526, 590].entries()) spot(26, 220 + k * 9, x - 4, 4, 14, H - 10);
  if (slim) return;
  box(DARK, 17, 11, 50, 54), box(RUST[1], 16, 10, 52, 2), box(RUST[2], 16, 64, 52, 2);
  for (const [k, ink] of ['#7a2f24', '#3d5666', '#8c7430', '#6b6458', '#7a2f24', '#3d5666'].entries()) for (let n = 0; n < 48; n++) box(ink, 20 + k * 7 + 4 * sin(n * .13 + k * 1.7), 13 + n, 2, 1);
  for (let n = 0; n < 9; n++) box(n % 2 ? RUST[2] : RUST[3], 536 + n * 5, 11 + n % 3, 5, 55), box(RUST[1], 536 + n * 5, 11 + n % 3, 1, 55);
  spot(30, 300, 536, 14, 45, 48), box('#87837a', 528, 30, 18, 7), box('#9a958a', 528, 30, 18, 1);
};
const seat = ink => ({panes, room: room(ink), desk: [1.3, .95], edges: [RUST[0], RUST[1]], plates: [ink.stripe, ink.faded, RUST[1], RUST[2]], wear: wear(ink), wipers: false, open: true, play});
export default {...seat(RED), kinds: {futuristic: seat(GREEN)}};

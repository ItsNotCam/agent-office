// Draws the office as SVG text: rooms, cubicles, name tags and cards. No state and no events here.
// Every mascot is a picture from /img. Only walls, desks and symbols are drawn in code; decor.js has the rest.
import {esc, short} from './common.js';
import {GAP, ROOM, U, WALL, clutter, hash, iso, roomArt} from './decor.js';
export {GAP, ROOM, U, iso};

const INK = '#5c3722', CREAM = '#fffaf0', CORAL = '#d8453a';
const n = v => Math.round(v * 10) / 10;
const ln = (w = 1.1, c = INK) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, f = 'none', a = '') => `<path d="${d}" fill="${f}" ${a}/>`;
const E = (x, y, rx, ry, f, a = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${a}/>`;
const R = (x, y, w, h, r, f, a = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${f}" ${a}/>`;
const G = (c, s, t = '') => `<g${c ? ` class="${c}"` : ''}${t ? ` transform="${t}"` : ''}>${s}</g>`;
const poly = (a, f, x = '') => `<polygon points="${a.map(p => iso(...p).map(n).join()).join(' ')}" fill="${f}" ${x}/>`;
const flip = s => s + G('', s, 'scale(-1 1)');
const paw = (x, y, s, c) => E(x, y + s * .4, s, s * .8, c) + [-1, -.36, .36, 1].map(d => E(x + d * s * 1.05, y - s * (1 - .45 * Math.abs(d)), s * .36, s * .42, c)).join('');
const HEAD = '\'M PLUS Rounded 1c\',Nunito,system-ui,sans-serif', BODY = 'Nunito,system-ui,sans-serif';
const text = (x, y, size, weight, color, t, anchor = 'start', font = HEAD) =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" font-family="${font}">${esc(t)}</text>`;

// Real text widths, so labels are cut only when they have to be. Measures again once the page's fonts have loaded.
const pen = document.createElement('canvas').getContext('2d');
function wide(t, size, weight = 800, font = HEAD) {
  pen.font = `${weight} ${size}px ${font}`;
  return pen.measureText(t).width;
}
function fit(t, max, ...font) {
  if (wide(t, ...font) <= max) return t;
  const a = [...t];
  while (a.length && wide(`${a.join('').trimEnd()}...`, ...font) > max) a.pop();
  return `${a.join('').trimEnd()}...`;
}

const FABRIC = [['#c0dcd2', '#a3c8bc', '#64968a'], ['#f7e2b0', '#ecce8c', '#c39a52'], ['#e0d1e2', '#cbb8cf', '#957ba3'],
  ['#cad6e2', '#b0c1d3', '#6d86a3'], ['#d3debd', '#bccba1', '#879a6b'], ['#f6d0c5', '#ebb8aa', '#c98873']];
const fabric = hue => hue?.cloth ?? FABRIC[hue % FABRIC.length];  // a room's look, or just a number for one without

// How each state moves, whether its laptop is on, and the colour of its dots and flags.
const LOOK = {
  working: {move: 'cb-bob', on: true},
  thinking: {move: 'cb-bob', on: true},
  needs: {move: 'cb-bob', on: true},
  waiting: {move: 'cb-nod', on: true},
  idle: {move: 'cb-nod'},
  done: {move: 'cb-cheer'},
  quiet: {move: 'cb-nod'},
  failed: {move: 'cb-shake'}};
const TAG = {  // background, edge, name, step, percent
  needs: ['#c93b31', '#7d1f18', '#fff', '#fff', '#fff'],
  failed: ['#fbdcd5', '#a8433a', '#5c1d16', '#8c2a20', '#8c2a20'],
  quiet: ['#eee1d1', '#8d7767', '#5a4034', '#6f5a4b', '#6f5a4b'],
  idle: ['#e6f0dc', '#5f8055', '#33472c', '#4c6a42', '#3f6a2e'],
  done: ['#e6f0dc', '#5f8055', '#33472c', '#4c6a42', '#3f6a2e'],
  other: ['#fff8ef', '#4b362b', '#3a281f', '#6f5a4b', '#a14f18']};

function walls(f, needs) {
  const T = .12, H = 30;
  const pair = (z0, z1, a, b, x = '') => poly([[T, T, z0], [T, 3, z0], [T, 3, z1], [T, T, z1]], b, x) + poly([[T, T, z0], [3, T, z0], [3, T, z1], [T, T, z1]], a, x);
  const run = (z, w, c, x = '') => P(`M${iso(3, T, z).map(n)}L${iso(T, T, z).map(n)}L${iso(T, 3, z).map(n)}`, 'none', ln(w, c) + x);
  const stitch = ' stroke-dasharray="3 2.6"';
  return pair(0, H, f[0], f[1]) + pair(0, 3.5, f[2], f[2], 'opacity=".45"') + run(H - 7, .9, f[2], stitch) + run(6, .9, f[2], stitch)
    + pair(H - 4, H, needs ? CORAL : '#eac698', needs ? '#b93a30' : '#d9ad7c')
    + poly([[0, 3, 0], [T, 3, 0], [T, 3, H], [0, 3, H]], '#e3b987', ln()) + poly([[3, 0, 0], [3, T, 0], [3, T, H], [3, 0, H]], '#c58f5e', ln())
    + poly([[0, 0, H], [3, 0, H], [3, T, H], [T, T, H], [T, 3, H], [0, 3, H]], needs ? '#f08a7c' : '#f6dcb6', ln())
    + run(0, 1, INK) + P(`M${iso(T, T).map(n)}V${n(iso(T, T, H)[1])}`, 'none', ln(.9));
}

// Desks differ in shape, wood or paint, chair and screen, but all have the same top, front edge and height, so everyone sits alike.
const WOOD = [['#f2cb9c', '#e9b887', '#dfa671', '#c68a57', '#fbe3c2'], ['#f8e3c4', '#f3dab5', '#ecca9e', '#d6ae80', '#fff2dd'], ['#e5b387', '#d8a178', '#ca8d60', '#ad724a', '#f3cfab']];
const PAINT = [null, null, ['#d3e0c4', '#c0d1ae', '#9db389'], ['#cfdde8', '#b9ccdb', '#93aabf'], ['#fbf1df', '#f1e2c8', '#d3bd9b'], ['#f7d9d0', '#eec5ba', '#cd9d90']];  // body: light, middle, dark
const TOP = 'M-30,-5H30A14,7 0 0 1 30,9H-30A14,7 0 0 1 -30,-5Z', SQUARE = 'M-41,-5H41Q44,-5 44,-2V6Q44,9 41,9H-41Q-44,9 -44,6V-2Q-44,-5 -41,-5Z';
const BOX = 'M-44,3V31Q-44,33 -42,33H42Q44,33 44,31V3Z';
const knob = (x, y) => E(x, y, 1.5, 1.5, '#fbe3c2', ln(.8));
const SHAPES = [
  (w, [a, b, c]) => P('M-44,2V26A14,7 0 0 0 -30,33H30A14,7 0 0 0 44,26V2Z', b, ln(1.2)) + P('M-43.4,2V26A13.5,6.6 0 0 0 -30,32.4V8Z', a) + P('M43.4,2V26A13.5,6.6 0 0 1 30,32.4V8Z', c)
    + P(TOP, w[0], ln(1.2)) + P('M-31,7.4H28', 'none', ln(1.2, w[4])),
  (w, [a, b, c]) => P(BOX, b, ln(1.2)) + P('M-17,9H17V32.4H-17Z', c) + [-40, 21].map(x => R(x, 12, 19, 8.4, 1.6, a, ln(.9)) + R(x, 22, 19, 8.4, 1.6, a, ln(.9)) + knob(x + 9.5, 16.2) + knob(x + 9.5, 26.2)).join('')
    + P(SQUARE, w[0], ln(1.2)) + P('M-40,7.2H38', 'none', ln(1.2, w[4])),
  (w, [a, b, c]) => [[4.6, INK], [2.6, c]].map(([t, k]) => P('M-31,12L-37,32M-28,12L-22,32M31,12L37,32M28,12L22,32M-34.5,24H-24.5M34.5,24H24.5', 'none', ln(t, k))).join('')
    + P('M-44,3V11Q-44,13 -42,13H42Q44,13 44,11V3Z', b, ln(1.2)) + P(SQUARE, w[0], ln(1.2)) + P('M-40,7.2H38', 'none', ln(1.2, w[4])),
  (w, [a, b, c]) => P(BOX, b, ln(1.2)) + R(-41, 12, 48, 18.4, 2, a, ln(.9)) + R(11, 12, 30, 18.4, 2, c, ln(.9)) + P('M11.4,21.4H40.6', 'none', ln(1.6, w[1]))
    + [[14, 14.6, '#a9cfd0'], [17.4, 13.6, '#f3d695'], [20.8, 14.6, '#e7b5a6'], [24.2, 14, '#b9cba6'], [29, 23.4, '#cbb8cf'], [32.4, 24, '#f3d695'], [35.8, 23, '#a9cfd0']].map(([x, y, k]) => R(x, y, 3.4, (y < 20 ? 21 : 30) - y, .6, k, ln(.6))).join('')
    + P(SQUARE, w[0], ln(1.2)) + P('M-40,7.2H38', 'none', ln(1.2, w[4]))];

// Three kinds of screen, seen from behind. Lit while working, dark when idle or quiet, and crossed out when something failed.
const cross = (x, y, s) => P(`M${x - s},${y - s}l${2 * s},${2 * s}m0,${-2 * s}l${-2 * s},${2 * s}`, 'none', ln(2.2, '#f3a79d'));
const lid = (x, w, h, on, failed, s) => R(x - w / 2, -7, w, h, 3, on ? CREAM : '#6f6662', ln(1.2)) + (failed ? cross(x, h / 2 - 7.2, s) : paw(x, h / 2 - 7, s * .82, on ? '#e8a35c' : '#978d87'));
const foot = x => P(`M${x - 3},5V9H${x + 3}V5Z`, '#b9a898', ln(.9)) + E(x, 9.4, 7, 1.7, '#cbbbad', ln(.9));
const SCREENS = [
  (on, bad) => lid(0, 30, 14.4, on, bad, 3.5) + P('M-17.4,7H17.4L16.4,9.8Q0,10.8 -16.4,9.8Z', '#cbbbad', ln()),
  (on, bad) => foot(0) + lid(0, 34, 13, on, bad, 3.3),
  (on, bad) => foot(-9.2) + foot(9.2) + lid(-9.2, 17, 12, on, bad, 2.7) + lid(9.2, 17, 12, on, bad, 2.7)];

function desk(a, state) {
  const on = LOOK[state].on, h = hash(a.id), w = WOOD[(h >> 2) % 3];
  return SHAPES[h % 4](w, PAINT[(h >> 4) % 6] ?? w.slice(1)) + (on ? G('cb-glow', P('M-14,-6L-19,-14H19L14,-6Z', '#fff3bf', 'opacity=".8"')) : '')
    + G('', clutter(a), '') + SCREENS[(h >> 8) % 3](on, state === 'failed');
}

// The chair behind a mascot, in the room's cloth.
const CHAIRS = [
  f => flip(P('M4,-20L15,-31Q17.6,-32.4 18,-29L19,-14Z', f[2], ln())) + P('M-20,12V-13Q-20,-22 -11,-22H11Q20,-22 20,-13V12Z', f[2], ln(1.2)) + P('M-15,12V-11Q-15,-17 -9,-17H9Q15,-17 15,-11V12Z', f[1]) + paw(0, -10, 3.4, f[2]),
  f => P('M-27,12V-8Q-27,-26 0,-26Q27,-26 27,-8V12Z', '#d9ab78', ln(1.2)) + P('M-22,12V-7Q-22,-21 0,-21Q22,-21 22,-7V12Z', f[1], ln(.9)),
  f => P('M-24,12Q-33,8 -29,-2Q-34,-14 -22,-17Q-16,-27 0,-25Q16,-27 22,-17Q34,-14 29,-2Q33,8 24,12Z', f[1], ln(1.2))];

// The symbol beside a mascot. Each state has its own shape, so nothing depends on colour alone.
const zed = (x, y, s, c) => G(`cb-z ${c}`, [[4.4, INK], [2.2, CREAM]].map(([w, k]) => P(`M${x},${y}h${s}l${-s},${n(s * 1.1)}h${s}`, 'none', ln(w, k))).join(''));
const BADGE = {
  needs: () => G('cb-flag', P('M31,-14V-70', 'none', ln(4.6)) + P('M31,-14V-70', 'none', ln(2.4, '#eac698'))
    + P('M32,-69C41,-74 48,-64 58,-68Q65,-70 73,-68L67,-55L73,-41Q65,-43 58,-41C48,-37 41,-47 32,-42Z', CORAL, ln(1.3))
    + P('M32.6,-68.8Q36,-70.6 39,-70V-43.6Q36,-43.8 32.6,-42.8Z', '#b7342b') + R(48.6, -62, 5, 11, 2.5, '#fff') + E(51.1, -46.8, 2.8, 2.8, '#fff') + E(31, -72, 3, 3, '#f8d568', ln())),
  thinking: () => E(29, -36, 2, 1.7, CREAM, ln()) + E(33.4, -41.6, 3, 2.5, CREAM, ln())
    + P('M39,-46C31,-47 32,-57 39,-57C40,-65 52,-66 55,-60C63,-63 69,-54 63,-50C63,-44 54,-43 51,-46C48,-42 41,-42 39,-46Z', CREAM, ln(1.2))
    + [0, 1, 2].map(i => G(`cb-dot cb-d${i}`, E(41.5 + i * 7.5, -53.4, 2.6, 2.6, '#f3b95c', ln(.7)))).join(''),
  waiting: () => P('M41,-62H57V-59C57,-54 51,-53 51,-50C51,-47 57,-46 57,-41V-38H41V-41C41,-46 47,-47 47,-50C47,-53 41,-54 41,-59Z', '#e4f1f3', ln(1.2))
    + P('M43.6,-57.5H54.4C54,-54.5 50,-53.6 49,-51C48,-53.6 44,-54.5 43.6,-57.5ZM43,-39.6C43.4,-43 47,-43.4 49,-45.4C51,-43.4 54.6,-43 55,-39.6Z', '#f3c65c')
    + R(38.5, -65.5, 21, 4.4, 2, '#dba873', ln()) + R(38.5, -38.6, 21, 4.4, 2, '#dba873', ln()),
  idle: () => P('M40,-66H60Q66,-66 66,-60V-50Q66,-44 60,-44H45L36,-36L38,-45.4Q34,-47 34,-51V-60Q34,-66 40,-66Z', CREAM, ln(1.3)) + P('M43.5,-55l4.6,4.6l8.6,-9.4', 'none', ln(3, '#5f9a52')),
  quiet: () => zed(32, -42, 6, 'cb-d0') + zed(42, -54, 8, 'cb-d1') + zed(55, -68, 10.5, 'cb-d2'),
  failed: () => G('cb-rain', [[40, -41], [49, -38], [58, -41]].map(([x, y]) => P(`M${x},${y}q-3.4,5 0,6q3.4,-1 0,-6Z`, '#a9d8ee', ln(.9))).join(''))
    + P('M39,-45C30,-45 31,-56 39,-56C40,-65 53,-67 57,-59C66,-61 70,-46 60,-45Z', '#b9aaa8', ln(1.2)) + P('M52,-55l-6,7h5l-3,7l9,-9h-5l3,-5Z', '#f8d568', ln())};

// The light patch of floor under a desk. It's drawn before the decor, so it never covers any.
export const mat = poly([[0, 0], [3, 0], [3, 3], [0, 3]], '#fbf3e4');

// One mascot at its desk. `open` leaves out the cubicle walls.
// The lead of a chat wears this over whatever hat it already has. Rooms on the floor leave it off: nearly everyone there is a lead.
const crown = G('', P('M-11,0L-13,-11L-6,-5.5L0,-14L6,-5.5L13,-11L11,0Z', '#f6c445', ln(1.5)) + P('M-9.5,-2.6H9.5', 'none', ln(1.1, '#c98a1c'))
  + E(-13, -11.5, 1.9, 1.9, '#fff3c4', ln(1)) + E(0, -14.5, 2.1, 2.1, CORAL, ln(1)) + E(13, -11.5, 1.9, 1.9, '#fff3c4', ln(1)), 'translate(0 -69)');

export function cubicle(a, art, hue, open) {
  const state = LOOK[a.state] ? a.state : 'working', f = fabric(hue), needs = state === 'needs', badge = BADGE[state]?.() ?? '';
  const chair = CHAIRS[(hash(a.id) >> 11) % 3](f);
  const mascot = G(`${LOOK[state].move} cb-me`, `<image href="${art}" ${a.poses ? 'x="-46" y="-67" width="92" height="78" preserveAspectRatio="xMidYMax"' : 'x="-37" y="-63" width="74" height="74"'} data-hue="${Number(a.hue) || 0}"/>${a.lead && !open ? crown : ''}`);
  return (open ? '' : poly([[0, 0], [3, 0], [3, 3], [0, 3]], 'transparent') + walls(f, needs))  // the clear patch keeps the mat clickable
   
    + G('', chair + G('', needs ? badge : '') + mascot + desk(a, state) + G('', needs ? '' : badge), 'translate(0 9)');
}

// The upright tag in front of a desk: name, percent, and what it's on. `most` is the width it may take.
// `slim` is one line, for packed rooms, where the name matters more than the percent.
export function tag(a, q, step, most, slim) {
  const needs = a.state === 'needs', [bg, edge, ink, soft, go] = TAG[a.state] ?? TAG.other, max = most - 16;
  let num = q == null ? '' : `${q}%`, nw = num ? wide(num, 11.5) + 10 : 0;
  if (slim && wide(short(a), 11.5) + nw > max) num = '', nw = 0;
  const nm = fit(short(a), max - nw, 11.5), sp = slim ? '' : fit(step, max, 11, 700, BODY);
  const w = Math.max(wide(nm, 11.5) + nw, wide(sp, 11, 700, BODY)) + 16, h = slim ? 16 : 26;
  return (needs ? G('cb-ring', R(-w / 2, 30, w, h, 8, 'none', ln(3, CORAL))) : '') + R(-w / 2, 30, w, h, 8, bg, ln(needs ? 1.8 : 1.3, edge))
    + (num ? text(-w / 2 + 7, 41.5, 11.5, 800, ink, nm) + text(w / 2 - 7, 41.5, 11.5, 800, go, num, 'end') : text(0, 41.5, 11.5, 800, ink, nm, 'middle'))
    + (slim ? '' : text(0, 52.4, 11, 700, soft, sp, 'middle', BODY))
    + (a.temp ? R(-w / 2 - 3, 18.5, 32, 12, 4, bg, ln(1.1, edge)) + text(-w / 2 + 13, 27.8, 9, 800, ink, 'TEMP', 'middle') : '')
    + (a.lead ? R(w / 2 - 29, 18.5, 32, 12, 4, '#f6c445', ln(1.1, '#7a4a12')) + text(w / 2 - 13, 27.8, 9, 800, '#4a2c08', 'LEAD', 'middle') : '');
}

// The large card on a room: chat name, a plain line, and progress. `slim` keeps the name plus whichever matters more.
// Long names widen it, up to `most`.
export function card(title, say, q, mood, slim, most) {
  const [bg, edge, ink, soft, track, fill] = {
    needs: ['#c93b31', '#7d1f18', '#fff', '#fff', '#8f2620', '#fff'],
    failed: ['#fff1ec', '#a8433a', '#3a1410', '#a02c21', '#f3cdc5', '#b9554a']}[mood] ?? ['#fffaf2', '#4b362b', '#2b1c14', '#5a4538', '#eedbc3', '#e58a4e'];
  const words = !slim || mood || q == null, meter = q != null && !(slim && words);
  const size = !slim && wide(title, 20) <= most - 28 ? 20 : 18, w = Math.max(slim ? 204 : 236, Math.min(most, wide(title, size) + 28));
  const h = slim ? (words ? 56 : 46) : meter ? 74 : 58, y = slim ? 31 : 56;
  return R(-w / 2, 0, w, h, 14, bg, ln(2.2, edge)) + text(0, slim ? 23 : 25, size, 800, ink, fit(title, w - 28, size), 'middle')
    + (words ? text(0, slim ? 43 : 46, 16, 800, soft, fit(say, w - 28, 16), 'middle') : '')
    + (meter ? R(-w / 2 + 14, y, w - 28, 8, 4, track) + (q ? R(-w / 2 + 14, y, Math.max(8, (w - 28) * q / 100), 8, 4, fill) : '') : '');
}

const square = (L, fill, x) => poly([[0, 0], [L, 0], [L, L], [0, L]], fill, x);
const slab = L => poly([[0, L, 0], [L, L, 0], [L, L, -9], [0, L, -9]], '#d9ad7c', ln(1.3)) + poly([[L, 0, 0], [L, L, 0], [L, L, -9], [L, 0, -9]], '#c08a5a', ln(1.3));
const rail = L => poly([[0, L, 0], [L, L, 0], [L, L, 7], [0, L, 7]], '#eac698', ln(1.1)) + poly([[L, 0, 0], [L, L, 0], [L, L, 7], [L, 0, 7]], '#d9ad7c', ln(1.1));

function shell(L, H, hue, floor, windows) {
  const f = fabric(hue), panel = hue?.cloth ? Math.min(50, H * .42) : H * .42;
  const pair = (a, b, y, z, c, d, x = '') => poly([[a, 0, y], [b, 0, y], [b, 0, z], [a, 0, z]], c, x) + poly([[0, a, y], [0, b, y], [0, b, z], [0, a, z]], d, x);
  let s = square(L, floor, ln(1.3) + ' class="fl"') + pair(0, L, 0, H, hue?.right ?? '#fff6e8', hue?.left ?? '#f6e6cf', ln(1.3)) + pair(0, L, 0, panel, f[0], f[1]) + pair(0, L, H - 5, H, '#eac698', '#d9ad7c', ln(.8));
  for (let u = 1.6; windows && u < L - 3; u += 5) s += pair(u, u + 2.6, H * .52, H * .86, '#d9ebee', '#c8dfe4', ln(2.6, '#c98f58'));
  return s;
}
// Floorboards, and a skirting and rail around the panelling.
function trimmed(L, look) {
  const [r, l, deep] = look.cloth, run = (z, w, c) => P(`M${iso(L, 0, z).map(n)}L${iso(0, 0, z).map(n)}L${iso(0, L, z).map(n)}`, 'none', ln(w, c));
  let d = '';  // carpet tiles
  for (let i = 0; i < L; i++) for (let j = i % 2; j < L; j += 2) d += `M${iso(i, j).map(n)}L${iso(Math.min(L, i + 1), j).map(n)}L${iso(Math.min(L, i + 1), Math.min(L, j + 1)).map(n)}L${iso(i, Math.min(L, j + 1)).map(n)}Z`;
  return P(d, '#4d5560', 'opacity=".055"') + run(4, 5, deep) + run(50, 3.6, INK) + run(50, 2.2, '#f0d2a6');
}

// The time clock in a room's front corner.
export const timeClock = L => G('', P('M-3,0V-30H3V0Z', '#c68a57', ln(1.2)) + R(-15, -62, 30, 35, 5, '#eac698', ln(1.3)) + E(0, -48, 9.5, 9.5, CREAM, ln(1.2)) + P('M0,-54V-48L4,-45.5', 'none', ln(1.6)), `translate(${iso(L - .3, L - .3).join(' ')}) scale(.8)`);

export const DESK = 4.7;  // floor units from one desk to the next

// An entered room, without its desks and clock. `hue` is its look, or just a number for a plain room.
export const roomShell = (L, hue) => slab(L) + (hue?.cloth ? shell(L, WALL, hue, hue.floor) + trimmed(L, hue) : shell(L, 84, hue, '#f6ead6', true));

// The whole floor, with a dashed outline on each free plot.
export const floorShell = (L, free) => slab(L) + square(L, '#e9d6b8', ln(1.3))
  + free.map(([i, j]) => G('', square(ROOM, '#f1e3ca', ln(1, '#cbb08d') + ' stroke-dasharray="5 5"'), `translate(${iso(GAP + i * (ROOM + GAP), GAP + j * (ROOM + GAP)).join(' ')})`)).join('');

// One room on the floor, showing the one mascot that matters most.
export const roomOnFloor = (a, art, hue) => (hue?.cloth ? shell(ROOM, 54, hue, hue.floor) + roomArt(hue) : shell(ROOM, 46, hue, '#fbf1df'))
  + G('', cubicle(a, art, hue, true), `translate(${iso(1.55, 1.55).join(' ')}) scale(1.42)`) + rail(ROOM);

// Where the wagons stop, as the ride shows it: the deck that caravan.js carves for the map, plank by plank, and those who wait there.
import {dice} from '../../dice.js';
import {by, kit} from '../../kit.js';
import {MADE} from './skins.js';

const {floor} = Math, {PLAIN, TIN, PLANK, PAINT, LAMP, IRON, CLOTH, STONE} = MADE;
const WOOD = [104, 80, 56, PLANK], BOARD = [124, 99, 70, PLANK], BEAM = [80, 61, 46, PLANK], RUST = [132, 70, 46, TIN], TINS = [[138, 72, 45, TIN], [116, 110, 98, TIN], [74, 106, 100, TIN], [150, 138, 112, TIN], [116, 88, 64, TIN]], STEEL = [110, 107, 102, IRON], DARK = [40, 35, 36, PLAIN], MUST = [170, 130, 58, PAINT], LIT = [255, 205, 112, LAMP], ROPE = [140, 116, 80, PLAIN];
const SACK = [146, 122, 84, CLOTH], GREEN = [90, 98, 74, CLOTH], RED = [128, 54, 40, CLOTH];

// In 2.5ths of a sixteenth of a tile, u along the road and v towards it. `place` takes sixteenths.
export function halt(mesh, place, side) {
  const FINE = 2.5, k = kit(mesh, 0, FINE), at = ([u, v, h]) => place([u / FINE, v * side / FINE, h / FINE]);
  // Planks of all lengths on beams, a worn yellow edge, and a step at one end
  for (const v of [-13, 0, 13]) k.box(at, [-51, 51], [v - 1.4, v + 1.4], [-.4, 3], BEAM);
  for (const u of [-46, -16, 16, 46]) for (const v of [-13, 13]) k.box(at, [u - 1.8, u + 1.8], [v - 1.8, v + 1.8], [-24, 0], BEAM);
  for (let n = 0; n < 17; n++) { const u = -51 + n * 6, a = dice('plank', n) * 2.4, b = dice('board', n) * 1.6, h = 5 + dice('up', n) * .5; if (n !== 13) k.box(at, [u + .25, u + 5.75], [-16.6 - a, 13.2 + b], [3, h], n % 3 ? WOOD : BOARD, n % 3 ? BOARD : WOOD, true); }
  for (const [a, b] of [[-51, -19], [-18, 14], [15, 47]]) k.box(at, [a, b], [15, 16.8], [3, 5.6], MUST, MUST, true);
  k.box(at, [51.6, 57], [-9, 9], [-1, 1.4], WOOD, BOARD);
  // A roof of odd sheets on crooked posts with braces, patched, and held down by a tyre and some stones
  const post = (u, v, h, lean) => { k.bar(at, [u, v, 0], [u + lean, v, h], 2.6, BEAM); return [u + lean, v, h]; }, posts = [[-33, -10.6, 41, 1], [33, -10.6, 41, -1.4], [-33, 7, 36, -1], [33, 7, 36, 1.6]].map(p => post(...p));
  for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) k.bar(at, posts[a], posts[b], 2, WOOD);
  for (const [u, s] of [[-33, 1], [33, -1]]) k.bar(at, [u, 7, 26], [u + s * 9, 7, 35.4], 1.4, WOOD), k.bar(at, [u, -10.6, 30], [u, -2, 38.8], 1.4, WOOD);
  for (let n = 0; n < 8; n++) {
    const u = -39.6 + n * 10, f = 11.6 + dice('eave', n) * 3, b = -16 - dice('back', n) * 2, lift = dice('lift', n) * 1.2, up = v => 38.8 - v * .28 + lift, ink = TINS[floor(dice('sheet', n) * 5)];
    k.sheet(at, [[u, b, up(b)], [u + 10.6, b, up(b)], [u + 10.6, f, up(f)], [u, f, up(f)]], .7, ink, ink);
  }
  k.sheet(at, [[-14, -7, 41.8], [-3, -8, 42.1], [-4, 1, 39.6], [-13, 2, 39.2]], .6, RUST);
  k.hoop(by(at, 18, -3, 40), 2.6, 4.8, 0, 2.6, DARK, 11); for (const [u, v] of [[-26, 5], [-28, -9], [5, 7]]) k.limb(by(at, u, v, 38.6 - v * .28), [0, 0, 2.4], [0, 0, 0], 1.2, 2, [128, 119, 103, STONE]);
  // At the back a wall of boards with gaps and what's left of some notices, and a bench made of a car's seat
  for (const [h, a, b] of [[9, -31, 31], [15.4, -32, 12], [21.8, -31, 32]]) k.box(at, [a, b], [-12.4, -11.4], [h, h + 5.4], WOOD, BOARD, true);
  for (const [u, w, h, H, ink] of [[-24, 7, 17, 26, [158, 146, 116, PAINT]], [-15.6, 5, 19, 25.4, RED], [19, 8, 12, 23, [150, 138, 108, PAINT]]]) k.box(at, [u, u + w], [-11.5, -11.1], [h, H], ink, ink, true);
  k.box(at, [-20, 6], [-9.6, -2.4], [9, 12.4], [112, 52, 40, PAINT]), k.box(at, [-20, 6], [-11, -8.4], [12, 20.6], [104, 48, 38, PAINT]); for (const u of [-18, 3]) k.box(at, [u, u + 1.8], [-9, -3], [5, 9], STEEL);
  // Luggage, a barrel with a fire's worth of ash, and a lamp on a pole with a rope back to the roof
  k.box(at, [11, 19], [-9.6, -3.6], [5.4, 10.4], [126, 86, 56, PLANK]), k.box(at, [12, 17.6], [-9, -4.4], [10.4, 13.6], [94, 104, 88, TIN]), k.limb(by(at, 24, -7, 5.4), [0, 0, 7], [0, 0, 0], 1.8, 3.2, SACK), k.limb(by(at, -26, -6, 5.4), [0, 0, 6], [0, 0, 0], 2, 3, GREEN);
  k.lathe(by(at, 42, -11, 5), [[3, 0], [3.3, 3], [3, 3.4], [3.3, 6.4], [3, 9], [2.6, 9], [2.4, 7.6], [.1, 7.6]], 9, n => n > 4 ? DARK : n === 1 ? STEEL : RUST);
  k.bar(at, [47.4, -7.6, 0], [47, -8, 47], 2, STEEL), k.bar(at, [47, -8, 46], [47, .6, 48], 1.2, STEEL), k.bar(at, [47, -8, 40], [47, -3, 46.6], .8, STEEL);
  const lamp = by(at, 47, .4, 41.6); k.lathe(lamp, [[2.6, 5], [.6, 6.6], [.4, 7]], 7, RUST), k.box(lamp, [-1.5, 1.5], [-1.5, 1.5], [.8, 5], LIT), k.box(lamp, [-1.9, 1.9], [-1.9, 1.9], [0, .8], DARK, DARK, true);
  k.bar(at, [46.8, -8, 44], [33, -8, 41], .5, ROPE);
  for (const [u, l, ink] of [[36, 3, RED], [40, 3.6, SACK]]) k.sheet(at, [[u, -8, 38.4], [u + l, -8, 38.8], [u + l, -8.2, 39], [u, -8.2, 38.6]], 3.6, ink);
}

// ---------- those who wait ----------

const COATS = [[112, 90, 64], [92, 78, 62], [104, 60, 46], [82, 88, 70], [122, 104, 78], [72, 72, 76]], LEGS = [[70, 60, 52], [84, 76, 64], [62, 64, 72]], SKINS = [[196, 150, 116], [164, 116, 84], [118, 80, 60], [214, 170, 136]], HAIR = [[54, 42, 38], [96, 70, 48], [130, 122, 112], [150, 96, 54]], RAGS = [[142, 60, 44], [150, 128, 88], [80, 98, 94], [168, 132, 62]];
// Someone in a long coat who has seen better days, looking along u. `place` takes the 48ths of a tile that they're about 25 of high.
export function folk(mesh, place, seed) {
  const k = kit(mesh, 0, 3), luck = n => dice(`${seed} ${n}`), pick = (all, n, made) => [...all[floor(luck(n) * all.length)], made], coat = pick(COATS, 'coat', CLOTH), legs = pick(LEGS, 'legs', PLAIN), skin = pick(SKINS, 'skin', PLAIN), hair = pick(HAIR, 'hair', PLAIN), rag = pick(RAGS, 'rag', CLOTH);
  const long = luck('long') < .6, hem = long ? 4.6 : 7.6, flat = ([u, v, h]) => place([u * .72, v, h]), arm = luck('arm') < .3;
  for (const s of [1, -1]) {
    k.limb(place, [0, s * 1.5, 9], [-.2, s * 1.7, 1.4], 1.3, 1.1, legs), k.box(place, [-1.4, 2.4], [s * 1.7 - 1.1, s * 1.7 + 1.1], [0, 2], DARK);
    const elbow = [arm && s > 0 ? 1.4 : -.3, s * 4.7, 12.4], hand = arm && s > 0 ? [3.8, 3, 14.6] : [1, s * 4.6, 9.2];
    k.limb(place, [0, s * 3.4, 16.4], elbow, 1.25, 1.1, coat), k.bar(place, elbow, hand, 2.1, coat), k.bar(place, hand, [hand[0] + .5, hand[1], hand[2] - (arm && s > 0 ? -.8 : 1.1)], 1.6, skin);
  }
  k.lathe(flat, [[long ? 4.4 : 3.8, hem], [3.3, 9.6], [3.5, 10.4], [4.1, 15], [3.3, 17], [1.5, 17.6]], 8, coat), k.lathe(flat, [[3.55, 9.4], [3.6, 10.6]], 8, DARK), k.box(place, [2.2, 2.9], [-.8, .8], [9.4, 10.7], [150, 122, 66, IRON]);
  if (luck('scarf') < .55) k.lathe(flat, [[2.7, 16.4], [3, 17.4], [2.1, 18.4]], 8, rag);
  // A head, and on it a hat with a brim, a hood, goggles, or only hair
  k.lathe(by(place, .2, 0), [[1.3, 17.2], [2.1, 18.2], [2.4, 20], [2.3, 22], [1.4, 23.2], [.1, 23.4]], 8, skin);
  for (const s of [1, -1]) k.box(place, [2.2, 2.7], [s * .95 - .35, s * .95 + .35], [20.2, 21], DARK);
  const on = luck('hat'), top = by(place, -.1, 0);
  if (on < .4) k.lathe(top, [[4.3, 21.9], [4.4, 22.2], [2.6, 22.5], [2.3, 25], [1.9, 25.3], [.1, 24.9]], 9, n => n === 2 ? pick(LEGS, 'hat ink', PLAIN) : [coat[0] * .78, coat[1] * .76, coat[2] * .74, PLAIN]), k.lathe(top, [[2.65, 22.5], [2.6, 23.2]], 9, DARK);
  else if (on < .62) k.lathe(by(place, -.7, 0), [[2.9, 17.4], [3.1, 20], [2.8, 22.8], [1.6, 24.2], [.1, 24.5]], 8, (_, n) => n === 7 || n === 0 ? null : coat);
  else { k.lathe(by(place, -.5, 0), [[2.5, 19], [2.7, 21.4], [2.2, 23.4], [.1, 24]], 8, (n, m) => n < 1 && (m === 7 || m === 0) ? null : hair); if (on > .82) k.lathe(top, [[2.75, 21.8], [2.7, 22.7]], 8, DARK), k.box(place, [2.2, 3.1], [-1.7, 1.7], [21.7, 22.9], [92, 122, 118, PLAIN]); }
  if (luck('mask') < .3) k.box(place, [1.4, 2.8], [-1.5, 1.5], [17.8, 19.7], rag);
  // A pack with a roll on it, or a stick, or a long gun over the shoulder
  const has = luck('has');
  if (has < .5) k.box(place, [-5.4, -2.2], [-2.7, 2.7], [10.6, 16.8], [96, 90, 64, CLOTH]), k.lathe(([u, v, h]) => place([-3.8 + u, h - 3.4, 18 + v]), [[.1, 0], [1.3, 0], [1.3, 6.8], [.1, 6.8]], 7, rag), k.box(place, [-5.8, -5.3], [-1.6, 1.6], [11.6, 14], DARK);
  else if (has < .72) k.bar(place, [1.6, 4.9, .2], [1.2, 5.1, 19], .8, [104, 80, 56, PLAIN]);
  else if (has < .88) k.bar(place, [-2.8, 2.6, 8.4], [-2.6, -2.8, 21], .9, DARK), k.bar(place, [-2.8, 2.6, 8.4], [-2.72, .8, 12.6], 1.5, [104, 72, 48, PLAIN]);
}

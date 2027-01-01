// What flies over the overgrown city: a biplane that somebody put together from what the city had left. A body of plates from all over, wings of canvas, planks and a panel of the old train, the engine of a truck with
// nothing round it, a road sign for a fin, and moss and ivy that came along. What its parts mean is told in ../meadow/plane.js; biplane.js has it for the ride.
import {body, frame} from './biplane.js';

const {abs, floor, sin} = Math, DOT = 1 / 5.6;
const dice = (...at) => { const n = sin(at.reduce((sum, v, k) => sum + v * [127.1, 311.7, 74.7][k], 0)) * 43758.5; return n - floor(n); };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), RUST = [128, 72, 44], DEEP = [58, 48, 40], PALE = [190, 182, 150], LEAF = [[70, 92, 42], [96, 122, 52], [52, 72, 36]];
// Plates with seams between them and rust along those, ribs under the canvas, and moss in patches on whatever lies flat.
function wear(ink, u, v, w, side) {
  if (ink[3]) return ink;
  const own = ink.slice(0, 3), flat = side === 0, wing = flat && abs(v) > 1.7, dot = dice(floor(u / DOT / 2), floor(v / DOT / 2), floor(w / DOT / 2)), patch = dice(floor(u / 1.1 + 40), floor(v / 1.4 + 40), flat ? 1 : 2);
  if (flat && (patch > .8 && dot > .2 || patch > .68 && dot > .6)) return LEAF[floor(dot * 2.99)];
  if (wing && abs(v) % 1.2 < DOT) return mix(own, DEEP, .28);
  if (!flat && u < 4.4 && (u + 20) % 2.4 < DOT) return mix(own, DEEP, .45);
  return dot > .95 ? mix(own, PALE, .3) : dot < .1 ? mix(own, RUST, .6) : own.map(x => x * (.95 + patch * .1));
}
const rags = n => [0, 1, 2, 3].map(k => { const v = sin(k * 1.4 - n * Math.PI / 2) * (.12 + k * .1); return {box: [[-9.4 - k * 1.1, -8.6 - k * 1.1], [v - .14, v + .14], [.7 - k * .05, 1.3 - k * .1]], ink: ['cream', 'sign', 'tarp', 'cream'][k]}; });
export default {
  called: 'patched biplane', large: 1, wear, solid: {body, frame},
  ink: {
    plate: [142, 140, 128], rust: [134, 80, 50], train: [74, 112, 108], canvas: [178, 168, 136], tarp: [62, 100, 146], sign: [188, 150, 58], moss: [82, 108, 48], olive: [98, 104, 70], iron: [80, 74, 68], soot: [48, 44, 42], wood: [128, 98, 66],
    cream: [178, 168, 136], pane: [92, 108, 104], cap: [116, 72, 54], scarf: [150, 62, 46], tail: [232, 82, 58, 1],
  },
  parts: [
    {tube: [[-7.8, .3, .45, .8], [-6, .7, .85, .55], [-4, 1.15, 1.25, .25], [-2.5, 1.45, 1.5, .1], [.8, 1.62, 1.65, 0], [2.5, 1.6, 1.6, 0], [4.3, 1.5, 1.5, 0]], ink: ['moss', 'plate', 'train', 'rust', 'plate', 'train']},
    // The engine: a drum, and its pots all round
    {tube: [[4.3, 1.35, 1.35, 0], [5, .85, .85, 0], [6.6, .7, .7, 0], [7.2, .5, .5, 0]], ink: ['rust', 'iron', 'soot']},
    {box: [[5, 5.8], [-.4, .4], [.8, 2.2]], ink: 'plate'}, {box: [[5, 5.8], [.7, 2], [.2, .9]], both: true, ink: 'rust'}, {box: [[5, 5.8], [.6, 1.5], [-1.8, -.9]], both: true, ink: 'plate'},
    // The wings: no two pieces the same
    {wing: [[1.35, -.85, 2.4, -.75, .4], [3.8, -.8, 2.4, -.6, .36], [5, -.7, 2.3, -.5, .32], [7.4, -.4, 1.9, -.36, .24]], both: true, ink: ['canvas', 'olive', 'canvas']},
    {wing: [[1.35, -.85, 2.41, -.74, .4], [3.8, -.8, 2.41, -.59, .36]], ink: 'train'},
    ...[3, 6].map(v => ({box: [[1.8, 2.05], [v - .13, v + .13], [-.5, 4.9]], both: true, ink: 'wood'})), ...[3, 6].map(v => ({box: [[.2, .45], [v - .13, v + .13], [-.5, 4.9]], both: true, ink: 'iron'})),
    {box: [[2.2, 2.45], [.95, 1.2], [1, 4.9]], both: true, ink: 'iron'},
    {wing: [[0, .3, 3.1, 4.9, .4], [2.4, .3, 3.1, 4.95, .36], [5, .4, 3, 5, .32], [7.4, .8, 2.7, 5.05, .24]], both: true, ink: ['canvas', 'canvas', 'rust']},
    {wing: [[2.4, .3, 3.11, 4.96, .36], [4.2, .36, 3.05, 5, .33]], ink: 'tarp'},
    {box: [[1, 1.9], [.7, 1.8], [5.2, 5.8]], ink: 'moss'},
    // The tail, with the sign on it
    {wing: [[.2, -8, -5.7, .92, .26], [3, -7.8, -6.6, .92, .24]], both: true, ink: 'wood'},
    {fin: [[1.1, -8.2, -6, .22], [2.4, -8.4, -7.2, .2]], ink: 'rust'}, {fin: [[1.9, -8, -7.7, .24], [3.25, -9.2, -6.5, .24], [4.6, -8, -7.7, .24]], ink: 'sign'},
    {box: [[-8.6, -8.2], [-.15, .15], [1.1, 1.5]], ink: 'tail'},
    // Tied on: a box behind the pilot, a can and a roll of canvas
    {box: [[-3.9, -2.9], [-.65, .6], [1.4, 2.3]], ink: 'wood'}, {box: [[-4.5, -3.7], [-1.75, -1.1], [-.4, .8]], ink: 'scarf'}, {box: [[-5, -3.4], [1, 1.75], [.4, 1.2]], ink: 'olive'},
    // Truck wheels on pipes
    {box: [[1.35, 1.65], [2.1, 2.4], [-3.6, -.9]], both: true, ink: 'iron'}, {box: [[.5, 2.5], [2.25, 3], [-4.6, -2.7]], both: true, ink: 'soot'}, {box: [[1.05, 1.95], [2.9, 3.05], [-4.1, -3.2]], both: true, ink: 'rust'},
  ],
  frames: [0, 1, 2, 3].map(rags),
  propellers: [{at: [7.2, 0, 0], blades: 2, blade: [[.3, .2, .16], [1.3, .4, .13], [2.8, .38, .08], [3.5, .18, .05]], ink: ['wood', 'wood', 'sign']}],
};

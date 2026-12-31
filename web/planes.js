// What there is to know about planes, for whoever draws them. What each looks like is its biome's, see biomes/meadow/plane.js: the map carves its pictures from
// those parts, see plane.js, and the ride builds it in 3D from the same ones, see cockpit.js.
import {biome} from './biomes.js';
import {calm} from './common.js';

// Colours that every plane has. One of its own goes in its `ink`, also to change one of these. With a fourth number, 1, it glows.
const INK = {
  red: [200, 66, 54], cream: [236, 226, 200], dark: [46, 48, 62], steel: [170, 176, 190], wood: [150, 98, 60], tire: [36, 36, 46], yellow: [246, 200, 92],
  pane: [150, 190, 210], skin: [226, 178, 140], cap: [112, 70, 44], scarf: [246, 200, 92],  // the windscreen, and the pilot. The edge of the cockpit is like the cap, and its panel is wood
  port: [255, 84, 66, 1], starboard: [90, 240, 150, 1], tail: [255, 246, 214, 1],           // its lights
};

// The one that flies over a biome.
export const planeOf = key => biome(key).plane;
export const colours = plane => ({...INK, ...plane.ink});
export const inked = (part, n) => Array.isArray(part.ink) ? part.ink[Math.min(n, part.ink.length - 1)] : part.ink;  // the name of its colour on piece `n`
// What a part is like in between two of its rings or strips, by the first number of those, as [which piece, the other numbers]. Null past its ends.
export function between(list, at) {
  if (!(at >= list[0][0] && at <= list.at(-1)[0])) return null;
  const n = Math.max(1, list.findIndex(r => r[0] >= at)), [a, b] = [list[n - 1], list[n]], f = (at - a[0]) / (b[0] - a[0]);
  return [n - 1, a.slice(1).map((v, k) => v + (b[k + 1] - v) * f)];
}
// How far its body reaches to the side and up, and where its middle is, at `u`.
export const body = (plane, u) => between(plane.parts[0].tube, u)[1];
// How much higher the pilot sits than in the first plane, whose body is that high there.
export const seated = plane => { const [, tall, mid] = body(plane, -.9); return mid + tall - 1.72; };
// Its shadow on flat ground, as rectangles in tiles: [from, to along it, from, to beside its middle], the same on both sides. What's hardly to be seen is left out.
export function flat(plane) {
  const all = plane.parts.flatMap(({tube, wing, fin, box, v = 0}) => {
    const pieces = (list, f) => list.slice(1).map((to, k) => f(list[k], to)), side = Math.abs(v);
    if (tube) return pieces(tube, (a, b) => { const half = (a[1] + b[1]) / 2; return [a[0], b[0], side - half, side + half]; });
    if (wing) return pieces(wing, (a, b) => [(a[1] + b[1]) / 2, (a[2] + b[2]) / 2, a[0], b[0]]);
    if (fin) return [[Math.min(...fin.map(r => r[1])), Math.max(...fin.map(r => r[2])), side - fin[0][3], side + fin[0][3]]];
    const [[a, b], ends] = box, [near, far] = ends.map(Math.abs).sort((p, q) => p - q);
    return [[a, b, ends[0] * ends[1] < 0 ? 0 : near, far]];
  });
  return all.filter(([a, b, c, d]) => (b - a) * (d - Math.max(0, c)) > .8).map(r => r.map(v => v / 16));
}
// Which of its frames is shown right now, if it has any: twelve a second, and always the first for whoever wants things to keep still.
export const beat = (plane, clock) => plane.frames?.length && !calm() ? Math.floor(clock * 12) % plane.frames.length : 0;
// How far out its wings go.
export const span = plane => Math.max(...plane.parts.flatMap(p => p.wing ? p.wing.map(r => r[0]) : [1]));

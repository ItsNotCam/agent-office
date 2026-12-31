// The plane that flies through the cities, as the map and the inside of a city show it: carved from tiny cubes. See biomes/meadow/plane.js for what it looks like, flight.js for its way,
// and cockpit.js for the finer one of the ride.
import {between, body, colours, inked, seated, span} from './planes.js';

// ---------- its parts as cubes ----------

const FINE = 4, SIZE = [80, 72, 56], LONG = [128, 72, 56], THIN = .5;  // cubes to a sixteenth of a tile, how many there are along it, across it and up, the same for one of its frames, and what's thinner than this either way is made as thick, or it would be lost
// Which of its colours is where, as a function of u, v and w, whose `ends` are how far it reaches each way. It's worked out once, as this is asked very often. With a `frame` it's only that.
function solid(plane, frame) {
  const [L, W, H] = frame ? LONG : SIZE, ends = [[9, -9], [9, -9], [9, -9]], cubes = new Uint8Array(L * W * H), inks = [null], names = new Map(), all = colours(plane), lift = seated(plane), thin = THIN / (plane.large ?? 1);
  const ink = name => names.get(name) ?? (names.set(name, inks.push(all[name]) - 1), names.get(name));
  // Goes over all cubes in a box, and gives each the colour that `look` names for it, if any.
  const fill = (us, vs, ws, look) => {
    const [[a, b], [c, d], [e, f]] = [[us, L], [vs, W], [ws, H]].map(([[from, to], most]) => [Math.max(0, Math.floor(from * FINE + most / 2)), Math.min(most - 1, Math.ceil(to * FINE + most / 2))]);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (let k = e; k <= f; k++) { const name = look((i - L / 2) / FINE, (j - W / 2) / FINE, (k - H / 2) / FINE); if (name) cubes[(i * W + j) * H + k] = ink(name), [i - L / 2, j - W / 2, k - H / 2].forEach((at, n) => { ends[n][0] = Math.min(ends[n][0], at / FINE), ends[n][1] = Math.max(ends[n][1], at / FINE); }); }
  };
  const reach = list => [list[0][0], list.at(-1)[0]], most = (list, k) => Math.max(...list.map(r => r[k])), least = (list, k) => Math.min(...list.map(r => r[k])), wide = ([a, b]) => { const m = (a + b) / 2, h = Math.max(thin, (b - a) / 2); return [m - h, m + h]; };
  for (const part of frame ?? plane.parts) for (const side of part.both ? [1, -1] : [1]) {
    const {tube, wing, fin, box, stripe} = part, off = (part.v ?? 0) * side, span = (a, b) => side > 0 ? [a, b] : [-b, -a];
    if (tube) fill(reach(tube), [off - most(tube, 1) - thin, off + most(tube, 1) + thin], [least(tube, 3) - most(tube, 2) - thin, most(tube, 3) + most(tube, 2) + thin], (u, v, w) => {
      const [n, [half, tall, mid]] = between(tube, u) ?? [0, []], up = (w - mid) / Math.max(thin, tall);
      return ((v - off) / Math.max(thin, half)) ** 2 + up ** 2 <= 1.1 ? stripe && inked(part, n) === inked(part, 0) && Math.abs(up - .1) < .25 ? stripe : inked(part, n) : null;
    });
    if (wing) fill([least(wing, 1), most(wing, 2)], span(...reach(wing)), [least(wing, 3) - 1, most(wing, 3) + 1], (u, v, w) => {
      const [n, [back, front, mid, thick]] = between(wing, v * side) ?? [0, []];
      return u >= back && u <= front && Math.abs(w - mid) <= Math.max(thin, thick) ? inked(part, n) : null;
    });
    if (fin) fill([least(fin, 1), most(fin, 2)], [off - 1, off + 1], reach(fin), (u, v, w) => {
      const [n, [back, front, thick]] = between(fin, w) ?? [0, []];
      return u >= back && u <= front && Math.abs(v - off) <= Math.max(thin, thick) ? inked(part, n) : null;
    });
    if (box) fill(wide(box[0]), wide(span(...box[1])), wide(box[2]), () => part.ink);
  }
  if (!frame) {
    // The cockpit, with the windscreen and the pilot in it
    fill([-2, .4], [-.9, .9], [0, 4], (u, v, w) => { const [, tall, mid] = body(plane, u); return w > mid + .7 && w <= mid + tall + .2 ? 'dark' : null; });
    fill([.4, 1.4], [-1.1, 1.1], [1.2 + lift, 2.9 + lift], () => 'pane');
    fill([-1.8, 0], [-.9, .9], [1.2 + lift, 3.4 + lift], (u, v, w) => w > 2.4 + lift ? 'cap' : 'skin');
    for (const {at: [u, v, w], blades, blade, ink} of plane.propellers ?? []) {
      const far = blade.at(-1)[0];
      fill([u - THIN, u + THIN], [v - far, v + far], [w - far, w + far], (_, y, z) => {
        for (let k = 0; k < blades; k++) {
          const a = .54 + k * 2 * Math.PI / blades, [c, s] = [Math.cos(a), Math.sin(a)], [n, [half] = []] = between(blade, (z - w) * c + (y - v) * s) ?? [];
          if (half !== undefined && Math.abs((y - v) * c - (z - w) * s) <= Math.max(THIN, half)) return inked({ink}, n);
        }
        return null;
      });
    }
  }
  return Object.assign((u, v, w) => {
    const [i, j, k] = [Math.round(u * FINE + L / 2), Math.round(v * FINE + W / 2), Math.round(w * FINE + H / 2)];
    return i >= 0 && j >= 0 && k >= 0 && i < L && j < W && k < H ? inks[cubes[(i * W + j) * H + k]] : null;
  }, {ends});
}

// ---------- its pictures ----------

const LARGER = 2.8;  // times its real size on the map, as it's all alone there and easily missed
const NEAR = 2.6;    // and over the inside of a city, where it's always level
const WAYS = 512, TIPS = 25, RISES = 48;  // how many ways it can face, how many steps to a radian that it leans, and how many to a slope of 1. All so fine that it turns smoothly
const SHOWN = 2.2, MOST = .44;  // it leans so little that you'd miss it, so it's shown to lean this many times as far, up to so far
const SHADE = [36, 36, 46], LINE = [21, 17, 29, 210];

// The outside of it at this scale, as a list of spots: where each is, its colour, and which way it faces: 0 is up, and 1 to 4 are right, left, front and back.
// Turning these is far quicker than going over every cube, as carve() in voxel.js does, and there's a new picture many times a second while it turns.
function outside(shape, scale, wear) {
  const spots = [], at = (u, v, w) => shape(u / scale, v / scale, w / scale), [us, vs, zs] = shape.ends.map(([lo, hi]) => [Math.floor(lo * scale) - 1, Math.ceil(hi * scale) + 1]);
  for (let u = us[0]; u <= us[1]; u += .5) for (let v = vs[0]; v <= vs[1]; v += .5) for (let z = zs[0]; z <= zs[1]; z += .5) {
    const ink = at(u, v, z);
    if (!ink) continue;
    const side = !at(u, v, z + 1) ? 0 : !at(u, v + 1, z) ? 1 : !at(u, v - 1, z) ? 2 : !at(u + 1, v, z) ? 3 : !at(u - 1, v, z) ? 4 : -1;
    if (side < 0) continue;
    const [red, green, blue, lit] = wear && !ink[3] ? wear(ink, u / scale, v / scale, z / scale, side) : ink;
    spots.push(u, v, z, red, green, blue, side, lit ? 1 : 0);
  }
  const all = Float32Array.from(spots);
  let round = 0, tall = 0;
  for (let k = 0; k < all.length; k += 8) round = Math.max(round, Math.hypot(all[k], all[k + 1], all[k + 2])), tall = Math.max(tall, Math.abs(all[k + 2]));
  return {all, R: Math.ceil(round * Math.SQRT2) + 2, H: Math.ceil(round) + 2 + Math.ceil(tall)};
}
// The same with a frame in it.
const joined = (a, b) => ({all: Float32Array.from([...a.all, ...b.all]), R: Math.max(a.R, b.R), H: Math.max(a.H, b.H)});
// A picture of those spots, held by the middle of the plane. As a shadow it's flat and has no outline.
function picture({all, R, H}, turn, lean, climb, flat) {
  const W = 2 * R + 1, T = 2 * H + 1, near = new Float32Array(W * T).fill(-1e9), dots = new ImageData(W, T), d = dots.data, [c, s] = [Math.cos(turn), Math.sin(turn)], [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  // Lit from the left, like the buildings
  const lights = [1.08, ...[[-s, c], [s, -c], [c, s], [-c, -s]].map(([a, b]) => .7 + .28 * Math.max(0, b) - .04 * Math.max(0, a))];
  for (let k = 0; k < all.length; k += 8) {
    const u = all[k], v = all[k + 1] * cl + all[k + 2] * sl, z = flat ? 0 : all[k + 2] * cl - all[k + 1] * sl + u * climb, x = u * c - v * s, y = u * s + v * c;
    const n = Math.round(H + (x + y) / 2 - z) * W + Math.round(R + x - y), depth = x + y + z;
    if (depth <= near[n]) continue;
    near[n] = depth;
    const light = all[k + 7] ? 1 : lights[all[k + 6]];
    for (let q = 0; q < 3; q++) d[n * 4 + q] = flat ? SHADE[q] : Math.min(255, all[k + 3 + q] * light);
    d[n * 4 + 3] = 255;
  }
  if (!flat) for (let n = W; n < W * (T - 1); n++) if (near[n] < -1e8 && (near[n - 1] > -1e8 || near[n + 1] > -1e8 || near[n - W] > -1e8 || near[n + W] > -1e8)) d.set(LINE, n * 4);
  const img = Object.assign(document.createElement('canvas'), {width: W, height: T});
  img.getContext('2d', {willReadFrequently: true}).putImageData(dots, 0, 0);
  return {img, ax: R, ay: H};
}

// How many times as large it's drawn: far too large, as in a cartoon. From further off it's even larger, so that on the page it stays as big and you can always find it.
export const sized = zoom => Math.max(1, Math.min(4, Math.round(4.5 / zoom) / 4));
function grown({img, ax, ay}, by) {
  if (by === 1) return {img, ax, ay};
  const to = Object.assign(document.createElement('canvas'), {width: Math.ceil(img.width * by), height: Math.ceil(img.height * by)}), c = to.getContext('2d', {willReadFrequently: true});
  c.imageSmoothingEnabled = false, c.drawImage(img, 0, 0, img.width * by, img.height * by);
  return {img: to, ax: ax * by, ay: ay * by};
}
export const FALLS = [.53, -.6];  // how far off its shadow falls for each tile that it's up

const carved = new Map();
// The pictures of a plane, as planeOf() in planes.js gives it:
//   art(way, climb, lean, by, n)  its picture on the map for the way it goes, how steep that is and how far it leans to the right, `by` times as large, in frame n. shadow(way, by) is what it throws on the ground
//   passing(way, n), passed(way)  the same over the inside of a city
//   span, near                    how far it is from its middle to the tip of a wing, in pixels of the map and of a city
export function plane(model) {
  if (!carved.has(model)) {
    const larger = LARGER * (model.large ?? 1), shape = solid(model), scaled = {}, kept = new Map();
    // With one of its frames, or without for -1, as with a shadow. A frame is made when it's first shown.
    const spots = (scale, n) => scaled[`${scale} ${n}`] ??= n < 0 ? outside(shape, scale, model.wear) : joined(spots(scale, -1), outside(solid(model, model.frames[n]), scale));
    const show = (scale, way, lean, climb, flat, by, n = -1) => {
      if (!model.frames?.length) n = -1;
      const k = (Math.round(way / 2 / Math.PI * WAYS) % WAYS + WAYS) % WAYS, tip = Math.round(Math.max(-MOST, Math.min(MOST, lean * SHOWN)) * TIPS), rise = Math.round(climb * RISES), key = `${scale} ${k} ${tip} ${rise} ${flat} ${by} ${n}`;
      if (kept.size > 90) kept.clear();  // a few seconds of flight
      if (!kept.has(key)) kept.set(key, grown(picture(spots(scale, n), k * 2 * Math.PI / WAYS, tip / TIPS, rise / RISES, flat), by));
      return kept.get(key);
    };
    carved.set(model, {
      span: span(model) * larger, near: span(model) * NEAR,
      art: (way, climb, lean, by = 1, n = 0) => show(larger, way, lean, climb, false, by, n), shadow: (way, by = 1) => show(larger, way, 0, 0, true, by),
      passing: (way, n = 0) => show(NEAR, way, 0, 0, false, 1, n), passed: way => show(NEAR, way, 0, 0, true, 1),
    });
  }
  return carved.get(model);
}

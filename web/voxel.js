// Small things that can face any way, such as a train on a bend: carved from tiny cubes and drawn to the same scale as the sprites.
// `paint(u, v, z)` says what's at a spot, counted along, across and up: [r, g, b], with a fourth, 1, for what glows. Nothing is there if it says null.
// It has a dark outline unless it's not `lined`, for what goes on where the next one begins.
// Its front is `lift` higher than its back, for what's on a slope.
export function carve(turn, [long, wide, high], paint, lined = true, lift = 0) {
  const room = Math.ceil(Math.abs(lift) / 2), R = Math.ceil(Math.hypot(long, wide)) + 3, W = 2 * R, H = R + high + 4 + 2 * room, base = H - Math.ceil(R / 2) - 1 - room, [c, s] = [Math.cos(turn), Math.sin(turn)];
  const near = new Float32Array(W * H).fill(-1e9), dots = new ImageData(W, H), d = dots.data;
  for (let u = -long / 2; u <= long / 2; u += .5) for (let v = -wide / 2; v <= wide / 2; v += .5) {
    const x = u * c - v * s, y = u * s + v * c;
    for (let z = 0; z < high; z++) {
      const what = paint(u, v, z);
      if (!what) continue;
      const i = Math.round(R + x - y), j = Math.round(base + (x + y) / 2 - z - u * lift / long), k = j * W + i, depth = x + y + z;
      if (depth <= near[k]) continue;
      near[k] = depth;
      // Lit from the left, like the buildings. A side is whatever has nothing next to it.
      let light = 1.08;
      // One that's all inside only shows between two rows of the top, where a slope spreads those.
      if (paint(u, v, z + 1) && !(lift && paint(u, v + 1, z) && paint(u, v - 1, z) && paint(u + 1, v, z) && paint(u - 1, v, z))) {
        const [a, b] = !paint(u, v + 1, z) ? [-s, c] : !paint(u, v - 1, z) ? [s, -c] : !paint(u + 1, v, z) ? [c, s] : [-c, -s];
        light = .7 + .28 * Math.max(0, b) - .04 * Math.max(0, a);
      }
      if (what[3]) light = 1;
      for (let n = 0; n < 3; n++) d[k * 4 + n] = Math.min(255, what[n] * light);
      d[k * 4 + 3] = 255;
    }
  }
  const solid = (i, j) => i >= 0 && j >= 0 && i < W && j < H && near[j * W + i] > -1e9;
  if (lined) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!solid(i, j) && (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1))) d.set([21, 17, 29, 210], (j * W + i) * 4);
  const img = Object.assign(document.createElement('canvas'), {width: W, height: H});
  img.getContext('2d', {willReadFrequently: true}).putImageData(dots, 0, 0);  // it's read again to light it at night, which is slow from the graphics card
  return {img, ax: R, ay: base};
}
// The same thing facing each of 64 ways, carved when first needed.
const WAYS = 64;
export function facing(size, paint, lined = true) {
  const had = [];
  // Only the part between `from` and `to` along it, for what's halfway into a tunnel. On a slope, `climb` is how much higher it gets with each pixel.
  const show = (turn, from = -99, to = 99, climb = 0) => {
    const k = (Math.round(turn / 2 / Math.PI * WAYS) % WAYS + WAYS) % WAYS, a = from < -size[0] / 2 ? -99 : Math.round(from / 2) * 2, b = to > size[0] / 2 ? 99 : Math.round(to / 2) * 2, lift = Math.round(climb * size[0]);
    return (had[k] ??= {})[`${a} ${b} ${lift}`] ??= carve(k * 2 * Math.PI / WAYS, size, a === -99 && b === 99 ? paint : (u, v, z) => u < a || u > b ? null : paint(u, v, z), lined, lift);
  };
  return Object.assign(show, {size, paint});  // what it's carved from, for whoever builds it in 3D
}

// ---------- the train ----------

const WHITE = [226, 224, 216], ROOF = [176, 180, 194], RED = [196, 74, 60], DARK = [38, 38, 50], GLASS = [44, 56, 82];
export const WARM = [255, 206, 120, 1];
export const CAR = 25;
const coach = end => facing([CAR, 8.5, 10], (u, v, z) => {
  const t = end ? Math.max(0, (u * end - CAR / 2 + 9) / 9) : 0, tall = 9.5 - 4.5 * t * t, half = 4.2 - 1.6 * t * t;  // the ends of the train slope down
  if (z > tall || Math.abs(v) > half || Math.abs(u) > CAR / 2 - (end ? 0 : .3)) return null;
  if (z < 1) return DARK;
  if (z > tall - 1.2 && Math.abs(v) < half - 1.2 && t < .3) return ROOF;
  if (t > .82 && z < 3) return Math.abs(v) > .8 ? end > 0 ? [255, 240, 190, 1] : [255, 84, 66, 1] : DARK;
  if (t > .3 && z > 3) return GLASS;
  if (z === 2 || z === 3) return RED;
  if (z >= 5 && z <= 7) return ((u + 40) % 4) < 2.6 ? WARM : GLASS;
  return WHITE;
});
export const train = {front: coach(1), middle: coach(0), back: coach(-1)};

// ---------- cars on the street ----------

const auto = body => facing([9, 5, 5], (u, v, z) => {
  if (z > 2 && (u > 2 || u < -3.2 || Math.abs(v) > 2)) return null;
  if (z === 0) return Math.abs(u) > 2 && Math.abs(u) < 4 ? DARK : null;
  if (z === 3) return GLASS;
  if (z === 1 && u > 3.9 && Math.abs(v) > 1) return [255, 236, 180, 1];
  if (z === 1 && u < -3.9 && Math.abs(v) > 1) return [230, 80, 64, 1];
  return body;
});
export const autos = [[196, 84, 70], [214, 212, 204], [82, 128, 176], [226, 170, 74], [96, 160, 144]].map(auto);

// ---------- a station ----------

// `side` is where the track is: 1 or -1 across. Under the roof it's lit.
export const LONG = 58;
export const PLATFORM = [LONG, 13, 19], platform = side => (u, v, z) => {
  const a = Math.abs(u), b = v * side;
  if (z < 3) return z === 2 && b > 5 ? [214, 178, 92] : a > LONG / 2 - 1 && z < 2 ? null : [122, 124, 142];
  if (a < 21 && z >= 15 && b < 5.5) return z === 15 ? (b > 4 ? WARM : [58, 92, 92]) : z === 16 || Math.abs(b) < 3 && z === 17 ? [94, 168, 152] : null;
  if (z < 15 && b < -3 && b > -4.2 && [16, 5.5].some(p => Math.abs(a - p) < .8)) return DARK;
  if (a < 13 && b < -4.6 && b > -6 && z < 12) return z > 5 && z < 10 && (u + 40) % 5 < 3.4 ? WARM : [150, 92, 76];  // the back wall
  return null;
};
export const station = (turn, side) => carve(turn, PLATFORM, platform(side));

// ---------- the mouth of a tunnel ----------

// It faces `turn`, with a bank of grass and rock behind it that runs into the mountain. A `gate` is `up` higher than one for ordinary trains.
export const MOUTH = [23, 27, 21], gate = up => (u, v, z) => {
  const a = Math.abs(v), wall = 9 + up, arch = z < wall ? a < 5.8 : a * a + (z - wall) ** 2 < 34, ring = z < wall ? a < 7.8 : a * a + (z - wall) ** 2 < 62, top = 18 + up - Math.max(0, a - 8) * 1.6;
  if (u < 7) {
    const lump = Math.sin(u * .9 + v * .7) * 1.1 + Math.sin(u * .4 - v * 1.3), h = 19 + up + (u - 7) * .16 - (a / 13.4) ** 2.4 * (17 + up) + lump;
    if (z > h) return null;
    return z > h - 2.2 ? [58, 104, 58] : z > h - 4 && (Math.floor(u + v * 2) % 3) ? [46, 88, 50] : (Math.floor(u / 3) + Math.floor(z / 3)) % 3 ? [82, 82, 92] : [96, 96, 106];
  }
  if (z > top || a > 12) return null;
  if (arch) return u < 9 ? [16, 14, 22, 1] : null;
  if (z > top - 1.6) return [170, 162, 146];
  if (ring) return (Math.floor(Math.atan2(z - wall, v) * 4) + 40) % 2 ? [160, 152, 137] : [139, 131, 117];
  return z % 4 === 0 || (Math.floor(v) + (z >> 2) * 3) % 6 === 0 ? [96, 90, 82] : [121, 114, 103];
};
export const portal = gate(0), mouth = turn => carve(turn, MOUTH, portal);

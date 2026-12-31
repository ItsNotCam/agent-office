// The wheels that cities stand on: how large each is, what's at every spot of its deck, and how it's drawn from above. All in tiles from its middle.
import {pen, rgb, sheetOf} from '../../ground.js';

const {abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, PI} = Math, TAU = 2 * PI;

// ---------- how large ----------

// For so many chats: the plots on the ring, how far from the middle these are, and the plots of a second ring inside it. A wheel only grows when it's full.
const SIZES = [[1, 7, 6.6], [2, 8, 6.8], [3, 10, 8.2], [4, 11, 8.6], [6, 14, 9.6], [9, 18, 11.6], [12, 22, 14], [16, 24, 15.4, 14]];
export const grown = k => SIZES.findIndex(([most]) => k <= most) < 0 ? SIZES.length - 1 : SIZES.findIndex(([most]) => k <= most);
export const HUB = 2.3, HALL = 5.1, SPOKE = .62, GARDEN = 1.8;  // how far out the hub reaches, and the data center's platform, half as wide as a spoke, and as the platform under what hangs over the edge of a city's rings
const INNER = 6;  // from one ring of plots to the other
// Its measures: the edges of the deck, `road` the middle of the road on it, or null for a wheel too small for one.
export function measures(size) {
  const [, many, R, more = 0] = SIZES[size], last = more ? R - INNER : R, road = more ? R - INNER / 2 : R > 8 ? R - 3.15 : null;
  return {many, more, R, last, out: R + 2.2, in: more ? last - 2.3 : road ? road - .75 : R - 2.3, road, hub: HUB};
}
export const radius = c => c.key === null || c.size === undefined ? HALL : measures(c.size).out;

// ---------- what's where ----------

export const NONE = 0, DECK = 1, SEAM = 2, EDGE = 3, ROAD = 4, DASH = 5, HULL = 6, VENT = 7;
export const RING = 1, ARM = 2, CORE = 3, PLOT = 4, DOCK = 5;  // and which part of the wheel it's on
// `w` is {rings: [{out, in, road, R}], hub, plots: [[x, y]], docks: [[x, y, how far]]}: its rings from the middle out, and the docks as the way each is and how far
// out it reaches. Gives `at(x, y)`, which leaves what's there in `at.ink`, `at.part` and `at.ring`, and how far it is from the edge in `at.deep`.
export function deck({rings, hub, plots = [], docks = []}) {
  const near = new Map(), key = (i, j) => i * 4096 + j, last = rings.at(-1), rim = last?.out ?? hub;  // the plots by squares of two tiles
  for (const p of plots) for (let i = floor((p[0] - GARDEN) / 2); i <= (p[0] + GARDEN) / 2; i++) for (let j = floor((p[1] - GARDEN) / 2); j <= (p[1] + GARDEN) / 2; j++) near.has(key(i, j)) ? near.get(key(i, j)).push(p) : near.set(key(i, j), [p]);
  const at = (x, y) => {
    const r = hypot(x, y);
    let deep = -1, part = RING, ring = null, from = hub;  // `from` is how far out the ring before this one goes
    for (const q of rings) {
      const d = min(q.out - r, r - q.in);
      if (d > deep) deep = d, ring = q;
      if (r > from - .4 && r < q.in + .4) { const e = SPOKE - min(abs(x), abs(y)); if (e > deep) deep = e, part = ARM, ring = q; }
      from = q.out;
    }
    if (hub - r > 0) deep = hub - r, part = CORE;
    if (part !== CORE) for (const [px, py] of near.get(key(floor(x / 2), floor(y / 2))) ?? []) { const d = GARDEN - max(abs(x - px), abs(y - py)); if (d > deep) deep = d, part = PLOT, ring ??= last; }
    if (r > rim - .5) for (const [u, v, far] of docks) { const d = min(.5 - abs(x * v - y * u), far - x * u - y * v); if (x * u + y * v > 0 && d > deep) deep = d, part = DOCK; }
    at.deep = deep, at.part = part, at.ring = ring;
    if (deep < 0) return at.ink = NONE;
    if (part === CORE) return at.ink = deep < .16 ? EDGE : hub > 3 && abs(r - hub + .9) < .07 ? VENT : HULL;
    if (deep < .15) return at.ink = EDGE;
    if (part === ARM) return at.ink = deep > SPOKE - .06 && max(abs(x), abs(y)) % 1.2 < .6 ? DASH : DECK;
    if (part === RING) {
      const {road, out} = ring, turn = atan2(y, x) / TAU + .5;
      if (road !== null && abs(r - road) < .46) return at.ink = abs(r - road) < .07 && turn * floor(road * 5) % 1 < .5 ? DASH : ROAD;
      const s = turn * round(out * 1.7) % 1;
      if (min(s, 1 - s) * TAU * r / round(out * 1.7) < .045) return at.ink = SEAM;
    }
    return at.ink = DECK;
  };
  return at;
}
export const plain = size => { if (size === undefined) return {rings: [], hub: HALL}; const m = measures(size); return {rings: [m], hub: HUB}; };

// ---------- its sides ----------

export const TALL = {[RING]: 19, [ARM]: 8, [CORE]: 19, [PLOT]: 19, [DOCK]: 5};  // pixels
const list = all => all.map(rgb), CREAM = list([0xffefcf, 0xe6cba8, 0xc4a48f, 0x94777c, 0x5a475f]), GREY = list([0xa3a5b6, 0x6f7186, 0x5a5c72, 0x45465c, 0x2f3045]);
const GLOW = list([0xffd67a, 0xf7ae4a, 0xe0843a]), SHUT = list([0x3b3f63, 0x34375a, 0x2d2f4e]);
const some = (a, b) => { const v = sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - floor(v); };
// The colour of the wall under a spot of the edge, `k` pixels down, where `x, y` is that spot. Its windows are lit where somebody is `awake`. `at.lamp` says whether it's one.
export function wall({thick = 1}, {part, ring}, x, y, k, awake, tell) {
  k = floor(k / thick);
  const core = part === CORE, all = core ? GREY : CREAM, high = TALL[part], r = hypot(x, y), inside = part === RING && r < (ring.in + ring.out) / 2 || part === PLOT && !!ring && r < ring.R, side = (x - y) / (r || 1) / 1.42;  // -1 at the left end, 1 at the right
  tell.lamp = false;
  if (k <= 1) return all[inside ? 1 : 0];
  if (k >= high - 1) return all[4];
  const shade = inside ? 3 : side < -.25 ? 1 : side < .5 ? 2 : 3, tall = part === RING || part === PLOT || core;
  if (tall && k >= 5 && k <= 11) {
    const s = part === PLOT ? ((x - y) * 1.6 + 400) / thick : (atan2(y, x) + PI) * r * 1.9 / thick, n = floor(s), f = s - n;
    if (f < .7) {
      if (inside && n % 3 === 0) return all[shade];
      tell.lamp = awake && some(n, inside ? 2 : 1) > .16;
      return tell.lamp ? GLOW[k < 7 ? 0 : k < 11 ? 1 : 2] : SHUT[k < 7 ? 2 : 1];
    }
    return all[min(4, shade + 1)];
  }
  if (k === 14 && tall) return all[min(4, shade + 1)];
  return all[shade];
}
const SPIKE = 30;
// Goes through every dot that shows a wheel from above, or only its columns `from` to `to`, `each(i, j, what, where)`, counted from its middle: first the ink of a spot of the deck, or 0 and then the colour of a wall.
export function drawn(w, awake, each, from = -reach(w)[0], to = -from) {
  const at = deck(w), high = reach(w)[1], thick = w.thick ?? 1, tell = {lamp: false}, last = {part: 0, ring: null};
  for (let i = from; i <= to; i++) {
    let since = 99, lx = 0, ly = 0;
    for (let j = -high; j <= high + below(w); j++) {
      const a = (i + .5) / 16, b = (j + .5) / 8, x = (a + b) / 2, y = (b - a) / 2, ink = j <= high ? at(x, y) : NONE;
      if (ink) { since = 0, lx = x, ly = y, last.part = at.part, last.ring = at.ring, each(i, j, ink, null, false); continue; }
      since++;
      if (last.part && since <= TALL[last.part] * thick) { const c = wall(w, last, lx, ly, since, awake, tell); each(i, j, 0, c, tell.lamp); continue; }
      const down = j - w.hub * 11.3 - 12 * thick, thin = down < 0 ? 0 : (1 - down / SPIKE / thick) * 9 * thick - (down % 9 < 2 ? 0 : 1.4);  // what hangs under the hub
      if (thin > 0 && abs(i) < thin) each(i, j, 0, i < -thin * .3 ? GREY[1] : i < thin * .4 ? GREY[2] : GREY[3], false);
      else each(i, j, 0, null, false);
    }
  }
}
export const reach = w => { const far = max(w.rings.at(-1)?.out ?? w.hub, ...(w.docks ?? []).map(d => d[2]), ...(w.plots ?? []).map(([x, y]) => hypot(x, y) + GARDEN)) + .8; return [ceil(far * 22.7), ceil(far * 11.4)]; };
export const below = w => (SPIKE + 18) * (w.thick ?? 1);  // and how far down from that what's under it goes

// Its windows alone, for the night.
export function lamps(w) {
  const [wide, high] = reach(w), W = 2 * wide + 2, H = 2 * high + below(w) + 2, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H);
  drawn(w, true, (i, j, ink, colour, lamp) => { if (lamp) image.data.set([...colour, 255], ((j + high) * W + i + wide) * 4); });
  c.putImageData(image, 0, 0);
  return {img, ax: wide, ay: high};
}

// All of it in one colour, to cut out of what passes behind it. That takes a while, so every call does a few of its columns, and gives null until it's finished.
const cut = new WeakMap(), AT_ONCE = 2e4;  // dots
export function outline(w) {
  const [wide, high] = reach(w), H = 2 * high + below(w) + 1, o = cut.get(w) ?? {img: sheetOf(2 * wide + 1, H), ax: wide, ay: high, next: -wide};
  cut.set(w, o);
  if (o.next > wide) return o;
  const from = o.next, to = min(wide, from + ceil(AT_ONCE / H) - 1), c = pen(o.img), W = to - from + 1, image = c.createImageData(W, H);
  drawn(w, false, (i, j, ink, colour) => { if (ink || colour) image.data[((j + high) * W + i - from) * 4 + 3] = 255; }, from, to);
  c.putImageData(image, from + wide, 0);
  o.next = to + 1;
  return o.next > wide ? o : null;
}

// ---------- the plan of a city ----------

// Its plots stand evenly round the ring. The first is the hub, for its own data center: towns.js takes the one that's furthest to the front of the first five, so
// the next four are behind it, and a wheel with few plots is turned so that there are as many. After that each comes as far from the others as there's room, so that the tall ones are spread out.
export function plan(key, r, LOTS, size = 0) {
  const m = measures(size), luck = r(), turn = size < 2 ? PI * 1.25 + PI / m.many + (luck - .5) * .3 : luck * TAU, spots = [];
  for (const [many, far] of [[m.many, m.R], [m.more, m.last]]) for (let k = 0; k < many; k++) { const a = turn + (k + (far === m.R ? 0 : .5)) / many * TAU; spots.push([cos(a) * far, sin(a) * far]); }
  const lots = [[0, 0]], left = spots.map(([x, y]) => [round(x * 8) / 8, round(y * 8) / 8]);
  while (left.length && lots.length < LOTS) {
    const fits = lots.length < 5 && left.some(([x, y]) => x + y < 0) ? left.filter(([x, y]) => x + y < 0) : left;
    const room = p => lots.length === 1 ? hypot(p[0] + 4, p[1] + 4) * -1 : min(...lots.slice(1).map(q => hypot(p[0] - q[0], p[1] - q[1])));
    const best = fits.reduce((p, q) => room(q) > room(p) + .01 ? q : p);
    lots.push(best), left.splice(left.indexOf(best), 1);
  }
  // Carts go round on the road: there and back over one half of it, and over the other. A small wheel has none.
  const half = from => m.road === null ? [[0, 0], [.2, 0]] : Array.from({length: 1 + ceil(PI * m.road / .16)}, (_, k, n = ceil(PI * m.road / .16)) => [cos(from + k / n * PI) * m.road, sin(from + k / n * PI) * m.road]);
  const ring = m.road === null ? [[0, 0], [.2, 0]] : Array.from({length: 1 + ceil(TAU * m.road / .16)}, (_, k, n = ceil(TAU * m.road / .16)) => [cos(k / n * TAU) * m.road, sin(k / n * TAU) * m.road]);
  return {streets: [half(turn), half(turn + PI), ring], lots, ext: m.out, up: 100};
}

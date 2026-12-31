// What stands out in the desert: mesas and buttes of banded rock, a pyramid, an arch, ruins, oases with their tents, and the little that grows.
// The big things are painted here, dot by dot. The small ones are sprites, see pixel/desert.py.
import {BAYER, STAGE, pen, rgb, rng, sheetOf} from '../../ground.js';

// ---------- where the big things are ----------

// Finds room for them all. A thing that stands up is `wide` and `high` dots, each two by two, and may hide nothing anyone built.
export function places({W, H, tile, at, edge, field}, {clear, wet, rails}) {
  const r = rng('desert places'), taken = [], area = W * H / 1e6;
  const free = (x, y, room) => taken.every(([u, v, d]) => Math.hypot(x - u, y - v) > d + room);
  const roomy = (u, v, wide, high) => {
    for (let b = v + 14; b > v - high * 2 - 8; b -= 12) for (let a = u - wide - 10; a <= u + wide + 10; a += 12) {
      if (field(clear, a, b) < 2.7 || field(rails, a, b) < 2.4 || field(wet, a, b) < 2.2) return false;
    }
    return true;
  };
  // Tries spots until `many` are found that `ok` allows.
  const seek = (many, ok, tries = 700) => {
    const out = [];
    for (let n = 0; n < tries && out.length < many; n++) {
      const u = r() * W, v = r() * H, [x, y] = tile(u, v), found = ok(u, v, x, y);
      if (found) out.push({u: Math.round(u), v: Math.round(v), x, y, ...found});
    }
    return out;
  };
  const flat = (many, size, least, edged) => seek(many, (u, v, x, y) => {
    const room = size();
    if (edge(u, v) < edged || field(clear, u, v) < room * least || field(wet, u, v) < room + 2.6 || !free(x, y, room)) return null;
    taken.push([x, y, room]);
    return {r: room};
  });
  const standing = (many, shape, edged = .12) => seek(many, (u, v, x, y) => {
    const {wide, high, ...more} = shape();
    if (edge(u, v - high) < edged || !roomy(u, v, wide, high) || !free(x, y, wide / 19)) return null;
    taken.push([x, y, wide / 19]);
    return {wide, high, seed: `rock ${taken.length}`, ...more};
  });
  const pick = (a, b) => Math.round(a + r() * (b - a));

  const pyramids = standing(1, () => ({wide: 76, high: 44}), .55), oases = flat(Math.round(2 + area * .45), () => 2.3 + r() * 1.2, 1.55, .5);
  const pans = flat(Math.round(1 + area * .3), () => 3.6 + r() * 3.4, 1.15, .35);
  const small = standing(pyramids.length, () => ({wide: 40, high: 24}), .5);
  const mesas = standing(Math.round(3 + area * 1.1), () => ({wide: pick(62, 104), high: pick(40, 58)}));
  const arches = standing(1, () => ({wide: 46, high: 36}), .5), ruins = standing(Math.round(1 + area * .4), () => ({wide: pick(30, 42), high: 24}), .4);
  const buttes = standing(Math.round(6 + area * 2.6), () => ({wide: pick(18, 34), high: pick(28, 46)}));
  return {pans, oases, mesas: [...mesas, ...buttes], pyramids: [...pyramids, ...small], arches, ruins};
}

// ---------- painting them ----------

const INK = rgb(0x17151f), SHADOW = rgb(0x3a1c24);
const hex = list => list.map(rgb);
// A picture of so many dots, each two by two, what sets one of them, and the dark line round whatever's solid. `f` fades it into the dark of the map's edge.
function easel(W, H, f) {
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] === 255;
  const put = (x, y, ink, alpha = 255) => {
    x = Math.round(x), y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = (y * W + x) * 4;
    for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k + 3] = alpha;
  };
  const done = () => {
    const edges = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edges.push([x, y]);
    for (const [x, y] of edges) put(x, y, INK, 235);
    c.putImageData(image, 0, 0);
    const out = sheetOf(W * 2, H * 2), k = pen(out);
    k.imageSmoothingEnabled = false;
    k.drawImage(small, 0, 0, W * 2, H * 2);
    return out;
  };
  return {put, solid, done};
}
const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// The shadow a thing throws on the sand, to its right.
function shadow(put, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d < 1 - dither(x, y) * .25) put(x, y, SHADOW, 105);
  }
}

export const MESA = hex([0x45202a, 0x652a2b, 0x86362c, 0xa54731, 0xc05f39, 0xd88150, 0xeca865]);
const TOPS = hex([0xa9683f, 0xbd7c4a, 0xd09358, 0x7f7c42]), TALUS = hex([0x63302a, 0x7f3e2f, 0x9a5036, 0xb36642, 0xc67d4f]);
const STRATA = [6, 4, 5, 3, 4, 2, 3, 4, 5, 3, 2, 3, 1, 2, 1];  // down a cliff, band by band

// A flat-topped hill of red rock: sheer walls in columns, banded, on a skirt of its own rubble.
// `seed` is its name, or dice that are rolling already. A `centred` one has its middle in the middle of the picture, for over a tunnel.
export function mesa(seed, wide, high, f, centred = false) {
  const r = typeof seed === 'function' ? seed : rng(seed), W = wide + (centred ? 8 : 30), H = high + 16, {put, done} = easel(W, H, f), mid = centred ? W / 2 : Math.round(wide / 2) + 3, base = H - (centred ? 9 : 10);
  const butte = wide < 40, deep = Math.max(3, Math.round(wide * .085)), tw = wide * (butte ? .25 + r() * .06 : .33 + r() * .07), bw = wide / 2;
  const skirt = Math.round(high * (butte ? .3 : .28) + r() * 4), top = base - high + deep * 2, lean = r() * 6;
  const notch = [], rib = [], seam = [];
  for (let x = 0, n = 0; x < W; x++) { if (r() < .16) n = Math.floor(r() * 4) - 1; notch.push(n); }
  for (let x = 0; x < W;) { const w = 2 + Math.floor(r() * (butte ? 4 : 7)), tone = r(); for (let k = 0; k < w && x < W; k++, x++) rib.push(tone), seam.push(k === 0 ? 1 : k === 1 ? .5 : 0); }
  const band = Math.max(2, Math.round(high / 17));
  if (!centred) shadow(put, mid + bw * .62, base - 2, bw * .92, deep * 1.25);
  for (let x = 0; x < W; x++) {
    const t = (x - mid) / bw, u = (x - mid) / tw;
    if (Math.abs(t) <= 1) {  // the skirt
      const up = Math.round(skirt * Math.min(1, (1 - Math.abs(t)) / (1 - tw / bw * .92)) ** 1.15 + Math.sin(x * .7 + lean) * 1.2), down = Math.round(deep * .9 * Math.sqrt(1 - t * t));
      for (let y = base - up; y <= base + down - 2; y++) {
        const fall = y - (base - skirt), gully = Math.sin((x - mid) / (fall + 9) * 17 + lean), g = dither(x, y);
        let tone = 2 + (t < -.25 ? 1 : t > .4 ? -1 : 0) + (gully > .55 ? 1 : gully < -.72 ? -1 : 0) + (y > base + down - 4 ? -1 : 0);
        if (r() < .035) tone = tone > 2 ? 0 : 4;  // a fallen block
        put(x, y, TALUS[Math.max(0, Math.min(4, Math.round(tone + (g - .5) * .5)))]);
      }
    }
    if (Math.abs(u) > 1.04) continue;
    const arc = Math.sqrt(Math.max(0, 1 - u * u)), front = top + Math.round(deep * arc) + notch[x], back = top - Math.round(deep * arc) + Math.round(notch[(x + 7) % W] * .5);
    const foot = base - skirt + Math.round(deep * arc * .55) + Math.round(Math.sin(x * 1.3 + lean));
    for (let y = front; y <= foot; y++) {  // the wall
      const n = Math.floor((y - front + Math.sin(x * .13 + lean) * 1.4) / band), ledge = (y - front) % (band * 4) === band * 4 - 1;
      let tone = STRATA[Math.max(0, Math.min(STRATA.length - 1, n))] + (u < -.42 ? 1 : u > .72 ? -2 : u > .28 ? -1 : 0) + (rib[x] > .7 ? 1 : rib[x] < .3 ? -1 : 0);
      if (seam[x] === 1 && y > front + 2) tone -= 2;
      else if (seam[x] === .5 && u < .3) tone += 1;
      if (ledge) tone -= 1;
      if (y === front + 1 && seam[x] !== 1) tone = Math.min(6, tone + 1);
      put(x, y, MESA[Math.max(0, Math.min(6, tone))]);
    }
    if (Math.abs(u) <= 1) for (let y = back; y < front; y++) {  // its flat top
      const g = dither(x, y), speck = r();
      put(x, y, TOPS[speck > .955 ? 3 : y >= front - 1 ? 2 : u + (y - top) / deep * .4 + (g - .5) * .5 < -.2 ? 2 : u > .45 ? 0 : 1]);
    }
  }
  return done();
}

const PALE = hex([0x7a4630, 0x99593a, 0xb67347, 0xcd8f55, 0xe2ab68, 0xf2c77e]), GOLD = hex([0xe0a838, 0xffdc70]);
// A pyramid: a lit face and a shaded one, course on course of stone, and a gilded point.
export function pyramid(seed, wide, high, f) {
  const r = rng(seed), W = wide + 34, H = high + Math.round(wide / 4) + 14, {put, done} = easel(W, H, f), mid = Math.round(wide / 2) + 3, base = H - 10, half = wide / 2;
  const A = [mid, base - Math.round(wide / 4) - high], L = [mid - half, base - wide / 4], F = [mid, base], R = [mid + half, base - wide / 4];
  shadow(put, mid + half * .7, base - wide / 8, half * .9, wide / 9);
  const courses = Math.max(8, Math.round(high / 3.4));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    for (const [P, Q, lit] of [[L, F, 1], [F, R, 0]]) {
      const det = (P[1] - Q[1]) * (A[0] - Q[0]) + (Q[0] - P[0]) * (A[1] - Q[1]), a = ((P[1] - Q[1]) * (x - Q[0]) + (Q[0] - P[0]) * (y - Q[1])) / det, p = ((Q[1] - A[1]) * (x - Q[0]) + (A[0] - Q[0]) * (y - Q[1])) / det;
      if (a < -.01 || p < -.01 || 1 - a - p < -.01) continue;
      const n = a * courses, joint = n % 1 < .22, block = Math.floor((x + Math.floor(n) * 5) / 6);
      if (a > .88) { put(x, y, GOLD[lit]); continue; }
      let tone = lit ? 4 : 2;
      if (joint) tone -= 1;
      else if (lit && n % 1 > .7) tone += 1;
      if (((block * 7 + Math.floor(n) * 13) % 11) === 0) tone -= 1;
      if ((x + Math.floor(n) * 5) % 6 === 0 && !joint && r() < .55) tone -= 1;
      put(x, y, PALE[Math.max(0, Math.min(5, tone))]);
    }
  }
  for (let x = mid - half - 2; x <= mid + half + 2; x++) {  // sand drifted against its foot
    const t = Math.abs(x - mid) / (half + 2), edge = base - (x < mid ? mid - x : x - mid) / 2, rise = Math.round(3.4 * (1 - t * t) * (.6 + Math.sin(x * .23) * .4));
    for (let y = Math.round(edge - rise); y <= edge + 1; y++) put(x, y, PALE[x < mid ? y === Math.round(edge - rise) ? 5 : 4 : 2]);
  }
  return done();
}

// An arch of rock that the wind has cut through.
export function arch(seed, wide, high, f) {
  const r = rng(seed), W = wide + 24, H = high + 14, {put, done} = easel(W, H, f), mid = Math.round(wide / 2) + 3, base = H - 9, half = wide / 2, lean = r() * 6;
  shadow(put, mid + half * .75, base - 1, half * .7, 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - mid) / half, up = (base - y) / high, jag = Math.sin(y * .55 + x * .21 + lean) * .045 + Math.sin(x * .9 + y * 1.3) * .02;
    const out = (u / (1 + jag)) ** 4 + (Math.max(0, up) / (1 + jag)) ** 2.4, hole = ((u + .06) / (.56 - jag)) ** 2 + (Math.max(0, up) / (.66 + jag)) ** 2;
    if (up < -.04 - .04 * (1 - u * u) || out > 1 || hole < 1) continue;
    const band = Math.floor((y + Math.sin(x * .17 + lean) * 1.5) / 2.6);
    let tone = STRATA[((band % STRATA.length) + STRATA.length) % STRATA.length] + (u < -.55 ? 1 : u > .45 ? -1 : 0);
    if (hole < 1.3 && u > 0) tone += 1;
    else if (hole < 1.3) tone -= 2;  // the inside of the arch
    if ((x * 3 + Math.round(Math.sin(y * .3) * 2)) % 11 === 0) tone -= 1;
    put(x, y, MESA[Math.max(0, Math.min(6, tone))]);
  }
  return done();
}

const COLUMN = hex([0x6d3f2e, 0x945c3c, 0xba8052, 0xd7a36a, 0xeac28a]);
// What's left of a temple: columns, some with the stone across still on them, a broken wall, and sand up to their knees.
export function ruins(seed, wide, high, f) {
  const r = rng(seed), W = wide + 20, H = high + 18, {put, done} = easel(W, H, f), base = H - 9;
  const column = (x, y, tall, capital) => {
    for (let dy = 0; dy <= tall; dy++) for (let dx = -2; dx <= 2; dx++) put(x + dx, y - dy, COLUMN[dx === -2 ? 3 : dx === -1 ? 4 : dx === 0 ? 3 : dx === 1 ? 2 : 1].map(v => v * (dy % 4 === 0 ? .82 : 1)));
    if (capital) for (let dx = -3; dx <= 3; dx++) put(x + dx, y - tall - 1, COLUMN[dx < 0 ? 4 : 2]), put(x + dx, y - tall - 2, COLUMN[dx < 1 ? 3 : 1]);
  };
  shadow(put, W * .62, base - 2, wide * .42, 4);
  const n = Math.max(3, Math.floor(wide / 9)), step = wide / n, full = high - 6;
  for (let k = 0; k < n; k++) {
    const x = 5 + k * step, y = base - 8 + k * 2.2, whole = k < 2;
    column(x, y, whole ? full : Math.round(5 + r() * full * .55), whole || r() < .3);
  }
  for (let x = 2; x <= 8 + step; x++) for (let dy = 0; dy < 3; dy++) put(x, base - 8 + (x - 5) / step * 2.2 - full - 5 + dy, COLUMN[dy === 0 ? 4 : dy === 1 ? 2 : 1]);  // the stone across the two that stand
  for (let k = 0; k < 2; k++) {  // drums that fell
    const x = wide * (.35 + .4 * r()), y = base + 1 + r() * 2;
    for (let dx = -3; dx <= 3; dx++) for (let dy = -2; dy <= 1; dy++) if (Math.abs(dx) < 3 || Math.abs(dy) < 2) put(x + dx, y + dy, COLUMN[dy < -1 ? 4 : dx < 0 ? 3 : 1]);
  }
  for (let x = 1; x < W - 2; x++) {  // sand
    const rise = Math.round(2.2 + Math.sin(x * .31) * 1.3 + Math.sin(x * .11 + 2) * 1.4);
    for (let y = base + 3 - rise; y <= base + 3; y++) if (Math.abs(x - W * .48) < wide * .52 - (y - base) * 2) put(x, y, PALE[y === base + 3 - rise ? 5 : x > W * .6 ? 3 : 4]);
  }
  return done();
}

const PAINT = {mesa, pyramid, arch, ruins};

// ---------- everything that stands out there ----------

// Like `scatter` in paint.js: [u, v, sprite or picture, height] for all of it. `plain` asks for what it's made of, for who builds it in 3D.
export function* wilds(land, hidden, plain) {
  const {W, H, tile, at, edge, field, rise, pond, green, clear, wet, sunk, pans, oases, mesas, pyramids, arches, ruins: fallen} = land, r = rng('desert growth'), all = [];
  const put = (u, v, what, down = 0) => {
    const z = field(rise, u, v) - down;
    if (!hidden(u, v, Math.round(v - z) - 2)) all.push([u, v, what, z]);
  };
  for (let py = 0; py < H; py += 11) for (let px = 0; px < W; px += 19) {
    const u = px + r() * 19, v = py + r() * 11, luck = r(), k = r();
    if (field(clear, u, v) < 1.2 || edge(u, v) < .1) continue;
    const deep = field(pond, u, v), g = field(green, u, v), palm = `dz-palm-${Math.floor(k * 3)}`, stone = `dz-boulder-${Math.floor(k * 2)}`, tuft = `dz-tuft-${Math.floor(k * 2)}`;
    if (deep > 0) { if (deep > .45 && deep < 1.1 && luck < .42) put(u, v, k < .75 ? palm : 'dz-shrub', sunk); }
    else if (deep > -1.3) { if (luck < .1) put(u, v, stone); }
    else if (g >= 3.7) continue;
    else if (g >= 2.2) { if (luck < .72) put(u, v, luck < .5 ? palm : 'dz-shrub'); }
    else if (g >= 1.15) { if (luck < .035) put(u, v, `dz-acacia-${Math.floor(k * 2)}`); else if (luck < .06) put(u, v, 'dz-shrub'); else if (luck < .17) put(u, v, tuft); else if (luck < .185) put(u, v, 'dz-agave'); }
    else if (g <= -2.3) { if (luck < .004) put(u, v, 'dz-bones'); }
    else if (g <= -.85) { if (luck < .09) put(u, v, stone); else if (luck < .15) put(u, v, tuft); else if (luck < .166) put(u, v, 'dz-cactus'); else if (luck < .174) put(u, v, 'dz-shrub'); }
    else if (luck < .016) put(u, v, tuft);
    else if (luck < .0168) put(u, v, 'dz-bones');
  }
  yield;
  for (const o of oases) {  // palms close round the water, tents, a well, and camels lying by them
    for (let n = 0; n < 22; n++) {
      const a = r() * 6.29, d = o.r * (.52 + r() * .4), [u, v] = at(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d);
      put(u, v, `dz-palm-${Math.floor(r() * 3)}`);
    }
    const camp = r() * 6.29;
    for (const [turn, far, what] of [[0, 1.2, `dz-tent-${Math.floor(r() * 3)}`], [.55, 1.32, `dz-tent-${Math.floor(r() * 3)}`], [1.15, 1.18, `dz-tent-${Math.floor(r() * 3)}`], [-.5, 1.05, 'dz-well'], [.85, .95, 'dz-lying-0'], [1.5, 1.05, 'dz-lying-1']]) {
      const [u, v] = at(o.x + Math.cos(camp + turn) * o.r * far, o.y + Math.sin(camp + turn) * o.r * far);
      put(u, v, what);
    }
  }
  const big = [...mesas.map(p => ({...p, kind: 'mesa'})), ...pyramids.map(p => ({...p, kind: 'pyramid'})), ...arches.map(p => ({...p, kind: 'arch'})), ...fallen.map(p => ({...p, kind: 'ruins'}))];
  for (const p of big) {
    const {u, v, kind, wide, high, seed} = p;
    if (plain) { all.push([u, v, {...p, width: wide}, field(rise, u, v)]); continue; }
    const img = PAINT[kind](seed, wide, high, edge(u, v - high));
    all.push([u, v, Object.assign(img, {wide, high}), field(rise, u, v)]);
    yield;
  }
  return all;
}

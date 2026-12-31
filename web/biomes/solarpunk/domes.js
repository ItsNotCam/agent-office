// The domes: how large each one is, where its gates are, and pictures of its glass, its ribs and its wall. A dome is half of a flattened ball that stands on a wall.
import {BAYER, rgb, sheetOf, pen} from '../../ground.js';

export const WALL = 15, RIBS = 16, OVER = 1.4142136 * 16;  // how high the wall is over the garden, in pixels, how many ribs there are, and how many pixels a tile is across the page
const SLANT = OVER / 2, ROOF = 50;  // and how many down it, and room for what stands on a building's top floor
const CENTER = 5.7;  // how far out the wall of the data center is, which the railway passes 6 tiles from

// Where a city's wall is: round all its houses, its gardens and its stretch of the railway. `line` is the railway.
export function round([x, y, r, level], n, all, stops) {
  if (n === all.length - 1) return {x, y, R: CENTER, ext: 2.9, level, center: true};
  const ext = r - 3, by = stops.filter(s => Math.hypot(s.x - x, s.y - y) < ext + 8).map(s => Math.hypot(s.x - x, s.y - y) + 2.7);
  return {x, y, R: Math.max(ext + 5.4, ...by), ext, level, center: false};
}
// The same for a map: every dome with how high its glass is over the wall, so that it clears all its buildings, and its gates, `{a, x, y, z, way}`: where round
// the wall each is, how high the track runs there, and which way it goes.
const known = new WeakMap();
export function domes(land) {
  const key = land.domes;
  if (!key) return [];
  if (known.has(key)) return known.get(key);
  const {line, run, lots} = land, N = line.length, all = key.map(d => {
    let high = d.R * 11.6;
    for (const q of lots) {
      const out = Math.hypot(q.x + 1.5 - d.x, q.y + 1.5 - d.y) + 1;
      if (out < d.R - .6) high = Math.max(high, (q.up + ROOF - WALL) / Math.sqrt(1 - (out / d.R) ** 2));
    }
    const gates = [];
    for (let n = 0; n < N; n++) {
      const [x, y] = line[n], [u, v] = line[(n + 1) % N], a = Math.hypot(x - d.x, y - d.y) - d.R, b = Math.hypot(u - d.x, v - d.y) - d.R;
      if (a * b > 0 || a === b) continue;
      const f = a / (a - b), way = Math.atan2(v - y, u - x), near = [];
      for (let k = -110; k <= 110; k++) near.push([line[(n + k + N) % N], line[(n + k + 1 + N) % N], run[(n + k + N) % N]]);  // the deck close to it, piece by piece
      gates.push({a: Math.atan2(y + (v - y) * f - d.y, x + (u - x) * f - d.x), x: x + (u - x) * f, y: y + (v - y) * f, z: run[n], way, n, near});
    }
    return {...d, high: Math.round(high), gates};
  });
  known.set(key, all);
  return all;
}
// How far a spot is inside the nearest dome, in tiles, or below 0 outside.
export const within = all => (x, y) => { let d = -99; for (const q of all) d = Math.max(d, q.R - Math.hypot(x - q.x, y - q.y)); return d; };

// ---------- pictures ----------

const CAST = ['#3a393f', '#535258', '#706e73', '#8e8c8f', '#adaaaa', '#cdc9c4'].map(h => rgb(parseInt(h.slice(1), 16)));
const STEEL = [[52, 58, 70], [92, 102, 116], [150, 164, 176]], GOLD = [0xcf, 0x9a, 0x2e], STRIP = [255, 224, 138], MARBLE = [[250, 249, 247], [210, 213, 221]];
export const ribAt = k => (k + .5) / RIBS * 2 * Math.PI;

function easel(w, h) {
  const img = sheetOf(w, h), c = pen(img), image = c.createImageData(w, h), d = image.data;
  return {
    img, w, h,
    data: new Uint32Array(d.buffer),
    put(x, y, ink, a = 255) {
      x = Math.round(x), y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = (y * w + x) * 4;
      d[k] = ink[0], d[k + 1] = ink[1], d[k + 2] = ink[2], d[k + 3] = a;
    },
    dot(k, ink, a) { d[k] = ink[0], d[k + 1] = ink[1], d[k + 2] = ink[2], d[k + 3] = a; },  // the same for whoever knows where in `d` it is
    done() { c.putImageData(image, 0, 0); return img; },
  };
}
// The spot on the page of a point of the glass, from the middle of the city at the foot of its glass: `t` is how far up it is as an angle, and `a` where round it.
const onGlass = ({R, high}, a, t) => { const r = R * Math.cos(t); return [(Math.cos(a) - Math.sin(a)) * r * 16, (Math.cos(a) + Math.sin(a)) * r * 8 - high * Math.sin(t)]; };
// Whether that's on the side we see from outside. The rest we see from within, through the glass.
const front = ({R, high}, a, t) => (Math.cos(a) + Math.sin(a)) / Math.SQRT2 * Math.cos(t) / R + Math.sin(t) / high * SLANT > 0;

// How near a point of the glass is to its outline: 1 there, and 0 where we look straight in. The steel fades away by it, so that nothing runs across the offices.
function rim({R, high}, a, t) {
  const u = Math.cos(t) * Math.cos(a) / R, v = Math.cos(t) * Math.sin(a) / R, w = Math.sin(t) / high * 16;
  return Math.max(0, Math.min(1, (.62 - ((u + v) * .612 + w * .5) / Math.hypot(u, v, w)) / .3));
}
// The outline of a dome with its wall, as spots on the page round the middle of the city: the smallest shape round all of it.
export function outline({R, high, wall: tall = WALL}) {
  const all = [];
  for (let k = 0; k < 96; k++) {
    const a = k / 96 * 2 * Math.PI, [x, y] = onGlass({R, high}, a, 0);
    all.push([x, y]);
    for (let n = 0; n < 14; n++) { const [u, v] = onGlass({R, high}, a, n / 13 * Math.PI / 2); all.push([u, v - tall]); }
  }
  all.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) <= (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0])) out.pop(); out.push(p); } return out.slice(0, -1); };
  return [...half(all), ...half(all.reverse())];
}
// The glass in front, `{img, ax, ay}`: hardly there in the middle, thicker where it curves away, with the sun on its shoulder and ribs of steel that meet at a
// round hub. At night it's full of the light of the city, and there's a lamp wherever a rib crosses a ring.
export function glass(dome, faint = false) {
  const {img, lit, ax, ay} = pane(dome, faint);
  return faint ? {img, ax, ay} : shining({img, lit, ax, ay, whole: true});  // a city is always seen by day
}
// A picture in the light of the hour, made on the graphics card and kept until that changes: hour => picture.
export function tinted(img) {
  let shade = null, stamp;
  return hour => {
    if (!hour) return img;
    if (stamp === hour.stamp) return shade;
    const w = img.width, h = img.height, k = (shade ??= sheetOf(w, h)).getContext('2d'), light = hour.light.slice(0, 3), put = how => { k.globalCompositeOperation = how, k.drawImage(img, 0, 0); };
    k.clearRect(0, 0, w, h), put('source-over');
    k.globalCompositeOperation = 'multiply', k.fillStyle = `rgb(${light.map(n => Math.round(n * 255))})`, k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'lighter', k.fillStyle = `rgb(${light.map((n, q) => Math.round([21, 17, 29][q] * (1 - n)))})`, k.fillRect(0, 0, w, h);  // nothing gets darker than the stage
    put('destination-in'), k.globalCompositeOperation = 'source-over', stamp = hour.stamp;
    return shade;
  };
}
// How far the lamps are on, from 0 to 1.
export const lamps = hour => hour ? Math.max(0, Math.min(1, (hour.light[3] - .1) / .4)) : 0;
// Makes a picture draw itself in the light of the hour: `lit` is what its lights add to it, or all of it with its lights on if that's
// `whole`. The framework tints such pictures dot by dot, and there are hundreds of these, some as large as a city.
export function shining(art) {
  const shade = art.img && tinted(art.img);
  return {...art, draw(c, scene, hour) {
    const {img, lit, whole, ax, ay} = art, [l, t, r, b] = scene.part, u = scene.snap(scene.left + (this.x - this.y) * 16 - ax, true), v = scene.snap(scene.top + (this.x + this.y) * 8 - (this.z ?? 0) - ay, true), {width: w, height: h} = img ?? lit;
    if (u > r || v > b || u + w < l || v + h < t) return;
    const on = lamps(hour), had = c.globalAlpha;
    if (img && !(whole && on === 1)) c.globalAlpha = had * (whole ? 1 - on : 1), c.drawImage(shade(hour), u, v);
    if (on && lit) c.globalAlpha = had * on, c.drawImage(lit, u, v);
    c.globalAlpha = had;
  }};
}
const WARM = [255, 200, 116], CLEAR = [206, 236, 238], SUN = [[255, 250, 226], [255, 246, 214], [250, 244, 220]], STREAK = [250, 250, 240];
// By day, and unless it's `faint` also as it is at night, with its lamps on. Both are drawn at once, as where the glass is takes the longest to work out.
function pane(dome, faint) {
  const {R, high} = dome, wide = Math.ceil(R * OVER) + 3, up = Math.ceil(Math.hypot(R * SLANT, high)) + 12, down = Math.ceil(R * SLANT) + 3, W = 2 * wide, H = up + down;
  const day = easel(W, H), night = faint ? null : easel(W, H), put = (x, y, ink, a) => { day.put(x, y, ink, a), night?.put(x, y, ink, a); };
  const k = R * R / high / high, A = 1 + k * SLANT * SLANT, root = Math.sqrt(A), RR = R * R, thin = faint ? .55 : .8;
  for (let j = 0; j < H; j++) {
    const sy = j + .5 - up, B = -k * SLANT * sy, BB = B * B, rest = k * sy * sy, reach = Math.sqrt(Math.max(0, BB / A - rest + RR)) * OVER;  // how far to either side there's glass in this row
    for (let i = Math.max(0, Math.floor(wide - reach) - 2), end = Math.min(W, Math.ceil(wide + reach) + 2); i < end; i++) {
      const p = (i + .5 - wide) / OVER, D = BB - A * (p * p + rest - RR);  // along the line of sight only how near a spot is, q, and how high it is change
      if (D < 0) continue;
      const far = Math.sqrt(D), q = (-B + far) / A, z = q * SLANT - sy;
      if (z < 0) continue;
      const nx = p / R, ny = q / R, nz = z / high, rim = Math.max(0, 1 - far / root / R / 1.02);  // 1 at its outline, about 0 where we look straight in
      const sun = -nx * .62 + ny * .1 + nz * .78, g = BAYER[(j & 3) * 4 + (i & 3)], low = Math.max(0, 1 - nz * 5), n = (j * W + i) * 4;
      if (night) night.dot(n, WARM, Math.round((30 + 124 * rim ** 2 + low * 62) / 8 + g) * 8);
      let a = 14 + 84 * rim ** 2.2 + low * 26, ink = CLEAR;
      if (sun > .975 + g * .02) a += 150, ink = SUN[0]; else if (sun > .945 + g * .03) a += 74, ink = SUN[1]; else if (sun > .87 + g * .06) a += 30, ink = SUN[2];
      const streak = Math.abs(nx * .8 + nz * .35 + .52 - ny * .1);  // a long soft reflection down the lit side
      if (streak < .035 && nz > .12 && nz < .8) a += 34 * (1 - streak / .035) * (g > .3 ? 1 : .5), ink = STREAK;
      day.dot(n, ink, Math.min(200, a) * thin);
    }
  }
  const seen = (a, t) => rim(dome, a, t);
  const line = (a, from, to, ink, alpha, thick) => {
    const steps = Math.ceil((to - from) * (R * OVER + high));
    for (let n = 0; n <= steps; n++) {
      const t = from + (to - from) * n / steps;
      if (!front(dome, a, t)) continue;
      const much = alpha * seen(a, t);
      if (much > 6) { const [x, y] = onGlass(dome, a, t); for (let k = 0; k < thick; k++) put(wide + x + k - thick / 2, up + y, ink[k] ?? ink.at(-1), much); }
    }
  };
  for (const [t, alpha] of [[.3, 120], [.62, 120], [.94, 140], [1.22, 170]]) for (let n = 0, many = R * 160; n < many; n++) {  // rings round it
    const a = n / many * 2 * Math.PI;
    if (!front(dome, a, t)) continue;
    const much = alpha * seen(a, t);
    if (much > 6) { const [x, y] = onGlass(dome, a, t); day.put(wide + x, up + y, STEEL[1], much), night?.put(wide + x, up + y, WARM, much); }
  }
  for (let k = 0; k < RIBS * 2; k++) line(k / RIBS * Math.PI, 0, 1.22, [STEEL[2]], 50, 1);  // thin bars between the ribs
  for (let k = 0; k < RIBS; k++) line(ribAt(k), 0, 1.5, [STEEL[2], STEEL[1], STEEL[0]], faint ? 120 : 205, 3);
  for (const t of [.3, .62, .94]) for (let k = 0; k < RIBS; k++) if (front(dome, ribAt(k), t) && seen(ribAt(k), t) > .3) {
    const [x, y] = onGlass(dome, ribAt(k), t);
    for (let i = -1; i < 2; i++) for (let j = 0; j < 2; j++) put(wide + x + i, up + y + j, i < 1 ? STRIP : GOLD);
    if (night) for (let j = -4; j < 6; j++) for (let i = -5; i < 6; i++) if (Math.hypot(i, j) > 1.6 && Math.hypot(i, j - .5) < 5) night.put(wide + x + i, up + y + j, WARM, 170 - Math.hypot(i, j) * 28);
  }
  // The hub: a ring of steel, one of gold, and a lantern.
  for (let y = -9; y <= 9; y++) for (let x = -15; x <= 15; x++) {
    const d = Math.hypot(x, y * 2) / 15, top = up - high;
    if (d <= 1) put(wide + x, top + y * .8, d > .82 ? STEEL[0] : d > .62 ? STRIP : d > .5 ? STEEL[1] : [226, 246, 244], 255);
  }
  for (let y = 0; y < 5; y++) put(wide, up - high - 4 - y, y > 3 ? STRIP : GOLD), put(wide - 1, up - high - 4 - y, STEEL[0]);
  return {img: day.done(), lit: night?.done(), ax: wide, ay: up};
}

// How far the way through the wall reaches to either side at a gate, as an angle. The line may run through it aslant.
const opening = ({R}, {a, way}) => Math.min(2.6, .72 / Math.max(.28, Math.abs(Math.cos(way - a)))) / R;
const apart = (a, b) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
const LOW = 46, POST = .5;  // as far down as a wall can reach, and how wide the towers beside a gate are, in tiles
// The wall from one angle to another, as `{img, ax, ay, x, y, z, a}`, drawn from outside where that's the side we see, and else from inside. `foot(x, y)` is how high the land outside is.
export function wall(dome, from, to, foot, inner = false) {
  const {x: cx, y: cy, R, level, gates, wall: tall = WALL} = dome, mid = (from + to) / 2, mx = cx + Math.cos(mid) * R, my = cy + Math.sin(mid) * R;
  const half = Math.ceil((to - from) * R * OVER / 2) + 26, up = Math.ceil((to - from) * R * SLANT / 2) + tall + 46, down = Math.ceil((to - from) * R * SLANT / 2) + LOW + 6, W = 2 * half, H = up + down, {data, done} = easel(W, H), lights = easel(W, H);
  const steps = Math.ceil((to - from) * R * 26), spot = (a, r) => { const x = cx + Math.cos(a) * r - mx, y = cy + Math.sin(a) * r - my; return [half + (x - y) * 16, up + (x + y) * 8]; };
  // The viaduct is painted into the land. Where it runs along before the wall, that has to stay clear of it.
  const free = new Uint8Array(2 * half * (up + down));
  const place = (x, y, z) => [Math.round(half + (x - mx - y + my) * 16), Math.round(up + (x - mx + y - my) * 8 - z + level)];
  for (const g of gates) for (const [p, q, z] of g.near ?? []) {
    const [h, m] = place(p[0], p[1], z), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    if (h < -40 || h > W + 40 || m < -40 || m > H + 40) continue;  // nowhere near this piece of the wall
    for (let e = 0; e < 1; e += .25) for (let w = -.6; w <= .6; w += .05) {  // from side to side
      const x = p[0] + (q[0] - p[0]) * e - (q[1] - p[1]) / l * w, y = p[1] + (q[1] - p[1]) * e + (q[0] - p[0]) / l * w, out = Math.hypot(x - cx, y - cy) - R;
      if (inner ? out > -.12 : out < .12) continue;
      const [i, j] = place(x, y, z);
      for (let v = j; v < j + 7; v++) for (let u = i - 1; u < i + 2; u++) if (u >= 0 && v >= 0 && u < 2 * half && v < up + down) free[v * 2 * half + u] = 1;
    }
  }
  // Straight into the pictures, as there are hundreds of these walls. What's drawn over a lamp puts it out.
  const put = (x, y, ink) => {
    x = Math.round(x), y = Math.round(y);
    const k = y * W + x;
    if (x < 0 || y < 0 || x >= W || y >= H || free[k]) return;
    data[k] = (255 << 24 | ink[2] << 16 | ink[1] << 8 | ink[0]) >>> 0, lights.data[k] = ink === STRIP ? data[k] : 0;
  };
  const lit = a => { const turn = (Math.sin(a) - Math.cos(a)) / Math.SQRT2 * (inner ? -1 : 1); return turn > .55 ? 4 : turn > -.1 ? 3 : 2; };  // light comes from the left
  const base = a => inner ? 0 : Math.max(-LOW, foot(cx + Math.cos(a) * (R + .9), cy + Math.sin(a) * (R + .9)) - level - 1);
  const column = (a, r, top, low, shade, gold) => {
    const [x, y] = spot(a, r);
    const seams = [0, .5, -.5].map(by => Math.floor(a * R * 2.2 + by) !== Math.floor((a + .03) * R * 2.2 + by));  // whether there's one here in an even course, an odd one, and an odd one under the ground
    for (let z = Math.round(top); z >= low; z--) {
      const down = top - z, odd = Math.floor(z / 7) % 2, joint = z % 7 === 0 || z % 2 === 0 && seams[odd < 0 ? 2 : odd];
      const ink = down < 2 ? CAST[Math.min(5, shade + 1)] : gold && down >= 3 && down < 4 ? STRIP : CAST[Math.max(0, shade - (joint ? 1 : 0) - (z < low + 5 ? 1 : 0))];
      put(x, y - z, ink), put(x + 1, y - z, ink);
    }
  };
  for (let n = 0; n <= steps; n++) {
    const a = from + (to - from) * n / steps, gate = gates.find(g => apart(g.a, a) < opening(dome, g) + 1 / R);
    if (gate && apart(gate.a, a) < opening(dome, gate)) {  // under the track the wall goes on
      if (!inner) column(a, R, gate.z - level - 1, base(a), 1, false);
      continue;
    }
    const low = base(a);
    column(a, R, tall, low, lit(a), true);
    if (gate) continue;
    const post = apart(a, ribAt(Math.round(a / 2 / Math.PI * RIBS - .5))) * R;  // a buttress under every rib
    if (post < .3) column(a, R + (inner ? -.2 : .24), tall - 2 + (post < .2 ? 1 : 0), low, Math.min(5, lit(a) + 1), false);
  }
  // A gate is an arch of marble and gold between two round towers with golden caps, and there are lamps in it.
  for (const g of gates) {
    const o = opening(dome, g), z0 = g.z - level, spring = Math.max(z0 + 13, tall - 3), rise = Math.min(9, 5 + o * R * 3), reach = o * R;
    const mine = b => b >= from && b < to || b + 2 * Math.PI >= from && b + 2 * Math.PI < to || b - 2 * Math.PI >= from && b - 2 * Math.PI < to;
    for (let s = -1; s <= 1; s += .3 / reach / 32) {
      const b = g.a + s * o;
      if (!mine(b)) continue;
      const [x, y] = spot(b, R + (inner ? -.1 : .1)), arch = Math.round(spring + rise * Math.sqrt(1 - s * s));
      for (let z = arch; z < spring + rise + 6; z++) { const k = z - arch < 2 ? STRIP : z > spring + rise + 3 ? z > spring + rise + 4 ? MARBLE[0] : GOLD : MARBLE[1]; put(x, y - z, k), put(x + 1, y - z, k); }
    }
    for (const side of [-1, 1]) {
      const b = g.a + side * (o + POST / 2 / R);
      if (!mine(b)) continue;
      const [x, y] = spot(b, R + (inner ? -.12 : .12)), low = base(b), top = spring + rise + 9, w = 6;
      for (let i = -w; i <= w; i++) {
        const curve = Math.sqrt(1 - (i / (w + .5)) ** 2), shade = i < -w * .3 ? MARBLE[0] : i < w * .45 ? [236, 237, 240] : MARBLE[1];
        for (let z = Math.round(low); z < top; z++) put(x + i, y + curve * w / 2 - z, z > top - 3 || Math.abs(z - spring) < 1 ? GOLD : Math.abs(i) < 2 && z > z0 + 5 && z < spring - 2 ? STRIP : shade);
        for (let z = 0; z < curve * 7; z++) put(x + i, y - top - z + curve * w / 2 * (1 - z / 7), i < -1 && z > 2 ? [255, 224, 138] : z > curve * 7 - 1.5 ? [160, 111, 31] : GOLD);
      }
      for (let z = 0; z < 4; z++) put(x, y - top - 6 - z, z > 2 ? STRIP : GOLD);
    }
  }
  return {img: done(), lit: lights.done(), ax: half, ay: up, x: mx, y: my, z: level, a: mid};
}
// The far side of a dome, drawn straight onto the picture of the land: its wall from within, and the ribs that stand behind the buildings.
export function behind(c, land) {
  for (const dome of domes(land)) { const [u, v] = land.at(dome.x, dome.y); c.globalAlpha = land.edge(u, v), inside(c, dome, u, v); }
  c.globalAlpha = 1;
}
// The same for one of them, whose middle is at u, v in the picture.
export function inside(c, dome, u, v) {
  const {x, y, level, wall: tall = WALL} = dome;
  {
    const back = [...Array(8).keys()].map(k => 3 / 4 * Math.PI + k / 8 * Math.PI);
    for (const from of back) {
      const w = wall(dome, from, from + Math.PI / 8, () => 0, true), [a, b] = [u + (w.x - x - w.y + y) * 16, v + (w.x - x + w.y - y) * 8];
      c.drawImage(w.img, Math.round(a) - w.ax, Math.round(b - level) - w.ay);
    }
    const dot = (a, t, ink, size) => { const [p, q] = onGlass(dome, a, t); c.fillStyle = ink, c.fillRect(Math.round(u + p) - (size >> 1), Math.round(v - level - tall + q), size, 1); };
    for (let k = 0; k < RIBS; k++) for (let n = 0, many = 2 * dome.high + dome.R * 12; n <= many; n++) {
      const t = n / many * 1.5;
      if (!front(dome, ribAt(k), t)) dot(ribAt(k), t, 'rgba(58,66,80,.85)', 3), dot(ribAt(k), t, 'rgba(150,164,176,.9)', 1);
    }
    for (const t of [.3, .62, .94]) for (let n = 0, many = dome.R * 150; n < many; n++) { const a = n / many * 2 * Math.PI; if (!front(dome, a, t)) dot(a, t, 'rgba(92,102,116,.55)', 1); }
  }
}

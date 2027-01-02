// What the lake does: it gives back every lit building, upside down and a little unsteady, and lets go of drops that rise. Now and then all of it rises at once.
import {BAYER, rng, sheetOf} from '../../ground.js';
import {rocks} from './land.js';

const {abs, ceil, floor, max, min, round, sin, PI} = Math, TAU = 2 * PI, ease = t => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };

// ---------- what it mirrors ----------

const HALF = 52, TALL = 236, FRAMES = 8, PACE = 5;  // how far a building reaches to either side of its middle, in pixels, and how high the tallest is. And how many pictures there are of the ripples, and how many go by in a second
const BUILDING = /^upw(?!-cap|-gem|-rock|-dwarf|lantern|signal|shelter|bench|pool|forum|market|cart|hand|tram|pave|moss|road|zebra|water)/;
// The buildings of a scene one by one: where the front corner of each is on the page, and what it's made of from the ground up.
export function standing({things, left, top}) {
  const all = new Map();
  for (const t of things) if (t.name && BUILDING.test(t.name)) {
    const id = `${t.x} ${t.y}`, b = all.get(id) ?? all.set(id, {u: round(left + (t.x - t.y) * 16), v: round(top + (t.x + t.y + 6) * 8 - t.z), z: t.z, group: t.group, x: t.x, y: t.y, parts: []}).get(id);
    b.parts.push(t), b.v = max(b.v, round(top + (t.x + t.y + 6) * 8 - t.z));
  }
  return [...all.values()].sort((p, q) => p.x + p.y - q.x - q.y);
}
// Whether a colour gives light, so that it's as bright at night.
const shines = (r, g, b) => max(r, g, b) > 200 && max(r, g, b) - min(r, g, b) > 70;

const WAVE = Float32Array.from({length: 1024}, (_, k) => sin(k / 1024 * TAU)), wave = v => WAVE[v * (1024 / TAU) & 1023];

// A few buildings that stand together, as the lake shows them. `start(b)` says from which row of the page on one is mirrored, or null, and `wet(u, v)` where there's water to do it.
function mirror(s, them, start, wet) {
  const kept = them.flatMap(b => { const from = start(b); return from === null ? [] : [{...b, from}]; });
  if (!kept.length) return null;
  const l = (min(...kept.map(b => b.u)) - HALF - 8) & ~1, t = (min(...kept.map(b => b.from)) - 30) & ~1, r = max(...kept.map(b => b.u)) + HALF + 8, b = max(...kept.map(q => q.from)) + TALL, w = ceil((r - l) / 2), h = ceil((b - t) / 2);
  const pages = [], mask = new Uint8Array(w * h);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) mask[k] = +wet(l + x * 2 + 1, t + y * 2 + 1);
  let flat = null, spots = null, stamp;  // the dots of it, and which of them a ripple may show
  // All of them upside down at half the size, so a dot is as large as the lake's own.
  function still(hour) {
    const img = sheetOf(w, h), c = img.getContext('2d', {willReadFrequently: true}), one = sheetOf(HALF * 2, TALL), k = one.getContext('2d');
    c.imageSmoothingEnabled = false;
    for (const q of kept) {
      k.globalCompositeOperation = 'source-over', k.clearRect(0, 0, HALF * 2, TALL);
      const view = Object.assign(Object.create(s), {c: k, part: [0, 0, HALF * 2, TALL], times: 1, left: s.left - q.u + HALF, top: s.top - q.v + TALL - 4});
      for (const p of q.parts) view.sprite(p.name, p.x, p.y, p.z);
      const fade = k.createLinearGradient(0, TALL - 180, 0, TALL);
      fade.addColorStop(0, 'rgba(0,0,0,.3)'), fade.addColorStop(1, 'rgba(0,0,0,.92)'), k.globalCompositeOperation = 'destination-in', k.fillStyle = fade, k.fillRect(0, 0, HALF * 2, TALL);
      c.setTransform(.5, 0, 0, -.5, (q.u - HALF - l) / 2, (q.from - t + TALL) / 2), c.drawImage(one, 0, 0);
    }
    const d = c.getImageData(0, 0, w, h).data, light = hour?.light ?? [1, 1, 1], streak = {}, y = n => floor(n / 4 / w);
    for (let n = 0; n < d.length; n += 4) if (d[n + 3]) {
      const lit = shines(d[n], d[n + 1], d[n + 2]);
      for (let m = 0; m < 3; m++) d[n + m] = lit ? d[n + m] : (d[n + m] * .72 + [14, 78, 68][m] * .28) * light[m];
      if (!lit) d[n + 3] *= .8;
      else for (let q = 1; q < 4 && y(n) + q < h; q++) { const m = n + q * w * 4; if (streak[m >> 2] === undefined) streak[m >> 2] = n; }
    }
    // A lit window is a streak on the water, longer than it's high.
    for (const k in streak) { const m = k * 4, n = streak[k]; if (!d[m + 3] || !shines(d[m], d[m + 1], d[m + 2])) d[m] = d[n], d[m + 1] = d[n + 1], d[m + 2] = d[n + 2], d[m + 3] = max(d[m + 3], d[n + 3] * .8); }
    flat = new Uint32Array(d.buffer), spots = [];
    for (let y = 0; y < h; y++) for (let x = 0, last = -9; x < w + 2; x++) {  // whatever is within two dots of something
      if (x < w && flat[y * w + x] >>> 24) for (let q = max(last + 1, x - 2, 0); q <= min(w - 1, x + 2); q++) last = q, mask[y * w + q] && spots.push(y * w + q);
    }
  }
  // One of the pictures: every row is pushed aside a little, more so further from the shore, and where a ripple is the lake shows between. It goes over thousands of dots, so only over
  // those that can show anything, and the waves are looked up.
  function ripple(n) {
    const img = sheetOf(w, h), c = img.getContext('2d'), out = c.createImageData(w, h), to = new Uint32Array(out.data.buffer), turn = n / FRAMES * TAU;
    for (const k of spots) {
      const x = k % w, y = (k - x) / w, from = x + round(wave(y * .62 + turn + wave(x * .06) * 1.5) * 1.15 + wave(y * .27 - turn) * .8);
      if (from < 0 || from >= w) continue;
      const dot = flat[y * w + from], a = dot >>> 24;
      if (!a) continue;
      const gap = wave(y * 1.24 + turn * 2 + x * .11) + wave(y * .41 - turn + x * .05) * .5;
      to[k] = gap > .6 ? (dot & 0xffffff | round(a * (gap > .95 ? .18 : .6)) << 24) >>> 0 : dot;
    }
    c.putImageData(out, 0, 0);
    return img;
  }
  // `may()` is whether there's time to make one now.
  return (c, scene, hour, much, may) => {
    const {part: [L, T, R, B]} = scene;
    if (much < .02 || r < L || l > R || b < T || t > B) return;
    if (!flat || stamp !== hour?.stamp) { if (flat && !may()) return show(c, scene, much); still(hour), stamp = hour?.stamp, pages.length = 0; }
    const n = floor(scene.clock * PACE) % FRAMES;
    if (!pages[n] && (!pages.some(Boolean) || may())) pages[n] = ripple(n);
    show(c, scene, much);
  };
  function show(c, scene, much) {
    const n = floor(scene.clock * PACE) % FRAMES, img = pages[n] ?? pages.find(Boolean);
    if (img) { const a = c.globalAlpha; c.globalAlpha = a * much, c.drawImage(img, 0, 0, w, h, l, t, w * 2, h * 2), c.globalAlpha = a; }
  }
}
// Everything that's mirrored in a scene, as one figure. `places` are lists of buildings.
export function mirrors(s, places, start, wet) {
  const all = places.map(them => ({group: them[0]?.group, show: mirror(s, them, start, wet)})).filter(m => m.show);
  let at = -1;
  return {x: 0, y: 0, z: 0, order: -1e6, moves: true, fade: 1, draw(c, scene, hour) {
    const may = () => scene.clock !== at && (at = scene.clock, true);  // no more than one for every picture of the page
    c.imageSmoothingEnabled = false;
    for (const {group, show} of all) show(c, scene, hour, 1 - .78 * (scene.dusk.get(group) ?? 0), may);
  }};
}
// How much further right and down a spot is on the picture of the land than in the scene that's drawn on it.
const aside = ({left, top}, {at}) => at(0, 0).map((v, k) => round(v - [left, top][k]));
// For the map: each town's buildings, and those of the data center.
export function reflections(s, land, cities) {
  const {field, pond, W, H} = land, hangs = rocks(land), groups = new Map(), [dx, dy] = aside(s, land);
  const wetAt = (u, v) => u > 0 && v > 0 && u < W && v < H && field(pond, u, v) > .06;
  for (const b of standing(s)) { const c = cities.find(c => abs(b.x + 1.5 - c.x) < c.ext + 3 && abs(b.y + 1.5 - c.y) < c.ext + 3), key = c?.key ?? ''; (groups.get(key) ?? groups.set(key, Object.assign([], {rock: hangs.find(h => h.key === key)})).get(key)).push({...b, rock: hangs.find(h => h.key === key)}); }
  const column = (h, u) => u < h.left || u > h.right + 1 ? null : h.columns[floor((u - h.left) / 2)];
  const over = (u, v) => hangs.some(h => { const q = column(h, u); return q && v >= q.far && v <= q.near + q.deep + 2; });
  const start = ({u: x, v: y, rock}) => {
    const u = x + dx, v = y + dy;
    if (rock) { const q = column(rock, u); return q ? q.near + q.deep + 20 - round(min(40, (q.near - v) * .3)) - dy : null; }
    for (let y = v; y < v + 190; y += 4) if (wetAt(u, y)) return round(y - 8 - min(34, (y - v) * .26)) - dy;
    return null;
  };
  return mirrors(s, [...groups.values()], start, (x, y) => wetAt(x + dx, y + dy) && !over(x + dx, y + dy));
}

// ---------- mist ----------

// Banks of it that lie on the lake and drift, in flat steps like everything here. `wet(u, v)` is how deep the water is there: none of it comes up on the land.
const PUFFS = 5, puffs = [];
function puff(n) {
  if (puffs[n]) return puffs[n];
  const r = rng(`puff ${n}`), W = 150 + n * 24, H = 30 + n * 3, img = sheetOf(W, H), c = img.getContext('2d'), image = c.createImageData(W, H), lumps = Array.from({length: 9}, () => [W * (.16 + r() * .68), H * (.35 + r() * .3), W * (.07 + r() * .11)]);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) {
    let much = 0;
    for (const [u, v, q] of lumps) much += max(0, 1 - ((x - u) / q) ** 2 - ((y - v) / (q * .36)) ** 2);
    image.data.set([150, 232, 210, min(3, floor(much * 2.2 + BAYER[(y & 3) * 4 + (x & 3)] * .9)) * 17], k);
  }
  c.putImageData(image, 0, 0);
  return puffs[n] = img;
}
export function mist(s, wet) {
  const [l, t, right, b] = s.bounds, r = rng('mist'), all = [];
  for (let k = 0, many = min(70, round((right - l) * (b - t) / 9e4)); k < many * 8 && all.length < many; k++) { const u = l + r() * (right - l), v = t + r() * (b - t); if (wet(u, v) > 1.4 && wet(u - 90, v) > .2 && wet(u + 90, v) > .2) all.push({u, v, n: k % PUFFS, beat: r() * TAU, pace: .04 + r() * .05}); }
  return {x: 0, y: 0, z: 0, order: -95e4, moves: true, fade: 1, draw(c, {part: [l, t, right, b], clock}) {
    const had = c.globalAlpha;
    for (const {u, v, n, beat, pace} of all) {
      const img = puff(n), x = round((u + sin(clock * pace + beat) * 34 - img.width) / 2) * 2, y = round((v + sin(clock * pace * .7 + beat) * 5 - img.height) / 2) * 2;
      if (x > right || y > b || x + img.width * 2 < l || y + img.height * 2 < t) continue;
      c.globalAlpha = had * (.55 + .45 * sin(clock * .11 + beat * 3)), c.drawImage(img, x, y, img.width * 2, img.height * 2);
    }
    c.globalAlpha = had;
  }};
}

// ---------- drops that rise ----------

const EVERY = 480, LASTS = 30;  // the seconds from one time that the lake rises to the next, and how long it's up
// How far the whole lake has risen, from 0 to 1. It's also a kind of weather, see air.js.
export const surge = (clock, now) => { const t = clock % EVERY - (EVERY - LASTS); return max(now?.upwell ?? 0, t > 0 ? ease(t / 6) * ease((LASTS - t) / 6) : 0); };
const DROP = ['#effffb', '#affdeb', '#63ecd0', 'rgba(99,236,208,.5)', 'rgba(99,236,208,.24)'];
// Some spots let go of a drop by turns: a ring runs out, and up it goes with a thread of light below it. `spot()` gives another place on the lake, [u, v] on the page, and `many` is how many there are.
export function drops(many, lots, spot) {
  const r = rng('drops'), all = [], crowd = [];
  for (let n = 0; n < many; n++) { const p = spot(); if (p) all.push({u: p[0] & ~1, v: p[1] & ~1, every: 5 + r() * 7, from: r() * 12, high: 60 + r() * 70, big: r() < .3}); }
  for (let n = 0; n < lots; n++) { const p = spot(true); if (p) crowd.push({u: p[0] & ~1, v: p[1] & ~1, high: 14 + r() ** 1.6 * 120, late: r(), beat: r() * TAU, big: r() < .2, pale: r() < .3}); }
  const figure = {x: 0, y: 0, z: 0, order: -9e5, moves: true, fade: 1, draw(c, scene, hour) {
    const {part: [l, t, right, b], clock, zoom = 1} = scene, {much} = figure, dot = zoom < .7 ? 3 : 2, had = c.globalAlpha, seen = ({u, v}) => u > l - 30 && u < right + 30 && v > t - 10 && v - 150 < b;
    for (const p of all) if (seen(p)) {
      const age = (clock + p.from) % p.every, {u, v, high, big} = p;
      if (age < 1.5) {  // the ring
        const q = 3 + age * 9, h = q / 2;
        c.globalAlpha = had * (1 - age / 1.5) * .8, c.fillStyle = DROP[2];
        for (const [x, y, w] of [[-q * .5, -h, q], [-q * .5, h, q], [-q, -h * .4, 2], [q, -h * .4, 2], [-q, h * .3, 2], [q, h * .3, 2]]) c.fillRect(u + (round(x / 2) * 2), v + (round(y / 2) * 2), max(2, round(w / 2) * 2), 2);
      }
      const go = (age - .3) / (p.every - .8);
      if (go <= 0 || go >= 1) continue;
      const y = v - round((go * .55 + go * go * .45) * high), tail = min(v - y, big ? 20 : 12);
      c.globalAlpha = had * min(1, (1 - go) * 3.5);
      c.fillStyle = DROP[3], c.fillRect(u, y + 2, 2, round(tail * .5)), c.fillStyle = DROP[4], c.fillRect(u, y + 2, 2, tail);
      c.fillStyle = DROP[big ? 0 : 1], c.fillRect(u, y, dot, dot);
      if (big) c.fillRect(u - 2, y + 2, 6, 2), c.fillStyle = DROP[2], c.fillRect(u - 2, y + 4, 6, 2);
    }
    if (much > .01) for (const p of crowd) if (seen(p)) {
      const up = ease(much * 1.7 - p.late * .7);
      if (up <= 0) continue;
      const y = p.v - round(up * p.high * (1 + .1 * sin(clock * 1.1 + p.beat)) / 2) * 2;
      c.globalAlpha = had * (.35 + .65 * up), c.fillStyle = DROP[p.pale ? 0 : 1 + +!p.big], c.fillRect(p.u, y, p.big ? dot + 2 : dot, p.big ? dot + 2 : dot), c.fillStyle = DROP[4], c.fillRect(p.u, y + dot, 2, 4 + up * 8);
    }
    c.globalAlpha = had;
  }, much: 0};
  return figure;
}
export const banks = (s, {field, pond, edge, ...land}) => { const [dx, dy] = aside(s, land); return mist(s, (u, v) => edge(u + dx, v + dy) < .35 ? -1 : field(pond, u + dx, v + dy)); };
export function rising(s, land) {
  const {W, H, field, pond, clear, edge} = land, [dx, dy] = aside(s, land), r = rng('rising'), hangs = rocks(land), area = W * H / 1e6;
  const hidden = (u, v) => hangs.some(h => { if (u < h.left - 4 || u > h.right + 4) return false; const q = h.columns[min(h.columns.length - 1, max(0, floor((u - h.left) / 2)))]; return v >= q.far - 4 && v <= q.near + q.deep + 4; });
  return drops(round(26 + area * 9), min(5200, round(area * 620)), crowd => {
    for (let n = 0; n < 12; n++) {
      const u = r() * W, v = 120 + r() * (H - 160);
      if (edge(u, v) < .5 || field(pond, u, v) < .25 || hidden(u, v)) continue;
      if (crowd || [0, 30, 60, 90, 120].every(k => field(clear, u, max(0, v - k)) > .7 && !hidden(u, v - k))) return [u - dx, v - dy];
    }
    return null;
  });
}

// ---------- the forges ----------

const SPARKS = ['#fff2bd', '#ffd76a', '#ffb338', '#cf7d22', '#8c3a1d'];
const CHIMNEYS = {'upwforge-roof': [[10.5, 11.5, 29], [33.5, 11.5, 24]], 'upw-low-forge': [[26.5, 7.5, 28]]};  // where the smoke comes out, in sixteenths of a tile and pixels up
// Embers and a little smoke out of every chimney whose furnace is lit.
export function embers({things, left, top}) {
  const r = rng('embers'), all = things.flatMap(t => (CHIMNEYS[t.name] ?? []).map(([x, y, z]) => ({group: t.group, u: round(left + (t.x + x / 16 - t.y - y / 16) * 16), v: round(top + (t.x + x / 16 + t.y + y / 16) * 8 - t.z - z), from: r() * 9})));
  return {x: 0, y: 0, z: 0, order: 1e6, moves: true, fade: 1, draw(c, {part: [l, t, right, b], clock, dusk}) {
    const had = c.globalAlpha;
    for (const {group, u, v, from} of all) if (u > l - 40 && u < right + 40 && v > t - 10 && v < b + 70 && !((dusk.get(group) ?? 0) > .5)) {
      for (let n = 0; n < 4; n++) {
        const a = (clock * .16 + from + n / 4) % 1, wide = a < .3 ? 2 : a < .7 ? 4 : 6;
        c.globalAlpha = had * .34 * min(1, a * 6) * (1 - a), c.fillStyle = '#9fb8ae', c.fillRect(u + round((sin(a * 5 + from) * 3 + a * 9) / 2) * 2 - wide / 2, v - round(a * 22) * 2, wide, wide);
      }
      for (let n = 0; n < 5; n++) {
        const a = (clock * .31 + from * 3 + n * .2) % 1;
        c.globalAlpha = had * (1 - a), c.fillStyle = SPARKS[floor(a * 5)], c.fillRect(u + round(sin(a * 7 + n * 2.3) * (2 + a * 9)), v - round(a * (26 + n * 6)), a < .5 ? 2 : 1, a < .5 ? 2 : 1);
      }
    }
    c.globalAlpha = had;
  }};
}

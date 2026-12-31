// A small 2D scene: sprites on an isometric floor, drawn back to front onto a canvas at a whole-number zoom.
// Game rules only: tiles, things, people who walk, and light. What the agents are doing comes from outside.
import {SIZE, WHERE} from './atlas.js';
import {due} from './limits.js';
import {grew, grown, lacks, loaded, renewed, sheet, waits} from './sheet.js';
import {during} from './timing.js';

export const TILE = 16, WALK = 2.1;  // tiles a second at an easy pace
const STEP = 32;  // the canvas moves over the scene in steps of this many pixels, so it isn't moved for every one you scroll
const gone = t => !t.img && !!t.name && lacks(t.name) || typeof t.dark === 'string' && lacks(t.dark);  // whether what it's drawn with isn't loaded yet, see `lacks` in sheet.js
const px = (x, y, z = 0) => [(x - y) * TILE, (x + y) * TILE / 2 - z];

let dots = null;  // how solid each pixel of the sheet is, to tell what's under the pointer
const solid = from => {
  const {width, height} = from;
  const k = Object.assign(document.createElement('canvas'), {width, height}).getContext('2d', {willReadFrequently: true});
  k.drawImage(from, 0, 0);
  const d = k.getImageData(0, 0, width, height).data, out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3];
  k.canvas.width = 0;  // its memory goes back right away
  return out;
};
const solids = new WeakMap(), drawn = img => { if (!solids.has(img)) solids.set(img, solid(img)); return solids.get(img); };  // the same of a picture
let grey = null;  // the sheet again with its colours and lights gone, for what's dormant
const greys = new Set();  // the sprites that are on it so far: each is made when first needed
export function greyed(name) {
  if (!loaded) return null;
  grey ??= Object.assign(document.createElement('canvas'), {width: SIZE[0], height: sheet.height}).getContext('2d', {willReadFrequently: true});
  if (!greys.has(name)) {
    const [x, y, w, h] = WHERE[name];
    grey.drawImage(sheet, x, y, w, h, x, y, w, h);
    const all = grey.getImageData(x, y, w, h), d = all.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) {
      const v = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
      [d[i], d[i + 1], d[i + 2]] = [34 + v * .56, 33 + v * .56, 47 + v * .6];
    }
    grey.putImageData(all, x, y);
    greys.add(name);
  }
  return grey.canvas;
}

// All sprites in the dusk that lies over what's round a scene, for things that shouldn't draw the eye, such as the gardens between a city's buildings. `dim` is how much of it, from 0 to 1.
const dusks = new Map();
function dimmed(name, much) {
  if (!loaded) return sheet;
  const dim = dusks.get(much) ?? dusks.set(much, Object.assign(document.createElement('canvas'), {width: SIZE[0], height: sheet.height, had: new Set()})).get(much);
  if (!dim.had.has(name)) {
    const [x, y, w, h] = WHERE[name], c = dim.getContext('2d');
    c.drawImage(sheet, x, y, w, h, x, y, w, h);
    c.globalCompositeOperation = 'source-atop', c.fillStyle = `rgba(21,17,29,${much})`, c.fillRect(x, y, w, h), c.globalCompositeOperation = 'source-over';
    dim.had.add(name);
  }
  return dim;
}
for (const when of [renewed, grown]) when(() => { dots = grey = null, greys.clear(), dusks.clear(); });  // the sprites of another biome are where others were, or the sheet is higher than these

export class Scene {
  constructor(canvas, wide, deep, top = 76) {
    Object.assign(this, {canvas, wide, deep, top, floor: [], things: [], moving: [], people: [], lights: [], blocked: new Set(), clock: 0, zoom: 1, times: 1, sitters: [], shut: new Set(), glow: new Map(), edges: new Map(), dim: new Set(), dusk: new Map()});
    this.left = deep * TILE + 12;   // where tile 0, 0 sits in the picture. `top` is the room above it for walls or tall buildings.
    this.w = (wide + deep) * TILE + 24;
    this.h = top + (wide + deep) * TILE / 2 + 14;
    this.c = canvas.getContext('2d');
    // How far the drawing reaches, and the part of it that's on the canvas, both as [left, top, right, bottom]. A city goes on past its own size.
    this.bounds = this.part = [0, 0, this.w, this.h];
  }

  // Floor pieces lie flat and never cover anything. Later ones go on top.
  lay(name, x, y) { this.floor.push({name, x, y}); }

  // A thing stands on tiles x, y. `on` puts it on top of another one: it is drawn right after it.
  put(name, x, y, {solid = true, on = 0, z = 0} = {}) {
    const [, , , , , , w, d] = WHERE[name];
    const t = {name, x, y, z, order: x + y + (w + Math.max(d, .1)) / 2 + on * .01};
    this.things.push(t);
    if (solid) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) this.blocked.add(`${Math.round(x) + i},${Math.round(y) + j}`);
    return t;
  }

  // No way through between these two tiles next to each other.
  shutOff(a, b) { this.shut.add(`${a}|${b}`).add(`${b}|${a}`); }

  // The shortest way between two tiles, around the furniture.
  path(from, to) {
    const key = ([x, y]) => `${x},${y}`, came = new Map([[key(from), null]]), queue = [from];
    for (const at of queue) {
      if (key(at) === key(to)) {
        const way = [];
        for (let p = at; p; p = came.get(key(p))) way.unshift(p);
        return way;
      }
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const next = [at[0] + dx, at[1] + dy], k = key(next);
        if (next[0] < 0 || next[1] < 0 || next[0] >= this.wide || next[1] >= this.deep || came.has(k)) continue;
        if (this.blocked.has(k) && k !== key(to) || this.shut.has(`${at}|${next}`)) continue;
        came.set(k, at);
        queue.push(next);
      }
    }
    return [];
  }

  // Sends someone to a tile. `then` runs when they get there.
  walk(p, to, then, pace = WALK) {
    const way = this.path([Math.round(p.x), Math.round(p.y)], to);
    p.trip = {way: way.length ? way : [to], along: 0, then, pace};
  }

  // Someone with nothing better to do, going round a list of stops: [x, y, seconds to wait there].
  stroll(p, stops, k = 0) {
    this.people.push(p);
    const next = () => {
      const [x, y, wait] = stops[k++ % stops.length];
      this.walk(p, [x, y], () => { p.wait = wait; p.then = next; });
    };
    next();
  }

  step(dt) {
    this.clock += dt;
    for (const p of [...this.people]) {
      if (p.wait > 0) {
        p.wait -= dt;
        if (p.wait <= 0) p.then?.();
        continue;
      }
      const t = p.trip;
      if (!t) continue;
      t.along += dt * t.pace;
      const i = Math.floor(t.along), a = t.way[i], b = t.way[i + 1];
      if (!b) {
        [p.x, p.y] = t.way.at(-1);
        p.trip = null;
        t.then?.();
        continue;
      }
      const f = t.along - i;
      p.x = a[0] + (b[0] - a[0]) * f;
      p.y = a[1] + (b[1] - a[1]) * f;
      p.dir = b[0] > a[0] ? 'dr' : b[0] < a[0] ? 'ul' : b[1] > a[1] ? 'dl' : 'ur';
    }
    this.tick?.(dt);  // what moves by itself, such as traffic
    this.each?.(dt);  // whoever is coming or going
    this.air?.(dt);  // the weather
  }

  // Things stand on whole pixels of the drawing. Whoever is moving may stop in between, or they'd jerk along.
  snap(v, moving) { return moving ? Math.round(v * this.times) / this.times : Math.round(v); }

  sprite(name, x, y, z = 0, moving = false, from = sheet) {
    const s = WHERE[name];
    if (!s) return;
    if (lacks(name)) return void this.short?.add(name);
    const [sx, sy, w, h, ax, ay] = s, [a, b] = px(x, y, z), [l, t, r, d] = this.part;
    const u = this.snap(this.left + a - ax, moving), v = this.snap(this.top + b - ay, moving);
    if (u < r && v < d && u + w > l && v + h > t) this.c.drawImage(from, sx, sy, w, h, u, v, w, h);
  }

  // A thing with a picture of its own, `img`, instead of a sprite: `ax`, `ay` is the spot in it that stands on the floor.
  figure({img, ax, ay, x, y, z = 0}) {
    const [a, b] = px(x, y, z), [l, t, r, d] = this.part, u = this.snap(this.left + a - ax, true), v = this.snap(this.top + b - ay, true);
    if (u < r && v < d && u + img.width > l && v + img.height > t) this.c.drawImage(img, u, v);
  }

  // A thing in the light of the hour, where it shows.
  lighted(hour, t) {
    const [w, h, ax, ay] = t.img ? [t.img.width, t.img.height, t.ax, t.ay] : WHERE[t.name].slice(2, 6), [a, b] = px(t.x, t.y, t.z ?? 0), [l, top, r, d] = this.part, free = !!t.img || !!t.moves;
    const u = this.snap(this.left + a - ax, free), v = this.snap(this.top + b - ay, free);
    if (u < r && v < d && u + w > l && v + h > top) hour.paint(this.c, this, t, u, v);
  }

  // The snow on top of a thing, from the canvas of all of them.
  cap({img, x, y, z = 0}, [left, top, w, h, ax, ay]) {
    const [a, b] = px(x, y, z);
    this.c.drawImage(this.hour?.stamp ? this.hour.coat(this.caps) : this.caps.canvas, left, top, w, h, this.snap(this.left + a - ax, !!img), this.snap(this.top + b - ay, !!img), w, h);
  }

  // The bright edge around a picture `w` by `h`, `r` thick, drawn once and kept.
  outline(key, w, h, r, round, paint) {
    const had = this.edges.get(key);
    if (had) return had;
    const k = round ? this.times : 1, make = (a, b) => Object.assign(document.createElement('canvas'), {width: Math.ceil(a * k), height: Math.ceil(b * k)});
    const shape = make(w, h), m = shape.getContext('2d'), out = make(w + 2 * r, h + 2 * r), o = out.getContext('2d');
    m.scale(k, k);
    m.imageSmoothingEnabled = round;
    paint(m);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = '#ffab2e';
    m.fillRect(0, 0, w, h);
    if (round) for (let i = 0; i < 24; i++) o.drawImage(shape, k * r * (1 + Math.cos(i * Math.PI / 12)), k * r * (1 + Math.sin(i * Math.PI / 12)));
    else for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (r === 1 || Math.abs(dx) + Math.abs(dy) < 4) o.drawImage(shape, r + dx, r + dy);
    if (this.edges.size > 60) this.edges.clear();
    this.edges.set(key, out);
    return out;
  }

  // Someone at a desk: a sprite, or an ordinary smooth picture, the one thing here that isn't pixel art.
  // Remembers where they are for `who`, and draws a bright edge around whoever is `lit`.
  sitter(p, tall = 41) {
    const {c} = this, [a, b] = px(p.x, p.y);
    let from, w, h, x, y;
    if (p.image) {
      if (!p.image.naturalWidth) return;
      from = [p.image, 0, 0, p.image.naturalWidth, p.image.naturalHeight];
      h = tall, w = h * from[3] / from[4], x = this.left + a - w / 2, y = this.top + b + 9 - h;
    } else {
      const [sx, sy, sw, sh, ax, ay] = WHERE[p.name];
      from = [sheet, sx, sy, sw, sh];
      w = sw, h = sh, x = this.snap(this.left + a - (p.turn && !p.stands ? sw - ax : ax), p.trip), y = this.snap(this.top + b - ay, p.trip);
    }
    this.sitters.push({seat: p.seat, x, y, w, h});
    c.save();
    if (p.turn && !p.stands) c.translate(2 * x + w, 0), c.scale(-1, 1);
    c.imageSmoothingEnabled = !!p.image;
    c.imageSmoothingQuality = 'high';
    const glow = this.glow.get(p.seat);
    if (glow) {
      const t = p.image ? 1.7 : 1, edge = this.outline(`${p.image?.src ?? p.name} ${this.times}`, w, h, t, !!p.image, m => m.drawImage(...from, 0, 0, w, h));  // the smooth ones have a white edge of their own, so theirs is thicker
      c.globalAlpha = glow * (p.fade ?? 1);
      c.drawImage(edge, x - t, y - t, w + 2 * t, h + 2 * t);
    }
    c.globalAlpha = p.fade ?? 1;
    if (p.hue) c.filter = `hue-rotate(${p.hue}deg) saturate(1.5)`;  // someone past the end of the cast, in other colours
    if (p.image && p.trip && 'd' !== p.dir?.[0]) c.save(), c.translate(2 * x + w, 0), c.scale(-1, 1), c.drawImage(...from, x, y, w, h), c.restore();
    else c.drawImage(...from, x, y, w, h);
    c.filter = 'none';
    c.restore();
    if (p.lead) this.crown = [this.left + a, p.pose === 'up' && !p.image ? this.top + b - 20 : y + 1];
    c.imageSmoothingEnabled = false;
  }

  // The same around things that belong together, such as the floors of one building.
  edge(id, parts, glow) {
    const {c} = this, edge = this.outline(`group ${id} ${grew}`, this.w, this.h, 2, false, m => {
      for (const t of parts) {
        const [a, b] = px(t.x, t.y, t.z);
        if (t.img) { m.drawImage(t.img, Math.round(this.left + a - t.ax), Math.round(this.top + b - t.ay)); continue; }
        const [sx, sy, w, h, ax, ay] = WHERE[t.name];
        m.drawImage(sheet, sx, sy, w, h, Math.round(this.left + a - ax), Math.round(this.top + b - ay), w, h);
      }
    });
    c.globalAlpha = glow;
    c.drawImage(edge, -2, -2);
    c.globalAlpha = 1;
  }

  // The same around what moves, such as the coaches of one train, each with a picture of its own.
  rim(parts, glow) {
    const {c} = this;
    c.globalAlpha = glow;
    for (const {img, ax, ay, x, y, z = 0} of parts) {
      const [a, b] = px(x, y, z);
      c.drawImage(this.outline(img, img.width, img.height, 2, false, m => m.drawImage(img, 0, 0)), this.snap(this.left + a - ax, true) - 2, this.snap(this.top + b - ay, true) - 2);
    }
    c.globalAlpha = 1;
  }

  // Brings the light up on whoever is `lit` and down on the rest. True while it's still changing.
  ease(dt) {
    if (this.lit !== undefined && !this.glow.has(this.lit)) this.glow.set(this.lit, 0);
    let busy = false;
    for (const [id, v] of this.glow) {
      const on = id === this.lit, next = on ? Math.min(1, v + dt / .12) : v - dt / .2;
      if (next !== v) busy = true;
      next <= 0 ? this.glow.delete(id) : this.glow.set(id, next);
    }
    // The lights going out in a group that has gone dormant (`dim`), or coming back on. What starts out dormant is dark at once.
    const was = this.dusk;
    this.dusk = new Map();
    for (const id of new Set(this.things.map(t => t.group))) if (id !== undefined) {
      const to = this.dim.has(id) && !this.dozes ? 1 : 0, v = was.get(id) ?? to, next = to ? Math.min(1, v + dt / 1.2) : Math.max(0, v - dt / .5);
      if (next !== v) busy = true;
      this.dusk.set(id, next);
    }
    return busy;
  }

  // Which group of things is at this spot on the page, to the pixel. The one in front wins.
  what(left, top) {
    dots ??= solid(sheet);
    const x = Math.floor(left / this.zoom), y = Math.floor(top / this.zoom);
    return [...this.things].sort((a, b) => a.order - b.order).findLast(t => {
      if (t.group === undefined) return false;
      const [sx, sy, w, h, ax, ay] = t.img ? [0, 0, t.img.width, t.img.height, t.ax, t.ay] : WHERE[t.name], [a, b] = px(t.x, t.y, t.z);
      const u = x - Math.round(this.left + a - ax), v = y - Math.round(this.top + b - ay);
      return u >= 0 && v >= 0 && u < w && v < h && (t.img ? drawn(t.img)[v * w + u] : dots[(sy + v) * SIZE[0] + sx + u]) > 0;
    })?.group;
  }

  // Whose picture is at this spot on the page, measured from the canvas's corner. The one in front wins.
  who(left, top) {
    const x = left / this.zoom, y = top / this.zoom;
    return this.sitters.findLast(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)?.seat;
  }

  look(p) {
    if (p.trip || p.stands) return `${p.art}-walk-${p.dir ?? 'dl'}-${p.trip && !(p.wait > 0) ? Math.floor(this.clock * 3.4 * (p.trip.pace ?? WALK)) % 4 : 0}`;
    const beat = this.clock + p.x * .37 + p.y * .61;
    return p.pose === 'up' ? `${p.art}-up-${Math.floor(beat * 3) % 2}` : p.pose === 'rest' ? `${p.art}-rest-${Math.floor(beat * .8) % 2}` : `${p.art}-type-${Math.floor(beat * 5) % 2}`;
  }

  // The floor never changes, so it's painted once, at its own size: as much of it as can be seen from here, see `size`.
  paint() {
    const [l, t, r, b] = this.reach ?? this.bounds, had = this.ground?.reach;
    if (had && !(this.ground.short < grew) && had[0] <= l && had[1] <= t && had[2] >= r && had[3] >= b) return;
    if (this.backdrop?.reach) return this.light();
    const under = Object.assign(document.createElement('canvas'), {width: r - l, height: b - t, reach: [l, t, r, b]}), {c, part} = this, k = this.c = under.getContext('2d');
    this.part = under.reach;
    this.short = new Set();  // what it lacks, by name
    k.translate(-l, -t);
    if (this.backdrop) {  // a coarse picture, spread over the whole scene
      const [left, top, right, bottom] = this.bounds;
      k.imageSmoothingEnabled = false;
      k.drawImage(this.backdrop, left, top, right - left, bottom - top);
    }
    if (this.land) {  // what's around the scene, a bit darker than the scene itself
      for (const f of this.land(l, t, r, b)) this.sprite(f.name, f.x, f.y, f.z);
      k.globalCompositeOperation = 'source-atop';
      k.fillStyle = this.outskirts ?? `rgba(21,17,29,${this.gloom ?? .42})`;  // a biome's city may say it dims less
      k.fillRect(l, t, r - l, b - t);
      k.globalCompositeOperation = 'source-over';
    }
    for (const f of this.floor) this.sprite(f.name, f.x, f.y);
    this.shine('floor');
    if (this.fade) {  // into the dark, far out
      const {x, y, r: far, at} = this.fade, haze = k.createRadialGradient(x, 0, 0, x, 0, far);
      for (let f = 0; f <= 1; f += .05) haze.addColorStop(Math.min(1, f), `rgba(0,0,0,${1 - at(f)})`);
      haze.addColorStop(1, '#000');
      k.globalCompositeOperation = 'destination-out';
      k.translate(0, y);
      k.scale(1, .5);
      k.fillStyle = haze;
      k.fillRect(l, (t - y) * 2, r - l, (b - t) * 2);
    }
    Object.assign(this, {c, part});
    if (this.short.size) under.short = grew;  // some of it isn't loaded, so it's painted again as soon as more is there
    if (loaded) this.ground = under;
  }

  // A backdrop that says which part of the scene it shows, its `reach`, is the floor itself, once the lights on the floor are in it.
  light() {
    const {c, backdrop} = this;
    if (!backdrop.lit) {
      this.c = backdrop.getContext('2d');
      this.c.translate(-backdrop.reach[0], -backdrop.reach[1]);
      this.shine('floor');
      Object.assign(this, {c});
      backdrop.lit = true;
    }
    this.ground = backdrop;
  }

  // Puts the floor on the canvas, in place of what was there. Enlarging it takes a while, so once the view holds still an enlarged copy is kept.
  underlay(l, t, w, h) {
    const {c, ground, canvas, times} = this, key = [l, t, w, h, times, this.frost?.stamp, this.hour?.stamp].join(), size = [w * times, h * times];
    const drop = kept => { if (kept) kept.width = 0, kept.of = null; };  // gives back its memory, and lets go of the floor it was made from
    if (!ground) return drop(canvas.kept), c.setTransform(1, 0, 0, 1, 0, 0), c.clearRect(0, 0, ...size);
    const paint = k => {
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.imageSmoothingEnabled = false;
      k.globalCompositeOperation = 'copy';
      k.drawImage(ground, l - ground.reach[0], t - ground.reach[1], w, h, 0, 0, ...size);
      k.globalCompositeOperation = 'source-over';
      if (this.frost) k.drawImage(this.frost.canvas, (l - ground.reach[0]) / 2, (t - ground.reach[1]) / 2, w / 2, h / 2, 0, 0, ...size);  // the snow that lies on it, at half the size
      if (this.hour?.stamp) this.hour.ground(k, this, l, t);
    };
    const kept = canvas.kept ??= document.createElement('canvas');
    if (kept.of !== ground || kept.key !== key) {
      const still = this.was === key;
      this.was = key;
      if (!still) {
        if (kept.of !== ground || kept.width !== size[0] || kept.height !== size[1]) drop(kept);
        return paint(c);
      }
      if (kept.width !== size[0] || kept.height !== size[1]) Object.assign(kept, {width: size[0], height: size[1]});
      paint(kept.getContext('2d'));
      Object.assign(kept, {of: ground, key});
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'copy';
    c.drawImage(kept, 0, 0);
    c.globalCompositeOperation = 'source-over';
  }

  // Until all it shows is loaded nothing is drawn, so that nobody sees a gap. What was on the canvas stays, unless that was something else.
  waiting() {
    if (this.whole || !loaded) return false;
    const names = [...this.floor, ...this.things, ...this.moving].flatMap(t => [t.img ? null : t.name, t.dark]).filter(n => typeof n === 'string');
    if (![...names, ...this.people.map(p => p.look ?? this.look(p))].filter(waits).length && !(this.paint(), [...this.short ?? []].some(waits))) return !(this.whole = true);
    const {canvas} = this;
    if (canvas.shows !== this.under) canvas.getContext('2d').setTransform(1, 0, 0, 1, 0, 0), canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    return true;
  }

  draw() {
    const {c} = this, [l, t, r, b] = this.part;
    if (this.waiting()) return;
    this.canvas.shows = this.under;
    this.sitters = [];
    this.crown = null;
    this.paint();
    this.hour?.turn();
    this.air?.(0);  // a new scene has its snow from the start
    this.underlay(l, t, r - l, b - t);
    c.setTransform(this.times, 0, 0, this.times, -l * this.times, -t * this.times);
    c.imageSmoothingEnabled = false;
    if (this.behind) c.save(), this.behind(c), c.restore();  // weather far off, behind all that stands here
    const people = this.people.map(p => ({...p, name: p.look ?? this.look(p), order: p.x + p.y + 1 + (p.trip || p.stands ? .02 : 0)}));
    const all = [...this.things, ...this.moving, ...people].filter(t => !gone(t)).sort((a, b) => a.order - b.order);
    const edged = new Set(), hour = this.hour?.stamp ? this.hour : null;  // the light of the hour, when it isn't plain day
    hour?.beams(c, this);
    for (const t of all) {
      if (this.glow.has(t.group) && !edged.has(t.group)) edged.add(t.group), this.edge(t.group, all.filter(o => o.group === t.group), this.glow.get(t.group));
      if (this.glow.has(t.rim) && !edged.has(t.rim)) edged.add(t.rim), this.rim(all.filter(o => o.rim === t.rim), this.glow.get(t.rim));
      if (t.moves) c.globalAlpha = t.fade;
      if (t.draw) t.draw(c, this, hour);  // it paints itself, such as light over all of the picture, for which figures side by side would take far too long
      else if (hour && !t.bright) this.lighted(hour, t);  // what's `bright` looks the same at night
      else if (t.img) this.figure(t);
      else t.seat === undefined ? this.sprite(t.name, t.x, t.y, t.z ?? 0, t.moves, t.dim ? dimmed(t.name, t.dim) : sheet) : this.sitter(t);
      if (t.moves) c.globalAlpha = 1;
      const dusk = !hour && this.dusk.get(t.group), dark = dusk && !t.img && greyed(t.dark ?? t.name);
      if (dusk && t.img && t.dark) c.globalAlpha = dusk, this.figure({...t, img: t.dark}), c.globalAlpha = 1;  // a picture brings its own
      if (dark) {
        c.globalAlpha = dusk;
        this.sprite(t.dark ?? t.name, t.x, t.y, t.z ?? 0, false, dark);
        c.globalAlpha = 1;
      }
      const cap = !t.moves && this.caps?.where.get(t.img ?? t.name);
      if (cap) this.cap(t, cap);
    }
    this.shine('air');
    if (this.crown) {  // whoever leads the chat
      const [sx, sy, w, h, ax, ay] = WHERE.crown;
      c.drawImage(sheet, sx, sy, w, h, Math.round(this.crown[0] - ax), Math.round(this.crown[1] - ay), w, h);
    }
    for (const p of people) if (p.mark) this.sprite(`mark-${p.mark}`, p.x + .5, p.y + .5, (p.image ? 32 : 24) + (p.lead ? 15 : 6) + (Math.floor(this.clock * 2 + p.x) % 2));
    this.over?.(c);
  }

  // Light in flat steps, like the rest of the picture: from a window onto the floor, or around a lamp.
  shine(where) {
    const {c} = this;
    c.save();
    c.globalCompositeOperation = 'source-atop';  // only on what's drawn, so no glow hangs in the dark outside
    for (const l of this.lights) if (l.where === where) {
      if (l.kind === 'window') {
        for (const [a, b, alpha] of [[0, 3.8, .16], [0, 2.4, .12]]) {
          c.fillStyle = `rgba(150,190,215,${alpha})`;
          const at = (u, v) => l.side === 'l' ? px(v, l.u + u + v * .35) : px(l.u + u + v * .35, v);
          this.shape([at(.2, a), at(1.8, a), at(1.8, b), at(.2, b)]);
        }
      } else {
        const [x, y] = px(l.x, l.y, l.z ?? 0);
        for (const [r, alpha] of [[l.r, .05], [l.r * .66, .07], [l.r * .36, .1]]) {
          c.fillStyle = `rgba(${l.ink ?? '255,178,84'},${alpha})`;
          for (let v = -r; v < r; v += 2) {  // two-pixel rows keep the edge as chunky as the art
            const half = Math.round(Math.sqrt(Math.max(0, r * r - v * v)) * (l.flat ? 2 : 1) / 2) * 2;
            c.fillRect(Math.round(this.left + x) - half, Math.round(this.top + y + v * (l.flat ? .5 : 1)), half * 2, l.flat ? 1 : 2);
          }
        }
      }
    }
    c.restore();
  }

  // A four-sided shape filled row by row, so its edges stay hard.
  shape(points) {
    const p = points.map(([x, y]) => [x + this.left, y + this.top]), ys = p.map(q => q[1]);
    for (let y = Math.ceil(Math.min(...ys)); y < Math.max(...ys); y++) {
      const cuts = [];
      for (let i = 0; i < p.length; i++) {
        const [a, b] = [p[i], p[(i + 1) % p.length]];
        if ((a[1] <= y) !== (b[1] <= y)) cuts.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
      }
      if (cuts.length > 1) this.c.fillRect(Math.round(Math.min(...cuts) / 2) * 2, y, Math.round((Math.max(...cuts) - Math.min(...cuts)) / 2) * 2, 1);
    }
  }

  // Where someone or something is, from the canvas's corner on the page: [left, top, right, bottom]. Null when it isn't drawn.
  box(id) {
    const all = this.sitters.filter(p => p.seat === id).map(p => [p.x, p.y, p.x + p.w, p.y + p.h]);
    for (const t of this.things) if (t.group === id) {
      const [, , w, h, ax, ay] = t.img ? [0, 0, t.img.width, t.img.height, t.ax, t.ay] : WHERE[t.name], [a, b] = px(t.x, t.y, t.z), x = this.left + a - ax, y = this.top + b - ay;
      all.push([x, y, x + w, y + h]);
    }
    return all.length ? [0, 1, 2, 3].map(k => Math[k < 2 ? 'min' : 'max'](...all.map(b => b[k])) * this.zoom) : null;
  }

  // Any size fits. The scene is drawn enlarged by a whole number that is at least big enough, and the browser then
  // shrinks that a little. So edges stay sharp and pixels stay even in between steps. Only a little over a whole number, it's
  // enlarged from the one below instead: a canvas four times the size isn't worth it. Huge ones are enlarged by the browser too:
  // `most` is how many pixels the canvas may have, a few times what's on the screen.
  // Only the part of it that's on the page is drawn. `seen` is that part and `all` as far as you can scroll, both as
  // [left, top, right, bottom] on the page from the scene's corner. True when the canvas moved or changed, so it needs drawing.
  size(zoom, seen, all, most = Math.min(12e6, 3 * innerWidth * innerHeight * (window.devicePixelRatio || 1) ** 2)) {
    const [l, t, r, b] = this.bounds, far = all.map((v, k) => (k < 2 ? Math.floor : Math.ceil)(v / zoom));
    const [lo, hi, from, to] = [[Math.max(l, far[0]), Math.max(t, far[1])], [Math.min(r, far[2]), Math.min(b, far[3])], seen.slice(0, 2).map(v => v / zoom), seen.slice(2).map(v => v / zoom)];
    const wide = [0, 1].map(k => Math.min(hi[k] - lo[k], (Math.ceil((to[k] - from[k]) / STEP) + 1) * STEP));
    const at = [0, 1].map(k => Math.max(lo[k], Math.min(hi[k] - wide[k], Math.floor(from[k] / STEP) * STEP)));
    // The floor is painted a bit further than needed, and never less than before, so it's seldom painted again.
    const had = this.reach ?? this.ground?.reach ?? [Infinity, Infinity, -Infinity, -Infinity];
    this.reach = [...lo.map((v, k) => Math.max([l, t][k], Math.min(had[k], Math.floor(v / 128) * 128))), ...hi.map((v, k) => Math.min([r, b][k], Math.max(had[k + 2], Math.ceil(v / 128) * 128)))];
    const want = Math.max(1, Math.ceil(zoom * (window.devicePixelRatio || 1) - .25)), times = Math.min(want, Math.max(1, Math.floor(Math.sqrt(most / (wide[0] * wide[1])))));
    const key = [zoom, times, ...at, ...wide, all[0], all[1]].join(), {canvas} = this;
    Object.assign(this, {zoom, times, part: [...at, at[0] + wide[0], at[1] + wide[1]]});
    if (canvas.key === key) return false;
    canvas.key = key;
    const [w, h] = wide.map(v => v * times);
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, {width: w, height: h});
    Object.assign(canvas.style, {left: `${at[0] * zoom - all[0]}px`, top: `${at[1] * zoom - all[1]}px`, width: `${wide[0] * zoom}px`, height: `${wide[1] * zoom}px`, imageRendering: want > times ? 'pixelated' : 'auto'});
    return true;
  }

  // Where a spot on the floor is on the page, for labels.
  spot(x, y, z = 0) { const [a, b] = px(x, y, z); return [(this.left + a) * this.zoom, (this.top + b) * this.zoom]; }
}

// Keeps whatever `now()` returns moving: as often as the settings say while light comes up or goes down or anyone is
// on the move, and otherwise 12 pictures a second, which is plenty for pixel art and easy on the battery. A scene can ask for
// more time between two pictures, in ms, with `pace`. While another window has the focus, it's 6. With nothing on show
// it stops, and what's returned starts it again.
export function run(now, calm) {
  let last = performance.now(), seen = last, going = 0;
  const wake = () => { going ||= requestAnimationFrame(tick); };
  const tick = at => {
    going = 0;
    const s = now();
    if (!s || !s.canvas.offsetParent) return;
    wake();
    if (due('world', at, seen)) during('world', () => next(s, at));
  };
  const next = (s, at) => {
    const still = calm(), frame = Math.min(.1, (at - seen) / 1000);
    seen = at;
    const glowing = s.ease(still ? 9 : frame), wait = still || !(s.tick && !s.easy || s.each || s.people.some(p => p.trip)) ? 72 : s.pace ?? 0;
    if (at - last < wait) return glowing && s.draw();
    const dt = Math.min(.25, (at - last) / 1000);
    last = at;
    if (!still) s.step(dt), s.draw();
    else if (s.each) s.each(dt), s.draw();
    else if (glowing) s.draw();
  };
  wake();
  return wake;
}

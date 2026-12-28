// A small 2D scene: sprites on an isometric floor, drawn back to front onto a canvas at a whole-number zoom.
// Game rules only: tiles, things, people who walk, and light. What the agents are doing comes from outside.
import {SHEET, SIZE, WHERE} from './atlas.js';

export const TILE = 16, WALK = 2.1;  // tiles a second at an easy pace
const px = (x, y, z = 0) => [(x - y) * TILE, (x + y) * TILE / 2 - z];

const sheet = Object.assign(new Image(), {src: SHEET});
export const ready = sheet.decode();
let dots = null;  // the sheet's pixels, to tell what's under the pointer
const pixels = () => {
  const k = Object.assign(document.createElement('canvas'), {width: SIZE[0], height: SIZE[1]}).getContext('2d', {willReadFrequently: true});
  k.drawImage(sheet, 0, 0);
  return k;
};
let grey = null;  // the sheet again with its colours and lights gone, for what's dormant. Made when first needed.
function greyed() {
  if (grey || !sheet.complete || !sheet.naturalWidth) return grey;
  const k = pixels(), all = k.getImageData(0, 0, ...SIZE), d = all.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) {
    const v = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
    [d[i], d[i + 1], d[i + 2]] = [22 + v * .36, 21 + v * .36, 31 + v * .38];
  }
  k.putImageData(all, 0, 0);
  return grey = k.canvas;
}

export class Scene {
  constructor(canvas, wide, deep, top = 76) {
    Object.assign(this, {canvas, wide, deep, top, floor: [], things: [], people: [], lights: [], blocked: new Set(), clock: 0, zoom: 1, times: 1, sitters: [], glow: new Map(), edges: new Map(), dim: new Set(), dusk: new Map()});
    this.left = deep * TILE + 12;   // where tile 0, 0 sits in the picture. `top` is the room above it for walls or tall buildings.
    this.w = (wide + deep) * TILE + 24;
    this.h = top + (wide + deep) * TILE / 2 + 14;
    this.c = canvas.getContext('2d');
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
        if (this.blocked.has(k) && k !== key(to)) continue;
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
  }

  // Things stand on whole pixels of the drawing. Whoever is moving may stop in between, or they'd jerk along.
  snap(v, moving) { return moving ? Math.round(v * this.times) / this.times : Math.round(v); }

  sprite(name, x, y, z = 0, moving = false, from = sheet) {
    const s = WHERE[name];
    if (!s) return;
    const [sx, sy, w, h, ax, ay] = s, [a, b] = px(x, y, z);
    this.c.drawImage(from, sx, sy, w, h, this.snap(this.left + a - ax, moving), this.snap(this.top + b - ay, moving), w, h);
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
      w = sw, h = sh, x = this.snap(this.left + a - ax, p.trip), y = this.snap(this.top + b - ay, p.trip);
    }
    this.sitters.push({seat: p.seat, x, y, w, h});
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
    if (p.image && p.trip && 'd' !== p.dir?.[0]) c.translate(2 * x + w, 0), c.scale(-1, 1), c.drawImage(...from, x, y, w, h), c.setTransform(this.times, 0, 0, this.times, 0, 0);
    else c.drawImage(...from, x, y, w, h);
    c.filter = 'none';
    c.globalAlpha = 1;
    if (p.lead) this.crown = [this.left + a, p.pose === 'up' && !p.image ? this.top + b - 20 : y + 1];
    c.imageSmoothingEnabled = false;
  }

  // The same around things that belong together, such as the floors of one building.
  edge(id, parts, glow) {
    const {c} = this, edge = this.outline(`group ${id}`, this.w, this.h, 2, false, m => {
      for (const t of parts) {
        const [sx, sy, w, h, ax, ay] = WHERE[t.name], [a, b] = px(t.x, t.y, t.z);
        m.drawImage(sheet, sx, sy, w, h, Math.round(this.left + a - ax), Math.round(this.top + b - ay), w, h);
      }
    });
    c.globalAlpha = glow;
    c.drawImage(edge, -2, -2);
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
      const to = this.dim.has(id) ? 1 : 0, v = was.get(id) ?? to, next = to ? Math.min(1, v + dt / 1.2) : Math.max(0, v - dt / .5);
      if (next !== v) busy = true;
      this.dusk.set(id, next);
    }
    return busy;
  }

  // Which group of things is at this spot on the page, to the pixel. The one in front wins.
  what(left, top) {
    dots ??= pixels().getImageData(0, 0, ...SIZE);
    const x = Math.floor(left / this.zoom), y = Math.floor(top / this.zoom);
    return [...this.things].sort((a, b) => a.order - b.order).findLast(t => {
      if (t.group === undefined) return false;
      const [sx, sy, w, h, ax, ay] = WHERE[t.name], [a, b] = px(t.x, t.y, t.z);
      const u = x - Math.round(this.left + a - ax), v = y - Math.round(this.top + b - ay);
      return u >= 0 && v >= 0 && u < w && v < h && dots.data[((sy + v) * dots.width + sx + u) * 4 + 3] > 0;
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

  draw() {
    const {c} = this;
    this.sitters = [];
    this.crown = null;
    c.setTransform(this.times, 0, 0, this.times, 0, 0);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, this.w, this.h);
    if (this.ground?.times !== this.times) {  // the floor never changes, so it's painted once
      const under = Object.assign(document.createElement('canvas'), {width: this.w * this.times, height: this.h * this.times, times: this.times});
      this.c = under.getContext('2d');
      this.c.setTransform(this.times, 0, 0, this.times, 0, 0);
      this.c.imageSmoothingEnabled = false;
      for (const t of this.floor) this.sprite(t.name, t.x, t.y);
      this.shine('floor');
      this.c = c;
      if (sheet.complete && sheet.naturalWidth) this.ground = under;
    }
    if (this.ground) c.drawImage(this.ground, 0, 0, this.w, this.h);
    const people = this.people.map(p => ({...p, name: p.look ?? this.look(p), order: p.x + p.y + 1 + (p.trip || p.stands ? .02 : 0)}));
    const all = [...this.things, ...people].sort((a, b) => a.order - b.order);
    const edged = new Set();
    for (const t of all) {
      if (this.glow.has(t.group) && !edged.has(t.group)) edged.add(t.group), this.edge(t.group, all.filter(o => o.group === t.group), this.glow.get(t.group));
      t.seat === undefined ? this.sprite(t.name, t.x, t.y, t.z ?? 0, t.moves) : this.sitter(t);
      const dusk = this.dusk.get(t.group);
      if (!dusk || !greyed()) continue;
      c.globalAlpha = dusk;
      this.sprite(t.dark ?? t.name, t.x, t.y, t.z ?? 0, false, grey);
      c.globalAlpha = 1;
    }
    this.shine('air');
    if (this.crown) {  // whoever leads the chat
      const [sx, sy, w, h, ax, ay] = WHERE.crown;
      c.drawImage(sheet, sx, sy, w, h, Math.round(this.crown[0] - ax), Math.round(this.crown[1] - ay), w, h);
    }
    for (const p of people) if (p.mark) this.sprite(`mark-${p.mark}`, p.x + .5, p.y + .5, (p.up ?? (p.image ? 32 : 24)) + (p.lead ? 15 : 6) + (Math.floor(this.clock * 2 + p.x) % 2));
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
          c.fillStyle = `rgba(255,178,84,${alpha})`;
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
      const [, , w, h, ax, ay] = WHERE[t.name], [a, b] = px(t.x, t.y, t.z), x = this.left + a - ax, y = this.top + b - ay;
      all.push([x, y, x + w, y + h]);
    }
    return all.length ? [0, 1, 2, 3].map(k => Math[k < 2 ? 'min' : 'max'](...all.map(b => b[k])) * this.zoom) : null;
  }

  // Any size fits. The scene is drawn enlarged by a whole number that is at least big enough, and the browser then
  // shrinks that a little. So edges stay sharp and pixels stay even in between steps. Huge ones are enlarged by the browser instead.
  size(zoom) {
    const want = Math.max(1, Math.ceil(zoom * (window.devicePixelRatio || 1) - .02)), most = Math.max(1, Math.floor(Math.sqrt(12e6 / (this.w * this.h))));
    const times = Math.min(want, most);
    this.zoom = zoom;
    if (this.times === times && this.canvas.width === this.w * times && this.canvas.height === this.h * times && this.canvas.at === zoom) return;
    this.times = times;
    if (this.canvas.width !== this.w * times || this.canvas.height !== this.h * times) Object.assign(this.canvas, {width: this.w * times, height: this.h * times});
    this.canvas.at = zoom;
    Object.assign(this.canvas.style, {width: `${this.w * zoom}px`, height: `${this.h * zoom}px`, imageRendering: want > most ? 'pixelated' : 'auto'});
  }

  // Where a spot on the floor is on the page, for labels.
  spot(x, y, z = 0) { const [a, b] = px(x, y, z); return [(this.left + a) * this.zoom, (this.top + b) * this.zoom]; }
}

// Keeps whatever `now()` returns moving: every frame while light comes up or goes down, 30 pictures a second while
// anyone is on the move, and otherwise 12, which is plenty for pixel art and easy on the battery.
export function run(now, calm) {
  let last = performance.now(), seen = last;
  const tick = at => {
    requestAnimationFrame(tick);
    const s = now(), still = calm(), frame = Math.min(.1, (at - seen) / 1000);
    seen = at;
    if (!s || !s.canvas.offsetParent) return;
    const glowing = s.ease(still ? 9 : frame), wait = still || !(s.tick && !s.easy || s.each || s.people.some(p => p.trip)) ? 80 : 32;
    if (at - last < wait) return glowing && s.draw();
    const dt = Math.min(.25, (at - last) / 1000);
    last = at;
    if (!still) s.step(dt), s.draw();
    else if (s.each) s.each(dt), s.draw();
    else if (glowing) s.draw();
  };
  requestAnimationFrame(tick);
}

// A building with several chats, seen all at once: one floor plan, where the room of each chat branches off the room of
// the chat that started it, down a corridor to its door. It stands in for a room's scene, so it can be panned, zoomed,
// pointed at and labelled like one. Each room is a scene of its own, drawn onto this one.
import {Scene} from './scene.js';
import {door, hash} from './room.js';

// In tiles. A back wall hides about four tiles behind it, so rooms stay further apart than that.
const APART = 5, HALL = 6, WIDE = 2;
const ABOVE = 64, BELOW = 48, SIDE = 40;  // in pixels of the drawing, around it all

// Where each room's corner goes, and the tiles of corridor. `rooms` is [{scene, deep}], each after the one that started it.
function plan(rooms) {
  const above = [];
  for (const r of rooms) {
    r.kids = [];
    above[r.deep - 1]?.kids.push(r);
    above[r.deep] = r;
  }
  // A room's branch is as wide as it needs itself, or as those off it need side by side.
  const span = r => r.span = Math.max(r.scene.wide, r.kids.reduce((n, k) => n + span(k) + APART, -APART));
  const corridor = new Map();
  const run = (x0, y0, x1, y1) => {
    for (let x = Math.min(x0, x1); x < Math.max(x0, x1) + WIDE; x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) corridor.set(`${x},${y}`, [x, y]);
  };
  const place = (r, x, y) => {
    r.at = [x + Math.floor((r.span - r.scene.wide) / 2), y];
    if (!r.kids.length) return;
    const front = y + r.scene.deep, next = front + HALL;
    let from = x + Math.floor((r.span - r.kids.reduce((n, k) => n + k.span + APART, -APART)) / 2);
    const doors = r.kids.map(k => {
      place(k, from, next);
      from += k.span + APART;
      return k.at[0] + door(k.scene)[0];
    });
    const stem = r.at[0] + Math.floor(r.scene.wide / 2) - 1;
    run(stem, front, stem, front + 1);
    for (const row of [1, 2]) run(Math.min(stem, ...doors), front + row, Math.max(stem, ...doors), front + row);  // the hallway they all open off
    for (const d of doors) run(d, front + 1, d, next - 1);
  };
  span(rooms[0]);
  place(rooms[0], 0, 0);
  return [...corridor.values()].sort(([a, b], [c, d]) => a + b - c - d);
}

export class Wings extends Scene {
  constructor(canvas, house) {
    super(canvas, 1, 1);
    Object.assign(this, {house, rooms: [], halls: [], left: 0, top: 0});
  }

  // `rooms` is [{id, scene, deep, dormant}], `here` the chat we're in.
  arrange(rooms, here) {
    this.halls = plan(rooms);
    const on = (x, y) => [(x - y) * 16, (x + y) * 8];
    for (const r of rooms) {
      const [a, b] = on(...r.at);
      Object.assign(r, {x: a - r.scene.left, y: b - r.scene.top, w: r.scene.w, h: r.scene.h});
    }
    const marks = this.halls.map(t => on(...t));
    const least = k => Math.min(...rooms.map(r => r[k]), ...marks.map(m => m[+(k === 'y')] - (k === 'x' ? 16 : 0)));
    const most = (k, size) => Math.max(...rooms.map(r => r[k] + r[size]), ...marks.map(m => m[+(k === 'y')] + 16));
    const left = SIDE - least('x'), top = ABOVE - least('y');
    Object.assign(this, {rooms, here, left, top, w: most('x', 'w') + left + SIDE, h: most('y', 'h') + top + BELOW, people: rooms.flatMap(r => r.scene.people)});
    for (const r of rooms) r.x += left, r.y += top;
    this.back = [...rooms].sort((p, q) => p.at[0] + p.at[1] - q.at[0] - q.at[1]);  // back to front
    this.bounds = [0, 0, this.w, this.h];
    const mine = this.wing(here);
    this.each = mine.scene.each ? dt => mine.scene.each?.(dt) : null;
  }

  wing(id) { return this.rooms.find(r => r.id === id); }

  step(dt) {
    this.clock += dt;
    for (const r of this.rooms) r.scene.step(dt);
  }

  // Each room lights up its own. What every room has, its door and rack, only does so in ours.
  ease(dt) {
    return this.rooms.map(r => {
      r.scene.lit = r.id === this.here || this.people.some(p => p.seat === this.lit) ? this.lit : undefined;
      return r.scene.ease(dt);
    }).includes(true);
  }

  draw() {
    const {c} = this, [l, t, r, b] = this.part;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.times, 0, 0, this.times, -l * this.times, -t * this.times);
    c.imageSmoothingEnabled = false;
    this.base(this.rooms[0]);
    const open = new Set(this.halls.map(String));
    for (const [x, y] of this.halls) {
      this.sprite(`floor-parquet-${Math.floor(hash(x * 31 + y * 17) * 4)}`, x, y);
      if (!open.has(`${x},${y + 1}`)) this.sprite('lip-r', x, y + 1.06);
      if (!open.has(`${x + 1},${y}`)) this.sprite('lip-l', x + 1.06, y);
    }
    const area = this.rooms.reduce((n, r) => n + r.w * r.h, 0);  // their canvases share so many pixels, by size
    for (const room of this.back) {
      const s = room.scene;
      s.zoom = this.zoom;
      if (room.x > r || room.x + room.w < l || room.y > b || room.y + room.h < t) continue;
      const all = [0, 0, room.w * this.zoom, room.h * this.zoom];
      s.size(this.zoom, all, all, 12e6 * room.w * room.h / area);
      s.draw();
      c.imageSmoothingEnabled = s.times > this.times;
      c.filter = room.dormant ? 'grayscale(.9) brightness(.65)' : 'none';
      c.drawImage(s.canvas, room.x, room.y, room.w, room.h);
      c.filter = 'none';
    }
  }

  // A gold base that sticks out from under a room, a step all round.
  base({at: [x, y], scene: {wide, deep}}) {
    for (const [colour, out] of [['#eba349', 1.25], ['#7a5320', .6]]) {
      const [a, b, c, d] = [x - out, y - out, x + wide + out, y + deep + out];
      this.c.fillStyle = colour;
      this.shape([[a, b], [c, b], [c, d], [a, d]].map(([u, v]) => [(u - v) * 16, (u + v) * 8]));
    }
  }

  // What's at this spot on the page, from the drawing's corner: {chat, agent}, the room in front winning.
  hit(left, top) {
    for (const r of [...this.back].reverse()) {
      const x = left - r.x * this.zoom, y = top - r.y * this.zoom, s = r.scene, k = s.canvas.width / r.w / this.zoom;
      if (x < 0 || y < 0 || x >= r.w * this.zoom || y >= r.h * this.zoom) continue;
      const agent = s.who(x, y) ?? s.what(x, y);
      if (agent !== undefined || s.c.getImageData(Math.floor(x * k), Math.floor(y * k), 1, 1).data[3]) return {chat: r.id, agent};
    }
    return null;
  }

  // Where a room, or someone or something in one, is from the drawing's corner on the page.
  box(id) {
    const at = (r, [a, b, c, d]) => [a + r.x * this.zoom, b + r.y * this.zoom, c + r.x * this.zoom, d + r.y * this.zoom];
    const whole = this.wing(id);
    if (whole) return at(whole, [0, 0, whole.w * this.zoom, whole.h * this.zoom]);
    for (const r of [this.wing(this.here), ...this.rooms]) {
      const found = r.scene.box(id);
      if (found) return at(r, found);
    }
    return null;
  }

  // Where a spot of room `r`, as its scene has it on the page, is in the whole.
  from(r, [x, y]) { return [x + r.x * this.zoom, y + r.y * this.zoom]; }
}

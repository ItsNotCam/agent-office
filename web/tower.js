// A building with several chats, seen all at once: their rooms stacked on top of each other, the chat that started them
// all on the ground floor, and the elevator's shaft up the side. It stands in for a room's scene, so it can be scrolled,
// zoomed, pointed at and labelled like one. Each floor is a scene of its own, drawn onto this one.
import {Scene} from './scene.js';

const SHAFT = 34, ABOVE = 56, BELOW = 44, OVERLAP = 30;  // in pixels of the drawing

export class Tower extends Scene {
  constructor(canvas, house) {
    super(canvas, 1, 1);
    Object.assign(this, {house, floors: [], left: 0, top: 0, car: null});
  }

  // `floors` is [{id, scene, dormant}] from the ground up, `here` the chat the elevator is at.
  stack(floors, here) {
    const wide = Math.max(...floors.map(f => f.scene.w));
    let y = ABOVE;
    for (const f of [...floors].reverse()) {
      Object.assign(f, {x: SHAFT + Math.round((wide - f.scene.w) / 2), y, w: f.scene.w, h: f.scene.h});
      y += f.h - OVERLAP;
    }
    const mine = this.storey.call({floors}, here);
    Object.assign(this, {floors, here, w: SHAFT + wide + 12, h: y + OVERLAP + BELOW, tallest: Math.max(...floors.map(f => f.h)), people: floors.flatMap(f => f.scene.people)});
    this.bounds = [0, 0, this.w, this.h];
    this.each = mine.scene.each ? dt => mine.scene.each?.(dt) : null;
    this.car ??= this.stop();
  }

  storey(id) { return this.floors.find(f => f.id === id); }
  stop() { const f = this.storey(this.here); return f.y + f.h - 62; }  // where the car waits

  step(dt) {
    this.clock += dt;
    for (const f of this.floors) f.scene.step(dt);
    this.car += (this.stop() - this.car) * Math.min(1, dt * 7);
  }

  // Each floor lights up its own. What every room has, its door and rack, only does so on ours.
  ease(dt) {
    return this.floors.map(f => {
      f.scene.lit = f.id === this.here || this.people.some(p => p.seat === this.lit) ? this.lit : undefined;
      return f.scene.ease(dt);
    }).includes(true);
  }

  draw() {
    const {c} = this, [l, t, r, b] = this.part;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.times, 0, 0, this.times, -l * this.times, -t * this.times);
    c.imageSmoothingEnabled = false;
    this.shaft();
    for (const f of this.floors) {  // from the ground up, so each floor is in front of the one below
      f.scene.zoom = this.zoom;
      if (f.y > b || f.y + f.h < t) continue;
      const all = [0, 0, f.w * this.zoom, f.h * this.zoom];
      f.scene.size(this.zoom, all, all);
      f.scene.draw();
      c.imageSmoothingEnabled = f.scene.times > this.times;
      c.filter = f.dormant ? 'grayscale(.9) brightness(.65)' : 'none';
      c.drawImage(f.scene.canvas, f.x, f.y, f.w, f.h);
      c.filter = 'none';
    }
  }

  shaft() {
    const {c} = this, top = ABOVE, high = this.h - ABOVE - BELOW / 2, box = (colour, x, y, w, h) => { c.fillStyle = colour; c.fillRect(x, Math.round(y), w, h); };
    box('#545767', 8, top, 18, high);
    box('#22232f', 10, top + 2, 14, high - 4);
    box('#383a49', 16, top + 2, 2, this.car - top);  // the cable
    box('#15111d', 5, this.car - 1, 24, 36);
    box('#eba349', 6, this.car, 22, 34);
    box('#fbd07d', 6, this.car, 22, 2);
    box('#96601c', 9, this.car + 6, 16, 28);
    box('#eba349', 16, this.car + 6, 2, 28);
  }

  // What's at this spot on the page, from the drawing's corner: {chat, agent}, the floor in front winning.
  hit(left, top) {
    for (const f of [...this.floors].reverse()) {
      const x = left - f.x * this.zoom, y = top - f.y * this.zoom, s = f.scene, k = s.canvas.width / f.w / this.zoom;
      if (x < 0 || y < 0 || x >= f.w * this.zoom || y >= f.h * this.zoom) continue;
      const agent = s.who(x, y) ?? s.what(x, y);
      if (agent !== undefined || s.c.getImageData(Math.floor(x * k), Math.floor(y * k), 1, 1).data[3]) return {chat: f.id, agent};
    }
    return null;
  }

  // Where a floor, or someone or something on one, is from the drawing's corner on the page.
  box(id) {
    const at = (f, [a, b, c, d]) => [a + f.x * this.zoom, b + f.y * this.zoom, c + f.x * this.zoom, d + f.y * this.zoom];
    const whole = this.storey(id);
    if (whole) return at(whole, [0, 0, whole.w * this.zoom, whole.h * this.zoom]);
    for (const f of [this.storey(this.here), ...this.floors]) {
      const found = f.scene.box(id);
      if (found) return at(f, found);
    }
    return null;
  }

  // Where a spot of floor `f`, as its scene has it on the page, is in the tower's.
  from(f, [x, y]) { return [x + f.x * this.zoom, y + f.y * this.zoom]; }
}

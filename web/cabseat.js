// What runs on the line, seen from the ride: where the eyes of a passenger are, in front or behind it all, and drawing the trains. `on` is what goes with the ride, see cab.js.
import {WHERE} from './atlas.js';
import {calm} from './common.js';

const EYE = .5, SEAT = .5;   // how far the eyes are above the track, and in front of the middle of the coach
const BEHIND = 2.4, OVER = 1.5, UNDER = .75, ASIDE = .2;   // from outside: how far behind the train the eyes are, how high, and how high and how far round to the side for one that hangs
export const SEEN = 60;  // tiles. What moves isn't drawn further off

// Where the eyes are, and which way they look, in the cab of train `on.train`.
export function look(on, s, dt) {
  const n = Math.min(on.train, s.trains.many - 1), d = s.trains.front(n), was = on.d, here = on.at(d + SEAT, .45), ahead = on.at(d + SEAT + 1.1, .45), long = s.site.rail.long;
  const moved = was === undefined ? 0 : ((d - was + long / 2) % long + long) % long - long / 2, pace = dt > 0 ? Math.max(0, Math.min(4, moved / dt)) : 0;
  on.d = d;
  on.push = (on.push ?? 0) + ((dt > 0 ? (pace - on.pace) / dt : 0) - (on.push ?? 0)) * Math.min(1, dt * 5);
  on.pace = on.pace + (pace - on.pace) * Math.min(1, dt * 12);
  const bend = Math.atan2(Math.sin(ahead.way - here.way), Math.cos(ahead.way - here.way)), still = calm(), lean = still ? 0 : bend * .1 * Math.min(1, on.pace / 2);
  on.lean += (lean - on.lean) * Math.min(1, dt * 3);
  const shake = still ? 0 : Math.sin(d * 17.5) * .0022 * Math.min(1, on.pace), way = here.way + bend * .35 + on.yaw, nod = Math.atan2(ahead.z - here.z, 1.1) * .8 + on.nod - .035;
  const [c, w, e, f] = [Math.cos(way), Math.sin(way), Math.cos(nod), Math.sin(nod)], [a, b] = [Math.cos(on.lean), Math.sin(on.lean)];
  const go = [c * e, w * e, f], side = [-w, c, 0], up = [-c * f, -w * f, e];
  return {n, d, eye: [here.x, here.y, here.z + s.trains.up + EYE + shake], go, flat: side, side: side.map((v, k) => v * a + up[k] * b), up: up.map((v, k) => v * a - side[k] * b), ahead: [Math.cos(here.way + bend * .5), Math.sin(here.way + bend * .5), Math.sin(nod - on.nod)], dug: on.inside(d + SEAT), way: here.way + bend * .35};
}
// The same from outside: behind the train, over the track that it has passed, and as far round it as you turn. In a tunnel there's no room to do so.
export function chase(on, s, dt, {n, d}) {
  const {coaches, gap, up} = s.trains, {land: {high, hung}} = s.site, long = coaches.length * gap, mid = on.at(d - (coaches.length - 1) * gap / 2, .8), tail = d - long + gap / 2 - BEHIND, last = on.at(tail, .8);
  const track = [];
  let dug = false;
  for (let k = tail - .6; k < d + 3.5; k += .5) track.push(on.at(k)), dug ||= on.inside(k) > 0;
  on.low = on.low === undefined ? +dug : on.low + (dug - on.low) * Math.min(1, dt * 2.6);
  const free = 1 - on.low * on.low * (3 - 2 * on.low), to = [mid.x, mid.y, mid.z + up + .35], from = [last.x - to[0], last.y - to[1], last.z + up + .62 - to[2] + ((hung ? UNDER : OVER) - .62) * free];
  // Dragging goes round the middle of the train. In a tunnel the eyes may look up as steeply as it climbs, or they'd be above its roof.
  const flat = Math.hypot(from[0], from[1]), far = Math.hypot(...from), a = Math.atan2(from[1], from[0]) + (on.yaw + (hung ? ASIDE : 0)) * free, b = Math.max(-.05 - 1.3 * (1 - free), Math.min(1.35, Math.atan2(from[2], flat) - on.nod * free)), way = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
  const reach = room(on, s, dt, to, way, far, free < .5), eye = to.map((v, k) => v + way[k] * reach);
  // Trees keep off the line, so away from it you look over them.
  const off = Math.min(1, Math.max(0, Math.min(...track.map(p => Math.hypot(p.x - eye[0], p.y - eye[1]))) - 1.2) / 1.2);
  eye[2] = Math.max(eye[2], (high(eye[0], eye[1]) / 16 + .3 + 2.5 * off * off * (3 - 2 * off)) * free + eye[2] * (1 - free));
  const go = to.map((v, k) => v - eye[k]), l = Math.hypot(...go), [x, y, z] = go.map(v => v / l), h = Math.hypot(x, y), side = [-y / h, x / h, 0];
  return {n, d, eye, go: [x, y, z], flat: side, side, up: [-x * z / h, -y * z / h, h], ahead: [x, y, z], dug: on.inside(tail), way: mid.way};
}
// How far out of the middle of the train the eyes can be, with no house before them. They come closer sooner than they go back.
export function room(on, s, dt, to, way, far, free) {
  const reach = far * (free ? 1 : clear(on, s, to, way, far));
  return on.reach = on.reach === undefined || free ? reach : on.reach + (reach - on.reach) * Math.min(1, dt * (reach < on.reach ? 9 : 2));
}
// How much of the way out of the middle of the train is clear of houses.
function clear(on, s, [x, y, z], way, far) {
  if (on.walls?.of !== s.things) on.walls = Object.assign(s.things.filter(t => WHERE[t.name]?.[6] > 1).map(t => { const [, , , h, , , w, d] = WHERE[t.name]; return [t.x - .3, t.y - .3, t.x + w + .3, t.y + d + .3, ((t.z ?? 0) + h - (w + d) * 8) / 16 + .3]; }), {of: s.things});
  const near = on.walls.filter(([l, t, r, b]) => l < x + far && r > x - far && t < y + far && b > y - far);
  for (let f = .15; f < 1; f += .03) { const [p, q, h] = [x + way[0] * far * f, y + way[1] * far * f, z + way[2] * far * f]; if (near.some(([l, t, r, b, top]) => p > l && p < r && q > t && q < b && h < top)) return Math.max(.3, f - .05); }
  return 1;
}
// Draws every coach in view, seen from `ex, ey`: `place(x, y, z, way, tilt)` says where the next one is, and `show(art)` draws it. `within(n)` is whether you're in train `n`, whose first coach is round you then.
export function trains(on, s, [ex, ey], within, inView, place, show) {
  const {many, coaches, gap, up, climb} = s.trains, reach = coaches.length / 2 * gap;
  for (let n = 0; n < many; n++) {
    const front = s.trains.front(n), middle = on.at(front - reach + gap / 2);
    if (Math.hypot(middle.x - ex, middle.y - ey) > SEEN + reach) continue;  // most of them are somewhere else
    coaches.forEach((art, k) => {
      if (!k && within(n)) return;
      const p = on.at(front - k * gap, .5);
      if (Math.hypot(p.x - ex, p.y - ey) < SEEN && inView(p.x, p.y, 1.2)) place(p.x, p.y, p.z + up, p.way, climb(front - k * gap)), show(art, front - k * gap);
    });
  }
}
// Where a train is, in words.
export function stopping(on, s, n) {
  const {stopped, from, to} = s.trains.leg(n);
  return `${stopped ? 'Now at' : 'Next stop'} ${on.names.get((stopped ? from : to).key) ?? ''}`;
}

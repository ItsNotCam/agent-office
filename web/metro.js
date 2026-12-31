// The city's metro: one raised track past the front of the city, a station on it, and a train that goes one way, then back. A futuristic one hangs from a
// beam instead.
import {PITCH, clear, dice, reach} from './traffic.js';

const TOP = 1.9, GAIN = .4, BRAKE = .5;        // tiles/s, tiles/s²
const DWELL = 7, REST = [14, 22], CAR = 2.3;   // seconds at the station, and out of sight at most and least. Tiles from one car to the next
const HIGH = 29, PACE = .8;                    // the platform, and tiles/s on foot
const BACK = .25;                              // where the platform starts in its block
const line = n => PITCH * n;                   // the track is over the edge of the blocks across the street from the nearest row
export const station = n => [Math.floor((n - 1) / 2), n];  // the block it's on

// The way from the street to a train door: up the stairs, along the platform and in. [x, y, z] counted from the block.
const way = u => [[4.3, 3.6, 1], [4.3, 1.9, HIGH], [4.3, 1.5, HIGH], [u, 1.5, HIGH], [u, 1, HIGH]];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const DOOR = [.9, 2, 3.2], waiting = u => way(u).slice(0, 4).reduce((d, p, k, all) => k ? d + far(all[k - 1], p) : 0, 0), whole = u => waiting(u) + .5;

export class Metro {
  constructor(n) {
    const {mid, to} = reach(n), half = Math.sqrt(Math.max(0, to * to - (line(n) + .5 - mid) ** 2)), stop = station(n)[0] * PITCH + BACK;
    // It starts out at the platform, so there's a train to see at once, also where nothing moves.
    Object.assign(this, {n, from: mid - half - 2 * CAR, to: mid + half, stop, x: stop, dir: 1, speed: 0, dwell: 1, called: false, rest: 0, trips: 0, next: 0, made: 0});
    this.people = DOOR.slice(0, 2).map((u, k) => ({who: k, u, d: waiting(u)}));
  }

  step(dt) {
    for (const parts = Math.ceil(dt / .05), k = {at: 0}; k.at < parts; k.at++) this.tick(dt / parts);
  }

  tick(dt) {
    this.walk(dt);
    if (this.rest > 0) return void (this.rest -= dt);
    if (this.dwell > 0) {
      this.dwell -= dt;
      if (this.dwell <= 0 && this.people.some(p => p.boards && p.d < whole(p.u))) this.dwell = .1;  // nobody is left half way in
      return;
    }
    const room = this.called ? Infinity : (this.stop - this.x) * this.dir;
    this.speed = Math.min(this.speed + GAIN * dt, TOP, Math.sqrt(2 * BRAKE * Math.max(0, room)) + .02);
    this.x += this.dir * Math.min(this.speed * dt, room);
    if (!this.called && room < .02) return this.arrive();
    if (this.dir > 0 ? this.x < this.to : this.x > this.from) return;
    this.dir = -this.dir;
    this.trips++;
    Object.assign(this, {x: this.dir > 0 ? this.from : this.to, called: false, rest: REST[0] + dice(`metro ${this.trips}`) * (REST[1] - REST[0])});
  }

  arrive() {
    Object.assign(this, {x: this.stop, speed: 0, called: true, dwell: DWELL});
    for (const p of this.people) if (!p.leaves && p.d >= waiting(p.u)) p.boards = true;
    const off = Math.floor(dice(`off ${this.trips}`) * 3);
    for (let k = 0; k < off; k++) this.people.push({who: this.made++ % 4, u: DOOR[k], d: whole(DOOR[k]) + .4 + k * .5, leaves: true});  // out after those getting on
  }

  // Up to three people wait. Someone who got off goes the same way back.
  walk(dt) {
    this.next -= dt;
    const free = DOOR.filter(u => !this.people.some(p => p.u === u && !p.leaves));
    if (this.next <= 0 && this.dwell <= 0 && free.length) {
      this.people.push({who: this.made++ % 4, u: free[Math.floor(dice(`door ${this.made}`) * free.length)], d: 0});
      this.next = 5 + dice(`next ${this.made}`) * 12;
    }
    for (const p of this.people) {
      p.moves = p.leaves || p.boards || p.d < waiting(p.u);
      if (p.leaves) p.d -= dt * PACE;
      else p.d = Math.min(p.d + dt * PACE, p.boards ? whole(p.u) : waiting(p.u));
    }
    this.people = this.people.filter(p => p.leaves ? p.d > 0 : !p.boards || p.d < whole(p.u));
  }

  // Where someone is, in tiles, and how much of them shows: they fade in on the street and out at the train.
  where(p) {
    const all = way(p.u), [i, j] = station(this.n);
    let d = Math.max(0, Math.min(p.d, whole(p.u))), k = 1;
    while (k < all.length - 1 && d > far(all[k - 1], all[k])) d -= far(all[k - 1], all[k++]);
    const [a, b] = [all[k - 1], all[k]], f = far(a, b) ? d / far(a, b) : 0, [x, y, z] = a.map((v, c) => v + (b[c] - v) * f);
    return {x: i * PITCH + x, y: j * PITCH + y, z, fade: Math.max(0, Math.min(1, p.d * 3, (whole(p.u) - p.d) * 3))};
  }
}

// Everything of it goes over the streets it passes, and nothing in the city stands in front. So it's drawn after all that, in this order.
const ORDER = {pier: 9000, track: 9100, train: 9200, beam: 9250, station: 9300, people: 9400};

// `name` gives the sprite for each part of it, or null to leave that one out. The parts are 'track', 'pier', 'station', 'car', 'front' and 'back',
// and for trains that hang (`hung`) 'beam', 'pylon', 'station', 'tube-rear', 'tube-front' and 'tube-back'.
const own = part => `metro-${part}`;
// Which type runs, when whoever calls doesn't say. trains.js can't be asked from here: it reads the browser's settings as soon as it's loaded,
// which a worker can't, and a worker loads this along with the biomes.
const hanging = () => globalThis.localStorage?.getItem('train-type') === 'futuristic';
export function build(s, n, name = own, hung = hanging()) {
  const y = line(n), {mid, to} = reach(n), [i] = station(n), [track, pier] = hung ? ['beam', 'pylon'] : ['track', 'pier'];
  const stand = (part, x, v, order) => name(part) && Object.assign(s.put(name(part), x, v, {solid: false}), {order: order + x * .01, moves: true, fade: clear(n, x + .5, y + .5)});
  for (let x = Math.floor(mid - to); x < mid + to; x++) if (clear(n, x + .5, y + .5) > .02) {
    stand(track, x, y, ORDER[track]);
    if ([0, 4].includes((x % PITCH + PITCH) % PITCH)) stand(pier, x, y, ORDER.pier);
  }
  stand('station', i * PITCH + BACK, y + 1, ORDER.station);
}

// The train and the people on the platform, as sprites for this moment. `add` is (name, x, y, z, order, fade).
export function show(m, clock, add, name = own, walker = 'walker', hung = hanging()) {
  const y = line(m.n), end = m.dir > 0 ? 'front' : 'back', cars = hung ? ['tube-rear', `tube-${end}`] : ['car', end];
  if (m.rest <= 0) [m.x, m.x + CAR].forEach((x, k) => {
    const fade = clear(m.n, x + 1, y + .5), art = name(cars[k]);
    if (art && fade > .02) add(art, x, y, 0, ORDER.train + k, fade);
  });
  if (walker) for (const p of m.people) {
    const {x, y: v, z, fade} = m.where(p);
    add(`${walker}-${p.who}-${p.moves ? Math.floor(clock * 5 + p.who) % 2 : 0}`, x - .5, v - .5, z, ORDER.people + v, fade);
  }
}

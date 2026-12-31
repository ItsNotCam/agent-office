// The city's traffic: cars, motorcycles, buses, traffic lights and people on foot. Only the rules, nothing here draws.
// The same city always starts out with the same traffic.
import {dice} from './dice.js';

export const PITCH = 7;                 // a block and the road after it: 5 tiles of block, then a lane each way
const LINE = 3.8, PAST = 8.05;          // in a lane, counted from a block's start: where to wait, and where a junction and its zebras are behind you
const GAP = .35, GAIN = .7, BRAKE = 1.1, SLOW = .65; // tiles between vehicles, tiles/s² speeding up and slowing down, tiles/s round a corner
const GREEN = 5, PAUSE = 1, AMBER = .7; // seconds: how long green lasts at least, and the wait before the others get it
const STOP = 2.9, DWELL = 4.5, BOARD = .9;  // where in a block a bus stops, and seconds: how long for, and to get on
const KERB = 4.85;  // where people wait to cross
const KINDS = {car: {long: .88, top: 1.15}, moto: {long: .86, top: 1.35}, bus: {long: 1.75, top: 1}};
export const LOOKS = {car: ['car-red', 'car-white', 'car-blue', 'car-taxi', 'car-white', 'car-blue'], moto: ['moto-red', 'moto-teal'], bus: ['bus']};
export {dice};
const pick = (all, r) => all[Math.floor(r * all.length)];

// How much of the world is left at a spot, from 1 in the city to 0 far outside, where it has faded away. Roads end there.
export const reach = n => { const W = PITCH * n - 2; return {mid: W / 2, from: W * .66, to: W * .72 + 25}; };
export function clear(n, x, y) {
  const {mid, from, to} = reach(n), t = Math.max(0, Math.min(1, (to - Math.hypot(x - mid, y - mid)) / (to - from)));
  return t * t * (3 - 2 * t);
}

// The most speed that still lets you stop within `room`, or behind someone going at `speed` who may brake.
const safe = (room, speed, dt) => Math.sqrt((BRAKE * dt) ** 2 + speed * speed + 2 * BRAKE * Math.max(0, room)) - BRAKE * dt;

export class Traffic {
  // `shut(way, k, b)` says whether road k is gone where it passes block b. What drives there turns off before it.
  // `looks` are the sprites of each kind of vehicle, and a kind without any doesn't drive. With no `stops` the buses just pass.
  constructor(n, shut = () => false, {looks = LOOKS, walkers = true, stops = true} = {}) {
    Object.assign(this, {n, shut, looks, serves: stops, time: 0, lanes: [], junctions: new Map(), stops: [], walkers: []});
    const {mid, to} = reach(n);
    // Roads are numbered by the block before them. Road -1 and n - 1 run along the city's edges, and one more on each side is out in the haze.
    for (let i = -2; i <= n; i++) for (let j = -2; j <= n; j++) this.junctions.set(`${i},${j}`, {i, j, green: dice(`${i} ${j}`) < .5 ? 'x' : 'y', left: dice(`${j},${i}`) * GREEN, asked: false, inside: new Set(), turner: null, turns: 0});
    for (let k = -2; k <= n; k++) for (const way of ['x', 'y']) for (const back of [false, true]) {
      // Traffic keeps right: towards larger x in the lane nearer us, towards larger y in the one further left.
      const across = k * PITCH + 5 + (way === 'x' ? !back : back), half = Math.sqrt(Math.max(0, to * to - (across + .5 - mid) ** 2));
      if (half < 6) continue;
      // Along a lane `s` always grows the way it drives, and blocks start at every multiple of PITCH.
      const id = `${way}${back ? '-' : '+'}${k}`, at = v => back ? 5 - v : v;
      const lane = {id, way, back, k, across, at, from: Math.min(at(mid - half), at(mid + half)), to: Math.max(at(mid - half), at(mid + half)), all: [], next: dice(id) * 45, made: 0, stops: []};
      if (stops && k >= 0 && k < n && back === (way === 'x')) {  // stops are on the far side of the street, where the bus doesn't hide them all the time
        const b = Math.floor(dice(`stop ${id}`) * n), s = (back ? -b : b) * PITCH + STOP;
        const stop = {way, s, b, k, people: [], next: dice(`wait ${id}`) * 4, made: 0}, before = [...Array(n + 2).keys()].map(v => v - 1).filter(v => back ? v >= b : v <= b);
        if (!before.some(v => shut(way, k, v))) lane.stops.push(stop), this.stops.push(stop);  // where the bus gets to
      }
      this.lanes.push(lane);
    }
    // People walk round a block, or round two or three, but not through the middle of a park.
    for (let c = 0, tries = 0; walkers && c < n * 3 && tries < n * 30; tries++) {
      const r = k => dice(`walk ${tries} ${k}`), i = Math.floor(r(0) * n), j = Math.floor(r(1) * n), i2 = Math.min(n - 1, i + Math.floor(r(2) * 3)), j2 = Math.min(n - 1, j + Math.floor(r(3) * 3));
      const to = (a, b) => Array.from({length: b - a + 1}, (_, k) => a + k);
      if (to(i, i2).some(v => shut('x', j - 1, v) || shut('x', j2, v)) || to(j, j2).some(v => shut('y', i - 1, v) || shut('y', i2, v))) continue;
      const [a, b, c2, d] = [i * PITCH + .5, j * PITCH + .5, i2 * PITCH + 4.5, j2 * PITCH + 4.5], round = [[a, b], [c2, b], [c2, d], [a, d]];
      const leg = Math.floor(r(4) * 4), p = {who: c % 4, round: r(5) < .5 ? round : round.reverse(), leg, along: r(6) * 4, pace: .5 + r(7) * .15};
      c++;
      this.walkers.push(p);
      this.place(p);
    }
    for (let k = 0; k < 2400; k++) this.tick(.05);  // long enough for the streets to fill up
  }

  step(dt) {
    for (const parts = Math.ceil(dt / .05), k = {at: 0}; k.at < parts; k.at++) this.tick(dt / parts);
  }

  tick(dt) {
    this.time += dt;
    for (const j of this.junctions.values()) this.light(j, dt);
    for (const l of this.lanes) this.drive(l, dt);
    for (const s of this.stops) this.wait(s, dt);
    for (const p of this.walkers) this.stroll(p, dt);
  }

  // ---------- junctions ----------

  // Green stays on until someone else wants to cross. Then nobody new may go, and once the junction is empty it's their turn.
  light(j, dt) {
    j.left -= dt;
    if (!j.asked) j.left = Math.max(j.left, 0);
    else if (j.left < -PAUSE && !j.inside.size) Object.assign(j, {green: j.green === 'x' ? 'y' : 'x', left: GREEN, asked: false});
  }
  open(j, way) {
    if (j.green !== way) j.asked = true;
    return !j.turner && j.green === way && (j.left > 0 || !j.asked);
  }
  leave(j, v) {
    j?.inside.delete(v);
    if (j?.turner === v) j.turner = null;
  }
  shows(j, way) { return j.green !== way || j.left < -AMBER ? 'red' : j.left > 0 || !j.asked ? 'green' : 'amber'; }

  // ---------- driving ----------

  junction(l, m) {
    const along = l.back ? -m - 1 : m;
    return this.junctions.get(l.way === 'x' ? `${along},${l.k}` : `${l.k},${along}`);
  }

  // Where the road is gone past junction `j`, the lanes to turn into, as {lane, m, at}: its number for the junction, and how far along to turn.
  bends(l, j, v) {
    const [k, rows] = l.way === 'x' ? [j.i, j.j] : [j.j, j.i], across = l.way === 'x' ? 'y' : 'x';
    if (!this.shut(l.way, l.k, k + !l.back)) return null;
    const ways = this.lanes.filter(o => o.way === across && o.k === k && !this.shut(across, k, rows + !o.back));
    if (dice(`turn ${j.i} ${j.j} ${j.turns}`) < .5) ways.reverse();
    return ways.map(lane => ({lane, m: lane.back ? -rows - 1 : rows, at: this.middle(l, lane, v)}));
  }
  // How far along lane `l` a vehicle is when it's right in the middle of lane `o`, which crosses it.
  middle(l, o, v) { return l.back ? 5 - (o.across + .5 - v.long / 2) : o.across + .5 + v.long / 2; }
  turn(l, v) {
    const {lane, m} = v.turn, s = this.middle(lane, l, v), k = lane.all.findIndex(u => u.s < s);
    l.all.splice(l.all.indexOf(v), 1);
    lane.all.splice(k < 0 ? lane.all.length : k, 0, Object.assign(v, {s, go: m, turn: null, stop: null, wait: 0}));
  }

  // Whether there's space to stop past junction `m` even if everyone ahead has to wait there. So nobody ever stops inside one.
  room(l, ahead, v, m) {
    const next = this.junction(l, m + 1), line = PITCH * (m + 1) + LINE;
    let end = next ? line : Infinity;
    for (const u of [...ahead, v]) {
      if (u.s > line || u.go === m + 1) continue;
      if (u.stop && u.stop.s < line && u.stop.s >= u.s) end = Math.min(end, u.stop.s);
      if (u !== v) end -= u.long + GAP;
    }
    return end - v.long >= PITCH * m + PAST + .05;  // a little to spare, as nobody stops to the inch
  }

  drive(l, dt) {
    l.all.forEach((v, i) => {
      const ahead = l.all[i - 1], m = Math.ceil((v.s - LINE) / PITCH - 1e-6), line = PITCH * m + LINE;
      let most = v.top;
      if (ahead) most = Math.min(most, safe(ahead.s - ahead.long - GAP - v.s, ahead.speed, dt));
      const j = m === v.go ? null : this.junction(l, m);
      if (j && line - v.s < v.speed ** 2 / 2 / BRAKE + v.speed * dt + .15) {
        if (v.go === undefined && !(v.stop && v.stop.s <= line && v.stop.s >= v.s) && this.open(j, l.way)) {
          const ways = this.bends(l, j, v), to = !j.inside.size && ways?.find(o => this.room(o.lane, o.lane.all.filter(u => u.s > PITCH * o.m + LINE + .01), v, o.m));
          if (to || !ways && this.room(l, l.all.slice(0, i), v, m)) v.go = m, j.inside.add(v);
          if (to) v.turn = to, j.turner = v, j.turns++;
        }
        if (v.go !== m) most = Math.min(most, safe(line - v.s, 0, dt));
      }
      if (v.stop) {
        most = Math.min(most, safe(v.stop.s - v.s, 0, dt));
        if (v.stop.s - v.s < .05) {
          v.stop.bus = v;
          v.wait += dt;
          if (v.wait > DWELL && !v.stop.people.some(p => p.board)) v.stop.bus = null, v.stop = null, v.calls++;
        }
      }
      if (this.junction(l, v.go)?.turner === v) most = Math.min(most, Math.max(SLOW, v.speed - BRAKE * dt));
      v.speed = Math.max(0, Math.min(v.speed + GAIN * dt, most));
      v.s += v.speed * dt;
      v.still = v.speed < .02 && !v.wait ? v.still + dt : 0;
      if (!v.stop) v.wait = 0;
      if (v.go !== undefined && !v.turn && v.s - v.long > PITCH * v.go + PAST) this.leave(this.junction(l, v.go), v), v.go = undefined;
    });
    const v = l.all.find(v => v.turn && v.s >= v.turn.at);
    if (v) this.turn(l, v);
    if (l.all[0]?.s > l.to) {
      const v = l.all.shift();
      this.leave(this.junction(l, v.go), v);
    }
    l.next -= dt;
    const last = l.all.at(-1);
    if (l.next > 0 || last && last.s - last.long < l.from + 2.5) return;
    const has = kind => this.looks[kind]?.length, r = k => dice(`${l.id} ${l.made} ${k}`);
    const kind = (l.stops.length || !this.serves) && l.made % 3 === 1 && has('bus') ? 'bus' : r(0) < .27 && has('moto') ? 'moto' : 'car', {long, top} = KINDS[kind];
    if (has(kind)) l.all.push({kind, art: pick(this.looks[kind], r(1)), long, top: top * (.92 + r(2) * .16), s: l.from, speed: top * .8, stop: kind === 'bus' && l.stops[0] || null, wait: 0, calls: 0, still: 0});
    l.next = (l.k < -1 || l.k >= this.n ? 54 : 27) + r(3) * 45;  // quieter further out
    l.made++;
  }

  // Where a vehicle is: the corner furthest from us, and which way it's heading on screen.
  spot(l, v) {
    const along = l.back ? l.at(v.s) : v.s - v.long;
    return l.way === 'x' ? {x: along, y: l.across, dir: l.back ? 'ul' : 'dr'} : {x: l.across, y: along, dir: l.back ? 'ur' : 'dl'};
  }

  // ---------- on foot ----------

  place(p) {
    const a = p.round[p.leg], b = p.round[(p.leg + 1) % 4], way = a[0] === b[0] ? 'y' : 'x', k = way === 'x' ? 0 : 1, back = b[k] < a[k];
    Object.assign(p, {way, back, x: a[0], y: a[1], far: Math.abs(b[k] - a[k])});
    p[way] += back ? -p.along : p.along;
  }

  // They cross at the zebras, along with the traffic that's going their way, and only set off while it's green.
  stroll(p, dt) {
    const at = p.back ? 5 - p[p.way] : p[p.way], m = Math.floor(at / PITCH), kerb = at - m * PITCH >= KERB;  // counted like in a lane
    if (p.on && !kerb) p.on.inside.delete(p), p.on = null;
    p.waits = false;
    const over = p.back ? -m - 1 : m, side = p[p.way === 'x' ? 'y' : 'x'];
    if (kerb && !p.on && !this.shut(p.way === 'x' ? 'y' : 'x', over, Math.floor(side / PITCH))) {
      const beside = Math.floor((side - 1) / PITCH), j = this.junctions.get(p.way === 'x' ? `${over},${beside}` : `${beside},${over}`);
      if (p.waits = !this.open(j, p.way)) return;
      p.on = j;
      j.inside.add(p);
    }
    p.along += dt * (p.on ? .85 : p.pace);
    if (p.along >= p.far) p.along = 0, p.leg = (p.leg + 1) % 4;
    this.place(p);
  }

  // Up to two people come out and wait at a stop, `out` going from 0 at the door to 1 in the shelter. They get on by walking from 1 to 2.
  wait(s, dt) {
    s.next -= dt;
    if (!s.bus && s.next <= 0 && s.people.length < 2) s.people.push({who: s.made++ % 4, spot: s.people.length, out: 0}), s.next = 3 + dice(`${s.k}${s.way}${s.made}`) * 9;
    s.people.forEach((p, k) => {
      if (s.bus && p.out >= 1 && s.bus.wait > .5 + k * .6) p.board = true;
      if (p.board || p.out < 1) p.out = Math.min(p.board ? 2 : 1, p.out + dt / BOARD);
    });
    s.people = s.people.filter(p => p.out < 2);
  }
}

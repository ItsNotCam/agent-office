// The city's traffic: cars, motorcycles, buses, traffic lights and people on foot. Only the rules, nothing here draws.
// The same city always starts out with the same traffic.
import {hash} from './room.js';

export const PITCH = 7;                 // a block and the road after it: 5 tiles of block, then a lane each way
const LINE = 3.8, PAST = 8.05;          // in a lane, counted from a block's start: where to wait, and where a junction and its zebras are behind you
const GAP = .35, GAIN = .7, BRAKE = 1.1; // tiles between vehicles, tiles/s² speeding up and slowing down
const GREEN = 5, PAUSE = 1, AMBER = .7; // seconds: how long green lasts at least, and the wait before the others get it
const STOP = 2.9, DWELL = 4.5, BOARD = .9;  // where in a block a bus stops, and seconds: how long for, and to get on
const KERB = 4.85;  // where people wait to cross
const KINDS = {car: {long: .88, top: 1.15}, moto: {long: .86, top: 1.35}, bus: {long: 1.75, top: 1}};
const LOOKS = {car: ['car-red', 'car-white', 'car-blue', 'car-taxi', 'car-white', 'car-blue'], moto: ['moto-red', 'moto-teal'], bus: ['bus']};
export const dice = s => hash(`${s} rolled`);  // `hash` barely differs between names that differ only at the end, so they get a longer one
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
  constructor(n) {
    Object.assign(this, {n, time: 0, lanes: [], junctions: new Map(), stops: [], walkers: []});
    const {mid, to} = reach(n);
    // Roads are numbered by the block before them. Road -1 and n - 1 run along the city's edges, and one more on each side is out in the haze.
    for (let i = -2; i <= n; i++) for (let j = -2; j <= n; j++) this.junctions.set(`${i},${j}`, {i, j, green: dice(`${i} ${j}`) < .5 ? 'x' : 'y', left: dice(`${j},${i}`) * GREEN, asked: false, inside: new Set()});
    for (let k = -2; k <= n; k++) for (const way of ['x', 'y']) for (const back of [false, true]) {
      // Traffic keeps right: towards larger x in the lane nearer us, towards larger y in the one further left.
      const across = k * PITCH + 5 + (way === 'x' ? !back : back), half = Math.sqrt(Math.max(0, to * to - (across + .5 - mid) ** 2));
      if (half < 6) continue;
      // Along a lane `s` always grows the way it drives, and blocks start at every multiple of PITCH.
      const id = `${way}${back ? '-' : '+'}${k}`, at = v => back ? 5 - v : v;
      const lane = {id, way, back, k, across, at, from: Math.min(at(mid - half), at(mid + half)), to: Math.max(at(mid - half), at(mid + half)), all: [], next: dice(id) * 45, made: 0, stops: []};
      if (k >= 0 && k < n && back === (way === 'x')) {  // stops are on the far side of the street, where the bus doesn't hide them all the time
        const b = Math.floor(dice(`stop ${id}`) * n), s = (back ? -b : b) * PITCH + STOP;
        const stop = {way, s, b, k, people: [], next: dice(`wait ${id}`) * 4, made: 0};
        lane.stops.push(stop), this.stops.push(stop);
      }
      this.lanes.push(lane);
    }
    // People walk round a block, or round two or three.
    for (let c = 0; c < n * 3; c++) {
      const r = k => dice(`walk ${c} ${k}`), i = Math.floor(r(0) * n), j = Math.floor(r(1) * n), i2 = Math.min(n - 1, i + Math.floor(r(2) * 3)), j2 = Math.min(n - 1, j + Math.floor(r(3) * 3));
      const [a, b, c2, d] = [i * PITCH + .5, j * PITCH + .5, i2 * PITCH + 4.5, j2 * PITCH + 4.5], round = [[a, b], [c2, b], [c2, d], [a, d]];
      const leg = Math.floor(r(4) * 4), p = {who: c % 4, round: r(5) < .5 ? round : round.reverse(), leg, along: r(6) * 4, pace: .5 + r(7) * .15};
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
    return j.green === way && (j.left > 0 || !j.asked);
  }
  shows(j, way) { return j.green !== way || j.left < -AMBER ? 'red' : j.left > 0 || !j.asked ? 'green' : 'amber'; }

  // ---------- driving ----------

  junction(l, m) {
    const along = l.back ? -m - 1 : m;
    return this.junctions.get(l.way === 'x' ? `${along},${l.k}` : `${l.k},${along}`);
  }

  // Whether there's space to stop past junction `m` even if everyone ahead has to wait there. So nobody ever stops inside one.
  room(l, i, m) {
    const v = l.all[i], next = this.junction(l, m + 1), line = PITCH * (m + 1) + LINE;
    let end = next ? line : Infinity;
    for (const u of [...l.all.slice(0, i), v]) {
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
        if (v.go === undefined && !(v.stop && v.stop.s <= line && v.stop.s >= v.s) && this.open(j, l.way) && this.room(l, i, m)) v.go = m, j.inside.add(v);
        else most = Math.min(most, safe(line - v.s, 0, dt));
      }
      if (v.stop) {
        most = Math.min(most, safe(v.stop.s - v.s, 0, dt));
        if (v.stop.s - v.s < .05) {
          v.stop.bus = v;
          v.wait += dt;
          if (v.wait > DWELL && !v.stop.people.some(p => p.board)) v.stop.bus = null, v.stop = null, v.calls++;
        }
      }
      v.speed = Math.max(0, Math.min(v.speed + GAIN * dt, most));
      v.s += v.speed * dt;
      v.still = v.speed < .02 && !v.wait ? v.still + dt : 0;
      if (!v.stop) v.wait = 0;
      if (v.go !== undefined && v.s - v.long > PITCH * v.go + PAST) this.junction(l, v.go)?.inside.delete(v), v.go = undefined;
    });
    if (l.all[0]?.s > l.to) {
      const v = l.all.shift();
      this.junction(l, v.go)?.inside.delete(v);
    }
    l.next -= dt;
    const last = l.all.at(-1);
    if (l.next > 0 || last && last.s - last.long < l.from + 2.5) return;
    const r = k => dice(`${l.id} ${l.made} ${k}`), kind = l.stops.length && l.made % 3 === 1 ? 'bus' : r(0) < .27 ? 'moto' : 'car', {long, top} = KINDS[kind];
    l.all.push({kind, art: pick(LOOKS[kind], r(1)), long, top: top * (.92 + r(2) * .16), s: l.from, speed: top * .8, stop: kind === 'bus' ? l.stops[0] : null, wait: 0, calls: 0, still: 0});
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
    if (kerb && !p.on) {
      const over = p.back ? -m - 1 : m, beside = Math.floor((p[p.way === 'x' ? 'y' : 'x'] - 1) / PITCH), j = this.junctions.get(p.way === 'x' ? `${over},${beside}` : `${beside},${over}`);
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

// What stands and moves on the map of the moon: the domes over its cities first of all, stations with airlocks, a rocket, and rovers on the dust.
import {rng, sheetOf} from '../../ground.js';
import meadow from '../meadow/map.js';
import {CARTS, TRAINS, TRUCKS, rover, station, truck} from './cars.js';
import {bubble, round} from './dome.js';

const {atan2, cos, floor, hypot, max, min, sin, PI} = Math;
const KIT = Object.fromEntries(['default', 'futuristic'].map(type => [type, {train: TRAINS[type], station: (turn, side) => station.back(turn, side), mouth: () => null, up: 0, hung: false}]));

// The flame of a rocket and the dust it blows about.
const flames = [0, 1, 2].map(n => () => { const img = sheetOf(12, 26), c = img.getContext('2d'); for (const [w, h, ink] of [[10, 13 + n * 4, '#e07a34'], [6, 10 + n * 3, '#ffd58a'], [3, 6 + n * 2, '#ffffff']]) for (let y = 0; y < h; y++) { const q = max(1, w * (1 - y / h)); c.fillStyle = ink, c.fillRect(floor(6 - q / 2), y, floor(q), 1); } return {img, ax: 6, ay: 0}; });
const puff = n => { const R = 14 + n * 9, img = sheetOf(2 * R, R + 2), c = img.getContext('2d'); for (let k = 0; k < 90; k++) { const a = k * 2.4, d = R * (.62 + .36 * ((k * 37 % 90) / 90)); c.fillStyle = k % 3 ? '#a3a1af' : '#dedce1', c.fillRect(floor((R + cos(a) * d) / 2) * 2, floor((R / 2 + sin(a) * d / 2) / 2) * 2, 4 - (n > 3) * 2, 2); } return {img, ax: R, ay: R / 2}; };
let art = null;  // made when they're first needed, as a worker loads this file as well

export default {
  ...meadow, autos: CARTS, afloat: [], trains: type => KIT[type] ?? KIT.default,
  still(land, figure, cities, spot, dc) {
    const out = [];
    for (const c of [...cities, dc]) {
      const r = round(c), {back, front} = bubble(r), z = land.high(c.x, c.y), town = c.key === null ? undefined : `town:${c.key}`;
      out.push({...figure(back, c.x, c.y, z, c.x + c.y - r * 1.42 - .2), town}, {...figure(front, c.x, c.y, z, c.x + c.y + r * 1.42 + .2), town});
    }
    for (const {key, x, y, dir, along: [u, v], at} of land.gates) {
      const side = Math.sign(u * dir[1] - v * dir[0]), turn = atan2(v, u), px = x - dir[0] * .98, py = y - dir[1] * .98, z = land.track(at), order = px + py, ahead = Math.sign(dir[0] + dir[1]), town = `town:${key}`, home = land.homes.find(h => h[4] === key);
      out.push({...figure(station.floor(turn, side), px, py, z, order - .3), town}, {...figure(station.front(turn, side), px, py, z, order + ahead * .5), town});
      if (!home) continue;
      const far = hypot(px - home[0], py - home[1]) - home[2], from = .35, long = max(8, (far - from + .25) * 16), mid = from + long / 32;  // the tube to the bubble
      out.push({...figure(station.tube(turn + PI / 2, Math.round(long)), px - dir[0] * mid, py - dir[1] * mid, z, order - ahead * .55), town});
    }
    return out;
  },
  lights: ({high, places = [], homes = []}) => places.filter(p => p.kind === 'pad' || p.kind === 'rocket').map(p => ({x: p.x, y: p.y, z: high(p.x, p.y), r: 34})),
  moving(s, land, unseen, cities) {
    const {gates, trails, places, homes, high} = land, r = rng('rovers'), long = land.line.length * land.step, half = 30 / 16, coach = 1.66;
    art ??= {flames: flames.map(f => f()), puffs: [0, 1, 2, 3, 4, 5].map(puff)};
    const doors = gates.flatMap(({x, y, dir, along: [u, v], at, key}) => {
      const side = Math.sign(u * dir[1] - v * dir[0]), px = x - dir[0] * .98, py = y - dir[1] * .98, ahead = Math.sign(dir[0] + dir[1]), shut = station.door(atan2(v, u), side);
      return [-1, 1].map(e => ({at: at + e * half, thing: {...shut, x: px + u * e * half, y: py + v * e * half, z: land.track(at), order: px + py + ahead * .1, town: `town:${key}`}}));
    });
    const runs = trails.flatMap(({kind, line}, n) => Array.from({length: kind === 'dig' ? 2 : 1}, () => ({line, art: kind === 'dig' || kind === 'drill' ? truck : rover, from: r() * 400, pace: .55 + r() * .25, wait: 6 + r() * 12})));
    const on = (line, u) => { const N = line.length - 1, n = min(N - 1, floor(u)), f = u - n, [a, b] = line[n], [c, d] = line[n + 1], p = line[max(0, n - 3)], q = line[min(N, n + 4)]; return [a + (c - a) * f, b + (d - b) * f, atan2(q[1] - p[1], q[0] - p[0])]; };
    const suits = places.flatMap((p, n) => Array.from({length: p.kind === 'solar' ? 1 : 2}, (_, k) => ({x: p.x, y: p.y, far: p.wide * (.55 + r() * .3), who: floor(r() * 4), from: r() * 99, way: r() * 6.28, z: high(p.x, p.y)})));
    const rocket = places.find(p => p.kind === 'rocket');
    return () => {
      const out = [], t = s.clock;
      // A door is open while a train is in it.
      for (const d of doors) {
        let free = true;
        for (let n = 0; n < s.trains.many && free; n++) { const back = ((s.trains.front(n) + coach / 2 + .5 - d.at) % long + long) % long; free = back > 4 * coach + 1; }
        if (free && !unseen()) out.push(d.thing);
      }
      for (const {line, art: what, from, pace, wait} of runs) {  // there and back, with a stop at both ends
        const last = line.length - 1.01, go = last * .2 / pace, k = (t + from) % (2 * (go + wait)), back = k > go + wait, f = min(1, (back ? k - go - wait : k) / go), soft = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2, e = f * .7 + soft * .3;
        const [x, y, way] = on(line, (back ? 1 - e : e) * last), w = back ? way + PI : way, a = x - sin(w) * .22, b = y + cos(w) * .22;
        out.push({...unseen() ? null : what(w), art: what, way: w, x: a, y: b, z: high(a, b), order: a + b});
      }
      if (unseen()) return out;
      for (const {x, y, far, who, from, way, z} of suits) {  // they walk a bit, stand and look, and walk on: in long low hops
        const k = (t + from) / 9, n = floor(k), f = min(1, (k - n) * 2.2), a = way + n * 2.4, b = a + 2.4, px = cos(a) * far + (cos(b) - cos(a)) * far * f, py = sin(a) * far + (sin(b) - sin(a)) * far * f, hop = f < 1 ? Math.abs(sin((t + from) * 3.4)) * 3 : 0;
        out.push({name: `luna-suit-${who}-${f < 1 ? floor((t + from) * 3.4 / PI) & 1 : 0}`, x: x + px - .5, y: y + py - .5, z: z + hop, order: x + y + px + py, moves: true, fade: 1});
      }
      if (rocket) {  // it stands on its pad, leaves, and comes back
        const {x, y} = rocket, k = (t + 20) % 110, z = high(x, y) + 2, up = k < 50 ? 0 : k < 64 ? (k - 50) ** 2 * 3.1 : k < 90 ? null : k < 104 ? (104 - k) ** 2 * 3.1 : 0, lit = k > 47.5 && k < 64 || k > 89 && k < 104.4, rise = up ?? 9999;
        if (rise < 620) {
          out.push({name: 'luna-rocket', x: x - 1, y: y - 1, z: z + rise, order: x + y + 2 + (rise > 6 ? 60 : 0), moves: true, fade: min(1, (620 - rise) / 160)});
          if (lit) out.push({...art.flames[floor(t * 14) % 3], x, y, z: z + rise + 1, order: x + y + 2.01 + (rise > 6 ? 60 : 0), moves: true, fade: min(1, (620 - rise) / 160)});
          if (lit && rise < 90) { const n = floor(t * 9) % 6; for (const q of [n, (n + 3) % 6]) out.push({...art.puffs[q], x, y, z: z - 2, order: x + y - 3, moves: true, fade: (1 - rise / 90) * (1 - q / 7)}); }
        }
      }
      return out;
    };
  },
};

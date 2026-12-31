// What stands and moves on the map of the moon: the domes over its cities first of all, stations with airlocks, a rocket, and rovers on the dust.
import {rng} from '../../ground.js';
import meadow from '../meadow/map.js';
import {CARTS, TRAINS, TRUCKS, rover, station, truck} from './cars.js';
import {bubble, round} from './dome.js';
import {drive, launch, stroll} from './town.js';

const {atan2, cos, floor, hypot, max, min, sin, PI} = Math;
const KIT = Object.fromEntries(['default', 'futuristic'].map(type => [type, {train: TRAINS[type], station: (turn, side) => station.back(turn, side), mouth: () => null, up: 0, hung: false}]));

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
    const doors = gates.flatMap(({x, y, dir, along: [u, v], at, key}) => {
      const side = Math.sign(u * dir[1] - v * dir[0]), px = x - dir[0] * .98, py = y - dir[1] * .98, ahead = Math.sign(dir[0] + dir[1]), shut = station.door(atan2(v, u), side);
      return [-1, 1].map(e => ({at: at + e * half, thing: {...shut, x: px + u * e * half, y: py + v * e * half, z: land.track(at), order: px + py + ahead * .1, town: `town:${key}`}}));
    });
    const runs = trails.flatMap(({kind, line}, n) => Array.from({length: kind === 'dig' ? 2 : 1}, () => ({line, art: kind === 'dig' || kind === 'drill' ? truck : rover, from: r() * 400, pace: .55 + r() * .25, wait: 6 + r() * 12})));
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
      for (const run of runs) {  // there and back, with a stop at both ends
        const [x, y, way] = drive(run, t);
        out.push({...unseen() ? null : run.art(way), art: run.art, way, x, y, z: high(x, y), order: x + y});
      }
      if (unseen()) return out;
      for (const q of suits) out.push(stroll(q, t));
      if (rocket) out.push(...launch(rocket, high(rocket.x, rocket.y) + 2, t));
      return out;
    };
  },
};

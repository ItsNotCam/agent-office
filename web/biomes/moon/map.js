// What stands and moves on the map of the moon: the domes over its cities first of all, stations with airlocks, a rocket, and rovers on the dust.
import {rng} from '../../ground.js';
import meadow from '../meadow/map.js';
import {amount} from './air.js';
import {BEACON, CARTS, FIRE, LEAVES, ROCKET, SUIT, TRAINS, rover, station, truck} from './cars.js';
import {HIGH, WIDE, bubble, round, shimmer} from './dome.js';
import {drive, height, launch, stroll} from './town.js';
import {some} from '../../some.js';

const {atan2, cos, floor, hypot, max, min, sin, PI} = Math;
const KIT = Object.fromEntries(['default', 'futuristic'].map(type => [type, {train: TRAINS[type], station: (turn, side) => station.back(turn, side), mouth: () => null, up: 0, hung: false}]));

export default {
  ...some(meadow, 'peak walkers'), autos: CARTS, afloat: [], carved: [rover, truck, LEAVES[1], LEAVES[-1], BEACON, SUIT, ROCKET, FIRE], trains: type => KIT[type] ?? KIT.default,
  still(land, figure, cities, spot, dc) {
    const out = [];
    for (const c of [...cities, dc]) {
      const r = round(c), {back, front, glow} = bubble(r), z = land.high(c.x, c.y), town = c.key === null ? undefined : `town:${c.key}`;
      out.push({...figure(back, c.x, c.y, z, c.x + c.y - r * 1.42 - .2), town}, {...figure(front, c.x, c.y, z, c.x + c.y + r * 1.42 + .2), town, night: glow.img});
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
  // The rocket flies over the domes, and behind the glass of one that it's behind.
  tall: (land, cities, dc) => [...cities, dc].map(c => { const r = round(c); return {x: c.x, y: c.y, r, tall: r * HIGH + .4, dome: true, order: c.x + c.y + r * 1.42 + .2}; }),
  lights: ({high, places = [], homes = []}) => places.filter(p => p.kind === 'pad' || p.kind === 'rocket').map(p => ({x: p.x, y: p.y, z: high(p.x, p.y), r: 34})),
  // The light of a city falls on the dust round its dome. A city that's asleep has none, and the data center never sleeps.
  pools: ({homes = [], awake}) => homes.filter(h => h[4] === null || awake.has(h[4])).flatMap(([x, y, r]) => [{x, y, r: Math.round(r * WIDE * 1.62), much: .34, at: .15}, {x, y, r: Math.round(r * WIDE * 1.12), much: .3, at: .35}]),
  moving(s, land, unseen, cities) {
    const {gates, trails, places, homes, high} = land, r = rng('rovers'), long = land.line.length * land.step, half = 30 / 16, coach = 1.66;
    const doors = gates.flatMap(({x, y, dir, along: [u, v], at, key}) => {
      const side = Math.sign(u * dir[1] - v * dir[0]), px = x - dir[0] * .98, py = y - dir[1] * .98, ahead = Math.sign(dir[0] + dir[1]), way = atan2(v, u), shut = station.door(way, side), z = land.track(at);
      return [-1, 1].map(e => ({at: at + e * half, art: LEAVES[side], x: px + u * e * half, y: py + v * e * half, z, way, lamp: [x + u * e * (half + .4), y + v * e * (half + .4)], thing: {...shut, x: px + u * e * half, y: py + v * e * half, z, order: px + py + ahead * .1, town: `town:${key}`}}));
    });
    // What only a train's passengers see. It's always there, as they're shown between where it was and where it will be: on the map it's as clear as air.
    const seen = (art, x, y, z, way) => ({name: 'luna-mast', art, x, y, z, way, order: 0, moves: true, fade: 0});
    const runs = trails.flatMap(({kind, line}, n) => Array.from({length: kind === 'dig' ? 2 : 1}, () => ({line, art: kind === 'dig' || kind === 'drill' ? truck : rover, from: r() * 400, pace: .55 + r() * .25, wait: 6 + r() * 12})));
    const suits = places.flatMap((p, n) => Array.from({length: p.kind === 'solar' ? 1 : 2}, (_, k) => ({x: p.x, y: p.y, far: p.wide * (.55 + r() * .3), who: floor(r() * 4), from: r() * 99, way: r() * 6.28, z: high(p.x, p.y)})));
    const rocket = places.find(p => p.kind === 'rocket');
    return () => {
      const out = [], t = s.clock;
      // A door is open while a train is in it. From a train it sinks into the ground as one comes near, with a lamp that turns over it.
      for (const d of doors) {
        let open = 0;
        for (let n = 0; n < s.trains.many; n++) { const back = ((s.trains.front(n) + coach / 2 + .5 - d.at) % long + long) % long, gone = back - 4 * coach - 1; open = max(open, gone < 0 ? 1 : 1 - gone / 1.5, 1 - (long - back) / 3.5); }
        out.push(seen(d.art, d.x, d.y, d.z - open * 14.4, d.way), seen(BEACON, ...d.lamp, d.z + 17, open > 0 && open < 1 ? t * 3.4 % (2 * PI) : 0));
        if (!open && !unseen()) out.push(d.thing);
      }
      for (const q of suits) { const p = stroll(q, t); out.push(seen(SUIT, p.x + .5, p.y + .5, p.z, p.way)); }
      if (rocket) { const [up, lit] = height(t), z = high(rocket.x, rocket.y) + 2 + up; out.push(seen(ROCKET, rocket.x, rocket.y, z, .8), seen(FIRE, rocket.x, rocket.y, lit ? z - 28 : -400, t * 9 % (2 * PI))); }
      for (const run of runs) {  // there and back, with a stop at both ends
        const [x, y, way] = drive(run, t);
        out.push({...unseen() ? null : run.art(way), art: run.art, way, x, y, z: high(x, y), order: x + y});
      }
      if (unseen()) return out;
      for (const q of suits) out.push(stroll(q, t));
      if (amount.solar) for (const [x, y, r, z] of homes) out.push({...shimmer(r, floor(t * 3 + x) % 4), x, y, z, order: x + y + r * 1.42 + .21, moves: true, bright: true, fade: amount.solar * .8});  // the glass glows in a storm from the sun, also at night
      if (rocket) out.push(...launch(rocket, high(rocket.x, rocket.y) + 2, t));
      return out;
    };
  },
};

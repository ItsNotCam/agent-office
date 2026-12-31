// What stands and moves on the map of the station: docks and capsules, the lit windows of the wheels, and satellites and shuttles between them.
import meadow from '../meadow/map.js';
import {some} from '../../some.js';
import {rng} from '../../ground.js';
import {CARTS, SATELLITE, SHUTTLE, TRAINS, dock} from './cars.js';
import {lamps, reach} from './wheel.js';

const {cos, hypot, max, min, sin, PI} = Math, TAU = 2 * PI;
const KIT = Object.fromEntries(['default', 'futuristic'].map(type => [type, {train: TRAINS[type], station: dock, mouth: () => null, up: 0, hung: false}]));
// How far the lamps are on, from 0 to 1.
export const lit = hour => hour ? max(0, min(1, (hour.light[3] - .1) / .4)) : 0;
// A picture that's there only as far as the lamps are on, and never dimmed.
export const shining = art => ({...art, draw(c, scene, hour) {
  const on = lit(hour), {img, ax, ay} = art, [l, t, r, b] = scene.part;
  if (!on) return;
  const u = scene.snap(scene.left + (this.x - this.y) * 16 - ax, true), v = scene.snap(scene.top + (this.x + this.y) * 8 - (this.z ?? 0) - ay, true), had = c.globalAlpha;
  if (u > r || v > b || u + img.width < l || v + img.height < t) return;
  c.globalAlpha = had * on, c.drawImage(img, u, v), c.globalAlpha = had;
}});

// Where something may drift: well clear of every wheel and of the cable, the roomiest spots first and far from each other.
function rooms({W, H, tile, edge, wheels, line}, many) {
  const r = rng('station drift'), out = [], far = (x, y) => min(...wheels.map(w => hypot(w.x - x, w.y - y) - (w.rings.at(-1)?.out ?? w.hub)), ...line.filter((_, n) => n % 12 === 0).map(p => hypot(p[0] - x, p[1] - y)));
  const all = Array.from({length: 500}, () => { const u = r() * W, v = r() * H, [x, y] = tile(u, v); return {x, y, u, v, room: edge(u, v) < .9 ? 0 : min(5, far(x, y))}; }).filter(p => p.room > 2.6).sort((p, q) => q.room - p.room);
  for (const p of all) if (out.length < many && !out.some(q => hypot(q.u - p.u, (q.v - p.v) * 1.6) < 520)) out.push({...p, turn: r() * TAU, from: r() * 60});
  return out;
}

export default {
  ...some(meadow, 'peak'), autos: CARTS, carved: [SATELLITE, SHUTTLE], trains: type => KIT[type] ?? KIT.default, walkers: 'stn-crew',
  still: ({wheels, awake}, figure) => wheels.filter(w => w.key === null || awake.has(w.key)).map(w => ({...figure(shining(lamps(w)), w.x, w.y, 0, -1e5), town: w.key === null ? undefined : `town:${w.key}`})),
  lights: ({wheels}) => wheels.filter(w => w.key === null).map(w => ({x: w.x, y: w.y, z: 0, r: 60})),
  moving(s, land, unseen) {
    const spots = rooms(land, 4), ships = spots.slice(2).map(p => ({...p, wide: 2.4 + p.room * .4})), still = spots.slice(0, 2);
    return () => {
      const t = s.clock, out = [];
      const put = (art, x, y, z, way) => out.push({...unseen() ? null : art(way), art, way, x, y, z, order: x + y, moves: true, fade: 1});
      for (const p of still) put(SATELLITE, p.x, p.y, 20 + sin(t * .4 + p.from) * 3, p.turn + t * .03);
      for (const p of ships) { const a = p.turn + (t + p.from) * .16; put(SHUTTLE, p.x + cos(a) * p.wide, p.y + sin(a) * p.wide, 26 + sin(t * .3 + p.from) * 4, a + PI / 2); }
      return out;
    };
  },
};

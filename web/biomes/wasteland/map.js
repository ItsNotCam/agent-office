// What stands and moves on the map of the wasteland, besides its places: caravans on the road, those who walk from the halts to the places and back, a few who live out there, and bombs.
import {rng} from '../../ground.js';
import meadow from '../meadow/map.js';
import {bombs} from './bombs.js';
import {KITS} from './caravan.js';
import {walker} from './dust.js';
import {peaks} from './places.js';

const {PI, atan2, floor, hypot, max, min, round} = Math, FOLK = ['folk0', 'wanderer', 'folk1', 'folk2'];
// What turns or burns, by what its sprites begin with: how many pictures it has, and how many it shows a second.
const TURNS = {'ws-pump': [4, 7], 'ws-drum': [3, 7]};
// Someone who walks along a track and back, and stands still a while at each end.
function stroll(line, step, who, r) {
  const pace = .55 + r() * .25, whole = (line.length - 1) * step, rest = 3 + r() * 9, turn = whole / pace + rest, from = r() * 2 * turn, frames = who === 'wanderer' ? 4 : 2;
  return (clock, high) => {
    const t = (clock + from) % (2 * turn), back = t >= turn, go = min(whole, (t % turn) * pace), d = (back ? whole - go : go) / step, n = min(line.length - 2, floor(d)), f = d - n, [a, b] = line[n], [u, v] = line[n + 1], [p, q] = line[max(0, n - 3)], [g, h] = line[min(line.length - 1, n + 4)];
    const x = a + (u - a) * f, y = b + (v - b) * f, way = (round(atan2(h - q, g - p) / PI * 2) + (back ? 2 : 0) + 4) % 4;
    return {name: `ws-go-${who}-${way}-${go >= whole ? 0 : floor((clock + from) * 6) % frames}`, x, y, z: high(x, y), order: x + y, moves: true, fade: 1};
  };
}

export default {
  ...meadow, autos: [], afloat: [], carved: [], walkers: 'ws-folk', glow: '255,196,110', trains: type => KITS[type] ?? KITS.default,
  tall: (land, cities) => [
    ...cities.filter(c => c.kind === 'shelter').map(c => ({x: c.x, y: c.y, r: c.ext * .8, tall: 5 + (c.size ?? 0) * .6, round: true})), ...cities.filter(c => c.kind === 'settlement').flatMap(peaks), ...cities.filter(c => c.kind === 'crater').map(c => ({x: c.x, y: c.y, r: 1.4, tall: 3.4 + (c.size ?? 0) * 1.2})), ...cities.filter(c => c.kind === 'fair').map(c => ({x: c.x, y: c.y, r: c.ext * .8, tall: 6}))],
  // Light on the ground round what glows out there, and before the door of a shelter.
  pools: ({pits = []}) => pits.map(p => ({x: p.x, y: p.y, r: p.name === 'ws-pit2' ? 90 : 56, much: .34, at: .2})),
  moving(s, land, unseen, cities) {
    const {tracks = [], wild = [], pits = [], clear, field, high, tile, W, H, edge, awake} = land, r = rng('waste folk');
    const spinning = s.things.map(t => { const name = /^ws-(pump|drum)/.exec(t.name ?? '')?.[0]; return name && {t, name, from: r() * 9}; }).filter(Boolean);
    const walkers = tracks.filter(t => t.line.length > 30 && (!awake || awake.has(t.key))).flatMap(({line}, n) => Array.from({length: line.length > 120 ? 2 : 1}, (_, k) => stroll(line, .12, FOLK[(n + k * 2) % 4], r)));
    // A few go round out there by themselves, where nothing stands in their way. The other creatures come back once they're drawn like the rest.
    const roomy = (x, y, room) => { const [u, v] = land.at(x, y); return edge(u, v) > .75 && field(clear, u, v) > room && cities.every(c => hypot(c.x - x, c.y - y) > c.ext + 2) && [...wild, ...pits].every(p => hypot(p.x - x, p.y - y) > (/tower|ruin|crag|ridge|deck|dish/.test(p.name) ? 4 : 1.4)); }, beasts = [];
    for (let n = 0, all = ['wanderer', 'dog', 'wanderer']; n < 900 && all.length; n++) {
      const [x, y] = tile(r() * W, r() * H), who = all[0], long = /moss|horned/.test(who) ? 3 : 2, way = r() < .5, path = way ? [[x - long, y], [x + long, y]] : [[x, y - long], [x, y + long]];
      if ([...path, [x, y]].every(([a, b]) => roomy(a, b, 1.6))) beasts.push(walker(who, path, `wild ${n}`)), all.shift();
    }
    const spots = Array.from({length: 24}, () => { for (let n = 0; n < 60; n++) { const u = W * (.12 + r() * .76), v = H * (.16 + r() * .7), [x, y] = tile(u, v); if (edge(u, v) > .6 && field(clear, u, v) > 3.4 && cities.every(c => hypot(c.x - x, c.y - y) > c.ext + 3)) return [x, y, high(x, y)]; } return null; }).filter(Boolean);
    const falling = spots.length ? bombs(s, k => spots[k % spots.length]) : () => [];
    return now => {
      for (const {t, name, from} of spinning) t.name = `${name}${floor(s.clock * TURNS[name][1] + from) % TURNS[name][0]}`;
      if (unseen()) return [];
      return [...walkers.map(w => w(s.clock, high)), ...beasts.map(w => { const p = w(s.clock); return {...p, z: high(p.x, p.y)}; }), ...falling(now)];
    };
  },
};

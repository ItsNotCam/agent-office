// What stands and moves on the map of the Upwell: the cable cars, the gantries that hold their cable, the chains that the hanging rocks are on, and all that the lake does, see lake.js.
import {sailors} from '../../boats.js';
import {pen, sheetOf} from '../../ground.js';
import meadow from '../meadow/map.js';
import {some} from '../../some.js';
import {BOATS, CARTS, TRAINS, platform, tower} from './cars.js';
import {banks, embers, reflections, rising, surge} from './lake.js';
import {CABLE, behind, under} from './land.js';

const {max, round} = Math, KITS = Object.fromEntries(Object.entries(TRAINS).map(([type, train]) => [type, {train, station: platform, mouth: () => null, up: 0, hung: false, called: 'cable car'}]));

// A chain of brass that goes up into the dark. Its links are seen from the front and from the side by turns.
const LONG = 340, INK = {d: '#2a1c10', b: '#6a4519', m: '#9c6c24', l: '#cb9637', h: '#ecc25a'}, FRONT = [' dddd ', 'dllmbd', 'dh  md', 'dh  md', 'dh  md', 'dh  md', 'dllmbd', ' dddd '], EDGE = ['  dd  ', '  lb  ', '  lb  ', '  lb  ', '  dd  '];
let chain = null;
function links() {
  if (chain) return chain;
  const img = sheetOf(20, LONG), c = pen(img), draw = (rows, y) => rows.forEach((row, j) => [...row].forEach((k, i) => { if (k !== ' ') c.fillStyle = INK[k], c.fillRect(7 + i, y + j, 1, 1); }));
  for (let y = LONG - 22, n = 0; y > -8; n++) draw(n % 2 ? EDGE : FRONT, y), y -= n % 2 ? 6 : 3;
  const up = c.createLinearGradient(0, 0, 0, LONG * .55);
  up.addColorStop(0, 'rgba(0,0,0,1)'), up.addColorStop(1, 'rgba(0,0,0,0)'), c.globalCompositeOperation = 'destination-out', c.fillStyle = up, c.fillRect(0, 0, 20, LONG), c.globalCompositeOperation = 'source-over';
  // What it's fastened to: a block of brass on the rock.
  for (const [x, y, w, h, ink] of [[3, LONG - 15, 14, 13, INK.d], [4, LONG - 14, 12, 4, INK.h], [4, LONG - 10, 12, 7, INK.m], [6, LONG - 8, 3, 4, '#ffd76a'], [11, LONG - 8, 3, 4, '#ffb338']]) c.fillStyle = ink, c.fillRect(x, y, w, h);
  return chain = {img, ax: 10, ay: LONG - 4};
}
const held = ({x, y, r}) => [157, -67].map(a => a * Math.PI / 180).map(a => [x + Math.cos(a) * (r + 1.9), y + Math.sin(a) * (r + 1.9)]);  // at the far left and the far right of a rock, a little to the back

export default {
  ...some(meadow, 'peak hill town carved pools'), autos: CARTS, afloat: BOATS, walkers: 'upw-dwarf', glow: '255,186,84', trains: type => KITS[type] ?? KITS.default,
  *still(land, figure) {
    const {gantries = [], track, high, at} = land, out = [], veil = behind(land), below = under(land);
    for (const {x, y, d, way} of gantries) {
      const floor = max(0, high(x, y)), up = track(d) - floor, [u, v] = at(x, y);
      if ([0, .5, 1].some(f => veil(round(u), round(v - floor - f * (up + CABLE)), v)) || below(u, v - floor)) continue;
      for (const half of [-1, 1]) out.push(figure(tower(way, up, half * (Math.cos(way) < 0 ? -1 : 1)), x, y, floor, x + y + half * .75));
      yield;
    }
    return out;
  },
  round: ({hangs = []}, figure, c) => hangs.filter(h => h.key === c.key).flatMap(h => held(h).map(([x, y]) => figure(links(), x, y, h.z, x + y))),
  tall: ({gantries = [], hangs = [], track, high}) => [...gantries.map(({x, y, d}) => ({x, y, r: .8, tall: (track(d) - high(x, y) + CABLE + 14) / 16})), ...hangs.flatMap(h => held(h).map(([x, y]) => ({x, y, r: .5, tall: LONG / 16})))],
  lights: ({gantries = [], track}) => gantries.map(({x, y, d}) => ({x, y, z: track(d), r: 20})),
  moving(s, land, unseen, cities) {
    const boats = land.ferries ? sailors(s, {...land, glints: [], smoke: null}, unseen, BOATS) : () => [], veil = behind(land), below = under(land);
    const hidden = ({x, y}) => { const [u, v] = land.at(x, y); return veil(round(u), round(v - 5), v) || below(u, v - 5); };  // by a rock that hangs over it
    let all = null;
    return now => {
      if (unseen()) return boats();
      all ??= [reflections(s, land, cities), rising(s, land), banks(s, land), embers(s)];
      all[1].much = surge(s.clock, now);
      return [...all, ...boats().map(b => hidden(b) ? {...b, moves: true, fade: 0} : b)];
    };
  },
};

// What moves on the map of the overgrown city: nothing drives any more, but a wreck of a train still runs, birds go over, and now and then something comes off a ruin.
import {some} from '../../some.js';
import meadow from '../meadow/map.js';
import {SLABS, falling, flocks, slabs} from './falling.js';
import {KIT} from './train.js';
import {within} from './kinds.js';
import {standing, tall} from './reach.js';

function moving(s, land, unseen, cities) {
  // Not in a settlement, nor out where the map gets dark, where it would come out of thin air.
  const {W, H, tile, high} = land, {ruins, walls} = standing(land), calm = ([, x, y]) => land.edge(...land.at(x, y)) > .85 && cities.every(c => !c.kind || !within(c, x, y, 2)), spots = ruins.filter(calm).slice(0, 90).map(([name, x, y]) => [name, x, y, high(x, y)]);
  // From the train you see those by the line.
  const line = land.line.filter((_, n) => n % 12 === 0), seen = slabs(walls.filter(calm).filter(([, x, y]) => { const d = Math.min(...line.map(([p, q]) => Math.hypot(p - x, q - y))); return d > 1.2 && d < 10; }).slice(0, 24).map(([, x, y, up]) => [x, y, high(x, y), up]));
  const [a, b] = tile(0, H / 2), [c, d] = tile(W, H / 2), falls = falling(spots), birds = flocks(a, b, c - a, 150, d - b);
  return () => unseen() ? seen(s.clock) : [...falls(s.clock), ...birds(s.clock)];
}
export default {...some(meadow, 'peak walkers'), moving, tall, autos: [], afloat: [], carved: SLABS, glow: '255,196,110', trains: () => KIT};

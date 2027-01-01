// The air over the desert: it neither rains nor snows here, and no clouds cross it. What would be fog is dust that hangs in the air, and a storm
// is sand on the wind, under a brown veil.
import {ashore, rng} from '../../ground.js';
import meadow from '../meadow/air.js';
import {some} from '../../some.js';

// ---------- blowing sand ----------

const SIDE = 487;  // how far apart the same grain is again, in dots
const grains = (() => { const r = rng('sand on the wind'); return Array.from({length: 1050}, (_, n) => ({x: r() * SIDE, y: r() * SIDE, pace: .6 + r() * .8, long: 2 + Math.floor(r() * r() * 14), ink: n % 3, phase: r() * 6.3})); })();
const SANDS = ['rgba(138,88,48,.72)', 'rgba(224,176,112,.8)', 'rgba(255,230,178,.85)'];
const wrap = (v, n) => (v % n + n) % n;

// How thick each one is: its veil, and how many grains streak across it.
const BLOWN = {fog: {veil: .24, grains: 0}, rain: {veil: .2, grains: 420}, storm: {veil: .34, grains: grains.length}};

// The veil of a haze or a storm, and the sand that blows in it. `part` is what's in view, and `unit` how large a dot is.
function draw(c, view, unit, clock, now, scene) {
  if (!(now.fog > 0)) return;
  const how = BLOWN[now.kind] ?? BLOWN.fog, [l, t, r, b] = view;
  c.save();
  c.fillStyle = `rgba(184,116,54,${(how.veil * now.fog).toFixed(3)})`;
  c.fillRect(l, t, r - l, b - t);
  const u = Math.max(2, Math.round(unit)), wide = Math.round(SIDE * u);  // never finer than two dots, or it's a mist
  c.globalAlpha = now.fog;
  for (let ink = 0; ink < SANDS.length; ink++) {
    c.fillStyle = SANDS[ink];
    for (let n = ink; n < how.grains; n += SANDS.length) {
      const g = grains[n], x = Math.round((g.x + clock * 210 * g.pace) * u), y = Math.round((g.y + clock * 28 * g.pace + Math.sin(clock * 2.3 + g.phase) * 5) * u);
      for (let v = t + wrap(y - t, wide); v < b; v += wide) for (let h = l + wrap(x - l, wide); h < r; h += wide) c.fillRect(h, v, g.long * 2 * u, u);
    }
  }
  c.restore(), ashore(c, view, scene);
}

// ---------- which kinds there are ----------

const DUST = ['         ', ' yyyyyyy ', '         ', 'ooooo ooo', '         ', ' yyy yyyy', '         ', 'ooooooo  ', '         '];
const BLOW = ['         ', 'ooooooo  ', '       o ', 'yyyyyyyo ', '         ', 'ooooooooo', '         ', '  yyyyy  ', '     ooo '];
const BOLT = ['  ooooo  ', ' ooooooo ', 'ooooooooo', ' ooooooo ', '    ww   ', '   ww    ', '  wwww   ', ' y  w yy ', 'yy w  y  '];

export default {
  ...some(meadow, 'hits'),
  sorts: {rain: {as: 'fog'}, storm: {as: 'fog', thunder: true}},  // neither pours, but a sandstorm has dry lightning in it: see `draw`, and `falls` in train.js
  kinds: {clear: 'Clear skies', fog: ['Dust haze', DUST], rain: ['Blowing dust', BLOW], storm: ['Sandstorm', BOLT], meteors: 'Meteor shower', meteorstorm: 'Meteor storm'},
  clouds: false,
  draw,
  look: (clock, now) => now.fog && BLOWN[now.kind]?.grains ? clock : now.fog,
};

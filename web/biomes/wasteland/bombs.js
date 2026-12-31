// Bombs that fall out of a clear sky, one after another and never on anyone: a whistle, a puff, and a cloud like a mushroom that rises and blows away. On the map and round a place.
import {dice} from '../../dice.js';

const {floor, max, min, PI} = Math, EVERY = 13, FALL = 2.2, GROW = 5.4, GONE = 10, HIGH = 330;
export const falls = now => now?.asked === 'meteorstorm' && now.kind !== 'off';
// `spot(k)` says where the k-th comes down, as a tile, and how high the ground is there. Gives what's to be seen now. With reduced motion the clock stands still, and none fall.
export const bombs = (s, spot) => now => {
  if (!falls(now) || !s.clock) return [];
  return [0, 1].flatMap(e => {  // two rows of them, half a turn apart
    const t = s.clock + e * EVERY * .5, k = floor(t / EVERY) * 2 + e, at = t % EVERY, [x, y, z = 0] = spot(k), more = {x, y, z, order: x + y, moves: true};
    if (at < FALL) { const f = at / FALL; return [{...more, name: 'ws-bomb', z: z + (1 - f * f) * HIGH, order: 1e5, fade: min(1, f * 5)}]; }
    const since = at - FALL;
    if (since > GONE) return [];
    const n = min(7, floor(since / GROW * 8)), fade = min(1, (GONE - since) / 3.4), out = [{...more, name: `ws-boom${n}`, bright: true, fade}, {...more, name: 'ws-pit0', order: more.order - 2, fade: min(1, since) * fade}];
    if (since < 1.1) out.push({...more, order: 9e4, fade: 1, draw: c => {  // one soft light, that comes up and goes, and never fills the picture
      const [u, v] = s.spot(x, y, z).map(w => w / s.zoom), r = 150, f = Math.sin(min(1, since / 1.1) * PI) * .62, light = c.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [p, a] of [[0, 1], [.35, .55], [1, 0]]) light.addColorStop(p, `rgba(255,236,176,${a})`);
      c.save(), c.globalAlpha = max(0, f), c.translate(u, v - 8), c.scale(1, .6), c.fillStyle = light, c.fillRect(-r, -r, 2 * r, 2 * r), c.restore();
    }});
    return out;
  });
};

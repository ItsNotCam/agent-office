// Where the moon's cities are, how the dust lies and how it's painted. What that takes is in dust.js, and the bubbles are in dome.js.
import * as meadow from '../meadow/land.js';
import {round} from './dome.js';
import * as dust from './dust.js';
import {some} from '../../some.js';

// A city is a round deck: one building in the middle, the others in rings around it, paths that cross in the middle and a ring path. Only the way it's turned
// and small steps aside differ, so every building clears its neighbours, and the tall ones are where the bubble is highest.
const RING = 3.75;  // tiles from one ring to the next
function plan(key, r, LOTS) {
  const turn = r() * Math.PI * 2, lots = [[0, 0]], ROUND = 2.1;
  const line = t => {  // straight across, but round the building in the middle
    const out = [], on = (d, w) => [Math.cos(t) * d - Math.sin(t) * w, Math.sin(t) * d + Math.cos(t) * w];
    for (let d = -22.4; d < -ROUND; d += .16) out.push(on(d, 0));
    for (let a = 0; a <= 42; a++) out.push(on(-Math.cos(a / 42 * Math.PI) * ROUND, Math.sin(a / 42 * Math.PI) * ROUND));
    return out.concat(out.slice(0, 127).reverse().map((_, k) => on(ROUND + (k + 1) * .16, 0)));
  };
  for (let n = 1; lots.length < LOTS; n++) {
    const many = 6 * n, all = Array.from({length: many}, (_, k) => k), had = [];
    while (all.length) {  // each as far from the ones before it as there's room, so half a ring is still spread all round
      const far = k => Math.min(...had.map(q => Math.min((k - q + many) % many, (q - k + many) % many)));
      had.push(...all.splice(had.length ? all.indexOf(all.reduce((p, q) => far(q) > far(p) + .1 ? q : p)) : Math.floor(r() * many), 1));
    }
    for (const k of had) { const t = turn + (k + .5) * 2 * Math.PI / many, d = RING * n + (r() - .5) * .12; if (lots.length < LOTS) lots.push([Math.cos(t) * d, Math.sin(t) * d]); }
  }
  const ring = Array.from({length: 315}, (_, k) => [Math.cos(k * .02) * RING * 1.5, Math.sin(k * .02) * RING * 1.5]);
  return {streets: [line(turn), line(turn + Math.PI * (r() < .5 ? 1 : 2) / 3), ring], lots};
}

export const towns = {across: 130, down: 92, gap: 12, level: [16, 10], plan, keep: round};
export const land = {shape: dust.lie, shore: false, lift: 5, sunk: 0, cut: false, river: false, fields: false, bores: () => [], bare: null, tree: dust.plant};
export const paint = {
  ...some(meadow.paint, 'bridge crops grass rails water'), inks: dust.INKS, pick: dust.pick, coarse: dust.coarse, quick: null,
  // The floor under a dome is dark and quiet, so the offices are all that's bright: its paths and their edges, the bare floor, and fields. Asleep and awake.
  paving: [[0x5a5c6d, 0x5e6071, 0x686a7b, 0x3f4051, 0x3a463f], [0x74778e, 0x787b92, 0x868aa1, 0x484a5e, 0x3b5446]], dirt: 0x615f72,
  scatter: dust.strewn, grows: dust.GROWS, over: dust.over, streets: dust.decks, lamps: false, railway: dust.rails,
};

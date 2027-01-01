// What lives in the sea of the archipelago and over it, told by the clock alone: whales that come up to blow and go down again with their tails in the air, dolphins that jump, and gulls.
import {dice} from '../../dice.js';

const {floor, sin} = Math;
// How a whale comes up, second by second: its back, as it blows, and its tail.
const WHALE = [0, 1, 1, 2, 3, 3, 2, 4, 1, 0, 5, 6, 6, 7], BEAT = .42;
// `spots` are [x, y] in open water. Every other one has dolphins. Gulls go over from x, y, `long` tiles along and `up` pixels over the ground.
export function creatures(spots, [x0, y0, long], up) {
  const all = spots.map(([x, y], n) => ({x, y, n, from: dice(`deep ${n}`) * 30, every: 13 + dice(`deep ${n} every`) * 14}));
  return clock => {
    const out = [];
    for (const {x, y, n, from, every} of all) {
      const t = (clock + from) % every, turn = floor((clock + from) / every), way = dice(`deep ${n} ${turn}`) < .5 ? 1 : -1, more = {z: 0, moves: true};
      if (n % 2) {
        for (let k = 0; k < 3; k++) {  // three of them, one after the other, twice
          const d = t - k * .45, jump = d % 1.9;
          if (d < 0 || d > 3.8 || jump > 1) continue;
          const u = (jump - .5) * 1.6 + floor(d / 1.9) * 3.2 - 1.6, a = x + way * (u + k * .3) + k * .5, b = y - way * u * .6 + k * .6;
          out.push({...more, name: `isle-dolphin${floor(jump * 5)}${way > 0 ? 'r' : 'l'}`, x: a, y: b, z: sin(jump * Math.PI) * 9 - 2, order: a + b, fade: 1});
        }
      }
      else if (t < WHALE.length * BEAT) { const k = floor(t / BEAT), a = x + way * t * .12, b = y - t * .05; out.push({...more, name: `isle-whale${WHALE[k]}`, x: a, y: b, order: a + b, fade: k === 0 || k === WHALE.length - 1 ? .6 : 1}); }
    }
    for (let n = 0; n < 3; n++) {
      const t = (clock * (1.3 + n * .25) / (long + 16) + n * .37) % 1;
      for (let k = 0; k < 4 + n; k++) out.push({name: `isle-gull${floor(clock * 2.6 + k * .7) % 2}`, x: x0 + long * t - (k % 2 ? 1 : .3) * k * .6, y: y0 + long * (.15 + n * .3) - long * t * .35 + (k % 2 ? 1 : -1) * k * .4, z: up + sin(clock * 1.5 + k * 2) * 5 - n * 24, order: 1e5, moves: true, fade: Math.min(1, t * 12, (1 - t) * 12)});
    }
    return out;
  };
}

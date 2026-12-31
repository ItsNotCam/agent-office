// What's behind everything: a nebula, in broad bands of indigo, plum and rose with a little peach where it's thickest. It's always darker than the wheels before it.
import {hills, patches, rgb, tiled} from '../../ground.js';

const {max, min, floor, round} = Math, cap = (v, lo, hi) => max(lo, min(hi, v));
export const HUES = [0x10163a, 0x151b49, 0x1f2055, 0x2f255c, 0x43295f, 0x5b315f, 0x783b5c, 0x984a56, 0xb55d50];
export const INKS = HUES.map(rgb);
// How thick it is at a spot, from 0 to 8, one for each of those colours. `u` and `v` are pixels of the drawing: its bands lean up to the right, whatever the land under them.
export function cloud(seed = 'nebula') {
  const broad = hills(`${seed} broad`, 1), band = hills(`${seed} bands`, 1), bend = hills(`${seed} bends`, 1), fine = hills(`${seed} wisps`, 1);
  return (u, v) => {
    const a = (u * .88 - v * .62) / 120, b = (u * .47 + v * 1.12) / 120, w = (bend(a * .22, b * .3) - .5) * 5;
    const much = broad(a * .14 + 3, b * .24 + w * .1), streak = band(a * .2, b * .74 + w * .3), wisp = fine(a * .7, b * 2.1 + w * .5);
    return cap(2.9 + (much - .5) * 10 + (streak - .5) * 9 + (wisp - .5) * 2.2, .1, 8.6);
  };
}
// Which colour a dot has: flat patches that mix where they meet, a little uneven, as if painted.
export function pick(deep, tint, i, v, b) { return cap(floor(tint + (patches()[tiled(i, v)] - .5) * .75 + (b - .5) * .55 + .5), 0, 8); }
export const coarse = (deep, tint) => cap(round(tint), 0, 8);

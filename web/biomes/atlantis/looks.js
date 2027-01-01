// What the sprites of the city under the sea are made of, for the view from a train, and which of their inks give light. pixel/atlantis.py draws them.
import {ball, block, box, ring, rounded, tube} from '../../solids.js';

const still = () => '', GAUGES = ['cpu', 'gpu', 'ram', 'disk'];
// A square round the middle of the plot, with its corners cut off.
const cut = (h, c = 0) => (c ? [[h, h - c], [h - c, h], [c - h, h], [-h, h - c], [-h, c - h], [c - h, -h], [h - c, -h], [h, c - h]] : [[h, h], [-h, h], [-h, -h], [h, -h]]).map(([x, y]) => [24 + x, 24 + y]);
const up = (points, z, h) => ({points, z, h});
const SPIRE = [21, 21, 18.5, 18.5, 16, 16, 13.5, 13.5], CROSS = [box(3, 11.5, 0, 42, 25, 11), box(11.5, 3, 0, 25, 42, 11)];
const needle = (z, h) => box(23.3, 23.3, z, 1.4, 1.4, h);
// What gives light: the windows and doors of a ground floor, and the lamps and signs of a crown.
const LOBBY = 'f0b04a ffd884 fff2c4 4dbdae 97ead2 e2fff2', CROWN = `${LOBBY} ff5442 ff8d68 ffd0b0 5fe9e0 a9fbf0 f0fffb`;
const tower = (above, rest) => ({above, turn: still, lobby: LOBBY, lamps: CROWN, snow: '', ...rest});
const low = (solids, windows = ['', 'ffd884', 'f0b04a']) => ({solids, windows, snow: ''});
const GROWS = {snow: '', part: .1};  // nothing settles on what sways

export default {
  styles: {
    spire: tower(60, {turn: k => `-${k}`, outline: (k, o) => k ? cut(SPIRE[Math.min(k, 7)] + o, 4) : cut(21 + o, 4), roof: k => {
      const h = SPIRE[Math.max(0, Math.min(7, k - 1))], out = [];
      let z = 2;
      for (const [part, high] of [[.78, 9], [.6, 11], [.42, 12], [.24, 9]]) { const r = h * part; out.push(up(cut(r, r > 8 ? 3 : 1.2), z, high), ...[[1, 1], [-1, 1], [1, -1]].map(([a, b]) => box(24 + a * (r - .6) - .7, 24 + b * (r - .6) - .7, z, 1.4, 1.4, high + 5))), z += high; }
      return [...out, needle(z, 15)];
    }}),
    pier: tower(56, {base: () => [up(cut(22.5), 0, 14)], floor: () => CROSS, roof: () => [
      up(cut(14, 4), 2, 17), up(cut(10.4, 3), 19, 4), up(cut(8.6, 2), 23, 10), up(cut(9.8, 2.4), 33, 1.6), up(cut(6.4, 1.5), 34.6, 5), up(cut(7.2, 1.5), 39.6, 1.4), ball(24, 24, 41, 4.4, 5, 0), needle(45, 9)]}),
    drum: tower(56, {outline: (k, o) => ring(20, 20.5 + o), roof: () => [
      up(ring(16, 15), 2, 6), up(ring(12, 9), 8, 9), up(ring(16, 17), 17, 1.6), up(ring(16, 18.6), 18.6, 7), up(ring(16, 19.8), 25.6, 1.8), up(ring(12, 11), 27.4, 2.4), tube(24, 24, 29.8, 2.4, 4), ball(24, 24, 41, 7.8), tube(24, 24, 40.4, 12.2, 1.2), needle(48, 6)]}),
    marquee: tower(39, {outline: (k, o) => rounded(3 - o, 45 + o, 8), roof: () => [
      up(rounded(8, 40, 7), 2, 11), up(rounded(14, 34, 5), 13, 9), up(rounded(18.5, 29.5, 3), 22, 6), box(4, 41.6, 12, 40, .8, 13.4), box(46, 20, -9, 1, 7, 33), needle(28, 9)]}),
    lantern: tower(47, {outline: (k, o) => ring(8, 21.5 + o, 22.5), roof: () => [up(ring(8, 19.5, 22.5), 2, 9), ball(24, 24, 11, 18, 17, 0), tube(24, 24, 27, 4.6, 4), ball(24, 24, 32, 3.4, 4, 0), needle(36, 9)]}),
    temple: tower(49, {inset: 2, base: () => [up(cut(22.5), 0, 2), up(cut(20.5), 2, 8.4), up(cut(22.5), 10.4, 3.6)], roof: () => [
      up(cut(15), 2.4, 12), tube(24, 24, 14.4, 12.5, 1.6), tube(24, 24, 16, 10, 10), tube(24, 24, 26, 11.6, 2.4), ball(24, 24, 28.4, 9.8, 9.6, 0), tube(24, 24, 37.4, 2, 2), needle(39.4, 8)]}),
  },
  low: {
    'atl-pump': low([...block(0, 0, 40, 24, 12), tube(9, 32, 0, 6.4, 15), ball(9, 32, 15, 6.4, 4, 0), tube(24, 32, 0, 6.4, 15), ball(24, 32, 15, 6.4, 4, 0), tube(35, 32, 0, 3.4, 9), box(6, 5, 13.4, 14, 12, 6), box(24, 4, 13.4, 3, 3, 12), box(31, 4, 13.4, 3, 3, 9)]),
    'atl-dock': low([box(0, 0, 0, 40, 40, 3), box(0, 0, 3, 16, 40, 13), box(-.8, -.8, 16, 17.6, 41.6, 1.4), ...[6, 32].flatMap(y => [box(20, y, 3, 1.6, 1.6, 21), box(37, y, 3, 1.6, 1.6, 21), box(20, y, 23, 18.6, 1.8, 2)]), ball(28.8, 19.4, 12, 7.4)]),
    'atl-garden': low([up(ring(16, 20, 11, 20, 20), 0, 5), ball(20, 20, 5, 17, 15, 0), tube(20, 20, 18.6, 4, 2.4), box(15, 36, 0, 10, 4, 9)]),
    'atl-farm': low([box(0, 0, 0, 40, 40, 2.4), ...[3, 13, 23].map(x => box(x, 3, 2.4, 6, 34, 12)), box(31, 16, 2.4, 9, 22, 9), box(30.4, 15.4, 11.4, 10.2, 23.2, 1.4)]),
    'atl-boiler': low([box(0, 0, 0, 40, 40, 4), box(2, 2, 4, 36, 13, 13), box(1.2, 1.2, 17, 37.6, 14.6, 1.4), ball(10, 27, 10, 8), ball(28, 27, 10, 8), ...[8, 20, 32].map(x => tube(x, 7, 18.4, 2.6, 11))]),
    'atl-shrine': low([box(0, 2, 0, 40, 36, 2), box(2, 4, 2, 36, 32, 2), box(8, 8, 4, 24, 22, 11), ...[6, 13, 27, 34].map(x => tube(x, 33.4, 4, 1.6, 11)), ...[8, 15, 22, 29].map(y => tube(35, y, 4, 1.6, 11)), box(2.4, 5, 15, 35.4, 31, 2.4), ...[0, 1, 2, 3, 4].map(k => ({...box(2.4 + 3.6 * k, 5.4, 17.4 + 1.8 * k, 35.4 - 7.2 * k, 30.6, 1.8), layer: k}))]),
  },
  centers: {
    'atl-power': {
      above: 27,
      lights: `${CROWN} b085ff d6bfff f6efff`, snow: '',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), ...[14, 33].flatMap(x => [14, 33].map(y => tube(x, y, 2, 8.6, 6))), tube(23.6, 23.6, 2, 4.4, 16), ball(23.6, 23.6, 21, 4, 6, 0)];
        const gauge = GAUGES.indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {'atl-kelp': GROWS, 'atl-coral': GROWS, 'atl-weed': GROWS},
  tiles: {},
  others: {'atl-lamp': {snow: '', glow: 'f0b04a ffd884 fff2c4'}, 'atl-vent': {snow: '', glow: 'ff5442 ff8d68 ffd0b0 ffd884'}, 'atl-jelly': {snow: '', glow: '5fe9e0 a9fbf0 f0fffb b085ff d6bfff f6efff f29068 ffc890'}, 'atl-': {snow: ''}},
  shine: '00ffff ffd884 fff2c4 ff5442 5fe9e0 a9fbf0 97ead2',
};

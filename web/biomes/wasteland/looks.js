// What there is to know about the wasteland's sprites, see looks.js of the meadow. The colours that give light are in ramps of their own, so that nothing else is lit by mistake.
import {box, ring, tube} from '../../solids.js';

const LIGHT = 'ffd571 fff0b2 fffdec eba93b', AMBER = 'ffb52e ffd05c ffe9a6 d98a12', GREEN = '84cd33 c1f360 f0ffb8 4b9124', FIRE = 'f8a63c ffd977 fff8d8 dc6a24';
const two = k => `-${k % 2}`;
export default {
  styles: {
    wastetin: {above: 28, turn: two, lobby: LIGHT, snow: ''},
    wastecrate: {above: 26, turn: k => `-${k % 4}`, lobby: LIGHT, snow: ''},
    wastecoach: {above: 24, turn: two, lobby: LIGHT, snow: ''},
    wasteruin: {above: 26, turn: two, lobby: LIGHT, snow: ''},
    wastedrum: {above: 20, turn: () => '-0', lobby: LIGHT, snow: '', outline: (k, o) => ring(14, 20 + o)},
  },
  low: {}, centers: {
    wastepower: {
      lights: `${LIGHT} ${FIRE} ${AMBER}`,
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), tube(30, 30, 2, 12, 2), tube(10, 10, 2, 4, 20), tube(23, 10, 2, 4, 20)];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  plants: {}, tiles: {},
  others: {'ws-': {snow: null, glow: `${LIGHT} ${AMBER} ${GREEN} ${FIRE} ff5442 c23a30`}},
  shine: 'ffd682 ff5442',
};

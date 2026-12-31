// What there is to know about the wasteland's sprites, see looks.js of the meadow. The colours that give light are in ramps of their own, so that nothing else is lit by mistake.
import {ring} from '../../solids.js';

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
  low: {}, centers: {}, plants: {}, tiles: {},
  others: {'ws-': {snow: null, glow: `${LIGHT} ${AMBER} ${GREEN} ${FIRE}`}},
  shine: 'ffd682 ff5442',
};

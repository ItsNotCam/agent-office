// What there is to know about the overgrown city's sprites, see looks.js of the meadow.
import {box, tube} from '../../solids.js';

const LIGHT = 'ffd571 eba93b', FIRE = 'dc6a24 f8a63c';
const style = {above: 34, turn: k => `-${k % 7}`, lobby: LIGHT, snow: ''};
export default {
  styles: Object.fromEntries(['ogbrick', 'ogpanel', 'ogstone', 'ogladder', 'ogplaster', 'ogpatch'].flatMap(name => [name, `${name}l`, `${name}r`]).map(name => [name, style])),
  low: {}, plants: {}, tiles: {},
  centers: {
    ogpower: {
      lights: `${LIGHT} ${FIRE}`,
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 4), box(3, 3, 4, 42, 42, 26)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2), tube(31, 31, 2, 11, 2)];
        const gauge = ['cpu', 'gpu', 'ram', 'disk'].indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(5.5 + gauge * 9.7, 45, 6.5, 8, .5, 19, true), box(45, 38.6 - gauge * 6, 6.5, .5, 5, 19, true)];
      },
    },
  },
  others: {'og-': {snow: null, glow: `${LIGHT} ${FIRE} ff5442`}},
  shine: 'ffd571 ff5442',
};

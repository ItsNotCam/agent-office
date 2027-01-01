// The shapes of the pink cubes, drawn by pixel/debug.py.
import {block, box} from '../../solids.js';

const same = () => '', GAUGES = ['cpu', 'gpu', 'ram', 'disk'];
export default {
  styles: {debug: {above: 4, turn: same, roof: () => []}},
  low: {'debug-low': {solids: block(0, 0, 40, 40, 14)}},
  centers: {
    debugdc: {above: 4, lights: 'eba349 fbd07d', snow: 'ff8ed6',
      solids(rest) {
        if (rest === '' || rest === '-hot') return [box(2, 2, 0, 44, 44, 30)];
        if (rest.startsWith('-up')) return [box(3, 3, 0, 42, 42, 14)];
        if (rest.startsWith('-roof')) return [box(2, 2, 0, 44, 44, 2)];
        const gauge = GAUGES.indexOf(rest.match(/^-([a-z]+)/)?.[1]);
        return gauge < 0 ? null : [box(6 + gauge * 10, 46, 6, 7, .5, 19, true)];
      }},
  },
  plants: {}, tiles: {'debug-floor': 'paved', 'debug-street': 'street'}, others: {'debug-': {snow: null}},
  shine: '',
};

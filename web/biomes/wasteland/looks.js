// What there is to know about the wasteland's sprites, see looks.js of the meadow. The colours that give light are in ramps of their own, so that nothing else is lit by mistake.
const LIGHT = 'ffd571 fff0b2 fffdec eba93b', AMBER = 'ffb52e ffd05c ffe9a6 d98a12', GREEN = '84cd33 c1f360 f0ffb8 4b9124', FIRE = 'f8a63c ffd977 fff8d8 dc6a24';
export default {
  styles: {}, low: {}, centers: {}, plants: {}, tiles: {},
  others: {'ws-': {snow: null, glow: `${LIGHT} ${AMBER} ${GREEN} ${FIRE}`}},
  shine: 'ffd682 ff5442',
};

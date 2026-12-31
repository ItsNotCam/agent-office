// What there is to know about the sprites that came first: every kind of office building, the small houses, and what grows.
const same = () => '', still = () => '-0';  // one sprite for all floors: square buildings show the same sides anyway, and the round ones have a number

export default {
  styles: {
    glass: {above: 26, turn: same}, brick: {above: 22, turn: same}, sand: {above: 28, turn: same}, stone: {above: 24, turn: same}, white: {above: 7, turn: same},
    round: {above: 18, turn: still}, facet: {above: 26, turn: still}, twist: {above: 27, turn: k => `-${k}`}, curve: {above: 14, turn: still}, fan: {above: 11, turn: still},
  },
};

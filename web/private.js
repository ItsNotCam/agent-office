// The office of a chat with one agent in it: a small room laid out round that person's desk, one plan for each kind of room.
// `size` is [wide, deep]. `seat` is the chair's tile and whether the desk is turned. The door is always three tiles from the right end. `windows` say how far along each back wall,
// `rug` and `round` are [colour, x, y] with a size for a square one, and a + means that it hangs on the wall.
// In a team's room the top corner of this is the leader's, see `CORNER` in room.js: with its own `floor`, behind `glass` in a frame of that colour, and the `way`
// in that many tiles along, if not 4.
// Tall things stay by the walls, so nothing hides the person, and the tiles in front of the desk stay free for their label.

export const PRIVATE = {
  classic: {floor: 'floor-parquet', glass: 'steel', size: [7, 7], seat: [2, 2], windows: {r: [2], l: [2]}, rug: ['', 1, 2, 5, 4], extra: 'nameplate', things: [
    ['bookcase-r', 0, 0], ['planter', 2, 0], ['credenza-oak-l', 0, 2], ['+diploma-l', 4.2], ['rack-l', 0, 6], ['visitor-teal', 2, 5], ['dogbed', 5, 4], ['plant', 6, 0]]},

  pods: {floor: 'floor-parquet', glass: 'steel', size: [7, 7], seat: [2, 2, 1], windows: {r: [1], l: [1]}, rug: ['teal', 2, 1, 3, 4], extra: 'nameplate', things: [
    ['rack-r', 0, 0], ['cabinet-r', 3, 0], ['snakeplant', 0, 3], ['+board-l', 4.5], ['sofa-l', 0, 4], ['lowtable-l', 1.5, 5], ['visitor-navy-t', 5, 2], ['plant', 6, 0]]},

  // a corner desk, with music and a coat by the door
  loft: {floor: 'floor-parquet', glass: 'black', size: [7, 8], seat: [2, 3], side: 'right', windows: {r: [], l: [1, 3, 5]}, rug: ['red', 1, 3, 5, 4], extra: 'nameplate', things: [
    ['rack-r', 0, 0], ['records-r', 1, 0], ['+picture-r', 1], ['+print-r', 2.2], ['guitar', 3, 0], ['planter', 0, 7], ['visitor-red', 2, 6], ['coatstand', 6, 0]]},

  benches: {floor: 'floor-carpet', glass: 'black', size: [8, 7], seat: [3, 2, 1], windows: {r: [1, 3], l: []}, round: ['navy', 4, 3], extra: 'nameplate', things: [
    ['bookcase-l', 0, 0], ['bookcase-l', 0, 2], ['globe', 0, 4], ['rack-l', 0, 6], ['credenza-black-r', 1, 0], ['planter', 3, 0], ['visitor-navy-t', 6, 2], ['plant', 7, 0]]},

  // a little round table to talk at
  round: {floor: 'floor-parquet', glass: 'steel', size: [8, 7], seat: [2, 2], windows: {r: [1], l: [2, 4]}, round: ['sand', 3, 3], extra: 'nameplate', things: [
    ['rack-r', 0, 0], ['+shelf-r', 3], ['credenza-paper-r', 3, 0], ['snakeplant', 0, 3], ['floorlamp', 0, 5], ['plant', 0, 6], ['armchair', 6, 2], ['cafetable', 6, 3], ['visitor-teal', 6, 4], ['plant', 7, 0]]},

  lounge: {floor: 'floor-parquet', glass: 'steel', size: [8, 7], seat: [4, 2], windows: {r: [3], l: [3]}, rug: ['steel', 3, 1, 4, 4], round: ['plum', 2.3, 5], extra: 'nameplate', things: [
    ['rack-r', 0, 0], ['records-r', 1, 0], ['+picture-r', 1], ['+print-r', 2], ['floorlamp', 0, 2], ['sofa-l', 0, 3], ['lowtable-l', 1.5, 4], ['plant', 0, 6], ['planter', 3, 0], ['visitor-plum', 4, 5], ['snakeplant', 7, 0]]},

  // the captain's chair, with consoles on three sides
  bridge: {floor: 'floor-lab', glass: 'black', way: 1, size: [8, 8], seat: [3, 3], side: 'both', windows: {r: [1, 3], l: [5]}, round: ['glow', 4, 4], things: [
    ['core', 0, 1], ['rack-l', 0, 3], ['core', 0, 7], ['boxes', 7, 0], ['visitor-navy', 3, 6]]},

  moon: {floor: 'floor-deck', glass: 'steel', size: [8, 7], seat: [3, 2, 1], windows: {r: [1, 3], l: [3]}, rug: ['glow', 3, 1, 3, 4], extra: 'nameplate', things: [
    ['core', 0, 0], ['telescope', 1, 0], ['boxes', 3, 0], ['suit', 0, 2], ['hydro', 0, 3], ['rack-l', 0, 6], ['visitor-paper-t', 6, 2], ['core', 7, 0]]},

  reef: {floor: 'floor-lab', glass: 'steel', size: [7, 7], seat: [2, 2], windows: {r: [2], l: [1]}, round: ['sand', 3, 3], extra: 'nameplate', things: [
    ['tank', 0, 0], ['coral', 3, 0], ['tank-t', 0, 3], ['rack-l', 0, 6], ['chest', 5, 3], ['visitor-paper', 2, 5], ['coral', 6, 0]]},

  wizard: {floor: 'floor-parquet', glass: 'oak', size: [7, 8], seat: [2, 3], windows: {r: [2], l: [3]}, round: ['star', 3, 4], things: [
    ['bookcase-r', 0, 0], ['candles', 3, 0], ['telescope', 0, 3], ['bookcase-l', 0, 5], ['rack-l', 0, 7], ['candles', 0, 2], ['orb', 5, 3], ['visitor-oak', 2, 6], ['cauldron', 6, 0]]},

  neon: {floor: 'floor-deck', glass: 'neon', size: [7, 7], seat: [2, 2, 1], side: 'right', windows: {r: [1], l: [3]}, rug: ['pink', 1, 1, 4, 4], things: [
    ['vend', 0, 0], ['arcade', 3, 0], ['+neonsign-l', 1.5], ['rack-l', 0, 5], ['visitor-pink-t', 5, 2], ['arcade', 6, 0]]},

  // whoever drops by here has paws
  clinic: {floor: 'floor-parquet', glass: 'steel', size: [8, 7], seat: [3, 2], windows: {r: [1, 3], l: [3]}, rug: ['red', 2, 2, 4, 3], extra: 'nameplate', things: [
    ['rack-r', 0, 0], ['critterbed', 1, 0], ['eggpod', 3, 0], ['+pawsign-l', 1.5], ['critterbed-t', 0, 3], ['eggpod', 0, 5], ['critterbed', 6, 3], ['visitor-red', 3, 5], ['plant', 7, 0]]},

  farm: {floor: 'floor-parquet', glass: 'oak', size: [7, 7], seat: [2, 2, 1], windows: {r: [1], l: [3]}, rug: ['sand', 2, 1, 3, 4], extra: 'nameplate', things: [
    ['haystack', 0, 0], ['cropbed', 1, 0], ['barrel', 3, 0], ['+toolrack-l', 1.5], ['cropbed-t', 0, 3], ['rack-l', 0, 6], ['haybale', 5, 2], ['hens', 2, 5], ['sheep', 5, 5], ['squash', 6, 0]]},
};

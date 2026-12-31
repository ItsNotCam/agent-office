// The desert's trains, their stations and the ends of its tunnels, carved from cubes: the map draws them, and the view from a train builds the very
// same in 3D. An old express in teal and cream under a red roof, with the desert's dust on its skirts, and a sleek one in white and cobalt that hangs
// from its beam: both in colours that nothing on the ground has.
import {AIR, BEAM, PROPS} from '../../monorail.js';
import {CAR, MOUTH, PLATFORM, WARM, carve, facing} from '../../voxel.js';

const CREAM = [250, 240, 214], RUST = [30, 112, 124], DEEP = [20, 72, 90], ROOF = [178, 62, 48], VENT = [214, 98, 66], BRASS = [240, 190, 74];  // `RUST` and `DEEP` are its two teals
const DARK = [46, 36, 40], PANE = [66, 62, 84], DUST = [206, 164, 112], PALE = [255, 240, 196, 1], TAIL = [240, 90, 60, 1];
const WHITE = [248, 246, 240], PEARL = [206, 208, 216], COPPER = [44, 86, 172], BURNT = [28, 52, 112], NIGHT = [34, 38, 76], UNDER = [52, 50, 72];  // `COPPER` and `BURNT` are its two blues
// The same dust every time: more of it the lower down, and some spots that are thick with it.
const grain = (u, v, z) => (Math.round(u * 2) * 37 + Math.round(v * 2) * 57 + z * 91 & 255) / 255;

// ---------- the old express ----------

// The front has a long rounded nose with a lamp in a brass ring and a plate to throw things off the line, and the back an open platform with a rail.
const express = end => facing([CAR, 8.5, 11], (u, v, z) => {
  const a = Math.abs(v), e = u * (end || 1), half = CAR / 2, nose = end > 0 ? Math.max(0, (e - half + 7) / 7) : 0, open = end < 0 && e > half - 3.2;
  if (Math.abs(u) > half - (end ? 0 : .3)) return null;
  if (z === 0) return nose > .55 ? a < 4.4 - (nose - .55) * 7 ? DARK : null : Math.abs(u) > 4.5 && Math.abs(u) < 10.5 && a > 2 && a < 3.8 ? DARK : null;
  if (open) {  // the platform at the back, under the end of the roof
    if (z > 9) return null;
    if (z === 9) return a < 3.6 && e < half - 1 ? ROOF : null;
    if (a > 3.9) return null;
    if (z <= 2) return z === 2 ? DARK : grain(u, v, z) < .5 ? DUST : DEEP;
    const edge = a > 3 || e > half - .8;
    if (z === 5) return edge ? BRASS : null;
    if (z < 5) return edge && ((u + v + 40) % 1.5 < .6) ? BRASS : e > half - 1 && a < .6 && z === 3 ? TAIL : null;
    return a > 3 && e > half - 1 ? BRASS : null;
  }
  const bend = nose * nose, tall = 10.2 - 4.6 * bend, wide = 4.2 - 2.3 * bend;
  if (a > wide || z > tall) return null;
  if (z === 10) return a < 1.6 && !(end > 0 && e > half - 8) ? (u + 40) % 3.5 < 2 ? VENT : PANE : null;  // the little windows along the roof
  if (z === 9) return a < wide - .7 ? ROOF : null;
  if (z === 1) return grain(u, v, z) < .72 ? DUST : DEEP;
  if (z === 2) return grain(u, v, z) < .42 ? DUST : RUST;
  if (nose > .82 && z >= 4 && z <= 5) return a < 1 ? PALE : a < 1.8 ? BRASS : z === 4 ? RUST : CREAM;
  if (z === 3) return grain(u, v, z) < .12 ? DUST : RUST;
  if (z === 4) return BRASS;
  if (nose > .25) {  // the windows of the cab, and a stripe that comes to a point on the nose
    if (z >= 6 && z <= 7 && nose < .68) return Math.abs(a - 0) < .45 ? CREAM : PANE;
    return z === 5 && a > wide - 1.6 * nose - .4 ? RUST : CREAM;
  }
  if (z === 8) return DEEP;
  if (z === 5) return CREAM;
  if (end === 0 && Math.abs(u) > half - 2) return Math.abs(u) > half - .8 ? DEEP : z === 6 && a > 3.4 ? BRASS : DEEP;  // a door at each end
  const bay = ((u + 41) % 3.6);
  if (bay > 1.1 && !(z === 7 && (bay < 1.7 || bay > 3.1))) return Math.floor((u + 41) / 3.6) % 5 === 3 ? PANE : WARM;  // windows with rounded heads
  return CREAM;
});

// ---------- the sleek one ----------

// Long pointed noses in white with a cobalt tip, one dark band of glass from end to end, and two cobalt arms that hold on to the beam.
const sleek = end => facing([CAR, 9, BEAM - AIR], (u, v, z) => {
  const a = Math.abs(v), e = u * (end || 1), half = CAR / 2, t = end ? Math.max(0, (e - half + 11) / 11) : 0, bend = t * t;
  if (z > 9) return a < 1 && Math.abs(Math.abs(u) - 5.5) < 1.2 ? z > 11 ? BURNT : COPPER : null;
  const wide = (z < 1 ? 2.6 : z > 8 ? 2.6 : z < 2 || z > 7 ? 3.7 : 4.3) - 2.8 * bend;
  if (a > wide || z > 9.4 - 4.4 * bend || z < 1.6 * bend - .5 || Math.abs(u) > half - (end ? 0 : .3)) return null;
  if (t > .9) return COPPER;
  if (z < 1) return UNDER;
  if (z === 2) return COPPER;
  if (z === 3) return t > .72 && a > .6 ? end > 0 ? PALE : TAIL : grain(u, v, z) < .1 ? DUST : WHITE;
  if (t > .34 && z >= 4 + Math.max(0, t - .6) * 6 && z <= 7) return t < .4 ? COPPER : NIGHT;
  if (z >= 5 && z <= 6 && t <= .34) return (u + 40) % 6 < 5 ? (u + 40) % 6 < 4.4 ? WARM : NIGHT : PEARL;
  if (z > 8) return a < .8 ? COPPER : PEARL;
  return WHITE;
});

export const trains = {default: {front: express(1), middle: express(0), back: express(-1)}, futuristic: {front: sleek(1), middle: sleek(0), back: sleek(-1)}};

// ---------- a station ----------

const STONE = [222, 168, 112], SHADE = [188, 134, 92], LIME = [240, 208, 158], TILE = [46, 152, 150], AZURE = [58, 100, 160];
const WOOD = [128, 84, 56], CLOTH = [194, 74, 52], CANVAS = [244, 222, 180], HOLE = [96, 58, 52], JAR = [184, 96, 62];

// Sandstone, with a tiled edge at the track, a wall of pointed arches, a wind tower at one end, and a striped cloth for shade on wooden posts.
// `side` is where the track is, 1 or -1 across. Under the cloth it's lit.
export const platform = side => (u, v, z) => {
  const a = Math.abs(u), b = v * side, far = PLATFORM[0] / 2;
  if (z < 3) {
    if (a > far - 1 && z < 2) return null;
    if (z === 2) return b > 5 ? (u + 40) % 3 < 1.5 ? TILE : AZURE : b > 3.8 || (u + 40) % 6 < .6 || (b + 40) % 4 < .6 ? SHADE : STONE;
    return b > 5.5 && z === 1 ? LIME : (u + 40 + z * 3) % 6 < .6 ? SHADE : STONE;
  }
  // The wind tower: tall slots near the top, a band of tiles, and teeth.
  if (u > 19 && u < 27 && b < -.5 && b > -6) {
    if (z < 17) return z > 9 && z < 16 && (u + 40) % 2.5 < 1.2 ? HOLE : z === 9 ? TILE : z === 16 ? LIME : z < 9 && Math.abs(u - 23) < 1.6 && z < 8 ? WARM : STONE;
    return z === 17 && (u + 40) % 3 < 1.6 ? LIME : null;
  }
  // The wall at the back, with its arches: each a doorway or a window in the dark, pointed at the top.
  if (b < -4 && b > -6 && a < 19) {
    const bay = ((u + 42) % 8) - 4, door = Math.abs(bay) < 2.3 && z < 10.5 - Math.abs(bay) * 1.4;
    if (door) return b < -5 ? Math.floor((u + 42) / 8) % 2 ? WARM : HOLE : null;
    if (z < 13) return Math.abs(bay) < 3.1 && z < 11.5 - Math.abs(bay) * 1.4 ? LIME : z % 4 === 0 ? SHADE : STONE;
    return z === 13 ? TILE : z === 14 && (u + 40) % 4 < 2 ? STONE : null;
  }
  // Posts, with a jar at the foot of some, and lanterns that hang from the edge of the cloth.
  if (b > 2 && b < 3.4 && [5.5, 16.5].some(p => Math.abs(a - p) < .6) && z < 12) return WOOD;
  if (b > 1.2 && b < 4 && Math.abs(a - 11) < 1.3 && z < 6) return z === 5 ? (Math.abs(a - 11) < .7 ? SHADE : null) : JAR;
  if (a < 21 && b > -4.2 && b < 6) {
    const slope = Math.round(13.4 - (b + 4.2) * .2);  // it hangs a little lower at the front
    if (z === slope) return Math.floor((u + 44) / 3.5) % 2 ? CLOTH : CANVAS;
    if (b > 5 && z === slope - 1) return (u + 44) % 3.5 > 1 && (u + 44) % 3.5 < 2.6 ? CLOTH : null;  // its scalloped edge
    if (b > 3 && b < 4.4 && Math.abs(a - 11) < .7 && z > 8 && z < slope) return z === 9 ? WARM : z === 10 ? BRASS : z > 10 ? DARK : null;
  }
  return null;
};
export const station = (turn, side) => carve(turn, PLATFORM, platform(side));

// One that's as high as the hanging train, on stone legs with arches between them and a lit stair tower in the middle.
export const raised = side => {
  const top = platform(side);
  return (u, v, z) => {
    if (z >= AIR) return top(u, v, z - AIR);
    const a = Math.abs(u), b = Math.abs(v);
    if (a < 3.4 && b < 3) return z < 6 && a < 1.4 && b > 2.2 ? HOLE : z === 6 || a > 2.6 && z % 3 === 0 ? SHADE : z > 2 && z < 5 && a > 1.8 ? WARM : STONE;
    const pier = PROPS.some(p => Math.abs(a - p) < 1.6);
    if (pier && b < 2.4) return z % 4 === 0 ? SHADE : STONE;
    if (b < 2.4 && z >= 5 && a < PROPS[1] && PROPS.every(p => Math.abs(a - p) >= 1.6)) return z >= 7 - (Math.min(...PROPS.map(p => Math.abs(a - p)), a - 3.4) < 2 ? 2 : 0) ? STONE : null;  // the arch between
    return null;
  };
};
export const high = (turn, side) => carve(turn, [PLATFORM[0], PLATFORM[1], PLATFORM[2] + AIR], raised(side));

// ---------- the end of a tunnel ----------

const BANDS = [[138, 64, 48], [168, 80, 54], [188, 100, 62], [216, 146, 92], [164, 72, 52], [196, 112, 68], [142, 76, 62]], SAND = [224, 170, 108];
// It faces the way out, with a red mesa behind it that runs into the mountain: banded rock with sand on top. The gate itself is of sandstone,
// with a band of tiles round a pointed frame and teeth along the top. A gate `up` higher than the usual one is for the hanging train.
export const gate = up => (u, v, z) => {
  const a = Math.abs(v), wall = 9 + up, open = z < wall ? a < 5.8 : a * a + (z - wall) ** 2 < 34;
  if (u < 7) {
    const lump = Math.sin(u * .9 + v * .7) * .9 + Math.sin(u * .4 - v * 1.3) * .8, crest = 18 + up + (u - 7) * .1 - Math.max(0, a - 8.5) * (2.2 + up * .1) + (a < 11 ? Math.sin(v * .55) * .8 : lump);
    if (z > crest) return null;
    return z > crest - 1 ? SAND : BANDS[Math.floor((z + lump * .5 + 14) / 2.6) % BANDS.length];
  }
  const top = 17 + up;
  if (a > 11 || z > top + 2 || u > 10 && a < 8.6) return open ? null : u <= 10 && a <= 11 && z <= top ? STONE : null;
  if (open) return u < 8.5 ? [30, 20, 28, 1] : null;
  if (z > top) return (v + 40) % 4 < 2 && u > 8 ? LIME : null;
  if (z === top) return LIME;
  if (z === top - 2) return (v + 40) % 2.5 < 1.3 ? TILE : AZURE;
  // The frame: a pointed arch that stands out, and its stones by turns light and dark.
  const c = 2.2, inner = (a + c) ** 2 + Math.max(0, z - wall) ** 2;
  if (z < wall ? a < 8.2 : inner < (8.2 + c) ** 2) return (Math.floor(z < wall ? z / 2.5 : Math.atan2(z - wall, v) * 5) + 40) % 2 ? LIME : [214, 132, 84];
  if (u > 10) return a >= 8.6 ? z % 3 === 0 ? SHADE : STONE : null;  // a buttress at each side
  return z % 4 === 0 || (Math.floor(v) + (z >> 2) * 3) % 7 === 0 ? SHADE : STONE;
};
export const mouth = turn => carve(turn, MOUTH, gate(0));
export const tall = turn => carve(turn, [MOUTH[0], MOUTH[1], MOUTH[2] + AIR], gate(AIR));
export {AIR, CAR, MOUTH, PLATFORM};

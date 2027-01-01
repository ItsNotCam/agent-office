// Pink blocks for all that moves on the map: trains, their stations and tunnels, cars and people.
import {CAR, MOUTH, PLATFORM} from '../../voxel.js';
import {carving} from './checks.js';

const coach = carving([CAR, 8.5, 10]), halt = carving([PLATFORM[0], PLATFORM[1], 5]), hole = carving(MOUTH, (u, v, z) => Math.abs(v) > 6 || z > 14);
const kit = {train: {front: coach, middle: coach, back: coach}, station: turn => halt(turn), mouth: turn => hole(turn), up: 0, hung: false};
export default {
  peak: [[84, 20, 64], [255, 94, 200]], hill: null,
  town: null, still: null, round: null, moving: null, tall: null,
  autos: [carving([9, 5, 5])], afloat: [], carved: [], walkers: 'debug-walker',
  trains: () => kit,
  lights: null, pools: null, glow: null,
};

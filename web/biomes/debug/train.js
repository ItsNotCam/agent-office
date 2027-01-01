// The ride through flat grey land, with pink checks for all that a biome is to give a look. What each of these is stands at the head of ../meadow/train.js.
import {DARK, PINK, checked, cube, glsl} from './checks.js';

const {atan2, cos, sin} = Math, GREY = `mix(vec3(.36, .375, .42), vec3(.41, .425, .465), mod(floor(v_at.x) + floor(v_at.y), 2.))`;
// From along, across and up, in sixteenths of a tile, to where that is.
const here = (x, y, z, way) => ([u, v, h]) => [x + (u * cos(way) - v * sin(way)) / 16, y + (u * sin(way) + v * cos(way)) / 16, z + h / 16];
// What the ride's shaders can't do without, see `whole` in biomes.js.
export const ROCKS = 'const vec3 ROCKS[6] = vec3[6](vec3(.2, .05, .15), vec3(.33, .08, .25), vec3(.33, .08, .25), vec3(1., .37, .78), vec3(1., .37, .78), vec3(1., .5, .84));';

// A bare box of checks round the desk, with an opening in front and one on each side.
const cabin = {
  panes: () => [[[1.2, -.9, -.36], [1.2, .9, -.36], [1.2, .9, .5], [1.2, -.9, .5]]],
  room(s, {SILL, TOP, BACK, POST}) {
    const wall = ([a, A], [b, B], at, by = .3) => { const n = Math.max(1, Math.round((A - a) / by)), m = Math.max(1, Math.round((B - b) / by)), p = k => a + (A - a) * k / n, q = k => b + (B - b) * k / m;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s.side([at(p(i), q(j)), at(p(i + 1), q(j)), at(p(i + 1), q(j + 1)), at(p(i), q(j + 1))], (i + j) % 2 ? '#541440' : '#ff5ec8'); };
    const front = (y, z) => [1.2, y, z], back = (y, z) => [-1.5, y, z];
    wall([-1, 1], [-1.45, -.36], front), wall([-1, 1], [.5, .7], front), wall([-1, -.9], [-.36, .5], front), wall([.9, 1], [-.36, .5], front);
    wall([-1, 1], [-1.45, .7], back), wall([-1.5, 1.2], [-1, 1], (x, y) => [x, y, .7]), wall([-1.5, 1.2], [-1, 1], (x, y) => [x, y, -1.45]);
    for (const y of [-.95, .95]) {
      const side = (x, z) => [x, y, z];
      wall([-1.5, 1.2], [-1.45, SILL], side), wall([-1.5, 1.2], [TOP, .7], side), wall([-1.5, BACK], [SILL, TOP], side), wall(POST, [SILL, TOP], side), wall([.7, 1.2], [SILL, TOP], side);
    }
  },
};

export default {
  consts: {ROCKS},
  water: `c = ${glsl('v_at')};`, land: `c = ${GREY};`,
  bank: `c = ${glsl('v_at')};`, rock: `c = ${glsl('v_at', '2.')};`,
  plant: `// A cube, or as much of one as this spot sees.
    vec3 way = normalize(v_at - u_eye), half_ = vec3(.3, .3, .45) * v_data.x, m = v_foot + vec3(0, 0, half_.z), a = (m - half_ - u_eye) / way, b = (m + half_ - u_eye) / way, lo = min(a, b), hi = max(a, b);
    float t = max(max(lo.x, lo.y), lo.z);
    if (t > min(min(hi.x, hi.y), hi.z) || t < 0.) discard;
    at = u_eye + way * t;
    c = ${glsl('(at - m + 8.)')};`,
  horizon: '', storm: '', sky: null, over: null, glass: null, pane: null,

  colours: {clear: [[.72, .74, .78], [.5, .54, .62]], grey: [[.6, .62, .66], [.45, .48, .54]], fog: [[.72, .74, .78], [.68, .7, .74]]},
  haze: {still: .008, rain: .012, snow: .016, fog: .075},
  edge: () => [0, -9], dry: -.4,
  tufts: null, stone: null, poles: false,
  board: ['#541440', '#ff5ec8', '#541440', '#ffffff'],
  shadow: 'vec3(.6, .6, .66)',
  falls: null, indoors: null, tell: null, murk: null,
  tunnel: 0, holes: false, faces: null,
  bore: `c = ${glsl('v_at')};`,
  people: () => (u, v, z) => Math.abs(u) < 3 && Math.abs(v) < 3 && z < 20 ? checked(u, v, z) : null,
  plants: {'debug-tree': {size: 1, what: 0, reach: [.5, 1], shadow: [.35, .6]}},
  stand: null, streets: null,
  // The rails there are, on pink banks and bridges, with cubes beside them.
  railway(tools, {hung, rail: {line, step}}) {
    const pink = PINK.map(v => v / 255), dark = DARK.map(v => v / 255);
    tools.railway([pink, dark, dark]);
    if (hung) tools.beam();
    for (let d = 1; d < line.length * step; d += 3) { const p = tools.at(d); if (tools.inside(d) < 0) cube(tools.mesh, here(p.x, p.y, p.z, p.way), [-1.5, 1.5], [6, 9], [-1, 2], 9); }
  },
  platform({mesh}, {x, y, z, way, side}) { cube(mesh, here(x, y, z, way), [-29, 29], side > 0 ? [-9, 6] : [-6, 9], [-6, 1]); },
  mouth({mesh}, {x, y, z, way}) { const spot = here(x, y, z, way); for (const v of [-11, 7]) cube(mesh, spot, [-2, 3], [v, v + 4], [-2, 16]); cube(mesh, spot, [-2, 3], [-11, 11], [16, 21]); },
  lamps({mesh}, all) { for (const [x, y, z, , way] of all) cube(mesh, here(x, y, z / 16, way), [-1, 1], [-1, 1], [0, 18]); },
  cabin,
};

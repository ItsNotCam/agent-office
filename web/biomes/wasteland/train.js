// How the wasteland looks from a wagon: a cart track over burnt earth, hills of boulders, ruins, places of tin, and a wide pale sky, green in a storm, with clouds like mushrooms far off when
// bombs fall. shapes.js has what stands there, and seat.js where you sit. See ../meadow/train.js for what each of these is.
import {WHERE} from '../../atlas.js';
import meadow, {list, water} from '../meadow/train.js';
import {folk, halt} from './halt.js';
import {RUT} from './land.js';
import seat from './seat.js';
import {shaped, sort, stand} from './shapes.js';
import {faces} from './skins.js';
import {BED, LEVELS, RIVER, SOIL} from './soil.js';
import {some} from '../../some.js';

const {max, min} = Math;
const FLAT = Object.keys(WHERE).filter(name => name.startsWith('ws-') && shaped(name));
// What each throws on the ground, as [wide, high] in tiles.
const SHADOW = {crag: [3, 4], ridge: [3, 2], tower: [2, 5], pylon: [.3, 3], dish: [2, 3], car: [.7, .5], bus: [1.2, .8]};
const shadow = name => SHADOW[sort(name)[0]] ?? [0, 0];

// No road, only what carts have worn into the ground: a strip of the same earth, with two ruts in it that `bank` below draws, and that runs out into the land on both sides. Over the river it's planks.
function railway({mesh, at, KIND}, {rail: {line, step}, land}) {
  const N = line.length, SKIP = 3, EDGE = .8, across = (p, v, up) => [p.x - Math.sin(p.way) * v, p.y + Math.cos(p.way) * v, p.z + up], wet = p => +(land.field(land.green, ...land.at(p.x, p.y)) < BED), tint = ([x, y]) => max(-2.4, land.field(land.green, ...land.at(x, y)));
  for (let n = 0; n < N; n += SKIP) {
    const m = min(n + SKIP, N), p = at(n * step), q = at(m * step), over = wet(p) || wet(q);
    const strip = (v, w, up, low) => { const four = [across(p, v, up), across(p, w, low), across(q, w, low), across(q, v, up)]; mesh.quad(KIND.BANK, four, {uv: [[v, n * step], [w, n * step], [w, m * step], [v, m * step]], data: four.map(f => [tint(f), over, 0, 0]), up: 1}); };
    strip(-EDGE, EDGE, -.05, -.05);
    for (const e of [-1, 1]) strip(e * EDGE, e * (EDGE + .7), -.05, -.7);
  }
}
// A halt, and those who wait there. `spot` takes 48ths of a tile.
const platform = ({mesh}, {x, y, z, way, side}) => { const [c, s] = [Math.cos(way), Math.sin(way)]; halt(mesh, ([u, v, h]) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16], side); };
// The tracks that go from the halts to the places.
function streets(c, {tracks = []}) {
  c.lineCap = c.lineJoin = 'round';
  for (const [wide, ink] of [[.7, '#76664966'], [.34, '#86765499']]) for (const {line} of tracks) { c.strokeStyle = ink, c.lineWidth = wide, c.beginPath(), line.forEach(([x, y], n) => c[n ? 'lineTo' : 'moveTo'](x, y)), c.stroke(); }
}

const stormy = now => now.kind === 'storm', ashen = now => now.kind === 'snow';
export default {
  ...some(meadow, 'bore lamps mouth plant'),
  consts: {
    RIVER: `const vec3 RIVER[3] = vec3[3](${list(RIVER)});`,
    WATER: `const vec3 WATER[3] = vec3[3](${list([[46, 58, 30], [66, 80, 42], [104, 118, 62]])});`,
    turn: `uniform mat3 u_turn;
uniform vec3 u_place;`,  // how what moves is turned, and where it is, for a hide that moves along with its animal
    ROCKS: `const vec3 ROCKS[6] = vec3[6](${list([[58, 51, 45], [82, 73, 63], [104, 94, 80], [128, 117, 99], [152, 141, 120], [174, 164, 143]])});`,
    LEAF: `const vec3 LEAF[6] = vec3[6](${list([[52, 46, 34], [68, 60, 42], [86, 76, 50], [106, 94, 60], [126, 113, 73], [146, 132, 88]])});`,
    // The map's ground: how dark it is by its `kind`, see soil.js, with grit in it. `low` is how many tones darker it's worn.
    SOIL: `const vec3 SOIL[6] = vec3[6](${list(SOIL)});
vec3 soil(float kind, vec2 p, float low) {
  vec2 q = floor(p * 20. + .001);
  float tuft = noise(p * vec2(5.2, 4.6) + 7.), grit = hash(q), t = kind + (noise(p * 1.7) - .5) * 1.5 + (tuft - .5) * 1.1 + (dots(q) - .5) * .4;
  if (kind < ${BED.toFixed(1)}) return RIVER[kind < ${(BED - 1.5).toFixed(1)} + (tuft - .5) ? noise(p * 3.) > .6 ? 2 : 1 : 0];
  float n = ${LEVELS.map(l => `step(${l.toFixed(2)}, t)`).join(' + ')} - low;
  return SOIL[clamp(int(n + .5) + (grit > .985 ? 1 : grit < .03 ? -1 : 0), 0, 5)];
}`,
  },
  water: water('c = WATER[clamp(int(floor(2.4 - deep * 2.2 + b * .8 + wave * 1.4 + small * .6)), 0, 2)];'),
  // What kind of ground it is is in how lush it's said to be, see lie() in land.js.
  land: `c = soil(v_is.y, p, 0.) * (1. - clamp(bump, -.5, .5) * .16 + clamp(v_is.z, -.4, .4) * .5);
    if (fine > .05 && v_is.y > 0. && abs(noise(p * 1.7 + 60.) - .5) < .012 && broad > .5) c = mix(c, SOIL[1], fine * .7);  // cracks`,
  // The cart track, worn away in places.
  bank: `vec2 p = floor(v_at.xy * 20. + .001) / 20.;
    float side = abs(abs(v_uv.x) - ${RUT}) + (noise(p * 3.1) - .5) * .05, there = step(.24, noise(vec2(v_uv.y * .9, sign(v_uv.x) * 7. + 20.)));
    c = soil(v_data.x, p, side < .055 ? 2. * there : side < .085 ? there : 0.);
    if (v_data.y > .5) {  // planks over the river
      float n = floor(v_uv.y * 5.), gap = fract(v_uv.y * 5.);
      if (abs(v_uv.x) > .56 + hash(vec2(n, 3.)) * .16) discard;
      c = mix(vec3(.345, .267, .188), vec3(.47, .373, .267), step(.45, hash(vec2(n, 8.)))) * (gap < .14 ? .45 : hash(floor(v_uv * vec2(9., 30.))) < .16 ? .82 : 1.);
    }
    if (snowy(v_at.xy * .9, u_on.z * 1.5 - .2)) c = mix(c, SNOW, .8);`,
  faces, rock: '',  // whatever has a shape of its own, and no mountains
  // Bare peaks and broken towers far off, and when bombs fall, one cloud after another that rises between them.
  horizon: `float ridge = .02 + noise(vec2(round * 6. + 20., 1.)) * .085 + abs(fract(round * 4.1) - .5) * .035;
  if (u_own.y > .02) for (int k = 0; k < 3; k++) {
    float T = u_on.w / 17. + float(k) * .37, n = floor(T), s = (T - n) * 17., way = 6.28318 * hash(vec2(n, float(k) * 7.3 + 1.)), up = 1. - exp(-s * .34), off = round - way;
    vec2 q = vec2((off - 6.28318 * floor(off / 6.28318 + .5)), w.z);
    q = floor(q * 300. + .5) / 300.;
    if (abs(q.x) > .16) continue;
    float high = .03 + .085 * up, cap = .018 + .036 * up, lump = noise(q * 90. + n) * .014, gone = smoothstep(17., 11., s) * smoothstep(.2, 1.2, s) * u_own.y;
    float head = length((q - vec2(0, high)) * vec2(1., 1.55)) - cap - lump, stem = abs(q.x) - (.007 + .012 * up * pow(clamp(1. - q.y / high, 0., 1.), 3.)) - lump * .4;
    if (head < 0. || stem < 0. && q.y < high) c = mix(c, (q.y < high - cap * .25 && head < 0. || head > 0. && q.y > high * .5 ? vec3(.98, .62, .28) : q.x < -cap * .2 ? vec3(.95, .84, .7) : vec3(.74, .62, .54)) * mix(u_tint, vec3(1), .4), gone);
    if (s < 1.6) c += vec3(1., .86, .55) * .32 * sin(s / 1.6 * 3.14159) * u_own.y * max(0., 1. - length(q) / .16);  // one soft light that comes up and goes
  }
  if (w.z < ridge) c = mix(mix(vec3(.36, .36, .37), vec3(.5, .49, .46), step(.5, fract(round * 4.1))) * u_tint + STAGE * (1. - u_tint), u_sky, .55 + .4 * smoothstep(.03, -.01, w.z));
  float n = floor(round * 40.), f = fract(round * 40.), town = smoothstep(.56, .7, noise(vec2(round * 1.9 + 7., 3.))), tall = town * (.012 + .05 * hash(vec2(n, 5.))) * (hash(vec2(n, floor(f * 4.))) > .4 ? 1. : .74);
  if (w.z < tall && f > .12 && f < .8) c = mix(vec3(.3, .29, .32) * u_tint + STAGE * (1. - u_tint), u_sky, .5 + .4 * smoothstep(.03, -.01, w.z));`,
  // A storm glows: all of it leans to green, and more of it the further off it is.
  over: `vec3 over(vec3 c, vec3 p, float open) { return u_own.x > 0. ? c * mix(vec3(1), vec3(.86, 1.04, .62), u_own.x * open * .8) : c; }`,
  // Grey skies are a storm's here, see murk.
  colours: {clear: [[.86, .81, .66], [.47, .58, .62]], grey: [[.62, .72, .32], [.3, .4, .22]], fog: [[.76, .66, .47], [.66, .57, .41]]},
  haze: {still: .0105, rain: .012, snow: .02, fog: .055},
  murk: now => stormy(now) ? {thick: now.fog * .35, gloomy: true} : {gloomy: false, thick: max(now.fog, ashen(now) ? .3 : 0)},
  tell: ({rads, bombs}) => [rads, bombs],
  falls: now => now.kind === 'off' ? {much: 0, speed: 0, long: 0, ink: [0, 0, 0, 0]}
    : stormy(now) ? {much: now.fog * .8, speed: 3.2, long: .2, slant: .5, blow: 2.4, ink: [.76, .95, .38, .6]}
    : ashen(now) ? [{much: 1, speed: .55, long: 0, blow: .3, ink: [.36, .34, .35, .95]}, {much: 1, speed: .4, long: 0, blow: .4, ink: [.66, .64, .62, .95]}]
    : now.fog > .02 ? {much: now.fog * .7, speed: .35, long: 0, blow: 1.2, ink: [.8, .69, .47, .8]}
    : now.rain > .02 ? {much: now.rain, speed: 9, long: .22, ink: [.78, .84, .8, .42]} : {much: .04, speed: .08, long: 0, ink: [.86, .78, .58, .45]},
  edge: (pond, low) => [low / 16, -9],
  tufts: {greens: [['#51463a', '#6c643e', '#80774b'], ['#0000', '#0000', '#0000'], ['#5f5838', '#766649', '#958560']], tips: Array(8).fill(null)},
  stone: null,  // boulders lie there instead, see stand() in shapes.js
  poles: false,
  board: ['#2c2528', '#8f4a2e', '#584430', '#d8c79c'],
  shadow: 'vec3(.62, .62, .7)',
  // What has a shape of its own in shapes.js isn't also drawn as a flat picture.
  plants: Object.fromEntries(FLAT.map(name => [name, {size: 1, what: 0, reach: [0, 0], shadow: shadow(name)}])),
  stand, streets, railway, platform, people: (seed, mesh, spot) => folk(mesh, spot, seed), cabin: seat,
};

// How the wasteland looks from a wagon: the cracked road between dull fields and grey mountains, places of tin, and a wide pale sky, green in a storm, with clouds like mushrooms far off when
// bombs fall. shapes.js has what stands there, and seat.js where you sit. See ../meadow/train.js for what each of these is.
import meadow, {list, water} from '../meadow/train.js';
import {falls as bombing} from './bombs.js';
import {KITS} from './caravan.js';
import {DRY, GROUND, SAND} from './land.js';
import seat from './seat.js';
import {shaped, stand} from './shapes.js';

const {max, min, floor} = Math, bytes = all => all.map(c => typeof c === 'number' ? [c & 255, c >> 8 & 255, c >> 16 & 255] : c);
const FLAT = ['mount0', 'mount1', 'mount2', 'mount3', 'mount4', ...['on', 'red', 'calm', 'off'].flatMap(l => [`shutter-${l}`, ...[0, 1, 2, 3, 4].flatMap(n => [`hut${n}-${l}`, ...[1, 2, 3].map(t => `house${n}${t}-${l}`)])]), 'bowl1', 'bowl2', 'bowl3', 'satellite', 'gate', 'tent', 'arch', 'stall0', 'stall1', 'stall2',
  'tower', 'tank', 'crops', 'motorway', 'airliner', 'washing', 'pylon', 'barrel0', 'barrel1', ...[0, 1, 2, 3].flatMap(n => [`wheel${n}`, `pump${n}`, `station${n}`]), ...[0, 1, 2].flatMap(n => [`drum${n}`, `wreck${n}`, `pit${n}`]), ...[0, 1, 2, 3, 4].map(n => `peak${n}`), ...Array.from({length: 16}, (_, n) => [`scrap0-${n}`, `scrap1-${n}`, `fence-${n}`]).flat()].map(n => `ws-${n}`).filter(shaped);
// What each throws on the ground, as [wide, high] in tiles.
const SHADOW = {peak: [4, 5], pylon: [.3, 3], wreck: [.7, .5], barrel: [.2, .4]};
const shadow = name => SHADOW[/^ws-([a-z]+)/.exec(name)[1]] ?? [0, 0];

// The road: old tar with a worn yellow line, edges that crumble, and cracks.
function railway({mesh, at, KIND}, {rail: {line, step}}) {
  const N = line.length, SKIP = 3, ink = (c, l = 1) => ({data: [...c.map(v => v / 255 * l), 0], up: 1}), across = (p, v, up) => [p.x - Math.sin(p.way) * v, p.y + Math.cos(p.way) * v, p.z + up];
  const flat = (p, q, a, b, c, d, up, colour, l) => mesh.quad(KIND.PLAIN, [across(p, a, up), across(p, b, up), across(q, d, up), across(q, c, up)], ink(colour, l));
  const TAR = [108, 113, 116], OLD = [98, 103, 107], EDGE = [133, 138, 137], SIDE = [65, 69, 75], YELLOW = [202, 176, 122], CRACK = [80, 85, 90], wobble = (n, s) => .6 + .07 * Math.sin(n * 1.7 + s * 2) + .05 * Math.sin(n * .61 + s);
  for (let n = 0; n < N; n += SKIP) {
    const m = min(n + SKIP, N), p = at(n * step), q = at(m * step), k = n / SKIP, j = m === N ? 0 : k + 1, old = floor(n / 40) % 5 === 2;
    flat(p, q, -.64, .64, -.64, .64, -.05, old ? OLD : TAR);
    for (const s of [-1, 1]) {
      const [a, b] = [wobble(k, s), wobble(j, s)];
      flat(p, q, s * .6, s * (a + .08), s * .6, s * (b + .08), -.048, EDGE);
      mesh.quad(KIND.PLAIN, [across(p, s * (a + .08), -.048), across(q, s * (b + .08), -.048), across(q, s * (b + .2), -.6), across(p, s * (a + .2), -.6)], ink(SIDE));
    }
    if (k % 5 < 3) flat(p, q, -.035, .035, -.035, .035, -.046, YELLOW);
    if (k * 7 % 23 === 3) flat(p, q, -.5, -.46, .1, .14, -.045, CRACK), flat(p, q, .1, .13, .42, .46, -.045, CRACK);
  }
}
// A halt is the map's own, cube for cube, on a few posts.
function platform({mesh, carved, builder, MADE}, {x, y, z, way, side}, map) {
  const [c, s] = [Math.cos(way), Math.sin(way)], {size, paint} = KITS.halt(side);
  carved(mesh, size, paint, (u, v, h) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16]);
  for (const u of [-18, 0, 18]) builder(mesh, x, y, z, way).box([u - 1, u + 1], [-3, 3], [-9, 0], [104, 78, 56], MADE.WOOD);
}
// The tracks of sand that go from the halts to the places.
function streets(c, {tracks = []}) {
  c.lineCap = c.lineJoin = 'round';
  for (const [wide, ink] of [[.7, '#8c7f5e'], [.52, '#a3936c']]) for (const {line} of tracks) { c.strokeStyle = ink, c.lineWidth = wide, c.beginPath(), line.forEach(([x, y], n) => c[n ? 'lineTo' : 'moveTo'](x, y)), c.stroke(); }
}

const stormy = now => now.asked === 'storm' && now.kind !== 'off', ashen = now => now.asked === 'snow' && now.kind !== 'off';
export default {
  ...meadow,
  consts: {
    DUST: `const vec3 DUST[4] = vec3[4](${list([[93, 84, 64], ...bytes(GROUND)])});`,
    STRAW: `const vec3 STRAW[3] = vec3[3](${list([[89, 82, 51], ...bytes(DRY)])});`,
    BED: `const vec3 BED[2] = vec3[2](${list(bytes(SAND))});`,
    WATER: `const vec3 WATER[3] = vec3[3](${list([[51, 102, 143], [91, 147, 182], [148, 195, 214]])});`,
    TURF: `const vec3 TURF[4] = vec3[4](${list([[93, 84, 64], [111, 101, 76], [128, 117, 88], [145, 134, 102]])});`,
    ROCKS: `const vec3 ROCKS[6] = vec3[6](${list([[70, 72, 78], [88, 90, 94], [104, 106, 108], [122, 124, 122], [142, 142, 136], [164, 163, 153]])});`,
    LEAF: `const vec3 LEAF[6] = vec3[6](${list([[64, 60, 40], [84, 78, 48], [104, 96, 56], [128, 116, 66], [152, 136, 78], [178, 160, 96]])});`,
  },
  water: water('c = WATER[clamp(int(floor(2.4 - deep * 2.2 + b * .8 + wave * 1.4 + small * .6)), 0, 2)];'),
  // What kind of ground it is is in how lush it's said to be, see lie() in land.js.
  land: `float kind = v_is.y + (tuft - .5) * .3 + (b - .5) * .25, tone = (broad - .5) * 1.3 + (tuft - .5) * .9 + (b - .5) * .5 - bump * 1.4 + clamp(v_is.z, -.4, .4) * 3.;
    if (kind > 2.6) c = BED[tone + .5 > .55 ? 1 : 0] * (abs(noise(p * 1.8 + 40.) - .5) < .02 ? .84 : 1.);
    else if (kind < -.5) c = STRAW[clamp(int(floor(1.5 + tone + (blade - .5) * 1.1)), 0, 2)];
    else c = DUST[clamp(int(floor(2.4 + tone - clamp(kind, 0., 1.) * 1.1)), 0, 3)];
    if (fine > .05 && kind > -.4 && abs(noise(p * 1.7 + 60.) - .5) < .012 && broad > .5) c = mix(c, vec3(.33, .3, .23), fine * .7);  // cracks`,
  bank: 'c = TURF[clamp(int(floor(noise3(floor(v_at * 20.) / 20. * 5.) * 4.)), 0, 3)];',
  rock: '',
  // Bare peaks and broken towers far off, and when bombs fall, one cloud after another that rises between them.
  horizon: `float ridge = .02 + noise(vec2(round * 6. + 20., 1.)) * .085 + abs(fract(round * 4.1) - .5) * .035;
  if (u_weather.y > .02) for (int k = 0; k < 3; k++) {
    float T = u_on.w / 17. + float(k) * .37, n = floor(T), s = (T - n) * 17., way = 6.28318 * hash(vec2(n, float(k) * 7.3 + 1.)), up = 1. - exp(-s * .34), off = round - way;
    vec2 q = vec2((off - 6.28318 * floor(off / 6.28318 + .5)), w.z);
    q = floor(q * 300. + .5) / 300.;
    if (abs(q.x) > .16) continue;
    float high = .03 + .085 * up, cap = .018 + .036 * up, lump = noise(q * 90. + n) * .014, gone = smoothstep(17., 11., s) * smoothstep(.2, 1.2, s) * u_weather.y;
    float head = length((q - vec2(0, high)) * vec2(1., 1.55)) - cap - lump, stem = abs(q.x) - (.007 + .012 * up * pow(clamp(1. - q.y / high, 0., 1.), 3.)) - lump * .4;
    if (head < 0. || stem < 0. && q.y < high) c = mix(c, (q.y < high - cap * .25 && head < 0. || head > 0. && q.y > high * .5 ? vec3(.98, .62, .28) : q.x < -cap * .2 ? vec3(.95, .84, .7) : vec3(.74, .62, .54)) * mix(u_tint, vec3(1), .4), gone);
    if (s < 1.6) c += vec3(1., .86, .55) * .32 * sin(s / 1.6 * 3.14159) * u_weather.y * max(0., 1. - length(q) / .16);  // one soft light that comes up and goes
  }
  if (w.z < ridge) c = mix(mix(vec3(.36, .36, .37), vec3(.5, .49, .46), step(.5, fract(round * 4.1))) * u_tint + STAGE * (1. - u_tint), u_sky, .55 + .4 * smoothstep(.03, -.01, w.z));
  float n = floor(round * 40.), f = fract(round * 40.), town = smoothstep(.56, .7, noise(vec2(round * 1.9 + 7., 3.))), tall = town * (.012 + .05 * hash(vec2(n, 5.))) * (hash(vec2(n, floor(f * 4.))) > .4 ? 1. : .74);
  if (w.z < tall && f > .12 && f < .8) c = mix(vec3(.3, .29, .32) * u_tint + STAGE * (1. - u_tint), u_sky, .5 + .4 * smoothstep(.03, -.01, w.z));`,
  // A storm glows: all of it leans to green, and more of it the further off it is.
  over: `vec3 over(vec3 c, vec3 p, float open) { return u_more > 0. ? c * mix(vec3(1), vec3(.86, 1.04, .62), u_more * open * .8) : c; }`,
  // Grey skies are a storm's here, see murk.
  colours: {clear: [[.86, .81, .66], [.47, .58, .62]], grey: [[.62, .72, .32], [.3, .4, .22]], fog: [[.76, .66, .47], [.66, .57, .41]]},
  haze: {still: .0105, rain: .012, snow: .02, fog: .055},
  murk: now => stormy(now) ? {thick: now.fog * .35, gloomy: true, more: now.fog} : {gloomy: false, thick: max(now.fog, ashen(now) ? .3 : 0)},
  own: now => bombing(now) ? 1 : 0,
  falls: now => now.kind === 'off' ? {much: 0, speed: 0, long: 0, ink: [0, 0, 0, 0]}
    : stormy(now) ? {much: now.fog * .8, speed: 3.2, long: .2, slant: .5, blow: 2.4, ink: [.76, .95, .38, .6]}
    : ashen(now) ? [{much: 1, speed: .55, long: 0, blow: .3, ink: [.36, .34, .35, .95]}, {much: 1, speed: .4, long: 0, blow: .4, ink: [.66, .64, .62, .95]}]
    : now.fog > .02 ? {much: now.fog * .7, speed: .35, long: 0, blow: 1.2, ink: [.8, .69, .47, .8]}
    : now.rain > .02 ? {much: now.rain, speed: 9, long: .22, ink: [.78, .84, .8, .42]} : {much: .04, speed: .08, long: 0, ink: [.86, .78, .58, .45]},
  edge: (pond, low) => [low / 16, -9],
  tufts: {greens: [['#5f5838', '#7a7044', '#978a58'], ['#0000', '#0000', '#0000'], ['#6c643e', '#80774b', '#a3936c']], tips: [null, null, null, null, null, null, '#e4a226', null]},
  stone: {size: 1, what: 2, reach: [.56, .56], shadow: [.2, .12]},
  poles: false,
  board: ['#2c2832', '#e4a226', '#33a39a', '#f5e9c6'],
  shadow: 'vec3(.62, .62, .7)',
  // What has a shape of its own in shapes.js isn't also drawn as a flat picture.
  plants: Object.fromEntries(FLAT.map(name => [name, {size: 1, what: 0, reach: [0, 0], shadow: shadow(name)}])),
  stand, streets, railway, platform, cabin: seat,
};

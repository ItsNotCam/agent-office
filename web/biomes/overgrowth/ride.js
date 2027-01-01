// How the overgrown city looks from its train: over the streets on a line of rust, between towers that lean on each other, in the gold haze of a late afternoon. shapes.js has what stands there, skins.js what that's made of,
// line.js the railway and cab.js where you sit. See ../meadow/train.js for what each of these is.
import {WHERE} from '../../atlas.js';
import {some} from '../../some.js';
import meadow, {list} from '../meadow/train.js';
import cab from './cab.js';
import {streets} from './land.js';
import {platform, railway} from './line.js';
import {shaped, stand} from './shapes.js';
import {LEAVES, faces} from './skins.js';
import {FLOOD, INKS} from './soil.js';

const FLAT = Object.keys(WHERE).filter(name => name.startsWith('og-m-') && shaped(name));
const SHADOW = [[/tower/, [1.4, 6]], [/ruin/, [1.8, 3]], [/lean|church|toppled|wheel/, [3, 3]], [/deck/, [2.4, 1]], [/tree|copse|pine|bloom/, [.7, .9]], [/car|bus|truck|heap/, [.8, .4]]];
export default {
  ...some(meadow, 'water bank bore people mouth lamps'),
  consts: {
    ...some(meadow.consts, 'TURF'),
    LEAF: `const vec3 LEAF[6] = vec3[6](${list([[28, 40, 24], [40, 56, 30], [54, 74, 35], [72, 92, 41], [92, 110, 48], [122, 132, 64]])});`,
    BLOSSOM: `const vec3 BLOSSOM[6] = vec3[6](${list([[78, 64, 66], [116, 94, 94], [152, 128, 124], [184, 164, 156], [210, 194, 184], [232, 220, 208]])});`,
    WITHERED: `const vec3 WITHERED[6] = vec3[6](${list([[58, 46, 30], [82, 66, 40], [110, 88, 50], [138, 112, 62], [164, 138, 78], [190, 166, 102]])});`,
    CREEPERS: `const vec3 CREEPERS[4] = vec3[4](${list(LEAVES)});`,
    SOIL: `const vec3 SOIL[6] = vec3[6](${list(INKS.slice(0, 6))});`,
    WATER: `const vec3 WATER[3] = vec3[3](${list(INKS.slice(6, 9))});`,
  },
  // What kind of ground it is is in how lush it's said to be, see lie() in land.js: from the flood up it's under water.
  land: `if (v_is.y > ${FLOOD.toFixed(1)} + (tuft - .5) * .3) {
      vec2 q = p * vec2(3., 5.) + u_on.w * vec2(.35, .2);
      float wave = noise(q) - .5, small = noise(q * 2.7 + 9.) - .5, flat_on = 1. - abs(normalize(u_eye - v_at).z), pad = noise(p * 3.1 + 5.);
      c = WATER[clamp(int(floor(1.1 + wave * 2.2 + small * .8 + (b - .5) * .5)), 0, 2)];
      c = mix(c, mix(u_sky, u_high, .35), floor(clamp(flat_on * flat_on * .75 + small * .3, 0., .8) * 6. + b * .8) / 6.);
      if (pad > .62 && hash(floor(p * 5.)) > .35) c = mix(vec3(.22, .32, .15), vec3(.4, .5, .23), step(.7, pad));
    } else {
      float n = v_is.y + 2.6 + (tuft - .5) * 1.5 + (blade - .5) * 1.7 + (b - .5) * .6;
      c = SOIL[clamp(int(floor(n)), 0, 5)] * (speck > .97 ? 1.25 : speck < .05 ? .78 : 1.) * (1. + clamp(v_is.z, -.4, .4) * .5);
    }`,
  faces, rock: '',  // whatever has a shape of its own, and no mountains
  plant: meadow.plant.replace('c = LEAF[clamp(int(floor(light * 5.6 + (b - .5) * .9)), 0, 5)]', `int tone = clamp(int(floor(light * 5.6 + (b - .5) * .9)), 0, 5);
      c = (v_data.z > .3 && tree ? BLOSSOM[tone] : v_data.z > .1 && tree ? WITHERED[tone] : LEAF[tone])`),
  // The rest of the city, all the way round: broken towers, those behind paler than those in front, and a low sun behind them.
  horizon: `for (int k = 0; k < 3; k++) {
    float many = 46. - float(k) * 11., n = floor(round * many + float(k) * .37), f = fract(round * many + float(k) * .37), tall = hash(vec2(n, float(k) * 7. + 3.)), town = noise(vec2(round * 2.3 + float(k) * 5., 2.));
    float top = (.018 + .075 * tall * tall * (.35 + town * 1.5)) * (1.25 - float(k) * .3), bite = hash(vec2(n * 5. + floor(f * 5.), float(k) + 1.)), slim = .1 + hash(vec2(n, 21.)) * .16;
    top -= bite * bite * .022 + (tall > .8 ? abs(f - .5) * .03 : 0.);
    if (w.z < top && f > slim && f < 1. - slim * .6 || w.z < .014 + noise(vec2(round * 90., float(k))) * .012) {
      vec3 far_ = mix(vec3(.33, .34, .3), vec3(.42, .4, .34), step(.6, f)) * (hash(floor(vec2(round * many * 7., w.z * 420.))) > .7 && w.z > .02 ? .82 : 1.);
      c = mix(far_ * u_tint + STAGE * (1. - u_tint), u_sky, .72 - float(k) * .13 + .2 * smoothstep(.03, -.01, w.z));
    }
  }`,
  colours: {clear: [[.90, .76, .54], [.50, .60, .64]], grey: [[.62, .64, .56], [.42, .47, .46]], fog: [[.72, .70, .58], [.60, .62, .54]]},
  haze: {still: .0155, rain: .012, snow: .016, fog: .07},
  tell: ({spores}) => [spores ?? 0],
  murk: now => now.spores > .02 ? {thick: now.spores * .3, gloomy: true, dull: [[.7, .65, .36], [.52, .52, .3]]} : {},
  // Bands of spores that go over, brighter towards the sun.
  storm: `if (u_own.x > 0.) {
    float t = u_on.w, wide = noise(vec2(atan(w.y, w.x) * 3. + t * .16, w.z * 7. - t * .05)), thin = noise(vec2(atan(w.y, w.x) * 11. + t * .4, w.z * 26. + wide * 3.));
    c = mix(c, vec3(.62, .58, .24) * mix(u_tint, vec3(1), .25), u_own.x * floor(smoothstep(.3, .8, wide * .7 + thin * .4 + (b - .5) * .12) * 5.) / 5. * .6);
  }`,
  // In a storm of spores all of it leans to gold, and between the houses, low down, they drift past in glowing banks.
  over: `vec3 over(vec3 c, vec3 p, float open) {
    if (u_own.x <= 0.) return c;
    float t = u_on.w, bank = noise(p.xy * .42 + vec2(-t * .55, t * .2)) * noise(p.xy * 1.3 + vec2(-t * .9, p.z * 1.5)), low = 1. - smoothstep(.2, 4.5, p.z);
    return c * mix(vec3(1), vec3(1.02, .98, .62), u_own.x * open * .75) + vec3(.62, .62, .2) * floor(smoothstep(.2, .62, bank) * 4.) / 4. * low * .34 * u_own.x * open;
  }`,
  // Dust and seeds in the light. In a storm there are spores all round you, near ones that rush by and slower ones behind them, and leaves among them.
  falls: now => [
    ...now.rain > .02 ? [{much: now.rain, speed: 9, long: .22, ink: [.74, .8, .78, .42]}] : [], ...now.snow > .02 ? [{much: now.snow, speed: .7, long: 0, ink: [.95, .96, 1, .95]}] : [],
    ...now.spores > .02 ? [{much: now.spores, speed: .3, long: 0, blow: 1.9, ink: [1, .95, .48, .95]}, {much: now.spores * .7, speed: -.15, long: 0, blow: .9, ink: [.74, .98, .5, .9]}, {much: now.spores * .22, speed: .9, long: .1, slant: .6, blow: 2.6, ink: [.5, .42, .18, 1]}]
      : now.fog > .02 ? [{much: now.fog * .6, speed: .1, long: 0, blow: .5, ink: [1, .92, .58, .8]}] : [{much: .1, speed: .12, long: 0, blow: .25, ink: [.98, .88, .6, .55]}],
  ],
  tufts: {greens: [['#5a4d2b', '#8d7843', '#c0a566'], ['#33451f', '#4d642b', '#73873c'], ['#6a5a32', '#a08a4e', '#d2ba78']], tips: [null, null, '#d2ba78', null, '#e6d9a6', '#e9e6f2', null, '#c98f5a']},
  stone: null, poles: false,
  board: ['#241d18', '#7a4a30', '#4c5038', '#dccfa2'],
  shadow: 'vec3(.56, .56, .62)',
  // What has a shape of its own in shapes.js isn't also drawn as a flat picture.
  plants: Object.fromEntries(FLAT.map(name => [name, {size: 1, what: 0, reach: [0, 0], shadow: SHADOW.find(([what]) => what.test(name))?.[1] ?? [.2, .2]}])),
  stand, streets, railway, platform, cabin: cab,
};

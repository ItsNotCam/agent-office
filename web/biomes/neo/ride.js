// How the sea and the islands look from a train: turquoise over the reefs, a trestle from beach to beach, and rocks that stand straight up out of the water. shapes.js has what stands there, skins.js what that's made of, line.js
// the railway and cab.js where you sit. See ../meadow/train.js for what each of these is.
import {WHERE} from '../../atlas.js';
import {HUES} from '../../isles.js';
import {some} from '../../some.js';
import meadow, {banks, list, meadowland, water} from '../meadow/train.js';
import cab from './cab.js';
import {platform, railway} from './line.js';
import {shaped, stand} from './shapes.js';
import {faces} from './skins.js';
import {raging} from '../archipelago/storm.js';

// From turquoise to deep blue, with reefs, as on the map.
const SEA_WATER = `float slow = noise(p * .45 + 3.), tone = deep < 1.2 ? deep * 1.7 : deep < 3. ? 2.04 + (deep - 1.2) * .75 : 3.4 + (deep - 3.) * .36;
      c = SEA[clamp(int(floor(tone + (slow - .5) * .9 + wave * 1.1 + (b - .5) * .8 + .25)), 0, 6)];
      if (deep > .5 && deep < 3.2 && slow > .36) { float coral = noise(p * 1.5 + 60.), head = noise(p * 5.); if (coral > .62 - .1 * b) c = mix(c, coral > .74 && head > .5 ? CORAL[int(b + head > 1.05)] : REEF[int(b + small > .5)], deep < 2. ? .8 : .5); }
      float net = abs(noise(p * 3.1 + u_on.w * vec2(.22, .17)) - noise(p * 3.9 - u_on.w * vec2(.19, .24) + 7.));
      if (deep < 1.6 && net < .03 && fine > .2) c = mix(c, vec3(.86, 1., .94), .34 * (1.6 - deep) * fine);  // light on the bottom, where you see it
      if (abs(deep - .42 - slow * .3 - .07 * sin(u_on.w * .5 + noise(p) * 6.)) < .05 && small > -.08) c = mix(c, vec3(.78, .87, .88), .5);  // a wave that breaks before the shore
      flat_on *= smoothstep(-1., 2.4, deep);
      if (u_own.x > 0.) {  // a heavy swell that runs before the wind, its crests torn white
        float swell = sin(dot(p, vec2(2.3, .8)) - u_on.w * 5. + noise(p * .7) * 6.), froth = noise(p * vec2(2., 6.) - u_on.w * vec2(5., 1.6));
        c *= 1. - .22 * u_own.x * smoothstep(.2, -.9, swell);
        if (swell + froth * 1.1 + (b - .5) * .4 > 1.45 && u_own.x > b) c = vec3(.88, .93, .96);
      }`;

// In a hurricane the trees bend over downwind and thrash, palms most of all. And some of what grows here is in flower: trees from .3 up, bushes from 1.2.
const bend = (glsl, from, to) => { if (!glsl.includes(from)) throw new Error(`no ${from} in the meadow's plants`); return glsl.replace(from, to); };
const THRASH = [
  ['(tree || palm ? .012 : 0.);', '(tree || palm ? .012 : 0.);\n    if (tree) sway.xy += u_own.x * vec2(1., .3) * (.12 + .06 * sin(u_on.w * 8. + seed * 40.) + .03 * sin(u_on.w * 19. + seed * 7.));'],
  ['size + sway.xy * 2.;', 'size + sway.xy * 2. + u_own.x * vec2(1., .3) * (.52 + .2 * sin(u_on.w * 6. + seed * 40.) + .09 * sin(u_on.w * 15. + seed * 9.)) * size;\n      tall *= 1. - .14 * u_own.x;'],
  ['+ .3 * sin(float(k % 7) * 5. + seed * 20.)', '+ .3 * sin(float(k % 7) * 5. + seed * 20.) + u_own.x * .45 * sin(u_on.w * 13. + float(k) * 2.4 + seed * 30.)'],
  ['if (rim < .12) c *= .62;', 'if (tree && v_data.z > .3 ? noise3(q * 6. + seed * 5.) + light * .3 > .68 : !tree && v_data.z > 1.2 && !palm && noise3(q * 9. + seed * 5.) > .62) c = BLOOM[clamp(int(floor(light * 3.2 + b * .8)), 0, 2)];\n      if (rim < .12) c *= .62;'],
].reduce((glsl, [from, to]) => bend(glsl, from, to), meadow.plant);

// The whole sky is low cloud then that races by, torn and dark, with lightning in it now and then.
const STORM = `if (u_own.x > 0. && w.z > -.02) {
    vec2 q = w.xy / (w.z + .16) * 1.6 + u_on.w * vec2(.9, .28);
    float churn = puffs(floor((q + puffs(q * .7 - u_on.w * .35) * 1.4) * 22.) / 22.), torn = floor(churn * 9. + b) / 9.;
    vec3 murk = mix(vec3(.17, .2, .27), vec3(.58, .63, .7), smoothstep(.28, .76, torn));
    float tick = floor(u_on.w * 9.), flash = step(.975, hash(vec2(tick, 7.))) * smoothstep(.35, .7, churn);
    c = mix(c, murk * u_tint + STAGE * (1. - u_tint) + flash * .5, .9 * u_own.x * smoothstep(-.02, .06, w.z));
  }`;

// How much of a hurricane there is on a ride. It comes with the storm's rain, which is the only rain that heavy, and it's all round you.
const gale = now => raging(now) ? Math.max(0, Math.min(1, (now.rain - .7) / .3)) : 0;
// What the wind drives along where it blows: sheets of rain nearly flat, spray, and leaves torn off.
const falls = (now, much = gale(now)) => !much ? null : [
  {much, speed: 7, long: .34, slant: 2.4, blow: 17, near: .7, ink: [.8, .88, .95, .5]},
  {much: .5 * much, speed: 1.5, long: 0, blow: 11, near: 1, ink: [.93, .97, 1, .8]},
  {much: .14 * much, speed: -.6, long: .2, slant: .8, blow: 6, near: .8, ink: [.3, .52, .2, 1]},
];

const SHADOW = [[/volcano/, [7, 4]], [/karst|light|ship|heads/, [2, 3]], [/palm|hammock/, [.5, 1.1]], [/jungle|banyan|mango|flame|bamboo|banana|screw/, [.8, 1]], [/rice|garden|chapel|theatre|pavilion|shrine|pottery|bungalows|market|boathouse|pool|shops/, [1.4, .9]]];
export default {
  ...some(meadow, 'bore haze lamps mouth people shadow'),
  tell: (now, still) => [still ? 0 : gale(now)],
  storm: STORM,
  falls,
  plant: THRASH,
  consts: {
    ...some(meadow.consts, 'DRY EARTH TURF ROCKS'),
    LEAF: `const vec3 LEAF[6] = vec3[6](${list([[20, 56, 42], [28, 80, 46], [44, 108, 52], [72, 140, 60], [116, 174, 74], [164, 206, 98]])});`,
    BLOOM: `const vec3 BLOOM[3] = vec3[3](${list([[132, 24, 44], [196, 38, 52], [228, 66, 62]])});`,
    SEA: `const vec3 SEA[7] = vec3[7](${list(HUES.SEA)});`,
    REEF: `const vec3 REEF[2] = vec3[2](${list(HUES.REEF)});`,
    CORAL: `const vec3 CORAL[2] = vec3[2](${list([[206, 130, 116], [226, 170, 130]])});`,
    SAND: `const vec3 SAND[3] = vec3[3](${list(HUES.SAND)});`,
    LUSH: `const vec3 LUSH[7] = vec3[7](${list([[28, 70, 46], [38, 92, 50], [52, 114, 54], [74, 138, 60], [98, 160, 68], [126, 182, 80], [160, 204, 98]])});`,  // the greens, from the darkest
    LIME: `const vec3 LIME[6] = vec3[6](${list([[70, 72, 78], [108, 104, 102], [148, 138, 124], [186, 172, 146], [218, 204, 172], [240, 230, 202]])});`,
    ASHES: `const vec3 ASHES[5] = vec3[5](${list([[40, 36, 46], [58, 50, 60], [76, 68, 76], [98, 88, 92], [124, 112, 110]])});`,
  },
  water: water(SEA_WATER),
  land: meadowland({strand: `float strand = .75 + noise(p * .45 + 3.) * .85 + (tuft - .5) * .3;
    tone += deep > -strand - .5 ? .9 : 0.;`, grass: 'LUSH', dry: '.4', steep: '.32',
    shore: `if (deep > -strand) c = SAND[deep > -.2 - b * .08 ? 0 : tuft * .6 + speck * .4 - bump > .56 ? 2 : 1];  // the beach`}),
  bank: banks('LUSH[clamp(int(floor(clump * 2.8 + blade * 2.6)), 0, 5)]'),
  faces, rock: '',  // whatever has a shape of its own
  horizon: `// Open sea, with islands here and there, rocks among them, and far off one that smokes.
  float isle = (noise(vec2(round * 5. + 20., 1.)) - .5) * .14 + (noise(vec2(round * 26. + 50., 5.)) - .5) * .014, n = floor(round * 60.), f = fract(round * 60.), rocky = hash(vec2(n, 4.)) > .72 && noise(vec2(round * 9., 8.)) > .45 ? .02 + hash(vec2(n, 9.)) * .05 - pow(abs(f - .5) * 2.1, 4.) * .05 : 0.;
  float cone = .105 - abs(fract(round + .31) - .5) * 1.5;
  cone = min(cone, .078 + noise(vec2(round * 400., 2.)) * .004);
  if (w.z < cone) c = mix(mix(vec3(.3, .33, .42), vec3(.42, .42, .48), step(.5, noise(vec2(round * 90., w.z * 30.)))) * u_tint + STAGE * (1. - u_tint), u_sky, .55 + .4 * smoothstep(.03, -.01, w.z));
  if (w.z < rocky) c = mix((w.z > rocky - .012 ? vec3(.3, .5, .4) : vec3(.6, .6, .56)) * u_tint + STAGE * (1. - u_tint), u_sky, .58 + .4 * smoothstep(.014, -.006, w.z));
  if (w.z < isle) c = mix(vec3(.24, .46, .42) * u_tint + STAGE * (1. - u_tint), u_sky, .6 + .4 * smoothstep(.014, -.006, w.z));`,
  colours: {...meadow.colours, clear: [[.78, .91, .95], [.16, .5, .86]]},
  edge: (pond, low) => [0, Math.max(4, pond)],  // open sea
  dry: -1.6,  // not on the beach
  tufts: {greens: [['#1f5a34', '#3c8442', '#86bd55'], ['#1c4f34', '#2f7340', '#5ea34c'], ['#3f7a3a', '#74a446', '#bccf6a']], tips: [null, null, '#e0484e', null, '#f4c04a', '#f6eef0', null, '#f08aa8']},
  stone: null, poles: false,
  board: ['#2c1a12', '#e0a94a', '#1d6f70', '#fbf0d2'],
  // What has a shape of its own in shapes.js isn't also drawn as a flat picture.
  plants: Object.fromEntries(Object.keys(WHERE).filter(name => name.startsWith('neo-m-') && shaped(name)).map(name => [name, {size: 1, what: 0, reach: [0, 0], shadow: SHADOW.find(([what]) => what.test(name))?.[1] ?? [.25, .3]}])),
  stand, railway, platform, cabin: cab,
};

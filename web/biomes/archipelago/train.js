// How the sea and the islands look from a train. See the head of ../meadow/train.js for what each of these is.
import {BEACON} from '../../boats.js';
import {raging} from './storm.js';
import {HUES, PEAKS} from '../../isles.js';
import meadow, {PLAIN_ROCK, banks, list, meadowland, vec, water} from '../meadow/train.js';
import {some} from '../../some.js';

// From turquoise to deep blue, with reefs, as on the map.
const SEA_WATER = `float slow = noise(p * .45 + 3.), tone = deep < 1.2 ? deep * 1.7 : deep < 3. ? 2.04 + (deep - 1.2) * .75 : 3.4 + (deep - 3.) * .36;
      c = SEA[clamp(int(floor(tone + (slow - .5) * .9 + wave * 1.1 + (b - .5) * .8 + .25)), 0, 6)];
      if (deep > .7 && deep < 3. && slow > .42 && noise(p * 1.4 + 60.) > .72 - .1 * b) c = REEF[int(b + small > .5)];
      if (abs(deep - .42 - slow * .3 - .07 * sin(u_on.w * .5 + noise(p) * 6.)) < .05 && small > -.08) c = mix(c, vec3(.78, .87, .88), .5);  // a wave that breaks before the shore
      flat_on *= smoothstep(-1., 2.4, deep);
      if (u_own.x > 0.) {  // a heavy swell that runs before the wind, its crests torn white
        float swell = sin(dot(p, vec2(2.3, .8)) - u_on.w * 5. + noise(p * .7) * 6.), froth = noise(p * vec2(2., 6.) - u_on.w * vec2(5., 1.6));
        c *= 1. - .22 * u_own.x * smoothstep(.2, -.9, swell);
        if (swell + froth * 1.1 + (b - .5) * .4 > 1.45 && u_own.x > b) c = vec3(.88, .93, .96);
      }`;
// The volcano, the rocks in the sea, and green mountains.
const PEAKY = `if (sort == 0) {
      ${PLAIN_ROCK}
    } else if (sort == 1) {
      // The volcano: ash with gullies in it, woods up to halfway, and lava in the crater and down its sides.
      float out_ = length(v_uv), down = 1. - v_data.x;
      vec2 dir = v_uv / max(out_, .001);
      light += (noise(dir * 3.4 + 20.) - .5) * .4 * smoothstep(.02, .3, down);
      c = down > .52 + (big - .5) * .3 + (small - .5) * .12 ? LUSH[leaf] : ASH[clamp(int(floor((1. - light) * 5.)), 0, 4)];
      float hot = out_ < .13 ? 1. : 0.;
      for (int k = 0; k < 3; k++) {
        float a = 1.4 + float(k) * 2.3, far_ = .62 - .12 * float(k), aside = abs(v_uv.x * sin(a) - v_uv.y * cos(a) + sin(out_ * 13. + a) * .018);
        if (dot(dir, vec2(cos(a), sin(a))) > 0. && down < far_) hot = max(hot, 1.4 - aside / (.038 - .026 * down / far_));
      }
      if (hot > .4) c = LAVA[hot > 1.2 ? 1 : hot > .7 ? 2 : 3] * (.9 + .25 * noise(vec2(out_ * 40. - u_on.w * .4, 3.))), glow = c, shine = .35 + .65 * u_on.x;
    } else if (sort == 2) {
      // A rock in the sea, with streaks down its walls and green that hangs over its edge.
      vec2 dir = v_uv / max(length(v_uv), .001);
      float streak = noise(dir * 5. + vec2(p.z * .3, 40.));
      c = STONE[clamp(int(floor((1. - light) * 5. + (streak - .5) * 2.2 - .3)), 0, 4)] * (v_at.z < .22 + small * .1 ? .68 : 1.);
      if (high > .5 + streak * .4 || flatness > .62) c = LUSH[leaf];
    } else if (flatness > .3 + (big - .5) * .2) c = LUSH[leaf];`;

// The lighthouse, the piers, the volcano and the rocks in the sea.
function stand({mesh, detailed, pools, shady, outcrops, high, carved, pool, outcrop, jetty}, {land}) {
  for (const [x, y, what] of outcrops) outcrop(detailed, what, high(x, y) / 16);
  for (const p of land.piers ?? []) jetty(mesh, p, high(...p.from) / 16);
  if (land.light) {
    const {x, y} = land.light, z = high(x, y) / 16;
    carved(mesh, ...BEACON, (u, v, h) => [x + u / 16, y + v / 16, z - .05 + h / 16]), pool(pools, x, y, z + .1, 2.6, 0), shady.push([x, y, .3, 2.4]);
  }
}

// In a hurricane the trees bend over downwind and thrash, palms most of all.
const bend = (glsl, from, to) => { if (!glsl.includes(from)) throw new Error(`no ${from} in the meadow's plants`); return glsl.replace(from, to); };
const THRASH = bend(bend(bend(meadow.plant,
  "(tree || palm ? .012 : 0.);", "(tree || palm ? .012 : 0.);\n    if (tree) sway.xy += u_own.x * vec2(1., .3) * (.12 + .06 * sin(u_on.w * 8. + seed * 40.) + .03 * sin(u_on.w * 19. + seed * 7.));"),
  "size + sway.xy * 2.;", "size + sway.xy * 2. + u_own.x * vec2(1., .3) * (.52 + .2 * sin(u_on.w * 6. + seed * 40.) + .09 * sin(u_on.w * 15. + seed * 9.)) * size;\n      tall *= 1. - .14 * u_own.x;"),
  "+ .3 * sin(float(k % 7) * 5. + seed * 20.)", "+ .3 * sin(float(k % 7) * 5. + seed * 20.) + u_own.x * .45 * sin(u_on.w * 13. + float(k) * 2.4 + seed * 30.)");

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

export default {
  ...some(meadow, 'board bore cabin colours haze lamps mouth people platform poles railway shadow stone tufts'),
  tell: (now, still) => [still ? 0 : gale(now)],
  storm: STORM,
  falls,
  plant: THRASH,
  consts: {
    ...some(meadow.consts, 'DRY EARTH TURF ROCKS LEAF'),
    SEA: `const vec3 SEA[7] = vec3[7](${list(HUES.SEA)});`,
    REEF: `const vec3 REEF[2] = vec3[2](${list(HUES.REEF)});`,
    SAND: `const vec3 SAND[3] = vec3[3](${list(HUES.SAND)});`,
    LUSH: `const vec3 LUSH[7] = vec3[7](${vec(PEAKS.JUNGLE.at(-1))}, ${list(HUES.LEAVES)}, vec3(.576, .741, .361));`,  // the greens, from the darkest
    ASH: `const vec3 ASH[5] = vec3[5](${list(PEAKS.ASH)});`,
    STONE: `const vec3 STONE[5] = vec3[5](${list(PEAKS.STONE)});`,
    LAVA: `const vec3 LAVA[4] = vec3[4](${list(PEAKS.LAVA)});`,
  },
  water: water(SEA_WATER),
  land: meadowland({strand: `float strand = .75 + noise(p * .45 + 3.) * .85 + (tuft - .5) * .3;
    tone += deep > -strand - .5 ? .9 : 0.;`, grass: 'LUSH', dry: '.4', steep: '.32',
    shore: `if (deep > -strand) c = SAND[deep > -.2 - b * .08 ? 0 : tuft * .6 + speck * .4 - bump > .56 ? 2 : 1];  // the beach`}),
  bank: banks('LUSH[clamp(int(floor(clump * 2.8 + blade * 2.6)), 0, 5)]'),
  rock: PEAKY,
  horizon: `// Open sea, with an island here and there.
  float isle = (noise(vec2(round * 5. + 20., 1.)) - .56) * .13 + (noise(vec2(round * 26. + 50., 5.)) - .5) * .012;
  if (w.z < isle) c = mix(vec3(.3, .47, .47) * u_tint + STAGE * (1. - u_tint), u_sky, .66 + .34 * smoothstep(.012, -.004, w.z));`,
  edge: (pond, low) => [0, Math.max(4, pond)],  // open sea
  dry: -1.6,  // not on the beach
  tunnel: 3,  // green up to the top
  plants: {
    ...some(meadow.plants, 'tree tree-small bush'),
    'palm-0': {size: 1.15, what: 3, reach: [1.8, 1.5], shadow: [.5, 1.1]},
    'palm-1': {size: 1.05, what: 3, reach: [1.8, 1.5], shadow: [.5, 1.1]},
    'palm-2': {size: .85, what: 3, reach: [1.8, 1.5], shadow: [.5, 1.1]},
  },
  stand,
};

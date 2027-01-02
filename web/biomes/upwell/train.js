// The cavern from a cable car: dark water that mirrors the lit towns, rock overhead with light in its cracks, drops that rise all round you, and mist. What stands there is in outside.js,
// and the cab in cabin.js. See the head of ../meadow/train.js for what each of these is.
import {rgb} from '../../ground.js';
import {skins} from '../../skins.js';
import {some} from '../../some.js';
import meadow, {banks, list} from '../meadow/train.js';
import cabin from './cabin.js';
import {HUES, STONE} from './land.js';
import {EACH, LAKE, LEAST, STEPS, glass, lamps, people, platform, railway, stand, streets} from './outside.js';

const HAZE = [.09, .26, .245], f = v => v.toFixed(4);
export default {
  ...some(meadow, 'bore mouth plant rock'),
  consts: {
    ...some(meadow.consts, 'LEAF TURF EARTH'),
    LAKE: `const vec3 LAKE[7] = vec3[7](${list(HUES.LAKE)});`,
    MOSS: `const vec3 MOSS[5] = vec3[5](${list(HUES.MOSS)});`,
    WET: `const vec3 WET[3] = vec3[3](${list(HUES.WET)});`,
    ROCKS: `const vec3 ROCKS[6] = vec3[6](${list([...STONE].reverse().concat([rgb(0x6aa592)]))});`,
    // The lake's surface, for the ground as well as for what lies under a town that hangs, where there's no ground.
    lake: `vec3 bounced(vec3 to, float wave, float small) { return normalize(vec3(to.xy + (wave * .09 + small * .05) * vec2(-to.y, to.x), max(.02, -to.z + wave * .05))); }
vec3 lake(vec3 at, float deep, float b, out float wave, out float small) {
  vec2 p = floor(at.xy * 20. + .001) / 20., q = p * vec2(2.2, 3.4) + u_on.w * u_own.w * vec2(.16, .1);
  wave = noise(q) - .5, small = noise(q * 2.9 + 9.) - .5;
  float slow = noise(p * .45 + 3.), tone = deep < 1.2 ? 1.2 + deep * 1.5 : 3. + (deep - 1.2) * .8;
  vec3 c = LAKE[clamp(int(floor(tone + (slow - .5) * .9 + wave * .8 + (b - .5) * .8 + .3)), 0, 6)] * mix(.62, .9, smoothstep(2., 0., deep));
  if (deep > .6 && deep < 3. && noise(p * 1.4 + 60.) > .7 && slow > .45) c = mix(c, LAKE[0], .5 + .3 * b);
  float high = bounced(normalize(at - u_eye), wave, small).z;
  return mix(c, mix(vec3(.10, .34, .31), vec3(.03, .10, .10), clamp(high * 2.2, 0., 1.)), floor(clamp((1. - high) * .62 + small * .25, 0., .66) * 6. + b * .8) / 6.);
}
// Glints, the rings where a drop has just let go, and light from below while the lake rises.
vec3 alive(vec3 c, vec3 at, float far, float wave, float small) {
  vec2 p = floor(at.xy * 20. + .001) / 20., cell = floor(p / 2.6), mid = (cell + .25 + .5 * vec2(hash(cell), hash(cell + 7.))) * 2.6;
  float fine = 1. - smoothstep(6., 20., far), age = fract(u_on.w * u_own.w * .22 + hash(cell + 3.)), ring = abs(length(p - mid) - age * .9);
  if (wave + small * .9 > .56) c = mix(c, vec3(.48, .88, .78), .4 * fine);
  if (ring < .03 && hash(cell + 11.) > .45) c = mix(c, vec3(.62, .98, .88), (1. - age) * .8 * fine);
  return c + vec3(.1, .34, .28) * u_own.x * (.6 + wave);
}`,
  },
  // Still and dark, with light where it's shallow. What's lit above it is found by following the view from where it meets the water on up, until that runs into a house: streets() has written
  // down where those stand and how high they are, in how see-through it is there.
  water: `float wave, small;
    c = lake(v_at, deep, b, wave, small);
    vec3 to = normalize(v_at - u_eye), up = bounced(to, wave, small);
    if (far < 60.) {
      float t = .5;
      for (int k = 0; k < 22; k++) {
        vec3 m = vec3(p, 0.) + up * t;
        float a = textureLod(u_streets, (m.xy - u_of.xy) / u_of.zw, 0.).a * 255., tall = (a - ${f(LEAST)}) * ${f(.5 / EACH)};
        if (a > ${f(LEAST + .5)} && a < ${f(LEAST + EACH * STEPS + .5)} && m.z < tall) {
          float side = dot(m.xy, vec2(-up.y, up.x)) / max(.2, length(up.xy)), row = m.z / .69;
          bool pane = fract(side * 2.1) > .34 && fract(row) > .36 && row > .5 && hash(vec2(floor(side * 2.1), floor(row))) > .22;
          float broken = smoothstep(.34, .1, abs(wave + small * .8)) * smoothstep(60., 35., far);
          c = mix(c, pane ? vec3(1., .72, .28) : vec3(.36, .27, .12), broken * (pane ? .92 : .6));
          break;
        }
        t += .7 + t * .05;
      }
    }
    c = alive(c, v_at, far, wave, small);
    if (deep < .09 + .03 * sin(u_on.w * u_own.w * .7 + noise(p * 2.) * 9.) + small * .07) c = vec3(.56, .93, .84);`,
  land: `float tone = v_is.y * .45 + .9 + (broad - .5) * 1.4 + (tuft - .5) * 1.3 + (blade - .5) * 1.1 + (b - .5) * .7 - bump * 1.3 + clamp(v_is.z, -.4, .4) * 3.;
    c = MOSS[clamp(int(floor(tone)), 0, 4)];
    if (deep > -.5 - noise(p * .9) * .5 || steep + (clump - .5) * .2 > .3) c = WET[clamp(int(floor(1.2 + (tuft - .5) * 2. + (speck - .5) - bump)), 0, 2)];
    if (speck > .9965 && steep < .2) c = vec3(.4, .92, .8);`,
  bank: banks('MOSS[clamp(int(floor(clump * 2.4 + blade * 2.2)), 0, 4)]'),
  holes: 'v_at.z > 1.9 && (v_at.z < 5.75 || deep > -.12) || v_at.z <= 1.9 && (deep > 0. && v_at.z > .02 && (v_at.z > .35 || abs(normalize(cross(dFdx(v_at), dFdy(v_at))).z) < .4))',  // nothing but air between the lake and a town that hangs over it
  faces: skins({[LAKE]: `float wave, small;
        c = alive(lake(v_at, 4.5, mix(.5, dots(floor(v_at.xy * 20. + .001)), .3 + .7 * (1. - smoothstep(6., 20., far))), wave, small), v_at, far, wave, small), done = true;`}),
  // Rock all round and overhead. Cracks in it let in the light, which comes down in shafts that slowly move.
  horizon: '',  // it's in the sky
  sky: `float rough(vec2 p) { return noise(p) * .6 + noise(p * 2.7 + 9.) * .28 + noise(p * 6.3 + 4.) * .12; }
  void main() {
    vec3 w = normalize(v_way);
    float b = dots(gl_FragCoord.xy / 2.), round = atan(w.y, w.x), now = u_on.w * u_own.w, up = max(w.z, .0);
    vec3 far_ = vec3(.10, .34, .31), c = mix(far_, vec3(.05, .16, .16), smoothstep(-.02, .5, w.z));
    // The ceiling.
    vec2 p = w.xy / (up + .12) * 2.4;
    float rock = rough(p), tone = floor(rock * 7. + b * .8) / 7.;
    c = mix(c, mix(vec3(.02, .07, .075), vec3(.10, .27, .25), tone), smoothstep(.16, .4, w.z));
    float crack = abs(rough(p * .55 + 20.) - .5), open_ = smoothstep(.45, .62, noise(p * .4 + 5.)), night = mix(1., .45, u_on.x);
    if (w.z > .2) c += (crack < .008 ? vec3(.72, 1., .84) : vec3(.16, .46, .36) * max(0., 1. - crack / .07) * .55) * open_ * night * smoothstep(.2, .36, w.z);
    // Three rows of stalactites, each nearer and darker than the one before, and crags that stand up to meet them.
    for (int k = 0; k < 3; k++) {
      float n = float(k), many = 46. - n * 12., x = round * many / 6.28318 * 3. + n * 7.3, i = floor(x), e = abs(fract(x) - .5) * 2., drip = hash(vec2(i, n + 2.)), hang = .30 + n * .06 - (.06 + .17 * drip * drip + n * .05 * drip) * (1. - e) + noise(vec2(round * 9., n)) * .05;
      vec3 ink = mix(vec3(.075, .245, .23), vec3(.025, .09, .095), n / 2.);
      if (w.z > hang && w.z < .62 + .1 * n) c = mix(c, ink * (.85 + .4 * step(.5, fract(x)) * (1. - e)), 1. - smoothstep(.34 + n * .06, .62 + n * .1, w.z));
      float y = round * many / 6.28318 * 2. + n * 3.1, j = floor(y), stands = step(.45, hash(vec2(j, n + 30.))), rise = .01 + (.05 + .1 * hash(vec2(j, n + 20.))) * stands * (1. - abs(fract(y) - .5) * 2.) + noise(vec2(round * 7. + 3., n)) * .035 - n * .008;
      if (k < 2 && w.z < rise) c = mix(ink, far_, .5 - .25 * n);
    }
    for (int k = 0; k < 5; k++) {
      float n = float(k), mid = hash(vec2(n, 3.)) * 6.28318 + sin(now * .03 + n * 2.) * .12, off = round + (w.z - .3) * .35 - mid;
      off = abs(off - 6.28318 * floor(off / 6.28318 + .5));
      float much = max(0., 1. - off / (.07 + .05 * hash(vec2(n, 9.)))) * smoothstep(-.02, .2, w.z) * smoothstep(.75, .4, w.z) * (.7 + .3 * sin(now * .2 + n * 1.7));
      c += vec3(.2, .5, .38) * floor(much * 5. + b) / 5. * .5 * night;
    }
    c += vec3(.06, .2, .17) * u_own.x;
    c = mix(c, u_sky, .8 * smoothstep(0., .7, u_thick) * smoothstep(.6, .0, w.z));
    o = vec4(behind(c), 1);
  }`,
  // Mist lies on the lake, thicker the further off, and warm light from a lit town hangs in it.
  over: `vec3 over(vec3 c, vec3 p, float open) {
    float d = distance(p, u_eye), low = smoothstep(2.6, 0., p.z) * (.5 + .6 * u_own.z);
    return mix(c, vec3(.12, .36, .33), clamp((1. - exp(-d * .028)) * low * (.75 + .5 * noise(p.xy * .22 + u_on.w * u_own.w * .05)), 0., .8) * open);
  }`,
  pane: `vec4 pane(vec3 p, vec3 n, vec2 uv, float kind, float side) {
    float facing = abs(dot(n, normalize(p - u_eye))), much = pow(max(0., 1. - abs(uv.x)), 1.3) * smoothstep(0., .12, uv.y) * smoothstep(1., .5, uv.y) * smoothstep(.15, .7, facing) * smoothstep(1.5, 6., distance(p, u_eye));
    much *= .65 + .35 * noise(vec2(uv.x * 5. + p.x, u_on.w * u_own.w * .12));
    return vec4(vec3(.34, .8, .6) * floor(much * 7. + dots(gl_FragCoord.xy / 2.)) / 7. * mix(.34, .2, u_on.x), 0.);
  }`,
  stand, railway, platform, streets, glass, lamps, people, cabin,
  colours: {clear: [HAZE, [.03, .1, .1]], grey: [HAZE, [.03, .1, .1]], fog: [[.16, .4, .36], [.08, .22, .2]], night: [[.6, .62, .72], [.6, .62, .72]]},
  haze: {still: .011, rain: 0, snow: 0, fog: .05},
  murk: now => ({thick: (now.mist ?? 0) * .6, gloomy: false}),
  tell: (now, still) => [now.upwell ?? 0, now.lift ?? 0, now.mist ?? 0, still ? 0 : 1],
  // Drops on their way up, more of them in rising rain and most when the lake itself comes up, and mineral dust.
  falls: ({lift = 0, upwell = 0}) => [
    {much: Math.min(1, .16 + .84 * lift + .84 * upwell), speed: -1.1 - 2.4 * lift, long: .1 + .16 * lift, near: .8, ink: [.5, .97, .86, .85]},
    {much: .4, speed: -.07, long: 0, blow: .12, near: .7, ink: [1, .84, .42, .7]},
  ],
  edge: pond => [0, Math.max(4, pond)],  // the lake goes on
  dry: -1.2, tufts: null, stone: null, poles: false, shadow: 'vec3(.6, .68, .7)', tunnel: 0, plants: {},
  board: ['#1b120d', '#cb9637', '#43281a', '#fbe59c'],
};

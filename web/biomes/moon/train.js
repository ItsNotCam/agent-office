// The moon from a train: flat grey dust in patches, full of craters, under a black sky with the Earth in it by day as well. Nothing softens the light. What
// stands there is in outside.js, and the cab in cockpit.js.
import {rgb} from '../../ground.js';
import meadow, {list, vec} from '../meadow/train.js';
import {falls} from './air.js';
import cockpit from './cockpit.js';
import {HUES} from './dust.js';
import {HIDDEN, glass, platform, railway, stand, streets} from './outside.js';
import {paint} from './land.js';
import {some} from '../../some.js';

const none = {size: 0, what: 2, reach: [0, 0], shadow: [0, 0]}, ORB = 'normalize(vec3(-.55, .62, .42))';
const stone = (size, wide, high) => ({size, what: 2, reach: [.75, .9], shadow: [wide, high]}), tree = what => ({size: .8, what, reach: [.62, 1.5], shadow: [.3, .7]});

const PAST = 4e6;  // how deep the far end of the ground is said to be, 160 tiles past the edge of the map. That's how the shader knows how far out it is
export default {
  ...some(meadow, 'bore lamps people'),
  consts: {
    DUST: `const vec3 DUST[7] = vec3[7](${list(HUES.DUST)});`,
    SHADE: `const vec3 SHADE[2] = vec3[2](${list(HUES.SHADE)});`,
    FROST: `const vec3 FROST[3] = vec3[3](${list(HUES.FROST)});`,
    ROCKS: `const vec3 ROCKS[6] = vec3[6](SHADE[1], ${list(HUES.DUST.slice(0, 5))});`,  // what cabshaders.js colours any mountain with
    LEAF: `const vec3 LEAF[4] = vec3[4](${list([0x24352c, 0x334a3a, 0x456049, 0x5d7b5b].map(rgb))});`,
    PINE: `const vec3 PINE[4] = vec3[4](${list([0x1f2f27, 0x2c4233, 0x3c5541, 0x506c50].map(rgb))});`,
    EARTH: `const vec2 EARTH = vec2(.62, -.52);`,  // which way the Earth is
    // Craters in squares of \`cell\` tiles, some of them left out: a pale rim, a black crescent under the wall on the side of the sun, a pale one across from it.
    pits: `vec3 pits(vec3 c, vec2 p, float cell, float some, float fade) {
      vec2 i = floor(p / cell);
      if (fade <= 0. || hash(i + cell * 7.) > some) return c;
      float r = .14 + .26 * hash(i + 3.1), old = step(.6, hash(i + 5.7));
      vec2 q = (p / cell - i - .5 - (vec2(hash(i + 7.3), hash(i + 9.9)) - .5) * (.96 - 2. * r)) / r, sun = vec2(-.66, .75);
      float a = atan(q.y, q.x), t = length(q) * (1. + sin(a * 3. + i.x) * .05 + sin(a * 7. + i.y) * .03), rim = .035 / (r * cell);
      vec3 to = c;
      if (t < 1.) to = length(q + sun * (old > .5 ? .3 : .52)) > 1. ? mix(c, SHADE[0], old > .5 ? .6 : 1.) : length(q - sun * .24) > 1. ? mix(c, DUST[6], old > .5 ? .25 : .55) : c * (old > .5 ? .92 : .82);
      else if (t < 1.05 + rim) to = mix(c, DUST[6], dot(q, sun) > -.3 ? .6 : .25);
      return mix(c, to, fade);
    }`,
  },
  water: `c = SHADE[0];`,  // there's none
  // Flat patches of one grey each, that only mix where they meet. Under LIT in dust.js the sun doesn't get there, and lower still there's ice.
  // Past the edge of the map, `past` tiles of it, the grey of that edge soon gives way to other patches and craters. A long way off it's as plain as the sky's foot.
  land: `float past = deep < -60. ? -deep * ${(160 / PAST).toFixed(9)} : 0., out_there = smoothstep(0., 12., past);
    float tint = mix(v_is.y + clamp(v_is.z, -.35, .35) * 3.4, 2.5 + (noise(p * .04 + 5.) - .5) * 2.8 + (noise(p * .11 + 31.) - .5) * .8, out_there) + ((noise(p * .55 + 11.) - .5) * .9 + (noise(p * 1.9 + 3.) - .5) * .22) * (1. - smoothstep(8., 40., past));
    c = DUST[clamp(int(floor(mix(tint, 3., smoothstep(50., 140., past)) + (b - .5) * .2 + .5)), 0, 6)];
    if (past > 0.) c = pits(pits(c, p + 5.7, 13., .24, step(9., past) * (1. - smoothstep(40., 80., past))), p + 60.3, 31., .3, step(16., past) * (1. - smoothstep(70., 120., past)));
    c = pits(c, p, 4.2, .3, 1. - smoothstep(40., 70., far));
    c = pits(c, p + 17.3, 1.6, .16, 1. - smoothstep(14., 26., far));
    if (deep < -5. - (b - .5) * .3 && past == 0.) c = deep > -11. ? SHADE[0] : FROST[clamp(int(floor(noise(p * 2.7) * 3.4 - .2)), 0, 2)];`,
  bank: `c = DUST[1];`,
  rock: `c = light > .5 ? DUST[clamp(int(floor(light * 5. + (b - .5) * .6)), 2, 6)] : SHADE[1];`,
  plant: `// A boulder, or something in a white tub: a tree, a pointed one, one in bloom, a bed of flowers or a pool.
    float size = v_data.x, seed = v_data.y, best = 1e9;
    int what = int(v_data.z + .5), part = 0;
    vec3 way = normalize(v_at - u_eye), to = u_eye - v_foot, n = vec3(0, 0, 1);
    if (what != 2) {
      float R = what == 4 ? .5 : what == 5 ? .52 : .27, H = what == 4 ? .2 : what == 5 ? .13 : .17;
      float A = dot(way.xy, way.xy), B = dot(to.xy, way.xy), h = B * B - A * (dot(to.xy, to.xy) - R * R);
      if (h > 0.) {
        float t = (-B - sqrt(h)) / A, z = to.z + way.z * t, s = (H - to.z) / way.z;
        vec2 q = to.xy + way.xy * s;
        if (t > 0. && z < H && z > -.2) best = t, part = 1, n = vec3((to.xy + way.xy * t) / R, 0);
        if (s > 0. && s < best && dot(q, q) < R * R) best = s, part = dot(q, q) > R * R * .74 ? 1 : 2, n = vec3(0, 0, 1);
      }
    }
    int many = what > 3 ? 0 : what == 2 ? 3 : what == 1 ? 4 : 5;
    for (int k = 0; k < many; k++) {
      float f = float(k), a = seed * 40. + f * 2.4, luck = fract(seed * 7.3 + f * .37), r = what == 2 ? k == 0 ? .34 : .16 + .1 * luck : what == 1 ? .3 - f * .062 : k == 0 ? .3 : .2;
      vec3 m = what == 2 ? k == 0 ? vec3(0, 0, .1) : vec3(cos(a) * .3, sin(a) * .3, .04) : what == 1 ? vec3(0, 0, .42 + f * .21) : k == 0 ? vec3(0, 0, .68) : vec3(cos(a) * .17, sin(a) * .17, .58 + .26 * luck);
      vec3 o = to - m * size;
      r *= size;
      float B = dot(o, way), h = r * r - dot(o, o) + B * B;
      if (what == 2 && h > 0.) { vec3 q = o + way * (-B - sqrt(h)); r *= .84 + .3 * noise3(floor(q * 9. / size + seed * 50.) / 2.); h = r * r - dot(o, o) + B * B; }
      if (h > 0. && -B - sqrt(h) < best) best = -B - sqrt(h), n = (o + way * best) / r, part = 3;
    }
    if (best > 1e8) discard;
    at = u_eye + way * best;
    vec3 q = floor(at * 18. + .001) / 18.;
    float grit = mix(.5, hash(q.xy * 18. + q.z * 311.), smoothstep(24., 5., far));
    if (what == 2) n = normalize(floor(n * 2.4 + .5) + vec3(.01, 0, .02));  // it has flat sides
    float light = dot(n, normalize(vec3(-.55, .62, .5)));
    if (what == 2) c = light < -.05 ? SHADE[1] : light < .3 ? DUST[1] : light < .62 ? DUST[3] : light < .85 ? DUST[4] : DUST[6];
    else if (part == 1) c = vec3(.52, .53, .6) * (n.z > .5 ? 1. : light < 0. ? .55 : .85);
    else if (part == 2) {
      vec2 d = floor((at.xy - v_foot.xy) * 18.);
      float luck = hash(d + seed * 9.);
      c = what == 5 ? mix(vec3(.23, .56, .72), vec3(.63, .89, .95), step(.62, noise((at.xy - v_foot.xy) * vec2(7., 12.) + u_on.w * .7))) : what == 4 ? LEAF[1 + int(luck * 3.)] : vec3(.37, .24, .2);
    } else {
      int tone = clamp(int(floor(light * 1.6 + 1.7 + (grit - .5) * .9 + (at.z - v_foot.z) / size * .5)), 0, 3);
      c = what == 3 ? PINE[tone] : LEAF[tone];
    }
    if (v_kind.z > .5) c = vec3(.133, .129, .184) + dot(c, vec3(.3, .59, .11)) * vec3(.56, .56, .6);`,
  horizon: ``,  // it's in the sky
  sky: `void main() {
    vec3 w = normalize(v_way), sun = ${ORB}, earth = normalize(vec3(EARTH, .29));
    float b = dots(gl_FragCoord.xy / 2.), night = u_on.x, round = atan(w.y, w.x);
    vec3 c = ${vec([0x0b, 0x09, 0x12])};
    // Stars, small and still, as there's no air for them to twinkle in, and more of them along a band.
    float band = 1. - smoothstep(.0, .34, abs(dot(w, normalize(vec3(.46, .32, .83))) + .1 * (noise(w.xy * 6.) - .5)));
    if (band * noise(vec2(round * 9., w.z * 14.)) > .42 + b * .35) c += vec3(.045, .04, .07);
    vec2 fine = floor(vec2(round * 210., w.z * 230.)), large = floor(vec2(round * 105., w.z * 115.));
    float luck = hash(fine), more = hash(large + 40.);
    if (luck > .9955 - band * .012) c = mix(vec3(.55, .58, .72), vec3(1.), hash(fine + 3.)) * (.35 + .55 * hash(fine + 9.));
    if (more > .9982) c = hash(large + 2.) > .7 ? vec3(1., .86, .7) : vec3(.88, .94, 1.);
    // The sun: a hard white disc, with a few short rays that only your eye makes. It's gone at night.
    float near = dot(w, sun);
    if (night < .6 && near > .99) {
      vec3 side = normalize(cross(sun, vec3(0, 0, 1))), up = cross(side, sun);
      vec2 d = abs(vec2(dot(w, side), dot(w, up)));
      float r = length(d);
      if (r < .036) c = vec3(1., .995, .97);
      else if (min(d.x, d.y) < .0045 * (1. - r / .11) || abs(d.x - d.y) < .004 * (1. - r / .075)) c = mix(c, vec3(1., .96, .86), step(b, 1.1 - r / .11));
    }
    // The Earth, in blue, white and green, lit from where the sun is.
    float off = acos(clamp(dot(w, earth), -1., 1.)) / .098;
    if (off < 1.09) {
      vec3 side = normalize(cross(earth, vec3(0, 0, 1))), up = cross(side, earth);
      vec2 q = floor(vec2(dot(w, side), dot(w, up)) / .098 * 26. + .5) / 26.;
      float d = dot(q, q);
      vec3 n = side * q.x + up * q.y - earth * sqrt(max(0., 1. - d));
      float light = mix(dot(n, sun), dot(n, -earth) + .25, smoothstep(.3, .8, night)) + (b - .5) * .12;
      if (d < 1.) {
        float lat = q.y * .9 + q.x * .3, lon = asin(clamp(q.x / sqrt(max(.02, 1. - q.y * q.y)), -1., 1.)) + u_on.w * .004;
        float dry = noise(vec2(lon * 2.1 + 4., lat * 2.6 + 9.)) * .7 + noise(vec2(lon * 5.3, lat * 6.1)) * .3, cloud = noise(vec2(lon * 3.1 + lat * 2. + 30., lat * 7.)) * .65 + noise(vec2(lon * 8. + 3., lat * 13.)) * .35;
        c = dry > .55 ? (abs(lat) < .3 && dry > .62 ? vec3(.78, .66, .42) : vec3(.3, .53, .32)) : dry > .5 ? vec3(.25, .58, .78) : vec3(.12, .34, .66);
        if (cloud > .56 || abs(lat) > .86) c = cloud > .63 ? vec3(1.) : vec3(.82, .9, .97);
        c *= light > .35 ? 1.08 : light > .12 ? .8 : light > -.02 ? .42 : .07;
        if (d > .84 && light > -.02) c = mix(c, vec3(.55, .82, 1.), .55);
      } else if (off < 1.045 && light > .0) c = vec3(.3, .55, .85);
    }
    // Hills all round, a long way off: lit on the side of the sun, black on the other, and as sharp as those near by.
    float foot = -u_eye.z / 300., turn = floor(round * 300.) / 300., rise = floor((w.z - foot) * 300.) / 300.;  // from higher up you see more of the plain before them
    for (int k = 0; k < 2; k++) {
      float f = float(k), low = k == 0 ? .03 : .006, tall = k == 0 ? .085 : .05;
      vec2 p = vec2(cos(turn), sin(turn)) * (k == 0 ? 3.1 : 5.3) + 20. * f, q = vec2(cos(turn + .03), sin(turn + .03)) * (k == 0 ? 3.1 : 5.3) + 20. * f;
      float ridge = low + noise(p) * tall + noise(p * 3.7) * .02, next = low + noise(q) * tall + noise(q * 3.7) * .02;
      if (rise < ridge) {
        float lean = (next - ridge) * sign(sin(turn - 2.2968)) * 70. + (noise(p * 4. + rise * vec2(31., 22.)) - .5) * 1.5 + (ridge - rise) * 4. - .3;
        vec3 rock = lean > .45 ? DUST[4] : lean > -.15 ? DUST[3] : lean > -.65 ? DUST[2 - k] : SHADE[1];
        c = rock * u_tint + STAGE * (1. - u_tint);
      }
    }
    if (w.z < foot + .004) c = DUST[3] * u_tint + STAGE * (1. - u_tint);
    c = mix(c, u_sky, clamp(max(u_sky.r - .03, 0.) * 2.6, 0., 1.) * smoothstep(.34, .0, w.z + (b - .5) * .05));  // dust that hangs low hides what's behind it
    o = vec4(behind(c), 1);
  }`,
  // Glass: hardly there where you look straight through it, and pale blue towards its edge, with two streaks where the sun is. At night those within light it.
  pane: `vec4 pane(vec3 p, vec3 n, vec2 uv, float kind, float side) {
    vec3 to = normalize(u_eye - p);
    float face = abs(dot(n, to)), rim = pow(1. - face, 2.4), b = dots(gl_FragCoord.xy / 2.), night = u_on.x, a = .025 + floor(rim * 5. + b * .9) / 5. * .42;
    vec3 c = vec3(.59, .8, .91) * (u_tint * .9 + .1) * a;
    if (kind < 1.5) {
      float turn = uv.x - 2.2, low = uv.y - turn * .12;
      if (side > 0. && abs(turn) < .42 && (low > .5 && low < .6 || low > .64 && low < .665) && b < .8) c += vec3(.3) * u_tint;
      if (kind > .5) c += vec3(1., .66, .3) * night * (.025 + floor(rim * 4. + b) / 4. * .27 + .05 * (1. - uv.y));
    } else {
      if (side > 0. && uv.y > .3 && uv.y < .42 && n.z > .4 && n.z < .8) c += vec3(.22) * u_tint;
      c += vec3(1., .7, .36) * night * (.025 + rim * .12);
    }
    return vec4(c, a);
  }`,
  over: null, glass, stand, streets: (c, land) => streets(c, land, paint.paving), railway, platform,
  // There are no tunnels here, as the line goes round the craters. Should there be one, it begins with the frame of an airlock.
  mouth: ({mesh, carved}, {x, y, z, way}) => carved(mesh, [4, 22, 20], (u, v, h) => Math.abs(v) < 6 && h < 14 ? null : Math.abs(v) < 8 && h < 16 ? Math.floor((v + h + 40) / 2) % 2 ? [224, 116, 46] : [40, 41, 58] : [232, 233, 238], (u, v, h) => [x + (u * Math.cos(way) - v * Math.sin(way)) / 16, y + (u * Math.sin(way) + v * Math.cos(way)) / 16, z - .1 + h / 16]),
  colours: {clear: [[.03, .025, .045], [.03, .025, .045]], grey: [[.03, .025, .045], [.03, .025, .045]], fog: [[.47, .45, .52], [.2, .19, .25]]},
  haze: {still: 0, rain: 0, snow: 0, fog: .055},
  edge: () => [0, -PAST],  // the dust goes on
  shadow: 'vec3(.2, .19, .26)',
  dry: 1,  // a stone may lie in the dark as well
  board: ['#15121e', '#e07a34', '#2c2a3c', '#fbf6ea'],
  tufts: null, stone: stone(.5, .2, .2), poles: false,
  falls, tunnel: 0,
  plants: {
    'luna-tree-0': tree(0), 'luna-tree-1': tree(3), 'luna-tree-2': tree(1), 'luna-bed': {size: 1, what: 4, reach: [.62, .5], shadow: [.4, .1]}, 'luna-pool': {size: 1, what: 5, reach: [.62, .4], shadow: [.4, .06]},
    ...Object.fromEntries([.55, .85, .4, 1.3, 1.5, .28].map((size, n) => [`luna-rock-${n}`, stone(size, size * .32, size * .5)])),
    ...Object.fromEntries(HIDDEN.map(name => [name, none])),  // built in outside.js
  },
  cabin: cockpit,
};

// The station from a train: a capsule under a cable, from wheel to wheel, with the nebula all round, above you and below. What stands there is in outside.js, and the cab in cockpit.js.
import {rgb} from '../../ground.js';
import meadow, {list} from '../meadow/train.js';
import cockpit from './cockpit.js';
import {HUES} from './nebula.js';
import {platform, railway, stand, streets} from './outside.js';

const dim = [[.62, .6, .78], [.62, .6, .78]];
export default {
  ...meadow,
  consts: {
    ...meadow.consts,
    // Its colours are the map's, and two brighter ones for its heart, which is only this large from here.
    CLOUD: `const vec3 CLOUD[11] = vec3[11](${list([...HUES, 0xcd6c52, 0xe48c5e].map(rgb))});`,
    AXIS: 'const vec3 AXIS = vec3(.42, .36, .83);',  // its bands go round this, so they lean
  },
  holes: true, stand, railway, platform, streets,
  water: 'c = vec3(.7);', land: 'c = vec3(.7);',  // all of it is deck, which streets() paints
  sky: `float layers(vec2 p) { return noise(p) * .6 + noise(p * 2.3 + 9.) * .28 + noise(p * 5.1 + 4.) * .12; }
  void main() {
    vec3 w = normalize(v_way);
    float b = dots(gl_FragCoord.xy / 2.), night = u_on.x, along = dot(w, vec3(.65, -.76, 0.)), up = dot(w, AXIS), side = dot(w, vec3(.63, .54, -.56));
    // How thick it is, from 0 to 10: broad heaps of it, drawn out into bands that are bent, and wisps along those.
    float bend = (noise(vec2(along * 1.7 + 3., side * 1.9 + up)) - .5) * 1.5;
    vec2 p = vec2(along * 1.5 + side * 1.1, up * 4.6 + bend);
    float heap = layers(vec2(along * 1.6 + 7., side * 1.5 + up * 1.9 + 20.)), band = layers(p + 31.), wisp = noise(vec2(p.x * 3.4, p.y * 4.2) + 11.);
    float thick = 3.1 + (heap - .5) * 13. + (band - .5) * 12. + (wisp - .5) * 2.4;
    // It's painted in small flat patches that mix where they meet.
    vec3 q = floor(w * 74.);
    thick += (hash(q.xy + q.z * 17.3) - .5) * .8 + (b - .5) * .5;
    vec3 c = CLOUD[clamp(int(floor(thick + .5)), 0, 10)];
    // Stars, more of them where it's thin: dots, and here and there one with four points.
    float round = atan(w.y, w.x), flat_ = sqrt(max(0., 1. - w.z * w.z)), clear = 1. - smoothstep(4., 7., thick);
    vec2 fine = floor(vec2(round * 170., w.z * 190.)), at = vec2(round * 7., w.z * 8.), cell = floor(at);
    float luck = hash(fine);
    if (luck > .9972) c = mix(c, vec3(.86, .85, .98), (.35 + .6 * hash(fine + 3.)) * (.25 + .75 * clear));
    if (hash(cell + 5.) > .8) {
      vec2 d = abs(at - cell - .3 - .4 * vec2(hash(cell + 1.), hash(cell + 2.))) * vec2(flat_ / 7., 1. / 8.);
      float r = .007 + .008 * hash(cell + 8.);
      if (min(d.x, d.y) < .0011 && max(d.x, d.y) < r || d.x + d.y < .0032) c = mix(vec3(1., .86, .62), vec3(1., .97, .9), step(d.x + d.y, .004));
    }
    c *= mix(vec3(1.), vec3(.58, .57, .74), night);
    c = mix(c, u_sky, .86 * smoothstep(0., .6, u_thick) * (.8 + .4 * band));  // gas that drifts by hides what's behind it
    o = vec4(behind(c), 1);
  }`,
  horizon: '', storm: '', over: null, glass: null, pane: null,
  colours: {clear: [[.12, .1, .26], [.12, .1, .26]], grey: [[.12, .1, .26], [.12, .1, .26]], fog: [[.5, .3, .42], [.5, .3, .42]], night: dim},
  haze: {still: 0, rain: 0, snow: 0, fog: .05},
  edge: () => [0, -9], shadow: 'vec3(.66, .6, .68)', tufts: null, stone: null, poles: false, plants: {}, tunnel: 0,
  board: ['#1d1e30', '#f0813f', '#2f3148', '#fbf3e3'],
  cabin: cockpit,
};

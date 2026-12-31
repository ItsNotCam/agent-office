// How the bottom of the sea looks from a train, see train.js of the meadow for what each of these is. The railway itself is in railway.js, what stands on
// the floor in sunken.js, and the cabs in cabin.js.
import {rgb} from '../../ground.js';
import meadow, {list} from '../meadow/train.js';
import cabin from './cabin.js';
import {ROCK, SILT, cities, paint} from './land.js';
import {mouth, platform, railway} from './railway.js';
import {stand} from './sunken.js';

const inks = all => all.map(h => typeof h === 'number' ? rgb(h) : h), css = ink => `rgb(${ink})`;
const METALS = inks([0x1c3a44, 0xf0c468, 0x183640, 0xc48a34, 0x7a5426, 0x2c525a, 0xffe6ac, 0x6fe6dc, 0x3f6b70, 0x2b4a50, 0xffcf7c, 0xffd884]);  // see INK in railway.js
const KELP = [[16, 48, 46], [26, 74, 60], [46, 104, 74], [92, 144, 92]], CORAL = [[72, 52, 70], [116, 74, 86], [150, 104, 104], [186, 146, 130]], FISH = [[70, 120, 126], [126, 178, 176], [206, 236, 224]];
const GROUND = [[16, 38, 44], [24, 54, 60], [36, 74, 78], [52, 96, 98], [74, 122, 118], [104, 152, 142]];  // rock, from its dark side to its light one

export default {
  ...meadow,
  consts: {
    SILT: `const vec3 SILT[${SILT.length}] = vec3[${SILT.length}](${list(SILT)});`, STONES: `const vec3 STONES[${ROCK.length}] = vec3[${ROCK.length}](${list(ROCK)});`, ROCKS: `const vec3 ROCKS[6] = vec3[6](${list(GROUND)});`,
    METALS: `const vec3 METALS[${METALS.length}] = vec3[${METALS.length}](${list(METALS)});`, KELP: `const vec3 KELP[4] = vec3[4](${list(KELP)});`, CORAL: `const vec3 CORAL[4] = vec3[4](${list(CORAL)});`, FISH: `const vec3 FISH[3] = vec3[3](${list(FISH)});`,
    // How much light comes down from above: none when it's gloomy, which shows in the colours of the water, and little at night.
    sunlit: 'float sunlit() { return clamp(u_high.g / max(u_sky.g, .001) * 1.6 - 2.1, 0., 1.) * (1. - .7 * u_on.x); }',
    // Light down here falls in blocks, like the rest of the picture: the middle of the one that a spot is in. They're larger further off, so each stays a few dots on the screen.
    blocks: 'vec3 blocks(vec3 p, float far) { float many = far < 3. ? 22. : far < 8. ? 14. : far < 18. ? 8. : 4.; return (floor(p * many + .01) + .5) / many; }',
    // The web of light that waves far above throw on all that's down here, from 0 to 1: where two smooth noises that drift are both about halfway.
    web: `float web(vec2 p) {
      float t = u_on.w * .16;
      vec2 q = p * 1.05 + vec2(noise(p * .8 + t), noise(p * .8 + 31. - t)) * 1.3;
      float a = abs(noise(q * 1.5 + vec2(t, -t * .6)) - .5), b = abs(noise(q * 1.5 + 47. - vec2(t * .7, t)) - .5);
      return smoothstep(.16, .0, min(a, b)) * smoothstep(.62, .1, max(a, b));
    }`,
  },
  water: 'c = SILT[0];',  // there's none that ends down here
  land: `// Silt, in few colours that lie close together, in long low ripples. Bare rock shows here and there, and wherever it's steep.
    float hard = (deep + 9.) / 5., ripple = sin((p.x * .8 + p.y * .5 + noise(p * .5) * 2.6) * 7.) * .5 * fine;
    c = SILT[clamp(int(floor(v_is.y + .2 + (broad - .5) * 1.1 + ripple * .5 + (b - .5) * .5 + clamp(v_is.z, -.3, .3) * 2.)), 0, ${SILT.length - 1})];
    if (hard > .42 + (tuft - .5) * .2 || steep > .24 + (clump - .5) * .2) c = STONES[clamp(int(floor(1.6 + hard * 1.6 + (tuft - .5) * 2.4 - bump * 2. + (b - .5) * .6)), 0, 4)];`,
  bank: `int made = int(v_data.x + .5);
    float close = 1. - smoothstep(6., 18., far), grain = mix(.5, hash(floor(v_at.xy * 40.) + floor(v_at.z * 40.) * 7.), close);
    open = v_data.w, c = METALS[made] * v_data.y * (.95 + .1 * grain), glow = METALS[made], shine = v_data.z;
    if (made == 0) {  // plates of iron, with a seam between them and studs to hold on to
      vec2 f = fract(v_uv * vec2(2.8, 1.25)), g = fract(v_uv * 14.) - .5;
      if (min(f.x, f.y * 2.2) < .05) c *= mix(1., .62, close); else if (dot(g, g) < .05) c *= mix(1., 1.35, close);
    }
    if (made == 10 && v_uv.x > .47 && v_uv.x < .53) c *= .5, shine *= .4;`,
  bore: `// A bore through dark rock, held up by hoops of iron.
    vec3 q = floor(v_at * 18.) / 18.;
    float big = noise3(q * 3.1), small = noise3(q * 9.);
    c = ROCKS[clamp(int(floor(1.2 + big * 2.4 + (small - .5) * 2.2)), 0, 4)];
    float hoop = mod(v_uv.x, .8);
    if (hoop < .1) c = METALS[8] * (hoop < .02 ? .5 : 1.) * (.8 + .3 * v_data.y);`,
  rock: `if (high < .3 && flatness > .5) c = SILT[clamp(int(floor(2.5 + light * 3.)), 0, 7)];`,
  plant: `float size = v_data.x, seed = v_data.y, t = u_on.w, b = hash(floor(v_part * 40.));
    int what = int(v_data.z + .5);
    vec2 q = v_part / size;
    if (what == 0) {  // kelp: ribbons that stand up and sway together
      float best = -1.;
      for (int k = 0; k < 4; k++) {
        float n = float(k), luck = fract(seed * 7.3 + n * .37), top = 1.3 + luck * .95, h = q.y / top, x = (n - 1.5) * .17 + (luck - .5) * .12 + sin(q.y * 2.1 - t * .9 + seed * 30. + n * .5) * .11 * q.y;
        if (h < 0. || h > 1.) continue;
        float leaf = sin(q.y * 13. + n * 2. + seed * 9.), wide = (.035 + .05 * abs(leaf)) * (1. - smoothstep(.75, 1., h)), s = q.x - x - .025 * sign(sin(q.y * 6.5 + n)) * abs(leaf);
        if (abs(s) < wide) best = max(best, h * 1.7 + (s < 0. ? .9 : 0.) + luck * .5 + b * .6);
      }
      if (best < 0.) discard;
      c = KELP[clamp(int(floor(best)), 0, 3)];
    } else if (what == 3) {  // a shoal that goes round and round
      float best = 0.;
      for (int k = 0; k < 13; k++) {
        float n = float(k), a = t * (.32 + .05 * fract(seed * 5.)) + n * .33 + seed * 40., r = .75 + .4 * fract(n * .618);
        vec2 m = vec2(cos(a) * r, .75 + sin(a * 2. + n) * .14 + (fract(n * .37) - .5) * .9), d = v_part - m;
        d.x *= sin(a) > 0. ? 1. : -1.;
        float turn = .35 + .65 * abs(sin(a)), l = .1 * turn, x = d.x / l, tail = x > .75 ? (x - .75) * .06 : 0.;
        if (abs(x) < 1.35 && abs(d.y) < (x < .95 ? .036 * sqrt(max(0., 1. - x * x)) : 0.) + (x > .7 && x < 1.35 ? tail + .004 : 0.)) best = 1. + step(-.004, d.y) + step(.012, d.y);
      }
      if (best < .5) discard;
      c = FISH[clamp(int(best) - 1, 0, 2)];
    } else if (what == 4) {  // bubbles that stream up from where the floor is hot
      float cell = floor(q.y * 5. - t * 1.6), h = fract(q.y * 5. - t * 1.6) - .5, x = (hash(vec2(cell, seed * 50.)) - .5) * (.12 + q.y * .22), r = (.03 + .05 * hash(vec2(cell, 3.))) * (1. - smoothstep(1.4, 2.3, q.y));
      vec2 d = vec2(q.x - x, h / 5.);
      float l = length(d);
      if (q.y < .3 && abs(q.x) < .2 - q.y * .3) c = mix(STONES[1], vec3(1., .45, .28), step(.24, q.y)), glow = c;
      else if (l < r && (l > r * .62 || d.x < 0. && d.y > 0.)) c = vec3(.7, .95, .92);
      else discard;
    } else if (what == 5) {  // a jellyfish: a bell one can see through, that beats, and under it arms with frills and long threads
      if (u_more < .01 || fract(seed * 91.) > u_more) discard;
      float beat = fract(t * (.28 + .1 * fract(seed * 5.)) + seed * 7.), in_ = beat < .32 ? smoothstep(0., .32, beat) : 1. - smoothstep(.32, 1., beat), lean = (fract(seed * 23.) - .5) * .7, C = cos(lean), S = sin(lean);
      vec2 o = q - vec2(.35 * sin(t * .17 + seed * 40.), 3.4 + .5 * sin(t * .13 + seed * 20.) + .1 * in_), e = vec2(o.x * C - o.y * S, o.x * S + o.y * C);
      float w = 1. - .2 * in_, h = .78 + .2 * in_, x = e.x / w, y = e.y / h, across = sqrt(max(0., 1. - x * x)), rim = (.22 + .05 * abs(sin(asin(clamp(x, -1., 1.)) * 6.))) * across, r = length(vec2(x, max(0., y))), light = -1., seen = 0.;
      if (abs(x) < 1. && r < 1. && y > -rim) {
        float edge = pow(y > 0. ? r : abs(x), 4.), rib = max(0., cos(asin(clamp(x / sqrt(max(.05, 1. - max(0., y) * max(0., y))), -1., 1.)) * 10.) - .72) * step(y, .86), heart = 0.;
        for (int k = 0; k < 4; k++) { float a = k < 2 ? .3 : .13; heart = max(heart, (k < 2 ? .8 : .5) * max(0., 1. - abs(length(vec2(x - (k % 2 == 0 ? a : -a), (y - (k < 2 ? .36 : .56)) * 1.5)) / (k < 2 ? .2 : .15) - .75) * 2.6)); }
        light = .24 + .14 * max(0., y) + .5 * edge + rib * .45 + heart * .5 + .9 * max(0., 1. - length(vec2(x + .42, (y - .66) * 1.3)) / .2) + .45 * step(y, .07 - rim);
        seen = .7 + .5 * edge + rib + heart;
      } else if (e.y < .1) {
        float d = -e.y;
        for (int k = 0; k < 4; k++) {  // the arms
          float n = float(k), end = 1.7 + .5 * fract(seed * 31. + n * .37), m = (n - 1.5) * .17 * w * (1. + .35 * d / end) + sin(d * 2.3 - beat * 6.2832 + n * 1.3) * .16 * min(1., d), half_ = .15 * (1. - d / end) * (.75 + .25 * sin(d * 13. + n * 2.)), s = abs(e.x - m);
          if (d < end && s < half_ && light < 0.) light = .34 + .4 * s / half_, seen = .95 - .6 * d / end;
        }
        for (int k = 0; k < 9 && light < 0.; k++) {  // the threads
          float n = float(k), a = (n + .5) / 9. * 2. - 1., from = w * sin(a * 1.45), end = 3.1 * (.6 + .4 * fract(seed * 17. + n * .618)), m = from * (1. - .16 * min(1.5, d)) + sin(d * 2.3 - beat * 6.2832 + n * .4) * (.13 + .05 * abs(a)) * min(1., d);
          if (d < end && abs(e.x - m) < max(.013, length(v_at - u_eye) * .0014 / size)) light = .5 - .3 * d / end, seen = 1.1 * (1. - d / end);
        }
      }
      b = dots(gl_FragCoord.xy / 2.);
      if (light < 0. || seen < b) discard;
      vec3 hue = fract(seed * 77.) < .4 ? vec3(.56, .46, 1.) : fract(seed * 77.) < .75 ? vec3(.26, .82, .88) : vec3(1., .5, .76);
      float step_ = floor(light * 5. + b * .75) / 5.;
      c = mix(hue * (.3 + step_), vec3(1., .98, 1.), smoothstep(.55, 1.1, step_)), glow = c, shine = .55;
    } else if (what > 8) discard;
    else {  // coral and weed: branches, and stones: lumps. Both are balls with a ragged edge
      vec3 way = normalize(v_at - u_eye), n = vec3(0, 0, 1);
      float near = 1e9;
      for (int k = 0; k < 3; k++) {
        float a = seed * 40. + float(k) * 2.2, r = (k == 0 ? .24 : .16) * size;
        vec3 m = v_foot + (k == 0 ? vec3(0, 0, what == 2 ? .04 : .12) : vec3(cos(a) * .2, sin(a) * .2, what == 2 ? .03 : .1)) * size, to = u_eye - m;
        float B = dot(to, way), off = dot(to, to) - B * B;
        vec3 brush = floor((to - way * B + m) * 18.) / 18.;
        r *= what == 2 ? .85 + .3 * noise3(brush * 5.) : .62 + .62 * noise3(brush * 13.);
        float h = r * r - off;
        if (h > 0. && -B - sqrt(h) < near) near = -B - sqrt(h), n = (to + way * near) / r;
      }
      if (near > 1e8) discard;
      at = u_eye + way * near;
      float light = dot(n, normalize(vec3(-.45, .5, .75))) * .5 + .5;
      c = what == 2 ? ROCKS[clamp(int(floor(light * 4.4 + (b - .5) * .6)), 0, 5)] : mix(CORAL[clamp(int(floor(light * 3.6 + (b - .5) * .8)), 0, 3)], KELP[clamp(int(floor(light * 3.6 + (b - .5) * .8)), 0, 3)], step(.4, fract(seed * 13.)));
    }
    if (v_kind.z > .5) c = vec3(.09, .15, .17) + dot(c, vec3(.3, .59, .11)) * vec3(.4, .5, .52);`,
  horizon: '',
  sky: `// No sky: water, lighter towards the surface far above, with shafts of light in it. Towers with lit windows fade into it all round.
  void main() {
    vec3 w = normalize(v_way);
    float b = dots(gl_FragCoord.xy / 2.), up = max(0., w.z), round = atan(w.y, w.x), sun = sunlit();
    vec3 c = mix(u_sky, u_high, floor(pow(up, .8) * 10. + b) / 10.);
    if (sun > .02) {
      vec2 lean = w.xy / (w.z + .75);
      float ray = noise(vec2(atan(lean.y + .35, lean.x - .3) * 7., u_on.w * .07)) * .7 + noise(vec2(atan(lean.y + .35, lean.x - .3) * 17., 9. - u_on.w * .05)) * .3;
      c += vec3(.16, .3, .25) * floor(smoothstep(.5, .8, ray) * smoothstep(.0, .3, up) * 4. + b * .9) / 4. * sun * .8;
      if (up > .35) c += vec3(.3, .42, .34) * floor(web(floor(w.xy / w.z * 34.) / 34. * 2.6) * 3. + hash(floor(w.xy / w.z * 34.)) * .8) / 3. * smoothstep(.35, .95, up) * sun;
    }
    if (w.z < .3 && w.z > -.05) for (int k = 0; k < 2; k++) {
      float many = k == 0 ? 150. : 96., spot = (round / 6.28319 + .5) * many, n = floor(spot), x = abs(fract(spot) - .5), luck = hash(vec2(n, 7. + float(k))), town = smoothstep(.5, .72, noise(normalize(w.xy) * 2.3 + (k == 0 ? 9. : 40.)));
      float tall = town * (.035 + .15 * luck * luck) * (k == 0 ? .8 : 1.), part = w.z / max(tall, .001), half_ = part < .5 ? .42 : part < .76 ? .3 : part < .9 ? .17 : .04;
      if (part > 1. || x > half_ || town < .05) continue;
      vec2 cell = vec2(floor(fract(spot) * (k == 0 ? 8. : 11.)), floor(w.z * (k == 0 ? 170. : 130.)));
      float fade = k == 0 ? .3 : .5, lit = step(.62, hash(cell + n * 13.)) * step(x, half_ - .06) * step(part, .88);
      c = mix(c, u_sky * .5, fade * smoothstep(-.03, .015, w.z));
      if (lit > 0. && fract(spot * (k == 0 ? 8. : 11.)) < .6) c = mix(c, vec3(1., .78, .42), fade * (.45 + .35 * u_on.x));
    }
    // The glowing tide hangs in the water too, as curtains of light that fold and drift, in blocks like all the rest of it.
    if (u_more < -.01 && w.z > -.08) {
      float turn = (floor((round / 6.28319 + .5) * 540.) + .5) / 540. * 6.28319 - 3.14159, high = floor(w.z * 86.) / 86., light = 0.;
      vec2 dir = vec2(cos(turn), sin(turn));
      for (int k = 0; k < 2; k++) {
        float n = float(k), fold = noise(dir * (2.6 + n * 1.7) + vec2(u_on.w * .035, n * 17.)), foot = .03 + .16 * noise(dir * 2. + 40. + n * 9.) + .035 * sin(fold * 40.), up_ = (high - foot) / (.2 + .3 * noise(dir * 9. + n * 5.));
        float sheet = smoothstep(.34, .0, abs(fold - .5)) * (.45 + .75 * noise(dir * 46. + vec2(0., u_on.w * .25)));
        light += sheet * smoothstep(-.09, .0, up_) * pow(max(0., 1. - up_), 1.8) * (k == 0 ? 1. : .6);
      }
      float cell = hash(vec2(turn * 97., high * 311.)), step_ = min(1., floor(light * 5. + cell * .9) / 5.);
      c = mix(c, mix(vec3(.05, .24, .52), vec3(.2, .62, .92), step_), -u_more * min(1., step_ * 1.1) * .72);
    }
    // A whale, far off, that takes minutes to go by.
    vec2 q = vec2(mod(round - u_on.w * .011 + 1.1, 6.28319) - 3.14159, w.z - .3 - .02 * sin(u_on.w * .2)) * vec2(5.2, 7.);
    if (abs(q.x) < 1.35 && abs(q.y) < .5) {
      float beat = sin(u_on.w * .9 + q.x * 1.6), tail = smoothstep(.1, -1.2, q.x), nose = max(0., q.x - .35) / .65, y = q.y - tail * (.05 + .07 * beat);
      float thick = .19 * smoothstep(-1.15, .3, q.x) * sqrt(max(0., 1. - nose * nose)) + (q.x > -1.15 && q.x < .2 ? .018 : 0.);
      float fluke = q.x < -1. ? .24 * smoothstep(-.98, -1.18, q.x) * step(-1.3 + .5 * abs(y), q.x) : 0., fin = q.x > .02 - y * .1 && q.x < .42 + y * .3 && y > -.4 + (.42 - q.x) * .2 ? 1. : 0.;
      if (abs(y) < max(thick, fluke) || y < 0. && fin > 0. && q.x < .42 + (y + .1) * .9 && q.x > .2 + (y + .1) * .9) c = mix(c, u_sky * (y < -.35 * thick - .02 && q.x > -.5 && y > -thick ? .82 + .1 * step(.5, fract(y * 34.)) : .5), .5);
    }
    o = vec4(behind(c), 1);
  }`,
  // `u_more` is above 0 for jellyfish, see `plant`, and below for the glowing tide: waves of blue light that roll over all that's down here, and a glow round the train where it stirs the water.
  over: `vec3 over(vec3 c, vec3 p, float open) {
    float far = distance(p, u_eye), much = open * sunlit() * (1. - smoothstep(9., 22., far));
    if (u_more < -.01 && open > .5) {
      vec3 g = blocks(p, far);
      float cell = hash(g.xy * 7.3 + g.z * 41.7), back = fract(u_on.w * .11 - dot(g.xy, vec2(.8, .6)) * .075 - noise(g.xy * .23) * .55), rough = noise(g.xy * 1.7 + g.z);
      float light = back < .006 + .022 * rough ? 1. : .8 * pow(max(0., 1. - back / .6), 2.) * (.3 + .9 * rough), stir = .5 * smoothstep(1.4, 2.2, far) * smoothstep(4.6, 2.6, far) * noise(g.xy * 3. + u_on.w * .6);
      float step_ = min(1., floor((light + stir) * 5. + cell * .9) / 5.), near = -u_more * smoothstep(1., 1.7, far);  // not on what's right in front of your eyes
      c = mix(c, mix(vec3(.05, .24, .55), vec3(.36, .78, .96), step_ * step_), near * min(1., step_ * 1.15) * .76);
      if (fract(cell * 57. + .13 * floor(u_on.w * 3. + cell * 9.)) < .004 + .018 * light) c = mix(c, vec3(.75, .95, 1.), near * .85);  // what glitters
    }
    if (much < .01) return c;
    vec3 g = blocks(p, far);
    return c + (c * .45 + vec3(.05, .1, .085)) * floor(web(g.xy + g.z * vec2(.35, .2)) * 3. + hash(g.xy * 7.3 + g.z * 41.7) * .9) / 3. * much;
  }`,
  pane: `vec4 pane(vec3 p, vec3 n, vec2 uv, float kind, float side) {
    vec3 to = normalize(u_eye - p);
    float face = abs(dot(n, to)), rim = pow(1. - face, 3.), b = dots(gl_FragCoord.xy / 2.), a = .02 + floor(rim * 4. + b * .9) / 4. * .17;
    vec3 c = mix(u_sky, u_high, .7) * 1.15 * a;
    float along = fract(uv.y / 8.) * 8., line = kind < .5 ? step(abs(along - 5.62), .07) * .3 + step(abs(along - 5.86), .025) * .22 : step(abs(fract(uv.y * .5) - .5), .02) * .2;  // light lies along the glass in thin lines
    return vec4(c + (u_high * .7 + vec3(.12, .16, .15) * (.4 + u_on.x)) * line * (side > 0. ? 1. : .5), a * .75);
  }`,
  glass() {},  // railway.js puts the panes in as it lays the line
  colours: {clear: [[.055, .255, .275], [.17, .56, .52]], grey: [[.05, .19, .215], [.055, .21, .23]], fog: [[.17, .29, .26], [.19, .33, .29]]},
  haze: {still: .026, rain: 0, snow: 0, fog: .055},
  murk: ({kind, asked}) => ({thick: kind !== 'off' && asked === 'fog' ? 1 : 0, gloomy: kind !== 'off' && ['cloudy', 'storm'].includes(asked), more: kind === 'off' ? 0 : {meteors: .8, meteorstorm: -1}[asked] ?? 0}),
  edge: (pond, low) => [low / 16, -9],
  tufts: {greens: [['#12332f', '#1c4a41', '#2f6b55'], ['#15302f', '#1f4644', '#336560'], ['#2b2c3a', '#473d4b', '#6d5560']], tips: [null, null, null, null, null, null, '#8fb7a4', null]},
  stone: null,  // sunken.js puts some further off, clear of the tube
  poles: false,
  // What's in the water, see air.js: specks that hardly move, bubbles that rise, flakes that sink, a current, and what glows by itself.
  falls({kind, asked}) {
    const specks = {much: .16, speed: .05, long: 0, ink: [.62, .84, .78, .55], near: 2};
    if (kind === 'off') return {...specks, much: 0};
    return {rain: {much: .7, speed: -1.5, long: 0, ink: [.72, .97, .92, .8], near: 1.3}, storm: {much: .8, speed: -.5, long: .12, ink: [.66, .9, .86, .5], near: 1.3}, snow: {much: 1, speed: .32, long: 0, ink: [.86, .97, .93, .9], near: 1.2}, meteors: {much: .1, speed: -.12, long: 0, ink: [.84, .66, 1, .95], near: 1.6}, meteorstorm: {much: .9, speed: -.04, long: 0, ink: [.45, .86, 1, 1], near: 1.2}}[asked] ?? specks;
  },
  plants: {
    ...Object.fromEntries([.62, .85, 1.1, 1.4].map((size, n) => [`atl-kelp-${n}`, {size, what: 0, reach: [.62, 2.3], shadow: [.25, .3]}])),
    ...Object.fromEntries(['coral-0', 'coral-1', 'coral-2', 'coral-3', 'coral-4', 'weed'].map(name => [`atl-${name}`, {size: 1, what: 1, reach: [.6, .6], shadow: [.2, .1]}])),
    ...Object.fromEntries([1.2, 1.7, 2.2].map((size, n) => [`atl-rock-${n}`, {size, what: 2, reach: [.6, .56], shadow: [.3, .2]}])),
    ...Object.fromEntries([0, 1].map(n => [`atl-vent-${n}`, {size: 1.3, what: 4, reach: [.7, 2.4], shadow: [.3, .1]}])),
    ...Object.fromEntries(['temple', 'colossus', 'wreck', 'ribs'].map(name => [`atl-${name}`, {size: .01, what: 9, reach: [.1, .1], shadow: [1, .5]}])),  // sunken.js builds these
  },
  // The floors of the cities as they are on the map: plain and dark, with one line of brass round them.
  streets(c, land) {
    for (const {key, x, y, r} of cities(land)) {
      const [pave, , curb] = paint.paving[+(key === null || land.awake.has(key))], disc = r => { c.beginPath(), c.arc(x, y, r, 0, 7), c.fill(); };
      c.fillStyle = css(rgb(curb)), disc(r - .3), c.fillStyle = css(rgb(pave)), disc(r - .52);
    }
  },
  railway, platform, mouth, stand, cabin,
};

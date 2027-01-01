// How the desert looks from a train. See the head of ../meadow/train.js for what each of these is. Dunes with a pale side and a shaded one, red rock in
// level bands, palms, acacias and cacti, tumbleweed that rolls, and a cab of brass and teak with a cloth against the sun.
import {rng} from '../../ground.js';
import {SIDE, behind, posts} from '../../monorail.js';
import {dice} from '../../traffic.js';
import meadow, {list, water} from '../meadow/train.js';
import {AIR, MOUTH, PLATFORM, gate, platform as station} from './coaches.js';
import {some} from '../../some.js';

// ---------- the ground ----------

// What kind of ground it is is in how lush it's said to be, see land.js: salt, stony, sand, packed earth, grass and the water of a spring.
const LAND = `float kind = v_is.y + (tuft - .5) * .4 + (broad - .5) * .4 + (b - .5) * .2, sun = dot(n, normalize(vec3(-.6, .6, .5)));
    if (kind > 4.2) c = mix(WATER[1 + int(b + noise(p * 3. + u_on.w * .3) > 1.1)], vec3(.72, .87, .83), step(.8, noise(p * vec2(5., 9.) + u_on.w * .4)) * .4);
    else if (kind > 2.3) c = OASIS[clamp(int(floor(clump * 3. + b * .5 - .25)), 0, 3)];
    else if (kind > .95) c = SOIL[clamp(int(floor(clump * 1.4 + sun * 2. + b * .3 - .6)), 0, 2)];
    else if (kind > -.85) c = DUNE[clamp(int(floor(sun * 9.6 - .9 + (broad - .5) * .8 + (b - .5) * .2)), 0, 6)];  // the side that faces the sun is pale
    else if (kind > -2.3) c = STONES[clamp(int(floor(clump * 1.5 + sun * 3.4 + (b - .5) * .3 - .4)), 0, 4)];
    else c = PAN[abs(noise(p * 2.6) - .5) < .025 ? 1 : 2];
    // Where it's steep the rock shows, in its bands.
    if (steep + (clump - .5) * .16 > .34) c = MESA[clamp(int(floor(mod(v_at.z * 4. + noise(p * .8) * 1.4, 4.) * .6 + sun * 2.6 + .8)), 0, 6)];
    // Far off, over flat ground, the air shimmers like water.
    if (far > 12. && steep < .03 && kind < 1. && u_on.x < .35 && noise(vec2(p.x * .2, p.y * 1.9 + u_on.w * .5)) > .72 - smoothstep(12., 30., far) * .14) c = mix(c, mix(u_sky, u_high, .3), .42);`;

// The sides of a cutting: sand that has slid, and the ledges of rock in it.
const BANK = `vec3 q = floor(v_at * 20.) / 20.;
    float clump = noise3(q * 4.), blade = noise3(q * vec3(13., 13., 5.));
    c = DUNE[clump + blade * .3 > .88 ? 2 : 3];
    if (fract(v_at.z * 7. + noise3(q * 1.5) * .8) < .17) c *= .84;
    if (snowy(v_at.xy * .9, u_on.z * 1.5 - .2)) c = mix(c, SNOW, .8);`;

// Mesas and the mountains over the tunnels are red rock in level layers with sand on what's flat. Pyramids, sort 3, are courses of blocks.
const ROCK = `float band = mod(floor(p.z * 3.2 + big * 1.2), 6.);
    if (sort == 4) {  // a dune: a pale back up to a bright crest, and the slip face in shadow. Smooth, with nothing on it.
      float lit = dot(normalize(v_data.yzw), normalize(vec3(-.6, .6, .5)));
      c = DUNE[clamp(int(floor(2.6 + lit * 4.2 + (b - .5) * .25)), 0, 6)];
      if (v_data.x > .9 && lit > .5) c = DUNE[6];
    } else if (sort == 3) {
      float row = floor(p.z * 8.), at = floor((p.x + p.y) * 3.5 + mod(row, 2.) * .5);
      c = STONES[clamp(int(floor(light * 4.2 + hash(vec2(at, row)) - .2)), 0, 4)] * (fract(p.z * 8.) < .18 ? .8 : 1.) * vec3(1.16, 1.06, .9);
    } else {  // by the face's own slope alone: the grain and cracks of a meadow's mountain are noise on rock that's banded already
      float sunny = dot(normalize(v_data.yzw), normalize(vec3(-.6, .6, .45))) * .55 + .45;
      c = MESA[clamp(int(floor(sunny * 3.2 + 1.4 + (band == 0. ? .9 : band == 3. ? -.5 : 0.))), 0, 6)];
      if (v_data.w > .82) c = DUNE[clamp(int(floor(sunny * 4. + 1.4)), 2, 5)];
    }`;

// ---------- what grows ----------

// A ray from \`o\` along \`d\` into a rod with round ends from \`a\` to \`b\`, \`r\` thick: how far off, or far beyond everything.
const ROD = `float rod(vec3 o, vec3 d, vec3 a, vec3 b, float r) {
  vec3 ba = b - a, oa = o - a;
  float baba = dot(ba, ba), bard = dot(ba, d), baoa = dot(ba, oa), A = baba - bard * bard, B = baba * dot(d, oa) - baoa * bard, C = baba * dot(oa, oa) - baoa * baoa - r * r * baba, h = B * B - A * C;
  if (h < 0.) return 1e9;
  float t = (-B - sqrt(h)) / A, y = baoa + t * bard;
  if (y > 0. && y < baba) return t;
  vec3 oc = y <= 0. ? oa : o - b;
  B = dot(d, oc), h = B * B - dot(oc, oc) + r * r;
  return h > 0. ? -B - sqrt(h) : 1e9;
}`;

// \`what\` it is: 1 a shrub, 2 a boulder, 3 a date palm, 4 an acacia, 5 a saguaro, 6 a tumbleweed.
const PLANT = `float size = v_data.x, seed = v_data.y, best = 1e9;
    int what = int(v_data.z + .5);
    bool trunk = false;
    vec3 way = normalize(v_at - u_eye), n = vec3(0, 0, 1), sway = vec3(sin(u_on.w * 1.1 + seed * 40.), cos(u_on.w * .9 + seed * 30.), 0) * (what == 3 || what == 4 ? .012 : 0.);
    if (what == 1 || what == 2) {
      int many = far > 20. ? 2 : 3;
      for (int k = 0; k < many; k++) {
        float a = seed * 40. + float(k) * 2.2, r = what == 2 ? k == 0 ? .22 : .14 : k == 0 ? .23 : .17;
        vec3 m = v_foot + (k == 0 ? vec3(0, 0, what == 2 ? .02 : .13) : vec3(cos(a) * .19, sin(a) * .19, what == 2 ? .02 : .09)) * size, to = u_eye - m;
        r *= size;
        vec3 brush = floor((to - way * dot(to, way) + m) * 15.) / 15.;
        if (far < 20.) r *= what == 2 ? .9 + .2 * noise3(brush * 5.) : .7 + .6 * noise3(brush * 13.);
        float B = dot(to, way), h = B * B - dot(to, to) + r * r;
        if (h > 0. && -B - sqrt(h) < best) best = -B - sqrt(h), n = (to + way * best) / r;
      }
    }
    if (what == 3) {
      // Long leaves that bow down all round, on a trunk that leans over more and more.
      float tall = 1.22 * size;
      vec2 lean = vec2(cos(seed * 40.), sin(seed * 40.)) * (.12 + .24 * fract(seed * 17.)) * size + sway.xy * 2.;
      vec3 top = u_eye - v_foot - vec3(lean, tall);
      float past = dot(top, way);
      int leaves = dot(top, top) - past * past > .66 * size * size ? 0 : far > 20. ? 7 : 14;
      for (int k = 0; k < leaves; k++) {
        bool one = leaves == 7, tip = k > 6;
        float a = seed * 40. + float(k % 7) * .8976 + .3 * sin(float(k % 7) * 5. + seed * 20.), luck = fract(seed * 7.3 + float(k % 7) * .37), slope = one ? -.45 : tip ? -.8 - luck * .7 : .4;
        vec2 out_ = vec2(cos(a), sin(a));
        vec3 e = normalize(vec3(out_, slope)), f = vec3(-out_.y, out_.x, 0), g = cross(e, f), R = (one ? vec3(.4, .11, .06) : tip ? vec3(.3, .085, .042) : vec3(.25, .1, .05)) * size;
        vec3 to = top - vec3(out_ * (one ? .36 : tip ? .5 : .21), one ? .0 : tip ? -.03 - luck * .06 : .08) * size;
        vec3 O = vec3(dot(to, e), dot(to, f), dot(to, g)) / R, D = vec3(dot(way, e), dot(way, f), dot(way, g)) / R;
        float A = dot(D, D), B = dot(O, D), rag = 1.;
        if (!one) { vec3 near = O - D * B / A; rag = (fract(near.x * 3.4 + abs(near.y) * .8) < .34 ? .66 : 1.) * (.88 + .24 * noise3(floor((v_foot + to - way * dot(to, way)) * 15.) / 15. * 7.)); }
        float h = B * B - A * (dot(O, O) - rag * rag), t = (-B - sqrt(max(h, 0.))) / A;
        if (h > 0. && t < best) { vec3 m = (O + D * t) / R; best = t, n = normalize(e * m.x + f * m.y + g * m.z); }
      }
      for (int k = 0; k < 3; k++) {
        float low = float(k) / 3., high = low + 1. / 3.;
        vec3 a = v_foot + vec3(lean * low * low, tall * low), c_ = v_foot + vec3(lean * high * high, tall * high);
        float t = rod(u_eye, way, a, c_, (.065 - .01 * float(k)) * size);
        if (t < best) { vec3 hit = u_eye + way * t; best = t, trunk = true, n = normalize(hit - mix(a, c_, clamp(dot(hit - a, c_ - a) / dot(c_ - a, c_ - a), 0., 1.))); }
      }
    }
    if (what == 4) {
      // A trunk that forks low down, and a few flat crowns over it.
      vec3 fork = v_foot + vec3(0, 0, .42 * size);
      float t = rod(u_eye, way, v_foot, fork, .055 * size);
      if (t < best) best = t, trunk = true, n = -way;
      for (int k = 0; k < 4; k++) {
        float a = seed * 40. + float(k) * 1.62, off = k == 3 ? 0. : .34, up = k == 3 ? 1.06 : .83 + .12 * fract(seed * 5.3 + float(k) * .41);
        vec3 m = v_foot + vec3(cos(a) * off, sin(a) * off, up) * size + sway, to = u_eye - m, R = vec3(.36, .36, .11) * size, O = to / R, D = way / R;
        t = rod(u_eye, way, fork, m - vec3(0, 0, .05 * size), .024 * size);
        if (t < best) best = t, trunk = true, n = -way;
        float A = dot(D, D), B = dot(O, D), near_ = dot(O - D * B / A, O - D * B / A), rag = 1.;
        if (near_ < 1.25 && far < 22.) rag = .72 + .46 * noise3(floor((v_foot + to - way * dot(to, way)) * 16.) / 16. * 9.);
        float h = B * B - A * (dot(O, O) - rag * rag);
        t = (-B - sqrt(max(h, 0.))) / A;
        if (h > 0. && t < best) { vec3 s = (O + D * t) / R; best = t, trunk = false, n = normalize(s); }
      }
    }
    if (what == 5) {
      float a = seed * 40.;
      vec3 side = vec3(cos(a), sin(a), 0) * size, up = vec3(0, 0, size);
      for (int k = 0; k < 5; k++) {
        vec3 from = v_foot, to = v_foot + up * (.82 + .3 * fract(seed * 9.));
        float r = .085;
        if (k == 1) from = v_foot + up * .38, to = from + side * .22, r = .055;
        else if (k == 2) from = v_foot + up * .38 + side * .22, to = from + up * .34, r = .056;
        else if (k == 3) from = v_foot + up * .54, to = from - side * .2, r = .05;
        else if (k == 4) from = v_foot + up * .54 - side * .2, to = from + up * .24, r = .05;
        float t = rod(u_eye, way, from, to, r * size);
        if (t < best) { vec3 hit = u_eye + way * t; best = t, n = normalize(hit - mix(from, to, clamp(dot(hit - from, to - from) / dot(to - from, to - from), 0., 1.))); }
      }
    }
    if (what == 6) {
      // A ball of dry twigs that blows along, hopping, and comes round again.
      vec2 along = vec2(cos(seed * 21.), sin(seed * 21.));
      float roll = mod(u_on.w * .7 + seed * 9., 4.4) - 2.2, r = .15 * size;
      vec3 m = v_foot + vec3(along * roll, r * .85 + abs(sin(u_on.w * 3.3 + seed * 7.)) * .09), to = u_eye - m;
      float B = dot(to, way), h = B * B - dot(to, to) + r * r;
      if (h > 0.) for (int k = 0; k < 2 && best > 1e8; k++) {
        float t = -B + (k == 0 ? -1. : 1.) * sqrt(h);
        vec3 q = floor((u_eye + way * t - m) * 26.) / 26.;
        if (abs(noise3(q * 17. + vec3(roll * 6., seed * 30., 0)) - .5) < .13) best = t, n = (u_eye + way * t - m) / r;
      }
    }
    if (best > 1e8) discard;
    at = u_eye + way * best;
    vec3 q = floor(at * 18. + .001) / 18.;
    float clump = noise3(q * 5.5 + seed * 9.), b = mix(.5, hash(q.xy * 18. + q.z * 311.), smoothstep(24., 5., far)), high = (at.z - v_foot.z) / size;
    n = normalize(n + (vec3(clump, noise3(q * 5.5 + 31.), noise3(q * 5.5 + 57.)) - .5) * (trunk || what == 5 ? .25 : .9));
    float light = dot(n, normalize(vec3(-.55, .62, .6))) * .5 + .5, rim = dot(n, -way);
    if (trunk && what == 3) c = mix(vec3(.3, .19, .14), vec3(.72, .51, .34), floor(light * 3. + b * .8) / 3.) * (mod(floor(at.z * 18. + .001), 3.) < 1. ? .76 : 1.);  // in rings
    else if (trunk) c = mix(vec3(.21, .13, .11), vec3(.55, .36, .25), floor(light * 3. + b * .8) / 3.);
    else if (what == 2) c = MESA[clamp(int(floor(light * 5. + (b - .5) * .7 + .2)), 0, 6)];
    else if (what == 5) {
      c = SPINE[clamp(int(floor(light * 3.6 + (b - .5) * .6)), 0, 3)];
      if (fract(atan(n.y, n.x) * 2.7) < .26) c *= .82;  // its ribs
      if (speck3(at) > .9) c = vec3(.84, .8, .56);
    } else if (what == 6) c = mix(vec3(.4, .27, .16), vec3(.82, .64, .38), floor(light * 3. + b * .9) / 3.);
    else {
      light = light * .82 + (clump - .5) * .5 + (what == 3 ? smoothstep(.85, 1.35, high) : what == 4 ? smoothstep(.7, 1.15, high) : smoothstep(0., .35, high)) * .24 - .05;
      int ink = clamp(int(floor(light * 5.6 + (b - .5) * .9)), 0, 5);
      c = what == 4 ? THORN[ink] : what == 1 ? SAGE[ink] : LEAF[ink] * mix(vec3(.94, .98, 1.), vec3(1.16, 1.04, .84), fract(seed * 13.7));
      if (rim < .12) c *= .62;
    }
    if (v_kind.z > .5) c = vec3(.133, .129, .184) + dot(c, vec3(.3, .59, .11)) * vec3(.56, .56, .6);
    if (!trunk && n.z * .7 + clump * .5 > 1.42 - u_on.z * .7) c = mix(vec3(.62, .7, .84), SNOW, step(.45, light));`;

const PLANTS = {
  'dz-palm-0': {size: 1.15, what: 3, reach: [1.15, 1.65], shadow: [.5, 1.2]},
  'dz-palm-1': {size: 1.02, what: 3, reach: [1.15, 1.65], shadow: [.5, 1.2]},
  'dz-palm-2': {size: .84, what: 3, reach: [1.15, 1.65], shadow: [.45, 1]},
  'dz-acacia-0': {size: 1.05, what: 4, reach: [.85, 1.3], shadow: [.7, .9]},
  'dz-acacia-1': {size: .8, what: 4, reach: [.85, 1.3], shadow: [.55, .7]},
  'dz-cactus': {size: .9, what: 5, reach: [.45, 1.25], shadow: [.22, .9]},
  'dz-agave': {size: .9, what: 1, reach: [.5, .5], shadow: [.25, .2]},
  'dz-shrub': {size: 1, what: 1, reach: [.5, .5], shadow: [.3, .2]},
  'dz-boulder-0': {size: 1.2, what: 2, reach: [.56, .56], shadow: [.34, .2]},
  'dz-boulder-1': {size: .85, what: 2, reach: [.56, .56], shadow: [.25, .16]},
};
const WEED = {what: 6, reach: [2.45, .55]};

// ---------- the sky ----------

// Its own: a warm band low down that goes up into deep blue, a great many stars with the milky way across them, and far mesas and dunes all round.
// It has `v_way` and `u_air` (how much cloud, how grey, and how far it has blown) as every sky does, and writes `o`.
const SKY = `float puffs(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
void main() {
  vec3 w = normalize(v_way);
  float b = dots(gl_FragCoord.xy / 2.), up = max(0., w.z), night = smoothstep(.45, .9, u_on.x), murk = smoothstep(.012, .07, u_fog), dark = night * (1. - u_air.x * .8) * (1. - murk), round = atan(w.y, w.x);
  // In blown sand the low sky is the very colour that what's far off fades into, so nothing stands out of it as a ghost, and
  // nothing that's painted on the sky shows from further off than the land does.
  vec3 c = mix(u_sky, u_high, floor(mix(pow(up, .55), smoothstep(.2, .8, up), murk) * 11. + b) / 11.);
  if (dark > 0. && up > .02) {
    vec2 cell = floor(vec2(round * 140., w.z * 160.));
    float band = exp(-pow(dot(w, normalize(vec3(.52, .36, -.74))) * 4.2, 2.));
    if (hash(cell) > .982 - band * .03) c += dark * (.22 + .7 * hash(cell + 3.) * hash(cell + 11.)) * step(.12, hash(cell + floor(u_on.w * .8))) * vec3(1., .96, .9);
    c += dark * band * floor(noise(cell * .07) * 3.2 + b - .6) * .05 * vec3(.8, .72, 1.);
  }
  vec3 orb = normalize(vec3(-.55, .62, .42));
  float near = dot(w, orb);
  if (u_air.y < .6) {
    c += (1. - night) * (1. - u_air.y) * (1. - murk) * vec3(1., .74, .36) * floor(pow(max(0., near), 60.) * 5. + b * .7) * .07;
    if (near > .9966) c = mix(mix(vec3(1., .96, .78), vec3(.88, .9, 1.) * (noise(w.xy * 90.) > .6 ? .84 : 1.), step(.5, u_on.x)), c, max(u_air.x * .6, murk * .75));
  }
  if (u_air.x > .02 && w.z > .05) {  // a few high thin streaks, warm from the sand
    vec2 p = w.xy / (w.z + .14) * vec2(.7, 2.1) + u_air.zw;
    float thick = (puffs(floor(p * 22.) / 22.) - (.83 - u_air.x * .34)) * 9. + b * .8;
    if (thick > .8) c = mix(c, vec3(1., .82, .62) * u_tint + STAGE * (1. - u_tint), (thick > 2. ? .42 : .24) * smoothstep(.05, .2, w.z));
  }
  if (w.z < .2) {
    // Buttes and mesas far off, each with a flat top and a skirt of rubble, the side towards the sun paler.
    float k = round * 7.0028, one = floor(k), t = fract(k), luck = noise(vec2(one * 5.3 + 2.5, 9.5)), wide = .14 + .26 * noise(vec2(one * 2.7 + 8.5, 4.5));
    float off = abs(t - .5) - wide, tall = max(0., luck - .4) * .27 + step(.4, luck) * .02;
    float ridge = tall * (off <= 0. ? 1. - step(.66, noise(vec2(round * 90., 2.))) * .07 : max(0., .44 - off * 3.4));
    if (w.z < ridge) {
      float layer = mod(floor(w.z * 230. + noise(vec2(round * 30., 1.)) * 1.4), 3.);
      vec3 rock = mix(vec3(.5, .22, .24), vec3(.74, .4, .28), layer * .5) * (t - .5 < -wide * .35 ? 1.2 : 1.);
      c = mix(rock * u_tint + STAGE * (1. - u_tint), u_sky, mix(.46 + .3 * smoothstep(.05, -.02, w.z), 1., murk));
    }
    // Dunes before them, with sharp crests, and heat that makes their edge tremble by day.
    float f = fract(round * 5.5704 + noise(vec2(round * 2., 5.)) * 1.4), profile = f < .68 ? pow(f / .68, 1.7) : 1. - pow((f - .68) / .32, .62);
    float dune = .002 + profile * (.01 + .02 * noise(vec2(round * 3.1, 7.))) + sin(round * 260. + u_on.w * 3.4) * .0007 * (1. - night);
    if (w.z < dune) {
      vec3 sand = f < .68 ? vec3(.86, .62, .38) : vec3(.66, .39, .27);
      c = mix(sand * u_tint + STAGE * (1. - u_tint), u_sky, mix(.3 + .4 * smoothstep(.02, -.02, w.z), 1., murk));
    }
  }
  o = vec4(behind(c), 1);
}`;

// ---------- what stands there ----------

const rock = (mesh, at, data, sort) => mesh.quad(7, at, {uv: at.map(() => [0, 0]), data, wake: sort});  // 7 is KIND.ROCK
// A table mountain: a flat top, cliffs, a ledge and a slope of rubble, as ragged as its seed says.
function mesa({turned, detailed}, x, y, {wide, high, seed}, foot) {
  const r = rng(seed), [p, q, s] = [r() * 6.3, r() * 6.3, r() * 6.3], R = wide / 27, H = high / 14, from = detailed.mesh.i.length;
  const rough = (a, h) => .17 * Math.sin(2 * a + p) + .11 * Math.sin(5 * a + q) + .06 * Math.sin(11 * a + s) + .045 * Math.sin(17 * a + h * 9 + p);
  const rings = [[0, 1], [.56, 1.01], [.76, .98], [.8, .66], [.9, .62], [.93, .4], [1.06, .22], [1.36, -.04]], shape = {x, y, R, H, foot, rough, sort: 1};
  turned(detailed.mesh, {...shape, rings, round: wide > 40 ? 26 : 14});
  const half = detailed.mesh.i.length;
  turned(detailed.mesh, {...shape, rings: [rings[0], rings[2], rings[3], rings[7]], round: 8});
  detailed.parts.push({x, y, r: R * 1.8 + 1, levels: [{off: 0, from, many: half - from}, {off: 45, from: half, many: detailed.mesh.i.length - half}]});
}
function pyramid({detailed}, x, y, {wide, high}, foot) {
  const s = wide / 30, H = high / 11, from = detailed.mesh.i.length, l = Math.hypot(H, s), top = [x, y, foot + H];
  for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const n = [a * H / l, b * H / l, s / l], one = [x + (a - b) * s, y + (a + b) * s, foot - .05], two = [x + (a + b) * s, y + (b - a) * s, foot - .05];
    rock(detailed.mesh, [two, one, top, top], [[0, ...n], [0, ...n], [1, ...n], [1, ...n]], 3);
  }
  detailed.parts.push({x, y, r: s * 2 + 1, levels: [{off: 0, from, many: detailed.mesh.i.length - from}]});
}
// An arch that the wind has worn right through.
function arch({detailed}, x, y, {wide, high, seed}, foot) {
  const r = rng(seed), R = wide / 34, H = high / 16, way = r() * 6.3, [c, s] = [Math.cos(way), Math.sin(way)], from = detailed.mesh.i.length, STEPS = 14, ROUND = 7;
  const ring = k => {
    const t = k / STEPS * Math.PI, thick = .24 + .2 * (1 - Math.sin(t)) ** 2 + (dice(`${seed} ${k}`) - .5) * .12, out = -Math.cos(t), up = Math.sin(t);
    const mid = [x + c * out * R, y + s * out * R, foot - .1 + Math.pow(up, .72) * H], radial = [c * out, s * out, up], sideways = [-s, c, 0];
    return Array.from({length: ROUND}, (_, n) => {
      const a = n / ROUND * 2 * Math.PI, way = radial.map((v, j) => v * Math.cos(a) + sideways[j] * Math.sin(a)), l = thick * (.8 + .4 * dice(`${seed} ${k} ${n}`));
      return {at: mid.map((v, j) => v + way[j] * l), data: [(mid[2] - foot) / H, ...way]};
    });
  };
  const all = Array.from({length: STEPS + 1}, (_, k) => ring(k));
  for (let k = 0; k < STEPS; k++) for (let n = 0; n < ROUND; n++) {
    const four = [all[k][n], all[k][(n + 1) % ROUND], all[k + 1][(n + 1) % ROUND], all[k + 1][n]];
    rock(detailed.mesh, four.map(v => v.at), four.map(v => v.data), 1);
  }
  detailed.parts.push({x, y, r: R + 2, levels: [{off: 0, from, many: detailed.mesh.i.length - from}]});
}
// What's left of a temple: columns, some still with their heads, a stretch of wall, and a drum that has rolled away.
function ruins({mesh, builder, MADE}, x, y, {seed}, foot) {
  const r = rng(seed), {box} = builder(mesh, x, y, foot, r() * 6.3), PALE = [232, 196, 146], WARMER = [210, 160, 112];
  box([-26, 26], [-15, 15], [-2, 1], WARMER, MADE.SLABS);
  for (const v of [-10, 10]) for (let u = -20; u <= 20; u += 10) {
    const tall = 5 + Math.floor(r() * r() * 24);
    box([u - 2.6, u + 2.6], [v - 2.6, v + 2.6], [1, 2.4], WARMER, MADE.SLABS), box([u - 1.8, u + 1.8], [v - 1.8, v + 1.8], [2.4, tall], PALE, MADE.SLABS);
    if (tall > 18) box([u - 2.8, u + 2.8], [v - 2.8, v + 2.8], [tall, tall + 2], WARMER, MADE.SLABS);
  }
  box([-22, -6], [-13, -10], [1, 9], WARMER, MADE.BRICK), box([-22, -15], [-13, -10], [9, 14], WARMER, MADE.BRICK), box([8, 14], [-2, 2], [1, 4.6], PALE, MADE.SLABS);
}

// A dune: a crest across the wind, which blows towards +x, with a long back before it, a short steep face behind, and horns that run on downwind.
function dune({detailed: {mesh, parts}, high}, x, y, half, tall, bow) {
  const from = mesh.i.length, STEPS = 9;
  const cut = k => {
    const t = k / STEPS * 2 - 1, h = tall * Math.max(0, 1 - t * t) ** .8, u = x + bow * t * t, v = y + t * half;
    const at = (along, up) => [u + along, v, high(u + along, v) / 16 + up];
    return {back: at(-3.4 * h - .12, -.04), crest: at(0, h), face: at(1.5 * h + .12, -.04), h: h / tall};
  };
  const facet = (four, heights) => {
    const [a, b, c, d] = four, [p, q] = [[c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]];
    let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const l = (n[2] < 0 ? -1 : 1) * (Math.hypot(...n) || 1);
    n = n.map(w => w / l);
    rock(mesh, four, heights.map(h => [h, ...n]), 4);
  };
  for (let k = 0; k < STEPS; k++) {
    const [one, two] = [cut(k), cut(k + 1)];
    facet([one.back, two.back, two.crest, one.crest], [0, 0, two.h, one.h]);
    facet([one.crest, two.crest, two.face, one.face], [one.h, two.h, 0, 0]);
  }
  parts.push({x: x + bow / 2, y, r: half + tall * 4 + bow, levels: [{off: 0, from, many: mesh.i.length - from}]});
}
// Dunes on the open sand either side of the line, big ones further out, and never on the track, a town, water or rock.
function dunes(tools, map) {
  const {high} = tools, {land, rail: {line}} = map, r = rng('dunes beside the line'), near = new Set(), key = (x, y) => `${Math.floor(x / 3)},${Math.floor(y / 3)}`;
  for (const [x, y] of line) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) near.add(key(x + a * 3, y + b * 3));
  const rocks = [...land.mesas ?? [], ...land.pyramids ?? [], ...land.arches ?? [], ...land.ruins ?? []];
  const sand = (x, y) => {
    const p = land.at(x, y), green = land.field(land.green, ...p);
    return !near.has(key(x, y)) && green > -.8 && green < .9 && land.field(land.clear, ...p) > 1.5 && land.field(land.pond, ...p) < -1.2
      && rocks.every(m => Math.hypot(m.x - x, m.y - y) > m.wide / 27 + 2) && (land.oases ?? []).every(o => Math.hypot(o.x - x, o.y - y) > o.r * 1.7);
  };
  const taken = [], mid = line.length;
  for (let n = 0; n < mid; n += 14) {
    const [x0, y0] = line[n];
    for (let k = 0; k < 3; k++) {
      const a = r() * 6.29, far = 6 + r() * 20, x = x0 + Math.cos(a) * far, y = y0 + Math.sin(a) * far, big = Math.min(1, (far - 4) / 14), half = 2.2 + r() * 2 + big * 2.6, tall = .4 + r() * .35 + big * .8, bow = half * (.2 + r() * .25);
      if (taken.some(([u, v, s]) => Math.abs(u - x) < 4.5 && Math.abs(v - y) < (s + half) * .8)) continue;
      const feet = [-1, -.6, 0, .6, 1].every(t => sand(x + bow * t * t, y + t * half) && sand(x - tall * 3.4 * (1 - t * t), y + t * half) && sand(x + tall * 1.5 * (1 - t * t) + bow * t * t, y + t * half));
      if (!feet) continue;
      taken.push([x, y, half]);
      dune(tools, x, y, half, tall, bow);
    }
  }
}

// The big rocks and what was built long ago, dunes, a few camels out walking beside the line, and tumbleweed that blows across.
function stand(tools, map) {
  const {outcrops, high, sprite, plant, mesh, small, at, inside} = tools, {land, rail: {line, step}} = map, long = line.length * step;
  for (const [x, y, what] of outcrops) ({mesa, pyramid, arch, ruins})[what.kind]?.(tools, x, y, what, high(x, y) / 16);
  dunes(tools, map);
  const free = (x, y) => { const p = land.at(x, y); return land.field(land.clear, ...p) > .8 && land.field(land.pond, ...p) < -.8; };
  const r = rng('beside the line'), beside = (d, out) => { const p = at(d); return [p.x - Math.sin(p.way) * out, p.y + Math.cos(p.way) * out]; };
  for (let d = 9; d < long - 6; d += 50 + r() * 50) {
    const out = (6 + r() * 4) * (r() < .5 ? -1 : 1), many = 3 + Math.floor(r() * 3), way = r() < .5 ? 'dl' : 'dr';
    for (let k = 0; k < many; k++) {
      const [x, y] = beside(d + k * .95, out + Math.sin(k * 2.1) * .25);
      if (free(x, y) && inside(d) < 0) sprite(mesh, `dz-${k === many - 1 ? 'rider' : 'camel'}-${way}-${k & 1}`, x, y, high(x, y));
    }
  }
  for (let d = 4; d < long - 2; d += 14 + r() * 20) {
    const [x, y] = beside(d, (1.7 + r() * 2.6) * (r() < .5 ? -1 : 1));
    if (free(x, y)) plant(small, .7 + r() * .55, WEED, x, y, high(x, y) / 16);
  }
}

// ---------- the line ----------

// Warm gravel, teak sleepers and real rails laid over the bed, with tongues of sand blown across. In a tunnel the bed is as it was.
function sanded({mesh, at, inside, KIND}, {rail: {line, step}}) {
  const N = line.length, SKIP = 3, r = rng('sand on the line'), ink = (c, a = 0) => ({data: [c[0] / 255, c[1] / 255, c[2] / 255, a], up: 1});
  const across = (p, v, up) => [p.x - Math.sin(p.way) * v, p.y + Math.cos(p.way) * v, p.z + up];
  const flat = (p, q, a, b, c, d, up, colour) => mesh.quad(KIND.PLAIN, [across(p, a, up), across(p, b, up), across(q, d, up), across(q, c, up)], ink(colour));
  const BALLAST = [[118, 90, 86], [106, 80, 80], [130, 100, 92]], GRIT = [[176, 140, 124], [84, 62, 62], [200, 168, 144]], SAND = [[236, 200, 144], [246, 216, 164], [224, 182, 128]];
  let drift = 0, deep = 0, side = 1;
  for (let n = 0; n < N; n += SKIP) {
    const m = Math.min(n + SKIP, N), from = n * step, to = m * step;
    if (inside(from) >= .15 || inside(to % (N * step)) >= .15) continue;
    const p = at(from), q = at(to), mid = at((from + to) / 2), a = at((from + to) / 2 - .07), b = at((from + to) / 2 + .07);
    flat(p, q, -.5, .5, -.5, .5, -.033, BALLAST[Math.floor(r() * 3)]);
    for (let k = 0; k < 4; k++) { const v = (r() - .5) * .9, u = at(from + r() * (to - from)), w = at(from + r() * (to - from) + .05); flat(u, w, v, v + .03 + r() * .03, v, v + .03, -.031, GRIT[Math.floor(r() * 3)]); }
    flat(a, b, -.37, .37, -.37, .37, -.027, [112, 76, 56]);
    flat(a, mid, -.37, -.33, -.37, -.33, -.026, [86, 56, 46]), flat(a, mid, .33, .37, .33, .37, -.026, [86, 56, 46]);
    if (!drift && r() < .06) drift = 3 + Math.floor(r() * 9), deep = drift, side = r() < .5 ? -1 : 1;
    if (drift) {
      const reach = k => Math.sin(Math.max(0, Math.min(1, k / deep)) * Math.PI) * (.5 + .34 * Math.sin(k * 1.7)), one = .52 - reach(deep - drift), two = .52 - reach(deep - drift + 1);
      flat(p, q, one * side, .52 * side, two * side, .52 * side, -.021, SAND[drift % 3]), drift--;
    }
    for (const v of [-.2, .2]) {
      flat(p, q, v - .027, v + .027, v - .027, v + .027, -.004, [226, 214, 196]);
      for (const s of [-1, 1]) mesh.quad(KIND.PLAIN, [across(p, v + s * .027, -.033), across(q, v + s * .027, -.033), across(q, v + s * .027, -.004), across(p, v + s * .027, -.004)], ink([124, 76, 56]));
    }
  }
}
// What a hanging train hangs from: a rail of copper under a deck of sandstone, on piers with a band of tiles.
const BEAM = 21, COPPER = [198, 120, 78], STONE = [222, 174, 120], TILE = [46, 152, 150];
function beam({mesh, KIND, MADE, builder, at, high, shady}, {land, rail}) {
  const {line, step} = rail, N = line.length, SKIP = 3, bored = n => land.bored[(n % N + N) % N];
  const spot = (p, v, h) => [p.x - Math.sin(p.way) * v / 16, p.y + Math.cos(p.way) * v / 16, p.z + h / 16];
  const part = (p, q, shape, ink) => shape.forEach(([v, h], k) => {
    const [w, g] = shape[(k + 1) % shape.length], flat = h === g, top = flat && v > w, light = top ? 1.08 : flat ? .6 : .88;
    mesh.quad(KIND.PLAIN, [spot(p, v, h), spot(q, v, h), spot(q, w, g), spot(p, w, g)], {data: [...ink.map(c => Math.min(1, c / 255 * light)), 0], up: +top});
  });
  for (let n = 0; n < N; n += SKIP) {
    const m = Math.min(n + SKIP, N), p = at(n * step), q = at(m * step);
    part(p, q, [[-1.4, BEAM], [1.4, BEAM], [1.4, BEAM + 1.3], [-1.4, BEAM + 1.3]], COPPER);
    if (bored(n) || bored(m)) continue;
    part(p, q, [[-3.6, BEAM + 1.3], [3.6, BEAM + 1.3], [3.6, BEAM + 3.2], [-3.6, BEAM + 3.2]], STONE);
    for (const s of [-1, 1]) part(p, q, [[s * 3.6 - .4, BEAM + 3.2], [s * 3.6 + .4, BEAM + 3.2], [s * 3.6 + .4, BEAM + 4.4], [s * 3.6 - .4, BEAM + 4.4]], COPPER);
  }
  for (const d of posts(rail)) {
    const {x, y, z, way} = at(d), turn = behind(way), [c, s] = [Math.cos(turn), Math.sin(turn)], foot = [x - s * SIDE / 16, y + c * SIDE / 16];
    const deep = Math.max(0, (z - high(...foot) / 16) * 16) + (land.field(land.pond, ...land.at(...foot)) > -.4 ? land.sunk : 0) + 3, {box} = builder(mesh, x, y, z, turn), at_ = (w, lo, hi, ink, made) => box([-w, w], [SIDE - w, SIDE + w], [lo, hi], ink, made);
    at_(2, -deep, 3 - deep, STONE.map(v => v * .72), MADE.SLABS), at_(1.2, 3 - deep, BEAM + 3, STONE, MADE.SLABS), at_(1.5, 8, 9.4, TILE, MADE.SLABS), at_(1.7, BEAM + 3, BEAM + 4.4, STONE, MADE.SLABS);
    at_(.9, BEAM + 4.4, BEAM + 5.8, COPPER, MADE.METAL);
    box([-.8, .8], [-3.6, SIDE], [BEAM + 3.2, BEAM + 4.4], STONE, MADE.SLABS);
    shady.push([...foot, .14, 1.3]);
  }
}
const SANDSTONE = [[.82, .6, .42], [.92, .7, .49], [.97, .83, .6]];  // of a viaduct: its stones, those round an arch, and its coping
function railway(tools, map) {
  tools.railway(SANDSTONE);  // the bed, the banks and the stone viaducts: with trains that hang, only the bed by the tunnels
  map.hung ? beam(tools, map) : sanded(tools, map);
}

// A station is the map's own, cube for cube. One that's up with a hanging train stands on piers.
function platform({mesh, carved, builder, MADE}, {x, y, z, way, side}, map) {
  const [c, s] = [Math.cos(way), Math.sin(way)], {box} = builder(mesh, x, y, z, way), STONES = [204, 150, 100];
  carved(mesh, PLATFORM, station(side), (u, v, h) => [x + (u * c - v * s) / 16, y + (u * s + v * c) / 16, z + h / 16]);
  box([-29, 29], [-6.5, 6.5], [-3, 0], STONES, MADE.SLABS);
  if (!map.hung) return;
  for (const u of [-23, -9, 9, 23]) box([u - 1.6, u + 1.6], [-2.4, 2.4], [-AIR - 40, -3], STONES, MADE.BRICK), box([u - 2.4, u + 2.4], [-3, 3], [-6, -3], STONE, MADE.SLABS);
  box([-3.4, 3.4], [-3, 3], [-AIR - 40, -3], STONE, MADE.BRICK);
  for (const v of [-3.08, 3.08]) box([-1.6, 1.6], [v - .1, v + .1], [-10, -5], [255, 214, 132], MADE.GLASS, {whole: true});
}
// The end of a tunnel: the same gate of sandstone as on the map.
function mouth({mesh, carved, up: lift}, {x, y, z, way}) {
  const up = Math.round(lift * 16), wall = 9 + up, portal = gate(up), [c, s] = [Math.cos(way), Math.sin(way)], base = z - lift - .06;
  carved(mesh, [MOUTH[0], MOUTH[1], MOUTH[2] + up], (u, v, w) => u < 7 || (w < wall ? Math.abs(v) < 5.8 : v * v + (w - wall) ** 2 < 34) ? null : portal(u, v, w),
    (u, v, w) => [x + ((u / 16 - .55) * c - v / 16 * s), y + ((u / 16 - .55) * s + v / 16 * c), base + w / 16]);
}

// A post of wood with an arm that a brass lantern hangs from, and from far off the city's own.
function lanterns({detailed: {mesh, parts}, builder, sprite, MADE, KIND}, all) {
  const from = mesh.i.length, WOOD = [120, 80, 52], BRASS = [214, 164, 74];
  for (const [x, y, z, wake, way] of all) {
    const {box} = builder(mesh, x, y, z / 16, way, wake);
    box([-.9, .9], [-.9, .9], [-1, 1.4], [188, 134, 92], MADE.SLABS), box([-.45, .45], [-.45, .45], [1.4, 19], WOOD, MADE.WOOD), box([-.45, 4.4], [-.35, .35], [17.6, 18.4], WOOD, MADE.WOOD);
    box([3.2, 4], [-.18, .18], [15.6, 17.6], [70, 50, 40], MADE.METAL), box([2.4, 4.8], [-1.2, 1.2], [15, 15.8], BRASS, MADE.METAL);
    box([2.7, 4.5], [-.9, .9], [11.8, 15], [255, 206, 124], MADE.GLASS, {whole: true}), box([2.5, 4.7], [-1.1, 1.1], [11, 11.8], BRASS, MADE.METAL);
  }
  const half = mesh.i.length, [l, r, t, b] = [[Math.min, 0], [Math.max, 0], [Math.min, 1], [Math.max, 1]].map(([f, k]) => f(...all.map(o => o[k])));
  for (const [x, y, z, wake] of all) sprite(mesh, 'dz-lantern', x, y, z, {wake, data: [1, 0, 0, 0]});
  parts.push({x: (l + r) / 2, y: (t + b) / 2, r: Math.hypot(r - l, b - t) / 2 + 1, levels: [{off: 0, from, many: half - from}, {off: 28, from: half, many: mesh.i.length - half}]});
}

// ---------- the cab ----------

const GLASS_AT = z => 1.33 - (z + .36) / .83 * .33;  // how far ahead the windscreen is at this height
// Teak and brass for the old express, and white with copper for the sleek one: the same room, with a striped cloth against the sun, a cactus on the
// shelf, and the desert's dust on the glass wherever the wipers don't reach.
function room(s, {SILL, TOP, BACK, POST, hung, things, extinguisher}) {
  const both = f => { f(1), f(-1); };
  const [WALL, PANEL, DARK, METAL, BRIGHT, ROOF, FLOOR] = hung ? ['#8c92ac', '#737894', '#4a4c66', '#2c56ac', '#f0c870', '#9aa0b8', '#383a52'] : ['#8a5a38', '#704429', '#4a2c1e', '#c9973f', '#f0c870', '#9a6a44', '#3c251c'];
  s.box([1.28, -1, -.4], [1.4, 1, -.345], WALL), s.box([1.27, -.95, -.347], [1.31, .95, -.336], METAL);
  both(k => {
    const at = (x, y, z) => [x, k * y, z];
    s.block([at(1.34, .9, -.42), at(1.34, 1.04, -.42), at(.99, 1.04, -.42), at(1.1, .925, -.42)], [at(1.02, .86, .5), at(1.02, 1.04, .5), at(.7, 1.04, .5), at(.79, .9, .5)], WALL);
    s.block([at(1.09, .915, -.4), at(1.1, .935, -.4), at(1.03, .965, -.4), at(1.02, .945, -.4)], [at(.78, .89, .5), at(.79, .91, .5), at(.72, .94, .5), at(.71, .92, .5)], METAL);
  });
  s.block([[.8, -1, .455], [.8, 1, .455], [1.08, 1, .47], [1.08, -1, .47]], [[.72, -1, .62], [.72, 1, .62], [1.06, 1, .62], [1.06, -1, .62]], WALL);
  s.box([.79, -.92, .462], [.81, .92, .478], METAL);
  // The cloth, let down a little way, with a scalloped edge and a brass rod along it.
  for (let n = 0; n < 17; n++) {
    const y = -.884 + n * .104, ink = '#b85640', hem = .405, x = z => GLASS_AT(z) - .035;
    s.side([[x(hem), y, hem], [x(hem), y + .104, hem], [x(.47), y + .104, .47], [x(.47), y, .47]], ink);
    s.side([[x(hem - .024), y + .052, hem - .024], [x(hem - .024), y + .052, hem - .024], [x(hem), y + .1, hem], [x(hem), y + .004, hem]], ink);
  }
  s.box([GLASS_AT(.405) - .048, -.9, .4], [GLASS_AT(.405) - .037, .9, .409], METAL);
  // Dust, thickest in the corners and along the bottom, and a little drift on the sill.
  const r = rng('dust on the glass');
  for (let n = 0; n < 70; n++) {
    const corner = r() < .7, y = corner ? (r() < .5 ? -1 : 1) * (.9 - r() ** 2 * .55) : (r() - .5) * 1.8, z = -.34 + (corner ? r() ** 2.2 * .5 : r() ** 3 * .22), size = .004 + r() ** 3 * .009, x = GLASS_AT(z) - .006;
    s.side([[x, y - size, z], [x, y, z - size * .7], [x, y + size, z], [x, y, z + size * .7]], r() < .5 ? '#d8a96c' : '#eccb92', {glow: .2});
  }
  for (let y = -.9; y < .9; y += .06) { const tall = .006 + .026 * Math.abs(y) ** 3 * (.5 + r()); s.box([1.29, y, -.345], [1.325, y + .061, -.345 + tall], r() < .5 ? '#d8a060' : '#c89056'); }
  // The roof of boards, with ribs, bent down along the sides.
  s.side([[.8, -.7, .62], [.8, .7, .62], [-1.55, .7, .62], [-1.55, -.7, .62]], ROOF);
  both(k => s.side([[.8, k * .96, .47], [.8, k * .7, .62], [-1.55, k * .7, .62], [-1.55, k * .96, .47]], ROOF));
  for (const x of [.25, -.35, -.95]) { s.box([x - .025, -.72, .595], [x + .025, .72, .63], METAL); both(k => s.block([[x - .025, k * .955, .44], [x + .025, k * .955, .44], [x + .025, k * .7, .594], [x - .025, k * .7, .594]], [[x - .025, k * .99, .46], [x + .025, k * .99, .46], [x + .025, k * .73, .63], [x - .025, k * .73, .63]], METAL)); }
  s.box([-.5, -.12, .575], [-.2, .12, .6], '#ffe4ac', {glow: .35});
  // The back wall, its door, and a woven hanging on it.
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .62], [-1.55, -1, .62]], WALL), s.box([-1.54, -.4, -1.45], [-1.5, .4, .42], PANEL), s.box([-1.5, .28, -.5], [-1.46, .33, -.3], BRIGHT);
  ['#b8452f', '#e8c474', '#2e8a84', '#e8c474', '#b8452f', '#4a3a5c', '#b8452f'].forEach((ink, n) => s.box([-1.5, -.24, -.06 + n * .05], [-1.485, .2, -.012 + n * .05], ink));
  s.side([[-1.55, -1, -1.45], [.9, -1, -1.45], [.9, 1, -1.45], [-1.55, 1, -1.45]], FLOOR);
  // The sides: deep window frames, sills with a metal edge, panelled cupboards and a rail to hold on to.
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(BACK - .25, .95, -1.45, 1, 1.04, SILL - .02, WALL);
    box(BACK - .25, .87, SILL - .035, .98, 1.05, SILL, PANEL), box(BACK - .25, .866, SILL - .02, .98, .874, SILL - .006, METAL);
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .05, WALL), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, WALL), box(POST[0], .935, SILL, POST[1], 1.05, TOP, WALL);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .74]]) {
      box(from, .975, SILL, to, 1, SILL + .025, DARK), box(from, .975, TOP - .025, to, 1, TOP, DARK), box(from, .975, SILL, from + .022, 1, TOP, DARK);
      box((from + to) / 2 - .008, .98, SILL, (from + to) / 2 + .008, .995, TOP, METAL);
    }
    box(POST[1] + .05, .955, .02, POST[1] + .11, .978, .06, BRIGHT);
    for (const [from, to] of [[.36, .82], [-.14, .32], [-.64, -.18]]) {
      box(from, .915, -.98, to, .952, -.42, PANEL), box(from + .045, .9, -.93, to - .045, .918, -.47, WALL);
      box(to - .036, .868, -.72, to - .016, .9, -.6, BRIGHT);
    }
    box(.3, .84, .36, .33, .95, .39, DARK), box(-.62, .84, .36, -.59, .95, .39, DARK), box(-.62, .84, .36, .33, .865, .39, METAL);
  });
  // A lantern at the left, three round dials over the glass, the extinguisher, and what stands on the shelf.
  s.box([-.15, -.94, .2], [-.13, -.86, .215], METAL), s.tube([-.14, -.875, .02], .032, .11, '#ffce78', {sides: 8}), s.tube([-.14, -.875, .0], .042, .025, METAL, {sides: 8}), s.tube([-.14, -.875, .13], .044, .03, METAL, {sides: 8, end: .015}), s.box([-.143, -.878, .155], [-.137, -.872, .21], DARK);
  s.block([[.735, .06, .5], [.735, .56, .5], [.8, .56, .452], [.8, .06, .452]], [[.7, .06, .62], [.7, .56, .62], [.8, .56, .62], [.8, .06, .62]], DARK);
  for (let n = 0; n < 3; n++) { const y = .1 + n * .16; s.box([.705, y, .5], [.745, y + .11, .59], METAL), s.box([.698, y + .014, .514], [.71, y + .096, .576], '#f6ecd4'), s.box([.694, y + .05, .54], [.7, y + .082, .548], '#7a2c22'); }
  extinguisher(), things();
  s.up = .025, s.tube([1.14, -.2, -.352], .03, .048, '#c0603c', {top: '#6e4632', end: .036}), s.tube([1.14, -.2, -.304], .015, .085, '#4c8a52', {end: .012}), s.box([1.136, -.232, -.268], [1.144, -.214, -.258], '#4c8a52'), s.box([1.136, -.236, -.268], [1.144, -.224, -.232], '#4c8a52'), s.box([1.136, -.214, -.254], [1.144, -.18, -.244], '#4c8a52'), s.box([1.136, -.186, -.254], [1.144, -.174, -.222], '#4c8a52'), s.tube([1.14, -.2, -.219], .009, .012, '#e8708a', {end: .002});
  s.up = .042, s.box([1.06, .1, -.35], [1.1, .34, -.322], '#ecdcb0'), s.box([1.058, .1, -.352], [1.102, .12, -.318], '#b8452f'), s.box([1.058, .32, -.352], [1.102, .34, -.318], '#b8452f'), s.up = 0;
}

export default {
  ...some(meadow, 'board bore edge horizon people poles shadow'),
  consts: {
    DUNE: `const vec3 DUNE[7] = vec3[7](${list([[180, 138, 116], [194, 152, 122], [208, 168, 130], [222, 186, 142], [230, 198, 152], [237, 208, 162], [244, 220, 178]])});`,
    STONES: `const vec3 STONES[5] = vec3[5](${list([[166, 134, 118], [182, 150, 128], [195, 164, 138], [207, 178, 150], [218, 192, 164]])});`,
    SOIL: `const vec3 SOIL[3] = vec3[3](${list([[196, 152, 112], [212, 170, 128], [226, 188, 144]])});`,
    PAN: `const vec3 PAN[4] = vec3[4](${list([[157, 131, 109], [198, 176, 149], [218, 201, 172], [233, 220, 194]])});`,
    OASIS: `const vec3 OASIS[4] = vec3[4](${list([[58, 84, 50], [86, 114, 56], [120, 138, 62], [152, 150, 76]])});`,
    MESA: `const vec3 MESA[7] = vec3[7](${list([[100, 64, 66], [126, 78, 74], [152, 94, 82], [174, 112, 92], [192, 132, 106], [208, 154, 124], [222, 178, 146]])});`,
    WATER: `const vec3 WATER[4] = vec3[4](${list([[16, 75, 86], [23, 100, 106], [31, 127, 118], [52, 160, 141]])});`,
    ROCKS: `const vec3 ROCKS[6] = vec3[6](${list([[100, 72, 74], [120, 86, 80], [140, 102, 90], [160, 118, 100], [178, 138, 114], [196, 160, 132]])});`,
    LEAF: `const vec3 LEAF[6] = vec3[6](${list([[30, 58, 42], [47, 81, 51], [63, 106, 53], [85, 131, 59], [124, 157, 71], [176, 186, 96]])});`,
    THORN: `const vec3 THORN[6] = vec3[6](${list([[54, 60, 40], [76, 82, 46], [100, 106, 52], [128, 130, 60], [160, 154, 72], [196, 180, 94]])});`,
    SAGE: `const vec3 SAGE[6] = vec3[6](${list([[78, 66, 48], [104, 90, 60], [128, 116, 74], [152, 140, 88], [178, 164, 104], [204, 188, 126]])});`,
    SPINE: `const vec3 SPINE[4] = vec3[4](${list([[40, 76, 58], [58, 106, 70], [80, 136, 80], [120, 164, 92]])});`,
    ROD,
    SPECK: 'float speck3(vec3 p) { vec3 q = floor(p * 22.); return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }',
  },
  water: water('c = WATER[clamp(int(floor(2.9 - deep * 1.5 + b * .8 + wave * 1.2 + small * .5)), 0, 3)];'),
  land: LAND,
  bank: BANK,
  rock: ROCK,
  plant: PLANT,
  plants: PLANTS,
  sky: SKY,
  colours: {clear: [[.94, .88, .76], [.16, .44, .80]], grey: [[.80, .66, .50], [.58, .50, .46]], fog: [[.85, .68, .47], [.76, .60, .44]]},
  haze: {still: .0085, rain: .05, snow: .012, fog: .09},
  // Dry grass, thinner than a meadow's: every other clump of one colour is left out.
  tufts: {greens: [['#857250', '#9a8660', '#ae9a70'], ['#0000', '#0000', '#0000'], ['#0000', '#0000', '#0000']], tips: [null, null, null, null, null, null, null, null]},
  stone: {size: 1, what: 2, reach: [.56, .56], shadow: [.2, .12]},
  // There's no rain or snow to fall, only sand: some is always in the air, and in a storm it's thick with it.
  falls: ({fog, kind}) => fog > .02 && (kind === 'storm' || kind === 'rain') ? {much: fog * (kind === 'storm' ? 1 : .45), speed: .7, long: 0, ink: [.93, .72, .44, .85]} : {much: .05 + fog * .2, speed: .08 + fog * .1, long: 0, ink: [.98, .84, .6, .42]},
  tunnel: 2,
  stand,
  railway,
  platform,
  mouth,
  lamps: lanterns,
  cabin: {panes: () => [[[1.33, -.92, -.36], [1.33, .92, -.36], [1.0, .88, .47], [1.0, -.88, .47]]], room, desk: [1.36, .93], plates: ['#7a5034', '#e2b55e', '#4a2f20', '#a8784a'], wipers: true},
};

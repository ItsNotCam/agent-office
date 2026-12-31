// The ride: over grey flats with wrecks and ruins on a white viaduct, towards the great lit domes, and through a gate into the green. ride.js builds what stands
// there. This has the colours of it all, the sky, the glass, and the cab, which is of pale wood and brass.
import meadow, {list, water} from '../meadow/train.js';
import {within} from './domes.js';
import {HUES, paint} from './land.js';
import {glass, platform, railway, stand} from './ride.js';
import {cabin} from './seat.js';

const LEAVES = [[18, 62, 48], [30, 92, 58], [44, 124, 64], [72, 156, 70], [116, 186, 82], [168, 214, 108]], PETALS = [[122, 38, 88], [170, 58, 116], [214, 84, 148], [236, 124, 178], [248, 164, 202], [255, 208, 228]];

// What grows, as balls that the view of a spot runs into, with a ragged edge. `what` in `plants` below says which: 0 a tree, 1 a bush, 2 a stone, 3 a palm,
// 4 a tree in blossom, 5 a cypress, 6 a tree with fruit, and 7 a bush in flower.
const plant = `float size = v_data.x, seed = v_data.y, best = 1e9;
    int what = int(v_data.z + .5);
    bool palm = what == 3, stone = what == 2, tall = what == 5, tree = what == 0 || what == 4 || what == 6, trunk = false;
    vec3 way = normalize(v_at - u_eye), n = vec3(0, 0, 1), sway = vec3(sin(u_on.w * 1.1 + seed * 40.), cos(u_on.w * .9 + seed * 30.), 0) * (tree || palm ? .012 : 0.);
    int many = palm ? 0 : tall ? 2 : far > 20. ? 2 : stone ? 2 : tree ? 5 : 3;
    for (int k = 0; k < many; k++) {
      float a = seed * 40. + float(k) * 2.2, lift = fract(seed * 7.3 + float(k) * .37), r = tall ? k == 0 ? .2 : .15 : tree ? k == 0 ? .44 : .29 : stone ? k == 0 ? .2 : .13 : k == 0 ? .27 : .2;
      vec3 m = tall ? vec3(0, 0, k == 0 ? .66 : .98) : tree ? k == 0 ? vec3(0, 0, .86) : vec3(cos(a) * .3, sin(a) * .3, .66 + .42 * lift) : k == 0 ? vec3(0, 0, stone ? .03 : .16) : vec3(cos(a), sin(a), stone ? .05 : .5) * .2;
      m = v_foot + m * size + sway, r *= size;
      vec3 to = u_eye - m, line = way, flat_ = vec3(1);
      if (tall) flat_ = vec3(1, 1, k == 0 ? .3 : .27), to *= flat_, line *= flat_;  // drawn out upwards
      float A = dot(line, line), B = dot(to, line) / A, off = dot(to, to) - B * B * A;
      if (off > r * r * 1.3) continue;
      vec3 brush = floor((u_eye - way * B) * 15.) / 15.;
      if (far < 20.) r *= stone ? .9 + .2 * noise3(brush * 5.) : .84 + .32 * noise3(brush * 7.);
      float h = r * r - off, t = -B - sqrt(max(h, 0.) / A);
      if (h > 0. && t < best) best = t, n = normalize((to + line * t) * flat_);
    }
    if (tree) {
      vec2 to = u_eye.xy - v_foot.xy, d = way.xy;
      float r = .06 * size, A = dot(d, d), B = dot(to, d), h = B * B - A * (dot(to, to) - r * r), t = (-B - sqrt(max(h, 0.))) / A, z = u_eye.z + way.z * t - v_foot.z;
      if (h > 0. && t < best && z < .7 * size && z > -.1) best = t, trunk = true, n = vec3((to + d * t) / r, 0);
    }
    if (palm) {
      // Long leaves that bow down all round, each a ball drawn out, or two near by, on a trunk that leans.
      float high = 1.12 * size;
      vec2 lean = vec2(cos(seed * 40.), sin(seed * 40.)) * (.08 + .16 * fract(seed * 17.)) * size + sway.xy * 2.;
      vec3 top = u_eye - v_foot - vec3(lean, high);
      float past = dot(top, way);
      int leaves = dot(top, top) - past * past > .62 * size * size ? 0 : far > 14. ? 7 : 14;
      for (int k = 0; k < leaves; k++) {
        bool one = leaves == 7, tip = k > 6;
        float a = seed * 40. + float(k % 7) * .8976 + .3 * sin(float(k % 7) * 5. + seed * 20.), luck = fract(seed * 7.3 + float(k % 7) * .37), slope = one ? -.45 : tip ? -.75 - luck * .7 : .35;
        vec2 out_ = vec2(cos(a), sin(a));
        vec3 e = normalize(vec3(out_, slope)), f = vec3(-out_.y, out_.x, 0), g = cross(e, f), R = (one ? vec3(.36, .12, .07) : tip ? vec3(.27, .1, .05) : vec3(.23, .11, .055)) * size;
        vec3 to = top - vec3(out_ * (one ? .33 : tip ? .46 : .19), one ? .0 : tip ? -.03 - luck * .06 : .07) * size;
        vec3 O = vec3(dot(to, e), dot(to, f), dot(to, g)) / R, D = vec3(dot(way, e), dot(way, f), dot(way, g)) / R;
        float A = dot(D, D), B = dot(O, D), rag = 1.;
        if (!one) { vec3 near = O - D * B / A; rag = (fract(near.x * 2.6 + abs(near.y) * .7) < .3 ? .74 : 1.) * (.88 + .24 * noise3(floor((v_foot + to - way * dot(to, way)) * 15.) / 15. * 7.)); }
        float h = B * B - A * (dot(O, O) - rag * rag), t = (-B - sqrt(max(h, 0.))) / A;
        if (h > 0. && t < best) { vec3 m = (O + D * t) / R; best = t, n = normalize(e * m.x + f * m.y + g * m.z); }
      }
      vec2 bend = lean / high, to = u_eye.xy - v_foot.xy - bend * (u_eye.z - v_foot.z), d = way.xy - bend * way.z;
      float r = .055 * size, A = dot(d, d), B = dot(to, d), h = B * B - A * (dot(to, to) - r * r), t = (-B - sqrt(max(h, 0.))) / A, z = u_eye.z + way.z * t - v_foot.z;
      if (h > 0. && t < best && z < high && z > -.1) best = t, trunk = true, n = vec3((to + d * t) / r, 0);
    }
    if (best > 1e8) discard;
    at = u_eye + way * best;
    vec3 q = floor(at * 18. + .001) / 18.;
    float clump = noise3(q * 5.5 + seed * 9.), b = mix(.5, hash(q.xy * 18. + q.z * 311.), smoothstep(24., 5., far)), high = (at.z - v_foot.z) / size;
    n = normalize(n + (vec3(clump, noise3(q * 5.5 + 31.), noise3(q * 5.5 + 57.)) - .5) * (trunk ? .3 : .9));
    float light = dot(n, normalize(vec3(-.55, .62, .6))) * .5 + .5, rim = dot(n, -way);
    if (trunk) c = mix(vec3(.27, .18, .15), vec3(.72, .54, .38), floor(light * 3. + b * .8) / 3.) * (palm && mod(floor(at.z * 18. + .001), 3.) < 1. ? .78 : 1.) * (tree && high > .42 ? .6 : 1.);
    else if (stone) c = ASH[clamp(int(floor(light * 5. + (b - .5) * .7 + .4)), 0, 5)];
    else {
      light = light * .82 + (clump - .5) * .5 + (tall ? .06 : palm ? smoothstep(.75, 1.25, high) : tree ? smoothstep(.45, 1.15, high) : smoothstep(0., .4, high)) * .24 - .05;
      int ink = clamp(int(floor(light * 5.6 + (b - .5) * .9)), 0, 5);
      float spots = hash(q.xy * 18. + q.z * 97.);
      bool pink = what == 4 ? clump + b * .16 > .3 : what == 7 && noise3(q * 9. + seed * 5.) > .52;
      c = pink ? PETALS[ink] : LEAF[ink] * (tall ? vec3(.8, .92, 1.) : mix(vec3(.9, .98, 1.02), vec3(1.2, 1.04, .82), fract(seed * 13.7)));
      if (what == 6 && spots > .9 && far < 26.) c = vec3(1., .6, .2) * (.6 + light * .5);
      if (rim < .12) c *= .66;
    }`;

// ---------- the sky ----------

// Golden low down, with the sun in a wide glow, long soft clouds lit from its side, and what's left of old cities all round.
const sky = `float puffs(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
void main() {
  vec3 w = normalize(v_way), orb = normalize(vec3(-.55, .62, .42));
  float b = dots(gl_FragCoord.xy / 2.), up = max(0., w.z), dark = smoothstep(.45, .9, u_on.x) * (1. - u_air.x * .8), near = dot(w, orb), clear = 1. - u_air.y, round = atan(w.y, w.x);
  vec3 c = mix(u_sky, u_high, floor(pow(up, .52) * 12. + b) / 11.);
  float glow = pow(max(0., near), 5.) * .5 + pow(max(0., near), 40.) * .5;
  c = mix(c, vec3(1., .87, .6) * u_tint, floor(glow * 9. + b) / 9. * .62 * clear * (1. - step(.5, u_on.x)));
  vec2 cell = floor(vec2(round * 120., w.z * 130.));
  if (dark > 0. && up > .05 && hash(cell) > .988) c += dark * (.35 + .5 * hash(cell + 3.)) * step(.2, hash(cell + floor(u_on.w * .7)));
  if (near > .9968 && u_air.y < .5) c = mix(mix(vec3(1., .97, .84), vec3(.87, .9, 1.) * (noise(w.xy * 90.) > .6 ? .84 : 1.), step(.5, u_on.x)), c, u_air.x * .6);
  if (w.z > .02) {
    vec2 p = w.xy / (w.z + .14) * vec2(.8, 1.25) + u_air.zw;
    p = floor(p * 24.) / 24.;
    float v = puffs(p) - (.63 - u_air.x * .36), sun = puffs(p + vec2(-.12, .14)) - (.63 - u_air.x * .36), thick = v * 9. + b * .7;
    if (thick > .55) {
      vec3 ink = v - sun > .02 ? vec3(1., .95, .84) : thick > 2. ? vec3(.8, .74, .75) : vec3(.95, .87, .8);
      c = mix(c, mix(ink, vec3(.6, .6, .63) * (thick > 2. ? .88 : 1.), u_air.y) * u_tint + STAGE * (1. - u_tint), .8 * smoothstep(.02, .22, w.z) * min(1., thick * .6));
    }
  }
  if (w.z < .2) {
    // Towers that broke off long ago, in two rows, the further one paler.
    for (int k = 0; k < 2; k++) {
      float many = k == 0 ? 150. : 96., x = round / 6.28318 * many + float(k) * 31.7, n = floor(x), f = x - n, luck = hash(vec2(n, 7. + float(k))), town = smoothstep(.4, .64, noise(vec2(round * 2.3 + 20. + float(k) * 9., 3.)));
      float tall = town * (.018 + luck * luck * (k == 0 ? .1 : .13)) * (hash(vec2(n, floor(f * 3.))) > .35 ? 1. : .72 + luck * .2), hills = .012 + noise(vec2(round * 5. + 50. * float(k), 5.)) * .022;
      bool tower = f > .1 && f < .55 + luck * .4 && w.z < tall && !(tall > .03 && mod(floor(w.z * 330.), 4.) < 1. && hash(vec2(n * 7. + floor(f * 9.), floor(w.z * 82.))) > .45);
      if (tower || w.z < hills) c = mix(vec3(.42, .37, .36) * u_tint + STAGE * (1. - u_tint), u_sky, k == 0 ? .74 : .55 + .3 * smoothstep(.04, .0, w.z));
    }
    c = mix(c, u_sky, smoothstep(.02, -.03, w.z));
  }
  o = vec4(behind(c), 1);
}`;

// ---------- the glass ----------

// A dome's panes between thin bars. From outside it shows the sky and the sun, more so where it curves away, and at night it's full of the light within. Rain
// runs down it, snow lies on top of it, and in fog all beyond it is pale. Kind 2 is the roof of a station.
const pane = `vec4 pane(vec3 p, vec3 n, vec2 uv, float kind, float side) {
    vec3 to = normalize(u_eye - p), r = reflect(-to, n), out_ = n * side;
    float away = distance(p, u_eye), rim = pow(1. - abs(dot(n, to)), 2.4), b = dots(gl_FragCoord.xy / 2.), lamps = smoothstep(.3, .9, u_on.x), day = 1. - lamps * .8;
    vec2 bar = abs(fract(uv + .5) - .5), thin = max(vec2(.014), fwidth(uv) * .55);
    if (kind > 1.5) return bar.x < .03 || bar.y < .05 ? vec4(vec3(.84, .63, .2) * day, 1.) : vec4(mix(u_sky, u_high, .5) * .16 + (dot(r, normalize(vec3(-.55, .62, .42))) > .93 ? .3 : 0.), .13);
    float lines = max(smoothstep(thin.x, thin.x * .5, bar.x), smoothstep(thin.y, thin.y * .5, bar.y)) * smoothstep(60., 14., away) * .55;
    bool outside = side > 0.;
    float a = outside ? .06 + floor(rim * 7. + b) / 7. * .42 : .03 + floor(rim * 5. + b) / 5. * .16;
    vec3 shine = mix(u_sky, u_high, clamp(r.z * 1.2, 0., 1.)) * vec3(.9, 1., .98);
    vec3 add = shine * a * day;
    float sun = dot(r, normalize(vec3(-.55, .62, .42)));
    if (outside && u_on.x < .5) add += vec3(1., .92, .72) * (sun > .985 ? .62 : sun > .955 + b * .015 ? .3 : sun > .88 + b * .05 ? .1 : 0.) * max(0., 1. - 1.3 * max(u_weather.x, u_weather.y)) * (1. - u_weather.z);
    // The lamps of the city in it.
    float warm = outside ? .2 + floor(rim * 6. + b) / 6. * .5 + .2 * smoothstep(.5, 0., out_.z) : .05 + rim * .1;
    add += vec3(1., .7, .36) * warm * lamps, a = mix(a, a * .5 + warm * .5, lamps);
    if (u_weather.x > .02) {  // rain that runs down
      vec2 q = vec2(uv.x * 9., uv.y * 1.7);
      float row = floor(q.x), at_ = fract(q.y + u_on.w * (.5 + hash(vec2(row, 3.)) * .7) + hash(vec2(row, 1.))), wide = abs(fract(q.x) - .5 + sin(q.y * 9. + row) * .16);
      if (away < 26. && hash(vec2(row, 5.)) < u_weather.x * .9 && at_ < .5 && wide < .07 + .08 * at_) add += u_sky * .3 * (1. - at_), a = max(a, .16);
      add += u_sky * .05 * u_weather.x, a += .05 * u_weather.x;
    }
    if (u_weather.z > 0. && !outside) add = mix(add, u_sky, u_weather.z * .72), a = mix(a, 1., u_weather.z * .72);
    float lies = u_on.z * smoothstep(.55, .95, out_.z) * step(noise(p.xy * 1.6) * .7 + b * .3, u_on.z * 1.2 * smoothstep(.5, .9, out_.z));
    if (lies > 0.) add = mix(add, vec3(.88, .92, .98) * (outside ? 1. : .7) * u_tint, .75), a = mix(a, .8, .75);
    vec3 steel = vec3(.36, .41, .48) * u_tint + vec3(.5, .33, .14) * lamps;
    return vec4(mix(add, steel, lines), mix(a, 1., lines));
  }`;

// ---------- the paths ----------

// Flagstones with a white kerb and a line of light along both edges, a terrace round each house, and the round square in the middle of a city.
function streets(c, land) {
  const {paving} = paint, {domes, lots, yards} = land, css = h => `#${h.toString(16).padStart(6, '0')}`, under = ([x, y]) => domes.some(d => Math.hypot(d.x - x, d.y - y) < d.R - 2.2);
  const disc = (x, y, r, ink) => { c.fillStyle = ink, c.beginPath(), c.arc(x, y, r, 0, 7), c.fill(); };
  for (const [x, y, , awake] of yards) disc(x, y, 1.5, css(paving[+!!awake][0]));
  const stroke = (s, wide, ink, dash = []) => { c.strokeStyle = css(ink), c.lineWidth = wide, c.setLineDash(dash), c.beginPath(); let on = false; for (const p of s.points) { const now = under(p); if (now) on ? c.lineTo(...p) : c.moveTo(...p); on = now; } c.stroke(); };
  for (const q of lots) { const look = paving[+land.awake.has(q.key)], w = q.wide ?? 3; c.fillStyle = css(look[2]), c.fillRect(q.x - .4, q.y - .4, w + .8, w + .8), c.fillStyle = css(look[0]), c.fillRect(q.x - .3, q.y - .3, w + .6, w + .6); }
  for (const [wide, k] of [[1.14, 2], [.96, 0]]) for (const s of land.streets) stroke(s, wide, paving[+!!s.awake][k]);
  c.lineCap = 'butt';
  for (const s of land.streets) stroke(s, .96, paving[+!!s.awake][4], [.36, .5]), stroke(s, .84, paving[+!!s.awake][0]);
  for (const d of domes) if (!d.center) { const look = paving[1]; for (const [r, k] of [[2.05, 2], [1.95, 0], [1.46, 4], [1.36, 1], [.9, 3]]) disc(d.x, d.y, r, css(look[k])); }
}


export default {
  ...meadow,
  consts: {
    ASH: `const vec3 ASH[6] = vec3[6](${list(HUES.ASH)});`,
    MUD: `const vec3 MUD[3] = vec3[3](${list(HUES.MUD)});`,
    SEA: `const vec3 SEA[5] = vec3[5](${list(HUES.SEA)});`,
    LAKE: `const vec3 LAKE[6] = vec3[6](${list(HUES.LAKE)});`,
    CREEP: `const vec3 CREEP[3] = vec3[3](${list(HUES.CREEP)});`,
    LAWN: `const vec3 LAWN[4] = vec3[4](${list(HUES.LAWN)});`,
    BLOOM: `const vec3 BLOOM[4] = vec3[4](${list(HUES.BLOOM)});`,
    CROP: `const vec3 CROP[3] = vec3[3](${list(HUES.CROP)});`,
    ROCKS: `const vec3 ROCKS[6] = vec3[6](${list(HUES.ASH)});`,
    LEAF: `const vec3 LEAF[6] = vec3[6](${list(LEAVES)});`,
    PETALS: `const vec3 PETALS[6] = vec3[6](${list(PETALS)});`,
  },
  water: water(`bool lake = v_is.y > 14.;
    c = lake ? LAKE[clamp(int(floor(1.6 + deep * 2.2 + (b - .5) * .8 - wave * 1.6 - small * .8)), 1, 5)] : SEA[clamp(int(floor(deep * .8 + (b - .5) * .8 - wave * 2.4 + .8)), 0, 4)];
    if (lake && deep > .2 && deep < .85 && noise(p * 2.4 + 30.) > .62 && noise(p * 9.) > .42) c = speck > .95 ? BLOOM[1] : LAWN[1 + int(b * 1.9)];  // lilies`) + `
    if (!lake && wave + small * .8 > .34) c = mix(c, vec3(.93, .78, .55) * mix(vec3(1), u_tint, .5), .5 * (1. - u_on.x));  // the low sun on it`,
  land: `float g = v_is.y, kind = floor((g - 20.) / 10.);
    if (g > 14.) {
      float tone = clamp(g - 20. - kind * 10., 0., 6.) * .34 + .7 + (broad - .5) * 1.2 + (tuft - .5) * 1.4 + (blade - .5) * 1.5 + (b - .5) * .7 - bump * 1.5;
      if (kind > .5 && kind < 1.5) tone -= .7;
      c = LAWN[clamp(int(floor(tone + .3)), 0, 3)];
      if (kind > 1.5 && kind < 2.5 && tuft * .5 + speck > 1.05) c = BLOOM[int(hash(floor(p * 3.) + 5.) * 3.99)];
      if (kind > 2.5) { float row = fract((p.x + p.y) * 1.6); c = row < .36 ? vec3(.42, .29, .2) * (.85 + .3 * speck) : CROP[int(clamp(tuft * 1.6 + speck * 1.3 - .4, 0., 2.))]; }
      if (deep > -.1) c = vec3(.93, .92, .89) * (.92 + .1 * speck);  // a kerb of white stone round the water
    } else {
      float tone = g * .72 + 1.15 + (broad - .5) * 2.2 + (tuft - .5) * 1.1 + (b - .5) * .8 - bump * 2.2 + clamp(v_is.z, -.4, .4) * 5.;
      c = ASH[clamp(int(floor(tone)), 0, 5)];
      if (tone > 5.3 + (b - .5) * .5) c = mix(vec3(.86, .74, .55), vec3(.94, .84, .64), step(6., tone));  // where the sun gets a ridge
      if (g > 6. && g < 8.6) c = MUD[clamp(int(floor((g - 6.) * 1.1 + (tuft - .5) * 1.6 + .4)), 0, 2)];
      if (deep > -.5 - broad * .8) c = MUD[1 + int(b * 1.4)] * (deep > -.16 ? .82 : 1.);  // wet
      if (g > 8.6 && clump * .6 + tuft * .5 + (b - .5) * .2 < (g - 8.6) * .62) c = CREEP[clamp(int(floor(blade * 3.4 - .2)), 0, 2)];
      else if (fine > .05 && abs(noise(p * 1.9 + 60.) - .5) < .016 && broad > .42) c = mix(c, vec3(.22, .195, .185), fine);  // cracks
      if (speck > .992) c = vec3(.49, .29, .2);
    }`,
  bank: `c = ASH[clamp(int(floor(noise3(floor(v_at * 20.) / 20. * 5.) * 5.)), 0, 5)];`,
  rock: '',
  plant, sky, pane, glass, stand, railway, platform, streets,
  over: null,
  colours: {clear: [[.98, .86, .66], [.33, .62, .82]], grey: [[.6, .58, .56], [.42, .45, .5]], fog: [[.77, .73, .67], [.7, .68, .65]]},
  // Under a dome the air is clear, and nothing falls. No snow lies there on the ground, and none on any sprite.
  indoors: ([x, y], {land}) => Math.max(0, Math.min(1, within(land.domes)(x, y) * 1.2 + .3)),
  shelter: {ground: 'v_is.y > 11.', things: 'kind == 1'},
  haze: {still: .0105, rain: .012, snow: .015, fog: .07},
  edge: (pond, low) => [low / 16, pond > .2 ? pond : -.8],
  tufts: null, stone: null, poles: false,
  plants: {
    'sol-tree-0': {size: 1.1, what: 0, reach: [.8, 1.5], shadow: [.55, 1]}, 'sol-tree-1': {size: .85, what: 0, reach: [.8, 1.5], shadow: [.4, .8]}, 'sol-tree-2': {size: 1.25, what: 0, reach: [.8, 1.5], shadow: [.6, 1.1]},
    'sol-blossom-0': {size: 1, what: 4, reach: [.8, 1.5], shadow: [.5, .9]}, 'sol-blossom-1': {size: .8, what: 4, reach: [.8, 1.5], shadow: [.4, .7]},
    'sol-palm-0': {size: 1.25, what: 3, reach: [1.05, 1.5], shadow: [.5, 1.1]}, 'sol-palm-1': {size: 1, what: 3, reach: [1.05, 1.5], shadow: [.45, .9]},
    'sol-cypress': {size: 1.1, what: 5, reach: [.3, 1.6], shadow: [.2, 1.1]}, 'sol-fruit': {size: .7, what: 6, reach: [.8, 1.5], shadow: [.35, .5]},
    'sol-bush': {size: .9, what: 1, reach: [.56, .56], shadow: [.3, .3]}, 'sol-flower': {size: .9, what: 7, reach: [.56, .56], shadow: [.3, .3]}, 'sol-sprout': {size: .5, what: 1, reach: [.56, .56], shadow: [.12, .15]},
  },
  cabin,
};

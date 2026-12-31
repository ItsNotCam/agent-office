// What the graphics card does for the view from the cab, see cab.js. Colours are the map's own, mixed in dots like everything else that's drawn.
import {STAGE} from './ground.js';
import {HUES, PEAKS} from './isles.js';
import {GRASS, WATER} from './paint.js';

const vec = c => `vec3(${c.map(v => (v / 255).toFixed(4))})`, list = all => all.map(vec).join(',');
const HEAD = `#version 300 es
precision highp float;
uniform vec3 u_eye, u_ahead, u_tint, u_sky, u_high;
uniform vec4 u_on;    // how many of the lamps are on, the train's own light, how much snow lies, and the time
uniform float u_fog, u_isles;  // how thick the haze is, and whether it's the archipelago
uniform vec4 u_glass;  // how the window you look through colours all behind it, see Cabin.glass()
`;
// What the noise is made of: a number for each whole spot, looked up from a picture of them that repeats every so many, see NOISE.
export const LATTICE = 256;
const HASH = `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
export const DITHER = `float dots(vec2 p) { ivec2 q = ivec2(floor(p)) & 3, a = q & 1, b = q >> 1; return (float((a.x ^ a.y) * 8 + a.y * 4 + (b.x ^ b.y) * 2 + b.y) + .5) / 16.; }`;
const COMMON = `
${DITHER}
${HASH}
uniform sampler2D u_noise;
vec2 soft(vec2 p) { vec2 i = floor(p), f = p - i; return i + f * f * (3. - 2. * f) + .5; }
float noise(vec2 p) { return textureLod(u_noise, soft(p) / ${LATTICE}., 0.).r; }
const vec3 STAGE = ${vec(STAGE)};
// A colour in the light of the hour, of which only \`open\` gets to it, and of the lamp on the train.
vec3 lit(vec3 c, vec3 p, float open) {
  vec3 d = p - u_eye;
  vec3 day = (c * u_tint + STAGE * (1. - u_tint)) * mix(.16, 1., open);
  if (u_on.y == 0.) return min(vec3(1), day);
  float far = length(d), cone = smoothstep(.72, .97, dot(d, u_ahead) / max(far, .01)), beam = u_on.y * cone / (1. + far * far * .035);
  return min(vec3(1), day + c * vec3(1., .86, .6) * beam);
}
vec3 behind(vec3 c) { return mix(c, u_glass.rgb, u_glass.a); }
vec3 hazy(vec3 c, vec3 p, float most) { float d = distance(p, u_eye) * u_fog; return mix(c, u_sky, min(most, 1. - exp(-d * d))); }
`;

// The greens of the archipelago, from the darkest.
const LUSH = `LUSH[7] = vec3[7](${vec(PEAKS.JUNGLE.at(-1))}, ${list(HUES.LEAVES)}, vec3(.576, .741, .361))`;

// All of the picture in one colour, for where the stencil lets it through.
export const FLAT = [`#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`, `#version 300 es
precision mediump float;
uniform vec3 u_ink;
out vec4 o;
void main() { o = vec4(u_ink, 1); }`];

export const GROUND = [`${HEAD}
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_is;
uniform mat4 u_view;
out vec3 v_at, v_is;
invariant gl_Position;
void main() { v_at = a_at, v_is = a_is; gl_Position = u_view * vec4(a_at, 1); }`, `${HEAD}
in vec3 v_at, v_is;
uniform sampler2D u_streets, u_shade;
uniform vec4 u_of, u_plane;  // where the plane's shadow is, and which way it faces
out vec4 o;
${COMMON}
const vec3 GRASS[7] = vec3[7](vec3(.106, .227, .165), ${list(GRASS)}, vec3(.361, .573, .278), vec3(.494, .667, .325)), DRY[4] = vec3[4](vec3(.286, .345, .188), vec3(.38, .427, .216), vec3(.494, .518, .259), vec3(.62, .604, .325)), EARTH[4] = vec3[4](vec3(.235, .18, .165), vec3(.325, .251, .204), vec3(.427, .333, .251), vec3(.529, .427, .318)), WATER[3] = vec3[3](${list(WATER)});
const vec3 SEA[7] = vec3[7](${list(HUES.SEA)}), REEF[2] = vec3[2](${list(HUES.REEF)}), SAND[3] = vec3[3](${list(HUES.SAND)}), ${LUSH};
void main() {
  float far = distance(v_at, u_eye), fine = 1. - smoothstep(6., 20., far), deep = v_is.x;
  vec2 spot = floor(v_at.xy * 20. + .001), p = spot / 20., in_map = (v_at.xy - u_of.xy) / u_of.zw;
  float b = mix(.5, dots(spot), .3 + .7 * fine), speck = mix(.5, hash(spot), fine), dark = 0.;
  vec3 c;
  if (deep > 0.) {
    vec2 q = p * vec2(3., 5.) + u_on.w * vec2(.5, .3);
    float wave = noise(q) - .5, small = noise(q * 2.7 + 9.) - .5, flat_on = 1. - abs(normalize(u_eye - v_at).z);
    if (u_isles > .5) {  // from turquoise to deep blue, with reefs, as on the map
      float slow = noise(p * .45 + 3.), tone = deep < 1.2 ? deep * 1.7 : deep < 3. ? 2.04 + (deep - 1.2) * .75 : 3.4 + (deep - 3.) * .36;
      c = SEA[clamp(int(floor(tone + (slow - .5) * .9 + wave * 1.1 + (b - .5) * .8 + .25)), 0, 6)];
      if (deep > .7 && deep < 3. && slow > .42 && noise(p * 1.4 + 60.) > .72 - .1 * b) c = REEF[int(b + small > .5)];
      if (abs(deep - .42 - slow * .3 - .07 * sin(u_on.w * .5 + noise(p) * 6.)) < .05 && small > -.08) c = mix(c, vec3(.78, .87, .88), .5);  // a wave that breaks before the shore
      flat_on *= smoothstep(-1., 2.4, deep);
    } else c = WATER[clamp(int(floor(2.4 - deep * 2.2 + b * .8 + wave * 1.4 + small * .6)), 0, 2)];
    c = mix(c, mix(u_sky, u_high, .5), floor(clamp(flat_on * flat_on * .6 + small * .3, 0., .7) * 6. + b * .8) / 6.);  // it shows the sky, more so further off
    if (wave + small * .7 > .42) c = mix(c, vec3(.9, .96, 1.), .6);
    if (deep < .1 + .06 * sin(u_on.w * .9 + noise(p * 2.) * 9.) + small * .08) c = mix(c, vec3(.78, .87, .88), .65);  // foam along the shore
  } else {
    // Meadows, dry patches and bare spots, with clumps and blades in them. Where it's steep the earth shows.
    vec3 n = normalize(cross(dFdx(v_at), dFdy(v_at)));
    float meadow = noise(p * .23 + 40.), clump = noise(p * 1.7), tuft = noise(p * vec2(5.2, 4.6) + 7.), blade = mix(.5, noise(p * vec2(17., 9.)), fine), steep = 1. - abs(n.z);
    float bump = (noise(p * 1.7 + vec2(.22, -.22)) - clump) * 1.5 + (noise(p * vec2(5.2, 4.6) + 7. + vec2(.5, -.5)) - tuft) * .8 * (.4 + .6 * fine);
    float tone = v_is.y * .62 + .8 + (meadow - .5) * 1.5 + (tuft - .5) * 1.5 + (blade - .5) * 1.5 + (b - .5) * .7 - bump * 1.6 + clamp(v_is.z, -.4, .4) * 3.;
    bool isles = u_isles > .5;
    float strand = isles ? .75 + noise(p * .45 + 3.) * .85 + (tuft - .5) * .3 : 0.;
    if (isles) tone += deep > -strand - .5 ? .9 : 0.;
    c = isles ? LUSH[clamp(int(floor(tone + .6)), 0, 6)] : GRASS[clamp(int(floor(tone + .6)), 0, 6)];
    float dry = isles ? .4 : noise(p * .41 + 90.) * .75 + clump * .25;
    if (dry > .66 + (b - .5) * .06) c = DRY[clamp(int(floor(tone * .75)), 0, 3)];
    if (steep + (clump - .5) * .22 + (speck - .5) * .06 > (isles ? .32 : .2) || dry < .2 && tuft > .5) c = EARTH[clamp(int(floor(tone * .7 + (tuft - .5) * 1.5)), 0, 3)];
    if (isles) { if (deep > -strand) c = SAND[deep > -.2 - b * .08 ? 0 : tuft * .6 + speck * .4 - bump > .56 ? 2 : 1]; }  // the beach
    else if (deep > -.28 + (tuft - .5) * .16) c = mix(vec3(.541, .478, .298), vec3(.69, .616, .404), step(.5, tuft * .6 + speck * .4)) * (deep > -.1 ? .78 : 1.);  // sand, wet at the water
    if (speck > .985 && dry < .6 && steep < .15 && deep < -strand) c = hash(spot + 5.) > .5 ? vec3(.91, .9, .95) : vec3(.91, .76, .4);
    vec4 s = texture(u_streets, in_map);
    if (s.a > .01) {
      vec2 slab = p * 2.5; vec3 paved = s.rgb / s.a;
      paved *= .9 + .16 * hash(floor(slab)) + (tuft - .5) * .14 + (speck - .5) * .06;
      if (fine > .1 && min(fract(slab.x), fract(slab.y)) < .1) paved *= mix(1., .8, fine);
      c = mix(c, paved, s.a);
    }
    float patches = u_on.z > 0. ? noise(p * .9) * .75 + tuft * .15 + b * .1 : 1.;
    if (patches < u_on.z * 1.5 - .1 - s.a * .35) c = mix(vec3(.62, .7, .84), vec3(.93, .955, .985), clamp(floor(2.2 - bump * 5. + (clump - .5) * 2. + b * .6) / 3., 0., 1.));
    dark = step(.5, texture(u_shade, in_map).r + (tuft - .5) * .4) * step(0., in_map.x) * step(in_map.x, 1.) * step(0., in_map.y) * step(in_map.y, 1.);
  }
  vec2 q = p - u_plane.xy;
  if (dot(q, q) < .3) {
    q = vec2(dot(q, u_plane.zw), abs(dot(q, vec2(-u_plane.w, u_plane.z))));
    if (abs(q.x) < .46 && q.y < .09 || abs(q.x - .03) < .13 && q.y < .47 || abs(q.x + .43) < .06 && q.y < .18) dark = 1.;
  }
  c *= mix(vec3(1), mix(vec3(.52, .58, .74), vec3(.8), u_on.x), dark);
  o = vec4(behind(hazy(lit(c, v_at, 1.), v_at, 1.)), 1);
}`];

// Everything that stands on it. Its kinds are those of cabland.js.
export const THINGS = [`${HEAD}
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec2 a_aside;
layout(location = 2) in vec2 a_uv;
layout(location = 3) in vec4 a_data;
layout(location = 4) in vec4 a_kind;
uniform mat4 u_view;
uniform mat3 u_turn;  // for what moves: how it's turned, and where it is
uniform vec3 u_place;
uniform vec3 u_right;
out vec3 v_at;
out vec2 v_uv, v_part;
out vec4 v_data;
flat out vec4 v_kind;
flat out vec3 v_foot;
invariant gl_Position;
void main() {
  v_at = u_turn * a_at + u_place + u_right * a_aside.x + vec3(0, 0, a_aside.y);
  v_foot = a_at, v_uv = a_uv, v_part = a_aside, v_data = a_data, v_kind = a_kind;
  gl_Position = u_view * vec4(v_at, 1);
}`, `${HEAD}
in vec3 v_at;
in vec2 v_uv, v_part;
in vec4 v_data;
flat in vec4 v_kind;
flat in vec3 v_foot;
uniform sampler2D u_sheet, u_lights, u_album;
uniform vec4 u_mouths[8];
uniform int u_many;
out vec4 o;
${COMMON}
const vec3 ROCKS[6] = vec3[6](vec3(.169, .173, .22), vec3(.227, .231, .282), vec3(.298, .302, .353), vec3(.376, .384, .431), vec3(.455, .463, .506), vec3(.545, .553, .584)), GRASS[4] = vec3[4](${list(GRASS)});
const vec3 ASH[5] = vec3[5](${list(PEAKS.ASH)}), STONE[5] = vec3[5](${list(PEAKS.STONE)}), LAVA[4] = vec3[4](${list(PEAKS.LAVA)}), ${LUSH};
float noise3(vec3 p) { float z = floor(p.z), f = p.z - z; vec2 two = textureLod(u_noise, (soft(p.xy) + z * vec2(37, 17)) / ${LATTICE}., 0.).rg; return mix(two.x, two.y, f * f * (3. - 2. * f)); }  // the layer over it is in the same spot of the picture
bool snowy(vec2 p, float much) { return much > 0. && noise(p) < much; }
const vec3 SNOW = vec3(.953, .969, .992);
const vec3 LEAF[6] = vec3[6](vec3(.09, .2, .176), vec3(.133, .29, .204), vec3(.184, .392, .227), vec3(.267, .494, .243), vec3(.4, .616, .29), vec3(.557, .737, .357));
float on(float at) { return clamp((u_on.x - at * .8) / .2, 0., 1.); }
void main() {
  int kind = int(v_kind.x + .5);
  float open = 1., most = 1., far = distance(v_at, u_eye);
  vec3 c, glow = vec3(0);
  float shine = 0.;
  if (kind == 0) {
    c = v_data.rgb, shine = v_data.a * max(u_on.x, .0), glow = c;
    if (v_kind.w > .5 && v_data.a < .5 && snowy(v_at.xy * 3., u_on.z * 1.4 - .3)) c = mix(c, SNOW, .85);
  } else if (kind == 1) {
    // A wall is slanted in its sprite. Taking it by whole spots of the wall itself keeps its edges and windows straight.
    ivec2 from = ivec2(v_uv);
    if (v_data.w > .5) { float side = floor(v_uv.x) + .5; from = ivec2(side, v_uv.y + (side - v_uv.x) * v_data.y + fract(v_data.z) - .5); }
    vec4 t = texelFetch(u_sheet, from, 0);
    bool solid = v_part == vec2(0);  // a wall, which has no holes. What stands flat does
    if (t.a < .5) { if (!solid) discard; t = vec4(.13, .12, .17, 1); }
    c = t.rgb;
    if (v_kind.z > .5) c = vec3(.133, .129, .184) + dot(c, vec3(.3, .59, .11)) * vec3(.56, .56, .6);
    else {
      vec4 l = texelFetch(u_lights, from, 0);
      glow = l.rgb, shine = l.a * on(v_kind.y);
      if (v_data.x > .5 && c.r > .6) glow = vec3(1., .9, .63), shine = on(v_kind.y);
    }
    float up = solid ? v_kind.w : step(.55, v_part.y) * .6;
    if (snowy(v_at.xy * 4. + v_at.z * 5., (u_on.z * 1.5 - .15) * up)) c = mix(c, SNOW, .85);
  } else if (kind == 2) {
    vec4 t = texelFetch(u_album, ivec2(v_uv), 0);
    if (t.a < .5) discard;
    c = t.rgb, glow = c, shine = v_data.z * u_on.x;
    most = v_data.y > .5 ? .84 : 1.;
  } else if (kind == 3) {
    // A bridge's stones, in courses, and those round its arches, which stand on end.
    vec2 q = floor(v_uv + .001);
    bool ring = v_data.w > .5;
    float row = ring ? 0. : floor(q.y / 4.), at = q.x + mod(row, 2.) * 5., every = ring ? 4. : 10., fine = 1. - smoothstep(9., 32., far);
    bool joint = !ring && mod(q.y, 4.) < 1. || mod(at, every) < 1.;
    c = v_data.rgb * mix(1., (joint ? .84 : .95 + .15 * hash(vec2(floor(at / every), row))) + (hash(q) - .5) * .05, fine);
    if (v_kind.w > .5 && snowy(v_at.xy * 3., u_on.z * 1.4 - .3)) c = mix(c, SNOW, .85);
  } else if (kind == 4) {
    vec2 q = floor(v_uv * 40.);
    float v = abs(v_uv.x), along = mod(v_uv.y, .36), b = mix(dots(q), .5, smoothstep(3., 12., far)), grit = hash(q);
    open = v_data.x;
    c = mix(vec3(.231, .22, .255), vec3(.271, .255, .29), step(.6, grit + b * .3)) * (grit > .93 ? 1.35 : 1.);
    if (snowy(v_at.xy * 3., (u_on.z * 1.4 - .3) * step(.9, open))) c = mix(c, SNOW, .8);
    if (v < .36 && along < .13) c = vec3(.392, .314, .247) * (mod(q.x, 5.) < 1. ? .85 : 1.) * (along < .025 ? .7 : 1.);
    if (v > .17 && v < .225) c = v < .185 ? vec3(.36, .37, .42) : vec3(.667, .69, .753);
  } else if (kind == 5) {
    vec2 s = v_uv * 16.;
    float row = floor(s.y / 3.), brick = s.x + mod(row, 2.) * 3.;
    bool joint = mod(s.y, 3.) < .7 || mod(brick, 6.) < .7;
    open = v_data.x;
    c = joint ? vec3(.22, .205, .2) : mix(vec3(.35, .325, .3), vec3(.42, .39, .355), hash(vec2(floor(brick / 6.), row)));
    vec2 lamp = vec2(mod(v_uv.x, 1.6) - .8, v_data.y - .5);
    float warm = exp(-dot(lamp, lamp) * 5.);
    c = lit(c, v_at, open) + c * vec3(1.5, 1.05, .55) * warm;
    if (abs(lamp.x) < .07 && abs(lamp.y) < .035) c = vec3(1., .9, .63);
    o = vec4(hazy(c, v_at, 1. - open * .3), 1);
    o.rgb = behind(mix(c, o.rgb, open));
    return;
  } else if (kind == 6) {
    vec3 q = floor(v_at * 20.) / 20.;
    float clump = noise3(q * 4.), blade = noise3(q * vec3(13., 13., 5.));
    c = clump + blade * .5 > 1.02 ? mix(vec3(.325, .251, .204), vec3(.427, .333, .251), step(.5, blade)) : u_isles > .5 ? LUSH[clamp(int(floor(clump * 2.8 + blade * 2.6)), 0, 5)] : GRASS[clamp(int(floor(clump * 2.6 + blade * 2.4 - .8)), 0, 3)];
    if (snowy(v_at.xy * .9, u_on.z * 1.5 - .2)) c = mix(c, SNOW, .8);
  } else if (kind == 7) {
    for (int k = 0; k < u_many; k++) {
      vec4 m = u_mouths[k];
      vec2 d = v_at.xy - m.xy, w = vec2(cos(m.w), sin(m.w));
      float a = dot(d, w), l = abs(d.x * w.y - d.y * w.x);
      if (a > -1.2 && a < .8 && l < .42 && v_at.z - m.z < .95) discard;
    }
    // Drawn in dots that stay on the rock. Bumps too small for its shape bend the light, and cracks and layers run through it.
    vec3 q = floor(v_at * 18. + .001), p = q / 18., n = normalize(v_data.yzw);
    float fine = 1. - smoothstep(9., 30., far), b = mix(.5, hash(q.xy + q.z * 17.), .35 + .65 * fine), big = noise3(p * 2.3), small = noise3(p * 6.5), e = .12;
    vec3 bump = vec3(noise3(p * 4. + vec3(e, 0, 0) * 4.), noise3(p * 4. + vec3(0, e, 0) * 4.), noise3(p * 4. + vec3(0, 0, e) * 4.)) - noise3(p * 4.);
    n = normalize(n - bump * 1.5);
    float light = dot(n, normalize(vec3(-.6, .6, .45))) * .55 + .45 + (small - .5) * .22 + (b - .5) * .13;
    float layer = noise(vec2(p.z * 7. + big * 3.5, 3.)), crack = abs(noise3(p * vec3(3.4, 3.4, 1.3) + 11.) - .5);
    light += (layer - .5) * .2 - (crack < .022 ? .24 : 0.) * fine;
    c = ROCKS[clamp(int(floor(light * 6.)), 0, 5)];
    c = mix(c, c * vec3(1.07, .98, .88), step(.56, big));
    float high = v_data.x + (big - .5) * .3 + (small - .5) * .14, flatness = v_data.w + (small - .5) * .35 + (b - .5) * .12;
    int sort = int(v_kind.y + .5), leaf = clamp(int(floor(light * 5.4 + (b - .5) * .7)), 0, 6);  // which of the mountains of cabland.js it is
    if (sort == 0) {
      if (high > .62 - u_on.z * .45 && flatness > .34) c = vec3(-1);
      else if (high < .34 && flatness > .4 + high * .9) c = GRASS[clamp(int(floor(light * 3.4 + (b - .5) * .7)), 0, 3)];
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
    } else if (flatness > .3 + (big - .5) * .2) c = LUSH[leaf];
    if (c.r < 0. || shine == 0. && noise3(p * 2.) < (u_on.z * 1.5 - .15) * flatness) c = mix(vec3(.529, .592, .714), vec3(.93, .95, .98), clamp(floor(light * 4. + .4) / 3., 0., 1.));
  } else if (kind == 9) {
    // A tree, a bush or a stone: balls that the view of this spot runs into, with a ragged edge.
    float size = v_data.x, seed = v_data.y, best = 1e9;
    bool tree = v_data.z < .5, palm = v_data.z > 2.5, stone = v_data.z > 1.5 && !palm, trunk = false;
    vec3 way = normalize(v_at - u_eye), n = vec3(0, 0, 1), sway = vec3(sin(u_on.w * 1.1 + seed * 40.), cos(u_on.w * .9 + seed * 30.), 0) * (tree || palm ? .012 : 0.);
    int many = palm ? 0 : far > 20. ? 2 : stone ? 2 : tree ? 5 : 3;
    for (int k = 0; k < many; k++) {
      float a = seed * 40. + float(k) * 2.2, lift = fract(seed * 7.3 + float(k) * .37), r = tree ? k == 0 ? .44 : .29 : stone ? k == 0 ? .2 : .13 : k == 0 ? .27 : .2;
      vec3 m = tree ? k == 0 ? vec3(0, 0, .86) : vec3(cos(a) * .3, sin(a) * .3, .66 + .42 * lift) : k == 0 ? vec3(0, 0, stone ? .03 : .16) : vec3(cos(a), sin(a), stone ? .05 : .5) * .2;
      m = v_foot + m * size + sway, r *= size;
      vec3 to = u_eye - m;
      float B = dot(to, way), off = dot(to, to) - B * B;
      if (off > r * r * 1.3) continue;
      vec3 brush = floor((to - way * B + m) * 15.) / 15.;
      if (far < 20.) r *= stone ? .9 + .2 * noise3(brush * 5.) : .84 + .32 * noise3(brush * 7.);
      float h = r * r - off;
      if (h > 0. && -B - sqrt(h) < best) best = -B - sqrt(h), n = (to + way * best) / r;
    }
    if (tree) {
      vec2 to = u_eye.xy - v_foot.xy, d = way.xy;
      float r = .075 * size, A = dot(d, d), B = dot(to, d), h = B * B - A * (dot(to, to) - r * r), t = (-B - sqrt(max(h, 0.))) / A, z = u_eye.z + way.z * t - v_foot.z;
      if (h > 0. && t < best && z < .7 * size && z > -.1) best = t, trunk = true, n = vec3((to + d * t) / r, 0);
    }
    if (palm) {
      // Long leaves that bow down all round, each of two balls drawn out, on a trunk that leans over more and more.
      float tall = 1.12 * size;
      vec2 lean = vec2(cos(seed * 40.), sin(seed * 40.)) * (.12 + .24 * fract(seed * 17.)) * size + sway.xy * 2.;
      vec3 top = u_eye - v_foot - vec3(lean, tall);
      float past = dot(top, way);
      int leaves = dot(top, top) - past * past > .62 * size * size ? 0 : far > 20. ? 7 : 14;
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
      for (int k = 0; k < 3; k++) {
        float low = float(k) / 3., high = low + 1. / 3., r = (.07 - .012 * float(k)) * size;
        vec2 bend = lean * (high * high - low * low) / (tall / 3.), to = u_eye.xy - v_foot.xy - lean * low * low - bend * (u_eye.z - v_foot.z - low * tall), d = way.xy - bend * way.z;
        float A = dot(d, d), B = dot(to, d), h = B * B - A * (dot(to, to) - r * r), t = (-B - sqrt(max(h, 0.))) / A, z = (u_eye.z + way.z * t - v_foot.z) / tall;
        if (h > 0. && t < best && z < high && z > low - .08) best = t, trunk = true, n = vec3((to + d * t) / r, 0);
      }
    }
    if (best > 1e8) discard;
    vec3 at = u_eye + way * best, q = floor(at * 18. + .001) / 18.;
    float clump = noise3(q * 5.5 + seed * 9.), b = mix(.5, hash(q.xy * 18. + q.z * 311.), smoothstep(24., 5., far)), high = (at.z - v_foot.z) / size;
    n = normalize(n + (vec3(clump, noise3(q * 5.5 + 31.), noise3(q * 5.5 + 57.)) - .5) * (trunk ? .3 : .9));
    float light = dot(n, normalize(vec3(-.55, .62, .6))) * .5 + .5, rim = dot(n, -way);
    if (trunk && palm) c = mix(vec3(.24, .16, .13), vec3(.64, .46, .32), floor(light * 3. + b * .8) / 3.) * (high > .98 ? .6 : mod(floor(at.z * 18. + .001), 3.) < 1. ? .78 : 1.);  // in rings
    else if (trunk) c = mix(vec3(.2, .125, .11), vec3(.545, .345, .243), floor(light * 3. + b * .8) / 3.) * (high > .42 ? .6 : 1.);
    else if (stone) c = ROCKS[clamp(int(floor(light * 5. + (b - .5) * .7 + .4)), 0, 5)];
    else {
      light = light * .82 + (clump - .5) * .5 + (palm ? smoothstep(.75, 1.25, high) : tree ? smoothstep(.45, 1.15, high) : smoothstep(0., .4, high)) * .24 - .05;
      c = LEAF[clamp(int(floor(light * 5.6 + (b - .5) * .9)), 0, 5)] * mix(vec3(.9, .98, 1.02), vec3(1.2, 1.04, .82), fract(seed * 13.7));
      if (rim < .12) c *= .62;
    }
    if (v_kind.z > .5) c = vec3(.133, .129, .184) + dot(c, vec3(.3, .59, .11)) * vec3(.56, .56, .6);
    if (!trunk && n.z * .7 + clump * .5 > 1.25 - u_on.z * 1.1) c = mix(vec3(.62, .7, .84), SNOW, step(.45, light));
    o = vec4(behind(hazy(lit(c, at, 1.), at, 1.)), 1);
    return;
  } else if (kind == 10) {
    // What people built, each in its own material. Its dots are as large as those of the ground, and fade out further off.
    int made = int(v_data.w + .5);
    float fine = 1. - smoothstep(7., 24., far), foot = floor(v_foot.x * 7. + v_foot.y * 13.);
    vec2 q = floor(v_uv * 48. + .001), p = v_uv;
    float grit = mix(.5, hash(q + foot), fine);
    c = v_data.rgb;
    if (made == 1) {
      vec2 s = p * 5.5, i = floor(s), f = fract(s);
      c *= .9 + .17 * hash(i) + (grit - .5) * .12;
      if (min(f.x, f.y) < .12) c *= mix(.94, .72, fine);
      else if (min(f.x, f.y) < .24) c *= 1. + .1 * fine;
      if (noise(p * 7. + foot) > .74) c *= .9;
    } else if (made == 2) {
      float row = floor(p.y * 19.), along = p.x * 7.5 + mod(row, 2.) * .5;
      float tone = hash(vec2(floor(along), row));
      c *= .78 + .4 * tone + (grit - .5) * .1;
      if (fract(p.y * 19.) < .2 || fract(along) < .09) c = mix(c, vec3(.62, .55, .5), .15 + .5 * fine);
    } else if (made == 3) {
      float seam = fract(p.x * 6.), sheet = hash(vec2(floor(p.x * 6.), floor(p.y * 5. + hash(vec2(floor(p.x * 6.), 3.)))));
      c *= .9 + .15 * sheet + (grit - .5) * .08;
      c *= seam < .12 ? 1.22 : seam < .24 ? .74 : 1.;
      if (noise(p * vec2(9., 3.) + foot) > .76) c = mix(c, vec3(.55, .42, .33), .35);
    } else if (made == 4) {
      vec2 e = min(p, 1. - p);
      bool frame = e.x < .1 || e.y < .07, bar = abs(p.x - .5) < .05 || abs(p.y - .62) < .035;
      if (frame || bar) c = vec3(.17, .28, .26) * (p.y > .93 || p.x < .05 ? 1.35 : 1.);
      else if (v_data.r < .5 && p.y < .55) c *= .8 + .3 * step(.5, fract(p.x * 6.)) * fine;
      else {
        c = mix(vec3(.93, .72, .42), vec3(1., .88, .6), floor(p.y * 5. + grit * .6) / 5.);
        if (fract((p.x + p.y * .6) * 1.4 + foot * .1) < .12) c = mix(c, vec3(1), .35);
        glow = c, shine = .25 + .75 * u_on.x;
      }
    } else if (made == 5) {
      c *= (fract(p.x * 9.) < .35 ? 1.35 : .95) + (grit - .5) * .16;
    } else if (made == 6) {
      vec2 f = fract(p * 11.) - .5;
      c *= dot(f, f) < .09 ? mix(1., 1.2, fine) : mix(1., .84, fine);
      c *= .95 + .1 * grit;
    } else if (made == 7) {
      float board = floor(p.y * 13.);
      c *= .84 + .28 * hash(vec2(board, foot)) + (mix(.5, hash(vec2(floor(p.x * 12.), board * 5. + floor(fract(p.y * 13.) * 3.))), fine) - .5) * .18;
      if (fract(p.y * 13.) < .16) c *= mix(.92, .62, fine);
    } else if (made == 8) {
      vec2 e = min(p, 1. - p);
      if (e.x < .13 || e.y < .1) c = vec3(.2, .21, .27);
      else c = mix(c, vec3(1., .97, .85), smoothstep(.45, .1, length(p - vec2(.5, .45)))) * (p.x + p.y > 1.45 ? .9 : 1.), glow = vec3(1., .9, .63) * (.85 + .3 * smoothstep(.5, .1, length(p - .5))), shine = on(v_kind.y);
    } else {
      vec2 e = min(p, 1. - p), i = floor(p * vec2(8., 13.));
      if (e.x < .09 || e.y < .06) c = vec3(.92, .89, .8);
      else if (p.y < .32) c = mod(i.y, 2.) < 1. && hash(i.yy + foot) + .3 > p.x ? vec3(.92, .89, .8) : c * .7;
      else if (length((p - vec2(.6, .68)) * vec2(.62, 1.)) < .13) c = vec3(.98, .82, .42);
      else if (p.y - .32 < .1 + .16 * noise(vec2(i.x * .5 + foot, 2.))) c *= .55;
    }
    if (v_kind.w > .5 && snowy(v_at.xy * 3., u_on.z * 1.4 - .3)) c = mix(c, SNOW, .85);
  } else {
    float r = 1. - length(v_uv), b = dots(v_at.xy * 14.), v = min(3., floor(r * 3.4 + b * .9));
    if (v < 1.) discard;
    o = vec4(vec3(1., .72, .36) * v * .11 * on(v_kind.y) * exp(-far * far * u_fog * u_fog) * (1. - u_glass.a), 1);
    return;
  }
  c = mix(lit(c, v_at, open), glow, clamp(shine, 0., 1.));
  o = vec4(behind(hazy(c, v_at, most)), 1);
}`];

export const SKY = [`${HEAD}
uniform vec3 u_side, u_up;
uniform vec2 u_wide;
out vec3 v_way;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  v_way = u_ahead + u_side * p.x * u_wide.x + u_up * p.y * u_wide.y;
  gl_Position = vec4(p, 1, 1);
}`, `${HEAD}
in vec3 v_way;
uniform vec4 u_air;  // how much cloud, how grey, and how far it has blown
out vec4 o;
${COMMON}
float puffs(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
void main() {
  vec3 w = normalize(v_way);
  float b = dots(gl_FragCoord.xy / 2.), up = max(0., w.z), dark = smoothstep(.45, .9, u_on.x) * (1. - u_air.x * .8), round = dark > 0. || w.z < .17 ? atan(w.y, w.x) : 0.;
  vec3 c = mix(u_sky, u_high, floor(pow(up, .6) * 9. + b) / 9.);
  // Stars, and the sun or the moon.
  vec2 cell = floor(vec2(round * 60., w.z * 70.));
  if (dark > 0. && up > .05 && hash(cell) > .985) c += dark * (.35 + .5 * hash(cell + 3.)) * step(.2, hash(cell + floor(u_on.w * .7)));
  vec3 orb = normalize(vec3(-.55, .62, .42));
  float near = dot(w, orb);
  if (near > .9975 && u_air.y < .5) c = mix(mix(vec3(1., .97, .8), vec3(.87, .9, 1.) * (noise(w.xy * 90.) > .6 ? .84 : 1.), step(.5, u_on.x)), c, u_air.x * .6);
  if (w.z > .02) {
    vec2 p = w.xy / (w.z + .12) * 1.3 + u_air.zw;
    float v = puffs(floor(p * 26.) / 26.) - (.72 - u_air.x * .42), thick = v * 9. + b * .7;
    if (thick > .8) {
      vec3 white = mix(vec3(1), vec3(.72, .77, .85), u_air.y) * (thick > 2.4 ? .86 : thick > 1.6 ? .94 : 1.);
      c = mix(c, white * u_tint + STAGE * (1. - u_tint), .82 * smoothstep(.02, .2, w.z));
    }
  }
  // Mountains far away, all the way round.
  if (w.z > .17) { o = vec4(behind(c), 1); return; }
  if (u_isles > .5) {  // or open sea, with an island here and there
    float isle = (noise(vec2(round * 5. + 20., 1.)) - .56) * .13 + (noise(vec2(round * 26. + 50., 5.)) - .5) * .012;
    if (w.z < isle) c = mix(vec3(.3, .47, .47) * u_tint + STAGE * (1. - u_tint), u_sky, .66 + .34 * smoothstep(.012, -.004, w.z));
    o = vec4(behind(c), 1);
    return;
  }
  float ridge = .035 + noise(vec2(round * 7. + 20., 1.)) * .1 + noise(vec2(round * 23. + 50., 5.)) * .03;
  if (w.z < ridge) { vec3 rock = mix(vec3(.36, .42, .54), vec3(.85, .89, .95), step(ridge - .022 + b * .01, w.z) * step(.095, ridge)); c = mix(rock * u_tint + STAGE * (1. - u_tint), u_sky, .62 + .38 * smoothstep(.03, -.01, w.z)); }
  o = vec4(behind(c), 1);
}`];

// Dots of light and smoke, for meteors.
export const DOTS = [`${HEAD}
layout(location = 0) in vec4 a_at;
layout(location = 1) in vec4 a_ink;
uniform mat4 u_view;
uniform float u_scale;
out vec4 v_ink;
void main() { v_ink = a_ink; gl_Position = u_view * vec4(a_at.xyz, 1); gl_PointSize = clamp(a_at.w * u_scale / max(gl_Position.w, .1), 2., 200.); }`, `${HEAD}
in vec4 v_ink;
out vec4 o;
${COMMON}
void main() { if (v_ink.a < dots(gl_FragCoord.xy / 2.)) discard; o = vec4(behind(v_ink.rgb), 1); }`];

// Makes that picture. Green is what red is one layer up, see noise3().
export const NOISE = [FLAT[0], `#version 300 es
precision highp float;
out vec4 o;
${HASH}
void main() { vec2 p = floor(gl_FragCoord.xy); o = vec4(hash(p), hash(mod(p + vec2(37, 17), ${LATTICE}.)), 0, 1); }`];

// Rain and snow in a box around the train. Each drop is a line of two ends, and each flake a dot.
export const FALL = [`${HEAD}
layout(location = 0) in vec4 a_seed;
uniform mat4 u_view;
uniform vec3 u_fall;   // how far it has come down and blown
uniform float u_long;  // how long a drop is, or 0 for flakes
out float v_far;
void main() {
  vec3 box = vec3(9., 9., 6.), p = mod(a_seed.xyz * box + vec3(u_fall.yz, -u_fall.x) * (.85 + .3 * fract(a_seed.x * 91.)) - u_eye, box) - box * .5;
  if (u_long == 0.) p.xy += sin(u_on.w * 1.3 + a_seed.yx * 40.) * .12;
  p.z += a_seed.w * u_long;
  v_far = length(p);
  gl_Position = u_view * vec4(p + u_eye, 1);
  gl_PointSize = clamp(9. / v_far, 1.5, 9.);
}`, `${HEAD}
in float v_far;
uniform vec4 u_ink;
out vec4 o;
void main() { if (v_far < .5) discard; o = vec4(mix(u_ink.rgb * mix(vec3(.5), vec3(1), u_tint), u_glass.rgb, u_glass.a), u_ink.a); }`];

// How far away the land is, and nothing else.
export const DEEP_GROUND = [GROUND[0], `${HEAD}
void main() {}`];

// How far away each spot is, from white by your eyes to black, where only the sky is. Twice as far is always as much darker.
export const AWAY = [FLAT[0], `#version 300 es
precision highp float;
uniform highp sampler2D u_deep;
uniform vec2 u_reach;  // how near and how far there is anything
out vec4 o;
void main() {
  float d = texelFetch(u_deep, ivec2(gl_FragCoord.xy) * 2, 0).r, z = (d < .01 ? d / .01 : (d - .01) / .99) * 2. - 1., a = u_reach.x, b = u_reach.y;
  o = vec4(vec3(d == 1. ? 0. : 1. - .95 * log(2. * b / (b + a - z * (b - a))) / log(b / a)), 1);
}`];

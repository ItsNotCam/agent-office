// What the graphics card does for the view from the cab, see cab.js. Colours are the map's own, mixed in dots like everything else that's drawn.
// What a biome draws its own way it hands over as GLSL, in its train.js: that's put into the shaders here.
import {flat} from './planes.js';
import {STAGE} from './ground.js';

const vec = c => `vec3(${c.map(v => (v / 255).toFixed(4))})`;
const HEAD = `#version 300 es
precision highp float;
uniform vec3 u_eye, u_ahead, u_tint, u_sky, u_high;
uniform vec4 u_on;    // how many of the lamps are on, the train's own light, how much snow lies, and the time
uniform float u_fog;  // how thick the haze is
uniform float u_gale;  // how hard a gale blows, from 0 to 1, in a biome that has them: see gale in its train.js
uniform vec3 u_storm;  // where the middle of one is that's in one place, and half as wide as it is, in tiles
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

// A biome's own colours and functions, which all its shaders have.
const own = look => Object.values(look.consts).join('\n');
// Its last word on the colour of a spot at `at`, to which as much of the sky gets as `open` says, if it has one.
const over = (look, colour, at, open) => look.over ? `over(${colour}, ${at}, ${open})` : colour;

// All of the picture in one colour, for where the stencil lets it through.
export const FLAT = [`#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`, `#version 300 es
precision mediump float;
uniform vec3 u_ink;
out vec4 o;
void main() { o = vec4(u_ink, 1); }`];

const LAID = `${HEAD}
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_is;
uniform mat4 u_view;
out vec3 v_at, v_is;
invariant gl_Position;
void main() { v_at = a_at, v_is = a_is; gl_Position = u_view * vec4(a_at, 1); }`;

// What's under a plane, for a spot `q` that's so far along it and so far beside its middle, and how far off that can be at most, squared.
const under = plane => flat(plane).map(([a, b, c, d]) => `q.x > ${a.toFixed(3)} && q.x < ${b.toFixed(3)} && q.y > ${c.toFixed(3)} && q.y < ${d.toFixed(3)}`).join(' || ') || 'false';
const far = plane => Math.max(.01, ...flat(plane).map(([a, b, , d]) => Math.max(a * a, b * b) + d * d)).toFixed(3);
export const ground = (look, plane) => [LAID, `${HEAD}
in vec3 v_at, v_is;
uniform sampler2D u_streets, u_shade;
uniform vec4 u_of, u_plane;  // where the plane's shadow is, and which way it faces
out vec4 o;
${COMMON}
${own(look)}
${look.over ?? ''}
void main() {
  float far = distance(v_at, u_eye), fine = 1. - smoothstep(6., 20., far), deep = v_is.x;
  vec2 spot = floor(v_at.xy * 20. + .001), p = spot / 20., in_map = (v_at.xy - u_of.xy) / u_of.zw;
  float b = mix(.5, dots(spot), .3 + .7 * fine), speck = mix(.5, hash(spot), fine), dark = 0.;
  vec3 c;
  if (deep > 0.) {
    ${look.water}
  } else {
    // Meadows, dry patches and bare spots, with clumps and blades in them. Where it's steep the earth shows.
    vec3 n = normalize(cross(dFdx(v_at), dFdy(v_at)));
    float broad = noise(p * .23 + 40.), clump = noise(p * 1.7), tuft = noise(p * vec2(5.2, 4.6) + 7.), blade = mix(.5, noise(p * vec2(17., 9.)), fine), steep = 1. - abs(n.z);
    float bump = (noise(p * 1.7 + vec2(.22, -.22)) - clump) * 1.5 + (noise(p * vec2(5.2, 4.6) + 7. + vec2(.5, -.5)) - tuft) * .8 * (.4 + .6 * fine);
    ${look.land}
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
  if (dot(q, q) < ${far(plane)}) {
    q = vec2(dot(q, u_plane.zw), abs(dot(q, vec2(-u_plane.w, u_plane.z))));
    if (${under(plane)}) dark = 1.;
  }
  c *= mix(vec3(1), mix(vec3(.52, .58, .74), vec3(.8), u_on.x), dark);
  o = vec4(behind(${over(look, 'hazy(lit(c, v_at, 1.), v_at, 1.)', 'v_at', '1.')}), 1);
}`];

// Everything that stands on it. Its kinds are those of cabland.js.
export const things = look => [`${HEAD}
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
${own(look)}
${look.over ?? ''}
float noise3(vec3 p) { float z = floor(p.z), f = p.z - z; vec2 two = textureLod(u_noise, (soft(p.xy) + z * vec2(37, 17)) / ${LATTICE}., 0.).rg; return mix(two.x, two.y, f * f * (3. - 2. * f)); }  // the layer over it is in the same spot of the picture
bool snowy(vec2 p, float much) { return much > 0. && noise(p) < much; }
const vec3 SNOW = vec3(.953, .969, .992);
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
    o.rgb = behind(${over(look, 'mix(c, o.rgb, open)', 'v_at', 'open')});
    return;
  } else if (kind == 6) {
    ${look.bank}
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
    ${look.rock}
    if (c.r < 0. || shine == 0. && noise3(p * 2.) < (u_on.z * 1.5 - .15) * flatness) c = mix(vec3(.529, .592, .714), vec3(.93, .95, .98), clamp(floor(light * 4. + .4) / 3., 0., 1.));
  } else if (kind == 9) {
    vec3 at = v_at;  // the spot of it that's seen, which is found along the way there
    ${look.plant}
    o = vec4(behind(${over(look, 'hazy(lit(c, at, 1.), at, 1.)', 'at', '1.')}), 1);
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
  o = vec4(behind(${over(look, 'hazy(c, v_at, most)', 'v_at', 'open')}), 1);
}`];

export const sky = (look, clouds) => [`${HEAD}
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
${own(look)}
${look.sky ?? heavens(look, clouds)}`];

// The sky as it is unless a biome has one of its own: clouds, if its air has any, stars, the sun or the moon, and what's far off all round.
const heavens = (look, clouds) => `float puffs(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }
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
  if (${clouds ? 'w.z > .02' : 'false'}) {  // even with no cloud in the weather, a few puffs would show
    vec2 p = w.xy / (w.z + .12) * 1.3 + u_air.zw;
    float v = puffs(floor(p * 26.) / 26.) - (.72 - u_air.x * .42), thick = v * 9. + b * .7;
    if (thick > .8) {
      vec3 white = mix(vec3(1), vec3(.72, .77, .85), u_air.y) * (thick > 2.4 ? .86 : thick > 1.6 ? .94 : 1.);
      c = mix(c, white * u_tint + STAGE * (1. - u_tint), .82 * smoothstep(.02, .2, w.z));
    }
  }
  // In a gale the whole sky is low cloud that races by, torn and dark, with lightning in it now and then.
  if (u_gale > 0. && w.z > -.02) {
    vec2 q = w.xy / (w.z + .16) * 1.6 + u_on.w * vec2(.9, .28);
    float churn = puffs(floor((q + puffs(q * .7 - u_on.w * .35) * 1.4) * 22.) / 22.), torn = floor(churn * 9. + b) / 9.;
    vec3 murk = mix(vec3(.17, .2, .27), vec3(.58, .63, .7), smoothstep(.28, .76, torn));
    float tick = floor(u_on.w * 9.), flash = step(.975, hash(vec2(tick, 7.))) * smoothstep(.35, .7, churn);
    c = mix(c, murk * u_tint + STAGE * (1. - u_tint) + flash * .5, .9 * u_gale * smoothstep(-.02, .06, w.z));
  }
  // A storm that's off to one side stands there as a dark wall of cloud, wider at the top, with rain hanging under it.
  if (u_storm.z > 0. && u_gale < 1. && w.z > -.02) {
    vec2 to = u_storm.xy - u_eye.xy;
    float far = max(length(to), u_storm.z), half_ = asin(min(1., u_storm.z / far)), top_ = clamp(u_storm.z * .75 / far, .1, .6);
    float aside = acos(clamp(dot(normalize(w.xy), to / max(length(to), .001)), -1., 1.)), round_ = atan(w.y, w.x);
    float lumps = puffs(floor(vec2(round_ * 9. + u_on.w * .35, w.z * 16. - u_on.w * .12) * 18.) / 18.) - .5;
    float edge = half_ * (.75 + .5 * smoothstep(0., top_, w.z)) + lumps * .3, tall = top_ + lumps * .2;
    if (aside < edge && w.z < tall) {
      float deep_ = floor(clamp(.5 + lumps * 1.6 + w.z / top_ * .35, 0., 1.) * 6. + b) / 6.;
      vec3 murk = mix(vec3(.13, .16, .23), vec3(.5, .55, .64), deep_);
      if (w.z < top_ * .3 && fract(round_ * 70. + w.z * 25. - u_on.w * 3.) < .22) murk += .12;  // the rain under it
      float flash = step(.97, hash(vec2(floor(u_on.w * 9.), 3.))) * step(.1, lumps);
      c = mix(c, murk * u_tint + STAGE * (1. - u_tint) + flash * .45, .94 * smoothstep(edge, edge * .82, aside));
    }
  }
  // Mountains far away, all the way round.
  if (w.z > .17) { o = vec4(behind(c), 1); return; }
  ${look.horizon}
  o = vec4(behind(c), 1);
}`;

// What's see-through, in a biome that has any: its `pane` says what colour a face is and how much of what's behind it hides.
export const glass = look => [`${HEAD}
layout(location = 0) in vec3 a_at;
layout(location = 2) in vec2 a_uv;
layout(location = 3) in vec4 a_data;  // the way the face is turned here, or nothing for as flat as it is
layout(location = 4) in vec4 a_kind;
uniform mat4 u_view;
out vec3 v_at, v_turned;
out vec2 v_uv;
flat out float v_kind;
void main() { v_at = a_at, v_turned = a_data.xyz, v_uv = a_uv, v_kind = a_kind.x; gl_Position = u_view * vec4(a_at, 1); }`, `${HEAD}
in vec3 v_at, v_turned;
in vec2 v_uv;
flat in float v_kind;
out vec4 o;
${COMMON}
${own(look)}
${look.over ?? ''}
${look.pane}
void main() {
  // Turned towards you, from whichever side you see it: \`side\` is 1 from the side it was turned to, and -1 from the other.
  vec3 n = normalize(dot(v_turned, v_turned) > .01 ? v_turned : cross(dFdx(v_at), dFdy(v_at)));
  float side = dot(n, u_eye - v_at) < 0. ? -1. : 1.;
  vec4 g = pane(v_at, n * side, v_uv, v_kind, side);  // its colour is what it adds, and its last number how much it hides
  if (g == vec4(0)) discard;
  float d = distance(v_at, u_eye) * u_fog;
  vec3 c = mix(g.rgb, u_sky * g.a, 1. - exp(-d * d));
  ${look.over ? 'c = over(c, v_at, 1.) - over(vec3(0), v_at, 1.) * (1. - g.a);' : ''}
  o = vec4(mix(c, u_glass.rgb * g.a, u_glass.a), g.a);  // behind the window too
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

// Rain and snow in a box around the train, or whatever else a biome has in the air. Each drop is a line of two ends, and each flake a dot.
export const FALL = [`${HEAD}
layout(location = 0) in vec4 a_seed;
uniform mat4 u_view;
uniform vec3 u_fall;   // how far it has come down and blown
uniform float u_long;  // how long a drop is, or 0 for flakes
uniform float u_slant;  // how far a drop leans over for each tile of its length
out float v_far;
void main() {
  vec3 box = vec3(9., 9., 6.), p = mod(a_seed.xyz * box + vec3(u_fall.yz, -u_fall.x) * (.85 + .3 * fract(a_seed.x * 91.)) - u_eye, box) - box * .5;
  if (u_long == 0.) p.xy += sin(u_on.w * 1.3 + a_seed.yx * 40.) * .12;
  p += vec3(-u_slant, -u_slant * .3, 1) * a_seed.w * u_long;
  v_far = length(p);
  gl_Position = u_view * vec4(p + u_eye, 1);
  gl_PointSize = clamp(9. / v_far, 1.5, 9.);
}`, `${HEAD}
in float v_far;
uniform vec4 u_ink;
uniform float u_near;  // how near by your eyes there's none
out vec4 o;
void main() { if (v_far < u_near) discard; o = vec4(mix(u_ink.rgb * mix(vec3(.5), vec3(1), u_tint), u_glass.rgb, u_glass.a), u_ink.a); }`];

// How far away the land is, and nothing else.
export const DEEP_GROUND = [LAID, `${HEAD}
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

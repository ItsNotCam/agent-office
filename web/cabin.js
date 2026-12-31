// The inside of a train's cab, in 3D around you: the windscreen and its posts, the windows at the sides, and a desk with all that's on it. That of a train that
// hangs from a beam is in capsule.js, but for the desk, and a biome's train may have one of its own, see train.js.
// Everything is in metres or so from where your head is: x to the front, y to the right and z up.
import {DITHER} from './cabshaders.js';
import * as capsule from './capsule.js';
import {calm} from './common.js';
import {STAGE} from './ground.js';
import {dice} from './traffic.js';
import {now as weather} from './weather.js';

const vec = c => `vec3(${c.map(v => (v / 255).toFixed(4))})`, rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);
const FLOATS = 15, SIZES = [3, 3, 4, 3, 2];  // each corner's: place, way out, where on its side and how large that is, colour, and kind with how much it shines
const KIND = {PLAIN: 0, DESK: 1, GLASS: 2};
// The openings that light comes in by: the windscreen, and at each side from FRONT to BACK, with a post between two windows.
const SILL = -.3, TOP = .46, WALL = .95, FRONT = .93, BACK = -1.3, POST = [-.2, -.08], NOSE = 1.16;

export const shaders = play => [`#version 300 es
precision highp float;
precision highp int;  // or some graphics cards count in 16 bits, and a number with a colour in it needs 24
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_out;
layout(location = 2) in vec4 a_on;
layout(location = 3) in vec3 a_ink;
layout(location = 4) in vec2 a_kind;
uniform mat4 u_view;
uniform mat3 u_turn;   // for what moves: how it's turned, and where
uniform vec3 u_place;
out vec3 v_at, v_out, v_ink;
out vec4 v_on;
flat out vec2 v_kind;
void main() { v_at = u_turn * a_at + u_place, v_out = u_turn * a_out, v_on = a_on, v_ink = a_ink, v_kind = a_kind; gl_Position = u_view * vec4(v_at, 1); }`, `#version 300 es
precision highp float;
precision highp int;  // or some graphics cards count in 16 bits, and a number with a colour in it needs 24
in vec3 v_at, v_out, v_ink;
in vec4 v_on;
flat in vec2 v_kind;
uniform sampler2D u_desk, u_shine;
uniform vec3 u_tint, u_sun;
uniform vec4 u_glass;  // the light that slants over a window
uniform vec4 u_light;  // how bright the sun is, the lamps in here, the lamps of a tunnel, and how much of the day gets in
out vec4 o;
${DITHER}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${play ? `uniform float u_time;\n${play}` : ''}
// Whether the sun gets to this spot through a window.
float sunny(vec3 p, vec3 n) {
  float up = dot(n, u_sun);
  if (up <= 0. || u_sun.z <= 0.) return 0.;
  float side = u_sun.y > 0. ? ${WALL.toFixed(3)} : -${WALL.toFixed(3)}, t = (side - p.y) / u_sun.y, x = p.x + u_sun.x * t, z = p.z + u_sun.z * t;
  if (t > .01 && x > ${BACK.toFixed(3)} && x < ${FRONT.toFixed(3)}) return z > ${SILL.toFixed(3)} && z < ${TOP.toFixed(3)} && (x < ${POST[0].toFixed(3)} || x > ${POST[1].toFixed(3)}) ? up : 0.;
  if (u_sun.x <= 0.) return 0.;
  t = (${NOSE.toFixed(3)} - p.x) / u_sun.x, z = p.z + u_sun.z * t;
  float y = abs(p.y + u_sun.y * t);
  return t > .01 && z > -.36 && z < ${TOP.toFixed(3)} && y < .9 ? up : 0.;
}
void main() {
  int kind = int(v_kind.x + .5);
  float b = dots(gl_FragCoord.xy / 2.);
  if (kind == 2) { o = u_glass; return; }
  vec3 n = normalize(v_out), c = v_ink;
  float glow = v_kind.y;
  if (kind == 1) c = texture(u_desk, v_on.xy / v_on.zw).rgb, glow = texture(u_shine, v_on.xy / v_on.zw).r;
  else {
    vec2 q = floor(v_on.xy * 190.), to = min(v_on.xy, v_on.zw - v_on.xy);
    float edge = min(to.x, to.y);
    c *= .965 + .07 * hash(q);
    if (min(v_on.z, v_on.w) > .024) {
      if (edge < .0055) c *= .5;                                  // a dark line round it, and a bright one along its upper edge
      else if (v_on.w - v_on.y < .0125 && abs(n.z) < .8) c *= 1.32;
      else if (v_on.y < .012 && abs(n.z) < .8) c *= .84;
    }
  }
  // Light from the sky through the windows, less of it further down and towards the back, in steps.
  float open = smoothstep(-1.25, .05, v_at.z) * .55 + .45, sky = .42 + .34 * max(n.z, 0.) - .2 * max(-n.z, 0.) + .24 * abs(n.y) + .16 * max(n.x, 0.);
  sky *= open * (.72 + .28 * smoothstep(-1.5, .9, v_at.x));
  sky = floor(sky * 14. + b * .9) / 14.;
  vec3 day = u_tint * sky * 1.25 * u_light.w, sun = ${play ? 'u_tint * play(v_at, n) * u_light.x' : 'vec3(1., .93, .78) * step(.12, sunny(v_at, n) + (b - .5) * .1) * u_light.x * .62'};
  // One small lamp in the roof, the glow of the instruments, and the lamps of a tunnel as they go by.
  vec3 to = vec3(-.35, 0, .52) - v_at;
  float lamp = u_light.y * (.35 + .65 * max(0., dot(n, normalize(to)))) / (1. + dot(to, to) * 1.6);
  vec3 near = v_at - vec3(.86, .03, -.42);
  vec3 warm = vec3(1., .74, .45) * floor(lamp * 9. + b * .8) / 9. * .62 + vec3(.35, .75, .7) * exp(-dot(near, near) * 7.) * (.05 + .16 * u_light.y);
  warm += vec3(1., .66, .34) * u_light.z * (.25 + .75 * abs(n.y)) * .6;
  vec3 lit = c * (day + sun + warm) + ${vec(STAGE)} * .16;
  o = vec4(min(vec3(1), mix(lit, c, glow)), 1);
}`];

// ---------- what it's made of ----------

const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0), long = a => Math.hypot(...a);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d], mid = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length);
// How far your head moves as you turn it, see draw(): the corners of a box that it stays in.
const HEADS = [-.06, .01].flatMap(x => [-.17, .17].flatMap(y => [-.01, .01].map(z => [x, y, z])));
class Shape {
  // `up` is how much higher all that follows goes. What's `still` leaves out the sides of its blocks that nobody can see.
  constructor(still = false) { this.v = [], this.i = [], this.up = 0, this.still = still; }
  // Four corners from the bottom left round to the top left, that you see from `to`, or the other way than `from`.
  side(four, ink, {from, to, kind = KIND.PLAIN, glow = 0, shut = false} = {}) {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (!long(n)) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    const at = mid(four);
    if (from ? dot(n, sub(at, from)) < 0 : dot(n, sub(to ?? [0, 0, 0], at)) < 0) n = n.map(v => -v);
    if (shut && !HEADS.some(p => dot(n, sub(p, at)) > 0)) return;  // the back of a block, which can't be seen from any seat
    const size = long(n) || 1, w = Math.max(long(sub(four[1], four[0])), long(sub(four[2], four[3]))), h = Math.max(long(sub(four[3], four[0])), long(sub(four[2], four[1]))), c = typeof ink === 'string' ? rgb(ink) : ink, k = this.v.length / FLOATS;
    four.forEach((p, q) => this.v.push(p[0], p[1], p[2] + this.up, ...n.map(v => v / size), q === 1 || q === 2 ? w : 0, q > 1 ? h : 0, w, h, ...c, kind, glow));
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // A block by its four corners below and the four over them.
  block(low, high, ink, more = {}) {
    const from = mid([...low, ...high]);
    more = {shut: this.still, ...more};
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; this.side([low[k], low[n], high[n], high[k]], ink, {from, ...more}); }
    this.side(high, more.top ?? ink, {from, ...more}), this.side(low, ink, {from, ...more});
  }
  box([x, y, z], [X, Y, Z], ink, more) { const four = h => [[x, y, h], [X, y, h], [X, Y, h], [x, Y, h]]; this.block(four(z), four(Z), ink, more); }
  // Puts the nearest faces first, so that what they hide isn't worked out. A face is as far off as its furthest corner, as a wall reaches
  // further than what hangs on it.
  sort() {
    const n = this.i.length / 6, far = Array.from({length: n}, (_, q) => Math.max(...[0, 1, 2, 5].map(c => { const k = this.i[q * 6 + c] * FLOATS; return Math.hypot(this.v[k], this.v[k + 1], this.v[k + 2]); })));
    const at = [...far.keys()].sort((a, b) => far[a] - far[b]);
    this.i = at.flatMap(q => this.i.slice(q * 6, q * 6 + 6));
    return this;
  }
  // A round thing that stands up.
  tube([x, y, z], r, h, ink, {sides = 10, top = ink, end = r} = {}) {
    const ring = (q, up) => Array.from({length: sides}, (_, k) => { const t = k / sides * 2 * Math.PI; return [x + Math.cos(t) * q, y + Math.sin(t) * q, z + up]; }), a = ring(r, 0), b = ring(end, h), from = [x, y, z + h / 2];
    for (let k = 0; k < sides; k++) { const n = (k + 1) % sides; this.side([a[k], a[n], b[n], b[k]], ink, {from}); }
    for (let k = 1; k + 1 < sides; k += 2) this.side([b[0], b[k], b[k + 1], b[Math.min(k + 2, sides - 1)]], top, {from});
  }
}

const STEEL = '#5d6175', PALE = '#8b90a6', DEEP = '#3b3d4d', WOOD = '#7d5a43', CREAM = '#a29c92', DOOR = '#6c7086', BLACK = '#22212c', RED = '#b8402f';
// The front of the desk, which leans away from you: its upper and its lower edge, and how the picture of the instruments lies on it.
const LIP = [.92, -.285], FOOT = [.83, -.49], HALF = .93, PW = 600, PH = 76;
const lean = Math.hypot(LIP[0] - FOOT[0], LIP[1] - FOOT[1]), OUT = [-(LIP[1] - FOOT[1]) / lean, 0, (LIP[0] - FOOT[0]) / lean];
const onDesk = (x, y, off = 0) => { const t = y / PH; return [LIP[0] + (FOOT[0] - LIP[0]) * t + OUT[0] * off, (x / PW * 2 - 1) * HALF, LIP[1] + (FOOT[1] - LIP[1]) * t + OUT[2] * off]; };

// The desk: a shelf under the windscreen that's so `deep`, the front with the instruments, and a rounded edge over your knees. Last come the
// colours of the shelf and of the edges.
function table(s, deep, half = HALF, [shelf, edge] = [DEEP, PALE]) {
  s.side([[LIP[0], -HALF, LIP[1]], [LIP[0], HALF, LIP[1]], [deep, half, LIP[1] - .085 * (deep - LIP[0]) / .44], [deep, -half, LIP[1] - .085 * (deep - LIP[0]) / .44]], shelf, {to: [1, 0, 2]});
  s.side([onDesk(0, PH), onDesk(PW, PH), onDesk(PW, 0), onDesk(0, 0)], STEEL, {to: [0, 0, 1], kind: KIND.DESK});
  s.block([[.7, -HALF, -.62], [.7, HALF, -.62], [.84, HALF, -.62], [.84, -HALF, -.62]], [[.72, -HALF, -.545], [.72, HALF, -.545], [.84, HALF, -.488], [.84, -HALF, -.488]], edge);
  s.side([[.86, -HALF, -1.45], [.86, HALF, -1.45], [.78, HALF, -.6], [.78, -HALF, -.6]], shelf);
  s.block([[.9, -HALF, -.31], [.9, HALF, -.31], [.955, HALF, -.31], [.955, -HALF, -.31]], [[.905, -HALF, -.272], [.905, HALF, -.272], [.95, HALF, -.272], [.95, -HALF, -.272]], edge);
}
// On the shelf: the radio with its handset, a mug, and papers under a clip.
function things(s) {
  s.up = .045;
  s.box([1.0, -.7, -.35], [1.13, -.47, -.235], DEEP), s.box([.99, -.585, -.33], [1.0, -.49, -.255], BLACK);
  for (let n = 0; n < 4; n++) s.box([.984, -.578, -.322 + n * .017], [.991, -.497, -.315 + n * .017], PALE);
  s.box([.966, -.672, -.34], [.992, -.63, -.24], BLACK), s.box([.948, -.678, -.27], [.975, -.624, -.238], BLACK), s.box([.948, -.678, -.342], [.975, -.624, -.31], BLACK), s.box([.985, -.512, -.25], [.99, -.503, -.242], '#8fd672', {glow: 1});
  s.tube([1.04, .5, -.35], .034, .085, '#efe7d9', {top: '#4b2c1e'}), s.tube([1.04, .5, -.318], .0352, .02, RED), s.box([1.03, .53, -.33], [1.05, .562, -.32], '#d8cfc0'), s.box([1.03, .53, -.29], [1.05, .562, -.28], '#d8cfc0'), s.box([1.03, .552, -.33], [1.05, .564, -.28], '#d8cfc0');
  s.block([[.99, .64, -.352], [.99, .84, -.352], [1.12, .84, -.36], [1.12, .64, -.36]], [[.99, .64, -.342], [.99, .84, -.342], [1.12, .84, -.35], [1.12, .64, -.35]], WOOD, {top: '#efe7d9'}), s.box([1.09, .71, -.35], [1.115, .77, -.33], PALE);
  s.up = 0;
}
function room() {
  const s = new Shape(true), both = f => { f(1), f(-1); };
  table(s, 1.36);
  // The frame of the windscreen: a sill, a post at each corner as deep as the wall, and a beam over it.
  s.box([1.28, -1, -.4], [1.4, 1, -.345], STEEL);
  both(k => {
    const at = (x, y, z) => [x, k * y, z];
    s.block([at(1.34, .9, -.42), at(1.34, 1.04, -.42), at(.99, 1.04, -.42), at(1.1, .925, -.42)], [at(1.02, .86, .5), at(1.02, 1.04, .5), at(.7, 1.04, .5), at(.79, .9, .5)], STEEL);
    s.block([at(1.09, .915, -.4), at(1.1, .935, -.4), at(1.03, .965, -.4), at(1.02, .945, -.4)], [at(.78, .89, .5), at(.79, .91, .5), at(.72, .94, .5), at(.71, .92, .5)], PALE);  // a rubber lined edge
  });
  s.block([[.8, -1, .455], [.8, 1, .455], [1.08, 1, .47], [1.08, -1, .47]], [[.72, -1, .62], [.72, 1, .62], [1.06, 1, .62], [1.06, -1, .62]], STEEL);
  // The roof, with ribs, and bent down along the sides.
  s.side([[.8, -.7, .62], [.8, .7, .62], [-1.55, .7, .62], [-1.55, -.7, .62]], CREAM);
  both(k => s.side([[.8, k * .96, .47], [.8, k * .7, .62], [-1.55, k * .7, .62], [-1.55, k * .96, .47]], CREAM));
  for (const x of [.25, -.35, -.95]) { s.box([x - .025, -.72, .595], [x + .025, .72, .63], PALE); both(k => s.block([[x - .025, k * .955, .44], [x + .025, k * .955, .44], [x + .025, k * .7, .594], [x - .025, k * .7, .594]], [[x - .025, k * .99, .46], [x + .025, k * .99, .46], [x + .025, k * .73, .63], [x - .025, k * .73, .63]], PALE)); }
  s.box([-.5, -.12, .575], [-.2, .12, .6], '#d9d2c4', {glow: .25});  // the lamp
  s.side([[-1.55, -1, -1.45], [-1.55, 1, -1.45], [-1.55, 1, .62], [-1.55, -1, .62]], WOOD), s.box([-1.54, -.4, -1.45], [-1.5, .4, .42], DOOR), s.box([-1.5, .28, -.5], [-1.46, .33, -.3], PALE);
  s.side([[-1.55, -1, -1.45], [.9, -1, -1.45], [.9, 1, -1.45], [-1.55, 1, -1.45]], BLACK);
  // The sides. A wall is as thick as from .94 to 1.04, so each window has a deep frame.
  both(k => {
    const box = (x, y, z, X, Y, Z, ink, more) => s.box([x, Math.min(k * y, k * Y), z], [X, Math.max(k * y, k * Y), Z], ink, more);
    box(BACK - .25, .95, -1.45, 1, 1.04, SILL - .02, WOOD);
    box(BACK - .25, .87, SILL - .035, .98, 1.05, SILL, PALE);              // the sill, wide enough for an elbow
    box(BACK - .25, .95, TOP, .8, 1.05, TOP + .05, STEEL), box(BACK - .25, .945, SILL, BACK, 1.05, TOP, STEEL), box(POST[0], .935, SILL, POST[1], 1.05, TOP, STEEL);
    for (const [from, to] of [[BACK, POST[0]], [POST[1], .74]]) {           // a slimmer frame inside each opening
      box(from, .975, SILL, to, 1, SILL + .025, DEEP), box(from, .975, TOP - .025, to, 1, TOP, DEEP), box(from, .975, SILL, from + .022, 1, TOP, DEEP);
      box((from + to) / 2 - .008, .98, SILL, (from + to) / 2 + .008, .995, TOP, DEEP);
    }
    box(POST[1] + .05, .955, .02, POST[1] + .11, .978, .06, PALE), box(POST[1] + .055, .925, -.03, POST[1] + .075, .96, .05, '#c9ccd8');  // the catch of the window
    // Under it are cupboards with doors that stand out, their handles, a rail with rivets, and a heater.
    for (const [from, to] of [[.36, .82], [-.14, .32], [-.64, -.18]]) {
      box(from, .915, -.98, to, .952, -.42, DOOR), box(from + .045, .9, -.93, to - .045, .918, -.47, STEEL);
      box(to - .036, .868, -.72, to - .016, .9, -.6, '#c9ccd8'), box(to - .041, .89, -.73, to - .011, .916, -.59, BLACK);
    }
    for (let x = -1.2; x < .92; x += .115) box(x, .94, -.385, x + .014, .952, -.371, PALE);
    for (let n = 0; n < 9; n++) box(-1.2 + n * .055, .9, -.98, -1.165 + n * .055, .952, -.46, n % 2 ? PALE : STEEL);
    box(.3, .84, .36, .33, .95, .39, BLACK), box(-.62, .84, .36, -.59, .95, .39, BLACK), box(-.62, .84, .36, .33, .865, .39, '#d6a03c');  // something to hold on to
  });
  // A fire extinguisher on the post at the right, and a coat hook with a lantern at the left.
  s.tube([-.14, .885, -.27], .042, .2, RED), s.tube([-.14, .885, -.07], .042, .025, RED, {end: .018}), s.tube([-.14, .885, -.045], .016, .03, BLACK), s.box([-.18, .87, -.02], [-.1, .9, -.004], BLACK), s.tube([-.14, .885, -.19], .0435, .06, '#efe7d9');
  s.box([-.15, -.94, .2], [-.13, -.86, .215], PALE), s.tube([-.14, -.875, .02], .032, .11, '#ffce78', {sides: 8}), s.tube([-.14, -.875, .0], .042, .025, BLACK, {sides: 8}), s.tube([-.14, -.875, .13], .044, .03, BLACK, {sides: 8, end: .015}), s.box([-.143, -.878, .155], [-.137, -.872, .21], BLACK);
  things(s);
  // Switches over the windscreen, on a panel that hangs from the beam.
  s.block([[.735, .06, .5], [.735, .56, .5], [.8, .56, .452], [.8, .06, .452]], [[.7, .06, .62], [.7, .56, .62], [.8, .56, .62], [.8, .06, .62]], DEEP);
  for (let n = 0; n < 8; n++) { const y = .1 + n * .056, up = dice(`switch ${n}`) < .5; s.box([.7, y, .53], [.73, y + .026, .57], BLACK), s.box([.685, y + .007, up ? .55 : .527], [.715, y + .019, up ? .572 : .549], '#e6e3ee'), s.box([.703, y + .008, .588], [.72, y + .018, .598], up ? '#8fd672' : '#5b3a35', {glow: +up}); }
  // A visor to fold down against the sun.
  s.block([[.79, -.62, .455], [.79, -.1, .455], [.81, -.1, .455], [.81, -.62, .455]], [[.68, -.62, .575], [.68, -.1, .575], [.7, -.1, .585], [.7, -.62, .585]], BLACK);
  return s.sort();
}
function hanging() {
  const s = new Shape(true);
  table(s, 1.16, .8), s.box([1.14, -.8, -.37], [1.18, .8, -.322], PALE), things(s), capsule.room(s, {SILL, TOP, BACK, POST});
  extinguisher(s);
  return s.sort();
}
// The red one on the post at the right.
function extinguisher(s) {
  s.tube([-.14, .885, -.27], .042, .2, RED), s.tube([-.14, .885, -.07], .042, .025, RED, {end: .018}), s.tube([-.14, .885, -.045], .016, .03, BLACK), s.tube([-.14, .885, -.19], .0435, .06, '#efe7d9');
}
// A biome's own room round the same desk, see train.js. It's handed what's in the other two, to take what it likes of.
function furnished(own, hung) {
  const s = new Shape(true), [deep, half] = own.desk ?? [1.16, .8], openings = {SILL, TOP, BACK, POST};
  table(s, deep, half, own.edges), own.room(s, {...openings, hung, things: () => things(s), extinguisher: () => extinguisher(s), capsule: () => capsule.room(s, openings)});
  return s.sort();
}
// The housings that the instruments sit in stand out from the desk. A narrow window has them closer together, and does without.
function hoods() {
  const s = new Shape(true);
  const hood = (x, w, tall = PH - 6) => { const four = off => [onDesk(x - 3, 1, off), onDesk(x + w + 3, 1, off), onDesk(x + w + 3, 4, off), onDesk(x - 3, 4, off)]; s.block(four(-.002), four(.028), DEEP); for (const q of [x - 3, x + w]) { const f = off => [onDesk(q, 4, off), onDesk(q + 3, 4, off), onDesk(q + 3, tall, off), onDesk(q, tall, off)]; s.block(f(-.002), f(.012), DEEP); } };
  hood(240, 130, 58), hood(424, 100);
  return s.sort();
}
// The windows. All of what's behind one is a little paler, which the shaders of the world outside see to, as painting that over it would be a second
// time for most of the picture. Only the light that slants over the glass is here, cut out of it in stripes, as [from, to] of each `1 / SLANT`.
const STRIPES = [[.3, .4], [.44, .465]], SLANT = 1.1;
function glass(windscreen, open) {
  const s = new Shape(), more = {kind: KIND.GLASS};
  for (const four of windscreen) s.side(four, '#ffffff', more);
  if (!open) for (const k of [1, -1]) for (const [a, b] of [[BACK, POST[0]], [POST[1], .95]]) s.side([[a, k * .985, SILL], [b, k * .985, SILL], [b === .95 ? .74 : b, k * .985, TOP], [a, k * .985, TOP]], '#ffffff', more);
  const v = [], i = [], along = p => (p[6] + p[7] * .8) * SLANT, corner = k => s.v.slice(k * FLOATS, k * FLOATS + FLOATS);
  // What's left of a face past `at`, or before it.
  const cut = (all, at, past) => all.flatMap((p, n) => {
    const q = all[(n + 1) % all.length], a = (along(p) - at) * past, b = (along(q) - at) * past;
    return [...a >= 0 ? [p] : [], ...a * b < 0 ? [p.map((w, k) => w + (q[k] - w) * a / (a - b))] : []];
  });
  for (let k = 0; k < s.i.length; k += 3) {
    const face = s.i.slice(k, k + 3).map(corner), ends = face.map(along);
    for (let n = Math.floor(Math.min(...ends)); n < Math.max(...ends); n++) for (const [from, to] of STRIPES) {
      const left = cut(cut(face, n + from, 1), n + to, -1), at = v.length / FLOATS;
      left.forEach(p => v.push(...p));
      for (let c = 2; c < left.length; c++) i.push(at, at + c - 1, at + c);
    }
  }
  return {v, i};
}
// A lever that stands out from the desk along x, and a wiper that lies along y from where it turns.
function lever(ink, shine) {
  const s = new Shape();
  s.box([-.012, -.02, -.012], [.012, .02, .02], BLACK), s.box([.0, -.006, -.006], [.095, .006, .006], '#c9ccd8'), s.box([.09, -.022, -.014], [.122, .022, .014], ink), s.box([.12, -.018, -.01], [.126, .018, .01], shine);
  return s;
}
function wiper() {
  const s = new Shape();
  s.box([-.02, -.025, -.02], [.02, .025, .02], BLACK), s.box([-.006, 0, -.006], [.006, .3, .006], DEEP), s.box([-.004, .2, -.012], [.004, .74, .004], BLACK);
  return s;
}

// ---------- the instruments ----------

// What the warning lamps show: the doors are open, the lights are on, it's under a mountain, the wipers are on, and it speeds up or slows down.
const SIGNS = {
  doors: ['#ffab2e', '1111111', '1001001', '1001001', '1011101', '1001001', '1001001', '1111111'], lights: ['#8fc7ff', '0011010', '0111001', '1111010', '1111001', '1111010', '0111001', '0011010'],
  tunnel: ['#ffe6a0', '0111110', '1100011', '1001001', '1001001', '1011101', '1010101', '1110111'], wipers: ['#7fd6bd', '0111110', '1000001', '0001000', '0010000', '0100000', '1000000', '0000000'],
  power: ['#8fd672', '0001000', '0011100', '0111110', '1111111', '0011100', '0011100', '0011100'], brake: ['#ff5a45', '0011100', '0100010', '1001001', '1001001', '1000001', '0101010', '0011100'],
};
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// The line as the map has it, `w` by `h`, and where each spot along it is.
function chart({rail, land: {track}, origin, size: [pw, ph], picture}, at, w, h) {
  const place = (x, y, z) => [origin[0] + (x - y) * 16, origin[1] + (x + y) * 8 - z], all = rail.line.map(([x, y], k) => place(x, y, track(k * rail.step))), [l, t] = [0, 1].map(k => Math.min(...all.map(p => p[k]))), [r, b] = [0, 1].map(k => Math.max(...all.map(p => p[k])));
  const scale = Math.min((w - 12) / Math.max(1, r - l), (h - 12) / Math.max(1, b - t)), left = (w - (l + r) * scale) / 2, top = (h - (t + b) * scale) / 2, base = Object.assign(document.createElement('canvas'), {width: w, height: h}), c = base.getContext('2d', {willReadFrequently: true});  // not on the graphics card: `paint` would wait for it each time
  c.fillStyle = '#10292f', c.fillRect(0, 0, w, h), c.imageSmoothingQuality = 'high', c.drawImage(picture, left, top, pw * scale, ph * scale), c.fillStyle = 'rgba(16,13,26,.12)', c.fillRect(0, 0, w, h);
  c.fillStyle = '#d9d2c4';
  for (const p of all) c.fillRect(Math.round(left + p[0] * scale), Math.round(top + p[1] * scale), 1, 1);
  return {base, spot: d => { const p = at(d, 0), [x, y] = place(p.x, p.y, track(d)); return [Math.round(left + x * scale), Math.round(top + y * scale)]; }};
}

// The spot on a dial at x, y that a needle at `v` points to, `r` from its middle.
const turned = (x, y, v, r) => { const a = Math.PI * (.75 + v * 1.5); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };

// A warning lamp, on or off, a button, of which it gives where, and a dot on the map.
function sign(c, kind, x, lit) {
  const [ink, ...rows] = SIGNS[kind], y = 58;
  c.fillStyle = '#22212c', c.fillRect(x, y, 13, 12), c.fillStyle = lit ? '#33303a' : '#1b1a26', c.fillRect(x + 1, y + 1, 11, 10), c.fillStyle = lit ? ink : '#4a4957';
  rows.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '1') c.fillRect(x + 3 + i, y + 2 + j, 1, 1); });
}
function button(c, k, lit) {
  const hue = ['#e0735a', '#ffc765', '#8fd672', '#7fd6bd', '#8fc7ff', '#efe7d9'][Math.floor(dice(`button ${k}`) * 6)], x = 85 + k % 5 * 10, y = 15 + (k > 4) * 11;
  c.fillStyle = '#22212c', c.fillRect(x, y, 9, 9), c.globalAlpha = lit ? 1 : .35, c.fillStyle = hue, c.fillRect(x + 1, y + 1, 7, 6), c.globalAlpha = 1, c.fillStyle = lit ? '#fff' : '#75798a', c.fillRect(x + 2, y + 1, 3, 1);
  return [x + 1, y + 1];
}
function mark(c, [a, b], x, y, r, ink) { c.fillStyle = '#0f0d16', c.fillRect(x + a - r - 1, y + b - r - 1, 2 * r + 3, 2 * r + 3), c.fillStyle = ink, c.fillRect(x + a - r, y + b - r, 2 * r + 1, 2 * r + 1); }

export class Cabin {
  constructor(gl, program, load) {
    const put = s => load(gl, new Float32Array(s.v), new Uint32Array(s.i), SIZES);
    Object.assign(this, {gl, program: program(gl, shaders()), cabs: [{room: put(room()), stripes: put(glass([[[1.33, -.92, -.36], [1.33, .92, -.36], [1.0, .88, .47], [1.0, -.88, .47]]]))}, {room: put(hanging()), stripes: put(glass(capsule.panes()))}], hoods: put(hoods()), levers: [put(lever(RED, '#e0735a')), put(lever('#d6a03c', '#ffce78'))], wiper: put(wiper()), press: 0, wipe: 0, sun: 1, age: 1, page: gl.createTexture(), shine: gl.createTexture()});
    this.put = put, this.own = [], this.custom = this.given = null, this.shaded = play => program(gl, shaders(play));
    this.canvas = Object.assign(document.createElement('canvas'), {width: PW, height: PH}), this.c = this.canvas.getContext('2d', {willReadFrequently: true});
    for (const [t, kind] of [[this.page, gl.RGBA8], [this.shine, gl.R8]]) {
      gl.bindTexture(gl.TEXTURE_2D, t), gl.texStorage2D(gl.TEXTURE_2D, 1, kind, PW, PH);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
  }
  // Has the cab of another biome's train from now on: `own` as its train.js has it, or nothing for the usual ones. It's built when first sat in.
  fit(own) {
    for (const cab of this.own) cab?.room.free(), cab?.stripes.free();
    if ((own?.play ?? null) !== (this.given?.play ?? null)) this.gl.deleteProgram(this.program.p), this.program = this.shaded(own?.play);
    this.own = [], this.custom = this.given = own ?? null, this.shown = this.base = this.map = null;
  }
  // Draws it all. `on` is the ride, `eye` where it is and `view(eyes)` how that looks from a spot in here. `slim` is for a narrow window.
  draw(s, on, eye, dt, view, {tint, lamps, deep, slim}) {
    const kind = this.given?.kinds?.[s.site.type] ?? this.given;
    if (kind !== this.custom) { for (const cab of this.own) cab?.room.free(), cab?.stripes.free(); this.own = [], this.custom = kind, this.shown = this.base = null; }
    const {gl} = this, {p, at} = this.program, still = calm(), leg = s.trains.leg(eye.n), wipers = this.custom?.wipers ?? true, wet = wipers && Math.max(weather.rain, weather.snow) > .05, push = Math.max(-1, Math.min(1, on.push)), dug = eye.dug > 0;
    this.press += ((leg.stopped ? .85 : Math.max(.12, -push * .8)) - this.press) * Math.min(1, dt * 5);
    this.wipe = wet && !still ? this.wipe + dt * (weather.rain > .6 ? 3.6 : 2.4) : 0;
    if ((this.age += dt) > .06) this.age = 0, this.paint(s, on, eye, leg, {push, wet, lamps, dug, slim});
    // Your head moves as you turn it, so what's near slides past what's far away.
    const sway = still ? 0 : Math.sin(eye.d * 8.5) * .0022 * Math.min(1, on.pace), head = [.07 * Math.cos(on.yaw) - .07, .13 * Math.sin(on.yaw) - on.lean * .25, sway];
    const way = eye.way, sun = [-.55, .62, .42], l = Math.hypot(...sun), [c, w] = [Math.cos(way), Math.sin(way)];
    gl.useProgram(p), gl.uniformMatrix4fv(at('u_view'), false, view(head));
    gl.uniform1f(at('u_time'), s.clock % 3600), gl.uniform3fv(at('u_tint'), tint), gl.uniform3f(at('u_sun'), (sun[0] * c + sun[1] * w) / l, (sun[1] * c - sun[0] * w) / l, sun[2] / l);
    this.sun += (!dug - this.sun) * Math.min(1, dt * 7);  // none gets into a tunnel
    const night = Math.max(lamps, deep), pass = dug ? Math.exp(-(((eye.dug % 1.6) - .8) ** 2) * 9) : 0;
    gl.uniform4f(at('u_light'), this.sun * (1 - lamps * .8) * Math.max(0, 1 - weather.cloud * 1.15) * (1 - weather.fog), .25 + night * .75, pass, 1 - deep * .85);
    gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, this.page), gl.uniform1i(at('u_desk'), 0), gl.activeTexture(gl.TEXTURE1), gl.bindTexture(gl.TEXTURE_2D, this.shine), gl.uniform1i(at('u_shine'), 1);
    const show = (o, turn = [1, 0, 0, 0, 1, 0, 0, 0, 1], place = [0, 0, 0]) => { gl.uniformMatrix3fv(at('u_turn'), false, turn), gl.uniform3fv(at('u_place'), place), gl.bindVertexArray(o.vao), gl.drawElements(gl.TRIANGLES, o.many, gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND), gl.depthMask(true);
    // What's nearer comes first, as it hides the rest.
    // A lever swings up and down the desk: columns are where its own x, y and z go.
    if (!slim) show(this.hoods), [[384, Math.max(0, push)], [403, this.press]].forEach(([x, on], k) => {
      const a = Math.atan2(OUT[2], OUT[0]) + .45 - on * .95, [q, r] = [Math.cos(a), Math.sin(a)];
      show(this.levers[k], [q, 0, r, 0, 1, 0, -r, 0, q], onDesk(x, 38));
    });
    const hung = +s.site.hung, custom = this.custom;
    this.cab = custom ? this.own[hung] ??= {room: this.put(furnished(custom, !!hung)), stripes: this.put(glass(custom.panes(!!hung), custom.open))} : this.cabs[hung], show(this.cab.room);
    // The wipers rest along the bottom of the windscreen until something falls. That leans back as it goes up.
    const swing = .07 + (1 - Math.cos(this.wipe)) / 2 * 1.75, [q, r] = [Math.cos(swing), Math.sin(swing)], [a, b] = [-.369, .929];
    if (s.site.hung) for (const y of wipers ? [-.5, .02] : []) show(this.wiper, [.62, 0, 0, 0, q * .62, r * .62, 0, -r * .62, q * .62], [1.4, y, -.44]);
    else for (const y of wipers ? [-.72, .02] : []) show(this.wiper, [b, 0, -a, a * r, q, b * r, a * q, -r, b * q], [1.315, y, -.335]);
    gl.bindVertexArray(null);
  }
  // How a window colours what's behind it: its own colour, and how much of that. `deep` is how far into a tunnel it is.
  glass(tint, deep) { return this.pale = [...[.8, .9, 1].map((v, k) => v * tint[k] * .8 + .2), .012 * (1 - deep * .85) + .006]; }
  // The light on the windows, once there's something behind them. The rest of what it needs is still as it was for the cab.
  pane(deep) {
    const {gl, cab: {stripes}} = this, {p, at} = this.program, [r, g, b, a] = this.pale;
    gl.useProgram(p), gl.uniformMatrix3fv(at('u_turn'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]), gl.uniform3f(at('u_place'), 0, 0, 0), gl.uniform4f(at('u_glass'), r, g, b, .088 * (1 - deep * .85) / (1 - a));
    gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA), gl.depthMask(false);
    gl.bindVertexArray(stripes.vao), gl.drawElements(gl.TRIANGLES, stripes.many, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null), gl.disable(gl.BLEND), gl.depthMask(true);
  }
  // What's on the desk, as a picture. It's only painted again when something on it looks different, on top of what never changes, see desk().
  paint(s, on, eye, leg, {push, wet, lamps, dug, slim}) {
    const {picture, rail} = s.site, size = slim ? [58, 52] : [96, 60];
    if (this.map?.of !== picture || this.map.w !== size[0]) this.map = {...chart(s.site, on.at, ...size), of: picture, w: size[0]}, this.shown = this.base = null;
    const {spot} = this.map, stop = leg.stopped ? leg.from : leg.to, name = on.names.get(stop.key) ?? '', kmh = Math.round(on.pace * 45), lit = lamps > .1;
    if (this.bound !== stop) this.bound = stop, this.whole = leg.left;
    // The other trains are dots on the map that move every other second or so, and which buttons shine changes even less, so twice a second will do.
    if (this.slow?.of !== picture || Math.abs(s.clock - this.slow.at) > .5) this.slow = {of: picture, at: s.clock, trains: Array.from({length: s.trains.many}, (_, n) => n === eye.n ? null : spot(s.trains.front(n))), buttons: slim ? [] : Array.from({length: 10}, (_, k) => dice(`lit ${k} ${Math.floor(s.clock / 7 + dice(`${k}`))}`) < .45)};
    const {trains, buttons} = this.slow;
    const [a, b] = spot(eye.d), [p, q] = spot(eye.d + 3), done = leg.stopped ? 1 : Math.max(0, Math.min(1, 1 - leg.left / Math.max(1, this.whole))), bar = Math.round(((slim ? 88 : 126) - 12) * done / 3) * 3, left = clock(leg.left), press = slim ? 0 : Math.round(this.press * 80) / 80;
    const state = {doors: leg.stopped && leg.left > .8, lights: lit || dug, tunnel: dug, wipers: wet, power: push > .12, brake: push < -.12};
    const key = [kmh, press, name, leg.stopped, left, bar, a, b, p, q, lit, ...Object.values(state), ...buttons, ...trains, document.fonts?.status].join();
    if (key === this.shown) return;
    this.shown = key;

    const {c} = this, [dx, dy, R] = slim ? [222, 34, 18] : [204, 37, 27], [sx, sw] = slim ? [247, 88] : [242, 126], sy = 8, sh = 40, [mx, my, mw, mh] = slim ? [340, 8, 58, 52] : [426, 8, 96, 60];
    const box = (ink, x, y, w, h) => { c.fillStyle = ink, c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, say = (text, x, y, ink, side = 'left') => { c.fillStyle = ink, c.textAlign = side, c.fillText(text, Math.round(x), Math.round(y)); }, shiny = [];
    // Each dial has a needle at `v`, from 0 to 1.
    const dial = (x, y, R, v) => {
      for (let k = -3; k < R - 5; k++) { const [p, q] = turned(x, y, v, k); box(k > R - 10 ? '#ffce78' : '#ffab2e', p - 1, q - 1, k > R - 10 ? 1 : 2, 2); }
      box('#75798a', x - 2, y - 2, 4, 4), box('#a9a3b0', x - 2, y - 2, 2, 2);
      for (let j = -R; j < R; j++) { const w = Math.floor(Math.sqrt(R * R - j * j)); shiny.push([x - w, y + j, 2 * w, 1, .72]); }
    };
    this.base ??= this.desk(rail, {slim, hung: s.site.hung, dx, dy, R, sx, sy, sw, sh, mx, my, mw, mh});
    c.setTransform(1, 0, 0, 1, 0, 0), c.font = '10px "Office Pixel",system-ui,sans-serif', c.textBaseline = 'alphabetic', c.drawImage(this.base, 0, 0);
    if (!slim) dial(158, 26, 13, press), box(lit ? '#8fc7ff' : '#565969', 153, 53, 11, 6);
    dial(dx, dy, R, Math.min(1, kmh / 140)), say(`${kmh}`, dx, dy + R - 3, '#efe7d9', 'center');

    // Where it's going, and how far along it is.
    c.save(), c.beginPath(), c.rect(sx, sy, sw - 4, sh), c.clip();
    say(leg.stopped ? slim ? 'AT' : 'NOW AT' : slim ? 'NEXT' : 'NEXT STOP', sx + 6, sy + 13, '#64b5a4'), say(name, sx + 6, sy + 27, '#fff1c4');
    c.restore();
    box('#10292f', sx + sw - 34, sy + 3, 32, 12), say(left, sx + sw - 6, sy + 13, '#64b5a4', 'right');
    box('#1d474c', sx + 6, sy + sh - 7, sw - 12, 3), box('#64b5a4', sx + 6, sy + sh - 7, bar, 3);
    shiny.push([sx, sy, sw, sh, .92]);

    // The warning lamps under it that are on, and the buttons at the left that are lit.
    const wide = Math.floor(sw / 6);
    Object.keys(SIGNS).forEach((kind, k) => { if (state[kind]) { const x = sx + k * wide + ((wide - 13) >> 1); sign(c, kind, x, true), shiny.push([x + 1, 59, 11, 10, 1]); } });
    buttons.forEach((lit, k) => { if (lit) shiny.push([...button(c, k, true), 7, 6, 1]); });

    // The station it goes to on the map, the trains, and you.
    mark(c, spot(stop.at), mx, my, 1, '#ffab2e');
    for (const at of trains) if (at) mark(c, at, mx, my, 0, '#fff');
    const way = Math.atan2(q - b, p - a), tip = (r, turn) => [mx + a + Math.cos(way + turn) * r, my + b + Math.sin(way + turn) * r];
    for (const [r, ink] of [[7, '#0f0d16'], [5, '#ff6b4a']]) c.fillStyle = ink, c.beginPath(), c.moveTo(...tip(r, 0)), c.lineTo(...tip(r, 2.4)), c.lineTo(...tip(r, -2.4)), c.fill();
    shiny.push([mx, my, mw, mh, .9]);

    // How much each spot shines is a picture of its own, as that changes much less. Reading back the first one to add it takes longer than painting it.
    const {gl} = this, lights = shiny.join();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true), gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, this.page), gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas), gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (lights !== this.lights) {
      const all = new Uint8Array(PW * PH);
      for (const [x, y, w, h, much] of shiny) for (let j = Math.max(0, y); j < Math.min(PH, y + h); j++) all.fill(255 - Math.floor(255 * (1 - much)), (PH - 1 - j) * PW + x, (PH - 1 - j) * PW + x + w);
      this.lights = lights, gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1), gl.bindTexture(gl.TEXTURE_2D, this.shine), gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PW, PH, gl.RED, gl.UNSIGNED_BYTE, all), gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }
  }
  // What on the desk always looks the same: its plates and vents, the dials without their needles, the slots of the levers and the map.
  desk(rail, {slim, hung, dx, dy, R, sx, sy, sw, sh, mx, my, mw, mh}) {
    const all = Object.assign(document.createElement('canvas'), {width: PW, height: PH}), c = all.getContext('2d', {willReadFrequently: true}), box = (ink, x, y, w, h) => { c.fillStyle = ink, c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const [face, bright, low, seam] = this.custom?.plates ?? (hung ? ['#a4a9b6', '#64b5a4', '#767b8c', '#c3c7d0'] : ['#686c82', '#8b90a6', '#4d5064', '#7c8098']);
    box(face, 0, 0, PW, PH), box(bright, 0, 0, PW, hung ? 2 : 1), box(low, 0, PH - 5, PW, 5);
    for (let k = 0; k < PW; k += 100) box(low, k, 0, 1, PH), box(seam, k + 1, 0, 1, PH);
    const screw = (x, y) => { box('#3b3d4d', x - 1, y - 1, 4, 4), box('#c9ccd8', x, y, 2, 2), box('#75798a', x + 1, y + 1, 1, 1); };
    const plate = (x, y, w, h) => { box('#33343f', x - 1, y - 1, w + 2, h + 2), box('#4a4c5e', x, y, w, h), box('#5e6176', x, y, w, 1); for (const [p, q] of [[x + 3, y + 3], [x + w - 5, y + 3], [x + 3, y + h - 5], [x + w - 5, y + h - 5]]) screw(p, q); };
    const vent = (x, y, w, n) => { for (let k = 0; k < n; k++) box('#22212c', x, y + k * 5, w, 3), box('#8b90a6', x, y + k * 5 + 3, w, 1); };
    // A dial gets red after `most`.
    const dial = (x, y, R, most, marks) => {
      for (const [ink, r] of [['#22212c', R + 4], ['#a6abbe', R + 3], ['#22212c', R + 1], ['#1b1a26', R]]) c.fillStyle = ink, c.beginPath(), c.arc(x, y, r, 0, 7), c.fill();
      for (let k = 0; k <= marks; k++) for (let n = 0; n < (k % 2 ? 1 : 3); n++) { const [p, q] = turned(x, y, k / marks, R - 3 - n); box(k / marks > most ? '#e0735a' : '#c9c4d0', p - .5, q - .5, 1, 1); }
    };
    if (!slim) plate(76, 9, 66, 34), vent(78, 50, 62, 4), vent(20, 14, 44, 11), vent(538, 14, 44, 11), dial(158, 26, 13, .8, 8), box('#33343f', 150, 50, 17, 22), box('#c24a3b', 153, 63, 11, 6);
    dial(dx, dy, R, .8, 14);
    box('#22212c', sx - 3, sy - 3, sw + 6, sh + 6), box('#10292f', sx, sy, sw, sh);
    for (let k = 1; k < sh; k += 3) box('#0d2329', sx, sy + k, sw, 1);
    if (!slim) for (const x of [384, 403]) { box('#33343f', x - 5, 5, 10, 66), box('#15141c', x - 2, 8, 4, 60); for (let n = 0; n < 7; n++) box('#c9ccd8', x - 9, 10 + n * 9, 3, 1); }
    box('#22212c', mx - 3, my - 3, mw + 6, mh + 6), c.drawImage(this.map.base, mx, my);
    for (const t of rail.stops) mark(c, this.map.spot(t.at), mx, my, 1, '#64b5a4');
    const wide = Math.floor(sw / 6);
    Object.keys(SIGNS).forEach((kind, k) => sign(c, kind, sx + k * wide + ((wide - 13) >> 1), false));
    if (!slim) for (let k = 0; k < 10; k++) button(c, k, false);
    this.custom?.wear?.(c, box, [PW, PH], slim);
    return all;
  }
}

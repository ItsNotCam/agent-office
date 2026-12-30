// The view from a train's cab: click a train on the map and you're at the front of it. It's the same map, seen from the tracks, so the
// same trains are on it at the same time, with the same houses, weather and light.
import {SIZE} from './atlas.js';
import {Cabin} from './cabin.js';
import * as land from './cabland.js';
import {MOST as DOTTED, Meteors} from './cabmeteors.js';
import {DOTS, FALL, GROUND, SKY, THINGS} from './cabshaders.js';
import {$, calm} from './common.js';
import * as daylight from './daylight.js';
import {rng} from './ground.js';
import {sheet} from './scene.js';
import {depth} from './snow.js';
import {drift, now as weather} from './weather.js';
import {CAR, autos, train as coaches} from './voxel.js';

const VIEW = 1.02, EYE = .5, SEAT = .5;   // how high the view reaches, in radians, how far the eyes are above the track, and in front of the middle of the coach
const NEAR = .06, FAR = 420, SEEN = 60;   // tiles. What moves isn't drawn past SEEN
const ROWS = 380, MOST = 4;               // about how many rows of pixels the picture has, and how large one of them gets at most
const TURN = 1.35, NOD = .32;             // how far you can look aside, and up or down

let on = null;  // what goes with the ride that's on
export const riding = () => !!on;

// ---------- the graphics card ----------

function program(gl, [vertex, fragment]) {
  const p = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, text), gl.compileShader(s), gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const at = new Map();
  return {p, at: name => { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name); }};
}
// Corners with these many numbers each, on the card.
function load(gl, v, i, sizes, often = false) {
  const vao = gl.createVertexArray(), all = [gl.createBuffer(), i && gl.createBuffer()], stride = sizes.reduce((a, b) => a + b) * 4;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, all[0]), gl.bufferData(gl.ARRAY_BUFFER, v, often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  if (i) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, all[1]), gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
  sizes.reduce((from, n, k) => { gl.enableVertexAttribArray(k), gl.vertexAttribPointer(k, n, gl.FLOAT, false, stride, from * 4); return from + n; }, 0);
  gl.bindVertexArray(null);
  return {vao, spots: all[0], many: i?.length ?? 0, free() { gl.deleteVertexArray(vao); for (const b of all) if (b) gl.deleteBuffer(b); }};
}
const solid = (gl, mesh) => load(gl, mesh.v.subarray(0, mesh.n * land.FLOATS), new Uint32Array(mesh.i), [3, 2, 2, 4, 4]);
// The same in parts, see parted(), and shown nearest first without those out of view.
function inParts(gl, v, i, sizes) {
  const {i: sorted, parts} = land.parted(v, sizes.reduce((a, b) => a + b), i);
  return Object.assign(load(gl, v, sorted, sizes), {parts});
}
function picture(gl, from, smooth = false) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, smooth);
  from ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);  // without one, it's empty and as large as the sheet
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

function setUp(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const r = rng('falling'), seeds = new Float32Array(1800 * 8);
  for (let k = 0; k < 1800; k++) { const at = [r(), r(), r()]; seeds.set([...at, 0, ...at, 1], k * 8); }
  const model = art => { const m = new land.Mesh(); land.carved(m, art.size, art.paint); return solid(gl, m); };
  return {gl, cabin: new Cabin(gl, program, load), ground: program(gl, GROUND), things: program(gl, THINGS), sky: program(gl, SKY), fall: program(gl, FALL), dots: program(gl, DOTS), sparks: load(gl, new Float32Array(DOTTED * 8), null, [4, 4], true), falls: load(gl, seeds, null, [4]), none: gl.createVertexArray(),
    models: new Map([...Object.values(coaches), ...autos].map(art => [art, model(art)])), sheet: picture(gl, sheet), lit: new Set(), lights: picture(gl, null), frame: gl.createFramebuffer(), colour: gl.createRenderbuffer(), deep: gl.createRenderbuffer()};
}

// ---------- the land, and what's on it ----------

// Brings what's on the card up to date with the map on show. The land is only made again when it's another one.
function settle(s) {
  const {card} = on, {gl} = card, map = s.site;
  if (on.land !== map.land) {
    for (const o of [on.ground, on.still, on.pools]) o?.free();
    for (const t of [on.streets, on.shade, on.album]) if (t) gl.deleteTexture(t);
    const made = land.build(map, on.names, s.things);
    Object.assign(on, {land: map.land, at: made.at, mouths: made.mouths, inside: made.inside, of: made.streets.of, ground: inParts(gl, made.ground.v, made.ground.i, [3, 3]), still: inParts(gl, made.mesh.v.subarray(0, made.mesh.n * land.FLOATS), made.mesh.i, [3, 2, 2, 4, 4]), pools: solid(gl, made.pools),
      streets: picture(gl, made.streets.canvas, true), shade: picture(gl, made.shade, true), album: picture(gl, made.album), meteors: new Meteors(map)});
    made.streets.canvas.width = made.shade.width = made.album.width = 0;
  }
  if (on.scene === s && s.clock - on.seen < .4 && s.clock >= on.seen) return;
  on.seen = s.clock;
  if (on.scene !== s) on.sets = land.sorted(s);
  if (on.scene?.site !== s.site) { for (const o of on.cities.values()) o.free(); on.cities.clear(); }
  for (const [name, all] of on.sets) {
    // A fan on a roof turns by changing its name, which isn't worth making it all again for.
    const had = on.cities.get(name), key = all.map(t => `${t.name.replace(/^(dc-roof)-\d/, '$1')}${s.dusk.get(t.group) > .5 ? '-' : ''}`).join();
    if (had?.key === key) continue;
    had?.free();
    on.cities.set(name, Object.assign(solid(gl, land.houses(s, all)), {key}));
    gl.bindTexture(gl.TEXTURE_2D, card.lights);
    land.light(card.lit, new Set(all.map(t => t.name)), (x, y, image) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, image));
  }
  for (const [name, o] of on.cities) if (!on.sets.has(name)) o.free(), on.cities.delete(name);
  on.scene = s;
}

// ---------- each picture ----------

const mixed = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), dark = [21, 17, 29].map(v => v / 255);
// Where the eyes are, and which way they look.
function look(s, dt) {
  const n = Math.min(on.train, s.trains.many - 1), d = s.trains.front(n), was = on.d, here = on.at(d + SEAT, .45), ahead = on.at(d + SEAT + 1.1, .45), long = s.site.rail.long;
  const moved = was === undefined ? 0 : ((d - was + long / 2) % long + long) % long - long / 2, pace = dt > 0 ? Math.max(0, Math.min(4, moved / dt)) : 0;
  on.d = d;
  on.push = (on.push ?? 0) + ((dt > 0 ? (pace - on.pace) / dt : 0) - (on.push ?? 0)) * Math.min(1, dt * 5);
  on.pace = on.pace + (pace - on.pace) * Math.min(1, dt * 12);
  const bend = Math.atan2(Math.sin(ahead.way - here.way), Math.cos(ahead.way - here.way)), still = calm(), lean = still ? 0 : bend * .1 * Math.min(1, on.pace / 2);
  on.lean += (lean - on.lean) * Math.min(1, dt * 3);
  // You keep looking where you turned to, until a double click brings you back to the front.
  if (on.ahead) for (const k of ['yaw', 'nod']) on[k] = still || Math.abs(on[k]) < .004 ? 0 : on[k] * (1 - Math.min(1, dt * 7));
  if (on.ahead && !on.yaw && !on.nod) on.ahead = false;
  if (on.keysTurn) on.ahead = false, on.yaw = Math.max(-TURN, Math.min(TURN, on.yaw + on.keysTurn * dt * 1.3));
  const shake = still ? 0 : Math.sin(d * 17.5) * .0022 * Math.min(1, on.pace), way = here.way + bend * .35 + on.yaw, nod = Math.atan2(ahead.z - here.z, 1.1) * .8 + on.nod - .035;
  const [c, w, e, f] = [Math.cos(way), Math.sin(way), Math.cos(nod), Math.sin(nod)], [a, b] = [Math.cos(on.lean), Math.sin(on.lean)];
  const go = [c * e, w * e, f], side = [-w, c, 0], up = [-c * f, -w * f, e];
  return {n, d, eye: [here.x, here.y, here.z + EYE + shake], go, flat: side, side: side.map((v, k) => v * a + up[k] * b), up: up.map((v, k) => v * a - side[k] * b), ahead: [Math.cos(here.way + bend * .5), Math.sin(here.way + bend * .5), Math.sin(nod - on.nod)], dug: on.inside(d + SEAT), way: here.way + bend * .35};
}
function matrix({eye, go, side, up}, wide, high) {
  const dot = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]), [p, q] = [(FAR + NEAR) / (FAR - NEAR), 2 * FAR * NEAR / (FAR - NEAR)], row = [side.map(v => v / wide), up.map(v => v / high)];
  return new Float32Array([row[0][0], row[1][0], go[0] * p, go[0], row[0][1], row[1][1], go[1] * p, go[1], row[0][2], row[1][2], go[2] * p, go[2], dot(side) / wide, dot(up) / high, dot(go) * p - q, dot(go)]);
}

function draw(s, dt) {
  const {card, canvas} = on, {gl} = card, W = canvas.width, H = canvas.height, eye = look(s, dt), high = Math.tan(VIEW / 2), wide = high * W / H, view = matrix(eye, wide, high);
  const [r, g, b, lamps] = daylight.now.light, tint = [r, g, b].map((v, k) => v + (1 - v) * on.meteors.flash * [.7, .5, .3][k]), grey = on.grey += ((weather.gloomy ? 1 : 0) - on.grey) * Math.min(1, dt / 2), shade = c => c.map((v, k) => v * tint[k] + dark[k] * (1 - tint[k]));
  const thick = weather.fog, sky = shade(mixed(mixed([.80, .89, .94], [.60, .65, .72], grey), [.74, .77, .80], thick)), top = shade(mixed(mixed([.27, .53, .80], [.45, .51, .60], grey), [.68, .72, .77], thick));
  const haze = .0125 + weather.rain * .012 + weather.snow * .016 + thick * .075, deep = eye.dug > 0 ? Math.min(1, eye.dug * 1.5) : 0;
  const use = ({p, at}) => {
    gl.useProgram(p);
    gl.uniform3fv(at('u_eye'), eye.eye), gl.uniform3fv(at('u_ahead'), p === card.sky.p ? eye.go : eye.ahead), gl.uniform3fv(at('u_tint'), tint), gl.uniform3fv(at('u_sky'), sky), gl.uniform3fv(at('u_high'), top);
    gl.uniform4f(at('u_on'), lamps, Math.max(lamps * .75, deep * .8), depth(), s.clock % 3600), gl.uniform1f(at('u_fog'), haze), gl.uniformMatrix4fv(at('u_view'), false, view);
    return at;
  };
  const show = (o, many = o.many) => { gl.bindVertexArray(o.vao), gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, 0); };
  // From above, what's in view is between two lines from the eyes. Looking up or down, it's a little more.
  const aim = Math.atan2(eye.go[1], eye.go[0]), half = Math.min(1.5, Math.atan(wide * 1.15 + .1)), [left, right] = [-1, 1].map(k => [-Math.sin(aim + k * half) * -k, Math.cos(aim + k * half) * -k]);
  const wander = o => {
    gl.bindVertexArray(o.vao);
    const seen = o.parts.filter(({x, y, r}) => [left, right].every(([a, b]) => (x - eye.eye[0]) * a + (y - eye.eye[1]) * b > -r));
    for (const p of seen) p.far = Math.hypot(p.x - eye.eye[0], p.y - eye.eye[1]) - p.r;
    for (const {from, many} of seen.sort((a, b) => a.far - b.far)) gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, from * 4);
  };
  gl.bindFramebuffer(gl.FRAMEBUFFER, card.frame);
  gl.viewport(0, 0, W * 2, H * 2);
  gl.disable(gl.BLEND), gl.depthMask(true), gl.enable(gl.DEPTH_TEST), gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);

  // What's nearest comes first, so nothing is worked out for spots that something else covers: the cab, what stands on the land, the land, and the sky.
  // The cab has the first hundredth of the depth for itself, and is always the same way round you, whichever way the train goes.
  const [c, w, e, f] = [Math.cos(on.yaw), Math.sin(on.yaw), Math.cos(on.nod - .035), Math.sin(on.nod - .035)], seat = {go: [c * e, w * e, f], side: [-w, c, 0], up: [-c * f, -w * f, e]};
  gl.depthRange(0, .01), card.cabin.draw(s, on, eye, dt, head => matrix({eye: head, ...seat}, wide, high), {tint, lamps, deep, slim: wide < .56});
  gl.depthRange(.01, 1);

  let at = use(card.things);
  [card.sheet, card.lights, on.album].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k), gl.bindTexture(gl.TEXTURE_2D, t); });
  gl.uniform1i(at('u_sheet'), 0), gl.uniform1i(at('u_lights'), 1), gl.uniform1i(at('u_album'), 2);
  gl.uniform3fv(at('u_right'), eye.flat);
  gl.uniform1i(at('u_many'), on.mouths.length);
  if (on.mouths.length) gl.uniform4fv(at('u_mouths'), on.mouths.flat());
  const place = (x, y, z, way, tilt = 0) => { gl.uniform4f(at('u_place'), x, y, z, way), gl.uniform1f(at('u_tilt'), tilt); };
  place(0, 0, 0, 0);
  for (const o of on.cities.values()) show(o);
  wander(on.still);
  for (let n = 0; n < s.trains.many; n++) s.trains.coaches.forEach((art, k) => {
    if (n === eye.n && !k) return;  // you're in this one
    const p = on.at(s.trains.front(n) - k * s.trains.gap, .5);
    if (Math.hypot(p.x - eye.eye[0], p.y - eye.eye[1]) < SEEN) place(p.x, p.y, p.z, p.way), show(card.models.get(art));
  });
  for (const t of s.moving) if (autos.includes(t.art) && Math.hypot(t.x - eye.eye[0], t.y - eye.eye[1]) < SEEN) place(t.x, t.y, t.z / 16, t.way), show(card.models.get(t.art));
  place(0, 0, 0, 0);

  at = use(card.ground);
  gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, on.streets);
  gl.activeTexture(gl.TEXTURE1), gl.bindTexture(gl.TEXTURE_2D, on.shade);
  gl.uniform1i(at('u_streets'), 0), gl.uniform1i(at('u_shade'), 1), gl.uniform4fv(at('u_of'), on.of);
  wander(on.ground);

  at = use(card.sky);
  gl.depthMask(false);
  gl.uniform3fv(at('u_side'), eye.side), gl.uniform3fv(at('u_up'), eye.up), gl.uniform2f(at('u_wide'), wide, high), gl.uniform4f(at('u_air'), weather.kind === 'off' ? 0 : Math.max(weather.cloud, thick), grey, s.clock * weather.wind[0] * .0012 % 512, s.clock * weather.wind[1] * .0012 % 512);
  gl.bindVertexArray(card.none), gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthMask(true);

  if (lamps) {
    at = use(card.things), place(0, 0, 0, 0);
    [card.sheet, card.lights, on.album].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k), gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.enable(gl.BLEND), gl.blendFunc(gl.ONE, gl.ONE), gl.depthMask(false);
    show(on.pools);
  }

  const falls = Math.max(weather.rain, weather.snow);
  if (falls > .02 && eye.dug < 0) {
    const wet = weather.rain >= weather.snow, blown = s.clock * weather.wind[0] * .03;
    at = use(card.fall);
    gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA), gl.depthMask(false);
    gl.uniform3f(at('u_fall'), s.clock * (wet ? 9 : .9), blown, blown * .3), gl.uniform1f(at('u_long'), wet ? .22 : 0), gl.uniform4f(at('u_ink'), ...wet ? [.78, .86, .95, .42] : [1, 1, 1, .95]);
    gl.bindVertexArray(card.falls.vao);
    const many = Math.floor(1800 * falls) * 2;
    wet ? gl.drawArrays(gl.LINES, 0, many) : gl.drawArrays(gl.POINTS, 0, many);
  }
  if (on.meteors.step(dt, weather.kind, eye.eye, Math.atan2(eye.go[1], eye.go[0])) && eye.dug < 0) {
    const {dots, many} = on.meteors;
    at = use(card.dots);
    gl.disable(gl.BLEND), gl.depthMask(true), gl.uniform1f(at('u_scale'), H / high);
    gl.bindVertexArray(card.sparks.vao), gl.bindBuffer(gl.ARRAY_BUFFER, card.sparks.spots), gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots, 0, many * 8), gl.drawArrays(gl.POINTS, 0, many);
  }
  gl.bindVertexArray(null);
  gl.depthRange(0, .01), card.cabin.pane(), gl.depthRange(0, 1);
  if (on.told !== card.cabin.said) $('cab-said').textContent = on.told = card.cabin.said ?? '';
  // Drawn at twice the size, and every four of those make one pixel.
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, card.frame), gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.blitFramebuffer(0, 0, W * 2, H * 2, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
}

// ---------- getting on and off ----------

function size() {
  const {card, canvas} = on, {gl} = card, box = $('cab'), w = box.clientWidth, h = box.clientHeight, dot = Math.max(1, Math.min(MOST, Math.round(h / ROWS))), [W, H] = [w, h].map(v => Math.max(2, Math.ceil(v / dot)));
  if (canvas.width === W && canvas.height === H && on.sized) return;
  on.sized = true;
  Object.assign(canvas, {width: W, height: H}), Object.assign(canvas.style, {width: `${W * dot}px`, height: `${H * dot}px`});
  gl.bindFramebuffer(gl.FRAMEBUFFER, card.frame);
  for (const [b, kind, where] of [[card.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0], [card.deep, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
    gl.bindRenderbuffer(gl.RENDERBUFFER, b), gl.renderbufferStorage(gl.RENDERBUFFER, kind, W * 2, H * 2);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, where, gl.RENDERBUFFER, b);
  }
}
function tick(at) {
  if (!on) return;
  on.going = requestAnimationFrame(tick);
  const s = on.now(), {gl} = on.card;
  if (!s?.trains || !$('cab').offsetParent || gl.isContextLost()) return void (on.last = at);  // the map is being made, or isn't on show
  if (!document.hasFocus() && at - on.last < 60) return;
  const dt = Math.max(0, Math.min(.1, (at - on.last) / 1000));
  on.last = at;
  s.step(dt), s.ease(dt), drift(dt, s);
  settle(s), size(), draw(s, dt);
}

// Gets on train `n` of the map that `now()` gives. `names` has what each city is called. False where the browser can't draw it.
export function board(n, now, names) {
  leave();
  const box = $('cab'), canvas = document.createElement('canvas');
  let card = null;
  try { card = setUp(canvas); } catch (e) { console.error(e); }
  if (!card) return false;
  box.prepend(canvas);
  on = {train: n, now, names, card, canvas, cities: new Map(), yaw: 0, nod: 0, keysTurn: 0, pace: 0, lean: 0, grey: +weather.gloomy, last: performance.now(), stop: new AbortController()};
  box.hidden = false;
  const {signal} = on.stop, mine = on;
  box.addEventListener('pointerdown', e => {
    if (e.button) return;
    const {yaw, nod} = mine, reach = VIEW / box.clientHeight;
    box.setPointerCapture(e.pointerId);
    const move = f => {  // you take hold of what you see, so it comes along
      mine.ahead = false;
      mine.yaw = Math.max(-TURN, Math.min(TURN, yaw - (f.clientX - e.clientX) * reach * 1.4));
      mine.nod = Math.max(-NOD, Math.min(NOD, nod + (f.clientY - e.clientY) * reach));
    };
    const up = () => box.removeEventListener('pointermove', move);
    box.addEventListener('pointermove', move, {signal});
    for (const kind of ['pointerup', 'pointercancel']) box.addEventListener(kind, up, {signal, once: true});
  }, {signal});
  box.addEventListener('dblclick', () => { mine.ahead = true; }, {signal});
  const held = new Set(), turn = e => {
    if (e.type === 'keydown' && (e.target.closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey)) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.type === 'keydown' ? held.add(e.key) : held.delete(e.key);
    mine.keysTurn = held.has('ArrowRight') - held.has('ArrowLeft');
  };
  for (const kind of ['keydown', 'keyup']) addEventListener(kind, turn, {signal});
  addEventListener('blur', () => { held.clear(), mine.keysTurn = 0; }, {signal});
  on.going = requestAnimationFrame(tick);
  return true;
}
export function leave() {
  if (!on) return;
  cancelAnimationFrame(on.going);
  on.stop.abort();
  on.card.gl.getExtension('WEBGL_lose_context')?.loseContext();  // all it holds goes back right away
  on.canvas.remove();
  $('cab').hidden = true, $('cab-said').textContent = '';
  on = null;
}

// The view from a train's cab: click a train on the map and you're at the front of it. It's the same map, seen from the tracks, so the
// same trains are on it at the same time, with the same houses, weather and light. You can also look at your own train from outside.
// The plane is flown in the same way. Where its eyes are is in cockpit.js.
import {SIZE, WHERE} from './atlas.js';
import {biome, central} from './biomes.js';
import {Cabin} from './cabin.js';
import * as land from './cabland.js';
import {MOST as DOTTED, Meteors} from './cabmeteors.js';
import {AWAY, DEEP_GROUND, DOTS, FALL, FLAT, LATTICE, NOISE, glass as glassShader, ground as groundShader, sky as skyShader, things as thingsShader} from './cabshaders.js';
import * as cockpit from './cockpit.js';
import {$, calm} from './common.js';
import * as daylight from './daylight.js';
import {rng} from './ground.js';
import {HEAT, debug, dotted, due} from './limits.js';
import {FALLS} from './plane.js';
import {beat, planeOf, seated} from './planes.js';
import {during} from './timing.js';
import {sheet} from './scene.js';
import {depth} from './snow.js';
import {drift, now as weather} from './weather.js';
import {CAR} from './voxel.js';

const VIEW = 1.02, EYE = .5, SEAT = .5;   // how high the view reaches, in radians, how far the eyes are above the track, and in front of the middle of the coach
const NEAR = .06, FAR = 420, SEEN = 60, SAILS = 110;  // tiles. What moves isn't drawn past SEEN, and boats, with nothing before them, past SAILS
const PLAIN = 45, SMALL = 45;             // tiles. Further off, houses are simpler ones, and grass and wires aren't drawn
const TURN = 1.35, NOD = .32;             // how far you can look aside, and up or down
const BEHIND = 2.4, OVER = 1.5, UNDER = .75, ASIDE = .2;   // from outside: how far behind the train the eyes are, how high, and how high and how far round to the side for one that hangs

let on = null;  // what goes with the ride that's on
export const PLANE = 'plane';  // the ride in the plane, where one in a train has its number
export const riding = () => !!on, flying = () => on?.train === PLANE;
// Each ride remembers whether it's seen from outside. The plane is until you get into it.
const from = {train: localStorage.getItem('train-view') === 'outside', plane: localStorage.getItem('plane-view') !== 'cab'}, ride = () => flying() ? 'plane' : 'train';
export const outside = () => from[ride()];
// Out of the cab, or back into it.
export function step(to) {
  from[ride()] = to, localStorage.setItem(`${ride()}-view`, to ? 'outside' : 'cab');
  if (on) on.yaw = on.nod = 0, on.ahead = false, on.told = null, on.reach = undefined;
}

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
  const at = new Map(), noise = gl.getUniformLocation(p, 'u_noise');
  if (noise) gl.useProgram(p), gl.uniform1i(noise, NOISY);
  return {p, at: name => { if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name)); return at.get(name); }};
}
// Where each of these is, and how far it reaches, one after the other in memory.
const where = all => ({n: all.length, ...Object.fromEntries(['x', 'y', 'r'].map(k => [k, Float64Array.from(all, p => p[k])]))});
// The same for parts, and room for which of them to draw.
const listed = parts => parts && {where: where(parts), count: 0, many: new Int32Array(parts.length), from: new Int32Array(parts.length)};
// Corners with these many numbers each, on the card.
function load(gl, v, i, sizes, often = false) {
  const vao = gl.createVertexArray(), all = [gl.createBuffer(), i && gl.createBuffer()], stride = sizes.reduce((a, b) => a + b) * 4;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, all[0]), gl.bufferData(gl.ARRAY_BUFFER, v, often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  if (i) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, all[1]), gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  sizes.reduce((from, n, k) => { gl.enableVertexAttribArray(k), gl.vertexAttribPointer(k, n, gl.FLOAT, false, stride, from * 4); return from + n; }, 0);
  gl.bindVertexArray(null);
  return {vao, spots: all[0], many: i?.length ?? 0, free() { gl.deleteVertexArray(vao); for (const b of all) if (b) gl.deleteBuffer(b); }};
}
const solid = (gl, mesh) => load(gl, mesh.v.subarray(0, mesh.n * land.FLOATS), new Uint32Array(mesh.i), [3, 2, 2, 4, 4]);
// In parts too, or as one, with the nearest faces of each first from every side, see ordered(). `every` is how many corners one side takes.
const THING = [3, 2, 2, 4, 4];
function sided(gl, mesh, parts, i = mesh.i) {
  const v = mesh.v.subarray(0, mesh.n * land.FLOATS), every = i.length;
  if (!every) return Object.assign(solid(gl, mesh), {parts, every, ...listed(parts)});
  return Object.assign(load(gl, v, land.ordered(v, i, parts ? parts.flatMap(p => p.levels.map(l => [l.from, l.many])) : [[0, every]]), THING), {parts, every, many: every, ...listed(parts)});
}
function meshed(gl, mesh) {
  const {i, parts} = land.parted(mesh.v.subarray(0, mesh.n * land.FLOATS), land.FLOATS, mesh.i);
  return sided(gl, mesh, parts, i);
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

// What the shaders take their noise from. It stays on a unit of its own.
const NOISY = 7;
function grain(gl, none) {
  const t = gl.createTexture(), frame = gl.createFramebuffer(), {p} = program(gl, NOISE);
  gl.activeTexture(gl.TEXTURE0 + NOISY), gl.bindTexture(gl.TEXTURE_2D, t), gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, LATTICE, LATTICE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame), gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.viewport(0, 0, LATTICE, LATTICE), gl.useProgram(p), gl.bindVertexArray(none), gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null), gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.deleteFramebuffer(frame), gl.deleteProgram(p), gl.activeTexture(gl.TEXTURE0);
}
function setUp(canvas, key) {
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const r = rng('falling'), seeds = new Float32Array(1800 * 8);
  for (let k = 0; k < 1800; k++) { const at = [r(), r(), r()]; seeds.set([...at, 0, ...at, 1], k * 8); }
  const none = gl.createVertexArray();
  grain(gl, none);
  return dress({gl, many: gl.getExtension('WEBGL_multi_draw'), cabin: new Cabin(gl, program, load), fall: program(gl, FALL), dots: program(gl, DOTS), flat: program(gl, FLAT), away: program(gl, AWAY), sparks: load(gl, new Float32Array(DOTTED * 8), null, [4, 4], true), falls: load(gl, seeds, null, [4]), none,
    wake: solid(gl, land.wake()), sheet: picture(gl, sheet), lit: new Set(), lights: picture(gl, null), frame: gl.createFramebuffer(), colour: gl.createRenderbuffer(), deep: null,
    order: new Float64Array(2048)}, key);  // of what's drawn next, see draw()
}
// Gives the card the shaders and models of a biome. They're made again should you ride on another one's map.
function dress(card, key) {
  const {gl} = card, {key: known, train: look, map, air, plane} = biome(key);
  if (card.key === known) return card;
  for (const o of [card.ground, card.deepGround, card.things, card.sky, card.glass]) if (o) gl.deleteProgram(o.p);
  for (const m of [...card.models?.values() ?? [], ...card.flown?.all ?? []]) m.free();
  const ground = groundShader(look, plane), [[outside, inside], turning, frames] = [[cockpit.model(plane, false), cockpit.model(plane, true)], cockpit.propellers(plane), cockpit.frames(plane)].map(all => all.map(mesh => solid(gl, mesh)));
  card.cabin.fit(look.cabin);
  return Object.assign(card, {key: known, flown: {of: plane, outside, inside, turning, frames, all: [outside, inside, ...turning, ...frames]}, ground: program(gl, ground), deepGround: program(gl, [ground[0], DEEP_GROUND[1]]), things: program(gl, thingsShader(look)), sky: program(gl, skyShader(look, air.clouds)), glass: look.glass && program(gl, glassShader(look)),
    models: new Map([...map.autos, ...map.afloat, ...map.carved].map(art => [art, model(gl, art)])), afloat: new Set(map.afloat)});
}
// What voxel.js carves, in 3D. The smooth tube of a train that hangs has an `end` in place of that, see cabland.js.
function model(gl, art) { const m = new land.Mesh(); art.end === undefined ? land.carved(m, art.size, art.paint) : land.tube(m, art.end); return solid(gl, m); }

// ---------- the land, and what's on it ----------

const plain = name => central(name) ? name.replace(/^(.+?-roof)-\d/, '$1') : name;  // a fan on a roof turns by changing its name, which isn't worth making it all again for
// Whether a city still looks as it did when these houses were made.
const same = (had, s, all) => had?.names.length === all.length && all.every((t, k) => (t.name === had.names[k] || plain(t.name) === plain(had.names[k])) && (s.dusk.get(t.group) > .5) === had.asleep[k]);
// The houses of a city as they are and as simpler ones, and where it is. A data center is simple as it is.
function city(gl, s, all) {
  const [near, plain] = central(all[0].name) ? [sided(gl, land.houses(s, all))] : [false, true].map(far => sided(gl, land.houses(s, all, far))), [l, r, t, b] = [[Math.min, 'x', 0], [Math.max, 'x', 3], [Math.min, 'y', 0], [Math.max, 'y', 3]].map(([f, k, more]) => f(...all.map(o => o[k])) + more);
  return {names: all.map(t => t.name), asleep: all.map(t => s.dusk.get(t.group) > .5), near, plain: plain ?? near, x: (l + r) / 2, y: (t + b) / 2, r: Math.hypot(r - l, b - t) / 2, free() { near.free(), plain?.free(); }};
}
// Brings what's on the card up to date with the map on show. The land is only made again when it's another one.
function settle(s) {
  const {card} = on, {gl} = card, map = s.site;
  if (on.land !== map.land) {
    dress(card, map.land.biome);
    for (const o of [on.ground, on.still, on.small, on.detailed, on.pools, on.glass?.o]) o?.free();
    for (const t of [on.streets, on.shade, on.album]) if (t) gl.deleteTexture(t);
    const made = land.build(map, on.names, s.things, s.trains.up);
    Object.assign(on, {land: map.land, glass: made.glass && {o: load(gl, made.glass.v.subarray(0, made.glass.n * land.FLOATS), new Uint32Array(made.glass.i), THING, true), panes: land.panes(made.glass)}, at: made.at, mouths: made.mouths, inside: made.inside, of: made.streets.of, ground: Object.assign(load(gl, made.ground.v, made.ground.i, [3, 3]), {parts: made.ground.parts, ...listed(made.ground.parts)}), still: meshed(gl, made.mesh), small: meshed(gl, made.small), detailed: sided(gl, made.detailed.mesh, made.detailed.parts), pools: solid(gl, made.pools),
      streets: picture(gl, made.streets.canvas, true), shade: picture(gl, made.shade, true), album: picture(gl, made.album), meteors: new Meteors(map)});
    made.streets.canvas.width = made.shade.width = made.album.width = 0;
  }
  for (const art of s.trains.coaches) if (!card.models.has(art)) card.models.set(art, model(gl, art));  // whatever trains the map has
  if (on.scene === s && s.clock - on.seen < .4 && s.clock >= on.seen) return;
  on.seen = s.clock;
  if (on.scene !== s) on.sets = land.sorted(s);
  if (on.scene?.site !== s.site) { for (const o of on.cities.values()) o.free(); on.cities.clear(); }
  for (const [name, all] of on.sets) {
    const had = on.cities.get(name);
    if (same(had, s, all)) continue;
    had?.free();
    on.cities.set(name, city(gl, s, all));
    gl.bindTexture(gl.TEXTURE_2D, card.lights);
    land.light(card.lit, new Set(all.map(t => t.name)), (x, y, image) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, image));
  }
  for (const [name, o] of on.cities) if (!on.sets.has(name)) o.free(), on.cities.delete(name);
  on.towns = {...where([...on.cities.values()]), all: [...on.cities.values()]};
  on.scene = s;
}

// ---------- each picture ----------

// Moves the map on, but for where its trains and cars are. The view asks for those itself, see Traffic.
function stir(s, dt) {
  const {tick} = s;
  s.tick = null, s.step(dt), s.tick = tick;
  if ((on.eased += dt) > .5) s.ease(on.eased), on.eased = 0;  // only the lights of cities that fall asleep, which take a while
}

// You keep looking where you turned to, until a double click brings you back to the front.
function aim(dt) {
  if (on.ahead) for (const k of ['yaw', 'nod']) on[k] = calm() || Math.abs(on[k]) < .004 ? 0 : on[k] * (1 - Math.min(1, dt * 7));
  if (on.ahead && !on.yaw && !on.nod) on.ahead = false;
  if (on.keysTurn) on.ahead = false, on.yaw = turned(on.yaw + on.keysTurn * dt * 1.3);
}
const mixed = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), dark = [21, 17, 29].map(v => v / 255);
// Where the eyes are, and which way they look, in the cab.
function look(s, dt) {
  const n = Math.min(on.train, s.trains.many - 1), d = s.trains.front(n), was = on.d, here = on.at(d + SEAT, .45), ahead = on.at(d + SEAT + 1.1, .45), long = s.site.rail.long;
  const moved = was === undefined ? 0 : ((d - was + long / 2) % long + long) % long - long / 2, pace = dt > 0 ? Math.max(0, Math.min(4, moved / dt)) : 0;
  on.d = d;
  on.push = (on.push ?? 0) + ((dt > 0 ? (pace - on.pace) / dt : 0) - (on.push ?? 0)) * Math.min(1, dt * 5);
  on.pace = on.pace + (pace - on.pace) * Math.min(1, dt * 12);
  const bend = Math.atan2(Math.sin(ahead.way - here.way), Math.cos(ahead.way - here.way)), still = calm(), lean = still ? 0 : bend * .1 * Math.min(1, on.pace / 2);
  on.lean += (lean - on.lean) * Math.min(1, dt * 3);
  const shake = still ? 0 : Math.sin(d * 17.5) * .0022 * Math.min(1, on.pace), way = here.way + bend * .35 + on.yaw, nod = Math.atan2(ahead.z - here.z, 1.1) * .8 + on.nod - .035;
  const [c, w, e, f] = [Math.cos(way), Math.sin(way), Math.cos(nod), Math.sin(nod)], [a, b] = [Math.cos(on.lean), Math.sin(on.lean)];
  const go = [c * e, w * e, f], side = [-w, c, 0], up = [-c * f, -w * f, e];
  return {n, d, eye: [here.x, here.y, here.z + s.trains.up + EYE + shake], go, flat: side, side: side.map((v, k) => v * a + up[k] * b), up: up.map((v, k) => v * a - side[k] * b), ahead: [Math.cos(here.way + bend * .5), Math.sin(here.way + bend * .5), Math.sin(nod - on.nod)], dug: on.inside(d + SEAT), way: here.way + bend * .35};
}
// How far round you can turn: all the way from outside.
const turned = yaw => outside() ? yaw : Math.max(-TURN, Math.min(TURN, yaw)), nodded = nod => outside() ? Math.max(-.9, Math.min(flying() ? .7 : .4, nod)) : Math.max(-NOD, Math.min(NOD, nod));
// How you look after dragging so far to the right and down. You take hold of what you see, so it comes along: all that's before you, or from outside the train itself, which turns.
export const dragged = ({yaw, nod}, x, y) => outside() ? {yaw: turned(yaw + x * 2.2), nod: nodded(nod - y * 1.4)} : {yaw: turned(yaw - x * 1.4), nod: nodded(nod + y)};
// The same from outside: behind the train, over the track that it has passed, and as far round it as you turn. In a tunnel there's no room to do so.
function chase(s, dt, {n, d}) {
  const {coaches, gap, up} = s.trains, {land: {high, hung}} = s.site, long = coaches.length * gap, mid = on.at(d - (coaches.length - 1) * gap / 2, .8), tail = d - long + gap / 2 - BEHIND, last = on.at(tail, .8);
  const track = [];
  let dug = false;
  for (let k = tail - .6; k < d + 3.5; k += .5) track.push(on.at(k)), dug ||= on.inside(k) > 0;
  on.low = on.low === undefined ? +dug : on.low + (dug - on.low) * Math.min(1, dt * 2.6);
  const free = 1 - on.low * on.low * (3 - 2 * on.low), to = [mid.x, mid.y, mid.z + up + .35], from = [last.x - to[0], last.y - to[1], last.z + up + .62 - to[2] + ((hung ? UNDER : OVER) - .62) * free];
  // Dragging goes round the middle of the train. In a tunnel the eyes may look up as steeply as it climbs, or they'd be above its roof.
  const flat = Math.hypot(from[0], from[1]), far = Math.hypot(...from), a = Math.atan2(from[1], from[0]) + (on.yaw + (hung ? ASIDE : 0)) * free, b = Math.max(-.05 - 1.3 * (1 - free), Math.min(1.35, Math.atan2(from[2], flat) - on.nod * free)), way = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
  const reach = room(s, dt, to, way, far, free < .5), eye = to.map((v, k) => v + way[k] * reach);
  // Trees keep off the line, so away from it you look over them.
  const off = Math.min(1, Math.max(0, Math.min(...track.map(p => Math.hypot(p.x - eye[0], p.y - eye[1]))) - 1.2) / 1.2);
  eye[2] = Math.max(eye[2], (high(eye[0], eye[1]) / 16 + .3 + 2.5 * off * off * (3 - 2 * off)) * free + eye[2] * (1 - free));
  const go = to.map((v, k) => v - eye[k]), l = Math.hypot(...go), [x, y, z] = go.map(v => v / l), h = Math.hypot(x, y), side = [-y / h, x / h, 0];
  return {n, d, eye, go: [x, y, z], flat: side, side, up: [-x * z / h, -y * z / h, h], ahead: [x, y, z], dug: on.inside(tail), way: mid.way};
}
// How far out of the middle of the train the eyes can be, with no house before them. They come closer sooner than they go back.
function room(s, dt, to, way, far, free) {
  const reach = far * (free ? 1 : clear(s, to, way, far));
  return on.reach = on.reach === undefined || free ? reach : on.reach + (reach - on.reach) * Math.min(1, dt * (reach < on.reach ? 9 : 2));
}
// The eyes for a ride in the plane.
function fly(s, dt) {
  const {plane} = s, d = plane.now(), still = calm(), high = (x, y) => plane.ground(x, y) + .35;
  return {n: PLANE, d, ...outside() ? cockpit.chase(plane, d, on, still, (...way) => room(s, dt, ...way), high) : cockpit.seat(plane, d, on, still, seated(planeOf(s.site.land.biome)))};
}
// How much of the way out of the middle of the train is clear of houses.
function clear(s, [x, y, z], way, far) {
  if (on.walls?.of !== s.things) on.walls = Object.assign(s.things.filter(t => WHERE[t.name]?.[6] > 1).map(t => { const [, , , h, , , w, d] = WHERE[t.name]; return [t.x - .3, t.y - .3, t.x + w + .3, t.y + d + .3, ((t.z ?? 0) + h - (w + d) * 8) / 16 + .3]; }), {of: s.things});
  const near = on.walls.filter(([l, t, r, b]) => l < x + far && r > x - far && t < y + far && b > y - far);
  for (let f = .15; f < 1; f += .03) { const [p, q, h] = [x + way[0] * far * f, y + way[1] * far * f, z + way[2] * far * f]; if (near.some(([l, t, r, b, top]) => p > l && p < r && q > t && q < b && h < top)) return Math.max(.3, f - .05); }
  return 1;
}
function matrix({eye, go, side, up}, wide, high) {
  const dot = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]), [p, q] = [(FAR + NEAR) / (FAR - NEAR), 2 * FAR * NEAR / (FAR - NEAR)], row = [side.map(v => v / wide), up.map(v => v / high)];
  return new Float32Array([row[0][0], row[1][0], go[0] * p, go[0], row[0][1], row[1][1], go[1] * p, go[1], row[0][2], row[1][2], go[2] * p, go[2], dot(side) / wide, dot(up) / high, dot(go) * p - q, dot(go)]);
}

// How foggy it is, from 0 to 1, and whether that's gloomy: what the weather says, unless the biome knows better. And `more`, for its own shaders.
const murky = key => ({thick: weather.fog, gloomy: weather.gloomy, more: 0, ...biome(key).train.murk?.(weather)});
function draw(s, dt) {
  const {card, canvas} = on, {gl} = card, W = canvas.width, H = canvas.height, out = outside(), high = Math.tan(VIEW / 2), wide = high * W / H;
  aim(dt);
  const inner = flying() ? fly(s, dt) : look(s, dt), eye = out && !flying() ? chase(s, dt, inner) : inner, view = matrix(eye, wide, high), cab = !out && !flying();
  const [r, g, b, lamps] = daylight.now.light, tint = [r, g, b].map((v, k) => v + (1 - v) * on.meteors.flash * [.7, .5, .3][k]), grey = on.grey += ((murky(on.land.biome).gloomy ? 1 : 0) - on.grey) * Math.min(1, dt / 2), shade = c => c.map((v, k) => v * tint[k] + dark[k] * (1 - tint[k]));
  const {air, train: feel} = biome(on.land.biome), {colours: {clear, grey: dull, fog, night}, haze: murk} = feel, open = 1 - (feel.indoors?.(eye.eye, s.site) ?? 0);  // how much of the weather gets to you
  const thick = on.thick = feel.murk ? on.thick + (murky(on.land.biome).thick - on.thick) * Math.min(1, dt / 2) : weather.fog, [sky, top] = [0, 1].map(n => shade(mixed(mixed(clear[n], dull[n], grey), fog[n], thick)).map((v, k) => v * (1 + ((night?.[n][k] ?? 1) - 1) * lamps)));
  const more = on.more += (murky(on.land.biome).more - on.more) * Math.min(1, dt / 2), haze = air.haze * (murk.still + open * (weather.rain * murk.rain + weather.snow * murk.snow + thick * murk.fog)), deep = eye.dug > 0 ? Math.min(1, eye.dug * 1.5) : 0, gale = calm() ? 0 : feel.gale?.(weather) ?? 0, own = feel.own?.(weather) ?? 0;
  const glass = cab ? card.cabin.glass(tint, deep) : [0, 0, 0, 0], use = ({p, at}) => {
    gl.useProgram(p);
    gl.uniform3fv(at('u_eye'), eye.eye), gl.uniform2f(at('u_weather'), thick, own), gl.uniform3fv(at('u_ahead'), p === card.sky.p ? eye.go : eye.ahead), gl.uniform3fv(at('u_tint'), tint), gl.uniform3fv(at('u_sky'), sky), gl.uniform3fv(at('u_high'), top);
    gl.uniform4f(at('u_on'), lamps, Math.max(lamps * .75, deep * .8), depth(), s.clock % 3600), gl.uniform1f(at('u_fog'), haze), gl.uniform1f(at('u_more'), more), gl.uniform1f(at('u_gale'), gale), gl.uniform4fv(at('u_glass'), glass), gl.uniformMatrix4fv(at('u_view'), false, view);
    return at;
  };
  const show = (o, from = 0) => { gl.bindVertexArray(o.vao), gl.drawElements(gl.TRIANGLES, o.many, gl.UNSIGNED_INT, from * 4); };
  // From above, what's in view is between two lines from the eyes, through the corners of the picture. Looking far down, or up, there's something to see on every side.
  const front = Math.atan2(eye.go[1], eye.go[0]), corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => { const [x, y] = [0, 1].map(k => eye.go[k] + eye.side[k] * a * wide + eye.up[k] * b * high); return Math.abs(Math.atan2(y * Math.cos(front) - x * Math.sin(front), x * Math.cos(front) + y * Math.sin(front))); });
  const half = Math.max(Math.atan(wide * 1.15 + .1), ...corners.map(a => a + .04)), [left, right] = [-1, 1].map(k => half > 1.5 ? [0, 0] : [-Math.sin(front + k * half) * -k, Math.cos(front + k * half) * -k]);
  const [ex, ey] = eye.eye, [lx, ly] = left, [rx, ry] = right, inView = (x, y, r) => (x - ex) * lx + (y - ey) * ly > -r && (x - ex) * rx + (y - ey) * ry > -r;
  // Where in its corners the order for this side of it begins. From within it's the way you look.
  const side = (p, off, every) => { const a = off > 0 ? Math.atan2(p.y - ey, p.x - ex) : front; return every * ((Math.round(a / (2 * Math.PI) * land.WAYS) + land.WAYS) % land.WAYS); };
  const lost = Math.min(FAR, 2.4 / haze), near = Math.max(1, 380 / H);  // nothing shows through this much haze. With fewer pixels, what's simpler can begin nearer
  // Puts those in view and nearer than `most` in `order`, nearest first, and gives how many. This goes over a thousand parts for every picture, so
  // it makes nothing new, and what's put in order is only a number for each: how far off it begins, and behind that which one it is.
  let {order} = card;
  const seen = ({n, x, y, r}, most) => {
    let count = 0;
    if (n > order.length) order = card.order = new Float64Array(n * 2);
    for (let k = 0; k < n; k++) {
      const dx = x[k] - ex, dy = y[k] - ey, reach = r[k];
      if (dx * lx + dy * ly <= -reach || dx * rx + dy * ry <= -reach) continue;
      const off = Math.sqrt(dx * dx + dy * dy) - reach;
      if (off < most) order[count++] = Math.round((off + 2e4) * 256) * 65536 + k;
    }
    order.subarray(0, count).sort();
    return count;
  };
  const which = k => order[k] % 65536, begins = k => Math.floor(order[k] / 65536) / 256 - 2e4;
  // The parts of something to draw, each as simple as it may be from here, and what draws them.
  const pick = (o, most = Infinity) => {
    const count = o.count = seen(o.where, most), {many, from} = o;
    for (let k = 0; k < count; k++) {
      const p = o.parts[which(k)], off = begins(k);
      let n = p.levels.length - 1;
      while (n && p.levels[n].off > off * near) n--;
      many[k] = p.levels[n].many, from[k] = (p.levels[n].from + (o.every ? side(p, off, o.every) : 0)) * 4;
    }
    return o;
  };
  const wander = ({vao, count, many, from}) => {
    if (!count) return;
    gl.bindVertexArray(vao);
    if (card.many) card.many.multiDrawElementsWEBGL(gl.TRIANGLES, many, 0, gl.UNSIGNED_INT, from, 0, count);
    else for (let k = 0; k < count; k++) gl.drawElements(gl.TRIANGLES, many[k], gl.UNSIGNED_INT, from[k]);
  };
  gl.bindFramebuffer(gl.FRAMEBUFFER, card.frame);
  gl.viewport(0, 0, W * 2, H * 2);
  gl.disable(gl.BLEND), gl.depthMask(true), gl.enable(gl.DEPTH_TEST), gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  const count = () => { if (debug() === 'overdraw') gl.enable(gl.STENCIL_TEST), gl.stencilFunc(gl.ALWAYS, 0, 255), gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); };  // counts how often each spot is painted

  // What the land or a mountain covers isn't worked out: after the cab, how far away those are comes first, which is quick, and then what shows of it all.
  // The same for buildings takes longer than it saves, and their nearest faces come first anyway.
  // The cab has the first hundredth of the depth for itself, and is always the same way round you, whichever way the train goes.
  const [c, w, e, f] = [Math.cos(on.yaw), Math.sin(on.yaw), Math.cos(on.nod - .035), Math.sin(on.nod - .035)], seat = {go: [c * e, w * e, f], side: [-w, c, 0], up: [-c * f, -w * f, e]};
  count(), gl.depthRange(0, .01), cab && card.cabin.draw(s, on, eye, dt, head => matrix({eye: head, ...seat}, wide, high), {tint, lamps, deep, slim: wide < .56});
  gl.depthRange(.01, 1);

  let at;
  // Where something is, and where its front, its right and its top are to it. A train goes up a slope with its walls upright.
  const put = (x, y, z, turn) => { gl.uniform3f(at('u_place'), x, y, z), gl.uniformMatrix3fv(at('u_turn'), false, turn); };
  const place = (x, y, z, way, tilt = 0) => { const c = Math.cos(way), s = Math.sin(way); put(x, y, z, [c, s, tilt, -s, c, 0, 0, 0, 1]); };
  const mouths = () => { gl.uniform3fv(at('u_right'), eye.flat), gl.uniform1i(at('u_many'), on.mouths.length), on.mouths.length && gl.uniform4fv(at('u_mouths'), on.mouths.flat()), place(0, 0, 0, 0); };
  gl.disable(gl.STENCIL_TEST), gl.colorMask(false, false, false, false);
  at = use(card.deepGround), wander(pick(on.ground));
  gl.colorMask(true, true, true, true), count();

  at = use(card.things);
  [card.sheet, card.lights, on.album].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k), gl.bindTexture(gl.TEXTURE_2D, t); });
  gl.uniform1i(at('u_sheet'), 0), gl.uniform1i(at('u_lights'), 1), gl.uniform1i(at('u_album'), 2);
  mouths();
  for (let k = 0, all = seen(on.towns, lost); k < all; k++) { const o = on.towns.all[which(k)], off = begins(k), m = off * near > PLAIN ? o.plain : o.near; show(m, side(o, off, m.every)); }
  wander(pick(on.still, lost)); wander(pick(on.detailed, lost)); wander(pick(on.small, Math.min(SMALL, lost)));
  for (let n = 0; n < s.trains.many; n++) {
    const {coaches, gap} = s.trains, front = s.trains.front(n), reach = coaches.length / 2 * gap, middle = on.at(front - reach + gap / 2);
    if (Math.hypot(middle.x - ex, middle.y - ey) > SEEN + reach) continue;  // most of them are somewhere else
    coaches.forEach((art, k) => {
      if (n === eye.n && !k && !out) return;  // you're in this one
      const p = on.at(front - k * gap, .5);
      if (Math.hypot(p.x - ex, p.y - ey) < SEEN && inView(p.x, p.y, 1.2)) place(p.x, p.y, p.z + s.trains.up, p.way, s.trains.climb(front - k * gap)), show(card.models.get(art));
    });
  }
  on.traffic.each(s, (x, y, art) => Math.hypot(x - ex, y - ey) < (card.afloat.has(art) ? SAILS : SEEN) && inView(x, y, 1.2), (art, x, y, z, way, ahead) => {
    if (!card.afloat.has(art)) return place(x, y, z / 16, way), show(card.models.get(art));
    const swell = calm() ? 0 : s.clock * 1.4 + x * 3;
    place(x, y, Math.sin(swell) * .02 - .06, way, Math.sin(swell * .7) * .03), show(card.models.get(art));
    if (ahead) place(x, y, .02, ahead < 0 ? way + Math.PI : way), show(card.wake);
  });
  const p = s.plane.at(s.plane.now()), {x, y, z, way} = p, up = z - s.plane.ground(x, y);
  if (flying() || Math.hypot(x - ex, y - ey) < SAILS && inView(x, y, 1.2)) {
    const {flown} = card, roll = eye.roll ?? p.lean, as = cockpit.turn(p, roll);
    put(x, y, z, as), show(flying() && !out ? flown.inside : flown.outside);
    if (flown.frames.length) show(flown.frames[beat(flown.of, s.clock)]);
    // Each propeller turns round its own middle, which is so far from that of the plane
    flown.turning.forEach((one, n) => { const {at} = flown.of.propellers[n], [px, py, pz] = [x, y, z].map((v, k) => v + (at[0] * as[k] + at[1] * as[k + 3] + at[2] * as[k + 6]) / 16); put(px, py, pz, cockpit.turn(p, roll + (calm() ? 0 : s.clock * cockpit.SPIN % (2 * Math.PI)))), show(one); });
  }
  place(0, 0, 0, 0);

  at = use(card.ground), gl.uniform4f(at('u_plane'), x + FALLS[0] * up, y + FALLS[1] * up, Math.cos(way), Math.sin(way));
  gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, on.streets);
  gl.activeTexture(gl.TEXTURE1), gl.bindTexture(gl.TEXTURE_2D, on.shade);
  gl.uniform1i(at('u_streets'), 0), gl.uniform1i(at('u_shade'), 1), gl.uniform4fv(at('u_of'), on.of);
  wander(on.ground);

  at = use(card.sky);
  gl.depthMask(false);
  gl.uniform3fv(at('u_side'), eye.side), gl.uniform3fv(at('u_up'), eye.up), gl.uniform2f(at('u_wide'), wide, high), gl.uniform4f(at('u_air'), weather.kind === 'off' || !air.clouds ? 0 : Math.max(weather.cloud, thick), grey, s.clock * weather.wind[0] * .0012 % 512, s.clock * weather.wind[1] * .0012 % 512);
  gl.bindVertexArray(card.none), gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthMask(true);

  if (lamps) {
    at = use(card.things), place(0, 0, 0, 0);
    [card.sheet, card.lights, on.album].forEach((t, k) => { gl.activeTexture(gl.TEXTURE0 + k), gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.enable(gl.BLEND), gl.blendFunc(gl.ONE, gl.ONE), gl.depthMask(false);
    show(on.pools);
  }

  // What comes down, or goes up: rain or snow as the weather says, unless the biome has something of its own in the air.
  const wet = weather.rain >= weather.snow, drop = feel.falls?.(weather) ?? {much: Math.max(weather.rain, weather.snow), speed: wet ? 9 : .9, long: wet ? .22 : 0, ink: wet ? [.78, .86, .95, .42] : [1, 1, 1, .95]};
  for (const one of [drop].flat()) if (one.much * open > .02 && eye.dug < 0) {
    const blown = s.clock * (one.blow ?? weather.wind[0] * .03);
    at = use(card.fall);
    gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA), gl.depthMask(false);
    gl.uniform3f(at('u_fall'), s.clock * one.speed, blown, blown * .3), gl.uniform1f(at('u_long'), one.long), gl.uniform1f(at('u_slant'), one.slant ?? 0), gl.uniform1f(at('u_near'), one.near ?? .5), gl.uniform4f(at('u_ink'), ...one.ink);
    gl.bindVertexArray(card.falls.vao);
    const many = Math.floor(1800 * Math.min(1, one.much * open)) * 2;
    one.long ? gl.drawArrays(gl.LINES, 0, many) : gl.drawArrays(gl.POINTS, 0, many);
  }
  if (on.meteors.step(dt, weather.kind, eye.eye, Math.atan2(eye.go[1], eye.go[0])) + on.meteors.fume(s.clock, eye.eye, haze, shade, sky) && eye.dug < 0) {
    const {dots, many} = on.meteors;
    at = use(card.dots);
    gl.disable(gl.BLEND), gl.depthMask(true), gl.uniform1f(at('u_scale'), H / high);
    gl.bindVertexArray(card.sparks.vao), gl.bindBuffer(gl.ARRAY_BUFFER, card.sparks.spots), gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots, 0, many * 8), gl.drawArrays(gl.POINTS, 0, many);
  }
  // What's see-through comes last, both sides of it, the furthest first. What's solid and nearer hides it, and it hides nothing itself.
  const panes = on.glass && on.glass.panes(eye.eye, Math.min(lost, FAR), inView);
  if (panes?.many) {
    at = use(card.glass);
    gl.enable(gl.BLEND), gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA), gl.depthMask(false);
    gl.bindVertexArray(on.glass.o.vao), gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, panes.i, 0, panes.many), gl.drawElements(gl.TRIANGLES, panes.many, gl.UNSIGNED_INT, 0);
    gl.depthMask(true);
  }
  gl.bindVertexArray(null);
  gl.depthRange(0, .01), cab && card.cabin.pane(deep), gl.depthRange(0, 1);
  if (debug() === 'overdraw') heatmap(card);
  const said = flying() ? above(s, eye.d) : stopping(s, eye.n);
  if (on.told !== said) $('cab-said').textContent = on.told = said;
  // Drawn at twice the size, and every four of those make one pixel.
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, card.frame), gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  if (debug() !== 'depth') return gl.blitFramebuffer(0, 0, W * 2, H * 2, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  gl.viewport(0, 0, W, H), gl.disable(gl.DEPTH_TEST), gl.disable(gl.BLEND), gl.useProgram(card.away.p);
  gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, card.deep), gl.uniform1i(card.away.at('u_deep'), 0), gl.uniform2f(card.away.at('u_reach'), NEAR, FAR);
  gl.bindVertexArray(card.none), gl.drawArrays(gl.TRIANGLES, 0, 3), gl.bindVertexArray(null), gl.bindTexture(gl.TEXTURE_2D, null);
}

// Where a train is, and where the plane is, in words.
function stopping(s, n) {
  const {stopped, from, to} = s.trains.leg(n);
  return `${stopped ? 'Now at' : 'Next stop'} ${on.names.get((stopped ? from : to).key) ?? ''}`;
}
function above(s, d) {
  const {key, there} = s.plane.over(d);
  return `${there ? 'Over' : 'Next city'} ${on.names.get(key) ?? ''}`;
}

// Paints over the picture how often each spot of it was painted. What a shader leaves out, such as the corners round a tree, isn't counted.
function heatmap({gl, flat, none}) {
  gl.useProgram(flat.p), gl.bindVertexArray(none), gl.disable(gl.DEPTH_TEST), gl.disable(gl.BLEND), gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
  HEAT.forEach((ink, k) => {
    gl.stencilFunc(k === HEAT.length - 1 ? gl.LEQUAL : gl.EQUAL, k + 1, 255);
    gl.uniform3fv(flat.at('u_ink'), [1, 3, 5].map(n => parseInt(ink.slice(n, n + 2), 16) / 255)), gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  gl.disable(gl.STENCIL_TEST), gl.bindVertexArray(null);
}

// ---------- getting on and off ----------

// How large the view is on the page. That's only asked again once it has changed, as the page may have to be laid out to tell.
const area = () => on.area ??= {w: $('cab').clientWidth, h: $('cab').clientHeight};
function size() {
  const {card, canvas} = on, {gl} = card, {w, h} = area(), dot = dotted(h), [W, H] = [w, h].map(v => Math.max(2, Math.ceil(v / dot)));
  if (canvas.width === W && canvas.height === H && on.sized) return;
  on.sized = true;
  Object.assign(canvas, {width: W, height: H}), Object.assign(canvas.style, {width: `${W * dot}px`, height: `${H * dot}px`});
  gl.bindFramebuffer(gl.FRAMEBUFFER, card.frame);
  gl.bindRenderbuffer(gl.RENDERBUFFER, card.colour), gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W * 2, H * 2);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, card.colour);
  // How far away each spot is can be read back, for the settings' view of it.
  gl.deleteTexture(card.deep), card.deep = gl.createTexture(), gl.activeTexture(gl.TEXTURE0), gl.bindTexture(gl.TEXTURE_2D, card.deep);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH24_STENCIL8, W * 2, H * 2);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, card.deep, 0), gl.bindTexture(gl.TEXTURE_2D, null);
}
function tick(at) {
  if (!on) return;
  on.going = requestAnimationFrame(tick);
  const s = on.now(), {gl} = on.card;
  if (!s?.trains || !area().w || gl.isContextLost()) return void (on.last = at);  // the map is being made, or isn't on show
  if (!due('train', at, on.last)) return;
  const dt = Math.max(0, Math.min(.1, (at - on.last) / 1000));
  on.last = at;
  during('train', () => { stir(s, dt), drift(dt, s), settle(s), size(), draw(s, dt); }, gl);
}

// Gets on train `n` of the map that `now()` gives, or on the PLANE. `names` has what each city is called. False where the browser can't draw it.
export function board(n, now, names) {
  leave();
  const box = $('cab'), canvas = document.createElement('canvas');
  let card = null;
  try { card = setUp(canvas, now()?.site?.land.biome); } catch (e) { console.error(e); }
  if (!card) return false;
  box.prepend(canvas);
  on = {train: n, now, names, card, canvas, cities: new Map(), traffic: new land.Traffic(), yaw: 0, nod: 0, keysTurn: 0, pace: 0, lean: 0, eased: 0, grey: +murky(now().site.land.biome).gloomy, thick: murky(now().site.land.biome).thick, more: murky(now().site.land.biome).more, last: performance.now(), stop: new AbortController()};
  box.hidden = false, box.classList.toggle('flying', flying()), box.setAttribute('aria-label', `View from the ${ride()}`);
  const {signal} = on.stop, mine = on, watch = new ResizeObserver(() => { mine.area = null; });
  watch.observe(box), signal.addEventListener('abort', () => watch.disconnect());
  box.addEventListener('pointerdown', e => {
    if (e.button) return;
    const {yaw, nod} = mine, reach = VIEW / box.clientHeight;
    box.setPointerCapture(e.pointerId);
    const move = f => { mine.ahead = false, Object.assign(mine, dragged({yaw, nod}, (f.clientX - e.clientX) * reach, (f.clientY - e.clientY) * reach)); };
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

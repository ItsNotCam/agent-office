// What the weather does to a ride: the light, the sky's colours and the haze, what comes down, and meteors. `on` is what goes with the ride, see cab.js,
// and what's here of the weather comes and goes in it: `on.air`.
import {biome} from './biomes.js';
import {MOST, Meteors} from './cabmeteors.js';
import {calm} from './common.js';
import * as daylight from './daylight.js';
import {depth} from './snow.js';
import {now as weather} from './weather.js';

const mixed = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), dark = [21, 17, 29].map(v => v / 255);
const EASE = 2;  // seconds in which what a biome makes of the weather comes and goes

// How foggy it is, from 0 to 1, and whether that's gloomy: what the weather says, unless the biome knows better. And `more`, for its own shaders.
const murky = key => ({thick: weather.fog, gloomy: weather.gloomy, more: 0, ...biome(key).train.murk?.(weather)});
// How it is when you get on.
export const begin = key => { const {thick, gloomy, more} = murky(key); return {thick, grey: +gloomy, more}; };
// Another map is on show.
export const arrive = map => new Meteors(map);
// The eyes, moved by whatever shakes them.
export const shaken = (on, s, eye) => eye;

// All of it for one picture, moved on by `dt`: `tint` is the light, `lamps` how many of them are on, `shade` a colour in that light, `sky` and `top` the sky's colours low and high, `haze` how thick
// the air is, `open` how much of the weather gets to you, `deep` how far you are inside a tunnel, and `tell` gives the shaders theirs.
export function around(on, s, eye, dt) {
  const {biome: key} = on.land, {air, train: feel} = biome(key), {colours: {clear, grey: dull, fog, night}, haze: murk} = feel, to = murky(key), had = on.air, ease = Math.min(1, dt / EASE);
  const [r, g, b, lamps] = daylight.now.light, tint = [r, g, b].map((v, k) => v + (1 - v) * on.meteors.flash * [.7, .5, .3][k]), shade = c => c.map((v, k) => v * tint[k] + dark[k] * (1 - tint[k]));
  const grey = had.grey += ((to.gloomy ? 1 : 0) - had.grey) * ease, thick = had.thick = feel.murk ? had.thick + (to.thick - had.thick) * ease : weather.fog, more = had.more += (to.more - had.more) * ease;
  const open = 1 - (feel.indoors?.(eye.eye, s.site) ?? 0), [sky, top] = [0, 1].map(n => shade(mixed(mixed(clear[n], dull[n], grey), fog[n], thick)).map((v, k) => v * (1 + ((night?.[n][k] ?? 1) - 1) * lamps)));
  const haze = air.haze * (murk.still + open * (weather.rain * murk.rain + weather.snow * murk.snow + thick * murk.fog)), deep = eye.dug > 0 ? Math.min(1, eye.dug * 1.5) : 0;
  const gale = calm() ? 0 : feel.gale?.(weather) ?? 0, own = feel.own?.(weather) ?? 0;
  const tell = (gl, at) => {
    gl.uniform2f(at('u_weather'), thick, own), gl.uniform3fv(at('u_tint'), tint), gl.uniform3fv(at('u_sky'), sky), gl.uniform3fv(at('u_high'), top);
    gl.uniform4f(at('u_on'), lamps, Math.max(lamps * .75, deep * .8), depth(), s.clock % 3600), gl.uniform1f(at('u_fog'), haze), gl.uniform1f(at('u_more'), more), gl.uniform1f(at('u_gale'), gale);
  };
  return {tint, shade, lamps, sky, top, haze, thick, grey, open, deep, tell};
}
// What only the sky's shader asks: how much cloud there is, how grey, and how far it has blown.
export function above(gl, at, s, {thick, grey}) {
  const {clouds} = biome(s.site.land.biome).air, [u, v] = weather.wind.map(w => s.clock * w * .0012 % 512);
  gl.uniform4f(at('u_air'), weather.kind === 'off' || !clouds ? 0 : Math.max(weather.cloud, thick), grey, u, v);
}

// What's in the air, after all that's solid. `use` picks a program of the card's and tells it about this picture.
export function falls(on, s, eye, dt, {haze, shade, sky, open}, use, scale) {
  const {card} = on, {gl} = card, feel = biome(on.land.biome).train;
  // What comes down, or goes up: rain or snow as the weather says, unless the biome has something of its own in the air.
  const wet = weather.rain >= weather.snow, drop = feel.falls?.(weather) ?? {much: Math.max(weather.rain, weather.snow), speed: wet ? 9 : .9, long: wet ? .22 : 0, ink: wet ? [.78, .86, .95, .42] : [1, 1, 1, .95]};
  for (const one of [drop].flat()) if (one.much * open > .02 && eye.dug < 0) {
    const blown = s.clock * (one.blow ?? weather.wind[0] * .03), at = use(card.fall);
    gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA), gl.depthMask(false);
    gl.uniform3f(at('u_fall'), s.clock * one.speed, blown, blown * .3), gl.uniform1f(at('u_long'), one.long), gl.uniform1f(at('u_slant'), one.slant ?? 0), gl.uniform1f(at('u_near'), one.near ?? .5), gl.uniform4f(at('u_ink'), ...one.ink);
    gl.bindVertexArray(card.falls.vao);
    const many = Math.floor(1800 * Math.min(1, one.much * open)) * 2;
    one.long ? gl.drawArrays(gl.LINES, 0, many) : gl.drawArrays(gl.POINTS, 0, many);
  }
  if (on.meteors.step(dt, weather.kind, eye.eye, Math.atan2(eye.go[1], eye.go[0])) + on.meteors.fume(s.clock, eye.eye, haze, shade, sky) && eye.dug < 0) {
    const {dots, many} = on.meteors, at = use(card.dots);
    gl.disable(gl.BLEND), gl.depthMask(true), gl.uniform1f(at('u_scale'), scale);
    gl.bindVertexArray(card.sparks.vao), gl.bindBuffer(gl.ARRAY_BUFFER, card.sparks.spots), gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots, 0, many * 8), gl.drawArrays(gl.POINTS, 0, many);
  }
}
export {MOST as DOTTED};

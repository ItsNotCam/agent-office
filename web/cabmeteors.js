// Meteors as you see them from a train's cab: shooting stars across the sky, and in a storm, burning rocks that hit the land. The map has its own, see meteors.js.
import {biome} from './biomes.js';
import {calm} from './common.js';
import {HOT, TAILS, WET} from './meteors.js';

export const MOST = 2600;  // dots
const any = (lo, hi) => lo + Math.random() * (hi - lo), ink = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), [FIRE, SPLASH] = [HOT, WET].map(all => all.map(ink)), STARS = TAILS.map(all => all.map(ink)), SMOKE = [[.42, .39, .44], [.3, .27, .33], [.2, .18, .23]];
const FUMES = [[.79, .47, .35], [.7, .67, .69], [.55, .53, .56]];  // a volcano's
const SKY = 260, PULL = 9, TAIL = 26;  // how far off the stars are, in tiles, how fast things fall, and how many dots there are behind each

// All that flies over one map. `line` is where the rails are, which nothing hits.
export class Meteors {
  constructor({land, rail: {line}}) {
    Object.assign(this, {land, hits: biome(land.biome).air.hits, line: line.filter((_, k) => k % 6 === 0), stars: [], rocks: [], bits: [], wait: .3, more: 3, clock: 0, flash: 0, dots: new Float32Array(MOST * 8), many: 0});
  }
  star(way, warm) {
    this.stars.push({round: way + any(-.85, .85), up: any(.2, .5), turn: any(.28, .6) * (Math.random() < .75 ? -1 : 1), sink: any(.08, .24), size: any(.8, 2), age: 0, life: any(.8, 1.5), inks: STARS[+warm]});
  }
  rock([x, y], way) {
    for (let k = 0; k < 12; k++) {
      const a = way + any(-.75, .75), d = any(11, 48), u = x + Math.cos(a) * d, v = y + Math.sin(a) * d, z = this.land.high(u, v) / 16;
      if (!Number.isFinite(z) || this.line.some(p => Math.hypot(p[0] - u, p[1] - v) < 2.6)) continue;
      const slant = any(-.6, .6), from = way + Math.PI / 2, go = [Math.cos(from) * slant, Math.sin(from) * slant, -1], long = Math.hypot(...go);
      return void this.rocks.push({at: [u, v, z], go: go.map(q => q / long), far: any(34, 46), v: any(17, 25), size: any(.22, .6), wet: this.land.field(this.land.pond, ...this.land.at(u, v)) > 0});
    }
  }
  toss(at, v, life, size, inks, pull = PULL) { if (this.bits.length < 1100) this.bits.push({at: [...at], v, life, size, inks, pull, age: 0}); }
  crash({at, size, wet}) {
    const force = 3 + size * 7;
    for (let k = 0; k < 40 + size * 90; k++) {
      const a = any(0, 6.283), out = any(.1, 1) * force * .7;
      this.toss(at, [Math.cos(a) * out, Math.sin(a) * out, any(.3, 1.25) * force], any(.5, 1.5), any(.04, .12), wet ? SPLASH : FIRE);
    }
    for (let k = 0; k < 40 + size * 70; k++) {  // a ball of fire that turns to smoke
      const a = any(0, 6.283), out = any(0, 1.6) * (1 + size);
      this.toss([at[0] + Math.cos(a) * size, at[1] + Math.sin(a) * size, at[2] + any(0, size * 2)], [Math.cos(a) * out, Math.sin(a) * out, any(.4, 2.2)], any(.7, 2.4), any(.14, .4) * (.5 + size), wet ? [...SPLASH.slice(0, 3), ...SPLASH.slice(1, 3)] : [...FIRE.slice(1, 5), ...SMOKE], -.3);
    }
    this.flash = Math.max(this.flash, wet ? .15 : .35 + size * .5);
  }
  // Moves it all on, and writes every dot: where, how large, and its colour. `eye` is where you are, and `way` the way you look.
  step(dt, kind, eye, way) {
    this.clock += dt, this.flash *= Math.exp(-dt * 5);
    const storm = kind > 1, on = !calm() && kind > 0;
    if (on && (this.wait -= dt) <= 0) {
      if (storm && this.hits && Math.random() < .72) this.rock(eye, way);
      else this.star(way, storm || Math.random() < .2);
      this.wait = this.more > 0 ? any(.06, .3) : storm ? any(.18, .7) : any(.15, .7);
      this.more = this.more > 0 ? this.more - 1 : Math.random() < .16 ? Math.floor(any(3, 8)) : 0;
    }
    this.many = 0;
    const dot = (x, y, z, size, c, a = 1) => { if (this.many < MOST) this.dots.set([x, y, z, size, c[0], c[1], c[2], a], this.many++ * 8); };
    this.stars = this.stars.filter(s => (s.age += dt) < s.life);
    for (const s of this.stars) for (let k = 0; k < TAIL * 2; k++) {
      const t = s.age - k * .009, f = k / TAIL / 2, fade = Math.min(1, (s.life - s.age) * 4);
      if (t < 0) break;
      const a = s.round + s.turn * t, b = s.up - s.sink * t, c = Math.cos(b) * SKY;
      dot(eye[0] + Math.cos(a) * c, eye[1] + Math.sin(a) * c, eye[2] + Math.sin(b) * SKY, (k ? 1.5 - f : 2.4) * s.size, s.inks[Math.min(4, Math.floor(f * 5))], (1 - f) * fade);
    }
    for (const r of this.rocks) {
      if ((r.far -= r.v * dt) <= 0) { this.crash(r); continue; }
      for (let k = TAIL * 3; k >= 0; k--) {
        const f = k / TAIL / 3, d = r.far + f * (4 + r.size * 9), wild = r.size * (k ? .35 + f * .5 : 0), [p, q, h] = r.at.map((v, n) => v - r.go[n] * d);
        dot(p + any(-wild, wild), q + any(-wild, wild), h + any(-wild, wild), r.size * (k ? .8 - f * .5 : 1.1), k ? FIRE[Math.min(6, Math.floor(f * 7))] : FIRE[0]);
      }
      if (Math.random() < dt * 30) this.toss(r.at.map((v, n) => v - r.go[n] * (r.far + 4)), [any(-.3, .3), any(-.3, .3), any(0, .4)], any(.6, 1.6), any(.12, .3) * (.5 + r.size), SMOKE, 0);
    }
    this.rocks = this.rocks.filter(r => r.far > 0);
    this.bits = this.bits.filter(b => (b.age += dt) < b.life);
    for (const b of this.bits) {
      b.v[2] -= b.pull * dt;
      for (let n = 0; n < 3; n++) b.at[n] += b.v[n] * dt;
      const f = b.age / b.life;
      dot(...b.at, b.size * (b.pull > 1 ? 1 - f * .5 : .7 + f * .8), b.inks[Math.min(b.inks.length - 1, Math.floor(f * b.inks.length))], b.pull > 1 ? 1 : 1 - f * f);
    }
    return this.many;
  }
  // The smoke over a volcano, if there is one, after what step() wrote. `shade` puts a colour in the light of the hour, and far off it's as the `sky`.
  fume(clock, eye, haze, shade, sky) {
    const {smoke} = this.land;
    if (!smoke) return 0;
    const {x, y, high} = smoke, top = this.land.high(x, y) / 16 + high / 10, off = Math.hypot(x - eye[0], y - eye[1]) * haze, lost = 1 - Math.exp(-off * off), before = this.many;
    if (lost > .97) return 0;
    const inks = FUMES.map(c => shade(c).map((v, k) => v + (sky[k] - v) * lost));
    for (let n = 0; n < 10; n++) {
      const t = (clock * .045 + n / 10) % 1, blown = t * t * 3.4 + Math.sin(t * 9 + n) * .12, fade = Math.min(1, t * 8) * (1 - t) ** .8 * .95, R = .22 + t * .95;
      for (let k = 0; k < 6 && this.many < MOST; k++) {  // each puff is a few dots
        const a = k * 2.4 + n, r = k ? R * .6 : 0;
        this.dots.set([x + blown + Math.cos(a) * r, y - blown + Math.sin(a) * r, top - .3 + t * 6.5 + Math.sin(k * 1.9 + n) * R * .45, R * (k ? .8 : 1.1), ...inks[t < .06 ? 0 : k % 2 + 1], fade], this.many++ * 8);
      }
    }
    return this.many - before;
  }
}

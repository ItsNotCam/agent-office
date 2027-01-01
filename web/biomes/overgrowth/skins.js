// What the overgrown city is made of as its passengers see it, drawn dot by dot: concrete, brick and broken glass with creepers over it, moss, rust, planks, tall grass. A face says what it's of and how
// large it is, see kit() in ../wasteland/kit.js, and SKINS draws it, as the `rock` of ride.js. PLAIN and ROCK have the numbers that kit() knows them by.
export const MADE = {PLAIN: 0, GRID: 1, BRICK: 2, GLASS: 3, SLAB: 4, MOSS: 5, RUST: 6, PLANK: 7, GRASS: 8, IVY: 9, ROCK: 10, LAMP: 11, PANES: 12, LEAFY: 13, POOL: 14, CLOTH: 15, OPEN: 16, ROAD: 17, SLATE: 18, ARCH: 19, YARD: 20};
const {GRID, BRICK, GLASS, SLAB, MOSS, RUST, PLANK, GRASS, IVY, ROCK, LAMP, PANES, LEAFY, POOL, CLOTH, OPEN, ROAD, SLATE, ARCH, YARD} = MADE;
export const LEAVES = [[34, 48, 26], [52, 72, 34], [76, 98, 42], [108, 128, 56]];

// `v_uv` is where on the face a spot is, in sixteenths of a tile, `v_data` how large that is (less than 0 for one that isn't square), what it's made of, and how fine its dots are plus a number of its own, and `v_kind`
// when its light comes on, its colour and how much light falls on it.
export const SKINS = `if (v_kind.z > .5) {
      int packed = int(v_kind.z), made = int(v_data.z + .5);
      vec3 ink = vec3(packed >> 16, packed >> 8 & 255, packed & 255) / 255., rust = vec3(.42, .22, .13), hole = vec3(.085, .095, .09);
      float dot_ = made == ${PANES} || made == ${LAMP} || made == ${GRASS} ? 2. : 1.25;
      vec2 size = abs(v_data.xy), d = floor(v_uv * dot_ + .001), u = (d + .5) / dot_, low = min(u, size - u);
      float own = floor(fract(v_data.w) * 97.), near = 1. - smoothstep(18., 46., far * floor(v_data.w)), grit = hash(d + own), t = 0., top = size.y - u.y;
      vec2 w = floor(vec2(v_at.x + v_at.y, v_at.z) * 20. + .001) / 1.25;  // where it is in the world, so that what grows goes on from one face to the next
      bool square = v_data.x > 0., glows = false, wall = made == ${GRID} || made == ${BRICK} || made == ${GLASS} || made == ${SLAB} || made == ${OPEN} || made == ${ARCH}, leafy = false;
      shine = 0., glow = vec3(0), flatness = v_kind.w > 1.03 ? .85 : .12, light = .75;
      if (made == ${BRICK} || made == ${ARCH}) {
        float line = floor(d.y / 2.), at = d.x + mod(line, 2.) * 2., n = floor(at / 4.);
        t = floor(hash(vec2(n, line + own)) * 2.6) - 1.;
        if (mod(d.y, 2.) < 1. && mod(at, 4.) < 1.) t = -2.;
        if (noise(w * .07) > .66) ink = mix(ink, vec3(.6, .57, .5), .55), t *= .5;  // plaster that's still there
      } else if (made == ${GRID} || made == ${SLAB} || made == ${GLASS} || made == ${OPEN}) {
        float stain = noise(w * vec2(.3, .07)), crack = abs(noise(w * .09 + 7.) - .5), lost = noise(w * .11 + 40.);
        t = stain > .68 ? -1. : stain < .2 ? 1. : 0.;
        if (crack < .012) t = -2.;
        if (lost > .8) ink *= vec3(.8, .72, .64), t = mod(d.y, 4.) < 1. ? -2. : -1.;  // where it has come off, and its iron shows
      }
      if (wall && made != ${SLAB} && size.x > 5.) {
        float many = max(1., floor(size.x / 8.5 + .2)), wide = size.x / many, n = floor(u.x / wide), storey = floor(u.y / 13.), luck = hash(vec2(n + own, storey * 3. + 1.));
        vec2 q = vec2(u.x - (n + .5) * wide, u.y - storey * 13.);
        bool in_ = made == ${GRID} ? abs(q.x) < wide * .5 - 1.6 && q.y > 3.6 && q.y < 11.6 : made == ${OPEN} ? q.y > 3.4 : made == ${GLASS} ? true : made == ${ARCH} ? abs(q.x) < 2.4 && q.y > 2. && q.y + abs(q.x) * .8 < 12. : abs(q.x) < 2.3 && q.y > 3.6 && q.y < 10.8;
        if (storey < 0. || storey * 13. + 12. > size.y + 1.) in_ = in_ && made == ${OPEN};
        if (made == ${GLASS}) {
          // Panes between thin bars, most of them gone.
          float a = floor(u.x / 4.4), b = floor(u.y / 6.5), left = hash(vec2(a + own, b)), blown = noise(w * .06 + 3.);
          vec2 r = vec2(u.x - a * 4.4, u.y - b * 6.5);
          if (r.x < .8 || r.y < .8) t = r.y < .8 && mod(b, 2.) < 1. ? 1. : -1.;
          else if (left < .16 + blown * .75) ink = hole * (left < .2 ? 1.7 : 1.), t = r.y < 1.8 ? 1. : 0.;
          else ink = mix(vec3(.21, .28, .28), vec3(.47, .52, .47), step(.62, fract((r.x + r.y * .7 + a * 3.) * .13)) * .6 + left * .3), t = 0.;
        } else if (in_) {
          ink = hole, t = 0.;
          if (made == ${OPEN}) { float deep = q.y - 3.4; ink = deep > 7.4 ? hole * .7 : mix(hole, vec3(.2, .19, .16), step(noise(w * vec2(.22, .5)), .5)); if (deep < 1.6 + noise(w * .25) * 2.4) ink = hash(d) > .5 ? vec3(.27, .25, .2) : vec3(.2, .24, .13); }
          else if (luck < .24 && q.y - 4. < (q.x + 2.3) * (luck < .12 ? 1.2 : .5)) ink = vec3(.38, .45, .43);                // what's left of the glass
          else if (luck > .84 && mod(d.y, 4.) > 1.) ink = vec3(.33, .26, .18);                                              // boards
          else if (luck > .64 && luck < .74) ink = q.x > 0. ? vec3(.4, .36, .28) : hole;                                    // a curtain
          else if (q.y < 5. && luck < .5) ink = vec3(.2, .27, .13);
        } else if (made == ${OPEN}) t = q.y > 2.6 ? 1. : t;
        else if (abs(q.x) < 3.4 && q.y > 2.4 && q.y <= 3.6) t = 1.;  // the sill, and what ran down from it
        else if (abs(q.x) < 2.3 && q.y <= 2.4 && luck > .5) t -= 1.;
      }
      if (made == ${RUST}) {
        float eaten = noise(w * vec2(.16, .24) + own) * .62 + noise(u * vec2(1.1, .7) + own) * .3 + (1. - u.y / size.y) * .2;
        t = noise(u * vec2(.14, .5) + own) > .62 ? 1. : 0.;
        if (eaten > .56) ink = mix(rust, vec3(.56, .33, .18), step(.6, noise(u * .7 + own))), t = eaten > .7 ? -1. : 0.; else if (eaten > .53) t = -1.;
        if (min(low.y, size.y) < 2. && low.y > 1. && mod(d.x, 6.) < 1.) t = 2.;
      } else if (made == ${PLANK}) {
        vec2 q = size.x > size.y ? u : u.yx;
        float n = floor(q.y / 3.2), m = q.y - n * 3.2;
        t = floor(hash(vec2(n, own + floor(q.x / 15.))) * 2.6) - 1.;
        if (m < .8) t = -3.;
      } else if (made == ${PANES}) {
        float many = max(1., floor(size.x / 8. + .3)), wide = size.x / many, m = u.x - floor(u.x / wide) * wide, luck = hash(vec2(floor(u.x / wide), own));
        if (min(m, wide - m) > .9 && low.y > .7) { ink = luck < .55 ? hole : vec3(.2, .25, .25); if (luck < .3 && u.y < (m - 1.) * .6) ink = vec3(.4, .46, .44); else if (luck > .7 && mod(m + u.y * .8, 7.) < 1.6) ink = vec3(.42, .5, .48); } else t = -1.;
      } else if (made == ${ROAD}) {
        float v = u.y - size.y * .5, green_ = noise(w * .1 + 9.);
        if (abs(v) < .8 && mod(u.x, 16.) < 9. && grit > .3) ink = vec3(.58, .5, .3);
        if (abs(noise(w * .12) - .5) < .02) t = -2.;
        if (green_ + grit * .12 > .62 || low.y < 1.5 + noise(w * .3) * 5.) leafy = true;
      } else if (made == ${SLATE}) {
        float n = floor(u.y / 3.);
        t = floor(hash(vec2(floor(u.x / 4. + mod(n, 2.) * .5), n + own)) * 2.6) - 1.;
        if (mod(d.y, 4.) < 1.) t = -2.;
        if (noise(w * .12 + 21.) > .74) ink = hole; else if (noise(w * .13) > .7) leafy = true;
      } else if (made == ${CLOTH}) t = noise(vec2(u.x * .5 + own, u.y * .08)) > .6 ? 1. : noise(u * .13 + own) > .62 ? -1. : 0.;
      else if (made == ${POOL}) {
        vec2 p = floor(v_at.xy * 20. + .001) / 20.;
        float wave = noise(p * vec2(3., 5.) + u_on.w * vec2(.4, .25)), pad = noise(p * 3.7 + 3.);
        ink = mix(vec3(.1, .2, .19), vec3(.2, .34, .31), floor(wave * 3.5) / 3.), t = wave > .74 ? 2. : 0.;
        if (pad > .66 && hash(floor(p * 5.)) > .3) ink = vec3(.3, .42, .19), t = pad > .74 ? 1. : 0.;
      } else if (made == ${YARD}) {
        vec2 p = floor(v_at.xy * 20. + .001) / 20.;
        float a = noise(p * 1.3), b_ = noise(p * 6.);
        t = b_ > .62 ? 1. : b_ < .34 ? -1. : 0.;
        if (a > .6) ink = mix(ink, vec3(.36, .4, .2), .75); else if (a < .24) ink *= .8;
      } else if (made == ${ROCK}) {
        vec3 o = floor(v_at * 20. + .001) / 20.;
        float chip = noise3(o * 4.1 + own), bed = noise3(o * 1.7);
        t = floor(chip * 4.) - 1.6;
        if (bed > .6) leafy = true;
      } else if (made == ${LAMP}) {
        vec2 q = u / size;
        if (min(size.x, size.y) > 2.6 && (low.x < .6 || low.y < .6 || abs(u.x - size.x * .5) < .3)) ink = vec3(.2, .15, .11);
        else glows = true, ink *= q.y > .55 ? 1. : .84;
      } else if (made == ${GRASS}) {
        // Blades that stand side by side, with air between them higher up.
        float blade = hash(vec2(d.x, own)), tall = size.y * (.3 + .7 * blade) * (.7 + .3 * noise(vec2(u.x * .3, own)));
        if (u.y > tall || u.y > size.y * .3 && hash(vec2(d.x * 3., own + 5.)) < .26) discard;
        float up = u.y / size.y;
        t = floor(up * 3.2 + blade * 1.6 - .9);
        if (blade > .8 && tall - u.y < 1.6) t = 2.;
      } else if (made == ${IVY}) {
        float row_ = floor(u.x), hang = size.y * (.22 + .78 * noise(vec2(row_ * .37 + own, 2.)) * (.6 + .4 * hash(vec2(row_, own))));
        if (top > hang || top > 2. && hash(vec2(row_, own + 3.)) < .3 || top > hang * .5 && hash(d + 3.) < .3) discard;
        leafy = true;
      } else if (made == ${LEAFY} || made == ${MOSS}) {
        leafy = made == ${LEAFY} || noise(w * .13 + noise(floor(v_at.xy * 20.) * .09) * 5.) > .34;
        if (!leafy) t = noise(u * .5 + own) > .6 ? -1. : 0.;
        if (leafy && made == ${LEAFY} && !(min(low.x, low.y) > .8) && hash(d + 9.) < .4) t = -2.;
      }
      else if (made == 0) t = noise(u * .35 + own) > .64 ? -1. : grit > .97 ? 1. : 0.;
      if (wall && max(size.x, size.y) > 9.) {
        // Creepers: curtains from every edge above, and others that climb.
        float drape = noise(vec2(w.x * .16, 3.)) * noise(vec2(w.x * .045, 11.)), rag = (noise(w * .6) - .5) * 9., climb = noise(vec2(w.x * .08, 29.)) - .5;
        leafy = top < max(1.4, (drape - .16) * 150.) + rag || u.y < climb * 130. + rag && size.y > 20. || noise(w * .085 + 61.) > .8;
        if (leafy && noise(w * .75 + 5.) < .27) leafy = false;
      }
      if (leafy) {
        float n = noise(w * .55 + 13.) * 3. + (grit - .5) * 1.3 + (v_kind.w - .8) * 1.6 + (noise(floor(v_at.xy * 20.) * .3) - .5) * 1.4;
        ink = CREEPERS[clamp(int(floor(n)), 0, 3)], t = 0.;
      }
      if (!glows) {
        if (!leafy && grit < .035) t -= 1.;
        if (!leafy && square && !wall && made != ${GRASS} && made != ${POOL} && made != ${YARD} && made != ${ROAD} && min(size.x, size.y) > 5.) { if (top < .9) t = max(t, 0.) + 1.; else if (min(low.x, low.y) < .8) t = -2.; }
        t = mix(clamp(t, -3., 2.), -.1, 1. - near);
        ink *= 1. + (t < 0. ? t * .17 : t * .15);
      }
      c = ink * (glows ? 1. : v_kind.w);
      if (glows) glow = c, shine = 1.;
    }`;

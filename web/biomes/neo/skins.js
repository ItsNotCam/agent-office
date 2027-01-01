// What the islands are made of as those on the train see them, drawn dot by dot: whitewash with blue shutters, thatch, clay tiles, teak, carved stone, limestone with streaks down it, lava. A face says what it's of and how
// large it is, see kit() in ../../kit.js, and `faces` draws it. PLAIN and ROCK have the numbers that kit() knows them by.
export const MADE = {PLAIN: 0, PLASTER: 1, HOUSE: 2, TEAK: 3, THATCH: 4, TILE: 5, STONE: 6, CARVED: 7, GOLD: 8, IVY: 9, ROCK: 10, LAMP: 11, PANES: 12, LEAFY: 13, POOL: 14, CLOTH: 15, STRIPES: 16, LAVA: 17, FALL: 18, SAND: 19, WICKER: 20, BAMBOO: 21, ASH: 22, LAWN: 23, PAINT: 24};
const {PLASTER, HOUSE, TEAK, THATCH, TILE, STONE, CARVED, GOLD, IVY, ROCK, LAMP, PANES, LEAFY, POOL, CLOTH, STRIPES, LAVA, FALL, SAND, WICKER, BAMBOO, ASH, LAWN, PAINT} = MADE;

// `v_uv` is where on the face a spot is, in sixteenths of a tile, `v_data` how large that is (less than 0 for one that isn't square), how fine its dots are and a number of its own from 0 to 96, `v_ink` its colour and what
// it's made of, and `v_kind.w` how much light falls on it.
export const faces = `int made = int(v_ink.a * 255. + .5);
      vec3 ink = v_ink.rgb;
      float dot_ = made == ${PANES} || made == ${LAMP} || made == ${PAINT} ? 2. : 1.25;
      vec2 size = abs(v_data.xy), d = floor(v_uv * dot_ + .001), u = (d + .5) / dot_, low = min(u, size - u);
      float own = floor(v_data.w + .5), near = 1. - smoothstep(18., 46., far * floor(v_data.z + .5)), grit = hash(d + own), t = 0., top = size.y - u.y;
      vec2 w = floor(vec2(v_at.x + v_at.y, v_at.z) * 20. + .001) / 1.25;  // where it is in the world, so that what grows goes on from one face to the next
      vec2 flat_ = floor(v_at.xy * 20. + .001) / 20.;
      bool square = v_data.x > 0., glows = false, done = false, leafy = false, wall = made == ${PLASTER} || made == ${HOUSE};
      if (wall) {
        float stain = noise(w * vec2(.28, .06) + own);
        t = stain > .72 ? -1. : stain < .2 ? 1. : 0.;
        if (noise(w * .1 + 40.) > .83) ink *= vec3(.9, .82, .74);  // where the plaster has gone
        if (u.y < 1.6 + noise(vec2(w.x * .4, own)) * 2.) t -= 1.;
        if (made == ${HOUSE} && size.x > 6.) {
          float many = max(1., floor(size.x / 8.6 + .15)), wide = size.x / many, n = floor(u.x / wide), storey = floor(u.y / 13.), luck = hash(vec2(n + own, storey * 3. + 1.));
          vec2 q = vec2(u.x - (n + .5) * wide, u.y - storey * 13.);
          vec3 wood = own < 34. ? vec3(.16, .38, .62) : own < 62. ? vec3(.2, .47, .42) : vec3(.46, .27, .16);
          if (storey * 13. + 12. < size.y + 1. && luck > .12) {
            if (abs(q.x) < 1.7 && q.y > 3.8 && q.y < 10.4) { ink = abs(q.x) < .3 || abs(q.y - 7.2) < .3 ? vec3(.93, .9, .82) : q.y > 8.8 ? vec3(.13, .2, .27) : vec3(.2, .31, .38); t = 0.; }
            else if (abs(q.x) < 3.3 && q.y > 3.8 && q.y < 10.4) ink = wood, t = mod(d.y, 2.) < 1. ? -1. : 0.;
            else if (abs(q.x) < 2.8 && q.y > 2.6 && q.y <= 3.8) { ink = luck > .55 ? (grit > .5 ? vec3(.82, .24, .26) : vec3(.3, .5, .24)) : vec3(.62, .44, .3); t = 0.; }  // a box of flowers
            else if (abs(q.x) < 2.4 && q.y > 10.4 && q.y < 11.4) t = -1.;
          }
        }
      } else if (made == ${TEAK}) {
        vec2 q = size.x > size.y ? u : u.yx;
        float n = floor(q.y / 3.2), m = q.y - n * 3.2;
        t = floor(hash(vec2(n, own + floor(q.x / 15.))) * 2.6) - 1.;
        if (m < .8) t = -2.6;
      } else if (made == ${THATCH}) {
        // Layers of palm leaf, each with a ragged dark edge.
        float line = u.y / 4.6 + noise(vec2(u.x * .5 + own, 2.)) * .35, n = floor(line), m = line - n, straw = hash(vec2(d.x, n + own));
        t = straw > .72 ? 1. : straw < .22 ? -1. : 0.;
        if (m < .2) t = -2.; else if (m > .8) t += 1.;
      } else if (made == ${TILE}) {
        float n = floor(d.y / 3.), at = d.x + mod(n, 2.) * 2., luck = hash(vec2(floor(at / 4.), n + own));
        t = luck > .8 ? 1. : luck < .24 ? -1. : 0.;
        if (luck > .93) ink = mix(ink, vec3(.93, .66, .42), .4);
        if (mod(d.y, 3.) < 1.) t -= 1.4; else if (mod(at, 4.) < 1.) t -= .9;
      } else if (made == ${STONE} || made == ${CARVED}) {
        float line = floor(d.y / 5.), at = d.x + mod(line, 2.) * 5., n = floor(at / 10.);
        t = floor(hash(vec2(n, line + own)) * 2.8) - 1.;
        if (mod(d.y, 5.) < 1. || mod(at, 10.) < 1.) t = -2.;
        if (made == ${CARVED} && size.y > 7. && mod(line, 3.) == 1.) t = mod(d.x, 6.) < 2. != mod(d.y, 5.) < 3. ? 1. : -2.;  // a frieze
        float moss = noise(w * vec2(.1, .16) + 9.);
        leafy = moss > (made == ${CARVED} ? .74 : .8) || made == ${CARVED} && top < (noise(vec2(w.x * .3, 7.)) - .5) * 12.;
      } else if (made == ${GOLD}) {
        t = mod(d.y, 4.) < 1. ? -2. : hash(vec2(floor(d.x / 3.), floor(d.y / 4.) + own)) > .7 ? 1. : 0.;
        if (grit > .96) ink = vec3(1., .93, .66), t = 1.;
      } else if (made == ${PANES}) {
        float many = max(1., floor(size.x / 7. + .3)), wide = size.x / many, m = u.x - floor(u.x / wide) * wide;
        if (min(m, wide - m) > .6 && low.y > .6) { ink = mix(vec3(.16, .27, .34), vec3(.36, .55, .6), u.y / size.y); if (mod(m + u.y * .8, 7.) < 1.6) ink = vec3(.72, .85, .86); }
      } else if (made == ${CLOTH}) t = noise(vec2(u.x * .5 + own, u.y * .08)) > .62 ? 1. : noise(u * .13 + own) > .62 ? -1. : 0.;
      else if (made == ${STRIPES}) { if (mod(u.x, 6.4) < 3.2) ink = vec3(.95, .92, .85); t = noise(u * .2 + own) > .66 ? -1. : 0.; }
      else if (made == ${WICKER}) { vec2 q = floor(d / 2.); t = mod(q.x + q.y, 2.) < 1. ? 1. : -1.; if (mod(d.x + d.y, 4.) < 1.) t -= 1.; }
      else if (made == ${BAMBOO}) { float m = mod(d.x, 4.), n = floor(d.x / 4.); t = m < 1. ? -2.6 : m < 2. ? 1. : 0.; if (mod(d.y + hash(vec2(n, own)) * 12., 13.) < 1.) t = -2.; t += hash(vec2(n, own + 3.)) > .6 ? -.6 : 0.; }
      else if (made == ${POOL}) {
        // Shallow clear water, with a net of light on its floor.
        float net = abs(noise(flat_ * 5. + u_on.w * vec2(.3, .22)) - noise(flat_ * 6.3 - u_on.w * vec2(.25, .3) + 7.)), deep_ = noise(flat_ * .9 + 5.);
        ink *= .84 + deep_ * .36, t = net < .035 ? 2. : net < .07 ? 1. : 0.;
        float flat_on = 1. - abs(normalize(u_eye - v_at).z);
        ink = mix(ink, u_sky, floor(flat_on * flat_on * 5. + grit * .6) / 5. * .35);
      } else if (made == ${FALL}) {
        float run = noise(vec2(u.x * .8 + own, u.y * .13 + u_on.w * 2.6)), froth = noise(vec2(u.x * 2.1, u.y * .5 + u_on.w * 5.));
        ink = run > .58 ? vec3(.95, .99, 1.) : run > .36 ? vec3(.7, .9, .93) : vec3(.38, .74, .8), t = froth > .74 ? 1. : 0.;
        if (low.x < 1.4 && froth < .42) discard;
      } else if (made == ${LAVA}) {
        float heat = noise(vec2(u.x * .35 + own, u.y * .12 + u_on.w * .35)) * .7 + noise(u * .6 - vec2(0., -u_on.w * .6)) * .4;
        ink = heat > .74 ? vec3(1., .93, .62) : heat > .52 ? vec3(.99, .66, .24) : heat > .34 ? vec3(.9, .38, .15) : vec3(.55, .17, .12), glows = true;
      } else if (made == ${SAND} || made == ${LAWN}) {
        float a = noise(flat_ * 1.3), b_ = noise(flat_ * 6.);
        t = b_ > .64 ? 1. : b_ < .34 ? -1. : 0.;
        if (made == ${LAWN}) leafy = true; else if (a > .74) leafy = true;
      } else if (made == ${ROCK} || made == ${ASH}) {
        // Limestone: pale, with dark streaks where the rain runs down, cracks, and green wherever something can hold on. Or what a volcano throws out, in gullies.
        vec3 o = floor(v_at * 20. + .001) / 20.;
        float streak = noise(vec2((o.x - o.y) * 2.3 + (o.x + o.y) * 1.1, o.z * .28 + own * .01)), chip = noise3(o * 3.4), bed = noise3(o * vec3(.9, .9, 2.6) + 4.), split = abs(noise3(o * vec3(1.7, 1.7, .5) + 11.) - .5);
        float n = (v_kind.w - .78) * 5. + 2.4 + (streak - .5) * 3.4 + (chip - .5) * 1.7 + (bed - .5) * 1.2 + (grit - .5) * .5 * near;
        if (split < .02) n -= 1.8;
        if (made == ${ROCK}) {
          c = LIME[clamp(int(floor(n)), 0, 5)] * (ink / vec3(.78, .74, .64));
          if (v_at.z < .2 + chip * .24) c *= vec3(.5, .55, .56);  // what the tide reaches
          if (noise3(o * 1.5 + 20.) + (v_kind.w - .8) * .9 + v_at.z * .02 > .7) leafy = true;
        } else c = ASHES[clamp(int(floor(n)), 0, 4)];
        done = true;
      } else if (made == ${LAMP}) {
        vec2 q = u / size;
        if (min(size.x, size.y) > 2.6 && (low.x < .6 || low.y < .6 || abs(u.x - size.x * .5) < .3)) ink = vec3(.3, .18, .11);
        else glows = true, ink *= q.y > .55 ? 1. : .86;
      } else if (made == ${IVY}) {
        float row_ = floor(u.x), hang = size.y * (.22 + .78 * noise(vec2(row_ * .37 + own, 2.)) * (.6 + .4 * hash(vec2(row_, own))));
        if (top > hang || top > 2. && hash(vec2(row_, own + 3.)) < .24 || top > hang * .5 && hash(d + 3.) < .25) discard;
        if (ink.r > ink.g) { if (hash(floor(u * .9) + own) < .22) leafy = true; else t = floor(grit * 3.6) - 1.6; } else leafy = true;
      } else if (made == ${LEAFY}) { leafy = true; if (square && min(low.x, low.y) < .8 && hash(d + 9.) < .4) t = -2.; }
      else t = noise(u * .35 + own) > .64 ? -1. : 0.;
      if (leafy) {
        float n = noise(w * .55 + 13.) * 3.4 + (grit - .5) * 1.3 + (v_kind.w - .8) * 2.6 + (noise(flat_ * 6.) - .5) * 1.6 + .7;
        c = LUSH[clamp(int(floor(n)), 0, 6)] * (t < -1.5 ? .75 : 1.), done = true;
      }
      if (!done) {
        if (!glows) {
          if (square && made != ${POOL} && made != ${SAND} && made != ${FALL} && made != ${IVY} && made != ${CLOTH} && min(size.x, size.y) > 5.) { if (top < .9) t = max(t, 0.) + 1.; else if (min(low.x, low.y) < .8) t = min(t, -1.6); }
          if (grit < .03 && made != ${FALL}) t -= 1.;
          t = mix(clamp(t, -3., 2.), -.1, 1. - near);
          ink *= 1. + (t < 0. ? t * .15 : t * .11);
        }
        c = ink * (glows ? 1. : v_kind.w);
      }
      if (glows) glow = c, shine = made == ${LAVA} ? .4 + .6 * u_on.x : 1.;`;

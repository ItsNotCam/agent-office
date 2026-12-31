// What the shapes of the wasteland are made of, drawn dot by dot as on its map: sheets of tin, planks, cracked concrete, bricks, old paint, rock. A face says what it's of and how large it is, see kit() in
// shapes.js, and SKINS draws it, as the `rock` of train.js. Dots are as large as those of the ground.
export const MADE = {PLAIN: 0, TIN: 1, PLANK: 2, STONE: 3, FLATS: 4, BRICK: 5, HOUSE: 6, PAINT: 7, PANES: 8, ROAD: 9, ROCK: 10, LAMP: 11, IRON: 12, EARTH: 13, FLAT: 14, HIDE: 15, CLOTH: 16};
const {TIN, PLANK, STONE, FLATS, BRICK, HOUSE, PAINT, PANES, ROAD, ROCK, LAMP, IRON, EARTH, FLAT, HIDE, CLOTH} = MADE;

// `v_uv` is where on the face a spot is, in sixteenths of a tile, `v_data` how large that is (less than 0 for one that isn't square), what it's made of, and how fine its dots are plus a number of its own, and `v_kind` when its
// light comes on, its colour and how much light falls on it.
export const SKINS = `if (v_kind.z > .5) {
      int packed = int(v_kind.z), made = int(v_data.z + .5);
      vec3 ink = vec3(packed >> 16, packed >> 8 & 255, packed & 255) / 255., rust = vec3(.46, .25, .16);
      float dot_ = made == ${PAINT} || made == ${PANES} || made == ${IRON} ? 2. : 1.25;  // what's small has smaller dots
      vec2 size = abs(v_data.xy), d = floor(v_uv * dot_ + .001), u = (d + .5) / dot_;
      float own = floor(fract(v_data.w) * 97.), near = 1. - smoothstep(18., 46., far * floor(v_data.w)), grit = hash(d + own), t = 0., wet = noise(vec2(u.x * .55 + own, 3.));
      vec2 low = min(u, size - u);
      bool square = v_data.x > 0., glows = false;
      shine = 0., glow = vec3(0), flatness = v_kind.w > 1.03 ? .85 : .12, light = .75;
      if (made == ${TIN}) {
        // Sheets side by side, not all of the same metal, with rust that runs down from their nails.
        float n = floor(u.x / 9.), m = u.x - n * 9., luck = hash(vec2(n, own)), run = hash(vec2(n * 7. + floor(m / 1.7), own + 5.));
        if (luck > .8) ink = rust; else if (luck > .62) ink = mix(ink, vec3(.42, .41, .39), .7); else if (luck < .14) ink *= .8;
        t = mod(d.x, 3.) < 1. ? -1. : 0.;
        if (run < .34 && size.y - u.y < size.y * run * 2.6) ink = mix(ink, rust * .9, .8);
        if (m < .8) t = -2.;
        if (u.y < 1.5 + wet * 3.) t -= 1.;
      } else if (made == ${PLANK}) {
        vec2 q = size.x > size.y ? u : u.yx;
        float n = floor(q.y / 3.2), m = q.y - n * 3.2, joint = floor(hash(vec2(n, own)) * 15.);
        t = floor(hash(vec2(n, own + floor((q.x + 17. - joint) / 17.))) * 2.6) - 1. - step(.86, hash(vec2(floor(q.x / 3.), n + own)));
        if (m < .8 || abs(mod(q.x, 17.) - joint) < .4) t = -3.;
      } else if (made == ${STONE} || made == ${FLATS}) {
        float stain = noise(u * vec2(.3, .13) + own), crack = abs(noise(u * .17 + own * 1.7) - .5), lost = noise(u * .13 + own + 40.);
        t = stain > .68 ? -1. : stain < .16 ? 1. : 0.;
        if (size.y - u.y < size.y * .7 * wet * wet) t -= 1.;
        if (crack < .016 && size.y > 8.) t = -2.;
        if (lost > .84) ink *= vec3(.86, .77, .68), t = mod(d.y, 4.) < 1. ? -2. : -1.;  // where it has come off, and its iron shows
        if (made == ${STONE} && min(size.x, size.y) > 20. && mod(u.y, 14.) < .8) t -= 1.;
      }
      if (made == ${BRICK} || made == ${HOUSE}) {
        float row = floor(d.y / 3.), at = d.x + mod(row, 2.) * 3., n = floor(at / 6.);
        t = floor(hash(vec2(n, row + own)) * 3.) - 1.;
        if (mod(d.y, 3.) < 1. || mod(at, 6.) < 1.) t = -2.;
        if (noise(u * .15 + own) > .68) ink = mix(ink, vec3(.25, .22, .21), .6);  // soot
      }
      if ((made == ${FLATS} || made == ${HOUSE}) && size.x > 6.) {
        // A row of holes on every floor, a few of them with a rag of glass or some boards left in them.
        float many = max(1., floor(size.x / 9.)), wide = size.x / many, n = floor(u.x / wide), storey = floor((u.y - 3.) / 14.), luck = hash(vec2(n + own, storey * 3. + 1.));
        vec2 q = vec2(u.x - (n + .5) * wide, u.y - 3. - storey * 14.);
        bool torn = noise(u * .2 + own * 3.) > .74;
        if (storey >= 0. && abs(q.x) < (torn ? 3.6 : 2.7) && q.y > (torn ? 3. : 4.) && q.y < 11.) {
          ink = vec3(.135, .115, .12), t = q.y > 9.6 ? -1. : 0.;
          if (luck < .22 && q.y - 4. < (q.x + 2.7) * (luck < .11 ? 1. : .5)) ink = vec3(.36, .42, .42), t = 0.;
          else if (luck > .86 && mod(d.y, 4.) > 1.) ink = vec3(.36, .28, .2), t = 0.;
          else if (luck > .6 && luck < .74 && abs(q.x) < .5) ink = vec3(.3, .27, .25);
        } else if (storey >= 0. && abs(q.x) < 3.6 && q.y > 3. && q.y <= 4.) t = 1.;
        else if (abs(q.x) < 2.7 && q.y <= 3. && q.y > 3. - luck * 5.) t -= 1.;
      } else if (made == ${PAINT} || made == ${IRON}) {
        // What's left of the paint goes first at the bottom and at the edges.
        float eaten = noise(u * vec2(.26, .34) + own) * .6 + noise(u * vec2(1.3, .8) + own) * .3 + (1. - u.y / size.y) * .24 + step(low.x, 1.) * .06, much = made == ${IRON} ? .72 : .7;
        t = noise(u * vec2(.12, .5) + own) > .62 ? 1. : 0.;
        if (eaten > much) ink = rust, t = eaten > much + .1 ? -1. : 0.;
        else if (eaten > much - .035) t = -1.;
        if (made == ${IRON} && mod(d.x, 6.) < 1. && min(low.y, size.y) < 2. && low.y > 1.) t = 2.;
      } else if (made == ${PANES}) {
        // Windows in a row, with a frame round each. Of some there's only the hole, or a splinter.
        float many = max(1., floor(size.x / 8. + .3)), wide = size.x / many, n = floor(u.x / wide), m = u.x - n * wide, luck = hash(vec2(n, own));
        if (min(m, wide - m) > .9 && low.y > .7) {
          ink = luck < .55 ? vec3(.1, .09, .1) : vec3(.2, .25, .27);
          if (luck < .3 && u.y < (m - 1.) * .6) ink = vec3(.38, .45, .45);
          else if (luck >= .55 && mod(m + u.y * .8, 7.) < 1.6) ink = vec3(.42, .5, .5);
        } else t = -1.;
      } else if (made == ${ROAD}) {
        float crack = abs(noise(u * .16 + own) - .5), v = u.y - size.y * .5;
        t = noise(u * .11 + own) > .62 ? 1. : 0.;
        if (abs(v) < .9 && mod(u.x, 18.) < 9. && grit > .3 && size.y > 20.) ink = vec3(.62, .56, .4);
        else if (size.y > 20. && abs(abs(v) - size.y * .5 + 3.) < .5 && grit > .45) ink = vec3(.55, .52, .46);
        else if (crack < .02) t = -2.;
        else if (noise(u * .2 + own + 9.) > .76) ink = vec3(.44, .38, .28);  // sand that blew there
      } else if (made == ${ROCK}) {
        // By where in the world it is, so that it goes on from one face to the next: layers, cracks and chips.
        vec3 o = floor(v_at * 20. + .001) / 20.;
        float bed = noise(vec2(o.z * 5. + noise3(o * 1.1) * 4., 3.)), chip = noise3(o * 3.1 + own), split = abs(noise3(o * vec3(1.5, 1.5, .8) + 11.) - .5);
        float n = v_kind.w * 6. - 2.1 + (bed - .5) * 1.5 + (chip - .5) * 2.2 + (mix(.5, hash(floor(o.xy * 20.) + floor(o.z * 20.) * 17.), near) - .5) * .55;
        if (split < .017) n -= 2.;
        if (square && low.y > 0. && size.y - u.y < 1.) n += .8;
        c = ROCKS[clamp(int(floor(n)), 0, 5)];
      } else if (made == ${LAMP}) {
        // A window with light behind it.
        vec2 q = u / size;
        if (min(size.x, size.y) > 2.6 && (low.x < .8 || low.y < .8 || abs(u.x - size.x * .5) < .4)) ink = vec3(.2, .16, .14);
        else glows = true, ink *= q.y > .55 ? 1. : .84;
      } else if (made == ${EARTH}) c = soil(.4 + (own / 97. - .5), floor(v_at.xy * 20. + .001) / 20., 0.);
      else if (made == ${FLAT}) glows = true;
      else if (made == ${HIDE}) {
        // By where on the animal it is, so that it goes on from one face to the next: a patched hide, bald and sore in places, with hair that hangs down.
        vec3 o = floor((v_at - u_place) * u_turn * 60. + .001) / 60.;
        float patch_ = noise3(o * 7. + 3.), bald = noise3(o * 9. + 21.);
        if (patch_ > .54) ink = mix(ink, vec3(.6, .52, .42), .78);
        if (bald > .72) ink = mix(ink, vec3(.52, .32, .28), .7);
        t = floor(v_kind.w * 5. - 5. + (hash(floor(vec2(o.x * 60. + o.y * 60., o.z * 20.)) + 5.) - .5) * 1.7);
        if (abs(patch_ - .54) < .014) t -= 1.;
      } else if (made == ${CLOTH}) {
        // Canvas in lengths that are sewn together, with stains, folds and here and there a patch of something else.
        vec2 cell = floor(u / vec2(11., 9.)), q = u - cell * vec2(11., 9.);
        float luck = hash(cell + own), fold = noise(vec2(u.x * .5 + own, u.y * .08)), stain = noise(u * .13 + own * 2.3);
        t = fold > .64 ? 1. : fold < .3 ? -1. : 0.;
        if (stain > .62) ink *= vec3(.86, .8, .7);
        if (stain > .8) ink *= .82;
        if (wet * 5. > u.y) t -= 1.;
        if (luck < .16 && min(size.x, size.y) > 7. && q.x > 1.5 && q.x < 9.5 && q.y > 1.5 && q.y < 7.5) {
          ink = luck < .05 ? vec3(.42, .24, .18) : luck < .1 ? vec3(.36, .4, .38) : vec3(.5, .43, .31), t = 0.;
          if (min(min(q.x - 1.5, 9.5 - q.x), min(q.y - 1.5, 7.5 - q.y)) < .8 && mod(d.x + d.y, 2.) < 1.) t = -2.;  // its stitches
        }
      }
      else if (made == 0) t = noise(u * .35 + own) > .64 ? -1. : grit > .97 ? 1. : 0.;
      if (made != ${ROCK} && made != ${EARTH}) {
        if (!glows) {
          if (grit < .035) t -= 1.;
          if (square && min(size.x, size.y) > 5.) { if (size.y - u.y < .9) t = max(t, 0.) + 1.; else if (min(low.x, low.y) < .8) t = -2.; }  // a light edge on top, and a seam round the rest
          t = mix(clamp(t, -3., 2.), -.15, 1. - near);
          ink *= 1. + (t < 0. ? t * .17 : t * .14);
        }
        c = ink * (glows ? 1. : v_kind.w);
      } else c *= made == ${EARTH} ? 1. : mix(.9, 1., near);
      if (glows) glow = c, shine = 1.;
    }`;

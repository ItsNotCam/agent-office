// How the meadow looks from a train. cab.js, cabin.js, cabland.js and cabshaders.js ask this of the biome you're in, and another biome takes what it
// likes from it by name: `export default {...some(meadow, 'board shadow'), poles: false}`, see some.js. The trains themselves come from map.js: `trains` there, carved with voxel.js, is what's seen from
// outside, and `up` and `hung` how they run.
//
// GLSL, put into the shaders of cabshaders.js. All of them have `u_eye`, `u_ahead`, `u_tint`, `u_sky` and `u_high` (the light and the colours of
// the sky), `u_on` (how many of the lamps are on, the train's lamp, how much snow lies, and the time), `u_fog`, `u_glass`, `STAGE`, and
// dots(), hash(), noise(), lit(), behind() and hazy().
//   consts   name → a declaration of GLSL, a colour or a list of them or a function, which the ground, things, the sky and what's see-through
//            have, in that order: it can only use what all of those have, which leaves out noise3().
//            WATER, TURF and the rest below are used by the snippets here: replace one by its name
//   water    what the ground is where it's under water: sets `c`. At hand are `v_at`, `v_is` (how deep, how lush, how it faces the sun), `far`,
//            `fine` (1 near by, 0 far off), `deep`, `spot` (which dot), `p` (where that is), `b` (dither), `speck`, `in_map` and `dark`
//   land     and where it isn't: sets `c`. Besides those, `n` (which way it faces) and the noise `broad`, `clump`, `tuft`, `blade`, `steep` and
//            `bump`. It has to leave `tuft`, `speck`, `b`, `bump` and `clump`: streets, snow and shadows are put on after it
//   bank     the sides of the railway's cuttings: sets `c`. At hand are `v_at`, `far`, and noise3()
//   rock     mountains, as `sort` says: may change `c`, which is grey rock in that light, and `glow` and `shine`. At hand are `v_at`, `v_uv`,
//            `v_data` (how high up, and which way it faces), `light`, `high`, `flatness`, `leaf`, `big`, `small`, `b`, `p`. `c = vec3(-1)` is snow
//   plant    what's round, see `plants`: discards, or sets `c` and `at`, the spot that's seen. At hand are `v_data` (size, its dice, which plant),
//            `v_foot`, `v_kind`, `v_at`, `far`, and SNOW
//   horizon  what's far off all round, under .17 of the way up: may change `c`. At hand are `w` (the way you look), `round` (which way round) and `b`
//   storm    '', or what its weather does to the built-in sky, over the clouds and behind what's far off: may change `c`. At hand are `w`, `b` and puffs()
//   sky      null, or all of the sky's fragment shader after what every shader has, in place of the built-in one, and then `storm` and `horizon` aren't used.
//            It gets `in vec3 v_way` and `uniform vec4 u_air` (how much cloud, none without air.clouds, how grey, and how far it has blown),
//            and writes `out vec4 o`, through behind()
//   over     null, or `vec3 over(vec3 c, vec3 p, float open) {…}`: the last word on the finished colour `c` of ground and things at `p`, to which
//            `open` of the sky gets (less than 1 in a tunnel). It comes after the haze and the window's colouring isn't in it yet. What's
//            see-through goes through it too, so it has to do the same to a sum as to its parts: `c * a + b`, not powers of `c`. It doesn't
//            reach the sky, whose `sky` or `horizon` is the biome's own anyway
//   pane     null, or `vec4 pane(vec3 p, vec3 n, vec2 uv, float kind, float side) {…}`, which `glass` needs: what a spot of something
//            see-through adds, as rgb, and how much of what's behind it that hides, as a. So glints are light with an `a` of 0, and vec4(0) is
//            a hole. `p` is the spot, `n` the way the face is turned here, towards you, and `side` 1 from the side that `glass` turned it to
//            and -1 from the other. `uv` and `kind` as `glass` gave them. The haze, `over` and the window's colouring are done after it
//
// Numbers, and what stands there.
//   colours  the sky's colours as [low, high], each [r, g, b] from 0 to 1: `clear`, `grey` when it's gloomy, and `fog`. The haze is the low one
//            `night` can be there too: what each of the two is multiplied by at night, as [r, g, b], for a sky that isn't blue then
//   haze     how thick the air is: `still`, and what `rain`, `snow` and `fog` add. All of it is multiplied by the biome's air.haze, 0 for none
//   edge     (pond, low) => [height, pond] past the edge of the map, where `pond` and `low` are how deep the water is there and how high the ground
//   dry      grass, stones and poles only stand where the water's depth is below this, which is under 0 on land
//   tufts    null, or the grass along the line: `greens`, three sets of three, the second of them darker, and `tips`, eight, each the colour of
//            a flower head or null
//   stone    null, or the stones in the grass, as one of `plants`
//   poles    whether there are poles with wires along the line
//   board    the colours of a station's sign: its edge, the line in that, the ground, and the name
//   shadow   what's left of the light by day where something throws a shadow on the ground, as GLSL: the darker, the harder the sun
//   indoors  null, or `([x, y, z], {land}) => 0..1`: how far your eyes are under a roof, such as a dome, where the air is clear and nothing comes down
//   tell     null, or `(now, still) => [number, …]`: up to four numbers about the weather that only this biome knows, from `weather.now`, see `sorts` in
//            air.js. All its shaders have them as `u_own`, and how thick the fog is as `u_thick`, which `pane` can use, as the haze isn't on the
//            glass itself. `still` is true with reduced motion
//   falls    null: rain and snow come down as the weather says. Or `({rain, snow, …weather.now}) => ({much, speed, long, ink, near})` for
//            what's in the air instead, at any weather: how much of it from 0 to 1, how fast it comes down in tiles a second (below 0 it
//            rises, as bubbles do), how long each is (0: dots that drift), its colour [r, g, b, a], and how near your eyes there's none
//            (.5 unless said; further, to leave the inside of a tube dry). It can say how fast the wind `blow`s it, in tiles a second, and how much it's
//            to `slant`, and it can be a list of several of these
//   holes    true: there's only ground where `streets` paints any, and past that you look down into the sky. Or GLSL that says where there's none, with what `water` has at hand
//   people   who waits at a station, in place of person() in cabland.js: (seed, mesh, spot) => (u, v, z) => [r, g, b], or null where there's nothing. Or it builds them into `mesh` itself, and gives nothing
//   faces    what shapes of flat faces are made of, see skins.js, or null for a biome without any
//   tunnel   which `sort` of mountain is over the tunnels, see `rock`
//   bore     null: tunnels are lined with brick. Or GLSL that sets `c` for the lining: at hand are `s` (how far in and how far round, in sixteenths of a
//            tile), `v_uv` (the same in tiles), `v_data.y` (how high up it is), `v_at`, `open` (1 at the mouth, 0 deep inside) and noise3(). The lamps
//            along it are put on after it
//   murk     null: it's as foggy and as gloomy as the weather says. Or `now => ({thick, gloomy, dull})`, any of them, for a ride where that's another
//            matter: from 0 to 1, whether, and what `colours.grey` is in this weather. All of it comes and goes slowly
//   plants   sprite name → {size, what, reach: [aside, up], shadow: [wide, high]}: that sprite isn't drawn flat but as something round, `what`
//            telling `plant` which. `size` is how large it is, `reach` how far it gets for that size, and `shadow` what it throws. The name
//            needn't be a sprite of the sheet
//   stand    null, or (tools, map) => …, which builds what else stands there. `map` is the map on show, see map.js. `tools` has cabland.js's
//            Mesh, carved, turned, peak, outcrop, jetty, builder and MADE, KIND, plant, sprite, pool and across; the meshes `mesh` (what stands
//            there), `small` (only seen near by), `detailed` ({mesh, parts}: simpler from afar) and `pools` (lamp light); `album` (pictures of
//            its own), `high(x, y)` (of the ground, in sixteenths), `at(d)` (the line, d tiles along it), `up` (how much higher than the line
//            trains run, in tiles), `inside(d)` (how far into a tunnel that is, below 0 outside), `mouths` ([x, y, z, way out] of each end of
//            one), `shady` (shadows, as [x, y, wide, high]) and `outcrops`: what paint.scatter yields with a `kind`, as [x, y, picture],
//            which only this builds
//   streets  null, or (c, land, usual) => …, which draws the paving and the streets as they lie, from right above: on a canvas `c` with a tile for
//            its unit, see-through where there's only ground. usual() draws the meadow's, in the colours of `paint`. With paint.streets false
//            there are none here either
//   railway  null, or (tools, map) => …, which lays the line in place of the rails, banks, bridges and, for trains that hang, the beam and
//            its pylons. It has the same `tools`, but `shady` and `outcrops` are still empty. tools.railway() lays the rails, banks and bridges,
//            with bridges of other stone if it's given [theirs, their arches', their coping's] as [r, g, b] up to 1, and tools.beam() the beam and pylons, for one that only wants to add to them. `map.hung` says whether the train hangs
//   platform null, or (tools, {x, y, z, way, side, stop}, map) => …, which builds a station in place of the platform and what holds it up:
//            its middle, the way of the line, at which side of it (1 or -1), and the stop. The people who wait and the name are put there anyway
//   mouth    null, or (tools, {x, y, z, way}, map) => …, which builds the end of a tunnel in place of the stone one: where the track goes in,
//            and the way out of it. The rock of the mountain is left open there
//   glass    null, or (tools, map) => …, which builds what's see-through, such as a dome or a tube, into tools.glass, with the same `tools`
//            as `stand`: tools.glass.quad(kind, four corners, {uv, data}), `kind` any number for `pane`, and `data` the way it's turned, [x, y,
//            z, 0], for all four corners or for each, which rounds it off; without it, it's as flat as it is. It's drawn after all that's
//            solid and all that's in the air, both sides of it, and hides nothing: only what's solid and nearer hides it. The faces are drawn
//            furthest first, sorted by their middles for every picture, so cut what's large into small ones: a few tiles at most
//   lamps    null, or (tools, all) => …, which puts up the lamps of a street in place of the iron posts, as [x, y, how high the ground is,
//            when it comes on, which way the street goes]. Simpler ones for far off go in `tools.detailed` too. The light under them is put there anyway
//   cabin    null: the cab of cabin.js, or capsule.js's for a train that hangs. Or the biome's own, round the same desk and instruments:
//            {panes(hung): [[four corners], …] of the windscreen, for the light that slants over the glass,
//             room(s, {SILL, TOP, BACK, POST, hung, things, extinguisher, capsule}): builds the room into `s`, see Shape in cabin.js, which
//               has side(), block(), box() and tube(). SILL, TOP, BACK and POST are where the windows at the sides are, which the sun comes in
//               by: walls that are nearer than .985 to the side cover what shows of them, such as round a porthole. things() puts the radio
//               and the mug on the shelf, extinguisher() the red one, and capsule() builds the steel tube of capsule.js,
//             play: GLSL `float play(vec3 p, vec3 n) {…}`, or nothing: what falls on a spot `p` in the cab that faces `n`, at `u_time`, in place of the
//               sun, such as light that ripples, or a vec3 for light of another colour,
//             kinds: {type of train: a cabin like this one, without `play`} for types that have another one,
//             desk: [how far ahead the shelf under the windscreen reaches, and half as wide as there], [1.16, .8] unless said,
//             plates: the desk's colours, [face, bright edge, low edge, seam], edges: those of its shelf and of its rounded edges, wipers: false for
//               none, open: true where no glass is in the sides, wear: `(c, box, [w, h], slim) => …` paints over the plates of the desk, before
//               needles, words and lit buttons go on it}
//
// The ground's snippets as they are here are made by meadowland(), water() and banks(), so that a biome that only differs a little needn't say
// it all again. PLAIN_ROCK is the meadow's mountains, for `rock` of a biome that has more sorts.
import {paint} from './land.js';

export const vec = c => `vec3(${c.map(v => (v / 255).toFixed(4))})`, list = all => all.map(vec).join(',');
// The water of a river or a sea: `colour` gives it its `c`, and then it shows the sky, has light on its waves and foam along the shore.
export const water = colour => `vec2 q = p * vec2(3., 5.) + u_on.w * vec2(.5, .3);
    float wave = noise(q) - .5, small = noise(q * 2.7 + 9.) - .5, flat_on = 1. - abs(normalize(u_eye - v_at).z);
    ${colour}
    c = mix(c, mix(u_sky, u_high, .5), floor(clamp(flat_on * flat_on * .6 + small * .3, 0., .7) * 6. + b * .8) / 6.);  // it shows the sky, more so further off
    if (wave + small * .7 > .42) c = mix(c, vec3(.9, .96, 1.), .6);
    if (deep < .1 + .06 * sin(u_on.w * .9 + noise(p * 2.) * 9.) + small * .08) c = mix(c, vec3(.78, .87, .88), .65);  // foam along the shore`;
// Meadows, dry patches and bare spots. `strand` says how wide the beach is, `grass` names its seven greens, `dry` how dry a spot is, `steep`
// how steep it can be before the earth shows, and `shore` what lies along the water.
export const meadowland = ({strand, grass, dry, steep, shore}) => `float tone = v_is.y * .62 + .8 + (broad - .5) * 1.5 + (tuft - .5) * 1.5 + (blade - .5) * 1.5 + (b - .5) * .7 - bump * 1.6 + clamp(v_is.z, -.4, .4) * 3.;
    ${strand}
    c = ${grass}[clamp(int(floor(tone + .6)), 0, 6)];
    float dry = ${dry};
    if (dry > .66 + (b - .5) * .06) c = DRY[clamp(int(floor(tone * .75)), 0, 3)];
    if (steep + (clump - .5) * .22 + (speck - .5) * .06 > ${steep} || dry < .2 && tuft > .5) c = EARTH[clamp(int(floor(tone * .7 + (tuft - .5) * 1.5)), 0, 3)];
    ${shore}
    if (speck > .985 && dry < .6 && steep < .15 && deep < -strand) c = hash(spot + 5.) > .5 ? vec3(.91, .9, .95) : vec3(.91, .76, .4);`;
// The side of a cutting: earth here and there, and otherwise the colour `grass`.
export const banks = grass => `vec3 q = floor(v_at * 20.) / 20.;
    float clump = noise3(q * 4.), blade = noise3(q * vec3(13., 13., 5.));
    c = clump + blade * .5 > 1.02 ? mix(vec3(.325, .251, .204), vec3(.427, .333, .251), step(.5, blade)) : ${grass};
    if (snowy(v_at.xy * .9, u_on.z * 1.5 - .2)) c = mix(c, SNOW, .8);`;
// Snow on top, and grass at the foot where it isn't steep.
export const PLAIN_ROCK = `if (high > .62 - u_on.z * .45 && flatness > .34) c = vec3(-1);
      else if (high < .34 && flatness > .4 + high * .9) c = TURF[clamp(int(floor(light * 3.4 + (b - .5) * .7)), 0, 3)];`;

export default {
  consts: {
    GRASS: `const vec3 GRASS[7] = vec3[7](vec3(.106, .227, .165), ${list(paint.grass)}, vec3(.361, .573, .278), vec3(.494, .667, .325));`,
    DRY: `const vec3 DRY[4] = vec3[4](vec3(.286, .345, .188), vec3(.38, .427, .216), vec3(.494, .518, .259), vec3(.62, .604, .325));`,
    EARTH: `const vec3 EARTH[4] = vec3[4](vec3(.235, .18, .165), vec3(.325, .251, .204), vec3(.427, .333, .251), vec3(.529, .427, .318));`,
    WATER: `const vec3 WATER[3] = vec3[3](${list(paint.water)});`,
    TURF: `const vec3 TURF[4] = vec3[4](${list(paint.grass)});`,  // the greens of the banks and the mountains
    ROCKS: `const vec3 ROCKS[6] = vec3[6](vec3(.169, .173, .22), vec3(.227, .231, .282), vec3(.298, .302, .353), vec3(.376, .384, .431), vec3(.455, .463, .506), vec3(.545, .553, .584));`,
    LEAF: `const vec3 LEAF[6] = vec3[6](vec3(.09, .2, .176), vec3(.133, .29, .204), vec3(.184, .392, .227), vec3(.267, .494, .243), vec3(.4, .616, .29), vec3(.557, .737, .357));`,
  },
  water: water(`c = WATER[clamp(int(floor(2.4 - deep * 2.2 + b * .8 + wave * 1.4 + small * .6)), 0, 2)];`),
  land: meadowland({strand: 'float strand = 0.;', grass: 'GRASS', dry: 'noise(p * .41 + 90.) * .75 + clump * .25', steep: '.2',
    shore: `if (deep > -.28 + (tuft - .5) * .16) c = mix(vec3(.541, .478, .298), vec3(.69, .616, .404), step(.5, tuft * .6 + speck * .4)) * (deep > -.1 ? .78 : 1.);  // sand, wet at the water`}),
  bank: banks('TURF[clamp(int(floor(clump * 2.6 + blade * 2.4 - .8)), 0, 3)]'),
  rock: PLAIN_ROCK,
  plant: `// A tree, a bush or a stone: balls that the view of this spot runs into, with a ragged edge.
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
    at = u_eye + way * best;
    vec3 q = floor(at * 18. + .001) / 18.;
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
    if (!trunk && n.z * .7 + clump * .5 > 1.25 - u_on.z * 1.1) c = mix(vec3(.62, .7, .84), SNOW, step(.45, light));`,
  // Mountains far away, all the way round.
  horizon: `float ridge = .035 + noise(vec2(round * 7. + 20., 1.)) * .1 + noise(vec2(round * 23. + 50., 5.)) * .03;
  if (w.z < ridge) { vec3 rock = mix(vec3(.36, .42, .54), vec3(.85, .89, .95), step(ridge - .022 + b * .01, w.z) * step(.095, ridge)); c = mix(rock * u_tint + STAGE * (1. - u_tint), u_sky, .62 + .38 * smoothstep(.03, -.01, w.z)); }`,
  storm: '',
  sky: null,
  over: null,
  glass: null,
  pane: null,

  colours: {clear: [[.80, .89, .94], [.27, .53, .80]], grey: [[.60, .65, .72], [.45, .51, .60]], fog: [[.74, .77, .80], [.68, .72, .77]]},
  haze: {still: .0125, rain: .012, snow: .016, fog: .075},
  edge: (pond, low) => [low / 16, Math.min(-.5, pond)],  // the land goes on
  dry: -.4,
  tufts: {greens: [['#2b5531', '#42733c', '#6a9c4b'], ['#23472c', '#356336', '#4f8a45'], ['#4a6b35', '#7d8f45', '#b9ad5c']], tips: [null, null, null, null, '#e8c266', '#e9e6f2', '#d98aa0', '#9fb4e8']},
  stone: {size: 1, what: 2, reach: [.56, .56], shadow: [.2, .12]},
  poles: true,
  board: ['#0c1f17', '#5d9a63', '#25503a', '#f3f8e6'],
  shadow: 'vec3(.52, .58, .74)',
  falls: null, indoors: null, tell: null,
  tunnel: 0, holes: false, people: null,
  bore: null,
  murk: null,
  plants: {
    tree: {size: 1, what: 0, reach: [.8, 1.5], shadow: [.55, 1]},
    'tree-small': {size: .7, what: 0, reach: [.8, 1.5], shadow: [.3, .3]},
    bush: {size: 1, what: 1, reach: [.56, .56], shadow: [.3, .3]},
  },
  stand: null,
  streets: null,
  railway: null,
  platform: null, faces: null,
  mouth: null,
  lamps: null,
  cabin: null,
};

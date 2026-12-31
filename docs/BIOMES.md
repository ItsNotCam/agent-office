# Biomes

A biome is the kind of land the office stands on. It decides how **every** view looks: the map, the view from a train, and the city you
zoom into. The page's own code draws all biomes the same way and asks the biome for whatever differs. Nothing outside `web/biomes/` may
ask *which* biome it is: no `if (biome === 'archipelago')`, only `biome(key).land.lift`.

```
web/biomes.js                  the list of them, which one is picked, and what's known of all their sprites together
web/biomes/<key>/index.js      its name, its little picture for the menu, and the parts below
                 land.js       towns, land, paint: where the cities are, how the land lies, how the map is painted
                 map.js        what stands and moves on the map
                 train.js      how it looks from a train
                 city.js       the city you zoom into: its buildings, its plan, what joins them, and all that's round them
                 looks.js      facts about its sprites: their shape in 3D, their lights, where snow lies
                 air.js        its light and its weather
```

`biome(key)` gives one of them, and the meadow when nobody knows the key. `land.biome` and `map.biome` are always a key, never undefined.

## Rules

- Every part is **whole**: it has every field that the meadow's has. Start from it: `export default {...meadow, sunk: 0}`.
- A worker loads all of it, so nothing may touch the page (`document`, `localStorage`) while a file is being loaded, only when it's called.
- These files may import what knows nothing of biomes: `ground.js`, `dice.js`, `railway.js`, `mountain.js`, `voxel.js`, `boats.js`, `isles.js`,
  `solids.js`, `streets.js`, `traffic.js`, `parks.js`, `metro.js`. Never `biomes.js`, `paint.js`, `map.js`, `city.js`, `cab*.js`, `scene.js`,
  `shapes.js`, `snow.js` or `daylight.js`: those load the biomes. When a hook needs something of theirs, it's handed over as an argument.
- The same map always looks the same. Roll dice with `rng(seed)` or `dice(seed)`, never `Math.random`.
- A function that's `null` means: do what the meadow does.

## `towns`: where the cities are, and their streets (towns.js)

| field | |
|---|---|
| `across`, `down`, `gap` | how much room there is between two cities, on the page and on the ground |
| `level: [least, span]` | how high a city lies, in pixels |
| `plan: null` or `(key, r, LOTS) => ({streets, lots})` | its streets, `[main, main, ring]` as lines of tiles from its middle, and up to LOTS building plots from the middle out. `key` is the repo, and `r` its dice |

The buildings themselves come from `city.one`, and the small ones between them from `city.low`.

A plan of its own has to give at least one plot, and the city's own data center goes on one of the first five. A line of a street is many points,
close together (.16 tiles apart as the meadow has them). The third is taken to be the ring, which only has a gap where the railway crosses it, while
the first two are cut off there on both sides of their middle point. A city with under 12 buildings only gets the first two. Cars drive on lines of
more than 30 points within the city, and where there's none there are no cars.

## `land`: how the land lies (chart.js, ground.js)

| field | |
|---|---|
| `shape: null` or `(g, made, about, quick) => more` | fills `made.rise` (height), `made.pond` (how deep the water is, below 0 on land) and `made.green` (how lush) for every cell of `g`. `made` also has `clear` and `wet` (how far to anything built, and to the river) and `mean(x, y)`, the height the cities round a spot ask for. `about` is `{levels, streets, rail}`. What it returns is added to the land, for its other hooks. It may return a function instead, which is called once the cities are level, and what that returns is added |
| `shore` | whether `pond` is water that laps round the cities, as the sea does with its islands: it's then held off their paving, and the land falls to it |
| `lift` | how high the railway crosses water |
| `sunk` | how far below its banks water lies |
| `cut`, `river`, `fields` | whether water is cut into the land, a river runs through it, and there are fields |
| `bores: null` or `(bores, levels) => bores` | which mountains the railway goes through are left |
| `bare: null` or `levels => (x, y) => pond` | where there's water while the rest isn't known yet |
| `tree: r => name` | what grows between a city's houses, or null for nothing |

With a `shape` there's none of the meadow's hills and lakes, and keeping the lakes and the river off the paving is up to it, or to `shore`. It has
`clear` for how near that is. The cities are levelled after it, and the ground under them is flat whatever it made, which `test_cities_are_level` in
`tests/test_map.py` holds a biome's own land to as well. `rise` may go below 0, as in a trench, and the railway crosses a dip on a bridge by itself.
`pond` and `green` are all that `pick` is told of a spot, so `shape` can put into them whatever that needs, such as where a dry river bed runs or how
high the rock is. A `pond` above 0 counts as water all the same: the railway bridges it, `lift` high, and nothing grows in it. What `shape` adds to
the land has to be plain data, as it's handed from a worker to the page.

A river is led between the cities if `river` says so, and `made.wet` is how far a spot is from it, below 0 in it. A `shape` does with that what it
likes: without one, it's water.

## `paint`: how the map is painted (paint.js, and cabland.js for the streets)

| field | |
|---|---|
| `inks` | every colour of the wild land, as `[r, g, b]` |
| `pick(deep, tint, i, v, b, crop, face)` | which of them a dot has, as its place in `inks`: how deep the water is, how lush, where it is, its place in the dither pattern, the field it's in, and the far bank of water. `crop` is 0 outside the fields, and else 1 + 2 × which of `crops` + which of its two colours. `face` is 0, or how many dots down the far bank of sunken water a dot is |
| `coarse(deep, tint, i, v)` | the same for the rough picture that shows while the real one is painted, a dot for every cell |
| `quick: null` or a number | which `pick` of `wasm/land.c` does the same, faster: 0 is the meadow's, 1 the archipelago's. Without one, `pick` is asked for every dot |
| `paving`, `dirt`, `crops` | streets and squares `[paving, paler, curb, road, line]` asleep and awake, tracks out of town, and fields |
| `rails: {sleeper, rail, cope, ballast}`, `bridge: {stone, dim}` | the railway and its bridges. `ballast` and `dim` are two colours, `stone` three |
| `grass`, `water` | the meadow's greens and blues, which the view from a train still takes |
| `scatter: null` or `function*(land, hidden, plain)` | what grows and stands out there, as `[u, v, sprite or picture, height]` |
| `grows` | the sprites that `scatter` uses |
| `over: null` or `(c, land) => …` | draws on the land before anything stands on it |
| `streets: null`, `false` or `function*(land, take, tools)` | the streets and squares on the flat map, instead of the meadow's, or none at all. See below |
| `railway: null` or `function*(land, tools)` | draws the bridges and the track, instead of the meadow's. See below |

A biome that has a `pick` of its own needs a `coarse` of its own too, and `quick: null`, or it'd get the meadow's. `inks` has to hold the colours
of its fields, as `crops` is only for the view from a train.

The **flat map** has a byte for every pixel of the picture, row by row: 0 for nothing, 1 and 2 for paving, 3 for the curb, 4 the road and 5 the line
in a city that's asleep, 6 to 10 the same in one that's awake, and 11 a dirt track. Their colours are `paving` and `dirt`, and it's lifted to the
height of the land by itself. `streets` returns it, best made with `take(Uint8Array, land.W * land.H)`. Its `tools` are `asleep` and `awake`, each
`{pave: [n, n], curb, road, line}`, `dirt`, `usual(land, take)`, which is the meadow's, so it can be given a land with fewer streets, yards or lots,
and `footprint(lot)`, `outside(points)`, `box(points, grow, dot)` and `grain(x, y)` from paint.js. Both are generators, so it's `yield* usual(land, take)`.

`railway` draws straight onto the picture, along `land.line`, where `land.spans` says it's on a bridge and `land.bored` that it's inside a mountain.
Its `tools` are `spot(u, v, colour, fade)`, which sets a dot, `glow`, so that `land.field(glow, u, v)` is how much to fade it there, `pack([r, g, b])`,
which makes a colour for `spot`, and `grain(x, y)`. It isn't asked where the trains hang from a beam, as there's only the beam's shadow then.

`streets` and `railway` are about the map only. What a train's passengers see of them is up to `train`.

## `map`: what stands and moves on it (map.js, cab.js)

| field | |
|---|---|
| `peak` | the colours of the mountains over tunnels, `{lit, shaded, white, blue, foot}` as in mountain.js, or null for bare rock. `foot` is the grass at the bottom, and can be left out |
| `still: null` or `(land, figure, cities, spot, dc) => [figures]` | what else stands there. `figure(art, x, y, z, order)` makes one, and snow lies on it if it has `stays`. `spot` is for what goes along the railway, and `dc` is the data center, see below |
| `lights: null` or `land => [{x, y, z, r}]` | the lamps of those |
| `moving: null` or `(scene, land, unseen, cities) => () => [figures]` | what moves besides trains and cars |
| `autos` | what drives in the streets, as things from voxel.js |
| `afloat` | what else moves and is carved, so that a train's passengers see it too. Each leaves a wake |
| `trains: null` or `type => ({train, station, mouth, up, hung})` | what trains look like, for each type in trains.js: `train` is `{front, middle, back}`, `station(turn, side)` a platform and `mouth(turn)` the end of a tunnel, all carved with voxel.js. `up` is how much higher than the line it runs, in pixels, and `hung` whether it hangs from a beam, with its shadow below. It gives the very same things every time it's asked for a type, as what's made of them is kept by them |

`train.front`, `.middle` and `.back` are each `(way, lo, hi, climb) => picture`, as `facing` of voxel.js makes them, and as long as the meadow's
(`CAR`). A coach going into a tunnel shows only between `lo` and `hi` pixels along it.

`art` and `picture` are `{img, ax, ay}`: a canvas, and the spot in it that stands on the ground. `z` is how high that is, in pixels, and what has a
higher `order` is drawn over what has a lower one. A house has `x + y` of its tile plus 3, a train or car `x + y` of where it is. `cities` are
`{x, y, ext, level, box, plots, key}`: the middle as a tile, how far out in tiles, how high in pixels, the room it takes on the page as `[left, top,
right, bottom]` in pixels from its middle, its height already in it, and every building as `{x, y, up}`: its spot in tiles from the middle, and how
high it stands in pixels. `dc` is the same for the data center, with `key` null: it isn't one of the
`cities`, and whatever goes round them may have to go round it too.

`spot(d, half)` says where something is that's `d` tiles along the line and reaches `half` tiles either way, as for the coaches: `{x, y, z, climb,
way, lo, hi, order, over}`, or null inside a mountain. It has the `order` of a coach there, and `order + over` is just above it. `land.line` is the
line itself, with its points `land.step` tiles apart, `land.track(d)` how high it runs `d` tiles along, and `land.spans` where it's on a bridge.

**Something see-through over a city**, such as a dome, is a figure with an `order` above all that's under it (`c.x + c.y + c.ext * 1.5 + 3` clears its
houses), big enough for all its `plots`, and in two halves if a train in front of it isn't to be behind the glass. It's see-through by the alpha of its own picture, which the light
of the hour keeps, or by `moves: true` and `fade`, from 0 to 1. Its `img` has to be the same canvas every time, or it's tinted anew every time.
It takes `town: 'town:' + c.key` to go dark with its city, and no `group`, which is for sprites. Pointing goes right through it. No dot of it should
be exactly one of the lights of trains and cars (`SHINE` in daylight.js) unless that's what it is.

## `train`: how it looks from a train (cab.js, cabin.js, cabland.js, cabshaders.js)

The view from a train is in 3D. A biome hands over snippets of GLSL, a few numbers, and functions that build what stands there. The head of
`web/biomes/meadow/train.js` says exactly what each is given and has to give back. The shaders are made anew when you board on another
biome's map.

| field | |
|---|---|
| `consts` | name → a declaration of GLSL that the shaders get: colours, lists of them, functions |
| `water`, `land`, `bank`, `rock` | GLSL that colours the ground under water and out of it, the sides of cuttings, and mountains |
| `plant`, `plants` | GLSL for what's round, such as trees and stones, and which sprites are drawn that way, and how big |
| `horizon` | GLSL for what's far off all round |
| `sky: null` or GLSL | a sky of its own, all of it |
| `over: null` or GLSL | the last word on every spot of ground and things, such as light that dances or a blue that grows with distance |
| `glass: null` or `(tools, map) => …`, and `pane` | what's see-through, such as a tube or a dome over a city: `glass` builds it, `pane` is the GLSL that colours it |
| `colours: {clear, grey, fog}` | the sky's colours, each `[low, high]` |
| `haze: {still, rain, snow, fog}` | how thick the air is, before `air.haze` |
| `falls: null` or `now => ({much, speed, long, ink, near})` | what's in the air in place of rain and snow, such as bubbles or dust |
| `edge: (pond, low) => [height, pond]` | what's past the edge of the map |
| `dry`, `tufts`, `stone`, `poles` | what stands along the line |
| `tunnel` | which sort of mountain is over the tunnels |
| `stand: null` or `(tools, map) => …` | what else stands there |
| `railway: null` or `(tools, map) => …` | the line, in place of the rails, banks and bridges, or of the beam |
| `platform: null` or `(tools, spot, map) => …` | a station |
| `mouth: null` or `(tools, spot, map) => …` | the end of a tunnel |
| `cabin: null` or `{panes, room, desk, plates, wipers}` | the cab you sit in |

What other parts give a train's passengers: the train itself, seen from outside, is `map.trains` carved in 3D, of either type, and its `hung` says
whether the line is a beam overhead. `map.autos` and `map.afloat` are what drives and floats, `paint.paving`, `dirt` and `crops` colour streets
and fields, and `air` tints the light, scales the haze and says whether there are clouds. `air.draw` isn't called from a train: what should be
in the air or over the view there, such as bubbles or dust, is `falls`, `glass` or `over`. A coach whose art has an `end` is built as the smooth
tube of today's hanging train, not from its cubes.

## `city`: the city you zoom into (city.js, plots.js, streets.js)

| field | |
|---|---|
| `many`, `one` | the building styles for several chats, whose blocks can be joined, and for a single one. Each is a key of `looks.styles` |
| `low` | six small buildings for the map, from the middle of a city out |
| `center` | what the sprites of its data centers begin with |
| `plots` | how buildings are spread over the grid of blocks, see plots.js |
| `ground(s, plan)` | lays everything that isn't a chat's building: the ground, what's round the city, what stands there, and what moves. See streets.js |
| `link(s, plan, span)` | joins two blocks of one building: floors over the street, a bridge, a glass tube |

A block is always 7 tiles from the next: 5 for the block, of which a building has the middle 3, and 2 for the street between. A building is a base
of 14 pixels, floors of 11, and a roof.

## `looks`: facts about its sprites (shapes.js, daylight.js, snow.js)

Sprites are known by name in all biomes together, so a name means the same everywhere, and a biome lists only its own. See the head of
`web/biomes/meadow/looks.js`, which lists every field.

## `air`: light and weather (daylight.js, weather.js, sky.js)

| field | |
|---|---|
| `tint: null` or `[r, g, b]` | what the light of any hour is multiplied by, on the map and from a train |
| `weather: {kind: other}` | which weather comes instead of one that makes no sense here |
| `clouds` | whether there are any |
| `draw: null` or `(c, part, unit, clock, now) => …` | draws over everything, such as bubbles or dust, on the map and in the city |
| `look: null` or `(clock, now) => key` | differs whenever `draw` would draw something else |
| `haze` | how thick the air is from a train, 1 being the meadow's |

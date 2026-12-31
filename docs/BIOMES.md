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
| `plan: null` or `(key, r, LOTS) => ({streets, lots})` | its streets, `[main, main, ring]` as lines of tiles from its middle, and up to LOTS building plots from the middle out |

The buildings themselves come from `city.one`, and the small ones between them from `city.low`.

## `land`: how the land lies (chart.js, ground.js)

| field | |
|---|---|
| `shape: null` or `(g, made, about, quick) => more` | fills `made.rise` (height), `made.pond` (how deep the water is, below 0 on land) and `made.green` (how lush) for every cell of `g`. `made` also has `clear` and `wet` (how far to anything built, and to the river) and `mean(x, y)`, the height the cities round a spot ask for. `about` is `{levels, streets, rail}`. What it returns is added to the land, for its other hooks |
| `lift` | how high the railway crosses water |
| `sunk` | how far below its banks water lies |
| `cut`, `river`, `fields` | whether water is cut into the land, a river runs through it, and there are fields |
| `bores: null` or `(bores, levels) => bores` | which mountains the railway goes through are left |
| `bare: null` or `levels => (x, y) => pond` | where there's water while the rest isn't known yet |
| `tree: r => name` | what grows between a city's houses |

## `paint`: how the map is painted (paint.js, and cabland.js for the streets)

| field | |
|---|---|
| `inks` | every colour of the wild land, as `[r, g, b]` |
| `pick(deep, tint, i, v, b, crop, face)` | which of them a dot has: how deep the water is, how lush, where it is, its place in the dither pattern, the field it's in or 0, and whether it's the far bank of water |
| `quick: null` or a number | which `pick` of `wasm/land.c` does the same, faster. Without one, `pick` is asked for every dot |
| `paving`, `dirt`, `crops` | streets and squares `[paving, paler, curb, road, line]` asleep and awake, tracks out of town, and fields |
| `rails: {sleeper, rail, cope, ballast}`, `bridge: {stone, dim}` | the railway and its bridges |
| `scatter: null` or `function*(land, hidden, plain)` | what grows and stands out there, as `[u, v, sprite or picture, height]` |
| `grows` | the sprites that `scatter` uses |
| `over: null` or `(c, land) => …` | draws on the land before anything stands on it |

## `map`: what stands and moves on it (map.js, cab.js)

| field | |
|---|---|
| `peak` | the colours of the mountains over tunnels, see mountain.js, or null for bare rock |
| `still: null` or `(land, figure) => [figures]` | what else stands there. `figure(art, x, y, z, order)` makes one |
| `lights: null` or `land => [{x, y, z, r}]` | the lamps of those |
| `moving: null` or `(scene, land, unseen) => () => [figures]` | what moves besides trains and cars |
| `autos` | what drives in the streets, as things from voxel.js |
| `afloat` | what else moves and is carved, so that a train's passengers see it too. Each leaves a wake |
| `trains: null` or `type => ({train, station, mouth, up, hung})` | what trains look like, for each type in trains.js: `train` is `{front, middle, back}`, `station(turn, side)` a platform and `mouth(turn)` the end of a tunnel, all carved with voxel.js. `up` is how much higher than the line it runs, and `hung` whether it hangs from a beam |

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

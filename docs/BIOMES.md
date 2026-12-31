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

## `train`: how it looks from a train (cab.js, cabland.js, cabshaders.js)

See the head of `web/biomes/meadow/train.js`, which lists every field.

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

Sprites are known by name in all biomes together, so a name means the same everywhere, and a biome lists only its own. `looks` in `biomes.js` is all of
them put together. A new building, small house, data center, plant or floor tile comes in by being listed. Inks are colours of the sprites, as
`'rrggbb rrggbb'`. The head of `web/biomes/meadow/looks.js` says the same, next to the meadow's own.

| field | |
|---|---|
| `styles: {name: …}` | the office buildings, see below. A name is one lower-case word without hyphens |
| `low: {name: {solids, windows, snow}}` | the small buildings. `windows` is `[ink of the left wall or '', of the windows in it, of those in the right wall or '']` |
| `centers: {name: {solids, lights, snow}}` | the data centers, by what their sprites begin with: `name`, `name-hot`, `name-up-…`, `name-roof-…`, `name-cpu-…` and so on. `solids` is `rest => solids or null`, for the sprite `name + rest`, and `lights` the inks that give light |
| `plants`, `others: {beginning: {snow, part, glow}}` | what grows, and the rest, for every sprite whose name begins so. `snow` is the inks that face up, or null when any may, `part` how far down from the top of the picture they do (snow lies there as early as on the ground), and `glow` the inks that give light |
| `tiles: {name: …}` | what a city's floor is made of, for the snow on it: `'paved'`, `'land'`, `'clear'` (none lies, as on water), `'street'`, or `'bare'` for what lies on the floor and stays bare |
| `shine` | inks that give light in pictures that aren't from the sheet: trains, cars and stations |

Only `above` and `turn` of a style have to be there. Its sprites are `name-base`, `name-(on|on2|on3|off|red|calm)[-turn]`, `name-roof[-turn]` and
`name-over-(x|y)-(under|on…|roof)`. Below, `k` is the one digit a sprite's name ends with, as `turn` has it, or 0.

| field of a style | |
|---|---|
| `above` | how high it reaches over its top floor, in pixels |
| `turn: k => ''` | what the sprites of floor k (and the roof on k floors) end with |
| `outline: (k, o) => points` | the shape of floor k, `o` outside the wall. A square without one |
| `inset`, `ledge` | how far a square one stands back from the edge, and how far a ledge round each floor sticks out |
| `roof: k => solids` | what stands on the roof's slab, which is 2 high |
| `base: () => solids`, `floor: k => solids` | instead of the outline, for a ground floor or floors of any solids, such as a dome |
| `lobby`, `lamps` | inks of the ground floor that light up, and of the roof that give light. The windows of the floors are what differs from `name-off` |
| `snow`, `bridge` | inks that face up, of the roof and of the roofs of its bridges |

**Shapes** are what a sprite was drawn from, in sixteenths of a tile, as the view from a train wraps it round them. `solids.js` makes them: `box`,
`tube`, `ball` (a dome with `dip` 0) and `block` are solids, and `ring`, `square`, `rounded` and `fan` outlines, for a solid `{points, z, h}`. An
outline bulges everywhere, so an arch is made of several. What has no solids is a flat picture from a train. `grounded(name)` in `shapes.js` says
whose walls go on down into the ground: every small building, the base of a style, and `name` and `name-hot` of a data center.

## `air`: light and weather (daylight.js, weather.js, sky.js)

| field | |
|---|---|
| `tint: null` or `[r, g, b]` | what the light of any hour is multiplied by, each from 0 to 1. On the map, from a train, and in a city, which is otherwise always seen by day |
| `weather: {kind: other}` | which weather comes instead of one that makes no sense here, as `{rain: 'clear'}`. The kinds are those of `KINDS` in `weather.js`, but for `random` and `real` |
| `clouds` | whether there are any, and their shadows. Without them `weather.now.cloud` is 0 |
| `draw: null` or `(c, part, unit, clock, now) => …` | draws over everything, such as bubbles or dust, on the map and in the city |
| `look: null` or `(clock, now) => key` | differs whenever `draw` would draw something else. Without one it's drawn again whenever the clock moves on |
| `haze` | how thick the air is from a train, 1 being the meadow's |

**Replaced weather** holds whether it's picked in the menu, random or real, and at once when the biome is picked. The menu keeps what was chosen.
`weather.now.kind` is what's shown and `now.asked` what it would have been, so `draw` can still make something of a storm. Where snow is replaced, none
lies. Random weather chooses by what's asked for, so the same may show twice in a row.

**`draw`** gets the canvas of the sky after the clouds and the weather, and before the light of the hour goes over it all, so it leaves the tint alone.
`part` is what's in view as `[left, top, right, bottom]` in the canvas's pixels, `unit` how large a dot of what falls is in those (a pixel of the
drawing, or more when that's tiny), `clock` the seconds things have moved on, and `now` is `weather.now`. With reduced motion `clock` stays 0. It's called when the weather is
turned off too, with `now.kind` as `'off'`.

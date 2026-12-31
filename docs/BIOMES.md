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

`city.build` puts each chat's building on its block and the data center on its own, asks `link` to join what belongs together, then asks
`ground` for everything else. So the ground, what's round the city, what stands about and what moves are all the biome's.

| field | |
|---|---|
| `many`, `one` | the building styles for several chats, whose blocks can be joined, and for a single one. Each is a key of `looks.styles`. A building keeps its style, and one this biome hasn't got is replaced |
| `low` | six small buildings for the map, from the middle of a city out |
| `center` | what the sprites of its data centers begin with, see below |
| `plots` | how buildings are spread over the grid of blocks, for plots.js |
| `ground(s, plan)` | lays everything that isn't a chat's building. `streets(…)` from streets.js makes the meadow's, with what you want different |
| `link(s, plan, span)` | joins two blocks of one building: floors over the street, a bridge, a glass tube |

A block is always 7 tiles from the next: 5 for the block, of which a building has the middle 3, and 2 for the street between. A tile is 32
pixels wide and 16 high, and the spot `x, y, z` is drawn at `(x - y) * 16, (x + y) * 8 - z`. A building is a base of 14 pixels, floors of
11, and a roof.

### Sprites it needs

For each style in `many` and `one`: `<style>-base`, `<style>-<look><turn>` for the looks `on`, `on2`, `on3`, `red`, `calm` and `off`, and
`<style>-roof<turn>`. Styles in `many` also need `<style>-over-<x|y>-<under|on|on2|on3|red|calm|off|roof>`, unless `link` draws something
else. `looks.styles[style]` says how far a sign clears the roof (`above`) and each floor's ending (`turn(k)`).

For `center`, say `dc`: `dc`, `dc-hot`, `dc-roof-<0|1>`, `dc-up-<0…4>-<0|1>`, and `dc-<cpu|gpu|ram|disk>-<0…6>` and `…-hot-<0…6>`.

### `plots`

A block is `[a, b]` counted from the data center's.

| field | |
|---|---|
| `near(p, q)` | whether buildings on `p` and `q` would be too close: one would hide the other, or its sign |
| `slots(rows)` | the blocks a building may stand on. More rows must give more room |
| `size(cells, tall)` | how large the city is with buildings on `cells`, in a window higher than wide (`tall`) or not. The smallest wins |
| `out(p)` | how far a block is from the data center, which decides between plans of one size |

Each biome keeps its own note of where buildings stand, in the browser: `city` and `city:<repo>` for the meadow, `city <key>` and
`city <key>:<repo>` for another. So changing back finds every building where it was.

### `ground(s, plan)`

Called once for each drawing of the city, when the buildings already stand on `s`, a `Scene`. It returns `{step(dt), moving()}`: `step` moves
on by `dt` seconds, and `moving` gives what to show now, as `{name, x, y, z, order, moves: true, fade}`, where `fade` is how solid it is.
A picture made at run time has `img, ax, ay` instead of `name`: a canvas, and the spot in it that stands on the floor.

`plan` has:

| | |
|---|---|
| `biome` | its key. What's kept from one drawing to the next, such as traffic, must not be carried over to another |
| `n`, `dc` | the grid is `n` by `n` blocks, and `dc` is the data center's, as `[i, j]` |
| `blocks` | `[{group, style, i, j, floors}]`, one for each chat's building. `floors` are looks from the ground up |
| `spans` | `[{group, style, a, b, floors}]`, what joins the blocks `a` and `b` into one building |
| `own` | null, or in the city of one repo `{group, busy, failed}` of its data center |
| `used` | a `Set` of `"i,j"`: the blocks with a building, the data center among them |
| `from` | what to add to a block's numbers when rolling dice for it, so it stays the same as the city grows |
| `W`, `mid`, `to` | the city is `W` tiles across, `mid` is its middle, and the drawing reaches `to` tiles from there |
| `base`, `floor` | 14 and 11 |
| `hung` | whether trains hang, see trains.js |
| `plot(i, j)` | the tile `[x, y]` where that block's building begins |
| `roof(i, j)` | how high that block's roof begins, in pixels, or null when nothing stands there |
| `stand(name, x, y, z = 1)` | puts a sprite there that can't be clicked |
| `widen(left, top, right, bottom)` | shows that many more pixels round the buildings, to make room for something big. One number widens all sides |

What a ground may set on `s`:

| | |
|---|---|
| `s.lay(name, x, y)` | a tile of the floor, painted once |
| `s.land = (l, t, r, b) => […]` | what's round the city within that part of the drawing, as `{x, y, z, name}`: what's flat first, then back to front. Drawn a little darker. It must stay a function, as the snow asks it too |
| `s.fade` | how the floor goes into the dark: `{x, y, r, at(f)}`, where `at(f)` is how much is left at `f` of the way out to `r`. null for not at all |
| `s.bounds` | `[left, top, right, bottom]` of all the floor there is |
| `s.backdrop` | a canvas under the floor. A small one is spread over `bounds`, such as a black sky, and darkened like what's round the city. With `.reach = [l, t, r, b]` it is the whole floor, and `land`, `lay` and `fade` are left out |
| `s.lights` | push lamps: `{kind: 'lamp', where: 'floor', flat: true, x, y, r}` |
| `s.put(name, x, y, {solid: false, z})`, `s.things` | what stands there and doesn't move. Push `{img, ax, ay, x, y, z, order}` for a picture made now |

`order` says what's drawn over what, the higher the nearer: buildings are at `x + y + 3`, what `floorsOver` draws at `x + y + 8.4`, and the
metro at 9000 to 9400.

### `link(s, plan, span)`

`floorsOver` (streets.js) carries the upper floors on over the street. A ground can also join buildings that have nothing to do with each
other, with walkways or tubes: it has every block and how high its roof is.

### See-through things, such as bubbles and domes

Push a canvas with see-through colours to `s.things` (no `group`), with an `order` above what it covers: `x + y + 9` for a dome over one block,
something huge such as `1e5` for one over the city. Pointing and clicking go through it to the building, and signs are over everything.
It isn't outlined with a building, or greyed with a dormant one. Use `widen` if it wouldn't fit in the window, and `beyond`, `s.fade`,
`s.backdrop` or your own `s.land` for another land outside it.

### `streets(…)`: the ground with streets

With no arguments it's the meadow's. A name is that of a sprite, and null leaves the thing out.

| option | |
|---|---|
| `tiles` | other names for `road`, `zebra`, `pave`, `grass`, `dirt`, `water` and `bank`. `road-x` and the like keep their ending if there's such a sprite |
| `props` | other names for what stands about: `tree`, `bush`, `bench-r`, `pond`, `court`, `bays`, `low-…`, parked cars and `metro-…` |
| `low` | six small buildings for empty blocks and parks of homes |
| `outside` | `(i, j, from, inTown, {low, cars}) => {ground, lake, put: [{name, x, y, z}]}`: what's on a block that's neither a building's nor in a park |
| `parks` | `{kinds, edge}`: the kinds of park in the city and past its edge, from `lake`, `woods`, `green`, `garden`, `pitch`, `cars` and, past the edge, `homes`. `dicedAs: {kind: name}` rolls a kind's dice under another name, which changes where it comes up |
| `beyond` | `(x, y, past, plan) =>` another tile for one that's `past` tiles outside the city, `''` to leave it bare, or nothing to keep it. Where it answers, nothing stands or drives |
| `vehicles` | `{car, moto, bus, parked}`: lists of names, of which `-ul`, `-ur`, `-dl` and `-dr` are the sprites |
| `walkers` | what people's sprites begin with: `walker-<0…3>-<0|1>` |
| `trees`, `lamps` | the small tree and the lamp by every building |
| `stops` | `{bay, shelter}`, with sprites `-x` and `-y`. With null the buses just pass |
| `signals` | `signal-<red|amber|green>` |
| `metro` | what its sprites begin with: `metro-track`, `-pier`, `-station`, `-car`, `-front`, `-back`, and where trains hang `-beam`, `-pylon`, `-station`, `-tube-rear`, `-tube-front`, `-tube-back` |

`metro: null` leaves the metro out. For a track of another shape, call `metro.build(s, n, name, plan.hung)` and
`metro.show(train, clock, add, name, walker, plan.hung)` with a `name(part)` of your own, or write another.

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

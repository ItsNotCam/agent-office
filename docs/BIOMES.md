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
                 sprites.js, sprites.webp      its own sprites and where each is, both written by pixel/build.py
                 sprites-….webp                more of them, only loaded once something draws one
                 looks.js      facts about its sprites: their shape in 3D, their lights, where snow lies
                 air.js        its light and its weather
                 plane.js      the plane that flies over it, and that you can ride in
```

## How to add a biome

1. **Decide what it's about, and its colours, before drawing anything.** Write the table of roles below for it, with numbers.
2. **Make `web/biomes/<key>/index.js`** with `{key, name, picture, ink}` and nothing else, and add it to `ALL` in `web/biomes.js`. That's a whole biome already: every
   part and every field you leave out shows as pink checkered cubes on flat grey land, so you see what's still to do. Give a file per part as you get to it. What's to be as on the meadow you take from there by name: `...some(meadow, 'board shadow')`, with `some.js`.
3. **Draw its sprites** in `pixel/<name>.py`, its own colours with `colours(...)` at the top, and add the file to `BIOMES` in `pixel/build.py`. Build with
   `python3 -B pixel/build.py`, which writes `sprites.js` and `sprites.webp` into the biome's folder and touches no other biome's files. Import the first in `index.js`, before
   everything else, and give it as `sprites`. See *Sprites*.
4. **Take it in this order**, looking at each with `tests/shots.py` before the next: the ground of the map (`land.js`), what stands on it (`map.js`), the city (`city.js` and
   `looks.js`), the ride (`train.js`), the weather (`air.js`), the plane.
5. **Show somebody one picture early**: one tower before you draw seven, and one map and one city before the rest is built. What's wrong with the looks is cheap to change then, and was a third of all the work later.
   Bring everything that's seen together to the same detail at once, or the rest looks unfinished beside it.
6. **Run `tests/test_biomes.py` from the first day.** It says what's misspelt, which sprites are missing, which shaders don't compile, which solids have no picture, which roof doesn't fit its tower and what no biome may do. All the tests come last.
7. **Go through what you have left out**: `python3 -B tests/taken.py <key>` lists it, also what a picture doesn't show, such as "meteors that hit the ground". `tests/test_biomes.py` only passes when there's nothing left on it. Never take a whole part with `...meadow`: that's how lamp posts came to the seabed.

### Tools

| | |
|---|---|
| `python3 -B pixel/build.py --only <key>` | draws the sprites of this biome alone, in 4 seconds instead of 35. Build once without `--only` before you commit |
| `python3 -B tests/shots.py web OUT --biome <key> [--only close city]` | pictures of every view, always drawn alike. `--same OUT_A OUT_B` compares two sets dot for dot |
| `… --weather storm --moment` | the same at the brightest moment within half a minute: a flash of lightning, a meteor that comes down. Take the whole map (`--only map`), as few strike in a close view |
| `… --look plane coach:3 <name>:9:0.7:4` | one thing from close by in the ride, by day and by night: a sprite or a kind of city by how its name begins, how many tiles off, from which side in radians, how high the eye is, and which one of them. A wrong name lists those there are |
| `python3 -B tests/speed.py /elsewhere/web web --biome <key>` | how fast it is on the real graphics card, beside another copy such as main. A frame has 16 ms by day and by night |
| `python3 -B tests/taken.py <key>` | what it has left out, which shows in pink. `--biome debug` with `tests/shots.py` shows a world of nothing else |

### Cut art

Most sprites are drawn by code. What stands on the maps of the wasteland, the overgrown city and Neo Archipelago, and the furniture of the vaults, is cut out of large sheets that **an image model made**, and brought down to a few colours, dot by dot.

- The small pieces are in the repo, `pixel/wasteart/`, `pixel/vault/`, `pixel/overart/` and `pixel/neoart/`, and `pixel/build.py` needs nothing else. `pixel/wastecut.py`, `pixel/vaultcut.py`, `pixel/overcut.py` and `pixel/neocut.py` cut them. `PIECES` there says of each piece which sheet it's from and where on that,
  measured by hand for exactly those sheets.
- The large sheets are in the repo too, `pixel/sheets/wasteland/`, `pixel/sheets/vault/`, `pixel/sheets/overgrowth/` and `pixel/sheets/neo/`, 124 MB in all, and the page never loads them. **They can't be made again**: a model gives another picture each time, and without them no piece
  can be cut at another size. So never change one: a new picture gets a new name.
- For another biome do it the same way: one script that cuts, with a table of where each piece is from, the small pieces beside it, the sheets in `pixel/sheets/<key>/`, and a line at the top that says a model made the sheets.

### Looks: what the first six taught

- **A colour family for each role, chosen by lightness first.** The commonest fault was one family for everything: each part fine by itself, and together nobody could tell the
  ground from the buildings. Fill this in, and hold every sprite to it:

  | role | lightness, 0 to 100 | |
  |---|---|---|
  | wild ground | one narrow band, at most 10 apart | the quietest thing on the page, with little saturation |
  | streets, tracks, tubes | 15 or more from the ground | one colour, so the eye can follow them |
  | small houses, plants, whatever fills up | near the ground's | must not compete with the offices |
  | offices | the farthest from the ground, 25 or more | what people come to look at |
  | what shines: windows, signs, states | the brightest | red, on and calm have to be told apart on these walls |

  What's round a city is darkened by `rgba(21,17,29,.42)` in the city view, and not on the map: colours there have to be about 1.45 times brighter to come out as meant.
- **Rest as well as richness.** Large plain stretches with a few strong things on them. When everything has detail, nothing is seen. No more of it than the meadow has.
- **Look at it at the widest zoom**, with twelve repos, and again at the closest. A dot smaller than `1 / zoom` vanishes, so what moves or falls has to grow as `1 / zoom` does.
- **By night, in snow and with reduced motion** as well: windows have to light up, and nothing may move or flash that wasn't asked for.
- **Something should happen now and then.** Drifting specks alone were called boring. One event every few seconds is remembered.

`biome(key)` gives one of them, and the meadow when nobody knows the key. `land.biome` and `map.biome` are always a key, never undefined.

## Rules

- Every part is **whole** once `biomes.js` has it: a field you leave out is that of `web/biomes/debug/`, the flat world with pink checkered cubes. It isn't in the menu (`hidden: true`), but `localStorage.biome = 'debug'` on the page shows it.
- What's to be as on another biome is taken by name, `...some(meadow, 'horizon poles')`, which stops at a name that isn't there.
- A worker loads all of it, so nothing may touch the page (`document`, `localStorage`) while a file is being loaded, only when it's called.
- These files may import what knows nothing of biomes: `ground.js`, `dice.js`, `railway.js`, `mountain.js`, `voxel.js`, `boats.js`, `isles.js`,
  `solids.js`, `streets.js`, `traffic.js`, `parks.js`, `metro.js`, `monorail.js`, `kit.js`, `skins.js`. Never `biomes.js`, `paint.js`, `map.js`, `city.js`, `cab*.js`, `scene.js`,
  `sheet.js`, `shapes.js`, `snow.js` or `daylight.js`: those load the biomes. When a hook needs something of theirs, it's handed over as an argument.
- The same map always looks the same. Roll dice with `rng(seed)` or `dice(seed)`, never `Math.random`.
- A function that's `null` means: do the usual, which is what the meadow does. Say so if you want that, as a `null` that you leave out may be a pink cube.

## Sprites

What all biomes share is one picture, `web/img/atlas.webp`, with its places in `web/atlas.js`. What a biome has of its own is another, in its own folder, and the page only loads that of the
biome on show. On the page the two are one canvas, `sheet` in `sheet.js`, with the biome's own right below what all share. `WHERE[name]` says where a sprite is on it:
`[x, y, wide, tall, foot x, foot y, tiles x, tiles y]`.

- `index.js` has `import sprites from './sprites.js'` as its **first** import. That puts the biome's own into `WHERE`, so the files after it may look there while they load.
- Every name is there once, over all biomes: begin yours with something of your own, such as `ws-`. The build stops at a name that's taken.
- `WHERE` has the sprites of all biomes, and the sheet only those that all share and those of the biome on show. `here(name)` in `sheet.js` tells which. So never use another biome's.
- **At most 8192 rows for the train view**: what all share and a biome's own are one picture on the graphics card, and many take none higher. The build says how many you have and stops
  when it's too many. What all share takes about 3600, and the six with sprites of their own 500 to 1500 each. Large pictures that the train view builds as shapes don't count:
  name them in `SOLID` in `pixel/build.py`, and they go below the rest.
- **Large pictures of which a map only needs some, and what only shows inside a place**, can wait in files of their own, `sprites-<part>.webp`: name them in `APART` in `pixel/build.py`, and in `SOLID` too,
  as the train view never has them. Nothing else has to be done: drawing such a sprite asks for its part. A scene isn't drawn before all it shows is there, so nobody sees a gap, and a new map only takes
  the place of the old one then. If a part can't be loaded, the rest is drawn without it, and it's asked for again after 5 seconds. Only what a scene gets later, such as someone who walks in, is left out for a moment.
  How large one is `WHERE` says from the start, but it's only on the sheet once `here(name)` says so. The worker that paints the map never loads any, so none may be in `paint.grows`.
  Whoever draws from the sheet without a scene asks `lacks(name)` first or waits for `need(names)`. Whatever has a copy of all of the sheet drops it in `grown(…)`, as the sheet is higher then, and a pattern that
  goes by a sprite's row takes `rowOf(name)`, as parts lie on the sheet in the order they came. The wasteland's vaults and large places are such parts: its sheet has 257 KB from the start, and 479 KB wait.
- `sheet.js` changes the biome: `change(key)` waits for the picture, and only then is anything different on the page. If it doesn't load, the old biome stays and the page says so. Whatever
  keeps a **copy of the sheet**, or of a part of it by its place, has to drop it in `renewed(…)`. `tests/test_sheet.py` goes from each biome to every other and finds those that don't.
- Several can draw at the same time, each in their own biome: the build only writes the files of a biome whose sprites have changed. After a merge, build once more.

## No ground

A biome whose cities float, with only sky under them, has `ground: false` beside its parts. Then everything lies at height 0, and all that the meadow would put on its land is gone at once: hills, lakes, the
river, fields, tunnels, trees and bushes, lamps and what they throw on the ground, the pools of light at stops, clouds and their shadows, the poles and plants along the line, and meteors that come down. From a
train there's only something underfoot where `train.streets` paints it, and past that you look down into the sky. `web/nothing.js` has the list. What the biome says itself still counts, field by field. Taking
one of these from the meadow brings it back, which `tests/test_biomes.py` finds.

It's still up to you what the map shows where nothing is (`paint.pick`, whose `deep` is always -9, and whose `tint` is the `green` that your `land.shape` fills in), what a city stands on (`paint.streets` and
`paint.over`), and what carries the railway (`paint.railway`, `train.railway`). The space station is built this way.

## Several kinds of city in one land

A biome whose cities are all alike says nothing of it. Another has `kinds` beside its parts:

```js
export default {key: 'waste', name: 'Wasteland', land, map, city, kinds: {
  vault: {often: 5, towns: {grown: k => k, plan: vaultPlan}, map: {town: rock}, city: vaultCity},
  crater: {often: 2, once: true, least: 6, towns: {grown: steps, plan: craterPlan}},
  camp: {often: 3, most: 13},
}};
```

| field | |
|---|---|
| `often` | how often it comes up beside the others, 1 unless said |
| `once` | at most one of them on a map |
| `least`, `most` | how many chats a repo has to have, or may have, to become one |
| `towns`, `land`, `map`, `city` | what's different in a city of this kind, field by field. All else is the biome's |

A repo's kind comes from its name and how many chats it has when it's first seen, the largest first, and then it's kept in the browser: it doesn't change as chats come and go, not
even below `least` or above `most`. Have one kind with neither `once`, `least` nor `most`, so that every repo can be something: `test_biomes.py` asks for it.

Whatever is about **one city** goes by its kind: all of `towns` but `level` of the data center, `land.tree`, `map.town`, `round`, `autos` and `glow`, and all of `city`.
What's about **the land as a whole** is asked of the biome, and told the cities with their `kind`, `k` (chats) and `size`: `land.shape`, `map.still`, `tall`, `moving` and
`train.stand`, whose `map.all` they are. When all chats are in one city, for all repos together, that's of no kind, and so just the biome's.

**A kind that shows its chats in its own way**, such as windows in a mountain, has two hooks:

- `map.town(tools, city, now)` draws one city on the map. `tools` are `stand(name, x, y, z, more)` for a sprite, `show(art, x, y, z, order, more)` for a picture `{img, ax, ay}`,
  `houses()` and `center()` for the usual ones (`center` only where `towns.hut` has one), `group`, `ground` (how high the city lies) and `high(x, y)`. `now.looks` has one of `on`, `calm`, `red` and `off` for each chat, `now.awake` how many
  are awake, and `now.run` what they run. It returns `top`, how many pixels above the ground the sign goes, and without `center()` also `hut`, the spot `[x, y, z]` where it says what runs.
- `city.building(s, plan, b, usual)` draws one chat in the city: push things with `group: b.group` to `s.things`, or with `s.put`. It returns `roof`, how high it is, and `sign`, `[x, y, z]`.
  `usual()` draws the office building and returns the same.

Whatever is given the `group`, sprite or picture, is what can be clicked, to the dot, and is lit up when pointed at. A picture may have a `dark` one, shown when all in it are asleep.
A train's passengers see the sprites, by what `looks` says of their shape, and no pictures: a mountain of a kind is built for them in `train.stand`.

## `towns`: where the cities are, and their streets (towns.js)

| field | |
|---|---|
| `across`, `down`, `gap` | how much room there is between two cities, on the page and on the ground |
| `level: [least, span]` | how high a city lies, in pixels |
| `plan: null` or `(key, r, LOTS, size) => ({streets, lots, ext, up})` | its streets, `[main, main, ring]` as lines of tiles from its middle, and up to LOTS building plots from the middle out. `key` is the repo, and `r` its dice. A plot, and a point of a street, may be `[x, y, rise]`: so many pixels higher or lower than the city, with the land under it, as on the terraces of a crater. `ext` and `up` can be left out: see below |
| `grown: null` or `k => size` | how large a city with `k` chats is, which `plan` then gets. See below |
| `hut` | whether a city's own data center stands among its houses on the map, on one of its first five plots. Without it every plot is for chats, and a plan with an `ext` may have none |
| `keep: null` or `city => tiles` | how far from its middle a city has something round it that the railway may not cut into, such as a dome. It's asked of the data center too, whose `key` is null. The line stays 1.3 tiles further out, and a station 2.4. With null, for all or for one city, the line only keeps clear of the buildings, or of `ext` where the plan has one |

The buildings themselves come from `city.one`, and the small ones between them from `city.low`.

**A place of a given size**, such as a mountain or a stadium, has a plan with `ext`, how far it reaches in tiles, and `up`, how high in pixels. Then that's the room it takes, for the
line and the neighbours too, and it has to hold all its plots. `grown` says how it follows from the chats: `k => k` for one that grows with each, or
`k => [6, 14, 24].filter(n => k >= n).length` for steps. Within a step, no other city and no bit of the line moves because of a new chat.

A plan of its own has to give at least one plot, and the city's own data center goes on one of the first five. A line of a street is many points,
close together (.16 tiles apart as the meadow has them). The third is taken to be the ring, which only has a gap where the railway crosses it, while
the first two are cut off there on both sides of their middle point. A city with under 12 buildings only gets the first two. Cars drive on lines of
more than 30 points within the city, and where there's none there are no cars.

## `land`: how the land lies (chart.js, ground.js)

| field | |
|---|---|
| `shape: null` or `(g, made, about, quick) => more` | fills `made.rise` (height), `made.pond` (how deep the water is, below 0 on land) and `made.green` (how lush) for every cell of `g`. `made` also has `clear` and `wet` (how far to anything built, and to the river) and `mean(x, y)`, the height the cities round a spot ask for. `about` is `{levels, streets, rail, cities, lots}`, where `cities` are as in `map.still` and `lots` is every building as `{x, y, name, up}`. What it returns is added to the land, for its other hooks. It may return a function instead, which is called once the cities are level, and what that returns is added |
| `shore` | whether `pond` is water that laps round the cities, as the sea does with its islands: it's then held off their paving, and the land falls to it |
| `lift` | how high the railway crosses water |
| `aloft` | how high it keeps above the land everywhere else, as on pylons |
| `float` | how many pixels the line floats over where it would lie, the ground staying down |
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
| `pick(deep, tint, i, v, b, crop, face, j)` | which of them a dot has, as its place in `inks`: how deep the water is, how lush, where it is, its place in the dither pattern, the field it's in, and the far bank of water. `crop` is 0 outside the fields, and else 1 + 2 × which of `crops` + which of its two colours. `face` is 0, or how many dots down the far bank of sunken water a dot is. `v` is the dot's row in the picture and `j` its row before the land was lifted, for what lies on the ground and has to follow its height, such as a dune's crest. The loops of `wasm/land.c` don't have `j` |
| `coarse(deep, tint, i, v)` | the same for the rough picture that shows while the real one is painted, a dot for every cell |
| `lights: null` or seven numbers | what a slope multiplies its colour by, from the one facing most away from the sun to the one facing it most. `null` runs from about half to almost one and a half, which turns pale sand cream |
| `quick: null` or a number | which `pick` of `wasm/land.c` does the same, faster: 0 is the meadow's, 1 that of both archipelagos. Without one, `pick` is asked for every dot |
| `paving`, `dirt`, `crops` | streets and squares `[paving, paler, curb, road, line]` asleep and awake, tracks out of town, and fields |
| `rails: {sleeper, rail, cope, ballast}`, `bridge: {stone, dim}` | the railway and its bridges. `ballast` and `dim` are two colours, `stone` three. `bridge: null` is for a line that needs none, such as a cable: then there are no shadows of bridges on the water either |
| `grass`, `water` | the meadow's greens and blues, which the view from a train still takes |
| `scatter: null` or `function*(land, hidden, plain)` | what grows and stands out there, as `[u, v, sprite or picture, height]` |
| `grows` | the sprites that `scatter` uses |
| `over: null` or `(c, land) => …` | draws on the land before anything stands on it |
| `streets: null`, `false` or `function*(land, take, tools)` | the streets and squares on the flat map, instead of the meadow's, or none at all, on the map and from a train. See below |
| `lamps` | whether there are lamps along the streets, whose light lies on the map at night and which a train passes. Without streets there are none |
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

`railway`, and `streets` when it's a function, are about the map only. What a train's passengers see of them is up to `train`.

## `map`: what stands and moves on it (map.js, cab.js)

| field | |
|---|---|
| `town: null` or `(tools, city, now) => ({top, hut})` | draws a city's chats in place of houses. See *Several kinds of city* |
| `round: null` or `(land, figure, city) => [figures]` | what stands round one city, as `still` has it for all of them. Each city asks its own kind |
| `peak` | the colours of the mountains over tunnels, `{lit, shaded, white, blue, foot}` as in mountain.js, or null for bare rock. `foot` is the grass at the bottom, and can be left out |
| `hill: null` or `(r, wide, high, f, peak) => canvas` | what stands over a tunnel instead of a mountain, such as a mesa. It's asked as `mountain()` is, and gives a picture that stands on the same spot: in the middle, 16 pixels up from its bottom |
| `still: null` or `(land, figure, cities, spot, dc, stops) => [figures]` | what else stands there. `figure(art, x, y, z, order)` makes one, and snow lies on it if it has `stays`. With `night`, a picture as large as its own, that goes over it when the lamps are on, as bright as it is. `spot` is for what goes along the railway, `dc` is the data center, see below, and `stops` is where trains call: `{at, dir}`, how far along the line, and which way is out of the city. It may be a generator that yields now and then and returns the list, if drawing it all takes long |
| `lights: null` or `land => [{x, y, z, r}]` | the lamps of those |
| `tall: null` or `(land, cities, dc) => [{x, y, r, tall}]` | what the plane has to stay clear of besides houses, trees, mountains and the railway: where it is and how far it reaches from there, in tiles, and how high it is above the land. With the `name` of something that `paint.scatter` grows, that's how large all of those are, which otherwise count as thin posts. See `plane` below |
| `pools: null` or `land => [{x, y, r, much, at}]` | more light on the ground after sunset, besides that of windows and street lamps: how far it reaches in pixels, how strong it is and which share of all lamps is on when it comes on, both from 0 to 1 |
| `moving: null` or `(scene, land, unseen, cities) => now => [figures]` | what moves besides trains and cars. `now` is the weather, as `weather.now` has it |
| `autos` | what drives in the streets, as things from voxel.js |
| `walkers` | null, or what the sprites of those who wait at the stations begin with, in place of `walker` |
| `afloat` | what else moves and is carved, so that a train's passengers see it too. Each leaves a wake |
| `glow: null`, `'r,g,b'` or `false` | the colour of the light that lies round a city and its stations at night, null for that of street lamps. `false` for none, where there's no ground for it to fall on |
| `carved` | the same for what goes on the ground or in the air, or stands there and moves, such as a door: no wake, and `autos` doesn't have to have it, whose things drive in the streets by themselves |
| `trains: null` or `type => ({train, station, mouth, up, hung, called})` | what trains look like, for each type in trains.js: `train` is `{front, middle, back}`, which makes four coaches, or a list of as many as there are, from the first on, in which you sit. An animal that pulls wagons can be the first, as in the wasteland. `called` is what the page calls it, in small letters: "Ride this train". `station(turn, side)` a platform and `mouth(turn)` the end of a tunnel, all carved with voxel.js. `up` is how much higher than the line it runs, in pixels, and `hung` whether it hangs from a beam, with its shadow below. A hung one may say what the beam and pylons are made of on the map, as `iron` and `stone`, [r, g, b] each. It gives the very same things every time it's asked for a type, as what's made of them is kept by them A coach with a `solid`, as `{many, long, build: (mesh, n) => …}`, is built by that for the ride and not carved: `many` steps of how it moves, such as legs and wheels, one every `long` tiles of its way. `biomes/wasteland/cart.js` has some |

A figure of `moving` may paint itself, with `draw(c, scene, hour)`, for what lies over all of the picture and would take far too long as sprites side by
side, such as light on a sea floor. It's called in its turn by `order`, and `hour.light` is `[red, green, blue, how many of the lamps are on]`, each from 0 to 1. `hour` is null by plain day. So nothing tints it: it has to
allow for the hour itself. What moves and is large is best done that way too, as every other picture made while the page runs is tinted dot by dot. A
lamp of `lights` may have an `ink` of its own, as `'r,g,b'`.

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

**What paints itself** is any figure or mover with `draw(c, scene, hour)`, in place of a picture, on the map and in the city: light over all of it, or hundreds of dots. `hour` is null by day, and else `hour.light` is
`[r, g, b, lamps]`, with which it tints itself, and `hour.stamp` changes whenever that does. Pictures made at run time are tinted dot by dot, on a canvas that has to be read back for it, so a few hundred of them take
seconds at night. Give those a `draw` that tints them with `multiply` once for each stamp, as `shining` in `biomes/solarpunk/domes.js` does.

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
| `colours: {clear, grey, fog}` | the sky's colours, each `[low, high]`. With `night`, what those two are multiplied by at night |
| `haze: {still, rain, snow, fog}` | how thick the air is, before `air.haze` |
| `falls: null` or `now => ({much, speed, long, ink, near, blow, slant})` | what's in the air in place of rain and snow, such as bubbles or dust. Or a list of several |
| `indoors: null` or `(eye, {land}) => 0..1` | how far you're under a roof, where the air is clear and nothing comes down |
| `tell: null` or `(now, still) => [number, …]` | up to four numbers about the weather that only this biome knows, for its GLSL: all its shaders have them as `u_own`, for what bends, glows or churns. `still` is true with reduced motion |
| `storm` | GLSL for what the weather does to the built-in sky, over the clouds and behind the horizon. See the archipelago's hurricane |
| `edge: (pond, low) => [height, pond]` | what's past the edge of the map |
| `dry`, `tufts`, `stone`, `poles` | what stands along the line |
| `holes` | `true`: there's only ground where `streets` paints any. Everywhere else you look through it into the sky, below you as well, as on the space station. What stands lower than the ground then has to be built by `stand`. Or GLSL that's true where there's no ground, such as under a rock that hangs, see the upwell |
| `people: null` or `(seed, mesh, spot) => …` | who waits at a station, or null for those in plain clothes. It gives `(u, v, z) => colour or null`, which is carved from cubes in a box of 8 by 14 by 25, as `person` in cabland.js is. Or it gives nothing, and builds them into `mesh` itself, such as with `kit`: `spot([u, v, h])` takes 48ths of a tile, u to where they look, and they're about 25 high |
| `faces: null` or GLSL | what the flat faces of your shapes are made of: `skins()` of `skins.js`, see below |
| `shadow` | what's left of the light by day where something throws a shadow on the ground, as GLSL: the darker, the harder the sun |
| `board` | the colours of a station's sign: its edge, the line in that, the ground and the name |
| `tunnel` | which sort of mountain is over the tunnels |
| `bore: null` or GLSL | how a tunnel looks inside, in place of brick |
| `murk: null` or `now => ({thick, gloomy, dull})` | how foggy it is in the ride, whether the sky is grey, and in which colours it is in this weather, in place of `colours.grey`, where that's another matter than on the map. Any of the three |
| `stand: null` or `(tools, map) => …` | what else stands there |
| `streets: null` or `(c, land, usual) => …` | the paving and the streets, drawn on a canvas as they lie, in tiles. `usual()` draws the meadow's |
| `railway: null` or `(tools, map) => …` | the line, in place of the rails, banks and bridges, or of the beam. The ground stays under its bed then, also where the map has a bridge |
| `platform: null` or `(tools, spot, map) => …` | a station |
| `mouth: null` or `(tools, spot, map) => …` | the end of a tunnel |
| `lamps: null` or `(tools, all) => …` | the lamps along a street, in place of the iron posts |
| `cabin: null` or `{panes, room, play, kinds, desk, plates, edges, wipers, open, wear}` | the cab you sit in, `open` if its sides have no glass. `play` is GLSL for what falls into it in place of the sun, and `kinds` has another cab for a type of train |

What other parts give a train's passengers: the train itself, seen from outside, is `map.trains` carved in 3D, of either type, and its `hung` says
whether the line is a beam overhead. `map.autos` and `map.afloat` are what drives and floats, `paint.paving`, `dirt` and `crops` colour streets
and fields, and `air` tints the light, scales the haze and says whether there are clouds. `air.draw` isn't called from a train: what should be
in the air or over the view there, such as bubbles or dust, is `falls`, `glass` or `over`. A coach whose art has an `end` is built as the smooth
tube of today's hanging train, not from its cubes.

### Shapes of flat faces (kit.js, skins.js)

For what stands along the line there's a kit that all biomes share. `kit(mesh, wake, fine)` has `box`, `sheet`, `lathe`, `loft`, `bar`, `hoop`, `limb`, `hexa` and `face`, which build into any mesh that a hook is handed, and
`here`, `by` and `turned` say where. A colour there is `[red, green, blue, material]`, with a material from `MADE`: `TIN`, `PLANK`, `STONE`, `BRICK`, `PAINT`, `PANES`, `ROCK`, `LAMP` (which gives light) and so on. Each is
drawn dot by dot on the graphics card, so a wall of planks is one face, not forty.

- Say `faces: skins()` in `train.js`. Without it such faces are of one plain colour each.
- **Materials of your own** are GLSL by their number: `skins({[OWN]: '…'})`. They may change `ink`, say in `t` how many tones lighter or darker a dot is, or set `c` themselves, and `done` with it. The wasteland's `skins.js` has
  its earth and the hide of its oxen that way.
- In the mesh they're of `KIND.FACE`, with fields of their own: `data` is how wide and high a face is, how fine its dots are and a number for its dice, `ink` its colour and material as four bytes, `up` how much light falls on it.
  Never pack several numbers into one: some graphics cards count in 16 bits, and the browser that runs the tests isn't one of them.

## `city`: the city you zoom into (city.js, plots.js, streets.js)

`city.build` puts each chat's building on its block and the data center on its own, asks `link` to join what belongs together, then asks
`ground` for everything else. So the ground, what's round the city, what stands about and what moves are all the biome's.

| field | |
|---|---|
| `many`, `one` | the building styles for several chats, whose blocks can be joined, and for a single one. Each is a key of `looks.styles`. A building keeps its style, and one this biome hasn't got is replaced |
| `low` | six small buildings for the map, from the middle of a city out |
| `center` | what the sprites of its data centers begin with, see below |
| `plots` | how buildings are spread over the grid of blocks, for plots.js |
| `building: null` or `(s, plan, b, usual) => ({roof, sign})` | draws one of `plan.blocks` in place of an office building. See *Several kinds of city* |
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
| `beside: null` or `p => blocks` | the four blocks next to `p`, the best one first, for a building that's joined onto the one there |
| `keeps: null` or `p => boolean` | a building that has a place keeps it. Or whether it may, for a biome whose places are others than they were |
| `fits: null` or `(p, agents) => cost` | for blocks that aren't all the same: what it costs to have a chat with so many agents on block `p`, added to `out`, and `Infinity` where it can't be. A chat that has outgrown its block gets another one, and only that chat moves. One that's joined onto another takes the best block there is beside it, even one with `Infinity` |
| `frame: null` or `cells => [first, last]` | the first and last row and column of the grid, which is otherwise as large as `cells` need. For a city whose data center must stay in the middle |

A block needn't be a whole number, so a city needn't be a grid: Atlantis has rings. Keep to sixteenths, and `frame` must give whole ones.

Each biome keeps its own note of where buildings stand, in the browser: `city` and `city:<repo>` for the meadow, `city <key>` and
`city <key>:<repo>` for another. So changing back finds every building where it was.

### `ground(s, plan)`

Called once for each drawing of the city, when the buildings already stand on `s`, a `Scene`. It returns `{step(dt), moving(now)}`: `step` moves
on by `dt` seconds, and `moving` gives what to show now, as `{name, x, y, z, order, moves: true, fade}`, where `fade` is how solid it is.
A picture made at run time has `img, ax, ay` instead of `name`: a canvas, and the spot in it that stands on the floor.

`plan` has:

| | |
|---|---|
| `biome` | its key. What's kept from one drawing to the next, such as traffic, must not be carried over to another |
| `n`, `dc` | the grid is `n` by `n` blocks, and `dc` is the data center's, as `[i, j]` |
| `blocks` | `[{group, style, i, j, floors}]`, one for each chat's building. `floors` are looks from the ground up, at most 7, and `looks`, where the page gives it, is one for every agent at work |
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
| `s.land = (l, t, r, b) => […]` | what's round the city within that part of the drawing, as `{x, y, z, name}`: what's flat first, then back to front. Drawn a little darker, see `s.outskirts`. It must stay a function, as the snow asks it too |
| `s.outskirts` | the colour that darkens what's round the city, backdrop and all. Left out: `rgba(21,17,29,.42)`. A biome whose ground is pale dims less, or it turns to mud |
| `s.fade` | how the floor goes into the dark: `{x, y, r, at(f)}`, where `at(f)` is how much is left at `f` of the way out to `r`. null for not at all |
| `s.bounds` | `[left, top, right, bottom]` of all the floor there is |
| `s.backdrop` | a canvas under the floor. A small one is spread over `bounds`, such as a black sky, and darkened like what's round the city. With `.reach = [l, t, r, b]` it is the whole floor, and `land`, `lay` and `fade` are left out |
| `s.dozes` | true if the biome's own pictures show which chat is asleep (`looks` has `off` for it), so that nothing is greyed |
| `s.buried` | true for a city underground: no weather is drawn over it, and no plane flies there |
| `s.gloom` | how dark what's round the city is, from 0 to 1, .42 unless said. `dim` on something in `s.things` or from `stand` is the same for that alone |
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
| `props` | other names for what stands about: `tree`, `bush`, `bench-r`, `pond`, `court`, `bays`, `low-…`, parked cars and `metro-…`. Or `(x, y) => name`, by where it stands |
| `low` | six small buildings for empty blocks and parks of homes |
| `outside` | `(i, j, from, inTown, {low, cars}) => {ground, lake, put: [{name, x, y, z}]}`: what's on a block that's neither a building's nor in a park |
| `parks` | `{kinds, edge}`: the kinds of park in the city and past its edge, from `lake`, `woods`, `green`, `garden`, `pitch`, `cars` and, past the edge, `homes`. `dicedAs: {kind: name}` rolls a kind's dice under another name, which changes where it comes up. `apart: (p, q, from) => bool` keeps the street between two blocks from being swallowed by a park |
| `beyond` | `(x, y, past, plan) =>` another tile for one that isn't the buildings' own, `''` to leave it bare, or nothing to keep it. `past` is how many tiles it is outside the grid, below 0 inside. Where it answers, nothing stands or drives, there are no parks, and streets that only led there are grass. So the city can be of any shape, as the archipelago's is |
| `vehicles` | `{car, moto, bus, parked}`: lists of names, of which `-ul`, `-ur`, `-dl` and `-dr` are the sprites |
| `walkers` | what people's sprites begin with: `walker-<0…3>-<0|1>` |
| `trees`, `lamps` | the small tree and the lamp by every building |
| `stops` | `{bay, shelter}`, with sprites `-x` and `-y`. With null the buses just pass |
| `signals` | `signal-<red|amber|green>` |
| `metro` | what its sprites begin with: `metro-track`, `-pier`, `-station`, `-car`, `-front`, `-back`, and where trains hang `-beam`, `-pylon`, `-station`, `-tube-rear`, `-tube-front`, `-tube-back` |

`metro: null` leaves the metro out. For a track of another shape, call `metro.build(s, n, name, plan.hung)` and
`metro.show(train, clock, add, name, walker, plan.hung)` with a `name(part)` of your own, or write another.

## `looks`: facts about its sprites (shapes.js, daylight.js, snow.js)

Sprites are known by name in all biomes together, so a name means the same everywhere, and a biome lists only its own. `looks` in `biomes.js` is all of
them put together. A new building, small house, data center, plant or floor tile comes in by being listed. Inks are colours of the sprites, as
`'rrggbb rrggbb'`. The head of `web/biomes/meadow/looks.js` says the same, next to the meadow's own.

| field | |
|---|---|
| `styles: {name: …}` | the office buildings, see below. A name is one lower-case word without hyphens |
| `low: {name: {solids, windows, snow}}` | the small buildings. `windows` is `[ink of the left wall or '', of the windows in it, of those in the right wall or '']` |
| `centers: {name: {solids, lights, snow, above}}` | the data centers, by what their sprites begin with: `name`, `name-hot`, `name-up-…`, `name-roof-…`, `name-cpu-…` and so on. `solids` is `rest => solids or null`, for the sprite `name + rest`, and `lights` the inks that give light. `above` is how far its roof reaches over its top floor, in pixels: with it the plane keeps clear of all three storeys that a busy one gets, and without it only of 4.4 tiles, or 3.6 for a city's own |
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
| `hues: null` or `{dusk, dawn}` | the light of the hours itself, in place of the usual one: five colours each, `[r, g, b]` from 0 to 1, from the middle of the night to full day, before `tint` |
| `kinds: null` or `{kind: name}` | which kinds of weather there are here at all, in the menu and by chance, and what each is called: `{clear: 'Clear skies', storm: 'Sandstorm'}`. In place of a name it can be `[name, picture]`, nine rows of nine letters in the colours of `INK` in `weather.js`. `clear` has to be one of them. `null` is all of those in `KINDS` in `weather.js`. A key that isn't in there is a kind that only this biome has |
| `sorts: {kind: {…}}` | what a kind is made of here, where that differs from `SORTS` in `weather.js`, and what one of its own is made of. See below |
| `clouds` | whether there are any, and their shadows. Without them `weather.now.cloud` is 0 |
| `hits` | whether the rocks in a storm of meteors come down on the land. With `false` they all fly past, as in space |
| `draw: null` or `(c, part, unit, clock, now, scene) => …` | draws over everything, such as bubbles or dust, on the map and in the city |
| `glow: null` or `(c, part, unit, clock, now, scene) => …` | the same, but for what gives light, so it's drawn after the light of the hour has gone over it all |
| `behind: null` or `(c, clock, now, scene) => …` | draws what's far off, such as lightning in a nebula: over the ground, and behind all that stands on it. It's in the drawing's own pixels, and gets the light of the hour like the rest of it. The ground is one picture, so what should hide it there, such as a wheel of the space station, has to be cut out of it. Not called underground or with reduced motion |
| `look: null` or `(clock, now, scene) => key` | differs whenever `draw` would draw something else. Without one it's drawn again whenever the clock moves on |
| `shelter: null` or `scene => [[[x, y], …], …]` | what's under a roof, such as a dome, as outlines in the drawing's own pixels: no rain, snow or fog of `weather.js` is drawn in those. `draw` has to leave them out by itself |
| `haze` | how thick the air is from a train, 1 being the meadow's |

**What a kind of weather is made of**: `cloud`, `rain`, `snow` and `fog` from 0 to 1, `wind` as `[across, down]`, `gloomy` for grey clouds, `thunder` for lightning now and then, `meteors`, 1 for a shower and 2 for a storm of them, and
`often`, how likely it is by chance. What `sorts` leaves out is as that kind is on the meadow, or with `as` as another kind is there: `{storm: {as: 'fog', thunder: true}}` is a dry storm in thick dust. A kind that the meadow doesn't have begins as clear skies.

Any other number in there is the biome's own: `{storm: {as: 'fog', rads: 1}}`. All numbers come and go over two seconds, and `weather.now` has them for `draw`, `glow`, `behind`, `map.moving`, and `falls`, `murk` and `tell` of the ride: `now.rads` there. `now.kind` is the kind itself, which changes at once.
What it looks like is for `draw` and the ride to say: under water `rain: {as: 'clear'}` keeps the drops away, `draw` makes bubbles where `now.kind === 'rain'`, and `kinds` calls it Bubbles.

**Weather that makes no sense here**, such as snow in a desert, is left out of `kinds`. Then it's not in the menu, never comes by chance, and is clear skies when it really snows outside. When it was picked in another
biome, this one has random weather, and that one has its snow again later: what was picked is kept in the browser by its key. So a key of a kind may not change once people have it. `Real time`, the weather outside, is only offered where `kinds` has
`real: 'Real time'`: it's for land like that at home, as the meadow and the archipelagos are, and not for the moon. Where no kind has `snow` in it, none lies.

**`draw`** gets the canvas of the sky after the clouds and the weather, and before the light of the hour goes over it all, so it leaves the tint alone.
`part` is what's in view as `[left, top, right, bottom]` in the canvas's pixels, `unit` how large a dot of what falls is in those (a pixel of the
drawing, or more when that's tiny), `clock` the seconds things have moved on, and `now` is `weather.now`. With reduced motion `clock` stays 0. It's called when the weather is
turned off too, with `now.kind` as `'off'`.

`scene.part` is what's in view in the drawing's own pixels, so `k = (part[2] - part[0]) / (scene.part[2] - scene.part[0])` turns those into the canvas's. On the map, which alone has a `scene.site`, `scene.bounds` is where the land ends. Whatever is
more than a few drops, such as dust or the arms of a storm, has to fade out towards there, or it hangs over the black beyond: `ashore(c, part, scene)` of `ground.js` does that to all that's drawn so far.

## `plane`: what flies over it (planes.js, plane.js, cockpit.js, flight.js)

It goes round through all the cities, passes over the city you're in, and can be ridden, seen from outside or from the pilot's seat. It needn't be a plane: anything with a body that somebody sits in will do.

| field | |
|---|---|
| `called` | what it is, in small letters: `plane` makes "Plane ride" and "Ride this plane" |
| `parts` | what it's built of. `biomes/meadow/plane.js` explains how, and the rules for it |
| `propellers` | what turns, or `[]` |
| `frames` | what changes all the time, such as a flame: lists of more parts, shown one after the other, twelve a second, or `[]`. They may reach 16 to the back, and have no shadow. `biomes/moon/plane.js` has a flame |
| `large` | how many times as large as others it's drawn on the map, 1 if it's left out. The ride has it as large as its parts say |
| `wear` | `null`, or `(colour, u, v, w, side) => colour`: dents, rust and dirt on it as the map shows it, by where a dot is, in the units of its parts. `side` is 0 for the top, 1 and 2 for right and left, 3 and 4 for front and back. A fourth number 1 in the colour has it glow. The ride leaves it out |
| `solid` | `null`, or `{body: (mesh, within) => …, frame: (mesh, n) => …}`: what the ride shows instead of the parts and the frames, for one that needs more detail than parts give. The pilot is up to it, and from `within` all that's before the pilot's eyes. As large as the parts are, as the route keeps clear of those. `biomes/wasteland/ship.js` is one |
| `ink` | its own colours, or others for the shared ones: `INK` in `planes.js`. The pilot is in `skin`, `cap` and `scarf`, and the windscreen in `pane` |

It's carved for the map and built in 3D for the ride from the same parts, and its shadow has their shape. The route is worked out from what stands on the map, so that it never goes through anything: it bends round what's tall and climbs over
what it can't avoid. What `map.tall` names is a square, or with `round: true` a mountain that gets lower towards its foot, or with `dome: true` half a ball. A dome over a city it always flies over, never round. Give it the `order` of the
glass, so that the plane is drawn behind the glass where it's behind it. What `paint.scatter` yields counts by itself: a sprite by its height, and a picture by its `wide` and `high`, as a square unless it's `round` or has no `kind`.

`test_it_flies_through_nothing` in `tests/test_plane.py` flies round every biome and holds the way against all that the ride shows there. So whatever your `train.stand` builds higher than a hut has to be in `map.tall`, as large as it is: the test says what
it went through, where, and how deep.

In the city you zoom into it passes above the highest roof. A `ground` that builds something higher than that, such as a dome, sets `s.lid` to how high that is, in pixels.

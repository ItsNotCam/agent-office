// Draws every view of a biome with the page's own code, always the same way, and hands each over as a picture.
const {biome: BIOME, all: ALL, only: ONLY, weather: WEATHER, moment: MOMENT, look: LOOK} = await (await fetch('/ask')).json();
let seed = 7, now = 1000, queue = [];
Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
performance.now = () => now;
const real = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = f => queue.push(f);
window.cancelAnimationFrame = () => { queue = []; };
const pass = ms => { now += ms; const all = queue; queue = []; for (const f of all) f(now); };
const rest = ms => new Promise(go => setTimeout(go, ms));
document.body.innerHTML = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html').body.innerHTML;
document.body.append(document.getElementById('cab')), document.getElementById('cab').style.cssText = 'position:absolute;left:0;top:0;width:1280px;height:720px';
localStorage.clear(), localStorage.setItem('biome', BIOME);
const {lacks, ready} = await import('/sheet.js');
await ready;
const [map, city, plots, {families}, daylight, cab, trains, weather, {biome}] = await Promise.all(['/map.js', '/city.js', '/plots.js', '/families.js', '/daylight.js', '/cab.js', '/trains.js', '/weather.js', '/biomes.js'].map(m => import(m)));
const {tint, draw, glow, behind} = biome(BIOME).air;
const tidy = async () => { await rest(0), window.gc?.(); };  // drops old pictures at once, which else pile up
const put = async (name, canvas) => { const blob = await new Promise(go => canvas.toBlob(go, 'image/png')); await fetch(`/put?${name}`, {method: 'POST', body: blob}), await tidy(); };
const wanted = name => !ONLY || ONLY.some(o => name.includes(o) || o.startsWith(name));
// What the biome has in the air, over the picture and in its light, as sky.js does it.
function aloft(s, part, times) {
  const {canvas} = s, over = Object.assign(document.createElement('canvas'), {width: canvas.width, height: canvas.height}), c = over.getContext('2d'), [x, y] = part.map(v => v * times), veil = s.hour && (s.site ? daylight.now : s.hour).veil, all = [x, y, x + canvas.width, y + canvas.height], unit = Math.max(1.4, times);
  c.translate(-x, -y), c.imageSmoothingEnabled = false, c.save(), WEATHER && weather.draw(c, all, unit), draw?.(c, all, unit, s.clock, weather.now, s), c.restore();
  if (veil) c.globalCompositeOperation = 'source-atop', c.fillStyle = veil, c.fillRect(x, y, canvas.width, canvas.height), c.globalCompositeOperation = 'source-over';
  if (MOMENT) weather.glow(c, all, unit);
  glow?.(c, all, unit, s.clock, weather.now, s);
  return over;
}
function airy(s, part, times, over = aloft(s, part, times)) {
  const {canvas} = s, both = Object.assign(document.createElement('canvas'), {width: canvas.width, height: canvas.height}), k = both.getContext('2d');
  k.drawImage(canvas, 0, 0), k.drawImage(over, 0, 0);
  return both;
}
// The brightest moment of the weather within half a minute, such as a flash of lightning or a meteor that comes down, which else shows by luck alone.
async function brightest(s, part, times) {
  const small = Object.assign(document.createElement('canvas'), {width: 200, height: 125}), k = small.getContext('2d', {willReadFrequently: true});
  let most = -1, best = null;
  for (let n = 0; n < 300; n++) {
    s.step(.1), weather.drift(.1, s);
    const over = aloft(s, part, times);
    k.clearRect(0, 0, 200, 125);
    if (behind) k.save(), k.scale(200 / over.width * times, 125 / over.height * times), k.translate(-part[0], -part[1]), s.behind(k), k.restore();
    k.drawImage(over, 0, 0, 200, 125);
    const d = k.getImageData(0, 0, 200, 125).data;
    let much = 0;
    for (let i = 0; i < d.length; i += 4) much += Math.max(0, d[i] + d[i + 1] + d[i + 2] - 420) * d[i + 3];  // only what's bright, not rain or fog
    if (much > most) most = much, s.draw(), best = airy(s, part, times, over);
    over.width = 0;
    if (n % 20 === 0) await tidy();
  }
  return best;
}
// A part of a scene, [left, top, right, bottom], `times` as large. Where the biome has a light of its own, that's on it by day too.
async function shot(name, s, part, times = 1) {
  const [l, t, r, b] = part.map(Math.round);
  Object.assign(s, {part: [l, t, r, b], reach: s.site ? undefined : [l, t, r, b], times, zoom: times}), Object.assign(s.canvas, {width: (r - l) * times, height: (b - t) * times});
  if (behind) s.behind = c => behind(c, s.clock, weather.now, s);  // as sky.js does it
  if (!wanted(name)) return;  // only now, as the plane is as large as the last view's zoom has it
  if (tint && !s.site) s.hour = daylight.inCity();
  else if (tint) s.hour ??= daylight.hour;
  for (let n = 0; n < 300 && [...s.floor, ...s.things, ...s.moving].some(t => t.name && !t.img && lacks?.(t.name)); n++) await rest(10);  // until all it shows is loaded
  if (MOMENT) return put(name, await brightest(s, [l, t], times));
  s.draw(), await put(name, draw ? airy(s, [l, t], times) : s.canvas);
}
// Weather that was asked for has settled in.
if (WEATHER) { weather.pick(WEATHER); for (let k = 0; k < 40; k++) weather.drift(.1, {bounds: [0, 0, 1, 1], part: [0, 0, 1, 1]}); }
const light = kind => { daylight.pick(kind), daylight.step(9), daylight.step(9); };
if (tint) light('day');

const STATES = ['working', 'idle', 'needs', 'working', 'dormant', 'thinking', 'working', 'quiet', 'failed', 'working'], NAMES = ['web-shop', 'sales-reports', 'docs-site', 'photo-library', 'atlas', 'inbox', 'garden', 'radio', 'ledger', 'compass', 'harbour', 'kiln'];
const repos = n => NAMES.slice(0, n).map((name, i) => { const k = [9, 6, 4, 3, 3, 2, 2, 1, 1, 1, 5, 2][i]; return {key: `/src/${name}`, k, states: Array.from({length: k}, (_, j) => STATES[(i * 3 + j) % 10]), run: {busy: (i * 5) % 4, failed: +(i === 4)}}; });
async function painted(list) {
  let done = false, s;
  const again = () => { s = map.build(document.createElement('canvas'), list, again); done ||= !!s.backdrop.reach && s.site.all.length === list.length && s.site.type === trains.running(); };
  again();
  for (let n = 0; !done; n++) { if (n > 1500) throw new Error('the map was never painted'); await rest(20); }
  return map.build(document.createElement('canvas'), list, again);
}
// From the front of a train, and from outside it, `far` tiles along the line.
async function ride(s, list, places) {
  const clock = s.clock;
  for (const [name, far, kind] of places) {
    cab.step(name.includes('outside'));
    light(kind), queue = [];
    s.clock = clock + 3 + far, s.tick?.(0);
    if (!cab.board(0, () => s, new Map(list.map(c => [c.key, c.key.slice(5)])))) throw new Error('no WebGL');
    for (let k = 0; k < 4; k++) pass(100);
    const view = document.querySelector('#cab canvas'), copy = Object.assign(document.createElement('canvas'), {width: view.width, height: view.height});
    pass(100), copy.getContext('2d').drawImage(view, 0, 0);
    await put(name, copy);
    cab.leave(), copy.width = 0, await tidy();
  }
  light('day');
}
// Close-ups in the ride of anything that stands on the map, by the beginning of its name, by day and by night. Each of LOOK is name:how far off, in tiles:from which side, in radians:how high the eye is:which one of them.
// `plane` and `coach` go along with those. shots.py has the camera ask window.EYE.
async function close(s, list) {
  const {land, all} = s.site, wild = [], grown = biome(BIOME).paint.scatter(land, undefined, true);
  for (let step = grown.next(); ; step = grown.next()) if (step.done) { for (const [u, v, name] of step.value ?? []) { const [x, y] = land.tile(u, v); wild.push({x, y, name: name.name ?? name.kind ?? name}); } break; }
  const there = [...all.map(c => ({x: c.x, y: c.y, name: c.kind ?? 'city'})), ...land.wild ?? [], ...land.pits ?? [], ...s.things.filter(t => t.name).map(t => ({x: t.x + 1.5, y: t.y + 1.5, name: t.name})), ...wild].map(t => ({...t, name: `${t.name}`}));
  for (const one of LOOK) {
    const [name, off = 5, way = .7, up = 1.6, nth = 0] = one.split(':'), found = there.filter(t => t.name.startsWith(name))[+nth], rides = name === 'plane' || name === 'coach';
    if (!found && !rides) throw new Error(`nothing here is called ${name}, but there are ${[...new Set(there.map(t => t.name))].sort().join(' ')}`);
    const spot = () => {
      if (found) return {x: found.x, y: found.y, z: land.high(found.x, found.y) / 16 + Math.min(+up * .7, off * .16), way: 0};
      if (name === 'plane') return s.plane.at(s.plane.now());
      const d = s.trains.front(0) - nth * s.trains.gap, [p, q] = [s.trains.at(d), s.trains.at(d + .2)];
      return {x: p[0], y: p[1], z: land.track(d) / 16 + s.trains.up + .4, way: Math.atan2(q[1] - p[1], q[0] - p[0])};
    };
    window.EYE = () => {
      const o = spot(), a = o.way + +way, eye = [o.x + Math.cos(a) * off, o.y + Math.sin(a) * off, (found ? land.high(o.x, o.y) / 16 : o.z) + +up], to = [o.x - eye[0], o.y - eye[1], o.z - eye[2]], l = Math.hypot(...to), go = to.map(v => v / l), w = Math.hypot(go[0], go[1]), flat = [-go[1] / w, go[0] / w, 0];
      return {go, flat, side: flat, up: [go[1] * flat[2] - go[2] * flat[1], go[2] * flat[0] - go[0] * flat[2], go[0] * flat[1] - go[1] * flat[0]], dug: -1, eye, ahead: go, way: 0, roll: 0};
    };
    for (const kind of ['day', 'night']) {
      light(kind), queue = [], cab.step(true);
      if (!cab.board('plane', () => s, new Map(list.map(c => [c.key, c.key.slice(5)])))) throw new Error('no WebGL');
      for (let k = 0; k < 6; k++) pass(100);
      const view = document.querySelector('#cab canvas'), copy = Object.assign(document.createElement('canvas'), {width: view.width, height: view.height});
      pass(100), copy.getContext('2d').drawImage(view, 0, 0);
      await put(`look-${name}${+nth ? `-${nth}` : ''}${kind === 'day' ? '' : '-night'}`, copy), cab.leave(), await tidy();
    }
  }
  light('day');
}
if (LOOK) {
  const list = repos(10), s = await painted(list);
  s.step(.01), await close(s, list);
}
for (const n of LOOK ? [] : ALL ? [1, 3, 10, 12] : [10]) {
  if (!wanted('map') && !wanted('train') && !wanted('close')) break;
  const list = repos(n), s = await painted(list);
  s.step(.01);
  for (let k = 0; k < 70; k++) s.step(.1);
  await shot(`map-${n}`, s, s.bounds);
  const c = s.site.all[0], x = c.sx, y = c.sy;
  s.names = null;
  const close = (() => { const [mx, my] = [s.left + (c.x - c.y) * 16, s.top + (c.x + c.y) * 8 - c.level]; return [mx - 320, my - 230, mx + 320, my + 170]; })();
  if (n === 10) await shot('close', s, close, 2);
  if (ALL) { for (let k = 0; k < 90; k++) s.step(.1); await shot(`map-${n}-later`, s, s.bounds); }
  if (n === 10) {
    light('night'), s.hour = daylight.hour;
    await shot('map-night', s, s.bounds), await shot('close-night', s, close, 2);
    if (ALL) light('dusk'), await shot('map-dusk', s, s.bounds);
    light('day'), s.hour = null;
  }
  if (n < 3 || !wanted('train')) continue;
  await ride(s, list, n !== 10 ? [[`train-of-${n}`, 0, 'day']] : ALL ? [['train', 0, 'day'], ['train-2', 21, 'day'], ['train-3', 47, 'day'], ['train-4', 83, 'day'], ['train-5', 120, 'day'], ['train-6', 171, 'day'], ['train-night', 0, 'night'], ['train-night-2', 47, 'night'], ['train-outside', 0, 'day'], ['train-outside-2', 47, 'day'], ['train-outside-night', 21, 'night']] : [['train', 0, 'day'], ['train-2', 47, 'day'], ['train-night', 0, 'night']]);
}

// The city view: some chats, a few of which belong to another one and share its building.
const chat = (k, from) => ({id: `chat-${k}`, title: `Chat ${k}`, state: 'working', from: from === undefined ? null : {id: `chat-${from}`, title: `Chat ${from}`}, agents: Array.from({length: 1 + k * 5 % 7}, (_, a) => ({id: `${k}-${a}`, state: STATES[(k * 7 + a) % 10], steps: [], name: `${a}`}))});
const crowd = n => Array.from({length: n}, (_, k) => chat(k, {3: 0, 5: 0, 8: 6, 11: 6, 12: 11, 17: 13}[k]));
async function town([name, n, tall, town, times, kind]) {
  const chats = crowd(n), fams = families(chats), {n: size, dc, at, tie, look} = plots.spread(fams, tall, town, undefined, kind);
  const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(c.agents)})));
  const block = new Map(blocks.map(b => [b.id, b])), spans = fams.flatMap(f => f.slice(1).map(([c]) => { const a = block.get(c.id), b = block.get(tie[c.id]); return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors.slice(0, b.floors.length)}; }));
  const s = city.build(document.createElement('canvas'), size, dc, blocks, spans, town && {group: `town:${town}`, busy: 2, failed: 0}, undefined, kind);
  for (let k = 0; k < 40; k++) s.step(.1);
  // The buildings in the middle, with what's around them.
  const wide = Math.max(960, s.w + 200), high = Math.max(540, s.h + 120), [mx, my] = [s.w / 2, s.h / 2];
  await shot(name, s, [mx - wide / 2, my - high / 2, mx + wide / 2, my + high / 2], times);
  if (ALL) await shot(`${name}-whole`, s, s.bounds);
}
if (!LOOK && wanted('city')) for (const one of [['city', 12, false, null, 2], ['city-one', 5, false, '/src/web-shop', 2], ...ALL ? [['city-1', 1, false, null, 1], ['city-2', 2, true, null, 1], ['city-5', 5, false, null, 1], ['city-9', 9, true, null, 1], ['city-24', 24, false, null, 1], ['city-40', 40, false, null, 1], ['city-one-9', 9, false, '/src/docs-site', 1]] : []]) await town(one);
// And of each kind, where a biome has several: a small one and a large one.
if (!LOOK && wanted('kind')) for (const kind of Object.keys(biome(BIOME).kinds ?? {})) for (const n of ALL ? [1, 7, 22, 40] : [7]) await town([`kind-${kind}-${n}`, n, false, '/src/web-shop', n < 8 ? 2 : 1, kind]);

// The trains that hang from a beam: on the map, from inside and outside, and a city's metro.
if (ALL) {
  trains.run('futuristic');
  const list = repos(10), s = await painted(list);
  s.step(.01);
  for (let k = 0; k < 70; k++) s.step(.1);
  await shot('map-hung', s, s.bounds), s.names = null;
  if (wanted('train')) await ride(s, list, [['train-hung', 0, 'day'], ['train-hung-night', 47, 'night'], ['train-hung-outside', 0, 'day'], ['train-hung-outside-2', 83, 'day']]);
  if (wanted('city')) await town(['city-hung', 12, false, null, 1]);
}
await fetch('/done');

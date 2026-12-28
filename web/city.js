// The main floor as a city: every chat is an office building, with a floor for its main agent and one for each subagent.
import {Scene} from './scene.js';
import {hall, turn} from './datacenter.js';
import {hash} from './room.js';

const PITCH = 7, FLOOR = 11, BASE = 14, MOST = 7;  // 3 tiles of building, 1 of pavement each side, 2 of road. Taller ones would hide the block behind.
const STYLES = ['glass', 'brick', 'stone', 'sand', 'teal'], ABOVE = {brick: 20, sand: 20, glass: 26};  // how far a sign clears what's on the roof
const road = v => v % PITCH >= 5, inner = v => v % PITCH > 0 && v % PITCH < 4;
const plot = (i, j) => [i * PITCH + 1, j * PITCH + 1];
export const front = (i, j) => plot(i, j).map(v => v + 3);  // the corner nearest you, where its label goes

const LOOK = {needs: 'red', failed: 'red', idle: 'calm', quiet: 'off'}, WORST = ['red', 'on', 'calm', 'off'];
// One look per floor from the ground up. A big team shares floors.
export function floors(agents) {
  const n = Math.min(MOST, agents.length), out = [...Array(n)].map(() => 'off');
  agents.forEach((a, k) => {
    const f = Math.floor(k * n / agents.length), look = LOOK[a.state] ?? 'on';
    if (WORST.indexOf(look) < WORST.indexOf(out[f])) out[f] = look;
  });
  return out;
}

let traffic = {n: 0, all: []};  // kept when the city is redrawn, so nothing jumps
function drive(n) {
  if (traffic.n === n) return traffic.all;
  const all = [], W = PITCH * n - 2, cars = ['car-red', 'car-white', 'bus', 'car-taxi', 'car-blue'];
  for (let k = 0; k < n - 1; k++) for (const way of ['x', 'y']) {
    const r = Math.floor(hash(`${k}${way}`) * 60);
    for (let c = 0; c < Math.ceil(n / 2); c++) all.push({art: `${cars[(r + c * 2) % 5]}-${way}`, way, lane: k * PITCH + 5 + (way === 'x' ? 1 : 0), at: (r + c * 11) % W, speed: 1.6 + r % 5 * .2});
    for (let c = 0; c < 2; c++) all.push({who: (r + c) % 4, way, lane: k * PITCH + 4 + c * 3, at: (r * 3 + c * 7) % W, speed: .45 + r % 4 * .05});
  }
  traffic = {n, all};
  return all;
}

// `blocks` is [{id, i, j, spot, floors, sign}] on an n by n grid. The nearest plot is always the data center's, so nothing hides it. `free` is the plots nobody has, as [i, j, which].
export function build(canvas, n, blocks, free) {
  const W = PITCH * n - 2, s = new Scene(canvas, W, W, 112), ground = new Map(free.map(([i, j, k]) => [`${i},${j}`, k % 3 === 1 ? 'dirt' : 'grass']));
  const near = v => v % PITCH === 0 || v % PITCH === 4;
  for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) {
    const a = road(x), b = road(y), g = ground.get(`${Math.floor(x / PITCH)},${Math.floor(y / PITCH)}`);
    s.lay(a && b ? 'road' : b ? (near(x) ? 'zebra-y' : y % PITCH === 5 ? 'road-x' : 'road') : a ? (near(y) ? 'zebra-x' : x % PITCH === 5 ? 'road-y' : 'road')
      : g === 'grass' ? (inner(x) || inner(y) ? 'grass' : 'pave') : g && inner(x) && inner(y) ? 'dirt' : 'pave', x, y);
  }
  for (let v = 0; v < W; v++) s.lay('lip-r', v, W + .06), s.lay('lip-l', W + .06, v);

  const stand = (name, x, y, z = 1) => s.put(name, x, y, {solid: false, z});
  hall(s, ...plot(n - 1, n - 1));
  for (const b of blocks) {
    const [x, y] = plot(b.i, b.j), style = STYLES[(b.spot * 2 + Math.floor(b.spot / 5)) % 5];
    let z = 1;
    const stack = (name, tall, k) => {
      const t = Object.assign(stand(name, x, y, z), {group: b.id, order: x + y + 3 + k * .001});
      z += tall;
      return t;
    };
    stack(`${style}-base`, BASE, 0);
    b.floors.forEach((f, k) => { stack(`${style}-${f}`, FLOOR, k + 1).dark = `${style}-off`; });
    stack(`${style}-roof`, 2, 50);
    if (b.sign) s.people.push({x: x + 1, y: y + 1, mark: b.sign, up: z + (ABOVE[style] ?? 8), look: 'none'});
  }
  for (const [i, j, k] of free) {
    const [x, y] = plot(i, j);
    if (k % 3 === 1) {
      stand('site', x, y, 0);
      s.put('crane', x + 1, y - .3, {solid: false}).order = x + y + 3.2;
      continue;
    }
    if (k % 3 === 0) s.lay('pond', x + .6, y + .4);
    for (const [u, v] of k % 3 ? [[-.4, .2], [1, 1], [2.6, -.4], [.2, 2.6], [2.8, 2.2]] : [[-.6, -.6], [1.2, -.8], [2.8, -.5], [-.8, 1.4], [3, 1.6], [2.4, 2.9]]) stand('tree', x + u, y + v);
    stand('bench-r', x + .4, y + 2.3);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, y] = [i * PITCH, j * PITCH];
    stand('lamppost', x + 4.15, y + 4.15);
    s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + 4.65, y: y + 4.65, r: 17});
    if (!ground.has(`${i},${j}`)) stand('tree-small', x + 4.1, y - .1), stand('tree-small', x - .1, y + 4.1);
  }

  const all = drive(n).map(m => ({m, t: Object.assign(stand(m.art ?? `walker-${m.who}-0`, 0, 0), {moves: true})}));
  s.tick = dt => {
    s.center.roof.name = `dc-roof-${turn(s)}`;
    for (const {m, t} of all) {
      m.at = (m.at + dt * m.speed) % (W - (m.art?.startsWith('bus') ? 1.8 : 1));
      const [x, y] = m.way === 'x' ? [m.at, m.lane] : [m.lane, m.at];
      Object.assign(t, {x, y, z: m.art ? 0 : 1, order: x + y + 1});
      if (!m.art) t.name = `walker-${m.who}-${Math.floor(s.clock * 5 + m.lane) % 2}`;
    }
  };
  s.tick(0);
  return s;
}

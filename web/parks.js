// The empty blocks of the city. Some are joined over the street into bigger parks and car parks, each in its own shape.
import {PITCH, dice} from './traffic.js';

const SIZES = [1, 2, 3, 4, 4, 5], WIDE = 3;  // how many blocks may be joined, as often as they're listed, and how many of them in a row
const KINDS = ['lake', 'woods', 'green', 'garden', 'pitch', 'cars'];  // what they can be, and what they can be past the city's edge
const LOT = 3, BAY = .75;  // the most blocks in a car park, and how wide one car's place is
const APART = {pitch: 5, cars: 4};  // how many blocks there are at least between two of a kind, or 2, so that none are side by side
const LOW = ['low-shops', 'low-houses', 'low-flats', 'low-houses'];
export const CARS = ['car-red', 'car-white', 'car-blue', 'car-white'];
const beside = ([i, j]) => [[i + 1, j], [i, j + 1], [i - 1, j], [i, j - 1]];
const span = (all, k) => Math.max(...all.map(p => p[k])) - Math.min(...all.map(p => p[k])) + 1;
const block = v => Math.floor(v / PITCH), inside = v => v - block(v) * PITCH, road = v => inside(v) >= 5;

// Joins blocks of an n by n city and the ring around it. `taken` says which ones have to stay as they are.
// It goes by where a block is, counted with `from`, so that parks mostly stay as chats come and go.
export function join(n, from, taken, {kinds = KINDS, edge = [...kinds, 'homes'], dicedAs = {}, apart = null} = {}) {
  const free = new Map(), of = new Map(), all = [], roll = (p, k) => dice(`${p[0] + from},${p[1] + from} ${k}`);
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) if (!taken(i, j)) free.set(`${i},${j}`, [i, j]);
  const rail = (p, q) => p[0] === q[0] && p[1] + q[1] === 2 * n - 1 || !!apart?.(p, q, from);  // the metro runs along that street, and the biome may want others to stay
  for (const p of [...free.values()].sort((p, q) => roll(p, 'turn') - roll(q, 'turn'))) {
    if (of.has(`${p}`)) continue;
    const cells = [p], most = SIZES[Math.floor(roll(p, 'size') * SIZES.length)], fits = q => {
      const next = [...cells, q];
      return free.has(`${q}`) && !of.has(`${q}`) && !cells.some(c => `${c}` === `${q}` || rail(c, q)) && Math.max(span(next, 0), span(next, 1)) <= WIDE;
    };
    while (cells.length < most) {
      const next = cells.flatMap(beside).filter(fits).sort((a, b) => roll(a, `with ${p}`) - roll(b, `with ${p}`))[0];
      if (!next) break;
      cells.push(next);
    }
    const town = cells.some(c => Math.min(...c) >= 0 && Math.max(...c) < n), luck = kind => roll(p, dicedAs[kind] ?? kind) * (kind === 'cars' ? .5 : 1), choice = town ? kinds : edge, fit = choice.filter(kind => kind !== 'cars' || cells.length <= LOT).sort((a, b) => luck(a) - luck(b));
    const far = kind => all.every(o => o.kind !== kind || o.cells.every(a => cells.every(b => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) >= (APART[kind] ?? 2))));
    const park = {cells, roll: k => roll(p, k), kind: fit.find(far) ?? (choice.includes('woods') ? 'woods' : choice[0])};
    if (!park.kind || cells.length < 2 && park.kind !== 'cars') continue;  // a block by itself isn't a park
    all.push(park);
    for (const c of cells) of.set(`${c}`, park);
  }
  const at = (i, j) => of.get(`${i},${j}`);
  // Whether the street after row or column `k` is gone where it passes block `b`, as it's in the middle of a park.
  const shut = (way, k, b) => way === 'x' ? !!at(b, k) && at(b, k) === at(b, k + 1) : !!at(k, b) && at(k, b) === at(k + 1, b);
  // The park a tile is in, with the streets it swallowed.
  const on = (x, y) => {
    x = Math.floor(x), y = Math.floor(y);
    const i = block(x), j = block(y), park = at(i, j);
    return park && (!road(x) || at(i + 1, j) === park) && (!road(y) || at(i, j + 1) === park) && (!road(x) || !road(y) || at(i + 1, j + 1) === park) ? park : null;
  };
  // How many streets meet at the corner after block i, j.
  const arms = (i, j) => [shut('x', j, i), shut('x', j, i + 1), shut('y', i, j), shut('y', i, j + 1)].filter(gone => !gone).length;
  return {all, shut, on, arms, key: all.map(p => p.cells.join(' ')).join('|')};
}

// What's in a park, as {ground(x, y), put}. Whatever stands in it keeps away from the streets behind it, so it never hides one.
export function furnish(park, on, {cars = CARS, low = LOW} = {}) {
  const {cells, roll, kind} = park;
  const put = [], add = (name, x, y, z = 1) => put.push({name, x, y, z}), mine = (x, y) => on(x, y) === park;
  const [l, t] = [0, 1].map(k => Math.min(...cells.map(c => c[k])) * PITCH), [r, b] = [0, 1].map(k => (Math.max(...cells.map(c => c[k])) + 1) * PITCH);
  const block4 = cells.length === 4 && span(cells, 0) === 2 && span(cells, 1) === 2, mid = [(l + r - 2) / 2, (t + b - 2) / 2];
  const deep = (x, y) => [-1, 0, 1].every(u => [-1, 0, 1].every(v => mine(x + u, y + v)));
  const shore = (x, y) => [[1, 0], [0, 1], [-1, 0], [0, -1]].filter(([u, v]) => deep(x + u, y + v)).length;
  const water = (x, y) => kind === 'lake' && deep(x, y) && (block4 ? Math.hypot(x + .5 - mid[0], y + .5 - mid[1]) < 4.9 : shore(x, y) > 2 || dice(`${roll('shore')} ${x - l},${y - t}`) < .35);
  const path = (x, y) => kind === 'woods' && (inside(x) === 5 || inside(y) === 5);  // a way through, where the street was
  const lawn = (x, y) => [x, y].every(v => inside(v) > 0 && inside(v) < 4);
  const room = (x, y) => mine(x - 1.2, y) && mine(x, y - 1.2) && mine(x - 1.2, y - 1.2) && mine(x + .95, y + .95) && mine(x + .95, y) && mine(x, y + .95);
  const trees = (share, where = () => true) => {
    let k = 0;
    for (let x = l + 1.2; x < r; x += 1.08) for (let y = t + 1.2; y < b; y += 1.08) {
      const d = i => dice(`${roll('trees')} ${k} ${i}`), u = x + d(1) * .5, v = y + d(2) * .5, [tx, ty] = [Math.floor(u + .5), Math.floor(v + .5)];
      k++;
      if (d(0) < share && room(u, v) && !water(tx, ty) && !path(tx, ty) && where(tx, ty) && !put.some(o => o.name === 'bench-r' && Math.hypot(o.x - u, o.y - v) < 1.1)) add(d(3) < .78 ? 'tree' : 'bush', u, v);
    }
  };
  // Benches stand along the front of the park, where the ground is always dry.
  const benches = () => cells.forEach(([i, j], k) => { if (!mine(i * PITCH + 2, j * PITCH + 5) && roll(`bench ${k}`) < .7) add('bench-r', i * PITCH + 1.6, j * PITCH + 3.95); });

  if (kind === 'lake') benches(), trees(.75);
  if (kind === 'woods') trees(.85);
  if (kind === 'green') {
    cells.forEach(([i, j], k) => { if (k % 2 === 0) add('pond', i * PITCH + 1.6, j * PITCH + 1.4, 0); });
    benches(), trees(.28);
  }
  if (kind === 'pitch') {
    const [i, j] = cells[Math.floor(roll('court') * cells.length)];
    add('court', i * PITCH + .7, j * PITCH + 1.1, 0);
    trees(.6, (x, y) => block(x) !== i || block(y) !== j);
  }
  if (kind === 'garden') {
    cells.forEach(([i, j], k) => {
      const [x, y] = [i * PITCH, j * PITCH];
      if (k === 0) return add('pond', x + 1.5, y + 1.5, 0), add('bench-r', x + 1.4, y + 3.7);
      for (const [u, v] of [[1.3, 1.3], [2.9, 1.3], [1.3, 2.9], [2.9, 2.9]]) add('tree', x + u, y + v);
    });
  }
  if (kind === 'homes') {
    cells.forEach(([i, j], k) => { if (low.length) add(low[Math.floor(roll(`low ${k}`) * low.length)], i * PITCH + 1.5, j * PITCH + 1.5); });
    trees(.5, (x, y) => !lawn(x, y));
  }
  if (kind === 'cars') {
    const has = (i, j) => cells.some(c => c[0] === i && c[1] === j), full = .35 + roll('full') * .4;
    for (const [i, j] of cells) {
      if (has(i, j + 1)) add('tree', i * PITCH + 3.9, j * PITCH + 5.5);
      if (has(i - 1, j)) continue;
      let far = i;
      while (has(far + 1, j)) far++;
      // One row of places along the whole width, and one across from it. The right end goes first, as each piece has no line on its left.
      const wide = (far - i + 1) * PITCH - 2, places = Math.floor((wide - .5) / BAY), x = i * PITCH + (wide - places * BAY) / 2, y = j * PITCH;
      for (let k = places - 6; k > 0; k -= 5) add('bays', x + k * BAY, y + .25, 0);
      add('bays', x, y + .25, 0);
      for (let k = 1; k < places; k++) for (const [v, dir] of [[.4, 'ur'], [3.4, 'dl']]) if (cars.length && roll(`${i},${j} ${k}${dir}`) < full) add(`${cars[Math.floor(roll(`car ${i},${j} ${k}${dir}`) * cars.length)]}-${dir}`, x + (k + .5) * BAY - .5, y + v);
    }
  }
  return {put, ground: (x, y) => water(x, y) ? 'water' : path(x, y) ? 'dirt' : kind === 'cars' && deep(x, y) ? 'road' : kind === 'cars' || kind === 'homes' ? 'pave' : 'grass'};
}

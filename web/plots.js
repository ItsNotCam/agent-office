// The plan of the city: buildings in staggered rows, so that each one and its sign stand clear of the others.
import {MANY, ONE} from './city.js';
import {dice} from './traffic.js';

// A block is [a, b] from the data center, which is at 0, 0. On screen it's `a - b` half columns across and `a + b` half rows down.
const COLUMN = 112, ROW = 56, SHAPE = {wide: 1.5, tall: .85};  // both in pixels of the drawing, and how much wider than high the city should be
const across = ([a, b]) => a - b, down = ([a, b]) => a + b, cell = (u, v) => [(u + v) / 2, (v - u) / 2];
const near = (p, q) => Math.abs(across(p) - across(q)) < 2 && Math.abs(down(p) - down(q)) < 3;  // one would hide the other, or its sign
const beside = ([a, b]) => [[a + 1, b], [a, b + 1], [a, b - 1], [a - 1, b]];
const touch = (p, q) => !!p && !!q && Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) === 1;
// Where a building may stand, in so many rows.
const slots = rows => [...Array(rows).keys()].flatMap(row => [...Array(2 * rows + 3).keys()].map(k => k - rows - 1).filter(u => (u + row) % 2 === 0).map(u => cell(u, -3 * row)));

// Kept between visits, so a building keeps its place and its look while its chat is open. Every city has plans of its own, one for wide
// windows and one for tall ones: `at` is each chat's block, and `tie` the chat whose block a subchat's joins onto. `look` is a building's style.
const file = town => town === null ? 'city' : `city:${town}`;
function read(name) {
  const all = {look: {}, wide: {at: {}, tie: {}}, tall: {at: {}, tie: {}}};
  try { for (const k in all) Object.assign(all[k], JSON.parse(localStorage.getItem(name))[k]); } catch { /* starts afresh */ }
  return all;
}
let name = file(null), plans = read(name), form = 'wide', plan = plans.wide;
// Forgets the plans of cities that are gone. `towns` is the keys of those that are left.
export function forget(towns) {
  const keep = new Set(towns.map(file));
  for (const k of Object.keys(localStorage)) if (k.startsWith('city:') && !keep.has(k)) localStorage.removeItem(k);
}

function size(cells) {
  const u = cells.map(across), v = cells.map(down);
  return Math.max(((Math.max(...u) - Math.min(...u) + 2) * COLUMN) / SHAPE[form], (Math.max(...v) - Math.min(...v) + 3) * ROW);
}
// A family's blocks when its main chat is on `p`, as {at, tie}. Null when they'd come too near another building.
function shape(fam, p, others) {
  const at = {}, tie = {}, fits = q => !others.some(o => near(o, q)) && !Object.values(at).some(o => `${o}` === `${q}`);
  if (!fits(p)) return null;
  at[fam[0][0].id] = p;
  for (const [c] of fam.slice(1)) {
    const to = [c.from?.id, ...Object.keys(at)].filter(id => at[id]).find(id => beside(at[id]).some(fits));
    if (!to) return null;
    at[c.id] = beside(at[to]).find(fits);
    tie[c.id] = to;
  }
  return {at, tie};
}
// The spot that keeps the city smallest, and of those the one nearest the data center.
function best(fam, others) {
  let top = null;
  for (let rows = 9; !top; rows *= 2) for (const p of slots(rows)) {
    const s = shape(fam, p, others);
    if (!s) continue;
    const cost = size([...others, ...Object.values(s.at)]) * 100 + Math.hypot(across(p) * COLUMN, down(p) * ROW);
    if (!top || cost < top.cost) top = {...s, cost};
  }
  return top;
}

// The plan as {n, dc, at, tie, look}, on an n by n grid with the data center on block `dc`. `tall` is whether the window is, and `town`
// the repo whose city it is, or null when everyone is in one.
let last = {};  // it's asked for on every redraw, even while zooming
export function spread(fams, tall, town = null) {
  if (file(town) !== name) plans = read(name = file(town));
  form = tall ? 'tall' : 'wide';
  plan = plans[form];
  const key = JSON.stringify([name, form, fams.map(f => f.map(([c]) => [c.id, c.from?.id]))]);
  return last.key === key ? last.plan : (last = {key, plan: arrange(fams)}).plan;
}
function arrange(fams) {
  const order = [...fams].sort((p, q) => q.length - p.length), cells = (all, but) => [[0, 0], ...[...all].filter(([id]) => id !== but).flatMap(([, s]) => Object.values(s.at))];
  let had = new Map();  // main chat -> {at, tie}
  const others = but => cells(had, but);
  for (const fam of order) {  // whoever has a place keeps it
    const ids = fam.map(([c]) => c.id), at = Object.fromEntries(ids.map(id => [id, plan.at[id]])), tie = Object.fromEntries(ids.slice(1).map(id => [id, plan.tie[id]]));
    if (ids.every(id => at[id]) && ids.slice(1).every(id => touch(at[id], at[tie[id]])) && !Object.values(at).some(p => others().some(o => near(o, p)))) had.set(ids[0], {at, tie});
  }
  const fill = all => { for (const fam of order) if (!all.has(fam[0][0].id)) all.set(fam[0][0].id, best(fam, cells(all))); return all; };
  fill(had);
  // With fewer chats the city closes up again, starting from its edges.
  for (const fam of [...order].sort((p, q) => Math.hypot(...had.get(q[0][0].id).at[q[0][0].id]) - Math.hypot(...had.get(p[0][0].id).at[p[0][0].id]))) {
    const id = fam[0][0].id, now = size(others()), without = best(fam, others(id));
    if (size([...others(id), ...Object.values(without.at)]) < now - 1) had.set(id, without);
  }
  // After many have closed at once, moving one at a time isn't enough.
  const fresh = fill(new Map());
  if (size(cells(fresh)) < size(others()) * .8) had = fresh;
  const all = [...had.values()];
  Object.assign(plan, {at: Object.assign({}, ...all.map(s => s.at)), tie: Object.assign({}, ...all.map(s => s.tie))});
  dress(plans.look, fams, plan.at);
  localStorage.setItem(name, JSON.stringify(plans));
  const used = [[0, 0], ...Object.values(plan.at)].flat(), lo = Math.min(...used), n = Math.max(...used) - lo + 1, move = ([a, b]) => [a - lo, b - lo];
  return {n: Math.max(2, n), dc: move([0, 0]), at: Object.fromEntries(Object.entries(plan.at).map(([id, p]) => [id, move(p)])), tie: plan.tie, look: plans.look};
}
// Each building starts from a look of its own and takes the next one if another building has it, the more so nearby.
function dress(look, fams, at) {
  for (const id in look) if (!fams.some(f => f[0][0].id === id)) delete look[id];
  for (const fam of fams) {
    const id = fam[0][0].id, all = fam.length > 1 ? MANY : ONE;
    if (look[id] && (fam.length === 1 || all.includes(look[id]))) continue;
    const from = Math.floor(dice(id) * all.length), others = Object.keys(look).filter(o => o !== id);
    const clash = style => others.filter(o => look[o] === style).reduce((sum, o) => sum + 1 + 6 / Math.hypot(at[o][0] - at[id][0], at[o][1] - at[id][1]), 0);
    look[id] = [...all.slice(from), ...all.slice(0, from)].map(s => [s, clash(s)]).reduce((p, q) => q[1] < p[1] ? q : p)[0];
  }
}

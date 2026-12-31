// The plan of the city: which block every chat's building gets. How far apart they stand and where they may is the biome's `plots`,
// so that each building and its sign stand clear of the others.
import {BIOMES, biome, named, picked} from './biomes.js';
import {present} from './common.js';
import {dice} from './traffic.js';

// A block is [a, b] from the data center, which is at 0, 0. On screen it's `a - b` half columns across and `a + b` half rows down.
let kit = null;  // the biome's part of the plan being made
const team = c => present(c).length, suits = (p, c) => kit.fits?.(p, team(c)) ?? 0;  // what it costs to have this chat on that block, where blocks aren't all the same
const beside = ([a, b]) => [[a + 1, b], [a, b + 1], [a, b - 1], [a - 1, b]];
const round = p => kit.beside?.(p) ?? beside(p);
const touch = (p, q) => !!p && !!q && Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) === 1;
// Kept between visits, so a building keeps its place and its look while its chat is open. Every city has plans of its own, one for wide
// windows and one for tall ones: `at` is each chat's block, and `tie` the chat whose block a subchat's joins onto. `look` is a building's style.
// Every biome keeps its own, as their buildings stand differently. The meadow's are under the names there were before there were biomes.
const file = (town, key) => named('city', key) + (town === null ? '' : `:${town}`);
function read(name) {
  const all = {look: {}, wide: {at: {}, tie: {}}, tall: {at: {}, tie: {}}};
  try { for (const k in all) Object.assign(all[k], JSON.parse(localStorage.getItem(name))[k]); } catch { /* starts afresh */ }
  return all;
}
let name = null, plans = null, tall = false, plan = null;
// Forgets the plans of cities that are gone. `towns` is the keys of those that are left.
export function forget(towns) {
  const keep = new Set(towns.flatMap(t => BIOMES.map(([key]) => file(t, key))));
  for (const k of Object.keys(localStorage)) if (/^city( [^:]*)?:/.test(k) && !keep.has(k)) localStorage.removeItem(k);
}

// A family's blocks when its main chat is on `p`, as {at, tie}. Null when they'd come too near another building.
function shape(fam, p, others) {
  const at = {}, tie = {}, fits = q => !others.some(o => kit.near(o, q)) && !Object.values(at).some(o => `${o}` === `${q}`);
  if (!fits(p) || suits(p, fam[0][0]) === Infinity) return null;
  at[fam[0][0].id] = p;
  for (const [c] of fam.slice(1)) {
    const to = [c.from?.id, ...Object.keys(at)].filter(id => at[id]).find(id => round(at[id]).some(fits));
    if (!to) return null;
    at[c.id] = round(at[to]).filter(fits).reduce((p, q) => suits(q, c) < suits(p, c) ? q : p);  // whoever is joined on takes the best one left
    tie[c.id] = to;
  }
  return {at, tie};
}
// The spot that keeps the city smallest, and of those the one nearest the data center.
function best(fam, others) {
  let top = null;
  for (let rows = 9; !top; rows *= 2) for (const p of kit.slots(rows)) {
    const s = shape(fam, p, others);
    if (!s) continue;
    const cost = kit.size([...others, ...Object.values(s.at)], tall) * 100 + kit.out(p) + fam.reduce((sum, [c]) => sum + Math.min(99, suits(s.at[c.id], c)), 0);
    if (!top || cost < top.cost) top = {...s, cost};
  }
  return top;
}

// The plan as {n, dc, at, tie, look}, on an n by n grid with the data center on block `dc`. `upright` is whether the window is taller than
// wide, `town` the repo whose city it is, or null when everyone is in one, `key` the biome's, and `kind` which kind of city it is, where that has several.
let last = {};  // it's asked for on every redraw, even while zooming
export function spread(fams, upright, town = null, key = picked(), kind) {
  if (file(town, key) !== name) plans = read(name = file(town, key));
  const {city} = biome(key, kind);
  kit = city.plots;
  tall = !!upright;
  plan = plans[tall ? 'tall' : 'wide'];
  const same = JSON.stringify([name, kind, tall, fams.map(f => f.map(([c]) => [c.id, c.from?.id, ...kit.fits ? [team(c)] : []]))]);
  return last.same === same ? last.plan : (last = {same, plan: arrange(fams, city)}).plan;
}
function arrange(fams, styles) {
  const order = [...fams].sort((p, q) => q.length - p.length), cells = (all, but) => [[0, 0], ...[...all].filter(([id]) => id !== but).flatMap(([, s]) => Object.values(s.at))];
  let had = new Map();  // main chat -> {at, tie}
  const others = but => cells(had, but);
  for (const fam of order) {  // whoever has a place keeps it
    const ids = fam.map(([c]) => c.id), at = Object.fromEntries(ids.map(id => [id, plan.at[id]])), tie = Object.fromEntries(ids.slice(1).map(id => [id, plan.tie[id]]));
    if (ids.every(id => at[id]) && (kit.keeps?.(at[ids[0]]) ?? true) && suits(at[ids[0]], fam[0][0]) < Infinity && ids.slice(1).every(id => touch(at[id], at[tie[id]])) && !Object.values(at).some(p => others().some(o => kit.near(o, p)))) had.set(ids[0], {at, tie});
  }
  const fill = all => { for (const fam of order) if (!all.has(fam[0][0].id)) all.set(fam[0][0].id, best(fam, cells(all))); return all; };
  fill(had);
  // With fewer chats the city closes up again, starting from its edges.
  for (const fam of [...order].sort((p, q) => Math.hypot(...had.get(q[0][0].id).at[q[0][0].id]) - Math.hypot(...had.get(p[0][0].id).at[p[0][0].id]))) {
    const id = fam[0][0].id, now = kit.size(others(), tall), without = best(fam, others(id));
    if (kit.size([...others(id), ...Object.values(without.at)], tall) < now - 1) had.set(id, without);
  }
  // After many have closed at once, moving one at a time isn't enough.
  const fresh = fill(new Map());
  if (kit.size(cells(fresh), tall) < kit.size(others(), tall) * .8) had = fresh;
  const all = [...had.values()];
  Object.assign(plan, {at: Object.assign({}, ...all.map(s => s.at)), tie: Object.assign({}, ...all.map(s => s.tie))});
  dress(plans.look, fams, plan.at, styles);
  localStorage.setItem(name, JSON.stringify(plans));
  const used = [[0, 0], ...Object.values(plan.at)], [lo, hi] = kit.frame?.(used) ?? [Math.min(...used.flat()), Math.max(...used.flat())], n = hi - lo + 1, move = ([a, b]) => [a - lo, b - lo];
  return {n: Math.max(2, n), dc: move([0, 0]), at: Object.fromEntries(Object.entries(plan.at).map(([id, p]) => [id, move(p)])), tie: plan.tie, look: plans.look};
}
// Each building starts from a look of its own and takes the next one if another building has it, the more so nearby.
function dress(look, fams, at, {many, one}) {
  for (const id in look) if (!fams.some(f => f[0][0].id === id)) delete look[id];
  for (const fam of fams) {
    const id = fam[0][0].id, all = fam.length > 1 ? many : one;
    if (look[id] && (all.includes(look[id]) || fam.length === 1 && many.includes(look[id]))) continue;  // one that this biome hasn't got is replaced
    const from = Math.floor(dice(id) * all.length), others = Object.keys(look).filter(o => o !== id);
    const clash = style => others.filter(o => look[o] === style).reduce((sum, o) => sum + 1 + 6 / Math.hypot(at[o][0] - at[id][0], at[o][1] - at[id][1]), 0);
    look[id] = [...all.slice(from), ...all.slice(0, from)].map(s => [s, clash(s)]).reduce((p, q) => q[1] < p[1] ? q : p)[0];
  }
}

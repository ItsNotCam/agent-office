// Which kind of city each repo has, in a biome that has several, see `kinds` in docs/BIOMES.md. It's for the dice to say, from the repo's name and how many chats it has when it's first
// seen, and then it stays: a city that grows doesn't turn into another one. That's kept in this browser, as where the cities are is.
import {biome, named} from './biomes.js';
import {dice} from './dice.js';

function saved(name) {
  try { return JSON.parse(localStorage.getItem(name)) ?? {}; } catch { return {}; }
}
// `cities` is [{key, k: how many chats}], all there are on the map. Gives repo → kind, and nothing for a biome whose cities are all alike.
export function kindsOf(cities, key) {
  const {kinds} = biome(key), out = new Map();
  if (!kinds) return out;
  const name = named('kinds', key), had = saved(name), taken = new Set();
  const give = (c, kind) => { out.set(c.key, kind), taken.add(kind); }, free = kind => kinds[kind] && !(kinds[kind].once && taken.has(kind));
  const left = cities.filter(c => { if (!free(had[c.key])) return true; give(c, had[c.key]); });
  // The largest choose first, so that they get the places that only a large one can have.
  for (const c of left.sort((p, q) => q.k - p.k || (p.key < q.key ? -1 : 1))) {
    const all = Object.entries(kinds).filter(([kind, {least = 0, most = Infinity}]) => free(kind) && c.k >= least && c.k <= most), sum = all.reduce((s, [, {often = 1}]) => s + often, 0);
    let at = dice(`${c.key} kind`) * sum;
    const [kind] = all.find(([, {often = 1}]) => (at -= often) < 0) ?? all[0] ?? [];
    if (kind) give(c, kind);
  }
  // A repo without chats just now gets its own back when it returns, unless there can be only one and another has it by then.
  const all = {...Object.fromEntries(Object.entries(had).filter(([repo, kind]) => !out.has(repo) && free(kind))), ...Object.fromEntries(out)}, text = JSON.stringify(all);
  if (localStorage.getItem(name) !== text) localStorage.setItem(name, text);
  return out;
}

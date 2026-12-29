// A chat and the chats started from it are a family, and share one building. Here: who belongs together, where everyone's
// blocks are, which look a building has, and the lift's directory inside it.
import {esc, hot, nest, present} from './common.js';
import {MANY, ONE, floors} from './city.js';
import {face} from './cast.js';
import {dice} from './traffic.js';

// The open chats as families: [[chat, how deep]...] each, the chat that started it all first.
export function families(chats) {
  const out = [];
  for (const [c, deep] of nest(chats)) deep ? out.at(-1).push([c, deep]) : out.push([[c, 0]]);
  return out;
}

// ---------- the plan of the city ----------

// Kept between visits, so a building stays where it is and keeps its look while its chat is open.
// `at` is each chat's block, `tie` the chat whose block a subchat's joins onto, and `look` a building's style.
const plan = (() => {
  try { return {at: {}, tie: {}, look: {}, ...JSON.parse(localStorage.getItem('city'))}; } catch { return {at: {}, tie: {}, look: {}}; }
})();
const beside = ([i, j]) => [[i, j + 1], [i + 1, j], [i, j - 1], [i - 1, j]];
const touch = (p, q) => !!p && !!q && Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) === 1;

// Finds everyone a block. The nearest corner of the n by n grid is always the data center's. The city grows when it's full,
// and shrinks as soon as those left fit a smaller one: then only the buildings that would be outside it move, if that's enough.
let last = {};
export function settle(fams) {
  const key = JSON.stringify(fams.map(f => f.map(([c]) => [c.id, c.from?.id])));  // it's asked for on every redraw, even while zooming
  return last.key === key ? last.plan : (last = {key, plan: arrange(fams)}).plan;
}
function arrange(fams) {
  const {look} = plan, here = new Set(fams.flat().map(([c]) => c.id));
  for (const old of [plan.at, plan.tie]) for (const id in old) if (!here.has(id)) delete old[id];
  let size = Math.max(2, ...Object.values(plan.at).map(p => Math.max(...p) + 1));
  if (Object.values(plan.at).some(p => Math.min(...p) === size - 1)) size++;
  let got = null;
  for (let n = Math.max(2, Math.ceil(Math.sqrt(here.size + 1))); n < size && !got; n++) {
    const inside = Object.entries(plan.at).filter(([, p]) => Math.max(...p) < n && Math.min(...p) < n - 1);
    got = place(fams, Object.fromEntries(inside), {...plan.tie}, n, n) ?? place(fams, {}, {}, n, n);
  }
  const {n, at, tie, free} = got ?? place(fams, plan.at, plan.tie, size);
  Object.assign(plan, {at, tie});

  // Each building starts from a look of its own and takes the next one if another building has it, the more so nearby.
  for (const id in look) if (!fams.some(f => f[0][0].id === id)) delete look[id];
  for (const fam of fams) {
    const id = fam[0][0].id, all = fam.length > 1 ? MANY : ONE;
    if (look[id] && (fam.length === 1 || all.includes(look[id]))) continue;
    const from = Math.floor(dice(id) * all.length), others = Object.keys(look).filter(o => o !== id);
    const clash = style => others.filter(o => look[o] === style).reduce((sum, o) => sum + 1 + 6 / Math.hypot(at[o][0] - at[id][0], at[o][1] - at[id][1]), 0);
    look[id] = [...all.slice(from), ...all.slice(0, from)].map(s => [s, clash(s)]).reduce((p, q) => q[1] < p[1] ? q : p)[0];
  }
  localStorage.setItem('city', JSON.stringify(plan));
  return {n, at, tie, look, free};
}
// Gives a block to everyone who isn't in `at` yet, in a city of n by n. Null if that takes more than `most` by `most`.
function place(fams, at, tie, n, most = Infinity) {
  const used = new Map(Object.entries(at).map(([id, p]) => [`${p}`, id]));
  const free = p => p[0] >= 0 && p[1] >= 0 && p[0] < n && p[1] < n && Math.min(...p) < n - 1 && !used.has(`${p}`);
  const put = (id, p) => { at[id] = p; used.set(`${p}`, id); };
  const drop = id => { if (at[id]) used.delete(`${at[id]}`); delete at[id]; delete tie[id]; };
  const cells = () => [...Array(n * n)].map((_, k) => [Math.floor(k / n), k % n]).filter(free);

  // Gives everyone in the family who has no block one next to their own. False when there's no room for that.
  const join = fam => {
    const done = new Set([fam[0][0].id]), left = fam.slice(1).map(([c]) => c);
    while (left.length) {
      const ways = [  // the first of these that anyone left can do
        c => done.has(tie[c.id]) && touch(at[c.id], at[tie[c.id]]) && tie[c.id],
        c => done.has(c.from.id) && touch(at[c.id], at[c.from.id]) && c.from.id,
        c => [...done].find(id => touch(at[c.id], at[id])),
        c => {
          const next = done.has(c.from.id) && [c.from.id, ...done].find(id => beside(at[id]).some(free));
          if (next) drop(c.id), put(c.id, beside(at[next]).find(free));
          return next;
        }];
      let found = null;
      for (const way of ways) if (found = left.map(c => [c, way(c)]).find(f => f[1])) break;
      if (!found) return false;
      tie[found[0].id] = found[1];
      done.add(found[0].id);
      left.splice(left.indexOf(found[0]), 1);
    }
    return true;
  };
  const build = fam => {  // from the back of the city, where a big building hides nobody
    for (; n <= most; n++) for (const p of cells().sort((p, q) => p[0] + p[1] - q[0] - q[1])) {
      for (const [c] of fam) drop(c.id);
      put(fam[0][0].id, p);
      if (join(fam)) return;
      for (const [c] of fam) drop(c.id);
    }
  };
  const tall = fam => floors(present(fam[0][0])).length;
  const order = [...fams].sort((p, q) => q.length - p.length || tall(q) - tall(p));
  for (const fam of order.filter(f => f.length > 1)) if (!at[fam[0][0].id] || !join(fam)) build(fam);
  if (n > most) return null;
  for (const fam of order.filter(f => f.length === 1 && !at[f[0][0].id])) {
    if (!cells().length) n++;
    // A tall one goes towards the back, a low one to the front, and both where there's most room around them.
    const near = ([i, j]) => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => used.has(`${[i + a, j + b]}`))).filter(Boolean).length;
    const cost = p => near(p) + (p[0] + p[1]) * (tall(fam) > 4 ? 1 : -.6);
    put(fam[0][0].id, cells().sort((p, q) => cost(p) - cost(q))[0]);
  }
  return n > most ? null : {n, at, tie, free: cells()};
}

// ---------- the lift ----------

// Every chat in the building on a floor of its own, the main one at the top, and lines from each to those it started.
export function lift(fam, cur, hero, say) {
  const more = (k, deep) => {  // whether another at this depth follows before the branch ends
    const next = fam.slice(k + 1).find(([, d]) => d <= deep);
    return next?.[1] === deep;
  };
  const rows = fam.map(([c, deep], k) => {
    const lines = [...Array(Math.min(deep, 3))].map((_, d) => {
      const last = d === Math.min(deep, 3) - 1, on = more(k, d + 1);
      return `<i class="${last ? on ? 'tee' : 'end' : on ? 'on' : ''}"></i>`;
    }).join('');
    const h = hero(c), look = hot(h) || h.state === 'idle' || h.state === 'dormant' ? h.state : '';
    return `<li>${lines}<button data-floor="${esc(c.id)}" class="${look}" title="${esc(c.title)}"${c.id === cur ? ' aria-current="true"' : ''}><em>${fam.length - k}</em><span><b>${esc(c.title)}</b><small>${esc(say(c))}</small></span><span class="who">${present(c).slice(0, 3).map(face).join('')}</span></button></li>`;
  });
  return `<div><h2>${esc(fam[0][0].title)}</h2><p>${fam.length} chats</p><ol>${rows.join('')}</ol></div>`;
}

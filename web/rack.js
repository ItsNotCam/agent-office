// The server rack in a chat's room: what that chat is running right now. It stands in the room, has a label and a
// hover card, and its full list takes the place of an agent's details. It only shows things; nothing is stopped here.
import {esc, live, name, span} from './common.js';

export const ID = 'rack';
const SLOTS = 6, RECENT = 30 * 60_000;  // how long a failure keeps the red light on
const count = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

// Puts the rack by one of the back walls, on the tile with the least in front of it. A room with racks for scenery has it
// take the place of one; the others become something else, or they'd read as this one. That is all a room layout needs to
// do for it: call this on the finished scene.
export const SCENERY = {bridge: 'core', moon: 'core', reef: 'coral', neon: 'vend', clinic: 'eggpod'};
const SMALL = /^(plant|snakeplant|cooler-r|cabinet-[lr]|core|boxes|coral|vend|arcade|candles|cauldron|eggpod|haystack|haybale|barrel)$/;  // what may make way when a wall is full
export function place(s) {
  const fake = s.things.filter(t => /^rack-[lr]$/.test(t.name)), wall = t => (t.y === 0 && t.x < s.wide - 3 || t.x === 0) && !s.corner?.(t.x, t.y);  // not in the leader's office
  for (const t of fake) t.name = SCENERY[s.kind] ?? 'plant';
  const hidden = ({x, y}) => [[1, 1], [2, 2], y ? [1, 0] : [0, 1]].filter(([i, j]) => s.blocked.has(`${x + i},${y + j}`)).length;
  const best = all => all.sort((p, q) => hidden(p) - hidden(q) || p.x + p.y - q.x - q.y)[0];
  const free = [...Array(s.wide - 3).keys()].map(x => ({x, y: 0})).concat([...Array(s.deep - 1).keys()].map(y => ({x: 0, y: y + 1})))
    .filter(({x, y}) => !s.blocked.has(`${x},${y}`) && !s.corner?.(x, y));
  const was = best(fake.filter(wall)), spot = was ?? best(free) ?? best(s.things.filter(t => SMALL.test(t.name) && wall(t)));
  if (!spot) return s;
  const {x, y} = spot, side = y ? 'l' : 'r', name = `rack-0-0-0-${side}`;
  const thing = s.things.includes(spot) ? Object.assign(spot, {name}) : s.put(name, x, y);
  s.rack = {thing: Object.assign(thing, {group: ID}), x, y, side};
  return s;
}

// What's running, fetched only while someone is looking: one chat's for its room, or everyone's for the city and the data center.
let chat = null, seen = null, whole = null, timer = 0;
async function ask() {
  const id = chat;
  if (!id || document.hidden || document.getElementById('office').hidden) return;
  let got = null;
  try {
    const r = await fetch(id === ALL ? '/api/racks' : `/api/rack?id=${encodeURIComponent(id)}`);
    if (r.ok) got = await r.json();
  } catch { return; /* keep what we had; the next look brings another try */ }
  if (chat !== id || JSON.stringify(got) === JSON.stringify(id === ALL ? whole : seen)) return;
  if (id === ALL) whole = got; else seen = got;
  live.draw();
}
export const ALL = '*';
export function watch(id) {
  if (id === chat) return;
  chat = id;
  seen = null;
  clearInterval(timer);
  if (id) timer = setInterval(ask, id === ALL ? 5000 : 3000), ask();
}
document.addEventListener('visibilitychange', () => document.hidden || ask());

const words = (busy, failed) => [busy && `${busy} running`, failed && `${failed} failed`].filter(Boolean).join(' · ') || 'Nothing running';
function counts(d) {
  const tasks = d?.tasks ?? [], running = tasks.filter(t => t.state === 'running');
  const busy = running.length + (d?.now.length ?? 0) + (d?.other.length ?? 0);
  const failed = tasks.filter(t => t.state === 'failed' && Date.now() - t.end < RECENT).length;
  return {busy, failed, said: words(busy, failed)};
}
const sums = () => seen ? counts(seen) : {busy: 0, failed: 0, said: 'Looking…'};
// What's running and failed in one line each: [{title, state, since}], the running first.
function lines(d) {
  return [...d.tasks.filter(t => t.state === 'running'), ...d.now.map(n => ({...n, state: 'running'})), ...d.other.map(p => ({title: p.name, state: 'running', since: p.since})),
    ...d.tasks.filter(t => t.state === 'failed' && Date.now() - t.end < RECENT)];
}

// ---------- the data center: every chat's running work ----------

export function total() {
  return (whole?.chats ?? []).map(counts).reduce((a, c) => ({busy: a.busy + c.busy, failed: a.failed + c.failed}), {busy: 0, failed: 0});
}
// The same for some of the chats, with everything they're running in one line each.
export function of(chats) {
  const all = (whole?.chats ?? []).filter(d => chats.some(c => c.id === d.id)), {busy, failed} = all.map(counts).reduce((a, c) => ({busy: a.busy + c.busy, failed: a.failed + c.failed}), {busy: 0, failed: 0});
  return {busy, failed, said: words(busy, failed), lines: all.flatMap(lines).sort((p, q) => (q.state === 'failed') - (p.state === 'failed') || q.since - p.since)};
}
// One server for each open chat that is running something or had a failure, the busiest first.
export function servers(open) {
  return (whole?.chats ?? []).map(d => ({d, c: open.find(c => c.id === d.id), ...counts(d)})).filter(v => v.c && (v.busy || v.failed)).sort((p, q) => q.busy - p.busy || p.c.since - q.c.since);
}
export const lights = (busy, failed, side = 'r') => `rack-${Math.min(SLOTS, busy)}-${+(failed > 0)}-${busy || failed ? Math.floor(Date.now() / 700) % 2 : 0}-${side}`;

// The lights: one per thing running, red after a failure, and a slow blink while there is anything to show.
export function dress(s) {
  if (!s.rack) return;
  const {busy, failed} = sums();
  s.rack.thing.name = lights(busy, failed, s.rack.side);
  s.easy = true;
  s.tick ??= () => dress(s);
}

export const top = s => s.rack && s.spot(s.rack.x + .5, s.rack.y + .5, 52);
export function tag(c) {
  const {busy, failed, said} = sums();
  return `<button class="tag rk${failed ? ' failed' : ''}${busy || failed ? '' : ' quiet'}" data-chat="${esc(c.id)}" data-agent="${ID}" aria-label="${esc(`Server rack, ${said}`)}"><b>Server rack</b><small>${esc(said)}</small></button>`;
}

const WORD = {running: 'Running', done: 'Finished', failed: 'Failed', stopped: 'Stopped', lost: 'Chat closed before it finished'};
const KIND = {command: 'Background command', monitor: 'Monitor', task: 'Background task'};
const mb = n => n >= 2 ** 30 ? `${(n / 2 ** 30).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 2 ** 20))} MB`;
const who = (c, id) => { const a = c.agents.find(x => x.id === id); return a ? name(a, a.name) : 'A subagent'; };
const ran = at => `<span data-since="${at}"></span>`;
const proc = p => `<li><b>${esc(p.name)}${p.n > 1 ? ` × ${p.n}` : ''}</b>${p.ports.map(n => `<em>port ${n}</em>`).join('')}<span>${p.cpu == null ? '' : `CPU ${p.cpu}% · `}${mb(p.mem)} · ${ran(p.since)}</span></li>`;
// A browser is twenty processes of one name, so those without a port of their own share a line.
function folded(list) {
  const out = new Map();
  for (const p of list) {
    const key = p.ports.length ? p.pid : p.name, had = out.get(key);
    out.set(key, had ? {...had, n: had.n + 1, mem: had.mem + p.mem, cpu: p.cpu == null ? had.cpu : (had.cpu ?? 0) + p.cpu, since: Math.min(had.since, p.since)} : {...p, n: 1});
  }
  return [...out.values()];
}
const procs = list => list?.length ? `<ul>${folded(list).map(proc).join('')}</ul>` : '';

function item(c, state, title, meta, list, note = '') {
  return `<div class="rki ${state}"><p class="rkt"><i></i><b>${esc(title)}</b></p><p class="rkm">${meta}</p>${procs(list)}${note}</div>`;
}
function task(c, t) {
  const when = t.state === 'running' ? `Running for ${ran(t.since)}` : t.end ? `${WORD[t.state]}${t.code ? ` (exit ${t.code})` : ''}, ${ran(t.end)} ago` : WORD[t.state];
  const note = t.state === 'running' && !t.procs.length ? '<p class="rkn">No process found for it.</p>' : t.state !== 'running' && t.procs.length ? '<p class="rkn">Left something running.</p>' : '';
  return item(c, t.state, t.title, `${who(c, t.by)} · ${KIND[t.kind]} · ${when}`, t.procs, note);
}

// The full list, as [key, html] rows for the details panel.
export function panel(c) {
  const d = seen, head = ['top', `<div class="top"><div><h2>Server rack</h2><p>${esc(sums().said)}</p><p>${esc(c.title)}</p></div><button id="close" aria-label="Close details">×</button></div>`];
  if (!d) return [head];
  const on = d.tasks.filter(t => t.state === 'running' || t.procs.length), over = d.tasks.filter(t => !on.includes(t));
  const h = (key, said) => [key, `<h3>${said}</h3>`];
  return [head,
    ...on.length + d.now.length ? [h('h-on', 'Running now')] : [],
    ...on.map(t => [t.id, task(c, t)]),
    ...d.now.map(n => [n.id, item(c, 'running', n.title || 'A command', `${who(c, n.by)} · Command · Running for ${ran(n.since)}`, n.procs)]),
    ...d.other.length ? [h('h-other', 'Other processes'), ['other', `<div class="rki running">${procs(d.other)}${d.other.some(p => p.away) ? '<p class="rkn">Some of these detached from the chat and are still going.</p>' : ''}</div>`]] : [],
    ...over.length ? [h('h-over', 'Earlier'), ...over.map(t => [t.id, task(c, t)])] : [],
    ...!d.tasks.length && !d.now.length && !d.other.length ? [['none', '<p class="act">This chat isn’t running anything.</p>']] : [],
    ['foot', `<div class="rkf">${d.helpers.n ? `<p>Plus ${count(d.helpers.n, 'helper process')} (MCP servers and the like), ${mb(d.helpers.mem)}.</p>` : ''}<p>Not shown: what the app’s preview and terminal panels run, containers, system services, and programs that clear their environment.</p></div>`]];
}

const short = (rows, more) => `${rows.slice(0, 5).map(r => `<div class="fl"><b>${esc(r.title || 'A command')}</b><span class="${r.state === 'failed' ? 'hot' : ''}">${r.state === 'failed' ? 'Failed' : ran(r.since)}</span></div>`).join('')}${rows.length > 5 ? `<p class="act">and ${rows.length - 5} more, ${more}</p>` : ''}`;
export function card(c) {
  return `<div class="rkc"><h3>Server rack</h3><p class="act">${esc(sums().said)}</p>${seen ? short(lines(seen), 'click to see all') : ''}</div>`;
}

const inCenter = id => `data-chat="datacenter" data-agent="run:${esc(id)}"`;
export function serverTag(v) {
  if (!v) return `<div class="tag" ${inCenter('')}><b>Task server</b><small>Nothing running</small></div>`;
  return `<button class="tag${v.failed ? ' failed' : ''}" ${inCenter(v.c.id)} aria-label="${esc(`${v.c.title}, ${v.said}. Open its server rack`)}"><b>${esc(v.c.title)}</b><small>${esc(v.said)}</small><i>${v.busy || '!'}</i></button>`;
}
export function serverCard(open, id) {
  const v = servers(open).find(x => x.c.id === id);
  return v ? `<div><h3>${esc(v.c.title)}</h3><p class="act">${esc(v.said)}</p>${short(lines(v.d), 'click to see all')}</div>` : '<div><h3>Task server</h3><p class="act">Nothing running</p></div>';
}
// The data center's list in the sidebar, as [key, html] rows.
export function everyone(open) {
  const all = servers(open);
  return [['run-h', '<h2>Running in chats</h2>'], ...all.length ? all.map(v => [`run:${v.c.id}`,
    `<button class="rks${v.failed ? ' bad' : ''}" ${inCenter(v.c.id)}><b>${esc(v.c.title)}</b><em>${esc(v.said)}</em>${lines(v.d).slice(0, 8).map(r => `<span><i>${esc(r.title || 'A command')}</i><i>${r.state === 'failed' ? 'Failed' : ran(r.since)}</i></span>`).join('')}</button>`])
    : [['run-none', '<p class="act">No chat is running anything.</p>']]];
}

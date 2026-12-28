// The Office: a floor with one room per chat, the rooms themselves, the sidebar, hover cards and the details panel.
import {$, SAY, bar, calm, current, esc, face, files, full, hot, isOpen, job, line, live, load, name, nest, pct, present, rank, report, short, src, steps, story, sync} from './common.js';
import {away, clear, leavers, route} from './clockout.js';
import {controls} from './controls.js';
import {DESK, GAP, ROOM, U, card, cubicle, floorShell, iso, mat, roomOnFloor, roomShell, tag, timeClock} from './cubicle.js';
import {floorDecor, lookOf, roomDecor} from './decor.js';

let cur = sessionStorage.getItem('room');  // the room we're in (a chat id), or null on the floor
let sel = null;    // the agent whose details are open
let hover = null;  // {chat, agent} under the pointer or focus. On the floor `agent` is empty.
let tip = null;    // the same, when it came from the drawing and so gets a hover card
let zoom = 1, limit = [1, 1], recenter = true, dragged = 0;

const rooms = () => live.chats.filter(isOpen);
const chat = id => live.chats.find(c => c.id === id);
const agent = id => live.chats.flatMap(c => c.agents).find(a => a.id === id);
const hero = c => c.agents.find(a => a.state === 'needs') ?? c.agents.find(a => a.state === 'failed') ?? c.agents[0];
export const room = () => cur && chat(cur);
export const opened = () => sel;

// A room's progress is its lead's own list. Without one, everyone's steps together.
function total(c) {
  const lists = c.agents[0].steps.length ? [c.agents[0]] : present(c).filter(a => a.steps.length), all = lists.reduce((n, a) => n + a.steps.length, 0);
  return all ? Math.round(100 * lists.reduce((n, a) => n + a.done, 0) / all) : null;
}
function say(c) {
  const h = hero(c), here = present(c), busy = here.filter(a => a.state === 'working' || a.state === 'thinking').length;
  if (hot(h)) return `${short(h)} ${h.state === 'needs' ? 'needs you' : 'failed'}`;
  if (!busy || here.length === 1) return SAY[h.state];
  return busy === here.length ? `All ${busy} working` : `${busy} of ${here.length} working`;
}
const people = n => `${n} agent${n === 1 ? '' : 's'}`;

// Everyone keeps the spot they were given for as long as they are here, even when the room grows or the page reloads.
const spots = JSON.parse(sessionStorage.getItem('spots') ?? '{}');
function seat(place, ids) {
  const had = spots[place] ?? {}, now = {}, taken = new Set();
  for (const id of ids) if (id in had) taken.add(now[id] = had[id]);
  let n = 0;
  for (const id of ids) {
    if (id in now) continue;
    while (taken.has(n)) n++;
    taken.add(now[id] = n);
  }
  spots[place] = now;
  sessionStorage.setItem('spots', JSON.stringify(spots));
  return now;
}
// Spot 0, 1, 2... as a position in a square that grows outward, so a bigger square never moves anyone.
function at(n) {
  const k = Math.floor(Math.sqrt(n)), r = n - k * k;
  return r < k ? [k, r] : [r - k, k];
}
const side = spot => Math.max(2, Math.floor(Math.sqrt(Math.max(0, ...Object.values(spot)))) + 1);
const backToFront = (p, q) => p.i + p.j - q.i - q.j || p.i - q.i;

// How many screen pixels one drawing unit gets. Rooms on the floor stop shrinking before their cards would touch.
function measure(w, h) {
  const v = $('view'), least = cur ? .05 : .5, base = Math.max(least, Math.min((v.offsetWidth - 8) / w, (v.offsetHeight - 8) / h, 1.7));
  limit = [Math.max(.6, least / base), 5];
  zoom = Math.min(limit[1], Math.max(limit[0], zoom));
  $('zoom-out').disabled = zoom <= limit[0];
  $('zoom-in').disabled = zoom >= limit[1];
  return base * zoom;
}

function resize(box, scale) {
  const v = $('view'), s = $('scene'), w = box[2] * scale, h = box[3] * scale;
  if (!recenter && s.w === w && s.h === h) return;
  const middle = (from, seen, all) => recenter || all <= seen ? .5 : (from + seen / 2) / all;
  const x = middle(v.scrollLeft, v.clientWidth, s.w), y = middle(v.scrollTop, v.clientHeight, s.h);
  s.setAttribute('viewBox', box.join(' '));
  s.setAttribute('width', w);
  s.setAttribute('height', h);
  Object.assign(s, {w, h});
  v.scrollLeft = x * w - v.clientWidth / 2;
  v.scrollTop = y * h - v.clientHeight / 2;
  recenter = false;
}

const ids = (c, a) => `data-chat="${esc(c.id)}"${a ? ` data-agent="${esc(a.id)}"` : ''}`;

function drawFloor() {
  const all = rooms(), spot = seat('floor', all.map(c => c.id)), n = side(spot), L = n * (ROOM + GAP) + GAP;
  for (const place in spots) if (place !== 'floor' && !(place in spot)) delete spots[place];
  const box = [-L * U - 10, -100, L * U * 2 + 20, L * U + 150], scale = measure(box[2], box[3]), k = Math.max(.95, 1 / scale);
  const placed = all.map(c => ({c, h: hero(c), i: at(spot[c.id])[0], j: at(spot[c.id])[1]})).sort(backToFront);
  const [yard, plots, edge, beds] = floorDecor(n, k, [...Array(n * n).keys()].filter(x => !Object.values(spot).includes(x)), at);
  const move = ({i, j}) => `translate(${iso(GAP + i * (ROOM + GAP), GAP + j * (ROOM + GAP)).join(' ')})`;
  resize(box, scale);
  sync($('base'), [yard, ['floor', `<g>${floorShell(L, [])}</g>`], ...plots, edge, beds]);
  sync($('desks'), placed.map(p => [`room:${p.c.id}`, `<g class="rm" ${ids(p.c)} role="button" tabindex="0" transform="${move(p)}"
    aria-label="${esc(`${p.c.title}, ${people(present(p.c).length)}, ${say(p.c)}`)}">${roomOnFloor(p.h, src(p.h), lookOf(p.c.id))}</g>`]));
  sync($('tags'), placed.map(p => [`card:${p.c.id}`, `<g class="rm" ${ids(p.c)} aria-hidden="true" transform="${move(p)} translate(0 100) scale(${k})">${
    card(p.c.from ? `↳ ${p.c.title}` : p.c.title, p.c.from && !hot(p.h) ? `${say(p.c)}, from ${p.c.from.title}` : say(p.c), total(p.c), hot(p.h) ? p.h.state : '', k > 1.4, 390 / k)}</g>`]));
}

function drawRoom(c) {
  const here = [...present(c), ...leavers(c)], spot = seat(c.id, here.map(a => a.id)), look = lookOf(c.id), L = side(spot) * DESK + .6;
  const box = [-L * U - 10, -154, L * U * 2 + 20, L * U + 174], scale = measure(box[2], box[3]), k = Math.max(1, 1.2 / scale);
  const placed = here.map(a => ({a, i: at(spot[a.id])[0], j: at(spot[a.id])[1]})).sort(backToFront);
  const move = ({i, j}) => `translate(${iso(.8 + i * DESK, .8 + j * DESK).join(' ')})`;
  const slim = k > 1.75, width = Math.min(126, (slim ? 226 : 205) / k);  // tags grow as the room shrinks, so they say less to stay off the neighbours' faces
  resize(box, scale);
  route(id => at(spot[id]), L);
  sync($('base'), [['room', `<g>${roomShell(L, look)}</g>`], ...placed.map(p => [`mat:${p.a.id}`, `<g transform="${move(p)}">${mat}</g>`]),
    ...roomDecor(look, side(spot), DESK, k, Object.values(spot))]);
  sync($('desks'), [...placed.map(p => [`desk:${p.a.id}`, `<g class="cb${away(p.a.id) ? ' away' : ''}" ${ids(c, p.a)} role="button" tabindex="0" transform="${move(p)}"
    aria-label="${esc([p.a.name, SAY[p.a.state], pct(p.a) == null ? '' : `${pct(p.a)}%`, line(p.a)].filter(Boolean).join(', '))}">${cubicle(p.a, src(p.a), look)}</g>`]), ['clock', timeClock(L)]]);
  sync($('tags'), placed.filter(p => !away(p.a.id)).map(p => [`tag:${p.a.id}`, `<g class="cb-tag" ${ids(c, p.a)} aria-hidden="true"
    transform="${move(p)} translate(0 30) scale(${k}) translate(0 -30)">${tag(p.a, pct(p.a), line(p.a), width, slim)}</g>`]));
}

const nested = deep => deep ? ` data-deep="${Math.min(deep, 3)}"` : '';
function row(a, c, deep) {
  const q = pct(a), word = hot(a) || a.state === 'idle' || q == null && (a.state === 'quiet' || a.state === 'waiting');
  return `<button class="wr ${a.state === 'needs' ? 'at' : a.state === 'failed' ? 'bad' : ''}"${nested(deep)} ${ids(c, a)}>${face(a)}<b>${esc(job(a))}</b><em>${
    word ? SAY[a.state] : q == null ? '' : `${q}%`}</em><small>${name(a, short(a))}: ${esc(line(a))}</small>${q == null ? '' : bar(q)}</button>`;
}
function drawSide() {
  // In a room, the chats started from it are listed below its own agents.
  const all = nest(rooms().sort((p, q) => rank(hero(p)) - rank(hero(q)) || Math.min(...p.agents.map(rank)) - Math.min(...q.agents.map(rank))));
  const from = all.findIndex(([c]) => c.id === cur), next = all.findIndex(([, deep], i) => i > from && deep <= all[from]?.[1]);
  const list = cur ? all.slice(from, next < 0 ? undefined : next).map(([c, deep]) => [c, deep - all[from][1]]) : all;
  sync($('side'), list.flatMap(([c, deep]) => {
    const t = total(c);
    return [[`h:${c.id}`, `<h2${nested(deep)}><span>${c.id === cur ? 'Working on' : `${deep ? '↳ ' : ''}${esc(c.title)}`}</span><em>${t == null ? '' : `${t}%`}</em></h2>`],
      ...present(c).sort((p, q) => Math.min(rank(p), 2) - Math.min(rank(q), 2)).map(a => [a.id, row(a, c, deep)])];
  }));
}

const since = a => `<span class="${hot(a) ? 'hot' : ''}">${SAY[a.state]}, <span data-since="${a.state === 'idle' ? a.last : a.since}"></span></span>`;
const doing = a => `<p class="act ${hot(a) ? 'hot' : ''}">${a.state === 'working' || a.state === 'thinking' ? 'Now: ' : ''}${esc(a.act)}${a.state === 'working' && a.at ? ` <span class="ago" data-since="${a.at}"></span>` : ''}</p>`;
const progress = q => `<div class="big">${bar(q)}<b>${q}%</b></div>`;
function where(a) {
  const k = current(a);
  return k < 0 ? `All ${a.steps.length} steps done` : `Step ${k + 1} of ${a.steps.length}: ${esc(a.steps[k].t)}`;
}

function facts(a) {
  const w = a.where;
  const rows = [...w ? [['Repo', w.repo, w.path], ['Branch', w.branch, w.path], ['Worktree', w.worktree ?? 'main folder', w.path]] : [], ['Model', a.model_name, a.model], ['Effort', a.effort]];
  return `<dl class="facts">${rows.filter(r => r[1]).map(([what, s, more]) => `<dt>${what}</dt><dd${more && more !== s ? ` tabindex="0">${esc(s)}${full(more)}` : `>${esc(s)}`}</dd>`).join('')}</dl>`;
}

function drawPanel() {
  const c = sel && live.chats.find(x => x.agents.some(a => a.id === sel)), a = c && agent(sel), q = a && pct(a);
  if (!a) sel = null;
  $('panel').hidden = !a;
  $('side').hidden = !!a;
  if (!a) return;
  sync($('panel'), [
    ['top', `<div class="top">${face(a)}<div><h2>${name(a)}</h2><p>${since(a)}</p><p>${esc(c.title)}</p>${c.from ? `<p>from ${esc(c.from.title)}</p>` : ''}</div><button id="close" aria-label="Close details">×</button></div>`],
    ['job', `<p class="job">${esc(job(a))}</p>`],
    ...a.about ? [['about', `<p class="about">${esc(a.about)}</p>`]] : [],
    ['facts', facts(a)],
    ['now', a.state === 'needs' ? `<div class="ask"><b>${esc(a.act)}</b><p>Answer it in the chat.</p></div>` : doing(a)],
    ...controls(a, c),
    ['steps', q == null ? '<p class="act">No steps listed, so no progress bar.</p>' : `<div>${progress(q)}${steps(a)}</div>`],
    ['report', `<div>${report(a)}</div>`],
    ['files', `<div>${files(a)}</div>`],
    ['story', `<div><h3>What happened</h3>${story(a, 30)}</div>`]]);
}

// A room's card lists everyone in it, whoever needs you first. A worker's card is about that worker.
const mini = a => `<div class="tr">${face(a)}<div><b>${name(a, short(a))}</b><span class="${hot(a) ? 'hot' : ''}">${SAY[a.state]}</span><p>${esc(line(a))}</p>${pct(a) == null ? '' : bar(pct(a))}</div></div>`;
function tipFor(c, a) {
  if (a) return `<div><div class="tt">${face(a)}<div><h3>${name(a)}</h3>${since(a)}</div></div><p class="job">${esc(job(a))}</p>${a.about ? `<p class="about">${esc(a.about)}</p>` : ''}${
    pct(a) == null ? '' : `${progress(pct(a))}<p>${where(a)}</p>`}${doing(a)}</div>`;
  const here = present(c).sort((p, q) => rank(p) - rank(q));
  return `<div><h3>${esc(c.title)}</h3>${here.slice(0, 6).map(mini).join('')}${here.length > 6 ? `<p class="act">and ${here.length - 6} more, click to see all</p>` : ''}</div>`;
}
function drawTip() {
  const t = $('tip'), c = tip && chat(tip.chat), a = tip?.agent && agent(tip.agent);
  const spots = tip ? [...$('scene').querySelectorAll('[data-chat]')].filter(e => e.dataset.chat === tip.chat && (!tip.agent || e.dataset.agent === tip.agent)) : [];
  t.hidden = !c || !spots.length || tip.agent && !a;
  if (t.hidden) return;
  sync(t, [['tip', tipFor(c, a)]]);
  const b = spots.map(e => e.getBoundingClientRect()), all = $('office').getBoundingClientRect(), edge = $('view').offsetWidth, w = t.offsetWidth, h = t.offsetHeight;
  const left = Math.min(...b.map(r => r.left)) - all.left, right = Math.max(...b.map(r => r.right)) - all.left;
  const top = Math.min(...b.map(r => r.top)) - all.top, bottom = Math.max(...b.map(r => r.bottom)) - all.top;
  let x = right + 4, y = top;
  if (x + w > edge - 8) x = left - w - 4;
  if (x < 8) {  // no room on either side, so go above or below
    x = Math.min(edge - w - 8, (left + right - w) / 2);
    y = top - h - 8 >= 8 ? top - h - 8 : bottom + 8;
  }
  t.style.left = `${Math.max(8, x)}px`;
  t.style.top = `${Math.max(8, Math.min(all.height - h - 8, y))}px`;
}

function light() {
  for (const e of $('office').querySelectorAll('[data-chat]')) {
    const {chat: c, agent: a} = e.dataset;
    e.classList.toggle('hl', !!hover && c === hover.chat && (!a || !hover.agent || a === hover.agent) || !!a && a === sel);
  }
}

export function draw() {
  const c = room();
  if (cur && !(c && isOpen(c))) return go(null);  // the chat closed while we were in its room
  const had = $('scene').contains(document.activeElement);
  c ? drawRoom(c) : drawFloor();
  if (had && document.activeElement === document.body) $('view').focus({preventScroll: true});  // the focused desk has left
  $('empty').hidden = rooms().length > 0;
  drawSide();
  drawPanel();
  drawTip();
  light();
}

function go(id) {
  clear();
  cur = id;
  sel = hover = tip = null;
  zoom = 1;
  recenter = true;
  id ? sessionStorage.setItem('room', id) : sessionStorage.removeItem('room');
  live.draw();
  if (!calm()) $('view').animate([{opacity: 0, transform: id ? 'scale(.86)' : 'scale(1.12)'}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'ease-out'});
}
const focus = (box, key, id) => [...$(box).querySelectorAll(`[data-${key}]`)].find(e => e.dataset[key] === id && e.tabIndex >= 0)?.focus();

export function visit(chatId, agentId) {
  if (cur !== chatId) go(chatId);
  sel = agentId;
  hover = tip = null;
  $('panel').scrollTop = 0;
  live.draw();
  load([sel]);
  $('close')?.focus({preventScroll: true});
}
function closePanel() {
  const was = sel, inside = $('panel').contains(document.activeElement);
  sel = null;
  live.draw();
  if (inside) focus('side', 'agent', was);
}
export function leave() {
  const was = cur, keys = document.activeElement.matches(':focus-visible');
  go(null);
  if (keys) focus('desks', 'chat', was);
}

function point(e, on) {
  if (e.type === 'focusin' && !e.target.matches(':focus-visible')) return;  // a mouse click, already covered by the pointer
  const el = on && e.target.closest('[data-chat]');
  hover = el ? {chat: el.dataset.chat, agent: el.dataset.agent} : null;
  tip = el && $('scene').contains(el) && e.pointerType !== 'touch' && !$('view').classList.contains('drag') ? hover : null;
  drawTip();
  light();
}
function pick(el) {
  const {chat: c, agent: a} = el.dataset;
  a ? visit(c, a) : go(c);
}

export function start() {
  const o = $('office'), v = $('view');
  for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
    o.addEventListener(on, e => point(e, true));
    o.addEventListener(off, e => point(e, false));
  }
  o.addEventListener('click', e => {
    const panned = dragged > 5;
    dragged = 0;
    if (e.target.closest('#close')) return closePanel();
    if (panned && v.contains(e.target)) return;
    const el = e.target.closest('[data-chat]');
    if (el) pick(el);
    else if (sel && v.contains(e.target)) closePanel();
  });
  $('desks').addEventListener('keydown', e => {
    const el = e.target.closest('[data-chat]');
    if (!el || e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick(el);
    if (!el.dataset.agent) $('desks').firstElementChild?.focus();
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || o.hidden) return;
    if (sel) closePanel();
    else if (cur) leave();
  });
  v.addEventListener('pointerdown', e => {
    dragged = 0;
    if (e.pointerType === 'touch' || e.button) return;  // fingers scroll by themselves
    const {clientX: x, clientY: y} = e, {scrollLeft: l, scrollTop: t} = v;
    const move = f => {
      dragged = Math.max(dragged, Math.abs(f.clientX - x) + Math.abs(f.clientY - y));
      if (dragged <= 5) return;
      v.classList.add('drag');
      tip = null;
      drawTip();
      v.scrollLeft = l - f.clientX + x;
      v.scrollTop = t - f.clientY + y;
    };
    const up = () => {
      v.classList.remove('drag');
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });
  v.addEventListener('scroll', drawTip);
  const step = by => () => { zoom = by ? zoom * by : 1; draw(); };
  $('zoom-out').onclick = step(1 / 1.3);
  $('zoom-fit').onclick = step(0);
  $('zoom-in').onclick = step(1.3);
  const again = () => { if (!o.hidden && live.ver) draw(); };
  new ResizeObserver(again).observe(v);
  document.fonts.addEventListener('loadingdone', again);
}

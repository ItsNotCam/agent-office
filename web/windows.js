// Chat windows floating over the office: drag, resize, expand, one in place of another or side by side, or minimized to a list
// in the corner. Which are open or minimized, and where, is kept for the tab, because the page loads itself again after an update.
import {$, esc, job, live, sync} from './common.js';
import {face} from './cast.js';
import {icon} from './icons.js';  // close and fold; the rest are drawn here the same way
import {createPane} from './pane.js';
import {who} from './talk.js';
import {badge} from './stage.js';
import {archivable} from './controls.js';

const DRAWN = {
  bubble: '.#######. ######### ##.#.#.## ######### .#######. ..###.... ..##..... ..#......',
  plus: '...##... ...##... ...##... ######## ######## ...##... ...##... ...##...',
  grow: '...##### ......## .....#.# #...#..# #..#...# #.#..... ##...... #####...',
  shrink: '.......# #...#.#. #...##.. #...#### ####...# ..##...# .#.#...# #.......',
  min: '........ ........ ........ ........ ........ ........ ######## ########',
  house: '...##... ..####.. .######. ######## .##..##. .##..##. .##..##.',
  archive: '######## ######## .#....#. .#.##.#. .#....#. .#....#. .######.',
};
export const pic = name => `<svg width="${DRAWN[name].indexOf(' ') * 2}" height="${DRAWN[name].split(' ').length * 2}" viewBox="0 0 ${DRAWN[name].indexOf(' ')} ${DRAWN[name].split(' ').length}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${
  DRAWN[name].split(' ').map((r, y) => [...r.matchAll(/#+/g)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`).join('')).join('')}"/></svg>`;
const MIN_W = 360, MIN_H = 320, WIDE = 490, HIGH = 660, GAP = 16, TOP = 60;  // `TOP` keeps clear of the search and list buttons
const stage = document.querySelector('#office .stage');
const layer = stage.appendChild(Object.assign(document.createElement('div'), {className: 'wins'}));
const dock = stage.appendChild(Object.assign(document.createElement('div'), {className: 'mins', hidden: true}));
dock.innerHTML = '<ul aria-label="Minimized chats"></ul><div class="mgrip" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width of the minimized chats" title="Drag to resize. Left and right arrows too."></div>';
const [docked, edge] = dock.children;

// The list is as wide as it was last dragged, here or in any other tab.
const NARROW = 180, BROAD = 640;
function widen(w) {
  w = Math.round(Math.max(NARROW, Math.min(w, BROAD, (stage.clientWidth || BROAD + 28) - 28)));
  dock.style.width = `${w}px`;
  return w;
}
if (localStorage.getItem('mins-width')) dock.style.width = `${Number(localStorage.getItem('mins-width')) || 240}px`;  // the stylesheet keeps it on the page
const wider = w => localStorage.setItem('mins-width', widen(w));
edge.addEventListener('pointerdown', e => {
  if (e.button) return;
  e.preventDefault();
  edge.setPointerCapture(e.pointerId);
  const from = dock.offsetWidth, x0 = e.clientX, stop = new AbortController();
  edge.addEventListener('pointermove', m => wider(from + m.clientX - x0), {signal: stop.signal});
  edge.addEventListener('lostpointercapture', () => stop.abort(), {once: true});
});
edge.addEventListener('keydown', e => {
  const d = {ArrowLeft: -16, ArrowRight: 16}[e.key];
  if (!d) return;
  e.preventDefault();
  e.stopPropagation();
  wider(dock.offsetWidth + d);
});
export let opens = 0;  // new windows, so the room makes way again
const wins = new Map();   // agent id -> {id, el, rect, big, pane, opener}
const places = new Map(); // where each was last, to come back to
let z = 0, saved = JSON.parse(sessionStorage.getItem('wins') ?? '[]');
const mins = new Map(JSON.parse(sessionStorage.getItem('mins') ?? '[]').map(m => [m.id, m]));  // minimized: id -> {id, rect, big}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const stacked = () => [...wins.values()].sort((p, q) => p.el.style.zIndex - q.el.style.zIndex);
export const has = id => wins.has(id);
export const any = () => wins.size > 0;
export const front = () => stacked().at(-1)?.id ?? null;  // whoever is being read
export const cover = () => {  // from the stage's left to the leftmost window, or all of it
  const xs = [...wins.values()].filter(w => !w.big).map(w => w.el.offsetLeft);
  return xs.length && stage.clientWidth ? stage.clientWidth - Math.max(0, Math.min(...xs)) : 0;
};
const save = () => sessionStorage.setItem('wins', JSON.stringify(stacked().map(w => ({id: w.id, rect: w.rect, big: w.big}))));

const fit = r => {
  const W = stage.clientWidth, H = stage.clientHeight;
  if (!W) return r;  // the office isn't on show: fitted when it is
  const w = clamp(r.w, MIN_W, Math.max(MIN_W, W)), h = clamp(r.h, MIN_H, Math.max(MIN_H, H));
  return {w, h, x: clamp(r.x, 0, Math.max(0, W - w)), y: clamp(r.y, 0, Math.max(0, H - h))};
};
function put(win, r) {
  win.rect = r;
  places.set(win.id, r);
  win.el.style.setProperty('--off', `${stage.clientWidth - r.x + 8}px`);  // how far it slides in from the right
  Object.assign(win.el.style, {left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`});
}
// At the right edge, then to the left of what is open, then stepped down once there's no room left.
const free = x => ![...wins.values()].some(o => Math.abs(o.rect.x - x) < WIDE / 2);
function spot() {
  const W = stage.clientWidth, H = stage.clientHeight, h = Math.min(HIGH, H - TOP - GAP);
  for (let x = W - GAP - WIDE; x >= GAP; x -= WIDE + GAP) if (free(x)) return fit({x, y: TOP, w: WIDE, h});
  const k = wins.size;
  return fit({x: W - GAP - WIDE - 36 * k, y: TOP + 32 * k, w: WIDE, h});
}

function raise(win) {
  if (win.el.classList.contains('front')) return;
  win.el.style.zIndex = ++z;
  for (const o of wins.values()) o.el.classList.toggle('front', o === win);
  save();
  live.draw();  // the room may slide to show who's now being read
}

// Expanded, a chat fills the page on its own. The same button puts it back where it was.
function expand(win, big = !win.big) {
  win.big = big;
  win.el.classList.toggle('max', big);
  layer.classList.toggle('maxed', [...wins.values()].some(w => w.big));
  win.el.querySelector('.wbody').classList.toggle('compact', !big);
  const b = win.el.querySelector('.grow'), word = big ? 'Shrink' : 'Expand';
  b.innerHTML = pic(big ? 'shrink' : 'grow');
  b.title = word;
  b.setAttribute('aria-label', word);
  save();
}

// An expanded chat hides everything else, so it makes way for what's to be seen next to it.
export const shrink = () => { for (const w of wins.values()) if (w.big) expand(w, false); };

function header(win) {
  const x = who(win.id);
  if (!x) return;
  const {a, c} = x, from = `${c.home.repo} / ${c.title}`;
  const keep = win.el.querySelector('.warch'), asks = archivable(c);
  keep.hidden = !asks;
  keep.dataset.archive = asks?.id ?? '';
  win.el.setAttribute('aria-label', `Chat with ${a.name}, ${c.title}`);
  sync(win.el.querySelector('.whead'), [['stage', badge(c.state === 'closed' ? {...a, state: 'closed'} : a)], ['face', `<span class="wface">${face(a)}</span>`],
    ['who', `<span class="wwho" title="${esc(a.label ? `${a.name}, ${from}` : from)}"><b>${esc(a.label || a.name)}</b><span class="wtitle">${esc(a.label ? `${a.name}, ${from}` : from)}</span></span>`]]);
}

// Minimized chats wait in the corner, each showing what stage it's at.
function drawDock() {
  const rows = [];
  for (const id of mins.keys()) {
    const x = who(id);
    if (!x) continue;  // not loaded yet, or gone: update() takes those out
    const {a, c} = x, what = a.lead ? c.title : job(a), name = esc(what), said = esc(`Restore ${what}`);  // what it's for, not who has it
    rows.push([id, `<li><button class="mopen" data-min="${esc(id)}" title="${said}">${badge(c.state === 'closed' ? {...a, state: 'closed'} : a)}<span class="wface">${face(a)}</span><span class="mname">${name}</span></button><button class="wbtn mclose" data-close="${esc(id)}" title="Close" aria-label="Close ${name}">${icon('close')}</button></li>`]);
  }
  sync(docked, rows);
  dock.hidden = !rows.length;
}
function keep() {
  sessionStorage.setItem('mins', JSON.stringify([...mins.values()]));
  drawDock();
}
export function minimize(id) {
  const win = wins.get(id);
  if (!win) return;
  mins.set(id, {id, rect: win.rect, big: win.big});
  keep();
  close(id, false);
  dock.querySelector(`[data-min="${CSS.escape(id)}"]`)?.focus({preventScroll: true});
}
dock.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.min) return open(b.dataset.min);
  mins.delete(b.dataset.close);
  keep();
  (dock.querySelector('button') ?? $('view')).focus({preventScroll: true});
});

// A closed window slides back out. One that's replaced waits underneath until the new one has covered it.
function drop(win, how = 'out') {
  wins.delete(win.id);
  win.el.inert = true;
  win.el.classList.add('gone', how);
  layer.classList.toggle('maxed', [...wins.values()].some(w => w.big));
  const end = () => { win.pane.destroy(); win.el.remove(); };
  matchMedia('(prefers-reduced-motion:reduce)').matches ? end() : setTimeout(end, how === 'out' ? 170 : 280);
}

function make(id, rect, opener, still) {
  const el = document.createElement('section');
  el.className = `win${still ? ' still' : ''}`;
  el.setAttribute('role', 'dialog');
  el.tabIndex = -1;
  el.dataset.id = id;
  el.innerHTML = `<header class="wbar" tabindex="0" title="Drag to move. Arrow keys move, Shift and arrows resize."><span class="whead"></span>
    <button class="wbtn warch" aria-label="Archive chat" title="Archive chat" hidden>${pic('archive')}</button><button class="wbtn wmin" aria-label="Minimize" title="Minimize">${pic('min')}</button><button class="wbtn grow" aria-label="Expand" title="Expand">${pic('grow')}</button><button class="wbtn wclose" aria-label="Close" title="Close">${icon('close')}</button></header>
    <div class="wbody compact"></div>${['n', 's', 'e', 'w', 'sw', 'se'].map(d => `<div class="grip ${d}" data-grip="${d}" aria-hidden="true"></div>`).join('')}`;
  opens++;
  const win = {id, el, opener, big: false};
  const was = places.get(id), at = fit(rect ?? (was && free(was.x) ? was : spot()));  // where it was last, unless another is there now
  layer.append(el);
  wins.set(id, win);
  put(win, at);
  header(win);
  win.pane = createPane(el.querySelector('.wbody'), id, {compact: true});
  wire(win);
  return win;
}

// Takes the place of the window in front, unless it's asked to open beside it.
export function open(id, {beside = false, opener} = {}) {
  const had = wins.get(id);
  if (had) {
    had.opener = opener ?? had.opener;
    raise(had);
    had.pane.focus();
    return;
  }
  if (!who(id)) return;
  const min = mins.get(id);  // coming back from the corner, it takes nobody's place
  if (min) mins.delete(id), keep();
  const old = !beside && !min && stacked().at(-1);
  if (old) drop(old, 'under');
  const win = make(id, old ? old.rect : min?.rect ?? null, opener);
  raise(win);
  if (old?.big || min?.big) expand(win, true);
  win.pane.focus();
}

const shown = n => n?.isConnected && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
export function close(id, refocus = true) {
  const win = wins.get(id);
  if (!win) return;
  const held = win.el.contains(document.activeElement);
  drop(win);
  stacked().at(-1)?.el.classList.add('front');
  save();
  live.draw();
  if (!refocus && !held) return;
  const key = CSS.escape(id), back = shown(win.opener) ? win.opener : [...document.querySelectorAll(`#office :is([data-win="${key}"],.tag[data-agent="${key}"],.wr[data-agent="${key}"])`)].find(shown);
  (back ?? $('view')).focus({preventScroll: true});
}

// Called on every redraw: windows from before the page reloaded come back, and one whose agent has left closes.
export function update() {
  if (saved) {
    const all = saved;
    saved = null;
    for (const s of all) if (who(s.id)) {
      const win = make(s.id, s.rect, null, true);
      win.el.style.zIndex = ++z;
      for (const o of wins.values()) o.el.classList.toggle('front', o === win);
      if (s.big) expand(win, true);
    }
    save();
  }
  for (const id of [...mins.keys()]) if (!who(id)) mins.delete(id);
  keep();
  for (const win of stacked()) {
    if (who(win.id)) header(win);
    else {
      const held = win.el.contains(document.activeElement);
      drop(win);
      stacked().at(-1)?.el.classList.add('front');
      save();
      if (held) $('view').focus({preventScroll: true});
    }
  }
}

// Listeners sit on the window's own elements, so they go when it does.
function wire(win) {
  const bar = win.el.querySelector('.wbar');
  win.el.addEventListener('pointerdown', () => raise(win), true);
  win.el.addEventListener('focusin', () => raise(win));
  win.el.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();  // the office's own Escape comes after
    if (e.defaultPrevented || e.target.closest('dialog')) return;  // something inside had it
    win.big ? expand(win, false) : close(win.id);
  });
  win.el.querySelector('.wmin').addEventListener('click', () => minimize(win.id));
  win.el.querySelector('.wclose').addEventListener('click', () => close(win.id));
  win.el.querySelector('.grow').addEventListener('click', () => { expand(win); live.draw(); });
  bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) expand(win), live.draw(); });
  bar.addEventListener('keydown', e => {
    const d = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]}[e.key];
    if (!d || e.target !== bar || e.altKey || win.big) return;
    e.preventDefault();
    const r = win.rect, W = stage.clientWidth, H = stage.clientHeight;
    put(win, fit(e.shiftKey ? {...r, w: Math.min(r.w + d[0], W - r.x), h: Math.min(r.h + d[1], H - r.y)} : {...r, x: r.x + d[0], y: r.y + d[1]}));
    save();
    live.draw();
  });
  const drag = (handle, edges) => handle.addEventListener('pointerdown', e => {
    if (e.button || win.big || e.target.closest('button')) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    if (!edges) bar.focus({preventScroll: true});
    const from = {...win.rect}, x0 = e.clientX, y0 = e.clientY, stop = new AbortController();
    handle.addEventListener('pointermove', m => {
      const dx = m.clientX - x0, dy = m.clientY - y0, W = stage.clientWidth, H = stage.clientHeight;
      if (!edges) return put(win, fit({...from, x: from.x + dx, y: from.y + dy}));
      let l = from.x, t = from.y, r = from.x + from.w, b = from.y + from.h;
      if (edges.includes('w')) l = clamp(l + dx, 0, r - MIN_W);
      if (edges.includes('e')) r = clamp(r + dx, l + MIN_W, W);
      if (edges.includes('n')) t = clamp(t + dy, 0, b - MIN_H);
      if (edges.includes('s')) b = clamp(b + dy, t + MIN_H, H);
      put(win, {x: l, y: t, w: r - l, h: b - t});
    }, {signal: stop.signal});
    handle.addEventListener('lostpointercapture', () => { stop.abort(); save(); live.draw(); }, {once: true, signal: stop.signal});
  });
  drag(bar);
  for (const g of win.el.querySelectorAll('.grip')) drag(g, g.dataset.grip);
}

// A link or button to another chat, inside a window: in its place, or beside it with Ctrl held.
layer.addEventListener('click', e => {
  const b = e.target.closest('[data-chat-to]');
  if (!b) return;
  e.preventDefault();
  open(b.dataset.chatTo, {beside: e.ctrlKey || e.metaKey});
});
// With one filling the page, what's behind it can't be tabbed to.
document.addEventListener('focusin', e => {
  const big = [...wins.values()].find(w => w.big);
  if (big && big.el.offsetParent !== null && !e.target.closest('.wins,.menu,dialog')) big.el.focus({preventScroll: true});
});
// The reports window listens before anyone else. A focused chat lies over it, so it goes first.
addEventListener('keydown', e => {
  const win = e.key === 'Escape' && !$('reports').hidden && !document.querySelector('dialog[open],.menu') && wins.get(e.target.closest?.('.win')?.dataset.id);
  if (!win) return;
  e.stopImmediatePropagation();
  win.big ? expand(win, false) : close(win.id);
}, true);

// The stage gets narrower or wider: windows keep their distance from the right edge.
let wide = 0;
new ResizeObserver(() => {
  const W = stage.clientWidth;
  if (!W) return;
  for (const win of wins.values()) put(win, fit({...win.rect, x: win.rect.x + (wide ? W - wide : 0)}));
  wide = W;
  save();
}).observe(stage);

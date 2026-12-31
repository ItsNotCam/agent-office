// Shared by the Board and the Office: the live state, words for it, small bits of HTML, and redrawing only what changed.
import {markdown} from './markdown.js';
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const less = matchMedia('(prefers-reduced-motion:reduce)');  // asked once, as each time it's asked takes a while
export const calm = () => less.matches;

export const live = {chats: [], ver: null, detail: new Map(), draw() {}};  // detail: agent id -> recent actions and report

export const SAY = {needs: 'Needs you', failed: 'Failed', working: 'Working', thinking: 'Thinking', waiting: 'Waiting', quiet: 'Quiet',
  idle: 'Your turn', dormant: 'Dormant', done: 'Finished', stopped: 'Stopped', closed: 'Closed'};
export const BUSY = {needs: 0, failed: 1, working: 2, thinking: 2, waiting: 2, quiet: 3};
export const LEFT = new Set(['done', 'stopped']);

export const hot = a => a.state === 'needs' || a.state === 'failed';
export const rank = a => BUSY[a.state] ?? (a.state === 'dormant' ? 5 : 4);
export const pct = a => a.steps.length ? Math.round(100 * a.done / a.steps.length) : null;
export const isOpen = c => c.state !== 'closed';                        // closed chats have no room
export const present = c => c.agents.filter(a => !LEFT.has(a.state) && a.state !== 'closed');
// Chats in the order given, but each one started from another follows it, as [chat, how deep]. A family goes where its first member would.
export function nest(chats) {
  const byId = new Map(chats.map(c => [c.id, c])), out = [], seen = new Set();
  const top = c => { for (const been = new Set(); byId.has(c.from?.id) && !been.has(c.id); c = byId.get(c.from.id)) been.add(c.id); return c; };
  const add = (c, deep) => {
    if (seen.has(c.id)) return;
    seen.add(c.id);
    out.push([c, deep]);
    for (const kid of chats) if (kid.from?.id === c.id) add(kid, deep + 1);
  };
  for (const c of chats) add(top(c), 0);
  return out;
}
// What an agent goes by: a subagent by a word or two on what it's doing, with its name underneath, and a lead by its name.
export const called = a => a.label || a.name;
export const under = (a, c) => a.label ? a.name : c.title;
export const job = a => a.lead ? 'Leading this chat' : a.title;
export const current = a => {  // the step it's on, or the next one up
  const k = a.steps.findIndex(s => s.s === 'now');
  return k < 0 ? a.steps.findIndex(s => s.s === 'wait') : k;
};
export const line = a => (a.state === 'working' || a.state === 'thinking') && a.steps[current(a)]?.t || a.act;

export const span = ms => {
  const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60);
  return s < 60 ? `${s} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
const clock = at => new Date(at).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});

// A small picture drawn in rows of pixels, in the colour of the text around it.
const path = rows => rows.split(' ').map((row, y) => [...row.matchAll(/#+/g)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`).join('')).join('');
const pixels = (rows, cls = 'mark') => `<svg class="${cls}" viewBox="0 0 7 7" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="${path(rows)}"/></svg>`;
export const CROWN = `<svg class="crown" viewBox="0 0 9 7" fill="currentColor" shape-rendering="crispEdges" role="img" aria-label="Lead"><path d="${
  path('#...#...# ##.#.#.## #.#...#.# #.......# #.......# #.......# #########')}"/><path d="${path('......... ....#.... .#.###.#. .#######. .#######. .#######.')}"/></svg>`;
export const short = a => a.name.replace(/ ([A-Z])[a-z]+$/, ' $1.');  // "Fennel B.", for the office, where room is tight
export const name = (a, said = a.name) => (a.lead ? CROWN : '') + esc(said) + (a.temp ? '<span class="temp">TEMP</span>' : '');

// Which repo, branch and worktree an agent is on, and the model it runs. Long names lose their middle, because a branch's end tells the most.
const cut = s => {
  const c = [...s], end = c.length > 14 ? c.length - 10 : 0;
  return `${end ? `<span class="hd">${esc(c.slice(0, end).join(''))}</span>` : ''}<span>${esc(c.slice(end).join(''))}</span>`;
};
export const full = s => `<span class="full">${esc(s).replaceAll('/', '/<wbr>')}</span>`;  // shows on hover or focus of what it's in
const FORK = pixels('##...## ##...## .#...#. .#..#.. .###... ##..... ##.....');
const FOLDER = pixels('###.... #..#### #.....# #.....# #.....# #######');
export const place = a => a.where ? `${a.where.path}\n${a.where.branch}` : '';  // the same for agents on the same branch in the same folder
export const spot = (w, more = '') => w ? `<span class="spot" role="img" aria-label="${esc(`Repo ${w.repo}${w.branch ? `, branch ${w.branch}` : ''}${w.worktree ? `, worktree ${w.worktree}` : ''}`)}"${more}>
  <span>${FORK}<span class="hd">${esc(w.repo)}</span>${w.branch ? `<span> · </span>${cut(w.branch)}` : ''}</span>${w.worktree ? `<span>${FOLDER}${cut(w.worktree)}</span>` : ''}${full(w.path)}</span>` : '<span class="spot">no repo found</span>';
export const brain = a => a.model_name ? `<span class="ai"><span class="hd">${esc(a.model_name)}</span>${a.effort ? `<span> · ${esc(a.effort)}</span>` : ''}</span>` : '';
export const bar = q => `<span class="bar"><i data-w="${q}"></i></span>`;
export const steps = a => `<ol class="steps">${a.steps.map(s =>
  `<li class="${s.s}"><span>${{done: '✓', now: '›', wait: '·'}[s.s]}</span>${esc(s.t)}</li>`).join('')}</ol>`;

// What an agent has been doing, as a timeline: newest first, one icon and colour per kind of work, routine steps kept small.
const ICON = {
  look: ['Looked at', '.###... #...#.. #...#.. #...#.. .####.. ....##. .....##'],
  edit: ['Changes', '.....#. ....### ...###. ..###.. .###... ##..... #......'],
  test: ['Tests', '.#####. ..#.#.. ..#.#.. .#...#. .#####. ####### .#####.'],
  run: ['Commands', '#...... .#..... ..#.... .#..... #...... ....... ...####'],
  web: ['Web lookups', '..###.. .#.#.#. ####### #..#..# ####### .#.#.#. ..###..'],
  page: ['Browser', '####### ####### #.....# #.....# #.....# #.....# #######'],
  help: ['Subagents', '..###.. ..###.. ..###.. ....... .#####. ####### #######'],
  wait: ['Waits', '####### .#...#. ..###.. ...#... ..#.#.. .#####. #######'],
  tool: ['Other tools', '...#... .#####. .#...#. ##...## .#...#. .#####. ...#...'],
  say: ['Said', '####### #.....# #.....# ####### .##.... .#.....'],
};
const icon = k => pixels(ICON[k][1]);
// Fills a menu with these choices, [value, name] each, and `icon` has the picture for a value.
export const menu = (el, all, icon) => { el.innerHTML = `<button><selectedcontent></selectedcontent></button>${all.map(([k, said]) => `<option value="${k}">${icon(k)}<span>${said}</span></option>`).join('')}`; };

const opened = new Set();  // what the reader has open, as "agent:chapter"
document.addEventListener('toggle', e => {
  const key = e.target.dataset?.chapter;
  if (key) e.target.open ? opened.add(key) : opened.delete(key);
}, true);
const unfold = (key, cls, top, body) => `<details class="${cls}" data-chapter="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${top}</summary>${body}</details>`;
const deed = x => `<li class="${x.ok === false ? 'no' : ''}"><span>${esc(x.t)}${x.ok === false ? ' <b>failed</b>' : ''}${x.raw ? `<code>${esc(x.raw)}</code>` : ''}</span></li>`;
function chapter(a, c, last) {
  const counts = c.acts.length < 3 ? '' : Object.entries(c.n).filter(([k]) => ICON[k] && k !== 'edit').map(([k, n]) => `<span class="k-${k}" role="img" aria-label="${ICON[k][0]}: ${n}" title="${ICON[k][0]}: ${n}">${icon(k)}${n}</span>`).join('');
  const chips = c.files.slice(0, 3).map(f => `<span class="chip">${esc(f)}</span>`).join('') + (c.files.length > 3 ? `<span class="chip">+${c.files.length - 3}</span>` : '');
  const fail = c.bad ? `<b class="bad">${c.bad} failed</b>` : '', when = last === clock(c.at) ? '' : `<time>${clock(c.at)}</time>`;
  const big = c.big || c.bad, head = !c.said && c.files.length ? `Changed ${c.files.length === 1 ? 'a file' : `${c.files.length} files`}` : c.head;
  const top = `<span class="dot">${icon(c.k)}</span><span class="hl">${esc(head)}</span>${when}${big && (chips || counts || fail) ? `<span class="meta">${fail}${chips}${counts}</span>` : ''}`;
  const cls = `k-${c.k} ${big ? 'hi' : 'lo'} ${c.bad ? 'oops' : ''}`;
  if (!c.acts.length && !c.more) return `<li class="${cls}"><div class="st">${top}</div></li>`;
  return `<li class="${cls}">${unfold(`${a.id}:${c.id}`, 'st', top, `<div class="in">${c.more ? `<p>${esc(c.more)}</p>` : ''}${c.acts.length ? `<ol>${c.acts.map(deed).join('')}</ol>` : ''}</div>`)}</li>`;
}
const RECENT = 8;  // chapters shown before the rest fold away
export function story(a, most) {
  const d = live.detail.get(a.id);
  if (!d) return '<p>Loading</p>';
  if (!d.story.length) return '<p>No activity yet.</p>';
  const all = d.story.slice(-most).reverse(), n = all.length > RECENT + 1 ? RECENT : all.length;
  const line = part => `<ol class="line">${part.map((c, i) => chapter(a, c, i ? clock(part[i - 1].at) : '')).join('')}</ol>`;
  return `<div class="story">${line(all.slice(0, n))}${n < all.length ? unfold(`${a.id}:earlier`, 'earlier', `${all.length - n} earlier`, line(all.slice(n))) : ''}</div>`;
}
const file = f => `<li><b>${esc(f.name)}</b>${f.new ? ' <em>new</em>' : ''}<span>${esc(f.dir)}</span></li>`;
export function files(a) {
  const d = live.detail.get(a.id);
  if (!d?.files.length) return '';
  const older = d.changed - d.files.length;
  return unfold(`${a.id}:files`, 'changed', `<h3>Files changed <span>${d.changed}</span></h3>`,
    `<ul class="files">${d.files.map(file).join('')}</ul>${older > 0 ? `<p>and ${older} older</p>` : ''}`);
}
export const report = a => a.report ? `<h3>Report</h3><div class="report">${markdown(live.detail.get(a.id)?.report ?? 'Loading')}</div>` : '';

// Get recent actions and reports for these agents, skipping any that haven't changed since last time.
const seen = new Map();
export async function load(ids) {
  const agents = new Map(live.chats.flatMap(c => c.agents.map(a => [a.id, `${a.last} ${a.state}`])));
  const got = await Promise.all([...ids].filter(id => agents.has(id) && seen.get(id) !== agents.get(id)).map(async id => {
    seen.set(id, agents.get(id));
    try {
      const r = await fetch(`/api/agent?id=${encodeURIComponent(id)}`);
      if (r.ok) return await r.json();
    } catch { /* the next state brings another try */ }
    seen.delete(id);
  }));
  for (const d of got) if (d) live.detail.set(d.id, d);
  if (got.some(Boolean)) live.draw();
}

// Styles set from data attributes, because the page's security policy blocks inline ones.
function finish(el) {
  for (const i of el.querySelectorAll('[data-w]')) i.style.width = `${i.dataset.w}%`;
  for (const i of el.querySelectorAll('[data-hue]')) i.style.filter = +i.dataset.hue ? `hue-rotate(${i.dataset.hue}deg) saturate(1.5)` : '';
  for (const i of el.querySelectorAll('[data-since]')) i.textContent = span(Date.now() - i.dataset.since);
}
setInterval(() => { for (const e of document.querySelectorAll('[data-since]')) e.textContent = span(Date.now() - e.dataset.since); }, 1000);

function parse(html, svg) {
  const t = document.createElement('template');
  t.innerHTML = svg ? `<svg>${html}</svg>` : html;
  return svg ? t.content.firstElementChild.firstElementChild : t.content.firstElementChild;
}

// Turn `a` into `b` in place, so a click, hover, focus or animation in progress survives an update.
function morph(a, b) {
  if (a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === Node.TEXT_NODE) {
    if (a.data !== b.data) a.data = b.data;
    return;
  }
  for (const {name, value} of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const {name} of [...a.attributes]) if (name !== 'style' && !b.hasAttribute(name)) a.removeAttribute(name);
  const was = [...a.childNodes], now = [...b.childNodes];
  now.forEach((n, i) => was[i] ? morph(was[i], n) : a.append(n));
  was.slice(now.length).forEach(n => n.remove());
}

// Make `box` hold exactly these [key, html] items in order, touching only what changed.
export function sync(box, rows) {
  // When rows come, go or swap places, the ones that stay slide to where they end up and new ones fade in.
  const before = [...box.children].map(e => e.dataset.key), moves = box.dataset.slide !== undefined && before.length && before.join('\n') !== rows.map(r => r[0]).join('\n') && box.offsetParent && !calm();
  const tops = moves && new Map([...box.children].map(e => [e, e.offsetTop]));
  const fades = box.dataset.fade !== undefined && !moves && !calm(), added = [];
  const keys = new Set(rows.map(r => r[0])), old = new Map(), focus = document.activeElement;
  for (const el of [...box.children]) keys.has(el.dataset.key) ? old.set(el.dataset.key, el) : el.remove();
  let at = box.firstElementChild;
  for (const [key, html] of rows) {
    let el = old.get(key);
    if (el?.html !== html) {
      const fresh = parse(html, box instanceof SVGElement);
      fresh.dataset.key = key;
      if (el?.nodeName === fresh.nodeName) morph(el, fresh);
      else {
        if (at === el) at = fresh;
        el?.replaceWith(fresh);
        el = fresh;
        if (fades) added.push(el);
      }
      el.html = html;
      finish(el);
    }
    if (el === at) at = at.nextElementSibling;
    else box.insertBefore(el, at);
  }
  for (const e of added) e.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: 'ease-out'});
  if (moves) for (const e of box.children) {
    const by = tops.has(e) ? tops.get(e) - e.offsetTop : null, slide = {duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)'};
    if (by === null) e.animate([{opacity: 0}, {opacity: 1}], slide);
    else if (by) e.animate([{transform: `translateY(${by}px)`}, {transform: 'none'}], slide);
  }
  if (focus !== document.activeElement && focus.isConnected) focus.focus({preventScroll: true});  // moving an element drops its focus
}

// The chat's own page in the Claude app. Only on the computer the office runs on, where that app has the chat.
// The office opens it. The link itself is for when that fails.
export const appLink = c => live.local && c.app ? `claude://claude.ai/epitaxy/${encodeURIComponent(c.app)}` : null;
export const openChat = c => appLink(c) ? `<a class="open" data-open="${esc(c.id)}" href="${esc(appLink(c))}" aria-label="${esc(`Open ${c.title} in the Claude app`)}">Claude app</a>` : '';

// One pixel of the page's drawing, in whole pixels of the screen: two, or as near as a scaled or zoomed screen gets.
export const dot = {size: 2};
function pixel() {
  const d = devicePixelRatio || 1;
  dot.size = Math.max(1, Math.ceil(2 * d - .5)) / d;
  document.documentElement.style.setProperty('--px', `${dot.size}px`);
  document.documentElement.style.setProperty('--n', dot.size);
}
pixel();
addEventListener('resize', pixel);

// One conversation: log, work rows, permissions and questions, pictures and the message box. Any number of them can be on the page.
// What belongs to a chat rather than a place (draft, scroll, open rows, half-made answers) is kept here, so every pane agrees.
import {SAY, appLink, called, esc, under} from './common.js';
import {face} from './cast.js';
import {unheard} from './controls.js';
import {icon} from './icons.js';
import {askStop} from './menu.js';
import {renderCall, renderImage, renderMarkdown, wireRender} from './render.js';
import {answer, follow, older, paste, pictureAt, say, thread, who} from './talk.js';

export const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
// Replace what's in `node` only when it differs, keeping the folds, sideways scroll and focus inside it.
export const set = (node, html) => {
  if (node._html === html) return false;
  const boxes = () => [...node.querySelectorAll('.code, .term, .file')], scrollers = () => [...node.querySelectorAll('pre, .scroll')];
  const takers = () => [...node.querySelectorAll('button, input, a, [tabindex]')];
  const folds = boxes().map(b => [b.classList.contains('all'), b.classList.contains('wrap')]);
  const at = scrollers().map(s => [s.scrollLeft, s.scrollTop]), had = node.contains(document.activeElement) ? takers().indexOf(document.activeElement) : -1;
  node._html = html;
  node.innerHTML = html;
  boxes().forEach((b, i) => {
    const [all, wrap] = folds[i] ?? [];
    const fold = b.querySelector('.fold'), button = b.querySelector('[data-act=wrap]');
    if (all && fold) { b.classList.add('all'); fold.setAttribute('aria-expanded', true); fold.textContent = 'Show less'; }
    if (wrap) { b.classList.add('wrap'); button?.setAttribute('aria-pressed', true); }
  });
  scrollers().forEach((s, i) => { if (at[i]) [s.scrollLeft, s.scrollTop] = at[i]; });
  if (had >= 0) takers()[had]?.focus({preventScroll: true});
  return true;
};
export const waiting = a => a.state === 'needs';
const $ = (s, r) => r.querySelector(s);

let toastBox, toastTimer;
export function toast(text) {
  if (!toastBox) document.body.append(toastBox = el('<div class="toast" role="status"></div>'));
  toastBox.textContent = text;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastBox.hidden = true; }, 4000);
}

/* ---------- shared by every pane ---------- */
const panes = new Set();
export function updatePanes() { for (const p of panes) p.update(); }
const repaint = id => { for (const p of panes) if (p.id === id) p.update(); };

const places = new Map(), opened = new Map(), choices = new Map(), replies = new Map(), unsent = new Map();
let folded = 0;  // goes up when a row opens or shuts, so every pane redraws its rows
const openSet = id => opened.get(id) ?? opened.set(id, new Set()).get(id);
// Drafts outlive the reload that follows an update.
const drafts = new Map();
const draftOf = id => { if (!drafts.has(id)) { try { drafts.set(id, sessionStorage.getItem(`draft:${id}`) ?? ''); } catch { drafts.set(id, ''); } } return drafts.get(id); };
function keep(id, text) {
  drafts.set(id, text);
  try { text ? sessionStorage.setItem(`draft:${id}`, text) : sessionStorage.removeItem(`draft:${id}`); } catch { /* full or blocked: it lasts until a reload */ }
}
// A link to a file opens it in VS Code.
async function openFile(id, path) {
  const r = await fetch('/api/open-file', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id, path})}).catch(() => null);
  if (!r?.ok) toast((await r?.json().catch(() => null))?.error ?? LOST);
}
// Pictures waiting to go with a draft: names the office keeps them under, and how many are still on their way to it.
const met = new Map();  // agent id -> the reply it last answered, whose buttons are done with
const PICTURES = 5, attached = new Map(), coming = new Map();
const picturesOf = id => { if (!attached.has(id)) { try { attached.set(id, JSON.parse(sessionStorage.getItem(`pictures:${id}`)) ?? []); } catch { attached.set(id, []); } } return attached.get(id); };
function keepPictures(id, names) {
  attached.set(id, names);
  try { names.length ? sessionStorage.setItem(`pictures:${id}`, JSON.stringify(names)) : sessionStorage.removeItem(`pictures:${id}`); } catch { /* they last until a reload */ }
}
async function attach(id, files) {
  const room = PICTURES - picturesOf(id).length - (coming.get(id) ?? 0), some = files.slice(0, Math.max(0, room));
  if (files.length > some.length) toast(`A message can have ${PICTURES} pictures`);
  coming.set(id, (coming.get(id) ?? 0) + some.length);
  repaint(id);
  await Promise.all(some.map(async file => {
    const got = await paste(file);
    coming.set(id, coming.get(id) - 1);
    if (got.name) keepPictures(id, [...picturesOf(id), got.name]); else toast(got.error);
    repaint(id);
  }));
}
const LOST = 'Couldn\'t reach the office';
const MAX = 8000;

async function reply(id, ask, a) {
  replies.set(ask, {busy: true, why: ''});
  repaint(id);
  const why = await answer(ask, a).catch(() => LOST);
  if (why) replies.set(ask, {busy: false, why});  // sent answers stay disabled until the card goes
  repaint(id);
}

/* ---------- image viewer, shared: only one can be open ---------- */
let viewer, pics = [], shot = 0, opener = null, owner = null;
function makeViewer() {
  viewer = el(`<dialog class="viewer" aria-label="Image">
    <div class="vstage"><button type="button" class="vimg"><img alt=""></button></div>
    <p class="vcap" aria-live="polite"><span></span><span class="vnum"></span></p>
    <button type="button" class="vnav vprev" aria-label="Previous image">${icon('prev', 4)}</button>
    <button type="button" class="vnav vnext" aria-label="Next image">${icon('next', 4)}</button>
    <button type="button" class="vclose" aria-label="Close">${icon('close', 4)}</button>
  </dialog>`);
  document.body.append(viewer);
  viewer.addEventListener('click', e => {
    if (e.target.closest('.vclose') || e.target.matches('.viewer, .vstage')) viewer.close();
    else if (e.target.closest('.vprev')) turn(shot - 1);
    else if (e.target.closest('.vnext')) turn(shot + 1);
    else if (e.target.closest('.vimg')) zoom(!viewer.classList.contains('zoomed'));
  });
  viewer.addEventListener('keydown', e => {
    e.stopPropagation();  // Escape closes the picture, not the window behind it
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (by) { e.preventDefault(); turn(shot + by); }
  });
  viewer.addEventListener('close', () => { opener?.focus({preventScroll: true}); opener = owner = null; pics = []; });
}
function zoom(on) {
  const img = $('.vimg img', viewer), wide = img.clientWidth;
  viewer.classList.toggle('zoomed', on);
  img.style.width = on ? `${Math.max(img.naturalWidth, 2 * wide)}px` : '';  // a small one is already at its own size
  $('.vimg', viewer).setAttribute('aria-label', on ? 'Fit to window' : 'Zoom in');
}
function turn(to) {
  shot = (to + pics.length) % pics.length;
  const img = $('img', pics[shot]), big = $('.vimg img', viewer);
  zoom(false);
  big.src = img.getAttribute('src');
  big.alt = img.alt;
  $('.vcap span', viewer).textContent = img.alt;
  $('.vnum', viewer).textContent = `${shot + 1} of ${pics.length}`;
}

/* ---------- items ---------- */
const TOOLS = new Set(['bash', 'read', 'edit', 'write', 'search', 'web', 'helper']);
const hasBody = c => !!(c.command || c.output || c.diff?.length || c.code != null || c.images?.length);
function expand(button, body, on) {
  button.setAttribute('aria-expanded', on);
  body.hidden = !on;
}

function updateCall(row, call, open) {
  const can = hasBody(call);
  if (row._can !== can) {
    row._can = can;
    row.innerHTML = can ? '<button type="button" class="chead" aria-expanded="false"></button><div class="cbody" hidden></div>' : '<div class="chead"></div>';
  }
  set(row.firstChild, `<span class="ticon">${icon(TOOLS.has(call.tool) ? call.tool : 'bash')}</span><span class="ct">${esc(call.title)}</span>${call.ok === false ? '<span class="fail">Failed</span>' : ''}${call.ok === null ? '<i class="pulse"></i><span class="sr">Running</span>' : ''}<span class="took">${esc(call.took)}</span>`);
  row._call = call;
  if (!can) return;
  const on = open.has(`c${call.id}`);
  expand(row.firstChild, row.lastChild, on);
  if (!on) return;
  const sig = JSON.stringify(call);
  if (row._sig !== sig) { row._sig = sig; set(row.lastChild, renderCall(call)); }
}

function updateWork(node, item, open) {
  if (!node._calls) {
    node.innerHTML = '<button type="button" class="sum" aria-expanded="false"></button><div class="strip"></div><div class="calls" hidden></div>';
    node._calls = new Map();
  }
  const fails = item.calls.filter(c => c.ok === false).length;
  const now = item.running && item.calls.findLast(c => c.ok === null);
  set(node.firstChild, `<span class="chev">${icon('fold')}</span>${item.running ? '<i class="pulse"></i><span class="sr">Running</span>' : ''}<span class="ct">${esc(now ? now.title : item.sum)}</span>${fails ? `<span class="fail">${fails} failed</span>` : ''}<span class="took">${esc(item.took)}</span>`);
  set(node.children[1], item.calls.flatMap(c => c.images ?? []).map(i => renderImage(i, 72, 200)).join(''));
  const box = node.lastChild, on = open.has(`w${item.id}`);
  expand(node.firstChild, box, on);
  const ids = new Set(item.calls.map(c => c.id));
  for (const [id, row] of node._calls) if (!ids.has(id)) { row.remove(); node._calls.delete(id); }
  item.calls.forEach((c, i) => {
    let row = node._calls.get(c.id);
    if (!row) { row = el('<div class="crow"></div>'); node._calls.set(c.id, row); }
    updateCall(row, c, open);
    if (box.children[i] !== row) box.insertBefore(row, box.children[i] ?? null);
  });
}

const DELIVERY = {sending: 'Sending', waking: 'Waking the chat', step: 'Arrives at its next step', turn: 'Arrives when this chat next runs', delivered: 'Delivered'};
function stamp(at) {
  if (!at) return '';
  const d = new Date(at), time = d.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'});
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}, ${time}`;
}
const appButton = c => c && appLink(c) ? `<a class="link applink" data-open="${esc(c.id)}" href="${esc(appLink(c))}">Open in Claude app</a>` : '';
// Characters that reorder text would let a command read differently from what runs, so they're spelled out.
const plain = s => String(s ?? '').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, c => `\\u${c.charCodeAt().toString(16).padStart(4, '0')}`);

function teamRow({id, title}) {
  const got = who(id);
  if (!got) return `<li><div class="mate"><span class="whom"><b>${esc(title)}</b></span><span class="cards">Finished</span></div></li>`;
  const {a, c} = got, busy = a.state === 'working' || a.state === 'thinking';
  return `<li><button type="button" class="mate" data-chat-to="${esc(a.id)}">${face(a)}<span class="whom"><b>${esc(called(a))}</b><span class="cardt">${esc(under(a, c))}</span></span><span class="cards ${esc(a.state)}">${busy ? '<i class="pulse"></i>' : ''}${esc(SAY[a.state])}</span></button></li>`;
}

// The boxes checked and the words typed, per question
const readQuestion = f => ({
  picks: [...f.querySelectorAll('.opt input[value]:checked:not([type=text]):not([data-other])')].map(i => i.value),
  other: $('[data-other]', f).checked, text: $('input[type=text]', f).value,
});
const valueOf = h => [...h.picks, h.other ? h.text.trim() : ''].filter(Boolean).join(', ');
const answersOf = node => [...node.querySelectorAll('fieldset')].map(f => [f._question, valueOf(readQuestion(f))]);

let serial = 0;
const KEPT = 3;  // how many chats a pane keeps built, to switch back to at once

export function createPane(root, first, {compact = false} = {}) {
  const n = ++serial, abort = new AbortController(), timers = new Set(), views = new Map(), loading = new Set();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, {...opts, signal: abort.signal});
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const cancel = t => { clearTimeout(t); timers.delete(t); };

  root.classList.add('pane');
  root.classList.toggle('compact', compact);
  root.innerHTML = `
    <div class="logwrap">
      <div class="log" role="log" aria-label="Conversation" aria-relevant="additions" tabindex="0"></div>
      <button type="button" class="jump" hidden aria-label="Jump to latest" title="Jump to latest">${icon('down')}<i hidden></i></button>
    </div>
    <div class="dock"><div class="col">
      <div class="offer" role="group" hidden><p></p><div class="acts"></div></div>
      <p class="sayerr" role="alert"></p>
      <div class="composer">
        <ul class="attached" aria-label="Pictures to send" hidden></ul>
        <textarea rows="1" maxlength="${MAX}" aria-label="Message"></textarea>
        <div class="boxfoot"><span class="model"></span><span class="count" hidden></span>
          <button type="button" class="stop" aria-label="Stop" title="Stop" hidden><i></i></button>
          <button type="button" class="send" aria-label="Send" title="Send">${icon('up')}</button>
        </div>
      </div>
      <p class="hint"></p>
      <p class="closed" hidden></p>
    </div></div>`;
  const log = $('.log', root), ta = $('textarea', root), jump = $('.jump', root);
  let id = null, unfollow = null, known = null, wasShown = false;
  wireRender(root, abort.signal);

  const shown = () => log.clientHeight > 0;
  const gap = () => log.scrollHeight - log.scrollTop - log.clientHeight;
  const toBottom = () => { log.scrollTop = log.scrollHeight; };
  const remember = () => { if (id && shown()) places.set(id, {stick: gap() <= 80, top: log.scrollTop}); };
  const view = () => views.get(id);
  // Who this pane is about, as last seen: an agent that has left keeps its name.
  const look = () => known = who(id) ?? (known?.a.id === id ? known : null);

  // The buttons that answer a permission wake 500 ms after they come on screen, so a stray click can't.
  const ready = acts => { for (const b of acts.querySelectorAll('[data-choice]')) b.disabled = !acts._armed || !!replies.get(acts._ask)?.busy; };
  const guard = new IntersectionObserver(entries => {
    for (const e of entries) {
      cancel(e.target._t);
      if (e.isIntersecting) e.target._t = later(() => {
        guard.unobserve(e.target);
        e.target._armed = true;
        ready(e.target);
      }, 500);
    }
  });
  function arm(acts) {
    cancel(acts._t);
    guard.unobserve(acts);
    acts._armed = false;
    ready(acts);
    guard.observe(acts);
  }
  const armAll = v => v.node.querySelectorAll('.acts').forEach(a => a._ask && $('[data-choice]', a) && arm(a));

  function updateAsk(node, item) {
    node.tabIndex = -1;
    const state = replies.get(item.ask), link = appButton(known?.c);
    const foot = buttons => `<div class="acts">${buttons}<p class="aerr" role="alert"></p>${link}</div>`;
    let html;
    if (item.what === 'permission') {
      html = `<p class="atitle">${esc(item.title || item.tool)}</p>${item.why ? `<p class="why">${esc(item.why)}</p>` : ''}${item.by ? `<p class="why">Asked by ${esc(item.by)}</p>` : ''}${item.text ? '<pre class="asked" tabindex="0" aria-label="What it wants to run"></pre>' : ''}
        ${foot('<button type="button" class="solid" data-choice="allow" disabled>Allow once</button><button type="button" class="deny" data-choice="deny" disabled>Deny</button>')}`;
    } else {
      const many = item.questions.length > 1;
      html = `${many || item.by ? `<p class="atitle">${esc(item.title || 'Questions')}</p>` : ''}${item.by ? `<p class="why">Asked by ${esc(item.by)}</p>` : ''}${item.questions.map((q, i) => {
        const type = q.multi ? 'checkbox' : 'radio', name = esc(`q-${n}-${item.ask}-${i}`);
        return `<fieldset class="${many || item.by ? 'sub' : ''}"><legend>${esc(q.question)}</legend>${q.options.map(o => `<label class="opt"><input type="${type}" name="${name}" value="${esc(o.label)}"><span><b>${esc(o.label)}</b><span>${esc(o.desc)}</span></span></label>`).join('')}
          <div class="opt other"><input type="${type}" name="${name}" data-other aria-label="Something else"><span><b>Something else</b><input type="text" maxlength="2000" aria-label="Your own answer" placeholder="Type your answer"></span></div></fieldset>`;
      }).join('')}
        ${foot('<button type="button" class="solid sendans" disabled>Send answer</button>')}`;
    }
    const built = set(node, html), acts = $('.acts', node);
    acts._ask = item.ask;
    // set as text, so nothing of a command is lost on the way in
    const pre = $('pre.asked', node), text = plain(item.text);
    if (pre && pre.textContent !== text) pre.textContent = text;
    node.querySelectorAll('fieldset').forEach((f, i) => {
      f._question = item.questions[i].question;
      const half = choices.get(item.ask)?.[i];
      if (!half) return;
      for (const box of f.querySelectorAll('.opt input[value]:not([type=text]):not([data-other])')) box.checked = half.picks.includes(box.value);
      $('[data-other]', f).checked = half.other;
      const typed = $('input[type=text]', f);
      if (typed.value !== half.text) typed.value = half.text;
    });
    const why = $('.aerr', node);
    if (why.textContent !== (state?.why ?? '')) why.textContent = state?.why ?? '';
    if (item.what === 'permission') built ? arm(acts) : ready(acts);
    else $('.sendans', node).disabled = !!state?.busy || !answersOf(node).every(([, v]) => v);
  }

  function updateItem(node, item) {
    if (item.kind === 'work') return updateWork(node, item, openSet(id));
    if (item.kind === 'ask') return updateAsk(node, item);
    if (item.kind === 'say') return set(node, renderMarkdown(item.md));
    if (item.kind === 'team') {
      set(node, `<p>${item.agents.length} ${item.agents.length === 1 ? 'subagent' : 'subagents'}</p><ul>${item.agents.map(teamRow).join('')}</ul>`);
      for (const i of node.querySelectorAll('[data-hue]')) i.style.filter = +i.dataset.hue ? `hue-rotate(${i.dataset.hue}deg) saturate(1.5)` : '';
      return;
    }
    if (item.kind === 'brief') return set(node, `<p class="bhead">Asked by ${esc(item.from)}</p><div class="bbody">${renderMarkdown(item.md)}</div><button type="button" class="link bmore" aria-expanded="false" hidden>Show all</button>`);
    if (item.kind === 'elsewhere') return set(node, `<p class="atitle">Waiting for you</p><p class="words">${esc(item.text)}</p>${appButton(known?.c)}`);
    if (item.kind === 'answered') return set(node, item.rows.map(r => `<p><span>${esc(r.q)}</span> <b>${esc(r.a)}</b></p>`).join(''));
    if (item.kind !== 'user') return set(node, `<span>${esc(item.text)}</span>`);
    if (!node.firstChild) {
      node.tabIndex = 0;
      node.innerHTML = '<span class="sr">You: </span><div class="pics"></div><div class="bubble"></div><div class="umeta"><span class="at"></span><span class="deliv"></span></div>';
    }
    const [, imgs, bubble, meta] = node.children;
    set(imgs, (item.images ?? []).map(i => renderImage(i, 200, 280)).join(''));
    if (bubble.textContent !== item.text) bubble.textContent = item.text;
    bubble.hidden = !item.text;
    meta.firstChild.textContent = stamp(item.at);
    const d = meta.lastChild, text = DELIVERY[item.delivery] ?? '';
    if (d.textContent !== text) {
      d.textContent = text;
      d.classList.remove('gone');
      cancel(d._t);
      if (item.delivery === 'delivered') d._t = later(() => d.classList.add('gone'), 3000);
    }
  }

  // Redraw an item only when it changed. Cards that show other things than themselves are always looked at.
  function paint(node, item) {
    const live = item.kind === 'team' || item.kind === 'ask' || item.kind === 'elsewhere';
    const stale = live || (item.kind === 'work' && node._ver !== folded);  // or what's open changed
    if (!stale && node._item === item) return false;
    const json = JSON.stringify(item), same = node._json === json;
    node._item = item;
    node._json = json;
    node._ver = folded;
    if (same && !stale) return false;
    updateItem(node, item);
    return true;
  }

  // A brief shows four lines until asked for the rest.
  function fold() {
    if (!shown() || !view()) return;
    for (const node of view().briefs) {
      const open = openSet(id).has(`b${node.dataset.item}`), body = $('.bbody', node), more = $('.bmore', node);
      node.classList.toggle('all', open);
      more.hidden = !open && body.scrollHeight <= body.clientHeight + 1;
      more.textContent = open ? 'Show less' : 'Show all';
      more.setAttribute('aria-expanded', open);
    }
  }

  function makeView() {
    const node = el(`<div class="col"><button type="button" class="older" hidden></button><div class="items"></div>
      <ul class="tasks" aria-label="Steps" aria-live="off" hidden></ul><p class="thinking" hidden><i class="pulse"></i><span></span></p>
      <div class="note" hidden><p></p><button type="button" class="retry">Try again</button></div></div>`);
    const [older, box, tasks, thinking, note] = node.children;
    log.append(node);
    return {node, older, box, tasks, thinking, note, items: new Map(), briefs: new Set(), ask: null, last: null, fresh: false, placed: false};
  }

  // True when something new arrived at the end.
  function updateItems(t) {
    const v = view();
    v.node.hidden = false;
    const ids = new Set(t.items.map(i => i.id));
    for (const [key, node] of v.items) {
      if (ids.has(key)) continue;
      if (node.contains(document.activeElement)) log.focus({preventScroll: true});
      node.remove();
      v.items.delete(key);
      v.briefs.delete(node);
    }
    let at = v.box.firstChild, folds = false, ask = null;
    for (const item of t.items) {
      let node = v.items.get(item.id);
      if (!node) {
        node = el(`<div class="item it-${esc(item.kind)}${v.last ? ' arrive' : ''}"></div>`);
        node.dataset.item = item.id;
        v.items.set(item.id, node);
        if (item.kind === 'brief') v.briefs.add(node);
      }
      if (paint(node, item) && item.kind === 'brief') folds = true;
      if (item.kind === 'ask') ask = node;
      if (node === at) at = at.nextSibling;
      else v.box.insertBefore(node, at);
    }
    v.ask = ask;
    if (folds) fold();
    const last = t.items.at(-1)?.id ?? null, added = !!v.last && last !== v.last;
    v.last = last;

    const more = t.more && t.items.length;
    if (!more && document.activeElement === v.older) log.focus({preventScroll: true});
    v.older.hidden = !more;
    v.older.textContent = t.loading ? 'Loading earlier messages' : 'Show earlier messages';
    v.older.setAttribute('aria-disabled', !!t.loading);

    const a = known?.a, steps = a?.steps ?? [];
    const early = !t.ready && !t.items.length;  // only Loading until the chat is here
    v.tasks.hidden = early || !steps.length || !!a.offer || !['working', 'thinking', 'waiting', 'needs', 'quiet'].includes(a.state);
    if (!v.tasks.hidden) set(v.tasks, steps.map(s => `<li class="${esc(s.s)}"><i aria-hidden="true">${s.s === 'done' ? icon('check') : ''}</i>${esc(s.t)}<span class="sr">, ${s.s === 'done' ? 'done' : s.s === 'now' ? 'in progress' : 'to do'}</span></li>`).join(''));
    const helpers = a?.lead && a.state === 'waiting' ? known.c.agents.filter(x => !x.lead && ['working', 'thinking', 'waiting', 'needs'].includes(x.state)).length : 0;
    const thinking = (a?.state === 'thinking' || a?.state === 'working') && !t.items.some(i => i.running);
    v.thinking.hidden = early || (!thinking && !helpers);
    v.thinking.lastChild.textContent = helpers ? `Waiting for ${helpers} subagent${helpers === 1 ? '' : 's'}` : 'Thinking';
    const note = t.error || (early ? 'Loading' : '');
    v.note.hidden = !note;
    if (v.note.firstChild.textContent !== note) v.note.firstChild.textContent = note;
    v.note.lastChild.hidden = !t.error;
    return added;
  }

  function updateComposer() {
    const a = known?.a, c = known?.c, way = a?.way ?? null;
    $('.composer', root).hidden = $('.hint', root).hidden = !way;
    const closed = $('.closed', root);
    closed.hidden = !!way;
    // The replies the app offers under a question, until one is on its way
    const offer = way && a.offer?.after !== met.get(id) && a.offer, box = $('.offer', root);
    box.hidden = !offer;
    if (offer) {
      $('p', box).textContent = offer.ask;
      box.setAttribute('aria-label', offer.ask || 'Replies');
      set($('.acts', box), offer.replies.map((r, i) => `<button type="button" class="${i ? 'deny' : 'solid'}" data-reply="${esc(r)}">${esc(r)}</button>`).join(''));
    }
    if (!way) set(closed, !a || (!a.lead && ['done', 'stopped', 'closed', 'failed'].includes(a.state)) ? 'Finished, so it can\'t get messages'
      : a.state === 'closed' ? `The Claude app stopped this chat. Open it there to wake it. ${appButton(c)}`
      : unheard());
    const draft = draftOf(id);
    if (ta.value !== draft) ta.value = draft;
    const why = unsent.get(id) ?? '', line = $('.sayerr', root);
    if (line.textContent !== why) line.textContent = why;
    if (!way) return;
    ta.placeholder = `Message ${a.label || String(a.name).split(' ')[0]}`;
    $('.model', root).textContent = [a.model_name, a.effort].filter(Boolean).join(', ');
    $('.hint', root).textContent = a.asks || waiting(a) && !a.offer ? 'Arrives after you answer above'
      : {step: 'Arrives at its next step', wake: 'Sending wakes this chat', start: 'Sending starts this chat again, outside the Claude app', turn: 'Arrives when this chat next runs'}[way] ?? '';
    const names = picturesOf(id), busy = coming.get(id) ?? 0, pinned = $('.attached', root);
    pinned.hidden = !names.length && !busy;
    set(pinned, names.map((p, i) => `<li><img src="${esc(pictureAt(p))}" alt="Picture ${i + 1}"><button type="button" class="unpin" data-name="${esc(p)}" aria-label="Remove picture ${i + 1}" title="Remove">${icon('close')}</button></li>`).join('') + '<li class="coming"><i class="pulse"></i><span class="sr">Adding a picture</span></li>'.repeat(busy));
    const nothing = !ta.value.trim() && !names.length;
    const stopping = ['working', 'thinking', 'waiting'].includes(a.state) && !a.stop && nothing && !busy;
    $('.stop', root).hidden = !stopping;
    $('.send', root).hidden = stopping;
    $('.send', root).disabled = nothing || busy > 0;
    const count = $('.count', root);
    count.hidden = ta.value.length < MAX - 500;
    count.textContent = `${ta.value.length.toLocaleString('en')} / ${MAX.toLocaleString('en')}`;
    grow();
  }
  function grow() {
    if (ta._for === `${ta.value}\n${ta.clientWidth}`) return;
    ta.style.height = 'auto';
    if (!ta.scrollHeight) return;
    ta.style.height = `${ta.scrollHeight}px`;
    ta._for = `${ta.value}\n${ta.clientWidth}`;
  }

  function paintJump() {
    const v = view(), away = shown() && gap() > 80;
    if (!away) v.fresh = false;
    jump.hidden = !away;
    $('i', jump).hidden = !v.fresh;
  }

  // An open ask is brought fully into view; if it is taller than the view, its top wins.
  function showAsk() {
    const node = known && waiting(known.a) && view().ask;
    if (!node) return;
    const box = log.getBoundingClientRect();
    const over = node.getBoundingClientRect().bottom - box.bottom + 12;
    if (over > 0) log.scrollTop += over;
    const above = node.getBoundingClientRect().top - box.top - 12;
    if (above < 0) log.scrollTop += above;
  }

  // The first few items on screen and where they are, so older ones can arrive above without moving the page.
  function mark() {
    const rows = view().box.children, top = log.getBoundingClientRect().top;
    let lo = 0, hi = rows.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      rows[mid].getBoundingClientRect().bottom <= top ? lo = mid + 1 : hi = mid;
    }
    return [0, 1, 2].map(i => rows[lo + i]).filter(Boolean).map(node => [node, node.getBoundingClientRect().top]);
  }

  // First visit: the end. Later visits: where you left it.
  function place() {
    const v = view();
    if (!v || !shown()) return;
    wasShown = true;
    fold();
    const p = places.get(id);
    if (!p || p.stick) { toBottom(); showAsk(); }
    else log.scrollTop = p.top;
    v.placed = thread(id).ready;
    if (v.placed) remember();
    paintJump();
  }

  function update() {
    if (!id) return;
    look();
    const t = thread(id), v = view();
    const following = shown() && gap() <= 80, marks = shown() && !following && v.placed ? mark() : [];
    const had = v.ask;
    const added = updateItems(t);
    updateComposer();
    if (!shown()) return;
    if (!v.placed) return place();
    if (following) {
      toBottom();
      if (v.ask && v.ask !== had) showAsk();
    } else {
      const found = marks.find(([node]) => node.isConnected);
      if (found) log.scrollTop += found[0].getBoundingClientRect().top - found[1];
      if (added) v.fresh = true;
    }
    remember();
    paintJump();
  }

  function earlier() {
    const key = id, t = thread(key);
    if (!t.more || t.loading || loading.has(key)) return;
    loading.add(key);
    Promise.resolve(older(key)).finally(() => { loading.delete(key); repaint(key); });
  }

  function submit() {
    const text = ta.value.trim(), key = id, names = picturesOf(key);
    if (!text && !names.length || coming.get(key) || !known?.a.way) return;
    keep(key, '');
    keepPictures(key, []);
    send(key, text, names, () => {
      const typed = draftOf(key);
      keep(key, typed ? `${text}\n${typed}` : text);
      keepPictures(key, [...names, ...picturesOf(key)].slice(0, PICTURES));
    });
  }
  // Also what a button above the message box does. That leaves the draft alone, and the button is still there if it fails.
  function send(key, text, names = [], back) {
    met.set(key, known.a.offer?.after);
    unsent.delete(key);
    places.set(key, {stick: true, top: 0});
    toBottom();
    say(key, text, names).catch(() => LOST).then(why => {
      if (!why) return;
      back?.();
      met.delete(key);
      unsent.set(key, why);
      repaint(key);
    });
    repaint(key);
    toBottom();
    paintJump();
    ta.focus();
  }

  // Every picture of the chat, in order. A work row's thumbnails stand for the copies inside its opened calls.
  function show(button) {
    pics = [...view().node.querySelectorAll('.pic')].filter(p => !p.closest('.cbody'));
    let thumb = button;
    const call = button.closest('.cbody')?.parentElement;
    if (call) {
      const work = call.closest('.item'), calls = [...work.querySelectorAll('.crow')];
      const before = calls.slice(0, calls.indexOf(call)).reduce((sum, r) => sum + (r._call.images?.length ?? 0), 0);
      thumb = $('.strip', work).children[before + [...call.querySelectorAll('.shots > *')].indexOf(button)];
    }
    if (!pics.includes(thumb)) return;
    if (!viewer) makeViewer();
    opener = button;
    owner = api;
    viewer.classList.toggle('one', pics.length < 2);
    viewer.showModal();
    turn(pics.indexOf(thumb));
  }

  const toggle = (key, open) => { openSet(id)[open ? 'add' : 'delete'](key); folded++; };

  on(root, 'click', e => {
    const b = e.target.closest('button');
    const linked = e.target.closest('.md-file');
    if (linked) return void openFile(id, linked.dataset.file);
    if (!b) { if (e.target.closest('.composer')) ta.focus(); return; }
    const node = b.closest('.item'), item = node?._item;
    if (b.matches('[data-choice], .sendans')) {
      if (!item || replies.get(item.ask)?.busy) return;
      const value = b.dataset.choice ? {allow: b.dataset.choice === 'allow'} : {answers: Object.fromEntries(answersOf(node))};
      if (value.answers && !Object.values(value.answers).every(Boolean)) return;
      node.focus({preventScroll: true});
      reply(id, item.ask, value);
    } else if (b.matches('.sum, button.chead')) {
      const open = b.getAttribute('aria-expanded') !== 'true', stick = gap() <= 80;
      if (b.matches('.sum')) {
        toggle(`w${item.id}`, open);
        // calls with pictures open along with their row, taking over from the thumbnails
        if (open) for (const c of item.calls) if (c.images?.length) toggle(`c${c.id}`, true);
      } else toggle(`c${b.parentElement._call.id}`, open);
      updateWork(node, item, openSet(id));
      places.set(id, {stick: stick && gap() <= 80, top: log.scrollTop});
      paintJump();
      repaint(id);
    } else if (b.matches('.bmore')) {
      toggle(`b${node.dataset.item}`, !node.classList.contains('all'));
      fold();
      remember();
      repaint(id);
    } else if (b.matches('.jump')) { toBottom(); remember(); paintJump(); log.focus({preventScroll: true}); }
    else if (b.matches('.older')) earlier();
    else if (b.matches('.retry')) {  // following afresh asks again
      unfollow?.();
      unfollow = follow(id, update);
      update();
    } else if (b.matches('[data-pic]')) show(b);
    else if (b.dataset.reply) send(id, b.dataset.reply);
    else if (b.matches('.unpin')) { keepPictures(id, picturesOf(id).filter(p => p !== b.dataset.name)); ta.focus(); repaint(id); }
    else if (b.matches('.send')) submit();
    else if (b.matches('.stop') && known) askStop(e, known.a, known.c, () => ta.focus());
  });

  const weigh = e => {
    const field = e.target.closest('fieldset'), node = field?.closest('.item'), item = node?._item;
    if (!item) return;
    const other = $('[data-other]', field), typed = $('input[type=text]', field);
    if (e.target === typed) other.checked = !!typed.value.trim();
    else if (e.target === other && other.checked) typed.focus();
    choices.set(item.ask, [...node.querySelectorAll('fieldset')].map(readQuestion));
    repaint(id);
  };
  on(log, 'input', weigh);
  on(log, 'change', weigh);
  on(log, 'keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.md-file')) return void openFile(id, e.target.dataset.file);
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !e.target.matches('.opt input[type=text]')) return;
    e.preventDefault();
    $('.sendans', e.target.closest('.item')).click();
  });
  on(ta, 'input', () => { keep(id, ta.value); unsent.delete(id); repaint(id); });
  const images = data => [...data?.files ?? []].filter(f => f.type.startsWith('image/'));
  on(root, 'paste', e => {
    const some = images(e.clipboardData);
    const text = type => e.clipboardData.getData(type);
    if (!some.length || !known?.a.way || text('text/plain') && text('text/html')) return;  // cells copied from a spreadsheet bring a picture of themselves too
    e.preventDefault();
    attach(id, some);
  });
  on(root, 'dragover', e => { if (known?.a.way && e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  on(root, 'drop', e => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();  // or the browser would leave the office for the file
    const some = images(e.dataTransfer);
    if (some.length && known?.a.way) attach(id, some); else toast('Only pictures can be added');
    ta.focus();
  });
  on(ta, 'keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    submit();
  });
  on(log, 'scroll', () => {
    if (!shown() || !wasShown) return;
    // Still at the old spot with more below means the page grew (a picture arrived), not that you scrolled away.
    const p = places.get(id);
    if (view().placed && !(p?.stick && log.scrollTop >= p.top && gap() > 80)) remember();
    paintJump();
    if (log.scrollTop < 400 && view().placed) earlier();
  });
  // A picture of unknown size grows the page when it arrives: stay at the end if we were there.
  on(log, 'load', () => {
    if (!shown()) return;
    if (places.get(id)?.stick) { toBottom(); showAsk(); }
    paintJump();
  }, {capture: true});

  // Coming on screen puts the chat back where it was; a change of size keeps the end in view.
  const resize = new ResizeObserver(() => {
    if (!id) return;
    if (!shown()) { wasShown = false; return; }
    if (!wasShown) { grow(); armAll(view()); return place(); }
    grow();
    fold();
    if (places.get(id)?.stick) { toBottom(); showAsk(); }
    paintJump();
  });
  resize.observe(log);

  const api = {
    get id() { return id; },
    update,
    show(next) {
      if (next === id) return update();
      if (id) {
        unfollow?.();
        view().node.hidden = true;
        armAll(view());
      }
      id = next;
      wasShown = false;
      ta._for = null;
      const mine = views.get(id) ?? makeView();
      views.delete(id);
      views.set(id, mine);  // the latest one last
      for (const [key, old] of views) {  // only the last few chats stay built
        if (views.size <= KEPT) break;
        for (const acts of old.node.querySelectorAll('.acts')) cancel(acts._t), guard.unobserve(acts);
        old.node.remove();
        views.delete(key);
      }
      view().node.hidden = false;
      unfollow = follow(id, update);
      look();
      updateItems(thread(id));
      updateComposer();
      place();
    },
    focus() {
      ($('.composer', root).hidden ? log : ta).focus({preventScroll: true});
    },
    destroy() {
      remember();
      if (owner === api) viewer.close();
      panes.delete(api);
      unfollow?.();
      abort.abort();
      guard.disconnect();
      resize.disconnect();
      for (const t of timers) clearTimeout(t);
      timers.clear();
      views.clear();
      root.replaceChildren();
      root.classList.remove('pane', 'compact');
    },
  };
  panes.add(api);
  api.show(first);
  return api;
}

// The Chat view: every chat in a list, grouped by repo and then building, the one that's open, and what goes with it.
import {$, SAY, appLink, called, esc, live, load, present, steps, sync} from './common.js';
import {face} from './cast.js';
import {families} from './families.js';
import {icon} from './icons.js';
import {archivable} from './controls.js';
import {openMenu} from './menu.js';
import {createPane} from './pane.js';
import {follow, thread, who} from './talk.js';
import * as windows from './windows.js';
import {badge} from './stage.js';

let cur = null;  // the agent whose chat is open
let pane = null, unfollow = null, followed = null, go = null;
let side = JSON.parse(localStorage.getItem('chat-side') ?? String(innerWidth >= 1280));
const folded = new Set();  // repos shut in the list

const find = id => {
  for (const c of live.chats) for (const a of c.agents) if (a.id === id) return {a, c};
  return null;
};
const waits = a => a.state === 'needs' || a.asks > 0;
const needing = () => live.chats.flatMap(c => c.state === 'closed' ? [] : c.agents.filter(waits));
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const current = () => cur;
export function show(id) {
  if (id) cur = id;
  const x = cur && find(cur);
  if (x) folded.delete(x.c.home.key);
}
const open = id => { location.hash = `chat/${id}`; };

// Repos and buildings keep their places, so nothing jumps around when a chat changes state.
function repos() {
  const all = new Map();
  for (const fam of families(live.chats)) {
    const {home} = fam[0][0];
    if (!all.has(home.key)) all.set(home.key, {...home, buildings: []});
    all.get(home.key).buildings.push(fam);
  }
  for (const r of all.values()) r.buildings.sort((p, q) => p[0][0].id < q[0][0].id ? -1 : 1);
  return [...all.values()].sort((p, q) => p.key < q.key ? -1 : 1);
}

function row(a, c, deep) {
  const red = c.state !== 'closed' && waits(a);
  const state = c.state === 'closed' ? 'closed' : red ? 'needs' : a.state;  // no words for it on the row, just the dot
  return [`c:${a.id}`, `<button class="chatrow${c.state === 'closed' ? ' shut' : ''}${a.lead ? deep ? ' kid' : '' : ' sub'}" data-chat="${esc(c.id)}" data-agent="${esc(a.id)}" title="${esc(`${called(a)}, ${SAY[state]}`)}"${
    a.id === cur ? ' aria-current="true"' : ''}>${badge(c.state === 'closed' ? {...a, state: 'closed'} : a)}${face(a)}<span class="cr-who"><b>${esc(called(a))}</b></span></button>`];
}

function drawList() {
  const rows = [], here = find(cur)?.c.id;
  for (const repo of repos()) {
    const chats = repo.buildings.flat().map(([c]) => c), red = chats.filter(c => c.state !== 'closed').flatMap(c => c.agents.filter(waits)).length, shut = folded.has(repo.key);
    rows.push([`r:${repo.key}`, `<h2><button class="cr-repo" data-repo="${esc(repo.key)}" aria-expanded="${!shut}"><span class="chev">${icon('fold')}</span><span class="rname">${esc(repo.repo)}</span>${
      red ? `<span class="badge">${red}<span class="sr"> ${red === 1 ? 'needs' : 'need'} you</span></span>` : `<span class="rcount">${count(chats.length, 'chat')}</span>`}</button></h2>`]);
    if (shut) continue;
    for (const fam of repo.buildings) {
      const root = fam[0][0], inside = fam.some(([c]) => c.id === here);
      rows.push([`b:${root.id}`, `<h3 class="${inside ? 'here' : ''}">${windows.pic('house')}<span>${esc(root.title)}</span></h3>`]);
      // whatever's stopped goes to the end of its building
      for (const [c, deep] of [...fam].sort(([p], [q]) => (p.state === 'closed') - (q.state === 'closed'))) {
        const subs = present(c).filter(a => !a.lead);
        rows.push(row(c.agents[0], c, deep));
        if (inside) {  // subagents only take up room in the building you're in
          rows.push(...c.agents.filter(a => !a.lead && (subs.includes(a) || a.id === cur)).map(a => row(a, c, deep)));
          continue;
        }
        const busy = subs.filter(a => ['working', 'thinking', 'waiting', 'needs'].includes(a.state)).length;
        if (busy) rows.push([`more:${c.id}`, `<button class="morerow" data-chat="${esc(c.id)}" data-chat-to="${esc(c.agents[0].id)}"><i class="pulse"></i>${count(busy, 'subagent')} working</button>`]);
      }
    }
  }
  sync($('chat-list'), rows);
}

function drawHead(a, c) {
  const root = families(live.chats).find(f => f.some(([x]) => x.id === c.id))?.[0][0] ?? c;
  sync($('chat-path'), [
    ['repo', `<button class="crumb" data-city="${esc(c.home.key)}" title="Go to the city">${esc(c.home.repo)}</button>`], ['s1', '<span class="slash" aria-hidden="true">/</span>'],
    ['room', `<button class="crumb" data-room="${esc(root.id)}" title="Go to this building">${esc(root.title)}</button>`], ['s2', '<span class="slash" aria-hidden="true">/</span>'],
    ['now', `<span class="now" title="${esc(a.name)}">${esc(called(a))}</span>`]]);
  const asks = archivable(c);
  $('chat-archive').hidden = !asks;
  $('chat-archive').dataset.archive = asks?.id ?? '';
  const link = appLink(c);
  $('chat-app').hidden = !link;
  if (link) Object.assign($('chat-app'), {href: link}).dataset.open = c.id;
}

const card = c => {
  const a = c.agents[0];
  return `<li><button class="kin" data-chat-to="${esc(a.id)}">${face(a)}<span><b>${esc(a.name)}</b><span>${esc(c.title)}</span></span><em>${esc(SAY[c.state] ?? '')}</em></button></li>`;
};
function drawSide() {
  const x = find(cur);
  $('chat-side').hidden = !side || !x;
  $('chat-side-button').setAttribute('aria-pressed', side);
  if (!side || !x) return;
  const {a, c} = x, w = a.where, files = live.detail.get(a.id)?.files ?? [];
  const up = c.from && live.chats.find(k => k.id === c.from.id), kids = live.chats.filter(k => k.from?.id === c.id);
  const mine = thread(a.id).items.filter(i => i.kind === 'user');
  const part = (key, title, body) => [key, `<section><h2>${title}</h2>${body}</section>`];
  sync($('chat-side'), [
    ...w?.branch ? [['branch', `<p class="branch" title="${esc(w.path)}">Branch ${esc(w.branch)}</p>`]] : [],
    ...a.steps.length ? [part('steps', 'Steps', steps(a))] : [],
    ...files.length ? [part('files', 'Files changed', `<ul>${files.map(f => `<li class="changed-row" title="${esc(`${f.dir}/${f.name}`)}"><span>${esc(f.name)}</span><em>${esc(f.dir)}</em></li>`).join('')}</ul>`)] : [],
    ...up ? [part('kin', 'Started from', `<ul>${card(up)}</ul>`)] : kids.length ? [part('kin', 'Chats started here', `<ul>${kids.map(card).join('')}</ul>`)] : [],
    ...mine.length ? [part('mine', 'Your messages', `<ul>${mine.map(i => `<li><button class="mine" data-item="${esc(i.id)}">${esc(i.text.replace(/\s+/g, ' ') || i.images?.[0]?.alt || 'Image')}</button></li>`).join('')}</ul>`)] : [],
  ]);
}

export function draw() {
  if ($('chat').hidden) return;
  if (!find(cur)) {  // nothing chosen yet, or it has left
    const id = (needing()[0] ?? live.chats.find(c => c.state !== 'closed')?.agents[0] ?? live.chats[0]?.agents[0])?.id ?? null;
    cur = id;
    history.replaceState(null, '', id ? `#chat/${id}` : '#chat');
  }
  $('chat-none').hidden = !!cur;
  $('chat-head').hidden = $('chat-pane').hidden = !cur;
  if (cur !== followed) {
    unfollow?.();
    followed = cur;
    unfollow = cur ? follow(cur, drawSide) : null;
    if (cur) load([cur]);  // its changed files
  }
  drawList();
  drawSide();
  if (!cur) return;
  const {a, c} = find(cur);
  drawHead(a, c);
  if (!pane) pane = createPane($('chat-pane'), cur);
  else if (pane.id !== cur) {
    pane.show(cur);
    $('chat-list').querySelector('[aria-current]')?.scrollIntoView({block: 'nearest'});
  }
}

function menu(e) {
  const b = e.target.closest('[data-chat],[data-chat-to]'), x = b && find(b.dataset.agent ?? b.dataset.chatTo);
  if (!x) return;
  e.preventDefault();
  const {a, c} = x, app = appLink(c);
  openMenu(e, called(a), [
    ['Chat', () => open(a.id)],
    // closed chats have no desk for a sidebar to be about
    ...c.state === 'closed' ? [] : [...windows.any() && !windows.has(a.id) ? [['Chat in another window', () => go.office(() => windows.open(a.id, {beside: true}))]] : [],
      ['Sidebar', () => go.office(() => go.visit(c.id, a.id))]],
    ...app ? [['Claude app', () => {
      const link = Object.assign(document.createElement('a'), {href: app, hidden: true});
      link.dataset.open = c.id;
      document.body.append(link);
      link.click();
      link.remove();
    }]] : [],
  ]);
}

// `to` leads into the office: {office(then), visit(chat, agent), room(chat), city(repo)}.
export function start(to) {
  go = to;
  const view = $('chat');
  view.addEventListener('contextmenu', menu);
  view.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.chatTo) return open(d.chatTo);
    if (b.closest('#chat-pane')) return;  // the pane's own
    if (d.agent) open(d.agent);
    else if (d.repo) { folded.delete(d.repo) || folded.add(d.repo); drawList(); }
    else if (d.room) go.office(() => go.room(d.room));
    else if (d.city !== undefined) go.office(() => go.city(d.city));
    else if (d.item) {
      const node = [...$('chat-pane').querySelectorAll('[data-item]')].find(n => n.dataset.item === d.item && n.offsetParent), log = node?.closest('.log');
      if (!node) return;
      log.scrollTop += node.getBoundingClientRect().top - log.getBoundingClientRect().top - 12;
      node.focus({preventScroll: true});
    } else if (b.id === 'chat-side-button') {
      side = !side;
      localStorage.setItem('chat-side', side);
      drawSide();
    }
  });
  // Up and down walk the list, and with Alt they open the next chat from anywhere in the view.
  addEventListener('keydown', e => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step || view.hidden || e.ctrlKey || e.metaKey || e.target.closest?.('.menu,dialog,select,#search')) return;
    const all = [...$('chat-list').querySelectorAll('.chatrow')], on = document.activeElement;
    if (e.altKey && all.length) {
      e.preventDefault();
      const next = all[(all.findIndex(r => r.dataset.agent === cur) + step + all.length) % all.length], held = $('chat-list').contains(on);
      open(next.dataset.agent);
      if (held) next.focus();
    } else if (all.includes(on)) {
      e.preventDefault();
      all[all.indexOf(on) + step]?.focus();
    }
  });
}

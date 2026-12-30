// Search over the canvas: chats, agents' names, repos, branches and tasks. Each kind has its own pixel icon and colour.
import {$, esc, isOpen, job, live, present, sync} from './common.js';
import * as office from './office.js';
import * as windows from './windows.js';

// In the order equal matches are listed: what it's called, and its picture in rows of pixels.
const KINDS = {
  repo: ['Repo', '..###.. .#####. ####### #.#.#.# ####### #.#.#.# ###.###'],
  chat: ['Chat', '.#####. #.....# #.#.#.# #.....# .#####. .##.... .#.....'],
  agent: ['Name', '..###.. .#####. ..###.. ...#... .#####. ####### #.###.#'],
  branch: ['Branch', '##...## ##...## .#...#. .#..#.. .###... ##..... ##.....'],
  task: ['Task', '.....## ....##. #..##.. ####... .##.... ....... #######'],
};
const icon = rows => `<svg viewBox="0 0 7 7" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${
  rows.split(' ').map((row, y) => [...row.matchAll(/#+/g)].map(m => `<path d="M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z"/>`).join('')).join('')}</svg>`;
const MOST = 40;

// Everything that can be gone to, as {kind, key, name, about, who, go}. `who` is whose chat to add, which a repo with several doesn't have.
// A chat that isn't open has only its lead to visit.
function everything() {
  const all = office.repos().map(t => ({kind: 'repo', key: t.key, name: t.repo, about: `${t.chats.length} chat${t.chats.length === 1 ? '' : 's'}`, who: t.chats.length === 1 && t.chats[0].agents[0].id,
    go: () => t.chats.length === 1 ? office.jump(t.chats[0].id) : office.jumpRepo(t.key)}));  // with one chat, that's what you're after
  const branches = new Map();
  for (const c of live.chats) {
    all.push({kind: 'chat', key: c.id, name: c.title, about: c.home.repo, who: c.agents[0].id, go: () => office.jump(c.id)});
    for (const a of isOpen(c) ? present(c) : c.agents.slice(0, 1)) {
      const go = () => office.jump(c.id, a.id), w = a.where;
      all.push({kind: 'agent', key: a.id, name: a.name, about: c.title, who: a.id, go});
      if (!a.lead && a.title) all.push({kind: 'task', key: a.id, name: job(a), about: `${a.name} · ${c.title}`, who: a.id, go});  // a lead's task is the chat's title
      if (w?.branch && !branches.has(`${w.repo}\n${w.branch}`)) branches.set(`${w.repo}\n${w.branch}`, {kind: 'branch', key: `${w.repo}\n${w.branch}`, name: w.branch, about: w.repo, who: a.id, go});
    }
  }
  return [...all, ...branches.values()];
}

// Every word typed has to be in the name. Chats come first, so Enter goes into one. Then a name that starts with what was typed, then one with a word that does.
function find(typed) {
  const words = typed.toLowerCase().split(/\s+/).map(w => w.replace(/\.+$/, '')).filter(Boolean), order = Object.keys(KINDS);
  if (!words.length) return [];
  const score = r => {
    const s = r.name.toLowerCase();
    return !words.every(w => s.includes(w)) ? null : s.startsWith(words[0]) ? 0 : s.split(/[^a-z0-9]+/).some(p => p.startsWith(words[0])) ? 1 : 2;
  };
  return everything().map(r => ({...r, score: score(r)})).filter(r => r.score !== null)
    .sort((p, q) => (q.kind === 'chat') - (p.kind === 'chat') || p.score - q.score || order.indexOf(p.kind) - order.indexOf(q.kind) || p.name.localeCompare(q.name));
}

const box = $('search'), field = $('search-field'), list = $('search-results');
let found = [], at = 0;

function show() {
  const all = find(field.value), on = !!field.value.trim() && box.contains(document.activeElement);
  found = all.slice(0, MOST);
  at = Math.max(0, Math.min(at, found.length - 1));
  list.hidden = !on;
  field.setAttribute('aria-expanded', on);
  field.removeAttribute('aria-activedescendant');
  if (!on) return;
  const more = all.length - found.length;
  sync(list, [...found.map((r, k) => [`${r.kind}:${r.key}`, `<li id="found-${k}" class="s-${r.kind}" role="option" aria-selected="${k === at}">${icon(KINDS[r.kind][1])}<b>${esc(r.name)}</b><em>${KINDS[r.kind][0]}</em><small>${esc(r.about)}</small><span class="does">${r.who ? '<button type="button" tabindex="-1" data-does="add" title="Open the chat here (Enter)">Add</button>' : ''}<button type="button" tabindex="-1" data-does="go" title="Go there (Shift+Enter)">Go to</button></span></li>`]),
    ...found.length ? [] : [['none', '<li class="none" role="presentation">Nothing found</li>']],
    ...more > 0 ? [['more', `<li class="none" role="presentation">and ${more} more, type more to narrow it</li>`]] : [],
    ...found.length ? [['keys', `<li class="none keys" role="presentation">${found[at].who ? '<span><kbd>Enter</kbd> Add chat here</span><span><kbd>Shift+Enter</kbd> Go to it</span>' : '<span><kbd>Enter</kbd> Go to it</span>'}</li>`]] : []]);
  if (found.length) {
    field.setAttribute('aria-activedescendant', `found-${at}`);
    $(`found-${at}`).scrollIntoView({block: 'nearest'});
  }
}

// Adds the chat to what's on screen, or with `there` goes to its room, with its details and chat open.
function take(r, there) {
  if (!r) return;
  field.value = '';
  field.blur();
  box.classList.remove('middle');
  show();
  if (there || !r.who) return r.go();
  windows.shrink();
  windows.open(r.who, {beside: true});
}

field.addEventListener('input', () => { at = 0; show(); });
field.addEventListener('focus', show);
// Once you're done with it, it goes back to its corner.
box.addEventListener('focusout', () => setTimeout(() => {
  if (!box.contains(document.activeElement)) box.classList.remove('middle');
  show();
}));
// Keys typed here are for the search: Escape clears it rather than leaving the room.
field.addEventListener('keydown', e => {
  e.stopPropagation();
  if (finds(e)) e.preventDefault();  // already here, so the browser's own find stays shut
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    at = (at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1);
    show();
  } else if (e.key === 'Enter') {
    e.preventDefault();  // or it goes on to press what gets the focus next, and closes the details just opened
    take(found[at], e.shiftKey);
  }
  else if (e.key === 'Escape') {
    e.preventDefault();
    if (field.value) field.value = '', show();
    else field.blur();
  }
});
list.addEventListener('pointerdown', e => e.preventDefault());  // the field keeps its focus until the click lands
list.addEventListener('click', e => {
  const row = e.target.closest('[role=option]');
  if (row) take(found[[...list.children].indexOf(row)], e.shiftKey || e.target.closest('button')?.dataset.does === 'go');
});
const finds = e => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f';
addEventListener('keydown', e => {
  const middle = finds(e);  // Ctrl+F opens it in the middle of the screen, / where it is
  const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input,textarea,select');
  if (!middle && !slash || $('office').hidden || e.target.closest?.('dialog')) return;
  e.preventDefault();
  box.classList.toggle('middle', middle);
  field.focus();
});

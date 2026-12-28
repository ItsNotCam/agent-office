// The Board: one card per open chat, closed ones folded away below, and "In progress" with everyone who is busy.
import {$, BUSY, LEFT, SAY, bar, brain, esc, files, hot, isOpen, job, live, load, name, nest, openChat, pct, place, rank, report, span, spot, steps, story, sync} from './common.js';
import {face} from './cast.js';

let hovered = null;
const open = new Set();  // folds the reader has open, as "place:agent"
const fold = (key, label, body, hidden = false) => `<details data-fold="${esc(key)}"${open.has(key) ? ' open' : ''}${hidden ? ' hidden' : ''}><summary>${label}</summary>${open.has(key) ? body() : ''}</details>`;
const inRoom = (a, c) => isOpen(c) && !LEFT.has(a.state) && a.state !== 'closed';  // has a desk to go to
const ids = (a, c) => `data-chat="${esc(c.id)}" data-agent="${esc(a.id)}"`;

function cookRow(a, c) {
  const q = pct(a);
  return `<div class="ck ${a.state === 'needs' ? 'at' : a.state === 'failed' ? 'bad' : ''}" ${ids(a, c)}>
    <button class="t">${face(a)}<span>${a.lead ? 'Lead: ' : ''}${esc(a.title)}</span><em${hot(a) ? '' : ` data-since="${a.since}"`}>${hot(a) ? SAY[a.state] : ''}</em></button>
    <div class="p"${q == null ? ' hidden' : ''}>${bar(q ?? 0)}${q ?? 0}%</div>
    <p class="x"><b>${name(a)}</b>: ${esc(a.act)}</p>
    <p class="by">${a.where ? spot(a.where) : ''}${brain(a)}</p>
    <div class="fo">${fold(`steps:${a.id}`, `${a.done} of ${a.steps.length} steps`, () => steps(a), !a.steps.length)}${fold(`log:${a.id}`, 'what happened', () => story(a, 5))}</div>
  </div>`;
}

// Someone at a desk opens in their room. Someone who has left folds open here, with their report. `home` is where most of the group works.
function agentRow(a, c, home) {
  const q = pct(a), key = `row:${a.id}`, took = LEFT.has(a.state) ? `, took ${span(a.last - a.since)}` : '';
  const cells = `${face(a)}<span><span class="nm"><b>${name(a)}</b>${brain(a)}</span><small>${esc(job(a))}${took}</small></span>
    ${LEFT.has(a.state) ? '<span class="ns"></span>' : q == null ? '<small class="ns">No steps listed</small>' : bar(q)}<em class="${hot(a) ? 'hot' : ''}">${SAY[a.state]}</em>${place(a) === place(home) ? '' : spot(a.where)}`;
  if (inRoom(a, c)) return `<button class="br row" ${ids(a, c)}>${cells}</button>`;
  const more = () => `<div class="more">${report(a)}${a.steps.length ? `<h3>Steps</h3>${steps(a)}` : ''}${files(a)}<h3>What happened</h3>${story(a, 30)}</div>`;
  return `<details class="br" ${ids(a, c)} data-fold="${esc(key)}"${open.has(key) ? ' open' : ''}><summary class="row">${cells}</summary>${open.has(key) ? more() : ''}</details>`;
}

export function draw() {
  const here = live.chats.filter(isOpen), shut = live.chats.filter(c => !isOpen(c)).sort((p, q) => q.last - p.last);
  const busy = here.flatMap(c => c.agents.map(a => ({a, c}))).filter(({a}) => a.state in BUSY).sort((p, q) => rank(p.a) - rank(q.a) || p.a.since - q.a.since);
  sync($('cook'), busy.map(({a, c}) => [a.id, cookRow(a, c)]));

  const best = c => Math.min(...c.agents.map(a => BUSY[a.state] ?? (a.state === 'idle' ? 5 : a.state === 'dormant' ? 6 : 9)));
  here.sort((p, q) => (best(p) > 4) - (best(q) > 4) || (best(p) > 4 ? q.last - p.last : p.since - q.since));
  drawCards($('chats'), nest(here));
  drawCards($('shut-chats'), nest(shut));
  $('shut').hidden = !shut.length;
  $('shut').firstElementChild.textContent = `${shut.length} closed chat${shut.length === 1 ? '' : 's'} from the last day`;

  const going = busy.filter(({a}) => !hot(a)).length;
  $('busy').textContent = going ? `${going} active` : 'Nothing running';
  $('none').hidden = here.length > 0;
  light();
}

// The agent whose repo and branch most of these share, the lead's on a tie. They're shown once for the group, and again only on rows that differ.
function home(agents) {
  const count = new Map();
  for (const a of agents) count.set(place(a), (count.get(place(a)) ?? 0) + 1);
  return agents.find(a => count.get(place(a)) === Math.max(...count.values())) ?? {};
}

function drawCards(box, chats) {
  sync(box, chats.map(([c]) => [c.id, '<section class="bc"><h2><span></span><em></em><i></i></h2><p class="from"></p><p class="by"></p><div class="here"></div><details class="fin"><summary><span></span> <span class="by"></span></summary><div class="gone"></div></details></section>']));
  for (const [k, [c, deep]] of chats.entries()) {
    const card = box.children[k];
    card.dataset.deep = Math.min(deep, 3);
    card.classList.toggle('dormant', c.state === 'dormant');
    const lead = c.agents[0], here = c.agents.filter(a => !LEFT.has(a.state)), gone = c.agents.filter(a => LEFT.has(a.state)).reverse();
    const now = home(here), then = home(gone), known = here.some(a => a.where), label = (box, w) => sync(box, w === undefined ? [] : [['spot', spot(w, ' tabindex="0"')]]);
    card.querySelector('h2 span').textContent = deep ? `↳ ${c.title}` : c.title;
    card.querySelector('.from').textContent = c.from && !deep ? `from ${c.from.title}` : '';  // nested, it's plain to see
    card.querySelector('h2 em').textContent = lead.steps.length ? `${lead.done} of ${lead.steps.length} steps` : '';
    sync(card.querySelector('h2 i'), openChat(c) ? [['open', openChat(c)]] : []);
    label(card.querySelector('.by'), known ? now.where : undefined);
    sync(card.querySelector('.here'), here.map(a => [a.id, agentRow(a, c, now)]));
    card.querySelector('.fin').hidden = !gone.length;
    const cut = gone.filter(a => a.state === 'stopped').length, done = gone.length - cut;
    card.querySelector('.fin summary span').textContent = [done && `${done} finished`, cut && `${cut} stopped`].filter(Boolean).join(', ');
    label(card.querySelector('.fin .by'), gone.length && place(then) !== place(now) ? then.where : undefined);
    sync(card.querySelector('.gone'), gone.map(a => [a.id, agentRow(a, c, then)]));
  }
}

const light = () => $('board').querySelectorAll('[data-agent]').forEach(e => e.classList.toggle('hl', e.dataset.agent === hovered));

// Agents whose recent actions or report are on show.
export const wanted = () => new Set([...open].filter(k => /^(log|row):/.test(k)).map(k => k.slice(4)));

export function start(visit) {
  const board = $('board');
  board.addEventListener('toggle', e => {
    const key = e.target.dataset.fold;
    if (!key || !e.target.isConnected || open.has(key) === e.target.open) return;
    e.target.open ? open.add(key) : open.delete(key);
    draw();
    load(wanted());
  }, true);
  for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
    board.addEventListener(on, e => { hovered = e.target.closest('[data-agent]')?.dataset.agent ?? null; light(); });
    board.addEventListener(off, () => { hovered = null; light(); });
  }
  board.addEventListener('click', e => {
    const row = e.target.closest('button')?.closest('[data-agent]');
    if (row) visit(row.dataset.chat, row.dataset.agent);
  });
}

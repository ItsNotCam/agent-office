// Progress reports and summaries: buttons in a room that ask its chat how everything is going, or to sum itself up, and a window with what came back.
import {$, calm, esc, live, name, sync} from './common.js';
import {face} from './cast.js';
import {markdown} from './markdown.js';

let open = null;   // the chat whose reports are in the window
let had = '';      // which of its reports the list below was loaded for
let list = null;   // its reports, oldest first
let trouble = '';  // why the last try to ask didn't work
let asking = '';   // what is being asked for right now: report or summary
let at;            // which answer the window was last scrolled to

const box = $('reports'), log = $('reports-log');
const chat = id => live.chats.find(c => c.id === id);
const when = at => {
  const d = new Date(at), time = d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], {month: 'short', day: 'numeric'})}, ${time}`;
};
const stamp = at => `<time datetime="${new Date(at).toISOString()}">${esc(when(at))}</time>`;

const SAY = {
  sending: 'Passing the question on',
  asked: 'Asked. The chat answers once it\'s between steps.',
  partial: 'First answer. It updates as the others reply.',
};
function status(r) {
  if (r.state === 'failed') return `<p class="rp-state bad">${esc(r.why || 'That didn\'t work. Try again.')}</p>`;
  if (r.late) return `<p class="rp-state">${r.state === 'partial' ? 'Not everyone has answered.' : 'No answer yet. The chat may be in the middle of something long.'}</p>`;
  return SAY[r.state] ? `<p class="rp-state on" role="status">${SAY[r.state]}</p>` : '';
}

async function fill(c) {
  const key = JSON.stringify([c.id, c.asks]);
  if (key === had) return;
  had = key;
  try {
    const r = await fetch(`/api/reports?id=${encodeURIComponent(c.id)}`);
    if (!r.ok) throw r;
    const got = await r.json();
    if (open !== c.id || had !== key) return;
    list = got;
    paint(c);
  } catch { if (had === key) had = ''; }  // the next update tries again
}

function paint(c) {
  const a = c.agents[0], r = list?.at(-1), top = r && `${r.n} ${!!r.body}`;
  sync(log, list === null ? [['wait', '<p class="rp-state">Loading</p>']] : [
    ...list.flatMap(r => [
      [`q${r.n}`, `<div class="rp-ask"><p>${r.kind === 'summary' ? 'Summary' : 'Progress report'}, please</p>${stamp(r.at)}</div>`],
      [`a${r.n}`, `<div class="rp-say">${r.body ? `<div class="rp-who">${face(a)}<b>${name(a)}</b>${stamp(r.got)}</div><div class="report">${markdown(r.body)}</div>` : ''}${status(r)}</div>`]]),
    ...list.length || trouble ? [] : [['none', '<p class="rp-state">No reports yet.</p>']],
    ...trouble ? [['trouble', `<p class="rp-state bad" role="alert">${esc(trouble)}</p>`]] : []]);
  if (trouble) log.scrollTop = log.scrollHeight;
  else if (r && top !== at) log.scrollTop = log.querySelector(`[data-key="q${r.n}"]`).offsetTop - 14;  // the latest, from its start. Updates to it leave the scrolling to you
  at = top;
}

function show(id) {
  if (open !== id) [had, list, trouble, at] = ['', null, '', undefined];
  const fresh = box.hidden;
  open = id;
  box.hidden = !id;
  if (id && fresh && !calm()) box.animate([{opacity: 0, transform: 'translateY(14px)'}, {opacity: 1, transform: 'none'}], {duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)'});
  live.draw();
}

async function ask(id, kind) {
  if (asking) return;
  asking = kind;
  trouble = '';
  show(id);
  let why = 'Couldn\'t connect. Try again.';
  try {
    const r = await fetch(`/api/${kind}`, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id})});
    why = r.ok ? '' : (await r.json().catch(() => ({}))).error || 'That didn\'t work. Try again.';
  } catch { /* said above */ }
  asking = '';
  if (open === id) trouble = why;
  live.draw();
  if (why && open === id && chat(id)) paint(chat(id));
}

// Called on every update, with the room we're in, if any.
export function draw(room) {
  const c = room || null, now = c?.asks, busy = asking || (now?.open ? now.kind : '');
  if (open && open !== c?.id) {  // the window belongs to its room
    open = null;
    box.hidden = true;
  }
  $('ask').hidden = !c;
  $('asked').hidden = !c || !now || !!busy;  // meanwhile the button that was pressed shows the window
  $('sum').hidden = !c;
  if (!c) return;
  for (const [id, kind, idle, active, does] of [['ask', 'report', 'Progress report', 'Getting report', 'Asks this chat and everyone working for it how it\'s going'],
    ['sum', 'summary', 'Summary', 'Getting summary', 'Asks this chat for its goal, what\'s done, where it stopped and what\'s next']]) {
    const b = $(id), on = busy === kind;
    b.textContent = on ? active : idle;
    b.classList.toggle('busy', on);
    b.disabled = busy ? !on : !c.reach;  // a chat is asked for one thing at a time
    b.title = c.reach ? does : 'This chat can\'t be reached right now';
  }
  if (now) $('asked').textContent = `Last: ${when(now.got ?? now.at)}`;
  $('asked').setAttribute('aria-expanded', open === c.id);
  if (!open) return;
  $('reports-title').textContent = c.title;
  if (list === null) paint(c);
  fill(c);
}

const close = () => {
  const inside = box.contains(document.activeElement);
  show(null);
  if (inside) $($('ask').disabled ? 'sum' : 'ask').focus();
};
for (const [id, kind] of [['ask', 'report'], ['sum', 'summary']]) $(id).onclick = () => {
  const c = chat(sessionStorage.getItem('room'));
  if (c) c.asks?.open ? show(c.id) : ask(c.id, kind);  // while one is on its way, it only shows it
};
$('asked').onclick = () => open ? close() : show(sessionStorage.getItem('room'));
$('reports-close').onclick = close;
addEventListener('keydown', e => {  // before the office hears it, which would leave the room
  if (e.key !== 'Escape' || !open || document.querySelector('dialog[open]')) return;
  e.stopImmediatePropagation();
  close();
}, true);

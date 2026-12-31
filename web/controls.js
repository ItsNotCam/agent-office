// The details panel's controls: a note to an agent, stopping it or dismissing one that failed, and what to say when neither can be used.
// Also the buttons that archive a chat, or take it or a whole repo out of the office. All but the note are confirmed first.
import {$, LEFT, esc, live} from './common.js';

let paired = null;  // null until the office has said
const allowed = () => live.local || paired;  // this computer needs no pairing
let asking = null;  // what the open dialog is about: {id, what: 'stop', 'dismiss', 'leave' or 'leave-repo'}
// Why a chat that's open can't be messaged: the office hasn't heard from its hooks
export const unheard = () => 'To message this chat from here, send it one message in the Claude app first.'
  + (live.hooks ? '' : ' If this stays, run <code>~/.local/share/agent-office/office hooks on</code> once: it covers every project.');
const drafts = new Map(), sending = new Set(), stopping = new Set(), failed = new Map();

async function me() {
  try {
    const r = await fetch('/api/me');
    if (!r.ok) return;
    const {paired: is, local, hooks} = await r.json();
    if (is === paired && local === live.local && hooks === live.hooks) return;
    paired = is;
    live.local = local;
    live.hooks = hooks;
    live.draw();
  } catch { /* coming back to the page asks again */ }
}
me();
addEventListener('focus', me);  // it may have been paired in another tab

async function post(path, body, id) {
  failed.delete(id);
  let why = 'Couldn\'t connect. Try again.';
  try {
    const r = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify(body)});
    if (r.ok) return true;
    const {error} = await r.json().catch(() => ({}));
    if (r.status === 403 && error === 'pair') return paired = false;  // the panel says how to pair
    why = error || 'That didn\'t work. Try again.';
  } catch { /* said above */ }
  failed.set(id, why);
  return false;
}

const only = (id, text) => [[`ctl:${id}`, `<p class="ctl-line">${text}</p>`]];

// Rows for the panel's sync(). The text box has a row of its own that never changes shape, so typing survives redraws.
export function controls(a, c) {
  if (asking && !asking.what.startsWith('leave') && (asking.id !== a.id || !may(a, asking.what))) dialog.close();
  return [...dismissal(a), ...steering(a, c)];
}

const gone = a => LEFT.has(a.state) || a.state === 'closed';
const may = (a, what) => what === 'archive' ? a.lead && a.can : what === 'leave' ? a.lead : what === 'dismiss' ? !a.lead && a.state === 'failed' : a.can && !a.stop && !gone(a);

// A helper that failed keeps its desk until it's dismissed. That only tidies the page.
function dismissal(a) {
  if (!may(a, 'dismiss') || !allowed()) return [];
  const busy = sending.has(a.id), why = failed.get(a.id);
  return [[`dismiss:${a.id}`, `<div class="ctl-dismiss"><button data-dismiss="${esc(a.id)}"${busy ? ' disabled' : ''}>${busy ? 'Dismissing' : 'Dismiss'}</button><p>Clears its desk. Its log stays on the Board.</p>${
    why ? `<p class="ctl-bad" role="alert">${esc(why)}</p>` : ''}</div>`]];
}

// The lead to ask when a chat can be archived, or null. Only the chat itself can, with the Claude app's own tool, so it
// takes an app's chat that's running and listens.
export const archivable = c => c?.app && c.agents[0].can && allowed() ? c.agents[0] : null;
const ARCHIVE = 'Archive this chat in the Claude app: I pressed Archive on it in Agent Office. Call the archive_session tool with session_id "self", and do nothing else.';

// A button's attributes when it takes a repo out, {key, repo, chats}, or null when that can't be done: chats elsewhere have no repo.
const REPO = 'leave repo';
export const leaveRepo = t => t.key === 'elsewhere' || !allowed() ? null
  : `data-leave-repo="${esc(t.key)}" data-repo="${esc(t.repo)}" data-many="${t.chats.length}" title="Takes this repo out of the office. Its chats keep running." aria-label="${esc(`Take ${t.repo} out of the office`)}"${sending.has(REPO) ? ' disabled' : ''}`;

// Forgets why a repo couldn't leave, once that's no longer on show.
export const settled = () => failed.delete(REPO);

// The button in the corner of a room, or of the city of `t`. Like dismissing, leaving only tidies the page.
export function leaving(c, t) {
  const a = c?.agents[0], can = t ? !!leaveRepo(t) : !!a && may(a, 'leave') && !!allowed(), key = c ? `leave ${c.id}` : REPO, busy = sending.has(key), why = (can || !c) && failed.get(key);
  if (asking?.what === 'leave' && (!can || asking.id !== a?.id)) dialog.close();
  $('leave').hidden = !can;
  $('leave-why').hidden = !why;
  $('leave-why').textContent = why || '';
  if (!can) return;
  for (const k of ['leave', 'leaveRepo']) delete $('leave').dataset[k];
  Object.assign($('leave').dataset, t ? {leaveRepo: t.key, repo: t.repo, many: t.chats.length} : {leave: a.id});
  $('leave').title = `Takes this ${t ? 'repo' : 'chat'} out of the office. ${t ? 'Its chats keep' : 'The chat keeps'} running.`;
  $('leave').disabled = busy;
  $('leave').lastElementChild.textContent = busy ? 'LEAVING' : 'LEAVE';
}

async function leave(path, id, key) {
  if (sending.has(key)) return;
  sending.add(key);
  live.draw();
  await post(path, {id}, key);
  sending.delete(key);
  live.draw();
}

async function dismiss(id) {
  if (sending.has(id)) return;
  sending.add(id);
  live.draw();
  await post('/api/dismiss', {id}, id);
  sending.delete(id);
  live.draw();
}

function steering(a, c) {
  if (gone(a) || a.asleep || a.way === 'start') return [];  // with no program there's nothing to steer, and its chat window can start it again
  if (!a.can && a.state === 'failed' && !a.lead) return [];  // it has ended, so there's nothing to steer
  if (!a.can) return only(a.id, unheard());
  if (paired === null) return [];
  if (!allowed()) return only(a.id, 'To use controls here, run <code>bin/office pair</code> in the agent-office folder and open the link it prints.');
  const id = esc(a.id), busy = sending.has(a.id);
  const when = ['idle', 'dormant', 'failed'].includes(a.state) ? 'Arrives when you next message that chat' : 'Arrives at its next step';
  const state = {waiting: 'Waiting to be delivered', delivered: 'Delivered'}[a.note];
  const stop = a.stop === 'refused' ? 'Stopped, writing its report' : a.stop === 'asked' || stopping.has(a.id) ? 'Stopping' : '';
  return [
    [`note:${a.id}`, `<div class="ctl-note"><textarea data-note="${id}" rows="3" maxlength="2000" aria-label="${esc(`Note to ${a.name}`)}" placeholder="Write a note">\n${
      esc(drafts.get(a.id))}</textarea><button data-send="${id}"${busy ? ' disabled' : ''}>${busy ? 'Sending' : 'Send'}</button></div>`],
    [`sent:${a.id}`, `<div class="ctl-sent"><p>${when}</p>${state ? `<p role="status"><b>${state}</b></p>` : ''}${
      failed.has(a.id) ? `<p class="ctl-bad" role="alert">${esc(failed.get(a.id))}</p>` : ''}</div>`],
    [`stop:${a.id}`, stop ? `<p class="ctl-line" role="status"><b>${stop}</b></p>` : `<div class="ctl-stop"><button data-stop="${id}">Stop</button></div>`],
  ];
}

const find = id => live.chats.flatMap(c => c.agents.map(a => ({a, c}))).find(x => x.a.id === id);

async function send(id) {
  const text = drafts.get(id) ?? '';
  if (!text.trim() || sending.has(id)) return;
  sending.add(id);
  live.draw();
  const ok = await post('/api/note', {id, text}, id);
  sending.delete(id);
  if (ok && drafts.get(id) === text) {  // anything typed since stays
    drafts.delete(id);
    const box = document.querySelector(`textarea[data-note="${CSS.escape(id)}"]`);
    if (box) box.value = '';
  }
  live.draw();
}

const dialog = document.body.appendChild(document.createElement('dialog'));
dialog.className = 'ctl-ask';
dialog.setAttribute('aria-labelledby', 'ctl-title');
dialog.setAttribute('aria-describedby', 'ctl-what');
dialog.addEventListener('close', () => { if (!dialog.open) asking = null; });
dialog.addEventListener('keydown', e => e.stopPropagation());  // Escape closes this, not the panel behind it

function ask(id, what) {
  const {a, c} = find(id) ?? {};
  if (!a) return;
  asking = {id, what};
  const [verb, will, title] = what === 'archive' ? ['Archive', `It will be asked to archive itself in the Claude app, which uses some of your Claude usage.${a.way === 'turn' ? ' It gets that when you next message it in the app.' : ''} Claude may ask you to allow it. Chats started from it may be archived with it.`, 'Archive this chat']
    : what === 'leave' ? ['Leave', 'The chat keeps running, but it and its subagents no longer show here. Chats started from it leave too, unless you added them yourself. To bring it back, send /office join in that chat.', 'Are you sure you want to take this chat out of the office']
    : what === 'dismiss' ? ['Dismiss', 'It leaves its desk, and can\'t be put back. Its log stays on the Board.']
    : ['Stop', `It will be told to stop and report what it finished. A command that's already running finishes first.${a.lead ? ' Its subagents keep running.' : ''}`];
  const does = `${verb} ${a.name}`;
  show(title ?? does, a.lead ? c.title : a.title, will, title ? verb : does);
}
function askRepo({leaveRepo: id, repo, many}) {
  asking = {id, what: 'leave-repo'};
  show('Are you sure you want to take this repo out of the office', `${repo}, ${many} chat${many === '1' ? '' : 's'}`,
    'Its chats keep running, but its city and everyone in it no longer show here. New chats in this repo stay out too. To bring it back, send /office cover this repo in any chat there.', 'Leave');
}
function show(title, task, will, yes) {
  dialog.innerHTML = `<h2 id="ctl-title">${esc(title)}?</h2><p class="ctl-task">${esc(task)}</p>
    <p id="ctl-what">${will}</p>
    <div><button data-keep autofocus>Cancel</button><button data-yes>${esc(yes)}</button></div>`;
  dialog.showModal();
}

async function confirmed() {
  const {id, what} = asking ?? {};
  dialog.close();
  // Only if the page still shows who or what was asked about, and it can still be done.
  const there = id && document.querySelector(`[data-${what}="${CSS.escape(id)}"]`)?.offsetParent;
  if (there && what === 'leave-repo') return leave('/api/leave-repo', id, REPO);
  const {a, c} = there && find(id) || {};
  if (!a || !may(a, what)) return;
  if (what === 'dismiss') return dismiss(id);
  if (what === 'archive') {
    if (!await post('/api/note', {id, text: ARCHIVE}, id)) alert(failed.get(id) ?? 'Pair this browser first.');
    return live.draw();
  }
  if (what === 'leave') return leave('/api/leave', c.id, `leave ${c.id}`);
  stopping.add(id);
  live.draw();
  await post('/api/stop', {id}, id);
  stopping.delete(id);
  live.draw();
}

addEventListener('input', e => { if (e.target.dataset?.note) drafts.set(e.target.dataset.note, e.target.value); });
addEventListener('keydown', e => {
  const id = e.target.dataset?.note;
  if (!id || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.repeat) return;
  e.preventDefault();
  send(id);
});
addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.send) send(b.dataset.send);
  else if (b.dataset.dismiss) ask(b.dataset.dismiss, 'dismiss');
  else if (b.dataset.leaveRepo) askRepo(b.dataset);
  else if (b.dataset.archive) ask(b.dataset.archive, 'archive');
  else if (b.dataset.leave) ask(b.dataset.leave, 'leave');
  else if (b.dataset.stop) ask(b.dataset.stop, 'stop');
  else if (dialog.contains(b)) b.hasAttribute('data-yes') ? confirmed() : dialog.close();
});

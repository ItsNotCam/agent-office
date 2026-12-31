// The page itself: the live feed, the header, and switching between the Office and the Board.
import {$, appLink, calm, isOpen, live, load, present} from './common.js';
import * as board from './board.js';
import {warm} from './cast.js';
import * as chatView from './chats.js';
import {up} from './datacenter.js';
import * as office from './office.js';
import {updatePanes} from './pane.js';
import * as reports from './reports.js';
import './settings.js';
import * as windows from './windows.js';

const linked = () => /^#chat(\/|$)/.test(location.hash) && decodeURIComponent(location.hash.slice(6));  // false, or the chat an address asks for
let view = localStorage.getItem('view') ?? (matchMedia('(max-width:640px)').matches ? 'board' : 'office');
if (linked() !== false) view = 'chat', chatView.show(linked());

const waiting = () => live.chats.filter(isOpen).flatMap(c => c.agents.filter(a => a.state === 'needs').map(a => ({a, c}))).sort((p, q) => p.a.since - q.a.since);

function draw() {
  if (!live.ver) return;  // nothing has arrived yet
  const room = view === 'office' && office.room(), center = view === 'office' && office.inCenter(), place = view === 'office' && office.place(), need = waiting().length;
  const chats = place?.chats ?? live.chats.filter(isOpen), here = (room ? [room] : chats).flatMap(present).length;
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  $('title').textContent = room ? room.title : center ? 'Data center' : place?.repo ?? 'Agent Office';
  const link = room && appLink(room);
  $('open').hidden = !link;
  if (link) Object.assign($('open'), {href: link}).dataset.open = room.id;
  const into = view === 'office' && live.local ? office.newChatIn() : null;  // the Claude app is on the office's own computer
  $('new').hidden = !into;
  $('new').dataset.city = into ?? '';
  $('new').title = `New chat in ${into === 'elsewhere' ? 'Elsewhere' : place?.repo}, in the Claude app`;
  $('count').textContent = center ? up() : (place?.cities ? `${count(place.cities, 'repo')}, ` : '') + (room ? '' : `${count(chats.length, 'chat')}, `) + count(here, 'agent');
  $('from').hidden = !room?.from;
  $('from').textContent = room?.from ? `from ${room.from.title}` : '';
  reports.draw(room);
  $('need').hidden = !need;
  $('need').textContent = `${need} need${need === 1 ? 's' : ''} you`;
  document.title = need ? `(${need}) Agent Office` : 'Agent Office';
  windows.update();
  view === 'office' ? office.draw() : view === 'board' ? board.draw() : chatView.draw();
  updatePanes();
}

function show(which) {
  view = which;
  localStorage.setItem('view', view);
  if (view !== 'chat' && linked() !== false) history.replaceState(null, '', location.pathname + location.search);
  if (view === 'chat' && linked() === false) history.replaceState(null, '', `#chat/${chatView.current() ?? ''}`);
  for (const v of ['office', 'board', 'chat']) {
    if (v === view && $(v).hidden && live.ver && !calm()) $(v).animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: 'ease-out'});
    $(v).hidden = v !== view;
    $(`show-${v}`).setAttribute('aria-pressed', v === view);
  }
  draw();
}
function visit(chat, agent) {
  if (view !== 'office') show('office');
  office.visit(chat, agent);
}

live.draw = draw;
$('show-office').onclick = () => show('office');
$('show-board').onclick = () => show('board');
$('show-chat').onclick = () => show('chat');
addEventListener('hashchange', () => {
  const id = linked();
  if (id === false) return;
  chatView.show(id);
  show('chat');
  if (live.ver) load([chatView.current()]);
});
$('need').onclick = () => {  // pressed again, it moves on to the next one waiting
  const all = waiting(), from = view === 'chat' ? chatView.current() : windows.front(), {a} = all[(all.findIndex(x => x.a.id === from) + 1) % all.length];
  if (view === 'chat') return location.hash = `chat/${a.id}`;
  if (view !== 'office') show('office');
  windows.open(a.id, {opener: $('need')});
};
$('new').onclick = async () => {
  const b = $('new'), r = await fetch('/api/new', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id: b.dataset.city})}).catch(() => null);
  if (r?.ok) return;
  const {error} = await r?.json().catch(() => ({})) ?? {};
  alert(error ?? 'Couldn\'t connect. Try again.');
};
addEventListener('click', async e => {
  const link = e.target.closest?.('[data-open]');
  if (!link) return;
  e.preventDefault();
  const {href} = link;
  const r = await fetch('/api/open', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id: link.dataset.open})}).catch(() => null);
  if (!r?.ok) location.href = href;
});
office.start();
board.start(visit);
chatView.start({office: then => { show('office'); then(); }, visit: (c, a) => office.visit(c, a), room: id => office.toRoom(id), city: key => office.toCity(key)});
show(view);

const feed = new EventSource('/api/events');
feed.onmessage = e => {
  const s = JSON.parse(e.data);
  if (live.ver && live.ver !== s.ver) return location.reload();  // a new version was installed
  const first = !live.ver;
  live.ver = s.ver;
  live.chats = s.chats;
  warm();
  $('lost').hidden = true;
  first ? requestAnimationFrame(() => setTimeout(draw)) : draw();  // the first drawing takes a while, so the page is painted before it
  load(view === 'office' ? [office.opened()] : view === 'board' ? board.wanted() : [chatView.current()]);
};
feed.onerror = () => { $('lost').hidden = false; };

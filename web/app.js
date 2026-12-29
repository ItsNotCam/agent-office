// The page itself: the live feed, the header, and switching between the Office and the Board.
import {$, appLink, calm, isOpen, live, load, present} from './common.js';
import * as board from './board.js';
import {warm} from './cast.js';
import {up} from './datacenter.js';
import * as office from './office.js';
import * as reports from './reports.js';

let view = localStorage.getItem('view') ?? (matchMedia('(max-width:640px)').matches ? 'board' : 'office');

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
  $('count').textContent = center ? up() : (place?.cities ? `${count(place.cities, 'repo')}, ` : '') + (room ? '' : `${count(chats.length, 'chat')}, `) + count(here, 'agent');
  $('from').hidden = !room?.from;
  $('from').textContent = room?.from ? `from ${room.from.title}` : '';
  reports.draw(room);
  $('need').hidden = !need;
  $('need').textContent = `${need} need${need === 1 ? 's' : ''} you`;
  document.title = need ? `(${need}) Agent Office` : 'Agent Office';
  view === 'office' ? office.draw() : board.draw();
}

function show(which) {
  view = which;
  localStorage.setItem('view', view);
  for (const v of ['office', 'board']) {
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
$('need').onclick = () => {  // pressed again, it moves on to the next one waiting
  const all = waiting(), {a, c} = all[(all.findIndex(x => x.a.id === office.opened()) + 1) % all.length];
  visit(c.id, a.id);
};
addEventListener('click', async e => {
  const link = e.target.closest?.('[data-open]');
  if (!link) return;
  e.preventDefault();
  const {href} = link;
  const r = await fetch('/api/open', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id: link.dataset.open})}).catch(() => null);
  if (!r?.ok) location.href = href;
});
show(view);
office.start();
board.start(visit);

const feed = new EventSource('/api/events');
feed.onmessage = e => {
  const s = JSON.parse(e.data);
  if (live.ver && live.ver !== s.ver) return location.reload();  // a new version was installed
  live.ver = s.ver;
  live.chats = s.chats;
  warm();
  $('lost').hidden = true;
  draw();
  load(view === 'office' ? [office.opened()] : board.wanted());
};
feed.onerror = () => { $('lost').hidden = false; };

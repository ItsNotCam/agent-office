// The page itself: the live feed, the header, and switching between the Office and the Board.
import {$, isOpen, live, load, present, warm} from './common.js';
import * as board from './board.js';
import * as office from './office.js';

let view = localStorage.getItem('view') ?? (matchMedia('(max-width:640px)').matches ? 'board' : 'office');

const waiting = () => live.chats.filter(isOpen).flatMap(c => c.agents.filter(a => a.state === 'needs').map(a => ({a, c}))).sort((p, q) => p.a.since - q.a.since);

function draw() {
  const room = view === 'office' && office.room(), need = waiting().length;
  const chats = live.chats.filter(isOpen), here = (room ? [room] : chats).flatMap(present).length;
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  $('title').textContent = room ? room.title : 'Agent Office';
  $('back').hidden = !room;
  $('count').textContent = (room ? '' : `${count(chats.length, view === 'office' ? 'room' : 'chat')}, `) + count(here, 'agent') + (room?.from ? `, from ${room.from.title}` : '');
  $('need').hidden = !need;
  $('need').textContent = `${need} need${need === 1 ? 's' : ''} you`;
  document.title = need ? `(${need}) Agent Office` : 'Agent Office';
  view === 'office' ? office.draw() : board.draw();
}

function show(which) {
  view = which;
  localStorage.setItem('view', view);
  for (const v of ['office', 'board']) {
    $(v).hidden = v !== view;
    $(`show-${v}`).setAttribute('aria-pressed', v === view);
  }
  if (live.ver) draw();
}
function visit(chat, agent) {
  if (view !== 'office') show('office');
  office.visit(chat, agent);
}

live.draw = draw;
$('show-office').onclick = () => show('office');
$('show-board').onclick = () => show('board');
$('back').onclick = office.leave;
$('need').onclick = () => {  // pressed again, it moves on to the next one waiting
  const all = waiting(), {a, c} = all[(all.findIndex(x => x.a.id === office.opened()) + 1) % all.length];
  visit(c.id, a.id);
};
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

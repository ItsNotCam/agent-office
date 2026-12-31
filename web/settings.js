// The settings, behind the gear in the header. Each is kept in the browser.
import {$} from './common.js';
import {icon} from './icons.js';
import {CHOICES, DEBUG, HEAT, LINES, debug, draws, limit, lines, set, shows} from './limits.js';
import {time, timed} from './timing.js';
import {TYPES, run, running} from './trains.js';

const FPS = [['world', 'World FPS', 'The map and rooms, their weather, and what moves there'], ['train', 'Train FPS', 'The view from a train']];
const gear = $('gear'), box = $('settings');
gear.innerHTML = icon('gear');
$('overdraw').innerHTML = HEAT.map((_, k) => `<li>${k + 1}${k === HEAT.length - 1 ? '+' : ''}</li>`).join('');
HEAT.forEach((ink, k) => $('overdraw').children[k].style.setProperty('--ink', ink));
// One row of the box, with a button for each choice, or a menu of them. `kind` is what the buttons are told apart by.
const line = (id, name, about, control) => `<div class="set" role="group" aria-labelledby="set-${id}"><div><b id="set-${id}">${name}</b><p>${about}</p></div>${control}</div>`;
const row = (id, name, about, kind, all) => line(id, name, about, `<span class="seg">${all.map(([v, said]) => `<button type="button" data-what="${id}" data-${kind}="${v}">${said}</button>`).join('')}</span>`);
const picker = (id, name, about, all) => line(id, name, about, `<select id="${id}" class="picker" aria-labelledby="set-${id}">${all.map(([v, said]) => `<option value="${v}">${said}</option>`).join('')}</select>`);
const world = picker('train-type', 'Train type', 'What runs on the map and in the cities. Futuristic ones hang from a beam overhead', TYPES);
box.innerHTML = `<h2 id="settings-name">Settings</h2>${FPS.map(([what, name, about]) => row(what, name, about, 'fps', CHOICES)).join('')}${world}${row('lines', 'Train resolution', 'How fine the view from a train is. Full is hard on the graphics card', 'lines', LINES)}${row('timing', 'Frame times', 'What each picture takes, shown over the scene', 'timing', [['', 'Off'], ['1', 'On']])}${row('debug', 'Debug view', 'How often each spot from a train is painted, or how far away it is', 'debug', DEBUG)}<p>Lower is easier on the fans and battery. Both FPS slow down while another window has the focus.</p>`;
const pressed = () => {
  for (const b of box.querySelectorAll('[data-fps]')) b.setAttribute('aria-pressed', limit(b.dataset.what) === +b.dataset.fps);
  for (const b of box.querySelectorAll('[data-lines]')) b.setAttribute('aria-pressed', lines() === +b.dataset.lines);
  for (const b of box.querySelectorAll('[data-timing]')) b.setAttribute('aria-pressed', timed() === !!b.dataset.timing);
  for (const b of box.querySelectorAll('[data-debug]')) b.setAttribute('aria-pressed', debug() === b.dataset.debug);
  $('overdraw').hidden = debug() !== 'overdraw';
};
pressed(), $('timing').hidden = !timed();
$('train-type').value = running();
$('train-type').addEventListener('change', e => run(e.target.value));
box.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.fps) set(b.dataset.what, +b.dataset.fps);
  else if (b.dataset.lines) draws(+b.dataset.lines);
  else if (b.dataset.what === 'debug') shows(b.dataset.debug);
  else time(!!b.dataset.timing);
  pressed();
});
const open = () => box.matches(':popover-open'), place = () => {
  const {right, bottom} = gear.getBoundingClientRect();
  box.style.top = `${bottom + 10}px`, box.style.right = `${Math.max(8, document.documentElement.clientWidth - right)}px`;
};
box.addEventListener('toggle', () => gear.setAttribute('aria-expanded', open()));
box.addEventListener('beforetoggle', e => { if (e.newState === 'open') place(); });
addEventListener('resize', () => { if (open()) place(); });
// Escape closes this, and doesn't also leave the room or the train behind it.
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !open()) return;
  e.stopPropagation(), e.preventDefault();
  box.hidePopover(), gear.focus();
}, true);

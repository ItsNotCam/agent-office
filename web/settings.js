// The settings, behind the gear in the header. Each is kept in the browser.
import * as biomes from './biomes.js';
import {$, menu} from './common.js';
import {dots, icon} from './icons.js';
import {CHOICES, DEBUG, HEAT, LINES, debug, draws, limit, lines, set, shows} from './limits.js';
import {time, timed} from './timing.js';
import {toast} from './pane.js';
import {change, ready} from './sheet.js';
import * as trains from './trains.js';

const FPS = [['world', 'World FPS', 'The map and rooms, their weather, and what moves there'], ['train', 'Train FPS', 'The view from a train']];
const gear = $('gear'), box = $('settings');
gear.innerHTML = icon('gear');
$('overdraw').innerHTML = HEAT.map((_, k) => `<li>${k + 1}${k === HEAT.length - 1 ? '+' : ''}</li>`).join('');
HEAT.forEach((ink, k) => $('overdraw').children[k].style.setProperty('--ink', ink));
// One row of the box, with a button for each choice. `kind` is what the buttons are told apart by.
const row = (id, name, about, kind, all) => `<div class="set" role="group" aria-labelledby="set-${id}"><div><b id="set-${id}">${name}</b><p>${about}</p></div><span class="seg">${all.map(([v, said]) => `<button type="button" data-what="${id}" data-${kind}="${v}">${said}</button>`).join('')}</span></div>`;
// The parts of the box, each with a small picture. They're folded in until they're asked for.
const INK = {b: '#3f8fd8', w: '#a5d8ee', g: '#74a850', d: '#3d7a40', k: '#767b8d', s: '#a9b1c2', n: '#1b2a4a', y: '#f2b63c', t: '#5d76ad'};
const PICTURES = {
  World: ['  bwbbb  ', ' bggbbgb ', 'wggggbggb', 'bgggbbbgb', 'bbgdbbbbb', 'bbbgdbggb', 'bbbgdbgdb', ' bbgbbbb ', '  bbbbb  '],
  Video: ['sssssssss', 'snnnnnnnk', 'snnnnnynk', 'snntnnnnk', 'sntttntnk', 'sggggggdk', 'kkkkkkkkk', '   sss   ', '  sssss  '],
};
const fold = (name, all) => `<details><summary>${dots(PICTURES[name], INK)}${name}</summary>${all}</details>`;
const video = `${FPS.map(([what, name, about]) => row(what, name, about, 'fps', CHOICES)).join('')}${row('lines', 'Train resolution', 'How fine the view from a train is. Full is hard on the graphics card', 'lines', LINES)}${row('timing', 'Frame times', 'What each picture takes, shown over the scene', 'timing', [['', 'Off'], ['1', 'On']])}${row('debug', 'Debug view', 'How often each spot from a train is painted, or how far away it is', 'debug', DEBUG)}<p>Lower is easier on the fans and battery. Both FPS slow down while another window has the focus.</p>`;
// The same with a menu, for choices that have a picture. Its own id is the setting's.
const picker = (id, name, about) => `<div class="set"><div><b id="set-${id}">${name}</b><p>${about}</p></div><select id="${id}" class="picker" aria-labelledby="set-${id}"></select></div>`;
const world = picker('biome', 'Biome', 'The land the cities stand on') + picker('train-type', 'Train type', 'Trains on the map and in cities');
box.innerHTML = `<h2 id="settings-name">Settings</h2>${fold('World', world)}${fold('Video', video)}`;
menu($('biome'), biomes.BIOMES, biomes.icon);
$('biome').value = biomes.picked();
// The biome changes once its pictures are there. Without them, the one there was stays.
const lost = name => { $('biome').value = biomes.picked(), toast(`The pictures of ${name} didn't load, so you're still on ${biomes.biome(biomes.picked()).name}. Pick it again to retry.`); };
$('biome').onchange = e => { const {value} = e.target; change(value).catch(() => { if ($('biome').value === value) lost(biomes.biome(value).name); }); };
ready.then(name => { if (name) lost(name); });
document.addEventListener('biome', () => { $('biome').value = biomes.picked(); });
addEventListener('storage', e => { if (e.key === 'biome' && e.newValue) change(e.newValue, false).catch(() => {}); });  // picked in another tab
menu($('train-type'), trains.TYPES, trains.icon);
$('train-type').value = trains.running();
$('train-type').onchange = e => trains.run(e.target.value);
const pressed = () => {
  for (const b of box.querySelectorAll('[data-fps]')) b.setAttribute('aria-pressed', limit(b.dataset.what) === +b.dataset.fps);
  for (const b of box.querySelectorAll('[data-lines]')) b.setAttribute('aria-pressed', lines() === +b.dataset.lines);
  for (const b of box.querySelectorAll('[data-timing]')) b.setAttribute('aria-pressed', timed() === !!b.dataset.timing);
  for (const b of box.querySelectorAll('[data-debug]')) b.setAttribute('aria-pressed', debug() === b.dataset.debug);
  $('overdraw').hidden = debug() !== 'overdraw';
};
pressed(), $('timing').hidden = !timed();
box.addEventListener('click', e => {
  const b = e.target.closest('.seg>button');
  if (!b) return;
  if (b.dataset.fps) set(b.dataset.what, +b.dataset.fps);
  else if (b.dataset.lines) draws(+b.dataset.lines);
  else if (b.dataset.what === 'debug') shows(b.dataset.debug);
  else time(!!b.dataset.timing);
  pressed();
});
const open = () => box.matches(':popover-open'), place = () => {
  const {right, bottom} = gear.getBoundingClientRect(), wide = document.documentElement.clientWidth, own = Math.min(460, wide - 16);  // as in settings.css
  box.style.top = `${bottom + 10}px`, box.style.maxHeight = `calc(100dvh - ${bottom + 18}px)`, box.style.right = `${Math.max(8, Math.min(wide - own - 8, wide - right))}px`;
};
box.addEventListener('toggle', () => gear.setAttribute('aria-expanded', open()));
box.addEventListener('beforetoggle', e => { if (e.newState === 'open') place(); });
addEventListener('resize', () => { if (open()) place(); });
// Escape closes this, and doesn't also leave the room or the train behind it. With the menu open, the browser closes just that.
const menus = CSS.supports('selector(select:open)');
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !open()) return;
  e.stopPropagation();
  if (menus && box.querySelector('select:open')) return;
  e.preventDefault();
  box.hidePopover(), gear.focus();
}, true);

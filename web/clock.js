// The clock on the map, with the sun or the moon as it is at this hour.
import {$} from './common.js';
import {light, today} from './sun.js';

const drawing = all => `<svg viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">${all.map(([ink, d]) => `<path fill="${ink}" d="${d}"/>`).join('')}</svg>`;
const low = (sun, bright, line) => drawing([[sun, 'M5 1h1v2h-1zM1 3h1v1h-1zM9 3h1v1h-1zM4 4h3v1h1v1h1v2h-7v-2h1v-1h1z'], [bright, 'M4 5h2v1h-1v1h-2v-1h1z'], [line, 'M0 8h11v1h-11zM2 10h7v1h-7z']]);
const moon = ink => drawing([[ink, 'M4 1h3v1h-1v1h-1v4h1v1h1v1h3v1h-2v1h-4v-1h-2v-1h-1v-4h1v-2h1v-1h1z'], ['#fffbf0', 'M3 3h1v4h-1zM9 2h1v1h-1zM8 5h1v1h-1z']]);
const ICONS = {
  day: drawing([['#eba349', 'M5 0h1v2h-1zM5 9h1v2h-1zM0 5h2v1h-2zM9 5h2v1h-2zM1 1h1v1h-1zM9 1h1v1h-1zM1 9h1v1h-1zM9 9h1v1h-1z'], ['#fbd07d', 'M4 3h3v1h1v3h-1v1h-3v-1h-1v-3h1z'], ['#fff1c4', 'M4 4h2v1h-1v1h-1z']]),
  dusk: low('#e0735a', '#fbd07d', '#9f7db4'), dawn: low('#eba349', '#fff1c4', '#e08fa5'), night: moon('#d9e4f5'),
};
const FACE = drawing([['#2c2a38', 'M3 0h5v1h-5zM2 1h7v1h-7zM1 2h9v1h-9zM0 3h11v5h-11zM1 8h9v1h-9zM2 9h7v1h-7zM3 10h5v1h-5z'], ['#f4f8ff', 'M3 1h5v1h-5zM2 2h7v1h-7zM1 3h9v5h-9zM2 8h7v1h-7zM3 9h5v1h-5z'], ['#2c2a38', 'M5 2h1v4h-1zM6 5h2v1h-2z']]);
// The picture for each choice of time in the menu, where the moon has to show on a light background.
export const icon = kind => kind === 'real' ? FACE : kind === 'night' ? moon('#5d76ad') : ICONS[kind];

const hours = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
// Shows the time and the sun of the hour, and says when the sun rises and sets.
export function tell(t = Date.now()) {
  const d = new Date(t), {up, rising} = light(t), kind = up >= 1 ? 'day' : up <= 0 ? 'night' : rising ? 'dawn' : 'dusk', el = $('clock');
  const {rise, set, stays, place} = today(t), said = rise ? `Sunrise ${hours(rise)}, sunset ${hours(set)}` : `The sun is ${stays ? 'up' : 'down'} all day`;
  if (el.dataset.sun !== kind) el.dataset.sun = kind, el.firstElementChild.innerHTML = ICONS[kind];
  el.lastElementChild.textContent = hours(t);
  el.dateTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  el.title = $('daylight').title = place ? `${said}, for ${place}` : said;
}
export function start() {
  tell();
  setTimeout(start, 6e4 - Date.now() % 6e4 + 30);  // when the next minute begins
}

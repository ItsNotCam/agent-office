// How many pictures a second are drawn at most: of the world, which is the map and the rooms with all that moves on them, and of the view from
// a train. Things move as fast as ever with fewer of them.
export const CHOICES = [[30, '30'], [60, '60'], [0, 'Uncapped']], FIRST = 30;
const AWAY = {world: 6, train: 15};  // while another window has the focus
const kept = Object.fromEntries(Object.keys(AWAY).map(what => { const v = localStorage.getItem(`fps-${what}`), n = Number(v); return [what, v !== null && CHOICES.some(([k]) => k === n) ? n : FIRST]; }));
export const limit = what => kept[what];
export function set(what, fps) {
  kept[what] = fps;
  localStorage.setItem(`fps-${what}`, fps);
}

// How many rows of dots the view from a train is drawn in, about, as a dot is a whole number of the page's own. 0 is one for each of those.
export const LINES = [[240, 'Low'], [380, 'Normal'], [570, 'High'], [0, 'Full']], NORMAL = 380;
let rows = LINES.map(([n]) => n).find(n => `${n}` === localStorage.getItem('train-lines')) ?? NORMAL;
export const lines = () => rows;
export function draws(n) {
  rows = n;
  localStorage.setItem('train-lines', n);
}
// How large a dot is in a view this high. They don't get larger than 4, but for Low.
export const dotted = high => rows ? Math.max(1, Math.min(rows < NORMAL ? 7 : 4, Math.round(high / rows))) : 1;

// What the view from a train shows in place of itself: how often each spot is painted, or how far away it is. HEAT has the colour for once, twice
// and so on, and the last is for that or more.
export const DEBUG = [['', 'Off'], ['overdraw', 'Overdraw'], ['depth', 'Depth']];
export const HEAT = ['#1b2a6b', '#2457c5', '#1f9aa8', '#35b34a', '#c9d32f', '#f2a024', '#e2452b', '#ffffff'];
let bare = DEBUG.map(([v]) => v).find(v => v === localStorage.getItem('train-debug')) ?? '';
export const debug = () => bare;
export function shows(what) {
  bare = what;
  localStorage.setItem('train-debug', what);
}

// How long the screen shows a picture, from the last times it asked for one. The one in the middle, so a slow picture doesn't count.
const steps = Array(15).fill(1000 / 60);
let beat = 0, one = 1000 / 60, n = 0;
function watch(at) {
  const gone = at - beat;
  if (!gone) return;  // more than one asks in the same picture
  beat = at;
  if (gone < 2 || gone > 200) return;
  steps[n++ % steps.length] = gone;
  one = [...steps].sort((a, b) => a - b)[steps.length >> 1];
}
// Whether it's time for the next picture of this, at `at` with the last one at `last`. Every so many pictures of the screen get one, always as
// many, as an uneven pace looks like stutter. So 30 is 28.8 on a screen of 144.
export function due(what, at, last) {
  watch(at);
  const focus = document.hasFocus(), fps = focus ? kept[what] : AWAY[what];
  return !fps || at - last >= (Math.max(1, Math.round(1000 / fps / one)) - .5) * one;
}

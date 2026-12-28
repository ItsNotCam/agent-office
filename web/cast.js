// Who everyone looks like: the choice of character style, portraits for lists, and pictures for the scene.
import {CAST, SHEET, SIZE, WHERE} from './atlas.js';
import {esc, isOpen, live, present} from './common.js';

const number = art => { const n = CAST.indexOf(art); return n < 0 ? [...art].reduce((h, c) => (h * 31 + c.charCodeAt()) % CAST.length, 7) : n; };
// A new style is one line here, plus its drawings: `who` names a set of sprites. Stickers are ordinary smooth pictures.
export const STYLES = {
  people: {label: 'People', who: a => `p${number(a.art)}`},
  animals: {label: 'Coworkers', who: a => `a-${CAST[number(a.art)]}`},
  robots: {label: 'Robots', who: a => `r${number(a.art) % 11}`},
  mascots: {label: 'Stickers', who: a => `p${number(a.art)}`, pictures: true}};

let style = localStorage.getItem('cast');
if (!(style in STYLES)) style = 'people';
export const chosen = () => style;
export function choose(which) {
  style = which;
  localStorage.setItem('cast', which);
}
export const who = a => STYLES[style].who(a);

// The stickers come in a pose per state. The older drawings have only one.
const POSE = {needs: 'handup', failed: 'worried', thinking: 'thinking', waiting: 'thinking', done: 'cheering'};
const address = (a, pose) => `/img/${esc(a.art)}${a.poses ? `-${pose}` : ''}.webp?v=${esc(live.ver)}`;
const got = new Map();
export function picture(a, pose = POSE[a.state] ?? 'typing') {  // null unless the style uses pictures
  if (!STYLES[style].pictures) return null;
  const url = address(a, pose);
  if (!got.has(url)) got.set(url, Object.assign(new Image(), {src: url}));
  return got.get(url);
}
// Fetch everyone's poses ahead of time, so nobody blinks out when their state changes.
export function warm() {
  if (STYLES[style].pictures) for (const a of live.chats.filter(isOpen).flatMap(present)) if (a.poses) for (const pose of ['typing', 'running', ...new Set(Object.values(POSE))]) picture(a, pose);
}

// A portrait is a window onto the sprite sheet. `--s` is how much it's enlarged.
const sheet = new CSSStyleSheet();
sheet.replaceSync(`.face{background:url("${SHEET}") 0 0/calc(${SIZE[0]}px*var(--s)) auto}` + Object.keys(WHERE).filter(n => n.endsWith('-face')).map(n =>
  `.${n}{background-position:calc(${-WHERE[n][0]}px*var(--s)) calc(${-WHERE[n][1]}px*var(--s))}`).join(''));
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
export const face = a => STYLES[style].pictures ? `<img src="${address(a, POSE[a.state] ?? 'typing')}" alt="" data-hue="${Number(a.hue) || 0}">`
  : `<span class="face ${who(a)}-face" aria-hidden="true" data-hue="${Number(a.hue) || 0}"></span>`;

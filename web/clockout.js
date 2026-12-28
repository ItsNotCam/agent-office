// Clock-out: whoever finishes cheers at their desk, scampers to the time clock, punches out and leaves. 30 seconds at most.
import {$, calm, live, present, running} from './common.js';
import {DESK, iso} from './cubicle.js';

const CHEER = 2400, PUNCH = 1000, OUT = 900;  // ms for each part. The run depends on the way.
const SPEED = 5.2, LONGEST = 6000;            // floor units a second, and the most ms a run may take
const APART = 1300, QUEUE = 17000;            // several at once set off one by one, but nobody waits longer than this
const LATE = 60_000;                          // ms after which a finish is old news
const COLORS = ['#e8604c', '#f2b63c', '#5f9a52', '#5b9bd0', '#c58bd0'];
const NS = 'http://www.w3.org/2000/svg';

const leaving = new Map();  // agent id -> {chat, at, wait, spot, length, els, away}
let seen = {chat: null, ids: new Set()}, frame = 0;

const make = (name, attributes, parent) => {
  const e = document.createElementNS(NS, name);
  for (const k in attributes) e.setAttribute(k, attributes[k]);
  return parent.appendChild(e);
};
function drop(id) {
  leaving.get(id)?.els?.remove();
  leaving.delete(id);
}
export function clear() {
  for (const id of [...leaving.keys()]) drop(id);
  seen = {chat: null, ids: new Set()};
}

// Who is on the way out of this room. They keep their desk until they've gone.
export function leavers(c) {
  const now = Date.now(), ids = new Set(present(c).map(a => a.id)), done = new Map(c.agents.filter(a => a.state === 'done').map(a => [a.id, a]));
  for (const id of [...leaving.keys()]) if (!done.has(id)) drop(id);  // back at work
  if (seen.chat === c.id && !document.hidden) for (const id of seen.ids) {
    const a = done.get(id);
    if (!a || leaving.has(id) || now - a.last > LATE) continue;
    const last = Math.max(-Infinity, ...[...leaving.values()].map(l => l.at + l.wait));
    leaving.set(id, {at: now, wait: calm() ? 0 : Math.min(QUEUE, Math.max(0, last + APART - now))});
  }
  seen = {chat: c.id, ids};
  return [...leaving.keys()].map(id => done.get(id));
}
export const away = id => !!leaving.get(id)?.away;

// Called on every draw, once everyone's spot is known. `L` is the room's size: the clock stands in its front corner.
export function route(spots, L) {
  for (const [id, l] of leaving) {
    const [i, j] = spots(id), x = .8 + i * DESK, y = .8 + j * DESK, aisle = x + 3.85, end = L - 1.1;
    // Out of the front of the cubicle, down the aisle beside it, then along the front to the clock.
    l.desk = iso(x + 1.5, y + 1.5);
    l.way = [[x + 2.3, y + 2.3], [aisle, y + 2.9], [aisle, end], [end, end]];
    l.length = l.way.slice(1).reduce((n, p, k) => n + Math.hypot(p[0] - l.way[k][0], p[1] - l.way[k][1]), 0);
  }
  if (leaving.size && !frame) frame = requestAnimationFrame(step);
}

function along(way, d) {
  for (let k = 1; k < way.length; k++) {
    const [a, b] = [way[k - 1], way[k]], n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= n || k === way.length - 1) {
      const t = n ? Math.min(1, d / n) : 1, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return {at: iso(...p), left: iso(...b)[0] < iso(...a)[0] - 1};
    }
    d -= n;
  }
}

function build(a) {
  const g = make('g', {}, $('exits')), hue = Number(a.hue) || 0;
  g.bits = Array.from({length: 26}, (_, i) => make('rect', {x: -3.4, y: -2.2, width: 6.8, height: 4.4, rx: 1, fill: COLORS[i % 5], opacity: 0}, g));
  g.puffs = Array.from({length: 5}, () => make('circle', {r: 6, fill: '#fffaf0', stroke: '#b99c80', 'stroke-width': .8, opacity: 0}, g));
  g.runner = make('g', {opacity: 0}, g);
  const box = a.poses ? {x: -62, y: -70, width: 124, height: 72} : {x: -34, y: -66, width: 68, height: 68};
  const picture = make('image', {href: running(a), preserveAspectRatio: 'xMidYMax', ...box}, g.runner);
  if (hue) picture.style.filter = `hue-rotate(${hue}deg) saturate(1.5)`;
  g.card = make('g', {opacity: 0}, g);
  make('rect', {x: -9, y: -12, width: 18, height: 24, rx: 2.5, fill: '#fff8ef', stroke: '#4b362b', 'stroke-width': 1.3}, g.card);
  make('path', {d: 'M-5,0l3.6,4l6.4,-8', fill: 'none', stroke: '#5f9a52', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, g.card);
  return g;
}
const put = (e, x, y, opacity, more = '') => {
  e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${more}`);
  e.setAttribute('opacity', Math.max(0, Math.min(1, opacity)).toFixed(2));
};

// Everything is worked out from the time alone, so a slow or hidden page just skips ahead.
function show(l, now) {
  const t = now - l.at, run = Math.min(LONGEST, l.length / SPEED * 1000), off = CHEER + l.wait, g = l.els;
  const [x, y] = l.desk;
  g.bits.forEach((b, i) => {  // two bursts of confetti
    const s = (t - 150 - (i % 2) * 900) / 1000, side = (i * 37 % 19 - 9) / 9;
    if (s < 0 || s > 1.7) return b.setAttribute('opacity', 0);
    put(b, x + side * 62 * Math.min(1, s * 1.4), y - 62 - 74 * s + (58 + i % 4 * 9) * s * s, (1.7 - s) * 2, ` rotate(${Math.round(s * 420 + i * 40)})`);
  });
  if (t < off) return false;
  const r = t - off, d = Math.min(1, r / run) * l.length, {at: [px, py], left} = along(l.way, d);
  const gone = Math.max(0, r - run - PUNCH) / OUT, moving = r < run || gone > 0;
  const hop = moving ? Math.abs(Math.sin(r / 95)) * 5 : r - run < 350 ? Math.sin((r - run) / 350 * Math.PI) * 9 : 0;  // a jump to reach the clock
  put(g.runner, px + gone * 46, py + gone * 23 - hop, r < 120 ? r / 120 : 1 - gone, ` scale(${left && !gone ? -1.2 : 1.2} 1.2)`);
  g.puffs.forEach((p, k) => {
    const age = (r + k * 90) % 450, from = r - age;
    if (from < 0 || from > run) return p.setAttribute('opacity', 0);
    const [fx, fy] = along(l.way, from / run * l.length).at;
    put(p, fx, fy - age / 60, .85 - age / 530, ` scale(${(.5 + age / 420).toFixed(2)})`);
  });
  const c = (r - run - 250) / 900;
  if (c > 0 && c < 1) put(g.card, px + 26, py - 54 - 20 * c, c < .7 ? c * 8 : (1 - c) * 3.3);
  else g.card.setAttribute('opacity', 0);
  return gone >= 1 ? 'gone' : true;
}

function step() {
  frame = 0;
  const now = Date.now();
  let changed = false;
  for (const [id, l] of leaving) {
    if (!l.way) continue;
    if (calm()) {  // no movement: they cheer for a moment, and then they've left
      if (now - l.at > CHEER) drop(id), changed = true;
      continue;
    }
    l.els ??= build(live.chats.flatMap(c => c.agents).find(a => a.id === id));
    const is = show(l, now);
    if (is === 'gone') drop(id), changed = true;
    else if (is && !l.away) l.away = changed = true;
  }
  if (leaving.size) frame ||= requestAnimationFrame(step);
  if (changed) live.draw();
}

// Coming and going. Whoever finishes cheers at their desk, walks to the door, clocks out and leaves: 30 seconds at most.
// Whoever starts while you watch walks in and sits down.
import {calm, live, present} from './common.js';
import {picture} from './cast.js';
import {door, seatOf} from './room.js';

const CHEER = 2.4, PUNCH = 1, OUT = .6, LONGEST = 7;  // seconds for each part. The walk depends on the way.
const APART = 1.3, QUEUE = 15;                        // several at once set off one by one, but nobody waits longer than this
const LATE = 60_000;                                  // ms after which a finish is old news
const COLORS = ['#c24a3b', '#eba349', '#74a850', '#68bde0', '#9f7db4'];

const leaving = new Map();  // agent id -> {wait, t, away, punched}
const coming = new Set();   // agents on the way to their desk
let seen = {chat: null, ids: new Set()};

export function clear() {
  leaving.clear();
  coming.clear();
  seen = {chat: null, ids: new Set()};
}

// Who is on the way out of this room. They keep their desk until they've gone.
export function leavers(c) {
  const now = Date.now(), ids = new Set(present(c).map(a => a.id)), done = new Map(c.agents.filter(a => a.state === 'done').map(a => [a.id, a]));
  for (const id of [...leaving.keys()]) if (!done.has(id)) leaving.delete(id);  // back at work
  for (const id of [...coming]) if (!ids.has(id)) coming.delete(id);
  if (seen.chat === c.id && !document.hidden) {
    for (const id of seen.ids) {
      const a = done.get(id);
      if (!a || leaving.has(id) || now - a.last > LATE) continue;
      const last = Math.max(-APART, ...[...leaving.values()].map(l => l.wait - l.t));
      leaving.set(id, {t: 0, wait: calm() ? 0 : Math.min(QUEUE, last + APART)});
    }
    if (!calm()) for (const id of ids) if (!seen.ids.has(id)) coming.add(id);
  }
  seen = {chat: c.id, ids};
  return [...leaving.keys()].map(id => done.get(id));
}
export const away = id => !!leaving.get(id)?.away || coming.has(id);  // not at their desk

// The room has changed around them: whoever is walking goes the same part of the way between the door and their desk in the new one.
export function reroute(s, people, chat) {
  for (const p of people) {
    const l = leaving.get(p.seat), out = door(s), desk = seatOf(chat, p.n).at;
    if (l?.punched) [p.x, p.y] = out;
    if (!p.trip) continue;
    const t = p.trip, way = l ? s.path(desk, out) : s.path(out, desk), was = t.way.length - 1;
    t.along = was ? Math.min(1, t.along / was) * (way.length - 1) : 0;
    t.way = way;
  }
}

const pace = (s, p, to) => Math.max(5, s.path([Math.round(p.x), Math.round(p.y)], to).length / LONGEST);

// Gives everyone who is moving their part in this drawing of the room. `people` is agent id -> their figure, `n` their place.
export function act(s, people, chat) {
  const out = door(s);
  for (const id of coming) {
    const p = people.get(id);
    if (!p || p.arriving) continue;
    const [x, y] = seatOf(chat, p.n).at;
    Object.assign(p, {arriving: true, stands: true, x: out[0], y: out[1], image: p.image && picture(p.a, 'running')});
    s.walk(p, [x, y], () => {
      [p.x, p.y] = seatOf(chat, p.n).sit;  // which may be another place than when they set out
      Object.assign(p, {arriving: false, stands: false});
      coming.delete(id);
      live.draw();
    }, pace(s, p, [x, y]));
  }
  const going = [...leaving.keys()].filter(id => people.has(id));
  s.each = !going.length ? null : dt => {
    let changed = false;
    for (const id of going) {
      const l = leaving.get(id), p = people.get(id);
      if (!l) continue;
      l.t += dt;
      if (calm()) {  // no movement: a tick over their desk for a moment, and then they've left
        if (l.t > CHEER) leaving.delete(id), changed = true;
        continue;
      }
      if (l.t < CHEER + l.wait) continue;
      if (!l.away) {
        l.away = changed = true;
        Object.assign(p, {stands: true, mark: '', pose: '', image: p.image && picture(p.a, 'running')});
        [p.x, p.y] = seatOf(chat, p.n).at;
        s.walk(p, out, () => { l.punched = l.t; p.dir = 'ur'; p.mark = 'done'; }, pace(s, p, out));
      }
      const gone = l.punched ? (l.t - l.punched - PUNCH) / OUT : 0;
      if (gone > 0) p.mark = '', p.fade = Math.max(0, 1 - gone);
      if (gone >= 1) leaving.delete(id), changed = true;
    }
    if (changed) live.draw();
  };
  // Two short bursts of confetti over whoever just finished.
  s.over = !going.length || calm() ? null : c => {
    for (const id of going) {
      const l = leaving.get(id), p = people.get(id);
      if (!l || l.away) continue;
      const x = s.left + (p.x - p.y) * 16, y = s.top + (p.x + p.y) * 8 - 26;
      for (let i = 0; i < 22; i++) {
        const t = l.t - .15 - (i % 2) * .9, side = (i * 37 % 19 - 9) / 9;
        if (t < 0 || t > 1.5) continue;
        c.fillStyle = COLORS[i % 5];
        c.fillRect(Math.round(x + side * 30 * Math.min(1, t * 1.4)), Math.round(y - 36 * t + (30 + i % 4 * 5) * t * t), 2, i % 3 ? 1 : 2);
      }
    }
  };
}

// The Office: a city with one building per chat, the rooms inside, the sidebar, hover cards and the details panel.
import {$, CROWN, SAY, appLink, bar, calm, called, current, dot, esc, files, full, hot, isOpen, job, line, live, load, menu, name, nest, openChat, pct, present, rank, report, short, steps, story, sync} from './common.js';
import * as biomes from './biomes.js';
import * as cab from './cab.js';
import {STYLES, choose, chosen, face, picture, who} from './cast.js';
import {act, away, clear, leavers, reroute} from './clockout.js';
import * as city from './city.js';
import * as clock from './clock.js';
import * as clouds from './clouds.js';
import {archivable, controls, leaveRepo, leaving, settled} from './controls.js';
import * as center from './datacenter.js';
import * as daylight from './daylight.js';
import * as exit from './exit.js';
import {dissolve} from './fade.js';
import {families} from './families.js';
import {kindsOf} from './kinds.js';
import {apart, unstack} from './labels.js';
import * as map from './map.js';
import {openMenu} from './menu.js';
import {forget, spread} from './plots.js';
import * as rack from './rack.js';
import {LEAD, OWN, furnish, roomSize, seatOf} from './room.js';
import {run} from './scene.js';
import {grown, ready} from './sheet.js';
import * as sky from './sky.js';
import * as snow from './snow.js';
import {hung} from './trains.js';
import * as weather from './weather.js';
import {badge, yours} from './stage.js';
import * as windows from './windows.js';
import {Wings} from './wings.js';

let cur = sessionStorage.getItem('room');  // the room we're in (a chat id), or null on the floor
let grouped = localStorage.getItem('by-repo') !== 'false';  // whether every repo is a city of its own, on a map of them all
let town = grouped ? sessionStorage.getItem('town') : null;  // the repo whose city we're in, or null on the map and when they're not grouped
let sel = null;    // the agent whose details are open
let list = JSON.parse(localStorage.getItem('list') ?? String(matchMedia('(max-width:820px)').matches));  // whether the sidebar stays out. Details slide it out either way.
let hover = null;  // {chat, agent} under the pointer or focus. On the floor `agent` is empty, and on the map `chat` is a city.
let tip = null;    // the same, when it came from the drawing and so gets a hover card
let scene = null, made = '';  // the drawing on show, and what it was made from
let zoom = 1, goal = 1, limit = [1, 1], recenter = true, dragged = 0;
let aim = null;  // while zooming: the spot of the drawing {u, v} that stays at {x, y} on the page
let aside = null;  // how the room has moved over for the chat windows: {left, fit, shift}
let wake = () => {};  // starts the animation again, once there's something to show
let touched = false, opens = 0;  // whether they've zoomed or dragged since a chat window last opened

let fams = [];     // the chats, those in one building together
const family = id => fams.find(f => f.some(([c]) => c.id === id));
const main = id => family(id)?.[0][0].id ?? id;  // the chat a building is named after
// A chat whose program has stopped, as the office shows it: its lead alone in a dark building.
const asleep = c => ({...c, state: 'dormant', agents: [{...c.agents[0], state: 'dormant', act: 'Asleep until its next message', asleep: true}]});
const rooms = () => live.chats.map(c => isOpen(c) ? c : asleep(c));
const chat = id => rooms().find(c => c.id === id);
const agent = id => rooms().flatMap(c => c.agents).find(a => a.id === id);
const hero = c => c.state === 'dormant' ? c.agents[0] : c.agents.find(a => a.state === 'needs') ?? c.agents.find(a => a.state === 'failed') ?? c.agents[0];
export const room = () => cur && chat(cur);
export const opened = () => sel;
export const inCenter = () => cur === center.ID;
// The city a new chat from here goes to, or null in a room. On the map, or with every chat in one city, it has none yet.
export const newChatIn = () => cur ? null : town ?? 'elsewhere';

// ---------- repos ----------

const TOWN = 'town:', homeOf = id => family(id)?.[0][0].home.key ?? null;  // a city goes by `town:` and its repo's key where a chat would go by its id
// Every repo with a chat, as {key, repo: its name, chats}, always in the same order.
function cities() {
  const all = new Map();
  for (const f of fams) {
    const {home} = f[0][0];
    if (!all.has(home.key)) all.set(home.key, {...home, chats: []});
    all.get(home.key).chats.push(...f.map(([c]) => c));
  }
  for (const t of all.values()) t.chats.sort((p, q) => p.id < q.id ? -1 : 1);
  return [...all.values()].sort((p, q) => p.key < q.key ? -1 : 1);
}
const sizes = () => cities().map(t => ({key: t.key, k: t.chats.length}));  // what the kind of each depends on
const cityOf = id => id?.startsWith(TOWN) ? cities().find(t => TOWN + t.key === id) : null;
const onMap = () => grouped && !cur && town === null && fams.length > 0;
const outside = () => grouped && !cur && fams.length > 0;  // where there's weather
// What the page is about outside a room: its chats, and while grouped how many repos there are, or which one this is.
export function place() {
  fams = families(rooms());
  if (cur) return null;
  const t = town === null ? null : cities().find(t => t.key === town);
  return t ? {repo: t.repo, chats: t.chats} : {chats: rooms(), cities: onMap() && cities().length};
}
// A small button that takes a repo out of the office, if it can be.
const EXIT = '<svg viewBox="0 0 8 7" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v-2h-4v-3h4z"/></svg>';
const out = t => { const does = leaveRepo(t); return does ? `<button class="leave" ${does}>${EXIT}</button>` : ''; };
// How a repo is doing, in a few words that name no chat.
function mood({chats}) {
  const n = (...states) => chats.flatMap(present).filter(a => states.includes(a.state)).length, needs = n('needs'), bad = n('failed'), busy = n('working', 'thinking');
  if (needs) return {look: 'needs', said: `${needs} need${needs === 1 ? 's' : ''} you`};
  if (bad) return {look: 'failed', said: `${bad} failed`};
  if (chats.every(c => c.state === 'dormant')) return {look: 'dormant', said: 'Dormant'};
  return {look: '', said: busy ? `${busy} working` : 'Your turn'};
}
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// A room's progress is its lead's own list. Without one, everyone's steps together.
function total(c) {
  const lists = c.agents[0].steps.length ? [c.agents[0]] : present(c).filter(a => a.steps.length), all = lists.reduce((n, a) => n + a.steps.length, 0);
  return all ? Math.round(100 * lists.reduce((n, a) => n + a.done, 0) / all) : null;
}
function say(c) {
  const h = hero(c), here = present(c), busy = here.filter(a => a.state === 'working' || a.state === 'thinking').length;
  if (hot(h)) return `${short(h)} ${h.state === 'needs' ? 'needs you' : 'failed'}`;
  if (!busy || here.length === 1) return SAY[h.state];
  return busy === here.length ? `All ${busy} working` : `${busy} of ${here.length} working`;
}
const people = n => `${n} agent${n === 1 ? '' : 's'}`;

// Everyone keeps the spot they were given for as long as they are here, even when the room grows or the page reloads.
const spots = JSON.parse(sessionStorage.getItem('spots') ?? '{}');
function seat(place, ids) {
  const had = spots[place] ?? {}, now = {}, taken = new Set();
  for (const id of ids) if (id in had) taken.add(now[id] = had[id]);
  let n = 0;
  for (const id of ids) {
    if (id in now) continue;
    while (taken.has(n)) n++;
    taken.add(now[id] = n);
  }
  spots[place] = now;
  sessionStorage.setItem('spots', JSON.stringify(spots));
  return now;
}
const within = z => Math.min(limit[1], Math.max(limit[0], z));
const tallView = () => $('view').offsetHeight > $('view').offsetWidth * .95;
// How many screen pixels one pixel of the drawing gets.
function measure() {
  const v = $('view'), wide = (aside?.fit ? aside.left : v.offsetWidth) - 12, high = v.offsetHeight - 12, bars = tallView() ? 128 : Math.min(88, high * .14);  // the city keeps clear of the buttons along the top and bottom
  const base = scene.wing ? Math.max(.45, Math.min(wide / scene.w, high / scene.h, 2.4)) : scene.tops || scene.towns ? Math.max(scene.towns ? .3 : .4, Math.min(wide / scene.w, (high - bars) / scene.h, 2.4)) : Math.max(.5, Math.min(wide / scene.w, high / scene.h, 3));
  limit = [1, Math.max(1, 6 / base)];  // fitting the window is as far out as it goes
  zoom = within(zoom);
  goal = within(goal);
  $('zoom-out').disabled = zoom <= limit[0];
  $('zoom-in').disabled = zoom >= limit[1];
  return base * zoom;
}

// How far the picture sits to the left of the middle, for the chat windows. Zoomed in, it's scrolled like any other.
const shift = () => zoom <= 1 && aside?.shift || 0;
// A room moves aside for the chats that are open, as long as it stays big enough to read. Else it slides so whoever is being read
// stays in view. Never against a zoom or a drag of their own: then it stays where it is.
function makeWay() {
  const covered = cur && !inCenter() ? windows.cover() : 0, v = $('view'), W = v.offsetWidth, high = v.offsetHeight - 12, left = W - covered;
  if (windows.opens !== opens) opens = windows.opens, touched = false;
  if (!covered) return aside = null;
  if (touched || zoom > 1 || goal > 1) return;
  if (left > 420 && Math.min((left - 12) / scene.w, high / scene.h) >= .9) return aside = {left, fit: true, shift: -covered / 2};
  if (left <= 300) return aside = null;
  const w = scene.w * Math.max(.5, Math.min((W - 12) / scene.w, high / scene.h, 3)), at = readingAt();
  const x = w <= left || at === null ? (left - w) / 2 : Math.max(left - w - 16, Math.min(16, left / 2 - at / scene.w * w));
  aside = {left, shift: Math.round(x - Math.max(0, (W - w) / 2))};
}
// How far across the drawing the person in the front chat sits, or their chat's lead if they've gone.
function readingAt() {
  const front = windows.front(), ids = [front, rooms().find(c => c.agents.some(a => a.id === front))?.id];
  for (const id of ids) for (const r of scene.rooms ?? [{x: 0, scene, figures}]) {
    const p = r.figures.get(id);
    if (p) return r.x + r.scene.left + (p.x - p.y) * 16;
  }
  return null;
}
// Once zoomed in, the picture can be moved around, but always covers at least where it lay when fitted. So it can't be
// lost, and whatever you zoom on can stay under the pointer. The margins are what give it that room to move.
function resize() {
  const had = shift();
  makeWay();
  const scale = measure(), v = $('view'), s = $('scene'), w = scene.w * scale, h = scene.h * scale;
  const spare = (seen, fitted) => zoom > 1 ? Math.max(0, (seen - fitted) / 2) : 0;
  const mx = spare(v.clientWidth, w / zoom), my = spare(v.clientHeight, h / zoom);
  const size = [w, h, mx, my, v.clientWidth, v.clientHeight].join();
  if (recenter || s.size !== size) {
    const ours = scene.wing?.(cur);  // a floor plan too big for the view starts at our room, and is then left where you put it
    const [x, y] = recenter && ours ? [(ours.x + ours.w / 2) / scene.w, (ours.y + ours.h / 2) / scene.h] : recenter || zoom === 1 && !ours ? [.5, .5] : s.middle;  // what was in the middle of the view stays there
    s.style.width = `${w}px`;
    s.style.height = `${h}px`;
    s.style.margin = zoom > 1 ? `${my}px ${mx}px` : '';  // fitted, the stylesheet centres it
    Object.assign(s, {w, h, mx, my, size});
    v.scrollLeft = mx + x * w - v.clientWidth / 2;
    v.scrollTop = my + y * h - v.clientHeight / 2;
    recenter = false;
  }
  const by = shift();
  s.style.translate = by ? `${by}px 0` : '';
  if (by !== had && zoom === 1 && !calm()) s.animate([{translate: `${had}px 0`}, {translate: `${by}px 0`}], {duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)'});
  if (aim) {
    const {left, top} = corner();
    v.scrollLeft -= aim.x - left - aim.u * scale;
    v.scrollTop -= aim.y - top - aim.v * scale;
  }
  look();
}
// Where the scene's own corner is on the page. The canvas may reach past it, or cover only a part.
const corner = () => $('scene').getBoundingClientRect();
// Has the scene draw the part that's in view. True if that isn't what it drew last.
function look() {
  const v = $('view'), {w, h, mx, my} = $('scene'), x = Math.max(mx, (v.clientWidth - w) / 2), y = Math.max(my, (v.clientHeight - h) / 2);
  $('scene').middle = [(v.scrollLeft + v.clientWidth / 2 - mx) / w, (v.scrollTop + v.clientHeight / 2 - my) / h];
  Object.assign($('world').style, {left: `${-x}px`, top: `${-y}px`, width: `${w + 2 * x}px`, height: `${h + 2 * y}px`});
  const l = v.scrollLeft - x - shift();
  return scene.size(measure(), [l, v.scrollTop - y, l + v.clientWidth, v.scrollTop - y + v.clientHeight], [-x, -y, w + x, h + y]);
}

// Build the drawing again only when what it's made from has changed.
function make(from, floor, build) {  // `floor` is what its floor alone depends on
  const key = JSON.stringify(from);
  if (key === made) return;
  const {clock = 0, glow = new Map(), dusk = new Map(), lit, ground, under} = scene ?? {};
  made = key;
  scene = Object.assign(build(), {clock, glow, dusk, lit, under: floor});
  scene.tick?.(0);  // it was built at time 0: put what moves where it is now, or the first picture has the trains back at their start
  if (under === floor && !scene.backdrop) scene.ground = ground;
  if (outside()) { const s = scene; s.air = dt => { cab.riding() ? snow.fall(dt) : snow.step(s, dt); if (s.site) daylight.step(dt); }; }
  if (scene.site) scene.hour = daylight.hour;
}

const ids = (c, a) => `data-chat="${esc(c.id)}"${a ? ` data-agent="${esc(a.id)}"` : ''}`;

// Labels are ordinary text over the drawing, so they stay sharp. They're also what the keyboard moves between.
// In a room, `heads` says who each belongs to, where one does, as {id, x, y}: those are kept off each other, faces and signs.
function label(rows, places, heads) {
  const tags = $('tags');
  tags.classList.toggle('busy', !!heads && heads.filter(Boolean).length > 3);  // with several about, they're short until pointed at
  sync(tags, rows);
  for (const tag of tags.querySelectorAll(':scope>.plate>.tag')) tag.style.maxWidth = '';  // measured whole
  if (tags.querySelector('.person:is(:hover,:focus-within)')) tags.classList.add('measure');  // one that's grown is measured short
  const all = [...tags.children], size = all.map(el => [el.offsetWidth, el.offsetHeight]), wide = scene.w * scene.zoom, side = zoom > 1 ? Infinity : Math.max(0, ($('view').clientWidth - wide) / 2);
  tags.classList.remove('measure');
  const at = places.map(([x, y], k) => {  // with everything in view, none hangs over the edge
    const half = size[k][0] / 2 + 6;
    return [Math.max(half - side, Math.min(wide + side - half, x)), y];
  });
  if (tags.classList.contains('floor')) clearSigns(all, size, at);
  all.forEach((el, k) => { if (!heads?.[k]) put(el, ...at[k]); });
  if (heads) keepApart(all, size, at, heads);
}
// Signs in a city or on the map, kept off each other with their pictures and buttons showing.
function clearSigns(all, size, at) {
  const signs = all.map((el, k) => {
    const [w, h] = size[k], tag = el.querySelector(':scope>.tag'), buttons = el.querySelector(':scope>.tbtns');
    return {el, tag, x: at[k][0], y: at[k][1], w, h, extra: buttons ? buttons.offsetWidth + 2 : 0, least: tag ? w - Math.max(0, tag.offsetWidth - 64) : w};
  });
  unstack(signs).forEach((s, k) => {
    if (s.tag && s.cut) s.tag.style.maxWidth = `${Math.floor(s.tag.offsetWidth - s.cut)}px`;
    s.el.style.setProperty('--lift', `${Math.round(s.lift)}px`);  // its post reaches down to where it stood
    at[k] = [s.x, s.y];
  });
}
function put(el, x, y) {
  el.put = [x, y, scene.zoom];
  el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translateX(-50%)`;
}
// While a zoom glides, labels just ride along. They're placed properly once it settles.
function ride() {
  for (const el of $('tags').children) if (el.put) {
    const [x, y, z] = el.put, k = scene.zoom / z;
    el.style.transform = `translate(${Math.round(x * k)}px,${Math.round(y * k)}px) translateX(-50%)`;
  }
}
let placed = {key: '', spots: new Map()};  // where the labels of people were last put
function keepApart(all, size, at, heads) {
  const z = scene.zoom, v = $('view'), s = $('scene'), wide = scene.w * z, tiny = $('tags').classList.contains('tiny');
  // Where they may go, from the scene's corner: what's in view when fitted, beside any chat windows. Zoomed in, anywhere.
  const near = zoom <= 1, left = near ? s.offsetLeft + shift() - v.scrollLeft : 0, up = near ? s.offsetTop - v.scrollTop : 400;
  const lo = near ? aside && !aside.fit && aside.left < wide ? 0 : -left : -400, hi = near ? aside && !aside.fit && aside.left < wide ? wide : (aside?.left ?? v.clientWidth) - left : wide + 400;
  const people = [], blocks = [];
  all.forEach((el, k) => {
    const [w, h] = size[k], [x, y] = at[k], head = heads[k];
    if (!head) return blocks.push({x: x - w / 2, y: y - (getComputedStyle(el).translate.includes('-100%') ? h : 0) + up, w, h});  // some stand on their spot
    if (tiny && !el.querySelector('.needs,.failed')) return void (put(el, x, y), el.firstElementChild.hidden = true);
    people.push({el, id: head.id, w, h, hx: head.x, hy: head.y + up, want: {x: x - w / 2, y: y + up}});
  });
  const key = JSON.stringify([z, lo, hi, up, blocks, people.map(o => [o.id, o.want, o.w, o.h])], (_, n) => typeof n === 'number' ? Math.round(n * 100) / 100 : n);
  if (key !== placed.key) {
    for (const o of people) {
      const was = placed.spots.get(o.id);
      if (was) o.prev = {x: o.want.x + was[0] * z, y: o.want.y + was[1] * z};
    }
    apart(people, blocks, z, lo, hi, near ? v.clientHeight : scene.h * z + 800);
    placed = {key, spots: new Map(people.map(o => [o.id, [(o.x - o.want.x) / z, (o.y - o.want.y) / z]]))};
  }
  for (const o of people) {
    const [dx, dy] = placed.spots.get(o.id), x = o.want.x + dx * z, y = o.want.y + dy * z, mid = x + o.w / 2;
    put(o.el, mid, y - up);
    // A line back to the person when the label had to move away
    const px = Math.max(x + 6, Math.min(o.hx, x + o.w - 6)), py = o.hy < y ? y : o.hy > y + o.h ? y + o.h : y + o.h / 2;
    const ey = o.hy + (o.hy < y ? 12 * z : o.hy > y + o.h ? -18 * z : 0), long = Math.hypot(o.hx - px, ey - py), line = o.el.firstElementChild;
    line.hidden = Math.hypot(dx, dy) * z < 6 || long < 14;
    if (!line.hidden) Object.assign(line.style, {left: `calc(50% + ${px - mid}px)`, top: `${py - y}px`, width: `${long}px`, transform: `rotate(${Math.atan2(ey - py, o.hx - px)}rad)`});
  }
}

// The chat buttons beside a label: in place of the window in front, and once one is open, beside it.
function chatButtons(a, c) {
  const old = c && archivable(c);  // only a building's sign has this one
  const id = esc(a.id), who = `Chat with ${a.label || a.name}`;
  return `<span class="tbtns"><button class="bubble-btn" data-win="${id}" title="${esc(who)}" aria-label="${esc(who)}">${windows.pic('bubble')}</button>${
    windows.any() && !windows.has(a.id) ? `<button class="plus" data-add="${id}" title="${esc(`${who} in another window`)}" aria-label="${esc(`${who} in another window`)}">${windows.pic('plus')}</button>` : ''}${
    old ? `<button class="arch" data-archive="${esc(old.id)}" title="Archive chat" aria-label="${esc(`Archive ${c.title}`)}">${windows.pic('archive')}</button>` : ''}</span>`;
}

const LEVEL = {needs: 'needs', failed: 'failed', idle: 'idle', quiet: 'quiet', dormant: 'dormant'};
// Every building has a sign on its roof with its name, in the colour of whoever needs you first. The rest is on its card.
function drawFloor() {
  const t = town === null ? null : cities().find(t => t.key === town), all = t ? fams.filter(f => f[0][0].home.key === town) : fams;
  const land = biomes.picked(), kind = t ? kindsOf(sizes(), land).get(town) : undefined, {n, dc, at, tie, look} = spread(all, tallView(), town, land, kind), stats = center.parts(), storeys = center.grow(rack.total());
  for (const place in spots) if (!family(place)) delete spots[place];
  const blocks = all.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(present(c)), looks: city.each(present(c))})));
  const block = new Map(blocks.map(b => [b.id, b]));
  const spans = all.flatMap(f => f.slice(1).map(([c]) => {
    const a = block.get(c.id), b = block.get(tie[c.id]);
    return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors.slice(0, b.floors.length)};  // as high as the lower of the two
  }));
  const {busy, failed} = t ? rack.of(t.chats) : {}, own = t && {group: TOWN + town, busy, failed};
  make(['city', hung(), land, kind, town, n, dc, blocks, spans, own ?? storeys], `city ${land} ${n} ${dc} ${blocks.map(b => [b.i, b.j])}`, () => city.build($('picture'), n, dc, blocks, spans, own, land, kind));
  center.dress(scene, stats);
  scene.dim = new Set(all.filter(f => f.every(([c]) => c.state === 'dormant')).map(f => f[0][0].id));
  resize();
  const wide = 224 * scene.zoom;  // from one building to the next in its row
  $('tags').className = `floor${wide < 270 ? ' slim' : ''}`;
  $('tags').style.setProperty('--most', `${Math.round(Math.max(56, Math.min(300, wide - 40)))}px`);
  const order = [...all].sort((p, q) => scene.tops[p[0][0].id].up - scene.tops[q[0][0].id].up);
  const rows = order.map(f => {
    const c = f[0][0], worst = f.map(([m]) => m).sort((p, q) => rank(hero(p)) - rank(hero(q)))[0], state = hero(worst).state, first = f.flatMap(([m]) => present(m)).sort((p, q) => rank(p) - rank(q))[0] ?? hero(worst), q = state === 'working' || state === 'thinking' ? total(c) : null;
    return [`card:${c.id}`, `<div class="plate house ${LEVEL[state] ?? ''}" ${ids(c)}>${badge(first, true)}<button class="tag ${LEVEL[state] ?? ''}" ${ids(c)} aria-label="${esc(`${c.title}, ${SAY[state]}, ${people(f.reduce((n, [m]) => n + present(m).length, 0))}, ${f.length > 1 ? sum(f, worst) : say(c)}`)}"><b>${esc(c.title)}</b>${q == null ? '' : `<span class="done"><i data-w="${q}"></i></span>`}</button>${chatButtons(yours(first) ? first : c.agents[0], c)}</div>`];
  });
  label([t ? [`runs:${t.key}`, runs(t)] : [`card:${center.ID}`, center.sign(stats)], ...rows], [scene.spot(...t ? scene.own : scene.center.sign), ...order.map(f => scene.spot(...scene.tops[f[0][0].id].at))]);
}
// What a repo's own data center is running, as the sign on it.
function runs(t) {
  const {busy, failed, said} = rack.of(t.chats);
  return `<button class="tag runs ${failed ? 'failed' : 'quiet'}" data-chat="${esc(TOWN + t.key)}" data-agent="${RUNS}" aria-label="${esc(`${t.repo} data center, ${said}`)}">${SERVER}<b>${onMap() ? busy : esc(said)}</b></button>`;
}
const TRAIN = 'train:', RUNS = 'runs', SERVER = '<svg viewBox="0 0 8 7" aria-hidden="true" shape-rendering="crispEdges"><path fill="#767b8d" d="M0 0h8v3H0zM0 4h8v3H0z"/><path fill="#7fd6bd" d="M1 1h2v1H1zM1 5h2v1H1z"/><path fill="#2c2a38" d="M4 1h3v1H4zM4 5h3v1H4z"/></svg>';

// The map of all the cities. Which chats are in one is for inside.
function drawMap() {
  const all = cities(), stats = center.parts(), {busy, failed} = rack.total();
  center.grow({busy, failed});
  forget(all.map(t => t.key));
  const from = all.map(t => ({key: t.key, k: t.chats.length, states: t.chats.map(c => hero(c).state), run: (({busy, failed}) => ({busy, failed}))(rack.of(t.chats))}));
  make(['map', hung(), biomes.picked(), from, busy, failed], 'map', () => map.build($('picture'), from, painted, live.ver));
  if (boarding && scene.plane) setTimeout(() => { if (boarding) fly(); });
  center.dress(scene, stats);
  scene.dim = new Set(all.filter(t => mood(t).look === 'dormant').map(t => TOWN + t.key));
  resize();
  if (cab.riding()) return;  // its signs are out of sight
  const z = scene.zoom, here = all.filter(t => scene.towns[t.key]), running = here.filter(t => { const {busy, failed} = rack.of(t.chats); return busy || failed; });  // a new city shows once it's painted
  $('tags').className = `floor map${z < .42 ? ' afar' : ''}`;
  $('tags').style.setProperty('--most', `${Math.round(Math.max(64, Math.min(230, 150 * z)))}px`);
  const signs = here.map(t => scene.spot(...scene.towns[t.key].sign));
  label([[`card:${center.ID}`, center.sign(stats)], ...running.map(t => [`runs:${t.key}`, runs(t)]), ...here.map(t => {
    const {look, said} = mood(t);
    const first = t.chats.flatMap(present).sort((p, q) => rank(p) - rank(q))[0];
    return [`town:${t.key}`, `<div class="plate" data-chat="${esc(TOWN + t.key)}">${first ? badge(first, true) : ''}<button class="tag ${look}" data-chat="${esc(TOWN + t.key)}" title="${esc(`${t.repo}, ${said}`)}" aria-label="${esc(`${t.repo}, ${count(t.chats.length, 'chat')}, ${said}`)}"><b>${esc(t.repo)}</b></button>${out(t)}</div>`];
  })], [scene.spot(...scene.center.sign), ...running.map(t => scene.spot(...scene.towns[t.key].hut)), ...signs]);
}
// There's more of the map to show than when it was last built. It fades in over what was there.
function painted() {
  if (!scene?.towns) return;
  made = '';
  if ($('office').hidden) return;
  const fade = dissolve($('picture'));
  draw();
  fade();
}
// How a building with several chats is doing.
function sum(fam, worst) {
  const all = fam.flatMap(([c]) => present(c)), busy = all.filter(a => a.state === 'working' || a.state === 'thinking').length;
  return `${hot(hero(worst)) || !busy ? say(worst) : `${busy} of ${all.length} working`} · ${fam.length} chats`;
}

const DARK = new Set(['idle', 'quiet', 'failed', 'done', 'dormant']);
// Someone with the room to themselves gets their own office. When a second one arrives it's the team room at once, but the
// way back takes a while on your own, or the room would flip each time a subagent comes and goes. Coming in, you see it settled.
const ALONE = 45_000;
let together = null;  // {chat, at}: when there was last more than one here
function solo(c, here) {
  if (here.length > 1) together = {chat: c.id, at: Date.now()};
  const left = together?.chat === c.id ? together.at + ALONE - Date.now() : 0;
  clearTimeout(solo.timer);
  if (here.length === 1 && left > 0) solo.timer = setTimeout(() => live.draw(), left + 20);
  return here.length === 1 && left <= 0;
}
let figures = new Map();  // agent id -> their figure in this room
function drawRoom(c) {
  const here = [...present(c), ...leavers(c)], own = solo(c, here);
  if (own) delete spots[c.id];  // places start again from the first, so the next team room is no bigger than it has to be
  const {spot, team} = places(c.id, here, own);
  const before = made;
  make(['room', c.id, team], `room ${c.id} ${roomSize(c.id, team)}`, () => exit.place(rack.place(furnish($('picture'), c.id, team))));
  figures = settle(c.id, here, spot, figures);
  scene.people = [...figures.values()];
  rack.dress(scene);
  if (made !== before) reroute(scene, scene.people, c.id);
  resize();
  act(scene, figures, c.id);
  const z = scene.zoom, {rows, at, heads} = tags(c, here, spot, scene);
  roomTags(z);
  label(rows.concat(scene.rack ? [[`tag:${rack.ID}`, rack.tag(c)]] : [], [['exit', exit.tag]]), at.concat(scene.rack ? [rack.top(scene)] : [], [exit.spot(scene)]), heads);
}
// Where everyone in a room sits.
function places(id, here, own) {
  if (own) delete spots[id];  // places start again from the first, so the next team room is no bigger than it has to be
  const spot = own ? {[here[0].id]: OWN} : {...seat(id, here.filter(a => !a.lead).map(a => a.id)), ...Object.fromEntries(here.filter(a => a.lead).map(a => [a.id, LEAD]))};
  return {spot, team: here.map(a => ({n: spot[a.id], off: DARK.has(a.state)}))};
}
// Their figures in the drawing. Whoever is walking carries on from where they were, going by `old`.
function settle(id, here, spot, old) {
  return new Map(here.map(a => {
    const {sit: [x, y], turn} = seatOf(id, spot[a.id]), was = old.get(a.id), p = was?.stands ? was : {x, y};
    Object.assign(p, {turn, a, n: spot[a.id], seat: a.id, art: who(a), lead: a.lead, hue: Number(a.hue) || 0});
    if (!p.stands) Object.assign(p, {image: picture(a), mark: a.state === 'working' ? '' : a.state === 'dormant' ? 'quiet' : a.state, pose: a.state === 'needs' || a.state === 'done' ? 'up' : ['idle', 'quiet', 'dormant'].includes(a.state) ? 'rest' : 'type'});
    return [a.id, p];
  }));
}
function roomTags(z) {
  $('tags').className = `room${z < 2.1 ? ' slim' : ''}${z < .8 ? ' tiny' : ''}`;  // labels say less as the room shrinks, to stay off the neighbours' faces
  $('tags').style.fontSize = `${Math.max(10.5, Math.min(14, 8.6 + 1.9 * z))}px`;
  $('tags').style.setProperty('--most', `${Math.max(56, Math.min(180, z < 2.1 ? 60 * z : 50 * z))}px`);
}
// The labels of those at their desks, the lead first: what they say, and where on `s` they go.
function tags(c, here, spot, s) {
  const order = here.filter(a => !away(a.id)).sort((p, q) => q.lead - p.lead || spot[p.id] - spot[q.id]);
  const seats = order.map(a => seatOf(c.id, spot[a.id]));
  return {at: seats.map(t => s.spot(...t.tag, 6)), heads: seats.map((t, k) => { const [x, y] = s.spot(...t.sit, 12); return {id: order[k].id, x, y}; }), rows: order.map(a => {
    const q = pct(a), said = [a.label, a.name, SAY[a.state], q == null ? '' : `${q}%`].filter(Boolean).join(', ');  // one line: the hover card says the rest
    return [`tag:${a.id}`, `<div class="tagbox person" ${ids(c, a)}><i class="lead" hidden></i>${badge(a, true)}<button class="tag ${LEVEL[a.state] ?? ''}" ${ids(c, a)} aria-label="${esc(said)}"><b>${name(a, a.label || short(a))}</b>${q == null ? '' : bar(q)}</button>${chatButtons(a)}</div>`];
  })};
}

// Every room of a building with several chats, branching off one another. Whoever comes and goes is shown on our floor, and only its rack is read.
let wings = new Map();  // chat id -> {scene, made, figures}, kept between drawings
function drawWings(c, fam) {
  if (scene?.house !== fam[0][0].id) scene = new Wings($('picture'), fam[0][0].id), wings = new Map();
  made = '';  // whatever is drawn next is built again
  const built = fam.map(([m, deep]) => {
    const ours = m.id === c.id, here = ours ? [...present(m), ...leavers(m)] : present(m), {spot, team} = places(m.id, here, here.length === 1);
    const place = deep ? s => s : exit.place;  // only the first room's door leads out, the others open on a corridor
    const f = wings.get(m.id) ?? {canvas: document.createElement('canvas'), figures: new Map()}, key = JSON.stringify(team), fresh = key !== f.made;
    if (fresh) {
      const {clock = 0, glow = new Map()} = f.scene ?? {};
      Object.assign(f, {made: key, scene: Object.assign(place(rack.place(furnish(f.canvas, m.id, team))), {clock, glow})});
    }
    wings.set(m.id, Object.assign(f, {deep, id: m.id, c: m, here, spot, dormant: m.state === 'dormant', figures: settle(m.id, here, spot, f.figures)}));
    Object.assign(f.scene, {people: [...f.figures.values()], each: null, over: null, tick: null});
    if (ours) {
      rack.dress(f.scene);
      if (fresh) reroute(f.scene, f.scene.people, m.id);
      act(f.scene, f.figures, m.id);
    } else if (f.scene.rack) f.scene.rack.thing.name = rack.lights(0, 0, f.scene.rack.side);
    return f;
  });
  figures = wings.get(c.id).figures;
  scene.arrange(built, c.id);
  resize();
  const z = scene.zoom, rows = [], at = [], heads = [];
  for (const f of built) f.scene.zoom = z;  // so what's asked of a room is in the drawing's own measure, before it's first drawn
  roomTags(z);
  for (const f of built) {
    const on = tags(f.c, f.here, f.spot, f.scene), ours = f.id === c.id;
    rows.push([`wing:${f.id}`, `<div class="tagbox wingbox${f.deep ? '' : ' root'}" ${ids(f.c)}>${badge(hero(f.c), true)}<button class="tag wing${f.deep ? '' : ' root'}${ours ? ' here' : ''} ${LEVEL[hero(f.c).state] ?? ''}" ${ids(f.c)}${ours ? ' aria-current="true"' : ''} title="${esc(`${f.c.title}, ${say(f.c)}`)}" aria-label="${esc(`${f.c.title}, ${say(f.c)}`)}"><b>${f.deep ? '' : CROWN}${esc(f.c.title)}</b></button>${chatButtons(yours(hero(f.c)) ? hero(f.c) : f.c.agents[0])}</div>`], ...on.rows);
    at.push(scene.from(f, f.scene.spot(0, 0, 70)), ...on.at.map(p => scene.from(f, p)));  // its sign goes over the corner of its back walls
    heads[rows.length - on.rows.length - 1] = null;
    on.heads.forEach((h, k) => { const [x, y] = scene.from(f, [h.x, h.y]); heads[rows.length - on.rows.length + k] = {id: h.id, x, y}; });
    if (ours && f.scene.rack) rows.push([`tag:${rack.ID}`, rack.tag(f.c)]), at.push(scene.from(f, rack.top(f.scene)));
    if (f.scene.exit) rows.push(['exit', exit.tag]), at.push(scene.from(f, exit.spot(f.scene)));
  }
  label(rows, at, rows.map((_, k) => heads[k]));
}

function drawCenter() {
  const stats = center.parts(), ids = stats.map(p => p.id), work = rack.servers(rooms()), chats = work.map(v => v.c.id);
  make(['center', ids, chats], `center ${Math.ceil(chats.length / 4)}`, () => exit.place(center.room($('picture'), ids, chats)));
  scene.work = work.length ? work : [{busy: 0, failed: 0}];
  center.dress(scene, stats);
  scene.tick(0);
  resize();
  const z = scene.zoom;
  $('tags').className = `room dc ${center.detail(z, dot.size)}`;
  $('tags').style.setProperty('--most', `${Math.min(150, 66 * z)}px`);
  label([...stats.map(p => [`tag:${p.id}`, center.tag(p)]), ...(work.length ? work : [null]).map((v, k) => [`run:${v?.c.id ?? ''}`, rack.serverTag(v)]), ['exit', exit.tag]],
    [...stats.map(p => scene.spot(...center.front(p.id), 4)), ...scene.servers.map((_, k) => scene.spot(...center.serverFront(k), 4)), exit.spot(scene)]);
}

const nested = deep => deep ? ` data-deep="${Math.min(deep, 3)}"` : '';
function row(a, c, deep) {
  const q = pct(a), word = hot(a) || a.state === 'idle' || a.state === 'dormant' || q == null && (a.state === 'quiet' || a.state === 'waiting');
  return `<button class="wr ${a.state === 'needs' ? 'at' : a.state === 'failed' ? 'bad' : ''}${c.state === 'dormant' ? ' dormant' : ''}"${nested(deep)} ${ids(c, a)}>${face(a)}<b>${esc(job(a))}</b><em>${
    word ? SAY[a.state] : q == null ? '' : `${q}%`}</em><small>${name(a, short(a))}: ${esc(line(a))}</small>${q == null ? '' : bar(q)}</button>`;
}
function drawSide() {
  if (inCenter()) return sync($('side'), [...rack.everyone(rooms()), ...center.parts().map(p => [`st:${p.id}`, center.section(p)])]);
  if (onMap()) {
    const urgent = ['needs', 'failed', '', 'dormant'];
    return sync($('side'), cities().map(t => ({t, m: mood(t)})).sort((p, q) => urgent.indexOf(p.m.look) - urgent.indexOf(q.m.look) || q.t.chats.length - p.t.chats.length).map(({t, m}) =>
      [`town:${t.key}`, `<div class="repo"><button class="town ${m.look}" data-chat="${esc(TOWN + t.key)}"><b>${esc(t.repo)}</b><em>${count(t.chats.length, 'chat')}</em><small>${m.said}</small></button>${out(t)}</div>`]));
  }
  // In a room, the chats started from it are listed below its own agents.
  const all = nest(rooms().filter(c => cur || town === null || homeOf(c.id) === town).sort((p, q) => rank(hero(p)) - rank(hero(q)) || Math.min(...p.agents.map(rank)) - Math.min(...q.agents.map(rank))));
  const from = all.findIndex(([c]) => c.id === cur), next = all.findIndex(([, deep], i) => i > from && deep <= all[from]?.[1]);
  const list = cur ? all.slice(from, next < 0 ? undefined : next).map(([c, deep]) => [c, deep - all[from][1]]) : all;
  sync($('side'), list.flatMap(([c, deep]) => {
    const t = total(c);
    return [[`h:${c.id}`, `<h2${nested(deep)}><span>${c.id === cur ? 'Working on' : `${deep ? '↳ ' : ''}${esc(c.title)}`}</span><em>${t == null ? '' : `${t}%`}</em>${c.id === cur ? '' : openChat(c)}</h2>`],
      ...present(c).sort((p, q) => Math.min(rank(p), 2) - Math.min(rank(q), 2)).map(a => [a.id, row(a, c, deep)])];
  }));
}

const since = a => `<span class="${hot(a) ? 'hot' : ''}">${SAY[a.state]}, <span data-since="${a.state === 'idle' || a.state === 'dormant' ? a.last : a.since}"></span></span>`;
const doing = a => `<p class="act ${hot(a) ? 'hot' : ''}">${a.state === 'working' || a.state === 'thinking' ? 'Now: ' : ''}${esc(a.act)}${a.state === 'working' && a.at ? ` <span class="ago" data-since="${a.at}"></span>` : ''}</p>`;
const progress = q => `<div class="big">${bar(q)}<b>${q}%</b></div>`;
function where(a) {
  const k = current(a);
  return k < 0 ? `All ${a.steps.length} steps done` : `Step ${k + 1} of ${a.steps.length}: ${esc(a.steps[k].t)}`;
}

function facts(a) {
  const w = a.where;
  const rows = [...w ? [['Repo', w.repo, w.path], ['Branch', w.branch, w.path], ['Worktree', w.worktree ?? 'main folder', w.path]] : [], ['Model', a.model_name, a.model], ['Effort', a.effort]];
  return `<dl class="facts">${rows.filter(r => r[1]).map(([what, s, more]) => `<dt>${what}</dt><dd${more && more !== s ? ` tabindex="0">${esc(s)}${full(more)}` : `>${esc(s)}`}</dd>`).join('')}</dl>`;
}

let shown;  // whose details were last drawn
const enter = (el, from, ms = 220) => calm() || el.animate([{opacity: 0, transform: from}, {opacity: 1, transform: 'none'}], {duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)'});
function drawPanel() {
  const rk = sel === rack.ID && !!room();  // the rack's list takes the place of an agent's details
  const c = sel && rooms().find(x => x.agents.some(a => a.id === sel)), a = c && agent(sel), q = a && pct(a);
  if (!a && !rk) sel = null;
  const out = list || !!a || rk, was = !$('drawer').classList.contains('shut');
  $('drawer').classList.toggle('shut', !out);
  $('drawer').inert = !out;
  $('list').textContent = out ? 'Hide list' : 'Show list';
  $('list').setAttribute('aria-expanded', out);
  if (!out) return;  // it slides away with what it showed
  const [show, hide] = a || rk ? [$('panel'), $('side')] : [$('side'), $('panel')], swap = show.hidden;
  hide.hidden = true;
  show.hidden = false;
  if (was && swap) enter(show, `translateX(${a || rk ? 28 : -28}px)`);
  else if (was && (a || rk) && sel !== shown) enter(show, 'translateX(10px)');
  shown = sel;
  if (rk) return sync($('panel'), rack.panel(room()));
  if (!a) return;
  sync($('panel'), [
    ['top', `<div class="top">${face(a)}<div><h2>${a.label ? esc(a.label) : name(a)}</h2>${a.label ? `<p>${name(a)}</p>` : ''}<p>${since(a)}</p><p>${esc(c.title)}</p>${c.from ? `<p>from ${esc(c.from.title)}</p>` : ''}</div><button id="close" aria-label="Close details">×</button></div>`],
    ['job', `<p class="job">${esc(job(a))}</p>`],
    ...a.about ? [['about', `<p class="about">${esc(a.about)}</p>`]] : [],
    ['open', `<p class="acts"><button${a.asks > 0 || a.offer ? ' class="answer"' : ''} data-win="${esc(a.id)}">${a.asks > 0 || a.offer ? 'Answer' : 'Chat'}</button>${
      openChat(c)}</p>`],
    ['facts', facts(a)],
    ['now', a.state === 'needs' ? `<div class="ask"><b>${esc(a.act)}</b>${a.asks > 0 || a.offer ? `<p><button data-win="${esc(a.id)}">Answer it in the chat</button></p>` : '<p>Answer it in the chat.</p>'}</div>` : doing(a)],
    ...controls(a, c),
    ['steps', q == null ? '<p class="act">No steps listed, so no progress bar.</p>' : `<div>${progress(q)}${steps(a)}</div>`],
    ['report', `<div>${report(a)}</div>`],
    ['files', `<div>${files(a)}</div>`],
    ['story', `<div><h3>What happened</h3>${story(a, 30)}</div>`]]);
}

// A room's card lists everyone in it, whoever needs you first. A worker's card is about that worker.
const mini = a => `<div class="tr">${face(a)}<div><b>${name(a, short(a))}</b><span class="${hot(a) ? 'hot' : ''}">${SAY[a.state]}</span><p>${esc(line(a))}</p>${pct(a) == null ? '' : bar(pct(a))}</div></div>`;
function tipFor(c, a) {
  if (a) return `<div><div class="tt">${face(a)}<div><h3>${name(a)}</h3>${since(a)}</div></div><p class="job">${esc(job(a))}</p>${a.about ? `<p class="about">${esc(a.about)}</p>` : ''}${
    pct(a) == null ? '' : `${progress(pct(a))}<p>${where(a)}</p>`}${doing(a)}</div>`;
  const fam = cur ? [] : family(c.id) ?? [], here = present(c).sort((p, q) => rank(p) - rank(q));
  if (fam.length > 1) {
    const all = fam.length > 9 ? [...fam].sort(([p], [q]) => rank(hero(p)) - rank(hero(q))).slice(0, 8) : fam;
    return `<div><h3>${esc(c.title)}</h3><p class="act">${fam.length} chats</p>${all.map(([m, deep]) => `<div class="fl"${all === fam ? nested(deep) : ''}><b>${m === c ? 'Main chat' : esc(m.title)}</b><span class="${hot(hero(m)) ? 'hot' : ''}">${esc(say(m))}</span></div>`).join('')}${all === fam ? '' : `<p class="act">and ${fam.length - 8} more, click to see all</p>`}</div>`;
  }
  return `<div><h3>${esc(c.title)}</h3>${here.slice(0, 6).map(mini).join('')}${here.length > 6 ? `<p class="act">and ${here.length - 6} more, click to see all</p>` : ''}</div>`;
}
// A repo's card: how many chats it has, and whoever needs you. Or, for its data center, what's running.
function cityCard(t, what) {
  if (what === RUNS) {
    const {said, failed, lines} = rack.of(t.chats), more = lines.length - 5;
    return `<div><p${failed ? ' class="failed"' : ''}>${esc(said)}</p>${lines.slice(0, 5).map(r => `<p class="why">${esc(r.title || 'A command')}${r.state === 'failed' ? ' (failed)' : ''}</p>`).join('')}${more > 0 ? `<p class="why">and ${more} more</p>` : ''}</div>`;
  }
  const {look, said} = mood(t), waits = t.chats.flatMap(present).filter(a => a.state === 'needs');
  return `<div><p>${count(t.chats.length, 'chat')}</p><p class="${look}">${look === 'needs' ? said : look === 'dormant' ? 'All dormant' : look === 'failed' ? `${said}, none need you` : 'None need you'}</p>${waits.slice(0, 3).map(a => `<p class="why">${name(a)}: ${esc(a.act)}</p>`).join('')}</div>`;
}
function drawTip() {
  const t = $('tip'), stats = tip?.chat === center.ID, repo = tip && cityOf(tip.chat), c = tip && (stats || repo || chat(tip.chat)), rk = tip?.agent === rack.ID, a = tip?.agent && (stats || rk || (repo ? rack.of(repo.chats).lines.length > 0 : agent(tip.agent)));
  const id = tip && (tip.agent ?? tip.chat), same = e => repo ? e.dataset.chat === tip.chat && e.dataset.agent === tip.agent : (e.dataset.agent ?? e.dataset.chat) === id, tagged = tip && [...$('tags').children].find(same), drawn = tip && !repo && !(!cur && family(id)?.length > 1) && scene?.box(id);  // a big building's card goes by its label, and so does a city's
  const spots = tagged ? [tagged, ...tagged.querySelectorAll('.leave,.tbtns')].map(e => e.getBoundingClientRect()).filter(r => r.width) : [];
  if (tagged?.querySelector('.tbtns')?.offsetWidth === 0) {  // buttons that come out on pointing: leave them their room
    const r = spots[0];
    spots.push({left: r.left - 34, top: r.top, right: r.right + 66, bottom: r.bottom});
  }
  if (drawn) {
    const {left: l, top: u} = corner();
    spots.push({left: l + drawn[0], top: u + drawn[1], right: l + drawn[2], bottom: u + drawn[3]});
  }
  const was = t.classList.contains('on'), on = !!c && spots.length > 0 && !(tip.agent && !a);
  t.classList.toggle('on', on);
  if (!on) return;  // it fades out with what it said
  t.classList.toggle('brief', !!repo);
  sync(t, [['tip', repo ? cityCard(repo, tip.agent) : stats ? tip.agent?.startsWith('run:') ? rack.serverCard(rooms(), tip.agent.slice(4)) : center.card(center.parts(), tip.agent) : rk ? rack.card(c) : tipFor(c, a)]]);
  const b = spots, all = $('office').getBoundingClientRect(), edge = $('view').getBoundingClientRect().right - all.left, w = t.offsetWidth, h = t.offsetHeight;
  const left = Math.min(...b.map(r => r.left)) - all.left, right = Math.max(...b.map(r => r.right)) - all.left;
  const top = Math.min(...b.map(r => r.top)) - all.top, bottom = Math.max(...b.map(r => r.bottom)) - all.top;
  let x = right + 4, y = top;
  if (x + w > edge - 8) x = left - w - 4;
  if (x < 8) {  // no room on either side, so go above or below
    x = Math.min(edge - w - 8, (left + right - w) / 2);
    y = top - h - 8 >= 8 ? top - h - 8 : bottom + 8;
  }
  t.classList.toggle('glide', was);  // from one to the next, but not across the page from where it last was
  t.style.transform = `translate(${Math.round(Math.max(8, x))}px,${Math.round(Math.max(8, Math.min(all.height - h - 8, y)))}px)`;
}

// Pointing at someone, their label or their row lights up all three.
function light() {
  for (const e of $('office').querySelectorAll('[data-chat]')) {
    const {chat: c, agent: a} = e.dataset;
    e.classList.toggle('hl', !!hover && (cur ? (c || cur) === hover.chat : main(c) === main(hover.chat)) && (!a || !hover.agent || a === hover.agent) || !!a && a === sel);
  }
  const lit = (cur ? hover?.agent ?? sel : hover && main(hover.chat)) ?? undefined;
  if (!scene || scene.lit === lit) return;
  exit.open(scene.wing?.(fams && main(cur)).scene ?? scene, lit === exit.ID);
  scene.lit = lit;  // the drawing brings the light up and down by itself
}

export function draw() {
  fams = families(rooms());
  const c = room();
  if (!onMap()) boarding = false;
  if (cab.riding() && !onMap()) getOff();  // they went somewhere else, or the last chat closed
  if (cur && !inCenter() && !c) return go(null);  // the chat left while we were in its room
  if (grouped && c) moveTo(homeOf(c.id));  // however we got to its room, it's in its own repo's city
  if (!cur && town !== null && !cities().some(t => t.key === town)) {  // the last chat of this repo left
    if (!moving) return go(null, null);
    moveTo(null);
  }
  rack.watch(c?.id ?? rack.ALL);
  const had = $('scene').contains(document.activeElement);
  $('view').classList.toggle('inside', !!cur);
  $('back').hidden = !cur;
  $('to-map').hidden = !cab.riding() && (!!cur || town === null);
  views();
  $('by-repo').hidden = !!cur || town !== null;
  $('fly').hidden = !onMap();
  $('hour').hidden = !onMap();
  $('weather').hidden = $('weather-on').hidden = !outside();
  for (const id of ['tags', 'side']) $(id).toggleAttribute('data-fade', grouped);
  leaving(c, !cur && town !== null ? cities().find(t => t.key === town) : null);
  const fam = c && family(c.id);
  if (!(fam?.length > 1)) wings.clear();  // their canvases go back once we've left
  fam?.length > 1 ? drawWings(c, fam) : c ? drawRoom(c) : inCenter() ? drawCenter() : onMap() ? drawMap() : drawFloor();
  if (had && document.activeElement === document.body) $('view').focus({preventScroll: true});  // the focused desk has left
  $('empty').hidden = rooms().length > 0 || inCenter();
  drawSide();
  drawPanel();
  light();
  drawTip();
  if (!cab.riding()) scene.draw();  // from a train nobody sees the map, and painting it takes a while
  sky.over(outside() && !cab.riding() ? scene : null);
  sky.follow();
  wake();
}

function moveTo(key) {
  town = key;
  key === null ? sessionStorage.removeItem('town') : sessionStorage.setItem('town', key);
}
// Going in, the map or the city grows and fades around what you picked. Coming out, the city or the room shrinks back into it.
// `id` is the room to go to, or null for the city of `into`, or for the map when that's null too.
let moving = false;
function go(id, into = !id ? town : grouped && id !== center.ID ? homeOf(id) : null) {
  const level = (room, t) => +(t !== null) + +!!room, inward = level(id, into) > level(cur, town), left = town, mark = (room, t, map) => !map ? main(room) : room === center.ID ? room : TOWN + t;
  const was = cur, v = $('view'), old = $('picture'), at = old.getBoundingClientRect(), from = corner(), stage = v.parentElement.getBoundingClientRect();
  const riding = !!(id && was && id !== was && family(id)?.length > 1 && main(id) === main(was));  // to another room of the floor plan we're looking at
  const smooth = !riding && !calm() && scene && (was !== id || into !== town) && at.width && !v.parentElement.closest('[hidden]');
  let ghost, middle = inward && scene?.box(mark(id, into, !!scene.towns));
  if (smooth) {
    ghost = Object.assign(document.createElement('canvas'), {width: old.width, height: old.height, className: 'ghost'});
    ghost.getContext('2d').drawImage(old, 0, 0);
    if (!$('sky').hidden) ghost.getContext('2d').drawImage($('sky'), 0, 0, old.width, old.height);
    Object.assign(ghost.style, {left: `${at.left - stage.left}px`, top: `${at.top - stage.top}px`, width: `${at.width}px`, height: `${at.height}px`});
  }
  clear();
  settled();
  together = null;
  figures = new Map();
  cur = id;
  moveTo(into);
  // Coming into a building with one agent in it, their details are what you came for.
  const only = id && !was && family(id)?.length === 1 ? present(chat(id)) : [];
  sel = only.length === 1 ? only[0].id : null;
  hover = tip = null;
  if (sel) $('panel').scrollTop = 0;
  if (!riding) zoom = goal = 1, aim = null, recenter = true, aside = null, touched = false;
  id ? sessionStorage.setItem('room', id) : sessionStorage.removeItem('room');
  moving = true;
  live.draw();
  moving = false;
  if (sel) load([sel]);
  if (riding) requestAnimationFrame(() => requestAnimationFrame(() => reveal(id)));  // once the header's new height has resized the view
  if (!smooth) return;
  v.after(ghost);
  const slide = {duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)'}, centre = b => b && [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const now = corner(), home = !id && !inward && centre(scene.box(mark(was, left, !!scene.towns)));
  middle = centre(middle);
  if (middle) ghost.style.transformOrigin = `${middle[0] + from.left - at.left}px ${middle[1] + from.top - at.top}px`;
  // Where the building is on screen, so the room can shrink towards it.
  const to = home ? [now.left + home[0] - (at.left + at.width / 2), now.top + home[1] - (at.top + at.height / 2)] : [0, 0];
  ghost.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: id || inward ? `scale(${inward ? 2.4 : 1})` : `translate(${to[0]}px,${to[1]}px) scale(.25)`}], slide).onfinish = () => ghost.remove();
  const scale = id || inward ? 'scale(.8)' : 'scale(1.15)';
  $('scene').style.transformOrigin = home ? `${home[0]}px ${home[1]}px` : '';
  $('scene').animate([{opacity: 0, transform: scale}, {opacity: 1, transform: 'none'}], slide);
}
// Scrolls a room of the floor plan to the middle.
function reveal(id) {
  const r = scene?.wing?.(id);
  if (!r) return;
  const v = $('view'), at = corner(), seen = v.getBoundingClientRect(), z = scene.zoom;
  v.scrollBy({left: at.left + (r.x + r.w / 2) * z - seen.left - v.clientWidth / 2, top: at.top + (r.y + r.h / 2) * z - seen.top - v.clientHeight / 2, behavior: calm() ? 'auto' : 'smooth'});
}
const focus = (box, key, id) => [...$(box).querySelectorAll(`[data-${key}]`)].find(e => e.dataset[key] === id && e.tabIndex >= 0)?.focus();

export function visit(chatId, agentId) {
  if (cur !== chatId) go(chatId);
  sel = agentId;
  hover = tip = null;
  $('panel').scrollTop = 0;
  live.draw();
  load([sel]);
  $('close')?.focus({preventScroll: true});
}
function closePanel() {
  const was = sel, inside = $('panel').contains(document.activeElement);
  sel = null;
  live.draw();
  if (inside) focus(list ? 'side' : 'tags', 'agent', was);
}
// What the search goes to: someone in their room, with their details and chat open, or a repo's city. The Chat view goes to just the room.
export const repos = () => (fams = families(rooms()), cities());
export function toRoom(chatId) {
  if (chat(chatId) && cur !== chatId) go(chatId);
}
export function jump(chatId, agentId) {
  const c = chat(chatId), id = agentId ?? c?.agents[0].id;
  if (!c) return;  // it left while the results were up
  windows.shrink();
  visit(chatId, id);
  windows.open(id);  // last, so you can type to them straight away
}
export const toCity = key => go(null, grouped ? key : null);
export function jumpRepo(key) {
  if (!grouped) $('by-repo').click();  // only grouped by repo does one have a city
  go(null, key);
}
export function leave() {
  if (cab.riding()) return getOff(), live.draw();
  const was = cur ? main(cur) : TOWN + town, keys = document.activeElement.matches(':focus-visible');
  go(null, cur ? town : null);
  if (keys) focus('tags', 'chat', was);
}

// What an event is about: a label or a row, or else whatever is drawn under the pointer.
function under(e) {
  const el = e.target.closest?.('[data-chat]');
  if (el) return {chat: el.dataset.chat || cur, agent: el.dataset.agent, drawn: $('scene').contains(el)};
  if (e.target !== $('picture') || !scene || e.clientX === undefined) return null;
  const {left, top} = corner(), x = e.clientX - left, y = e.clientY - top;
  if (scene.wing) {  // pointing at another room is pointing at that chat; its rack is just part of it
    const on = scene.hit(x, y), ours = on?.chat === cur;
    if (!on || ours && on.agent === undefined) return null;
    return {chat: on.chat, agent: ours || on.agent !== rack.ID ? on.agent : undefined, drawn: true};
  }
  const id = cur && !inCenter() ? scene.who(x, y) ?? scene.what(x, y) : scene.what(x, y);  // in a room, what is furniture you can point at
  const ride = cur ? undefined : scene.train?.(x, y);
  if (ride === cab.PLANE || ride !== undefined && id === undefined) return {chat: TRAIN + ride, drawn: true};  // the plane is above the cities, and the trains are behind them
  return id === undefined ? null : cur ? {chat: cur, agent: id, drawn: true} : {chat: id, agent: id === TOWN + town ? RUNS : undefined, drawn: true};
}
function point(e) {
  if (e.type === 'focusin' && !e.target.matches(':focus-visible')) return;  // a mouse click, already covered by the pointer
  const on = /out|leave/.test(e.type) || e.target.closest?.('.wins') ? null : under(e), button = !!e.target.closest?.('.tbtns,.badge-pic'), same = on?.chat === hover?.chat && on?.agent === hover?.agent && !!tip === (!!on?.drawn && !button);
  $('view').classList.toggle('on', !!on?.drawn);
  $('view').classList.toggle('out', on?.agent === exit.ID);
  $('view').title = on?.chat === TRAIN + cab.PLANE ? `Ride this ${flier()}` : on?.chat.startsWith(TRAIN) ? `Ride this ${scene.trains.called}` : '';
  if (same) return;
  hover = on;
  tip = on?.drawn && !button && on.agent !== exit.ID && !(scene?.wing && !on.agent) &&  // a room there has its sign, and needs no card
     e.pointerType !== 'touch' && !$('view').classList.contains('drag') ? on : null;
  light();  // first: a label lit up may grow, and the card goes beside it as it then is
  drawTip();
}
function pick({chat: c, agent: a}) {
  if (a === exit.ID) return leave();
  if (c === TRAIN + cab.PLANE) return fly();
  if (c.startsWith(TRAIN)) return getOn(+c.slice(TRAIN.length));
  if (c.startsWith(TOWN)) return c === TOWN + town ? undefined : go(null, c.slice(TOWN.length));
  if (a?.startsWith('run:') && c === center.ID) return a.length > 4 ? visit(a.slice(4), rack.ID) : undefined;  // a task server: that chat's own rack
  if (a && c === center.ID) return;  // a gauge: all there is to know is in the list already
  a ? visit(c, a) : c === cur ? undefined : go(c);
}

// The button that shows a train or the plane from outside while you're on it, or from within again.
const views = () => { $('train-view').hidden = !cab.riding(), $('train-view').textContent = !cab.outside() ? 'OUTSIDE VIEW' : cab.flying() ? 'COCKPIT VIEW' : 'CAB VIEW'; };
// What flies here, which isn't always a plane.
const flier = () => biomes.biome(biomes.picked()).plane.called, named = () => { $('fly').textContent = `${flier()[0].toUpperCase()}${flier().slice(1)} ride`; };
// Into the plane, from inside a city too. That's by way of the map, once it's there.
let boarding = false;
function fly() {
  if (!onMap()) go(null, null);
  boarding = onMap() && !scene?.plane;
  if (scene?.plane) getOn(cab.PLANE);
}
// Into the cab of a train on the map, or the plane above it, and out again.
function getOn(n) {
  hover = tip = null;
  $('view').title = '';
  const names = new Map(cities().map(t => [t.key, t.repo])), could = cab.board(n, () => scene, names);
  $('view').parentElement.classList.toggle('riding', could);
  map.hide(could);
  $('no-cab').hidden = could;
  if (!could) $('no-cab').textContent = `This browser can't show the view from the ${n === cab.PLANE ? flier() : scene.trains.called}. It needs WebGL 2.`, setTimeout(() => { $('no-cab').hidden = true; }, 6000);
  live.draw();
}
function getOff() {
  cab.leave(), map.hide(false);
  made = '';  // the land may be another by now
  scene?.tick?.(0);
  $('view').parentElement.classList.remove('riding');
}

// The right-click menu on someone, their label or row, or a building's sign, which stands for its main chat.
function rightClick(e) {
  if (e.target.closest('.wins')) return;
  const on = under(e), c = on && rooms().find(c => on.agent ? c.agents.some(a => a.id === on.agent) : c.id === on.chat);
  const a = on?.agent ? c?.agents.find(a => a.id === on.agent) : c?.agents[0], id = a?.id;
  if (!a) return;
  e.preventDefault();
  hover = tip = null;
  drawTip();
  light();
  const opener = e.target.closest('button'), app = appLink(c);
  openMenu(e, on.agent ? called(a) : c.title, [
    ['Chat', () => windows.open(id, {opener})],
    ...windows.any() && !windows.has(id) ? [['Chat in another window', () => windows.open(id, {beside: true, opener})]] : [],
    ['Sidebar', () => visit(c.id, id)],
    ...app ? [['Claude app', () => {  // by way of a link like any other, which app.js opens
      const link = Object.assign(document.createElement('a'), {href: app, hidden: true});
      link.dataset.open = c.id;
      document.body.append(link);
      link.click();
      link.remove();
    }]] : [],
  ]);
}

export function start() {
  const o = $('office'), v = $('view');
  for (const kind of ['pointermove', 'pointerleave', 'focusin', 'focusout']) o.addEventListener(kind, point);
  o.addEventListener('click', e => {
    const panned = dragged > 5;
    dragged = 0;
    if (e.target.closest('.wins')) return;  // a chat looks after itself
    if (e.target.closest('#close')) return closePanel();
    if (e.target.closest('[data-leave-repo],[data-archive]')) return;  // it asks first, see controls.js
    if (panned && v.contains(e.target)) return;
    const chatting = e.target.closest('[data-win],[data-add]');
    if (chatting) return windows.open(chatting.dataset.win ?? chatting.dataset.add, {beside: !!chatting.dataset.add || e.ctrlKey || e.metaKey, opener: chatting});
    const on = under(e), keys = on && !on.agent && e.detail === 0;  // Enter or Space rather than a click
    if (on) pick(on);
    if (keys) $('tags').querySelector('button:not([tabindex="-1"])')?.focus();
    else if (!on && sel && v.contains(e.target)) closePanel();
  });
  o.addEventListener('contextmenu', rightClick);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || o.hidden || e.target.closest?.('select')) return;
    if (sel) closePanel();
    else if (cab.riding() || cur || town !== null) leave();
  });
  for (const kind of ['pointermove', 'pointerleave']) v.addEventListener(kind, e => {
    clouds.point(kind === 'pointermove' && e.pointerType !== 'touch' ? {x: e.clientX, y: e.clientY} : null);
  });
  v.addEventListener('pointerdown', e => {
    dragged = 0;
    if (e.pointerType === 'touch' || e.button) return;  // fingers scroll by themselves
    const {clientX: x, clientY: y} = e, {scrollLeft: l, scrollTop: t} = v;
    const drag = f => {
      dragged = Math.max(dragged, Math.abs(f.clientX - x) + Math.abs(f.clientY - y));
      if (dragged <= 5) return;
      v.classList.add('drag');
      touched = true;
      hover = tip = null;
      drawTip();
      light();
      v.scrollLeft = l - f.clientX + x;
      v.scrollTop = t - f.clientY + y;
      goal = zoom, aim = null;  // a drag takes over from a zoom still settling
    };
    const up = () => {
      v.classList.remove('drag');
      removeEventListener('pointermove', drag);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    addEventListener('pointermove', drag);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });
  v.addEventListener('scroll', () => {
    if (scene && look()) scene.draw(), sky.follow();
    drawTip();
  });
  // Zoom eases towards where it's been sent. Asking again while it moves just sends it further.
  let easing = 0, then = 0;
  const glide = at => {
    const dt = Math.min(.05, Math.max(.008, (at - then) / 1000));
    then = at;
    const left = Math.log(goal / zoom);
    if (calm() || cab.riding() || Math.abs(left) < .004) zoom = goal, easing = 0;  // from a train the map isn't drawn, so there's nothing to see
    else zoom *= Math.exp(left * (1 - Math.exp(-15 * dt))), easing = requestAnimationFrame(glide);
    if (easing) resize(), ride(), scene.draw(), sky.follow(), drawTip();  // on the way there, nothing is built or measured again
    else draw(), aim = null;
  };
  // Zooms to `to`, taking what's at `from` on the page to `at`. With neither, it's going back to fit.
  const zoomTo = (to, at, from = at) => {
    if (!scene) return;
    goal = within(to < 1.001 ? 1 : to);  // rounding can leave it a hair off fit
    touched = goal > 1;  // back to fitting, the room makes way by itself again
    if (goal === zoom && !easing && at === from) return;
    const {left, top} = corner();
    aim = at ? {x: at[0], y: at[1], u: (from[0] - left) / scene.zoom, v: (from[1] - top) / scene.zoom} : null;
    easing ||= requestAnimationFrame(glide);
  };
  const fit = () => zoomTo(1);
  const middle = () => { const r = v.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  $('zoom-out').onclick = () => zoomTo(goal / 1.3, middle());
  $('zoom-fit').onclick = fit;
  $('zoom-in').onclick = () => zoomTo(goal * 1.3, middle());

  // The wheel zooms around the pointer. A pinch on a trackpad arrives as a wheel with Ctrl held, in much smaller steps.
  v.addEventListener('wheel', e => {
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;  // sideways scrolls as usual
    e.preventDefault();
    const d = e.deltaY * [1, 33, 300][e.deltaMode], most = e.ctrlKey ? 25 : 200;
    zoomTo(goal * Math.exp(-Math.max(-most, Math.min(most, d)) * (e.ctrlKey ? .01 : .0018)), [e.clientX, e.clientY]);
  }, {passive: false});
  // Two fingers pinch and carry the picture with them. One finger scrolls by itself.
  let pinch = null;
  const fingers = e => {
    if (e.touches.length !== 2) return null;
    const [a, b] = e.touches;
    return {apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), at: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]};
  };
  for (const kind of ['touchstart', 'touchend', 'touchcancel']) v.addEventListener(kind, e => { pinch = fingers(e); }, {passive: true});
  v.addEventListener('touchmove', e => {
    const now = fingers(e);
    if (!now || !pinch) return;
    e.preventDefault();
    zoomTo(goal * now.apart / pinch.apart, now.at, pinch.at);
    pinch = now;
  }, {passive: false});
  v.addEventListener('dblclick', e => { if (!under(e)) fit(); });
  addEventListener('keydown', e => {
    if (e.key === '0' && !o.hidden && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input,textarea,select')) fit();
  });
  $('list').onclick = () => {
    list = $('drawer').classList.contains('shut');
    localStorage.setItem('list', list);
    if (!list) sel = null;
    live.draw();
  };
  $('to-map').onclick = leave;
  const turn = () => { cab.step(!cab.outside()), views(); };
  $('train-view').onclick = turn;
  $('fly').onclick = fly;
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'v' && cab.riding() && !o.hidden && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input,textarea,select')) turn();
  });
  const pressed = () => $('by-repo').setAttribute('aria-pressed', grouped);
  pressed();
  $('by-repo').onclick = () => {
    const fade = dissolve($('picture'));
    grouped = !grouped;
    localStorage.setItem('by-repo', grouped);
    pressed();
    go(null, null);
    fade();
  };
  // The weather that there is in this biome. What was chosen is kept for where it makes sense, and elsewhere it's left to chance.
  const offer = () => {
    const kept = localStorage.getItem('weather') ?? 'random';
    menu($('weather'), weather.kinds(), weather.icon);
    $('weather').value = weather.kinds().some(([k]) => k === kept) ? kept : 'random';
  };
  offer(), weather.pick($('weather').value);
  const play = on => {
    localStorage.setItem('weather-on', on);
    $('weather-on').setAttribute('aria-pressed', on);
    $('weather-on').title = on ? 'Turn the weather off' : 'Turn the weather on';
    $('weather').classList.toggle('off', !on);
    weather.play(on);
  };
  play(localStorage.getItem('weather-on') !== 'false');
  $('weather-on').onclick = () => play($('weather-on').getAttribute('aria-pressed') !== 'true');
  $('weather').onchange = e => { localStorage.setItem('weather', e.target.value); weather.pick(e.target.value); play(true); };
  document.addEventListener('biome', () => {
    const had = $('weather').value;
    offer();
    if ($('weather').value !== had) weather.pick($('weather').value), $('weather-on').getAttribute('aria-pressed') === 'true' || weather.play(false);
  });
  menu($('daylight'), daylight.TIMES, clock.icon);
  $('daylight').value = localStorage.getItem('daylight') ?? 'real';
  daylight.pick($('daylight').value);
  $('daylight').onchange = e => { localStorage.setItem('daylight', e.target.value); daylight.pick(e.target.value); };
  named();
  document.addEventListener('biome', () => {  // the cities have other places on other land, so the train that's ridden there is gone too
    if (cab.riding()) getOff();
    named();
    if (o.hidden || cur) return;  // in a room nothing changes
    const fade = dissolve($('picture'));
    go(null);
    fade();
  });
  clock.start();
  $('cast').innerHTML = Object.entries(STYLES).map(([k, {label: said}]) => `<option value="${k}">${said}</option>`).join('');
  $('cast').value = chosen();
  $('cast').onchange = e => { choose(e.target.value); live.draw(); };
  ready.then(() => scene?.draw()), grown(() => { if (!cab.riding()) scene?.draw(); });
  wake = run(() => o.hidden || cab.riding() ? null : scene, calm);  // on a train, the cab keeps the map going
  const again = () => { if (!o.hidden && live.ver) draw(); };
  document.addEventListener('usage', again);
  document.addEventListener('trains', again);
  new ResizeObserver(again).observe(v);
}

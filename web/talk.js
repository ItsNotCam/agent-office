// The data behind each conversation: fetches it from the office a piece at a time (server/talk.py) and folds the events into what the page draws.
// The page's own feed says when an agent did something, so nothing is fetched while nothing happens.
import {live, called} from './common.js';

const threads = new Map();  // agent id -> its conversation
const LOOK = 400;  // ms between looks at whether anything changed
const BUSY = new Set(['working', 'thinking', 'quiet', 'needs', 'waiting']);

export const who = id => {
  for (const c of live.chats ?? []) for (const a of c.agents) if (a.id === id) return {a, c};
  return null;
};
const get = id => threads.get(id) ?? threads.set(id, {id, events: [], notes: [], asks: [], early: [], fns: new Set(), items: [], ready: false, error: null, more: false, loading: false}).get(id);
export const thread = id => get(id);
const tell = t => { t.items = fold(t); for (const fn of [...t.fns]) fn(); };

// What would make the conversation look different, as far as the feed knows
const sign = id => {
  const w = who(id);
  if (!w) return 'gone';
  const {a, c} = w;
  return JSON.stringify([a.state, a.last, a.at, a.calls, a.act, a.note, a.way, a.stop, a.lead ? c.agents.map(b => b.asks) : a.asks]);
};

async function ask(id, more) {
  const r = await fetch('/api/chat?' + new URLSearchParams({id, ...more}));
  if (!r.ok) throw new Error(r.status === 404 ? 'This chat isn\'t in the office any more.' : 'The office didn\'t answer.');
  return r.json();
}

// Get what's new, or the latest piece the first time
function refresh(t) {
  if (t.busy) { t.again = true; return t.busy; }
  t.sign = sign(t.id);
  return t.busy = (async () => {
    try {
      for (let behind = true; behind;) {
        const got = await ask(t.id, t.file ? {after: t.to, file: t.file} : {});
        if ('from' in got) Object.assign(t, {events: got.events, from: got.from, more: got.more});  // the start, or another file than before
        else t.events = t.events.concat(got.events);
        Object.assign(t, {file: got.file, to: got.to, lead: got.lead, notes: got.notes, asks: got.asks, ready: true, error: null});
        behind = got.behind;
      }
    } catch (e) {
      t.error = e instanceof TypeError ? 'The office isn\'t running.' : e.message;
      t.sign = null;  // try again at the next look
    }
    t.busy = null;
    tell(t);
    if (t.again) { t.again = false; return refresh(t); }
  })();
}

export function older(id) {
  const t = get(id);
  if (!t.more || t.loading) return Promise.resolve();
  t.loading = true;
  const file = t.file;
  return ask(id, {before: t.from, file}).then(got => {
    if (got.file === file && t.file === file) Object.assign(t, {events: got.events.concat(t.events), from: got.from, more: got.more});
  }, () => {}).then(() => { t.loading = false; tell(t); });
}

let timer;
export function follow(id, fn) {
  const t = get(id);
  t.fns.add(fn);
  refresh(t);
  timer ??= setInterval(() => {
    for (const t of threads.values()) if (t.fns.size && !t.busy && t.sign !== sign(t.id)) refresh(t);
  }, LOOK);
  return () => {
    t.fns.delete(fn);
    if (!t.fns.size) threads.delete(id);  // opened again, it starts at the end again
    if (!threads.size) { clearInterval(timer); timer = undefined; }
  };
}

/* ---------- sending ---------- */
async function post(path, body) {
  try {
    const r = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify(body)});
    const got = await r.json();
    if (r.ok) return got;
    return {error: got.error === 'pair' ? 'Pair this browser first.' : sentence(got.error)};
  } catch {
    return {error: 'The office isn\'t running.'};
  }
}
const sentence = s => { s = String(s || 'That didn\'t work'); return s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.'); };

export const pictureAt = name => `/api/paste?n=${encodeURIComponent(name)}`;
// Hands the office a picture for a message. Returns {name} or {error}.
export async function paste(file) {
  if (file.size > 10 * 2 ** 20) return {error: 'A picture can be up to 10 MB.'};
  try {
    const r = await fetch('/api/paste', {method: 'POST', headers: {'Content-Type': 'application/octet-stream', 'X-Office': '1'}, body: file}), got = await r.json();
    return r.ok ? got : {error: got.error === 'pair' ? 'Pair this browser first.' : sentence(got.error)};
  } catch { return {error: 'The office isn\'t running.'}; }
}

let sent = 0;
export async function say(id, text, pictures = []) {
  const t = get(id), mine = {id: `new${++sent}`, text, pasted: pictures, at: Date.now()};
  t.early.push(mine);
  tell(t);
  const got = await post('/api/note', {id, text, pictures});
  t.early = t.early.filter(m => m !== mine);
  if (!got.error && !t.notes.some(n => n.n === got.n)) t.notes = [...t.notes, {n: got.n, text, pasted: pictures, at: mine.at, sent: null}];
  tell(t);
  return got.error ?? null;
}
export async function answer(key, a) {
  const got = await post('/api/answer', {id: key, ...a});
  if (got.error) return got.error;
  for (const t of threads.values()) if (t.asks.some(k => k.key === key)) { t.asks = t.asks.filter(k => k.key !== key); tell(t); }
  return null;
}
export const stop = async id => (await post('/api/stop', {id})).error ?? null;

/* ---------- from events to what's drawn ---------- */
const span = ms => ms < 1000 ? '' : ms < 60e3 ? `${Math.round(ms / 1000)} s` : ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : `${Math.floor(ms / 3600e3)} h ${Math.round(ms % 3600e3 / 60e3)} min`;
const image = (id, e) => (e.images ?? []).map(p => ({src: `/api/chat/image?${new URLSearchParams({id, at: e.o, n: p.n})}`, w: p.w, h: p.h, alt: 'Image'}));
const pasted = m => (m.pasted ?? []).map(n => ({src: pictureAt(n), alt: 'Image you sent'}));
const WORDS = {bash: ['Ran', 'command'], read: ['Read', 'file'], edit: ['Edited', 'file'], write: ['Wrote', 'file'], search: ['Searched', 'time'], web: ['Looked at', 'page'], helper: ['Sent', 'message'], other: ['Used', 'other tool']};

function summary(calls) {
  if (calls.length === 1) return calls[0].title;
  const count = new Map();
  for (const c of calls) {
    const seen = count.get(c.tool) ?? count.set(c.tool, new Set()).get(c.tool);
    seen.add(['read', 'edit', 'write'].includes(c.tool) && c.path || c.id);  // the same file twice is one file
  }
  const parts = [...count].map(([tool, {size: n}]) => `${WORDS[tool][0]} ${n} ${WORDS[tool][1]}${n === 1 ? '' : 's'}`);
  return parts.map((p, i) => i ? p[0].toLowerCase() + p.slice(1) : p).join(', ');
}

function fold(t) {
  const w = who(t.id), a = w?.a, items = [], results = new Map(), noted = new Set();
  const name = w && !a.lead ? w.c.agents[0].name : '';
  let start = null, briefed = t.lead, over = null, work = null, last = -1;
  for (const e of t.events) if (e.k === 'result') results.set(e.id, e);
  t.events.forEach((e, i) => { if (['over', 'user', 'end', 'lead'].includes(e.k)) last = i; });  // a call before this that has no result won't get one
  const push = item => { work = null; items.push(item); return item; };
  const finish = () => {  // a turn's last reply comes as several rows, each saying it's the last
    if (over && start && over.at - start >= 60e3) push({id: over.id, kind: 'end', text: `Finished in ${span(over.at - start)}`});
    if (over) start = over = null;
  };
  const alive = !!a && BUSY.has(a.state);
  const notes = new Map(t.notes.map(n => [n.n, n]));
  const user = (n, extra) => ({id: `n${n.n}`, kind: 'user', text: n.text, at: n.at, images: pasted(n), via: 'page', delivery: n.sent && Date.now() - n.sent < 8000 ? 'delivered' : undefined, ...extra});

  t.events.forEach((e, i) => {
    const id = `e${e.o}.${e.i}`;
    if (['user', 'lead', 'note', 'news', 'end'].includes(e.k)) finish();
    if (e.k === 'user') {
      start = e.at;
      if (!briefed && !t.more) push({id, kind: 'brief', from: name, md: e.text});
      else push({id, kind: 'user', text: e.text, at: e.at, images: image(t.id, e)});
      briefed = true;
    } else if (e.k === 'lead') {
      start ??= e.at;
      push({id, kind: 'brief', from: name, md: e.text});
    } else if (e.k === 'note') {
      start ??= e.at;
      const mine = (e.notes ?? []).map(n => notes.get(n)).filter(n => n && !noted.has(n.n));
      for (const n of mine) { noted.add(n.n); push(user(n)); }
      if (!e.notes?.length) push({id, kind: 'user', text: e.text, at: e.at, images: pasted(e), via: 'page'});
    } else if (e.k === 'news') start ??= e.at;
    else if (e.k === 'say') push({id, kind: 'say', md: e.md, at: e.at});
    else if (e.k === 'end') {
      push({id, kind: 'end', text: e.text});
      if (e.cut) start = null;
    } else if (e.k === 'over') {
      over = {id, at: e.at};
    } else if (e.k === 'call') {
      const r = results.get(e.id), going = !r && alive && i > last;
      if (e.helper !== undefined) {
        const one = {id: r?.agent ?? w?.c.agents.find(b => !b.lead && b.title === e.helper)?.id ?? e.id, title: e.helper}, at = items.at(-1);
        if (at?.kind === 'team') at.agents.push(one); else push({id, kind: 'team', agents: [one]});
        return;
      }
      if (e.questions) {
        if (r?.answers) push({id, kind: 'answered', rows: r.answers});
        else if (!going) push({id, kind: 'end', text: 'A question went unanswered'});
        return;
      }
      if (e.plan) { push({id, kind: 'say', md: e.plan, at: e.at}); return; }
      const {k, o, i: _, at, name: tool, ...call} = e, {k: k2, o: o2, i: i2, at: until, id: id2, images: __, line, ...res} = r ?? {};
      const row = {...call, title: call.title, ok: r ? r.ok : going ? null : false, took: r ? span(until - at) : '', ...res, ok: r ? r.ok : going ? null : false};
      if (r?.images) row.images = image(t.id, r);
      if (!r && !going) row.output = 'This was stopped before it finished.';
      if (!work) { push({id: `w${e.id}`, kind: 'work', calls: [], from: at}); work = items.at(-1); }
      work.calls.push(row);
      work.until = Math.max(work.until ?? 0, until ?? at);
    }
  });
  finish();
  for (const it of items) if (it.kind === 'work') {
    it.running = it.calls.some(c => c.ok === null);
    it.sum = summary(it.calls);
    it.took = it.running ? '' : span(it.until - it.from);
    delete it.from; delete it.until;
  }

  // Messages from the page that the transcript doesn't show: those still on their way go last, and any other where it was delivered
  const first = t.events.find(e => e.at)?.at ?? 0;
  const times = new Map(t.events.map(e => [`e${e.o}.${e.i}`, e.at]));
  for (const n of t.notes) {
    if (noted.has(n.n) || !n.sent || n.sent < first) continue;
    let at = items.length;
    while (at > 0 && (items[at - 1].at ?? times.get(items[at - 1].id) ?? 0) > n.sent) at--;
    items.splice(at, 0, user(n));
  }
  for (const k of t.asks) {
    const by = k.agent !== t.id && who(k.agent);
    items.push({id: `a${k.key}`, kind: 'ask', ask: k.key, what: k.what, tool: k.tool, title: k.title, why: k.why, text: k.text, by: by ? called(by.a) : '', questions: k.questions});
  }
  if (a?.state === 'needs' && !a.asks && !a.offer && !t.asks.length) items.push({id: 'elsewhere', kind: 'elsewhere', text: a.act});
  for (const n of t.notes) if (!n.sent && !noted.has(n.n)) items.push(user(n, {delivery: {step: 'step', wake: 'waking'}[a?.way] ?? 'turn'}));
  for (const m of t.early) items.push({id: m.id, kind: 'user', text: m.text, at: m.at, images: pasted(m), via: 'page', delivery: 'sending'});
  return items;
}

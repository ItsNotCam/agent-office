// CPU, GPU and RAM as three rings in the header. Adds itself to the page: needs only usage.css and GET /api/usage.
// Every reading is also passed on in `usage`, with a "usage" event on the document, for the data center.
const EVERY = 2000, OLD = 5000, HIGH = 90, CALM = 85;  // once high, a ring stays high until it drops below CALM

const gb = n => +(n / 2 ** 30).toFixed(1);
const held = r => r.used != null && r.total ? `${gb(r.used)} of ${gb(r.total)} GB` : '';
const DETAIL = {
  cpu: r => [`${r.threads} threads, the busiest at ${r.top}%`],
  ram: r => [`${held(r)} in use`],
  gpu: r => [r.name, [held(r) && `${held(r)} of its memory`, r.temp != null && `${r.temp} °C`].filter(Boolean).join(', '),
    r.pct === 0 && 'Idle, so checked less often to let it power down.'],
};

const speak = lines => lines.map(t => t.replace(/\.$/, '')).join('. ');

function detail(key, all) {
  const r = all[key], more = all.igpu;
  const lines = r.state === 'ok' ? DETAIL[key](r)
    : r.state === 'asleep' ? [r.name, 'Powered down to save energy. Checking its use would wake it.']
    : r.state === 'starting' ? ['Getting the first reading.'] : [`No reading. ${r.why ?? ''}`];
  if (key === 'gpu' && more?.state === 'ok') lines.push(`Built-in AMD: ${more.pct}%, ${held(more)}`);
  return lines.filter(Boolean);
}

function make(tag, attrs = {}, ...kids) {
  const svg = /^(svg|circle|text)$/.test(tag);
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

function ring(key, label) {
  const circle = (cls, r, more) => make('circle', {class: cls, cx: 21, cy: 21, r, ...more});
  const arc = circle('u-arc', 18, {pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100, transform: 'rotate(-90 21 21)'});
  const num = make('text', {x: 21, y: 25.2}, '…'), tag = make('span', {}, label);
  const el = make('div', {class: 'u starting', tabindex: 0, role: 'img', 'aria-label': `${label}, no reading yet`},
    make('svg', {viewBox: '0 0 42 42', 'aria-hidden': true}, circle('u-track', 18, {pathLength: 100}), circle('u-mid', 16), arc, num), tag);
  return {key, label, el, arc, num, tag, high: false, lines: ['Getting the first reading.'], head: label};
}

const rings = [ring('cpu', 'CPU'), ring('gpu', 'GPU'), ring('ram', 'RAM')];
const note = make('span', {class: 'u-old', hidden: ''}, 'Not updating');
const tip = make('div', {id: 'u-tip', hidden: '', 'aria-hidden': true});
const box = make('div', {class: 'usage', role: 'group', 'aria-label': 'How busy this laptop is'}, note, ...rings.map(r => r.el), tip);
const header = document.querySelector('header');
header.insertBefore(box, header.querySelector(':scope > .views'));

export const usage = {last: null, old: false};
let last = null, good = performance.now(), old = false, open = null, timer = 0, asking = false;

function draw() {
  for (const g of rings) {
    const r = last?.[g.key] ?? {state: 'starting'}, ok = r.state === 'ok';
    g.high = ok && r.pct >= (g.high ? CALM : HIGH);
    g.el.className = `u ${r.state}${g.high ? ' high' : ''}${r.pct === 100 ? ' full' : ''}`;
    g.num.textContent = ok ? `${r.pct}%` : {asleep: 'Off', starting: '…'}[r.state] ?? '–';
    g.arc.setAttribute('stroke-dashoffset', ok ? 100 - r.pct : 100);
    g.tag.textContent = g.high ? `${g.label}!` : g.label;
    g.lines = last ? detail(g.key, last) : ['Getting the first reading.'];
    if (old) g.lines.push(last ? 'Not updating: this is the last reading.' : 'Not updating.');
    const say = {ok: `${r.pct}%${g.high ? ', high' : ''}`, asleep: 'powered down', starting: 'no reading yet'}[r.state] ?? 'unavailable';
    g.head = `${g.label} ${say}`;
    // A meter must have a number, so without one the ring is a picture that says why.
    g.el.setAttribute('role', ok ? 'meter' : 'img');
    g.el.setAttribute('aria-label', ok ? g.label : `${g.head}. ${speak(g.lines)}`);
    for (const [k, v] of Object.entries({valuemin: 0, valuemax: 100, valuenow: r.pct, valuetext: `${say}. ${speak(g.lines)}`}))
      ok ? g.el.setAttribute(`aria-${k}`, v) : g.el.removeAttribute(`aria-${k}`);
  }
  box.classList.toggle('old', old);
  note.hidden = !old;
  if (open) show(open);
}

function show(g) {
  open = g;
  tip.replaceChildren(make('b', {}, g.head), ...g.lines.map(t => make('p', {}, t)));
  tip.hidden = false;
  const at = g.el.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(at.left + at.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`;
  tip.style.top = `${at.bottom + 8}px`;
}
function hide() {
  open = null;
  tip.hidden = true;
}
for (const g of rings) {
  g.el.onpointerenter = g.el.onfocus = () => show(g);
  g.el.onpointerleave = g.el.onblur = () => {  // the mouse moving off doesn't close what the keyboard opened
    const on = rings.find(r => r.el.matches(':focus-visible'));
    on ? show(on) : hide();
  };
}
addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
addEventListener('resize', hide);

async function ask() {
  clearTimeout(timer);
  if (document.hidden || asking) return;
  asking = true;
  let next = EVERY;
  try {
    const r = await fetch('/api/usage', {signal: AbortSignal.timeout(4000)});
    if (!r.ok) throw new Error(r.status);
    const got = await r.json();
    if (got.cpu.state === 'starting') next = 400;
    // After a break the first answers are empty; what's on screen can stay until there are real ones.
    last = Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v.state === 'starting' && last?.[k] || v]));
    good = performance.now();
    old = false;
  } catch {
    old = performance.now() - good > OLD;
  }
  asking = false;
  draw();
  Object.assign(usage, {last, old});
  document.dispatchEvent(new Event('usage'));
  if (!document.hidden) timer = setTimeout(ask, next);
}
document.addEventListener('visibilitychange', ask);  // which stops there while the tab is hidden
ask();

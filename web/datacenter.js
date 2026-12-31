// The data center: a building that's always in the city and shows how this computer is doing. Inside, every rack is a gauge.
import {bar, esc} from './common.js';
import * as rack from './rack.js';
import {Scene} from './scene.js';
import {usage} from './usage.js';

export const ID = 'datacenter';
const FULL = 90, LOW = 15;  // percent: when a drive or the memory is nearly full, and a battery nearly empty
const HOT = {CPU: 96, GPU: 88, Memory: 85, SSD: 78, Drive: 58, 'AMD graphics': 96};  // °C, near where each kind starts slowing down to protect itself

const size = n => n >= 1000 * 2 ** 30 ? `${(n / 2 ** 40).toFixed(1)} TB` : `${+(n / 2 ** 30).toFixed(n < 100 * 2 ** 30 ? 1 : 0)} GB`;
const rate = n => n >= 2 ** 20 ? `${(n / 2 ** 20).toFixed(n < 100 * 2 ** 20 ? 1 : 0)} MB/s` : `${Math.round(n / 1024)} KB/s`;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Everything there is to show, as [{id, label, value, pct, hot, note, rows: [[name, value, pct, hot]]}]. `alert` says what needs a look.
export function parts() {
  const u = usage.last ?? {}, ok = k => u[k]?.state === 'ok' ? u[k] : null, none = k => !u[k] || u[k].state === 'starting' ? '…' : 'No reading';
  const {pct: cpuPct} = ok('cpu') ?? {}, cpu = ok('cpu'), ram = ok('ram'), gpu = ok('gpu'), igpu = ok('igpu'), moved = ok('moved'), bat = ok('battery');
  const temps = [...ok('temps')?.all ?? [], ...gpu?.temp != null ? [{name: 'GPU', temp: gpu.temp}] : []].map(t => ({...t, hot: t.temp >= HOT[t.name]}));
  const temp = name => temps.find(t => t.name === name), hottest = temps.find(t => t.hot), degrees = t => t ? `${t.temp} °C` : '';
  const drives = [...ok('disks')?.all ?? [], ...ok('shares')?.all ?? []], full = drives.find(d => d.pct >= FULL), drive = full ?? drives[0];
  const out = [
    {id: 'cpu', label: 'CPU', value: cpu ? `${cpuPct}%` : none('cpu'), pct: cpuPct, hot: temp('CPU')?.hot, note: degrees(temp('CPU')),
      rows: cpu ? [['Threads', cpu.threads], ['Busiest thread', `${cpu.top}%`], ...temp('CPU') ? [['Temperature', degrees(temp('CPU')), null, temp('CPU').hot]] : []] : []},
    {id: 'gpu', label: 'GPU', value: gpu ? `${gpu.pct}%` : u.gpu?.state === 'asleep' ? 'Off' : none('gpu'), pct: gpu?.pct, hot: temp('GPU')?.hot, note: gpu ? degrees(temp('GPU')) : u.gpu?.state === 'asleep' ? 'to save energy' : '',
      rows: [...u.gpu?.name ? [['Card', u.gpu.name]] : [], ...u.gpu?.state === 'asleep' ? [['Status', 'Powered down to save energy']] : [],
        ...gpu?.total ? [['Its memory', `${size(gpu.used)} of ${size(gpu.total)}`]] : [], ...temp('GPU') ? [['Temperature', degrees(temp('GPU')), null, temp('GPU').hot]] : [],
        ...igpu ? [['Built-in AMD', `${igpu.pct}%`]] : []]},
    {id: 'ram', label: 'Memory', value: ram ? `${ram.pct}%` : none('ram'), pct: ram?.pct, hot: ram?.pct >= FULL, note: ram ? `${size(ram.used)} of ${size(ram.total)}` : '',
      rows: ram ? [['In use', `${size(ram.used)} of ${size(ram.total)}`], ...ram.swap_total ? [['Swap', `${size(ram.swap)} of ${size(ram.swap_total)}`]] : []] : []},
    {id: 'disk', label: 'Storage', value: drive?.pct != null ? `${drive.pct}%` : none('disks'), pct: drive?.pct, hot: !!full, note: drive?.pct != null ? `${size(drive.free)} free` : '', many: true,
      rows: [...drives.map(d => [d.name, d.pct == null ? "Can't be reached" : `${size(d.free)} free of ${size(d.total)}`, d.pct, d.pct >= FULL]),
        ...moved ? [['Reading', rate(moved.read)], ['Writing', rate(moved.write)]] : []]},
    {id: 'net', label: 'Network', value: '', note: moved ? `↓ ${rate(moved.down)}` : none('moved'), rows: moved ? [['Down', rate(moved.down)], ['Up', rate(moved.up)]] : []},
    {id: 'cooling', label: 'Cooling', value: '', hot: !!hottest, note: hottest ? `${hottest.name} ${degrees(hottest)}` : ok('fans') ? `${Math.max(...u.fans.all.map(f => f.rpm))} rpm` : degrees(temps[0]),
      rows: [...temps.map(t => [t.name, degrees(t), null, t.hot]), ...(ok('fans')?.all ?? []).map(f => [f.name, f.rpm ? `${f.rpm} rpm` : 'Stopped'])]},
    ...bat?.pct != null ? [{id: 'battery', label: 'Battery', value: `${bat.pct}%`, pct: bat.pct, hot: bat.pct <= LOW && bat.status === 'Discharging', note: bat.status,
      rows: [['Status', bat.status], ...bat.watts ? [['Power', `${bat.watts} W`]] : []]}] : []];
  const alert = usage.old ? 'Not updating' : full ? `${full.name} ${full.pct}% full` : hottest ? `${hottest.name} is hot, ${degrees(hottest)}` : ram?.pct >= FULL ? `Memory ${ram.pct}% full`
    : out.at(-1).id === 'battery' && out.at(-1).hot ? `Battery ${bat.pct}%` : '';
  return Object.assign(out, {alert, cpu: cpuPct ?? 0});
}

export function up() {
  const s = usage.last?.up?.seconds;
  if (s == null) return '';
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24;
  return `Up ${d ? `${count(d, 'day')}${h ? ` ${count(h, 'hour')}` : ''}` : h ? count(h, 'hour') : count(Math.floor(s / 60), 'minute')}`;
}

const icon = id => `<span class="ic ic-${id}" aria-hidden="true"></span>`;

// ---------- the building ----------

// What's shown on the building itself: a column of lights on its front for each of these.
const GAUGES = ['cpu', 'gpu', 'ram', 'disk'], SHORT = {cpu: 'CPU', gpu: 'GPU', ram: 'RAM', disk: 'Disk'};
function gauges(all) {
  return GAUGES.map(id => {
    const p = all.find(q => q.id === id);
    return {id, label: SHORT[id], value: p?.value === 'No reading' ? '–' : p?.value ?? '–', pct: p?.pct ?? 0, hot: !!p?.hot};
  });
}
// Its name, for a sign like the others have.
export const sign = all => `<button class="tag ${all.alert ? 'failed' : 'quiet'}" data-chat="${ID}" aria-label="${esc(['Data center', all.alert, ...gauges(all).map(g => `${g.label} ${g.value}`)].filter(Boolean).join(', '))}"><b>${esc(all.alert || 'Data center')}</b></button>`;

// The building grows a storey for every four things the chats are running, up to three.
const STOREY = 14;
let storeys = 0, running = {busy: 0, failed: 0};
export function grow(now) {
  running = now;
  return storeys = Math.min(3, Math.ceil(now.busy / 4));
}
export function hall(s, x, y, center = 'dc') {  // `center` is what its sprites' names begin with
  const put = (name, z, k) => Object.assign(s.put(name, x, y, {solid: false, z}), {group: ID, order: x + y + 3 + k * .001});
  s.center = {hall: put(center, 1, 0), ...Object.fromEntries(GAUGES.map((id, k) => [id, put(`${center}-${id}-0`, 1, k + 1)])), roof: put(`${center}-roof-0`, 31 + STOREY * storeys, 9),
    up: Array.from({length: storeys}, (_, k) => put(`${center}-up-0-0`, 31 + STOREY * k, 5 + k)), sign: [x + 1.5, y + 1.5, 31 + STOREY * storeys + 12]};
  Object.defineProperty(s.center, 'name', {value: center});  // not one of its parts, so it doesn't show up among them
}
// A small one that belongs to one city: a lit window for each thing its chats are running, and a storey for every four.
// `sign` is the spot above it, `foot` the one in front of it, and `spin` turns the fan on its roof while anything runs.
export function small(s, x, y, z, group, {busy, failed}, center = 'dc') {
  const tall = Math.max(1, Math.min(3, Math.ceil(busy / 4))), put = (name, up, k) => Object.assign(s.put(name, x, y, {solid: false, z: z + up}), {group, order: x + y + 3 + k * .001});
  put(center, 0, 0);
  for (let k = 0; k < tall; k++) put(`${center}-up-${Math.max(0, Math.min(4, busy - 4 * k))}-${+(failed > 0)}`, 30 + STOREY * k, 1 + k);
  const roof = put(`${center}-roof-0`, 30 + STOREY * tall, 9);
  return {sign: [x + 1.5, y + 1.5, z + 42 + STOREY * tall], foot: [x + 3, y + 3, z], spin: () => { roof.name = `${center}-roof-${busy ? turn(s) : 0}`; }};
}
// Shows the latest readings on the building or, inside, on the racks.
export function dress(s, all) {
  const alert = all.alert && !usage.old;
  if (s.center) {
    const {name} = s.center;
    s.center.hall.name = alert ? `${name}-hot` : name;
    s.center.up.forEach((t, k) => { t.name = `${name}-up-${Math.max(0, Math.min(4, running.busy - 4 * k))}-${+(running.failed > 0)}`; });
    for (const g of gauges(all)) s.center[g.id].name = `${name}-${g.id}-${g.hot ? 'hot-' : ''}${g.pct ? Math.max(1, Math.round(g.pct * 6 / 100)) : 0}`;
  }
  for (const p of all) {
    const t = s.racks?.[p.id], hot = p.hot ? 'hot-' : '';
    if (!t || p.id === 'net' || p.id === 'cooling') continue;
    t.name = p.id === 'battery' ? `battery-${hot}${Math.ceil(p.pct / 20)}` : `gauge-${p.id}-${hot}${p.pct ? Math.max(1, Math.round(p.pct / 10)) : 0}`;
  }
  s.hot = all.find(p => p.id === 'cooling').hot ? 'hot-' : '';
  s.speed = 3 + all.cpu / 12;  // the fans turn faster when the CPU is busy
}
export const turn = s => Math.floor(s.clock * (s.speed ?? 3)) % 2;

// ---------- the server room ----------

const S = 12, SPOTS = {cpu: [1, 1], gpu: [4, 1], ram: [7, 1], disk: [1, 7], net: [4, 7], cooling: [7, 7], battery: [10, 7]};  // far enough apart that no label covers a rack
const FIRST = {net: 'gauge-net', cooling: 'cooling-0', battery: 'battery-0'};
// Task servers stand in rows of four in front of the gauges, clear of their labels. More rows make the room bigger, still square.
const server = k => [1 + 3 * (k % 4), 13 + 3 * Math.floor(k / 4)];
export function room(canvas, ids, chats) {
  const S = server(Math.max(0, chats.length - 1))[1] + 2;
  const s = new Scene(canvas, S, S);
  for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) s.lay((y === 4 || y === 5) && x > 0 && x < S - 1 ? 'raised-vent' : 'raised', x, y);
  for (let v = 0; v < S; v++) s.lay('lip-r', v, S + .06), s.lay('lip-l', S + .06, v);
  s.put('corner', 0, 0, {solid: false}).order = -10;
  for (let u = 0; u < S; u++) {
    if (u < S - 3 || u === S - 1) s.put('wall-r', u, 0, {solid: false}).order = -10;
    s.put('wall-l', 0, u, {solid: false}).order = -10;
  }
  s.put('door-r', S - 3, 0, {solid: false}).order = -10;
  s.racks = {};
  for (const id of ids) {
    const [x, y] = SPOTS[id];
    s.racks[id] = Object.assign(s.put(FIRST[id] ?? `gauge-${id}-0`, x, y), {group: id});
  }
  s.servers = (chats.length ? chats : ['']).map((id, k) => Object.assign(s.put('rack-0-0-0-r', ...server(k)), {group: `run:${id}`}));
  const [x, y] = SPOTS.net, blink = s.put('blink-0', x, y, {solid: false, on: 1});
  s.easy = true;  // nothing here moves fast enough to need more pictures a second
  s.tick = () => {
    s.racks.cooling.name = `cooling-${s.hot ?? ''}${turn(s)}`;
    blink.name = `blink-${Math.floor(s.clock * 5) % 2}`;
    s.work?.forEach((v, k) => { s.servers[k].name = rack.lights(v.busy, v.failed); });
  };
  return s;
}
// How much the labels say, so that no two ever overlap at `z` screen pixels to one of the drawing's. Neighbours are 48 of those
// apart sideways and 24 down, and each kind of label is so many pixels high in its own lettering, `px` on the screen.
const ROOM = [[34, ''], [21, 'slim'], [17, 'slim bare']];  // everything, one line and a bar, one line. After that, just the icon.
export const detail = (z, px) => ROOM.find(([high]) => 24 * z >= high * px)?.[1] ?? 'slim icons';
export const serverFront = k => { const [x, y] = server(k); return [x + .5, y + 1.6]; };
export const front = id => [SPOTS[id][0] + 1, SPOTS[id][1] + 1.7];

// ---------- the words ----------

const at = p => `data-chat="${ID}" data-agent="${p.id}"`;
const line = ([name, value, pct, hot]) => `<p${hot ? ' class="hot"' : ''}><span>${esc(name)}</span><span>${esc(value)}</span></p>${pct == null ? '' : bar(pct)}`;
export const tag = p => `<div class="tag${p.hot ? ' failed' : ''}" ${at(p)}><b>${icon(p.id)}${p.label}${p.value ? ` ${p.value}` : ''}</b><small>${esc(p.note)}</small>${p.pct == null ? '' : bar(p.pct)}</div>`;
export const section = p => `<div class="st${p.hot ? ' bad' : ''}" ${at(p)}><h3>${icon(p.id)}${p.label}<em>${p.value}</em></h3>${p.pct == null || p.many ? '' : bar(p.pct)}${p.rows.map(line).join('')}</div>`;
export const card = (all, id) => {
  const one = id && all.find(p => p.id === id);
  return one ? `<div class="st${one.hot ? ' bad' : ''}"><h3>${icon(one.id)}${one.label}<em>${one.value}</em></h3>${one.pct == null || one.many ? '' : bar(one.pct)}${one.rows.map(line).join('')}</div>`
    : `<div class="st"><h3>Data center</h3>${all.alert ? `<p class="hot">${esc(all.alert)}</p>` : ''}${all.filter(p => p.value || p.note).map(p => line([p.label, [p.value, p.note].filter(Boolean).join(', '), p.pct, p.hot])).join('')}</div>`;
};

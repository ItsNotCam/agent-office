// How long a picture takes, shown over the scene when the settings ask for it: on the processor, on the graphics card, and both together.
import {$} from './common.js';

const KEY = 'timing', KEEP = 1000, PER = 1e6;  // the numbers change once a second, by what took place in it
let wanted = localStorage.getItem(KEY) === '1', from = 0, shown = '';
const spent = new Map();  // by what's drawn: {cpu, gpu, n, seen, card, waiting}
export const timed = () => wanted;
export function time(on) {
  wanted = on, from = 0, shown = '', spent.clear();
  localStorage.setItem(KEY, +on);
  $('timing').hidden = !on;
}

// Draws a picture of `what`. With `gl` the card's own time is asked for too, and comes some pictures later. A canvas in 2D can't tell.
export function during(what, draw, gl) {
  if (!wanted) return draw();
  const mine = spent.get(what) ?? spent.set(what, {cpu: 0, gpu: 0, n: 0, told: 0, waiting: []}).get(what);
  if (gl && mine.gl !== gl) Object.assign(mine, {gl, card: gl.getExtension('EXT_disjoint_timer_query_webgl2'), waiting: []});
  const {card, waiting} = mine, off = card && gl.getParameter(card.GPU_DISJOINT_EXT);  // the card was busy with something else, so its times are wrong
  while (waiting.length && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
    const q = waiting.shift();
    if (!off) mine.gpu += gl.getQueryParameter(q, gl.QUERY_RESULT) / PER, mine.told++;
    gl.deleteQuery(q);
  }
  const q = card && waiting.length < 8 ? gl.createQuery() : null, start = performance.now();
  if (q) gl.beginQuery(card.TIME_ELAPSED_EXT, q);
  try { return draw(); } finally {
    if (q) gl.endQuery(card.TIME_ELAPSED_EXT), waiting.push(q);
    const now = performance.now();
    mine.cpu += now - start, mine.n++;
    say(now);
  }
}
const ms = v => `${v.toFixed(1)} ms`;
function say(now) {
  from ||= now;
  if (now - from < KEEP) return;
  // The rooms and the sky over them are drawn apart, so what each second took is shared among the pictures of the one drawn most.
  const all = [...spent.values()], most = Math.max(...all.map(o => o.n)), cpu = all.reduce((sum, o) => sum + o.cpu, 0) / most, told = all.filter(o => o.told), gpu = told.length ? told.reduce((sum, o) => sum + o.gpu / o.told * o.n, 0) / most : null;
  const rows = [['CPU', ms(cpu)], ['GPU', gpu === null ? 'n/a' : ms(gpu)], ['Total', gpu === null ? ms(cpu) : ms(cpu + gpu)], ['FPS', Math.round(most / (now - from) * 1000)]], html = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  if (html !== shown) $('timing').innerHTML = shown = html;
  from = now;
  for (const [what, o] of spent) o.n ? Object.assign(o, {cpu: 0, gpu: 0, n: 0, told: 0}) : spent.delete(what);
}

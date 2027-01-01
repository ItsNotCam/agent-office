// Times how a biome's map comes up and is drawn, with the page's own code, and sends the numbers back. See speed.py.
const {biome: BIOME, repos: MANY, frames: FRAMES} = await (await fetch('/ask')).json();
if (localStorage.getItem('biome') !== BIOME) localStorage.clear(), localStorage.setItem('biome', BIOME), await fetch('/again'), location.reload(), await new Promise(() => {});  // so that its sprites are asked for from the start, as on the real page
const W = 1920, H = 1200, out = {}, rest = ms => new Promise(go => setTimeout(go, ms)), turn = () => new Promise(go => requestAnimationFrame(() => setTimeout(go)));
const [{build}, sheets, city, plots, {families}, daylight, {biome}] = await Promise.all(['map', 'sheet', 'city', 'plots', 'families', 'daylight', 'biomes'].map(m => import(`/${m}.js`)));
const {ready, sheet} = sheets;

// ---------- waiting for the graphics card ----------

// The card works on its own after a drawing has returned, so a frame only counts once something was read back from it.
const gl = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('webgl2'), dot = new Uint8Array(4);
if (gl) gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()), gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
const small = Object.assign(document.createElement('canvas'), {width: 1, height: 1}), dab = small.getContext('2d');
function settle(canvas) {
  if (!gl) return void canvas.getContext('2d').getImageData(0, 0, 1, 1);
  dab.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1), gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0), gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
}
const info = gl?.getExtension('WEBGL_debug_renderer_info');
out.card = gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'none';

// ---------- a scene as the page shows it ----------

const canvas = document.body.appendChild(document.createElement('canvas'));
const fit = s => { const zoom = Math.max(.3, Math.min(W / s.w, H / s.h, 2.4)); s.size(zoom, [0, 0, s.w * zoom, s.h * zoom], [0, 0, s.w * zoom, s.h * zoom]); };
const there = s => sheets.loaded && (!s.waiting || s.whole);  // drawn with all its sprites
const frame = s => { const from = performance.now(); s.step(1 / 15), s.draw(), settle(s.canvas); return performance.now() - from; };
async function frames(s, n) {
  if (!FRAMES) return null;
  const all = [];
  for (let k = 0; k < n; k++) all.push(frame(s)), k % 5 || await turn();
  all.sort((a, b) => a - b);
  return [.5, .95, 1].map(f => +all[Math.min(n - 1, Math.floor(n * f))].toFixed(2));
}
const STATES = ['working', 'idle', 'needs', 'working', 'dormant', 'thinking', 'working', 'quiet', 'failed', 'working'], NAMES = ['web-shop', 'sales-reports', 'docs-site', 'photo-library', 'atlas', 'inbox', 'garden', 'radio', 'ledger', 'compass', 'harbour', 'kiln'];
const list = NAMES.slice(0, MANY).map((name, i) => { const k = [9, 6, 4, 3, 3, 2, 2, 1, 1, 1, 5, 2][i]; return {key: `/src/${name}`, k, states: Array.from({length: k}, (_, j) => STATES[(i * 3 + j) % 10]), run: {busy: (i * 5) % 4, failed: +(i === 4)}}; });

// ---------- the map ----------

let s, dirty = true;
const again = () => { dirty = true; };
(sheets.grown ?? (() => {}))(again), ready.then(again);
for (let n = 0; ; n++) {
  if (dirty) dirty = false, s = build(canvas, list, again), s.tick?.(0);
  fit(s), s.draw();
  if (there(s)) settle(canvas), out.seen ??= Math.round(performance.now());
  if (there(s) && s.backdrop?.reach) { out.first = Math.round(performance.now()); break; }  // since the page was asked for
  if (n > 5000) throw new Error('the map was never painted');
  await rest(2);
}
s.ease(9), await frames(s, 20);
const air = s.air;
out.day = await frames(s, FRAMES);
s.hour = daylight.hour, s.air = dt => daylight.step(dt), daylight.pick('night');
out.nightfall = await frames(s, 40), await frames(s, 20), out.night = await frames(s, FRAMES);
s.hour = null, s.air = air, daylight.pick('day');
out.sheet = +(sheet.width * sheet.height * 4 / 1048576).toFixed(1);

// ---------- the city, of the first kind if there are several ----------

const chats = Array.from({length: 12}, (_, k) => ({id: `chat-${k}`, title: `Chat ${k}`, state: 'working', from: null, agents: Array.from({length: 1 + k * 5 % 7}, (_, a) => ({id: `${k}-${a}`, state: STATES[(k * 7 + a) % 10], steps: [], name: `${a}`}))}));
const fams = families(chats), kind = Object.keys(biome(BIOME).kinds ?? {})[0], {n, dc, at, look} = plots.spread(fams, false, '/src/web-shop', undefined, kind);
const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(c.agents)})));
const from = performance.now(), t = city.build(canvas, n, dc, blocks, [], {group: 'town:/src/web-shop', busy: 2, failed: 0}, undefined, kind);
for (canvas.key = null, fit(t), t.draw(); !there(t); t.draw()) await rest(1);
settle(canvas), out.city = +(performance.now() - from).toFixed(1);
await frames(t, 20), out.cityDay = await frames(t, FRAMES), out.sheetAfter = +(sheet.width * sheet.height * 4 / 1048576).toFixed(1);
await fetch('/done', {method: 'POST', body: JSON.stringify(out)});

// The walkways of glass that join towers high over the sea floor: which ones, how high, and from which wall to which. The city, the map and the view from a
// train all ask here, so that each shows the same ones.
import {dice} from '../../dice.js';

// How far from the middle of a tower its wall is at storey `k`, towards [u, v], in tiles.
const SPIRE = [21, 21, 18.5, 18.5, 16, 16, 13.5, 13.5], ROUND = {drum: 1.28, lantern: 1.3, marquee: 1.3}, SQUARE = {temple: 1.19, spire: 1.3, pier: 1.3};
function wall(style, k, u, v) {
  if (ROUND[style]) return ROUND[style];
  const m = Math.max(Math.abs(u), Math.abs(v)), thin = Math.min(Math.abs(u), Math.abs(v)), half = style === 'spire' ? SPIRE[Math.min(k, 7)] / 16 : SQUARE[style] ?? 1.25;
  return style === 'pier' ? Math.min(half / m, .78 / Math.max(thin, 1e-3)) : Math.min(half / m, half * 1.72 / (Math.abs(u) + Math.abs(v)));
}
// How near [x, y] comes to the way from p to q.
const near = (x, y, p, q) => { const a = q.x - p.x, b = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * a + (y - p.y) * b) / (a * a + b * b))); return Math.hypot(p.x + a * t - x, p.y + b * t - y); };

// `towers` is [{x, y, n, style, tied}], with x, y its middle and n how many storeys it has, and `others` what else no walkway may go through. `tied` are
// those that have a walkway between them already. Gives [{from, to, k}]: its ends, and the storey it's at.
export function walks(towers, others = [], tied = () => false) {
  const pairs = [], links = new Map(), out = [], sides = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  towers.forEach((p, i) => towers.slice(i + 1).forEach(q => {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d > 4 && d < 11 && !tied(p, q) && ![...towers, ...others].some(o => o !== p && o !== q && near(o.x, o.y, p, q) < 1.5)) pairs.push({p, q, d});
  }));
  const most = Math.round(towers.length * .8);
  for (const {p, q, d} of pairs.sort((a, b) => a.d - b.d)) {
    if (out.length >= most) break;
    if ([p, q].some(t => (links.get(t) ?? 0) >= 2) || out.some(o => ![o.p, o.q].includes(p) && ![o.p, o.q].includes(q) && sides(p, q, o.p) !== sides(p, q, o.q) && sides(o.p, o.q, p) !== sides(o.p, o.q, q))) continue;
    const top = Math.min(p.n, q.n) - 1, k = Math.max(0, top - Math.floor(dice(`walk ${p.x} ${p.y} ${q.x} ${q.y}`) * 1.6)), u = (q.x - p.x) / d, v = (q.y - p.y) / d;
    const a = wall(p.style, k, u, v), b = wall(q.style, k, -u, -v);
    if (d - a - b < .4) continue;
    out.push({p, q, k, from: [p.x + u * a, p.y + v * a], to: [q.x - u * b, q.y - v * b]});
    for (const t of [p, q]) links.set(t, (links.get(t) ?? 0) + 1);
  }
  return out;
}

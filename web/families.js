// A chat and the chats started from it are a family, and share one building. Here: who belongs together, and the lift's
// directory inside it.
import {esc, hot, nest, present} from './common.js';
import {face} from './cast.js';

// The open chats as families: [[chat, how deep]...] each, the chat that started it all first.
export function families(chats) {
  const out = [];
  for (const [c, deep] of nest(chats)) deep ? out.at(-1).push([c, deep]) : out.push([[c, 0]]);
  return out;
}

// ---------- the lift ----------

// Every chat in the building on a floor of its own, the main one at the top, and lines from each to those it started.
export function lift(fam, cur, hero, say) {
  const more = (k, deep) => {  // whether another at this depth follows before the branch ends
    const next = fam.slice(k + 1).find(([, d]) => d <= deep);
    return next?.[1] === deep;
  };
  const rows = fam.map(([c, deep], k) => {
    const lines = [...Array(Math.min(deep, 3))].map((_, d) => {
      const last = d === Math.min(deep, 3) - 1, on = more(k, d + 1);
      return `<i class="${last ? on ? 'tee' : 'end' : on ? 'on' : ''}"></i>`;
    }).join('');
    const h = hero(c), look = hot(h) || h.state === 'idle' || h.state === 'dormant' ? h.state : '';
    return `<li>${lines}<button data-floor="${esc(c.id)}" class="${look}" title="${esc(c.title)}"${c.id === cur ? ' aria-current="true"' : ''}><em>${fam.length - k}</em><span><b>${esc(c.title)}</b><small>${esc(say(c))}</small></span><span class="who">${present(c).slice(0, 3).map(face).join('')}</span></button></li>`;
  });
  return `<div><h2>${esc(fam[0][0].title)}</h2><p>${fam.length} chats</p><ol>${rows.join('')}</ol></div>`;
}

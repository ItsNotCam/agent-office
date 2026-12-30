// The chat's small menu. One at a time, closed by a choice, Escape, a click elsewhere or a change of page size.
import {called, esc} from './common.js';
import {el, toast} from './pane.js';
import {stop, who} from './talk.js';

let box = null, back = null;
export function closeMenu(refocus) {
  if (!box) return;
  box.remove();
  box = null;
  if (refocus) back?.focus({preventScroll: true});
}
// rows: [[label, action], ...]. The first one has the focus.
export function openMenu(e, title, rows, kind = '') {
  closeMenu();
  back = document.activeElement;
  box = el(`<div class="menu ${kind}" role="menu" aria-label="${esc(title)}"><p>${esc(title)}</p>${rows.map(([t], i) => `<button type="button" role="menuitem" tabindex="-1" data-i="${i}">${esc(t)}</button>`).join('')}</div>`);
  document.body.append(box);
  const r = e.target.getBoundingClientRect(), keyed = !e.clientX && !e.clientY;
  const x = keyed ? r.left + 12 : e.clientX, y = keyed ? r.bottom : e.clientY;
  box.style.left = `${Math.max(6, Math.min(x, innerWidth - box.offsetWidth - 6))}px`;
  box.style.top = `${Math.max(6, Math.min(y, innerHeight - box.offsetHeight - 6))}px`;
  const all = [...box.querySelectorAll('button')];
  all[0].focus();
  box.addEventListener('click', c => {
    const b = c.target.closest('button');
    if (!b) return;
    closeMenu(true);
    rows[b.dataset.i][1]();
  });
  box.addEventListener('contextmenu', c => c.preventDefault());
  box.addEventListener('keydown', k => {
    k.stopPropagation();
    const at = all.indexOf(document.activeElement), to = {ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1}[k.key];
    if (to !== undefined) { k.preventDefault(); all[(to + all.length) % all.length].focus(); }
    else if (k.key === 'Escape' || k.key === 'Tab') { k.preventDefault(); closeMenu(true); }
  });
}
// Stop always asks first. The safe answer comes first and has the focus, so Enter or Escape never stops anything.
const BUSY = new Set(['working', 'thinking', 'waiting', 'quiet', 'needs']);
export function askStop(e, a, c, after) {
  const n = a.lead ? c.agents.filter(x => !x.lead && BUSY.has(x.state)).length : 0;
  const spot = {target: e.target.closest('button') ?? e.target, clientX: 0, clientY: 0};
  openMenu(spot, `Stop ${called(a)}?${n ? ` ${n === 1 ? 'Its subagent keeps' : `Its ${n} subagents keep`} running.` : ''}`, [
    ['Keep working', () => {}],
    ['Stop', async () => {
      after?.();
      const now = who(a.id)?.a;  // it may have finished while the question was up
      if (!now || !BUSY.has(now.state)) return;
      const why = await stop(a.id).catch(() => 'Couldn\'t reach the office');
      if (why) toast(why);
    }],
  ], 'sure');
}
addEventListener('pointerdown', e => { if (box && !box.contains(e.target)) closeMenu(); }, true);
addEventListener('resize', () => closeMenu());
addEventListener('hashchange', () => closeMenu());

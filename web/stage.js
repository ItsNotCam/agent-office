// A small picture for what stage an agent is at, for labels that have no room for words. Those that wait for you stand on a bright tile
// and the rest on a dark one, so you can tell which chats to go to before making out the picture itself.
import {SAY, esc} from './common.js';

// Each letter is a colour: k dark, w white, r red, o orange, y yellow, g green, b blue, s grey, n brown. A dot is nothing.
const ART = {
  permission: [  // a raised hand
    '....kkk.....', '..kkkokkk...', '.kokkokkokk.', '.kokkokkokok', '.kokkokkokok', '.kokkokkokok', 'kkoooooookok', 'kokooooooook', 'kookoooooook', '.kooooooook.', '..koooooook.', '...kkkkkkk..'],
  question: [
    '..kkkkkkk...', '.krrrrrrrk..', 'krrrkkkrrrk.', 'krrk...krrk.', '.kk...krrrk.', '.....krrrk..', '....krrrk...', '....krrk....', '....kkkk....', '....krrk....', '....krrk....', '....kkkk....'],
  turn: [  // an arrow back: your reply
    '....kk......', '...kbk......', '..kbbkkkk...', '.kbbbbbbbk..', 'kbbbbbbbbbk.', '.kbbbbbbbbbk', '..kbbkkkbbbk', '...kbk..kbbk', '....kk..kbbk', '.......kbbbk', '......kbbbk.', '......kkkk..'],
  failed: [  // a warning sign
    '.....kk.....', '....kyyk....', '....kyyk....', '...kyyyyk...', '...kykkyk...', '..kyykkyyk..', '..kyykkyyk..', '.kyyykkyyyk.', '.kyyyyyyyyk.', 'kyyyykkyyyyk', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk'],
  working: ['.....gg.....', '.gg.gggg.gg.', '.gggggggggg.', '..gggggggg..', '.gggg..gggg.', 'gggg....gggg', 'gggg....gggg', '.gggg..gggg.', '..gggggggg..', '.gggggggggg.', '.gg.gggg.gg.', '.....gg.....'],  // a gear
  waiting: [  // an hourglass
    '.nnnnnnnnnn.', '.nnnnnnnnnn.', '..w......w..', '..wyyyyyyw..', '..wwyyyyww..', '....wyyw....', '....w.yw....', '..ww..y.ww..', '..w..yy..w..', '..wyyyyyyw..', '.nnnnnnnnnn.', '.nnnnnnnnnn.'],
  quiet: ['............', '............', '............', '............', '............', 'ww..ww..ww..', 'ww..ww..ww..', '............', '............', '............', '............', '............'],
  asleep: [  // Zz
    'bbbbbbb.....', 'bbbbbbb.....', '....bb......', '...bb.......', '..bb........', '.bb.........', 'bbbbbbb.....', 'bbbbbbb.bbbb', '..........b.', '.........b..', '........bbbb', '............'],
  done: [
    '............', '..........gg', '.........ggg', '........ggg.', '.......ggg..', 'gg....ggg...', 'ggg..ggg....', '.gggggg.....', '..gggg......', '...gg.......', '............', '............'],
  stopped: ['............', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '............'],
  closed: [  // a power button
    '.....ss.....', '.....ss.....', '..ss.ss.ss..', '.ss..ss..ss.', 'ss...ss...ss', 'ss...ss...ss', 'ss........ss', 'ss........ss', '.ss......ss.', '..ssssssss..', '...ssssss...', '............'],
};
// The gear between two teeth: shown in turn with the other, it turns
const TURNED = ['...gg..gg...', '..gggggggg..', '.gggggggggg.', 'gggggggggggg', 'ggggg..ggggg', '.ggg....ggg.', '.ggg....ggg.', 'ggggg..ggggg', 'gggggggggggg', '.gggggggggg.', '..gggggggg..', '...gg..gg...'];
const YOURS = new Set(['permission', 'question', 'turn', 'failed']);
const WORDS = {permission: 'Needs your permission', question: 'Has a question for you', turn: 'Your turn', asleep: 'Asleep'};
const STATES = {thinking: 'working', idle: 'turn', dormant: 'asleep'};

// Which picture fits an agent. A question and a permission are the same state, but not the same to you.
export const stage = a => a.state === 'needs' ? !a.offer && /^Needs/.test(a.act ?? '') ? 'permission' : 'question' : STATES[a.state] ?? (ART[a.state] ? a.state : 'quiet');
export const word = a => WORDS[stage(a)] ?? SAY[a.state] ?? '';

const drawn = new Map();
function paths(art) {
  const d = {};
  art.forEach((row, y) => { for (const m of row.matchAll(/([a-z])\1*/g)) d[m[1]] = `${d[m[1]] ?? ''}M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
  return Object.entries(d).map(([c, p]) => `<path class="c-${c}" d="${p}"/>`).join('');
}
const draw = name => `<svg viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" aria-hidden="true"><g>${paths(ART[name])}</g>${name === 'working' ? `<g class="turned">${paths(TURNED)}</g>` : ''}</svg>`;
const picture = name => drawn.get(name) ?? drawn.set(name, draw(name)).get(name);
export const yours = a => YOURS.has(stage(a));
// With `to`, a click on it opens the agent's chat.
export const badge = (a, to = false) => {
  const name = stage(a), look = `badge-pic ${YOURS.has(name) ? 'yours' : ''} st-${name}`;
  if (!to) return `<span class="${look}" title="${esc(word(a))}">${picture(name)}<span class="sr">${esc(word(a))}</span></span>`;
  const said = esc(`${word(a)}. Chat with ${a.label || a.name}`);
  return `<button class="${look}" tabindex="-1" data-win="${esc(a.id)}" title="${said}" aria-label="${said}">${picture(name)}</button>`;  // the keyboard has the speech bubble for this
};

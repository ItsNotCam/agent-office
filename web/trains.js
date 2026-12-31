// Which trains run, on the map and in the cities: ordinary ones on a track, or futuristic ones that hang from a beam overhead. Kept in the browser.
import {dots} from './icons.js';

export const TYPES = [['default', 'Default'], ['futuristic', 'Futuristic']];
let type = TYPES.map(([k]) => k).find(k => k === localStorage.getItem('train-type')) ?? 'default';
export const running = () => type;
export const hung = () => type === 'futuristic';  // from a beam
// Has another type run. Whoever draws trains hears of it by a `trains` event.
export function run(which) {
  if (which === type) return;
  type = which;
  localStorage.setItem('train-type', which);
  document.dispatchEvent(new Event('trains'));
}

const INK = {w: '#e2e0d8', y: '#ffce78', r: '#c44a3c', k: '#767b8d', s: '#cfd3da', b: '#a9b1c2', n: '#2b3350', t: '#3f9a92'};
const PICTURES = {
  default: ['         ', '         ', ' wwwwww  ', 'wwwwwwnn ', 'wywywywnn', 'rrrrrrrrr', 'wwwwwwwww', ' kk   kk ', 'bbbbbbbbb'],
  futuristic: ['bbbbbbbbb', 'kkkkkkkkk', '  b   b  ', ' ssssss  ', 'ssssssnn ', 'sysysysnn', 'tttttttnn', ' ssssss  ', '         '],
};
// The picture for each choice in the menu.
export const icon = which => dots(PICTURES[which], INK);

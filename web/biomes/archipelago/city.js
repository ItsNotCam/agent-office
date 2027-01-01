// The town you zoom into: towers in six styles of the islands, on an island of its own. What's round them is in yard.js.
import {some} from '../../some.js';
import meadow from '../meadow/city.js';
import {kinds, NAMES} from './kinds.js';
import {ground} from './yard.js';

const ALL = ['isleblanca', 'islecolony', 'islebamboo', 'islepagoda', 'islecoral', 'islepier'];
for (const name of NAMES) kinds[name].city = {ground: ground(name)};
// Two towers of one chat hang together by a bridge of planks, with flags on its ropes.
function link(s, {plot, stand, roof}, {group, a, b}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [k, l] = i === a[0] && j === a[1] ? b : a, [x, y] = plot(i, j), way = i === k ? 'y' : 'x', z = Math.min(roof(i, j), roof(k, l)) - 9;
  Object.assign(stand(`isle-gang-${way}`, x + (way === 'x' ? 5 : 1.5), y + (way === 'x' ? 1.5 : 5), z), {group, order: x + y + 6.4});
}
export default {...some(meadow, 'plots'), many: ALL, one: ALL, low: ['rice', 'market', 'garden', 'chapel', 'shops', 'pavilion'].map(n => `isle-m-${n}`), center: 'isledc', ground: ground('harbour'), link};

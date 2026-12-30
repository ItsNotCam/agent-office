"""Going between the map of repos, a repo's city and a room, clicked through on the made-up office in a headless browser. Skipped where there's none."""
import unittest

import test_labels

LEVELS = """
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office');
const f = Object.assign(document.createElement('iframe'), {width: 1300, height: 820, src: '/'});
document.body.append(f);
const $ = id => f.contentDocument.getElementById(id), shown = id => $(id).checkVisibility(), say = m => bad.add(m);
const until = async (what, test) => { for (let n = 0; n < 200; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}`); };
const signs = () => [...$('tags')?.children ?? []].filter(e => e.dataset.chat && !e.dataset.agent).map(e => e.dataset.chat), sign = id => [...$('tags').children].find(e => e.dataset.chat === id && !e.dataset.agent);
const title = () => $('title').textContent, here = () => [sessionStorage.getItem('town'), sessionStorage.getItem('room')], key = k => f.contentWindow.dispatchEvent(new f.contentWindow.KeyboardEvent('keydown', {key: k}));
const chats = async () => (await (await fetch('/api/state')).json()).chats, away = id => f.contentWindow.fetch('/api/leave-repo', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({id})});
const SHOP = '/home/you/projects/web-shop', all = await chats(), shop = all.filter(c => c.home.key === SHOP).map(c => c.id), repos = new Set(all.map(c => c.home.key));

await until('the map', () => signs().some(id => id.startsWith('town:')));  // it opens grouped by repo
$('by-repo').click();
await until('one city', () => signs().length > 2 && !signs().some(id => id.startsWith('town:')));
$('by-repo').click();
await until('the map', () => signs().filter(id => id.startsWith('town:')).length === repos.size);
if (signs().some(id => shop.includes(id))) say('the map shows chats');
await until('the buttons to leave', () => sign(`town:${SHOP}`).querySelector('.leave'));  // once the page knows it may
if (sign('town:elsewhere').querySelector('.leave') || !sign(`town:${SHOP}`).querySelector('.leave')) say('the wrong cities can leave');
if ($('side').querySelectorAll('.town').length !== repos.size) say('the list has other repos than the map');

sign(`town:${SHOP}`).click();
await until('the city of a repo', () => title() === 'web-shop');
if (signs().some(id => !shop.includes(id)) || !signs().length) say(`its city has the signs of ${signs()}`);
if ([...$('side').querySelectorAll('[data-chat]')].some(e => !shop.includes(e.dataset.chat))) say('its list has chats of another repo');
if (!shown('to-map') || shown('back') || shown('by-repo')) say('its city has the wrong buttons');
sign(signs()[0]).click();
await until('a room', () => shown('back') && !shown('to-map') && here()[1]);
const wide = $('view').offsetWidth;
$('back').dispatchEvent(new f.contentWindow.PointerEvent('pointermove', {bubbles: true}));
if (!$('view').classList.contains('out') || $('view').offsetWidth !== wide) say(`pointing at the way back makes the room ${$('view').offsetWidth} wide instead of ${wide}`);
$('office').dispatchEvent(new f.contentWindow.PointerEvent('pointerleave'));
if (!$('drawer').classList.contains('shut')) key('Escape');  // with one agent in it, their details are open and close first
key('Escape');
await until('the city again', () => title() === 'web-shop' && !here()[1] && here()[0] === SHOP);
$('weather').dispatchEvent(new f.contentWindow.KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
if (here()[0] !== SHOP) say('closing the menu leaves the city');
key('Escape');
await until('the map again', () => title() === 'Agent Office' && !here()[0]);

// A chat whose program has stopped sleeps in its own city, where you can go in and take it out.
const old = all.find(c => c.state === 'closed');
sign(`town:${old.home.key}`).click();
await until('the city of a stopped chat', () => sign(old.id));
if (!sign(old.id).classList.contains('dormant')) say('a stopped chat looks awake');
sign(old.id).click();
await until('its room', () => here()[1] === old.id && shown('leave'));
if ([...$('tags').children].filter(e => e.dataset.agent && e.dataset.chat === old.id).length < 1) say('nobody is asleep in the room of a stopped chat');
if ($('drawer').classList.contains('shut') || !shown('close')) say('the details of a lone agent did not open');
$('leave').click();
await until('the question about the chat', () => f.contentDocument.querySelector('dialog[open]'));
f.contentDocument.querySelector('dialog[open] [data-yes]').click();
await until('its city without it', () => !here()[1] && signs().length && !sign(old.id));
key('Escape');
await until('the map once more', () => !here()[0]);

// The chat of someone who needs you opens where you are. So does the one behind a city's picture.
const win = () => f.contentDocument.querySelector('.win'), needy = all.flatMap(c => c.agents).filter(a => a.state === 'needs').map(a => a.id);
$('need').click();
await until('the chat of who needs you', win);
if (here()[0] || here()[1]) say('answering someone took us elsewhere');
win().querySelector('.wclose').click();
await until('no chat', () => !win());
const picture = sign(`town:${SHOP}`).querySelector('.badge-pic');
if (!needy.includes(picture.dataset.win)) say('the picture of a city is not of who needs you');
picture.click();
await until('the chat behind the picture', win);
win().querySelector('.wclose').click();
await until('no chat again', () => !win());
// Straight to them from the Board: the way back is through their own repo.
$('show-board').click();
await until('the Board', () => $('board').querySelector(`[data-agent="${needy[0]}"] button`));
$('board').querySelector(`[data-agent="${needy[0]}"] button`).click();
await until('who needs you', () => here()[1]);
const home = all.find(c => c.id === here()[1])?.home.key;
if (here()[0] !== home) say(`${here()[1]} is of ${home}, and not ${here()[0]}`);
$('close').click(), $('back').click();
await until('their repo', () => !here()[1] && here()[0] === home);
// The repo we're in leaves, once we've said yes, and then one by one all the others.
const asked = () => f.contentDocument.querySelector('dialog[open]');
$('leave').click();
await until('the question', asked);
asked().querySelector('[data-keep]').click();
if (asked() || !(await chats()).some(c => c.home.key === home)) say('a repo left without a yes');
$('leave').click();
asked().querySelector('[data-yes]').click();
await until('the map once this repo is gone', () => !here()[0] && signs().length > 1 && !signs().includes(`town:${home}`));
for (let left; (left = await chats()).length;) await away(left[0].home.key);
await until('an empty office', () => shown('empty') && !signs().some(id => id.startsWith('town:')));
"""


@unittest.skipUnless(test_labels.CHROME, "needs Chrome or Chromium")
class LevelsTest(unittest.TestCase):
    check = test_labels.LabelsTest.check

    def test_from_the_map_to_a_room_and_back(self):
        self.check(LEVELS, 6)


if __name__ == "__main__":
    unittest.main()

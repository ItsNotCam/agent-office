// Pairing: the code comes in after the #, leaves the address bar at once, and is only used when the button is pressed.
import {$} from './common.js';

const AGAIN = 'Run "bin/office pair" in the agent-office folder and open the link it prints.';
let code = '';

const show = (text, button = false, link = false) => {
  $('say').textContent = text;
  $('pair').hidden = !button;
  $('go').hidden = !link;
};

async function read() {
  code = location.hash.slice(1);
  if (location.hash) history.replaceState(null, '', location.pathname);
  $('pair').disabled = false;
  if (code) return show('Pair this device to send notes and stop agents from it.', true);
  try {
    if ((await (await fetch('/api/me')).json()).paired) return show('This device is already paired.', false, true);
  } catch { /* say there's no code */ }
  show(`There's no pairing code here. ${AGAIN}`);
}

$('pair').onclick = async () => {
  $('pair').disabled = true;
  try {
    const r = await fetch('/api/pair', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Office': '1'}, body: JSON.stringify({code})});
    if (r.ok) return show('This device is paired.', false, true);
    if (r.status >= 400 && r.status < 500 && r.status !== 429) return show(`That code has been used or has expired. ${AGAIN}`);
    show((await r.json()).error || 'That didn\'t work. Try again.', true);
  } catch {
    show('Couldn\'t reach the office. Try again.', true);
  }
  $('pair').disabled = false;
};

addEventListener('hashchange', read);  // a new link opened in this same tab
read();

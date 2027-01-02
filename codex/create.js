// An explicit first message starts an Office-owned runtime. No desktop thread is resumed.
export function createChat(button, live) {
  const project = button.dataset.city;
  const modal = document.createElement('dialog');
  modal.className = 'ctl-ask';
  modal.setAttribute('aria-label', 'New Codex chat');
  modal.innerHTML = `<form>
    <h2>New Codex chat</h2>
    <p class="location"></p>
    <p>Office will run this chat in a read-only sandbox. You can steer or stop its turn here. Starting a turn uses Codex usage.</p>
    <textarea required maxlength="8000" rows="5" aria-label="First message" placeholder="What should Codex work on?"></textarea>
    <p role="alert"></p>
    <div class="acts"><button type="button">Cancel</button><button class="solid" type="submit">Start chat</button></div>
  </form>`;
  const form = modal.querySelector('form');
  const send = form.querySelector('[type=submit]');
  modal.querySelector('.location').textContent = project === 'elsewhere' ? 'Codex Office workspace' : project;
  modal.querySelector('[type=button]').onclick = () => modal.close();
  modal.onclose = () => modal.remove();
  modal.addEventListener('keydown', e => e.stopPropagation());
  form.onsubmit = async e => {
    e.preventDefault();
    const text = form.querySelector('textarea').value.trim();
    if (!text || send.disabled) return;
    const key = sessionStorage.getItem('codexKey') || prompt('Run ~/.local/share/codex-office/office key in your terminal and paste the key here.')?.trim();
    if (!key) return;
    send.disabled = true;
    send.textContent = 'Starting…';
    try {
      const response = await fetch('/api/managed', {method:'POST',
        headers:{'Content-Type':'application/json','X-Office':'1','X-Codex-Key':key},
        body:JSON.stringify({id:project,text})});
      if (response.status === 403) sessionStorage.removeItem('codexKey');
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      sessionStorage.setItem('codexKey',key);
      modal.close();
      for (let i=0; i<40; i++) {
        if (live.chats.some(c => c.id === result.id)) {
          location.hash = 'chat/' + result.id;
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      alert('Codex started the chat. Waiting for its local transcript. Check the Board before retrying.');
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.message;
      send.disabled = false;
      send.textContent = 'Start chat';
    }
  };
  document.body.append(modal);
  modal.showModal();
  form.querySelector('textarea').focus();
}

// Only an unlocked tab can receive desktop approval requests. Closing it expires the lease.
const lock = document.getElementById('codex-lock');
async function heartbeat() {
  const key = sessionStorage.getItem('codexKey');
  if (!key) { lock.textContent = 'Unlock'; return; }
  try {
    const r = await fetch('/api/unlock', {method:'POST',
      headers:{'Content-Type':'application/json','X-Office':'1','X-Codex-Key':key},
      body:JSON.stringify({id:'tab'})});
    if (r.status === 403) sessionStorage.removeItem('codexKey');
    lock.textContent = r.ok ? 'Lock' : 'Unlock';
    lock.title = r.ok ? 'Lock controls in this tab' : 'Check your Codex Office key';
    return r.ok;
  } catch { lock.textContent = 'Offline'; }
}
lock.onclick = async () => {
  if (sessionStorage.getItem('codexKey')) {
    sessionStorage.removeItem('codexKey');
    lock.textContent = 'Unlock';
    lock.title = 'Unlock controls in this tab';
    return;
  }
  const key = prompt('Run ~/.local/share/codex-office/office key in your terminal and paste the key here.')?.trim();
  if (key) {
    sessionStorage.setItem('codexKey',key);
    if (!await heartbeat()) alert('Could not unlock Codex Office. Check your key and connection.');
  }
};
heartbeat();
setInterval(heartbeat,10000);

// Markdown, code blocks and tool call bodies for the chat. All text is untrusted: it reaches the page only through esc.
import {esc} from './common.js';
import {markdown} from './markdown.js';

const ALIAS = {javascript: 'js', mjs: 'js', cjs: 'js', jsx: 'js', typescript: 'ts', tsx: 'ts', py: 'python', sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', htm: 'html', xml: 'html', svg: 'html', jsonc: 'json', patch: 'diff'};
const NAMES = {js: 'JavaScript', ts: 'TypeScript', python: 'Python', bash: 'Shell', json: 'JSON', css: 'CSS', html: 'HTML', sql: 'SQL', diff: 'Diff'};
const langOf = l => { const k = String(l ?? '').toLowerCase(); return ALIAS[k] ?? k; };
const str = s => String(s ?? '').replace(/\r\n?/g, '\n');

// ---- Highlighter. One pass, first match wins, so strings and comments swallow what is inside them.
const words = s => new Set(s.split(' '));
const KEYS = {
  js: words('as async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of private public readonly return satisfies static super switch this throw true try type typeof undefined var void while yield'),
  python: words('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return self try while with yield'),
  bash: words('case do done elif else esac exit export fi for function if in local return set then until while'),
  json: words('true false null'),
  sql: words('add all alter and as asc begin between by case check column commit constraint create cross default delete desc distinct drop else end exists foreign from full group having if in index inner insert into is join key left like limit not null offset on or order outer primary references returning right rollback select set table then union unique update values view when where with'),
};
KEYS.ts = KEYS.js;
const TYPES = words('any bigint boolean never number object string symbol unknown int str float bool bytes dict list tuple integer text varchar timestamp timestamptz uuid serial numeric date jsonb');
const DQ = `"(?:[^"\\\\\\n]|\\\\.)*"?`, SQ = `'(?:[^'\\\\\\n]|\\\\.)*'?`, BLOCK = '\\/\\*[\\s\\S]*?(?:\\*\\/|$)';
const NUM = '\\b\\d[\\w.]*', WORD = '[A-Za-z_$][\\w$]*';
const g = (name, src) => `(?<${name}>${src})`;
const rx = (parts, flags = 'gm') => new RegExp(parts.join('|'), flags);
const C = [g('com', `\\/\\/.*|${BLOCK}`),
  g('str', `${DQ}|${SQ}|\`(?:[^\`\\\\]|\\\\[\\s\\S])*\`?|(?<=(?:[=(,:;!&|?\\[{}]|return)[ \\t]{0,4}|^[ \\t]{0,40})\\/(?![/*])(?:[^/\\\\\\n\\[]|\\\\.|\\[(?:[^\\]\\\\\\n]|\\\\.)*\\])+\\/[a-z]*`),
  g('num', NUM), g('word', WORD)];
const RULES = {
  js: rx(C), ts: rx(C),
  python: rx([g('com', '#.*'), g('str', `(?:\\b[rbfu]{1,2})?(?:"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$))|(?:\\b[rbfu]{1,2})?(?:${DQ}|${SQ})`), g('fn', '@[\\w.]+'), g('num', NUM), g('word', WORD)]),
  bash: rx([g('com', '(?<![^\\s;|&(])#.*'), g('skip', '\\\\[\\s\\S]'), g('str', `"(?:[^"\\\\]|\\\\[\\s\\S])*"?|'[^']*'?`), g('type', '\\$(?:\\{[^}\\n]*\\}|\\w+|[?@#*$!])'),
    g('cmd', '(?<=(?:^|[|;&(])[ \\t]{0,40})[A-Za-z_./][\\w./-]*(?![\\w./=-])'), g('num', '(?<![\\w.-])\\d+(?![\\w.-])'), g('key', '(?<=\\s)--?[A-Za-z][\\w-]*'), g('word', '[A-Za-z_][\\w./-]*')]),
  json: rx([g('prop', `${DQ}(?=[ \\t]*:)`), g('str', DQ), g('num', '-?\\b\\d[\\d.eE+-]*'), g('word', WORD)]),
  css: rx([g('com', BLOCK), g('str', `${DQ}|${SQ}`), g('key', '@[\\w-]+|!important'), g('prop', '(?<=(?:^|[{;])[ \\t]{0,40})-{0,2}[A-Za-z][\\w-]*(?=:(?![\\w-]*[ \\t]*[{,(]))'),
    g('num', '#[\\da-fA-F]{3,8}\\b|-?(?<![\\w-])\\d*\\.?\\d+(?:%|[a-z]+)?'), g('fn', '[\\w-]+(?=\\()'), g('type', '[.#][A-Za-z_][\\w-]*|::?[a-z-]+'), g('skip', '[\\w-]+')]),
  html: rx([g('com', '<!--[\\s\\S]*?(?:-->|$)|<![^>]*>?'), g('tag', '<\\/?[A-Za-z][\\w:-]*'), g('end', '\\/?>'), g('str', `"[^"]*"?|'[^']*'?`), g('prop', '[^\\s"\'<>\\/=]+')]),
  sql: rx([g('com', `--.*|${BLOCK}`), g('str', `'(?:[^']|'')*'?|${DQ}`), g('num', NUM), g('word', WORD)], 'gm'),
};

// -> [[class or '', text]], covering the whole text
function tokens(text, lang) {
  const re = RULES[lang], out = [];
  if (!re) return [['', text]];
  const call = /[ \t]*\(/y;
  let done = 0, inTag = false;
  for (const m of text.matchAll(re)) {
    const [t] = m, at = m.index, end = at + t.length;
    let kind = Object.keys(m.groups).find(k => m.groups[k] !== undefined), cls = kind;
    if (lang === 'html') {
      if (kind === 'tag') { inTag = true; cls = 'key'; }
      else if (kind === 'end') { inTag = false; cls = 'key'; }
      else if (kind !== 'com') cls = inTag ? (kind === 'prop' ? 'fn' : 'str') : '';
    } else if (kind === 'word' || kind === 'cmd') {
      const w = lang === 'sql' ? t.toLowerCase() : t;
      call.lastIndex = end;
      cls = KEYS[lang]?.has(w) ? 'key'
        : lang === 'json' ? ''
        : kind === 'cmd' ? 'fn'
        : lang === 'bash' ? ''
        : TYPES.has(w) || (lang !== 'sql' && /^[A-Z]\w*[a-z]/.test(t)) ? 'type'
        : call.test(text) ? 'fn' : '';
    } else if (kind === 'prop') cls = 'fn';
    else if (kind === 'skip') cls = '';
    if (at > done) out.push(['', text.slice(done, at)]);
    out.push([cls, t]);
    done = end;
  }
  if (done < text.length) out.push(['', text.slice(done)]);
  return out;
}
// Tokens to one HTML string per line. A token over several lines is closed and reopened on each.
function toLines(toks) {
  const lines = [''];
  for (const [cls, t] of toks) t.split('\n').forEach((part, i) => {
    if (i) lines.push('');
    if (part) lines[lines.length - 1] += cls ? `<span class="${cls.startsWith('a-') ? cls : `t-${cls}`}">${esc(part)}</span>` : esc(part);
  });
  return lines;
}
const highlight = (text, lang) => toLines(tokens(text, lang));

// ---- Folding
const toggle = (n, what = 'lines') => `<button type="button" class="fold" data-act="fold" aria-expanded="false" data-label="Show all ${n} ${what}">Show all ${n} ${what}</button>`;

// Lines as block spans, newline inside, so textContent stays the raw text even when folded.
function codeLines(text, lang, fold) {
  const diff = lang === 'diff', raw = diff ? text.split('\n') : null;
  const lines = diff ? raw.map(esc) : highlight(text, lang);
  return lines.map((h, i) => {
    const cls = diff ? (raw[i].startsWith('@') ? ' gap' : /^\+(?!\+\+ )/.test(raw[i]) ? ' add' : /^-(?!-- )/.test(raw[i]) ? ' del' : '') : '';
    return `<span class="l${cls}${fold && i >= 18 ? ' more' : ''}">${h}${i < lines.length - 1 ? '\n' : ''}</span>`;
  }).join('');
}

function codeBlock(text, info) {
  const lang = langOf(info), name = NAMES[lang] ?? 'Text', n = text.split('\n').length, fold = n > 24;
  return `<div class="code"><div class="code-bar"><span>${name}</span><span class="code-acts">`
    + `<button type="button" data-act="wrap" aria-pressed="false" aria-label="Wrap long lines">Wrap</button>`
    + `<button type="button" data-act="copy" aria-label="Copy ${name} code" aria-live="polite">Copy</button></span></div>`
    + `<pre tabindex="0"><code>${codeLines(text, lang, fold)}</code></pre>${fold ? toggle(n) : ''}</div>`;
}

const unesc = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));

export function renderMarkdown(md) {
  const html = markdown(md)
    .replace(/<pre(?: data-lang="([^"]*)")?><code>([\s\S]*?)<\/code><\/pre>/g, (_, lang, body) => codeBlock(unesc(body), unesc(lang ?? '')))
    .replace(/<li>(<p>)?\[([ xX])\](?=\s|<)/g, (_, p, x) => `<li class="task">${p ?? ''}<span class="box${x === ' ' ? '' : ' on'}" role="img" aria-label="${x === ' ' ? 'Not done' : 'Done'}"></span>`);
  return `<div class="md">${html}</div>`;
}

// ---- Terminal
const ANSI = ['mute', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'plain'];
const ESCAPE = /\x1b(?:\[([0-?]*)[ -\/]*([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[ -\/]*[0-~])?/g;
function ansi(text) {
  const clean = str(text).replace(/\n$/, '');
  const toks = [];
  let color = '', bold = false, done = 0;
  const push = to => {
    const t = clean.slice(done, to).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
    if (t) toks.push([[color && `a-${color}`, bold && 'a-bold'].filter(Boolean).join(' '), t]);
  };
  for (const m of clean.matchAll(ESCAPE)) {
    push(m.index);
    done = m.index + m[0].length;
    if (m[2] !== 'm') continue;
    const codes = m[1].split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 0) color = '', bold = false;
      else if (c === 1) bold = true;
      else if (c === 22) bold = false;
      else if (c === 39) color = '';
      else if ((c >= 30 && c <= 37) || (c >= 90 && c <= 97)) color = ANSI[c % 10];
      else if (c === 38 || c === 48) i += codes[i + 1] === 5 ? 2 : 4;  // extended colours are dropped
    }
  }
  push(clean.length);
  return toLines(toks);
}

// ---- Images. The size is set from the start, so nothing moves while a picture loads.
const missing = alt => `<span class="noimg">Image not available${alt ? `: ${esc(alt)}` : ''}</span>`;
const local = src => {
  try { const u = new URL(src, location.href); return !!src && u.origin === location.origin && /^https?:$/.test(u.protocol); } catch { return false; }
};
export function renderImage(img, maxH, maxW = Infinity) {
  const {src, alt = '', w, h} = img ?? {};
  if (!local(str(src))) return missing(alt);
  const k = w > 0 && h > 0 ? Math.min(1, maxH / h, maxW / w) : 0;
  return `<button type="button" class="pic" data-pic aria-label="${esc(alt || 'Image')}"><img src="${esc(src)}" alt="${esc(alt)}"${k ? ` width="${Math.round(w * k)}" height="${Math.round(h * k)}"` : ''}></button>`;
}

// ---- Tool calls
function pathHead(path, extra) {
  const p = str(path), cut = p.lastIndexOf('/') + 1;
  return `<div class="file-head"><span class="path"><span class="dir">${esc(p.slice(0, cut))}</span><span class="name">${esc(p.slice(cut) || 'Untitled file')}</span></span>${extra}</div>`;
}
const row = (cls, nos, sign, html) => `<div class="ln${cls}">${nos.map(n => `<span class="no">${esc(n)}</span>`).join('')}${sign === null ? '' : `<span class="sg">${sign}</span>`}<span class="src">${html || ' '}</span></div>`;

// The changed stretch of two similar lines, as [from, to] in each, or null.
function changed(a, b) {
  const split = s => s.match(/\w+|\s+|[^\w\s]/g) ?? [];
  const x = split(a), y = split(b), most = Math.min(x.length, y.length);
  let p = 0, q = 0, same = 0;
  while (p < most && x[p] === y[p]) same += x[p++].trim().length;
  while (q < most - p && x[x.length - 1 - q] === y[y.length - 1 - q]) same += x[x.length - 1 - q++].trim().length;
  if (same < 0.4 * Math.max(a.replace(/\s/g, '').length, b.replace(/\s/g, '').length)) return null;
  const range = t => [t.slice(0, p).join('').length, t.slice(0, t.length - q).join('').length];
  return [range(x), range(y)];
}
// Cut tokens at the ends of a range and flag what is inside it.
function marked(toks, range) {
  if (!range || range[0] >= range[1]) return toLines(toks)[0];
  const [from, to] = range, parts = [[], [], []];
  let at = 0;
  for (const [cls, t] of toks) {
    const a = Math.max(0, Math.min(t.length, from - at)), b = Math.max(0, Math.min(t.length, to - at));
    [t.slice(0, a), t.slice(a, b), t.slice(b)].forEach((s, i) => s && parts[i].push([cls, s]));
    at += t.length;
  }
  const [before, inside, after] = parts.map(p => toLines(p)[0]);
  return `${before}<span class="wd">${inside}</span>${after}`;
}
// Highlight a run of lines as one text, so a comment over several lines stays a comment.
function perLine(texts, lang) {
  const lines = [[]];
  for (const [cls, t] of tokens(texts.join('\n'), lang)) t.split('\n').forEach((part, i) => {
    if (i) lines.push([]);
    if (part) lines[lines.length - 1].push([cls, part]);
  });
  return lines;
}

function diffView(diff, lang) {
  const rows = (diff ?? []).filter(Boolean);
  for (let i = 0, j; i < rows.length; i = j + 1) {   // one hunk at a time
    for (j = i; j < rows.length && rows[j].t !== '@'; j++);
    const hunk = rows.slice(i, j);
    for (const skip of ['+', '-']) {
      const side = hunk.filter(r => r.t !== skip), lines = perLine(side.map(r => str(r.s)), lang);
      side.forEach((r, k) => r[skip === '+' ? '_old' : '_new'] = lines[k]);
    }
  }
  const marks = new Map();
  for (let i = 0; i < rows.length;) {
    const dels = [], adds = [];
    while (rows[i]?.t === '-') dels.push(rows[i++]);
    while (rows[i]?.t === '+') adds.push(rows[i++]);
    dels.slice(0, adds.length).forEach((d, k) => {
      const c = changed(str(d.s), str(adds[k].s));
      if (c) marks.set(d, c[0]).set(adds[k], c[1]);
    });
    if (!dels.length && !adds.length) i++;
  }
  const html = rows.map(r => {
    if (r.t === '@') return `<div class="ln gap"><span>${esc(r.s)}</span></div>`;
    const del = r.t === '-', add = r.t === '+';
    const out = row(add ? ' add' : del ? ' del' : '', [r.o ?? '', r.n ?? ''], add ? '+' : del ? '−' : ' ', marked((del ? r._old : r._new) ?? [], marks.get(r)));
    delete r._old; delete r._new;
    return out;
  }).join('');
  return html && `<div class="scroll" tabindex="0"><div class="rows">${html}</div></div>`;
}

function fileView(code, lang) {
  const text = str(code).replace(/\n$/, ''), lines = highlight(text, lang), fold = lines.length > 24;
  return `<div class="scroll" tabindex="0"><div class="rows">${lines.map((h, i) => row(fold && i >= 18 ? ' more' : '', [i + 1], null, h)).join('')}</div></div>${fold ? toggle(lines.length) : ''}`;
}

export function renderCall(call) {
  const c = call ?? {}, lang = langOf(String(c.path ?? '').split('.').pop());
  const status = (c.cut ? '<div class="status">Output was shortened</div>' : '')
    + (c.ok === false ? '<div class="status failed">Failed</div>' : c.ok === null ? '<div class="status running">Running</div>' : '');
  const out = c.output ? `<pre tabindex="0">${esc(str(c.output))}</pre>` : '';
  let body = '';
  if (c.tool === 'bash') {
    const lines = c.output ? ansi(c.output) : [], fold = lines.length > 16;
    body = `<div class="term"><pre class="cmd" tabindex="0"><span class="prompt">$ </span><code>${highlight(str(c.command), 'bash').join('\n')}</code></pre>`
      + (lines.length ? `<div class="out">${fold ? toggle(lines.length) : ''}<pre tabindex="0"><code>${lines.map((h, i) => `<span class="l${fold && i < lines.length - 12 ? ' more' : ''}">${h}\n</span>`).join('')}</code></pre></div>` : '')
      + `${status}</div>`;
  } else if (c.path || c.diff?.length || c.code != null) {
    const count = t => (c.diff ?? []).filter(r => r?.t === t).length;
    const extra = c.diff?.length ? `<span class="counts"><span class="plus">+${count('+')}</span> <span class="minus">−${count('-')}</span></span>` : c.tool === 'write' ? '<span class="counts">New file</span>' : '';
    // a failed call's output says why
    body = `<div class="file">${pathHead(c.path, extra)}${c.diff?.length ? diffView(c.diff, lang) : c.code != null ? fileView(c.code, lang) : ''}${c.ok === false || (!c.diff?.length && c.code == null) ? out : ''}${status}</div>`;
  } else if (c.command || c.output || !c.images?.length) {
    body = `<div class="plain">${c.command ? `<pre tabindex="0">${esc(str(c.command))}</pre>` : ''}${out}${!c.command && !out && !status ? '<div class="status">No output</div>' : ''}${status}</div>`;
  }
  const shots = c.images?.length ? `<div class="shots">${c.images.map(i => renderImage(i, 420)).join('')}</div>` : '';
  return `<div class="call">${body}${shots}</div>`;
}

// ---- Buttons
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const area = document.createElement('textarea');  // plain http away from localhost has no clipboard API
  area.value = text;
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

export function wireRender(root, signal) {
  root.addEventListener('error', e => {
    const b = e.target.closest?.('[data-pic]');
    if (b) b.outerHTML = missing(e.target.alt);
  }, {capture: true, signal});
  root.addEventListener('click', async e => {
    const b = e.target.closest?.('button[data-act]');
    if (!b || !root.contains(b)) return;
    const act = b.dataset.act;
    if (act === 'wrap') b.setAttribute('aria-pressed', b.closest('.code').classList.toggle('wrap'));
    else if (act === 'fold') {
      const open = b.closest('.code, .term, .file').classList.toggle('all');
      b.setAttribute('aria-expanded', open);
      b.textContent = open ? 'Show less' : b.dataset.label;
    } else {
      const done = await copy(b.closest('.code').querySelector('code').textContent);
      b.focus({preventScroll: true});  // the fallback borrows the focus
      if (!done) return;
      b.textContent = 'Copied';
      clearTimeout(b.timer);
      b.timer = setTimeout(() => b.textContent = 'Copy', 1500);
    }
  }, {signal});
}

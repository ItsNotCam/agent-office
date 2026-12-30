// Markdown to HTML, for agents' reports. The text is untrusted: every piece of it goes through esc, the only
// attributes built from it are an http(s) link's href, the path of a link to a file and a list's start number, and nothing is ever loaded.
// Parsing is one pass with no regex that can backtrack far, and nesting is capped, so a huge or broken report can't hang the page.
import {esc} from './common.js';  // common.js imports us back, which is fine: neither calls the other while loading

const DEEPEST = 8;   // lists and quotes inside each other; anything past this stays plain text
const WIDEST = 50;   // table columns
const LONGEST = 1000;  // characters in a [link](target)

const WORD = /[\p{L}\p{N}]/u;
const blank = l => !l.trim();
const indent = l => { let n = 0; while (l[n] === ' ') n++; return n; };
const dedent = (l, most) => l.slice(Math.min(most, indent(l)));
const isRule = l => indent(l) < 4 && /^(?:-{3,}|\*{3,}|_{3,})$/.test(l.replace(/[ \t]/g, ''));
const heading = l => /^ {0,3}(#{1,6})(?=[ \t]|$)/.exec(l);
const quoted = l => /^ {0,3}>/.test(l);
const item = l => /^( *)([-*+]|\d{1,9}[.)])(?: {1,4}|\t|$)/.exec(l);
function fence(l) {
  const m = /^( *)(`{3,}|~{3,})/.exec(l);
  if (!m || (m[2][0] === '`' && l.includes('`', m[0].length))) return null;  // ```like this``` is inline code
  return {pad: m[1].length, mark: m[2]};
}
const closes = (l, f) => { const t = l.trim(); return t.length >= f.mark.length && t === f.mark[0].repeat(t.length); };

function cells(l) {
  const t = l.trim(), out = [];
  let cell = '';
  for (let i = t[0] === '|' ? 1 : 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') cell += t[++i];
    else if (t[i] === '|') { out.push(cell.trim()); cell = ''; }
    else cell += t[i];
  }
  if (cell.trim()) out.push(cell.trim());
  return out;
}
// The column alignments, if lines i and i+1 start a table.
function table(lines, i) {
  const rule = lines[i + 1];
  if (rule === undefined || !rule.includes('|') || !lines[i].includes('|')) return null;
  const marks = cells(rule), n = cells(lines[i]).length;
  if (!n || n > WIDEST || marks.length !== n || !marks.every(c => /^:?-+:?$/.test(c))) return null;
  return marks.map(c => c.endsWith(':') ? c.startsWith(':') ? ' class="md-c"' : ' class="md-r"' : '');
}

// Does this line end the paragraph above it?
function starts(lines, i, deep) {
  const l = lines[i], m = item(l);
  return !!(fence(l) || heading(l) || isRule(l) || table(lines, i)
    || (deep < DEEPEST && (quoted(l) || (m && l.length > m[0].length && (m[2].length === 1 || parseInt(m[2], 10) === 1)))));
}

// A bare address without the punctuation that follows it in a sentence.
function address(s) {
  let open = 0, shut = 0, end = s.length;
  for (const c of s) if (c === '(') open++; else if (c === ')') shut++;
  for (; end; end--) {
    const c = s[end - 1];
    if (c === ')' && shut > open) shut--;
    else if (!'.,;:!?\'*_~'.includes(c)) break;
  }
  return s.slice(0, end);
}
// The target of a link whose "(" is just before `from`, and where it ends.
function target(s, from) {
  for (let i = from, depth = 0; i < s.length && i - from < LONGEST; i++) {
    const c = s[i];
    if (c <= ' ') break;
    if (c === '(') depth++;
    else if (c === ')' && !depth--) return {url: s.slice(from, i), end: i + 1};
  }
  return null;
}
// A link to a file in the chat's folder. The office opens it, see app.js. Other targets, such as mailto: and #here, lead nowhere on this page.
const isFile = url => url && url[0] !== '#' && !url.startsWith('//') && (!/^[a-z][a-z\d+.-]*:/i.test(url) || /^[^:]*\.[^:]*:\d+(?:[:-]\d+)*$/.test(url));
const fileLink = url => `<a class="md-file" role="link" tabindex="0" data-file="${esc(url)}" title="${esc(url)}">`;
const anchor = url => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">`;

const TOKEN = /\\[!-\/:-@[-`{-~]|`+|\*+|_+|!?\[|\]\(|https?:\/\/[^\s<>`"[\]]+|\n/gi;

// Bold, italic, code and links within one block of text.
function inline(s) {
  // Where each run of backticks is, by length, so finding a closer never rescans the text.
  const ticks = new Map();
  for (const m of s.matchAll(/`+/g)) {
    if (!ticks.has(m[0].length)) ticks.set(m[0].length, {at: [], next: 0});
    ticks.get(m[0].length).at.push(m.index);
  }
  const out = [], open = [], brackets = [], links = [];  // open: unmatched ** * _ and [, innermost last
  let have = {}, done = 0, space = -1, seen = 0;
  const text = to => { if (to > done) out.push(esc(s.slice(done, to))); };
  // Where the last whitespace before `to` is.
  const spaceBefore = to => { for (; seen < to; seen++) if (s[seen] <= ' ') space = seen; return space; };
  const re = new RegExp(TOKEN);
  for (let m; (m = re.exec(s));) {
    const [tok] = m, at = m.index;
    let end = at + tok.length;
    text(at);
    if (tok === '\n') out.push('<br>');
    else if (tok[0] === '\\') out.push(esc(tok[1]));
    else if (tok[0] === '`') {
      const t = ticks.get(tok.length);
      let close;
      if (t) {
        while (t.next < t.at.length && t.at[t.next] < end) t.next++;
        close = t.at[t.next];
      }
      if (close === undefined) out.push(tok);
      else {
        let code = s.slice(end, close).replaceAll('\n', ' ');
        if (code.length > 2 && code[0] === ' ' && code.endsWith(' ')) code = code.slice(1, -1);
        out.push(`<code>${esc(code)}</code>`);
        end = close + tok.length;
      }
    } else if (tok[0] === '*' || tok[0] === '_') {
      const c = tok[0], before = s[at - 1] ?? ' ', after = s[end] ?? ' ';
      const left = !/\s/.test(after), right = !/\s/.test(before);
      // Globs such as *.js or src/**/x are not emphasis, and nor are underscores inside a name.
      const glob = c === '*' && ((tok.length === 1 && after === '.' && WORD.test(s[end + 1] ?? ''))
        || (before === '/' && (after === '.' || after === '/')) || (after === '/' && (!right || before === '/')));
      const canOpen = left && !glob && (c === '*' || !WORD.test(before));
      const canClose = right && !glob && (c === '*' || !WORD.test(after));
      const parts = tok.length === 3 ? (canClose ? [1, 2] : [2, 1]) : tok.length < 3 ? [tok.length] : null;
      if (!parts) out.push(tok);
      else for (const n of parts) {
        const mark = c.repeat(n), tag = n === 2 ? 'strong' : 'em';
        let paired = false;
        if (canClose && have[mark]) {
          let o;
          do { o = open.pop(); have[o.mark]--; } while (o.mark !== mark);
          // __init__ is a name; only underscores around more than one word make bold.
          if (mark !== '__' || spaceBefore(at) > o.at) {
            out[o.i] = `<${tag}>`;
            out.push(`</${tag}>`);
            paired = true;
          }
        }
        if (!paired) {
          if (canOpen) { open.push({mark, i: out.length, at}); have[mark] = (have[mark] ?? 0) + 1; }
          out.push(mark);
        }
      }
    } else if (tok === '[' || tok === '![') {  // an image is only ever a link to it
      brackets.push(open.length);
      open.push({mark: '[', i: out.length, have});
      have = {};
      out.push(tok);
    } else if (tok === '](') {
      const k = brackets.pop();
      if (k === undefined) out.push(tok);
      else {
        const o = open[k], to = target(s, end);
        open.length = k;  // emphasis left open inside the brackets stays as written
        have = o.have;
        if (to?.url) {
          while (links.length && links.at(-1) > o.i) out[links.pop()] = '', out[links.pop()] = '';  // no links inside links
          const web = /^https?:\/\/./i.test(to.url), leads = web || isFile(to.url);
          out[o.i] = web ? anchor(to.url) : leads ? fileLink(to.url) : `<span title="${esc(to.url)}">`;
          out.push(leads ? '</a>' : '</span>');
          end = to.end;
          links.push(out.length - 1, o.i);
        } else out.push(tok);
      }
    } else {
      const url = address(tok);
      if (/^https?:\/\/./i.test(url)) {
        links.push(out.length + 2, out.length);
        out.push(anchor(url), esc(url), '</a>');
        end = at + url.length;
      } else out.push(esc(tok));
    }
    done = re.lastIndex = end;
  }
  text(s.length);
  return out.join('');
}

function list(lines, i, deep) {
  const first = item(lines[i]), base = first[1].length, ordered = first[2].length > 1 || /\d/.test(first[2]);
  const sibling = l => { const m = item(l); return m && !isRule(l) && m[1].length <= base + 1 && m[1].length >= base && /\d/.test(m[2]) === ordered ? m : null; };
  const items = [];
  let loose = false;
  for (let m; i < lines.length && (m = sibling(lines[i]));) {
    const pad = m[0].length, body = [lines[i].slice(pad)];
    let code = fence(body[0]);
    for (i++; i < lines.length; i++) {
      const l = lines[i];
      if (blank(l)) {
        let j = i + 1;
        while (j < lines.length && blank(lines[j])) j++;
        const more = j < lines.length && indent(lines[j]) >= base + 2;
        if (!more) {
          if (!code && j < lines.length && sibling(lines[j])) loose = true, i = j;
          break;
        }
        for (; i < j; i++) body.push('');
        i--;
        continue;
      }
      // Indented lines belong to the item, and so does a sentence that just wraps onto the next line.
      if (indent(l) < base + 2 && (code || item(l) || starts(lines, i, deep) || blank(body.at(-1)))) break;
      const own = dedent(l, pad);
      if (code) { if (closes(own, code)) code = null; }
      else code = fence(own);
      body.push(own);
    }
    items.push(body);
  }
  const tag = ordered ? 'ol' : 'ul', from = ordered ? parseInt(first[2], 10) : 1;
  return [`<${tag}${from === 1 ? '' : ` start="${from}"`}>${items.map(b => `<li>${blocks(b, deep + 1, !loose && !b.some(blank))}</li>`).join('')}</${tag}>`, i];
}

// `tight` leaves paragraphs unwrapped, as in a list with no blank lines in it.
function blocks(lines, deep, tight = false) {
  const out = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    let m, f, align;
    if (blank(l)) i++;
    else if ((f = fence(l))) {
      const code = [];
      for (i++; i < lines.length && !closes(lines[i], f); i++) code.push(dedent(lines[i], f.pad));
      i++;  // a fence never closed runs to the end
      const lang = l.trim().slice(f.mark.length).trim().split(/\s+/)[0];  // for the chat's highlighter
      out.push(`<pre${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${esc(code.join('\n'))}</code></pre>`);
    } else if ((m = heading(l))) {
      let t = l.slice(m[0].length).trim(), end = t.length;
      while (t[end - 1] === '#') end--;
      if (!end || t[end - 1] === ' ') t = t.slice(0, end).trim();
      const h = `h${Math.min(6, Math.max(4, m[1].length + 2))}`;  // under the panel's own h3
      out.push(`<${h}>${inline(t)}</${h}>`);
      i++;
    } else if (isRule(l)) {
      out.push('<hr>');
      i++;
    } else if (deep < DEEPEST && quoted(l)) {
      const inside = [];
      for (; i < lines.length && quoted(lines[i]); i++) inside.push(lines[i].replace(/^ {0,3}> ?/, ''));
      out.push(`<blockquote>${blocks(inside, deep + 1)}</blockquote>`);
    } else if (deep < DEEPEST && item(l)) {
      const [html, next] = list(lines, i, deep);
      out.push(html);
      i = next;
    } else if ((align = table(lines, i))) {
      const row = (r, tag) => {
        const c = cells(r);
        if (c.length > align.length) c.push(c.splice(align.length - 1).join(' | '));  // keep what doesn't fit
        return `<tr>${align.map((a, k) => `<${tag}${a}>${inline(c[k] ?? '')}</${tag}>`).join('')}</tr>`;
      };
      const rows = [];
      for (i += 2; i < lines.length && lines[i].includes('|') && !blank(lines[i]); i++) rows.push(row(lines[i], 'td'));
      out.push(`<div class="md-table"><table${align.length > 2 ? ' class="md-wide"' : ''}><thead>${row(l, 'th')}</thead><tbody>${rows.join('')}</tbody></table></div>`);
    } else if (indent(l) >= 4 && !tight) {
      const code = [];
      for (; i < lines.length && (indent(lines[i]) >= 4 || blank(lines[i])); i++) code.push(lines[i].slice(4));
      out.push(`<pre><code>${esc(code.join('\n').trimEnd())}</code></pre>`);
    } else {
      const para = [l.trim()];
      for (i++; i < lines.length && !blank(lines[i]) && !starts(lines, i, deep); i++) para.push(lines[i].trim());
      const html = inline(para.join('\n'));
      out.push(tight ? html : `<p>${html}</p>`);
    }
  }
  return out.join('');
}

export const markdown = text => blocks(String(text ?? '').replace(/\r\n?/g, '\n').replace(/^\t+/gm, t => '    '.repeat(t.length)).split('\n'), 0);

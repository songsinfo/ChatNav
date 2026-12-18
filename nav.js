(() => {
'use strict';
const C = ChatNavCore;
const { t } = C;
const siteKind = (() => {
  const h = location.hostname;
  const ex = location.protocol === 'file:' ? document.body.dataset.chatnavExample : '';
  if (h === 'claude.ai' || ex === 'claude') return 'claude';
  if (h === 'gemini.google.com' || ex === 'gemini') return 'gemini';
  if (h === 'chat.deepseek.com' || ex === 'deepseek') return 'deepseek';
  return 'chatgpt';
})();
const isChatGpt = siteKind === 'chatgpt';
const query = siteKind === 'claude'
  ? '[data-testid="user-message"]'
  : siteKind === 'gemini'
    ? 'user-query'
    : siteKind === 'deepseek'
      ? '.ds-message:not(:has(.ds-assistant-message-main-content,.ds-markdown))'
      : '[data-message-author-role="user"],[data-turn="user"],[data-chatgpt-search-unit-key$=":user"],[data-accepted-prompt-id],[data-transcript-key^="user-message-"]';
const answerSel = siteKind === 'gemini'
  ? 'model-response'
  : siteKind === 'deepseek'
    ? '.ds-message:has(.ds-assistant-message-main-content),.ds-message:has(.ds-markdown),.ds-assistant-message-main-content'
    : '[data-message-author-role="assistant"],[data-turn="assistant"],[data-testid="assistant-message"],[data-chatgpt-assistant-response],[data-turn-response="answer"],[data-markdown-text-style="assistant-message"],.font-claude-response,.font-claude-message';
const noiseSel = '[role="dialog"],[data-testid*="thinking"],[data-testid*="artifact"],[data-testid*="canvas"],model-thoughts,.thought-container,.ds-think-content';
const scope = () => {
  const sel = siteKind === 'claude'
    ? '[data-testid="transcript-list"],main'
    : siteKind === 'gemini'
      ? 'chat-window,main'
      : 'main';
  const list = document.querySelectorAll ? [...document.querySelectorAll(sel)] : [];
  const vis = list.find(el => {
    if (!el?.isConnected || el.getClientRects().length === 0) return false;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      if (a.hidden || getComputedStyle(a).display === 'none') return false;
    }
    return true;
  });
  return vis || document.querySelector(sel) || document.querySelector('main') || document.body;
};

const host = document.createElement('aside');
host.id = 'chatnav-tabs';
host.hidden = true;
host.setAttribute('aria-label', t('extName', 'ChatNav · 对话导航'));
const root = host.attachShadow({ mode: 'open' });

const css = document.createElement('style');
root.append(css);
css.textContent = `
:host{
  all:initial;
  position:fixed;
  right:12px;
  top:0;
  height:100vh;
  z-index:2147483600;
  font:13px/1.5 system-ui,-apple-system,"Microsoft YaHei",sans-serif;
  --fg:#1e293b;
  --back:#ffffff;
  --surface:rgba(255,255,255,.92);
  --line:#e2e8f0;
  --muted:#64748b;
  --hover:#f1f5f9;
  --dot:#10b981;
  --dot-ring:rgba(16,185,129,.22);
  --pin:#f59e0b;
  --dash:#94a3b8;
  --accent:#0f766e;
  color:var(--fg);
  color-scheme:light;
  display:flex;
  flex-direction:column;
  justify-content:center;
  align-items:flex-end;
  gap:6px;
  pointer-events:none;
}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box}
button,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0;text-align:left}
button:focus-visible,input:focus-visible{outline:2px solid var(--dot);outline-offset:1px}

#bar{
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:4px;
  pointer-events:auto;
}
#history{display:flex;flex-direction:column;align-items:center;gap:4px}
.icon-btn{
  width:26px;height:26px;
  border-radius:999px;
  display:flex;align-items:center;justify-content:center;
  background:var(--surface);
  border:1px solid var(--line);
  box-shadow:0 2px 8px rgba(15,23,42,.08);
  color:var(--muted);
  font-size:12px;
  position:relative;
  transition:background .12s,color .12s,border-color .12s;
}
.icon-btn:hover,.icon-btn.on{background:var(--fg);color:var(--back);border-color:var(--fg)}

#rail{
  width:28px;
  max-height:70vh;
  overflow:visible;
  padding:8px 0;
  border-radius:999px;
  background:var(--surface);
  border:1px solid var(--line);
  box-shadow:0 4px 16px rgba(15,23,42,.08);
  backdrop-filter:blur(8px);
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:1px;
  pointer-events:auto;
}
.node{
  width:24px;
  display:flex;
  align-items:center;
  justify-content:center;
  flex-shrink:0;
  border-radius:6px;
}
.node.q{height:var(--qh,14px)}
.node.q i{
  display:block;
  width:var(--ds,6px);height:var(--ds,6px);
  border-radius:50%;
  background:var(--dot);
  opacity:var(--fx-op,.65);
  transform:translateX(var(--fx-x,0px)) scale(var(--fx-scale,1));
  transition:transform .12s cubic-bezier(.22,1,.36,1),opacity .12s ease,box-shadow .12s ease;
  will-change:transform;
}
.node.q.pin i{background:var(--pin);opacity:.92}
.node.q.on i{
  opacity:1;
  box-shadow:0 0 0 3px var(--dot-ring);
}
.node.q:hover i{
  opacity:1;
  box-shadow:0 0 0 4px var(--dot-ring);
}

.panel{
  position:fixed;
  right:46px;
  width:min(320px,calc(100vw - 60px));
  background:var(--back);
  border:1px solid var(--line);
  box-shadow:0 12px 36px rgba(15,23,42,.16);
  border-radius:12px;
  padding:12px;
  overflow:auto;
  max-height:74vh;
  overscroll-behavior:contain;
  pointer-events:auto;
}
#toc{
  top:50%;
  transform:translateY(-50%);
  width:min(310px,calc(100vw - 60px));
  transition:opacity .15s ease;
}
.toc-row{display:flex;align-items:center;gap:2px;border-radius:6px}
.toc-row:hover,.toc-row.on{background:var(--hover)}
.toc-row .choice{flex:1;min-width:0;background:none}
.toc-row .choice:hover{background:none}
.toc-row .ops{display:none;align-items:center;gap:1px;padding-right:4px;flex-shrink:0}
.toc-row:hover .ops,.toc-row.on .ops{display:flex}
.toc-row .op{padding:2px 5px;border-radius:5px;font-size:11px;color:var(--muted)}
.toc-row .op:hover{background:var(--line);color:var(--fg)}
.toc-orig{
  padding:0 10px 5px 22px;
  font-size:11px;line-height:1.45;color:var(--muted);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}

.line{display:flex;align-items:center;gap:6px;justify-content:space-between;margin:0 0 8px}
.line:last-child{margin-bottom:0}
.minor{font-size:11px;color:var(--muted)}
.badge{
  font-size:10px;line-height:1;padding:3px 6px;border-radius:999px;
  background:rgba(16,185,129,.12);color:var(--accent);font-weight:600;
}
.title{font-weight:650;font-size:13px;color:var(--fg);margin:0 0 6px;overflow-wrap:anywhere}
.question{
  overflow-wrap:anywhere;
  padding:8px 10px;
  line-height:1.55;
  font-size:12px;
  color:var(--muted);
  background:var(--hover);
  border-radius:8px;
  display:block;
  width:100%;
  margin:0 0 8px;
}
.question .clamp{
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
}
.question:hover{color:var(--fg)}
.choice{
  width:100%;
  padding:5px 8px;
  display:flex;
  align-items:center;
  gap:6px;
  border-radius:6px;
  font-size:12px;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
}
.choice:hover,.ctrl:hover,.choice.sel,.choice.on{background:var(--hover)}
.choice.sel,.choice.on{font-weight:650;color:var(--accent)}
.choice .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
.toc-dot{width:7px;height:7px;border-radius:50%;background:var(--dot);flex-shrink:0}
.toc-dot.pin{background:var(--pin)}
.toc-sub{padding-left:20px;color:var(--muted);font-size:11.5px}
.toc-dash{width:8px;height:1.5px;border-radius:2px;background:var(--dash);flex-shrink:0}

.ctrl{padding:4px 8px;border-radius:6px;font-size:12px;white-space:nowrap;color:var(--muted)}
.ctrl:hover{color:var(--fg)}
.solid{background:var(--fg);color:var(--back);padding:6px 12px;border-radius:8px;font-size:12px;white-space:nowrap}

#editor input{
  border:1px solid var(--line);
  background:var(--back);
  padding:7px 9px;
  border-radius:8px;
  width:100%;
  font-size:12.5px;
}

#note{
  position:fixed;right:20px;bottom:24px;
  background:var(--fg);color:var(--back);
  border-radius:10px;padding:8px 13px;font-size:12px;
  box-shadow:0 6px 20px rgba(15,23,42,.22);
  pointer-events:auto;
  display:flex;align-items:center;gap:10px;
}
#note button{
  color:var(--back);opacity:.85;font-size:11.5px;
  padding:2px 7px;border-radius:6px;border:1px solid rgba(255,255,255,.3);
}
#note button:hover{opacity:1;background:rgba(255,255,255,.14)}

@media(prefers-color-scheme:dark){
  :host{
    --back:#1e2530;
    --surface:rgba(30,37,48,.9);
    --fg:#f1f5f9;
    --line:#334155;
    --hover:#2b3648;
    --muted:#94a3b8;
    --dash:#64748b;
    --accent:#34d399;
    color-scheme:dark;
  }
}
`;

const bar = document.createElement('div'); bar.id = 'bar';
const hist = document.createElement('div'); hist.id = 'history';
const tocBtn = document.createElement('button'); tocBtn.id = 'toggle-toc'; tocBtn.className = 'icon-btn'; tocBtn.textContent = '≡';
tocBtn.title = t('toggleToc', '展开或收起目录');
tocBtn.setAttribute('aria-label', tocBtn.title);
bar.append(hist, tocBtn);

const rail = document.createElement('div');
rail.id = 'rail';
rail.tabIndex = 0;
rail.setAttribute('role', 'slider');
rail.setAttribute('aria-label', t('railLabel', '对话导航轨，上下键浏览，回车跳转'));

const toc = document.createElement('div'); toc.id = 'toc'; toc.className = 'panel'; toc.hidden = true;
const popup = document.createElement('div'); popup.id = 'popup'; popup.className = 'panel'; popup.hidden = true;
const editor = document.createElement('div'); editor.id = 'editor'; editor.className = 'panel'; editor.hidden = true;
const note = document.createElement('div'); note.id = 'note'; note.hidden = true; note.setAttribute('role', 'status');

root.append(bar, rail, toc, popup, editor, note);

function el(parent, tag, cls, txt, fn) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt !== undefined && txt !== null) n.textContent = txt;
  if (fn) n.onclick = fn;
  parent.append(n);
  return n;
}
const button = (p, c, s, f) => el(p, 'button', c, s, f);
function iconButton(parent, cls, icon, label, action) {
  const b = button(parent, cls, icon, action);
  b.title = label;
  b.setAttribute('aria-label', label);
}

let rows = [], prefs = {};
let byId = new Map(), route = '', box = null, positions = [], partPositions = [];
let active = -1, activePart = -1, back = [], forward = [];
let layoutFrame = 0, scrollFrame = 0, notice = 0, hideTimer = 0, lock = null, scanTimer = 0;
let focusIndex = -1, focusPart = -1, hoverTimer = 0, tocOpen = false;
let generation = 0, loading = false, saveQueue = Promise.resolve();
let nodeIds = new WeakMap(), duplicates = new Map();
let capturedTurns = [], knownY = new Map(), pendingJump = null;

const storage = globalThis.chrome?.storage?.local;
const storageChanged = globalThis.chrome?.storage?.onChanged;
const convIdOf = path => ((path || '').match(/\/(?:c|chat)\/([0-9a-f][0-9a-f-]{18,})/i) || [])[1] || '';

const canPersistRoute = r => {
  if (!storage || !r) return false;
  try { return /\/(c|chat|share|app|gem)\/[^/]+/.test(new URL(r).pathname); }
  catch { return /\/(c|chat|share|app|gem)\/[^/]+/.test(r); }
};

function cancelPendingJump(clearBanner = true) {
  if (pendingJump?.timer) clearTimeout(pendingJump.timer);
  pendingJump = null;
  if (clearBanner && note.dataset.sticky === '1') {
    delete note.dataset.sticky;
    note.hidden = true;
    note.replaceChildren();
  }
}

function showLoadingJump(msg) {
  clearTimeout(notice);
  note.dataset.sticky = '1';
  note.replaceChildren();
  el(note, 'span', '', msg);
  button(note, '', t('cancel', '取消'), () => cancelPendingJump(true));
  note.hidden = false;
}

function pullCapturedTurns() {
  if (!isChatGpt) return;
  const cid = convIdOf(location.pathname);
  if (!cid || typeof CustomEvent === 'undefined') return;
  document.dispatchEvent(new CustomEvent('chatnav:turns-pull', { detail: cid }));
}

function notify(s) {
  clearTimeout(notice);
  delete note.dataset.sticky;
  note.replaceChildren();
  note.textContent = s;
  note.hidden = false;
  notice = setTimeout(() => { note.hidden = true; }, 2600);
}

function closeHover() {
  clearTimeout(hoverTimer);
  popup.hidden = true;
  focusIndex = -1;
  focusPart = -1;
}

function closeModals() {
  closeHover();
  editor.hidden = true;
}

function setRight() {
  if (!box) return;
  const right = box === document.scrollingElement
    ? document.documentElement.clientWidth
    : box.getBoundingClientRect().left + box.clientLeft + box.clientWidth;
  const gap = Math.max(8, innerWidth - right + 8);
  host.style.right = gap + 'px';
  const panelRight = Math.min(gap + 34, Math.max(8, innerWidth - 200));
  for (const p of [popup, editor, toc]) {
    p.style.right = panelRight + 'px';
    p.style.width = Math.min(p === toc ? 310 : 320, innerWidth - panelRight - 8) + 'px';
  }
}

function place(p, center) {
  p.hidden = false;
  p.style.top = Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, center - p.offsetHeight / 2)) + 'px';
}

function applyLocalPatch(patchMap) {
  for (const [id, patch] of Object.entries(patchMap || {})) {
    const next = { ...(prefs[id] || {}) };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      if (v === null) delete next[k];
      else next[k] = v;
    }
    if (Object.keys(next).length) prefs[id] = next;
    else delete prefs[id];
  }
}

function persistPatch(patchMap, targetRoute = route) {
  if (!targetRoute || location.origin + location.pathname !== targetRoute) return;
  applyLocalPatch(patchMap);
  if (!canPersistRoute(targetRoute)) {
    notify(t('pageOnly', '本次修改仅在当前页面生效'));
    return;
  }
  const key = targetRoute, current = generation, value = { ...prefs };
  saveQueue = saveQueue
    .then(() => storage.set({ [key]: value }))
    .catch(() => { if (current === generation) notify(t('saveError', '无法保存到本机')); });
}

function reset() {
  route = location.origin + location.pathname;
  back = []; forward = []; prefs = {}; rows = []; byId.clear();
  box = null; active = -1; activePart = -1;
  nodeIds = new WeakMap(); duplicates = new Map();
  capturedTurns = []; knownY = new Map(); cancelPendingJump();
  const current = ++generation;
  lock = null; closeModals(); historyUI(); host.hidden = true;
  pullCapturedTurns();
  const key = route;
  loading = Boolean(storage);
  if (storage) {
    saveQueue.then(() => storage.get(key)).then(obj => {
      if (current === generation) prefs = obj?.[key] || {};
    }).catch(() => {
      if (current === generation) notify(t('readError', '无法读取本地设置'));
    }).finally(() => {
      if (current === generation) { loading = false; scan(); }
    });
  }
}

function update(r, nextSettings) {
  if (loading || route !== location.origin + location.pathname) return;
  const cur = rows[byId.get(r.id)];
  if (!cur || (r.node && cur.node && cur.node !== r.node)) return;
  persistPatch({ [r.id]: nextSettings });
  closeModals();
  scan();
}

function scroller(node) {
  const mounted = rows.filter(r => available(r.node));
  const check = (a, requireOverflow) =>
    a && /auto|scroll/.test(getComputedStyle(a).overflowY)
    && a.clientHeight > 0
    && (!requireOverflow || a.scrollHeight > a.clientHeight)
    && (!mounted.length || mounted.every(r => a.contains(r.node)));

  if (node) {
    for (let a = node.parentElement; a && a !== document.body; a = a.parentElement) {
      if (check(a, true)) return a;
    }
    for (let a = node.parentElement; a && a !== document.body; a = a.parentElement) {
      if (check(a, false)) return a;
    }
  }
  const page = scope();
  let best = null, bestH = 0;
  const candidates = page ? [page, ...(page.querySelectorAll?.('div,section,main') || [])] : [];
  for (const a of candidates) {
    if (!a || !/auto|scroll/.test(getComputedStyle(a).overflowY)) continue;
    if (a.clientHeight > bestH && a.scrollHeight >= a.clientHeight) {
      best = a;
      bestH = a.clientHeight;
    }
  }
  return best || document.scrollingElement;
}

const viewport = () => box === document.scrollingElement ? 0 : box.getBoundingClientRect().top;
const margin = () => Math.min(96, Math.max(64, innerHeight * 0.1));
const text = n => (n?.textContent || '').trim().replace(/\s+/g, ' ');
function rectTarget(n) {
  if (!n) return n;
  if (n.getClientRects().length > 0) return n;
  for (let a = n.parentElement; a && a !== box && a !== document.body; a = a.parentElement) {
    if (a.getClientRects().length > 0) return a;
  }
  return n;
}
const y = n => rectTarget(n).getBoundingClientRect().top - viewport() + box.scrollTop;
function available(n) {
  if (!n?.isConnected) return false;
  if (n.getClientRects().length > 0) return true;
  for (let a = n; a && a !== document.body; a = a.parentElement) {
    if (a.hidden || getComputedStyle(a).display === 'none') return false;
  }
  return true;
}

function extractAnswerSnippet(answerNode) {
  if (!answerNode) return '';
  if (!answerNode.cloneNode) return text(answerNode).slice(0, 120);
  const clone = answerNode.cloneNode(true);
  clone.querySelectorAll?.('pre,button,summary,' + noiseSel).forEach(n => n.remove());
  return text(clone).slice(0, 120);
}

function extractUserText(n) {
  if (siteKind === 'gemini') {
    const target = n.querySelector('.query-text,.query-text-line,user-query-content') || n;
    if (target.cloneNode) {
      const clone = target.cloneNode(true);
      clone.querySelectorAll?.('button,[role="button"],mat-icon,svg,.cdk-visually-hidden,.sr-only,script,style').forEach(x => x.remove());
      const t = text(clone);
      if (t) return t;
    }
    const raw = text(target);
    if (raw) return raw;
    return n.querySelector('img,user-uploaded-image,user-uploaded-file,file-preview,.file-chip') ? null : '';
  }
  const msg = n.querySelector('[data-message-author-role="user"],[data-accepted-prompt-id]') || n;
  return text(msg).replace(/^(?:You said\s*[:：]|你说\s*[:：])\s*/i, '');
}

function scan() {
  if (!host.isConnected) document.body.append(host);
  if (route !== location.origin + location.pathname) reset();
  if (loading) return;

  const page = scope(), domRows = [];
  for (const n of page.querySelectorAll(query + ',' + answerSel + ',h1,h2,h3,pre,strong')) {
    if (n.closest('nav,aside,form,button,summary,[contenteditable=true]')) continue;
    if (n.matches(query)) {
      if (n.parentElement?.closest(query) || !available(n)) continue;
      const msg = n.querySelector('[data-message-author-role="user"],[data-accepted-prompt-id]') || n;
      const userText = extractUserText(n);
      const q = userText ?? t('attachment', '[图片或文件]');
      if (!q) continue;
      const rawIds = [
        msg.getAttribute('data-message-id'),
        n.closest('[data-message-id]')?.getAttribute('data-message-id'),
        msg.getAttribute('data-accepted-prompt-id'),
        n.getAttribute('data-accepted-prompt-id'),
        msg.getAttribute('data-chatgpt-search-message-ids'),
        n.getAttribute('data-chatgpt-search-message-ids'),
        (msg.getAttribute('data-chatgpt-search-unit-key') || '').replace(/:user$/, ''),
        (n.getAttribute('data-chatgpt-search-unit-key') || '').replace(/:user$/, ''),
        n.getAttribute('data-transcript-key'),
        n.getAttribute('data-turn-key'),
        n.closest('[data-turn-id]')?.getAttribute('data-turn-id'),
        n.closest('[data-virtual-list-item-key]')?.getAttribute('data-virtual-list-item-key'),
        siteKind === 'gemini' ? (n.parentElement?.id || n.parentElement?.parentElement?.id) : null
      ].filter(Boolean);
      const stable = rawIds[0] || null;
      let saved = nodeIds.get(n);
      if (!saved || saved.q !== q || saved.stable !== stable) {
        // Keep existing Gemini attachment bookmark IDs across UI languages.
        const id0 = stable || C.hash(userText ?? '[图片或文件]');
        const duplicate = stable ? 0 : (duplicates.get(id0) || 0);
        if (!stable) duplicates.set(id0, duplicate + 1);
        saved = { q, stable, id: 'm:' + id0 + ':' + duplicate };
        nodeIds.set(n, saved);
      }
      domRows.push({ id: saved.id, rawIds, q, node: n, parts: [], sections: [], titles: [], bold: '', answerNode: null, answer: '' });
    } else if (n.matches(answerSel)) {
      const last = domRows[domRows.length - 1];
      if (!last || n.closest(query + ',' + noiseSel) || !available(n)) continue;
      if (!last.answerNode) last.answerNode = n;
    } else {
      const last = domRows[domRows.length - 1];
      const ans = last ? n.closest(answerSel) : null;
      if (!last || !ans || n.closest(query + ',' + noiseSel) || !available(n)) continue;
      if (!last.answerNode) last.answerNode = ans;
      if (n.tagName === 'STRONG') {
        if (!last.bold) last.bold = text(n).slice(0, 70);
        continue;
      }
      const code = n.tagName === 'PRE';
      const content = text(code ? (n.querySelector('code') || n) : n);
      if (!content) continue;
      const name = code ? (t('code', '代码') + ' · ' + content.slice(0, 42)) : C.clean(content).slice(0, 80);
      if (!name) continue;
      const part = { node: n, name, code };
      last.parts.push(part);
      if (!code) {
        last.titles.push(name);
        last.sections.push(part);
      }
    }
  }

  let next = domRows;
  if (capturedTurns.length) {
    const norm = s => (s || '').replace(/\s+/g, '').slice(0, 60);
    const usedDom = new Set();
    const domByRaw = new Map();
    for (const dr of domRows) {
      for (const rid of (dr.rawIds || [])) {
        if (!domByRaw.has(rid)) domByRaw.set(rid, dr);
      }
    }
    const merged = [];
    for (const ct of capturedTurns) {
      let dr = ct.id ? domByRaw.get(ct.id) : null;
      if (!dr || usedDom.has(dr)) {
        const cn = norm(ct.q);
        dr = domRows.find(d => !usedDom.has(d) && (d.q === ct.q || (cn && (norm(d.q).startsWith(cn) || cn.startsWith(norm(d.q)))))) || null;
      }
      if (dr) usedDom.add(dr);
      const q = dr?.q || ct.q || t('attachment', '[图片或文件]');
      const id = 'm:' + ct.id + ':0';
      const ctSections = (ct.headings || []).map(h => C.clean(h).slice(0, 80)).filter(Boolean);
      if (dr) {
        const sections = dr.sections.length ? dr.sections : ctSections.map(name => ({ node: null, name, code: false }));
        const parts = dr.parts.length ? dr.parts : sections;
        const titles = dr.titles.length ? dr.titles : ctSections;
        merged.push({
          id, q, node: dr.node,
          parts, sections, titles,
          bold: dr.bold || ct.bold || '',
          answerNode: dr.answerNode, answer: ct.answer || ''
        });
      } else {
        const sections = ctSections.map(name => ({ node: null, name, code: false }));
        merged.push({
          id, q, node: null,
          parts: sections, sections, titles: ctSections,
          bold: ct.bold || '', answerNode: null, answer: ct.answer || ''
        });
      }
    }
    for (const dr of domRows) {
      if (!usedDom.has(dr)) merged.push(dr);
    }
    next = merged;
  }

  next.forEach((r, i) => {
    const opt = prefs[r.id] || {};
    r.manual = Boolean(opt.label);
    r.label = opt.label || C.label(r.q, r.titles, r.bold, i + 1);
    r.pin = Boolean(opt.pin);
  });

  const changed = next.length !== rows.length || next.some((r, i) => {
    const prev = rows[i];
    if (!prev) return true;
    return r.node !== prev.node || r.label !== prev.label || r.pin !== prev.pin || r.id !== prev.id
      || r.sections.length !== prev.sections.length
      || r.sections.some((s, j) => s.name !== prev.sections[j]?.name || s.node !== prev.sections[j]?.node);
  });
  const partsChanged = tocOpen && next.some((r, i) => r.parts.map(p => p.name).join('\n') !== rows[i]?.parts.map(p => p.name).join('\n'));
  const previewChanged = !popup.hidden && next[focusIndex]
    && next[focusIndex].parts.map(p => p.name).join('\n') !== rows[focusIndex]?.parts.map(p => p.name).join('\n');

  rows = next;
  byId = new Map(rows.map((r, i) => [r.id, i]));
  host.hidden = !rows.length;
  if (!rows.length) {
    resize.disconnect(); box = null; positions = []; partPositions = [];
    active = -1; activePart = -1; closeModals(); toc.hidden = true; tocOpen = false; tocBtn.classList.remove('on');
    return;
  }

  const firstMounted = rows.find(r => available(r.node))?.node || null;
  const nextBox = scroller(firstMounted);
  if (changed || box !== nextBox) {
    box = nextBox;
    resize.disconnect();
    resize.observe(box);
    const blocks = new Set(rows.filter(r => r.node).map(r => r.node.closest('article,section,[data-testid="transcript-row"]') || r.node));
    for (const n of page.querySelectorAll(answerSel + ',[data-testid="transcript-row"]')) blocks.add(n);
    blocks.forEach(n => resize.observe(n));
    if (editor.hidden) closeHover();
    draw();
    if (tocOpen) drawToc();
  } else if (partsChanged) {
    drawToc();
  }
  if (previewChanged && !popup.hidden) {
    const i = focusIndex, pIdx = focusPart;
    const center = popup.getBoundingClientRect().top + popup.offsetHeight / 2;
    popup.hidden = true;
    show(i, center, pIdx);
  }
  layout();
  if (pendingJump) resolvePendingJump();
}

function layout() {
  if (layoutFrame) return;
  layoutFrame = requestAnimationFrame(() => {
    layoutFrame = 0;
    if (!rows.length) return;
    const firstMounted = rows.find(r => available(r.node))?.node || null;
    const nextBox = scroller(firstMounted);
    if (box !== nextBox) {
      if (box) resize.unobserve(box);
      box = nextBox;
      resize.observe(box);
      lock = null;
      active = -1;
      activePart = -1;
    }
    setRight();
    const totalH = Math.max(box.scrollHeight || 1, box.clientHeight || 1);
    const rawPos = rows.map(r => {
      if (available(r.node)) {
        const pos = y(r.node);
        knownY.set(r.id, pos);
        return pos;
      }
      return knownY.has(r.id) ? knownY.get(r.id) : null;
    });
    positions = rawPos.map((p, i) => {
      if (p !== null) return p;
      let prevIdx = -1, nextIdx = -1;
      for (let k = i - 1; k >= 0; k--) { if (rawPos[k] !== null) { prevIdx = k; break; } }
      for (let k = i + 1; k < rawPos.length; k++) { if (rawPos[k] !== null) { nextIdx = k; break; } }
      const lo = prevIdx >= 0 ? rawPos[prevIdx] : 0;
      const hi = nextIdx >= 0 ? rawPos[nextIdx] : totalH;
      const span = Math.max(1, (nextIdx >= 0 ? nextIdx : rows.length) - prevIdx);
      return lo + ((i - prevIdx) / span) * Math.max(0, hi - lo);
    });
    partPositions = [];
    rows.forEach((r, i) => {
      r.sections.forEach((s, j) => {
        if (available(s.node)) partPositions.push({ i, j, y: y(s.node) });
      });
    });
    if (lock && performance.now() < lock.until && available(lock.node)) {
      const d = rectTarget(lock.node).getBoundingClientRect().top - viewport() - lock.top;
      if (Math.abs(d) > 2) box.scrollBy({ top: d, behavior: 'instant' });
    } else {
      lock = null;
    }
    highlight();
  });
}

function highlight() {
  scrollFrame = 0;
  if (!rows.length || positions.length !== rows.length) return;
  const cursor = box.scrollTop + margin() + 8;
  const i = C.locate(positions, cursor);
  let p = -1;
  const secOfRow = partPositions.filter(x => x.i === i);
  if (secOfRow.length) {
    const idx = C.locate(secOfRow.map(x => x.y), cursor);
    if (secOfRow[idx] && secOfRow[idx].y <= cursor) p = secOfRow[idx].j;
  }
  if (i === active && p === activePart) return;
  active = i; activePart = p;
  rail.querySelectorAll('.node.q').forEach(n => {
    n.classList.toggle('on', Number(n.dataset.i) === i);
  });
  if (tocOpen) {
    toc.querySelectorAll('[data-toc-row]').forEach(n => n.classList.toggle('on', Number(n.dataset.tocRow) === i));
    toc.querySelectorAll('[data-toc-q]').forEach(n => n.classList.toggle('on', Number(n.dataset.tocQ) === i));
    toc.querySelectorAll('[data-toc-s]').forEach(n => n.classList.toggle('on', Number(n.dataset.tocSq) === i && Number(n.dataset.tocS) === p));
  }
  rail.setAttribute('aria-valuenow', i + 1);
}

function remember() {
  if (!rows.length) return null;
  const r = rows[C.locate(positions, box.scrollTop + margin() + 8)] || rows[0];
  if (!available(r.node)) {
    return { id: r.id, node: null, section: '', top: margin(), scroll: box.scrollTop };
  }
  const near = [{ node: r.node, name: '' }, ...r.parts]
    .filter(p => available(p.node) && p.node.getBoundingClientRect().top <= viewport() + margin() + 10)
    .pop();
  const n = near?.node || r.node;
  return { id: r.id, node: n, section: near?.name, top: n.getBoundingClientRect().top - viewport(), scroll: box.scrollTop };
}

function align(n, top) {
  lock = { node: n, top, until: performance.now() + 850 };
  const target = rectTarget(n);
  box.scrollBy({ top: target.getBoundingClientRect().top - viewport() - top, behavior: 'instant' });
  layout();
  closeHover();
}

function findSectionNode(r, sectionName) {
  if (!r || !sectionName) return null;
  const direct = r.parts.find(p => p.name === sectionName && available(p.node))?.node;
  if (direct) return direct;
  if (r.answerNode && available(r.answerNode)) {
    const target = C.clean(sectionName);
    for (const h of r.answerNode.querySelectorAll('h1,h2,h3')) {
      if (!available(h)) continue;
      const name = C.clean(text(h)).slice(0, 80);
      if (name === sectionName || name === target) return h;
    }
  }
  return null;
}

function resolvePendingJump() {
  if (!pendingJump) return;
  if (!box || !box.isConnected || box === document.scrollingElement) {
    const firstMounted = rows.find(r => available(r.node))?.node || null;
    box = scroller(firstMounted);
  }
  if (!box) { cancelPendingJump(true); return; }

  const { id, sectionName, targetIdx } = pendingJump;
  const idx = byId.get(id);
  const r = idx !== undefined ? rows[idx] : null;
  if (!r) { cancelPendingJump(true); return; }

  const secNode = sectionName ? findSectionNode(r, sectionName) : null;
  const targetNode = sectionName ? (secNode || (available(r.node) ? r.node : null)) : (available(r.node) ? r.node : null);
  if (targetNode) {
    cancelPendingJump(true);
    align(targetNode, margin());
    return;
  }

  let minMounted = Infinity, maxMounted = -1;
  rows.forEach((row, i) => {
    if (available(row.node)) {
      if (i < minMounted) minMounted = i;
      if (i > maxMounted) maxMounted = i;
    }
  });

  const progressSig = `${box.scrollHeight}|${minMounted}|${maxMounted}`;
  if (pendingJump.lastSig !== progressSig) {
    pendingJump.lastSig = progressSig;
    pendingJump.stalled = 0;
  } else {
    pendingJump.stalled = (pendingJump.stalled || 0) + 1;
  }

  const now = performance.now();
  if (!pendingJump.startedAt) pendingJump.startedAt = now;
  if (pendingJump.stalled >= 100 || (now - pendingJump.startedAt) >= 60000) {
    cancelPendingJump(true);
    notify(t('timeout', '加载超时，请手动滚动查看'));
    return;
  }
  pendingJump.attempts++;

  const goingUp = targetIdx < minMounted;
  const goingDown = maxMounted >= 0 && targetIdx > maxMounted;
  const turn = targetIdx + 1;
  showLoadingJump(goingDown
    ? t('loadingDown', '正在向下加载第 ' + turn + ' 轮…', turn)
    : t('loadingUp', '正在向上加载第 ' + turn + ' 轮…', turn));

  const step = Math.max(box.clientHeight * 1.35, 900);
  if (pendingJump.attempts === 1 && knownY.has(id)) {
    box.scrollTo({ top: Math.max(0, knownY.get(id) - margin()), behavior: 'instant' });
  } else if (goingUp || (!goingDown && pendingJump.attempts === 1 && targetIdx < rows.length / 2)) {
    if (box.scrollTop <= 2) {
      pendingJump.atTop = (pendingJump.atTop || 0) + 1;
      if (pendingJump.atTop % 2 === 1) {
        box.scrollTo({ top: Math.min(60, Math.max(24, box.scrollHeight - box.clientHeight)), behavior: 'instant' });
      } else {
        box.scrollTo({ top: 0, behavior: 'instant' });
      }
    } else {
      pendingJump.atTop = 0;
      box.scrollTo({ top: Math.max(0, box.scrollTop - step), behavior: 'instant' });
    }
  } else if (goingDown || (!goingUp && pendingJump.attempts === 1)) {
    const maxScroll = Math.max(0, box.scrollHeight - box.clientHeight);
    box.scrollTo({ top: Math.min(maxScroll, box.scrollTop + step), behavior: 'instant' });
  }

  clearTimeout(pendingJump.timer);
  pendingJump.timer = setTimeout(() => resolvePendingJump(), 250);
}

function go(r, n = r.node, sectionName = '') {
  if (!byId.has(r.id) || route !== location.origin + location.pathname) {
    notify(t('unloaded', '这段内容已卸载，请手动滚动加载'));
    queue();
    return;
  }
  cancelPendingJump();
  const here = remember();
  if (here) back.push(here);
  if (back.length > 40) back.shift();
  forward = [];
  historyUI();
  const resolved = (n && available(n)) ? n : (sectionName ? findSectionNode(r, sectionName) : (available(r.node) ? r.node : null));
  if (resolved) {
    align(resolved, margin());
  } else {
    closeHover();
    pendingJump = { id: r.id, sectionName, targetIdx: byId.get(r.id), attempts: 0, timer: 0, stalled: 0, startedAt: 0, lastSig: '' };
    resolvePendingJump();
  }
}

function travel(from, to) {
  const a = from.pop();
  if (!a) return;
  const here = remember();
  if (here) to.push(here);
  const r = rows[byId.get(a.id)];
  const node = available(a.node) ? a.node : (a.section ? r?.parts.find(p => p.name === a.section)?.node : r?.node);
  if (available(node)) align(node, a.top);
  else {
    lock = null;
    box.scrollTo({ top: a.scroll, behavior: 'instant' });
    notify(t('approximate', '原文已卸载，已返回近似位置'));
  }
  historyUI();
}

function historyUI() {
  hist.replaceChildren();
  if (back.length) {
    const b = button(hist, 'icon-btn', '↩', () => travel(back, forward));
    b.title = t('backHint', '回到刚才的位置');
    b.setAttribute('aria-label', t('back', '回原位'));
  }
  if (forward.length) {
    const b = button(hist, 'icon-btn', '→', () => travel(forward, back));
    b.title = t('forward', '前进');
    b.setAttribute('aria-label', b.title);
  }
}

function edit(r) {
  closeModals();
  editor.replaceChildren();
  el(editor, 'div', 'title', t('customTitle', '自定义标题'));
  const input = el(editor, 'input', '', '');
  input.setAttribute('aria-label', t('customTitle', '自定义标题'));
  input.maxLength = 48;
  input.value = r.label;
  const actions = el(editor, 'div', 'line', '');
  actions.style.marginTop = '10px';
  button(actions, 'ctrl', t('resetTitle', '恢复自动'), () => update(r, { label: null, pin: false }));
  button(actions, 'ctrl', t('cancel', '取消'), closeModals);
  const save = () => update(r, { label: input.value.trim() || null, pin: true });
  button(actions, 'solid', t('save', '保存'), save);
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) save(); };
  place(editor, innerHeight / 2);
  input.select();
}

function show(i, center, secIdx = -1) {
  clearTimeout(hideTimer);
  if (tocOpen || !editor.hidden || !rows[i] || (!popup.hidden && focusIndex === i && focusPart === secIdx)) return;
  focusIndex = i;
  focusPart = secIdx;
  const r = rows[i];
  popup.replaceChildren();

  const head = el(popup, 'div', 'line', '');
  const left = el(head, 'div', '', '');
  left.style.display = 'flex'; left.style.alignItems = 'center'; left.style.gap = '6px';
  el(left, 'span', 'minor', (i + 1) + ' / ' + rows.length);
  if (r.manual) el(left, 'span', 'badge', t('manual', '手动'));

  const right = el(head, 'div', '', '');
  right.style.display = 'flex'; right.style.gap = '2px';
  iconButton(right, 'ctrl', r.pin ? '★' : '☆', r.pin ? t('unpin', '取消固定') : t('pin', '固定'), () => update(r, { pin: !r.pin }));
  button(right, 'ctrl', t('rename', '改名'), () => edit(r));

  const titleEl = el(popup, 'div', 'title', r.label);
  titleEl.title = r.q;
  const answerPreview = (r.answer || (r.answerNode ? extractAnswerSnippet(r.answerNode) : '')).trim();
  if (answerPreview) {
    const clipped = answerPreview.length > 60 ? answerPreview.slice(0, 60) + '…' : answerPreview;
    const qBox = button(popup, 'question', '', () => go(r, r.answerNode || r.node));
    el(qBox, 'span', 'clamp', clipped);
  }

  if (r.parts.length) {
    el(popup, 'div', 'minor', t('sections', '回答内章节与代码'));
    let sCount = 0;
    r.parts.forEach(part => {
      const isSelected = !part.code && sCount === secIdx;
      if (!part.code) sCount++;
      const b = button(popup, 'choice' + (isSelected ? ' sel' : ''), '', () => go(r, part.node, part.name));
      el(b, 'span', 'txt', '↳ ' + part.name);
    });
  }

  popup.scrollTop = 0;
  place(popup, center);
}

function hover(i, center, secIdx = -1) {
  clearTimeout(hoverTimer);
  if (tocOpen) return;
  if (popup.hidden) show(i, center, secIdx);
  else if (i !== focusIndex || secIdx !== focusPart) {
    hoverTimer = setTimeout(() => show(i, center, secIdx), 140);
  }
}

function drawToc() {
  toc.replaceChildren();
  const head = el(toc, 'div', 'line', '');
  el(head, 'div', 'title', t('toc', '对话目录 (' + rows.length + ')', rows.length));
  iconButton(head, 'ctrl', '✕', t('closeToc', '关闭目录'), () => { tocOpen = false; toc.hidden = true; tocBtn.classList.remove('on'); });

  rows.forEach((r, i) => {
    const wrap = el(toc, 'div', 'toc-row' + (i === active ? ' on' : ''), '');
    wrap.dataset.tocRow = i;
    const qBtn = button(wrap, 'choice' + (i === active ? ' on' : ''), '', () => go(r));
    qBtn.dataset.tocQ = i;
    qBtn.title = r.q;
    el(qBtn, 'span', 'toc-dot' + (r.pin ? ' pin' : ''), '');
    el(qBtn, 'span', 'txt', (i + 1) + '. ' + r.label);
    if (r.manual) el(qBtn, 'span', 'badge', t('manual', '手动'));
    qBtn.oncontextmenu = e => { e.preventDefault(); edit(r); };

    const ops = el(wrap, 'div', 'ops', '');
    iconButton(ops, 'op', r.pin ? '★' : '☆', r.pin ? t('unpin', '取消固定') : t('pin', '固定'), () => update(r, { pin: !r.pin }));
    iconButton(ops, 'op', '✎', t('rename', '改名'), () => edit(r));

    let sIdx = 0;
    r.parts.forEach(part => {
      const pBtn = button(toc, 'choice toc-sub' + (!part.code && i === active && sIdx === activePart ? ' on' : ''), '', () => go(r, part.node, part.name));
      if (!part.code) {
        pBtn.dataset.tocSq = i;
        pBtn.dataset.tocS = sIdx;
        sIdx++;
      }
      pBtn.title = part.name;
      el(pBtn, 'span', 'toc-dash', '');
      el(pBtn, 'span', 'txt', part.name);
    });
  });
}

function applyFisheye(clientY) {
  const nodes = rail.querySelectorAll('.node.q');
  if (!nodes.length) return;
  const rect = rail.getBoundingClientRect();
  const pad = 8;
  const innerH = Math.max(1, rect.height - pad * 2);
  const step = innerH / nodes.length;
  const radius = Math.max(52, step * 3.8);
  nodes.forEach((n, idx) => {
    const cy = rect.top + pad + (idx + 0.5) * step;
    const d = Math.abs(clientY - cy);
    const w = d < radius ? 0.5 * (1 + Math.cos(Math.PI * d / radius)) : 0;
    const scale = 1 + 1.15 * w;
    const shiftX = -(w * 4);
    const op = 0.58 + 0.42 * w;
    n.style.setProperty('--fx-scale', scale.toFixed(3));
    n.style.setProperty('--fx-x', shiftX.toFixed(1) + 'px');
    n.style.setProperty('--fx-op', op.toFixed(2));
  });
}

function clearFisheye() {
  rail.querySelectorAll('.node.q').forEach(n => {
    n.style.removeProperty?.('--fx-scale');
    n.style.removeProperty?.('--fx-x');
    n.style.removeProperty?.('--fx-op');
  });
}

function draw() {
  active = -1; activePart = -1;
  rail.replaceChildren();
  rail.setAttribute('aria-valuemax', rows.length);
  rail.setAttribute('aria-valuemin', 1);

  const availH = Math.max(160, Math.floor(innerHeight * 0.68) - 16);
  const qSlot = Math.min(14, Math.max(6, Math.floor((availH - Math.max(0, rows.length - 1)) / Math.max(1, rows.length))));
  const dotSize = qSlot >= 12 ? 6 : Math.max(4, qSlot - 3);
  rail.style.setProperty('--qh', qSlot + 'px');
  rail.style.setProperty('--ds', dotSize + 'px');

  rows.forEach((r, i) => {
    const qBtn = button(rail, 'node q' + (r.pin ? ' pin' : ''), '', () => go(r));
    qBtn.dataset.i = i;
    qBtn.setAttribute('aria-label', (i + 1) + '. ' + r.label);
    el(qBtn, 'i', '', '');
    qBtn.onmouseenter = () => hover(i, qBtn.getBoundingClientRect().top + qSlot / 2, -1);
    qBtn.onfocus = () => show(i, qBtn.getBoundingClientRect().top + qSlot / 2, -1);
    qBtn.oncontextmenu = e => { e.preventDefault(); edit(r); };
  });
}

rail.onpointermove = e => applyFisheye(e.clientY);
rail.onpointerleave = clearFisheye;

tocBtn.onclick = () => {
  tocOpen = !tocOpen;
  tocBtn.classList.toggle('on', tocOpen);
  if (tocOpen) {
    closeModals();
    setRight();
    drawToc();
    toc.hidden = false;
  } else {
    toc.hidden = true;
  }
};

rail.onkeydown = e => {
  if (e.key === 'Enter') {
    if (e.target !== rail) return;
    const i = focusIndex < 0 ? Math.max(0, active) : focusIndex;
    if (rows[i]) go(rows[i]);
  } else if (rows.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    const cur = focusIndex < 0 ? Math.max(0, active) : focusIndex;
    const nextIdx = Math.min(rows.length - 1, Math.max(0, cur + (e.key === 'ArrowDown' ? 1 : -1)));
    const qBtn = rail.querySelectorAll('.node.q')[nextIdx];
    if (qBtn?.focus) qBtn.focus();
    else show(nextIdx, innerHeight / 2, -1);
    rail.setAttribute('aria-valuenow', nextIdx + 1);
  }
};

host.onmouseleave = () => {
  clearTimeout(hoverTimer);
  hideTimer = setTimeout(() => { if (editor.hidden) closeHover(); }, 300);
};
host.onmouseenter = () => clearTimeout(hideTimer);
popup.onmouseenter = () => { clearTimeout(hideTimer); clearTimeout(hoverTimer); };
root.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') {
    closeModals();
    if (tocOpen) { tocOpen = false; toc.hidden = true; tocBtn.classList.remove('on'); }
  }
});
document.addEventListener('pointerdown', e => {
  if (e.target !== host) {
    closeModals();
    lock = null;
  }
}, true);
for (const evt of ['wheel', 'touchstart', 'keydown']) {
  window.addEventListener(evt, () => { lock = null; cancelPendingJump(); }, { passive: true, capture: true });
}
document.addEventListener('chatnav:turns-updated', e => {
  try {
    const data = typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail;
    if (!data || !Array.isArray(data.turns)) return;
    const curCid = convIdOf(location.pathname);
    if (curCid && data.conversationId !== curCid) return;
    capturedTurns = data.turns;
    scan();
  } catch {}
});
document.addEventListener('scroll', e => {
  if (e.target !== box && e.target !== document) return;
  if (!scrollFrame) scrollFrame = requestAnimationFrame(highlight);
}, { capture: true, passive: true });

storageChanged?.addListener((changes, area) => {
  if (area !== 'local') return;
  if (route && changes[route]) {
    prefs = changes[route].newValue || {};
    scan();
  }
});

const resize = new ResizeObserver(layout);
window.addEventListener('resize', () => { if (rows.length) draw(); layout(); });

function queue() {
  if (scanTimer) return;
  scanTimer = setTimeout(() => { scanTimer = 0; scan(); }, 150);
}

const observer = new MutationObserver(records => {
  if (route !== location.origin + location.pathname) return queue();
  for (const rec of records) {
    const target = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
    if (rec.type === 'childList' && [...rec.removedNodes].includes(host)) return queue();
    if (target?.closest('h1,h2,h3,strong,pre,' + query)) return queue();
    if (rec.type === 'attributes' || [...rec.addedNodes, ...rec.removedNodes].some(n => n.nodeType === 1 &&
      (n.matches(query + ',' + answerSel + ',h1,h2,h3,strong,pre,main,article,section') || n.querySelector(query + ',' + answerSel + ',h1,h2,h3,strong,pre')))) {
      return queue();
    }
  }
});
observer.observe(document.body, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['id', 'data-message-id', 'data-message-author-role', 'data-turn', 'data-testid', 'data-accepted-prompt-id', 'data-transcript-key', 'data-turn-transcript', 'data-talvt-turn-state', 'data-virtual-list-item-key']
});
window.addEventListener('popstate', queue);
window.navigation?.addEventListener('currententrychange', queue);
if (typeof setInterval === 'function') {
  setInterval(() => {
    if (route && route !== location.origin + location.pathname) queue();
  }, 400);
}
scan();
})();

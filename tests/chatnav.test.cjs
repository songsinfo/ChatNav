const assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const C = require('../core.js');
const en = require('../_locales/en/messages.json');
const zh = require('../_locales/zh_CN/messages.json');
const usedKeys = new Set();
for (const file of ['core.js', 'nav.js']) {
  const source = fs.readFileSync(require.resolve('../' + file), 'utf8');
  for (const [, key] of source.matchAll(/\bt\(\s*['"](\w+)['"]/g)) usedKeys.add(key);
}
for (const messages of [en, zh, require('../_locales/zh_TW/messages.json')]) {
  for (const field of ['name', 'description']) {
    const key = require('../manifest.json')[field].match(/^__MSG_(\w+)__$/)[1];
    usedKeys.add(key);
    assert(messages[key].message.length <= (field === 'name' ? 75 : 132));
  }
  assert.deepEqual(Object.keys(messages).sort(), [...usedKeys].sort());
}

// 1. Core label extraction: keep meaningful prompt text instead of isolated English words.
assert.equal(C.label('继续', ['一、竞品调研'], '', 4), '竞品调研');
assert.equal(C.label('Redis呢？', [], '', 1), 'Redis呢');
assert.equal(C.label('C', [], '', 2), '追问 2');
assert.equal(C.label('Why?', ['Overview', 'Cache invalidation'], '', 1), 'Cache invalidation');
assert.equal(C.label('繼續', ['結論', '快取失效'], '', 1), '快取失效');
assert.equal(C.label('How can I troubleshoot intermittent network failures in production?', [], '', 1), 'How can I troubleshoot intermittent network…');
const identifier = 'VeryLongIdentifier'.repeat(3);
assert.equal(C.label('More', ['“ ' + identifier + ' ”'], '', 1), identifier.slice(0, 44) + '…');
assert.equal(C.label('研究 Timeline 源码实现原理', [], '', 9), '研究 Timeline 源码实现原理');
assert.equal(C.label('我想看看 antigravity 的路由是怎么做的', [], '', 1), '我想看看 antigravity 的路由是怎…');
assert.equal(C.label('git rebase 和 merge 有什么区别', [], '', 1), 'git rebase 和 merge 有什么…');
assert.equal(C.label('请问一下 Redis 怎么配置', [], '', 1), 'Redis 怎么配置');
assert.equal(C.label('哎，帮我看一下这个怎么优化', [], '', 1), '看一下这个怎么优化');
assert.equal(C.label('https://chatgpt.com/c/123 你能读到吗', [], '', 1), '你能读到吗');
for (const title of ['三次握手与四次挥手', '一致性哈希原理', '二级缓存架构', '502 网关超时排查']) {
  assert.equal(C.label('继续', [title], '', 1), title);
}
assert.equal(C.label('继续', ['1. Redis 持久化'], '', 1), 'Redis 持久化');
for (const [heading, expected] of [
  ['问题一：存在明显的固定等待时间', '存在明显的固定等待时间'],
  ['痛点一：长对话无法完整加载索引', '长对话无法完整加载索引'],
  ['情况二：已经跳转完成，但页面又发生了变化', '已经跳转完成'],
  ['第一步：调研竞品', '调研竞品'], ['方案A：Redis 缓存', 'Redis 缓存'],
  ['Step 1: Setup Redis', 'Setup Redis'], ['Phase 2: Deploy', 'Deploy'],
  ['一致性：读写保证', '一致性'], ['三次握手：连接建立', '三次握手']
]) {
  assert.equal(C.label('继续', [heading], '', 1), expected);
}

// 2. Binary locate.
assert.equal(C.locate([10, 400, 1700], 405), 1);
assert.equal(C.locate([10, 400, 1700], 9), 0);
assert.equal(C.locate([10, 400, 1700], 1700), 2);

// 3. Markdown heading & text extraction (ignoring fenced code comments).
assert.deepEqual(
  C.extractMarkdownHeadings('# 1. 总览\n```bash\n# not a heading\n```\n## 第二步：配置\n正文\n### **细节**'),
  ['总览', '配置', '细节']
);
assert.equal(C.stripMarkdown('## 标题\n```js\nconst x=1\n```\n查看 **重点** 内容'), '标题 查看 重点 内容');

async function main() {
  for (const site of ['chatgpt.com', 'claude.ai']) {
    let shadow, mutation, resize;
    class N {
      constructor(t = 'div', txt = '', top = 0) {
        Object.assign(this, {
          nodeType: 1, tagName: t.toUpperCase(), textContent: txt, top, isConnected: true,
          children: [], style: { setProperty() {}, removeProperty() {} }, attrs: {}, dataset: {},
          className: '',
          classList: {
            toggle(c, f) {
              const s = new Set((this._n.className || '').split(/\s+/).filter(Boolean));
              if (f === undefined ? !s.has(c) : f) s.add(c); else s.delete(c);
              this._n.className = [...s].join(' ');
            },
            remove(c) { this.toggle(c, false); },
            _n: null
          },
          clientHeight: 600, clientWidth: 1000, clientLeft: 0, scrollTop: 0
        });
        this.classList._n = this;
      }
      append(...nodes) {
        for (const n of nodes) {
          if (typeof n === 'object' && n) { n.parentElement = this; n.isConnected = this.isConnected; this.children.push(n); }
        }
      }
      replaceChildren() { this.children = []; }
      attachShadow() { return shadow = new N(); }
      getElementById(id) { return this.children.find(n => n.id === id) || this.children.map(n => n.getElementById(id)).find(Boolean); }
      querySelectorAll(s) {
        if (s.includes('h2')) return items;
        const out = [];
        const walk = node => {
          for (const c of node.children) {
            if ((s === '.node.q' && c.className.includes('node q'))
              || (s === '[data-toc-q]' && c.dataset.tocQ !== undefined)
              || (s === '[data-toc-s]' && c.dataset.tocS !== undefined)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      }
      querySelector(s) { return s === 'code' ? this.code || null : null; }
      matches(s) {
        if (this.tagName === 'USER') return s.includes(site === 'claude.ai' ? 'user-message' : 'data-message-author-role');
        if (this.tagName === 'ANS') return s.includes('assistant') || s.includes('font-claude');
        return false;
      }
      getAttribute(s) { return s === 'data-message-id' ? this.textContent : null; }
      setAttribute(s, v) { this.attrs[s] = v; }
      closest(s) { return s.includes('assistant') ? this.answer || null : null; }
      getClientRects() { return [1]; }
      contains(n) { return n === this || n.parentElement === this || this.children.some(c => c.contains(n)); }
      getBoundingClientRect() { return { top: this === box ? 0 : this.top - box.scrollTop, left: 0, height: 600 }; }
      scrollBy({ top }) { this.scrollTop += top; }
      scrollTo({ top }) { this.scrollTop = top; }
      select() {}
      addEventListener() {}
    }

    const box = new N(), items = [], body = new N(), frames = [], timers = [];
    box.scrollHeight = 50000; box.parentElement = body;
    for (let i = 0; i < 12; i++) {
      const n = new N('user', 'Question' + i, i * 500); n.parentElement = box;
      const ans = new N('ans', '回答正文' + i, i * 500 + 120);
      const heading = new N('h2', 'Chapter' + i, i * 500 + 140); heading.answer = ans;
      items.push(n, ans, heading);
    }

    const listeners = {};
    const doc = {
      body, scrollingElement: body,
      createElement: t => { const n = new N(t); n.isConnected = false; return n; },
      createTextNode: t => ({ nodeType: 3, textContent: t }),
      documentElement: box, querySelector: () => box, addEventListener(type, fn) { listeners[type] = fn; }
    };
    const run = () => { while (frames.length) frames.shift()(); };
    const reads = [], writes = [], loc = { hostname: site, pathname: '/c/123', origin: site };
    const storeState = { [site + '/c/123']: { 'm:Question11:0': { label: '原有书签', pin: true } } };
    const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
    const storage = {
      get: () => new Promise(resolve => reads.push(resolve)),
      set: value => { writes.push(value); Object.assign(storeState, value); return Promise.resolve(); }
    };

    const english = site === 'chatgpt.com';
    const messages = english ? en : zh;
    const i18n = { getMessage(key, values) {
      const entry = messages[key];
      return entry.message.replace(/\$(\w+)\$/g, (_, name) => values[Number(entry.placeholders[name].content.slice(1)) - 1]);
    } };
    const context = vm.createContext({
      document: doc, window: { addEventListener() {} },
      chrome: { i18n, storage: { local: storage } },
      location: loc, getComputedStyle: () => ({ overflowY: 'auto' }), performance,
      innerHeight: 800, innerWidth: 1000,
      requestAnimationFrame: f => frames.push(f),
      setTimeout: f => { timers.push(f); return timers.length; },
      clearTimeout() {},
      ResizeObserver: class { constructor(f) { resize = f; } observe() {} disconnect() {} },
      MutationObserver: class { constructor(f) { mutation = f; } observe() {} }
    });

    for (const file of ['core.js', 'nav.js']) vm.runInContext(fs.readFileSync(require.resolve('../' + file), 'utf8'), context);
    assert.equal(vm.runInContext("ChatNavCore.label('继续', [], '', 3)", context), english ? 'Follow-up 3' : '追问 3');
    const id = s => shadow.getElementById(s);
    assert.equal(id('rail').children.length, 0, 'do not render before storage loads');

    await tick();
    reads.shift()(storeState);
    await tick();
    run();

    assert(body.children.some(n => n.id === 'chatnav-tabs'), 'navigation host must be mounted');
    const qNodes = id('rail').querySelectorAll('.node.q');
    assert.equal(qNodes.length, 12, 'one green dot per user prompt');
    assert(qNodes[11].attrs['aria-label'].includes('原有书签'), 'hydrate saved bookmark');
    assert.equal(id('open-settings'), undefined, 'no AI settings button');

    // Child button Enter does not trigger rail.onkeydown double jump.
    const beforeScroll = box.scrollTop;
    id('rail').onkeydown({ key: 'Enter', target: id('rail').querySelectorAll('.node.q')[0] });
    assert.equal(box.scrollTop, beforeScroll, 'child button Enter ignored by rail');

    // Hover dot -> opens lightweight single-turn popup -> click heading -> back.
    const dot = id('rail').querySelectorAll('.node.q')[3];
    dot.onmouseenter();
    assert.equal(id('popup').hidden, false, 'hovering rail opens single-turn preview');
    assert.equal(id('popup').children[0].children[1].children[0].attrs['aria-label'], english ? 'Pin' : '固定');
    assert.equal(id('popup').children[0].children[1].children[1].textContent, english ? 'Rename' : '改名');
    assert.equal(id('toc').hidden, true, 'TOC does not auto-open on hover');
    id('popup').children.at(-1).onclick();
    run();
    assert.equal(box.scrollTop, 3 * 500 + 60);
    id('history').children[0].onclick();
    run();
    assert.equal(box.scrollTop, 0);

    // Right-click dot to rename preserves other hydrated bookmarks.
    id('rail').querySelectorAll('.node.q')[3].oncontextmenu({ preventDefault() {} });
    id('editor').children[1].value = '读到这里';
    id('editor').children.at(-1).children.at(-1).onclick();
    await tick(); run();
    assert(id('rail').querySelectorAll('.node.q')[3].attrs['aria-label'].includes('读到这里'));
    assert.equal(storeState[site + '/c/123']['m:Question11:0'].label, '原有书签');
    assert(writes.length > 0);

    // Toggle TOC manually.
    id('toggle-toc').onclick();
    assert.equal(id('toc').hidden, false);
    assert.equal(id('toc').children[0].children[0].textContent, english ? 'Conversation outline (12)' : '对话目录 (12)');
    assert.equal(id('toc').children[0].children[1].attrs['aria-label'], english ? 'Close outline' : '关闭目录');
    assert.equal(id('toc').querySelectorAll('[data-toc-q]').length, 12);
    const pinned = id('toc').querySelectorAll('[data-toc-q]')[3].parentElement;
    const ops = pinned.children.find(n => n.className === 'ops').children;
    assert.equal(ops[0].attrs['aria-label'], english ? 'Unpin' : '取消固定');
    assert.equal(ops[1].attrs['aria-label'], english ? 'Rename' : '改名');
    id('toggle-toc').onclick();
    assert.equal(id('toc').hidden, true);

    if (english) {
      listeners['chatnav:turns-updated']({ detail: { turns: [{ id: 'image', q: '' }, { id: 'Question0', q: '' }] } });
      const dots = id('rail').querySelectorAll('.node.q');
      assert.equal(dots[0].attrs['aria-label'], '1. [Image or file]');
      assert.equal(dots[1].attrs['aria-label'], '2. Question0', 'prefer mounted text');
      listeners['chatnav:turns-updated']({ detail: { turns: [] } });
    }
    i18n.getMessage = () => { throw new Error('Extension context invalidated.'); };
    id('toggle-toc').onclick();
    assert.equal(id('toc').children[0].children[0].textContent, '对话目录 (12)');
    id('toggle-toc').onclick();

    // Empty lists can still receive Enter event.
    items.length = 0;
    mutation([{ type: 'attributes', target: box }]);
    timers.pop()(); run();
    assert.doesNotThrow(() => id('rail').onkeydown({ key: 'Enter', target: id('rail') }));

    console.log(site, 'OK');
  }

  // 4. Verify capture.js intercepts both legacy mapping and paginated conversations/{id}.
  const convId = '6b2206e6-8cbc-83ee-95fd-888fa1123456';
  const dispatched = [];
  let pageFetches = 0;
  const makeResp = obj => ({ ok: true, status: 200, clone() { return this; }, async json() { return obj; } });
  const fakeFetch = async req => {
    const u = typeof req === 'string' ? req : req.url;
    pageFetches++;
    if (u.includes('/backend-api/conversation/' + convId)) return { ok: false, status: 404, clone() { return this; }, async json() { return {}; } };
    if (u.includes('before=cur-1')) {
      return makeResp({
        messages: [
          { id: 'u-old', author: { role: 'user' }, content: { content_type: 'text', parts: ['早期历史提问'] } },
          { id: 'a-old', author: { role: 'assistant' }, content: { content_type: 'text', parts: ['## 早期章节\n```py\n# 注释\n```\n早期正文'] } }
        ],
        page_info: { has_previous_page: false, has_next_page: true }
      });
    }
    return makeResp({
      messages: [
        { id: 'u-new', author: { role: 'user' }, content: { content_type: 'text', parts: ['最新提问'] } },
        { id: 'a-new', author: { role: 'assistant' }, content: { content_type: 'text', parts: ['### 最新章节\n最新正文'] } },
        { id: 'image', author: { role: 'user' }, content: { content_type: 'multimodal_text', parts: [{ content_type: 'image_asset_pointer' }] } }
      ],
      page_info: { has_previous_page: true, has_next_page: false, start_cursor: 'cur-1' }
    });
  };
  const capEvents = {};
  const capCtx = {
    URL, Headers, Request, AbortController,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    location: { origin: 'https://chatgpt.com', href: 'https://chatgpt.com/c/' + convId, pathname: '/c/' + convId },
    document: {
      addEventListener: (t, fn) => { capEvents[t] = fn; },
      dispatchEvent: ev => { dispatched.push(ev); }
    },
    window: {}
  };
  capCtx.window = capCtx;
  capCtx.fetch = fakeFetch;
  vm.runInNewContext(fs.readFileSync(require.resolve('../capture.js'), 'utf8'), capCtx);
  await capCtx.fetch('https://chatgpt.com/backend-api/conversations/' + convId);
  for (let i = 0; i < 20; i++) await Promise.resolve();
  const lastEv = dispatched.filter(e => e.type === 'chatnav:turns-updated').at(-1);
  assert(lastEv, 'capture.js emitted turns-updated');
  const parsed = JSON.parse(lastEv.detail);
  assert.equal(parsed.complete, true, 'paginated backwards to complete history');
  assert.deepEqual(parsed.turns.map(t => t.id), ['u-old', 'u-new', 'image']);
  assert.equal(parsed.turns[2].q, '', 'leave attachment translation to the UI');
  assert.deepEqual(parsed.turns[0].headings, ['早期章节']);
  assert.equal(parsed.turns[0].answer, '早期章节 早期正文');
  assert.deepEqual(parsed.turns[1].headings, ['最新章节']);
  assert(pageFetches >= 3, 'attempted full endpoint then paginated backwards');
  console.log('capture.js pagination OK');
}

main().catch(e => { console.error(e); process.exitCode = 1; });

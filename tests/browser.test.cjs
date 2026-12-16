const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process'), { pathToFileURL } = require('node:url');

const browser = process.env.CHATNAV_CHROME || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].find(p => fs.existsSync(p));
assert(browser, 'Set CHATNAV_CHROME to a Chromium executable');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chatnav-browser-'));
fs.mkdirSync(path.join(temp, 'c'));
const core = fs.readFileSync(path.join(__dirname, '../core.js'), 'utf8');
const nav = fs.readFileSync(path.join(__dirname, '../nav.js'), 'utf8');

async function check() {
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  const wait = async fn => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise(r => setTimeout(r, 20));
    }
    throw Error('Timed out: ' + fn);
  };
  const host = document.getElementById('chatnav-tabs'), root = host.shadowRoot;
  const $ = id => root.getElementById(id);
  const qDots = () => [...$('rail').querySelectorAll('.node.q')];
  const sDashes = () => [...$('rail').querySelectorAll('.node.s')];
  const openDashes = () => [...$('rail').querySelectorAll('.node.s.open')];

  assert(host.isConnected, 'host mounted in actual document');
  assert(host.hidden && qDots().length === 0, 'wait for preferences before rendering');
  assert(!root.querySelector('input[type="password"]'), 'no password/API key input exposed in page shadow DOM');

  const key = location.origin + location.pathname;
  await wait(() => reads.length === 1);
  reads.shift()({
    [key]: {
      'm:u0:0': { label: '已存书签', pin: true },
      'm:u1:0': { label: '另一个书签', pin: true }
    }
  });
  await wait(() => qDots().length === 12);
  assert(qDots()[0].getAttribute('aria-label').includes('已存书签'), 'hydrate saved bookmark');

  // Verify compact vertical stacking (nodes are adjacent, not stretched across 70vh).
  const gap = qDots()[1].getBoundingClientRect().top - qDots()[0].getBoundingClientRect().bottom;
  assert(gap < 30, 'dots stay compactly stacked instead of stretched: ' + gap);

  const scroll = document.querySelector('main'), bubble = document.querySelector('.bubble');
  const row = i => document.querySelector('[data-id="' + i + '"]');
  const hover = n => n.dispatchEvent(new MouseEvent('mouseenter'));
  const edit = (n, label) => {
    n.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    $('editor').querySelector('input').value = label;
    [...$('editor').querySelectorAll('button')].at(-1).click();
  };

  edit(qDots()[0], '改名后');
  edit(qDots()[1], '第二次修改');
  await wait(() => writes.length >= 2);
  assert(store[key]['m:u1:0'].label === '第二次修改', 'updates second bookmark');
  assert(store[key]['m:u0:0'].label === '改名后', 'preserves earlier bookmark');

  // Scroll to bottom under content-visibility:auto, force rescan, and verify offscreen turns remain indexed & jumpable.
  scroll.scrollTop = scroll.scrollHeight;
  await new Promise(r => setTimeout(r, 80));
  row(11).querySelector('h2').textContent = 'Chapter11 updated';
  await new Promise(r => setTimeout(r, 220));
  assert(qDots().length === 12, 'offscreen content-visibility:auto turns stay indexed: ' + qDots().length);
  qDots()[0].click();
  await wait(() => scroll.scrollTop < 400);
  $('history').querySelector('button').click();
  await wait(() => scroll.scrollTop > 3000);
  qDots()[0].click();
  await wait(() => scroll.scrollTop === 0);

  // Fisheye magnification: moving pointer near dot 0 scales it larger than distant dots.
  const dot0Rect = qDots()[0].getBoundingClientRect();
  $('rail').dispatchEvent(new PointerEvent('pointermove', { clientY: dot0Rect.top + dot0Rect.height / 2 }));
  const nearScale = parseFloat(qDots()[0].style.getPropertyValue('--fx-scale'));
  const farScale = parseFloat(qDots()[11].style.getPropertyValue('--fx-scale'));
  assert(nearScale > 1.8 && nearScale > farScale, 'fisheye scales near dot more than far dot: ' + nearScale + ' vs ' + farScale);
  $('rail').dispatchEvent(new PointerEvent('pointerleave'));

  // Hover dot -> lightweight single-turn popup (TOC stays closed until toggled manually).
  hover(qDots()[0]);
  assert(!$('popup').hidden && $('toc').hidden, 'hover opens single-turn popup only');
  assert(!$('popup').textContent.includes('污染标题'), 'ignore headings outside answers');
  assert(!$('popup').textContent.includes('思考污染'), 'ignore thinking panel headings');
  assert(!$('popup').textContent.includes('Copy code'), 'code label excludes toolbar');
  assert($('popup').textContent.includes('代码 · const first = 1'), 'code label uses code text');

  // Click section heading inside popup to jump to answer heading.
  const secBtn = [...$('popup').querySelectorAll('button')].find(b => b.textContent.includes('↳ Chapter0'));
  secBtn.click();
  await wait(() => scroll.scrollTop > 0);
  assert(bubble.scrollTop === 0, 'do not scroll the first prompt bubble');
  const margin = Math.min(96, Math.max(64, innerHeight * 0.1));
  assert(Math.abs(row(0).querySelector('h2').getBoundingClientRect().top - scroll.getBoundingClientRect().top - margin) < 3, 'jump aligns answer heading');

  // Back to origin.
  $('history').querySelector('button').click();
  await wait(() => scroll.scrollTop === 0);

  // Streaming code updates live popup.
  hover(qDots()[0]);
  const pre = row(0).querySelector('pre'), code = pre.querySelector('code');
  code.textContent = 'const streamed = 2';
  await wait(() => $('popup').textContent.includes('代码 · const streamed = 2'));

  // Open TOC manually via toggle button.
  $('toggle-toc').click();
  assert(!$('toc').hidden, 'toc opens manually');
  assert($('toc').textContent.includes('改名后'), 'toc shows renamed label');
  $('toggle-toc').click();
  assert($('toc').hidden, 'toc closes');
  assert(!$('open-settings'), 'no AI settings button');

  // Reattach if removed.
  host.remove();
  await wait(() => host.isConnected);

  // Split pane keeps popup inside viewport.
  scroll.style.width = '260px';
  window.dispatchEvent(new Event('resize'));
  await new Promise(r => setTimeout(r, 100));
  hover(qDots()[0]);
  assert($('popup').getBoundingClientRect().left >= 0, 'popup stays inside split viewport');

  // Duplicate fallback IDs remain attached to surviving DOM nodes.
  row(0).remove(); row(1).remove();
  await wait(() => qDots().length === 10);
  edit(qDots()[0], '前一个继续');
  edit(qDots()[1], '后一个继续');
  row(2).remove();
  await wait(() => qDots().length === 9);
  assert(!qDots().some(n => n.getAttribute('aria-label').includes('前一个继续')), 'duplicate prompts do not inherit removed bookmark');
  assert(qDots().some(n => n.getAttribute('aria-label').includes('后一个继续')), 'surviving duplicate keeps its own bookmark');

  // Also verify ChatGPT's newer transcript DOM + virtualized captured turns & offscreen jump.
  document.querySelectorAll('article').forEach(n => n.remove());
  await wait(() => host.hidden);
  if (document.body.dataset.chatnavExample === 'chatgpt') {
    const turn = document.createElement('div');
    turn.setAttribute('data-talvt-turn-state', 'complete');
    turn.innerHTML = '<div data-turn-transcript="live"><div data-transcript-key="user-message-abc-0"><div data-accepted-prompt-id="uuid-1" data-chatgpt-search-unit-key="uuid-1:user">新版用户提问</div></div><div data-transcript-key="assistant-message-0" data-turn-response="answer"><div data-chatgpt-assistant-response=""><div data-markdown-text-style="assistant-message"><h2>新版章节标题</h2><p>正文</p></div></div></div></div>';
    scroll.append(turn);
    await wait(() => qDots().length === 1);
    assert(qDots()[0].getAttribute('aria-label').includes('新版用户提问'), 'matches new ChatGPT user DOM');
    hover(qDots()[0]);
    assert($('popup').textContent.includes('新版章节标题'), 'matches new ChatGPT assistant heading DOM');
    assert($('popup').querySelector('.question')?.textContent.includes('正文'), 'preview box shows assistant answer snippet');

    // Emit 5 captured turns while only the last turn is mounted in DOM (simulating virtualization).
    const spacer = document.createElement('div');
    spacer.style.height = '3000px';
    scroll.prepend(spacer);
    scroll.scrollTop = scroll.scrollHeight;
    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', {
      detail: JSON.stringify({
        conversationId: '',
        complete: true,
        turns: [
          { id: 'old-0', q: '第1轮已卸载提问', headings: ['历史章节A'], bold: '', answer: '早期回答' },
          { id: 'old-1', q: '第2轮已卸载提问', headings: [], bold: '', answer: '早期回答2' },
          { id: 'old-2', q: '第3轮已卸载提问', headings: ['历史章节C'], bold: '', answer: '早期回答3' },
          { id: 'old-3', q: '第4轮已卸载提问', headings: [], bold: '', answer: '早期回答4' },
          { id: 'uuid-1', q: '新版用户提问', headings: ['新版章节标题'], bold: '', answer: '正文' }
        ]
      })
    }));
    await wait(() => qDots().length === 5);
    // Click offscreen turn 0 -> shows loading banner, scrolls toward top, then mounting turn 0 clears banner and aligns.
    qDots()[0].click();
    await wait(() => !$('note').hidden && $('note').textContent.includes('正在向上加载第 1 轮'));
    await wait(() => scroll.scrollTop < 500);
    const mountedOld = document.createElement('div');
    mountedOld.innerHTML = '<div data-accepted-prompt-id="old-0">第1轮已卸载提问</div>';
    spacer.replaceWith(mountedOld);
    await wait(() => scroll.scrollTop === 0 && $('note').hidden);

    mountedOld.remove();
    turn.remove();

    // When turns + headings exceed 68vh, rail drops dashes and keeps all green dots without internal scroll.
    const manyTurns = Array.from({ length: 20 }, (_, i) => ({
      id: 'm-' + i,
      q: '长对话提问 ' + i,
      headings: ['章节A', '章节B', '章节C', '章节D'],
      bold: '',
      answer: '正文'
    }));
    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', {
      detail: JSON.stringify({ conversationId: '', complete: true, turns: manyTurns })
    }));
    await wait(() => qDots().length === 20);
    assert($('rail').scrollHeight <= $('rail').clientHeight + 2, 'rail itself never needs internal scrolling');

    // Short 2-turn conversation where captured turn ID differs from DOM ID (matched by normalized text):
    // clicking dot & heading must jump directly without getting stuck in "loading" banner.
    const shortA = document.createElement('div');
    shortA.style.height = '450px';
    shortA.innerHTML = '<div data-accepted-prompt-id="dom-id-1">  短对话第一轮   提问  </div><div data-turn-response="answer"><div data-markdown-text-style="assistant-message"><h2>短对话章节1</h2><p>简短回答1</p></div></div>';
    const shortB = document.createElement('div');
    shortB.style.height = '450px';
    shortB.innerHTML = '<div data-accepted-prompt-id="dom-id-2">短对话第二轮提问</div><div data-turn-response="answer"><div data-markdown-text-style="assistant-message"><h2>短对话章节2</h2><p>简短回答2</p></div></div>';
    scroll.append(shortA, shortB);
    scroll.scrollTop = 0;
    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', {
      detail: JSON.stringify({
        conversationId: '',
        complete: true,
        turns: [
          { id: 'api-id-1', q: '短对话第一轮 提问', headings: ['短对话章节1'], bold: '', answer: '简短回答1' },
          { id: 'api-id-2', q: '短对话第二轮提问', headings: ['短对话章节2'], bold: '', answer: '简短回答2' }
        ]
      })
    }));
    await wait(() => qDots().length === 2);
    qDots()[1].click();
    await wait(() => scroll.scrollTop > 0);
    assert($('note').hidden, 'short conversation jumps directly without stuck loading banner');
    shortA.remove();
    shortB.remove();

    // Hidden cached <main> (like ChatGPT SPA keeping previous chat display:none) must be skipped in favor of visible <main>.
    scroll.style.display = 'none';
    const newMain = document.createElement('main');
    newMain.style.cssText = 'height:600px;overflow:auto;width:100%';
    newMain.innerHTML = '<div style="height:450px"><div data-accepted-prompt-id="new-1">切换后的新会话第一轮</div><div data-turn-response="answer"><div data-markdown-text-style="assistant-message"><h2>新会话章节1</h2><p>新回答1</p></div></div></div><div style="height:450px"><div data-accepted-prompt-id="new-2">切换后的新会话第二轮</div><div data-turn-response="answer"><div data-markdown-text-style="assistant-message"><h2>新会话章节2</h2><p>新回答2</p></div></div></div>';
    document.body.append(newMain);
    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', { detail: JSON.stringify({ conversationId: '', turns: [] }) }));
    await wait(() => qDots().length === 2 && qDots()[0].getAttribute('aria-label').includes('切换后的新会话第一轮'));
    qDots()[1].click();
    await wait(() => newMain.scrollTop > 0);
    assert(scroll.scrollTop === 0, 'scrolled visible new main, not hidden cached main');
    newMain.remove();
    scroll.style.display = '';

    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', { detail: JSON.stringify({ conversationId: '', turns: [] }) }));
    await wait(() => host.hidden);
  }
  $('rail').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  assert(!errors.length, 'no browser errors: ' + errors.join('; '));
}

async function main() {
  try {
    for (const site of ['chatgpt', 'claude', 'gemini', 'deepseek']) {
      let turns = '';
      for (let i = 0; i < 12; i++) {
        if (site === 'gemini') {
          const parentId = i < 2 ? ' id="u' + i + '"' : '';
          turns += '<article data-id="' + i + '"' + parentId + '><div class="' + (i === 0 ? 'bubble' : '') + '"><user-query><div class="query-text"><span class="cdk-visually-hidden">You said</span><p class="query-text-line">继续</p><button>编辑</button></div></user-query>' + (i === 0 ? '<div style="height:250px">Long prompt bubble</div>' : '') + '</div><model-response><h2>Chapter' + i + '</h2><pre>Copy code<code>const first = 1</code></pre><model-thoughts><h3>思考污染</h3></model-thoughts></model-response><div><h3>污染标题</h3></div></article>';
        } else if (site === 'deepseek') {
          const keyAttr = i < 2 ? ' data-virtual-list-item-key="u' + i + '"' : '';
          turns += '<article data-id="' + i + '"><div class="' + (i === 0 ? 'bubble' : '') + '"' + keyAttr + '><div class="ds-message"><div>继续</div></div>' + (i === 0 ? '<div style="height:250px">Long prompt bubble</div>' : '') + '</div><div class="ds-message"><div class="ds-think-content"><h3>思考污染</h3></div><div class="ds-assistant-message-main-content"><div class="ds-markdown"><h2>Chapter' + i + '</h2><pre>Copy code<code>const first = 1</code></pre></div></div></div><div><h3>污染标题</h3></div></article>';
        } else {
          const stable = i < 2 ? ' data-message-id="u' + i + '"' : '';
          const user = site === 'claude' ? 'data-testid="user-message"' : 'data-turn="user"';
          const answer = site === 'claude' ? 'class="font-claude-response"' : 'data-message-author-role="assistant"';
          turns += '<article data-id="' + i + '"><div class="' + (i === 0 ? 'bubble' : '') + '"><section ' + user + stable + '>You said: 继续</section>' + (i === 0 ? '<div style="height:250px">Long prompt bubble</div>' : '') + '</div><div ' + answer + '><h2>Chapter' + i + '</h2><pre>Copy code<code>const first = 1</code></pre><div data-testid="thinking"><h3>思考污染</h3></div></div><div><h3>污染标题</h3></div></article>';
        }
      }
      const fixture = path.join(temp, 'c', site + '.html');
      fs.writeFileSync(
        fixture,
        '<!doctype html><meta charset="utf-8"><style>body{margin:0}main{height:600px;overflow:auto;width:100%}article{height:500px;content-visibility:auto;contain-intrinsic-size:auto 500px}.bubble{height:100px;overflow:auto}</style><body data-chatnav-example="' + site + '"><main>' + turns + '</main><script>const errors=[],reads=[],writes=[],store={};window.addEventListener("error",e=>errors.push(e.message));Object.defineProperty(window,"chrome",{value:{storage:{local:{get:()=>new Promise(r=>reads.push(r)),set:v=>{writes.push(v);Object.assign(store,JSON.parse(JSON.stringify(v)));return Promise.resolve()}}}}});</script><script>' + core + '</script><script>' + nav + '</script><script>(' + check.toString() + ')().then(()=>{const n=document.createElement("pre");n.id="test-result";n.dataset.status="passed";n.textContent="OK";document.body.append(n)}).catch(e=>{const n=document.createElement("pre");n.id="test-result";n.dataset.status="failed";n.textContent=e.stack;document.body.append(n)});</script>'
      );
      const profile = path.join(temp, 'profile-' + site), portFile = path.join(profile, 'DevToolsActivePort');
      const child = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--window-size=1000,800', 'about:blank'], { stdio: 'ignore', windowsHide: true });
      let socket, send, launchError;
      child.on('error', e => { launchError = e; });
      const pause = () => new Promise(r => setTimeout(r, 25)), deadline = Date.now() + 20000;
      try {
        while (!fs.existsSync(portFile) && Date.now() < deadline && !launchError) await pause();
        assert.ifError(launchError);
        assert(fs.existsSync(portFile), 'Chrome debugging endpoint did not start');
        const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
        const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
        let serial = 0;
        const pending = new Map();
        socket.onmessage = e => {
          const reply = JSON.parse(e.data), request = pending.get(reply.id);
          if (!request) return;
          pending.delete(reply.id); clearTimeout(request.timer);
          if (reply.error) request.reject(Error(reply.error.message)); else request.resolve(reply.result);
        };
        send = (method, params = {}) => new Promise((resolve, reject) => {
          const id = ++serial, timer = setTimeout(() => { pending.delete(id); reject(Error('Chrome command timed out: ' + method)); }, 5000);
          pending.set(id, { resolve, reject, timer });
          socket.send(JSON.stringify({ id, method, params }));
        });
        await send('Page.navigate', { url: pathToFileURL(fixture).href });
        let output;
        while (!output && Date.now() < deadline) {
          const result = await send('Runtime.evaluate', { expression: 'document.getElementById("test-result")?.outerHTML', returnByValue: true });
          output = result.result?.value;
          if (!output) await pause();
        }
        assert(output?.includes('data-status="passed"'), site + ': ' + (output || 'browser test did not finish'));
      } finally {
        if (socket?.readyState === WebSocket.OPEN) await send('Browser.close').catch(() => {});
        socket?.close();
        if (child.exitCode === null) {
          await Promise.race([new Promise(r => child.once('exit', r)), new Promise(r => setTimeout(r, 2000))]);
          if (child.exitCode === null) child.kill();
        }
      }
      console.log(site, 'Chrome DOM/storage/interaction OK');
    }
  } finally {
    assert(path.dirname(temp) === path.resolve(os.tmpdir()) && path.basename(temp).startsWith('chatnav-browser-'));
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });

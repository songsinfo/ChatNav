// ChatNav ChatGPT conversation capture (MAIN world, document_start)
// Passively observes GET /backend-api/conversation(s)/{id} responses to build
// the full turn list even when ChatGPT virtualizes offscreen turns out of DOM.
(() => {
  'use strict';
  if (window.__chatNavGptCapture) return;
  window.__chatNavGptCapture = true;

  const CONV_RE = /\/backend-api\/conversation\/([0-9a-f][0-9a-f-]{18,})(?:[?#]|$)/i;
  const PAGED_RE = /\/backend-api\/conversations\/([0-9a-f][0-9a-f-]{18,})(?:[?#]|$)/i;

  const snapshots = new Map(); // convId -> { turns, complete, seq }
  const sources = new Map();   // convId -> { url, headers, credentials, json, seq, includesLatest }
  const loaders = new Map();   // convId -> AbortController
  const latestSeq = new Map();
  let seqCounter = 0;

  const isVisibleType = m => {
    const ct = m?.content?.content_type;
    return ct === 'text' || ct === 'multimodal_text';
  };
  const isForUser = m => !m?.recipient || m.recipient === 'all';
  const isModelAuthored = m => !m?.author?.name;

  function textFromPart(p) {
    if (typeof p === 'string') return p;
    if (p && typeof p === 'object' && typeof p.text === 'string') return p.text;
    return '';
  }

  function textFromMessage(m) {
    const content = m?.content;
    if (!content) return '';
    if (/thought|reason/i.test(content.content_type || '') || m.channel === 'analysis') return '';
    if (Array.isArray(content.parts)) {
      return content.parts.map(textFromPart).filter(Boolean).join('\n').trim();
    }
    if (typeof content.text === 'string') return content.text.trim();
    return '';
  }

  function extractHeadings(md) {
    if (!md) return [];
    const out = [];
    let fence = '';
    for (const rawLine of md.split(/\r?\n/)) {
      const line = rawLine.trim();
      const fm = line.match(/^(`{3,}|~{3,})/);
      if (fm) {
        if (!fence) fence = fm[1][0];
        else if (line.startsWith(fence.repeat(3))) fence = '';
        continue;
      }
      if (fence) continue;
      const hm = line.match(/^#{1,3}\s+(.+?)\s*#*$/);
      if (hm) {
        const t = hm[1].replace(/\*\*|__|`/g, '').trim().slice(0, 80);
        if (t) out.push(t);
      }
    }
    return out;
  }

  function extractBold(md) {
    if (!md) return '';
    const cleaned = md.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ');
    const m = cleaned.match(/\*\*([^*\n]{2,70})\*\*/);
    return m ? m[1].trim() : '';
  }

  function stripMd(md) {
    if (!md) return '';
    return md
      .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^[#>*\-\s]+/gm, ' ')
      .replace(/\*\*|__/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);
  }

  function messagesToTurns(messages) {
    const turns = [];
    let current = null;
    for (const m of messages) {
      if (!m?.id || !m.author?.role) continue;
      if (m.metadata?.is_visually_hidden_from_conversation || !isForUser(m)) continue;
      if (m.author.role === 'user') {
        if (!isVisibleType(m)) continue;
        const q = textFromMessage(m).replace(/\s+/g, ' ').trim();
        current = {
          id: m.id,
          q: q || '[图片或文件]',
          headings: [],
          bold: '',
          answer: ''
        };
        turns.push(current);
      } else if (m.author.role === 'assistant' && current) {
        if (!isModelAuthored(m) || !isVisibleType(m)) continue;
        const md = textFromMessage(m);
        if (!md) continue;
        const hs = extractHeadings(md);
        if (hs.length) current.headings.push(...hs);
        if (!current.bold) current.bold = extractBold(md);
        if (!current.answer) current.answer = stripMd(md);
        else if (current.answer.length < 240) {
          current.answer = (current.answer + ' ' + stripMd(md)).trim().slice(0, 240);
        }
      }
    }
    return turns;
  }

  function linearizeMapping(json) {
    const mapping = json?.mapping || {};
    let cur = json?.current_node;
    if (!cur || !mapping[cur]) {
      cur = Object.keys(mapping).find(id => !(mapping[id]?.children?.length));
    }
    const chain = [];
    let guard = 0;
    while (cur && mapping[cur] && guard++ < 10000) {
      if (mapping[cur].message) chain.push(mapping[cur].message);
      cur = mapping[cur].parent;
    }
    return chain.reverse();
  }

  function emit(convId) {
    const snap = snapshots.get(convId);
    if (!snap) return;
    document.dispatchEvent(new CustomEvent('chatnav:turns-updated', {
      detail: JSON.stringify({
        conversationId: convId,
        turns: snap.turns,
        complete: snap.complete
      })
    }));
  }

  function publish(convId, messages, complete, seq) {
    if (latestSeq.get(convId) !== seq) return;
    const turns = messagesToTurns(messages);
    snapshots.set(convId, { turns, complete, seq });
    emit(convId);
  }

  function startSeq(convId) {
    const seq = ++seqCounter;
    latestSeq.set(convId, seq);
    const prev = loaders.get(convId);
    if (prev) { prev.abort(); loaders.delete(convId); }
    sources.delete(convId);
    return seq;
  }

  async function ensureFullHistory(convId) {
    const src = sources.get(convId);
    if (!src || latestSeq.get(convId) !== src.seq) return;
    if (snapshots.get(convId)?.complete || loaders.has(convId)) return;
    if (!location.pathname.split('/').includes(convId)) return;

    const ctrl = new AbortController();
    loaders.set(convId, ctrl);
    const isAlive = () => !ctrl.signal.aborted
      && sources.get(convId) === src
      && latestSeq.get(convId) === src.seq
      && location.pathname.split('/').includes(convId);

    const readJson = async url => {
      const res = await origFetch(new Request(url, {
        headers: src.headers,
        credentials: src.credentials,
        signal: ctrl.signal
      }));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    };

    try {
      // Try single full mapping endpoint first.
      try {
        const fullUrl = new URL('/backend-api/conversation/' + encodeURIComponent(convId), location.origin);
        const full = await readJson(fullUrl);
        if (!isAlive()) return;
        if (full?.mapping?.[full.current_node]) {
          const msgs = linearizeMapping(full);
          if (msgs.length) {
            publish(convId, msgs, true, src.seq);
            return;
          }
        }
      } catch {
        if (!isAlive()) return;
      }

      // Fallback: paginate backwards using start_cursor.
      let page = src.json;
      if (!Array.isArray(page?.messages)) return;
      let messages = [...page.messages];
      const seenCursors = new Set();
      for (let i = 0; page.page_info?.has_previous_page && i < 50; i++) {
        if (!isAlive()) return;
        const cursor = page.page_info.start_cursor;
        if (!cursor || seenCursors.has(cursor)) break;
        seenCursors.add(cursor);
        const url = new URL(src.url);
        url.searchParams.delete('cursor');
        url.searchParams.set('num_turns', '100');
        url.searchParams.set('before', cursor);
        const prev = await readJson(url);
        if (!isAlive() || !Array.isArray(prev?.messages)) return;
        const known = new Set(messages.map(m => m.id));
        const older = prev.messages.filter(m => m?.id && !known.has(m.id));
        if (!older.length) break;
        messages = [...older, ...messages];
        page = prev;
        const complete = Boolean(src.includesLatest && page.page_info?.has_previous_page === false);
        publish(convId, messages, complete, src.seq);
      }
    } catch {
      // Keep whatever turns were already captured.
    } finally {
      if (loaders.get(convId) === ctrl) loaders.delete(convId);
    }
  }

  const origFetch = window.fetch;
  window.fetch = function (...args) {
    const p = origFetch.apply(this, args);
    try {
      const rawUrl = typeof args[0] === 'string' ? args[0] : (args[0]?.url || args[0]?.href || '');
      const method = String(args[1]?.method || (typeof args[0] === 'object' ? args[0]?.method : '') || 'GET').toUpperCase();
      if (method !== 'GET') return p;
      const pagedMatch = rawUrl.match(PAGED_RE);
      const convMatch = rawUrl.match(CONV_RE);
      if (!pagedMatch && !convMatch) return p;
      const url = new URL(rawUrl, location.href);
      if (url.origin !== location.origin) return p;
      const convId = (pagedMatch || convMatch)[1];
      const headers = new Headers(args[1]?.headers || args[0]?.headers || {});
      const credentials = args[1]?.credentials || args[0]?.credentials || 'same-origin';

      if (pagedMatch) {
        const isPagination = url.searchParams.has('before') || url.searchParams.has('cursor');
        if (isPagination && latestSeq.has(convId)) return p;
        const seq = startSeq(convId);
        p.then(async res => {
          if (!res?.ok) return;
          const json = await res.clone().json();
          if (!Array.isArray(json?.messages) || latestSeq.get(convId) !== seq) return;
          const includesLatest = !isPagination && json.page_info?.has_next_page !== true;
          const complete = Boolean(includesLatest && json.page_info?.has_previous_page === false);
          sources.set(convId, { url: url.href, headers, credentials, json, seq, includesLatest });
          publish(convId, json.messages, complete, seq);
          if (!complete) void ensureFullHistory(convId);
        }).catch(() => {});
      } else {
        const seq = startSeq(convId);
        p.then(async res => {
          if (!res?.ok) return;
          const json = await res.clone().json();
          if (!json?.mapping || latestSeq.get(convId) !== seq) return;
          const msgs = linearizeMapping(json);
          publish(convId, msgs, true, seq);
        }).catch(() => {});
      }
    } catch {
      // Never interfere with the host page's fetch.
    }
    return p;
  };

  document.addEventListener('chatnav:turns-pull', e => {
    try {
      const convId = typeof e.detail === 'string' ? e.detail : '';
      if (!convId) return;
      for (const [id, ctrl] of loaders) {
        if (id !== convId) { ctrl.abort(); loaders.delete(id); }
      }
      if (snapshots.has(convId)) emit(convId);
      if (sources.has(convId) && !snapshots.get(convId)?.complete) {
        void ensureFullHistory(convId);
      }
    } catch {}
  });
})();

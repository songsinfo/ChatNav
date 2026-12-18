const ChatNavCore = (() => {
  // The demo has no extension APIs, and an update can invalidate an old tab.
  function t(key, fallback, value) {
    try {
      return globalThis.chrome?.i18n?.getMessage(key, value === undefined ? [] : [String(value)]) || fallback;
    } catch {
      return fallback;
    }
  }

  const clean = s => (s || '').trim()
    .replace(/^[#*]+\s*/u, '')
    .replace(/^(?:第\s*(?:\d+|[一二三四五六七八九十百零两]+)\s*[步节章点条层项轮]|(?:问题|痛点|情况|阶段|步骤|方案|原因|方法|场景)\s*(?:\d+|[一二三四五六七八九十百零两]+|[A-Z])|(?:Step|Part|Phase)\s*(?:\d+|[IVX]+|[A-Z]))\s*[:：、.-]\s*/iu, '')
    .replace(/^(?:\d+|[一二三四五六七八九十]+)(?:[、)）]\s*|\.\s+)/u, '')
    .replace(/\s+/g, ' ')
    .trim();

  const follow = s => /^(继续|繼續|好的?|嗯+|对呀?|對呀?|是的|[A-D]|再说说|再說說|第二个呢|第二個呢|为什么|為什麼|然后呢|然後呢|展开说说|展開說說|详细说说|詳細說說|continue|yes|go on|why|more|elaborate)[！!。？? .]*$/i.test((s || '').trim());

  const clip = (s, max = 22) => {
    const chars = Array.from((s || '').trim());
    return chars.length > max ? chars.slice(0, max).join('') + '…' : chars.join('');
  };

  function shortTitle(s) {
    s = s.trim();
    if (!/[a-z]/i.test(s) || /\p{Script=Han}/u.test(s)) return clip(s);
    const chars = Array.from(s);
    if (chars.length <= 44) return s;
    const prefix = chars.slice(0, 44).join('');
    const whole = /\s/.test(chars[44]) ? prefix : prefix.replace(/\s+\S*$/, '');
    return whole.trimEnd() + '…';
  }

  function label(q, titles, bold, n) {
    const raw = (q || '')
      .replace(/^(?:You said\s*[:：]|你说\s*[:：])\s*/i, '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const heading = (titles || []).map(clean).find(s => s && !/^(总结|總結|结论|結論|小结|小結|概述|前言|背景|核心结论|核心結論|TL;DR|summary|overview|conclusion|introduction)$/i.test(s));
    const fallback = heading || clean(bold);
    if (follow(raw)) {
      if (!fallback) return t('followUp', '追问 ' + n, n);
      const head = fallback.split(/[，。？:：\n]/)[0] || fallback;
      return shortTitle(head.replace(/[「」“”《》]/g, ''));
    }
    const compact = raw
      .replace(/^(?:我想问一下|请问一下|先帮我|麻烦你|能不能|请问|帮我|帮忙|麻烦|能否|那个|哎|嗯|[，,。 ])+/u, '')
      .trim();
    const source = compact || raw || fallback;
    if (!source) return t('followUp', '追问 ' + n, n);
    const first = (source.replace(/[「」“”《》]/g, '').split(/[。？！?!\n]/)[0] || source).trim();
    return shortTitle(first || source);
  }

  function hash(s) {
    let h = 2166136261;
    for (const c of (s || '')) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return (h >>> 0).toString(36);
  }

  function locate(values, y) {
    let a = 0, b = values.length;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (values[mid] <= y) a = mid + 1;
      else b = mid;
    }
    return Math.max(0, a - 1);
  }

  function extractMarkdownHeadings(md) {
    if (!md || typeof md !== 'string') return [];
    const out = [];
    let fence = '';
    for (const rawLine of md.split(/\r?\n/)) {
      const line = rawLine.trim();
      const fenceMatch = line.match(/^(`{3,}|~{3,})/);
      if (fenceMatch) {
        if (!fence) fence = fenceMatch[1][0];
        else if (line.startsWith(fence.repeat(3))) fence = '';
        continue;
      }
      if (fence) continue;
      const m = line.match(/^#{1,3}\s+(.+?)\s*#*$/);
      if (m) {
        const cleaned = clean(m[1].replace(/\*\*|__|`/g, '')).slice(0, 80);
        if (cleaned) out.push(cleaned);
      }
    }
    return out;
  }

  function stripMarkdown(md, max = 240) {
    if (!md || typeof md !== 'string') return '';
    return md
      .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^[#>*\-\s]+/gm, ' ')
      .replace(/\*\*|__/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);
  }

  return { t, label, hash, locate, follow, clean, clip, extractMarkdownHeadings, stripMarkdown };
})();
if (typeof module !== 'undefined') module.exports = ChatNavCore;

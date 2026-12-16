const ChatNavCore = (() => {
  const clean = s => (s || '').trim()
    .replace(/^[#*]+\s*/u, '')
    .replace(/^(?:第\s*(?:\d+|[一二三四五六七八九十百零两]+)\s*[步节章点条层项轮]|(?:问题|痛点|情况|阶段|步骤|方案|原因|方法|场景)\s*(?:\d+|[一二三四五六七八九十百零两]+|[A-Z])|(?:Step|Part|Phase)\s*(?:\d+|[IVX]+|[A-Z]))\s*[:：、.-]\s*/iu, '')
    .replace(/^(?:\d+|[一二三四五六七八九十]+)(?:[、)）]\s*|\.\s+)/u, '')
    .replace(/\s+/g, ' ')
    .trim();

  const follow = s => /^(继续|好的?|嗯+|对呀?|是的|[A-D]|再说说|第二个呢|为什么|然后呢|展开说说|详细说说|continue|yes|go on)[！!。？? .]*$/i.test((s || '').trim());

  const clip = (s, max = 22) => {
    const chars = Array.from((s || '').trim());
    return chars.length > max ? chars.slice(0, max).join('') + '…' : chars.join('');
  };

  function label(q, titles, bold, n) {
    const raw = (q || '')
      .replace(/^(?:You said\s*[:：]|你说\s*[:：])\s*/i, '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const heading = (titles || []).map(clean).find(s => s && !/^(总结|结论|小结|概述|前言|背景|核心结论|TL;DR|summary)$/i.test(s));
    const fallback = heading || clean(bold);
    if (follow(raw)) {
      if (!fallback) return '追问 ' + n;
      const head = fallback.split(/[，。？:：\n]/)[0] || fallback;
      return clip(head.replace(/[「」“”《》]/g, ''), 22);
    }
    const compact = raw
      .replace(/^(?:我想问一下|请问一下|先帮我|麻烦你|能不能|请问|帮我|帮忙|麻烦|能否|那个|哎|嗯|[，,。 ])+/u, '')
      .trim();
    const source = compact || raw || fallback;
    if (!source) return '追问 ' + n;
    const first = (source.replace(/[「」“”《》]/g, '').split(/[。？！?!\n]/)[0] || source).trim();
    return clip(first || source, 22);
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

  return { label, hash, locate, follow, clean, clip, extractMarkdownHeadings, stripMarkdown };
})();
if (typeof module !== 'undefined') module.exports = ChatNavCore;

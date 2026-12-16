const ChatNavCore = (() => {
  const clean = s => (s||'').trim().replace(/^[#*]+\s*/u,'').replace(/^(?:第\s*(?:\d+|[一二三四五六七八九十百零两]+)\s*[步节章点条层项轮]|(?:问题|痛点|情况|阶段|步骤|方案|原因|方法|场景)\s*(?:\d+|[一二三四五六七八九十百零两]+|[A-Z])|(?:Step|Part|Phase)\s*(?:\d+|[IVX]+|[A-Z]))\s*[:：、.-]\s*/iu,'').replace(/^(?:\d+|[一二三四五六七八九十]+)(?:[、)）]\s*|\.\s+)/u,'').replace(/\s+/g,' ').trim();
  const follow = s => /^(继续|好的?|嗯+|对呀?|是的|[A-D]|再说说|第二个呢|为什么|然后呢|continue|yes|go on)[！!。？? .]*$/i.test(s.trim());
  function label(q,titles,bold,n) {
    q=q.replace(/^(?:You said\s*[:：]|你说\s*[:：])\s*/i,'').replace(/https?:\/\/\S+/gi,'').trim();
    const heading = titles.map(clean).find(s=>s && !/^(总结|结论|小结|概述|前言|背景|核心结论|TL;DR|summary)$/i.test(s));
    const term = q.match(/(?:[A-Za-z][\w+#.-]{1,}|[「“《]([^」”》]{2,12})[」”》])/g)?.find(w=>!/^((please|what|why|how|this|the|can|could|would|you|is|does|to|in|give|explain|me|it|of|continue|yes|on|go|and|are|do|for|about|from|with|use|into|after|said|https?))$/i.test(w));
    const compact = q.replace(/^(哎|嗯|那|你|我|咱们|帮我|请问|一下|能不能|能否|想|先|再|看一下|一个|这个|就是|给我|为什么|怎么|如何|[，,。 ])+/u,'').trim();
    let s = follow(q) ? heading||clean(bold) : term||heading||clean(bold)||compact;
    if (term && /源码/.test(q) && !follow(q)) s=term+' 源码';
    if (!s) return '追问 '+n;
    return Array.from(s.replace(/[「」“”《》]/g,'').split(/[，。？:：\n]/)[0]||s).slice(0,12).join('');
  }
  function hash(s) {
    let h=2166136261;
    for(const c of s) h=Math.imul(h^c.codePointAt(0),16777619);
    return (h>>>0).toString(36);
  }
  function choose(rows,cap) {
    const set=new Set(), names=new Set();
    function add(i){if(i>=0 && i<rows.length && set.size<cap){set.add(i);names.add(rows[i].label)}}
    rows.forEach((r,i)=>{if(r.pin)add(i)});
    for(let k=0;k<cap;k++){
      const i=Math.round(k*(rows.length-1)/Math.max(1,cap-1));
      if(rows[i]&&!names.has(rows[i].label)&&!rows[i].weak)add(i);
    }
    rows.forEach((r,i)=>{if(!names.has(r.label)&&!r.weak)add(i)});
    if(!set.size && rows.length)add(0);
    return [...set].sort((a,b)=>a-b);
  }
  function locate(values,y){
    let a=0,b=values.length;
    while(a<b){const mid=(a+b)>>1;if(values[mid]<=y)a=mid+1;else b=mid}
    return Math.max(0,a-1);
  }
  return {label,hash,choose,locate,follow};
})();
if(typeof module!=='undefined')module.exports=ChatNavCore;

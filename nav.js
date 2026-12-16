(() => {
'use strict';
const C=ChatNavCore;
const claude=location.hostname==='claude.ai'||(location.protocol==='file:'&&document.body.dataset.chatnavExample==='claude');
const query=claude?'[data-testid="user-message"]':'[data-message-author-role="user"],[data-turn="user"],[data-chatgpt-search-unit-key$=":user"]';
const answer='[data-message-author-role="assistant"],[data-turn="assistant"],[data-testid="assistant-message"],.font-claude-response,.font-claude-message';
const scope=()=>document.querySelector(claude?'[data-testid="transcript-list"]':'main')||document.querySelector('main')||document.body;
const host=document.createElement('aside');
host.id='chatnav-tabs';host.hidden=true;host.setAttribute('aria-label','ChatNav 对话索引');
const root=host.attachShadow({mode:'open'});
const css=document.createElement('style'); root.append(css); css.textContent=`:host{all:initial;position:fixed;right:12px;top:14vh;height:70vh;width:24px;z-index:2147483600;font:13px/1.5 system-ui,"Microsoft YaHei",sans-serif;--fg:#22334a;--back:#fff;--line:#dae1e9;--muted:#68768a;--hover:#eef3f7;color:var(--fg);color-scheme:light}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box}button,input{font:inherit;color:inherit}button{cursor:pointer;background:none;border:0;padding:0;text-align:left}button:focus-visible{outline:2px solid #518aff}
#strip{position:absolute;inset:0;cursor:pointer;touch-action:none}
#strip:after{content:'';position:absolute;top:0;bottom:0;right:3px;width:2px;background:var(--line);border-radius:4px}
#marks{position:absolute;inset:0;pointer-events:none}
.tick{position:absolute;right:3px;height:2px;width:10px;border-radius:3px;background:var(--muted);opacity:.5}
.tick.on{width:20px;background:#00a389;height:4px;opacity:1;z-index:2}
#tags{position:absolute;inset:0;pointer-events:none}
.tag{position:absolute;right:14px;pointer-events:auto;transform:translateY(-50%);border-radius:8px 2px 2px 8px;max-width:99px;padding:6px 9px;box-shadow:0 1px 4px #27324a14;background:var(--tint);color:var(--ink);border-right:3px solid var(--ink);font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:padding .12s}
.tag:hover,.tag.on{background:var(--ink);color:white;padding-left:13px}
#popup,#editor{position:fixed;right:121px;width:min(312px,calc(100vw - 138px));background:var(--back);border:1px solid var(--line);box-shadow:0 10px 36px #132c4626;border-radius:14px;padding:12px;overflow:auto;max-height:74vh;overscroll-behavior:contain}
.line{display:flex;align-items:center;gap:6px;justify-content:space-between;margin:3px 0 8px}
.minor{font-size:11px;color:var(--muted)}.choice{width:100%;padding:6px 8px;display:block;border-radius:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.choice:hover,.ctrl:hover,.choice.sel{background:var(--hover)}
.choice.sel{font-weight:650}.question{overflow-wrap:anywhere;padding:8px;line-height:1.6;display:block;width:100%;border-block:1px solid var(--line);margin:6px 0}
.ctrl{padding:5px 8px;border-radius:7px;font-size:12px;white-space:nowrap}
#history{display:flex;gap:4px;position:absolute;right:0;top:-39px}
#history button,.solid{background:#203944;color:white;padding:6px 11px;border-radius:15px;font-size:12px;white-space:nowrap;box-shadow:0 3px 12px #0002}
#editor input{border:1px solid var(--line);background:var(--back);padding:9px;border-radius:8px;width:100%;margin:8px 0}
.color{height:24px;width:24px;border-radius:50%}.color[aria-pressed=true]{outline:2px solid var(--fg);outline-offset:2px}
#note{position:fixed;right:24px;bottom:9vh;background:#203944;color:white;border-radius:9px;padding:8px 14px;font-size:12px}
@media(prefers-color-scheme:dark){:host{--back:#222933;--fg:#edf3fa;--line:#465161;--hover:#313d4e;--muted:#bbc6d5;color-scheme:dark}}
@media(max-width:850px){.tag{max-width:60px;font-size:11px;opacity:.86}#popup,#editor{right:80px;width:min(300px,calc(100vw - 90px))}}
`;
for(const id of ['history','strip','tags','popup','editor','note']){
  const div=document.createElement('div');div.id=id;root.append(div);
  div.hidden=['popup','editor','note'].includes(id);
  if(id==='strip'){
    div.tabIndex=0;div.setAttribute('role','slider');div.setAttribute('aria-label','对话刻度，上下键浏览，回车跳转');
    const marks=document.createElement('div');marks.id='marks';div.append(marks);
  }
  if(id==='note')div.setAttribute('role','status');
}
const $=id=>root.getElementById(id),popup=$('popup'),editor=$('editor'),strip=$('strip');
const colors=[['#156d65','#d8f2e9'],['#365ea1','#e4edff'],['#925413','#ffedcd'],['#824199','#f3e5fc'],['#af4152','#ffe2e6'],['#365e77','#dfedf6']];
function el(parent,tag,cls,txt,fn){
  const n=document.createElement(tag);n.className=cls;n.textContent=txt;
  if(fn)n.onclick=fn;parent.append(n);return n;
}
const button=(p,c,s,f)=>el(p,'button',c,s,f);
let rows=[],prefs={},byId=new Map(),route='',box,positions=[],active=-1,back=[],forward=[],layoutFrame,scrollFrame,notice,hideTimer,lock,scanTimer,focusIndex=-1,hoverTimer;
let generation=0,loading=false,saveQueue=Promise.resolve(),nodeIds=new WeakMap(),duplicates=new Map();
const storage=globalThis.chrome?.storage?.local;
function setRight(){
  if(!box)return;
  const right=box===document.scrollingElement?document.documentElement.clientWidth:box.getBoundingClientRect().left+box.clientLeft+box.clientWidth;
  const gap=Math.max(5,innerWidth-right+5);
  host.style.right=gap+'px';
  for(const p of [popup,editor]){
    const right=Math.min(gap+(innerWidth<=850?70:110),Math.max(8,innerWidth-160));
    p.style.right=right+'px';p.style.width=Math.min(312,innerWidth-right-8)+'px';
  }
}
function notify(s){clearTimeout(notice);$('note').textContent=s;$('note').hidden=false;notice=setTimeout(()=>$('note').hidden=true,2600)}
function close(){clearTimeout(hoverTimer);popup.hidden=editor.hidden=true;focusIndex=-1}
function reset(){
  route=location.origin+location.pathname;back=[];forward=[];prefs={};rows=[];byId.clear();active=-1;
  nodeIds=new WeakMap();duplicates=new Map();const current=++generation;
  lock=null;close();historyUI();host.hidden=true;
  const key=route;loading=!!storage;
  if(storage)saveQueue.then(()=>storage.get(key)).then(obj=>{
    if(current===generation)prefs=obj[key]||{};
  }).catch(()=>{if(current===generation)notify('无法读取本地设置')}).finally(()=>{
    if(current===generation){loading=false;scan()}
  });
}
function update(r,settings){
  if(loading||route!==location.origin+location.pathname||rows[byId.get(r.id)]?.node!==r.node)return;
  prefs[r.id]={...prefs[r.id],...settings};
  if(storage && /\/(c|chat|share)\/[^/]+/.test(location.pathname)){
    const key=route,current=generation,value={...prefs};
    saveQueue=saveQueue.then(()=>storage.set({[key]:value})).catch(()=>{if(current===generation)notify('无法保存到本机')});
  }
  else notify('本次修改仅在当前页面生效');
  close();scan();
}
function scroller(node){
  for(let a=node.parentElement;a;a=a.parentElement)
    if(/auto|scroll/.test(getComputedStyle(a).overflowY)&&a.clientHeight>0&&a.scrollHeight>a.clientHeight&&rows.every(r=>a.contains(r.node)))return a;
  return document.scrollingElement;
}
const viewport=()=>box===document.scrollingElement?0:box.getBoundingClientRect().top;
const margin=()=>Math.min(96,Math.max(64,innerHeight*.1));
const text=n=>(n?.textContent||'').trim().replace(/\s+/g,' ');
const y=n=>n.getBoundingClientRect().top-viewport()+box.scrollTop;
const available=n=>n?.isConnected&&n.getClientRects().length;
function scan(){
  if(!host.isConnected)document.body.append(host);
  if(route!==location.origin+location.pathname)reset();
  if(loading)return;
  const page=scope(),next=[];
  // Traverse in document order so a heading belongs to the preceding question.
  for(const n of page.querySelectorAll(query+',h1,h2,h3,pre, strong')){
    if(n.closest('nav,aside,form,button,summary,[contenteditable=true]'))continue;
    if(n.matches(query)){
      if(n.parentElement?.closest(query)||!available(n))continue;
      const msg=n.querySelector('[data-message-author-role="user"]')||n;
      const q=text(msg).replace(/^(?:You said\s*[:：]|你说\s*[:：])\s*/i,'');if(!q)continue;
      const stable=msg.getAttribute('data-message-id')||n.getAttribute('data-turn-key')||n.closest('[data-turn-id]')?.getAttribute('data-turn-id');
      let saved=nodeIds.get(n);
      if(!saved||saved.q!==q||saved.stable!==stable){
        const id0=stable||C.hash(q),duplicate=stable?0:duplicates.get(id0)||0;
        if(!stable)duplicates.set(id0,duplicate+1);
        saved={q,stable,id:'m:'+id0+':'+duplicate};nodeIds.set(n,saved);
      }
      next.push({id:saved.id,q,node:n,parts:[],titles:[],bold:'',weak:false});
    }else{
      const last=next[next.length-1];
      if(!last||!n.closest(answer)||n.closest(query+',[role="dialog"],[data-testid*="thinking"],[data-testid*="artifact"],[data-testid*="canvas"]')||(n.tagName==='STRONG'&&last.bold)||!available(n))continue;
      if(n.tagName==='STRONG'){if(!last.bold)last.bold=text(n).slice(0,70);continue}
      const code=n.tagName==='PRE';
      const content=text(code?n.querySelector('code')||n:n);if(!content)continue;
      const name=code?'代码 · '+content.slice(0,42):content.slice(0,80);
      if(!code)last.titles.push(name);
      last.parts.push({node:n,name});
    }
  }
  next.forEach((r,i)=>{
    const options=prefs[r.id]||{};
    r.label=options.label||C.label(r.q,r.titles,r.bold,i+1);
    r.weak=!options.label && C.follow(r.q)&&!r.titles.length&&!r.bold;
    r.pin=options.pin;r.color=options.color??(parseInt(C.hash(r.label),36)%colors.length);
  });
  const changed=next.length!==rows.length||next.some((r,i)=>['node','label','color','pin','id'].some(k=>r[k]!==rows[i][k]));
  const previewChanged=!popup.hidden&&next[focusIndex]&&next[focusIndex].parts.map(p=>p.name).join('\n')!==rows[focusIndex]?.parts.map(p=>p.name).join('\n');
  rows=next;byId=new Map(rows.map((r,i)=>[r.id,i]));
  host.hidden=!rows.length;
  if(!rows.length){resize.disconnect();box=null;positions=[];active=-1;close();return}
  const nextBox=scroller(rows[0].node);
  if(changed||box!==nextBox){
    box=nextBox;resize.disconnect();resize.observe(box);
    const blocks=new Set(rows.map(r=>r.node.closest('article,section,[data-testid="transcript-row"]')||r.node));
    for(const n of page.querySelectorAll(answer+',[data-testid="transcript-row"]'))blocks.add(n);
    blocks.forEach(n=>resize.observe(n));
    if(editor.hidden)close();draw();
  }
  if(previewChanged&&!popup.hidden){const i=focusIndex,center=popup.getBoundingClientRect().top+popup.offsetHeight/2;popup.hidden=true;show(i,center)}
  layout();
}
function layout(){
  if(layoutFrame)return;
  layoutFrame=requestAnimationFrame(()=>{
    layoutFrame=0;if(!rows.length)return;
    const nextBox=scroller(rows[0].node);
    if(box!==nextBox){resize.unobserve(box);box=nextBox;resize.observe(box);lock=null;active=-1}
    setRight();positions=rows.map(r=>y(r.node));
    if(lock && performance.now()<lock.until && available(lock.node)){
      const d=lock.node.getBoundingClientRect().top-viewport()-lock.top;
      if(Math.abs(d)>2)box.scrollBy({top:d,behavior:'instant'});
    }else lock=null;
    highlight();
  });
}
function highlight(){
  scrollFrame=0;if(!rows.length||positions.length!==rows.length)return;
  const i=C.locate(positions,box.scrollTop+margin()+8);
  if(i===active)return;active=i;
  root.querySelectorAll('[data-i]').forEach(n=>n.classList.toggle('on',Number(n.dataset.i)===i));
  strip.setAttribute('aria-valuenow',i+1);
}
function remember(){
  if(!rows.length)return null;const r=rows[C.locate(positions,box.scrollTop+margin()+8)]||rows[0];
  const near=[{node:r.node,name:''},...r.parts].filter(p=>available(p.node)&&p.node.getBoundingClientRect().top<=viewport()+margin()+10).pop();
  const n=near?.node||r.node;
  return {id:r.id,node:n,section:near?.name,top:n.getBoundingClientRect().top-viewport(),scroll:box.scrollTop};
}
function align(n,top){
  lock={node:n,top,until:performance.now()+850};
  box.scrollBy({top:n.getBoundingClientRect().top-viewport()-top,behavior:'instant'});
  layout();close();
}
function go(r,n=r.node){
  if(!available(n)||!byId.has(r.id)||route!==location.origin+location.pathname){notify('这段内容已卸载，请手动滚动加载');queue();return}
  const here=remember();if(here)back.push(here);
  if(back.length>40)back.shift();forward=[];align(n,margin());historyUI();
}
function travel(from,to){
  const a=from.pop();if(!a)return;
  const here=remember();if(here)to.push(here);
  const r=rows[byId.get(a.id)];
  const node=available(a.node)?a.node:(a.section?r?.parts.find(p=>p.name===a.section)?.node:r?.node);
  if(available(node))align(node,a.top);
  else {lock=null;box.scrollTo({top:a.scroll,behavior:'instant'});notify('原文已卸载，已返回近似位置')}
  historyUI();
}
function historyUI(){
  const p=$('history');p.replaceChildren();
  if(back.length)button(p,'','↩ 回原位',()=>travel(back,forward));
  if(forward.length)button(p,'','前进 →',()=>travel(forward,back));
}
function place(p,center){
  p.hidden=false;
  p.style.top=Math.max(8,Math.min(innerHeight-p.offsetHeight-8,center-p.offsetHeight/2))+'px';
}
function edit(r){
  close();editor.replaceChildren();
  el(editor,'b','','修改页签');
  const input=el(editor,'input','','');input.maxLength=16;input.value=r.label;
  let color=r.color;
  const line=el(editor,'div','line','');
  colors.forEach(([ink],i)=>{
    const b=button(line,'color','',()=>{color=i;[...line.children].forEach((t,j)=>t.setAttribute('aria-pressed',i===j))});
    b.style.background=ink;b.setAttribute('aria-label','颜色 '+(i+1));b.setAttribute('aria-pressed',color===i);
  });
  const actions=el(editor,'div','line','');
  button(actions,'ctrl','恢复自动',()=>update(r,{label:'',color:null,pin:false}));
  button(actions,'ctrl','取消',close);
  const save=()=>update(r,{label:input.value.trim(),color,pin:true});
  button(actions,'solid','保存并固定',save);
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)save()};
  place(editor,innerHeight/2);input.select();
}
function show(i,center){
  clearTimeout(hideTimer);
  if(!editor.hidden||!rows[i]||(!popup.hidden&&focusIndex===i))return;
  focusIndex=i;const r=rows[i];popup.replaceChildren();
  const head=el(popup,'div','line','');
  el(head,'span','minor',(i+1)+' / '+rows.length+' 已加载');
  button(head,'ctrl',r.pin?'★ 取消固定':'☆ 固定',()=>update(r,{pin:!r.pin}));
  button(head,'ctrl','改名配色',()=>edit(r));
  for(let j=Math.max(0,i-2);j<=Math.min(rows.length-1,i+2);j++){
    const row=rows[j];button(popup,'choice'+(i===j?' sel':''),(j+1)+'　'+row.label,()=>go(row));
  }
  button(popup,'question',r.q.slice(0,126)+(r.q.length>126?'…':''),()=>go(r));
  if(r.parts.length)el(popup,'div','minor','回答内跳转');
  r.parts.forEach(part=>button(popup,'choice','↳ '+part.name,()=>go(r,part.node)));
  popup.scrollTop=0;place(popup,center);
}
function hover(i,center){
  clearTimeout(hoverTimer);
  if(popup.hidden)show(i,center);
  else if(i!==focusIndex)hoverTimer=setTimeout(()=>show(i,center),180);
}
function draw(){
  active=-1;$('tags').replaceChildren();$('marks').replaceChildren();
  const height=host.clientHeight||innerHeight*.7,cap=Math.min(8,Math.max(1,Math.floor(height/44)));
  strip.setAttribute('aria-valuemax',rows.length);strip.setAttribute('aria-valuemin',1);
  const chosen=C.choose(rows,cap);
  let last=-22;
  rows.forEach((r,i)=>{
    const mid=(i+.5)*height/rows.length;
    const tick=el($('marks'),'i','tick','');tick.dataset.i=i;tick.style.top=mid+'px';
    const k=chosen.indexOf(i);if(k<0)return;
    last=Math.min(height-17-39*(chosen.length-k-1),Math.max(last+39,mid));
    const b=button($('tags'),'tag',(r.pin?'★ ':'')+r.label,()=>go(r));
    b.dataset.i=i;b.style.top=last+'px';b.style.setProperty('--ink',colors[r.color][0]);b.style.setProperty('--tint',colors[r.color][1]);
    b.onmouseenter=()=>hover(i,b.getBoundingClientRect().top+15);
    b.onfocus=()=>show(i,b.getBoundingClientRect().top+15);
    b.oncontextmenu=e=>{e.preventDefault();edit(r)};
  });
}
function indexAt(e){const rect=strip.getBoundingClientRect();return Math.min(rows.length-1,Math.max(0,Math.floor(rows.length*(e.clientY-rect.top)/rect.height)))}
strip.onpointermove=e=>hover(indexAt(e),e.clientY);
strip.onclick=e=>{const r=rows[indexAt(e)];if(r)go(r)};
strip.onkeydown=e=>{
  const i=focusIndex<0?Math.max(0,active):focusIndex;
  if(e.key==='Enter'){if(rows[i])go(rows[i])}
  else if(rows.length&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const next=Math.min(rows.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)));show(next,innerHeight/2);strip.setAttribute('aria-valuenow',next+1)}
};
host.onmouseleave=()=>{clearTimeout(hoverTimer);hideTimer=setTimeout(()=>{if(editor.hidden)close()},350)};
host.onmouseenter=()=>clearTimeout(hideTimer);
popup.onmouseenter=()=>{clearTimeout(hideTimer);clearTimeout(hoverTimer)};
root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});
document.addEventListener('pointerdown',e=>{if(e.target!==host){close();lock=null}},true);
for(const evt of ['wheel','touchstart','keydown'])window.addEventListener(evt,()=>{lock=null},{passive:true,capture:true});
document.addEventListener('scroll',e=>{
  if(e.target!==box&&e.target!==document)return;
  if(!scrollFrame)scrollFrame=requestAnimationFrame(highlight);
},{capture:true,passive:true});
const resize=new ResizeObserver(layout);
window.addEventListener('resize',()=>{draw();layout()});
function queue(){
  if(scanTimer)return;
  scanTimer=setTimeout(()=>{scanTimer=0;scan()},150);
}
const observer=new MutationObserver(records=>{
  if(route!==location.origin+location.pathname)return queue();
  for(const rec of records){
    const target=rec.target.nodeType===1?rec.target:rec.target.parentElement;
    if(rec.type==='childList'&&[...rec.removedNodes].includes(host))return queue();
    if(target?.closest('h1,h2,h3,strong,pre,'+query))return queue();
    if(rec.type==='attributes'||[...rec.addedNodes,...rec.removedNodes].some(n=>n.nodeType===1 &&
      (n.matches(query+',h1,h2,h3,strong,pre,main,article,section')||n.querySelector(query+',h1,h2,h3,strong,pre'))))return queue();
  }
});
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-message-id','data-message-author-role','data-turn','data-testid']});
window.addEventListener('popstate',queue);
window.navigation?.addEventListener('currententrychange',queue);
scan();
})();

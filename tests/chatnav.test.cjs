const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const C=require('../core.js');
assert.equal(C.label('继续',['一、竞品调研'],'',4),'竞品调研');
assert.equal(C.label('Redis呢？',[],'',1),'Redis');
assert.equal(C.label('C',[],'',2),'追问 2');
assert.equal(C.label('研究 Timeline 源码',[],'',9),'Timeline 源码');
for(const title of ['三次握手与四次挥手','一致性哈希原理','二级缓存架构','502 网关超时排查'])
 assert.equal(C.label('继续',[title],'',1),title);
assert.equal(C.label('继续',['1. Redis 持久化'],'',1),'Redis 持久化');
assert.equal(C.label('What about Postgres MVCC?',[],'',1),'Postgres');
assert.equal(C.label('哎，帮我看一下这个怎么优化',[],'',1),'优化');
assert.equal(C.label('https://chatgpt.com/c/123 你能读到吗',[],'',1),'能读到吗');
for(const [heading,expected] of [
 ['问题一：存在明显的固定等待时间','存在明显的固定等待时间'],
 ['痛点一：长对话无法完整加载索引','长对话无法完整加载索引'],
 ['情况二：已经跳转完成，但页面又发生了变化','已经跳转完成'],
 ['第一步：调研竞品','调研竞品'],['方案A：Redis 缓存','Redis 缓存'],
 ['Step 1: Setup Redis','Setup Redis'],['Phase 2: Deploy','Deploy'],
 ['一致性：读写保证','一致性'],['三次握手：连接建立','三次握手']
])assert.equal(C.label('继续',[heading],'',1),expected);
assert.equal(C.locate([10,400,1700],405),1);
assert.equal(C.locate([10,400,1700],9),0);
assert.equal(C.locate([10,400,1700],1700),2);
for(const count of [1,10,100,1000]){
 const ids=C.choose(Array.from({length:count},(_,i)=>({pin:i===count-1,label:String(i)})),8);
 assert(ids.includes(count-1)&&ids.length<=8);
}
async function main(){
for(const site of ['chatgpt.com','claude.ai']){
 let shadow,mutation,resize;
 class N{
  constructor(t='div',txt='',top=0){Object.assign(this,{nodeType:1,tagName:t.toUpperCase(),textContent:txt,top,isConnected:true,children:[],style:{setProperty(){}},attrs:{},dataset:{},classList:{toggle(){}},clientHeight:600,clientWidth:1000,clientLeft:0,scrollTop:0})}
  append(n){n.parentElement=this;n.isConnected=this.isConnected;this.children.push(n)}
  replaceChildren(){this.children=[]}
  attachShadow(){return shadow=new N()}
  getElementById(id){return this.children.find(n=>n.id===id)||this.children.map(n=>n.getElementById(id)).find(Boolean)}
  querySelectorAll(s){return s.includes('h2')?items:[]}
  querySelector(s){return s==='code'?this.code||null:null}
  matches(s){return this.tagName==='USER'&&s.includes(site==='claude.ai'?'user-message':'data-message-author-role')}
  getAttribute(s){return s==='data-message-id'?this.textContent:null}
  setAttribute(s,v){this.attrs[s]=v}
  closest(s){return s.includes('assistant')?this.answer||null:null}getClientRects(){return [1]}
  contains(n){return n===this||n.parentElement===this||this.children.some(c=>c.contains(n))}
  getBoundingClientRect(){return {top:this===box?0:this.top-box.scrollTop,left:0,height:600}}
  scrollBy({top}){this.scrollTop+=top}scrollTo({top}){this.scrollTop=top}
  select(){} addEventListener(){}
 }
 const box=new N(),items=[],body=new N(),frames=[],timers=[];
 box.scrollHeight=50000;box.parentElement=body;
 for(let i=0;i<100;i++){
 const n=new N('user','Question'+i,i*500);n.parentElement=box;
 const heading=new N('h2','Chapter'+i,i*500+140);heading.answer=new N();items.push(n,heading);
 }
 const doc={body,scrollingElement:body,createElement:t=>{const n=new N(t);n.isConnected=false;return n},documentElement:box,querySelector:()=>box,addEventListener(){}};
 const run=()=>{while(frames.length)frames.shift()()};
 const reads=[],writes=[],loc={hostname:site,pathname:'/c/123',origin:site};
 const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const storage={get:()=>new Promise(resolve=>reads.push(resolve)),set:value=>{writes.push(value);return Promise.resolve()}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../nav.js'),'utf8'),{ChatNavCore:C,document:doc,window:{addEventListener(){}},chrome:{storage:{local:storage}},location:loc,getComputedStyle:()=>({overflowY:'auto'}),performance,innerHeight:800,innerWidth:1000,requestAnimationFrame:f=>frames.push(f),setTimeout:f=>timers.push(f),clearTimeout(){},ResizeObserver:class{constructor(f){resize=f}observe(){}disconnect(){}},MutationObserver:class{constructor(f){mutation=f}observe(){}}});
 assert.equal(shadow.getElementById('tags').children.length,0,'do not render editable tags before storage loads');
 await tick();reads.shift()({[site+'/c/123']:{'m:Question99:0':{label:'原有书签',pin:true}}});await tick();
 run();
 assert(body.children.some(n=>n.id==='chatnav-tabs'),'navigation host must be mounted');
 const id=s=>shadow.getElementById(s);
 assert.equal(id('marks').children.length,100);assert.equal(id('tags').children.length,8);
 const tag=id('tags').children[3];tag.onmouseenter();assert.equal(id('popup').hidden,false);
 id('popup').children.at(-1).onclick();run();assert.equal(box.scrollTop,Number(tag.dataset.i)*500+60);
 items[2*Number(tag.dataset.i)+1].top+=240;resize();run();assert.equal(box.scrollTop,Number(tag.dataset.i)*500+300);
 id('history').children[0].onclick();run();assert.equal(box.scrollTop,0);
 tag.oncontextmenu({preventDefault(){}});id('editor').children[1].value='读到这里';id('editor').children.at(-1).children.at(-1).onclick();run();
 assert(id('tags').children.some(b=>b.textContent.includes('读到这里')));
 // Unmounting an earlier repeated prompt must not transfer its saved label.
 const first=items[0],later=items[2];first.textContent=later.textContent='继续';
 first.getAttribute=later.getAttribute=()=>null;mutation([{type:'attributes',target:first}]);timers.pop()();run();
 id('tags').children[0].oncontextmenu({preventDefault(){}});id('editor').children[1].value='第一处';id('editor').children.at(-1).children.at(-1).onclick();run();
 items.splice(0,2);first.isConnected=false;mutation([{type:'attributes',target:later}]);timers.pop()();run();
 assert(!id('tags').children.some(b=>b.textContent.includes('第一处')));
 // Reattach after the host removes the extension root.
 const host=body.children.find(n=>n.id==='chatnav-tabs');host.isConnected=false;
 const timerCount=timers.length;mutation([{type:'childList',target:body,addedNodes:[host],removedNodes:[]}]);assert.equal(timers.length,timerCount,'host insertion does not rescan');
 mutation([{type:'childList',target:body,addedNodes:[],removedNodes:[host]}]);timers.pop()();run();assert(host.isConnected);
 // Code text streams without another heading mutation.
 const pre=new N('pre','Copy code',700),code=new N('code','',700);pre.answer=new N();pre.code=code;
 items.push(pre);mutation([{type:'attributes',target:pre}]);timers.pop()();run();
 code.textContent='const streamed = 1';code.closest=s=>s.includes('pre')?pre:null;
 mutation([{type:'characterData',target:{nodeType:3,parentElement:code}}]);timers.pop()();run();
 id('strip').onpointermove({clientY:599});
 assert(id('popup').children.some(n=>n.textContent==='↳ 代码 · const streamed = 1'));
 await tick();
 assert(writes.length>0&&writes.every(w=>w[site+'/c/123']['m:Question99:0'].label==='原有书签'),'writes preserve hydrated bookmarks');
 // Ignore an old A response even after navigating A -> B -> A.
 const pending=[];
 for(const route of ['/c/a','/c/b','/c/a']){
   loc.pathname=route;mutation([]);timers.pop()();await tick();pending.push(reads.shift());
 }
 pending[2]({[site+'/c/a']:{'m:Question99:0':{label:'当前会话',pin:true}}});await tick();run();
 pending[0]({[site+'/c/a']:{'m:Question99:0':{label:'过期响应',pin:true}}});pending[1]({});await tick();run();
 assert(id('tags').children.some(n=>n.textContent.includes('当前会话')));
 assert(!id('tags').children.some(n=>n.textContent.includes('过期响应')));
 // A host-assigned stable ID arriving later replaces the temporary identity.
 const lastUser=items.find(n=>n.textContent==='Question99');lastUser.getAttribute=()=> 'new-stable';
 mutation([{type:'attributes',target:lastUser}]);timers.pop()();run();
 const lastTag=id('tags').children.at(-1);lastTag.oncontextmenu({preventDefault(){}});id('editor').children[1].value='稳定标识';id('editor').children.at(-1).children.at(-1).onclick();await tick();
 assert(writes.at(-1)[site+'/c/a']['m:new-stable:0']);
 // Empty lists can still receive a queued Enter event.
 items.length=0;mutation([{type:'attributes',target:box}]);timers.pop()();run();
 assert.doesNotThrow(()=>id('strip').onkeydown({key:'Enter'}));
 console.log(site,'OK');
}
}
main().catch(e=>{console.error(e);process.exitCode=1});

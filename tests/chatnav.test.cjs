const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const C=require('../core.js');
assert.equal(C.label('继续',['一、竞品调研'],'',4),'竞品调研');
assert.equal(C.label('Redis呢？',[],'',1),'Redis');
assert.equal(C.label('C',[],'',2),'追问 2');
assert.equal(C.label('研究 Timeline 源码',[],'',9),'Timeline 源码');
assert.equal(C.locate([10,400,1700],405),1);
assert.equal(C.locate([10,400,1700],9),0);
assert.equal(C.locate([10,400,1700],1700),2);
for(const count of [1,10,100,1000]){
 const ids=C.choose(Array.from({length:count},(_,i)=>({pin:i===count-1,label:String(i)})),8);
 assert(ids.includes(count-1)&&ids.length<=8);
}
for(const site of ['chatgpt.com','claude.ai']){
 let shadow,mutation,resize;
 class N{
  constructor(t='div',txt='',top=0){Object.assign(this,{tagName:t.toUpperCase(),textContent:txt,top,isConnected:true,children:[],style:{setProperty(){}},attrs:{},dataset:{},classList:{toggle(){}},clientHeight:600,clientWidth:1000,clientLeft:0,scrollTop:0})}
  append(n){this.children.push(n)}
  replaceChildren(){this.children=[]}
  attachShadow(){return shadow=new N()}
  getElementById(id){return this.children.find(n=>n.id===id)||this.children.map(n=>n.getElementById(id)).find(Boolean)}
  querySelectorAll(s){return s.includes('h2')?items:[]}
  querySelector(){return null}
  matches(s){return this.tagName==='USER'&&s.includes(site==='claude.ai'?'user-message':'data-message-author-role')}
  getAttribute(s){return s==='data-message-id'?this.textContent:null}
  setAttribute(s,v){this.attrs[s]=v}
  closest(){return null}getClientRects(){return [1]}
  getBoundingClientRect(){return {top:this===box?0:this.top-box.scrollTop,left:0,height:600}}
  scrollBy({top}){this.scrollTop+=top}scrollTo({top}){this.scrollTop=top}
  select(){} addEventListener(){}
 }
 const box=new N(),items=[],body=new N(),frames=[],timers=[];
 for(let i=0;i<100;i++){
 const n=new N('user','Question'+i,i*500);n.parentElement=box;items.push(n,new N('h2','Chapter'+i,i*500+140));
 }
 const doc={body,createElement:t=>new N(t),documentElement:box,querySelector:()=>box,addEventListener(){}};
 const run=()=>{while(frames.length)frames.shift()()};
 vm.runInNewContext(fs.readFileSync(require.resolve('../nav.js'),'utf8'),{ChatNavCore:C,document:doc,window:{addEventListener(){}},location:{hostname:site,pathname:'/c/123',origin:site},getComputedStyle:()=>({overflowY:'auto'}),performance,innerHeight:800,innerWidth:1000,requestAnimationFrame:f=>frames.push(f),setTimeout:f=>timers.push(f),clearTimeout(){},ResizeObserver:class{constructor(f){resize=f}observe(){}disconnect(){}},MutationObserver:class{constructor(f){mutation=f}observe(){}}});
 run();
 const id=s=>shadow.getElementById(s);
 assert.equal(id('marks').children.length,100);assert.equal(id('tags').children.length,8);
 const tag=id('tags').children[3];tag.onmouseenter();assert.equal(id('popup').hidden,false);
 id('popup').children.at(-1).onclick();run();assert.equal(box.scrollTop,Number(tag.dataset.i)*500+60);
 items[2*Number(tag.dataset.i)+1].top+=240;resize();run();assert.equal(box.scrollTop,Number(tag.dataset.i)*500+300);
 id('history').children[0].onclick();run();assert.equal(box.scrollTop,0);
 tag.oncontextmenu({preventDefault(){}});id('editor').children[1].value='读到这里';id('editor').children.at(-1).children.at(-1).onclick();run();
 assert(id('tags').children.some(b=>b.textContent.includes('读到这里')));
 console.log(site,'OK');
}

const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{pathToFileURL}=require('node:url');
const browser=process.env.CHATNAV_CHROME||[
 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].find(p=>fs.existsSync(p));
assert(browser,'Set CHATNAV_CHROME to a Chromium executable');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'chatnav-browser-'));
fs.mkdirSync(path.join(temp,'c'));
const core=fs.readFileSync(path.join(__dirname,'../core.js'),'utf8');
const nav=fs.readFileSync(path.join(__dirname,'../nav.js'),'utf8');
async function check(){
 const assert=(condition,message)=>{if(!condition)throw Error(message)};
 const wait=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
 const host=document.getElementById('chatnav-tabs'),root=host.shadowRoot;
 const $=id=>root.getElementById(id),tags=()=>$('tags').querySelectorAll('button');
 assert(host.isConnected,'host mounted in actual document');
 assert(host.hidden&&tags().length===0,'wait for preferences before rendering');
 const key=location.origin+location.pathname;
 await wait(()=>reads.length===1);
 reads.shift()({[key]:{'m:u0:0':{label:'已存书签',pin:true,color:2},'m:u1:0':{label:'另一个书签',pin:true,color:3}}});
 await wait(()=>tags().length>0);
 assert([...tags()].some(n=>n.textContent.includes('已存书签')),'hydrate saved bookmark');
 const scroll=document.querySelector('main'),bubble=document.querySelector('.bubble');
 const row=i=>document.querySelector('[data-id="'+i+'"]');
 const tag=i=>[...tags()].find(n=>Number(n.dataset.i)===i);
 const hover=n=>n.dispatchEvent(new MouseEvent('mouseenter'));
 const edit=(n,label)=>{
   n.dispatchEvent(new MouseEvent('contextmenu',{cancelable:true}));
   $('editor').querySelector('input').value=label;
   [...$('editor').querySelectorAll('button')].at(-1).click();
 };
 edit(tag(0),'改名后');
 edit(tag(1),'第二次修改');
 await wait(()=>writes.length===2);
 assert(writes[0][key]['m:u1:0'].label==='另一个书签','saving preserves other bookmarks');
 assert(writes[1][key]['m:u0:0'].label==='改名后','successive saves retain earlier changes');
 hover(tag(0));
 assert(!$('popup').textContent.includes('污染标题'),'ignore headings outside answers');
 assert(!$('popup').textContent.includes('思考污染'),'ignore thinking panel headings');
 assert(!$('popup').textContent.includes('Copy code'),'code label excludes toolbar');
 assert($('popup').textContent.includes('代码 · const first = 1'),'code label uses code text');
 const part=[...$('popup').querySelectorAll('button')].find(n=>n.textContent==='↳ Chapter0');
 part.click();
 await wait(()=>scroll.scrollTop>0);
 assert(bubble.scrollTop===0,'do not scroll the first prompt bubble');
 const margin=Math.min(96,Math.max(64,innerHeight*.1));
 assert(Math.abs(row(0).querySelector('h2').getBoundingClientRect().top-scroll.getBoundingClientRect().top-margin)<3,'jump aligns answer heading');
 $('history').querySelector('button').click();
 await wait(()=>scroll.scrollTop===0);
 hover(tag(0));
 const pre=row(0).querySelector('pre'),code=pre.querySelector('code');
 code.textContent='const streamed = 2';
 await wait(()=>$('popup').textContent.includes('代码 · const streamed = 2'));
 // Crossing a tag on the way to the popup must not immediately replace it.
 hover(tag(1));$('popup').dispatchEvent(new MouseEvent('mouseenter'));
 await new Promise(r=>setTimeout(r,220));
 assert($('popup').textContent.includes('const streamed = 2'),'popup traversal cancels pending switch');
 host.remove();
 await wait(()=>host.isConnected);
 // A split pane must not push the popup beyond the left viewport edge.
 scroll.style.width='260px';window.dispatchEvent(new Event('resize'));
 await new Promise(r=>setTimeout(r,100));hover(tags()[0]);
 assert($('popup').getBoundingClientRect().left>=0,'popup stays inside split viewport');
 // Fallback IDs remain attached to surviving DOM nodes after earlier duplicates leave.
 row(0).remove();row(1).remove();
 await wait(()=>$('marks').children.length===10);
 const firstFallback=tags()[0];edit(firstFallback,'前一个继续');
 edit(tag(1),'后一个继续');
 row(2).remove();
 await wait(()=>$('marks').children.length===9);
 assert(![...tags()].some(n=>n.textContent.includes('前一个继续')),'duplicate prompts do not inherit removed bookmark');
 assert([...tags()].some(n=>n.textContent.includes('后一个继续')),'surviving duplicate keeps its own bookmark');
 // Also accept body as the actual scrolling viewport.
 scroll.style.overflow='visible';scroll.style.height='auto';
 document.documentElement.style.overflow='hidden';document.body.style.cssText='height:600px;overflow:auto;margin:0';
 row(3).querySelector('h2').textContent='Changed heading';
 await new Promise(r=>setTimeout(r,200));
 const last=tags()[tags().length-1];last.click();
 await wait(()=>document.body.scrollTop>0);
 assert(scroll.scrollTop===0,'body scroller selected');
 // Start below one viewport, then grow using only ordinary paragraph text.
 document.querySelectorAll('article').forEach(n=>n.remove());
 await wait(()=>host.hidden);
 document.documentElement.style.overflow='hidden';document.body.style.cssText='margin:0;overflow:hidden';
 scroll.style.cssText='height:600px;overflow:auto;width:100%';
 const userAttr=document.body.dataset.chatnavExample==='claude'?'data-testid="user-message"':'data-turn="user"';
 const answerAttr=document.body.dataset.chatnavExample==='claude'?'class="font-claude-message"':'data-turn="assistant"';
 for(let i=0;i<2;i++){
   const article=document.createElement('article');article.style.height='auto';
   article.innerHTML='<section '+userAttr+' data-message-id="short'+i+'">继续</section><div '+answerAttr+'><button><strong>按钮污染</strong></button><details open><summary><strong>摘要污染</strong></summary>'+(i===0?'<h3>折叠正文0</h3>':'')+'</details>'+(i===0?'<h2>Short0</h2>':'<strong>Answer body</strong>')+'<p>Short paragraph</p></div>';
   scroll.append(article);
 }
 await wait(()=>$('marks').children.length===2);
 assert(scroll.scrollHeight===scroll.clientHeight,'short conversation initially fits');
 hover(tags()[0]);
 assert(!$('popup').textContent.includes('按钮污染')&&!$('popup').textContent.includes('摘要污染'),'exclude control labels');
 assert($('popup').textContent.includes('折叠正文0'),'retain legitimate expanded details content');
 assert(tag(1).textContent.includes('Answer body'),'control text does not become a fallback label');
 // No new heading, code or bold node is inserted during the growth.
 const paragraphs=scroll.querySelectorAll('p');paragraphs.forEach(p=>p.textContent='ordinary text '.repeat(2000));
 await wait(()=>scroll.scrollHeight>scroll.clientHeight);
 await new Promise(r=>setTimeout(r,200));
 tag(1).click();
 await wait(()=>scroll.scrollTop>0);
 scroll.scrollTop=scroll.scrollHeight;
 await wait(()=>$('strip').getAttribute('aria-valuenow')==='2');
 // Reset below one viewport, then reduce only the scroll viewport height.
 paragraphs.forEach(p=>p.textContent='Short paragraph');scroll.scrollTop=0;
 window.dispatchEvent(new Event('resize'));await new Promise(r=>setTimeout(r,200));
 assert(scroll.scrollHeight===scroll.clientHeight,'short conversation fits again');
 scroll.style.height='100px';window.dispatchEvent(new Event('resize'));
 await new Promise(r=>setTimeout(r,200));tag(1).click();
 await wait(()=>scroll.scrollTop>0);
 document.querySelectorAll('article').forEach(n=>n.remove());
 await wait(()=>host.hidden);
 $('strip').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
 assert(!errors.length,'no browser errors: '+errors.join('; '));
}
async function main(){
try{
for(const site of ['chatgpt','claude']){
 let turns='';
 for(let i=0;i<12;i++){
   const stable=i<2?' data-message-id="u'+i+'"':'';
   const user=site==='claude'?'data-testid="user-message"':'data-turn="user"';
   const answer=site==='claude'?'class="font-claude-response"':'data-message-author-role="assistant"';
   turns+='<article data-id="'+i+'"><div class="'+(i===0?'bubble':'')+'"><section '+user+stable+'>You said: 继续</section>'+(i===0?'<div style="height:250px">Long prompt bubble</div>':'')+'</div><div '+answer+'><h2>Chapter'+i+'</h2><pre>Copy code<code>const first = 1</code></pre><div data-testid="thinking"><h3>思考污染</h3></div></div><div><h3>污染标题</h3></div></article>';
 }
 const fixture=path.join(temp,'c',site+'.html');
 fs.writeFileSync(fixture,'<!doctype html><meta charset="utf-8"><style>body{margin:0}main{height:600px;overflow:auto;width:100%}article{height:500px}.bubble{height:100px;overflow:auto}</style><body data-chatnav-example="'+site+'"><main>'+turns+'</main><script>const errors=[],reads=[],writes=[];window.addEventListener("error",e=>errors.push(e.message));Object.defineProperty(window,"chrome",{value:{storage:{local:{get:()=>new Promise(r=>reads.push(r)),set:value=>{writes.push(JSON.parse(JSON.stringify(value)));return Promise.resolve()}}}}});</script><script>'+core+'</script><script>'+nav+'</script><script>('+check.toString()+')().then(()=>{const n=document.createElement("pre");n.id="test-result";n.dataset.status="passed";n.textContent="OK";document.body.append(n)}).catch(e=>{const n=document.createElement("pre");n.id="test-result";n.dataset.status="failed";n.textContent=e.stack;document.body.append(n)});</script>');
 const profile=path.join(temp,'profile-'+site),portFile=path.join(profile,'DevToolsActivePort');
 const child=spawn(browser,['--headless','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1000,800','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket,send,launchError;child.on('error',e=>{launchError=e});
 const pause=()=>new Promise(r=>setTimeout(r,25)),deadline=Date.now()+20000;
 try{
   while(!fs.existsSync(portFile)&&Date.now()<deadline&&!launchError)await pause();
   assert.ifError(launchError);assert(fs.existsSync(portFile),'Chrome debugging endpoint did not start');
   const port=fs.readFileSync(portFile,'utf8').split('\n')[0];
   const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
   socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
   await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
   let serial=0;const pending=new Map();
   socket.onmessage=e=>{
     const reply=JSON.parse(e.data),request=pending.get(reply.id);if(!request)return;
     pending.delete(reply.id);clearTimeout(request.timer);
     if(reply.error)request.reject(Error(reply.error.message));else request.resolve(reply.result);
   };
   send=(method,params={})=>new Promise((resolve,reject)=>{
     const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('Chrome command timed out: '+method))},5000);
     pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
   });
   await send('Page.navigate',{url:pathToFileURL(fixture).href});
   let output;
   while(!output&&Date.now()<deadline){
     const result=await send('Runtime.evaluate',{expression:'document.getElementById("test-result")?.outerHTML',returnByValue:true});
     output=result.result?.value;if(!output)await pause();
   }
   assert(output?.includes('data-status="passed"'),site+': '+(output||'browser test did not finish'));
 }finally{
   if(socket?.readyState===WebSocket.OPEN)await send('Browser.close').catch(()=>{});
   socket?.close();
   if(child.exitCode===null){await Promise.race([new Promise(r=>child.once('exit',r)),new Promise(r=>setTimeout(r,2000))]);if(child.exitCode===null)child.kill()}
 }
 console.log(site,'Chrome DOM/storage/interaction OK');
}
}finally{
// Only remove the exact temporary test directory created above.
assert(path.dirname(temp)===path.resolve(os.tmpdir())&&path.basename(temp).startsWith('chatnav-browser-'));
fs.rmSync(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
}
main().catch(e=>{console.error(e);process.exitCode=1});

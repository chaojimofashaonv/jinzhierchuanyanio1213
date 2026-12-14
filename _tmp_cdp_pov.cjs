const { spawn } = require('child_process');
const fs = require('fs');
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe', PORT=9339, URL='http://127.0.0.1:4190/index.html', prof='_tmp_cdp_prof9';
const chrome=spawn(CHROME,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+PORT,'--user-data-dir='+prof,URL],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  let wsUrl=null;
  for(let i=0;i<40&&!wsUrl;i++){ try{ const j=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const pg=(j||[]).find(t=>t.type==='page'&&String(t.url).indexOf('4190')>=0); if(pg) wsUrl=pg.webSocketDebuggerUrl; }catch(e){} if(!wsUrl) await sleep(250); }
  const ws=new WebSocket(wsUrl); await new Promise(r=>ws.onopen=r);
  let id=0; const pend=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m.result);pend.delete(m.id);}};
  const send=(method,params={})=>new Promise(r=>{const mid=++id;pend.set(mid,r);ws.send(JSON.stringify({id:mid,method,params}));});
  await send('Runtime.enable'); await send('Page.enable'); await sleep(2500);
  await send('Runtime.evaluate',{expression:`localStorage.setItem('yanio.chat.v1', JSON.stringify({v:1,profile:{id:'ta',name:'阿言',me:'用户'},messages:[],meta:{}}))`});
  await send('Page.reload'); await sleep(3000);
  const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true}); if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,300)); return r.result.value;};
  const out=[]; const check=(n,c,x)=>out.push((c?'PASS ':'FAIL ')+n+(c?'':' -> '+JSON.stringify(x)));
  const clear=()=>ev(`(()=>{const b=document.querySelector('.ctrl-banner'); if(b){b.classList.remove('on');b.hidden=true;} return 1})()`);
  const banner=()=>ev(`(()=>{const b=document.querySelector('.ctrl-banner'); return b?{on:b.classList.contains('on'),hidden:b.hidden,text:b.innerText.replace(/\\n/g,' ')}:null})()`);
  const stEv=(msgs)=>ev(`(()=>{const doc={v:1,profile:{id:'ta',name:'阿言',me:'用户'},messages:${JSON.stringify(msgs)},meta:{}}; window.dispatchEvent(new StorageEvent('storage',{key:'yanio.chat.v1',newValue:JSON.stringify(doc)})); return 1})()`);

  const t=Date.now()+100000;
  await clear(); await stEv([{from:'ta',text:'我在TA手机里发的',at:t,viaPhone:1}]); await sleep(150);
  let b=await banner();
  check('viaPhone 代发（TA 手机聊天）→ 不弹横幅', !b||!b.on||b.hidden, b);

  await clear(); await stEv([{from:'ta',text:'我真的来找你了',at:t+10}]); await sleep(150);
  b=await banner();
  check('TA 正常发来 → 弹横幅', b&&b.on&&!b.hidden&&b.text.indexOf('我真的来找你了')>=0, b);

  console.log(out.join('\n'));
  const fails=out.filter(x=>x.startsWith('FAIL')).length;
  ws.close(); chrome.kill(); setTimeout(()=>{try{fs.rmSync(prof,{recursive:true,force:true});}catch(e){} process.exit(fails?1:0);},300);
})().catch(e=>{console.error('ERR',e.message);chrome.kill();setTimeout(()=>process.exit(1),300);});

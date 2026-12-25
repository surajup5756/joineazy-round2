const path = require('path');
const fs=require('fs'); const {JSDOM,VirtualConsole}=require('jsdom');
let html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
html=html.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react\/18\.3\.1\/umd\/react\.production\.min\.js"><\/script>/,()=>'<script>'+fs.readFileSync(path.join(path.dirname(require.resolve('react')), 'umd', 'react.production.min.js'),'utf8')+'</script>').replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/18\.3\.1\/umd\/react-dom\.production\.min\.js"><\/script>/,()=>'<script>'+fs.readFileSync(path.join(path.dirname(require.resolve('react-dom')), 'umd', 'react-dom.production.min.js'),'utf8')+'</script>');
const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://localhost/',pretendToBeVisual:true,
 beforeParse(w){ w.fetch=async(url,opts={})=>{ const u=String(url);
   if(u.endsWith('/health')) return {ok:true,status:200,json:async()=>({status:'ok'})};
   return {ok:false,status:401,json:async()=>({message:'Invalid email, ID or password'})}; }; }});
const w=dom.window,d=w.document,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const set=(el,v)=>{Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new w.Event('input',{bubbles:true}));};
(async()=>{ await sleep(400);
 w.location.hash='#/login/student'; await sleep(150);
 const ins=[...d.querySelectorAll('input')];
 set(ins.find(i=>i.type==='email'),'student@joineazy.com'); set(ins.find(i=>i.type==='password'),'Student123');
 [...d.querySelectorAll('button')].find(b=>b.textContent.includes('Sign in to Joineazy')).click(); await sleep(300);
 const t=d.getElementById('root').textContent;
 console.log('API up + demo creds -> stays on login:', !t.includes('Welcome back, Alex Morgan'), '| real API error shown:', t.includes('Invalid email, ID or password'), '| demo banner absent:', !t.includes('Demo mode'));
 process.exit(0); })();

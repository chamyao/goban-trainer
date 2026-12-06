// Heads-up poker against a person (hu.js): hosted from the Play tab, joined by the link, against a local PeerJS server
// (npm i -g peer). Checks: hosting gives a link; the guest joins and is seated; a hand plays across both pages (the
// guest never sees the host's cards before a showdown); both keep the finished hand in their history.
const root=require('child_process').execSync('npm root -g').toString().trim();
const { chromium } = require(root+'/playwright');
const { ExpressPeerServer } = require(root+'/peer');
const express = require(root+'/peer/node_modules/express');
const URL=process.env.PLAYTEST_URL||'http://localhost:8765/';
(async()=>{
const app=express(),srv=app.listen(9131,'127.0.0.1');app.use('/p',ExpressPeerServer(srv,{path:'/'}));
const b=await chromium.launch({args:['--disable-features=WebRtcHideLocalIpsWithMdns']});
let fails=0;const check=(ok,w)=>{if(!ok)fails++;console.log((ok?'ok   ':'FAIL ')+w);};
const dev=async name=>{const ctx=await b.newContext({viewport:{width:1200,height:900}});const p=await ctx.newPage();
  p.on('pageerror',e=>{fails++;console.log('ERR',name,e.message);});
  await p.addInitScript(n=>{window.FRIEND_PEER_OPTS={host:'127.0.0.1',port:9131,path:'/p',secure:false,config:{iceServers:[]}};
    if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.clear();localStorage.setItem('gt-friend-name',n);}},name);
  p.on('dialog',d=>d.accept());return p;};
const H=await dev('Ann'),G=await dev('Bo');
const shut=p=>p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;document.querySelectorAll('.ev-reward').forEach(e=>e.remove());});
await H.goto(URL+'#/play');await shut(H);await H.waitForSelector('.friend-lobby');
await H.selectOption('.friend-lobby select[name=kind]','hu');
await H.click('.host-friend');await H.waitForSelector('.hu .sng-link');
const link=await H.inputValue('.hu .sng-link');
check(/#\/hu\/join\/[a-z0-9]{6}$/.test(link),`hosting gives a link: ${link}`);
await G.goto(link);await shut(G);
await G.waitForFunction(()=>HU._state().S,null,{timeout:20000});
await H.waitForFunction(()=>HU._state().S,null,{timeout:10000});
check(await H.evaluate(()=>/Bo/.test(document.querySelector('.sng-head').textContent)),'the host sees the guest by name');
check(await G.evaluate(()=>/Ann/.test(document.querySelector('.sng-head').textContent)),'the guest sees the host by name');
// play a hand: whoever is to act checks or calls, until it's done
for(let i=0;i<30;i++){
  const done=await H.evaluate(()=>HU._state().M.hands.length>0);if(done)break;
  for(const p of [H,G]){const mine=await p.evaluate(()=>{const s=HU._state();return !!(s.waiting&&s.waiting.res&&s.S&&!s.S.done&&s.S.toAct===0);});
    if(mine){ const g=await p.evaluate(()=>HU._state().S.hole[1]); if(p===G) check(g===null||HU===null,'the guest is not sent the host\'s cards mid-hand'); await p.keyboard.press('c'); await p.waitForTimeout(300);} }
  await H.waitForTimeout(300);
}
check(await H.evaluate(()=>HU._state().M.hands.length>=1),'the hand finishes on the host');
await G.waitForFunction(()=>HU._state().M&&HU._state().M.hands.length>=1,null,{timeout:10000}).catch(()=>{});
const [hn,gn]=await Promise.all([H.evaluate(()=>HU._state().M.hands[0].net),G.evaluate(()=>HU._state().M.hands[0]&&HU._state().M.hands[0].net)]);
check(gn===-hn,`both keep the hand, mirrored (${hn} / ${gn})`);
console.log(fails?`${fails} FAILED`:'all passed');await b.close();srv.close();process.exit(fails?1:0);
})();

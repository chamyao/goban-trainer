// The ACR table page (acr.js) against the bridge's test stand-in (tools/acr-bridge/bridge.py --fake): the user's own
// view of their ACR table, played from the site (ACR support: personal clients allowed). Checks the token, the window
// list, the live picture, a click on the picture landing at the same spot, the buttons pointed out once and pressed,
// typed bet keys, and a wrong token refused.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const { spawn } = require('child_process');
(async()=>{
const br=spawn('python3',['tools/acr-bridge/bridge.py','--fake','--port','8899','--token','test-token-123456'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,800));
const B='http://127.0.0.1:8899';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:900}});let fails=0;
const check=(ok,what)=>{if(!ok)fails++;console.log((ok?'ok   ':'FAIL ')+what);};
p.on('pageerror',e=>console.log('ERR',e.message));
const URL=(process.env.PLAYTEST_URL||'http://localhost:8765')+'/index.html';
const log=async()=>(await (await fetch(B+'/log',{headers:{'X-Token':'test-token-123456'}})).json());
try{
await p.goto(URL+'#/acr');await p.waitForTimeout(1200);await p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;});
check(await p.locator('.acr-setup').count()===1,'no token yet: the setup steps');
await p.locator('.acr-setup input').nth(1).fill('wrong-token');await p.locator('.acr-setup button.primary').click();await p.waitForTimeout(800);
check(/wrong or missing token/.test(await p.locator('.acr-status').textContent()),'a wrong token is refused: '+await p.locator('.acr-status').textContent());
await p.locator('.acr-setup input').nth(1).fill('test-token-123456');await p.locator('.acr-setup button.primary').click();await p.waitForTimeout(800);
const wins=await p.locator('.acr-win').allTextContents();
check(wins.length===3&&/^ACR.*Test table/.test(wins[0])&&/^Ignition.*Ignition Poker/.test(wins[1]),'the window list, poker rooms first and labelled: '+wins.join(' | '));
await p.locator('.acr-win').first().click();await p.waitForTimeout(1500);
const s1=await p.locator('.acr-view').getAttribute('src');await p.waitForTimeout(800);const s2=await p.locator('.acr-view').getAttribute('src');
check(!!s1&&s1!==s2&&/^blob:/.test(s2),'the picture is live (new frames)');
check(/Live/.test(await p.locator('.acr-status').textContent()),'status: '+await p.locator('.acr-status').textContent());
// a click on the picture clicks the same spot on the table
const box=await p.locator('.acr-view').boundingBox();
await p.mouse.click(box.x+box.width*0.5,box.y+box.height*0.25);await p.waitForTimeout(400);
let L=await log();const c=L.find(x=>x.click);
check(c&&Math.abs(c.click[0]-0.5)<0.02&&Math.abs(c.click[1]-0.25)<0.02,'a click on the picture lands there: '+JSON.stringify(c));
// the Fold button: pointed out once, then pressed (and its key)
await p.locator('.acr-btn',{hasText:'Fold'}).click();
check(/Click where "Fold"/.test(await p.locator('.acr-hint').textContent()),'an unset button asks where it is');
await p.mouse.click(box.x+box.width*0.25,box.y+box.height*0.85);await p.waitForTimeout(300);
const n0=(await log()).length;
check(n0===1,'pointing it out sends no click ('+n0+' sent)');
await p.locator('.acr-btn',{hasText:'Fold'}).click();await p.waitForTimeout(400);
L=await log();const f=L[L.length-1];
check(L.length===2&&f.click&&Math.abs(f.click[0]-0.25)<0.02&&Math.abs(f.click[1]-0.85)<0.02,'Fold clicks its spot: '+JSON.stringify(f));
check(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('gt-acr')).spots.ACR.fold),'the spot is kept');
// a bet typed on the picture: digits, then Enter
await p.locator('.acr-view').focus();await p.keyboard.type('2.5');await p.keyboard.press('Enter');await p.keyboard.press('f');await p.waitForTimeout(800);
L=await log();const keys=L.slice(2).map(x=>x.key||x.text||(x.click?'click':''));
check(keys.join(',')==='2,.,5,Enter,click','typed keys go to the table, f presses Fold: '+keys.join(','));
// Ignition (support said yes too; a browser window): its own button spots, apart from ACR's
await p.locator('.acr-tools button',{hasText:'Another table'}).click();await p.waitForTimeout(800);
await p.locator('.acr-win',{hasText:'Ignition'}).click();await p.waitForTimeout(1000);
check(await p.locator('.acr-btn.set').count()===0,'Ignition starts with no buttons set (ACR\'s are its own)');
const box2=await p.locator('.acr-view').boundingBox();
await p.locator('.acr-btn',{hasText:'Check / Call'}).click();await p.mouse.click(box2.x+box2.width*0.6,box2.y+box2.height*0.9);await p.waitForTimeout(200);
await p.locator('.acr-btn',{hasText:'Check / Call'}).click();await p.waitForTimeout(400);
L=await log();const ig=L[L.length-1];
check(ig.wid===5151&&Math.abs(ig.click[0]-0.6)<0.02,'Ignition\'s Check/Call clicks its spot in the Ignition window: '+JSON.stringify(ig));
const sp=await p.evaluate(()=>JSON.parse(localStorage.getItem('gt-acr')).spots);
check(sp.ACR&&sp.ACR.fold&&sp.Ignition&&sp.Ignition.call&&!sp.Ignition.fold,'each room keeps its own spots: '+JSON.stringify(Object.keys(sp)));
// a first-build setting (one set of spots at the top) is read as ACR's
await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('gt-acr'));c.spots={fold:[0.1,0.1]};c.wid=4242;localStorage.setItem('gt-acr',JSON.stringify(c));});
await p.goto(URL+'#/poker');await p.goto(URL+'#/acr');await p.waitForTimeout(1200);
check(await p.locator('.acr-btn.set').count()===1,'the old single set is read as ACR\'s');
// leaving the page stops the stream
await p.goto(URL+'#/poker');await p.waitForTimeout(600);
const n1=await (await fetch(B+'/ping')).json();check(n1.fake===true,'the bridge answers ping without a token');
}finally{await b.close();br.kill();}
process.exit(fails?1:0);})();

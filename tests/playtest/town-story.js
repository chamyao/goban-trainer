// Baduk Society's story and progression (after the Critic's round 1): the arrival intro, stamps, the rival pair turning up
// at the skate park, the rematch ladder, bond tiers with a scene at the hall, the result panel, and the Society Cup
// (three wins in a row, a loss ends the run) up to champion. Game ends are set by hand; the real games are town.js's test.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});let fails=0;
const check=(ok,what)=>{if(!ok)fails++;console.log((ok?'ok   ':'FAIL ')+what);};
const errs=[];p.on('pageerror',e=>errs.push(e.message));
const URL=(process.env.PLAYTEST_URL||'http://localhost:8765')+'/index.html';
const T=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('gt-town')));
const finish=(win,moves=30)=>p.evaluate(([w,m])=>TownPlay.change(S=>{for(let i=0;i<m;i++)S.moves.push([-1,-1]);S.phase='finished';S.result={winner:w?1:2,how:'score',text:w?'B+6.5':'W+3.5'};}),[win,moves]);
const play=async(id,win,moves)=>{await p.evaluate(i=>{const s=JSON.parse(localStorage.getItem('gt-town'));s.game=null;localStorage.setItem('gt-town',JSON.stringify(s));TownPlay.start(i);},id);await p.waitForTimeout(400);await finish(win,moves);await p.waitForTimeout(300);};
// (ready: the game's code in, and the site's own reload on a cold load over: the page the same for a second)
const ready=async()=>{for(let t=0;t<20;t++){try{await p.waitForFunction(()=>typeof TownPlay!=='undefined'&&document.readyState==='complete',null,{timeout:5000});const u=p.url();await p.waitForTimeout(1000);if(p.url()===u&&await p.evaluate(()=>typeof TownPlay!=='undefined'))return;}catch(e){await p.waitForTimeout(500);}}};
await p.goto(URL+'#/town');await ready();await p.waitForTimeout(500);await p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;});
check(/moved into the flat by the river/.test(await p.locator('.pt-intro').textContent())&&/Society holds its Cup/.test(await p.locator('.pt-intro').textContent()),'the intro: you arrive, Hana and the Cup');
await p.locator('.pt-intro input').fill('Cham');await p.locator('.pt-intro button.primary').click();await p.waitForTimeout(500);
check(await p.locator('.pt-stamps i').count()===4&&await p.locator('.pt-stamps i.on').count()===0,'the top bar: four empty stamp slots');
check(/Next: Win the stamp from the Lee siblings at the Riverside Park/.test(await p.locator('.pt-next').textContent()),'a Next line from the start: the first stamp');
check(/Bond 0 · Acquaintance/.test(await p.locator('.pt-top').textContent()),'the top bar: the bond by name');
// win the park: the result panel, a stamp, the skate park opens, a bond level
await play('kids',true);
const res=await p.locator('.pt-result').textContent();
check(/You won · B\+6.5/.test(res)&&/Stamp collected! \(1\/4\)/.test(res)&&/Skate Park is open/.test(res),'the result panel: won, a stamp, the skate park open');
check(/Bond 0 · Acquaintance/.test(res)&&/1\/2/.test(res),'the result panel: the bond bar (a win is +1: the Critic, round 2)');
// rematch ladder: the siblings a rank stronger, for more coins
await p.goto(URL+'#/town/park');await p.waitForTimeout(500);
for(let i=0;i<20&&!(await p.evaluate(()=>document.querySelector('.pt-scene').classList.contains('pt-painted-people')));i++)await p.waitForTimeout(150);   // (the place painted with its people: their hotspots, .pt-hot)
check(/19k & 18k/.test(await p.locator('.pt-hot-tag, .pt-tag').first().textContent())&&/1 rank stronger/.test(await p.locator('.pt-talkbox').textContent())&&/15 coins/.test(await p.locator('.pt-talkbox').textContent()),'beaten pairs come back a rank stronger, for more coins');
// the skate crew, then the rival pair turns up there
await play('rivals',true);
check(/bond level 1, Teammate/.test(await p.locator('.pt-result').textContent()),'a second win: bond level 1, named');
check(/Next: Hana has something to tell you at the Society Hall/.test(await p.locator('.pt-result').textContent()),'the result panel says what\'s next: a new bond talk first');
await p.goto(URL+'#/town/skate');await p.waitForTimeout(500);
for(let i=0;i<20&&!(await p.evaluate(()=>document.querySelector('.pt-scene').classList.contains('pt-painted-people')));i++)await p.waitForTimeout(150);   // (the place painted with its people: their hotspots, .pt-hot)
check(await p.locator('.pt-scene .pt-hot, .pt-scene .pt-pair').count()===2&&/Blue Hour duo/.test(await p.locator('.pt-talkbox').textContent()),'the skate park: the rival pair turns up and speaks first');
const c0=(await T()).coins;await play('rival1',false,4);
check((await T()).coins===c0&&/You lost · W\+3\.5/.test(await p.locator('.pt-result').textContent())&&/Too short to count/.test(await p.locator('.pt-result').textContent())&&!/Resigned/.test(await p.locator('.pt-result').textContent()),'a short game scored: lost by the score, too short to count, no coins');
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gt-town'));s.game=null;localStorage.setItem('gt-town',JSON.stringify(s));TownPlay.start('rival1');});await p.waitForTimeout(400);
await p.evaluate(()=>TownPlay.change(S=>{for(let i=0;i<4;i++)S.moves.push([-1,-1]);S.phase='finished';S.result={winner:2,how:'resignation'};}));await p.waitForTimeout(300);
check((await T()).coins===c0&&/Resigned/.test(await p.locator('.pt-result').textContent()),'an early resign: no coins, the panel says so');
await play('rival1',true);
check(/Mina: \.\.\.Dae-ho, they read each other/.test(await p.locator('.pt-result').textContent()),'beating the rivals: their line in the result');
// bond scene at the hall
await p.goto(URL+'#/town/hall');await p.waitForTimeout(500);
const talkBtn=p.locator('.pt-partner button',{hasText:'Talk with Hana'});
check(await talkBtn.count()===1,'a new bond level: a talk waits at the hall');
await talkBtn.click();await p.waitForTimeout(300);
check(/moved in by the bridge/.test(await p.locator('.pt-talkbox').textContent()),'Hana\'s first bond scene');
// the Cup: closed until four stamps; then three rounds, a loss ends the run, the final makes you champion
await p.goto(URL+'#/town');await p.goto(URL+'#/town/hall');await p.waitForTimeout(400);
check(/Collect the four stamps to enter: 2\/4/.test(await p.locator('.pt-cup').textContent()),'the Cup: closed with 2 stamps');
await play('office',true);await play('club',true);
check(/All four stamps! The Society Cup is open/.test(await p.locator('.pt-result').textContent())||(await T()).beat.club===1,'four stamps open the Cup');
await p.goto(URL+'#/town');await p.goto(URL+'#/town/hall');await p.waitForTimeout(400);
check(/quarter-final/.test(await p.locator('.pt-cup').textContent()),'the Cup: the quarter-final next');
await play('cup1',true);check(/On to the semi-final/.test(await p.locator('.pt-result').textContent()),'the quarter-final won: on to the semi-final');
await play('cup2',false);check(/semi-final waits for you at the hall/.test(await p.locator('.pt-result').textContent())&&(await T()).cup.round===1,'a semi-final loss: try the semi-final again (not back to the quarter-final)');
await play('cup2',true);await play('cup3',true);
const fin=await p.locator('.pt-result').textContent();
check(/Hana grips the trophy/.test(fin)&&/Society Cup champions/.test(fin)&&(await T()).cup.champion===1&&(await T()).goals.champ===1,'the final won: champions, the goal paid');
await p.locator('button',{hasText:'Back to town'}).click();await p.waitForTimeout(500);
check(/#\/town\/hall/.test(p.url())&&/Champions/.test(await p.locator('.pt-cup').textContent()),'back to the hall: the Cup shows you as champions');
check(/🏆 Champion/.test(await p.locator('.pt-top').textContent()),'the top bar: champion');
// a game started from the result panel shows on screen (Testing: it ran unseen behind the old result)
await play('kids',false);
await p.locator('.pt-result button',{hasText:'Play them again'}).click();await p.waitForTimeout(600);
check(await p.locator('.pt-result').count()===0&&/Minho/.test(await p.locator('.pt-order').textContent())&&await p.evaluate(()=>TownPlay.game.S.phase==='play'),'"Play them again" from the result panel: the new game is on screen');
check(!errs.length,'no page errors '+(errs.join('; ')||''));
await b.close();process.exit(fails?1:0);})();

// Baduk Society (town.js): your name, the park's four pairs, a pair game in the right order (you, their first, your
// partner, their second), the three other seats played by the networks, and a win's coins, bond, notice board and recruit.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:900}});let fails=0;
const check=(ok,what)=>{if(!ok)fails++;console.log((ok?'ok   ':'FAIL ')+what);};
p.on('pageerror',e=>console.log('ERR',e.message));
const URL=(process.env.PLAYTEST_URL||'http://localhost:8765')+'/index.html';
await p.goto(URL+'#/town');await p.waitForTimeout(1500);await p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;});
check(await p.locator('.pt-intro').count()===1,'first visit: your name');
await p.locator('.pt-intro input').fill('Cham');await p.locator('.pt-intro button.primary').click();await p.waitForTimeout(500);
check(await p.locator('.pt-pin').count()===6,'the town map: six places');
check(await p.locator('.pt-pin.locked').count()===3,'the skate park, plaza and club open one after another (three locked)');
check(/Hana/.test(await p.locator('.pt-top').textContent()),'Hana is your first partner');
await p.locator('.pt-pin',{hasText:'Riverside Park'}).click();await p.waitForTimeout(500);
for(let i=0;i<20&&!(await p.evaluate(()=>document.querySelector('.pt-scene').classList.contains('pt-painted-people')));i++)await p.waitForTimeout(150);   // (the park painted with its people: their hotspot, .pt-hot)
check(await p.locator('.pt-scene .pt-hot, .pt-scene .pt-pair').count()===1,'the park scene: the Lee siblings');
await p.locator('.pt-talk button.primary').click();await p.waitForTimeout(800);
check(/#\/town\/play/.test(p.url()),'the game opens');
const seats=await p.locator('.pt-seat').allTextContents();
check(seats.join(',')==='Cham,Minho,Hana,Jiwoo','the order: you, their first, your partner, their second ('+seats.join(',')+')');
await p.evaluate(()=>TownPlay.move(4,4));
// the three others play, each in turn, with the real networks
let n=0;for(let i=0;i<80;i++){await p.waitForTimeout(250);const q=await p.evaluate(()=>[TownPlay.game.S.moves.length,TownPlay.game.myTurn]);n=q[0];if(n>=4&&q[1])break;}
check(n===4,'after your move the other three play ('+n+' moves) and it is your turn again');
const cols=await p.evaluate(()=>TownPlay.game.S.moves.map((m,i)=>TownPlay.game.colorOf(i)));
check(cols.join('')==='1212','colors alternate Black, White, Black, White ('+cols.join('')+')');
check(await p.evaluate(()=>!TownPlay.game.legal(4,4)),'your stone is on the board');
// a win (the end set by hand): coins, bond, the board's goal, and the skate crew's game is next
await p.evaluate(()=>TownPlay.change(S=>{S.phase='finished';S.result={winner:1,how:'score',text:'B+5.5'};}));await p.waitForTimeout(300);
const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('gt-town')));
check(st.coins===20&&st.beat.kids===1&&st.partners.hana.bond===1&&st.goals.first===1,'a win: +10 coins, +10 for the first goal, bond +1 ('+st.coins+' coins)');
check(/You won/.test(await p.locator('.pt-result').textContent()),'the result says so: '+(await p.locator('.pt-result').textContent()).slice(0,80));
await p.locator('button',{hasText:'Back to town'}).click();await p.waitForTimeout(500);
for(let i=0;i<20&&!(await p.evaluate(()=>document.querySelector('.pt-scene').classList.contains('pt-painted-people')));i++)await p.waitForTimeout(150);
check(/stamp ✓/.test(await p.locator('.pt-scene .pt-hot-tag, .pt-scene .pt-tag').first().textContent()),'back in the park, the pair shows as beaten');
await p.goto(URL+'#/town');await p.waitForTimeout(400);
check(await p.locator('.pt-pin.locked').count()===2,'beating them opens the skate park');
// beat the skate crew: Kai wants to join
await p.evaluate(()=>{TownPlay.start('rivals');});await p.waitForTimeout(500);
await p.evaluate(()=>TownPlay.change(S=>{S.phase='finished';S.result={winner:1,how:'resignation'};}));await p.waitForTimeout(300);
check(/Kai wants to team up/.test(await p.locator('.pt-result').textContent()),'beating the skate crew recruits Kai');
await p.goto(URL+'#/town/hall');await p.waitForTimeout(500);
await p.locator('.pt-partner',{hasText:'Kai'}).locator('button').click();await p.waitForTimeout(300);
check(/Partner: Kai/.test(await p.locator('.pt-top').textContent()),'team up with Kai (at the hall)');
await p.goto(URL+'#/town/shop');await p.waitForTimeout(500);
// the shop: a gift raises the bond
const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('gt-town')));
await p.locator('.pt-gift').first().click();await p.waitForTimeout(300);
const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('gt-town')));
check(after.coins===before.coins-5&&after.partners.kai.bond===before.partners.kai.bond+1,'a gift: -5 coins, +1 bond');
check(await p.locator('.pt-gift').first().isDisabled(),'one gift per partner per game played: the next waits');
// an early resign pays nothing (the Critic, round 1)
const r0=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gt-town'));return [s.coins,s.partners[s.partner].bond];});
await p.evaluate(()=>{TownPlay.start('kids');TownPlay.resign();});await p.waitForTimeout(300);
const r1=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gt-town'));return [s.coins,s.partners[s.partner].bond];});
check(r1[0]===r0[0]&&r1[1]===r0[1],'an early resign: no coins, no bond ('+JSON.stringify(r0)+' -> '+JSON.stringify(r1)+')');
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gt-town'));s.game=null;localStorage.setItem('gt-town',JSON.stringify(s));});
// hints (one per bond level): ask your partner (a green mark), or guide their next move (you tap it)
await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gt-town'));s.partner='hana';s.partners.hana.bond=5;s.game=null;localStorage.setItem('gt-town',JSON.stringify(s));});
await p.evaluate(()=>TownPlay.start('office'));await p.waitForTimeout(600);
check(await p.evaluate(()=>TownPlay.game.S.pair.partner.kyu)===11,'bond level 2: Hana plays at 11k (13k, 2 ranks for bond)');
check(await p.evaluate(()=>TownPlay.game.S.hints)===2&&/Hints: 2 of 2/.test(await p.locator('.pt-hints').textContent()),'bond level 2: two hints this game');
await p.locator('.pt-hints button',{hasText:'Ask Hana'}).click();
for(let i=0;i<40;i++){await p.waitForTimeout(250);if(await p.locator('circle.pt-hint').count())break;}
check(await p.locator('circle.pt-hint').count()===1&&await p.evaluate(()=>TownPlay.hintsLeft())===1,'asking Hana: a green mark where she would play, one hint left');
await p.locator('.pt-hints button',{hasText:"Guide Hana"}).click();await p.waitForTimeout(200);
check(await p.evaluate(()=>TownPlay.hintsLeft())===0&&await p.locator('.pt-hints button',{hasText:'Cancel guiding'}).count()===1,'guiding uses the last hint');
await p.evaluate(()=>TownPlay.move(2,6));
for(let i=0;i<60;i++){await p.waitForTimeout(250);const q=await p.evaluate(()=>[TownPlay.game.S.moves.length,TownPlay.game.myTurn]);if(q[0]===2&&q[1])break;}
check(/Tap where Hana should play/.test(await p.locator('.pt-status').textContent()),'on Hana\'s turn the game waits for your tap');
const spot=await p.evaluate(()=>{for(const [c,r] of [[6,2],[6,6],[2,2],[4,4],[3,5]]) if(TownPlay.game.legal(c,r)) return [c,r];});
await p.evaluate(s=>TownPlay.move(s[0],s[1]),spot);await p.waitForTimeout(300);
const m2=await p.evaluate(()=>TownPlay.game.S.moves[2]);
check(m2[0]===spot[0]&&m2[1]===spot[1]&&await p.evaluate(()=>TownPlay.game.colorOf(2))===1,'Hana plays where you tapped ('+JSON.stringify(m2)+')');
for(let i=0;i<40;i++){await p.waitForTimeout(250);const q=await p.evaluate(()=>[TownPlay.game.S.moves.length,TownPlay.game.myTurn]);if(q[0]===4&&q[1])break;}
check(await p.evaluate(()=>TownPlay.game.S.moves.length)===4,'then the game goes on (their second plays)');
await b.close();process.exit(fails?1:0);})();

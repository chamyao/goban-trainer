// Baduk Society: a place's own art (pl.art, e.g. match/office.webp) arriving after the painting with its people (scene/<key>.webp)
// replaces it, leaving the hotspots and tags over a scene with nobody in it. The place's art is held back 2.5 s here; the
// scene's background is read before and after. Live: node tests/playtest/town-scene-race.js
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'})).newPage();
const U='https://chamyao.github.io/goban-trainer/index.html';
// the place's own art arrives late (a slow connection), after the painting with its people
await p.route('**/assets/town/match/office.webp*', async r => { await new Promise(f => setTimeout(f, 2500)); await r.continue(); });
await p.route('**/assets/town/hall.webp*', async r => { await new Promise(f => setTimeout(f, 2500)); await r.continue(); });
await p.goto(U+'#/town');await p.waitForTimeout(1500);
for (const [pl, beat] of [['plaza',{kids:1,rivals:1}],['hall',{kids:1}]]) {
await p.evaluate(b=>localStorage.setItem('gt-town',JSON.stringify({name:'T',coins:50,partner:'hana',partners:{hana:{bond:2}},won:1,beat:b,wonWith:{hana:1},goals:{},game:null,played:3})),beat);
await p.goto(U+'#/town');await p.waitForTimeout(300);await p.goto(U+'#/town/'+pl);
for (const t of [1200, 4000]) { await p.waitForTimeout(t === 1200 ? 1200 : 2800); console.log(pl, `after ${t} ms`, JSON.stringify(await p.evaluate(()=>{const s=document.querySelector('.pt-scene');return {bg:getComputedStyle(s).backgroundImage.replace(/.*assets\/town\//,'').slice(0,40),hot:s.querySelectorAll('.pt-hot').length};}))); }
await p.screenshot({path:require('path').join(__dirname, `out/town-scenes/race-${pl}.png`), clip: await p.evaluate(()=>{const R=document.querySelector('.pt-scene').getBoundingClientRect();return {x:R.left,y:Math.max(0,R.top),width:R.width,height:Math.min(R.height,800-Math.max(0,R.top))};})});
}
await b.close();})();

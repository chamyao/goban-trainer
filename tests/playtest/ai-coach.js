// Teaching games: the opponent remarks on your moves in its own voice (apo110: "write some dialogues for the characters
// on good and bad moves"), judged in points by the score network (stubbed here: each case's lead set by hand).
// A blunder (15+ points) gets a blunder line (just the line: no points, no better move); a strong move (its first choice,
// not obvious, nothing lost) a "great" line; a small loss nothing.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await chromium.launch({args:['--window-size=1400,900']});const p=await b.newPage({viewport:{width:1400,height:900}});let fails=0;
const check=(ok,what)=>{if(!ok)fails++;console.log((ok?'ok   ':'FAIL ')+what);};
p.on('pageerror',e=>console.log('ERR',e.message));
const URL=(process.env.PLAYTEST_URL||'http://localhost:8765')+'/index.html';
await p.addInitScript(()=>{ if (localStorage.getItem('t')) return; localStorage.setItem('t','1');
  localStorage.setItem('gt-progress', JSON.stringify({ av: { own: { lisu: 1 } } })); });
await p.goto(URL+'#/play');await p.waitForTimeout(1500);await p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;});
await p.locator('.ai-foe',{hasText:'Li Su'}).click();await p.locator('.ai-lobby button.primary').click();await p.waitForTimeout(500);
// the score network, stubbed: each look returns the next lead from a queue (Black's view: you are Black here)
await p.evaluate(()=>{window.__leads=[];window.__pol=null;ScoreEngine.analyze=async()=>({rootScoreLead:window.__leads.shift() ?? 0,policy:window.__pol||new Array(362).fill(0)});});
const turn=()=>p.evaluate(async()=>{for(let i=0;i<80&&(AIPlay.thinking||!AIPlay.game.myTurn);i++) await new Promise(r=>setTimeout(r,250));return AIPlay.game.myTurn;});
const said=()=>p.evaluate(()=>{const e=document.querySelector('.avatar-say');return e&&!e.closest('[hidden]')?e.textContent:'';});
const playAs=async(before,after,c,r,pol)=>{await turn();await p.evaluate(([b,a,pl])=>{window.__leads=[b,a];window.__pol=pl;AICoach.since=99;AICoach.yourTurn(AIPlay.game);},[before,after,pol]);
  await p.evaluate(([c,r])=>{AIPlay.move(c,r);},[c,r]);
  for(let i=0;i<12;i++){await p.waitForTimeout(250);const t=await said();if(t)return t;}return said();};   // (a remark within 3 s, or none)
check(await turn(),'your turn after Li Su\'s first move');
let t=await playAs(20,3,2,16,null);
check(/(win without a fight|Red Hare|consult your own stones|whole board is lost)/.test(t)&&!/points|better/.test(t),'a 17-point loss: a Li Su blunder line, just the line: '+t);
const pol=new Array(362).fill(0.01);pol[2*19+2]=0.3;
t=await playAs(5,5.5,2,2,pol);
check(/(stands on reason|persuaded|best speech|Straight to the point)/.test(t)&&!/points/.test(t),'his first choice, not obvious, nothing lost: a "great" line: '+t);
const pol2=new Array(362).fill(0.01);pol2[16*19+16]=0.3;
t=await playAs(5,1,16,2,pol2);
check(t==='','a 4-point loss: nothing said ('+t+')');
t=await playAs(10,2,15,10,pol2);
check(/(make its case|weak point first|At the board too|city given away)/.test(t)&&!/points|better/.test(t),'an 8-point loss: a Li Su mistake line, just the line: '+t);
// the remark stays through the avatar's reply and goes with your next move
await turn();const kept=await said();
t=await playAs(5,4,14,14,pol2);
check(!!kept&&t==='','the remark stayed through the reply ('+(kept?'yes':'no')+') and went with your next move ('+JSON.stringify(t)+')');
// the orange dot: where Li Su would have played your move (his network, stubbed to want C17); played it: a ring and a remark
await p.evaluate(()=>{window.__own=OwnPlay.analyze;OwnPlay.analyze=async(g)=>{const pol=new Array(362).fill(0.001);for(let i=0;i<361;i++) if(!g.legal(i%19,Math.floor(i/19))) pol[i]=-1;
  const free=[2*19+2,2*19+16,16*19+2,3*19+9,9*19+3,9*19+15,15*19+9,6*19+6].find(i=>pol[i]>=0);window.__want=free;pol[free]=0.5;return {policy:pol};};});
const orange=()=>p.evaluate(()=>[...document.querySelectorAll('svg circle')].filter(e=>e.getAttribute('stroke')==='#e8590c').map(e=>(e.getAttribute('fill')==='none'?'ring':'dot')+'@'+Math.round(+e.getAttribute('cx'))+','+Math.round(+e.getAttribute('cy'))));
await turn();
const want=await p.evaluate(()=>{AICoach.yourTurn(AIPlay.game);return new Promise(r=>setTimeout(()=>r(window.__want),300));});
const other=await p.evaluate(w=>{for(const i of [5*19+5,5*19+13,13*19+5,13*19+13,4*19+10]) if(i!==w&&AIPlay.game.legal(i%19,Math.floor(i/19))) return i;},want);
await p.evaluate(([b,a])=>{window.__leads=[b,a];window.__pol=null;AICoach.since=99;AICoach.before=AICoach.look(AIPlay.game);},[5,5]);
await p.evaluate(o=>AIPlay.move(o%19,Math.floor(o/19)),other);await p.waitForTimeout(500);
let o=await orange();
check(o.length===1&&o[0].startsWith('dot@'),'another move: an orange dot where Li Su would have played ('+o.join(' ')+')');
await turn();
const want2=await p.evaluate(()=>{AICoach.yourTurn(AIPlay.game);return new Promise(r=>setTimeout(()=>r(window.__want),300));});
await p.waitForTimeout(4200);
const faded=await p.evaluate(()=>[...document.querySelectorAll('svg circle.ai-dot')].map(e=>getComputedStyle(e).opacity));
check(faded.every(x=>+x<0.05),'the dot fades away within 4 s ('+(faded.join(',')||'gone')+')');
await p.evaluate(([b,a])=>{window.__leads=[b,a];window.__pol=null;AICoach.since=99;AICoach.before=AICoach.look(AIPlay.game);},[5,5]);
await p.evaluate(w=>AIPlay.move(w%19,Math.floor(w/19)),want2);await p.waitForTimeout(600);
o=await orange();t=await said();
check(o.length===1&&o[0].startsWith('ring@')&&/(advise exactly that|precisely the move I saw|kindred minds|what I'd have said)/.test(t),'his move: a ring around your stone and a Li Su "same" line: '+o.join(' ')+' / '+t);
// the orange dot can be turned off (apo110: "can you make the orange indicator toggleable"), kept
{ const lbl=()=>p.evaluate(()=>{const e=document.querySelector('.ai-dot-btn');return e?e.textContent+'|'+e.getAttribute('aria-pressed'):'';});
  check(await lbl()==='Dot: on|true','the dot toggle starts on ('+await lbl()+')');
  await p.evaluate(()=>{AICoach.dot={idx:3*19+3,at:AIPlay.game.S.moves.length,same:false,t:Date.now()};AIPlay.emit();});await p.waitForTimeout(200);
  const on=(await orange()).length;
  await p.locator('.ai-dot-btn').click();await p.waitForTimeout(200);
  const off=(await orange()).length;
  check(on===1&&off===0&&await lbl()==='Dot: off|false'&&await p.evaluate(()=>localStorage.getItem('gt-ai-dot'))==='0','off hides the dot, kept (on '+on+', off '+off+')');
  await p.locator('.ai-dot-btn').click();await p.evaluate(()=>{AICoach.dot=null;AIPlay.emit();});
  check(await lbl()==='Dot: on|true','and back on'); }
// the score toggle (apo110: "make it so its score and make it a toggle on off", "I want it to stay on if I chose to turn
// it on"): the score network's read (stubbed: Black +12, you Black), read again after each move while on, and kept on
await turn();
await p.evaluate(()=>{const was=ScoreEngine.analyze;ScoreEngine.analyze=async(o)=>o.ownershipMode==='none'?{rootScoreLead:window.__score??12}:was(o);});
const read=()=>p.evaluate(()=>{const e=document.querySelector('.ai-winread');return e?e.textContent:'';});
const label=()=>p.evaluate(()=>{const e=document.querySelector('.ai-score-btn:not(.ai-dot-btn)');return e?e.textContent+'|'+e.getAttribute('aria-pressed'):'';});
check(await label()==='Score: off|false','the toggle starts off ('+await label()+')');
await p.locator('.ai-score-btn:not(.ai-dot-btn)').click();await p.waitForTimeout(400);
let sc=await read();
check(await label()==='Score: on|true'&&/^Score: B\+12/.test(sc)&&/you lead by 12/.test(sc),'on: '+sc);
await p.evaluate(()=>{window.__score=-3.5;AIPlay.move(9,9);});await p.waitForTimeout(500);
sc=await read();
check(/you trail by 3\.5/.test(sc)&&await label()==='Score: on|true','still on after a move, read again: '+sc);
await p.reload();await p.waitForTimeout(1500);await p.evaluate(()=>{const m=document.getElementById('authModalBackdrop');if(m)m.hidden=true;});await p.evaluate(()=>{ScoreEngine.analyze=async()=>({rootScoreLead:12});});
check(await label()==='Score: on|true','still on after a reload ('+await label()+')');
await p.locator('.ai-score-btn:not(.ai-dot-btn)').click();await p.waitForTimeout(300);
check(await label()==='Score: off|false'&&await read()==='','off again: the reading goes ('+JSON.stringify(await read())+')');
// a win against an avatar pays the event's currency (apo110: "also give candies for a win vs the avatar"): 5, once
const pay=await p.evaluate(()=>{const f=Events.featured();if(!f) return 'no event';const ev=f.ev.id,b0=Events.balance(ev);
  AIPlay.change(S=>{S.phase='finished';S.result={winner:AIPlay.game.myColor,how:'resignation'};});const b1=Events.balance(ev);
  AIPlay.change(S=>{S.phase='play';S.result=null;});AIPlay.change(S=>{S.phase='finished';S.result={winner:AIPlay.game.myColor,how:'resignation'};});
  return [b1-b0,Events.balance(ev)-b1];});
check(pay==='no event'||(pay[0]>=5&&pay[0]<=7&&pay[1]===0),'a win pays 5 (+2 if the day\'s first), once: '+JSON.stringify(pay));
await b.close();process.exit(fails?1:0);})();

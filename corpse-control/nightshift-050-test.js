'use strict';
// node --test nightshift-050-test.js
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./nightshift-050-core.js');
const {load,save,advance,act,view,content}=C;
const fresh=()=>load(null,0,32);
const ok=(s,name,d,t)=>{const r=act(s,name,d,t);assert.ok(r.ok,name+' '+r.reason);return r.events};
// Gear as it was before the collection: no counts, and some of it kept safe
const plain=kit=>kit.map(({n,c,lock,...o})=>o);
function legacy(){
 const s=fresh();
 const {at,kit,bag,seq,best,ready,boost,seed,step,progress,farm,total,drops,eggs}=s;
 Object.assign(kit[0],{traits:[1,2],w:2,r:3,l:12,u:5,b:11,lock:true});
 return {v:1,at,kit,bag,seq,best,ready,boost,seed,step,progress,farm,total,drops,eggs,
  xp:2160,parts:2,coins:1134,cents:81,scrap:98,cleared:14,started:true,auto:true,cert:[2]};
}
test('real examples, snapshot isolation and browser global',()=>{
 const vm=require('node:vm'),ctx={};
 vm.runInNewContext(require('node:fs').readFileSync(require.resolve('./nightshift-050-core.js'),'utf8'),ctx);
 assert.equal(ctx.NSCore.content.recruits.length,8);
 const e=C.examples();assert.equal(e.brandNew.stage,1);assert.equal(e.tenMinutes.play,600000);assert.equal(e.converted.stage,15);
 const s=fresh(),before=save(s);view(s).targets[0].hp=0;assert.equal(save(s),before);
});
test('Andrew-shaped v1, including upgrades, pennies, certificate, no income on read',()=>{
 const x=legacy(),s=load(JSON.stringify(x),5000),v=view(s);
 assert.equal(v.level,7);assert.equal(v.stage,15);assert.equal(v.kit[0].level,17);
 for(const key of ['coins','cents','xp','parts','scrap','cert','at','total'])assert.deepEqual(s[key],x[key]);
 assert.deepEqual(plain(s.kit),plain(x.kit));
 assert.equal(v.promotion,1);ok(s,'promote');assert.equal(view(s).promotion,null);
 advance(s,1200000,false);assert.ok(s.team.alf);
 ok(s,'slot',{index:0,id:'grenade'});assert.ok(advance(s,1216000).some(e=>e.type==='firstDoubleAct'));
 assert.deepEqual(load(save(s),200000),s);
});
test('corrupt data is never treated as a fresh start',()=>{
 for(const text of ['','{}','junk','null',JSON.stringify({...legacy(),kit:[]}),JSON.stringify({...fresh(),targets:[]})])assert.throws(()=>load(text,4));
});
test('a v1 stage in progress restarts in its new shape and loses nothing earned',()=>{
 const x=legacy();Object.assign(x,{progress:148/149,step:5,total:148,parked:{step:4,progress:.42}});
 const s=load(JSON.stringify(x),0);
 for(const k of ['xp','scrap','total','cleared'])assert.deepEqual(s[k],x[k]);assert.deepEqual(plain(s.kit),plain(x.kit));
 assert.equal(s.transitionCents,Math.round(900*1.06**14*(5+148/149)/7));
 assert.equal(s.coins*100+s.cents,x.coins*100+x.cents+s.transitionCents);
 assert.equal(s.step,0);assert.equal(s.targets.length,8);assert.equal(view(s).patrols,4);
 assert.deepEqual(load(save(s),0),s);assert.deepEqual(advance(s,s.at),[]);
});
test('clock rollback, save reload and irregular updates agree',()=>{
 const a=fresh();let c=fresh();
 for(let t=137;t<900000;t+=137)advance(a,t);
 for(let t=13579;t<900000;t+=13579){advance(c,t);c=load(save(c),t)}
 advance(a,900000);advance(c,900000);
 assert.deepEqual(a,c);
 const raw=save(a);advance(a,12);assert.equal(save(a),raw);
 // One long absence settles exactly like two shorter ones.
 const b=fresh(),d=fresh();advance(b,900000);advance(d,400000);advance(d,900000);
 b.seen=d.seen;assert.deepEqual(b,d);
});
test('being here pays double, being away pays in full once',()=>{
 const here=fresh(),away=fresh();
 for(const s of [here,away]){s.cleared=40;s.fmt=1}
 const a=load(JSON.stringify(here),0),b=load(JSON.stringify(away),0);
 ok(a,'farm',{stage:20});ok(b,'farm',{stage:20});
 for(let t=500;t<=600000;t+=500)advance(a,t);
 const [report]=advance(b,600000);
 const cash=s=>s.coins*100+s.cents-10000;
 assert.equal(report.cents,cash(b));
 assert.ok(cash(a)/cash(b)>1.8&&cash(a)/cash(b)<2.3,cash(a)/cash(b));
 // a background tab woken once a minute is still here
 const c=fresh(),d=fresh();for(let t=500;t<=600000;t+=500)advance(c,t);
 for(let t=61000;t<=610000;t+=61000)assert.ok(!advance(d,t).some(e=>e.type==='returned'));
});
test('training, stage bonus, overdrive and cadence',()=>{
 const s=fresh(),v=view(s);assert.equal(v.stats.factor,1.5);
 ok(s,'overdrive');assert.equal(view(s).walkSpeed,v.walkSpeed);
 assert.ok(Math.abs(view(s).stats.dps/v.stats.dps-1.6)<1e-8);
 assert.equal(act(s,'overdrive',{}).ok,false);
 s.coins=100000;
 for(const id of ['damage','rate','crit']){
  for(let i=0;i<24;i++)ok(s,'buy',{id});
  assert.ok(ok(s,'buy',{id}).some(e=>e.type==='milestone'));
 }
 for(let i=0;i<5;i++){
  s.kit[0].w=i;
  const {shots,hit,dps}=view(s).stats;
  assert.equal(shots*hit,dps);
 }
});
test('protected items, multi-scrap and trial isolation',()=>{
 const s=fresh();
 s.bag=[5,6,7].map(id=>({...s.kit[0],id,r:2,traits:[1,2]}));s.seq=7;
 ok(s,'keep',{id:5});assert.equal(act(s,'scrap',{ids:[5,6]}).ok,false);
 assert.equal(s.bag.length,3);ok(s,'scrap',{ids:[6,6,7]});assert.equal(s.scrap,20);
 ok(s,'equip',{id:5});ok(s,'buy',{id:5});assert.equal(view(s).kit[0].level,2);
 const before=save(s);ok(s,'trial',{w:0,wave:5});ok(s,'trial',{w:0,wave:5});
 assert.deepEqual(s.cert,[0]);assert.equal(s.best,5);
 assert.deepEqual({...s,best:0,cert:[]},JSON.parse(before));
});
test('real choices survive offline, combat presentation deferred once',()=>{
 const s=fresh();ok(s,'auto',{on:false});advance(s,600000,false);
 assert.equal(s.casting,false);assert.equal(s.team.alf>0,true);assert.deepEqual(s.seen,[]);
 ok(s,'pin',{id:'kit'});advance(s,614000);const partial=s.search.kit;
 ok(s,'pin',{id:'dot'});advance(s,629000);assert.equal(s.search.kit,partial);
 const events=ok(s,'cast',{id:'grenade'});
 assert.ok(events.some(e=>e.type==='firstDoubleAct'));
 assert.equal(act(s,'cast',{id:'grenade'}).ok,false);
 assert.ok(!ok(s,'cast',{id:'grenade'},637000).some(e=>e.type==='firstDoubleAct'));
});
test('every pairing and cooldown survives save/load, crew stay subordinate',()=>{
 for(const [i,r] of content.recruits.entries()){
  let s=fresh();s.team[r.id]=1;s.cards[r.ability]=1;
  ok(s,'crew',{index:0,id:r.id});ok(s,'slot',{index:0,id:r.ability});s.down=[r.id];
  const events=ok(s,'cast',{id:r.ability});
  assert.ok(events.some(e=>e.type==='doubleAct'&&e.id===content.acts[i].id));
  s=load(save(s),0);assert.equal(act(s,'cast',{id:r.ability}).ok,false);
  advance(s,180000);assert.ok((s.assist||0)<=s.damage.hero*.5+.0001);
 }
});
test('automatic farm returns to push, manual farming stays chosen',()=>{
 const x=legacy();x.cleared=10;x.farm=8;x.hold=false;
 const s=load(JSON.stringify(x),0);advance(s,1000);assert.equal(s.farm,0);
 ok(s,'farm',{stage:2});advance(s,21000);assert.equal(s.farm,2);
 ok(s,'push');assert.equal(s.farm,0);
});
test('invalid actions still settle time and old saves can take both promotions',()=>{
 const x=legacy();x.cleared=40;
 const s=load(JSON.stringify(x),0);
 const r=act(s,'cast',{id:'bad'},12345);
 assert.equal(r.ok,false);assert.equal(s.at,12345);
 ok(s,'promote');ok(s,'promote');assert.equal(s.rank,2);assert.equal(act(s,'promote').ok,false);
});
test('two crew falls are separated before the survivor finishes',()=>{
 const x=legacy();x.cleared=9;x.step=1;x.progress=78/79;
 const s=load(JSON.stringify(x),0);s.team={alf:1,dot:1};s.crew=['alf','dot'];
 const events=advance(s,30000),falls=events.filter(e=>e.type==='crewDown');
 assert.equal(falls.length,2);assert.ok(falls[1].at>falls[0].at);
 const kill=events.find(e=>e.type==='kill'&&e.boss);assert.equal(kill.source,'hero');assert.ok(kill.at>falls[1].at);
});
test('automatic farming chooses the weapon that breaks the deadlock',()=>{
 const x=legacy();Object.assign(x,{cleared:9,farm:9,hold:false,xp:0});
 x.kit[0]={id:1,w:0,l:9,r:0,u:0,b:0,s:0};
 x.bag=[{...x.kit[0],id:++x.seq,w:3,l:7}];
 const s=load(JSON.stringify(x),0);assert.ok(view(s).frontier.power<view(s).frontier.goal);
 ok(s,'best');assert.equal(s.kit[0].w,3);assert.equal(s.farm,0);
});
test('an old bag becomes one of each, and every piece in it still counts',()=>{
 const x=legacy();
 for(let i=0;i<80;i++)x.bag.push({...x.kit[0],id:++x.seq,lock:i<60,r:i%3,w:i%5,traits:undefined,l:1+i,u:i%4});
 const s=load(JSON.stringify(x),0),all=s.kit.concat(s.bag);
 assert.equal(new Set(all.map(o=>[o.s,o.r,o.s?0:o.w].join())).size,all.length);
 assert.equal(all.reduce((a,o)=>a+o.n,0),84);assert.equal(all.reduce((a,o)=>a+o.c,0),84-all.length);
 const same=s.bag.find(o=>o.r===2&&o.w===4&&!o.s);assert.equal(same.l,75);assert.equal(same.u,3);
 advance(s,3600000);assert.ok(s.kit.length+s.bag.length<=56);assert.ok(s.drops>0);assert.deepEqual(load(save(s),s.at),s);
});
test('24 hours banked once, no backlog, searches and first reveals retained',()=>{
 const s=fresh(),day=21600000;
 const [report]=advance(s,day*2,false);
 assert.equal(report.elapsed,day);assert.equal(s.play,day);
 assert.deepEqual(report.recruits,Object.keys(s.team));assert.ok(s.team.alf&&s.team.dot);
 assert.equal(s.seen.length,0);assert.ok(s.firstAct>=s.foundAt.alf&&s.firstAct<day);
 const b=load(save(s),day*2);assert.deepEqual(advance(b,day*2),[]);
 assert.ok(advance(b,day*2+16000).some(e=>e.type==='firstDoubleAct'));
 assert.equal(b.play,day+16000);
});
test('health only grows, crowds never do, and there is no last stage',()=>{
 let last=0;
 for(const n of [1,2,5,10,20,50,99,100,101,250,999,3000]){
  const s=fresh();s.cleared=n-1;s.fmt=1;const a=load(JSON.stringify(s),0);
  assert.equal(a.targets.length,8);assert.ok(a.targets[0].max>last);last=a.targets[0].max;
  assert.equal(view(a).stage,n);assert.deepEqual(load(save(a),0),a);
 }
});
test('damage left over carries through the crowd but not into the next one',()=>{
 const s=fresh();s.training.damage=400;s.casting=false;
 const events=advance(s,500);
 assert.equal(events.filter(e=>e.type==='kill').length,8);
 assert.equal(events.find(e=>e.type==='multi').kills,8);
 assert.equal(s.step,1);assert.equal(s.targets.length,8);
 const more=advance(s,3000);assert.ok(s.cleared>=1);
 assert.equal(more.filter(e=>e.type==='stage').length,s.cleared);
 const paid=fresh(),hp=paid.targets.reduce((a,z)=>a+z.max,0);
 const dealt=advance(paid,60000).filter(e=>e.type==='damage');
 assert.ok(dealt.every(e=>e.amount>0));assert.ok(hp>0);
});
test('a big zombie who wins costs nothing, and you try again when stronger',()=>{
 const s=fresh();s.cleared=60;s.fmt=1;
 const a=load(JSON.stringify(s),0);a.casting=false;a.step=3;a.targets=[{id:1,hp:1e12,max:1e12,boss:false,big:true}];
 const cash=a.coins;let events=[];
 for(let t=500;t<=31000;t+=500)events=events.concat(advance(a,t));
 const lost=events.find(e=>e.type==='failed');
 assert.equal(lost.stage,61);assert.ok(lost.left>.9);const quick=a.farm;assert.ok(quick>0&&quick<60);assert.ok(a.coins>=cash);
 assert.equal(view(a).block.stage,61);assert.deepEqual(load(save(a),a.at),a);
 for(let t=31500;t<=40000;t+=500)advance(a,t);assert.equal(a.farm,quick);
 // A little stronger is not a real chance. A lot stronger is, and so is asking
 a.training.damage=30;advance(a,42000);assert.equal(a.farm,quick);
 const b=load(save(a),a.at);ok(b,"push");assert.equal(b.farm,0);
 a.training.damage=150;advance(a,44000);assert.equal(a.farm,0);assert.equal(view(a).stage,61);
});
test('the first big zombie can never trap a new player',()=>{
 for(let seed=1;seed<=40;seed++){const s=load(null,0,seed);for(let t=500;t<=600000;t+=500)advance(s,t);assert.ok(s.cleared>=8,'seed '+seed+' '+s.cleared)}
});
test('an older v2 save keeps its cash, scrap, cards and stage',()=>{
 const s=fresh();
 Object.assign(s,{cleared:80,step:63,progress:41/150,coins:82735,scrap:42647,cards:{grenade:145},legacy:{len:229,m:150},
  parked:{step:3,progress:.2},targets:s.targets.slice(0,5)});
 for(const k of ['tuning','cardFloor','freezeCredit','fmt','wave','waveAt','block'])delete s[k];
 const a=load(JSON.stringify(s),0),v=view(a);
 assert.equal(v.stage,81);assert.equal(v.step,0);assert.equal(v.scrap,42647);assert.equal(v.transitionCents,Math.round(900*1.06**80*(63+41/150)/229));
 assert.equal(v.coins*100+v.cents,8273500+v.transitionCents);
 assert.equal(v.abilities[0].totalCopies,145);assert.equal(v.abilities[0].level,16);assert.equal(v.abilities[0].needed,17);
 assert.deepEqual(load(save(a),0),a);
});
test('buying ten or everything matches buying one at a time, for ever',()=>{
 const a=fresh(),b=fresh();a.coins=b.coins=5000;
 for(let i=0;i<10;i++)ok(a,'buy',{id:'damage'});ok(b,'buy',{id:'damage',n:10});assert.deepEqual(a,b);
 while(act(a,'buy',{id:'rate'}).ok);ok(b,'buy',{id:'rate',n:100000});assert.deepEqual(a,b);
 b.coins=1e60;ok(b,'buy',{id:'crit',n:100000});assert.ok(b.training.crit>1000);
 assert.ok(Number.isFinite(view(b).stats.dps));assert.deepEqual(load(save(b),0),b);
});
test('copy thresholds, no old power loss, no re-credit on reload',()=>{
 function shot(n,old=false){
  const s=fresh();s.cards.sentry=n;s.slots[0]='sentry';
  if(old)delete s.cardFloor;
  const a=load(JSON.stringify(s),0);ok(a,'cast',{id:'sentry'});return a.effects.turret;
 }
 assert.equal(shot(1),shot(2));assert.ok(shot(3)>shot(2));
 assert.equal(shot(5),shot(3));assert.ok(shot(6)>shot(5));
 assert.ok(shot(145,true)>shot(145));assert.ok(shot(145,true)<shot(153));
});
test('scrap only spent deliberately after stage 25, follow-up applies only to matches',()=>{
 const s=fresh();s.scrap=400;s.cleared=24;
 assert.equal(act(s,'calibrate',{w:1}).ok,false);assert.equal(s.scrap,400);
 s.cleared=25;s.farm=2;s.hold=true;
 ok(s,'calibrate',{w:1});assert.equal(s.scrap,300);
 assert.equal(view(s).stats.follow,0);s.kit[0].w=1;s.files.G1={...s.files.G0};
 assert.equal(view(s).stats.follow,.03);
 assert.ok(advance(s,500).some(e=>e.kind==='follow'));
 ok(s,'calibrate',{w:1});assert.equal(s.scrap,100);
 assert.equal(act(s,'calibrate',{w:1}).ok,false);
 assert.equal(load(save(s),500).tuning[1],2);
});
test('Dot gets only effective extra damage, no double count or overkill',()=>{
 for(const hp of [1,100000]){
  const s=fresh();s.casting=false;s.cards.freeze=1;s.slots[0]='freeze';
  s.team.dot=1;s.crew[0]='dot';s.down=['dot'];
  s.targets=[{...s.targets[0],hp,max:hp}];s.step=3;
  ok(s,'cast',{id:'freeze'});
  const events=advance(s,500),v=view(s);
  const damage=events.find(e=>e.type==='damage');
  if(hp===1){assert.equal(damage.supported,0);continue}
  assert.ok(damage.supported>0);
  assert.equal(v.damage.dot||0,damage.supported);
  assert.ok(Math.abs(Object.values(v.damage).reduce((a,b)=>a+b)-damage.amount)<1e-8);
  assert.ok(v.damage.hero>(v.damage.dot||0));
 }
});
test('fast weapons keep gaining cadence above 24 and damage still adds up',()=>{
 const s=fresh();s.kit[0].w=1;s.files.G1={...s.files.G0};s.training.rate=100;
 const a=view(s).stats;s.training.rate++;const b=view(s).stats;
 assert.ok(a.shots>24&&b.shots>a.shots);assert.equal(b.hit*b.shots,b.dps);
 assert.ok(b.dps>a.dps);
});
test('calibration is rate limited, even across a save and weapon changes',()=>{
 let s=fresh();s.tuning[0]=1;
 assert.equal(advance(s,500).filter(e=>e.kind==='follow'&&e.type==='damage').length,1);
 s=load(save(s),500);
 assert.equal(advance(s,1000).filter(e=>e.kind==='follow').length,0);
 assert.equal(advance(s,1500).filter(e=>e.kind==='follow'&&e.type==='damage').length,1);
});
test('late saves with tuning, frozen damage and cards settle the same in one pass',()=>{
 const s=fresh();s.cleared=80;s.tuning.fill(6);
 s.cards={freeze:170,grenade:149};s.team={dot:5,alf:5};
 s.crew=['dot','alf'];s.slots=['freeze','grenade',null];s.play=600000;
 s.pin='kit';s.training.rate=120;
 const b=load(save(s),0);advance(s,3600000);
 for(let i=1;i<=12;i++)advance(b,i*300000);
 b.seen=s.seen;assert.deepEqual(s,b);assert.deepEqual(load(save(s),s.at),s);
 const v=view(s);assert.equal(v.patrols,4);
 assert.ok(v.damage.hero>v.damage.alf+v.damage.dot);
});
const cash=s=>100*s.coins+s.cents;
test('a trivial farm pays less, interrupted frontier crowds pay no first-clear bonus',()=>{
 const x=legacy();x.cleared=35;
 const make=()=>load(JSON.stringify(x),0,42);
 const a=make(),b=make(),c=make();
 ok(a,'farm',{stage:1});ok(b,'farm',{stage:35});
 const events=[];
 for(let t=500;t<=180000;t+=500){
  advance(a,t,true);advance(b,t,true);
  events.push(...advance(c,t,true));
  if(t%3000===0){ok(c,'farm',{stage:1});ok(c,'push')}
 }
 assert.ok(a.total>b.total);assert.equal(c.cleared,35);
 assert.ok(cash(a)<cash(b));
 assert.ok(!events.some(e=>e.type==='coins'&&e.first));
});
test('one payment per new clear, coins are a receipt and never extra money',()=>{
 const s=fresh();s.training.damage=300;
 const before=cash(s),events=advance(s,2000,true);
 const receipts=events.filter(e=>e.type==='coins');
 assert.equal(receipts.filter(e=>e.first).length,1);
 assert.equal(receipts.reduce((a,x)=>a+x.cents,0),cash(s)-before);
 assert.equal(receipts.find(e=>e.first).cents,1800);
 ok(s,'farm',{stage:1});assert.ok(!advance(s,10000,true).some(e=>e.type==='coins'&&e.first));
});
test('five minutes of open credit followed by base pay, no 130s cliff',()=>{
 const run=(t,live)=>{
  const s=load(JSON.stringify(legacy()),0);ok(s,'farm',{stage:1});
  const before=cash(s);advance(s,t,live);return cash(s)-before;
 };
 for(const t of [18000,144000,288000])assert.equal(run(t,true),2*run(t,false));
 assert.equal(run(360000,true),run(300000,false)+run(360000,false));
});
test('Critical stays valuable through and after the chance cap',()=>{
 const s=fresh();let dps=0;
 for(let n=210;n<=320;n++){
  s.training.crit=n;const st=view(s).stats;
  assert.ok(st.dps>dps);assert.ok(st.crit<=.65);
  assert.equal(st.hit*st.shots,st.dps);dps=st.dps;
 }
});
test('legacy parked progress paid once, no compensation for deliberate repeat farming',()=>{
 const x=legacy();x.farm=1;x.hold=true;x.progress=.8;
 assert.equal(load(JSON.stringify(x),0).transitionCents,0);
 x.parked={step:2,progress:.25};
 const s=load(JSON.stringify(x),0);
 assert.equal(s.transitionCents,Math.round(900*1.06**14*2.25/7));
 assert.equal(cash(load(save(s),99)),cash(s));assert.equal(s.farm,1);
});
test('pre-camera v2 honours both held and unclaimed old ranks',()=>{
 const x=fresh();x.rank=3;x.cleared=100;delete x.records;
 const s=load(JSON.stringify(x),0);
 assert.equal(s.rank,3);assert.deepEqual(s.promotions.map(p=>p.id),[4,5]);
 ok(s,'promote');ok(s,'promote');assert.equal(s.rank,5);
 assert.equal(load(save(s),100).rank,5);assert.equal(s.records.length,0);
});
test('stage photographs survive independently of promotions',()=>{
 const s=fresh();s.training.damage=2500;
 for(let t=0;t<160;t++){if(s.step===3)s.tries=2;advance(s,s.at+500,true)}
 advance(s,1000000,false);
 assert.equal(s.promotions.length,0);
 assert.equal(s.records.length,20);
 for(const r of content.ranks.slice(1)){
  if(r.stage<=s.cleared)assert.ok(s.records.some(x=>x.stage===r.stage&&x.promotion===r.id),'rank '+r.id);
  if(view(s).promotion){ok(s,'promote');ok(s,'ackPromotion',{id:r.id})}
 }
 assert.equal(load(save(s),s.at).promotions.length,0);
});
function portrait(){
 const s=fresh();s.training.damage=150;
 advance(s,30000,true);
 assert.ok(s.records.some(x=>x.stage===3));
 return s;
}
test('portrait input is bounded and copied, malformed stored looks require recovery',()=>{
 const s=portrait(),id=3;
 for(const look of [{x:'z'.repeat(3000)},Array(3),{name:Infinity},{a:'🌍'.repeat(120),b:Array(8).fill('🌍'.repeat(100))},JSON.parse('{"__proto__":1}')])
  assert.equal(act(s,'look',{id,look}).ok,false);
 const look={hat:3,dye:'#efbb33',outfit:[1,2,3]};
 ok(s,'look',{id,look});look.hat=8;
 assert.equal(view(s).records.find(r=>r.id===id).look.hat,3);
 assert.equal(act(s,'look',{id,look}).ok,false);
 const x=JSON.parse(save(s));x.records[0].look={a:'b'.repeat(4000)};
 assert.throws(()=>load(JSON.stringify(x),s.at));
});
test('rematches use original opponent, current equipment, no progress, exactly one result',()=>{
 const s=portrait();s.training.damage=500;
 const raw=save(s),r=C.rematch(s,3);
 assert.equal(r.training.damage,500);assert.equal(view(r).stage,3);
 assert.equal(r.targets[0].max,s.records.find(x=>x.id===3).hp/(1+view(r).stats.shield/100));
 assert.equal(act(r,'buy',{id:'damage'}).ok,false);assert.throws(()=>save(r));
 const events=advance(r,r.at+60000,true);
 assert.equal(events.filter(e=>e.type==='rematchOver').length,1);
 assert.ok(!events.some(e=>['coins','drop','record','stage','recruit'].includes(e.type)));
 const result=events.find(e=>e.type==='rematchOver');
 assert.equal(result.time,500);assert.equal(result.won,true);
 assert.deepEqual(advance(r,r.at+90000),[]);
 assert.equal(save(s),raw);ok(s,'bestTime',result);
 assert.equal(view(s).records.find(p=>p.id===3).best,500);
 assert.throws(()=>C.rematch(s,999));
});
test('slow rematch times out with no farm fallback or bank activity',()=>{
 const s=portrait(),r=C.rematch(s,3);r.targets[0].hp=r.targets[0].max=1e30;
 const e=advance(r,r.at+86400000).find(x=>x.type==='rematchOver');
 assert.equal(e.won,false);assert.equal(e.time,30000);assert.equal(cash(r),cash(s));
 assert.equal(r.farm,3);assert.equal(r.total,s.total);
});
test('simulation without presentation matches frame by frame progress',()=>{
 const a=fresh(),b=fresh();
 for(let t=500;t<=120000;t+=500)advance(a,t,true);
 advance(b,120000,true,true);b.seen=a.seen;assert.deepEqual(a,b);
});
test('legacy promotion film retains falls across an offline finish and reload',()=>{
 const x=legacy();x.cleared=9;
 const s=load(JSON.stringify(x),0);
 s.team={alf:1,dot:1};s.crew=['alf','dot'];s.training.damage=200;
 advance(s,40000,false);
 // Exercise a genuine pre-catalyst queue, even if a new rank has not dropped.
 delete s.luck;
 s.promotions=[{id:1,stage:10,record:10,falls:[{id:'alf',time:500},{id:'dot',time:1500}]}];
 const b=load(save(s),40000),p=view(b).promotions[0];
 assert.equal(p.id,1);assert.equal(p.record,10);
 assert.deepEqual(p.falls.map(f=>f.id),['alf','dot']);
 assert.ok(p.falls[0].time<p.falls[1].time);
 assert.ok(p.falls[1].time<b.records.find(x=>x.id===10).time);
 ok(b,'promote');ok(b,'ackPromotion',{id:1});
 assert.ok(!load(save(b),b.at).promotions.some(p=>p.id===1));
});
test('old stage 19, level 9, Epic remains intact on the first and second load',()=>{
 const old=legacy();Object.assign(old,{cleared:18,xp:3840,step:4,progress:.55});
 const s=load(JSON.stringify(old),0),v=view(s);
 assert.equal(v.stage,19);assert.equal(v.level,9);assert.equal(v.kit[0].r,3);
 assert.deepEqual(plain(s.kit),plain(old.kit));assert.equal(s.scrap,old.scrap);
 assert.equal(s.promotions[0].record,null);
 const b=load(save(s),0);assert.equal(cash(b),cash(s));
 assert.equal(cash(b)-cash(old),s.transitionCents);
});
test('a retry keeps the best photograph even after a reload and a slower replay',()=>{
 const s=portrait(),id=3,x=s.records.find(p=>p.id===id);x.time=x.best=8500;
 ok(s,'bestTime',{id,time:2500});ok(s,'bestTime',{id,time:6000});
 const p=load(save(s),0).records.find(r=>r.id===id);
 assert.equal(p.time,8500);assert.equal(p.best,2500);
});

test('kill one can drop a Legendary firearm, even at stage one',()=>{
 const s=load(null,0,8820);advance(s,1000,true);
 assert.equal(s.total,1);assert.equal(s.bag[0].r,4);assert.equal(s.bag[0].s,0);
 const power=view(s).stats.power;ok(s,'equip',{id:s.bag[0].id});
 assert.ok(view(s).stats.power>power*2);
});
test('first kill can also leave nothing, no clock pay or luck accrues before it',()=>{
 const s=fresh(),before=save(s);
 advance(s,500,true);assert.equal(s.total,0);assert.deepEqual(s.luck,JSON.parse(before).luck);
 assert.equal(cash(s),10000);advance(s,1000,true);assert.equal(s.bag.length,0);
});
test('later stages alone grant no new ranks, earned legacy ones stay on reload',()=>{
 const s=fresh();s.cleared=110;assert.equal(view(s).promotion,null);
 delete s.luck;let a=load(JSON.stringify(s),0);
 for(let i=1;i<=3;i++){assert.equal(view(a).promotion,i);ok(a,'promote');ok(a,'ackPromotion',{id:i});a=load(save(a),0)}
 a.cleared=290;assert.equal(view(load(save(a),0)).promotion,null);
});
test('seals can be banked, each breaks just once, no offline reroll',()=>{
 const s=fresh();advance(s,3600000,false);assert.ok(s.luck.found>0);
 const b=load(save(s),s.at);assert.deepEqual(b.luck,s.luck);
 for(let i=1;i<=s.luck.found;i++){ok(b,'promote');assert.equal(b.rank,i)}
 assert.equal(act(b,'promote').ok,false);
 assert.equal(b.promotions.length,s.luck.found);
});
test('a malformed luck ledger cannot silently reset',()=>{
 const s=fresh();s.luck.vial=-1;assert.throws(()=>load(JSON.stringify(s),0));
});

test('a rank asks for three things you can see, and never for luck',()=>{
 const s=fresh();s.cleared=9;s.total=499;
 assert.deepEqual(view(s).tasks.map(t=>[t.id,t.have,t.need]),[['stage',9,10],['kills',499,500],['found',0,1]]);
 assert.equal(act(s,'promote').ok,false);
 s.cleared=10;s.total=5000;s.team={alf:1};advance(s,3000,true);
 assert.equal(view(s).promotion,1);ok(s,'promote');
 assert.equal(act(s,'mutate',{rank:2,pick:0}).ok,false);
 const was=view(s).stats.dps;ok(s,'mutate',{rank:1,pick:0});assert.ok(Math.abs(view(s).stats.dps/was-1.1)<.01);
 const tough=view(s).toughness;ok(s,'mutate',{rank:1,pick:1});assert.ok(view(s).toughness>tough);
 assert.deepEqual(load(save(s),s.at),s);
});
test('fusing uses spares only, so nothing you own ever gets weaker',()=>{
 const s=fresh();s.cleared=149;const gun=s.kit[0];gun.n=40;gun.c=32;gun.l=30;
 const was=view(s).owned.damage,star=view(s).kit[0].star;
 const p=C.recipe(s,gun.id);assert.deepEqual([p.to,p.need,p.have,p.times,p.ok],[1,5,32,6,true]);
 ok(s,'fuseAll');
 // 32 spares make 6 Uncommon. One is yours, and its 5 spares make a Rare
 assert.equal(gun.c,2);assert.equal(gun.n,40);assert.equal(view(s).kit[0].star,star);
 const kinds=s.bag.filter(o=>!o.s&&o.w===0).map(o=>[o.r,o.n,o.c,o.l]).sort();
 assert.deepEqual(kinds,[[1,6,0,30],[2,1,0,30]]);assert.ok(view(s).owned.damage>was);
 assert.equal(act(s,'fuseAll').ok,false);assert.deepEqual(load(save(s),s.at),s);
 const top=s.bag.find(o=>o.r===2);top.r=4;top.traits=[0,1];top.c=10;
 assert.equal(act(s,'fuse',{id:top.id}).ok,false);s.cleared=150;ok(s,'fuse',{id:top.id});
 const red=view(s).bag.find(o=>o.r===5);assert.equal(red.name,'Scar Tissue');assert.equal(red.signs.length,2);
 const mine=s.bag.find(o=>o.r===5);mine.c=15;s.cleared=300;ok(s,'fuse',{id:mine.id});
 assert.equal(view(s).bag.find(o=>o.r===6).name,'Permanent Damage');assert.equal(C.recipe(s,s.bag.find(o=>o.r===6).id),null);
});
test('finding one again levels it up and never fills a bag',()=>{
 const s=fresh();s.training.damage=400;s.cleared=200;
 for(let t=30000;t<=3*3600000;t+=30000)advance(s,t,true);
 const all=s.kit.concat(s.bag);assert.ok(all.length>15&&all.length<=56);
 assert.equal(all.reduce((a,o)=>a+o.n,0),s.drops+4);
 const names=new Set(view(s).kit.concat(view(s).bag).map(o=>o.name));assert.equal(names.size,all.length);
});
test('every gun and piece of gear fights, saves and has a name at every rarity',()=>{
 for(const r of [4,5,6])for(let w=0;w<5;w++){
  const s=fresh();s.cleared=400;s.rank=6;s.mut={1:0,2:1,3:0,4:1,5:0,6:1};s.training.damage=300;
  s.kit=s.kit.map((o,i)=>({...o,r,w:i?0:w,l:400,traits:undefined}));delete s.files;const a=load(JSON.stringify(s),0);
  const v=view(a);assert.ok(v.kit.every(o=>o.name&&o.signs.length===r-3));
  const ev=advance(a,60000,true);assert.ok(ev.some(e=>e.type==='kill'));assert.ok(Number.isFinite(view(a).stats.dps));
  assert.deepEqual(load(save(a),a.at),a);
 }
});
test('a Mythic beats an Uber Rare beats a Legendary, by a sensible amount',()=>{
 const power=r=>{const s=fresh();s.cleared=400;s.kit=s.kit.map(o=>({...o,r,l:400}));return view(s).stats.power};
 assert.ok(power(5)/power(4)>1.3&&power(5)/power(4)<3);assert.ok(power(6)/power(5)>1.25&&power(6)/power(5)<3);
});
test('the breakthrough is a throwaway fight that a working squad wins',()=>{
 const s=fresh();s.cleared=60;s.training.damage=60;const was=save(s),b=C.breakthrough(s);
 for(let t=500;t<=30000&&!b.replay.done;t+=500)advance(b,s.at+t);
 assert.ok(b.replay.won);assert.equal(save(s),was);
});
test('ranks earned before the jobs existed are kept',()=>{
 const s=fresh();s.cleared=300;s.rank=5;delete s.mut;delete s.saved;const a=load(JSON.stringify(s),0);
 assert.equal(a.rank,5);assert.deepEqual(a.mut,{});ok(a,'mutate',{rank:5,pick:1});
});

// Exercise the page's actual save decisions without booting the renderer.
function openSaves(store){
 const src=require('node:fs').readFileSync(require.resolve('./nightshift-050-view.js'),'utf8');
 const saving=src.slice(src.indexOf('const KEY = C.key'),src.indexOf('// ---------- Sound'));
 const buttons=new Map();
 require('node:vm').runInNewContext(saving+'\nfunction start(){save()} if(begin()) start();',{
  NSCore:C,C:content,now:()=>0,modal:{close(){}},txt(){},addEventListener(){},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  open:()=>{buttons.clear();return (label,fn)=>buttons.set(label,fn)}
 });
 return buttons;
}
const {previousKey,legacyKey}=content,key=content.key;
const oldPair=()=>new Map([[previousKey,'{bad'],[legacyKey,JSON.stringify(legacy())]]);
test('recover v1 only on request, preserving both sources across reload',()=>{
 const store=oldPair(),original=new Map(store),buttons=openSaves(store);
 assert.deepEqual(store,original);
 buttons.get('Recover earlier shift')();
 assert.equal(store.get(key),save(load(original.get(legacyKey),0)));
 const recovered=new Map(store);openSaves(store);assert.deepEqual(store,recovered);
 for(const [k,v] of original)assert.equal(store.get(k),v);
});
test('a valid v2 wins and damaged v1 is never offered',()=>{
 const store=oldPair();store.set(previousKey,save(fresh()));openSaves(store);
 assert.equal(load(store.get(key),0).cleared,0);
 store.delete(key);store.set(previousKey,'bad');store.set(legacyKey,'{}');
 assert.deepEqual([...openSaves(store).keys()],['Start fresh']);assert.ok(!store.has(key));
});
test('another tab changing any save cancels pending recovery',()=>{
 for(const k of [key,previousKey,legacyKey]){
  const store=oldPair(),buttons=openSaves(store);store.set(k,save(fresh()));
  const expected=new Map(store);buttons.get('Recover earlier shift')();
  assert.deepEqual(store,expected);assert.ok(buttons.has('Use this tab instead'));
 }
});
test('live 0.06 save migrates with stable traits and original progress',()=>{
 const s=fresh();s.cleared=18;s.coins=808;s.scrap=432;
 Object.assign(s.kit[0],{r:3,l:19,u:6,lock:true});
 for(const item of s.kit)delete item.traits;
 for(const k of ['files','visual','discovered','cases'])delete s[k];
 delete s.search.pip;delete s.search.sid;
 const original=JSON.stringify(s),store=new Map([[content.key,original]]);
 openSaves(store);assert.equal(store.get(key+".kept"),original);
 const a=load(store.get(key),0);
 assert.deepEqual([a.cleared,a.coins,a.scrap,a.kit[0].u],[18,808,432,6]);
 assert.equal(a.kit[0].traits.length,2);
 assert.deepEqual(a.kit,load(original,0).kit);
});
test('older recovery selects the most recent readable save across three generations',()=>{
 const store=oldPair();store.set(content.key,'{');store.set(previousKey,save(fresh()));
 openSaves(store).get('Go back to my older save')();
 assert.equal(load(store.get(key),0).cleared,0);assert.equal(store.get(key+'.kept'),'{');
});
test('trait reroll is individual and paid once',()=>{
 const s=fresh();s.scrap=300;const o=s.kit[0];o.r=3;o.traits=[0,1];o.lock=true;
 const arg={id:o.id,index:1};
 assert.equal(act(s,'reroll',arg).ok,false);assert.equal(s.scrap,300);o.lock=false;
 const price=view(s).kit[0].reroll;
 ok(s,'reroll',arg);assert.equal(s.scrap,300-price);
 assert.equal(o.traits[0],0);assert.ok(o.traits[1]>1);
 assert.deepEqual(plain(load(save(s),0).kit),plain(s.kit));
});
test('overtime contests pay nothing and isolate combat from patrols',()=>{
 const s=fresh();assert.throws(()=>C.overtime(s,0));s.cleared=100;
 const before=save(s);
 for(let i=0;i<3;i++){
  const t=C.overtime(s,i);advance(t,32000,true);assert.ok(t.replay.done);
  assert.equal(save(s),before);
 }
 ok(s,'caseBest',{index:1,time:7000});ok(s,'caseBest',{index:1,time:12000});
 assert.equal(load(save(s),0).cases[1],7000);
});
test('each legendary signature survives time away and resuming',()=>{
 for(let w=0;w<5;w++){
  const s=fresh();s.rank=5;delete s.files;
  for(const o of s.kit){o.r=4;o.traits=[1,3]}
  s.kit[0].w=w;
  const a=load(JSON.stringify(s),0);ok(a,'start');
  advance(a,120000,true);const b=load(save(a),120000);
  advance(b,3600000,false);assert.ok(b.total>0);load(save(b),3600000);
 }
});

function veteran(n){
 const s=fresh();s.cleared=n-1;s.rank=5;s.xp=640000;
 for(const m of content.milestones)s.training[m.id]=Math.floor(.8057*n)+65;
 for(const o of s.kit)Object.assign(o,{l:n,r:4,u:10,b:8,bonus:38,traits:[0,2]});
 delete s.files;
 const b=load(JSON.stringify(s),0);
 ok(b,'push');return b;
}
test('a real 0.07 shaped save receives four new disciplines without losing investments',()=>{
 const s=fresh();delete s.cashExp;s.training={damage:180,rate:165,crit:173};
 const old=JSON.stringify(s),a=load(old,0);
 assert.deepEqual(a.training,{damage:180,rate:165,crit:173,impact:0,multi:0,spill:0,luck:0,tough:0,mend:0});
 assert.equal(a.coins,s.coins);assert.equal(save(load(save(a),0)),save(a));
 const store=new Map([[key,old],[key+'.preview070','invalid'],[key+'.preview080','invalid']]);
 openSaves(store);assert.equal(store.get(key+'.preview070'),'invalid');
 assert.deepEqual(load(store.get(key),0).training,a.training);
});
test('advanced training unlocks after the matching stage, upgrades are priced and persistent',()=>{
 for(const {id,unlock} of content.milestones.slice(3).filter(m=>m.unlock)){
  const s=fresh();s.cleared=unlock-1;s.coins=1e8;
  assert.equal(act(s,'buy',{id}).ok,false);
  s.cleared++;const q=C.quote(s,id,10);
  ok(s,'buy',{id,n:10});assert.equal(s.coins,1e8-q.cost);assert.equal(load(save(s),0).training[id],10);
 }
});
test('a mega critical requires training and the chance rolls in order',()=>{
 const s=veteran(2001);s.training.impact=24;
 assert.equal(view(s).stats.double,0);
 for(const [n,k] of [[25,'double'],[100,'triple'],[200,'purple']]){
  s.training.impact=n;assert.ok(view(s).stats[k]>0);
 }
 s.training.impact=1700;
 const ev=advance(s,119000,true);
 assert.ok(ev.some(e=>e.type==='damage'&&['double','triple','mega'].includes(e.kind)));
});
test('extra projectiles can strike distinct enemies without giving a boss free health',()=>{
 const s=fresh();s.training.multi=25;s.cleared=25;
 const targets=advance(s,500,true).filter(e=>e.type==='damage');
 assert.ok(new Set(targets.map(x=>x.target)).size>1);
 assert.equal(view(s).stats.projectiles,2);
});
test('every chapter has a new title and the chapter sequence repeats with an edition',()=>{
 assert.equal(C.chapter(100).number,1);assert.equal(C.chapter(101).number,2);
 assert.equal(new Set(Array.from({length:20},(_,i)=>C.chapter(i*100+1).name)).size,20);
});
test('enormous campaigns retain finite fights, wallets, rematches and training after refresh',()=>{
 for(const stage of [2001,4001,8000,10001,100000,950001]){
  const s=veteran(stage);
  advance(s,90000,true);const v=view(s);
  for(const val of [v.stats.hit,v.trial.stats.hit,v.stats.dps,v.goal,v.coins,v.frontier.power])assert.ok(Number.isFinite(val)&&val>0,stage+' '+val);
  assert.ok(Math.abs(v.stats.dps/(v.stats.hit*v.stats.shots)-1)<1e-12);
  assert.equal(save(load(save(s),s.at)),save(s));
  const bout=C.overtime(s,1);advance(bout,bout.at+32000,true);assert.ok(bout.replay.done);
  ok(s,'farm',{stage:1});const prev=s.total;advance(s,s.at+4000,true);assert.ok(s.total>=prev+25);
  ok(s,'push');save(load(save(s),s.at));
 }
});
test('moving to a new exponent keeps real prices and all new earnings',()=>{
 const n=Math.ceil(180*Math.LN10/Math.log(1.06))+1;
 assert.equal(C.cashBand(n-1),0);assert.equal(C.cashBand(n),90);
 const s=veteran(n);s.coins=1e181;s.training.damage+=600;
 const old=s.coins,ev=advance(s,300000,false);
 assert.equal(s.cashExp,90);assert.ok(s.coins*1e90>old);
 assert.ok(ev[0].cents>0);assert.equal(ev[0].unit,90);
 const before=s.coins,q=C.quote(s,'rate',10);ok(s,'buy',{id:'rate',n:10});
 assert.ok(Math.abs((before-s.coins)/q.cost-1)<1e-5);
 assert.equal(load(save(s),s.at).cashExp,90);
});

test('he works six hours by himself, and every rank makes the shift longer',()=>{
 const hours=[6,7,8,9,10,12].map((h,rank)=>{
  const s=fresh();s.rank=rank;s.grandfather=rank;
  const [report]=advance(s,3*86400000,false);
  assert.ok(report.full);assert.equal(view(s).at,3*86400000);
  return report.elapsed/3600000;
 });
 assert.deepEqual(hours,[6,7,8,9,10,12]);
 const s=fresh();assert.equal(advance(s,3600000,false)[0].full,false);
});
test('any wave can beat you, freezing stops it, and nothing is lost',()=>{
 const weak=(step)=>{const s=load(null,0,3);s.cleared=60;s.farm=0;s.casting=false;
  s.step=step;s.targets=Array.from({length:step<3?8:1},(_,i)=>({id:900+i,hp:1e12,max:1e12,boss:false,big:step===3}));return s};
 for(const step of [0,1,2,3]){
  const a=weak(step),cash=a.coins;let lost;
  for(let t=500;t<=240000&&!lost;t+=500)lost=advance(a,t).find(e=>e.type==='failed');
  assert.ok(lost,'wave '+step);assert.equal(lost.step,step);assert.ok(lost.need>1);assert.equal(view(a).health,1);
  assert.ok(a.coins>=cash);assert.equal(a.cleared,60);assert.equal(view(a).block.step,step);assert.deepEqual(load(save(a),a.at),a);
 }
 const cold=weak(0);cold.effects.freeze=1e9;for(let t=500;t<=30000;t+=500)advance(cold,t);assert.equal(cold.health,1);
});
test('recovery works between waves, and health makes you last longer',()=>{
 const a=load(null,0,3);a.cleared=60;a.health=.4;a.targets=a.targets.slice(0,1);a.targets[0].hp=1e-9;
 advance(a,500);assert.equal(a.step,1);assert.ok(Math.abs(a.health-.64)<1e-9);
 const b=load(null,0,3);b.cleared=60;b.training.mend=200;b.health=.4;b.targets=b.targets.slice(0,1);b.targets[0].hp=1e-9;advance(b,500);assert.ok(Math.abs(b.health-.76)<1e-9);
 const time=tough=>{const s=load(null,0,3);s.cleared=60;s.training.tough=tough;s.casting=false;s.step=3;s.targets=[{id:9,hp:1e15,max:1e15,boss:false,big:true}];
  for(let t=500;;t+=500)if(advance(s,t).some(e=>e.type==='failed'))return t};
 assert.ok(time(100)>1.8*time(0));
});
test('an unattended squad never keeps dying on the stage it was sent back to',()=>{
 for(const seed of [1,2,3]){
  const s=load(null,0,seed);let farm=0;
  for(let t=30000;t<=4*3600000;t+=30000){
   if(t<3600000){act(s,'best',{},t);for(const id of ['damage','rate','crit','tough','mend'])act(s,'buy',{id})}
   farm+=advance(s,t,true).filter(e=>e.type==='failed'&&!e.first).length;
  }
  assert.ok(farm===0,'seed '+seed+' '+farm);
 }
});
test('a save from before there was health keeps its strength',()=>{
 const s=fresh();s.cleared=80;s.training={...s.training,damage:60,rate:55,crit:58};delete s.training.tough;delete s.health;delete s.stand;
 const a=load(JSON.stringify(s),0);assert.equal(a.training.tough,55);assert.equal(a.health,1);
});

'use strict';
// node --test nightshift-050-test.js
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./nightshift-050-core.js');
const {load,save,advance,act,view,content}=C;
const fresh=()=>load(null,0,32);
const ok=(s,name,d,t)=>{const r=act(s,name,d,t);assert.ok(r.ok,name+' '+r.reason);return r.events};
function legacy(){
 const s=fresh();
 const {at,kit,bag,seq,best,ready,boost,seed,step,progress,farm,total,drops,eggs}=s;
 Object.assign(kit[0],{w:2,r:3,l:12,u:5,b:11,lock:true});
 return {v:1,at,kit,bag,seq,best,ready,boost,seed,step,progress,farm,total,drops,eggs,
  xp:2160,parts:2,coins:1134,cents:81,scrap:98,cleared:14,started:true,auto:true,cert:[2]};
}
test('real examples, snapshot isolation and browser global',()=>{
 const vm=require('node:vm'),ctx={};
 vm.runInNewContext(require('node:fs').readFileSync(require.resolve('./nightshift-050-core.js'),'utf8'),ctx);
 assert.equal(ctx.NSCore.content.recruits.length,6);
 const e=C.examples();assert.equal(e.brandNew.stage,1);assert.equal(e.tenMinutes.play,600000);assert.equal(e.converted.stage,15);
 const s=fresh(),before=save(s);view(s).targets[0].hp=0;assert.equal(save(s),before);
});
test('Andrew-shaped v1, including upgrades, pennies, certificate, no income on read',()=>{
 const x=legacy(),s=load(JSON.stringify(x),5000),v=view(s);
 assert.equal(v.level,7);assert.equal(v.stage,15);assert.equal(v.kit[0].level,17);
 for(const key of ['coins','cents','xp','parts','kit','scrap','cert','at','bag','total'])assert.deepEqual(s[key],x[key]);
 assert.equal(v.promotion,1);ok(s,'promote');assert.equal(view(s).promotion,null);
 const events=advance(s,180000);assert.ok(events[0].recruits.includes('alf'));
 assert.ok(advance(s,189000).some(e=>e.type==='firstDoubleAct'));
 assert.deepEqual(load(save(s),200000),s);
});
test('corrupt data is never treated as a fresh start',()=>{
 for(const text of ['','{}','junk','null',JSON.stringify({...legacy(),kit:[]}),JSON.stringify({...fresh(),targets:[]})])assert.throws(()=>load(text,4));
});
test('a v1 stage in progress restarts in its new shape and loses nothing earned',()=>{
 const x=legacy();Object.assign(x,{progress:148/149,step:5,total:148,parked:{step:4,progress:.42}});
 const s=load(JSON.stringify(x),0);
 for(const k of ['coins','cents','xp','scrap','total','cleared','kit'])assert.deepEqual(s[k],x[k]);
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
 s.bag=[5,6,7].map(id=>({...s.kit[0],id,r:2}));s.seq=7;
 ok(s,'keep',{id:5});assert.equal(act(s,'scrap',{ids:[5,6]}).ok,false);
 assert.equal(s.bag.length,3);ok(s,'scrap',{ids:[6,6,7]});assert.equal(s.scrap,20);
 ok(s,'equip',{id:5});ok(s,'buy',{id:5});assert.equal(view(s).kit[0].level,2);
 const before=save(s);ok(s,'trial',{w:0,wave:5});ok(s,'trial',{w:0,wave:5});
 assert.deepEqual(s.cert,[0]);assert.equal(s.best,5);
 assert.deepEqual({...s,best:0,cert:[]},JSON.parse(before));
});
test('real choices survive offline, combat presentation deferred once',()=>{
 const s=fresh();ok(s,'auto',{on:false});advance(s,155000);
 assert.equal(s.casting,false);assert.equal(s.team.alf>0,true);assert.deepEqual(s.seen,[]);
 ok(s,'pin',{id:'kit'});advance(s,169000);const partial=s.search.kit;
 ok(s,'pin',{id:'dot'});advance(s,179000);assert.equal(s.search.kit,partial);
 const events=ok(s,'cast',{id:'grenade'});
 assert.ok(events.some(e=>e.type==='firstDoubleAct'));
 assert.equal(act(s,'cast',{id:'grenade'}).ok,false);
 assert.ok(!ok(s,'cast',{id:'grenade'},187000).some(e=>e.type==='firstDoubleAct'));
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
 const x=legacy();x.cleared=30;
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
test('full bag and auto-scrap do not eat locked equipment',()=>{
 const x=legacy();
 for(let i=0;i<80;i++)x.bag.push({...x.kit[0],id:++x.seq,lock:i<60,r:0,l:1});
 const s=load(JSON.stringify(x),0);advance(s,3600000);
 assert.equal(s.bag.length,80);
 for(const o of x.bag.slice(0,60))assert.ok(s.bag.some(g=>g.id===o.id&&g.lock));
 assert.equal(s.auto,true);assert.ok(s.drops>0);assert.deepEqual(load(save(s),s.at),s);
});
test('12 hours banked once, no backlog, searches and first reveals retained',()=>{
 const s=fresh(),day=86400000;
 const [report]=advance(s,day);
 assert.equal(report.elapsed,day/2);assert.equal(s.play,day/2);
 assert.deepEqual(report.recruits,['alf','dot','kit','mo']);
 assert.equal(s.seen.length,0);assert.ok(s.firstAct>=150000&&s.firstAct<170000);
 const b=load(save(s),day);assert.deepEqual(advance(b,day),[]);
 assert.ok(advance(b,day+16000).some(e=>e.type==='firstDoubleAct'));
 assert.equal(b.play,day/2+16000);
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
 assert.equal(lost.stage,61);assert.ok(lost.left>.9);assert.equal(a.farm,60);assert.ok(a.coins>=cash);
 assert.equal(view(a).block.stage,61);assert.deepEqual(load(save(a),a.at),a);
 for(let t=31500;t<=40000;t+=500)advance(a,t);assert.equal(a.farm,60);
 a.training.damage=30;advance(a,42000);assert.equal(a.farm,0);assert.equal(view(a).stage,61);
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
 assert.equal(v.stage,81);assert.equal(v.step,0);assert.equal(v.scrap,42647);assert.equal(v.coins,82735);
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
 assert.equal(view(s).stats.follow,0);s.kit[0].w=1;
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
 const s=fresh();s.kit[0].w=1;s.training.rate=100;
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

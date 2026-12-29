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
test('last kill of v1 patrol and parked farm credit exactly once',()=>{
 const x=legacy();x.progress=148/149;x.step=5;x.total=148;
 const s=load(JSON.stringify(x),0);
 assert.equal(s.legacy.m,149);
 ok(s,'farm',{stage:10});ok(s,'push');
 assert.equal(s.progress,x.progress);
 const round=load(save(s),0);ok(round,"auto",{on:false});
 for(let i=1;i<=20&&round.step===5;i++)advance(round,i*500);
 assert.equal(round.step,6);assert.equal(round.total,149);
 assert.equal(round.coins*100+round.cents,113481+2900-Math.floor(2900*148/149));
 assert.deepEqual(advance(round,round.at),[]);
});
test('clock rollback, save reload, irregular updates and offline Auto agree',()=>{
 const a=fresh(),b=fresh();let c=fresh();
 for(let t=137;t<900000;t+=137)advance(a,t);
 for(let t=13579;t<900000;t+=13579){advance(c,t);c=load(save(c),t)}
 advance(a,900000);advance(c,900000);const off=advance(b,900000);
 assert.equal(off.length,1);assert.equal(off[0].kills,b.total);
 assert.deepEqual(a,c);b.seen=a.seen;assert.deepEqual(a,b);
 const raw=save(b);advance(b,12);assert.equal(save(b),raw);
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
 assert.equal(s.seen.length,0);assert.equal(s.firstAct,153000);
 const b=load(save(s),day);assert.deepEqual(advance(b,day),[]);
 assert.ok(advance(b,day+16000).some(e=>e.type==='firstDoubleAct'));
 assert.equal(b.play,day/2+16000);
});
test('a partial farm parked on v1 resumes on the same kill after a v2 reload',()=>{
 const x=legacy();Object.assign(x,{farm:5,hold:true,parked:{step:4,progress:.42}});
 const s=load(save(load(JSON.stringify(x),0)),0);
 ok(s,'push');assert.equal(s.progress,.42);assert.equal(s.step,4);
 assert.equal(s.legacy.m,149);assert.equal(s.legacy.len,7);
 assert.equal(s.coins,x.coins);assert.equal(s.total,x.total);
});
test('all 100 legacy stages can finish their last patrol',()=>{
 for(let n=1;n<=100;n++){
  const x=legacy();x.cleared=n-1;
  const time=n<=10?[0,12,25,46,68,100,135,185,210,265,315][n]:n<=20?360+(n-10)*345:n<=30?13800:n<=50?28800:n<=75?45500:68500;
  x.step=Math.ceil(time/300)-1;x.progress=.99999999;
  const s=load(JSON.stringify(x),0);
  advance(s,3000);assert.equal(s.cleared,n,'old stage '+n);save(s);
 }
});

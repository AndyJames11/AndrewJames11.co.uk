// Night Shift 0.04.1. The art and the bridge (NS) come from art-kit.js, which every Corpse Control release rebuilds.
'use strict';
(()=>{
// shift.js
const el=id=>document.getElementById(id),fmt=n=>Math.floor(n).toLocaleString('en-GB'),txt=(id,s)=>{const node=el(id);if(node.textContent!==s)node.textContent=s};
const tier=['Common','Uncommon','Rare','Epic','Legendary'],tones=['#98accb','#88ea8a','#57caff','#c895ff','#ffbc48'];
// name, base silhouette for hand placement/skin, cadence, mag, strength, description, legendary
const weapons=[
 ['Staple Diet',0,4,14,1,'Stapler • Every fourth shot pins a target.','Overdue','Pinned targets take triple damage.'],
 ['Switchboard',1,12,44,1.04,'Machine pistol • Every sixth shot arcs to a neighbour.','Wrong Number','Every third shot arcs to two neighbours.'],
 ['Bell Ringer',5,1.65,9,1.07,'Scattergun • Five pellets per shell.','Last Orders','Ten pellets per shell.'],
 ['Long Weekend',8,.98,6,1.1,'Long rifle • Pierces two targets.','Annual Leave','Pierces the whole line with double headshot damage.'],
 ['Parcel Post',4,1.6,8,1.08,'Launcher • Splash damage on impact.','Special Delivery','Double blast radius and full blast damage.']
];
const slots=['Weapon','Helmet','Chest','Gloves'],gear=['','Hard Hat','Work Vest','Gauntlets'],leg=['','Thinking Cap','High Vis','Helping Hands'],trait=['','Double protection','Double protection','Double attack speed bonus'];
const accents=['#ffd455','#47efdd','#ff8169','#cc9cff','#88ee69'];
const now=()=>Date.now(), modal=el('modal'),outfit=NS.look(),paints=NS.paint();
const fresh=()=>({v:1,at:now(),seed:Math.floor(Math.random()*4294967295),step:0,cert:[],seq:4,coins:100,scrap:4,cleared:0,farm:0,xp:0,total:0,best:0,rare:false,auto:false,bag:[],kit:slots.map((_,i)=>({id:i+1,s:i,w:0,l:1,r:0,u:0,b:0})),boost:0,ready:0,sound:false,eggs:[],drops:0});
const incidents=['The moon has filed a complaint.','Management has noticed you.','An unauthorised tea break.'];
function validSave(x){
 const int=(v,max=1e14)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 const gearOK=o=>o&&int(o.id)&&int(o.s,3)&&int(o.w,4)&&int(o.r,4)&&int(o.b,12)&&int(o.u,10)&&int(o.l,100)&&o.l>0;
 return x?.v===1&&int(x.cents??0,99)&&int(x.parts??0,99)&&['at','seq','coins','xp','scrap','best','total','drops','seed','boost','ready'].every(k=>int(x[k]))&&int(x.cleared,100)&&int(x.farm,x.cleared)&&Number.isFinite(x.progress)&&x.progress>=0&&x.progress<1&&int(x.step??0,250)&&(!x.parked||(int(x.parked.step,250)&&Number.isFinite(x.parked.progress)&&x.parked.progress>=0&&x.parked.progress<1))&&Array.isArray(x.kit)&&x.kit.length===4&&x.kit.every((o,i)=>gearOK(o)&&o.s===i)&&Array.isArray(x.bag)&&x.bag.length<=80&&x.bag.every(gearOK)&&Array.isArray(x.eggs)
}
const saved=NS.load();
if((saved!==null&&!validSave(saved))||saved===null&&typeof window!=='undefined'&&(()=>{try{return Object.hasOwn(window.localStorage,'corpsecontrol.nightshift.v1')}catch{return false}})()){
 txt('save','Save paused • Keep this copy for recovery');
 modal.textContent='This Night Shift save needs checking. Nothing has been overwritten. Please keep this copy and report the issue.';modal.showModal();return
}
const d=saved||fresh();
d.step=d.step??0;
d.eggs=d.eggs.filter(s=>incidents.includes(s));
// Saves from before 0.04: farming the last clear was automatic, anything lower was a choice
d.hold=typeof d.hold==='boolean'?d.hold:d.farm>0&&d.farm<d.cleared;
d.cert=Array.isArray(d.cert)?d.cert.filter(k=>Number.isInteger(k)&&k>=0&&k<5):[];

let run=null,quiet=false,lastMessage=0,ctx,stale=false,stamp=saved?.rev;
const level=()=>1+Math.floor(Math.sqrt(d.xp/60)),stageNo=()=>d.farm||Math.min(100,d.cleared+1);
const name=o=>o.r===4?(o.s?leg[o.s]:weapons[o.w][6]):o.s?gear[o.s]:weapons[o.w][0];
function rand(){d.seed=(Math.imul(d.seed,1664525)+1013904223)>>>0;return d.seed/4294967296}
function note(msg){if(!quiet){lastMessage=now();txt('log',msg)}}
function beep(f=440,len=.09){
 if(!d.sound||!ctx||quiet)return;
 const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
 osc.type='triangle';osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*.4,t+len);
 gain.gain.setValueAtTime(.07,t);gain.gain.exponentialRampToValueAtTime(.001,t+len);osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+len)
}
function save(){
 if(stale)return;
 if(NS.load()?.rev!==stamp){stale=true;txt('save','Changed in another tab • Reload before playing');return}
 d.rev=now()+Math.random();if(NS.save(d)){stamp=d.rev;txt('save','Saved on this device')}else txt('save','Save unavailable • Session only')
}
addEventListener('storage',e=>{if(e.key==='corpsecontrol.nightshift.v1'&&NS.load()?.rev!==stamp){stale=true;txt('save','Changed elsewhere • Reload this tab');if(run)pauseGame()}});
function val(o){
 const mod=(1+o.r*.18)*(1+.1*o.u)*(1+o.b/100);
 return o.s?Math.round((5+o.l*.36)*mod*(o.r===4?2:1)*10)/10:Math.round(48*1.045**(o.l-1)*weapons[o.w][4]*mod)
}
// Each kind of stage walks in its own way (see walkIn) and suits the weapon with the same index
const types=['Runners','Single file','Crowd','Boss','Groups'];
const foes=['runners','zombies in single file','crowds','bosses','groups'];
const formation=n=>n%10===0?3:[0,1,2,4][(n-1)%4];
const matched=(o,n)=>o.w===formation(n);
// Upgrades, rarity and level make a weapon fire faster, and each shot carries the rest of its damage.
// Damage per second comes from val() alone, so this never changes the balance.
const quick=o=>1+.04*o.u+.06*o.r+.004*(o.l-1),MAX_SHOTS=20;
// The one level players see. Upgrades simply add to it.
const shownLevel=o=>o.l+o.u;
function stats(k=d.kit,n=stageNo()){
 const rate=val(k[3]),shield=Math.round((val(k[1])+val(k[2]))*10)/10,dps=Math.round(val(k[0])*(1+rate/100)*(1+.018*Math.min(100,level()-1))*(k[0].r===4?1.25:1));
 const factor=matched(k[0],n)?(k[0].r===4?1.85:1.5):1;
 const shots=Math.min(MAX_SHOTS,weapons[k[0].w][2]*quick(k[0])*(1+rate/100));
 return {dps,rate,shield,factor,shots,hit:dps/shots,power:Math.round(dps*(1+shield/100)*factor)}
}
const goal=n=>Math.round(39*1.071**(n-1)*(n%10?1:1.2)),count=n=>Math.max(n%10?8+n%5:12,Math.ceil(load(n)/packs(n)/2));
const salvage=o=>2+o.r*3+o.u+Math.ceil((o.l-1)/3), cost=o=>[Math.ceil((35+o.l*9)*(o.u+1)),2+o.u*2];
// Patrols pay even on stages lasting several hours. Formation affects both clearing and income.
function load(n){
 if(n<=10)return [0,12,25,46,68,100,135,185,210,265,315][n];
 return n<=20?360+(n-10)*345:n<=30?13800:n<=50?28800:n<=75?45500:68500
}
const packs=n=>Math.ceil(load(n)/300);
const speed=(n,p)=>Math.min(4,Math.pow(p/goal(n),.34));
const eta=(n,p)=>load(n)/speed(n,p);
function drop(n,boss){
 let s=rand()<.42?0:1+Math.floor(rand()*3),chance=rand();
 let r=chance<.009?4:chance<.055?3:chance<.21?2:chance<.54?1:0;
 if(!d.drops){r=1;s=0}
 if(boss){s=0;r=Math.max(r,n%30===0?4:2)}
 if(r>=2)d.rare=true;
 let o={id:++d.seq,s,w:d.drops?Math.floor(rand()*5):1,l:n,r,u:0,b:1+Math.floor(rand()*12)};
 d.drops++;
 if(!r&&d.auto){d.scrap+=salvage(o);return}
 d.bag.unshift(o);
 if(d.bag.length>80){
 let weakest=d.bag.filter(x=>!x.lock).sort((a,b)=>a.r-b.r||val(a)-val(b))[0];
 d.scrap+=salvage(weakest);d.bag.splice(d.bag.indexOf(weakest),1);if(weakest===o)return
 }
 note('Found  ·  '+tier[r]+' '+name(o));beep(r>1?1120:760,.23)
}
// One clock for live and offline play. Integrate until the next stage or boost boundary.
let dirty=true,report=null;
// Cumulative shares avoid rounding drift. Keep existing whole-number balances for the shop.
const money=()=>100*d.coins+d.cents,experience=()=>100*d.xp+d.parts;
const decimal=q=>fmt(Math.floor(q/100))+'.'+String(q%100).padStart(2,'0');
let lastVictim=null,falling=[],lastPaid=-1;
function credit(n,step,from,to,show){
 const m=count(n),first=step+1===packs(n)&&n>d.cleared;
 const share=q=>Math.floor(q*100*to/m)-Math.floor(q*100*from/m);
 const cash=share(Math.round((8+1.4*n)*(first?2:1))),xp=share(10+n),was=level();
 d.total+=to-from;
 d.cents+=cash;d.coins+=Math.floor(d.cents/100);d.cents%=100;
 d.parts+=xp;d.xp+=Math.floor(d.parts/100);d.parts%=100;
 if(show&&lastVictim&&!run&&!modal.open&&!document.hidden){
   falling.push({...lastVictim,t:performance.now()/1000,cash,xp});
   if(falling.length>4)falling.shift();
   lastVictim=null;
 }
 if(level()!==was){dirty=true;if(show)note('Level '+level()+(was<=100?'  •  +1.8% base damage':'  •  Promotion!'))}
}
// 0.02 only paid on patrol completion. Settle any partial patrol once, even if parked.
if(d.cents===undefined){
 d.cents=d.parts=0;
 const settle=(n,r)=>credit(n,r.step,0,Math.floor((r.progress||0)*count(n)),false);
 settle(stageNo(),d);
 if(d.parked)settle(d.cleared+1,d.parked)
}
d.parts??=0;
// Pushing is the default. A stage that is too hard drops back to farming only until the kit is strong enough.
// d.hold means the player chose to farm, so leave them there.
function readyToPush(){return d.farm>0&&!d.hold&&d.cleared<100&&stats(d.kit,d.cleared+1).power>=goal(d.cleared+1)}
function push(){
 d.farm=0;d.hold=false;d.progress=d.parked?.progress||0;d.step=d.parked?.step||0;delete d.parked;
 dirty=true;note('Strong enough • Pushing stage '+stageNo())
}
function advance(end){
 if(stale||!d.started||end<=d.at)return;
 let startAt=d.at,time=d.at,limit=Math.min(end,time+43200000),away=end-time>60000;
 quiet=away;
 const before=[money(),d.scrap,experience(),d.total,d.drops,d.cleared];
 while(time<limit){
 if(readyToPush())push();
 const n=stageNo(),p=stats().power*(d.boost>time?1.6:1);
 if(!d.farm&&p<goal(n)&&d.cleared>0&&!d.progress&&!d.step){d.farm=d.cleared;note('Too strong for you • Farming until you can push');dirty=true;continue}
 const seconds=eta(n,p)/packs(n),m=count(n),k=Math.min(m-1,Math.floor(d.progress*m+1e-9));
 const left=((k+1)/m-d.progress)*seconds*1000;
 const span=Math.min(limit-time,d.boost>time?d.boost-time:Infinity,left);
 time+=span;
 if(span<left-.001){d.progress+=span/(seconds*1000);continue}
 credit(n,d.step,k,k+1,!away);
 if(k+1<m){d.progress=(k+1)/m;continue}
 d.progress=0;
 const done=++d.step>=packs(n),first=done&&n>d.cleared;
 if(done){d.step=0;d.cleared=Math.max(n,d.cleared)}
 d.scrap++;
 if(first||rand()<(n<10?.24:.14))drop(n,first&&n%10===0);
 if(n===100&&first){d.farm=100;note('Stage 100 cleared • Resignation declined')}
 dirty=true
 }
 d.at=end;quiet=false;
 if(away){report=[Math.round((limit-startAt)/60000),...[money(),d.scrap,experience(),d.total,d.drops,d.cleared].map((x,i)=>x-before[i])];dirty=true}
}
// Damage numbers are always for the stage being fought, bonus included, so they match the zombies on screen
const onStage=s=>({...s,dps:Math.round(s.dps*s.factor),hit:s.hit*s.factor});
const extra=o=>o.r===4?85:50;
// Custom art uses Survival's skin palettes and the original hand rig.
const original=fittedGun;
fittedGun=function(g){if(g.ns===undefined)return original(g);drawTool(g.ns,g.paint)};
function tool(o){
 let id=weapons[o.w][1];return {...NS.gun(id,{paint:paints[id]}),ns:o.w,length:[64,72,86,104,78][o.w],reload:1.3}
}
function drawTool(i,key){
 const f=finishes.find(k=>k.key===key),m=f?.palette?.[0]||'#8491ae',h=f?.palette?.[1]||'#d5e7f3',a=accents[i];
 const box=(x,y,w,z,b,r=3)=>rect(x,y,w,z,b,INK,3,r);
 finishOn({paint:key},f,()=>{
 box(-5,0,12,20,'#424861');box(-12,-10,44,18,m);rect(-9,-7,36,4,h);
 if(i===0){box(29,-10,16,19,a);box(16,-3,30,6,INK);box(-8,-15,39,8,a)}
 if(i===1){box(28,-6,25,12,m);box(15,5,11,17,a);box(4,-16,16,7,INK);for(let j=0;j<3;j++)seg(5+j*7,-6,2+j*7,3,a,3)}
 if(i===2){box(-25,-5,20,12,m);box(25,-9,42,15,m);box(35,0,18,10,a);box(58,-11,9,19,a)}
 if(i===3){box(-32,-7,24,15,m);box(30,-4,55,7,h);box(0,-20,37,10,INK);box(29,-22,9,14,a);box(78,-6,7,11,a)}
 if(i===4){box(15,-14,40,26,m);box(48,-17,11,32,a);dot(16,4,13,a,INK,3);rect(10,1,12,5,INK)}
 })
}
function icon(o){
 let cv=document.createElement('canvas'),old=c;c=setup(cv,130,64,2);
 local(o.s?65:[44,43,48,34,42][o.w],31,1.05,-.12,()=>{
 let a=tones[o.r];
 if(!o.s)drawTool(o.w,paints[weapons[o.w][1]]);
 if(o.s===1){path('M-26 6Q-27 -21 -3 -21Q21 -22 22 4L32 10L32 15H-25Z',a,INK,4);path('M-11 -20L-5 -23L1 -22L4 3H-6Z','#ffffff80');seg(-25,6,23,6,INK,4);rect(-19,10,36,9,'#50597a',INK,3,4)}
 if(o.s===2){path('M-23 -18L-10 -23Q0 0 10 -23L23 -18L19 -5L25 20H-25L-19 -5Z',a,INK,4);rect(-20,3,40,13,'#344766',INK,3,2);seg(0,3,0,16,INK,3);seg(-13,-6,13,-6,'#fff8',4)}
 if(o.s===3)for(let x of [-23,4]){rect(x,-18,23,30,a,INK,4,7);rect(x+14,-9,11,18,a,INK,3,5);rect(x,8,21,11,'#545e82',INK,4,2);seg(x+6,-11,x+13,-11,'#fff9',3)}
 });c=old;return cv
}
function button(parent,s,fn,cls=''){
 let b=document.createElement('button');b.textContent=s;b.className=cls;b.onclick=fn;parent.append(b);return b
}
function close(){picked=null;modal.close();if(run)held=false}
function open(title,content,wide=false){
 modal.className=wide?'wide':'';modal.innerHTML='<h2>'+title+'</h2>'+content+'<div class="row" id="actions"></div>';
 button(modal,'×',()=>{if(run)resume();else close()},'close').ariaLabel='Close';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
 return (s,fn,cls)=>button(el('actions'),s,fn,cls)
}
function card(parent,o,bag=false){
 if(!o){const e=document.createElement('div');e.className='empty';e.textContent='·';parent.append(e);return}
 let b=button(parent,'',()=>detail(o,bag),'item');b.style.setProperty('--tone',tones[o.r]);
 b.append(icon(o));let label=document.createElement('span');label.textContent=name(o);b.append(label);
 let s=document.createElement('small');s.textContent=(o.lock?'Lock · ':'')+'Lv '+shownLevel(o)+(val(o)>val(d.kit[o.s])?' ▲':'');b.append(s);b.title=tier[o.r]+' '+slots[o.s]
}
function change(fn){advance(now());fn();dirty=true;save();update()}
let filter=-1;
const target=()=>d.farm&&d.cleared<100?d.cleared+1:stageNo();
function suggestion(){
 const n=target(),kit=[...d.kit];
 for(const o of d.bag){
  if(o.lock||d.kit[o.s].lock)continue;
  const k=kit.slice();k[o.s]=o;
  if(stats(k,n).power>stats(kit,n).power)kit[o.s]=o
 }
 return kit
}
function equipBest(){
 const k=suggestion(),before=stats(d.kit,target()).power,after=stats(k,target()).power;
 const swaps=k.map((o,i)=>o===d.kit[i]?'':'<p>'+slots[i]+' · '+name(d.kit[i])+' → <b>'+name(o)+'</b>'+(d.kit[i].r===4?' (replaces Legendary)':'')+'</p>').join('');
 const a=open('Equip best','<small>'+types[formation(target())]+' • Stage '+target()+'</small><div class="info">Shift power <b>'+before+' to '+after+'</b></div>'+swaps+'<p>Locked items stay put. Replaced gear returns to your inventory.</p>');
 a('Cancel',close);
 if(after>before)a('Equip best',()=>{change(()=>{
 if(k.some((o,i)=>d.kit[i]!==o&&!d.bag.includes(o)))return;
 for(let i=0;i<4;i++)if(k[i]!==d.kit[i]){d.bag[d.bag.indexOf(k[i])]=d.kit[i];d.kit[i]=k[i]}
 beep(820);note('Shift power • '+stats().power)
 });close()},'green')
}
function certificates(){
 const a=open('Weapons certification','<small>GDS • Field assessment</small><p>Clear wave 5 in Testing Grounds with each weapon family. Any rarity counts. These stamps are just for show.</p>'+weapons.map((w,i)=>'<div class="info">'+w[0]+' <b style="float:right">'+(d.cert.includes(i)?'CERTIFIED':'Pending')+'</b></div>').join(''));
 a('Done',close)
}
function duration(t){return t<60?Math.ceil(t)+'s':t<3600?Math.ceil(t/60)+'m':(t/3600).toFixed(1)+'h'}
el('cert').onclick=certificates;el('best').onclick=equipBest;
for(let id of ['route','all','test'])el('m'+id).onclick=()=>el(id).click();
el('mkit').onclick=()=>el('kit').scrollIntoView({block:'center'});
// The items being picked for scrap, or null when a tap should open the item
let picked=null;
const shown=()=>d.bag.filter(o=>filter<0||filter===o.s),plural=(n,w)=>n+' '+w+(n===1?'':'s');
function inventory(){
 let act=open(picked?'Scrap several':'Inventory','<div class="row"><select id="filter"><option value="-1">All gear</option>'+slots.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select><span>'+d.bag.length+' / 80</span></div><p>'+(picked?'Tap everything you want to scrap. Items marked Keep safe can’t be picked.':'Newest first. At capacity, the lowest rarity unlocked item with the weakest stat becomes scrap. Keep safe protects a find.')+'</p><div id="bag" class="cards"></div>',true);
 el('filter').value=filter;el('filter').onchange=e=>{filter=+e.target.value;inventory()};
 const items=shown();if(!items.length)txt('bag','No finds yet.');
 if(picked)return picking(act,items);
 items.forEach(o=>card(el('bag'),o,true));
 act('Select multiple',()=>{picked=new Set();inventory()}).disabled=!items.some(o=>!o.lock);
 if(d.rare)act('Auto-scrap common · '+(d.auto?'On':'Off'),()=>{change(()=>d.auto=!d.auto);inventory()});
 else act('Auto-scrap unlocks at Rare',()=>{}).disabled=true;
 act('Done',close,'green')
}
function picking(act,items){
 const free=items.filter(o=>!o.lock),tiles=new Map();
 act('Cancel',()=>{picked=null;inventory()});
 const all=act('',()=>{const on=!free.every(o=>picked.has(o));for(const o of free)on?picked.add(o):picked.delete(o);show()});
 const go=act('',()=>confirmScrap(),'gold');
 for(const o of items){
 card(el('bag'),o,true);const tile=el('bag').lastElementChild;tiles.set(o,tile);tile.disabled=!!o.lock;
 tile.onclick=()=>{picked.has(o)?picked.delete(o):picked.add(o);show()}
 }
 const show=()=>{
 for(const [o,tile] of tiles){tile.classList.toggle('picked',picked.has(o));tile.ariaPressed=picked.has(o)}
 all.textContent=free.length&&free.every(o=>picked.has(o))?'Clear all':'Select all';all.disabled=!free.length;
 go.textContent=picked.size?'Scrap '+picked.size+' • Get '+worth():'Scrap';go.disabled=!picked.size
 };show()
}
const worth=()=>[...picked].reduce((sum,o)=>sum+salvage(o),0);
function confirmScrap(){
 const list=[...picked],good=list.filter(o=>o.r>=3).length,better=list.filter(o=>val(o)>val(d.kit[o.s])).length;
 const warn=[good?plural(good,'Epic or Legendary item'):'',better?plural(better,'item')+' stronger than what you have on':''].filter(Boolean).join(' and ');
 const yes=open('Scrap '+plural(list.length,'item')+'?','<p>You get <b>'+worth()+' scrap</b>. '+(list.length===1?'It':'They')+' will be gone for good.</p>'+(warn?'<div class="info">This includes <b>'+warn+'</b>.</div>':''));
 yes('Go back',inventory);
 yes('Scrap '+list.length,()=>{change(()=>{
 const gone=new Set(list.filter(o=>d.bag.includes(o)&&!o.lock));
 for(const o of gone)d.scrap+=salvage(o);
 d.bag=d.bag.filter(o=>!gone.has(o));beep(700)
 });picked=null;inventory()},'gold')
}
const perShot=s=>s.hit<20?s.hit.toFixed(1):fmt(Math.round(s.hit)),shotLine=s=>'On this stage <b>'+onStage(s).dps+'</b> damage / sec<br><b>'+perShot(onStage(s))+'</b> per shot × <b>'+s.shots.toFixed(1)+'</b> shots / sec';
function detail(o,bag=false){
 let eq=d.kit[o.s]===o,k=[...d.kit];k[o.s]=o;
 let [coins,parts]=cost(o),w=weapons[o.w],v=val(o),a=stats().power,b=stats(k).power;
 const act=open(name(o),'<div class="hero info" id="hero"><div><small style="color:'+tones[o.r]+'">'+tier[o.r]+' '+slots[o.s]+' • Lv '+shownLevel(o)+'</small><strong>'+v+[' damage / sec','% armour','% armour','% firing speed'][o.s]+'</strong><br>Quality bonus +'+o.b+'%<br>Upgrades '+o.u+' / 10</div></div><p>'+(o.s?o.s===3?'Faster firing in both modes.':'Armour improves shift power and protects the test wall.':w[5]+' Does '+extra(o)+'% more damage to '+foes[o.w]+'.')+'</p>'+(o.r===4?'<p style="color:#ffd471">GDS • '+(o.s?trait[o.s]:w[7])+'</p>':'')+'<div class="info">'+(eq?'Equipped':'Replacing '+name(d.kit[o.s])+' · '+val(d.kit[o.s])+' to '+v)+'<br>Shift power <b>'+a+(eq?'':' to '+b)+'</b>'+(o.s&&o.s<3?'':'<br>'+shotLine(stats(k)))+'</div><p>Wallet · $'+fmt(d.coins)+' / '+fmt(d.scrap)+' scrap<br>'+(o.u===10?'Fully upgraded':'Lv '+(shownLevel(o)+1)+' gives '+val({...o,u:o.u+1})+[' damage','%','%','%'][o.s]+' for $'+coins+' and '+parts+' scrap')+'</p>');
 el('hero').prepend(icon(o));
 const valid=()=>eq||d.bag.includes(o);
 if(!eq)act('Equip',()=>{change(()=>{if(valid()){d.bag[d.bag.indexOf(o)]=d.kit[o.s];d.kit[o.s]=o;note('Equipped • '+name(o));beep(800)}});close()},'green');
 if(eq)act(o.lock?'Unlock':'Keep safe',()=>{change(()=>o.lock=!o.lock);detail(o,bag)});
 if(o.u<10)act('Upgrade',()=>{change(()=>{if(valid()&&d.coins>=coins&&d.scrap>=parts){d.coins-=coins;d.scrap-=parts;o.u++;beep(920)}});detail(o,bag)},'gold').disabled=d.coins<coins||d.scrap<parts;
 if(!eq){
 act(o.lock?'Unlock':'Keep safe',()=>{change(()=>o.lock=!o.lock);detail(o,bag)}).disabled=!o.lock&&d.bag.filter(x=>x.lock).length>=60;
 if(!o.lock)act('Scrap +'+salvage(o),()=>{let yes=open('Dismantle '+name(o)+'?','<p>Get '+salvage(o)+' scrap. This item will be gone for good.</p>');yes('Cancel',()=>detail(o,bag));yes('Dismantle',()=>{change(()=>{if(valid()){d.scrap+=salvage(o);d.bag.splice(d.bag.indexOf(o),1)}});bag?inventory():close()},'gold')})
 }
 act(bag?'Inventory':'Done',bag?inventory:close)
}
function route(){
 let n=Math.min(100,d.cleared+1),a=open('Graveyard • '+d.cleared+' / 100','<p>You push on by yourself. If a stage is too hard, you farm the last one you cleared until you are strong enough.</p><div class="info">'+types[formation(n)]+'<br>A '+weapons[formation(n)][0]+' does 50% more damage here<br>Push power <b>'+stats(d.kit,n).power+'</b> · Stage '+n+' needs <b>'+goal(n)+'</b></div>'+(d.cleared?'<label>Farm a cleared stage <select id="farm">'+Array.from({length:d.cleared},(_,j)=>'<option>'+ (d.cleared-j)+'</option>').join('')+'</select></label>':'')+'<p>Choose Farm to stay on a cleared stage until you choose Push. You keep your push progress. First clears guarantee a drop. First boss clears guarantee Rare or better.</p>');
 if(d.farm)el('farm').value=d.farm;
 const farm=v=>{change(()=>{
 d.hold=true;if(v===d.farm)return;
 if(!d.farm)d.parked={step:d.step,progress:d.progress};
 d.farm=v;d.progress=0;d.step=0});close()};
 if(d.cleared)a('Farm',()=>farm(+el('farm').value));
 if(d.cleared<100&&d.farm){
 const able=stats(d.kit,n).power*(d.boost>now()?1.6:1)>=goal(n);
 if(able)a('Push • '+n,()=>{change(push);close()},'green');
 else a(d.hold?'Push when ready':'Pushes when ready',()=>{change(()=>d.hold=false);close()},'green').disabled=!d.hold
 }else a('Done',close)
}
const levelBonus=l=>'+'+(1.8*Math.min(100,l-1)).toFixed(1)+'% damage';
function showLevel(){
 const l=level(),left=l*l*6000-experience(),n=stageNo();
 const seconds=left/100/(10+n)*eta(n,stats().power)/packs(n);
 const a=open('Level '+l,'<p>Every level makes all your weapons hit harder.</p><div class="info">Your bonus now <b>'+levelBonus(l)+'</b>'+(l<=100?'<br>At level '+(l+1)+' <b>'+levelBonus(l+1)+'</b>':'<br>You have the full bonus. Levels are only for show from here.')+'</div><p>Kills give XP, and higher stages give more. '+decimal(left)+' XP to level '+(l+1)+', about '+duration(seconds)+' at this pace.</p>');
 a('Done',close,'green')
}
function guide(){
 let a=open('The Night Shift','<small>Geoffrey Defence Systems • Induction</small><p>“You’re on until morning. We haven’t decided which one.”</p><p><b>1. Each kill pays cash and XP.</b> Reach 60 XP for level 2 and 240 total for level 3. Each of your first 100 level-ups adds 1.8% of base damage. Your shift keeps running for up to 12 hours away.</p><p><b>2. Finish patrols for scrap.</b> Clear a new stage for gear. Tap equipped gear to spend cash and scrap on upgrades. Higher-level finds give more scrap when dismantled.</p><p><b>3. Stuck farming?</b> Each stage has its own kind of zombies, such as runners or a crowd, and one weapon that does 50% more damage to them. Better gear picks the best for you. You go back to pushing as soon as your power is high enough, unless you chose a stage to farm.</p><p><b>4. Testing Grounds.</b> Try your kit while the shift keeps earning. Your Survival save stays separate.</p>');
 const cv=document.createElement('canvas'),old=c;c=setup(cv,90,80,2);palSprite('ceo',45,68,1.25,0);c=old;cv.style='width:90px;float:right';modal.querySelector('small').before(cv);cv.onclick=()=>secret(1,'Management has noticed you.');
 a('Back to work',close,'green')
}
function showReport(){
 let a=open('Shift report',(report?'<small>Whilst you were away • '+report[0]+' min</small><p>'+fmt(report[4])+' zombies · '+report[6]+' new stages · '+report[5]+' drops</p><div class="info">+$'+decimal(report[1])+'　+'+fmt(report[2])+' scrap　+'+decimal(report[3])+' XP</div><p>Already added. Geoffrey has kept the receipts.</p>':'<p>Up to 12 hours of automatic earnings per absence.</p>')+'<small>Career</small><p>Stage '+d.cleared+' cleared · '+fmt(d.total)+' kills · '+fmt(d.drops)+' drops<br>Level '+level()+' · '+decimal(experience())+' XP · '+decimal(level()**2*6000-experience())+' to next level<br>Best test wave cleared · '+d.best+'</p><small>Incidents • '+d.eggs.length+' / 3</small><p>'+''+'</p>');
 for(const msg of d.eggs){let line=document.createElement('p');line.textContent=msg;modal.querySelector('#actions').before(line)}
 a('Inventory',inventory);a('Continue',close,'green')
}
function secret(i,s){if(!d.eggs.includes(s)){change(()=>d.eggs.push(s));beep(1100)}note(s);if(modal.open)showReport()}
function update(){
 const n=stageNo(),s=stats(),l=level(),t=now(),here=onStage(s);
 if(dirty){
 const best=stats(suggestion(),target()).power,current=stats(d.kit,target()).power;
 el('best').hidden=best<=current;txt('best','Better gear • '+current+' to '+best);
 txt('cert','Stamps '+d.cert.length+'/5');
 const kind=formation(n),mine=d.kit[0];
 txt('match','Stage '+n+' • '+types[kind]+'. '+(matched(mine,n)?'Your '+name(mine)+' does '+extra(mine)+'% more damage here.':'A '+weapons[kind][0]+' does 50% more damage here.'));
 
 txt('lv','LV '+l);txt('scrap',fmt(d.scrap));el('money').title='Shift cash';el('scrap').title='Scrap';
 
 txt('weapon',name(d.kit[0]));txt('rating',s.power+' power');
 el('stats').innerHTML='<div>Damage / sec<b>'+here.dps+'</b></div><div>Per shot<b>'+perShot(here)+'</b></div><div>Shots / sec<b>'+s.shots.toFixed(1)+'</b></div><div>Armour<b>+'+s.shield+'%</b></div>';
 txt('place','Graveyard • '+String(n).padStart(2,'0'));txt('status',(d.farm?'Farming · ':'')+types[kind]+' · Patrol '+(d.step+1)+'/'+packs(n));
 for(let id of ['kit','finds']){let p=el(id);p.replaceChildren();for(let j=0;j<4;j++)card(p,id==='kit'?d.kit[j]:d.bag[j])}
 txt('all','Inventory ('+d.bag.length+')');dirty=false
 }
 if(lastPaid!==d.total||el('money').textContent!==decimal(money())){
   lastPaid=d.total;
   txt('money',decimal(money()));
   txt('next',decimal(l*l*6000-experience())+' XP to Lv '+(l+1));
   txt('tally',fmt(d.total)+(d.total===1?' kill':' kills'));
   txt('rank','Lv '+l);txt('why',levelBonus(l));
   el('bar').style.width=el('xp').style.width=(experience()/6000-(l-1)**2)/(2*l-1)*100+'%';
 }
 el('progress').style.width=(d.step+d.progress)/packs(n)*100+'%';
 txt('kills',Math.floor(d.progress*count(n)+1e-9)+' / '+count(n)+' kills  ·  '+duration(eta(n,s.power*(t<d.boost?1.6:1))*(1-(d.step+d.progress)/packs(n)))+(d.boost>t?' boosted':' left'));
 if(t-lastMessage>4300)txt('log',d.farm?d.cleared===100?'Graveyard complete • Farming 100':d.hold?'Farming by choice • Open Stages to push':'Push power '+stats(d.kit,d.cleared+1).power+' / '+goal(d.cleared+1):d.drops?'Shift total  ·  '+fmt(d.total)+' kills   /   '+d.drops+' finds':'First patrol • Guaranteed drop');
 txt('boost',t<d.boost?'Overdrive • '+Math.ceil((d.boost-t)/1000)+'s':d.ready>t?'Recharge • '+Math.ceil((d.ready-t)/1000)+'s':'Overdrive');el('boost').disabled=d.ready>t
}
el('boost').title='60% more power for 15 seconds • 60 second recharge';
el('boost').onclick=()=>{change(()=>{d.boost=now()+15000;d.ready=now()+60000;note('Overdrive • +60% shift power');beep(700)})};
txt('who',NS.name()|| (outfit.survivor==='lottie'?'Lottie':'James'));
el('all').onclick=inventory;el('help').onclick=guide;el('route').onclick=route;el('report').onclick=showReport;
let taps=0;el('logo').onclick=()=>{if(++taps===5)secret(0,'The moon has filed a complaint.')};
function soundIcon(){el('sound').innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M2 9H6L12 4V20L6 15H2Z '+(d.sound?'M15 8Q20 12 15 16M18 4Q27 12 18 20':'M15 9L22 16M22 9L15 16')+'"/></svg>'}
document.addEventListener('pointerdown',()=>{if(d.sound&&!ctx&&window.AudioContext)ctx=new AudioContext();ctx?.resume()});
el('sound').onclick=()=>{d.sound=!d.sound;soundIcon();if(d.sound&&!ctx&&window.AudioContext)ctx=new AudioContext();beep();save()};
const boss=n=>11+(Math.floor(n/10)-1)%4;
const W=1280,bg=document.createElement('canvas'),fg=document.createElement('canvas');
function scene(){
 const H=run?720:424;
 falling=[];lastVictim=null;
 if(run)NS.canvas(field,W,H);
 else screenCtx=setup(field,W,H,Math.max(.6,Math.min(1.25,(field.clientWidth||W)/W*(devicePixelRatio||1))));
 makeScenery(run||{W,H,line:421,top:199,end:368,row:24},bg,fg,1.25);
}
function backdrop(h,t){
 c=screenCtx;c.drawImage(bg,0,0,W,h);rect(0,0,W,h,grad(0,h,['#492a961a','#14245130','#0d294566']));
 for(let j=0;j<30;j++)dot((j*971+t*7)%W,h*.45+j*17%(h*.43)+Math.sin(j+t)*11,1.8,'#fbf197a1')
}
function flashLine(x,y,X,Y,a,f){
 if(f<=0)return;c.save();c.globalAlpha=Math.min(1,f);seg(x,y,X,Y,a,3);dot(X,Y,6,'#fff9c4');dot(x,y,7,a);c.restore()
}
// Only the lead enemy needs a live health bar. Reuse the other walking poses.
const walks=new Map();let walksFor=-1;
function march(z){
 const frame=Math.floor(z.phase*16/(2*Math.PI))%16,key=(z.k*4+z.look)*16+frame;
 let sprite=walks.get(key);
 if(!sprite){
   const old=c;
   sprite=document.createElement('canvas');
   try{
     c=setup(sprite,220,280,.95);
     NS.zombie(z.k,110,250,{scale:1.42,phase:frame*Math.PI/8,look:z.look});
   }finally{c=old}
   walks.set(key,sprite)
 }
 c.drawImage(sprite,z.x-110,z.y-250,220,280)
}
// How the m-th zombie walks in: its place in the line counted in gaps, its height, who it is and how it steps.
// One entry for each kind of stage. Places grow by one for each zombie on average, so the line moves at one steady speed.
const walkIn=[
 {gap:185,at:m=>m,y:m=>320+Math.sin(m*4)*34,k:()=>1,pace:9},
 {gap:88,at:m=>m,y:()=>322,k:m=>Math.floor(m/8)%2?4:2,pace:5,inStep:true},
 {gap:56,at:m=>m,y:m=>320+(m*37%11-5)*9,k:()=>0,pace:5},
 {gap:161,at:m=>m,y:m=>320+Math.sin(m*4)*41,k:m=>[2,3,4,2,5][m%5],pace:5},
 {gap:110,at:m=>Math.floor(m/3)*3+m%3*.47+1.06,y:m=>320+[-40,34,-4][m%3],k:m=>[0,3,2,4][Math.floor(m/3)%4],pace:5}
];
// How far out the front zombie falls: at the sandbags when the kit only just copes, further out the stronger it is
const NEAR=452,FAR=1010;
let reach=null,shotClock=0,lastIdle=0;
function fightingAt(n,power){
 const spare=power/goal(n);
 return spare<=1?NEAR:NEAR+(FAR-NEAR)*(1-1/Math.sqrt(spare))
}
function idle(t){
 backdrop(424,t);
 const n=stageNo(),part=d.progress*count(n),j=Math.floor(part),p=part-j,o=d.kit[0],gun=tool(o),a=accents[o.w],scale=1.42,s=stats(),hot=d.boost>now(),power=s.power*(hot?1.6:1);
 const dt=Math.min(.1,Math.max(0,t-lastIdle));lastIdle=t;
 // Faster than ten shots a second reads as a flicker, not as shooting
 shotClock+=dt*Math.min(10,s.shots);
 const f=shotClock%1,kind=formation(n),line=walkIn[kind];
 // A new kind of stage is a new line of zombies, so it starts where this kit would hold it
 if(walksFor!==kind){walks.clear();walksFor=kind;reach=null}
 // A quick shift packs them closer, so they march instead of sprinting. Overdrive never changes how they walk:
 // the extra kills push the front line out instead, and it drifts back afterwards.
 const usual=speed(n,s.power),gap=line.gap*(1-.4*(usual-1)/3),pace=gap*count(n)*packs(n)/eta(n,s.power);
 const goto=fightingAt(n,s.power),rush=speed(n,power)/usual-1;
 if(reach===null)reach=goto;
 else if(rush>0)reach=Math.min(FAR+90,reach+rush*pace*dt);
 else reach+=clamp(goto-reach,-.05*pace*dt,.2*pace*dt);
 // Zombies are numbered by total kills, so the line carries on from one patrol to the next
 const first=d.total,last=n%10===0&&d.step===packs(n)-1?count(n)-1-j:-1;
 let aim=[630,239],zs=[];
 for(let i=0;i<14;i++){
 const m=first+i,b=i===last,x=reach+(line.at(m)-(first-1+p))*gap+(b?75:0);
 if(i>2&&x>W+70||last>=0&&i>last)break;
 const y=line.y(m),z={x:b?Math.min(x,1160):x,y,k:b?boss(n):line.k(m),b,i,look:m%4,phase:t*line.pace+(line.inStep?0:m%97*1.7)};
 if(i===0)aim=[z.x,y-(b?118:82)];
 zs.push(z)
 }
 // The boss watches from the back until it is his turn
 if(n%10===0&&!zs.some(z=>z.b))zs.push({x:1160,y:318,k:boss(n),b:true,i:zs.length,look:0,phase:t*1.5});
 for(let i=0;i<3;i++)local(421,249+i*52,1.47,0,()=>{bag(0,6,.03,1.15,i);bag(0,-11,-.04,1.12,(i+1)%3)});
 lastVictim=zs[0];
 falling=falling.filter(z=>t-z.t<.85);
 for(const z of falling){
   const r=Math.max(0,t-z.t)/.43;
   if(r>=1)continue;
   c.save();c.globalAlpha=1-r*r;c.translate(z.x+22*r,z.y+9*r);c.rotate(1.53*r);
   NS.zombie(z.k,0,0,{time:t,scale:z.b?1.18:scale,phase:0,hp:0,flash:0,look:z.look});
   c.restore()
 }
 oval(245,337,69,13,'#12203a88',hot?'#ffcd51':'#76e4da',3);
 NS.survivor(245,333,{scale:1.63,time:t,gun,aim,kick:.09*(1-f)});
 palSprite(outfit.pal==='none'?'ceo':outfit.pal,142,350,1.2,t);
 for(let z of zs.sort((a,b)=>a.y-b.y))if(z.i&&!z.b&&z.k<5)march(z);else NS.zombie(z.k,z.x,z.y,{time:t,scale:z.b?1.18:scale,phase:z.phase,look:z.look,hp:z.i?1:1-p,flash:!z.i&&f<.12?.06:0});
 let ang=Math.atan2(aim[1]-247,aim[0]-245);
 flashLine(245+gun.length*1.63*Math.cos(ang),247+gun.length*1.63*Math.sin(ang),...aim,a,1-3*f);
 const leg=o.r===4;
 const endX=aim[0],endY=aim[1];
 if(o.w===0){
   if(leg||p>.62){rect(endX-23,endY-9,46,13,'#ffda63',INK,3,4);seg(endX-21,endY,endX-21,endY+11,INK,4);seg(endX+21,endY,endX+21,endY+11,INK,4)}
 }else if(o.w===1){
   for(let i=1;i<=(leg?2:1);i++){
    const z=zs.find(z=>z.i===i),v=zs.find(z=>z.i===i-1);if(!z||!v)break;
    const pts=[[v.x,v.y-78],[v.x+60,v.y-110+35*f],[z.x-62,z.y-52-30*f],[z.x,z.y-80]];
    for(let j=1;j<4;j++)seg(...pts[j-1],...pts[j],j===2?'white':a,4);
   }
 }else if(o.w===2){
   for(let i=-2;i<=2;i++)flashLine(337,242,endX+18,endY+i*(leg?30:18),a,1-2*f)
 }else if(o.w===3){
   flashLine(endX,endY,leg?1280:Math.min(1280,endX+222),endY,a,1-2*f);
   if(f<.4)dot(endX,endY,18+f*42,null,a,4)
 }else if(f<.62){
   c.save();c.globalAlpha=1-f*1.55;dot(endX,endY,(leg?170:94)*f+18,'#a7ff6a33',a,7);c.restore()
 }
 if(settings.numbers==='on')label(perShot({hit:s.hit*s.factor*(hot?1.6:1)}),aim[0]+14+[0,16,-12][Math.floor(shotClock)%3],aim[1]-85-18*f,26,'#ffe570',INK,5);
 c.drawImage(fg,0,219,W,205);
 for(const z of falling.slice(-1)){
   const r=Math.max(0,t-z.t)/.85;
   c.save();c.globalAlpha=Math.min(1,5*(1-r));
   label('+$'+decimal(z.cash),z.x+114,104-r*66,36,'#ffdb63',INK,6);
   label('+'+decimal(z.xp)+' XP',z.x+114,140-r*66,30,'#9fffee',INK,5);
   c.restore()
 }
}
// The test range borrows lane geometry, survivors and wall art only. All damage and encounters stay local.
class Trial extends Run{
 constructor(){
 super();this.size(W,720);this.enemies=[];this.outfit=outfit;this.item={...d.kit[0]};this.gun=tool(this.item);this.w=weapons[this.item.w];this.s=stats();Object.defineProperty(this,"wallMax",{value:320+this.s.shield*4});this.wall.fill(this.wallMax);
 this.round=1;this.delay=.3;this.sent=0;this.left=this.w[3];this.ult=0;this.traces=[];this.mode='fight';
 // A faster gun empties sooner, so it reloads sooner too
 this.reloadTime=Math.min(1.3,1.3*this.w[2]*(1+this.s.rate/100)/this.s.shots);this.player.x=228;this.lost=false
 }
 get number(){return Math.min(48,8+this.round*2)}
 step(dt){
 this.time+=dt;this.cool-=dt;this.kick=Math.max(0,this.kick-dt);
 if(this.reload>0){this.reload=Math.max(0,this.reload-dt);if(!this.reload)this.left=this.w[3]}
 let p=this.player,dy=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
 if(moveY)dy=clamp((moveY-p.y)/10,-1,1);
 p.y=clamp(p.y+dy*dt*385,this.foot(0),this.foot(6));p.walk=Math.abs(dy);p.step+=dt*10*p.walk;
 if((this.delay-=dt)<=0&&this.sent<this.number){
 const last=++this.sent===this.number&&this.round%5===0,k=last?boss(this.round*2):[0,0,1,2,3,4,5][Math.floor(Math.random()*Math.min(7,2+this.round/2))];
 const z=this.makeZombie(Math.floor(Math.random()*7),k,1310);
 z.hp=z.hpMax=(last?700:[85,65,125,220,170,340][k])*1.135**(this.round-1);
 z.pace=(last?37:k===1?121:k===3||k===5?45:72)*Math.min(1.8,1+this.round*.025);z.stop=0;
 this.enemies.push(z);this.delay=Math.max(.22,.95-this.round*.045)
 }
 if(held&&!this.reload&&this.cool<=0)this.shoot();
 this.enemies=this.enemies.filter(z=>z.hp>0);
 for(const z of this.enemies){
 z.flash=Math.max(0,z.flash-dt);if(z.stop>this.time)continue;
 z.phase+=dt*6;let l=z.lane;
 if(z.x>this.line+35||!this.wall[l])z.x-=z.pace*dt;
 else this.wall[l]=Math.max(0,this.wall[l]-dt*(z.k.boss?110:35+this.round*3));
 if(z.x<24)this.lost=true;
 }
 if(!this.enemies.length&&this.sent>=this.number){
 if(this.round===5&&!d.cert.includes(this.item.w)){d.cert.push(this.item.w);this.stamped=this.time;beep(1200)}
 d.best=Math.max(d.best,this.round);this.round++;this.sent=0;this.delay=1.1;this.wall=this.wall.map(x=>Math.min(this.wallMax,x+45));save()
 }
 this.traces=this.traces.filter(l=>l.end>this.time)
 }
 hit(z,dmg){if(z.hp<=0)return;z.hp-=dmg;z.flash=.08;if(z.hp<=0)this.kills++}
 trace(x,y,X,Y,a){this.traces.push({x,y,X,Y,a,end:this.time+.105})}
 shoot(){
 let i=this.item.w,l=this.item.r===4,power=this.time<this.ult?1.65:1;
 this.shots++;this.kick=.115;this.cool=1/this.s.shots;if(!--this.left)this.reload=this.reloadTime;
 beep([460,300,125,195,100][i],.1);
 let {x,y}=this.pivot(),a=this.angle(),num=i===2?(l?10:5):1;
 for(let j=0;j<num;j++){
 let ang=a+(j-(num-1)/2)*.036,dx=Math.cos(ang),dy=Math.sin(ang),end=1540,pierce=i===3?(l?100:2):1;
 const cand=[];
 for(let z of this.enemies){
 const s=z.k.size*this.scale,rx=z.x-x,ry=this.foot(z.lane)-y-50*s,t=rx*dx+ry*dy;
 if(z.hp>0&&t>0&&((t*dx-rx)/(33*s))**2+((t*dy-ry)/(57*s))**2<1)cand.push({z,t,head:t*dy-ry<-12*s})
 }
 for(let {z,t,head} of cand.sort((a,b)=>a.t-b.t)){
 let dmg=this.s.hit*power/(i===2?5:1)/(l?1.45:1);
 if(i===0&&this.shots%4===0)z.stop=this.time+1.5;
 this.hit(z,dmg*(head?(i===3&&l?4:2):1)*(i===0&&l&&z.stop>this.time?3:1));
 if(i===1&&this.shots%(l?3:6)===0){
 for(let v of this.enemies.filter(v=>v!==z&&v.hp>0).sort((a,b)=>Math.abs(a.x-z.x)-Math.abs(b.x-z.x)).slice(0,l?2:1)){
 this.hit(v,dmg*2);this.trace(z.x,this.foot(z.lane)-50,v.x,this.foot(v.lane)-50,'#79fbfb')}
 }
 if(i===4)for(let v of this.enemies)if(v!==z&&Math.hypot(v.x-z.x,(v.lane-z.lane)*this.row)<(l?260:130)){this.hit(v,dmg*(l?1:.6));this.trace(z.x,this.foot(z.lane)-50,v.x,this.foot(v.lane)-50,accents[i])}
 if(!--pierce){end=t;break}
 }
 this.trace(x+dx*Math.min(this.gun.length,end),y+dy*Math.min(this.gun.length,end),x+dx*end,y+dy*end,accents[i])
 }
 }
 draw(){
 backdrop(720,this.time);
 for(let i=0;i<7;i++)barricade(this,i);
 for(let z of this.enemies){
 let y=this.foot(z.lane);
 NS.zombie(z.type,z.x,y,{phase:z.phase,hp:z.hp/z.hpMax,flash:z.flash,time:this.time,scale:this.scale,biting:z.x<=this.line+35&&this.wall[z.lane]?1:0});
 rect(z.x-24,y+2,48,6,INK);rect(z.x-23,y+3,46*z.hp/z.hpMax,4,z.stop>this.time?'#87faff':'#a4ec62')
 }
 let p=this.player;NS.survivor(p.x,p.y,{...p,gun:this.gun,time:this.time,aim:[this.aim.x,this.aim.y],scale:this.scale,reload:this.reload,kick:this.kick});
 for(let l of this.traces)flashLine(l.x,l.y,l.X,l.Y,l.a,(l.end-this.time)*10);
 c.drawImage(fg,0,515,W,205);
 let {x,y}=this.aim;dot(x,y,13,null,INK,5);dot(x,y,13,null,'white',2);dot(x,y,3,'#ffbf35',INK);
 txt('wave',this.stamped&&this.time-this.stamped<4?'GDS • Certified!':'Test '+this.round+'  •  '+this.kills+' kills');txt('ammo',this.reload?'Reloading…':name(this.item)+'  '+this.left+' / '+this.w[3]);
 txt('power',this.ult>this.time?'Boosted':this.ult&&this.ult+14>this.time?'Ready in '+Math.ceil(this.ult+14-this.time)+'s':'Overdrive')
 }
}
let keys=new Set(),held=false,moveY=0,moving=null,shooting=null;
function reset(){held=false;moveY=0;moving=shooting=null;keys.clear()}
function switchMode(on){reset();run=on?new Trial():null;stage.classList.toggle('active',on);txt('tips',matchMedia('(pointer: coarse)').matches?'Drag behind the wall to move • Hold on a target to fire':'W / S to move • Hold to shoot • R reload • Space overdrive • Esc pause');el('manual').hidden=el('tips').hidden=!on;el('idle').hidden=el('desk').hidden=on;close();scene();dirty=true}
function pauseGame(){
 reset();let a=open(run.lost?'Line overrun':'Test paused','<p>'+name(run.item)+' · '+run.kills+' kills · '+(run.round-1)+' waves cleared</p><p>Personal best · '+d.best+' cleared. Your shift is still running.</p>');
 if(!run.lost)a('Resume',resume,'green');else a('Try again',()=>switchMode(true),'green');
 a('Back to shift',()=>switchMode(false))
}
function resume(){if(run.lost)switchMode(false);else close()}
el('pause').onclick=pauseGame;
el('power').onclick=()=>{if(run&&(!run.ult||run.time>=run.ult+14)){run.ult=run.time+5;beep(940)}};
el('test').onclick=()=>{
 const a=open('Testing Grounds','<small>'+name(d.kit[0])+' • Best wave '+d.best+'</small><p>Defend seven sections. Stop zombies reaching the left edge. Clear wave 5 for this weapon’s certificate. A boss arrives every fifth wave.</p><p>'+(matchMedia('(pointer: coarse)').matches?'Play landscape. Drag behind the wall to move. Hold on a target to fire.':'W / S or arrows to move. Aim and hold to shoot. R reloads. Space activates Overdrive.')+' Overdrive boosts damage for five seconds.</p><p>Your current kit comes with you. No rewards here. Your shift continues.</p>');a('Start test',()=>switchMode(true),'green');a('Cancel',close)
};
modal.oncancel=e=>{e.preventDefault();run?resume():close()};
addEventListener('keydown',e=>{
 if(!run||modal.open)return;let k=e.key.toLowerCase();keys.add(k);
 if(k.startsWith('arrow')||k===' ')e.preventDefault();
 if(k==='escape'){e.preventDefault();pauseGame()}
 if(k==='r'&&!run.reload&&run.left<run.w[3])run.reload=run.reloadTime;
 if(k===' ')el('power').click()
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function pos(e){const r=field.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*(run?720:424)/r.height}}
field.onpointerdown=e=>{
 const {x,y}=pos(e);
 if(!run){if(x<200&&x>85&&y>260)secret(2,'An unauthorised tea break.');return}
 field.setPointerCapture(e.pointerId);
 if(e.pointerType!=='mouse'&&x<run.line&&!run.enemies.some(z=>Math.abs(x-z.x)<50&&Math.abs(y-run.foot(z.lane)+50)<65)){moving=e.pointerId;moveY=y;return}
 shooting=e.pointerId;held=true;run.aim={x,y}
};
field.onpointermove=e=>{if(run){if(e.pointerId===moving)moveY=pos(e).y;else if(e.pointerType==='mouse'||e.pointerId===shooting)run.aim=pos(e)}};
field.onpointerup=field.onpointercancel=e=>{if(e.pointerId===moving)moveY=0;if(e.pointerId===shooting)held=false};
let previous=performance.now(),lastUpdate=0;
let resizeTimer;
addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!run)scene()},150)});
function frame(t){
 let dt=Math.min(.08,(t-previous)/1000);previous=t;
 if(document.hidden||modal.open){requestAnimationFrame(frame);return}
 advance(now());
 if(!run&&(dirty||t-lastUpdate>100)){update();lastUpdate=t}
 if(run){if(!modal.open){while(dt>0&&!run.lost){let s=Math.min(.016,dt);run.step(s);dt-=s}if(run.lost)pauseGame()}run.draw()}
 else idle(t/1000);
 requestAnimationFrame(frame)
}
function checkpoint(){advance(now());save()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){checkpoint();if(run&&!modal.open)pauseGame()}else{report=null;advance(now());if(!run&&report&&!modal.open)showReport()}});
addEventListener('pagehide',()=>{if(!document.hidden)checkpoint()});addEventListener('blur',reset);
el('earn').onclick=showLevel;soundIcon();scene();
if(!d.started){d.started=true;d.progress=0;d.at=now();note('First patrol • Guaranteed drop')}
advance(now());update();save();if(report)showReport();
setInterval(()=>{if(!document.hidden)checkpoint()},4000);
requestAnimationFrame(frame)
})();


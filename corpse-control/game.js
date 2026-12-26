'use strict';
// ---------- engine.js ----------
// Distances and projectile speeds use world units. One second is 120 simulation ticks.
const LANES=7, TICK=1/120, clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const CASH=n=>'$'+n.toLocaleString('en-US');
// Kill cash for each gun: the weaker or slower it is, the better it pays.
const killPay=[1.25,.9,1.2,1.1,.8,.75,1,.6,.45];
const guns=[
  // name, action, price, damage, magazine, rounds/s, reload seconds, speed, length, colour
  ['Pistol','Sidearm',0,20,12,4.6,1.15,1120,51,'#ffbe47'],
  ['Vector','SMG',320,14,36,12,1.35,1240,62,'#fcb445'],
  ['Desert Eagle','Heavy pistol',950,60,7,3.5,1.4,1550,57,'#d8edfc'],
  ['Huntsman','Hunting rifle',2100,124,6,1.85,1.38,2140,85,'#e88848'],
  ['AK-47','Assault rifle',5200,37,30,8.4,1.7,1740,78,'#f68942'],
  ['M4A1','Carbine',11000,48,40,10,1.55,1950,82,'#6cd2cd'],
  ['M700','Sniper rifle',19000,350,8,1.7,1.8,3400,94,'#b5db79'],
  ['M249','Light machine gun',36000,64,120,12,2.9,1870,88,'#ffcd65'],
  ['Minigun','Rotary cannon',65000,80,300,20,3.55,2050,92,'#ff6b44']
].map(([name,type,cost,dmg,mag,rate,reload,speed,length,color],id)=>({id,name,type,cost,dmg,mag,rate,reload,speed,length,color,pay:killPay[id],pierce:id===3||id===6}));
// Angular half-width in degrees, per-shot increase, settling speed, movement
// penalty, length of the sight line and the cost scale for this weapon.
const handling=[
  // Rest, peak, kick, decay/s, moving, guide, cost
  [1.65,5.8,1.45,5.8,1.25,135,1],  // Pistol
  [2.10,7.5, .83,8.8,1.45,116,1.15],
  [1.30,5.9,2.00,5.3,1.55,160,1.55],
  [ .72,3.5,1.85,4.3,1.72,316,2.1],
  [1.55,6.5,1.00,7.2,1.35,222,3],
  [1.15,5.4, .75,7.8,1.20,255,4.5],
  [ .32,2.1,1.46,2.6,1.90,468,7],
  [1.85,7.8, .78,6.1,1.55,198,13],
  [2.35,9.0, .58,5.6,1.95,170,20]
];
const modScale=2.6;
const sharedMods=[
  ['laser','Laser sight','30% less spread',60],
  ['scope','Scope','35% less spread, 75% longer aim line',135],
  ['extended','Extended mag','50% more rounds, rounded up',90],
  ['dual','Dual mag','35% less time to reload',115],
  ['fmj','FMJ rounds','25% more damage',175]
];
const specials=[
  ['akimbo','Akimbo','Two pistols, double capacity, 75% faster fire',285],
  ['stock','Folding stock','No movement penalty to accuracy',205],
  ['akimbo','Akimbo','Two pistols, double capacity, 75% faster fire',285],
  ['bolt','Straight-pull bolt','35% faster follow-up shots',220],
  ['brake','Muzzle brake','45% less bloom added per shot',195],
  ['trigger','Match trigger','25% faster fire',220],
  ['bolt','Straight-pull bolt','35% faster follow-up shots',220],
  ['bipod','Bipod','40% less spread while standing still',215],
  ['cooling','Cooling jacket','40% less bloom at full spin',225]
];
function optionsFor(id){
  return [...sharedMods,specials[id]].map(([key,name,description,base])=>({
    key,name,description,cost:Math.round(base*modScale*handling[id][6]/5)*5
  }));
}
// Small permanent bonuses bought with Cred tokens. Every value is a fraction, so .01 is 1%.
const noBuff={dmg:0,head:0,rate:0,reload:0,mag:0,spread:0,bloom:0,cash:0,wall:0,repair:0,move:0,boss:0};
function buildGun(id,mods=[],permanent=[],paint="stock",buff=noBuff){
  const perk=key=>permanent.includes("perk."+key);
  const base=guns[id],has=key=>mods.includes(key);
  const [rest,peak,kick,decay,moving,length]=handling[id];
  const accuracy=(1-buff.spread)*(perk('monocle')?.88:1)*(has('laser')?.70:1)*(has('scope')?.65:1);
  const pair=has('akimbo');
  return {...base,paint,speed:base.speed*(perk('rounds')?1.1:1),mods:[...mods],pair,name:pair?'Dual '+(id===0?'pistols':'Eagles'):base.name,
    mag:Math.round(Math.ceil(base.mag*(has('extended')?1.5:1))*(1+buff.mag))*(pair?2:1),
    reload:base.reload*(perk('gloves')?.9:1)*(has('dual')?.65:1)/(1+buff.reload),
    dmg:base.dmg*(has('fmj')?1.25:1)*(1+buff.dmg),
    rate:base.rate*(pair?1.75:has('bolt')?1.35:has('trigger')?1.25:1)*(1+buff.rate),
    guide:Math.round(length*(perk('monocle')?1.15:1)*(has('scope')?1.75:1)),
    rest:rest*accuracy,peak:peak*accuracy*(has('cooling')?.60:1),
    kick:kick*accuracy*(has('brake')?.55:1),decay:decay*accuracy*(perk('steady')?1.15:1)*(1+buff.bloom),
    moving:has('stock')?0:moving*accuracy,braced:has('bipod')
  };
}
const kinds=[
  // health, speed, wall damage, kill cash, scale. Health and speed grow every wave.
  ['Walker',100,58,11,5,1], ['Sprinter',75,122,9,7,.89],
  ['Security',170,56,15,11,1.02], ['Bruiser',430,42,28,18,1.17],
  ['Soldier',260,74,21,18,1.04], ['Tank',680,36,55,80,1.48],
  ['Crawler',60,104,8,6,.94], ['Spitter',130,54,15,12,1],
  ['Bloater',240,48,70,13,1.14], ['Riot',210,50,18,18,1.06],
  ['Screamer',190,60,12,22,1],
  // Bosses: one every fifth wave
  ['Chef Cleaver',640,42,48,140,2.05], ['Mother Maggot',660,27,44,260,2.1],
  ['Ironskull',900,30,64,420,2.2], ['The Gravekeeper',1600,32,52,650,2]
].map(([name,hp,speed,dmg,cash,size],id)=>({id,name,hp,speed,dmg,cash,size,boss:id>10}));
const WALKER=0,SPRINTER=1,TANK=5,CRAWLER=6,SPITTER=7,BLOATER=8,RIOT=9,SCREAMER=10,CHEF=11,MOTHER=12,IRON=13,KEEPER=14;
// These can be shot down to a crawl.
const legged=new Set([0,1,2,4,7,9,10]);
const tiers=[125,210,330,500,725,1050], tierPrice=[900,2800,7500,18000,42000];
const debut={3:1,4:6,6:2,7:7,9:8,11:3,12:9,14:5,16:10,17:4};
const hpScale=w=>1+.055*(w-1)+.0055*(w-1)**2;
const speedScale=w=>1+Math.min(1.45,.034*(w-1));
const biteScale=w=>1+.045*(w-1);
// Cash for a kill grows by 5% for every headshot kill in the combo, with no limit.
const comboBonus=n=>1+n*.05;
const killCash=1;
const continueCost=n=>500*2**n;
const isBoss=w=>w%5===0, isRush=w=>w>=8&&w%5===3;
const bossesFor=w=>{
  if(!isBoss(w))return [];
  const n=w/5-1;
  return w>=40?[CHEF+n%4,CHEF+(n+1)%4]:[CHEF+n%4];
};
const crowd=w=>Math.min(80,Math.round((7+Math.ceil(w*1.6))*(isRush(w)?Math.min(1.4,.5+w*.045):isBoss(w)?.7:1)));
const waveCount=w=>crowd(w)+bossesFor(w).length;
// type, first wave, starting weight, growth per wave, heaviest weight
const mix=[
  [1,3,14,3,32],[6,4,12,2,24],[2,6,12,2,24],[7,7,7,1,14],[8,9,7,.8,13],
  [3,11,8,1.2,20],[9,12,8,1.2,20],[5,14,2.5,.5,9],[10,16,3,.4,6],[4,17,10,2,30]
];
function pickKind(w,counts){
  const pool=[[0,Math.max(14,100-7*(w-1))]];
  for(const [type,from,start,grow,most] of mix){
    if(w<from)continue;
    if(type===TANK&&(counts[TANK]||0)>=1+Math.floor((w-14)/6))continue;
    if(type===SCREAMER&&(counts[SCREAMER]||0)>=1+Math.floor((w-16)/10))continue;
    pool.push([type,Math.min(most,start+grow*(w-from))]);
  }
  if(isRush(w)){pool.length=0;pool.push([1,6],[6,4])}
  let n=Math.random()*pool.reduce((a,p)=>a+p[1],0);
  for(const [type,weight] of pool)if((n-=weight)<=0)return type;
  return 0;
}
function rollWave(w){
  const result=[],n=crowd(w),counts={},bosses=bossesFor(w);
  let last=-1, deck=[];
  // Shuffle each set of lanes, then sometimes repeat one for local pressure.
  for(let i=0;i<n;i++){
    if(!deck.length)deck=[0,1,2,3,4,5,6];
    let k=Math.floor(Math.random()*deck.length);
    if(deck[k]===last&&deck.length>1)k=(k+1)%deck.length;
    const lane=w>3&&last>=0&&Math.random()<.16 ? last:deck.splice(k,1)[0];
    last=lane;
    const type=i===0&&debut[w]!==undefined?debut[w]:pickKind(w,counts);
    counts[type]=(counts[type]||0)+1;
    const delay=i===0?.1:(i<=2?.5:Math.max(.27,1.4-0.055*(w-1))*(isRush(w)?.8:1))*(.6+Math.random()*.8);
    result.push({lane,type,delay});
  }
  bosses.forEach((type,i)=>result.splice(Math.min(result.length,3+i*6),0,{lane:2+Math.floor(Math.random()*4),type,delay:1.1}));
  return result;
}
function segmentEllipse(x,y,dx,dy,cx,cy,rx,ry){
  let a=dx/rx,b=dy/ry,u=(x-cx)/rx,v=(y-cy)/ry;
  let A=a*a+b*b,B=a*u+b*v,C=u*u+v*v-1;
  if(C<=0)return 0;
  const D=B*B-A*C;
  if(D<0||B>=0||A===0)return 2;
  const t=(-B-Math.sqrt(D))/A;
  return t<=1?t:2;
}
class Run {
  constructor(emit=()=>{}){
    this.emit=emit;this.mode='ready';this.wave=1;this.time=0;this.tier=0;this.buff=noBuff;this.wall=Array(LANES).fill(tiers[0]);
    this.dent=Array(LANES).fill(0);this.combo=0;this.best=0;this.kills=0;this.cash=0;this.earnings=0;this.shots=0;this.headshots=0;
    this.score=0;this.spent=0;this.continues=0;this.bosses=0;this.headkills=0;this.topKill=0;this.topGun=0;this.fired=0;this.revived=0;this.legacy=0;this.touched=0;this.missed=0;this.fixed=0;this.fitted=0;this.globs=[];
    this.spins=[];this.spunUntil=-1;this.heading=0;
    this.bullets=[];this.enemies=[];this.pending=[];this.queueTime=0;
    this.done=0;this.total=waveCount(1);this.waveMoney=0;this.waveKills=0;
    this.permanent=[];this.paint=[];this.speed=320;this.repairFactor=1;
    this.arsenal=guns.map(g=>buildGun(g.id));this.gun=this.arsenal[0];this.ammo=[this.gun.mag];
    this.bloom=0;this.settleDelay=0;this.hand=0;this.lastHand=0;this.cool=0;this.reload=0;this.kick=0;
    this.player={x:0,y:0,step:0,walk:0};this.aim={x:0,y:0};this.size(1440,840);
  }
  applyProfile(profile,buff=noBuff){
    const strength=this.wallMax;
    this.buff=buff;
    if(this.wallMax!==strength)this.wall=this.wall.map(h=>Math.round(h*this.wallMax/strength));
    this.permanent=profile.unlocks.slice();
    this.outfit={...profile.outfit};this.paint=profile.paint.slice();
    this.speed=(this.permanent.includes('perk.sneakers')?336:320)*(1+buff.move);
    this.repairFactor=(this.permanent.includes('perk.patch')?.85:1)*(1-buff.repair);
    const prev=this.gun;
    this.arsenal=this.arsenal.map(g=>this.configure(g.id,g.mods));
    this.gun=this.arsenal[prev.id];
    for(const g of this.arsenal)if(this.ammo[g.id]>g.mag)this.ammo[g.id]=g.mag;
    this.reload*=this.gun.reload/prev.reload;
    this.bloom*=(this.gun.peak-this.gun.rest)/(prev.peak-prev.rest);
  }
  configure(id,mods){return buildGun(id,mods,this.permanent,this.paint[id],this.buff)}
  wallAt(tier){return Math.round(tiers[tier]*(1+this.buff.wall))}
  get wallMax(){return this.wallAt(this.tier)}
  size(w,h){
    const oldW=this.W,oldH=this.H,oldWall=this.line,p=this.player;
    this.W=w;this.H=h;this.line=Math.round(w*.398);this.top=Math.round(h*.18);this.end=h-Math.max(97,Math.round(h*.11));this.row=(this.end-this.top)/LANES;
    this.scale=clamp(this.row/80,.94,1.18);
    if(oldW){
      const X=x=>x<oldWall?x/oldWall*this.line:this.line+(x-oldWall)/(oldW-oldWall)*(w-this.line);
      p.x=X(p.x);p.y*=h/oldH;
      this.aim.x=X(this.aim.x);this.aim.y*=h/oldH;
      for(const z of this.enemies)z.x=X(z.x);
      for(const b of this.bullets){b.x=X(b.x);b.y*=h/oldH}
      for(const g of this.globs)g.gone=true;
    }
    if(this.mode==='ready'){
      p.x=this.W*.19;p.y=this.foot(3);this.aim={x:w*.564,y:this.foot(3)-70*this.scale};
      this.enemies=[[.727,0],[.881,1],[.621,2],[.794,3],[.94,4],[.68,5],[.852,6]].map(([x,l],i)=>{
        const z=this.makeZombie(l,0,x*w);z.look=[0,2,1,3,0,2,1][i];z.phase=i*2.4;return z;
      });
    }
  }
  foot(l){return this.top+(l+.84)*this.row}
  makeZombie(lane,type,x){
    const k=kinds[type],w=this.wave,cycle=k.boss?1+1.3*Math.max(0,Math.floor((w/5-1)/4)):1;
    const hp=Math.round(k.hp*hpScale(w)*cycle);
    const z={lane,type,k,x,hp,hpMax:hp,speed:k.speed*(.94+Math.random()*.12)*(k.boss?1+(speedScale(w)-1)*.4:speedScale(w)),
      helmet:type===2||type===4,phase:Math.random()*6.28,look:Math.floor(Math.random()*4),attack:0,flash:0,stun:0,steady:0,
      passed:false,biting:false,swing:0,crawl:type===CRAWLER,limp:0,legDamage:0,legsOnly:true,shield:0,special:1.6+Math.random(),
      windup:0,charge:0,fade:0,rise:0,parked:false,rally:false};
    if(type===RIOT)z.shield=z.shieldMax=Math.round(hp*.9);
    if(type===IRON)z.armour=z.armourMax=Math.round(hp*.45);
    return z;
  }
  checkpoint(){
    // A snapshot is only made between waves, or when a wave has just been lost.
    const failed=this.mode==='over';
    if(!failed&&this.mode!=='clear'&&!(this.mode==='ready'&&(this.done>0||this.continues>0)))return null;
    const {done,wall,tier,cash,kills,earnings,shots,headshots,best,combo,gun,ammo,score,spent,continues,bosses,headkills,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted}=this;
    return {v:2,failed,done,wall:[...wall],tier,cash,kills,earnings,shots,headshots,best,combo,score,spent,continues,bosses,headkills,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted,
      active:gun.id,mods:this.arsenal.map(g=>[...g.mods]),owned:guns.filter(g=>ammo[g.id]!==undefined).map(g=>g.id)};
  }
  resume(data){
    if(!data||this.mode!=='ready'||tiers[data.tier]===undefined)return false;
    // Older checkpoints have no score, continues or records.
    const extra=['score','spent','continues','bosses','headkills','topKill','topGun','fired','revived','legacy','touched','missed','fixed','fitted'];
    data={...data};if(data.v===undefined)data.legacy=1;
    // An earlier version could store -1 here after a Bloater set itself off.
    if(data.topGun<0)data.topGun=0;// A run saved before these were tracked cannot prove a clean record.
    for(const k of ['touched','missed','fixed','fitted'])if(data[k]===undefined)data[k]=1;
    // The combo used to count exactly this, so it stands in for saves from then.
    if(data.headkills===undefined)data.headkills=data.combo;
    for(const k of extra)if(data[k]===undefined)data[k]=0;
    if(data.done<1&&!data.failed&&!data.continues)return false;
    const keys=['done','tier','cash','kills','earnings','shots','headshots','best','combo','active',...extra];
    const valid=n=>Number.isSafeInteger(n)&&n>=0;
    if(!keys.every(k=>valid(data[k]))||!Array.isArray(data.wall)||data.wall.length!==LANES||
       !data.wall.every(h=>valid(h)&&h<=tiers[data.tier]*1.5)||!Array.isArray(data.owned)||
       !data.owned.includes(0)||!data.owned.includes(data.active)||!data.owned.every(i=>valid(i)&&guns[i]))return false;
    // Version one checkpoints did not have attachments.
    if(data.mods!==undefined){
      if(!Array.isArray(data.mods)||data.mods.length!==guns.length)return false;
      for(const [id,mods] of data.mods.entries()){
        if(!Array.isArray(mods)||mods.length!==new Set(mods).size||
           (mods.length&&!data.owned.includes(id))||
           !mods.every(key=>optionsFor(id).some(m=>m.key===key)))return false;
      }
      this.arsenal=data.mods.map((mods,id)=>this.configure(id,mods));
    }
    for(let k of keys)if(k!=='active')this[k]=data[k];
    this.wall=data.wall.map(h=>Math.min(h,this.wallMax));this.gun=this.arsenal[data.active];
    for(let i of data.owned)this.ammo[i]=this.arsenal[i].mag;
    this.wave=this.done+1;this.total=waveCount(this.wave);
    if(data.failed)this.mode='over';
    return true
  }
  // Paying to carry on puts the same wave back with a repaired barricade.
  // Everything earned or bought during the lost attempt stays.
  revive(){
    if(this.mode!=='over')return false;
    this.continues++;this.revived=this.wave;this.mode='ready';this.combo=0;this.total=waveCount(this.wave);
    this.wall.fill(this.wallMax);this.enemies=[];this.bullets=[];this.globs=[];this.pending=[];
    this.waveMoney=this.waveKills=0;this.reload=this.cool=this.bloom=this.kick=0;this.player.walk=0;
    for(const g of this.arsenal)if(this.ammo[g.id]!==undefined)this.ammo[g.id]=g.mag;
    this.size(this.W,this.H);
    return true
  }
  start(){
    if(this.mode!=='ready'&&this.mode!=='clear')return;
    if(this.mode==='clear')this.wave++;
    this.mode='fight';this.waveMoney=0;this.waveKills=0;this.enemies=[];this.bullets=[];this.globs=[];this.spins=[];this.spunUntil=-1;this.waveSpent=0;this.pending=rollWave(this.wave);this.total=this.pending.length;this.queueTime=this.pending[0].delay;
    this.reload=this.cool=this.bloom=this.settleDelay=this.kick=this.hand=0;for(let gun of this.arsenal)if(this.ammo[gun.id]!==undefined)this.ammo[gun.id]=gun.mag;
    this.emit('start',this.wave);
  }
  get damage(){return this.wall.some(hp=>hp<this.wallMax)}
  pay(cost,what,key){this.cash-=cost;this.spent+=cost;this.waveSpent=(this.waveSpent||0)+cost;
    if(what==='repair'||what==='wall')this.fixed=1;if(what==='mod')this.fitted=1;this.emit('buy',{what,key,cost})}
  repairCost(i){return Math.ceil((this.wallMax-this.wall[i])*(.42+this.tier*.05)*this.repairFactor)}
  repair(i){
    const cost=this.repairCost(i);if(!cost||cost>this.cash)return;
    this.wall[i]=this.wallMax;this.pay(cost,'repair','repair');
  }
  get fixAll(){return this.wall.reduce((a,h,i)=>a+this.repairCost(i),0)}
  restore(){
    if(this.fixAll>this.cash||!this.damage)return;
    const cost=this.fixAll;this.wall.fill(this.wallMax);this.pay(cost,'repair','repair');
  }
  upgrade(){
    const cost=tierPrice[this.tier];if(cost===undefined||cost>this.cash)return;
    this.tier++;this.wall.fill(this.wallMax);this.pay(cost,'wall','wall');
  }
  equip(i){
    const g=this.arsenal[i];if(!g||this.gun===g)return;
    const buying=this.ammo[i]===undefined;
    if(buying){
      if(this.cash<g.cost)return;
      this.ammo[i]=g.mag;
    }
    this.gun=g;this.reload=this.kick=this.bloom=this.settleDelay=this.hand=0;this.cool=.16;
    if(buying)this.pay(g.cost,'gun',i);else this.emit('equip');
    if(!this.ammo[i]) this.load();
  }
  install(key){
    const prev=this.gun,i=prev.id,mod=optionsFor(i).find(m=>m.key===key);
    if(!mod||this.ammo[i]===undefined||prev.mods.includes(key)||this.cash<mod.cost)return false;
    const next=this.configure(i,[...prev.mods,key]);
    this.ammo[i]+=next.mag-prev.mag;
    this.reload*=next.reload/prev.reload;
    this.bloom*= (next.peak-next.rest)/(prev.peak-prev.rest);
    this.gun=this.arsenal[i]=next;
    this.pay(mod.cost,'mod',key);return true
  }
  spread(){
    const gun=this.gun,walk=this.player.walk;
    const brace=gun.braced?.6+.4*walk:1;
    return (gun.rest+this.bloom+gun.moving*walk)*brace*Math.PI/180;
  }
  // A pair uses two separate shoulder offsets. Both barrels converge at the
  // cursor, so switching hands never adds an invisible aiming penalty.
  barrel(hand=0){
    const p=this.pivot(),a=this.angle(),face=Math.cos(a)>=0?1:-1;
    const side=this.gun.pair?(hand?11:-10):0;
    const offset=side*face*this.scale;
    const x=p.x-Math.sin(a)*offset,y=p.y+Math.cos(a)*offset;
    const reach=(this.gun.length+(this.gun.pair&&!hand?9:0))*this.scale;
    const distance=Math.max(reach,Math.hypot(this.aim.y-p.y,this.aim.x-p.x));
    const angle=a-Math.atan2(offset,distance);
    return {x,y,angle,reach,side,mx:x+Math.cos(angle)*reach,my:y+Math.sin(angle)*reach};
  }
  load(){
    if(this.mode==='fight'&&!this.reload&&this.ammo[this.gun.id]<this.gun.mag){
      this.reload=this.gun.reload;this.emit('loading',{left:this.ammo[this.gun.id]});
    }
  }
  pivot(){return {x:this.player.x,y:this.player.y-53*this.scale}}
  angle(){let p=this.pivot();return Math.atan2(this.aim.y-p.y,this.aim.x-p.x)}
  fire(){
    const g=this.gun;
    if(this.reload>0||this.cool>0||this.mode!=='fight')return;
    if(!this.ammo[g.id]){this.load();return}
    this.ammo[g.id]--;
    this.shots++;this.fired|=1<<g.id;this.kick=.115;this.cool=1/g.rate;
    const barrel=this.barrel(this.hand),a=barrel.angle;
    const direction=a+(Math.random()*2-1)*this.spread();
    this.lastHand=this.hand;if(g.pair)this.hand=1-this.hand;
    this.bloom=Math.min(g.peak-g.rest,this.bloom+g.kick);this.settleDelay=.14;
    const b={x:barrel.x,y:barrel.y,dx:Math.cos(a),dy:Math.sin(a),speed:g.speed,dmg:g.dmg,life:0,color:g.color,id:g.id,result:null,
      last:!this.ammo[g.id],pierce:g.pierce,through:0,spun:this.time<this.spunUntil&&(g.id===3||g.id===6)&&!g.mods.includes('scope')};
    this.bullets.push(b);
    this.emit('shot',{x:barrel.mx,y:barrel.my,a:direction,g,hand:this.lastHand});
    // Check for enemies against the barrel, then apply spread at the muzzle.
    this.advance(b,barrel.reach);
    b.dx=Math.cos(direction);b.dy=Math.sin(direction);
    if(!this.ammo[g.id])this.load();
  }
  pose(z){
    const s=z.k.size*this.scale,y=this.foot(z.lane),b=Math.sin(z.phase*2)*1.8,lean=z.biting?Math.sin(z.swing*3.14)*8:0;
    const x=z.x-s*lean;
    if(z.crawl)return {x,y,s,b,hx:x-24*s,hy:y+(-25+b*.6)*s};
    return {x,y,s,b,hx:x-8*s,hy:y+(-78+b)*s};
  }
  // Every part a round can hit, front to back.
  zones(z){
    const {x,y,s,hx,hy}=this.pose(z),part=(name,cx,cy,rx,ry)=>({name,cx,cy,rx:rx*s,ry:ry*s});
    if(z.crawl)return [part('head',hx,hy,25,23),part('body',x+13*s,y-13*s,32,14)];
    const list=z.shield>0?[part('shield',x-33*s,y-32*s,9,35)]:[];
    list.push(part('head',hx,hy,30,28));
    // The crown and projecting brim are above and in front of the face.
    if(z.helmet||z.armour>0)list.push(part('head',hx,hy-14*s,33,21),part('head',hx-10*s,hy-6*s,29,5));
    const wide=z.k.boss?34:z.type===TANK?35:z.type===3||z.type===BLOATER?33:19;
    list.push(part('body',x+(z.type===3?-3:2)*s,y-31*s,wide,31));
    return list;
  }
  legLine(z){const {y,s}=this.pose(z);return y-23*s}
  // Where along the step does a round meet this zombie, and which part?
  meet(z,b,dx,dy){
    let t=2,name='body';
    for(const p of this.zones(z)){
      const h=segmentEllipse(b.x,b.y,dx,dy,p.cx,p.cy,p.rx,p.ry);
      if(h<=1&&h<t){t=h;name=p.name}
    }
    return [t,name==='body'&&!z.crawl&&t<=1&&b.y+dy*t>this.legLine(z)?'legs':name];
  }
  advance(b,d){
    // A sniper round that kills carries on through, so one step can meet several zombies.
    while(d>0&&!b.result){
      const dx=d*b.dx,dy=d*b.dy;
      let closest=2,enemy,zone='',glob;
      for(let z of this.enemies){
        if(z.hp<=0||z.fade>0||z.x>this.W+32||Math.abs(z.x-b.x)>d+85*z.k.size)continue;
        const [t,part]=this.meet(z,b,dx,dy);
        if(t<=1&&t<closest){closest=t;enemy=z;zone=part}
      }
      for(const g of this.globs){
        const t=g.gone?2:segmentEllipse(b.x,b.y,dx,dy,g.x,g.y,17*this.scale,17*this.scale);
        if(t<=1&&t<closest){closest=t;glob=g;enemy=null}
      }
      const step=Math.min(1,closest);
      b.x+=dx*step;b.y+=dy*step;
      if(glob){
        glob.gone=true;b.result={head:false};this.emit('splash',{x:b.x,y:b.y,shot:true,id:b.id});return
      }
      if(!enemy){
        if(b.x>this.W+2||b.x<0||b.y<0||b.y>this.H){b.result={head:false};this.lost(b)}
        return
      }
      this.strike(b,enemy,zone);
      d*=1-step;
    }
  }
  // A round that never touched anything is a miss, and a miss ends the combo. One that
  // already hit is not, and neither is one still in the air when the wave ends.
  lost(b){
    if(b.through)return;
    this.missed=1;this.combo=0;this.emit('miss',{id:b.id})
  }
  strike(b,z,zone){
    const head=zone==='head',helmet=head&&z.helmet,plate=z.armour>0,shield=zone==='shield';
    if(helmet)z.helmet=false;
    let dmg=b.dmg*(z.k.boss?1+this.buff.boss:1);
    if(head&&!helmet&&!plate)dmg*=2.5*(1+this.buff.head);
    if(zone==='legs')dmg*=.8;
    // Once it has been shot down to a crawl, finishing it off any way you like still counts.
    if(zone!=='legs'&&(!z.crawl||z.type===CRAWLER))z.legsOnly=false;
    if(shield&&z.shield){
      z.shield=Math.max(0,z.shield-dmg);if(!z.shield)this.emit('broken',{x:z.x,y:b.y,z,what:'shield'});
    }else if(plate&&z.armour){
      z.armour=Math.max(0,z.armour-dmg);if(!z.armour)this.emit('broken',{x:z.x,y:b.y,z,what:'armour'});
    }else z.hp-=dmg;
    z.flash=.095;
    // A flinch cannot be repeated straight away, so fast guns no longer freeze a zombie.
    if(!z.steady&&!z.k.boss&&z.type!==TANK&&!shield){z.stun=head?.10:.045;z.steady=.42}
    if(zone==='legs'&&!z.k.boss){
      z.limp++;z.legDamage+=dmg;
      if(!z.crawl&&z.hp>0&&legged.has(z.type)&&z.legDamage>=z.hpMax*.4){z.crawl=true;z.shield=0;this.emit('cripple',{z})}
    }
    if(head)this.headshots++;
    const kill=z.hp<=0,through=b.through;
    const data={x:b.x,y:b.y,head,helmet,plate,shield,zone,dmg,kill,z,id:b.id,through};
    if(kill&&b.pierce)b.through++;else b.result=data;
    this.emit('impact',data);
    if(kill)this.award(z,{head,zone,id:b.id,last:b.last,spun:b.spun,through});
  }
  // A headshot kill adds one. Any other kill resets it, unless the round had already gone
  // through a zombie. Splash kills leave it alone.
  award(z,how){
    if(!how.blast){
      if(how.head){this.combo++;this.headkills++;this.best=Math.max(this.combo,this.best)}else if(!how.through)this.combo=0;
    }
    this.kills++;this.waveKills++;if(z.k.boss)this.bosses++;
    const bonus=comboBonus(this.combo),n=Math.max(1,Math.round(z.k.cash*killCash*(1+.06*(this.wave-1))*bonus*(guns[how.id]?.pay||1)*(1+this.buff.cash)));
    this.cash+=n;this.waveMoney+=n;this.earnings+=n;this.score+=Math.round(z.k.cash*10*bonus);
    if(n>this.topKill){this.topKill=n;this.topGun=Math.max(0,how.id)}
    this.emit('cash',{x:z.x,y:this.foot(z.lane)-88*this.scale,n,head:how.head});
    this.emit('kill',{z,cash:n,...how});
    if(z.type===BLOATER)this.burst(z,how.id);
  }
  burst(z,id){
    const x=z.x,y=this.foot(z.lane)-32*this.scale,r=165*this.scale,power=170*hpScale(this.wave);
    let kills=0;
    const near=this.enemies.filter(o=>o!==z&&o.hp>0&&!(o.fade>0)&&Math.hypot(o.x-x,(this.foot(o.lane)-32*this.scale-y)*1.15)<r);
    this.emit('blast',{x,y,r});
    for(const o of near){
      if(o.hp<=0)continue;
      o.legsOnly=false;o.flash=.12;
      if(o.shield>0)o.shield=Math.max(0,o.shield-power);
      else if(o.armour>0)o.armour=Math.max(0,o.armour-power);
      else o.hp-=o.k.boss?power*.5:power;
      if(o.hp<=0){kills++;this.emit('blasted',{z:o});this.award(o,{blast:true,zone:'blast',id})}
    }
    if(kills)this.emit('chain',{kills});
  }
  bite(i,dmg){
    this.touched=1;
    this.wall[i]=Math.max(0,this.wall[i]-Math.floor(dmg));
    this.dent[i]=.19;this.emit('wall',{i,broken:!this.wall[i],dmg});
  }
  summon(type,lane,x,rise=.55){
    const z=this.makeZombie(lane,type,x);z.rise=rise;z.look=lane%4;z.passed=x<this.line;this.enemies.push(z);this.total++;
  }
  tick(dt,input){
    this.time+=dt;
    if(this.mode==='ready'){for(let z of this.enemies)z.phase+=dt*1.35;return}
    if(this.mode!=='fight')return;
    let p=this.player,mag=Math.hypot(input.x,input.y);
    p.walk=clamp(p.walk+(mag?1:-1)*dt*12,0,1);
    p.step+=mag*dt*11;
    p.x=clamp(p.x+this.speed*dt*input.x/Math.max(1,mag),48*this.scale,this.line-71*this.scale);
    p.y=clamp(p.y+this.speed*dt*input.y/Math.max(1,mag),this.foot(0),this.foot(6));
    // A full turn inside a second and a half counts as a spin.
    const heading=this.angle(),turn=Math.atan2(Math.sin(heading-this.heading),Math.cos(heading-this.heading));
    this.heading=heading;
    if(Math.abs(turn)>.0005)this.spins.push([this.time,turn]);
    while(this.spins.length&&this.spins[0][0]<this.time-1.5)this.spins.shift();
    if(this.spins.length>2&&Math.abs(this.spins.reduce((a,v)=>a+v[1],0))>=6.1){this.spunUntil=this.time+1.1;this.spins=[]}
    this.settleDelay=Math.max(0,this.settleDelay-dt);
    if(!this.settleDelay)this.bloom=Math.max(0,this.bloom-this.gun.decay*dt);
    // Carry the fractional tick across a burst so the stated rate stays accurate.
    const remainder=this.cool>0?Math.min(0,this.cool-dt):0;
    this.cool=this.cool-dt<1e-9?0:this.cool-dt;this.kick=Math.max(0,this.kick-dt);
    if(this.reload){
      this.reload=Math.max(0,this.reload-dt);
      if(!this.reload){this.ammo[this.gun.id]=this.gun.mag;this.emit('loaded')}
    }
    if(input.fire&&!this.cool&&!this.reload){
      this.fire();if(this.cool)this.cool+=remainder
    }
    if(this.pending.length&&(this.queueTime-=dt)<=0){
      let next=this.pending.shift();
      const z=this.makeZombie(next.lane,next.type,0),scale=z.k.size*this.scale;
      // Start just beyond the right edge, including the outstretched hands.
      z.x=this.W+60*scale+3+Math.random()*14;
      for(const prev of this.enemies)if(prev.lane===z.lane)z.x=Math.max(z.x,prev.x+20*(scale+prev.k.size*this.scale));
      this.enemies.push(z);if(z.k.boss)this.emit('boss',{z});
      this.queueTime=this.pending.length?this.pending[0].delay:0;
    }
    for(const b of this.bullets)if(!b.result){b.life+=dt;this.advance(b,b.speed*dt)}
    this.bullets=this.bullets.filter(b=>!b.result);
    this.enemies=this.enemies.filter(z=>z.hp>0);
    for(let i=0;i<LANES;i++)this.dent[i]=Math.max(0,this.dent[i]-dt);
    this.moveGlobs(dt);
    this.enemies.sort((a,b)=>a.x-b.x);
    const front=Array(LANES).fill(null),callers=this.enemies.filter(z=>z.type===SCREAMER&&z.x<this.W);
    for(const z of [...this.enemies]){
      if(z.hp<=0)continue; // Already gone, for example in a Bloater blast this tick
      const i=z.lane,s=z.k.size*this.scale;
      z.flash=Math.max(0,z.flash-dt);z.stun=Math.max(0,z.stun-dt);z.steady=Math.max(0,z.steady-dt);z.swing=Math.max(0,z.swing-dt*3);
      if(z.rise>0){z.rise=Math.max(0,z.rise-dt);continue}
      z.rally=callers.some(c=>c!==z&&Math.abs(c.x-z.x)<330*this.scale);
      if(this.special(z,dt))continue;
      let attackAt=this.line+29+43*s;
      // Crawlers a boss drops behind the line have already got through, whatever state it is in.
      if(!this.wall[i]&&z.x<=attackAt+1||z.x<this.line)z.passed=true;
      const held=this.wall[i]>0&&!z.passed,lead=front[i];
      let stop=held?attackAt:-1e5;
      // Zombies overtake in the open and only queue up at the sandbags.
      if(held&&lead)stop=Math.max(stop,lead.x+24*(s+lead.k.size*this.scale));
      const waiting=held&&z.x<=stop+.5;
      if(waiting)front[i]=z;
      // The second row can reach over the first.
      z.biting=waiting&&z.x<=attackAt+62*this.scale;
      if(z.biting){
        z.phase+=dt*1.7;
        z.attack-=dt;
        if(z.attack<=0){
          z.attack=.96;z.swing=1;z.bit=true;
          this.bite(i,z.k.dmg*biteScale(this.wave));
          if(z.type===BLOATER){z.hp=0;this.total--;this.emit('blasted',{z});this.burst(z,-1);continue}
        }
      }else if(!z.stun&&z.x>stop){
        const legs=z.crawl&&z.type!==CRAWLER?.42:1-Math.min(.3,z.limp*(z.type===TANK?.03:.1));
        const v=z.speed*legs*(z.rally?1.45:1)*(z.charge>0?3.6:1)*(z.type===IRON&&!z.armour?1.7:1);
        z.x=Math.max(stop,z.x-v*dt);z.phase+=dt*Math.min(150,v)*.103;
      }
      if(z.x<=0){this.mode='over';this.bullets=[];this.emit('over');return}
    }
    this.enemies=this.enemies.filter(z=>z.hp>0);
    if(!this.pending.length&&!this.enemies.length){
      this.bullets=[];this.globs=[];this.score+=100*this.wave;
      this.mode='clear';this.done=this.wave;this.reload=this.kick=0;this.emit('clear');
    }
  }
  moveGlobs(dt){
    for(const g of this.globs){
      if(g.gone)continue;
      g.t=Math.min(1,g.t+dt/g.time);
      g.x=g.x0+(g.x1-g.x0)*g.t;g.y=g.y0+(g.y1-g.y0)*g.t-150*this.scale*4*g.t*(1-g.t)*.55;
      if(g.t>=1){
        g.gone=true;this.emit('splash',{x:g.x,y:g.y});
        if(this.wall[g.lane])this.bite(g.lane,g.dmg);
      }
    }
    this.globs=this.globs.filter(g=>!g.gone);
  }
  // Extra behaviour. Returning true skips the usual walking and biting this tick.
  special(z,dt){
    if(z.fade>0){
      z.fade=Math.max(0,z.fade-dt);
      if(z.fade<=.3&&z.next!==undefined){z.lane=z.next;z.next=undefined}
      return true;
    }
    if(z.x>this.W-20)return false;
    const type=z.type,scale=this.scale;
    if(type===SPITTER){
      z.parked=this.wall[z.lane]>0&&!z.passed&&!z.crawl&&z.x<=this.line+(330+z.look*28)*scale;
      if(!z.parked)return false;
      z.phase+=dt*1.6;z.special-=dt;
      if(z.special<=0){
        z.special=2.3;z.swing=1;
        const p=this.pose(z);
        this.globs.push({lane:z.lane,x:p.hx-20*p.s,y:p.hy,x0:p.hx-20*p.s,y0:p.hy,x1:this.line+14,y1:this.foot(z.lane)-30*scale,t:0,time:.95,dmg:z.k.dmg*biteScale(this.wave)});
        this.emit('spit',{x:p.hx,y:p.hy});
      }
      return true;
    }
    if(type<SCREAMER||z.biting)return false;
    if(z.windup>0){
      z.windup=Math.max(0,z.windup-dt);
      if(!z.windup)z.charge=1.15;
      return true;
    }
    if(z.charge>0){z.charge=Math.max(0,z.charge-dt);return false}
    z.special-=dt;
    if(z.special>0)return false;
    if(type===SCREAMER){z.special=3.2;z.swing=1;z.screamed=true;this.emit('scream',{x:z.x,y:this.foot(z.lane)-78*scale})}
    if(type===CHEF){z.special=3.6;z.windup=.8;this.emit('roar',{z})}
    if(type===MOTHER){
      z.special=5.6;z.swing=1;
      for(const step of [-1,1]){const lane=clamp(z.lane+step,0,6);this.summon(CRAWLER,lane===z.lane?lane-step:lane,z.x-20)}
      this.emit('summon',{z});
    }
    if(type===IRON){z.special=5;this.emit('roar',{z})}
    if(type===KEEPER&&!z.passed){
      z.special=4;z.fade=.6;
      let lane=1+Math.floor(Math.random()*5);if(lane===z.lane)lane=lane%5+1;
      z.next=lane;
      for(let j=0;j<2;j++)this.summon(this.wave>25&&j?SPRINTER:WALKER,Math.floor(Math.random()*LANES),this.line+200*scale+Math.random()*Math.max(60,z.x-this.line-260*scale),1);
      this.emit('summon',{z,grave:true});
    }
    return false;
  }
}
if(typeof module==='object')module.exports={killPay,Run,guns,optionsFor,buildGun,kinds,tiers,tierPrice,waveCount,rollWave,TICK,noBuff,comboBonus,continueCost,hpScale};

// ---------- scenery.js ----------
let c;
const INK='#101926', PI=Math.PI, TAU=2*PI;
function paint(fill,stroke,width){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
const pathCache=new Map();
function path(d,fill,stroke=INK,width=3){
  let a=pathCache.get(d);
  if(!a){a=new Path2D(d);if(pathCache.size<1300)pathCache.set(d,a)}
  if(fill){c.fillStyle=fill;c.fill(a)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(a)}
}
function flat(d,f){path(d,f,null)}
function line(d,s=INK,w=2){path(d,null,s,w)}
function oval(x,y,w,h,f,s=null,t=3,r=0){
  c.beginPath();c.ellipse(x,y,w,h,r,0,TAU);paint(f,s,t)
}
function dot(x,y,r,f,s=null,w=2){oval(x,y,r,r,f,s,w)}
function rect(x,y,w,h,f,s=null,t=2,r=0){
  c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);paint(f,s,t)
}
function seg(x,y,X,Y,col,w=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);paint(null,col,w)
}
function local(x,y,scale,a,fn){
  c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);fn();c.restore()
}
function grad(y,Y,colors){
  const g=c.createLinearGradient(0,y,0,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');
  rect(x-r,y-r,r*2,r*2,g)
}
function seeded(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function setup(canvas,w,h,dpr){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const cx=canvas.getContext('2d');cx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);cx.lineJoin='round';cx.lineCap='round';return cx
}
function pine(x,y,s,col){
  local(x,y,s,0,()=>flat('M-6 0 L-6 -28 L-42 -19 Q-23 -34 -17 -55 L-32 -50 Q-17 -66 -11 -86 L-22 -80 Q-6 -105 0 -133 Q5 -104 21 -79 L10 -84 Q18 -62 34 -49 L16 -54 Q26 -35 41 -22 L6 -27 L6 0Z',col))
}
function tree(x,y,s,reverse,col){
  local(x,y,s,0,()=>{
    if(reverse)c.scale(-1,1);
    flat('M-28 4 Q-3 -12 -14 -59 L-29 -95 L-68 -111 L-93 -141 L-63 -119 L-34 -112 L-48 -158 L-34 -136 L-18 -170 L-29 -126 L-8 -94 L14 -122 L24 -158 L50 -194 L34 -154 L27 -122 L55 -139 L62 -165 L63 -143 L95 -154 L135 -151 L100 -148 L67 -133 L102 -127 L73 -126 L51 -127 L16 -101 L9 -77 L0 -63 L29 -71 L57 -99 L68 -121 L64 -99 L100 -105 L124 -119 L115 -105 L132 -97 L108 -100 L87 -94 L95 -82 L84 -91 L60 -88 L36 -59 L8 -41 L15 -12 L35 1Z',col)
    flat('M-10 -8 L-3 -29 L-4 -75 L-18 -101 L-10 -75 L-7 -42 L-16 -12Z','#6ca1ae21');
  })
}
function grave(x,y,s,a,style,front=false){
  const dk=front?'#0d212e':'#192d46',sh=front?'#263d51':'#344863',hi=front?'#446277':'#516181';
  local(x,y,s,a,()=>{
    if(style===1){
      path('M-7 0L-7 -39H-21V-52H-7V-69H7V-52H22V-39H7V0Z',sh,dk,4);
      flat('M-6 -68H6L-3 -64V-44L-6 -40ZM-20 -50H-7V-47H-20ZM8 -50H20V-47H8Z',hi)
    }else{
      path('M-22 0L-22 -40Q-22 -61 0 -61Q22 -61 22 -40L22 0Z',sh,dk,4);
      flat('M-20 -8V-43Q-16 -65 10 -57Q-12 -58 -14 -41L-16 -13Z',hi);
      line('M1 -45V-25M-6 -39H8M-10 -17H12M-6 -12H7',dk,3);
      flat('M16 -55L7 -50L13 -48L10 -41L19 -48L13 -50L19 -53Z',dk);
    }
  })
}
function lantern(x,y,s=1){
  local(x,y,s,0,()=>{
    rect(-4,0,8,8,INK);rect(-13,-3,26,6,'#4e4955',INK,3,2);
    path('M-10 -4L-13 -27H13L10 -4Z','#ff9f28',INK,3.5);
    flat('M-6 -6L-9 -24H6L4 -6Z','#ffe277');oval(-2,-12,4,7,'#fffbc2');
    path('M-17 -27L-9 -35H8L17 -27Z','#405268');dot(0,-38,4,'#778496',INK,3);
    line('M-9 -32L-13 -29H-4','#83a0ac',2.5);
    glow(0,-16,64,'#ff9d3288');glow(0,-15,22,'#ffdd5477');
  })
}
function shrub(x,y,s,base,mid,light){
  local(x,y,s,0,()=>{
    flat('M-65 18Q-82 -5 -58 -10Q-61 -34 -38 -29Q-32 -58 -5 -46Q15 -63 29 -36Q56 -41 55 -17Q83 -17 68 15Z',base);
    flat('M-63 -1Q-62 -16 -46 -10Q-55 -32 -32 -25Q-23 -55 -2 -41Q19 -55 25 -29Q47 -37 49 -16Q37 -23 29 -16Q16 -32 5 -16Q-9 -23 -13 -13Q-32 -25 -40 -5Z',mid);
    flat('M-30 -27Q-23 -49 -5 -39Q-19 -38 -22 -30ZM0 -39Q19 -55 24 -31Q12 -43 0 -39M28 -27Q42 -34 47 -20Q38 -28 28 -27Z',light);
    flat('M-15 -8Q-13 -21 -5 -17Q-6 -9 -15 -8M-12 -6Q-3 -13 0 -9Q-1 -3 -12 -6M14 -30Q20 -19 12 -20Z',light);
  })
}
function turf(x,y,s,dark,light){
  local(x,y,s,0,()=>{
    flat('M-12 0L-17 -6L-9 -4L-8 -12L-2 -4L3 -17L5 -5L15 -11L11 -2L18 -3L12 1Z',dark);
    flat('M-8 -3L-9 -11L-4 -4ZM0 -6L3 -16L4 -8ZM8 -6L15 -10L12 -6Z',light)
  })
}
function pebble(x,y,s,shade=false){
  local(x,y,s,0,()=>{
    oval(1,2,10,3,'#0b413c4d');
    path('M-9 0L-5 -6L3 -8L8 -3L8 1L0 3Z',shade?'#39555c':'#739381',shade?'#122f38':'#305c50',1.6);
    flat('M-8 -1L-4 -6L3 -7L5 -4L-3 -2Z',shade?'#638178':'#abc49a')
  })
}
function makeScenery(game,bg,fg,dpr){
  const backup=c,W=game.W,H=game.H,L=game.line,T=game.top,B=game.end,R=game.row;
  let rand=seeded(8133),pick=arr=>arr[Math.floor(rand()*arr.length)];
  c=setup(bg,W,H,dpr);
  rect(0,0,W,T+25,grad(0,T,['#101734','#343777','#7371a4','#a7a4c0']));
  for(let i=0;i<130;i++){
    const x=rand()*W,y=rand()*T*.68;
    dot(x,y,.35+rand()*1.1,'#d0eaff99');
    if(i%15===0){seg(x-3,y,x+3,y,'#d8edffd0',1);seg(x,y-3,x,y+3,'#d8edffb0',1)}
  }
  let mx=W*.69,my=T*.365,mr=T*.272;
  glow(mx,my,mr*3.4,'#aadaff9e');glow(mx,my,mr*1.58,'#c8fcffd0');
  dot(mx,my,mr,'#a9dbea');dot(mx+1,my-2,mr-2,'#e7faff');
  for(const [x,y,r]of [[.46,-.37,.16],[.57,-.07,.09],[-.55,.23,.18],[-.33,.4,.08],[-.53,-.53,.09],[.01,-.71,.08]])dot(mx+x*mr,my+y*mr,r*mr,'#c7e6f0');
  for(let i=0;i<11;i++)local(rand()*W,T*(.18+rand()*.54),rand()+.65,0,()=>flat('M-105 0Q-41 -3 -36 -9Q-28 -14 -9 -12Q11 -31 40 -11Q64 -11 74 -5L137 -1L60 1L104 4L-75 5L-40 2Z','#c2ccf529'));
  for(const [x,y,s,r]of [[-.93,.2,.91,.22],[-1.63,-.26,.7,-.22],[.83,-.48,.58,.1],[1.53,-.8,.84,-.1],[-11,.14,.82,-.1],[-10.2,-.32,.5,.13]]){
    local(mx+x*mr,my+y*mr,s,r,()=>flat('M-20 -8Q-7 -8 -3 -1L-3 -6L0 -2L4 -5L3 0Q10 -7 21 -4Q13 -2 14 3Q8 0 7 5Q1 3 0 9Q-4 3 -9 4Q-9 -1 -14 0Q-13 -5 -20 -8Z','#152039'));
  }
  for(let j=0;j<2;j++){
    const col=j?'#263459':'#434d78';
    for(let x=-20;x<W+80;x+=8+rand()*20)pine(x,T+6,(.22+rand()*.42+.19*Math.cos(x*.02+j*2))*(1-j*.17)*T/155,col);
  }
  // Crooked chapel on the far hill
  local(W*.217,T*.86,T/156,-.04,()=>{
    flat('M-70 12V-17L-45 -27L-40 -64L-50 -64L-15 -90L17 -64L9 -64V-51H23V-83H15L34 -121L53 -83H47V-30L68 -16V12Z','#1b2749');
    line('M34 -117V-134M28 -129H40','#1b2749',3);
    flat('M-28 -43V-60Q-23 -74 -18 -60V-43ZM-11 -43V-60Q-6 -74 -1 -60V-43ZM31 -63V-75Q35 -84 39 -75V-63Z','#f7bb69');
    seg(-32,-53,0,-53,'#1b2749',2)
  });
  for(let x=-10;x<W+80;x+=40+rand()*90)grave(x,T+3,.5+rand()*.74,(rand()-.5)*.68,rand()<.45?1:0);
  for(const [x,s,d]of game.trees||[[.01,1,0],[.117,.58,1],[.329,.95,0],[.56,.72,1],[.81,.88,1],[.993,1.2,1]])tree(W*x,T+2,s*T/154,d,'#131f38');
  for(let x=-20;x<W+70;x+=43+rand()*49)shrub(x,T-3,.5+rand()*.4,'#112736','#163442','#235061');
  // Lawn
  rect(0,T-1,W,H-T+2,grad(T,H,['#38735b','#629c5f','#6da658','#72a653','#599353','#427953']));
  for(let i=0;i<7;i++){
    const y=T+R*i;
    rect(0,y,W,R,i%2?'#143b3712':'#cdd84e07');
    for(let j=0;j<23;j++){
      let x=rand()*W;
      rect(x,y-rand()*3,4+rand()*45,5+rand()*3,i%2?'#294b2f12':'#ccdb5616',null,1,3)
    }
  }
  for(let i=0;i<165;i++){
    let x=rand()*W,y=T+rand()*(H-T),s=.28+rand()*1.34;
    local(x,y,s,0,()=>flat('M-32 4L-21 0L-22 -3L-6 -5L5 -9L18 -8L27 -4L21 -1L43 1L29 6L4 5L-4 9L-17 6Z',i%3?'#17493712':'#cbdb541c'));
  }
  for(let i=0;i<1300;i++){
    let x=rand()*W,y=T+rand()*(H-T);
    rect(x,y,1.5+rand()*6,1.2+rand()*2,pick(['#d5eb6636','#183c3433','#22552a37','#d6e47035']),null,1,2)
  }
  for(let i=0;i<105;i++){
    let x=rand()*W,y=T+rand()*(H-T);
    if(i%7===1){pebble(x,y,.65+rand()*.27);pebble(x+13,y+3,.37)}
    else turf(x,y,.35+rand()*.5,'#28593880','#c3d953a0');
    if(i%9===0){
      for(let j=0;j<3;j++){
        let xx=x+rand()*27,yy=y+rand()*13;
        seg(xx,yy,xx+1,yy-5,'#367043',2.4);
        for(let a=0;a<TAU;a+=PI/2)dot(xx+1+Math.sin(a)*2,yy-5+Math.cos(a)*2,1.8,'#e6e9ae');
        dot(xx+1,yy-5,1.6,'#ffc139')
      }
    }
  }
  for(let j=0;j<2;j++){
    let g=c.createLinearGradient(W*j,0,W*j+(j?-1:1)*W*.22,0);
    g.addColorStop(0,'#09273555');g.addColorStop(1,'#09273500');
    rect(0,T,W,H-T,g);
  }
  rect(0,T-2,W,60,grad(T,T+58,['#132c32bd','#112f351c','#112f3500']));
  // Spear-top iron rail and stone posts
  let posts=6,pitch=W/posts;
  for(let i=0;i<posts;i++){
    const x=i*pitch;
    for(let j=0;j<=12;j++){
      let tx=x+pitch*j/12,ty=T-47-Math.cos(j*PI/6)*9;
      seg(tx,T+1,tx,ty,'#0e1b2c',4.6);
      local(tx,ty,1,0,()=>{flat('M-5 2L0 -10L5 2L0 6Z','#0e1b2c');flat('M-3 1L0 -6V0Z','#506578')})
    }
    for(let h of [9,32]){
      c.beginPath();c.moveTo(x,T-h-12);c.quadraticCurveTo(x+pitch/2,T-h+16,x+pitch,T-h-12);paint(null,'#0a192a',5);
    }
  }
  for(let x=-20;x<W+20;x+=28+rand()*37)shrub(x,T+6,rand()*.28+.4,'#112e32','#194036','#285845');
  for(let i=0;i<=posts;i++){
    local(i*pitch,T,1,0,()=>{
      rect(-15,-53,30,56,'#46556a',INK,3,2);
      rect(3,-52,10,51,'#2b3c54');
      for(let k=-34;k<0;k+=16)seg(-14,k,14,k,'#172b40',2);
      rect(-19,-59,38,10,'#60717f',INK,3,2);rect(-17,-57,31,2.5,'#93a19c');
      if(i%2===1)lantern(0,-65,.83);
    });
  }
  for(let x=0;x<W+20;x+=5+rand()*27)turf(x,T+rand()*10,.7+rand()*.67,'#204938','#49763d');
  for(let x=0;x<W;x+=28+rand()*60)pebble(x,T+10+rand()*4,.54+rand()*.75,true);
  for(let i=1;i<posts;i+=2)glow(i*pitch,T-56,103,'#ffac391d');
  // Trampled earth beneath the line
  for(let i=0;i<7;i++){
    const y=T+(i+.5)*R;
    oval(L+1,y,43,R*.78,'#59432d49');
    for(let j=0;j<16;j++){
      const dx=(rand()>.5?1:-1)*(27+rand()*21);
      oval(L+dx,y+(rand()-.5)*R,rand()*6+2,rand()*2+1,'#5d51397a')
    }
  }
  c=setup(fg,W,205,dpr);c.translate(0,205-H);
  rect(0,B-12,W,H-B+12,grad(B-12,H,['#0d282f00','#112c3299','#0b182ad9']));
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(W,0);c.scale(-1,1)}
    for(let j=0;j<31;j++)turf(rand()*W/2,H-14-rand()*60,.65+rand()*.7,'#184138','#416b3f');
    for(let j=0;j<8;j++)pebble(rand()*W/2,H-27-rand()*29,1+rand(),true);
    grave(40,H-53,1.45,i?-.24:.21,i);
    grave(W*.29,H-13,1.25,i?.19:-.22,1-i);
    for(let x=-21;x<W/2+60;x+=48+rand()*47){
      let scale=.68+rand()*.63+.78*Math.pow(1-2*x/W,6);
      shrub(x,H-23,scale,'#081c2a','#133836','#296050')
    }
    for(let x=-25;x<W/2+80;x+=47+rand()*45)shrub(x,H+18,.8+rand()*.72,'#081929','#0b252c','#153938');
    for(let j=0;j<19;j++)turf(rand()*W/2,H-rand()*29,1+rand()*1.77,'#071926','#173233');
    c.restore();
  }
  c=backup
}

// ---------- actors.js ----------
const skins=[
  ['#9ed659','#639842','#497343','#c6ec77'],
  ['#88d595','#50a277','#307566','#b8f6ac'],
  ['#a5cf67','#65a052','#406747','#ceed80'],
  ['#82c870','#529552','#346847','#c1ed87']
];
const shirts=[['#a267ac','#674884'],['#d6664d','#923c44'],['#5a98c9','#336285'],['#e0a847','#a25532'],['#3a6492','#263854'],['#859753','#4d603b']];
function star(x,y,r,col,edge=INK){
  c.beginPath();for(let i=0;i<10;i++){let a=PI*i/5,t=r*(i%2?.53:1);c.lineTo(x+Math.sin(a)*t,y-Math.cos(a)*t)}c.closePath();paint(col,edge,1.2)
}
function helmet(type){
  const army=type===4;
  path('M-33 -6 Q-34 -33 -2 -35 Q30 -37 33 -10 L35 1 L22 5 L19 -4 L-30 0Z',army?'#859955':'#416492',INK,4);
  flat('M-31 -13Q-23 -37 4 -32Q-16 -30 -20 -15Z',army?'#cbdb75':'#80c0e9');
  flat('M3 -33Q27 -31 30 -11L32 -2L24 1L19 -8Q18 -24 3 -33',army?'#465339':'#273a5e');
  path('M-38 -6Q-25 -12 20 -11L24 -4Q-7 -5 -33 1Q-40 1 -38 -6Z',army?'#68744b':'#1d2d4c',INK,3);
  line('M-33 -5L-14 -8','#93adae',2);
  if(army){flat('M-4 -33L2 -22L-7 -19L-9 -12L-19 -12L-19 -18L-12 -24L-13 -31ZM14 -28L22 -24L28 -13L16 -13L18 -19L12 -22Z','#495938')}
  else{path('M-15 -25L-8 -28L0 -25Q0 -15 -8 -12Q-16 -15 -15 -25Z','#ffd352',INK,2);star(-8,-21,4,'#fff5ad',null)}
}
// Only the pose changes each frame, so keep the head artwork ready to reuse.
const heads=new Map();
function zombieHead(z){
  const boss=z.k.boss,key=z.type*20+z.look*4+Number(z.helmet)*2+Number(z.armour>0);
  const [w,h,ox,oy]=boss?[150,160,75,108]:z.type<7?[86,86,43,43]:[104,104,52,56];
  if(!heads.has(key)){
    const tile=document.createElement('canvas'),prev=c;
    c=setup(tile,w,h,boss?4.6:2.5);c.translate(ox,oy);paintHead(z);c=prev;
    heads.set(key,tile)
  }
  c.drawImage(heads.get(key),-ox,-oy,w,h)
}
// Skin sets for the zombies that do not share the usual greens.
const skinOf={
  5:['#92adb7','#5c7788','#49516c','#c2d6d9'],7:['#d4e04f','#94a42f','#5d6a25','#f3f79b'],
  8:['#c79bd0','#8a5f9c','#5a3d72','#ebcdf0'],10:['#d9e6e0','#94aba9','#566a72','#ffffff'],
  11:['#b9cf6a','#7c9443','#4f6236','#dfee9c'],12:['#d7a6cf','#9b6a9c','#61416c','#f6d5ee'],
  13:['#93a9a4','#5f7672','#41504f','#c5d6cd'],14:['#7fd0c4','#46938f','#2b5a63','#c6fff0']
};
function paintHead(z){
  const type=z.type,[skin,shadow,deep,hi]=skinOf[type]||skins[z.look],big=type===5||type===13;
  const hair=z.look;
  if(type===10)path('M-27 -4Q-40 -34 -6 -37Q32 -39 37 -4Q41 22 33 40L26 27L22 38L15 20L-14 -20Z','#2b2f4a',INK,3.6);
  if(!z.helmet&&!big&&type<8){
    if(hair===1)flat('M-18 -22L-19 -33L-9 -28L-4 -37L3 -29L17 -32L16 -22Z',INK);
    else if(hair===3)path('M-19 -20L-26 -32L-8 -29L-6 -37L7 -30L20 -32L16 -18Z','#79475e');
    else line('M-10 -25Q-10 -34 -18 -34M-5 -23Q-2 -36 3 -35M2 -24Q7 -31 11 -30',INK,2.7)
  }
  path('M-25 10Q-34 3 -30 -11Q-28 -27 -10 -29Q8 -33 22 -23Q31 -16 29 -3L26 0L29 4Q25 16 14 20L11 25Q6 32 -13 28Q-25 28 -24 20Z',skin,INK,4);
  flat('M-28 -9Q-25 -30 -2 -27Q7 -27 11 -24Q-9 -25 -14 -19Q-23 -18 -28 -9Z',hi);
  flat('M13 -25Q31 -16 27 -5L23 0L26 5Q21 13 10 16L7 24Q3 29 -11 27L-12 21L-23 18L-24 12Q1 17 10 7Q22 -2 13 -25Z',shadow);
  path('M20 3Q26 -5 31 0Q35 5 29 11L22 12',shadow,INK,2.8);
  line('M24 7Q27 1 29 5',deep,2);
  for(let [x,y,r]of [[12,-15,3.1],[17,-10,1.7],[-7,-21,1.7],[15,10,1.7],[12,13,1.1],[-1,22,1.5]])dot(x,y,r,shadow);
  // Overbite, tongue and uneven teeth
  path('M-24 12Q-13 6 -3 10L6 13Q10 21 0 23L-17 25Q-27 27 -24 12Z','#3c2431',INK,2.8);
  flat('M-17 22Q-11 14 -3 20L1 21L-7 23Z','#e27273');
  path('M-23 12L-17 10L-16 16L-21 17ZM-14 10L-8 10L-8 14L-13 15ZM-4 23L-5 18L1 17L2 22Z','#fff2b7',INK,1.5);
  oval(-21,-1,10.7,12,deep);oval(1,0,13.6,13,deep);
  oval(-22,-3,9.4,10.5,'#fff7c0',INK,2.8);
  oval(-.5,-2.5,11.6,11.4,'#fff8c7',INK,3);
  const pupil=big||type===1||type===6||type===11?'#e04b2b':type===14?'#1ec9d8':type===8?'#7a2a86':INK;
  dot(-25,-2,3.25,pupil);dot(-5,-1,3.7,pupil);dot(-6.2,-2.2,1,'white');
  flat('M-13 3Q-18 6 -17 8L-12 7ZM-10 4L-10 8L-7 7Z',INK);
  if(z.look===2||big||type===1||type===11){line('M-30 -14L-16 -9M-9 -8L9 -15',INK,big?6:3.3)}
  if(z.look===0||z.look===2)line('M7 -23L14 -16L20 -17M10 -17L14 -21M17 -14L18 -18',deep,1.7);
  if(big){line('M-22 27L-20 31L-4 31L6 27',INK,5);path('M-20 23L-23 14L-14 23ZM-6 22L2 12L0 23Z','#fff5c8',INK,1.7)}
  if(z.helmet)helmet(z.type);
  if(type===7){
    // Cheeks full of acid
    path('M-2 9Q16 2 20 13Q22 27 6 27Q-6 27 -2 9Z','#b7e02e',INK,2.6);flat('M2 13Q9 8 14 13Q7 13 4 19Z','#eaff8c');
    path('M-22 21L-19 34Q-16 40 -13 33L-12 24L-9 31Q-7 35 -5 30L-4 23Z','#a7ee2c',INK,2);
    dot(13,-22,4,'#b7e02e',INK,2);dot(21,-14,2.6,'#b7e02e',INK,1.6)
  }
  if(type===8){
    for(const [x,y,r] of [[16,-19,6.5],[24,-6,4.6],[-15,-25,4.4],[18,14,5]]){dot(x,y,r,'#ff9b3d',INK,2.2);dot(x-r*.3,y-r*.3,r*.32,'#fff0a8')}
  }
  if(type===9){
    path('M-34 -7Q-34 -35 -1 -36Q32 -37 33 -8L34 6L24 8L19 -5L-30 -2Z','#39465f',INK,4);
    flat('M-30 -14Q-22 -36 6 -32Q-15 -30 -20 -16Z','#8094b8');
    path('M-37 -13Q-30 -18 15 -17L18 -11Q-9 -12 -33 -7Z','#a9dcff99',INK,2.6)
  }
  if(type===10){
    // The scream itself
    path('M-25 6Q-14 1 -1 6Q10 25 -3 36Q-15 43 -24 32Q-31 18 -25 6Z','#3c2431',INK,3);
    flat('M-20 28Q-12 20 -3 27Q-8 37 -16 34Z','#e2566d');flat('M-22 9L-17 8L-18 14ZM-13 7L-7 7L-9 13ZM-4 8L1 10L-3 14Z','#fff2b7');
    path('M-26 -13Q-14 -33 6 -29L22 -20Q4 -24 -8 -12L-14 -20L-20 -8Z','#3d4266',INK,2.6)
  }
  if(type===11){
    path('M-30 16Q-20 7 -10 15Q0 8 12 17Q4 25 -9 20Q-22 27 -30 16Z','#3d2b35',INK,2.4);
    path('M-29 -21L-34 -50Q-48 -62 -31 -72Q-24 -86 -7 -79Q10 -91 22 -76Q41 -71 31 -53L26 -20Q0 -30 -29 -21Z','#fffaf0',INK,4);
    flat('M20 -74Q36 -68 27 -53L23 -23L13 -26Q22 -50 20 -74Z','#cdc8c4');line('M-19 -52L-16 -31M-3 -56L-2 -31M12 -52L10 -30','#b9b3b3',2.6);
    path('M-31 -30Q0 -39 28 -29L27 -18Q0 -28 -30 -18Z','#ff6a4a',INK,3)
  }
  if(type===12){
    for(const [x,y,a] of [[-23,-27,-.5],[-6,-36,-.12],[13,-34,.22],[28,-21,.6],[33,-3,1.1]])local(x,y,1,a,()=>{rect(-10,-9,20,17,'#ff7db1',INK,3,6);line('M-5 -6V5M0 -6V5M5 -6V5','#c9427f',2);seg(-13,0,13,0,'#ffe27a',2.4)});
    path('M-19 23Q-9 17 0 23Q-9 30 -19 23Z','#e22f5c',INK,2);line('M-30 -14L-34 -19M-24 -16L-26 -22M6 -14L11 -19M0 -15L2 -21',INK,2.6);
    dot(24,18,5,'#ffd84f',INK,2.2)
  }
  if(type===13){
    if(z.armour>0){
      path('M-36 -8L-33 -33Q-2 -52 33 -31L36 6L31 30L-26 32L-33 22Z','#8ea0b3',INK,4.4);
      flat('M-32 -30Q-6 -47 16 -38Q-14 -36 -22 -20L-24 24L-30 20Z','#cbd8e2');flat('M23 -34L32 -28L34 6L29 27L16 28Q29 0 23 -34Z','#5d7085');
      path('M-35 -9L20 -13L22 -2L-33 4Z','#1a2233',INK,3);dot(-23,-4,4,'#ff4a35');dot(1,-6,4.4,'#ff4a35');dot(-24,-5,1.4,'#fff');dot(0,-7,1.5,'#fff');
      line('M-27 13V27M-19 13V28M-11 13V28M-3 13V28M5 13V28',INK,3.4);
      for(const [x,y] of [[-27,-24],[-8,-36],[14,-35],[27,-21],[28,20]])dot(x,y,3.2,'#e6eef2',INK,1.8);
      path('M-6 -41L-2 -66L9 -43Z','#c7d3dc',INK,3.4)
    }else{path('M-31 -15Q-2 -27 30 -14L30 -5Q0 -17 -30 -6Z','#8ea0b3',INK,3);line('M9 -24L4 -10L12 -4',INK,2.4)}
  }
  if(type===14){
    path('M-23 -18Q-32 -40 -8 -53Q30 -60 43 -22Q51 12 36 38L18 30Q34 6 20 -15Q8 -30 -8 -25Q-17 -24 -23 -18Z','#4a3f78',INK,4.2);
    flat('M-14 -44Q18 -52 33 -20Q20 -40 -9 -36Q-17 -36 -14 -44Z','#7a6cb4');flat('M36 -18Q45 10 34 32L25 28Q38 6 36 -18Z','#2d264f')
  }
}
function leg(x,y,phase,back,col,boot,flip=false){
  local(x,y,1,0,()=>{
    if(flip)c.scale(-1,1);
    const foot=phase*8,lift=-Math.max(0,phase)*4;
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(foot*.6-2,10+lift);c.lineTo(foot,19+lift);paint(null,i?col:INK,i?10:16)
    }
    local(foot,19+lift,1,.08*phase,()=>{
      path('M-7 -2Q-15 -2 -14 5L-13 7H7L6 -3L0 -4Z',boot,INK,3.2);
      line('M-11 4H5',back?'#5a4a50':'#a58060',1.9);
      if(!back)line('M-10 0L-5 -1','#ce9763',1.8);
    });
  })
}
function claw(x,y,a,skin,shadow,color,far,size){
  local(x,y,size,a,()=>{
    path('M-12 -5L-25 -7L-34 -9L-41 -7L-42 -2L-36 -3L-41 1L-40 5L-34 3L-37 7Q-36 10 -32 8L-25 3L-11 5Z',skin,INK,3);
    flat('M-27 -1L-13 -3L-12 3L-25 2L-33 6Z',shadow);
    path('M3 -8Q-4 -13 -17 -8L-16 -4L-21 -2L-17 3L-19 7L-5 9Q7 8 7 0',color,INK,3);
    if(!far)line('M-12 -5L-6 -6','#ffffff64',2.5)
  })
}
// Everything that differs between bodies: cloth, shade, trousers, boots.
const outfits={7:['#6f8f3f','#4b642f'],8:['#7c5a9c','#573c77'],9:['#33415e','#222c44'],10:['#eef0ea','#a9b3bd'],11:['#fbf7ec','#cdc3b2'],12:['#e36ba3','#a63f79'],13:['#5b6d80','#3d4a5c'],14:['#4a3f78','#2d264f']};
function crawling(g,z){
  const {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,armour=z.type===2||z.type===4;
  const [skin,shadow,deep]=skinOf[z.type]||skins[z.look],[cloth,shade]=outfits[z.type]||shirts[armour?(z.type===2?4:5):z.type===1?1:z.type===6?(z.look+2)%4:z.look];
  const reach=z.biting?.7*Math.sin(z.swing*TAU):Math.sin(t)*.32;
  local(x,y,s,0,()=>{
    // Dragged legs, then arms and a low torso
    for(const [yy,w] of [[-9,-1],[-4,1]]){
      const kick=Math.sin(t+w)*3;
      c.beginPath();c.moveTo(24,yy-4);c.lineTo(40,yy+kick*.5);c.lineTo(55,yy+kick);paint(null,INK,15);paint(null,w<0?'#303852':'#4a5471',9);
      local(0,yy+kick,1,0,()=>path('M52 -7L64 -9L64 4L52 4Z',z.type===6?skin:'#6d4e42',INK,3))
    }
    claw(-8,-15,.05-reach,shadow,deep,shade,true,.92);
    path('M-12 -26Q8 -35 28 -20L30 -6Q8 1 -11 -5Z',cloth,INK,3.7);
    flat('M-10 -12Q8 -5 28 -12L28 -7Q8 -1 -10 -6Z',shade);
    if(z.type===6)line('M3 -26L6 -17M13 -25L15 -16',shade,2.4);
    if(armour)rect(-3,-26,20,9,'#536373',INK,2,2);
    claw(2,-9,-.12+reach,skin,shadow,cloth,false,.96);
  });
  local(hx,hy,s*.86,.12*Math.sin(t)-.1,()=>zombieHead(z));
}
function bossGear(z,near){
  // Held in the hand, so it swings with the arm.
  if(z.type===11&&near)local(-38,-2,1,-.25,()=>{
    rect(-5,-7,18,8,'#8b4d2f',INK,3,3);path('M-6 -36L-10 -4L-42 -2L-44 -34Q-26 -42 -6 -36Z','#c8d6e2',INK,3.6);
    flat('M-42 -32Q-26 -39 -9 -34L-10 -27Q-27 -32 -42 -25Z','#f7fcff');line('M-41 -7L-13 -9','#8ba0b4',2.4);dot(-14,-29,3,INK);
    flat('M-44 -14L-38 -20L-34 -12L-28 -16L-27 -4L-42 -2Z','#d9434d')
  });
  if(z.type===14&&near)local(-38,0,1,-.42,()=>{
    seg(-2,34,-2,-46,INK,9);seg(-2,33,-2,-45,'#a9713f',4.6);
    path('M-13 -44H9L10 -66Q-2 -82 -14 -66Z','#a9b9c9',INK,3.4);flat('M-9 -48V-64Q-6 -71 -2 -72V-48Z','#eaf3f8')
  })
}
function zombie(g,z){
  if(z.fade>0){c.save();c.globalAlpha*=Math.abs(z.fade-.3)/.3;glow(z.x,g.foot(z.lane)-70*g.scale,130*g.scale,'#59efff66')}
  if(z.rise>0){
    // Climb out of the ground
    const y=g.foot(z.lane),s=g.scale;
    oval(z.x,y,36*s,10*s,'#3d3a2b',INK,2.5);
    c.save();c.beginPath();c.rect(z.x-90*s,y-190*s,180*s,190*s);c.clip();c.translate(0,z.rise*120*s)
  }
  if(z.rally){const y=g.foot(z.lane);oval(z.x,y,40*z.k.size*g.scale,11*z.k.size*g.scale,'#ff3d5a55','#ff7a6b',2.4)}
  if(z.crawl)crawling(g,z);else standing(g,z);
  if(z.rise>0){c.restore();for(let i=-2;i<3;i++)pebble(z.x+i*13*g.scale,g.foot(z.lane)+4,.7*g.scale,true)}
  if(z.fade>0)c.restore();
  const {hx,hy,s}=g.pose(z);
  if(z.flash>0){local(hx,hy,s,0,()=>{dot(0,0,28,'#fffbe956')})}
  if(!z.k.boss&&(z.hp<z.hpMax||z.type===5)){
    const w=(z.type===5?74:49)*s,up=z.type===10?50:44;
    rect(hx-w/2,hy-up*s,w,7*s,INK,null,0,3);rect(hx-w/2+1.7,hy-up*s+1.6,Math.max(0,(w-3.4)*z.hp/z.hpMax),7*s-3.2,z.type===5?'#ff7c39':'#ff5a50',null,0,2)
  }
  if(z.windup>0)local(hx,hy-104*s,1,0,()=>label('!',0,0,64,'#ff5a3c',INK,10));
}
function standing(g,z){
  let {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,type=z.type,fast=type===1,boss=z.k.boss,big=type===5||type===13,wide=type===3||type===8||type===5||type===11||type===12||type===13,armour=type===2||type===4||type===9;
  let [skin,shadow,deep]=skinOf[type]||skins[z.look],[cloth,shade]=outfits[type]||shirts[armour?(type===2?4:5):fast?1:z.look];
  if(type===3){cloth='#ede2c4';shade='#ae9474'}
  if(type===5){cloth='#995752';shade='#673c49'}
  const step=g.mode==='ready'?.55*Math.cos(z.lane*2):z.biting||z.parked||z.windup>0?0:Math.sin(t),swing=z.windup>0?1.1:z.biting?.9*Math.sin(z.swing*TAU):.15*Math.cos(t);
  local(x,y,s,0,()=>{
    if(z.windup>0)c.translate(Math.sin(z.windup*70)*1.6,0);
    leg(-7,-27,-step,true,type===10||type===12?shadow:'#303852','#48363a');
    leg(10,-25,step,false,armour?'#37485a':type===11?'#5b6072':type===10||type===12?skin:'#4a5471',type===12?'#e0457f':'#6d4e42');
    c.translate(0,b*.66);
    claw(-13,-44,.2+swing,shadow,deep,shade,true,big?1.25:1);
    c.save();if(wide)c.scale(type===5?1.72:boss?1.62:1.53,1.1);
    if(type===14)path('M-8 -61Q17 -66 21 -40L27 -3L18 -8L12 0L4 -7L-4 0L-11 -7L-19 -2L-17 -48Z',cloth,INK,3.7);
    else if(type===10)path('M-7 -61Q15 -64 17 -42L24 -10L15 -15L9 -7L1 -14L-8 -8L-17 -14L-15 -48Z',cloth,INK,3.7);
    else path('M-7 -61Q16 -66 19 -41L19 -23L13 -26L6 -20L1 -25L-9 -23L-18 -29L-17 -48Z',cloth,INK,3.7);
    flat('M-16 -45L-8 -51L1 -43L3 -31L15 -26L7 -23L1 -27L-7 -25L-16 -29Z',shade);
    if(armour){
      path('M-17 -48H10L12 -27H-16Z','#283648',INK,2.2);
      rect(-15,-38,24,5,'#536373',INK,1,1);
      if(type===2)star(-8,-44,5,'#ffda5c');
      if(type===9)rect(-14,-46,22,6,'#dfe8f4',INK,1.2,1);
    }else if(type===3){
      path('M-17 -54Q-32 -45 -24 -26Q-14 -14 10 -21Q26 -25 19 -44L14 -54Z',cloth,INK,2.6);
      path('M-26 -34Q-17 -36 -11 -32L-8 -35L-3 -31L10 -33L17 -29Q13 -16 -10 -17Q-27 -18 -26 -34Z',skin,INK,2);
      flat('M-23 -25Q-6 -17 15 -29Q12 -19 -7 -18Q-22 -20 -23 -25Z',shadow);
      line('M-17 -28Q-16 -24 -13 -27',deep,2);
      line('M-22 -39L-13 -38M-18 -44L-13 -42',shade,2.5);
    }else if(type===8){
      path('M-15 -55Q-33 -44 -26 -25Q-15 -11 11 -17Q28 -23 20 -45L13 -55Z',skin,INK,2.8);
      flat('M-24 -27Q-7 -15 18 -30Q14 -18 -6 -16Q-21 -18 -24 -27Z',shadow);
      path('M-15 -55L-19 -47L-6 -42L6 -48L18 -42L13 -56Z',cloth,INK,2.2);
      const swell=1+.1*Math.sin(t*2);
      for(const [px,py,r] of [[-15,-33,5],[-3,-26,6],[9,-34,5.4],[1,-38,3.4],[14,-25,3.4]]){dot(px,py,r*swell,'#ff9b3d',INK,1.8);dot(px-r*.3,py-r*.3,r*.34,'#fff3b0')}
    }else if(type===11){
      path('M-16 -57Q-29 -46 -23 -25Q-14 -15 10 -20Q26 -25 19 -46L13 -57Z',cloth,INK,2.8);
      path('M-20 -40L8 -41L10 -19Q-9 -13 -20 -21Z','#e9eef2',INK,2.2);line('M-19 -40L-8 -57M7 -41L3 -58','#c9d2da',2.4);
      flat('M-14 -34L-8 -37L-4 -31L2 -35L4 -25L-3 -21L-7 -26L-12 -22Z','#d9434d');dot(-15,-26,1.6,'#d9434d');
      for(const yy of [-50,-44])dot(13,yy,1.8,INK)
    }else if(type===12){
      path('M-15 -56Q-30 -44 -25 -24Q-13 -13 12 -18Q28 -24 20 -45L13 -57Z',cloth,INK,2.8);
      for(const [px,py] of [[-16,-40],[-4,-47],[8,-40],[-10,-27],[4,-28],[15,-30]]){dot(px,py,3.2,'#ffe27a');dot(px,py,1.3,'#ff5b55')}
      for(let i=0;i<4;i++){const wig=Math.sin(t*2+i*1.9)*1.5;local(-18+i*11,-57+wig,1,.5*Math.sin(t+i),()=>{rect(-3,-7,6,12,'#fff3cf',INK,1.8,3);dot(-.8,-4,.8,INK)})}
    }else if(type===13){
      const on=z.armour>0;
      path('M-17 -57Q-28 -46 -22 -26L-14 -20L12 -20L22 -28L20 -46L13 -57Z',on?'#8ea0b3':'#6b5a55',INK,2.8);
      if(on){
        flat('M-20 -44L-14 -54L2 -55L-8 -44L-14 -28L-20 -29Z','#cbd8e2');line('M-18 -38H18M-17 -29H17',INK,2);
        for(const px of [-14,-4,6,15])for(const yy of [-49,-33,-24])dot(px,yy,1.5,'#e8f0f4',INK,.9)
      }else{line('M-15 -44L-6 -38L-10 -30M8 -48L12 -38L6 -30',shadow,2.4);path('M-19 -34L-8 -36L-10 -24L-18 -26Z','#8ea0b3',INK,2)}
    }else if(type===14){
      line('M-10 -40L-14 -8M2 -36L4 -10M13 -40L18 -12',shade,2.6);
      rect(-17,-37,35,6,'#c9a24a',INK,2,1);dot(-6,-34,4,'#59efff',INK,1.8)
    }else if(type===10){
      line('M-9 -44L-11 -18M2 -40L3 -18M11 -44L15 -18',shade,2.4);
    }else if(wide){
      path('M-19 -39Q-12 -45 6 -38L9 -29L12 -25Q3 -19 -15 -24Z',skin,INK,2);
      line('M-10 -30H-6',deep,2);
    }else if(type===7){
      flat('M-14 -52L-9 -34L-1 -50Z','#dff27a');
      flat('M-16 -38L-10 -42L-8 -30L-4 -36L-2 -25L-8 -23L-16 -29Z','#a7ee2c')
    }else{
      flat('M-13 -53L-7 -32L0 -49Z','#f9e6b8');
      path('M-13 -48L-8 -47L-11 -34L-15 -31L-16 -35Z','#e94338',INK,1.6);
      line('M-1 -38L2 -28',shade,2)
    }
    c.restore();
    const ax=wide?16:10,aa=(fast?.43:type===14?.1:-.19)-(z.windup>0?-1.1:swing),as=big?1.2:1;
    const hand=()=>{if(boss)local(ax,-43,as,aa,()=>bossGear(z,true));claw(ax,-43,aa,skin,shadow,cloth,false,as)};
    if(!(boss&&(z.windup>0||type===14)))hand();
    c.save();c.translate(-8,-78+b*.34);c.rotate(.055*Math.sin(t)-.057+(type===10&&z.swing>0?.12*Math.sin(z.swing*30):0));
    if(type===7&&z.parked&&z.special<.35)c.scale(1.08,1.08);
    zombieHead(z);c.restore();
    if(boss&&(z.windup>0||type===14))hand();
    if(z.shield>0){
      // Riot shield, cracking as it takes hits
      const f=z.shield/z.shieldMax;
      path('M-42 -68Q-33 -73 -25 -68L-23 -4Q-32 2 -41 -4Z','#5f7fb4d9',INK,3.6);flat('M-39 -64L-33 -67L-32 -3L-38 -5Z','#cfe3ff88');
      rect(-40,-60,14,13,'#dff3ffb0',INK,2,2);rect(-40,-34,15,8,'#f4f7fb',INK,1.6,1);
      if(f<.7)line('M-36 -45L-31 -38L-35 -30',INK,1.8);if(f<.35)line('M-28 -24L-34 -17L-29 -9M-31 -38L-26 -43',INK,2)
    }
  });
}
// A fixed muzzle height lets the same weapon drawings work on the player and in the shop.
function drawGun(id,finish){
  let metal='#465573',light='#98acc3',dark='#293649',wood='#c2703d';
  const palette=finish?.palette;
  if(palette?.length)[metal,light,dark,wood]=palette;
  const box=(x,y,w,h,f,r=1)=>rect(x,y,w,h,f,INK,2.5,r);
  if(id<2||id===2){
    let l=[32,44,38][id];
    path('M-9 0H6L3 18H-11Z',dark,INK,3);
    rect(-9,3,8,10,'#596578',null,1,1);
    box(4,-1,13,11,dark,4);rect(6,1,8,6,'#7d99a2',null,1,2);
    if(id===1){
      box(-24,-5,19,7,metal);box(-31,-6,9,19,dark);
      box(17,2,9,20,metal);box(34,-4,11,8,metal);box(-4,-14,12,7,metal)
    }
    box(l-6,-10,4,6,dark);box(-8,-10,5,5,dark);
    box(-12,-7,l+10,12,id===2&&!palette?.length?'#a4b5cc':metal,2.5);
    rect(-9,-5,l+5,3,id===2&&!palette?.length?'#e9faff':light,null,1,1);
    rect(4,-4,8,4,dark);
    for(let i=-8;i<1;i+=3)seg(i,-3,i-1,2,INK,1.3);
    box(l-3,-5,4,8,dark);
    if(id===2)line('M14 2L31 2','#f7bc4a',2);
    return
  }
  const long=id===3||id===6,mini=id===8,ak=id===4;
  let l=[0,0,0,65,58,62,74,68,72][id],trim=ak||id===3?wood:id===6&&!palette?.length?'#899759':metal;
  path('M-38 -5H-6L-2 4L-26 6L-39 14Z',trim,INK,3);
  box(-42,-6,6,21,dark);
  if(!long&&!mini){
    if(id===7){box(7,1,21,21,'#697659');rect(9,5,17,3,'#adac75')}
    else path('M6 2H18L24 20L12 23Z',metal);
  }
  path('M-9 1H3L-2 17H-14Z',dark);
  box(10,-3,l-10,7,dark);
  box(l-8,-5,10,10,metal);
  box(-14,-7,36,14,metal);rect(-12,-5,30,3,light);
  box(16,-6,(mini?l-19:l-31),12,trim);rect(18,-4,l-35,2,'#ffffff66');
  for(let i=20;i<l-19;i+=5)rect(i,0,2,4,dark);
  if(long){
    box(-5,-14,15,7,dark);box(-15,-19,34,8,metal);box(-18,-20,7,11,dark);box(15,-22,9,14,metal);rect(21,-19,2,7,'#64e2f2');
  }else if(mini){
    box(-10,-20,23,9,dark,3);box(-12,-9,31,19,metal);box(-7,6,22,18,dark,6);
    for(let i=-1;i<=1;i++)box(17,i*8-4,l-17,8,i<1?metal:dark);
    for(let i of [19,44,65])box(i,-14,7,28,metal);rect(19,-12,5,22,'#ffb522')
  }else if(!ak){
    box(-5,-16,13,9,metal);rect(0,-14,5,4,'#77dbdb');box(l-18,-11,4,9,dark)
  }
}
function fittedGun(gun){
  const id=gun.id,has=key=>gun.mods.includes(key),tip=gun.length-19;
  const smg=id===1,pistol=id===0||id===2,heavy=id>6;
  const magX=pistol?-5:smg?22:id===8?4:14;
  const trim=has('fmj')?'#ffc344':'#778faa';
  if(has('dual')){
    local(magX-6,pistol?12:16,1,.10,()=>{
      rect(-7,-8,12,17,'#43526a',INK,2.5,2);
      rect(-6,-2,10,5,'#ceb377',INK,1,1);
      rect(-6,5,11,3,trim,INK,1,1);
    })
  }
  const finish=finishes.find(f=>f.key===gun.paint);
  drawGun(id,finish);
  if(finish?.palette.length)paintDetail(gun,finish);
  if(has('extended')){
    rect(magX-7,pistol?13:16,15,10,'#384461',INK,2.4,2);
    rect(magX-7,pistol?19:22,15,4,trim,INK,1.5,1);
  }
  if(has('fmj'))line('M-8 -3L1 -3','#ffcb4e',3);
  if(has('laser')){
    const x=tip-(pistol?8:12),y=heavy&&id===8?15:8;
    rect(x-9,y-4,15,8,'#293147',INK,2,2);rect(x-6,y-2,8,2,'#bd5961');
    dot(x+5,y,3.5,'#ff4e3d',INK,1.6);dot(x+5,y,1.7,'#ffd7ab')
  }
  if(has('scope')){
    local(pistol?6:0,id===8?-22:id===3||id===6?-16:-14,pistol?.79:1,0,()=>{
      rect(-6,1,14,7,'#293549',INK,2,1);rect(-16,-5,31,10,'#50647d',INK,2.6,2);
      rect(-19,-7,8,14,'#425275',INK,2.5,2);rect(9,-8,12,16,'#394c64',INK,2.5,2);
      rect(-5,-9,8,5,'#a8c1ce',INK,2,1);
      rect(-9,-3,17,2,'#bad1e0');rect(11,-6,3,12,'#ffbd43');
      oval(20,0,3.8,7,'#52e5ff',INK,2);oval(19,-2,1.2,2.5,'#e7ffff');
    });
  }
  if(has('brake'))rect(tip-9,-6,12,12,'#b37436',INK,2,2);
  if(has('cooling'))for(let x=29;x<43;x+=6)rect(x,-12,4,24,'#55b8ce',INK,1,1);
  if(has('bipod'))line('M37 6L34 17L44 17L40 7','#141d2c',4);
  if(has('stock'))rect(-37,-7,8,25,'#9d704b',INK,2.5,2);
  if(has('bolt')){seg(1,0,-7,6,INK,3);dot(-7,6,3.5,'#ffa740',INK,2)}
  if(has('trigger'))rect(2,2,4,7,'#ffc44b',INK,1,2)
}
function gunArt(canvas,gun){
  let prev=c;
  c=setup(canvas,160,66,3);
  const id=gun.id,pistol=id===0||id===2;
  const scale=gun.pair?1.02:pistol?(gun.mods.length?1.32:2):id===1?1.35:1.1;
  if(gun.pair)local(87,22,scale,-.09,()=>fittedGun(gun));
  local(gun.pair?40:pistol?61:id===1?73:64,gun.pair?39:pistol&&!gun.mods.length?25:33,scale,-.10,()=>fittedGun(gun));c=prev
}
function player(g){
  const o=g.outfit,skin=complexions[o.skin],cloth=clothes[o.top]||skin;
  let p=g.player,a=g.angle(),s=g.scale,t=p.step;
  let face=Math.cos(a)>=0?1:-1,aim=Math.atan2(Math.sin(a),Math.abs(Math.cos(a))),kick=g.kick/.115;
  let bob=p.walk*Math.sin(2*t)*2.4+Math.sin(g.time*3.5)*.9;
  let load=g.reload?Math.sin(PI*g.reload/g.gun.reload):0;
  local(p.x,p.y,s,0,()=>{
    c.scale(face,1);
    const her=charlotte(o);
    survivorLeg(her?9:10,-p.walk*Math.sin(t),true,o,skin);
    survivorLeg(her?-9:-11,p.walk*Math.sin(t),false,o,skin);
    torso(o,cloth,skin,bob);
    if(o.top==='coat')local(-20,-50+bob,.98,-.09,()=>{
      rect(-12,-13,22,36,'#945539',INK,3.5,6);rect(-16,-3,16,21,'#c97b38',INK,3,4);
      rect(-17,-4,17,9,'#f6ab47',INK,2.4,2);rect(-11,2,6,6,'#f9d77a',INK,1.5,1)
    });
    if(o.chest==='scarf'){
      local(-14,-62+bob,1,Math.sin(g.time*4)*.07,()=>{
        path('M5 0Q-4 -1 -17 6L-33 4L-27 12L-34 16Q-13 21 5 7Z','#f35228',INK,3);
        flat('M-29 15Q-18 17 0 4L-13 16Z','#c32d25')
      });
      path('M-16 -58L12 -64L18 -51L6 -43L-15 -51Z','#ff6a2e',INK,3);
      line('M-12 -56L6 -51','#ffbe48',3.6);
    }else neckwear(o.chest,bob);
    // Head
    local(0,-86+bob,1,aim*.22,()=>{
      if(o.style!=='bald')hairBehind(o,g.time);
      path(her?'M-26 -6 Q-27 -27 -4 -28Q26 -29 28 -9L27 2L29.5 8L25 11Q22 24 9 27H-3Q-26 23 -26 -6Z':'M-26 -6 Q-27 -27 -4 -28Q26 -29 28 -9L27 2L30 9L25 12Q24 26 9 27H-7Q-27 25 -26 -6Z',skin[0],INK,4);
      flat('M-20 -10L-7 -6L-7 14L0 22L20 22Q17 26 6 25H-7L-22 16Z',skin[1]);
      survivorHair(o);
      oval(-15,8,6.8,8.2,skin[0],INK,2.6,-.45);
      line('M-18 8Q-15 4 -12 11',skin[1],2.2);if(her)dot(-16,17,2.6,'#ffd84a',INK,1.6);hairInFront(o,g.time);
      expression(o,aim);
      headwear(o,skin);
    });
    if(g.portrait){
      // A relaxed pose leaves the front of the jacket visible in the fitting room.
      local(-13,-52+bob,1,1.85,()=>{
        rect(1,-6,21,13,skin[0],INK,3,5);rect(-5,-9,17,18,cloth[0],INK,3,6);
        line('M-1 4L6 4',cloth[2],2.3);armwear(o.arms,1.85)
      });
      return
    }
    // The same shoulder offsets are used by the renderer and the projectiles.
    c.translate(0,-53);c.rotate(aim);
    for(let hand=0;hand<(g.gun.pair?2:1);hand++){
      const barrel=g.barrel(hand),far=g.gun.pair&&hand===0;
      const recoil=hand===g.lastHand?kick:0;
      const extra=far?9:0,turn=(barrel.angle-a)*face;
      local(0,barrel.side,1,turn+.48*load,()=>{
        c.translate(-4*recoil,0);
        if(!g.gun.pair)oval(g.gun.id<=2?22:32,7,8,8,skin[1],INK,2.8);
        if(far)seg(-7,4,9,5,INK,15);
        c.translate(extra,0);
        path('M-9 -5Q-19 -3 -15 9Q-8 18 8 13L10 2Z',far?cloth[1]:cloth[0],INK,3.5);
        line('M-10 0L-5 -1',cloth[2],3);
        local(19,0,1,0,()=>fittedGun(g.gun));
        path('M2 4L14 3Q20 1 21 5L24 6Q26 13 20 16L2 16Z',far?skin[1]:skin[0],INK,3.1);
        flat('M4 11L21 12L20 15H4Z',skin[1]);
        if(!['bare','vest'].includes(o.top))rect(0,2,7,15,cloth[1],INK,2.1,1.6);
        if(!far||o.arms!=='parrot')local(-10,5,1,0,()=>armwear(o.arms,aim+turn+.48*load))
      })
    }
  })
}

// ---------- render.js ----------
function bag(x,y,a,s,variant,hurt){
  local(x,y,s,a,()=>{
    const main=['#dcaa61','#c99050','#e9ba6a'][variant],deep='#94532f',edge='#382328';
    path('M-23 -6Q-28 -14 -18 -10Q-11 -15 6 -13L19 -11Q27 -15 22 -6Q27 -1 22 7Q25 15 17 11Q0 17 -19 11Q-29 14 -23 6Q-27 1 -23 -6Z',main,edge,3.1);
    flat('M-22 4Q-14 9 2 6Q15 6 22 1L19 6L21 10L17 9Q3 14 -18 10L-23 11L-20 6Z',deep);
    flat('M-22 -6L-17 -8Q-4 -14 17 -9L20 -6Q1 -9 -14 -4L-18 -2Z','#ffda87');
    line('M-22 -9L-16 -5M-19 8L-16 5M21 -8L17 -5M19 8L14 4',deep,1.6);
    line('M-13 3L-10 4M-6 4L-3 4M2 4L5 4M9 3L11 2','#935436',1.3);
    if(hurt){path('M-10 -6L-5 -1L0 -3L2 4L-1 8L-5 2L-8 3Z','#744329',edge,1.2)}
  })
}
const wallCache=[];
function barricade(g,i){
  const hp=g.wall[i],R=g.row,L=g.line,F=hp/g.wallMax,Y=g.top+R*i;
  const key=[g.tier,hp,g.wallMax,g.H,g.W].join('-');
  if(wallCache[i]?.key!==key){
    const layer=document.createElement('canvas'),prev=c;
    c=setup(layer,116,R*1.65,Math.min(2,prev.getTransform().a*1.4));
    c.translate(58-L,R*.38-Y);sandbags(g,i);c=prev;
    wallCache[i]={key,layer};
  }
  c.drawImage(wallCache[i].layer,L-58-g.dent[i]*19,Y-R*.38,116,R*1.65);
  if(hp&&(F<1||g.mode==='fight'&&Math.abs(g.aim.x-L)<46)){
    const color=F>.6?'#a8eb46':F>.27?'#ffbb38':'#ff5640';
    rect(L-47,Y+R*.15,10,R*.7,INK,null,0,5);
    rect(L-44.5,Y+R*(.15+.7*(1-F))+2.5,5,Math.max(1,R*.7*F-5),color,null,0,3);
  }
}
function sandbags(g,i){
  const hp=g.wall[i],R=g.row,L=g.line,F=hp/g.wallMax,Y=g.top+R*i,rand=seeded(13+i*20);
  if(!hp){
    local(L,Y+R/2,1,0,()=>{
      for(let j=0;j<12;j++)pebble((rand()-.5)*57,(rand()-.5)*R,.33+rand()*.43,true);
      for(let j=0;j<4;j++)bag((rand()-.5)*54,(rand()>.5?1:-1)*R*.37,rand()-.5,.34,j%3,true);
      line('M-1 -12L-8 -5L-1 2M16 -12L9 -5L16 2','#ffb039',5);
    });return;
  }
  c.save();c.translate(L,Y+R*.46);c.scale(1,R/80);
  rect(-33,-37,73,85,'#33242b73',null,0,13);
  for(let n=0;n<3;n++){
    let y=-24+n*26;
    bag(-15+rand()*3,y+5,1.53+rand()*.2,.85+rand()*.1,(n+i)%3,F<.48);
    bag(13+rand()*3,y,1.54-rand()*.13,.88,(n+i+1)%3,F<.36);
  }
  for(let j=0;j<3;j++){
    if(F<.48&&j===1)continue;
    bag(-2+rand()*4,-31+j*26,rand()*.28-.14,1+rand()*.07,(j+i+1)%3,F<.74&&j!==0);
  }
  for(let side of [-1,1]){
    local(23*side,30,1,side*.06,()=>{
      const steel=g.tier>1;
      rect(-6,-15,12,27,steel?'#527590':'#955631','#36222a',2.5,1.7);
      rect(-5,-14,4,24,steel?'#92c1d2':'#d08643');
      rect(-7,-17,14,7,steel?'#bedbe6':'#ffc86b','#382228',2,2);
      if(g.tier>=1)rect(-7,-5,14,6,'#71899a',INK,1.8,1)
    })
  }
  if(g.tier>0){
    rect(-27,-3,54,9,g.tier>3?'#a8b7bd':'#966039',INK,2.3,2);
    for(let x of [-20,19])dot(x,1,2.8,'#c1d6d6',INK,1.2);
    if(g.tier>2)star(0,1,9,g.tier===5?'#f7942d':'#ffdb53')
  }
  c.restore();

}
function label(str,x,y,size,color='#fff',stroke=INK,weight=5){
  c.font='italic 700 '+size+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=weight;
  if(stroke){c.strokeStyle=stroke;c.strokeText(str,x,y+1)}
  c.fillStyle=color;c.fillText(str,x,y)
}
function aimGuide(g){
  const gun=g.gun,laser=gun.mods.includes('laser');
  for(let i=0;i<(gun.pair?2:1);i++){
    const {mx,my,angle}=g.barrel(i);
    const length=gun.guide*g.W/1440;
    local(mx,my,1,angle,()=>{
      c.globalAlpha=g.reload?.23:gun.pair?.84:1;
      const beam=c.createLinearGradient(0,0,length,0);
      beam.addColorStop(0,laser?'#ff403c':'#fff8b8');
      beam.addColorStop(1,laser?'#ff7369':'#ffdf67');
      seg(0,0,length,0,laser?'#5f112eb5':'#43352087',5.2);
      seg(0,0,length,0,beam,2.6);
      dot(length,0,3.8,laser?'#ff4938':'#ffe47e',INK,1.6);
      dot(length,0,1.5,'white');
      if(laser)glow(length,0,10,'#ff403fac');
    });
  }
}
function spreadMarks(g){
  // These two arcs bracket the largest possible deviation at cursor range.
  const b=g.barrel(g.hand),dx=g.aim.x-b.mx,dy=g.aim.y-b.my;
  const distance=dx*Math.cos(b.angle)+dy*Math.sin(b.angle);
  const r=distance*Math.tan(g.spread());
  if(r<21)return;
  local(g.aim.x,g.aim.y,1,b.angle,()=>{
    for(const side of [-1,1]){
      const a=side*PI/2,w=Math.min(.4,12/r);
      c.beginPath();c.arc(0,0,r,a-w,a+w);
      paint(null,'#151929ae',5);paint(null,'#ffe370',2.5)
    }
  })
}
function cross(x,y,r,color){
  for(let j=0;j<2;j++){
    const ink=j?color:INK;
    dot(x,y,r,null,ink,j?2.7:5.6);
    for(let i=0;i<4;i++)local(x,y,1,i*PI/2,()=>seg(r-5,0,r+7,0,ink,j?3:6));
  }
  dot(x,y,2.6,color,INK,1.5)
}
const particles=[],words=[],fallen=[],rings=[];
function ring(x,y,r,col,life=.45,width=9){rings.push({x,y,r,col,life,t:life,width})}
let shake=0,hitmark=0,markColor='',flares=[];
function burst(x,y,n,col,spd=135,kind='chip'){
  for(let i=0;i<n;i++){
    let a=Math.random()*TAU,v=spd*(.24+Math.random());
    particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,a,r:Math.random()*3.5+1.9,t:.2+Math.random()*.32,kind,col:col[i%col.length]})
  }
}
function pop(x,y,str,col,size=28,life=.8){
  words.push({x,y,str,col,size,t:life,life})
}
function flashShot({x,y,a,g}){
  flares.push({x,y,a,t:.065});
  if(g.id>=5)shake=Math.max(shake,g.id===6?3:1);
  particles.push({x:x-Math.cos(a)*g.length*.56,y:y-Math.sin(a)*g.length*.56,a:0,t:.3,kind:'case',vx:-Math.sign(Math.cos(a))*120,vy:-120});
}
// A zombie that dies to a blast still needs its tumble.
function drop(g,z){fallen.push({x:z.x,y:g.foot(z.lane),z:{...z,hp:z.hpMax,flash:0,fade:0,rise:0,windup:0,rally:false},life:.32})}
function hitEffect(g,{x,y,head,helmet:hat,plate,shield,zone,dmg,kill,z}){
  const {hx,hy,s}=g.pose(z);
  if(shield||plate){
    hitmark=.15;markColor='#a8d4ff';burst(x,y,6,['#fff','#cfe3ff','#8fb4e8'],190);
    pop(x,y-26*s,shield?'BLOCKED':'ARMOUR',markColor,20,.4);return
  }
  hitmark=.15;markColor=hat?'#9ddeff':head?'#ffca2a':'white';
  if(hat)particles.push({x:hx,y:hy-16,vx:140,vy:-290,t:.68,kind:'cap',a:0,type:z.type});
  burst(x,y,kill?14:5,hat?['#fff','#99bcff']:head?['#ffe05b','#daff81','#fff']:['#7db745','#b4cf43','#caef83']);
  if(kill){
    drop(g,z);
    if(head)shake=Math.max(shake,1.65)
  }
  if(settings.numbers==='on'&&(!kill||head))pop(hx,hy-49*s,hat?'HELMET!':head?(kill?'HEADSHOT!':String(Math.round(dmg))):String(Math.round(dmg)),markColor,head||hat?26:22,.53);
}
function effects(dt){
  shake=Math.max(0,shake-dt*24);hitmark=Math.max(0,hitmark-dt);
  for(let i=fallen.length-1;i>=0;i--){
    const f=fallen[i];f.life-=dt;
    if(f.life<0){fallen.splice(i,1);continue}
    const t=1-f.life/.32;
    c.save();c.globalAlpha=1-t*t;c.translate(f.x,f.y);c.rotate(t*1.55);c.scale(1-t*.35,1-t*.35);c.translate(-f.x,-f.y);zombie(game,f.z);c.restore()
  }
  for(let i=rings.length-1;i>=0;i--){
    const o=rings[i];o.t-=dt;if(o.t<0){rings.splice(i,1);continue}
    const p=1-o.t/o.life;c.globalAlpha=1-p*p;dot(o.x,o.y,o.r*(.25+.75*Math.sqrt(p)),null,o.col,o.width*(1-p)+1);c.globalAlpha=1
  }
  for(let i=flares.length-1;i>=0;i--){
    const f=flares[i];f.t-=dt;
    if(f.t<0){flares.splice(i,1);continue}
    local(f.x,f.y,.8+f.t*4,f.a,()=>{
      glow(5,0,63,'#ffda3299');
      flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');
      flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')
    })
  }
  for(let i=particles.length-1;i>=0;i--){
    let p=particles[i];p.t-=dt;
    if(p.t<0){particles.splice(i,1);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*700;p.a+=dt*8;
    local(p.x,p.y,Math.min(1,p.t*6),p.a,()=>{
      if(p.kind==='cap')helmet(p.type);
      else if(p.kind==='case')rect(-5,-2,10,4,'#ffd95f','#873900',1,1);
      else rect(-p.r/2,-p.r/2,p.r*1.45,p.r,p.col,INK,.8,1)
    })
  }
  for(let i=words.length-1;i>=0;i--){
    let o=words[i];o.t-=dt;
    if(o.t<0){words.splice(i,1);continue}
    let t=1-o.t/o.life;
    local(clamp(o.x,58,game.W-58),o.y-t*48,1+.17*Math.sin(Math.min(1,t*5)*PI),-.085,()=>{
      c.globalAlpha=Math.min(1,o.t*4);label(o.str,0,0,o.size,o.col)
    })
  }
}
function bossBar(g){
  const list=g.enemies.filter(z=>z.k.boss&&z.hp>0);
  list.forEach((z,i)=>{
    const w=Math.min(520,g.W*.36),x=g.W/2-w/2,y=g.top+16+i*46;
    rect(x-5,y-5,w+10,26,INK,null,0,9);rect(x,y,w,16,'#4a1f2c',null,0,5);
    rect(x,y,Math.max(0,w*z.hp/z.hpMax),16,'#ff5545',null,0,5);rect(x+3,y+2,Math.max(0,w*z.hp/z.hpMax-6),4,'#ffa08c',null,0,2);
    if(z.armour>0)rect(x,y,w*z.armour/z.armourMax,16,'#a9c3dc',null,0,5);
    label(z.k.name.toUpperCase(),g.W/2,y+8,25,'#fff7da',INK,6)
  })
}
function drawScene(g,dt){
  const W=g.W,H=g.H;c=screenCtx;
  const jolt=shake*({full:1,low:.4,off:0})[settings.shake];
  c.save();if(jolt)c.translate((Math.random()*2-1)*jolt,(Math.random()*2-1)*jolt);
  c.drawImage(background,0,0,W,H);
  const p=g.player,S=g.scale;
  for(let i=0;i<26;i++){
    let x=((i*331)%W)+Math.cos(g.time*.5+i)*19,y=(i%2?g.end:g.top)+Math.sin(i*25+g.time*.65)*23;
    c.globalAlpha=.5+.45*Math.sin(i*43+g.time*1.8);
    dot(x,y,2,'#eefa82');glow(x,y,8,'#dcff5080')
  }
  c.globalAlpha=1;
  for(let i=0;i<LANES;i++)barricade(g,i);
  const actors=[...g.enemies,p].sort((a,b)=>(a===p?p.y:g.foot(a.lane))-(b===p?p.y:g.foot(b.lane)));
  oval(p.x,p.y,44*S,13*S,'#09292b80','#96fffa',3);
  oval(p.x,p.y,41*S,10*S,null,'#27ccca',2.2);
  for(let z of actors)if(z!==p&&z.x<W+90){
    const s=z.k.size*S;oval(z.x+2,g.foot(z.lane),34*s,9*s,'#0d2d3091');
    if(z.x<g.line){
      const y=g.foot(z.lane);
      rect(0,y-g.row*.86,12,g.row,'#ff433dc3');glow(0,y-g.row*.42,130,'#fa482d99');
    }
  }
  if(g.mode==='fight'||g.mode==='ready')aimGuide(g);
  for(let z of actors){
    if(z===p)player(g);
    else if(z.x<W+90)zombie(g,z)
  }
  if(g.mode==='ready'){
    local(p.x,p.y-(['top','duck','cat'].includes(g.outfit?.hat)||g.outfit?.hat==='none'&&['mohawk','knot','bunches'].includes(g.outfit.style)?174:154)*S+Math.sin(g.time*3)*3,S,0,()=>{
      label('YOU',0,-5,23,'#a3ffff',INK,4.5);
      path('M-9 11L9 11L0 21Z','#7efffb',INK,2.6)
    })
  }
  if(g.reload&&g.mode==='fight'){
    rect(p.x-36,p.y+17*S,72,11,INK,null,0,5);
    rect(p.x-33,p.y+17*S+3,66*(1-g.reload/g.gun.reload),5,'#ffd158',null,0,3)
  }
  for(const b of g.bullets){
    let length=clamp(b.life*b.speed,7,Math.min(69,b.speed*.026));
    local(b.x,b.y,1,Math.atan2(b.dy,b.dx),()=>{
      let trail=c.createLinearGradient(-length,0,0,0);trail.addColorStop(0,'#ffc72a00');trail.addColorStop(1,b.color);
      const r=b.id===6?4.5:b.id===1?2.7:3.7;
      seg(-length,0,0,0,trail,r*2);seg(-length*.72,0,0,0,'#fffaaf',r);oval(-2,0,6,r,'#fffee2',b.color,1.3)
    })
  }
  for(const b of g.globs){
    const S2=S*(1+.12*Math.sin(b.t*30));
    oval(b.x,g.foot(b.lane),15*S,4*S,'#0d2d3066');glow(b.x,b.y,34*S,'#c9ff4a88');
    dot(b.x+12*S,b.y-4*S,5*S,'#8fd42a',INK,2);dot(b.x,b.y,11*S2,'#b9ef36',INK,3);dot(b.x-3*S,b.y-4*S,3.4*S,'#f5ffb8')
  }
  effects(dt);
  c.drawImage(foreground,0,H-205,W,205);
  bossBar(g);
  c.restore();
  if(!overlay&&(g.mode==='ready'||g.mode==='fight')&&(!touch||g.mode==='ready'||rightPointer!==null)&&!overButton){
    let {x,y}=g.aim;
    spreadMarks(g);
    cross(x,y,15*({small:.72,medium:1,large:1.4})[settings.cross]+Math.min(11,g.bloom*1.8+g.player.walk*g.gun.moving),hitmark>0?markColor:crossColours[settings.colour]);
    if(hitmark>0)for(let i=0;i<4;i++)local(x,y,1,i*PI/2+PI/4,()=>seg(6,0,12,0,markColor,3.6))
  }
}

// ---------- settings.js ----------
// The game used to have another name. Bring saves from then across, once.
try{
  for(const key of Object.keys(localStorage)){
    if(!key.startsWith('deadshift.'))continue;
    const now='corpsecontrol.'+key.slice(10);
    if(localStorage.getItem(now)===null)localStorage.setItem(now,localStorage.getItem(key));
    localStorage.removeItem(key)
  }
}catch{}
// Player settings. Every row on the settings screen comes from this list.
const settingList=[
  ['sound','Sound',[['on','On'],['off','Off']]],
  ['volume','Volume',null],
  ['shake','Screen shake',[['full','Full'],['low','Low'],['off','Off']]],
  ['numbers','Hit numbers',[['on','On'],['off','Off']]],
  ['progress','Challenge progress',[['corner','Bottom left'],['player','Above player'],['off','Off']]],
  ['toasts','Unlock pop-ups',[['on','On'],['off','Off']]],
  ['hints','Key hints',[['on','On'],['off','Off']]],
  ['cross','Crosshair size',[['small','Small'],['medium','Medium'],['large','Large']]],
  ['colour','Crosshair colour',[['cream','Cream'],['green','Green'],['pink','Pink'],['cyan','Cyan']]],
  ['touch','Touch controls',[['auto','Auto'],['on','On'],['off','Off']]],
  ['blur','Pause when you click away',[['on','On'],['off','Off']]],
  ['fps','Show FPS',[['on','On'],['off','Off']]],
  ['screen','Fullscreen',null]
];
const crossColours={cream:'#fffde7',green:'#a6ff4d',pink:'#ff7fb8',cyan:'#6ff2ff'};
const settings={volume:100,shake:'full',numbers:'on',progress:'corner',toasts:'on',hints:'on',cross:'medium',colour:'cream',touch:'auto',blur:'on',fps:'off'};
try{
  const saved=JSON.parse(localStorage.getItem('corpsecontrol.settings.v1'))||{};
  for(const [key,,choices] of settingList){
    if(choices?.some(c=>c[0]===saved[key]))settings[key]=saved[key];
  }
  if(Number.isInteger(saved.volume))settings.volume=Math.max(0,Math.min(100,saved.volume));
}catch{}
function saveSettings(){try{localStorage.setItem('corpsecontrol.settings.v1',JSON.stringify(settings))}catch{}}
function wantsTouch(){
  if(settings.touch!=='auto')return settings.touch==='on';
  return matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
}
let fpsFrames=0,fpsSince=0;
function showFps(){
  const el=$('perf'),now=performance.now();fpsFrames++;
  if(el.hidden===(settings.fps==='on'))el.hidden=settings.fps!=='on';
  if(now-fpsSince<400)return;
  if(settings.fps==='on')el.textContent=Math.round(fpsFrames*1000/(now-fpsSince))+' FPS';
  fpsFrames=0;fpsSince=now
}

// ---------- records.js ----------
// Lifetime stats, challenges, feats, Cred tokens and the local leaderboards.
// Stats are one flat map of name -> number, so saving, merging and adding new ones stays simple.
const zombieNames=['Walkers','Sprinters','Security','Bruisers','Soldiers','Tanks','Crawlers','Spitters','Bloaters','Riot zombies','Screamers','Chef Cleaver','Mother Maggot','Ironskull','The Gravekeeper'];
const gunNames=['Pistol','Vector','Desert Eagle','Huntsman','AK-47','M4A1','M700','M249','Minigun'];
const isMax=k=>k.startsWith('max.');
const cleanStats=raw=>{
  const out={};
  if(raw&&typeof raw==='object')for(const [k,v] of Object.entries(raw)){
    if(/^[a-z0-9.]{1,40}$/i.test(k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0)out[k]=v;
  }
  return out;
};
const mergeStats=(into,log)=>{
  for(const [k,v] of Object.entries(log))into[k]=isMax(k)?Math.max(into[k]||0,v):(into[k]||0)+v;
  return into;
};
// ---------- Challenges: five levels each ----------
const credPerLevel=[1,2,4,7,12],skillCred=[3,6,10,16,25];
const challengeList=[
  // group, id, name, what to do, stat, five targets
  ['Combat','fire','Trigger Happy','Fire # bullets','shots',[1000,5000,15000,40000,100000]],
  ['Combat','land','On Target','Hit something with # bullets','hits',[750,3500,10000,28000,70000]],
  ['Combat','heads','Headhunter','Land # headshots','heads',[250,1000,4000,10000,25000]],
  ['Combat','kills','Undertaker','Kill # zombies','kills',[1000,2000,5000,7500,10000]],
  ['Combat','headkills','Clean Cut','Get # kills with a headshot','headkills',[250,750,2000,4000,7000]],
  ['Combat','legs','Kneecapper','Shoot # legs','legs',[100,500,1500,4000,10000]],
  ['Combat','combo','Chain Reaction','Reach a combo of #','max.combo',[5,10,20,35,50]],
  ['Combat','last','Down to the Wire','Get # kills with the last round in the magazine','lastkill',[10,40,120,300,750]],
  ['Combat','blast','Splash Zone','Kill # zombies with Bloater blasts','blastkills',[10,50,150,400,1000]],
  ['Combat','pierce','Two Birds, One Bullet','Kill # zombies with sniper rounds that already went through another','pierced',[15,60,200,600,1500]],
  ['Combat','reload','Click Clack','Reload # times','reloads',[100,500,1500,4000,10000]],
  ['Survival','waves','Night Shift','Survive # waves','waves',[25,75,200,500,1000]],
  ['Survival','deep','Deep into the Night','Clear wave # in one run','max.wave',[8,12,18,25,35]],
  ['Survival','games','Regular','Finish # runs','games',[5,20,50,120,250]],
  ['Survival','perfect','Not a Scratch','Clear # waves without the sandbags being touched','perfect',[10,40,120,300,700]],
  ['Survival','boss','Head of State','Kill # bosses','bosses',[2,8,25,60,150]],
  ['Survival','inside','Behind the Line','Kill # zombies that got past the sandbags','inside',[25,100,300,800,2000]],
  ['Money','earn','Blood Money','Earn $#','cash',[10000,50000,250000,1000000,4000000]],
  ['Money','spend','Retail Therapy','Spend $#','spent',[8000,40000,200000,800000,3000000]],
  ['Money','fix','Handyman','Repair the sandbags # times','buy.repair',[20,80,250,700,1500]],
  ['Money','fit','Gunsmith','Fit # weapon upgrades','mods',[10,40,120,300,700]],
  ...[0,1,6,2,7,8,3,9,5,10,4].map((type,i)=>['Zombies','z'+type,
    ['Dead Man Walking','Speed Limit','Pest Control','You\'re Fired','Say It, Don\'t Spray It','Pop Goes the Zombie','Heavy Lifting','Riot Act','Tank Buster','Quiet, Please','At Ease'][i],
    'Kill # '+zombieNames[type].toLowerCase(),'z'+type,
    type===0?[500,1500,3500,7000,12000]:type===5||type===10?[10,40,120,300,700]:[50,200,600,1500,3000]]),
  ...guns9().map(([name,title],i)=>['Weapons','g'+i,title,'Kill # zombies with the '+name,'g'+i+'.kills',
    i<2?[250,750,2000,4000,7500]:i<5?[150,500,1500,3000,6000]:[100,400,1200,2500,5000]]),
  // Skill: these ask for how you play, not how long
  ['Skill','unbroken','Unbroken','Reach a combo of #','max.combo',[40,55,75,100,130]],
  ['Skill','marksman','Marksman','Land # headshots in a row without a miss or a body shot','max.streak',[30,60,100,175,300]],
  ['Skill','deadeye','Dead Eye','Clear # waves from wave 5 on without missing a shot','deadeye',[2,8,25,60,150]],
  ['Skill','sheet','Clean Sheet','Clear # waves from wave 10 on with the sandbags untouched','cleanlate',[2,10,30,80,200]],
  ['Skill','sidearm','Sidearm Only','Clear wave # firing nothing but the Pistol','max.pistolwave',[7,9,11,13,15]],
  ['Skill','factory','Factory Fresh','Clear wave # without buying a weapon upgrade','max.stockwave',[8,10,12,14,17]],
  ['Skill','budget','Tight Budget','Clear wave # without spending any cash','max.thriftwave',[5,6,7,8,9]],
  ['Skill','bouncer','Bouncer','Kill # bosses before they touch the sandbags','bounced',[5,20,50,120,250]],
  ['Skill','hands','Quick Hands','Shoot # zombies dead inside five seconds','max.rush',[10,13,16,20,25]],
  ['Skill','skewer','Skewer','Kill # zombies with one sniper round','max.skewer',[2,3,4,5,6]],
  ['Skill','onelife','One Life','Clear wave # without using a continue','max.purewave',[12,15,18,22,28]],
  ['Skill','jackpot','Jackpot','Earn $# from a single kill','max.kill',[200,600,1500,3000,6000]]
].map(([group,id,name,text,stat,goals])=>({group,id,name,text,stat,goals,cred:group==='Skill'?skillCred:credPerLevel}));
function guns9(){
  const titles=['Old Faithful','Bullet Hose','Hand Cannon','Hunting Season','Workhorse','Standard Issue','Long Distance Call','Suppressing Fire','Spin Class'];
  return gunNames.map((n,i)=>[n,titles[i]]);
}
// ---------- Feats: one-off achievements. The ids are stable so they can become Steam achievements. ----------
const feats=[
  ['spin','360 No Scope!','Do a full spin, then get a headshot kill with an unscoped M700 or Huntsman',12],
  ['crawler','Walker? More Like Crawler','Kill a zombie using only leg shots until it drops to a crawl',5],
  ['double','Hat-trick','Shoot three zombies dead inside half a second',4],
  ['buzzer','Too Close for Comfort','Kill a zombie one step from the left edge',4],
  ['pop3','Party Popper','Kill three zombies with one Bloater blast',8],
  ['spitback','Not Today','Shoot a Spitter\'s acid out of the air',3],
  ['perfectaim','Nothing Wasted','Clear wave 5 or later without missing a single shot',8],
  ['allheads','Headcase','Clear wave 5 or later with nothing but headshot kills',8],
  ['untouched','Good Fences','Clear wave 12 or later without the sandbags being touched',10],
  ['pistol','Old School','Clear wave 10 having only ever fired pistols',14],
  ['saver','Tight Wallet','Clear wave 6 without spending a penny',8],
  ['ruins','Who Needs Walls?','Clear a wave with five or more sections breached',6],
  ['chef','Kitchen\'s Closed','Kill Chef Cleaver',3],
  ['mother','Mother\'s Day','Kill Mother Maggot',6],
  ['iron','Cracked It','Kill Ironskull',12],
  ['keeper','Dig Your Own','Kill The Gravekeeper',16],
  ['lastboss','Saved the Last Dance','Finish a boss with the last round in the magazine',14],
  ['mute','Library Rules','Kill a Screamer before it screams',5],
  ['shield','Mind the Gap','Kill a Riot zombie while its shield is still up',4],
  ['arsenal','Collector','Own all nine guns in one run',18],
  ['tuned','Fully Loaded','Fit all six upgrades to one gun',8],
  ['duck','Quack Shot','Kill 100 zombies while wearing the Duck hat',8],
  ['dressed','Dressed to Kill','Wear something you unlocked in every outfit slot',14],
  ['comeback','Back from the Dead','Pay to continue, then clear that wave',8],
  // Elite
  ['combo500','Unstoppable','Reach a combo of 150',40],
  ['curtain','Iron Curtain','Clear wave 10 with the sandbags untouched all run',25],
  ['surgeon','Surgeon','Clear wave 10 with every kill of the run a headshot',35],
  ['spotless','Spotless','Clear wave 8 without a single miss all run',35],
  ['duel','Pistols at Midnight','Kill Ironskull having only ever fired the Pistol',45],
  ['commando','Commando','Clear wave 12 without repairing or upgrading the sandbags',20],
  ['traffic','Traffic Control','Clear a stampede with the sandbags untouched',15],
  ['dawn','Dawn Breaks','Clear wave 30',50],
  ['party','House Party','Kill 15 zombies behind the sandbags in one wave and still clear it',15],
  ['onemag','No Time to Reload','Clear wave 5 or later without reloading',15],
  ['showoff','Show-off','Finish a boss with a 360 no scope headshot',35],
  ['swap','Swap Meet','Get headshot kills with four different guns inside six seconds',20]
].map(([id,name,text,cred])=>({id,name,text,cred}));
// ---------- Bonuses bought with tokens ----------
const bonusCap=25;
const bonuses=[
  ['head','Headshot damage',1],['dmg','Gun damage',.5],['rate','Fire rate',.5],['mag','Magazine size',1],
  ['reload','Reload speed',1],['spread','Tighter aim',1],['bloom','Recoil recovery',1],['cash','Cash per kill',1],
  ['wall','Sandbag health',1],['repair','Cheaper repairs',1],['move','Move speed',.5],['boss','Boss damage',1]
].map(([key,name,step])=>({key,name,step}));
// Each token costs a little more Cred than the one before it.
const tokenCost=n=>10+Math.floor(n*.5);
function tokensFor(cred){
  let n=0,used=0;
  while(used+tokenCost(n)<=cred)used+=tokenCost(n++);
  return {earned:n,into:cred-used,next:tokenCost(n)};
}
const levelOf=(ch,value)=>ch.goals.filter(g=>value>=g).length;
function credOf(get){
  let cred=0;
  for(const ch of challengeList)for(let i=levelOf(ch,get(ch.stat));i>0;i--)cred+=ch.cred[i-1];
  for(const f of feats)if(get('feat.'+f.id))cred+=f.cred;
  return cred;
}
const tokensUsed=p=>Object.values(p.tokens||{}).reduce((a,n)=>a+n,0);
function buffOf(p){
  const out={...noBuff};
  for(const {key,step} of bonuses)if(!p.off?.includes(key))out[key]=(p.tokens?.[key]||0)*step/100;
  return out;
}
function readRecords(data,p){
  p.stats=cleanStats(data.stats);
  p.tokens={};
  for(const b of bonuses){
    const n=data.tokens?.[b.key];
    if(Number.isSafeInteger(n)&&n>0)p.tokens[b.key]=Math.min(bonusCap,n);
  }
  p.off=Array.isArray(data.off)?bonuses.map(b=>b.key).filter(k=>data.off.includes(k)):[];
  p.boards={};
  for(const {key} of boards){
    const list=Array.isArray(data.boards?.[key])?data.boards[key]:[];
    p.boards[key]=list.filter(e=>e&&Number.isFinite(e.v)&&e.v>0).map(e=>({v:e.v,wave:e.wave|0,at:Number(e.at)||0,c:e.c|0,g:e.g|0})).slice(0,5);
  }
}
// ---------- Leaderboards: each run can appear once on each board ----------
const boards=[
  {key:'score',name:'High score',read:r=>r.score},
  {key:'combo',name:'Best combo',read:r=>r.best},
  {key:'cash',name:'Cash in one run',read:r=>r.earnings},
  {key:'hit',name:'Cash from one kill',read:r=>r.topKill}
];
function enterBoards(p,run,at){
  const placed={};
  if(run.legacy)return placed; // Started under the old prices, so it would not be a fair entry
  for(const {key,read} of boards){
    const v=read(run);if(!v)continue;
    const entry={v,wave:run.done,at,c:run.continues,g:run.topGun};
    const list=[...p.boards[key],entry].sort((a,b)=>b.v-a.v).slice(0,5);
    p.boards[key]=list;const i=list.indexOf(entry);if(i>=0)placed[key]=i+1;
  }
  return placed;
}
// ---------- Watches a run and turns its events into stats and feats ----------
class Tracker {
  constructor(){this.log={};this.dirty=true;this.streak=0;this.newWave()}
  newWave(){this.wave={shots:0,hits:0,miss:0,kills:0,heads:0,hurt:false,lastKill:-9,older:-9,inside:0,reloads:0,rush:[],hands:[]}}
  add(k,n=1){if(n>0){this.log[k]=(this.log[k]||0)+n;this.dirty=true}}
  top(k,n){if(n>(this.log[k]||0)){this.log[k]=n;this.dirty=true}}
  feat(id){this.add('feat.'+id)}
  on(kind,d,g){
    const w=this.wave;
    switch(kind){
      case 'start':this.newWave();break;
      case 'shot':this.add('shots');this.add('g'+d.g.id+'.shots');w.shots++;break;
      case 'miss':this.add('miss');w.miss++;this.streak=0;break;
      case 'impact':
        if(!d.through){this.add('hits');this.add('g'+d.id+'.hits');w.hits++}
        if(d.head){this.add('heads');this.add('g'+d.id+'.heads')}
        else if(d.zone==='legs')this.add('legs');else this.add('body');
        if(!d.through){this.streak=d.head?this.streak+1:0;this.top('max.streak',this.streak)}
        this.add('damage',Math.round(d.dmg));break;
      case 'splash':
        if(d.shot){this.add('hits');this.add('g'+d.id+'.hits');this.add('globs');w.hits++;this.feat('spitback')}break;
      case 'kill':this.kill(d,g);break;
      case 'chain':if(d.kills>=3)this.feat('pop3');break;
      case 'loading':this.add('reloads');w.reloads++;break;
      case 'wall':this.add('walldmg',Math.round(d.dmg));w.hurt=true;if(d.broken)this.add('breaches');break;
      case 'scream':break;
      case 'buy':
        this.add('spent',d.cost);
        this.add(d.what==='gun'?'buy.gun'+d.key:d.what==='mod'?'buy.mod.'+d.key:'buy.'+d.what);
        if(d.what==='mod'){this.add('mods');if(g.gun.mods.length>=6)this.feat('tuned')}
        if(d.what==='gun'&&guns.every(x=>g.ammo[x.id]!==undefined))this.feat('arsenal');
        break;
      case 'clear':this.clear(g);break;
      case 'over':this.add('lost');break;
    }
  }
  kill(d,g){
    const {z}=d,w=this.wave,t=z.type,id=d.id;
    this.add('kills');this.add('z'+t);w.kills++;
    if(id>=0){this.add('g'+id+'.kills');this.add('g'+id+'.k'+t)}
    this.add('cash',d.cash);this.top('max.kill',d.cash);this.top('max.combo',g.best);
    if(d.head){this.add('headkills');w.heads++;if(id>=0)this.add('g'+id+'.headkills')}
    if(d.through)this.add('pierced');
    if(d.blast)this.add('blastkills');
    if(d.last)this.add('lastkill');
    if(z.x<g.line){this.add('inside');w.inside++}
    if(g.combo>=150)this.feat('combo500');
    this.top('max.skewer',(d.through||0)+(d.blast?0:1));
    if(!d.blast){
      w.rush=w.rush.filter(t=>g.time-t<=5);w.rush.push(g.time);this.top('max.rush',w.rush.length);
      if(d.head){
        w.hands=w.hands.filter(h=>g.time-h.t<=6&&h.id!==id);w.hands.push({t:g.time,id});
        if(w.hands.length>=4)this.feat('swap');
      }
    }
    if(z.x<g.W*.065)this.feat('buzzer');
    if(z.legsOnly&&!z.k.boss)this.feat('crawler');
    if(d.head&&d.spun)this.feat('spin');
    if(!d.blast){
      if(g.time-w.older<=.5)this.feat('double');
      w.older=w.lastKill;w.lastKill=g.time;
    }
    if(z.k.boss){
      this.add('bosses');this.feat(['chef','mother','iron','keeper'][t-11]);
      if(d.last)this.feat('lastboss');
      if(!z.bit)this.add('bounced');
      if(d.head&&d.spun)this.feat('showoff');
      if(t===13&&g.fired===1&&!g.legacy)this.feat('duel');
    }
    if(t===10&&!z.screamed)this.feat('mute');
    if(t===9&&z.shield>0)this.feat('shield');
    if(g.outfit?.hat==='duck'){this.add('duck');if(this.log.duck>=100||(this.total?.('duck')||0)>=100)this.feat('duck')}
  }
  clear(g){
    const w=this.wave,n=g.wave;
    this.add('waves');this.top('max.wave',n);this.top('max.score',g.score);this.top('max.cash',g.earnings);
    if(!w.hurt){
      this.add('perfect');if(n>=12)this.feat('untouched');
      if(n>=10)this.add('cleanlate');if(isRush(n))this.feat('traffic');
    }
    if(!g.legacy){
      if(!g.continues)this.top('max.purewave',n);
      if(g.fired===1)this.top('max.pistolwave',n);
      if(!g.fitted)this.top('max.stockwave',n);
      if(!g.spent)this.top('max.thriftwave',n);
      if(n>=10&&!g.touched)this.feat('curtain');
      if(n>=10&&g.kills&&g.headkills>=g.kills)this.feat('surgeon');
      if(n>=8&&!g.missed)this.feat('spotless');
      if(n>=12&&!g.fixed)this.feat('commando');
    }
    if(n>=30)this.feat('dawn');
    if(w.inside>=15)this.feat('party');
    if(n>=5&&!w.reloads)this.feat('onemag');
    if(n>=5&&w.shots>=10&&!w.miss){this.feat('perfectaim');this.add('deadeye')}
    if(n>=5&&w.kills&&w.heads===w.kills)this.feat('allheads');
    if(n>=10&&g.fired===1&&!g.legacy)this.feat('pistol');
    if(n>=6&&!g.spent&&!g.legacy)this.feat('saver');
    if(g.wall.filter(h=>!h).length>=5)this.feat('ruins');
    if(g.revived===n)this.feat('comeback');
  }
}
if(typeof module==='object')module.exports={challengeList,feats,bonuses,boards,Tracker,tokensFor,credOf,levelOf,buffOf,mergeStats,cleanStats,readRecords,enterBoards,tokensUsed,credPerLevel,bonusCap};

// ---------- profile.js ----------
// One price per unlock. Perks and paint are independent of the clothes you wear.
const perks=[
  ['monocle','Terminator Monocle',14000,'15% longer aim line and 12% less spread.'],
  ['gloves','Military Tactical Gloves',7500,'Spend 10% less time reloading any weapon.'],
  ['sneakers','Fancy Sneakers',4000,'Move 5% faster in every direction.'],
  ['patch','Field Repair Kit',5500,'Pay 15% less to repair sandbags, rounded up.'],
  ['rounds','Hot Powder',9000,'Bullets travel 10% faster with every gun.'],
  ['steady','Steady Hands',11000,'Weapon bloom settles 15% faster between bursts.']
].map(([key,name,cost,description])=>({key,name,cost,description}));
// Rarity sets the price: the stranger the item, the longer you save.
const rarities={
  common:['Common',1200],uncommon:['Uncommon',2500],rare:['Rare',5000],epic:['Epic',10000],legendary:['Legendary',20000],mythic:['Mythic',50000],challenge:['Challenge',0]
};
const [C,U,R,E,L]=['common','uncommon','rare','epic','legendary'];
// key, name, rarity (none = free), rank reward. The first piece in each slot is the default look,
// and only that and the two survivors are free.
const wardrobe={
  survivor:['Survivor',['andrew','Andrew'],['charlotte','Charlotte']],
  skin:['Head',['sun','Fair'],['porcelain','Porcelain',C],['honey','Honey',C],['umber','Umber',C],['espresso','Espresso',C],['ghoul','Undead',L]],
  style:['Hairstyles',['own','Short crop'],['messy','Messy',C],['curls','Curls',C],['ponytail','Ponytail',C],['bob','Curtains',C],['bald','Bald',C],['mullet','Mullet',U],['plait','Plait',U],['knot','Top knot',U],['bunches','Bunches',U],['dreads','Dreadlocks',R],['mohawk','Mohawk',R]],
  hair:['Hair colour',['brown','Dark brown'],['black','Jet black',C],['gold','Blond',C],['ginger','Ginger',C],['silver','Silver fox',U],['pink','Bubblegum',R]],
  hat:['Hat',['cap','Red cap'],['none','Bare head',C],['duck','Duck hat',E],['top','Top hat',R],['helmet','Army helmet',R],['cat','Kitty ears',E]],
  face:['Expression',['focus','Focused'],['smile','Cheeky',C],['panic','Panic',C],['grit','Gritted teeth',C],['sleep','Half asleep',U],['wink','Wink',C]],
  eyes:['Glasses',['none','No glasses'],['specs','Readers',C],['sun','Shades',U],['goggles','Swim goggles',R],['mono','Cyber eye',L],['star','Star specs',E]],
  beard:['Facial hair',['none','Full beard'],['shave','Clean shave',C],['tache','Fake moustache',C],['goatee','Goatee',C],['beard','Lumberjack',U],['whiskers','Silver whiskers','',2]],
  top:['Tops',['coat','Blue coat'],['hood','Hoodie',C],['tee','Striped tee',C],['vest','Army vest',R],['bare','Shirtless',U],['suit','Dinner jacket',E]],
  chest:['Neckwear',['scarf','Scarf'],['none','No accessory',C],['tie','Silk tie',C],['ammo','Bandolier',R],['tags','Dog tags',U],['bow','Bow tie',U]],
  arms:['Arms',['none','No accessory'],['float','Swim armbands',R],['armor','Shoulder pads',E],['captain','Captain band',C],['parrot','Pirate parrot','',5],['flame','Ghost flame','',10]],
  legs:['Bottoms',['jeans','Jeans'],['shorts','Beach shorts',C],['sweats','Joggers',C],['army','Camo trousers',U],['smart','Suit trousers',U],['disco','Disco pants',E]],
  knees:['Knees',['none','No pads'],['pads','Knee pads',C],['riot','Riot guards',R],['neon','Neon pads',U]],
  shoes:['Footwear',['boots','Trail boots'],['heels','High heels',R],['wellies','Wellies',C],['smart','Smart shoes',C],['skates','Roller skates',L],['kicks','High-tops',U]]
};
// Headhunter is earned on each gun separately and cannot be bought.
const headhunterGoals=[2500,2500,2500,2500,2500,1000,1000,1000,1000];
const finishes=[
  ['stock','Factory',''],
  ['slime','Toxic drip',R,'#a1e335','#edff74','#294442','#41995f'],
  ['pop','Sugar rush',R,'#ff63ac','#ffdf70','#7b418f','#6ce6e8'],
  ['frost','Black ice',E,'#46cfea','#dbffff','#25356b','#447bb9'],
  ['ember','Afterburn',E,'#fc582b','#ffcf4b','#432641','#a43530'],
  ['royal','Solid gold',L,'#ffb322','#fff7af','#65422e','#e28922'],
  ['diamond','Diamond','mythic','#a9e6fb','#ffffff','#3c6fa8','#d4c9ff'],
  ['headhunter','Headhunter','challenge','#343a4c','#ff5a4a','#171b27','#7d1f2b']
].map(([key,name,rarity,...palette])=>({key,name,rarity,need:key==='headhunter'?headhunterGoals:null,cost:key==='royal'?30000:rarity?rarities[rarity][1]:0,palette}));
const catalog={perk:perks,paint:finishes};
for(const [slot,[label,...choices]] of Object.entries(wardrobe)){
  catalog[slot]=choices.map(([key,name,rarity='',rank=0])=>({key,name,rarity,cost:rarity?rarities[rarity][1]:0,rank}));
}
const rewards=Object.entries(catalog).flatMap(([slot,items])=>
  items.filter(i=>i.rank).map(i=>({...i,slot}))).sort((a,b)=>a.rank-b.rank);
const numberOfGuns=9;
function owns(profile,slot,item,id=0){
  if(item.need)return (profile.stats['g'+id+'.headkills']||0)>=item.need[id];
  if(item.rank)return rankFor(profile.lifetime).level>=item.rank;
  return !item.cost||profile.unlocks.includes(slot+'.'+item.key);
}
function selection(profile,slot,id=0){
  return slot==='paint'?profile.paint[id]:profile.outfit[slot];
}
function readProfile(data={}){
  if(!data||typeof data!=='object')data={};
  // Their names in version 0.6
  const renamed={max:'andrew',billie:'charlotte'}[data.outfit?.survivor];
  if(renamed)data={...data,outfit:{...data.outfit,survivor:renamed}};
  // Up to 0.6.1 every hair colour came with one fixed style. Keep the look, and everything bought.
  const old=data.outfit;
  if(old&&typeof old==='object'&&old.style===undefined&&Array.isArray(data.unlocks)){
    const bundled={black:['curls'],gold:['ponytail','plait'],silver:['mullet'],pink:['mohawk','bunches'],bald:['bald']};
    const kept=Object.keys(bundled).filter(k=>data.unlocks.includes('hair.'+k)).flatMap(k=>bundled[k].map(s=>'style.'+s));
    const worn=Object.hasOwn(bundled,old.hair)?bundled[old.hair]:['own'];
    data={...data,unlocks:[...data.unlocks,...kept,...(kept.length?['hat.none']:[])],outfit:{...old,style:old.survivor==='charlotte'&&worn[1]||worn[0]}}
  }
  const p={unlocks:[],outfit:{},paint:[],checkpoint:data.checkpoint||null};
  readRecords(data,p);
  for(const key of ['bits','lifetime','runs','kills','best','cleared']){
    p[key]=Number.isSafeInteger(data[key])&&data[key]>=0?data[key]:0;
  }
  for(const [slot,choices] of Object.entries(catalog)){
    for(const item of choices){
      const token=slot+'.'+item.key;
      if(item.cost&&Array.isArray(data.unlocks)&&data.unlocks.includes(token))p.unlocks.push(token);
    }
    const valid=(key,id=0)=>choices.find(i=>i.key===key&&owns(p,slot,i,id))?.key||choices[0].key;
    if(slot==='paint')p.paint=Array.from({length:numberOfGuns},(_,i)=>valid(data.paint?.[i],i));
    else if(slot!=='perk')p.outfit[slot]=valid(data.outfit?.[slot]);
  }
  return p
}
function acquire(p,slot,key,id=0){
  if(!Object.hasOwn(catalog,slot)||!Number.isInteger(id)||id<0||id>=numberOfGuns)return false;
  const item=catalog[slot].find(i=>i.key===key);
  if(!item)return false;
  if(!owns(p,slot,item,id)){
    if(item.rank||item.need||p.bits<item.cost)return false;
    p.bits-=item.cost;p.unlocks.push(slot+'.'+key)
  }else if(slot==='perk'||selection(p,slot,id)===key)return false;
  if(slot==='paint')p.paint[id]=key;
  else if(slot!=='perk')p.outfit[slot]=key;
  if(slot==='style'){
    // Any new hairstyle includes going without a hat, or nobody would see it.
    if(key!=='own'&&!p.unlocks.includes('hat.none'))p.unlocks.push('hat.none');
    if(p.unlocks.includes('hat.none'))p.outfit.hat='none'
  }
  return true
}
function payout(run){
  const waves=run.done*12,bosses=(run.bosses||0)*25,kills=Math.round(run.kills*.75),base=waves+kills+bosses,percent=Math.min(50,run.best);
  const bonus=Math.round(base*percent/100);
  return {waves,kills,bosses,percent,bonus,total:base+bonus}
}
// The saved run count identifies the open run. Retiring it and clearing the
// checkpoint belong to the same storage write, including on a voluntary exit.
function settle(p,run,expected,at=Date.now()){
  if(p.runs!==expected||run.mode!=='over')return null;
  const receipt=payout(run);
  receipt.fromRank=rankFor(p.lifetime).level;receipt.placed=enterBoards(p,run,at);
  mergeStats(p.stats,{games:1,bits:receipt.total});
  p.checkpoint=null;p.runs++;p.kills+=run.kills;
  p.best=Math.max(p.best,run.best);p.cleared=Math.max(p.cleared,run.done);
  p.bits+=receipt.total;p.lifetime+=receipt.total;
  receipt.toRank=rankFor(p.lifetime).level;
  return receipt
}
function rankFor(total){
  // First promotion costs 500 lifetime Bits, then 1,000, 1,500 and so on.
  const level=Math.floor((1+Math.sqrt(1+4*total/250))/2);
  const titles=['Rookie','Lookout','Sentry','Sharpshooter','Sergeant','Veteran','Captain','Commander','Warden','Legend'];
  const start=250*(level-1)*level,next=start+500*level;
  return {level,title:titles[Math.min(titles.length,level)-1],start,next}
}
if(typeof module==='object')module.exports={rarities,catalog,perks,rewards,wardrobe,finishes,readProfile,owns,selection,acquire,payout,settle,rankFor};

// ---------- outfit.js ----------
const complexions={
  sun:['#ffc797','#e88f5f','#ffe2ba'],porcelain:['#ffe1bc','#db9d86','#fff4cf'],
  honey:['#dc8e52','#aa5034','#ffbb75'],umber:['#a5603b','#72322b','#d7804a'],
  espresso:['#744437','#462029','#ae6b4e'],ghoul:['#9acc57','#5a893e','#dff58b']
};
const hairColors={brown:['#63342a','#a65b34'],black:['#252334','#4f4c6c'],gold:['#e5932b','#ffea61'],ginger:['#c4551f','#ff9a4a'],silver:['#97a1b3','#f8fbff'],pink:['#d62e79','#ff83c4']};
const clothes={
  coat:['#489ed6','#255685','#86e2fb'],hood:['#984bc8','#5c3193','#e8adff'],
  tee:['#f6e8ca','#b5333d','#fff'],vest:['#778343','#475136','#bbcc72'],
  suit:['#32394c','#191e2f','#78829a']
};
const charlotte=o=>o.survivor==='charlotte';
// Their own dark brown each, and their own eyes. Every other shade is shared.
const ownHair={andrew:['#3a2721','#6f4a3a'],charlotte:['#4c2e27','#85543f']},eyeColors={andrew:'#86abbd',charlotte:'#9a6238'};
const hairTone=o=>o.hair==='brown'?ownHair[o.survivor]||ownHair.andrew:hairColors[o.hair];
// ---------- Hair ----------
// Every style comes in every colour. Each one is drawn in up to four layers: behind the head,
// on the sides (which still shows under a hat), on top, and in front of the ear.
function plait(points,tone,tie){
  const [base,light]=tone,[x,y]=points[points.length-1];
  for(const [px,py,r] of points){
    oval(px,py,r,r*.8,base,INK,3,-.35);
    line('M'+(px-r*.45)+' '+(py-1)+'Q'+px+' '+(py+r*.35)+' '+(px+r*.45)+' '+(py-3),light,2.3)
  }
  path('M'+(x-5)+' '+(y+7)+'L'+(x-9)+' '+(y+21)+'L'+x+' '+(y+17)+'L'+(x+7)+' '+(y+20)+'L'+(x+5)+' '+(y+7)+'Z',base,INK,2.8);
  rect(x-6,y+5,12,6,tie,INK,2.2,2)
}
function dread(d,tone,x,y,bead){
  line(d,INK,10.5);line(d,tone[0],6);line(d,tone[1],1.5);
  if(bead)rect(x-4,y-6,8,6,'#ffc233',INK,1.8,1.5)
}
function hairBehind(o,time){
  const tone=hairTone(o),[base,light]=tone,her=charlotte(o),bare=o.hat==='none';
  if(o.style==='knot'&&bare){
    const [x,y,r]=her?[-9,-47,13]:[-20,-41,11];
    dot(x,y,r,base,INK,3.4);line('M'+(x-r*.5)+' '+(y+2)+'Q'+(x-2)+' '+(y-r*.8)+' '+(x+r*.45)+' '+(y-2)+'M'+(x-3)+' '+(y+r*.45)+'Q'+(x+3)+' '+y+' '+(x+r*.6)+' '+(y+4),light,2.2)
  }
  local(-22,-6,1,Math.sin(time*2.6)*.05,()=>{
    switch(o.style){
      case 'messy':
        if(!her)break;
        path('M4 -14Q-14 -16 -19 2L-27 10L-20 17L-28 27L-18 31L-22 42L-10 38L-2 45L6 33L10 2Z',base,INK,3.4);
        line('M-9 0Q-19 12 -15 24M-4 10Q-9 22 -5 34',light,2.8);break;
      case 'curls':
        for(const [x,y,r] of her?[[-4,-8,13],[-14,4,13],[-19,18,13],[-17,33,13],[-6,42,12],[3,32,12],[-4,16,13]]:[[-5,-8,11],[-10,4,11],[-7,15,10]]){dot(x,y,r,base,INK,3);dot(x-4,y-3,3.6,light)}
        break;
      case 'ponytail':
        if(her){
          path('M2 -6Q-20 -10 -25 6Q-31 22 -25 35Q-22 47 -33 57Q-10 58 -4 42Q2 27 -3 14L4 8Z',base,INK,3.5);
          line('M-15 4Q-22 20 -16 35Q-14 43 -18 50M-7 14Q-10 24 -8 36',light,2.7)
        }else{
          path('M0 -9Q-18 -11 -21 3Q-22 20 -31 27Q-8 32 -3 10Z',base,INK,3.2);
          line('M-11 0Q-13 14 -20 23',light,2.6)
        }
        dot(-4,-3,5,'#f15365',INK,2);break;
      case 'bob':
        if(!her)break;
        path('M4 -16Q-17 -14 -19 10Q-22 26 -18 39Q-5 45 9 38L10 0Z',base,INK,3.5);
        line('M-11 2Q-15 20 -12 33',light,2.6);break;
      case 'mullet':
        if(her){
          path('M4 -16Q-22 -14 -22 14L-27 57L-16 51L-9 59L0 50L8 36L8 0Z',base,INK,3.5);
          line('M-14 2L-18 46M-5 6L-8 46',light,2.8)
        }else{
          path('M2 -10Q-14 -4 -14 10L-22 34L-14 32L-14 43L-5 36L2 44L6 34L12 38L12 4Z',base,INK,3.3);
          line('M-6 6L-12 28M2 10L-1 34',light,2.6)
        }
        break;
      case 'plait':
        plait(her?[[-9,8,11],[-14,20,10.5],[-17,32,10],[-18,43,9]]:[[-12,5,10.5],[-18,15,10],[-22,26,9.5]],tone,'#f15365');break;
      case 'bunches':
        local(0,0,her?1:.82,0,()=>{
          path('M2 -10Q-18 -32 -33 -16Q-44 2 -36 26L-29 15L-24 31L-17 16L-9 24L-8 6L3 2Z',base,INK,3.4);
          line('M-10 -10Q-28 -14 -29 6M-14 -2Q-21 4 -20 14',light,3);star(-3,-5,7,'#ffe02e')
        });break;
      case 'dreads':{
        const L=her?56:33;
        for(const [i,x] of [-25,-19,-12,-4,4].entries()){
          const y=L-[13,3,0,1,5][i];
          dread('M'+(-6+i*3)+' '+(-9+i*2)+'Q'+(x-3)+' '+(y*.3)+' '+x+' '+y,tone,x,y,i%2===1)
        }
        break
      }
      case 'own':
        if(!her)break;
        path('M6 -16Q-15 -14 -17 12Q-20 36 -17 58Q-6 65 6 60Q12 40 12 2Z',base,INK,3.5);
        line('M-10 4Q-13 30 -11 52M-3 12Q-6 34 -3 54',light,2.6)
    }
  });
}
// Falls over Charlotte's ear, so it goes on after it.
function hairInFront(o,time){
  if(!charlotte(o))return;
  const tone=hairTone(o),[base,light]=tone;
  local(-17,-12,1,Math.sin(time*2.6+.6)*.03,()=>{
    // No outline along the top, so it joins the rest of her hair
    if(o.style==='own'){
      flat('M-8 -1Q4 -8 10 0Q8 14 10 30Q10 48 14 61Q5 69 -7 64Q-13 40 -11 14Z',base);
      line('M10 0Q8 14 10 30Q10 48 14 61Q5 69 -7 64Q-13 40 -11 16',INK,3);
      line('M-4 6Q-6 30 -1 57M3 5Q1 28 6 53',light,2.2)
    }else if(o.style==='bob'){
      flat('M-9 0Q4 -8 10 0Q9 16 15 31Q17 38 21 42Q6 50 -10 43Q-14 24 -11 10Z',base);
      line('M10 0Q9 16 15 31Q17 38 21 42Q6 50 -10 43Q-14 26 -12 14',INK,3);
      line('M-5 6Q-8 24 -4 38M3 5Q2 22 9 38',light,2.2)
    }else if(o.style==='dreads'){
      dread('M-2 0Q-7 24 -4 46',tone,-4,46,false);dread('M5 -1Q2 24 6 50',tone,6,50,true)
    }
  });
}
function hairSides(o){
  const [base,light]=hairTone(o),her=charlotte(o);
  if(o.style==='mohawk'){
    // Shaved close
    c.save();c.globalAlpha*=.5;flat('M-22 9Q-28 0 -26 -14L-18 -24L-1 -24Q-9 -16 -9 -4L-14 5Z',base);c.restore();return
  }
  if(her){
    if(o.hat==='none')return;
    path('M-27 9Q-36 0 -32 -18L-22 -25L-3 -17Q-5 -6 -11 -5Q-9 7 -13 15Q-20 14 -21 6Z',base,INK,3.2);
    line('M-26 -12Q-28 -4 -24 3',light,2.4)
  }else if(o.style==='messy'||o.style==='mullet'){
    path('M-26 10L-32 14L-31 0L-36 3L-31 -17L-23 -23L-5 -15L-9 -1L-15 -4L-13 12L-18 10L-16 20L-26 17Z',base,INK,3.5);
    flat('M-27 -5L-28 -14L-12 -13L-20 -7L-19 -1Z',light)
  }else{
    path('M-24 15Q-33 8 -32 -8L-27 -23L-5 -16L-9 -2L-14 -4L-14 7L-18 14Z',base,INK,3.5);
    line('M-27 -9Q-28 0 -24 7',light,2.4)
  }
}
function hairOnTop(o){
  const [base,light]=hairTone(o),her=charlotte(o);
  const top=(d,strands,w=2.8)=>{path(d,base,INK,3.4);line(strands,light,w)};
  switch(o.style){
    case 'mohawk':
      path('M-25 -9L-39 -34L-27 -31L-30 -49L-18 -40L-14 -56L-3 -45L6 -55L10 -37L21 -43L20 -26L29 -18L4 -20L0 -14Z',base,INK,3);
      flat('M-28 -27L-19 -23L-21 -34L-11 -25L-12 -42L-6 -32L0 -39L-1 -24L-10 -22Z',light);return;
    case 'curls':
      if(her)path('M-27 9Q-34 0 -30 -14L-12 -20L-6 -14Q-12 -6 -13 2L-20 8Z',base,INK,3);
      for(const [x,y,r] of her?[[-27,-14,12],[-20,-28,13],[-5,-36,13],[11,-34,12],[22,-24,10],[4,-23,10],[-10,-19,10]]:[[-24,-18,12],[-15,-28,12],[-1,-33,12],[13,-31,11],[23,-23,10],[5,-23,9],[-9,-19,9]]){dot(x,y,r,base,INK,2.7);dot(x-3,y-4,3.6,light)}
      return;
    case 'dreads':
      top(her?'M-28 10Q-38 -8 -31 -24Q-20 -42 6 -41Q30 -39 32 -12Q20 -26 8 -26Q-4 -18 -12 -6L-14 8L-20 8Z':'M-28 0Q-38 -12 -30 -27Q-18 -42 5 -41Q28 -39 31 -14Q22 -25 9 -25Q-3 -20 -8 -11L-10 -3L-19 -4Z','M8 -35Q-12 -34 -25 -15',2);
      line('M27 -23Q14 -40 -8 -40M19 -25Q2 -36 -22 -31M9 -25Q-8 -30 -32 -15M-1 -20Q-14 -22 -31 -5',INK,2.6);
      line('M21 -31L18 -28M10 -34L7 -30M-3 -36L-6 -32M-12 -31L-15 -27M-2 -27L-5 -23M-20 -21L-22 -17',light,2);return;
    case 'bunches':
      if(her){
        path('M14 -34Q15 -56 31 -59L29 -51L41 -51L35 -43L45 -36Q36 -24 23 -28Z',base,INK,3);line('M22 -38Q24 -47 29 -49',light,2.4);dot(21,-35,5,'#ffe02e',INK,1.8);
        top('M-28 10Q-37 -4 -31 -20Q-25 -38 -6 -41L-4 -47L5 -42L14 -46L17 -38L27 -37L27 -28L34 -21L28 -17L22 -21L15 -11L8 -20L-3 -8Q-8 -4 -12 12L-20 8Z','M-24 -17Q-18 -31 -3 -34M6 -34L18 -29M-22 -6L-20 4')
      }else{
        // The far bunch peeks over the top of his head
        path('M12 -34Q14 -52 27 -54L25 -47L35 -46L30 -40L38 -34Q30 -25 20 -28Z',base,INK,3);dot(18,-35,4.5,'#ffe02e',INK,1.8);
        top('M-28 0Q-37 -12 -30 -26Q-18 -41 4 -40Q27 -38 31 -14L25 -20L20 -14L12 -22L5 -15L-2 -20L-8 -11L-10 -3L-19 -4Z','M8 -34Q-12 -34 -25 -15M17 -31L25 -24')
      }
      return;
    case 'mullet':
      if(her){top('M-28 16Q-37 -6 -30 -24Q-20 -42 4 -41Q30 -39 32 -12L27 -13L21 -10L15 -14L8 -9L1 -14L-6 -8Q-9 4 -9 20L-18 17Z','M-23 -20Q-15 -33 1 -34M8 -34Q20 -31 25 -21M-22 -8L-20 8');return}
    // falls through: his is messy on top
    case 'messy':
      if(her){top('M-28 12Q-40 -4 -33 -18L-37 -25L-28 -28L-27 -38L-16 -36L-9 -45L2 -39L13 -45L18 -37L29 -34L30 -25L36 -14L31 -4Q28 -16 19 -23L14 -15L6 -24Q0 -13 -9 -7L-12 10L-20 8Z','M-26 -17Q-20 -29 -8 -33M2 -32L14 -36M20 -30L27 -21M-24 -6L-21 4');return}
      path('M-28 -8Q-35 -14 -34 -24L-27 -21L-29 -31L-15 -28Q-12 -41 9 -39L6 -35L23 -37L21 -31Q31 -30 31 -18L18 -21L21 -14L5 -19L-5 -11L-4 -18L-20 -8Z',base,INK,3);
      flat('M-25 -24L-12 -25L-4 -33L1 -34L-2 -30L15 -32L7 -27L19 -24L-2 -25L-15 -18Z',light);return;
    case 'ponytail':case 'plait':case 'knot':
      // Pulled back
      top(her?'M-28 10Q-37 -6 -31 -22Q-20 -42 5 -40Q31 -38 32 -11Q22 -25 9 -26Q0 -12 -9 -9Q-9 4 -13 14L-20 8Z':'M-28 0Q-37 -12 -30 -26Q-18 -41 4 -40Q27 -38 31 -13Q23 -24 9 -25Q-3 -20 -8 -11L-10 -3L-19 -4Z','M7 -33Q-14 -34 -24 -14M12 -33Q23 -30 27 -21M-1 -25Q-12 -23 -19 -10',2.6);
      if(o.style==='knot')local(her?-9:-18,her?-37:-34,1,her?-.15:-.5,()=>rect(-8,-3,16,6,'#f15365',INK,2.2,2.5));
      return;
    case 'bob':
      if(her)break;
      // Curtains, parted in the middle
      top('M-28 3Q-40 -14 -29 -29Q-17 -44 9 -38Q31 -42 35 -18Q37 -8 33 1Q28 -3 26 -12Q20 -24 11 -32Q6 -14 -6 -7Q-11 -4 -12 5L-20 1Z','M5 -34Q-15 -34 -25 -13M1 -26Q-10 -23 -16 -8M16 -34Q27 -30 30 -13');return;
  }
  if(her)top('M-28 10Q-38 -8 -31 -24Q-20 -42 6 -41Q31 -39 33 -8L32 -1Q27 -18 10 -31Q0 -14 -9 -6L-13 8L-20 8Z','M5 -35Q-15 -32 -24 -12M14 -34Q24 -29 28 -19');
  else top('M-28 0Q-37 -13 -30 -25L-25 -33L-17 -35L-12 -39L-3 -38L3 -41L11 -38L19 -37L23 -32L29 -28L31 -12L27 -19L22 -18L18 -22L13 -17L8 -21L2 -18L-3 -20L-8 -12L-10 -3L-19 -4Z','M-25 -19Q-20 -28 -11 -31M-3 -32L5 -34M13 -32L21 -28M-13 -22L-5 -26M6 -27L14 -27',2.6)
}
function survivorHair(o){
  if(o.style==='bald')return;
  hairSides(o);if(o.hat==='none')hairOnTop(o)
}
function headwear(o,skin){
  switch(o.hat){
    case 'cap':
      // Backwards cap, snap strap and stitched panels
      path('M-28 -14Q-50 -13 -49 -5Q-47 1 -24 -2L-13 -12Z','#ee4223',INK,3.5);
      path('M-32 -11Q-35 -38 -9 -41Q20 -46 28 -21L29 -12Q14 -16 -3 -13L-29 -6Z','#f04a25',INK,4);
      flat('M-30 -13Q-32 -33 -12 -38Q-24 -29 -19 -11Z','#b92629');
      flat('M-16 -32Q-4 -46 15 -33L20 -28Q1 -35 -16 -25Z','#ff8535');
      line('M-13 -14Q-16 -29 -6 -39','#ad2c26',2.1);dot(-7,-41,4,'#ef4a26',INK,2.5);
      path('M4 -15Q5 -29 15 -27Q23 -26 23 -15Z',o.style==='bald'?skin[1]:hairTone(o)[0],INK,2.4);
      rect(1,-18,25,6,'#ff9930',INK,2,2);
      for(let i=6;i<22;i+=5)dot(i,-15,1.1,'#813626');
      line('M-27 -9L-7 -14','#ff852c',2.3);
      break;
    case 'top':
      path('M-24 -17L-31 -55Q0 -64 24 -55L20 -18Z','#31304a',INK,4);
      flat('M-26 -54L-16 -55L-11 -25L-20 -22Z','#575973');
      path('M-25 -29Q-3 -35 22 -30L20 -18H-23Z','#ce3551',INK,2.4);
      rect(5,-30,11,10,'#ffbf32',INK,2,2);rect(8,-27,5,4,INK);
      path('M-40 -10Q-38 -19 -5 -21Q35 -25 39 -18Q42 -9 -11 -9Q-37 -4 -40 -10Z','#4c5065',INK,3.3);
      line('M-32 -13Q-11 -19 15 -18','#8a95a7',2);break;
    case 'helmet':
      local(0,-11,.99,-.04,()=>{c.scale(-1,1);helmet(4)});
      rect(-31,-21,12,19,'#515c3a',INK,2.7,4);star(5,-32,7,'#fff7ac');break;
    case 'duck':
      path('M-31 -9Q-38 -29 -20 -40L-23 -48L-11 -45Q-7 -57 0 -54L-3 -45Q26 -46 31 -23L30 -12L-6 -12Z','#ffda31',INK,4);
      flat('M-30 -18Q-32 -35 -11 -39L-21 -30L-20 -19Z','#fff489');
      oval(21,-29,4,6,INK);dot(22,-31,1.5,'white');
      path('M22 -21Q26 -26 38 -24Q51 -24 45 -19Q44 -13 31 -13L23 -16Z','#ff8c28',INK,3);
      line('M31 -19L44 -20','#ac4922',2);
      path('M-7 -25Q-12 -13 -29 -16L-36 -23Q-26 -20 -22 -25Q-13 -33 -7 -25Z','#ffb827',INK,2.2);
      path('M-33 -14Q-3 -21 31 -15L30 -9Q0 -12 -31 -5Z','#ffe35c',INK,2.8);break;
    case 'cat':
      path('M-32 -5L-37 -48L-17 -36Q-3 -41 9 -37L29 -49L30 -14L13 -15L-9 -11Z','#594974',INK,3.8);
      flat('M-31 -42L-20 -32L-30 -27ZM14 -32L25 -41L24 -28Z','#ff98bd');
      line('M-19 -23L-31 -26M-19 -20L-31 -19M9 -24L21 -29M10 -21L24 -21','#e1cffa',2);
      path('M-9 -24L-3 -25L-6 -21Z','#ffafc7',INK,1.5);
      line('M-13 -19Q-10 -16 -6 -21Q-3 -16 2 -20',INK,1.8);break;
  }
}
function expression(o,aim){
  const iris=eyeColors[o.survivor]||eyeColors.andrew,sleepy=o.face==='sleep',panic=o.face==='panic',wink=o.face==='wink';
  oval(8,1,8.2,10,'#fff8db',INK,2.5);
  oval(11,2+aim*3.2,panic?2.5:4.6,panic?3:6.7,INK);if(!panic){oval(11.3,2.2+aim*3.2,3.1,5.1,iris);oval(11.8,2.2+aim*3.2,1.8,3.2,INK)}dot(12,aim*3.2,1.45,'#fff');
  if(!wink){
    oval(23,0,5,8.4,'#fff3d2',INK,2.3);oval(25,1+aim*2.6,panic?1.6:3,panic?2:5.5,INK);if(!panic){oval(25.3,1.2+aim*2.6,1.9,4,iris);oval(25.6,1.2+aim*2.6,1.1,2.4,INK)}
  }else line('M27 -4L20 0L28 2',INK,2.6);
  const her=charlotte(o),full=!her&&o.beard==='none';
  if(her&&!sleepy){
    line('M0 -2Q5 -12 15 -6'+(wink?'':'M19 -5Q23 -11 28 -5'),INK,2.6);
    line('M1 -4L-5 -8M-.5 0L-6 -2'+(wink?'':'M27 -6L31 -10'),INK,2.2);
    if(!panic)dot(9.5,5+aim*3,1.1,'#fff');
  }
  if(sleepy)path('M0 2Q0 -15 15 -6L16 2ZM18 1Q22 -14 28 -5V1Z',complexions[o.skin][1],INK,2);
  line(o.face==='focus'||o.face==='grit'?'M-1 -9Q5 -9 15 -4M20 -5L27 -11':panic?'M0 -8L11 -13M20 -12L27 -8':'M0 -8Q6 -14 14 -9M20 -9L26 -10',INK,her?2.7:3.8);
  if(her)oval(-1,14,5,2.8,'#ff5c6c4d');else if(full){
    const [shade,shine]=o.style==='bald'?ownHair.andrew:hairTone(o);
    path('M-14 -6L-9 -5Q-10 5 -5 14Q0 18 5 14Q9 10.5 15 12.5Q20 10.5 25 13L27.5 11Q28.5 22 20 29Q10 33.5 0 30Q-13 23 -15 9Z',shade,INK,2.6);
    line('M-10 9Q-8 17 -3 22M3 26L8 28M16 27L20 24',shine,1.8)
  }else line('M-1 11L3 13M-3 14L1 16',complexions[o.skin][1],1.9);
  if(panic)oval(15,18,5,5.5,'#71283a',INK,2.3);
  else if(o.face==='grit'){
    path('M6 16Q19 12 23 15L22 21H8Z','#fff6cb',INK,2.3);
    line('M12 16V20M18 16V20M7 18H21',INK,1.1)
  }else if(wink||o.face==='smile')path('M6 12Q14 16 23 13Q17 30 6 12Z','#fffce3',INK,2.2);
  else if(her)path('M11 17Q14 14 17 15.5Q20 14 23 16.5Q17 22 11 17Z','#e0506a',INK,1.7);
  else if(full)path('M9 18Q15 15 22 17.5Q16 22.5 9 18Z','#d47e6c',INK,1.7);
  else line('M12 17Q17 14 22 16',INK,2.4);
  if(o.eyes!=='none'){
    line('M-15 2L6 -1M12 0H23',INK,o.eyes==='goggles'?6:3);
    switch(o.eyes){
      case 'mono':
        dot(8,0,12,'#79869e',INK,2.5);dot(8,0,8,'#a3163e',INK,2);dot(9,0,5,'#ff372c');dot(10,-1,2.7,'#ffe9b2');break;
      case 'star':
        star(8,0,14,'#ffe02e');star(25,-1,10,'#ffcf39');dot(8,0,4,'#cb2871');dot(25,-1,3,'#cb2871');break;
      case 'specs':
        dot(7,0,10,'#92caff46',INK,2.6);oval(25,-1,7,9,'#92caff44',INK,2.6);line('M1 0L6 -6M21 -2L24 -6','#fff',1.8);break;
      case 'sun':
        path('M-5 -6L33 -7L30 4Q20 13 18 -1H15Q14 13 0 7Z','#1d283d',INK,2.7);
        flat('M1 4L7 -5H11L4 5ZM22 3L26 -5H29L24 3Z','#81a6c5');break;
      case 'goggles':
        for(const [x,w] of [[-5,22],[18,15]]){
          rect(x,-10,w,19,'#37ebda',INK,2.6,7);rect(x+3,-7,w-6,13,'#2b89c8bb','#176584',1.6,5);
          seg(x+5,0,x+10,-6,'#e7ffff',2.1)
        }
    }
  }
  if(o.beard==='tache')path('M15 14Q7 9 3 15L-3 14Q2 25 15 17Q22 23 31 15Q25 17 22 13Q18 11 15 14Z','#502834',INK,2.2);
  if(o.beard==='whiskers'){
    path('M14 14Q6 8 2 15Q-4 20 -8 11Q-8 31 14 19Q34 29 36 11Q31 19 26 15Q21 10 14 14Z','#cadde8',INK,2.5);
    line('M1 18L8 15M20 15L26 18','#fff',2)
  }
  if(o.beard==='goatee')path('M6 22L15 24L22 21L18 32L14 29L10 32Z','#60332b',INK,2.2);
  if(o.beard==='beard'){
    path('M-9 4L1 16L8 13Q22 9 25 16L28 12L26 30L21 27L11 39L7 34L-3 36L-13 15Z','#9a472a',INK,3);
    line('M9 18L20 17',INK,2.5);line('M-5 19L1 28M5 24L11 29','#f08d45',2)
  }
}
function torso(o,cloth,skin,bob){
  const [light,dark,trim]=cloth;
  if(o.top==='hood'){
    oval(-13,-57+bob,15,18,dark,INK,3);line('M-21 -47Q-28 -54 -20 -64',light,4)
  }
  const her=charlotte(o);
  if(her){
    path('M-13 -31Q-10 -42 -15 -53L5 -62L15 -57Q21 -50 17 -43Q12 -38 16 -30L-4 -24Z',light,INK,3.5);
    flat('M-12 -46Q-2 -41 15 -42Q12 -38 14 -33H-12Q-10 -40 -12 -46Z',dark);
  }else{
    path('M-16 -31L-17 -54L6 -63L18 -57L19 -30L-5 -24Z',light,INK,3.5);
    flat('M-16 -49L-3 -44L15 -40L16 -33H-15Z',dark);
  }
  switch(o.top){
    case 'hood':
      line('M2 -54L2 -45M12 -54L12 -45','#fff5d8',2);line('M-2 -37L2 -41L12 -41L16 -37',trim,2);break;
    case 'vest':
      rect(-5,-55,22,18,dark,INK,2,2);
      for(let x of [-3,5,13])rect(x,-50,6,11,trim,INK,1.4,1);
      rect(0,-56,12,4,'#f5ce41',INK,1);break;
    case 'tee':
      for(let y=-54;y<=-38;y+=8)rect(-8,y,25,4,dark);break;
    case 'bare':
      // Charlotte wears a sports top here
      if(her){
        path('M-14 -53L-8 -56Q-3 -48 5 -49Q10 -51 11 -59L15 -57Q21 -50 17 -42L-12 -41Q-12 -47 -14 -53Z','#ef4f86',INK,2.6);
        line('M-9 -45L14 -46','#ffb0cc',2.2);break
      }
      line('M0 -50Q5 -46 9 -49Q12 -46 16 -50M9 -49V-53',skin[1],2);break;
    case 'suit':
      path('M-4 -58L8 -36L16 -58Z','#f6f5df',INK,1.5);
      path('M-2 -59L-10 -51L-4 -48L-8 -46L6 -36ZM16 -59L21 -51L18 -48L21 -46L10 -36Z','#66708e',INK,1.5);break;
    default:line('M8 -50L9 -38',trim,2);
  }
  path(her?'M-16 -36L16 -38L17 -28L-15 -26Z':'M-19 -36L17 -38L17 -28L-17 -26Z',o.top==='suit'?INK:'#644439',INK,3);
  rect(6,-36,9,7,'#ffc14c',INK,1.6,1)
}
function neckwear(kind,bob){
  local(6,-55+bob,1,0,()=>{
    if(kind==='tie'){
      path('M-5 -3L6 -3L3 3L6 15L2 21L-3 16L-1 3Z','#ec3456',INK,2);
      line('M-1 3H3',INK,1.5)
    }else if(kind==='bow'){
      path('M1 2L-10 -3L-10 9L1 6L11 10L11 -4Z','#f72656',INK,2.1);
      dot(1,3,4,'#fc6a58',INK,1.6)
    }else if(kind==='ammo'){
      local(-3,10,1,-.61,()=>{
        rect(-18,-5,36,11,'#483733',INK,2.1,2);
        for(let x=-14;x<=15;x+=6){
          rect(x,-7,4,13,'#ffbb3e',INK,1.5,1);rect(x,-4,4,3,'#fff78c')
        }
      })
    }else if(kind==='tags'){
      line('M-10 -4L2 11L10 -4',INK,3);line('M-10 -4L2 11L10 -4','#fff6e2',1.3);
      rect(-2,8,6,9,'#c2dedf',INK,1.6,2);rect(3,10,6,9,'#8ba1bb',INK,1.6,2)
    }
  })
}
function armwear(kind,rotation){
  if(kind==='parrot'){
    local(-6,-2,1,-rotation,()=>{
      path('M-7 -4L-18 10L-7 8L0 4Z','#2cbbd3',INK,2);
      oval(-4,-5,8,11,'#52c253',INK,2.6);
      oval(-9,-4,5,8,'#24a5ca',INK,1.6,.55);
      dot(-1,-15,8,'#aee642',INK,2.4);dot(1,-16,3,'#fff',INK,1.3);dot(2,-16,1.5,INK);
      path('M6 -17Q15 -16 9 -8L5 -11Z','#ffac29',INK,1.8);
      line('M-8 6H-5M-2 6H1','#ffc03d',2.8)
    })
  }else if(kind==='flame'){
    local(-1,0,1,-rotation,()=>{
      glow(-4,-4,27,'#59efffa6');
      path('M6 9Q-16 15 -15 -5L-13 -15L-10 -9Q-11 -19 -4 -27Q-4 -18 2 -16L4 -20Q17 1 6 9Z','#794ee5',INK,2.5);
      flat('M-6 7Q-12 2 -9 -5L-5 -2L-3 -16Q9 -3 5 5Z','#4bf9ff');
      dot(-2,2,4,'#fffce7')
    })
  }

  if(kind==='float'){
    rect(-10,-10,19,22,'#ff8122',INK,2.8,6);rect(-7,-9,6,20,'#ffcc25',null,0,3);
    line('M-6 -6L-6 -1M3 -6L5 -4','#fff3a6',2.5)
  }else if(kind==='armor'){
    path('M-9 8Q-16 -12 3 -13L11 -6L6 5Z','#51627b',INK,3);
    line('M-8 -5L0 -10L5 -7','#adc5c9',2);star(-1,-3,5,'#ffb433')
  }else if(kind==='captain'){
    rect(-4,-8,11,19,'#fae245',INK,2,1);line('M3 -2Q-2 -5 -2 1Q-2 6 3 4',INK,1.9)
  }
}
const pants={jeans:['#485e81','#324667'],shorts:['#f34859','#be3744'],sweats:['#9097ad','#545c6f'],army:['#77864b','#4b583b'],smart:['#34354a','#25263b'],disco:['#f75ed9','#a0309e']};
function survivorLeg(x,phase,back,o,skin){
  const col=pants[o.legs][+back],short=o.legs==='shorts';
  local(x,-26,1,0,()=>{
    c.scale(-1,1);
    const foot=phase*8,lift=-Math.max(0,phase)*4,k=foot*.6-2,h=10+lift;
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(k,h);c.lineTo(foot,19+lift);paint(null,i?(short?skin[+back]:col):INK,i?10:16)
    }
    if(short){rect(k-7,-3,14,h+4,col,INK,2,2);rect(k-6,h-4,12,2,'#ffd444')}
    if(o.legs==='army'){seg(1,2,k-2,h-4,'#474c30',4);seg(k+3,h+1,k-1,h+4,'#b2bf73',4)}
    if(o.legs==='sweats')seg(2,1,foot+3,18+lift,'#e1e3e5',2.4);
    if(o.legs==='disco')star(k,h,5,'#fff78e',null);
    local(foot,19+lift,1,.08*phase,()=>{
      const shoe=o.shoes;
      if(shoe==='heels'){
        path('M-14 6L-10 3L-4 2L3 -4L7 -3L6 7L3 7L2 1L-4 7H-14Z','#ff3158',INK,2.2);return
      }
      const color={boots:back?'#493a37':'#79513a',wellies:'#f9c22e',smart:'#292633',kicks:'#e53039',skates:'#49d4e4'}[shoe];
      if(shoe==='wellies')rect(-6,-11,13,13,color,INK,2.5,2);
      const y=shoe==='skates'?-4:0;
      local(0,y,1,0,()=>{
        path('M-7 -2Q-15 -2 -14 5L-13 7H7L6 -3L0 -4Z',color,INK,3.2);
        line('M-11 4H5',shoe==='boots'?'#a58060':shoe==='smart'?'#695553':'#fff4bb',2);
        line('M-10 0L-5 -1',shoe==='boots'?'#ce9763':'#fffbdb',1.8);
        if(shoe==='skates')for(const n of [-9,3])dot(n,9.5,3.5,'#ff5684',INK,1.8);
        if(shoe==='kicks')line('M-2 1L3 -1','#fff',2)
      })
    });
    if(o.knees!=='none'){
      const riot=o.knees==='riot',col=o.knees==='neon'?'#79ff5c':riot?'#768495':'#887150';
      rect(k-7,h-6,14,riot?15:11,col,INK,2.5,4);seg(k-3,h-3,k+3,h-3,'#ffefbf',1.7);
      if(riot)seg(k-3,h+2,k+3,h+2,INK,2)
    }
  })
}
function paintDetail(gun,finish){
  const tip=gun.length-19,end=gun.id<3?tip-4:tip-13;
  const [,light,dark,accent]=finish.palette;
  if(finish.key==='diamond'){
    // Cut facets with a few travelling glints
    for(let x=-8,i=0;x<end;x+=8,i++){
      flat('M'+x+' -5L'+(x+4)+' 5L'+(x+8)+' -5Z',i%2?'#ffffffb8':'#d9f6ffa0');
      flat('M'+x+' 5L'+(x+4)+' -5L'+(x+4)+' 5Z',i%2?accent:'#7fcdf0b0')
    }
    const t=game.mode==='fight'&&!overlay?game.time:.45;
    for(let i=0;i<3;i++){
      const turn=t*.9+i*.37,x=4+((i*23+Math.floor(turn)*17)%Math.max(10,end-4)),k=Math.sin((turn%1)*PI)*8;
      if(k>1)local(x,-2,k/8,0,()=>path('M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z','#fff','#5fb6e8',1))
    }
    return
  }
  if(finish.key==='headhunter'){
    // Little skulls along the barrel, with eyes that smoulder
    const glowing=game.mode==='fight'&&!overlay?.6+.4*Math.sin(game.time*5):1;
    for(let x=gun.id<3?1:12;x+10<=end+(gun.id<3?3:0);x+=13){
      path('M'+x+' -5Q'+(x+5)+' -9 '+(x+9)+' -4Q'+(x+10)+' 0 '+(x+7)+' 1L'+(x+7)+' 4L'+(x+2)+' 4L'+(x+2)+' 1Q'+(x-1)+' 0 '+x+' -5Z','#f3ead2','#171b27',1.4);
      c.save();c.globalAlpha*=glowing;dot(x+3,-1.6,1.5,'#ff3b30');dot(x+6.6,-1.6,1.5,'#ff3b30');c.restore()
    }
    seg(end-1,-4,end-1,5,light,2.4);
    return
  }
  if(finish.key==='royal'){
    star(5,-1,5,light,dark);star(end-6,-1,4,light,dark);return
  }
  for(let x=15;x<end;x+=10){
    if(finish.key==='slime'){rect(x,-4,4,9,accent,null,0,2);dot(x+3,-3,2,light)}
    else if(finish.key==='ember')local(x,-1,1,0,()=>flat('M-3 5L-1 -4L1 1L5 -2L3 5Z',light));
    else if(finish.key==='pop'){dot(x,-2,3,accent);dot(x+4,2,1.7,light)}
    else seg(x+3,-4,x-2,3,light,3)
  }
}

// ---------- locker.js ----------
const profileKey='corpsecontrol.career.v1',legacyKey='corpsecontrol.checkpoint.v1';
let localOnly=false;
// The saved career, or null if there is nothing usable in storage.
function loadCareer(){
  let key=profileKey,text;
  try{
    text=localStorage.getItem(key);
    if(!text)text=localStorage.getItem(key=legacyKey);
  }catch{localOnly=true}
  if(!text)return null;
  try{
    const data=JSON.parse(text);
    return readProfile(key===legacyKey?{checkpoint:data}:data)
  }catch{
    // Damaged. Set it aside and start clean, or nothing could ever be saved again.
    try{localStorage.setItem(profileKey+'.damaged',text);localStorage.removeItem(key)}catch{}
    return null
  }
}
let career=loadCareer()||readProfile({}),runNumber=career.runs,receipt=null,retired=false;
function syncCareer(){
  if(!localOnly)career=loadCareer()||career
}
// Storage can be full for a moment, so keep trying. What is in memory is the newest copy until it works.
function persist(){
  try{
    localStorage.setItem(profileKey,JSON.stringify(career));
    localStorage.removeItem(legacyKey);localOnly=false
  }catch{localOnly=true}
}
// Counts gathered since the last save. They join the saved totals in the same write
// as the checkpoint, so replaying a wave never counts anything twice.
const tracker=new Tracker();
const stat=k=>isMax(k)?Math.max(career.stats[k]||0,tracker.log[k]||0):(career.stats[k]||0)+(tracker.log[k]||0);
tracker.total=stat;
function commitLog(){mergeStats(career.stats,tracker.log);tracker.log={}}
// Leaving in the middle of a wave gives up its cash, but what you did still counts.
function keepLog(){if(Object.keys(tracker.log).length){syncCareer();commitLog();persist()}}
function saveRun(change){
  const cp=game.checkpoint();
  if(!cp)return false;
  syncCareer();
  if(career.runs!==runNumber)return false;
  if(change)change(career);
  commitLog();career.checkpoint=cp;persist();return true
}
function bankRun(){
  syncCareer();
  receipt=settle(career,game,runNumber);
  if(receipt){commitLog();persist()}
}
function carryOn(){
  const cost=continueCost(game.continues);
  syncCareer();
  if(career.runs!==runNumber||career.bits<cost||!game.revive())return;
  if(cost){tracker.add('continues');tracker.add('bitspent',cost)}
  saveRun(p=>{p.bits-=cost});
  fx(220,880,.16,.5,'triangle');fx(660,1320,.09,.4,'sine',.2);
  setOverlay('');announce('Back in the fight!')
}
const fmt=n=>n.toLocaleString('en-GB');
function bits(n){return '<span class="bits">'+icon('brain')+fmt(n)+'</span>'}
function wallet(){return '<span class="purse">'+bits(career.bits)+' Brain Bits</span>'}
function overHTML(g){
  const cost=continueCost(g.continues),short=cost-career.bits;
  return splash+'<h1 id="panelTitle">Line overrun!</h1><p>A zombie got through on wave '+g.wave+'.</p>'+
    stats([['Cleared',g.done],['Kills',g.kills],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    '<section class="carryOn"><h3>Not finished yet?</h3><p>Restart wave '+g.wave+' with the sandbags repaired. Your cash, guns and upgrades stay. Your combo resets.</p>'+
    button((short>0?'Continue costs ':'Continue ')+bits(cost),'carry','pink',short>0)+
    '<div class="fine">You have '+bits(career.bits)+(short>0?' · '+fmt(short)+' short':'')+' · The next continue this run costs '+fmt(cost*2)+'</div></section>'+
    '<div class="row">'+button('End run &amp; bank '+bits(payout(g).total),'bank','green')+'</div>'
}
function summaryHTML(g){
  const r=receipt;
  const prizes=r?rewards.filter(i=>i.rank>r.fromRank&&i.rank<=r.toRank):[];
  const promotion=r&&r.fromRank<r.toRank?'<div class="promotion">Rank '+r.toRank+' reached'+
    (prizes.length?' · Unlocked '+prizes.map(i=>i.name).join(', '):'')+'</div>':'';
  const places=r?boards.filter(b=>r.placed[b.key]).map(b=>'<span'+(r.placed[b.key]===1?' class="first"':'')+'>#'+r.placed[b.key]+' '+b.name+'</span>').join(''):'';
  return splash+'<h1 id="panelTitle">'+(retired?'Run complete!':'Run over')+'</h1>'+
    stats([['Cleared',g.done],['Kills',g.kills],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    (places?'<div class="places">'+places+'</div>':'')+
    (r?'<section class="receipt"><header>Brain Bits earned '+bits(r.total)+'</header>'+
    '<div>Waves cleared × 12<b>+'+r.waves+'</b></div><div>Zombies killed × 0.75<b>+'+r.kills+'</b></div>'+
    (r.bosses?'<div>Bosses killed × 25<b>+'+r.bosses+'</b></div>':'')+
    '<div>Best combo bonus (+'+r.percent+'%)<b>+'+r.bonus+'</b></div></section>':
    '<p>This run was already banked in another tab.</p>')+
    promotion+'<div class="endBalance">'+(localOnly?'Session only · Storage unavailable':'New balance')+bits(career.bits)+'</div>'+
    '<div class="row">'+button('Main menu','home')+button('Play again','again','green')+'</div>'
}
let storeTab='perks',storeSlot='survivor',storeGun=0,previewItem='',notice='';
function resetPreview(){
  notice='';previewItem=selection(career,storeTab==='paint'?'paint':storeSlot,storeGun);
}
function openLocker(){
  syncCareer();storeGun=game.gun.id;resetPreview();setOverlay('locker')
}
function storeAction(op){
  const [action,key]=op.split('-');
  notice='';
  if(action==='tab'){storeTab=key;resetPreview()}
  if(action==='slot'){storeSlot=key;resetPreview()}
  if(action==='model'){storeGun=Number(key);resetPreview()}
  if(action==='try')previewItem=key;
  if(action==='buy'||action==='perk'){
    const slot=action==='perk'?'perk':storeTab==='paint'?'paint':storeSlot;
    syncCareer();
    const before=career.bits;
    if(acquire(career,slot,key,storeGun)){
      const bought=before>career.bits;
      if(bought)mergeStats(career.stats,{bitspent:before-career.bits,unlocks:1,['buy.locker.'+slot+'.'+key]:1});
      persist();tracker.dirty=true;
      game.applyProfile(career,buffOf(career));frozen=false;
      notice=slot==='perk'?'Perk active for all runs':bought?'Unlocked and equipped':'Equipped';
      fx(670,920,.09,.16);if(bought)fx(1120,1620,.06,.18,'sine',.1);
    }
  }
  renderPanel();hud()
}
function perkBadge(key){
  const art={
    monocle:'<path d="M5 20L54 11V24L5 34Z" fill="#6e7896"/><circle cx="30" cy="30" r="22" fill="#a0b0c5"/><circle cx="30" cy="30" r="16" fill="#69374d"/><circle cx="30" cy="30" r="11" fill="#fb4847"/><path stroke="#ffe990" d="M30 25V35M25 30H35"/><path d="M15 26Q17 16 28 15" stroke="#fff"/>',
    gloves:'<g transform="rotate(16 29 29)"><path fill="#718750" d="M14 41L6 28Q0 15 12 19L17 24V10Q19 3 25 9V6Q30 0 34 6V10Q40 5 43 12V16Q51 10 52 20L50 31L41 43Z"/><path d="M25 9V20M34 9V20M43 13V21"/><rect x="14" y="40" width="29" height="12" rx="3" fill="#4c573d"/><rect x="20" y="24" width="24" height="12" rx="4" fill="#363f38"/><path d="M25 29H39M32 46H38" stroke="#d7e689"/></g>',
    sneakers:'<g transform="rotate(-14 28 29)"><path fill="#fb5542" d="M6 39L9 13L27 13L32 23L47 32Q55 33 54 43H9Z"/><path d="M5 38L54 40V48H5Z" fill="#e0eff8"/><path d="M29 18L22 21M34 23L27 26M39 28L32 31" stroke="#fff2c9"/><path d="M10 26L18 30L25 34L9 34Z" fill="#ffcb38"/></g>',
    patch:'<path fill="#c6d6dc" d="M7 43L29 21Q26 3 44 5L36 14L44 21L53 13Q57 31 39 31L18 53Q3 57 7 43Z"/><circle cx="14" cy="46" r="2"/><path d="M7 7L20 12L24 20L48 43L43 48L18 24L12 21Z" fill="#8bb4b8"/><path d="M28 36L36 28L53 44Q57 58 45 54Z" fill="#ffba3f"/>',
    rounds:'<path fill="#ff7a32" d="M7 53L12 23L16 31L24 15L32 35Z"/><path d="M13 46L22 30L25 37Z" fill="#ffec5e" stroke="none"/><g transform="rotate(40 32 28)"><path fill="#f9bb37" d="M22 20H42V43H22Z"/><path fill="#ff6144" d="M23 19Q22 8 32 2Q43 10 41 19Z"/><path stroke="#fff8a6" d="M27 25V36"/><path d="M21 39H43"/></g>',
    steady:'<circle cx="29" cy="29" r="22" fill="#51d1c6"/><circle cx="29" cy="29" r="15" fill="#244574"/><path d="M29 2V18M29 40V56M2 29H18M40 29H56" stroke-width="5"/><circle cx="29" cy="29" r="6" fill="#fcdc43"/>'
  };
  return '<svg aria-hidden="true" viewBox="0 0 58 58" stroke="#0b1424" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round" fill="none">'+art[key]+'</svg>'
}
function perkHTML(){
  return '<div class="perks">'+perks.map(({key,name,cost,description})=>{
    const owned=career.unlocks.includes('perk.'+key);
    return '<section class="ability '+(owned?'unlocked':'')+'"><div class="badge">'+perkBadge(key)+'</div><h3>'+name+'</h3><div class="effect">'+description+'</div>'+
      button(owned?'Active':(career.bits>=cost?'Buy ':'')+bits(cost),'perk-'+key,'act '+(owned?'green':'pink'),owned||career.bits<cost)+'</section>'
  }).join('')+'</div>'
}
// Some pieces go by another name on Charlotte.
const herNames={'top.bare':'Sports top','beard.none':'None','style.own':'Straight','style.bob':'Bob','style.mullet':'Full fringe'};
const pieceName=(slot,item)=>career.outfit.survivor==='charlotte'&&herNames[slot+'.'+item.key]||item.name;
function fittingRoom(){
  const gun=storeTab==='paint',slot=gun?'paint':storeSlot;
  // Andrew can shave. Charlotte has nothing to shave.
  const items=catalog[slot].filter(i=>i.key!=='shave'||career.outfit.survivor!=='charlotte'),current=selection(career,slot,storeGun);
  const item=items.find(i=>i.key===previewItem)||items[0];
  const owned=owns(career,slot,item,storeGun),active=current===item.key,heads=stat('g'+storeGun+'.headkills');
  const action=active?'Equipped':owned?'Equip':item.need?fmt(heads)+' / '+fmt(item.need[storeGun])+' kills':item.rank?'Free at rank '+item.rank:career.bits<item.cost?'Need '+bits(item.cost-career.bits)+' more':'Buy &amp; equip '+bits(item.cost);
  const preview='<section class="fitting"><div class="tryout">'+(gun?guns[storeGun].name:wardrobe[slot][0])+'</div>'+
    '<div class="showcase"><canvas id="tryArt"></canvas></div><h2>'+pieceName(slot,item)+'</h2>'+(item.rarity?'<div class="rarity '+item.rarity+'">'+rarities[item.rarity][0]+'</div>':'')+(item.need?'<div class="needs">Get '+fmt(item.need[storeGun])+' headshot kills with the '+gunNames[storeGun]+'<div class="recTrack"><i style="width:'+Math.min(100,100*heads/item.need[storeGun])+'%"></i></div></div>':'')+
    button(action,'buy-'+item.key,'act '+(owned?'green':'pink'),active||!owned&&(item.rank||item.need||career.bits<item.cost))+'</section>';
  const categories=gun?guns.map(g=>button(g.name,'model-'+g.id,g.id===storeGun?'gold':'')).join(''):
    Object.entries(wardrobe).map(([s,[name]])=>button(name,'slot-'+s,s===slot?'gold':'')).join('');
  const cells=items.map(i=>{
    const active=i.key===current;
    return button('<canvas data-item="'+i.key+'"></canvas><span class="'+i.rarity+'">'+pieceName(slot,i)+'</span>'+
      (active?'<b>Equipped</b>':owns(career,slot,i,storeGun)?'<b>Owned</b>':i.need?'<b class="rankLock">'+Math.floor(Math.min(99,100*heads/i.need[storeGun]))+'%</b>':i.rank?'<b class="rankLock">Rank '+i.rank+'</b>':bits(i.cost)),'try-'+i.key,
      'sample '+(i.key===item.key?'selected ':'')+(active?'worn':''))
  }).join('');
  return '<div class="fittingRoom '+(gun?'armory':'')+'">'+preview+'<div class="categories">'+categories+'</div><div class="samples'+(items.length>8?' lots':items.length>6?' many':items.length===2?' pair':'')+'">'+cells+'</div></div>'
}
function lockerHTML(){
  const rank=rankFor(career.lifetime),pct=100*(career.lifetime-rank.start)/(rank.next-rank.start);
  const tabs=[['perks','Perks'],['style','Character'],['paint','Gun skins']].map(([id,name])=>button(name,'tab-'+id,storeTab===id?'pink':'')).join('');
  const upcoming=rewards.find(i=>i.rank>rank.level);
  const prize=upcoming?'Free at rank '+upcoming.rank+' · '+upcoming.name+' ('+wardrobe[upcoming.slot][0]+')':'All rank rewards unlocked';
  const hints={
    perks:'Permanent perks stack with weapon upgrades and stay active in every run.',
    style:'Pick your survivor, then try on a piece and buy it. Looks never affect your stats.',
    paint:'Buy a finish once for all nine guns. Headhunter is earned gun by gun, with headshot kills.'
  };
  return '<div class="notes"><h1 id="panelTitle">Customisation</h1><div class="tabs">'+tabs+'</div>'+wallet()+'</div>'+closeButton+
    '<div class="storeHint" role="status">'+(localOnly?'Storage unavailable. Purchases will only last until you close this page.':notice||(storeTab==='style'&&storeSlot==='style'?'Every style works in every hair colour. Your first one comes with Bare head, so you can show it off.':hints[storeTab]))+'</div>'+
    (storeTab==='perks'?perkHTML():fittingRoom())+
    '<div class="career"><strong>Rank '+rank.level+' · '+rank.title+'</strong><div class="rankTrack"><i style="width:'+pct+'%"></i></div>'+
    '<span>'+fmt(rank.next-career.lifetime)+' to rank '+(rank.level+1)+'</span><span>Runs <b>'+fmt(stat('games'))+'</b></span><span>Kills <b>'+fmt(stat('kills'))+'</b></span><span>Best combo <b>×'+fmt(stat('max.combo'))+'</b></span></div>'+
    '<div class="earningNote"><span>Run payout · 12 per wave, 0.75 per kill, 25 per boss. Best combo adds 1% each, up to 50%.</span><b>'+prize+'</b></div>'
}
function paintPreviews(){
  if(storeTab==='perks')return;
  const painting=storeTab==='paint';
  const draw=(el,key,small)=>{
    if(painting){gunArt(el,{...game.arsenal[storeGun],paint:key});return}
    const prev=c,outfit={...career.outfit,[storeSlot]:key};
    if(storeSlot==='style'||small&&storeSlot==='hair')outfit.hat='none';
    // Crop each thumbnail to the body part being edited. Show the entire
    // equipped outfit in the main preview, even when two items overlap.
    const thumb=small?{
      hat:[1.08,15,109],hair:[1.14,18,103],skin:[1.18,0,88],face:[1.25,-4,85],
      beard:[1.4,-6,77],eyes:[1.44,-5,87],top:[1.67,0,45],chest:[1.83,0,47],
      arms:[1.51,12,55],legs:[2.03,0,19],knees:[2.12,0,15],shoes:[2.06,0,9],style:[1.1,14,92.5],survivor:[1.95,9,68]
    }[storeSlot]:null;
    if(thumb){
      if(['top','chest'].includes(storeSlot))outfit.arms='none';
      if(storeSlot==='face')outfit.beard=outfit.eyes='none';
      if(storeSlot==='legs')outfit.knees='none';
      if(storeSlot==='beard')outfit.eyes='none';
      if(storeSlot==='top')outfit.chest='none'
    }
    const [scale,dx,dy]=thumb||[1.95,0,71];
    const [w,h]=!small?[300,320]:storeSlot==='survivor'?[240,290]:storeSlot==='style'?[156,104]:[156,84];
    c=setup(el,w,h,2);
    if(!small){
      oval(150,302,93,14,'#0a1d32af','#81dfef',2);oval(150,300,63,8,'#071627aa')
    }
    player({player:{x:w/2+dx*scale,y:h/2+dy*scale,step:0,walk:0},angle:()=>0,
      time:0,scale,kick:0,reload:0,portrait:true,outfit});
    c=prev
  };
  draw($('tryArt'),previewItem,false);
  for(const canvas of panel.querySelectorAll('[data-item]'))draw(canvas,canvas.dataset.item,true)
}

// ---------- recordsui.js ----------
// The Records panel: challenges, feats, bonuses, lifetime stats and top fives.
let recTab='challenges',recGroup='Combat',recPage=0,statTab='overview';
const roman=['','I','II','III','IV','V'];
const freeTokens=()=>Math.max(0,tokensFor(credOf(stat)).earned-tokensUsed(career));
function openRecords(){syncCareer();tracker.dirty=true;setOverlay('records')}
function recordAction(op){
  const [action,key]=op.split('-');
  if(action==='rec')recTab=key
  if(action==='group')recGroup=key;
  if(action==='page')recPage=+key;
  if(action==='stat')statTab=key
  if(action==='token'||action==='toggle'){
    syncCareer();
    if(action==='token'){
      if(freeTokens()<1||(career.tokens[key]||0)>=bonusCap||!bonuses.some(b=>b.key===key))return renderPanel();
      career.tokens[key]=(career.tokens[key]||0)+1;career.off=career.off.filter(k=>k!==key);
      fx(740,1180,.09,.2);fx(1180,1760,.05,.2,'sine',.08)
    }else{
      career.off=career.off.includes(key)?career.off.filter(k=>k!==key):[...career.off,key];fx(600,700,.05,.1)
    }
    persist();game.applyProfile(career,buffOf(career));frozen=false;tracker.dirty=true
  }
  renderPanel();hud()
}
// ---------- Pop-ups when something is earned ----------
let levels=null;
// What is being worked towards right now: the next level of every challenge, plus Headhunter on each gun.
function goals(){
  const list=challengeList.map(ch=>{
    const v=stat(ch.stat),lv=levelOf(ch,v);
    return {id:ch.id,name:ch.name+(lv<5?' '+roman[lv+1]:''),lv,v,goal:ch.goals[Math.min(4,lv)],unit:ch.text}
  });
  gunNames.forEach((n,i)=>{const v=stat('g'+i+'.headkills');list.push({id:'hunt'+i,name:'Headhunter · '+n,lv:v>=headhunterGoals[i]?1:0,v,goal:headhunterGoals[i],unit:'Get # headshot kills with the '+n})});
  return list
}
function snapshot(){
  const now={quarter:{}};
  for(const g of goals()){now[g.id]=g.lv;now.quarter[g.id]=g.v>=g.goal?4:Math.floor(4*g.v/g.goal)}
  for(const f of feats)now['feat.'+f.id]=stat('feat.'+f.id)?1:0;
  return now
}
function wearCheck(){
  // Taking something off is not dressing up, and both survivors are free, so neither counts.
  if(Object.keys(wardrobe).every(slot=>{const i=catalog[slot].find(i=>i.key===career.outfit[slot]);return slot==='survivor'||i&&i.key!=='none'&&i.key!=='shave'&&(i.cost||i.rank)})&&!stat('feat.dressed'))tracker.feat('dressed')
}
// A new feat is saved the moment you earn it.
function keepFeats(){
  const won=Object.keys(tracker.log).filter(k=>k.startsWith('feat.')&&!career.stats[k]);if(!won.length)return;
  syncCareer();for(const k of won){career.stats[k]=(career.stats[k]||0)+tracker.log[k];delete tracker.log[k]}
  persist()
}
function checkRecords(){
  if(!tracker.dirty)return;
  wearCheck();tracker.dirty=false;keepFeats();
  const now=snapshot();
  if(levels){
    const had=tokensNow;
    for(const f of feats)if(now['feat.'+f.id]>levels['feat.'+f.id])toast('Feat unlocked',f.name,'+'+f.cred+' Cred');
    for(const ch of challengeList)for(let n=levels[ch.id]+1;n<=now[ch.id];n++)toast((ch.group==='Skill'?'Skill ':'Challenge ')+roman[n],ch.name,'+'+ch.cred[n-1]+' Cred');
    gunNames.forEach((n,i)=>{if(now['hunt'+i]>levels['hunt'+i])toast('Camo unlocked','Headhunter · '+n,'In Gun skins')});
    for(const g of goals())if(now[g.id]===levels[g.id]&&now.quarter[g.id]>levels.quarter[g.id]&&g.v<g.goal)notice25(g,now.quarter[g.id]*25);
    tokensNow=tokensFor(credOf(stat)).earned;
    if(tokensNow>had)toast('Token earned','Spend it in Records','+'+(tokensNow-had))
  }else tokensNow=tokensFor(credOf(stat)).earned;
  levels=now;
  const n=freeTokens(),badge=$('tokenBadge');badge.hidden=!n;badge.textContent=n
}
let tokensNow=0,toastQueue=[],toastBusy=false;
// Progress at 25%, 50% and 75%, bottom left or above the player (see Settings).
let noticeQueue=[],noticeOn=false;
function notice25(g,pct){
  if(settings.progress==='off')return;
  noticeQueue=noticeQueue.filter(n=>n.id!==g.id);
  noticeQueue.push({...g,pct});
  // In a busy fight only the closest few are worth reading.
  if(noticeQueue.length>3)noticeQueue.sort((a,b)=>b.pct-a.pct).length=3;
  if(!noticeOn)nextNotice()
}
function nextNotice(){
  const g=noticeQueue.shift(),el=$('progressNote');noticeOn=!!g;
  if(!g){el.hidden=true;return}
  el.innerHTML='<div class="top"><b>'+g.name+'</b><em>'+g.pct+'%</em></div><div class="recTrack"><i style="width:'+100*g.v/g.goal+'%"></i></div><small><span>'+g.unit.replace('#',fmt(g.goal))+'</span><span>'+fmt(Math.round(g.v))+' / '+fmt(g.goal)+'</span></small>';
  el.className=settings.progress;el.hidden=false;placeNotice();
  el.style.animation='none';void el.offsetWidth;el.style.animation='';
  setTimeout(nextNotice,2700)
}
function placeNotice(){
  const el=$('progressNote');if(el.hidden)return;
  if(settings.progress==='player'){
    const p=game.player,S=game.scale;
    // Never past the sandbags, where it would hide zombies.
    el.style.left=clamp(p.x,204,game.line-170)+'rem';el.style.top=Math.max(150,p.y-168*S)+'rem'
  }else el.style.left=el.style.top=''
}
function toast(kind,title,note){
  if(settings.toasts==='off')return;
  toastQueue.push([kind,title,note]);if(!toastBusy)nextToast()
}
function nextToast(){
  const item=toastQueue.shift();toastBusy=!!item;if(!item)return;
  const el=document.createElement('div');el.className='toast';
  el.innerHTML=icon('trophy')+'<div><small>'+item[0]+'</small><b>'+item[1]+'</b></div><em>'+item[2]+'</em>';
  $('toasts').append(el);fx(880,1320,.07,.16);fx(1320,1760,.05,.2,'sine',.1);
  setTimeout(()=>{el.remove();nextToast()},toastQueue.length>3?1300:2300)
}
// ---------- Panels ----------
const subTabs=(list,active,op)=>'<div class="subTabs">'+list.map(([id,name])=>button(name,op+'-'+id,String(active)===String(id)?'gold':'')).join('')+'</div>';
const big=n=>n>=1e6?Number((n/1e6).toFixed(n>=1e7?1:2))+'M':n>=1e5?Math.round(n/1000)+'K':fmt(Math.round(n));
const percent=(a,b)=>b?Number((100*a/b).toFixed(1))+'%':'–';
function challengesHTML(){
  const groups=[...new Set(challengeList.map(c=>c.group))];
  return subTabs(groups.map(g=>[g,g]),recGroup,'group')+'<div class="recGrid">'+challengeList.filter(c=>c.group===recGroup).map(ch=>{
    const v=stat(ch.stat),lv=levelOf(ch,v),done=lv===5,goal=ch.goals[Math.min(4,lv)];
    return '<section class="feat '+(done?'done':'')+(ch.group==='Skill'?' elite':'')+'"><div class="medal m'+lv+'">'+(roman[lv]||'–')+'</div><div class="body"><h3>'+ch.name+'</h3><p>'+ch.text.replace('#',fmt(goal))+'</p>'+
      '<div class="recTrack"><i style="width:'+(done?100:100*v/goal)+'%"></i></div><div class="tally"><span>'+big(Math.min(v,done?v:goal))+' / '+big(goal)+'</span><b>'+(done?'Complete':'+'+ch.cred[lv]+' Cred')+'</b></div></div></section>'
  }).join('')+'</div>'
}
function featsHTML(){
  const got=feats.filter(f=>stat('feat.'+f.id)).length;
  return subTabs([[0,'1 – 12'],[1,'13 – 24'],[2,'Elite']],recPage,'page').replace('</div>','<span class="count">'+got+' of '+feats.length+' unlocked</span></div>')+'<div class="recGrid">'+feats.slice(recPage*12,recPage*12+12).map(f=>{
    const on=stat('feat.'+f.id);
    return '<section class="feat '+(on?'done':'locked')+(recPage===2?' elite':'')+'"><div class="medal '+(on?'m5':'m0')+'">'+icon(on?'trophy':'skull')+'</div><div class="body"><h3>'+f.name+'</h3><p>'+f.text+'</p><div class="tally"><span>'+(on?'Unlocked':'Locked')+'</span><b>+'+f.cred+' Cred</b></div></div></section>'
  }).join('')+'</div>'
}
function bonusesHTML(){
  const free=freeTokens();
  return '<div class="recNote">Spend tokens on small permanent bonuses. Switch any of them off for a harder run.</div><div class="recGrid bonus">'+bonuses.map(({key,name,step})=>{
    const n=career.tokens[key]||0,off=career.off.includes(key);
    return '<section class="feat '+(n&&!off?'done':'')+'"><div class="body"><h3>'+name+'</h3><div class="gain">'+(off?'<s>':'')+'+'+Number((n*step).toFixed(1))+'%'+(off?'</s>':'')+'</div><div class="recTrack"><i style="width:'+100*n/bonusCap+'%"></i></div><div class="tally"><span>'+n+' / '+bonusCap+'</span><b>'+step+'% each</b></div>'+
      '<div class="pair">'+button(n>=bonusCap?'Maxed':'+1 token','token-'+key,'act pink',free<1||n>=bonusCap)+button(off?'Off':'On','toggle-'+key,'act '+(off?'':'green'),!n)+'</div></div></section>'
  }).join('')+'</div>'
}
function clock(s){const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h '+m+'m':m+'m '+Math.floor(s%60)+'s'}
function statsHTML(){
  const s=stat,fired=s('hits')+s('miss');
  const head=subTabs([['overview','Overview'],['guns','Guns'],['kills','Kills by gun'],['buys','Purchases']],statTab,'stat');
  if(statTab==='guns')return head+'<table class="recTable"><tr><th>Gun</th><th>Fired</th><th>Hit</th><th>Accuracy</th><th>Headshots</th><th>Kills</th><th>Bought</th></tr>'+gunNames.map((n,i)=>{
    const g=k=>s('g'+i+'.'+k);return '<tr><td>'+n+'</td><td>'+big(g('shots'))+'</td><td>'+big(g('hits'))+'</td><td>'+percent(g('hits'),g('shots'))+'</td><td>'+big(g('heads'))+'</td><td>'+big(g('kills'))+'</td><td>'+(i?fmt(s('buy.gun'+i)):'–')+'</td></tr>'}).join('')+'</table>';
  if(statTab==='kills')return head+'<table class="recTable tight"><tr><th>Zombie</th>'+['Pistol','Vector','Eagle','Hunt','AK','M4','M700','M249','Mini'].map(n=>'<th>'+n+'</th>').join('')+'<th>All</th></tr>'+[0,1,6,2,7,8,3,9,5,10,4,11,12,13,14].map(t=>
    '<tr><td>'+zombieNames[t]+'</td>'+gunNames.map((_,i)=>{const n=s('g'+i+'.k'+t);return '<td'+(n?'':' class="nil"')+'>'+big(n)+'</td>'}).join('')+'<td><b>'+big(s('z'+t))+'</b></td></tr>').join('')+'</table>';
  if(statTab==='buys'){
    const label=k=>{
      const [,a,b,c]=k.split('.');
      if(a==='repair')return 'Sandbag repairs';if(a==='wall')return 'Sandbag upgrades';
      if(a==='mod')return ({...Object.fromEntries([...sharedMods,...specials].map(m=>[m[0],m[1]]))})[b]||b;
      if(a==='locker'){const piece=catalog[b]?.find(i=>i.key===c);return (piece?pieceName(b,piece):c)+' ('+(b==='perk'?'Perk':b==='paint'?'Gun skin':wardrobe[b]?.[0]||'Outfit')+')';}
      return gunNames[+a.slice(3)]||a
    };
    const all=[...new Set([...Object.keys(career.stats),...Object.keys(tracker.log)])].filter(k=>k.startsWith('buy.')).map(k=>[label(k),s(k)]).sort((a,b)=>b[1]-a[1]).slice(0,14);
    return head+(all.length?'<div class="buys">'+all.map(([n,v])=>'<div><span>'+n+'</span><div class="recTrack"><i style="width:'+100*v/all[0][1]+'%"></i></div><b>'+fmt(v)+'</b></div>').join('')+'</div>':'<div class="empty">Nothing bought yet. The shop is open between waves.</div>')
  }
  const cells=[['Runs finished',fmt(s('games'))],['Waves survived',fmt(s('waves'))],['Deepest wave',fmt(s('max.wave'))],['Time fighting',clock(s('time'))],
    ['Zombies killed',big(s('kills'))],['Headshot kills',big(s('headkills'))],['Bosses killed',fmt(s('bosses'))],['Best combo','×'+fmt(s('max.combo'))],
    ['Shots fired',big(s('shots'))],['Shots hit',big(s('hits'))],['Shots missed',big(s('miss'))],['Accuracy',percent(s('hits'),fired)],
    ['Headshots',big(s('heads'))],['Body shots',big(s('body'))],['Leg shots',big(s('legs'))],['Headshot rate',percent(s('heads'),s('heads')+s('body')+s('legs'))],
    ['Cash earned','$'+big(s('cash'))],['Cash spent','$'+big(s('spent'))],['Best kill','$'+big(s('max.kill'))],['Damage dealt',big(s('damage'))],
    ['Brain Bits earned',big(s('bits'))],['Brain Bits spent',big(s('bitspent'))],['Continues used',fmt(s('continues'))],['Sections breached',fmt(s('breaches'))]];
  return head+'<div class="cells">'+cells.map(([n,v])=>'<div><b>'+v+'</b>'+n+'</div>').join('')+'</div>'
}
function boardsHTML(){
  return '<div class="recNote">Your best runs on this device. Each run can appear once per list.</div><div class="boards">'+boards.map(b=>{
    const list=career.boards[b.key]||[],money=b.key==='cash'||b.key==='hit';
    return '<section><h3>'+b.name+'</h3>'+Array.from({length:5},(_,i)=>{
      const e=list[i];if(!e)return '<div class="slot none"><i>'+(i+1)+'</i><div><b>–</b></div></div>';
      const date=new Date(e.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
      return '<div class="slot p'+(i+1)+'"><i>'+(i+1)+'</i><div><b>'+(money?'$':b.key==='combo'?'×':'')+big(e.v)+'</b><small>'+(b.key==='hit'?(gunNames[e.g]||'')+' · ':'')+'Wave '+(e.wave+1)+' · '+date+(e.c?' · '+e.c+(e.c>1?' continues':' continue'):'')+'</small></div></div>'
    }).join('')+'</section>'
  }).join('')+'</div>'
}
function recordsHTML(){
  const cred=credOf(stat),t=tokensFor(cred),free=freeTokens();
  const tabs=[['challenges','Challenges'],['feats','Feats'],['bonuses','Bonuses'],['stats','Stats'],['boards','Top 5']].map(([id,name])=>button(name+(id==='bonuses'&&free?' <span class="dotCount">'+free+'</span>':''),'rec-'+id,recTab===id?'blue':'')).join('');
  const body={challenges:challengesHTML,feats:featsHTML,bonuses:bonusesHTML,stats:statsHTML,boards:boardsHTML}[recTab]();
  return '<div class="notes"><h1 id="panelTitle">Records</h1><div class="tabs">'+tabs+'</div></div>'+closeButton+'<div class="recBody">'+body+'</div>'+
    '<div class="career"><strong>Grave Cred '+fmt(cred)+'</strong><div class="rankTrack"><i style="width:'+100*t.into/t.next+'%"></i></div><span>'+(t.next-t.into)+' Cred to the next token</span><span>Tokens to spend <b>'+free+'</b></span></div>'
}

// ---------- menu.js ----------
// The main menu, the settings screen and the living title picture behind them.
const version='0.7.2';
let askReset=false;
function menuHTML(){
  const g=game,live=g.mode!=='ready'||g.done||g.continues,free=freeTokens(),rank=rankFor(career.lifetime);
  const deepest=Math.max(savedBest,stat('max.wave')),top=career.boards.score?.[0]?.v;
  const line=[deepest?'Best wave '+deepest:'',top?'High score '+big(top):'','Rank '+rank.level+' · '+rank.title].filter(Boolean);
  const wave=g.mode==='clear'?g.wave+1:g.wave;
  return '<div class="masthead"><h1 id="panelTitle">Corpse<br><em>Control</em></h1><p>'+line.join('<i></i>')+'</p></div>'+
    '<div class="menuList">'+button(live?'<span>Continue run<small>'+(g.mode==='over'?'Wave '+g.wave+' lost':'Wave '+wave+' · '+CASH(g.cash))+'</small></span>':'Start run','play','green play')+
    button(icon('brain')+'<span>Customisation</span>'+bits(career.bits),'locker','pink wide')+
    button(icon('trophy')+'<span>Records</span>'+(free?'<span class="dotCount">'+free+' to spend</span>':'<em>'+fmt(credOf(stat))+' Cred</em>'),'records','blue wide')+
    '<div class="two">'+button('Settings','settings')+button('How to play','help')+'</div>'+
    (live&&g.mode!=='over'?button('End run &amp; bank '+bits(payout(g).total),'restart','padOption'):'')+'</div>'+
    '<div class="menuCorner"><div class="version">Version '+version+'</div></div>'
}
function settingsHTML(){
  const value=key=>key==='sound'?(muted?'off':'on'):settings[key];
  const row=([key,name,choices])=>{
    let control;
    if(key==='volume')control=button('−','set-volume-down','step',settings.volume<=0)+'<b>'+settings.volume+'%</b>'+button('+','set-volume-up','step',settings.volume>=100);
    else if(key==='screen')control=button(document.fullscreenElement?'Leave':'Enter','set-screen-go','',!document.fullscreenEnabled);
    else control=choices.map(([v,label])=>button((key==='colour'?'<i class="swatch" style="background:'+crossColours[v]+'"></i>':'')+(key==='colour'?'<span class="sr">'+label+'</span>':label),'set-'+key+'-'+v,value(key)===v?'gold':'')).join('');
    return '<div class="setting"><span>'+name+'</span><div>'+control+'</div></div>'
  };
  return closeButton+'<h1 id="panelTitle">Settings</h1><div class="settingGrid">'+settingList.map(row).join('')+'</div><div class="wipe">'+
    (askReset?'<span>Erase all Bits, unlocks, stats and records? This cannot be undone.</span>'+button('Keep them','keep','act green')+button('Erase','wipe','act red'):button('Reset all progress','reset','padOption'))+'</div>'
}
function settingAction(op){
  const [action,key,v]=op.split('-');
  if(action==='reset')askReset=true;
  if(action==='keep')askReset=false;
  if(action==='wipe'&&askReset){askReset=false;wipeCareer({});return}
  if(action==='set'){
    if(key==='sound'){if((v==='off')!==muted)toggleAudio()}
    else if(key==='volume')settings.volume=clamp(settings.volume+(v==='up'?10:-10),0,100);
    else if(key==='screen'){toggleScreen();return}
    else if(settingList.some(s=>s[0]===key&&s[2]?.some(c=>c[0]===v)))settings[key]=v;
    saveSettings();
    if(key==='touch'){touch=wantsTouch();resize()}
    if(key==='progress'&&v!=='off'){$('progressNote').className=v}
    if(key!=='sound'&&key!=='volume')fx(600,700,.05,.1);else fx(780,1100,.12,.16);
    priorMode=''
  }
  renderPanel();hud()
}
// Replace the saved career outright. The higher run number stops another open tab
// from saving the old progress back.
function wipeCareer(data){
  const runs=Math.max(career.runs,Number(data.runs)||0)+1;
  career=readProfile({...data,runs});tracker.log={};persist();
  savedBest=stat('max.wave');try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
  levels=null;reset();if(career.checkpoint&&game.resume(career.checkpoint))game.applyProfile(career,buffOf(career));
  setOverlay('menu')
}
// ---------- Title picture ----------
// The same graveyard painter with a lower horizon, the player up close, and a queue of zombies.
const menuBack=document.createElement('canvas'),menuFront=document.createElement('canvas');
let menuSize='',menuTime=0,parade=[],hero=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const paradeKinds=[0,2,1,8,6,3,7,10,9,4,5];
function paradeZombie(i,x){
  const type=paradeKinds[i%paradeKinds.length],z=game.makeZombie(0,type,x);
  return Object.assign(z,{x,row:[.0,.62,.3,.9][i%4],speed:20+Math.random()*16,down:0,order:i,look:i%4,hp:z.hpMax})
}
function drawMenu(dt){
  const W=game.W,H=game.H,S=Math.min(H/790,W/1440*1.12);c=screenCtx;
  if(menuSize!==[W,H,viewDpr].join()){
    menuSize=[W,H,viewDpr].join();
    makeScenery({W,H,line:-600,top:Math.round(H*.6),end:Math.round(H*.97),row:H*.054,trees:[[.02,1,0],[.2,.62,1],[.43,.74,0],[.995,.98,1]]},menuBack,menuFront,viewDpr);
    parade=[0,1,2,3,4,5].map(i=>paradeZombie(i,W*(.76+i*.075)))
  }
  if(calm.matches)dt=0;
  menuTime+=dt;
  c.drawImage(menuBack,0,0,W,H);
  for(let i=0;i<22;i++){
    const x=((i*331)%W)+Math.cos(menuTime*.5+i)*22,y=H*(.55+.4*((i*.37)%1))+Math.sin(i*25+menuTime*.65)*20;
    c.globalAlpha=.45+.45*Math.sin(i*43+menuTime*1.8);dot(x,y,2.4,'#eefa82');glow(x,y,10,'#dcff5080')
  }
  c.globalAlpha=1;
  const zs=1.72*S,floor=z=>H*(.80+.125*z.row);
  // A stand-in that borrows the real run, so outfit and gun paint always match.
  const crowdView=Object.create(game,{scale:{value:zs},mode:{value:'fight'}});
  const heroX=W*.585,heroY=H*.955;
  hero=Object.create(game,{scale:{value:2.75*S},time:{value:menuTime},reload:{value:0},walk:{value:0},kick:{value:hero?Math.max(0,hero.kick-dt):0,writable:true},
    player:{value:{x:heroX,y:heroY,step:0,walk:0}},aim:{value:hero?hero.aim:{x:W,y:H*.6}},mode:{value:'ready'}});
  // Aim at whoever is closest and drop them before they arrive.
  const next=parade.filter(z=>!z.down).sort((a,b)=>a.x-b.x)[0];
  if(next){
    const tx=next.x-8*zs,ty=floor(next)-76*zs,k=Math.min(1,dt*7);
    hero.aim.x+=(tx-hero.aim.x)*k;hero.aim.y+=(ty-hero.aim.y)*k;
    if(next.x<W*.765&&dt){next.down=.42;hero.kick=.115;next.shot=.07}
  }
  for(const z of parade){
    if(z.down){z.down-=dt;if(z.down<=0)Object.assign(z,paradeZombie(z.order+6,Math.max(W*1.06,...parade.map(o=>o.x+W*.075))))}
    else{z.x-=z.speed*S*dt*1.5;z.phase+=dt*3.4}
  }
  for(const z of [...parade].sort((a,b)=>a.row-b.row)){
    const y=floor(z);
    oval(z.x+2,y,34*zs*z.k.size,9*zs*z.k.size,'#0d2d3091');
    c.save();
    if(z.down){const t=1-z.down/.42;c.globalAlpha=1-t*t;c.translate(z.x,y);c.rotate(t*1.5);c.scale(1-t*.3,1-t*.3);c.translate(-z.x,-y)}
    const view=Object.create(crowdView,{foot:{value:()=>y}});
    zombie(view,z);c.restore()
  }
  oval(heroX,heroY,46*hero.scale,12*hero.scale,'#07202699');
  player(hero);
  const flash=parade.find(z=>z.down>.35);
  if(flash){
    const b=hero.barrel(0);
    local(b.mx,b.my,2.3*S,b.angle,()=>{glow(5,0,63,'#ffda3299');flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')})
  }
  c.drawImage(menuFront,0,H-150*S,W,205*S)
}

// ---------- main.js ----------
const $=id=>document.getElementById(id), field=$('field'), stage=$('stage'), panel=$('panel');
let screenCtx,background=document.createElement('canvas'),foreground=document.createElement('canvas');
let touch=wantsTouch(), rotated=false, overlay='', tab='guns',overButton=false;
let viewDpr=1,rightPointer=null,leftPointer=null,fireHeld=false,queued=false,move={x:0,y:0},keys=new Set();
let savedBest=0,muted=false;
try{savedBest=Number(localStorage.getItem('corpsecontrol.best'))||0;muted=localStorage.getItem('corpsecontrol.mute')==='yes'}catch{}
let ac,noise;
function audioInit(){
  if(muted)return;
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)();
      noise=ac.createBuffer(1,ac.sampleRate*.52,ac.sampleRate);
      const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    }
    wakeAudio()
  }catch{}
}
// Phones stop the sound for calls and the lock screen, and only start it again when asked.
function wakeAudio(){if(ac&&!muted&&ac.state!=='running')ac.resume()?.catch?.(()=>{})}
function fx(freq,end,level,duration,type='sine',delay=0){
  level*=settings.volume/100;
  if(!ac||muted||!level)return;
  // Anything started while it is stopped would all play at once later.
  if(ac.state!=='running'&&ac.currentTime>0)return;
  const t=ac.currentTime+delay,gain=ac.createGain();let src;
  if(type==='noise'){
    src=ac.createBufferSource();src.buffer=noise;
    const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
    src.connect(filter);filter.connect(gain)
  }else{
    src=ac.createOscillator();src.type=type;src.frequency.setValueAtTime(freq,t);src.frequency.exponentialRampToValueAtTime(end,t+duration);src.connect(gain)
  }
  gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  gain.connect(ac.destination);src.start(t);src.stop(t+duration+.01)
}
function eventFX(kind,d){
  tracker.on(kind,d,game);
  switch(kind){
    case 'shot':
      flashShot(d);
      fx(5400,210,.45,.18,'noise');fx(d.g.id===1?210:147,36,d.g.id===8?.13:.22,.18+(d.g.id===6?.19:0),'triangle');break;
    case 'impact':
      hitEffect(game,d);fx(900,180,.2,.115,'noise');if(d.shield||d.plate)fx(1900,900,.07,.09,'square');else if(d.helmet)fx(1310,348,.13,.26);else if(d.head)fx(790,366,.1,.12);break;
    case 'cash':pop(d.x,d.y,'+'+CASH(d.n),'#c3ff56',30);fx(1180,1670,.055,.12,'sine',.045);break;
    case 'loading':fx(900,100,.18,.135,'noise');break;
    case 'equip':case 'loaded':if(kind==='equip')saveRun();fx(3200,720,.14,.095,'noise');fx(1600,480,.18,.11,'noise',.07);break;
    case 'wall':
      fx(500,45,.48,.28,'noise');fx(96,38,.16,.21);shake=d.broken?5:2;
      burst(game.line,game.foot(d.i)-27,d.broken?21:6,['#ffc865','#e48d47','#803e35']);
      if(d.broken){pop(game.line,game.foot(d.i)-60,'BREACH!','#ff874f',35,1.4);fx(270,94,.075,.52,'sawtooth')}
      break;
    case 'buy':saveRun();fx(860,1430,.09,.22);fx(1600,1990,.04,.19,'sine',.09);break;
    case 'start':
      fx(190,60,.24,.28,'triangle');fx(760,130,.28,.23,'noise');
      announce(isBoss(d)?'Boss wave!':isRush(d)?'Stampede!':debut[d]?kinds[debut[d]].name+'s incoming!':'Wave '+d);
      break;
    case 'boss':announce(d.z.k.name+'!');shake=5;fx(95,38,.34,1.1,'sawtooth');fx(300,60,.3,.8,'noise');break;
    case 'roar':fx(150,52,.24,.75,'sawtooth');fx(420,90,.2,.5,'noise');break;
    case 'scream':ring(d.x,d.y,300*game.scale,'#ff6f8e',.7,8);ring(d.x,d.y,190*game.scale,'#ffd0dc',.5,5);fx(820,1650,.07,.5,'sawtooth');fx(1240,2100,.04,.45,'square',.04);break;
    case 'spit':fx(520,190,.12,.2,'triangle');fx(1500,300,.1,.16,'noise');break;
    case 'splash':burst(d.x,d.y,10,['#c9ff4a','#8fd42a','#f3ffb0'],150);if(d.shot){hitmark=.15;markColor='#d8ff6a';pop(d.x,d.y-20,'NOT TODAY!','#d8ff6a',22,.6)}fx(1300,220,.17,.2,'noise');break;
    case 'blast':ring(d.x,d.y,d.r,'#ffb14a',.42,16);burst(d.x,d.y,26,['#ff9b3d','#ffe07a','#c79bd0','#8a5f9c'],330);shake=Math.max(shake,5);fx(900,40,.5,.5,'noise');fx(130,34,.3,.45,'triangle');break;
    case 'blasted':drop(game,d.z);break;
    case 'broken':pop(d.x,d.y-40,d.what==='shield'?'SHIELD DOWN!':'ARMOUR OFF!','#a8d4ff',30,1);burst(d.x,d.y,18,['#dfeaf5','#8ea0b3','#5d7085'],260);shake=Math.max(shake,3);fx(2100,240,.2,.4,'square');fx(1500,200,.3,.3,'noise');break;
    case 'cripple':pop(d.z.x,game.foot(d.z.lane)-60,'CRIPPLED!','#ffd27a',22,.7);fx(700,160,.14,.14,'square');break;
    case 'summon':ring(d.z.x,game.foot(d.z.lane)-40,120*game.scale,d.grave?'#59efff':'#ff9ad0',.5,8);fx(d.grave?300:500,d.grave?900:220,.1,.45,'triangle');break;
    case 'clear':case 'over':
      saveRun();
      if(game.done>savedBest){
        savedBest=game.done;
        try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
      }
      if(kind==='over'){fx(230,35,.26,.81,'triangle');fx(500,60,.37,.5,'noise')}
      else fx(474,1370,.105,.3,'triangle');
      setOverlay(kind);calmClicks(600);break
  }
}
let game=new Run(eventFX);
// Bonuses first: the sandbags were saved with them in place.
game.applyProfile(career,buffOf(career));game.resume(career.checkpoint);
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const splash='<div class="splash">'+icon('skull')+'Corpse Control</div>';
const closeButton='<button id="close" class="square" data-op="close" aria-label="Close">'+icon('exit')+'</button>';
const button=(label,op,style='',disabled=false)=>'<button class="'+style+'" data-op="'+op+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
let trail=[],home=false,activeGun=-1,oldCombo=0,priorMode='';
function announce(msg){
  const el=$('announcement');el.textContent=msg;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
}
function put(id,s){
  const el=$(id);if(el.textContent!==String(s))el.textContent=s
}
function hud(){
  const g=game,gun=g.gun;
  if(g.mode!==priorMode){
    priorMode=g.mode;stage.classList.toggle('fight',g.mode==='fight');
    $('actions').hidden=g.mode!=='ready';$('hints').hidden=g.mode!=='fight'||settings.hints==='off'||touch&&thumbsUsed===3;
    
    $('load').title=g.mode==='ready'?'Browse weapons':'Reload (R)';
  }
  if(gun!==activeGun){
    activeGun=gun;gunArt($('weaponArt'),gun);
  }
  put('round',g.wave);put('start','Start wave '+g.wave);put('count',g.waveKills+' / '+g.total);put('balance',CASH(g.cash));
  const percent=(100*g.waveKills/g.total).toFixed(2)+'%';
  if($('progress').dataset.p!==percent){$('progress').dataset.p=percent;$('progress').style.width=percent}
  put('weapon',gun.name);put('ammo',g.reload?'Reloading':g.ammo[gun.id]);put('capacity',g.reload?'':'/ '+gun.mag);
  $('ammo').classList.toggle('reloading',!!g.reload);
  if(oldCombo!==g.combo){
    put('multiplier','×'+g.combo);put('cashBonus','Cash ×'+Number(comboBonus(g.combo).toFixed(2)));oldCombo=g.combo;
    $('streak').classList.remove('pop');if(g.combo){void $('streak').offsetWidth;$('streak').classList.add('pop')}
  }
}
function updateAudio(){
  $('audio').innerHTML=icon(muted?'mute':'sound');$('audio').setAttribute('aria-label',muted?'Enable sound':'Mute sounds');
  $('audio').title=(muted?'Enable sound':'Mute sounds')+' (M)'
}
function toggleAudio(){
  muted=!muted;try{localStorage.setItem('corpsecontrol.mute',muted?'yes':'no')}catch{}
  updateAudio();audioInit();fx(600,700,.05,.12)
}
function stats(items){
  return '<div class="panelStats">'+items.map(([label,value])=>'<div><b>'+value+'</b>'+label+'</div>').join('')+'</div>'
}
function modIcon(key){
  const common={
    laser:'<rect x="3" y="19" width="31" height="20" rx="4" fill="#586d88"/><path fill="#bad4e6" d="M7 18v-5h20v5M7 25h17"/><rect x="25" y="20" width="10" height="18" fill="#ff7b48"/><path stroke="#ff6551" d="M36 29h18M47 22l7-3M47 36l7 3"/>',
    scope:'<circle cx="29" cy="29" r="23" fill="#9db9d5"/><circle cx="29" cy="29" r="18" fill="#3b92ae"/><path stroke="#c4faff" d="M16 23q2-6 10-8"/><path d="M29 10v12m0 14v12M10 29h12m14 0h12"/><circle cx="29" cy="29" r="3" fill="#ffdf62" stroke-width="1"/>',
    extended:'<path fill="#7995b4" d="M14 3h22q1 25 13 43l-22 9Q15 35 14 3Z"/><path stroke="#b8d6e9" d="M20 10q1 16 9 34"/><path fill="#ffbd44" d="M20 46l26-10 6 12-26 9Z"/><path stroke="#172639" d="M30 9l1 6m1 6 2 5"/>',
    dual:'<g transform="rotate(12 28 28)"><rect x="7" y="5" width="18" height="44" rx="3" fill="#5a7292"/><rect x="29" y="9" width="18" height="44" rx="3" fill="#8aa2be"/><path fill="#ffd07a" d="M4 21h47v14H4Z"/><path d="M8 30h39M12 10v6M34 14v3"/></g>',
    fmj:'<g transform="rotate(22 29 29)"><path fill="#f5ad37" d="M11 26h15v26H11zM32 22h15v26H32z"/><path fill="#ff7947" d="M12 25Q11 14 18 8q7 5 7 17zM33 22Q33 11 40 4q6 6 6 18Z"/><path d="M11 45h14m7-4h15"/><path stroke="#ffea8d" d="M16 31v9m21-13v9"/></g>',
    akimbo:'<path fill="#8faacc" d="M5 6h40v14H24l-4 17H6l5-17H5Z"/><path fill="#ffbf44" d="M52 27H15v13h19l4 14h13l-5-14h6Z"/><path stroke="#fff4bd" d="M12 12h25M21 33h25"/>'
  };
  const drawing=common[key]||'<path fill="#ffbf42" d="M29 3 36 19 54 22 41 35 44 52 29 44 13 52 16 35 3 22 21 19Z"/><path d="m29 17-6 13h6l-2 10 9-14h-7z" fill="#344257"/>';
  return '<svg aria-hidden="true" viewBox="0 0 58 58" stroke="#0b1424" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none">'+drawing+'</svg>'
}
function upgradeHTML(gun){
  const base=buildGun(gun.id),standing=g=>g.braced?.6:1;
  const num=n=>Number(n.toFixed(2));
  const range=g=>num(g.rest*standing(g))+'° – '+num(g.peak*standing(g))+'°';
  const rows=[
    ['Damage',g=>num(g.dmg)],['Fire rate',g=>num(g.rate)+'/s'],
    ['Magazine',g=>g.mag],['Reload',g=>num(g.reload)+'s'],['Kill cash',g=>'×'+g.pay],
    ['Standing spread',range],['Aim line',g=>Math.round(g.guide/1440*100)+'% of field']
  ];
  const mods=optionsFor(gun.id);
  const art='<div class="gunSummary"><span class="fitted">Equipped</span><h2>'+gun.name+'</h2><div class="blueprint"><canvas data-gun="'+gun.id+'"></canvas></div>';
  const values=rows.map(([title,read])=>'<div><span>'+title+'</span><b class="'+(read(base)!==read(gun)?'better':'')+'">'+read(gun)+'</b></div>').join('');
  const items=mods.map(({key,name,description,cost},i)=>{
    const owned=gun.mods.includes(key);
    return '<div class="modRow '+(owned?'installed':i===5?'special':'')+'">'+modIcon(key)+'<div><h3>'+name+'</h3><span>'+description+'</span></div>'+button(owned?'Fitted':CASH(cost),'mod-'+key,'act gold',owned||game.cash<cost)+'</div>'
  }).join('');
  return '<div class="workshop">'+art+'<div class="modStats">'+values+'</div><div class="modNote">'+(gun.pierce?'Rounds punch through every zombie they kill.':'Upgrades stay with this weapon for the run.')+'</div></div><div class="choices">'+items+'</div></div>'
}
function shopHTML(){
  let g=game;
  const top='<div class="notes"><h1 id="panelTitle">Shop</h1><div class="tabs">'+button('Weapons','guns',tab==='guns'?'gold':'')+button('Upgrades','mods',tab==='mods'?'gold':'')+button('Barricade','wall',tab==='wall'?'gold':'')+'</div><div class="cashDisplay">'+icon('notes')+CASH(g.cash)+'</div></div>'+closeButton;
  if(tab==='mods')return top+upgradeHTML(g.gun);
  if(tab==='guns')return top+'<div class="inventory">'+g.arsenal.map((gun,i)=>{
    const owns=g.ammo[i]!==undefined,active=g.gun===gun;
    const label=active?'Upgrade':owns?'Equip':CASH(gun.cost);
    return '<div class="card '+(active?'equipped':'')+'"><header><h3>'+gun.name+'</h3><span>'+(active?'Equipped':gun.type)+'</span></header><main><canvas data-gun="'+i+'"></canvas>'+button(label,active?'mods':'gun'+i,'act '+(owns?'green':'gold'),!owns&&g.cash<gun.cost)+'</main><div class="stats"><span>DMG <b>'+Number(gun.dmg.toFixed(1))+'</b></span><span>Mag <b>'+gun.mag+'</b></span><span><b>'+Number(gun.rate.toFixed(2))+'</b> / sec</span><span>Cash <b>×'+gun.pay+'</b></span></div></div>'
  }).join('')+'</div>';
  const max=g.wallMax,next=tiers[g.tier+1]&&g.wallAt(g.tier+1),cost=tierPrice[g.tier];
  return top+'<div class="defence"><h2>Sandbags <em>Lv. '+(g.tier+1)+'</em></h2><p>Section 1 is at the top. Zombies that got through before a repair keep moving.</p><div class="wallgrid">'+g.wall.map((h,i)=>
    '<div class="lane">Section '+(i+1)+'<div class="track"><i style="width:'+100*h/max+'%"></i></div>'+(h?h+' / '+max:'Breach')+button(h===max?'Intact':'Fix '+CASH(g.repairCost(i)),'fix'+i,'act gold',h===max||g.repairCost(i)>g.cash)+'</div>'
  ).join('')+'</div>'+button('Repair all · '+CASH(g.fixAll),'all','act green',!g.damage||g.fixAll>g.cash)+'<hr class="divider">'+(next?'<h3>Reinforce all seven sections</h3><p>Increase each section from '+max+' to '+next+' HP and fully repair the line.</p>'+button('Upgrade · '+CASH(cost),'upgrade','gold act',cost>g.cash):'<h3>Maximum strength</h3>')+'</div>'
}
function renderPanel(){
  const g=game;
  panel.className=overlay;
  let html='';
  if(overlay==='shop')html=shopHTML();
  if(overlay==='locker')html=lockerHTML();
  if(overlay==='menu')html=menuHTML();
  if(overlay==='settings')html=settingsHTML();
  if(overlay==='pause')html=closeButton+splash+'<h1 id="panelTitle">Paused</h1><p>Wave '+g.wave+' · '+CASH(g.cash)+' · Combo ×'+g.combo+'</p><div class="stack">'+button('Resume','close','green')+'<div class="two">'+button(icon('trophy')+' Records','records','blue')+button('Settings','settings')+'</div><div class="two">'+button('How to play','help')+button('Main menu','home')+'</div>'+button('End run','restart','padOption')+'</div>';
  if(overlay==='help')html=closeButton+splash+'<h1 id="panelTitle">How to play</h1><div class="helptext"><p><b>Hold the line.</b> Stop every zombie before it reaches the left edge. Buy repairs, guns and upgrades in the shop between waves.</p><p><b>Aim high.</b> Headshots do 2.5× damage. Each headshot kill adds 1 to your combo and 5% to your cash, with no limit. A shot that misses completely, or a kill that isn\'t a headshot, resets it.</p><p><b>Pick your gun.</b> Pistols pay the most per kill, big guns the least. Huntsman and M700 rounds punch through every zombie they kill.</p><p><b>Know your enemy.</b> Leg shots slow them down. Shoot Bloaters near a crowd. Bosses come every fifth wave.</p><p><b>Fire in bursts.</b> Moving and rapid fire widen your aim. Pause between shots to steady it.</p>'+(touch?
      '<p><b>Left thumb moves.</b> Touch anywhere on the left half and slide. <b>Right thumb shoots.</b> Tap, hold or drag over your targets. Tap your weapon to reload.</p>':
      '<div class="keys"><span><kbd>Arrows / WASD</kbd>Move</span><span><kbd>Mouse</kbd>Aim &amp; fire</span><span><kbd>R</kbd>Reload</span><span><kbd>B</kbd>Shop</span><span><kbd>Wheel / 1–9</kbd>Switch gun</span><span><kbd>Esc</kbd>Pause</span></div>')+'</div><div class="row">'+button('Got it','close','green')+'</div>';
  if(overlay==='restart')html=splash+'<h1 id="panelTitle">End this run?</h1><p>Collect '+bits(payout(g).total)+' Brain Bits now. Your cash, weapons and barricade will reset. All Customisation purchases stay.</p><div class="row">'+button('Cancel','close')+button('End &amp; bank','bank','pink')+'</div>';
  if(overlay==='clear')html=splash+'<h1 id="panelTitle">Wave '+g.wave+' <em>cleared!</em></h1>'+stats([['Kills',g.waveKills],['Earned',CASH(g.waveMoney)],['Combo','×'+g.combo],['Score',fmt(g.score)]])+'<p>'+(g.damage?g.wall.filter(n=>n<g.wallMax).length+' of 7 sections damaged.':'All seven sections are intact.')+' You have <b>'+CASH(g.cash)+'</b>.</p><div class="row">'+button('$ Shop','shop','gold')+button('Main menu','home')+button('Start wave '+(g.wave+1),'start','green')+'</div><button class="padOption bank" data-op="restart">End run &amp; bank '+bits(payout(g).total)+'</button>';
  if(overlay==='over')html=overHTML(g);
  if(overlay==='summary')html=summaryHTML(g);
  if(overlay==='records')html=recordsHTML();
  panel.innerHTML=html;
  if(overlay==='locker')paintPreviews();
  for(const canvas of panel.querySelectorAll('canvas[data-gun]'))gunArt(canvas,g.arsenal[+canvas.dataset.gun]);
}
function release(){fireHeld=queued=false;rightPointer=null;liftStick()}
// A panel that opens by itself can land under a finger that is still shooting. Ignore clicks for
// a moment, and for a little longer while a burst of them is still coming.
let calmUntil=0,calmLimit=0,armedAt=0;
function calmClicks(ms){const now=performance.now();calmUntil=now+ms;calmLimit=now+1500;$('shade').classList.add('fresh')}
function tooSoon(){
  const now=performance.now();if(now>=calmUntil)return false;
  calmUntil=Math.max(calmUntil,Math.min(now+300,calmLimit));return true
}
// Panels that open on top of another screen and go back to it when closed.
const subPanels=new Set(['shop','locker','restart','records','settings','help']);
function setOverlay(next,back=false){
  if(!back){if(!subPanels.has(next))trail=[];else if(next!==overlay)trail.push(overlay)}
  if(next==='menu')home=true;else if(!subPanels.has(next))home=false;
  // The second half of a double click on a button should not fire the gun.
  if(overlay&&!next)armedAt=performance.now()+250;
  calmUntil=0;frozen=false;overlay=next;release();$('shade').hidden=!next;$('hud').inert=!!next;field.inert=!!next;
  $('shade').className=next;stage.classList.toggle('home',home);
  if(next)renderPanel();else{field.focus({preventScroll:true});overButton=false}
  hud()
}
function start(){
  if(game.mode!=='ready'&&game.mode!=='clear')return;
  audioInit();setOverlay('');game.start();hud()
}
function reset(fight=false){
  syncCareer();runNumber=career.runs;retired=false;receipt=null;priorMode='';const {W,H}=game;game=new Run(eventFX);game.applyProfile(career,buffOf(career));tracker.newWave();tracker.streak=0;oldCombo=-1;game.size(W,H);particles.length=words.length=fallen.length=flares.length=rings.length=0;shake=hitmark=0;
  $('announcement').classList.remove('show');tab='guns';setOverlay('');if(fight)start()
}
function closePanel(){
  if(subPanels.has(overlay))setOverlay(trail.pop()||'',true);
  else if(overlay==='pause')setOverlay('');
}
function pause(){
  if(overlay){closePanel();return}
  setOverlay(game.mode==='fight'?'pause':'menu')
}
// Pick up wherever the current run was left.
function play(){
  audioInit();
  if(game.mode==='over')setOverlay('over');
  else if(game.mode==='clear')setOverlay('clear');
  else if(game.mode==='fight'||game.done||game.continues)setOverlay('');
  else start()
}
function goHome(){
  if(overlay==='summary')reset();
  setOverlay('menu')
}
function shop(){
  if(overlay==='shop')closePanel();else if(!overlay||overlay==='clear')setOverlay('shop');
}
panel.addEventListener('click',e=>{
  const el=e.target.closest('[data-op]');if(!el||el.disabled||tooSoon())return;
  let op=el.dataset.op;
  if(op==='start')return start();
  if(op==='close')return closePanel();
  if(op==='play')return play();
  if(op==='home')return goHome();
  if(op==='locker')return openLocker();
  if(op==='records')return openRecords();
  if(['settings','help'].includes(op))return setOverlay(op);
  if(overlay==='settings')return settingAction(op);
  if(overlay==='locker')return storeAction(op);
  if(overlay==='records')return recordAction(op);
  if(op==='carry'&&overlay==='over')return carryOn();
  if(op==='bank'&&['restart','over'].includes(overlay)){
    retired=overlay==='restart';game.mode='over';bankRun();setOverlay('summary');calmClicks(350);return
  }
  if(op==='again')return reset(true);
  if(['restart','pause','shop'].includes(op))return setOverlay(op);
  if(op==='guns'||op==='wall'||op==='mods')tab=op;
  else if(op.startsWith('mod-'))game.install(op.slice(4));
  else if(op==='all')game.restore();
  else if(op==='upgrade')game.upgrade();
  else if(op.startsWith('gun'))game.equip(+op[3]);
  else if(op.startsWith('fix'))game.repair(+op[3]);
  renderPanel();hud()
});
$('shade').onclick=e=>{if(e.target===$('shade'))closePanel()};
$('start').onclick=start;$('shop').onclick=shop;$('pauseBtn').onclick=pause;$('audio').onclick=toggleAudio;
$('menuBtn').onclick=()=>setOverlay('menu');
$('help').onclick=()=>setOverlay('help');
$('load').onclick=()=>{if(game.mode==='ready')shop();else game.load()};
function toggleScreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>announce('Fullscreen unavailable'))
}
$('fullscreen').onclick=toggleScreen;$('fullscreen').hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=>{$('fullscreen').innerHTML=icon(document.fullscreenElement?'shrink':'expand');resize()});
let lastShape='';
function resize(){
  let width=window.innerWidth,height=window.innerHeight;
  // Only turn the game sideways on phones and tablets, where the player can turn the screen too.
  rotated=height>width&&matchMedia('(pointer:coarse)').matches;
  if(rotated)[width,height]=[height,width];
  stage.classList.toggle('rotated',rotated);stage.classList.toggle('touch',touch);
  const ratio=width/height;
  const W=clamp(790*ratio,1440,2220),H=clamp(W/ratio,790,1240),scale=Math.min(width/W,height/H);
  stage.style.width=W*scale+'px';stage.style.height=H*scale+'px';
  document.documentElement.style.fontSize=scale+'px';
  const dpr=clamp(window.devicePixelRatio*scale,1,2);
  // Phones report a resize for all sorts of reasons. Do nothing unless something changed.
  const shape=[W,H,scale,dpr,rotated,touch].join();if(shape===lastShape)return;lastShape=shape;
  viewDpr=dpr;game.size(W,H);screenCtx=setup(field,W,H,dpr);
  makeScenery(game,background,foreground,dpr);frozen=false;wallCache.length=0;
  if(leftPointer!==null)placeStick();
  hud()
}
function point(e){
  const r=stage.getBoundingClientRect();
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  return {x:game.W*(rotated?v:u),y:game.H*(rotated?1-u:v)}
}
// On a touch screen the left half moves and the right half aims and shoots.
// The stick has no fixed place: its centre is wherever the left thumb comes down.
const stickReach=56,stickSlack=8;
let stickAt=null,thumbsUsed=0;
function placeStick(){const p=point(stickAt),s=$('joystick').style;s.left=p.x+'rem';s.top=p.y+'rem'}
function dropStick({clientX,clientY}){
  // Kept in screen pixels, so it still holds if the page changes size under the thumb
  stickAt={clientX,clientY};placeStick();$('joystick').classList.add('on');moveStick(stickAt)
}
function moveStick(e){
  const p=point(e),from=point(stickAt),dx=p.x-from.x,dy=p.y-from.y,l=Math.hypot(dx,dy)||1;
  const pull=clamp((l-stickSlack)/(stickReach-stickSlack),0,1)/l,knob=Math.min(1,stickReach/l);
  move={x:dx*pull,y:dy*pull};
  $('joystick').firstElementChild.style.transform='translate('+dx*knob+'rem,'+dy*knob+'rem)'
}
function liftStick(){leftPointer=stickAt=null;move={x:0,y:0};$('joystick').classList.remove('on')}
// The touch hint goes once both thumbs have been used.
function usedThumb(n){thumbsUsed|=n;if(thumbsUsed===3)$('hints').hidden=true}
function pointAim(p){
  game.aim={x:clamp(p.x,0,game.W),y:clamp(p.y,0,game.H)}
}
// A very quick tap can be over before it is caught.
function grab(e){try{field.setPointerCapture(e.pointerId)}catch{}}
window.addEventListener('pointerdown',e=>{
  audioInit();
  if(e.pointerType==='touch'&&!touch&&settings.touch==='auto'){touch=true;resize()}
  if(overlay||e.button!==0||e.target!==field)return;
  const pt=point(e);
  // A second finger on the left half aims, so nothing near the sandbags is out of reach.
  if(touch&&e.pointerType!=='mouse'&&game.mode==='fight'&&leftPointer===null&&pt.x<game.W/2){
    e.preventDefault();leftPointer=e.pointerId;grab(e);dropStick(e);usedThumb(1);return
  }
  if(game.mode==='ready'){pointAim(pt);return}
  if(game.mode!=='fight'||rightPointer!==null)return;
  e.preventDefault();overButton=false;grab(e);rightPointer=e.pointerId;
  pointAim(pt);fireHeld=queued=true;
  if(e.pointerType!=='mouse')usedThumb(2);
},{capture:true});
window.addEventListener('pointermove',e=>{
  if(overlay)return;
  if(e.pointerId===leftPointer)moveStick(e);
  else if(e.pointerId===rightPointer)pointAim(point(e));
  else if(e.pointerType!=='touch'){
    overButton=e.target!==field;
    if(!overButton)pointAim(point(e));
  }
});
function pointerUp(e){
  if(leftPointer===e.pointerId)liftStick();
  if(rightPointer===e.pointerId){rightPointer=null;fireHeld=false}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,pointerUp);
field.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='TEXTAREA')return;
  const k=e.code;
  if(k==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&overlay)return;
  if(k.startsWith('Arrow')||k==='Space')e.preventDefault();
  if(e.repeat)return;
  audioInit();keys.add(k);
  if(k==='KeyB')shop();
  else if(k==='KeyL'){if(overlay==='locker')closePanel();else if(overlay==='menu')openLocker()}
  else if(k==='KeyC'){if(overlay==='records')closePanel();else if(['menu','pause'].includes(overlay))openRecords()}
  else if(k==='KeyM')toggleAudio();
  else if(k==='KeyF')toggleScreen();
  else if(k==='Escape'||k==='KeyP')pause();
  else if(k==='Space'&&overlay==='menu')play();
  else if(k==='Space'&&(overlay==='clear'||(!overlay&&game.mode==='ready')))start();
  else if(!overlay&&game.mode==='fight'){
    if(k==='KeyR')game.load();
    if(/^Digit[1-9]$/.test(k)&&game.ammo[+k[5]-1]!==undefined)game.equip(+k[5]-1)
  }
});
// The wheel steps through the guns you own. Trackpads send many small moves, so add them up.
let wheelSum=0,wheelAt=0,wheelLast=0;
stage.addEventListener('wheel',e=>{
  if(overlay||e.ctrlKey)return;
  e.preventDefault();
  if(!['fight','ready'].includes(game.mode))return;
  const now=performance.now(),move=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);
  if(now-wheelLast>250||Math.sign(move)!==Math.sign(wheelSum))wheelSum=0;
  wheelLast=now;
  wheelSum+=move;
  if(Math.abs(wheelSum)<40||now-wheelAt<110)return;
  const owned=guns.filter(g=>game.ammo[g.id]!==undefined).map(g=>g.id),step=wheelSum>0?1:-1;
  wheelSum=0;wheelAt=now;
  if(owned.length<2)return;
  game.equip(owned[(owned.indexOf(game.gun.id)+step+owned.length)%owned.length]);
  // One name at a time above the player
  for(let i=words.length-1;i>=0;i--)if(words[i].gun)words.splice(i,1);
  pop(game.player.x,game.player.y-128*game.scale,game.gun.name,'#fff7da',25,.6);words[words.length-1].gun=true;hud()
},{passive:false});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  // Macs never report letting go of a letter while Cmd is down.
  if(e.key==='Meta')keys.clear();
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&!e.target.matches(':focus-visible'))e.preventDefault()
});
function away(){release();keys.clear();if(settings.blur==='on'&&!overlay&&game.mode==='fight')setOverlay('pause')}
window.addEventListener('blur',away);
document.addEventListener('visibilitychange',()=>{if(document.hidden){away();keepLog()}else wakeAudio()});
window.addEventListener('pagehide',keepLog);
window.addEventListener('resize',resize);
document.fonts.ready.then(()=>{frozen=false});
let last=0,bank=0,frozen=false;
function frame(t){
  let dt=Math.min(.1,(t-last)*.001);last=t;
  if(!overlay){
    frozen=false;
    const held=(a,b)=>keys.has(a)||keys.has(b)?1:0;
    const x=move.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const y=move.y+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    bank+=dt;
    while(bank>=TICK&&!overlay){game.tick(TICK,{x,y,fire:(fireHeld||queued)&&performance.now()>=armedAt});queued=false;bank-=TICK}
    if(game.mode==='fight')tracker.log.time=(tracker.log.time||0)+dt;
    hud();
  }else{if(overlay!=='menu')dt=0;bank=0}
  checkRecords();placeNotice();
  // The title screen stays alive. Every other panel sits over a still picture.
  if(overlay==='menu')drawMenu(dt);
  else if(!frozen){if(home)drawMenu(0);else drawScene(game,dt);frozen=!!overlay}
  showFps();
  requestAnimationFrame(frame)
}
updateAudio();resize();hud();
// A lost wave stays open until you continue or bank it, even after a reload.
setOverlay(game.mode==='over'?'over':'menu');
requestAnimationFrame(frame);


// The game is running, so the loading message can go.
document.getElementById('loading').remove();

'use strict';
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
    this.score=0;this.spent=0;this.continues=0;this.bosses=0;this.topKill=0;this.topGun=0;this.fired=0;this.revived=0;this.legacy=0;this.touched=0;this.missed=0;this.fixed=0;this.fitted=0;this.globs=[];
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
    const {done,wall,tier,cash,kills,earnings,shots,headshots,best,combo,gun,ammo,score,spent,continues,bosses,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted}=this;
    return {v:2,failed,done,wall:[...wall],tier,cash,kills,earnings,shots,headshots,best,combo,score,spent,continues,bosses,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted,
      active:gun.id,mods:this.arsenal.map(g=>[...g.mods]),owned:guns.filter(g=>ammo[g.id]!==undefined).map(g=>g.id)};
  }
  resume(data){
    if(!data||this.mode!=='ready'||tiers[data.tier]===undefined)return false;
    // Older checkpoints have no score, continues or records.
    const extra=['score','spent','continues','bosses','topKill','topGun','fired','revived','legacy','touched','missed','fixed','fitted'];
    data={...data};if(data.v===undefined)data.legacy=1;
    // An earlier version could store -1 here after a Bloater set itself off.
    if(data.topGun<0)data.topGun=0;// A run saved before these were tracked cannot prove a clean record.
    for(const k of ['touched','missed','fixed','fitted'])if(data[k]===undefined)data[k]=1;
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
      last:!this.ammo[g.id],pierce:g.pierce,through:0,safe:false,spun:this.time<this.spunUntil&&(g.id===3||g.id===6)&&!g.mods.includes('scope')};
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
  // A round that never touched anything is a miss. One that already hit is not.
  lost(b){if(!b.through){this.missed=1;this.emit('miss',{id:b.id})}}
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
    const kill=z.hp<=0,through=b.through,safe=b.safe;
    const data={x:b.x,y:b.y,head,helmet,plate,shield,zone,dmg,kill,z,id:b.id,through};
    if(kill&&b.pierce){
      // Follow-up hits cannot break the combo once the first kill was a headshot.
      if(!through)b.safe=head;
      b.through++;
    }else b.result=data;
    this.emit('impact',data);
    if(kill)this.award(z,{head,zone,id:b.id,last:b.last,spun:b.spun,safe,through});
  }
  // Only a killing shot changes the combo. Splash kills leave it alone.
  award(z,how){
    if(!how.blast){
      if(how.head){this.combo++;this.best=Math.max(this.combo,this.best)}else if(!how.safe)this.combo=0;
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
    const z=this.makeZombie(lane,type,x);z.rise=rise;z.look=lane%4;this.enemies.push(z);this.total++;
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
      if(!this.wall[i]&&z.x<=attackAt+1)z.passed=true;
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
      if(z.x<=0){this.mode='over';for(const b of this.bullets)this.lost(b);this.bullets=[];this.emit('over');return}
    }
    this.enemies=this.enemies.filter(z=>z.hp>0);
    if(!this.pending.length&&!this.enemies.length){
      for(const b of this.bullets)this.lost(b);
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

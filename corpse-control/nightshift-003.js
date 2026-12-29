'use strict';

;
// stubs.js
'use strict';
// Survival's drawing code expects these names, which normally come from its main.js.
// They are quiet stand-ins, so the art can be used on its own page without starting the main game.
const spare=document.createElement('div'),$=id=>document.getElementById(id)||spare,field=$('field'),stage=$('stage'),panel=null;
let game,coop=null,range=null,overlay='',touch=false,rotated=false,practice=false,ending=null,owner=false,screenCtx=null,muted=false,runNumber=0;
let career={outfit:{},paint:[],stats:{},unlocks:[],name:''};
const fx=()=>{},once=()=>false,announce=()=>{},stat=k=>career.stats[k]||0,lessonOn=()=>false,offRecord=()=>true,saveRun=()=>{},persist=()=>{},toast=()=>{};
const settings={calm:'off',numbers:'on',shake:'off',touch:'auto',cross:'medium',colour:'cream',volume:65,master:100};


;
// ../survival/engine.js

// Distances and projectile speeds use world units. One second is 120 simulation ticks.
const LANES=7, TICK=1/120, clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const CASH=n=>'$'+n.toLocaleString('en-US');
// Kill cash for each gun: the weaker or slower it is, the better it pays.
const killPay=[1.25,1,1.2,1.1,1,1,1,.95,.85,1.05,.9,1,.9,.9,.85,1.15,1.2,1,1.1,1,1.8,1,1.15];
const guns=[
  // name, action, price, damage, magazine, rounds/s, reload seconds, speed, length, colour
  ['Pistol','Sidearm',0,20,12,5,1,1290,51,'#ffbe47'],
  ['Vector','SMG',320,14,36,12,1.35,1240,62,'#fcb445'],
  ['Desert Eagle','Heavy pistol',950,60,7,3.5,1.4,1550,57,'#d8edfc'],
  ['Huntsman','Hunting rifle',2100,124,6,1.85,1.38,2140,85,'#e88848'],
  ['AK-47','Assault rifle',5200,42,30,8.4,1.7,1740,78,'#f68942'],
  ['M4A1','Carbine',11000,48,40,10,1.55,1950,82,'#6cd2cd'],
  ['M700','Sniper rifle',19000,350,8,1.7,1.8,3400,94,'#b5db79'],
  ['M249','Light machine gun',36000,88,120,12,2.4,1870,88,'#ffcd65'],
  ['Minigun','Rotary cannon',65000,80,300,20,3.55,2050,92,'#ff6b44'],
  ['Shotgun','Pump action',1500,15,6,1.45,1.9,1250,76,'#ffb35c'],
  ['AA-12','Auto shotgun',26000,26,20,4.6,2.4,1300,78,'#ff9d5c'],
  ['Crossbow','Goes through all',8500,290,1,3,1.1,1500,72,'#d9f2a0'],
  ['Ray Gun','Secret weapon',30000,280,20,3.6,2.1,1150,60,'#7dffcf'],
  ['Arc Welder','Secret weapon',38000,165,24,4.2,2.3,2600,74,'#8fd3ff'],
  ['Quack Cannon','Secret weapon',75000,1150,8,2.4,1.9,1250,72,'#ffdf3a'],
  ['Sawn-Off','Double barrel',650,14,2,3,1.75,1100,58,'#ffb35c'],
  ['Lever-Action','Hunting rifle',1250,88,8,2.2,2.1,1900,82,'#f3cf8a'],
  ['Ranch Rifle','Carbine',3400,44,15,5.6,1.4,1800,78,'#cfe8a0'],
  ['Finger Guns','Secret weapon',9500,70,10,4,1.1,2600,50,'#ffe9a0'],
  ['Toaster','Secret weapon',17000,175,6,1.8,1.7,1350,62,'#ffb35c'],
  ['Money Gun','Secret weapon',48000,60,99,5,.1,1700,66,'#8ee06a'],
  ['Banana Blaster','Secret weapon',13000,90,18,5.5,1.6,1450,62,'#ffe14d'],
  ['Boxing Glove','Secret weapon',7500,185,6,2,1.7,1000,76,'#ff5a5a']
].map(([name,type,cost,dmg,mag,rate,reload,speed,length,color],id)=>({id,name,type,cost,dmg,mag,rate,reload,speed,length,color,pay:killPay[id],pierce:id===3||id===6}));
// What makes the newer guns different. Cone is in degrees either side; blasts and jumps are in world units.
Object.assign(guns[9],{pellets:8,cone:3.6});
Object.assign(guns[10],{pellets:7,cone:4.6});
Object.assign(guns[7],{pierce:1,carry:.55});
Object.assign(guns[11],{pass:true});
Object.assign(guns[12],{splash:145,splashDmg:.8,secret:'bears'});
Object.assign(guns[13],{jumps:4,reachOut:215,secret:'lastone'});
Object.assign(guns[14],{splash:235,splashDmg:1,secret:'maxed'});
Object.assign(guns[15],{pellets:9,cone:8});
Object.assign(guns[18],{hot:.05,limp:.5,secret:'handsup'});              // Faster with every headshot kill, weak anywhere but the head
Object.assign(guns[19],{pellets:2,cone:1.3,toast:true,secret:'breakfast'}); // Hold to toast, let go to serve
Object.assign(guns[20],{money:true,secret:'assets'});                   // Fires cash
Object.assign(guns[21],{peel:5,secret:'fiveaday'});                     // Every fifth banana leaves its peel behind
Object.assign(guns[22],{punch:190,secret:'space'});                     // Sends them back where they came from
// Shop order: by price, with the secret ones kept apart.
const regularGuns=guns.filter(g=>!g.secret).sort((a,b)=>a.cost-b.cost).map(g=>g.id),secretGuns=guns.filter(g=>g.secret).sort((a,b)=>a.cost-b.cost).map(g=>g.id);
const gunOrder=[...regularGuns,...secretGuns];
// How far below the shoulder each gun is held. Heavy things ride low, and nothing covers a face.
const carry=[1,5,3,6,6,6,7,8,14,5,8,5,8,7,12,3,5,6,2,12,10,4,11];
// Angular half-width in degrees, per-shot increase, settling speed, movement
// penalty, length of the sight line and the cost scale for this weapon.
const handling=[
  // Rest, peak, kick, decay/s, moving, guide, cost
  [ .50,5.8,1.20,5.8,1.25,175,1],  // Pistol. Its first shot after standing still for a moment is dead straight.
  [2.10,7.5, .83,8.8,1.45,116,1.15],
  [1.30,5.9,2.00,5.3,1.55,160,1.55],
  [ .72,3.5,1.85,4.3,1.72,316,2.1],
  [1.55,6.5,1.00,7.2,1.35,222,3],
  [1.15,5.4, .75,7.8,1.20,255,4.5],
  [ .32,2.1,1.46,2.6,1.90,468,7],
  [1.85,7.8, .78,6.1,1.55,198,13],
  [2.35,9.0, .58,5.6,1.95,170,20],
  [ .90,4.5,1.60,5.2,1.30,150,1.8],  // Shotgun
  [1.40,5.6, .90,6.4,1.45,150,9],
  [ .30,2.0,1.20,3.0,1.40,380,3.6],
  [ .80,3.6, .80,6.8,1.25,250,10],
  [ .60,3.0, .60,6.4,1.30,300,12],
  [ .80,3.2,1.10,5.0,1.30,230,22],
  [1.50,5.2,2.30,5.4,1.05,105,1.3],  // Sawn-Off
  [ .85,3.8,1.75,4.6,1.50,290,1.7],
  [1.05,5.0,1.05,6.6,1.30,235,2.5],
  [ .25,2.2, .70,6.5, .90,420,4],    // Finger Guns
  [ .90,3.5,1.30,5.0,1.20,240,6],
  [1.00,4.2, .70,6.5,1.30,230,9],
  [1.10,4.5, .80,6.2,1.30,210,5],
  [ .80,3.4,1.50,4.6,1.30,240,3.5]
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
  ['akimbo','Akimbo','Two pistols, double capacity, half the recoil',285],
  ['stock','Folding stock','No movement penalty, and 30% faster fire',205],
  ['akimbo','Akimbo','Two pistols, double capacity, 75% faster fire',285],
  ['bolt','Straight-pull bolt','35% faster follow-up shots',220],
  ['brake','Muzzle brake','45% less bloom added per shot',195],
  ['trigger','Match trigger','25% faster fire',220],
  ['bolt','Straight-pull bolt','35% faster follow-up shots',220],
  ['bipod','Bipod','40% less spread while standing still',215],
  ['cooling','Cooling jacket','40% less bloom at full spin',225],
  ['choke','Full choke','55% tighter pellets that hit 20% harder',240],
  ['choke','Full choke','45% tighter spread of pellets',240],
  ['tips','Explosive tips','Bolts blow up on the first zombie they hit',300],
  ['charge','Overcharge','40% bigger blasts',290],
  ['coil','Bigger coil','Lightning jumps to three more zombies',290],
  ['bread','Extra bread','35% bigger blasts',260],
  ['sling','Shell belt','40% less time to reload',210],
  ['bolt','Slick lever','50% faster, and a kill carries on into one more',215],
  ['trigger','Match trigger','25% faster fire',220],
  ['akimbo','Both hands','Double capacity, 75% faster fire. Pew pew',285],
  ['golden','Crumpet setting','Golden toast does 40% more damage',250],
  ['trigger','Printing press','25% faster fire',240],
  ['bunch','Whole bunch','A peel every third shot instead of every fifth',230],
  ['spring','Bigger spring','60% more knockback',220]
];
// The Money Gun has no magazine to upgrade, so two of its parts do something else.
const swaps={1:{fmj:['Armour piercing','Ignores helmets, and half goes through shields']},0:{fmj:['Hot loads','50% more damage']},20:{extended:['Bulk discount','Every shot costs 15% less'],dual:['Loyalty card','Every shot costs 15% less']}};
function optionsFor(id){
  return [...sharedMods,specials[id]].map(([key,name,description,base])=>({
    key,name:swaps[id]?.[key]?.[0]||name,description:swaps[id]?.[key]?.[1]||description,cost:Math.round(base*modScale*handling[id][6]/5)*5
  }));
}
// Small permanent bonuses bought with Cred tokens. Every value is a fraction, so .01 is 1%.
// The second row only ever comes from wearing a full outfit.
const noBuff={bib:0,dmg:0,head:0,rate:0,reload:0,mag:0,spread:0,bloom:0,cash:0,wall:0,repair:0,move:0,boss:0,
  shop:0,slow:0,steady:0,guard:0,bounty:0,mend:0,nine:0};
// Perks bought with Bits. Three levels each, and these are totals, not extras.
const perkSteps={patch:[.15,.22,.30],gloves:[.10,.15,.20],rounds:[.15,.25,.35],opener:[.25,.50,.75],danger:[.05,.10,.15],game:[.10,.20,.30],tricky:[.05,.10,.15],monocle:[.15,.25,.35],focus:[.12,.18,.25],chamber:[.25,.35,.50],
  belt:[.20,.35,.50],insure:[1,2,3],panic:[1,2,3],stubborn:[1,2,3],piggy:[.02,.03,.04],pocket:[.04,.07,.10],second:[1,2,3]};
const perkLevel=(owned,key)=>!owned.includes('perk.'+key)?0:owned.includes('perk.'+key+'3')?3:owned.includes('perk.'+key+'2')?2:1;
const perkAt=(owned,key,from=key)=>perkSteps[key][perkLevel(owned,from)-1]||0;
function buildGun(id,mods=[],permanent=[],paint="stock",buff=noBuff){
  const perk=(key,from)=>perkAt(permanent,key,from);
  const base=guns[id],has=key=>mods.includes(key);
  const [rest,peak,kick,decay,moving,length]=handling[id];
  const accuracy=(1-buff.spread)*(1-perk('focus','monocle'))*(has('laser')?.70:1)*(has('scope')?.65:1);
  const pair=has('akimbo');
  return {...base,paint,speed:base.speed*(1+perk('rounds')),mods:[...mods],pair,name:pair?id===18?'Finger Guns ×2':'Dual '+(id===0?'pistols':'Eagles'):base.name,
    mag:base.money?99:Math.round(Math.ceil(base.mag*(has('extended')?1.5:1))*(1+buff.mag))*(pair?2:1),
    reload:base.reload*(1-perk('gloves'))*(has('dual')?.65:1)*(has('sling')?.6:1)/(1+buff.reload),
    dmg:base.dmg*(has('fmj')?id<2?1.5:1.25:1)*(id===9&&has('choke')?1.2:1)*(1+buff.dmg),pierce:base.pierce||(id===16&&has('bolt')?1:false),ap:id===1&&has('fmj'),
    rate:base.rate*(pair?id===0?1.9:1.75:has('bolt')?id===16?1.5:1.35:has('trigger')?1.25:has('stock')?1.3:1)*(1+buff.rate),
    guide:Math.round(length*(1+perk('monocle'))*(has('scope')?1.75:1)),
    rest:rest*accuracy,peak:peak*accuracy*(has('cooling')?.60:1),
    kick:kick*accuracy*(has('brake')?.55:1)*(pair&&id===0?.5:1),decay:decay*accuracy*(1+buff.bloom),
    moving:has('stock')||buff.steady?0:moving*accuracy,braced:has('bipod'),
    cone:(base.cone||0)*(has('choke')?id===9?.45:.55:1),splash:(base.splash||(has('tips')?105:0))*(has('charge')?1.4:has('bread')?1.35:1),
    splashDmg:base.splashDmg||(has('tips')?.6:0),jumps:(base.jumps||0)+(has('coil')?3:0),
    golden:has('golden')?2.8:2,peel:has('bunch')?3:base.peel,punch:(base.punch||0)*(has('spring')?1.6:1),fee:base.money?(has('extended')?.85:1)*(has('dual')?.85:1):0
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
  // They fight alone, so they are built to last.
  ['Chef Cleaver',1250,46,48,230,2.05], ['Mother Maggot',1150,29,44,400,2.1],
  ['Ironskull',1700,33,64,620,2.2], ['The Gravekeeper',2300,34,52,900,2],
  // Trouble: each of these gives you a reason to be somewhere else
  ['Delinquent',120,62,11,15,.98],['Builder',180,50,15,21,1.04],['Burrower',115,64,12,23,.95]
].map(([name,hp,speed,dmg,cash,size],id)=>({id,name,hp,speed,dmg,cash,size,boss:id>10&&id<15}));
const WALKER=0,SPRINTER=1,TANK=5,CRAWLER=6,SPITTER=7,BLOATER=8,RIOT=9,SCREAMER=10,CHEF=11,MOTHER=12,IRON=13,KEEPER=14,THUG=15,BUILDER=16,MOLE=17;
// Zombies with a trick of their own
const tricky=new Set([SPITTER,BLOATER,RIOT,SCREAMER,THUG,BUILDER,MOLE]);
// These can be shot down to a crawl.
const legged=new Set([0,1,2,4,7,9,10,15,16,17]);
const tiers=[125,210,330,500,725,1050], tierPrice=[900,2800,7500,18000,42000];
// A turret you buy once and keep for the run. Damage, shots a second, seconds firing, seconds cooling.
const sentryPrice=[2800,7000,16000,34000],sentryFrom=9,sentryStats=[[36,3.7,3,1.2],[46,5.6,3.4,1.2],[58,9,3.8,1.2],[78,12,4.4,1.1]],sentryModes=['Closest','Toughest','Off'];
const debut={3:1,4:6,6:15,7:7,9:8,11:16,12:9,14:5,16:10,17:17};
// Ordinary zombies never get tougher, there are just more of them. Heavy ones and bosses gain health every wave.
const ordinary=new Set([0,1,6,7,10,15,16,17]);
const healthOf=(type,w)=>Math.round(kinds[type].hp*(ordinary.has(type)?lightStep(w):hpScale(w)));
// A little help at the start of a run, for clearing waves 1 to 4.
const earlyCash=[0,100,75,50,25];
// Guaranteed money for clearing a wave, and a bounty for a boss. No multiplier touches either.
const clearPay=w=>earlyCash[w]||(w>5?w*10:0);
// One rule, easy to remember: $1,500 times the number of the boss.
const bountyFor=w=>isBoss(w)?300*w:0;
const hpScale=w=>{const v=Math.min(w,30);return 1+.055*(v-1)+.0055*(v-1)**2+(w>30?heavyPast(w):0)};
const speedScale=w=>1+Math.min(1.45,.034*(w-1));
const biteScale=w=>1+.045*(w-1)+.06*Math.max(0,w-30);
// Cash for a kill grows by 5% for every headshot kill in the combo, with no limit.
const comboBonus=n=>1+n*.05;
// From wave 10 every kill pays a little more than the wave before, up to a limit.
// And a headshot kill always pays a quarter more, combo or not.
const headPay=.25;
const lateCash=w=>1+Math.min(1.5,.1*Math.max(0,w-9));
const continueCost=n=>500*2**n;
const isBoss=w=>w%5===0, isRush=w=>w>=8&&w%5===3;
const bossesFor=w=>{
  if(!isBoss(w))return [];
  const n=w/5-1;
  return w>=70?[CHEF+n%4,CHEF+(n+1)%4]:[CHEF+n%4];
};
// A boss wave is the boss. From wave 25 a few zombies come along.
const escort=w=>w<25?0:Math.min(10,2*(w/5-4));
// The wave after a boss is a breather.
const afterBoss=w=>w>10&&w%5===1;
const crowd=w=>w===1?7:isBoss(w)?escort(w):Math.min(80,Math.round((7+Math.ceil(w*1.6))*(afterBoss(w)?.8:1)*(isRush(w)?Math.min(1.4,.5+w*.045):1)));
const roomFor=w=>16+4*Math.min(4,Math.floor(w/10));
const waveCount=w=>crowd(w)+bossesFor(w).length;
// type, first wave, starting weight, growth per wave, heaviest weight
const mix=[
  [1,3,14,3,32],[6,4,12,2,24],[2,6,12,2,24],[7,7,7,1,14],[8,9,7,.8,13],
  [3,11,8,1.2,20],[9,12,8,1.2,20],[5,14,2.5,.5,9],[10,16,3,.4,6],[4,17,10,2,30],[15,6,11,1.2,24],[16,11,6,.6,11],[17,17,6,.6,11]
];
function pickKind(w,counts,rnd){
  const pool=[[0,Math.max(14,100-7*(w-1))]];
  for(const [type,from,start,grow,most] of mix){
    if(w<from)continue;
    if(type===TANK&&(counts[TANK]||0)>=1+Math.floor((w-14)/6))continue;
    if((type===BUILDER||type===MOLE)&&(counts[type]||0)>=2+Math.floor((w-11)/8))continue;
    if(type===SCREAMER&&(counts[SCREAMER]||0)>=1+Math.floor((w-16)/10))continue;
    pool.push([type,Math.min(most,start+grow*(w-from))]);
  }
  if(isRush(w)){pool.length=0;pool.push([1,6],[6,4])}
  let n=rnd()*pool.reduce((a,p)=>a+p[1],0);
  for(const [type,weight] of pool)if((n-=weight)<=0)return type;
  return 0;
}
// The same seed always gives the same rolls, which is how everyone gets the same daily run.
function dice(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function rollWave(w,rnd=Math.random){
  const result=[],n=crowd(w),counts={},bosses=bossesFor(w);
  let last=-1, deck=[];
  // Shuffle each set of lanes, then sometimes repeat one for local pressure.
  for(let i=0;i<n;i++){
    if(!deck.length)deck=[0,1,2,3,4,5,6];
    let k=Math.floor(rnd()*deck.length);
    if(deck[k]===last&&deck.length>1)k=(k+1)%deck.length;
    const lane=w>3&&last>=0&&rnd()<.16 ? last:deck.splice(k,1)[0];
    last=lane;
    const type=i===0&&debut[w]!==undefined?debut[w]:pickKind(w,counts,rnd);
    counts[type]=(counts[type]||0)+1;
    const delay=i===0?.1:(i<=2?.5:Math.max(.5,1.4-0.055*(w-1))*(isRush(w)?.8:1))*(.6+rnd()*.8);
    result.push({lane,type,delay});
    // The very first one comes alone, down the middle.
    if(w===1&&i<3){result[i].lane=[3,1,5][i];result[i].delay=[.1,2.4,1.8][i]}
  }
  // Now and then an ordinary Walker turns up in gold.
  if(w>=6&&n>4&&rnd()<.06){const walkers=result.filter(r=>r.type===0);if(walkers.length)walkers[Math.floor(rnd()*walkers.length)].gold=true}
  bosses.forEach((type,i)=>result.splice(Math.min(result.length,3+i*6),0,{lane:2+Math.floor(rnd()*4),type,delay:1.1}));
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
// ---------- Timed effects ----------
// What is in the power-up pack, by how far the run has come
const packFor=w=>w>=35?[{nuke:1,turret:1,freeze:2,ammo:1,cash:1},'A nuke, a turret, two deep freezes, endless ammo and double cash.']:
  w>=25?[{turret:1,freeze:1,ammo:1,car:1,grenade:2},'A turret, a deep freeze, endless ammo, a car and two grenades.']:
  w>=15?[{turret:1,freeze:1,molotov:1,grenade:2},'A turret, a deep freeze, a Molotov and two grenades.']:
  [{grenade:2,molotov:1,mine:1},'Two grenades, a Molotov and a mine for your collection.'];
const effectNames={head:'2× headshot damage',cash:'2× cash',ammo:'Endless ammo',rate:'Rapid fire',aim:'Perfect aim',slow:'Slow zombies',wall:'Tough barricade'};
// ---------- Boss rewards: three are offered, one is taken ----------
const bossBits=w=>Math.round((75+12.5*w+.5*w*w)/5)*5;
const prizes={
  head:{name:'Double headshots',text:()=>'Headshots do twice the damage for 90 seconds.',time:90},
  cash:{name:'Double cash',text:()=>'Every kill pays twice for 90 seconds.',time:90},
  ammo:{name:'Endless ammo',text:()=>'No reloading for 60 seconds.',time:60},
  rate:{name:'Rapid fire',text:()=>'Shoot 50% faster for 60 seconds.',time:60},
  aim:{name:'Perfect aim',text:()=>'Every shot goes exactly where you point for 60 seconds.',time:60},
  slow:{name:'Treacle',text:()=>'Zombies walk 35% slower for 60 seconds.',time:60},
  combo:{name:'+50 combo',text:()=>'Counts for cash straight away, but not for records.'},
  bits:{name:'Brain Bits',text:g=>'+'+bossBits(g.done)+' Bits, yours to keep whatever happens.'},
  bags:{name:'Free barricade upgrade',text:g=>'All seven sections go to level '+(g.tier+2)+', fully repaired.',when:g=>g.tier<tiers.length-1},
  patch:{name:'Repair crew',text:()=>'Every section repaired, and half damage to them for 90 seconds.',time:90,when:g=>g.damage||g.tier===tiers.length-1},
  mod:{name:'Free gun upgrade',text:g=>(g.bestMod()?.name||'The best one')+' fitted to your '+g.gun.name+'.',when:g=>g.bestMod()},
  pack:{name:'Power-up pack',text:g=>packFor(g.done)[1]}
};
function rollOffer(g,rnd=Math.random){
  const pool=Object.keys(prizes).filter(k=>!prizes[k].when||prizes[k].when(g)),out=[];
  while(out.length<3)out.push(pool.splice(Math.floor(rnd()*pool.length),1)[0]);
  return out
}
// ---------- Power-ups: bought with cash, kept until used ----------
// key, name, price, how many you can carry, whether it needs a target, what it does
const kitList=[
  ['grenade','Grenade',250,9,true,'Blows up a group of zombies.'],
  ['mine','Landmine',200,9,true,'Waits for the first zombie to step on it.'],
  ['molotov','Molotov',400,6,true,'Burns everything that walks through for 7 seconds.'],
  ['pillow','Cosy cushion',450,6,true,'Zombies near it nod off for 5 seconds. Bosses for 2.'],
  ['combo','Combo boost',600,3,false,'+25 combo for cash. Records only count your own.'],
  ['freeze','Deep freeze',800,3,false,'Stops every zombie for 6 seconds. Bosses for 3.'],
  ['ammo','Endless ammo',900,3,false,'45 seconds without reloading.'],
  ['cash','Double cash',900,3,false,'Every kill pays twice for 60 seconds.'],
  ['turret','Turret',1200,2,false,'Shoots by itself for 45 seconds.'],
  ['car','Runaway car',1500,3,true,'Ploughs down a lane and flattens the lot.'],
  ['nuke','Nuke',4000,1,false,'Clears the field. Bosses lose a third. One use every three waves.']
].map(([key,name,cost,most,aimed,text])=>({key,name,cost,most,aimed,text}));
const nukeEvery=3;
const kitCost=(item,held)=>Math.round(item.cost*(1+.5*held)/10)*10;
// ---------- Grave Charge: every 115 on the combo wakes something in the gun you are holding ----------
const chargeEvery=115;
const chargedNames=['Pocket Rocket','Angry Wasp','Dessert Eagle','Oh Deer','Kalashni-Boom','M4 Evermore','Postcard from Afar','Noisy Neighbour','Maxigun','Door Knocker','Batteries Included','Very Cross Bow','Ray of Sunshine','Noah\'s Arc','Quackpocalypse','Short Temper','High Noon','Get Off My Land','Pew Pew Deluxe','Crumpocalypse','Hedge Fund','Banana Split','Knuckle Sandwich'];
// ---------- One thing to shoot in every location ----------
// Across the field, down from the top (in fence heights), size, hits needed. Once a run each.
const sights={
  graveyard:[[.69,.365,.26,6]],beach:[[.752,.62,.21,4]],disco:[[.69,.42,.25,6]],camp:[[.652,.46,.24,4]],
  ball:[[.625,.36,.2,3],[.775,.36,.2,3]],pond:[[.605,.86,.1,1],[.645,.86,.1,1],[.7,.86,.1,1],[.745,.86,.1,1]],
  glitch:[[.69,.42,.26,5]]
};
// Lost fruit, one piece per location
const bananas={graveyard:[.845,.72],beach:[.36,.8],disco:[.82,.74],camp:[.36,.76],ball:[.86,.82],pond:[.82,.6]};
// Where the hidden bears can peek out: gaps between the HUD, above the fence.
const bearSpots=[[.31,.62],[.36,.8],[.395,.5],[.63,.78],[.69,.55],[.75,.82],[.8,.6]],bearWaves=[4,9,14];
// ---------- Now and then, something else happens ----------
const eventList={
  dark:{name:'Power cut',tip:'You have a torch. They have glowing eyes.'},
  overtime:{name:'Overtime',tip:'25% more zombies, and 25% extra basic pay for each one.'},
  ducks:{name:'Duck crossing',tip:'Stand near scared ducklings to get them moving.'},
  crate:{name:'Wrong delivery',tip:'A crate is coming down. Shoot it open, or don\'t.'},
  inspect:{name:'Structural inspection',tip:'Don\'t lose a single barricade section.'}
};
// What the salesman sells. Prices are per wave unless they are flat.
const deals={
  glue:{kind:'fair',name:'Industrial Adhesive',rate:30,text:'Every standing barricade section gets 35% of its health back.'},
  rounds:{kind:'fair',name:'Questionably Fresh Ammunition',rate:25,text:'Reloads are 20% faster for the next two waves.'},
  time:{kind:'fair',name:'Borrowed Time',rate:45,text:'Zombies walk 15% slower next wave. Bosses only 5%.'},
  temp:{kind:'fair',name:'Temporary Employment',rate:35,text:'A very small builder patches your weakest section for the first 30 seconds of the next wave.'},
  briefcase:{kind:'gamble',name:'Mystery Briefcase',rate:30,text:'30% chance of double your money. 35% chance of a refund. 35% chance of a photograph.'},
  oil:{kind:'gamble',name:'Experimental Gun Oil',rate:20,text:'65% chance of shooting 30% faster next wave. 35% chance of shooting 10% slower.'},
  cover:{kind:'gamble',name:'Barricade Insurance',rate:20,text:'The first section to break next wave is rebuilt on the spot at half health. If none do, thanks for the money.'},
  brick:{kind:'joke',name:'An Actual Brick',flat:50,text:'It is a brick. No gameplay benefit. Probably.'},
  air:{kind:'joke',name:'Premium Air',flat:100,text:'One jar, lightly used. No gameplay benefit.'},
  button:{kind:'joke',name:'Emergency Duck',flat:150,text:'A big red button. Works once. Nobody will say what it does.'}
};
const dealKeys=Object.keys(deals),boonMax={rounds:2,time:1,temp:1,oil:1,jam:1,cover:1,brick:1,air:1,button:1};
// The whole run is planned from one number, so refreshing the page never changes what is coming.
function makePlan(fate,boss){
  const roll=dice(fate^0x51f15e),events=new Map(),visits=new Set(),busy=w=>boss(w)||w===6||w===11||w===17;
  let w=7+Math.floor(roll()*3),last='';
  while(w<400){
    while(busy(w))w++;
    const pool=Object.keys(eventList).filter(k=>k!==last&&(!isRush(w)||k!=='dark'&&k!=='overtime'));
    last=pool[Math.floor(roll()*pool.length)];events.set(w,last);w+=4+Math.floor(roll()*4)
  }
  // He never turns up with a boss reward, or right before something else new.
  let d=6+Math.floor(roll()*3);
  while(d<400){while(boss(d)||events.has(d+1))d++;visits.add(d);d+=4+Math.floor(roll()*3)}
  return {events,visits}
}
class Run {
  constructor(emit=()=>{}){
    this.emit=emit;this.mode='ready';this.wave=1;this.time=0;this.tier=0;this.buff=noBuff;this.wall=Array(LANES).fill(tiers[0]);
    this.dent=Array(LANES).fill(0);this.combo=0;this.best=0;this.kills=0;this.cash=0;this.earnings=0;this.shots=0;this.headshots=0;
    this.score=0;this.spent=0;this.continues=0;this.bosses=0;this.headkills=0;this.topKill=0;this.topGun=0;this.fired=0;this.revived=0;this.legacy=0;this.touched=0;this.missed=0;this.fixed=0;this.fitted=0;this.globs=[];
    this.fate=Math.floor(Math.random()*2147483647);this.rid=1+Math.floor(Math.random()*2147483646);this.planned=null;this.boons={};this.contract='';this.stall=null;this.event='';this.report=null;this.active={};this.gift=this.held=0;this.offer=null;this.rules={};this.daily='';this.bears=0;this.charged=[];this.chargeStep=0;this.chargeReady=0;this.seen=0;this.spared=0;this.sight=[];this.mending=-1;this.mendTime=0;this.grace=0;this.rerolls=0;this.nana=0;this.landed=0;this.mends=0;this.boomkills=0;this.duckkills=0;this.trek=0;this.clock=0;this.still=0;this.tally=Array(guns.length).fill(0);this.heat=0;this.peelCount=0;this.away={};this.interest=0;this.coins=[];this.clearField();
    this.spins=[];this.spunUntil=-1;this.heading=0;this.finAt=1;this.won=false;
    this.bullets=[];this.enemies=[];this.pending=[];this.queueTime=0;
    this.sentry=0;this.sentryMode=0;this.perkCash=0;this.done=0;this.total=waveCount(1);this.waveMoney=0;this.waveKills=0;
    this.permanent=[];this.paint=[];this.speed=320;this.repairFactor=1;
    this.arsenal=guns.map(g=>buildGun(g.id));this.gun=this.arsenal[0];this.ammo=[this.gun.mag];
    this.bloom=0;this.settleDelay=0;this.hand=0;this.lastHand=0;this.cool=0;this.reload=0;this.kick=0;
    this.player={x:0,y:0,step:0,walk:0};this.aim={x:0,y:0};this.size(1440,840);
  }
  get room(){return roomFor(this.wave)}
  // Everything thrown, placed or parked. None of it outlives the wave.
  clearField(){this.fin=null;this.pillows=[];this.flock=[];this.catching=null;this.saved=0;this.petUsed=false;this.panicked=false;this.prime=-1;this.dry=false;this.lostCash=0;this.sentryHeat=0;this.sentryCool=0;this.sentryAim=0;this.ducks=[];this.crate=null;this.dropped=false;this.condemned=false;this.scuffed=false;this.workFor=0;this.workTick=0;this.marks=[];this.planks=[];this.daze=0;this.safeAt=0;this.brickAt=0;this.digAt=0;this.edge=0;this.trod=0;this.laneAt=-1;this.laneFor=0;this.laneMost=0;this.razed=false;this.peels=[];this.coins=[];this.stub=null;this.stubUsed=false;this.heat=0;this.bombs=[];this.fires=[];this.mines=[];this.turrets=[];this.cars=[];this.bear=null;this.bearAt=0;this.lonely=0;this.useCool=0;this.mending=-1;this.mendTime=0;this.sight=[]}
  // A daily run has its own dice and its own twist.
  setDaily(day,rules){this.daily=day;this.planned=null;this.fate=Math.abs([...day].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,23));this.rules=rules||{};this.arsenal=this.arsenal.map(g=>this.configure(g.id,g.mods));this.gun=this.arsenal[this.gun.id];for(const g of this.arsenal)if(this.ammo[g.id]!==undefined)this.ammo[g.id]=g.mag;this.wall.fill(this.wallMax);this.total=this.count(this.wave)}
  get plan(){return this.planned||=makePlan(this.fate,w=>this.bossWave(w))}
  luck(salt){return dice(this.fate+salt*7919|0)}
  // What the next wave will be, if it is anything special.
  get ahead(){return this.eventAt(this.done+1)}
  // After 30 the rota decides when the lights go out
  eventAt(w){const e=this.plan.events.get(w)||'';return w<=30?e:e==='dark'||e==='overtime'?'':e}
  count(w){return w>30&&!this.range?Run.prototype.dealt.call(this,w)[0].length:waveCount(this.bossWave(w)?Math.ceil(w/5)*5:w)}
  // The last wave of the story. A daily run has its own rules, and the firing range has none.
  finale(w){return w===30&&!this.daily&&!this.rules.bosses&&!this.range}
  bossWave(w){return isBoss(w)||!!this.rules.bosses&&w%this.rules.bosses===0}
  // The numbers for a boss wave out of turn come from the next real one.
  dealt(w){
    if(w>30&&!this.range){const roll=this.luck(w+9000);return [directed(this.bossWave(w)?Math.ceil(w/5)*5:w,roll,shiftKey(this,w)),roll]}
    const rnd=this.daily?dice([...this.daily].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,7)+w*7919):Math.random;
    return [rollWave(this.bossWave(w)?Math.ceil(w/5)*5:w,rnd),rnd]
  }
  // A new run can start with more than a pistol.
  equipStart({gun=0,cash=0,tier=0}={}){
    if(guns[gun]&&gun){this.ammo[gun]=this.arsenal[gun].mag;this.gun=this.arsenal[gun]}
    this.cash+=cash;if(tier){this.tier=tier;this.wall.fill(this.wallMax)}
  }
  applyProfile(profile,buff=noBuff){
    const strength=this.wallMax;
    this.buff=buff;
    if(this.wallMax!==strength)this.wall=this.wall.map(h=>Math.round(h*this.wallMax/strength));
    this.permanent=profile.unlocks.slice();
    this.outfit={...profile.outfit};this.paint=profile.paint.slice();
    this.speed=320*(1+buff.move);
    this.repairFactor=(1-perkAt(this.permanent,'patch'))*(1-buff.repair);
    const prev=this.gun;
    this.arsenal=this.arsenal.map(g=>this.configure(g.id,g.mods));
    this.gun=this.arsenal[prev.id];
    for(const g of this.arsenal)if(this.ammo[g.id]>g.mag)this.ammo[g.id]=g.mag;
    this.reload*=this.gun.reload/prev.reload;
    this.bloom*=(this.gun.peak-this.gun.rest)/(prev.peak-prev.rest);
  }
  configure(id,mods){
    const g=buildGun(id,mods,this.permanent,this.paint[id],this.buff),{mag,reload}=this.rules;
    if(mag)g.mag=Math.max(1,Math.ceil(g.mag*mag));if(reload)g.reload*=reload;
    if(this.charged.includes(id)){g.charged=true;g.name=chargedNames[id];g.dmg*=2;g.mag=Math.ceil(g.mag*1.5)}
    g.cost=this.price(g.cost);return g
  }
  price(n){return Math.round(n*(1-this.buff.shop))}
  wallAt(tier){return Math.round(tiers[tier]*(1+this.buff.wall)*(this.rules.wall||1))}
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
      this.marks=[];
      for(const o of [...this.peels,...this.coins,...this.planks,...this.ducks,...this.crate?[this.crate]:[]]){o.x=X(o.x);if(o.y)o.y*=h/oldH}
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
    const k=kinds[type],w=this.wave,cycle=k.boss?w>30?bossPast(w)*(1+1.3*Math.max(0,Math.floor((Math.min(w,60)/5-1)/4))):1+1.3*Math.max(0,Math.floor((w/5-1)/4)):1,rules=this.rules;
    const hp=Math.round(k.hp*(ordinary.has(type)?lightStep(w):hpScale(w))*cycle*(rules.hp||1));
    const z={lane,type,k,x,hp,hpMax:hp,speed:k.speed*(.94+Math.random()*.12)*(k.boss?1+(speedScale(w)-1)*.4:speedScale(w))*(rules.speed||1),
      helmet:type===2||type===4||type===BUILDER,lift:0,build:0,dig:null,phase:Math.random()*6.28,look:Math.floor(Math.random()*4),attack:0,flash:0,stun:0,steady:0,
      passed:false,biting:false,swing:0,crawl:type===CRAWLER,limp:0,legDamage:0,legsOnly:true,shield:0,special:1.6+Math.random(),
      windup:0,charge:0,fade:0,rise:0,parked:false,rally:false,frozen:0,burning:0,cleaver:2.2};
    if(type===THUG)z.special=.3+Math.random()*.9;
    if(w>30&&!k.boss&&!this.range)z.plates=scrapFor(w,shiftKey(this,w));
    if(type===RIOT)z.shield=z.shieldMax=Math.round(hp*.9);
    if(type===IRON)z.armour=z.armourMax=Math.round(hp*.45);
    return z;
  }
  checkpoint(){
    // A snapshot is only made between waves, or when a wave has just been lost.
    const failed=this.mode==='over';
    if(!failed&&this.mode!=='clear'&&!(this.mode==='ready'&&(this.done>0||this.continues>0)))return null;
    const {done,wall,tier,cash,kills,earnings,shots,headshots,best,combo,gun,ammo,score,spent,continues,bosses,headkills,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted,gift,held,bears,chargeStep,chargeReady,seen,spared,rerolls,nana,landed,mends,boomkills,duckkills,still,daily,sentry,sentryMode,perkCash}=this;
    return {v:2,failed,done,wall:[...wall],tier,cash,kills,earnings,shots,headshots,best,combo,score,spent,continues,bosses,headkills,topKill,topGun,fired,revived,legacy,touched,missed,fixed,fitted,gift,held,bears,chargeStep,chargeReady,seen,spared,rerolls,nana,landed,mends,boomkills,duckkills,still,daily,sentry,sentryMode,perkCash,fin:this.finAt,trek:Math.round(this.trek),clock:Math.round(this.clock),contract:this.contract,fate:this.fate,rid:this.rid,boons:{...this.boons},stall:this.stall?[...this.stall]:null,tally:[...this.tally],charged:[...this.charged],
      offer:this.offer?[...this.offer]:null,active:Object.fromEntries(Object.entries(this.active).map(([k,v])=>[k,Math.max(.1,Math.round(v*10)/10)])),
      gun:gun.id,mods:this.arsenal.map(g=>[...g.mods]),owned:guns.filter(g=>ammo[g.id]!==undefined).map(g=>g.id),had:this.had||0,nukeAt:this.nukeAt||0};
  }
  resume(data){
    if(!data||this.mode!=='ready'||tiers[data.tier]===undefined)return false;
    // Older checkpoints have no score, continues or records.
    const extra=['score','spent','continues','bosses','headkills','topKill','topGun','fired','revived','legacy','touched','missed','fixed','fitted','gift','held','bears','chargeStep','chargeReady','seen','spared','rerolls','nana','landed','mends','boomkills','duckkills','still','trek','clock','sentry','sentryMode','perkCash'];
    data={...data};if(data.v===undefined)data.legacy=1;
    // Up to 0.7 the gun in hand was called active. That name now holds the timed effects.
    if(typeof data.active==='number'){data.gun=data.active;data.active={}}
    // Guns have been added since: they start with nothing fitted.
    if(Array.isArray(data.mods)&&data.mods.length<guns.length)data.mods=[...data.mods,...Array.from({length:guns.length-data.mods.length},()=>[])];
    // An earlier version could store -1 here after a Bloater set itself off.
    if(data.topGun<0)data.topGun=0;// A run saved before these were tracked cannot prove a clean record.
    for(const k of ['touched','missed','fixed','fitted'])if(data[k]===undefined)data[k]=1;if(data.held===undefined)data.held=0;
    // The combo used to count exactly this, so it stands in for saves from then.
    if(data.headkills===undefined)data.headkills=data.combo;
    for(const k of extra)if(data[k]===undefined)data[k]=0;
    if(data.done<1&&!data.failed&&!data.continues)return false;
    const keys=['done','tier','cash','kills','earnings','shots','headshots','best','combo','gun',...extra];
    const valid=n=>Number.isSafeInteger(n)&&n>=0;
    if(!keys.every(k=>valid(data[k]))||!Array.isArray(data.wall)||data.wall.length!==LANES||
       data.sentry>sentryPrice.length||data.sentryMode>=sentryModes.length||
       !data.wall.every(h=>valid(h)&&h<=tiers[data.tier]*1.5)||!Array.isArray(data.owned)||
       !data.owned.includes(0)||!data.owned.includes(data.gun)||!data.owned.every(i=>valid(i)&&guns[i]))return false;
    this.charged=Array.isArray(data.charged)?[...new Set(data.charged)].filter(i=>valid(i)&&guns[i]&&data.owned.includes(i)):[];
    // Version one checkpoints did not have attachments.
    if(data.mods!==undefined){
      if(!Array.isArray(data.mods)||data.mods.length!==guns.length)return false;
      for(const [id,mods] of data.mods.entries()){
        if(!Array.isArray(mods)||mods.length!==new Set(mods).size||
           (mods.length&&!data.owned.includes(id))||
           !mods.every(key=>optionsFor(id).some(m=>m.key===key)))return false;
      }
      this.arsenal=data.mods.map((mods,id)=>this.configure(id,mods));
    }else this.arsenal=this.arsenal.map(g=>this.configure(g.id,g.mods));
    for(let k of keys)if(k!=='gun')this[k]=data[k];
    if(Array.isArray(data.tally))this.tally=this.tally.map((n,i)=>valid(data.tally[i])?data.tally[i]:0);
    this.offer=Array.isArray(data.offer)&&data.offer.length===3&&data.offer.every(k=>Object.hasOwn(prizes,k))?[...data.offer]:null;
    // The same run keeps the same number on every device
    if(valid(data.rid)&&data.rid)this.rid=data.rid;else if(valid(data.fate)&&data.fate)this.rid=data.fate;
    if(valid(data.fate)&&!this.daily){this.fate=data.fate;this.planned=null}
    this.contract=Object.hasOwn(contracts,data.contract)?data.contract:'';
    this.boons={};if(data.boons&&typeof data.boons==='object')for(const [k,v] of Object.entries(data.boons))if(Object.hasOwn(boonMax,k)&&valid(v)&&v)this.boons[k]=Math.min(v,boonMax[k]);
    this.stall=!this.offer&&!data.failed&&Array.isArray(data.stall)&&data.stall.length===3&&data.stall.every((k,i)=>Object.hasOwn(deals,k)&&deals[k].kind===['fair','gamble','joke'][i])?[...data.stall]:null;
    for(const [k,v] of Object.entries(data.active||{}))if(Object.hasOwn(effectNames,k)&&v>0&&v<=600)this.active[k]=v;
    this.wall=data.wall.map(h=>Math.min(h,this.wallMax));this.gun=this.arsenal[data.gun];
    for(let i of data.owned)this.ammo[i]=this.arsenal[i].mag;
    const count=n=>Number.isSafeInteger(n)&&n>0?n:0;this.had=count(data.had);this.nukeAt=Math.min(count(data.nukeAt),this.done+1);
    this.wave=this.done+1;this.total=this.count(this.wave);this.finAt=this.finale(this.wave)&&[2,3].includes(data.fin)?data.fin:1;
    if(data.failed)this.mode='over';
    return true
  }
  // Paying to carry on puts the same wave back with a repaired barricade.
  // Everything earned or bought during the lost attempt stays.
  revive(){
    if(this.mode!=='over')return false;
    this.continues++;this.revived=this.wave;this.mode='ready';this.dropCombo();this.total=this.count(this.wave);
    this.wall.fill(this.wallMax);this.enemies=[];this.bullets=[];this.globs=[];this.pending=[];this.clearField();
    this.waveMoney=this.waveKills=0;this.reload=this.cool=this.bloom=this.kick=0;this.player.walk=0;
    for(const g of this.arsenal)if(this.ammo[g.id]!==undefined)this.ammo[g.id]=g.mag;
    this.size(this.W,this.H);
    return true
  }
  start(){
    if(this.mode!=='ready'&&this.mode!=='clear'||this.offer)return;
    if(this.mode==='clear')this.wave++;
    this.mode='fight';this.waveMoney=0;this.waveKills=0;this.enemies=[];this.bullets=[];this.globs=[];this.spins=[];this.spunUntil=-1;this.waveSpent=0;this.clearField();[this.pending]=this.dealt(this.wave);this.stall=null;this.report=null;this.stage();this.bearAt=this.wave>=(bearWaves[this.bears]??1e9)?this.time+5+Math.random()*12:0;this.total=this.pending.length;this.queueTime=this.pending[0].delay;this.won=false;if(this.finale(this.wave))finBegin(this,this.finAt);else this.finAt=1;
    this.reload=this.cool=this.bloom=this.settleDelay=this.kick=this.hand=0;for(let gun of this.arsenal)if(this.ammo[gun.id]!==undefined)this.ammo[gun.id]=gun.mag;
    this.emit('start',this.wave);
  }
  // ---------- Events ----------
  stage(){
    const S=this.scale,roll=this.luck(this.wave+500);this.event=shifts[shiftKey(this,this.wave)]?.dark?'dark':this.eventAt(this.wave);
    if(this.event==='overtime'&&!this.bossWave(this.wave)){
      const plain=this.pending.filter(p=>p.type!==TANK&&p.type!==SCREAMER),n=Math.round(this.pending.length*.25);
      for(let i=0;i<n;i++)this.pending.splice(2+Math.floor(roll()*(this.pending.length-1)),0,{lane:Math.floor(roll()*LANES),type:plain[Math.floor(roll()*plain.length)].type,delay:.5+roll()*.5})
    }
    if(this.event==='ducks')this.ducks=Array.from({length:5},(_,i)=>({i,x:this.W*.07+roll()*(this.line-160*S-this.W*.07),y:this.foot(6)+52*S,wait:1.2+i*2.1,stops:[.25+roll()*.2,.6+roll()*.22],scared:false,back:i===2&&roll()<.6,step:0,home:false}));
    // Too much of it is already missing to be worth his time.
    this.standing=this.wall.map(h=>h>0);
    if(this.event==='inspect'&&this.standing.filter(Boolean).length<4){this.event='';this.emit('refused')}
  }
  grant(n){this.cash+=n;this.earnings+=n;this.waveMoney+=n}
  // Runs every tick of a fight.
  events(dt){
    const S=this.scale,p=this.player,w=this.wave;
    if(this.boons.temp&&this.workFor<30){
      this.workFor+=dt;let low=-1;this.wall.forEach((h,i)=>{if(h&&h<this.wallMax&&(low<0||h<this.wall[low]))low=i});this.workAt=low;
      if(low>=0&&(this.workTick+=dt)>=.5){this.workTick-=.5;this.wall[low]=Math.min(this.wallMax,this.wall[low]+Math.ceil(this.wallMax*.01))}
    }
    if(this.contract==='maint'&&(this.patchTick=(this.patchTick||0)+dt)>=1){
      this.patchTick=0;let low=-1;this.wall.forEach((h,i)=>{if(h&&h<this.wallMax&&(low<0||h<this.wall[low]))low=i});
      if(low>=0)this.wall[low]=Math.min(this.wallMax,this.wall[low]+Math.ceil(this.wallMax*.012))
    }
    for(const d of this.ducks){
      if(d.home||(d.wait-=dt)>0)continue;
      const from=this.foot(6)+52*S,to=this.foot(0)-this.row*.75,near=Math.hypot(p.x-d.x,p.y-d.y)<165*S,along=(from-d.y)/(from-to);
      if(d.scared){if(!near)continue;d.scared=false;d.stops.shift();this.emit('brave',d)}
      else if(d.stops.length&&along>=d.stops[0]){if(near)d.stops.shift();else{d.scared=true;this.emit('scared',d);continue}}
      d.y-=(near?92:58)*S*dt;d.step+=dt*(near?13:9);
      if(d.y<=to){
        d.home=true;const n=10*w,all=this.ducks.every(o=>o.home);this.grant(n+(all?25*w:0));this.emit('duckling',{x:d.x,y:d.y,n:n+(all?25*w:0),all})
      }
    }
    if(this.event==='crate'&&!this.dropped&&this.pending.length<=this.total*.55){
      const roll=this.luck(w+900),lane=roll()<.5?0:6;this.dropped=true;
      this.crate={x:this.line+(this.W-this.line)*(.34+roll()*.3),y:-70*S,lane,t:0};this.emit('parcel',this.crate)
    }
    if(this.crate){this.crate.t+=dt;this.crate.y=Math.min(this.foot(this.crate.lane),this.crate.y+175*S*dt)}
  }
  unpack(){
    // Whatever is already in the air gets away with it.
    this.grace=this.time+1;const o=this.crate,roll=this.luck(this.wave+1300),n=roll(),w=this.wave,out={x:o.x,y:o.y,lane:o.lane};this.crate=null;
    if(n<.45){out.what='boost';out.key=['head','ammo','rate','aim','slow'][Math.floor(roll()*5)];this.effect(out.key,25)}
    else if(n<.7){out.what='cash';out.n=40*w;this.grant(out.n)}
    else if(n<.85){out.what='bags';this.wall=this.wall.map(h=>Math.min(this.wallMax,h+Math.round(this.wallMax*.25)))}
    else if(n<.95){out.what='angry';this.summon(SPRINTER,o.lane,o.x,1.1);const z=this.enemies[this.enemies.length-1];z.parcel=true;z.hp=z.hpMax=Math.round(z.hp*1.6)}
    else out.what='duck';
    this.emit('unpacked',out)
  }
  settleEvent(){
    const w=this.wave,e=this.event;this.event='';
    if(e==='inspect'){const money=this.condemned?0:60*w+(this.scuffed?0:20*w);if(money)this.grant(money);this.report={event:e,ok:!this.condemned,clean:!this.scuffed,money}}
    if(e==='ducks'){const home=this.ducks.filter(d=>d.home).length;this.report={event:e,ok:home===5,home}}
    if(e==='crate'&&this.dropped)this.report={event:e,ok:!this.crate,refused:!!this.crate};
    if(this.report)this.emit('report',this.report);
    this.crate=null;this.ducks=[];
    for(const k of ['rounds','time','temp','oil','jam','cover'])if(this.boons[k]&&!--this.boons[k])delete this.boons[k];
    if(this.plan.visits.has(w)&&!this.offer)this.stall=this.rollStall()
  }
  // ---------- The salesman ----------
  rollStall(){
    const roll=this.luck(this.done+2100);
    return ['fair','gamble','joke'].map(kind=>{const pool=dealKeys.filter(k=>deals[k].kind===kind&&!(kind==='joke'&&this.boons[k])&&!(k==='glue'&&!this.damage));return pool[Math.floor(roll()*pool.length)]||'brick'})
  }
  dealCost(key){return deals[key].flat||Math.round(deals[key].rate*(this.done+1)/10)*10}
  buyDeal(key){
    if(!this.stall?.includes(key)||this.dealCost(key)>this.cash)return null;
    const cost=this.dealCost(key),n=this.luck(this.done+3300+dealKeys.indexOf(key)*401)(),b=this.boons,out={key,kind:deals[key].kind,cost,win:0,won:true};
    if(key==='glue')this.wall=this.wall.map(h=>h?Math.min(this.wallMax,h+Math.round(this.wallMax*.35)):0);
    else if(key==='briefcase'){out.win=n<.3?cost*2:n<.65?cost:0;out.won=n<.3;out.photo=!out.win;this.cash+=out.win}
    else if(key==='oil'){out.won=n<.65;delete b.oil;delete b.jam;b[out.won?'oil':'jam']=1}
    else b[key]=boonMax[key];
    this.stall=null;this.pay(cost,'deal',key);this.emit('deal',out);return out
  }
  dropCombo(){this.combo=this.gift=this.held=this.chargeStep=0}
  // Clumsy Insurance: a combo of five or more can shrug off so many breaks a wave.
  // The cash keeps coming, but records and feats only count what comes after.
  get insured(){return Math.max(0,perkAt(this.permanent,'insure')-(this.saved||0))}
  breakCombo(){
    if(this.combo<5||!this.insured)return this.dropCombo();
    this.saved=(this.saved||0)+1;this.gift=this.held=this.combo;this.chargeStep=0;this.emit('insured',{left:this.insured,n:this.combo})
  }
  // Panic Stations: the first zombie through each wave, and those around it, freeze for a moment.
  get nerve(){return perkAt(this.permanent,'panic')}
  panic(z){
    const n=this.nerve;if(!n||this.panicked)return;this.panicked=true;
    for(const o of this.enemies)if(o.hp>0&&Math.abs(o.lane-z.lane)<=2&&Math.abs(o.x-z.x)<300*this.scale)o.frozen=Math.max(o.frozen||0,o.k.boss?n/2:n);
    this.emit('panic',{x:z.x,y:this.foot(z.lane),n})
  }
  // A fresh magazine. Hot Powder makes the first shot count if the last one was used up.
  filled(){this.ammo[this.gun.id]=this.gun.mag;if(this.dry&&perkAt(this.permanent,'opener','rounds'))this.prime=this.gun.id;this.dry=false}
  get damage(){return this.wall.some(hp=>hp<this.wallMax)}
  pay(cost,what,key){this.cash-=cost;this.spent+=cost;this.waveSpent=(this.waveSpent||0)+cost;
    if(what==='repair'||what==='wall')this.fixed=1;if(what==='mod')this.fitted=1;this.emit('buy',{what,key,cost})}
  // What the money stretches to: the sections in the worst state first
  someRepairs(){
    const out=[];out.cost=0;
    for(const i of this.wall.map((h,i)=>i).filter(i=>this.wall[i]<this.wallMax).sort((a,b)=>this.wall[a]-this.wall[b]||a-b)){const n=this.repairCost(i);if(out.cost+n<=this.cash){out.push(i);out.cost+=n}}
    return out
  }
  fixSome(){for(const i of this.someRepairs())this.repair(i)}
  get sentryReady(){return this.sentry>0||this.done>=sentryFrom}
  buySentry(){
    const list=sentryPrice[this.sentry],cost=list&&this.price(list);
    if(!list||!this.sentryReady||this.mode==='over'||this.cash<cost)return false;
    this.sentry++;this.pay(cost,'sentry','sentry');return true
  }
  get sentryAt(){const S=this.scale;return {x:this.line-66*S,y:this.foot(0)+4*S}}
  runSentry(dt){
    if(!this.sentry)return;
    this.sentryCool-=dt;const [dmg,rate,burst,off]=sentryStats[this.sentry-1],rest=off/(this.contract==='cool'?2:1),S=this.scale,at=this.sentryAt;
    // Fires until it is hot, then has to cool off
    if(this.sentryHeat<0){this.sentryHeat=Math.min(0,this.sentryHeat+dt/rest);return}
    const near=this.sentryMode===2?[]:this.enemies.filter(z=>z.hp>0&&!(z.fade>0)&&!(z.rise>0)&&z.dig?.s!=='mound'&&z.x<this.W-10);
    if(!near.length){this.sentryHeat=Math.max(0,this.sentryHeat-dt/rest);return}
    const pick=near=>{const close=near.reduce((a,z)=>z.x<a.x?z:a);return this.sentryMode===1&&close.x>this.line+70*S?near.reduce((a,z)=>z.hp+(z.armour||0)>a.hp+(a.armour||0)?z:a):close};
    const z=this.sentryCool<=0?this.polite(near,pick,dmg):pick(near);if(!z)return;
    const [x,y]=this.middle(z);this.sentryAim=Math.atan2(y-(at.y-50*S),x-at.x);
    if(this.sentryCool<=0){this.sentryCool=1/rate;this.sentryHeat+=1/rate/burst;if(this.sentryHeat>=1)this.sentryHeat=-1;
      this.emit('tracer',{x:at.x+Math.cos(this.sentryAim)*30*S,y:at.y-50*S+Math.sin(this.sentryAim)*30*S,X:x,Y:y,sentry:true});this.hurt(z,dmg*(z.k.boss?.7:1),{by:'sentry',id:-1})}
  }
  repairCost(i){return Math.ceil((this.wallMax-this.wall[i])*(.42+this.tier*.05)*this.repairFactor*(1-this.buff.shop))}
  // ---------- Repairs by hand ----------
  // The damaged section you are standing behind, or -1.
  get here(){return clamp(Math.round((this.player.y-this.top)/this.row-.84),0,LANES-1)}
  mendable(){
    const p=this.player,lane=this.here;
    return this.mode==='fight'&&p.x>this.line-150*this.scale&&this.wall[lane]<this.wallMax?lane:-1
  }
  // One bag at a time, for half what the shop charges. You can keep shooting while you do it.
  mend(dt){
    const job=this.fin&&finJob(this);if(job){this.mending=job.what==='box'?finBoxes[finDuo(this)][job.i][0]:this.fin.lane;this.mendTime=0;return finWork(this,dt,job)}
    const lane=this.mendable();this.mending=lane;
    if(lane<0){this.mendTime=0;return}
    const pace=.3/(1+perkAt(this.permanent,'belt','patch'));
    if((this.mendTime+=dt)<pace)return;
    this.mendTime-=pace;
    const add=Math.min(this.wallMax-this.wall[lane],Math.round(10+this.wallMax*.03)),cost=Math.max(1,Math.round(add*(.42+this.tier*.05)*.5*this.repairFactor*(1-this.buff.shop)));
    if(cost>this.cash){this.mending=-1;this.emit('mend',{lane,broke:true});return}
    this.wall[lane]+=add;this.cash-=cost;this.spent+=cost;this.fixed=1;this.mends++;
    this.emit('mend',{lane,add,cost,done:this.wall[lane]>=this.wallMax})
  }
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
    const list=tierPrice[this.tier],cost=this.price(list);if(list===undefined||cost>this.cash)return;
    this.tier++;this.wall.fill(this.wallMax);this.pay(cost,'wall','wall');
  }
  equip(i){
    const g=this.arsenal[i];if(!g||this.gun===g)return;
    const buying=this.ammo[i]===undefined;
    if(buying){
      if(this.cash<g.cost)return;
      this.ammo[i]=g.mag;
    }
    this.away[g.id]=0;this.away[this.gun.id]=0;this.heat=0;
    this.gun=g;this.reload=this.kick=this.bloom=this.settleDelay=this.hand=0;this.cool=.16;
    if(buying){this.had=(this.had||0)|1<<i;this.pay(g.cost,'gun',i);this.sweep()}else this.emit('equip');
    if(!this.ammo[i]) this.load();
  }
  install(key){
    const prev=this.gun,i=prev.id,mod=optionsFor(i).find(m=>m.key===key);
    const cost=mod&&this.price(mod.cost);
    if(!mod||this.ammo[i]===undefined||prev.mods.includes(key)||this.cash<cost)return false;
    const next=this.configure(i,[...prev.mods,key]);
    this.ammo[i]+=next.mag-prev.mag;
    this.reload*=next.reload/prev.reload;
    this.bloom*= (next.peak-next.rest)/(prev.peak-prev.rest);
    this.gun=this.arsenal[i]=next;
    this.pay(cost,'mod',key);return true
  }
  // A fifth of what the gun and everything on it costs. The Pistol is not for sale.
  sellPrice(i){
    const g=this.arsenal[i];if(!i||!g||this.ammo[i]===undefined)return 0;
    return Math.floor((g.cost+g.mods.reduce((n,k)=>n+this.price(optionsFor(i).find(m=>m.key===k)?.cost||0),0))*.2)
  }
  sell(i){
    const n=this.sellPrice(i);if(!n)return false;
    if(this.gun.id===i)this.equip(0);
    this.had=(this.had||0)|1<<i;delete this.ammo[i];this.charged=this.charged.filter(k=>k!==i);this.arsenal[i]=this.configure(i,[]);
    this.cash+=n;this.emit('sold',{id:i,n});return true
  }
  // Every gun in the shop, in one run. Whatever has been sold since still counts.
  get swept(){return regularGuns.filter(id=>this.ammo[id]!==undefined||(this.had||0)>>id&1).length}
  sweep(){if(this.swept>=regularGuns.length)this.emit('secret','maxed')}
  // Stand still, let the pistol settle, and the next shot goes exactly where you point.
  get settled(){return this.gun.id===0&&!this.bloom&&!this.player.walk}
  spread(){
    if(this.active.aim)return 0;
    const gun=this.gun,walk=this.player.walk;if(this.settled)return 0;
    const brace=gun.braced?.6+.4*walk:1;
    return (gun.rest+this.bloom+gun.moving*walk)*brace*Math.PI/180;
  }
  // A pair uses two separate shoulder offsets. Both barrels converge at the
  // cursor, so switching hands never adds an invisible aiming penalty.
  barrel(hand=0){
    const p=this.pivot(),a=this.angle(),face=Math.cos(a)>=0?1:-1;
    const side=this.gun.pair?(hand?12:-9):carry[this.gun.id];
    const offset=side*face*this.scale;
    const x=p.x-Math.sin(a)*offset,y=p.y+Math.cos(a)*offset;
    const reach=(this.gun.length+(this.gun.pair&&!hand?9:0))*this.scale;
    const distance=Math.max(reach,Math.hypot(this.aim.y-p.y,this.aim.x-p.x));
    const angle=a-Math.atan2(offset,distance);
    return {x,y,angle,reach,side,mx:x+Math.cos(angle)*reach,my:y+Math.sin(angle)*reach};
  }
  load(){
    if(this.mode==='fight'&&!this.reload&&!this.active.ammo&&this.ammo[this.gun.id]<this.gun.mag){
      this.dry=!this.ammo[this.gun.id];this.reload=this.gun.reload*(this.boons.rounds?.8:1);this.emit('loading',{left:this.ammo[this.gun.id]});
    }
  }
  pivot(){return {x:this.player.x,y:this.player.y-53*this.scale}}
  angle(){let p=this.pivot();return Math.atan2(this.aim.y-p.y,this.aim.x-p.x)}
  // What the Money Gun takes out of your pocket: it keeps pace with what a kill is worth.
  get fee(){return Math.max(1,Math.round(4*lateCash(this.wave)*(1+.06*(this.wave-1))*comboBonus(this.combo)*this.gun.fee))}
  fire(){
    const g=this.gun;
    if(this.reload>0||this.cool>0||this.mode!=='fight')return;
    if(g.money){
      const fee=this.fee;if(this.cash<fee){this.cool=.35;this.emit('skint',{x:this.player.x,y:this.player.y});return}
      this.cash-=fee;this.spent+=fee
    }
    const done=this.heat<.5?0:this.heat<=.9?1:2;this.heat=0;
    if(!this.ammo[g.id]){this.load();return}
    if(!this.active.ammo&&!g.money)this.ammo[g.id]--;
    // Full strength from six rounds up, less for a gun that is always on its first shot
    const opener=this.prime===g.id&&!g.money?perkAt(this.permanent,'opener','rounds')*Math.min(1,g.mag/6):0;if(opener)this.prime=-1;
    this.shots++;this.fired|=1<<g.id;this.kick=.115;this.cool=1/(g.rate*(this.active.rate?1.5:1)*(this.boons.oil?1.3:this.boons.jam?.9:1)*(g.hot?1+g.hot*Math.min(10,this.combo):1));
    const barrel=this.barrel(this.hand),a=barrel.angle;
    const direction=this.forced??a+(Math.random()*2-1)*this.spread();
    this.lastHand=this.hand;if(g.pair)this.hand=1-this.hand;
    this.bloom=Math.min(g.peak-g.rest,this.bloom+g.kick);this.settleDelay=.14;
    // Pellets share a shell, so a blast is one shot: one hit, one miss, one say in the combo.
    const n=g.pellets||1,shell=n>1?{left:n,hit:false,head:false,kills:0,heads:new Set(),x:barrel.x,y:barrel.y,dx:Math.cos(direction),dy:Math.sin(direction)}:null;
    const pull={back:false},peel=!!g.peel&&++this.peelCount%g.peel===0,dmg=g.dmg*(g.money?hpScale(this.wave)**.8:1)*(g.toast&&done===1?g.golden:1)*(1+opener);
    this.emit('shot',{x:barrel.mx,y:barrel.my,a:direction,g,hand:this.lastHand,done:g.toast?done:0,hot:opener>0});
    for(let i=0;i<n;i++){
      const way=direction+(shell?((i+.5)/n*2-1)*g.cone*Math.PI/180*(.8+Math.random()*.4):0);
      const b={x:barrel.x,y:barrel.y,dx:Math.cos(a),dy:Math.sin(a),speed:g.speed,dmg,life:0,pull,color:opener?'#ff7a2b':g.color,id:g.id,result:null,shell,hot:opener>0,
        last:!this.ammo[g.id]&&g.mag>1,pierce:g.pierce,ap:g.ap,pass:g.pass||g.toast&&done===1?new Set():null,through:0,past:0,charged:g.charged,splash:g.toast&&done===2?125:g.splash,splashDmg:g.toast&&done===2?.8:g.splashDmg,jumps:g.jumps,done,peel,punch:g.punch,limp:g.limp,
        spun:this.time<this.spunUntil&&(g.id===3||g.id===6)&&!g.mods.includes('scope')};
      this.bullets.push(b);
      // Check for enemies against the barrel, then apply spread at the muzzle.
      this.advance(b,barrel.reach);
      b.dx=Math.cos(way);b.dy=Math.sin(way);
    }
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
    if(z.dig?.s==='mound')return [part('body',x,y-9*s,36,18)];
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
    return [t,name==='body'&&!z.crawl&&!z.dig&&t<=1&&b.y+dy*t>this.legLine(z)?'legs':name];
  }
  advance(b,d){
    this.graze(b,d);
    // A sniper round that kills carries on through, so one step can meet several zombies.
    while(d>0&&!b.result){
      const dx=d*b.dx,dy=d*b.dy;
      let closest=2,enemy,zone='',glob,bear=false,plank=null;
      for(let z of this.enemies){
        if(z.hp<=0||z.fade>0||b.pass?.has(z)||z.x>this.W+Math.max(32,48*z.k.size*this.scale)||Math.abs(z.x-b.x)>d+85*z.k.size)continue;
        const [t,part]=this.meet(z,b,dx,dy);
        if(t<=1&&t<closest){closest=t;enemy=z;zone=part}
      }
      for(const g of this.globs){if(g.back||g.duck)continue;
        const t=g.gone?2:segmentEllipse(b.x,b.y,dx,dy,g.x,g.y,(g.truck?25:17)*this.scale,(g.truck?25:17)*this.scale);
        if(t<=1&&t<closest){closest=t;glob=g;enemy=null}
      }
      if(this.bear){
        const t=segmentEllipse(b.x,b.y,dx,dy,this.bear.x,this.bear.y,22*this.scale,24*this.scale);
        // Having a go at a bear and only just missing is not held against you
        if(segmentEllipse(b.x,b.y,dx,dy,this.bear.x,this.bear.y,62*this.scale,62*this.scale)<=1){b.seen=true;if(b.shell)b.shell.hit=true}
        if(t<=1&&t<closest){closest=t;bear=true;glob=enemy=null}
      }
      let parcel=false;
      if(this.crate){
        const t=segmentEllipse(b.x,b.y,dx,dy,this.crate.x,this.crate.y-27*this.scale,31*this.scale,29*this.scale);
        if(t<=1&&t<closest){closest=t;parcel=true;bear=false;glob=enemy=null}
      }
      for(const o of this.planks){
        if(b.pass?.has(o))continue;
        const t=segmentEllipse(b.x,b.y,dx,dy,o.x,this.foot(o.lane)-44*this.scale,9*this.scale,47*this.scale);
        if(t<=1&&t<closest){closest=t;plank=o;bear=parcel=false;glob=enemy=null}
      }
      let wheel=-1;
      if(this.fin?.stage===1)for(let i=0;i<this.fin.valves.length;i++){
        if(this.fin.valves[i].shut)continue;const v=finValveAt(this,i),S=this.scale,t=segmentEllipse(b.x,b.y,dx,dy,v.x,v.y,31*S,33*S);
        if(segmentEllipse(b.x,b.y,dx,dy,v.x,v.y,58*S,58*S)<=1){b.seen=true;if(b.shell)b.shell.hit=true}
        if(t<=1&&t<closest){closest=t;wheel=i;bear=parcel=false;glob=enemy=plank=null}
      }
      const step=Math.min(1,closest);
      b.x+=dx*step;b.y+=dy*step;
      if(wheel>=0){b.result={head:false};if(b.shell)b.shell.hit=true;this.turnValve(wheel,b);return}
      if(plank){
        // Not a miss, so the combo is safe
        if(b.shell)b.shell.hit=true;this.chip(plank,b.dmg,b.x,b.y,b.id);
        if(b.pass){b.pass.add(plank);b.past++;d*=1-step;continue}
        if(b.splash&&!b.burst){b.burst=true;this.boom(b.x,b.y,{r:b.splash*this.scale,dmg:b.dmg*b.splashDmg,id:b.id,by:'splash'})}
        b.result={head:false};return
      }
      if(glob){
        glob.gone=true;b.result={head:false};if(b.shell)b.shell.hit=true;this.emit('splash',{x:b.x,y:b.y,shot:true,id:b.id,cleaver:glob.cleaver||glob.brick||glob.truck,brick:glob.brick||glob.truck});return
      }
      if(bear){
        b.result={head:false};if(b.shell)b.shell.hit=true;this.bears++;this.grace=Math.max(this.grace,this.time+1);this.emit('bear',{id:b.id,x:this.bear.x,y:this.bear.y,n:this.bears});this.bear=null;return
      }
      if(parcel){b.result={head:false};if(b.shell)b.shell.hit=true;this.grace=Math.max(this.grace,this.time+1);this.unpack();return}
      if(!enemy){
        if(b.x>this.W+2||b.x<0||b.y<0||b.y>this.H){b.result={head:false};if(!this.arriving(b))this.lost(b)}
        return
      }
      this.strike(b,enemy,zone);
      d*=1-step;
    }
  }
  turnValve(i,b){finHitValve(this,i,b)}
  // A shot at a cleaver, an arm or a hat that is only just coming into view is not a miss
  arriving(b){return b.x>=this.W&&this.enemies.some(z=>{const s=z.k.size*this.scale,y=this.foot(z.lane);return z.hp>0&&z.x>this.W-30*s&&z.x<this.W+95*s&&b.y>y-(z.k.boss?125:105)*s&&b.y<y+8*s})}
  // "After you": a turret leaves the last hit to a player whose shot is already on its way to it.
  // Only a shot that would really kill, for 0.8 seconds at most, and never once it is at the sandbags.
  afterYou(z){
    if(z.biting||z.passed||z.shield>0||z.armour>0||z.x<this.line+75*this.scale||this.time-(z.manners??this.time)>.8)return false;
    for(const b of this.bullets){
      if(b.result||b.dmg<=0)continue;
      const far=b.speed*.8,[t,part]=this.meet(z,b,b.dx*far,b.dy*far);if(t>1)continue;
      const head=part==='head'&&(!z.helmet||b.ap),n=b.shell?Math.max(1,b.shell.left*.6):1;
      if(b.dmg*n*(head?2.5*(1+this.buff.head):part==='legs'?.8:1)<z.hp)continue;
      if(!b.pierce&&!b.pass&&this.enemies.some(o=>o!==z&&o.hp>0&&!(o.fade>0)&&o.x<z.x&&o.x>b.x&&this.meet(o,b,b.dx*far,b.dy*far)[0]<t))continue;
      z.manners??=this.time;return true
    }
    return false
  }
  // Pick somebody else, or hold fire for a moment
  polite(list,pick,dmg){
    let left=list;
    while(left.length){const z=pick(left);if(z.hp>dmg*(z.k.boss?.7:1)||!this.afterYou(z))return z;left=left.filter(o=>o!==z)}
    return null
  }
  chip(o,dmg,x,y,id=-1){
    o.hp-=dmg;o.flash=.1;const down=o.hp<=0;if(down)this.planks=this.planks.filter(p=>p!==o);
    this.emit('plank',{x,y,down,id,at:o})
  }
  // The hidden targets are part of the view, so a round that hits one carries on. It is not a miss.
  graze(b,d){
    const place=this.outfit?.place||'graveyard',list=sights[place],fruit=bananas[place];
    if(fruit&&!this.nana&&this.mode==='fight'&&b.y<this.top+40&&segmentEllipse(b.x,b.y,b.dx*d,b.dy*d,this.W*fruit[0],this.top*fruit[1],20*this.scale,18*this.scale)<=1){
      this.nana=1;b.seen=true;if(b.shell)b.shell.hit=true;this.grace=this.time+.6;this.emit('banana',{x:this.W*fruit[0],y:this.top*fruit[1],place})
    }
    if(this.seen&&place==='pond'&&this.mode==='fight'&&!b.drained&&b.y<this.top+40&&segmentEllipse(b.x,b.y,b.dx*d,b.dy*d,this.W*.675,this.top*.9,30*this.scale,15*this.scale)<=1){b.drained=b.seen=true;if(b.shell){if(b.shell.drained)return;b.shell.drained=b.shell.hit=true}this.grace=Math.max(this.grace,this.time+.6);this.emit('drain',{x:this.W*.675,y:this.top*.9})}
    if(this.seen||!list||b.y>this.top+40||this.mode!=='fight')return;
    for(const [i,[u,v,r,need]] of list.entries()){
      if((this.sight[i]||0)>=need||b.grazed?.includes(i))continue;
      if(segmentEllipse(b.x,b.y,b.dx*d,b.dy*d,this.W*u,this.top*v,this.top*r,this.top*r)>1)continue;
      (b.grazed||=[]).push(i);b.seen=true;
      // Pellets from one blast are one hit.
      if(b.shell){if(b.shell.grazed===i)continue;b.shell.grazed=i;b.shell.hit=true}
      // The next few rounds are already on their way, so they get away with it.
      this.grace=this.time+1;this.sight[i]=(this.sight[i]||0)+1;const down=this.sight[i]>=need;
      this.emit('graze',{id:b.id,x:this.W*u,y:this.top*v,r:this.top*r,i,n:this.sight[i],need,down,place});
      if(place==='ball'&&down)this.boom(this.W*u,this.top+(this.end-this.top)*.34,{r:250*this.scale,dmg:520*hpScale(this.wave),by:'item'});
      if(list.every((s,j)=>(this.sight[j]||0)>=s[3])){this.seen=1;this.scene(place)}
    }
  }
  scene(place){
    if(place==='graveyard')this.effect('cash',30);
    if(place==='beach')for(const z of this.enemies)if(z.hp>0&&!z.k.boss&&!(z.fade>0)){z.x=Math.min(Math.max(z.x,this.W-30),z.x+260*this.scale);if(z.x>this.line+80*z.k.size*this.scale)z.passed=false;z.biting=false}
    if(place==='disco')for(const z of this.enemies)if(z.hp>0){z.frozen=Math.max(z.frozen,z.k.boss?3:6);z.groove=true}
    if(place==='camp')this.turrets.push({x:this.line-62*this.scale,y:this.foot(this.turrets.length%2?5:1),left:30,cool:0,aim:0});
    if(place==='pond')this.effect('rate',30);
    // The whole field stops responding
    if(place==='glitch')for(const z of this.enemies)if(z.hp>0){z.frozen=Math.max(z.frozen,z.k.boss?3:7);z.crash=true}
    this.emit('sight',{place})
  }
  // A round that never touched anything is a miss, and a miss ends the combo. One that
  // already hit is not, and neither is one still in the air when the wave ends.
  lost(b){
    if(b.past||b.seen||this.time<this.grace)return;
    if(b.shell&&(--b.shell.left>0||b.shell.hit))return;
    if(this.guard)return this.emit('guarded',{what:'miss'});
    this.missed=1;this.breakCombo();this.emit('miss',{id:b.id})
  }
  // Would the middle of the blast have hit this one in the head?
  centred(shell,z){return this.meet(z,shell,shell.dx*3000,shell.dy*3000)[1]==='head'}
  strike(b,z,zone){
    // Scrap: a plate stops one body shot, and a blast of pellets can knock off two at most
    if(z.plates>0&&zone!=='head'&&!(zone==='shield'&&z.shield>0)){
      const sh=b.shell,n=sh?(sh.plates||=new Map).get(z)||0:0,first=!sh||!sh.hit;
      if(!sh&&!b.past||first)this.landed++;
      if(n<2){z.plates--;sh?.plates.set(z,n+1);z.flash=.095;this.emit('clang',{x:b.x,y:b.y,z,left:z.plates})}
      if(sh)sh.hit=true;this.emit('impact',{x:b.x,y:b.y,head:false,zone:'body',dmg:0,kill:false,z,id:b.id,a:Math.round(Math.atan2(b.dy,b.dx)*100)/100,through:b.through,past:b.past,first,firstHead:false,scrap:true});
      if(b.splash&&!b.burst){b.burst=true;this.boom(b.x,b.y,{r:b.splash*this.scale,dmg:b.dmg*b.splashDmg,id:b.id,by:'splash',skip:z})}
      if(b.pass){b.pass.add(z);b.past++}else b.result={head:false,scrap:true};return
    }
    const shell=b.shell,head=zone==='head',helmet=head&&z.helmet,plate=z.armour>0,shield=zone==='shield';
    if(helmet)z.helmet=false;
    let dmg=b.dmg*(z.k.boss?1+this.buff.boss+perkAt(this.permanent,'game'):tricky.has(z.type)?1+perkAt(this.permanent,'tricky','game'):1);
    if(head&&(!helmet||b.ap)&&!plate)dmg*=2.5*(1+this.buff.head)*(this.active.head?2:1);
    if(zone==='legs')dmg*=.8;
    if(b.limp&&!head)dmg*=b.limp;
    // Once it has been shot down to a crawl, finishing it off any way you like still counts.
    if(zone!=='legs'&&(!z.crawl||z.type===CRAWLER))z.legsOnly=false;
    if(shield&&z.shield){
      if(b.ap)z.hp-=dmg*.5;
      z.shield=Math.max(0,z.shield-dmg);if(!z.shield)this.emit('broken',{x:z.x,y:b.y,z,what:'shield'});
    }else if(plate&&z.armour){
      z.armour=Math.max(0,z.armour-dmg);this.rock(z,dmg);if(!z.armour)this.emit('broken',{x:z.x,y:b.y,z,what:'armour'});
    }else z.hp-=dmg;
    if(z.floor&&z.hp<z.floor)z.hp=z.floor; // She goes under before she can be finished off
    z.mine=(z.mine||0)+dmg;z.flash=.095;
    // A flinch cannot be repeated straight away, so fast guns no longer freeze a zombie.
    if(!z.steady&&!z.k.boss&&z.type!==TANK&&!shield){z.stun=head?.10:.045;z.steady=.42}
    if(zone==='legs'&&!z.k.boss){
      z.limp++;z.legDamage+=dmg;
      if(!z.crawl&&z.hp>0&&legged.has(z.type)&&z.legDamage>=z.hpMax*.4){z.crawl=true;z.shield=0;this.emit('cripple',{z})}
    }
    if(head)this.headshots++;
    if((!shell||!shell.hit)&&!b.past)this.landed++;
    if(shell&&head)shell.heads.add(z);
    const kill=z.hp<=0,through=b.through,credit=head||!!shell&&(shell.heads.has(z)||kill&&this.centred(shell,z));
    // Only the first pellet of a blast counts as the hit, and only the first head as the headshot.
    const first=!shell||!shell.hit,firstHead=head&&(!shell||!shell.head),safe=b.past>0||!!shell&&shell.kills>0;
    if(shell){shell.hit=true;if(head)shell.head=true;if(kill)shell.kills++}
    const data={x:b.x,y:b.y,head:head||kill&&credit,helmet,plate,shield,zone,dmg,kill,z,id:b.id,a:Math.round(Math.atan2(b.dy,b.dx)*100)/100,through,past:b.past,first,firstHead};
    if(kill&&b.pierce&&(b.pierce===true||b.through<b.pierce)){b.through++;b.past++;if(b.id===7)b.dmg*=guns[7].carry}
    else if(b.pass){b.pass.add(z);b.past++;if(kill)b.through++}
    else b.result=data;
    this.emit('impact',data);
    if(kill)this.award(z,{head:credit,zone,id:b.id,last:b.last,spun:b.spun,through,safe,pull:b.pull});
    if(b.peel&&!z.k.boss){b.peel=false;this.peels.push({lane:z.lane,x:z.x,t:0,by:z});if(this.peels.length>7)this.peels.shift()}
    if(b.punch&&!kill&&!z.k.boss&&!shield&&!z.dig)this.shove(z,b);
    if(b.splash&&!b.burst){b.burst=true;this.boom(b.x,b.y,{r:b.splash*this.scale,dmg:b.dmg*b.splashDmg,id:b.id,by:'splash',skip:z})}
    if(b.jumps&&!b.burst){b.burst=true;this.zap(z,b)}
  }
  // Knocked back along the lane. Whoever it lands on feels it too.
  shove(z,b){const heavy=[3,TANK,RIOT].includes(z.type);z.push=b.punch*(heavy?.37:1)*this.scale;z.lift=0;z.build=0;z.pushDmg=b.dmg*.6;z.bumped=new Set([z]);z.biting=false;z.windup=0}
  slide(z,dt){
    const S=this.scale,go=Math.min(z.push,1150*S*dt),i=z.lane;z.push=z.push-go<.5?0:z.push-go;
    const inside=z.x<this.line;z.x=Math.min(this.W+30,z.x+go);
    // Not back through sandbags that are still standing
    if(inside&&this.wall[i]>0&&z.x>this.line-26*S){z.x=this.line-26*S;z.push=0}
    if(z.x>this.line+80*z.k.size*S)z.passed=false;
    for(const o of [...this.enemies]){
      if(o.hp<=0||o.lane!==i||z.bumped.has(o)||Math.abs(o.x-z.x)>40*S)continue;
      z.bumped.add(o);const dead=this.hurt(o,z.pushDmg,{id:22,by:'punch'}),too=this.hurt(z,z.pushDmg*.5,{id:22,by:'punch'});this.emit('bump',{x:o.x,y:this.foot(i)-50*S,both:dead&&too});if(too)return
    }
  }
  // Lightning that hops to the nearest zombie each time, losing a third as it goes.
  zap(from,b){
    const done=new Set([from]),points=[this.middle(from)];let at=from,dmg=b.dmg*.7;
    for(let i=0;i<b.jumps;i++){
      const [x,y]=this.middle(at);let best=null,near=guns[13].reachOut*this.scale;
      for(const o of this.enemies){
        if(o.hp<=0||o.fade>0||done.has(o)||o.x>this.W+20)continue;
        const [ox,oy]=this.middle(o),d=Math.hypot(ox-x,oy-y);if(d<near){near=d;best=o}
      }
      if(!best)break;
      done.add(best);points.push(this.middle(best));at=best;this.hurt(best,dmg,{id:b.id,by:'splash'});dmg*=.7
    }
    if(points.length>1)this.emit('zap',{points})
  }
  middle(z){return [z.x,this.foot(z.lane)-(z.crawl?16:44)*z.k.size*this.scale]}
  // Damage that is not a bullet: blasts, fire, lightning, the turret, the car.
  hurt(o,dmg,how){
    if(o.hp<=0)return false;
    if(o.plates>0&&how.by!=='item'&&!(o.shield>0)){
      // The Sentry pings away at it, so it only knocks one off now and then
      if(how.by==='sentry'&&(o.pings=(o.pings||0)+1)%4)return false;
      o.plates--;o.flash=.12;this.emit('clang',{x:o.x,y:this.foot(o.lane)-44*this.scale,z:o,left:o.plates});return false
    }
    o.legsOnly=false;o.flash=.12;
    if(o.shield>0){o.shield=Math.max(0,o.shield-dmg);if(!o.shield)this.emit('broken',{x:o.x,y:this.foot(o.lane)-40,z:o,what:'shield'})}
    else if(o.armour>0){o.armour=Math.max(0,o.armour-dmg);this.rock(o,dmg*.35);if(!o.armour)this.emit('broken',{x:o.x,y:this.foot(o.lane)-60,z:o,what:'armour'})}
    else o.hp-=dmg;
    if(o.floor&&o.hp<o.floor)o.hp=o.floor;
    if(o.hp>0)return false;
    // Taken by a turret, a mine or a car while your shot was on its way: that is not your miss.
    if(how.by==='sentry'||how.by==='item')this.robbed(o);
    this.emit('blasted',{z:o});this.award(o,{blast:true,zone:'blast',...how});return true
  }
  robbed(z){
    for(const b of this.bullets)if(!b.result&&!b.seen&&this.meet(z,b,b.dx*3000,b.dy*3000)[0]<=1){b.seen=true;if(b.shell)b.shell.hit=true}
    // And a moment to notice, if it was the one you were aiming at
    const [x,y]=this.middle(z);if(Math.hypot(this.aim.x-x,this.aim.y-y)<95*this.scale)this.grace=Math.max(this.grace,this.time+.3)
  }
  boom(x,y,{r,dmg,id=-1,by,skip,boss=.5}){
    let kills=0;
    this.emit('blast',{x,y,r,by,id});
    for(const o of [...this.planks])if(Math.hypot(o.x-x,this.foot(o.lane)-44*this.scale-y)<r)this.chip(o,dmg*1.5,o.x,this.foot(o.lane)-44*this.scale,id);
    for(const o of [...this.enemies]){
      if(o===skip||o.hp<=0||o.fade>0)continue;
      const [ox,oy]=this.middle(o);
      if(Math.hypot(ox-x,(oy-y)*1.15)<r&&this.hurt(o,dmg*(o.k.boss?boss:1),{id,by}))kills++
    }
    return kills
  }
  // A headshot kill adds one. Any other kill resets it, unless the same shot had already gone
  // through or hit another zombie. Splash kills leave it alone.
  // One in the Chamber: puts a round back in the magazine, never past full. A gun that holds one
  // or two is already reloading by the time it lands, so there the round cuts the reload short.
  putBack(id){
    const g=this.arsenal[id];if(!g||g.money||this.ammo[id]===undefined||this.active.ammo)return false;
    if(this.gun.id===id&&this.reload){if(g.mag>2||!this.dry)return false;this.reload=0;this.dry=false;this.ammo[id]=1;return true}
    if(this.ammo[id]>=g.mag)return false;this.ammo[id]++;return true
  }
  award(z,how){
    if(how.head&&!how.blast&&how.pull&&!how.pull.back){
      const back=perkAt(this.permanent,'chamber');
      if(back&&Math.random()<back&&this.putBack(how.id)){how.pull.back=true;this.returned=(this.returned||0)+1;this.emit('returned',{id:how.id})}
    }
    if(!how.blast){
      if(how.head){this.combo++;this.headkills++;this.best=Math.max(this.combo-this.gift,this.best);this.spark(how.id);if(this.buff.mend)this.pat()}else if(!how.through&&!how.safe&&z.dig?.s!=='mound'){if(this.guard)this.emit('guarded',{what:'body'});else this.breakCombo()}
    }
    this.kills++;this.waveKills++;if(how.id>=0)this.tally[how.id]++;if(how.by&&how.by!=='punch'&&how.by!=='sentry')this.boomkills++;if(this.outfit?.body==='duck')this.duckkills++;if(z.k.boss)this.bosses++;
    const help=how.by==='sentry',pay=help?(z.mine>=z.hpMax*.25?1:.6):how.by==='item'?.6:(guns[how.id]?.pay||1)*(guns[how.id]?.money&&!how.head?.14:1);
    const more=this.buff.cash+perkAt(this.permanent,'danger'),bonus=help?1:comboBonus(this.combo)+(how.head&&!z.k.boss?headPay:0),n=Math.max(1,Math.round(z.k.cash*lateCash(this.wave)*(1+.06*(this.wave-1))*bonus*pay*(1+more)*(this.active.cash?2:1)*(this.rules.cash||1)*(z.gold?12:1)*(z.k.boss?1+this.buff.bounty:1)));
    if(this.event==='overtime'&&!z.k.boss)this.grant(Math.max(1,Math.round(z.k.cash*lateCash(this.wave)*(1+.06*(this.wave-1))*pay*.25)));
    if(more)this.perkCash+=Math.round(n*more/(1+more));
    this.cash+=n;this.waveMoney+=n;this.earnings+=n;this.score+=Math.round(z.k.cash*10*bonus);
    if(n>this.topKill){this.topKill=n;this.topGun=Math.max(0,how.id)}
    this.emit('cash',{x:z.x,y:this.foot(z.lane)-88*this.scale,n,head:how.head});
    const luck=perkAt(this.permanent,'pocket');
    if(luck&&this.coins.length<4&&Math.random()<luck)this.coins.push({x:this.W*.06+Math.random()*(this.line-150*this.scale-this.W*.06),y:this.foot(Math.floor(Math.random()*LANES)),n:Math.max(10,Math.round(z.k.cash*(1+.06*(this.wave-1))*4)),left:8,x0:z.x,y0:this.foot(z.lane)-60*this.scale,t:0});
    this.emit('kill',{z,cash:n,...how});
    if(z.gold)this.emit('gold',{x:z.x,y:this.foot(z.lane)-60*this.scale,n});
    if(z.type===BLOATER)this.burst(z,how.id);
  }
  // Every 115 on the combo charges the gun that got it there. If that one is done, the charge waits for the next.
  spark(id){
    // Only an unbroken run wakes it: what the insurance saved doesn't count
    const step=Math.floor((this.combo-(this.held||0))/chargeEvery);
    if(step>this.chargeStep){this.chargeReady+=step-this.chargeStep;this.chargeStep=step}
    if(this.chargeReady&&id===this.gun.id&&!this.charged.includes(id)){this.chargeReady--;this.charge(id)}
  }
  charge(id){
    this.charged.push(id);const g=this.arsenal[id]=this.configure(id,this.arsenal[id].mods);
    this.ammo[id]=g.mag;if(this.gun.id===id){this.gun=g;this.reload=0}
    this.emit('charged',{id,name:g.name,n:this.charged.length})
  }
  // One full outfit has you patting the sandbags back into shape as you go.
  pat(){
    let low=-1;this.wall.forEach((h,i)=>{if(h&&h<this.wallMax&&(low<0||h<this.wall[low]))low=i});
    if(low>=0)this.wall[low]=Math.min(this.wallMax,this.wall[low]+Math.ceil(this.wallMax*this.buff.mend))
  }
  burst(z,id){
    const kills=this.boom(z.x,this.foot(z.lane)-32*this.scale,{r:165*this.scale,dmg:170*hpScale(this.wave),id,by:'bloater',skip:z});
    if(kills)this.emit('chain',{kills})
  }
  // ---------- Boss rewards ----------
  bestMod(){return optionsFor(this.gun.id).filter(m=>!this.gun.mods.includes(m.key)).sort((a,b)=>b.cost-a.cost)[0]}
  effect(key,seconds){
    this.active[key]=Math.min(180,(this.active[key]||0)+seconds);
    if(key==='ammo'){this.reload=0;this.ammo[this.gun.id]=this.gun.mag}
  }
  boost(n){this.combo+=n;this.gift+=n}
  // Second Opinion: three different rewards, a few times a run.
  get swaps(){return Math.max(0,perkAt(this.permanent,'second')-this.rerolls)}
  reroll(){
    if(!this.offer||!this.swaps)return false;
    const was=this.offer.join();for(let i=0;i<12;i++){this.offer=rollOffer(this,Math.random);if(this.offer.join()!==was)break}
    this.rerolls++;return true
  }
  // Returns what the page has to hand out itself: Bits and power-ups live in the save, not in the run.
  take(key){
    if(!this.offer?.includes(key))return null;
    // Nothing left to upgrade since it was offered? Then it is a pack of power-ups instead.
    if((key==='mod'||key==='bags')&&!prizes[key].when(this))key='pack';
    const p=prizes[key],out={bits:0,kit:null,name:p.name};
    if(key==='patch'){this.wall.fill(this.wallMax);this.effect('wall',p.time)}
    else if(p.time)this.effect(key,p.time);
    else if(key==='combo')this.boost(50);
    else if(key==='bits')out.bits=bossBits(this.done);
    else if(key==='bags'){this.tier++;this.wall.fill(this.wallMax)}
    else if(key==='pack')out.kit={...packFor(this.done)[0]};
    else if(key==='mod'){
      const next=this.configure(this.gun.id,[...this.gun.mods,this.bestMod().key]);
      this.ammo[next.id]=next.mag;this.arsenal[next.id]=this.gun=next
    }
    this.offer=null;return out
  }
  // ---------- Power-ups ----------
  // One nuke every three waves, wherever it came from. How many waves until the next may go off
  get nuked(){return this.nukeWait>0}
  get nukeWait(){return this.nukeAt?Math.max(0,this.nukeAt+nukeEvery-(this.mode==='clear'?this.done+1:this.wave)):0}
  // The best spot for someone who has not aimed: the thickest part of the crowd, or whoever is closest.
  crowdSpot(){
    const live=this.enemies.filter(z=>z.hp>0&&!(z.fade>0)&&z.x<this.W-10);let best=null,most=-1;
    for(const z of live){
      const [x,y]=this.middle(z);let n=(this.W-z.x)/this.W;
      for(const o of live){const [ox,oy]=this.middle(o);if(Math.hypot(ox-x,oy-y)<150*this.scale)n++}
      if(n>most){most=n;best=[x,y]}
    }
    return best||[this.W*.7,this.foot(3)]
  }
  use(key,x,y){
    if(this.mode!=='fight'||this.useCool>0||key==='nuke'&&this.nuked)return false;
    if(key==='nuke'){this.nukeAt=this.wave;this.emit('counted',{what:'nuke'})}
    const S=this.scale,power=hpScale(this.wave);
    if(x===undefined)[x,y]=this.crowdSpot();
    x=clamp(x,this.line+40,this.W-10);y=clamp(y,this.top,this.end);
    switch(key){
      case 'grenade':case 'molotov':case 'pillow':this.bombs.push({key,x0:this.player.x,y0:this.player.y-70*S,x1:x,y1:y,x:this.player.x,y:this.player.y-70*S,t:0,time:.62});break;
      case 'mine':{const lane=clamp(Math.floor((y-this.top)/this.row),0,6);this.mines.push({lane,x,arm:.4});break}
      case 'combo':this.boost(25);break;
      case 'freeze':for(const z of this.enemies)if(z.hp>0)z.frozen=z.k.boss?3:6;break;
      case 'ammo':this.effect('ammo',45);break;
      case 'cash':this.effect('cash',60);break;
      case 'turret':this.turrets.push({x:this.line-62*S,y:this.foot(this.turrets.length%2?5:1),left:45,cool:0,aim:0});break;
      case 'car':{const lane=clamp(Math.floor((y-this.top)/this.row),0,6);this.cars.push({lane,x:-150*S,hit:new Set()});break}
      case 'nuke':
        for(const z of [...this.enemies])if(z.hp>0&&!(z.fade>0))this.hurt(z,z.k.boss?z.hpMax/3+(z.armour||0):1e9,{by:'item',id:-1});
        this.planks=[];for(const z of [...this.enemies])if(z.hp>0&&!z.k.boss)this.hurt(z,1e9,{by:'item',id:-1});
        break;
      default:return false
    }
    this.useCool=.35;this.emit('used',{key,x,y,power});return true
  }
  // Runs once a tick, after the bullets.
  field(dt){
    const S=this.scale,power=hpScale(this.wave);
    this.useCool=Math.max(0,this.useCool-dt);this.alone=this.enemies.length===1&&!this.pending.length&&!this.enemies[0].k.boss?(this.alone||0)+dt:0;
    for(const k of Object.keys(this.active))if((this.active[k]-=dt)<=0){delete this.active[k];this.emit('faded',{key:k})}
    for(const o of this.planks){o.born+=dt;o.flash=Math.max(0,o.flash-dt)}
    // A brick that will never land takes its circle with it.
    this.marks=this.marks.filter(m=>m.thrown?!m.glob.gone:m.z.hp>0&&m.z.lift>0);
    for(const p of this.peels){
      p.t+=dt;const z=p.t>.25&&this.enemies.find(z=>z.hp>0&&z!==p.by&&z.lane===p.lane&&!z.k.boss&&!z.crawl&&!(z.slip>0)&&!(z.push>0)&&!(z.fade>0)&&!(z.rise>0)&&!z.dig&&Math.abs(z.x-p.x)<17*S);
      if(z){p.gone=true;z.slip=z.slipMax=[3,TANK].includes(z.type)?.5:1.5;z.biting=false;this.emit('slip',{z})}
    }
    this.peels=this.peels.filter(p=>!p.gone);
    for(const o of this.coins){
      o.t=Math.min(1,o.t+dt*2.2);o.left-=dt;
      if(o.t>=1&&Math.abs(o.x-this.player.x)<48*S&&Math.abs(o.y-this.player.y)<40*S){o.left=0;this.cash+=o.n;if(o.mine)this.lostCash=Math.max(0,this.lostCash-o.n);else{this.earnings+=o.n;this.waveMoney+=o.n;this.perkCash+=o.n}this.emit('coin',o)}
    }
    this.coins=this.coins.filter(o=>o.left>0);
    if(this.stub&&(this.stub.left-=dt)<=0)this.stub=null;
    this.gear(dt,S,power);this.runSentry(dt);
    // The hidden bears
    if(this.bearAt&&this.time>=this.bearAt){
      this.bearAt=0;const [u,v]=bearSpots[Math.floor(Math.random()*bearSpots.length)];
      this.bear={x:this.W*u,y:this.top*v,left:9,total:9};this.emit('peek',this.bear)
    }
    if(this.bear&&(this.bear.left-=dt)<=0)this.bear=null;
    // Somebody is feeding the last one: it has to stay at the sandbags, and the sandbags have to stay up.
    const pet=this.enemies.length===1&&!this.pending.length&&this.wave>=10?this.enemies[0]:null;
    if(pet&&pet.crawl&&pet.type!==CRAWLER&&pet.hp>0&&pet.biting&&!pet.passed&&this.wall[pet.lane]>0){
      const before=this.lonely;this.lonely+=dt;
      for(const t of [15,30,45,60])if(before<t&&this.lonely>=t)this.emit('pet',{z:pet,t});
      if(before<60&&this.lonely>=60)this.emit('secret','lastone')
    }else this.lonely=0
  }
  // Grenades, fires, mines, turrets and cars
  gear(dt,S,power){
    for(const b of this.bombs){
      b.t=Math.min(1,b.t+dt/b.time);
      b.x=b.x0+(b.x1-b.x0)*b.t;b.y=b.y0+(b.y1-b.y0)*b.t-190*S*4*b.t*(1-b.t)*.5;
      if(b.t<1)continue;
      if(b.key==='grenade')this.boom(b.x1,b.y1,{r:175*S,dmg:330*power,by:'item'});
      else if(b.key==='pillow'){this.pillows.push({x:b.x1,y:b.y1,left:5,slept:new Set});this.emit('cosy',{x:b.x1,y:b.y1})}
      else{this.fires.push({x:b.x1,y:b.y1,left:7,rx:150*S,ry:62*S,tick:0});this.emit('fire',{x:b.x1,y:b.y1})}
    }
    this.bombs=this.bombs.filter(b=>b.t<1);
    // Whoever is near the pillow when it lands dozes off, and so does anybody who wanders up to it. Once each
    for(const o of this.pillows){
      o.left-=dt;
      for(const z of this.enemies){
        if(z.hp<=0||z.fade>0||z.dig||z.rise>0||o.slept.has(z)||((z.x-o.x)/(150*S))**2+((this.foot(z.lane)-o.y)/(100*S))**2>1)continue;
        o.slept.add(z);z.sleep=Math.max(z.sleep||0,z.k.boss?2:5);z.lift=z.build=z.windup=z.charge=0;z.biting=false;this.emit('dozed',{x:z.x,y:this.foot(z.lane),hush:z.type===SCREAMER&&!z.screamed})
      }
    }
    this.pillows=this.pillows.filter(o=>o.left>0);
    for(const f of this.fires){
      f.left-=dt;f.tick-=dt;
      if(f.tick>0)continue;
      f.tick=.25;
      for(const z of [...this.enemies]){
        if(z.hp<=0||z.fade>0)continue;
        const dx=(z.x-f.x)/f.rx,dy=(this.foot(z.lane)-10*S-f.y)/(f.ry+12*S);
        if(dx*dx+dy*dy<1){z.burning=.5;this.hurt(z,34*power*(z.k.boss?.6:1),{by:'item',id:-1})}
      }
    }
    this.fires=this.fires.filter(f=>f.left>0);
    for(const m of this.mines){
      m.arm-=dt;
      if(m.arm<=0&&this.enemies.some(z=>z.hp>0&&z.lane===m.lane&&!(z.fade>0)&&!(z.rise>0)&&Math.abs(z.x-m.x)<34*S)){
        m.gone=true;this.boom(m.x,this.foot(m.lane)-20*S,{r:160*S,dmg:420*power,by:'item'})
      }
    }
    this.mines=this.mines.filter(m=>!m.gone);
    for(const t of this.turrets){
      t.left-=dt;t.cool-=dt;
      const seen=this.enemies.filter(z=>z.hp>0&&!(z.fade>0)&&z.x<this.W-10),pick=l=>l.reduce((a,z)=>z.x<a.x?z:a),target=!seen.length?null:t.cool<=0?this.polite(seen,pick,19*power):pick(seen);
      if(!target)continue;
      const [x,y]=this.middle(target);t.aim=Math.atan2(y-(t.y-46*S),x-t.x);
      if(t.cool<=0){t.cool=.17;this.emit('tracer',{x:t.x,y:t.y-46*S,X:x,Y:y});this.hurt(target,19*power*(target.k.boss?.7:1),{by:'item',id:-1})}
    }
    this.turrets=this.turrets.filter(t=>t.left>0);
    for(const v of this.cars){
      v.x+=1050*S*dt;for(const o of [...this.planks])if(o.lane===v.lane&&Math.abs(o.x-v.x)<70*S)this.chip(o,1e9,o.x,this.foot(o.lane)-40*S);
      for(const z of [...this.enemies])if(z.hp>0&&!(z.fade>0)&&!v.hit.has(z)&&Math.abs(z.lane-v.lane)<=(z.k.boss?1:0)&&Math.abs(z.x-v.x)<95*S){v.hit.add(z);this.hurt(z,z.k.boss?z.hpMax*.22+(z.armour||0)*.5:900*power,{by:'item',id:-1})}
    }
    this.cars=this.cars.filter(v=>v.x<this.W+220*S);
  }
  bite(i,dmg){
    if(this.active.wall)dmg*=.5;
    dmg*=1-this.buff.guard;
    this.touched=1;
    const grit=perkAt(this.permanent,'stubborn');
    if(this.stub?.lane===i){this.dent[i]=.19;this.emit('wall',{i,broken:false,dmg:0});return}
    if(grit&&!this.stubUsed&&this.wall[i]>0&&this.wall[i]<=Math.floor(dmg)){this.stubUsed=true;this.stub={lane:i,left:grit};this.wall[i]=1;this.dent[i]=.19;this.emit('stubborn',{i});return}
    // Nothing gets through while somebody is still being shown the ropes.
    if(this.guard)dmg=Math.min(dmg,Math.max(0,this.wall[i]-this.wallMax*.6));
    this.scuffed=true;const stood=this.wall[i]>0;
    this.wall[i]=Math.max(0,this.wall[i]-Math.floor(dmg));
    if(stood&&!this.wall[i]&&this.contract==='reinf'){this.contract='used';this.wall[i]=Math.round(this.wallMax*.4);this.dent[i]=.19;this.emit('claim',{i,by:'contract'});return}
    if(stood&&!this.wall[i]&&this.boons.cover){delete this.boons.cover;this.wall[i]=Math.round(this.wallMax/2);this.dent[i]=.19;this.emit('claim',{i});return}
    if(stood&&!this.wall[i]&&this.standing?.[i])this.condemned=true;
    if(!this.razed&&this.wall.every(h=>!h))this.razed=true;
    this.dent[i]=.19;this.emit('wall',{i,broken:!this.wall[i],dmg});
  }
  summon(type,lane,x,rise=.55){
    const z=this.makeZombie(lane,type,x);z.rise=rise;z.look=lane%4;z.passed=x<this.line;this.enemies.push(z);this.total++;
  }
  tick(dt,input){
    this.time+=dt;
    if(this.mode==='ready'){for(let z of this.enemies)z.phase+=dt*1.35;return}
    if(this.mode!=='fight')return;
    this.clock+=dt;this.act(dt,input);this.world(dt)
  }
  act(dt,input){
    const dazed=this.daze>0;if(dazed){this.daze=Math.max(0,this.daze-dt);if(!this.daze)this.safeAt=this.time+1.2;input={x:0,y:0,fire:false,mend:false}}
    let p=this.player,mag=Math.hypot(input.x,input.y);
    p.walk=clamp(p.walk+(mag?1:-1)*dt*12,0,1);
    p.step+=mag*dt*11;
    p.x=clamp(p.x+this.speed*dt*input.x/Math.max(1,mag),48*this.scale,this.line-71*this.scale);
    p.y=clamp(p.y+this.speed*dt*input.y/Math.max(1,mag),this.foot(0),this.foot(6));
    this.trod+=this.speed*dt*Math.min(1,mag);
    // Somebody has to check whether the world carries on past the edge.
    if(input.x<-.4&&p.x<=48*this.scale+.5){const was=this.edge;this.edge+=dt;if(was<8&&this.edge>=8)this.emit('secret','bounds')}else this.edge=0;
    const here=this.here;if(here!==this.laneAt){this.laneAt=here;this.laneFor=0}this.laneFor+=dt;this.laneMost=Math.max(this.laneMost,this.laneFor);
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
      if(!this.reload){this.filled();this.emit('loaded')}
    }
    input.mend?this.mend(dt):(this.mending=-1,this.mendTime=0);
    if(dazed);else if(this.gun.toast){
      // Held down it toasts, let go it serves. Leave it too long and it pops by itself.
      if(this.reload)this.heat=0;
      else if(!this.ammo[this.gun.id]&&input.fire)this.load();
      else if(input.fire&&!this.cool&&this.heat<1.7)this.heat+=dt;
      else if(this.heat>0){this.fire();this.heat=0}
    }else if(input.fire&&!this.cool&&!this.reload){
      this.fire();if(this.cool)this.cool+=remainder
    }
  }
  world(dt){
    if(this.fin){finStep(this,dt);if(this.mode!=='fight')return}
    spawn:if(this.pending.length&&this.hold!==2&&(this.queueTime-=dt)<=0){
      // When it is already packed out there, the rest hang back for a moment.
      const out=this.enemies.length-this.room;if(out>=6){this.queueTime=.25;break spawn}
      if(this.hold===1)this.hold=2;
      let next=this.pending.shift();
      const z=this.makeZombie(next.lane,next.type,0),scale=z.k.size*this.scale;
      if(next.gold){z.gold=true;z.speed*=1.45}
      // Start just beyond the right edge, including the outstretched hands.
      z.x=this.W+60*scale+3+Math.random()*14;
      for(const prev of this.enemies)if(prev.lane===z.lane)z.x=Math.max(z.x,prev.x+20*(scale+prev.k.size*this.scale));
      if(z.shield)for(const prev of this.enemies)if(prev.shield>0&&Math.abs(prev.lane-z.lane)<2)z.x=Math.max(z.x,prev.x+(prev.lane===z.lane?150:70)*this.scale);
      this.enemies.push(z);if(z.k.boss)this.emit('boss',{z});
      this.queueTime=this.pending.length?this.pending[0].delay*(out>=3?2:out>=0?1.5:1):0;
    }
    for(const b of this.bullets)if(!b.result){b.life+=dt;this.advance(b,b.speed*dt)}
    this.bullets=this.bullets.filter(b=>!b.result);
    this.field(dt);this.events(dt);if(this.flock?.length||this.catching)this.moveDucks(dt);
    this.enemies=this.enemies.filter(z=>z.hp>0);
    for(let i=0;i<LANES;i++)this.dent[i]=Math.max(0,this.dent[i]-dt);
    this.moveGlobs(dt);
    this.enemies.sort((a,b)=>a.x-b.x);
    const front=Array(LANES).fill(null),callers=this.enemies.filter(z=>z.type===SCREAMER&&z.x<this.W);
    for(const z of [...this.enemies]){
      if(z.hp<=0)continue; // Already gone, for example in a Bloater blast this tick
      const i=z.lane,s=z.k.size*this.scale;
      z.flash=Math.max(0,z.flash-dt);z.stun=Math.max(0,z.stun-dt);z.steady=Math.max(0,z.steady-dt);z.swing=Math.max(0,z.swing-dt*3);
      z.burning=Math.max(0,z.burning-dt);if(z.muddle)z.muddle=Math.max(0,z.muddle-dt);
      if(z.frozen>0){z.frozen=Math.max(0,z.frozen-dt);if(z.sleep)z.sleep=Math.max(0,z.sleep-dt);if(z.groove){z.phase+=dt*9;if(!z.frozen)z.groove=false}continue}
      if(z.push>0){this.slide(z,dt);continue}
      if(z.sleep>0){z.sleep=Math.max(0,z.sleep-dt);continue}
      if(z.slip>0){z.slip=Math.max(0,z.slip-dt);continue}
      if(z.rise>0){z.rise=Math.max(0,z.rise-dt);continue}
      if(z.reel>0){z.reel=Math.max(0,z.reel-dt);z.phase+=dt*3;continue}
      if(z.wobble)z.wobble=Math.max(0,z.wobble-z.armourMax*.12*dt);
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
        z.attack-=z.muddle>0?dt*.5:dt;
        if(z.attack<=0){
          z.attack=.96;z.swing=1;z.bit=true;
          this.bite(i,z.k.dmg*biteScale(this.wave));
          if(z.type===BLOATER){z.hp=0;this.total--;this.emit('blasted',{z});this.burst(z,-1);continue}
        }
      }else if(!z.stun&&z.x>stop){
        const legs=z.crawl&&z.type!==CRAWLER?.42:1-Math.min(.3,z.limp*(z.type===TANK?.03:.1));
        const v=z.speed*legs*(z.rally?1.45:1)*(z.charge>0?3.6:1)*(z.type===IRON&&!z.armour?1.7:1)*(this.active.slow?.65:1)*(z.muddle>0?.45:1)*(this.boons.time?z.k.boss?.95:.85:1)*(1-this.buff.slow);
        z.x=Math.max(stop,z.x-v*dt);z.phase+=dt*Math.min(150,v)*.103;
      }
      if(!z.over&&z.x<this.line-8){z.over=true;this.panic(z)}
      if(z.x<=0&&this.buff.nine&&!this.spared){this.spared=1;z.x=this.W-40;z.passed=false;z.limp=0;this.emit('spared',{z});continue}
      if(z.x<=0){this.mode='over';this.bullets=[];this.emit('over');return}
    }
    this.enemies=this.enemies.filter(z=>z.hp>0);
    if(!this.pending.length&&!this.enemies.length&&!this.range&&!this.fin&&!this.catching?.thrown)this.cleared()
  }
  cleared(){
      this.bullets=[];this.globs=[];this.flock=[];this.catching=null;this.score+=100*this.wave;
      this.contract='';
      if(this.bossWave(this.wave))this.offer=rollOffer(this,this.daily?this.dealt(this.wave)[1]:Math.random);
      this.done=this.wave;this.settleEvent();this.bonus=clearPay(this.wave);this.bounty=this.bossWave(this.wave)?bountyFor(this.wave):0;if(this.bonus+this.bounty)this.grant(this.bonus+this.bounty);
      // Piggy Bank: a little on top of whatever you did not spend
      const rate=perkAt(this.permanent,'piggy');this.interest=rate?Math.min(Math.floor(this.cash*rate),this.wave*10*perkLevel(this.permanent,'piggy')):0;this.cash+=this.interest;this.perkCash+=this.interest;
      this.trek+=this.trod/50;if(this.trod<1)this.still++;this.daze=0;
      this.mode='clear';this.reload=this.kick=0;if(this.won)this.emit('fin',{what:'won',time:this.finTime,kills:this.kills,score:this.score,again:this.continues,hits:this.finHits||0});this.emit('clear');
  }
  moveGlobs(dt){
    for(const g of this.globs){
      if(g.gone)continue;
      if(g.back?.hp>0){const h=this.pose(g.back);g.x1=h.hx;g.y1=h.hy}
      g.t=Math.min(1,g.t+dt/g.time);
      g.x=g.x0+(g.x1-g.x0)*g.t;g.y=g.y0+(g.y1-g.y0)*g.t-150*this.scale*4*g.t*(1-g.t)*.55;
      if(g.t>=1){
        g.gone=true;
        if(g.truck){finBonk(this,g);continue}
        if(g.duck){this.landDuck();continue}
        if(g.back){
          const z=g.back;if(!(z.hp>0))continue;
          z.lift=0;z.reel=z.muddle=4;z.biting=false;this.emit('returnedbrick',{x:g.x,y:g.y,z});this.hurt(z,Math.min(45*hpScale(this.wave),Math.max(0,z.hp-1)),{id:-1,by:'item'});continue // Never a kill, or it could spoil an all-headshots run by itself
        }
        if(g.brick){
          const p=this.player,S=this.scale,hit=((p.x-g.mark.x)/(54*S))**2+((p.y-g.mark.y)/(33*S))**2<1&&this.time>=this.safeAt&&!this.daze;
          if(hit&&this.petSaves(g.mark))continue;
          // The whole netball kit: now and then you simply catch it
          if(hit&&this.buff.bib&&Math.random()<this.buff.bib){this.grant(100);this.emit('intercepted',{x:g.x,y:g.y,n:100});continue}
          if(hit&&this.boons.brick){this.returnBrick(g);continue}
          if(hit){this.daze=1;this.spill()}this.emit('bricked',{x:g.mark.x,y:g.mark.y,hit});continue
        }
        this.emit('splash',{x:g.x,y:g.y});
        if(this.wall[g.lane])this.bite(g.lane,g.dmg);
      }
    }
    this.globs=this.globs.filter(g=>!g.gone);
  }
  // ---------- An Actual Brick ----------
  // It bounces off your brick, and goes back to whoever threw it. If he has gone, the nearest one will do.
  returnBrick(g){
    const p=this.player,near=[...this.enemies].filter(z=>z.hp>0&&!(z.fade>0)&&!z.k.boss).sort((a,b)=>a.x-b.x)[0],z=g.mark.z?.hp>0?g.mark.z:near,x=p.x+8*this.scale,y=p.y-112*this.scale;
    delete this.boons.brick;this.safeAt=this.time+1.2;this.emit('rebound',{x,y,z});if(!z)return;
    const {hx,hy}=this.pose(z);this.globs.push({brick:true,back:z,lane:z.lane,x,y,x0:x,y0:y,x1:hx,y1:hy,t:0,time:.7})
  }
  // ---------- The Emergency Duck ----------
  // Press the button and out they come, from behind the sandbags
  callDucks(){if(!this.boons.button||this.mode!=='fight')return false;delete this.boons.button;this.sendDucks();return true}
  sendDucks(){
    for(let i=0;i<LANES*3;i++)this.flock.push({lane:i%LANES,x:this.line+(18-Math.floor(i/LANES)*62-(i%2)*24)*this.scale,step:i*1.7,gone:false});
    this.duckHit=new Set;this.ducksThrown=false;this.emit('ducks')
  }
  moveDucks(dt){
    const S=this.scale;
    for(const d of this.flock){
      d.x+=560*S*dt;d.step+=dt*24;if(d.x>this.W+60*S){d.gone=true;continue}
      for(const z of this.enemies){
        if(z.lane!==d.lane||z.hp<=0||z.fade>0||z.dig||z.rise>0||z.under||this.duckHit.has(z)||Math.abs(z.x-d.x)>26*S)continue;
        this.duckHit.add(z);z.muddle=z.k.boss?1.5:4;this.emit('ducked',{z,x:z.x,y:this.foot(z.lane)-50*S});
        this.hurt(z,Math.min(26*hpScale(this.wave),Math.max(0,z.hp-1)),{id:-1,by:'item'}); // Never a kill: that would end a combo or an all-headshots run
        // The first Delinquent has an idea
        if(z.type===THUG&&z.hp>0&&!this.ducksThrown&&!this.catching&&!z.passed&&!z.crawl){
          this.ducksThrown=true;d.gone=true;this.marks=this.marks.filter(m=>m.z!==z||m.thrown);z.reel=0;z.lift=1.5;z.ducky=true;this.catching={z,thrown:false};this.emit('grabbed',{z});break
        }
      }
    }
    this.flock=this.flock.filter(d=>!d.gone);
    const k=this.catching;if(k?.thrown&&k.glob.gone)this.catching=null;
    else if(k&&!k.thrown&&(k.z.hp<=0||!(k.z.lift>0))){this.emit('dropped',{x:k.z.x,y:this.foot(k.z.lane)});k.z.ducky=false;this.catching=null}
  }
  // It lands a step or two away from you, so it has to be caught
  throwDuck(z){
    const S=this.scale,p=this.player,k=this.catching;z.ducky=false;if(!k)return;
    const {hx,hy}=this.pose(z),side=p.y>(this.foot(0)+this.foot(6))/2?-1:1;
    k.thrown=true;k.x=clamp(p.x+(p.x>this.line*.5?-80:80)*S,60*S,this.line-95*S);k.y=clamp(p.y+side*105*S,this.foot(0),this.foot(6));
    k.glob={duck:true,lane:z.lane,x:hx,y:hy-50*S,x0:hx,y0:hy-50*S,x1:k.x,y1:k.y-24*S,t:0,time:1.7};this.globs.push(k.glob);this.emit('duckthrown',{x:hx,y:hy})
  }
  landDuck(){
    const k=this.catching,p=this.player,S=this.scale;this.catching=null;if(!k)return;
    const ok=((p.x-k.x)/(64*S))**2+((p.y-k.y)/(42*S))**2<1;if(ok)this.grant(500);this.emit(ok?'caught':'missedduck',{x:k.x,y:k.y,n:500})
  }
  // One time in three, whoever is following you about gets in the way of it
  petSaves(at){
    const kind=this.outfit?.pal;if(!kind||kind==='none'||Math.random()*3>=1)return false;
    this.emit('petsave',{x:at.x,y:at.y,kind});return true
  }
  // A brick knocks some money out of your pocket. It is still yours if you go and get it.
  spill(){
    const lost=Math.min(Math.round(this.cash*.12),150*this.wave),S=this.scale,p=this.player;if(lost<9)return;
    this.cash-=lost;this.lostCash+=lost;
    for(let i=0;i<3;i++){
      const a=-1.2+i*1.2+Math.random()*.5+(this.here>3?Math.PI/2+1.2:0),r=(120+Math.random()*70)*S;
      this.coins.push({x:clamp(p.x+Math.cos(a+1.6)*r*1.2,60*S,this.line-95*S),y:clamp(p.y+Math.sin(a+1.6)*r,this.foot(0),this.foot(6)),n:i<2?Math.floor(lost/3):lost-2*Math.floor(lost/3),mine:true,left:9,x0:p.x,y0:p.y-60*S,t:0})
    }
  }
  // The Delinquent, the Builder and the Burrower
  nuisance(z,dt){
    const S=this.scale,type=z.type;
    if(z.lift>0){
      z.phase+=dt;z.lift-=dt;if(z.lift>0)return true;
      if(z.ducky){z.lift=0;z.swing=1;z.special=5;this.throwDuck(z);return true}
      const m=this.marks.find(m=>m.z===z&&!m.thrown),p=this.pose(z);z.lift=0;z.swing=1;if(!m)return true;
      const g={brick:true,mark:m,lane:z.lane,x:p.hx-6*S,y:p.hy-44*S,x0:p.hx-6*S,y0:p.hy-44*S,x1:m.x,y1:m.y-8*S,t:0,time:1};
      m.thrown=true;m.glob=g;this.globs.push(g);this.emit('lob',{x:g.x,y:g.y});return true
    }
    if(z.build>0){
      z.phase+=dt;z.build-=dt;
      if(z.build<=0){z.build=0;const hp=Math.round(170*hpScale(this.wave)*(this.rules.hp||1));this.planks.push({plank:true,lane:z.lane,x:z.x-62*S,hp,max:hp,flash:0,born:0});this.emit('built',{x:z.x-62*S,y:this.foot(z.lane)})}
      return true
    }
    if(z.passed||z.crawl||z.biting||z.x>this.W-60)return false;
    if((z.special-=dt)>0)return false;
    if(type===THUG&&z.x>this.line+90*S&&this.time>=this.brickAt&&this.marks.length<(this.wave<22?2:3)&&!this.daze&&this.time>=this.safeAt){
      // The spot is fixed from the start, so walking away always works.
      z.special=Math.max(3.8,8-(this.wave-6)*.18);z.lift=1;this.brickAt=this.time+1.5;this.marks.push({x:this.player.x,y:this.player.y,z,thrown:false});this.emit('lift',{z});return true
    }
    if(type===BUILDER&&z.x>this.line+230*S&&z.x<this.W*.88&&this.planks.length+this.enemies.filter(o=>o.build>0).length<(this.wave<22?2:3)&&!this.planks.some(o=>o.lane===z.lane&&Math.abs(o.x-z.x+62*S)<120*S)){
      z.special=9;z.build=3;this.emit('hammer',{z});return true
    }
    if(type===MOLE&&!z.dug&&z.x>this.line+150*S&&z.x<this.W*.82&&this.time>=this.digAt&&!this.enemies.some(o=>o.dig)){
      z.dug=true;this.digAt=this.time+10;z.dig={s:'in',t:.7,trail:[],mark:z.x};this.emit('dig',{z});return true
    }
    return false
  }
  // Underground nobody can touch him. The mound can be shot, and so can he once he is out.
  tunnel(z,dt){
    const S=this.scale,d=z.dig;d.t-=dt;
    if(d.s==='in'){z.phase+=dt*9;if(d.t<=0){d.s='run';z.fade=1}return true}
    if(d.s==='run'){
      z.fade=1;const p=this.player;let to=this.line-96*S;
      if(Math.abs(p.x-to)<85*S&&Math.abs(p.y-this.foot(z.lane))<this.row*.9)to-=150*S;
      z.x=Math.max(to,z.x-230*S*dt);
      if(d.mark-z.x>34*S){d.mark=z.x;d.trail.push([z.x,this.foot(z.lane)-1,Math.sin(z.x)]);if(d.trail.length>18)d.trail.shift()}
      // Never on top of a brick in the face
      if(z.x<=to&&!this.daze){d.s='mound';d.t=3;z.fade=0;z.passed=true;this.emit('mound',{z})}
      return true
    }
    if(d.t<=0){z.dig=null;z.rise=.55;this.emit('climb',{z})}
    return true
  }
  // Extra behaviour. Returning true skips the usual walking and biting this tick.
  special(z,dt){
    if(z.sat&&this.fin)return finQueen(this,z,dt);
    if(z.dig)return this.tunnel(z,dt);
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
    if(type===CHEF&&!z.windup&&!z.charge&&!z.passed&&this.wall[z.lane]>0&&z.x>this.line+240*scale&&(z.cleaver-=dt)<=0){
      z.cleaver=2.6;z.swing=1;const p=this.pose(z);
      this.globs.push({cleaver:true,lane:z.lane,x:p.hx-20*p.s,y:p.hy,x0:p.hx-20*p.s,y0:p.hy,x1:this.line+14,y1:this.foot(z.lane)-30*scale,t:0,time:1.05,dmg:26*biteScale(this.wave)});this.emit('spit',{x:p.hx,y:p.hy,cleaver:true})
    }
    if(type>KEEPER)return this.nuisance(z,dt);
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
if(typeof module==='object')module.exports={sentryPrice,sentryStats,sights,bananas,perkAt,perkLevel,perkSteps,chargedNames,chargeEvery,prizes,kitList,kitCost,rollOffer,bossBits,dice,gunOrder,regularGuns,secretGuns,isBoss,killPay,Run,guns,optionsFor,buildGun,kinds,tiers,tierPrice,waveCount,rollWave,TICK,noBuff,comboBonus,continueCost,hpScale};



;
// ../survival/endless.js

// ---------- Endless: everything after wave 30 ----------
// Straight lines, not curves: you can feel each wave getting heavier, and nothing runs away from you overnight.
const endlessFrom=30,past=(w,a,b)=>Math.max(0,Math.min(w,b)-a);
const heavyPast=w=>.22*past(w,30,50)+.35*past(w,50,75)+.5*past(w,75,100)+2*past(w,100,1e9);
const lightStep=w=>1+.02*Math.max(0,w-30);
// Bosses come with company now, so they are lighter than they would be alone. The first few go easy on you.
const bossPast=w=>.34+.0075*past(w,35,50);
// What sort of day it is. Feature is who turns up in numbers, line is what Geoffrey has to say about it.
const shifts={
  back:{name:'Back to Work',line:'Fewer zombies. Enjoy the administrative error.',who:0,share:.8},
  late:{name:'Late for Work',line:'Everybody overslept. Now they are running.',who:1,share:1,feature:[[1,3],[4,1]]},
  stampede:{name:'Stampede',line:'Running is permitted. Unfortunately.',who:1,share:.95,only:[[1,46],[6,24],[15,24],[4,8]]},
  build:{name:'Building Regulations',line:'Builders inbound. Planning permission pending.',who:16,feature:[[16,3],[2,3]]},
  hat:{name:'Hard Hat Area',line:'Helmets compulsory. Aim accordingly.',who:2,armoured:true,feature:[[2,4],[4,3]]},
  watch:{name:'Neighbourhood Watch',line:'Shields up. Community spirit is thriving.',who:9,armoured:true,feature:[[9,1]]},
  noise:{name:'Noise Complaint',line:'Screamers nearby. Complaints have been ignored.',who:10,feature:[[10,2],[1,3]]},
  junk:{name:'Junkyard Shift',line:'Scrap armour. Some assembly required.',who:0,scrap:true,armoured:true},
  under:{name:'Underground Works',line:'Burrowers expected. Mind the floor.',who:17,feature:[[17,2],[6,3]]},
  heavy:{name:'Heavy Goods',line:'Bruisers and Tanks. Delivery imminent.',who:3,armoured:true,feature:[[3,4],[5,2]]},
  bill:{name:'Unpaid Electricity Bill',line:'Lights out. Accounts have been notified.',who:15,dark:true,feature:[[15,1],[6,1]]},
  boss:{name:'Boss wave',line:'Senior management will be attending.',who:11,share:.45}
};
const shiftPlan={31:'back',32:'late',34:'build',37:'hat',39:'watch',42:'noise',44:'junk',47:'under',49:'heavy',52:'bill',54:'hat',57:'watch',59:'junk'};
const shiftDeck=['build','hat','watch','noise','junk','under','heavy','bill'];
// From 61 the rota is shuffled for each run. Never two armoured days in a row.
function shiftAt(fate,n){
  let last=true,deck=[];
  for(let k=0;k<=Math.floor(n/8);k++){
    const roll=dice(fate+k*101+77|0),mix=l=>{for(let i=l.length-1;i;i--){const j=Math.floor(roll()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l};
    // Half of them are armoured, so they simply take turns
    const hard=mix(shiftDeck.filter(s=>shifts[s].armoured)),soft=mix(shiftDeck.filter(s=>!shifts[s].armoured)),first=last?soft:roll()<.5?soft:hard,other=first===soft?hard:soft;
    deck=first.flatMap((s,i)=>[s,other[i]]);last=other===hard
  }
  return deck[n%8]
}
function shiftKey(g,w){
  if(w<=endlessFrom)return '';if(g.bossWave(w))return 'boss';if(shiftPlan[w])return shiftPlan[w];
  const at=w%5;return at===1?'back':at===3?'stampede':shiftAt(g.fate,2*Math.floor((w-61)/5)+(at===2?0:1))
}
const shiftBase=[[0,20],[1,20],[2,20],[3,16],[4,16],[7,8],[8,8],[9,12],[5,6],[10,4],[15,12],[17,6]];
// How much of a wave each one uses up
const shiftCost=[1,1.1,1.7,4,2.6,7.5,.8,1.4,2.3,2.4,2,0,0,0,0,1.3,2,1.5];
function directed(w,rnd,key){
  const x=w-endlessFrom,s=shifts[key],boss=key==='boss',out=[],have={},cap={[TANK]:3+Math.floor(x/8),[SCREAMER]:(key==='noise'?4:2)+Math.floor(x/12),[MOLE]:key==='under'?9:5,[BUILDER]:key==='build'?7:4};
  let left=85*(1+.03*Math.min(x,20)+.02*Math.max(0,x-20))*(s.share||1),deck=[];
  const pick=pool=>{const ok=pool.filter(([t])=>!(have[t]>=cap[t])&&!(boss&&t===TANK));let q=rnd()*ok.reduce((a,p)=>a+p[1],0);for(const [t,n] of ok)if((q-=n)<=0)return t;return ok[0]?.[0]??0};
  while(left>0&&out.length<80){
    if(!deck.length)deck=[0,1,2,3,4,5,6];
    const lane=deck.splice(Math.floor(rnd()*deck.length),1)[0],type=pick(s.only||(s.feature&&rnd()<.4?s.feature:shiftBase));
    have[type]=(have[type]||0)+1;left-=shiftCost[type];
    out.push({lane,type,delay:(out.length?Math.max(.36,.85-.012*x):.1)*(.6+rnd()*.8)})
  }
  // A moment to reload, half way through
  if(out.length>12)out[Math.floor(out.length*.52)].delay+=2.6;
  if(!boss&&rnd()<.06){const plain=out.filter(p=>p.type===0);if(plain.length)plain[Math.floor(rnd()*plain.length)].gold=true}
  bossesFor(w).forEach((type,i)=>out.splice(i*8,0,{lane:[3,1][i],type,delay:i?2.5:.1}));
  return out
}
// ---------- Scrap Armour ----------
// Each plate stops one body shot. A headshot goes straight past it.
const scrapRows=[[33,0,0],[35,.1,1],[40,.2,1],[45,.3,2],[50,.4,2],[55,.45,3],[60,.5,3],[70,.55,4],[1e9,.6,5]];
function scrapFor(w,key){
  const [,odds,most]=scrapRows.find(r=>w<r[0]),junk=!!shifts[key]?.scrap;
  return most&&Math.random()<(junk?Math.min(.85,odds*2+.2):odds)?1+Math.floor(Math.random()**1.5*(most+(junk?1:0))):0
}
// ---------- Emergency Supplies: something to do with all that money ----------
const contracts={
  maint:{name:'Maintenance Contract',cost:4000,text:'Somebody patches your weakest section all through the next wave.'},
  cool:{name:'Industrial Cooling',cost:6000,text:'The Sentry cools down twice as fast next wave.'},
  reinf:{name:'Emergency Reinforcement',cost:8000,text:'The first section to break next wave is rebuilt at 40%.'}
};
Object.assign(Run.prototype,{
  sign(key){
    const o=contracts[key],cost=o&&this.price(o.cost);
    if(!o||this.contract||!['clear','ready'].includes(this.mode)||this.done<endlessFrom||cost>this.cash||key==='cool'&&!this.sentry)return false;
    this.contract=key;this.pay(cost,'contract',key);return true
  },
  // The Ironskull can be knocked off balance: one big hit, or several quick ones. Blasts count for a third.
  rock(z,dmg){
    if(this.wave<=endlessFrom||z.type!==IRON||!(z.armour>0)||z.reel>0||this.time<(z.reelAt||0))return;
    z.wobble=(z.wobble||0)+dmg;if(z.wobble<z.armourMax*.3)return;
    z.wobble=0;z.reel=1.3;z.reelAt=this.time+6;z.armour=Math.max(1,z.armour-z.armourMax*.25);this.emit('stagger',{x:z.x,y:this.foot(z.lane)-150*this.scale})
  }
});
// The waves this has been beaten at, and what they are called
const endlessFeats=[[40,'overtime40'],[50,'half'],[60,'contract'],[80,'hours'],[100,'clocked']];
if(typeof module==='object')module.exports={shiftKey,shifts,directed,contracts};



;
// ../survival/finale.js

// Wave 30, Operation: Plug It. Three jobs under fire and one big button. This file is only the rules, and Run calls into it.
// Stages: 0 the ground opens, 1 the valves, 2 the power, 3 the last stand, 4 the button, 5 it is over.
const finaleWave=30,finRest=[3.6,2.4,2.4,0,0,0];
// Which lane, how far across their side, and which lanes its pipe feeds. The middle ones feed the drain itself.
const finValves=[[[0,.6,[0,1]],[3,.34,[2,3,4]],[6,.6,[5,6]]],[[0,.6,[0,1]],[2,.36,[2,3]],[4,.36,[3,4]],[6,.6,[5,6]]]];
// Which lane, and which lanes its lamp lights
const finBoxes=[[[1,[0,1],0],[3,[2,3,4],0],[5,[5,6],0]],[[1,[0,1],0],[2,[2],1],[4,[3,4],0],[5,[5,6],1]]];
const finPace={valve:3.5,trickle:4,dark:.85,stand:1.25,button:.9},finTurn=4.4,finFix=3,finPress=1,finDrive=23,finStallMost=10;
const finDuo=g=>(g.seats?.length||1)>1?1:0;
const finDrain=g=>({x:g.line+(g.W-g.line)*.6,y:g.foot(3)-g.row*.12,rx:Math.min(205*g.scale,(g.W-g.line)*.26),ry:g.row*1.28});
const finValveAt=(g,i)=>{const [lane,far]=finValves[finDuo(g)][i];return {lane,x:g.line+(g.W-g.line)*far,y:g.foot(lane)-47*g.scale}};
// The first and last lanes are half hidden behind the buttons, so nothing to press goes there
const finBoxAt=(g,i)=>({x:(finBoxes[finDuo(g)][i][2]?168:56)*g.scale,y:g.foot(finBoxes[finDuo(g)][i][0])});
const finButtonAt=(g,f=g.fin)=>({x:g.line*.45,y:g.foot(f.lane??3)});
// Geoffrey keeps to the road along the bottom, then turns up towards the drain
function finTruckAt(g,f=g.fin){
  const d=finDrain(g),park=d.x-d.rx-58*g.scale,low=g.foot(6)+20*g.scale,u=clamp(f.drive,0,1),along=clamp(u/.8,0,1),up=clamp((u-.8)/.2,0,1);
  return {x:-130*g.scale+(park+130*g.scale)*along,y:low+(g.foot(3)+24*g.scale-low)*up,up}
}
// Whatever the last ordinary waves were made of, shuffled
function finDeck(g){
  const deck=[];for(let k=0;k<3;k++)for(const p of Run.prototype.dealt.call(g,finaleWave-1)[0])if(!kinds[p.type].boss&&![TANK,BUILDER,MOLE,SCREAMER,BLOATER].includes(p.type))deck.push(p.type);
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  return deck.length?deck:[WALKER]
}
function finBegin(g,stage=1){
  if(stage<2)g.finTime=0;
  g.finHits=0;
  const n=finValves[finDuo(g)].length;
  g.fin={stage:0,t:0,goal:clamp(stage,1,3),valves:Array.from({length:n},()=>({turn:0,want:0,shut:false,wait:1+Math.random()})),boxes:Array(n).fill(0),drive:0,stall:0,stalled:0,arrived:false,throwAt:5,
    queen:null,dives:0,gag:0,press:0,lane:3,open:0,late:0,trickle:2,moles:0,deck:finDeck(g),at:0};
  if(stage>1)for(const v of g.fin.valves){v.turn=1;v.shut=true}if(stage>2)g.fin.boxes.fill(1);
  g.pending=[];g.total=1;g.emit('fin',{what:'open',stage})
}
function finStage(g,n){
  const f=g.fin;f.stage=n;f.t=f.trickle=0;f.said=false;
  if(n<=3&&n>g.finAt){g.finAt=n;g.emit('fin',{what:'saved',n})}
  if(n===2){g.digAt=0;f.trickle=1.4}
  if(n===3){
    const d=finDrain(g),z=g.makeZombie(3,MOTHER,d.x);z.hp=z.hpMax=Math.round(z.hpMax*1.35);z.sat=true;z.rise=.9;z.special=4;z.floor=Math.ceil(z.hpMax*2/3);f.queen=z;f.throwAt=6;f.trickle=2.6;g.enemies.push(z);g.emit('boss',{z})
  }
  if(n===4){const here=g.here??3;f.lane=finDuo(g)?3:here>3?1:5}
  g.emit('fin',{what:'stage',n})
}
// One more of them, out of a pipe, out of the drain or from the right as usual
function finSend(g,lane,from){
  const f=g.fin;if(g.enemies.length+g.pending.length>=g.room+4)return;
  const type=f.deck[f.at++%f.deck.length],n=g.enemies.length,d=finDrain(g),S=g.scale;
  if(from==='edge'){const z=g.makeZombie(lane,type,g.W+60*kinds[type].size*S+Math.random()*14);g.enemies.push(z)}
  else g.summon(type,lane,from==='pipe'?g.line+(g.W-g.line)*.86+Math.random()*30:d.x+(Math.random()*1.1-.55)*d.rx,.8);
  const z=g.enemies[n];g.total=1;
  // Dawdling on purpose is allowed. It just doesn't pay
  if(f.t>70)z.k={...z.k,cash:Math.max(1,Math.round(z.k.cash*.08))}
}
const finLane=()=>Math.floor(Math.random()*LANES);
// Runs before anything else moves
function finStep(g,dt){
  const f=g.fin,duo=finDuo(g),S=g.scale,crowd=duo?1.65:1,later=1+Math.min(.8,Math.max(0,f.t-35)/60);f.t+=dt;if(f.stage&&f.stage<5)g.finTime=(g.finTime||0)+dt;f.open=Math.min(1,f.open+dt/1.6);
  const every=(key,gap,fn)=>{if((f[key]-=dt*crowd*later)<=0){f[key]+=gap*(.8+Math.random()*.4);if(f[key]<0)f[key]=gap;fn()}};
  if(f.stage===0){if(f.t>=(f.brief?1.8:finRest[0]))finStage(g,f.goal);return}
  if(f.stage===1){
    f.valves.forEach((v,i)=>{
      const [, ,lanes]=finValves[duo][i];
      if(v.want>0&&!v.shut){const go=Math.min(v.want,dt/2.6);v.want-=go;v.turn=Math.min(1,v.turn+go);if(v.turn>.999){v.turn=1;v.shut=true;v.want=0;g.grace=Math.max(g.grace,g.time+.6);g.emit('fin',{what:'shut',i,left:f.valves.filter(v=>!v.shut).length})}}
      if(!v.shut&&(v.wait-=dt*later)<=0){v.wait=finPace.valve*(.8+Math.random()*.4);finSend(g,lanes[Math.floor(Math.random()*lanes.length)],lanes.includes(3)?'drain':'pipe')}
    });
    every('trickle',finPace.trickle,()=>finSend(g,finLane(),'edge'));
    if(f.valves.every(v=>v.shut)&&(f.rest=(f.rest||0)+dt)>finRest[1]){f.rest=0;finStage(g,2)}
    return
  }
  if(f.stage===2){
    const done=f.boxes.every(b=>b>=1);
    if(!done)every('trickle',finPace.dark,()=>Math.random()<.3?finSend(g,2+Math.floor(Math.random()*3),'drain'):finSend(g,finLane(),'edge'));
    if(!done&&(f.moles<1&&f.t>2||f.moles<2&&f.t>11||f.moles<3&&f.t>21)){f.moles++;const z=g.makeZombie(finLane(),MOLE,g.W-70);z.special=.1;z.rise=.3;g.enemies.push(z)}
    if(done&&(f.rest=(f.rest||0)+dt)>finRest[2]){f.rest=0;finStage(g,3)}
    return
  }
  if(f.stage===3){
    if(f.stall>0)f.stall=Math.max(0,f.stall-dt);
    else if(!f.arrived&&f.t>2){f.drive=Math.min(1,f.drive+dt/finDrive);if(f.drive>=1){f.arrived=true;g.emit('fin',{what:'parked'})}}
    const q=f.queen,alive=q&&q.hp>0&&g.enemies.includes(q);
    every('trickle',finPace.stand*(alive&&f.dives<2?1:.85),()=>finSend(g,finLane(),alive&&Math.random()<.75?'edge':Math.random()<.5?'drain':'edge'));
    // Bricks for the driver. They can be shot out of the air like any other
    if(!f.arrived&&f.t>3&&(f.throwAt-=dt*(duo?1.5:1))<=0){
      f.throwAt=3.6+Math.random()*1.4;const from=g.enemies.filter(z=>z.hp>0&&!z.k.boss&&!(z.rise>0)&&!(z.fade>0)&&z.x>g.line+160*S&&z.x<g.W-30),z=from[Math.floor(Math.random()*from.length)],a=z?g.pose(z):null,x0=a?a.hx:g.W+20,y0=a?a.hy-30*S:g.foot(finLane())-60*S;
      const to=finTruckAt(g,{drive:Math.min(1,f.drive+(f.stall?0:1.9/finDrive))});g.globs.push({truck:true,lane:6,x:x0,y:y0,x0,y0,x1:to.x,y1:to.y-34*S,t:0,time:1.9});g.emit('lob',{x:x0,y:y0})
    }
    if(!alive&&f.arrived){f.gag+=dt;if(f.gag>=(f.brief?2.6:5.2))finStage(g,4)}
    return
  }
  if(f.stage===4)return every('trickle',finPace.button,()=>finSend(g,finLane(),Math.random()<.5?'drain':'edge'));
  if(f.stage===5&&f.t>=2.8){g.fin=null;g.finAt=1;g.won=true;g.cleared()}
}
// Every gun needs about as long for a valve. What counts is the time between shots, reloading and all, not the damage.
function finHitValve(g,i,b){
  const v=g.fin.valves[i],a=g.arsenal[b.id];if(!v||v.shut)return;
  if(b.shell){if(b.shell.valve)return;b.shell.valve=true}
  v.want=Math.min(.42,v.want+((a.mag/a.rate+a.reload)/a.mag+(a.toast?.8:0))/finTurn);g.landed++;g.emit('fin',{what:'turn',i,x:b.x,y:b.y,k:v.turn})
}
// What is within reach for the F key, before any sandbag
function finJob(g){
  const f=g.fin,p=g.player,S=g.scale;if(!f||g.mode!=='fight')return null;
  if(f.stage===2)for(let i=0;i<f.boxes.length;i++){const b=finBoxAt(g,i);if(f.boxes[i]<1&&Math.abs(p.x-b.x-14*S)<96*S&&Math.abs(p.y-b.y)<g.row*.62)return {what:'box',i,k:f.boxes[i]}}
  if(f.stage===4){const b=finButtonAt(g);if(Math.abs(p.x-b.x)<74*S&&Math.abs(p.y-b.y)<g.row*.72)return {what:'button',k:f.press}}
  return null
}
function finWork(g,dt,job){
  const f=g.fin;
  if(job.what==='box'){
    const was=f.boxes[job.i];f.boxes[job.i]=Math.min(1,was+dt/finFix);if(Math.floor(was*8)!==Math.floor(f.boxes[job.i]*8))g.emit('fin',{what:'spark',i:job.i});
    if(f.boxes[job.i]>.999){f.boxes[job.i]=1;g.emit('fin',{what:'lit',i:job.i,left:f.boxes.filter(b=>b<1).length})}
  }else if((f.press+=dt/finPress)>=1&&f.stage===4){
    f.press=1;finStage(g,5);g.bullets=[];g.globs=[];g.pending=[];g.planks=[];g.marks=[];
    for(const z of g.enemies)if(z.hp>0){z.hp=0;g.emit('blasted',{z})}
    g.enemies=[]
  }
}
// She sits on the drain, and twice she goes under and comes up somewhere else with company
function finQueen(g,z,dt){
  const f=g.fin,S=g.scale;if(!f)return false;
  if(z.dive){
    const d=z.dive;d.t-=dt;const k=clamp(1-(d.t-.2)/(d.time-.2),0,1);z.x=d.x0+(d.x1-d.x0)*k;d.row=d.l0+(d.l1-d.l0)*k;z.lane=k<.5?d.l0:d.l1;z.fade=1;z.phase+=dt;
    if(d.t<=0){
      z.dive=null;z.under=false;z.fade=0;z.rise=.6;z.special=2.4;z.lane=d.l1;
      for(let i=0;i<(finDuo(g)?7:4);i++){const lane=clamp(z.lane+[-1,1,-2,2,0,-3,3][i],0,6);g.summon(i%2?SPRINTER:WALKER,lane,Math.min(g.W-40,z.x+(i%2?-30:40)*S+Math.random()*50*S),.7)}
      g.total=1;g.emit('fin',{what:'up',x:z.x,lane:z.lane,n:f.dives})
    }
    return true
  }
  if(z.floor&&z.hp<=z.floor){
    f.dives++;z.floor=f.dives===1?Math.ceil(z.hpMax/3):0;const lanes=[1,2,4,5].filter(l=>l!==z.lane),l1=lanes[Math.floor(Math.random()*lanes.length)];
    z.dive={t:2.3,time:2.3,x0:z.x,x1:g.line+(g.W-g.line)*(f.dives===1?.8:.52),l0:z.lane,l1,row:z.lane};z.fade=1;z.under=true;z.windup=0;g.emit('fin',{what:'down',x:z.x,lane:z.lane,n:f.dives});return true
  }
  if((z.special-=dt)<=0){
    z.special=f.dives>1?3.4:5.2;z.swing=1;for(const step of [-1,1]){const lane=clamp(z.lane+step,0,6);g.summon(CRAWLER,lane===z.lane?lane-step:lane,z.x-20)}g.total=1;g.emit('summon',{z})
  }
  z.phase+=dt*1.1;
  // For the last third she has had enough, and comes for the wall herself
  return f.dives<2
}
// A brick that reached the truck
function finBonk(g,b){
  const f=g.fin;if(!f||f.arrived)return;g.finHits++;const hold=Math.min(2.4,finStallMost-f.stalled);f.stalled+=hold;f.stall=Math.max(f.stall,hold);g.emit('fin',{what:'bonk',x:b.x,y:b.y,hold:hold>0})
}
// What the other player's screen needs
const finPack=f=>f&&[f.stage,tidy(f.t),f.valves.map(v=>tidy(v.turn)),f.boxes.map(tidy),Math.round(f.drive*1e4)/1e4,tidy(f.stall),f.arrived?1:0,tidy(f.gag),tidy(f.press),f.lane,f.dives,tidy(f.open),f.queen?.dive?[tidy(f.queen.dive.row),tidy(f.queen.x)]:0];
function finUnpack(g,a){
  if(!Array.isArray(a)){g.fin=null;return}
  const [stage,t,v,b,drive,stall,arrived,gag,press,lane,dives,open,dive]=a,f=g.fin||={};
  Object.assign(f,{stage,t,valves:v.map(turn=>({turn,shut:turn>=1})),boxes:b,drive,stall,arrived:!!arrived,gag,press,lane,dives,open,mound:dive||null})
}
if(typeof module==='object')module.exports={finBegin,finJob,finValveAt,finBoxAt,finButtonAt,finDrain,finTruckAt};



;
// ../survival/scenery.js

let c,dyeing=null;
const INK='#101926', PI=Math.PI, TAU=2*PI;
function paint(fill,stroke,width){
  if(dyeing){fill=fill&&dyed(fill);stroke=stroke&&dyed(stroke,width)}
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
const pathCache=new Map();
function path(d,fill,stroke=INK,width=3){
  let a=pathCache.get(d);
  if(!a){a=new Path2D(d);if(pathCache.size<1300)pathCache.set(d,a)}
  if(dyeing){fill=fill&&dyed(fill);stroke=stroke&&dyed(stroke,width)}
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



;
// ../survival/places.js

// The other locations. Each paints the same two layers as the graveyard: everything behind the
// action, and a strip of clutter along the bottom edge.
const placeOf=()=>game.outfit?.place||'graveyard';
const between=(rand,a,b)=>a+rand()*(b-a);
function patches(W,T,H,rand,list,n=150){
  for(let i=0;i<n;i++)local(rand()*W,T+rand()*(H-T),.3+rand()*1.3,0,()=>flat('M-32 4L-21 0L-22 -3L-6 -5L5 -9L18 -8L27 -4L21 -1L43 1L29 6L4 5L-4 9L-17 6Z',list[i%list.length]));
}
function lanes(W,T,R,a,b){for(let i=0;i<7;i++)rect(0,T+R*i,W,R,i%2?a:b)}
function trodden(L,T,R,rand,col){
  for(let i=0;i<7;i++){const y=T+(i+.5)*R;oval(L+1,y,44,R*.78,col);for(let j=0;j<14;j++)oval(L+(rand()>.5?1:-1)*(27+rand()*22),y+(rand()-.5)*R,rand()*6+2,rand()*2+1,col)}
}
function sideShade(W,T,H,col){
  for(let j=0;j<2;j++){const g=c.createLinearGradient(W*j,0,W*j+(j?-1:1)*W*.2,0);g.addColorStop(0,col+'55');g.addColorStop(1,col+'00');rect(0,T,W,H-T,g)}
}
function cloud(x,y,s,col){local(x,y,s,0,()=>flat('M-70 10Q-84 -8 -58 -12Q-54 -34 -28 -28Q-12 -50 14 -34Q36 -44 44 -22Q74 -24 72 2Q72 12 58 12H-60Z',col))}
function palm(x,y,s,lean,trunk='#5a3524',leaf='#1f5a48'){
  local(x,y,s,0,()=>{
    path('M-7 0Q'+(lean*.4-8)+' -60 '+(lean-4)+' -118L'+(lean+5)+' -118Q'+(lean*.5+6)+' -58 9 0Z',trunk,INK,3);
    for(let i=1;i<7;i++)line('M'+(lean*(i/7)**1.5-6)+' '+(-i*17)+'L'+(lean*(i/7)**1.5+7)+' '+(-i*17-3),'#8a5a3a',2);
    for(const [a,l] of [[-2.7,62],[-2.1,58],[-1.4,50],[-.7,58],[-.2,64],[.35,48],[-3.3,48]])local(lean,-118,1,a,()=>path('M0 -4Q'+l*.5+' -20 '+l+' 6Q'+l*.7+' 0 '+l*.6+' 8Q'+l*.45+' 0 '+l*.35+' 7Q'+l*.2+' 1 0 4Z',leaf,INK,2.4));
    dot(lean-5,-110,5,'#6b4028',INK,2);dot(lean+5,-109,5,'#7a4a2e',INK,2)
  })
}
function duckling(x,y,s,flip=false,body='#ffd93b'){
  local(x,y,s,0,()=>{
    if(flip)c.scale(-1,1);
    path('M-16 0Q-24 -8 -20 -13Q-13 -8 -6 -11Q12 -14 14 -4Q14 7 0 8Q-12 8 -16 0Z',body,INK,2.4);
    dot(11,-15,8,body,INK,2.4);path('M18 -17Q28 -17 26 -12L18 -11Z','#ff8c28',INK,1.8);dot(13,-17,1.7,INK);flat('M-8 -6Q0 -8 5 -3Q-2 2 -8 -2Z','#f0b41c')
  })
}
// ---------- Things worth shooting ----------
// On the menu and in thumbnails they are part of the picture. In a fight they are drawn live.
function boatArt(x,y,s,tilt=0){local(x,y,s,tilt,()=>{path('M-30 0H30L20 13H-22Z','#e9e2d0',INK,3);path('M-2 -3V-46L24 -6Z','#ff6f61',INK,2.6);path('M-6 -5V-38L-24 -6Z','#fff4d8',INK,2.6);line('M-27 4H26','#4fb4f2',2.6)})}
function mirrorBall(mx,my,mr,spin=0,lit=false){
  seg(mx,0,mx,my-mr,INK,4);halo(mx,my,mr*(lit?4.4:2.8),lit?'#fff0ffc0':'#e6d4ffa0');dot(mx,my,mr,'#b9c4e6',INK,4);
  c.save();c.beginPath();c.arc(mx,my,mr-2,0,TAU);c.clip();
  const turn=Math.floor(spin),slide=(spin-turn)*.24;
  for(let a=-7;a<7;a++)for(let b=-6;b<7;b++)rect(mx+Math.sin(a*.24+slide)*mr*1.02,my+Math.sin(b*.24)*mr*1.02,mr*.2,mr*.2,['#f4f7ff','#9fb2e0','#ff9ad0','#8fe8ff','#7d8ec4'][(((a-turn)*3+b*5)%5+5)%5],'#4a5688',1.2);
  c.restore();flat('M'+(mx-mr*.6).toFixed(1)+' '+(my-mr*.5).toFixed(1)+'q'+(mr*.3).toFixed(1)+' -'+(mr*.3).toFixed(1)+' '+(mr*.6).toFixed(1)+' -'+(mr*.2).toFixed(1)+'l-'+(mr*.1).toFixed(1)+' '+(mr*.1).toFixed(1)+'q-'+(mr*.3).toFixed(1)+' -'+(mr*.02).toFixed(1)+' -'+(mr*.4).toFixed(1)+' '+(mr*.2).toFixed(1)+'z','#ffffffb0')
}
function flagArt(x,y,s,wave=0,down=0){
  local(x,y,s,0,()=>{
    seg(0,0,0,-118,INK,7);seg(0,0,0,-118,'#cfd6cc',3);if(down>=1)return;
    local(0,down*112,1,wave+down*.5,()=>{path('M2 -116Q22 -124 38 -114Q50 -107 62 -113L60 -84Q46 -78 34 -86Q18 -95 2 -87Z','#6b8f3f',INK,3);dot(30,-101,8,'#f2ead0',INK,2);dot(27,-102,1.8,INK);dot(33,-102,1.8,INK)})
  })
}
function chandelier(x,s,drop=0,swing=0){
  local(x,0,s,swing,()=>{
    seg(0,0,0,34+(drop?-24:0),INK,4);if(drop)c.translate(0,drop);
    path('M-46 40Q0 66 46 40L36 58Q0 78 -36 58Z','#e0b64f',INK,3.4);
    for(let i=-3;i<4;i++){const y=38-Math.abs(i);rect(i*14-3,y-14,6,14,'#fff8e6',INK,1.8);path('M'+(i*14)+' '+(y-24)+'q5 7 0 10q-5 -3 0 -10Z','#ffb93f',null);halo(i*14,y-18,20,'#ffd98a90')}
    for(let i=-3;i<4;i++)path('M'+(i*12)+' 62l4 9l-4 7l-4 -7Z','#dff3ff',INK,1.4)
  })
}
let sceneAt=-99,scenePlace='';const nudged=[];
// During a fight: whatever is left of the target, and what happens once it is done.
function sightArt(g,dt){
  const place=placeOf(),W=g.W,T=g.top,list=sights[place],since=g.seen?(scenePlace===place?g.time-sceneAt:99):-1,t=g.time;
  for(let i=0;i<4;i++)nudged[i]=Math.max(0,(nudged[i]||0)-dt);
  const [u,v,r]=list[0],x=W*u,y=T*v,shake=i=>nudged[i]>0?Math.sin(nudged[i]*60)*nudged[i]*.5:0;
  if(place==='graveyard'){
    const n=g.sight[0]||0,red=since>=0&&since<30?Math.min(1,since*2,(30-since)*.7):n/list[0][3]*.45;
    if(red>0){c.save();c.globalAlpha=red;halo(x,y,T*.85,'#ff3a2a80');dot(x,y,T*.27,'#e2402e');dot(x-T*.03,y-T*.03,T*.23,'#ff6a4a');for(const [a,b,k] of [[.46,-.37,.16],[-.55,.23,.18],[.57,-.07,.09],[-.33,.4,.08],[.01,-.71,.08]])dot(x+a*T*.27,y+b*T*.27,k*T*.27,'#b92a24');c.restore()}
  }
  if(place==='beach'){const sink=since<0?0:Math.min(1,since/2.2);if(sink<1){c.save();c.beginPath();c.rect(0,0,W,T*.83);c.clip();boatArt(x+Math.sin(t*.5)*6,T*.75+Math.sin(t*1.7)*1.6+sink*T*.36,T/170,Math.sin(t*1.3)*.05+shake(0)+sink*.9);c.restore()}}
  if(place==='disco')mirrorBall(x,y,T*.25,t*(since>=0&&since<6?9:.7),since>=0&&since<6);
  if(place==='camp')flagArt(x,T+4,T/145,Math.sin(t*2)*.03+shake(0),since<0?0:Math.min(1,since*1.4));
  if(place==='ball')list.forEach(([u],i)=>{const n=g.sight[i]||0,gone=since>=0||n>=list[i][3],fall=gone?(fallen2[i]??9):0;if(gone&&fall<9){fallen2[i]=fall+dt;if(fall<.42)chandelier(W*u,T/150,30+fall*fall*3200,0);return}if(!gone){fallen2[i]=0;chandelier(W*u,T/150,0,Math.sin(t*1.1+i)*.02+shake(i))}});
  if(place==='pond')list.forEach(([u,v],i)=>{const off=since>=0?since:-1;if(off>3)return;const n=g.sight[i]||0;if(n&&off<0){oval(W*u,T*v+4,13,3,null,'#dff6ff',2);return}duckling(W*u+(off>0?off*150*(i%2?1:-.6):Math.sin(t*.6+i*2)*5),T*v-(off>0?off*off*70:Math.sin(t*2+i))+shake(i)*20,T/170*[1,.8,1.1,.75][i],i%2===1)});
  drawDrain(g,dt)
}
const fallen2=[];
// Colour over the whole field while one of them is going off
function sceneTint(g){
  if(!g.seen||scenePlace!==placeOf())return;
  const since=g.time-sceneAt,W=g.W,H=g.H;
  if(scenePlace==='graveyard'&&since<30){c.save();c.globalAlpha=Math.min(1,since,(30-since)*.5)*.2;rect(0,0,W,H,'#a3101c');c.restore()}
  if(scenePlace==='disco'&&since<6){c.save();c.globalAlpha=.13;rect(0,0,W,H,['#ff4fa0','#4fd6ff','#ffe14d','#8dff6a'][Math.floor(since*1.6)%4]);c.restore()}
  if(scenePlace==='beach'&&since<1.5){
    const x=g.line+(W+260-g.line)*(since/1.5);c.save();c.globalAlpha=Math.min(.85,(1.5-since)*2);
    const crest=()=>{for(let i=0;i<=40;i++){const px=x+Math.sin(i*.55+since*8)*20+Math.sin(i*.21-since*5)*16,py=g.top-10+(H-g.top+30)*i/40;i?c.lineTo(px,py):c.moveTo(px,py)}};
    c.beginPath();crest();c.lineTo(x-280,H+20);c.lineTo(x-280,g.top-10);c.closePath();const f=c.createLinearGradient(x-280,0,x,0);f.addColorStop(0,'#3f9fc000');f.addColorStop(1,'#59c6d8');paint(f);
    c.beginPath();crest();paint(null,'#f4fdff',11);c.restore()
  }
}
// A glow that fades to its own colour, for bright skies.
function halo(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,g)}
const placePainters={
  beach:{
    back(W,H,L,T,B,R,rand){
      rect(0,0,W,T+4,grad(0,T,['#4a2f7a','#b0508f','#ff8a5c','#ffd27a']));
      const sx=W*.69,sy=T*.58;halo(sx,sy,T*.95,'#ffe28aa0');dot(sx,sy,T*.23,'#ffe9a8');
      for(let i=0;i<7;i++)cloud(rand()*W,T*(.12+rand()*.3),.5+rand()*.7,'#ffb7a04d');
      rect(0,T*.66,W,T*.36,grad(T*.66,T,['#c95f86','#3f8fb0','#59c6c4']));
      for(let i=0;i<90;i++){const y=T*(.68+rand()*.3);rect(rand()*W,y,8+rand()*34,1.6,i%3?'#ffe9b24d':'#ffffff55',null,1,1)}
      for(let i=0;i<7;i++)rect(sx-T*.2+rand()*T*.3,T*(.68+i*.04),20+rand()*50,2.4,'#fff1b8b0',null,1,1);
      // Boat, huts, umbrellas and palms along the shore
      if(L<0)boatArt(W*.44,T*.75,T/170);
      ['#ff6f61','#4fb4f2','#ffcc41','#8fdc6a','#c58bff'].forEach((col,i)=>local(W*(.045+i*.052),T+2,T/165,0,()=>{
        rect(-22,-50,44,50,col,INK,3);for(let k=-14;k<20;k+=9)seg(k,-48,k,-2,'#ffffff66',3);path('M-28 -48L0 -76L28 -48Z','#fff4d8',INK,3);rect(-9,-34,18,34,'#ffffffb0',INK,2)
      }));
      palm(W*.335,T+4,T/150,22);palm(W*.37,T+6,T/190,-18);palm(W*.89,T+4,T/145,-26);palm(W*.965,T+6,T/170,20);
      [[.55,'#ff5b7f'],[.605,'#4fb4f2'],[.82,'#ffcc41']].forEach(([x,col])=>local(W*x,T+4,T/170,.1,()=>{seg(0,0,0,-60,INK,6);seg(0,0,0,-60,'#f4ead2',3);path('M-36 -46Q-30 -78 0 -78Q30 -78 36 -46Q24 -54 12 -46Q0 -54 -12 -46Q-24 -54 -36 -46Z',col,INK,3);flat('M-12 -47Q-10 -72 0 -77Q10 -72 12 -47Q0 -54 -12 -47Z','#fff4d8')}));
      rect(0,T-2,W,H-T+4,grad(T,H,['#e8cf96','#f0d79c','#ecce8e','#dfb878','#c79a62']));
      lanes(W,T,R,'#b98a4c17','#fff3c41f');patches(W,T,H,rand,['#c9984f22','#fff2c633','#d8a96030']);
      for(let i=0;i<70;i++){const x=rand()*W,y=T+rand()*(H-T);line('M'+x+' '+y+'q12 -5 24 0t24 0','#c0924f55',2)}
      for(let i=0;i<900;i++)rect(rand()*W,T+rand()*(H-T),1.5+rand()*3,1.4,i%2?'#b5823f55':'#fff6d680',null,1,1);
      for(let i=0;i<26;i++){
        const x=rand()*W,y=T+16+rand()*(B-T),k=i%4;if(Math.abs(x-L)<70)continue;
        if(k===0)star(x,y,7,'#ff8a5c','#a34a30');
        else if(k===1)local(x,y,.8,rand()*3,()=>{path('M-8 4Q-10 -8 0 -9Q10 -8 8 4L0 7Z','#ffd9d0','#a8705f',1.8);line('M0 6V-7M-3 5L-6 -5M3 5L6 -5','#d59a8c',1.2)});
        else pebble(x,y,.6+rand()*.3)
      }
      for(const [x,y,col,a] of [[.1,.3,'#ff6f61',-.2],[.27,.72,'#4fb4f2',.15],[.62,.24,'#8fdc6a',.1],[.88,.62,'#c58bff',-.12]])local(W*x,T+(B-T)*y,1,a,()=>{c.globalAlpha=.55;rect(-44,-13,88,26,col,'#7a5a3a',1.5,3);for(let k=-30;k<40;k+=20)rect(k,-13,8,26,'#fff8e0');c.globalAlpha=1});
      rect(0,T-3,W,9,'#fffdf0cc',null,1,4);for(let x=0;x<W;x+=26)oval(x+rand()*9,T+6,17,4,'#fffdf0b0');
      trodden(L,T,R,rand,'#a3763f40');sideShade(W,T,H,'#8a4a2a')
    },
    front(W,H,rand){
      for(let x=-20;x<W+60;x+=70+rand()*50)oval(x,H+6,90+rand()*40,34+rand()*16,'#c08f55',INK,3);
      for(let x=0;x<W;x+=34+rand()*46)turf(x,H-16-rand()*14,1.2+rand()*.9,'#3f6b3f','#9fc35a');
      local(74,H-34,1.25,-.1,()=>{path('M-22 -30H22L16 14H-16Z','#ff5b7f',INK,3.4);oval(0,-30,22,6,'#ffd0dc',INK,3);path('M-22 -30Q0 -64 22 -30',null,INK,4);seg(30,12,44,-34,INK,7);seg(30,12,44,-34,'#ffcc41',3.6)});
      local(W-92,H-30,1.2,0,()=>{path('M-46 12L-30 -34L36 -10L30 14',null,INK,8);path('M-30 -34L36 -10L20 4L-36 -16Z','#4fb4f2',INK,3);line('M-10 -27L0 -4M10 -20L14 0','#fff4d8',6)})
    }
  },
  disco:{
    back(W,H,L,T,B,R,rand){
      rect(0,0,W,T+4,grad(0,T,['#170b33','#3a1766','#6a2a92','#8d3f9f']));
      for(let i=0;i<9;i++){const x=W*(i+.5)/9,g=c.createLinearGradient(x,0,x+(i%2?120:-120),T);const col=['#ff4fa0','#4fd6ff','#ffe14d','#8dff6a'][i%4];g.addColorStop(0,col+'88');g.addColorStop(1,col+'00');c.beginPath();c.moveTo(x-8,0);c.lineTo(x+8,0);c.lineTo(x+(i%2?190:-70),T);c.lineTo(x+(i%2?70:-190),T);paint(g)}
      for(let i=0;i<120;i++)dot(rand()*W,rand()*T,1+rand()*2.4,['#ffffffa0','#ff9ad0a0','#9fe8ffa0'][i%3]);
      if(L<0)mirrorBall(W*.69,T*.42,T*.25);
      for(const x of [.06,.13,.86,.94])local(W*x,T+4,T/150,0,()=>{rect(-27,-104,54,104,'#22182f',INK,4,4);for(const [y,r] of [[-76,17],[-32,22]]){dot(0,y,r,'#4b3c63',INK,3);dot(0,y,r*.55,'#17101f',INK,2);dot(-r*.2,y-r*.2,r*.16,'#b9a6d8')}});
      local(W*.29,T+4,T/150,0,()=>{path('M-84 0L-74 -46H74L84 0Z','#4a2a78',INK,4);for(let i=0;i<9;i++)rect(-66+i*15,-34,10,24,['#ff4fa0','#4fd6ff','#ffe14d'][i%3],INK,1.6,2);rect(-80,-54,160,12,'#22182f',INK,3,3);dot(-40,-60,15,'#17101f',INK,3);dot(-40,-60,4,'#ff4fa0');dot(40,-60,15,'#17101f',INK,3);dot(40,-60,4,'#4fd6ff')});
      label('DEAD DISCO',W*(L>0?.29:.53),T*.3,T*.2,'#ff8ad2','#3a0f52',9);
      rect(0,T-2,W,H-T+4,'#2c1a4a');
      const cw=R*1.12,cols=['#8c3f8f','#3f5fa8','#a8603f','#3f8f7a','#6a4fb0','#a83f66'];
      for(let i=0;i<8;i++)for(let j=-1;j<W/cw+1;j++){
        const x=j*cw+(i%2)*0,y=T+i*R,col=cols[(i*2+j*3+18)%6],lit=rand()<.2;
        rect(x+2,y+2,cw-4,R-4,col,'#1c1033',2.4,6);rect(x+7,y+6,cw-14,R*.24,lit?'#ffffff52':'#ffffff1f',null,1,4);if(lit)halo(x+cw/2,y+R/2,cw*.8,'#ffffff30')
      }
      rect(0,T,W,H-T,'#1a0f3040');
      for(let x=10;x<W;x+=38){dot(x,T+1,7,['#ffe14d','#ff4fa0','#4fd6ff'][Math.round(x/38)%3],INK,2.6);halo(x,T+1,22,'#fff3a855')}
      trodden(L,T,R,rand,'#120a2466');sideShade(W,T,H,'#0d0620')
    },
    front(W,H,rand){
      for(let x=-10;x<W+50;x+=44+rand()*34){const h=30+rand()*34;local(x,H+8,1,0,()=>{dot(0,-h-13,15,'#120a24');rect(-19,-h,38,h+10,'#120a24',null,0,12);if(rand()<.35){seg(-14,-h+6,-26,-h-34,'#120a24',9);seg(14,-h+6,25,-h-30,'#120a24',9)}})}
      for(const x of [58,W-62])local(x,H-6,1.15,0,()=>{rect(-34,-88,68,96,'#22182f',INK,4,5);dot(0,-56,20,'#4b3c63',INK,3);dot(0,-56,10,'#17101f');dot(0,-16,13,'#4b3c63',INK,3)})
    }
  },
  camp:{
    back(W,H,L,T,B,R,rand){
      rect(0,0,W,T+4,grad(0,T,['#2b3a4f','#5f6f74','#b59a76','#e6bd84']));
      const mx=W*.69,my=T*.42;halo(mx,my,T*.7,'#ffe9b980');dot(mx,my,T*.17,'#fff0c9');
      for(let j=0;j<2;j++){c.beginPath();c.moveTo(0,T+4);for(let x=0;x<=W;x+=40)c.lineTo(x,T*(.62+j*.12)-Math.sin(x*.006+j*2)*T*.12-Math.sin(x*.017+j)*T*.04);c.lineTo(W,T+4);paint(j?'#4a5a48':'#71776a')}
      for(let x=-20;x<W+60;x+=16+rand()*34)pine(x,T+5,(.3+rand()*.4)*T/155,'#33453a');
      for(const [x,s,col] of [[.09,1,'#7f8a55'],[.21,.86,'#6f7a4a'],[.83,1,'#7f8a55'],[.94,.9,'#8b9560']])local(W*x,T+4,s*T/140,0,()=>{path('M-62 0L-6 -72L8 -72L62 0Z',col,INK,4);flat('M-54 -3L-6 -68L-14 -3Z','#ffffff22');path('M-15 0L1 -50L17 0Z','#2f3626',INK,3);line('M1 -72V-84',INK,3)});
      local(W*.325,T+6,T/140,0,()=>{for(const s of [-1,1])seg(20*s,0,13*s,-74,INK,8);for(const s of [-1,1])seg(20*s,0,13*s,-74,'#8a6237',4);line('M-18 -18L16 -46M18 -18L-16 -46','#5a3d22',4);rect(-25,-104,50,32,'#8a6237',INK,3.4,2);rect(-19,-98,38,14,'#2b3528',INK,2);path('M-32 -103L0 -126L32 -103Z','#5e6b3f',INK,3.4);{const g=c.createLinearGradient(22,0,250,0);g.addColorStop(0,'#fff3b54a');g.addColorStop(1,'#fff3b500');path('M22 -96L250 -150L250 -96L22 -88Z',g,null)}});
      if(L<0)flagArt(W*.56,T+4,T/145);
      rect(0,T-2,W,H-T+4,grad(T,H,['#8a8655','#9a9360','#8d8453','#7d7348','#655c3c']));
      lanes(W,T,R,'#3b36201c','#fff0b010');patches(W,T,H,rand,['#4d462a2a','#c9bd8026','#5b6b3a30']);
      for(let i=0;i<900;i++)rect(rand()*W,T+rand()*(H-T),1.5+rand()*4,1.6,i%2?'#4a432a55':'#cdbf8855',null,1,1);
      for(const y0 of [.22,.58,.83])for(const dy of [0,26]){const y=T+(B-T)*y0+dy;for(let x=-10;x<W;x+=17)rect(x,y+Math.sin(x*.006+y0*9)*16,10,6,'#4d462a55',null,1,2)}
      for(let i=0;i<60;i++)i%3?turf(rand()*W,T+12+rand()*(H-T),.4+rand()*.5,'#4f5b31','#a9b26a'):pebble(rand()*W,T+12+rand()*(H-T),.6+rand()*.4);
      for(let x=-6;x<W;x+=74){seg(x,T+4,x,T-40,INK,8);seg(x,T+3,x,T-39,'#8a6237',4.4)}
      for(const y of [T-34,T-14]){line('M0 '+y+'H'+W,'#2b2f33',2.6);for(let x=8;x<W;x+=21)line('M'+(x-4)+' '+(y-5)+'L'+(x+4)+' '+(y+5)+'M'+(x+4)+' '+(y-5)+'L'+(x-4)+' '+(y+5),'#3c4348',1.8)}
      trodden(L,T,R,rand,'#4a3d2450');sideShade(W,T,H,'#2f2a18')
    },
    front(W,H,rand){
      for(let x=-20;x<W+60;x+=60+rand()*50)shrub(x,H+10,.8+rand()*.5,'#26301f','#38452a','#53633a');
      local(70,H-16,1.15,0,()=>{rect(-44,-52,88,60,'#6b7a45',INK,4,3);line('M-44 -32H44M-20 -52V8M20 -52V8','#4d5a30',3);star(0,-12,13,'#f2ead0',INK)});
      local(W-84,H-14,1.15,0,()=>{rect(-30,-60,42,66,'#6b7a45',INK,4,5);line('M-22 -50L4 -6M4 -50L-22 -6','#4d5a30',4);rect(-22,-70,14,12,'#8b9560',INK,3,2);rect(18,-34,40,40,'#8a6237',INK,4,2);line('M18 -14H58M38 -34V6','#5a3d22',3)})
    }
  },
  ball:{
    back(W,H,L,T,B,R,rand){
      rect(0,0,W,T+4,grad(0,T,['#3c0f22','#6b1a33','#8a2a42']));
      for(let x=0;x<W;x+=52)for(let y=14;y<T;y+=40)local(x+(Math.floor(y/40)%2)*26,y,.8,0,()=>flat('M0 -13Q7 -5 13 0Q7 5 0 13Q-7 5 -13 0Q-7 -5 0 -13Z','#ffffff0d'));
      for(let i=0;i<9;i++){const x=W*(i+.5)/9;if(i%2===0)local(x,T+2,T/150,0,()=>{path('M-34 0V-84Q-34 -118 0 -118Q34 -118 34 -84V0Z','#20264d','#c9a24a',6);dot(12,-78,12,'#fff6d8');halo(12,-78,46,'#fff6d870');line('M0 -116V0M-32 -56H32','#c9a24a',3.4);path('M-46 -122Q-20 -110 -34 -40L-44 0H-54V-122ZM46 -122Q20 -110 34 -40L44 0H54V-122Z','#b0243f',INK,3)});
        else local(x,T+2,T/150,0,()=>{rect(-13,-126,26,126,'#f3e6cc',INK,3.4);for(let k=-7;k<10;k+=6)seg(k,-118,k,-10,'#cdb98f',2);rect(-20,-134,40,12,'#e0b64f',INK,3,2);rect(-20,-12,40,13,'#e0b64f',INK,3,2)})}
      if(L<0)for(const x of [.29,.71])chandelier(W*x,T/150);
      rect(0,T-2,W,H-T+4,'#d9c7a4');
      const cw=R*1.15;for(let i=0;i<8;i++)for(let j=-1;j<W/cw+1;j++){const dark=(i+j)%2===0;rect(j*cw,T+i*R,cw,R,dark?'#8f6a5c':'#d3bd97');line('M'+(j*cw+10+rand()*20)+' '+(T+i*R+8+rand()*R*.5)+'q14 8 28 2t20 9',dark?'#a98474':'#e6d6b6',1.8)}
      for(let i=1;i<8;i++)seg(0,T+i*R,W,T+i*R,'#5a3d3440',2);for(let j=0;j<W/cw;j++)seg(j*cw,T,j*cw,H,'#5a3d3440',2);
      rect(0,T,W,H-T,grad(T,H,['#2a0f1a55','#2a0f1a18','#2a0f1a30']));
      for(const x of [.2,.5,.8])oval(W*x,T+(B-T)*.5,W*.14,(B-T)*.3,'#fff3cf14');
      for(let x=30;x<W+90;x+=112){if(x<W)local(x,T+4,1,0,()=>{rect(-4,-44,8,44,'#e0b64f',INK,2.8);dot(0,-49,8,'#f3cf6a',INK,2.8);oval(0,1,14,5,'#c79a35',INK,2.6)});c.beginPath();c.moveTo(x,T-40);c.quadraticCurveTo(x+56,T-8,x+112,T-40);paint(null,INK,11);paint(null,'#c4304c',6.5)}
      trodden(L,T,R,rand,'#4a2f2a40');sideShade(W,T,H,'#1c0810')
    },
    front(W,H,rand){
      rect(0,H-26,W,30,grad(H-26,H,['#1c081000','#1c0810c0']));
      for(const [x,s] of [[84,1.1],[W*.3,.8],[W*.7,.8],[W-88,1.1]])local(x,H+18,s,0,()=>{path('M-62 -34Q0 -48 62 -34L72 20H-72Z','#fffaf0',INK,4);line('M-40 -34Q-34 -8 -44 18M-12 -38V18M20 -38Q26 -10 18 18M46 -34L54 14','#d6cbb8',3);oval(0,-36,62,11,'#fffdf6',INK,3.4);rect(-5,-70,10,32,'#fff3cf',INK,2.8);path('M0 -88q8 10 0 17q-8 -6 0 -17Z','#ffb93f',INK,2);halo(0,-78,44,'#ffd98a80');dot(-26,-46,8,'#d9304c',INK,2.6);dot(-15,-50,7,'#ef4d64',INK,2.6);path('M24 -42L28 -62H42L46 -42Q35 -36 24 -42Z','#dff3ffb0',INK,2.4)})
    }
  },
  pond:{
    back(W,H,L,T,B,R,rand){
      rect(0,0,W,T+4,grad(0,T,['#4fa8e0','#8fd0ee','#d6f1f2']));
      const mx=W*.69,my=T*.34;halo(mx,my,T*.6,'#fff6c0b0');dot(mx,my,T*.15,'#fff0a0');
      for(let i=0;i<8;i++)cloud(W*(i+.4)/8+rand()*40,T*(.14+rand()*.3),.5+rand()*.6,'#ffffffc8');
      for(let j=0;j<3;j++){c.beginPath();c.moveTo(0,T+4);for(let x=0;x<=W;x+=36)c.lineTo(x,T*(.56+j*.13)-Math.sin(x*.0045+j*2.1)*T*.1);c.lineTo(W,T+4);paint(['#9ccf8a','#7dbb6a','#5fa455'][j])}
      local(W*.2,T*.93,T/150,0,()=>{rect(-40,-48,80,50,'#c8443a',INK,4);path('M-50 -46L-26 -80H26L50 -46Z','#7a3a32',INK,4);rect(-15,-32,30,34,'#f3e6cc',INK,3);line('M-15 -32L15 2M15 -32L-15 2','#c8443a',3);rect(-8,-68,16,14,'#f3e6cc',INK,2.6);rect(50,-66,22,68,'#cfd8dc',INK,4,3);path('M48 -66Q61 -90 74 -66Z','#9fb0b8',INK,3.6)});
      const px=L<0?.52:.675;oval(W*px,T*.93,W*.15,T*.12,'#4a93b8','#3a7a5a',4);oval(W*px,T*.92,W*.135,T*.09,'#7cc6dc');
      if(L<0)for(const [x,f,s] of [[.45,0,1],[.5,1,.8],[.56,0,1.1],[.6,1,.7]])duckling(W*x,T*.92,s*T/170,!!f);
      for(let x=-20;x<W+60;x+=60+rand()*90)if(Math.abs(x-W*px)>W*.17)shrub(x,T-2,.6+rand()*.5,'#3f7a45','#549a50','#83c462');
      rect(0,T-2,W,H-T+4,grad(T,H,['#6cb854','#86cc5e','#7fc558','#6db64f','#549a45']));
      lanes(W,T,R,'#2f6b3514','#f4ff9a14');patches(W,T,H,rand,['#3f8a3f22','#d8f07a2a']);
      for(let i=0;i<1000;i++)rect(rand()*W,T+rand()*(H-T),1.5+rand()*5,1.6,i%2?'#3f8a3f45':'#e4f58a55',null,1,1);
      for(const [x,y,s] of [[.12,.42,1],[.3,.84,.8],[.6,.3,1.1],[.78,.72,1.2],[.92,.2,.8]])local(W*x,T+(B-T)*y,s,0,()=>{oval(0,0,58,15,'#4a93b890','#3f7a4a',2.4);oval(-4,-2,46,9,'#9fdcec80');oval(24,1,10,4,'#5fa455','#2f6b35',1.6)});
      for(let i=0;i<90;i++){const x=rand()*W,y=T+10+rand()*(H-T);if(i%3)turf(x,y,.45+rand()*.5,'#3f8a3f','#b6e06a');else{const col=['#fff','#ffe14d','#ff9ad0'][i%9/3];for(let a=0;a<TAU;a+=PI/2.5)dot(x+Math.sin(a)*3,y+Math.cos(a)*3,2.1,col);dot(x,y,1.8,'#ffb93f')}}
      for(let x=-10;x<W;x+=96){rect(x-6,T-46,12,52,'#b98550',INK,3,2)}
      for(const y of [T-38,T-18])rect(-5,y,W+10,9,'#cf9a62',INK,3,2);
      trodden(L,T,R,rand,'#6b4f2f45');sideShade(W,T,H,'#1f5a35')
    },
    front(W,H,rand){
      for(let x=-10;x<W+40;x+=46+rand()*40)shrub(x,H+14,.8+rand()*.5,'#2f6b35','#3f8a3f','#6db64f');
      for(const x0 of [0,W-230])for(let i=0;i<12;i++){const x=x0+i*20+rand()*9,h=54+rand()*46;seg(x,H,x+(rand()-.5)*12,H-h,'#2f6b35',4.4);if(i%2)local(x,H-h,1,0,()=>rect(-4.5,-22,9,24,'#8a5a32',INK,2.2,4.5))}
      duckling(W*.27,H-20,1.7);duckling(W*.33,H-14,1.1);duckling(W*.71,H-18,1.5,true)
    }
  },
  // Nobody was meant to see this one yet.
  glitch:{
    back(W,H,L,T,B,R,rand){
      const u=Math.min(1.5,T/150),note=(x,y,a,lines,col='#ffe37a')=>local(x,y,u,a,()=>{const w=Math.max(...lines.map(s=>s.length))*6.6+16,h=lines.length*15+13;rect(-w/2,-h/2,w,h,col,INK,2.4,1);rect(-14,-h/2-5,28,9,'#dfe6ee90');lines.forEach((s,i)=>label(s,0,-h/2+14+i*15,13,'#33281a',null))});
      rect(0,0,W,T+4,grad(0,T,['#5f7288','#8ea1b5','#c3ced9']));
      for(let x=0;x<W;x+=T*.2)seg(x,0,x,T,'#ffffff26',1.2);for(let y=0;y<T;y+=T*.2)seg(0,y,W,y,'#ffffff26',1.2);
      // The sun, as a placeholder
      const sx=W*.69,sy=T*.42,sr=T*.24;checks(sx-sr,sy-sr,sr*2,sr*2,4);rect(sx-sr,sy-sr,sr*2,sr*2,null,INK,3.4);label('SUN.PNG',sx,sy+sr+11*u,14*u,'#fff',INK,3);
      for(const [x,y,s] of [[.22,.3,.8],[.86,.24,.9]]){local(W*x,T*y,s*u,0,()=>{c.save();c.setLineDash([6,5]);path('M-70 10Q-84 -8 -58 -12Q-54 -34 -28 -28Q-12 -50 14 -34Q36 -44 44 -22Q74 -24 72 2Q72 12 58 12H-60Z','#ffffff40','#33445a',2.4);c.restore();label('cloud?',0,-6,14,'#33445a',null)})}
      // One finished tree, one that is only lines, and some boxes standing in for the rest
      if(typeof tree==='function')tree(W*.05,T+10,.55*u,0,'#33465a');
      const wire=(x,s)=>local(x,T,s*u,0,()=>{for(const d of ['M-9 0L-6 -46H6L9 0Z','M-40 -40L0 -112L40 -40Z','M-30 -72L0 -134L30 -72Z'])path(d,null,'#1f3a5a',2.2);line('M-40 -40L30 -72M40 -40L-30 -72M0 -40V-134','#1f3a5a66',1.3)});wire(W*.33,.8);wire(W*.955,1);
      for(const [x,w,h,s] of [[.44,46,74,'HOUSE'],[.53,34,46,'HOUSE 2'],[.8,58,58,'BARN'],[.885,30,86,'???']]){rect(W*x,T-h*u,w*u,h*u,'#a9b6c4',INK,3);flat('M'+W*x+' '+(T-h*u)+'h'+w*u*.3+'v'+h*u+'h-'+w*u*.3+'Z','#8a98a8');label(s,W*x+w*u/2,T-h*u*.5,11*u,'#24344a',null)}
      note(W*.145,T*.62,-.07,['TODO: draw sky']);note(W*.6,T*.8,.05,['ask Geoffrey','about this']);
      // Ground: real grass that gives up halfway across
      rect(0,T-2,W,H-T+4,'#8b9cad');
      const cell=R*.72;for(let y=T,j=0;y<H;y+=cell,j++)for(let x=0,i=0;x<W;x+=cell,i++)if((i+j)%2)rect(x,y,cell+.5,cell+.5,'#ffffff14');
      for(let y=T;y<H;y+=cell)seg(0,y,W,y,'#ffffff30',1.3);for(let x=0;x<W;x+=cell)seg(x,T,x,H,'#ffffff30',1.3);
      const stop=x=>.36-.09*Math.sin(x*3.1)+.05*Math.sin(x*11);
      c.beginPath();c.moveTo(0,T-2);for(let i=0;i<=16;i++){const y=T+(H-T)*i/16;c.lineTo(W*stop(i*.4)+(i%2?16:-12),y)}c.lineTo(0,H);c.closePath();paint('#63a857',null);c.save();c.clip();patches(W*.5,T,H,rand,['#3f8a3f40','#a5dc6a33'],90);for(let i=0;i<220;i++)rect(rand()*W*.5,T+rand()*(H-T),2+rand()*5,1.8,i%2?'#3f8a3f70':'#cdf08a70',null,1,1);c.restore();
      // Places where a picture failed to turn up
      for(const [x,y,w,h] of [[.52,.1,3,1],[.74,.46,2,2],[.9,.7,3,2],[.56,.8,2,1],[.08,.62,2,1]])checks(W*x,T+(B-T)*y,cell*w*.8,cell*h*.8,w*2);
      local(W*.68,T+(B-T)*.72,u,0,()=>{rect(-34,-30,68,34,'#c08a4e',INK,3,2);line('M-34 -14H34','#8a5a32',2.4);label('DUCKS x30',0,-21,11,'#3a2616',null);label('DO NOT OPEN',0,-5,9.5,'#a3222c',null)});
      note(W*.455,T+(B-T)*.36,.06,['zombies go','this way <--']);note(W*.79,T+(B-T)*.22,-.05,['is this','level done?','NO']);note(W*.2,T+(B-T)*.86,.04,['wall works,','do not touch'],'#bfe8ff');
      trodden(L,T,R,rand,'#3c4a5c45')
    },
    front(W,H,rand){
      for(let x=-10;x<W+40;x+=74+rand()*60)if(rand()>.45)local(x,H+4,.9+rand()*.5,0,()=>path('M-40 0Q-44 -28 -22 -30Q-14 -48 6 -40Q28 -46 32 -24Q46 -18 42 0Z',null,'#dfe8f2',2.4));else shrub(x,H+14,.8+rand()*.4,'#2f6b35','#3f8a3f','#6db64f');
      checks(W*.62,H-34,92,46,4);label('bush.png',W*.62+46,H-44,16,'#fff',INK,3)
    }
  }
};
function makePlace(name,game,bg,fg,dpr){
  const art=placePainters[name],backup=c,{W,H,line:L,top:T,end:B,row:R}=game;
  c=setup(bg,W,H,dpr);art.back(W,H,L,T,B,R,seeded(8133));
  c=setup(fg,W,205,dpr);c.translate(0,205-H);rect(0,B-12,W,H-B+12,grad(B-12,H,['#0b182a00','#0b182a40','#0b182a88']));art.front(W,H,seeded(977));
  c=backup
}
// ---------- Zombies dress for the place ----------
// Only the ordinary ones, and never a hat: a hat on a zombie means a helmet that stops a bullet.
const dresses=t=>t===0||t===1||t===3;
const placeCloth={
  beach:[['#ff7a5c','#c2473a'],['#38b6c9','#1f7f96'],['#ffcc41','#c98f1c'],['#8fdc6a','#569b3f']],
  disco:[['#d64fb0','#8c2a7a'],['#5a5fe0','#3537a0'],['#e0a92f','#a06f12'],['#35c4a0','#1c8470']],
  camp:[['#f2ead8','#c3b89c'],['#f2ead8','#c3b89c'],['#e8dfc8','#b7ac8e'],['#f2ead8','#c3b89c']],
  ball:[['#2b2f45','#171a2b'],['#3a2438','#231422'],['#2b2f45','#171a2b'],['#22343f','#122028']],
  pond:[['#4a78b8','#2f5488'],['#c8643f','#8f3f25'],['#4a78b8','#2f5488'],['#5f8f4a','#3f6632']],
  glitch:[['#b3bfcc','#8492a3'],['#9fb4c9','#73879c'],['#c2c2c9','#92929c'],['#aeb9a8','#828f7b']]
};
function dressBody(z,place,wide){
  // Drawn on the chest, in the body's own coordinates
  if(place==='beach'&&!wide)path('M-24 -34Q-24 -44 1 -44Q25 -44 25 -34Q25 -24 1 -24Q-24 -24 -24 -34Z',z.look%2?'#ff5b7f':'#ffcc41',INK,3),line('M-16 -42L-14 -26M0 -44V-24M16 -42L15 -26','#fff8e0',5);
  else if(place==='disco'){line('M-13 -54L-5 -38L4 -54','#ffd84f',2.6);dot(-5,-36,5,'#ffe27a',INK,2)}
  else if(place==='camp'){line('M-11 -54L-5 -40L3 -54','#dfe6e8',1.8);rect(-8,-41,6,8,'#c2dedf',INK,1.6,2)}
  else if(place==='ball'){if(!wide)path('M14 -34L30 -4L20 -8L15 0L6 -24Z','#1c2133',INK,2.800);path('M-17 -55L-6 -28L6 -54Z','#fdf8ec',INK,1.8);path('M-17 -56L-20 -42L-14 -40L-7 -29ZM6 -56L12 -42L5 -40L-5 -29Z','#4b5680',INK,1.800);path('M-6 -50L-18 -58V-42ZM-6 -50L6 -58V-42Z','#e22f4c',INK,2.2);dot(-6,-50,3,'#ff6d86',INK,1.400)}
  else if(place==='glitch'){if(z.look%2){checks(-14,-51,18,18,2);rect(-14,-51,18,18,null,INK,1.6)}else{line('M-15 -54L14 -26M12 -56L-15 -28M-16 -41H15','#33445a',1.4);label('v'+(z.look+1),-2,-40,12,'#1b2436',null)}if(!wide)checks(3,-27,13,20,2)}
  else if(place==='pond'){line('M-13 -56L-12 -38M4 -56L3 -38','#2f5488',4.4);rect(-14,-40,19,13,'#4a78b8',INK,1.8,2);dot(-12,-38,1.6,'#ffd84f');dot(3,-38,1.6,'#ffd84f');if(!wide){path('M-25 -26Q-25 -36 0 -36Q25 -36 25 -26Q25 -16 0 -16Q-25 -16 -25 -26Z','#ffd93b',INK,3);line('M-18 -30Q0 -34 16 -31','#fff3a0',2.4);dot(-27,-35,8,'#ffd93b',INK,2.6);dot(-29,-37,1.7,INK);path('M-34 -36L-43 -33L-34 -30Z','#ff8c28',INK,1.800)}}
}
function dressHead(z,place){
  if(place==='beach'){path('M-37 -10L-10 -12L-12 2Q-22 12 -32 3ZM-9 -12L16 -13L14 2Q2 13 -8 3Z','#1d283d',INK,2.4);flat('M-33 -6L-26 -8L-30 1ZM-4 -8L4 -9L-1 2Z','#7fc4e6');line('M15 -9L26 -6',INK,3)}
  else if(place==='disco'){star(-23,-3,14,'#ff4fa0');star(0,-3,16,'#ff4fa0');dot(-23,-3,4.4,'#5a1040');dot(0,-3,5,'#5a1040');line('M14 -6L26 -5',INK,3)}
  else if(place==='camp')path('M-31 -15Q-4 -25 28 -17L29 -10Q0 -19 -31 -8Z','#d9434d',INK,2.4);
  else if(place==='ball'){dot(0,-2.5,14,null,'#e0b64f',3.4);line('M9 8Q14 22 8 34','#e0b64f',2);path('M-20 8Q-13 4 -8 8Q-3 4 5 9Q-1 13 -8 11Q-15 13 -20 8Z','#2b2f45',INK,1.6)}
  else if(place==='glitch'){if(z.look===1){c.save();path('M8 -26Q31 -18 28 -3L23 0L27 6Q22 13 10 16Z','#0000',null);c.clip(new Path2D('M8 -26Q31 -18 28 -3L23 0L27 6Q22 13 10 16Z'));checks(4,-30,28,48,3);c.restore()}else if(z.look===2)line('M-26 -12L18 22M20 -22L-24 18M-30 0H29','#1f3a5a88',1.4)}
  else if(place==='pond'){seg(-14,20,-34,30,INK,4.4);seg(-14,20,-34,30,'#e8c55a',2.4);path('M-34 30L-42 27L-38 34ZM-34 30L-40 36L-33 36Z','#e8c55a',INK,1.3)}
}
function paintPlace(game,bg,fg,dpr){const place=placeOf();placePainters[place]?makePlace(place,game,bg,fg,dpr):makeScenery(game,bg,fg,dpr)}



;
// ../survival/actors.js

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
  if(type===16){path('M-33 -6Q-34 -34 -2 -37Q31 -37 33 -8L36 1L-37 2Z','#ffc42e',INK,4);flat('M-30 -11Q-25 -31 -6 -33Q-16 -24 -17 -8Z','#ffe58a');path('M-7 -37Q2 -41 10 -37L12 -9L-6 -8Z','#ffab1f',INK,2.8);path('M-41 -5Q-10 -13 37 -6Q42 0 36 3Q-4 -4 -38 4Z','#ffd257',INK,3.2);return}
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
  const boss=z.k.boss,place=dresses(z.type)?placeOf():'',key=place+(z.type*20+z.look*4+Number(z.helmet)*2+Number(z.armour>0))+(z.gold?'g':'');
  const [w,h,ox,oy]=boss?[150,160,75,108]:z.type<7?[86,86,43,43]:[104,104,52,56];
  if(!heads.has(key)){
    const tile=document.createElement('canvas'),prev=c;
    c=setup(tile,w,h,boss?4.6:2.5);c.translate(ox,oy);paintHead(z);if(place)dressHead(z,place);c=prev;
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
const goldSkin=['#ffcf4a','#d9931f','#8a5516','#fff6b8'],goldCloth=['#ffe27a','#c9841a'];
function paintHead(z){
  const type=z.type,[skin,shadow,deep,hi]=z.gold?goldSkin:skinOf[type]||skins[z.look],big=type===5||type===13;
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
  if(type===15){
    // A mohawk he did himself, and a bandana
    path('M-17 -24L-23 -45L-10 -36L-6 -52L4 -38L14 -48L16 -33L26 -35L20 -20Q0 -31 -17 -24Z','#ff5aa8',INK,3);flat('M-13 -27L-14 -36L-7 -31L-3 -41L1 -30Z','#ffb0d6');
    path('M-28 8Q-8 1 26 6Q27 19 14 25Q0 35 -17 30Q-29 24 -28 8Z','#2f6fb5',INK,3);for(const [x,y] of [[-19,14],[-8,11],[3,14],[14,12],[-13,22],[0,23]])dot(x,y,1.7,'#dcebfa');line('M24 8L33 3M25 11L34 13',INK,5);line('M24 8L33 3M25 11L34 13','#2f6fb5',2.4)
  }
  if(type===17){
    path('M-30 -15Q-2 -25 30 -14L29 -7Q0 -18 -29 -8Z','#5a4330',INK,2.8);dot(-7,-21,8.6,'#b8c1cc',INK,3);dot(-7,-21,5,'#fff3a8');dot(-9,-23,1.6,'#fff');
    for(const [x,y,s] of [[14,8,3],[-17,14,2.4],[18,-2,2],[4,17,2.4],[-27,6,2]])dot(x,y,s,'#7a5534')
  }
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
const outfits={7:['#6f8f3f','#4b642f'],8:['#7c5a9c','#573c77'],9:['#33415e','#222c44'],10:['#eef0ea','#a9b3bd'],11:['#fbf7ec','#cdc3b2'],12:['#e36ba3','#a63f79'],13:['#5b6d80','#3d4a5c'],14:['#4a3f78','#2d264f'],15:['#c2474f','#7d2a38'],16:['#ff9a2e','#c9661a'],17:['#8a6a48','#5d452e']};
function crawling(g,z){
  const {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,armour=z.type===2||z.type===4;
  const [skin,shadow,deep]=z.gold?goldSkin:skinOf[z.type]||skins[z.look],[cloth,shade]=z.gold?goldCloth:dresses(z.type)&&placeCloth[placeOf()]?.[z.look]||outfits[z.type]||shirts[armour?(z.type===2?4:5):z.type===1?1:z.type===6?(z.look+2)%4:z.look];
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
  local(hx,hy,s*.86,.12*Math.sin(t)-.1,()=>z.headless||zombieHead(z));
}
function bossGear(z,near){
  // Held in the hand, so it swings with the arm.
  if(z.type===11&&near)local(-38,-2,1,-.25,()=>{
    rect(-5,-7,18,8,'#8b4d2f',INK,3,3);path('M-6 -36L-10 -4L-42 -2L-44 -34Q-26 -42 -6 -36Z','#c8d6e2',INK,3.6);
    flat('M-42 -32Q-26 -39 -9 -34L-10 -27Q-27 -32 -42 -25Z','#f7fcff');line('M-41 -7L-13 -9','#8ba0b4',2.4);dot(-14,-29,3,INK);
    flat('M-44 -14L-38 -20L-34 -12L-28 -16L-27 -4L-42 -2Z','#d9434d')
  });
  if(z.type===14&&near)local(-46,3,1,-.2,()=>{
    seg(-2,34,-2,-46,INK,9);seg(-2,33,-2,-45,'#a9713f',4.6);
    path('M-13 -44H9L10 -66Q-2 -82 -14 -66Z','#a9b9c9',INK,3.4);flat('M-9 -48V-64Q-6 -71 -2 -72V-48Z','#eaf3f8')
  })
}
function zombie(g,z){
  if(z.dig){
    if(z.dig.s==='run')return;if(z.dig.s==='mound')return moundArt(g,z);
    const y=g.foot(z.lane),s=g.scale;oval(z.x,y,36*s,10*s,'#3d3a2b',INK,2.5);c.save();c.beginPath();c.rect(z.x-90*s,y-190*s,180*s,190*s);c.clip();c.translate(0,(1-z.dig.t/.7)*125*s);standing(g,z);c.restore();for(let i=-2;i<3;i++)pebble(z.x+i*13*s,y+4,.7*s,true);return
  }
  if(z.fade>0){c.save();c.globalAlpha*=Math.abs(z.fade-.3)/.3;glow(z.x,g.foot(z.lane)-70*g.scale,130*g.scale,'#59efff66')}
  if(z.rise>0){
    // Climb out of the ground
    const y=g.foot(z.lane),s=g.scale;
    oval(z.x,y,36*s,10*s,'#3d3a2b',INK,2.5);
    c.save();c.beginPath();c.rect(z.x-90*s,y-190*s,180*s,190*s);c.clip();c.translate(0,z.rise*120*s)
  }
  if(z.rally){const y=g.foot(z.lane);oval(z.x,y,40*z.k.size*g.scale,11*z.k.size*g.scale,'#ff3d5a55','#ff7a6b',2.4)}
  if(z.groove){const y=g.foot(z.lane);c.save();c.translate(z.x,y);c.rotate(Math.sin(g.time*7+z.look)*.17);c.translate(-z.x,-y-Math.abs(Math.sin(g.time*7+z.look))*9*g.scale)}
  const trip=z.slip>0&&!z.crawl;if(trip){const y=g.foot(z.lane),k=Math.min(1,(z.slipMax-z.slip)*6,z.slip*5);c.save();c.translate(z.x,y);c.rotate(k*(-1.25+Math.sin(g.time*24)*.05));c.translate(-z.x,-y)}
  rocked(g,z,()=>z.crawl?crawling(g,z):standing(g,z));
  if(trip)c.restore();
  if(z.groove)c.restore();
  if(z.gold){const {x,y,s}=g.pose(z);glow(x,y-50*s,64*s,'#ffe27a55');for(let i=0;i<4;i++){const k=Math.sin(g.time*3+i*1.9);if(k>0)flat2(x+Math.sin(i*2.6+1)*30*s,y-(18+i*24)*s,7*k*s,'#fffbe0')}}
  if(z.rise>0){c.restore();for(let i=-2;i<3;i++)pebble(z.x+i*13*g.scale,g.foot(z.lane)+4,.7*g.scale,true)}
  if(z.fade>0)c.restore();
  if(z.frozen>0||z.burning>0)afflicted(g,z);if(z.sleep>0)asleep(g,z);
  if(z.plates>0)scrapArt(g,z);if(z.reel>0)dizzy(g,z);
  const {hx,hy,s}=g.pose(z);
  if(z.flash>0&&settings.calm==='off'){local(hx,hy,s,0,()=>{dot(0,0,28,'#fffbe956')})}
  if(!z.gone&&!z.k.boss&&(z.hp<z.hpMax||z.type===5)){
    const w=(z.type===5?74:49)*s,up=z.type===15?74:z.type===10?50:44;
    rect(hx-w/2,hy-up*s,w,7*s,INK,null,0,3);rect(hx-w/2+1.7,hy-up*s+1.6,Math.max(z.hp>0?4*s:0,(w-3.4)*z.hp/z.hpMax),7*s-3.2,z.type===5?'#ff7c39':'#ff5a50',null,0,2)
  }
  if(z.lift>0&&z.ducky)local(hx+16*s,hy-34*s,s*1.9,Math.sin(g.time*26)*.12,crashDuck);
  else if(z.lift>0)local(hx+30*s,hy-40*s,1,0,()=>label('!',0,0,40,'#ff8a3a',INK,8));
  if(z.build>0&&staring(g,z))local(hx+4*s,hy-62*s,1,0,()=>label('?',0,0,42,'#ffe27a',INK,8));
  if(z.windup>0)local(hx,hy-104*s,1,0,()=>label('!',0,0,64,'#ff5a3c',INK,10));
}
function standing(g,z){
  let {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,type=z.type,fast=type===1,boss=z.k.boss,big=type===5||type===13,wide=type===3||type===8||type===5||type===11||type===12||type===13,armour=type===2||type===4||type===9;
  let [skin,shadow,deep]=z.gold?goldSkin:skinOf[type]||skins[z.look],[cloth,shade]=outfits[type]||shirts[armour?(type===2?4:5):fast?1:z.look];
  if(type===3){cloth='#ede2c4';shade='#ae9474'}
  // Dressed for the location
  const place=dresses(type)&&placeOf()!=='graveyard'?placeOf():'';
  if(place)[cloth,shade]=placeCloth[place][z.look];
  if(z.gold)[cloth,shade]=goldCloth;
  if(type===5){cloth='#995752';shade='#673c49'}
  const step=g.mode==='ready'?.55*Math.cos(z.lane*2):z.biting||z.parked||z.windup>0||z.lift>0||z.build>0?0:Math.sin(t),swing=z.windup>0||z.lift>0?1.1:z.build>0?staring(g,z)?.3:.55+.6*Math.sin(g.time*17):z.biting?.9*Math.sin(z.swing*TAU):.15*Math.cos(t);
  local(x,y,s,0,()=>{
    if(z.windup>0)c.translate(Math.sin(z.windup*70)*1.6,0);
    leg(-7,-27,fast?-step*1.5-.3:-step,true,type===10||type===12?shadow:'#303852',fast?'#b8361f':'#48363a');
    leg(10,-25,fast?step*1.5+.35:step,false,armour?'#37485a':type===11?'#5b6072':type===10||type===12?skin:'#4a5471',type===12?'#e0457f':fast?'#ff5a3c':'#6d4e42');
    c.translate(0,b*.66);
    claw(-13,-44,.2+swing,shadow,deep,shade,true,big?1.25:1);
    // A Sprinter leans into it. The head stays put, so aiming at it is no different.
    c.save();if(fast){c.translate(-6,-60);c.rotate(-.24);c.translate(6,60)}if(wide)c.scale(type===5?1.72:boss?1.62:1.53,1.1);
    if(type===14)path('M-8 -61Q17 -66 21 -40L31 1L20 -8L14 5L5 -7L-4 3L-11 -7L-22 1L-17 -48Z',cloth,INK,3.7);
    else if(type===10)path('M-7 -61Q15 -64 17 -42L24 -10L15 -15L9 -7L1 -14L-8 -8L-17 -14L-15 -48Z',cloth,INK,3.7);
    else path('M-7 -61Q16 -66 19 -41L19 -23L13 -26L6 -20L1 -25L-9 -23L-18 -29L-17 -48Z',cloth,INK,3.7);
    flat('M-16 -45L-8 -51L1 -43L3 -31L15 -26L7 -23L1 -27L-7 -25L-16 -29Z',shade);
    if(armour){
      path('M-17 -48H10L12 -27H-16Z','#283648',INK,2.2);
      rect(-15,-38,24,5,'#536373',INK,1,1);
      if(type===2)star(-8,-44,5,'#ffda5c');
      if(type===4){for(const x of [-17,-4])for(const [y,h] of [[-50,9],[-37,11]]){rect(x,y,11,h,'#6f7c3f',INK,1.900,1.5);rect(x,y,11,3.6,'#98a65c',INK,1.4,1)}line('M8 -56L10 -28','#4b562b',4)}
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
    }else if(type===16){
      flat('M-13 -53L-9 -31L0 -51Z','#e8eef6');line('M-14 -50L-13 -28M8 -53L10 -26','#fff6b0',4);line('M-16 -35H16','#fff6b0',4.4)
    }else if(type===17){
      line('M-12 -52L-8 -30M8 -54L10 -28','#3c4a66',4.4);rect(-14,-39,26,13,'#4a5a7c',INK,2,2);dot(-10,-36,1.6,'#ffd257');dot(8,-36,1.6,'#ffd257')
    }else if(!place){
      flat('M-13 -53L-7 -32L0 -49Z','#f9e6b8');
      path('M-13 -48L-8 -47L-11 -34L-15 -31L-16 -35Z','#e94338',INK,1.6);
      line('M-1 -38L2 -28',shade,2)
    }
    if(place)dressBody(z,place,wide);
    c.restore();
    const ax=wide?16:10,aa=(fast?.43:type===14?.1:-.19)-(z.windup>0||z.lift>0?-1.25:z.build>0?-swing:swing),as=big?1.2:type===3?1.42:1;
    const hand=()=>{if(boss)local(ax,-43,as,aa,()=>bossGear(z,true));if(z.build>0)local(ax,-43,1,aa,()=>local(-40,0,1,-.2,()=>{rect(-4,-3,8,24,'#8a5a32',INK,2.6,2);rect(-13,-12,24,12,'#aeb9c8',INK,3,2)}));claw(ax,-43,aa,skin,shadow,cloth,false,as);if(type===17)local(ax,-43,as,aa,()=>{for(const [x,y,a] of [[-39,-5,-.25],[-41,0,0],[-37,6,.3]])local(x,y,1,a,()=>path('M2 -3L-15 0L2 3.600Z','#efe6cf',INK,2))});if(type===13)local(ax-1,-50,1,aa*.5,()=>{for(const [y,w] of [[9,15],[0,19]])path('M'+-w+' '+(y+4)+'Q'+(-w-1)+' '+(y-13)+' 0 '+(y-15)+'Q'+(w+1)+' '+(y-13)+' '+w+' '+(y+4)+'Q0 '+(y+10)+' '+-w+' '+(y+4)+'Z',z.armour>0?'#a9b9c9':'#5f7082',INK,3);for(const x of [-12,12])dot(x,1,2.4,'#e8f0f4',INK,1.3)});if(z.lift>0)brickArt(-15,-116+Math.sin(g.time*20)*1.4,1.15,.1)};
    if(!(boss&&(z.windup>0||type===14)))hand();
    c.save();c.translate(-8,-78+b*.34);c.rotate(.055*Math.sin(t)-.057+(type===10&&z.swing>0?.12*Math.sin(z.swing*30):0));
    if(type===7&&z.parked&&z.special<.35)c.scale(1.08,1.08);
    if(!z.headless)zombieHead(z);c.restore();
    if(type===7&&!z.headless){const k=(g.time*.55+z.look*.3)%1,l=5+k*13;line('M-20 -57V'+(-57+l),'#3f7a18',5);line('M-20 -57V'+(-57+l),'#b6f52e',2.8);dot(-20,-56+l,3.4,'#b6f52e','#3f7a18',1.4)}
    if(boss&&(z.windup>0||type===14))hand();
    if(z.shield>0){
      // Riot shield, cracking as it takes hits
      const f=z.shield/z.shieldMax;
      path('M-55 -58Q-53 -76 -38 -77Q-23 -76 -22 -58L-21 -10Q-24 1 -38 3Q-53 1 -55 -10Z','#5f7fb4e0',INK,3.800);c.save();c.beginPath();c.rect(-52,-70,28,68);c.clip();flat('M-58 -20L-30 -80H-18L-50 -8ZM-54 4L-20 -62V-46L-44 6Z','#cfe3ff66');c.restore();
      rect(-50,-60,24,9,'#0f1a2a',INK,2,3);line('M-47 -56H-34','#9fd4ff',1.800);rect(-51,-32,26,9,'#f4f7fb',INK,1.800,1);
      if(f<.7)line('M-44 -47L-35 -40L-41 -33',INK,2.2);if(f<.35)line('M-30 -22L-40 -16L-33 -6M-36 -40L-26 -47',INK,2.4)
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
  if(gun.charged)return chargedGun(gun,()=>gunLooks[gun.id]?fittedNew(gun):fittedOld(gun));
  gunLooks[gun.id]?fittedNew(gun):fittedOld(gun)
}
function fittedOld(gun){
  const id=gun.id,has=key=>gun.mods.includes(key),tip=gun.length-19;
  const smg=id===1,pistol=id===0||id===2,heavy=id>6;
  const magX=pistol?-5:smg?22:id===8?4:14;
  const trim=has('fmj')?'#ffc344':'#778faa';
  const own=finishes.find(f=>f.key===gun.paint),finish=own?.palette.length||!gun.charged?own:chargedFinish;
  if(has('dual')){
    partsOn(own,()=>local(magX-6,pistol?12:16,1,.10,()=>{
      rect(-7,-8,12,17,'#43526a',INK,2.5,2);
      rect(-6,-2,10,5,'#ceb377',INK,1,1);
      rect(-6,5,11,3,trim,INK,1,1);
    }))
  }
  finishOn(gun,own,()=>drawGun(id,finish));
  if(own?.palette.length)paintDetail(gun,own);
  partsOn(own,()=>{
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
  });
  if(has('scope')&&gun.paint==='infest')local(pistol?5:-1,id===8?-32:id===3||id===6?-26:-23,.62,0,()=>duckling(0,0,.9))
}
function gunArt(canvas,gun){
  let prev=c;
  c=setup(canvas,160,66,3);
  const id=gun.id,pistol=id===0||id===2;
  const scale=gun.pair?id===18?1.35:1.02:id===18?2:id>18?1.24:pistol?(gun.mods.length?1.32:2):id===1?1.35:id===12?1.3:id===14?1.18:id===11?1.02:id===15?1.4:id===16?1.02:1.1;
  // Ducks and flowers need headroom
  const room=gun.paint==='infest'?pistol||gun.mods.length?.62:.8:gun.paint==='overgrown'&&pistol?.82:pistol&&!gun.pair?.88:1;if(room<1){c.translate(80*(1-room),62*(1-room));c.scale(room,room)}
  if(gun.mods.length&&!gun.pair&&gun.paint!=='infest'){const k=({5:.84,4:.8,7:.84,8:.86,1:.84,12:.84,10:.9,17:.9,19:.9,6:.94,0:.92,2:.88})[id]||1,up={5:-5,4:-6,7:0,8:-1,1:-6,12:-4,10:-3,17:-3,19:3,0:-3,2:-3}[id]||0;c.translate(80*(1-k),33*(1-k)+up);c.scale(k,k)}
  if(gun.pair)local(87,22,scale,-.09,()=>fittedGun(gun));
  local(gun.pair?40:pistol?61:id===1||id===12||id===15?73:id===14?72:id===11?68:64,gun.pair?39:id===18?34:pistol&&!gun.mods.length?25:33,scale,-.10,()=>fittedGun(gun));c=prev
}
function player(g){skinOn(g.outfit,()=>playerArt(g))}
function playerArt(g){
  const o=g.outfit,suit=suits[o.body],skin=suit?suit.skin:complexions[o.skin],cloth=suit?suit.cloth:clothOf(o)||skin;
  const armless=o.top==='netball'&&!suit,sleeved=armless?skin:cloth,sleeve=fn=>suit||armless||o.top==='bare'?fn():withDye(o,'top',fn);
  let p=g.player,a=g.angle(),s=g.scale,t=p.step;
  let face=Math.cos(a)>=0?1:-1,aim=Math.atan2(Math.sin(a),Math.abs(Math.cos(a))),kick=g.kick/.115;
  let bob=p.walk*Math.sin(2*t)*2.4+Math.sin(g.time*3.5)*.9;
  let load=g.reload?Math.sin(PI*g.reload/g.gun.reload):0;
  local(p.x,p.y,s,0,()=>{
    c.scale(face,1);
    const her=lottie(o);
    const laden=o.back&&o.back!=='none'&&!suit&&!o.borrowed&&o.style!=='bald';
    const pack=()=>{if(laden)local(0,-86+bob,1,aim*.22,()=>hairBehind(o,g.time));if(o.back&&o.back!=='none')local(her?-6:-3,bob,1,0,()=>withDye(o,'back',()=>backArt[o.back](g.time,g)))};
    const ride=g.outfit.walk&&rideOf(o),[far1,near1,up]=stepsFor(o,t,p.walk),lean=ride?.lean?.(t,p.walk)||0;
    if(lean){c.translate(0,-53);c.rotate(lean);c.translate(0,53)}
    ride?.under?.(t,p.walk);
    c.translate(0,up);
    if(suit){suit.leg(10,far1);suit.leg(-10,near1)}else{survivorLeg(her?9:10,far1,true,o,skin);survivorLeg(her?-9:-11,near1,false,o,skin)}
    c.translate(0,-up);pack();
    // The same shoulder offsets are used by the renderer and the projectiles.
    const arm=hand=>{
      const barrel=g.barrel(hand),far=g.gun.pair&&hand===0;
      const recoil=hand===g.lastHand?kick:0;
      const extra=far?9:0,turn=(barrel.angle-a)*face;
      local(0,barrel.side,1,turn+.48*load,()=>{
        c.translate(-4*recoil,0);
        const point=g.gun.id===18;
        if(far)seg(-7,4,9,5,INK,15);
        c.translate(extra,0);
        sleeve(()=>{path('M-9 -5Q-19 -3 -15 9Q-8 18 8 13L10 2Z',far?sleeved[1]:sleeved[0],INK,3.5);line('M-10 0L-5 -1',sleeved[2],3);if(o.top==='tee'&&!suit)line('M-12.500 1L-8 13M-4 -3L0 13',cloth[1],4)});
        local(19,0,1,0,()=>fittedGun(g.gun));
        if(!g.gun.pair&&!point&&frontHand[g.gun.id])local(...frontHand[g.gun.id],1,0,()=>{path('M-8 -3Q-9 7 -2 7.5H5Q10 6 9 -3Q5 -5 0 -4Q-5 -5 -8 -3Z',skin[0],INK,2.8);line('M-2.6 1V6M2.8 1V6',skin[1],1.8)});
        // Finger Guns are his own hand, so there is no second one holding them
        if(point)path('M1 -2Q8 -5 12 -4L13 12Q7 15 1 13Z',far?skin[1]:skin[0],null);
        else{path('M2 4L14 3Q20 1 21 5L24 6Q26 13 20 16L2 16Z',far?skin[1]:skin[0],INK,3.1);flat('M4 11L21 12L20 15H4Z',skin[1])}
        if(!suit&&!['bare','vest','plain','netball'].includes(o.top))sleeve(()=>o.top==='suit'?rect(-2,1,8,16,'#fffdf2',INK,2.3,1.6):rect(0,2,7,15,cloth[1],INK,2.1,1.6));
        if(!far||o.arms!=='parrot')local(...(['parrot','buddy','flame'].includes(o.arms)?[-17,1]:o.arms==='armor'?[-13,2]:[-10,5]),1,0,()=>withDye(o,'arms',()=>armwear(o.arms,aim+turn+.48*load)))
      })
    };
    // With a gun in each hand, the far arm belongs behind the body and the head
    if(!g.portrait&&g.gun.pair){c.save();c.translate(0,-53);c.rotate(aim);arm(0);c.restore()}
    if(suit)local(0,bob*.5,1,0,()=>suit.body(o,g.time,aim));else{withDye(o,'top',()=>torso(o,cloth,skin,bob));if(!o.borrowed)local(0,bob,1,0,()=>withDye(o,'back',()=>strapOn(o.back)))}
    ride?.over?.(t,p.walk);
    if(suit&&!suit.neck);
    else withDye(o,'chest',()=>{if(o.chest==='scarf'){
      local(-14,-62+bob,1,Math.sin(g.time*4)*.07,()=>{
        const w=(g.player.walk||0)*7,y=Math.sin(g.time*5)*3;path('M5 -1Q-8 -2 -20 6Q-32 '+(14-w)+' -46 '+(12-w+y)+'L-42 '+(19-w+y)+'L-49 '+(25-w+y)+'Q-32 '+(29-w*.6)+' -16 19Q-6 14 5 8Z','#f35228',INK,3.2);
        flat('M-40 '+(22-w+y)+'Q-24 '+(24-w*.5)+' -12 14L2 6L-10 16Q-22 25 -40 '+(24-w+y)+'Z','#c32d25');line('M-34 '+(14-w*.8+y*.7)+'L-31 '+(26-w*.7+y*.7),'#ffbe48',3)
      });
      path('M-16 -58L12 -64L18 -51L6 -43L-15 -51Z','#ff6a2e',INK,3);
      line('M-12 -56L6 -51','#ffbe48',3.6);
    }else neckwear(o.chest,bob)});
    // Head
    if(!g.bodyOnly)local(0,-86+(suit&&!suit.neck?bob*.5:bob),1,['vend','sack','box'].includes(o.body)?0:aim*.22,()=>{
      if(suit)return suit.head(o,aim);
      if(o.borrowed)return duckHead(o,aim);
      if(o.style!=='bald'&&!laden)hairBehind(o,g.time);
      path(her?'M-26 -6 Q-27 -27 -4 -28Q26 -29 28 -9L27 2L29.5 8L25 11Q22 24 9 27H-3Q-26 23 -26 -6Z':'M-26 -6 Q-27 -27 -4 -28Q26 -29 28 -9L27 2L30 9L25 12Q24 26 9 27H-7Q-27 25 -26 -6Z',skin[0],INK,4);
      flat('M-20 -10L-7 -6L-7 14L0 22L20 22Q17 26 6 25H-7L-22 16Z',skin[1]);if(o.skin==='radio')glow(0,0,50,'#b6f52e66');if(o.skin==='ghoul'){oval(8,2,13,14,'#4c6b3a');path('M-4 -20L3 -12L-1 -5',null,'#3d5230',3);for(const [x,y,a] of [[-1,-18,.8],[2,-12,-.2],[0,-7,-1]])local(x,y,1,a,()=>line('M-4 0H4','#3d5230',2))}skinMarks(o,g.time);
      survivorHair(o);
      oval(-15,8,6.8,8.2,skin[0],INK,2.6,-.45);
      line('M-18 8Q-15 4 -12 11',skin[1],2.2);if(her)for(const y of [15,18.5])oval(-15.5,y,2.3,2.7,null,'#d5deea',1.6);hairInFront(o,g.time);
      expression(o,aim);
      headwear(o,skin);
    });
    if(lean){c.translate(0,-53);c.rotate(-lean);c.translate(0,53)}
    if(g.portrait){
      // A relaxed pose leaves the front of the jacket visible in the fitting room.
      const [turn,long]=g.reach||[1.85,21];
      local(g.reach?-5:-13,-52+bob,1,turn,()=>{
        rect(1,-6,long,13,skin[0],INK,3,5);if(armless){rect(-5,-7.5,17,15,skin[0],INK,3,6.5);flat('M2 -4.3H13V4.3H2Z',skin[0]);line('M-1 3.5L6 3.5',skin[2],2.1)}else sleeve(()=>{rect(-5,-9,17,18,cloth[0],INK,3,6);line('M-1 4L6 4',cloth[2],2.3)});withDye(o,'arms',()=>armwear(o.arms,1.85))
      });
      return
    }
    c.translate(0,-53);c.rotate(aim);arm(g.gun.pair?1:0)
  })
}



;
// ../survival/looks.js

// Artwork for the newer guns, the power-ups on the field, and the effects a player can unlock:
// headshot bursts, bullet trails, sandbag skins and crosshairs.
const lookOf=slot=>game.outfit?.[slot]||'classic';
// ---------- Guns ----------
// tip = where the muzzle is. Every one keeps its barrel between y -5 and 5, so gun skins fit.
const gunLooks={
  15:{base:['#4f5a70','#aebdd2','#262f42','#a8623a'],mount:{scope:[0,-14],laser:[14,10],mag:[2,9]},draw(box,m,l,d,w,tip){
    path('M-6 -5H8L2 6L-6 20Q-14 25 -20 18L-10 4Z',w,INK,3);line('M-9 14L-3 9','#e0a070',2);path('M4 5Q8 16 15 8',null,INK,3);
    box(6,0,tip-6,8,m,2);box(6,-9,tip-6,8,m,2);rect(9,-7,tip-13,2,l);rect(9,2,tip-13,1.6,l);box(-6,-9,17,16,d,3);dot(3,-1,2.6,l,INK,1.6);
    path('M14 5H30L27 12H15Z',w,INK,2.6);dot(tip,-5,2.6,'#0b1424');dot(tip,4,2.6,'#0b1424');path('M-6 -9L-11 -14L-4 -13Z',d,INK,2)
  }},
  16:{base:['#8a6a3c','#ffe0a0','#2f3646','#9a5530'],mount:{scope:[0,-15],laser:[30,11],mag:[8,8]},draw(box,m,l,d,w,tip){
    path('M-38 -4H-9L-1 4L-24 7L-39 15Z',w,INK,3);box(-42,-5,6,21,'#c9a24a');line('M-32 2L-16 1','#d08a55',2);
    path('M-6 6Q-12 20 3 19Q15 18 9 6',null,INK,6);path('M-6 6Q-12 20 3 19Q15 18 9 6',null,l,2.4);
    box(14,1,tip-20,5,d,2);box(12,-6,tip-12,7,d,2);rect(15,-4.4,tip-18,1.8,'#8fa2bd');box(-12,-8,27,15,m,2);rect(-9,-6,21,3,l);line('M-6 2Q2 -3 9 2',l,1.6);
    path('M16 -3H36L34 7H17Z',w,INK,2.6);box(42,-7,4,14,'#c9a24a',1);path('M-12 -8L-17 -14L-10 -12Z',d,INK,2.2);path('M'+(tip-5)+' -6V-11L'+(tip-1)+' -6Z',d,INK,1.8)
  }},
  17:{base:['#56657a','#b6c6da','#262f42','#b98a4c'],mount:{scope:[-1,-15],laser:[33,9],mag:[14,14]},draw(box,m,l,d,w,tip){
    path('M-38 -5H-10L-4 3Q-9 11 -14 14L-19 6L-39 14Z',w,INK,3);box(-42,-6,6,21,d);line('M-32 0L-14 -1','#e0b878',2);path('M-2 6Q2 15 9 7',null,INK,3);
    path('M9 5H20L22 17L12 19Z',d,INK,3);box(12,-5,tip-14,6,d,2);box(-10,-7,27,12,m,2);rect(-7,-5,21,3,l);path('M15 -6H40L37 5H15Z',w,INK,2.8);line('M19 -3H36','#e0b878',1.8);
    for(let i=20;i<36;i+=5)dot(i,1.6,1.2,'#6b4a26');box(tip-6,-6,7,7,m,1);path('M'+(tip-10)+' -5V-11L'+(tip-6)+' -5Z',d,INK,1.8)
  }},
  9:{base:['#4a5870','#a5b6cb','#262f42','#b8683a'],mount:{scope:[-2,-13],laser:[18,10],mag:[8,9]},draw(box,m,l,d,w,tip){
    path('M-38 -5H-8L-2 4L-25 6L-39 14Z',w,INK,3);box(-42,-6,6,21,d);path('M-9 1H2L-3 17H-14Z',d,INK,3);
    box(14,1,tip-22,6,d,2);box(12,-6,tip-13,7,m,2);rect(14,-4.5,tip-18,1.8,l);box(tip-4,-8,5,10,d,1);
    box(-15,-7,33,14,m,2);rect(-12,-5,26,3,l);rect(0,0,11,4,d);
    box(22,-2,19,11,w,4);for(let i=26;i<39;i+=4)seg(i,0,i,7,INK,1.5)
  }},
  10:{base:['#59636f','#a9b7c4','#2c343f','#e0843a'],mount:{scope:[-2,-18],laser:[34,9],mag:[8,24]},draw(box,m,l,d,w,tip){
    box(-41,-7,25,12,d,3);box(-43,-8,6,19,m,2);path('M-10 3H1L-4 19H-15Z',d,INK,3);
    dot(9,14,12.5,d,INK,3);dot(9,14,7,m,INK,1.6);for(let a=0;a<TAU;a+=PI/3)dot(9+Math.cos(a)*9.6,14+Math.sin(a)*9.6,1.5,l);
    box(24,-6,tip-24,10,m,3);box(tip-7,-8,9,14,d,2);
    box(-19,-10,46,16,m,3);rect(-15,-7,37,3,l);rect(2,-1,18,5,w,INK,1.6,1);
    path('M-12 -10L-8 -18H16L20 -10H14L12 -14H-3L-6 -10Z',d,INK,2.4)
  }},
  11:{base:['#5c6b52','#c3d6a2','#2c352c','#a5673a'],mount:{scope:[-8,-14],laser:[10,9],mag:[0,8]},draw(box,m,l,d,w,tip){
    const at=tip-9,string=crossbowLoaded()?2:at-4;
    path('M-38 -4H-6L0 4L-24 7L-39 14Z',w,INK,3);box(-42,-6,6,21,d);path('M-9 2H2L-3 17H-14Z',d,INK,3);
    line('M'+(at+1)+' -26L'+string+' -4L'+(at+1)+' 27','#f3ead2',1.8);
    box(-14,-5,tip-3,10,m,2);rect(-10,-3.4,tip-12,2,l);
    path('M'+(at-3)+' -4Q'+(at+13)+' -12 '+(at+1)+' -28L'+(at-4)+' -27Q'+(at+2)+' -12 '+(at-9)+' -4ZM'+(at-3)+' 4Q'+(at+13)+' 13 '+(at+1)+' 29L'+(at-4)+' 28Q'+(at+2)+' 12 '+(at-9)+' 4Z',d,INK,2.6);
    if(crossbowLoaded()){seg(4,-6.5,tip+3,-6.5,INK,5);seg(4,-6.5,tip+2,-6.5,'#e9d9a8',2.4);path('M'+(tip+1)+' -11L'+(tip+12)+' -6.5L'+(tip+1)+' -2Z','#dfe8f4',INK,2);flat('M4 -10L-2 -11L0 -6.5L-2 -2L4 -3Z','#ff6a4a')}
  }},
  12:{base:['#7a4fc0','#d9c4ff','#38245f','#ffd36a'],mount:{scope:[2,-19],laser:[14,12],mag:[-5,17]},draw(box,m,l,d,w,tip,own){
    // A tin toy from a comic: fins, glass rings and something bubbling in the middle
    path('M-8 4H6L1 22Q-6 26 -13 21Z',w,INK,3);line('M-6 10H1M-7 15H0','#b8842a',2);
    path('M-15 -2L-31 -14L-25 0L-31 12L-13 6Z',w,INK,2.8);
    path('M-19 0Q-18 -15 2 -14Q21 -13 27 -4V4Q20 11 2 11Q-18 12 -19 0Z',m,INK,3.4);flat('M-14 -3Q-11 -11 3 -10.5Q15 -10 21 -5Q6 -8 -14 -3Z',l);
    dot(1,-1,8.4,'#103a35',INK,2.6);glow(1,-1,17,'#7dffcfa8');dot(1,-1,6,'#7dffcf');dot(-1,-3.4,2,'#f2fffb');dot(3.6,2,1.2,'#eafff8');
    box(25,-4,tip-27,8,d,2);for(const x of [29,34])rect(x-1.6,-8,4.4,16,'#7dffcf',INK,2,2);
    path('M'+(tip-5)+' -5L'+(tip+2)+' -11V11L'+(tip-5)+' 5Z',w,INK,2.6);dot(tip+1,0,3.4,'#d8fff1',INK,1.6);
    if(!game.gun?.mods?.includes('scope')||game.gun.id!==12){path('M12 -12Q15 -19 22 -20',null,INK,3.4);dot(23,-20,3.4,'#ff6b8e',INK,2)}
  }},
  13:{base:['#e0a52c','#ffe48a','#3c4252','#5a6c86'],mount:{scope:[-14,-18],laser:[26,11],mag:[-2,17]},draw(box,m,l,d,w,tip){
    path('M-24 10Q-41 14 -39 -2Q-38 -12 -28 -9',null,INK,7);path('M-24 10Q-41 14 -39 -2Q-38 -12 -28 -9',null,'#d9434d',3.2);
    path('M-9 4H3L-1 20H-14Z',d,INK,3);
    box(-29,-11,41,22,m,4);rect(-25,-8,33,4,l,null,0,2);box(-24,-1,13,8,d,2);line('M-22 5L-18 1',"#7dff8a",2);
    path('M-4 -2L2 -2L-1 2H4L-4 9L-2 4H-6Z','#2b2f3f',INK,1);
    box(12,-5,tip-26,10,d,2);for(let x=17;x<tip-18;x+=6)rect(x,-8,3.6,16,'#c8703a',INK,1.6,1.6);
    box(tip-15,-8,6,16,w,2);seg(tip-9,-5,tip+1,-8,INK,6);seg(tip-9,-5,tip+1,-8,'#cfd9e6',2.8);seg(tip-9,5,tip+1,8,INK,6);seg(tip-9,5,tip+1,8,'#cfd9e6',2.8);
    glow(tip+1,0,14,'#8fd3ffb0');const k=Math.sin((typeof game==='object'?game.time:0)*38)*2.4;line('M'+(tip+1)+' -7L'+(tip-2+k).toFixed(1)+' -2L'+(tip+3-k).toFixed(1)+' 2L'+(tip+1)+' 7','#d9f3ff',2)
  }},
  14:{base:['#ffcf2f','#fff3a0','#d9701f','#ff8c28'],mount:{scope:[-20,-18],laser:[22,16],mag:[-2,16]},draw(box,m,l,d,w,tip){
    path('M-10 6H3L-2 21H-14Z','#79513a',INK,3);
    path('M-34 -7L-42 -14L-38 0L-43 12L-32 9Z',m,INK,3);
    path('M-34 -3Q-34 -13 -20 -13H'+(tip-19)+'V13H-20Q-34 12 -34 -3Z',m,INK,3.4);flat('M-29 -4Q-28 -10 -18 -10H'+(tip-21)+'V-6H-18Z',l);
    path('M-14 1Q-4 -5 8 0Q4 9 -10 8Z','#f2b21c',INK,2);
    path('M'+(tip-21)+' -12Q'+(tip-6)+' -16 '+(tip+3)+' -12L'+(tip+2)+' -4H'+(tip-21)+'ZM'+(tip-21)+' 12Q'+(tip-6)+' 16 '+(tip+1)+' 11L'+tip+' 4H'+(tip-21)+'Z',w,INK,3);
    rect(tip-20,-4,18,8,'#4a1f12',INK,2,2);
    dot(tip-27,-8,4.6,'#fff',INK,2);dot(tip-26,-8,2.2,INK);path('M4 -13L8 -22L12 -14L17 -20L18 -13Z',m,INK,2.4)
  }}
};
// The bolt comes off the rail while the crossbow is empty.
const crossbowLoaded=()=>!(game.gun.id===11&&game.mode==='fight'&&!game.ammo[11]);
function fittedNew(gun){
  const id=gun.id,look=gunLooks[id],tip=gun.length-19,has=k=>gun.mods.includes(k),finish=finishes.find(f=>f.key===gun.paint);
  const {mount}=look,[m,l,d,w]=finish?.palette.length?finish.palette:gun.charged?chargedFinish.palette:look.base;
  const box=(x,y,wide,h,f,r=1)=>rect(x,y,wide,h,f,INK,2.6,r);
  if(has('dual'))partsOn(finish,()=>local(mount.mag[0]-9,mount.mag[1]+3,1,.12,()=>{rect(-6,-9,12,18,'#43526a',INK,2.5,3);rect(-5,-2,10,5,'#ceb377',INK,1,1)}));
  finishOn(gun,finish,()=>look.draw(box,m,l,d,w,tip));
  if(finish?.palette.length)paintDetail(gun,finish);
  partsOn(finish,()=>{
  if(has('extended')){rect(mount.mag[0]-8,mount.mag[1],16,10,'#384461',INK,2.4,2);rect(mount.mag[0]-8,mount.mag[1]+6,16,4,has('fmj')?'#ffc344':'#778faa',INK,1.5,1)}
  if(has('fmj'))line('M-8 -4L4 -4','#ffcb4e',3);
  if(has('laser')){const [x,y]=mount.laser;rect(x-9,y-4,15,8,'#293147',INK,2,2);dot(x+5,y,3.5,'#ff4e3d',INK,1.6);dot(x+5,y,1.7,'#ffd7ab')}
  if(has('scope'))local(...mount.scope,.86,0,()=>{
    rect(-6,1,14,7,'#293549',INK,2,1);rect(-16,-5,31,10,'#50647d',INK,2.6,2);rect(-19,-7,8,14,'#425275',INK,2.5,2);rect(9,-8,12,16,'#394c64',INK,2.5,2);
    rect(-9,-3,17,2,'#bad1e0');rect(11,-6,3,12,'#ffbd43');oval(20,0,3.8,7,'#52e5ff',INK,2)
  });
  if(has('choke')){rect(tip-8,-9,11,15,'#c9a24a',INK,2.4,2);rect(tip-6,-6,2,9,'#fff0b0')}
  if(has('tips')&&crossbowLoaded()){dot(tip+4,-6.5,5,'#ff4e3d',INK,2);line('M'+(tip+4)+' -12Q'+(tip+8)+' -18 '+(tip+13)+' -15','#8a6237',2);dot(tip+14,-15,2.4,'#ffdf62')}
  if(has('charge')){rect(-14,12,20,8,'#ffd36a',INK,2.2,3);rect(-11,14,5,4,'#7dffcf');rect(-4,14,5,4,'#7dffcf')}
  if(has('coil'))for(const x of [-22,-14,-6]){seg(x,-11,x,-18,INK,5);seg(x,-11,x,-17,'#c8703a',2.6);dot(x,-19,3.4,'#8fd3ff',INK,1.8)}
  if(has('bread'))local(-14,-17,1,-.08,()=>{path('M-12 5V-3Q-15 -10 -6 -10H7Q15 -9 12 -3V5Z','#e0a05a',INK,2.4);flat('M-9 3V-3Q-10 -7 -5 -7H6Q10 -7 9 -3V3Z','#ffdf9f')})
  });
  if(has('scope')&&gun.paint==='infest')local(mount.scope[0]-1,mount.scope[1]-9,.56,0,()=>duckling(0,0,.9))
}
const handSpots={9:32,10:32,11:26,12:22,13:30,14:24,15:24,16:28,17:28};
const newModIcons={
  choke:'<path fill="#98acc3" d="M4 19H36V39H4Z"/><path fill="#ffc344" d="M34 14H50L54 22V36L50 44H34Z"/><path stroke="#fff0b0" d="M40 20V38"/><path d="M8 25H30M8 33H30" stroke="#dbe8f4"/>',
  tips:'<path d="M4 44L36 20" stroke-width="7"/><path d="M4 44L36 20" stroke="#e9d9a8"/><path fill="#ff6a4a" d="M2 36L10 34L14 42L8 50Z"/><circle cx="41" cy="16" r="10" fill="#ff4e3d"/><path d="M46 8Q52 4 54 10" stroke="#ffdf62"/><path stroke="#ffc6b5" d="M37 13Q38 10 42 10"/>',
  charge:'<path fill="#ffd36a" d="M7 14H45V46H7ZM45 23H53V37H45Z"/><path fill="#7dffcf" d="M12 19H19V41H12ZM22 19H29V41H22ZM32 19H39V41H32Z" stroke-width="2"/>',
  coil:'<path fill="#5a6c86" d="M6 40H50V52H6Z"/><path d="M15 40V20M28 40V14M41 40V20" stroke-width="8"/><path d="M15 38V20M28 38V14M41 38V20" stroke="#c8703a"/><circle cx="15" cy="17" r="5" fill="#8fd3ff"/><circle cx="28" cy="10" r="6" fill="#8fd3ff"/><circle cx="41" cy="17" r="5" fill="#8fd3ff"/>',
  sling:'<path d="M4 20Q29 40 54 20V32Q29 52 4 32Z" fill="#8a5a32"/><path fill="#ef4d44" d="M10 14H18V36H10ZM22 19H30V42H22ZM34 19H42V41H34Z"/><path fill="#ffcc41" d="M10 30H18V38H10ZM22 35H30V43H22ZM34 35H42V43H34Z"/>',
  bread:'<path fill="#e0a05a" d="M9 50V25Q0 9 17 8H41Q58 9 49 25V50Z"/><path fill="#ffdf9f" d="M15 44V25Q9 14 19 14H39Q49 14 43 25V44Z" stroke="none"/><path d="M22 24L26 28M32 22L36 26M24 36L28 40" stroke="#c98a45"/>'
};
const chargeTone=(kind,t=0)=>kind==='rainbow'?rainbowTone(t*2.4+game.time):({classic:'#8b6bff',ice:'#59d6ff',fire:'#ff7a2c',notes:'#e06bff',bubbles:'#4fb4f2',ghost:'#6dffc8',moonbeam:'#ffd95a'})[kind]||'#8b6bff';
const rainbowTone=t=>['#ff5a6e','#ff9a3a','#ffe14d','#6fe05a','#4fb4f2','#b06cf0'][Math.floor((t%1+1)%1*6)];
// ---------- Charged guns ----------
// The gun is drawn on its own small canvas first, so light can run over its exact shape.
const chargedFinish={key:'charged',palette:['#3b2a72','#8f7bff','#191235','#6a3aa8']};
const forge=[document.createElement('canvas'),document.createElement('canvas')];
const nowish=()=>game.mode==='fight'&&!overlay?game.time:performance.now()/1000;
function chargedGun(gun,draw){
  const m=c.getTransform(),k=Math.min(5,Math.max(1,Math.hypot(m.a,m.b))),w=150,h=92,ox=52,oy=46,out=c,t=nowish(),bare=!gun.paint||gun.paint==='stock';
  // Only out on the field: in a small picture the glow would show its edges.
  if(c===screenCtx)halo(12,0,60,(bare?'#8b6bff':'#ffffff')+(Math.round(46+22*Math.sin(t*3))).toString(16).padStart(2,'0'));
  const tile=forge[0];if(tile.width!==Math.round(w*k)||tile.height!==Math.round(h*k)){tile.width=Math.round(w*k);tile.height=Math.round(h*k)}
  c=tile.getContext('2d');c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,tile.width,tile.height);
  c.setTransform(tile.width/w,0,0,tile.height/h,0,0);c.lineJoin=c.lineCap='round';c.translate(ox,oy);
  draw();
  c.globalCompositeOperation='source-atop';
  if(bare){
    // Bottled lightning: veins that jump to a new path eight times a second
    const rnd=dice(Math.floor(t*8)*31+gun.id);
    // Light runs down one channel to the muzzle. Now and then it jumps.
    if(!ownLight.has(gun.id)){const E=gun.length-20,run=((t*.8)%1)*(E+30)-14;
    for(const [col,wide] of [['#5b3bff',3.6],['#59d6ff',1.6]]){c.lineWidth=wide;c.strokeStyle=col;c.globalAlpha=.8;c.stroke(new Path2D('M-14 2.6H6L9 .4H'+(E-4)))}
    c.globalAlpha=1;for(let i=0;i<3;i++)dot(run-i*6,run-i*6<7?2.6:.4,2.6-i*.7,'#f2fffb')}
    const E=gun.length-20;
    if((t*.9)%1<.34){const x0=8+rnd()*Math.max(4,E-30);let x=x0,y=-8,d='M'+x+' '+y;for(let i=0;i<3;i++){x+=5+rnd()*5;y+=5;d+='L'+x.toFixed(0)+' '+y.toFixed(0)}const p=new Path2D(d);for(const [col,wide] of [['#5b3bff',4],['#7dffcf',1.8],['#f2fffb',.8]]){c.lineWidth=wide;c.strokeStyle=col;c.stroke(p)}}
    c.globalAlpha=1
  }else{c.globalAlpha=.06+.04*Math.sin(t*4);rect(-52,-46,w,h,rainbowTone(t*.35));c.globalAlpha=1}
  // A coat of gloss, and a bright band that sweeps along it
  const gloss=c.createLinearGradient(0,-24,0,16);gloss.addColorStop(0,'#ffffff00');gloss.addColorStop(.36,'#ffffff3c');gloss.addColorStop(.46,'#ffffff14');gloss.addColorStop(.5,'#ffffff00');gloss.addColorStop(1,'#00000030');rect(-52,-46,w,h,gloss);
  const at=-80+((t*.55)%1)*250,band=c.createLinearGradient(at,-20,at+17,-13);band.addColorStop(0,'#ffffff00');band.addColorStop(.5,'#ffffff70');band.addColorStop(1,'#ffffff00');rect(-52,-46,w,h,band);
  if(bare)chargedMark(gun);
  c=out;c.drawImage(tile,-ox,-oy,w,h);
  for(let i=0;i<3;i++){const s=Math.sin(t*2.6+i*2.1);if(s>.1)flat2(-14+((i*37+Math.floor(t*1.2+i*.3)*23)%(gun.length+(gun.id<3||gun.id===15||gun.id===18?-8:8))),-9+i*8,6*s,bare?'#c8fff0':'#ffffff')}
}
// ---------- Bullets ----------
const trailTones={moonbeam:['#ffe9a0','#fffdf0'],classic:null,ice:['#8fe8ff','#e8fbff'],fire:['#ff5a26','#ffe07a'],notes:['#c58bff','#f4e3ff'],bubbles:['#7fd6ff','#e6f8ff'],ghost:['#a6ffd9','#f2fffa'],rainbow:['#ff6a8a','#fff']};
function note(x,y,s,col){local(x,y,s,.12,()=>{line('M3 4V-9L10 -11V1',INK,4.4);line('M3 4V-9L10 -11V1',col,2);oval(0,4,3.6,2.7,col,INK,1.4,-.3);oval(7,1.6,3.6,2.7,col,INK,1.4,-.3)})}
// Drawn at the bullet, looking along its flight. Length is how far the streak reaches back.
function bulletArt(b,length,kind=lookOf('trail')){
  if(b.charged){
    // Not a bullet any more: a fat bolt of light in the colour of your trail
    const col=chargeTone(kind,b.life),S=b.shell?.6:b.id===1||b.id===8?.8:1.15,l=Math.min(46*S,length+8);
    halo(-l*.4,0,26*S+l*.35,col+'70');seg(-l,0,0,0,col,11*S);seg(-l*.92,0,-1,0,'#ffffff',4.6*S);
    if(!b.shell)for(let i=1;i<3;i++){const x=-l-i*15*S;oval(x,0,2.6*S,(7-i*1.6)*S,null,col+(i>1?'70':'c0'),2)}
    if(b.id===14)local(0,0,1,b.life*9,()=>duckling(0,2,1.05,false,'#fff6a8'));
    if(b.id===11){path('M2 -7L18 0L2 7Z','#fff',col,2.4)}
    return
  }
  if(sillyShot[b.id]){sillyShot[b.id](b,b.life*60);return}
  const tones=trailTones[kind],r=b.id===6?4.5:b.id===1||b.shell?2.7:3.7,t=b.life*60;
  if(kind==='rainbow'){
    ['#ff5a6e','#ffb03a','#ffe95a','#7ee05a','#4fb4f2','#b06cf0'].forEach((col,i)=>{const g=c.createLinearGradient(-length*1.25,0,0,0);g.addColorStop(0,col+'00');g.addColorStop(1,col);seg(-length*1.25,(i-2.5)*r*.62,-1,(i-2.5)*r*.62,g,r*.66)})
  }else{
    const streak=c.createLinearGradient(-length,0,0,0);streak.addColorStop(0,(tones?tones[0]:'#ffc72a')+'00');streak.addColorStop(1,tones?tones[0]:b.color);
    seg(-length,0,0,0,streak,r*2);seg(-length*.72,0,0,0,tones?tones[1]:'#fffaaf',r)
  }
  if(!b.shell||b.shell.left%3===0)for(let i=1;i<4;i++){
    const x=-length*(.28+i*.3),y=Math.sin(t*.35+i*2.1)*(4+i*1.6);
    if(kind==='ice')local(x,y,1,t*.1+i,()=>line('M-4 0H4M-2 -3.4L2 3.4M2 -3.4L-2 3.4','#d8f6ff',1.8));
    else if(kind==='fire')local(x,y*.6,1.15-i*.22,0,()=>flat('M7 0Q0 -7 -9 -3Q-4 -1 -11 1Q-2 6 7 0Z',i%2?'#ffb13a':'#ff6a2c'));
    else if(kind==='moonbeam')local(x,y,1.05-i*.18,-.5+i,()=>path('M3 -7Q-7 -4 -4 4Q-1 9 6 6Q-1 4 0 -1Q0 -5 3 -7Z','#fff3b0','#c9a24a',1.2));
    else if(kind==='notes'&&i<3)note(x-6,y,.92,i%2?'#e9c8ff':'#8fe3ff');
    else if(kind==='bubbles'){dot(x,y,5.4-i,'#bfeaff66','#dff6ff',1.5);dot(x-1.4,y-1.4,1,'#fff')}
    else if(kind==='ghost'&&i===2)local(x,y,.8,0,()=>{path('M9 -7Q-5 -11 -10 0Q-4 -1 -9 5Q-2 3 -3 8Q8 9 9 -7Z','#eafff6d0',null);dot(4,-3,1.5,INK);dot(4,2,1.5,INK)})
  }
  switch(b.id){
    case 11:seg(-38,0,4,0,INK,5.4);seg(-38,0,4,0,'#e9d9a8',2.6);path('M2 -5L14 0L2 5Z','#dfe8f4',INK,2);flat('M-38 0L-46 -6H-37L-30 0L-37 6H-46Z','#ff6a4a');break;
    case 12:glow(0,0,24,'#7dffcf90');dot(0,0,8+Math.sin(t)*1.4,null,'#7dffcf',3.4);dot(0,0,4,'#f2fffb');break;
    case 13:glow(0,0,26,'#8fd3ff90');local(0,0,1,t*.5,()=>line('M-9 0L-3 -4L0 3L4 -4L9 1M-2 -9L2 -3L-3 2L1 9','#e4f6ff',2.2));dot(0,0,3.4,'#fff');break;
    case 14:local(0,0,1,t*.16,()=>duckling(0,2,.92));break;
    default:oval(-2,0,b.shell?4:6,r,'#fffee2',tones?tones[0]:b.color,1.3)
  }
}
// ---------- Headshot effects ----------
const heartPath='M0 7Q-11 -1 -7 -7Q-3 -11 0 -5Q3 -11 7 -7Q11 -1 0 7Z';
const pieceArt={
  confetti:p=>rect(-4,-2.5,8,5,p.col,INK,.8,1),
  heart:p=>path(heartPath,p.col,INK,2),
  star:p=>star(0,0,p.r*2.3,p.col),
  duck:()=>duckling(0,0,.62),
  ghost:p=>{c.globalAlpha*=.85;path('M-11 13V-4Q-10 -15 1 -15Q12 -14 12 -3V13L7 9L3 13L-1 9L-6 13Z','#eafff6',INK,2.4);dot(-3,-5,2.4,INK);dot(5,-5,2.4,INK);oval(1,2,2.4,3.4,INK)},
  spark:p=>{seg(-p.r*2.2,0,p.r*1.2,0,p.col,2.6);dot(p.r*1.2,0,2,'#fff')}
};
function burstPieces(kind){
  const out=[],add=(n,speed,make)=>{for(let i=0;i<n;i++){const a=(i+Math.random()*.7)/n*TAU,v=speed*(.55+Math.random()*.6);out.push({vx:Math.cos(a)*v,vy:Math.sin(a)*v,a:Math.random()*6,r:3+Math.random()*2,t:.5+Math.random()*.4,...make(i)})}};
  const pick=(list,i)=>list[i%list.length];
  if(kind==='confetti')add(22,250,i=>({kind:'confetti',vy:-120-Math.random()*220,col:pick(['#ff5b7f','#ffcc41','#4fb4f2','#8fdc6a','#c58bff'],i),t:.7+Math.random()*.4}));
  if(kind==='hearts')add(9,130,i=>({kind:'heart',col:pick(['#ff5b7f','#ff8fb0','#e22f5c'],i),pull:-.35,still:true}));
  if(kind==='stars')add(10,210,i=>({kind:'star',col:pick(['#ffe14d','#fff6b0','#ffb93f'],i),pull:.2}));
  if(kind==='ducks')add(5,190,()=>({kind:'duck',vy:-200-Math.random()*90,t:.8,pull:.8}));
  if(kind==='skulls')add(3,70,()=>({kind:'ghost',vy:-90-Math.random()*50,pull:-.12,t:.9,still:true}));
  if(kind==='fireworks')for(const [n,v,cols] of [[16,330,['#ffcc41','#fff3a8']],[12,190,['#ff5b7f','#4fb4f2','#8fdc6a']]])add(n,v,i=>({kind:'spark',col:pick(cols,i),along:true,pull:.35,t:.45+Math.random()*.25}));
  return out
}
function headBurst(x,y,kind=lookOf('burst')){
  if(kind==='classic'||particles.length>420)return;
  for(const p of burstPieces(kind))particles.push({x,y,...p});
  if(kind==='fireworks')ring(x,y,90*game.scale,'#ffe07a',.35,7)
}
// ---------- Sandbag skins ----------
const bagSkins={
  classic:null,
  pink:[['#ff9ac0','#f07fae','#ffb3d0'],'#b04a80','#5a2445','#ffdcea'],
  camo:[['#77864b','#66753f','#8a9660'],'#434d2a','#252b1b','#aab87a'],
  gold:[['#ffc53a','#f2ac22','#ffd766'],'#a8641a','#55300f','#fff6b8'],
  ginger:[['#b5713a','#a3622f','#c5844a'],'#7a4420','#3f2212','#e0a86a'],
  rainbow:[['#ff6b7e','#ffc13f','#58b8f5'],'#7a3a6e','#33203f','#ffffff'],
  bones:[['#f4ecd6','#e6dcc0','#fff8e6'],'#a89a78','#3a3242','#ffffff'],
  bricks:[['#ef4d44','#4fb4f2','#ffcc41'],'','#1c2536','']
};
function skinBag(x,y,a,s,variant,hurt,kind){
  const [main,deep,edge,hi]=bagSkins[kind];
  local(x,y,s,kind==='bricks'?a*.35:a,()=>{
    if(kind==='bricks'){
      for(const px of [-14,0,14])rect(px-5,-16,10,6,main[variant],edge,2.4,1.6);
      rect(-23,-11,46,23,main[variant],edge,3,2.4);rect(-20,-8,40,4,'#ffffff66',null,0,1.5);rect(-21,6,42,4,'#00000030');
      if(hurt)path('M-6 -11L-2 -3L-7 1L-1 6L3 0L0 -5L4 -11Z','#1c2536',null);return
    }
    path('M-23 -6Q-28 -14 -18 -10Q-11 -15 6 -13L19 -11Q27 -15 22 -6Q27 -1 22 7Q25 15 17 11Q0 17 -19 11Q-29 14 -23 6Q-27 1 -23 -6Z',main[variant],edge,3.1);
    flat('M-22 4Q-14 9 2 6Q15 6 22 1L19 6L21 10L17 9Q3 14 -18 10L-23 11L-20 6Z',deep);
    flat('M-22 -6L-17 -8Q-4 -14 17 -9L20 -6Q1 -9 -14 -4L-18 -2Z',hi);
    if(kind==='bones'){if(variant===1){path('M-7 -8Q-7 -14 0 -14Q8 -14 8 -7Q8 -2 5 -1V4H-4V-1Q-7 -2 -7 -8Z','#fffaf0',edge,1.8);dot(-3,-7,2,edge);dot(4,-7,2,edge);line('M-1 2V4M2 2V4',edge,1.2)}else{line('M-12 5L11 -5',edge,7);line('M-12 5L11 -5','#fffaf0',4);for(const [x,y] of [[-13,2],[-11,8],[12,-8],[13,-2]])dot(x,y,3,'#fffaf0',edge,1.4)}}
    if(kind==='pink')path(heartPath,'#fff0f6',deep,1.6);
    if(kind==='camo'){flat('M-14 -8L-5 -9L-2 -3L-9 1L-16 -2ZM4 -1L13 -4L17 3L9 7L3 5Z','#4b572f');flat('M-6 4L0 2L2 8L-6 9ZM8 -9L15 -8L12 -4Z','#b0ad72')}
    if(kind==='gold'){line('M-13 3L-10 4M-6 4L-3 4M2 4L5 4M9 3L11 2','#fff6b8',1.4);local(12,-6,.6,0,()=>flat('M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z','#fff'))}
    if(kind==='ginger'){line('M-19 -4Q-14 -9 -9 -4T1 -4T11 -4T19 -4','#fff6e6',2.4);dot(-9,4,2.5,'#ff5b7f',edge,1);dot(1,5,2.5,'#8fdc6a',edge,1);dot(11,4,2.5,'#4fb4f2',edge,1)}
    if(hurt)path('M-10 -6L-5 -1L0 -3L2 4L-1 8L-5 2L-8 3Z',edge,edge,1.2)
  })
}
// ---------- Crosshairs ----------
function crossArt(x,y,r,color,kind=lookOf('cross')){
  if(kind==='classic')return cross(x,y,r,color);
  for(let j=0;j<2;j++){
    const ink=j?color:INK;
    if(kind==='plus')for(let i=0;i<4;i++)local(x,y,1,i*PI/2,()=>seg(r*.45,0,r+8,0,ink,j?3.2:7));
    if(kind==='triangle')for(let i=0;i<3;i++)local(x,y,1,i*TAU/3-PI/2,()=>{c.beginPath();c.moveTo(r+3,-7);c.lineTo(r-6,0);c.lineTo(r+3,7);paint(null,ink,j?3:6.6)});
    if(kind==='heart')local(x,y,r/8.4,0,()=>{path(heartPath,null,ink,(j?2.8:6)*8.4/r)});
    if(kind==='dot'){dot(x,y,j?4.6:7.4,ink);dot(x,y,r+3,null,ink+(j?'66':''),j?1.6:0.01)}
    if(kind==='skull')local(x,y,(r+5)/17,0,()=>path('M-10 13V8Q-17 4 -15 -5Q-13 -16 0 -16Q13 -16 15 -5Q17 4 10 8V13H4V9M-4 9V13H-10M0 13V9',null,ink,(j?2.6:6)*17/(r+5)))
  }
  if(kind==='loading'){const n=Math.floor(performance.now()/90)%8;for(let i=0;i<8;i++){const a=i*TAU/8,k=((i-n+8)%8+1)/8;c.save();c.globalAlpha*=.3+k*.7;dot(x+Math.cos(a)*(r+2),y+Math.sin(a)*(r+2),2.2+k*2.2,color,INK,1.6);c.restore()}dot(x,y,2.6,color,INK,1.5)}
  else if(kind==='skull'){dot(x-(r+5)*.36,y-(r+5)*.16,(r+5)*.17,color,INK,1);dot(x+(r+5)*.36,y-(r+5)*.16,(r+5)*.17,color,INK,1);dot(x,y,1.8,color,INK,1.2)}
  else if(kind!=='dot')dot(x,y,2.6,color,INK,1.5)
}
// ---------- What the power-ups look like out on the field ----------
function flame(x,y,s,t){
  local(x,y,s*(1+.12*Math.sin(t*11)),0,()=>{const w=Math.sin(t*9)*3;path('M-10 2Q-15 -9 -6 -17Q-6 -10 -1 -12Q'+(-2+w).toFixed(1)+' -24 '+(4+w).toFixed(1)+' -31Q5 -20 11 -14Q17 -5 9 3Q0 7 -10 2Z','#ff6a2c',INK,2);flat('M-5 1Q-7 -6 -1 -9Q2 -13 4 -17Q9 -7 5 1Q0 4 -5 1Z','#ffd84f')})
}
function groundKit(g){
  pillowsArt(g);
  const S=g.scale;
  for(const f of g.fires){
    c.save();c.globalAlpha=Math.min(1,f.left*1.4);oval(f.x,f.y,f.rx,f.ry,'#3b1c12a8');glow(f.x,f.y,f.rx*1.1,'#ff7a2c66');
    for(let i=0;i<13;i++){const a=i*2.4,d=Math.sqrt((i+.5)/13);flame(f.x+Math.cos(a)*f.rx*d*.88,f.y+Math.sin(a)*f.ry*d*.88,S*(.75+((i*7)%5)*.12),g.time+i)}
    c.restore()
  }
  for(const m of g.mines){
    const y=g.foot(m.lane)-4*S,on=m.arm<=0&&Math.sin(g.time*9)>0;
    local(m.x,y,S,0,()=>{oval(0,4,24,7,'#0d2d3091');path('M-20 3Q-19 -7 0 -8Q19 -7 20 3Q12 8 0 8Q-12 8 -20 3Z','#58677f',INK,3);flat('M-15 0Q-12 -5 0 -5Q8 -5 12 -3Q0 -3 -15 0Z','#a5b6cb');dot(0,-9,4.6,on?'#ff5a3c':'#7a2a26',INK,2.2);if(on)glow(0,-9,18,'#ff5a3caa')})
  }
}
function turretArt(g,t){
  const S=g.scale;
  local(t.x,t.y,S,0,()=>{
    oval(0,2,30,9,'#0d2d3091');for(const [x,y] of [[-20,2],[20,2],[4,7]]){seg(0,-26,x,y,INK,8);seg(0,-26,x,y,'#58677f',4)}
    const kick=t.cool>.11?-3:0;
    local(0,-46,1,t.aim,()=>{rect(14+kick,-8,25,6,'#2c3546',INK,2.6,1);rect(14+kick,2,25,6,'#2c3546',INK,2.6,1);rect(-19,-14,35,27,'#98acc3',INK,3.4,5);rect(-15,-10,27,6,'#d5e2ef',null,0,2);rect(-12,0,12,8,'#ffcc41',INK,2,1);if(kick)glow(42,0,20,'#ffe07ac0')});
    dot(0,-64,4,t.left<6&&Math.sin(g.time*14)>0?'#ff5a3c':'#8dff6a',INK,2)
  })
}
function carArt(g,v){
  const y=g.foot(v.lane),S=g.scale*1.28,spin=g.time*26;
  local(v.x,y+Math.sin(g.time*31)*1.6,S,0,()=>{
    oval(0,2,82,11,'#0d2d3099');for(let i=1;i<4;i++)seg(-84-i*20,-14*i+4,-104-i*30,-14*i+4,'#ffffff88',3);
    path('M-78 -8L-76 -34L-46 -40L-24 -66H22L46 -40L74 -32L80 -8Z','#ef4d44',INK,4.4);flat('M-72 -30L-44 -36L-22 -62H-8L-30 -34L-70 -24Z','#ff8a78');
    path('M-34 -40L-19 -60H-3V-40ZM5 -40V-60H18L35 -40Z','#bfeaff',INK,3);line('M-78 -18H78','#a8262e',4);
    path('M62 -31L77 -28L78 -20H64Z','#fff3a8',INK,2.4);glow(82,-24,44,'#fff3a899');rect(-80,-26,8,10,'#ffcc41',INK,2);
    path('M74 -14L86 -12V-4L72 -4Z','#98acc3',INK,2.6);
    for(const x of [-46,46]){dot(x,-6,16,'#232c3d',INK,3.4);dot(x,-6,8,'#dfe8f4',INK,2);seg(x-Math.cos(spin)*7,-6-Math.sin(spin)*7,x+Math.cos(spin)*7,-6+Math.sin(spin)*7,INK,2)}
    label('115',10,-22,17,'#fff7da',null)
  })
}
// It does say what it is
// A rectangle, but a plump one, with a seam all the way round
const pillowEdge='M-65 -33Q-53 -26 -40 -30Q0 -42 40 -30Q53 -26 65 -33Q55 -20 58 -11Q66 0 58 11Q55 20 65 33Q53 26 40 30Q0 42 -40 30Q-53 26 -65 33Q-55 20 -58 11Q-66 0 -58 -11Q-55 -20 -65 -33Z';
function pillowArt(puff=0){
  c.save();c.scale(1+puff*.08,1-puff*.14);path('M57 4L69 2L70 13L58 14Z','#ffc62e',INK,2.6);path(pillowEdge,'#ffffff',INK,3.6);
  flat('M-57 13Q-30 25 0 26Q30 25 57 13Q55 22 59 28Q50 25 40 28Q0 39 -40 28Q-50 25 -59 28Q-55 22 -57 13Z','#dfdfea');
  c.setLineDash([5,4]);line('M-50 -20Q0 -34 50 -20Q57 0 50 20Q0 34 -50 20Q-57 0 -50 -20','#b3b4c8',2);c.setLineDash([]);
  for(const [x,y,a] of [[-57,-26,.6],[57,-26,2.54],[-57,26,-.6],[57,26,-2.54]])local(x,y,1,a,()=>line('M0 0Q5 -2 10 0M2 3Q6 2 8 4','#b9bbcc',1.7));
  label('COSY',0,0,32,'#ffc62e','#8a5a10',4.2);c.restore()
}
function pillowsArt(g){
  const S=g.scale;
  for(const o of g.pillows||[]){
    const k=Math.min(1,o.left*2),born=5-o.left,breath=Math.sin(g.time*2.4)*.5+.5;c.save();c.globalAlpha*=k;
    oval(o.x,o.y,150*S,60*S,'#b9b4ff22');c.setLineDash([10*S,9*S]);oval(o.x,o.y,150*S,60*S,null,'#d9d4ffaa',3*S);c.setLineDash([]);
    oval(o.x,o.y+10*S,42*S,10*S,'#0d2d3080');local(o.x,o.y-8*S,S*1.1,0,()=>pillowArt(born<.25?1-born*4:breath*.35));c.restore()
  }
}
// A sleep mask, because somebody thought of everything
function asleep(g,z){
  const {hx,hy,s}=g.pose(z);local(hx-5*s,hy+1*s,s,Math.sin(g.time*1.6+z.x)*.05,()=>{line('M-22 -2L26 -5',INK,6);line('M-22 -2L26 -5','#4b3f96',2.6);path('M-21 -8Q0 -14 17 -8Q21 0 15 8Q6 11 -1 4Q-8 12 -18 8Q-24 0 -21 -8Z','#6d5fc4',INK,2.8);line('M-15 0Q-11 4 -6 0M3 0Q8 4 12 0','#e9e4ff',2.4)});
  drawSnores(hx+14*s,hy-34*s,s*.95,z.lane*.17)
}
function flyingKit(g){
  for(const b of g.bombs)local(b.x,b.y,g.scale*1.1,b.key==='pillow'?b.t*6.3:b.t*13,()=>{
    if(b.key==='pillow')return local(0,0,.8,0,()=>pillowArt());
    if(b.key==='grenade'){dot(0,2,10,'#6f8f3f',INK,3);flat('M-6 1Q-6 -5 1 -6L-1 3Z','#a9c95f');rect(-4,-14,8,7,'#98acc3',INK,2.4,1)}
    else{path('M-6 -4L-3 -14H3L6 -4V12H-6Z','#c2703d',INK,2.8);rect(-5,2,10,8,'#ffb35c');flame(0,-14,.5,g.time)}
  });
}
// A bear that would rather not be noticed.
function bearArt(g){
  const b=g.bear;if(!b)return;
  const S=g.scale*.86,up=Math.min(1,(b.total-b.left)*3,b.left*3);
  c.save();c.globalAlpha=up;local(b.x,b.y+(1-up)*16,S,Math.sin(g.time*1.7)*.07,()=>{
    for(const x of [-13,13]){dot(x,-17,7.5,'#7a4a2c',INK,3);dot(x,-17,3.4,'#c98f66')}
    oval(0,15,14,12,'#8a5533',INK,3);oval(0,17,8,7,'#d6a377');
    dot(0,-6,17,'#8a5533',INK,3.2);oval(0,0,8,6.5,'#d6a377',INK,1.8);oval(0,-2.5,3,2.2,INK);line('M0 0V3M-3 4Q0 6 3 4',INK,1.6);
    dot(-6,-9,2.6,'#ffdf62');dot(6,-9,2.6,'#ffdf62');dot(-6,-9,1.1,INK);dot(6,-9,1.1,INK);
    path('M-2 9L-10 5V13ZM2 9L10 5V13Z','#e22f4c',INK,1.8)
  });c.restore()
}
let nukeLight=0;
const bolts=[];
function lightning(points,col='#8fd3ff',life=.17){bolts.push({points,col,t:life,life})}
function skyEffects(g,dt){
  for(let i=bolts.length-1;i>=0;i--){
    const b=bolts[i];b.t-=dt;if(b.t<0){bolts.splice(i,1);continue}
    c.save();c.globalAlpha=b.t/b.life;
    for(let j=1;j<b.points.length;j++){
      const [x,y]=b.points[j-1],[X,Y]=b.points[j],n=b.straight?1:5;let d='M'+x+' '+y;
      for(let k=1;k<n;k++)d+='L'+(x+(X-x)*k/n+(Math.random()-.5)*26).toFixed(1)+' '+(y+(Y-y)*k/n+(Math.random()-.5)*26).toFixed(1);
      const p=new Path2D(d+'L'+X+' '+Y);
      for(const [col,w] of b.straight?[[b.col,3]]:[[INK,8],[b.col,5],['#fff',2]]){c.lineWidth=w;c.strokeStyle=col;c.stroke(p)}
      if(!b.straight)glow(X,Y,40,b.col+'99')
    }
    c.restore()
  }
  if(nukeLight>0){nukeLight=Math.max(0,nukeLight-dt);c.save();c.globalAlpha=Math.min(.62,nukeLight*.9);rect(0,0,g.W,g.H,'#fff0bd');c.restore()}
}
// Ice or fire over a zombie
function afflicted(g,z){
  if(z.frozen>0&&z.crash){
    const {hx,hy,s}=g.pose(z);local(hx,hy-52*s,s,0,()=>{rect(-13,-13,26,26,'#fff',INK,2.6,3);for(let i=0;i<8;i++){const a=i*TAU/8,k=((i-Math.floor(g.time*9))%8+8)%8/8;dot(Math.cos(a)*7.5,Math.sin(a)*7.5,1.9,'rgba(40,90,200,'+(.2+k*.8)+')')}});if(z.frozen<.05)z.crash=false
  }else if(z.frozen>0&&!z.groove){
    const {x,y,s}=g.pose(z),h=z.crawl?44:112,w=z.crawl?46:z.k.boss?46:34;
    c.save();c.globalAlpha=Math.min(.62,z.frozen*1.5);
    local(x-(z.crawl?0:4)*s,y,s,0,()=>{path('M'+-w+' 4L'+(-w-5)+' '+-h*.45+'L'+(-w+8)+' '+-h+'L'+w*.2+' '+(-h-8)+'L'+(w+3)+' '+-h*.8+'L'+(w+6)+' '+-h*.3+'L'+w+' 4Z','#9fe9ff','#e9fcff',3);flat('M'+(-w+4)+' '+-h*.4+'L'+(-w+12)+' '+(-h+8)+'L'+(-w+20)+' '+(-h+6)+'L'+(-w+10)+' '+-h*.3+'Z','#ffffffc0')});
    c.restore()
  }
  if(z.burning>0){const {x,y,s}=g.pose(z);for(let i=-1;i<2;i++)flame(x+i*17*s,y-(z.crawl?4:16+(i?0:12))*s,s*.8,g.time+i+z.phase)}
}
// Little touches in the air, different in each place.
function ambience(g,time,W,H,spots,size=1){
  const place=placeOf();
  for(let i=0;i<spots.length;i++){
    let [x,y]=spots[i];const wave=Math.sin(i*43+time*1.8);
    if(place==='disco'){
      // Coloured pools of light sliding over the floor
      if(i%4)continue;c.globalAlpha=.13+.07*wave;oval((x+Math.sin(time*.7+i)*160+W)%W,y+H*.3*Math.sin(time*.4+i*2),110*size,44*size,['#ff4fa0','#4fd6ff','#ffe14d','#8dff6a'][(i/4)%4]);continue
    }
    c.globalAlpha=.5+.45*wave;
    if(place==='beach'){if(i%2)continue;c.globalAlpha*=.8;flat2(x,y,5*size,'#fffbe0')}
    else if(place==='ball'){if(i%2)continue;flat2(x,y,6*size,'#ffe9a8')}
    else if(place==='camp'){if(i%2)continue;c.globalAlpha*=.55;dot(x,y,2.4*size,'#e9d9a8')}
    else if(place==='glitch'){if(i%3)continue;c.globalAlpha=.35+.3*wave;rect(x,y,7*size,7*size,i%2?checkerA:'#dfffe9','#22324a',1);if(i%2)label(['0','1','NaN','?'][i%4],x+16*size,y,11*size,'#e9f3ff',null)}
    else if(place==='pond'){
      if(i%4)continue;c.globalAlpha=1;const f=Math.abs(Math.sin(time*9+i)),col=['#ff9ad0','#ffe14d','#fff'][i%3];
      local(x,y-20,size,.3*wave,()=>{oval(-5*f,-2,5.5*f+.6,6,col,INK,1.4);oval(5*f,-2,5.5*f+.6,6,col,INK,1.4);seg(0,-7,0,5,INK,2.2)})
    }else{dot(x,y,2*size,'#eefa82');glow(x,y,8*size,'#dcff5080')}
  }
  c.globalAlpha=1
}
function flat2(x,y,r,col){local(x,y,r/8,0,()=>flat('M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z',col))}
// ---------- Thumbnails for Customisation ----------
const placeShots=new Map();
function placeShot(key){
  if(!placeShots.has(key)){
    const a=document.createElement('canvas'),b=document.createElement('canvas'),W=1100,H=620,view={W,H,line:-600,top:Math.round(H*.42),end:Math.round(H*.95),row:H*.076,trees:[[.06,1,0],[.3,.7,1],[.95,.9,1]]};
    key==='graveyard'?makeScenery(view,a,b,.7):makePlace(key,view,a,b,.7);placeShots.set(key,[a,b])
  }
  return placeShots.get(key)
}
function sampleArt(el,slot,key,small){
  const prev=c,was=game.outfit,[w,h]=slot==='place'?(small?[330,150]:[460,300]):small?[156,84]:[300,240];
  c=setup(el,w,h,2);game.outfit={...was,[slot]:key};
  const back=col=>{rect(0,0,w,h,col,null,0,small?8:14)};
  // A quiet corner of the graveyard, with a little moonlight
  const lawn=()=>{
    const [a]=placeShot('graveyard'),k=a.width/1100,sh=small?250:300,sw=sh*w/h;c.save();c.beginPath();c.roundRect(0,0,w,h,small?8:14);c.clip();
    c.drawImage(a,(560-sw/2)*k,(small?250:235)*k,sw*k,sh*k,0,0,w,h);
    const g=c.createRadialGradient(w/2,h*.6,4,w/2,h*.6,w*.52);g.addColorStop(0,'#d8f7a866');g.addColorStop(1,'#d8f7a800');c.fillStyle=g;c.fillRect(0,0,w,h);c.restore()
  };
  if(slot==='walk'){
    lawn();const s=small?.47:1.6,t=1.1;oval(w/2,h*(small?.8:.93),34*s,6*s,'#0d2d3080');
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();player({player:{x:w/2,y:h*(small?.78:.92),step:t,walk:key==='classic'?.8:1},angle:()=>0,time:0,scale:s,kick:0,reload:0,portrait:true,outfit:{...was,walk:key,back:'none'}});c.restore()
  }else if(slot==='pal'){
    lawn();const s=small?1.02:2.75;
    // The job is still open
    if(key==='none')local(w/2,h*.8,small?.8:2,0,()=>{
      oval(0,2,44,9,'#0d2d3080');path('M-38 -4Q-42 -20 -26 -20Q0 -12 26 -20Q42 -20 38 -4Q30 8 0 8Q-30 8 -38 -4Z','#b9594a',INK,3);oval(0,-8,25,7.5,'#ffe6bd',INK,2.4);line('M-31 -5Q-30 2 -20 4','#e08a74',2.4);
      line('M27 -14V-32',INK,6);line('M27 -14V-32','#a56b3b',2.6);local(27,-39,1,.07,()=>{rect(-21,-9,42,17,'#fff4d6',INK,2.6,3);label('VACANCY',0,0,9.5,'#2a2f45',null)})
    });else palSprite(key,w/2,h*(small?.84:.86),!small&&['holly','graham','biscuit','winston','gordon'].includes(key)?s*.76:!small&&key==='reginald'?s*.7:small&&key==='holly'?s*.76:small&&['reginald','graham','gordon','saffron','beansprout'].includes(key)?s*.84:key==='gnome'?s*.86:key==='cloud'?s*.58:s)
  }else if(slot==='emote'){
    lawn();emoteBubble(w/2,h*(small?.95:.9),small?.55:1.45,key,{quack:.17,help:.4,bad:.9,cheers:1.2,cuppa:.9,tech:2,exec:1.5,calc:1.6,helped:1.8}[key]||1)
  }else if(slot==='place'){
    const [a,b]=placeShot(key),k=Math.max(w/1100,h/620),left=(w-1100*k)/2;
    c.save();c.beginPath();c.roundRect(0,0,w,h,12);c.clip();c.drawImage(a,left,0,1100*k,620*k);
    const s=small?.7:1.18;
    [[.52,0,0],[.68,1,1],[.82,3,2],[.36,0,3]].slice(0,small?3:4).forEach(([x,type,look],i)=>{
      const y=h*(small?.9:.86)-(i%2)*h*.09,z=game.makeZombie(0,type,w*x);Object.assign(z,{look,phase:i*2,helmet:false});
      const view=Object.create(game,{scale:{value:s},mode:{value:'fight'},foot:{value:()=>y}});oval(w*x,y,34*s,8*s,'#0d2d3091');zombie(view,z)
    });
    c.drawImage(b,left,h-(small?24:58),1100*k,205*k);c.restore()
  }else if(slot==='bags'){
    lawn();
    if(small)local(w/2,h/2+4,1,0,()=>{[[0,1,2],[-24,-18,1],[22,-18,0]].forEach(([x,y,v])=>bag(x,y+9,0,1,v,false))});else wallSample(w,h)
  }else if(slot==='cross'){
    back('#1c3148');crossArt(w/2,h/2,small?18:44,crossColours[settings.colour],key)
  }else if(slot==='trail'){
    back('#1c3148');const s=small?1.15:2.1,id=game.gun.id>10&&game.gun.id<15||game.gun.id>17?0:game.gun.id;
    for(const [x,y,l] of small?[[.86,.5,.3]]:[[.9,.27,.31],[.76,.52,.17],[.93,.77,.4]])local(w*x,h*y,s,0,()=>bulletArt({id,life:l,color:guns[id].color},small?88:84,key))
  }else if(slot==='burst'){
    back('#1c3148');const s=small?.62:1.5,rnd=Math.random;
    // The same splash every time it is drawn
    Math.random=dice(41);const pieces=burstPieces(key);Math.random=rnd;
    const z=game.makeZombie(0,0,0);Object.assign(z,{look:0,phase:1});
    local(w/2,h/2+(small?4:12),s,-.16,()=>paintHead(z));
    if(key==='classic')for(let i=0;i<12;i++){const a=i*.52,d=(small?34:78)+(i%3)*(small?7:15);local(w/2+Math.cos(a)*d,h/2+Math.sin(a)*d*.8,small?1:2,a,()=>rect(-3,-2,5,4,['#ffe05b','#daff81','#fff'][i%3],INK,.8,1))}
    const big=key==='fireworks'?.3:.22;
    for(const p of pieces){const k=small?.62:1.35;local(w/2+p.vx*big*k,h/2+(p.vy*big+(p.pull??1)*700*big*big/2)*k,k*(small?1.05:1.15),p.along?Math.atan2(p.vy,p.vx):p.still?0:p.a,()=>pieceArt[p.kind](p))}
  }
  game.outfit=was;c=prev
}



;
// ../survival/pals.js

// Companions, and the one costume that goes over everything. None of them help. That is the point.
const palNotes={
  none:'Just you, then.',
  rock:'This is Dave. Dave is a rock. He does not fight, talk or help. You will never see him move.',
  brick:'Brick does exactly what Dave does. He just costs a lot more.',
  snail:'Express will be with you shortly. Express is always with you shortly.',
  gnome:'Colin watches your back. He watches it all the time. Please make him stop.',
  duck:'Geoffrey is a real duck. He has seen what is under the pond, and he will not discuss it.',
  ceo:'Geoffrey has asked for the tie to be described as optional. He is wearing it. He has a two o\'clock.',
  cone:'Keith was left here by the council. Nobody has come back for him.',
  hand:'It is not clear whose hand this is. It seems happy.',
  vac:'Dusty has been told that the graveyard is not a carpet.',
  cloud:'It follows you and rains. It is nothing personal. Actually, it is.',
  egg:'You found it by the pond. It gets warmer the longer a run goes on. Geoffrey will not make eye contact.',
  pixel:'One of the thirty. He was signed for, so he is yours now.',
  pigeon:'Beans was in the duck delivery. Nobody knows how. He would rather you did not mention it.'
};
const palLines={
  rock:['...'],brick:['...'],snail:['Wait up!','Nearly there.','Go on without me.'],gnome:['I saw that.','Behind you.','Hm.'],
  duck:['Quack.','Quack?','Quack!'],ceo:['Quack. Per my last quack.','No comment.','Sell.'],cone:['...','Mind the gap.'],hand:['*wave*','*thumbs up*','*rude*'],vac:['Bzzz.','Missed a bit.','Bag full.'],cloud:['Drip.','Sorry.'],egg:['*tap tap*'],pixel:['QUACK','PRESS START'],pigeon:['Coo.','Quack. I mean coo.','Nice crumbs.']
};
const googly=(x,y,r,look=0)=>{dot(x,y,r,'#fff',INK,2);dot(x+r*.35,y+look,r*.45,INK)};
const pixelDuck=['....YYY...','...YYYY...','...YYKYOO.','Y..YYYYOO.','YY.YYYY...','YYYYYYYY..','YYWWWYYY..','.YYWYYYY..','..YYYYY...','...O.O....'];
const pixelTone={Y:'#ffd83a',K:'#14202f',O:'#ff8c28',W:'#f0a51e'};
function pixels(rows,size,tone=pixelTone){
  const w=rows[0].length,h=rows.length;
  for(const pass of [0,1])rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch==='.')return;c.fillStyle=pass?tone[ch]:INK;const g=pass?.25:2.4;c.fillRect((x-w/2)*size-g,(y-h)*size-g,size+g*2,size+g*2)}))
}
// Every one of them stands on 0,0 and faces right.
const palArt={
  rock(){path('M-24 -3Q-29 -17 -16 -27Q-3 -36 11 -29Q26 -21 24 -6Q22 1 0 1Q-21 1 -24 -3Z','#8d97a6',INK,3.5);flat('M-18 -9Q-20 -19 -9 -25Q0 -30 8 -26Q-7 -22 -10 -8Z','#b9c3cf');line('M10 -9L15 -5M-3 -4L2 -3','#5c6675',2.4);googly(2,-17,5);googly(14,-17,4.4)},
  brick(){path('M-27 -23L-20 -30L25 -30L25 -6L18 1L-27 1Z','#8f3a2c',INK,3.5);flat('M-24 -21L-18 -27H22L16 -21Z','#e58a6a');rect(-26,-21,43,21,'#c9593f');flat('M-22 -4L-18 -18H-10L-14 -4Z','#dd7657');for(const x of [-9,9])oval(x,-24.500,5.600,2.200,'#5f2318',INK,1.600);path('M-27 -8L-19 -4L-21 1H-27Z','#ffffff00',null);flat('M16 -22L22 -27L25 -20L17 -16Z','#8f3a2c');line('M12 -6L6 -3M-20 -8L-16 -4M16 -21L17 -16L22 -19','#7d2f23',2);googly(-1,-12,5);googly(11,-12,4.4)},
  snail(t){
    const w=Math.sin(t*3)*1.5;path('M-30 1Q-20 -9 0 -7L13 -7Q15 -20 22 -24Q31 -23 29 -12Q28 1 18 1Z','#e8bf86',INK,3);line('M21 -23L18 '+(-35+w)+'M26 -23L29 '+(-35-w),INK,3);dot(18,-36+w,3.6,'#fff',INK,2);dot(29,-36-w,3.6,'#fff',INK,2);dot(19,-36+w,1.4,INK);dot(30,-36-w,1.4,INK);
    dot(-6,-18,17,'#7b63c9',INK,3.4);line('M-6 -18Q-1 -22 -4 -26Q-13 -28 -16 -18Q-14 -7 -3 -8Q7 -11 6 -20','#c8b8ff',3);line('M22 -10Q25 -8 28 -11',INK,2);rect(-15,-39,19,9,'#e53039',INK,2.2,2);label('24H',-5.5,-34,8,'#fff',null)
  },
  gnome(){
    path('M-15 1Q-19 -23 0 -25Q19 -23 15 1Z','#3f86c8',INK,3.2);rect(-15,-9,30,6,'#5a3a26',INK,2);rect(-4,-10,8,8,'#ffc33f',INK,1.8,1);
    path('M-13 -31Q-17 -11 0 -6Q17 -11 13 -31Z','#f4f1ea',INK,3);oval(0,-32,11,8,'#ffc49a',INK,2.4);dot(0,-29,4,'#f0906a',INK,1.8);dot(-4.6,-34,1.8,INK);dot(4.6,-34,1.8,INK);path('M-15 -36Q0 -44 15 -36L3 -68Q0 -71 -3 -66Z','#e03a3a',INK,3.2);flat('M-9 -40L-1 -62L-3 -41Z','#ff7a68')
  },
  duck(t,step){
    const s=Math.sin(step)*5;for(const [x,k] of [[-3,s],[5,-s]]){line('M'+x+' -9L'+(x+k)+' -1',INK,5.5);line('M'+x+' -9L'+(x+k)+' -1','#ff8c28',2.6);path('M'+(x+k-3)+' -2L'+(x+k+9)+' 1L'+(x+k-4)+' 2Z','#ff8c28',INK,2)}
    path('M-31 -25Q-22 -20 -15 -25Q-4 -31 9 -26L10 -40Q12 -53 23 -52Q34 -50 32 -39Q30 -33 25 -31Q27 -9 7 -7Q-20 -4 -31 -25Z','#fdfcf6',INK,3.2);path('M-17 -19Q-6 -27 8 -19Q4 -9 -7 -10Q-15 -12 -17 -19Z','#dfe5ec',INK,2.4);
    path('M31 -45Q40 -46 44 -41Q41 -37 30 -38Z','#ff9a2e',INK,2.4);dot(24,-44,2.4,INK);dot(24.7,-45,.8,'#fff');path('M17 -29L9 -34L9 -24L17 -28L25 -23L25 -33Z','#e8334e',INK,2);dot(17,-28.6,2.4,'#ff7d8c',INK,1.4)
  },
  // The same duck, with a job
  ceo(t,step){palArt.duck(t,step);path('M-20 -17Q-4 -24 10 -27L18 -14Q16 -4 2 -2H-12Q-20 -6 -20 -17Z','#2b3350',INK,2.800);path('M9 -28L25 -25L20 -9L12 -10Z','#fff',INK,2);path('M9 -28L4 -20L13 -8L14 -15Z','#4a5680',INK,2);dot(2,-9,1.500,'#ffd257');path('M8 -30L28 -28L24 -7L11 -8Z','#fff',INK,2.2);path('M11 -31L24 -31L21 -26L26 -10L17 -2L9 -10L14 -26Z','#27406b',INK,2.4);line('M14 -20L21 -16M13 -13L21 -9','#ffd257',2.2);const jump=Math.sin(t*.8)>.985?Math.sin(t*50)*1.4:0;rect(-28,-16+jump,22,16,'#7a4a28',INK,2.6,2);path('M-21 -16V-20.500H-13V-16',null,INK,2.8);rect(-19,-10,4.2,4.2,'#ffd257',INK,1.3)},
  cone(){path('M-22 1L-19 -6H19L22 1Z','#e8641f',INK,3);path('M-13 -6L-3 -44Q0 -47 3 -44L13 -6Z','#ff7a2c',INK,3.2);flat('M-9.6 -18L-6.4 -30H6.4L9.6 -18Z','#fff6e6');flat('M-9 -8L-3 -38L-1 -8Z','#ffa35e90');googly(-4,-24,4.6);googly(6,-24,4.6)},
  hand(t,step){
    const s=Math.sin(step*1.4)*3;path('M-34 -13L-14 -21L-10 -1L-31 3L-27 -2L-36 -3L-30 -8Z','#4f86c6',INK,3);line('M-19 -18L-15 -2','#a9cdf2',2.4);dot(-22,-6,2.6,'#fff',INK,1.6);
    const F=[[9,s,14],[1,-s,14],[-7,s,13]],legs=(col,w)=>{for(const [x,k,l] of F)line('M'+(x-6)+' -11Q'+(x+4)+' -'+(22+k)+' '+(x+l-5)+' '+(-1-Math.max(0,k)),col,w)};
    legs(INK,10);path('M-17 -19Q-4 -27 10 -18Q14 -8 -2 -4L-15 -4Z','#8fcf5a',INK,3);legs('#8fcf5a',5.4);
    const up=Math.sin(t*1.6)*3,tip='M8 -16Q15 -20 17 -28Q18 -33 '+(20+up)+' -36';line(tip,INK,10.4);line(tip,'#8fcf5a',5.6);dot(20.6+up,-37,1.8,'#e8ffc4');
    line('M-8 -19Q-10 -27 -3 -29',INK,10);line('M-8 -19Q-10 -27 -3 -29','#8fcf5a',5.4);flat('M-13 -16Q-3 -22 6 -16Q-4 -17 -11 -11Z','#c6ec77')
  },
  vac(t,step){oval(0,-6,24,9,'#39404f',INK,3.2);path('M-24 -8Q-23 -20 0 -21Q23 -20 24 -8Q0 0 -24 -8Z','#e8eef6',INK,3.2);flat('M-19 -10Q-17 -17 -2 -18Q-12 -13 -12 -8Z','#fff');dot(9,-13,4.6,'#4fd0a8',INK,2);dot(9,-13,1.8,Math.sin(t*4)>0?'#fff':'#2f8f6a');for(const x of [-13,11]){dot(x,1,4.200,'#5b6a80',INK,2.200);dot(x,1,1.300,'#dbe4ef')}local(25,-2,1,t*9,()=>{for(let a=0;a<3;a++)line('M0 0L'+(Math.cos(a*2.094)*8).toFixed(1)+' '+(Math.sin(a*2.094)*8).toFixed(1),INK,4.400);for(let a=0;a<3;a++)line('M0 0L'+(Math.cos(a*2.094)*7).toFixed(1)+' '+(Math.sin(a*2.094)*7).toFixed(1),'#ffcf45',2)});googly(-4,-14,3.6)},
  cloud(t){
    local(0,-66+Math.sin(t*1.8)*3,1,0,()=>{for(let i=0;i<5;i++){const k=(t*1.3+i*.21)%1;c.save();c.globalAlpha=1-k*.6;line('M'+(-16+i*8)+' '+(12+k*48)+'V'+(19+k*48),'#86dcff',3.2);c.restore()}
    {const k=(t*.45)%1;if(k<.6){const y=12+k/.6*58;path('M0 '+(y-9)+'Q8 '+(y+2)+' 0 '+(y+6)+'Q-8 '+(y+2)+' 0 '+(y-9)+'Z','#8fe0ff',INK,2)}}
    dot(22,2,11,'#7d8aa2',INK,3.2);path('M-25 11Q-37 8 -32 -3Q-30 -11 -20 -10Q-16 -23 -2 -21Q11 -23 14 -11Q28 -13 30 -1Q31 11 20 11Z','#8d9ab0',INK,3.4);flat('M-26 1Q-26 -7 -16 -6Q-12 -17 0 -16Q-10 -10 -10 0Z','#b9c5d6');dot(-5,-2,2.2,INK);dot(9,-2,2.2,INK);path('M-1 6Q2 2 5 6',null,INK,2.2)})
  },
  egg(t){
    // It cracks a little more every five waves. After wave 20 the wait is over.
    const n=overlay==='locker'?1:Math.min(4,Math.floor((game.wave-1)/5)),shake=n?Math.sin(t*(9+n*5))*.05*n*(Math.sin(t*1.7)>.3?1:0):0;
    if(n===4){duckling(0,-17+Math.abs(Math.sin(t*4))*-3,1.05);path('M-17 -14L-12 -8L-7 -15L-1 -8L5 -15L10 -8L16 -14Q18 1 0 1Q-18 1 -17 -14Z','#fff4d9',INK,3);dot(-7,-4,2.4,'#7fc7b2');dot(6,-3,3,'#7fc7b2');return}
    local(0,0,1,shake,()=>{path('M-17 -14Q-15 -38 0 -39Q15 -38 17 -14Q17 1 0 1Q-17 1 -17 -14Z','#fff4d9',INK,3.2);flat('M-12 -15Q-11 -31 -2 -34Q-6 -22 -5 -10Z','#fff');for(const [x,y,r] of [[7,-25,3.4],[-7,-8,3],[9,-10,2.6],[-2,-20,2]])dot(x,y,r,'#7fc7b2');
      if(n>0)line('M-16 -21L-10 -17L-5 -23L0 -18',INK,2);if(n>1)line('M0 -18L5 -24L10 -18L16 -22',INK,2);if(n>2){path('M-5 -23L0 -18L5 -24L2 -31L-4 -30Z','#2a2430',INK,1.6);dot(0,-25,2,'#fff')}})
  },
  pixel(t,step){local(0,Math.abs(Math.sin(step))*-4,1,0,()=>pixels(pixelDuck,4.4))},
  pigeon(t,step){
    const s=Math.sin(step)*4,n=Math.sin(step*2)*2.5;for(const k of [s,-s]){line('M0 -8L'+k+' 0L'+(k+6)+' 0',INK,4.6);line('M0 -8L'+k+' 0L'+(k+6)+' 0','#f0788c',2)}
    path('M-29 -14L-12 -26Q2 -33 12 -24Q16 -9 0 -6Q-12 -5 -29 -14Z','#8c97ad',INK,3);path('M-24 -16Q-8 -26 4 -18Q-4 -9 -24 -16Z','#6a7590',INK,2.2);line('M-14 -18L-9 -13M-7 -20L-2 -14','#3f4860',2.4);
    path('M3 -23L'+(7+n)+' -37Q'+(14+n)+' -44 '+(20+n)+' -37L15 -20Z','#4fae8e',INK,2.8);dot(14+n,-38,7.4,'#8c97ad',INK,2.8);path('M'+(20+n)+' -39L'+(29+n)+' -35L'+(20+n)+' -34Z','#ffd27a',INK,2);dot(16+n,-39,3,'#ff8c3a',INK,1.4);dot(16.4+n,-39,1.2,INK)
  }
};
function palSprite(kind,x,y,s,t=0,step=0,face=1){
  const art=palArt[kind];if(!art)return;
  oval(x,y,26*s,6*s,'#0d2d3080');local(x,y,s,0,()=>{c.scale(face,1);art(t,step)})
}
// ---------- Following you about ----------
const pal={x:-1,y:0,step:0,face:1,wait:0,talk:9,scale:0,kind:''};
const palPace={duck:175,ceo:175,pixel:190,pigeon:165,snail:7,hand:155,vac:130,cloud:140};
function movePal(g,dt,P=pal,p=g.player,outfit=g.outfit,mine=true){
  const kind=outfit?.pal,S=g.scale;if(!palArt[kind])return P.kind='';
  tickPet(P,dt||0);
  const x=Math.max(28*S,p.x-(['duck','ceo'].includes(kind)?72:62)*S),y=clamp(p.y+7*S,g.top,g.end+8*S);
  if(P.kind!==kind||P.scale!==S||P.x<0||P.x>g.W){Object.assign(P,{x,y,kind,scale:S,wait:0,joy:0,say:null});return}
  if(!dt)return;
  const dx=x-P.x,dy=y-P.y,far=Math.hypot(dx,dy),pace=palPace[kind]*S;
  if(P.joy>0&&P.act==='save'){}
  else if(!palPace[kind]){
    // Nobody has ever seen them do it.
    P.wait=far>120*S?P.wait+dt:0;if(P.wait>1.1){Object.assign(P,{x,y,wait:0})}
    P.face=p.x>=P.x?1:-1
  }else if(far>(kind==='snail'||kind==='gordon'?3:16)*S){
    const go=Math.min(far,pace*dt*(far>170*S&&kind!=='snail'&&kind!=='gordon'?2:1));P.x+=dx/far*go;P.y+=dy/far*go;P.step+=go/S*.16;if(Math.abs(dx)>3*S)P.face=Math.sign(dx)
  }else P.face=1;
  if(mine&&g.mode==='fight'&&!P.say&&(P.talk-=dt)<=0){
    P.talk=(palPace[kind]?18:45)+Math.random()*22;if(kind==='egg')fx(1400,1400,.018,.07,'sine');
    const lines=geoffrey(g.outfit)&&g.outfit.body==='duck'?['Father?','Quack, sir.']:palLines[kind];
    pop(P.x,P.y-62*S,lines[Math.floor(Math.random()*lines.length)],'#fff7da',20,1.3)
  }
}
const drawPal=g=>drawPet(g,pal);
// ---------- Full Duck ----------
const duckSkin=['#ffd83a','#f0a51e','#fff489'];
function duckLeg(x,phase){
  const foot=-phase*8,y=-7-Math.max(0,phase)*4;
  local(x,0,1,0,()=>{line('M0 -24L'+foot+' '+y,INK,10);line('M0 -24L'+foot+' '+y,'#ff8c28',5);path('M'+(foot-6)+' '+(y+1)+'L'+(foot+4)+' '+(y-3)+'L'+(foot+17)+' '+(y+3)+'L'+(foot+10)+' '+(y+5)+'L'+(foot+12)+' '+(y+8)+'H'+(foot-6)+'Z','#ff8c28',INK,3)})
}
function duckBody(){
  path('M-17 -33L-43 -48Q-41 -33 -34 -27L-41 -25Q-28 -14 -10 -20Z','#f0a51e',INK,3.4);
  path('M-24 -38Q-23 -61 3 -63Q24 -60 25 -39Q23 -19 1 -18Q-22 -19 -24 -38Z',duckSkin[0],INK,3.8);
  flat('M-19 -36Q-20 -25 -3 -21Q12 -20 19 -28Q4 -24 -8 -32Q-14 -38 -12 -52Q-18 -46 -19 -36Z',duckSkin[1]);oval(12,-40,8,13,duckSkin[2])
}
function duckHead(o,aim){
  const her=lottie(o);
  if(o.hat==='none')path('M-5 -26Q-16 -37 -10 -46Q-5 -43 -2 -36Q-1 -48 8 -50Q8 -40 7 -27Z',duckSkin[0],INK,3.2);
  path('M-28 -2Q-28 -30 2 -31Q30 -29 30 -2Q28 27 0 28Q-26 26 -28 -2Z',duckSkin[0],INK,4);flat('M-23 -4Q-22 20 0 24Q12 24 19 19Q-3 19 -10 5Q-15 -7 -12 -22Q-22 -16 -23 -4Z',duckSkin[1]);
  // The beard stays. It is still James in there.
  if(!her&&o.beard==='none'){const [shade,shine]=o.style==='bald'?ownHair.james:hairTone(o);path('M-6 12Q4 17 14 15L31 16Q30 29 20 35L15 31L8 36L3 30L-4 30Q-8 21 -6 12Z',shade,INK,2.8);line('M2 21L5 26M14 22L15 28M22 21L20 27',shine,2)}
  const iris=eyeColors[o.survivor];
  oval(7,-5,7.6,9.6,'#fff',INK,2.6);oval(22,-6,5.6,8.4,'#fff',INK,2.4);
  if(o.face==='sleep')for(const [x,r] of [[7,8],[22,6]])path('M'+(x-r)+' -5Q'+x+' -19 '+(x+r)+' -5Z',duckSkin[1],INK,2.2);
  oval(9.5,-3+aim*3,4,5.8,iris,INK,1.6);oval(24,-4+aim*3,3,5,iris,INK,1.4);dot(10,-3+aim*3,2,INK);dot(24.4,-4+aim*3,1.7,INK);dot(11,-6+aim*3,1.3,'#fff');
  if(her)line('M0 -11L-5 -15M4 -14L1 -19M20 -14L20 -19M25 -14L29 -18',INK,2.4);
  if(['focus','grit'].includes(o.face))line('M-1 -18L13 -13M19 -13L29 -18',INK,3.6);
  if(her)oval(-3,8,6,3.4,'#ff6c5c66');
  path('M12 7Q25 0 44 5Q53 8 50 13Q41 16 29 15Q18 17 12 13Z','#ff8c28',INK,3.2);path('M16 15Q29 18 42 15Q39 22 28 22Q18 21 16 15Z','#d9621a',INK,2.6);flat('M18 8Q28 4 38 7Q28 7 19 10Z','#ffc07a');dot(40,8,1.3,INK);
  glasses(o);
  if(o.hat!=='none'&&o.hat!=='duck')headwear({...o,style:'bald'},duckSkin)
}



;
// ../survival/silly.js

// Art for the silly guns, the skins that change during a run, and everything worn on the back.
const skinNow=()=>suits[game.outfit?.body]?suits[game.outfit.body].skin:complexions[game.outfit?.skin]||complexions.sun;
const heatNow=()=>game.mode==='fight'&&game.gun.toast?game.heat:0;
const heatTone=h=>h<.5?'#ffe6b0':h<=.9?'#ffb52b':'#5a3626';
function slice(x,y,s,tone='#ffcf7d'){local(x,y,s,0,()=>{path('M-8 7V-3Q-11 -9 -4 -9H5Q11 -9 8 -3V7Z','#b8743a',INK,2.4);flat('M-6 5V-3Q-7 -7 -3 -7H4Q7 -7 6 -3V5Z',tone)})}
function banana(x,y,s,a=0){local(x,y,s,a,()=>{path('M-13 -6Q-9 9 7 8Q15 7 15 1Q4 3 -3 -4Q-7 -8 -8 -11L-12 -11Z','#ffe14d',INK,2.6);line('M-9 -5Q-3 5 9 4','#fff6b0',2);dot(-10,-10.6,1.8,'#6b4a26');dot(14.4,3,1.6,'#6b4a26')})}
function glove(x,y,s){local(x,y,s,0,()=>{path('M-10 -8Q-3 -15 8 -13Q18 -11 17 0Q17 11 5 12H-9Q-13 2 -10 -8Z','#e8393f',INK,3);path('M-6 -9Q-1 -16 6 -11Q8 -4 0 -3Q-7 -3 -6 -9Z','#ff5e5e',INK,2.2);line('M9 -8Q14 -5 13 2','#ffaaa2',2.4);rect(-15,-8,7,19,'#fff4dc',INK,2.6,2)})}
const zig=(x,X,n=6,h=6)=>{let d='M'+x+' 0';for(let i=1;i<=n;i++)d+='L'+(x+(X-x)*i/n)+' '+(i===n?0:i%2?-h:h);return d};
const bill=(x,y,a)=>local(x,y,1,a,()=>{rect(-9,-5,18,10,'#8ee06a',INK,1.8,1.5);dot(0,0,3,'#d6ffc0');rect(-7,-3.4,3,1.6,'#3f8a3c');rect(4,1.8,3,1.6,'#3f8a3c')});
Object.assign(gunLooks,{
  18:{base:['#ffc797','#ffe2ba','#e88f5f','#ffc797'],mount:{scope:[4,-17],laser:[14,11],mag:[-9,12]},draw(box,m,l,d,w,tip,own){
    // Point, thumb up, make the noise
    const tone=m==='#ffc797'?skinNow():[m,d,l],kick=game.mode==='fight'&&!overlay?game.kick*60:0;
    path('M-11 -4Q-13 9 -4 13H7Q13 10 12 4L9 -4Z',tone[0],INK,3);path('M-6 -4L-8 '+(-17+kick)+'Q-4 '+(-22+kick)+' 0 '+(-17+kick)+'L3 -4Z',tone[0],INK,3);
    path('M-2 -6H'+(tip-3)+'Q'+(tip+3)+' -5 '+(tip+2)+' -1Q'+(tip+1)+' 3 '+(tip-4)+' 3H4Z',tone[0],INK,3);line('M4 -3.4H'+(tip-6),tone[2],2.2);path('M'+(tip-3)+' -4H'+(tip+1)+'V0H'+(tip-4)+'Z','#fff1e4',null);
    line('M4 5Q10 4 10 8M2 9Q8 8 8 12',tone[1],2.6)
  }},
  19:{base:['#b9c6d6','#f2f8ff','#5b6a80','#d9433a'],mount:{scope:[-8,-22],laser:[14,16],mag:[-4,20]},draw(box,m,l,d,w,tip){
    const h=heatNow();path('M-10 8H2L-3 23H-15Z',d,INK,3);
    for(const y of [-7,5])slice(tip-5+Math.min(4,h*5),y+2,.72,heatTone(h));
    path('M-26 -10Q-25 -17 -16 -17H'+(tip-14)+'Q'+(tip-6)+' -17 '+(tip-6)+' -9V8Q'+(tip-6)+' 14 '+(tip-13)+' 14H-18Q-26 14 -26 7Z',m,INK,3.4);flat('M-22 -9Q-21 -13 -15 -13H'+(tip-15)+'V-9H-20Z',l);
    if(h)glow(tip-7,-1,20,h>.9?'#ff3d1f99':'#ff9a3a88');rect(tip-11,-12,6,9,h?'#ff7a2c':'#39404f',INK,2,1.5);rect(tip-11,1,6,9,h?'#ff7a2c':'#39404f',INK,2,1.5);
    rect(-18,-4,4,13,'#39404f',INK,1.6,2);rect(-20.5,-3+Math.min(8,h*9),9,5,w,INK,2,2);dot(0,2,4.6,d,INK,2);seg(0,2,2.6,-.6,'#fff',1.6);path('M-26 4Q-37 6 -36 16',null,INK,4.6);path('M-26 4Q-37 6 -36 16',null,'#5b6a80',1.8)
  }},
  20:{base:['#4aa64e','#a9ef8c','#235c33','#ffd257'],mount:{scope:[-10,-21],laser:[18,13],mag:[-2,18]},draw(box,m,l,d,w,tip){
    path('M-9 6H4L0 23H-13Z',d,INK,3);
    dot(2,-10,8,'#e8f7d8',INK,2.8);dot(2,-10,4.2,'#8ee06a',INK,1.8);line('M8 -15Q18 -18 23 -9','#8ee06a',4.4);
    path('M-28 -9H'+(tip-12)+'L'+(tip-6)+' -4V7H-22Q-29 5 -28 -9Z',m,INK,3.4);rect(-23,-6,36,3,l);label('$',-14,3,13,w,INK,2.6);
    rect(tip-14,-9,12,16,d,INK,2.6,2);const t=nowish(),k=Math.sin(t*5)*.12;bill(tip+3,-1,k);dot(3,2,3.4,w,INK,1.8)
  }},
  21:{base:['#ffe14d','#fff6b0','#d9a21f','#6b4a26'],mount:{scope:[-4,-20],laser:[18,12],mag:[-4,17]},draw(box,m,l,d,w,tip){
    path('M-10 4H3L0 21H-13Z',w,INK,3);
    path('M-36 -13L-30 -17Q-20 -5 0 -5Q18 -5 '+(tip-3)+' -13L'+(tip+2)+' -6Q'+(tip-8)+' 11 2 11Q-26 11 -36 -13Z',m,INK,3.4);line('M-29 -9Q-16 3 2 3Q18 3 '+(tip-6)+' -5',d,2.4);line('M-24 -9Q-12 -1 2 -1.4',l,2.6);
    path('M-38 -12L-33 -19L-28 -16L-32 -9Z',w,INK,2.4);dot(tip-1,-9,4.4,'#3a2a1c',INK,2.4);rect(-3,8,8,5,'#6b4a26',INK,2,1)
  }},
  22:{base:['#5a6f96','#b7cbe8','#2b3650','#ffcf45'],mount:{scope:[-14,-20],laser:[8,14],mag:[-6,17]},draw(box,m,l,d,w,tip){
    path('M-10 6H3L-1 22H-14Z',d,INK,3);
    const out=game.gun.id===22&&game.mode==='fight'&&(game.cool>.12||!game.ammo[22]);
    if(!out){line(zig(16,tip-14,5,6),INK,5.4);line(zig(16,tip-14,5,6),'#cfd9e6',2.4);glove(tip-6,-1,.9)}else line('M16 0L26 5',INK,5);
    path('M-28 -12H16V12H-28Z',m,INK,3.4);rect(-24,-9,36,4,l);star(-14,3,7,w);rect(12,-9,7,18,d,INK,2.6,2);line('M-28 -4L-38 -9V8L-28 5Z',INK,3);flat('M-28 -3L-36 -7V6L-28 4Z',d)
  }}
});
Object.assign(handSpots,{18:20,19:24,20:26,21:26,22:24});
Object.assign(newModIcons,{
  golden:'<path fill="#b8743a" d="M9 50V25Q0 9 17 8H41Q58 9 49 25V50Z"/><path fill="#ffb52b" d="M15 44V25Q9 14 19 14H39Q49 14 43 25V44Z" stroke="none"/><path fill="#fff3a8" d="M29 19L32 27L40 28L34 33L36 41L29 36L22 41L24 33L18 28L26 27Z" stroke-width="2"/>',
  bunch:'<path fill="#ffe14d" d="M10 8Q8 38 34 50Q40 48 38 43Q20 34 18 8Z"/><path fill="#ffd12e" d="M18 6Q22 32 48 38Q53 34 49 30Q30 24 27 6Z"/><path fill="#6b4a26" d="M12 3H28V11H12Z"/>',
  spring:'<path d="M6 46L16 12L24 46L34 12L42 46L52 12" stroke-width="8"/><path d="M6 46L16 12L24 46L34 12L42 46L52 12" stroke="#cfd9e6"/>'
});
// Projectiles, drawn at the bullet and looking along its flight
const sillyShot={
  18(b,t){const s=Math.min(1,b.life*14);local(-6,0,s,0,()=>{c.scale(Math.cos(b.angle||0)<0?-1:1,1);label('pew',0,0,17,b.charged?'#d9ccff':'#fffdf0',INK,4)})},
  19(b,t){const hot=b.done===1;if(hot)glow(0,0,26,'#ffd25799');if(b.done===2)glow(0,0,22,'#ff5a1f88');local(0,0,.86,t*.2+(b.shell?.left||0),()=>slice(0,0,1,['#ffe6b0','#ffb52b','#4a2d20'][b.done||0]))},
  20(b,t){local(0,0,.95,0,()=>{bill(0,0,Math.sin(t*.6)*.4);line('M-14 -4H-24M-14 3H-28','#c9ffb0a0',2)})},
  21(b,t){if(b.peel)glow(0,0,20,'#fff3a888');banana(0,0,.8,t*.28)},
  22(b){const l=Math.min(120,b.life*b.speed*.9);if(l>12){line(zig(-l,-12,8,5),INK,5);line(zig(-l,-12,8,5),'#cfd9e6',2.2)}glove(0,0,.95)}
};
const sillySound={
  18(){const k=.9+Math.random()*.25;fx(1500*k,420*k,.13,.11,'triangle');fx(2100*k,700*k,.05,.08,'sine')},
  19(d){fx(520,980,.12,.07,'triangle');fx(2600,900,.18,.09,'noise');if(d===1)fx(1568,2093,.09,.28,'sine',.04);if(d===2)fx(600,90,.2,.24,'noise')},
  20(){fx(3600,1500,.2,.07,'noise');if(once('till',260)){fx(1760,1760,.05,.16,'sine',.03);fx(2349,2349,.045,.2,'sine',.08)}},
  21(){fx(330,170,.17,.12,'triangle');fx(1500,500,.12,.07,'noise')},
  22(){fx(180,620,.2,.16,'triangle');fx(900,300,.12,.07,'noise');fx(140,50,.2,.12,'triangle',.05)}
};
function peelArt(x,y,s,t=1){local(x,y-Math.max(0,.25-t)*90*s,s,0,()=>{oval(0,1,15,4,'#0d2d3080');for(const [a,l] of [[-1.25,15],[-.1,13],[1.2,15],[2.7,11]])local(0,-4,1,a,()=>path('M-3 0Q'+l*.6+' -7 '+l+' 3Q'+l*.5+' 1 -2 4Z','#ffe14d',INK,2.2));dot(0,-5,3,'#8a5a2b',INK,1.8)})}
function litter(g){
  const S=g.scale;
  for(const p of g.peels)peelArt(p.x,g.foot(p.lane)-1,S*1.05,p.t);
  for(const o of g.coins){
    const k=o.t,x=o.x0+(o.x-o.x0)*k,y=o.y0+(o.y-o.y0)*k-120*S*4*k*(1-k)*.5;if(o.left<2.2&&Math.sin(o.left*22)>0)continue;
    if(k>=1){oval(x,y+2,17*S,5*S,'#0d2d3080');glow(x,y-8*S,30*S,'#b5f25266')}
    local(x,y-9*S+Math.sin(g.time*4+o.x)*2,S,-.12,()=>{bill(0,4,0);bill(1,0,.05);bill(0,-4,-.04)})
  }
  if(g.stub){const y=g.foot(g.stub.lane)-g.row*.42;c.save();c.globalAlpha=.65+.35*Math.sin(g.time*20);rect(g.line-34*S,y-g.row*.5,68*S,g.row,null,'#ffd257',6*S,12);glow(g.line,y,70*S,'#ffd25788');c.restore();label('HOLD!',g.line,y-g.row*.62,22*S,'#ffe27a',INK,4)}
  const fruit=bananas[placeOf()];
  if(g.mode==='fight'&&fruit&&!g.nana&&!stat('banana.'+placeOf()))banana(g.W*fruit[0],g.top*fruit[1]+Math.sin(g.time*2)*2,.92*S,-.3+Math.sin(g.time*1.4)*.12)
}
// How done the toast is, next to the crosshair
function toastDial(g,x,y){
  if(!g.gun.toast||!g.heat||g.mode!=='fight')return;
  const h=g.heat,at=v=>-PI/2+Math.min(1,v/1.7)*TAU,arc=(a,b,col,w)=>{c.beginPath();c.arc(x,y,29,a,b);paint(null,col,w)};
  arc(0,TAU,'#101926b0',9);arc(at(.5),at(.9),'#ffb52b88',5);arc(at(0),at(h),heatTone(h)==='#5a3626'?'#ff5a3c':heatTone(h),5.4);
  if(h>=.5&&h<=.9)label('NOW',x,y-46,20,'#ffd257',INK,4)
}
// ---------- Skins that change as the run goes on ----------
// Lights up at once, and takes a second to cool down.
const lava={n:0,at:0};
function lavaStage(){
  const want=Math.min(5,Math.floor(game.combo/10)),t=game.time;
  if(want>=lava.n||t<lava.at)return lava.at=t,lava.n=want;
  while(lava.n>want&&t-lava.at>=.2){lava.n--;lava.at+=.2}
  return lava.n
}
const liveStage=key=>overlay==='locker'?5:key==='overgrown'?Math.min(5,Math.floor(game.kills/100)):key==='meltdown'?lavaStage():Math.min(5,Math.floor((game.wave-1)/5));
const liveSkins={
  infest(gun,end,n){
    const t=nowish(),kick=game.mode==='fight'&&!overlay?game.kick*30:0,load=game.mode==='fight'&&!overlay&&game.gun===gun&&game.reload;
    const many=(gun.id===14||gun.id>2&&gun.id!==18?[2,3,4,5,7,10]:[2,2,3,5,7,10])[n],step=(end+22)/Math.max(1,many>5?5:many);
    for(let i=0;i<many;i++){
      const row=i>=5?1:0,x=(gun.id<3?-4:gun.id===22?31:11)+(i%5+.5)*(end-(gun.id<3?-4:gun.id===22?31:8))/Math.max(1,Math.min(5,many))+row*4;let y=-9-row*8-Math.abs(Math.sin(t*3+i*1.7))*1.4-kick*(1+i%3*.5);
      // One always falls off when you reload, and climbs back on.
      if(load&&i===many-1)y+=Math.sin(Math.min(1,game.reload/gun.reload)*PI)*24;
      duckling(x,y,i?.42:.54)
    }
    // Somebody is hiding underneath
    if(gun.id>2&&gun.id!==18)for(const q of [0,6])line('M'+(end-16+q)+' 7V'+(12+Math.sin(t*4+q)*1)+'L'+(end-20+q)+' 13','#ff8c28',2.4)
  }
};
// ---------- Worn on the back ----------
const sheath=(d,col)=>{line(d,INK,9);line(d,col,5)};
const backArt={
  pack(t){rect(-39,-61,27,37,'#e2574c',INK,3.6,9);rect(-42,-43,21,18,'#c23f3a',INK,3,6);rect(-37,-57,19,6,'#ff8a78',null,0,3);line('M-38 -36H-25','#ffd257',2.4);dot(-25,-35,2.2,'#ffd257',INK,1.4);path('M-29 -61Q-27 -69 -20 -62',null,INK,3.4)},
  ruck(t){rect(-43,-69,33,47,'#77864b',INK,3.6,6);rect(-52,-81,50,15,'#b09a68',INK,3.4,7);dot(-49,-73.500,6,'#d8c690',INK,2.200);dot(-49,-73.500,2.200,'#8a7444');line('M-37 -78V-67M-17 -78V-67','#5a4a2c',3.4);rect(-47,-49,18,24,'#5f6d3b',INK,3,3);rect(-47,-51,18,8,'#8fa05a',INK,2.6,2);rect(-26,-45,12,18,'#66743f',INK,2.6,2);dot(-38,-39,2,'#d9c27a',INK,1.3);local(-13,-30,1,.2,()=>{rect(-5,-2,11,17,'#8b9a5a',INK,2.6,4);rect(-3,-6,7,5,'#39404f',INK,2,1)})},
  sport(t){local(-32,-41,1,-.62,()=>{path('M-14 -13Q-1 -30 13 -13',null,INK,7);path('M-14 -13Q-1 -30 13 -13',null,'#fff',2.8);path('M-26 -14H24Q34 -12 34 0Q34 13 24 14H-26Q-36 12 -36 0Q-36 -12 -26 -14Z','#3f7fd6',INK,3.6);for(const x of [-25,22])line('M'+x+' -12Q'+(x+(x<0?-5:5))+' 0 '+x+' 12','#24518f',3);rect(-13,-2,25,13,'#24518f',INK,2.400,2);line('M-22 -8H20','#e8eef6',2.600);dot(17,-8,2.400,'#ffd257',INK,1.400)});line('M-37 -21L6 -58',INK,4)},
  pouch(t){const b=Math.sin(t*2.2)*2;local(-28,-52+b,1,Math.sin(t*1.3)*.08,()=>{c.scale(-1,1);path('M-13 14Q-17 -14 0 -15Q16 -14 13 14Z','#ffd83a',INK,3);dot(5,-3,3,INK);dot(6,-4,1,'#fff');path('M10 0Q20 -2 23 3Q18 7 9 6Z','#ff8c28',INK,2.4);path('M-3 -15Q-6 -23 1 -24Q1 -19 4 -15',"#ffd83a",INK,2.2)});path('M-46 -45Q-29 -35 -10 -46L-13 -25Q-28 -17 -43 -25Z','#8f6bd0',INK,3.4);line('M-40 -36Q-28 -30 -16 -37','#c9b0f5',2.4);star(-29,-29,5,'#ffe27a')},
  spare(t,g){
    const G=typeof game==='object'?game:null,id=G?[...gunOrder].reverse().find(i=>G.ammo[i]!==undefined&&i!==G.gun.id&&i!==18)??4:4,gun=G?G.arsenal[id]:guns[4];
    local(-25,-50,.86,-2.15,()=>{c.scale(1,-1);fittedGun({...gun,charged:false,pair:false})});line('M-32 -66L4 -37',INK,5);line('M-32 -66L4 -37','#7a5a3a',2.4)
  },
  katana(){local(-25,-51,1,.98,()=>{c.scale(-1,1);sheath('M-37 3Q-6 -5 21 -1','#8f2430');line('M-34 1Q-6 -7 18 -3','#d9505a',1.6);rect(20,-8,5,14,'#ffcf45',INK,2.4,2);rect(25,-5,22,8,'#2b3042',INK,2.8,3);for(const x of [29,35,41])path('M'+x+' -1L'+(x+2.4)+' -3.6L'+(x+4.8)+' -1L'+(x+2.4)+' 1.6Z','#fff4dc',null);line('M-4 2Q-3 11 3 12','#ffcf45',3)})},
  sword(){
    // The house crest is a duck. It has always been a duck.
    local(-31,-57,1,.95,()=>{c.scale(-1,1);sheath('M-40 0H18','#3b5f8f');rect(-42,-5,9,10,'#e8b23c',INK,2.4,2);path('M18 -13Q23 -4 18 0Q23 4 18 13L25 12Q28 0 25 -12Z','#e8b23c',INK,2.6);rect(25,-4,17,8,'#7a3d8f',INK,2.6,2);dot(45,0,5,'#4fe0c8',INK,2.4)});
    dot(-34,-40,20,'#c9d4e2',INK,3.8);dot(-34,-40,15.5,'#2f8f86',INK,2.2);for(let a=.4;a<TAU;a+=1.047)dot(-34+Math.cos(a)*17.9,-40+Math.sin(a)*17.9,1.5,'#5b6a80');duckling(-36,-37,.72)
  },
  exit(t){
    for(const y of [-57,-31]){rect(-22,y,18,7,'#8b95a8',INK,2.8,2);dot(-17,y+3.5,1.4,INK)}
    c.translate(-6,6);
    const k=t%11,open=k>8?Math.min(1,(k-8)*5,(11-k)*7):0;
    rect(-49,-78,37,58,'#5b6473',INK,3.6,2);rect(-45,-74,29,50,'#11161f');
    if(open){local(-30,-51,.62,0,()=>{dot(0,0,19,'#9ed659',INK,4);dot(-6,-3,6,'#fff7c0',INK,2.4);dot(8,-3,6,'#fff7c0',INK,2.4);dot(-6,-3,2.2,INK);dot(8,-3,2.2,INK);oval(1,9,4,5,'#3c2431',INK,2)})}
    const w=29*(1-open*.72);rect(-45,-74,w,50,'#d9433a',INK,3,1);rect(-45+w*.14,-70,w*.7,17,'#b92f2c',null);rect(-45+w*.66,-49,w*.26,5,'#e8edf4',INK,1.8,1);
    rect(-54,-93,35,14,'#2fae5a',INK,3,2);label('EXIT',-36.5,-85.6,11.5,'#eafff0',null)
  },
  case(t,g){
    c.translate(-5,0);
    const s=Math.sin((g?.player?.walk>.3?0:t)*7)*4;for(const [x,k] of [[-37,s],[-21,-s]]){line('M'+x+' -27L'+(x+k)+' -15',INK,6);line('M'+x+' -27L'+(x+k)+' -15','#ffc797',2.6);rect(x+k-6,-17,10,5,'#fff',INK,2,2)}
    rect(-52,-67,41,41,'#9a6238',INK,3.6,5);rect(-52,-60,41,5,'#c98a52');rect(-52,-35,41,4,'#6f4326');path('M-38 -67V-74H-25V-67',null,INK,4);rect(-46,-51,14,9,'#4fb4f2',INK,1.8,1);local(-23,-46,1,.3,()=>rect(-7,-6,13,11,'#ffd257',INK,1.8,5));local(-41,-39,.55,0,()=>path(heartPath,'#ff5a7e',INK,3));label('SAD',-38.7,-46.3,6.5,'#fff',null)
  },
  david(){path('M-46 -58Q-48 -26 -28 -24Q-10 -26 -11 -58Z','#7cc6e8',INK,3.4);local(-31,-50,.74,-.08+Math.sin(dyeClock()*2)*.05,()=>{c.scale(-1,1);palArt.rock()});path('M-47 -45Q-29 -35 -10 -45L-13 -28Q-28 -20 -43 -28Z','#5aa7d0',INK,3.2);for(const [w,k] of [[8,INK],[4.4,'#ffb433']])line('M-13 -54Q-4 -62 7 -60M-13 -33Q-4 -28 6 -30',k,w);oval(-33,-31,4,3,'#fff6e2',INK,1.6);line('M-38 -33Q-28 -28 -19 -33','#c9efff',2.2)},
  house(t){
    path('M-62 -29H-6V-22H-20L-34 -13H-40L-44 -22H-62Z','#8a5a34',INK,3);line('M-58 -26.500H-10','#b98050',2);
    c.translate(-9,-3);c.scale(1.06,1.06);
    const k=t%9,out=k>5?Math.min(1,(k-5)*3,(9-k)*3):0,twin=geoffrey(game.outfit);
    rect(-24,-104,8,17,'#a8584a',INK,2.6,1);rect(-51,-73,42,48,'#fff1cf',INK,3.6,2);rect(-51,-49,42,4,'#e8c98a',INK,1.6);
    path('M-57 -71L-30 -97L-3 -71Z','#d9505a',INK,3.6);line('M-44 -77H-16','#ff8f8a',2.4);dot(-46,-90,5,'#dfe8f4',INK,2.2);line('M-46 -90L-42 -80',INK,2.4);
    dot(-30,-62,11,'#3c4a66',INK,2.8);
    // Somebody is always in
    if(!out)local(-30,-61,.86,Math.sin(t*1.7)*.08,()=>{c.scale(-1,1);dot(0,0,8.4,'#ffd83a',INK,2.6);dot(3,-2,1.9,INK);path('M6 0Q17 -2 18 3Q13 7 6 5Z','#ff8c28',INK,2.2);path('M-3 -8Q-5 -14 1 -13L2 -8Z','#ffd83a',INK,1.800)});
    if(out)local(-30,-62+(1-out)*10,.72,0,()=>{c.beginPath();c.arc(0,0,11,0,TAU);c.save();c.clip();c.scale(-1,1);oval(0,16,13,10,twin?'#7a5ac0':'#b0344a',INK,2.4);dot(0,-1,8,'#fdfcf6',INK,2.4);dot(3,-2,1.7,INK);path('M6 0L14 2L6 4Z','#ff9a2e',INK,1.6);if(twin)rect(-3,-5,12,4,INK);c.restore()});
    for(const x of [-46,-22]){rect(x,-43,9,9,'#8fd3ff',INK,2,1);rect(x-1,-34,11,4,'#a8683a',INK,1.6);dot(x+2,-35,2,'#ff6fa0');dot(x+7,-35,2,'#ffe14d')}rect(-34,-41,9,16,'#7a5ac0',INK,2.2,4);dot(-27.6,-32,1.1,'#ffd257')
  }
};
// What holds it on, drawn over the clothes: one strap across the chest, or two like a rucksack
const backStraps={katana:['#d9505a',1],sword:['#a8743a',1],spare:['#7a5a3a',1],sport:['#e8eef6',1],exit:['#ffd257',2],house:['#ff9ec4',2]};
function strapOn(key){
  const s=backStraps[key];if(!s)return;
  const d=s[1]===1?'M-13 -57Q3 -47 15 -31':'M-15 -44Q-12 -57 -3 -58Q5 -55 3 -43Q-2 -34 -16 -33';
  line(d,INK,7.4);line(d,s[0],3.8);if(s[1]===1)local(2,-46.5,1,.72,()=>rect(-3.4,-4.4,6.8,8.8,'#ffcf45',INK,2,1.4))
}
const backNotes={house:'If Geoffrey is with you, somebody else is at the window. Nobody explains who he is.'};



;
// ../survival/armoury.js

// The nine ordinary guns, and what every attachment looks like on every gun.
// Two rules: a gun keeps its own outline when it is fully fitted, and nothing covers the face of whoever holds it.
const BRASS='#f0b43c',GLASS='#59e2ff';
const plate=f=>f.fmj?'#ffc344':'#778faa';
// ---------- Sights. (0,0) is the point on top of the gun where the mount sits ----------
const optics={
  dot(){rect(-6,-3,13,4,'#293549',INK,2.2,1);path('M-6 -3V-10Q-6 -13 -3 -13H5Q8 -13 8 -10V-3Z','#6a2f3f',INK,2.6);flat('M-3.6 -9.6L1 -11.4H4L-3.6 -5Z','#a3505f');dot(1.4,-7.2,2,'#ff5a4d');dot(1.4,-7.2,.9,'#ffe1d9')},
  holo(){rect(-8,-3,18,4,'#293549',INK,2.2,1);path('M-6 -3V-9L-3 -12H7L9 -8V-3Z','#50647d',INK,2.4);rect(1,-9.6,5.6,5.4,GLASS,INK,1.6,1);line('M-3 -9H-1','#bad1e0',1.8)},
  slit(){rect(-9,-7,20,8,'#394c64',INK,2.4,2);rect(-5,-4.6,12,2.6,'#ff9a3a');line('M-6 -6H4','#8ea3bc',1.2)},
  tube(){for(const x of [-5,8])rect(x,-4,4,5,'#293549',INK,1.8);rect(-12,-9,28,6,'#50647d',INK,2.3,2);rect(-15,-10.5,7,9,'#425275',INK,2.2,2);rect(12,-11,9,10,'#394c64',INK,2.2,2);line('M-7 -7.4H10','#bad1e0',1.5);oval(21,-6,2,4,GLASS,INK,1.6)},
  long(){for(const x of [-9,11])rect(x,-4,5,5,'#293549',INK,2);rect(-16,-10,38,6.4,'#50647d',INK,2.4,2);path('M-14 -12H-24V-2H-14L-11 -5V-9Z','#425275',INK,2.3);path('M20 -10L30 -13.5H36V0H30L20 -3.6Z','#394c64',INK,2.4);rect(0,-14,7,5,'#a8c1ce',INK,2,1);line('M-9 -8.4H18','#bad1e0',1.6);rect(29,-11,2.6,8.6,'#ffbd43');oval(36.4,-6.8,2.4,5.6,GLASS,INK,1.8)},
  screen(){rect(-5,-3,12,4,'#293549',INK,2.2,1);path('M-9 -3V-13L-5 -16H11V-3Z','#394c64',INK,2.6);rect(-4,-12.4,11,7,'#17384a',INK,1.6,1);line('M1.5 -12V-6M-3 -9H6',GLASS,1.4)},
  // Finger Guns: a ring
  ring(){path('M-3.4 -.5H3.4V7H-3.4Z','#ffd257',INK,2);dot(0,-3,4.4,'#ff4e3d',INK,2);dot(-1.2,-4.4,1.2,'#ffd9cf')},
  // Banana: the sticker is the sight
  sticker(){oval(0,0,7.4,6,'#fff',INK,2,-.15);dot(0,0,3.3,null,'#2f74c9',1.6);line('M-5 0H5M0 -4.6V4.6','#2f74c9',1.2)},
  // Toaster: aimed through the toast
  toast(){local(0,-5,1,-.05,()=>{path('M-9 7V-4Q-12 -11 -5 -11H5Q12 -11 9 -4V7Z','#b8743a',INK,2.4);flat('M-6.4 6V-4Q-8 -8.6 -4 -8.6H4Q8 -8.6 6.4 -4V6Z','#ffcf7d');line('M0 -7V3M-5 -2H5','#7a4420',2)})},
  bell(){rect(-2,-3,4,4,'#293549',INK,1.8);path('M-8 -3Q-8 -12 0 -12Q8 -12 8 -3Z','#ffcf45',INK,2.4);line('M-4 -5Q-4 -9 0 -9.6','#fff3a8',1.8);dot(0,-13,1.8,'#d8dfe8',INK,1.5)},
  dish(){line('M0 2V-4',INK,4);path('M-8 -13Q-3 -2 9 -6Q2 -15 -8 -13Z','#ffd36a',INK,2.4);seg(0,-9,4,-15,INK,3.4);dot(4.6,-15.6,3,'#ff6b8e',INK,1.8)},
  coils(){rect(-10,-3,20,4,'#3c4252',INK,2,1);for(const x of [-6,0,6]){rect(x-2,-8,4,6,'#c8703a',INK,1.5,1);dot(x,-9.4,2.5,'#7dff8a',INK,1.5)}},
  sums(){path('M-8 1L-6 -10H8L10 1Z','#394c64',INK,2.4);rect(-4,-8.4,10,4,'#c9f0a0',INK,1.3);for(const x of [-3,1,5])rect(x-1,-2.8,2.4,2,'#e8eef6')},
  // The Quack Cannon can see perfectly well. It just needs the monocle.
  monocle(){dot(0,0,7,null,INK,5);dot(0,0,7,'#59e2ff40','#ffcf45',2.4);line('M5 5Q10 12 5 17','#ffcf45',1.6)}
};
// Which sight, and where it sits. Long guns carry it forward, clear of the chin.
const sightAt={0:['dot',10,-9],1:['holo',11,-9],2:['dot',13,-11],3:['tube',18,-8],4:['holo',12,-9],5:['holo',14,-11],6:['long',20,-8],7:['screen',18,-10],8:['screen',33,-14],
  9:['slit',14,-8],10:['slit',26,-10],11:['tube',16,-9],12:['dish',23,-7],13:['coils',2,-12],14:['monocle',0,0],15:['dot',14,-10],16:['tube',22,-8],17:['tube',20,-8],
  18:['ring',18,-1],19:['toast',25,-17],20:['sums',27,-9],21:['sticker',10,1],22:['bell',11,-13]};
const laserAt={0:[15,9],1:[30,7],2:[17,10],3:[34,9],4:[36,10],5:[37,9],6:[36,10],7:[45,9],8:[24,20],9:[18,11],10:[36,9],11:[12,9],12:[14,13],13:[26,11],14:[20,17],15:[15,11],16:[32,10],17:[34,9],18:[12,9],19:[12,17],20:[20,13],21:[18,13],22:[9,16]};
// ---------- Magazines ----------
// A box that hangs from (0,0). Extended makes it longer, dual tapes a second one alongside.
function clip(x,y,a,w,h,f,col){
  local(x,y,1,a,()=>{
    const H=h*(f.extended?1.45:1);
    if(f.dual){rect(-w*.92,2,w,H-1,'#43526a',INK,2.4,1.5);rect(-w*.92,H-3,w,4,plate(f),INK,1.6,1)}
    rect(0,0,w,H,col,INK,2.6,1.5);rect(0,H-3.4,w,4.4,f.extended||f.fmj?plate(f):col,INK,1.6,1);
    if(f.dual)rect(-w*.98,H*.5-1,w*2.02,4.6,'#ceb377',INK,1.4,1)
  })
}
const shells=(x,y,n,dx,dy,s=1)=>{for(let i=0;i<n;i++)local(x+i*dx,y+i*dy,s,0,()=>{rect(-1.9,-5,3.8,9,BRASS,INK,1.5,1);flat('M-1.4 -4Q0 -8 1.4 -4Z','#d9752f')})};
// ---------- The guns ----------
Object.assign(gunLooks,{
  0:{base:['#465573','#98acc3','#293649','#c2703d'],draw(box,m,l,d,w,tip,own,f){
    const g=f.extended?25:18;
    if(f.dual)local(-14,8,1,.13,()=>{rect(0,0,8,18,'#43526a',INK,2.4,2);rect(0,14,8,4,plate(f),INK,1.5,1)});
    path('M-9 0H6L'+(3-(g-18)*.15)+' '+g+'H'+(-11-(g-18)*.12)+'Z',d,INK,3);rect(-9,3,8,10,'#596578',null,1,1);if(f.extended||f.fmj)rect(-13,g-3,16,4.4,plate(f),INK,1.7,1);
    path('M5 5V10Q6 12 10 12H12Q17 11 16 5',null,INK,5);path('M5 5V10Q6 12 10 12H12Q17 11 16 5',null,d,1.8);
    box(tip-7,-10,4,6,d);box(-9,-10,5,5,d);box(-12,-7,tip+9,12,m,2.5);rect(-9,-5,tip+4,3,l,null,1,1);rect(4,-4,8,4,d);
    for(let i=-8;i<1;i+=3)seg(i,-3,i-1,2,INK,1.3);box(tip-4,-5,4,8,d)
  }},
  1:{base:['#465573','#98acc3','#293649','#3b4a63'],draw(box,m,l,d,w,tip,own,f){
    // All its weight hangs in front of the hand
    if(f.stock)path('M-12 -6H-36L-38 12H-31L-28 0H-12Z',w,INK,2.8);else{line('M-12 -4H-35V12M-35 5L-14 1',INK,6.6);line('M-12 -4H-35V12M-35 5L-14 1',m,2.4)}
    path('M-9 1H2L-3 18H-13Z',d,INK,3);
    clip(9,13,-.12,10,12,f,d);
    path('M0 2H29L23 14L9 18L5 9L0 7Z',w,INK,3);line('M10 14L21 11','#8ea3bc',1.8);dot(14,7.4,2,l,INK,1.4);
    box(tip-9,-5,9,8,d,1.5);path('M-13 -8H26L32 -3V3H-13Z',m,INK,3);rect(-10,-6,34,2.8,l);rect(2,-2,10,3.6,d);for(let x=15;x<25;x+=4)rect(x,-1.6,2,3.6,d);
    rect(-6,-11,30,3.4,d,INK,1.9,1)
  }},
  2:{base:['#a4b5cc','#e9faff','#273247','#c2703d'],draw(box,m,l,d,w,tip,own,f){
    // Far too much gun
    const g=f.extended?27:21;
    if(f.dual)local(-16,10,1,.13,()=>{rect(0,0,9,20,'#43526a',INK,2.4,2);rect(0,16,9,4,plate(f),INK,1.5,1)});
    path('M-11 1H9L6 '+g+'H-14Z',d,INK,3.2);line('M-6 6L-8 17M-1 6L-3 17','#4a5a75',2.2);if(f.extended||f.fmj)rect(-16,g-3,23,4.6,plate(f),INK,1.7,1);
    path('M7 5V11Q8 14 13 14H15Q21 13 20 5',null,INK,5.4);path('M7 5V11Q8 14 13 14H15Q21 13 20 5',null,m,2);
    path('M-15 -10H'+(tip-11)+'L'+tip+' -5V5H-9L-15 1Z',m,INK,3.2);rect(-12,-8,tip-2,3,l,null);
    path('M-15 -10L-19 -14L-12 -13Z',d,INK,2);for(let i=-11;i<-1;i+=3.4)seg(i,-4,i-1.6,1,INK,1.7);
    rect(4,-4.4,11,4.2,d,INK,1.4,1);for(let x=18;x<tip-10;x+=5)rect(x,-11.6,2.6,2.6,d,INK,1.2);path('M'+(tip-14)+' -10V-14H'+(tip-10)+'V-9Z',d,INK,1.8);
    line('M7 3.4H'+(tip-3),'#f7bc4a',2);dot(tip,0,2.8,'#0b1424')
  }},
  3:{base:['#465573','#a6b9d0','#293649','#b0622f'],draw(box,m,l,d,w,tip,own,f){
    // One long piece of walnut, one long thin barrel
    box(36,-4.6,tip-37,6,d,1.5);rect(38,-3.4,tip-41,1.6,l);path('M'+(tip-7)+' -4V-10L'+(tip-3)+' -4Z',d,INK,1.8);
    clip(9,5,0,13,7,f,d);
    path('M-42 -5H-16Q-8 -5 -3 -3H50Q51 4 45 6H6Q0 6 -4 11L-8 17H-16L-13 7L-20 6L-42 15Z',w,INK,3.2);line('M-37 -1H-16M8 1H42','#e09a5c',2.2);line('M-34 7L-22 3','#7a3f1c',1.8);
    path('M0 6Q2 14 9 8',null,INK,2.8);box(-43,-6,4,22,d,1);
    box(-9,-8,32,8,m,2);rect(-6,-6.4,25,2.4,l);rect(7,-4,9,3,d);
    if(!f.scope)path('M18 -8V-12H22V-8Z',d,INK,1.8)
  }},
  4:{base:['#46536c','#98acc3','#293649','#c2703d'],draw(box,m,l,d,w,tip,own,f){
    path('M-12 -5L-42 1V15L-36 15L-12 5Z',w,INK,3.2);line('M-35 5L-16 0','#e8a06a',2.2);box(-44,0,4,16,d,1);
    path('M-10 2H1L-4 18H-14Z',d,INK,3);path('M1 6Q3 13 8 7',null,INK,2.8);
    const curve=()=>{const k=f.extended?1:0;path('M6 5H18Q19 '+(17+k*4)+' '+(28+k*5)+' '+(25+k*8)+'L'+(19+k*3)+' '+(32+k*8)+'Q'+(7-k)+' '+(22+k*5)+' 6 5Z',d,INK,3);line('M11 9Q13 '+(19+k*4)+' '+(20+k*4)+' '+(26+k*7),'#52637f',2.2);if(f.extended||f.fmj)local(23+k*4,29+k*8,1,-.66,()=>rect(-7,-2.4,14,4.8,plate(f),INK,1.6,1))};
    if(f.dual)local(-9,1,1,.1,curve);curve();if(f.dual)local(10,17,1,-.32,()=>rect(-11,-2.4,22,5,'#ceb377',INK,1.4,1));
    box(42,-3.4,tip-46,6,d,1);path('M'+(tip-13)+' -4L'+(tip-10)+' -14H'+(tip-6)+'V-4Z',d,INK,2.2);path('M'+(tip-5)+' -5H'+tip+'L'+(tip+1)+' 5H'+(tip-5)+'Z',m,INK,2.6);
    box(20,-10,24,6,w,2);line('M23 -8H39','#e8a06a',1.6);path('M20 -4H44L42 6H20Z',w,INK,2.8);for(const x of [26,32,38])rect(x-1.4,-1.6,2.8,5,'#6e3a1a');
    path('M-14 -7Q-12 -10 -6 -10H20V6H-14Z',m,INK,3);rect(-10,-8,27,2.8,l);rect(3,-3.6,12,3.8,d);seg(9,-1.6,15,-1.6,l,1.8)
  }},
  5:{base:['#46536c','#9db2ca','#293649','#58708f'],draw(box,m,l,d,w,tip,own,f){
    box(-26,-5,16,6,d,1);path('M-22 -8H-44V14H-37L-25 4H-22ZM-38 -2V6L-30 0V-2Z',m,INK,2.8);line('M-40 -5H-25',l,2);
    path('M-9 2H2L-2 18H-13Z',d,INK,3);path('M2 6Q4 13 8 7',null,INK,2.8);
    clip(8,5,-.16,12,18,f,d);
    box(46,-3.4,tip-50,6,d,1);path('M'+(tip-16)+' -5L'+(tip-13)+' -14H'+(tip-10)+'V-5Z',d,INK,2);box(tip-6,-5,7,9.6,m,1);line('M'+(tip-3)+' -3V3',d,1.6);
    box(20,-8,27,14,w,2);rect(22,-6.4,22,2,l);for(const x of [24,31,38])rect(x,-1.6,5,4.4,'#0f1a2a',null,0,1);
    box(-13,-8,34,14,m,2);rect(-10,-3,8,5,d);rect(5,-3.6,11,4,d,INK,1.2);rect(-10,-6.6,27,2.2,l);
    rect(-10,-11.4,54,4,d,INK,2,1);for(let x=-7;x<42;x+=5)rect(x,-10.6,2.2,2,'#5b6d88')
  }},
  6:{base:['#46536c','#b2c4d8','#293649','#7f9150'],draw(box,m,l,d,w,tip,own,f){
    // The expensive one
    box(44,-5,tip-50,7,m,1.5);rect(46,-3.6,tip-54,1.8,l);box(tip-8,-7,9,11,d,1.5);line('M'+(tip-5)+' -5V2M'+(tip-2)+' -5V2','#6b7d98',1.4);
    clip(8,6,0,14,8,f,d);
    path('M-43 -8H-15L-5 -4H53L49 7H7L1 10L-3 19H-13L-12 9L-20 9L-43 16ZM-19 -2L-14 5L-8 5L-7 -1L-12 -3Z',w,INK,3.2);line('M-38 -4H-20M12 0H46','#bccb84',2.2);box(-46,-8,4,25,d,1);dot(-31,5,2,'#4d5a2e');
    path('M1 9Q4 15 9 9',null,INK,2.6);
    if(!f.bipod){seg(46,9,24,11,INK,5.4);seg(46,9,24,11,'#8ea3bc',2.2)}
    box(-8,-9,34,9,m,2);rect(-5,-7.4,28,2.4,l);rect(9,-4.4,10,3.2,d);
    rect(4,-11.4,30,3.4,d,INK,1.8,1)
  }},
  7:{base:['#46536c','#98acc3','#293649','#6f7f58'],draw(box,m,l,d,w,tip,own,f){
    path('M-14 -7H-42V13L-36 14L-26 5H-14Z',m,INK,3);line('M-38 -4H-18',l,2);box(-45,-8,4,23,d,1);
    path('M-9 2H2L-2 19H-13Z',d,INK,3);
    // The belt box is the magazine: extended makes it bigger, dual hangs a second one behind
    const big=f.extended?5:0;if(f.dual)rect(24,9,16,19+big,'#5a6845',INK,2.6,2);
    rect(5,7,26+big,20+big,'#697659',INK,3,2);rect(8,11,20+big,4,'#adac75');line('M11 '+(21+big)+'H'+(24+big),'#4d5a3c',2.2);if(f.fmj)rect(5,23+big,26+big,4.4,'#ffc344',INK,1.6,1);
    box(tip-20,-3.6,14,6.6,d,1);box(tip-7,-6,8,11,m,1.5);path('M'+(tip-16)+' -4V-13H'+(tip-12)+'V-4Z',d,INK,2);
    box(28,-8,tip-46,15,m,2);rect(30,-6.4,tip-51,2,l);for(let x=33;x<tip-20;x+=6)for(const y of [-1.4,3.2])dot(x+(y>0?3:0),y,1.6,'#0f1a2a');
    box(-16,-9,46,16,m,2);rect(-13,-7,30,2.8,l);
    shells(9,1.4,5,4.6,-.1,1);
    // Carrying handle, folded forward out of the way
    path('M30 -8L33 -15H48',null,INK,6);path('M30 -8L33 -15H48',null,d,2.4)
  }},
  8:{base:['#46536c','#98acc3','#293649','#58708f'],draw(box,m,l,d,w,tip,own,f){
    box(-40,-9,18,6,d,2);path('M-24 -10H-38Q-43 -9 -42 -2L-40 14H-33L-31 2H-24Z',m,INK,3);
    // Belt from the drum
    const R=12;if(f.extended){dot(-4,16,17,'#384461',INK,3);dot(-4,16,14.2,null,plate(f),2.4)}dot(-4,15,R,d,INK,3);dot(-4,15,R*.55,m,INK,1.8);dot(-4,15,2,l);if(f.dual){dot(-23,17,9,'#43526a',INK,2.6);dot(-23,17,3.6,plate(f),INK,1.6)}
    shells(7,18,5,4.2,-2.7,.95);
    const turn=typeof game==='object'&&game.mode==='fight'&&!overlay&&game.gun.id===8?(game.time*(game.kick>0?26:2))%1:0,X=24,E=tip;
    // Six barrels, with daylight between them
    rect(X,-13,E-X-2,26,'#0f1a2a',INK,2.4,2);for(let i=-1;i<4;i++){const y=-14+((i+turn)*8.6);if(y<-13.5||y>8)continue;rect(X,y+1,E-X,5.6,m,INK,1.8,1);rect(X+2,y+2,E-X-5,1.6,l)}
    for(const x of [X+13,E-9]){rect(x,-16,6,32,d,INK,2.8,2)}rect(E-2,-12,4,24,m,INK,2.4,1);
    if(f.cooling)for(const x of [X+22,X+27])rect(x,-14,3,28,'#55b8ce',INK,1.4,1);
    box(-24,-13,45,26,m,3);rect(-20,-10,36,3.2,l);rect(-18,-2,13,7,d,INK,1.6,2);dot(-14,1.5,1.7,'#7dff8a');dot(-9,1.5,1.7,'#ff5a4d');rect(17,-15,7,30,'#ffb522',INK,2.8,1);
    path('M-6 -13V-20H9V-13',null,INK,6);path('M-6 -13V-20H9V-13',null,d,2.4)
  }}
});
// ---------- Extra parts, gun by gun ----------
// What dual, extended and FMJ do to the guns drawn elsewhere, so nothing generic hangs off them.
const ownMags={
  9(f){if(f.extended){rect(12,6,34,6,'#384461',INK,2.4,2);rect(42,5.4,6,7,plate(f),INK,1.8,1)}if(f.dual||f.sling)for(let i=0;i<(f.dual?5:4);i++)rect(-33+i*5,-1+i*-.3,3.6,9,i%2?'#e2473f':'#ef6a4a',INK,1.5,1)},
  10(f){if(f.extended){dot(9,16,17.5,'#384461',INK,3);dot(9,16,14.6,null,plate(f),2.4)}if(f.dual){path('M20 4H29L31 18H20Z','#43526a',INK,2.4);rect(20,14,11,4.6,plate(f),INK,1.6,1)}},
  11(f){if(f.dual)for(let i=0;i<3;i++){const y=9+i*3.4;seg(-4,y,26-i*3,y,INK,4);seg(-4,y,24-i*3,y,'#e9d9a8',1.8);flat('M-5 '+(y-2.6)+'L-10 '+(y-2.6)+'L-7 '+y+'L-10 '+(y+2.6)+'L-5 '+(y+2.6)+'Z','#ff6a4a')}if(f.extended)path('M-10 4H18L15 9H-7Z','#50647d',INK,2.2)},
  12(f){const n=(f.extended?1:0)+(f.dual?1:0);for(let i=0;i<n;i++){rect(-16+i*-1,22+i*8,18,8,'#ffd36a',INK,2.2,3);rect(-13-i,24+i*8,12,4,'#7dffcf',null,0,2)}},
  13(f){if(f.extended){rect(-31,11,24,11,'#5a6c86',INK,2.6,2);for(const x of [-27,-21,-15])rect(x,14,4,5,'#7dff8a',INK,1.2,1)}if(f.dual){line('M-30 16Q-42 22 -44 8',INK,5);line('M-30 16Q-42 22 -44 8','#59a4ff',2)}},
  14(f){if(f.extended||f.dual){line('M-20 -12L-6 14',INK,5);line('M-20 -12L-6 14','#8a5a32',2);rect(-14,8,f.dual?26:18,13,'#a9743f',INK,2.6,3);rect(-14,8,f.dual?26:18,6,'#c98f52',INK,2,2);dot(-14+(f.dual?13:9),14,1.8,'#ffcf45',INK,1.2)}},
  15(f){if(f.extended)rect(30,4,8,9,'#a9632f',INK,2.2,2);if(f.dual||f.extended)for(let i=0;i<(f.dual?4:2);i++)rect(-10+i*4.6,-1,3.4,8,i%2?'#e2473f':'#ef6a4a',INK,1.4,1)},
  16(f){if(f.extended){rect(16,5,tip16-14,5,'#384461',INK,2.2,2);rect(tip16-2,4.4,5,6.4,plate(f),INK,1.6,1)}if(f.dual)for(let i=0;i<4;i++)rect(-34+i*5,1-i*.5,3.4,8,BRASS,INK,1.4,1)},
  17(f){if(f.extended)path('M10 17H22L24 28L13 30Z','#384461',INK,2.4);if(f.extended||f.fmj)path('M12 26L24 24.6L24.6 29L13 31Z',plate(f),INK,1.6);if(f.dual){local(0,1,1,.08,()=>path('M-2 7H7L8 21L-1 22Z','#43526a',INK,2.4));rect(-1,11,24,4.4,'#ceb377',INK,1.4,1)}},
  18(f){if(f.extended||f.dual){rect(-13,-2,6,13,f.dual?'#ffcf45':'#50647d',INK,2.2,2);rect(-15,0,10,9,'#ffcf45',INK,2.2,2);rect(-13,2,6,5,'#dff8ff',INK,1.2,1);line('M-10 3V5H-8',INK,1.2)}},
  19(f){if(f.extended){rect(-14,14,34,8,'#8fa0b6',INK,2.6,3);rect(-8,11,10,4,'#39404f',INK,1.6,1);rect(8,11,10,4,'#39404f',INK,1.6,1)}if(f.dual)slice(-30,-6,.8)},
  20(f){if(f.extended||f.dual)for(let i=0;i<(f.dual?2:1);i++)local(6+i*13,12,1,0,()=>{rect(-6,0,12,12,'#8ee06a',INK,2.2,1);line('M-4 3.4H4M-4 8.6H4','#3f8a3c',1.4);rect(-7,4,14,3.6,'#ff6a4a',INK,1.3,1)})},
  21(f){if(f.extended)banana(4,16,.85,.1);if(f.dual)banana(-14,14,.75,-.25)},
  22(f){if(f.extended){local(-3,15,1,0,()=>{line(zig(-14,14,6,4),INK,5);line(zig(-14,14,6,4),'#cfd9e6',2)})}if(f.dual){seg(-36,0,-44,0,INK,6);seg(-36,0,-44,0,'#ffcf45',2.6);dot(-46,-6,5,'#ffcf45',INK,2.2);dot(-46,6,5,'#ffcf45',INK,2.2);dot(-46,-6,1.6,INK);dot(-46,6,1.6,INK)}}
};
const tip16=43;
function dressedGun(gun){
  const id=gun.id,look=gunLooks[id],tip=gun.length-19,f={};for(const k of gun.mods)f[k]=true;
  const finish=finishes.find(q=>q.key===gun.paint),[m,l,d,w]=finish?.palette.length?finish.palette:gun.charged?chargedFinish.palette:look.base;
  const box=(x,y,wide,h,col,r=1)=>rect(x,y,wide,h,col,INK,2.6,r),[sight,sx,sy]=sightAt[id],[lx,ly]=laserAt[id];
  // Bodies are drawn first, then the skin's own details, then whatever is bolted on.
  if(ownMags[id]&&[9,10,16,17].includes(id))partsOn(finish,()=>ownMags[id](f));
  finishOn(gun,finish,()=>look.draw(box,m,l,d,w,tip,undefined,f));
  if(finish?.palette.length)paintDetail(gun,finish);
  partsOn(finish,()=>{
    if(ownMags[id]&&![9,10,16,17].includes(id))ownMags[id](f);
    if(f.laser){rect(lx-8,ly-3.4,13,7,'#293147',INK,2,2);dot(lx+5,ly,3.1,'#ff4e3d',INK,1.6);dot(lx+5,ly,1.4,'#ffd7ab')}
    if(f.brake){rect(tip-7,-7,10,13,'#b37436',INK,2.4,2);line('M'+(tip-4)+' -4V3M'+(tip)+' -4V3',INK,1.6)}
    if(f.bipod){for(const [x,y] of [[33,25],[53,25]]){seg(43,7,x,y,INK,5.4);seg(43,7,x,y,'#8ea3bc',2);seg(x-3,y+1,x+3,y+1,INK,4)}}
    if(f.bolt&&id!==16){const [bx,by]=id===6?[-2,-4]:[-3,-4];seg(bx,by,bx-6,by+7,INK,5);seg(bx,by,bx-6,by+7,'#dfe8f4',2.2);dot(bx-6.4,by+8,3.4,id===6?'#dfe8f4':'#ffa740',INK,2)}
    if(f.trigger&&id!==20)rect(3,6,3,6,'#ffc44b',INK,1.4,1);
    if(f.choke){rect(tip-8,-8,11,13,'#c9a24a',INK,2.4,2);rect(tip-6,-6,2,9,'#fff0b0')}
    if(f.tips&&crossbowLoaded()){dot(tip+4,-6.5,5,'#ff4e3d',INK,2);line('M'+(tip+4)+' -12Q'+(tip+8)+' -18 '+(tip+13)+' -15','#8a6237',2);dot(tip+14,-15,2.4,'#ffdf62')}
    if(f.charge)for(const x of [20,38])rect(x,-11,3.4,22,'#ff6b8e',INK,1.6,2);
    if(f.coil)for(let x=18;x<tip-16;x+=8){dot(x,-10,2.6,'#8fd3ff',INK,1.6)}
    if(f.bread)local(8,8,1,-.7,()=>{path('M-14 -3.6Q0 -7 14 -3.6Q18 0 14 3.4Q0 6 -14 3.4Q-17 0 -14 -3.6Z','#e0a05a',INK,2.4);line('M-7 -4L-4 1M0 -4.6L3 1M7 -4L10 1','#ffdf9f',2)});
    if(f.golden)dot(0,2,5.6,'#ffcf45',INK,2);
    if(f.bunch)banana(22,9,.7,-.35);
    if(f.scope)local(id===14?tip-27:sx,id===14?-8:sy,id<3&&id!==1?.92:1,0,optics[sight]);
    if(f.scope&&gun.paint==='infest'&&!['ring','sticker','monocle'].includes(sight))local(sx-1,sy-15,.5,0,()=>duckling(0,0,.9))
  })
}
// ---------- Charged ----------
// Violet is what they share. Each one also gets something that is only its own, and a number nobody explains.
const ownLight=new Set([1,3,7,8,12,14,16,18,19,21,22]);
const chargedOwn={
  0(){path('M-7 9L-4 3L-1 9L1 15H-9Z','#ff6b8e',INK,1.2);flat('M-6 15L-4 20L-2 15Z','#ffd257')},
  1(){const w=Math.sin(nowish()*40)*.25;for(const a of [-.5+w,-1.05-w])local(-4,-11,1,a,()=>oval(9,0,11,4,'#d8f6ffb0','#8f7bff',1.6));for(let i=0;i<4;i++)flat('M'+(5+i*5.4)+' 2H'+(8+i*5.4)+'L'+(5+i*4)+' 14H'+(2+i*4)+'Z','#ffc02e')},
  2(){path('M-15 -10H22L22 -5Q19 -1 16 -5Q12 0 8 -5Q4 1 0 -5Q-4 -1 -7 -5Q-11 0 -15 -5Z','#ffd9ec',INK,1.4);dot(8,-12,4,'#ff3d5a',INK,1.6);line('M8 -15Q9 -19 13 -19','#5fc24d',1.8)},
  3(){path('M20 -4L14 -13M17 -9L22 -14M34 -4L40 -13M37 -9L32 -14',null,INK,4.4);path('M20 -4L14 -13M17 -9L22 -14M34 -4L40 -13M37 -9L32 -14',null,'#ffe08a',2)},
  4(){for(const x of [24,31,38]){glow(x,1,7,'#ff7a2caa');rect(x-1.4,-1.6,2.8,5,'#ffb52b')}},
  5(){for(const x of [26.5,33.5,40.5])rect(x-2.5,-1.6,5,4.4,'#7dffcf',null,0,1)},
  6(g){const x=26+((nowish()*.7)%1)*(g.length-50);rect(x,-7,4,11,'#d9b8ff','#8f5bff',2,1.5)},
  7(){for(let i=0;i<5;i++){glow(9+i*4.6,1,6,'#7dffcf88');rect(7.1+i*4.6,-3.6,3.8,9,i===Math.floor(nowish()*6)%5?'#f2fffb':'#7dffcf',INK,1.2,1)}},
  8(g){local(-4,15,1,nowish()*3,()=>{for(let i=0;i<5;i++)local(0,0,1,i*1.257,()=>path('M0 0Q3 -8 9 -7Q6 -2 0 0Z','#7dffcf',INK,1))});dot(-4,15,2.6,'#f2fffb');for(let i=0;i<3;i++)rect(30+i*8,-12.4,3,25,(Math.floor(nowish()*5)+i)%2?'#59d6ff':'#c48bff',INK,1.2,1)},
  9(){for(let i=0;i<4;i++)seg(26+i*4,0,26+i*4,7,'#7dffcf',1.8)},
  10(){dot(9,14,8,null,'#7dffcf',2);dot(9,14,3,'#f2fffb')},
  11(){line('M-10 -1H40','#7dffcf',2)},
  12(){dot(1,-1,6,'#ffb8f2');dot(-1,-3.4,2,'#fff')},
  13(){rect(-23,0,11,6,'#0f1a2a');rect(-22,1,3+((nowish()*8)%8),4,'#7dffcf')},
  14(g){const E=g.length-19;glow(E-26,-8,15,'#7dffcfcc');dot(E-26,-8,4.2,'#f2fffb');for(let i=0;i<2;i++){const k=Math.sin(nowish()*9+i*2)*3;line('M'+(E-20)+' '+(i*3-1)+'L'+(E-13)+' '+(k-1)+'L'+(E-7)+' '+(-k)+'L'+(E+3)+' '+(k*.6),i?'#f2fffb':'#7dffcf',i?1.2:3)}path('M-20 -13L-16 -20L-12 -15L-8 -21L-4 -15L0 -20L3 -13Z','#ffcf45',INK,2)},
  15(){dot(3,-1,2.8,'#ff6b8e');line('M9 -5H34M9 4H34','#7dffcf',1.6)},
  16(){glow(1,13,17,'#ffc34599');path('M-6 6Q-12 20 3 19Q15 18 9 6',null,'#fff0a8',3)},
  17(){line('M17 -4H37M17 3H36','#7dffcf',1.6)},
  18(){for(const x of [14,20])seg(x,-5,x,1,'#7dffcf',2)},
  19(g){const E=g.length-19;for(const y of [-6,6]){glow(E,y,12,'#ff9a3acc');rect(E-7,y-5,11,10,'#8b4fd8',INK,2,2);rect(E-5,y-3,7,6,'#fff6d8')}dot(0,2,5,'#ffb52b',INK,1.6);line('M-20 9H16','#ff8a3a',2.2)},
  20(){label('$',-14,3,15,'#fff0a8',INK,2.6);line('M-22 -4H18','#d8ffc0',1.6)},
  21(){line('M-29 -9Q-16 3 2 3Q18 3 34 -5','#7dffcf',2)},
  22(){star(-14,3,9,'#fff0a8');line(zig(20,42,5,5),'#7dffcf',2)}
};
const chargedMark=g=>{c.globalCompositeOperation='source-over';c.globalAlpha=1;chargedOwn[g.id]?.(g);c.font='italic 700 5px Barlow';c.fillStyle='#e9dcff';c.textAlign='center';c.fillText('115',g.id<3?-6:-5,g.id<3?-3:-2.4)};
fittedGun=gun=>gun.charged?chargedGun(gun,()=>dressedGun(gun)):dressedGun(gun);
// Where the second hand goes, on the arm. Pistols and pairs do without.
const frontHand={1:[33,9],2:null,3:[52,7],4:[52,6],5:[53,7],6:[54,7],7:[52,8],8:[25,-17],9:[51,9],10:[48,6],11:[42,7],12:[38,12],13:[40,9],14:[37,14],15:[41,10],16:[46,7],17:[46,6],19:[35,15],20:[40,9],21:[39,10],22:[27,14]};



;
// ../survival/pets.js

// The pets. Like every companion they stand on 0,0 and face right. t is time and step is how far they have walked.
const paws=(xs,step,col,h=9,w=6)=>{for(const [i,x] of xs.entries()){const k=Math.sin(step+(i%2?Math.PI:0)+(i>1?.6:0))*4;line('M'+x+' -'+h+'L'+(x+k)+' -2',INK,w+3);line('M'+x+' -'+h+'L'+(x+k)+' -2',col,w)}};
const wag=t=>Math.sin(t*11)*.34;
Object.assign(palArt,{
  // Biscuit, a golden retriever
  biscuit(t,step){
    local(-21,-24,1,-.5+wag(t),()=>{path('M4 4L-4 9L-8 4L-15 6L-16 0L-24 -1L-22 -7L-28 -13Q-22 -18 -13 -14Q-4 -10 6 -5Z','#f0b45a',INK,3);flat('M-3 1Q-12 0 -19 -8Q-9 -6 0 -3Z','#ffd896')});
    paws([-15,12,-9,18],step,'#e09b3e');path('M-25 -19Q-25 -32 -8 -31L12 -32Q24 -30 21 -14Q17 -7 0 -8Q-23 -6 -25 -19Z','#f0b45a',INK,3.2);path('M8 -31Q24 -32 25 -20L21 -19L22 -12L17 -13L14 -6L10 -12L5 -10L6 -18L2 -20Z','#ffe0a6',INK,2.4);
    path('M9 -39Q11 -54 25 -53Q37 -51 37 -41L45 -38Q47 -30 37 -28Q15 -24 9 -39Z','#f0b45a',INK,3.2);path('M33 -40Q46 -42 46 -34Q43 -28 33 -29Q28 -34 33 -40Z','#ffe2ae',INK,2.4);dot(44,-38,3.1,INK);
    path('M13 -51Q2 -51 2 -36L-1 -31L4 -30L5 -25L10 -28L15 -25L16 -33Q20 -42 19 -50Z','#cf8630',INK,2.8);line('M6 -40L6 -33M11 -40L11 -33','#a9651c',1.8);dot(27,-43,2.7,INK);dot(27.8,-44,.9,'#fff');
    path('M33 -29Q36 '+(-20+Math.sin(t*9))+' 41 -29Z','#ff7d94',INK,2);line('M9 -27Q15 -21 23 -24',INK,6);line('M9 -27Q15 -21 23 -24','#e8334e',3.2);dot(17,-20,3,'#ffd257',INK,1.8)
  },
  // Beansprout, a ginger cat who has seen better homes
  beansprout(t,step){
    const s=Math.sin(t*2.2)*.22;local(-19,-15,1,s,()=>{line('M0 0Q-13 -4 -11 -20Q-10 -30 -17 -33',INK,10);line('M0 0Q-13 -4 -11 -20Q-10 -30 -17 -33','#f08a3c',5.6);line('M-11 -15H-9M-12 -24L-8 -25','#c4601f',3)});
    paws([-12,10,-7,15],step,'#e07a2e',8,5);path('M-21 -14Q-21 -27 -6 -27L10 -28Q20 -26 17 -12Q12 -6 0 -7Q-19 -5 -21 -14Z','#f08a3c',INK,3);line('M-11 -26L-9 -19M-4 -27L-3 -20M3 -27L4 -21','#c4601f',3);path('M8 -24Q16 -22 15 -12Q9 -8 6 -13Z','#ffe6c8',null);
    path('M5 -36L4 -53L14 -46H24L33 -53L33 -36Q30 -25 19 -25Q8 -25 5 -36Z','#f08a3c',INK,3.2);flat('M8 -47L8 -42L12 -44ZM30 -47L30 -42L26 -44Z','#ffb0a4');line('M19 -46V-41M14 -45L15 -41M24 -45L23 -41','#c4601f',2.6);path('M13 -31Q19 -35 26 -31Q25 -26 19 -26Q14 -26 13 -31Z','#ffe6c8',null);
    // Never fully impressed
    const shut=(t%5.2)>5;for(const x of [13,26])if(shut)line('M'+(x-3)+' -37H'+(x+3),INK,2.2);else{dot(x,-37,4,'#c9f06a',INK,2);oval(x+.6,-37,1.3,3.1,INK)}line('M8 -42L17 -40M31 -42L22 -40',INK,2.4);flat('M17.5 -33H21.5L19.5 -30.6Z','#ff7d94');line('M10 -31L2 -32M10 -29L3 -27M29 -31L37 -32M29 -29L36 -27',INK,1.3)
  },
  // Saffron, a black cat. He was here first.
  saffron(t,step){
    const s=Math.sin(t*1.7)*.3;local(-18,-14,1,s,()=>{line('M0 0Q-15 -2 -16 -17Q-16 -31 -5 -34',INK,11);line('M0 0Q-15 -2 -16 -17Q-16 -31 -5 -34','#3b3f55',6)});
    paws([-12,10,-7,15],step,'#33374b',8,5);path('M-21 -14Q-21 -27 -6 -27L10 -28Q20 -26 17 -12Q12 -6 0 -7Q-19 -5 -21 -14Z','#3b3f55',INK,3);flat('M-17 -18Q-14 -25 -3 -24Q-11 -21 -14 -14Z','#565b78');
    path('M5 -36L3 -55L14 -46H24L35 -55L33 -36Q30 -25 19 -25Q8 -25 5 -36Z','#3b3f55',INK,3.2);flat('M7.5 -49L8 -42L12.5 -45ZM30.5 -49L30 -42L25.5 -45Z','#c77f9b');flat('M9 -40Q12 -45 18 -44Q12 -41 11 -36Z','#565b78');
    // The eyes that gave him his name
    const shut=(t%4.6)>4.42;for(const x of [13,26])if(shut)line('M'+(x-4)+' -37Q'+x+' -35 '+(x+4)+' -37','#ffc23d',2.2);else{dot(x,-37,4.9,'#ffc23d',INK,1.8);dot(x-1.2,-38.6,1.3,'#fff3c4');oval(x+.5,-37,1.4,3.6,INK)}
    flat('M17.4 -32H21.6L19.5 -29.6Z','#d98ba6');line('M10 -30L1 -32M10 -28L2 -26M29 -30L38 -32M29 -28L37 -26','#aeb4cc',1.3);
    line('M9 -26Q19 -19 29 -25',INK,6);line('M9 -26Q19 -19 29 -25','#ff9f2e',3.2);dot(19,-20,3,'#ffe27a',INK,1.8)
  },
  // Holly, a border collie, and a real one. Drawn from a photograph. Everyone here is a sheep to her.
  holly(t,step){
    const black='#272b3a',cream='#fbf3e4',coat='#2c3042';
    local(-23,-21,1,-.16+wag(t)*.7,()=>{path('M5 5Q-6 12 -18 5L-15 1Q-27 0 -30 -11L-26 -11Q-31 -20 -25 -27Q-19 -26 -16 -19Q-9 -11 6 -5Z',coat,INK,3);path('M-30 -11L-26 -11Q-31 -20 -25 -27Q-19 -26 -16 -19L-19 -14L-22 -16L-23 -9Z',cream,INK,1.6)});
    paws([-16,11,-10,18],step*1.1,cream,9,6.6);
    // Black that goes red in the sun
    path('M-27 -18Q-28 -34 -10 -34L12 -35Q24 -32 22 -14L17 -7L13 -11L8 -6L2 -10L-4 -6L-10 -10L-17 -7L-20 -11Q-26 -11 -27 -18Z',coat,INK,3.2);flat('M-22 -22Q-20 -31 -7 -30Q4 -32 6 -24Q-8 -27 -18 -16Z','#4a5169');
    // The bib, which is most of her
    path('M1 -36Q18 -42 35 -36L37 -28L33 -27L34 -19L29 -20L28 -11L23 -14L19 -6L14 -13L9 -9L8 -17L3 -17L4 -25L-1 -27Z',cream,INK,2.8);line('M10 -20L12 -14M18 -19V-12M26 -20L24 -15','#dcc9a8',1.8);
    // Ears: all of them
    for(const k of [1,-1]){c.save();c.translate(18,-52);c.scale(k,1);path('M5 -8L11 -16L20 -31Q24 -29 25 -14L24 -7L27 -3L22 0L24 6L17 4Z',black,INK,2.8);path('M13 -12L20 -25Q22 -18 20 -7L15 -4Z','#6a4a48',null);line('M13 -9L18 -17M16 -6L20 -13','#2b2430',1.6);c.restore()}
    path('M0 -50Q1 -65 18 -65Q35 -65 36 -50L40 -42L36 -41L38 -34L31 -34Q27 -27 18 -27Q9 -27 5 -34L-2 -34L0 -41L-4 -42Z',black,INK,3.2);flat('M3 -51Q4 -61 13 -62Q8 -57 7 -48Z','#434960');
    // A thin blaze that opens out into the muzzle
    // Warm patches along her jaw, a very thin blaze, and freckles
    flat('M0 -37Q4 -39 7 -36L10 -29L4 -30ZM36 -37Q32 -39 29 -36L26 -29L32 -30Z','#f3d9a4');
    path('M17.4 -60L19 -61Q19.4 -53 21.6 -48Q28.6 -43 28 -36Q25.6 -29 18 -29Q10.4 -29 8 -36Q7.4 -43 14.4 -48Q17 -53 17.4 -60Z',cream,null);
    for(const [x,y,s] of [[12,-39,1],[10.6,-35.6,.8],[13.6,-34,.7],[24.4,-39.6,.9],[26,-36,1],[23.4,-34.4,.7],[15.4,-46,.8],[21,-45.6,.7]])dot(x,y,s,'#4a4550');
    for(const x of [9.4,26.6]){oval(x,-49,4.1,3.7,'#8a4b22',INK,1.9);dot(x,-49,1.9,INK);dot(x-1,-50.4,1,'#fff')}line('M5 -55Q9 -57 12 -54M31 -55Q27 -57 24 -54','#434960',1.8);
    path('M13 -43.4Q18 -46.6 23 -43.4Q22.2 -38.4 18 -37.8Q13.8 -38.4 13 -43.4Z',INK,null);dot(16.4,-43.4,1,'#8c93ab');line('M18 -38V-35M18 -35Q14.4 -32.4 11.6 -34.6M18 -35Q21.6 -32.4 24.4 -34.6',INK,1.9);
    const pant=Math.sin(t*10)*1.3;if(t%7<4.6)path('M15.4 -33.6Q15.6 '+(-28+pant)+' 18 '+(-27+pant)+'Q20.4 '+(-28+pant)+' 20.6 -33.6Z','#ff8da0',INK,1.6);
    // Black collar, pink bone tag
    line('M6 -27Q18 -20 30 -27',INK,5);line('M6 -27Q18 -20 30 -27','#3a3f52',2);
    local(12,-17,.86,-.1,()=>{for(const [x,y] of [[-6,-2],[-6,2],[6,-2],[6,2]])dot(x,y,3.1,'#e8508c',INK,1.8);rect(-6,-2.6,12,5.2,'#e8508c');dot(-6,-2,2.2,'#e8508c');dot(-6,2,2.2,'#e8508c');dot(6,-2,2.2,'#e8508c');dot(6,2,2.2,'#e8508c');line('M-4 0H4','#ffc2da',1.4)})
  },
  // Sir Nibbles, a hamster in a ball
  nibbles(t,step){
    const r=step*1.7;dot(0,-24,25,'#bfe9ff48',INK,3);
    local(0,-1,1,0,()=>{const k=Math.sin(step*3)*3;oval(-6+k,-4,5,3,'#f6c3a5',INK,1.8);oval(7-k,-4,5,3,'#f6c3a5',INK,1.8);path('M-16 -13Q-16 -31 2 -31Q18 -31 17 -14Q14 -4 0 -4Q-15 -4 -16 -13Z','#d99a5b',INK,2.8);path('M0 -12Q8 -22 16 -14Q14 -5 3 -5Q-4 -7 0 -12Z','#fff1da',null);dot(-4,-31,4.6,'#d99a5b',INK,2.4);dot(9,-32,4.6,'#d99a5b',INK,2.4);dot(-4,-31,1.9,'#f7a89a');dot(9,-32,1.9,'#f7a89a');dot(4,-22,2.7,INK);dot(4.8,-23,.9,'#fff');dot(13,-22,2.5,INK);dot(13.7,-23,.8,'#fff');dot(10,-17,1.9,'#e8687a');rect(8.6,-14,3.6,3.4,'#fff',INK,1.2)});
    // A very small top hat, because he is a sir
    path('M-3 -34H11L10 -44H-2Z','#2b3142',INK,2);line('M-7 -34H15',INK,3.4);line('M-2 -37H10','#e8334e',2.2);
    for(let i=0;i<3;i++){const a=r+i*2.09;dot(Math.cos(a)*18,-24+Math.sin(a)*18,2.1,'#7fb9d6')}c.save();c.globalAlpha=.8;path('M-15 -38Q-7 -47 4 -46Q-6 -42 -11 -33Z','#fff',null);c.restore()
  },
  // Winston, a bulldog
  winston(t,step){
    paws([-17,13,-9,20],step,'#e9ddcb',8,8);path('M-27 -17Q-28 -31 -8 -30L14 -31Q27 -28 25 -13Q18 -5 0 -6Q-25 -4 -27 -17Z','#f3e9da',INK,3.4);path('M-24 -22Q-18 -31 -6 -29Q-5 -17 -14 -14Q-23 -14 -24 -22Z','#b87a4a',null);dot(-28,-23,3.4,'#f3e9da',INK,2.4);
    path('M7 -34Q7 -51 24 -50Q42 -50 43 -34Q44 -19 25 -18Q8 -19 7 -34Z','#f3e9da',INK,3.4);path('M27 -49Q41 -48 41 -36Q34 -32 29 -38Z','#b87a4a',null);path('M8 -44L4 -53L16 -50Z','#d8c6ad',INK,2.6);path('M42 -44L46 -53L34 -50Z','#8f5a33',INK,2.6);
    dot(17,-38,2.8,INK);dot(34,-38,2.8,INK);dot(17.8,-39,.9,'#fff');dot(34.8,-39,.9,'#fff');line('M11 -41L21 -41M40 -41L30 -41',INK,3);line('M13 -34L19 -34M38 -34L32 -34','#c9b79c',1.6);oval(25.5,-35,4.6,3.2,INK);
    path('M9 -29Q15 -36 25 -31Q35 -36 42 -29Q46 -17 38 -14Q33 -13 31 -20Q25 -17 20 -20Q18 -13 13 -14Q5 -17 9 -29Z','#fffaf0',INK,2.6);for(const x of [19,32])path('M'+(x-2)+' -24L'+x+' -30L'+(x+2)+' -24Z','#fff',INK,1.4);line('M10 -20Q24 -12 40 -20',INK,7);line('M10 -20Q24 -12 40 -20','#3f86c8',4);for(const x of [16,25,34])dot(x,x===25?-15.6:-17.4,1.5,'#ffe27a')
  },
  // Puddles, who is very new
  puddles(t,step){
    const s=Math.sin(step)*3;for(const [x,k] of [[-3,s],[4,-s]]){line('M'+x+' -7L'+(x+k)+' -1L'+(x+k+5)+' -1',INK,4.4);line('M'+x+' -7L'+(x+k)+' -1L'+(x+k+5)+' -1','#ff9430',2)}
    path('M-20 -17Q-14 -13 -9 -17Q0 -22 7 -19L9 -24Q22 -14 13 -7Q2 -2 -9 -6Q-18 -9 -20 -17Z','#ffe04a',INK,3);const f=overlay===''&&Math.sin(t*3)>.94?-5:0;path('M-9 -13Q-1 -19 5 -13Q2 '+(-7+f)+' -4 '+(-8+f)+'Q-9 -9 -9 -13Z','#f5bd2a',INK,2);
    dot(12,-30,12,'#ffe04a',INK,3);line('M10 -42Q8 -48 13 -49M13 -42Q15 -47 18 -47',INK,2.4);path('M21 -32Q29 -33 32 -29Q28 -25 21 -26Z','#ff9430',INK,2.2);dot(15,-32,3,INK);dot(16,-33.2,1.1,'#fff');dot(9,-26,2.6,'#ffb25a');
    // Little yellow wellies are for later. For now there is a puddle.
    c.save();c.globalAlpha=.55;oval(-2,1,20+Math.sin(t*2)*2,3,'#7fd0ff');c.restore()
  },
  // Reginald, a dachshund. There is quite a lot of him.
  reginald(t,step){
    local(-38,-20,1,-.7+wag(t)*.8,()=>{line('M0 0Q-8 -2 -16 -8',INK,8);line('M0 0Q-8 -2 -16 -8','#8a4a24',4)});paws([-33,16,-27,22],step*1.3,'#7a3f1d',7,6);
    path('M-42 -15Q-43 -26 -28 -26L14 -27Q29 -26 28 -13Q22 -6 4 -7H-26Q-41 -6 -42 -15Z','#8a4a24',INK,3.2);path('M-30 -9Q-6 -12 20 -9Q20 -7 6 -7H-24Z','#c98a4e',null);
    path('M-24 -27H8L6 -9H-22Z','#c8352d',INK,2.8);line('M-18 -26L-16 -10M-8 -26V-10M2 -26L1 -10','#fff4d6',2.4);line('M-23 -18H7','#fff4d6',2.4);
    path('M14 -31Q15 -44 28 -43Q38 -42 39 -35L53 -31Q56 -25 47 -23Q22 -19 14 -31Z','#8a4a24',INK,3.2);path('M38 -29L53 -30Q55 -25 47 -23Q38 -22 36 -25Z','#c98a4e',null);dot(53,-31,3,INK);path('M17 -42Q8 -39 9 -24Q14 -16 21 -25Q25 -34 23 -42Z','#6b3517',INK,2.8);dot(32,-36,2.6,INK);dot(32.8,-37,.9,'#fff');dot(31,-40,1.5,'#c98a4e')
  },
  // Gordon, a tortoise with nowhere to be
  gordon(t,step){
    const n=Math.sin(t*1.1)*1.6;for(const x of [-17,15]){const k=Math.sin(step+(x>0?2:0))*3;path('M'+(x-6)+' -10L'+(x-7+k)+' 0H'+(x+6+k)+'L'+(x+6)+' -10Z','#9bbf5a',INK,2.8)}
    path('M-28 -13L-37 -9L-27 -8Z','#9bbf5a',INK,2.4);path('M20 -17Q'+(29+n)+' -17 '+(29+n)+' -27Q'+(31+n)+' -36 '+(41+n)+' -35Q'+(50+n)+' -32 '+(48+n)+' -24Q'+(44+n)+' -17 '+(37+n)+' -18Q31 -8 20 -9Z','#a9cd66',INK,3);dot(41+n,-29,2.5,INK);dot(41.8+n,-30,.8,'#fff');line('M'+(36+n)+' -34L'+(44+n)+' -34','#6d8a3a',2.6);line('M'+(42+n)+' -23Q'+(45+n)+' -22 '+(48+n)+' -24',INK,1.8);
    path('M-31 -10Q-30 -39 -2 -40Q25 -39 26 -10Q-2 -4 -31 -10Z','#7a5a34',INK,3.4);for(const [x,y,s] of [[-2,-27,1],[-18,-19,.8],[14,-19,.8]])local(x,y,s,0,()=>path('M-8 -4L0 -10L8 -4V5L0 10L-8 5Z','#b98d4e',INK,2.2));flat('M-20 -30Q-12 -38 -2 -37Q-11 -32 -16 -25Z','#d9b377')
  },
  // Graham, a shark. On land. By choice.
  graham(t,step){
    const k=Math.sin(step)*3,b=Math.sin(t*4)*1.2;for(const x of [-9,11]){line('M'+x+' -10L'+(x+(x>0?-k:k))+' -3',INK,9);line('M'+x+' -10L'+(x+(x>0?-k:k))+' -3','#5c83a6',5);path('M'+(x+(x>0?-k:k)-7)+' 0Q'+(x+(x>0?-k:k)-6)+' -8 '+(x+(x>0?-k:k)+3)+' -7L'+(x+(x>0?-k:k)+10)+' -2V0Z','#e8334e',INK,2.2)}
    local(-29,-24,1,Math.sin(t*5)*.16,()=>path('M5 0L-13 -17L-8 0L-13 13Z','#5c83a6',INK,3));path('M-32 -24Q-14 -42 14 -41Q40 -40 45 -25Q32 -8 6 -9Q-16 -9 -32 -24Z','#6f9cc4',INK,3.4);path('M-20 -18Q2 -20 22 -16L43 -24Q31 -10 6 -10Q-10 -10 -20 -18Z','#eef6fb',null);
    path('M-8 -38L-3 -57L12 -40Z','#5c83a6',INK,3.2);path('M18 -23Q31 -18 43 -26Q38 -13 25 -13Q18 -16 18 -23Z','#7d2334',INK,2.4);flat('M20 -22L23 -17L26 -20.6L29 -16.6L32 -20.6L35 -17.6L38 -23Z','#fff');dot(26,-31,3.2,'#fff',INK,2);dot(27+b*.3,-31,1.4,INK);line('M20 -37L30 -35',INK,2.4);line('M8 -31L6 -24M3 -31L1 -24M-2 -30L-4 -24','#44688a',2.2)
  }
});
Object.assign(palPace,{saffron:190,holly:260,biscuit:215,beansprout:185,nibbles:230,winston:140,puddles:150,reginald:175,gordon:22,graham:165});
// ---------- What they are like ----------
Object.assign(palNotes,{
  rock:'This is Dave. Dave is a rock. He does not fight, talk or help. Officially.',
  saffron:'Was here before you. Will be here after you.',holly:'You are now part of her flock. Do keep up.',biscuit:'Has never had a bad day. Somehow.',beansprout:'Owns you. You paid for the privilege.',
  nibbles:'His vehicle is fully insured.',winston:'Disappointed in your life choices.',puddles:'Geoffrey insists they are unrelated.',reginald:'Sold by the metre.',gordon:'Has been arriving since Tuesday.',graham:'Nobody has explained the grass.'
});
Object.assign(palLines,{
  saffron:['Mrrp.','*stares*','I saw nothing.'],holly:['Woof!','Stay together!','Left a bit.'],biscuit:['Woof!','Best day ever!','Is that a stick?'],beansprout:['Meow.','No.','Feed me.'],nibbles:['Squeak.','Coming through!','Beep beep.'],
  winston:['Hmph.','*sigh*','In my day...'],puddles:['Peep!','What does this do?','Peep?'],reginald:['Woof. ...Woof.','Is my back half ok?'],gordon:['Nearly there.','No rush.'],graham:['*da dum*','Lovely lawn.','Smells of zombie.']
});
// What each one does with affection: a move, some lines, and a rarer one
const petWays={
  saffron:['lean','purr',['*purrs*','You may continue.','I chose this family.','Touch me again. Maybe.'],'I know what Dave did.'],holly:['hop','bark',['Again! Again!','Where is the ball?','Stay with the flock.','One sheep missing.','*paw*'],'You count as one sheep.'],biscuit:['roll','bark',['I found something!','Belly! Belly!','*happy noises*'],'I dug this up. Is it yours?'],
  beansprout:['away','purr',['That will do.','*purrs*','Enough.'],'*considers violence*'],nibbles:['spin','squeak',['Mind the paintwork.','Squeak!','Wheee!'],'Just stretching my legs.'],winston:['huff','bark',['Are we finished?','Hmph.','One pat. ONE.'],'*almost smiles*'],
  puddles:['flap','peep',['When do I get clearance?','I can nearly fly!','Peep!'],'I had a badge. A wing took it.'],reginald:['stretch','bark',['Please pet the other end too.','Woof. ...Woof.'],'Who is that back there?'],gordon:['tuck','none',['I used to be much faster.','...','Oh. Hello.'],'You did not see the exhaust.'],
  graham:['dive','none',['The soil is lovely today.','*toothy grin*','Mind the fin.'],'I have a snorkel now.'],rock:['none','stone',['...'],'...'],brick:['none','stone',['...'],'...'],snail:['lean','squeak',['That tickles.','Tracking updated.'],'Signed for by: you.'],gnome:['none','none',['Do not touch the hat.','Hm.'],'I know what you did.'],
  duck:['hop','quack',['Quack.','Quack!'],'That was unprofessional.'],ceo:['none','quack',['Book a meeting.','Quack.'],'HR has been informed.'],cone:['wobble','none',['...','Under review.'],'They are coming back. Right?'],hand:['spin','none',['*high five*','*pets you back*'],'*holds your hand*'],
  vac:['spin','none',['Bzzz!','Warranty void.'],'I ate a sock.'],cloud:['hop','none',['*rains harder*','Sorry.'],'*tiny rainbow*'],egg:['wobble','none',['*tap*','*tap tap*'],'*beep*'],pixel:['hop','quack',['+1 QUACK','QUACK'],'ERROR 115'],pigeon:['hop','coo',['Coo.','I mean, quack.'],'Nice try, officer.']
};
const petNoise={
  bark:()=>{fx(420,230,.13,.09,'sawtooth');fx(520,260,.12,.1,'sawtooth',.16)},purr:()=>{for(let i=0;i<7;i++)fx(64,58,.09,.06,'sawtooth',i*.075)},squeak:()=>{fx(1500,2300,.05,.07,'sine');fx(1700,2500,.05,.08,'sine',.12)},peep:()=>{fx(1300,1900,.06,.08,'triangle');fx(1500,2100,.05,.09,'triangle',.13)},
  quack:()=>quack(0,1),coo:()=>{fx(420,350,.08,.25,'sine');fx(400,330,.08,.28,'sine',.3)},stone:()=>fx(190,150,.09,.06,'square'),none:()=>fx(620,820,.05,.1,'sine')
};
// Lines come one after another, each for so many seconds
function petSay(P,lines){P.say={list:lines.map(l=>Array.isArray(l)?l:[l,1.9]),i:0,t:0}}
function petAct(P,act,time=.95){P.act=act;P.joy=P.joyMax=time}
function tickPet(P,dt){
  if(P.joy>0)P.joy=Math.max(0,P.joy-dt);if(P.joy&&P.act==='spin')P.step+=dt*26;
  if(P.say){P.say.t+=dt;if(P.say.t>P.say.list[P.say.i][1]){P.say.t=0;if(++P.say.i>=P.say.list.length)P.say=null}}
  if(P.hearts)P.hearts=P.hearts.filter(h=>(h.t+=dt)<1.3)
}
function petPose(P){
  const m={dx:0,dy:0,rot:0,sx:1,sy:1};if(!(P.joy>0))return m;const k=1-P.joy/P.joyMax,up=Math.sin(k*Math.PI);
  if(P.act==='hop'||P.act==='save')m.dy=-Math.abs(Math.sin(k*Math.PI*(P.act==='save'?1:2)))*(P.act==='save'?46:15);
  if(P.act==='flap'){m.dy=-up*4;m.rot=Math.sin(k*46)*.09}if(P.act==='roll'){m.rot=-k*TAU;m.dy=-up*9}if(P.act==='stretch')m.sx=1+up*.75;if(P.act==='tuck'){m.sy=1-up*.24;m.sx=1-up*.12}if(P.act==='lean')m.rot=up*.16;
  if(P.act==='wobble')m.rot=Math.sin(k*20)*.14*(1-k);if(P.act==='huff'){m.sx=1+up*.12;m.sy=1+Math.sin(k*Math.PI*2)*.07}if(P.act==='away')m.dx=-up*26;if(P.act==='dive')m.dy=up*66;return m
}
function petBubble(x,y,s,text,k=1,below=false){
  const w=Math.max(46,text.length*9.3+26);x=Math.max(w*s/2+6,x);
  // Under their feet in a fight, so it never covers a face
  if(below)return local(x,y,s*k,0,()=>{path('M'+(-w/2+9)+' 8H-6L0 -2L8 8H'+(w/2-9)+'Q'+w/2+' 8 '+w/2+' 17V29Q'+w/2+' 38 '+(w/2-9)+' 38H'+(-w/2+9)+'Q'+-w/2+' 38 '+-w/2+' 29V17Q'+-w/2+' 8 '+(-w/2+9)+' 8Z','#fffaf0',INK,2.8);label(text,0,24,17,'#1b2436',null)});
  local(x,y,s*k,0,()=>{path('M'+(-w/2+9)+' -36H'+(w/2-9)+'Q'+w/2+' -36 '+w/2+' -27V-15Q'+w/2+' -6 '+(w/2-9)+' -6H8L0 4L-6 -6H'+(-w/2+9)+'Q'+-w/2+' -6 '+-w/2+' -15V-27Q'+-w/2+' -36 '+(-w/2+9)+' -36Z','#fffaf0',INK,2.8);label(text,0,-20.5,17,'#1b2436',null)})
}
function drawPet(g,P,S=g.scale,t=g.time){
  const field=!!g.player;
  const art=palArt[P.kind];if(!art)return;const m=petPose(P),under=P.joy>0&&P.act==='dive';
  oval(P.x,P.y,26*S,6*S,'#0d2d3080');c.save();if(under){c.beginPath();c.rect(P.x-140*S,P.y-160*S,280*S,162*S);c.clip()}
  local(P.x+m.dx*S*P.face,P.y+m.dy*S,S,0,()=>{c.scale(P.face*m.sx,m.sy);if(m.rot){c.translate(0,-20);c.rotate(m.rot);c.translate(0,20)}art(t,P.step)});c.restore();
  if(under){const k=1-P.joy/P.joyMax,a=k*TAU;path('M'+(P.x+Math.cos(a)*30*S-7*S)+' '+(P.y+2*S)+'L'+(P.x+Math.cos(a)*30*S)+' '+(P.y-20*S*Math.sin(k*Math.PI))+'L'+(P.x+Math.cos(a)*30*S+9*S)+' '+(P.y+2*S)+'Z','#5c83a6',INK,2.4)}
  for(const h of P.hearts||[])local(P.x+h.x*S+Math.sin(h.t*5+h.x)*4*S,P.y-(52+h.t*44)*S,S*(h.s||1)*Math.min(1,h.t*6),0,()=>{c.globalAlpha*=clamp((1.3-h.t)*2.4,0,1);path('M0 7Q-14 -3 -8 -10Q-3 -13 0 -7Q3 -13 8 -10Q14 -3 0 7Z','#ff5f8a',INK,2.2)});
  if(P.say){const [text,time]=P.say.list[P.say.i],q=P.say.t;petBubble(P.x,field?P.y+6*S:P.y-(P.kind==='cloud'?96:66)*S,S,text,Math.min(1,q*8,Math.max(.01,(time-q)*8)),field)}
}
// ---------- Petting ----------
let pettedAt=0;const petOfMate={x:-1,y:0,step:0,face:1,wait:0,talk:9,scale:0,kind:''};
const petLine=(kind,rare)=>{const w=petWays[kind];return rare?w[3]:w[2][Math.floor(Math.random()*w[2].length)]};
function showPetted(P,kind,line,hearts=true){
  petAct(P,petWays[kind][0],petWays[kind][0]==='dive'?1.5:.95);petSay(P,[[line,1.9]]);if(hearts)(P.hearts||=[]).push(...[-16,2,17].map((x,i)=>({x,t:-i*.12,s:.85+i*.1})))
}
// Dave has only ever shown it once
function countPet(kind){tracker.add('pets');tracker.add('petted.'+kind);if(kind==='rock'){tracker.add('davepets');keepLog();return stat('davepets')===100}return false}
function petPal(){
  const kind=pal.kind,p=game.player,now=performance.now();if(overlay||!petWays[kind]||now-pettedAt<1000||lessonOn()||!['fight','ready'].includes(game.mode)||Math.hypot(p.x-pal.x,p.y-pal.y)>165*game.scale)return;
  pettedAt=now;const line=petLine(kind,Math.random()<.09),love=countPet(kind);showPetted(pal,kind,line,kind!=='rock'&&kind!=='brick');if(love)(pal.hearts||=[]).push({x:4,t:0,s:.7});petNoise[petWays[kind][1]]();coop?.tell({t:'pt',s:line});
  // Once in a very long while
  if(kind==='holly'&&Math.random()<.02){petSay(pal,[['Love you'+(career.name?', '+career.name:'')+'.',2.6]]);(pal.hearts||=[]).push({x:-6,t:-.3,s:1.2},{x:22,t:-.5,s:1})}
}
function matePetted(seat,m){const P=petOfMate,k=P.kind;if(!petWays[k]||typeof m.s!=='string')return;const w=petWays[k];if(w[3]===m.s||w[2].includes(m.s)){showPetted(P,k,m.s,k!=='rock'&&k!=='brick');if(once('matepet',400))petNoise[w[1]]()}}
let mateSeen=0;
function followMate(g,m,P){const dt=clamp(g.time-mateSeen,0,.1);mateSeen=g.time;movePal(g,dt,P,m.player,m.outfit,false);
  // Two of them standing about will look at each other
  if(pal.kind&&P.kind&&Math.hypot(P.x-pal.x,P.y-pal.y)<150*g.scale&&!m.player.walk&&!g.player.walk){P.face=pal.x>P.x?1:-1;pal.face=-P.face}
}
// Out of the preview in Customisation too, which also works with a finger
document.getElementById('panel').addEventListener('click',e=>{
  if(e.target.id!=='tryArt'||overlay!=='locker'||storeSlot!=='pal'||!petWays[previewItem]||performance.now()-pettedAt<700)return;
  pettedAt=performance.now();audioInit();const love=countPet(previewItem);petNoise[petWays[previewItem][1]]();notice=love?'♥':'"'+petLine(previewItem,Math.random()<.09)+'"';renderPanel()
});
// ---------- In the way of a brick ----------
function petBlocks({x,y,kind}){
  const S=game.scale,mine=Math.hypot(game.player.x-x,game.player.y-y)<Math.hypot((game.mates?.[0]?.player.x??1e9)-x,(game.mates?.[0]?.player.y??1e9)-y),P=mine?pal:petOfMate;
  P.x=x;P.y=y+2;P.wait=0;petAct(P,kind==='graham'?'dive':'save',.8);burst(x,y-40*S,16,['#c9593f','#ec8a68','#fff7da'],260);ring(x,y-30*S,70*S,'#ffe27a',.45,8);fx(900,140,.2,.16,'noise');fx(520,1040,.12,.22,'triangle',.05);
  if(kind==='rock')announce('Dave has saved your life');else pop(x,y-128*S,(palNames[kind]||'Your companion')+' saved you!','#ffe27a',27,1.4)
}
const palNames={saffron:'Saffron',holly:'Holly',biscuit:'Biscuit',beansprout:'Beansprout',nibbles:'Sir Nibbles',winston:'Winston',puddles:'Puddles',reginald:'Reginald',gordon:'Gordon',graham:'Graham',snail:'Express',gnome:'Colin',duck:'Geoffrey',ceo:'Geoffrey',cone:'Keith',hand:'Fingers',vac:'Dusty',cloud:'The raincloud',egg:'The egg',brick:'Brick',pixel:'The duck',pigeon:'Beans'};



;
// ../survival/walls.js

// The barricade gets a new material with every level. A skin keeps its colours and pattern on all six.
const wallNames=[['Bag to Basics','Sandbags'],['Wood You Kindly','Timber'],['Scrap Happens','Corrugated iron'],['Set in Stone','Concrete'],['Nerves of Steel','Steel'],['Absolute Unit','Fortress']];
const wallTones=[null,
  {m:['#c98f52','#b47c43','#d8a263'],d:'#6f4727',h:'#f6d29a',e:'#2c1d16'},
  {m:['#9fb2bd','#8ba0ad','#b3c4cd'],d:'#5f7482',h:'#e6f0f5',e:INK},
  {m:['#b9bcc0','#aaaeb4','#c7cacd'],d:'#7b8088',h:'#f1f2f3',e:'#22262e'},
  {m:['#8ea6bf','#7d95b0','#9db4ca'],d:'#4b6079',h:'#e0eefa',e:INK},
  {m:['#5f7391','#53658a','#6b80a0'],d:'#303d54',h:'#b4c7e0',e:INK}];
const wallTone=(t,kind)=>{const s=bagSkins[kind];return s?{m:s[0],d:s[1]||'#00000040',e:s[2],h:s[3]||'#ffffff88'}:wallTones[t]};
// The little pattern that says which skin this is
function wallMark(kind,x,y,s=1,P){
  local(x,y,s,0,()=>{
    if(kind==='pink')path(heartPath,'#fff0f6',P.d,1.6);
    if(kind==='camo'){flat('M-14 -7L-5 -9L-2 -3L-9 1L-16 -2ZM4 -1L13 -4L17 3L9 7L3 5Z','#4b572f');flat('M-6 4L0 2L2 8L-6 9ZM8 -9L15 -8L12 -4Z','#b0ad72')}
    if(kind==='gold')flat('M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z','#fff');
    if(kind==='ginger')for(const [a,col] of [[-9,'#ff5b7f'],[0,'#8fdc6a'],[9,'#4fb4f2']])dot(a,0,3,col,P.e,1.2);
    if(kind==='bones'){line('M-9 4L9 -4',P.e,6.6);line('M-9 4L9 -4','#fffaf0',3.8);for(const [a,b] of [[-10,2],[-8,7],[9,-7],[10,-2]])dot(a,b,2.6,'#fffaf0',P.e,1.2)}
  })
}
const icing=(y,x0=-30,x1=30)=>{let d='M'+x0+' '+(y-3);for(let x=x0;x<x1;x+=12)d+='V'+(y+3)+'Q'+(x+3)+' '+(y+10)+' '+(x+6)+' '+(y+3)+'Q'+(x+9)+' '+(y-1)+' '+(x+12)+' '+(y+3);path(d+'V'+(y-3)+'Z','#fff6e6','#8a5a36',1.6)};
const studs=(y,cols)=>{for(let i=0;i<3;i++){rect(-27+i*19.5,y-7,15,8,cols,INK,2.4,2.5);line('M'+(-23+i*19.5)+' '+(y-4)+'h6','#ffffffa0',2)}line('M-10 '+(y+20)+'V'+(y+30)+'M12 '+(y+4)+'V'+(y+18)+'M-30 '+(y+19)+'H30','#00000050',2.4)};
function crackle(P,F,seed){
  const rnd=seeded(seed),n=F<.36?4:F<.6?3:F<.85?1:0;
  for(let i=0;i<n;i++){let x=-20+rnd()*40,y=-28+rnd()*52,d='M'+x.toFixed(1)+' '+y.toFixed(1);for(let k=0;k<4;k++){x+=(rnd()-.5)*18;y+=4+rnd()*7;d+='L'+x.toFixed(1)+' '+y.toFixed(1)}line(d,P.e,2.4)}
}
const gash=(x,y,s,P)=>local(x,y,s,0,()=>{path('M-14 -4L-6 -13L0 -6L9 -12L13 0L7 11L-1 6L-9 12Z','#1d1712',P.e,2)});
// One section, 80 high. F is how much of it is left.
function wallPiece(t,kind,i,F){
  const P=wallTone(t,kind),bricky=kind==='bricks',{m,d,h,e}=P,plain=!bagSkins[kind],tone=kind==='rainbow'?()=>['#ff6b7e','#ff9a4a','#ffd23f','#7ed957','#45c4c9','#5a9bff','#b07cff'][i%7]:n=>m[(n+i)%3];
  if(t===1){
    for(const x of [-25,17]){rect(x,-40,9,86,plain?'#8a5a32':d,e,2.6,2)}
    for(let j=0;j<3;j++){
      const y=-37+j*27;
      if(j===1&&F<.48){path('M-31 '+y+'H-14L-19 '+(y+7)+'L-12 '+(y+12)+'L-18 '+(y+23)+'H-31Z',tone(j),e,2.6);path('M31 '+(y+1)+'H16L21 '+(y+8)+'L14 '+(y+15)+'L19 '+(y+23)+'H31Z',tone(j),e,2.6);continue}
      local(0,y+12,1,(j-1)*.035,()=>{rect(-31,-12,62,24,tone(j),e,2.8,2.5);rect(-29,-10,58,4,h,null,0,1);line('M-26 -1Q-10 -4 4 0T27 -1M-22 7Q-4 4 12 7',d,1.6);
        if(!bricky&&!plain)wallMark(kind,j===1?6:-6,1,.85,P);if(bricky)studs(-12,tone(j));
        for(const x of [-25,25])dot(x,1,2.4,'#dfe6ee',e,1.4);
        if(F<.74&&j===2){path('M4 -12L9 -3L5 2L12 12H1L-3 3L1 -4Z',e,null)}});
      // The nail that did not go in
      if(i===2&&j===0)local(4,y+3,1.1,0,()=>{line('M0 4V-3Q0 -8 6 -8',INK,5);line('M0 4V-3Q0 -8 6 -8','#dfe6ee',2.4);line('M7 -11V-5',INK,5);line('M7 -11V-5','#dfe6ee',2.4)})
    }
    if(kind==='ginger')icing(-37);return
  }
  if(t===2){
    rect(-31,-39,62,84,tone(0),e,3,2);
    for(let n=0;n<8;n++){const x=-29+n*7.4;rect(x,-37,3.4,80,kind==='rainbow'||bricky?m[n%3]:n%2?h+'':m[1],null);rect(x+3.4,-37,1.7,80,d,null)}
    c.save();c.globalAlpha=.35;for(let n=0;n<8;n++)rect(-29+n*7.4,-37,3.4,80,tone(0),null);c.restore();
    rect(-31,-39,62,84,null,e,3,2);for(const y of [-31,36])for(const x of [-24,0,24])dot(x,y,2.4,'#f3f7fa',e,1.5);
    if(plain){flat('M-29 20Q-20 14 -13 24T0 30V43H-29Z','#b5683a99');flat('M12 -37H29V-20Q20 -18 16 -27Z','#b5683a88')}else if(!bricky)wallMark(kind,-6,-6,1.05,P);
    if(i%2)local(9,12,1,.13,()=>{rect(-13,-12,26,24,tone(1),e,2.6,1.5);rect(-10,-9,20,4,h,null);for(const x of [-9,9])for(const y of [-8,8])dot(x,y,2.8,'#dfe6ee',e,1.6)});
    if(bricky)studs(-39,tone(1));if(kind==='ginger')icing(-38);
    if(F<.74)oval(-14,8,9,7,d+'',null);if(F<.48)gash(-10,4,1.05,P);if(F<.3){gash(14,-20,.8,P);path('M31 45L12 45L31 26Z','#1d1712',e,2.4)}return
  }
  if(t===3){
    for(let j=0;j<2;j++){const y=-39+j*42;rect(-32,y,64,42,tone(j),e,3,3);rect(-30,y+2,60,9,h,null,0,2);rect(-30,y+34,60,6,d,null,0,1);
      for(let n=0;n<7;n++)dot(-26+((n*17+i*7+j*11)%52),y+15+((n*13+i*5)%18),1.2,d);if(bricky)studs(y,tone(j))}
    if(plain){c.save();c.beginPath();c.rect(-30.5,14,61,11);c.clip();rect(-31,14,62,11,'#ffc83a',null);for(let x=-40;x<40;x+=14)flat('M'+x+' 25L'+(x+7)+' 14H'+(x+14)+'L'+(x+7)+' 25Z','#2a2c33');c.restore();line('M-31 14H31M-31 25H31',e,1.6)}
    else if(!bricky){wallMark(kind,-10,-18,1,P);wallMark(kind,10,23,1,P)}
    if(i===3)local(4,-14,1.15,.3,()=>{for(const a of [-.62,0,.62])local(0,8,1,a,()=>line('M0 0V-17',d,3.4));path('M-8 -5Q-4 -4 0 -8Q4 -4 8 -5L0 9Z',d,null)});
    if(kind==='ginger'){icing(-38);icing(4)}
    crackle(P,F,i*31+7);if(F<.48)local(-13,2,1.1,0,()=>{gash(0,0,1,P);for(const y of [-5,3])line('M-14 '+y+'Q0 '+(y+3)+' 13 '+(y-1),'#b5683a',2.6)});return
  }
  const top=t===5;
  for(let j=0;j<2;j++){
    const y=-39+j*42,q=tone(j);
    if(top&&F<.36&&j===1){rect(-31,y,62,42,'#241d1c',e,3,2);line('M-26 '+(y+38)+'L22 '+(y+4)+'M-24 '+(y+6)+'L24 '+(y+38),d,5);path('M-31 '+y+'H-6L-12 '+(y+14)+'L-31 '+(y+20)+'Z',q,e,2.6);continue}
    rect(-32,y,64,42,q,e,3.2,top?5:3);flat('M-28 '+(y+30)+'L-6 '+(y+3)+'H8L-20 '+(y+38)+'H-28Z',h+(h.length>7?'':'70'));rect(-29,y+2.6,58,3.4,h,null,0,1.5);rect(-29,y+36,58,3.6,d,null,0,1.5);
    if(plain&&!top){rect(-23,y+8,46,26,d,e,2.2,2);rect(-20,y+11,40,20,tone(j+1),null,0,1);line('M-19 '+(y+30)+'L19 '+(y+12)+'M-19 '+(y+12)+'L19 '+(y+30),d,5);line('M-19 '+(y+29)+'L19 '+(y+11),h,1.6);dot(0,y+21,4.6,q,e,2);dot(0,y+21,1.6,h)}
    if(kind==='rainbow')m.forEach((k,n)=>flat('M'+(-4+n*8)+' '+(y+3)+'h7l-17 36h-7Z',k));
    for(const a of [-26,26])for(const b of [8,34])if(kind==='pink'&&top)local(a,y+b,.5,0,()=>path(heartPath,'#fff',d,2.4));else dot(a,y+b,2.7,h.slice(0,7),e,1.6);
    if(bricky)studs(y,q);else if(!plain&&kind!=='rainbow'&&!(top&&i===3&&j===0))wallMark(kind,j?8:-3,y+20,top?1.15:1,P)
  }
  if(F<.74){for(const [x,y] of F<.48?[[-12,-14],[14,20],[-6,28]]:[[12,18]]){oval(x,y,8,6.4,d.length>7?'#00000055':d,e,1.6);dot(x+1,y+1,3,e)}}
  if(F<.36&&!top)gash(4,0,1.2,P);
  if(!top){if(i===3)local(0,2,1,0,()=>{path('M-7 -2V-9Q-7 -17 0 -17Q7 -17 7 -9V-2',null,INK,8);path('M-7 -2V-9Q-7 -17 0 -17Q7 -17 7 -9V-2',null,'#dfe6ee',3.4);rect(-11,-4,22,18,'#ffc83a',INK,2.8,3);dot(0,3,3,INK);line('M0 4V9',INK,2.6)});if(kind==='ginger')icing(-38);return}
  // Fortress: battlements, spikes, and a frankly unnecessary amount of trim
  const gum=['#ff5b7f','#8fdc6a','#ffcf45'];
  for(const [n,x] of [[0,-27],[1,-7.5],[2,12]])if(kind==='ginger')path('M'+x+' -36Q'+x+' -52 '+(x+7.5)+' -52Q'+(x+15)+' -52 '+(x+15)+' -36Z',gum[(n+i)%3],e,2.6);else{rect(x,-49,15,13,tone(n),e,2.8,2);rect(x+2,-47,11,3,h.slice(0,7),null,0,1)}
  if(kind==='ginger')icing(-35);
  for(const y of [-24,16])path('M31 '+(y-6)+'L46 '+y+'L31 '+(y+6)+'Z',kind==='bones'?'#fffaf0':kind==='ginger'?'#ff8fa8':'#e6eef6',e,2.6);
  if(kind==='ginger'||kind==='bones'){const a=kind==='ginger'?'#ff4f6a':'#e6dcc0';for(const x of [-33,27]){rect(x,-34,7,76,'#fffaf0',e,2.4,3);for(let y=-28;y<38;y+=14)line('M'+(x+1.5)+' '+(y+5)+'L'+(x+5.5)+' '+y,a,3)}}
  else rect(-32,-1,64,6,kind==='gold'?'#fff6b8':'#ffb433',e,2.2,1);
  if(plain){c.save();c.beginPath();c.rect(-30,33,60,8);c.clip();rect(-31,33,62,8,'#ffc83a',null);for(let x=-40;x<40;x+=13)flat('M'+x+' 41L'+(x+6)+' 33H'+(x+12)+'L'+(x+6)+' 41Z','#23252d');c.restore()}
  if(kind==='camo')for(let n=0;n<5;n++)local(-26+n*13,-40+(n%2)*7,1,n*1.9,()=>path('M0 0Q3 -11 11 -10Q11 0 0 0Z',n%2?'#7fa04a':'#5a7a36','#252b1b',1.6));
  if(plain)for(const [x,q] of [[-33,1],[33,-1]])for(const [y,v] of [[-39,1],[45,-1]])path('M'+x+' '+y+'H'+(x+q*17)+'L'+(x+q*13)+' '+(y+v*6)+'H'+(x+q*6)+'V'+(y+v*13)+'L'+x+' '+(y+v*17)+'Z','#2b3a55',e,2.2);
  if(i===6){rect(-17,12,34,12,'#ffcc41',INK,2,2);label('G.D.S.',0,18.4,9,INK,null)}
  // One centrepiece for the whole wall
  if(i===3)local(0,-18,1,0,()=>{
    if(plain){path('M0 -23Q12 -17 22 -18Q24 8 0 24Q-24 8 -22 -18Q-12 -17 0 -23Z','#22304a',INK,3.4);path('M0 -17Q9 -13 16 -13Q17 6 0 17Q-17 6 -16 -13Q-9 -13 0 -17Z','#4a668f',null);star(0,-1,13,'#ffdb53')}
    if(kind==='pink')path('M0 0L-17 -11Q-21 0 -17 11ZM0 0L17 -11Q21 0 17 11ZM-5 -5H5V5H-5Z','#ff4f8f',INK,2.8);
    if(kind==='camo')local(0,0,1,0,()=>{dot(0,0,13,'#d9d2a0',INK,2.8);star(0,0,9,'#4b572f',null)});
    if(kind==='gold')path('M-16 10L-19 -9L-9 0L0 -14L9 0L19 -9L16 10Z','#fff3a8',INK,3);
    if(kind==='ginger'){dot(0,-6,9,'#c5844a',INK,2.6);path('M-6 2H6L13 8L10 13L6 10V18H-6V10L-10 13L-13 8Z','#c5844a',INK,2.6);dot(-3,-7,1.4,INK);dot(3,-7,1.4,INK);line('M-3 -3Q0 0 3 -3','#fff6e6',1.8);dot(0,7,1.6,'#ff5b7f')}
    if(kind==='rainbow')for(const [r,k] of [[17,'#ff5a6e'],[13.5,'#ffb03a'],[10,'#7ee05a'],[6.5,'#4fb4f2']]){c.beginPath();c.arc(0,8,r,PI,0);c.lineWidth=4;c.strokeStyle=k;c.stroke()}
    if(kind==='bones'){path('M-14 -4Q-14 -17 0 -17Q14 -17 14 -4Q14 3 8 5V13H-8V5Q-14 3 -14 -4Z','#fffaf0',INK,3);dot(-6,-4,4,INK);dot(6,-4,4,INK);line('M-3 7V12M3 7V12',INK,2)}
    if(kind==='bricks')for(const [x,y,k] of [[-17,2,'#58b85a'],[1,2,'#ffcc41'],[-8,-10,'#ef4d44']]){rect(x+2,y-4,5,5,k,INK,2,1);rect(x+10,y-4,5,5,k,INK,2,1);rect(x,y,17,11,k,INK,2.6,1.5)}
  });
  if(i===0){line('M-22 -44V-66',INK,5);line('M-22 -44V-66','#dfe6ee',2);path('M-20 -66Q-11 -70 -3 -65T12 -65L9 -57L12 -50Q4 -47 -4 -51T-20 -51Z',plain?'#e53039':m[1],INK,2.4)}
}
// Dust and a clunk the next time the field is in view after an upgrade
let builtWall=false;
function wallDust(g){
  if(!builtWall||overlay)return;builtWall=false;shake=Math.max(shake,6);
  for(let i=0;i<LANES;i++)burst(g.line,g.foot(i)-30*g.scale,7,['#e8dcc0','#cfc3a6','#aab7c4','#ffcc41'],190);
  fx(150,60,.2,.3,'square');fx(900,200,.18,.2,'noise',.04);fx(1300,620,.08,.12,'square',.16)
}
// All six stages for Customisation
let wallLook=5;
function wallSample(w,h,small){
  const t=small?5:wallLook,s=small?.5:1.08,mid=small?[3]:[2,3,4];
  mid.forEach((i,n)=>local(small?w/2:w/2+(n-1)*82,small?h/2+3:h/2+4,small?.86:s,0,()=>{const F=!small&&n===2?.42:1;rect(-34,-36,72,86,'#33242b55',null,0,12);t?wallPiece(t,lookOf('bags'),i,F):bagStack(0,i,F,seeded(13+i*20))}))
}
// ---------- The Defences page ----------
function wallTile(el,t,i,F,w=92,h=104){
  const prev=c;c=setup(el,w,h,2);
  local(w/2,h*.46,h/104*.98,0,()=>{
    if(F<=0){const rnd=seeded(13+i*20);rect(-33,-37,66,85,'#0a162655',null,0,12);for(let j=0;j<10;j++)pebble((rnd()-.5)*54,8+(rnd()-.5)*62,.33+rnd()*.4,true);for(let j=0;j<4;j++)bag((rnd()-.5)*46,16+(rnd()-.5)*50,rnd()-.5,.36,j%3,true);line('M-13 -10L13 16M13 -10L-13 16','#ff5a45',7);return}
    rect(-33,-37,66,85,'#0a162655',null,0,12);if(t)wallPiece(t,lookOf('bags'),i,F);else bagStack(0,i,F,seeded(13+i*20))
  });c=prev
}
const wallHue=f=>f>.6?'#a8eb46':f>.27?'#ffbb38':'#ff5640';
function defenceHTML(g){
  const max=g.wallMax,next=tiers[g.tier+1]&&g.wallAt(g.tier+1),cost=next&&g.price(tierPrice[g.tier]),some=g.someRepairs(),short=g.damage&&g.fixAll>g.cash;
  const tiles=g.wall.map((h,i)=>{const price=g.repairCost(i),full=h===max;
    return '<button class="wallTile'+(full?' whole':'')+'" data-op="fix'+i+'" aria-label="Section '+(i+1)+', '+h+' of '+max+(full?', intact':', repair for '+CASH(price))+'"'+(full||price>g.cash?' disabled':'')+'><canvas data-wall="'+i+'"></canvas><i><b style="width:'+100*h/max+'%;background:'+wallHue(h/max)+'"></b></i><span>'+(full?h:CASH(price))+'</span></button>'}).join('');
  return '<div class="defence split"><section class="wallSide"><h2>'+wallNames[g.tier][1]+' <em>Lv. '+(g.tier+1)+'</em></h2><p>'+(g.damage?'Pick a damaged section to fix it. The left one is the top of the field.':'All seven sections are intact.')+'</p><div class="wallRow">'+tiles+'</div>'+
    '<div class="fixRow">'+(short?button(some.length?'Repair what I can · '+CASH(some.cost):'Not enough cash','some','act green',!some.length):button(g.damage?'Repair all · '+CASH(g.fixAll):'✓ Full health','all','act green',!g.damage))+(g.damage&&next&&cost<=g.cash?'<small>Upgrading repairs everything for free.</small>':'')+'</div>'+
    (!next&&g.done>=endlessFrom?'<div class="nextWall none">':'<div class="nextWall">')+(next?'<canvas data-tier="'+g.tier+'"></canvas><span class="arrow">➜</span><canvas data-tier="'+(g.tier+1)+'"></canvas><div><h3>'+wallNames[g.tier+1][0]+'</h3><p>'+wallNames[g.tier+1][1]+' · <b>'+max+' → '+next+'</b> HP a section</p>'+button('Upgrade · '+CASH(cost)+lacks(cost,g.cash),'upgrade','gold act',cost>g.cash)+'</div>':'<canvas data-tier="'+g.tier+'"></canvas><div><h3>'+wallNames[g.tier][0]+'</h3><p>Structural integrity guaranteed until structural failure.</p></div>')+'</div>'+contractsHTML(g)+'</section>'+
    '<section class="sentrySide"><canvas id="sentryPic"></canvas>'+sentryHTML(g)+'</section></div>'
}
function paintDefences(){
  for(const el of document.querySelectorAll('[data-wall]')){const i=+el.dataset.wall;wallTile(el,game.tier,i,game.wall[i]/game.wallMax)}
  for(const el of document.querySelectorAll('[data-tier]'))wallTile(el,+el.dataset.tier,2,1);
  paintSentry()
}
// It watches your cursor. Nobody asked it to.
let sentryEye=0;
document.addEventListener('pointermove',e=>{
  const el=document.getElementById('sentryPic');if(!el||overlay!=='shop')return;
  const r=el.getBoundingClientRect(),k=clamp((e.clientX-r.x-r.width/2)/320,-1,1);if(Math.abs(k-sentryEye)>.08){sentryEye=k;paintSentry()}
});



;
// ../survival/sentry.js

// The Sentry. Supplied by Geoffrey, who submitted the lowest bid.
const sentryNames=['The Lowest Bid','Now With Walls','Two Of Everything','Unreasonable Force'],
  sentryWords=['From Geoffrey Defence Systems, the lowest bidder. Yours for the whole run.','Thicker walls and a faster trigger.','A second barrel, and an aerial that picks up Duck FM.','A spinning cannon. The rubber duck is load-bearing.'];
function sentryBody(level,aim,t,hot,firing,look=0){
  const big=[.92,1,1.1,1.22][level-1];
  local(0,0,big,0,()=>{
    oval(0,2,34,10,'#0d2d3091');for(const [x,y] of [[-23,2],[23,2],[3,8]]){seg(0,-26,x,y,INK,9);seg(0,-26,x,y,level>2?'#6b7a92':'#58677f',4.6)}
    rect(-12,-32,24,10,'#364258',INK,3,3);
    const flip=Math.cos(aim)<0?-1:1,kick=firing?-3:0,body=['#98acc3','#a9bccf','#7f93b5','#5d6f96'][level-1],top=['#d5e2ef','#dbe7f2','#b8c8e2','#93a7d0'][level-1];
    // The aerial gets longer every time, for no good reason
    const h=16+level*13,sway=Math.sin(t*2.6)*(1+level);
    line('M-13 -64Q-15 '+(-64-h*.6)+' '+(-15-sway)+' '+(-64-h),INK,5);line('M-13 -64Q-15 '+(-64-h*.6)+' '+(-15-sway)+' '+(-64-h),'#c3cfdd',2);dot(-15-sway,-64-h,4.4,Math.sin(t*4)>.2?'#ff5a3c':'#a8262e',INK,2);
    local(0,-50,1,aim,()=>{
      c.scale(1,flip);
      if(level===4){for(let i=-1;i<2;i++)rect(16+kick,i*7-3.4+Math.sin(t*(firing?40:0)+i)*1.5,36,6.4,i?'#3a465e':'#2c3546',INK,2.4,1);rect(40+kick,-13,7,26,'#ffb433',INK,2.4,2)}
      else for(const y of level===3?[-7,5]:[0]){rect(14+kick,y-4,level===1?22:29,8,'#2c3546',INK,2.8,1);rect((level===1?32:39)+kick,y-5.4,6,10.8,'#566681',INK,2.4,1)}
      rect(-22,-16,40,31,body,INK,3.6,6);rect(-18,-12,32,6,top,null,0,2);
      if(level>1){rect(-26,-10,7,20,'#47556f',INK,2.8,2);for(const y of [-5,1,7])line('M-24 '+y+'H-20',INK,1.6)}
      if(hot>0){c.save();c.globalAlpha=hot*.7;rect(-20,-14,36,27,'#ff5a26',null,0,5);c.restore()}
      if(firing)glow(level===4?54:44,0,24,'#ffe07ac0');
      // Two small eyes that follow whatever it is about to shoot
      for(const [x,r] of [[-4,6.4],[10,5.6]]){dot(x,-1,r,'#fff',INK,2.2);dot(x+1.8+look,-1,r*.45,INK)}
      if(hot>.5)line('M-10 -9L0 -7M15 -8L6 -7',INK,2.6)
    });
    rect(-15,-24,30,9,'#ffcc41',INK,2,1.5);label('G.D.S.',0,-19.2,7.4,INK,null);
    if(level===4)local(4,-68,1,Math.sin(t*3)*.05,()=>{duckling(0,0,.86);line('M-13 3L13 -1','#1c2536',2.6);line('M10 0L16 -5','#1c2536',2)});
    if(hot>.55)for(let i=0;i<3;i++){const k=(t*.8+i/3)%1;c.save();c.globalAlpha=(1-k)*.5;dot(-6+i*8,-70-k*26,4+k*7,'#dfe8f4');c.restore()}
  })
}
function sentryArt(g){
  if(!g.sentry)return;
  const at=g.sentryAt,off=g.sentryMode===2,hot=g.sentryHeat<0?-g.sentryHeat:g.sentryHeat*.55;
  local(at.x,at.y,g.scale,0,()=>sentryBody(g.sentry,off?.35:g.sentryAim||0,g.time,off?0:hot,!off&&g.sentryHeat>0&&g.sentryCool>1/sentryStats[g.sentry-1][1]-.05))
}
function sentryHTML(g){
  const n=g.sentry,list=sentryPrice[n],cost=list&&g.price(list);
  const power=l=>{const [a,b,on,off]=sentryStats[l-1];return Math.round(a*b*on/(on+off))};
  const title='<h3>Sentry'+(n?' <em>Lv. '+n+'</em>':'')+'</h3>';
  if(!g.sentryReady)return title+'<p>A turret that shoots by itself for the whole run. From Geoffrey Defence Systems, the lowest bidder.</p>'+button('Opens after wave '+sentryFrom,'sentry','act',true);
  return title+'<p>'+(list?sentryWords[n]:'It cannot get any bigger. We asked.')+'</p><div class="sentryPower">Damage per second <b>'+(n?power(n):0)+(list?' → '+power(n+1):'')+'</b></div><div class="sentryRow">'+
    (list?button((n?'Upgrade':'Buy')+' · '+CASH(cost)+lacks(cost,g.cash),'sentry','gold act',cost>g.cash):'<b>Maximum strength</b>')+
    (n?button('Targets: '+sentryModes[g.sentryMode],'aimsentry','act '+(g.sentryMode===2?'red':'')):'')+'</div>'
}
function paintSentry(){
  const el=document.getElementById('sentryPic');if(!el)return;
  const prev=c,n=game.sentry||0,ready=game.sentryReady;c=setup(el,340,290,2);
  rect(38,246,264,14,'#39506e',INK,4,4);for(let x=52;x<290;x+=24)line('M'+x+' 249L'+(x+9)+' 257','#ffcf45',4);rect(62,260,16,30,'#2a3a55',INK,4,2);rect(262,260,16,30,'#2a3a55',INK,4,2);
  oval(170,243,92,11,'#0a1d32af','#81dfef',2);c.save();if(!n)c.globalAlpha=ready?.8:.35;
  local(156,242,1.95,0,()=>sentryBody(n||1,-.04,1.1,0,false,sentryEye*2.4));c.restore();c=prev
}



;
// ../survival/finishes.js

// Gun skins that cover the whole gun. Each one is a small tile that the gun's own shapes are filled with,
// so it always follows the outline, whatever the gun.
const finishTime=()=>game.mode==='fight'&&!overlay?game.time:nowish();
const gunTiles=new Map();
function gunTile(key,part,n=0){
  const id=key+part+n;let t=gunTiles.get(id);if(t)return t;
  const S=48,q=4,el=document.createElement('canvas'),was=c,on=dyeing;dyeing=null;c=setup(el,S,S,q);
  finishTiles[key][part](S,n);c.setTransform(1,0,0,1,0,0);t=was.createPattern(el,'repeat');c=was;dyeing=on;gunTiles.set(id,t);return t
}
function finishOn(gun,finish,draw){
  if(!finish||!finishTiles[finish.key])return draw();
  const was=dyeing;dyeing={gun:finish.key,map:finish.palette,n:liveStage(finish.key)};try{draw()}finally{dyeing=was}
}
// metal, light, dark, wood
function gunFill(col,wide){
  if(!dyeing.skin){if(col==='#adac75')return null;if(col==='#697659')col=dyeing.map[2]}
  const d=dyeing,i=d.map.indexOf(col),set=finishTiles[d.gun];if(i<0)return !d.skin&&col==='#ffffff66'||!d.skin&&(col==='#596578'||col==='#7d99a2')?null:col;
  if(wide<6)return col;
  const part=['m','l','d','w'][i];if(!set[part])return part==='l'?null:set.m&&part==='w'?gunFill(d.map[0],wide):col;
  const t=gunTile(d.gun,part,set.staged?d.n:0),shift=(set.flow||0)*finishTime();
  t.setTransform(new DOMMatrix().translate(shift%48,-8).scale(1/4));return t
}
// Attachments wear the skin too. Lenses, lasers and small working parts keep their own look.
const partOf={'#43526a':0,'#384461':0,'#50647d':0,'#425275':2,'#394c64':2,'#293549':2,'#293147':2,'#9d704b':3,'#b37436':2,'#c9a24a':2,'#778faa':1};
function partsOn(finish,draw){
  if(!finish?.palette?.length)return draw();
  const was=dyeing;dyeing={gun:finish.key,map:finish.palette,n:liveStage(finish.key),parts:true};try{draw()}finally{dyeing=was}
}
function partFill(col,wide){
  const at=partOf[col],d=dyeing;if(at===undefined)return col;
  return at!==1&&finishTiles[d.gun]?gunFill(d.map[at],wide):d.map[at]
}
// A steady random number for each tile, so they never change between frames
const grain=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v)};
function facets(S,cols,cell=8){
  // A cut gem: jittered points joined into triangles, wrapping at the edges
  const N=S/cell,P=(i,j)=>{const a=((i%N)+N)%N,b=((j%N)+N)%N,k=a*13+b*7+1;return [(i+(grain(k)-.5)*.62)*cell,(j+(grain(k+50)-.5)*.62)*cell]};
  for(let i=-1;i<=N;i++)for(let j=-1;j<=N;j++){
    const a=P(i,j),b=P(i+1,j),d=P(i,j+1),e=P(i+1,j+1),k=(((i%N)+N)%N)*31+(((j%N)+N)%N)*17,flip=grain(k+9)>.5,T=flip?[[a,b,e],[a,e,d]]:[[a,b,d],[b,e,d]];
    T.forEach((t,h)=>{const f=cols[Math.floor(grain(k*2+h+3)*cols.length)];path('M'+t.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')+'Z',f,f,.35)});
    line('M'+a.map(v=>v.toFixed(2)).join(' ')+'L'+(flip?e:b).map(v=>v.toFixed(2)).join(' '),'#ffffff88',.45)
  }
}
const finishTiles={
  diamond:{
    m:S=>facets(S,['#ffffff','#e4f8ff','#bfeaff','#8fd4f7','#ffffff','#4f9fe6','#f3fbff','#ffd9f1','#d8d0ff','#9ff5ea','#2f6fc4','#ffffff'],6),
    d:S=>facets(S,['#2f63b8','#4a86d8','#1f4691','#6aa6ea','#3a74c8','#8cc2f5'],6)
  },
  royal:{
    m(S){const f=c.createLinearGradient(0,-8,0,8);for(const [at,v] of [[0,'#a86a10'],[.18,'#ffe58a'],[.34,'#fff9d8'],[.48,'#ffc532'],[.72,'#d98d14'],[1,'#8a5208']])f.addColorStop(at,v);c.fillStyle=f;for(let y=0;y<S;y+=16){c.save();c.translate(0,y+8);c.fillRect(0,-8,S,16);c.restore()}
      for(let x=0;x<S;x+=16)for(let y=0;y<S;y+=16){path('M'+(x+1)+' '+(y+9)+'Q'+(x+4)+' '+(y+3)+' '+(x+8)+' '+(y+8)+'Q'+(x+12)+' '+(y+13)+' '+(x+15)+' '+(y+7)+'M'+(x+8)+' '+(y+8)+'q-1 -4 2.6 -4.4M'+(x+8)+' '+(y+8)+'q1 4 -2.6 4.4',null,'#7a4606aa',.9)}},
    d(S){rect(0,0,S,S,'#231a14');for(let i=-S;i<S*2;i+=6){line('M'+i+' 0L'+(i+S)+' '+S,'#4a3522',.8);line('M'+i+' 0L'+(i-S)+' '+S,'#4a3522',.8)}for(let x=0;x<S;x+=6)for(let y=0;y<S;y+=6)dot(x,y,.6,'#e0a63a')}
  },
  frost:{
    m(S){rect(0,0,S,S,'#101a30');for(let i=0;i<14;i++)oval(grain(i)*S,grain(i+20)*S,7+grain(i+40)*8,2+grain(i+60)*3,i%2?'#1c2f55':'#16243f');
      for(const [x,y] of [[8,10],[30,4],[22,30],[42,36],[6,40]]){line('M'+x+' '+y+'l7 5l-2 7l8 4m-6 -11l9 -3m-10 14l-6 4','#46cfea',1.1);line('M'+x+' '+y+'l7 5l-2 7l8 4','#dffcff',.45)}},
    d(S){rect(0,0,S,S,'#0a1122');for(let i=0;i<9;i++)line('M'+grain(i)*S+' '+grain(i+9)*S+'l5 3','#26406e',1)}
  },
  ember:{flow:-9,
    m(S){const f=c.createLinearGradient(0,0,0,16);f.addColorStop(0,'#2a1520');f.addColorStop(.35,'#7a1f1c');f.addColorStop(.7,'#f0441f');f.addColorStop(1,'#ffb52b');for(let y=0;y<S;y+=16){c.save();c.translate(0,y);c.fillStyle=f;c.fillRect(0,0,S,16);c.restore();
      for(let x=0;x<S;x+=12){const h=grain(x)*4;flat('M'+x+' '+(y+16)+'Q'+(x+1)+' '+(y+9)+' '+(x+5)+' '+(y+4-h*.4)+'Q'+(x+4.5)+' '+(y+9)+' '+(x+8)+' '+(y+7.5)+'Q'+(x+11)+' '+(y+11)+' '+(x+12)+' '+(y+16)+'Z','#ff7a22');flat('M'+(x+3)+' '+(y+16)+'Q'+(x+4)+' '+(y+12)+' '+(x+6)+' '+(y+9)+'Q'+(x+7)+' '+(y+12)+' '+(x+9)+' '+(y+16)+'Z','#ffe06a')}}},
    d(S){rect(0,0,S,S,'#1d131b');for(let i=0;i<16;i++)dot(grain(i)*S,grain(i+30)*S,.6+grain(i+60)*.8,i%3?'#8a2a1c':'#ff7a2c')}
  },
  slime:{
    m(S){rect(0,0,S,S,'#6fbf1f');for(let i=0;i<20;i++){const x=grain(i)*S,y=grain(i+30)*S,R=1.4+grain(i+60)*3.2;for(const [a,b] of [[0,0],[S,0],[-S,0],[0,S],[0,-S]]){dot(x+a,y+b,R,'#a8ee35');dot(x+a-R*.3,y+b-R*.35,R*.35,'#f2ffb8')}}},
    d(S){rect(0,0,S,S,'#1d3a34');for(let i=0;i<12;i++)dot(grain(i)*S,grain(i+30)*S,1.6,'#2f6b4a')}
  },
  pop:{
    m(S){rect(0,0,S,S,'#ff7dbd');for(let i=-S;i<S*2;i+=12)path('M'+i+' 0h6l-'+S+' '+S+'h-6Z','#fff0f8',null);const cols=['#6ce6e8','#ffdf70','#b06cff','#ff4f9a'];for(let i=0;i<15;i++)local(grain(i)*S,grain(i+20)*S,1,grain(i+40)*3,()=>rect(-2,-.7,4,1.5,cols[i%4],null,0,.7))},
    d(S){rect(0,0,S,S,'#5a2f22');for(let x=0;x<S;x+=8)for(let y=0;y<S;y+=8){rect(x+.8,y+.8,6.4,6.4,'#7a4430',null,0,1);line('M'+(x+1.6)+' '+(y+6)+'V'+(y+1.6)+'H'+(x+6),'#a0644a',.8)}},
    w(S){rect(0,0,S,S,'#e8b26a');for(let i=0;i<S*2;i+=6){line('M'+i+' 0L'+(i-S)+' '+S,'#b9803e',1);line('M'+(i-S)+' 0L'+i+' '+S,'#b9803e',1)}}
  },
  overgrown:{
    m(S){rect(0,0,S,S,'#a8743f');for(let y=2;y<S;y+=4)line('M0 '+y+'Q12 '+(y-2+grain(y)*4)+' 24 '+y+'T'+S+' '+y,y%8===2?'#7d5129':'#c08a50',.9);for(const [x,y] of [[12,12],[36,32]]){oval(x,y,4,2.2,'#7d5129');oval(x,y,2,1,'#5f3f25')}},
    d(S){rect(0,0,S,S,'#4f3420');for(let y=2;y<S;y+=5)line('M0 '+y+'Q24 '+(y+3)+' '+S+' '+y,'#6b4a2c',1)}
  },
  meltdown:{staged:true,
    m(S,n){const rock=['#2b2631','#35252b','#4a2622','#74291a','#b83a14','#ff7a1c'][n],lump=['#3a3342','#48303a','#62302c','#92381e','#d9521a','#ffa028'][n],hot=['#7a2a20','#e0481a','#ff6a22','#ff9a2a','#ffc53a','#ffe886'][n],core=['#a83c26','#ff9a48','#ffc05a','#ffe28a','#fff3b8','#ffffff'][n];
      rect(0,0,S,S,rock);for(let i=0;i<16;i++)oval(grain(i)*S,grain(i+20)*S,4.4,2.6,lump);
      for(let y=0;y<S;y+=16)for(const d of ['M0 9L6 5L11 10L17 4L24 9L30 5L36 11L42 6L48 9','M6 5L8 0M11 10L13 16M24 9L22 16M30 5L32 0M42 6L41 0M36 11L38 16'])local(0,y,1,0,()=>{line(d,hot,1.4+n*.34);line(d,core,.5+n*.2)})},
    d(S,n){rect(0,0,S,S,'#19161e');for(let i=0;i<12;i++)line('M'+grain(i)*S+' '+grain(i+9)*S+'l5 3l4 -2',n>2?'#c2481c':n?'#6e2a20':'#2e2834',.9)}
  }
};
const glint=(x,y,k,out='#5fb6e8')=>local(x,y,k,0,()=>path('M0 -8L1.7 -1.7L8 0L1.7 1.7L0 8L-1.7 1.7L-8 0L-1.7 -1.7Z','#fff',out,.9));
const bottomOf=gun=>gun.id<3?6:7;
// Bits that move or hang off the gun
const finishExtras={
  diamond(gun,end){
    const t=finishTime();
    // Light walks along it, then a few hard sparkles
    for(let i=0;i<4;i++){const turn=t*.75+i*.29,x=-10+((i*19+Math.floor(turn)*13)%Math.max(14,end+6)),k=Math.sin((turn%1)*PI);if(k>.1)glint(x,-5+((i*5+Math.floor(turn)*3)%9),k*(i?.62:1))}
  },
  royal(gun,end){const t=finishTime(),x=-14+((t*34)%(end+80));if(x<end)for(const [a,w] of [[.3,7],[.55,3]]){c.save();c.globalAlpha=a;path('M'+x+' 5L'+(x+5)+' -6H'+(x+5+w)+'L'+(x+w)+' 5Z','#fffbe0',null);c.restore()}const k=Math.sin((t*.6%1)*PI);if(k>.2)glint(end-6-(Math.floor(t*.6)*17)%Math.max(10,end-4),-6,k*.6,'#e0962a')},
  frost(gun,end){
    const y=bottomOf(gun)-2;for(let x=gun.id<3?6:18,i=0;x<end-2;x+=5.5,i++){const h=4+grain(i+gun.id)*7;path('M'+(x-2.4)+' '+y+'H'+(x+2.4)+'L'+x+' '+(y+h)+'Z','#c9f6ff','#3f9fc4',1)}
    line('M'+(gun.id<3?-10:-12)+' -6.5H'+end,'#eafdff',2);for(let x=-8,i=0;x<end;x+=7,i++)dot(x,-7,1.3+grain(i)*1.2,'#f4feff')
  },
  ember(gun,end){const t=finishTime();for(let i=0;i<6;i++){const k=(t*.9+i*.17)%1,x=end-4-i*9;if(x<-12)continue;c.save();c.globalAlpha=1-k;dot(x-k*9,-7-k*14,1.7*(1-k*.5),i%2?'#ffd257':'#ff7a2c');c.restore()}
    for(let x=end-3,i=0;i<3;i++,x-=7){const h=5+Math.sin(t*11+i*2)*2+(game.kick>0?5:0);path('M'+(x+3)+' -6Q'+(x-1)+' '+(-6-h)+' '+(x-6)+' '+(-7-h)+'Q'+(x-4)+' -7 '+(x-6)+' -5Z',i%2?'#ffb52b':'#ff6a22',INK,1.3)}},
  slime(gun,end){const t=finishTime(),y=bottomOf(gun)-3;for(let x=gun.id<3?7:19,i=0;x<end;x+=9,i++){const h=5+grain(i+gun.id)*7+Math.sin(t*1.6+i*2)*1.6;path('M'+(x-3)+' '+(y-3)+'V'+(y+h-3)+'Q'+(x-3)+' '+(y+h)+' '+x+' '+(y+h)+'Q'+(x+3)+' '+(y+h)+' '+(x+3)+' '+(y+h-3)+'V'+(y-3)+'Z','#a8ee35','#33651a',1.4);dot(x-.9,y+h-3.4,.9,'#f2ffb8')}
    const k=(t*.55)%1,x=gun.id<3?16:28;if(k>.35)dot(x,y+10+(k-.35)*30,2.2,'#a8ee35','#33651a',1.2)},
  pop(gun,end){for(let x=gun.id<3?-6:-8,i=0;x<end-2;x+=10,i++)dot(x,-7,2.6,['#6ce6e8','#ffdf70','#ff4f9a'][i%3],INK,1.3)},
  overgrown(gun,end,n){
    // One vine that winds round the gun. The longer the run, the more of it there is.
    const small=gun.id<3?.74:1,far=Math.min(end+2,(gun.id<3?16:34)+n*(end/6)),top=-8,low=8,turn=gun.id<3?15:22;
    let d='M-20 '+low,side=1;for(let x=-20+turn;x<=far;x+=turn){side=-side;d+='Q'+(x-turn*.35)+' '+(side<0?low:top)+' '+x+' '+(side<0?top:low)}
    line(d,'#173f22',6.4*small);line(d,'#4d9a3a',3.4*small);
    const leaf=(x,y,a,s,col)=>local(x,y,s*small,a,()=>{path('M0 0Q-5 -8 1 -17Q9 -9 0 0Z',col,'#1d5128',1.6);line('M0 -2L1 -12','#d8f59a',1.3)});
    const spots=gun.id<3?[[-9,-7],[15,-6]]:[[-12,-8],[14,-8],[Math.min(far-4,40),-7]];
    spots.forEach(([x,y],i)=>{leaf(x,y,-.75,.95,'#5fc24d');leaf(x+1,y,.7,1,'#86dc58');if(gun.id>2||n>2)leaf(x,y,.02,1.12,'#6fce50')});
    for(let i=0;i<n;i++)leaf(-16+((i*23)%Math.max(20,far+10)),low-2,2.5+i*.5,.7+n*.04,i%2?'#4dab43':'#86dc58');
    // A tendril that lets go of the end
    line('M'+(far-2)+' '+(side<0?top:low)+'q7 -5 9 0q0 4 -4 3','#4d9a3a',2);
    const flower=(x,y,col,s=1)=>local(x,y,s*small,0,()=>{for(let a=0;a<5;a++)dot(Math.cos(a*1.257)*4.4,Math.sin(a*1.257)*4.4,3.4,col,INK,1.1);dot(0,0,2.7,'#ffcf45',INK,1.1)});
    if(gun.id>2)flower(-2,-10,'#fff4dc');
    if(n>=3)(gun.id<3?[[24,4,'#ff9ac0']]:[[-20,5,'#ff9ac0'],[26,6,'#b98cff'],[end-6,-7,'#ff8a5a']]).slice(0,n-2).forEach(([x,y,col])=>flower(x,y,col))
  },
  meltdown(gun,end,n){const t=finishTime(),glowy=.72+.28*Math.sin(t*2.2),X=gun.id<3?-6:-8,q=(end-X)/5;
    // Never quite cold: one crack stays lit from the start
    c.save();c.globalAlpha=n?1:glowy;
    const crack=(d,w)=>{line(d,'#7a1f12',w+2.2);line(d,'#ff7a2c',w);line(d,'#ffe08a',w*.4)};
    crack('M'+X+' -6L'+(X+q*.35)+' -2L'+(X+q*.2)+' 2L'+(X+q*.8)+' 6',2.3);crack('M'+(X+q*1.7)+' 6L'+(X+q*1.9)+' 1L'+(X+q*2.4)+' -1L'+(X+q*2.5)+' -6M'+(X+q*1.9)+' 1L'+(X+q*1.5)+' -2',1.7);
    crack('M'+(X+q*3.5)+' -6L'+(X+q*3.7)+' -2L'+(X+q*4.3)+' 0L'+(X+q*4.2)+' 5',2);for(const [k,y,z] of [[1.15,-3,1.7],[3,3,1.4],[4.7,-3,1.2]])dot(X+q*k,y,z,'#ff9a3a');c.restore();
    if(n>=3)for(let i=0;i<n;i++){const k=(t*.8+i*.23)%1;c.save();c.globalAlpha=1-k;dot(-16+((i*23)%(end+14)),-7-k*17,1.8,'#ffd257');c.restore()}}
};
// ---------- Skin you cannot buy at the chemist ----------
const skinTiles=new Set(['alien','frostbite','radio','marble','molten','cosmic','burnt','carrot']);
function skinOn(o,draw){
  if(!skinTiles.has(o.skin)||suits[o.body])return draw();
  const was=dyeing;dyeing={gun:'skin_'+o.skin,map:[...complexions[o.skin],'-'],n:0,skin:true};try{draw()}finally{dyeing=was}
}
const wrapDots=(S,x,y,fn)=>{for(const a of [0,S,-S])for(const b of [0,S,-S])local(x+a,y+b,1,0,fn)};
Object.assign(finishTiles,{
  skin_burnt:{m(S){rect(0,0,S,S,'#ff7a62');for(const [x,y,r] of [[10,12,6],[34,30,7],[40,8,4],[16,38,4]])wrapDots(S,x,y,()=>oval(0,0,r,r*.7,'#ff9a84'))}},
  skin_alien:{m(S){rect(0,0,S,S,'#3fd0c0');for(const [x,y,r] of [[8,9,3.4],[24,18,2.2],[38,8,2.8],[14,31,2.4],[32,36,3.6],[45,26,1.8],[4,43,2]])wrapDots(S,x,y,()=>{dot(0,0,r,'#1f9a9c');dot(-r*.3,-r*.3,r*.35,'#7df0e2')})}},
  skin_frostbite:{m(S){rect(0,0,S,S,'#9fd4f5');for(const [x,y] of [[10,12],[33,7],[24,30],[42,38],[6,40]])wrapDots(S,x,y,()=>{for(let i=0;i<3;i++)local(0,0,1,i*PI/3,()=>line('M-4.5 0H4.5','#effbff',1.3))})}},
  skin_radio:{m(S){rect(0,0,S,S,'#b6f52e');for(const [x,y,r] of [[9,10,6],[33,22,8],[15,38,5]])wrapDots(S,x,y,()=>dot(0,0,r,'#d8ff6a'))}},
  skin_marble:{m(S){rect(0,0,S,S,'#eeedf3');for(const d of ['M-4 10Q8 6 14 16T30 20T52 10','M14 16Q16 28 8 36T4 52','M30 20Q38 30 34 40T44 52'])for(const [w,k] of [[2.6,'#cfd0da'],[.9,'#8d8fa3']])line(d,k,w)}},
  skin_molten:{m(S){rect(0,0,S,S,'#3a2f36');for(const d of ['M0 11L8 7L15 14L24 8L33 15L41 9L48 11','M15 14L18 26L9 34L12 48','M33 15L30 27L38 36L34 48','M18 26L30 27M9 34L0 36M38 36L48 36'])for(const [w,k] of [[2.6,'#d93a14'],[1.1,'#ffb040']])line(d,k,w)}},
  skin_carrot:{m(S){const f=c.createLinearGradient(0,0,S,S);for(const [at,v] of [[0,'#ffc532'],[.2,'#fff3a8'],[.32,'#ffc532'],[.55,'#e0951a'],[.7,'#ffe27a'],[.82,'#ffc532'],[1,'#ffc532']])f.addColorStop(at,v);c.fillStyle=f;c.fillRect(0,0,S,S)},l(S){rect(0,0,S,S,'#c47a12')}},
  skin_cosmic:{flow:3,m(S){const f=c.createLinearGradient(0,0,S,S);f.addColorStop(0,'#33226e');f.addColorStop(.5,'#5a2f9a');f.addColorStop(1,'#33226e');c.fillStyle=f;c.fillRect(0,0,S,S);for(let i=0;i<22;i++)dot(grain(i)*S,grain(i+40)*S,.5+grain(i+80)*1.1,['#fff','#ffe9a0','#a8e8ff'][i%3]);for(const [x,y] of [[12,30],[36,12]])star(x,y,3,'#fff',null)}}
});



;
// ../survival/rides.js

// Ways of getting about. They only change what is under the belt, so aim, speed and hitboxes stay the same.
// under: drawn before the body. over: drawn after it. lean tips the body about the shoulder, where the gun is held.
const wheel=(x,y,r,t)=>{dot(x,y,r,'#39404f',INK,2.4);local(x,y,1,t,()=>seg(-r*.6,0,r*.6,0,'#aeb9c8',1.8))};
const rides={
  chair:{legs:t=>[-.9,-1.3,-7],
    under(t,w){line('M-3 -20V-7',INK,8);line('M-3 -20V-7','#8793a5',3.4);line('M-19 -3L-3 -8L15 -3',INK,7);line('M-19 -3L-3 -8L15 -3','#5b6a80',3);for(const x of [-19,-3,15])wheel(x,-1,4.4,t);rect(-31,-61,8,37,'#2f3a52',INK,3.4,4);rect(-28,-25,38,9,'#3c4a66',INK,3.4,4)}},
  moonwalk:{lean:(t,w)=>-.1*w,legs:(t,w)=>[-Math.sin(-t*.7)*w,Math.sin(-t*.7)*w,0],flat:true,
    under(t,w){if(w>.3)for(let i=0;i<3;i++){const k=(t*.13+i/3)%1;c.save();c.globalAlpha=(1-k)*w;flat2(14+k*34,-3-i*4,5*(1-k)+1.5,'#fff6c9');c.restore()}}},
  penguin:{lean:(t,w)=>Math.sin(t)*.15*w,legs:(t,w)=>[Math.max(0,Math.sin(t))*.7*w,Math.max(0,-Math.sin(t))*.7*w,0]},
  tiptoe:{lean:(t,w)=>.09*w,legs:(t,w)=>[-Math.sin(t*.8)*1.5*w,Math.sin(t*.8)*1.5*w,0],
    under(t,w){if(w>.5&&Math.sin(t*.8)>.86)label('tip',-40,-8,12,'#fffdf0',INK,3)}},
  board:{lean:(t,w)=>.07*w,legs:(t,w)=>[.75,-.75,-9],
    under(t,w){path('M-34 -13Q-28 -7 -22 -7H22Q28 -7 34 -13',null,INK,10);path('M-34 -13Q-28 -7 -22 -7H22Q28 -7 34 -13',null,'#ff5a7e',5);wheel(-17,-1.6,4.6,t*2);wheel(17,-1.6,4.6,t*2)}},
  ball:{lean:(t,w)=>Math.sin(t*1.2)*.06*w,legs:()=>[-1.2,1.1,-15],
    under(t,w){const s=1-Math.abs(Math.sin(t*1.2))*.12*w,W=34/s,H=27*s,y=-H+2;oval(0,y,W,H,'#3f8fe0',INK,3.8);path('M'+-W*.92+' '+(y-H*.4)+'Q0 '+(y+H*.25)+' '+W*.92+' '+(y-H*.4)+'M'+-W*.96+' '+(y+H*.25)+'Q0 '+(y+H*.95)+' '+W*.96+' '+(y+H*.25),null,'#ffcf45',4);oval(-17,y-H*.55,8,3.6,'#bfe0ff')},
    over(t,w){const s=1-Math.abs(Math.sin(t*1.2))*.12*w,y=-44*s;for(const x of [-24,24]){line('M'+x+' '+(y+6)+'V'+(y-4),INK,8);dot(x,y-6,6,'#ff5a7e',INK,2.8);dot(x-1.6,y-8,1.6,'#ffc0cf')}}},
  trolley:{legs:()=>[.2,-.2,-11],
    under(t){path('M-36 -44H54L45 -13H-28Z','#dfe8f466',INK,3);line('M-36 -45L-45 -58H-56',INK,8);line('M-36 -45L-45 -58',"#cfd9e6",3);line('M-45 -58H-56','#ff4d43',4.6)},
    over(t){for(let x=-29;x<50;x+=9)line('M'+x+' -41L'+(x*.84-1)+' -14','#e8eef6',2.2);for(const y of [-35,-27,-19])line('M'+(-34+(y+44)*.2)+' '+y+'H'+(52-(y+44)*.28),'#e8eef6',2.2);line('M-36 -44H54L45 -13H-28Z',INK,6);line('M-36 -44H54L45 -13H-28Z','#f4f8fc',2.8);path('M46 -46H58L51 -20H41Z','#ff4d43',INK,2.8);line('M50 -40L47 -26','#ffb0aa',2);line('M-28 -13L-31 -5H42',INK,5.4);line('M-28 -13L-31 -5H42','#aeb9c8',2.2);wheel(-28,-1,5,t*2);
      // That wheel
      local(42,-1,1,.35+Math.sin(t*5)*.35,()=>wheel(0,0,5,t*2))}},
  pogo:{lean:(t,w)=>Math.sin(t*.6)*.05*w,legs:()=>[1.1,-1.1,-29],
    under(t,w){const k=Math.abs(Math.sin(t*1.1))*w,L=25+k*7,y0=-29,n=4;line('M0 -62V-29',INK,9);line('M0 -62V-29','#e2483d',4.6);
      // A proper spring: three fat coils you can see squash
      for(let i=0;i<n;i++){const y=y0+3+i*(L-9)/n;line('M-9 '+(y+4)+'L9 '+y,INK,7)}for(let i=0;i<n;i++){const y=y0+3+i*(L-9)/n;line('M-9 '+(y+4)+'L9 '+y,'#dbe4ef',3.4)}
      line('M0 '+y0+'V'+(y0+L-4),INK,5);line('M0 '+y0+'V'+(y0+L-4),'#5b6a80',2);
      line('M-20 -29H20',INK,9);line('M-20 -29H20','#ffcf45',4.4);const b=y0+L-3;path('M-8 '+(b-3)+'H8L11 '+(b+5)+'H-11Z','#2a303d',INK,2.6);if(k<.15&&w>.5)for(const x of [-18,18])line('M'+x+' 0L'+x*1.5+' -5','#fff6c9',2.8)}},
  steed:{lean:(t,w)=>Math.sin(t*1.5)*.06*w,
    over(t,w){const a=Math.sin(t*1.5)*.07*w,clock=dyeClock(),blink=clock%6.3<.16;
      line('M-37 0L46 -9',INK,9);line('M-37 0L46 -9','#b9854e',4.6);line('M-30 -2L20 -7','#e0b37e',1.5);wheel(-38,0,6,t);
      // Trevor. Nobody is sure about Trevor.
      local(48,-12,1.2,a-.02,()=>{
        path('M-9 10Q-14 -8 -6 -20L-9 -31L1 -26L6 -34L10 -23Q17 -19 21 -10L33 -2Q38 5 32 10Q26 13 19 9L9 5L7 14Z','#b8703a',INK,3.4);
        path('M-9 11L-16 5L-11 1L-18 -6L-11 -9L-15 -17L-7 -18L-9 -25L0 -23L-3 -14Q-7 -3 -2 10Z','#4a2c1c',INK,2.6);
        path('M21 -7Q32 -4 34 3Q34 10 27 10Q20 9 18 2Z','#f1ddb8',INK,2.6);oval(30,1.6,1.4,2,INK);line('M23 7Q27 7.5 31 6',INK,1.8);
        if(blink)line('M8 -13H16',INK,2.6);else{dot(12,-13,5,'#fff',INK,2.2);dot(13.4,-12.4,2.1,INK)}line('M6 -19L17 -16',INK,3.2);
        line('M17 -14L13 6M20 0Q14 -2 2 4','#e2332b',3.4);dot(15.4,-3,3,'#ffcf45',INK,1.6);line('M-5 -28L-2 -24','#e8a880',2)
      })}},
  duck:{lean:(t,w)=>Math.sin(t*.8)*.05*w,legs:()=>[-1,-.6,-16],
    under(t,w){const r=Math.sin(t*.8)*2*w;local(0,r*.5,1,r*.012,()=>{path('M-54 -38Q-47 -25 -34 -29Q-10 -38 26 -31Q48 -27 46 -14Q42 0 18 1H-20Q-52 0 -54 -38Z','#ffd83a',INK,3.8);flat('M-45 -22Q-38 -3 -14 -3H20Q38 -4 42 -14Q24 -7 -6 -8Q-34 -10 -45 -22Z','#eeb121')})},
    over(t,w){const r=Math.sin(t*.8)*2*w,look=dyeClock()%7<.18;local(0,r*.5,1,r*.012,()=>{
      path('M-34 -21Q-18 -31 8 -22Q0 -5 -18 -7Q-32 -9 -34 -21Z','#ffc12b',INK,3);line('M-26 -17Q-16 -20 -4 -17','#ffe98a',2.4);
      dot(47,-26,15,'#ffd83a',INK,3.6);path('M42 -40Q41 -50 49 -48Q47 -43 51 -40Z','#ffd83a',INK,2.4);flat('M37 -30Q39 -38 48 -38Q42 -34 42 -28Z','#fff08a');
      path('M57 -29Q71 -34 78 -26Q74 -20 58 -20Z','#ff8c28',INK,3);line('M60 -25H72','#b4531a',1.8);if(look)line('M47 -29H54',INK,2.6);else{dot(51,-29,3.4,INK);dot(52.2,-30.2,1.2,'#fff')}})}}
};
const rideNotes={classic:'One foot, then the other. It has worked so far.',chair:'Borrowed from a meeting you will not be going back to.',moonwalk:'Technically you are still going forwards.',penguin:'Very cold feet.',tiptoe:'They can hear you anyway. It is about the effort.',board:'Knee pads sold separately.',ball:'For indoor use only. This is outdoors.',trolley:'One wheel does what it likes.',pogo:'A terrible idea on grass.',steed:'He is called Trevor. He is a stick.',duck:'The floor is lava. The duck is not.'};
const rideOf=o=>rides[o.walk];
// Legs that suit the ride, or the ordinary walk.
function stepsFor(o,t,w){const r=rideOf(o);return r?.legs?r.legs(t,w):[-w*Math.sin(t),w*Math.sin(t),0]}



;
// ../survival/trouble.js

// Three zombies who make you move, and what they leave lying about.
// Each warning has its own shape: a circle for a brick, a box for a wall, a triangle for a hole.
function brickArt(x,y,s,a=0){local(x,y,s,a,()=>{rect(-13,-7,26,14,'#c9593f',INK,3,2);rect(-10,-5,18,3.4,'#ec8a68');rect(-8,1.6,4,3,'#8f3a2c');rect(3,1.6,4,3,'#8f3a2c')})}
// Drawn on the grass, under everyone
function warnings(g){
  const S=g.scale;
  for(const m of g.marks){
    const left=m.thrown?.5*(1-(m.glob?.t||0)):.5+.5*Math.max(0,m.z.lift),pulse=.5+.5*Math.sin(g.time*14);
    oval(m.x,m.y,52*S,30*S,'#ff7a2c'+(m.thrown?'55':'33'));oval(m.x,m.y,52*S,30*S,null,INK,6*S);oval(m.x,m.y,52*S,30*S,null,'#ff8a3a',3*S);
    oval(m.x,m.y,(8+112*left)*S,(5+64*left)*S,null,pulse>.4?'#fff1c4':'#ffb45e',3.4*S)
  }
  for(const z of g.enemies){
    if(z.hp>0&&z.x<g.line-20*S&&!(z.dig&&z.dig.s!=='in')){const k=.5+.5*Math.sin(g.time*11),s=z.k.size*S;oval(z.x,g.foot(z.lane),46*s,14*s,'#ff3d2c'+(k>.5?'66':'33'),'#ff5a45',3.6*S)}
    if(z.dig?.s==='mound'){const y=g.foot(z.lane),k=(g.time*1.6)%1;oval(z.x,y,(34+k*46)*S,(11+k*15)*S,null,'#ff5a3c'+Math.round(255*(1-k)).toString(16).padStart(2,'0'),4.4*S)}
    if(z.build>0){
      const x=z.x-62*S,y=g.foot(z.lane),k=1-z.build/3;
      c.save();c.setLineDash([9*S,7*S]);rect(x-13*S,y-92*S,26*S,94*S,'#ffe08a22','#ffd257',3.4*S,3);c.restore();
      rect(x-11*S,y-90*S*k,22*S,90*S*k,'#d9a25a99',null)
    }
    if(z.dig&&z.dig.s!=='in'){
      const y=g.foot(z.lane),t=g.time;
      for(const p of z.dig.trail)oval(p[0],p[1],(11+p[2]*3)*S,4.6*S,'#6b4a2c',INK,2);
      if(z.dig.s==='run'){oval(z.x,y-3*S,24*S,10*S,'#7a5534',INK,3);for(let i=0;i<4;i++){const k=(t*2.4+i*.25)%1;dot(z.x+(i*13-20)*S,y-(6+k*22)*S,(3.4-k*2)*S,'#8a6238',INK,1.4)}}
    }
  }
}
function moundArt(g,z){
  const S=g.scale,y=g.foot(z.lane),shake=Math.sin(g.time*34)*1.6*S,left=z.dig.t/3;
  oval(z.x,y+1,40*S,11*S,'#0d2d3080');
  local(z.x+shake,y,S,0,()=>{path('M-37 1Q-28 -17 -13 -20Q-3 -29 11 -21Q28 -17 37 1Q0 7 -37 1Z','#8a6238',INK,3.6);flat('M-28 -3Q-20 -15 -7 -17Q0 -23 8 -18Q-8 -12 -12 -2Z','#b58450');for(const [x,Y,r] of [[-18,-5,3],[6,-8,3.6],[21,-4,2.6]])dot(x,Y,r,'#5d4024',INK,1.4);
    if(z.flash>0)path('M-37 1Q-28 -17 -13 -20Q-3 -29 11 -21Q28 -17 37 1Q0 7 -37 1Z','#fff6b080',null);
    if(left<.45)for(const k of [-1,1])local(k*11,-20+left*16,1,k*.2,()=>{path('M-5 6V-5Q-6 -13 -2 -13L0 -7L2 -13L4 -7Q8 -11 6 -4L5 6Z','#a5cf67',INK,2.2)})});
  // A triangle that fills up as time runs out
  const X=z.x,Y=y-64*S+Math.sin(g.time*7)*3*S;
  local(X,Y,S,0,()=>{path('M0 -25L25 17H-25Z','#5a1420',INK,7);c.save();c.beginPath();c.rect(-30,-26+43*left,60,60);c.clip();path('M0 -25L25 17H-25Z','#ff3b3b',null);c.restore();path('M0 -25L25 17H-25Z',null,'#ffd0b8',2.6);label('!',0,3,27,'#fff',INK,4)});
  if(z.hp<z.hpMax){rect(z.x-25*S,y+8*S,50*S,6*S,INK,null,0,3);rect(z.x-23.5*S,y+9.4*S,47*S*z.hp/z.hpMax,3.2*S,'#ff5a50')}
}
function plankArt(g,p){
  const S=g.scale,y=g.foot(p.lane),f=p.hp/p.max,hidden=g.enemies.some(z=>z.hp>0&&z.lane===p.lane&&z.x>p.x-6*S&&z.x<p.x+100*S);
  oval(p.x+4*S,y+1,24*S,6*S,'#0d2d3080');
  c.save();if(hidden)c.globalAlpha*=.6;
  local(p.x+(p.flash>0?Math.sin(g.time*70)*2:0),y,S,p.born<.2?(.2-p.born)*2:0,()=>{
    line('M15 0L7 -46',INK,8);line('M15 0L7 -46','#8a5a32',3.6);
    for(const [i,Y] of [0,1,2,3].entries()){if(f<.72&&i===3||f<.45&&i===1)continue;const top=-92+Y*23;rect(-12,top,23,21,['#d9a25a','#c98e48','#dfae69','#c08443'][i],INK,3,2);line('M-7 '+(top+7)+'H5M-4 '+(top+14)+'H7','#94632f',1.8);dot(-8,top+4,1.4,INK);dot(7,top+17,1.4,INK)}
    if(f<.72)path('M-11 -20L-5 -13L-9 -7L-2 -1',null,INK,2.4);if(f<.45)path('M9 -88L3 -80L8 -74',null,INK,2.4);
    if(p.flash>0)rect(-12,-92,23,92,'#fff8d055')
  });
  c.restore()
}
function daze(g){
  if(!(g.daze>0))return;
  const S=g.scale,p=g.player;
  for(let i=0;i<4;i++){const a=g.time*7+i*PI/2;star(p.x+Math.cos(a)*31*S,p.y-(132-Math.sin(a)*7)*S,7*S,'#ffe14d')}
}
const newcomers={15:['The Delinquent','Step out of the circle'],16:['The Builder','Shoot round his walls'],17:['The Burrower','Watch behind you']};
// ---------- What kind of run was that? ----------
// Rarest first. The first one that fits is the one you get.
const runTitles=[
  ['duck','Waterfowl of Mass Destruction','500 kills dressed as a duck',g=>g.duckkills>=500],
  ['pistol','Budget Cuts','Wave 15 with only a pistol',g=>g.done>=15&&g.fired===1],
  ['money','The Accountant','$100,000 left in the bank',g=>g.cash>=100000],
  ['still','Part of the Furniture','Ten waves without taking a step',g=>g.done>=10&&g.still>=g.done],
  ['sharp','Professionally Unpleasant','Over 95% accuracy',g=>g.shots>=100&&g.landed/g.shots>=.95],
  ['landlord','Landlord','Ten waves and not one repair',g=>g.done>=10&&!g.fixed],
  ['boom','Planning Permission Denied','100 kills with explosives',g=>g.boomkills>=100],
  ['brick','Qualified Bricklayer','50 bags patched by hand',g=>g.mends>=50],
  ['miss','A Warning Shot Enthusiast','Under 25% accuracy',g=>g.shots>=100&&g.landed/g.shots<.25],
  ['short','Briefly Employed','Lost on wave 1',g=>!g.done],
  ['walk','Getting Your Steps In','Never stood still for long',g=>g.trek>=1200],
  ['heads','Not a Body Person','Nine in ten kills to the head',g=>g.kills>=60&&g.headkills/g.kills>=.9],
  ['spend','Shopaholic','Not a dollar left to your name',g=>g.done>=5&&g.cash<20],
  ['deep','Still Here','Past wave 25',g=>g.done>=25],
  ['some','Survivor','You were there. It counts',()=>true]
];
const titleFor=g=>runTitles.find(t=>t[3](g));



;
// ../survival/suits.js

// Full-body transformations. Each one replaces the legs, body and head, and keeps the gun where it was.
const checkerA='#e63cff',checkerB='#0e0b18';
function checks(x,y,w,h,n){const s=w/n;for(let i=0;i<n;i++)for(let j=0;j*s<h-.1;j++)rect(x+i*s,y+j*s,s+.4,Math.min(s,h-j*s)+.4,(i+j)%2?checkerB:checkerA)}
const stumpLeg=(col,shoe)=>(x,phase)=>{const foot=-phase*8,y=-5-Math.max(0,phase)*4;local(x,0,1,0,()=>{line('M0 -22L'+foot+' '+y,INK,11);line('M0 -22L'+foot+' '+y,col,5.6);path('M'+(foot-7)+' '+(y+5)+'V'+(y-2)+'Q'+foot+' '+(y-6)+' '+(foot+8)+' '+(y-1)+'Q'+(foot+13)+' '+(y+1)+' '+(foot+12)+' '+(y+5)+'Z',shoe,INK,3)})};
// Eyes for things that should not have any
function dolly(o,x,y,aim,r=8){
  const her=lottie(o),iris=eyeColors[o.survivor],shut=o.face==='sleep';
  for(const [dx,k] of [[0,1],[18,.86]]){oval(x+dx,y,r*k,(shut?2.4:r*1.12)*1,'#fffef4',INK,2.6);if(!shut){oval(x+dx+2.6,y+1+aim*3,r*.5*k,r*.62,iris,INK,1.5);dot(x+dx+3,y+1+aim*3,r*.25,INK);dot(x+dx+4,y-1+aim*3,1.3,'#fff')}}
  if(her)line('M'+(x-6)+' '+(y-7)+'l-5 -4M'+(x-2)+' '+(y-9)+'l-3 -5M'+(x+22)+' '+(y-8)+'l4 -5',INK,2.4)
}
const beardTone=o=>o.style==='bald'?ownHair.james:hairTone(o);
const suits={
  duck:{skin:duckSkin,cloth:duckSkin,leg:duckLeg,body:()=>duckBody(),head:(o,aim)=>duckHead(o,aim),neck:true},
  vend:{skin:['#e0363c','#a3222c','#ff8a80'],cloth:['#e0363c','#a3222c','#ff8a80'],leg:stumpLeg('#39404f','#2a303d'),
    body(o,t,aim){
      rect(-34,-113,66,96,'#e0363c',INK,4,7);rect(-34,-113,13,96,'#a3222c',null,0,6);rect(-34,-113,66,96,null,INK,4,7);
      rect(-17,-110,45,27,'#ffe9c4',INK,2.8,4);dolly(o,-2,-97,aim,7);
      // Coin slot for a mouth, and a beard because it is still James in there
      if(!lottie(o)&&o.beard==='none'){const [shade,shine]=beardTone(o);path('M-13 -84H27L24 -75L18 -78L13 -72L6 -77L0 -72L-6 -78L-11 -74Z',shade,INK,2.4);line('M-4 -82L-2 -78M12 -82L14 -77',shine,1.7)}
      rect(1,-87,13,4,INK,'#8f9bb0',1.6,1);
      rect(-17,-69,34,37,'#243b57',INK,2.8,3);
      const snacks=['#ffd257','#6fe05a','#ff8a3a','#7dd3ff','#ff7ab8','#fff','#ffd257','#b98cff','#6fe05a'];
      for(let i=0;i<9;i++){const x=-14+(i%3)*10.4,y=-66+Math.floor(i/3)*11.6;rect(x,y,7.4,8.6,snacks[i],INK,1.5,1.4);rect(x+1.4,y+2.8,4.6,2,'#00000040')}
      // One of them has been stuck since Tuesday
      local(3,-30,1,.62,()=>{rect(-5,-6,10,12,'#ff8a3a',INK,1.900,1.500);rect(-3,-2,6,3,'#fff')});
      flat('M-15 -67H-8L-15 -45Z','#ffffff60');rect(20,-66,8,12,'#cfd9e6',INK,2,1);for(const y of [-49,-43,-37])dot(24,y,2,'#ffe27a',INK,1.2);rect(-15,-29,30,9,'#1c2433',INK,2.6,2);line('M-11 -25H11','#5b6a80',2)
    },
    head(o){c.translate(0,-21);suitHat(o,['#e0363c','#a3222c'])}},
  trench:{skin:duckSkin,cloth:['#c9a877','#8f7149','#ead0a2'],leg:duckLeg,
    body(o,t){
      // Three bulges. Perfectly normal shoulders, waist and knees.
      const w=Math.sin(t*2.2)*1.2;path('M-14 -63Q-29 -58 -26 -47Q'+(-33-w)+' -39 -27 -32Q'+(-34+w)+' -20 -28 -9L-7 -12L-2 -7L7 -12L29 -9Q'+(33-w)+' -22 26 -32Q'+(32+w)+' -40 24 -48Q27 -59 14 -63Z','#c9a877',INK,4);
      flat('M-22 -51Q-28 -40 -23 -33Q-29 -21 -24 -13L-10 -15Q-16 -36 -12 -58Z','#a5865a');line('M3 -60Q0 -36 2 -10',"#6b5132",3);
      const k=t%9,out=k>6.6?Math.min(1,(k-6.6)*4,(9-k)*4):0;
      if(out>0){c.save();c.beginPath();c.rect(2,-64,70,52);c.clip();local(2+out*24,-46,1,Math.sin(t*9)*.05*out,()=>{dot(0,0,11,'#ffd83a',INK,3);dot(4,-3,2.2,INK);path('M9 -1Q19 -3 21 2Q16 6 8 5Z','#ff8c28',INK,2.2)});c.restore()}
      rect(-27,-37,53,7,'#8f7149',INK,2.8,2);rect(4,-39,11,11,'#ffcf45',INK,2.4,2);
      path('M-16 -65L-24 -56L-9 -50L1 -60L12 -50L22 -58L14 -65Z','#dcbb88',INK,3);for(const y of [-24,-17])dot(10,y,2,'#5a4126')
    },
    head(o,aim){
      duckHead({...o,hat:'crown0',beard:'shave'},aim);
      if(o.hat==='none'||o.hat==='duck'){path('M-27 -14Q-31 -41 -12 -46Q2 -39 14 -46Q30 -40 27 -14Z','#8a6f4a',INK,4);flat('M-23 -17Q-26 -36 -12 -41Q-16 -28 -13 -17Z','#b3936a');path('M-27 -23Q0 -31 27 -23L28 -14Q0 -21 -28 -14Z','#3b2f24',INK,2.4);path('M-46 -11Q-42 -20 0 -20Q42 -20 47 -10Q30 -4 0 -11Q-30 -4 -46 -11Z','#9c7e55',INK,3.6)}
      else suitHat(o,duckSkin)
    }},
  proto:{skin:['#aeb7c2','#838d9b','#d9e0e8'],cloth:['#aeb7c2','#838d9b','#d9e0e8'],leg:stumpLeg('#aeb7c2','#838d9b'),
    body(o,t){
      path('M-17 -62H16L19 -20H-19Z','#aeb7c2',INK,3.8);flat('M-14 -59H-4L-7 -23H-16Z','#838d9b');line('M-17 -62L19 -20M16 -62L-19 -20M-18 -41H18M0 -62V-20M-17 -52H17M-18 -30H18','#39404f',1.2);
      // Construction guides nobody deleted
      line('M0 -41L38 -41',"#ff4a4a",2.6);flat('M38 -45L46 -41L38 -37Z','#ff4a4a');line('M0 -41V-1','#4fb4f2',0.01);c.save();c.setLineDash([5,4]);c.lineDashOffset=-t*12;rect(-31,-119,63,118,null,'#7dffb0',1.8);c.restore();for(const [x,y] of [[-31,-119],[32,-119],[-31,-1],[32,-1]])rect(x-3,y-3,6,6,'#fff','#2f8f6a',1.6)
    },
    head(o){c.save();c.beginPath();c.arc(0,-1,28,0,TAU);c.clip();checks(-28,-29,56,56,4);c.restore();dot(0,-1,28,null,INK,4);glasses(o);suitHat(o,['#aeb7c2','#838d9b'])}},
  sack:{skin:['#d9a862','#a8763c','#f0cb92'],cloth:['#d9a862','#a8763c','#f0cb92'],leg:stumpLeg('#b98548','#8a5a32'),
    body(o,t,aim){
      const k=(t*1.1)%1;for(let i=0;i<3;i++){const p=(k+i/3)%1;dot(-29-p*5,-46+p*p*42,1.9*(1-p*.5),'#f0cb92')}
      [[-22,36,'#cf9c55'],[-51,33,'#dcac68'],[-86,31,'#e6ba78']].forEach(([y,w,f],i)=>{const h=i===2?21:16,s=i%2?-1:1;
        path('M'+-w+' '+(y-h*.7)+'Q'+(-w-7)+' '+(y-h-4)+' '+(-w+7)+' '+(y-h)+'Q0 '+(y-h-5)+' '+(w-7)+' '+(y-h)+'Q'+(w+7)+' '+(y-h-4)+' '+w+' '+(y-h*.7)+'Q'+(w+5)+' '+y+' '+w+' '+(y+h*.7)+'Q'+(w+7)+' '+(y+h+4)+' '+(w-7)+' '+(y+h)+'Q0 '+(y+h+4)+' '+(-w+7)+' '+(y+h)+'Q'+(-w-7)+' '+(y+h+4)+' '+-w+' '+(y+h*.7)+'Q'+(-w-5)+' '+y+' '+-w+' '+(y-h*.7)+'Z',f,INK,3.8);
        flat('M'+(-w+3)+' '+(y+h*.35)+'Q0 '+(y+h*.8)+' '+(w-3)+' '+(y+h*.35)+'L'+(w-6)+' '+(y+h*.8)+'Q0 '+(y+h*1.05)+' '+(-w+6)+' '+(y+h*.8)+'Z','#a8763c');line('M'+(-w+7)+' '+(y-h*.6)+'Q0 '+(y-h*.95)+' '+(w-9)+' '+(y-h*.6),'#f7dcab',2.6);
        for(let j=0;j<4;j++)line('M'+(-w+9+j*5*s+(s<0?20:0))+' '+(y+h*.1)+'v5','#8a5a32',1.7)});
      line('M-27 -101Q-20 -97 -22 -84','#8a5a32',2.200);for(const y of [-99,-94,-89])line('M-27 '+y+'L-19 '+(y+1),'#8a5a32',1.800);path('M27 -101L36 -108L33 -100L40 -98L31 -93Z','#fff0c8',INK,2);
      dolly(o,0,-92,aim,8.4);
      if(!lottie(o)&&o.beard==='none'){const [shade,shine]=beardTone(o);path('M-10 -81Q6 -74 27 -81Q28 -67 16 -62L10 -66L4 -61L-2 -66Q-10 -70 -10 -81Z',shade,INK,2.6);line('M2 -74L4 -69M14 -74L13 -69',shine,1.8)}else line('M3 -77Q10 -72 18 -77',INK,2.8)
    },
    head(o){c.translate(0,-15);suitHat(o,['#d9a862','#a8763c'])}},
  box:{skin:['#c9995f','#9a6d3a','#e6c08a'],cloth:['#c9995f','#9a6d3a','#e6c08a'],leg:stumpLeg('#39404f','#8a5a32'),
    body(o,t,aim){
      path('M-34 -110L-47 -121L-13 -124L-2 -110Z','#b58448',INK,3.4);path('M33 -110L45 -120L16 -123L4 -110Z','#dcb077',INK,3.4);
      rect(-36,-110,70,93,'#c9995f',INK,4,3);rect(-36,-110,13,93,'#9a6d3a',null,0,2);rect(-36,-110,70,93,null,INK,4,3);
      rect(-3,-110,12,24,'#efe0b4b0',null);rect(-34,-47,66,10,'#efe0b4b0',null);rect(1,-62,12,45,'#efe0b480',null);
      for(const [x,w] of [[-12,21],[12,18]]){rect(x,-97,w,19,'#2a1c10',INK,2.8,3)}
      c.save();c.beginPath();c.rect(-12,-97,21,19);c.rect(12,-97,18,19);c.clip();dolly(o,-1,-87,aim,7.4);c.restore();
      if(!lottie(o)&&o.beard==='none'){const [shade,shine]=beardTone(o);path('M-10 -76H29L25 -66L19 -70L13 -63L7 -69L1 -64L-4 -70L-8 -66Z',shade,INK,2.4);line('M1 -74L3 -69M15 -74L16 -68',shine,1.7)}
      path('M33 -110L49 -104L45 -90L34 -98Z','#dcb077',INK,3);local(-17,-26,1,-.05,()=>{rect(-15,-8,29,16,'#fff',INK,2,1);label('FRAGILE',-.5,.5,8,'#e0402e',null)});
      stuck.forEach(([x,y,a],i)=>local(x,y,1,a,()=>{rect(-8,-6,16,12,'#fffaf0',INK,1.7,1);line('M-5 -2H5M-5 2H2',i%2?'#3f7fb8':'#6b7a90',1.5)}));
      const k=relabelAt<0?9:t-relabelAt;if(k>=0&&k<.9){const h=Math.sin(k/.9*PI);line('M-20 -58L'+(-20-h*6)+' '+(-58-h*13),INK,9);line('M-20 -58L'+(-20-h*6)+' '+(-58-h*13),'#ffd83a',4.6)}
    },
    head(o){c.translate(0,-22);suitHat(o,['#c9995f','#9a6d3a'])}}
};
// Every reload, one more label. It has been to a lot of addresses.
const stuck=[],labelSpots=[[-24,-60,-.2],[-13,-27,.15],[-27,-88,.1],[24,-55,-.1],[-24,-36,.3]];let relabelAt=-1;
function relabel(){relabelAt=game.time;if(stuck.length>=labelSpots.length)stuck.length=0;stuck.push(labelSpots[stuck.length])}
function suitHat(o,skin){glassesOnly(o);if(o.hat==='dave'&&['vend','sack','box'].includes(o.body))c.translate(0,o.body==='sack'?15:21);if(o.hat!=='none')headwear({...o,style:'bald'},skin)}
// Glasses for the ones whose eyes are part of the body
function glassesOnly(o){if(['vend','sack','box'].includes(o.body))local(o.body==='sack'?-8:-9,o.body==='vend'?10:o.body==='box'?19:9,.92,0,()=>glasses(o))}
// ---------- Small jokes during a fight ----------
const crisps=[];let saidAt=-99;
function dropCrisps(g){crisps.push({x:g.player.x+(12+Math.random()*18)*g.scale,y:g.player.y,t:0,a:Math.random()*2-1,col:['#ffd257','#6fe05a','#ff7ab8','#7dd3ff'][Math.floor(Math.random()*4)]});if(crisps.length>8)crisps.shift()}
function suitJokes(g,dt){
  const S=g.scale,p=g.player,body=g.outfit?.body;
  for(let i=crisps.length-1;i>=0;i--){const k=crisps[i];k.t+=dt;if(k.t>7){crisps.splice(i,1);continue}const h=Math.max(0,1-k.t*2.6);local(k.x,k.y-h*30*S,S,k.a*(1-h),()=>{path('M-8 -11L-5 -9L-2 -11L1 -9L4 -11L8 -9V9L5 11L2 9L-1 11L-4 9L-8 11Z',k.col,INK,2.2);dot(0,0,3.4,'#fff')})}
  if(g.time<saidAt)saidAt=-99;
  if(g.mode!=='fight')return;
  if(body==='sack'&&p.x>g.line-150*S&&g.time-saidAt>16){saidAt=g.time;pop(p.x-20*S,p.y-128*S,'My people.','#ffe9bd',22,2)}
  if(body==='proto'&&g.time%13<2.4)label('TEXTURE NOT FOUND',p.x,p.y-142*S,17*S,'#ff8cff',INK,4)
}
// Builders have never seen a bag of sand with a gun before.
const staring=(g,z)=>z.build>2.1&&g.outfit?.body==='sack';



;
// ../survival/juice.js

// How a fight feels: how zombies react, how they fall, what bounces, and what everything sounds like.
// Nothing in here changes damage, speed or where a round can hit. It only draws and makes noise.
const lightOnes=new Set([0,1,2,4,6,7,10,15,16,17]);
let lastBlast=null,bossCard=null,markBig=0,killTune=0,killTuneAt=0;
// ---------- Being hit ----------
// A short tilt away from the shot. Never far enough to move the head out from under the crosshair.
function rock(g,z,d,share){
  const heavy=z.k.boss?.22:lightOnes.has(z.type)?1:.45,way=Math.cos(d.a||0)>=0?1:-1;
  z.jolt={at:g.time,by:(d.zone==='legs'?-.7:1)*way*heavy*clamp(share*.42,.035,.17)}
}
function rocked(g,z,draw){
  const j=z.jolt,q=j?g.time-j.at:9;if(!(q>=0&&q<.24))return draw();
  const y=g.foot(z.lane);c.save();c.translate(z.x,y);c.rotate(j.by*Math.sin(Math.min(1,q/.24)*PI)*(1-q*1.4));c.translate(-z.x,-y);draw();c.restore()
}
// Things that land, bounce and lie there for a second
function toss(x,y,floor,kind,way,power,more={}){
  if(particles.length>420)return;
  particles.push({x,y,floor:floor+(Math.random()-.5)*14,vx:way*(110+Math.random()*150)*power,vy:-(230+Math.random()*130)*Math.sqrt(power),a:0,spin:way*(6+Math.random()*7),t:1.35,kind,r:3,...more})
}
// ---------- Falling over ----------
function deathOf(z,d){
  if(z.k.boss)return 'boss';if(z.frozen>0)return 'ice';if(d.blast)return z.type===5?'back':'up';if(z.crawl)return 'slide';
  const strong=!!guns[d.id]?.pellets||d.dmg>=90;
  if(strong&&lightOnes.has(z.type))return 'fly';if(d.zone==='legs')return 'front';if(strong||!lightOnes.has(z.type))return 'back';
  const all=d.head?['back','back','spin']:['back','front','spin','crumple'];return all[Math.floor(Math.random()*all.length)]
}
const fallTime={boss:2.1,up:1,fly:.95,back:.78,front:.72,spin:.9,crumple:.7,slide:.55};
function drop(g,z,d={}){
  const how=deathOf(z,d),y=g.foot(z.lane),{hx,hy,s}=g.pose(z),way=d.blast&&lastBlast?(z.x>=lastBlast.x?1:-1):Math.cos(d.a||0)>=0?1:-1;
  if(how==='ice'){for(let i=0;i<11;i++)toss(z.x+(Math.random()-.5)*34*s,y-(12+Math.random()*78)*s,y,'ice',Math.random()<.4?-way:way,.8,{r:5+Math.random()*7,t:.9});fx(3400,5200,.08,.16,'triangle');fx(5200,900,.2,.22,'noise');return}
  const gone=d.head&&!z.k.boss,copy={...z,hp:z.hpMax,flash:0,fade:0,rise:0,windup:0,lift:0,build:0,dig:null,rally:false,frozen:0,burning:0,slip:0,shield:0,jolt:null,groove:0,gone:true,headless:gone};
  if(gone&&fallen.length<14){for(const k of [-1,1])toss(hx+k*8*s,hy,y+6,'eye',way,.75+Math.random()*.3,{r:7*s});if(z.helmet)toss(hx,hy-12*s,y+4,'cap',way,1.1,{type:z.type})}
  // Never enough bodies at once to hide who is still walking
  if(fallen.length>15)fallen.shift();const crowd=fallen.length>8,full=(fallTime[how]||.75)*(crowd&&how!=='boss'?.5:1);
  fallen.push({x:z.x,y,z:copy,how,way,s,life:full,full,near:Math.random(),down:false})
}
function drawFallen(g,dt){
  for(let i=fallen.length-1;i>=0;i--){
    const f=fallen[i];f.life-=dt;if(f.life<=0){fallen.splice(i,1);continue}
    const t=f.full-f.life,out=Math.min(1,f.life/.24),S=f.s,w=f.way;let dx=0,dy=0,r=0,sx=1,sy=1,land=.3;
    const over=(k,to)=>{const p=Math.min(1,t/k);return to*(p<1?p*p:1+Math.sin(Math.min(1,(t-k)/.18)*PI)*-.07)};
    if(f.how==='boss'){
      const fall=Math.max(0,t-1.15);land=1.6;dx=fall?w*18*Math.min(1,fall*2):Math.sin(t*46)*3.4*(1-t*.3);const p=Math.min(1,fall/.45);r=w*1.45*p*p;
      if(t<1.15&&once('bossgo',130)){burst(f.x+(Math.random()-.5)*60*S,f.y-(20+Math.random()*80)*S,9,['#ffe05b','#daff81','#fff'],230);fx(200+Math.random()*260,60,.12,.12,'square');shake=Math.max(shake,2.4)}
    }else if(f.how==='up'||f.how==='fly'){
      const up=f.how==='up',air=up?.62:.44,p=Math.min(1,t/air),high=(up?118:46)*S*(.8+f.near*.4),far=(up?64:118)*S*(.75+f.near*.5);land=air;
      dx=w*far*(p<1?p:1+.12*Math.min(1,(t-air)*5));dy=-4*high*p*(1-p);if(p>=1){const b=Math.min(1,(t-air)/.16);dy=-4*high*.09*b*(1-b)}
      r=w*(1.5+(up&&f.near>.4?TAU:0))*Math.min(1,p*1.04)
    }else if(f.how==='back'){r=w*over(.28,1.5);dx=w*20*S*Math.min(1,t/.28)}
    else if(f.how==='front'){r=-w*over(.24,1.46);dx=-w*8*S*Math.min(1,t/.24);land=.26}
    else if(f.how==='spin'){const p=Math.min(1,t/.34);sx=Math.cos(p*TAU*1.5);if(Math.abs(sx)<.12)sx=.12;if(p>=1){sx=-1;r=w*Math.min(1,(t-.34)/.2)**2*1.5}land=.54}
    else if(f.how==='crumple'){const p=Math.min(1,t/.26);sy=1-.7*p*p;sx=1+.32*p*p;land=.26}
    else if(f.how==='slide')dx=w*30*S*(1-(1-Math.min(1,t/.4))**2);
    if(!f.down&&t>=land){
      f.down=true;const big=f.how==='boss'?2:f.z.type===5?1.4:lightOnes.has(f.z.type)?.5:.9;
      burst(f.x+dx,f.y,Math.round(6*big+2),['#9fb36a','#7d9150','#c9d49a'],110*big+40);if(once('thud',55))fx(130+40/big,44,.1+.09*big,.13+.08*big,'triangle');
      if(big>1.3){shake=Math.max(shake,big*3.2);ring(f.x+dx,f.y,95*S*big*.6,'#fff1c4',.45,9);fx(700,60,.3,.5,'noise')}
    }
    c.save();c.globalAlpha*=out;
    if(f.how==='up'||f.how==='fly')oval(f.x+dx,f.y,30*S,8*S,'#0d2d3066');
    c.translate(f.x+dx,f.y+dy);if(f.how==='up'||f.how==='fly'){c.translate(0,-34*S);c.rotate(r);c.translate(0,34*S);c.translate(0,Math.abs(Math.sin(r))*24*S)}else c.rotate(r);
    c.scale(sx,sy);c.translate(-f.x,-f.y);zombie(g,f.z);c.restore()
  }
}
// ---------- Bits and pieces ----------
Object.assign(pieceArt,{
  eye:p=>{oval(0,0,p.r,p.r*1.05,'#fff8c7',INK,2.4);dot(-p.r*.25,-.5,p.r*.36,INK);dot(-p.r*.45,-p.r*.3,p.r*.13,'#fff')},
  ice:p=>{path('M'+-p.r+' '+p.r*.5+'L'+-p.r*.3+' '+-p.r+'L'+p.r+' '+-p.r*.2+'L'+p.r*.4+' '+p.r*.8+'Z','#a9e6ff',INK,2);line('M'+-p.r*.4+' '+p.r*.1+'L'+p.r*.2+' '+-p.r*.5,'#fff',1.8)},
  plate:p=>{path('M-12 -9L10 -11L13 4L2 11L-11 7Z','#a9bccd',INK,2.8);line('M-8 -5L6 -7','#eef5fa',2);dot(6,2,1.6,'#5d7085')},
  shard:p=>path('M-9 9L-4 -12L8 -7L10 8Z','#7f9ed0e6',INK,2.6)
});
// Armour comes off a piece at a time, so you can see it working
function chipArmour(g,z,d){
  const left=z.armour/z.armourMax,stage=left<=0?3:left<.34?2:left<.67?1:0;if(stage<=(z.chips||0))return;z.chips=stage;
  const {hx,hy,s}=g.pose(z);for(let i=0;i<stage+1;i++)toss(hx+(Math.random()-.3)*40*s,hy+(10+Math.random()*34)*s,g.foot(z.lane)+4,'plate',Math.cos(d.a||0)>=0?1:-1,.9);
  fx(1500,420,.12,.2,'square');fx(2600,2300,.05,.3,'triangle')
}
// ---------- Bosses arrive ----------
const bossSays={11:'The kitchen is closing',12:'She brought the children',13:'Knock knock',14:'He dug this one himself'};
function bossArrives(z){
  $('announcement').classList.remove('show');bossCard={t:0,name:z.k.name,say:bossSays[z.type]||'',type:z.type};
  if(z.type===11)for(let i=0;i<3;i++)fx(2600+i*500,4600,.05,.2,'sawtooth',.25+i*.22);
  if(z.type===12){fx(110,70,.2,.9,'sawtooth',.2);for(let i=0;i<4;i++)fx(900+i*160,500,.05,.1,'triangle',.5+i*.13)}
  if(z.type===13)for(let i=0;i<3;i++){fx(420,160,.2,.22,'square',.25+i*.34);fx(1900,1700,.05,.35,'triangle',.25+i*.34)}
  if(z.type===14)for(let i=0;i<2;i++){fx(196,194,.2,1.5,'triangle',.2+i*.9);fx(392,388,.07,1.1,'sine',.2+i*.9)}
}
function drawBossCard(g,dt){
  if(!bossCard)return;const b=bossCard;b.t+=dt;if(b.t>2||g.mode!=='fight'){bossCard=null;return}
  const calm2=matchMedia('(prefers-reduced-motion:reduce)').matches,come=calm2?1:1-(1-Math.min(1,b.t/.28))**3,go=Math.max(0,(b.t-1.7)/.3),W=g.W,S=Math.min(1.15,g.H/760),y=g.top+58*S,off=(1-come)*W*.6-go*go*W*.7;
  const tone={11:'#e2574a',12:'#e07fc4',13:'#8fb0cc',14:'#57d6c3'}[b.type]||'#ffcc41';
  c.save();c.globalAlpha*=calm2?Math.min(1,b.t*5)*(1-go):1;local(W/2+off,y,S,-.018,()=>{
    c.save();c.globalAlpha*=.88;flat('M'+(-W)+' -43H'+W+'V39H'+(-W)+'Z','#0f1729');c.restore();rect(-W,-47,W*2,6,tone);rect(-W,37,W*2,6,tone);
    label(b.name.toUpperCase(),0,-10,55,'#fff7da',INK,10);label(b.say,0,25,23,tone,INK,5)
  });c.restore()
}
// ---------- Every frame ----------
let loadStage=0,loadGun=null;
function juiceTick(g,dt){
  markBig=Math.max(0,markBig-dt);
  // You feel a boss walking before you see much of it
  if(g.mode==='fight')for(const z of g.enemies)if(z.k.boss&&z.hp>0&&!z.biting){
    const n=Math.floor(z.phase/PI);if(z.stepped!==undefined&&n!==z.stepped&&z.x<g.W+60){const near=clamp(1.6-(g.time-(z.seenAt??=g.time))*.22,.35,1.6);if(once('bossfoot',150)){fx(78,36,.1+.07*near,.17,'triangle');shake=Math.max(shake,near*1.5);burst(z.x,g.foot(z.lane),4,['#9fb36a','#c9d49a'],90)}}z.stepped=n
  }
  // A reload you can hear the length of
  if(!g.reload||g.gun!==loadGun){loadStage=0;loadGun=g.gun;return}
  const p=1-g.reload/g.gun.reload,id=g.gun.id,steps=id===9||id===15||id===16?[.22,.42,.62]:id===11?[.2,.32,.44,.56,.68]:id===7||id===8?[.4,.68]:[.56];
  if(loadStage<steps.length&&p>=steps[loadStage]){
    loadStage++;if(id>17&&id!==19)return;
    if(id===11)fx(1300+loadStage*140,900,.07,.035,'square');else if(steps.length===3){fx(1100,420,.12,.05,'noise');fx(300,210,.09,.05,'square',.02)}else{fx(1500,480,.13,.06,'noise');fx(230,150,.11,.055,'square',.015)}
  }
}
// ---------- Sounds ----------
// Each gun has a crack, a body and, if it is a big one, a tail
const gunVoice={
  0:v=>{fx(4900*v,260,.48,.15,'noise');fx(300*v,72,.26,.12,'triangle');fx(2300*v,1500,.035,.03,'square')},
  1:v=>{fx(6200*v,640,.42,.09,'noise');fx(410*v,120,.13,.07,'square')},
  2:v=>{fx(3700*v,130,.6,.25,'noise');fx(188*v,38,.34,.21,'triangle');fx(800,180,.12,.34,'noise',.07)},
  3:v=>{fx(5400*v,260,.5,.17,'noise');fx(172*v,46,.26,.17,'triangle');fx(640,130,.13,.5,'noise',.09)},
  4:v=>{fx(3100*v,210,.54,.15,'noise');fx(148*v,50,.25,.12,'triangle');fx(260*v,120,.06,.05,'square')},
  5:v=>{fx(5900*v,480,.48,.13,'noise');fx(230*v,70,.22,.11,'triangle')},
  6:v=>{fx(4400*v,110,.64,.32,'noise');fx(122*v,30,.36,.32,'triangle');fx(480,90,.2,.85,'noise',.1);fx(2400,900,.06,.05,'noise',.3);fx(1500,700,.06,.05,'noise',.42)},
  7:v=>{fx(2700*v,240,.48,.14,'noise');fx(124*v,48,.28,.12,'triangle');fx(1900,1500,.03,.025,'square',.035)},
  8:v=>{fx(4200*v,420,.4,.085,'noise');fx(170*v,70,.15,.07,'sawtooth')}
};
// A headshot kill rings, and the note climbs while they keep coming
function killBell(){
  const now=performance.now();killTune=now-killTuneAt<2600?Math.min(killTune+1,9):0;killTuneAt=now;
  const f=784*2**([0,2,4,7,9,12,14,16,19,21][killTune]/12);fx(f,f,.085,.2,'triangle');fx(f*2,f*2,.035,.16,'sine',.01)
}



;
// ../survival/render.js

function bag(x,y,a,s,variant,hurt){
  const kind=lookOf('bags');if(bagSkins[kind])return skinBag(x,y,a,s,variant,hurt,kind);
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
  const key=[g.tier,hp,g.wallMax,g.H,g.W,lookOf('bags')].join('-');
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
function bagStack(n0,i,F,rand){
  for(let n=0;n<3;n++){
    let y=-24+n*26;
    bag(-15+rand()*3,y+5,1.53+rand()*.2,.85+rand()*.1,(n+i)%3,F<.48);
    bag(13+rand()*3,y,1.54-rand()*.13,.88,(n+i+1)%3,F<.36);
  }
  for(let j=0;j<3;j++){
    if(F<.48&&j===1)continue;
    bag(-2+rand()*4,-31+j*26,rand()*.28-.14,1+rand()*.07,(j+i+1)%3,F<.74&&j!==0);
  }
  for(const side of [-1,1])local(23*side,30,1,side*.06,()=>{rect(-6,-15,12,27,'#955631','#36222a',2.5,1.7);rect(-5,-14,4,24,'#d08643');rect(-7,-17,14,7,'#ffc86b','#382228',2,2)});
  // One of them has sprung a leak
  if(i===5){path('M12 6Q18 10 17 20Q26 24 28 31H4Q8 22 14 20Q14 12 12 6Z','#f0d08a','#94532f',1.8);dot(20,27,1.2,'#c99050');dot(12,28,1.2,'#c99050')}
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
  if(g.tier)wallPiece(g.tier,lookOf('bags'),i,F);else bagStack(0,i,F,rand);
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
    if(particles.length>600)return;
    particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,a,r:Math.random()*3.5+1.9,t:.2+Math.random()*.32,kind,col:col[i%col.length]})
  }
}
function pop(x,y,str,col,size=28,life=.8){
  // The same word in the same place replaces the old one, and numbers fade faster in a crowd.
  if(/^(HEADSHOT!|HELMET!|BREACH!)/.test(str))for(let i=words.length-1;i>=0;i--)if(words[i].str===str&&Math.hypot(words[i].x-x,words[i].y-y)<130)words.splice(i,1);
  if(words.length>12&&/^\d+$/.test(str))life*=.65;
  // Nothing worth reading behind the buttons in the corner
  if(x>game.W-270*game.scale&&y<game.top)y=game.top;
  if(words.length>70)words.shift();
  words.push({x,y,str,col,size,t:life,life})
}
function flashShot({x,y,a,g}){
  const id=g.id,tint=g.charged?chargeTone(lookOf('trail')):{11:0,12:'#7dffcf',13:'#8fd3ff',14:'#ffe14d',18:0,19:0,20:0,21:0,22:0}[id];
  if(tint!==0&&settings.calm==='off')flares.push({x,y,a,t:.065,tint});
  if(id>=5)shake=Math.max(shake,{6:3,9:3,10:1.8,11:.5,12:.6,13:.5,14:3,15:3.4,16:1.6,18:.3,19:1.4,20:.5,21:.5,22:2}[id]||1);
  if(id>10&&id<15||id>17||g.charged)return;
  particles.push({x:x-Math.cos(a)*g.length*.56,y:y-Math.sin(a)*g.length*.56,a:0,t:.3,kind:'case',vx:-Math.sign(Math.cos(a))*120,vy:-120});
}
function hitEffect(g,{x,y,head,helmet:hat,plate,shield,zone,dmg,kill,z,first,id,a,scrap}){
  if(scrap){hitmark=.15;markColor='#d9e6f2';if(first||!guns[id]?.pellets)pop(x,y-26*g.scale,'BLOCKED','#d9e6f2',20,.4);return}
  const d={a,zone,dmg,head,id};if(!kill)rock(g,z,d,dmg/z.hpMax);
  // Pellets land together, so show them as one number.
  const pellet=guns[id]?.pellets;
  const {hx,hy,s}=g.pose(z);
  if(plate)chipArmour(g,z,d);
  if(shield||plate){
    hitmark=.15;markColor='#a8d4ff';burst(x,y,6,['#fff','#cfe3ff','#8fb4e8'],190);
    if(first||!pellet)pop(x,y-26*s,shield?'BLOCKED':'ARMOUR',markColor,20,.4);return
  }
  hitmark=.15;markColor=hat?'#9ddeff':head?'#ffca2a':'#ffffff';
  if(hat)toss(hx,hy-16,g.foot(z.lane)+5,'cap',Math.cos(a||0)>=0?1:-1,1.25,{type:z.type});
  burst(x,y,kill?14:pellet?2:5,hat?['#fff','#99bcff']:head?['#ffe05b','#daff81','#fff']:['#7db745','#b4cf43','#caef83']);
  if(kill){
    drop(g,z,d);markBig=.26;
    if(head){shake=Math.max(shake,1.65);headBurst(hx,hy);for(let i=words.length-1;i>=0;i--)if(/^\d+$/.test(words[i].str)&&Math.hypot(words[i].x-hx,words[i].y-hy)<105*s)words.splice(i,1)}
  }
  if(pellet&&settings.numbers==='on'&&!(kill&&head)&&!hat){
    const same=words.find(w=>w.z===z&&w.t>w.life*.7);
    if(same){same.sum+=dmg;same.str=String(Math.round(same.sum));if(head){same.col=markColor;same.size=26}return}
    if(!kill){pop(hx,hy-49*s,String(Math.round(dmg)),markColor,head?26:22,.53);Object.assign(words[words.length-1],{z,sum:dmg})}
    return
  }
  // Fast guns: one number that climbs, never a tower of them
  if(settings.numbers==='on'&&!kill&&!hat){
    const mine=words.filter(w=>w.z===z),last=mine.at(-1);
    if(last&&last.life-last.t<.16&&last.head===!!head){last.sum+=dmg;last.str=String(Math.round(last.sum));last.x=hx;last.y=hy-49*s;return}
    for(const w of mine)words.splice(words.indexOf(w),1);
    pop(hx,hy-49*s,String(Math.round(dmg)),markColor,head?26:22,.53);Object.assign(words[words.length-1],{z,sum:dmg,head:!!head});return
  }
  if(settings.numbers==='on'&&(!kill||head))pop(hx,hy-49*s,hat?'HELMET!':head?(kill?'HEADSHOT!':String(Math.round(dmg))):String(Math.round(dmg)),markColor,head||hat?26:22,.53);
}
function effects(dt){
  shake=Math.max(0,shake-dt*24);hitmark=Math.max(0,hitmark-dt);
  for(let i=rings.length-1;i>=0;i--){
    const o=rings[i];o.t-=dt;if(o.t<0){rings.splice(i,1);continue}
    const p=1-o.t/o.life;c.globalAlpha=1-p*p;dot(o.x,o.y,o.r*(.25+.75*Math.sqrt(p)),null,o.col,o.width*(1-p)+1);c.globalAlpha=1
  }
  for(let i=flares.length-1;i>=0;i--){
    const f=flares[i];f.t-=dt;
    if(f.t<0){flares.splice(i,1);continue}
    if(f.big){glow(f.x,f.y,f.big*1.2,'#fff1b8');dot(f.x,f.y,f.big*.5*f.t/.16,'#fff8dc');continue}
    if(f.tint){halo(f.x,f.y,46*game.scale,f.tint+'d0');dot(f.x,f.y,9*game.scale,'#ffffffd0');continue}
    local(f.x,f.y,.8+f.t*4,f.a,()=>{
      glow(5,0,63,'#ffda3299');
      flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');
      flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')
    })
  }
  for(let i=particles.length-1;i>=0;i--){
    let p=particles[i];p.t-=dt;
    if(p.t<0){particles.splice(i,1);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*700*(p.pull??1);
    if(p.floor!==undefined&&p.y>p.floor){p.y=p.floor;p.vy=p.vy>90?p.vy*-.42:0;p.vx*=.58;p.spin*=.5;if(!p.vy)p.vx*=.8}
    p.a=p.spin!==undefined?p.a+dt*p.spin:p.still?Math.sin(p.t*9)*.22:p.along?Math.atan2(p.vy,p.vx):p.a+dt*8;
    local(p.x,p.y,Math.min(1,p.t*6),p.a,()=>{
      if(p.kind==='cap')helmet(p.type);
      else if(pieceArt[p.kind])pieceArt[p.kind](p);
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
// Only one left, and it is taking its time
function lastOne(g){
  if(!(g.alone>5)||g.mode!=='fight')return;const z=g.enemies[0];if(!z||z.dig&&z.dig.s!=='in')return;
  const s=z.k.size*g.scale,x=clamp(z.x,40,g.W-40),y=g.foot(z.lane)-(z.crawl?70:132)*s+Math.sin(g.time*5)*5;
  local(x,y,g.scale,0,()=>{path('M-13 -12H13L0 8Z','#ffd257',INK,3.4);label('LAST ONE',0,-26,17,'#ffd257',INK,5)})
}
function bossBar(g){
  // Right under the wave counter, and in front, so a crowd in the top lane can't hide it. Two bosses share the row.
  const list=g.enemies.filter(z=>z.k.boss&&z.hp>0),n=list.length;
  list.forEach((z,i)=>{
    const w=Math.min(n>1?270:480,g.W*(n>1?.25:.36)),x=g.W/2+(i-(n-1)/2)*(w+26)-w/2,y=g.top-42,plated=z.armour>0;
    rect(x-5,y-5,w+10,26,INK,null,0,9);rect(x,y,w,16,'#4a1f2c',null,0,5);
    const left=plated?z.armour/z.armourMax:z.hp/z.hpMax;rect(x,y,Math.max(0,w*left),16,plated?'#a9c3dc':'#ff5545',null,0,5);rect(x+3,y+2,Math.max(0,w*left-6),4,plated?'#dcebf8':'#ffa08c',null,0,2);
    label(z.k.name.toUpperCase()+(z.armourMax?plated?' · ARMOUR':' · HEALTH':''),x+w/2,y+8,n>1?19:23,'#fff7da',INK,6)
  })
}
function drawScene(g,dt){
  const W=g.W,H=g.H;c=screenCtx;
  const jolt=shake*({full:1,low:.4,off:0})[settings.shake];
  c.save();if(jolt)c.translate((Math.random()*2-1)*jolt,(Math.random()*2-1)*jolt);
  c.drawImage(background,0,0,W,H);
  const p=g.player,S=g.scale;
  sightArt(g,dt);bearArt(g);
  ambience(g,g.time,W,H,Array.from({length:26},(_,i)=>[((i*331)%W)+Math.cos(g.time*.5+i)*19,(i%2?g.end:g.top)+Math.sin(i*25+g.time*.65)*23]));
  rangeArt(g,dt);
  finGround(g);groundKit(g);warnings(g);eventGround(g);
  for(let i=0;i<LANES;i++)barricade(g,i);
  const mates=g.mates||[],actors=[...g.enemies,p,...mates,...g.planks].sort((a,b)=>(a===p||a.mate?(a===p?p:a.player).y:g.foot(a.lane))-(b===p||b.mate?(b===p?p:b.player).y:g.foot(b.lane)));
  for(const m of mates)mateRing(g,m);
  oval(p.x,p.y,44*S,13*S,'#09292b80',coop?coTones[coop.seat]:'#96fffa',coop?5:3);
  oval(p.x,p.y,41*S,10*S,null,coop?'#fff7da':'#27ccca',2.2);
  for(let z of actors)if(z!==p&&!z.mate&&!z.plank&&!z.under&&!(z.dig&&z.dig.s!=='in')&&z.x<W+90){
    const s=z.k.size*S;oval(z.x+2,g.foot(z.lane),34*s,9*s,'#0d2d3091');
    if(z.x<g.line){
      const y=g.foot(z.lane);
      rect(0,y-g.row*.86,12,g.row,'#ff433dc3');glow(0,y-g.row*.42,130,'#fa482d99');
    }
  }
  litter(g);
  wallDust(g);sentryArt(g);for(const t of g.turrets)turretArt(g,t);
  if(g.mode==='fight'||g.mode==='ready')aimGuide(g);
  juiceTick(g,dt);drawFallen(g,dt);
  for(let z of actors){
    if(z===p){if(pal.y<=p.y)drawPal(g);player(g);myBubble(g);daze(g);suitJokes(g,dt);if(pal.y>p.y)drawPal(g)}
    else if(z.mate)mateArt(g,z);
    else if(z.plank)plankArt(g,z);
    else if(z.x<W+90&&!z.under)zombie(g,z)
  }
  for(const v of g.cars)carArt(g,v);
  if(!g.fin)bossBar(g);
  if(g.mode==='ready'){
    local(p.x,p.y-(['top','duck','cat','crown','pillow','dave','chef','hard'].includes(g.outfit?.hat)||g.outfit?.hat==='none'&&['mohawk','knot','bunches'].includes(g.outfit.style)?174:154)*S+Math.sin(g.time*3)*3,S,0,()=>{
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
    const late=b.ox===undefined?0:Math.max(0,1-b.life/.22);
    local(b.x+(late&&b.ox*late),b.y+(late&&b.oy*late),1,Math.atan2(b.dy,b.dx),()=>bulletArt(b,length))
  }
  for(const b of g.globs){
    if(b.truck||b.duck)continue;
    if(b.brick){brickArt(b.x,b.y,S*1.15,-b.t*13);continue}
    if(b.cleaver){
      oval(b.x,g.foot(b.lane),15*S,4*S,'#0d2d3066');
      local(b.x,b.y,S*1.15,-b.t*17,()=>{rect(-3,2,7,17,'#8b4d2f',INK,2.6,2);path('M-15 -15H14V4H-11Q-17 -4 -15 -15Z','#c8d6e2',INK,3);flat('M-13 -13H12V-8H-13Z','#f7fcff');dot(10,-10,2,INK)});
      continue
    }
    const S2=S*(1+.12*Math.sin(b.t*30));
    oval(b.x,g.foot(b.lane),15*S,4*S,'#0d2d3066');glow(b.x,b.y,34*S,'#c9ff4a88');
    dot(b.x+12*S,b.y-4*S,5*S,'#8fd42a',INK,2);dot(b.x,b.y,11*S2,'#b9ef36',INK,3);dot(b.x-3*S,b.y-4*S,3.4*S,'#f5ffb8')
  }
  finAbove(g,dt);eventAbove(g,dt);lessonArt(g);flyingKit(g);effects(dt);drawBossCard(g,dt);
  c.drawImage(foreground,0,H-205,W,205);
  sceneTint(g);skyEffects(g,dt);lastOne(g);finSpeech(g,dt);
  c.restore();
  if(!overlay&&(g.mode==='ready'||g.mode==='fight')&&(!touch||g.mode==='ready'||rightPointer!==null)&&!overButton){
    let {x,y}=g.aim;
    spreadMarks(g);
    toastDial(g,x,y);crossArt(x,y,15*({small:.72,medium:1,large:1.4})[settings.cross]+Math.min(11,g.bloom*1.8+g.player.walk*g.gun.moving),hitmark>0?markColor:crossColours[settings.colour]);
    if(g.settled&&g.mode==='fight'&&!g.reload)dot(x,y,3.6,'#ffd257',INK,1.8);
    if(markBig>0){const k=1+markBig*1.5;for(let i=0;i<4;i++)local(x,y,k,i*PI/2+PI/4,()=>{seg(8,0,18,0,INK,8.5);seg(8,0,18,0,markColor==='#ffca2a'?'#ffca2a':'#ff6a4d',4.6)})}
    else if(hitmark>0)for(let i=0;i<4;i++)local(x,y,1,i*PI/2+PI/4,()=>seg(6,0,12,0,markColor,3.6))
  }
}



;
// ../survival/records.js

// Lifetime stats, challenges, feats, Cred tokens and the local leaderboards.
// Stats are one flat map of name -> number, so saving, merging and adding new ones stays simple.
const zombieNames=['Walkers','Sprinters','Security','Bruisers','Soldiers','Tanks','Crawlers','Spitters','Bloaters','Riot zombies','Screamers','Chef Cleaver','Mother Maggot','Ironskull','The Gravekeeper','Delinquents','Builders','Burrowers'];
const gunNames=['Pistol','Vector','Desert Eagle','Huntsman','AK-47','M4A1','M700','M249','Minigun','Shotgun','AA-12','Crossbow','Ray Gun','Arc Welder','Quack Cannon','Sawn-Off','Lever-Action','Ranch Rifle','Finger Guns','Toaster','Money Gun','Banana Blaster','Boxing Glove'];
// What one player did in a duo run, as sent by the host. Only these, and only sensible amounts.
const duoStat=/^(shots|hits|heads|legs|body|kills|headkills|lastkill|blastkills|pierced|itemkills|inside|reloads|mods|cash|bosses|buy\.repair|z\d{1,2}|g\d{1,2}\.(shots|hits|heads|kills|headkills))$/;
const duoLog=raw=>Object.fromEntries(Object.entries(raw&&typeof raw==='object'?raw:{}).filter(([k,v])=>duoStat.test(k)&&Number.isFinite(v)&&v>0).map(([k,v])=>[k,Math.min(Math.round(v),k==='cash'?1e8:1e6)]));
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
  ['Combat','items','Handle with Care','Kill # zombies with power-ups','itemkills',[25,100,300,800,2000]],
  ['Survival','waves','Graveyard Shift','Survive # waves','waves',[25,75,200,500,1000]],
  ['Survival','deep','Deep into the Night','Clear wave # in one run','max.wave',[8,12,18,25,35]],
  ['Survival','games','Regular','Finish # runs','games',[5,20,50,120,250]],
  ['Survival','perfect','Not a Scratch','Clear # waves without the barricade being touched','perfect',[10,40,120,300,700]],
  ['Survival','boss','Head of State','Kill # bosses','bosses',[2,8,25,60,150]],
  ['Survival','inside','Behind the Line','Kill # zombies that got past the barricade','inside',[25,100,300,800,2000]],
  ['Survival','metres','Steps Before Bed','Travel # metres','metres',[500,2500,10000,30000,80000]],
  ['Money','earn','Blood Money','Earn $#','cash',[10000,50000,250000,1000000,4000000]],
  ['Money','spend','Retail Therapy','Spend $#','spent',[8000,40000,200000,800000,3000000]],
  ['Money','fix','Handyman','Repair the barricade # times','buy.repair',[20,80,250,700,1500]],
  ['Money','fit','Gunsmith','Fit # weapon upgrades','mods',[10,40,120,300,700]],
  ...[0,1,6,2,7,8,3,9,5,10,4,15,16,17].map((type,i)=>['Zombies','z'+type,
    ['Dead Man Walking','Speed Limit','Pest Control','You\'re Fired','Say It, Don\'t Spray It','Pop Goes the Zombie','Heavy Lifting','Riot Act','Tank Buster','Quiet, Please','At Ease','Not in My Back Yard','Under Construction','Hole in One'][i],
    'Kill # '+zombieNames[type].toLowerCase(),'z'+type,
    type===0?[500,1500,3500,7000,12000]:type===5||type===10?[10,40,120,300,700]:[50,200,600,1500,3000]]),
  ...weaponTitles().map(([gun,title])=>['Weapons','g'+gun,title,'Kill # zombies with the '+gunNames[gun],'g'+gun+'.kills',
    gun<2?[250,750,2000,4000,7500]:gun<5||gun===9||gun>14?[150,500,1500,3000,6000]:[100,400,1200,2500,5000]]),
  // Skill: these ask for how you play, not how long
  ['Skill','unbroken','Unbroken','Reach a combo of #','max.combo',[40,55,75,100,130]],
  ['Skill','marksman','Marksman','Land # headshots in a row without a miss or a body shot','max.streak',[30,60,100,175,300]],
  ['Skill','deadeye','Dead Eye','Clear # waves from wave 5 on without missing a shot','deadeye',[2,8,25,60,150]],
  ['Skill','sheet','Clean Sheet','Clear # waves from wave 10 on with the barricade untouched','cleanlate',[2,10,30,80,200]],
  ['Skill','sidearm','Sidearm Only','Clear wave # firing nothing but the Pistol','max.pistolwave',[7,9,11,13,15]],
  ['Skill','factory','Factory Fresh','Clear wave # without buying a weapon upgrade','max.stockwave',[8,10,12,14,17]],
  ['Skill','budget','Tight Budget','Clear wave # without spending any cash','max.thriftwave',[5,6,7,8,9]],
  ['Skill','bouncer','Bouncer','Kill # bosses before they touch the barricade','bounced',[5,20,50,120,250]],
  ['Skill','hands','Quick Hands','Shoot # zombies dead inside five seconds','max.rush',[10,13,16,20,25]],
  ['Skill','skewer','Skewer','Kill # zombies with one sniper round','max.skewer',[2,3,4,5,6]],
  ['Skill','onelife','One Life','Clear wave # without using a continue','max.purewave',[12,15,18,22,28]],
  ['Skill','jackpot','Jackpot','Earn $# from a single kill','max.kill',[200,600,1500,3000,6000]]
].map(([group,id,name,text,stat,goals])=>({group,id,name,text,stat,goals,cred:group==='Skill'?skillCred:credPerLevel}));
// Every gun that is not a secret
function weaponTitles(){
  const titles=['Old Faithful','Bullet Hose','Hand Cannon','Hunting Season','Workhorse','Standard Issue','Long Distance Call','Suppressing Fire','Spin Class','Room Clearer','Rude Awakening','Medieval Solution'];
  return [...titles.map((t,i)=>[i,t]),[15,'Short and Sweet'],[16,'Yeehaw'],[17,'Neighbourhood Watch']];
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
  ['untouched','Good Fences','Clear wave 12 or later without the barricade being touched',10],
  ['pistol','Old School','Clear wave 10 having only ever fired pistols',14],
  ['saver','Tight Wallet','Clear wave 6 without spending a penny',8],
  ['ruins','Who Needs Walls?','Clear a wave with five or more sections breached',6],
  ['chef','Kitchen\'s Closed','Kill Chef Cleaver',3],
  ['mother','Mother\'s Day','Kill Mother Maggot',6],
  ['iron','Cracked It','Kill Ironskull',12],
  ['keeper','Dig Your Own','Kill The Gravekeeper',16],
  ['lastboss','Saved the Last Dance','Finish a boss with the last round in the magazine',14],
  ['mute','Library Rules','Kill a Screamer before it screams',5],
  ['indoor','Indoor Voice, Please','Put a Screamer to sleep before it screams',15],
  ['shield','Mind the Gap','Kill a Riot zombie while its shield is still up',4],
  ['arsenal','Collector','Own nine different guns at the same time',18],
  ['tuned','Fully Loaded','Fit all six upgrades to one gun',8],
  ['duck','Quack Shot','Kill 100 zombies while wearing the Duck hat',8],
  ['dressed','Dressed to Kill','Wear something you unlocked in every outfit slot',14],
  ['comeback','Back from the Dead','Pay to continue, then clear that wave',8],
  // Elite
  ['combo500','Unstoppable','Reach a combo of 150',40],
  ['curtain','Iron Curtain','Clear wave 10 with the barricade untouched all run',25],
  ['surgeon','Surgeon','Clear wave 10 with every kill of the run a headshot',35],
  ['spotless','Spotless','Clear wave 8 without a single miss all run',35],
  ['duel','Pistols at Midnight','Kill Ironskull having only ever fired the Pistol',45],
  ['commando','Commando','Clear wave 12 without repairing or upgrading the barricade',20],
  ['traffic','Traffic Control','Clear a stampede with the barricade untouched',15],
  ['dawn','Dawn Breaks','Clear wave 30',50],
  ['party','House Party','Kill 15 zombies behind the barricade in one wave and still clear it',15],
  ['onemag','No Time to Reload','Clear wave 5 or later without reloading',15],
  ['showoff','Show-off','Finish a boss with a 360 no scope headshot',35],
  ['swap','Swap Meet','Get headshot kills with four different guns inside six seconds',20],
  // Locations: each one is won by dressing for it
  ['beach','Life\'s a Beach','Clear wave 15 in goggles, armbands, beach shorts and nothing on top',20],
  ['disco','Dance Floor Filler','Reach a combo of 30 in star specs, disco pants and roller skates',20],
  ['camp','Boot Camp','Kill three bosses in one run in full army kit: helmet, vest, camo trousers and bandolier',20],
  ['ball','Licence to Grill','Clear wave 12 without a continue in top hat, dinner jacket, bow tie, suit trousers and smart shoes',20],
  ['pond','Lovely Weather for Ducks','Kill 150 zombies in one run in the Duck hat and wellies',20],
  // Secrets: only the clue shows until they are done. Each one puts a weapon in the shop.
  ['bears','Teddy Bears\' Picnic','Shoot all three hidden teddy bears in one run. They peek out from wave 4, wave 9 and wave 14.',30,'Three old friends are out there in the dark. They only come out to watch.'],
  ['lastone','Save One for Later','From wave 10, shoot the last zombie\'s legs until it crawls, then let it chew your barricade for a minute without getting through',30,'The old hands never killed the last one straight away. They fed it.'],
  ['maxed','Everything Must Go','Own all 15 regular guns at some point in one solo run. Sold ones still count',75,'Every gun in the shop. One night. On your own. Nobody said you had to keep them.'],
  ['charged','Something in the Ground','Reach an unbroken 115 combo and let whatever is down there have a go at your gun',30,'A very old number, one head at a time.'],
  ['storm','Lightning Does Strike Twice','Have three charged guns in one run',50,'They say it never happens in the same place.'],
  ['moon','Five More Minutes','Wake what is sleeping in the main menu sky',10,'Not everything on the main menu is a button.'],
  ['overtime','Unpaid Overtime','Shoot 25 zombies on the main menu',10,'You are never really off duty.'],
  ['sight','Easy on the Scenery','Find the hidden target in any location',10,'Every location has something worth shooting that never did you any harm.'],
  ['vandal','Vandal','Find the hidden target in the six regular locations',40,'Once is an accident. Six is a hobby.'],
  ['gold','Fool\'s Gold','Kill a golden zombie',10,'All that glitters still bites.'],
  ['set','Dressed for Success','Wear a full outfit that does something',10,'Some outfits are more than the sum of their parts.'],
  ['sets','Wardrobe Department','Find all thirteen outfit bonuses',50,'Thirteen outfits. Thirteen secrets.'],
  // Jokes. They pay in Bits and silly things to wear, never in Cred.
  ['parcel','A Small Administrative Error','Take delivery of thirty ducks',0,'An old code opens the main menu. Up twice, down twice, and you know the rest. On a phone, swipe it, then tap twice.'],
  ['beans','You\'re Not Supposed to Be Here','Find the one that is not a duck',0,'Keep ordering. Sooner or later, one of the thirty is not what it says on the label.'],
  ['screw','Loose Screw','Unscrew the sign on the main menu',0,'Whoever put up the sign on the main menu was in a hurry.'],
  ['lights','Who Turned Out the Lights?','Turn the lights off, and on, and on again',0,'There is a light switch in the graveyard. Nobody asks why.'],
  ['doze','Caught Napping','Leave the main menu alone until everyone nods off, then wake them',0,'Go and make a cup of tea. See who is still awake when you get back.'],
  ['dave','He Was Always There','Let Dave get as close as he likes',0,'Take Dave to the main menu. Look away. Look back. Repeat.'],
  ['loading','Please Wait','Sit through the most important loading screen in the game',0,'Your rank on the main menu is not a button. Press it anyway.'],
  ['ascend','One of Us','Kill 250 zombies in the Duck hat with Geoffrey by your side',20,'Wear the hat. Walk with Geoffrey. Do the work. The ducks are watching.'],
  // Each of these puts a very silly gun in the shop. The last is only about taste.
  ['handsup','Hands Up','From wave 7, clear an ordinary wave with a plain Pistol and no misses',25,'Take it back to basics: one plain pistol, not one wasted shot, somewhere past wave 6.'],
  ['breakfast','Breakfast Is Served','Finish Chef Cleaver with the last round in the magazine, in a chef\'s hat',20,'Dress for the kitchen. Finish the chef on your very last round.'],
  ['assets','Liquid Assets','Hold $25,000 in cash at once',20,'Some people save for a rainy day. Save for a ridiculous one.'],
  ['fiveaday','Five a Day','Find the lost banana in five different locations',25,'Somebody has been careless with their fruit. Look above the fence, all over the world.'],
  ['space','Personal Space','Kill 50 zombies within arm\'s reach',20,'Let them come close. Closer than that. Now do it fifty times.'],
  ['fashion','Fashion Emergency','Wear four different patterns at once',0,'The zombies have stopped attacking. They are concerned about your clothes.'],
  // Footwork: you can win a lot of waves standing still. Not these.
  ['queue','Take a Number','Kill a zombie in every lane, in order, from top to bottom or bottom to top',15],
  ['rooms','Changing Rooms','Get 10 kills in a row, changing lane between every one',15],
  ['running','Running Repairs','Repair five different sections by hand in one wave',10],
  ['flyer','Frequent Flyer','Get a kill from every one of the seven lanes in one wave',15],
  ['lava','The Floor Is Lava','Clear a stampede without staying in one lane for more than 3 seconds',20],
  ['manager','Under New Management','Lose all seven sections, rebuild every one, and still clear the wave',25],
  ['dodge','Not the Face','Dodge or shoot down 25 bricks',10],
  ['planning','Demolition Crew','Break 15 of the Builder\'s walls',10],
  ['whack','Whack-a-Mole','Kill a Burrower while he is still under his mound',10],
  // Disguises
  ['snack','Snack Attack','Spend $50,000 in one run',20,'Shops remember a good customer. Be a very, very good customer.'],
  ['sack','One of the Bags','Repair 10,000 barricade health by hand',20,'Look after the bags with your own two hands, and one day they will think of you as family.'],
  ['trench','Nothing to See Here','Clear 25 waves as Full Duck with Geoffrey by your side',25,'Look like them. Walk with one of them. After twenty-five nights, they let you in on something.'],
  ['bounds','Out of Bounds','Walk at the left edge of the field for eight seconds',10,'There is nothing past the left edge. Keep walking at it anyway.'],
  ['proto','Work in Progress','Clear 20 waves in the Unfinished Level',20,'Stay somewhere that is not ready yet, until you are not ready either.'],
  ['conflict','Conflict of Interest','Buy five things from the salesman with Geoffrey beside you',10,'Somebody runs Definitely Legitimate Goods Ltd. Bring him along when you go shopping there.'],
  // Things nobody is going to explain
  ['calc','Calculated','Spend your very last dollar',0,'Not one dollar more. Not one dollar less.'],
  ['helped','I Was Helping','Clear a duo wave without a single kill, having repaired 500 health by hand',0,'You can be useful without hurting anybody. Bring a friend who can.'],
  ['language','Language Barrier','Quack at Geoffrey until he corrects you',0,'Practice makes someone impatient.'],
  ['family','Family Business','Introduce Puddles to Geoffrey',0,'Two employees. One family.'],
  ['spy','Pigeon of Interest','Bring Beans to the duck delivery',0,'One of them has another employer.'],
  ['entrance','Employee Entrance','Bring Puddles to the drain at the Duck Pond',0,'The pond recognises some visitors.'],
  ['clearance','Above Your Clearance','Read the incident report',0,'Read the paperwork before he does.'],
  ['sender','Return to Sender','Leave three wrong deliveries unopened, then read the labels',15,'Not everything that falls out of the sky is for you. Leave it alone, three times.'],
  // Wave 30. These count in duo too
  ['plugged','Plugged It','Win Operation: Plug It, on your own or with a friend',25],
  ['partners','Plumbing Partners','Win Operation: Plug It in duo',30],
  ['oneshift','First Time, No Leaks','Win Operation: Plug It without using a continue all run',60],
  ['driver','No Claims Bonus','Win Operation: Plug It without a single brick hitting Geoffrey\'s truck',45],
  // After wave 30, alone or together
  ['overtime40','Overtime','Clear wave 40. Your shift ended ten waves ago',25],
  ['half','Half a Century','Clear wave 50. Geoffrey has authorised a biscuit',40],
  ['contract','Permanent Contract','Clear wave 60. Your resignation has been declined',50],
  ['hours','Beyond Reasonable Hours','Clear wave 80. Nobody remembers hiring you',65],
  ['clocked','Still Clocked In','Clear wave 100. Payroll requires an explanation',75]
].map(([id,name,text,cred,clue=''])=>({id,name,text,cred:+cred,clue}));
const featPages=[[0,12,'Classics'],[12,24,'Regulars'],[24,36,'Elite'],[36,41,'Locations'],[41,53,'Secrets'],[53,61,'Menu'],[61,67,'Silly'],[67,76,'Fieldwork'],[76,83,'Disguises'],[90,94,'Finale'],[94,99,'Endless']];
const dressedFor={
  beach:o=>o.eyes==='goggles'&&o.arms==='float'&&o.legs==='shorts'&&o.top==='bare',
  disco:o=>o.eyes==='star'&&o.legs==='disco'&&o.shoes==='skates',
  camp:o=>o.hat==='helmet'&&o.top==='vest'&&o.legs==='army'&&o.chest==='ammo',
  ball:o=>o.hat==='top'&&o.top==='suit'&&o.chest==='bow'&&o.legs==='smart'&&o.shoes==='smart',
  pond:o=>o.hat==='duck'&&o.shoes==='wellies'
};
// ---------- Bonuses bought with tokens ----------
const bonusCap=25;
const bonuses=[
  ['head','Headshot damage',.75],['dmg','Gun damage',.5],['rate','Fire rate',.5],['mag','Magazine size',1],
  ['reload','Reload speed',1],['spread','Tighter aim',1],['bloom','Recoil recovery',1],['cash','Cash per kill',.5],
  ['wall','Barricade health',1],['repair','Cheaper repairs',1],['move','Move speed',.5],['boss','Boss damage',1]
].map(([key,name,step])=>({key,name,step}));
// Every token costs the same, so the hundredth is no harder to earn than the first.
const tokenCost=50;
const tokensFor=cred=>({earned:Math.floor(cred/tokenCost),into:cred%tokenCost,next:tokenCost});
// Challenges and feats run out. This doesn't: a little for every wave and every boss, for good.
const steadyCred=get=>(get('waves')||0)+(get('bosses')||0)*5;
const levelOf=(ch,value)=>ch.goals.filter(g=>value>=g).length;
function credOf(get){
  let cred=steadyCred(get);
  for(const ch of challengeList)for(let i=levelOf(ch,get(ch.stat));i>0;i--)cred+=ch.cred[i-1];
  for(const f of feats)if(get('feat.'+f.id))cred+=f.cred;
  return cred;
}
const tokensUsed=p=>Object.values(p.tokens||{}).reduce((a,n)=>a+n,0);
function buffOf(p){
  const out={...noBuff};
  for(const {key,step} of bonuses)if(!p.off?.includes(key))out[key]=(p.tokens?.[key]||0)*step/100;
  if(p.outfit)for(const set of setsWorn(p.outfit))for(const [key,v] of Object.entries(set.buff))out[key]+=v;
  return out;
}
function readRecords(data,p){
  p.stats=cleanStats(data.stats);
  p.tokens={};
  for(const b of bonuses){
    const n=data.tokens?.[b.key];
    if(Number.isSafeInteger(n)&&n>0)p.tokens[b.key]=Math.min(bonusCap,n);
  }
  // 0.18.9 made tokens rarer. Anyone who had spent more than they have now earned gets them all back to place again.
  p.tokensBack=tokensUsed(p)>tokensFor(credOf(k=>p.stats[k]||0)).earned;if(p.tokensBack)p.tokens={};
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
  if(run.legacy||run.daily)return placed; // Old prices or a daily twist would not make a fair entry
  for(const {key,read} of boards){
    const v=read(run);if(!v)continue;
    const entry={v,wave:run.done,at,c:run.continues,g:run.topGun};
    const list=[...p.boards[key],entry].sort((a,b)=>b.v-a.v).slice(0,5);
    p.boards[key]=list;const i=list.indexOf(entry);if(i>=0)placed[key]=i+1;
  }
  return placed;
}
// ---------- Watches a run and turns its events into stats and feats ----------
// With or without the tie, it is still him.
const geoffrey=o=>o?.pal==='duck'||o?.pal==='ceo';
class Tracker {
  constructor(){this.log={};this.dirty=true;this.streak=0;this.newWave()}
  newWave(){this.wave={shots:0,hits:0,miss:0,kills:0,heads:0,hurt:false,lastKill:-9,older:-9,inside:0,reloads:0,rush:[],hands:[],down:0,up:6,room:-1,rooms:0,from:new Set(),fixed:new Set()}}
  add(k,n=1){if(n>0){this.log[k]=(this.log[k]||0)+n;this.dirty=true}}
  top(k,n){if(n>(this.log[k]||0)){this.log[k]=n;this.dirty=true}}
  feat(id){this.add('feat.'+id)}
  on(kind,d,g){
    const w=this.wave;
    switch(kind){
      case 'start':this.newWave();break;
      case 'shot':this.add('shots');this.add('g'+d.g.id+'.shots');w.shots++;if(d.g.id||d.g.mods.length)w.fancy=true;break;
      case 'miss':this.add('miss');w.miss++;this.streak=0;break;
      case 'impact':
        // A blast of pellets is one hit, and a round that goes on through is still the same one.
        if(d.first&&!d.past){this.add('hits');this.add('g'+d.id+'.hits');w.hits++}
        if(d.firstHead){this.add('heads');this.add('g'+d.id+'.heads')}
        else if(d.first){if(d.zone==='legs')this.add('legs');else if(!d.head)this.add('body')}
        if(d.first&&!d.past){this.streak=d.head?this.streak+1:0;this.top('max.streak',this.streak)}
        this.met(d.z);this.add('damage',Math.round(d.dmg));break;
      case 'splash':
        if(d.shot){this.add('hits');this.add('g'+d.id+'.hits');this.add('globs');w.hits++;if(!d.cleaver)this.feat('spitback');if(d.brick)this.brick()}break;
      case 'bricked':if(d.hit)this.add('bonked');else this.brick();break;
      case 'intercepted':this.add('intercepts');break;
      case 'petsave':this.add('petsaves');this.add('saved.'+d.kind);break;
      case 'dozed':if(d.hush)this.feat('indoor');break;
      case 'sold':case 'caught':if(g.cash>=25000)this.feat('assets');break;
      case 'boss':this.met(d.z);break;
      case 'plank':if(d.id>=0){this.add('hits');this.add('g'+d.id+'.hits');w.hits++}if(d.down){this.add('planks');if((this.total?.('planks')||this.log.planks)>=15)this.feat('planning')}break;
      case 'bear':this.add('hits');if(d.id>=0)this.add('g'+d.id+'.hits');w.hits++;if(d.n>=3)this.feat('bears');break;
      case 'secret':this.feat(d);break;
      case 'charged':this.add('charges');this.feat('charged');if(d.n>=3)this.feat('storm');break;
      case 'banana':this.add('banana.'+d.place);if(Object.keys(bananas).filter(k=>(this.total?.('banana.'+k)||0)>0||this.log['banana.'+k]).length>=5)this.feat('fiveaday');break;
      case 'slip':this.add('slips');break;case 'bump':this.add('bumps');if(d.both)this.add('bumped2');break;case 'coin':if(!d.mine)this.add('coins');break;
      case 'gold':this.add('gold');this.feat('gold');break;
      case 'graze':this.add('hits');if(d.id>=0)this.add('g'+d.id+'.hits');w.hits++;break;
      case 'sight':{
        this.add('sight.'+d.place);this.feat('sight');
        if(['graveyard','beach','disco','camp','ball','pond'].every(k=>(this.total?.('sight.'+k)||0)>0||this.log['sight.'+k]))this.feat('vandal');break
      }
      case 'mend':
        if(d.broke)break;
        this.add('spent',d.cost);this.add('mended',d.add);if((this.total?.('mended')||this.log.mended)>=10000)this.feat('sack');if(d.done)this.add('buy.repair');w.fixed.add(d.lane);if(w.fixed.size>=5)this.feat('running');break;
      case 'used':this.add('use.'+d.key);break;
      case 'kill':this.kill(d,g);break;
      case 'chain':if(d.kills>=3)this.feat('pop3');break;
      case 'loading':this.add('reloads');w.reloads++;break;
      case 'wall':this.add('walldmg',Math.round(d.dmg));w.hurt=true;if(d.broken)this.add('breaches');break;
      case 'scream':break;
      case 'buy':
        this.add('spent',d.cost);if(g.spent>=50000)this.feat('snack');
        this.add(d.what==='gun'?'buy.gun'+d.key:d.what==='mod'?'buy.mod.'+d.key:'buy.'+d.what);
        if(d.what==='mod'){this.add('mods');if(g.gun.mods.length>=6)this.feat('tuned')}
        if(d.what==='gun'&&guns.filter(x=>g.ammo[x.id]!==undefined).length>=9)this.feat('arsenal');
        break;
      case 'deal':
        this.add('deals');this.add('dealspent',d.cost);if(d.kind==='joke')this.add('useless');if(d.key==='briefcase'){this.add('gambled',d.cost);this.add('gamblewon',d.win)}
        if(geoffrey(g.outfit)){this.add('geodeals');if((this.total?.('geodeals')||this.log.geodeals)>=5)this.feat('conflict')}break;
      case 'duckling':this.add('ducklings');break;
      case 'unpacked':this.add('unpacked');this.add('hits');w.hits++;break;
      case 'report':if(d.refused)this.add('refused');if(d.event==='inspect'&&d.ok)this.add('approved');break;
      case 'clear':if(g.stall)this.add('visits');this.clear(g);break;
      case 'over':this.add('lost');break;
    }
  }
  // For the Survivor Handbook: what has been met, where, and in whose company
  met(z){const k=z&&'seen.'+z.type;if(k&&!this.log[k]&&!this.total?.(k))this.add(k)}
  brick(){this.add('dodged');if((this.total?.('dodged')||this.log.dodged)>=25)this.feat('dodge')}
  kill(d,g){
    const {z}=d,w=this.wave,t=z.type,id=d.id;
    if(z.dig?.s==='mound')this.feat('whack');
    this.add('kills');this.add('z'+t);w.kills++;
    if(id>=0){this.add('g'+id+'.kills');this.add('g'+id+'.k'+t)}
    this.add('cash',d.cash);this.top('max.kill',d.cash);this.top('max.combo',g.best);
    if(d.head){this.add('headkills');w.heads++;if(id>=0)this.add('g'+id+'.headkills')}
    if(d.through)this.add('pierced');
    if(d.by==='item')this.add('itemkills');else if(d.by==='bloater')this.add('blastkills');
    if(d.last)this.add('lastkill');
    if(z.x<g.line){this.add('inside');w.inside++}
    const own=g.combo-(g.gift||0),o=g.outfit||{};
    if(own>=150)this.feat('combo500');
    if(own>=30&&dressedFor.disco(o))this.feat('disco');
    if(g.kills>=150&&dressedFor.pond(o))this.feat('pond');
    if(z.k.boss&&g.bosses>=3&&dressedFor.camp(o))this.feat('camp');
    if(d.through&&guns[id]?.pierce)this.top('max.skewer',d.through+1);
    if(!d.blast){
      w.rush=w.rush.filter(t=>g.time-t<=5);w.rush.push(g.time);this.top('max.rush',w.rush.length);
      if(d.head){
        w.hands=w.hands.filter(h=>g.time-h.t<=6&&h.id!==id);w.hands.push({t:g.time,id});
        if(w.hands.length>=4)this.feat('swap');
      }
    }
    if(z.x<g.W*.065)this.feat('buzzer');
    w.down=z.lane===w.down?w.down+1:z.lane===0?1:0;w.up=z.lane===w.up?w.up-1:z.lane===6?5:6;
    if(w.down>6||w.up<0){this.feat('queue');w.down=0;w.up=6}
    if(g.player&&d.by!=='item'){
      const at=g.here;w.rooms=at===w.room?1:w.rooms+1;w.room=at;w.from.add(at);
      if(w.rooms>=10)this.feat('rooms');if(w.from.size>=7)this.feat('flyer')
    }
    if(g.player&&Math.abs(z.x-g.player.x)<135*g.scale&&Math.abs(g.foot(z.lane)-g.player.y)<g.row*1.2){this.add('close');if(this.log.close>=50||(this.total?.('close')||0)>=50)this.feat('space')}
    if(g.cash>=25000)this.feat('assets');
    if(t===11&&d.last&&g.outfit?.hat==='chef')this.feat('breakfast');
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
    if(g.outfit?.hat==='duck'){this.add('duck');if(this.log.duck>=100||(this.total?.('duck')||0)>=100)this.feat('duck');
      if(geoffrey(g.outfit)){this.add('ducked');if(this.log.ducked>=250||(this.total?.('ducked')||0)>=250)this.feat('ascend')}
    }
  }
  clear(g){
    const w=this.wave,n=g.wave;
    const o=g.outfit||{};this.add('at.'+(o.place||'graveyard'));if(o.pal&&o.pal!=='none')this.add('with.'+o.pal);this.top('max.sentry',g.sentry||0);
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
    if(n>=7&&!w.fancy&&!w.miss&&w.shots>=10&&!g.bossWave(n))this.feat('handsup');
    if(g.cash>=25000)this.feat('assets');
    this.add('metres',Math.round((g.trod||0)/50));
    if(isRush(n)&&!g.bossWave(n)&&g.laneMost<=3)this.feat('lava');
    if(g.razed&&g.wall.every(h=>h>0))this.feat('manager');
    if(g.spent>=50000)this.feat('snack');
    if(g.outfit?.body==='duck'&&geoffrey(g.outfit)){this.add('flock');if((this.total?.('flock')||this.log.flock)>=25)this.feat('trench')}
    if(g.outfit?.place==='glitch'){this.add('offmap');if((this.total?.('offmap')||this.log.offmap)>=20)this.feat('proto')}
    if(n>=30)this.feat('dawn');for(const [w,id] of endlessFeats)if(n>=w)this.feat(id);
    if(n>=15&&dressedFor.beach(g.outfit||{}))this.feat('beach');
    if(n>=12&&!g.continues&&dressedFor.ball(g.outfit||{}))this.feat('ball');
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



;
// ../survival/team.js

// Who is playing: names, looks and the scores at the end.
// ---------- Names ----------
// Only ever letters, numbers, spaces, dots and dashes, so a name can never be anything but a name.
// Swearing is fine. Only racist and hateful slurs, and the truly dark, are turned away.
const vileWords=/n+i+g{2,}[aeuh]|^n+i+g+[ae]r?s?$|f+a+g{2,}o+t|t+r+a+n{2,}(y|ie)|k+i+k+e+s?$|c+h+i+n+k|^s+p+i+c+s?$|^w+o+g+s?$|^g+o+o+k+s?$|^c+o{2}n+s?$|p+a+k+i|p+a?e+d+o|n+a+z+i|h+i+t+l+e+r|r+a+p+i+s+t|r+a+p+e+r/;
const innocent=/pakistani?|therapist|ignazio|torpedo|speedo|pedometer|chinkapin|snigger|(sc|d|g)raper/g;
const leet={0:'o',1:'i',3:'e',4:'a',5:'s',7:'t',8:'b'};
function tagName(s){
  const name=(typeof s==='string'?s:'').normalize('NFKC').replace(/[^\p{L}\p{N} .\-]/gu,'').replace(/\s+/g,' ').trim().slice(0,12).trim();
  const plain=name.normalize('NFD').toLowerCase().replace(/[0134578]/g,d=>leet[d]).replace(/[^a-z]/g,'').replace(innocent,'');
  return /[\p{L}\p{N}]/u.test(name)&&!vileWords.test(plain)?name:''
}
const birthName=o=>o.survivor==='lottie'?'Lottie':'James';
// Two people can pick the same name. The second becomes "James 2".
function nameAll(who){
  const taken=new Set();
  return who.map(w=>{
    if(!w)return '';const base=tagName(w.name)||birthName(w.outfit);let n=base,i=2;
    while(taken.has(n.toLowerCase()))n=base.slice(0,10).trim()+' '+i++;taken.add(n.toLowerCase());return n
  })
}
// ---------- Looks ----------
const plainLook=(change={})=>({...Object.fromEntries(Object.keys(catalog).filter(s=>s!=='perk'&&s!=='paint').map(s=>[s,catalog[s][0].key])),dyes:{},...change});
// Four that nobody could mix up. All of it is free.
const starters=[
  ['The Original',{}],
  ['The Athlete',{survivor:'lottie',skin:'umber',style:'ponytail',hair:'gold',hat:'cap',legs:'shorts',dyes:{top:['orange','']}}],
  ['The Student',{skin:'espresso',style:'curls',hair:'black',beard:'shave',eyes:'specs',top:'hood',legs:'sweats',shoes:'boots'}],
  ['The Regular',{survivor:'lottie',skin:'honey',style:'bob',hair:'ginger',dyes:{top:['green',''],legs:['black',''],shoes:['green','']}}]
];
// How the other one looks when the game has to choose
const otherOne=me=>plainLook(me==='lottie'?{}:{survivor:'lottie',style:'ponytail',legs:'shorts',dyes:{top:['orange','']}});
const worn=['survivor','skin','style','hair','hat','face','eyes','beard','top','chest','arms','legs','knees','shoes','back','body','walk','pal'];
const sameLook=(a,b)=>['survivor','skin','style','hair','hat','eyes','beard','top','legs','body'].every(k=>a[k]===b[k])&&['top','legs'].every(k=>JSON.stringify(a.dyes?.[k])===JSON.stringify(b.dyes?.[k]));
// Anything that comes from another player is checked piece by piece. What they have bought is their own business.
function safeLook(raw){
  const o=plainLook();if(!raw||typeof raw!=='object')return o;
  for(const s of worn)if(typeof raw[s]==='string'&&catalog[s].some(i=>i.key===raw[s]))o[s]=raw[s];
  readBib(raw,o);
  if(raw.dyes&&typeof raw.dyes==='object')for(const s of Object.keys(dyeable)){
    const d=raw.dyes[s];if(!Array.isArray(d))continue;
    const col=okDye(d[0])?d[0]:'',pat=dyePatterns.some(i=>i.key===d[1])?d[1]:'';if(col||pat)o.dyes[s]=[col,pat]
  }
  return o
}
// Somebody who has never touched their look gets the one for their place. It is lent, not saved.
const untouched=()=>!career.picked&&worn.every(s=>career.outfit[s]===catalog[s][0].key)&&!Object.keys(career.outfit.dyes||{}).length;
const myLook=seat=>untouched()?plainLook(starters[seat%4][1]):structuredClone(career.outfit);
// ---------- Changing it ----------
const lookRows=[['survivor','Survivor'],['skin','Skin'],['style','Hair'],['hair','Hair colour'],['beard','Beard'],['hat','Hat'],['eyes','Glasses'],['top','Top'],['top*','Top colour'],['legs','Bottoms'],['legs*','Bottoms colour'],['shoes','Shoes'],['shoes*','Shoe colour']];
let lookWas=null,typedName=null;
const lookChoices=slot=>catalog[slot].filter(i=>owns(career,slot,i)&&!(slot==='beard'&&i.key==='shave'&&career.outfit.survivor==='lottie'));
const rowName=slot=>slot.endsWith('*')?(dyeColours.find(i=>i.key===career.outfit.dyes?.[slot.slice(0,-1)]?.[0])?.name||(career.outfit.dyes?.[slot.slice(0,-1)]?.[0]?'Your own':'Original')):pieceName(slot,catalog[slot].find(i=>i.key===career.outfit[slot]));
function wearLook(change,keep=true){
  syncCareer();if(keep)lookWas=structuredClone(untouched()?myLook(coop?.seat||0):career.outfit);
  change(career.outfit);keepDyes(career);career.picked=true;persist()
}
function stepLook(slot,by){
  const seat=coop?.seat||0,start=myLook(seat);
  wearLook(o=>{
    Object.assign(o,start);
    if(slot.endsWith('*')){
      const s=slot.slice(0,-1),keys=['',...dyeColours.map(i=>i.key)],d=o.dyes[s]?.slice()||['',''];d[0]=keys[(keys.indexOf(d[0])+by+keys.length)%keys.length];
      if(d[0]||d[1])o.dyes[s]=d;else delete o.dyes[s];return
    }
    const list=lookChoices(slot),at=list.findIndex(i=>i.key===o[slot]);o[slot]=list[(at+by+list.length)%list.length].key;
    if(slot==='survivor')usualHair(o);
    if(slot==='survivor'&&o.survivor==='lottie'&&o.beard==='shave')o.beard='none'
  })
}
function shuffleLook(){
  const any=l=>l[Math.floor(Math.random()*l.length)];
  wearLook(o=>{
    for(const s of ['survivor','skin','style','hair','beard','eyes','top','legs','shoes'])o[s]=any(lookChoices(s)).key;
    o.hat=Math.random()<.6?'none':any(lookChoices('hat')).key;o.body='none';if(o.survivor==='lottie'&&o.beard==='shave')o.beard='none';
    o.dyes={};for(const s of ['top','legs','shoes'])if(Math.random()<.75)o.dyes[s]=[any(dyeColours).key,'']
  })
}
function lookHTML(){
  if(untouched())Object.assign(career.outfit,myLook(coop?.seat||0),{}),career.lent=true;
  const html='<h1 id="panelTitle">Your survivor</h1><div class="lookScreen"><section><canvas id="lineUp"></canvas><label class="nameBox"><span>Name</span><input id="coName" maxlength="12" autocomplete="off" spellcheck="false" placeholder="'+birthName(career.outfit)+'" value="'+(typedName??(career.name||'')).replace(/[<>"&]/g,'')+'"></label>'+
    '<div class="two">'+button('Shuffle','co-shuffle','gold')+button('Undo','co-undo','',!lookWas)+'</div></section>'+
    '<section><div class="starters">'+starters.map(([n],i)=>button('<canvas data-starter="'+i+'"></canvas><span>'+n+'</span>','co-starter-'+i,'')).join('')+'</div>'+
    '<div class="lookRows">'+lookRows.filter(([s])=>!s.endsWith('*')||dyeBase(s.slice(0,-1),career.outfit)).map(([s,n])=>'<div><span>'+n+'</span>'+button('‹','co-step-'+s+'-l')+'<b>'+rowName(s)+'</b>'+button('›','co-step-'+s+'-r')+'</div>').join('')+'</div></section></div>'+
    '<div class="row">'+button('Done','co-looked','green')+'</div>';
  if(career.lent){career.outfit=plainLook();delete career.lent}
  return html
}
function figure(x,y,s,o,tone,name){
  oval(x,y+2,48*s,11*s,'#0a1d32af',tone,3);
  player({player:{x,y,step:1,walk:0},angle:()=>0,time:6,scale:s,kick:0,reload:0,portrait:true,outfit:o});
  if(name)label(name,x,y+25*s+4,20,tone,INK,5)
}
// The whole team side by side, so it is plain to see if two look the same
function paintTeam(){
  const el=$('lineUp');
  if(el){
    const who=coop?coop.who:[{outfit:myLook(0),name:career.name}],here=who.map((w,i)=>[w,i]).filter(([w])=>w),names=nameAll(who),W=330,H=230,prev=c;c=setup(el,W,H,2);
    here.forEach(([w,i],n)=>figure(W*(n+.5)/here.length,H-48,Math.min(1.25,2.3/here.length),w.outfit,coTones[i],names[i]));c=prev
  }
  for(const e of panel.querySelectorAll('[data-starter]')){const prev=c;c=setup(e,92,112,2);figure(46,102,.72,plainLook(starters[+e.dataset.starter][1]),'#8fa6c0');c=prev}
}
// ---------- The scores ----------
const newScore=()=>({kills:0,heads:0,shots:0,hits:0,dmg:0,boss:0,earned:0,spent:0,fixed:0,combo:0,gave:0,got:0,assists:0,saves:0,sentry:0,team:0,shop:0,ducks:0});
const pct=(a,b)=>b?Math.round(100*a/b)+'%':'-';
const scoreRows=[
  ['Kills',s=>s.kills],['Headshots',s=>s.heads],['Accuracy',s=>s.shots?s.hits/s.shots:0,s=>pct(s.hits,s.shots)],['Headshot rate',s=>s.hits?s.heads/s.hits:0,s=>pct(s.heads,s.hits)],
  ['Shots fired',s=>s.shots,null,true],['Damage',s=>s.dmg],['Boss damage',s=>s.boss],['Best combo',s=>s.combo,s=>'×'+s.combo],
  ['Cash earned',s=>s.earned,s=>CASH(s.earned)],['Cash spent',s=>s.spent,s=>CASH(s.spent),true],['Cash donated',s=>s.gave,s=>CASH(s.gave)],['Spent on the team',s=>s.team,s=>CASH(s.team)],['Repaired by hand',s=>s.fixed,s=>fmt(s.fixed)+' HP'],['Assists',s=>s.assists],['Breach saves',s=>s.saves]
];
// Everybody gets one, and nobody gets the same
const coTitles=[['Bank of Mum and Dad',s=>s.gave],['Last Line of Defence',s=>s.saves],['Structural Engineer',s=>s.fixed],['Precision Department',s=>s.shots>40?s.heads/s.shots:0],['Pest Control',s=>s.kills],['Public Spending',s=>s.team],['Team Player',s=>s.assists],['Noise Complaint',s=>s.shots],['Just Browsing',s=>s.shop]];
function titlesFor(board){
  const out=board.map(()=>'');
  for(const [name,v] of coTitles){const best=Math.max(...board.map(v)),who=board.findIndex(s=>v(s)===best);if(best>0&&!out[who]&&board.filter(s=>v(s)===best).length===1)out[who]=name}
  return out.map(t=>t||'Was There Too')
}
function scoresHTML(board,names,me){
  if(!Array.isArray(board)||board.length<2)return '';
  // Whoever has the most of the things that matter most leads the table
  const rank=board.map((s,i)=>i).sort((a,b)=>board[b].kills-board[a].kills||board[b].dmg-board[a].dmg);
  const titles=titlesFor(board);
  return '<table class="scores"><thead><tr><th></th>'+rank.map((i,n)=>'<th style="color:'+coTones[i]+'">'+names[i]+'<small>'+titles[i]+'</small>'+'</th>').join('')+'</tr></thead><tbody>'+scoreRows.map(([n,v,show,quiet])=>{
    const best=Math.max(...board.map(v)),shared=board.every(s=>v(s)===best);
    return '<tr><td>'+n+'</td>'+rank.map(i=>'<td'+(!quiet&&!shared&&v(board[i])===best?' class="top"':'')+'>'+(show?show(board[i]):fmt(Math.round(v(board[i]))))+'</td>').join('')+'</tr>'
  }).join('')+'</tbody></table>'
}



;
// ../survival/profile.js

// One price per unlock. Perks and paint are independent of the clothes you wear.
const perks=[
  // How you shoot, then how you hold the line. The text takes each level's number from perkSteps.
  // A second number, where there is one, goes in place of @ and comes from perkAlso.
  // Shooting
  ['gloves','Tactical Gloves',10000,'Reload every gun # faster.',0],
  ['rounds','Hot Powder',11000,'Bullets fly # faster. First shot after a full reload: +@ damage.',0],
  ['monocle','Terminator Monocle',14000,'# longer aim line, and @ less spread.',0],
  ['game','Big Game Licence',16000,'+# damage to bosses, and +@ to special zombies.',0],
  ['chamber','One in the Chamber',15000,'Headshot kills have a # chance to put the bullet back.',0],
  // Money
  ['pocket','Loose Change',9000,'# of kills throw cash onto your side to collect.',1],
  ['piggy','Piggy Bank',12000,'Earn # on unspent cash after each wave.',1],
  ['insure','Clumsy Insurance',18000,'Shrugs off # a wave when your combo is 5 or more.',1],
  ['danger','Danger Money',30000,'Every kill pays you # more cash.',1],
  // Survival
  ['patch','Field Repair Kit',6000,'Repairs cost # less, and by hand they go @ faster.',2],
  ['panic','Panic Stations',15000,'The first zombie through each wave, and any near it, freeze for #.',2],
  ['stubborn','Stubborn Sandbags',18000,'Once a wave, a breaking section holds for #.',2],
  ['second','Second Opinion',20000,'Swap your three boss rewards # a run.',2]
].map(([key,name,cost,text,page])=>({key,name,cost,text,page}));
// The first level is the cheap one, so a new player gets somewhere soon. The next two are for later.
const perkCost=(perk,level)=>perk.cost*[.6,1.5,2.5][level-1];
const perkPercent=new Set(['chamber','gloves','rounds','danger','game','monocle','patch','pocket','piggy']),perkAlso={rounds:'opener',game:'tricky',monocle:'focus',patch:'belt'};
const perkSay=(perk,level)=>perk.text.replace('#',perkValue(perk.key,level)).replace('@',perkAlso[perk.key]?Math.round(perkSteps[perkAlso[perk.key]][level-1]*100)+'%':'');
const perkValue=(key,level)=>{const n=perkSteps[key][level-1];return perkPercent.has(key)?Math.round(n*100)+'%':key==='insure'?['one combo break','two combo breaks','three combo breaks'][n-1]:key==='stubborn'||key==='panic'?n+(n>1?' seconds':' second'):key==='second'?['once','twice','three times'][n-1]:n+' seconds'};
// Rarity sets the price: the stranger the item, the longer you save.
const rarities={
  common:['Common',1200],uncommon:['Uncommon',2500],rare:['Rare',5000],epic:['Epic',10000],legendary:['Legendary',20000],mythic:['Mythic',50000],challenge:['Challenge',0],secret:['Secret',0]
};
const [C,U,R,E,L]=['common','uncommon','rare','epic','legendary'];
// key, name, rarity (none = free), rank reward. The first piece in each slot is the default look,
// and only that and the two survivors are free. It is plain on purpose: everything else is a step up.
const wardrobe={
  survivor:['Survivor',['james','James'],['lottie','Lottie']],
  skin:['Skin tone',['sun','Fair'],['porcelain','Porcelain'],['honey','Honey'],['umber','Umber'],['espresso','Espresso'],['burnt','Sunburnt',C],['grape','Grape mistake',U],['alien','Alien',R],['frostbite','Frostbite',R],['radio','Radioactive',E],['marble','Living marble',E],['ghoul','Undead',L],['molten','Molten',L],['cosmic','Cosmic','mythic']],
  style:['Hairstyles',['own','Short crop'],['messy','Messy'],['curls','Curls'],['ponytail','Ponytail'],['bob','Curtains'],['bald','Bald'],['mullet','Mullet',U],['plait','Plait',U],['knot','Top knot',U],['bunches','Bunches',U],['dreads','Dreadlocks',R],['mohawk','Mohawk',R]],
  hair:['Hair colour',['brown','Dark brown'],['black','Jet black'],['gold','Blond'],['ginger','Ginger'],['silver','Silver fox',U],['pink','Bubblegum',R]],
  hat:['Hat',['none','No hat'],['cap','Cap'],['beanie','Beanie'],['duck','Duck hat',E],['top','Top hat',R],['helmet','Army helmet',R],['cat','Kitty ears',E],['crown','Crown','',27],['nightcap','Nightcap','secret',0,'moon'],['chef','Chef\'s hat',U],['hard','Hard hat','secret',0,'running'],['pillow','Pillow','secret',0,'doze'],['dave','Dave the Hat','secret',0,'dave']],
  face:['Expression',['calm','Neutral'],['focus','Focused',C],['smile','Cheeky',C],['panic','Panic',C],['grit','Gritted teeth',C],['sleep','Half asleep',U],['wink','Wink',C]],
  eyes:['Glasses',['none','No glasses'],['specs','Readers'],['sun','Shades',U],['goggles','Swim goggles',R],['mono','Cyber eye',L],['star','Star specs',E],['pixel','Pixel shades','secret',0,'parcel'],['glow','Glowing eyes','secret',0,'lights'],['police','Fashion police','secret',0,'fashion']],
  beard:['Facial hair',['none','Full beard'],['shave','Clean shave'],['tache','Fake moustache',C],['goatee','Goatee',C],['beard','Lumberjack',U],['whiskers','Silver whiskers','',2]],
  top:['Tops',['plain','Plain T-shirt'],['coat','Coat',U],['hood','Hoodie'],['tee','Striped tee',C],['vest','Army vest',R],['bare','Shirtless',U],['suit','Dinner jacket',E],['netball','Netball top',U]],
  chest:['Neckwear',['none','No accessory'],['scarf','Scarf'],['tie','Silk tie',C],['ammo','Bandolier',R],['tags','Dog tags',U],['bow','Bow tie',U],['badge','Laboratory ID','secret',0,'clearance']],
  arms:['Arms',['none','No accessory'],['float','Swim armbands',R],['armor','Shoulder pads',E],['captain','Captain band',C],['parrot','Pirate parrot','',5],['flame','Ghost flame','',10],['buddy','Pocket zombie','',30]],
  legs:['Bottoms',['jeans','Jeans'],['shorts','Beach shorts'],['sweats','Joggers'],['army','Camo trousers',U],['smart','Suit trousers',U],['disco','Disco pants',E],['skirt','Netball skirt',U]],
  knees:['Knees',['none','No pads'],['pads','Knee pads',C],['riot','Riot guards',R],['neon','Neon pads',U],['tape','Duct tape','secret',0,'screw']],
  shoes:['Footwear',['white','Plain trainers'],['boots','Trail boots'],['heels','High heels',R],['wellies','Wellies',C],['smart','Smart shoes',C],['skates','Roller skates',L],['kicks','High-tops',U]],
  back:['Back',['none','Nothing'],['pack','Backpack',C],['sport','Sports bag',U],['ruck','Military rucksack',U],['spare','Spare gun',R],['katana','Katana',R],['pouch','Duck in a pouch',E],['case','Emotional baggage',E],['sword','Sword and shield',L],['exit','Emergency exit',L],['house','Duck penthouse','mythic'],['david','Dave\'s son, David','mythic']],
  body:['Costume',['none','Own clothes'],['duck','Full Duck','secret',0,'ascend'],['vend','Vending Machine','secret',0,'snack'],['sack','Human Sandbag','secret',0,'sack'],['trench','Totally One Person','secret',0,'trench'],['proto','Unfinished Survivor','secret',0,'proto'],['box','Not At This Address','secret',0,'sender']]
};
// Things you see while playing rather than wear. A location can be bought, or won with its feat.
const extras={
  pal:['Companion',['none','Nobody'],['rock','Dave the Rock'],['saffron','Saffron',U],['holly','Holly',U],['biscuit','Biscuit',U],['beansprout','Beansprout',U],['nibbles','Sir Nibbles',R],['winston','Winston',R],['puddles','Puddles',R],['reginald','Reginald',E],['gordon','Gordon',E],['graham','Graham the Shark',L],['snail','Express the Snail',U],['gnome','Colin the Gnome',R],['duck','Geoffrey the Duck',E],['cone','Keith the Cone',C],['hand','Fingers',U],['vac','Dusty the Vacuum',R],['cloud','Personal raincloud',R],['egg','Suspicious egg',L],['brick','Brick','mythic'],['pixel','Pixel duck','secret',0,'parcel'],['pigeon','Beans','secret',0,'beans'],['ceo','Geoffrey, CEO','secret',0,'conflict']],
  emote:['Emotes',['quack','QUACK!'],['nice','Nice shot!'],['help','HELP!'],['bad','My bad'],['cheers','Cheers!'],['fine','Absolutely fine'],['cuppa','Cuppa?',U],['tech','Tech difficulties',R],['exec','Executive decision',E],['calc','Calculated','secret',0,'calc'],['helped','I was helping','secret',0,'helped'],['huh','QUACK?','secret',0,'language']],
  place:['Location',['graveyard','Graveyard'],['beach','Zombie Beach',E,0,'beach'],['disco','Dead Disco',E,0,'disco'],['camp','Boot Camp',E,0,'camp'],['ball','Black Tie Ball',E,0,'ball'],['pond','Duck Pond',E,0,'pond'],['glitch','Unfinished Level','secret',0,'bounds']],
  walk:['Movement',['classic','On foot'],['penguin','Penguin',C],['tiptoe','Tiptoe',C],['board','Skateboard',U],['ball','Bouncy ball',U],['moonwalk','Moonwalk',R],['pogo','Pogo stick',R],['trolley','Shopping trolley',E],['chair','Office chair',E],['steed','Trevor the horse',L],['duck','Giant duck','secret',0,'lava']],
  burst:['Headshots',['classic','Classic'],['confetti','Confetti',C],['hearts','Hearts',U],['stars','Seeing stars',U],['ducks','Rubber ducks',R],['skulls','Little ghosts','',11],['fireworks','Fireworks','',23]],
  trail:['Bullet trails',['classic','Tracer'],['ice','Ice',C],['fire','Fire',U],['notes','Music notes',R],['bubbles','Bubbles','',7],['ghost','Ghostly','',19],['rainbow','Rainbow','',29],['moonbeam','Moonbeams','secret',0,'vandal']],
  bags:['Barricade',['classic','Classic'],['pink','Pink',C],['bricks','Toy bricks',U],['ginger','Gingerbread',R],['camo','Camo','',13],['gold','Gold','',20],['bones','Bones','secret',0,'sets'],['rainbow','Rainbow','secret',0,'queue']],
  cross:['Crosshairs',['classic','Classic'],['plus','Plus',C],['triangle','Triangle',C],['heart','Heart',U],['dot','Dot','',4],['skull','Skull','',15],['loading','Loading','secret',0,'loading']]
};
// Headhunter is earned on each gun separately and cannot be bought.
const headhunterGoals=[2500,2500,2500,2500,2500,...Array(18).fill(1000)];
const finishes=[
  ['stock','Factory',''],
  ['slime','Toxic drip',R,'#a1e335','#edff74','#294442','#41995f'],
  ['pop','Sugar rush',R,'#ff63ac','#ffdf70','#7b418f','#6ce6e8'],
  ['frost','Black ice',E,'#46cfea','#dbffff','#25356b','#447bb9'],
  ['ember','Afterburn',E,'#fc582b','#ffcf4b','#432641','#a43530'],
  ['royal','Solid gold',L,'#ffb322','#fff7af','#65422e','#e28922'],
  ['diamond','Diamond','mythic','#a9e6fb','#ffffff','#3c6fa8','#d4c9ff'],
  ['overgrown','Overgrown',E,'#a8743f','#dba96c','#5f3f25','#8a5a34'],
  ['meltdown','Meltdown',L,'#3a3542','#6a5f72','#1b1922','#ff5a1f'],
  ['infest','Duck infestation',L,'#8fc6ea','#e2f4ff','#4d7ea6','#ffd83a'],
  ['headhunter','Headhunter','challenge','#343a4c','#ff5a4a','#171b27','#7d1f2b']
].map(([key,name,rarity,...palette])=>({key,name,rarity,need:key==='headhunter'?headhunterGoals:null,cost:key==='royal'?30000:rarity?rarities[rarity][1]:0,palette}));
const catalog={perk:perks,paint:finishes};
for(const [slot,[label,...choices]] of Object.entries({...wardrobe,...extras})){
  catalog[slot]=choices.map(([key,name,rarity='',rank=0,feat=''])=>({key,name,rarity,cost:rarity?rarities[rarity][1]:0,rank,feat}));
}
// ---------- Full outfits ----------
// Nobody is told about these. Wear every piece and the bonus switches on, and only then does it show.
const outfitSets=[
  // key, name, what to wear, what it does
  ['kit','Full Kit',{hat:'helmet',top:'vest',legs:'army',chest:'ammo'},'Reload 15% faster, with 10% less spread',{reload:.15,spread:.1}],
  ['duck','Odd Duck',{hat:'duck',arms:'float',shoes:'wellies'},'Fire 15% faster. Quack.',{rate:.15}],
  ['swim','Lifeguard on Duty',{eyes:'goggles',arms:'float',legs:'shorts',top:'bare'},'Move 15% faster',{move:.15}],
  ['disco','Saturday Night Shift',{eyes:'star',legs:'disco',shoes:'skates'},'Kills pay 20% more',{cash:.2}],
  ['ball','Shaken, Not Eaten',{hat:'top',top:'suit',chest:'bow',legs:'smart',shoes:'smart'},'Headshots do 20% more damage',{head:.2}],
  ['burglar','Cat Burglar',{hat:'cat',eyes:'sun',top:'tee'},'Everything in the shop costs 10% less',{shop:.1}],
  ['nap','Cat Nap',{hat:'cat',beard:'whiskers',face:'sleep'},'Nine lives: once a run, the first zombie to get past you is sent back',{nine:1}],
  ['ghoul','One of Them',{skin:'ghoul',face:'sleep',style:'messy'},'Zombies take you for a friend and walk 10% slower',{slow:.1}],
  ['tank','Walking Wall',{hat:'helmet',arms:'armor',knees:'riot'},'Sandbags take 20% less damage',{guard:.2}],
  ['pirate','Dead Man\'s Chest Hair',{arms:'parrot',top:'tee',eyes:'mono'},'Bosses pay double',{bounty:1}],
  ['sport','Sunday League',{arms:'captain',legs:'sweats',knees:'pads',shoes:'kicks'},'Moving no longer widens your aim',{steady:1}],
  ['pink','Think Pink',{hair:'pink',shoes:'heels',bags:'pink',burst:'hearts'},'Headshot kills patch up your weakest sandbags',{mend:.02}],
  ['netball','Interception',{top:'netball',legs:'skirt'},'You sometimes catch a brick, for $100',{bib:.15}]
].map(([key,name,wear,text,buff])=>({key,name,wear,text,buff}));
const setsWorn=outfit=>outfitSets.filter(s=>Object.entries(s.wear).every(([slot,item])=>outfit?.[slot]===item));
// ---------- One reward for every rank ----------
// Items come from the lists above. The rest are power-ups, starting guns and starting money.
const rankRewards=[
  [3,{kit:{grenade:3}}],[6,{gun:1}],[8,{cash:150}],[9,{kit:{molotov:3}}],[12,{gun:2}],[14,{kit:{turret:2}}],[16,{cash:400}],[17,{kit:{nuke:1}}],
  [18,{gun:9}],[21,{kit:{car:2,freeze:1}}],[22,{tier:1}],[24,{cash:1000}],[25,{gun:4}],[26,{kit:{freeze:3,ammo:2,cash:2}}],[28,{kit:{nuke:1,turret:2,car:3}}],
  ...Object.entries(catalog).flatMap(([slot,items])=>items.filter(i=>i.rank).map(i=>[i.rank,{slot,item:i}]))
].map(([rank,what])=>({rank,...what})).sort((a,b)=>a.rank-b.rank);
const kitNames={grenade:['grenade','grenades'],mine:['landmine','landmines'],molotov:['Molotov','Molotovs'],pillow:['Cosy cushion','Cosy cushions'],combo:['combo boost','combo boosts'],freeze:['deep freeze','deep freezes'],ammo:['endless ammo','endless ammos'],cash:['double cash','double cash'],turret:['turret','turrets'],car:['runaway car','runaway cars'],nuke:['nuke','nukes']};
const startNames={1:'Vector',2:'Desert Eagle',9:'Shotgun',4:'AK-47'};
function rewardText(r){
  if(r.kit)return Object.entries(r.kit).map(([k,n])=>n+' '+kitNames[k][n>1?1:0]).join(', ');
  if(r.gun)return 'Start runs with the '+startNames[r.gun];
  if(r.cash)return 'Start runs with $'+r.cash.toLocaleString('en-GB');
  if(r.tier)return 'Start runs with a timber barricade';
  return r.item.name+' ('+({...wardrobe,...extras})[r.slot][0].toLowerCase()+')'
}
// Power-ups for ranks reached since last time. Safe to repeat: the rank paid up to is saved with them.
function claimRanks(p){
  const level=rankFor(p.lifetime).level;
  for(const r of rankRewards)if(r.kit&&r.rank>p.claimed&&r.rank<=level)for(const [k,n] of Object.entries(r.kit))p.kit[k]=Math.min(99,(p.kit[k]||0)+n);
  p.claimed=Math.max(p.claimed,level);return p
}
// The order things are shown in: the free one, then cheapest to dearest, then rank rewards, then secrets.
function shelf(slot){
  const list=catalog[slot],place=i=>i===list[0]||slot==='survivor'?-1:i.rarity==='secret'?3e6:i.need?2e6:i.rank?1e6+i.rank:i.cost;
  return [...list].sort((a,b)=>place(a)-place(b))
}
// What a new run starts with. The gun is the player's choice among those their rank has earned.
function startGuns(p){const level=rankFor(p.lifetime).level;return [0,...rankRewards.filter(r=>r.gun&&r.rank<=level).map(r=>r.gun)]}
function startWith(p){
  const got=rankRewards.filter(r=>r.rank<=rankFor(p.lifetime).level);
  return {gun:startGuns(p).includes(p.start)?p.start:0,cash:Math.max(0,...got.map(r=>r.cash||0)),tier:Math.max(0,...got.map(r=>r.tier||0))}
}
const numberOfGuns=23;
function owns(profile,slot,item,id=0){
  if(item.need)return (profile.stats['g'+id+'.headkills']||0)>=item.need[id];
  if(item.rank)return rankFor(profile.lifetime).level>=item.rank;
  if(item.feat&&profile.stats['feat.'+item.feat])return true;
  if(item.rarity==='secret')return false;
  return !item.cost||profile.unlocks.includes(slot+'.'+item.key);
}
function selection(profile,slot,id=0){
  return slot==='paint'?profile.paint[id]:profile.outfit[slot];
}
const madeFree=['skin.porcelain','skin.honey','skin.umber','skin.espresso','style.messy','style.curls','style.bob','style.bald','hair.black','hair.gold','hair.ginger','beard.shave'];
const madeFree2=['style.ponytail','hat.cap','eyes.specs','top.hood','legs.shorts','legs.sweats','shoes.boots'];
// The number on the back of the netball top. Well, the front
const okBib=n=>Number.isInteger(n)&&n>=1&&n<=99,readBib=(raw,o)=>{delete o.bib;if(okBib(raw?.bib)&&raw.bib!==23)o.bib=raw.bib};
// One-off payments, by name, so that two devices can never both be paid for the same thing
const paidKey=/^[a-z]{2,5}:[\w.:\-]{1,40}$/;
function readPaid(raw){const out={};if(raw&&typeof raw==='object')for(const [k,v] of Object.entries(raw).slice(-250))if(paidKey.test(k)&&Number.isSafeInteger(v)&&v>0)out[k]=v;return out}
function notePaid(p,key,n){if(!key||!(n>0))return;const had=p.paid[key]||0;delete p.paid[key];p.paid[key]=had+n;const all=Object.keys(p.paid);if(all.length>250)delete p.paid[all[0]]}
// What was spent on two devices at once and is still owed. Earnings pay it off before anything else.
function settleUp(p){if(p.owe>0&&p.bits>0){const n=Math.min(p.owe,p.bits);p.owe-=n;p.bits-=n}return p}
// Handbook pages already looked at
function readBook(b){
  const ok=id=>typeof id==='string'&&/^[zpd][a-z0-9]{1,14}$/.test(id);
  return {on:b?.on===true,read:Array.isArray(b?.read)?[...new Set(b.read.filter(ok))].slice(0,140):[]}
}
function readProfile(data={}){
  if(!data||typeof data!=='object')data={};
  // Their names in earlier versions
  const renamed={max:'james',billie:'lottie',andrew:'james',charlotte:'lottie'}[data.outfit?.survivor];
  if(renamed)data={...data,outfit:{...data.outfit,survivor:renamed}};
  // Up to 0.6.1 every hair colour came with one fixed style. Keep the look, and everything bought.
  const old=data.outfit;
  if(old&&typeof old==='object'&&old.style===undefined&&Array.isArray(data.unlocks)){
    const bundled={black:['curls'],gold:['ponytail','plait'],silver:['mullet'],pink:['mohawk','bunches'],bald:['bald']};
    const kept=Object.keys(bundled).filter(k=>data.unlocks.includes('hair.'+k)).flatMap(k=>bundled[k].map(s=>'style.'+s));
    const worn=Object.hasOwn(bundled,old.hair)?bundled[old.hair]:['own'];
    data={...data,unlocks:[...data.unlocks,...kept,...(kept.length?['hat.none']:[])],outfit:{...old,style:old.survivor==='lottie'&&worn[1]||worn[0]}}
  }
  // Up to 0.9.1 everyone started in a red cap, coat, scarf and boots. Whoever has those keeps them, and stays dressed.
  const paid=Array.isArray(data.unlocks)?data.unlocks:[];
  if(data.look!==2&&(data.checkpoint||data.outfit&&typeof data.outfit==='object')){
    const was={hat:'cap',face:'focus',top:'coat',chest:'scarf',shoes:'boots'};
    data={...data,unlocks:[...(Array.isArray(data.unlocks)?data.unlocks:[]),...Object.entries(was).map(([slot,key])=>slot+'.'+key)],outfit:{...was,...data.outfit}}
  }
  const p={look:2,unlocks:[],outfit:{},paint:[],checkpoint:data.checkpoint||null};
  readRecords(data,p);
  p.kit={};for(const k of Object.keys(kitNames)){const n=data.kit?.[k];if(Number.isSafeInteger(n)&&n>0)p.kit[k]=Math.min(99,n)}
  p.claimed=Number.isSafeInteger(data.claimed)&&data.claimed>0?data.claimed:1;p.start=Number.isSafeInteger(data.start)&&startNames[data.start]?data.start:0;
  p.daily=readDaily(data.daily);p.paid=readPaid(data.paid);p.owe=Number.isSafeInteger(data.owe)&&data.owe>0?data.owe:0;
  for(const key of ['bits','lifetime','runs','kills','best','cleared']){
    p[key]=Number.isSafeInteger(data[key])&&data[key]>=0?data[key]:0;
  }
  for(const [slot,choices] of Object.entries(catalog)){
    for(const item of choices){
      const token=slot+'.'+item.key;
      if(item.cost&&Array.isArray(data.unlocks)&&data.unlocks.includes(token)){
        p.unlocks.push(token);
        // Perk levels are kept as their own tokens, and only count in order.
        if(slot==='perk')for(const n of [2,3])if(data.unlocks.includes(token+n)&&(n===2||p.unlocks.includes(token+2)))p.unlocks.push(token+n)
      }
    }
    const valid=(key,id=0)=>choices.find(i=>i.key===key&&owns(p,slot,i,id))?.key||choices[0].key;
    if(slot==='paint')p.paint=Array.from({length:numberOfGuns},(_,i)=>valid(data.paint?.[i],i));
    else if(slot!=='perk')p.outfit[slot]=valid(data.outfit?.[slot]);
  }
  if(Array.isArray(data.unlocks))for(const i of dyePatterns)if(data.unlocks.includes('dye.'+i.key))p.unlocks.push('dye.'+i.key);
  // 0.16.2 made these free. Whoever paid gets the Bits back, once.
  p.fair=7;p.back=0;const since=data.fair===true||data.fair===1?1:Number.isInteger(data.fair)&&data.fair>1?data.fair:0;
  if(Array.isArray(data.unlocks)){p.back=1200*new Set(paid.filter(k=>since<1&&madeFree.includes(k)||since<2&&madeFree2.includes(k)||since<5&&k==='pal.rock')).size;p.bits+=p.back}
  // 0.18.3 retired four perks. Every level paid for comes back, once.
  if(since<6&&p.outfit.survivor==='lottie')usualHair(p.outfit);
  p.perkBack=0;if(since<3)for(const [key,each] of [['hands',15000],['belt',6000],['steady',11000],['sneakers',4000]])p.perkBack+=each*[0,1,3,7][perkLevel(paid,key)];
  // 0.18.10 made levels 2 and 3 cheaper. The difference comes back, once.
  if(since<4)for(const k of perks)p.perkBack+=k.cost*[0,0,.5,2][perkLevel(p.unlocks,k.key)];
  // 0.24 took 40% off the first level. The same again.
  if(since<7)for(const k of perks)if(perkLevel(p.unlocks,k.key))p.perkBack+=Math.round(k.cost*.4);
  p.bits+=p.perkBack;
  p.duos=(Array.isArray(data.duos)?data.duos:[]).filter(d=>d&&typeof d.id==='string'&&d.id.length<20&&[d.wave,d.kills,d.again,d.at].every(n=>Number.isSafeInteger(n)&&n>=0)&&d.wave>0).slice(0,5).map(d=>({id:d.id,wave:d.wave,kills:d.kills,mate:tagName(d.mate),again:d.again,at:d.at}));
  p.book=readBook(data.book);p.name=tagName(data.name);p.picked=data.picked===true;
  if(data.co&&typeof data.co.id==='string'&&data.co.id.length<20&&[data.co.paid,data.co.done].every(n=>Number.isSafeInteger(n)&&n>=0))p.co={id:data.co.id,paid:data.co.paid,done:data.co.done,...(Number.isSafeInteger(data.co.spent)&&data.co.spent>0?{spent:data.co.spent}:{}),log:duoLog(data.co.log)};
  readBib(data.outfit,p.outfit);readDyes(data.outfit?.dyes,p);readDyeOf(data.dyeOf,p);
  // Every ordinary kill used to count as a skewer of one.
  if(p.stats['max.skewer']===1)delete p.stats['max.skewer'];
  p.sets=readSets(data.sets,p);
  return claimRanks(p)
}
const runTag=r=>'run:'+(r.rid||r.fate||0);
// ---------- Saved outfits ----------
// Up to five. Each holds every choice in Customisation, and is checked like the rest of the save.
const setSlots=5,cleanName=(s,i)=>(typeof s==='string'?s:'').replace(/[^\p{L}\p{N} '!?.\-]/gu,'').trim().slice(0,16)||'Outfit '+(i+1);
function readSets(raw,p){
  return Array.from({length:setSlots},(_,n)=>{
    const s=Array.isArray(raw)?raw[n]:null;if(!s||typeof s!=='object'||!s.outfit||typeof s.outfit!=='object')return null;
    const out={name:cleanName(s.name,n),outfit:{},paint:[]};
    const valid=(slot,key,id=0)=>catalog[slot].find(i=>i.key===key&&owns(p,slot,i,id))?.key||catalog[slot][0].key;
    for(const slot of Object.keys(catalog))if(slot!=='perk'&&slot!=='paint')out.outfit[slot]=valid(slot,s.outfit[slot]);
    out.paint=Array.from({length:numberOfGuns},(_,i)=>valid('paint',s.paint?.[i],i));
    readBib(s.outfit,out.outfit);readDyes(s.outfit.dyes,{outfit:out.outfit,unlocks:p.unlocks});return out
  })
}
// Today's daily run: where the counters stood this morning, what is done, and the streak.
function readDaily(d){
  const day=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)?x:'',whole=x=>Number.isSafeInteger(x)&&x>=0?x:0;
  if(!d||typeof d!=='object')d={};
  return {day:day(d.day),base:cleanStats(d.base),done:Array.isArray(d.done)?d.done.filter(i=>[0,1,2].includes(i)).slice(0,3):[],score:whole(d.score),wave:whole(d.wave),runs:whole(d.runs),goal:d.goal===true,streak:whole(d.streak),last:day(d.last),bestStreak:whole(d.bestStreak)}
}
// Lottie ties hers back unless told otherwise, and James does not
function usualHair(o){
  if(o.survivor==='lottie'&&o.style==='own')o.style='ponytail';else if(o.survivor==='james'&&o.style==='ponytail')o.style='own'
}
function acquire(p,slot,key,id=0){
  if(!Object.hasOwn(catalog,slot)||!Number.isInteger(id)||id<0||id>=numberOfGuns)return false;
  const item=catalog[slot].find(i=>i.key===key);
  if(!item)return false;
  if(slot==='perk'){
    const level=perkLevel(p.unlocks,key)+1,cost=level<4&&perkCost(item,level);
    if(!cost||p.bits<cost)return false;
    p.bits-=cost;p.unlocks.push('perk.'+key+(level>1?level:''));return true
  }
  if(!owns(p,slot,item,id)){
    if(item.rank||item.need||item.rarity==='secret'||p.bits<item.cost)return false;
    p.bits-=item.cost;p.unlocks.push(slot+'.'+key)
  }else if(selection(p,slot,id)===key)return false;
  if(slot==='paint')p.paint[id]=key;
  else{p.outfit[slot]=key;wearDye(p,slot);if(slot==='survivor')usualHair(p.outfit)}
  if(slot==='style'){
    // Hats come off for a new hairstyle, or nobody would see it.
    p.outfit.hat='none'
  }
  return true
}
function payout(run){
  // 12 for a wave, and one more for each wave past the fifth, so a long run is worth staying for
  const late=Math.max(0,run.done-5),waves=run.done*12+late*(late+1)/2,bosses=(run.bosses||0)*60,kills=Math.round(run.kills*.75),base=waves+kills+bosses,percent=Math.min(50,run.best);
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
  p.bits+=receipt.total;p.lifetime+=receipt.total;notePaid(p,runTag(run),receipt.total);
  receipt.toRank=rankFor(p.lifetime).level;claimRanks(p);
  return receipt
}
function rankFor(total){
  // First promotion costs 500 lifetime Bits, then 1,000, 1,500 and so on.
  const level=Math.floor((1+Math.sqrt(1+4*total/250))/2);
  const titles=['Rookie','Lookout','Sentry','Sharpshooter','Sergeant','Veteran','Captain','Commander','Warden','Legend','Legend','Legend','Reaper','Reaper','Reaper','Nightmare','Nightmare','Nightmare','Nightmare','Gravelord','Gravelord','Gravelord','Gravelord','Gravelord','Immortal','Immortal','Immortal','Immortal','Immortal','Last One Standing'];
  const start=250*(level-1)*level,next=start+500*level;
  return {level,title:titles[Math.min(titles.length,level)-1],start,next}
}
if(typeof module==='object')module.exports={perkCost,dyePatterns:typeof dyePatterns==='undefined'?[]:dyePatterns,rarities,catalog,perks,rankRewards,rewardText,startWith,startGuns,claimRanks,extras,wardrobe,finishes,readProfile,owns,selection,acquire,payout,settle,rankFor};



;
// ../survival/dye.js

// Colours for clothes. Every garment is drawn in its own colours, and while one of these is on, the
// paint helpers swap each shade of the cloth for the same shade of the new colour or pattern.
const dyeColours=[['red','Red','#e2483d'],['orange','Orange','#f28c2e'],['yellow','Yellow','#f6cd34'],['green','Green','#4fae4a'],['teal','Teal','#2fb5a8'],['blue','Blue','#3f7fd6'],['purple','Purple','#8d55c9'],['pink','Pink','#ef6fa5'],['white','White','#f1f4f8'],['black','Black','#363d4f'],['brown','Brown','#8a5a36']].map(([key,name,hex])=>({key,name,hex,cost:0}));
// The first four come in whatever colour is picked. The rest bring their own.
const dyePatterns=[['stripes','Stripes','common'],['checks','Checks','common'],['dots','Polka dots','uncommon'],['camo','Camo','uncommon'],['hazard','Hazard tape','uncommon'],['cow','Cow print','uncommon'],['tiedye','Tie-dye','rare'],['melon','Watermelon','rare'],['eggs','Fried eggs','rare'],['card','Cardboard','rare'],['news','Newspaper','rare'],['lava','Lava','epic'],['galaxy','Galaxy','epic'],['ducks','Three ducks','epic'],['fish','Aquarium','legendary'],['goo','Living goo','legendary'],['mirror','Disco ball','legendary']].map(([key,name,rarity])=>({key,name,rarity,cost:rarities[rarity][1]}));
const tonal=new Set(['stripes','checks','dots','camo']),moving=new Set(['fish','goo','mirror','galaxy']);
// What counts as cloth: the main colour, and how far from it another colour can be and still be cloth.
const dyeable={
  hat:{cap:['#f04a25',32],beanie:['#5b74a8',25],top:['#31304a',40],helmet:['#859955',45],duck:['#ffda31',13],cat:['#594974',40],crown:['#ffcc41',13],nightcap:['#5b6fd0',30],chef:['#f4f6fa',0],hard:['#ffc42e',16],pillow:['#f7f4ff',0]},
  top:{plain:['#8db4d8',40],coat:['#489ed6',35],hood:['#984bc8',30],tee:['#f6e8ca',20],vest:['#778343',28],suit:['#32394c',45],netball:['#7d3fc4',30]},
  legs:{jeans:['#485e81',40],shorts:['#f34859',24],sweats:['#9097ad',45],army:['#77864b',45],smart:['#34354a',45],disco:['#f75ed9',30],skirt:['#7d3fc4',30]},
  shoes:{white:['#f1f4f7',0],boots:['#79513a',30],heels:['#ff3158',22],wellies:['#f9c22e',13],smart:['#292633',70],skates:['#49d4e4',35],kicks:['#e53039',22]},
  eyes:{specs:['#c6d1df',0],sun:['#1d283d',30],goggles:['#37ebda',16],star:['#ffe02e',14]},
  chest:{scarf:['#f35228',20],tie:['#ec3456',22],bow:['#f72656',22]},
  arms:{float:['#ff8122',12],captain:['#fae245',13]},
  knees:{pads:['#887150',40],neon:['#79ff5c',25]},
  back:{pack:['#e2574c',22],ruck:['#77864b',45],sport:['#3f7fd6',30],case:['#9a6238',24]}
};
const ownColour=k=>typeof k==='string'&&/^#[0-9a-f]{6}$/.test(k),dyeHex=k=>dyeColours.find(c=>c.key===k)?.hex||(ownColour(k)?k:''),okDye=k=>!!dyeHex(k);
const dyeBase=(slot,o)=>slot==='top'&&o.top==='plain'&&o.survivor==='lottie'?['#e59bb1',28]:dyeable[slot]?.[o[slot]];
const rgbOf=hex=>{const h=hex.length<6?[...hex.slice(1,4)].map(x=>x+x).join(''):hex.slice(1,7);return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lumOf=([r,g,b])=>(r*.3+g*.59+b*.11)/255;
function hueSat([r,g,b]){const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;return [d?(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)*60:0,M?d/M:0]}
const shadeOf=(rgb,k)=>'rgb('+rgb.map(v=>Math.round(k<=1?v*k:v+(255-v)*Math.min(1,(k-1)*.9))).join()+')';
const dyeCache=new Map(),tileCache=new Map();
const dyeClock=()=>typeof performance==='object'?performance.now()/1000:0;
function withDye(o,slot,fn){
  const d=o.dyes?.[slot],base=d&&dyeBase(slot,o);if(!base)return fn();
  const key=base[0]+d,was=dyeing;let now=dyeCache.get(key);
  if(!now){const rgb=rgbOf(base[0]),[hue,sat]=hueSat(rgb);now={hue,sat,lum:lumOf(rgb),wide:base[1],to:rgbOf(dyeHex(d[0])||base[0]),plain:!d[0],pattern:d[1],seen:new Map()};dyeCache.set(key,now)}
  dyeing=now;try{fn()}finally{dyeing=was}
}
// Called for every fill and line while something is being dyed.
function dyed(col,wide=99){
  if(dyeing.parts)return partFill(col,wide);
  if(dyeing.gun)return gunFill(col,wide);
  if(typeof col!=='string'||col===INK||col[0]!=='#'||col.length>7)return col;
  const d=dyeing;let k=d.seen.get(col);
  if(k===undefined){
    const rgb=rgbOf(col),[hue,sat]=hueSat(rgb),off=Math.abs((hue-d.hue+540)%360-180),lum=lumOf(rgb);
    k=(d.sat<.2?sat<.26:off<=d.wide&&sat>.08)?Math.round(Math.min(1.7,Math.max(.25,lum/Math.max(.05,d.lum)))*10)/10:0;d.seen.set(col,k)
  }
  if(!k)return col;
  if(d.pattern&&wide>7)return tileFor(d,k);
  if(d.pattern&&!tonal.has(d.pattern))return k>1?'#ffffff90':'#00000050';
  return d.plain?col:shadeOf(d.to,k)
}
function tileFor(d,k){
  const frame=moving.has(d.pattern)?Math.floor(dyeClock()*3)%4:0,key=d.pattern+k+frame+(tonal.has(d.pattern)?d.to:'');
  let t=tileCache.get(key);if(t)return t;
  if(tileCache.size>500)tileCache.clear();
  const S=36,q=3,el=document.createElement('canvas'),was=c,on=dyeing;dyeing=null;
  c=setup(el,S,S,q);tiles[d.pattern](S,shadeOf(d.to,k),shadeOf(d.to,k*.66),shadeOf(d.to,Math.min(1.8,k*1.35)),frame);
  if(!tonal.has(d.pattern)&&k!==1)rect(0,0,S,S,k<1?'rgba(8,12,28,'+(1-k)*.75+')':'rgba(255,255,255,'+(k-1)*.5+')');
  t=c.createPattern(el,'repeat');t.setTransform(new DOMMatrix().scale(1/q));c=was;dyeing=on;tileCache.set(key,t);return t
}
// Anything that crosses an edge is drawn again on the far side, so tiles join up.
const wrap=(S,x,y,fn)=>{for(const i of [0,-S,S])for(const j of [0,-S,S])if(x+i>-14&&x+i<S+14&&y+j>-14&&y+j<S+14)local(x+i,y+j,1,0,fn)};
const tiles={
  stripes(S,a,b){rect(0,0,S,S,a);for(let y=3;y<S;y+=9)rect(0,y,S,4.4,b)},
  checks(S,a,b,l){rect(0,0,S,S,a);c.globalAlpha=.55;for(let i=0;i<S;i+=12){rect(i,0,6,S,b);rect(0,i,S,6,b)}c.globalAlpha=.8;for(let i=9;i<S;i+=12){rect(i,0,1.2,S,l);rect(0,i,S,1.2,l)}},
  dots(S,a,b,l){rect(0,0,S,S,a);for(const [x,y] of [[6,6],[18,6],[30,6],[0,15],[12,15],[24,15],[6,24],[18,24],[30,24],[0,33],[12,33],[24,33]])wrap(S,x,y,()=>dot(0,0,2.7,'#ffffffe0'))},
  camo(S,a,b,l){rect(0,0,S,S,a);for(const [x,y,f] of [[7,8,b],[25,4,l],[16,20,b],[31,24,b],[5,29,l],[22,32,b]])wrap(S,x,y,()=>flat('M-7 -2Q-5 -7 1 -5Q8 -7 8 0Q9 5 3 4Q-1 8 -5 4Q-9 3 -7 -2Z',f))},
  hazard(S){rect(0,0,S,S,'#ffd02e');for(let i=-S;i<S*2;i+=18)flat('M'+i+' '+S+'L'+(i+S)+' 0H'+(i+S+9)+'L'+(i+9)+' '+S+'Z','#23283a')},
  cow(S){rect(0,0,S,S,'#f7f5ee');for(const [x,y,s] of [[8,9,1.1],[27,6,.7],[22,24,1.25],[4,30,.7]])wrap(S,x,y,()=>local(0,0,s,x,()=>flat('M-7 -3Q-3 -8 3 -6Q9 -4 7 2Q3 8 -3 5Q-9 4 -7 -3Z','#2b2d3a')))},
  tiedye(S){const g=c.createConicGradient(0,S/2,S/2);['#ff5a6e','#ffb03a','#ffe95a','#6fd65a','#4fb4f2','#b06cf0','#ff5a6e'].forEach((v,i)=>g.addColorStop(i/6,v));rect(0,0,S,S,g);c.globalAlpha=.4;for(let r=5;r<30;r+=7)dot(S/2,S/2,r,null,'#fff',2.4);c.globalAlpha=1},
  melon(S){rect(0,0,S,S,'#f4586c');rect(0,S-9,S,9,'#3f9a4a');rect(0,S-11,S,3,'#d9f2b0');for(const [x,y] of [[6,6],[18,4],[30,8],[12,15],[25,17]])local(x,y,1,0,()=>flat('M0 -3Q2.6 1 0 2.6Q-2.6 1 0 -3Z','#2b1c28'))},
  eggs(S){rect(0,0,S,S,'#4aa9ea');for(const [x,y] of [[10,10],[27,26]])wrap(S,x,y,()=>{flat('M-8 -2Q-7 -9 0 -7Q8 -9 8 0Q10 7 2 6Q-4 9 -8 4Q-10 1 -8 -2Z','#fff');dot(0,0,3.4,'#ffb92e');dot(-1,-1,1,'#fff3c4')})},
  card(S){rect(0,0,S,S,'#c99a62');for(let y=2;y<S;y+=5)rect(0,y,S,.8,'#b3844e');rect(0,12,S,8,'#e6cfa0');rect(6,23,24,10,'#f7f1e2');rect(7.5,24.5,21,7,'#d9433a');label('FRAGILE',18,28.2,5.4,'#fff',null)},
  news(S){rect(0,0,S,S,'#ece7d8');label('DUCK DENIES ALL',18,6,5,'#22252f',null);for(let y=13;y<34;y+=4){rect(2,y,14,1.6,'#6d6f78');rect(20,y,y<25?0:14,1.6,'#6d6f78')}rect(20,12,14,11,'#565a66');dot(27,17,3.4,'#b9c0a8')},
  lava(S){rect(0,0,S,S,'#2a2430');for(const [w,f] of [[4,'#ff5a1f'],[1.7,'#ffd257']])line('M-2 10L8 6L15 14L26 8L38 10M15 14L12 25L20 36M20 0L26 8M12 25L-2 30M26 8L30 24L38 30M30 24L20 36M20 0V-3',f,w)},
  galaxy(S,a,b,l,f){const g=c.createLinearGradient(0,0,0,S);['#2a1b5e','#6a2f9c','#26206b','#2a1b5e'].forEach((v,i)=>g.addColorStop(i/3,v));rect(0,0,S,S,g);wrap(S,12,14,()=>glow(0,0,14,'#ff6fd077'));wrap(S,28,28,()=>glow(0,0,12,'#4fd0ff77'));[[5,5],[17,9],[30,5],[24,18],[8,24],[33,31],[16,31]].forEach(([x,y],i)=>dot(x,y,(i+f)%4?1:1.9,'#fff'))},
  ducks(S){rect(0,0,S,S,'#57c4ee');for(const [x,y] of [[9,14],[27,30]])wrap(S,x,y,()=>duckling(0,0,.62))},
  fish(S,a,b,l,f){const g=c.createLinearGradient(0,0,0,S);g.addColorStop(0,'#2a8fd6');g.addColorStop(.5,'#1c5fae');g.addColorStop(1,'#2a8fd6');rect(0,0,S,S,g);for(const [x,y,col,w] of [[8,9,'#ff9a2e',1],[26,20,'#ffe14d',-1],[10,30,'#ff6fa0',1]])wrap(S,(x+w*f*3+S)%S,y,()=>{c.scale(w,1);flat('M5 0Q0 -5 -4 0L-9 -4V4L-4 0Q0 5 5 0Z',col);dot(2.4,-1,.9,'#14202f')});for(const [x,y] of [[20,6],[31,30],[3,20]])wrap(S,x,(y-f*2+S)%S,()=>dot(0,0,1.5,null,'#c9efff',.9))},
  goo(S,a,b,l,f){rect(0,0,S,S,'#7ed13c');for(const [x,y,r] of [[6,28,4],[20,4,3],[31,18,4]])wrap(S,x,y,()=>dot(0,0,r,'#b5f252'));for(const [x,y,i] of [[11,12,0],[27,31,2]])wrap(S,x,y,()=>{if(f===i)line('M-5 0Q0 3 5 0','#2c5a1c',2);else{dot(0,0,5,'#fff','#2c5a1c',1.4);dot(f-1.5,0,2.1,'#1b2436')}})},
  mirror(S,a,b,l,f){for(let x=0;x<6;x++)for(let y=0;y<6;y++)rect(x*6,y*6,5.6,5.6,['#dfe9f7','#9fb4d6','#ff9ad8','#8fe3ff','#c9d6ee','#fff','#b79bf0'][(x*3+y*5+f*((x+y)%3))%7])}
};
function setDye(p,slot,kind,key){
  const d=p.outfit.dyes[slot]?.slice()||['',''];d[kind==='c'?0:1]=key;
  if(d[0]||d[1])p.outfit.dyes[slot]=d;else delete p.outfit.dyes[slot]
}
// Every piece remembers its own colour, so a black cap is still black after a day in a top hat
const dyeSpot=(slot,key)=>slot+'.'+key;
function keepDyes(p){for(const slot of Object.keys(dyeable)){const key=p.outfit[slot];if(!dyeable[slot][key])continue;const d=p.outfit.dyes[slot];if(d)p.dyeOf[dyeSpot(slot,key)]=d.slice();else delete p.dyeOf[dyeSpot(slot,key)]}}
function wearDye(p,slot){if(!dyeable[slot])return;const d=p.dyeOf[dyeSpot(slot,p.outfit[slot])];if(d)p.outfit.dyes[slot]=d.slice();else delete p.outfit.dyes[slot]}
function readDyeOf(raw,p){
  p.dyeOf={};if(raw&&typeof raw==='object')for(const slot of Object.keys(dyeable))for(const key of Object.keys(dyeable[slot])){
    const d=raw[dyeSpot(slot,key)];if(!Array.isArray(d))continue;const col=okDye(d[0])?d[0]:'',pat=dyePatterns.some(i=>i.key===d[1])&&p.unlocks.includes('dye.'+d[1])?d[1]:'';if(col||pat)p.dyeOf[dyeSpot(slot,key)]=[col,pat]
  }
  keepDyes(p)
}
function readDyes(raw,p){
  p.outfit.dyes={};if(!raw||typeof raw!=='object')return;
  for(const slot of Object.keys(dyeable)){
    const d=raw[slot];if(!Array.isArray(d))continue;
    const col=okDye(d[0])?d[0]:'',pat=dyePatterns.some(i=>i.key===d[1])&&p.unlocks.includes('dye.'+d[1])?d[1]:'';
    if(col||pat)p.outfit.dyes[slot]=[col,pat]
  }
}
// Four different patterns at once is a cry for help.
function clashing(o){const on=new Set();for(const [slot,d] of Object.entries(o.dyes||{}))if(d[1]&&dyeBase(slot,o))on.add(d[1]);return on.size>=4}



;
// ../survival/outfit.js

const complexions={
  duck:['#ffda31','#e3a21f','#fff489'],
  sun:['#ffc797','#e88f5f','#ffe2ba'],porcelain:['#ffe1bc','#db9d86','#fff4cf'],
  honey:['#dc8e52','#aa5034','#ffbb75'],umber:['#a5603b','#72322b','#d7804a'],
  espresso:['#744437','#462029','#ae6b4e'],ghoul:['#9acc57','#5a893e','#dff58b'],
  burnt:['#ff7a62','#d9402f','#ffc0a8'],grape:['#a56be0','#6a34a8','#dcb8ff'],alien:['#3fd0c0','#1f8f8c','#a8fff0'],frostbite:['#9fd4f5','#5a8fd0','#eafaff'],
  radio:['#b6f52e','#5fae12','#f4ffb0'],marble:['#e9e8ee','#a9aab8','#ffffff'],molten:['#3a2f36','#1f191e','#ff8a3a'],carrot:['#ffc532','#c47a12','#fff3a8'],cosmic:['#2b2a78','#17154a','#a98cff']
};
const hairColors={brown:['#63342a','#a65b34'],black:['#252334','#4f4c6c'],gold:['#e5932b','#ffea61'],ginger:['#c4551f','#ff9a4a'],silver:['#97a1b3','#f8fbff'],pink:['#d62e79','#ff83c4']};
const clothes={
  coat:['#489ed6','#255685','#86e2fb'],hood:['#984bc8','#5c3193','#e8adff'],
  tee:['#f6e8ca','#b5333d','#fff'],vest:['#778343','#475136','#bbcc72'],
  suit:['#32394c','#191e2f','#78829a'],netball:['#7d3fc4','#54258c','#b98af0']
};
// A plain T-shirt, in a colour each.
const plainTop={james:['#8db4d8','#5d86ad','#c9e1f5'],lottie:['#e59bb1','#b46a85','#ffd2de']};
const clothOf=o=>o.top==='plain'?plainTop[o.survivor]||plainTop.james:clothes[o.top];
// Some things sit on top of the hair instead of covering it.
const showsHair=o=>['none','cat','dave','pillow'].includes(o.hat);
const lottie=o=>o.survivor==='lottie';
// Their own dark brown each, and their own eyes. Every other shade is shared.
const ownHair={james:['#3a2721','#6f4a3a'],lottie:['#3d2823','#74503f']},eyeColors={james:'#52adac',lottie:'#93743a'};
const hairTone=o=>o.hair==='brown'?ownHair[o.survivor]||ownHair.james:hairColors[o.hair];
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
  line(d,INK,10);line(d,tone[0],5.2);line(d,tone[1],1.8);
  if(bead){rect(x-5.4,y-8,10.8,8,'#ffc233',INK,2,2);line('M'+(x-3)+' '+(y-5.4)+'H'+(x+2),'#fff0a8',1.4)}
}
function hairBehind(o,time){
  const tone=hairTone(o),[base,light]=tone,her=lottie(o),bare=showsHair(o);
  if(o.style==='knot'&&bare){
    const [x,y,r]=her?[-9,-47,13]:[-20,-41,11];
    dot(x,y,r,base,INK,3.4);line('M'+(x-r*.5)+' '+(y+2)+'Q'+(x-2)+' '+(y-r*.8)+' '+(x+r*.45)+' '+(y-2)+'M'+(x-3)+' '+(y+r*.45)+'Q'+(x+3)+' '+y+' '+(x+r*.6)+' '+(y+4),light,2.2)
  }
  // Her far side falls behind the cheek
  if(her&&o.style==='own')local(26,-10,1,Math.sin(time*2.6+1)*.025,()=>{path('M-8 -6Q4 -2 4 12Q6 24 3 34Q4 42 5 46Q-2 50 -8 46Q-11 22 -9 4Z',base,INK,3);line('M-1 8Q1 20 -1 32',light,2)});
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
        for(const [i,x] of (her?[-31,-22,-13,-4,5]:[-29,-21,-13,-5,3]).entries()){
          const y=L-[13,3,0,1,5][i];
          dread('M'+(-6+i*3)+' '+(-9+i*2)+'Q'+(x-3)+' '+(y*.3)+' '+x+' '+y,tone,x,y,i%2===1)
        }
        break
      }
      case 'own':
        if(!her)break;
        path('M8 -14Q-7 -14 -9 4Q-13 20 -9 34Q-12 46 -8 55Q-1 60 8 56Q14 38 13 2Z',base,INK,3.4);
        line('M-3 6Q-6 22 -3 34Q-5 44 -2 51',light,2.2)
    }
  });
}
// Falls over Lottie's ear, so it goes on after it.
function hairInFront(o,time){
  if(!lottie(o))return;
  const tone=hairTone(o),[base,light]=tone;
  local(-17,-12,1,Math.sin(time*2.6+.6)*.03,()=>{
    // No outline along the top, so it joins the rest of her hair
    if(o.style==='own'){
      flat('M-9 -3Q3 -8 9 0Q7 12 8 24Q9 36 5 46Q5 54 9 59Q1 64 -6 60Q-10 48 -7 38Q-11 24 -10 10Z',base);
      line('M9 0Q7 12 8 24Q9 36 5 46Q5 54 9 59Q1 64 -6 60Q-10 48 -7 38Q-11 24 -10 13',INK,2.9);
      line('M-3 5Q-6 22 -2 36Q-4 48 0 56',light,2.1)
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
  const [base,light]=hairTone(o),her=lottie(o);
  if(o.style==='mohawk'){
    // Shaved close
    c.save();c.globalAlpha*=.5;flat('M-22 9Q-28 0 -26 -14L-18 -24L-1 -24Q-9 -16 -9 -4L-14 5Z',base);c.restore();return
  }
  if(her){
    if(showsHair(o))return;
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
  const [base,light]=hairTone(o),her=lottie(o);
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
        path('M14 -33Q9 -53 24 -58Q41 -60 44 -45Q45 -31 32 -27Q22 -25 14 -33Z',base,INK,3);line('M21 -37Q21 -49 30 -51',light,2.4);dot(21,-35,5,'#ffe02e',INK,1.8);
        top('M-28 10Q-37 -4 -31 -20Q-25 -38 -6 -41L-4 -47L5 -42L14 -46L17 -38L27 -37L27 -28L34 -21L28 -17L22 -21L15 -11L8 -20L-3 -8Q-8 -4 -12 12L-20 8Z','M-24 -17Q-18 -31 -3 -34M6 -34L18 -29M-22 -6L-20 4')
      }else{
        // The far bunch peeks over the top of his head
        path('M12 -33Q8 -50 21 -54Q36 -56 38 -43Q39 -31 28 -28Q20 -26 12 -33Z',base,INK,3);line('M19 -36Q19 -46 27 -48',light,2.2);dot(17,-33,4.8,'#ffe02e',INK,1.8);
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
      top(her?'M-28 10Q-37 -6 -31 -22Q-20 -42 5 -40Q29 -38 31 -13Q30 -8 27.5 -13Q21 -25 9 -26Q0 -12 -9 -9Q-9 4 -13 14L-20 8Z':'M-28 0Q-37 -12 -30 -26Q-18 -41 4 -40Q27 -38 31 -13Q23 -24 9 -25Q-3 -20 -8 -11L-10 -3L-19 -4Z','M7 -33Q-14 -34 -24 -14M12 -33Q23 -30 27 -21M-1 -25Q-12 -23 -19 -10',2.6);
      if(o.style==='knot')local(her?-9:-18,her?-37:-34,1,her?-.15:-.5,()=>rect(-8,-3,16,6,'#f15365',INK,2.2,2.5));
      return;
    case 'bob':
      if(her)break;
      // Curtains, parted in the middle
      top('M-28 3Q-40 -14 -29 -29Q-17 -44 9 -38Q31 -42 35 -18Q37 -8 33 1Q28 -3 26 -12Q20 -24 11 -32Q6 -14 -6 -7Q-11 -4 -12 5L-20 1Z','M5 -34Q-15 -34 -25 -13M1 -26Q-10 -23 -16 -8M16 -34Q27 -30 30 -13');return;
  }
  // Parted in the middle
  if(her){
    path('M-26 11Q-34 -8 -28 -22Q-18 -37 5 -37L11 -35L16 -36Q32 -32 33 -9Q34 -1 32 5Q29 2 30 -5Q27 -18 11 -28Q3 -14 -8 -8Q-13 -3 -13 9L-20 9Z',base,INK,3.3);
    line('M3 -31Q-13 -30 -21 -13M6 -26Q-4 -16 -15 -11M17 -30Q26 -25 28 -14',light,2.2);line('M11 -34L11 -28',INK,2)
  }
  else top('M-28 0Q-37 -13 -30 -25L-25 -33L-17 -35L-12 -39L-3 -38L3 -41L11 -38L19 -37L23 -32L29 -28L31 -12L27 -19L22 -18L18 -22L13 -17L8 -21L2 -18L-3 -20L-8 -12L-10 -3L-19 -4Z','M-25 -19Q-20 -28 -11 -31M-3 -32L5 -34M13 -32L21 -28M-13 -22L-5 -26M6 -27L14 -27',2.6)
}
function survivorHair(o){
  if(o.style==='bald')return;
  hairSides(o);if(showsHair(o))hairOnTop(o)
}
// What makes a costlier skin worth having. Kept to the forehead, temple and cheek, where neither hair nor beard hides it.
function skinMarks(o,time){
  const beat=Math.sin(time*2.2);
  switch(o.skin){
    case 'burnt':
      // Fell asleep in goggles
      path('M-16 -5Q-8 -11 8 -11H27Q30 -4 28 6Q14 13 -2 11L-16 1Z','#ffd3bb',null);dot(28,7,3.6,'#e8342a');break;
    case 'grape':for(const [x,y,s] of [[-9,-12,4.6],[-1,-17,3],[-11,8,3.6],[21,-15,3.4]]){dot(x,y,s,'#7a3dbb');dot(x-s*.3,y-s*.35,s*.3,'#d9b0ff')}break;
    case 'alien':oval(-15,8,3.6,4.6,'#c4ff5a');line('M-9 -10Q-4 -16 2 -15M-7 -4Q-5 -8 -2 -9','#0c6f74',3);line('M-10 13Q-5 17 0 16','#0c6f74',2.8);dot(18,-16,2.6,'#0c6f74');dot(24,-13,1.8,'#0c6f74');break;
    case 'frostbite':
      path('M-12 -20Q8 -28 27 -16L24 -11L20 -15L15 -10L10 -15L5 -11L0 -16L-5 -11L-9 -15Z','#f4fdff',null);dot(28.4,7,3.6,'#3f74cf');
      for(const [x,y,s] of [[-9,11,1],[-4,17,.7]])local(x,y,s,.3,()=>path('M0 -7L4 0L0 7L-4 0Z','#ffffff','#5a9fe0',1.6));break;
    case 'radio':for(let i=0;i<3;i++){const k=(time*.4+i/3)%1;c.save();c.globalAlpha=1-k;dot(-20+i*7+Math.sin(k*9+i)*3,14-k*46,3.4-k*1.6,'#eaff8a','#5fae12',1.6);c.restore()}dot(-9,-12,3,'#eaff8a');dot(-4,-17,2,'#eaff8a');break;
    case 'marble':
      line('M-24 -12Q-10 -14 -4 -20M-13 -14Q-8 -4 -11 6Q-8 14 -2 20M18 -24Q20 -16 28 -14','#8d8ea4',3.4);line('M-22 -11Q-10 -12 -3 -19M-12 -13Q-7 -4 -10 6','#fff',1.1);
      line('M-13 -14L-6 -9L-8 -3','#5d5f78',2.2);line('M4 -24L8 -18L15 -17L19 -12','#e6ab3a',2.6);line('M4 -24L8 -18L15 -17','#fff0b8',1);path('M20 -23L27 -17L22 -15L18 -19Z','#6f7086',INK,1.6);break;
    case 'ghoul':line('M-13 -21Q-8 -10 -12 2','#33471f',3);for(const [x,y] of [[-11.6,-16],[-10,-9],[-11,-2]])line('M'+(x-4.5)+' '+(y-1)+'L'+(x+4.5)+' '+(y+1),'#26361a',2.2);break;
    case 'molten':
      for(const [col,w] of [['#d9421c',4.8],['#ff9a3a',2.6],['#ffe9a0',1]])line('M-14 -8L-7 -12L-3 -17L6 -16L11 -21M-7 -12L-9 -4L-6 3M6 -16L12 -13L20 -15L26 -12',col,w);
      c.save();c.globalAlpha=.35+.25*beat;glow(2,-14,20,'#ff7a2c88');c.restore();break;
    case 'cosmic':{
      flat('M-24 -6Q-8 -24 14 -24Q26 -21 28 -14Q10 -18 -4 -8Q-14 0 -22 8Z','#8f4fd8');flat('M-20 -5Q-6 -18 14 -20Q4 -15 -6 -7Q-14 -1 -20 3Z','#e58ae8');
      for(const [x,y,s,q] of [[-9,-12,6,0],[21,-18,5,2],[-9,13,4.4,4]])flat2(x,y,s*(.75+.35*Math.sin(time*3+q)),'#fffbe0');
      const x=-40+(time*26)%130;if(x<34){c.save();c.beginPath();c.ellipse(1,0,27,26,0,0,TAU);c.clip();c.globalAlpha=.4;flat('M'+x+' -30H'+(x+8)+'L'+(x-8)+' 30H'+(x-16)+'Z','#fff');c.restore()}
    }
  }
}
const headwear=(o,skin)=>withDye(o,'hat',()=>hatArt(o,skin));
function hatArt(o,skin){
  switch(o.hat){
    case 'beanie':
      // Knitted, folded at the front, and nothing on top
      path('M-27 -8Q-31 -40 0 -43Q31 -41 29 -10Z','#5b74a8',INK,4);path('M-22 -14Q-24 -36 -2 -39Q-15 -31 -13 -13Z','#7f97c9',null);for(const x of [-8,3,14])line('M'+x+' -39Q'+(x*1.15)+' -28 '+(x*1.2)+' -17','#43588a',2);
      path('M-30 -7Q-31 -17 -26 -18Q0 -23 27 -19Q32 -18 31 -8Q0 -14 -30 -7Z','#6d86ba',INK,3.6);for(let x=-21;x<27;x+=8)line('M'+x+' -16.5L'+(x+.6)+' -10.5','#43588a',2);break;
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
    case 'nightcap':
      path('M-31 -10Q-33 -34 -8 -40Q14 -45 27 -26Q46 -30 54 -8Q56 4 47 8Q44 -8 30 -10Q10 -22 -31 -10Z','#5b6fd0',INK,4);
      flat('M-28 -15Q-28 -32 -8 -36Q-19 -27 -18 -15Z','#8fa2f4');for(const [x,y,r] of [[-14,-27,3.6],[4,-34,3],[16,-22,3.4],[37,-18,3]])star(x,y,r*1.5,'#ffe27a',null);
      path('M-33 -11Q0 -23 31 -13L30 -4Q0 -13 -31 -2Z','#f4f1ff',INK,2.8);dot(48,11,7,'#f4f1ff',INK,2.8);dot(46,9,2,'#fff');break;
    case 'chef':
      path('M-27 -17Q-31 -30 -29 -36Q-47 -39 -42 -54Q-37 -65 -22 -61Q-13 -74 3 -69Q18 -75 27 -62Q42 -62 42 -49Q41 -38 28 -36L27 -17Z','#f7f9fc',INK,4);
      flat('M-25 -20L-26 -37Q-41 -41 -37 -52Q-33 -59 -22 -55Q-28 -42 -14 -36L-15 -20Z','#ffffff');for(const x of [-8,5,17])line('M'+x+' -36Q'+(x+2)+' -46 '+(x-1)+' -53','#bcc7d8',2.6);
      path('M-30 -21Q0 -29 30 -21L29 -8Q0 -16 -29 -7Z','#e3e9f2',INK,3.2);break;
    case 'hard':
      path('M-30 -13Q-32 -42 0 -44Q31 -43 31 -14L30 -9Q0 -17 -30 -8Z','#ffc42e',INK,4);flat('M-26 -16Q-26 -35 -9 -39Q-17 -28 -17 -16Z','#ffe58a');path('M-6 -45Q3 -49 11 -44L12 -14Q3 -16 -5 -14Z','#ffab1f',INK,2.8);
      path('M-33 -13Q0 -22 40 -13Q43 -8 38 -7Q0 -15 -32 -5Z','#ffd257',INK,3.2);break;
    case 'pillow':
      c.translate(0,-9);
      path('M-46 -51Q-36 -48 -24 -51Q0 -58 24 -51Q36 -48 46 -52Q43 -42 46 -29Q44 -17 47 -7Q36 -11 26 -10Q0 -17 -25 -9Q-36 -10 -46 -5Q-43 -17 -46 -29Q-43 -41 -46 -51Z','#f7f4ff',INK,4);line('M-40 -46Q-34 -44 -23 -47Q0 -53 23 -47Q34 -44 40 -47','#8fb6f0',2.6);flat('M-38 -30Q-30 -37 -8 -39Q-28 -30 -30 -19Q-37 -20 -38 -30Z','#fff');
      line('M-26 -28Q-14 -25 -6 -28M8 -28Q18 -25 28 -29M0 -36Q3 -31 0 -28M0 -26Q-2 -20 1 -17','#b9c4ee',2.4);dot(1,-27,2.8,'#8fb6f0',INK,1.4);line('M-29 -13Q-28 8 -19 22M27 -14Q31 4 25 18','#7d8bd8',3.4);break;
    case 'dave':
      local(4,{mohawk:-45,bald:-20}[o.style]??-30,1.12,.09,()=>{c.scale(1.06,.94);palArt.rock()});break;
    case 'crown':
      path('M-31 -8L-38 -42L-22 -30L-15 -54L-1 -34L14 -55L20 -31L36 -44L30 -10Q0 -20 -31 -8Z','#ffcc41',INK,4);
      flat('M-29 -14L-33 -35L-22 -25L-16 -44L-8 -31L-20 -17Z','#fff3a8');flat('M20 -16L25 -34L32 -37L28 -13Z','#d98a1f');
      path('M-32 -11Q0 -23 31 -13L30 -4Q0 -13 -30 -2Z','#d9304c',INK,2.8);line('M-28 -8Q0 -18 28 -9','#ff7d92',2);
      dot(-15,-54,4,'#ff5b7f',INK,2.4);dot(14,-55,4,'#4fd6ff',INK,2.4);dot(-38,-42,3.6,'#8dff6a',INK,2.2);dot(36,-44,3.6,'#8dff6a',INK,2.2);
      path('M-4 -26L1 -32L6 -26L1 -20Z','#4fd6ff',INK,2);break;
    case 'cat':
      // A headband and two proper ears. The far one twitches.
      for(const [x,a,s] of [[13,.3+Math.max(0,Math.sin(dyeClock()*1.3)-.93)*4,.95],[-15,-.26,1.1]])local(x,o.style==='bald'?-30:-37,s,a,()=>{path('M-15 6L-6 -19Q-3 -23 1 -19L16 5Z','#594974',INK,3.8);path('M-8 3L-3 -11L8 3Z','#ff98bd',null);line('M-12 3L-5 -15','#8874ad',2.2);path('M-4 4L0 -4L4 5Z','#fff0f6',null)});
      path('M-20 -5Q-22 -31 -6 -42L0 -42Q-14 -29 -14 -7Z','#43355c',INK,2.8);break;
  }
}
function glasses(o){
  if(o.eyes!=='none'){
    if(!['pixel','glow'].includes(o.eyes)&&!(o.eyes==='specs'&&lottie(o)))line('M-15 2L6 -1M12 0H23',INK,o.eyes==='goggles'?6:3);
    switch(o.eyes){
      case 'mono':
        dot(8,0,12,'#79869e',INK,2.5);dot(8,0,8,'#a3163e',INK,2);dot(9,0,5,'#ff372c');dot(10,-1,2.7,'#ffe9b2');break;
      case 'star':
        star(8,0,14,'#ffe02e');star(25,-1,10,'#ffcf39');dot(8,0,4,'#cb2871');dot(25,-1,3,'#cb2871');break;
      case 'specs':
        // Hers are thin, round and silver
        if(lottie(o)){
          for(const [x,y,w,h] of [[7.4,2.4,11.8,10.7],[24.8,1.7,7,9.4]]){oval(x,y,w,h,'#e8f4ff1c','#46536b',1.9);oval(x,y,w,h,'#ffffff00','#c6d1df',1.1)}
          line('M-15 2L-4.5 .5','#46536b',1.9);line('M-15 2L-4.5 .5','#c6d1df',1.1);line('M0 7L4 0','#ffffff90',1.6);break
        }
        if(o.dyes?.eyes){dot(7,0,10,'#92caff46',INK,5.4);oval(25,-1,7,9,'#92caff44',INK,5.4);dot(7,0,10,null,'#c6d1df',2.6);oval(25,-1,7,9,null,'#c6d1df',2.6)}else{dot(7,0,10.4,'#92caff22',INK,2);oval(25,-1,7,9.2,'#92caff22',INK,2);line('M-3.4 -3Q0 -11 9 -10.4M18.6 -4Q21 -11 28 -9',INK,3.2)}line('M1 -2L4 -6','#ffffffc0',1.6);break;
      case 'sun':
        path('M-5 -6L33 -7L30 4Q20 13 18 -1H15Q14 13 0 7Z','#1d283d',INK,2.7);
        flat('M1 4L7 -5H11L4 5ZM22 3L26 -5H29L24 3Z','#81a6c5');break;
      case 'pixel':
        rect(-20,-11,56,5,'#0b0f18');for(const [x,w] of [[-4,20],[18,16]]){rect(x,-7,w,16,'#0b0f18');rect(x+4,9,w-8,4,'#0b0f18');rect(x+3,-4,4,4,'#fff');rect(x+7,-4,4,4,'#fff');rect(x+7,0,4,4,'#fff');rect(x+3,-4,4,4,'#9fe8ff')}break;
      case 'police':
        line('M-20 -3H-6',INK,5);for(const [x,w] of [[-9,25],[18,20]]){path('M'+x+' -13L'+(x+w)+' -15L'+(x+w-2)+' 9Q'+(x+w/2)+' 15 '+(x+2)+' 9Z','#e0359a',INK,3.2);flat('M'+(x+4)+' -9L'+(x+w-4)+' -10L'+(x+w-5)+' 5Q'+(x+w/2)+' 9 '+(x+5)+' 5Z','#2a1840');seg(x+7,3,x+w-9,-7,'#ff9ad8',2.6)}
        {const calm=typeof settings==='object'&&settings.calm,on=calm||Math.sin(dyeClock()*5)>0;rect(-8,-19,44,5,'#d7dee8',INK,2.2,1.5);for(const [x,col,lit,up] of [[-6,'#a3202c','#ff4d55',on],[16,'#1f43a8','#4f93ff',calm||!on]]){if(up)glow(x+9,-22,15,lit+'99');path('M'+x+' -19V-23Q'+x+' -28 '+(x+5)+' -28H'+(x+13)+'Q'+(x+18)+' -28 '+(x+18)+' -23V-19Z',up?lit:col,INK,2.4);if(up)line('M'+(x+5)+' -25H'+(x+11),'#fff',1.8)}}break;
      case 'glow':
        for(const [x,r] of [[8,9],[24,6.5]]){oval(x,1,r+1.5,r*1.2+1.5,'#0e6f78',INK,2.4);oval(x,1,r,r*1.2,'#5ff5e6');oval(x,1,r*.66,r*.82,'#d8fffa');dot(x,1,r*.34,'#fff')}{const k=.75+.25*Math.sin(dyeClock()*3);for(const [x,y,l,w] of [[12,1,58,17],[27,1,40,12]]){const G=c.createLinearGradient(x,0,x+l,0);G.addColorStop(0,'#a9fff6b0');G.addColorStop(1,'#a9fff600');c.save();c.globalAlpha*=k;flat('M'+x+' '+(y-4)+'L'+(x+l)+' '+(y-w)+'V'+(y+w)+'L'+x+' '+(y+4)+'Z',G);c.restore()}line('M4 -14V-19M22 -11V-15','#8ffff2',2.2)}break;
      case 'goggles':
        for(const [x,w] of [[-5,22],[18,15]]){
          rect(x,-10,w,19,'#37ebda',INK,2.6,7);rect(x+3,-7,w-6,13,'#2b89c8bb','#176584',1.6,5);
          seg(x+5,0,x+10,-6,'#e7ffff',2.1)
        }
    }
  }
}
function expression(o,aim){
  const iris=eyeColors[o.survivor]||eyeColors.james,sleepy=o.face==='sleep',panic=o.face==='panic',wink=o.face==='wink';
  // Behind her own frames, or the rims of her eyes would look like a second pair
  const fine=lottie(o)&&o.eyes==='specs',rim=fine?1.3:2.5;
  oval(8,1.2,lottie(o)?8:8.2,lottie(o)?9.2:10,'#fff8db',INK,rim);
  oval(11,2+aim*3.2,panic?2.5:4.6,panic?3:6.7,INK);if(!panic){oval(11.3,2.2+aim*3.2,3.1,5.1,iris);oval(11.8,2.2+aim*3.2,1.8,3.2,INK)}dot(12,aim*3.2,1.45,'#fff');
  if(!wink){
    oval(23,.4,5,lottie(o)?7.8:8.4,'#fff3d2',INK,Math.min(rim,2.3));oval(25,1+aim*2.6,panic?1.6:3,panic?2:5.5,INK);if(!panic){oval(25.3,1.2+aim*2.6,1.9,4,iris);oval(25.6,1.2+aim*2.6,1.1,2.4,INK)}
  }else line('M27 -4L20 0L28 2',INK,2.6);
  const her=lottie(o),full=!her&&o.beard==='none';
  if(her&&!sleepy){
    line('M-1 -2Q4 -11 15 -6'+(wink?'':'M19 -5Q23 -10 28 -4'),INK,2.8);
    line('M0 -3L-5 -6'+(wink?'':'M27 -5L30.5 -8'),INK,2.2);
    if(!panic)dot(9.5,5+aim*3,1.1,'#fff');
  }
  if(sleepy)path('M0 2Q0 -15 15 -6L16 2ZM18 1Q22 -14 28 -5V1Z',complexions[o.skin][1],INK,2);
  if(o.face==='focus'&&!wink){const lid=complexions[o.skin][1];path('M-.4 0Q0 -10 9 -9L16 -4L16.4 -1Z',lid,INK,1.8);path('M18 -1L18.4 -5L28 -7L28 -2Z',lid,INK,1.6)}
  line(o.face==='focus'?'M-3 -13L15 -4M19 -4L29 -11':o.face==='grit'?'M-3 -15L15 -5M18 -5L29 -14':o.face==='smile'?'M-2 -17Q6 -23 14 -16M19 -8L28 -8':panic?'M-1 -11L11 -17M20 -16L28 -11':her?'M-2 -12Q5 -19 14 -14M20 -14Q24 -17 28 -13':'M-1 -11Q6 -14 14 -11M19 -11L27 -11.5',her?ownHair.lottie[0]:INK,her?3.4:o.face==='grit'?4.6:3.9);
  if(her){oval(-1,15,5.4,3,'#ff6a6a42');line('M18 9Q21 12 18 12.5',complexions[o.skin][1],1.9)}else if(full){
    const [shade,shine]=o.style==='bald'?ownHair.james:hairTone(o);
    path('M-14 -6L-9 -5Q-10 5 -5 14Q0 18 5 14Q9 10.5 15 12.5Q20 10.5 25 13L27.5 11Q28.5 22 20 29Q10 33.5 0 30Q-13 23 -15 9Z',shade,INK,2.6);
    line('M-10 9Q-8 17 -3 22M3 26L8 28M16 27L20 24',shine,1.8)
  }else line('M-1 11L3 13M-3 14L1 16',complexions[o.skin][1],1.9);
  const mouth=()=>{
  if(panic)oval(15,18,5,5.5,'#71283a',INK,2.3);
  else if(o.face==='grit'){
    path('M2 14Q14 11 26 13L25 23Q13 25 4 22Z','#fff6cb',INK,2.6);
    line('M9.6 13V23M17.6 12.6V23.4',INK,2)
  }else if(o.face==='smile')path('M5 17Q15 18 26 10Q24 26 12 23Q7 22 5 17Z','#fffce3',INK,2.4);
  else if(wink)path('M6 12Q14 16 23 13Q17 30 6 12Z','#fffce3',INK,2.2);
  else if(her){path('M7 16Q15 18.5 23.5 15Q19 24 12 22Q8.5 20 7 16Z','#fffaf0',INK,2);line('M10 23.5Q14 26 19 23','#d9707a',2.2)}
  else if(full)path('M9 18Q15 15 22 17.5Q16 22.5 9 18Z','#d47e6c',INK,1.7);
  else line('M12 17Q17 14 22 16',INK,2.4)
  };mouth();
  withDye(o,'eyes',()=>glasses(o));
  if(o.beard==='tache')path('M15 14Q7 9 3 15L-3 14Q2 25 15 17Q22 23 31 15Q25 17 22 13Q18 11 15 14Z','#502834',INK,2.2);
  if(o.beard==='whiskers'){
    path('M14 14Q6 8 2 15Q-4 20 -8 11Q-8 31 14 19Q34 29 36 11Q31 19 26 15Q21 10 14 14Z','#cadde8',INK,2.5);
    line('M1 18L8 15M20 15L26 18','#fff',2)
  }
  if(o.beard==='goatee')path('M6 22L15 24L22 21L18 32L14 29L10 32Z','#60332b',INK,2.2);
  if(o.beard==='beard'){
    const [bush,sheen]=o.style==='bald'?['#9a472a','#f08d45']:hairTone(o);path('M-9 4L1 16L8 13Q22 9 25 16L28 12L26 30L21 27L11 39L7 34L-3 36L-13 15Z',bush,INK,3);
    // The mouth keeps a gap of its own, or every expression is the same expression
    if(o.face==='calm'||o.face==='sleep'||o.face==='focus')path('M8 18Q15 15 22 17.5Q16 23 8 18Z','#d47e6c',INK,1.9);else mouth();line('M-5 19L1 28M5 27L11 32',sheen,2)
  }
}
function torso(o,cloth,skin,bob){
  const [light,dark,trim]=cloth;
  if(o.top==='hood'){
    path('M-3 '+(-40+bob)+'Q-34 '+(-38+bob)+' -36 '+(-60+bob)+'Q-36 '+(-80+bob)+' -14 '+(-80+bob)+'L2 '+(-60+bob)+'Z',light,INK,3.4);path('M-6 '+(-46+bob)+'Q-27 '+(-46+bob)+' -28 '+(-60+bob)+'Q-27 '+(-72+bob)+' -13 '+(-72+bob)+'Z',dark,INK,2.4)
  }
  const her=lottie(o);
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
      rect(0,-56,12,4,'#f5ce41',INK,1);path('M-17 -55L-7 -62L-2 -57L-12 -46Z',light,INK,2.4);path('M12 -61L21 -56L19 -47L11 -54Z',light,INK,2.4);break;
    case 'tee':
      for(let y=-54;y<=-38;y+=8)rect(-8,y,25,4,dark);break;
    case 'bare':
      // Lottie wears a sports top here
      if(her){
        for(const d of ['M-10 -50L-6 -60','M11 -51L10 -61'])line(d,INK,6.4);for(const d of ['M-10 -50L-6 -60','M11 -51L10 -61'])line(d,'#ef4f86',2.8);
        path('M-14 -52Q-4 -46 5 -48Q12 -50 18 -53Q20 -46 16 -40L-12 -39Q-12 -46 -14 -52Z','#ef4f86',INK,2.8);line('M-10 -42L14 -43','#ffb0cc',2.4);break
      }
      line('M0 -50Q5 -46 9 -49Q12 -46 16 -50M9 -49V-53',skin[1],2);break;
    case 'suit':
      path('M-7 -59L8 -34L18 -58Z','#fffdf2',INK,1.8);
      path('M-5 -61L-14 -52L-7 -48L-11 -45L6 -34ZM16 -60L23 -52L19 -48L22 -45L10 -34Z','#a3aed0',INK,2);line('M-9 -52L-3 -56','#e6ebfa',1.8);for(const y of [-49,-43])dot(9,y,1.5,INK);flat('M-13 -44L-7 -46L-9 -39Z','#e8334e');break;
    case 'coat':
      // Collar, buttons and a skirt that comes down past the belt
      path('M-5 -60L-12 -51L1 -45L7 -53L14 -45L21 -51L16 -59L7 -55Z',dark,INK,2.6);line('M7 -52V-38',INK,2);for(const y of [-47,-41])dot(11,y,1.7,'#ffd257',INK,1.2);break;
    case 'netball':{
      // Sleeveless, trimmed in white, with the position on a bib and the number small underneath
      const x=her?2:2.5;for(const d of her?['M-14.5 -52Q-7 -47 -9 -39','M16 -55Q12 -48 15 -40']:['M-16 -53Q-9 -47 -11 -38','M18 -55.500Q13.5 -48 16 -40'])line(d,'#fff',3.2);
      line(her?'M-7 -57Q3 -50 12 -58':'M-8 -58.500Q3 -51 14 -59.5','#fff',3.2);
      rect(x-7.6,-55.5,16.4,18,'#ffffff',INK,1.9,2.5);flat('M'+(x-6.6)+' -41V-39.5Q'+(x-6.6)+' -38.500 '+(x-5.5)+' -38.500H'+(x+6.8)+'Q'+(x+7.8)+' -38.500 '+(x+7.8)+' -39.5V-41Z','#d9d9e6');for(const u of [x-5,x+6.2])dot(u,-55.6,1.5,'#d9d9e6',INK,1.1);label('C',x+.6,-49.6,12,'#2a1748',null);label(String(o.bib||23),x+.6,-42,7.6,'#2a1748',null);break
    }
    case 'plain':line('M-4 -57Q5 -50 14 -57',dark,2.6);break;
    default:line('M8 -50L9 -38',trim,2);
  }
  // The belt comes with the jeans. Everything else has a waistband of its own colour
  const waist=her?'M-16 -36L16 -38L17 -28L-15 -26Z':'M-19 -36L17 -38L17 -28L-17 -26Z';
  if(o.legs==='jeans'||!pants[o.legs]){path(waist,o.top==='suit'?INK:'#644439',INK,3);rect(6,-36,9,7,'#ffc14c',INK,1.6,1)}
  else{const was=dyeing;dyeing=null;if(o.legs!=='skirt')withDye(o,'legs',()=>{path(waist,pants[o.legs][0],INK,3);line(her?'M-13 -31.5L14 -33.5':'M-15 -31.5L14 -33.5',pants[o.legs][1],1.8)});
    if(o.legs==='skirt')withDye(o,'legs',()=>{
      // Short, pleated, and swings a little
      const [light,dark]=pants.skirt,L=her?-16:-19,R=17,was2=dyeing;path('M'+L+' -34L'+R+' -36L'+(R+6)+' -19.5Q'+(R-1)+' -15.5 '+(R-6)+' -18Q'+(R-12)+' -15 '+(R-17)+' -17Q'+(L+10)+' -14 '+(L+4)+' -16.5Q'+(L-2)+' -14.5 '+(L-6)+' -18.5Z',light,INK,3);
      for(const k of [.2,.42,.64,.85]){const a=L+(R-L)*k,b=L-6+(R-L+12)*k;flat('M'+a+' -31L'+(b-3.3)+' -17.5L'+(b+1.3)+' -17.5Z',dark)}
      line('M'+(L-4)+' -20.5Q'+(L+12)+' -17.8 '+(R+4)+' -21.5','#fff',1.9);dyeing=null;label(String(o.bib||23),R-3.4,-25.6,9.6,'#fff',INK,2.4);dyeing=was2;const band=her?'M-16 -36L16 -38L16.5 -32.5L-16 -30.5Z':'M-19 -36L17 -38L17.5 -32.5L-19 -30.5Z';path(band,light,INK,2.6)});
    if(o.legs==='sweats'||o.legs==='shorts')line('M9 -33L7 -27M11 -33L12.5 -27','#fff',1.9);dyeing=was}
  if(o.top==='coat'){
    // A proper jacket hem: it hugs the hips and stops there, so the legs still show
    const [L,R]=her?[-17,17]:[-20,18];
    path('M'+L+' -37L'+(L-.4)+' -24Q-10 -20.5 2 -23.5L3 -33L5 -23.5Q12 -22 '+(R+.4)+' -25L'+(R-1)+' -38Q0 -33 '+L+' -37Z',light,INK,3);
    flat('M'+(L+1.6)+' -34.5L'+(L+.8)+' -25Q-14 -23 -9.5 -22.8L-9 -33.8Z',dark);for(const x of [L+3,R-11]){rect(x,-34,8.4,8.6,light,INK,1.9,1);line('M'+x+' -31.4H'+(x+8.4),INK,1.6)}line('M3 -34L4 -24',INK,2);dot(8.5,-33.5,1.7,'#ffd257',INK,1.2)
  }
  if(o.top==='vest')for(const x of [her?-16:-19,7]){rect(x,-31,11,11,dark,INK,2.4,2);rect(x,-31,11,4.4,light,INK,1.8,1)}
  if(o.top==='suit'){const L=her?-18:-20;path('M'+(L+1)+' -36L'+(L-7)+' -9L'+(L-1)+' -13L'+(L+3)+' -6L-3 -29Z',dark,INK,2.8);line('M'+(L+1)+' -30L'+(L-3)+' -15','#8f9bc4',1.8);path('M17 -36L18 -23L11 -21L6 -30Z',light,INK,2.6)}
}
function neckwear(kind,bob){
  local(6,-55+bob,1,0,()=>{
    if(kind==='tie'){
      path('M-11 -6L0 1L-6 7ZM12 -7L2 1L8 6Z','#fffdf2',INK,1.8);local(1,2,1,-.09+Math.sin(dyeClock()*2.2)*.05,()=>{path('M-3 3L4 3L9 17L2 25L-6 17Z','#ec3456',INK,2.2);path('M-5 -5H6L4 4H-3Z','#ff6d86',INK,2.2);line('M-3 12L5 9M-3 18L6 14','#ffc0cb',2)})
    }else if(kind==='badge'){
      line('M-7 -5L0 8L8 -5',INK,3.6);line('M-7 -5L0 8L8 -5','#4f8fd0',1.8);local(0,18,1,.12,()=>{rect(-8.5,-10,17,21,'#fffaf0',INK,2.1,2);rect(-8.5,-10,17,5,'#e2342f',INK,1.8,1)});rect(-5,14,11,7,'#b9d3ea',INK,1.2);dot(.5,17.6,2.4,'#ffd83a',INK,1);line('M-4 24.500H5','#8a97ab',1.6)
    }else if(kind==='bow'){
      path('M1 2L-13 -5L-13 12L1 6L15 13L15 -6Z','#f72656',INK,2.4);line('M-10 0L-5 2M-10 7L-5 5M12 -1L7 2M12 8L7 5','#ff8fa8',1.7);rect(-3,-1.4,8,9.4,'#fff',INK,2,2)
    }else if(kind==='ammo'){
      local(-3,10,1,-.61,()=>{
        rect(-27,-5,52,11,'#483733',INK,2.1,2);
        for(let x=-23;x<=20;x+=6){
          rect(x,-7,4,13,'#ffbb3e',INK,1.5,1);rect(x,-4,4,3,'#fff78c')
        }
      })
    }else if(kind==='tags'){
      line('M-13 -4Q-6 9 4 11Q10 6 11 -4',INK,4);line('M-13 -4Q-6 9 4 11Q10 6 11 -4','#e8eef6',1.8);
      local(9,20,1,-.34,()=>{rect(-5,-6,10,15,'#7b93b0',INK,2.4,3);line('M-2 0H2','#c5d3e2',1.4)});local(-1,14,1,.2,()=>{rect(-5.5,-6,11,15,'#dfeaf2',INK,2.2,3);line('M-2.5 -1H2.5M-2.5 2.5H2.5','#7d93ab',1.4)})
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
  }else if(kind==='buddy'){
    local(-4,-4,1,-rotation+.06*Math.sin((game.mode==='fight'&&!overlay?game.time:0)*3),()=>{
      path('M-10 13L-9 -1Q-2 -5 7 -1L9 13Z','#a267ac',INK,2.6);path('M7 2L17 -1L18 4L8 8Z','#9ed659',INK,2.2);path('M-9 3L-18 9L-15 13L-7 9Z','#639842',INK,2.2);
      path('M-13 -9Q-14 -25 1 -25Q16 -25 15 -10Q15 1 1 2Q-13 1 -13 -9Z','#9ed659',INK,2.8);flat('M-10 -13Q-9 -22 1 -22Q-6 -18 -7 -11Z','#c6ec77');
      path('M-16 2L-11 6L-6 2L-1 6L5 2L10 6L16 2L14 18H-14Z','#8b4fa8',INK,2.6);line('M-12 9H12','#c79ae0',1.6);for(const x of [-9,8])path('M'+(x-4)+' 6V0Q'+x+' -4 '+(x+4)+' 0V6L'+(x+1.4)+' 3L'+(x-1.4)+' 6Z','#9ed659',INK,1.8);
      dot(-3,-12,4.4,'#fff7c0',INK,1.8);dot(8,-12,5,'#fff7c0',INK,1.8);dot(-2,-12,1.7,INK);dot(9,-12,1.8,INK);
      path('M-3 -4Q3 -7 10 -4Q7 0 2 0Q-2 0 -3 -4Z','#3c2431',INK,1.4);rect(0,-5.4,2.6,2.6,'#fff2b7');line('M0 -25L-2 -30M3 -25L5 -29',INK,2)
    })
  }else if(kind==='flame'){
    local(-1,0,1,-rotation,()=>{
      glow(-4,-4,27,'#59efffa6');
      const f=dyeClock(),q=Math.sin(f*7)*3;path('M6 9Q-16 15 -15 -5L'+(-14-q*.5)+' -17L-10 -9Q-11 -19 '+(-4+q)+' '+(-30-q)+'Q-4 -18 2 -16L'+(5+q*.6)+' '+(-23+q)+'Q17 1 6 9Z','#794ee5',INK,2.5);for(let i=0;i<2;i++){const k=(f*.7+i*.5)%1;c.save();c.globalAlpha=1-k;dot(-5+i*7+Math.sin(k*8)*3,-28-k*22,2.6*(1-k*.5),'#4bf9ff',INK,1.2);c.restore()}
      flat('M-6 7Q-12 2 -9 -5L-5 -2L-3 -16Q9 -3 5 5Z','#4bf9ff');
      dot(-2,2,4,'#fffce7')
    })
  }

  if(kind==='float'){
    rect(-10,-10,19,22,'#ff8122',INK,2.8,6);rect(-7,-9,6,20,'#ffcc25',null,0,3);
    line('M-6 -6L-6 -1M3 -6L5 -4','#fff3a6',2.5)
  }else if(kind==='armor'){
    // Three heavy plates, and a spike or two for the look of it
    for(const [x,y,s] of [[-12,-14,.9],[2,-18,1.05],[13,-12,.8]])local(x,y,s,x*.03,()=>path('M-4 4L0 -10L4 4Z','#dfe7f0',INK,2.4));
    path('M-19 9Q-21 -12 0 -15Q19 -13 18 8Q9 13 0 13Q-11 13 -19 9Z','#51627b',INK,3.4);path('M-15 0Q-12 -11 0 -12Q12 -11 14 -1Q0 -6 -15 0Z','#8ea3bd',null);
    line('M-18 3Q0 -4 17 2',INK,2.4);line('M-14 -6Q-8 -11 0 -11','#dbe7f2',2.2);for(const x of [-13,13])dot(x,6,2,'#ffb433',INK,1.4);star(0,6,5,'#ffb433')
  }else if(kind==='captain'){
    rect(-8,-9,16,20,'#fae245',INK,2.4,2);line('M4.5 -3Q-4 -8 -4.5 1Q-4 9 4.5 5',INK,3.4)
  }
}
const pants={jeans:['#485e81','#324667'],shorts:['#f34859','#be3744'],sweats:['#9097ad','#545c6f'],army:['#77864b','#4b583b'],smart:['#34354a','#25263b'],disco:['#f75ed9','#a0309e'],skirt:['#7d3fc4','#54258c']};
function survivorLeg(x,phase,back,o,skin){
  const col=pants[o.legs][+back],short=o.legs==='shorts'||o.legs==='skirt';
  local(x,-26,1,0,()=>{
    c.scale(-1,1);
    const foot=phase*8,lift=-Math.max(0,phase)*4,k=foot*.6-2,h=10+lift;
    withDye(o,'legs',()=>{
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(k,h);c.lineTo(foot,19+lift);paint(null,i?(short?skin[+back]:col):INK,i?10:16)
    }
    if(o.legs==='shorts'){path('M-9 -4H9L'+(k+10)+' '+(h-1)+'H'+(k-10)+'Z',col,INK,2.8);line('M-7.5 '+(h*.16)+'H'+(k*.4+8),'#ffd444',3);line('M'+(k*.8-8)+' '+(h*.6)+'H'+(k*.8+8.5),'#fff4d0',3)}
    if(o.legs==='army'){seg(1,1,k-2,h-5,'#474c30',5);seg(k*.8+3,h,k*.8-2,h+4,'#b2bf73',4.5);const px=k*.7+3,py=h-6;rect(px,py,11,12,col,INK,2.6,2);rect(px,py,11,4.6,'#b2bf73',INK,1.8,1)}
    if(o.legs==='sweats'){
      // Baggy down to the ankle, then not
      path('M-9 -2H9Q'+(k+14)+' '+(h*.6)+' '+(foot+9)+' '+(15+lift)+'H'+(foot-9)+'Q'+(k-13)+' '+(h*.7)+' -9 -2Z',col,INK,2.8);line('M6 0Q'+(k+10)+' '+(h*.6)+' '+(foot+5)+' '+(14+lift),'#ff6a5a',3.4);rect(foot-7,14+lift,14,5,pants.sweats[1],INK,2.2,2)}
    if(o.legs==='smart'){path('M-8 -2H8L'+(foot+9)+' '+(19+lift)+'H'+(foot-9)+'Z',col,INK,2.8);seg(-1,1,foot-2,17+lift,'#7a7c9c',2.2);seg(5,3,foot+5,16+lift,'#4d4f6e',1.8)}
    if(o.legs==='disco'){const y=19+lift;path('M'+(k-6)+' '+(h-3)+'L'+(foot-17)+' '+(y+4)+'Q'+foot+' '+(y+9)+' '+(foot+17)+' '+(y+4)+'L'+(k+7)+' '+(h-3)+'Z',col,INK,2.8);star((k+foot)/2,h+5,7.5,'#fff78e');const t=dyeClock();for(const [i,[x,Y,s]] of [[k-1,h-9,3.4],[foot-10,y+1,3.2],[foot+9,y+1,3.2],[1,-1,2.6]].entries()){c.save();c.globalAlpha=.55+.45*Math.sin(t*5+i*1.9+back*2);star(x,Y,s,i%2?'#8ffff2':'#fff78e',null);c.restore()}}
    });
    local(foot,19+lift,1,.08*phase,()=>{
      const shoe=o.shoes;withDye(o,'shoes',()=>{
      if(shoe==='heels'){
        path('M-14 6L-10 3L-4 2L3 -4L7 -3L6 7L3 7L2 1L-4 7H-14Z','#ff3158',INK,2.2);return
      }
      const color={white:back?'#c3ccd6':'#f1f4f7',boots:back?'#493a37':'#79513a',wellies:'#f9c22e',smart:'#292633',kicks:'#e53039',skates:'#49d4e4'}[shoe];
      if(shoe==='wellies'){rect(-7,-17,15,20,color,INK,2.8,2.5);rect(-8,-18,17,5,'#ffe07a',INK,2.2,2);line('M-3 -10V-1','#fff0a8',2.4)}
      const y=shoe==='skates'?-4:0;
      local(0,y,1,0,()=>{
        if(shoe==='boots'){path('M-7 -12H7V7H-14Q-16 -2 -7 -2Z',color,INK,3.2);rect(-16,5,24,5,'#2b2230',INK,2.4,1.5);rect(-8,-14,16,5,'#c98f5a',INK,2.4,2);for(const y of [-6,-2])line('M-6 '+y+'L-1 '+(y+2),'#ffd9a0',2);return}
        if(shoe==='kicks'){path('M-7 -15H7V7H-14Q-16 -3 -8 -3Z',color,INK,3.2);rect(-15,4.5,23,4.6,'#fff',INK,2.2,2);path('M-7 -15H7V-10H-7Z','#fff',INK,2);dot(1,-5,3.6,'#fff',INK,1.6);line('M-9 0L-4 -2M-8 -4L-4 -6','#fff',2);return}
        if(shoe==='smart'){path('M-6 -4Q-14 -1 -21 5L-20 7H-3L-1 5H2V9H8V-4Z',color,INK,2.8);line('M-15 3L-6 -1','#b9b6cc',2.4);return}
        path('M-7 -2Q-15 -2 -14 5L-13 7H7L6 -3L0 -4Z',color,INK,3.2);if(shoe==='wellies')rect(-15,5,23,4.6,'#39404f',INK,2,1.5);
        line('M-11 4H5',shoe==='boots'?'#a58060':shoe==='smart'?'#695553':shoe==='white'?'#a9b5c2':'#fff4bb',2);
        line('M-10 0L-5 -1',shoe==='boots'?'#ce9763':'#fffbdb',1.8);
        if(shoe==='skates')for(const n of [-9,3])dot(n,9.5,3.5,'#ff5684',INK,1.8);
        if(shoe==='kicks')line('M-2 1L3 -1','#fff',2)
      })
      })
    });
    withDye(o,'knees',()=>{
    if(o.knees==='tape'){for(const [y,a,w] of [[-6,.3,17],[0,-.22,18],[6,.24,16]])local(k*(1-y*.05),h+y,1,a,()=>{rect(-w/2,-2.7,w,5.4,'#c3ccd7',INK,2,1);line('M'+(-w/2+3)+' -1H'+(w/2-4),'#eef3f8',1.3)});path('M'+(k+6)+' '+(h+4)+'L'+(k+15)+' '+(h+7+Math.sin(dyeClock()*4)*1.5)+'L'+(k+13)+' '+(h+11)+'L'+(k+6)+' '+(h+9)+'Z','#c3ccd7',INK,1.9)}
    else if(o.knees!=='none'){
      const riot=o.knees==='riot',col=o.knees==='neon'?'#79ff5c':riot?'#768495':'#887150';
      if(riot){
        // Knee plate, then a second one all the way down the shin
        local((k+foot)/2,h+6,1,Math.atan2(k-foot,12)*.6,()=>{line('M-7 -1H8M-6 5H7',INK,4.4);path('M-9 -6H8L6 9H-6Z','#93a3b8',INK,2.6);line('M-5 -3L-3.5 6','#e6eef7',2)});
        path('M'+(k-9)+' '+(h-7)+'Q'+k+' '+(h-11)+' '+(k+8)+' '+(h-7)+'V'+(h+1)+'Q'+k+' '+(h+6)+' '+(k-9)+' '+(h+1)+'Z','#c6d1de',INK,2.6);line('M'+(k-5)+' '+(h-5)+'H'+(k+2),'#fff',2);return
      }
      if(o.knees==='neon'){glow(k-1,h-1,15,'#79ff5c99');path('M'+(k-9)+' '+(h-1)+'L'+(k-5)+' '+(h-8)+'H'+(k+4)+'L'+(k+8)+' '+(h-1)+'L'+(k+4)+' '+(h+6)+'H'+(k-5)+'Z',col,INK,2.6);flat('M'+(k-5)+' '+(h-1)+'L'+(k-3)+' '+(h-4.5)+'H'+(k+2)+'L'+(k+4)+' '+(h-1)+'L'+(k+2)+' '+(h+2.5)+'H'+(k-3)+'Z','#fbfff2');return}
      rect(k-7,h-6,14,11,col,INK,2.5,4);seg(k-3,h-3,k+3,h-3,'#ffefbf',1.7)
    }
    })
  })
}
function paintDetail(gun,finish){
  const tip=gun.length-19,end=gun.id<3?tip-4:tip-13;
  if(finishExtras[finish.key])return finishExtras[finish.key](gun,end,liveStage(finish.key));
  if(liveSkins[finish.key])return liveSkins[finish.key](gun,end,liveStage(finish.key));
  const light=finish.palette[1];
  if(finish.key==='headhunter'){
    // Little skulls along the barrel, with eyes that smoulder
    const glowing=game.mode==='fight'&&!overlay?.6+.4*Math.sin(game.time*5):1;
    if(gun.id===8){
      // The Minigun spins too fast for that, so it gets one big one and a tally
      local(-3,-4,1.5,0,()=>{path('M-7 -1Q-8 -9 0 -9Q8 -9 7 -1L4.4 2V6H-4.4V2Z','#f3ead2','#171b27',1.6);line('M-1.4 3V6M1.4 3V6','#171b27',1);c.save();c.globalAlpha*=glowing;dot(-3,-2.4,2,'#ff3b30');dot(3,-2.4,2,'#ff3b30');c.restore()});
      line('M-18 8V12M-15 8V12M-12 8V12M-20 11L-10 9','#f3ead2',1.5);return
    }
    if(gun.id===14||gun.id===12){const big=gun.id===14;local(big?-17:1,big?-1:-1,big?1.3:.86,0,()=>{path('M-7 -1Q-8 -9 0 -9Q8 -9 7 -1L4.4 2V6H-4.4V2Z',big?'#f3ead2':'#0d2b2a','#171b27',big?1.6:.8);c.save();c.globalAlpha*=glowing;dot(-3,-2.4,2,'#ff3b30');dot(3,-2.4,2,'#ff3b30');c.restore()});if(!big)return}
    if(gun.id!==14)for(let x=gun.id<3?1:12;x+10<=end+(gun.id<3?3:0);x+=13){
      path('M'+x+' -5Q'+(x+5)+' -9 '+(x+9)+' -4Q'+(x+10)+' 0 '+(x+7)+' 1L'+(x+7)+' 4L'+(x+2)+' 4L'+(x+2)+' 1Q'+(x-1)+' 0 '+x+' -5Z','#f3ead2','#171b27',1.4);
      c.save();c.globalAlpha*=glowing;dot(x+3,-1.6,1.5,'#ff3b30');dot(x+6.6,-1.6,1.5,'#ff3b30');c.restore()
    }
    seg(end-1,-4,end-1,5,light,2.4);
    return
  }
  for(let x=15;x<end;x+=10)seg(x+3,-4,x-2,3,light,3)
}



;
// bridge.js
'use strict';
// The only door between Night Shift and Survival. Claude owns this file; ask for anything you need added.
// It READS Survival's save. Nothing in here, and nothing in Night Shift, may ever write to it.
const NS=(()=>{
  const SURVIVAL='corpsecontrol.career.v1',SAVE='corpsecontrol.nightshift.v1';
  const read=()=>{try{const raw=localStorage.getItem(SURVIVAL);return readProfile(raw?JSON.parse(raw):{})}catch{return readProfile({})}};
  const look=()=>{career=read();career.outfit={...career.outfit};return career.outfit};
  return {
    // What the player is wearing in Survival, their name, and the skin chosen for each of the 23 guns
    look,name:()=>career.name||'',paint:()=>[...career.paint],
    owns:(slot,key)=>career.unlocks.includes(slot+'.'+key),
    catalog,guns,kinds,settings,
    // Night Shift's own save. Returns false if the browser is full or private, so always keep playing without it.
    load(){try{return JSON.parse(localStorage.getItem(SAVE))}catch{return null}},
    save(data){try{const text=JSON.stringify(data);if(text.length>400000)return false;localStorage.setItem(SAVE,text);return true}catch{return false}},
    // A gun ready to draw or hold: NS.gun(5,{mods:'all',paint:'diamond'})
    gun(id,{mods=[],paint='stock'}={}){return {...buildGun(id,mods==='all'?optionsFor(id).map(m=>m.key):mods),paint}},
    // Drawing. (x,y) is always the feet. scale 1 is a survivor about 115 units tall.
    canvas(el,w,h){screenCtx=setup(el,w,h,Math.min(2,devicePixelRatio||1));return screenCtx},
    survivor(x,y,{scale=1.4,gun=NS.gun(0),aim=[x+600,y-70],step=0,walk=0,kick=0,reload=0,time=0,outfit=career.outfit}={}){
      player(Object.create(game,{outfit:{value:outfit},scale:{value:scale},time:{value:time},reload:{value:reload},kick:{value:kick},daze:{value:0},gun:{value:gun},portrait:{value:false},player:{value:{x,y,step,walk}},aim:{value:{x:aim[0],y:aim[1]}},mode:{value:'ready'}}))
    },
    // type is an index into NS.kinds. phase goes up as it walks; about 6.28 is one full step.
    zombie(type,x,y,{scale=1.2,phase=0,hp=1,look=type%4,biting=0,flash=0,time=0}={}){
      const z=Object.assign(game.makeZombie(3,type,x),{look,phase,flash});z.x=x;z.hp=Math.max(.001,z.hpMax*hp);if(biting){z.biting=true;z.swing=biting}
      zombie(Object.create(game,{scale:{value:scale},time:{value:time},mode:{value:'fight'},foot:{value:()=>y}}),z)
    }
  }
})();
game=new Run(()=>{});NS.look();game.applyProfile({unlocks:[],outfit:career.outfit,paint:career.paint});


;
// shift.js
'use strict';
(()=>{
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
const types=['Runners','Columns','Crowds','Boss','Clusters'];
const formation=n=>n%10===0?3:[0,1,2,4][(n-1)%4];
const matched=(o,n)=>o.w===formation(n);
function stats(k=d.kit,n=stageNo()){
 const rate=val(k[3]),shield=Math.round((val(k[1])+val(k[2]))*10)/10,dps=Math.round(val(k[0])*(1+rate/100)*(1+.018*Math.min(100,level()-1))*(k[0].r===4?1.25:1));
 const factor=matched(k[0],n)?(k[0].r===4?1.85:1.5):1;
 return {dps,rate,shield,factor,power:Math.round(dps*(1+shield/100)*factor)}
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
function advance(end){
 if(stale||!d.started||end<=d.at)return;
 let startAt=d.at,time=d.at,limit=Math.min(end,time+43200000),away=end-time>60000;
 quiet=away;
 const before=[money(),d.scrap,experience(),d.total,d.drops,d.cleared];
 while(time<limit){
 const n=stageNo(),p=stats().power*(d.boost>time?1.6:1);
 if(!d.farm&&p<goal(n)&&d.cleared>0&&!d.progress&&!d.step){d.farm=d.cleared;note('Farming • Improve gear to push on');dirty=true;continue}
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
function close(){modal.close();if(run)held=false}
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
 let s=document.createElement('small');s.textContent=(o.lock?'Lock · ':'')+'Lv '+o.l+(o.u?' +'+o.u:'')+(val(o)>val(d.kit[o.s])?' +':'');b.append(s);b.title=tier[o.r]+' '+slots[o.s]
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
function inventory(){
 let act=open('Inventory','<div class="row"><select id="filter"><option value="-1">All gear</option>'+slots.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select><span>'+d.bag.length+' / 80</span></div><p>Newest first. At capacity, the lowest rarity unlocked item with the weakest stat becomes scrap. Keep safe protects a find.</p><div id="bag" class="cards"></div>',true);
 el('filter').value=filter;el('filter').onchange=e=>{filter=+e.target.value;inventory()};
 let items=d.bag.filter(o=>filter<0||filter===o.s);items.forEach(o=>card(el('bag'),o,true));if(!items.length)txt('bag','No finds yet.');
 if(d.rare)act('Auto-scrap common · '+(d.auto?'On':'Off'),()=>{change(()=>d.auto=!d.auto);inventory()});
 else act('Auto-scrap unlocks at Rare',()=>{}).disabled=true;
 act('Done',close,'green')
}
function detail(o,bag=false){
 let eq=d.kit[o.s]===o,k=[...d.kit];k[o.s]=o;
 let [coins,parts]=cost(o),w=weapons[o.w],v=val(o),a=stats().power,b=stats(k).power;
 const act=open(name(o),'<div class="hero info" id="hero"><div><small style="color:'+tones[o.r]+'">'+tier[o.r]+' '+slots[o.s]+' • Lv '+o.l+' +'+o.u+'</small><strong>'+v+[' damage / sec','% armour','% armour','% firing speed'][o.s]+'</strong><br>Quality bonus +'+o.b+'%</div></div><p>'+(o.s?o.s===3?'Faster firing in both modes.':'Armour improves shift power and protects the test wall.':w[5]+' Best against '+types[o.w].toLowerCase()+'.')+'</p>'+(o.r===4?'<p style="color:#ffd471">GDS • '+(o.s?trait[o.s]:w[7])+'</p>':'')+'<div class="info">'+(eq?'Equipped':'Replacing '+name(d.kit[o.s])+' · '+val(d.kit[o.s])+' to '+v)+'<br>Shift power <b>'+a+(eq?'':' to '+b)+'</b></div><p>Wallet · $'+fmt(d.coins)+' / '+fmt(d.scrap)+' scrap<br>'+(o.u===10?'Fully upgraded':'Upgrade to '+val({...o,u:o.u+1})+' for $'+coins+' and '+parts+' scrap')+'</p>');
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
 let n=Math.min(100,d.cleared+1),a=open('Graveyard • '+d.cleared+' / 100','<p>Push to advance automatically. When a stage needs more power, you farm the last clear until you choose Push again.</p><div class="info">'+types[formation(n)]+' • Best with '+weapons[formation(n)][0]+'<br>Push power <b>'+stats(d.kit,n).power+'</b> · Stage '+n+' needs <b>'+goal(n)+'</b></div>'+(d.cleared?'<label>Farm a cleared stage <select id="farm">'+Array.from({length:d.cleared},(_,j)=>'<option>'+ (d.cleared-j)+'</option>').join('')+'</select></label>':'')+'<p>Farm a cleared stage without losing your push progress. First clears guarantee a drop. First boss clears guarantee Rare or better.</p>');
 if(d.farm)el('farm').value=d.farm;
 const select=v=>{change(()=>{if(v===d.farm)return;
 if(!d.farm&&v)d.parked={step:d.step,progress:d.progress};
 d.farm=v;
 d.progress=v?0:d.parked?.progress||0;
 d.step=v?0:d.parked?.step||0;
 if(!v)delete d.parked});close()};
 if(d.cleared)a('Farm',()=>select(+el('farm').value));
 if(d.cleared<100)a('Push • '+n,()=>select(0),'green').disabled=stats(d.kit,n).power*(d.boost>now()?1.6:1)<goal(n);
}
function guide(){
 let a=open('The Night Shift','<small>Geoffrey Defence Systems • Induction</small><p>“You’re on until morning. We haven’t decided which one.”</p><p><b>1. Each kill pays cash and XP.</b> Reach 60 XP for level 2 and 240 total for level 3. Each of your first 100 level-ups adds 1.8% of base damage. Your shift keeps running for up to 12 hours away.</p><p><b>2. Finish patrols for scrap.</b> Clear a new stage for gear. Tap equipped gear to spend cash and scrap on upgrades. Higher-level finds give more scrap when dismantled.</p><p><b>3. Stuck farming?</b> Match your weapon to the next formation or use Better gear. Open Stages and choose Push when your power is high enough.</p><p><b>4. Testing Grounds.</b> Try your kit while the shift keeps earning. Your Survival save stays separate.</p>');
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
 const n=stageNo(),s=stats(),l=level(),t=now();
 if(dirty){
 const best=stats(suggestion(),target()).power,current=stats(d.kit,target()).power;
 el('best').hidden=best<=current;txt('best','Better gear • '+current+' to '+best);
 txt('cert','Stamps '+d.cert.length+'/5');
 txt('match',types[formation(n)]+' · '+(s.factor>1?'Matched! +'+Math.round((s.factor-1)*100)+'% power':'Try '+weapons[formation(n)][0]+' for +50%')+' · '+(d.farm?'Farm':'Stage')+' '+n);
 
 txt('lv','LV '+l);txt('scrap',fmt(d.scrap));el('money').title='Shift cash';el('scrap').title='Scrap';
 
 txt('weapon',name(d.kit[0]));txt('rating',s.power+' power');
 el('stats').innerHTML='<div>Damage / sec<b>'+s.dps+'</b></div><div>Armour<b>+'+s.shield+'%</b></div><div>Fire rate<b>+'+s.rate+'%</b></div>';
 txt('place','Graveyard • '+String(n).padStart(2,'0'));txt('status',(d.farm?'Farming':n%10?'On shift':'Boss shift')+' · Patrol '+(d.step+1)+'/'+packs(n));
 for(let id of ['kit','finds']){let p=el(id);p.replaceChildren();for(let j=0;j<4;j++)card(p,id==='kit'?d.kit[j]:d.bag[j])}
 txt('all','Inventory ('+d.bag.length+')');dirty=false
 }
 if(lastPaid!==d.total||el('money').textContent!==decimal(money())){
   lastPaid=d.total;
   txt('money',decimal(money()));
   txt('next',decimal(l*l*6000-experience())+' XP to Lv '+(l+1));
   txt('tally',fmt(d.total)+(d.total===1?' kill':' kills'));
   txt('rank','Lv '+l);
   el('bar').style.width=el('xp').style.width=(experience()/6000-(l-1)**2)/(2*l-1)*100+'%';
 }
 el('progress').style.width=(d.step+d.progress)/packs(n)*100+'%';
 txt('kills',Math.floor(d.progress*count(n)+1e-9)+' / '+count(n)+' kills  ·  '+duration(eta(n,s.power*(t<d.boost?1.6:1))*(1-(d.step+d.progress)/packs(n)))+(d.boost>t?' boosted':' left'));
 if(t-lastMessage>4300)txt('log',d.farm?d.cleared===100?'Graveyard complete • Farming 100':stats(d.kit,d.cleared+1).power>=goal(d.cleared+1)?'Ready! Open Stages to push':'Push power '+stats(d.kit,d.cleared+1).power+' / '+goal(d.cleared+1):d.drops?'Shift total  ·  '+fmt(d.total)+' kills   /   '+d.drops+' finds':'First patrol • Guaranteed drop');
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
const walks=new Map();
function march(z,phase){
 const frame=Math.floor(phase*16/(2*Math.PI))%16,key=z.k*16+frame;
 let sprite=walks.get(key);
 if(!sprite){
   const old=c;
   sprite=document.createElement('canvas');
   try{
     c=setup(sprite,220,280,.95);
     NS.zombie(z.k,110,250,{scale:1.42,phase:frame*Math.PI/8});
   }finally{c=old}
   walks.set(key,sprite)
 }
 c.drawImage(sprite,z.x-110,z.y-250,220,280)
}
function idle(t){
 backdrop(424,t);
 const n=stageNo(),part=d.progress*count(n),j=Math.floor(part),p=part-j,o=d.kit[0],gun=tool(o),a=accents[o.w],f=t*Math.min(7,weapons[o.w][2])%1,scale=1.42;
 let aim=[630,239],zs=[];
 for(let i=0;i<5;i++){
 let b=n%10===0&&d.step===packs(n)-1&&i+j===count(n)-1,k=b?boss(n):[0,1,2,0,3,1,4,0,5,1][(i+j+n-1)%10],x=582+(i-p)*([168,148,98,161,112][formation(n)]),y=320+Math.sin((i+j)*4)*(formation(n)===1?9:41);
 if(formation(n)===0&&!b)k=1;if(b)x+=75;
 if(i===0)aim=[x,y-(b?118:82)];
 zs.push({x,y,k,b,i})
 }
 for(let i=0;i<3;i++)local(421,249+i*52,1.47,0,()=>{bag(0,6,.03,1.15,i);bag(0,-11,-.04,1.12,(i+1)%3)});
 const hot=d.boost>now();
 lastVictim=zs[0];
 falling=falling.filter(z=>t-z.t<.85);
 for(const z of falling){
   const r=Math.max(0,t-z.t)/.43;
   if(r>=1)continue;
   c.save();c.globalAlpha=1-r*r;c.translate(z.x+22*r,z.y+9*r);c.rotate(1.53*r);
   NS.zombie(z.k,0,0,{time:t,scale:z.b?1.18:scale,phase:0,hp:1,flash:0});
   c.restore()
 }
 oval(245,337,69,13,'#12203a88',hot?'#ffcd51':'#76e4da',3);
 NS.survivor(245,333,{scale:1.63,time:t,gun,aim,kick:.09*(1-f)});
 palSprite(outfit.pal==='none'?'ceo':outfit.pal,142,350,1.2,t);
 for(let z of zs.sort((a,b)=>a.y-b.y))if(z.i&&!z.b&&z.k<5)march(z,t*5+z.i+j);else NS.zombie(z.k,z.x,z.y,{time:t,scale:z.b?1.18:scale,phase:t*5+z.i+j,hp:z.i?1:1-p,flash:!z.i&&f<.12?.06:0});
 let ang=Math.atan2(aim[1]-247,aim[0]-245);
 flashLine(245+gun.length*1.63*Math.cos(ang),247+gun.length*1.63*Math.sin(ang),...aim,a,1-3*f);
 const leg=o.r===4;
 const endX=aim[0],endY=aim[1];
 if(o.w===0){
   if(leg||p>.62){rect(endX-23,endY-9,46,13,'#ffda63',INK,3,4);seg(endX-21,endY,endX-21,endY+11,INK,4);seg(endX+21,endY,endX+21,endY+11,INK,4)}
 }else if(o.w===1){
   for(let i=1;i<=(leg?2:1);i++){
    const z=zs.find(z=>z.i===i),v=zs.find(z=>z.i===i-1);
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
 if(settings.numbers==='on')label(String(Math.round(stats().dps/weapons[o.w][2]*(hot?1.6:1))),aim[0]+14,aim[1]-85-18*f,26,'#ffe570',INK,5);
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
 this.round=1;this.delay=.3;this.sent=0;this.left=this.w[3];this.ult=0;this.traces=[];this.mode='fight';this.player.x=228;this.lost=false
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
 let i=this.item.w,l=this.item.r===4,rate=this.w[2],power=this.time<this.ult?1.65:1;
 this.shots++;this.kick=.115;this.cool=1/(rate*(1+this.s.rate/100));if(!--this.left)this.reload=1.3;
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
 let dmg=this.s.dps/(1+this.s.rate/100)/rate*power/(i===2?5:1)/(l?1.45:1);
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
 if(k==='r'&&!run.reload&&run.left<run.w[3])run.reload=1.3;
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
el('earn').onclick=guide;soundIcon();scene();
if(!d.started){d.started=true;d.progress=0;d.at=now();note('First patrol • Guaranteed drop')}
advance(now());update();save();if(report)showReport();
setInterval(()=>{if(!document.hidden)checkpoint()},4000);
requestAnimationFrame(frame)
})();


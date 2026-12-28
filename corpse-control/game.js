'use strict';
// ---------- engine.js ----------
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

// ---------- endless.js ----------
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

// ---------- finale.js ----------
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

// ---------- scenery.js ----------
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

// ---------- places.js ----------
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

// ---------- looks.js ----------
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

// ---------- pals.js ----------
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

// ---------- silly.js ----------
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

// ---------- armoury.js ----------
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

// ---------- pets.js ----------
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

// ---------- walls.js ----------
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

// ---------- sentry.js ----------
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

// ---------- finishes.js ----------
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

// ---------- rides.js ----------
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

// ---------- trouble.js ----------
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

// ---------- suits.js ----------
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

// ---------- trade.js ----------
// Random events, and the gentleman in the coat.
// ---------- Drawing the events ----------
let shadow=null;const strays=[];let screamer=null;
// Eyes, a torch, and not much else. Drawn small and stretched, which is quick and gives soft edges for free.
function nightfall(g){
  const W=g.W,H=g.H,S=g.scale,k=.25,p=g.player,prev=c;
  if(!shadow)shadow=document.createElement('canvas');
  const w=Math.ceil(W*k),h=Math.ceil(H*k);if(shadow.width!==w||shadow.height!==h){shadow.width=w;shadow.height=h}
  const q=shadow.getContext('2d');q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.clearRect(0,0,w,h);q.fillStyle='rgba(5,8,24,.8)';q.fillRect(0,0,w,h);
  q.setTransform(k,0,0,k,0,0);q.globalCompositeOperation='destination-out';
  const hole=(x,y,r,a=1)=>{const f=q.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba(0,0,0,'+a+')');f.addColorStop(.55,'rgba(0,0,0,'+a*.75+')');f.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=f;q.fillRect(x-r,y-r,r*2,r*2)};
  const b=g.barrel(0),flick=Math.sin(g.time*31)*Math.sin(g.time*2.3)>.93?.55:1;
  for(const [half,a] of [[.3,.45],[.23,.5],[.16,.6]]){
    const far=W*1.1,f=q.createRadialGradient(b.mx,b.my,0,b.mx,b.my,far);f.addColorStop(0,'rgba(0,0,0,'+a*flick+')');f.addColorStop(.7,'rgba(0,0,0,'+a*.8*flick+')');f.addColorStop(1,'rgba(0,0,0,0)');
    q.fillStyle=f;q.beginPath();q.moveTo(b.mx-Math.cos(b.angle)*30*S,b.my-Math.sin(b.angle)*30*S);q.arc(b.mx,b.my,far,b.angle-half,b.angle+half);q.closePath();q.fill()
  }
  hole(p.x,p.y-45*S,190*S,.9);
  for(let i=0;i<LANES;i++)hole(g.line,g.foot(i)-20*S,95*S,.45);
  for(const m of g.marks)hole(m.x,m.y,105*S);
  for(const o of g.globs)hole(o.x,o.y,70*S);
  for(const z of g.enemies)if(z.dig?.s==='mound'||z.burning>0||z.x<g.line)hole(z.x,g.foot(z.lane)-40*S,110*S);
  for(const f of g.fires)hole(f.x,f.y,240*S);
  finLamps(g,hole);
  if(flares.length)hole(b.mx,b.my,170*S,.6);
  c.drawImage(shadow,0,0,W,H);
  for(const z of g.enemies){
    if(z.hp<=0||z.x>W+20||z.dig)continue;
    const {hx,hy,s}=g.pose(z),red=z.k.boss||z.parcel?'#ff5a4a':'#fff27a';
    for(const dx of [-13,3]){glow(hx+dx*s,hy+2*s,15*s,red+'70');oval(hx+dx*s,hy+2*s,4.6*s,5.4*s,red);dot(hx+(dx-1)*s,hy+2*s,1.9*s,'#3a1c10')}
  }
  c=prev
}
// He is only passing through.
function lurker(g){
  if(g.event!=='dark'||g.wave%2)return;
  const x=g.W*.83,y=g.top+22*g.scale;palSprite('duck',x,y,g.scale*.8,0,0,-1)
}
function lurkerEyes(g){
  if(g.event!=='dark'||g.wave%2||Math.sin(g.time*.9)>.985)return;
  const x=g.W*.83,y=g.top+22*g.scale,S=g.scale*.8;for(const dx of [-24,-17])dot(x+dx*S,y-44*S,2.6*S,'#fff27a')
}
function crateArt(x,y,s,o={}){
  local(x,y,s,o.tilt||0,()=>{
    if(o.chute){line('M-24 -50L-50 -112M24 -50L50 -112M-8 -50L-16 -108M8 -50L16 -108',INK,2.4);path('M-60 -108Q-54 -160 0 -164Q54 -160 60 -108Q45 -119 30 -108Q15 -119 0 -108Q-15 -119 -30 -108Q-45 -119 -60 -108Z','#f2ead8',INK,3.6);flat('M-30 -108Q-26 -150 0 -164Q26 -150 30 -108Q15 -119 0 -108Q-15 -119 -30 -108Z','#ff7a4a')}
    rect(-29,-52,58,52,'#c9924f',INK,3.8,3);flat('M-26 -49H26V-41H-26Z','#e8b978');line('M-27 -34H27M-27 -17H27','#8f5f2d',2.4);rect(-29,-52,9,52,'#a87338',INK,2.4,2);rect(20,-52,9,52,'#a87338',INK,2.4,2);
    if(!o.plain){dot(0,-26,17,'#fff7e6',INK,2.4);dot(0,-26,11.5,'#e8432e');dot(0,-26,6,'#fff7e6');dot(0,-26,2.8,'#e8432e')}
    else{rect(-14,-37,28,20,'#fff7e6',INK,2,1.5);line('M-9 -31H9M-9 -26H6M-9 -21H3','#6b7a90',1.8)}
  })
}
// A hard hat that sits on a duckling's head
function littleHat(){local(0,-6.5,1,-.06,()=>{path('M5 -31Q5 -46 19 -46Q33 -45 33 -29Z','#ff8a1f',INK,2.4);path('M16 -45.5L15 -31M23 -45.5L25 -30',null,'#c9600c',1.8);path('M2 -30Q19 -37 38 -28L37 -25Q19 -32 3 -27Z','#ffab4a',INK,2.2)})}
function tinyBuilder(x,y,s,t){
  local(x,y,s,0,()=>{duckling(0,0,1.7);path('M-13 -16Q-3 -20 8 -15L7 -4Q-4 0 -14 -6Z','#ff8a1f',INK,2.2);line('M-9 -17L-8 -3M2 -17L2 -3','#f6ff7a',2.6);littleHat();
    local(20,-3,1,1.05+Math.sin(t*13)*.45,()=>{line('M0 0L10 -13',INK,5);line('M0 0L10 -13','#a5693a',2.4);rect(5,-20,14,8,'#aab6c4',INK,2,1)})})
}
function inspector(g){
  const S=g.scale,x=g.line+4*S,y=g.top-4*S,k=Math.sin(g.time*2)*.03,bad=g.condemned;
  if(g.wave%3===1){local(x-54*S,y+2*S,S,0,()=>{duckling(0,0,1.7);littleHat()})}
  local(x,y,S,k,()=>{rect(-17,-50,34,46,'#a5693a',INK,3.2,3);rect(-13,-45,26,37,'#fffaf0',INK,1.8);rect(-7,-54,14,8,'#aab6c4',INK,2.4,2);
    for(const [i,Y] of [-38,-29,-20].entries()){const no=bad&&i===2;line(no?'M-9 '+(Y-3)+'l5 6m0 -6l-5 6':'M-10 '+Y+'l2 3l4 -6',no?'#e0402e':'#3f9a4c',2.4);line('M-1 '+Y+'H9','#8fa0b5',2)}})
}
// On the grass, before anybody is drawn
function eventGround(g){
  duckGround(g);
  if(g.boons.brick)brickArt(g.W*.05,g.foot(6)+16*g.scale,g.scale*1.25);
  if(g.boons.air){const x=g.W*.05+46*g.scale,y=g.foot(6)+24*g.scale,S=g.scale;for(let i=0;i<3;i++){const k=(g.time*.45+i/3)%1;dot(x+Math.sin(g.time*2+i*2)*5*S,y-(12+k*44)*S,(2+k*2.6)*S,null,'#dff6ff',1.8)}local(x,y,S,0,()=>jarArt())}
  if(g.mode!=='fight')return;
  if(g.event==='inspect')inspector(g);
  lurker(g);
  if(g.boons.temp&&g.workFor<30&&g.workAt>=0)tinyBuilder(g.line-58*g.scale,g.foot(g.workAt)+4*g.scale,g.scale,g.time);
  for(const d of g.ducks){
    if(d.home||d.wait>0)continue;
    const S=g.scale,x=d.x+Math.sin(d.y*.03)*9*S+(d.scared?Math.sin(g.time*50)*1.6*S:0);
    oval(x,d.y,17*S,5*S,'#0d2d3080');duckling(x,d.y-Math.abs(Math.sin(d.step))*4*S,1.6*S,d.back);
    if(d.scared)label('!',x+3*S,d.y-52*S+Math.sin(g.time*6)*3,27*S,'#ffe27a',INK,5)
  }
}
function eventAbove(g,dt){
  const S=g.scale;duckAbove(g,dt);
  if(g.crate){const o=g.crate,down=o.y>=g.foot(o.lane);oval(o.x,g.foot(o.lane),(down?34:22)*S,8*S,'#0d2d3080');crateArt(o.x,o.y,S,{chute:!down,tilt:down?0:Math.sin(o.t*2.4)*.09})}
  for(let i=strays.length-1;i>=0;i--){const d=strays[i];d.t+=dt;if(d.t>7){strays.splice(i,1);continue}
    const turn=d.t<2.2?Math.floor(d.t*2.2)%2:0;if(d.t>2.2)d.x+=95*S*dt;duckling(d.x,d.y-Math.abs(Math.sin(d.t*9))*(d.t>2.2?5:0)*S,1.7*S,!!turn);if(d.t<2.2)label('?',d.x,d.y-52*S,28*S,'#fff',INK,5)}
  if(screamer){const d=screamer;d.t+=dt;d.x+=620*S*dt;d.y+=Math.sin(d.t*21)*3*S;duckling(d.x,d.y-Math.abs(Math.sin(d.t*24))*14*S,2.4*S);if(Math.floor(d.t*7)%2)label('AAAAAAA!',clamp(d.x,120,g.W-120),d.y-88*S,32*S,'#ffe27a',INK,6);if(d.x>g.W+90)screamer=null}
  for(const z of g.enemies)if(z.parcel&&z.hp>0&&!(z.rise>0)){const {hx,hy,s}=g.pose(z);local(hx-22*s,hy+34*s,s,-.25,()=>{rect(-10,-13,20,25,'#fffaf0',INK,2.2,1);line('M-6 -7H6M-6 -2H4M-6 3H6','#6b7a90',1.8)})}
  if((g.event==='dark'||finDark(g))&&g.mode==='fight'){nightfall(g);lurkerEyes(g)}
}
function panicDuck(){
  if(!game.boons.button||game.mode!=='fight'||screamer||overlay||!game.callDucks())return;
  screamer={x:-60,y:game.foot(3)+20*game.scale,t:0};for(let i=0;i<9;i++){fx(980+Math.random()*300,520,.11,.17,'sawtooth',i*.22);fx(1500,900,.04,.15,'square',i*.22+.04)}
}
// ---------- What they sound like ----------
// ---------- What the brick and the ducks look like ----------
let pleased=null,passing=null;
// The one coming back has dressed for it
function crashDuck(){duckling(0,0,1,true);path('M-21 -16Q-21 -27 -11 -27Q-1 -27 -1.5 -15Q-6 -18 -11 -18Q-17 -18 -21 -16Z','#ef3d3d',INK,2.4);line('M-16.5 -23.5Q-13 -25.5 -9 -24.5','#ffb0a4',2);line('M-2.500 -15L-6 -8',INK,1.8)}
function duckGround(g){
  const k=g.catching,S=g.scale;if(!k?.thrown)return;const left=1-k.glob.t,on=Math.sin(g.time*12)>0;
  oval(k.x,k.y,60*S,38*S,on?'#ffd83a66':'#ffc62e3a');oval(k.x,k.y,60*S,38*S,null,INK,6*S);oval(k.x,k.y,60*S,38*S,null,on?'#fff3a8':'#ffc62e',3.8*S);oval(k.x,k.y,(60+90*left)*S,(38+57*left)*S,null,'#ffe9a0',3*S)
}
// In with everybody else would hide them, so they run over the top
function duckAbove(g,dt){
  const S=g.scale;
  for(const d of g.flock||[]){const y=g.foot(d.lane)+8*S;oval(d.x,y,18*S,5*S,'#0d2d3066');duckling(d.x,y-Math.abs(Math.sin(d.step))*11*S,1.75*S)}
  for(const z of g.enemies){
    if(!(z.muddle>0)||z.hp<=0||z.dig)continue;const {hx,hy,s}=g.pose(z),a=Math.min(1,z.muddle*3);
    c.save();c.globalAlpha*=a;for(const i of [-1,0,1])label('?',hx+i*26*s,hy-(54-Math.abs(i)*8+Math.sin(g.time*5+i*1.4)*6)*s,(i?29:42)*s,i?'#fff':'#ffe27a',INK,5);c.restore()
  }
  for(const b of g.globs)if(b.duck){local(b.x,b.y,S*2.1,Math.sin(b.t*22)*.5-.2,crashDuck);if(b.t<.6)label('AAAAAA!',b.x,b.y-58*S,27*S,'#ffe27a',INK,5)}
  if(g.catching?.thrown)label('CATCH!',g.catching.x,g.catching.y-(56+Math.sin(g.time*9)*4)*S,30*S,'#ffd83a',INK,5);
  if(passing){
    // Held up in both hands for a moment, then passed to somebody who is not there
    const d=passing;d.t+=dt;const p=g.player,k=clamp((d.t-.5)/.6,0,1);if(d.t>2.4)passing=null;
    if(k<1)local(p.x+18*S+k*g.W*.55,p.y-(122+Math.sin(k*PI*.6)*340)*S,S*1.25,k*9-.15,()=>{if(!k)glow(0,0,34,'#ffe27a88');rect(-15,-8,30,16,'#c9593f',INK,3,2);rect(-11,-5,22,4,'#ec8a68',null,0,1)});
    if(d.say&&d.t>.55){const w=230*S,X=clamp(p.x+40*S,w/2+12,g.W-w/2-12),Y=p.y-172*S;c.save();c.globalAlpha*=Math.min(1,(2.4-d.t)*4);rect(X-w/2,Y-19*S,w,38*S,'#fffdf4',INK,3.2*S,12*S);label('That was obstruction.',X,Y+1,20*S,'#1b2436',null);c.restore()}
  }
  if(pleased){
    const d=pleased;d.t+=dt;if(d.t>4.6){pleased=null;return}
    // If he is not following you already, he comes up to say it in person
    const mine=geoffrey(g.outfit),up=clamp(d.t*4,0,1)*clamp((4.6-d.t)*4,0,1),x=mine?pal.x:Math.max(74*S,d.x-78*S),y=mine?pal.y:d.y+14*S;
    if(!mine)local(x,y+(1-up)*40*S,up,0,()=>palSprite('duck',0,-Math.abs(Math.sin(d.t*7))*9*S*(d.t<1.6?1:0),1.5*S,g.time,0,1));
    c.save();c.globalAlpha*=up;const text=d.t<1.7?'Quack!':'Excellent catch. Expenses approved.',w=(text.length*8.8+34)*S,X=clamp(x+40*S,w/2+12,g.W-w/2-12),Y=y-172*S;
    rect(X-w/2,Y-19*S,w,38*S,'#fffdf4',INK,3.2*S,12*S);label(text,X,Y+1,20*S,'#1b2436',null);c.restore()
  }
}
function duckNews(kind,d){
  const S=game.scale;
  switch(kind){
    case 'cosy':burst(d.x,d.y-10*S,20,['#fff','#f7f4ff','#d9d4ff'],170);fx(300,90,.14,.18,'noise');[784,659,523,392].forEach((f,i)=>fx(f,f*.99,.07,.4,'sine',.08+i*.16));break;
    case 'dozed':if(once('dozed',260))pop(d.x,d.y-150*S,'Zzz','#d9d4ff',26,1);break;
    case 'ducks':announce('Release the ducks!');shake=Math.max(shake,4);for(let i=0;i<12;i++)quack(i*.11,.75+((i*7)%5)*.13);break;
    case 'ducked':burst(d.x,d.y,5,['#ffd83a','#fff489','#fff'],150);if(once('ducked',70))fx(900,500,.05,.08,'sawtooth');break;
    case 'grabbed':pop(d.z.x,game.foot(d.z.lane)-150*S,'?!','#ff8a3a',34,1);fx(300,620,.12,.25,'square');break;
    case 'duckthrown':fx(420,190,.12,.3,'triangle');for(let i=0;i<5;i++)quack(i*.24,1.35);break;
    case 'dropped':strays.push({x:d.x,y:d.y,t:0});quack(0,1);break;
    case 'missedduck':strays.push({x:d.x,y:d.y,t:0});pop(d.x,d.y-60*S,'Missed!','#ff8a7a',24,1);quack(0,.7);fx(300,160,.1,.2,'triangle');break;
    case 'caught':pleased={t:-1.5,x:d.x,y:d.y};pop(game.player.x,game.player.y-150*S,'CAUGHT! +'+CASH(d.n),'#c3ff56',34,1.6);burst(game.player.x,game.player.y-60*S,22,['#ffd83a','#fff489','#c3ff56'],260);[523,659,784,1047].forEach((f,i)=>fx(f,f,.07,.25,'triangle',i*.08));quack(1.6,1);break;
    case 'intercepted':passing={t:0,say:Math.random()<.25};pop(game.player.x,game.player.y-190*S,'INTERCEPTED! +'+CASH(d.n),'#c3ff56',30,1.4);[659,880,1175].forEach((f,i)=>fx(f,f,.08,.2,'triangle',i*.07));fx(1900,1900,.05,.3,'square',.25);break;
    case 'rebound':shake=5;pop(d.x,d.y-34*S,'CLONK!','#ffe27a',36,1);burst(d.x,d.y,10,['#c9593f','#ec8a68','#ffe27a'],220);fx(900,1500,.16,.12,'square');fx(210,90,.2,.2,'triangle');break;
    case 'returnedbrick':burst(d.x,d.y,14,['#c9593f','#ec8a68','#8f3a2c'],240);pop(d.x,d.y-52*S,'BONK!','#ffb45e',34,1.2);fx(900,120,.28,.18,'noise');fx(210,60,.3,.3,'triangle');break;
  }
}
function eventNews(kind,d){
  duckNews(kind,d);
  endlessNews(kind,d);
  const S=game.scale,p=game.player;
  switch(kind){
    case 'refused':toast('Structural inspection','Condemned','It failed before it began');break;
    case 'scared':fx(980,1500,.05,.1,'sine');break;
    case 'brave':pop(d.x,d.y-50*S,'!','#b5f252',24,.6);fx(700,1100,.06,.12,'triangle');break;
    case 'duckling':pop(d.x,d.y-34*S,'+'+CASH(d.n),'#c3ff56',26,1);burst(d.x,d.y-20*S,8,['#ffd83a','#fff489'],130);fx(720,440,.08,.1,'sawtooth');if(d.all){announce('All five safe!');[523,659,784,1047].forEach((f,i)=>fx(f,f,.06,.3,'triangle',i*.08))}break;
    case 'parcel':announce('Delivery!');fx(1400,500,.07,1.3,'sine');break;
    case 'unpacked':{
      burst(d.x,d.y-26*S,26,['#c9924f','#e8b978','#8f5f2d'],270);fx(700,120,.3,.24,'noise');fx(260,110,.16,.16,'square');
      const up=(s,col)=>pop(clamp(d.x,150,game.W-200),d.y-100*S,s,col,30,1.8);
      if(d.what==='boost'){up(effectNames[d.key].toUpperCase()+'!','#ffe27a');fx(520,1040,.1,.25,'triangle',.1)}
      if(d.what==='cash'){up('+'+CASH(d.n),'#c3ff56');fx(1180,1670,.08,.2,'sine',.1)}
      if(d.what==='bags'){up('SANDBAGS PATCHED','#b5f252');fx(420,840,.1,.25,'triangle',.1)}
      if(d.what==='angry'){up('WRONG ADDRESS!','#ff8a7a');fx(150,60,.26,.7,'sawtooth',.1)}
      if(d.what==='duck'){up('...','#fff7da');strays.push({x:d.x,y:game.foot(d.lane),t:0});fx(640,400,.09,.13,'sawtooth',.5)}
      break
    }
    case 'claim':if(d.by)pop(game.line-10*S,game.foot(d.i)-66*S,'REINFORCED','#ffe27a',28,1.6);else pop(game.line-10*S,game.foot(d.i)-66*S,'CLAIM APPROVED','#ffe27a',28,1.6);ring(game.line,game.foot(d.i)-24*S,90*S,'#ffd257',.7,12);fx(520,1040,.1,.3,'triangle');fx(1040,1560,.06,.3,'sine',.12);break;
  }
}
const aheadLine=()=>{const e=eventList[game.ahead];return e?'<p class="ahead"><b>Next: '+e.name+'.</b> '+e.tip+'</p>':''};
function reportLine(){
  const r=game.report;if(!r)return '';
  if(r.event==='inspect')return '<p class="verdict '+(r.ok?'pass':'fail')+'"><span>'+(r.ok?'Approved':'Condemned')+'</span>'+(r.ok?'+'+CASH(r.money)+(r.clean?', with a bonus for not a single scratch.':' for a standing wall.'):'You lost a section. No reward.')+'</p>';
  if(r.event==='ducks')return '<p>'+(r.ok?'All five ducklings made it across.':r.home+' of 5 ducklings made it across. The others found their own way.')+'</p>';
  return r.refused?'<p>The crate was taken away unopened. Someone wrote that down.</p>':''
}
// ---------- Definitely Legitimate Goods Ltd ----------
let stallNow=null;
const crateReady=()=>stat('refused')>=3&&!stat('feat.sender');
const notices=['Sorry we missed you, Geoffrey.','Final notice, Geoffrey. Nobody else ordered four hundred tiny trench coats.','Dear Geoffrey, we know you are in there. We can see the pond from here.'];
function openStall(){
  const twin=game.outfit?.body==='trench',crates=crateReady();
  stallNow={born:performance.now(),twin,crates,read:[],result:null,phone:0,line:crates?'We\'ve been trying to deliver these to you.':twin?'':['Good afternoon. We have never met. You have never seen me. Would you like a receipt?','Good afternoon. Whoever told you about me was lying.','Psst. Everything must go. Preferably tonight.'][game.done%3]};
  setOverlay('stall')
}
function stallHTML(){
  const s=stallNow,g=game,r=s.result,d=r&&deals[r.key];
  let right;
  if(r){
    const what=r.key==='briefcase'?r.photo?'It is a photograph of him. He looks very pleased with it.':r.won?'It is full of money. '+CASH(r.win)+' of it.':'It is your '+CASH(r.win)+'. He seems surprised too.':r.key==='oil'?r.won?'It works. 30% faster shooting next wave.':'It is custard. 10% slower shooting next wave.':{glue:'The sandbags are stuck back together.',rounds:'They smell odd, but they load quickly.',time:'Nobody asks who it was borrowed from.',temp:'He starts next wave. He is four inches tall.',cover:'You are covered. Terms apply. There are no terms.',brick:'You own a brick now. Keep it on you. You never know.',air:'You can put it next to your brick.',button:'The button is next to the shop. Press it when things get close.'}[r.key];
    right='<div class="sold">'+(r.photo?'<canvas data-photo></canvas>':'<canvas data-deal="'+r.key+'"></canvas>')+'<h2>'+d.name+'</h2><p>'+what+'</p>'+button('Carry on','leave','green')+'</div>'
  }else right='<div class="deals">'+(g.stall||[]).map(k=>{const x=deals[k],cost=g.dealCost(k);return '<section class="deal '+x.kind+'"><canvas data-deal="'+k+'"></canvas><div><small>'+{fair:'Fair deal',gamble:'Gamble',joke:'Pointless'}[x.kind]+'</small><h3>'+x.name+'</h3><p>'+x.text+'</p></div>'+button(CASH(cost),'deal-'+k,'gold',cost>g.cash)+'</section>'}).join('')+'</div>';
  const labels=s.crates?'<div class="labels">'+[0,1,2].map(i=>s.read.includes(i)?'<span>'+notices[i]+'</span>':button('Read label '+(i+1),'label-'+i)).join('')+'</div>':'';
  return '<h1 id="panelTitle">Definitely Legitimate Goods Ltd</h1><div class="cashDisplay">'+icon('notes')+CASH(g.cash)+'</div><div class="stall"><div class="keeper"><div class="speech" id="speech">'+(s.line||'...')+'</div><canvas id="keeper"></canvas></div><div class="wares">'+labels+right+'</div></div>'+(r?'':'<div class="row">'+button('No, thank you','leave')+'<span class="small">One purchase per visit</span></div>')
}
function stallAction(op){
  const s=stallNow;
  if(op==='leave'){
    if(!s.result){game.stall=null;announce('"I\'ll remember this. Probably."')}
    saveRun();stallNow=null;fx(420,300,.07,.15,'triangle');return setOverlay(game.mode==='clear'?'clear':'')
  }
  if(op.startsWith('label-')){
    const i=+op.slice(6);if(!s.read.includes(i))s.read.push(i);fx(900,500,.12,.12,'noise');
    if(s.read.length===3){tracker.feat('sender');saveRun();s.line='So. You\'re not Geoffrey.'}
  }
  if(op.startsWith('deal-')&&!s.result){
    const got=game.buyDeal(op.slice(5));if(!got)return;
    s.result=got;
    s.line=got.kind==='joke'?'I genuinely didn\'t think anyone would buy that.':got.kind==='gamble'&&got.key!=='cover'?got.won?'That\'s never happened before.':'All decisions are final. Especially yours.':'Pleasure doing entirely legal business.';
    // Sometimes he has to report back.
    if(got.photo)fx(3000,2000,.2,.12,'noise');
    if(geoffrey(game.outfit)||Math.random()<.4)s.phone=performance.now()+2300;
    saveRun()
  }
  renderPanel();hud()
}
const jarArt=()=>{rect(-13,-28,26,28,'#dff6ff66',INK,3,5);rect(-11,-35,22,8,'#c9924f',INK,2.8,2);line('M-7 -21V-9','#fff',2.6)};
const phoneArt=(x,y,a=0,k=1)=>local(x,y,k,a,()=>{rect(-5,-9,10,18,'#2a3346',INK,2.4,2.5);rect(-3,-6,6,8,'#8fe8ff');line('M3 -9V-15',INK,2.4)});
const dealArt={
  glue(){path('M-15 26V-8L-7 -18H7L15 -8V26Z','#fff4d9',INK,3.5);rect(-15,0,30,16,'#e8432e',INK,2.4);label('GLUE',0,9,12,'#fff',null);path('M-6 -18L-3 -32H3L6 -18Z','#ff8a3a',INK,3)},
  rounds(){for(const [x,a] of [[-14,-.16],[0,0],[14,.16]])local(x,8,1,a,()=>{rect(-6,-8,12,24,'#e0a83e',INK,3,2);path('M-6 -8Q-6 -24 0 -28Q6 -24 6 -8Z','#9fbf5a',INK,3)});line('M-20 -26q-4 -5 0 -9M20 -26q4 -5 0 -9','#9fdc6a',2.6)},
  time(){dot(0,2,25,'#fffaf0',INK,4);rect(-5,-33,10,9,'#c9a03e',INK,2.8,2);line('M0 2V-13M0 2L10 8',INK,3.6);for(let i=0;i<4;i++)local(0,2,1,i*PI/2,()=>line('M0 -20V-16',INK,2.4))},
  temp(){tinyBuilder(-4,19,.84,.05)},
  briefcase(){rect(-28,-12,56,36,'#8a5a32',INK,3.8,5);path('M-10 -12V-21H10V-12',null,INK,8);path('M-10 -12V-21H10V-12',null,'#c9a03e',3.4);line('M-28 2H28','#5d3a1f',3);rect(-4,-3,8,10,'#ffd257',INK,2.4,1);label('?',17,-19,24,'#ffe27a',INK,5)},
  oil(){path('M-18 26V-4L-6 -16H18V26Z','#4fae8e',INK,3.6);rect(-2,-26,12,10,'#c8443a',INK,2.8,2);path('M0 -1Q9 10 0 17Q-9 10 0 -1Z','#1f2a3e',INK,2);line('M-12 22V0','#8fe0c4',2.8)},
  cover(){path('M0 -30L25 -20Q26 12 0 28Q-26 12 -25 -20Z','#4f86d8',INK,4);path('M0 -23L18 -15Q19 8 0 20Z','#83b3f5');line('M-10 -1L-2 8L12 -10','#fff',5)},
  brick(){brickArt(0,2,1.9,-.12)},
  air(){local(0,24,1.5,0,jarArt)},
  button(){rect(-27,4,54,22,'#ffd02e',INK,3.8,5);path('M-19 6Q-19 -18 0 -18Q19 -18 19 6Z','#e8322e',INK,3.8);flat('M-13 -1Q-12 -13 0 -13Q-6 -8 -7 -1Z','#ff8a7a');for(const x of [-17,-5,7])flat('M'+x+' 24l7 -11h5l-7 11Z','#2a2430')}
};
const plainOutfit=()=>({...readProfile({look:2}).outfit,survivor:'james',body:'trench',hat:'none',eyes:'none'});
function paintDeals(){
  for(const el of panel.querySelectorAll('[data-deal]')){const p0=c;c=setup(el,90,84,2);local(45,43,1.12,0,dealArt[el.dataset.deal]);c=p0}
  for(const el of panel.querySelectorAll('[data-photo]')){const p0=c;c=setup(el,150,150,2);local(75,76,1,-.06,()=>{rect(-58,-66,116,132,'#fffaf0',INK,3.4,3);c.save();c.beginPath();c.rect(-49,-57,98,94);c.clip();rect(-49,-57,98,94,'#7fb0c9');keeperArt(-4,64,1.12,1);c.restore();rect(-49,-57,98,94,null,INK,2.6)});c=p0}
}
function keeperArt(x,y,s,t,o=plainOutfit()){player({player:{x,y,step:0,walk:0},angle:()=>0,time:t,scale:s,kick:0,reload:0,portrait:true,outfit:o})}
function drawStall(){
  const el=$('keeper'),s=stallNow;if(!el||!s)return;
  const now=performance.now(),t=(now-s.born)/1000,p0=c;c=setup(el,400,330,Math.min(2,viewDpr*1.2));
  // Under the only street light for miles
  oval(200,300,170,26,'#0a1626','#24405e',2);c.save();c.globalAlpha=.24;path('M150 -10H250L345 300H55Z','#ffe7a0');c.restore();
  const twin=s.twin,mate=geoffrey(game.outfit),peek=twin&&t<3.4?6.75+Math.min(2.1,t*.75):t%6.4,x=twin?270:mate?238:200;
  if(s.crates)for(const [X,Y,z] of [[62,300,1.15],[128,304,1.05],[95,243,1]])crateArt(X,Y,z,{plain:true});
  c.save();c.translate(x,0);c.scale(-1,1);keeperArt(0,298,1.95,peek,s.coat||=plainOutfit());c.restore();
  if(twin)keeperArt(110,298,1.95,peek,{...game.outfit,hat:game.outfit.hat});
  // Nobody has a phone. There is no phone.
  const ring=s.phone&&now>s.phone&&now<s.phone+3600;
  if(ring)phoneArt(x+6,122+Math.sin(t*5)*1.5,.2,1.5);
  if(mate&&!twin){palSprite(game.outfit.pal,86,302,1.7,t,0,1);if(ring)phoneArt(134,236+Math.max(0,(now-s.phone-2300)/1300)*50,-.2)}
  let say=s.line;if(twin&&!s.result&&!s.crates)say=t<3.4?'...':'I see you\'re in the industry.';if(ring)say='<i>Yes, sir. They bought it.</i>';
  const box=$('speech');if(box.dataset.say!==say){box.dataset.say=say;box.innerHTML=say;if(ring){fx(1250,1250,.05,.09,'square');fx(1250,1250,.05,.09,'square',.15)}}
  c=p0
}

// ---------- lesson.js ----------
// Geoffrey, of the Department of Zombie Preparedness, helps new players through their first few zombies.
// It runs by itself once, for somebody who has never cleared a wave. After that it is practice, from How to Play.
let lesson=null,practice=null;
const lessonOn=()=>!!lesson&&lesson.g===game&&!lesson.over;
const lessonPaused=()=>lessonOn()&&lesson.paused;
const firstTimer=()=>!stat('lesson')&&!career.lifetime&&!stat('max.wave')&&stat('kills')<8;
const secretNotes=['You would be surprised how many things around here are breakable.','Management insists there is absolutely nothing beyond the left edge.','You are under no legal obligation to accept a delivery.','Please stop touching things on the main menu. Especially the things that move.'];
function beginLesson(){
  lesson={g:game,step:'arrive',at:performance.now(),born:performance.now(),paused:false,guided:[],said:new Set(),body:0,extra:0,x:-90,over:false,given:false,line:null,left:0};
  game.guard=true;game.hold=1;drawLesson()
}
function practiceLesson(){
  if(practice)return;
  practice=game;const {W,H}=game;audioInit();
  game=new Run(eventFX);game.applyProfile(career,buffOf(career));game.outfit={...game.outfit,pal:'none'};game.stash={};game.size(W,H);
  setOverlay('');clearLitter();game.start();beginLesson();hud()
}
function clearLitter(){particles.length=words.length=fallen.length=flares.length=rings.length=bolts.length=0;shake=hitmark=0}
function endPractice(){
  if(!practice)return;
  game=practice;practice=null;lesson=null;drawLesson();clearLitter();oldCombo=game.combo;activeGun=-1;resize();setOverlay('menu')
}
const secs=()=>(performance.now()-lesson.at)/1000;
function step(name){lesson.step=name;lesson.at=performance.now()}
// quack, what it means, and whether everything waits for it
function speak(quacks,words,{wait=false,go='',small=false,aim=false}={}){
  lesson.line={quacks,words,go,small,aim,wait};lesson.paused=wait;lesson.lineAt=performance.now();
  if(wait){fireHeld=spaceHeld=queued=false;rightPointer=null}
  const n=quacks.split(' ').length;for(let i=0;i<n;i++)quack(i*.17,quacks===quacks.toUpperCase()?1.25:.95+i*.08);drawLesson()
}
function sayOnce(key,quacks,words){if(lesson.said.has(key))return;lesson.said.add(key);speak(quacks,words,{small:true})}
function hush2(){lesson.line=null;lesson.paused=false;drawLesson()}
function lessonEvent(kind,d){
  if(!lesson||lesson.g!==game)return;const L=lesson;
  if(L.over||!L.guided.length)return;
  if(kind==='impact'&&!d.kill&&L.step==='first'){if(d.head)L.body=0;else if(++L.body>=3)sayOnce('higher','Quack. Quack.','Higher. The bit with the teeth.')}
  if(kind==='guarded')d.what==='miss'?L.step==='pair'&&sayOnce('miss','QUACK!','A complete miss normally resets your combo. Fortunately, I know people.'):L.step==='pair'&&sayOnce('body','Quack...','That was not a headshot. It normally resets your combo. Aim for the head to keep it going.');
  if(kind==='kill'&&L.guided.includes(d.z)){L.extra+=d.cash*(comboBonus(game.combo)-1)/(comboBonus(game.combo)+(d.head?headPay:0));L.left--;if(L.step==='first'){L.head=d.head;step('nod')}else if(!L.left&&L.step==='pair')step('count')}
}
// Moves the lesson along. Called every frame that nothing else is open.
function lessonTick(dt){
  if(!lesson)return;
  if(lesson.g!==game||game.mode==='over'){if(!practice)lesson=null;drawLesson();return}
  const L=lesson,g=game,t=secs(),home=g.W*.085;
  if(L.over){L.x-=dt*(L.turned===1?0:130)*g.scale;if(L.turned===undefined&&L.x<home*.45){L.turned=1;setTimeout(()=>{if(lesson===L)L.turned=2},1300)}if(L.line&&performance.now()-L.lineAt>4200)hush2();return}
  if(L.x<home)L.x=Math.min(home,L.x+dt*170*g.scale);
  const fresh=g.enemies.filter(z=>!L.guided.includes(z));
  for(const z of fresh){L.guided.push(z);L.left++;z.speed=95;if(L.guided.length>=3)g.hold=0}
  if(g.hold>0&&L.guided.length>=(L.step==='arrive'||L.step==='first'||L.step==='nod'?1:3))g.hold=2;
  if(L.line?.small&&performance.now()-L.lineAt>4300)hush2();
  const here=z=>z.hp>0&&z.x<g.W*.8;
  if(L.step==='arrive'&&L.guided[0]&&here(L.guided[0])&&L.x>=home){L.guided[0].speed=30;step('first');speak('Quack.','That is a zombie. Shoot it in the head. Headshots deal 2.5× damage.',{wait:true,aim:true,go:touch?'Tap its head':'Click its head'})}
  else if(L.step==='nod'&&t>.75){
    step('combo');L.spot=L.head;
    if(L.head)speak('Quaaack!','Excellent. Every headshot kill in a row adds 5% more cash. There is no limit.',{wait:true,go:'Carry on'});
    else speak('Quack.','That works too. A headshot kill would have started a combo, which pays more. Try the next two.',{wait:true,go:'Carry on'})
  }else if(L.step==='combo'&&!L.paused){L.spot=false;step('send');g.hold=0;g.queueTime=.1;for(const p of g.pending.slice(0,2))p.delay=.35}
  else if(L.step==='send'){
    if(L.guided.length>=3){g.hold=2;const two=L.guided.slice(1);if(two.every(z=>z.hp<=0))step('count');else if(two.every(z=>z.hp<=0||here(z))){two.forEach(z=>z.speed=34);step('pair');speak('Quack quack.','Two more. Keep landing headshots. I will protect your combo while you practise.',{wait:true,aim:true,go:touch?'Tap a head':'Click a head'})}}
  }else if(L.step==='count'&&t>.8){
    step('gift');L.spot=true;const cash=Math.max(1,Math.round(L.extra));
    speak('Quack!',g.combo?'Combo ×'+g.combo+'. That earned you an extra '+CASH(cash)+'. Do not laugh. At ×20, every kill pays about double.':'We will work on that. Get a combo to ×20 and every kill pays about double.',{wait:true,go:'Carry on'})
  }else if(L.step==='gift'&&!L.paused){L.spot=false;step('shop');speak('Quack.','Upgrades make your gun better. Have a free laser sight. Do not ask where I got it.',{wait:true,go:'Open the shop'})}
  else if(L.step==='shop'&&!L.paused){
    if(!L.opened){L.opened=true;tab='mods';setOverlay('shop');return}
    if(!L.given)fitLaser();
    if(practice){step('done');speak('Quack.','That is everything I am allowed to tell you.',{wait:true,go:'Back to the menu'});return}
    finishLesson('Quack quack!','You are on your own now. Do not let them reach the left edge. Look after those sandbags.')
  }else if(L.step==='done'&&!L.paused)endPractice()
}
function fitLaser(){
  const g=game,gun=g.arsenal[0];if(lesson)lesson.given=true;if(gun.mods.includes('laser'))return;
  g.arsenal[0]=g.configure(0,[...gun.mods,'laser']);if(g.gun.id===0)g.gun=g.arsenal[0];fx(520,1040,.09,.25,'triangle')
}
const giftOn=()=>overlay==='shop'&&lessonOn()&&lesson.step==='shop'&&!lesson.given;
function takeGift(){fitLaser();const L=lesson;renderPanel();hud();setTimeout(()=>{if(overlay==='shop'&&lesson===L)closePanel()},1100)}
function finishLesson(quacks,words){
  const L=lesson,g=game;L.over=true;L.paused=false;L.spot=false;g.guard=false;g.hold=0;g.queueTime=Math.min(g.queueTime,.8);tracker.add('lesson');
  if(quacks)speak(quacks,words,{small:true});else{lesson=null;drawLesson()}
}
function skipLesson(){
  if(!lessonOn())return;
  if(practice)return endPractice();
  for(const z of game.enemies)z.speed=Math.max(z.speed,54);fitLaser();finishLesson();toast('Free laser sight','Fitted to your Pistol','Courtesy of a duck')
}
// A click while everything is waiting. True when it should do nothing else.
function lessonTap(){
  if(!lessonPaused())return false;
  if(performance.now()-lesson.lineAt<700)return true;
  const aim=lesson.line?.aim;hush2();if(!aim)armedAt=performance.now()+250;return !aim
}
// ---------- The bubble ----------
let bubbleAt=0;
function drawLesson(){
  const el=$('lesson'),L=lesson,s=L&&L.g===game&&L.line;el.hidden=!s;$('streak').classList.toggle('spot',!!(L&&L.spot));if(!s)return;
  el.className=s.small?'small':'';
  el.innerHTML=(L.step==='first'&&!s.small?'<div class="idCard"><b>Geoffrey</b>Department of Zombie Preparedness<i>Qualifications unverified</i></div>':'')+'<strong>"'+s.quacks+'"</strong><p>('+s.words+')</p>'+
    (s.wait?'<div class="choice"><button class="green" data-go="on">'+s.go+'</button>'+(L.over||L.step==='done'?'':'<button data-go="skip">Skip</button>')+'</div>':'')
}
document.getElementById('lesson').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||!lesson)return;
  if(b.dataset.go==='skip')skipLesson();else if(performance.now()-lesson.lineAt>250&&!lesson.line?.aim){hush2();armedAt=performance.now()+250}else if(lesson.line?.aim)hush2()
});
// ---------- Drawing him ----------
function professor(x,y,s,t,o={}){
  oval(x,y,28*s,7*s,'#0d2d3080');
  local(x,y,s,0,()=>{
    c.scale(o.face||1,1);const nod=o.talk?Math.sin(t*16)*1.4:0;c.translate(0,nod*.5);
    // Now and then it slips, and for a moment you see the back. Otherwise it stays behind him, clear of his face
    const k=o.slip>0&&o.slip<1?o.slip:0,back=k>.25&&k<.8,a=-.92+(k?Math.sin(k*PI)*1.32:Math.sin(t*2)*.05);
    const stick=()=>local(-2,-16,1,a,()=>{line('M0 0L62 0',INK,6);line('M0 0L62 0','#c98a4b',2.8);if(back){rect(20,-14,74,24,'#e8c48e',INK,2.2,3);label('PROPERTY OF',57,-7,8.5,'#5a3522',null);label('THE LABORATORY',57,3,8.5,'#5a3522',null)}else rect(54,-6,13,12,'#ff5a5a',INK,2.2,3)});
    if(o.pointer!==false&&!k)stick();palArt.duck(t,o.step||0);
    // Reading glasses, which he does not need
    dot(24,-44,6.4,'#dff6ff50',INK,2.2);line('M18 -45L12 -47',INK,2);
    if(o.pointer!==false){
      if(k)stick();
      path('M-16 -19Q-6 -26 7 -18Q3 -10 -6 -11Q-14 -13 -16 -19Z','#dfe5ec',INK,2.4)
    }
    if(o.thumb)local(-12,-24,1,-.5,()=>{path('M-9 5Q-10 -12 2 -13Q10 -12 9 4Z','#dfe5ec',INK,2.6);path('M-3 -11Q-5 -24 1 -25Q6 -23 4 -11Z','#dfe5ec',INK,2.6)})
  })
}
function lessonArt(g){
  const L=lesson;if(!L||L.g!==g||g.mode!=='fight')return;
  const S=g.scale,now=performance.now()/1000,t=now-L.born/1000,W=g.W,H=g.H;
  // The bubble sits just above him, whatever shape the window is
  const over=Math.round(H-(g.foot(2)-74*S));if(over!==bubbleAt){bubbleAt=over;const b=$('lesson').style;b.bottom=over+'rem';b.setProperty('--card',Math.round(262*S)+'rem')}
  if(L.paused){
    // Everything dims except what he is pointing at.
    const heads=L.line?.aim?g.enemies.filter(z=>z.hp>0&&L.guided.includes(z)):[];
    c.save();c.beginPath();c.rect(-20,-20,W+40,H+40);
    for(const z of heads){const {hx,hy,s}=g.pose(z);c.moveTo(hx+52*s,hy);c.arc(hx,hy,52*s,0,TAU,true)}
    c.fillStyle='rgba(6,12,28,.58)';c.fill('evenodd');c.restore();
    for(const z of heads){
      const {hx,hy,s}=g.pose(z),k=1+Math.sin(now*6)*.07;c.beginPath();c.arc(hx,hy,52*s*k,0,TAU);paint(null,INK,9);c.beginPath();c.arc(hx,hy,52*s*k,0,TAU);paint(null,'#ffd257',4.6);
      const y=hy-(76+Math.abs(Math.sin(now*4))*9)*s;path('M'+(hx-13*s)+' '+(y-12*s)+'H'+(hx+13*s)+'L'+hx+' '+(y+5*s)+'Z','#ffd257',INK,3.4);label('2.5×',hx,y-31*s,27*s,'#ffd257',INK,6)
    }
  }
  if(L.x<-80)return;
  const walking=!L.paused&&(L.over?L.turned!==1:L.x<W*.085-1),y=g.foot(2)+46*S,slip=L.step==='pair'||L.step==='send'?(now-L.at/1000-.9)/1.5:0;
  professor(L.x,y,S*1.75,now,{face:L.over&&L.turned!==1?-1:1,step:walking?now*12:0,talk:!!L.line&&performance.now()-L.lineAt<900,pointer:!L.over,slip:slip>0&&slip<1?slip:0,thumb:L.over&&L.turned===1})
}
// ---------- One last word, once wave 1 is done ----------
const lessonOutro=()=>lesson&&lesson.g===game&&lesson.over&&game.done===1&&game.mode==='clear'?'<div class="outro"><canvas id="goodbye"></canvas><div><strong>"Quaaaaack."</strong><p>(Every wave is harder, and every fifth one is a boss. Find a gun you like and upgrade it, or ignore me completely. Many have.)</p><small>'+(lesson.note||=secretNotes[Math.floor(Math.random()*secretNotes.length)])+'</small></div></div>':'';
function drawGoodbye(){
  const el=$('goodbye');if(!el||!lesson)return;lesson.bye||=performance.now();
  const t=(performance.now()-lesson.bye)/1000,p0=c;c=setup(el,190,130,2);
  // He leaves, drops something, and comes back for it rather quickly.
  const q=reportWait(),leave=clamp((t-4)/1.1,0,1),back=clamp((t-6-q)/.35,0,1),gone=clamp((t-6.7-q)/.5,0,1),x=70+leave*150-back*118+gone*140;
  if(t>4.3&&t<6.55+q&&!lesson.read)local(98,112,1,-.12,()=>{rect(-30,-22,60,40,'#fffaf0',INK,2.6,2);label('INCIDENT',0,-11,11,'#c8322e',null);label('REPORT',0,2,11,'#c8322e',null);line('M-20 11H20','#9aa7b8',2)});
  professor(x,116,1.5,t,{pointer:false,face:back&&!gone?-1:1,step:leave>0&&leave<1||back>0&&back<1||gone>0&&gone<1?t*16:0,talk:t<.9});c=p0
}

// ---------- range.js ----------
// The firing range. Any gun, any attachment, targets that never get through, and nothing that counts:
// it runs on a game of its own while the real one waits in `practice`, so no Bits, stats, feats or challenges.
let range=null;
const rangeTypes=[[0,'Walker'],[1,'Sprinter'],[2,'Security'],[3,'Bruiser'],[4,'Soldier'],[9,'Riot'],[5,'Tank'],[11,'Chef Cleaver']];
const rangeWaves=[1,5,10,15,20,25,30,40],rangeCounts=[1,3,7,15,30];
const rangeEvents=new Set(['shot','impact','kill','loading','loaded','equip','blast','blasted','zap','tracer','broken','cripple','returned','bump','slip','banged']);
class RangeRun extends Run{
  constructor(){super((k,d)=>{if(rangeEvents.has(k)){eventFX(k,d);rangeEvent(k,d)}});this.range=true}
  // Nobody bites, nobody has a trick, nothing in the scenery can be set off
  bite(){}
  special(){return false}
  graze(){}
  events(){}
  spark(){}
  panic(){}
  award(z,how){super.award(z,how);this.coins=[];this.combo=Math.min(this.combo,99)}
  world(dt){
    this.cash=1e7;this.pending=[];if(range&&range.g===this)rangeTargets(dt);
    super.world(dt);if(range&&range.g===this)rangeMeasure(dt)
  }
}
const inRange=()=>!!range;
// ---------- In and out ----------
function openRange(from,gun=0){
  if(range||coop||practice)return;
  audioInit();const old=game,{W,H}=game;practice=old;
  const g=game=new RangeRun;g.applyProfile(career,buffOf(career));g.outfit={...g.outfit,pal:'none'};g.stash={};g.size(W,H);
  // Every gun you could buy is on the table, with whatever you had fitted to it already
  for(const a of old.arsenal)if(!a.secret||old.ammo[a.id]!==undefined||stat('feat.'+a.secret)){const mods=from==='shop'?a.mods:from==='locker'&&gunDressed?optionsFor(a.id).map(m=>m.key):[];g.arsenal[a.id]=g.configure(a.id,mods);g.ammo[a.id]=g.arsenal[a.id].mag}
  g.gun=g.arsenal[g.ammo[gun]===undefined?0:gun];g.mode='fight';g.total=1;
  const keep=rangeKept;
  range={g,from,type:keep.type,count:keep.count,wave:keep.wave,walk:keep.walk,test:null,result:null,due:0,seen:new Map,dealt:[],dps:0,hits:0,fired:0,board:0,fall:0,bill:4800,loud:0,best:keep.best};
  g.wave=range.wave;clearLitter();oldCombo=-1;activeGun=-1;trail=[];
  g.player.x=g.line*.55;g.player.y=g.foot(3);setOverlay('range')
}
// What you chose stays chosen until the page is closed
const rangeKept={type:0,count:3,wave:10,walk:false,best:new Map};
// Your best drills are remembered here and nowhere else. They pay nothing.
try{for(const [k,v] of JSON.parse(localStorage.getItem('corpsecontrol.range')||'[]'))if(/^(clock|horde)(\d{1,2}|mix)$/.test(k)&&Number.isFinite(v)&&v>0)rangeKept.best.set(k,v)}catch{}
function endRange(){
  if(!range)return;const from=range.from;Object.assign(rangeKept,{type:range.type,count:range.count,wave:range.wave,walk:range.walk});
  // Anything earned or worn in the meantime went to the copy, so the real run is dressed again
  game=practice;practice=null;range=null;suitUp(game);saveRun();clearLitter();oldCombo=-1;activeGun=-1;priorMode='';resize();
  if(from==='shop'){setOverlay('clear');setOverlay('shop')}else if(from==='locker'){setOverlay('menu');setOverlay('locker')}else{setOverlay('menu');setOverlay('playmenu')}
}
// ---------- Targets ----------
const rangeGoal=()=>range.test==='clock'?{type:0,count:7,walk:false}:range.test==='horde'?{type:0,count:0,walk:true}:{type:range.type,count:range.type===11?1:range.count,walk:range.walk};
function rangeSpawn(type,walk,i=0,n=1){
  const g=range.g,busy=Array(7).fill(0);for(const z of g.enemies)busy[z.lane]++;
  const least=Math.min(...busy),open=busy.map((b,l)=>b===least?l:-1).filter(l=>l>=0),lane=type===11?3:n===1&&!g.enemies.length?3:open[Math.floor(Math.random()*open.length)];
  const S=g.scale,z=g.makeZombie(lane,type,0);
  z.x=walk?g.W+50*S+Math.random()*(n>7?260:90):g.line+(g.W-g.line)*(type===11?.62:.3+Math.random()*.55);
  if(!walk){z.speed=0;for(let k=0;k<9&&g.enemies.some(o=>o.lane===lane&&Math.abs(o.x-z.x)<64*S);k++)z.x=g.line+(g.W-g.line)*(.28+Math.random()*.6)}
  z.look=Math.floor(Math.random()*4);g.enemies.push(z)
}
function rangeTargets(dt){
  const g=range.g,goal=rangeGoal(),t=range.test;g.wave=t?10:range.wave;
  if(t&&!range.over){
    range.left-=t==='clock'?dt:-dt;
    if(t==='clock'&&range.left<=0||t==='horde'&&!g.enemies.length)return rangeFinish()
  }
  if(t==='horde')return;
  if(g.enemies.length<goal.count&&(range.due-=dt)<=0){rangeSpawn(goal.type,goal.walk,0,goal.count);range.due=t?.12:goal.type===11?1.2:goal.walk?.55:.28}
}
function rangeClear(){const g=range.g;g.enemies=[];g.bullets=[];g.combo=0;g.reload=0;for(const i in g.ammo)g.ammo[i]=g.arsenal[i].mag;range.seen.clear();range.dealt=[];range.dps=0;range.due=.1;range.hits=range.fired=range.heads=range.kills=0}
function rangeTest(kind){
  rangeClear();const g=range.g;range.test=kind;range.fall=range.board=0;range.result=range.again=null;range.over=false;range.used=new Set;range.left=kind==='clock'?30:0;
  g.wave=10;if(kind==='horde')for(let i=0;i<30;i++)rangeSpawn(0,true,i,30);
  if(kind==='horde')g.enemies.forEach((z,i)=>{z.x=g.line+(g.W-g.line)*(.5+.5*(i%6)/6)+Math.random()*30;z.lane=i%7});
  setOverlay('');announce(kind==='clock'?'30 seconds. Go!':'30 zombies. Go!');fx(520,1040,.12,.25,'triangle')
}
function rangeFinish(){
  const r=range,g=r.g,t=r.test,shots=g.gun.pellets?r.fired:r.fired,acc=shots?Math.min(1,r.hits/shots):0;
  const many=r.used.size>1,key=t+(many?'mix':[...r.used][0]??g.gun.id),score=t==='clock'?r.kills:r.left,was=r.best.get(key),better=was===undefined||(t==='clock'?score>was:score<was);if(better&&r.kills){r.best.set(key,score);try{localStorage.setItem('corpsecontrol.range',JSON.stringify([...r.best].filter(([k])=>k[0]!=='d')))}catch{}}
  r.over=true;r.result={t,score,acc,heads:r.kills?r.heads/r.kills:0,shots,kills:r.kills,gun:many?r.used.size+' guns':g.gun.name,better:better&&was!==undefined,was,say:rangeReview(acc,shots,r.kills)};
  r.test=null;g.bullets=[];fx(660,1320,.12,.4,'triangle');fx(880,1760,.08,.5,'sine',.12);setOverlay('range');calmClicks(500)
}
const rangeReview=(acc,shots,kills)=>!shots?'You came all this way to stand there.':acc>=.97?'Nothing wasted. I have written "suspicious" on your form.':acc>=.85?'Satisfactory. The zombies would disagree, if they could.':acc>=.7?'Acceptable. Please stop smiling while you do it.':acc>=.5?'The fence behind them is also dead. Well done.':acc>=.3?'Enthusiastic. We will be charging you for the ammunition.':'I have moved the ducklings indoors.';
// ---------- Measuring ----------
// Damage is read off the zombies themselves, so blasts, bolts and pellets all count, and overkill does not.
function rangeMeasure(dt){
  const r=range,g=r.g,health=z=>Math.max(0,z.hp)+(z.shield||0)+(z.armour||0);let dealt=0;
  for(const [z,had] of r.seen){const now=health(z);if(now<had)dealt+=had-now;z.hp<=0?r.seen.delete(z):r.seen.set(z,now)}
  for(const z of g.enemies)if(!r.seen.has(z))r.seen.set(z,health(z));
  const t=g.time;if(dealt)r.dealt.push([t,dealt]);
  if(r.dealt.length&&t-r.dealt[r.dealt.length-1][0]>2.5)r.dealt=[];
  while(r.dealt.length&&t-r.dealt[0][0]>5)r.dealt.shift();
  if(r.dealt.length){const span=Math.max(1,t-r.dealt[0][0]);r.dps=r.dealt.reduce((a,b)=>a+b[1],0)/span;if(span>=3){const key='d'+g.gun.id;if(!((r.best.get(key)?.[0]||0)>=r.dps))r.best.set(key,[r.dps,g.gun.mods.length])}}
  if(r.fall)r.fall=Math.min(1,r.fall+dt*1.1);if(r.loud>0)r.loud-=dt
}
function rangeEvent(kind,d){
  const r=range;if(!r)return;
  if(kind==='shot'){
    r.fired++;r.used?.add(d.g.id);r.total=(r.total||0)+1;if(r.total===1000){r.loud=7;fx(400,300,.1,.3,'sawtooth')}
    const b=rangeBoard(r.g),t=(b.y+b.h/2-d.y)/Math.sin(d.a),x=d.x+Math.cos(d.a)*t;
    if(Math.sin(d.a)<-.08&&t>0&&x>b.x&&x<b.x+b.w){
      burst(x,b.y+b.h/2,5,['#ffd257','#8f6838','#fff3cf'],170);r.jolt=.18;fx(900,220,.09,.07,'square');
      if(!r.fall&&++r.board>=14){r.fall=.01;shake=6;fx(300,45,.4,.6,'noise');fx(180,40,.2,.5,'square',.1)}else if(r.fall>=1){r.bill+=40+Math.floor(Math.random()*36)*10}
    }
  }
  if(kind==='impact'&&d.first)r.hits++;
  if(kind==='kill'){r.kills=(r.kills||0)+1;if(d.head)r.heads=(r.heads||0)+1}
}
// ---------- The board over the field, and a visitor ----------
const rangeBoard=g=>{const small=range.fall>=1,w=small?330:430,h=small?76:104;return {x:g.W/2-w/2,y:14,w,h}};
function rangeArt(g,dt){
  if(!range||range.g!==g)return;const r=range,cx=g.W/2;r.jolt=Math.max(0,(r.jolt||0)-dt);const swing=Math.sin(r.jolt*70)*r.jolt*.12;
  const num=n=>Math.round(n).toLocaleString('en-GB');
  const big=()=>{
    for(const x of [-150,150])seg(x,-30,x,14,INK,9),seg(x,-30,x,14,'#8ea0b3',4);
    rect(-215,12,430,106,'#5b3b22',INK,5,12);rect(-205,22,410,86,'#14251f',INK,3,7);
    const t=r.test,cells=t?[[t==='clock'?Math.max(0,r.left).toFixed(1):r.left.toFixed(1),'seconds'],[num(r.kills||0),'killed'],[r.fired?Math.round(100*Math.min(1,r.hits/r.fired))+'%':'–','on target']]:[[num(r.dps),'damage a second'],[String(rangeShots(g.gun)),'headshots to drop'],[r.kills?Math.round(100*(r.heads||0)/r.kills)+'%':'–','headshot kills']];
    cells.forEach(([a,b],i)=>{const x=-136+i*136;label(a,x,54,i?34:42,i?'#fff3cf':'#b5f252',null);label(b.toUpperCase(),x,90,14.5,'#9fc2ae',null)})
  };
  if(!r.fall)local(cx,0,1,swing,big);
  else{
    if(r.fall>=.35)local(cx,0,1,swing,()=>{for(const x of [-90,90])seg(x,-30,x,14,INK,7),seg(x,-30,x,14,'#8ea0b3',3);rect(-165,14,330,76,'#5b3b22',INK,4,10);rect(-157,22,314,60,'#2a1a1c',INK,2.5,6);label(r.test?Math.max(0,r.left).toFixed(1)+' SECONDS · '+num(r.kills||0)+' KILLED':'DAMAGE TO COMPANY PROPERTY',0,38,17,'#ff9a86',null);label('$'+num(r.bill),0,64,31,'#ffd257',null)});
    if(r.fall<1)local(cx,r.fall*r.fall*g.H*.9,1,r.fall*1.1,big)
  }
  if(r.loud>0){
    const k=clamp(Math.min(r.loud,7-r.loud)*2.4,0,1),S=1.9*g.scale;
    local(-70+k*g.W*.1,g.foot(5)+4,S,0,()=>{palArt.duck(g.time,0);
      earDefenders('#e8463c','#a92b2b',1.35);
      seg(48,-6,48,-34,INK,6);seg(48,-6,48,-34,'#b07a44',3);rect(8,-104,100,42,'#fff6dc',INK,3,4);label('I CAN STILL HEAR',58,-92,10.5,'#1b2436',null);label('THE MINIGUN.',58,-76,13,'#c93a32',null)})
  }
}
// Drawn on the duck: the cup sits behind his eye and the band goes over the top
const earDefenders=(col,pad,k)=>{path('M12 -42Q10 -56 22 -57Q31 -57 33 -50',null,INK,5.4);path('M12 -42Q10 -56 22 -57Q31 -57 33 -50',null,col,2.6);oval(12.5,-39,5.4*k,7*k,col,INK,2.3);oval(12.5,-39,2.5*k,3.6*k,pad)};
const rangeShots=gun=>{const goal=rangeGoal(),w=range.test?10:range.wave,z=range.g.makeZombie(3,goal.type,0),plate=(z.armour||0)+0,hp=z.hp;return Math.ceil(hp/(gun.dmg*(gun.pellets||1)*2.5*(1+range.g.buff.head))-1e-9)+(z.helmet&&!gun.ap?1:0)};
// ---------- Setting it up ----------
function rangeHTML(){
  const r=range,g=r.g,gun=g.gun,ids=gunOrder.filter(i=>g.ammo[i]!==undefined),mods=optionsFor(gun.id),res=r.result;
  const pick=(list,now,op)=>'<div class="rgPicks">'+list.map(([v,n])=>button(n,'range-'+op+'-'+v,String(now)===String(v)?'gold':'')).join('')+'</div>';
  const table=ids.filter(i=>r.best.has('d'+i)).map(i=>[i,...r.best.get('d'+i)]).sort((a,b)=>b[1]-a[1]).slice(0,4);
  const top='<div class="rgTop"><h1 id="panelTitle">Firing range</h1><span>Nothing here counts. No Bits, no stats, no mess to clean up.</span>'+button('Leave','range-leave')+'</div>';
  if(res){
    const clockRun=res.t==='clock';
    return top+'<section class="rgResult"><canvas id="rgDuck"></canvas><div><h2>'+(clockRun?res.kills+' down in 30 seconds':'30 down in '+res.score.toFixed(1)+' seconds')+(res.better?' <em>New best!</em>':res.was!==undefined?' <em class="was">Best: '+(clockRun?res.was:res.was.toFixed(1)+'s')+'</em>':'')+'</h2>'+
      stats([['Gun',res.gun],['On target',Math.round(res.acc*100)+'%'],['Headshot kills',Math.round(res.heads*100)+'%'],['Shots',res.shots]])+
      '<blockquote>'+res.say+'<cite>Geoffrey, Range Safety Officer</cite></blockquote></div></section><div class="row">'+button('Change gun','range-back')+button('Again','range-test-'+res.t,'green')+'</div>'
  }
  return top+'<div class="rgCols"><section class="rgGuns"><h2>Gun</h2><div class="rgGrid">'+ids.map(i=>button('<canvas data-gun="'+i+'"></canvas><span>'+g.arsenal[i].name+'</span>','range-gun-'+i,i===gun.id?'gold':'')).join('')+'</div></section>'+
    '<section class="rgMods"><h2>Attachments <button data-op="range-all">'+(gun.mods.length>5?'Take all off':'Fit all')+'</button></h2>'+mods.map(m=>'<button class="rgMod'+(gun.mods.includes(m.key)?' on':'')+'" data-op="range-mod-'+m.key+'" aria-pressed="'+gun.mods.includes(m.key)+'">'+modIcon(m.key)+'<span><b>'+m.name+'</b><small>'+m.description+'</small></span><i></i></button>').join('')+'</section>'+
    '<section class="rgTargets"><h2>Targets</h2><div class="rgZeds">'+rangeTypes.map(([t,n])=>button('<canvas data-zed="'+t+'"></canvas><span>'+n+'</span>','range-type-'+t,t===r.type?'gold':'')).join('')+'</div>'+
      '<label>Targets</label>'+pick(rangeCounts.map(n=>[n,n]),r.type===11?1:r.count,'count')+'<label>Wave strength</label>'+pick(rangeWaves.map(n=>[n,n]),r.wave,'wave')+'<label>Movement</label>'+pick([[0,'Stand still'],[1,'Walk']],+r.walk,'walk')+'</section></div>'+
    '<div class="rgFoot"><div class="rgCompare"><span><b>'+gun.name+'</b>'+num2(sustained(gun)*2.5)+' damage a second with headshots · <b class="n">'+rangeShots(gun)+'</b> headshot'+(rangeShots(gun)===1?' drops':'s drop')+' this '+rangeTypes.find(t=>t[0]===r.type)[1]+'</span>'+
      (table.length?'<ol>'+table.map(([i,d,n])=>'<li'+(i===gun.id?' class="on"':'')+'>'+guns[i].name+(n?' <small>'+n+' of 6</small>':'')+'<b>'+num2(d)+'</b></li>').join('')+'</ol>':'<em>Shoot for a few seconds and your guns are compared here.</em>')+'</div>'+
      (r.again?button('Free practice','range-free','blue')+button((r.again==='clock'?'30 seconds':'30 at once')+' again','range-go','green'):button('30 seconds','range-test-clock','blue')+button('30 at once','range-test-horde','blue')+button('Shoot','range-go','green'))+'</div>'
}
const num2=n=>Math.round(n).toLocaleString('en-GB');
function paintRange(){
  for(const el of panel.querySelectorAll('[data-zed]')){const t=+el.dataset.zed,k={5:.56,11:.36,3:.74,0:.9,1:.96,4:.84,9:.84,2:.84}[t]||.86,prev=c;c=setup(el,84,84,2);try{const z=range.g.makeZombie(0,t,44);Object.assign(z,{look:1,phase:1});zombie(Object.create(range.g,{scale:{value:k*.72},mode:{value:'fight'},foot:{value:()=>79}}),z)}finally{c=prev}}
  const d=$('rgDuck');if(d){const prev=c;c=setup(d,210,230,2);local(96,212,3.4,0,()=>{oval(4,0,30,5,'#0b142460');palArt.duck(1.2,0);earDefenders('#ffd257','#d9952a',1)});c=prev}
}
function rangeAction(op){
  if(op==='open'){const from=overlay==='shop'?'shop':overlay==='locker'?'locker':'playmenu';if(from==='shop'&&(coop||game.mode!=='clear'))return;return openRange(from,from==='shop'?game.gun.id:from==='locker'?storeGun:0)}
  if(!range)return;const r=range,g=r.g,[what,v]=op.split('-'),redo=()=>{fx(700,900,.05,.07,'triangle');renderPanel()};
  if(what==='leave')return endRange();
  if(what==='go'&&r.again)return rangeTest(r.again);
  if(what==='free')r.again=null;
  if(what==='go'||what==='free'){r.result=null;r.fall=r.board=0;rangeClear();r.test=null;return setOverlay('')}
  if(what==='setup'){if(r.test){r.again=r.test;r.test=null;rangeClear()}return setOverlay('range')}
  if(what==='back'){r.result=null;return redo()}
  if(what==='test')return rangeTest(v);
  if(what==='gun'&&g.ammo[v]!==undefined){g.gun=g.arsenal[+v];g.reload=g.cool=0;return redo()}
  if(what==='mod'||what==='all'){
    const all=optionsFor(g.gun.id).map(m=>m.key),has=g.gun.mods,mods=what==='all'?(has.length>5?[]:all):has.includes(v)?has.filter(m=>m!==v):all.includes(v)?[...has,v]:has;
    const now=g.arsenal[g.gun.id]=g.configure(g.gun.id,mods);g.gun=now;g.ammo[now.id]=now.mag;g.reload=0;activeGun=-1;return redo()
  }
  if(what==='type'&&rangeTypes.some(t=>t[0]===+v)){r.type=+v;rangeClear();return redo()}
  if(what==='count'&&rangeCounts.includes(+v)){r.count=+v;rangeClear();return redo()}
  if(what==='wave'&&rangeWaves.includes(+v)){r.wave=g.wave=+v;rangeClear();return redo()}
  if(what==='walk'){r.walk=v==='1';rangeClear();return redo()}
}

// ---------- finaleart.js ----------
// How the last wave looks, sounds and is told, and what comes after it. The rules are in finale.js.
let finSay=null,finShake=[],finSparks=0,finBarKey='',ending=null;
const finGoals=[['Something is opening',''],['Shut the valves','Shoot the red wheels'],['Restore the power','Stand by a box and hold F'],['The last stand','Beat Mother Maggot, shoot the bricks'],['Finish the job','Reach the big button and hold F'],['','']];
// He says it in Duck. The small print is a translation.
function finTalk(quacks,words,time=4.2){finSay={quacks,words,t:0,time};for(let i=0;i<Math.min(3,quacks.split('.').length-1||1);i++)quack(i*.2,.95+Math.random()*.15)}
const finFirst=()=>!stat('wins');
function finNews(d){
  const g=game,S=g.scale,f=g.fin,tell=(q,w,t)=>finTalk(q,w,t),chime=(...n)=>n.forEach((v,i)=>fx(v,v*1.01,.075,.3,'triangle',i*.08));
  switch(d.what){
    case 'open':
      finSay=null;finBarKey='';if(f&&!coop)f.brief=!finFirst()||d.stage>1;shake=9;fx(120,28,.5,2.6,'triangle');fx(500,40,.4,2.4,'noise');fx(70,30,.3,2.8,'sawtooth',.3);
      setTimeout(()=>{if(game===g&&g.fin)tell('Quack.',d.stage>1?'Where were we? Ah, yes. Disaster.':'Right. Slight change of plan.')},coop||!f?.brief?1100:500);break;
    case 'stage':
      finBarKey='';if(d.n<4)announce(finGoals[d.n][0]+'!');
      if(d.n===1){tell('Quack. Quack quack.','Shoot the red wheels. All the wheels are red.');chime(392,523)}
      if(d.n===2){shake=5;fx(900,50,.34,.9,'sawtooth');fx(200,40,.3,1,'square',.1);setTimeout(()=>{if(game===g&&g.fin?.stage===2)tell('Quack!','Nobody panic. I have a torch.',3)},900)}
      if(d.n===3){tell('Quack. Quack.','I will fetch the plug. Keep her busy.');chime(330,440,554)}
      if(d.n===4){finSay=null;announce(touch?'Hold the button!':'Hold F at the button!');tell('Quack quack.','That one. The big one.',3);chime(523,659,784)}
      if(d.n===5)finSlam();break;
    case 'saved':
      // A refresh from here comes back to this stage
      if(coop){if(!coop.guest)coop.keepRun()}else if(!practice&&career.checkpoint?.done===finaleWave-1){career.checkpoint.fin=d.n;persist()}break;
    case 'turn':finShake[d.i]=.16;burst(d.x,d.y,4,['#ff8d6a','#ffd257','#dfe8f4'],150);hitmark=.12;markColor='#ffd257';if(once('valve',55))fx(780+d.k*620,420+d.k*300,.13,.12,'square');break;
    case 'shut':{const v=finValveAt(g,d.i);burst(v.x,v.y,24,['#dff6ff','#b5f252','#fff'],260);ring(v.x,v.y,92*S,'#b5f252',.6,11);pop(v.x,v.y-56*S,'SHUT!','#b5f252',32,1.2);fx(2600,500,.24,.7,'noise');chime(523,784);
      if(d.left)tell('Quack.',['That was almost certainly correct.','Lefty loosey. No. The other one.','One of those was load bearing.'][(d.left+d.i)%3],3.2);else tell('Quack?','Lovely. What does this switch do?',3);break}
    case 'spark':{const b=finBoxAt(g,d.i);burst(b.x,b.y-46*S,5,['#ffe27a','#8fe8ff','#fff'],170);if(once('spark',60))fx(2400,900,.09,.07,'square');break}
    case 'lit':{const b=finBoxAt(g,d.i);ring(b.x,b.y-46*S,110*S,'#ffe27a',.7,12);burst(b.x,b.y-46*S,20,['#ffe27a','#fff7da'],240);pop(b.x+46*S,b.y-104*S,'POWER ON','#ffe27a',26,1.2);fx(180,360,.2,.4,'square');chime(440,660,880);
      tell('Quack.',d.left?['Is that meant to smoke?','I knew it was the fuse. Or the other fuse.','Warmer. Literally.'][(d.left+d.i)%3]:'And there was light. I will send an invoice.',3);break}
    case 'down':burst(d.x,g.foot(d.lane),26,['#8a6238','#b58450','#5d4024'],280);shake=5;fx(400,60,.3,.6,'noise');pop(d.x,g.foot(d.lane)-120*S,'GONE UNDER!','#ffb1d0',28,1.2);if(once('findown',9000))tell('Quack.','She does that.',2.6);break;
    case 'up':burst(d.x,g.foot(d.lane),30,['#8a6238','#b58450','#5d4024'],320);ring(d.x,g.foot(d.lane)-30*S,150*S,'#ff9ad0',.6,14);shake=7;fx(150,52,.26,.8,'sawtooth');fx(420,90,.22,.6,'noise');break;
    case 'bonk':burst(d.x,d.y,14,['#c9593f','#ec8a68','#ffd257'],230);shake=3;fx(230,70,.26,.25,'triangle');fx(900,200,.18,.15,'noise');pop(d.x,d.y-50*S,d.hold?'STALLED!':'CLONK','#ffb45e',26,1);if(d.hold&&once('finstall',6000))tell('QUACK!','Who is throwing things?',2.4);break;
    case 'parked':fx(620,610,.1,.16,'square');fx(620,610,.1,.16,'square',.26);if(f?.queen?.hp>0||coop?.guest)tell('Quack.','Parked. Any time you like.',3);break;
    case 'won':if(coop?.guest)Object.assign(g,{finTime:+d.time||0,kills:+d.kills||0,score:+d.score||0});{tracker.add('wins');tracker.feat('plugged');if(coop)tracker.feat('partners');if(d.again===0)tracker.feat('oneshift');if(d.hits===0)tracker.feat('driver')}g.finClean=d.hits===0;break
  }
}
function finSlam(){
  const g=game,d=finDrain(g);finSay=null;shake=12;nukeLight=settings.calm==='on'?.3:.9;
  for(const [r,t] of [[g.W*.3,.7],[g.W*.6,1],[g.W*.95,1.3]])ring(d.x,d.y,r,'#c9fff4',t,34);
  burst(d.x,d.y,60,['#7fe8d8','#dff6ff','#fff','#8a6238'],520);fx(90,24,.6,1.8,'triangle');fx(1200,30,.7,1.7,'noise');fx(300,60,.3,.8,'square',.05);
  setTimeout(()=>{if(game===g)beginEnding(g)},1700)
}
// ---------- On the ground ----------
function finGround(g){
  const f=g.fin;if(!f)return;const S=g.scale,t=g.time,d=finDrain(g),k=1-(1-f.open)**3,shut=f.stage===5;
  // Pipes first, so everything else sits on top of them
  if(f.valves)f.valves.forEach((v,i)=>{
    const p=finValveAt(g,i),y=g.foot(p.lane)+2*S,mid=finValves[finDuo(g)][i][2].includes(3),X=mid?d.x-d.rx*.8:g.line+(g.W-g.line)*.86;
    for(const [w,col] of [[25,INK],[18,v.shut?'#6d8a68':'#8a6a58'],[5,v.shut?'#a9d29a':'#c49a80']])seg(p.x,y-(w===5?5*S:0),p.x+(X-p.x)*k,y-(w===5?5*S:0),col,w*S);
    if(!mid&&k>.9){oval(X,y,46*S,17*S,'#4b5a6e',INK,4);oval(X,y,34*S,11*S,v.shut?'#7f92a8':'#13202c',INK,2.6);if(v.shut)for(const o of [-18,-6,6,18])seg(X+o*S,y-8*S,X+o*S,y+8*S,INK,2.4*S);else glow(X,y,58*S,'#59efc366')}
  });
  if(k>0){
    c.save();c.translate(d.x,d.y);c.scale(k,k);
    for(let i=0;i<14;i++){const a=i*TAU/14+.2,r=1.1+(i%3)*.09;path('M'+Math.cos(a-.09)*d.rx+' '+Math.sin(a-.09)*d.ry+'L'+Math.cos(a)*d.rx*(r+.12)+' '+Math.sin(a)*d.ry*(r+.16)+'L'+Math.cos(a+.09)*d.rx+' '+Math.sin(a+.09)*d.ry+'Z','#3a2c22',null)}
    oval(0,0,d.rx*1.08,d.ry*1.1,'#4d3a2b',INK,5);
    for(let i=0;i<18;i++){const a=i*TAU/18;c.save();c.translate(Math.cos(a)*d.rx*.98,Math.sin(a)*d.ry*.98);c.rotate(Math.atan2(Math.sin(a)*d.ry,Math.cos(a)*d.rx));rect(-13*S,-17*S,26*S,34*S,i%2?'#8b98a6':'#7a8794',INK,2.6,5);c.restore()}
    oval(0,0,d.rx*.86,d.ry*.85,'#0c1a26',INK,4);
    c.save();c.beginPath();c.ellipse(0,0,d.rx*.86,d.ry*.85,0,0,TAU);c.clip();
    if(shut){oval(0,0,d.rx*.86,d.ry*.85,'#2f8d8a');oval(0,-d.ry*.1,d.rx*.7,d.ry*.6,'#4fb8ad')}
    else{
      const spin=t*(settings.calm==='on'?.6:1.5);glow(0,0,d.rx*.9,'#2fb7a8aa');
      for(let j=0;j<5;j++){c.beginPath();for(let q=0;q<=26;q++){const u=q/26,a=spin+j*TAU/5+u*4.6,r=.9*(1-u*.94);c.lineTo(Math.cos(a)*d.rx*r,Math.sin(a)*d.ry*r)}c.strokeStyle=j%2?'#7ff0dcb0':'#3fb5a6b8';c.lineWidth=(j%2?7:12)*S;c.stroke()}
      oval(0,0,d.rx*.2,d.ry*.2,'#04090f')
    }
    c.restore();
    // What is left of the grating
    for(const [s,a] of [[-1,-.5],[1,.42]]){c.save();c.translate(s*d.rx*.98,-d.ry*.72);c.rotate(a);rect(-52*S,-8*S,104*S,16*S,'#5b6b7e',INK,3.4,4);for(let i=-3;i<4;i++)rect((i*14-3)*S,-22*S,7*S,30*S,'#7f92a8',INK,2.2,2);c.restore()}
    c.restore()
  }
  f.valves?.forEach((v,i)=>valveArt(g,v,i,k));
  if(f.stage>0||k>.9)finBoxes[finDuo(g)].forEach((b,i)=>boxArt(g,f,i));
  if(f.stage===4||f.stage===5)buttonArt(g,f);
  const m=finMound(f);if(m){const y=g.foot(0)+(g.foot(1)-g.foot(0))*m[0];if(once('digs',70))burst(m[1]+20*S,y,3,['#8a6238','#5d4024'],110);moundArt({...g,foot:()=>y,time:t,scale:S*1.7},{x:m[1],lane:0,flash:0,dig:{t:3}})}
}
const finMound=f=>f.queen?.dive&&f.queen.hp>0?[f.queen.dive.row,f.queen.x]:f.mound||null;
function valveArt(g,v,i,k){
  if(k<.6)return;const S=g.scale,p=finValveAt(g,i),j=finShake[i]>0?Math.sin(g.time*90)*3*S:0;finShake[i]=Math.max(0,(finShake[i]||0)-.016);
  const base=g.foot(p.lane),grow=clamp((k-.6)/.4,0,1);oval(p.x,base+3*S,36*S,10*S,'#0d2d3090');
  local(p.x,base,S*grow,0,()=>{path('M-15 2L-11 -40H11L15 2Z','#5b6b7e',INK,3.6);rect(-19,-4,38,11,'#4b5a6e',INK,3.4,3);rect(-6,-52,12,20,'#8ea0b3',INK,3,2)});
  if(!v.shut&&game.fin===g.fin&&g.fin.stage===1)glow(p.x,p.y,78*S,'#ff503c'+(Math.sin(g.time*6)>0?'66':'44'));
  local(p.x+j,p.y,S*grow,v.turn*TAU*1.6+j*.02,()=>{const col=v.shut?'#7bc04a':'#e8432e',lit=v.shut?'#c3f58a':'#ff8d6a';c.beginPath();c.arc(0,0,25,0,TAU);paint(null,INK,14);c.beginPath();c.arc(0,0,25,0,TAU);paint(null,col,8);for(let q=0;q<5;q++){const a=q*TAU/5;seg(0,0,Math.cos(a)*24,Math.sin(a)*24,INK,9);seg(0,0,Math.cos(a)*24,Math.sin(a)*24,col,4.6)}c.beginPath();c.arc(0,0,25,-2.6,-1.2);paint(null,lit,3);dot(0,0,8,'#ffd257',INK,3)});
  if(!v.shut&&v.turn>0){c.beginPath();c.arc(p.x,p.y,40*S,-PI/2,-PI/2+TAU*v.turn);paint(null,INK,11*S);c.beginPath();c.arc(p.x,p.y,40*S,-PI/2,-PI/2+TAU*v.turn);paint(null,'#b5f252',6*S)}
}
function boxArt(g,f,i){
  const S=g.scale,b=finBoxAt(g,i),on=f.boxes[i]>=1,live=f.stage===2&&!on,x=b.x-14*S,y=b.y+2*S;
  if(f.stage===1&&g.mode==='fight'&&!on)c.globalAlpha=.92;
  oval(x,y,32*S,8*S,'#0d2d3080');if(on&&f.stage>=2)glow(x,y-88*S,95*S,'#ffe27a88');
  local(x,y,S,0,()=>{
    rect(-4,-104,8,46,'#4b5a6e',INK,3,2);path('M-15 -98Q0 -126 15 -98Z',on?'#ffe27a':live?'#5d4a4a':'#8fa0b5',INK,3.4);
    rect(-24,-68,48,66,on?'#4f8a5e':'#6a7788',INK,4,5);rect(-18,-62,36,42,'#1b2738',INK,2.6,3);
    path('M4 -60L-9 -39H-1L-5 -23L10 -44H2Z',on?'#ffe27a':live?'#ff8a4a':'#8794a5',INK,2.4);rect(-17,-16,34,6,'#0f1a28',null,0,3);if(f.boxes[i]>0)rect(-17,-16,34*f.boxes[i],6,'#b5f252',null,0,3);
    if(live){const a=Math.sin(g.time*23+i*2);if(a>.55){line('M-22 -66l-9 -8l4 -5l-10 -9','#8fe8ff',2.6);line('M22 -40l10 -5l-1 -7l9 -5','#ffe27a',2.6)}}
  });c.globalAlpha=1
}
function buttonArt(g,f){
  const S=g.scale,b=finButtonAt(g,f),down=f.stage===5?1:clamp(f.press,0,1)*.6,pulse=Math.sin(g.time*7);
  oval(b.x,b.y+4*S,62*S,17*S,'#0d2d3090');glow(b.x,b.y-26*S,(120+pulse*14)*S,'#ff503c88');
  local(b.x,b.y,S,0,()=>{
    path('M-52 4L-44 -22H44L52 4Q0 20 -52 4Z','#ffd257',INK,4);c.save();c.beginPath();c.moveTo(-52,4);c.lineTo(-44,-22);c.lineTo(44,-22);c.lineTo(52,4);c.quadraticCurveTo(0,20,-52,4);c.clip();for(let i=-4;i<5;i++)path('M'+(i*24-6)+' 16L'+(i*24+8)+' -24H'+(i*24+20)+'L'+(i*24+6)+' 16Z','#1b2436',null);c.restore();path('M-52 4L-44 -22H44L52 4Q0 20 -52 4Z',null,INK,4);
    oval(0,-22,40,12,'#4b5a6e',INK,3.6);const y=-30+down*9;path('M-31 '+(y+8)+'V'+(y-6)+'Q0 '+(y-28)+' 31 '+(y-6)+'V'+(y+8)+'Q0 '+(y+20)+' -31 '+(y+8)+'Z','#e8432e',INK,4);oval(-7,y-9,14,5,'#ff9a80')
  });
  if(f.press>0&&f.stage===4){c.beginPath();c.arc(b.x,b.y-30*S,62*S,-PI/2,-PI/2+TAU*Math.min(1,f.press));paint(null,INK,13*S);c.beginPath();c.arc(b.x,b.y-30*S,62*S,-PI/2,-PI/2+TAU*Math.min(1,f.press));paint(null,'#b5f252',7*S)}
  if(f.stage===4){const y=b.y-(96+Math.abs(Math.sin(g.time*4))*12)*S;local(b.x,y,S,0,()=>path('M-17 -16H17L0 12Z','#ffd257',INK,4))}
}
// ---------- In front of everyone ----------
// Pulled down over the top of his head, with the brim just clear of his eye
const hardHat=()=>{path('M8.500 -48Q8 -64.500 21.500 -65Q35.500 -64.500 35.500 -48Q22 -53 8.500 -48Z','#ffd257',INK,2.7);path('M17 -64Q15.500 -57 16.500 -50.500M26.500 -64Q28.500 -57 28 -50.500',null,'#d9952a',2);line('M12 -53Q12.500 -58 14 -60','#fff3b8',1.8);path('M5 -45.500Q4 -48.500 7.500 -49.200Q22 -54.500 37 -49.400L42.500 -47.700Q43 -46 40.500 -46.200Q22 -51 5 -45.500Z','#ffe58f',INK,2.4)};
function plugArt(s,a=0,wet=0){local(0,0,s,a,()=>{path('M-58 -20H58L42 26Q0 38 -42 26Z','#39465a',INK,5);oval(0,-20,58,17,'#53647c',INK,4.6);oval(0,-22,38,9,'#6e8199');path('M-13 -24V-40Q-13 -52 0 -52Q13 -52 13 -40V-24',null,INK,12);path('M-13 -24V-40Q-13 -52 0 -52Q13 -52 13 -40V-24',null,'#c3cfdb',6);flat('M-48 -6L-38 20Q-32 23 -26 25L-34 -2Z','#53647c')})}
function truckArt(g,f){
  const S=g.scale*1.12,p=finTruckAt(g,f),d=finDrain(g),t=g.time,roll=f.stall>0||f.arrived?0:1,bump=roll*Math.sin(t*16)*1.6,gag=f.arrived?f.gag*(f.brief?2:1):0;
  // The crane swings round, lowers it, and it does not fit
  const swing=clamp(gag/1.1,0,1),ease=swing*swing*(3-2*swing),hx=p.x+(-34+ease*0)*S,turn=f.stage>=4?1:clamp((gag-3.7)/.7,0,1),dropAt=clamp((gag-1.1)/.45,0,1),fit=f.stage===5?clamp(f.t/.16,0,1):0;
  const from={x:p.x-30*S,y:p.y-86*S},over={x:d.x,y:d.y-(150-dropAt*dropAt*92)*S},lift=turn>0&&turn<1?Math.sin(turn*PI)*70*S:0,X=from.x+(over.x-from.x)*ease,Y=from.y+(over.y-from.y)*ease-Math.sin(ease*PI)*60*S-lift+fit*48*S,angle=(1-turn)*PI*ease+(gag>1.55&&gag<2.1?Math.sin(gag*40)*.05:0);
  if(ease<.02){oval(p.x,p.y+3*S,82*S,14*S,'#0d2d3088')}else{oval(p.x,p.y+3*S,82*S,14*S,'#0d2d3088');if(!fit)oval(d.x,d.y,70*S,20*S,'#04090f66')}
  local(p.x,p.y+bump*.5,S,0,()=>{
    rect(-74,-34,112,16,'#c98a1e',INK,4,4);path('M34 -20V-62Q36 -70 46 -70H58Q68 -70 71 -60L76 -42V-20Z','#ffc53d',INK,4);path('M44 -42V-58Q45 -62 50 -62H57Q62 -62 64 -56L67 -42Z','#bfeaff',INK,3);rect(-78,-24,156,11,'#e0a02c',INK,3.6,4);dot(77,-27,5,'#fff3b8',INK,2.6);
    for(const x of [-50,48]){dot(x,-9,14,'#26303f',INK,4);dot(x,-9,6,'#aab6c4',INK,2.4);const a=roll*t*9;seg(x,-9,x+Math.cos(a)*6,-9+Math.sin(a)*6,INK,2)}
    seg(-14,-32,-14,-104,INK,13);seg(-14,-32,-14,-104,'#e0a02c',7);
    // Geoffrey drives from the roof. The cab is for his clipboard
    local(46,-68,1.08,0,()=>{palArt.duck(t,0);hardHat()});rect(-70,-42,22,9,'#1b2436',null,0,2);label('GDS',-59,-25.500,10,'#1b2436',null);
    if(roll)for(let i=0;i<3;i++){const k=(t*1.6+i/3)%1;c.globalAlpha=(1-k)*.5;dot(-84-k*34,-20-k*22,4+k*9,'#cfd8e4');c.globalAlpha=1}
    if(f.stall>0){const w=Math.sin(t*20)*2;local(-4+w,-124,1,0,()=>{path('M0 -22L22 14H-22Z','#ffb45e',INK,4);label('!',0,2,24,INK,null)})}
  });
  const tip={x:p.x-14*S,y:p.y-104*S};seg(tip.x,tip.y,X,Y-58*S,INK,8*S);seg(tip.x,tip.y,X,Y-58*S,'#e0a02c',4*S);seg(X,Y-58*S,X,Y-40*S,INK,3*S);
  c.save();if(fit){c.beginPath();c.rect(0,0,g.W,d.y+2*S);c.ellipse(d.x,d.y+2*S,66*S,17*S,0,0,PI);c.clip()}local(X,Y,1,0,()=>plugArt(S*(.82+ease*.55),angle));c.restore();
  if(gag>1.5&&gag<1.62&&once('clunk',900)){shake=4;fx(120,60,.34,.3,'triangle');fx(700,200,.2,.16,'noise');pop(d.x,d.y-120*S,'CLUNK','#dfe8f4',34,1)}
  if(gag>1.9&&gag<3&&f.stage===3&&once('dots',6000))finTalk('...','...',1.3);
  if(gag>3.2&&f.stage===3&&once('wayup',6000))finTalk('Quack.','Other way up.',2.6)
}
const finGeoffrey=g=>({x:g.line*.74,y:g.foot(6)+13*g.scale});
function finAbove(g,dt){
  const f=g.fin;if(!f){finSay=null;return}const S=g.scale,t=g.time;
  if(f.stage===1&&f.valves.every(v=>!v.turn))f.valves.forEach((v,i)=>{const p=finValveAt(g,i),y=p.y-(62+Math.abs(Math.sin(t*4))*9)*S;local(p.x,y,S,0,()=>{path('M-14 -14H14L0 9Z','#ffd257',INK,3.4);label('SHOOT',0,-27,18,'#ffd257',INK,5)})});
  if(f.stage>=3)truckArt(g,f);
  for(const b of g.globs)if(b.truck&&!b.gone)brickArt(b.x,b.y,S*1.7,-b.t*11);
  // Until the last stage he directs operations from the road
  let at=finGeoffrey(g);
  if(f.stage<3){const flash=f.stage===2&&f.t>.9&&f.t<4;professor(at.x,at.y,S*1.6,t,{pointer:false,talk:!!finSay});local(at.x,at.y,S*1.6,0,()=>{hardHat();
      if(f.stage===2&&f.t>.9&&f.t<4){const a=f.t<2.7?-2.7:-.2;local(2,-20,1,a,()=>{rect(0,-4,20,8,'#e8432e',INK,2.4,2);rect(18,-6,7,12,'#c3cfdb',INK,2.4,2)})}
      else local(-9,-13,.86,PI+.16,()=>{rect(-13,-2,26,30,'#a5693a',INK,2.6,2);rect(-10,2,20,23,'#fffaf0',INK,1.4);line('M-6 8H6M-6 13H4M-6 18H6','#8fa0b5',1.6);rect(-5,-5,10,6,'#aab6c4',INK,2,1)})})}
  else{const p=finTruckAt(g,f);at={x:p.x+58*S,y:p.y-46*S}}
  if(finSay){finSay.x=at.x;finSay.y=at.y}
}
// What he says goes over the darkness, and beside him while he is on our side, so it never covers anybody
function finSpeech(g,dt){
  const f=g.fin,s=finSay,S=g.scale;
  // His torch, which starts off pointing the wrong way
  if(f?.stage===2&&f.t>.9&&f.t<4&&!(f.t>1&&f.t<1.12)){const o=finGeoffrey(g),wrong=f.t<2.7;local(o.x,o.y,S*1.6,0,()=>local(2,-20,1,wrong?-2.7:-.2,()=>{for(const [w,a] of [[1,.2],[.55,.3]]){c.globalAlpha=a;path('M24 -5L128 '+-30*w+'Q138 0 128 '+30*w+'L24 5Z','#fff3b0',null)}c.globalAlpha=1}))}
if(!f||!s||s.x===undefined)return;s.t+=dt;if(s.t>s.time){finSay=null;return}
  if(!touch&&s.x<g.line)finBubble(s.x+(f.stage<3?56:74)*S,Math.min(g.H-10*S,s.y+34*S),S,s,true);else finBubble(clamp(s.x,190*S,g.W-190*S),s.y-(f.stage<3?92:86)*S,S,s)
}
function finBubble(x,y,S,s,beside){
  const k=Math.min(1,s.t*7),lines=[];c.font='700 19px Nunito, sans-serif';let row='';for(const w of s.words.split(' ')){if(row&&c.measureText(row+' '+w).width>292){lines.push(row);row=w}else row=row?row+' '+w:w}lines.push(row);
  const h=46+lines.length*23,w=Math.max(150,...lines.map(l=>c.measureText(l).width+44));y=Math.max(h*S+8,y);if(beside)x+=(w/2+18)*S;
  local(x,y,S*(.9+k*.1),0,()=>{c.globalAlpha=k;beside?path('M'+(4-w/2)+' '+(-h+8)+'L'+(-w/2-17)+' '+(-h+20)+'L'+(4-w/2)+' '+(-h+32)+'Z','#fffaf0',INK,3.6):path('M-11 -4L4 15L15 -4Z','#fffaf0',INK,3.6);rect(-w/2,-h,w,h,'#fffaf0',INK,3.8,14);beside?rect(-w/2-1,-h+12,6,16,'#fffaf0'):rect(-9,-8,22,6,'#fffaf0');label('"'+s.quacks+'"',0,-h+19,21,'#c93a32',null);c.font='700 19px Nunito, sans-serif';c.fillStyle='#1b2436';c.textAlign='center';lines.forEach((l,i)=>c.fillText(l,2,-h+43+i*23));c.globalAlpha=1})
}
// The power is out. Your torch, their eyes, and a lane at a time as the lamps come back
const finDark=g=>!!g.fin&&g.fin.stage===2&&g.fin.boxes.some(b=>b<1)&&g.fin.t>.25;
function finLamps(g,hole){
  const f=g.fin,S=g.scale;if(!f)return;
  finBoxes[finDuo(g)].forEach(([,lanes],i)=>{const b=finBoxAt(g,i);hole(b.x-14*S,b.y-70*S,(f.boxes[i]>=1?230:90+70*Math.max(0,Math.sin(g.time*23+i*2)))*S,f.boxes[i]>=1?1:.7);if(f.boxes[i]>=1)for(const l of lanes)for(let x=g.W*.12;x<g.W+60;x+=150*S)hole(x,g.foot(l)-34*S,170*S,.95)});
  const d=finDrain(g),o=finGeoffrey(g);hole(d.x,d.y,d.rx*1.25,.55);hole(o.x+4*S,o.y-44*S,118*S,.92)
}
// ---------- The bar at the top ----------
function finBar(){
  const g=game,f=g.fin,on=!!f&&g.mode==='fight';stage.classList.toggle('finale',on);if(!on){finBarKey='';return}
  const at=f.stage>=3?3:Math.max(1,f.stage||f.goal||1),n=f.stage===1?f.valves.filter(v=>v.shut).length+' / '+f.valves.length:f.stage===2?f.boxes.filter(b=>b>=1).length+' / '+f.boxes.length:'',go=f.stage===3?Math.round(f.drive*100):-1,q=f.stage===3?g.enemies.find(z=>z.k.boss&&z.hp>0):null,hp=q?Math.ceil(100*q.hp/q.hpMax):0,held=f.stage===3&&f.stall>0&&!f.arrived,key=[f.stage,n,go,hp,touch,held].join();
  if(key===finBarKey)return;finBarKey=key;const [title,hint]=finGoals[f.stage]||['',''];
  $('finBar').innerHTML='<b>Operation: Plug It</b><ol>'+[1,2,3].map(i=>'<li class="'+(i<at||f.stage>=4?'done':i===at&&f.stage?'now':'')+'"></li>').join('')+'</ol><strong>'+title+(n?' <em>'+n+'</em>':'')+'</strong><span>'+(touch?hint.replace('hold F','hold the button on screen').replace('Reach the big button and hold the button on screen','Reach the big red button and hold on'):hint)+'</span>'+(go>=0?'<div class="finBars"><small>Mother</small><i class="hp"><u style="width:'+hp+'%"></u></i><small>Truck</small><i class="'+(held?'held':'')+'"><u style="width:'+go+'%"></u>'+(held?'<q>Stalled!</q>':'')+'</i></div>':'')
}
// ---------- Afterwards ----------
const endSkip=()=>stat('wins')>1||ending?.t>3;
function beginEnding(g){
  if(ending||practice)return;const el=$('ending');ending={g,t:0,card:false,first:finFirst(),solo:!coop,look:{...(coop?myLook(coop.seat):career.outfit)},mate:coop?coop.who[1-coop.seat]?.outfit:null,wall:g.outfit?.bags,said:new Set(),bits:[]};
  el.hidden=false;el.innerHTML='<canvas></canvas><button id="endSkip" hidden>Skip</button><div id="endCard" hidden></div>';stage.classList.add('ended');release();keys.clear();fireHeld=false
}
function endCard(){
  const e=ending,g=e.g,el=$('endCard');e.card=true;$('endSkip').hidden=true;el.hidden=false;
  el.innerHTML='<h1>Wave 30 <em>cleared!</em></h1><p>'+(e.first?'You have finished Corpse Control. Most people do not.':'You have done it again. Geoffrey has put up a shelf.')+(g.finClean?' <b>Not one brick hit the truck. Geoffrey says he told you.</b>':'')+'</p>'+stats([['Operation time',Math.floor((g.finTime||0)/60)+':'+String(Math.floor((g.finTime||0)%60)).padStart(2,'0')],[e.mate?'Team kills':'Kills',fmt(g.kills)],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    (e.solo?'<div class="endPick"><div>'+button('Take the win','end-bank','gold')+'<small>Bank everything and go home</small></div><div>'+button('Keep going','end-on','green')+'<small>You have already won. The rest is extra</small></div></div>':'<div class="row">'+button('Continue','end-on','green')+'</div><p class="fine">You have already won. Everything from here is extra.</p>')
}
function endAction(op){
  if(!ending)return;const e=ending;
  if(op==='skip'){if(endSkip())e.t=Math.max(e.t,11.4);return}
  if(e.card&&e.t<e.cardAt+.5)return;
  ending=null;$('ending').hidden=true;$('ending').innerHTML='';stage.classList.remove('ended');frozen=false;armedAt=performance.now()+300;
  if(op==='bank'&&!coop&&game===e.g&&game.mode==='clear'){retired=true;countEnd(false);game.mode='over';bankRun();setOverlay('summary');calmClicks(350)}
  else{if(overlay)renderPanel();fx(600,900,.08,.12,'triangle')}
}
let endArt=null;
// What is on the other side of the water
function drawEnding(dt){
  const e=ending;if(!e)return;e.t+=dt;const t=e.t,W=game.W,H=game.H,el=$('ending').firstElementChild,calm2=settings.calm==='on';
  if(e.w!==W||e.h!==H||!e.cx){e.w=W;e.h=H;e.cx=setup(el,W,H,Math.min(window.devicePixelRatio||1,1.5))}
  $('endSkip').hidden=e.card||!endSkip()||t>11;const cue=(at,k,fn)=>{if(t>=at&&!e.said.has(k)){e.said.add(k);fn()}},prev=c;c=e.cx;
  c.clearRect(0,0,W,H);const inK=clamp(t/1.3,0,1);c.globalAlpha=inK;
  if(t<11.4){
    rect(0,0,W,H,grad(0,H,['#0d3a44','#14626a','#0b2f3a']));
    // The far bank, seen in the water: upside down at first, and then, well, other way up
    const k=.75,w=Math.ceil(W*k),h=Math.ceil(H*k);if(!endArt||endArt.width!==w||endArt.height!==h){endArt=document.createElement('canvas');endArt.width=w;endArt.height=h}
    const q=endArt.getContext('2d');q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,w,h);q.lineJoin=q.lineCap='round';q.setTransform(k,0,0,k,0,0);
    const spin=clamp((t-3.1)/.95,0,1),half=PI*(1-spin*spin*(3-2*spin)),near=1+Math.sin(spin*PI)*.12;c=q;q.save();q.translate(W/2,H/2);q.rotate(half);q.scale(near,near);q.translate(-W/2,-H/2);otherSide(e,W,H,t);q.restore();c=e.cx;
    const clear=clamp((t-1.2)/1.5,0,1)*(1-clamp((t-10.1)/.4,0,1)),amp=(calm2?.4:1)*((1-clear)*16+(1-spin)*7+1.6+(t>9.1?Math.min(1,(t-9.1)*1.6)*46:0)),n=Math.ceil(h/2);c.globalAlpha=clear;
    for(let i=0;i<n;i++){const y=i*2/h*H;c.drawImage(endArt,0,i*2,w,2,Math.sin(y*.019+t*2.3)*amp+Math.sin(y*.047-t*1.7)*amp*.4,y,W,2/k+.8)}
    c.globalAlpha=1;for(let i=0;i<9;i++){const r=((t*52+i*110)%990);c.globalAlpha=.22*(1-r/990)*(t<3||t>9?1:.35);oval(W/2,H*.52,r,r*.42,null,'#c9fff4',4)}c.globalAlpha=1;
    const edge=c.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.62);edge.addColorStop(0,'rgba(4,14,22,0)');edge.addColorStop(1,'rgba(4,14,22,.86)');rect(0,0,W,H,edge);
    const black=clamp((t-10.4)/.4,0,1);if(black)rect(0,0,W,H,'rgba(4,9,15,'+black+')');
    cue(.2,'hush',()=>{fx(220,140,.1,2.2,'sine');fx(1800,300,.05,1.6,'noise')});cue(1.8,'hum',()=>[220,277,330].forEach((f,i)=>fx(f,f*1.004,.05,3.4,'sine',i*.25)));cue(3.1,'turn',()=>{fx(300,900,.09,.9,'sine');fx(1500,500,.07,.8,'noise')});cue(5,'wave',()=>{fx(880,1320,.05,.25,'sine');fx(1100,1650,.04,.25,'sine',.3)});cue(6.7,'duck',()=>quack(0,.62));cue(8.9,'pull',()=>{fx(300,60,.3,1.2,'triangle');for(let i=0;i<6;i++)fx(420-i*40,160,.14,.13,'sine',.15+i*.16)})
  }else{
    const k=t-11.4,S=Math.min(W/1440,H/810);
    rect(0,0,W,H,grad(0,H,['#1c2a5c','#5d4a8f','#ff9d6b']));c.save();c.translate(W/2,H*.62);c.rotate(calm2?0:k*.06);for(let i=0;i<14;i++){c.rotate(TAU/14);flat('M0 0L'+W+' -70L'+W+' 70Z',i%2?'#ffffff14':'#ffe27a1c')}c.restore();
    path('M0 '+H*.8+'Q'+W*.5+' '+H*.72+' '+W+' '+H*.8+'V'+H+'H0Z','#4c7a3f',null);rect(0,H*.86,W,H*.14,'#3b6533');
    const jump=i=>Math.abs(Math.sin(k*5+i*1.4))*(calm2?6:26)*S,x0=e.mate?.3:.36,y=H*.9;
    const hop=(o,x,i,face)=>endPerson(o,W*x,y-jump(i),2.5*S,face,k,[-2.15+Math.sin(k*9+i)*.25,41],-300);
    if(!e.bits.length)e.bits=Array.from({length:calm2?30:120},(_,i)=>({x:Math.random(),y:-Math.random()*1.4,s:.12+Math.random()*.16,r:Math.random()*6,c:['#ffd257','#b5f252','#ff7fb0','#7fd0ff','#ff8a4a'][i%5]}));
    for(const b of e.bits){const Y=((b.y+k*b.s)%1.25+1.25)%1.25-.1;local((b.x+Math.sin(k*2+b.r)*.012)*W,Y*H,S,b.r+k*3,()=>rect(-7,-4,14,8,b.c,null))}
    if(!e.card||W/H>1.2){hop(e.look,e.card?.1:x0,0,1);if(e.mate)hop(e.mate,e.card?.9:.7,1,-1);local(W*(e.card?(e.mate?.5:.88):e.mate?.5:.62),(e.card&&e.mate?H*.985:y)-jump(2)*(e.card&&e.mate?.1:.6),(e.card&&e.mate?2:3.4)*S,0,()=>{palArt.duck(k,0);hardHat()})}
    if(!e.card){const p=Math.min(1,k*3.2),z=1+(1-p)**2*1.6;c.globalAlpha=p;local(W/2,H*.26,S*z,-.03,()=>{label('WAVE 30',0,-46,120,'#fff7da',INK,20);label('CLEARED!',0,56,120,'#b5f252',INK,20)});c.globalAlpha=1}
    cue(11.4,'sting',()=>[[523,0],[523,.16],[523,.32],[698,.48],[880,.8],[784,1.02],[1047,1.24]].forEach(([f,at])=>{fx(f,f,.12,.42,'triangle',at);fx(f*1.5,f*1.5,.06,.4,'square',at);fx(f/2,f/2,.14,.44,'triangle',at)}));
    if(t>14.6&&!e.card){e.cardAt=t;endCard()}
  }
  c=prev;c.globalAlpha=1
}
function endPerson(o,x,y,s,face,t,reach,aim){
  c.save();c.translate(x,y);c.scale(face,1);oval(0,5,64*s/2,12*s/2,'#1d1f2a80');
  const v=Object.create(game,{outfit:{value:{...o,pal:'none'}},scale:{value:s},time:{value:t},reload:{value:0},kick:{value:0},daze:{value:0},portrait:{value:!!reach},player:{value:{x:0,y:0,step:0,walk:0}},aim:{value:{x:900,y:aim??-40}},mode:{value:'ready'},gun:{value:game.configure(2,[])},reach:{value:reach}});player(v);c.restore()
}
function otherSide(e,W,H,t){
  const S=H/810,y=H*.86;rect(-W*.3,-H*.2,W*1.6,H*1.4,grad(0,H*.8,['#3a1c44','#a5475a','#ffb27a']));dot(W*.2,H*.27,70*S,'#ffe9c0');dot(W*.2,H*.27,96*S,'#ffe9c033');
  path('M'+-W*.3+' '+H*.64+'Q'+W*.2+' '+H*.5+' '+W*.45+' '+H*.61+'T'+W*1.3+' '+H*.57+'V'+H*1.3+'H'+-W*.3+'Z','#6d3350',null);for(let i=0;i<9;i++)path('M'+(W*(.02+i*.125))+' '+H*.7+'l'+34*S+' '+-150*S*(1+(i%3)*.2)+'l'+34*S+' '+150*S*(1+(i%3)*.2)+'Z','#4c2440',null);
  rect(-W*.3,H*.7,W*1.6,H*.7,'#74603c');rect(-W*.3,H*.7,W*1.6,9*S,'#96804f');
  // Their wall, and what is left of the evening
  for(let r=0;r<4;r++)for(let i=0;i<2+(r+1)%2;i++)local(W*.83+(i*74-74+(r%2)*37)*S,y+(12-r*36)*S,S*1.3,0,()=>{rect(-33,-17,66,34,'#d9ae72',INK,4,13);line2(-20,-6)});
  const turn=t>4.7,wave=t>5&&t<8.2,other=e.mate||otherOne(e.look.survivor);
  endPerson(other,W*.62,y+22*S,2.75*S,1,t,undefined,60);
  endPerson(e.look,W*.3,y+44*S,3.1*S,1,t,wave?[-2.2+Math.sin(t*10)*.32,41]:undefined,turn?-40:80);
  const up=clamp((t-7)/.5,0,1);oval(W*.47,y+62*S,62*S,12*S,'#1d1f2a80');local(W*.47,y+60*S,3.5*S,0,()=>{c.scale(t>6.6?1:-1,1);palArt.duck(t,0);if(up>0)local(0,-70*(1-up)*(1-up),1,(1-up)*-.8,()=>hardHat())});
  if(t>8.4){const pull=clamp((t-8.9)/.25,0,1),X=W*.47+118*S,drop=clamp((t-8.4)/.3,0,1);for(const [w,col] of [[8,INK],[4,'#c3cfdb']])seg(X,-H*.2,X,(y-250*S)*drop+pull*44*S,col,w*S);dot(X,(y-240*S)*drop+pull*44*S,17*S,'#e8432e',INK,4.5*S)}
}
function line2(x,y){line('M'+x+' '+y+'q10 5 22 2','#b58450',2.6)}
document.getElementById('ending').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return ending&&!ending.card?endAction('skip'):0;endAction(b.id==='endSkip'?'skip':(b.dataset.op||'').replace('end-',''))});
// ---------- How close you are ----------
function finStrip(w){
  if(game.daily)return '';const say={10:'One third of the way',20:'Ten waves to go',25:'Final preparations',29:'Last shop before the finale'}[w];if(!say||w>=finaleWave)return '';
  return '<div class="finStrip'+(w===29?' last':'')+'"><b>'+w+' / 30</b><i><u style="width:'+w/.3+'%"></u></i><span>'+say+'</span>'+(w===29?'<p>Repair the barricade and stock up. Take as long as you like.</p>':'')+'</div>'
}

// ---------- render.js ----------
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
// Player settings: what each one is called and what it can be. The screen is laid out in settingGroups.
const onOff=[['on','On'],['off','Off']];
const settingList=[
  ['shake','Screen shake',[['full','Full'],['low','Reduced'],['off','Off']]],
  ['calm','Reduce flashing',onOff],
  ['fps','FPS counter',onOff],
  ['numbers','Damage numbers',onOff],
  ['progress','Challenge tracker',[['corner','Corner'],['player','Above you'],['off','Off']]],
  ['toasts','Unlock notifications',onOff],
  ['hints','Control hints',onOff],
  ['blur','Auto-pause',onOff,'when you click away'],
  ['stats','Anonymous stats',onOff,'helps balance the game'],
  ['touch','Touch controls',[['auto','Auto'],['on','On'],['off','Off']]],
  ['cross','Size',[['small','Small'],['medium','Medium'],['large','Large']]],
  ['colour','Colour',[['cream','White'],['green','Green'],['cyan','Cyan'],['pink','Pink'],['red','Red']]],
  ['sfxMute','',onOff],['musicMute','',onOff]
];
const levels3=[['master','Master volume'],['volume','Sound effects'],['music','Music']];
const settingGroups=[[['Audio',['master','volume','music']],['Crosshair',['cross','colour','preview']]],[['Display',['screen','shake','calm','fps']],['Gameplay',['numbers','progress','toasts','hints','blur','stats','touch']]]];
const crossColours={cream:'#fffde7',green:'#a6ff4d',pink:'#ff7fb8',cyan:'#6ff2ff',red:'#ff6a5c'};
const freshSettings={master:100,volume:100,music:40,sfxMute:'off',musicMute:'off',calm:'off',shake:'full',numbers:'on',progress:'corner',toasts:'on',hints:'on',cross:'medium',colour:'cream',touch:'auto',blur:'on',fps:'off',stats:'on'};
const settings={...freshSettings};
try{
  const saved=JSON.parse(localStorage.getItem('corpsecontrol.settings.v1'))||{};
  for(const [key,,choices] of settingList){
    if(choices?.some(c=>c[0]===saved[key]))settings[key]=saved[key];
  }
  for(const key of ['master','volume','music'])if(Number.isInteger(saved[key]))settings[key]=Math.max(0,Math.min(100,saved[key]));
}catch{}
function saveSettings(){try{localStorage.setItem('corpsecontrol.settings.v1',JSON.stringify(settings))}catch{}if(typeof countTell==='function')countTell()}
function wantsTouch(){
  if(phoneOnly())return true;if(settings.touch!=='auto')return settings.touch==='on';
  return matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
}
// How loud each channel is right now, from 0 to 1, with its own mute and the master taken in
const loud=key=>settings[key+'Mute']==='on'||key==='volume'&&settings.sfxMute==='on'?0:settings[key]/100*settings.master/100;
// Only a laptop with a touch screen has anything to choose
const phoneOnly=()=>matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;
const canTouch=()=>matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0;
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

// ---------- bugs.js ----------
// Report a bug. It goes to a small service that passes it on to the person who makes the game.
// What goes along is listed on the screen: nothing that says who you are.
const lastErrors=[];let bugNote='',bugText='',bugBusy=false,bugDone=false;
window.addEventListener('error',e=>{if(e.message&&lastErrors.length<4)lastErrors.push(String(e.message).slice(0,140)+(e.lineno?' @'+e.lineno+':'+e.colno:''))});
window.addEventListener('unhandledrejection',e=>{if(lastErrors.length<4)lastErrors.push('promise: '+String(e.reason?.message||e.reason).slice(0,120))});
function bugFacts(){
  const g=game,ua=navigator.userAgent,browser=(ua.match(/(Edg|OPR|Firefox|CriOS|Chrome|Version)\/(\d+)/)||[])[0]||'unknown',os=(ua.match(/Windows|Mac OS X|iPhone|iPad|Android|Linux|CrOS/)||['unknown'])[0];
  return {version,mode:coop?'Duo, '+(coop.guest?'joined':'hosting')+(coop.ping?', '+coop.ping+' ms':''):g.daily?'Daily':'Solo',wave:String(g.mode==='clear'?g.done+' cleared':g.wave+' '+g.mode),gun:g.gun.name,screen:innerWidth+'x'+innerHeight+(touch?' touch':''),browser:browser.replace('Version','Safari').replace('Edg','Edge').replace('OPR','Opera')+' on '+os,place:placeOf(),errors:lastErrors.join(' | ')}
}
function bugHTML(){
  if(bugDone)return closeButton+'<h1 id="panelTitle">Report received</h1><canvas id="deskArt" data-done="1"></canvas><p>Geoffrey has opened an investigation.</p><div class="row">'+button('Back','close','green')+'</div>';
  return closeButton+'<h1 id="panelTitle">Report a bug</h1><canvas id="deskArt" data-bug="1"></canvas><p>What went wrong, and what were you doing at the time?</p><textarea id="bugBox" maxlength="600" rows="5" placeholder="For example: I bought the AK-47 and it vanished when the wave started." aria-label="What happened">'+bugText.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</textarea>'+
    (bugNote?'<p class="bugNote">'+bugNote+'</p>':'')+'<div class="row">'+button(bugBusy?'Sending...':'Send report','bug-send','green',bugBusy)+'</div><p class="fine">Also sent: game version, solo or duo, wave, gun, location, screen size, browser and any error the game noticed. Not your name.</p>'
}
async function sendBug(){
  bugText=($('bugBox')?.value||'').trim();if(bugBusy)return;if(bugText.length<5){bugNote='A few more words, please.';return renderPanel()}
  bugBusy=true;bugNote='';renderPanel();
  try{
    const r=await fetch(coBase+'/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:bugText,facts:bugFacts()})});
    if(r.ok){bugText='';bugDone=true}else bugNote=r.status===429?'That is a lot of reports in one go. Please try again in ten minutes.':'It could not be sent. Please try again.'
  }catch{bugNote='It could not be sent. Check your connection and try again.'}
  bugBusy=false;if(overlay==='bug'){renderPanel();fx(bugDone?780:300,bugDone?1100:200,.1,.16)}bugDone=false
}

// ---------- Geoffrey does the paperwork ----------
function deskScene(W,H){const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#35587f');g.addColorStop(1,'#1a2c45');rect(0,0,W,H,g,null,0,14);rect(0,H-26,W,26,'#6b4527',INK,3)}
function paintDesk(){
  const prev=c;
  for(const el of panel.querySelectorAll('#deskArt,#deskArt2')){
    const W=330,H=150;c=setup(el,W,H,2);deskScene(W,H);
    if(el.dataset.bug||el.dataset.done){
      local(118,H-24,1.5,0,()=>palArt.duck(.4,0));
      // A beetle, helping with enquiries
      local(226,H-34,1.1,.05,()=>{line('M-16 6L-22 12M-4 8L-6 14M10 6L16 12',INK,4);oval(0,0,20,12,el.dataset.done?'#6fce3a':'#d9483a',INK,3.4);line('M0 -12V12',INK,2.6);for(const [x,y] of [[-9,-4],[8,-5],[-7,5],[9,4]])dot(x,y,2.6,INK);dot(19,-2,6,INK);line('M22 -7L29 -13M24 -3L32 -6',INK,2.4)});
      if(el.dataset.done)local(262,44,1,-.18,()=>{rect(-46,-15,92,30,'#0000','#a8eb46',4,5);label('NOTED',0,1,21,'#a8eb46',null)});
      else{line('M190 '+(H-46)+'L172 '+(H-24),INK,10);line('M190 '+(H-46)+'L172 '+(H-24),'#c98f52',5);dot(212,H-64,27,'#bfe6ff50',INK,6);dot(212,H-64,24,null,'#e8eef6',3);line('M198 '+(H-74)+'Q204 '+(H-84)+' 214 '+(H-83),'#fff',3)}
    }else if(el.id==='deskArt'){
      local(130,H-24,1.5,0,()=>palArt.duck(.4,0));local(232,H-68,1,-.12,()=>{path('M-38 -26H-8L0 -18H38V32H-38Z','#ffd257',INK,3.6);rect(-28,-32,56,30,'#fffaf0',INK,2.6,2);line('M-20 -24H20M-20 -16H12','#8fa6c2',3);path('M-38 -10H42L36 32H-38Z','#ffe08a',INK,3.6);icon3()})
    }else{
      local(92,H-24,1.5,0,()=>palArt.duck(.4,0));rect(178,H-92,110,68,'#5b6a80',INK,4,7);rect(190,H-82,86,18,'#17384a',INK,2.6,3);for(let i=0;i<4;i++)dot(200+i*20,H-44,5,['#ff5a4d','#ffd257','#7dff8a','#59e2ff'][i],INK,2);rect(200,H-128,62,44,'#fffaf0',INK,3,2);line('M210 '+(H-118)+'H252M210 '+(H-108)+'H252M210 '+(H-98)+'H236','#8fa6c2',3)
    }
  }
  c=prev
}
const icon3=()=>dot(0,12,9,'#ff8fb4',INK,2.6);
function paintPodium(){
  const el=$('podium'),prev=c;c=setup(el,420,210,2);oval(210,196,170,10,'#0a162766');
  for(const [x,h,n,q] of [[160,76,1,'#ffcf45'],[62,52,2,'#c6d1de'],[258,38,3,'#d08a4f']]){rect(x,196-h,100,h,'#2c4465',INK,4,3);rect(x,196-h,100,12,'#486a94',INK,3.4,2);label(String(n),x+50,196-h/2+7,h>60?40:28,q,INK,5)}
  local(300,196-38,.8,0,()=>palArt.duck(1,0));line('M210 118V60',INK,5);path('M210 60L250 72L210 86Z','#ff8fb4',INK,3.4);c=prev
}

// ---------- team.js ----------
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

// ---------- profile.js ----------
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

// ---------- dye.js ----------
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

// ---------- outfit.js ----------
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

// ---------- sync.js ----------
// ---------- Sync: the same save on every device ----------
// The one rule: joining two saves can only ever add. Nothing bought, found or won is lost, whichever copy is older.
// And it can only add what was earned: money spent on either is spent, and nothing pays out twice.
const sameSave=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const priceOf=(p,token)=>{
  const [slot,key]=token.split('.');
  if(slot==='perk'){const level=/[23]$/.test(key)&&catalog.perk.some(i=>i.key===key.slice(0,-1))?+key.slice(-1):1,item=catalog.perk.find(i=>i.key===(level>1?key.slice(0,-1):key));return item?perkCost(item,level)||0:0}
  if(slot==='dye')return dyePatterns.find(i=>i.key===key)?.cost||0;
  const item=catalog[slot]?.find(i=>i.key===key);return item&&!item.rank&&!item.need&&item.rarity!=='secret'?item.cost||0:0
};
// Both started from the same copy (base) and went their own way. Add up what each has done since.
function mergeSaves(base,mine,theirs,mineNewer=true){
  const [o,a,b]=[base,mine,theirs].map(x=>readProfile(structuredClone(x))),out=structuredClone(mineNewer?a:b),note={banked:0,refund:0,twice:0,owe:0};
  const total=(x,y,z)=>Math.max(0,(x||0)+(y||0)-(z||0)),
    counts=(x,y,z,most=1e15)=>{const r={};for(const k of new Set([...Object.keys(x),...Object.keys(y)])){const v=isMax(k)?Math.max(x[k]||0,y[k]||0):total(x[k],y[k],z[k]);if(v)r[k]=Math.min(most,v)}return r},
    // A choice belongs to whoever changed it. If both did, the newer one wins.
    choice=(x,y,z)=>sameSave(x,z)?y:sameSave(y,z)?x:mineNewer?x:y;
  // ----- Things you own: everything from both, and everything that was paid for them
  out.unlocks=[...new Set([...a.unlocks,...b.unlocks])];
  for(const t of a.unlocks)if(b.unlocks.includes(t)&&!o.unlocks.includes(t))note.refund+=priceOf(out,t);
  // ----- Runs. One run is one run, however many devices it was played on
  const ends=p=>k=>(p.paid[k]||0)-(o.paid[k]||0),paidA=ends(a),paidB=ends(b),worth=r=>r?payout({done:r.done||0,kills:r.kills||0,bosses:r.bosses||0,best:r.best||0}).total:0;
  let ra=a.checkpoint,rb=b.checkpoint;const extra={};
  // Ended on one, still going on the other: it has ended. If the other got further, it is paid the difference
  const close=(r,paid)=>{if(!r||!(paid(runTag(r))>0))return r;const more=worth(r)-paid(runTag(r));if(more>0)extra[runTag(r)]=more;return null};
  ra=close(ra,paidB);rb=close(rb,paidA);
  if(ra&&rb&&runTag(ra)===runTag(rb)){
    const far=r=>(r.done||0)*4+(r.failed?1:0)+(r.continues||0)*2;
    out.checkpoint=(ra.done||0)!==(rb.done||0)?(ra.done>rb.done?ra:rb):far(ra)>=far(rb)?ra:rb
  }else if(ra&&rb){
    // Two different runs: the further one stays, and the other is ended and paid out as usual
    const keep=(ra.done||0)>=(rb.done||0)?ra:rb,lost=keep===ra?rb:ra,n=worth(lost);out.checkpoint=keep;
    if(n){extra[runTag(lost)]=n;note.banked+=n}
  }else out.checkpoint=ra||rb||null;
  // ----- Money. Anything paid to both is only kept once
  out.paid={...b.paid,...a.paid};
  for(const k of new Set([...Object.keys(a.paid),...Object.keys(b.paid)])){const x=paidA(k),y=paidB(k);if(x>0&&y>0)note.twice+=Math.min(x,y);out.paid[k]=Math.max(a.paid[k]||0,b.paid[k]||0)}
  const more=Object.values(extra).reduce((n,v)=>n+v,0);for(const [k,v] of Object.entries(extra))out.paid[k]=(out.paid[k]||0)+v;
  const purse=p=>p.bits-p.owe,left=purse(a)+purse(b)-purse(o)+note.refund-note.twice+more;
  out.bits=Math.max(0,left);out.owe=Math.max(0,-left);note.owe=out.owe;
  out.lifetime=Math.max(a.lifetime,b.lifetime,a.lifetime+b.lifetime-o.lifetime-note.twice+more);
  for(const k of ['runs','kills'])out[k]=Math.max(a[k],b[k],total(a[k],b[k],o[k]));
  for(const k of ['best','cleared','claimed'])out[k]=Math.max(a[k],b[k]);
  // ----- Counts
  out.stats=counts(a.stats,b.stats,o.stats);
  for(const k of new Set([...Object.keys(a.stats),...Object.keys(b.stats)]))if(/^(feat|seen|met|saw|set)\./.test(k))out.stats[k]=Math.max(a.stats[k]||0,b.stats[k]||0);
  out.tokens=counts(a.tokens,b.tokens,o.tokens,bonusCap);
  // Power-ups are bought with a run's cash, and both may have spent the same cash. So: everything used, but only the bigger pile gained
  for(const k of Object.keys(kitNames)){const z=o.kit[k]||0,x=(a.kit[k]||0)-z,y=(b.kit[k]||0)-z,n=z+(x>0&&y>0?Math.max(x,y):x+y);if(n>0)out.kit[k]=Math.min(99,n);else delete out.kit[k]}
  // The same rank reached on both comes with one set of gifts
  for(const r of rankRewards)if(r.kit&&r.rank>o.claimed&&r.rank<=Math.min(a.claimed,b.claimed))for(const [k,n] of Object.entries(r.kit))if(out.kit[k]&&!(out.kit[k]-=Math.min(n,out.kit[k])))delete out.kit[k];
  // ----- Choices
  out.outfit=choice(a.outfit,b.outfit,o.outfit);out.paint=a.paint.map((v,i)=>choice(v,b.paint[i],o.paint[i]));
  for(const k of ['off','start','dyeOf'])if(a[k]!==undefined||b[k]!==undefined)out[k]=choice(a[k],b[k],o[k]);
  out.name=choice(a.name,b.name,o.name)||a.name||b.name;out.picked=a.picked||b.picked;
  // Saved outfits: if both changed the same place, the other one moves to an empty one
  out.sets=a.sets.map((v,i)=>choice(v,b.sets[i],o.sets[i]));
  a.sets.forEach((v,i)=>{if(!sameSave(v,o.sets[i])&&!sameSave(b.sets[i],o.sets[i]))for(const s of [v,b.sets[i]])if(s&&!out.sets.some(q=>sameSave(q,s))){const free=out.sets.indexOf(null);if(free>=0)out.sets[free]=s}});
  // ----- Records
  out.book={on:a.book.on||b.book.on,read:[...new Set([...a.book.read,...b.book.read])]};
  for(const {key} of boards)out.boards[key]=[...a.boards[key],...b.boards[key]].filter((e,i,l)=>l.findIndex(q=>sameSave(q,e))===i).sort((x,y)=>y.v-x.v).slice(0,5);
  out.duos=[...a.duos,...b.duos].sort((x,y)=>y.wave-x.wave||x.again-y.again||y.kills-x.kills).filter((d,i,l)=>l.findIndex(q=>q.id===d.id)===i).slice(0,5);
  const co=a.co&&b.co&&a.co.id===b.co.id?(a.co.done>=b.co.done?a.co:b.co):choice(a.co,b.co,o.co);if(co)out.co=co;else delete out.co;
  const da=a.daily,db=b.daily,late=da.day>=db.day?da:db;
  out.daily=da.day===db.day?{...late,done:[...new Set([...da.done,...db.done])].sort(),score:Math.max(da.score,db.score),wave:Math.max(da.wave,db.wave),runs:Math.max(da.runs,db.runs),goal:da.goal||db.goal,streak:Math.max(da.streak,db.streak),last:da.last>db.last?da.last:db.last}:{...late};
  out.daily.bestStreak=Math.max(da.bestStreak,db.bestStreak);
  return {save:readProfile(JSON.parse(JSON.stringify(out))),note}
}
// Would this save take anything away from that one?
const missingFrom=(now,before)=>before.unlocks.filter(t=>!now.unlocks.includes(t)).length+Object.keys(before.stats).filter(k=>k.startsWith('feat.')&&!now.stats[k]).length+(now.lifetime<before.lifetime?1:0);

// ---------- qr.js ----------
// A QR code for a short link, worked out here so the code never goes to anyone else. Always the same size: version 5, level M, up to 84 letters.
function qrGrid(text){
  const bytes=[...new TextEncoder().encode(text)],N=37;if(bytes.length>84)return null;
  // Arithmetic in the field the format uses
  const exp=[],log=[];for(let i=0,x=1;i<255;i++){exp[i]=x;log[x]=i;x<<=1;if(x&256)x^=285}for(let i=255;i<512;i++)exp[i]=exp[i-255];const mul=(a,b)=>a&&b?exp[log[a]+log[b]]:0;
  // Data, padded to 86 bytes, in two blocks with 24 check bytes each
  let bin='0100'+bytes.length.toString(2).padStart(8,'0')+bytes.map(b=>b.toString(2).padStart(8,'0')).join('')+'0000';bin=bin.slice(0,688);while(bin.length%8)bin+='0';
  const data=bin.match(/.{8}/g).map(b=>parseInt(b,2));for(let i=0;data.length<86;i++)data.push(i%2?17:236);
  let gen=[1];for(let i=0;i<24;i++){const g=Array(gen.length+1).fill(0);gen.forEach((c,j)=>{g[j]^=c;g[j+1]^=mul(c,exp[i])});gen=g}
  const check=block=>{const r=[...block,...Array(24).fill(0)];for(let i=0;i<block.length;i++){const f=r[i];if(f)gen.forEach((c,j)=>r[i+j]^=mul(c,f))}return r.slice(-24)};
  const A=data.slice(0,43),B=data.slice(43),ea=check(A),eb=check(B),all=[];A.forEach((v,i)=>all.push(v,B[i]));ea.forEach((v,i)=>all.push(v,eb[i]));
  const bitsOut=all.map(b=>b.toString(2).padStart(8,'0')).join('')+'0000000';
  const g=Array.from({length:N},()=>Array(N).fill(null)),set=(x,y,v)=>{if(x>=0&&y>=0&&x<N&&y<N)g[y][x]=v?1:0};
  for(const [cx,cy] of [[3,3],[N-4,3],[3,N-4]])for(let y=-4;y<5;y++)for(let x=-4;x<5;x++){const d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4)}
  for(let y=-2;y<3;y++)for(let x=-2;x<3;x++)set(30+x,30+y,Math.max(Math.abs(x),Math.abs(y))!==1);
  for(let i=8;i<N-8;i++){g[6][i]=g[i][6]=i%2?0:1}
  // Level M, mask 0
  const form=0b101010000010010;for(let i=0;i<15;i++){const v=form>>i&1;if(i<6)set(8,i,v);else if(i<8)set(8,i+1,v);else set(8,N-15+i,v);if(i<8)set(N-1-i,8,v);else if(i<9)set(7,8,v);else set(14-i,8,v)}set(8,N-8,1);
  let k=0;for(let x=N-1,up=true;x>0;x-=2,up=!up){if(x===6)x--;for(let i=0;i<N;i++){const y=up?N-1-i:i;for(const q of [x,x-1])if(g[y][q]===null){const v=+bitsOut[k++]||0;g[y][q]=v^((y+q)%2?0:1)}}}
  return g
}
function paintQR(canvas,text){
  const g=qrGrid(text);if(!g)return;const n=g.length+8,s=6;canvas.width=canvas.height=n*s;const x=canvas.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n*s,n*s);x.fillStyle='#101926';g.forEach((row,j)=>row.forEach((v,i)=>{if(v)x.fillRect((i+4)*s,(j+4)*s,s,s)}))
}

// ---------- locker.js ----------
const profileKey='corpsecontrol.career.v1',legacyKey='corpsecontrol.checkpoint.v1';
let localOnly=false,oldRanks=false,startSave=null,startBroken=false;
// The saved career, or null if there is nothing usable in storage.
function loadCareer(){
  let key=profileKey,text;
  try{
    text=localStorage.getItem(key);
    if(!text)text=localStorage.getItem(key=legacyKey);
  }catch{localOnly=true}
  if(!text)return null;
  try{
    const data=JSON.parse(text);oldRanks=key===profileKey&&data.claimed===undefined;
    return readProfile(key===legacyKey?{checkpoint:data}:data)
  }catch{
    // Damaged. Set it aside and start clean, or nothing could ever be saved again.
    try{localStorage.setItem(profileKey+'.damaged',text);localStorage.removeItem(key)}catch{}
    return null
  }
}
try{startSave=localStorage.getItem(profileKey)}catch{}
let career=loadCareer()||readProfile({}),runNumber=career.runs,receipt=null,retired=false;
if(startSave)try{startBroken=localStorage.getItem(profileKey)===null}catch{}
function syncCareer(){
  if(!localOnly)career=loadCareer()||career
}
// Storage can be full for a moment, so keep trying. What is in memory is the newest copy until it works.
function persist(){
  settleUp(career);
  try{
    localStorage.setItem(profileKey,JSON.stringify(career));
    localStorage.removeItem(legacyKey);localOnly=false;if(typeof syncReady!=='undefined')syncSoon()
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
  if(practice||coop)return false;
  const cp=game.checkpoint();
  if(!cp)return false;
  syncCareer();
  if(career.runs!==runNumber)return false;
  if(change)change(career);
  commitKit();
  commitLog();career.checkpoint=cp;persist();return true
}
function bankRun(){
  syncCareer();
  receipt=settle(career,game,runNumber);
  if(receipt){mergeStats(tracker.log,{['title.'+titleFor(game)[0]]:1});commitKit();commitLog();persist();shownRank=receipt.toRank;checkTasks()}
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
function wallet(){return '<span class="purse'+(career.owe>0?' owed" title="What you earn next pays this off':'')+'">'+(career.owe>0?'Owe ':'')+bits(career.owe>0?career.owe:career.bits)+'<span>Brain Bits</span></span>'}
function overHTML(g){
  const cost=continueCost(g.continues),short=cost-career.bits;
  if(short>0)return splash+'<h1 id="panelTitle">Line overrun!</h1><p>'+(g.done?'You cleared '+g.done+(g.done>1?' waves':' wave')+' and dropped ':'You dropped ')+fmt(g.kills)+' zombie'+(g.kills===1?'':'s')+'.</p>'+
    stats([['Cleared',g.done],['Kills',g.kills],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    '<div class="row">'+button('Collect '+bits(payout(g).total),'bank','green')+'</div><p class="fine">Continues cost '+bits(cost)+'. You have '+bits(career.bits)+'.</p>';
  return splash+'<h1 id="panelTitle">Line overrun!</h1><p>A zombie got through on wave '+g.wave+'.</p>'+
    stats([['Cleared',g.done],['Kills',g.kills],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    '<section class="carryOn"><h3>'+(g.finale(g.wave)&&g.finAt>1?'<i>'+finGoals[g.finAt][0]+'</i>':'Try wave '+g.wave+' again?')+'</h3><p>'+(g.finale(g.wave)&&g.finAt>1?'Start again from "'+finGoals[g.finAt][0]+'"':'Restart wave '+g.wave)+' with the barricade repaired. Your cash, guns and upgrades stay. Your combo resets.</p>'+
    button((short>0?'Continue costs ':'Continue ')+bits(cost),'carry','pink',short>0)+
    '<div class="fine">You have '+bits(career.bits)+(short>0?' · '+fmt(short)+' short':'')+' · The next continue this run costs '+fmt(cost*2)+'</div></section>'+
    '<div class="row">'+button('End run &amp; bank '+bits(payout(g).total),'bank','green')+'</div>'
}
function summaryHTML(g){
  const r=receipt;
  const prizes=r?rankRewards.filter(i=>i.rank>r.fromRank&&i.rank<=r.toRank):[];
  const promotion=r&&r.fromRank<r.toRank?'<div class="promotion">Rank '+r.toRank+' reached'+
    (prizes.length?' · '+prizes.map(rewardText).join(' · '):'')+'</div>':'';
  const places=r?boards.filter(b=>r.placed[b.key]).map(b=>'<span'+(r.placed[b.key]===1?' class="first"':'')+'>#'+r.placed[b.key]+' '+b.name+'</span>').join(''):'';
  const best=g.tally.reduce((a,n,i)=>n>g.tally[a]?i:a,0),title=titleFor(g),pctOf=(a,b)=>b?Math.round(100*Math.min(a,b)/b)+'%':'–',rank=rankFor(career.lifetime);
  const facts=[['Killed by headshot',pctOf(g.headkills,g.kills)],['Shots on target',pctOf(g.landed,g.shots)],['Favourite gun',g.tally[best]?gunNames[best]:'None'],['Cash earned',CASH(g.earnings)],['Bosses',g.bosses],['Bags patched',fmt(g.mends)],...(g.perkCash?[['Extra cash from upgrades',CASH(g.perkCash)]]:[]),['Walked',fmt(Math.round(g.trek+g.trod/50))+' m'],['Time',clock(g.clock)]];
  const news=r?canAfford(career.bits)-canAfford(career.bits-r.total):0;
  const pct=Math.floor(100*(career.lifetime-rank.start)/(rank.next-rank.start)),was=r?Math.max(0,100*(career.lifetime-r.total-rank.start)/(rank.next-rank.start)):pct,upcoming=rankRewards.find(i=>i.rank>rank.level);
  return '<div class="endLook"><canvas id="endArt"></canvas><div class="runTitle"><small>Your title</small><b>'+title[1]+'</b><span>'+(retired&&title[0]==='short'?'Clocked off on wave 1':title[2])+'</span></div></div><div class="endBody">'+
    '<h1 id="panelTitle">'+(retired?'Run complete!':'Run over')+'</h1>'+
    (g.daily?'<div class="places"><span>Daily run · '+twistOf(g.daily).name+'</span></div>':places?'<div class="places">'+places+'</div>':'')+
    stats([['Cleared',g.done],['Kills',fmt(g.kills)],['Best combo','×'+g.best],['Score',fmt(g.score)]])+
    '<div class="runFacts'+(facts.length===9?' nine':'')+'">'+facts.map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')+'</div>'+
    (r?'<section class="receipt"><header>Brain Bits earned '+bits(r.total)+'</header>'+
    '<div class="how"><span>Waves <b>+'+r.waves+'</b></span><span>Kills <b>+'+r.kills+'</b></span>'+(r.bosses?'<span>Bosses <b>+'+r.bosses+'</b></span>':'')+'<span>Combo <b>+'+r.bonus+'</b></span></div></section>':
    '<p>This run was already banked in another tab.</p>')+
    promotion+'<section class="endRank"><div><b>Rank '+rank.level+' · '+rank.title+'</b><span>'+fmt(career.lifetime-rank.start)+' / '+fmt(rank.next-rank.start)+' Bits</span></div><div class="rankTrack"><i style="--was:'+was+'%;width:'+Math.min(100,(career.lifetime-rank.start)/(rank.next-rank.start)*100)+'%"></i></div>'+(upcoming?'<p>Rank '+upcoming.rank+' reward: <b>'+rewardText(upcoming)+'</b></p>':'')+'</section>'+
    '<div class="endBalance">'+(localOnly?'Session only · Storage unavailable':'You have')+bits(career.bits)+(news>0?'<span class="next">Enough for '+news+' more thing'+(news>1?'s':'')+'</span>':'')+'</div>'+
    '<div class="row">'+button('Main menu','home')+button('Play again','again','green')+'</div></div>'
}
// How many things in Customisation this many Bits would buy, one at a time
function canAfford(n){
  let have=0;
  for(const [slot,items] of Object.entries(catalog))for(const i of items){
    if(slot==='perk'){const lv=perkLevel(career.unlocks,i.key);if(lv<3&&perkCost(i,lv+1)<=n)have++}
    else if(i.cost&&i.cost<=n&&!owns(career,slot,i))have++
  }
  return have+dyePatterns.filter(i=>i.cost<=n&&!career.unlocks.includes('dye.'+i.key)).length
}
let storeShow='all',setAsk='';
let gunDressed=false,armedLook=false,perkPage=0,storeDye=false,dyePick='';
let storeTab='perks',storeSlot='survivor',storeGun=0,previewItem='',notice='';
const slotOf={style:'survivor',fx:'walk',place:'place',pal:'pal'},kinds2={...wardrobe,...extras};
// A full outfit can do something. The first time each one is found it pays out, and it only ever shows while it is on.
let setsOn=new Set();
function checkSets(){
  const worn=setsWorn(career.outfit);setsOn=new Set(worn.map(s=>s.key));
  for(const s of worn)if(!stat('set.'+s.key)){
    toast('Hidden bonus',s.name,'+200 Bits');payBits(200,()=>{career.stats['set.'+s.key]=1},'set:'+s.key);tracker.feat('set');
    if(outfitSets.every(o=>stat('set.'+o.key)))tracker.feat('sets');
    fx(523,1046,.1,.3,'triangle');fx(784,1568,.07,.35,'sine',.12)
  }
}
const perkCanBuy=()=>perks.some(p=>{const lv=perkLevel(career.unlocks,p.key);return lv<3&&perkCost(p,lv+1)<=career.bits});
const setLine=()=>setsWorn(career.outfit).map(s=>'<b class="setOn">'+s.name+'</b> '+s.text).join(' &nbsp; ');
const hush=i=>i.rarity==='secret'&&!owns(career,'',i);
function resetPreview(){
  storeDye=false;dyePick='';
  notice='';setAsk='';previewItem=storeTab==='sets'?'':selection(career,storeTab==='paint'?'paint':storeSlot,storeGun);
}
// Guns whose finishes can be looked at. A secret weapon stays secret until it is found.
const knownGuns=()=>gunOrder.filter(i=>!guns[i].secret||stat('feat.'+guns[i].secret));
// ---------- This is difficult to explain ----------
let borrowed=0,borrowAt=0,opened=0;
function drawBorrower(){
  const el=$('tryArt');if(!el||overlay!=='locker'||storeTab!=='style'){borrowed=0;return}
  const t=(performance.now()-borrowAt)/1000;
  if(t>4.4){borrowed=0;renderPanel();return}
  const prev=c,off=t>3.5?(t-3.5)**2*-420:0,look=t<1?0:t<1.9?.55:0;c=setup(el,300,320,2);
  oval(150,302,93,14,'#0a1d32af','#81dfef',2);oval(150,300,63,8,'#071627aa');
  const o={...career.outfit,body:'none',skin:'duck',style:'bald',beard:'none',eyes:'none',borrowed:true};
  c.save();c.translate(off,off?-Math.abs(Math.sin(t*16))*7:0);
  player({player:{x:150,y:302,step:off?t*9:0,walk:off?1:0},angle:()=>look,time:t,scale:1.82,kick:0,reload:0,portrait:true,outfit:o});c.restore();
  if(t>1.9&&t<3.6){rect(8,6,284,44,'#fffdf4',INK,3.6,13);path('M138 48L150 66L164 48Z','#fffdf4',null);line('M138 50L150 66L164 50',INK,3.4);label('This is difficult to explain.',150,29,19,'#1b2436',null)}
  c=prev
}
// ---------- Lottie and the cheese ----------
let cheeseTaps=0,cheeseLast=0,cheeseAt=0;
const mouthAt=()=>armedLook?[143,190]:[179,165];
document.addEventListener('pointerdown',e=>{
  if(e.target.id!=='tryArt'||overlay!=='locker'||storeTab!=='style'||cheeseAt||borrowed)return;
  const b=e.target.getBoundingClientRect(),x=300*(rotated?(e.clientY-b.top)/b.height:(e.clientX-b.left)/b.width),y=320*(rotated?1-(e.clientX-b.left)/b.width:(e.clientY-b.top)/b.height),[mx,my]=mouthAt(),now=performance.now();
  const who=storeSlot==='survivor'?previewItem:career.outfit.survivor;
  if(who!=='lottie'||storeSlot==='body'&&previewItem!=='none'||Math.hypot(x-mx,y-my)>(e.pointerType==='touch'?34:24)){cheeseTaps=0;return}
  if(now-cheeseLast>2500)cheeseTaps=0;cheeseLast=now;cheeseTaps++;fx(380+cheeseTaps*45,460+cheeseTaps*45,.05,.07,'triangle');
  if(cheeseTaps>=10){cheeseTaps=0;cheeseAt=now;fx(523,1046,.08,.2,'triangle')}
});
const cheeseBites=[1.15,1.95,2.75];let cheeseHeard=0;
function cheeseBlock(left){
  // A block with holes in it. Each bite takes a round piece off the side nearest her
  c.save();for(let i=0;i<left;i++)for(const y of [-14,0,13]){const clip=new Path2D;clip.rect(-60,-60,120,120);clip.arc(-25+i*16,y,11.5,0,TAU);c.clip(clip,'evenodd')}
  path('M-26 -8L20 -20L28 -6L28 18L-26 18Z','#ffcf3f',INK,3.4);path('M-26 -8L20 -20L28 -6L-26 -6Z','#ffe58a',INK,2.6);
  for(const [x,y,s] of [[-12,5,4.5],[4,11,3.4],[14,1,5],[-1,-1,2.4],[21,12,2.6]])dot(x,y,s,'#e79a1e');c.restore()
}
function drawCheese(){
  const el=$('tryArt');if(!el||overlay!=='locker'||storeTab!=='style'){cheeseAt=0;cheeseHeard=0;return}
  const t=(performance.now()-cheeseAt)/1000;if(t>7.6){cheeseAt=0;cheeseHeard=0;return renderPanel()}
  const eaten=cheeseBites.filter(b=>t>b).length,last=eaten?t-cheeseBites[eaten-1]:9,chew=eaten&&t<3.9?Math.abs(Math.sin(t*15)):0,glad=t>3.7&&t<5.7,crumb=clamp((t-6)/.55,0,1),prev=c;
  if(eaten>cheeseHeard){cheeseHeard=eaten;fx(260,120,.16,.09,'noise');fx(180,90,.1,.08,'square',.03)}
  if(glad&&cheeseHeard<4){cheeseHeard=4;[659,784,988,1319].forEach((f,i)=>fx(f,f,.07,.22,'triangle',i*.09))}
  if(t>6.56&&cheeseHeard<5){cheeseHeard=5;fx(1500,700,.09,.05,'square');fx(900,300,.08,.05,'noise',.02)}
  c=setup(el,300,320,2);oval(150,302,93,14,'#0a1d32af','#81dfef',2);oval(150,300,63,8,'#071627aa');
  const hop=glad?Math.abs(Math.sin((t-3.7)*8))*15*Math.max(0,1-(t-3.7)/2.6):0,open=cheeseBites.some(b=>t>b-.28&&t<b+.03)||t>6.34&&t<6.56;
  const o={...career.outfit,survivor:'lottie',body:'none',face:open?'panic':t<.5?'calm':'smile'};
  player({player:{x:150,y:298-hop,step:0,walk:0},angle:()=>glad?Math.sin(t*8)*.12:t>5.95&&t<6.6?-.5+crumb*1.1:0,time:t,scale:1.95,kick:0,reload:0,portrait:true,outfit:o});
  if(eaten<3||last<.05){const come=clamp(t/.7,0,1),near=cheeseBites.reduce((n,b)=>Math.max(n,1-Math.min(1,Math.abs(t-b+.05)/.24)),0);local(214+(1-come)**2*120-near*17-eaten*7,176+Math.sin(t*5)*2,1.15,-.08,()=>cheeseBlock(eaten))}
  // Crumbs after every bite, and a cheek full of cheese
  if(chew){oval(160,164-hop,13+chew*5,10+chew*4,'#ffc09c',null);line('M'+(150-chew*4)+' '+(172-hop)+'Q'+160+' '+(180+chew*3-hop)+' '+(171+chew*3)+' '+(172-hop),'#d98a63',2)}
  // One was hiding in her hair
  if(t>5.85&&t<6.56)dot(211-crumb*crumb*13+Math.sin(crumb*3)*3,78+crumb*crumb*92-(t<6?Math.sin((t-5.85)*21)*4:0),4,'#ffcf3f',INK,1.6);
  if(t>6.6&&t<7.2){const k=Math.abs(Math.sin(t*16));oval(162,165,9+k*3,7+k*2,'#ffc09c',null)}
  if(last<.7)for(let i=0;i<8;i++){const a=i*2.4;dot(190+Math.cos(a)*last*70,172+last*last*190-Math.abs(Math.sin(a))*last*60,2.6,i%2?'#ffcf3f':'#ffe58a',INK,1)}
  if(glad){const k=t-3.7;for(let i=0;i<7;i++){const p=(k*.55+i/7)%1;c.save();c.globalAlpha=Math.min(1,k*3)*Math.sin(p*PI);local(150+(i%2?1:-1)*(98+Math.sin(i*2.5+k)*28),230-p*170,.9+i%3*.25,Math.sin(k*3+i)*.25,()=>path('M0 8C-15 -3 -8 -14 0 -6C8 -14 15 -3 0 8Z',i%2?'#ff6fa3':'#ff9ec2',INK,2.2));c.restore()}
    rect(66,8,168,42,'#fffdf4',INK,3.6,13);path('M138 48L150 64L164 48Z','#fffdf4',null);line('M138 50L150 64L164 50',INK,3.4);label(k<1.3?'CHEEEEESE!':'Best day ever.',150,29,20,'#1b2436',null)}
  c=prev
}
function openLocker(to){gearNew(false);
  // Not the first time, and not often
  borrowed=0;if(!to&&storeTab!=='perks'&&++opened>1&&Math.random()<.04){borrowed=1;borrowAt=performance.now();storeTab='style';storeSlot='survivor';quack()}
  if(to)storeTab=to;else if(storeTab==='perks'){storeTab='style';storeSlot='survivor'}
  syncCareer();storeGun=knownGuns().includes(game.gun.id)?game.gun.id:0;resetPreview();setOverlay('locker')
}
function storeAction(op){
  const [action,key]=op.split('-');
  notice='';
  if(action==='sets')return setAction(key,+op.split('-')[2]);
  if(action!=='show')setAsk='';
  if(action==='show')storeShow=key;
  if(action==='page')perkPage=+key;
  if(action==='parts')gunDressed=!gunDressed;
  if(action==='armed')armedLook=!armedLook;
  if(action==='stage')wallLook=(wallLook+(+key?1:5))%6;
  if(action==='dye'){storeDye=key==='open';dyePick=''}
  if(action==='tint')pickDye(key,false);
  if(action==='paid')pickDye(dyePick,true);
  if(action==='tab'){storeTab=key;if(slotOf[key])storeSlot=slotOf[key];resetPreview()}
  if(action==='slot'){storeSlot=slotOf[storeTab]=key;resetPreview()}
  if(action==='begin'){
    syncCareer();if(!startGuns(career).includes(+key))return;
    career.start=+key;persist();
    // Nothing has happened in the open run yet, so it can start again with the new gun.
    if(!liveRun()&&!game.daily){newRun();hud()}
    notice='Runs now start with the '+(startNames[key]||'Pistol');fx(3200,720,.14,.095,'noise');fx(1600,480,.18,.11,'noise',.07)
  }
  if(action==='model'){storeGun=Number(key);resetPreview()}
  if(action==='try'){previewItem=key;storeDye=false;dyePick=''}
  if(action==='buy'||action==='perk'){
    const slot=action==='perk'?'perk':storeTab==='paint'?'paint':storeSlot;
    syncCareer();
    const before=career.bits;
    if(acquire(career,slot,key,storeGun)){
      const bought=before>career.bits;
      if(bought)mergeStats(career.stats,{bitspent:before-career.bits,unlocks:1,['buy.locker.'+slot+'.'+key]:1});
      persist();tracker.dirty=true;
      suitUp(game);frozen=false;resize();checkSets();saveRun(); // A set can change the barricade
      if(bought)checkTasks();
      notice=slot==='perk'?perks.find(i=>i.key===key).name+' is now level '+perkLevel(career.unlocks,key):bought?'Unlocked and equipped':'Equipped';
      fx(670,920,.09,.16);if(bought)fx(1120,1620,.06,.18,'sine',.1);
    }
  }
  renderPanel();hud()
}
function perkBadge(key){
  const art={
    danger:'<path fill="#5fae4c" d="M4 21L46 12L54 40L12 49Z"/><path fill="#8fdd6b" d="M10 25L43 18L48 37L15 44Z"/><path fill="#fff4d6" d="M29 17Q40 18 39 28Q38 32 35 33V39H23V33Q19 32 19 28Q19 18 29 17Z"/><circle cx="25" cy="27" r="2.6" fill="#0b1424"/><circle cx="34" cy="27" r="2.6" fill="#0b1424"/><path d="M27 35V39M31 35V39"/>',
    game:'<path fill="#b9783f" d="M29 3L50 12V30Q49 46 29 55Q9 46 8 30V12Z"/><path fill="#e2b06f" d="M29 9L44 16V29Q43 41 29 48Q15 41 14 29V16Z"/><path fill="#8fcf62" d="M20 22Q21 15 29 15Q37 15 38 22V30Q37 38 29 39Q21 38 20 30Z"/><circle cx="25" cy="26" r="2.8" fill="#fff"/><circle cx="33" cy="26" r="2.8" fill="#fff"/><path d="M25 33H33M22 16L16 11M36 16L42 11"/>',
    insure:'<path fill="#6fc0ff" d="M29 3L52 11V27Q51 46 29 55Q7 46 6 27V11Z"/><path fill="#fff4d6" d="M17 15H41V41H17Z"/><path d="M22 22H36M22 28H36M22 34H29" stroke="#7b8ea8"/><path fill="#ff8a3d" d="M33 33L36 38L42 38L38 42L40 48L34 45L28 48L30 42L26 38L32 38Z" stroke-width="2.4"/>',
    panic:'<path d="M7 20L2 17M51 20L56 17M11 9L7 5M47 9L51 5" stroke="#ffd257" stroke-width="4"/><path fill="#ff4d4a" d="M13 40V25Q14 9 29 9Q44 9 45 25V40Z"/><path d="M21 34V25Q22 18 28 17" stroke="#ffc4b8" stroke-width="4"/><path fill="#8494ad" d="M7 40H51V52H7Z"/><path d="M15 46H43" stroke="#33415c"/>',
    chamber:'<path fill="#8494ad" d="M5 25H53V50H5Z"/><path fill="#33415c" d="M13 31H45V44H13Z"/><path fill="#f9bb37" d="M21 20H37V41H21Z"/><path fill="#ff6144" d="M21 20Q21 7 29 3Q37 7 37 20Z"/><path stroke="#fff8a6" d="M26 25V36"/><path d="M46 20V8M41 12L46 6L51 12M12 20V8M7 12L12 6L17 12" stroke="#8ee06a" stroke-width="4"/>',
    monocle:'<path d="M5 20L54 11V24L5 34Z" fill="#6e7896"/><circle cx="30" cy="30" r="22" fill="#a0b0c5"/><circle cx="30" cy="30" r="16" fill="#69374d"/><circle cx="30" cy="30" r="11" fill="#fb4847"/><path stroke="#ffe990" d="M30 25V35M25 30H35"/><path d="M15 26Q17 16 28 15" stroke="#fff"/>',
    gloves:'<g transform="rotate(16 29 29)"><path fill="#718750" d="M14 41L6 28Q0 15 12 19L17 24V10Q19 3 25 9V6Q30 0 34 6V10Q40 5 43 12V16Q51 10 52 20L50 31L41 43Z"/><path d="M25 9V20M34 9V20M43 13V21"/><rect x="14" y="40" width="29" height="12" rx="3" fill="#4c573d"/><rect x="20" y="24" width="24" height="12" rx="4" fill="#363f38"/><path d="M25 29H39M32 46H38" stroke="#d7e689"/></g>',
    patch:'<path fill="#c6d6dc" d="M7 43L29 21Q26 3 44 5L36 14L44 21L53 13Q57 31 39 31L18 53Q3 57 7 43Z"/><circle cx="14" cy="46" r="2"/><path d="M7 7L20 12L24 20L48 43L43 48L18 24L12 21Z" fill="#8bb4b8"/><path d="M28 36L36 28L53 44Q57 58 45 54Z" fill="#ffba3f"/>',
    rounds:'<path fill="#ff7a32" d="M7 53L12 23L16 31L24 15L32 35Z"/><path d="M13 46L22 30L25 37Z" fill="#ffec5e" stroke="none"/><g transform="rotate(40 32 28)"><path fill="#f9bb37" d="M22 20H42V43H22Z"/><path fill="#ff6144" d="M23 19Q22 8 32 2Q43 10 41 19Z"/><path stroke="#fff8a6" d="M27 25V36"/><path d="M21 39H43"/></g>',
    pocket:'<path fill="#8ee06a" d="M8 6L36 2L40 20L12 25Z"/><path fill="#c6f5a9" d="M17 12L31 10L33 16L19 18Z" stroke-width="2"/><path fill="#485e81" d="M6 22Q29 30 52 22L49 50Q29 60 9 50Z"/><path d="M12 30Q29 37 46 30" stroke="#ffd257" stroke-dasharray="4 5"/>',
    piggy:'<path fill="#ff9dbf" d="M8 30Q8 14 28 14Q38 13 43 18L51 14V24L55 28V37L48 40L44 51H36V46H22V51H14L12 42Q8 38 8 30Z"/><path d="M22 14H34" stroke="#101926"/><circle cx="42" cy="27" r="2.4" fill="#101926"/><path fill="#ffd257" d="M23 2H35V11H23Z"/><path d="M8 28Q2 26 4 20"/>',
    stubborn:'<path fill="#e0b06a" d="M4 38H27V52H4ZM31 38H54V52H31ZM17 23H42V37H17Z"/><path fill="#ffd257" d="M29 1L48 7V14Q46 21 29 25Q12 21 10 14V7Z"/><path d="M20 12L27 18L38 7" stroke="#8a5a1c" stroke-width="4"/>',
    second:'<path fill="#b78cff" d="M5 10H27V40H5Z"/><path fill="#ffd257" d="M31 18H53V48H31Z"/><path d="M34 6Q48 3 50 14M50 14L44 11M50 14L54 8M24 52Q11 55 8 45M8 45L14 48M8 45L4 51" stroke="#e8f4ff"/><path fill="#fff" d="M16 18L18 23L23 23L19 27L21 32L16 29L11 32L13 27L9 23L14 23Z" stroke-width="1.6"/>',
  };
  return '<svg aria-hidden="true" viewBox="0 0 58 58" stroke="#0b1424" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round" fill="none">'+art[key]+'</svg>'
}
// Perks that do two things say which number is which
const twoFold={rounds:['Bullet speed','First shot after reload'],game:['Boss damage','Special zombies'],monocle:['Longer aim line','Less spread'],patch:['Repairs','Fix faster by hand']};
function perkHTML(){
  return '<div class="perkPages">'+['Shooting','Money','Survival'].map((n,i)=>button(n,'page-'+i,perkPage===i?'gold':'')).join('')+'</div><div class="perks'+(perks.filter(p=>p.page===perkPage).length<5?' four':'')+'">'+perks.filter(p=>p.page===perkPage).map(perk=>{
    const {key,name}=perk,level=perkLevel(career.unlocks,key),cost=level<3?perkCost(perk,level+1):0;
    return '<section class="ability '+(level?'unlocked':'')+(level>2?' full':'')+'"><div class="badge">'+perkBadge(key)+'</div><h3>'+name+'<span class="pips" aria-label="Level '+level+' of 3">'+[1,2,3].map(n=>'<i class="'+(n<=level?'on':'')+'"></i>').join('')+'</span></h3>'+
      (twoFold[key]?'<div class="effect twofold">'+twoFold[key].map((what,k)=>'<div class="steps"><u>'+what+'</u>'+[1,2,3].map(n=>'<i class="'+(n===level?'now':n<level?'past':'')+'">'+(k?Math.round(perkSteps[perkAlso[key]][n-1]*100)+'%':perkValue(key,n))+'</i>').join('')+'</div>').join('')+'</div>':'<div class="effect">'+perkSay(perk,level||1)+'<div class="steps">'+[1,2,3].map(n=>'<i class="'+(n===level?'now':n<level?'past':'')+'">'+perkValue(key,n)+'</i>').join('')+'</div></div>')+
      button(level>2?'Maxed':(level?'Level '+(level+1)+' ':'Buy ')+bits(cost)+lacks(cost,career.bits,fmt),'perk-'+key,'act '+(level>2?'green':'pink'),level>2||career.bits<cost)+'</section>'
  }).join('')+'</div>'+headStart()
}
// What new runs begin with. The gun is a choice, the rest is simply yours once you reach the rank.
function headStart(){
  const have=startGuns(career),{gun,cash,tier}=startWith(career);
  const extra=[cash?CASH(cash):'',tier?'level '+(tier+1)+' barricade':''].filter(Boolean).join(' and ');
  return '<div class="headStart startWith"><div><h3>Start runs with</h3><span>'+(extra?'Plus '+extra:'Earned by rank')+'</span></div>'+[0,...rankRewards.filter(r=>r.gun).map(r=>r.gun)].map(id=>
    button(have.includes(id)?guns[id].name:'<small>Rank '+rankRewards.find(r=>r.gun===id).rank+'</small>'+guns[id].name,'begin-'+id,gun===id?'gold':'',!have.includes(id))).join('')+'</div>'
}
// Some pieces go by another name on Lottie.
const herNames={'top.bare':'Sports top','beard.none':'None','style.own':'Straight','style.bob':'Bob','style.mullet':'Full fringe'};
const pieceName=(slot,item)=>hush(item)?'???':career.outfit.survivor==='lottie'&&herNames[slot+'.'+item.key]||item.name;
// ---------- Saved outfits ----------
const slotArt={
  survivor:'<circle cx="16" cy="11" r="8" fill="#ffc797"/><path d="M8 10Q7 2 16 2Q25 2 24 10L20 7H12Z" fill="#5a3a2c"/><path d="M3 30Q3 20 16 20Q29 20 29 30Z" fill="#5f8fc4"/>',
  skin:'<path d="M5 14Q5 3 16 3Q27 3 27 14Q27 29 16 29Q5 29 5 14Z" fill="#ffc797"/><path d="M16 3Q27 3 27 14Q27 29 16 29Z" fill="#a5603b"/>',
  style:'<path d="M4 25Q0 4 16 4Q32 4 28 25L23 22Q25 12 17 11Q10 14 9 24Z" fill="#6d4030"/>',
  hair:'<path d="M8 13H24V24Q24 29 16 29Q8 29 8 24Z" fill="#ff7ab0"/><path d="M12 13V5H20V13Z" fill="#e9eef6"/><path d="M8 18H24" fill="none"/>',
  hat:'<path d="M5 21Q5 6 17 6Q27 6 27 21Z" fill="#f04a25"/><path d="M3 21H27Q32 21 31 26H20Q10 22 3 26Z" fill="#ff8535"/>',
  face:'<circle cx="16" cy="16" r="13" fill="#ffd257"/><path d="M9 18Q16 27 23 18Z" fill="#fff"/><path d="M11 11V13M21 11V13" stroke-width="3.4"/>',
  eyes:'<circle cx="9" cy="17" r="6.6" fill="#a9d8ff"/><circle cx="23" cy="17" r="6.6" fill="#a9d8ff"/><path d="M15 16H17" fill="none"/>',
  beard:'<path d="M3 12Q9 6 16 12Q23 6 29 12Q28 21 21 19Q17 18 16 15Q15 18 11 19Q4 21 3 12Z" fill="#6d4030"/>',
  top:'<path d="M10 4Q16 9 22 4L31 10L27 17L24 15V29H8V15L5 17L1 10Z" fill="#5f8fc4"/>',
  chest:'<path d="M12 3H20L18 9L22 24L16 30L10 24L14 9Z" fill="#e0314f"/>',
  arms:'<path d="M9 30V14Q9 11 12 12V5Q15 2 17 5V4Q20 1 22 5V8Q25 6 26 10V20Q26 26 23 30Z" fill="#ffc797"/>',
  legs:'<path d="M7 3H25L28 29H19L16 14L13 29H4Z" fill="#4a6596"/>',
  knees:'<path d="M9 3H23V29H9Z" fill="#4a6596"/><rect x="6" y="10" width="20" height="13" rx="5" fill="#ffb52e"/>',
  shoes:'<path d="M4 8H15L18 15L28 18Q31 20 30 26H4Z" fill="#eef3fa"/><path d="M4 22H30" fill="none"/>',
  back:'<path d="M7 29V13Q7 5 16 5Q25 5 25 13V29Z" fill="#c9702f"/><path d="M10 18H22V25H10ZM12 5V2H20V5" fill="#ffb95c"/>',
  body:'<path d="M6 30V13Q6 3 16 3Q26 3 26 13V30L21 26L16 30L11 26Z" fill="#b89aff"/><path d="M12 12V15M20 12V15" stroke-width="3.4"/>',
  emote:'<path d="M3 5H29V22H18L13 29V22H3Z" fill="#fffaf0"/><path d="M10 11V14M21 11V14M10 17Q16 21 22 17" fill="none"/>',
  walk:'<path d="M9 3Q14 2 14 10L13 16H6Q4 5 9 3ZM6 19H13Q13 25 9 25Q6 24 6 19ZM22 8Q27 9 25 20L18 20Q16 8 22 8ZM18 23H25Q25 29 21 29Q18 28 18 23Z" fill="#ffb95c"/>',
  burst:'<path d="M16 1L20 10L30 7L24 16L31 24L21 23L16 31L12 23L2 25L8 16L2 7L12 10Z" fill="#ff7a45"/>',
  trail:'<path d="M2 12H14M5 17H14M2 22H14" fill="none"/><path d="M14 10H23Q30 12 31 17Q30 22 23 24H14Z" fill="#ffd257"/>',
  bags:'<path d="M9 4H23Q27 9 23 14H9Q5 9 9 4ZM3 16H15Q18 22 15 28H3Q0 22 3 16ZM18 16H29Q32 22 29 28H18Q21 22 18 16Z" fill="#dba65c"/>',
  cross:'<circle cx="16" cy="16" r="9" fill="none"/><path d="M16 2V11M16 21V30M2 16H11M21 16H30" fill="none"/>'
};
const slotIcon=k=>'<svg class="slotIcon'+(k==='cross'?' bare':'')+'" aria-hidden="true" viewBox="0 0 32 32">'+(slotArt[k]||'')+'</svg>';
function setsHTML(){
  return '<div class="sets">'+career.sets.map((s,i)=>{
    const ask=setAsk==='save'+i,drop=setAsk==='drop'+i,on=s&&JSON.stringify([s.outfit,s.paint])===JSON.stringify([career.outfit,career.paint]);
    return s?'<section class="setCard'+(on?' on':'')+'"><input class="setName" data-set="'+i+'" maxlength="16" spellcheck="false" autocomplete="off" aria-label="Outfit name" value="'+s.name+'"><canvas data-look="'+i+'"></canvas>'+
      button(on?'Wearing':'Wear','sets-wear-'+i,'green',on)+'<div class="two">'+button(ask?'Sure?':'Replace','sets-save-'+i,ask?'red':'',on)+button(drop?'Sure?':'Delete','sets-drop-'+i,drop?'red':'')+'</div></section>':
      '<section class="setCard empty"><h3>New outfit</h3><canvas data-ghost></canvas>'+button('Save this look','sets-save-'+i,'green')+'</section>'
  }).join('')+'</div>'
}
function setAction(what,i){
  if(!(i>=0&&i<setSlots))return;
  syncCareer();const s=career.sets[i],key=what+i;
  if(s&&(what==='save'||what==='drop')&&setAsk!==key){setAsk=key;renderPanel();return}
  setAsk='';
  if(what==='save'){career.sets[i]={name:s?.name||'Outfit '+(i+1),outfit:structuredClone(career.outfit),paint:career.paint.slice()};notice='Saved. It will be here whenever you want it';fx(670,920,.09,.16);fx(1120,1620,.06,.18,'sine',.1)}
  if(what==='drop'){career.sets[i]=null;notice='Outfit deleted. Everything in it is still yours'}
  if(what==='wear'&&s){
    // Read it through the same checks as a save, so it can never put on something that is not owned.
    const clean=readSets(career.sets,career)[i];career.outfit=structuredClone(clean.outfit);keepDyes(career);career.paint=clean.paint.slice();
    tracker.dirty=true;suitUp(game);frozen=false;checkSets();notice='Wearing '+s.name;fx(670,920,.09,.16);fx(520,780,.07,.14,'triangle',.07)
  }
  persist();if(what==='wear'){resize();saveRun()}renderPanel();hud()
}
function renameSet(i,name){syncCareer();const s=career.sets[i];if(!s)return '';s.name=cleanName(name,i);persist();return s.name}
document.getElementById('panel').addEventListener('change',e=>{if(e.target.matches?.('.setName'))e.target.value=renameSet(+e.target.dataset.set,e.target.value)});
function paintSets(){
  for(const el of panel.querySelectorAll('[data-ghost]')){
    const prev=c;c=setup(el,190,240,2);player({player:{x:95,y:224,step:1,walk:0},angle:()=>0,time:6,scale:1.5,kick:0,reload:0,portrait:true,outfit:{...career.outfit,back:'none'}});c=prev
  }
  for(const el of panel.querySelectorAll('[data-look]')){
    const o=career.sets[+el.dataset.look].outfit,prev=c;c=setup(el,190,240,2);
    oval(95,226,56,9,'#0a1d32af','#81dfef',1.6);player({player:{x:o.pal!=='none'?108:95,y:224,step:1,walk:o.walk==='classic'?0:1},angle:()=>0,time:6,scale:1.5,kick:0,reload:0,portrait:true,outfit:o});
    if(o.pal!=='none')palSprite(o.pal,38,226,.85,1,1);c=prev
  }
}
// ---------- Colours ----------
const canDye=()=>storeTab==='style'&&dyeable[storeSlot]&&!!dyeBase(storeSlot,{...career.outfit,[storeSlot]:previewItem});
// A free colour or a pattern you own goes straight on. Anything else is only tried on until it is paid for.
function pickDye(pick,pay){
  const [kind,key='']=pick.split('.');if(!['c','p'].includes(kind)||!canDye())return;
  const item=kind==='c'?dyeColours.find(i=>i.key===key)||ownColour(key)&&{key,cost:0,name:'Your own'}:dyePatterns.find(i=>i.key===key);if(key&&!item)return;
  syncCareer();dyePick=pick;
  const token='dye.'+key,mine=kind==='c'||!key||career.unlocks.includes(token),wearing=owns(career,storeSlot,catalog[storeSlot].find(i=>i.key===previewItem));
  if(!mine){
    if(!pay||career.bits<item.cost)return;
    career.bits-=item.cost;career.unlocks.push(token);mergeStats(career.stats,{bitspent:item.cost,unlocks:1,['buy.locker.dye.'+key]:1});fx(1120,1620,.06,.18,'sine',.1)
  }
  // On a piece that isn't yours yet, the colour is remembered for it and nothing you are wearing changes
  const spot=dyeSpot(storeSlot,previewItem),d=(career.dyeOf[spot]||['','']).slice();d[kind==='c'?0:1]=key;if(d[0]||d[1])career.dyeOf[spot]=d;else delete career.dyeOf[spot];
  if(wearing){career.outfit[storeSlot]=previewItem;wearDye(career,storeSlot)}
  if(kind==='c'&&ownColour(key))recentDye(key);
  dyePick='';persist();tracker.dirty=true;suitUp(game);frozen=false;checkSets();saveRun();
  if(clashing(career.outfit)&&!stat('feat.fashion')){tracker.feat('fashion');keepLog()}
  notice=mine?'':item.name+' works on everything you can colour';fx(670,920,.09,.16)
}
// The number on the netball top, 1 to 99. An empty or silly one goes back to what it was
document.addEventListener('input',e=>{if(e.target.id!=='bibNo')return;e.target.value=e.target.value.replace(/\D/g,'');const n=+e.target.value;if(!okBib(n))return;syncCareer();readBib({bib:n},career.outfit);persist();tracker.dirty=true;suitUp(game);frozen=false;paintPreviews()});
document.addEventListener('change',e=>{if(e.target.id==='bibNo')e.target.value=career.outfit.bib||23});
document.addEventListener('keydown',e=>{if(e.target.id==='bibNo'&&e.key==='Enter')e.target.blur()});
// The last few colours somebody mixed themselves
const ownDyes=()=>{try{return JSON.parse(localStorage.getItem('corpsecontrol.colours')||'[]').filter(ownColour).slice(0,6)}catch{return []}};
function recentDye(k){try{localStorage.setItem('corpsecontrol.colours',JSON.stringify([k,...ownDyes().filter(x=>x!==k)].slice(0,6)))}catch{}}
const dyeNow=()=>career.dyeOf[dyeSpot(storeSlot,previewItem)]||['',''];
// One click on a dot and it's done. The last dot opens every colour there is.
function dyeRow(){
  const [col]=dyeNow(),base=dyeBase(storeSlot,{...career.outfit,[storeSlot]:previewItem})[0],own=ownColour(col);
  return '<div class="dyeRow"><b>Colour</b>'+[{key:'',name:'Original',hex:base},...dyeColours].map(i=>'<button class="dyeDot'+(i.key===col?' on':'')+(i.key?'':' first')+'" data-op="tint-c.'+i.key+'" style="--c:'+i.hex+'" title="'+i.name+'" aria-label="'+i.name+'"></button>').join('')+
    '<label class="dyeDot mix'+(own?' on':'')+'" '+(own?'style="--c:'+col+'" ':'')+'title="Mix your own"><input type="color" id="mixDye" value="'+(own?col:dyeHex(col)||base)+'" aria-label="Mix your own colour"></label></div>'
}
document.addEventListener('input',e=>{if(e.target.id!=='mixDye')return;dyePick='c.'+e.target.value.toLowerCase();frozen=false;paintPreviews()});
document.addEventListener('change',e=>{if(e.target.id!=='mixDye')return;pickDye('c.'+e.target.value.toLowerCase(),false);renderPanel()});
function dyeGrid(){
  const [col,pat]=dyeNow();
  const cell=(kind,i,on)=>{const pick=kind+'.'+i.key,mine=kind==='c'||!i.key||career.unlocks.includes('dye.'+i.key);
    return button('<canvas data-dye="'+pick+'"></canvas><span class="'+(i.rarity||'')+'">'+i.name+'</span>'+(mine?'':'<b>'+icon('brain')+fmt(i.cost)+'</b>'),'tint-'+pick,'swatchCell'+(on?' worn':'')+(dyePick===pick?' selected':''))};
  return '<div class="samples dyes">'+[{key:'',name:'Original'},...dyeColours,...(storeDye?ownDyes().slice(0,3):[]).map(k=>({key:k,name:'Your own'}))].map(i=>cell('c',i,i.key===col)).join('')+[{key:'',name:'No pattern'},...dyePatterns].map(i=>cell('p',i,i.key===pat)).join('')+'</div>'
}
// What the preview is wearing: the saved colours plus the one being tried on.
function triedDyes(){
  const dyes={...career.outfit.dyes};if(dyeable[storeSlot]){const d=career.dyeOf[dyeSpot(storeSlot,previewItem)];if(d)dyes[storeSlot]=d.slice();else delete dyes[storeSlot]}if(!dyePick)return dyes;
  const [kind,key='']=dyePick.split('.'),d=(dyes[storeSlot]||['','']).slice();d[kind==='c'?0:1]=key;dyes[storeSlot]=d;return dyes
}
function fittingRoom(){
  const gun=storeTab==='paint',slot=gun?'paint':storeSlot;
  // James can shave. Lottie has nothing to shave.
  const items=shelf(slot).filter(i=>i.key!=='shave'||career.outfit.survivor!=='lottie'),current=selection(career,slot,storeGun);
  const item=items.find(i=>i.key===previewItem)||items[0];
  const owned=owns(career,slot,item,storeGun),active=current===item.key,heads=stat('g'+storeGun+'.headkills');
  const action=active?'Equipped':owned?'Equip':item.need?fmt(heads)+' / '+fmt(item.need[storeGun])+' kills':hush(item)?'Secret':item.rank?'Free at rank '+item.rank:career.bits<item.cost?'Need '+bits(item.cost-career.bits)+' more':'Buy &amp; equip '+bits(item.cost);
  const place=['place','pal'].includes(slot),secret=item.rarity==='secret',won=item.feat&&stat('feat.'+item.feat),feat=!secret&&item.feat&&feats.find(f=>f.id===item.feat);
  const dyes=canDye(),trying=storeDye&&dyePick&&dyePatterns.find(i=>'p.'+i.key===dyePick);if(!dyes)storeDye=false;
  const preview='<section class="fitting"><div class="tryout">'+(gun?guns[storeGun].name:kinds2[slot][0])+'</div>'+(dyes?button(storeDye?'Back':'Patterns','dye-'+(storeDye?'close':'open'),'dyeBtn '+(storeDye?'':'gold')):'')+(gun?button(gunDressed?'Hide upgrades':'Show upgrades','parts-x','dyeBtn wide '+(gunDressed?'gold':''))+(practice?'':button(icon('aim')+'Try it','range-open','tryIt')):'')+
    '<div class="showcase">'+(hush(item)?'<span class="unknown">?</span>':'<canvas id="tryArt"></canvas>')+'</div>'+(storeTab==='style'?button(armedLook?'Put the gun down':'With your gun','armed-x','armedBtn'+(armedLook?' gold':'')):'')+(slot==='bags'?'<div class="stagePick">'+button('‹','stage-0','')+'<span>'+wallNames[wallLook][1]+'<small>Level '+(wallLook+1)+' of 6</small></span>'+button('›','stage-1','')+'</div>':'')+(slot==='top'&&item.key==='netball'&&!storeDye?'<label class="bibPick">Number <input id="bibNo" type="text" inputmode="numeric" maxlength="2" autocomplete="off" value="'+(career.outfit.bib||23)+'" aria-label="Number on your top, 1 to 99"></label>':'')+'<h2>'+(trying?trying.name:pieceName(slot,item))+'</h2>'+((trying||item).rarity?'<div class="rarity '+(trying||item).rarity+'">'+rarities[(trying||item).rarity][0]+'</div>':'')+(feat?'<div class="needs">'+(won?'Won with the feat '+feat.name+'.':'Free if you do this: '+feat.text.replace(/^./,ch=>ch.toLowerCase())+'.')+'</div>':'')+(secret&&!won?'<div class="needs">There is a way to win this. Nobody is going to tell you what it is.</div>':'')+(item.need?'<div class="needs">Get '+fmt(item.need[storeGun])+' headshot kills with the '+gunNames[storeGun]+'<div class="recTrack"><i style="width:'+Math.min(100,100*heads/item.need[storeGun])+'%"></i></div></div>':'')+
    (trying?button(career.bits<trying.cost?'Need '+bits(trying.cost-career.bits)+' more':'Buy '+bits(trying.cost),'paid-x','act pink',career.bits<trying.cost):button(action,'buy-'+item.key,'act '+(owned?'green':'pink'),active||!owned&&(item.rank||item.need||secret||career.bits<item.cost)))+'</section>';
  const categories=gun?knownGuns().map(i=>button('<canvas data-gun="'+i+'"></canvas><span>'+guns[i].name+'</span>','model-'+i,i===storeGun?'gold':'')).join(''):
    Object.entries(storeTab==='fx'?extras:wardrobe).filter(([s])=>s!=='place'&&s!=='pal').map(([s,[name]])=>button(slotIcon(s)+'<span>'+name+'</span>','slot-'+s,s===slot?'gold':'')).join('');
  const shown=items.filter(i=>storeShow==='all'||owns(career,slot,i,storeGun)===(storeShow==='own'));
  const cells=shown.map(i=>{
    const active=i.key===current;
    return button((hush(i)?'<span class="unknown">?</span>':'<canvas data-item="'+i.key+'"></canvas>'+(storeTab==='style'&&dyeable[slot]?.[i.key]?'<i class="paintMark" title="Comes in any colour"></i>':''))+'<span class="'+i.rarity+'">'+pieceName(slot,i)+'</span>'+
      (active?'<b>Equipped</b>':owns(career,slot,i,storeGun)?'<b>Owned</b>':i.need?'<b class="rankLock">'+Math.floor(Math.min(99,100*heads/i.need[storeGun]))+'%</b>':i.rank?'<b class="rankLock">Rank '+i.rank+'</b>':hush(i)?'<b class="rankLock">Secret</b>':bits(i.cost)),'try-'+i.key,
      'sample r-'+(i.rarity||'common')+(i.key===item.key?' selected':'')+(active?' worn':owns(career,slot,i,storeGun)?' mine':''))
  }).join('')||'<div class="nothing">'+(storeShow==='new'?'You own everything here.':'Nothing here yet.')+'</div>';
  return '<div class="fittingRoom '+(gun?'armory':storeTab)+' is-'+slot+'">'+preview+(place?'':'<div class="categories">'+categories+'</div>')+(storeDye?dyeGrid()+'</div>':(dyes?'<div class="shelfSide">'+dyeRow():'')+'<div class="samples'+(!shown.length?' none':items.length>16?' crowd':items.length>12?' heaps':items.length>8?' lots':items.length>6?' many':items.length===2?' pair':'')+'">'+cells+'</div></div>'+(dyes?'</div>':''))
}
function lockerHTML(){
  const rank=rankFor(career.lifetime),pct=100*(career.lifetime-rank.start)/(rank.next-rank.start);
  const up=storeTab==='perks',tabs=up?button('All perks','tab-perks','purple')+button('Cred bonuses','creds'):[['style','Character'],['paint','Gun skins'],['pal','Companions'],['fx','Effects'],['place','Locations'],['sets','Outfits']].map(([id,name])=>button(name,'tab-'+id,storeTab===id?'pink':'')).join('');
  const upcoming=rankRewards.find(i=>i.rank>rank.level);
  const prize=upcoming?'Rank '+upcoming.rank+' reward · '+rewardText(upcoming):'All rank rewards unlocked';
  const hints={
    perks:'Permanent upgrades for solo and duo. Three levels each.',
    style:storeDye?'Colours are free. Patterns work on everything you can colour, and the first four take any colour you like.':storeSlot==='back'&&backNotes[previewItem]?backNotes[previewItem]:'Pick your survivor, then try on a piece and buy it. Some things go well together.',
    paint:({overgrown:'Grows with every 100 kills in a run. In full bloom at 500.',meltdown:'Heats up every 10 on your combo. Lose the combo and it cools.',infest:'Another duck climbs on every five waves. This is not covered by the warranty.'})[previewItem]||'Buy a finish once for every gun. Headhunter is earned gun by gun, with headshot kills.',
    pal:hush(catalog.pal.find(i=>i.key===previewItem)||catalog.pal[0])?'Somebody has gone missing. Try looking where nobody would.':palNotes[previewItem]||palNotes.none,
    fx:storeSlot==='walk'&&!hush(catalog.walk.find(i=>i.key===previewItem)||catalog.walk[0])&&rideNotes[previewItem]?rideNotes[previewItem]:'Things you see in the middle of a fight. None of them change how the game plays.',
    sets:'Save your whole look, companion and gun skins included, and put it back on in one click.',
    place:'Fight somewhere else, against a crowd dressed for it. Your main menu moves there too.'
  };
  return '<div class="notes"><h1 id="panelTitle">'+(up?'Perks':'Customisation')+'</h1><div class="tabs">'+tabs+'</div>'+wallet()+'</div>'+closeButton+
    (storeTab==='perks'?'':'<div class="shelfTools">'+(storeDye||storeTab==='sets'?'':[['all','All'],['own','Owned'],['new','Not owned']].map(([k,n])=>button(n,'show-'+k,storeShow===k?'gold':'')).join(''))+'</div>')+    '<div class="storeHint" role="status">'+(localOnly?'Storage unavailable. Purchases will only last until you close this page.':['style','fx'].includes(storeTab)&&setsOn.size?setLine():notice||(storeTab==='style'&&storeSlot==='style'?'Every style works in every hair colour. Hats come off when you pick one, so you can show it off.':hints[storeTab]))+'</div>'+
    (storeTab==='perks'?perkHTML():storeTab==='sets'?setsHTML():fittingRoom())+
    (up?'<div class="career"><strong>Rank '+rank.level+' · '+rank.title+'</strong><div class="rankTrack"><i style="width:'+pct+'%"></i></div>'+
    '<span>'+fmt(rank.next-career.lifetime)+' to rank '+(rank.level+1)+'</span><span><b>'+prize+'</b></span></div>':'')
}
const backFit={};
// Work out once how big each back item is, from the pixels it draws
function fitBacks(){
  if(backFit.done)return;backFit.done=true;const el=document.createElement('canvas'),prev=c;
  for(const {key} of catalog.back){
    if(key==='none')continue;c=setup(el,300,300,1);try{local(200,240,1,0,()=>backArt[key](0,game))}catch{continue}
    const px=el.getContext('2d').getImageData(0,0,el.width,el.height).data,k=el.width/300;let a=1e4,b=1e4,d=0,e=0;
    for(let y=0;y<el.height;y++)for(let x=0;x<el.width;x++)if(px[(y*el.width+x)*4+3]>40){a=Math.min(a,x);d=Math.max(d,x);b=Math.min(b,y);e=Math.max(e,y)}
    if(d>a)backFit[key]=[Math.min(1.5,74/((e-b)/k),140/((d-a)/k)),200-(a+d)/2/k,240-(b+e)/2/k]
  }
  c=prev
}
function paintPreviews(){
  if(storeTab==='style'&&storeSlot==='back')fitBacks();
  if(storeTab==='perks')return;
  if(storeTab==='sets')return paintSets();
  const painting=storeTab==='paint';
  const draw=(el,key,small)=>{
    if(small&&storeTab==='style'&&storeSlot==='back'&&key!=='none'){
      const [s,x,y]=backFit[key]||[1,20,50],prev=c;c=setup(el,156,84,2);local(78,42,s,0,()=>{c.translate(x,y);withDye({...career.outfit,back:key},'back',()=>backArt[key](0,game))});c=prev;return
    }
    if(painting){const g=game.configure(storeGun,!small&&gunDressed?optionsFor(storeGun).map(m=>m.key):[]);gunArt(el,{...g,paint:key});return}
    if(extras[storeSlot])return sampleArt(el,storeSlot,key,small);
    const prev=c,outfit={...career.outfit,walk:'classic',dyes:small?{...career.outfit.dyes,...(dyeable[storeSlot]?{[storeSlot]:career.dyeOf[dyeSpot(storeSlot,key)]||['','']}:{})}:triedDyes(),[storeSlot]:key};
    if(storeSlot==='survivor'&&key!==career.outfit.survivor)usualHair(outfit);
    if(small&&storeSlot!=='back')outfit.back='none';
    if(storeSlot!=='body')outfit.body='none';
    if(storeSlot==='style'||small&&storeSlot==='hair')outfit.hat='none';
    // Crop each thumbnail to the body part being edited. Show the entire
    // equipped outfit in the main preview, even when two items overlap.
    const thumb=small?{
      hat:['chef','top','crown','cat'].includes(key)?[.98,0,118]:key==='dave'||key==='pillow'?[1.04,-2,114]:[1.2,4,109],hair:[1.14,18,103],skin:[1.3,0,88],face:[1.3,-4,85],
      beard:[1.5,-6,77],eyes:[1.56,-6,87],top:[1.62,3,43],chest:[1.75,2,44],
      arms:[1.72,14,52+(key==='buddy'||key==='parrot'||key==='flame'?9:0)],legs:[2.6,0,14],knees:[3,0,13],shoes:[key==='wellies'?2.7:3,2,key==='boots'||key==='kicks'||key==='wellies'?9:6],style:[1.1,14,92.5],body:[1.9,4,70],back:[.74,20,61],survivor:[1.95,9,68]
    }[storeSlot]:null;
    if(thumb){
      if(storeSlot==='skin')Object.assign(outfit,{hat:'none',style:outfit.survivor==='lottie'?'own':'bald',beard:'shave',eyes:'none'});
      if(['top','chest'].includes(storeSlot))outfit.arms='none';
      if(storeSlot==='face')outfit.beard=outfit.eyes='none';
      if(storeSlot==='legs')outfit.knees='none';
      if(storeSlot==='beard')outfit.eyes='none';
      if(storeSlot==='top')outfit.chest='none'
    }
    const [scale,dx,dy]=thumb||[1.95,0,71];
    const [w,h]=!small?[300,320]:['survivor','body'].includes(storeSlot)?[240,290]:storeSlot==='style'?[156,104]:[156,84];
    c=setup(el,w,h,2);
    if(!small){
      oval(150,302,93,14,'#0a1d32af','#81dfef',2);oval(150,300,63,8,'#071627aa')
    }
    // Most of what you buy is seen from behind a gun
    if(!small&&armedLook&&storeTab==='style'){
      const held=knownGuns().includes(game.gun.id)?game.gun.id:0,g=game.configure(held,game.gun.mods);g.paint=career.paint[held]||'stock';
      player(Object.create(game,{scale:{value:1.62},time:{value:0},reload:{value:0},kick:{value:0},daze:{value:0},gun:{value:g},portrait:{value:false},outfit:{value:outfit},player:{value:{x:118,y:300,step:0,walk:0}},aim:{value:{x:1100,y:170}}}));c=prev;return
    }
    player({player:{x:w/2+dx*scale,y:h/2+dy*scale,step:0,walk:0},angle:()=>0,
      time:0,scale,kick:0,reload:0,portrait:true,outfit,bodyOnly:small&&['top','chest','arms','legs','knees','shoes'].includes(storeSlot)});
    c=prev
  };
  if($('tryArt'))draw($('tryArt'),previewItem,false);
  if(borrowed)drawBorrower();if(cheeseAt)drawCheese();
  for(const el of panel.querySelectorAll('[data-dye]')){
    const [kind,key='']=el.dataset.dye.split('.'),now=dyeNow(),o={...career.outfit,[storeSlot]:previewItem,dyes:{[storeSlot]:kind==='c'?[key,now[1]]:[now[0],key]}},prev=c;
    c=setup(el,104,44,2);withDye(o,storeSlot,()=>{rect(3,3,98,38,dyeBase(storeSlot,o)[0],null,0,9)});rect(3,3,98,38,null,INK,3.4,9);c=prev
  }
  for(const canvas of panel.querySelectorAll('[data-item]'))draw(canvas,canvas.dataset.item,true)
}

// ---------- kit.js ----------
// Power-ups. They are bought with run cash but belong to the player, so they carry over between runs.
// Like the stats, changes wait in a log and are saved together with the run they happened in.
let kitLog={},kitPick='',kitShown='',boostsShown='';
const kitItem=k=>kitList.find(i=>i.key===k);
const kitCount=k=>coop?coop.g.kit?.[k]||0:Math.max(0,(career.kit[k]||0)+(kitLog[k]||0));
function changeKit(k,n){kitLog[k]=(kitLog[k]||0)+n}
function commitKit(){
  for(const [k,n] of Object.entries(kitLog)){
    const left=Math.min(99,Math.max(0,(career.kit[k]||0)+n));
    if(left)career.kit[k]=left;else delete career.kit[k]
  }
  kitLog={}
}
function buyKit(k){
  const item=kitItem(k),held=kitCount(k);if(!item||held>=item.most)return;
  const cost=game.price(kitCost(item,held));if(game.cash<cost)return;
  changeKit(k,1);game.pay(cost,'kit',k)
}
const ownedKit=()=>kitList.filter(i=>kitCount(i.key));
function pickKit(step){
  const list=ownedKit();if(!list.length)return;
  const at=list.findIndex(i=>i.key===kitPick);kitPick=list[(at+step+list.length)%list.length].key;
  fx(900,1100,.05,.08);renderKit()
}
// Aimed at the crosshair with a mouse. A tap has no crosshair, so it goes for the thick of the crowd.
let kitNext=null;const kitGone={};
function useKit(k,atCrosshair=false){
  if(practice||lessonOn())return;
  if(overlay||game.mode!=='fight'||!kitCount(k))return;
  if(k==='nuke'&&game.nuked){pop(game.player.x+60*game.scale,game.player.y-120*game.scale,'Next nuke in '+game.nukeWait+(game.nukeWait>1?' waves':' wave'),'#ffd257',26,1.4);fx(220,150,.1,.16,'square');return}
  if(game.useCool>0){kitNext={k,atCrosshair,wave:game.wave};return}
  if(coop){const at=atCrosshair&&kitItem(k).aimed?{x:Math.round(game.aim.x),y:Math.round(game.aim.y)}:{};if(coop.guest)game.useCool=.35;if(kitCount(k)===1)kitGone[k]=performance.now();coop.order('use',{key:k,...at});return renderKit()}
  if(atCrosshair&&kitItem(k).aimed?game.use(k,game.aim.x,game.aim.y):game.use(k)){changeKit(k,-1);if(!kitCount(k))kitGone[k]=performance.now();renderKit()}
}
const kitSVG={
  grenade:'<path fill="#6f8f3f" d="M14 26Q14 14 26 14Q40 14 40 30Q40 46 27 46Q14 46 14 26Z"/><path fill="#a9c95f" stroke="none" d="M18 26Q18 18 25 17L22 30Z"/><path d="M27 14V46M14 30H40M17 21H37M17 39H37" stroke-width="2"/><path fill="#98acc3" d="M20 6H33V15H20Z"/><path fill="none" d="M33 9Q46 10 44 26"/><circle cx="14" cy="9" r="5" fill="none"/>',
  mine:'<path fill="#465573" d="M6 36Q6 24 26 24Q46 24 46 36V42H6Z"/><path fill="#98acc3" stroke="none" d="M10 34Q14 28 26 28V32Z"/><path fill="#ff5a3c" d="M19 24Q19 15 26 15Q33 15 33 24Z"/><path d="M4 42H48M12 24L8 17M40 24L44 17"/>',
  molotov:'<path fill="#c2703d" d="M17 24L21 16V9H31V16L35 24V44Q35 47 32 47H20Q17 47 17 44Z"/><path fill="#ffb35c" stroke="none" d="M20 30H32V44H20Z"/><path fill="#fff3cf" d="M21 9L18 3L25 5L30 1L31 9Z"/><path fill="#ff6a2c" d="M34 12Q44 8 40 -1Q50 6 47 16Q43 23 36 19Z"/>',
  pillow:'<path fill="#fff" d="M-2 9Q5 13 10 11Q26 5 42 11Q47 13 54 9Q49 16 51 20Q55 26 51 32Q49 36 54 43Q47 39 42 41Q26 47 10 41Q5 39 -2 43Q3 36 1 32Q-3 26 1 20Q3 16 -2 9Z"/><path fill="#e2e2ec" stroke="none" d="M2 33Q26 40 50 33Q48 36 50 39Q46 37.5 42 39Q26 45 10 39Q6 37.5 2 39Q4 36 2 33Z"/><text x="26" y="33" text-anchor="middle" font-family="Barlow" font-weight="700" font-style="italic" font-size="20" fill="#ffc62e" stroke="#8a5a10" stroke-width="3" paint-order="stroke">COSY</text>',
  combo:'<path fill="#ffcc41" d="M26 3L33 18L49 20L37 31L40 47L26 39L12 47L15 31L3 20L19 18Z"/><path fill="none" d="M26 17V33M18 25H34" stroke-width="5"/>',
  freeze:'<path fill="#8fe3ff" d="M26 2L31 9L26 14L21 9ZM26 50L31 43L26 38L21 43ZM4 14L13 14L14 21L6 22ZM48 38L39 38L38 31L46 30ZM48 14L39 14L38 21L46 22ZM4 38L13 38L14 31L6 30Z"/><path d="M26 12V40M13 18L39 34M39 18L13 34" stroke-width="9"/><path d="M26 12V40M13 18L39 34M39 18L13 34" stroke="#8fe3ff" stroke-width="4.4"/><circle cx="26" cy="26" r="6" fill="#eafcff"/>',
  ammo:'<path fill="#ffb93f" d="M8 22H18V46H8ZM22 22H32V46H22ZM36 22H46V46H36Z"/><path fill="#ff7a4a" d="M8 22Q8 10 13 5Q18 10 18 22ZM22 22Q22 10 27 5Q32 10 32 22ZM36 22Q36 10 41 5Q46 10 46 22Z"/><path d="M8 40H46"/>',
  cash:'<path fill="#6cc04a" d="M4 15L44 9L48 33L8 39Z"/><circle cx="26" cy="24" r="8" fill="#d8f5b0"/><path d="M26 18V30M29 20Q23 18 23 22Q23 24 26 24Q29 24 29 27Q28 30 22 28" fill="none" stroke-width="2.4"/><path fill="#ffcc41" d="M30 34L36 32L38 44L32 46Z"/><path d="M32 50L30 43" stroke="none"/>',
  turret:'<path fill="#465573" d="M12 47L20 30H32L40 47Z"/><path fill="#98acc3" d="M11 14H33V31H11Z"/><path fill="#ffcc41" stroke="none" d="M14 17H20V28H14Z"/><path fill="#293649" d="M33 17H49V22H33ZM33 24H47V28H33Z"/><path fill="#ff5a3c" d="M18 14V8H26V14Z"/>',
  car:'<path fill="#ef4d44" d="M3 32L8 21L17 19L23 10H37L43 20L49 23V37H3Z"/><path fill="#bfeaff" d="M22 19L26 13H31V19ZM34 13H36L39 19H34Z"/><path fill="#fff3a8" d="M44 25H49V30H44Z"/><circle cx="14" cy="38" r="7" fill="#293649"/><circle cx="38" cy="38" r="7" fill="#293649"/><circle cx="14" cy="38" r="2.5" fill="#dfe8f4"/><circle cx="38" cy="38" r="2.5" fill="#dfe8f4"/>',
  nuke:'<circle cx="26" cy="26" r="22" fill="#ffcc41"/><path fill="#101926" stroke="none" d="M26 22L17 8Q26 3 35 8ZM22 28L5 29Q6 39 15 44ZM30 28L47 29Q46 39 37 44Z"/><circle cx="26" cy="26" r="4" fill="#101926"/>',
  head:'<path fill="#9ed659" d="M8 28Q6 8 26 7Q46 8 44 26Q43 44 26 46Q10 46 8 28Z"/><circle cx="19" cy="25" r="6" fill="#fff7c0"/><circle cx="34" cy="25" r="7" fill="#fff7c0"/><path fill="none" stroke="#ff4a35" stroke-width="3.4" d="M26 -1V12M26 40V53M-1 26H11M41 26H53"/><circle cx="26" cy="26" r="17" fill="none" stroke="#ff4a35" stroke-width="3.4"/>',
  rate:'<path fill="#ffcc41" d="M30 2L10 29H23L18 50L42 20H28Z"/>',
  aim:'<circle cx="26" cy="26" r="21" fill="#fff7da"/><circle cx="26" cy="26" r="14" fill="#ef4d44"/><circle cx="26" cy="26" r="7" fill="#fff7da"/><circle cx="26" cy="26" r="2.5" fill="#101926"/>',
  slow:'<path fill="#a86a32" d="M8 12Q8 4 26 4Q44 4 44 12V26Q44 33 40 33Q37 33 37 38Q37 47 33 47Q29 47 29 38Q29 32 26 32Q22 32 22 37Q22 42 19 42Q15 42 15 36Q15 31 12 31Q8 31 8 25Z"/><path fill="#d79a55" stroke="none" d="M13 11Q17 7 26 7V11Q17 11 15 18Z"/>',
  bits:'<path fill="#ff86b0" d="M24 6Q15 2 11 11Q2 14 6 24Q2 34 11 38Q14 48 25 45V6ZM28 6Q37 2 41 11Q50 14 46 24Q50 34 41 38Q38 48 28 45Z"/><path fill="none" d="M12 20Q18 20 18 26M40 20Q34 20 34 26M14 33Q19 31 21 35M38 33Q33 31 31 35" stroke-width="2.4"/>',
  bags:'<path fill="#dcaa61" d="M3 38Q2 28 14 29Q26 28 25 38Q26 47 14 46Q2 47 3 38ZM27 38Q26 28 38 29Q50 28 49 38Q50 47 38 46Q26 47 27 38ZM14 24Q13 14 26 15Q39 14 38 24Q39 32 26 31Q13 32 14 24Z"/><path fill="#b5f252" d="M26 1L35 11H29V18H23V11H17Z"/>',
  patch:'<path fill="#c6d6dc" d="M6 41L26 21Q23 5 39 6L32 14L38 21L47 13Q50 29 35 30L17 49Q3 53 6 41Z"/><circle cx="13" cy="42" r="2"/>',
  mod:'<circle cx="26" cy="26" r="13" fill="#98acc3"/><path fill="#98acc3" d="M22 2H30L31 10H21ZM22 50H30L31 42H21ZM2 22V30L10 31V21ZM50 22V30L42 31V21ZM7 13L13 7L19 12L12 19ZM45 13L39 7L33 12L40 19ZM7 39L13 45L19 40L12 33ZM45 39L39 45L33 40L40 33Z"/><circle cx="26" cy="26" r="6" fill="#ffcc41"/>',
  pack:'<path fill="#ff86b0" d="M6 20H46V47H6Z"/><path fill="#ffb8d2" d="M3 13H49V23H3Z"/><path fill="#ffcc41" d="M22 13H30V47H22Z"/><path fill="#ffcc41" d="M26 13Q12 13 14 5Q18 -1 26 13Q34 -1 38 5Q40 13 26 13Z"/>'
};
const kitIcon=(k,cls='')=>'<svg class="'+cls+'" aria-hidden="true" viewBox="-3 -3 58 58" stroke="#0b1424" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">'+kitSVG[k]+'</svg>';
let bagOpen=false;
// ---------- On a phone, everything slows right down while you choose and throw ----------
// Not in duo, where the other player is still fighting at full speed.
let throwing=null,slowLeft=8,slowNow=1,chooseFor=0;
const slowTo=.1,slowMost=8,slowRefill=slowMost/20;
const choosing=()=>touch&&!overlay&&game.mode==='fight'&&(bagOpen||!!throwing);
function kitSlow(dt){
  // One allowance, however often the bag is opened. When it runs out the bag stays usable at full speed.
  // A choice nobody finishes is put away after the same eight seconds, so you can always get back to shooting.
  if(choosing()){slowLeft=Math.max(0,slowLeft-dt);chooseFor+=dt;if(chooseFor>=slowMost){chooseFor=0;bagOpen=false;stopThrow();renderKit()}}else chooseFor=0;
  if(!choosing()&&game.mode==='fight'&&!overlay)slowLeft=Math.min(slowMost,slowLeft+dt*slowRefill);
  const to=choosing()&&!coop&&slowLeft>0?slowTo:1;slowNow=to<slowNow?Math.max(to,slowNow-dt*6):Math.min(to,slowNow+dt*3);
  stage.classList.toggle('slowed',slowNow<.6);return slowNow
}
function stopThrow(){if(!throwing)return;throwing=null;$('throwRing').hidden=$('throwTip').hidden=true;renderKit()}
function startThrow(k){
  throwing={k,id:null};bagOpen=false;liftStick();rightPointer=null;fireHeld=false;
  $('throwTip').innerHTML='<b>'+kitItem(k).name+'</b> Tap where you want it';$('throwTip').hidden=false;fx(700,900,.05,.08);renderKit()
}
function ringAt(p){const el=$('throwRing');el.hidden=false;el.style.left=100*p.x/game.W+'%';el.style.top=100*p.y/game.H+'%'}
// Every touch on the field belongs to the throw until it is over. True means it has been dealt with.
function throwDown(e,p){
  if(bagOpen&&!throwing){bagOpen=false;renderKit();return true}
  if(!throwing)return false;if(throwing.id===null){throwing.id=e.pointerId;ringAt(p)}return true
}
function throwMove(e,p){if(!throwing||throwing.id!==e.pointerId)return false;ringAt(p);return true}
function throwUp(e,p){
  if(!throwing||throwing.id!==e.pointerId)return false;const k=throwing.k;stopThrow();
  if(e.type==='pointerup'&&p.x>game.line){const was=game.aim;game.aim={x:clamp(p.x,0,game.W),y:clamp(p.y,0,game.H)};useKit(k,true);if(!kitNext)game.aim=was}
  return true
}
function renderKit(){
  if(kitNext&&!(game.useCool>0)){const n=kitNext;kitNext=null;if(n.wave===game.wave)useKit(n.k,n.atCrosshair)}
  const recent=i=>performance.now()-(kitGone[i.key]||-1e9)<1100,list=game.mode==='fight'?kitList.filter(i=>kitCount(i.key)||recent(i)):[],ready=list.filter(i=>kitCount(i.key));
  if(ready.length&&!ready.some(i=>i.key===kitPick))kitPick=ready[0].key;
  const bagged=touch&&list.length>1;if(!bagged||game.mode!=='fight')bagOpen=false;if(throwing&&(game.mode!=='fight'||overlay||!kitCount(throwing.k)))stopThrow();
  const now=list.map(i=>i.key+kitCount(i.key)).join()+bagged+bagOpen+'|'+kitPick+'|'+touch+'|'+game.nuked+(kitNext?.k||'')+(throwing?.k||'');
  $('kit').classList.toggle('cooling',game.useCool>0);
  if(now===kitShown)return;kitShown=now;
  $('kit').classList.toggle('bagged',bagged);$('kit').innerHTML=(bagged?'<button class="kitSlot bag'+(bagOpen?' open':'')+'" data-bag aria-label="'+(bagOpen?'Close':'Open')+' power-ups">'+(bagOpen?'<i>×</i>':kitIcon(kitPick)+'<b>'+ready.reduce((n,i)=>n+kitCount(i.key),0)+'</b>')+'</button>':'')+(bagged&&!bagOpen?[]:list).map(i=>'<button class="kitSlot'+(i.key===kitPick&&!touch?' picked':'')+(kitNext?.k===i.key?' next':'')+(!kitCount(i.key)||i.key==='nuke'&&game.nuked?' spent':'')+'" data-kit="'+i.key+'" title="'+i.name+'" aria-label="Use '+i.name+', '+kitCount(i.key)+' left">'+kitIcon(i.key)+'<b>'+kitCount(i.key)+'</b></button>').join('')+
    (list.length&&!touch?'<span class="kitKeys"><kbd>E</kbd> Use'+(list.length>1?' <kbd>Q</kbd> Next':'')+'</span>':'');
  stackLeft()
}
function renderBoosts(){
  const now=Object.entries(game.active).map(([k,v])=>k+Math.ceil(v)).join();
  if(now===boostsShown)return;
  const count=n=>n?n.split(',').length:0,moved=count(now)!==count(boostsShown);boostsShown=now;
  $('boosts').innerHTML=Object.entries(game.active).map(([k,v])=>'<span class="boost'+(v<6?' ending':'')+'">'+effectNames[k]+'<b>'+Math.ceil(v)+'</b></span>').join('');
  if(moved)stackLeft()
}
// Pop-ups sit under whatever else is on the left.
function stackLeft(){
  const rem=parseFloat(document.documentElement.style.fontSize)||1,tall=id=>$(id).childElementCount?$(id).offsetHeight/rem+9:0,row=tall('kit');
  stage.style.setProperty('--row',row.toFixed(0)+'rem');stage.style.setProperty('--drop',(row+tall('boosts')).toFixed(0)+'rem')
}
document.addEventListener('click',e=>{
  if(e.target.closest?.('[data-bag]')){if(throwing){stopThrow();return}bagOpen=!bagOpen;if(bagOpen&&!coop){fireHeld=queued=false;rightPointer=null}renderKit();return field.focus({preventScroll:true})}
  const b=e.target.closest?.('[data-kit]');if(!b)return;
  if(throwing){const same=throwing.k===b.dataset.kit;stopThrow();if(same)return}
  if(touch&&kitItem(b.dataset.kit).aimed&&kitCount(b.dataset.kit)&&!practice&&!lessonOn()&&!overlay&&game.mode==='fight'){kitPick=b.dataset.kit;return startThrow(kitPick)}
  bagOpen=false;
  kitPick=b.dataset.kit;useKit(b.dataset.kit);field.focus({preventScroll:true})
});
function kitShopHTML(){
  return '<div class="kitNote">'+(coop?'In co-op, power-ups last until the end of this run.':'Power-ups are yours to keep. Use them now, or save them for another run.')+'</div><div class="kitGrid">'+kitList.map(i=>{
    const n=kitCount(i.key),wait=i.key==='nuke'?game.nukeWait:0,full=n>=i.most,cost=game.price(kitCost(i,n));
    return '<div class="kitCard'+(n?' has':'')+'">'+kitIcon(i.key)+'<h3>'+i.name+'</h3><p>'+i.text+(i.key==='nuke'?wait?' <b>Ready again in '+wait+(wait>1?' waves':' wave')+'.</b>':' One every '+nukeEvery+' waves.':'')+'</p><footer><span'+(n>i.most?' title="The shop stops at '+i.most+'. Rewards do not."':'')+'>'+(n>i.most?n+' owned':n+' / '+i.most)+'</span>'+button(full?'Full':CASH(cost)+lacks(cost,game.cash),'kit-'+i.key,'act gold',full||game.cash<cost)+'</footer></div>'
  }).join('')+'</div>'
}
// ---------- Boss rewards ----------
function rewardHTML(){
  const g=game;
  return splash+'<h1 id="panelTitle">Boss <em>down!</em></h1><p>Pick one reward. The timed ones start with your next wave.</p><div class="prizes">'+(g.offer||[]).map(k=>
    '<button class="prize '+(k==='bits'||k==='pack'?'pinkish':prizes[k].time?'timed':'')+'" data-op="take-'+k+'">'+kitIcon(k)+'<strong>'+prizes[k].name+'</strong><span>'+prizes[k].text(g)+'</span></button>').join('')+'</div>'+(g.swaps?'<div class="row">'+button('Three others · '+g.swaps+' left','swap')+'</div>':'')
}
function takePrize(key){
  if(coop){coop.order('take',{key});fx(520,1240,.12,.3,'triangle');if(!coop.guest)coop.show(coop.view);return}
  const got=game.take(key);if(!got)return;
  if(got.kit)for(const [k,n] of Object.entries(got.kit))changeKit(k,n);
  saveRun(p=>{if(got.bits){p.bits+=got.bits;p.lifetime+=got.bits;mergeStats(p.stats,{bits:got.bits});notePaid(p,'boss:'+game.rid+':'+game.done,got.bits);claimRanks(p)}});
  fx(520,1240,.12,.3,'triangle');fx(1240,1860,.07,.35,'sine',.12);
  game.mode==='clear'?setOverlay('clear'):setOverlay('')
}

// ---------- daily.js ----------
// The daily run. The date is the seed, so everybody gets the same waves, twist and tasks without a server.
const dailyTarget=8;
const twists=[
  {name:'Pay day',text:'Double cash, but zombies have 30% more health.',rules:{cash:2,hp:1.3}},
  {name:'Paper bags',text:'Sandbags have half their health. Kills pay 75% more.',rules:{wall:.5,cash:1.75}},
  {name:'Rush hour',text:'Zombies are 25% faster and pay 50% more.',rules:{speed:1.25,cash:1.5}},
  {name:'Boss season',text:'A boss every third wave.',rules:{bosses:3}},
  {name:'Shell shock',text:'Start with the Shotgun and $300.',start:{gun:9,cash:300}},
  {name:'Long shot',text:'Start with the Huntsman. Every magazine is half size.',rules:{mag:.5},start:{gun:3}},
  {name:'Fast hands',text:'Reloads take half the time, but magazines are half size.',rules:{mag:.5,reload:.5}},
  {name:'Heavy night',text:'Zombies are 25% slower with 50% more health, and pay 20% more.',rules:{speed:.75,hp:1.5,cash:1.2}},
  {name:'Robin Hood',text:'Start with the Crossbow. Kills pay 25% less.',rules:{cash:.75},start:{gun:11}},
  {name:'Fragile lot',text:'Zombies have 35% less health but move 40% faster.',rules:{hp:.65,speed:1.4}}
];
const dailyTasks=[
  // stat, text, three sizes of target
  ['kills','Kill # zombies',[80,120,160]],['headkills','Get # headshot kills',[50,80,110]],['waves','Clear # waves',[8,12,16]],['bosses','Kill # bosses',[1,2,3]],
  ['legs','Shoot # legs',[15,25,40]],['reloads','Reload # times',[25,40,60]],['spent','Spend $#',[1000,2000,3500]],['perfect','Clear # waves with the sandbags untouched',[2,4,6]],
  ['itemkills','Kill # zombies with power-ups',[8,15,25]],['g9.kills','Kill # zombies with the Shotgun',[15,30,45]],['g1.kills','Kill # zombies with the Vector',[25,40,60]],
  ['g0.kills','Kill # zombies with the Pistol',[25,40,60]],['g2.kills','Kill # zombies with the Desert Eagle',[15,30,45]],['z1','Kill # sprinters',[12,20,30]],['z6','Kill # crawlers',[10,18,28]],['lastkill','Get # kills with the last round in the magazine',[4,7,10]]
];
const taskBits=[60,90,130];
const dayName=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayBefore=day=>{const [y,m,d]=day.split('-').map(Number);return dayName(new Date(y,m-1,d-1))};
const dayDice=(day,salt)=>dice([...day].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,17)+salt*104729);
// Days are counted rather than rolled, so the same twist never comes up twice in a row.
const twistOf=day=>{const [y,m,d]=day.split('-').map(Number);return twists[(Math.round(Date.UTC(y,m-1,d)/864e5)*7)%twists.length]};
const tasksOf=day=>{
  const rnd=dayDice(day,3),pool=[...dailyTasks];
  return [0,1,2].map(size=>{const [stat,text,sizes]=pool.splice(Math.floor(rnd()*pool.length),1)[0];return {stat,goal:sizes[size],bits:taskBits[size],text:text.replace('#',sizes[size].toLocaleString('en-GB'))}})
};
const goalBits=streak=>200+Math.min(5,Math.max(0,streak-1))*40;
// Turn the page when the date changes.
function openDay(){
  const today=dayName();if(career.daily.day===today)return;
  // A daily run that goes past midnight still belongs to the day it started.
  if(game.daily&&game.daily===career.daily.day&&liveRun())return;
  syncCareer();const d=career.daily;if(d.day===today)return;
  const kept=d.last===dayBefore(today)?d.streak:0,base={};
  for(const t of tasksOf(today))base[t.stat]=stat(t.stat);
  career.daily={day:today,base,done:[],score:0,wave:0,runs:0,goal:false,streak:kept,last:d.last,bestStreak:d.bestStreak};persist()
}
const taskDone=(t,i)=>career.daily.done.includes(i)?t.goal:Math.min(t.goal,Math.max(0,stat(t.stat)-(career.daily.base[t.stat]||0)));
function payBits(n,change,key){
  syncCareer();change?.(career.daily);notePaid(career,key,n);career.bits+=n;career.lifetime+=n;mergeStats(career.stats,{bits:n});claimRanks(career);persist()
}
function checkTasks(){
  openDay();
  tasksOf(career.daily.day).forEach((t,i)=>{
    if(career.daily.done.includes(i)||taskDone(t,i)<t.goal)return;
    payBits(t.bits,d=>d.done.push(i),'day:'+career.daily.day+':'+i);toast('Daily task',t.text,'+'+t.bits+' Bits')
  })
}
// Called when a wave of a daily run is cleared or lost.
function scoreDaily(){
  const g=game,d=career.daily;if(!g.daily||g.daily!==d.day)return;
  if(g.score>d.score||g.done>d.wave){syncCareer();career.daily.score=Math.max(career.daily.score,g.score);career.daily.wave=Math.max(career.daily.wave,g.done);persist()}
  if(g.done>=dailyTarget&&!career.daily.goal){
    const streak=career.daily.last===dayBefore(g.daily)?career.daily.streak+1:1,n=goalBits(streak);
    payBits(n,x=>{x.goal=true;x.streak=streak;x.last=g.daily;x.bestStreak=Math.max(x.bestStreak,streak)},'goal:'+g.daily);
    toast('Daily run',streak>1?streak+' days in a row':'Wave '+dailyTarget+' cleared','+'+n+' Bits')
  }
}
const liveRun=()=>game.mode!=='ready'||game.done||game.continues;
function dailyHTML(){
  openDay();
  const d=career.daily,t=twistOf(d.day),live=liveRun(),mine=live&&game.daily===d.day,next=goalBits(d.goal?d.streak:(d.last===dayBefore(d.day)?d.streak+1:1));
  const nice=new Date(d.day+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  return closeButton+'<h1 id="panelTitle">Daily run</h1><p class="dayName">'+nice+' · The same for everyone. Your perks and bonuses are switched off</p><div class="dailyTop">'+
    '<section class="twist"><small>Today\'s twist</small><h2>'+t.name+'</h2><p>'+t.text+'</p></section>'+
    '<section class="target'+(d.goal?' done':'')+'"><small>'+(d.goal?'Done today':'Today\'s target')+'</small><h2>Clear wave '+dailyTarget+'</h2><p>'+(d.goal?'Come back tomorrow for '+goalBits(d.streak+1)+' Bits.':'Worth '+bits(next)+'')+'</p></section>'+
    '<section><small>Your best today</small><h2>'+(d.score?fmt(d.score):'–')+'</h2><p>'+(d.score?'Wave '+d.wave+' cleared':'Not played yet')+' · Streak <b>'+d.streak+'</b></p></section></div>'+
    '<div class="tasks">'+tasksOf(d.day).map((k,i)=>{const n=taskDone(k,i),done=d.done.includes(i);return '<section class="'+(done?'done':'')+'"><div><h3>'+k.text+'</h3><span>'+(done?'Done':'+'+k.bits+' Bits')+'</span></div><div class="recTrack"><i style="width:'+100*n/k.goal+'%"></i></div><small>'+fmt(n)+' / '+fmt(k.goal)+' · any run counts</small></section>'}).join('')+'</div>'+
    '<div class="row">'+(mine?button('Continue daily run','play','green'):live?'<p class="busy">You have a run in progress. Bank it first to play today\'s.</p>'+button('End run &amp; bank','restart','pink'):button(d.runs?'Play again':'Start daily run','daily-go','green'))+'</div>'
}
function startDaily(){
  openDay();if(liveRun())return;
  syncCareer();career.daily.runs++;persist();reset(true,career.daily.day)
}

// ---------- recordsui.js ----------
// The Records panel: challenges, feats, bonuses, lifetime stats and top fives.
let recTab='challenges',recGroup='Combat',recPage=0,statTab='overview';
const roman=['','I','II','III','IV','V'];
const freeTokens=()=>Math.max(0,tokensFor(credOf(stat)).earned-tokensUsed(career));
// Ranks can also go up in the middle of a run, from boss rewards and daily tasks.
let shownRank=rankFor(career.lifetime).level;
function noteRank(){
  const level=rankFor(career.lifetime).level;
  for(const r of rankRewards)if(r.rank>shownRank&&r.rank<=level)toast('Rank '+r.rank+' reward',rewardText(r),r.item?'In Customisation':r.kit?'Power-ups':'Head start');
  shownRank=Math.max(shownRank,level)
}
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
    persist();suitUp(game);saveRun();frozen=false;tracker.dirty=true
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
  // A secret weapon says nothing until it has been found.
  gunNames.forEach((n,i)=>{if(guns[i].secret&&!stat('feat.'+guns[i].secret))return;const v=stat('g'+i+'.headkills');list.push({id:'hunt'+i,name:'Headhunter · '+n,lv:v>=headhunterGoals[i]?1:0,v,goal:headhunterGoals[i],unit:'Get # headshot kills with the '+n})});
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
  if(Object.keys(wardrobe).every(slot=>{const i=catalog[slot].find(i=>i.key===career.outfit[slot]);return slot==='survivor'||slot==='body'||slot==='back'||i&&i.key!=='none'&&i.key!=='shave'&&(i.cost||i.rank||i.feat)})&&!stat('feat.dressed'))tracker.feat('dressed')
}
// A new feat is saved the moment you earn it.
function keepFeats(){
  const won=Object.keys(tracker.log).filter(k=>k.startsWith('feat.')&&!career.stats[k]);if(!won.length)return;
  syncCareer();for(const k of won){career.stats[k]=(career.stats[k]||0)+tracker.log[k];delete tracker.log[k]}
  persist()
}
// Finding something hidden pays, once.
const secretBits={bears:1000,lastone:1000,maxed:10000,charged:500,storm:1500,moon:500,overtime:250,sight:250,vandal:1500,gold:250,sets:3000,parcel:300,beans:300,screw:150,lights:150,doze:150,dave:300,loading:150,ascend:1000,handsup:500,breakfast:500,assets:500,fiveaday:500,space:500,fashion:300,snack:500,sack:500,trench:1000,bounds:500,proto:500,conflict:500,sender:1000,calc:250,helped:250,language:300,family:300,spy:300,entrance:500,clearance:1000};
function checkRecords(){
  if(rankFor(career.lifetime).level>shownRank)noteRank();
  if(!tracker.dirty)return;
  wearCheck();tracker.dirty=false;keepFeats();
  const now=snapshot();
  if(levels){
    const had=tokensNow;
    for(const f of feats)if(now['feat.'+f.id]>levels['feat.'+f.id]){
      const pay=secretBits[f.id];toast(f.clue?'Secret found':'Feat unlocked',f.name,pay?'+'+fmt(pay)+' Bits':'+'+f.cred+' Cred');if(pay)payBits(pay,null,'feat:'+f.id);
      const place=catalog.place.find(i=>i.feat===f.id),gun=guns.find(g=>g.secret===f.id),gift=Object.keys(catalog).flatMap(slot=>slot==='place'||slot==='perk'?[]:catalog[slot].filter(i=>i.feat===f.id));
      if(place)toast(place.rarity==='secret'?'Secret location':'Location won',place.name,'In Customisation');if(gun)toast('Secret weapon',gun.name,'In the shop');for(const g of gift)toast('Secret item',g.name,'In Customisation')
    }
    for(const ch of challengeList)for(let n=levels[ch.id]+1;n<=now[ch.id];n++)toast((ch.group==='Skill'?'Skill ':'Challenge ')+roman[n],ch.name,'+'+ch.cred[n-1]+' Cred');
    gunNames.forEach((n,i)=>{if(now['hunt'+i]>levels['hunt'+i])toast('Camo unlocked','Headhunter · '+n,'In Gun skins')});
    for(const g of goals())if(now[g.id]===levels[g.id]&&now.quarter[g.id]>levels.quarter[g.id]&&g.v<g.goal)notice25(g,now.quarter[g.id]*25);
    tokensNow=tokensFor(credOf(stat)).earned;
    if(tokensNow>had)toast('Token earned','Spend it in Records','+'+(tokensNow-had))
  }else tokensNow=tokensFor(credOf(stat)).earned;
  levels=now;
  bookCheck();
  const n=freeTokens(),badge=$('tokenBadge');badge.hidden=!n;badge.textContent=n
}
let tokensNow=0,toastQueue=[],toastBusy=false;
// Progress at 25%, 50% and 75%, bottom left or above the player (see Settings).
let noticeQueue=[],noticeOn=false;
function notice25(g,pct){
  // Not over a menu, where it only covers things
  if(settings.progress==='off'||['menu','records','book','locker','settings','help','daily','codes'].includes(overlay))return;
  noticeQueue=noticeQueue.filter(n=>n.id!==g.id);
  noticeQueue.push({...g,pct});
  // In a busy fight only the closest few are worth reading.
  if(noticeQueue.length>3)noticeQueue.sort((a,b)=>b.pct-a.pct).length=3;
  if(!noticeOn)nextNotice()
}
function nextNotice(){
  if(noticeQueue.length&&danger()){noticeOn=true;$('progressNote').hidden=true;setTimeout(nextNotice,300);return}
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
  if(/Customisation|Gun skins/.test(note||''))gearNew(true);
  if(settings.toasts==='off')return;
  toastQueue.push([kind,title,note]);if(!toastBusy)nextToast()
}
// Anything past the sandbags matters more than a pop-up.
const danger=()=>lessonOn()||!!game.fin||!!ending||!overlay&&game.mode==='fight'&&game.enemies.some(z=>z.hp>0&&z.x<game.line-30*game.scale);
function nextToast(){
  if(toastQueue.length&&danger()){toastBusy=true;setTimeout(nextToast,300);return}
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
  return subTabs(groups.map(g=>[g,g]),recGroup,'group')+'<div class="recGrid'+(['Weapons','Zombies'].includes(recGroup)?' four':'')+'">'+challengeList.filter(c=>c.group===recGroup).map(ch=>{
    const v=stat(ch.stat),lv=levelOf(ch,v),done=lv===5,goal=ch.goals[Math.min(4,lv)];
    return '<section class="feat '+(done?'done':'')+(v&&!done?' going':'')+'"><div class="medal m'+lv+'">'+(roman[lv]||'–')+'</div><div class="body"><h3>'+ch.name+'</h3><p>'+ch.text.replace('#',fmt(goal))+'</p>'+
      '<div class="recTrack"><i style="width:'+(done?100:100*v/goal)+'%"></i></div><div class="tally"><span>'+big(Math.min(v,goal))+' / '+big(goal)+'</span><b>'+(done?'Complete':'+'+ch.cred[lv]+' Cred')+'</b></div></div></section>'
  }).join('')+'</div>'
}
// The collecting ones say how far along you are.
const tallies={sack:['mended',10000],trench:['flock',25],proto:['offmap',20],conflict:['geodeals',5],sender:['refused',3]};
const tallyOf=(id,on)=>on?'':tallies[id]&&stat(tallies[id][0])?' ('+fmt(Math.floor(stat(tallies[id][0])))+' / '+fmt(tallies[id][1])+')':id==='space'&&stat('close')?' ('+fmt(stat('close'))+' / 50)':id==='fiveaday'?' ('+Object.keys(bananas).filter(k=>stat('banana.'+k)).length+' of 5)':id==='ascend'&&stat('ducked')?' ('+fmt(stat('ducked'))+' / 250)':id==='sets'?' ('+outfitSets.filter(s=>stat('set.'+s.key)).length+' found)':id==='vandal'?' ('+Object.keys(sights).filter(k=>k!=='glitch'&&stat('sight.'+k)).length+' found)':'';
function featsHTML(){
  const got=feats.filter(f=>stat('feat.'+f.id)).length;
  return subTabs(featPages.map((p,i)=>[i,p[2]]),recPage,'page').replace('</div>','<span class="count">'+got+' of '+feats.length+' unlocked</span></div>')+'<div class="recGrid n'+(featPages[recPage][1]-featPages[recPage][0])+'">'+feats.slice(...featPages[recPage]).map(f=>{
    const on=stat('feat.'+f.id),hidden=f.clue&&!on;
    return '<section class="feat '+(on?'done':'locked')+(recPage===2||f.clue?' elite':'')+'"><div class="medal '+(on?'m5':'m0')+'">'+(hidden?'?':icon(on?'trophy':'skull'))+'</div><div class="body"><h3>'+(hidden?'Secret':f.name)+'</h3><p>'+(hidden?f.clue:f.text)+tallyOf(f.id,on)+'</p><div class="tally"><span>'+(on?'Unlocked':'Locked')+'</span><b>+'+(f.cred?f.cred+' Cred':fmt(secretBits[f.id])+' Bits')+'</b></div></div></section>'
  }).join('')+'</div>'
}
function bonusesHTML(){
  const free=freeTokens();
  return '<div class="recNote tokens"><b>'+free+'</b><span>'+(free===1?'token':'tokens')+' to spend</span><small>A token costs '+tokenCost+' Cred. Each wave cleared adds 1, each boss 5, in solo and duo. Challenges and feats pay the most.</small></div><div class="recGrid bonus">'+bonuses.map(({key,name,step})=>{
    const n=career.tokens[key]||0,off=career.off.includes(key);
    return '<section class="feat '+(n&&!off?'done':'')+'"><div class="body"><h3>'+name+'</h3><div class="gain">'+(off?'<s>':'')+'+'+Number((n*step).toFixed(2))+'%'+(off?'</s>':'')+(free>0&&n<bonusCap&&!off?'<small> → +'+Number(((n+1)*step).toFixed(2))+'%</small>':'')+'</div><div class="recTrack"><i style="width:'+100*n/bonusCap+'%"></i></div><div class="tally"><span>'+n+' / '+bonusCap+'</span><b>'+step+'% each</b></div>'+
      '<div class="pair">'+button(n>=bonusCap?'Maxed':'Spend 1','token-'+key,'act pink',free<1||n>=bonusCap)+button(off?'Off':'On','toggle-'+key,'act '+(off?'':'green'),!n)+'</div></div></section>'
  }).join('')+'</div>'
}
function clock(s){const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h '+m+'m':m+'m '+Math.floor(s%60)+'s'}
function statsHTML(){
  // Fired, hit and missed always add up, and match the table for each gun
  const s=stat,fired=Math.max(s('shots'),s('hits'));
  const head=subTabs([['overview','Overview'],['guns','Guns'],['kills','Kills by gun'],['buys','Purchases']],statTab,'stat');
  if(statTab==='guns')return head+'<table class="recTable long"><tr><th>Gun</th><th>Fired</th><th>Hit</th><th>Accuracy</th><th>Headshots</th><th>Kills</th><th>Bought</th></tr>'+knownGuns().map(i=>{
    const n=gunNames[i],g=k=>s('g'+i+'.'+k);return '<tr><td>'+n+'</td><td>'+big(g('shots'))+'</td><td>'+big(g('hits'))+'</td><td>'+percent(g('hits'),g('shots'))+'</td><td>'+big(g('heads'))+'</td><td>'+big(g('kills'))+'</td><td>'+(i?fmt(s('buy.gun'+i)):'–')+'</td></tr>'}).join('')+'</table>';
  if(statTab==='kills')return head+'<table class="recTable tight"><tr><th>Zombie</th>'+knownGuns().map(i=>'<th>'+['Pistol','Vector','Eagle','Hunt','AK','M4','M700','M249','Mini','Shotgun','AA-12','Bow','Ray','Arc','Quack','Sawn','Lever','Ranch','Finger','Toast','Money','Banana','Glove'][i]+'</th>').join('')+'<th>All</th></tr>'+[0,1,6,2,7,8,3,9,5,10,4,15,16,17,11,12,13,14].map(t=>
    '<tr><td>'+zombieNames[t]+'</td>'+knownGuns().map(i=>{const n=s('g'+i+'.k'+t);return '<td'+(n?'':' class="nil"')+'>'+big(n)+'</td>'}).join('')+'<td><b>'+big(s('z'+t))+'</b></td></tr>').join('')+'</table>';
  if(statTab==='buys'){
    const label=k=>{
      const [,a,b,c]=k.split('.');
      if(a==='kit')return 'Power-ups';if(a==='repair')return 'Barricade repairs';if(a==='wall')return 'Barricade upgrades';if(a==='contract')return 'Contracts';if(a==='deal')return 'From the salesman';
      if(a==='mod')return ({...Object.fromEntries([...sharedMods,...specials].map(m=>[m[0],m[1]]))})[b]||b;
      if(a==='locker'){const piece=catalog[b]?.find(i=>i.key===c);return (piece?pieceName(b,piece):c)+' ('+(b==='dye'?'Colours':b==='perk'?'Perk':b==='paint'?'Gun skin':kinds2[b]?.[0]||'Outfit')+')';}
      return gunNames[+a.slice(3)]||a
    };
    const all=[...new Set([...Object.keys(career.stats),...Object.keys(tracker.log)])].filter(k=>k.startsWith('buy.')).map(k=>[label(k),s(k)]).sort((a,b)=>b[1]-a[1]).slice(0,14);
    return head+(all.length?'<div class="buys">'+all.map(([n,v])=>'<div><span>'+n+'</span><div class="recTrack"><i style="width:'+100*v/all[0][1]+'%"></i></div><b>'+fmt(v)+'</b></div>').join('')+'</div>':'<div class="empty">Nothing bought yet. The shop is open between waves.</div>')
  }
  const cells=[
    ['Survival',[['Best wave cleared',fmt(s('max.wave'))],['Waves survived',fmt(s('waves'))],['Runs finished',fmt(s('games'))],['Time fighting',clock(s('time'))],['Sections breached',fmt(s('breaches'))],['Continues used',fmt(s('continues'))]]],
    ['Combat',[['Zombies killed',big(s('kills'))],['Best combo','×'+fmt(s('max.combo'))],['Bosses killed',fmt(s('bosses'))],['Headshot kills',big(s('headkills'))],['Damage dealt',big(s('damage'))]]],
    ['Accuracy',[['Accuracy',percent(s('hits'),fired)],['Headshot rate',percent(s('heads'),s('heads')+s('body')+s('legs'))],['Shots fired',big(fired)],['Shots hit',big(s('hits'))],['Shots missed',big(fired-s('hits'))],['Headshots',big(s('heads'))],['Body shots',big(s('body'))],['Leg shots',big(s('legs'))]]],
    ['Economy',[['Cash earned','$'+big(s('cash'))],['Cash spent','$'+big(s('spent'))],['Best kill','$'+big(s('max.kill'))],['Brain Bits earned',big(s('bits'))],['Brain Bits spent',big(s('bitspent'))]]]];
  return head+'<div class="cells grouped">'+cells.map(([h,rows])=>'<section><h3>'+h+'</h3><header><b>'+rows[0][1]+'</b><span>'+rows[0][0]+'</span></header>'+rows.slice(1).map(([n,v])=>'<div><b>'+v+'</b>'+n+'</div>').join('')+'</section>').join('')+'</div>'
}
function boardsHTML(){
  if(!boards.some(b=>career.boards[b.key]?.length))return '<div class="firstOne"><canvas id="podium"></canvas><h2>Your first record is waiting</h2><p>Finish a solo run to put your name here.</p></div>';
  return '<div class="recNote">Your best runs on this device. Each run can appear once per list. Daily runs have their own score.</div><div class="boards">'+boards.map(b=>{
    const list=career.boards[b.key]||[],money=b.key==='cash'||b.key==='hit';
    return '<section><h3>'+b.name+'</h3>'+Array.from({length:5},(_,i)=>{
      const e=list[i];if(!e)return '<div class="slot none"><i>'+(i+1)+'</i><div><b>–</b></div></div>';
      const date=new Date(e.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
      return '<div class="slot p'+(i+1)+'"><i>'+(i+1)+'</i><div><b>'+(money?'$':b.key==='combo'?'×':'')+big(e.v)+'</b><small>'+(b.key==='hit'?(gunNames[e.g]||'')+' · ':'')+'Reached wave '+(e.wave+1)+' · '+date+(e.c?' · '+e.c+(e.c>1?' continues':' continue'):'')+'</small></div></div>'
    }).join('')+'</section>'
  }).join('')+'</div>'
}
// Best runs with somebody else. Kept apart from the solo ones
function duoHTML(){
  if(!career.duos.length&&!stat('co2.games'))return '<div class="firstOne"><canvas id="podium"></canvas><h2>Nobody has joined you yet</h2><p>Finish a duo run to earn a place here. Bring somebody who can aim.</p></div>';
  const n=k=>stat('co2.'+k),top=[['Best wave',stat('max.co2.wave')||'–'],['Without a retry',stat('max.co2.clean')||'–'],['Waves cleared',fmt(n('waves'))],['Runs',fmt(n('games'))]];
  return '<div class="recNote">Runs with a friend, on this device. They do not touch your solo records.</div><div class="duoTop">'+top.map(([k,v])=>'<div><b>'+v+'</b><span>'+k+'</span></div>').join('')+'</div><div class="boards duoBoard"><section><h3>Best together</h3>'+Array.from({length:5},(_,i)=>{
    const d=career.duos[i];if(!d)return '<div class="slot none"><i>'+(i+1)+'</i><div><b>–</b></div></div>';
    return '<div class="slot p'+(i+1)+'"><i>'+(i+1)+'</i><div><b>Wave '+d.wave+(d.mate?' with '+d.mate:'')+'</b><small>'+fmt(d.kills)+' kills · '+new Date(d.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+(d.again?' · '+d.again+(d.again>1?' retries':' retry'):' · no retries')+'</small></div></div>'
  }).join('')+'</section></div>'
}
function ranksHTML(){
  const rank=rankFor(career.lifetime);
  return '<div class="recNote">Every Brain Bit you have ever earned counts towards your rank, even the ones you spent.</div><div class="ranks">'+rankRewards.map(r=>{
    const got=r.rank<=rank.level;
    return '<div class="'+(got?'got':r.rank===rank.level+1?'next':'')+'"><b>'+r.rank+'</b><span>'+rewardText(r)+'</span></div>'
  }).join('')+'</div>'
}
function recordsHTML(){
  const cred=credOf(stat),t=tokensFor(cred),free=freeTokens(),rank=rankFor(career.lifetime);
  const foot=recTab==='ranks'?'<div class="career"><strong>Rank '+rank.level+' · '+rank.title+'</strong><div class="rankTrack"><i style="width:'+100*(career.lifetime-rank.start)/(rank.next-rank.start)+'%"></i></div><span>'+fmt(rank.next-career.lifetime)+' Bits to rank '+(rank.level+1)+'</span></div>':'';
  const tabs=[['challenges','Challenges'],['feats','Feats'],['ranks','Ranks'],['bonuses','Bonuses'],['stats','Stats'],['boards','Top 5'],['duo','Duo']].map(([id,name])=>button(name+(id==='bonuses'&&free?' <span class="dotCount">'+free+'</span>':''),'rec-'+id,recTab===id?'blue':'')).join('')+button('Handbook'+(bookNew().length?' <span class="dotCount">'+bookNew().length+'</span>':''),'book','olive');
  const body={challenges:challengesHTML,feats:featsHTML,ranks:ranksHTML,bonuses:bonusesHTML,stats:statsHTML,boards:boardsHTML,duo:duoHTML}[recTab]();
  return '<div class="notes"><h1 id="panelTitle">Records</h1><div class="tabs">'+tabs+'</div></div>'+closeButton+'<div class="recBody">'+body+'</div>'+(foot||
    '<div class="career"><strong>Grave Cred '+fmt(cred)+'</strong><div class="rankTrack"><i style="width:'+100*t.into/t.next+'%"></i></div><span>'+(t.next-t.into)+' Cred to the next token</span><span>Tokens to spend <b>'+free+'</b></span></div>')
}

// ---------- menu.js ----------
// The main menu, the settings screen and the living title picture behind them.
const version='0.27.2';
let askReset=false;
// The sign over the door. Drawn, not typed: two words the same width, a bite, some slime and a guest.
const wordmark=(()=>{
  const words=(dy,extra)=>'<text x="14" y="'+(110+dy)+'" font-size="137" textLength="386" lengthAdjust="spacingAndGlyphs" '+extra[0]+'>CORPSE</text><text x="14" y="'+(217+dy)+'" font-size="124" textLength="404" lengthAdjust="spacingAndGlyphs" '+extra[1]+'>CONTROL</text>',both=s=>[s,s];
  const drip=(x,y,l,w=9)=>'M'+(x-w)+' '+(y-12)+'V'+(y+l-w)+'Q'+(x-w)+' '+(y+l)+' '+x+' '+(y+l)+'Q'+(x+w)+' '+(y+l)+' '+(x+w)+' '+(y+l-w)+'V'+(y-12)+'Z',drips=drip(110,216,25)+drip(236,217,18,8)+drip(346,216,13,7);
  return '<svg class="logo" viewBox="0 0 440 262" aria-hidden="true"><defs>'+
    '<linearGradient id="lgA" x1="0" x2="0" y1="0" y2="1"><stop offset=".46" stop-color="#fffbea"/><stop offset=".47" stop-color="#ffeec4"/></linearGradient><linearGradient id="lgB" x1="0" x2="0" y1="0" y2="1"><stop offset=".46" stop-color="#c8ff63"/><stop offset=".47" stop-color="#9ee53c"/></linearGradient>'+
    '<mask id="lgM"><rect width="440" height="262" fill="#fff"/><path d="M416 -4L388 2Q386 11 394 15Q393 25 402 26Q405 34 416 33Z" fill="#000"/></mask></defs>'+
    '<g mask="url(#lgM)" font-family="Barlow" font-style="italic" font-weight="700" stroke-linejoin="round">'+
    words(9,both('fill="#0b1424" stroke="#0b1424" stroke-width="20"'))+words(0,both('fill="#0b1424" stroke="#0b1424" stroke-width="20"'))+
    '<path d="'+drips+'" fill="#7cc92b" stroke="#0b1424" stroke-width="11"/>'+
    words(7,['fill="#c99a5b"','fill="#4d9426"'])+words(3.5,['fill="#c99a5b"','fill="#4d9426"'])+'<path d="'+drips+'" fill="#8ed733"/><path d="M106 219V232M232 219V228" stroke="#d9ff8c" stroke-width="4" stroke-linecap="round"/>'+
    words(0,['fill="url(#lgA)"','fill="url(#lgB)"'])+
    '<path d="M196 128L203 141L197 147" fill="none" stroke="#0b1424" stroke-width="4.5" stroke-linecap="round"/><path d="M170 111L181 111L175 102ZM301 217L312 217L307 208Z" fill="#0b1424"/></g>'+
    // Somebody is holding on to the L
    '<g transform="translate(410 180) rotate(10) scale(.74)" stroke="#0b1424" stroke-width="4.5" stroke-linejoin="round"><path d="M-13 14L-11 -14Q-24 -20 -23 -31Q-19 -36 -14 -27L-11 -24L-12 -44Q-7 -51 -2 -44L0 -27L3 -50Q9 -56 13 -48L11 -26L17 -41Q24 -44 25 -36L18 -13Q15 -5 13 -2L14 14Z" fill="#86c95a"/><path d="M-6 -17Q2 -22 9 -16" fill="none" stroke="#5a8d3b" stroke-width="3.5" stroke-linecap="round"/><path d="M-16 6L16 4L17 17L-15 18Z" fill="#5b6b86"/></g></svg>'
})();
function paintFace(){
  const el=$('idFace');if(!el)return;const prev=c,W=84;c=setup(el,W,W,2);
  c.beginPath();c.arc(W/2,W/2,W/2-2,0,TAU);c.clip();const g=c.createLinearGradient(0,0,0,W);g.addColorStop(0,'#6f9fd2');g.addColorStop(1,'#2c4d78');c.fillStyle=g;c.fillRect(0,0,W,W);
  const o={...game.outfit},tall={top:14,crown:14,chef:18,cat:8,duck:8,pillow:10,dave:16}[o.hat]||(o.style==='mohawk'?10:0),s=1.02-tall*.012;
  player({player:{x:W/2-3,y:W/2+(85-tall*.55)*s,step:0,walk:0},angle:()=>0,time:0,scale:s,kick:0,reload:0,portrait:true,outfit:o});c=prev
}
// Four buttons and no more: anything new gets a home inside one of them.
const runLive=()=>game.mode!=='ready'||game.done||game.continues;
const runWave=()=>game.mode==='over'?'Wave '+game.wave+' lost':'Wave '+(game.mode==='clear'?game.wave+1:game.wave)+' · '+CASH(game.cash);
function menuHTML(){
  const live=runLive(),rank=rankFor(career.lifetime),dot=on=>on?'<em class="fresh" title="Something new"></em>':'';
  return '<div class="masthead'+(screwTurns>5?' loose':'')+'"><div class="behind">Property of<br>Geoffrey</div><h1 id="panelTitle" aria-label="Corpse Control">'+wordmark+'</h1><span class="screw" style="transform:rotate('+screwTurns*-75+'deg)"></span></div>'+
    '<div class="front'+(live?' live':'')+'">'+(live?button(icon('go')+'<span>Continue<small>'+runWave()+(game.daily?' · Daily':'')+'</small></span>','play','green carry'):'')+
    (live?button(icon('modes')+'<span>Other modes</span>','modes','navy'):button(icon('go')+'<span>Play</span>','modes','green play'))+
    button(icon('shirt')+'<span>Customisation</span>'+dot(gearNew()),'locker','navy')+button(icon('rise')+'<span>Perks</span>','perks','navy')+
    button(icon('trophy')+'<span>Records</span>'+dot(bookNew().length||freeTokens()),'records','navy')+
    // Play takes a newcomer to the lesson, so one who came with a friend's code needs a door of their own
    '<div class="frontFoot">'+button(icon('manual')+'<span>How to play</span>','help','howto')+(firstTimer()&&!live?button('<span>Join a friend</span>','co-open','howto join'):'')+'</div></div>'+
    '<div class="topRight"><div class="idCard">'+button('<canvas id="idFace"></canvas><span class="who"><b>'+(career.name||birthName(career.outfit))+'</b><i class="rankTrack"><i style="width:'+Math.min(100,100*(career.lifetime-rank.start)/(rank.next-rank.start))+'%"></i></i></span><span class="mine"><span class="rankTap"><b>'+rank.level+'</b>'+rank.title+'</span>'+bits(career.bits)+'</span>','ranks')+syncChip()+'</div>'+button(icon('cog'),'settings','cogBtn')+'</div>'+
    (matchMedia('(pointer:coarse)').matches?'<div class="wip">Mobile version is WIP. Expect bugs'+installButton()+'</div>':'')+countNote()+'<div class="menuCorner">'+'<div class="version">Version '+version+'</div></div>'
}
// ---------- Choose a mode ----------
const modeOps=['play','co-open','daily'];
let lastMode='play';try{const m=localStorage.getItem('corpsecontrol.mode');if(modeOps.includes(m))lastMode=m}catch{}
function rememberMode(op){lastMode=op;try{localStorage.setItem('corpsecontrol.mode',op)}catch{}}
// Somebody brand new goes straight to Geoffrey
function pressPlay(){audioInit();if(firstTimer()&&!runLive())return play();setOverlay('playmenu')}
function modesHTML(){
  const live=runLive()&&!game.daily,daily=runLive()&&game.daily,tasks=career.daily.goal?'Done for today':daily?runWave():career.daily.day?career.daily.done.length+' of 3 tasks done':'New today';
  const card=(op,art,text,label,look,more='')=>'<div class="modeCard '+look+(lastMode===op?' last':'')+'"><canvas data-mode="'+art+'" data-op="'+op+'"></canvas><p>'+text+'</p>'+button(label,op,look)+more+'</div>';
  return '<button class="backBtn" data-op="close">'+icon('back')+'<span>Back</span></button><h1 id="panelTitle">Choose a mode</h1><div class="modeCards">'+
    card('play','solo',live?runWave():'Defend the barricade alone',live||daily?'Continue solo':'Play solo','green',runLive()&&game.mode!=='over'?'<button class="endRun" data-op="restart">or end this run for '+bits(payout(game).total)+'</button>':'')+
    card('co-open','duo',savedDuo()?'Carry on where you left off':'Team up with a friend','Play duo','teal')+card('daily','daily',tasks,'Daily run','orange')+'</div>'+button(icon('aim')+'<span>Firing range<small>Try any gun on any zombie</small></span>','range-open','rangeBtn')
}
function modeKey(k){
  if(k==='Space'||k==='Enter'){panel.querySelector('.modeCard.last>button')?.click();return}
  lastMode=modeOps[(modeOps.indexOf(lastMode)+(k==='ArrowRight'?1:2))%3];for(const el of panel.querySelectorAll('.modeCard'))el.classList.toggle('last',el.querySelector('canvas').dataset.op===lastMode);fx(620,760,.05,.07)
}
let modeTime=0;
const sandbag=(x,y,s,a=0,col='#c99a5c')=>local(x,y,s,a,()=>{path('M-46 4Q-50 -20 -30 -22Q0 -28 30 -22Q50 -20 46 4Q46 20 28 21Q0 25 -28 21Q-46 20 -46 4Z',col,INK,4);flat('M-38 -2Q-38 -14 -26 -15Q0 -20 22 -16Q0 -13 -22 -8Q-32 -5 -38 -2Z','#e3bd80');path('M34 -19Q28 0 33 18',null,'#8f6838',2.6);line('M-14 10L-4 8M4 12L14 10','#a1763f',2.4)});
function modeHero(o,x,y,s,aim,id,flash){
  const v=Object.create(game,{outfit:{value:{...o,pal:'none',body:o.body}},scale:{value:s},time:{value:modeTime},reload:{value:0},kick:{value:flash?.07:0},player:{value:{x,y,step:0,walk:0}},aim:{value:aim},mode:{value:'ready'},gun:{value:id===undefined?game.gun:game.configure(id,[])}});player(v);
  if(flash){const b=v.barrel(0);local(b.mx,b.my,1.5*s/1.7,b.angle,()=>{glow(5,0,63,'#ffda3299');flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')})}
}
function drawMode(kind,w,h){
  const t=modeTime;
  if(kind==='daily'){
    rect(0,0,w,h,grad(0,h*.8,['#e2553f','#ff8f4a','#ffd07a']));dot(w*.74,h*.55,66,'#fff0b8');
    path('M0 190Q60 150 110 176Q170 138 230 172Q290 146 372 180V262H0Z','#a5503f',null);for(let x=8;x<w;x+=23){rect(x,164,7,54,'#5c2f35');flat('M'+(x-2)+' 166L'+(x+3.5)+' 152L'+(x+9)+' 166Z','#5c2f35')}rect(0,178,w,6,'#5c2f35');rect(0,214,w,h,'#7a8b3d');rect(0,214,w,6,'#93a64b');
    // He carries it in his beak, so the beak goes on last, over the edge of the page
    const bob=Math.sin(t*3)*2,tilt=Math.sin(t*2)*.025,duck=draw=>local(104,h-20+bob,3.15,tilt,draw),y=108+bob;oval(106,h-16,76,13,'#3b471f90');duck(()=>palArt.duck(t,0));
    for(let i=0;i<7;i++){const a=-PI*(.08+i*.14);seg(287+Math.cos(a)*72,y+Math.sin(a)*78,287+Math.cos(a)*86,y+Math.sin(a)*95,'#ffe27a',7)}
    local(287,y,1,.07+tilt,()=>{rect(-51,-46,102,104,'#fffdf2',INK,5,9);path('M-51 -20V-37Q-51 -46 -42 -46H42Q51 -46 51 -37V-20Z','#e8463c',INK,5);for(const x of [-26,26]){rect(x-5,-58,10,24,'#cfd8e4',INK,3.4,4)}label(String(new Date().getDate()),0,20,64,'#1b2436',null)});
    duck(()=>{path('M31 -45Q41 -47 46 -42Q42 -37 30 -38Z','#ff9a2e',INK,2.2);line('M32 -41.4Q39 -40.6 45 -42','#b85c10',1.3)});return
  }
  if(menuBack.width){const W=menuBack.width,H=menuBack.height,sw=W*.52,sh=sw*h/w;c.drawImage(menuBack,W*.43,Math.max(0,H*.81-sh),sw,sh,0,0,w,h)}else rect(0,0,w,h,'#27335a');
  const me=game.outfit,shot=(t*1.4)%1<.24;
  if(kind==='solo'){
    posed(15,250,228,1.12,t*2,1);posed(0,330,250,1.3,t*2+1,0);posed(2,292,206,.98,t*2+2,2);
    oval(96,h-6,80,12,'#0d2d3090');modeHero(me,92,h-2,1.72,{x:w,y:118},undefined,shot);
  }else{
    const mate={...plainLook(),pal:'none',survivor:me.survivor==='lottie'?'james':'lottie'};usualHair(mate);
    posed(8,306,214,1.02,t*2,0);posed(1,344,254,1.16,t*2+2,1);posed(0,268,196,.84,t*2+1,2);
    modeHero(me,74,h-34,1.44,{x:w,y:84},undefined,shot);modeHero(mate,158,h+8,1.44,{x:w,y:150},9,(t*1.4+.5)%1<.24)
  }
  sandbag(24,h-14,1.02,-.05);sandbag(kind==='duo'?224:206,h-10,.98,.04);sandbag(kind==='duo'?122:112,h-4,1.08,.01,'#bd8d50');if(kind==='duo')sandbag(46,h-44,.86,-.03)
}
// Still, except for the one being looked at
function paintModes(dt=0){
  const look=dt?panel.querySelector('.modeCard:hover canvas'):0;if(dt&&(!look||calm.matches))return;modeTime+=dt;
  for(const el of look?[look]:panel.querySelectorAll('[data-mode]')){const p=c;c=setup(el,372,262,2);try{drawMode(el.dataset.mode,372,262)}finally{c=p}}
}
// Remembers that something arrived for the wardrobe until it has been looked at
const gearNew=on=>{try{if(on!==undefined)localStorage.setItem('corpsecontrol.gear',on?'1':'');return localStorage.getItem('corpsecontrol.gear')==='1'}catch{return false}};
const channelMuted=key=>key==='master'?muted:settings[key==='volume'?'sfxMute':'musicMute']==='on';
const channelOff=key=>channelMuted(key)||!settings[key];
function settingsHTML(){
  const flip=(key,on,label,off)=>'<button class="switch'+(on?' on':'')+'" role="switch" aria-checked="'+on+'" aria-label="'+label+'" data-op="set-'+key+'-'+(on?'off':'on')+'"'+(off?' disabled':'')+'><i></i></button>';
  const row=key=>{
    const level=levels3.find(l=>l[0]===key);
    if(level)return '<label class="setting level'+(channelOff(key)?' mute':'')+'" data-row="'+key+'">'+'<button class="speaker" data-op="set-mute-'+key+'" aria-label="Mute '+level[1].toLowerCase()+'" aria-pressed="'+channelMuted(key)+'">'+icon(channelOff(key)?'mute':'sound')+'</button><span>'+level[1]+'</span><input type="range" min="0" max="100" step="5" value="'+settings[key]+'" data-level="'+key+'" aria-label="'+level[1]+'" style="--v:'+settings[key]+'%"><b>'+settings[key]+'%</b></label>';
    if(key==='preview')return '<div class="aimPreview"><canvas id="aimPreview" aria-hidden="true"></canvas></div>';
    if(key==='touch'&&(!canTouch()||phoneOnly()))return '';
    if(key==='screen')return '<div class="setting"><span>Fullscreen</span><div>'+flip('screen',!!document.fullscreenElement,'Fullscreen',!document.fullscreenEnabled)+'</div></div>';
    const [,name,choices,note]=settingList.find(s=>s[0]===key);
    const control=choices===onOff?flip(key,settings[key]==='on',name):'<div class="seg">'+choices.map(([v,label])=>button(key==='colour'?'<i class="swatch" style="background:'+crossColours[v]+'"></i><span class="sr">'+label+'</span>':label,'set-'+key+'-'+v,settings[key]===v?'gold':'')).join('')+'</div>';
    return '<div class="setting"><span>'+name+(note?'<small>'+note+'</small>':'')+'</span><div>'+control+'</div></div>'
  };
  return closeButton+'<h1 id="panelTitle">Settings</h1><div class="settingCols">'+settingGroups.map(col=>'<div>'+col.map(([title,keys])=>'<section><h2>'+title+'</h2>'+keys.map(row).join('')+'</section>').join('')+'</div>').join('')+'</div><div class="wipe">'+
    (askReset?'<span>This erases <b>every</b> unlock, Bit, stat, record and saved run. Type RESET to go ahead.</span><input id="resetBox" maxlength="5" autocomplete="off" spellcheck="false" aria-label="Type RESET">'+button('Erase','wipe','act red',true)+button('Keep everything','keep','act green'):
      button('Report a bug','bug','act')+button('Transfer save','codes','act blue')+button('What stats are sent','count-show','act')+button('Restore defaults','defaults','act')+'<i class="gap"></i>'+button('Reset progress','reset','act danger'))+'</div>'
}
// Sliders move without redrawing the page, or the handle would be pulled out from under your finger.
function showLevels(){
  for(const el of panel.querySelectorAll('[data-row]')){
    const key=el.dataset.row,off=channelOff(key),input=el.querySelector('input');el.classList.toggle('mute',off);input.style.setProperty('--v',settings[key]+'%');el.querySelector('b').textContent=settings[key]+'%';
    const b=el.querySelector('.speaker');b.innerHTML=icon(off?'mute':'sound');b.setAttribute('aria-pressed',channelMuted(key))
  }
}
function setMute(key,on){
  if(key==='master'){if(muted!==on)toggleAudio()}else settings[key==='volume'?'sfxMute':'musicMute']=on?'on':'off'
}
const panelBox=document.getElementById('panel');
panelBox.addEventListener('input',e=>{
  if(e.target.id==='resetBox'){panelBox.querySelector('[data-op=wipe]').disabled=e.target.value.trim().toUpperCase()!=='RESET';return}
  const key=e.target.dataset?.level;if(!levels3.some(l=>l[0]===key))return;
  settings[key]=clamp(Math.round(+e.target.value)||0,0,100);if(settings[key])setMute(key,false);saveSettings();showLevels()
});
// Let go of a slider and you hear it. Usually a reload. Not always.
panelBox.addEventListener('change',e=>{
  const key=e.target.dataset?.level;if(!key||key==='music')return;
  audioInit();if(Math.random()<.2)quack();else{fx(1500,700,.07,.07,'noise');fx(900,1900,.08,.09,'noise',.13)}
});
document.addEventListener('fullscreenchange',()=>{if(overlay==='settings')renderPanel()});
function settingAction(op){
  const [action,key,v]=op.split('-');
  if(action==='reset')askReset=true;
  if(action==='keep')askReset=false;
  if(action==='wipe'&&askReset){if($('resetBox')?.value.trim().toUpperCase()!=='RESET')return;askReset=false;wipeCareer({});return}
  if(action==='defaults'){Object.assign(settings,freshSettings,{stats:settings.stats});setMute('master',false);saveSettings();touch=wantsTouch();resize();fx(600,700,.05,.1)}
  if(action==='set'){
    if(key==='mute'){if(!levels3.some(l=>l[0]===v))return;const on=!channelMuted(v);setMute(v,on);if(!on&&!settings[v])settings[v]=freshSettings[v];saveSettings();if(!on&&v!=='music')fx(780,1100,.12,.16);renderPanel();return}
    if(key==='screen'){toggleScreen();return}
    if(settingList.some(s=>s[0]===key&&s[2].some(c=>c[0]===v)))settings[key]=v;
    saveSettings();
    if(key==='touch'){touch=wantsTouch();resize()}
    if(key==='stats'&&v==='off')countDrop();
    if(key==='progress'&&v!=='off'){$('progressNote').className=v}
    fx(600,700,.05,.1);priorMode=''
  }
  renderPanel();hud();if(askReset)$('resetBox')?.focus()
}
// A corner of the graveyard to try the crosshair on. With everything muted, somebody else turns up.
let aimZombie=null,aimClock=0,deafFor=0;
function drawAim(dt){
  const el=$('aimPreview');if(!el)return;aimClock+=dt;
  const w=590,h=205,prev=c;c=setup(el,w,h,Math.min(2,devicePixelRatio||1));
  const [a,b]=placeShot('graveyard');const k=a.width/1100;c.drawImage(a,0,205*k,1100*k,382*k,0,0,w,h);
  if(!aimZombie){aimZombie=game.makeZombie(3,0,0);aimZombie.helmet=false}
  const z=aimZombie;z.x=w*.7;z.phase=aimClock*2.6;const view=Object.create(game,{scale:{value:1.05},mode:{value:'fight'},foot:{value:()=>h-14}});
  oval(z.x,h-14,36,8,'#0d2d3080');zombie(view,z);
  crossArt(w*.7-7+Math.sin(aimClock*.9)*46,h-96+Math.sin(aimClock*1.7)*8,15*({small:.72,medium:1,large:1.4})[settings.cross]*1.2,crossColours[settings.colour]);
  const silent=channelOff('master')||channelOff('volume')&&channelOff('music');deafFor=clamp(deafFor+(silent?dt:-dt)*3,0,1);
  if(deafFor){
    const up=1-(1-deafFor)**3;
    local(96,h+8+(1-up)*120,1.7,0,()=>{
      palArt.duck(aimClock,0);
      path('M3 -44Q3 -66 19 -66Q35 -66 35 -46',null,INK,8);path('M3 -44Q3 -66 19 -66Q35 -66 35 -46',null,'#5b6b86',4);
      oval(12,-44,8.5,11,'#ff6a3d',INK,2.6);oval(12,-44,4,6.5,'#c9401d')
    });
    local(214,h-34+(1-up)*140,1,-.05,()=>{rect(-4,0,8,60,'#a56b3b',INK,3);rect(-62,-50,124,62,'#fff4d6',INK,4,8);label('I CAN STILL',0,-33,19,'#2a2f45',null);label('HEAR THEM',0,-9,19,'#c8352d',null)})
  }
  c=prev
}
// Replace the saved career outright. The higher run number stops another open tab
// from saving the old progress back.
function wipeCareer(data){
  syncWiped(!Object.keys(data).length);
  const runs=Math.max(career.runs,Number(data.runs)||0)+1;
  career=readProfile({...data,runs});tracker.log={};shownRank=rankFor(career.lifetime).level;persist();keptMoved();
  savedBest=stat('max.wave');try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
  levels=null;const {W,H}=game;reset();if(career.checkpoint){openRun();game.size(W,H)}
  openDay();resize();setOverlay('menu')
}
// ---------- How to play ----------
const lessons=[
  ['line','Hold the line','Stop every zombie before it reaches the left edge. Every fifth wave is a boss.'],
  ['head','Aim high','Headshots do 2.5× damage. Each headshot kill adds 5% to your cash. A complete miss or a body kill resets it.'],
  ['gun','Spend wisely','Pistols pay the most per kill. Improving a favourite often beats buying the next gun.'],
  ['wall','Fix the wall','Stand behind a damaged section and hold F. It costs half what the shop charges.']
];
function helpHTML(){
  const key=(k,n)=>'<span><kbd>'+k+'</kbd>'+n+'</span>',duck='<canvas id="helpDuck"></canvas>';
  return closeButton+'<h1 id="panelTitle">How to play</h1><div class="lessons">'+lessons.map(([k,n,text])=>'<section><canvas data-help="'+k+'"></canvas><h3>'+n+'</h3><p>'+(touch?text.replace('hold F','hold the repair button'):text)+'</p></section>').join('')+'</div>'+
    '<div class="knows"><b>Good to know</b><span>Leg shots slow zombies down.</span><span>Shoot Bloaters near a crowd.</span><span>Stand still and fire in bursts to steady your aim.</span><span>Power-ups stay with you between runs.</span></div>'+
    (touch?'<div class="knows"><span><b>Left thumb moves.</b> Touch anywhere behind the barricade and slide.</span><span><b>Right thumb shoots.</b> Tap, hold or drag over your targets.</span></div>':
    '<div class="keys">'+key('WASD','Move')+key('Mouse','Aim &amp; fire')+key('Space','Also fires')+key('R','Reload')+key('B','Shop')+key('1–9 / Wheel','Switch gun')+key('F','Repair')+key('E','Use power-up')+key('Q','Next power-up')+key('T','Emote')+key('X','Pet your companion')+key('Esc','Pause')+'</div>')+
    '<div class="row">'+(game.mode==='fight'?'':button(duck+'<span>Play the tutorial<small>Geoffrey will show you</small></span>','lesson','blue tutor'))+button('Got it','close','green')+'</div>'
}
// A zombie to stand in a picture
function posed(type,x,y,s,phase=1,look=0){
  const z=game.makeZombie(0,type,x);Object.assign(z,{look,phase,helmet:false});oval(x,y,34*s,8*s,'#0d2d3080');
  zombie(Object.create(game,{scale:{value:s},mode:{value:'fight'},foot:{value:()=>y}}),z)
}
function meadow(w,h,x=560,y=230,sh=300){const [a]=placeShot('graveyard'),k=a.width/1100,sw=sh*w/h;c.drawImage(a,clamp(x-sw/2,0,1100-sw)*k,y*k,sw*k,sh*k,0,0,w,h)}
function paintHelp(){
  for(const el of panel.querySelectorAll('[data-help]')){
    const prev=c,w=270,h=170,kind=el.dataset.help;c=setup(el,w,h,2);meadow(w,h);
    if(kind==='line'){
      for(const [i,y] of [66,112,158].entries())local(42,y-26,.62,0,()=>bagStack(0,i+2,1,seeded(13+i*20)));
      posed(1,232,112,.86,2,1);posed(0,168,150,.95,1,0);path('M126 62H92M104 50L90 62L104 74',null,INK,11);path('M126 62H92M104 50L90 62L104 74',null,'#ff6a5c',5.5)
    }else if(kind==='head'){
      posed(0,120,214,1.75,1,0);crossArt(112,70,30,'#ff5c4d');rect(168,26,86,40,'#fff4d6',INK,3.4,10);label('2.5×',211,47,27,'#d9402f',null);label('+5%',212,92,24,'#b5f252',INK,6)
    }else if(kind==='gun'){
      c.fillStyle='#13233ad0';c.fillRect(0,0,w,h);
      local(70,60,1.5,-.1,()=>fittedGun(game.configure(0,[])));path('M118 84H146M134 72L147 84L134 96',null,INK,11);path('M118 84H146M134 72L147 84L134 96',null,'#ffcc41',5.5);
      local(196,104,1.45,-.1,()=>fittedGun(game.configure(0,optionsFor(0).map(m=>m.key).filter(k=>k!=='pair'&&k!=='akimbo'))));
    }else{
      for(const [i,x] of [70,150].entries())local(x,88,1.1,0,()=>bagStack(0,i+3,i?.3:1,seeded(13+i*20)));
      rect(196,26,52,50,'#eef3fa',INK,3.6,11);label('F',222,53,32,'#1b2436',null);rect(106,150,88,13,'#182438',INK,3,6);rect(109,153,50,7,'#ffbb38',null,0,3)
    }
    c=prev
  }
  const el=$('helpDuck');if(el){const prev=c;c=setup(el,82,56,2);local(33,54,.98,0,()=>palArt.duck(1,0));c=prev}
}
// Two people who are definitely covering each other
function paintDuo(){
  const el=$('duoArt');if(!el)return;const prev=c,w=520,h=160;c=setup(el,w,h,2);c.beginPath();c.roundRect(0,0,w,h,16);c.clip();meadow(w,h,420,300,230);
  const me=game.outfit,mate={...otherOne(me.survivor),pal:'none'};
  posed(0,470,148,.92,1,1);posed(2,408,126,.78,2,0);
  for(const [o,x,a] of [[mate,214,Math.PI],[me,296,0]]){
    oval(x,148,40,8,'#0d2d3080');const v=Object.create(game,{outfit:{value:o},scale:{value:.99},time:{value:1},reload:{value:0},kick:{value:0},player:{value:{x,y:147,step:0,walk:0}},angle:{value:()=>a},gun:{value:game.configure(o===me?0:9,[])},barrel:{value:()=>({angle:a,side:0,mx:0,my:0})}});player(v)
  }
  c=prev
}
// ---------- The end of a run ----------
function paintEnd(){
  const el=$('endArt');if(!el)return;const prev=c,w=330,h=430,o={...game.outfit};c=setup(el,w,h,2);c.beginPath();c.roundRect(0,0,w,h,18);c.clip();
  const [a,b]=placeShot(placeOf()),k=a.width/1100;c.drawImage(a,360*k,0,476*k,620*k,0,0,w,h);
  const lost=!retired,x=lost?120:165;
  if(lost){posed(0,270,396,1.75,1,0);o.face='panic'}else o.face='smile';
  oval(x,399,84,16,'#0d2d3090');if(o.pal&&o.pal!=='none'&&palArt[o.pal]&&!lost)palSprite(o.pal,x-92,404,1.5,1);
  player({player:{x,y:398,step:1,walk:0},angle:()=>0,time:6,scale:2.05,kick:0,reload:0,portrait:true,outfit:o});
  if(!lost)for(let i=0;i<34;i++){local(i*97%w,i*61%250,1.15,i*1.3,()=>rect(-4,-2.5,8,5,['#ffd257','#b5f252','#ff8fb8','#6cc2ff'][i%4],INK,1.2,1))}
  c=prev
}
// ---------- Title picture ----------
// The same graveyard painter with a lower horizon, the player up close, and a queue of zombies.
const menuBack=document.createElement('canvas'),menuFront=document.createElement('canvas');
let menuSize='',menuTime=0,parade=[],hero=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const paradeKinds=[0,2,1,15,8,6,16,3,7,10,17,9,4,5];
function paradeZombie(i,x){
  const type=paradeKinds[i%paradeKinds.length],z=game.makeZombie(0,type,x);
  return Object.assign(z,{x,row:[.0,.62,.3,.9][i%4],speed:20+Math.random()*16,down:0,order:i,look:i%4,hp:z.hpMax})
}
// ---------- What is hiding on the main menu ----------
let menuDisc=null,moonPokes=0,moonAwake=0,moonLine='',shotAt=null,rowdy=0;
const moonLines=['Mmf.','Five more minutes.','Do you mind?','Some of us work nights.','I can hear you, you know.','Right. That does it.','FINE. Take it and go.'];
const moonAfter=['Nice hat.','You again.','I\'m not a button.','Mind the face.','Have you tried shooting me?','Zzz... no. No, I\'m up.'];
// Whatever is round and in the sky: the moon, the sun or the mirror ball.
function discAt(W,H){
  const T=H*.6,p=placeOf();
  return {graveyard:[W*.69,T*.365,T*.272],beach:[W*.69,T*.58,T*.23],disco:[W*.69,T*.42,T*.25],camp:[W*.69,T*.42,T*.17],pond:[W*.69,T*.34,T*.15],glitch:[W*.69,T*.42,T*.2],ball:[W*6.5/9+12*T/150,T+2-78*T/150,12*T/150]}[p]
}
function drawDisc(dt,S){
  const [x,y,r]=menuDisc;moonAwake=Math.max(0,moonAwake-dt);
  if(!moonAwake){
    // Snoring, if you look closely
    c.save();for(let i=0;i<3;i++){const k=(menuTime*.22+i/3)%1;c.globalAlpha=Math.sin(k*PI)*.5;label('z',x+r*(.55+k*.7),y-r*(.35+k*.9),(13+k*16)*S,'#ffffff',null)}c.restore();return
  }
  const cross=moonPokes>3&&moonPokes<7,wob=Math.sin(menuTime*30)*Math.max(0,moonAwake-2.6)*6;
  local(x+wob,y,r/60,0,()=>{
    for(const s of [-1,1]){oval(s*20,-6,11,cross?8:12,'#fffef4',INK,3.4);dot(s*20-5,-4,5,INK);dot(s*20-6.5,-6,1.6,'#fff');line(cross?'M'+(s*20-13*s)+' -14L'+(s*20+12*s)+' -23':'M'+(s*20-11)+' -23Q'+s*20+' -29 '+(s*20+11)+' -23',INK,4)}
    path(cross?'M-14 26Q0 15 14 26Q0 23 -14 26Z':'M-13 19Q0 30 13 19Q0 24 -13 19Z','#3c2431',INK,3)
  });
  if(stat('feat.moon')&&placeOf()==='graveyard')local(x-r*.18,y-r*.72,r/38,-.34,()=>headwear({hat:'nightcap',style:'own'},['#e7faff','#a9dbea']));
  const wide=Math.max(120,moonLine.length*13)*S,bx=clamp(x+r*.2,W0()*.42+wide/2,W0()-wide/2-20),by=y+r+38*S;
  c.save();c.globalAlpha=Math.min(1,moonAwake*3);rect(bx-wide/2,by-20*S,wide,40*S,'#fffdf4',INK,3.4*S,13*S);path('M'+(x-9)+' '+(by-19*S)+'L'+x+' '+(by-34*S)+'L'+(x+11)+' '+(by-19*S)+'Z','#fffdf4',null);label(moonLine,bx,by+1,23*S,'#1b2436',null);c.restore()
}
const W0=()=>game.W;
let standIn=null;const paradeStandIn=()=>standIn||=paradeZombie(0,0);
function zombieAt(p){
  const W=game.W,H=game.H,zs=1.72*Math.min(H/790,W/1440*1.12);
  return parade.filter(z=>!z.down&&Math.abs(p.x-z.x)<36*zs*z.k.size&&p.y<H*(.80+.125*z.row)+6&&p.y>H*(.80+.125*z.row)-122*zs*z.k.size).sort((a,b)=>b.row-a.row)[0];
}
function menuPoke(p){
  const W=game.W,H=game.H;audioInit();if(extraPoke(p))return;
  if(menuDisc&&Math.hypot(p.x-menuDisc[0],p.y-menuDisc[1])<menuDisc[2]*1.05){
    const found=stat('feat.moon');moonAwake=3;
    if(found)moonLine=moonAfter[Math.floor(Math.random()*moonAfter.length)];
    else{moonLine=moonLines[Math.min(6,moonPokes)];if(++moonPokes>=7){tracker.feat('moon');keepLog();fx(392,784,.1,.4,'triangle')}}
    fx(170+moonPokes*14,120,.12,.24,'triangle');fx(340,260,.05,.2,'sine',.05);return
  }
  if(p.x<W*.46||!hero)return;
  // You are never really off duty.
  shotAt={x:p.x,y:p.y,t:1.2};hero.kick=.115;shotSound(hero.gun.id);
  const hit=zombieAt(p);
  if(!hit)return;
  // Word gets around.
  rowdy=menuTime+6;hit.down=.42;fx(790,366,.1,.12);fx(900,180,.2,.115,'noise');tracker.add('menukills');if(stat('menukills')>=25&&!stat('feat.overtime'))tracker.feat('overtime')
}
let menuMouse=.5,sway=0;
panelBox.addEventListener('pointermove',e=>{if(overlay==='menu'&&e.pointerType==='mouse')menuMouse=clamp(e.clientX/innerWidth,0,1)});
function drawLeaves(W,H,S){
  if(calm.matches||!['graveyard','pond','camp'].includes(placeOf()))return;
  for(let i=0;i<7;i++){
    const life=(menuTime*(.045+i*.006)+i*.37)%1,x=W*(1.08-life*.8)+Math.sin(menuTime*1.3+i*2)*22*S,y=H*(.12+i*.045)+life*H*.62+Math.sin(menuTime*2+i)*16*S;
    c.save();c.globalAlpha=Math.min(1,life*8,(1-life)*5)*.9;local(x,y,S*(.8+(i%3)*.18),menuTime*(1+i%3*.4)+i,()=>{c.scale(1,.55+.45*Math.sin(menuTime*3+i*1.7));path('M-9 0Q-3 -8 9 -1Q-1 7 -9 0Z',['#c9702f','#a3542a','#d99b3a'][i%3],INK,1.8);line('M-9 0L6 -1','#5d2c18',1.2)});c.restore()
  }
}
function drawMenu(dt){
  const W=game.W,H=game.H,S=Math.min(H/790,W/1440*1.12);c=screenCtx;
  if(menuSize!==[W,H,viewDpr,placeOf()].join()){
    menuSize=[W,H,viewDpr,placeOf()].join();
    paintPlace({W,H,line:-600,top:Math.round(H*.6),end:Math.round(H*.97),row:H*.054,trees:[[.02,1,0],[.2,.62,1],[.43,.74,0],[.995,.98,1]]},menuBack,menuFront,viewDpr);
    parade=[0,1,2,3,4,5].map(i=>paradeZombie(i,W*(.76+i*.075)))
  }
  const real=dt;if((idle+=dt)>75&&!lights&&!delivery)dozing=true;
  if(calm.matches)dt=0;
  menuTime+=dt;
  const still=dozing||lights>0;
  // The hills shift a touch as the mouse moves
  const lean=calm.matches?0:(sway+=((menuMouse-.5)*-16*S-sway)*Math.min(1,dt*3));
  c.save();c.translate(lean,0);c.drawImage(menuBack,-W*.012,-H*.012,W*1.024,H*1.024);c.restore();
  ambience(game,menuTime,W,H,Array.from({length:22},(_,i)=>[((i*331)%W)+Math.cos(menuTime*.5+i)*22,H*((placeOf()==='disco'?.68:.55)+.4*((i*.37)%1)*(placeOf()==='disco'?.6:1))+Math.sin(i*25+menuTime*.65)*20]),1.2);
  const zs=1.72*S,floor=z=>H*(.80+.125*z.row);
  // A stand-in that borrows the real run, so outfit and gun paint always match.
  const crowdView=Object.create(game,{scale:{value:zs},mode:{value:'fight'}});
  const heroX=W*.585,heroY=H*.955;
  hero=Object.create(game,{scale:{value:2.75*S},time:{value:menuTime},reload:{value:0},walk:{value:0},kick:{value:hero?Math.max(0,hero.kick-dt):0,writable:true},
    player:{value:{x:heroX,y:heroY,step:0,walk:0}},aim:{value:hero?hero.aim:{x:W,y:H*.6}},mode:{value:'ready'}});
  if(dozing){Object.defineProperty(hero,'outfit',{value:{...game.outfit,face:'sleep'}});hero.aim.x=heroX+300*S;hero.aim.y=heroY+20*S}
  // Aim at whoever is closest and drop them before they arrive.
  const next=parade.filter(z=>!z.down).sort((a,b)=>a.x-b.x)[0];
  menuDisc=discAt(W,H);drawDisc(dt,S);drawSwitch(W,H,S);
  if(shotAt){hero.aim.x=shotAt.x;hero.aim.y=shotAt.y;if((shotAt.t-=dt)<=0)shotAt=null}
  else if(next&&!still){
    const tx=next.x-8*zs,ty=floor(next)-76*zs,k=Math.min(1,dt*7);
    hero.aim.x+=(tx-hero.aim.x)*k;hero.aim.y+=(ty-hero.aim.y)*k;
    if(next.x<W*.765&&dt){next.down=.42;hero.kick=.115;next.shot=.07}
  }
  for(const z of parade){
    if(z.down){z.down-=dt;if(z.down<=0)Object.assign(z,paradeZombie(z.order+6,Math.max(W*1.06,...parade.map(o=>o.x+W*.075))))}
    else if(!still){z.x-=z.speed*S*dt*(menuTime<rowdy?4.5:1.5);z.phase+=dt*(menuTime<rowdy?8:3.4)}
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
  // Lottie's hair would land on whoever is behind her
  const inFront=game.outfit.survivor==='lottie'&&career.outfit.pal!=='rock';if(!inFront)menuPal(W,H,S,heroX,heroY);
  if(lights===2){
    // That is not who was standing there.
    const z=paradeStandIn();z.x=heroX;c.save();c.translate(heroX,0);c.scale(-1,1);c.translate(-heroX,0);
    zombie(Object.create(game,{scale:{value:2.75*S},mode:{value:'fight'},foot:{value:()=>heroY}}),z);c.restore()
  }else player(hero);
  if(inFront)menuPal(W,H,S,heroX,heroY);
  if(career.outfit.pal==='rock'&&daveSteps>=10&&lights!==2)menuPal(W,H,S,heroX,heroY);
  if(dozing){drawSnores(heroX+40*S,heroY-315*S,1.5*S,.2);for(const z of parade)if(!z.down&&z.x<W)drawSnores(z.x,floor(z)-125*zs*z.k.size,S,z.order*.13)}
  const flash=parade.find(z=>z.down>.35)||shotAt?.t>1.1,lit={11:'',12:'#7dffcf',13:'#8fd3ff'}[hero.gun.id];
  if(flash&&lit)glow(hero.barrel(0).mx,hero.barrel(0).my,70*S,lit);
  else if(flash&&lit!==''){
    const b=hero.barrel(0);
    local(b.mx,b.my,2.3*S,b.angle,()=>{glow(5,0,63,'#ffda3299');flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')})
  }
  drawLeaves(W,H,S);c.drawImage(menuFront,-W*.012-lean*1.4,H-150*S,W*1.024,205*S);drawDelivery(real,W,H,S);if(lights===1)drawDark(W,H,S,hero,floor,zs)
}

// ---------- extras.js ----------
// More things hiding on the main menu. Everything here is for looks, a few Bits and a laugh.
const quack=(at=0,low=1)=>{fx(560*low,300*low,.075,.11,'sawtooth',at);fx(410*low,250*low,.05,.13,'square',at+.03)};
const found=id=>{if(!stat('feat.'+id)){tracker.feat(id);keepLog();fx(523,1046,.09,.3,'triangle');fx(784,1568,.06,.35,'sine',.12)}};
// ---------- The duck delivery ----------
const order=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];
let codeAt=0,delivery=null,swipeFrom=null,tapsLeft=0;
// Swallows the last two letters, so they do not press anything else on the way.
function duckCode(k){
  if(k===order[codeAt]){if(++codeAt===order.length){codeAt=0;deliver();return true}fx(300+codeAt*45,320+codeAt*45,.04,.07,'square');return codeAt>8}
  // A third Up still counts as two.
  codeAt=k==='ArrowUp'?(codeAt===2?2:1):0;return false
}
function deliver(){
  if(delivery)return;
  tracker.add('parades');keepLog();
  const n=(stat('parades')-1)%4,odd=['','back','pigeon','suit'][n];
  delivery={t:0,spy:career.outfit.pal==='pigeon',odd,at:11+Math.floor(Math.random()*9),got:false,cooed:0,note:odd==='pigeon'?'Duck delivery confirmed. Quantity: 29. We are looking into it.':odd==='suit'?'Duck delivery confirmed. Quantity: 30. One is management.':'Duck delivery confirmed. Quantity: 30.'};
  for(let i=0;i<6;i++)quack(i*.17,.8+((i*7)%5)*.12);found('parcel')
}
const duckSpot=(i,W,H,S)=>[W+70*S+i*74*S-delivery.t*(calm.matches?420:265)*S,H*.985-(i%2)*13*S];
function drawDelivery(dt,W,H,S){
  drawFeather(H);if(!delivery)return;
  const d=delivery;d.t+=dt;
  for(let i=0;i<30;i++){
    const [x,y]=duckSpot(i,W,H,S);if(x<-80*S||x>W+80*S)continue;
    const step=d.t*9+i*1.7,odd=i===d.at?d.odd:'';
    palSprite(odd==='pigeon'?'pigeon':'pixel',x,y,1.5*S,d.t,step,odd==='back'?1:-1);
    if(odd==='suit')local(x,y-Math.abs(Math.sin(step))*6*S,1.5*S,0,()=>{rect(-15,-17,27,11,'#242b3d',INK,2);rect(-12,-17,5,7,'#fff');rect(-11,-16,2.6,8,'#e8334e');rect(-14,-52,18,8,'#242b3d',INK,2);rect(-20,-45,30,4,'#242b3d',INK,2);rect(10,-13,14,11,'#8a5130',INK,2,1)})
  }
  drawSpy(d,dt,W,H,S);
  const a=Math.min(1,d.t*3,Math.max(0,6-d.t+(d.t0||0)));
  if(a>0){c.save();c.globalAlpha=a;const w=Math.min(W*.4,d.note.length*13.5*S+60*S),x=W*.53;rect(x-w/2,H*.05,w,54*S,'#14202f',INK,4*S,8*S);label(d.note,x,H*.05+28*S,Math.min(25*S,w/d.note.length*1.75),'#ffd83a',null);c.restore()}
  if(Math.floor(d.t*1.6)>d.cooed){d.cooed++;quack(0,.75+Math.random()*.5)}
  if(duckSpot(29,W,H,S)[0]<-80*S&&(!d.spy||d.t>13)){if(d.spy)feather=W*.47;delivery=null}
}
// ---------- Fingers have no arrow keys, so swipes do the same job and two taps finish it ----------
window.addEventListener('pointerdown',e=>{wakeUp();if(overlay==='menu'&&e.pointerType==='touch')swipeFrom=point(e)},{capture:true});
window.addEventListener('pointerup',e=>{
  if(!swipeFrom||overlay!=='menu'){swipeFrom=null;return}
  const p=point(e),dx=p.x-swipeFrom.x,dy=p.y-swipeFrom.y,far=Math.max(Math.abs(dx),Math.abs(dy));swipeFrom=null;
  if(far>45)duckCode(Math.abs(dx)>Math.abs(dy)?dx>0?'ArrowRight':'ArrowLeft':dy>0?'ArrowDown':'ArrowUp');
  else if(codeAt>=8&&far<18)duckCode(order[codeAt])
},{capture:true});
// ---------- Nobody is watching, so nobody is working ----------
let idle=0,dozing=false;
function wakeUp(){
  idle=0;if(!dozing)return;
  dozing=false;moonAwake=3;moonLine='Shhh!';fx(900,300,.08,.2,'triangle');found('doze')
}
window.addEventListener('keydown',wakeUp,{capture:true});
window.addEventListener('pointermove',()=>{if(!dozing)idle=0});
function drawSnores(x,y,S,seed){c.save();for(let i=0;i<3;i++){const k=(performance.now()*.0003+i/3+seed)%1;c.globalAlpha=Math.sin(k*PI)*.95;label('z',x+k*34*S,y-k*62*S,(15+k*30)*S,'#fff',INK,4)}c.restore()}
// ---------- The light switch ----------
let lights=0;
const switchAt=(W,H,S)=>[W*.968,H*.715,S];
function drawSwitch(W,H,S){
  const [x,y]=switchAt(W,H,S);
  local(x,y,S,0,()=>{rect(-6,20,12,H*.12/S,'#6b4a31',INK,3);rect(-17,-23,34,46,'#f3ead2',INK,3.4,6);rect(-6,-12,12,24,'#c9bfa4',INK,2.4,3);rect(-5,lights===1?1:-11,10,11,'#fffdf4',INK,2.2,2)})
}
function flipSwitch(){
  lights=(lights+1)%3;fx(1900,900,.12,.04,'square');fx(500,260,.08,.06,'square',.03);
  if(lights===2)fx(120,60,.16,.7,'sawtooth',.1);
  if(!lights)found('lights')
}
// Whoever is about to be on the stage is only a pair of eyes.
function drawDark(W,H,S,hero,floor,zs){
  c.fillStyle='#02050cf2';c.fillRect(0,0,W,H);
  const eyes=(x,y,r,gap,col)=>{glow(x+gap/2,y,r*5,col+'77');dot(x,y,r,col);dot(x+gap,y,r,col)},k=hero.scale,blink=menuTime%4>.16;
  if(blink)eyes(hero.player.x+9*k,hero.player.y-86*k,4*k,15*k,'#fff6d8');
  for(const z of parade)if((menuTime+z.order*.9)%3.4>.15)eyes(z.x-16*zs*z.k.size,floor(z)-84*zs*z.k.size,3.4*zs,13*zs,'#ff5a3c');
  const [x,y,r]=menuDisc;if((menuTime+2)%5>.2)eyes(x-r*.32,y-r*.05,r*.11,r*.64,'#ffffff');
  drawSwitch(W,H,S)
}
// ---------- Dave ----------
// He comes a little closer every time you look at something else.
let daveSteps=0;
function lookAway(){if(career.outfit.pal==='rock'&&++daveSteps===10)found('dave')}
function menuPal(W,H,S,heroX,heroY){
  const kind=career.outfit.pal;if(!palArt[kind]||delivery?.spy)return;
  const s=2.35*S;
  if(kind==='rock'){
    if(daveSteps>=10)return local(heroX+2*S,heroY-hatTop(career.outfit)*2.75*S,s,-.06,()=>palArt.rock());
    return palSprite('rock',W*.405+(heroX-118*S-W*.405)*daveSteps/9,heroY-4*S,s)
  }
  palSprite(kind,heroX-(career.outfit.survivor==='lottie'&&['ponytail','bunches','messy','dreads','mullet'].includes(career.outfit.style)?150:128)*S,heroY+4*S+(kind==='duck'||kind==='pigeon'?Math.abs(Math.sin(menuTime*1.7))*-3*S:0),s,menuTime,0,kind==='snail'?-1:1)
}
const hatTop=o=>({top:143,crown:138,cat:130,duck:138,nightcap:126,helmet:124,pillow:134,dave:148}[o.hat]||(o.style==='mohawk'||o.style==='knot'?132:122));
// ---------- A loose screw, and loading that never needed doing ----------
let screwTurns=0,rankTaps=0,loadingShow=null;
function secretTap(el){
  if(el.closest('.screw')){
    if(screwTurns>=6)return true;
    screwTurns++;fx(1500+screwTurns*90,1300,.05,.05,'square');const s=panel.querySelector('.screw');
    if(screwTurns<6)s.style.transform='rotate('+screwTurns*-75+'deg) scale('+(1+screwTurns*.05)+')';
    else{panel.querySelector('.masthead').classList.add('loose');fx(300,70,.2,.35,'triangle');fx(2400,900,.08,.12,'square',.3);fx(2000,800,.05,.1,'square',.45);quack(.7);found('screw')}
    return true
  }
  if(el.closest('.rankTap')){fx(400+rankTaps*80,480+rankTaps*80,.05,.07,'triangle');if(++rankTaps>=5){rankTaps=0;fakeLoading()}return true}
  return false
}
const loadingSteps=[['Filling sandbags',14],['Teaching zombies to walk',31],['Removing teaching from zombies',38],['Counting the zombies. They\'ve moved. Starting again',9],['Removing unnecessary ducks',62],['Adding necessary ducks',88],['Asking Geoffrey',99],['Too many ducks. This is fine',100]];
function fakeLoading(){
  if(loadingShow)return;
  const el=loadingShow=document.createElement('div');el.id='fakeLoad';stage.append(el);let i=0;
  const end=()=>{if(loadingShow!==el)return;loadingShow=null;el.remove();found('loading')};
  const step=()=>{
    if(loadingShow!==el)return;
    if(i>=loadingSteps.length||overlay!=='menu')return end();
    const [text,pct]=loadingSteps[i++];
    el.innerHTML='<b>'+text+(i<loadingSteps.length?'...':'.')+'</b><div><i style="width:'+pct+'%"></i></div><small>'+pct+'%</small>';
    if(i>=5)quack(0,.8+i*.05);setTimeout(step,i===loadingSteps.length?1900:1050)
  };
  step()
}
// ---------- What a click on the picture might have been aimed at ----------
function extraPoke(p){
  // Someone in the middle of shooting did not mean the light switch.
  const W=game.W,H=game.H,S=Math.min(H/790,W/1440*1.12),[x,y]=switchAt(W,H,S);
  if(Math.abs(p.x-x)<36*S&&Math.abs(p.y-y)<42*S&&(lights||!shotAt&&!zombieAt(p))){flipSwitch();return true}
  if(delivery){
    for(let i=0;i<30;i++){
      const [dx,dy]=duckSpot(i,W,H,S);if(Math.abs(p.x-dx)>36*S||p.y>dy+12*S||p.y<dy-76*S)continue;
      if(i===delivery.at&&delivery.odd==='pigeon'){delivery.note='Ah. You were not supposed to see that.';delivery.t0=delivery.t;fx(300,240,.12,.25,'sine');fx(320,250,.1,.25,'sine',.3);found('beans')}
      else quack(0,.7+Math.random()*.7);
      return true
    }
  }
  return lights>0
}

// ---------- codes.js ----------
// Save codes: the whole career as one line of text, to carry to another device or keep safe.
// CC1 = compressed, CC0 = plain. The ending is a checksum, so a half-copied code is caught.
const undoKey='corpsecontrol.undo.v1',codeLimit=2e6;
let codePaste=false,codeText='',codeNote='',codeFound=null,codeBusy=false;
const checksum=text=>{let a=0x811c9dc5,b=0x1505;for(let i=0;i<text.length;i++){const n=text.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b,33)+n|0}return (a>>>0).toString(36).padStart(7,'0')+(b>>>0).toString(36).padStart(7,'0')};
const toText=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')};
const toBytes=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
async function squeeze(bytes,Stream){
  const reader=new Blob([bytes]).stream().pipeThrough(new Stream('deflate-raw')).getReader(),parts=[];let size=0;
  for(;;){
    const {done,value}=await reader.read();if(done)break;
    // A tiny code must not be able to unpack into something enormous.
    if((size+=value.length)>codeLimit){reader.cancel();throw Error('too big')}
    parts.push(value)
  }
  const out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out
}
async function writeCode(data){
  const plain=new TextEncoder().encode(JSON.stringify(data));let head='CC0',body=plain;
  try{body=await squeeze(plain,CompressionStream);head='CC1'}catch{}
  const text=toText(body);return head+'.'+text+'.'+checksum(text)
}
async function readCode(raw){
  const code=raw.replace(/\s+/g,''),parts=code.split('.');
  if(code.length>codeLimit||parts.length!==3||!/^CC[01]$/.test(parts[0])||!/^[\w-]+$/.test(parts[1]))throw Error('That does not look like a Corpse Control save code.');
  if(checksum(parts[1])!==parts[2])throw Error('Part of the code is missing or changed. Copy the whole line and try again.');
  let bytes=toBytes(parts[1]);
  if(parts[0]==='CC1'){if(typeof DecompressionStream!=='function')throw Error('This browser is too old to open that code.');bytes=await squeeze(bytes,DecompressionStream)}
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(!data||typeof data!=='object'||Array.isArray(data)||!('bits' in data))throw Error('That does not look like a Corpse Control save code.');
  // The same checks as any other save: unknown items, silly numbers and extra fields are dropped.
  return readProfile(data)
}
const hasUndo=()=>{try{return !!localStorage.getItem(undoKey)}catch{return false}};
const digest=p=>{const rank=rankFor(p.lifetime);return 'Rank '+rank.level+' · '+fmt(p.bits)+' Bits · '+fmt(p.stats.kills||0)+' kills · '+p.unlocks.length+(p.unlocks.length===1?' unlock':' unlocks')};
async function codeAction(op){
  if(codeBusy)return;codeBusy=true;
  try{
    if(op==='code-paste'){codePaste=true;codeText=codeNote='';return void setTimeout(()=>{if(overlay==='codes'){renderPanel();$('codeBox')?.focus()}})}
    if(op==='code-make'){
      codePaste=false;
      keepLog();codeText=await writeCode(career);codeFound=null;codeNote='This is your code. Keep it somewhere safe.';
      try{await navigator.clipboard.writeText(codeText);codeNote='Copied. Paste it into Transfer save on your other device.'}catch{}
    }
    if(op==='code-check'){
      codeText=$('codeBox').value.trim();codeFound=null;
      if(!codeText)codeNote='Paste a code into the box first.';
      else try{codeFound=await readCode(codeText);codeNote=''}catch(e){codeNote=/^(That|Part|This)/.test(e.message)?e.message:'That code is damaged.'}
    }
    if(op==='code-cancel'){codePaste=false;codeFound=null;codeText=codeNote=''}
    if(op==='code-load'&&codeFound){
      keepLog();const data=codeFound;codeFound=null;codeText='';
      let kept=true;try{localStorage.setItem(undoKey,JSON.stringify(career))}catch{kept=false}
      wipeCareer(data);codeNote='Loaded.'+(kept?' Your old progress is kept until you load another code.':'');setOverlay('codes')
    }
    if(op==='code-undo'){
      let old=null;try{old=JSON.parse(localStorage.getItem(undoKey))}catch{}
      if(old){try{localStorage.removeItem(undoKey)}catch{}wipeCareer(old);codeNote='Your old progress is back.';setOverlay('codes')}
    }
  }finally{codeBusy=false}
  if(overlay==='codes'){renderPanel();if(op==='code-make')$('codeBox')?.select()}
}
function codesHTML(){
  return closeButton+'<h1 id="panelTitle">Transfer save</h1><p>Move your Bits, unlocks, records and current run to another phone or computer. Nothing is sent anywhere.</p>'+
    (codeFound?'<div class="found"><section><small>On this device now</small><b>'+digest(career)+'</b></section><section class="new"><small>In the code</small><b>'+digest(codeFound)+'</b></section></div><p>Loading it replaces what is on this device. You can undo it.</p><div class="row">'+button('Cancel','code-cancel')+button('Load this save','code-load','green')+'</div>':
    '<div class="desk"><section><canvas id="deskArt"></canvas><h3>Take your save with you</h3><p>Copy your progress, then paste it on the other device.</p>'+button('Copy save code','code-make','green')+'</section><section><canvas id="deskArt2"></canvas><h3>Bring a save here</h3><p>Paste a code you copied somewhere else.</p>'+button('Paste a save code','code-paste','blue')+'</section></div>'+
    (codeText||codePaste?'<textarea id="codeBox" spellcheck="false" autocomplete="off" aria-label="Save code" placeholder="Paste your code here.">'+codeText.replace(/[^\w.\-]/g,'')+'</textarea>':'')+'<div class="codeNote" role="status">'+codeNote+'</div><div class="row">'+(codePaste?button('Check this code','code-check','green'):'')+button('Backups','kept')+(hasUndo()?button('Undo last load','code-undo'):'')+'</div>')
}

// ---------- backups.js ----------
// ---------- Backups: the last three days you played, and one from before an update ----------
const keptKey='corpsecontrol.kept.v1',keptDays=3,keptEvery=20*3600000,preFor=3*864e5;
const readKept=()=>{let k=null;try{k=JSON.parse(localStorage.getItem(keptKey))}catch{}
  const good=b=>!!b&&typeof b.text==='string'&&Number.isFinite(b.at)&&!!openKept(b);
  return {days:(Array.isArray(k?.days)?k.days:[]).filter(good).slice(0,keptDays),pre:good(k?.pre)?k.pre:null,v:typeof k?.v==='string'?k.v:'',top:Number.isSafeInteger(k?.top)?k.top:0,moved:k?.moved===true}};
const writeKept=k=>{try{localStorage.setItem(keptKey,JSON.stringify(k));return true}catch{return false}};
// Null unless it opens as a real save with something in it
function openKept(b){try{const d=JSON.parse(b.text);if(!d||typeof d!=='object'||Array.isArray(d)||!Number.isSafeInteger(d.lifetime)||!Array.isArray(d.unlocks))return null;const p=readProfile(d);return p.lifetime||p.unlocks.length?p:null}catch{return null}}
let keptSure='',keptWhy='';
// Once, as the game opens, before anything new has been written
function keepBackup(){
  const k=readKept(),now=Date.now(),text=startSave,mine=text&&openKept({text});
  // Less was ever earned than we last saw, and nobody asked for that: something went wrong with it
  const last=!k.moved&&k.days[0]&&openKept(k.days[0]),gone=!!mine&&!!last&&last.unlocks.some(u=>!mine.unlocks.includes(u));
  const lost=gone||k.top>0&&(mine?mine.lifetime:0)<k.top;
  if(lost&&(k.days.length||k.pre)){keptWhy=startBroken?'Your save could not be read.':'Some of your save seems to be missing.';return}
  if(!mine)return;
  const b={at:now,v:k.v||version,text};
  if(k.v!==version&&k.v&&(!k.pre||now-k.pre.at>preFor))k.pre=b;
  if(!k.days.length||now-k.days[0].at>keptEvery&&k.days[0].text!==text){k.days=[b,...k.days].slice(0,keptDays);k.moved=false}
  k.v=version;k.top=mine.lifetime;
  // If the browser is short of room, fewer copies are better than none
  while(!writeKept(k)&&k.days.length>1)k.days.pop()
}
// A reset, a loaded code or a synced save may well have less in it, and that is fine
function keptMoved(){const k=readKept();k.top=career.lifetime;k.moved=true;writeKept(k)}
const keptList=()=>{const k=readKept();return [...k.days.map((b,i)=>({...b,id:'d'+i})),...(k.pre&&!k.days.some(b=>b.text===k.pre.text)?[{...k.pre,id:'p'}]:[])].sort((a,b)=>b.at-a.at)};
function keptHTML(){
  const list=keptList();
  return closeButton+'<h1 id="panelTitle">'+(keptWhy?'Get your progress back':'Backups')+'</h1><p>'+(keptWhy?'<b>'+keptWhy+'</b> Here is what this device kept for you.':'This device keeps up to three recent backups, and sometimes one from before an update.')+' Restoring one replaces your current progress and ends any active run.</p><div class="oldList">'+
    (list.length?list.map(b=>{const p=openKept(b);return '<div><span><b>'+new Date(b.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+(b.id==='p'?' · before an update':'')+'</b><small>'+digest(p)+'</small></span>'+button(keptSure===b.id?'Press again':'Restore','kept-'+b.id,keptSure===b.id?'red':'')+'</div>'}).join(''):'<p>No backups yet. The first is made the next time you open the game.</p>')+
    '</div><div class="row">'+button(keptWhy?'Continue without restoring':'Back',keptWhy?'kept-no':'codes')+'</div>'
}
function keptAction(op){
  const id=op.slice(5);
  if(id==='no'){keptWhy=keptSure='';keptMoved();return setOverlay('menu')}
  if(keptSure!==id){keptSure=id;return renderPanel()}
  const b=keptList().find(b=>b.id===id),p=b&&openKept(b);keptSure='';if(!p)return renderPanel();
  // What is here now can still be undone from Transfer save
  keepLog();try{localStorage.setItem(undoKey,JSON.stringify(career))}catch{}
  p.checkpoint=null;keptWhy='';wipeCareer(p);codeNote='Your backup is back.';setOverlay('codes')
}

// ---------- emotes.js ----------
// Emotes: a little scene in a bubble over somebody's head. They never touch the shooting.
const emoteTime=2.4;
const rubberDuck=(x,y,s,squash=0,tilt=0)=>local(x,y,s,tilt,()=>{c.scale(1+squash*.25,1-squash*.3);path('M-22 2Q-20 -9 -8 -8L2 -9Q14 -8 17 -14Q26 -1 14 10Q0 17 -14 11Q-22 8 -22 2Z','#ffd83a',INK,2.8);path('M-9 1Q0 -5 7 2Q2 9 -6 7Z','#f0a51e',INK,1.8);dot(-9,-15,10.5,'#ffd83a',INK,2.8);path('M-18 -16Q-27 -17 -29 -12Q-25 -9 -18 -10Z','#ff8c28',INK,2);dot(-12,-17,2.2,INK)});
const thumbUp=(x,y,s)=>local(x,y,s,0,()=>{path('M-13 -4L-3 -7L3 -21Q9 -24 11 -17L8 -6H18Q24 -4 21 2Q24 7 19 10Q20 16 14 17H-3L-13 13Z','#ffc89b',INK,2.8);rect(-22,-6,9,21,'#3f86c8',INK,2.6,2);line('M10 2H19M10 9H18','#d99a6c',1.8)});
const starShape='M0 -9L2.6 -3L9 -2.6L4 1.6L5.6 8L0 4.4L-5.6 8L-4 1.6L-9 -2.6L-2.6 -3Z';
const face=(x,y,s,mood,t=0)=>local(x,y,s,0,()=>{dot(0,0,20,'#ffc89b',INK,2.8);path('M-20 -4Q-19 -21 0 -21Q19 -21 20 -4Q10 -13 0 -12Q-10 -13 -20 -4Z','#5a3522',INK,2.6);if(mood==='happy'){line('M-10 1Q-7 -3 -4 1M4 1Q7 -3 10 1',INK,2.4);path('M-8 7Q0 16 8 7Z','#fff',INK,2.2)}if(mood==='sorry'){dot(-7+Math.sin(t*3)*2,1,2.6,INK);dot(7+Math.sin(t*3)*2,1,2.6,INK);line('M-7 8Q-1 13 8 7M-12 -5L-5 -9M12 -5L5 -9',INK,2.2);dot(-12,6,3,'#ff9f8a')}});
const emoteArt={
  quack(t){const sq=Math.max(0,Math.sin(t*9))*(t<1.5?.6:0);rubberDuck(0,6,1.45,sq,Math.sin(t*4)*.06);if(sq>.3)for(const a of [-.5,0,.5])local(-44,-14,1,a+Math.PI,()=>line('M6 0H15','#ffb52e',3.4))},
  huh(t){rubberDuck(6,8,1.35,Math.max(0,Math.sin(t*5))*.5,-.22+Math.sin(t*2)*.05);label('?',38,-22+Math.sin(t*6)*3,38,'#5b7fb8',INK,4)},
  nice(t){const k=Math.min(1,t*5);thumbUp(0,8,1.5*k+(k===1?Math.sin(t*8)*.05:0));for(const [x,y,d] of [[-40,-18,.25],[40,-20,.45]]){const n=clamp((t-d)*5,0,1);if(n)local(x,y,1.35*n,Math.sin(t*4+x)*.3,()=>path(starShape,'#ffd257',INK,2))}},
  help(t){const w=Math.sin(t*20)*.5;for(const k of [1,-1])local(k*22,16,1,k*(.35+w*.5),()=>{line('M0 0L0 -30',INK,12);line('M0 0L0 -30','#3f86c8',7);dot(0,-34,7,'#ffc89b',INK,2.6)});local(0,-2,1+Math.sin(t*20)*.06,0,()=>{path('M-9 -32H9L5 8H-5Z','#ff4d4a',INK,3);dot(0,20,7,'#ff4d4a',INK,3)})},
  bad(t){face(-6,4,1.35,'sorry',t);const y=-20+((t*.8)%1)*30;path('M30 '+(y-12)+'Q42 '+(y+4)+' 30 '+(y+9)+'Q18 '+(y+4)+' 30 '+(y-12)+'Z','#7fcbff',INK,2.4)},
  cheers(t){
    // Two cups, one clink
    const hit=.55,d=t<hit?22*(1-t/hit)**1.5:Math.sin((t-hit)*10)*Math.exp(-(t-hit)*4)*5,tip=t<hit?.05:.24;
    for(const k of [-1,1])local(k*(25+d),14,1,k*-tip,()=>{path('M-15 -20H15L12 22H-12Z','#fffaf0',INK,3);path('M-14 -8H14L12.6 10H-12.6Z',k<0?'#b9783f':'#3f86c8',INK,2);rect(-18,-27,36,8,'#3b4257',INK,2.6,3)});
    if(t>hit&&t<1.7)for(const a of [-.75,-.25,.25,.75])local(0,-20,1,a,()=>line('M0 -8V-20','#ffb52e',4))
  },
  fine(t){local(0,-13,1.1,0,()=>{const f=Math.sin(t*17)*3;path('M-13 2Q-17 -10 -7 -17Q-7 -10 -2 -12Q-6 -24 4 '+(-30+f)+'Q3 -18 11 -17Q18 -8 12 2Z','#ff7a2b',INK,2.6);path('M-6 2Q-9 -6 -2 -11Q0 -5 5 -11Q10 -4 6 2Z','#ffe27a',null)});face(0,14,1.12,'happy');thumbUp(38,20,.75)},
  cuppa(t){local(-20,-13,1,-.15-clamp(t*2-.4,0,1)*.45,()=>{path('M-18 10Q-20 -14 0 -15Q20 -14 18 10Z','#c9d3e0',INK,2.8);path('M16 -4L31 -13L33 -8L18 6Z','#c9d3e0',INK,2.6);path('M-14 -14Q0 -32 14 -14',null,INK,4)});if(t>.45&&t<1.5)line('M14 -9Q22 -2 22 12','#a5662f',4);const s=clamp((t-1.3)/.9,0,1);c.save();c.beginPath();c.rect(-60,-60,120,72);c.clip();if(t>1)dot(22,-14+s*30,8,'#d9a25a',INK,2);c.restore();path('M4 10H40L36 32H9Z','#fffaf0',INK,2.8);path('M39 15Q50 15 46 23Q43 28 37 26',null,INK,3);rect(6,10,32,4,'#b9783f')},
  tech(t){const n=8;if(t<1.7)for(let i=0;i<n;i++){const a=i/n*TAU,on=(i-Math.floor(t*10)%n+n)%n;c.save();c.globalAlpha*=.25+.75*on/n;dot(Math.cos(a)*25,Math.sin(a)*25,5.4,'#5b7fb8',INK,1.6);c.restore()}else{for(let i=0;i<n;i++){const a=i/n*TAU+.2;c.save();c.globalAlpha*=.8;local(Math.cos(a)*36+(i===2?9:0),Math.sin(a)*34+(i===2?7:0),1,0,()=>dot(0,0,5,i%3?'#5b7fb8':'#ff6a5c',INK,1.6));c.restore()}path('M0 -26L28 22H-28Z','#ffd257',INK,3.4);label('!',0,7,31,INK,null)}},
  exec(t){const turn=clamp(t*1.6,0,1),w=Math.abs(Math.cos(turn*Math.PI*1.5));local(-16,14,.9,0,()=>{if(turn>.7)local(-14,18,1.02,0,()=>palArt.duck(t,0));c.save();if(turn<=.7){c.scale(.25+w*.75,1);path('M-24 14Q-26 -32 0 -33Q26 -32 24 14Z','#3b4257',INK,3)}c.restore();line('M0 14V26M-14 28H14',INK,4)});if(t>.95)local(28,22,clamp(1.7-(t-.95)*4,.92,1.7),-.16,()=>{rect(-41,-15,82,30,'#fffaf0e6','#e0312e',4,4);label('DENIED',0,1,24,'#e0312e',null)})},
  calc(t){rect(-26,-34,40,66,'#3b4257',INK,3,5);rect(-23,-31,34,21,'#c9e8b0',INK,2,2);label(t<.6?'999':t<.9?'45':'0',2,-20,19,'#1b2b1b',null);for(let i=0;i<9;i++)rect(-20+(i%3)*10,-7+Math.floor(i/3)*11,7,8,i===8?'#ff8a3d':'#aab6c6',INK,1.2,1.5);if(t>1)thumbUp(34,12,.95*clamp((t-1)*6,0,1))},
  helped(t){const k=(t*2.2)%1,hit=k<.35,fell=t>1.5;local(16,-2,1,hit?-.75:-.1,()=>{line('M0 0L22 24',INK,8);line('M0 0L22 24','#b9783f',4.4);rect(-16,-10,26,14,'#8a97ab',INK,2.6,2)});rect(-46,26,64,9,'#c98a4e',INK,2.6,1);local(-14,fell?20:26,1,fell?1.4:0,()=>{line('M0 0V-18',INK,5);line('M0 0V-18','#c9d3e0',2.2);line('M-6 -18H6',INK,5)});if(fell)label('...',-14,-8,24,'#8a97ab',null)}
};
const emoteName=key=>catalog.emote.find(i=>i.key===key)?.name||'';
const emoteSound={
  quack:()=>quack(0,1),huh:()=>{fx(380,640,.075,.2,'sawtooth');fx(300,520,.05,.2,'square',.03)},nice:()=>{fx(880,1320,.07,.14,'sine');fx(1320,1760,.07,.2,'sine',.13)},help:()=>{for(let i=0;i<3;i++)fx(700+i*170,1000+i*200,.07,.1,'square',i*.14)},
  bad:()=>fx(620,240,.08,.32,'triangle'),cheers:()=>{fx(2100,2050,.06,.18,'sine');fx(3150,3100,.035,.22,'sine')},fine:()=>{for(let i=0;i<5;i++)fx(900+i*230,500,.05,.06,'noise',i*.13)},cuppa:()=>{fx(700,1500,.05,.7,'noise');fx(1900,1850,.04,.14,'sine',.95)},
  tech:()=>{fx(1000,1000,.04,.08,'square');fx(1000,1000,.04,.08,'square',.2);fx(220,150,.09,.3,'sawtooth',1.7)},exec:()=>{fx(500,300,.04,.4,'triangle');fx(160,60,.22,.12,'square',.95);fx(1300,300,.1,.08,'noise',.95)},calc:()=>{for(let i=0;i<4;i++)fx(1500,1450,.04,.04,'square',i*.13);fx(990,1480,.07,.2,'triangle',.95)},helped:()=>{for(let i=0;i<3;i++)fx(1700,900,.07,.05,'square',i*.45);fx(900,1500,.05,.12,'sine',1.5)}
};
// The bubble itself. x and y are the tip of its tail.
function emoteBubble(x,y,s,key,t,tone=INK){
  if(!emoteArt[key]||t<0||t>emoteTime)return;
  const k=t<.16?t/.16*1.12:t<.24?1.12-(t-.16)*1.5:t>emoteTime-.16?(emoteTime-t)/.16:1;
  local(x,y,s*k,0,()=>{
    path('M-62 -122H62Q74 -122 74 -110V-32Q74 -20 62 -20H12L0 0L-8 -20H-62Q-74 -20 -74 -32V-110Q-74 -122 -62 -122Z','#fffaf0',tone,4);
    c.save();c.beginPath();c.rect(-71,-119,142,97);c.clip();local(0,-72,1,0,()=>emoteArt[key](t));c.restore()
  })
}
// ---------- Doing one ----------
const mySeat=()=>coop?coop.seat:0;
const emoting=[null,null],emoteLogs=[[],[]];
const inLobby=()=>!!coop&&overlay==='coop'&&!looking&&['ready','over','done'].includes(coop.view);
const canEmote=()=>inLobby()||!overlay&&!lessonOn()&&['fight','ready'].includes(game.mode);
const myEmotes=()=>catalog.emote.filter(i=>owns(career,'emote',i)).map(i=>i.key);
// One every two seconds and four in fifteen. The host counts the other player's as well.
function emoteAllowed(seat){const now=performance.now(),l=emoteLogs[seat]=emoteLogs[seat].filter(t=>now-t<15000);if(l.length>=4||l.length&&now-l.at(-1)<2000)return false;l.push(now);return true}
function emote(key){
  if(!canEmote()||!emoteArt[key]||!emoteAllowed(mySeat()))return false;
  audioInit();showEmote(mySeat(),key);coop?.tell({t:'em',k:key});return true
}
function showEmote(seat,key){
  emoting[seat]={key,at:performance.now()};emoteSound[key]();if(seat===mySeat())tracker.add('emotes');
  petsHear(seat,key);loreQuack(seat,key)
}
const emoteAge=seat=>emoting[seat]?(performance.now()-emoting[seat].at)/1000:99;
function emoteOver(p,S,seat,tone){const e=emoting[seat];if(e&&emoteAge(seat)<emoteTime)emoteBubble(Math.max(80*S*.72,p.x),p.y-(coop?166:148)*S,S*.72,e.key,emoteAge(seat),tone)}
// The animals have opinions
const petHears={quack:{duck:'Quack?',ceo:'Quack?',puddles:'Peep!',saffron:'*ears flat*',beansprout:'*ears flat*',holly:'*tilts head*',biscuit:'*tilts head*',reginald:'*tilts head*',winston:'Hmph.',pigeon:'Coo. Quack.'},cheers:{winston:'About time.',ceo:'No drinks at desks.'},cuppa:{winston:'Two sugars.',gordon:'I will be there by four.'},fine:{holly:'You are on fire.',gnome:'Hm.'},help:{holly:'On my way!',biscuit:'HELLO!',saffron:'*yawns*',gordon:'Coming. Wait there.'},nice:{biscuit:'YES! NICE!',holly:'Good human!'},bad:{saffron:'I saw that.',winston:'Yes. It was.'}};
function petsHear(seat,key){
  for(const P of inLobby()?lobbyPets:[mySeat()===seat?pal:petOfMate])if(P.kind&&!P.say&&petHears[key]?.[P.kind]){const text=petHears[key][P.kind];setTimeout(()=>{if(!P.say&&P.kind){petSay(P,[[text,1.5]]);if(!['none'].includes(petWays[P.kind]?.[0])&&!palPaceless(P.kind))petAct(P,'hop',.6)}},500)}
}
const palPaceless=k=>!palPace[k];
// ---------- The wheel ----------
let emoteDown=0,wheelOn=false,wheelPick=-1,wheelFrom=null,wheelMouse=null;
function openWheel(){if(!canEmote())return;wheelOn=true;wheelPick=-1;wheelFrom=wheelMouse;const el=$('emoteWheel');el.hidden=false}
function shutWheel(go){
  const list=myEmotes(),pick=wheelPick;if(!wheelOn)return;wheelOn=false;$('emoteWheel').hidden=true;if(go&&pick>=0&&list[pick])emote(list[pick])
}
function emoteFrame(){
  if(emoteDown&&!wheelOn&&performance.now()-emoteDown>200)openWheel();
  $('emoteBtn').hidden=!touch||!canEmote()||inLobby();
  if(!wheelOn)return;if(!canEmote())return shutWheel(false);
  const el=$('emoteWheel'),prev=c,list=myEmotes(),n=list.length,t=performance.now()/1000;c=setup(el,440,440,Math.min(2,devicePixelRatio||1));
  dot(220,220,212,'#101e31ee',INK,6);dot(220,220,206,null,'#4d6788',2.5);
  list.forEach((key,i)=>{const a=i/n*TAU-Math.PI/2,on=i===wheelPick,x=220+Math.cos(a)*150,y=220+Math.sin(a)*150,s=n>9?.5:.6;if(on)dot(x,y,50,'#ffd257',INK,4);dot(x,y,on?44:41,'#fffaf0',INK,3);c.save();c.beginPath();c.arc(x,y,on?43:40,0,TAU);c.clip();local(x,y,s*(on?1.12:1),0,()=>emoteArt[key](on?t%emoteTime:{quack:.17,bad:.9,cheers:1.2,cuppa:.9,tech:2,exec:1.5,calc:1.6,helped:1.8}[key]||1));c.restore();if(i<10)label(String((i+1)%10),x+Math.cos(a)*47,y+Math.sin(a)*47,19,'#ffd257',INK,4)});
  const name=wheelPick>=0?emoteName(list[wheelPick]).toUpperCase():'EMOTE',words2=name.split(' ');words2.length>1?words2.forEach((w,i)=>label(w,220,220+(i-(words2.length-1)/2)*26,24,'#fff7da',INK,5)):label(name,220,220,30,'#fff7da',INK,5);
  c=prev
}
function steerWheel(x,y){if(!wheelFrom){wheelFrom=[x,y];return}const dx=x-wheelFrom[0],dy=y-wheelFrom[1],n=myEmotes().length;wheelPick=Math.hypot(dx,dy)<22?-1:Math.round(((Math.atan2(dy,dx)+Math.PI/2+TAU)%TAU)/TAU*n)%n}
const typing=e=>e.target.type!=='range'&&['INPUT','TEXTAREA'].includes(e.target.tagName);
// These come first, so choosing an emote never moves the aim or changes your gun
window.addEventListener('pointermove',e=>{wheelMouse=[e.clientX,e.clientY];if(wheelOn&&e.pointerType!=='touch'){steerWheel(e.clientX,e.clientY);e.stopImmediatePropagation()}},{capture:true});
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||typing(e))return;
  if(e.code==='KeyT'&&!e.repeat&&canEmote())emoteDown=performance.now();
  if(e.code==='KeyX'&&!e.repeat)petPal();
  if(!emoteDown&&!wheelOn)return;
  const n=/^Digit(\d)$/.exec(e.code);
  if(n){e.stopImmediatePropagation();e.preventDefault();const key=myEmotes()[(+n[1]+9)%10];emoteDown=0;wheelPick=-1;shutWheel(false);if(key)emote(key)}
  if(e.code==='Escape'){e.stopImmediatePropagation();emoteDown=0;shutWheel(false)}
},{capture:true});
window.addEventListener('keyup',e=>{if(e.code!=='KeyT'||!emoteDown&&!wheelOn)return;const quick=!wheelOn&&emoteDown;emoteDown=0;if(quick)emote(lookOf('emote')||'quack');else shutWheel(true)},{capture:true});
window.addEventListener('blur',()=>{emoteDown=0;shutWheel(false)});
{const b=document.getElementById('emoteBtn');b.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#fffaf0" stroke="#0b1424" stroke-width="3" stroke-linejoin="round" d="M7 8H41V33H25L18 42L16 33H7Z"/><circle cx="18" cy="19" r="2.6"/><circle cx="30" cy="19" r="2.6"/><path fill="none" stroke="#0b1424" stroke-width="3" stroke-linecap="round" d="M17 26Q24 31 31 26"/></svg>';
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();b.setPointerCapture(e.pointerId);emoteDown=performance.now();wheelMouse=[e.clientX,e.clientY]});
  b.addEventListener('pointermove',e=>{if(wheelOn)steerWheel(e.clientX,e.clientY)});
  b.addEventListener('pointerup',e=>{e.stopPropagation();const quick=!wheelOn&&emoteDown;emoteDown=0;if(quick)emote(lookOf('emote')||'quack');else shutWheel(true)});b.addEventListener('pointercancel',()=>{emoteDown=0;shutWheel(false)})}
// ---------- The lobby: the two of you, and whoever came along ----------
const lobbyPets=[0,1].map(()=>({x:0,y:0,step:0,face:1,wait:0,talk:9,scale:1,kind:''}));
// Wherever the host is going, that is where you wait
let lobbyBack=null,lobbyFor='';
function lobbyScene(W,H){
  const key=(coop?.g?.outfit?.place||game.outfit?.place||'graveyard');
  c.save();c.beginPath();c.roundRect(0,0,W,H,18);c.clip();
  const g=c.createLinearGradient(0,0,0,H);for(const [a,q] of [[0,'#251d4d'],[.44,'#4a3a7a'],[.45,'#2f6b46'],[1,'#4f9a4c']])g.addColorStop(a,q);rect(0,0,W,H,g,null);
  dot(W*.5,64,40,'#fbf6d9');glow(W*.5,64,110,'#fff3b055');for(let i=0;i<9;i++)path('M'+(i*96-30)+' 148L'+(i*96+14)+' '+(64+(i%3)*18)+'L'+(i*96+62)+' 148Z','#1b2347',null);
  for(let x=-10;x<W;x+=34){line('M'+x+' 152V118',INK,6);line('M'+x+' 118L'+(x+1)+' 112',INK,7)}line('M0 128H'+W+'M0 144H'+W,INK,4);
  for(let i=0;i<5;i++)local(W/2-4,214+i*24,.95,(i%2?-.04:.05),()=>bag(0,0,0,.7,i%3,false));c.restore();c.save();c.lineWidth=5;c.strokeStyle='#0b1424';c.beginPath();c.roundRect(2,2,W-4,H-4,18);c.stroke();c.restore()
}
function drawLobby(dt){
  for(const P of lobbyPets)tickPet(P,dt);loreLobby(dt);
  const el=$('lobbyArt');if(!el){for(const e of panel.querySelectorAll('canvas[data-seat]')){const i=+e.dataset.seat,on=emoteAge(i)<emoteTime;if(on||e.dataset.on){e.dataset.on=on?'1':'';const prev=c;c=setup(e,170,140,2);if(on)emoteBubble(85,134,1.02,emoting[i].key,emoteAge(i),coTones[i]);c=prev}}return}
  const prev=c,W=760,H=330,t=performance.now()/1000;c=setup(el,W,H,2);lobbyScene(W,H);
  coop.who.forEach((w,i)=>{
    const x=i?W*.68:W*.32,P=lobbyPets[i],ready=coop.ready?.[i];
    if(!w){c.save();c.setLineDash([11,9]);c.lineDashOffset=-t*14;oval(x,H-40,56,12,null,coTones[i],4);path('M'+(x-46)+' '+(H-44)+'V'+(H-120)+'Q'+(x-66)+' '+(H-206)+' '+x+' '+(H-212)+'Q'+(x+66)+' '+(H-206)+' '+(x+46)+' '+(H-120)+'V'+(H-44)+'Z','#0c1a2c90',coTones[i],4);c.restore();label('?',x,H-140,76,coTones[i],INK,6);return}
    oval(x,H-38,62,13,'#0a162780',ready?'#a8eb46':coTones[i],4);figure(x,H-40,1.55,w.outfit,coTones[i]);if(ready){dot(x+(i?70:-70),H-212,19,'#6fce3a',INK,4);line('M'+(x+(i?61:-79))+' '+(H-212)+'l6 7l12 -14','#fff',5)}P.kind=palArt[w.outfit.pal]?w.outfit.pal:'';P.x=x+(i?112:-112);P.y=H-34;P.face=i?-1:1;
    if(P.kind)drawPet({time:t},P,1.4,t);if(emoteAge(i)<emoteTime)emoteBubble(x,H-236,.62,emoting[i].key,emoteAge(i),coTones[i])
  });loreDraw(W,H,t);c=prev
}

// ---------- lore.js ----------
// There is nothing to see in this file. Please return to your sandbags.
// Everything here only happens. None of it is ever explained.
const quackTimes=[[],[]];let loreShow=null,familyFor=0,familyDone=false;
const petFor=seat=>inLobby()?lobbyPets[seat]:seat===mySeat()?pal:petOfMate;
const isGeoffrey=k=>k==='duck'||k==='ceo';
// Five quacks in half a minute. The host decides, so both screens see the same duck.
function loreQuack(seat,key){
  if(key!=='quack'||coop?.guest)return;const now=performance.now(),q=quackTimes[seat]=quackTimes[seat].filter(t=>now-t<30000);q.push(now);
  if(q.length>=5&&isGeoffrey(petFor(seat).kind)){q.length=0;setTimeout(()=>coop?coop.lore('language',seat):playLore('language',seat),1100)}
}
function playLore(k,i=0){
  if(k==='language'){const P=petFor(i);petAct(P,'wobble',.5);petSay(P,[['Your pronunciation is appalling.',2.7],['...',1.1],['Quack.',1.7]]);setTimeout(()=>quack(0,.8),3900);found('language')}
  if(k==='helped'){if(i===mySeat())found('helped')}
  if(k==='family'&&!loreShow&&inLobby()){familyDone=true;loreShow={k,t:0,g:isGeoffrey(lobbyPets[0].kind)?0:1,i:0};found('family')}
}
const familyScript=[[.2,1,'Dad!',1.5],[1.9,0,'We discussed this.',2],[4.1,1,'Sorry.',1.3],[5.9,1,'Director.',1.7],[8,0,'Neither of you heard that.',2.8]];
function loreLobby(dt){
  if(loreShow){
    const s=loreShow;s.t+=dt;const next=familyScript[s.i];
    if(next&&s.t>=next[0]){s.i++;const P=lobbyPets[next[1]?1-s.g:s.g];petSay(P,[[next[2],next[3]]]);if(next[1]){petAct(P,s.i===1?'hop':'flap',.8);petNoise.peep()}else fx(180,140,.08,.18,'square')}
    if(s.t>12.5)loreShow=null;return
  }
  const [a,b]=lobbyPets.map(p=>p.kind),pair=inLobby()&&coop?.here.every(Boolean)&&$('lobbyArt')&&(isGeoffrey(a)&&b==='puddles'||isGeoffrey(b)&&a==='puddles');
  familyFor=pair?familyFor+dt:0;if(familyFor>5&&!familyDone&&!coop.guest){familyDone=true;coop.lore('family')}
}
const stampArt=(x,y,s,a=1)=>local(x,y,s,-.12,()=>{c.globalAlpha*=a;path('M0 -20L17 -10V10L0 20L-17 10V-10Z',null,'#3f7fc4',3);path('M0 12L-9 -7L-3 -3L0 -12L3 -3L9 -7Z','#3f7fc4',null)});
function loreDraw(W,H,t){
  if(loreShow?.k!=='family'||loreShow.t<6.2)return;
  for(const [i,id] of [[loreShow.g,'G-01'],[1-loreShow.g,'G-02']]){const P=lobbyPets[i],k=clamp((loreShow.t-6.2)*3,0,1);local(P.x+(P.face>0?-8:8),P.y+13,k,-.05,()=>{rect(-25,-9,50,19,'#fffaf0','#3f7fc4',2.2,3);label(id,0,1,15,'#23405f',null)})}
}
// ---------- Beans, on duty ----------
const spyScript=[[2.4,'*ring ring*',1.5],[4.2,'Control, I have located the director.',2.6],[7.2,'Yes. Still pretending to quack.',2.5],[10.2,'...Bread?',1.8]];
const spyPet={x:0,y:0,step:0,face:-1,kind:'pigeon',scale:1};
function drawSpy(d,dt,W,H,S){
  if(!d.spy)return;const P=spyPet;tickPet(P,dt);const stop=W*.47,run=W+60*S-d.t*265*S;
  P.x=d.t<10.6?Math.max(stop,run):stop-(d.t-10.6)*330*S;P.y=H*.985-26*S;if(P.x>stop+1||d.t>10.6)P.step+=dt*11;P.face=d.t>9.4&&d.t<10.4?1:-1;
  if(P.x>-90*S){drawPet({time:d.t},P,1.65*S,d.t);
    // Extremely convincing
    local(P.x+P.face*31*S,P.y-59*S,1.65*S,0,()=>{c.scale(P.face,1);path('M-6 -5L14 -3L14 4L-6 5Z','#e8a04a',INK,1.8);line('M-7 0H-17',INK,1.3)})}
  const next=spyScript[d.said||0];if(next&&d.t>=next[0]){d.said=(d.said||0)+1;petSay(P,[[next[1],next[2]]]);if(d.said===1)for(let i=0;i<4;i++)fx(i%2?1250:1000,i%2?1250:1000,.05,.1,'square',i*.11);if(d.said===4)found('spy')}
}
let feather=null;
function drawFeather(H){if(feather)local(feather,H*.985-4,1.5,.5,()=>path('M0 0Q-10 -14 0 -30Q10 -14 0 0Z','#8c97ad',INK,2))}
// ---------- The drain ----------
let drainHits=[],scope=null;
function drainHit(d){
  if(coop)return;const now=performance.now();burst(d.x,d.y,5,['#c9d3e0','#fff'],150);fx(980,900,.13,.35,'triangle');fx(1960,1900,.05,.3,'sine');
  drainHits=drainHits.filter(t=>now-t<10000);drainHits.push(now);
  if(drainHits.length>=3&&!scope){drainHits=[];if(pal.kind==='puddles'){scope={t:0,wave:game.wave,said:0};fx(120,240,.12,1,'sawtooth')}else{pop(d.x,d.y-34*game.scale,'OCCUPIED','#cfe4ff',22,1.6);fx(200,150,.12,.2,'square')}}
}
const scopeText=[[4.6,'IDENTITY CONFIRMED.'],[6.1,'G-02.'],[7.4,'WELCOME BACK.']];
function drawDrain(g,dt){
  if(coop||!g.seen||(g.outfit?.place||'graveyard')!=='pond')return;const x=g.W*.675,y=g.top*.9,S=g.scale;
  if(scope&&scope.wave!==g.wave)scope=null;
  if(scope&&scope.t>9.8)for(let i=0;i<3;i++){const w=x+(i-1)*62*S;rect(w-17*S,y+15*S,34*S,13*S,'#ffe08a',INK,2,4);const d=w+Math.sin(g.time*.7+i*2)*10*S;flat('M'+(d-6*S)+' '+(y+28*S)+'Q'+(d-5*S)+' '+(y+19*S)+' '+(d+1*S)+' '+(y+20*S)+'L'+(d+5*S)+' '+(y+22*S)+'L'+(d+3*S)+' '+(y+28*S)+'Z','#22314a')}
  oval(x,y,25*S,9*S,'#6d7d92',INK,3);oval(x,y,17*S,5.6*S,'#28344a',INK,1.6);for(const k of [-9,-3,3,9])line('M'+(x+k*S)+' '+(y-4*S)+'V'+(y+4*S),'#6d7d92',2);
  if(!scope)return;scope.t+=dt;const t=scope.t,up=clamp(t,0,1)*clamp(9.8-t,0,1),turn=t<2?-1:t<3?1:-1;if(up<=0)return;
  c.save();c.beginPath();c.rect(x-300*S,y-400*S,600*S,402*S);c.clip();
  local(x,y+(1-up)*74*S,S,0,()=>{rect(-7,-62,14,70,'#8a97ab',INK,3,2);c.scale(turn,1);path('M-8 -58V-74Q-8 -82 2 -82H21V-62H6V-58Z','#a9b5c6',INK,3);dot(21,-72,8,'#1b2436',INK,2.4);dot(21,-72,4.6,t>3&&t<4.5?'#7dff9a':'#8fd3ff')});c.restore();
  if(t>3&&t<4.5&&pal.kind){const k=(t-3)/1.5,yy=pal.y-(k*70)*S;c.save();c.globalAlpha=.5;path('M'+(x-21*S)+' '+(y-72*S)+'L'+(pal.x-34*S)+' '+(yy-6*S)+'L'+(pal.x+34*S)+' '+(yy+6*S)+'Z','#7dff9a',null);c.restore();line('M'+(pal.x-36*S)+' '+yy+'H'+(pal.x+36*S),'#c8ffd6',3);if(once('scan',120))fx(1700,1750,.02,.05,'sine')}
  const now=scopeText.filter(s=>t>=s[0]).at(-1);if(now&&t<9.2)local(x,y+62*S,S,0,()=>{const w=now[1].length*12+30;rect(-w/2,-17,w,34,'#0d1c16','#7dff9a',2.6,5);label(now[1],0,1,20,'#7dff9a',null)});
  if(scope.said<scopeText.length&&t>=scopeText[scope.said][0]){scope.said++;fx(1200,1200,.05,.08,'square');fx(1600,1600,.05,.1,'square',.1)}
  if(t>8.5&&!scope.puddles){scope.puddles=true;petSay(pal,[['I have never been here.',2.4]]);petAct(pal,'wobble',.7)}
  if(t>9&&!scope.done){scope.done=true;found('entrance')}
}
// ---------- The paperwork ----------
const reportOpen=()=>!!stat('feat.entrance')&&!!lesson&&lesson.over&&!lesson.read;
const reportWait=()=>reportOpen()?2.6:0;
function openReport(){
  if(!reportOpen())return;lesson.read=true;fx(1200,300,.07,.22,'noise');fx(180,120,.12,.2,'triangle',.1);
  const el=document.createElement('div'),bar=n=>'<i class="bar" style="width:'+n+'em"></i>';el.id='report';
  el.innerHTML='<article><span class="torn"></span><span class="staple"></span><canvas id="reportStamp"></canvas><b class="secret">CLASSIFIED</b><h2>PROJECT POND</h2><p>Incident report 0115<br>Distribution restricted</p><p>Facility: '+bar(7)+'<br>Acting director: G-01<br>Personnel remaining: UNKNOWN</p><h3>Containment status</h3><ul><li>Eastern perimeter compromised.</li><li>Western barricade operational.</li><li>Civilian assistance secured.</li><li>Remaining personnel evacuated.</li><li>Basement access sealed.</li></ul><h3>Outstanding concerns</h3><ul><li>Unauthorised weapons testing.</li><li>Missing laboratory equipment.</li><li>Unexplained procurement invoices.</li><li>One unidentified pigeon.</li></ul><h3>Final assessment</h3><p class="big">The outbreak was contained successfully.</p><p class="big">The ducks were not.</p><footer><span>Approved by G-01<br>Acting Director</span><span>Page 1 of 3</span></footer><button>Put it back</button></article>';
  stage.append(el);const prev=c;c=setup($('reportStamp'),90,90,2);stampArt(45,45,1.7,.8);c=prev;
  el.querySelector('button').onclick=()=>{
    el.innerHTML='<div class="close"><canvas id="closeUp"></canvas><strong></strong></div>';const say=el.querySelector('strong'),art=$('closeUp'),lines=['"That was confidential."','"You only saw the first page."','"Quack."'];let i=0;fx(90,70,.25,.5,'sawtooth');
    const p0=c;c=setup(art,760,430,2);rect(0,0,760,430,'#6f9a55',null,0,0);local(-90,1035,19,0,()=>palArt.duck(0,0));c=p0;
    const step=()=>{if(i>=lines.length){el.remove();found('clearance');if(overlay==='clear')renderPanel();return}say.textContent=lines[i++];i===3?quack(0,.7):fx(170-i*20,120,.09,.24,'square');setTimeout(step,i===3?1700:2500)};step()
  }
}
document.getElementById('panel').addEventListener('click',e=>{if(e.target.id==='goodbye'&&lesson?.bye){const t=(performance.now()-lesson.bye)/1000;if(t>4.3&&t<6.6+reportWait())openReport()}});

// ---------- juice.js ----------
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

// ---------- booktext.js ----------
// The words in the Survivor Handbook. Each zombie: nickname, field note, tactic, classified.
const bookZombies={0:["The Regular","Fairly slow. Easily distracted. Has been coming here for years.","Two standard pistol headshots will do it. Save the fancy ammunition.","Subject 001 was originally employed to test automatic doors. He passed."],
  1:["The Late Arrival","Always in a hurry. Has absolutely nowhere to be.","A shot to the legs buys you time. Finish it before it reaches the barricade.","The treadmill was switched off on Tuesday. Subject continued running until Friday."],
  2:["The Doorman","Still checking passes despite the complete absence of a functioning building.","The helmet takes the first headshot. Put the next one in exactly the same place.","His access card still opens the laboratory. Nobody has volunteered to collect it."],
  4:["The Professional","Well equipped, highly motivated and operating without further instructions.","Remove the helmet early. Leg shots can slow him while you deal with the crowd.","The original order was to contain the incident. The final word was lost in transmission."],
  3:["The Removal Man","Particularly good at moving things that were not supposed to move.","Leg shots won't slow him. Take advantage of his slow approach and aim high.","Originally hired to move a cupboard. The cupboard remains on the premises."],
  5:["The Planning Objection","Large enough to appear on several local maps.","He gets tougher every wave. Start shooting early and keep aiming for the head.","Three laboratory rooms were combined to accommodate him. He has since requested a fourth."],
  6:["The Low Profile","Frequently overlooked. Almost certainly on purpose.","Keep an eye below the usual head height. They're quick, but have very little health.","The ventilation shafts have been making that noise since before the outbreak."],
  7:["The Complaint Department","Prefers to raise issues from a comfortable distance.","Shoot the acid out of the air before it reaches your barricade.","The substance dissolves concrete. It has had no effect whatsoever on the pond plug."],
  8:["The Party Bag","Contains considerably more than the packaging would suggest.","Take it out near other zombies and well away from your barricade.","Storage instructions originally read KEEP COOL. Somebody added AND POINT AWAY FROM DUCKS."],
  9:["The Difficult Customer","Brings his own barricade. Something of a professional courtesy.","Break the shield or aim for an exposed part of him. Don't waste shots on the shield.","The shield bears the laboratory crest. Officially, the laboratory has never owned shields."],
  10:["The Motivational Speaker","Gets remarkable results without saying anything particularly useful.","Nearby zombies move 45% faster. Remove the Screamer before dealing with its audience.","An audio recording played backwards contains a perfectly clear instruction to evacuate."],
  15:["The Local Historian","Very interested in where the old brickwork has gone.","Move outside the circle or shoot the brick before it reaches you.","Every brick recovered so far matches the missing wall in Basement Three."],
  16:["The Contractor","The only contractor we've ever seen finish a job ahead of schedule.","Shoot round the planks or destroy them. Remember that the Builder wears a helmet.","We found his original plans. The walls were supposed to keep something inside."],
  17:["The Underground Movement","Has identified a significant flaw in the concept of a wall.","Follow the dirt trail. Shoot the marked mound before he emerges behind the barricade.","The tunnels don't begin outside the perimeter. They begin underneath the pond."]};
const bookBosses={11:["The Head Chef","Service begins at six. Service ends when he says it does.","Shoot down incoming cleavers and make the most of the time before each charge.","The staff canteen ordered 600 loaves a week. There were twelve members of staff."],
  12:["The Nursery Manager","A strong believer in bringing the children to work.","Watch for Crawlers slipping past while you shoot her. They can finish the job alone.","Her enclosure was empty when inspected. The attendance register had been filled in."],
  13:["The Safety Inspector","Has taken the requirement for protective equipment rather seriously.","Break his armour first. Have a full magazine ready when he gets 70% faster.","The armour was fitted from the outside. The release mechanism was fitted on the inside."],
  14:["The Night Porter","Continues to admit visitors well beyond the advertised opening hours.","Watch the ground near your barricade. His new arrivals can start much closer to it.","He has been seen leaving flowers at an unmarked door beneath the pond. Every Thursday."]};
// Each companion: species, occupation, gossip
const bookPals={rock:["Rock","Independent consultant","Has never missed a meeting. Has never contributed to one either."],
  cone:["Traffic cone","Temporary obstruction","Was placed here for twenty minutes in 2008. Nobody has been back."],
  saffron:["Black cat","Property owner","Has chosen her favourite human. The successful applicant has not been informed."],
  holly:["Border collie","Head of organisation","Counts everyone before bed. If you're missing, she'll come and find you."],
  biscuit:["Golden retriever","Welcome committee","Has made fourteen new friends today. Three of them were sandbags."],
  beansprout:["Ginger cat","Unsupervised experiment","Has knocked the same glass off the same table in six separate locations."],
  nibbles:["Hamster","Round table chairman","Insists the ball is a company vehicle. Has submitted a mileage claim."],
  winston:["Bulldog","Neighbourhood watch","Once barked at his own reflection. Both parties have agreed to move on."],
  puddles:["Duckling","Work experience","Has a little laminated pass. It opens considerably more doors than yours."],
  reginald:["Dachshund","Corridor inspector","Technically occupies two departments whenever he stands in a doorway."],
  gordon:["Tortoise","Express delivery","Is bringing you something. He set off last spring. Please be patient."],
  graham:["Land shark","Swimming instructor","Owns four pairs of shoes. Nobody is entirely sure where he keeps the other three."],
  snail:["Snail","Urgent correspondence","Delivered the evacuation notice this morning. It was dated nine years ago."],
  hand:["Hand","Casual labour","Has excellent handwriting. Refuses to sign anything."],
  gnome:["Garden ornament","Groundskeeper","Moves six inches closer to the pond every night. Claims it's a drainage issue."],
  vac:["Domestic appliance","Evidence removal","The dust compartment contains a key, two feathers and somebody's promotion letter."],
  cloud:["Localised weather","Emotional support","Has been practising a very small rainbow. Please act surprised."],
  duck:["Duck","Apparently unemployed","Receives a salary, a pension and a parking allowance. Does not own a car."],
  egg:["Pending","Under review","There is occasionally a knock from inside. Yesterday something knocked back."],
  brick:["Brick","Senior consultant","Does exactly what Dave does, but has considerably better representation."],
  pixel:["Digital waterfowl","Technical support","Claims to remember the world before it had corners this smooth."],
  pigeon:["Pigeon","Duck","Has been undercover so long that he now finds ordinary pigeons suspicious."],
  ceo:["Duck","Acting director","The briefcase contains a smaller briefcase. Access to that one requires a meeting."]};
const bookDocs=[
  {title:"A Small Improvement",type:"Planning application",text:"Permission is requested to install one ornamental pond, six benches and a modest underground research facility.\n\nThe pond will improve staff morale. The benches will provide somewhere to sit. The purpose of the remaining fourteen floors has been supplied separately.\n\nApproved unanimously.\n\nAttendance: one duck.",hand:"We were told it was a shed."},
  {title:"Reasonable Expenses",type:"Accounts department",text:"Please explain the following invoices before Friday.\n\n12,000 sandbags\n46 automatic defence units\n1 industrial drain plug\n600 loaves, weekly\n1 unusually small executive chair\n\nAll five orders were approved by G-01. Accounts cannot locate an employee of that name.\n\nPlease also explain why the chair has a wet footprint on it.",hand:"There are two footprints now."},
  {title:"A Promising Candidate",type:"Personnel assessment",text:"G-01 has demonstrated excellent problem solving, a working knowledge of the lift and a worrying understanding of procurement.\n\nWhen asked whether he could speak, G-01 replied that he could not.\n\nThe interview was suspended for eleven minutes.\n\nRecommendation: retain for further observation. Do not provide stationery.",hand:"He asked for a copy of this."},
  {title:"Incident Report 0115",type:"Internal investigation",text:"At 01:15 the lower laboratory lost power. All containment doors opened except the sealed basement door.\n\nAt 01:16 the emergency telephone rang.\n\nAt 01:17 G-01 answered it, listened for eight seconds and instructed staff to install the barricade facing the laboratory.\n\nThe telephone had not yet been connected.",hand:"He knew who was calling."},
  {title:"Change of Management",type:"Emergency appointment",text:"Following the temporary absence of all senior management, G-01 has appointed himself Acting Director of Geoffrey Defence Systems.\n\nHis first instructions are to reinforce the barricade, continue monitoring the pond and remove the basement button from the lift.\n\nHis second instruction is that all staff stop asking about the first.",hand:"The lift still stops there."},
  {title:"Nothing to Report",type:"Intercepted field report",text:"BEANS REPORTING IN.\n\nI have visited every site. Each has a drain. Each drain carries the same sound.\n\nThe pond is not connected to the water supply. I watched them empty it on Monday. By Tuesday it was full again.\n\nMy cover remains intact. One duck has asked why I keep eating sandwiches.\n\nRequest permission to come home.",hand:"Permission denied. Bring sandwiches."},
  {title:"The Second Appointment",type:"Restricted nursery record",text:"G-02, known to staff as Puddles, has passed all routine checks.\n\nThe subject recognises G-01, the emergency siren and a photograph of the sealed basement.\n\nWhen shown the photograph, G-02 walked to the pond and sat on the drain plug.\n\nG-01 has requested that the subject be allowed to remain there for as long as necessary.",hand:"Nobody taught him to do that."},
  {title:"The Other Side",type:"Final maintenance log",text:"The drain was inspected from below. There is no pipe. There is a second pond.\n\nOn the far bank we observed a barricade, several defence units and two people preparing for another wave.\n\nOne of them waved at us.\n\nG-01 ordered the hatch sealed and asked that we check the direction of our weapons.\n\nMaintenance has one outstanding question.\n\nWhich side are we defending?",hand:"Why have they got a Geoffrey?"}
];
const bookNotes=["This page used to be longer.","Do not let him borrow your pen.","I distinctly remember signing this.","The pond was smaller yesterday.","Who taught the duck to laminate?","That is not what happened.","Please stop ordering chairs.","Checked twice. Still one too many.","The basement has no windows.","I have been told to stop counting.","If found, return to the other office."];

// ---------- handbook.js ----------
// The Survivor Handbook. Issued by Geoffrey Defence Systems, corrected by somebody else.
// It only reads what the game already counts, so nothing here can change a run.
const bookOrder=[0,1,2,4,3,5,6,7,8,9,10,15,16,17],bookBossOrder=[11,12,13,14],bookPalOrder=Object.keys(bookPals);
const bookSpecial={
  0:'None. There are just a lot of him',1:'Twice as fast as a Walker',2:'Wears a helmet',4:'Wears a helmet',3:'Hits the barricade hard',5:'Gains health every wave',6:'Keeps low',7:'Spits acid at the wall',8:'Explodes',9:'Carries a shield',
  10:'Speeds up those nearby',15:'Throws bricks at you',16:'Wears a helmet and builds walls',17:'Digs under the barricade',11:'Charges and throws cleavers',12:'Calls in Crawlers',13:'Armour, then a rush',14:'Raises the dead'
};
const bookChapters={contents:'Contents',zombies:'Zombies',bosses:'Bosses',pals:'Companions',pond:'Project Pond'};
// ---------- What has been found out ----------
const bookKills=t=>stat('z'+t)+stat('co2.z'+t),bookMet=t=>bookKills(t)>0||stat('seen.'+t)>0;
const bestWave=()=>Math.max(stat('max.wave'),stat('max.co2.wave')),bookPlaces=()=>Object.keys(placeNames()).filter(k=>stat('at.'+k)||stat('sight.'+k)).length;
const palTitle=k=>catalog.pal.find(i=>i.key===k)?.name||palNames[k],palShort=k=>({rock:'Dave',cloud:'Raincloud',egg:'Egg',pixel:'Pixel',ceo:'The boss',nibbles:'Nibbles'})[k]||palNames[k];
const placeNames=()=>Object.fromEntries(catalog.place.map(i=>[i.key,i.name]));
const palKnown=k=>!hush(catalog.pal.find(i=>i.key===k)||catalog.pal[0]);
const bossesMet=()=>bookBossOrder.filter(t=>bookKills(t)>0).length;
const docRules=[
  ['Clear wave 5',bestWave,5],['Spend $25,000 across all runs',()=>stat('spent')+stat('co2.spent'),25000,'$'],['Pet companions 50 times',()=>stat('pets'),50],['Reach a combo of 25',()=>Math.max(stat('max.combo'),stat('max.co2.combo')),25],
  ['Upgrade a Sentry to level 3',()=>stat('max.sentry'),3],['Clear a wave in three different locations',bookPlaces,3],['Clear ten waves with Puddles',()=>stat('with.puddles'),10],
  ['Clear wave 30, beat all four bosses, find the other seven',()=>docRules.slice(0,7).filter(r=>r[1]()>=r[2]).length+bossesMet()+(bestWave()>=30?1:0),12]
];
const lastSteps=()=>[['Clear wave 30',bestWave()>=30],['Beat all four bosses',bossesMet()===4,bossesMet()+' / 4'],['Find the other seven',docRules.slice(0,7).every(r=>r[1]()>=r[2]),docRules.slice(0,7).filter(r=>r[1]()>=r[2]).length+' / 7']];
// Every entry, whether it is open yet, and what is still needed
function bookEntry(id){
  const n=id.slice(1,-1),part=id.at(-1);
  if(id[0]==='z'){const t=+n,boss=t>10&&t<15,goal={f:1,t:boss?1:25,c:boss?5:250}[part],have=part==='f'?+bookMet(t):bookKills(t);return {id,open:have>=goal,have,goal,unit:part==='f'?'Meet one':boss?'Beat '+(goal===1?'it once':'it '+goal+' times'):fmt(goal)+' kills'}}
  if(id[0]==='p'){const have=stat('petted.'+n);return {id,open:have>=10&&palKnown(n),have,goal:10,unit:'Pet '+(n==='rock'?'Dave':n==='ceo'?'Geoffrey':palNames[n].replace(/^The /,'the '))+' 10 times'}}
  const r=docRules[+n],have=r[1]();return {id,open:have>=r[2],have,goal:r[2],unit:r[0],cash:r[3]||''}
}
const bookIds={zombies:bookOrder.flatMap(t=>['f','t','c'].map(p=>'z'+t+p)),bosses:bookBossOrder.flatMap(t=>['f','t','c'].map(p=>'z'+t+p)),pals:bookPalOrder.map(k=>'p'+k+'g'),pond:bookDocs.map((_,i)=>'d'+i+'d')};
const bookAll=Object.values(bookIds).flat(),bookOpenIds=(ids=bookAll)=>ids.filter(id=>bookEntry(id).open);
const isRead=id=>career.book.read.includes(id),bookNew=(ids=bookAll)=>bookOpenIds(ids).filter(id=>!isRead(id));
const bookPct=ids=>Math.floor(100*bookOpenIds(ids).length/ids.length);
function bookName(id){
  const n=id.slice(1,-1);if(id[0]==='z')return kinds[+n].name;if(id[0]==='p')return palTitle(n);return 'Document 0'+(+n+1)
}
// Runs whenever something has been counted. Only what is worth stopping for gets a pop-up.
let bookHad=null,bookSince={wave:0,n:0};
function bookCheck(){
  const have=bookOpenIds();
  if(!bookHad){
    bookHad=new Set(have);if(career.book.on)return;
    syncCareer();career.book.on=true;persist();if(have.length)toast('Survivor Handbook',have.length+(have.length===1?' entry':' entries')+' filled in already','In Records');return
  }
  const first=!bookHad.size,fresh=have.filter(id=>!bookHad.has(id));if(!fresh.length)return;
  if(bookSince.wave!==game.wave)bookSince={wave:game.wave,n:0};bookSince.n+=fresh.length;
  // A save brought over from another device fills in a lot at once
  if(fresh.length>6){fresh.forEach(id=>bookHad.add(id));return toast('Handbook updated',fresh.length+' new entries','In Records')}
  for(const id of fresh){
    bookHad.add(id);if(first&&bookHad.size===1)toast('Survivor Handbook','Your first entry','In Records');
    else if(id.at(-1)!=='f')toast('Handbook updated',bookName(id),{t:'Tactic',c:'Classified',g:'Gossip',d:'Project Pond'}[id.at(-1)])
  }
}
// Kills made in duo have their own total, so solo records stay solo
function bookDuo(kind,d){
  if(kind==='impact'&&d.z){noteMet(d.z.type);}
  if(kind==='blasted'&&d.z){noteMet(d.z.type)}
  if(kind==='boss'&&d.z)noteMet(d.z.type)
}
function noteMet(t){if(!stat('seen.'+t))tracker.add('seen.'+t)}
// A wave cleared with somebody else counts here just the same
function noteWave(g,waves,spent,combo){
  mergeStats(career.stats,{['at.'+placeOf()]:waves,...(spent?{spent}:{}),'max.co2.combo':combo||0,'max.sentry':g.sentry||0});
  const p=career.outfit.pal;if(p&&p!=='none')mergeStats(career.stats,{['with.'+p]:waves});commitLog();tracker.dirty=true
}
// ---------- Turning the pages ----------
let bookLate=false,bookAt='cover',bookPick={zombies:0,bosses:0,pals:0,pond:0},bookGag=0,bookLost=0,bookFresh=[];
function openBook(){syncCareer();bookGag=bookLost=0;setOverlay('book');pageTurn()}
const pageTurn=()=>{fx(2600,700,.09,.16,'noise');fx(1500,2600,.05,.12,'noise',.07)};
function bookGo(ch,i){
  bookGag=bookLost=0;
  if(bookPick[ch]!==undefined){
    const ids=bookIds[ch],per=ids.length/bookCount(ch);
    if(i===undefined){const next=ids.findIndex(id=>bookEntry(id).open&&!isRead(id));if(next>=0)bookPick[ch]=Math.floor(next/per)}else bookPick[ch]=i
  }
  bookAt=ch;pageTurn();renderPanel()
}
const bookCount=ch=>({zombies:14,bosses:4,pals:bookPalOrder.length,pond:8})[ch]||0;
function bookStep(by){
  const n=bookCount(bookAt);if(bookAt==='cover')return by>0&&bookGo('contents');
  const list=Object.keys(bookChapters),at=list.indexOf(bookAt);
  if(n&&bookPick[bookAt]+by>=0&&bookPick[bookAt]+by<n)return bookGo(bookAt,bookPick[bookAt]+by);
  const to=list[at+by];if(!to)return by<0&&bookGo('cover');bookGo(to,bookCount(to)?by>0?0:bookCount(to)-1:undefined)
}
function bookAction(op){
  const [,what,key]=op.split('-');
  if(what==='go')return bookGo(key);if(what==='pick')return bookGo(bookAt,+key);if(what==='step')return bookStep(+key||-1);
  if(what==='pet')return bookPet();
  // Somebody would rather this read differently
  if(what==='species'){if(bookPalOrder[bookPick.pals]==='duck'&&++bookGag===5){fx(1300,900,.06,.1,'noise');renderPanel();setTimeout(()=>{if(overlay==='book'&&bookGag===5){bookGag=6;fx(2200,700,.08,.2,'noise');renderPanel()}},1300)}return}
  if(what==='page'){if(bookAt==='pals'&&!bookLost){if(++bookGag>=5){bookGag=0;bookLost=performance.now();bookLate=Math.random()<.4;pageTurn();renderPanel()}else fx(1800,1200,.04,.05,'noise')}}
}
// ---------- Building a page ----------
const bookRoll=s=>{let h=7;for(const ch of s)h=h*31+ch.charCodeAt(0)>>>0;return h};
function censored(id,lines=2){
  const r=seeded(bookRoll(id));let out='';
  for(let l=0;l<lines;l++){let left=l===lines-1?58:97;out+='<span class="barRow">';while(left>9){const w=Math.min(left,9+r()*22);out+='<i style="width:'+w.toFixed(1)+'%"></i>';left-=w+1.6}out+='</span>'}
  return '<span class="bars">'+out+'</span>'
}
function bookSection(title,id,text,kind=''){
  const e=bookEntry(id),fresh=e.open&&!isRead(id);if(fresh)bookFresh.push(id);
  return '<section class="entry '+kind+(e.open?fresh?' fresh':'':' shut')+'"><h3>'+title+'</h3>'+(e.open?'<p><span>'+text+'</span>'+(fresh?'<em class="unbar"></em>':'')+'</p>':
    '<div class="held">'+censored(id)+'<small>'+(/ kills$/.test(e.unit)?fmt(Math.floor(e.have))+' / '+e.unit:e.unit+(e.goal>1?' · '+fmt(Math.floor(Math.min(e.have,e.goal)))+' / '+fmt(e.goal):''))+'</small></div>')+'</section>'
}
// A correction in the margin, always the same one on the same page
function bookNote(seed,always){const h=bookRoll(seed+'note');if(!always&&/^z/.test(seed)&&seed!=='zombies'){const n=(+seed.slice(1)*3+1)%bookNotes.length;return +seed.slice(1)%3?'':'<span class="margin" style="rotate:-2deg">'+bookNotes[n]+'</span>'}return always||h%5<3?'<span class="margin" style="rotate:'+((h>>4)%5-3)+'deg">'+(always||bookNotes[(h>>7)%bookNotes.length])+'</span>':''}
const pageNo=(n,side)=>'<button class="pageNo '+side+'" data-op="bk-page" tabindex="-1">'+n+'</button>';
const newTag=n=>n?'<b class="newTag">'+(n>1?n+' new':'New')+'</b>':'';
function bookGrid(ch,cells){return '<div class="bookGrid g-'+ch+'">'+cells.map(([art,name,small,state,ids],i)=>'<button class="mug '+state+(bookPick[ch]===i?' on':'')+'" data-op="bk-pick-'+i+'">'+art+'<b>'+name+'</b>'+(small?'<small>'+small+'</small>':'')+(bookNew(ids).length?'<em class="dot"></em>':'')+'</button>').join('')+'</div>'}
function zombieSpread(ch){
  const list=ch==='bosses'?bookBossOrder:bookOrder,t=list[bookPick[ch]],met=bookMet(t),k=kinds[t],boss=ch==='bosses',words=(boss?bookBosses:bookZombies)[t],n=bookKills(t),pace=k.speed<45?'Slow':k.speed<60?'Steady':k.speed<90?'Quick':'Fast';
  const left='<h2>'+bookChapters[ch]+'</h2><p class="lead">'+(boss?'One arrives every fifth wave. Do not let them in.':'Everything we have seen so far. We would rather have seen less.')+'</p>'+
    bookGrid(ch,list.map(t=>['<canvas data-mug="'+t+'"></canvas>',bookMet(t)?kinds[t].name:'Unknown',bookMet(t)?fmt(bookKills(t))+(boss?' beaten':bookKills(t)===1?' kill':' kills'):'Not seen',bookMet(t)?'':'dark',['f','t','c'].map(p=>'z'+t+p)]));
  const right='<div class="subject"><canvas id="bookArt"></canvas><div><h2>'+(met?k.name:'Unknown')+'</h2><i class="nick">'+(met?words[0]:'No photograph available')+'</i><dl><dt>Health</dt><dd>'+(met?fmt(k.hp)+(boss||t===5?', and rising':''):'?')+'</dd><dt>Speed</dt><dd>'+(met?pace:'?')+'</dd><dt>'+(boss?'Beaten':'Killed')+'</dt><dd>'+fmt(n)+'</dd><dt>Special</dt><dd>'+(met?bookSpecial[t]:'?')+'</dd></dl></div>'+
    (boss?'<span class="risk">High risk'+(n>=5?'<svg viewBox="0 0 60 50" aria-hidden="true"><path d="M6 26Q14 32 20 44Q32 18 55 5" fill="none" stroke="#1f3f8f" stroke-width="7" stroke-linecap="round"/></svg>':'')+'</span>':'')+'</div>'+
    bookSection('Field note','z'+t+'f',words[1])+bookSection('Tactic','z'+t+'t',words[2],'tip')+bookSection('Classified','z'+t+'c',words[3],'secret');
  const at=(boss?34:4)+bookPick[ch]*2;return [left+bookNote(ch)+pageNo(at,'l'),right+bookNote('z'+t)+pageNo(at+1,'r')]
}
function palSpread(){
  const k=bookPalOrder[bookPick.pals],[species,job,gossip]=bookPals[k],known=palKnown(k);
  const left='<h2>Companions</h2><p class="lead">Register of animals, objects and weather currently on site.</p>'+
    bookGrid('pals',bookPalOrder.map(key=>['<canvas data-pal="'+key+'"></canvas>',palKnown(key)?palShort(key):'?','',palKnown(key)?'':'dark',['p'+key+'g']]));
  const kind=k==='duck'&&bookGag>=5?bookGag===5?'Management':'<s>Management</s> Duck':species;
  if(bookLost)return [left+pageNo(46,'l'),'<div class="blank"><canvas id="bookLost"></canvas></div>'+pageNo(47,'r')];
  const right='<div class="pal"><button class="petScene" data-op="bk-pet" aria-label="Pet"'+(known?'':' disabled')+'><canvas id="bookArt"></canvas>'+(known?'<span class="fuss">Go on, give them a fuss.</span>':'')+'</button><div><h2>'+(known?palTitle(k):'No record')+'</h2><dl><dt>Species</dt><dd data-op="bk-species">'+(known?kind:'?')+'</dd><dt>Job</dt><dd>'+(known?job:'?')+'</dd><dt>Petted</dt><dd id="petCount">'+fmt(stat('petted.'+k))+'</dd><dt>Bricks stopped</dt><dd>'+fmt(stat('saved.'+k))+'</dd></dl></div></div>'+
    '<div class="taped">'+(known?bookSection('Gossip','p'+k+'g',gossip):'<section class="entry shut"><h3>Gossip</h3><div class="held">'+censored(k,3)+'<small>Somebody here is not on the register</small></div></section>')+'</div><p class="lead fine">Every companion has the same small chance of stopping a brick for you, once a wave.</p>';
  return [left+pageNo(46,'l'),right+bookNote('pals','Page 47 is missing again.')+pageNo(48,'r')]
}
function pondSpread(){
  const i=bookPick.pond,doc=bookDocs[i],id='d'+i+'d',e=bookEntry(id),fresh=e.open&&!isRead(id);if(fresh)bookFresh.push(id);
  const left='<h2>Project Pond</h2><p class="lead">These pages are not part of this handbook. Please hand them in.</p><div class="folders">'+bookDocs.map((d,n)=>{
    const x=bookEntry('d'+n+'d');
    return '<button class="folder'+(x.open?'':' shut')+(n===i?' on':'')+'" data-op="bk-pick-'+n+'"><b>0'+(n+1)+'</b><span>'+(x.open?d.title:censored('t'+n,1))+'<small>'+(x.open?d.type:n===7?lastSteps().filter(s=>s[1]).length+' of 3 things done':x.unit+(x.goal>1?' · '+x.cash+big(Math.floor(Math.min(x.have,x.goal)))+' / '+x.cash+big(x.goal):''))+'</small></span>'+(x.open&&!isRead('d'+n+'d')?'<em class="dot"></em>':'')+'</button>'}).join('')+'</div>';
  let right;
  if(!e.open&&i===7)right='<div class="torn"><i></i><i></i></div><p class="gone">This page has been removed.</p><ul class="lastSteps">'+lastSteps().map(([what,done,n])=>'<li class="'+(done?'done':'')+'"><i></i>'+what+(n&&!done?'<small>'+n+'</small>':'')+'</li>').join('')+'</ul>';
  else if(!e.open)right='<article class="paper shut"><header><canvas data-crest></canvas><span>Geoffrey Defence Systems<small>File 0'+(i+1)+' of 08</small></span></header><h3>'+censored('h'+i,1)+'</h3>'+censored(id,4)+'<br>'+censored(id+'b',3)+'<span class="withheld">Withheld</span><p class="need">'+e.unit+'<br><b>'+e.cash+fmt(Math.floor(Math.min(e.have,e.goal)))+' / '+e.cash+fmt(e.goal)+'</b></p></article>';
  else right='<article class="paper d'+i+(fresh?' fresh':'')+'"><header><canvas data-crest></canvas><span>Geoffrey Defence Systems<small>'+doc.type+' · File 0'+(i+1)+' of 08</small></span></header><h3>'+doc.title+'</h3>'+doc.text.split('\n\n').map(p=>'<p>'+p.replace(/\n/g,'<br>').replace(/G-0\d/g,'<span class="keep">$&</span>')+'</p>').join('')+'<span class="hand">'+doc.hand+'</span><span class="filed">'+['Approved','Unpaid','Retain','Investigate','Effective now','Received','Restricted','Sealed'][i]+'</span>'+(fresh?'<em class="unbar"></em>':'')+'</article>';
  return [left+bookNote('pondleft')+pageNo(60+i*2,'l'),right+pageNo(61+i*2,'r')]
}
// Stamps for finishing something. They are only for show.
const bookStamps=[
  ['Field Researcher','Meet every zombie',()=>bookOrder.every(bookMet)],['Know Your Enemy','Open every zombie tactic',()=>bookOrder.every(t=>bookKills(t)>=25)],['Unsupervised','Finish every boss page',()=>bookBossOrder.every(t=>bookKills(t)>=5)],
  ['Professional Petter','Open all the gossip',()=>bookPct(bookIds.pals)===100],['Clearance Level 8','Find all eight documents',()=>bookPct(bookIds.pond)===100],['Complete','Fill in the whole handbook',()=>bookPct(bookAll)===100]
];
function contentsSpread(){
  const row=(ch,n)=>'<button class="chapter" data-op="bk-go-'+ch+'"><canvas data-chapter="'+ch+'"></canvas><span>'+bookChapters[ch]+'</span><i></i><b>'+bookPct(bookIds[ch])+'%</b>'+newTag(bookNew(bookIds[ch]).length)+'</button>';
  const left='<h2>Contents</h2>'+['zombies','bosses','pals','pond'].map(row).join('')+'<div class="chapter off"><span>Weapons</span><i></i><b>At the printers</b></div><div class="chapter off"><span>Locations</span><i></i><b>The map has gone <s>missing</s><u>swimming</u></b></div>';
  const pct=bookPct(bookAll),right='<h2>Your progress</h2><p class="lead">Issued to <b class="hand">'+(career.name||birthName(career.outfit))+'</b></p><div class="whole"><i style="width:'+pct+'%"></i><b>'+pct+'%</b></div><p class="lead">'+bookOpenIds().length+' of '+bookAll.length+' entries. Pages fill themselves in as you play, on your own or in Duo.</p><div class="stamps">'+bookStamps.map(([n,how,done])=>'<div class="stamp'+(done()?' got':'')+'"><b>'+n+'</b><small>'+how+'</small></div>').join('')+'</div>';
  return [left+bookNote('contents1')+pageNo(2,'l'),right+pageNo(3,'r')]
}
function coverHTML(){
  const all=bookPct(bookIds.pond)===100,done=bookPct(bookAll)===100;
  return '<button class="cover'+(done?' gilt':'')+'" data-op="bk-go-contents"><svg class="worn" viewBox="0 0 560 710" preserveAspectRatio="none" aria-hidden="true"><g fill="#c8b98a"><path d="M560 0V46L551 34 549 17 536 11 522 0ZM560 710V655L552 668 551 684 538 692 527 710ZM22 710V694L32 698 41 706 45 710ZM22 0H50L38 6 29 7 22 16Z"/></g><g fill="none" stroke="#a8b07a" stroke-linecap="round"><path d="M437 96L502 134M452 92L487 113M60 430L96 402M66 446L82 433M330 640L402 622" stroke-width="3" opacity=".5"/><path d="M470 300L531 262M476 312L506 294M118 70L146 58M250 672L268 664" stroke-width="2" opacity=".45"/><path d="M549 180V268M548 420V466" stroke-width="5" opacity=".55"/></g><g fill="#3f3217" opacity=".7"><path transform="translate(452 470) rotate(-68) scale(2.5)" d="M-12 -2Q-3 -3 9 -14Q14 -13 12 -7Q21 -3 19 0Q21 3 12 7Q14 13 9 14Q-3 3 -12 2Z"/><path transform="translate(492 392) rotate(-62) scale(2.5)" d="M-12 -2Q-3 -3 9 -14Q14 -13 12 -7Q21 -3 19 0Q21 3 12 7Q14 13 9 14Q-3 3 -12 2Z" opacity=".5"/><circle cx="470" cy="448" r="4"/><circle cx="431" cy="500" r="3"/><circle cx="508" cy="430" r="3"/></g></svg><span class="stitch"></span><span class="issued">Issued to<b>'+(career.name||birthName(career.outfit))+'</b></span><h1 id="panelTitle">Survivor<br>Handbook</h1><canvas id="bookCrest"></canvas><span class="press">Geoffrey Defence Systems'+(all?'<i class="hand">I tried to tell you sooner. – B.</i>':'')+'</span><span class="official">Official<i class="hand">mostly correct</i></span><span class="ring"></span></button>'
}
function bookHTML(){
  bookFresh=[];if(bookAt==='cover')return coverHTML()+closeButton;
  const [l,r]=bookAt==='contents'?contentsSpread():bookAt==='pals'?palSpread():bookAt==='pond'?pondSpread():zombieSpread(bookAt),n=bookCount(bookAt);
  return '<div class="binding"><div class="leaf left">'+l+'</div><div class="leaf right '+bookAt+'">'+r+'</div></div><div class="bookTabs">'+Object.entries(bookChapters).map(([ch,name])=>'<button class="t-'+ch+(bookAt===ch?' on':'')+'" data-op="bk-go-'+ch+'">'+name+(bookIds[ch]&&bookNew(bookIds[ch]).length?'<em class="dot"></em>':'')+'</button>').join('')+'</div>'+
    '<button class="turn back" data-op="bk-step--1" aria-label="Page back">‹</button><button class="turn on" data-op="bk-step-1" aria-label="Next page"'+(bookAt==='pond'&&bookPick.pond===7?' disabled':'')+'>›</button><h1 id="panelTitle" class="sr">Survivor Handbook</h1>'+closeButton
}
// ---------- Pictures ----------
const bookModels={};
function bookZombie(type,x,y,s,phase){
  const z=bookModels[type]||=Object.assign(game.makeZombie(3,type,0),{look:type%4,gone:true});z.x=x;z.phase=phase;z.hp=z.hpMax;
  if(type===6)z.crawl=true;oval(x,y,34*s*z.k.size,8*s*z.k.size,'#1b243630');
  // Drawn for the page, so no beach shorts whatever the location
  const o=game.outfit;game.outfit={...o,place:'graveyard'};try{zombie(Object.create(game,{scale:{value:s},time:{value:phase/3},mode:{value:'fight'},foot:{value:()=>y}}),z)}finally{game.outfit=o}
}
// Laid behind what is already drawn, so the top layer goes down first
function graphPaper(w,h){for(let x=0;x<=w;x+=20)seg(x,0,x,h,x%100?'#5d8fbf22':'#5d8fbf55',1);for(let y=h-24;y>=0;y-=20)seg(0,y,w,y,(h-24-y)%100?'#5d8fbf22':'#5d8fbf55',1);seg(0,h-24,w,h-24,'#5d7f9f',2);rect(0,0,w,h,'#f7f0dc')}
function crest(x,y,s,ink='#f3e9cf',field='#4b5a35'){
  local(x,y,s,0,()=>{path('M-46 -50Q0 -66 46 -50V6Q42 44 0 62Q-42 44 -46 6Z',field,ink,5);path('M-36 -41Q0 -53 36 -41V4Q32 35 0 50Q-32 35 -36 4Z',null,ink,2);
    path('M-24 18Q-30 -4 -9 -6Q-16 -34 6 -36Q24 -35 22 -18L36 -13L21 -7Q20 0 14 4Q28 6 26 16Q14 32 -6 30Q-20 28 -24 18Z',ink,null);dot(10,-22,3,field)})
}
// Somebody not met yet is only an outline
function shade(w,h){c.save();c.globalCompositeOperation='source-in';rect(0,0,w,h,'#39455c');c.restore()}
function backing(w,h,paint){c.save();c.globalCompositeOperation='destination-over';paint();c.restore()}
function paintBook(){
  for(const el of panel.querySelectorAll('[data-mug]')){const t=+el.dataset.mug,b=t>10&&t<15,p=c,w=b?200:112,h=b?168:82;c=setup(el,w,h,2);const far=!bookMet(t);t===6?bookZombie(6,62,66,.8,1):far?bookZombie(t,b?100:56,b?162:78,b?.56:t===5?.42:.56,1):bookZombie(t,b?104:58,b?t===13?182:176:t===5?142:114,b?.7:t===5?.92:.96,1);if(far)shade(w,h);backing(w,h,()=>rect(0,0,w,h,bookMet(t)?'#dfe6df':'#cfc7ac'));c=p}
  for(const el of panel.querySelectorAll('[data-pal]')){const k=el.dataset.pal,p=c;c=setup(el,92,64,2);palSprite(k,46,58,({holly:.76,cloud:.52,graham:.82,reginald:.72,gordon:.84,saffron:.86,beansprout:.86,gnome:.82,cone:.95})[k]||.98);if(!palKnown(k))shade(92,64);backing(92,64,()=>rect(0,0,92,64,palKnown(k)?'#e4ead9':'#cfc7ac'));c=p}
  for(const el of panel.querySelectorAll('[data-chapter]')){const p=c,k=el.dataset.chapter;c=setup(el,74,58,2);rect(0,0,74,58,'#dfe6df');if(k==='zombies')bookZombie(0,42,88,.92,1);if(k==='bosses')bookZombie(11,38,72,.36,1);if(k==='pals')palSprite(career.outfit.pal!=='none'&&palArt[career.outfit.pal]?career.outfit.pal:'holly',36,54,.72);if(k==='pond'){oval(37,34,28,12,'#5fa9c4','#1b2436',2.4);palSprite('duck',38,40,.6)}c=p}
  for(const el of panel.querySelectorAll('[data-crest]')){const p=c;c=setup(el,54,62,2);crest(27,29,.47,'#23405f','#eef2f0');c=p}
  const badge=$('bookCrest');if(badge){const p=c;c=setup(badge,230,230,2);crest(115,108,1.5,'#f3e6bd','#3d4a2b');c=p}
  drawBookArt(0);
  // Seen now, so the marker goes the next time this is drawn
  if(bookFresh.length){syncCareer();for(const id of bookFresh)if(!isRead(id))career.book.read.push(id);persist()}
}
const bookPal={x:0,y:0,step:0,face:1,kind:''};let bookClock=0;
function drawBookArt(dt){
  bookClock+=dt;const el=$('bookArt'),still=calm.matches;
  if(el&&(bookAt==='zombies'||bookAt==='bosses')){
    const boss=bookAt==='bosses',t=(boss?bookBossOrder:bookOrder)[bookPick[bookAt]],p=c,w=250,h=250;c=setup(el,w,h,2);bookZombie(t,t===6?110:130,h-24,boss?.8:t===5?1.28:1.72,still||!bookMet(t)?1:bookClock*3.2);if(!bookMet(t))shade(w,h);backing(w,h,()=>graphPaper(w,h));c=p
  }else if(el&&bookAt==='pals'){
    const k=bookPalOrder[bookPick.pals],p=c,w=480,h=236;if(bookPal.kind!==k)Object.assign(bookPal,{kind:k,say:null,hearts:null,joy:0});tickPet(bookPal,dt);
    c=setup(el,w,h,2);if(palKnown(k))meadow(w,h,560,250,290);bookPal.x=w/2;bookPal.y=h-38;drawPet({time:still?0:bookClock},bookPal,({holly:1.45,cloud:1.15,reginald:1.5,graham:1.6,gordon:1.65,saffron:1.6,beansprout:1.6,gnome:1.5})[k]||1.8,still||!palKnown(k)?0:bookClock);if(!palKnown(k)){shade(w,h);backing(w,h,()=>graphPaper(w,h))}c=p
  }
  const lost=$('bookLost');
  if(lost){
    // Nothing here. Then something was.
    const p=c,w=480,h=560,t=(performance.now()-bookLost)/1000-3;c=setup(lost,w,h,1.5);
    for(let i=0;i<11&&t>i*.42;i++){const k=i/10,x=45+k*380,y=h*.72-Math.sin(k*2.6)*190,a=-.62+k*1.35;local(x-(i%2?17:-17)*Math.sin(a),y+(i%2?17:-17)*Math.cos(a),1.5,a,()=>{path('M-12 -2Q-3 -3 9 -14Q14 -13 12 -7Q21 -3 19 0Q21 3 12 7Q14 13 9 14Q-3 3 -12 2Z','#6f86a070',null)});if(i===Math.floor(t/.42)&&once('foot'+i,2e3))fx(900,500,.05,.05,'noise')}
    if(bookLate&&t>9)local(250,430,1.9,-1.5,()=>{path('M-12 -2Q-3 -3 9 -14Q14 -13 12 -7Q21 -3 19 0Q21 3 12 7Q14 13 9 14Q-3 3 -12 2Z','#3f6f98b0',null);dot(16,-20,2,'#3f6f9880');dot(24,9,1.6,'#3f6f9880');if(t<9.3&&once('late',2e3)){fx(300,140,.14,.22,'sine');fx(1500,500,.05,.12,'noise')}})
    c=p
  }
}
function bookPet(){
  const k=bookPal.kind;if(!petWays[k]||performance.now()-pettedAt<450)return;pettedAt=performance.now();audioInit();
  const had=bookEntry('p'+k+'g').open;countPet(k);showPetted(bookPal,k,petLine(k,Math.random()<.09),k!=='rock'&&k!=='brick');petNoise[petWays[k][1]]();
  if(!had&&bookEntry('p'+k+'g').open){keepLog();return renderPanel()}
  const e=bookEntry('p'+k+'g'),n=$('petCount');if(n){n.textContent=fmt(stat('petted.'+k));n.classList.remove('bump');void n.offsetWidth;n.classList.add('bump')}const s=panel.querySelector('.taped small');if(s&&!e.open)s.textContent=e.unit+' · '+Math.min(9,e.have)+' / 10'
}
const bookBadge=()=>{const n=bookNew().length;return n?'<span class="dotCount">'+n+' new</span>':''};

// ---------- music.js ----------
// The soundtrack. Written for this game and played by the browser note by note, so there is
// no recording, nothing to download and nobody else's tune in it.
const music=(()=>{
  // Notes are steps above A2 (110 Hz). Each tune is four bars of sixteen steps, in A minor with a raised 7th for the horror.
  const hz=n=>110*2**(n/12);
  const tunes={
    menu:{bpm:84,chords:[[0,3,7],[-4,0,3],[-7,-4,0],[-1,2,5]],
      bass:'0.......0...0...',lead:['12..15..19...15.','20..19..15......','17..15..12...8..','11..14..17..14..'],drums:'h...s...h...s.h.',swing:.1,soft:true},
    fight:{bpm:126,chords:[[0,3,7],[0,3,7],[-4,0,3],[-1,2,7]],
      bass:'0.0.0.0.0.0.0.3.',lead:['12....15..12..19','......18..15..12','8.....12..15..20','19....17..14..11'],drums:'k.h.s.h.k.k.s.hh'},
    boss:{bpm:148,chords:[[0,3,6],[1,4,7],[0,3,6],[-1,2,5]],
      bass:'00.00.00.00.0.1.',lead:['12.13.12..18....','13.16.19..13....','12.15.18.21.18..','17.14.11.8..11..'],drums:'k.hks.h.k.hks.ss'}
  };
  // A lead line is written with its notes in place and dots for rests. Two digits take two steps.
  const spell=text=>{const out=Array(16).fill(null);for(let i=0;i<16;i++)if(/\d/.test(text[i])){const two=/\d/.test(text[i+1]||'');out[i]=Number(two?text[i]+text[i+1]:text[i]);if(two)i++}return out};
  for(const t of Object.values(tunes))t.lead=t.lead.map(spell);
  let gain=null,now='',step=0,at=0,level=0,wanted=0;
  function tone(freq,t,length,loud,type='triangle',bright=0,to=freq){
    const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(to!==freq)o.frequency.exponentialRampToValueAtTime(to,t+length);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(loud,t+Math.min(.02,length*.2));g.gain.exponentialRampToValueAtTime(.0001,t+length);
    if(bright){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=bright;o.connect(f);f.connect(g)}else o.connect(g);
    g.connect(gain);o.start(t);o.stop(t+length+.02)
  }
  // Long notes under everything else: they swell in and fade out instead of being struck.
  function pad(freq,t,length,loud,bright){
    const o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(freq,t);f.type='lowpass';f.frequency.value=bright;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(loud,t+length*.22);g.gain.linearRampToValueAtTime(loud*.75,t+length*.8);g.gain.linearRampToValueAtTime(0,t+length*1.08);
    o.connect(f);f.connect(g);g.connect(gain);o.start(t);o.stop(t+length*1.1)
  }
  function hiss(t,length,loud,type,freq){
    const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type=type;f.frequency.value=freq;
    g.gain.setValueAtTime(loud,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);s.connect(f);f.connect(g);g.connect(gain);s.start(t,Math.random()*.2);s.stop(t+length+.01)
  }
  // Everything that sounds on one sixteenth note
  function play(tune,n,t,rest){
    const bar=Math.floor(n/16)%4,s=n%16,beat=60/tune.bpm/4,chord=tune.chords[bar],round=Math.floor(n/64)%4;
    if(s===0)for(const c of chord){pad(hz(c+12),t,beat*16,tune.soft?.05:.034,tune.soft?560:640);pad(hz(c+12)*1.006,t,beat*16,tune.soft?.045:.03,tune.soft?560:640)}
    const b=tune.bass[s],root=chord[0]<-1?chord[0]+12:chord[0];
    if(b!=='.'){const n=root-12+Number(b),long=beat*(tune.soft?5:1.8);tone(hz(n),t,long,.24);tone(hz(n+12),t,long*.8,.055)}
    // The melody sits out one round in four, and between waves.
    const l=tune.lead[bar][s];
    if(l!==null&&!rest&&(tune.soft||round!==2)){
      if(tune.soft)tone(hz(l+12),t,beat*5,.075,'sine');else tone(hz(l+(round===3?24:12)),t,beat*2.4,.05,'square',1900);
      tone(hz(l+(tune.soft?24:12)),t+beat*3,beat*2,.018,'sine')
    }
    if(!tune.soft&&!rest&&s%2===0)tone(hz(chord[(s/2)%3]+24),t,beat*1.2,.022,'triangle');
    const d=tune.drums[s];if(rest&&d!=='h')return;
    if(d==='k')tone(135,t,.17,.36,'sine',0,42);
    if(d==='s'){hiss(t,.13,tune.soft?.04:.13,'bandpass',1900);if(!tune.soft)tone(190,t,.09,.1,'triangle',0,120)}
    if(d==='h')hiss(t,.035,tune.soft?.022:.045,'highpass',7200)
  }
  // Silence before it starts, and after it ends
  const pick=()=>ending||game.fin&&(!game.fin.stage||game.fin.stage>4)?'':home||overlay==='menu'?'menu':game.mode==='fight'&&game.bossWave(game.wave)?'boss':'fight';
  return {
    tunes,play,use(context,out){ac=context;gain=out},
    // Called every frame. Notes are booked a moment ahead so a slow frame never trips the beat.
    tick(){
      if(!ac||muted||!loud('music')||ac.state!=='running'){if(gain&&level){gain.gain.setTargetAtTime(0,ac.currentTime,.08);level=0}now='';return}
      if(!gain){gain=ac.createGain();gain.gain.value=0;gain.connect(master)}
      const name=pick(),t=ac.currentTime;if(!name){if(level){gain.gain.setTargetAtTime(0,t,.12);level=0}now='';return}
      // Quieter while something is open on top of the fight
      wanted=loud('music')*(name==='menu'?2.2:overlay&&overlay!=='clear'&&overlay!=='reward'?.55:1.1);
      if(Math.abs(wanted-level)>.001){gain.gain.setTargetAtTime(wanted,t,.25);level=wanted}
      if(name!==now){now=name;step=0;at=t+.12}
      if(at<t-.3)at=t+.05;
      const tune=tunes[name],beat=60/tune.bpm/4;
      while(at<t+.22){play(tune,step,at+(step%2&&tune.swing?beat*tune.swing:0),game.mode!=='fight'&&!tune.soft);step++;at+=beat}
    },
    rest(){if(gain){gain.gain.setTargetAtTime(0,ac.currentTime,.05);level=0}now=''}
  }
})();

// ---------- coop.js ----------
// Two players, one barricade. The host's browser runs the real game. The guest moves and shoots at once on their own
// screen, tells the host, and draws what the host sends back.
// Goes up whenever what the two sides say to each other changes
// Where the two sides meet. The test page is served from the same place. The website is not.
const coHere=location.hostname.endsWith('.workers.dev')||location.port==='8799',coBase=coHere?location.origin:'https://corpse-control-coop.andrewjamesh11.workers.dev';
const coVersion=12,coStale='You two have different versions of the game. Both of you: refresh the page, then try again.';
const coTones=['#4fc3ff','#ffa63d'],coShare=[1,.57,.42,.34],coCrowd=[1,1.8,2.5,3.2],coPace=[1,1.75,2.4,3],coBoss=[1,2.1,3,3.9],coTeam=new Set(['slow','wall']),coRate=1/15;
// Everything that belongs to one player rather than to the run
const seatKeys=['player','aim','gun','arsenal','ammo','bloom','settleDelay','hand','lastHand','cool','reload','kick','heat','combo','gift','held','best','chargeStep','chargeReady','charged','mending','mendTime','daze','safeAt','spins','spunUntil','heading','edge','laneAt','laneFor','laneMost','away','permanent','paint','buff','outfit','speed','repairFactor','cash','earnings','waveMoney','kit','offer','rerolls','useCool','perkCash','interest','spent','headkills','missed','lostCash','trod','active','shots','fired','saved','prime','dry','petUsed','had'];
// Plays back what the other side sent, a moment late and at an even pace. The moment grows on a patchy connection.
// Every report carries the sender's own time, so it does not matter that some arrive in clumps.
class Playback{
  constructor(){this.list=[];this.slack=20;this.t=undefined;this.off=undefined}
  push(c,v){
    const l=this.list,now=performance.now();if(!Number.isFinite(c)||l.length&&c<=l.at(-1).c)return;
    const d=now-c;if(this.off===undefined||Math.abs(d-this.off)>3000){l.length=0;this.off=d;this.t=undefined}
    this.off=Math.min(this.off+.03,d);const late=d-this.off;this.slack=late>this.slack?late:this.slack*.985+late*.015;
    l.push({c,v});if(l.length>40)l.shift()
  }
  // The time being shown now, by the sender's clock
  at(now=performance.now()){
    if(this.off===undefined)return 0;const goal=now-this.off-clamp(this.slack+76,85,300),gone=now-(this.was??now);this.was=now;
    if(this.t===undefined||Math.abs(goal-this.t)>500)return this.t=goal;
    return this.t+=gone*(1+clamp((goal-this.t-gone)/250,-.2,.2))
  }
  sample(){
    const t=this.at(),l=this.list;if(!l.length)return null;while(l.length>2&&l[1].c<=t)l.shift();
    const a=l[0],b=l[1]||a;return [a.v,b.v,b===a?1:clamp((t-a.c)/(b.c-a.c),0,1)]
  }
}
const blend=(a,b,k)=>a+(b-a)*k;
class Duo extends Run{
  sweep(){} // Buying everything only counts on your own
  constructor(out,players=2){
    super((k,d)=>this.out(k,d,this.cur||0));
    this.out=out;this.cur=0;this.size(1440,810);
    this.planned={events:new Map(),visits:new Set()};this.bears=9;this.seen=this.nana=1;
    this.seats=Array.from({length:players},(_,i)=>{
      const r=new Run(()=>{});r.size(1440,810);r.kit={};r.applyProfile({unlocks:[],outfit:plainLook(starters[i][1]),paint:[]});
      r.player.x=this.W*(i?.15:.21);r.player.y=this.foot(i?4:2);const s={mate:true,seat:i,bucket:0,wish:{}};for(const k of seatKeys)s[k]=r[k];return s
    });
    for(const k of seatKeys)this[k]=this.seats[0][k];
    this.board=this.seats.map(newScore)
  }
  // Looks can change between waves. Perks are fixed once the run has begun.
  dress(i,w){
    this.as(i,()=>{
      const s=this.seats[i],perks=s.perked&&(this.done||this.mode==='fight'||this.continues)?this.permanent:w.perks||[];s.perked=true;
      this.applyProfile({unlocks:perks,outfit:{...w.outfit,bags:career.outfit.bags},paint:w.paint||[]})
    })
  }
  everyone(fn){for(let i=0;i<this.seats.length;i++)this.as(i,()=>fn(i))}
  others(fn){const me=this.cur;for(let i=0;i<this.seats.length;i++)if(i!==me)this.as(i,()=>fn(i))}
  // Counts for the table at the end
  mark(kind,d,seat){
    const s=this.board?.[seat];if(!s)return;
    this.note(kind,d,s.log||={});
    if(kind==='shot')s.shots++;
    if(kind==='impact'){
      if(d.first)s.hits++;if(d.firstHead)s.heads++;
      const n=Math.max(0,Math.min(d.dmg||0,(d.z?.hpMax||0)*1.2));s.dmg+=n;if(d.z?.k.boss)s.boss+=n;if(d.z)(d.z.by||={})[seat]=(d.z.by[seat]||0)+n
    }
    if(kind==='kill'){
      if(d.by==='sentry'){for(const b of this.board)b.sentry++;return}
      s.kills++;if(d.z.x<this.line)s.saves++;
      for(const [i,n] of Object.entries(d.z.by||{}))if(+i!==seat&&n>=d.z.hpMax*.2&&this.board[i])this.board[i].assists++
    }
    if(kind==='mend'&&d.add){s.fixed+=d.add;s.spent+=d.cost;s.team+=d.cost}
    if(kind==='buy'){s.spent+=d.cost;if(['wall','repair','sentry'].includes(d.what))s.team+=d.cost;if(d.key==='button')s.ducks++}
  }
  // The same things a solo run counts, kept apart for each player. Your friend's shots are your friend's.
  // Bosses are the exception: both of you get them, whoever lands the last hit.
  note(kind,d,log){
    const add=(k,n=1)=>{if(n>0)log[k]=(log[k]||0)+n},gun=(k)=>{add(k);if(d.id>=0)add('g'+d.id+'.'+k)};
    if(kind==='shot'){add('shots');add('g'+d.g.id+'.shots')}
    if(kind==='impact'){if(d.first&&!d.past)gun('hits');if(d.firstHead)gun('heads');else if(d.first){if(d.zone==='legs')add('legs');else if(!d.head)add('body')}}
    if(kind==='splash'&&d.shot||kind==='graze')gun('hits');
    if(kind==='loading')add('reloads');
    if(kind==='mend'&&!d.broke&&d.done)add('buy.repair');
    if(kind==='buy'&&d.what==='mod')add('mods');
    if(kind!=='kill')return;
    const boss=d.z.k.boss;if(boss)for(const b of this.board){b.log||={};for(const k of ['bosses','z'+d.z.type])b.log[k]=(b.log[k]||0)+1}
    if(d.by==='sentry')return;
    gun('kills');if(!boss)add('z'+d.z.type);if(d.head)gun('headkills');add('cash',Math.round((d.cash||0)-(this.cut||0)));
    if(d.through)add('pierced');if(d.by==='item')add('itemkills');else if(d.by==='bloater')add('blastkills');
    if(d.last)add('lastkill');if(d.z.x<this.line)add('inside')
  }
  // Where a teammate's gun is in the picture right now. Their figure is drawn a moment late, so shots have to start from there.
  shown(i,hand){return this.as(i,()=>{const b=this.barrel(hand);return {x:b.mx,y:b.my}})}
  scores(){return this.board.map((s,i)=>{const o=i===this.cur?this:this.seats[i];return {...s,log:{...s.log},dmg:Math.round(s.dmg),boss:Math.round(s.boss),earned:Math.round(o.earnings),combo:o.best}})}
  // Put one player's things on the table, and take them off again
  use(i){if(i===this.cur)return;const a=this.seats[this.cur],b=this.seats[i];for(const k of seatKeys){a[k]=this[k];this[k]=b[k]}this.cur=i}
  as(i,fn){const was=this.cur;this.use(i);try{return fn()}finally{this.use(was)}}
  // The steadiest nerves on the team decide for everyone
  get nerve(){let n=perkAt(this.permanent,'panic');this.others(()=>{n=Math.max(n,perkAt(this.permanent,'panic'))});return n}
  get mates(){return this.seats?.filter((s,i)=>i!==this.cur)||[]}
  get room(){return Math.round(super.room*(1+.4*(this.seats.length-1)))}
  count(w){return w>30?this.dealt(w)[0].length:Math.round(super.count(w)*coCrowd[this.seats.length-1])}
  // The usual wave, with more of the same kinds mixed in
  dealt(w){
    const [list,rnd]=super.dealt(w),n=this.seats.length,extra=Math.round(list.length*(coCrowd[n-1]-1)),spare=super.dealt(w)[0].filter(p=>!kinds[p.type].boss&&!p.gold);
    for(let i=0;i<extra&&spare.length;i++)list.splice(Math.min(list.length,2+Math.floor(Math.random()*(list.length-1))),0,{...spare[i%spare.length]});
    return [list.map((p,i)=>({...p,delay:i<2?p.delay:p.delay/coPace[n-1]})),rnd]
  }
  makeZombie(lane,type,x){
    const z=super.makeZombie(lane,type,x);z.id=this.ids=(this.ids||0)+1;
    if(z.k.boss&&this.seats)for(const k of ['hp','hpMax','armour','armourMax'])if(z[k])z[k]=Math.round(z[k]*coBoss[this.seats.length-1]);
    return z
  }
  start(){
    if(this.mode!=='ready'&&this.mode!=='clear')return;
    this.stall=null;this.use(0);this.everyone(()=>{this.offer=null});super.start();this.keep=this.snapshot();
    for(let i=1;i<this.seats.length;i++)this.as(i,()=>{
      this.reload=this.cool=this.bloom=this.settleDelay=this.kick=this.hand=this.heat=this.daze=this.waveMoney=this.lostCash=this.useCool=this.saved=0;this.mending=this.prime=-1;this.dry=this.petUsed=false;
      for(const g of this.arsenal)if(this.ammo[g.id]!==undefined)this.ammo[g.id]=g.mag
    })
  }
  // Everything as it stood when the wave began, so losing a rich wave on purpose earns nothing
  snapshot(){
    const team={nukeAt:this.nukeAt||0,tier:this.tier,sentry:this.sentry,sentryMode:this.sentryMode,score:this.score,kills:this.kills,bosses:this.bosses,contract:this.contract,fate:this.fate},seats=[];
    this.everyone(()=>seats.push(structuredClone({cash:this.cash,earnings:this.earnings,spent:this.spent,combo:this.combo,gift:this.gift,held:this.held||0,best:this.best,headkills:this.headkills,chargeStep:this.chargeStep,chargeReady:this.chargeReady,charged:this.charged,kit:this.kit,active:this.active,rerolls:this.rerolls,gun:this.gun.id,guns:this.arsenal.filter(g=>this.ammo[g.id]!==undefined).map(g=>[g.id,[...g.mods]])})));
    return {team,seats,board:structuredClone(this.board),wall:[...this.wall]}
  }
  // A run that was put away between two waves
  bringBack(s){
    this.rewind(s.k);this.wall=s.k.wall.map(h=>clamp(Math.round(h)||0,0,this.wallMax));this.done=this.wave=s.done;this.total=this.count(s.done+1);this.continues=s.again;this.mode='clear';this.enemies=[];this.finAt=[2,3].includes(s.fin)&&s.done===finaleWave-1?s.fin:1;this.everyone(i=>{this.offer=s.offers[i]})
  }
  rewind(k){
    Object.assign(this,k.team);this.board=structuredClone(k.board);
    this.everyone(i=>{
      const {gun,guns:owned,...rest}=structuredClone(k.seats[i]);Object.assign(this,rest);
      this.ammo=[];this.arsenal=this.arsenal.map(g=>this.configure(g.id,owned.find(o=>o[0]===g.id)?.[1]||[]));
      for(const [id] of owned)this.ammo[id]=this.arsenal[id].mag;this.gun=this.arsenal[gun];this.offer=null
    });
    this.wall.fill(this.wallMax)
  }
  revive(){const ok=super.revive();if(ok){if(this.keep)this.rewind(this.keep);this.everyone(()=>{this.reload=0})}return ok}
  step(dt,input){
    this.time+=dt;if(this.mode!=='fight'){for(const z of this.enemies)if(this.mode==='ready')z.phase+=dt*1.35;return}
    this.clock+=dt;this.use(0);this.act(dt,input);
    for(let i=1;i<this.seats.length;i++)this.as(i,()=>{
      const s=this.seats[i],w=s.wish;s.bucket=Math.min(3,s.bucket+dt*this.gun.rate*1.12*(this.active.rate?1.5:1)*(this.gun.hot?1+this.gun.hot*Math.min(10,this.combo):1));
      this.useCool=Math.max(0,this.useCool-dt);if(this.daze){this.daze=Math.max(0,this.daze-dt);if(!this.daze)this.safeAt=this.time+1.2}
      this.kick=Math.max(0,this.kick-dt);this.cool=0;
      if(this.reload&&!(this.reload=Math.max(0,this.reload-dt)))this.filled();
      const now=s.play?.sample();if(now){const [a,b,k]=now,p=this.player;p.x=blend(a.x,b.x,k);p.y=blend(a.y,b.y,k);p.walk=blend(a.walk,b.walk,k);p.step+=p.walk*dt*11;this.aim={x:blend(a.aim.x,b.aim.x,k),y:blend(a.aim.y,b.aim.y,k)}}
      w.mend&&!this.daze?this.mend(dt):(this.mending=-1,this.mendTime=0)
    });
    this.world(dt);
    const p=this.past||=[];if(p.length&&p[0].t>this.clock)p.length=0;p.push({t:this.clock,z:new Map(this.enemies.map(z=>[z,[z.x,z.phase]]))});if(p.length>42)p.shift()
  }
  fire(){let n=this.bullets.length;super.fire();for(;n<this.bullets.length;n++)Object.assign(this.bullets[n],{seat:this.cur,late:this.cur?this.seats[this.cur].late||0:0})}
  // The guest aims at a picture that is slightly old, so their bullets meet the zombies where that picture had them
  meet(z,b,dx,dy){
    if(!b.late||!this.past?.length)return super.meet(z,b,dx,dy);
    const when=this.clock-b.late;let old;for(const p of this.past)if(p.t<=when)old=p;else break;
    const was=(old||this.past[0]).z.get(z);if(!was)return super.meet(z,b,dx,dy);
    // Heads bob as they walk, so the step matters as much as the place
    const now=[z.x,z.phase];[z.x,z.phase]=was;try{return super.meet(z,b,dx,dy)}finally{[z.x,z.phase]=now}
  }
  world(dt){
    this.others(()=>{
      for(const k of Object.keys(this.active))if((this.active[k]-=dt)<=0){delete this.active[k];this.emit('faded',{key:k})}
    });
    super.world(dt);
    if(this.mode==='clear')this.others(()=>{
      this.offer=this.bossWave(this.wave)?rollOffer(this,Math.random):null;this.daze=this.reload=this.kick=0;
      const rate=perkAt(this.permanent,'piggy');this.interest=rate?Math.min(Math.floor(this.cash*rate),this.wave*10*perkLevel(this.permanent,'piggy')):0;this.cash+=this.interest
    })
  }
  // Coins go to whoever walks over them. What a brick knocked out of a pocket goes back in that pocket.
  field(dt){
    const S=this.scale,theirs=this.coins.filter(o=>o.mine&&o.seat!==this.cur);this.coins=this.coins.filter(o=>!theirs.includes(o));
    for(const o of theirs){o.t=Math.min(1,o.t+dt*2.2);o.left-=dt}
    this.others(i=>{
      for(const o of [...this.coins,...theirs]){
        if(o.t<1||o.left<=0||o.mine&&o.seat!==i||Math.abs(o.x-this.player.x)>=48*S||Math.abs(o.y-this.player.y)>=40*S)continue;
        o.left=0;this.cash+=o.n;if(!o.mine){this.earnings+=o.n;this.waveMoney+=o.n}this.emit('coin',o)
      }
    });
    super.field(dt);this.coins.push(...theirs.filter(o=>o.left>0))
  }
  spill(){const n=this.coins.length;super.spill();for(const o of this.coins.slice(n))o.seat=this.cur}
  // Whoever threw it gets the credit
  gear(dt,S,power){
    const kinds=['bombs','fires','mines','turrets','cars','pillows'],all={};for(const k of kinds){all[k]=this[k];this[k]=[]}
    const kept={};for(const k of kinds)kept[k]=[];
    for(let i=0;i<this.seats.length;i++){
      for(const k of kinds)this[k]=all[k].filter(o=>(o.seat||0)===i);
      if(!kinds.some(k=>this[k].length))continue;
      this.as(i,()=>super.gear(dt,S,power));for(const k of kinds){for(const o of this[k])o.seat=i;kept[k].push(...this[k])}
    }
    for(const k of kinds)this[k]=kept[k]
  }
  use_(key,x,y){
    if(!this.kit[key]||this.mode!=='fight')return false;
    const lists=['bombs','mines','turrets','cars'],n=lists.map(k=>this[k].length);if(!(x===undefined?super.use(key):super.use(key,x,y)))return false;
    lists.forEach((k,i)=>{for(const o of this[k].slice(n[i]))o.seat=this.cur});if(!--this.kit[key])delete this.kit[key];return true
  }
  // Slower zombies and tougher sandbags are for everybody, so they are kept once
  effect(key,s){return coTeam.has(key)&&this.cur?this.as(0,()=>super.effect(key,s)):super.effect(key,s)}
  bite(i,dmg){
    let best=0,most=perkLevel(this.permanent,'stubborn');this.others(k=>{const n=perkLevel(this.permanent,'stubborn');if(n>most){most=n;best=k}});
    if(!best)return super.bite(i,dmg);if(this.active.wall)dmg*=.5;return this.as(best,()=>super.bite(i,dmg))
  }
  // The Delinquent picks somebody at random, and a brick hits whoever is standing there
  nuisance(z,dt){return z.type===THUG&&!z.lift?this.as(Math.floor(Math.random()*this.seats.length),()=>super.nuisance(z,dt)):super.nuisance(z,dt)}
  moveGlobs(dt){
    for(const g of this.globs)if(g.brick&&!g.gone&&g.t+dt/g.time>=1)this.others(()=>{
      const p=this.player,S=this.scale;
      if(((p.x-g.mark.x)/(54*S))**2+((p.y-g.mark.y)/(33*S))**2<1&&this.time>=this.safeAt&&!this.daze){if(this.petSaves(g.mark))return;this.daze=1;this.spill();this.emit('bricked',{x:g.mark.x,y:g.mark.y,hit:true})}
    });
    super.moveGlobs(dt)
  }
  advance(b,d){return this.as(b.seat??this.cur,()=>super.advance(b,d))}
  // Everyone gets a share of every kill. Whoever landed it keeps the headshot and combo money on top.
  award(z,how){
    // A bullet already on its way to this one is neither a hit nor a miss for whoever fired it
    for(const b of this.bullets)if(b.seat!==this.cur&&!b.result&&!b.seen&&super.meet(z,b,b.dx*3000,b.dy*3000)[0]<=1)b.seen=true;
    const n=this.seats.length,help=how.by==='sentry',pay=help?(z.mine>=z.hpMax*.25?1:.6):how.by==='item'?.6:(guns[how.id]?.pay||1)*(guns[how.id]?.money&&!how.head?.14:1);
    const base=z.k.cash*lateCash(this.wave)*(1+.06*(this.wave-1))*pay,share=Math.max(1,Math.round(base*coShare[n-1]));
    this.cut=Math.max(0,Math.round(base)-share);super.award(z,how);this.cash-=this.cut;this.earnings-=this.cut;this.waveMoney-=this.cut;this.cut=0;
    this.others(()=>{this.cash+=share;this.earnings+=share;this.waveMoney+=share})
  }
  grant(n){for(let i=0;i<this.seats.length;i++)this.as(i,()=>super.grant(n))}
  // A shot from the other side of the internet. It still has to be one their gun could have fired.
  shot(i,{d,h,x,y,ax,ay,mx,my,c,g,o,l}){
    if(this.mode!=='fight'||![d,x,y,ax,ay,mx,my].every(Number.isFinite))return;
    this.as(i,()=>{
      const s=this.seats[i],p=this.player;
      // Fired just before changing guns: it still leaves the old one, and the new one stays in hand
      const held=this.gun,mid=this.reload;if(g!==held.id){if(this.ammo[g]===undefined)return;this.gun=this.arsenal[g];this.reload=0}
      const back=()=>{if(this.gun!==held&&g!==held.id){this.gun=held;this.reload=mid}};
      if(this.reload&&this.reload<.4){this.reload=0;this.filled()}
      // Their own screen knows best how many rounds were left. How fast they come is still counted here.
      if(Number.isInteger(l)&&l>=0)this.ammo[this.gun.id]=Math.min(this.gun.mag,Math.max(this.ammo[this.gun.id],l+1));
      this.heat=o===1?.7:o===2?1.2:0;
      if(this.daze||s.bucket<1||this.reload||Math.hypot(x-p.x,y-p.y)>260)return back();
      s.late=clamp(Number.isFinite(c)?this.clock-c/1000:0,0,.6);const seen=[p.x,p.y,this.aim];
      s.bucket--;p.x=clamp(x,48*this.scale,this.line-71*this.scale);p.y=clamp(y,this.foot(0),this.foot(6));this.aim={x:clamp(ax,0,this.W),y:clamp(ay,0,this.H)};
      this.hand=h?1:0;this.cool=0;const a=this.angle();
      this.forced=Math.abs(Math.atan2(Math.sin(d-a),Math.cos(d-a)))<.6?d:a;const n=this.bullets.length;this.fire();this.forced=undefined;
      // From where their own screen had the muzzle, as long as that is really by their gun
      for(const b of this.bullets.slice(n))if(Math.hypot(mx-b.x,my-b.y)<40){b.x=mx;b.y=my}
      [p.x,p.y,this.aim]=seen;const at=this.barrel(h?1:0);for(const b of this.bullets.slice(n)){b.ox=at.mx-b.x;b.oy=at.my-b.y}
      back()
    })
  }
}
// The guest's copy. It only decides things about its own player. The rest is a picture of what the host says.
class Echo extends Duo{
  constructor(out,seat){super(out);this.use(seat);this.me=seat;this.gone=new Map();this.play=new Playback;this.enemies=[]}
  size(w,h){super.size(w,h);if(this.me!==undefined&&this.mode!=='fight')this.enemies=[]}
  step(dt,input){
    this.time+=dt;this.useCool=Math.max(0,this.useCool-dt);for(const z of this.enemies)z.flash=Math.max(0,z.flash-dt);
    for(const o of this.planks){o.born+=dt;o.flash=Math.max(0,o.flash-dt)}
    for(const l of [this.fires,this.turrets,this.coins])for(const o of l)o.left-=dt;for(const v of this.cars)v.x+=1050*this.scale*dt;for(const k in this.active)this.active[k]=Math.max(.1,this.active[k]-dt);
    for(let i=0;i<LANES;i++)this.dent[i]=Math.max(0,this.dent[i]-dt);
    if(this.mode==='fight'){
      this.clock+=dt;this.act(dt,input);
      for(const b of this.bullets)if(!b.result){b.life+=dt;this.advance(b,b.speed*dt)}
      this.bullets=this.bullets.filter(b=>!b.result)
    }
    for(const m of this.mates){
      m.kick=Math.max(0,m.kick-dt);m.player.step+=m.player.walk*dt*11;
      if(m.reload)m.reload=Math.max(.001,m.reload-dt)
    }
    this.glide()
  }
  turnValve(){}
  strike(b,z){if(b.pierce||b.pass)(b.pass||=new Set).add(z);else b.result={head:false}}
  chip(){}
  graze(){}
  effect(){}
  // Shopping is a question for the host. Only changing to a gun you already own happens at once.
  order(what,o={}){return coop?.ask(what,o)}
  equip(i){
    if(this.ammo[i]===undefined)return this.order('gun',{id:i,p:this.arsenal[i]?.cost});
    if(this.gun.id===i)return;super.equip(i);this.order('gun',{id:i,p:0})
  }
  // What the host says I have
  adopt(s,last){
    if(!s||typeof s!=='object')return;
    this.cash=s.cash;this.kit=s.kit||{};this.offer=s.offer||null;this.rerolls=s.rr||0;this.active={...s.act};this.combo=s.combo;this.gift=s.gift;this.saved=s.sv||0;this.daze=s.daze||0;this.best=s.best;
    const ch=s.ch||[],moved=ch.join()!==this.charged.join();this.charged=ch;
    const mine=new Set((s.guns||[]).map(g=>g[0]));
    for(const [id,mods] of s.guns||[]){
      if(!guns[id])continue;const was=this.arsenal[id],known=this.ammo[id]!==undefined;
      if(!known||moved||was.mods.join()!==mods.join()){const now=this.configure(id,mods);this.arsenal[id]=now;this.ammo[id]=known?Math.max(0,Math.min(now.mag,this.ammo[id]+now.mag-was.mag)):now.mag;if(this.gun.id===id)this.gun=now}
    }
    for(const g of this.arsenal)if(!mine.has(g.id)&&this.ammo[g.id]!==undefined){delete this.ammo[g.id];this.arsenal[g.id]=this.configure(g.id,[])}
    // A switch I have only just made is not undone by older news
    if(last>=(coop?.asked2||0)&&this.gun.id!==s.gun&&this.ammo[s.gun]!==undefined)super.equip(s.gun)
  }
  dressGun(i,s){
    if(!s||!guns[s.id])return;this.as(i,()=>{const key=s.id+(s.mods||[]).join()+!!s.ch;if(this.seats[i].gunKey===key)return;this.seats[i].gunKey=key;this.charged=s.ch?[s.id]:[];this.ammo[s.id]=1;this.gun=this.arsenal[s.id]=this.configure(s.id,s.mods||[])})
  }
  lost(){}
  mend(){const job=this.fin&&finJob(this);this.mending=job?3:this.mendable();this.mendTime=0}
  award(){}
  glide(){
    const now=this.play.sample();if(!now)return;const [a,b,k]=now;
    for(const z of this.enemies){const p=a.z.get(z.id),q=b.z.get(z.id);if(!q&&!p)continue;const u=p||q,v=q||p;z.x=blend(u[0],v[0],k);z.phase=blend(u[1],v[1],k)}
    for(const g of this.globs){const p=a.g.get(g.id),q=b.g.get(g.id);if(!q&&!p)continue;const u=p||q,v=q||p;g.x=blend(u[0],v[0],k);g.y=blend(u[1],v[1],k);g.t=blend(u[2],v[2],k)}
    for(const m of this.mates){const p=a.p[m.seat],q=b.p[m.seat];if(!p||!q)continue;m.player.x=blend(p[0],q[0],k);m.player.y=blend(p[1],q[1],k);m.aim={x:blend(p[2],q[2],k),y:blend(p[3],q[3],k)};m.player.walk=blend(p[4],q[4],k)}
  }
}
// ---------- What travels ----------
const zFlags=['swing','biting','crawl','helmet','shield','armour','windup','charge','fade','rise','parked','rally','lift','frozen','burning','slip','slipMax','gold','special','build','groove','under','plates','reel','sleep'];
const tidy=n=>typeof n==='number'?Math.round(n*100)/100:n;
const shareable=new Set(['cosy','dozed','impact','cash','wall','boss','roar','scream','spit','splash','blast','blasted','broken','cripple','summon','mend','gold','shot','buy','used','fire','tracer','zap','lift','lob','bricked','hammer','built','plank','dig','mound','climb','slip','bump','coin','stubborn','panic','insured','petsave','faded','charged','stocked','skint','returned','fin','clang','stagger','claim']);
// Things that only concern the player they happen to
const personal=new Set(['sold','cash','loading','loaded','equip','miss','mend','buy','coin','faded','stocked','skint','charged','guarded','insured','returned']);
// What lies about on the field, and which parts of it the picture needs
const coLists={marks:['x','y','thrown'],planks:['lane','x','hp','max','flash','born'],coins:['x','y','n','mine','left','x0','y0','t'],bombs:['key','x','y','t'],fires:['x','y','left','rx','ry'],pillows:['x','y','left'],mines:['lane','x','arm'],turrets:['x','y','left','aim','cool'],cars:['lane','x'],peels:['lane','x','t']};
function pack(d){
  if(!d||typeof d!=='object')return d;const o={};
  for(const [k,v] of Object.entries(d)){
    if(v===null||v===undefined||typeof v==='function')continue;
    if(typeof v!=='object')o[k]=tidy(v);else if(v.k&&v.id)o[k]={$z:v.id};else if(v.mods)o[k]={$g:v.id};else if(k==='points')o[k]=v.map(p=>p.map(Math.round));else if(k==='at')o[k]={x:v.x,lane:v.lane}
  }
  return o
}
class Link{
  constructor(code,token,on){
    this.on=on;this.code=code;this.token=token;this.open=false;this.sent=0;
    const lag=+(new URLSearchParams(location.search).get('lag'))||0,rough=+(new URLSearchParams(location.search).get('rough'))||0;let due=0;const line=[],late=fn=>{if(!lag&&!rough)return fn();const now=performance.now();due=Math.max(due+.1,now+lag/2+(Math.random()<.12?Math.random()*rough:0));line.push(fn);setTimeout(()=>line.shift()(),due-now)};
    const ws=this.ws=new WebSocket(coBase.replace(/^http/,'ws')+'/room/'+code,token?['cc.'+token]:[]);
    ws.onopen=()=>{this.open=true};ws.onmessage=e=>late(()=>on(e.data));ws.onclose=e=>{this.open=false;if(!this.done)on(null,e.code,e.reason)};
    this.push=m=>{if(this.ws.readyState===1)late(()=>{if(this.ws.readyState===1){this.ws.send(m);this.sent+=m.length}})}
  }
  close(){this.done=true;try{this.ws.close(4100,'bye')}catch{}}
}
// ---------- One session ----------
class Session{
  constructor(role,code,save=null){
    this.save=save;this.token=save?.token;this.door=false;
    this.role=role;this.code=code;this.view='wait';this.ready=[false,false];this.here=[true,role==='guest'];this.beat=0;this.events=[];this.known=new Set();this.ping=0;this.note='';this.seat=role==='host'?0:1;this.tries=0;this.heard=performance.now();
    this.run=save?.run||Math.random().toString(36).slice(2);this.n=0;this.asked2=0;this.doneTo=[0,0];this.askAt=[0,0];this.feed=[];this.who=[null,null];this.names=['',''];this.solo=game;const out=(k,d,s)=>this.out(k,d,s);
    game=role==='host'?new Duo(out):new Echo(out,1);this.g=game;
    if(save){game.bringBack(save);this.run=save.run;this.after='ready'}
    oldCombo=-1;activeGun=-1;priorMode='';particles.length=words.length=fallen.length=flares.length=rings.length=bolts.length=0;
    if(this.guest)try{const s=JSON.parse(sessionStorage.getItem('corpsecontrol.seat'));if(s?.code===code)this.token=s.token}catch{}
    this.introduce();this.connect()
  }
  // My name and look, for myself and for everyone else
  introduce(){
    const me={name:career.name,outfit:myLook(this.seat),perks:career.unlocks.filter(k=>k.startsWith('perk.')),secrets:secretGuns.filter(i=>stat('feat.'+guns[i].secret)),paint:career.paint};this.meet(this.seat,me);
    if(this.guest){if(this.link?.open)this.tell({t:'me',v:coVersion,...me})}else if(this.link?.open)this.lobby()
  }
  meet(i,w){this.who[i]=w&&{name:tagName(w.name),outfit:safeLook(w.outfit),...safeKit(w)};this.names=nameAll(this.who);if(w)this.g.dress(i,this.who[i])}
  name(i){return this.names[i]||'Player '+(i+1)}
  connect(){this.link=new Link(this.code,this.token,(m,c,why)=>m===null?this.dropped(c,why):this.hear(m))}
  get guest(){return this.role==='guest'}
  tell(o){this.link.push(JSON.stringify(o))}
  end(note=''){
    stopGiving();$('coStrip').innerHTML='';
    try{sessionStorage.removeItem('corpsecontrol.seat')}catch{}
    this.link.close();clearTimeout(this.timer);game=this.solo;coop=null;stage.classList.remove('coop');coNote=note;oldCombo=-1;activeGun=-1;priorMode='';clearLitter();bank=0;resize();setOverlay('coop')
  }
  // Picking a boss reward comes before anything else
  show(view){this.view=view;setOverlay(this.g.offer&&['ready','clear'].includes(view)?'reward':'coop')}
  // ----- Buying, giving and asking. The host does it, and only once.
  order(what,o={}){
    if(this.guest)return this.ask(what,o);
    const why=this.carry(0,{what,...o});if(why)this.tellWhy(0,why);this.changed()
  }
  ask(what,o={}){if(what==='gun')this.asked2=this.n+1;this.tell({...o,t:'do',q:++this.n,what})}
  tellWhy(seat,why){
    const text={late:this.name(1-seat)+' got there first',price:'The price has changed. Have another look',cash:'Not enough cash'}[why];
    if(text)this.say(text,seat)
  }
  // A line of news, for one player or for everyone but one
  say(text,seat){if(seat===0)news1(text);else this.tell({t:'n',text})}
  sayOthers(text,seat){for(let i=0;i<2;i++)if(i!==seat)this.say(text,i)}
  carry(seat,m){
    const g=this.g,seen=Number.isFinite(m.p)?m.p:Infinity,whole=n=>Number.isInteger(n)&&n>=0;
    return g.as(seat,()=>{
      switch(m.what){
        case 'gun':{
          const a=whole(m.id)&&g.arsenal[m.id];if(!a)return;
          if(g.ammo[m.id]===undefined){if(a.secret&&!this.who[seat]?.secrets.includes(m.id))return;if(a.cost>seen)return 'price';if(a.cost>g.cash)return 'cash'}
          g.equip(m.id);return
        }
        case 'mod':{const mod=optionsFor(g.gun.id).find(i=>i.key===m.key);if(m.gun!==g.gun.id||!mod)return;if(g.price(mod.cost)>seen)return 'price';if(g.price(mod.cost)>g.cash)return 'cash';g.install(m.key);return}
        case 'sell':if(whole(m.id))g.sell(m.id);return
        case 'fix':if(!whole(m.i)||m.i>=LANES)return;if(!g.repairCost(m.i))return 'late';if(g.repairCost(m.i)>g.cash)return 'cash';g.repair(m.i);return
        case 'all':if(!g.damage)return 'late';if(g.fixAll>seen*1.15)return 'price';g.fixAll>g.cash?g.fixSome():g.restore();return
        case 'some':if(!g.damage)return 'late';g.fixSome();return
        case 'wall':if(m.at!==g.tier)return 'late';if(g.price(tierPrice[g.tier])>g.cash)return 'cash';g.upgrade();return
        case 'sentry':if(m.at!==g.sentry)return 'late';if(!g.buySentry())return 'cash';return
        case 'sign':if(!Object.hasOwn(contracts,m.key))return;if(g.contract)return 'late';if(g.price(contracts[m.key].cost)>g.cash)return 'cash';if(g.sign(m.key))this.sayOthers(this.name(seat)+' signed: '+contracts[m.key].name,seat);return
        case 'aim':if(g.sentry&&whole(m.at))g.sentryMode=m.at%sentryModes.length;return
        case 'kit':{
          const item=kitItem(m.key),held=g.kit[m.key]||0;if(!item||held>=item.most)return;const cost=g.price(kitCost(item,held));
          if(cost>seen)return 'price';if(cost>g.cash)return 'cash';g.kit[m.key]=held+1;g.pay(cost,'kit',m.key);return
        }
        case 'use':if(!kitItem(m.key))return;if(m.key==='nuke'&&g.nuked)return;Number.isFinite(m.x)&&Number.isFinite(m.y)?g.use_(m.key,m.x,m.y):g.use_(m.key);return
        case 'take':{
          if(!g.offer?.includes(m.key))return;const got=g.take(m.key);if(!got)return;
          if(got.kit)for(const [k,n] of Object.entries(got.kit))g.kit[k]=Math.min(kitItem(k).most,(g.kit[k]||0)+n);
          if(got.bits){if(seat===0)coBits(got.bits);else this.tell({t:'bits',n:got.bits})}
          // The barricade only goes up once for one boss
          if(m.key==='bags')g.others(()=>{if(g.offer?.includes('bags')){const spare=rollOffer(g,Math.random).filter(k=>k!=='bags'&&!g.offer.includes(k));g.offer=g.offer.map(k=>k==='bags'?spare[0]||'cash':k)}});
          this.sayOthers(this.name(seat)+' picked '+got.name,seat);return
        }
        case 'swap':g.reroll();return
        case 'give':{
          const to=1-seat,n=Math.min(Math.floor(m.n),Math.floor(g.cash));if(!Number.isFinite(n)||n<1||!this.here[to])return;
          g.cash-=n;g.board[seat].gave+=n;g.as(to,()=>{g.cash+=n});g.board[to].got+=n;this.askAt[to]=0;
          if(to===0)gotCash(this.name(seat),n);else this.tell({t:'got',n});return
        }
        // A raised hand for five seconds. Everybody sees it, nobody has to answer
        case 'asking':{const now=performance.now();if(now-(this.asked5?.[seat]||-1e9)<5000)return;(this.asked5||=[])[seat]=now;this.askAt[seat]=now+5000;if(seat)askSound();return}
      }
    })
  }
  // Anything bought or given: the screens have to follow
  changed(){if(this.g.mode!=='fight')this.lobby();if(overlay==='reward'&&!this.g.offer)this.show(this.after||'ready');else if(['shop','reward'].includes(overlay))renderPanel();hud()}
  mine(seat){
    const g=this.g,s=g.as(seat,()=>({cash:Math.round(g.cash),gun:g.gun.id,guns:g.arsenal.filter(a=>g.ammo[a.id]!==undefined).map(a=>[a.id,a.mods]),ch:g.charged,kit:g.kit,offer:g.offer,rr:g.rerolls,act:Object.fromEntries(Object.entries({...g.active,...Object.fromEntries(Object.entries(g.seats[0].active&&g.cur!==0?g.seats[0].active:g.active).filter(([k])=>coTeam.has(k)))}).map(([k,v])=>[k,Math.ceil(v)])),combo:g.combo,gift:g.gift,sv:g.saved||0,best:g.best,daze:tidy(g.daze)}));
    const now=JSON.stringify(s);if(now===this.lastMine)return undefined;this.lastMine=now;return {...s,n:this.doneTo[seat]}
  }
  guns(){const g=this.g;return g.seats.map((s,i)=>{const o=i===g.cur?g:s;return {id:o.gun.id,mods:o.gun.mods,ch:o.gun.charged?1:0}})}
  team(){const g=this.g;return {tier:g.tier,wall:g.wall.map(Math.round),sentry:g.sentry,mode:g.sentryMode,nk:g.nukeAt||0,deal:g.contract,fate:g.fate,done:g.done,again:g.continues,ask:this.askAt.map(t=>t>performance.now()?1:0)}}
  asking(i){return this.askAt[i]>performance.now()}
  fromTeam(m){
    const g=this.g;if(!m)return;g.tier=m.tier;g.wall=m.wall;g.sentry=m.sentry;g.sentryMode=m.mode;g.nukeAt=Number.isSafeInteger(m.nk)?m.nk:0;g.contract=m.deal==='used'||Object.hasOwn(contracts,m.deal)?m.deal:'';if(Number.isSafeInteger(m.fate))g.fate=m.fate;g.done=m.done;g.continues=m.again;
    (m.ask||[]).forEach((on,i)=>{if(on&&!this.asking(i)&&i!==this.seat)askSound();this.askAt[i]=on?performance.now()+400:0})
  }
  dropped(code,why){
    // The old room has closed since. Same run, new room
    if(code===4004&&this.save&&!this.moved){
      this.moved=true;this.token=undefined;this.note='Opening a new room...';this.show('hold');
      fetch(coBase+'/room',{method:'POST'}).then(r=>r.json()).then(({code})=>{if(coop===this){this.code=code;this.connect()}}).catch(()=>{if(coop===this)this.end('The room service cannot be reached right now. Your run is safe.')});return
    }
    if([4001,4003,4004,4005,4006].includes(code))return this.end({4005:'The host removed you from the game.',4006:'The host has locked that room.',4004:'There is no room with that code. Check it and try again.',4003:'That room already has two players.',4001:'The host has left, so the game is over.'}[code]);
    if(this.tries>=20)return this.end('The connection was lost and could not be fixed.');
    this.tries++;this.paused=true;this.note='Reconnecting...';this.show('hold');this.timer=setTimeout(()=>this.connect(),Math.min(4000,400*this.tries))
  }
  hear(raw){
    this.heard=performance.now();
    // Lines starting with $ come from the relay itself. A host's lines arrive with the seat in front.
    if(raw[0]==='$'){
      const m=JSON.parse(raw.slice(1));
      if(m.t==='hi'){if(this.guest)this.tell({t:'me',v:coVersion,...this.who[1]});this.lastMine='';this.token=m.token;this.tries=0;if(this.guest)try{sessionStorage.setItem('corpsecontrol.seat',JSON.stringify({code:this.code,token:m.token}))}catch{};this.known.clear();this.here=m.here;if(this.paused&&m.here[0]&&m.here[1]){if(!this.quiet)this.resume()}else if(!this.guest){this.show(m.here[1]?this.after||'ready':'wait');this.lobby()}else if(!this.paused)this.show('ready')}
      if(m.t==='door'){this.door=m.locked;coRefresh()}
      if(m.t==='join'){if(this.guest)this.tell({t:'me',v:coVersion,...this.who[1]});this.here[m.seat]=true;this.known.clear();if(this.paused){this.quiet=false;this.resume()}else if(this.view==='wait')this.show('ready');this.lobby();fx(520,1040,.1,.2,'triangle')}
      if(m.t==='left'){this.here[m.seat]=false;this.ready=[false,false];if(this.g.mode==='fight'){this.paused=true;this.note=this.guest?this.name(0)+' has gone. Hold on, they have three minutes to come back.':this.name(1)+(m.meant?' has left. Somebody else can join with the code '+this.code+', or carry on another day.':' dropped out. They have two minutes to come back.');this.show('hold')}else{if(this.guest)this.note=this.name(0)+' has gone. Hold on, they have three minutes to come back.';this.show(this.guest?'hold':'wait')}}
      return
    }
    let m;try{m=JSON.parse(this.guest?raw:raw.slice(1))}catch{return}
    if(!m||typeof m!=='object')return;
    if(this.guest)this.fromHost(m);else  this.fromGuest(+raw[0],m)
  }
  resume(){
    this.paused=false;this.note='';this.heard=performance.now();if(!this.guest&&this.g.mode==='fight')this.kickOff();if(this.g.mode==='fight')setOverlay('');else this.show(this.after||'ready');if(!this.guest&&this.g.mode!=='fight')this.lobby()
  }
  // Brings the other screen into the fight, whether it has just begun or they have just come back
  kickOff(){const g=this.g;this.keepRun();g.seats[1].play=null;this.lastMine='';this.known.clear();g.as(1,()=>{for(const a of g.arsenal)if(g.ammo[a.id]!==undefined)g.ammo[a.id]=a.mag;g.reload=0});this.tell({t:'go',wave:g.wave,total:g.total,back:g.waveKills>0||g.enemies.length>0});this.news()}
  shopping(i,on){this.shop||=[false,false];if(this.shop[i]!==on)this.shop[i]=on;const s=this.g.seats[i];if(s)s.shop=on}
  // The host's browser keeps the run between waves, so closing the page is not the end of it
  keepRun(){
    if(this.guest||this.after==='done')return;const g=this.g,k=g.mode==='fight'?g.keep:g.snapshot(),done=g.mode==='fight'?g.wave-1:g.done;if(!k||done<1)return;
    const offers=[];g.everyone(()=>offers.push(g.mode==='fight'?null:g.offer));
    try{localStorage.setItem(duoKey,JSON.stringify({v:1,at:Date.now(),code:this.code,token:this.token,run:this.run,done,again:g.continues,fin:g.finAt,mate:this.here[1]?this.name(1):this.save?.mate||'',offers,k}))}catch{}
  }
  // ----- Host
  fromGuest(seat,m){
    const s=this.g.seats[seat];if(!s||!seat)return;
    if(m.t==='p'){
      if(![m.x,m.y,m.ax,m.ay].every(Number.isFinite))return;const g=this.g;
      s.wish.mend=!!m.f;(s.play||=new Playback).push(+m.c,{x:clamp(m.x,48*g.scale,g.line-71*g.scale),y:clamp(m.y,g.foot(0),g.foot(6)),aim:{x:clamp(m.ax,0,g.W),y:clamp(m.ay,0,g.H)},walk:clamp(+m.w||0,0,1)});
      if(m.r)g.as(seat,()=>g.load())
    }
    if(m.t==='x')this.known.clear();
    if(m.t==='do'){if(!Number.isInteger(m.q)||m.q<=this.doneTo[seat]||m.q>this.doneTo[seat]+1e4)return;this.doneTo[seat]=m.q;const why=this.carry(seat,m);if(why)this.tellWhy(seat,why);this.lastMine='';this.changed()}
    if(m.t==='p')this.shopping(seat,!!m.b);
    if(m.t==='s')this.g.shot(seat,m);
    if(m.t==='me'){if(m.v!==coVersion)return this.end(coStale);this.doneTo[seat]=0;this.lastMine='';this.mateCounts=false;this.meet(seat,m);this.lobby()}
    if(m.t==='em'&&emoteAllowed(seat)&&Object.hasOwn(emoteArt,m.k))showEmote(seat,m.k);
    if(m.t==='pt')matePetted(seat,m);
    if(m.t==='ct'){this.mateCounts=m.v===true;if(!this.mateCounts)countDrop()}
    if(m.t==='r'){this.ready[seat]=!!m.v;this.lobby();this.go()}
    if(m.t==='?'){this.tell({t:'!',n:+m.n||0});if(this.quiet){this.quiet=false;this.resume()}}
  }
  lobby(){
    coRefresh();
    if(!this.guest)this.keepRun();if(!this.guest)this.tell({t:'l',v:coVersion,fin:this.g.finAt,who:this.who,board:['over','done'].includes(this.after)?this.last:this.g.scores(),run:this.run,team:this.team(),mine:this.mine(1),guns:this.guns(),view:this.view==='wait'?'ready':this.view,ready:this.ready,after:this.after,wave:this.g.wave,done:this.g.done,mode:this.g.mode,cash:this.g.seats.map((s,i)=>Math.round(i===this.g.cur?this.g.cash:s.cash)),money:this.g.seats.map((s,i)=>i===this.g.cur?this.g.waveMoney:s.waveMoney)})
  }
  go(){
    if(this.guest||!this.ready.every(Boolean)||!this.here.every(Boolean)||this.g.offer||this.g.seats[1].offer)return;
    this.ready=[false,false];const g=this.g;if(this.after==='done'){this.run=Math.random().toString(36).slice(2);this.known.clear();const fresh=new Duo((k,d,s)=>this.out(k,d,s));game=this.g=fresh;this.who.forEach((w,i)=>w&&fresh.dress(i,w));resize()}
    this.after='';this.view='';looking=false;this.g.start();setOverlay('');this.kickOff()
  }
  // Fifteen times a second, everything the other screen needs
  news(){
    const g=this.g,fresh=[],z=g.enemies.map(e=>{
      if(!this.known.has(e.id)){this.known.add(e.id);fresh.push({id:e.id,type:e.type,lane:e.lane,look:e.look,hpMax:e.hpMax,shieldMax:e.shieldMax,armourMax:e.armourMax})}
      const f={};if(e.dig)f.dig=[e.dig.s,tidy(e.dig.t),e.dig.trail.map(p=>p.map(tidy))];if(e.lane!==(e.born0??=e.lane))f.l=e.lane;for(const k of zFlags){const v=e[k];if(v&&(k!=='special'||e.parked))f[k]=v===true?1:tidy(v)}
      return [e.id,Math.round(e.x*10)/10,tidy(e.phase),Math.ceil(e.hp),f]
    });
    for(const b of g.globs)b.id||=g.ids=(g.ids||0)+1;
    const lying={};for(const [k,keys] of Object.entries(coLists))if(g[k].length)lying[k]=g[k].map(o=>keys.map(q=>typeof o[q]==='number'?Math.round(o[q]*100)/100:o[q]??0));
    this.tell({t:'w',f:lying,team:this.team(),mine:this.mine(1),guns:this.guns(),room:[Math.max(0,tidy(g.sentryHeat)),tidy(g.sentryAim)],fin:finPack(g.fin)||undefined,c:Math.round(g.clock*1000),m:g.mode,k:g.waveKills,n:g.total,v:g.wave,fresh:fresh.length?fresh:undefined,z,
      g:g.globs.filter(b=>!b.gone).map(b=>[b.id,Math.round(b.x),Math.round(b.y),tidy(b.t),b.lane,b.cleaver?1:b.brick?2:b.truck?3:0]),
      p:g.seats.map((s,i)=>{const o=i===g.cur?g:s;return [Math.round(o.player.x),Math.round(o.player.y),Math.round(o.aim.x),Math.round(o.aim.y),tidy(o.player.walk),tidy(o.reload),o.combo,Math.round(o.cash),o.mending>=0?1:0,this.shop?.[i]?1:0,o.daze>0?1:0]}),e:this.events.length?this.events:undefined});
    this.events=[]
  }
  // ----- Guest
  fromHost(m){
    const g=this.g;
    if(m.t==='l'&&m.v!==coVersion||m.t==='w'&&!Number.isFinite(m.c))return this.end(coStale);
    if(m.t==='l'){
      if(Array.isArray(m.who)){if(m.who[0])this.meet(0,m.who[0])}
      this.board=Array.isArray(m.board)?m.board.map(s=>({...Object.fromEntries(Object.keys(newScore()).map(k=>[k,Number(s?.[k])||0])),log:duoLog(s?.log)})):null;this.ready=m.ready;this.after=m.after;this.done=m.done;this.money=m.money;if(Array.isArray(m.cash)){g.cash=m.cash[1];g.seats[0].cash=m.cash[0]}this.fromTeam(m.team);g.adopt(m.mine,m.mine?.n);g.dressGun(0,m.guns?.[0]);g.wave=m.wave;g.done=m.done;g.finAt=[2,3].includes(m.fin)?m.fin:1;if(m.mode!=='fight'&&!this.paused){g.mode=m.mode;const v=m.after||'ready';if(m.after)coEarn(m.run,this.board,this.seat,m.team);if(this.view!==v||!['coop','shop','reward','settings','bug'].includes(overlay)||overlay==='reward'&&!g.offer)this.show(v);else coRefresh()}}
    if(m.t==='em'&&Object.hasOwn(emoteArt,m.k))showEmote(0,m.k);
    if(m.t==='pt')matePetted(0,m);
    if(m.t==='lore'&&typeof m.k==='string')playLore(m.k,m.i===1?1:0);
    if(m.t==='go'){
      g.wave=m.wave;g.event=shifts[shiftKey(g,m.wave)]?.dark?'dark':'';g.total=m.total;g.waveKills=0;g.mode='fight';g.enemies=[];g.fin=null;g.play=new Playback;g.globs=[];g.bullets=[];g.offer=null;for(const k in coLists)g[k]=[];for(const a of g.arsenal)if(g.ammo[a.id]!==undefined)g.ammo[a.id]=a.mag;g.waveMoney=0;g.reload=g.cool=g.bloom=g.kick=0;g.ammo[g.gun.id]=g.gun.mag;this.view=this.after='';looking=false;this.paused=false;setOverlay('');if(!m.back)this.cry(m.wave)
    }
    if(m.t==='n')news1(String(m.text).slice(0,90));
    if(m.t==='got'&&m.n>0)gotCash(this.name(0),+m.n);
    if(m.t==='bits'&&Number.isInteger(m.n)&&m.n>0&&m.n<5000)coBits(m.n);
    if(m.t==='!')this.ping=Math.round(performance.now()-m.n);
    if(m.t==='hold'){this.paused=m.v;this.note=m.v?'The host has paused.':'';if(m.v)this.show('hold');else this.resume()}
    if(m.t==='w'&&g.mode==='fight')this.picture(m)
  }
  picture(m){
    const g=this.g,zs=new Map(),gs=new Map();
    finUnpack(g,m.fin);g.waveKills=m.k;g.total=m.n;g.wave=m.v;this.fromTeam(m.team);g.adopt(m.mine,m.mine?.n);g.dressGun(0,m.guns?.[0]);[g.sentryHeat,g.sentryAim]=m.room;
    for(const [k,keys] of Object.entries(coLists))g[k]=(m.f[k]||[]).map(a=>{const o=Object.fromEntries(keys.map((q,i)=>[q,a[i]]));if(k==='marks')o.z={lift:o.thrown?0:.5};if(k==='planks')o.plank=true;if(k==='cars')o.hit=new Set();return o});
    for(const f of m.fresh||[]){if(!kinds[f.type]||g.enemies.some(z=>z.id===f.id))continue;const z=g.makeZombie(f.lane,f.type,g.W+80);Object.assign(z,f);z.born=true;g.enemies.push(z)}
    let lost=false;const byId=new Map(g.enemies.map(z=>[z.id,z]));
    for(const [id,x,phase,hp,f] of m.z){const z=byId.get(id);if(!z){lost=true;continue}zs.set(id,[x,phase]);if(z.born){z.x=x;z.phase=phase;z.born=false}for(const k of zFlags)z[k]=f[k]||0;if(f.l!==undefined)z.lane=f.l;z.dig=f.dig?{s:f.dig[0],t:f.dig[1],trail:f.dig[2],mark:0}:null;z.hp=hp}
    for(const [k,d,s] of m.e||[])this.replay(k,d,s);
    for(const z of g.enemies)if(!zs.has(z.id)){g.gone.set(z.id,z);if(g.gone.size>40)g.gone.delete(g.gone.keys().next().value)}
    // Anybody the host talks about that I have never met: ask to be introduced again
    if(lost&&performance.now()-(this.asked||0)>400){this.asked=performance.now();this.tell({t:'x'})}
    g.enemies=g.enemies.filter(z=>zs.has(z.id));
    g.globs=m.g.map(([id,x,y,t,lane,kind])=>{gs.set(id,[x,y,t]);return g.globs.find(b=>b.id===id)||{id,x,y,t,lane,cleaver:kind===1,brick:kind===2,truck:kind===3}});
    m.p.forEach((p,i)=>{
      if(i===g.me){g.combo=p[6];g.cash=p[7];return}
      const s=g.seats[i];s.cash=p[7];if(p[5]&&!s.reload)s.reload=p[5];if(!p[5])s.reload=0;s.combo=p[6];s.mending=p[8]?1:-1;s.shop=!!p[9];s.daze=p[10]?.5:0
    });
    g.play.push(m.c,{z:zs,g:gs,p:m.p})
  }
  replay(kind,raw,seat){
    const g=this.g,d=raw&&typeof raw==='object'?{...raw}:raw;if(!shareable.has(kind))return;
    if(d&&typeof d==='object')for(const [k,v] of Object.entries(d)){if(v?.$z){d[k]=g.enemies.find(z=>z.id===v.$z)||g.gone.get(v.$z);if(!d[k])return}if(v?.$g!==undefined)d[k]=g.arsenal[v.$g]}
    if(kind==='shot'){
      if(seat===g.me)return;const s=g.seats[seat],b=g.arsenal[d.g.id];s.kick=.115;s.lastHand=d.hand||0;
      const at=g.shown(seat,d.hand),n=b.pellets||1;
      for(let i=0;i<n;i++){const a=d.a+(n>1?((i+.5)/n*2-1)*b.cone*Math.PI/180:0);g.bullets.push({x:d.x,y:d.y,dx:Math.cos(a),dy:Math.sin(a),speed:b.speed,dmg:0,life:0,color:b.color,id:b.id,result:null,seat,pierce:b.pierce,charged:b.charged,done:d.done,ox:at.x-d.x,oy:at.y-d.y})}
    }
    if(kind==='returned'&&(seat!==g.me||!g.putBack(d.id)))return;
    if(kind==='impact'&&d.z)d.z.flash=.095;
    this.see(kind,d,seat)
  }
  // ----- Both
  out(kind,d,seat){
    if(!this.g)return;
    if(this.guest){if(kind==='shot')this.tell({t:'s',g:d.g.id,o:d.done||0,l:this.g.ammo[d.g.id],c:Math.round(this.g.play.t||0),d:d.a,h:d.hand,mx:tidy(d.x),my:tidy(d.y),x:Math.round(this.g.player.x),y:Math.round(this.g.player.y),ax:Math.round(this.g.aim.x),ay:Math.round(this.g.aim.y)});if(kind==='loading')this.want=true;if(['buy','coin','faded','stocked','charged','used'].includes(kind))return;return eventFX(kind,d)}
    this.g.mark(kind,d,seat);
    if(kind==='buy'){
      const who=this.name(seat);if(d.what==='wall')this.sayOthers(who+' upgraded the barricade',seat);if(d.what==='sentry')this.sayOthers(who+(this.g.sentry>1?' upgraded the Sentry to level '+this.g.sentry:' bought the Sentry'),seat);if(d.what==='repair'&&once('said',1500))this.sayOthers(who+' paid for repairs',seat)
    }
    if(kind==='boss')this.bossUp=true;
    if(kind==='cash')d={...d,n:Math.max(1,d.n-(this.g.cut||0))};
    if(shareable.has(kind))this.events.push([kind,pack(d),seat]);
    if(kind==='start'){this.killsAt=this.g.board.map(s=>s.kills);return this.cry(d)}
    if(kind==='clear'||kind==='over'){
      countEvent(kind,d||{});if(kind==='clear')this.helpers();
      this.after=kind==='over'?'over':'ready';this.g.stall=null;this.news();setTimeout(()=>{if(coop===this){
        // A lost wave is put back at once, so there is time to shop before trying it again
        this.last=this.g.scores();if(this.after==='over')this.g.revive();
        coEarn(this.run,this.last,0,this.team());this.show(this.after);this.lobby()}},700);return
    }
    this.see(kind,d,seat)
  }
  // Someone who did nothing but mend sandbags all wave
  helpers(){const b=this.g.board;b.forEach((s,i)=>{if(s.fixed>=500&&s.kills===(this.killsAt?.[i]??-1))this.lore('helped',i)});this.killsAt=b.map(s=>s.kills)}
  lore(k,i=0){if(this.guest)return;this.tell({t:'lore',k,i});playLore(k,i)}
  // Your own hits get the numbers. A teammate's only get the sparks.
  see(kind,d,seat){
    if(kind==='faded'&&coTeam.has(d.key))seat=this.seat;if(seat===this.seat||!personal.has(kind)&&kind!=='shot'&&kind!=='impact')return eventFX(kind,d);
    if(kind==='shot'){flashShot({...d,...this.g.shown(seat,d.hand)});if(once('mate',60))fx(3000,210,.13,.13,'noise')}
    if(kind==='impact'){burst(d.x,d.y,d.kill?12:4,d.head?['#ffe05b','#daff81','#fff']:['#7db745','#b4cf43']);if(d.z){if(d.kill)drop(this.g,d.z,d);else rock(this.g,d.z,d,(d.dmg||0)/d.z.hpMax)}}
    if(kind==='mend'&&!d.broke)burst(this.g.line,this.g.foot(d.lane)-this.g.row*.4,4,['#e8c48a','#c99050'],110)
  }
  event(){return false}
  cry(w){
    if(this.g.finale(w))return;fx(190,60,.24,.28,'triangle');fx(760,130,.28,.23,'noise');announce(this.g.bossWave(w)?'Boss wave!':w>30?shifts[shiftKey(this.g,w)].name+'!':isRush(w)?'Stampede!':debut[w]?zombieNames[debut[w]]+' incoming!':'Wave '+w)}
  pause(){
    if(overlay==='shop'||overlay==='settings')return closePanel();
    if(overlay==='coop'||overlay==='reward')return;
    if(this.guest)return this.show('guestmenu');
    this.paused=true;this.note='You paused the game for both of you.';this.show('hold');this.tell({t:'hold',v:true})
  }
  // Drop a line that has died without saying so, and open a new one
  redial(){this.heard=performance.now();this.link.done=true;try{this.link.ws.close()}catch{}this.dropped(1006)}
  tick(dt,input){
    if((this.pulse=(this.pulse||0)+dt)>=1.5){this.pulse=0;if(this.guest&&this.link.open)this.tell({t:'?',n:Math.round(performance.now())})}
    const silent=performance.now()-this.heard;
    if(this.link.open&&this.g.mode==='fight'&&silent>5000){
      if(this.guest){if(this.here[0])return this.redial();return}
      if(!this.paused){this.paused=this.quiet=true;this.note=this.name(1)+' has gone quiet. Waiting for them...';this.tell({t:'hold',v:true});this.show('hold')}
      else if(this.quiet&&silent>12000)return this.redial()
    }
    if(this.paused)return;
    // A hidden or frozen host stops sending. Say so instead of leaving zombies standing about.
    if(this.guest&&this.g.mode==='fight'&&performance.now()-this.heard>2500){if(!this.stale){this.stale=true;announce('Waiting for the host...')}return}
    this.shopping(this.seat,overlay==='shop');if(!this.guest)for(let i=0;i<2;i++)if(this.shop[i])this.g.board[i].shop+=dt;coStrip();
    if(overlay==='shop'&&!coPress&&once('shopsee',450)){const now=[Math.round(this.g.cash),this.g.tier,this.g.wall.map(Math.round),this.g.sentry,this.g.waveKills].join();if(now!==this.shopSeen){this.shopSeen=now;renderPanel()}}
    this.stale=false;const rich=Math.round(this.g.mates[0].cash);put('mateCash',this.name(1-this.seat)+' '+CASH(rich));moneyRow(this);if(overlay)input={x:0,y:0};this.input=input;this.g.step(dt,input);
    if((this.beat+=dt)<coRate)return;this.beat%=coRate;
    if(this.guest){
      const g=this.g;if(g.mode==='fight')this.tell({t:'p',x:Math.round(g.player.x*10)/10,y:Math.round(g.player.y*10)/10,ax:Math.round(g.aim.x),ay:Math.round(g.aim.y),w:tidy(g.player.walk),f:input.mend?1:0,r:this.want?1:0,c:Math.round(performance.now()),b:this.shop?.[1]?1:0});this.want=false
    }else if(this.g.mode==='fight'&&this.here[1])this.news()
  }
}
// ---------- The picture ----------
function mateArt(g,m){
  const v=Object.create(g);for(const k of ['player','aim','outfit','gun','reload','kick','lastHand','daze','mending','combo','arsenal'])Object.defineProperty(v,k,{value:m[k],writable:true});
  const p=m.player,S=g.scale,P=petOfMate;followMate(g,m,P);if(P.y<=p.y)drawPet(g,P);player(v);if(P.y>p.y)drawPet(g,P);emoteOver(p,S,m.seat,coTones[m.seat]);
  local(p.x,p.y-138*S,S,0,()=>{label(coop.name(m.seat),0,0,21,coTones[m.seat],INK,5);path('M-6 11H6L0 18Z',coTones[m.seat],INK,2.2)});
  if(coop.asking(m.seat))askBubble(p,S,coTones[m.seat],g.time);
  if(m.shop)local(p.x,p.y-166*S,S,0,()=>{rect(-46,-12,92,22,'#101926d8',coTones[m.seat],2.4,7);label('SHOPPING',0,0,16,'#ffd257',null)});
  if(m.reload>.01)rect(p.x-30,p.y+15*S,60*(1-m.reload/m.gun.reload),6,'#ffd158',INK,2,3)
}
function myBubble(g){emoteOver(g.player,g.scale,mySeat());if(coop&&g===coop.g&&coop.asking(coop.seat)&&(g.mode==='fight'||g.mode==='clear'))askBubble(g.player,g.scale,coTones[coop.seat],g.time)}
function mateRing(g,m){const S=g.scale,p=m.player;oval(p.x,p.y,44*S,13*S,'#09292b80',coTones[m.seat],3)}
// ---------- The screens ----------
const duoKey='corpsecontrol.duo.v1';let removeAsk=false;
const dropDuo=()=>{try{localStorage.removeItem(duoKey)}catch{}};
// A run put away by the host, if there is one and it still makes sense
function savedDuo(){
  try{
    const s=JSON.parse(localStorage.getItem(duoKey)),whole=n=>Number.isSafeInteger(n)&&n>=0;
    if(s?.v!==1||!/^[A-Z]{5}$/.test(s.code)||!whole(s.done)||s.done<1||s.done>999||!whole(s.again)||typeof s.run!=='string'||s.k?.seats?.length!==2||s.k.board?.length!==2||s.k.wall?.length!==LANES||tiers[s.k.team?.tier]===undefined||!(s.k.team.sentry<=sentryPrice.length))return null;
    if(!s.k.seats.every(p=>Number.isFinite(p.cash)&&p.cash>=0&&guns[p.gun]&&Array.isArray(p.guns)&&p.guns.some(g=>g[0]===p.gun)&&p.guns.every(([id,mods])=>guns[id]&&Array.isArray(mods)&&mods.every(m=>optionsFor(id).some(o=>o.key===m)))&&p.charged.every(i=>guns[i])))return null;
    s.offers=[0,1].map(i=>Array.isArray(s.offers?.[i])&&s.offers[i].length===3&&s.offers[i].every(k=>Object.hasOwn(prizes,k))?s.offers[i]:null);if(typeof s.token!=='string')s.token=undefined;return s
  }catch{return null}
}
let coNote='',coBusy=false;
const coMoney=(s,i)=>s.g.cur===i?s.g.cash:s.g.seats[i].cash;
const coPlayers=s=>(!s.g.done&&s.view==='ready'?'<canvas id="lobbyArt"></canvas>':'')+'<div class="coSeats">'+[0,1].map(i=>'<div class="coSeat'+(s.ready[i]?' set':'')+'" style="--tone:'+coTones[i]+'">'+(s.g.done||s.view!=='ready'?'<canvas data-seat="'+i+'"></canvas>':'')+'<b>'+(s.here[i]?s.name(i):'Player '+(i+1))+'</b><em>'+(i===s.seat?'You':'&nbsp;')+'</em><span>'+(!s.here[i]?'Not here yet':s.ready[i]?'Ready':'Not ready')+'</span>'+(s.g.done||s.view==='over'?'<i>'+CASH(Math.round(coMoney(s,i)))+'</i>'+(s.view==='done'||!s.here[1-s.seat]?'':i===s.seat?askButton():giveButton()):'')+'</div>').join('')+'</div>';
let looking=false;
// Redrawing the panel would take the cursor out of the name box, so only the pictures change while somebody types
function coRefresh(){if(['shop','reward'].includes(overlay)&&!coPress)return renderPanel();if(overlay!=='coop')return;if(document.activeElement?.id==='coName')paintTeam();else renderPanel()}
function coopHTML(){
  if(looking&&(!coop||['ready','wait','over','done'].includes(coop.view)))return lookHTML();
  const s=coop,old=s?null:savedDuo(),top='<h1 id="panelTitle">',leave=button('Leave','co-leave','padOption');
  if(s){stage.classList.add('coop');stage.style.setProperty('--mate',coTones[1-s.seat])}
  if(!s)return closeButton.replace('data-op="close"','data-op="co-leave"')+top+'Play duo</h1><canvas id="duoArt"></canvas><p>'+(coNote||'Two survivors. One barricade. See how far you get together.')+'</p><div class="coStart">'+(old?button('<span>Carry on<small>Wave '+(old.done+1)+(old.mate?' with '+tagName(old.mate):'')+'</small></span>','co-carry','green',coBusy):'')+'<div class="coPair">'+button(coBusy?'Setting up...':old?'New game':'Host a game','co-host',old?'':'green',coBusy)+button('Customise','co-look','blue')+'</div><span>or join a friend</span><div class="coJoin"><input id="coCode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="5-LETTER CODE" aria-label="Join code">'+button('Join','co-join','green',coBusy)+'</div></div><p class="fine">The host\'s browser runs the game, so host from the faster computer.'+(old?' A new game replaces the one you put away.':' If you close the page, you can carry on from the same wave later.')+'</p>';
  if(s.view==='wait')return splash+top+'Duo lobby</h1><canvas id="lobbyArt"></canvas><p>Your friend presses Play, picks Duo and types this code.</p><div class="coCode">'+s.code+button('Copy','co-copy','blue')+'</div><p class="fine">'+(s.g.done?'Your run is ready at wave '+(s.g.done+1)+'. ':'')+'Waiting for player two...</p><div class="row">'+button('Customise','co-look','blue')+'</div>'+leave;
  const bug=button('Report a bug','bug','padOption');
  if(s.view==='hold')return splash+top+'Paused</h1><p>'+(s.note||'Waiting...')+'</p>'+(!s.guest&&s.paused&&s.here[1]&&s.link.open?'<div class="row">'+button('Resume','co-resume','green')+'</div>':'')+bug+leave;
  if(s.view==='guestmenu')return splash+top+'Still running</h1><p>Only the host can pause. Your teammate is on their own out there.</p><div class="row">'+button('Back to the fight','co-back','green')+'</div>'+bug+leave;
  const g=s.g,mine=s.ready[s.seat],first=!g.done&&s.view!=='over',cash=s.guest?s.money?.[1]:g.waveMoney;
  const ended=s.view==='over'||s.view==='done',twins=s.who[0]&&s.who[1]&&sameLook(s.who[0].outfit,s.who[1].outfit);
  return (ended?'':splash)+top+(s.view==='over'?'Line overrun!':s.view==='done'?'Run over':first?'Room <em>'+s.code+'</em>':'Wave '+g.done+' <em>cleared!</em>')+'</h1>'+(ended||first?'':finStrip(g.done))+'<p>'+(s.view==='over'?'They got through on wave '+g.wave+'. '+(g.finAt>1&&g.finale(g.wave)?'You start again from "'+finGoals[g.finAt][0]+'".':'Have another go?'):s.view==='done'?'You cleared '+g.done+(g.done===1?' wave':' waves')+' together'+(g.continues>1?', with '+(g.continues-1)+(g.continues===2?' retry':' retries'):'')+'.'+(s.paid?' <b>+'+fmt(s.paid)+' Bits</b>':''):first?'You are both in. Perks you bought still count here. Cred and outfit bonuses do not.':'You earned '+CASH(cash||0)+' this wave.'+(g.finale(g.done+1)?' Next: the finale.':g.bossWave(g.done+1)?' Next: a boss.':''))+'</p>'+(ended?scoresHTML(s.guest?s.board:s.last,[s.name(0),s.name(1)],s.seat):'')+(twins?'<p class="twins">You two look identical. One of you should change.</p>':'')+(ended?'<p class="coReady">'+[0,1].map(i=>'<span style="color:'+coTones[i]+'">'+(s.here[i]?s.name(i)+(s.ready[i]?' is ready':' is not ready'):'Nobody here')+'</span>').join('')+'</p>':coPlayers(s)+(first?'':forecastHTML(g,true)))+
    '<div class="row">'+button(mine?'Not ready':s.view==='done'?'New run':s.view==='over'?'Try again':'Ready',mine?'co-unready':'co-ready',mine?'':'green')+(first||s.view==='done'?'':button('Shop','co-shop','gold'))+button('Customise','co-look','blue')+(s.view==='over'&&!s.guest?button('End run','co-finish',''):'')+'</div><div class="coFoot">'+(!s.guest&&s.here[1]&&!ended?button(removeAsk?'Remove '+s.name(1)+'? Press again':'Remove player','co-remove','padOption'):'')+(!s.guest&&!ended?button(s.door?'Unlock room':'Lock room','co-door','padOption'):'')+bug+leave+'</div>'
}
async function coopAction(op){
  audioInit();
  if(op==='co-open'){coNote='';return setOverlay('coop')}
  if(op==='co-leave')return coop?coop.end():setOverlay('menu');
  if(op==='co-look'){looking=true;typedName=null;lookWas=null;return renderPanel()}
  if(op==='co-looked'){saveTyped();looking=false;return renderPanel()}
  if(op==='co-shuffle'||op==='co-undo'||op.startsWith('co-starter-')||op.startsWith('co-step-')){
    saveTyped();
    if(op==='co-shuffle')shuffleLook();
    else if(op==='co-undo'&&lookWas){const was=lookWas;lookWas=null;wearLook(o=>{for(const k in o)delete o[k];Object.assign(o,was)},false)}
    else if(op.startsWith('co-starter-')){const s=starters[+op.slice(11)];if(s)wearLook(o=>Object.assign(o,plainLook(s[1])))}
    else if(op.startsWith('co-step-')){const slot=op.slice(8,-2);if(lookRows.some(([s])=>s===slot))stepLook(slot,op.endsWith('r')?1:-1)}
    coop?.introduce();game.applyProfile&&!coop&&suitUp(game);fx(670,920,.06,.12);return renderPanel()
  }
  if(op!=='co-remove')removeAsk=false;
  if(op==='co-carry'){const old=savedDuo();if(!old)return renderPanel();try{coop=new Session('host',old.code,old);coop.view='hold';coop.note='Opening your room...';resize();setOverlay('coop')}catch(e){coop=null;dropDuo();coNote='That run could not be opened.';renderPanel();throw e}return}
  if(op==='co-remove'&&coop&&!coop.guest){if(!removeAsk){removeAsk=true;return renderPanel()}removeAsk=false;coop.link.push('$kick');return renderPanel()}
  if(op==='co-door'&&coop&&!coop.guest){coop.link.push(coop.door?'$open':'$lock');return}
  if(op==='co-host'){
    coBusy=true;renderPanel();
    try{const r=await fetch(coBase+'/room',{method:'POST'});if(!r.ok)throw 0;const {code}=await r.json();coBusy=false;coop=new Session('host',code);resize();setOverlay('coop')}
    catch{coBusy=false;coNote='The room service cannot be reached right now.';renderPanel()}
    return
  }
  if(op==='co-join'){
    const code=(document.getElementById('coCode')?.value||'').toUpperCase().replace(/[^A-Z]/g,'');if(code.length!==5){coNote='The code is five letters.';return renderPanel()}
    coop=new Session('guest',code);coop.view='hold';coop.note='Joining...';resize();return setOverlay('coop')
  }
  if(!coop)return;
  if(op==='co-ready'||op==='co-unready'){const v=op==='co-ready';coop.ready[coop.seat]=v;if(coop.guest){countTell();coop.tell({t:'r',v});renderPanel()}else{coop.lobby();coop.go()}}
  if(op==='co-resume'){coop.tell({t:'hold',v:false});coop.resume()}
  if(op==='co-back')setOverlay('');
  if(op==='co-copy'){try{await navigator.clipboard.writeText(coop.code);const b=panel.querySelector('[data-op="co-copy"]');if(b)b.textContent='Copied'}catch{}return}
  if(op==='co-shop'){tab='guns';setOverlay('shop')}
  if(op==='co-finish'&&!coop.guest&&coop.after==='over'){countEnd(true);coop.ready=[false,false];coop.after='done';dropDuo();coop.show('done');coop.lobby()}
}
function saveTyped(){
  const el=$('coName');if(!el)return;const name=tagName(el.value);typedName=null;
  if(name!==career.name){syncCareer();career.name=name;persist();coop?.introduce()}
}
document.addEventListener('focusout',e=>{if(e.target.id==='coName'){saveTyped();e.target.value=career.name}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='coName')e.target.blur()});
document.addEventListener('keydown',e=>{if(e.target.id!=='coCode')return;if(e.key==='Enter')coopAction('co-join');else if(e.key==='Escape'){e.preventDefault();coopAction('co-leave')}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&coop&&!coop.guest&&coop.g.mode==='fight'&&!coop.paused)coop.pause()});
// ---------- The co-op shop ----------
let coPress=false,stripShown='';
for(const [e,on] of [['pointerdown',true],['pointerup',false],['pointercancel',false]])window.addEventListener(e,()=>{coPress=on},true);
const coPriceOf=op=>{
  const g=game,n=+op.replace(/\D/g,'');
  if(op.startsWith('gun'))return [g.arsenal[n]?.cost,g.arsenal[n]?.name];
  if(op.startsWith('mod-')){const m=optionsFor(g.gun.id).find(m=>m.key===op.slice(4));return m?[g.price(m.cost),m.name]:[]}
  if(op.startsWith('kit-')){const i=kitItem(op.slice(4));return i&&(g.kit[i.key]||0)<i.most?[g.price(kitCost(i,g.kit[i.key]||0)),i.name]:[]}
  if(op==='upgrade')return tierPrice[g.tier]===undefined?[]:[g.price(tierPrice[g.tier]),'barricade upgrade'];
  if(op.startsWith('sign-'))return contracts[op.slice(5)]?[g.price(contracts[op.slice(5)].cost),contracts[op.slice(5)].name]:[];
  if(op==='sentry')return g.sentryReady&&sentryPrice[g.sentry]?[g.price(sentryPrice[g.sentry]),'Sentry']:[];
  return []
};
// Everything pressed in the shop goes through the host
function coShop(op){
  if(overlay!=='shop'||['guns','mods','wall','kit','shelf','close'].includes(op))return false;
  const g=game,[cost]=coPriceOf(op),n=+op.replace(/\D/g,'');
  if(op.startsWith('sell-')){if(!sellPress(n))return true;coop.order('sell',{id:n})}
  else if(op.startsWith('mod-'))coop.order('mod',{key:op.slice(4),gun:g.gun.id,p:cost});
  else if(op.startsWith('kit-'))coop.order('kit',{key:op.slice(4),p:cost});
  else if(op==='all')coop.order('all',{p:g.fixAll});
  else if(op==='some')coop.order('some');
  else if(op==='upgrade')coop.order('wall',{at:g.tier});
  else if(op.startsWith('sign-'))coop.order('sign',{key:op.slice(5)});
  else if(op==='sentry')coop.order('sentry',{at:g.sentry});
  else if(op==='aimsentry')coop.order('aim',{at:g.sentryMode+1});
  else if(op.startsWith('gun')){if(g.arsenal[n]&&gunReady(g.arsenal[n])){if(coop.guest)g.equip(n);else coop.order('gun',{id:n,p:cost})}}
  else if(op.startsWith('fix'))coop.order('fix',{i:n});
  else return false;
  renderPanel();hud();return true
}
// The wave goes on without you, so the shop keeps you posted. What you cannot afford, you can ask for.
function coShopDress(){
  const g=game,fight=g.mode==='fight',holes=g.wall.filter(h=>!h).length,bar=document.createElement('div');
  bar.className='coBar'+(fight&&holes?' bad':'');bar.textContent=fight?'Wave '+g.wave+' is still going: '+g.waveKills+' / '+g.total+(holes?'  ·  '+holes+(holes>1?' BREACHES':' BREACH'):''):'Next: wave '+(g.done+1)+'. It starts when you are both ready.';panel.prepend(bar);
  // Your money, theirs, and a way to move it, without leaving the shop
  const row=document.createElement('div');row.className='coMoney';row.innerHTML='<b style="color:'+coTones[1-coop.seat]+'"></b>'+giveButton()+askButton();row.firstChild.textContent=(coop.asking(1-coop.seat)?'💵 ':'')+coop.name(1-coop.seat)+' '+CASH(Math.round(g.mates[0].cash));
  if(coop.here[1-coop.seat])bar.append(row)
}
// ---------- Sharing cash ----------
// One press sends a little, how much depends on what you have. It stays the same while you keep pressing.
const giveSteps=[[100000,2500],[50000,1000],[20000,500],[10000,250],[5000,150],[2500,100],[1000,50],[500,25],[250,20],[100,10],[1,5]];
let giveLock=null,giveTimer=0;
function giveStep(){
  const cash=Math.floor(coop.g.cash),now=performance.now();if(giveLock&&now-giveLock.at<1000)return Math.min(giveLock.n,Math.max(0,cash));
  giveLock=null;return Math.min(cash,(giveSteps.find(([from])=>cash>=from)||[0,0])[1])
}
const giveButton=()=>'<button class="giveBtn" data-give title="Hold to keep giving" '+(giveStep()?'':'disabled')+'>+'+CASH(giveStep())+'</button>';
const askButton=()=>'<button class="askBtn" data-asking title="Ask for cash" '+(coop.asking(coop.seat)?'disabled':'')+'>'+(coop.asking(coop.seat)?'Asking...':'Ask')+'</button>';
function giveOnce(){
  if(!coop||!coop.here[1-coop.seat])return false;const n=giveStep();if(n<1)return false;
  giveLock={n:giveLock?.n||n,at:performance.now()};coop.order('give',{n});coop.gone=(coop.gone||0)+n;flyBill(false);fx(1319,1568,.05,.09,'sine');moneyRow(coop);return true
}
// Held down: four a second after half a second, and never more than a quarter of what you had without letting go
function startGiving(){
  stopGiving();if(!coop)return;const most=coop.g.cash*.25;let sent=giveStep();if(!giveOnce())return;
  const again=()=>{const n=giveStep();if(!coop||!n||sent+n>most||!giveOnce())return stopGiving();sent+=n;giveTimer=setTimeout(again,250)};giveTimer=setTimeout(again,500)
}
function stopGiving(){clearTimeout(giveTimer);giveTimer=0}
const askCash=()=>{if(coop&&!coop.asking(coop.seat)){coop.order('asking');fx(740,990,.06,.12,'triangle')}};
const askSound=()=>{if(once('asked',800)){fx(1568,1568,.05,.08,'triangle');fx(2093,2093,.05,.16,'triangle',.08)}};
document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('[data-give],[data-asking]');if(!b||b.disabled||e.button)return;e.preventDefault();b.hasAttribute('data-give')?startGiving():askCash()});
// Enter or Space on a focused button arrives as a click without a pointer
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-give],[data-asking]');if(b&&!e.detail)b.hasAttribute('data-give')?giveOnce():askCash()});
for(const e of ['pointerup','pointercancel','blur'])window.addEventListener(e,stopGiving);
// The money at the top of the screen
let moneyShown='';
function moneyRow(s){
  const pal=1-s.seat,ask=s.asking(pal),key=[giveStep(),s.here[pal],s.asking(s.seat),ask].join();if(key===moneyShown)return;moneyShown=key;
  $('mateGive').innerHTML=s.here[pal]?giveButton():'';$('mateAsk').innerHTML=s.here[pal]?askButton():'';$('mateCash').classList.toggle('asking',ask)
}
// Five presses make one line, not five
function gotCash(from,n){
  const f=coop.feed.find(f=>f.from===from);if(f){f.n+=n;f.text=from+' +'+CASH(f.n);f.until=performance.now()+2600}else coop.feed.push({from,n,text:from+' +'+CASH(n),until:performance.now()+2600,good:true});
  coStrip();flyBill(true);fx(988,988,.06,.08,'square');fx(1319,1319,.06,.2,'square',.07)
}
function flyBill(mine){
  if(overlay)return;const a=$(mine?'mateCash':'balance').getBoundingClientRect(),b=$(mine?'balance':'mateCash').getBoundingClientRect(),el=document.createElement('i');
  el.className='flyBill';el.textContent='💵';const r=stage.getBoundingClientRect();if(rotated)return;el.style.left=a.x+a.width/2-r.x+'px';el.style.top=a.y-r.y+'px';stage.append(el);
  const go=el.animate([{transform:'translate(0,0)'},{transform:'translate('+(b.x-a.x)/2+'px,'+18+'px) scale(1.25)'},{transform:'translate('+(b.x-a.x)+'px,0)',opacity:.2}],{duration:420,easing:'ease-in-out'});go.onfinish=()=>el.remove()
}
// Empty pockets, a banknote to dream of, and the moth that lived in there
function askBubble(p,S,tone,time){
  local(p.x+50*S,p.y-150*S+Math.sin(time*5)*2,S,0,()=>{
    path('M-30 -21H30Q40 -21 40 -11V11Q40 21 30 21H-10L-26 35L-23 21H-30Q-40 21 -40 11V-11Q-40 -21 -30 -21Z','#fff9e3',tone,3.4);
    local(0,0,1,Math.sin(time*7)*.12,()=>{rect(-22,-11,44,22,'#6cc04a',INK,2.6,3);dot(0,0,6.5,'#d8f5b0',INK,2);dot(-16,0,2,'#d8f5b0');dot(16,0,2,'#d8f5b0')})
  });
  const k=(time*.55)%1,x=p.x-26*S-k*46*S,y=p.y-46*S-k*66*S+Math.sin(time*9)*6*S;c.save();c.globalAlpha*=1-k;
  local(x,y,S,0,()=>{const w=Math.abs(Math.sin(time*22))*6+2;flat('M0 0Q-'+w+' -9 -'+(w+3)+' 0Q-'+w+' 5 0 2Z','#c9b28a');flat('M0 0Q'+w+' -9 '+(w+3)+' 0Q'+w+' 5 0 2Z','#c9b28a');dot(0,0,1.8,'#6b5636')});c.restore()
}
// Short news and requests, on the left under everything else
function news1(text){if(!coop)return;coop.feed.push({text,until:performance.now()+4200});if(coop.feed.length>3)coop.feed.shift();coStrip()}
function coStrip(){
  const el=$('coStrip');if(!coop){if(el.innerHTML)el.innerHTML='';return}
  const now=performance.now();coop.feed=coop.feed.filter(f=>f.until>now);const key=coop.feed.map(f=>f.text).join('|');if(key===stripShown)return;stripShown=key;
  el.innerHTML=coop.feed.map(f=>'<div class="coNews'+(f.good?' good':'')+'"></div>').join('');el.querySelectorAll('.coNews').forEach((d,i)=>{d.textContent=coop.feed[i].text})
}
// ---------- Bits ----------
// Paid as each wave is cleared, and never twice for the same one
function coBits(n,fresh=true,key){if(fresh)syncCareer();notePaid(career,key,n);career.bits+=n;career.lifetime+=n;mergeStats(career.stats,{bits:n});claimRanks(career);persist()}
function coEarn(run,board,seat,team){
  if(!run||!Array.isArray(board)||!board[seat]||!team)return;
  const me=board[seat],mean=board.reduce((a,s)=>a+s.kills,0)/board.length,due=payout({done:team.done,bosses:Math.floor(team.done/5),kills:.5*me.kills+.5*mean,best:me.combo}).total;
  syncCareer();const was=career.co?.id===run?career.co:{id:run,paid:0,done:0};
  if(team.done>was.done&&due>was.paid){
    const n=due-was.paid,first=!was.done,keys='co'+board.length;
    const spent=Math.max(0,Math.floor(me.spent)||0);noteWave(coop.g,team.done-was.done,Math.max(0,spent-(was.spent||0)),me.combo);
    // Your own shooting goes towards your challenges, and the waves and bosses towards your Cred
    const log=duoLog(me.log),before=was.log||{},own={waves:team.done-was.done,'max.combo':me.combo||0};
    for(const k in log)if(log[k]>(before[k]||0))own[k]=log[k]-(before[k]||0);
    mergeStats(career.stats,own);tracker.dirty=true;
    career.co={id:run,paid:due,done:team.done,spent,log};mergeStats(career.stats,{[keys+'.waves']:team.done-was.done,...(first?{[keys+'.games']:1}:{}),['max.'+keys+'.wave']:team.done,...(team.again?{}:{['max.'+keys+'.clean']:team.done})});coBits(n,false,'duo:'+run)
  }
  if(team.done>=40)for(const [w,id] of endlessFeats)if(team.done>=w&&!stat('feat.'+id))tracker.feat(id);
  if(team.done>0){
    const list=career.duos.filter(d=>d.id!==run),was=career.duos.find(d=>d.id===run),now={id:run,wave:team.done,kills:me.kills,mate:coop.name(1-seat),again:Math.max(0,team.again-(coop.after==='over'||coop.after==='done'?1:0)),at:Date.now()};
    if(!was||was.wave<now.wave){career.duos=[...list,now].sort((x,y)=>y.wave-x.wave||x.again-y.again||y.kills-x.kills).slice(0,5);persist()}
  }
  coop.paid=career.co?.id===run?career.co.paid:0
}
// Perks, secret guns and gun skins, checked like everything else that arrives
function safeKit(w){
  const list=k=>Array.isArray(w[k])?w[k]:[];
  return {perks:list('perks').filter((k,i,a)=>typeof k==='string'&&a.indexOf(k)===i&&catalog.perk.some(p=>['',2,3].some(n=>k==='perk.'+p.key+n))).slice(0,60),
    secrets:list('secrets').filter(i=>secretGuns.includes(i)),paint:Array.from({length:numberOfGuns},(_,i)=>catalog.paint.some(p=>p.key===w.paint?.[i])?w.paint[i]:catalog.paint[0].key)}
}

// ---------- endlessui.js ----------
// ---------- Endless, the parts you can see ----------
// Sheets of scrap tied on with whatever was lying about. One plate, one shot.
const scrapLook=[[-10,-34,24,17,-.12,'#9aa7b5'],[7,-22,19,15,.2,'#b98a5a'],[-14,-19,20,13,.1,'#7f93a5'],[6,-41,17,13,-.2,'#c9a24a'],[-2,-28,22,12,.04,'#a8b4be']];
function plateOn(i){
  const [x,y,w,h,a,col]=scrapLook[i%5];
  local(x,y,1,a,()=>{rect(-w/2,-h/2,w,h,col,INK,2.6,2);flat('M'+(-w/2+2)+' '+(-h/2+2)+'H'+(w/2-3)+'V'+(-h/2+5)+'H'+(-w/2+2)+'Z','#ffffff70');for(const s of [-1,1])for(const t of [-1,1])dot(s*(w/2-3.4),t*(h/2-3.4),1.3,INK);if(i%2)line('M'+(-w/2+4)+' 1L'+(w/2-6)+' 3','#7a4a2c',1.6)})
}
function scrapArt(g,z){
  const {x,y,s}=g.pose(z),wide=z.k.size>1.1||z.type===3||z.type===8?1.5:1.18;if(z.fade>0||z.rise>0||z.dig)return;
  local(z.crawl?x+12*s:x,z.crawl?y+12*s:y,s*wide,z.crawl?0:.03*Math.sin(z.phase),()=>{
    if(z.crawl)c.translate(0,2);line('M-17 -47L16 -14',INK,4.4);line('M-17 -47L16 -14','#8a6a42',2);for(let i=0;i<Math.min(5,z.plates);i++)plateOn(i)
  })
}
function dizzy(g,z){const {hx,hy,s}=g.pose(z);for(let i=0;i<4;i++){const a=g.time*5+i*1.571;star(hx+Math.cos(a)*42*s,hy-46*s+Math.sin(a)*11*s,9*s,'#ffe27a')}}
function endlessNews(kind,d){
  const S=game.scale;
  if(kind==='clang'){
    if(!stat('met.scrap')){tracker.add('met.scrap');announce('Aim for the head!');toast('Geoffrey','Aim for the head','It\'s less metal')}
    burst(d.x,d.y,7,['#dfe8f4','#9aa7b5','#ffcf45'],190);if(!d.left)pop(d.x,d.y-44*S,'SCRAPPED','#d9e6f2',22,.8);if(once('clang',45)){fx(2600,1500,.07,.09,'square');fx(5200,3100,.04,.07,'triangle')}}
  if(kind==='stagger'){pop(d.x,d.y,'STAGGERED!','#ffe27a',34,1.2);shake=Math.max(shake,5);fx(240,70,.24,.4,'square');fx(1900,600,.1,.3,'triangle')}
}
// ---------- The Forecast ----------
// Always the next two waves, worked out from the run itself, so it is never wrong
function outlook(g,w){
  if(w>endlessFrom){
    const key=shiftKey(g,w),s=shifts[key],bosses=bossesFor(Math.ceil(w/5)*5);
    return {w,key,name:s.name,line:key==='boss'&&bosses.length>1?'Senior management are bringing a colleague.':s.line,who:key==='boss'?bosses[0]:s.who,scrap:s.scrap}
  }
  if(g.finale(w))return {w,key:'boss',name:'Operation: Plug It',line:'The last job. Bring everything.',who:MOTHER};
  if(g.bossWave(w))return {w,key:'boss',name:shifts.boss.name,line:shifts.boss.line,who:bossesFor(Math.ceil(w/5)*5)[0]};
  if(isRush(w))return {w,key:'stampede',name:shifts.stampede.name,line:shifts.stampede.line,who:1};
  if(debut[w])return {w,key:'new',name:'New starter',line:'Somebody new is joining the team.',who:debut[w]};
  if(afterBoss(w))return {w,key:'back',name:'Quiet shift',line:shifts.back.line,who:0};
  return {w,key:'plain',name:'Ordinary shift',line:'Nothing unusual, relatively speaking.',who:w%2?2:0}
}
const forecastFor=g=>g.done?[1,2].map(i=>outlook(g,g.done+i)):[];
function forecastHTML(g,small=false){
  const list=forecastFor(g);if(!list.length)return '';
  return '<div class="forecast'+(small?' small':'')+'"><h4>The Forecast</h4>'+list.map(o=>'<section class="'+o.key+'"><canvas data-cast="'+o.who+'"'+(o.scrap?' data-scrap':'')+'></canvas><div><small>Wave '+o.w+'</small><b>'+o.name+'</b>'+(small?'':'<span>'+o.line+'</span>')+'</div></section>').join('')+'</div>'
}
function paintForecast(){
  for(const el of document.querySelectorAll('[data-cast]')){
    const t=+el.dataset.cast,boss=kinds[t].boss,known=bookMet(t)||t===0,p=c;c=setup(el,96,74,2);rect(0,0,96,74,known?boss?'#5a2f3a':'#2f4d63':'#24344a');
    if(!known)label('?',48,38,46,'#8fa6c0',INK,6);
    else{bookZombie(t,boss?52:50,boss?150:t===6?62:t===5?122:t===3||t===8?108:102,boss?.6:t===5?.72:.86,1);if('scrap' in el.dataset)local(50,102,.86,0,()=>{for(let i=0;i<3;i++)plateOn(i)})}
    c=p
  }
}
// The shop is where you need to know, so it hangs under the shop as well
let castShown='';
function shopForecast(){
  const el=$('castBar'),on=overlay==='shop'&&['clear','ready'].includes(game.mode)&&!practice&&!lessonOn()&&game.done>0,now=on?forecastFor(game).map(o=>'<span>Wave '+o.w+' <b>'+o.name+'</b></span>').join(''):'';
  if(now!==castShown){castShown=now;el.hidden=!now;el.innerHTML=now?'<i>Forecast</i>'+now:''}
}
// ---------- The first time ----------
function endlessIntro(g){
  if(g.done<endlessFrom||g.daily||stat('saw.endless')&&g.done!==endlessFrom)return '';
  if(!stat('saw.endless'))tracker.add('saw.endless');
  return '<div class="endlessCard"><h2>Endless</h2><small>Geoffrey Defence Systems · Extended Employment Scheme</small><p>You\'ve saved the world. Nobody told the zombies.</p><p>They get tougher and better equipped. <b>Scrap Armour stops body shots, so aim for the head.</b></p><p>Check the Forecast, spend your cash and see how far you get.</p><i>"I thought we agreed on thirty." Geoffrey</i></div>'
}
// ---------- Emergency Supplies ----------
function contractsHTML(g){
  if(g.done<endlessFrom)return '';
  const now=contracts[g.contract];
  return '<div class="contracts"><h3>Emergency Supplies<small>'+(now||g.contract?'Signed for the next wave':'One a wave. Lasts for the next wave only')+'</small></h3><div>'+Object.entries(contracts).map(([key,o])=>{
    const cost=g.price(o.cost),mine=g.contract===key,stuck=key==='cool'&&!g.sentry;
    return '<section class="'+(mine?'signed':'')+'"><b>'+o.name+'</b><span>'+(stuck?'You need a Sentry for this one.':o.text)+'</span>'+(mine?'<em>✓ Signed</em>':button(CASH(cost),'sign-'+key,'gold act',!!g.contract||stuck||cost>g.cash))+'</section>'}).join('')+'</div></div>'
}
// ---------- On a phone ----------
// Anything alive under your finger, with a little room for the finger
function underThumb(p){
  const S=game.scale;
  return game.enemies.some(z=>{if(z.hp<=0||z.fade>0||z.dig?.s==='run')return false;const o=game.pose(z),r=(z.crawl?46:58)*o.s;return Math.hypot(p.x-o.x,p.y-(z.crawl?o.y-16*o.s:o.y-52*o.s))<r+24*S})
}
// The side that moves you stops where the barricade begins
const moveSide=()=>game.line-44*game.scale;
const asApp=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches&&!document.fullscreenElement;
const canInstall=()=>matchMedia('(pointer:coarse)').matches&&!asApp()&&window.self===window.top;
let installAsk=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installAsk=e});
const installButton=()=>canInstall()?button('Play it as an app','app','navy'):asApp()&&!career.lifetime?button('Bring my save over','app-codes','navy'):'';
const shareIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function appHTML(){
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  const steps=apple?['Open this page in <b>Safari</b> and tap <b>Share</b> '+shareIcon+'. It may be behind the <b>•••</b> button.','Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.','Open <b>Corpse Control</b> from your Home Screen. No address bar.']:['Open the browser menu, <b>⋮</b>.','Tap <b>Add to Home screen</b> or <b>Install app</b>.','Open <b>Corpse Control</b> from your Home screen.'];
  return closeButton+'<h1 id="panelTitle">Play it as an app</h1><p>Full screen, with its own icon. No app store needed.</p><ol class="appSteps">'+steps.map((s,i)=>'<li><i>'+(i+1)+'</i><span>'+s+'</span></li>').join('')+'</ol>'+
    '<p class="appSave"><b>Your save does not move by itself.</b> Copy your save code here first, then paste it into the app under Transfer save.</p><div class="row">'+button('Copy my save','app-codes','gold')+(installAsk?button('Install now','app-install','green'):'')+'</div>'
}
async function appAction(op){
  if(op==='app')return setOverlay('app');
  if(op==='app-codes')return setOverlay('codes');
  if(op==='app-install'&&installAsk){const ask=installAsk;installAsk=null;ask.prompt();renderPanel()}
}

// ---------- syncui.js ----------
// ---------- Sync, the part that talks to the server and to you ----------
const syncKey='corpsecontrol.sync.v1',syncHere=()=>coHere||/(^|\.)andrewjames11\.co\.uk$/.test(location.hostname);
// The same save always reads the same, whatever order it was written in
const tidySave=v=>Array.isArray(v)?v.map(tidySave):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,tidySave(v[k])])):v;
const canon=p=>JSON.stringify(tidySave(readProfile(JSON.parse(JSON.stringify(p)))));
const sync={state:'',say:'',busy:false,link:'',choice:null,old:null,sure:'',shown:false,timer:0,last:0,waiting:false};
const syncMeta=()=>{try{const m=JSON.parse(localStorage.getItem(syncKey));return m&&/^[A-Z]{20}$/.test(m.code)?m:null}catch{return null}};
const keepMeta=m=>{try{m?localStorage.setItem(syncKey,JSON.stringify(m)):localStorage.removeItem(syncKey);return true}catch{try{localStorage.removeItem(syncKey)}catch{}return false}};
const spaced=code=>code.match(/.{5}/g).join('-'),plainCode=text=>{const t=String(text),i=t.lastIndexOf('sync=');return (i>=0?t.slice(i+5):t).toUpperCase().replace(/[^A-Z]/g,'')};
async function ask(method,path,code,body,quiet){
  const text=body&&JSON.stringify(body),res=await fetch(coBase+path,{method,headers:{...(code?{authorization:'Bearer '+code}:{}),...(text?{'content-type':'application/json'}:{})},body:text,keepalive:!!quiet&&(text||'').length<60000,signal:quiet?undefined:AbortSignal.timeout(12000)});
  let data={};try{data=await res.json()}catch{}return {status:res.status,...data}
}
// Only swap the save underneath you when nothing is going on
const syncSafe=()=>['menu','sync'].includes(overlay)&&game.mode!=='fight'&&!coop&&!practice&&!ending;
function takeSave(p){
  const back=overlay,{W,H}=game;career=readProfile(JSON.parse(JSON.stringify(p)));tracker.log={};shownRank=rankFor(career.lifetime).level;levels=null;persist();keptMoved();keptWhy='';
  savedBest=stat('max.wave');try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
  reset();if(career.checkpoint){openRun();game.size(W,H)}openDay();resize();setOverlay('menu');if(back==='sync')setOverlay('sync')
}
const freshSave=p=>!p.lifetime&&!p.unlocks.length&&!p.checkpoint&&!(p.stats.waves>0);
function setSync(state,say=''){sync.state=state;sync.say=say;if(overlay==='sync'||overlay==='menu')showSync()}
function showSync(){const chip=$('syncChip');if(chip)chip.outerHTML=syncChip();if(overlay==='sync'&&!sync.link&&document.activeElement?.id!=='syncCode')renderPanel()}
function lostLink(why){keepMeta(null);sync.choice=null;setSync('',why)}
// Bring the two together. Safe to call at any time; does nothing if nothing has changed.
async function syncNow(quiet){
  if(!syncHere()||!syncMeta()||sync.choice)return;if(sync.busy){sync.waiting=true;return}sync.busy=true;clearTimeout(sync.timer);
  try{
    const turn=async()=>{
      for(let tries=0;tries<4;tries++){
        const m=syncMeta();if(!m)return;keepLog();syncCareer();const mine=canon(career);
        if(!quiet&&overlay==='sync')setSync('busy');
        // Nothing new here and we are only passing: a quick look at the server
        // This device's own save was lost or damaged, so it no longer follows on from what was synced. Never count that as spending
        if(m.base&&career.lifetime<(m.base.lifetime||0)){if(freshSave(career)){if(!syncSafe())return setSync('wait');const g=await ask('GET','/sync',m.code);if(g.status===200&&!newerGame(g.v)){takeSave(g.save);keepMeta({...m,rev:g.rev,era:g.era,base:JSON.parse(canon(g.save)),sent:[],done:Date.now()});toast('Synced','Your save is back','It was missing from this device');continue}}m.base=null;m.sent=[];keepMeta(m)}
        const lost=m.base&&m.sent||[],r=await ask('GET','/sync?rev='+(m.base?m.rev:0)+(lost.length?'&sent='+lost.map(s=>s.id).join():''),m.code,null,quiet);
        if(r.status===410||r.status===404)return lostLink(r.status===410?'The synced save was deleted, or given a new code, on another device. Everything is still on this one.':'That synced save no longer exists. Everything is still on this device.');
        if(r.status!==200)throw 0;
        // An earlier save got there but the answer never came back. Carry on from it, or its spending would count twice
        const hit=(r.got||[]).map(g=>({...g,save:lost.find(s=>s.id===g.id)?.save})).filter(g=>g.save&&g.rev>m.rev).sort((a,b)=>b.rev-a.rev)[0];
        if(hit){Object.assign(m,{rev:hit.rev,era:hit.era,base:hit.save,sent:lost.filter(s=>s.id!==hit.id)});if(!keepMeta(m))throw 0}
        if(!r.same){
          if(newerGame(r.v))return setSync('stale','Another device has a newer version of the game. Refresh this page, then it will sync.');
          const theirs=canon(r.save),now=()=>{syncCareer();return canon(career)===mine};
          if(theirs===mine)keepMeta({...m,rev:r.rev,era:r.era,base:JSON.parse(theirs)});
          else if(!m.base||m.era!==r.era&&mine!==JSON.stringify(m.base)){
            if(!syncSafe())return setSync('wait');sync.choice={save:readProfile(r.save),rev:r.rev,era:r.era};return setSync('choose')
          }else{
            // Somebody else has been playing. Take theirs, or join the two if we have as well
            if(!syncSafe())return setSync('wait');if(!now())continue;
            const joined=mine===JSON.stringify(m.base)?null:mergeSaves(m.base,career,r.save,(m.at||0)>=(r.at||0));
            takeSave(joined?joined.save:r.save);keepMeta({...m,rev:r.rev,era:r.era,base:JSON.parse(theirs),done:Date.now()});
            if(joined){const n=joined.note;if(n.banked)toast('Synced','Two runs were going','The shorter one paid '+fmt(n.banked)+' Bits');if(n.owe)toast('Synced','You owe '+fmt(n.owe)+' Bits','More was spent than you had')}
            continue
          }
        }
        const k=syncMeta();if(!k)return;keepLog();syncCareer();const send=canon(career);
        if(send===JSON.stringify(k.base)){keepMeta({...k,done:Date.now()});sync.last=Date.now();return setSync('ok')}
        const id=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
        if(!keepMeta({...k,sent:[...(k.sent||[]).slice(-3),{id,save:JSON.parse(send)}]}))throw 0;
        const w=await ask('PUT','/sync',k.code,{save:JSON.parse(send),rev:k.rev,v:version,id},quiet);
        if(w.status===200){keepMeta({...syncMeta(),rev:w.rev,era:w.era,base:JSON.parse(send),sent:[],done:Date.now()});sync.last=Date.now();return setSync('ok')}
        if(w.status===409)continue;
        if(w.status===422){keepMeta({...k,base:null});continue}
        if(w.status===426)return setSync('stale','Another device has a newer version of the game. Refresh this page, then it will sync.');
        throw 0
      }
      throw 0
    };
    // Two tabs of the same game take turns
    if(navigator.locks)await navigator.locks.request('corpsecontrol.sync',turn);else await turn()
  }catch{setSync('off')}finally{sync.busy=false;if(sync.waiting){sync.waiting=false;syncSoon()}}
}
const newerGame=v=>{const a=String(v||0).split('.').map(Number),b=version.split('.').map(Number);for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0);return false};
// Called whenever the save is written
function syncSoon(){
  const m=syncMeta();if(!m||!syncHere())return;
  clearTimeout(sync.timer);sync.timer=setTimeout(()=>syncNow(),Math.max(4000,20000-(Date.now()-sync.last)))
}
// After a reset, or a save loaded from a code, this device no longer follows on from what was synced
function syncWiped(reset){const m=syncMeta();if(m)reset?lostLink('This device was reset, so it stopped syncing. Your synced save is untouched.'):keepMeta({...m,base:null})}
document.addEventListener('visibilitychange',()=>{if(!syncMeta())return;if(document.hidden)syncNow(true);else syncNow()});
window.addEventListener('online',()=>syncNow());
// ---------- On the player card ----------
const syncSays=()=>syncMeta()?{busy:'Syncing...',ok:'Synced',off:'Offline. Will sync later',stale:'Refresh to sync',choose:'Pick a save',wait:'Waiting to sync'}[sync.state]||'Syncing...':'Sync my devices';
const cloudIcon='<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M8 21Q2 21 2 15Q2 10 7 9.500Q9 3 16 3Q23 3 24.500 9Q30 9.500 30 15Q30 21 24 21Z" fill="currentColor" stroke="#101926" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const syncChip=()=>syncHere()?'<button id="syncChip" class="syncChip '+(syncMeta()?sync.state||'busy':'none')+'" data-op="sync">'+cloudIcon+'<span>'+syncSays()+'</span></button>':'';
// ---------- The page ----------
const saveCard=(p,title,op,label,look)=>'<section><small>'+title+'</small><b>Rank '+rankFor(p.lifetime).level+'</b><ul><li>'+p.unlocks.length+(p.unlocks.length===1?' unlock':' unlocks')+'</li><li>'+fmt(p.bits)+' Bits</li><li>Best wave '+(p.stats['max.wave']||0)+'</li><li>'+(p.checkpoint?'A run at wave '+((p.checkpoint.done||0)+1):'No run going')+'</li></ul>'+button(label,op,look)+'</section>';
function syncHTML(){
  const m=syncMeta(),top=closeButton+'<h1 id="panelTitle">Sync my devices</h1>',say=sync.say?'<p class="syncSay" role="status">'+sync.say+'</p>':'';
  if(sync.choice&&m)return top+'<p><b>These are two different saves.</b> Pick the one to use on every device. The other is kept under Older copies.</p><div class="syncPick">'+saveCard(career,'On this device','sync-keep','Use this device\'s save','green')+saveCard(sync.choice.save,'Online','sync-take','Use online save','green')+'</div><div class="row">'+button('Not now','sync-cancel')+'</div>';
  if(sync.old)return top+'<p>Putting one back replaces your save on <b>every</b> device. The save you have now is kept here too.</p><div class="oldList">'+(sync.old.length?sync.old.map(o=>'<div><span><b>'+new Date(o.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</b><small>Rank '+rankFor(o.lifetime).level+' · '+(o.run?'run at wave '+o.run:'no run going')+' · best wave '+o.wave+'<br>'+o.unlocks+(o.unlocks===1?' unlock':' unlocks')+' · '+fmt(o.bits)+' Bits</small></span>'+button(sync.sure==='o'+o.rev?'Press again':'Restore','sync-old'+o.rev,sync.sure==='o'+o.rev?'red':'')+'</div>').join(''):'<p>No older copies yet.</p>')+'</div>'+say+'<div class="row">'+button('Back','sync-back')+'</div>';
  if(!m){
    const from=sync.link;
    return top+'<p>Play on your phone and your computer with the same character. No email, no password.</p>'+say+'<div class="desk syncDesk"><section><h3>'+(from?'Link this device':'I have a code')+'</h3><p>'+(from?'Only do this with a code from your own device.':'Type or paste the code from your other device.')+'</p><input id="syncCode" maxlength="140" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE-FGHJK-LMNPQ-RSTUV" aria-label="Sync code" value="'+(from?spaced(from):'')+'">'+button(sync.busy?'Linking...':'Link this device','sync-link','green',sync.busy)+(from?button('Copy the code instead','sync-copy','blue')+'<small>Playing from your Home Screen? Copy the code, open the app and paste it there.</small>':'')+'</section>'+
      (from?'':'<section><h3>First device</h3><p>Start here on the device with the save you want to keep.</p>'+button(sync.busy?'One moment...':'Start syncing','sync-start','gold',sync.busy)+'<small>Your game save is kept online, under a long random code. Nothing else about you is.</small></section>')+'</div>'
  }
  const when=m.done?new Date(m.done).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
  return top+'<p class="syncNow '+sync.state+'">'+cloudIcon+'<b>'+syncSays()+'</b>'+(when?'<span>Last synced '+when+'</span>':'')+'</p>'+say+(career.owe?'<p class="syncOwe">You owe <b>'+fmt(career.owe)+' Bits</b>, because more was spent on two devices than you had. What you earn next pays it off.</p>':'')+
    '<div class="syncCard'+(sync.shown?'':' shut')+'">'+(sync.shown?'<canvas id="syncQR"></canvas><div><p>Scan this with your other device, or type the code there.</p><b class="theCode">'+spaced(m.code)+'</b><p><small>Anybody with this code can use your save, so keep it to yourself.</small></p>'+button('Copy the code','sync-copy','blue')+button('Hide','sync-hide')+'</div>':'<div><p>To add another device, open this page there and enter your code.</p>'+button('Show my code','sync-show','gold')+'</div>')+'</div>'+
    '<div class="row syncRow">'+button('Sync now','sync-now','green',sync.busy)+button('Older copies','sync-olds')+button(sync.sure==='new'?'Press again to disconnect them':'Disconnect other devices','sync-new',sync.sure==='new'?'red':'')+button('Stop on this device','sync-stop')+button(sync.sure==='del'?'Press again to delete':'Delete online save','sync-delete',sync.sure==='del'?'red':'padOption')+'</div>'
}
function paintSync(){const el=$('syncQR'),m=syncMeta();if(el&&m&&typeof el.getContext==='function')paintQR(el,location.origin+location.pathname+'#sync='+m.code)}
async function syncAction(op){
  audioInit();const what=op.slice(5),m=syncMeta(),sure=sync.sure;sync.sure='';
  if(op==='sync'){sync.say='';sync.old=null;sync.shown=false;setOverlay('sync');if(m)syncNow();return}
  if(sync.busy&&['start','link','keep','take','new','delete'].includes(what))return;
  if(what==='cancel'){if(sync.choice&&!m?.base)lostLink('This device is not linked. Nothing was changed.');sync.choice=null}
  if(what==='show'){sync.shown=true;sync.say=''}if(what==='hide')sync.shown=false;if(what==='back')sync.old=null;
  if(what==='now')return syncNow();
  if(what==='copy'){const code=m?.code||sync.link;try{await navigator.clipboard.writeText(spaced(code));sync.say='Copied.'}catch{sync.say='Press and hold the code to copy it.'}}
  if(what==='stop'){keepMeta(null);sync.choice=null;sync.shown=false;sync.state='';sync.say='This device has stopped syncing. Your save is still here, and online.'}
  if(what==='new'&&sure!=='new'){sync.sure='new';return renderPanel()}
  if(what==='delete'&&sure!=='del'){sync.sure='del';return renderPanel()}
  const o=/^old(\d+)$/.exec(what);if(o&&sure!=='o'+o[1]){sync.sure='o'+o[1];return renderPanel()}
  if(!['start','link','keep','take','new','delete','olds'].includes(what)&&!o)return renderPanel();
  const typed=$('syncCode')?.value;sync.busy=true;sync.say='';renderPanel();let after=false;
  try{
    keepLog();syncCareer();const mine=JSON.parse(canon(career));
    if(what==='start'){
      const r=await ask('POST','/sync',null,{save:mine,v:version});if(r.status===429)sync.say='Too many new codes from here. Try again in an hour.';else if(r.status!==200)throw 0;
      else{if(!keepMeta({code:r.code,rev:r.rev,era:r.era,base:mine,done:Date.now()}))sync.say='This browser will not keep anything, so it cannot sync.';sync.state='ok';sync.say='Syncing is on. Press Show my code to add your other device.'}
    }
    if(what==='link'){
      const code=plainCode(typed||sync.link);if(code.length!==20)sync.say='A code is 20 letters.';
      else{
        const r=await ask('GET','/sync',code);if(r.status===404||r.status===410)sync.say='There is no save with that code. Check it and try again.';else if(r.status!==200)throw 0;
        else if(newerGame(r.v))sync.say='Refresh this page first. Your other device has a newer version of the game.';
        else{
          sync.link='';const theirs=readProfile(r.save),same=canon(theirs)===JSON.stringify(mine);
          if(same||freshSave(career)){keepMeta({code,rev:r.rev,era:r.era,base:JSON.parse(canon(theirs)),done:Date.now()});sync.state='ok';if(!same)takeSave(theirs);sync.say='Linked. This device now has your synced save.'}
          else{keepMeta({code,rev:r.rev,era:r.era,base:null});sync.choice={save:theirs,rev:r.rev,era:r.era};sync.state='choose'}
        }
      }
    }
    if((what==='keep'||what==='take')&&sync.choice&&m){
      const c=sync.choice,theirs=JSON.parse(canon(c.save));
      // This device's save goes up either way, so whichever is not picked can be found again
      let r=await ask('PUT','/sync',m.code,{save:mine,rev:c.rev,v:version,swap:true});
      if(r.status===409){sync.choice={save:readProfile(r.save),rev:r.rev,era:r.era};sync.say='Your other device has just played on. Have another look.'}
      else if(r.status!==200)throw 0;
      else{
        if(what==='take'){r=await ask('PUT','/sync',m.code,{save:theirs,rev:r.rev,v:version,swap:true});if(r.status!==200)throw 0}
        const now=what==='take'?theirs:mine;if(what==='take')takeSave(now);keepMeta({...m,rev:r.rev,era:r.era,base:now,done:Date.now()});sync.choice=null;sync.state='ok';sync.say='Done. Every device will use this one.'
      }
    }
    if(what==='olds'&&m){const r=await ask('GET','/sync/old',m.code);if(r.status!==200)throw 0;sync.old=r.list}
    if(o&&m){
      const r=await ask('GET','/sync/old?at='+o[1],m.code);if(r.status!==200)throw 0;const p=JSON.parse(canon(r.save)),w=await ask('PUT','/sync',m.code,{save:p,rev:m.rev,v:version,swap:true});
      if(w.status===409){sync.say='Another device has just synced. Try again.';after=true}else if(w.status!==200)throw 0;
      else{takeSave(p);keepMeta({...m,rev:w.rev,era:w.era,base:p,done:Date.now()});sync.old=null;sync.state='ok';sync.say='That copy is back, on every device.'}
    }
    if(what==='new'&&m){const r=await ask('POST','/sync/code',m.code,{save:mine,v:version});if(r.status!==200)throw 0;keepMeta({...m,code:r.code});sync.shown=true;sync.say='Here is your new code. Your other devices need it to carry on syncing.'}
    if(what==='delete'&&m){const r=await ask('DELETE','/sync',m.code);if(r.status!==200&&r.status!==410)throw 0;lostLink('The online save is deleted. Everything is still on this device.')}
  }catch{sync.say='No connection to the sync service. Nothing was changed.'}
  sync.busy=false;if(overlay==='sync')renderPanel();if(after)syncNow()
}
// A scanned code arrives after the #, which is never sent to any server. It is taken out of the address at once.
function syncArrive(){
  const code=/#sync=/.test(location.hash)?plainCode(location.hash):'';if(!code)return;
  history.replaceState(null,'',location.pathname+location.search);if(code.length!==20||!syncHere())return;
  if(syncMeta()?.code===code)return;sync.link=code;if(syncMeta())sync.say='This device is already linked to another save. Stop syncing here first if you want to change it.';
  setOverlay('sync')
}

// ---------- counts.js ----------
// ---------- Anonymous stats ----------
// One short message when a run ends, to help balance the game. No name, no id, no save, nothing about the device but phone or computer.
// It is never kept or sent again if it does not arrive, and nothing in the game waits for it.
const countKey='corpsecontrol.count.v1',toldKey='corpsecontrol.told.v1';
const countHere=()=>syncHere(),askedNot=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';
const wasTold=()=>{try{return localStorage.getItem(toldKey)==='1'}catch{return false}};
const setTold=()=>{try{localStorage.setItem(toldKey,'1')}catch{}};
const countsOn=()=>countHere()&&settings.stats==='on'&&!askedNot()&&wasTold();
const newCount=run=>({run,by:{},used:[],nukes:0,time:0,frames:0,slow:0,cause:-1});
let countNow=null,countStop=false,countSkip='';
// Only on this device, so a refresh in the middle of a run does not lose half of it
function countFor(run){
  if(countNow?.run===run)return countNow;
  let old=null;try{old=JSON.parse(localStorage.getItem(countKey))}catch{}
  const n=v=>Number.isFinite(v)&&v>=0?v:0,plain=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
  countNow=newCount(run);if(old&&old.run===run){for(const k of ['nukes','time','frames','slow'])countNow[k]=n(old[k]);countNow.by=plain(old.by);countNow.used=Array.isArray(old.used)?old.used.filter(i=>guns[i]):[]}
  return countNow
}
const keepCount=()=>{if(countNow)try{localStorage.setItem(countKey,JSON.stringify(countNow))}catch{}};
const countRun=()=>coop?'duo:'+coop.run:'solo:'+career.runs;
// In duo your partner has to be happy with it too. The guest tells the host, and silence means no
const mateAgrees=()=>!coop||coop.mateCounts===true;
function countTell(){if(coop?.guest)coop.tell({t:'ct',v:countsOn()})}
const countable=()=>countHere()&&!practice&&!coop?.guest;
// Nothing is noted down, not even on this device, without a yes. A run counts from its first wave or not at all,
// so one that was partly played without a yes is left out completely.
function countForget(){countNow=null;try{localStorage.removeItem(countKey)}catch{}}
function countDrop(){countForget();countSkip=countRun()}
function countReady(){
  if(!countable())return false;const run=countRun();
  if(!countsOn()||!mateAgrees()){if(countNow||countSkip!==run)countDrop();return false}
  if(countSkip===run)return false;if(countNow?.run===run)return true;
  let kept=false;try{kept=JSON.parse(localStorage.getItem(countKey))?.run===run}catch{}
  if(kept||game.wave<=1&&!game.done)return true;
  countDrop();return false
}
function countEvent(kind,d){
  if(game.mode==='ready'||!countReady())return;
  if(kind==='kill'&&d.id>=0&&guns[d.id]){
    const k=countFor(countRun()),w=game.wave,row=k.by[w]||(k.by[w]={});row[d.id]=(row[d.id]||0)+Math.round(d.z.hpMax||1);if(!k.used.includes(d.id))k.used.push(d.id);
    for(const old of Object.keys(k.by))if(+old<w-4)delete k.by[old]
  }
  if(kind==='over'){const z=[...game.enemies].sort((a,b)=>a.x-b.x)[0];countFor(countRun()).cause=z?z.type:-1}
  if(kind==='counted'&&game.wave>30)countFor(countRun()).nukes++;
  if(kind==='clear'||kind==='over')keepCount()
}
function countFrame(dt){if(game.mode!=='fight'||document.hidden||!countReady())return;const k=countFor(countRun());k.time+=Math.min(.1,dt);k.frames++;if(dt>.034)k.slow++}
const countBand=(n,steps)=>{let i=0;while(i<steps.length&&n>=steps[i])i++;return i};
// Everything there is to send, and nothing else
function countMessage(lost){
  const k=countFor(countRun()),g=game,wave=Math.min(999,lost?g.wave:g.done),total={};
  for(const row of Object.values(k.by))for(const [id,n] of Object.entries(plainRow(row)))total[id]=(total[id]||0)+n;
  const best=Object.entries(total).sort((a,b)=>b[1]-a[1])[0],steps=perks.reduce((n,p)=>n+perkLevel(career.unlocks,p.key),0)/(perks.length*3),fps=k.time?k.frames/k.time:60;
  return {schema:1,version,mode:coop?'duo':g.daily?'daily':'solo',device:touch?'phone':'computer',wave,outcome:lost?'lost':'ended',minutes:countBand(k.time/60,[5,10,15,20,30,45,60]),cause:lost?k.cause:-1,guns:[...k.used].sort((a,b)=>a-b),mainGun:best?+best[0]:-1,prototypes:[],nukes:Math.min(99,k.nukes),cashLeft:countBand(g.cash,[1000,5000,10000,25000,50000]),progression:steps===0?0:countBand(steps,[.0001,.34,.67]),performance:fps>=50&&k.slow<k.frames*.05?'smooth':fps>=28?'choppy':'poor'}
}
const plainRow=o=>Object.fromEntries(Object.entries(o||{}).filter(([id,n])=>guns[id]&&Number.isFinite(n)));
function countEnd(lost){
  try{
    if(!countReady())return;
    const m=countMessage(lost);countForget();if(countStop||m.wave<1)return;
    // Sent as plain text, so the browser does not need to ask first. The answer only matters if it says stop
    fetch(coBase+'/count',{method:'POST',body:JSON.stringify(m),keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{if(r.status===410)countStop=true},()=>{})
  }catch{}
}
// ---------- What the player sees ----------
const countNote=()=>countHere()&&settings.stats==='on'&&!askedNot()&&!wasTold()?'<div class="countNote" role="status"><p><b>Help us balance Corpse Control</b>When a run ends, we send gameplay stats such as your wave, weapons and performance. No names or player IDs. You can turn this off at any time in Settings.</p><div>'+button('Keep on','count-ok')+button('What is sent','count-show')+button('Turn off','count-off')+'</div></div>':'';
const countWords={minutes:['under 5','5 to 10','10 to 15','15 to 20','20 to 30','30 to 45','45 to 60','over 60'],cashLeft:['under $1k','$1k to $5k','$5k to $10k','$10k to $25k','$25k to $50k','over $50k'],progression:['none','some','many','most']};
function countsHTML(){
  const rows=[['Game version',version],['Mode','solo, duo or daily'],['Device','phone or computer, nothing more'],['Wave you reached','34'],['How it ended','lost, or you ended it'],['Fighting time','20 to 30 minutes'],['What got through',kinds[3].name],['Guns you got kills with',[0,5,8].map(i=>guns[i].name).join(', ')],['Your main gun at the end',guns[5].name],['Prototypes used','none'],['Nukes used after wave 30','2'],['Cash left','$1k to $5k'],['Perks owned','none, some, many or most'],['How smoothly it ran','smooth, choppy or poor']];
  const on=settings.stats==='on'&&!askedNot(),asking=on&&!wasTold();
  return closeButton+'<h1 id="panelTitle">Anonymous stats</h1><p>One short message when a run ends. It is added to daily totals and then thrown away, and the totals are deleted after 400 days. In duo, nothing is sent unless you both have this on.</p><div class="countRows">'+rows.map(r=>'<div><span>'+r[0]+'</span><b>'+r[1]+'</b></div>').join('')+'</div><p><b>Never in it:</b> your name, any ID, your save, sync code or location. Like any website, our host can see your internet address and browser when a message arrives. Your address is used to stop spam: it is held in memory for up to an hour, and never added to the stats.</p><p class="countOn '+(on?'on':'')+'">'+(asking?'Nothing is sent until you choose.':'Stats are <b>'+(on?'on':'off')+'</b>.')+(askedNot()?' Your browser asks sites not to track you, so they stay off.':'')+'</p><div class="row">'+(asking?button('Keep on','count-ok')+button('Turn off','count-off'):(askedNot()?'':button(on?'Turn off':'Turn on',on?'count-off':'count-on'))+button('Done','count-done','green'))+'</div>'
}
function countAction(op){
  if(op==='count-show'){return setOverlay('counts')}
  if(op==='count-off'||op==='count-on'){settings.stats=op.slice(6);saveSettings();setTold();countTell();if(op==='count-off')countDrop();if(overlay==='counts')return renderPanel()}
  if(op==='count-ok'){setTold();countTell()}
  setOverlay('menu')
}

// ---------- main.js ----------
const $=id=>document.getElementById(id), field=$('field'), stage=$('stage'), panel=$('panel');
let screenCtx,background=document.createElement('canvas'),foreground=document.createElement('canvas');
let touch=wantsTouch(), rotated=false, overlay='', tab='guns',overButton=false;
let mendHeld=false;
let viewDpr=1,rightPointer=null,leftPointer=null,fireHeld=false,spaceHeld=false,queued=false,move={x:0,y:0},keys=new Set();
let savedBest=0,muted=false;
try{savedBest=Number(localStorage.getItem('corpsecontrol.best'))||0;muted=localStorage.getItem('corpsecontrol.mute')==='yes'}catch{}
let ac,noise,master;
function audioInit(){
  if(muted)return;
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)();
      // Everything goes through one limiter, so a nuke is loud without crackling.
      master=ac.createDynamicsCompressor();master.threshold.value=-10;master.ratio.value=8;master.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate*.52,ac.sampleRate);
      const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    }
    wakeAudio()
  }catch{}
}
// Phones stop the sound for calls and the lock screen, and only start it again when asked.
function wakeAudio(){if(ac&&!muted&&ac.state!=='running')ac.resume()?.catch?.(()=>{})}
function fx(freq,end,level,duration,type='sine',delay=0){
  level*=loud('volume');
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
  gain.connect(master);src.start(t);src.stop(t+duration+.01)
}
// Many of the same thing at once should sound like one.
const heard={};
function once(key,ms){const now=performance.now();if(now-(heard[key]||0)<ms)return false;heard[key]=now;return true}
function shotSound(id,done){
  if(sillySound[id])return sillySound[id](done);
  switch(id){
    case 9:fx(4200,120,.6,.3,'noise');fx(128,32,.3,.27,'triangle');fx(1500,500,.09,.07,'noise',.3);fx(900,400,.09,.07,'noise',.42);break;
    case 10:fx(4600,170,.42,.17,'noise');fx(150,40,.2,.17,'triangle');break;
    case 11:fx(340,92,.24,.17,'triangle');fx(2600,500,.16,.08,'noise');break;
    case 12:fx(1500,230,.13,.2);fx(660,170,.05,.17,'square');fx(2300,900,.05,.1,'sine',.05);break;
    case 13:fx(230,85,.075,.14,'sawtooth');fx(7000,2400,.2,.11,'noise');break;
    case 14:fx(560,330,.12,.13,'sawtooth');fx(470,270,.1,.14,'sawtooth',.09);fx(900,120,.26,.2,'noise');break;
    case 15:fx(5200,90,.66,.34,'noise');fx(150,30,.32,.3,'triangle');break;
    case 16:fx(4800,160,.5,.24,'noise');fx(120,40,.22,.2,'triangle');fx(1300,600,.07,.05,'noise',.17);fx(800,1300,.06,.05,'noise',.25);break;
    default:if(gunVoice[id])return gunVoice[id](.95+Math.random()*.1);fx(5400,210,.45,.18,'noise');fx(147,36,.22,.18,'triangle')
  }
}
function eventFX(kind,d){
  countEvent(kind,d);
  if(coop&&coop.event(kind,d))return;
  if(coop)bookDuo(kind,d);
  if(!coop&&!practice)tracker.on(kind,d,game);
  lessonEvent(kind,d);
  eventNews(kind,d);
  switch(kind){
    case 'shot':
      flashShot(d);shotSound(d.g.id,d.done);
      if(d.done&&once('toast',200))pop(d.x,d.y-40*game.scale,d.done===1?'GOLDEN!':'BURNT',d.done===1?'#ffd257':'#ff8a5a',24,.6);
      if(d.g.charged&&once('bolt',45)){fx(2100,240,.075,.17,'sawtooth');fx(1250,130,.05,.2,'square');fx(3100,900,.05,.09,'sine',.02)}
      if(setsOn.has('duck')&&once('quack',120)){fx(620,380,.075,.09,'sawtooth');fx(520,310,.06,.1,'sawtooth',.07)}
      break;
    case 'impact':
      hitEffect(game,d);firsts(d);if(!d.first&&!d.kill)break;
      if(d.shield||d.plate){fx(1900,900,.08,.09,'square');fx(2700,2500,.03,.16,'triangle')}
      else if(d.helmet){fx(1500,1380,.12,.3,'triangle');fx(2870,2700,.05,.24,'sine');fx(2600,500,.12,.07,'noise')}
      else if(d.head){fx(1500,300,.2,.09,'noise');if(d.kill)killBell();else fx(790,366,.1,.12)}
      else{fx(620,130,.22,.1,'noise');fx(170,80,.09,.08,'triangle')}break;
    case 'cash':pop(d.x,d.y,'+'+CASH(d.n),'#c3ff56',30);if(once('cash',45))fx(1180,1670,.055,.12,'sine',.045);break;
    case 'loading':fx(900,100,.18,.135,'noise');if(game.outfit.body==='duck')quack(.12);if(game.outfit.body==='trench')for(let i=0;i<3;i++)quack(.1+i*.11,.8+i*.15);if(game.outfit.body==='box'){relabel();fx(1700,500,.16,.1,'noise',.2)}if(game.outfit.body==='vend'){dropCrisps(game);fx(260,120,.16,.12,'square',.15);fx(900,500,.1,.1,'noise',.22)}break;
    case 'equip':case 'loaded':if(kind==='equip')saveRun();fx(3200,720,.14,.095,'noise');fx(1600,480,.18,.11,'noise',.07);break;
    case 'wall':
      fx(500,45,.48,.28,'noise');fx(96,38,.16,.21);shake=d.broken?5:2;
      burst(game.line,game.foot(d.i)-27,d.broken?21:6,['#ffc865','#e48d47','#803e35']);
      if(d.broken){pop(game.line-70*game.scale,game.foot(d.i)-128*game.scale,'BREACH!','#ff874f',35,1.4);fx(270,94,.075,.52,'sawtooth')}
      break;
    case 'sold':saveRun();fx(1430,860,.08,.16);fx(1990,1600,.05,.22,'sine',.08);break;
    case 'buy':if(d?.cost>0&&game.cash===0&&!lessonOn())found('calc');if(d.what==='wall')builtWall=true;saveRun();fx(860,1430,.09,.22);fx(1600,1990,.04,.19,'sine',.09);break;
    case 'start':
      fx(190,60,.24,.28,'triangle');fx(760,130,.28,.23,'noise');
      if(!game.fin)announce(d>30&&!game.bossWave(d)?shifts[shiftKey(game,d)].name+'!':game.event?eventList[game.event].name+'!':game.bossWave(d)?'Boss wave!':isRush(d)?'Stampede!':debut[d]?zombieNames[debut[d]]+' incoming!':'Wave '+d);
      if(game.event==='dark'){fx(320,40,.3,.7,'sawtooth');fx(120,60,.2,.9,'square',.1)}
      if(game.event&&!stat('ev.'+game.event)){tracker.add('ev.'+game.event);toast('Something is up',eventList[game.event].name,eventList[game.event].tip)}
      if(!game.bossWave(d)&&newcomers[debut[d]]&&!stat('met.'+debut[d])){tracker.add('met.'+debut[d]);toast('New zombie',...newcomers[debut[d]])}
      break;
    case 'boss':bossArrives(d.z);shake=5;fx(95,38,.34,1.1,'sawtooth');fx(300,60,.3,.8,'noise');break;
    case 'roar':fx(150,52,.24,.75,'sawtooth');fx(420,90,.2,.5,'noise');break;
    case 'scream':ring(d.x,d.y,300*game.scale,'#ff6f8e',.7,8);ring(d.x,d.y,190*game.scale,'#ffd0dc',.5,5);fx(820,1650,.07,.5,'sawtooth');fx(1240,2100,.04,.45,'square',.04);break;
    case 'lift':fx(300,520,.12,.25,'square');fx(620,700,.05,.1,'square',.2);break;
    case 'lob':fx(420,190,.12,.3,'triangle');fx(1500,500,.12,.18,'noise');break;
    case 'bricked':
      burst(d.x,d.y,12,['#c9593f','#ec8a68','#8f3a2c'],220);fx(900,120,.28,.18,'noise');
      if(d.hit){shake=5;pop(d.x,d.y-140*game.scale,'BONK!','#ffb45e',34,.9);if(game.coins.some(o=>o.mine))pop(d.x,d.y-112*game.scale,'Pick it up!','#b5f252',19,1.3);fx(210,60,.3,.3,'triangle');fx(1100,700,.07,.5,'sine',.05)}else if(Math.hypot(game.player.x-d.x,game.player.y-d.y)<150*game.scale)pop(game.player.x,game.player.y-130*game.scale,'DODGED','#b5f252',22,.7);break;
    case 'hammer':for(let i=0;i<6;i++)fx(1700,900,.05,.05,'square',i*.45);break;
    case 'built':burst(d.x,d.y-40,10,['#d9a25a','#94632f'],160);fx(260,110,.2,.16,'square');fx(900,200,.18,.14,'noise');break;
    case 'plank':burst(d.x,d.y,d.down?22:4,['#d9a25a','#c08443','#94632f'],d.down?260:150);if(d.down){pop(d.at.x,game.foot(d.at.lane)-104*game.scale,'TIMBER!','#ffd257',24,.8);fx(300,60,.24,.3,'noise');fx(200,70,.14,.2,'square')}else if(once('plank',50))fx(620,240,.12,.07,'square');break;
    case 'dig':fx(700,90,.2,.6,'noise');pop(d.z.x,game.foot(d.z.lane)-90*game.scale,'GOING DOWN','#e0b27a',20,.8);break;
    case 'mound':fx(150,320,.16,.35,'square');fx(740,740,.09,.12,'square',.35);fx(740,740,.09,.12,'square',.6);pop(d.z.x,game.foot(d.z.lane)-104*game.scale,'BEHIND YOU!','#ff8a7a',26,1.3);break;
    case 'climb':burst(d.z.x,game.foot(d.z.lane),16,['#8a6238','#b58450','#5d4024'],230);fx(500,140,.24,.3,'noise');break;
    case 'spit':if(d.cleaver){fx(700,260,.09,.2,'triangle');fx(2400,700,.1,.2,'noise');break}fx(520,190,.12,.2,'triangle');fx(1500,300,.1,.16,'noise');break;
    case 'splash':burst(d.x,d.y,10,d.cleaver?['#fff','#c8d6e2','#8b4d2f']:['#c9ff4a','#8fd42a','#f3ffb0'],150);if(d.shot){hitmark=.15;markColor=d.cleaver?'#dfe8f4':'#d8ff6a';pop(d.x,d.y-20,d.cleaver?'DEFLECTED!':'NOT TODAY!',markColor,22,.6)}if(d.cleaver)fx(2300,700,.12,.22,'square');else fx(1300,220,.17,.2,'noise');break;
    case 'blast':{
      lastBlast={x:d.x,y:d.y};
      const [edge,bits,jolt]=d.id===12?['#7dffcf',['#7dffcf','#e4fff6','#3fc79a','#b6ff5a'],2.1]:d.id===14?['#ffe14d',['#ffe14d','#fff6b0','#ff8c28'],3]:d.id===11?['#ff8a4a',['#ff8a4a','#ffe07a','#dfe8f4'],2.4]:d.by==='item'?['#ffb14a',['#ff9b3d','#ffe07a','#fff3c4','#5b5148'],6]:['#ffb14a',['#ff9b3d','#ffe07a','#c79bd0','#8a5f9c'],5];
      ring(d.x,d.y,d.r,edge,.42,jolt>2?16:9);burst(d.x,d.y,jolt>2?26:9,bits,jolt>2?330:210);if(d.by==='item')glowUp(d.x,d.y,d.r);
      shake=Math.max(shake,jolt);if(!once('blast'+d.by+d.id,60))break;
      if(d.id===12){ring(d.x,d.y,d.r*.55,'#eafff4',.22,20);fx(820,120,.2,.26,'triangle');fx(1900,300,.07,.2,'sawtooth');fx(150,48,.2,.3,'sine');break}
      fx(900,40,jolt>4?.5:.34,.5,'noise');fx(130,34,jolt>4?.3:.2,.45,'triangle');break
    }
    case 'zap':lightning(d.points);fx(6000,1500,.13,.13,'noise');fx(1300,300,.03,.12,'sawtooth');break;
    case 'tracer':lightning([[d.x,d.y],[d.X,d.Y]],d.sentry?'#fff1b8':'#ffe07a',d.sentry?.04:.06);bolts[bolts.length-1].straight=true;burst(d.X,d.Y,2,['#ffe07a','#fff'],120);if(once('turret',90))fx(3600,300,.12,.09,'noise');break;
    case 'fire':burst(d.x,d.y,24,['#ff6a2c','#ffd84f','#fff3a8'],300);fx(1800,120,.36,.8,'noise');fx(3200,1200,.12,.3,'noise');break;
    case 'used':usedKit(d);break;
    case 'mend':{
      const y=game.foot(d.lane)-game.row*.4;
      if(d.broke){if(once('nomend',900)){pop(game.line-40,y-30,'NO CASH','#ff8a6a',20,.8);fx(210,150,.09,.16,'square')}break}
      game.dent[d.lane]=.09;burst(game.line,y,5,['#e8c48a','#c99050','#8a5a34'],120);pop(game.line-30,y-26,'-'+CASH(d.cost),'#ffd27a',18,.5);
      fx(420,130,.24,.11,'noise');fx(150,88,.13,.09,'triangle');if(d.done){fx(560,840,.08,.16,'triangle',.08);pop(game.line,y-54,'FIXED','#b5f252',24,.8)}break
    }
    case 'pet':
      pop(d.z.x+20,game.foot(d.z.lane)-66*game.scale,{15:'GOOD ZOMBIE',30:'STILL HUNGRY?',45:'NEARLY A FRIEND',60:'BEST FRIENDS'}[d.t],'#ff9ad0',24,1.8);fx(660+d.t*6,990+d.t*9,.05,.3,'sine');break;
    case 'charged':chargeUp(d);break;
    case 'gold':burst(d.x,d.y,34,['#ffe27a','#ffb52b','#fffbe0'],330);ring(d.x,d.y,120*game.scale,'#ffe27a',.6,12);announce('Fool\'s gold! +'+CASH(d.n));[1047,1319,1568,2093,2637].forEach((f,i)=>fx(f,f,.055,.34,'sine',i*.06));break;
    case 'graze':
      nudged[d.i]=.35;burst(d.x,d.y,7,{graveyard:['#ffd0c4','#ff6a4a'],beach:['#fff4d8','#ff6f61'],disco:['#fff','#ff9ad0','#8fe8ff'],camp:['#6b8f3f','#f2ead0'],ball:['#dff3ff','#e0b64f'],pond:['#dff6ff','#ffd93b'],glitch:['#e63cff','#0e0b18','#fff']}[d.place],170);
      fx(1500+d.n*170,1100+d.n*170,.07,.16,'triangle');if(d.place==='pond'){fx(640,380,.08,.12,'sawtooth')}break;
    case 'sight':
      sceneAt=game.time;scenePlace=d.place;shake=Math.max(shake,4);
      announce({graveyard:'Blood moon! Double cash',beach:'Tidal wave!',disco:'Everybody dance!',camp:'Air drop!',ball:'Mind your heads!',pond:'Ducks in a row! Rapid fire',glitch:'The zombies are not responding'}[d.place]);
      fx(180,60,.3,.9,'triangle');[523,659,784,1047].forEach((f,i)=>fx(f,f*1.01,.06,.4,'triangle',.05+i*.09));if(d.place==='beach')fx(700,2400,.35,1.3,'noise');if(d.place==='pond')for(let i=0;i<4;i++)fx(640-i*40,380,.08,.12,'sawtooth',i*.13);break;
    case 'skint':if(once('skint',600)){pop(d.x,d.y-130*game.scale,'INSUFFICIENT FUNDS','#ff8a6a',22,1);fx(1200,1150,.06,.08,'square');fx(300,180,.1,.3,'sawtooth',.1)}break;
    case 'banana':burst(d.x,d.y,16,['#ffe14d','#fff6b0','#6b4a26'],210);ring(d.x,d.y,60*game.scale,'#ffe14d',.5,7);pop(d.x,d.y+38*game.scale,'FRUIT FOUND','#ffe14d',24,1.4);[660,880,1100].forEach((f,i)=>fx(f,f*1.02,.07,.22,'triangle',i*.09));break;
    case 'petsave':petBlocks(d);break;
    case 'drain':drainHit(d);break;
    case 'returned':{const n=$('ammoBack');n.classList.remove('go');void n.offsetWidth;n.classList.add('go');n.onanimationend=()=>n.classList.remove('go');if(once('returned',60)){fx(3400,3250,.075,.16,'triangle');fx(5100,4900,.035,.1,'sine',.012);fx(2300,2250,.045,.09,'triangle',.055)}break}
    case 'insured':pop(game.player.x,game.player.y-138*game.scale,'COMBO SAVED!','#7fd0ff',30,1.2);ring(game.player.x,game.player.y-50*game.scale,70*game.scale,'#7fd0ff',.45,7);fx(620,1240,.11,.2,'triangle');fx(1240,1240,.06,.18,'sine',.12);break;
    case 'panic':announce('Everybody panic!');ring(d.x,d.y-40*game.scale,230*game.scale,'#a9e6ff',.6,12);for(let i=0;i<4;i++)fx(i%2?620:880,i%2?620:880,.1,.13,'square',i*.14);break;
    case 'stubborn':fx(180,320,.2,.3,'square');fx(700,1400,.1,.3,'triangle',.08);shake=4;break;
    case 'slip':pop(d.z.x,game.foot(d.z.lane)-118*game.scale,'WHOOPS','#ffe14d',22,.8);fx(500,1500,.13,.2,'sine');fx(420,90,.16,.22,'triangle',.2);break;
    case 'bump':if(once('bump',60)){pop(d.x,d.y-60*game.scale,d.both?'DOUBLE KO':'BONK','#ffb0a0',d.both?28:22,.7);fx(260,80,.24,.14,'triangle');fx(1200,300,.14,.08,'noise')}break;
    case 'coin':pop(d.x,d.y-40*game.scale,'+'+CASH(d.n),'#b5f252',26,.9);fx(988,988,.07,.09,'square');fx(1319,1319,.07,.24,'square',.08);break;
    case 'stocked':if(once('stock',300)){fx(1500,700,.05,.07,'noise');pop(game.player.x,game.player.y-120*game.scale,d.g.name+' ready','#c9d8ea',17,.8)}break;
    case 'spared':ring(d.z.x,game.foot(d.z.lane)-40,120*game.scale,'#ffb1d0',.6,10);announce('Nine lives! Eight left');fx(520,1050,.11,.28,'triangle');fx(1050,560,.09,.4,'triangle',.26);break;
    case 'faded':pop(game.player.x,game.player.y-130*game.scale,effectNames[d.key]+' over','#d5e2ef',22,1);fx(620,310,.07,.25,'triangle');break;
    case 'peek':fx(1050,1400,.022,.14);fx(1250,980,.022,.16,'sine',.17);break;
    case 'bear':
      burst(d.x,d.y,16,['#8a5533','#d6a377','#ffdf62'],200);ring(d.x,d.y,70*game.scale,'#ffdf62',.5,7);pop(d.x,d.y+34*game.scale,d.n>=3?'SLEEP WELL':d.n+' OF 3','#ffdf62',26,1.4);
      [784,988,1175,1568].slice(0,d.n+1).forEach((f,i)=>fx(f,f,.06,.5,'sine',.13*i));break;
    case 'blasted':drop(game,d.z,{blast:true});break;
    case 'broken':pop(d.x,d.y-(d.what==='shield'?40:Math.min(d.y-game.top*.8,150*game.scale)),d.what==='shield'?'SHIELD DOWN!':'ARMOUR OFF!','#a8d4ff',30,1);burst(d.x,d.y,18,['#dfeaf5','#8ea0b3','#5d7085'],260);shake=Math.max(shake,3);fx(2100,240,.2,.4,'square');fx(1500,200,.3,.3,'noise');break;
    case 'cripple':pop(d.z.x,game.foot(d.z.lane)-60,'CRIPPLED!','#ffd27a',22,.7);fx(700,160,.14,.14,'square');break;
    case 'summon':ring(d.z.x,game.foot(d.z.lane)-40,120*game.scale,d.grave?'#59efff':'#ff9ad0',.5,8);fx(d.grave?300:500,d.grave?900:220,.1,.45,'triangle');break;
    case 'fin':finNews(d);break;
    case 'clear':case 'over':
      saveRun();
      if(game.done>savedBest){
        savedBest=game.done;
        try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
      }
      if(kind==='over'){fx(230,35,.26,.81,'triangle');fx(500,60,.37,.5,'noise')}
      else fx(474,1370,.105,.3,'triangle');
      scoreDaily();checkTasks();
      if(kind==='clear'&&game.stall)openStall();else setOverlay(kind==='clear'&&game.offer?'reward':kind);calmClicks(600);break
  }
}
function usedKit({key,x,y}){
  const p=game.player,S=game.scale;
  switch(key){
    case 'pillow':fx(380,760,.07,.3,'sine');fx(900,400,.05,.25,'noise');break;
    case 'grenade':case 'molotov':fx(500,1100,.09,.22,'triangle');fx(1900,700,.1,.2,'noise');break;
    case 'mine':fx(1400,300,.14,.1,'noise');fx(520,760,.07,.12,'square',.08);break;
    case 'combo':pop(p.x,p.y-130*S,'+25 COMBO','#ffcc41',34,1.1);fx(660,1320,.1,.25,'triangle');fx(990,1980,.07,.3,'sine',.1);break;
    case 'freeze':ring(game.W*.7,game.H*.55,game.W*.42,'#bff2ff',.7,26);announce('Frozen solid!');fx(3000,500,.22,.7,'noise');fx(1900,2600,.05,.6,'sine',.05);break;
    case 'ammo':case 'cash':announce(effectNames[key]+'!');fx(520,1040,.1,.25,'triangle');fx(780,1560,.07,.3,'sine',.1);break;
    case 'turret':fx(300,120,.16,.16,'square');fx(1700,500,.2,.16,'noise',.05);fx(880,1180,.05,.14,'square',.2);break;
    case 'car':fx(415,410,.07,.34,'square');fx(523,518,.07,.34,'square');fx(95,170,.18,1.1,'sawtooth');break;
    case 'nuke':nukeLight=1;shake=9;ring(game.W*.7,game.H*.55,game.W*.6,'#ffe9a8',1,46);announce('Nuked!');fx(1400,28,.8,1.9,'noise');fx(90,24,.5,1.7,'triangle');break
  }
}
// Something in the ground has noticed.
function chargeUp({name}){
  const p=game.player,S=game.scale,x=p.x+30*S,y=p.y-55*S,tone=chargeTone(lookOf('trail'));
  lightning([[x+60,-20],[x-26,y*.35],[x+18,y*.7],[x,y]],tone,.5);lightning([[x-90,-20],[x+30,y*.4],[x,y]],'#7dffcf',.38);
  ring(x,y,190*S,tone,.8,18);ring(x,y,110*S,'#7dffcf',.6,10);burst(x,y,46,[tone,'#7dffcf','#ffffff'],420);glowUp(x,y,90*S);shake=Math.max(shake,8);
  announce('Grave charged! '+name);
  fx(70,34,.5,1.5,'sawtooth');fx(3000,90,.6,1.3,'noise');[196,233,294,392,587,784].forEach((f,i)=>fx(f,f*1.5,.09,.32,'sawtooth',.12+i*.07));fx(2400,3600,.05,.9,'sine',.6)
}
// The flash in the middle of an explosion
function glowUp(x,y,r){if(settings.calm==='on')return;flares.push({x,y,t:.16,big:r})}
let game,coop=null;
// What you bring to a run. The daily run is the same for everybody, so perks and bonuses stay at home.
function suitUp(g,daily=!!g.daily){
  daily?g.applyProfile({...career,unlocks:career.unlocks.filter(k=>!k.startsWith('perk.'))}):g.applyProfile(career,buffOf(career))
}
// Bonuses first: the sandbags were saved with them in place. A daily run brings its own rules.
function openRun(){
  game=new Run(eventFX);kitLog={};
  const day=career.checkpoint?.daily;suitUp(game,!!day); // An ordinary run is saved with an empty day
  if(typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day))game.setDaily(day,twistOf(day).rules);
  if(game.resume(career.checkpoint))return true;
  newRun();return false
}
function newRun(day=''){
  const {W,H}=game||{};game=new Run(eventFX);kitLog={};suitUp(game,!!day);
  if(day){game.setDaily(day,twistOf(day).rules);game.equipStart(twistOf(day).start)}else game.equipStart(startWith(career));
  if(W)game.size(W,H)
}
openRun();
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const splash='';
const closeButton='<button id="close" class="square" data-op="close" aria-label="Close">'+icon('exit')+'</button>';
// What you are short by, under or beside a price
const lacks=(cost,have,say=CASH)=>cost>have&&have>0?'<small class="lacks">Need '+say(cost-have)+' more</small>':'';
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
    priorMode=g.mode;stage.classList.toggle('fight',g.mode==='fight');stage.classList.toggle('ranging',!!range);
    $('actions').hidden=g.mode!=='ready';$('hints').hidden=g.mode!=='fight'||settings.hints==='off'||touch&&thumbsUsed===3;
    
    $('load').title=g.mode==='ready'?'Browse weapons':'Reload (R)';
  }
  if(gun!==activeGun||gun.charged&&once('sheen',70)||liveSkins[gun.paint]&&once('live',900)){
    activeGun=gun;gunArt($('weaponArt'),gun);$('load').classList.toggle('charged',!!gun.charged);
  }
  stage.classList.toggle('danger',danger());mendPrompt();finBar();$('panic').hidden=!g.boons.button||g.mode!=='fight';
  put('round',g.wave);put('start','Start wave '+g.wave);put('count',g.waveKills+' / '+g.total);put('balance',CASH(g.cash));
  const percent=(100*g.waveKills/g.total).toFixed(2)+'%';
  if($('progress').dataset.p!==percent){$('progress').dataset.p=percent;$('progress').style.width=percent}
  put('weapon',gun.name);const endless=!!g.active.ammo;put('ammo',gun.money?CASH(g.fee):endless?'∞':g.reload?'Reloading':g.ammo[gun.id]);put('capacity',gun.money?'a shot':endless||g.reload?'':'/ '+gun.mag);
  $('ammo').classList.toggle('reloading',!!g.reload&&!endless);renderKit();renderBoosts();
  const pips=$('insured');if(pips.dataset.n!=g.insured){pips.dataset.n=g.insured;pips.innerHTML='<i></i>'.repeat(g.insured)}pips.classList.toggle('ready',g.combo>=5);$('ammo').classList.toggle('primed',g.prime===gun.id&&!g.reload);
  if(oldCombo!==g.combo){
    put('multiplier','×'+g.combo);put('cashBonus','Cash ×'+Number(comboBonus(g.combo).toFixed(2)));oldCombo=g.combo;
    $('streak').classList.remove('pop');if(g.combo){void $('streak').offsetWidth;$('streak').classList.add('pop')}
  }
}
// Shown beside a damaged section. On a keyboard it floats over the player, on a phone it is a button to hold.
let mendShown='';
// The first headshot and the first headshot kill a new player ever lands. Once each, and quick.
const firstsSeen=new Set();
function firsts(d){
  if(!d.head||practice||stat('headkills')>3)return;
  const S=game.scale,what=d.kill?'kill':'head';if(firstsSeen.has(what)||stat('first.'+what))return;
  firstsSeen.add(what);tracker.add('first.'+what);const {hx,hy,s}=game.pose(d.z);
  // Its own words, not on top of the usual ones
  for(let i=words.length-1;i>=0;i--)if(/^HEADSHOT|^\d+$/.test(words[i].str))words.splice(i,1);
  if(!d.kill)return pop(hx,hy-64*s,'HEADSHOT! 2.5× DAMAGE','#ffd257',30,1.7);
  firstsSeen.add('head');ring(hx,hy,120*S,'#ffd257',.5,12);ring(hx,hy,70*S,'#fff7da',.35,7);burst(hx,hy,30,['#ffd257','#fff7da','#b5f252','#ff8a3a'],360);
  pop(hx,hy-104*s,'HEADSHOT KILL!','#ffd257',42,1.8);pop(hx,hy-66*s,'Combo +1, cash +5%','#b5f252',25,2.2);
  [659,880,1319].forEach((f,i)=>fx(f,f*1.01,.09,.24,'triangle',i*.07));$('streak').classList.add('first');setTimeout(()=>$('streak').classList.remove('first'),900)
}
function mendPrompt(){
  const job=!overlay&&game.fin?finJob(game):null;
  if(job){
    const el=$('mend'),on=game.mending>=0,k=Math.round(Math.min(1,job.k)*100),now='j'+job.what+on+k+touch,big=job.what==='button';
    if(now!==mendShown){mendShown=now;el.hidden=false;el.className='job'+(on?' busy':'');el.innerHTML=(touch?'':'<kbd>F</kbd>')+'<span>'+(big?on?'Keep holding!':'Hold to finish it':on?'Restoring power':'Hold to restore power')+'<small>'+(k?k+'% done':big?'This is the one':'You can still shoot')+'</small></span>'}
    if(!touch){el.style.left=Math.max(150,game.player.x)+'rem';el.style.top=Math.max(150,game.player.y-146*game.scale)+'rem'}else el.style.left=el.style.top='';return
  }
  const lane=overlay?-1:game.mendable(),el=$('mend'),busy=lane>=0&&game.mending>=0;
  const left=lane<0?0:game.wallMax-game.wall[lane],price=lane<0?0:Math.max(1,Math.ceil(game.repairCost(lane)/2));
  const now=lane<0?'':(busy?'b':'a')+(touch?'t':'k')+price;
  if(now!==mendShown){mendShown=now;el.hidden=!now;if(now)el.innerHTML=(touch?'':'<kbd>F</kbd>')+'<span>'+(busy?'Repairing':'Hold to repair')+'<small>'+CASH(price)+' · +'+left+' HP</small></span>';el.className=busy?'busy':''}
  if(now&&!touch){el.style.left=game.player.x+'rem';el.style.top=Math.max(150,game.player.y-146*game.scale)+'rem'}else el.style.left=el.style.top=''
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
  const drawing=common[key]||newModIcons[key]||'<path fill="#ffbf42" d="M29 3 36 19 54 22 41 35 44 52 29 44 13 52 16 35 3 22 21 19Z"/><path d="m29 17-6 13h6l-2 10 9-14h-7z" fill="#344257"/>';
  return '<svg aria-hidden="true" viewBox="0 0 58 58" stroke="#0b1424" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none">'+drawing+'</svg>'
}
const gunNotes={0:'Stand still for a moment and the next shot goes exactly where you point.',3:'Rounds punch through every zombie they kill.',6:'Rounds punch through every zombie they kill.',9:'A blast counts as one shot. Best up close.',10:'A blast counts as one shot. Best up close.',11:'Bolts go through everyone in the way, dead or not.',
  12:'Blast kills never break your combo.',13:'Lightning jumps on from the zombie you hit.',14:'Ducks explode on contact. Blast kills never break your combo.',
  15:'Two barrels, one blast each. Get close.',16:'Slow, steady and pays well. The slick lever lets a kill carry on into the next zombie.',
  18:'Aim for heads. Each one in a row makes your fingers faster.',19:'Hold to toast, let go to serve. Golden goes through everyone, burnt explodes.',20:'Fires your own cash. Headshot kills pay it back, and then some.',21:'Every fifth one leaves a peel. Peels stay when you change gun.',22:'Knocks them back down the lane, into whoever is behind.'};
const gunReady=g=>!g.secret||game.ammo[g.id]!==undefined||!!stat('feat.'+g.secret);
// Armoured and heavy zombies are what ends most runs, so the shop says which guns can deal with them on the next wave.
// The test is a Bruiser, all headshots, in under a second and a half. Guns go out of date, and so does the label.
const heavyTime=(g,w)=>{const n=Math.ceil(healthOf(3,w)/(g.dmg*(g.pellets||1)*2.5)-1e-9);return (n-1)/g.rate+Math.floor((n-1)/g.mag)*g.reload};
const beatsHeavies=g=>game.wave+(game.mode==='clear'?1:0)>=5&&heavyTime(g,game.wave+(game.mode==='clear'?1:0))<1.5;
let secretShelf=false,sellSure=-1;
// Two presses, so nobody sells a gun by accident
function sellPress(id){if(sellSure===id){sellSure=-1;return true}sellSure=id;fx(420,360,.06,.09,'triangle');renderPanel();return false}
function gunCard(id){
  const g=game,gun=g.arsenal[id],owns=g.ammo[id]!==undefined,active=g.gun===gun;
  if(!gunReady(gun)){
    const f=feats.find(f=>f.id===gun.secret);
    return '<div class="card mystery"><header><h3>???</h3><span>Secret weapon</span></header><div class="unknown">?</div><p>'+f.clue+'</p></div>'
  }
  const label=active?'Upgrade':owns?'Equip':CASH(gun.cost)+lacks(gun.cost,g.cash);
  // A gun you own but are not holding can be picked up by clicking anywhere on its card.
  const full=gun.mods.length>5;
  return '<div class="card '+(active?'equipped':owns?'mine':'')+(gun.charged?' charged':'')+'"'+(owns&&!active?' data-op="gun'+id+'"':'')+'><header><div><h3>'+gun.name+'</h3><small>'+(sellSure===id&&(gun.charged||gun.mods.length)?'<b class="lose">You lose '+[gun.mods.length?gun.mods.length+' upgrade'+(gun.mods.length>1?'s':''):'',gun.charged?'its charge':''].filter(Boolean).join(' and ')+'</b>':gun.type)+(sellSure===id?'':gun.charged?' · <b>Charged</b>':full&&!active?' · <b>Max</b>':full?'':gun.mods.length?' · <b>'+gun.mods.length+' of 6</b>':'')+(owns&&id&&!practice&&sellSure!==id&&!gun.charged&&gun.mods.length<6&&beatsHeavies(gun)?' · <b class="heavyText" title="Headshots drop a Bruiser in under 1.5 seconds on the next wave">Beats heavies</b>':'')+'</small></div><span>'+(owns&&id&&!practice?'<button class="sell'+(sellSure===id?' sure':'')+'" data-op="sell-'+id+'" title="A fifth of what the gun and its attachments cost">'+(sellSure===id?'Sure? ':'Sell ')+CASH(g.sellPrice(id))+'</button>':beatsHeavies(gun)?'<i class="heavy" title="Headshots drop a Bruiser in under 1.5 seconds on the next wave">Beats heavies</i>':active?'Equipped':'')+'</span></header><main><canvas data-gun="'+id+'"></canvas>'+(active&&full?'<b class="maxed">Max</b>':button(label,active?'mods':'gun'+id,'act '+(owns?'green':'gold'),!owns&&g.cash<gun.cost))+'</main><div class="stats"><span>DMG <b>'+(gun.pellets?gun.pellets+'×':'')+Number(gun.dmg.toFixed(1))+'</b></span><span>'+(gun.money?'Shot <b>'+CASH(g.fee):'Mag <b>'+gun.mag)+'</b></span><span><b>'+Number(gun.rate.toFixed(2))+'</b>/s</span><span>Cash <b>×'+gun.pay+'</b></span></div></div>'
}
// Before and after for one upgrade, worked out from the real gun rather than written by hand.
const sustained=g=>g.dmg*(g.pellets||1)*(g.splash?1.3:1)*g.mag/(g.mag/g.rate+g.reload);
function upgradeEffect(gun,key){
  const next=game.configure(gun.id,[...gun.mods,key]),num=n=>String(Number(n.toFixed(n<10?2:1))),out=[],line=(name,a,b)=>{if(a!==b)out.push(name+' <b>'+a+' → '+b+'</b>')};
  const by=gun.pellets?gun.pellets+'×':'';
  line('Damage',by+num(gun.dmg),by+num(next.dmg));line('Fire rate',num(gun.rate)+'/s',num(next.rate)+'/s');line('Magazine',gun.mag,next.mag);
  line('Reload',num(gun.reload)+'s',num(next.reload)+'s');line('Spread',num(gun.rest)+'°',num(next.rest)+'°');
  if(gun.pellets)line('Pellets',num(gun.cone)+'°',num(next.cone)+'°');if(gun.splash!==next.splash)line('Blast',Math.round(gun.splash),Math.round(next.splash));line('Jumps',gun.jumps,next.jumps);
  if(!gun.pellets&&!gun.splash&&gun.dmg!==next.dmg){const shots=g=>Math.ceil(kinds[0].hp/g.dmg-1e-9);if(shots(gun)!==shots(next))out.push('Body shots per Walker <b>'+shots(gun)+' → '+shots(next)+'</b>')}
  return out.slice(0,3).join('<i> · </i>')
}
// The one that adds the most damage over time for its price
function bestValue(gun){
  const left=optionsFor(gun.id).filter(m=>!gun.mods.includes(m.key)).map(m=>[m.key,(sustained(game.configure(gun.id,[...gun.mods,m.key]))/sustained(gun)-1)/m.cost]).filter(m=>m[1]>0).sort((a,b)=>b[1]-a[1]);
  return left.length>1&&!gun.money?left[0][0]:''
}
function upgradeHTML(gun){
  const base=buildGun(gun.id),standing=g=>g.braced?.6:1;
  const num=n=>Number(n.toFixed(2));
  const range=g=>num(g.rest*standing(g))+'° – '+num(g.peak*standing(g))+'°';
  const rows=[
    ['Damage',g=>(g.pellets?g.pellets+' × ':'')+num(g.dmg)],['Fire rate',g=>num(g.rate)+'/s'],
    gun.money?['Cost per shot',()=>CASH(game.fee)]:['Magazine',g=>g.mag],['Reload',g=>num(g.reload)+'s'],['Cash per kill',g=>'×'+g.pay],
    ['Standing spread',range],gun.pellets?['Pellet spread',g=>num(g.cone)+'°']:gun.splash?['Blast size',g=>Math.round(g.splash)]:gun.jumps?['Lightning jumps',g=>g.jumps]:['Aim line',g=>Math.round(g.guide/1440*100)+'% of field']
  ];
  const mods=optionsFor(gun.id),pick=bestValue(gun);
  const art='<div class="gunSummary'+(gun.charged?' charged':'')+'"><span class="fitted">'+(gun.charged?'Grave charged · '+gunNames[gun.id]:'Equipped')+'</span><h2>'+gun.name+'</h2><div class="blueprint"><canvas data-gun="'+gun.id+'"></canvas></div>';
  const values=rows.map(([title,read])=>'<div><span>'+title+'</span><b class="'+(read(base)!==read(gun)?'better':'')+'">'+read(gun)+'</b></div>').join('');
  const free=giftOn(),items=mods.map(({key,name,description,cost:list},i)=>{
    const cost=game.price(list),gift=free&&key==='laser',owned=gun.mods.includes(key),change=owned?'':upgradeEffect(gun,key);
    return '<div class="modRow '+(gift?'gift ':'')+(owned?'installed':i===5?'special':'')+'">'+modIcon(key)+'<div><h3>'+name+(key===pick?'<small>Best value</small>':'')+'</h3><span>'+description+'</span>'+(change?'<span class="change">'+change+'</span>':'')+'</div>'+button(owned?'✓ Fitted':gift?'<s>'+CASH(cost)+'</s> Free':CASH(cost)+(free?'':lacks(cost,game.cash)),'mod-'+key,'act '+(gift?'green':'gold'),owned||!gift&&(free||game.cash<cost))+'</div>'
  }).join('');
  return '<div class="workshop">'+art+'<div class="modStats">'+values+'</div><div class="modNote">'+(free||lessonOn()?'Courtesy of Geoffrey. Don\'t ask where he got it.':gun.charged?'Double damage and half as many rounds again, until the run ends.':gun.mods.length<6&&stat('tip.mods')<4?'A fully upgraded gun can beat one that costs far more. Try improving a favourite.':gunNotes[gun.id]||'Upgrades stay with this weapon for the run.')+'</div></div><div class="choices">'+items+'</div></div>'
}
function shopHTML(){
  let g=game;
  const top='<div class="notes"><h1 id="panelTitle">Shop</h1><div class="tabs">'+button('Weapons','guns',tab==='guns'?'gold':'')+button('Attachments','mods',tab==='mods'?'gold':'')+button('Defences','wall',tab==='wall'?'gold':'')+button('Power-ups','kit',tab==='kit'?'gold':'')+(g.mode==='clear'&&!coop&&!practice?button(icon('aim')+'Try guns','range-open','tryGuns'):'')+'</div><div class="cashDisplay">'+icon('notes')+CASH(g.cash)+'</div></div>'+closeButton;
  if(tab==='mods')return top+upgradeHTML(g.gun);
  if(tab==='kit')return top+kitShopHTML();
  if(tab==='guns')return top+'<div class="inventory'+(secretShelf?' secrets':'')+'">'+(secretShelf?secretGuns:regularGuns).map(gunCard).join('')+(secretShelf?'</div>':'<button class="card door" data-op="shelf">'+(secretGuns.some(i=>gunReady(g.arsenal[i]))?'<span class="fan">'+secretGuns.filter(i=>gunReady(g.arsenal[i])).slice(-3).map(i=>'<canvas data-gun="'+i+'"></canvas>').join('')+'</span>':'<span class="unknown">?</span>')+'<b>Secret weapons</b><small>'+secretGuns.filter(i=>gunReady(g.arsenal[i])).length+' of '+secretGuns.length+' found</small>'+(!coop&&!practice&&!stat('feat.maxed')&&g.swept>=8?'<small class="lose">'+g.swept+' of '+regularGuns.length+' regular guns this run</small>':'')+'</button></div>')+
    (secretShelf?'<div class="shelf"><span>Do the secret feat once and that weapon is in the shop for good.</span>'+button('Back to the weapons','shelf')+'</div>':'');
  return top+defenceHTML(g)
}
function renderPanel(){
  const list=panel.querySelector('.samples'),scrolled=list&&overlay==='locker'?list.scrollTop:0;renderPanelNow();if(scrolled){const now=panel.querySelector('.samples');if(now)now.scrollTop=scrolled}
  fitPanel()
}
// Nothing may ever hang off the bottom of the window. If a box is too tall, it shrinks until it fits, then scrolls.
function fitPanel(){
  panel.style.zoom='';if(!overlay||overlay==='menu')return;
  const room=stage.clientHeight*.965,tall=Math.max(panel.scrollHeight,panel.offsetHeight);if(tall>room+2)panel.style.zoom=Math.max(.6,room/tall)
}
function renderPanelNow(){
  const g=game;
  panel.className=overlay+(overlay==='shop'?' '+tab:'');
  let html='';
  if(overlay==='shop')html=shopHTML();
  if(overlay==='locker')html=lockerHTML();
  if(overlay==='menu')html=menuHTML();
  if(overlay==='coop')html=coopHTML();
  if(overlay==='settings')html=settingsHTML();
  if(overlay==='pause')html=closeButton+splash+'<h1 id="panelTitle">Paused</h1><p>Wave '+g.wave+' · '+CASH(g.cash)+' · Combo ×'+g.combo+'</p><div class="stack">'+button('Resume','close','green')+'<div class="two">'+button(icon('trophy')+' Records','records','blue')+button(icon('cog')+' Settings','settings')+'</div><div class="two">'+button(icon('manual')+' How to play','help')+button(icon('exit')+' Main menu','home')+'</div>'+button('Report a bug','bug','padOption')+button('End run','restart','padOption')+'</div>';
  if(overlay==='help')html=helpHTML();
  if(overlay==='book')html=bookHTML();
  if(overlay==='playmenu')html=modesHTML();
  if(overlay==='restart')html=splash+'<h1 id="panelTitle">End this run?</h1><div class="cashOut">'+icon('brain')+'<b>+'+fmt(payout(g).total)+'</b><span>'+(payout(g).total===1?'Brain Bit':'Brain Bits')+'</span></div><p>Your cash, weapons and barricade will reset. Everything you have unlocked stays yours.</p><div class="row">'+button('Keep playing','close')+button('End &amp; bank','bank','pink')+'</div>';
  if(overlay==='clear')html=splash+'<h1 id="panelTitle">Wave '+g.wave+' <em>cleared!</em></h1>'+finStrip(g.wave)+endlessIntro(g)+stats([['Kills',g.waveKills],['Earned',CASH(g.waveMoney)],['Combo now','×'+g.combo],['Score',fmt(g.score)]])+'<p>'+(g.damage?g.wall.filter(n=>n<g.wallMax).length+' of 7 sections damaged.':'All seven sections are intact.')+(g.bounty?' <span class="bounty">Boss bounty: <b>+'+CASH(g.bounty)+'</b></span>':'')+(g.bonus?(g.wave<5?' Early wave bonus':' Wave pay')+': <b>+'+CASH(g.bonus)+'</b>.':'')+(g.wave===sentryFrom&&!g.sentry?' The <b>Sentry</b> is now in the shop, under Defences.':'')+(bookSince.wave===g.wave&&bookSince.n?' <b>'+bookSince.n+(bookSince.n===1?' new entry':' new entries')+'</b> in your Survivor Handbook.':'')+(g.interest?' Your piggy bank added <b>'+CASH(g.interest)+'</b>.':'')+(g.lostCash?' <span class="lost">Bricks knocked <b>'+CASH(g.lostCash)+'</b> out of you. Net gain: <b>'+(g.waveMoney<g.lostCash?'−':'+')+CASH(Math.abs(g.waveMoney-g.lostCash))+'</b>.</span>':'')+' You have <b>'+CASH(g.cash)+'</b>.</p>'+reportLine()+aheadLine()+forecastHTML(g)+lessonOutro()+'<div class="row">'+button('$ Shop','shop','gold')+button('Main menu','home')+button('Start wave '+(g.wave+1),'start','green')+'</div><button class="padOption bank" data-op="restart">End run &amp; bank '+bits(payout(g).total)+'</button>';
  if(overlay==='over')html=overHTML(g);
  if(overlay==='summary')html=summaryHTML(g);
  if(overlay==='records')html=recordsHTML();
  if(overlay==='reward')html=rewardHTML();
  if(overlay==='stall')html=stallHTML();
  if(overlay==='daily')html=dailyHTML();
  if(overlay==='codes')html=codesHTML();
  if(overlay==='kept')html=keptHTML();
  if(overlay==='counts')html=countsHTML();
  if(overlay==='bug')html=bugHTML();
  if(overlay==='app')html=appHTML();
  if(overlay==='sync')html=syncHTML();
  if(overlay==='range')html=rangeHTML();
  panel.innerHTML=html;
  if(overlay==='locker')paintPreviews();
  if(overlay==='menu')paintFace();
  if(overlay==='help')paintHelp();
  if(overlay==='book')paintBook();
  if(overlay==='playmenu')paintModes();
  if(overlay==='range')paintRange();
  if(overlay==='summary')paintEnd();
  if($('podium'))paintPodium();if($('deskArt'))paintDesk();
  if(overlay==='coop'){paintTeam();paintDuo()}
  if(overlay==='shop'&&coop)coShopDress();
  if(overlay==='stall'){paintDeals();drawStall()}
  if(overlay==='clear')drawGoodbye();
  paintDefences();paintForecast();paintSync();for(const canvas of panel.querySelectorAll('canvas[data-gun]'))gunArt(canvas,g.arsenal[+canvas.dataset.gun]);
}
let peeking=false;
function release(){fireHeld=spaceHeld=queued=mendHeld=false;rightPointer=null;liftStick()}
// A panel that opens by itself can land under a finger that is still shooting. Ignore clicks for
// a moment, and for a little longer while a burst of them is still coming.
let calmUntil=0,calmLimit=0,armedAt=0;
function calmClicks(ms){const now=performance.now();calmUntil=now+ms;calmLimit=now+1500;$('shade').classList.add('fresh')}
function tooSoon(){
  const now=performance.now();if(now>=calmUntil)return false;
  calmUntil=Math.max(calmUntil,Math.min(now+300,calmLimit));return true
}
// Panels that open on top of another screen and go back to it when closed.
const subPanels=new Set(['shop','locker','restart','records','settings','help','daily','codes','bug','book','playmenu','range']);
subPanels.add('kept').add('counts');
subPanels.add('app').add('sync');
function setOverlay(next,back=false){
  if(!back){if(!subPanels.has(next))trail=[];else if(next!==overlay)trail.push(overlay)}
  if(next==='menu')home=true;else if(!subPanels.has(next)&&!(next==='coop'&&!coop))home=false;
  // The second half of a double click on a button should not fire the gun.
  if(next==='menu'){idle=0;if(overlay&&overlay!=='menu')lookAway()}
  if(overlay&&!next)armedAt=performance.now()+250;
  calmUntil=0;frozen=false;overlay=next;stopThrow();bagOpen=false;release();$('shade').hidden=!next;$('hud').inert=!!next;field.inert=!!next;
  $('shade').className=next;stage.classList.toggle('home',home);
  if(next)renderPanel();else{field.focus({preventScroll:true});overButton=false}
  hud();showUpdate()
}
// Asks the website now and then whether there is a newer version than the one that is running.
// The button only turns up between fights, and never in the middle of a duo run.
let newer=false,askedAt=0;
const buildOf=html=>[+(html.match(/<meta name="build" content="(\d+)"/)?.[1]||0),html.match(/game\.js\?v=(\w+)/)?.[1]];
const myBuild=buildOf(document.documentElement.outerHTML);
const showUpdate=()=>{$('update').hidden=!newer||!!coop||!['menu','playmenu','clear','over','summary','coop'].includes(overlay)};
async function askForUpdate(){
  if(newer||!myBuild[0]||document.hidden||performance.now()-askedAt<6e4&&askedAt)return;askedAt=performance.now()||1;
  try{const [when,which]=buildOf(await(await fetch(location.pathname+'?now='+Date.now(),{cache:'no-store'})).text());if(when>myBuild[0]&&which&&which!==myBuild[1]){newer=true;showUpdate()}}catch{}
}
if(myBuild[0]){setTimeout(askForUpdate,5000);setInterval(askForUpdate,3e5);document.addEventListener('visibilitychange',askForUpdate)}
$('update').addEventListener('click',async()=>{
  const el=$('update');el.disabled=true;el.firstChild.textContent='Updating...';if(!coop)saveRun();
  // Browsers keep the old page for a while, so ask for that exact page again before going back to it
  try{await fetch(location.href,{cache:'reload'})}catch{}location.reload()
});
function start(){
  if(ending)return;
  if(game.mode!=='ready'&&game.mode!=='clear')return;
  if(game.offer)return setOverlay('reward');
  if(game.stall&&overlay!=='clear')return openStall();
  audioInit();setOverlay('');game.start();if(game.wave===1&&!game.continues&&!game.daily&&firstTimer())beginLesson();else lesson=null;drawLesson();hud()
}
function reset(fight=false,day=''){
  syncCareer();runNumber=career.runs;lesson=null;drawLesson();retired=false;receipt=null;priorMode='';newRun(day);openDay();tracker.newWave();tracker.streak=0;oldCombo=-1;particles.length=words.length=fallen.length=flares.length=rings.length=bolts.length=0;shake=hitmark=nukeLight=0;
  $('announcement').classList.remove('show');tab='guns';setOverlay('');if(fight)start()
}
function closePanel(){
  if(subPanels.has(overlay))setOverlay(trail.pop()||'',true);
  else if(overlay==='pause')setOverlay('');
}
function pause(){
  if(range)return overlay?range.result?rangeAction('back'):closePanel():endRange();
  if(practice)return endPractice();
  if(overlay==='coop'&&looking)return coopAction('co-looked');
  if(overlay==='coop'&&!coop)return coopAction('co-leave');
  if(overlay==='locker'&&storeDye){storeDye=false;dyePick='';return renderPanel()}
  if(overlay==='shop'&&secretShelf){secretShelf=false;return renderPanel()}
  if(overlay==='settings'&&askReset){askReset=false;return renderPanel()}
  if(coop)return coop.pause();
  if(overlay){closePanel();return}
  setOverlay(game.mode==='fight'?'pause':'menu')
}
// Pick up wherever the current run was left.
function play(){
  audioInit();
  if(game.mode==='over')setOverlay('over');
  else if(game.offer)setOverlay('reward');
  else if(game.stall)openStall();
  else if(game.mode==='clear')setOverlay('clear');
  else if(game.mode==='fight'||game.done||game.continues)setOverlay('');
  else start()
}
function goHome(){
  if(overlay==='summary')reset();
  setOverlay('menu')
}
function shop(){
  if(range)return overlay==='range'?closePanel():overlay?0:rangeAction('setup');
  if(coop){if(overlay==='shop')closePanel();else if(!overlay&&game.mode==='fight')setOverlay('shop');return}
  if(lessonOn()&&!lesson.opened)return;
  if(overlay==='shop')closePanel();else if(!overlay||overlay==='clear')setOverlay('shop');
}
panel.addEventListener('click',e=>{
  if(overlay==='menu'&&!e.target.closest('button'))return secretTap(e.target)||menuPoke(point(e));
  const el=e.target.closest('[data-op]');if(!el||el.disabled||tooSoon())return;
  let op=el.dataset.op;if(!op.startsWith('sell-'))sellSure=-1;
  if(op==='start')return start();
  if(op.startsWith('co-'))return coopAction(op);
  if(op.startsWith('app'))return appAction(op);
  if(op==='sync'||op.startsWith('sync-'))return syncAction(op);
  if(coop&&coShop(op))return;
  if(op.startsWith('range-'))return rangeAction(op.slice(6));
  if(op==='close')return closePanel();
  if(overlay==='playmenu'&&modeOps.includes(op))rememberMode(op);
  if(op==='modes')return pressPlay();
  if(op==='play')return play();
  if(op==='home')return goHome();
  if(op==='locker')return openLocker();
  if(op==='perks')return openLocker('perks');
  if(op==='creds'){recTab='bonuses';return openRecords()}
  if(op==='book')return openBook();
  if(op.startsWith('bk-')&&overlay==='book')return bookAction(op);
  if(op==='records')return openRecords();
  if(op==='ranks'){recTab='ranks';return openRecords()}
  if(op==='daily'){openDay();checkTasks();return setOverlay('daily')}
  if(op==='daily-go')return startDaily();
  if(op==='swap'&&overlay==='reward'&&coop)return coop.order('swap');
  if(op==='swap'&&overlay==='reward'){if(game.reroll()){saveRun();fx(700,1100,.1,.16,'triangle');fx(1100,700,.08,.16,'triangle',.1);renderPanel()}return}
  if(op.startsWith('take-')&&overlay==='reward')return takePrize(op.slice(5));
  if(['settings','help','codes'].includes(op))return setOverlay(op);
  if(overlay==='stall')return stallAction(op);
  if(op==='kept'){keptSure='';return setOverlay('kept')}
  if(op.startsWith('kept-'))return keptAction(op);
  if(op.startsWith('count-'))return countAction(op);
  if(overlay==='codes')return codeAction(op);
  if(op==='bug'){bugNote='';return setOverlay('bug')}
  if(op==='bug-send')return sendBug();
  if(overlay==='settings')return settingAction(op);
  if(overlay==='locker')return storeAction(op);
  if(overlay==='records')return recordAction(op);
  if(op==='carry'&&overlay==='over')return carryOn();
  if(op==='bank'&&['restart','over'].includes(overlay)){
    retired=overlay==='restart';countEnd(!retired);game.mode='over';bankRun();setOverlay('summary');calmClicks(350);return
  }
  if(op==='again')return reset(true);
  if(op==='mods'&&stat('tip.mods')<4)tracker.add('tip.mods');
  if(op==='lesson')return practiceLesson();
  if(op==='mod-laser'&&giftOn())return takeGift();
  if(['restart','pause','shop'].includes(op))return setOverlay(op);
  if(op==='guns'||op==='wall'||op==='mods'||op==='kit')tab=op;
  else if(op==='shelf')secretShelf=!secretShelf;
  else if(op.startsWith('kit-'))buyKit(op.slice(4));
  else if(op.startsWith('mod-'))game.install(op.slice(4));
  else if(op.startsWith('sell-')){if(!sellPress(+op.slice(5)))return;game.sell(+op.slice(5))}
  else if(op==='all')game.restore();
  else if(op==='some')game.fixSome();
  else if(op==='upgrade')game.upgrade();
  else if(op.startsWith('sign-')){if(game.sign(op.slice(5)))saveRun()}
  else if(op==='sentry')game.buySentry();
  else if(op==='aimsentry'){game.sentryMode=(game.sentryMode+1)%sentryModes.length;saveRun()}
  else if(op.startsWith('gun')){const g=game.arsenal[+op.slice(3)];if(g&&gunReady(g))game.equip(g.id)}
  else if(op.startsWith('fix'))game.repair(+op[3]);
  renderPanel();hud()
});
$('shade').onclick=e=>{if(e.target===$('shade'))closePanel()};
$('start').onclick=start;$('shop').onclick=shop;$('pauseBtn').onclick=pause;$('audio').onclick=toggleAudio;
$('menuBtn').onclick=()=>setOverlay('menu');
$('panic').onclick=panicDuck;
$('help').onclick=()=>setOverlay('help');
$('load').onclick=()=>{if(game.mode==='ready')shop();else game.load()};
function toggleScreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>announce('Fullscreen unavailable'));
  else if(canInstall())setOverlay('app')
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
  // Two players have to see exactly the same field, so co-op is always 16 by 9.
  let ratio=width/height;if(coop){ratio=16/9;if(width/height>ratio)width=height*ratio;else height=width/ratio}
  const W=clamp(790*ratio,1440,2220),H=clamp(W/ratio,790,1240),scale=Math.min(width/W,height/H);
  stage.style.width=W*scale+'px';stage.style.height=H*scale+'px';
  document.documentElement.style.fontSize=scale+'px';
  const dpr=clamp(window.devicePixelRatio*scale,1,2);
  // Phones report a resize for all sorts of reasons. Do nothing unless something changed.
  const shape=[W,H,scale,dpr,rotated,touch,placeOf()].join();if(shape===lastShape)return;lastShape=shape;
  viewDpr=dpr;game.size(W,H);screenCtx=setup(field,W,H,dpr);
  paintPlace(game,background,foreground,dpr);frozen=false;wallCache.length=0;
  if(leftPointer!==null)placeStick();
  if(overlay)fitPanel();
  hud()
}
function point(e){
  const r=stage.getBoundingClientRect();
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  return {x:game.W*(rotated?v:u),y:game.H*(rotated?1-u:v)}
}
// On a touch screen everything up to the barricade moves, and the rest aims and shoots.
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
  if(e.button===2)return aimedKit(e);
  if(overlay||e.button!==0||e.target!==field)return;
  if(lessonTap())return e.preventDefault();
  const pt=point(e);
  if(touch&&e.pointerType!=='mouse'&&throwDown(e,pt))return e.preventDefault();
  // A tap on a zombie is a shot, even over on the moving side
  const got=touch&&e.pointerType!=='mouse'&&game.mode==='fight'&&pt.x<game.W/2&&underThumb(pt);
  if(got&&rightPointer!==null)rightPointer=null;
  // A second finger on the moving side aims, so nothing near the sandbags is out of reach.
  if(touch&&e.pointerType!=='mouse'&&game.mode==='fight'&&leftPointer===null&&!got&&pt.x<moveSide()){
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
  // Pressing the right button while the left one is down arrives here, not as a new press.
  if(e.button===2&&e.buttons&2)aimedKit(e);
  if(throwMove(e,point(e)))return;
  if(e.pointerId===leftPointer)moveStick(e);
  else if(e.pointerId===rightPointer)pointAim(point(e));
  else if(e.pointerType!=='touch'){
    overButton=e.target!==field;
    if(!overButton)pointAim(point(e));
  }
});
function aimedKit(e){if(overlay||e.pointerType==='touch'||game.mode!=='fight'||e.target!==field||!kitPick)return;pointAim(point(e));useKit(kitPick,true)}
function pointerUp(e){
  if(e.type!=='lostpointercapture'&&throwUp(e,point(e)))return;
  if(leftPointer===e.pointerId)liftStick();
  if(rightPointer===e.pointerId){rightPointer=null;fireHeld=false}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,pointerUp);
$('rangeBar').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&range&&!overlay){b.blur();rangeAction(b.dataset.range)}});
$('mend').addEventListener('pointerdown',e=>{e.preventDefault();mendHeld=true});
for(const ev of ['pointerup','pointercancel','pointerleave'])$('mend').addEventListener(ev,()=>{mendHeld=false});
field.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{
  if(overlay==='book'&&(e.code==='ArrowRight'||e.code==='ArrowLeft')){e.preventDefault();return bookStep(e.code==='ArrowRight'?1:-1)}
  const slider=e.target.type==='range';if(e.altKey||e.ctrlKey||e.metaKey||!slider&&['TEXTAREA','INPUT'].includes(e.target.tagName)||slider&&e.code!=='Escape'&&e.code!=='KeyM')return;
  const k=e.code;
  if(ending){if(k==='Space'||k==='Enter'||k==='Escape'){if(k==='Enter'&&e.target.tagName==='BUTTON')return;e.preventDefault();if(!ending.card)endAction('skip')}return}
  if(k==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&overlay)return;
  if(k.startsWith('Arrow')||k==='Space')e.preventDefault();
  if(e.repeat)return;
  audioInit();keys.add(k);
  if(overlay==='menu'&&duckCode(k))return;
  if(!overlay&&lessonPaused()){if(k==='Space'||k==='Enter')lessonTap();else if(k==='Escape'||k==='KeyP')pause();return}
  if(k==='KeyB')shop();
  else if(k==='KeyL'){if(overlay==='locker')closePanel();else if(overlay==='menu')openLocker()}
  else if(k==='KeyC'){if(overlay==='records')closePanel();else if(['menu','pause'].includes(overlay))openRecords()}
  else if(k==='KeyM')toggleAudio();
  else if(k==='KeyV')toggleScreen();
  else if(k==='Escape'||k==='KeyP')pause();
  else if((k==='Space'||k==='Enter'&&e.target.tagName!=='BUTTON')&&overlay==='menu')runLive()?play():pressPlay();
  else if(overlay==='playmenu'&&(k==='Space'||k==='ArrowLeft'||k==='ArrowRight'||k==='Enter'&&e.target.tagName!=='BUTTON'))modeKey(k);
  else if(k==='Space'&&(overlay==='clear'||(!overlay&&game.mode==='ready')))start();
  else if(overlay==='reward'&&/^Digit[1-3]$/.test(k)&&game.offer&&!tooSoon())takePrize(game.offer[+k[5]-1]);
  else if(!overlay&&game.mode==='fight'){
    if(k==='Space')spaceHeld=queued=true; // Easier than clicking on a trackpad
    else if(k==='KeyR')game.load();
    if(k==='KeyE'&&kitPick)useKit(kitPick,!touch);
    if(k==='KeyQ')pickKit(1);
    // 1 to 9 are the guns you own, cheapest first.
    if(/^Digit[1-9]$/.test(k)){const id=ownedGuns()[+k[5]-1];if(id!==undefined)game.equip(id)}
  }
});
const ownedGuns=()=>gunOrder.filter(i=>game.ammo[i]!==undefined);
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
  const owned=ownedGuns(),step=wheelSum>0?1:-1;
  wheelSum=0;wheelAt=now;
  if(owned.length<2)return;
  game.equip(owned[(owned.indexOf(game.gun.id)+step+owned.length)%owned.length]);
  // One name at a time above the player
  for(let i=words.length-1;i>=0;i--)if(words[i].gun)words.splice(i,1);
  pop(game.player.x,game.player.y-128*game.scale,game.gun.name,'#fff7da',25,.6);words[words.length-1].gun=true;hud()
},{passive:false});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);if(e.code==='Space')spaceHeld=false;
  // Macs never report letting go of a letter while Cmd is down.
  if(e.key==='Meta')keys.clear();
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&!e.target.matches(':focus-visible'))e.preventDefault()
});
function away(){release();keys.clear();if(!coop&&settings.blur==='on'&&!overlay&&game.mode==='fight')range?range.test||setOverlay('range'):setOverlay('pause')}
window.addEventListener('blur',away);
document.addEventListener('visibilitychange',()=>{if(document.hidden){away();keepLog();music.rest()}else wakeAudio()});
window.addEventListener('pagehide',keepLog);
window.addEventListener('resize',resize);
document.fonts.ready.then(()=>{frozen=false});
let last=0,bank=0,frozen=false;
function frame(t){
  let dt=Math.min(.1,(t-last)*.001);last=t;const rawDt=dt;
  if(!overlay){
    countFrame(rawDt);frozen=false;dt*=kitSlow(rawDt);
    const held=(a,b)=>keys.has(a)||keys.has(b)?1:0;
    const x=move.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const y=move.y+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    bank+=dt;
    lessonTick(dt);if(lessonPaused())bank=0;
    if(coop){const input={x,y,fire:fireHeld||spaceHeld||queued,mend:mendHeld||keys.has('KeyF')};while(bank>=TICK){coop.tick(TICK,input);queued=false;bank-=TICK}}
    while(bank>=TICK&&!overlay&&!lessonPaused()){game.tick(TICK,{x,y,fire:!choosing()&&(fireHeld||spaceHeld||queued)&&performance.now()>=armedAt,mend:mendHeld||keys.has('KeyF')});queued=false;bank-=TICK}
    if(game.mode==='fight'&&!coop&&!practice)tracker.log.time=(tracker.log.time||0)+dt;
    hud();
  }else if(coop){bank+=dt;while(bank>=TICK){coop.tick(TICK,{x:0,y:0});bank-=TICK}frozen=false;hud()}
  else{if(overlay!=='menu')dt=0;bank=0}
  if(overlay==='stall'&&once('stall',33))drawStall();
  if(overlay==='clear'&&lesson?.over&&once('bye',33))drawGoodbye();
  checkRecords();shopForecast();placeNotice();music.tick();
  // The combo steps aside for anything walking behind it
  if(once('peek',120)){const low=game.mode==='fight'&&!overlay&&game.enemies.some(z=>z.hp>0&&z.lane>5&&z.x>game.W-250);if(low!==peeking){peeking=low;$('streak').classList.toggle('faint',low)}}
  // Charged guns keep shimmering in the shop.
  if(overlay==='shop'&&once('shine',50))for(const el of panel.querySelectorAll('canvas[data-gun]'))if(game.arsenal[+el.dataset.gun].charged)gunArt(el,game.arsenal[+el.dataset.gun]);
  // The title screen stays alive. Every other panel sits over a still picture.
  if(overlay==='settings')drawAim(rawDt);
  if(overlay==='book')drawBookArt(rawDt);
  if(overlay==='playmenu')paintModes(rawDt);
  if(ending)drawEnding(rawDt);
  if(overlay==='locker'&&borrowed)drawBorrower();
  if(overlay==='locker'&&cheeseAt)drawCheese();
  if(overlay==='coop')drawLobby(rawDt);
  emoteFrame();
  if(overlay==='menu')drawMenu(dt);
  else if(!frozen){if(home&&!coop)drawMenu(0);else{movePal(game,dt);drawScene(game,dt)}frozen=!!overlay&&!coop}
  showFps();
  requestAnimationFrame(frame)
}
updateAudio();openDay();resize();hud();
// A lost wave stays open until you continue or bank it, even after a reload.
setOverlay(game.mode==='over'?'over':'menu');
// Ranks earned before there were rewards for them pay out on the first visit.
if(oldRanks){persist();const n=rankFor(career.lifetime).level-1;if(n)toast('Rank rewards',n+(n>1?' rewards':' reward')+' for your rank','See Records')}
for(const [w,id] of endlessFeats)if(Math.max(stat('max.wave'),stat('max.co2.wave'))>=w&&!stat('feat.'+id))tracker.feat(id);
// Won it before there was a feat for it
if(stat('wins')&&!stat('feat.plugged')){tracker.feat('plugged');if(stat('max.co2.wave')>=30&&!stat('feat.dawn'))tracker.feat('partners')}
if(career.tokensBack){toast('Bonuses rebalanced','Your tokens are back, ready to place','Records');career.tokensBack=false;persist()}
if(career.perkBack){toast('Perks are cheaper','Here is the difference','+'+fmt(career.perkBack)+' Bits');career.perkBack=0;persist()}
if(career.back){toast('Now free','More looks are free','+'+fmt(career.back)+' Bits');career.back=0;persist()}
checkSets();
requestAnimationFrame(frame);
globalThis.syncReady=true;keepBackup();syncArrive();syncNow();if(keptWhy&&!syncMeta()&&overlay==='menu')setOverlay('kept');


// The game is running, so the loading message can go.
document.getElementById('loading').remove();

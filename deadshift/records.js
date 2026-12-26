'use strict';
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
  ['Combat','combo','Chain Reaction','Reach a combo of #','max.combo',[10,20,35,60,100]],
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
  ['Skill','unbroken','Unbroken','Reach a combo of #','max.combo',[150,250,350,500,1000]],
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
  ['Skill','jackpot','Jackpot','Earn $# from a single kill','max.kill',[300,1000,3000,8000,20000]]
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
  ['dressed','Dressed to Kill','Wear something special in every wardrobe slot',14],
  ['comeback','Back from the Dead','Pay to continue, then clear that wave',8],
  // Elite
  ['combo500','Unstoppable','Reach a combo of 500',40],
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
    if(g.combo>=500)this.feat('combo500');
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
      if(n>=10&&g.kills&&g.combo>=g.kills)this.feat('surgeon');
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

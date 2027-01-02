// Night Shift 0.08 | pure browser and CommonJS contract. All times in ms.
// Storage belongs to the page. Prefer v3, then v2. Offer valid v1 if v2 is damaged.
// load(null,now) creates a running game. On error preserve both originals.
// advance(state,now) returns events. act(state,name,details,now) settles time
// first, even on failure. Consume {ok,reason,events} before the next view.
// Actions: buy {id:damage|rate|crit|gearId}, auto {on}, cast {id},
// slot/crew {index,id} (zero based, null removes), pin/claim/equip {id},
// promote {}, scrap {ids}, keep {id}, farm {stage}, push {}, overdrive {},
// calibrate {w} spends scrap on a weapon family after clearing stage 25.
// autoScrap/sound {on}, best {}, trial {w,wave}, start {}.
// Events have type, at, source, target (numeric enemy id or null), plus payload.
// Use view().targets for interpolation. Never derive walk speed from DPS.
// NSCore.examples() returns three independent view snapshots for layout.
// Advance once per frame, redraw HUD on events. Combat resolves every 500ms.
// Stage pay and repeat deliveries run on time. A discovery bonus pays on clear.
// A fourth true argument to advance suppresses presentation for simulations.
// level is earned rank, copies/needed is progress towards the next rank.
// abilityLevel carries id and the same counters. Never spend scrap in the view.
// tuning[w].cost is scrap, null at max. follow and next are damage fractions.
// play and effects use elapsed ms. at uses wall-clock ms. boost, ready and
// remaining in view() are durations. progress counts paid kills in this patrol.
// Render hits from damage.amount (already capped to HP), not a second roll.
// Targets have id, hp, max, boss. IDs can leave and return when parking a stage.
// advance(s, now, false) on initial load. Pass true for subsequent heartbeats.
// Trust five minutes per gap. Bank awayHours(s): 6 to start, up to 12 by rank. Long gaps return one summary.
// view.hourly is base cash/hr. coins events distribute income already earned.
// view.promotions queues ceremonies. act('ackPromotion',{id:rank}) after presenting.
// Each fight stores falls [{id,time}] in ms after arrival. Pre-camera ranks
// have record:null. Never invent a time or replay for those old victories.
// rematch(s,id) is disposable. Never save it. Only the result can improve best
// via act('bestTime',{id,time}) on the real state, without granting rewards.
// Search completes automatically. Use pin to change tracks after Alf.
// Only display clues up to poster.clues and trigger the cinematic on
// firstDoubleAct, never on a returned summary. Photos follow poster.found.
// The page runs Trial using a copy of view.trial. Report completed waves only.
// view.stats.hit is expected damage including crit and burst probabilities.
// Gear IDs are numbers. s,w,l,r,u,b are legacy slot, weapon, base level,
// rarity, upgrades and bonus. Show gear.level only. Slots are zero-based.
// Do not call load(null) to recover malformed text. Keep it for recovery.
// STAGES (0.05 second revision): every stage is three crowds of eight and one big
// zombie, for ever. Only health grows, by about 13% a stage, and there is no last
// stage. Damage left over from a kill carries on into the rest of the crowd.
// Being here pays double: view().pay is 2 live and 1 away. Nothing is ever lost.
// The squad has health: view().health, 1 to 0. Every zombie on its feet wears it down, unless frozen.
// Part of what was lost (Recovery) comes back after each wave, all of it at the start of a stage.
// At nothing, on any wave, event 'failed' {stage,step,left,need}: park on a fast cleared stage
// and retry at about nine tenths of the strength it would have taken. 'push' tries again now.
// buy {id,n} buys up to n training levels at once. Upgrades never run out.
(function(root){
'use strict';
const key='corpsecontrol.nightshift.v3';
const abilities=[
 ['grenade','Grenade',0,8,'Blast the densest group.'],
 ['freeze','Deep Freeze',1,14,'Freeze the crowd for three seconds. Frozen targets take extra damage.'],
 ['sentry','Pocket Sentry',2,18,'A tiny turret fires for six seconds.'],
 ['car','Runaway Car',2,20,'Plough through every zombie in sight.'],
 ['flare','Signal Flare',3,15,'Mark the toughest target for guaranteed critical hits.'],
 ['geoffrey','Call Geoffrey',4,24,'Geoffrey walks the line with his clipboard.'],
 ['bell','Closing Bell',3,16,'A sonic blast hits the crowd. The first three take double.'],
 ['stamp','Final Notice',4,20,'Stamp the strongest target for four seconds of heavy hits.']
].map(([id,name,rarity,seconds,description])=>({id,name,rarity,cooldown:seconds*1000,description}));
const acts=[
 ['recorded_delivery','Recorded Delivery','Deliver three explosive parcels to separate groups.'],
 ['hard_scoop','Hard Scoop','The first frozen kill sends out a second chill.'],
 ['live_wire','Live Wire','Every third turret shot arcs to nearby enemies.'],
 ['roadside_assistance','Roadside Assistance','The wreck opens fire for four seconds.'],
 ['opening_night','Opening Night','The spotlight moves to a new target after a kill.'],
 ['industrial_relations','Industrial Relations','Bees pursue the toughest zombie left standing.'],
 ['encore','Second Sitting','A second peal hits the next crowd after two seconds.'],
 ['arrears','Back Pay','Each hit on the stamped target sends a bill to its neighbours.']
].map(([id,name,description],i)=>({id,name,description,ability:abilities[i].id}));
const recruits=[
 ['alf','Alf','Postman','Compact pistol','postbox','Overstuffed postbox',150,'Sorry. I did knock.',
 ['A red elastic band.','A parcel ticking very politely.','His postbox. Still collecting.','He signed for his own grenade.']],
 ['dot','Dot','Ice cream seller','Pump shotgun','van','Ice cream van',540,"I’ve got one cone left.",
 ['A trail of sprinkles.','Two flakes in a tyre track.','Her van. The tune is stuck.','The freezer opens from the inside.']],
 ['kit','Kit','Electrician','Compact automatic','generator','Sparking generator',2100,'That was already on fire.',
 ['A blown fuse.','A lead across three gardens.','A generator labelled SHH.','Somebody has wired up the sentry.']],
 ['mo','Mo','Mechanic','Heavy rifle','hatchback','Half-repaired hatchback',14400,"It’ll pass. Probably.",
 ['A clean patch under a car.','A receipt for eight wheels.','A hatchback with a suspicious bonnet.','Last seen chasing a runaway car.']],
 ['nell','Nell','Stage manager','Gilded sniper rifle','spotlight','Theatre spotlight',86400,'Places, everyone. Again.',
 ['One ticket. Front row.','A headset whispering standby.','A spotlight still tracking something.','A flare goes up. Someone bows.']],
 ['bea','Bea','Beekeeper','Honeycomb cannon','hive','Suspiciously large beehive',345600,"They’ve elected a new queen.",
 ['A jar labelled STAFF ONLY.','A tiny union card.','A hive with a visitors’ book.','Geoffrey has ordered a veil.']],
 ['pip','Pip','Dinner lady','Pump shotgun','canteen','Canteen trolley',54000,'Nobody leaves hungry.',
 ['A trail of peas.','One ladle, slightly bent.','A trolley with a parking ticket.','The dinner bell goes twice.']],
 ['sid','Sid','Bailiff','Heavy pistol','cabinet','Filing cabinet',216000,'I can take the feet in instalments.',
 ['A red envelope.','A receipt for one shoe.','A filing cabinet full of sand.','Someone has stamped the moon.']]
].map(([id,name,job,gun,prop,item,seconds,line,clues],i)=>{
 acts[i].crew=id;
 return {id,name,job,gun,prop,item,search:seconds*1000,line,clues,rarity:abilities[i].rarity,ability:abilities[i].id,act:acts[i].id};
});
const ranks=['Common','Uncommon','Rare','Epic','Legendary','Uber Rare','Mythic'].map((name,id)=>({id,name,stage:[0,10,20,45,250,500,900][id],available:true}));
const oldStages=[0,10,40,110,190,270];
// What each rank asks of you. All of it counts from your very first zombie, and nothing is random.
const jobs=[null,
 {kills:500,found:1},
 {kills:6000,found:2},
 {kills:50000,found:4},
 {kills:1e6,worn:4},
 {kills:4e6,found:8},
 {kills:1e7,worn:5}];
// One of two for each rank. Change your mind whenever you like.
const mutations=[null,
 [['Hot Lead','10% more damage.'],['Thick Skin','15% more health.']],
 [['Trigger Happy','Fire 10% faster.'],['Second Wind','Get 10% more of your health back after each wave.']],
 [['Executioner','25% more damage to anything below 30% health.'],['Bodyguard','Your crew do 30% more damage.']],
 [['Demolition','Critical hits splash onto two more zombies.'],['Unbreakable','Once a stage, the hit that would finish you leaves you on 10% health.']],
 [['Bloodlust','Every kill makes you hit 20% harder for a moment.'],['Cold Blooded','Abilities recharge 20% faster.']],
 [['Echo','Every fifth volley is fired twice.'],['Immortal','Once a stage, get back up with a quarter of your health.']]
].map(a=>a&&a.map(([name,description])=>({name,description})));
// The five sorts of gun, in plain words
const families=['Rifle','Machine gun','Shotgun','Sniper','Launcher'];
// The collection: one of everything for each rarity, [name, drawing]. A number is a gun from Survival.
const models=[
 [['Staple Diet',null],['Team Player',5],['Old Reliable',4],['Business Casual','aug'],['Overdue','overdue']],
 [['Switchboard',null],['Fast Mover',1],['Open All Hours',7],['Wrong Extension','ninety'],['Wrong Number','wrong']],
 [['Bell Ringer',null],['House Call',9],['Double Booking',15],['Door to Door',10],['Last Orders','orders']],
 [['Long Weekend',null],['Lunch Break',16],['Day Off',3],['Sabbatical',6],['Annual Leave','leave']],
 [['Parcel Post',null],['Sharp Delivery',11],['Same Day Delivery','single'],['Signed For','tube'],['Special Delivery','special']]];
const garb=[null,
 [['Hard Hat',null],['Sunday Best','sunday'],['Learner Driver','learner'],['Night Watch','night'],['Thinking Cap','cap']],
 [['Work Vest',null],['Body Warmer','puffer'],['Sharp Dresser','sharp'],['Graveyard Shift','graveyard'],['High Vis','vis']],
 [['Gauntlets',null],['Oven Ready','oven'],['Washing Up','washing'],['Double Time','double'],['Helping Hands','helping']]];
const finest={5:{arms:[['Scar Tissue','scar'],['Hold Please','hold'],['Noise Complaint','noise'],['Sick Leave','sick'],['Return to Sender','returned']],
  wear:[null,['Red Alert','alert'],['Lockdown','lockdown'],['Red Handed','redhanded']]},
 6:{arms:[['Permanent Damage','permanent'],['Conference Call','conference'],['The Eviction','eviction'],['Early Retirement','retirement'],['Final Delivery','final']],
  wear:[null,['Event Horizon','horizon'],['Dead Centre','centre'],['God Complex','complex']]}};
const look=o=>o.r>4?(o.s?finest[o.r].wear[o.s]:finest[o.r].arms[o.w]):(o.s?garb[o.s]:models[o.w])[o.r];
const sameKind=(a,b)=>a.s===b.s&&a.r===b.r&&(a.s>0||a.w===b.w);
// Everything you own helps a little, worn or not: guns with damage, the rest with health.
// Finding it again makes that grow, up to level ten.
const gives=[.5,1,2,3,5,9,16];
const starOf=o=>Math.min(10,Math.max(1,copies(o.n||1).level));
const shareOf=o=>gives[o.r]*(1+.1*(starOf(o)-1));
const owned=s=>{let damage=0,health=0;for(const list of [s.kit,s.bag])for(const o of list)if(o.s)health+=shareOf(o);else damage+=shareOf(o);return {damage,health}};
const price5=o=>o.r<4?5:o.r<5?10:15;
const yard=['Sandbags','Noticeboard','Fence','Floodlight','Watchtower'].map((name,i)=>({id:name.toLowerCase(),name,stage:[0,1,3,10,25][i]}))
 .concat(recruits.map(r=>({id:r.prop,name:r.item,crew:r.id})));
const milestones=[
 {id:'damage',name:'Damage',effect:'Heavy hits shove the front zombie back.'},
 {id:'rate',name:'Fire rate',effect:'Every tenth shot fires a burst.'},
 {id:'crit',name:'Critical hits',effect:'Critical kills pop the goggles off.'},
 {id:'impact',name:'Critical damage',unlock:10,effect:'Unlock orange double criticals.'},
 {id:'multi',name:'Multishot',unlock:25,effect:'A second muzzle trail with each volley.'},
 {id:'spill',name:'Overkill',unlock:40,effect:'Boost the damage left after a kill.'},
 {id:'luck',name:'Loot luck',unlock:60,effect:'Improve your chances of Legendary gear.'},
 {id:'tough',name:'Health',effect:'Take more hits before you go down.'},
 {id:'mend',name:'Recovery',effect:'Get more health back after each wave.'}
].map(m=>({...m,every:25}));
const weapons=['Staple Diet','Switchboard','Bell Ringer','Long Weekend','Parcel Post'];
const legends=['Overdue','Wrong Number','Last Orders','Annual Leave','Special Delivery'];
const types=['Runners','Single file','Crowd','Boss','Groups'];
const traits=[
 ['Fireworks','Critical shots also blast the next target.'],
 ['Cold snap','Hits deal 25% extra to frozen targets.'],
 ['Fast track','Kills shave 0.1 seconds off recharging abilities.'],
 ['Big game','Deal 10% more to the last zombie of each stage.'],
 ['Overtime','Shots hit 12% harder during Overdrive.'],
 ['Crowd control','Deal 8% more to full groups of four or more.']
];
const signatures=['Kills leave an explosive parcel for the next target.',
 'A relief shooter covers you every eight seconds.',
 'Every sixth shot blasts the crowd.',
 'Critical hits call a spectral sniper.',
 'A crate lands on the crowd every six seconds.',
 'Every fifth cast fires an extra copy.',
 'The toughest enemy is marked for your crew.',
 'An extra pair of hands fires every four seconds.'];
// One more for Uber Rare and another for Mythic, on top of the Legendary one. Guns by family, then helmet, chest, gloves.
const uberSigns=['Every kill makes the next second and a half 35% harder.',
 'Bullets ricochet into one more zombie.',
 'Shrapnel cuts the whole crowd every three seconds.',
 'Every hit on the same zombie makes the next one worse for it, up to 40%.',
 'Explosions bounce on to two more zombies.',
 'Abilities recharge 10% faster.','Take 15% less damage.','The extra pair of hands hits half as hard again.'];
const mythSigns=['Three beams cut through the line every three seconds.',
 'Every fifth volley hits every zombie standing.',
 'Each new crowd is dragged together and blasted before it can touch you.',
 'Critical hits are stored, and fired into the toughest zombie.',
 'A singularity opens in the crowd every four seconds.',
 'Abilities recharge 20% faster instead.','Take 30% less damage instead.','A second extra pair of hands.'];
const perks=['Standard issue','Green pulse • Third ability slot','Blue trails • Every eighth shot hits twice',
 'Arc charge • Every tenth ability hits twice','Gold rush • An air strike when Overdrive starts',
 'Afterimage • A ghost fires alongside you for three seconds in every twelve',
 'Halo • Three times the ghost'];
const chapters=['Normal','Outbreak','Infested','Overrun','Catastrophic','Apocalyptic','Extinction','Beyond Saving','Scientifically Unreasonable','Geoffrey Has Resigned'];
function chapter(n){
 const i=Math.floor((n-1)/100);
 return {number:i+1,name:chapters[i%10]+(i>=10?' • '+(1+Math.floor(i/10)):''),next:(i+1)*100+1};
}
const content={families,models,garb,finest,mutations,jobs,chapters,traits,signatures,perks,key,previousKey:'corpsecontrol.nightshift.v2',legacyKey:'corpsecontrol.nightshift.v1',abilities,acts,recruits,ranks,yard,milestones,weapons,legends,types,
 slots:['Weapon','Helmet','Chest','Gloves'],rarities:ranks.map(r=>r.name)};
const copy=x=>JSON.parse(JSON.stringify(x));
const stage=s=>s.farm||s.cleared+1;
const formation=n=>n%10===0?3:[0,1,2,4][(n-1)%4];
const level=s=>1+Math.floor(Math.sqrt(s.xp/60));
const salvage=o=>2+3*o.r+o.u+Math.ceil((o.l-1)/3);
// Clothes level off past 100. Weapons never do.
const wear=l=>l<=100?l:100+40*Math.log(l/100);
// Gear rolls are independent of kill RNG. Old items get stable traits too.
function rollTrait(o,i){
 let x=Math.imul(o.id+31*o.b+o.l*47+o.w*83+(o.reworks||0)*419+i*71,2654435761)>>>0;
 const pool=traits.map((_,k)=>k).filter(k=>k!==o.traits[i]&&!o.traits.includes(k));
 return pool[((x^(x>>>16))>>>0)%pool.length];
}
function catalogue(s,o,known=true){
 if(!o.traits){
  o.traits=[];
  while(o.traits.length<Math.min(o.r,2))o.traits.push(rollTrait(o,o.traits.length));
 }
 const id=fileId(o);
 const entry=s.files[id]??={stage:known?stage(s):0,kills:0,rarity:o.r,count:0};
 entry.rarity=Math.max(entry.rarity,o.r);
 entry.count++;
}
function fileId(o){return (['L','U','M'][o.r-4]||'G')+(o.s?4+o.s:o.w)}
function extend(s){
 // A save from before there was health starts as tough as it is strong
 for(const id of ['tough','mend'])s.training[id]??=s.cleared?Math.min(s.training.damage,s.training.rate,s.training.crit):0;
 s.health??=1;s.stand??=0;s.mut??={};s.saved??=0;
 for(const m of milestones.slice(3))s.training[m.id]??=0;
 s.cashExp??=0;
}
function prepare(s){
 extend(s);
 gather(s);
 if(!s.files){
  s.files={};
  for(const o of s.kit.concat(s.bag))catalogue(s,o,false);
 }
 s.cases??={};
 s.discovered??=s.seen.slice();
 s.visual??=31;
 return s;
}
// Store cash as a mantissa and a base-10 exponent. Fights have a shared
// exponent for all targets in a stage, so tiny and huge HP never mix.
const LN=Math.LN10, LC=Math.log(1.075), LW=Math.log(1.06), LG=Math.log(1.13);
const scaleOf=log=>Math.max(0,Math.floor(log/LN/90)-1)*90;
const combatExp=n=>scaleOf(Math.max(0,n-1)*LG);
const cashBand=n=>scaleOf(Math.max(0,n-1)*LW);
const shift=(amount,delta)=>amount===0||!delta?amount:
 delta>0&&Math.log10(amount)+delta>212?1e212:amount*10**Math.max(-300,Math.min(300,delta));
const exp=x=>Math.exp(Math.max(-480,Math.min(490,x)));
const weaponLog=o=>(o.l-1)*Math.log(1.045);
function value(o){
 const mod=(1+.18*o.r)*(1+.1*o.u)*(1+o.b/100)*(1+(o.bonus||0)/100);
 return o.s?Math.round((5+.36*wear(o.l))*mod*[1,1,1,1,2,2.5,3.2][o.r]*10)/10:
 Math.round(48*exp(weaponLog(o)-scaleOf(weaponLog(o))*LN)*[1,1.04,1.07,1.1,1.08][o.w]*mod);
}
const rating=o=>Math.log10(value(o))+(o.s?0:scaleOf(weaponLog(o)));
function gear(o){
 const [name,art]=look(o),i=o.s?4+o.s:o.w;
 const signs=[signatures,uberSigns,mythSigns].slice(0,Math.max(0,o.r-3)).map(a=>a[i]);
 return {...o,exp:o.s?0:scaleOf(weaponLog(o)),name,art,star:starOf(o),share:shareOf(o),found:o.n||1,spare:o.c||0,next:copies(o.n||1),signature:signs[0]||null,signs,reroll:10+o.r*5+Math.min(150,(o.reworks||0)*5),level:o.l+o.u,value:value(o),salvage:salvage(o),cost:o.u>=10?null:{coins:(35+9*o.l)*(o.u+1),scrap:2+2*o.u}};
}
const has=(s,rank,pick)=>s.rank>=rank&&s.mut?.[rank]===pick;
// Each rank is a breakthrough, and so is every 25th level of an upgrade.
const RANK=1.35;
function stats(s,n=stage(s),kit=s.kit,unit=combatExp(n)){
 const [w,h,c,g]=kit,u=s.training,rate=value(g),shield=Math.round((value(h)+value(c))*10)/10;
 const factor=n>0&&w.w===formation(n)?(w.r>=4?1.85:1.5):1;
 const rawShots=([4,12,1.65,.98,1.6][w.w]*(1+.04*w.u+.06*w.r+.004*(w.l-1))*(1+rate/100)*(1+u.rate*.012));
 // A soft knee keeps input and trial cadence reasonable. Overflow still
 // contributes to hit strength, so DPS never plateaus.
 const shots=rawShots<=24?rawShots:24+10*Math.log1p((rawShots-24)/10);
 const crit=Math.min(.65,.003*u.crit),critExtra=1+.25*Math.floor(u.crit/25)+.004*Math.max(0,u.crit-217),burst=Math.floor(u.rate/25);
 const impact=u.impact||0,multi=u.multi||0,spill=u.spill||0,luck=u.luck||0;
 const double=impact<25?0:Math.min(.65,.06+(u.crit+impact)*.00055);
 const triple=impact<100?0:Math.min(.45,.09+(impact-100)*.00035);
 const purple=impact<200?0:Math.min(.25,.04+(impact-200)*.0002);
 const critScale=critExtra*(1+.003*impact);
 const critMean=1+crit*critScale*(1+double*(1+triple*(2+purple*4)));
 const projectiles=1+Math.floor(multi/25)+Math.floor(Math.max(0,rawShots-24)/12);

 const late=x=>Math.max(0,x-260);
 // Once trained past the campaign, keep total upgrade growth in line
 // with the log of income. No stage bonus is granted for simply waiting.
 const steady=(LG-Math.log(1.045))*LC/LW-(Math.log(1.4)+Math.log(1.2))/25;
 const continueAt=x=>Math.max(0,x-1750);
 const extra=(steady-.0719)/5;
 const growth=.0194*late(u.damage)+.012*late(u.rate)+.012*late(u.crit)+.016*late(impact)+.0125*late(multi)
   +extra*(continueAt(u.damage)+continueAt(u.rate)+continueAt(u.crit)+continueAt(impact)+continueAt(multi));
 const base=value(w)*(1+rate/100)*(1+.018*Math.min(100,level(s)-1))*[1,1,1,1,1.25,1.6,2.1][w.r]*(1+.025*u.damage)*RANK**s.rank*(has(s,1,0)?1.1:1)*(has(s,2,0)?1.1:1)*(1+owned(s).damage/100);
 const exponent=growth+Math.log(1.4)*Math.floor(u.damage/25)+Math.log(1.2)*burst+(scaleOf(weaponLog(w))-unit)*LN;
 const nominal=base*factor*(s.at<s.boost?1.6:1)/shots*(1+.012*u.rate)*critMean*(1+.004*multi+.08*(projectiles-1));
 // A player may revisit stage 1 with a weapon hundreds of orders
 // stronger. Only saturate excess damage in that particular fight.
 const hit=exponent>420||nominal>1e200?exp(Math.log(nominal)+exponent):nominal*exp(exponent);
 const dps=hit*shots;
 const mods=Array(traits.length).fill(0);
 for(const o of kit)for(const k of o.traits||[])mods[k]++;
 return {mods,critExtra:critScale,critMean,double,triple,purple,projectiles,unit,
  carry:.60*spill/(spill+180),luck:.8*luck/(luck+200),follow:factor>1?follow(s.tuning[w.w]):0,shots,hit,dps,crit,rate,shield,factor,power:Math.max(1e-225,Math.round(dps*(1+shield/100))||dps*(1+shield/100))};
}
const prices={tough:9,mend:11,damage:12,crit:7,rate:10,impact:18,multi:22,spill:14,luck:25};
const cost=(id,n,unit=0)=>{
 const x=LC*n-unit*LN;
 if(x>500)return 1e240;
 return !unit?Math.ceil(prices[id]*1.075**n):prices[id]*exp(x);
};
// Match recurring upgrade growth after the early campaign. A boss at
// each chapter boundary costs an extra push, then the pressure eases.
const fuller=n=>1+3.2*n/(n+400);
function goal(n){
 const late=Math.max(0,n-260),unit=combatExp(n);
 const ramp=(1+late/300)**4.4*Math.max(1,n/2100)**.65*(1+late/900)**3.5;
 const wall=n>260&&n%100===0?1.5:n%10?1:1.1;
 // What a collection that keeps up is worth by now
 return 39*(!unit?1.13**(n-1):exp((n-1)*LG-unit*LN))*wall*ramp*fuller(n);
}
const WAVES=4,CROWD=8;
// How long he keeps going by himself. Every rank buys a longer shift.
const awayHours=s=>[6,7,8,9,10,12][s.rank]||6;
const isBoss=n=>n===3||n%5===0;
// Fair fight lengths: about a second for each zombie, then the big one.
const bigOne=n=>n%10===0?15:n%5===0?11:n===3?8:6;
const BOSS_TIME=30000;
// How hard they hit, as a share of a brand new squad's health each second. Five of a crowd
// hurt as much as one big zombie. It grows about as fast as a squad that keeps up does.
const HURT=.0206,EACH=.2,LAST=.2;
const fierce=n=>(1+.0085*n)*(1+n/(n+190))*toll(.4)/toll(.4+.4*n/(n+220))*fuller(n);
const toughness=(s,kit=s.kit)=>{const a=value(kit[1])+value(kit[2]);return (1+.01*s.training.tough)*(1+a/(a+200))*(1+owned(s).health/100)*(has(s,1,1)?1.15:1)/[1,1,1,1,1,.85,.7][kit[2].r]};
// The share of what you lost that comes back after each wave. It never works during one.
const mend=s=>.4+.4*s.training.mend/(s.training.mend+200)+(has(s,2,1)?.1:0);
const haste=s=>[1,1,1,1,1,.9,.8][s.kit[1].r]*(has(s,5,1)?.8:1);
const toll=q=>{const p=1-q;return 11+7.92*(p+p*p+p*p*p)};
// What decides a fight is how hard you hit, how long you last and how well you recover.
const might=(s,n,cache)=>tickStats(s,n,cache).power*toughness(s)*toll(.4)/toll(mend(s));
// The same fight on paper: how much of a stage a squad gets through at a given strength.
const WORK=CROWD*1.1,TOTAL=3*WORK;
function reach(n,r,q){
 const k=HURT*fierce(n)/r;let h=1;
 for(let w=0;w<3;w++){
  const cost=k*EACH*1.1*CROWD*(CROWD+1)/2;
  if(cost>=h)return WORK*(w+1-Math.sqrt(1-h/cost));
  h-=cost;h+=(1-h)*q;
 }
 return Math.min(TOTAL+h/k,TOTAL+bigOne(n));
}
const strengthFor=(n,work,q)=>{
 let lo=1e-6,hi=1e6;
 for(let i=0;i<60;i++){const mid=Math.sqrt(lo*hi);if(reach(n,mid,q)>=work)hi=mid;else lo=mid}
 return hi;
};
// Face value for first clears and the random contents of pockets.
const wage=n=>9*(cashBand(n)?exp((n-1)*LW-cashBand(n)*LN):1.06**(n-1));
const openSlots=s=>s.rank?3:1+(s.luck.extraSlot||Object.keys(s.cards).length>=2);
// One copy to learn, then 2, 3, ... to level. Keep raw counts in v2.
function copies(n){
 const level=Math.floor((Math.sqrt(1+8*n)-1)/2);
 return {level,copies:n-level*(level+1)/2,needed:level+1,totalCopies:n};
}
const follow=level=>Math.min(.30,.03*level);
const price=level=>level>=10?null:100*2**level;
function view(s){
 const n=stage(s),next=ranks[s.rank+1],st=stats(s);
 const frontier=s.cleared+1;
 const posters=recruits.map(r=>({id:r.id,progress:s.search[r.id]/r.search,clues:Math.floor(4*s.search[r.id]/r.search),found:!!s.team[r.id],level:s.team[r.id]||0,pinned:s.pin===r.id,ready:s.search[r.id]>=r.search&&!s.team[r.id]}));
 const cards=abilities.map((a,i)=>({id:a.id,...copies(s.cards[a.id]||0),remaining:Math.max(0,(s.cool[a.id]||0)-s.at),act:s.crew.includes(recruits[i].id)?acts[i].id:null}));
 return copy({files:s.files,cases:s.cases,discovered:s.discovered,visual:s.visual,at:s.at,started:s.started,play:s.play,stage:n,cleared:s.cleared,farm:s.farm,hold:s.hold,step:s.step,patrols:WAVES,size:size(s),progress:(s.step+s.progress)/WAVES,
 pay:2,awayHours:awayHours(s),chapter:chapter(n),cashExp:s.cashExp,bonus:wage(frontier),transitionCents:s.transitionCents,
 records:s.records,promotions:s.promotions,rematch:s.replay||null,block:s.block||null,health:s.health,standing:s.stand>1,toughness:toughness(s),maxHealth:Math.round(1000*toughness(s)),recovery:mend(s),might:might(s,frontier),retryAt:s.block?retryAt(s.block):0,bossLeft:s.boss||s.step===WAVES-1?Math.max(0,BOSS_TIME-(s.play-s.waveAt)):null,wave:s.wave,
 tuning:s.tuning.map((level,w)=>({w,level,cost:price(level),unlocked:s.cleared>=25,follow:follow(level),next:follow(level+1)})),
 type:types[formation(n)],match:formation(n),goal:goal(n),frontier:{stage:frontier,unit:combatExp(frontier),power:stats(s,frontier).power,goal:goal(frontier),match:formation(frontier)},stats:st,targets:s.targets,walkSpeed:1,boss:s.boss,down:s.down,
 level:level(s),xp:s.xp,rank:s.rank,mutations:s.mut,owned:owned(s),haste:haste(s),tasks:next?tasks(s,next.id):[],promotion:next?.available&&eligible(s,next)?next.id:null,
 coins:s.coins,cents:s.cents,scrap:s.scrap,total:s.total,drops:s.drops,kit:s.kit.map(gear),bag:s.bag.map(gear),
 autoScrap:s.auto,sound:s.sound,cert:s.cert,best:s.best,eggs:s.eggs,boost:Math.max(0,s.boost-s.at),ready:Math.max(0,s.ready-s.at),
 auto:s.casting,abilities:cards,slots:s.slots,slotCount:openSlots(s),crew:s.crew,posters,pin:s.pin,
 yard:yard.filter(y=>y.crew?posters.some(p=>p.id===y.crew&&p.clues>=3):s.cleared>=y.stage).map(y=>y.id),
 training:milestones.map(m=>({id:m.id,locked:(m.unlock||0)>s.cleared,level:s.training[m.id],cost:cost(m.id,s.training[m.id],s.cashExp),priceLog:Math.log10(prices[m.id])+s.training[m.id]*LC/LN,next:25*(1+Math.floor(s.training[m.id]/25))})),
 panel:st.unit===combatExp(frontier)?st:stats(s,n,s.kit,combatExp(frontier)),trial:{item:s.kit[0],stats:stats({...s,boost:0},-1,s.kit,combatExp(frontier))},effects:s.effects,damage:credited(s),freezeCredit:s.freezeCredit});
}
function fresh(now,seed=1){
 const kit=[0,1,2,3].map(s=>({id:s+1,s,w:0,r:0,l:1,u:0,b:0}));
 return {v:2,at:now,started:true,seed,step:0,progress:0,cert:[],seq:4,coins:100,cents:0,parts:0,scrap:4,cleared:0,farm:0,hold:false,xp:0,total:0,best:0,rare:false,auto:false,bag:[],kit,boost:0,ready:0,sound:false,eggs:[],drops:0,
 play:0,rank:0,tuning:[0,0,0,0,0],cardFloor:{},freezeCredit:{},...ledger(),luck:newLuck(),training:{damage:0,rate:0,crit:0},casting:true,crew:[null,null],slots:[null,null,null],cards:{},team:{},cool:{},pin:'alf',search:Object.fromEntries(recruits.map(r=>[r.id,0])),
 targets:[],boss:false,down:[],effects:{},damage:{hero:0},foundAt:{},firstAct:null,seen:[],serial:0,fmt:2,wave:0,waveAt:0,block:null};
}
const integer=(v,max=1e14)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
// Money outgrows whole numbers in the end, so it only has to be a real amount.
const amount=v=>Number.isFinite(v)&&v>=0;
const progressOK=p=>p&&Number.isFinite(p.progress)&&p.progress>=0&&p.progress<1&&integer(p.step??0,500);
function check(s){
 const fail=()=>{throw new Error('Night Shift needs recovery. Preserve the original save.')};
 if(s?.luck!==undefined){
  const f=s.luck;
  if(!f||!integer(f.found,6)||typeof f.extraSlot!=='boolean'||!f.clue||
     !['vial','gear','gold','card'].every(k=>amount(f[k]))||
     !recruits.every(r=>amount(f.clue[r.id]??0)))fail();
 }
 if(s.files!==undefined){
  if(!s.files||typeof s.files!=='object'||Array.isArray(s.files)||!Object.entries(s.files).every(([k,e])=>/^[LGUM][0-7]$/.test(k)&&e&&integer(e.stage)&&integer(e.kills)&&integer(e.rarity,6)&&integer(e.count)))fail();
  if(!s.discovered?.every(k=>acts.some(a=>a.id===k))||!integer(s.visual,31)||!s.cases||!Object.entries(s.cases).every(([k,v])=>/^[0-2]$/.test(k)&&integer(v,30000)))fail();
  for(const o of s.kit.concat(s.bag))if(!s.files[fileId(o)]||!Array.isArray(o.traits)||o.traits.length!==Math.min(2,o.r)||new Set(o.traits).size!==o.traits.length||!o.traits.every(k=>integer(k,traits.length-1))||!integer(o.reworks??0))fail();
 }
 const item=o=>(o?.bonus===undefined||integer(o.bonus,45))&&o&&integer(o.id)&&integer(o.s,3)&&integer(o.w,4)&&integer(o.r,6)&&integer(o.n??1,1e12)&&integer(o.c??0,1e12)&&integer(o.u,10)&&integer(o.b,12)&&integer(o.l,1e6)&&o.l>0;
 if(!s||![1,2].includes(s.v)||!progressOK(s)||!integer(s.cleared,1e6)||!integer(s.farm,s.cleared)||
 !amount(s.coins)||!integer(s.cashExp??0,1e7)||(s.cashExp??0)%90!==0||!integer(s.attackExp??0,1e7)||!['at','seq','scrap','xp','total','best','seed','boost','ready','drops'].every(k=>integer(s[k]))||
 !integer(s.cents??0,99)||!integer(s.parts??0,99)||!Array.isArray(s.eggs)||
 !Array.isArray(s.kit)||s.kit.length!==4||!s.kit.every((o,i)=>item(o)&&o.s===i)||
 !Array.isArray(s.bag)||s.bag.length>80||!s.bag.every(item)||s.parked&&!progressOK(s.parked))fail();
 const ids=s.kit.concat(s.bag).map(o=>o.id);
 if(new Set(ids).size!==ids.length||Math.max(...ids)>s.seq)fail();
 if(s.v===1)return;
 if(s.replay)fail();
 if(s.records!==undefined){
  if(!Array.isArray(s.records)||s.records.length>albumLimit||
     new Set(s.records.map(x=>x.id)).size!==s.records.length||
     !s.records.every(x=>integer(x.id,s.cleared)&&x.id>0&&x.stage===x.id&&amount(x.hp)&&x.hp>0&&
      integer(x.time,BOSS_TIME)&&x.time>0&&integer(x.best,x.time)&&x.best>0&&integer(x.tries)&&x.tries>0&&
      integer(x.rank,5)&&integer(x.promotion,5)&&integer(x.level)&&item(x.weapon)&&x.weapon.s===0&&
      Array.isArray(x.crew)&&x.crew.length===2&&x.crew.every(v=>v===null||recruits.some(r=>r.id===v))&&
      (x.look===null||outfit(x.look))))fail();
  const fallsOK=a=>Array.isArray(a)&&a.length<=2&&a.every(f=>f&&integer(f.time,BOSS_TIME)&&recruits.some(r=>r.id===f.id));
  if(s.falls!==undefined&&!fallsOK(s.falls))fail();
  if(!Array.isArray(s.promotions)||s.promotions.length>5||
     !s.promotions.every(p=>p&&fallsOK(p.falls||[])&&integer(p.id,6)&&p.id>0&&integer(p.stage,s.cleared)&&(p.record===null||s.records.some(x=>x.promotion===p.id&&x.id===p.record&&x.stage===p.stage))))fail();
  if(!integer(s.tries)||!integer(s.grandfather,5)||!integer(s.xpRest,35)||!amount(s.cashRest)||
     !amount(s.transitionCents)||!amount(s.displayCash)||!amount(s.displayXp)||
     (s.lootSeed!==null&&!integer(s.lootSeed,4294967295)))fail();
 }
 if(s.tuning!==undefined&&(!Array.isArray(s.tuning)||s.tuning.length!==5||!s.tuning.every(x=>integer(x,10))))fail();
 if(!integer(s.followReady??0))fail();
 if(s.cardFloor&& !abilities.every(a=>integer(s.cardFloor[a.id]??0,s.cards?.[a.id]||0)))fail();
 if(s.freezeCredit&&!Object.entries(s.freezeCredit).every(([id,x])=>
    (id==='hero'||recruits.some(r=>r.id===id))&&Number.isFinite(x)&&x>=0&&x<=s.damage?.[id]))fail();
 const laneOK=p=>!p.legacy||(integer(p.legacy.len,500)&&p.legacy.len>p.step&&integer(p.legacy.m,250)&&p.legacy.m>0);
 const validTargets=ts=>Array.isArray(ts)&&ts.length<=CROWD&&ts.every(t=>t&&integer(t.id)&&t.hp>0&&t.hp<=t.max&&Number.isFinite(t.max));
 if(!laneOK(s)||!validTargets(s.targets)||s.parked&&(!laneOK(s.parked)||(s.parked.targets&&!validTargets(s.parked.targets))))fail();
 if(!Number.isFinite(s.damage?.hero)||!Number.isFinite(s.assist??0)||!Number.isFinite(s.rounds??0))fail();
 if(!s.mut||typeof s.mut!=='object'||!Object.entries(s.mut).every(([k,v])=>/^[1-6]$/.test(k)&&(v===0||v===1))||!integer(s.saved,3))fail();
 if(!(s.health>0&&s.health<=1)||!integer(s.stand,3001))fail();
 if(!integer(s.play)||!integer(s.serial)||!integer(s.rank,6)||!integer(s.rem,499)||
 !s.targets.length||
 ![s.seen,s.down,s.cert,s.crew,s.slots].every(Array.isArray)||!s.effects||!s.damage||
 s.crew.length!==2||s.slots.length!==3||!s.cards||!s.team||!s.cool||
 !milestones.every(m=>integer(s.training?.[m.id],2e6))||
 !recruits.every(r=>integer(s.search?.[r.id],r.search)&&integer(s.team[r.id]??0))||
 !abilities.every(a=>integer(s.cards[a.id]??0)&&integer(s.cool[a.id]??0))||
 !s.slots.every(id=>id===null||abilities.some(a=>a.id===id&&s.cards[id]))||
 !s.crew.every(id=>id===null||recruits.some(r=>r.id===id&&s.team[id]))||
 s.pin!==null&&!recruits.some(r=>r.id===s.pin))fail();
}
function rand(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296}
function emit(out,s,type,data={}){
 if(out)out.push({type,at:s.at,source:'hero',target:null,...data});
}
function ledger(){
 return {records:[],promotions:[],tries:0,grandfather:0,transitionCents:0,
  cashRest:0,xpRest:0,displayCash:0,displayXp:0,lootSeed:null};
}
function newLuck(){
 return {vial:0,gear:0,gold:0,card:0,clue:{},extraSlot:false,found:0};
}
function upgradeLuck(s){
 if(s.luck)return;
 s.luck=newLuck();
 s.luck.extraSlot=s.play>=300000;
 s.grandfather=Math.max(s.grandfather,s.rank,...oldStages.map((n,i)=>n<=s.cleared?i:0));
}
// The three things a rank asks for, and how far along you are
function tasks(s,rank){
 const j=jobs[rank],best=i=>s.kit.concat(s.bag).reduce((a,o)=>o.s===i?Math.max(a,o.r):a,0);
 return [{id:'stage',have:Math.min(s.cleared,ranks[rank].stage),need:ranks[rank].stage},
  {id:'kills',have:Math.min(s.total,j.kills),need:j.kills},
  j.found?{id:'found',have:Math.min(Object.keys(s.team).length,j.found),need:j.found}:
   {id:'worn',rarity:j.worn,have:s.kit.filter(o=>o.r>=j.worn).length,need:4}];
}
// Five spares make the next one up, ten make an Uber Rare and fifteen a Mythic.
const gate=r=>r===4?150:r===5?300:0;
function recipe(s,id){
 const o=s.kit.concat(s.bag).find(x=>x.id===id);
 if(!o||o.r>5)return null;
 const need=price5(o),have=o.c||0,stage=gate(o.r),open=s.cleared>=stage;
 return {id,to:o.r+1,need,have,stage,open,times:open?Math.floor(have/need):0,ok:open&&have>=need,
  result:gear({...o,r:o.r+1,n:1,c:0,bonus:undefined})};
}
function fuse(s,o,times,out){
 o.c-=times*price5(o);
 const mine=s.kit.concat(s.bag).find(x=>sameKind(x,{...o,r:o.r+1}));
 let made=mine;
 if(mine){mine.l=Math.max(mine.l,o.l);mine.n+=times;mine.c+=times}
 else{made={id:++s.seq,s:o.s,w:o.w,r:o.r+1,l:o.l,u:o.u,b:o.b,n:times,c:times-1};catalogue(s,made);s.bag.unshift(made)}
 s.gearAt=(s.gearAt||0)+1;
 emit(out,s,'fused',{item:gear(made),times,fresh:!mine});
}
const eligible=(s,r)=>s.grandfather>=r.id||s.luck?.found>=r.id;
function deposit(s,cash,xp,out,unit=0){
 if(unit>s.cashExp){
  s.coins=shift(s.coins+s.cents/100,s.cashExp-unit);
  s.cents=0;s.cashExp=unit;
 }
 if(s.cashExp){s.coins+=shift(cash/100,unit-s.cashExp);cash=0}

 const was=level(s);
 s.cents+=cash;s.coins+=Math.floor(s.cents/100);s.cents%=100;
 s.parts+=xp;s.xp+=Math.floor(s.parts/100);s.parts%=100;
 s.displayCash+=cash;s.displayXp+=xp;
 if(was!==level(s))emit(out,s,'levelUp',{level:level(s)});
}
// A kill is the only source of loot. Independent droughts are saved, including
// fractional chances on easy stages. No guaranteed countdown or wall-clock rolls.
function roll(s,bag,key,chance,weight=1){
 const dry=bag[key]||0;
 const p=chance*(1+Math.min(5,Math.max(0,dry*chance-.65)*1.6));
 const hit=rand(s)<1-Math.pow(1-Math.min(.80,p),weight);
 bag[key]=hit?0:dry+weight;
 return hit;
}
function credit(s,t,out){
 s.total++;
 const combat=s.seed;
 s.seed=s.lootSeed??(combat^0x9362ac41)>>>0;
 const n=stage(s),f=s.luck,m=s.away?1:2;
 const gap=Math.max(0,s.cleared-n);
 const recovery=s.farm&&!s.hold&&s.block;
 const lootLevel=recovery?Math.max(n,s.cleared-4):n;
 const w=(t.big?(t.boss?10:6):1)*Math.max(recovery ? .57 : .002,.90**gap);
 const coins=t.big||rand(s)<.33;
 const cents=coins?m*Math.round(100*wage(lootLevel)*w*(.5+rand(s))/(t.big?30:10)):0;
 const xpHundredths=m*Math.round((400+50*Math.min(lootLevel,200))*w/30);
 deposit(s,cents,xpHundredths,out,cashBand(lootLevel));
 s.displayCash=s.displayXp=0;
 if(cents)emit(out,s,'coins',{unit:cashBand(lootLevel),cents,xpHundredths,target:t.id});
 if(rand(s)<.014*w){
  s.scrap+=m;emit(out,s,'salvage',{amount:m,target:t.id});
 }
 if(roll(s,f,'gear',s.drops ? .003 : .032,w))findGear(s,lootLevel,t.boss,out);
 if(roll(s,f,'card',Object.keys(s.cards).length ? .00065 : .012,w)){
  const p=rand(s);
  const i=p<.002?7:p<.006?5:p<.02?6:p<.04?4:p<.12?3:p<.26?2:p<.52?1:0;
  unlock(s,abilities[i].id,out);fill(s);
 }
 if(s.pin){
  const i=recruits.findIndex(r=>r.id===s.pin);
  if(i>=0&&roll(s,f.clue,s.pin,1/[70,340,1400,5200,28000,115000,18500,76000][i],w))search(s,out);
 }
 const next=Math.max(s.rank,s.grandfather,f.found)+1;
 if(next<=6&&tasks(s,next).every(j=>j.have>=j.need)){
  f.found=next;
  emit(out,s,'catalyst',{rank:next,target:t.id});
 }
 s.lootSeed=s.seed;s.seed=combat;
}
function conversion(s,old){
 const n=s.cleared+1,p=old.farm?old.parked:old;
 if(!p)return;
 const packs=n<10?1:n===10?2:n<=20?Math.ceil((360+(n-10)*345)/300):n<=30?46:n<=50?96:n<=75?152:229;
 const frac=Math.min(1,((p.step||0)+(p.progress||0))/(p.legacy?.len||packs));
 s.transitionCents=Math.round(wage(n)*100*frac);
 deposit(s,s.transitionCents,0,null);s.displayCash=0;
}
// Stages used to be made of patrols. Everything earned stays; the stage in
// progress simply starts again in its new, much shorter form.
function modern(s){
 s.fmt=2;s.step=0;s.progress=0;s.targets=[];s.boss=false;s.down=[];s.block=null;
 s.wave??=0;s.waveAt=s.play;s.tries=0;s.falls=[];
 delete s.legacy;delete s.parked;
 if(!s.hold)s.farm=0;
}
function backfill(s){
 // Pre-camera fights have no trustworthy time or outfit. Keep earned ceremonies.
 for(const r of ranks)if(r.id>s.rank&&eligible(s,r)){
  const n=Math.min(s.cleared,r.stage);
  s.promotions.push({id:r.id,stage:n,record:null});
 }
}
function migrate(old){
// Copy everything earned. Never re-award anything.
 const s={...fresh(old.at),rem:0};
 for(const k of ['at','seed','seq','coins','cents','parts','scrap','xp','cert','drops','kit','bag','total','rare','sound','auto','eggs','boost','ready','best','cleared','farm'])if(Object.hasOwn(old,k))s[k]=old[k];
 s.started=old.started!==false;
 s.hold=typeof old.hold==='boolean'?old.hold:s.farm>0&&s.farm<s.cleared;
 s.cert=Array.isArray(old.cert)?old.cert.filter(w=>integer(w,4)):[];
 conversion(s,old);modern(s);delete s.luck;upgradeLuck(s);backfill(s);
 if(s.cleared>=1){s.cards.grenade=1;s.slots[0]='grenade'}
 return s;
}
function load(text,now,seed=now>>>0){
 if(!integer(now)||!integer(seed))throw Error('Invalid clock or seed');
 let s;
 if(text==null)s={...fresh(now,seed),rem:0};
 else{
  const old=JSON.parse(text);
  if(old?.v===2&&old.search){
   const upgrade=old.search.pip===undefined;
   old.search.pip??=0;old.search.sid??=0;
   if(upgrade&&old.pin===null&&old.team?.bea)old.pin='pip';
  }
  if(old?.v===2&&old.training)extend(old);
  check(old);
  if(old.v===2){old.foundAt??={};
   if(old.records===undefined){
    Object.assign(old,ledger());
    old.grandfather=[10,25,50,75,100].filter(n=>old.cleared>=n).length;backfill(old);
   }
   old.tuning??=[0,0,0,0,0];old.freezeCredit??={};
   old.cardFloor??={...old.cards}; // pre-change abilities never lose power
   if(old.fmt!==2){conversion(old,old);modern(old);spawn(old,null);check(old)}
   upgradeLuck(old);prepare(old);check(old);return old;}
  s=migrate(old);
 }
 spawn(s,null);prepare(s);check(s);return s;
}
function save(s){if(s.replay)throw Error('Practice only');check(s);return JSON.stringify(s)}
function absorb(mine,o){
 mine.l=Math.max(mine.l,o.l);mine.b=Math.max(mine.b,o.b);mine.u=Math.max(mine.u,o.u);
 if((o.bonus||0)>(mine.bonus||0))mine.bonus=o.bonus;
 mine.n=(mine.n||1)+(o.n||1);mine.c=(mine.c||0)+(o.c||0)+1;
}
// An old bag full of odds and ends becomes one of each, and every one of them still counts
function gather(s){
 for(const o of s.kit.concat(s.bag)){o.n??=1;o.c??=0;delete o.m;delete o.lock}
 const keep=[];
 for(const o of s.bag.slice().sort((a,b)=>rating(b)-rating(a))){
  const mine=s.kit.concat(keep).find(x=>sameKind(x,o));
  if(mine)absorb(mine,o);else keep.push(o);
 }
 if(keep.length!==s.bag.length)s.bag=keep;
}
function findGear(s,n,boss,out){
 let slot=rand(s)<.42?0:1+Math.floor(rand(s)*3),p=rand(s);
 const r=roll(s,s.luck,'gold',.008*(1+.8*s.training.luck/(200+s.training.luck)),boss?2:1)?4:p<(boss ? .115 : .055)?3:p<.23?2:p<.56?1:0;
 const o={id:++s.seq,s:slot,w:Math.floor(rand(s)*5),l:n,r,u:0,b:1+Math.floor(rand(s)*12)};
 // Exceptional rolls keep their extra power across all upgrades.
 if(r===4||rand(s)<.065)o.bonus=r===4?30+Math.floor(rand(s)*16):12+Math.floor(rand(s)*14);
 // One Legendary in fifty from stage 150 turns out to be something else
 if(r===4&&n>=150&&(Math.imul(o.id,40503)>>>7)%50===0)o.r=5;
 o.n=1;o.c=0;
 catalogue(s,o);s.drops++;if(r>=2)s.rare=true;
 const mine=s.kit.concat(s.bag).find(x=>sameKind(x,o));
 if(mine){
  // You have one. Keep the best of both, and count the spare
  const star=starOf(mine);
  absorb(mine,o);s.scrap+=salvage(o);s.gearAt=(s.gearAt||0)+1;
  if(r>=3||starOf(mine)>star)emit(out,s,'copy',{item:gear(mine),up:starOf(mine)>star});
  return;
 }
 s.bag.unshift(o);s.gearAt=(s.gearAt||0)+1;
 emit(out,s,'drop',{item:gear(o)});
}
function unlock(s,id,out){
 const previous=s.cards[id]||0;
 s.cards[id]=previous+1;
 if(!previous)emit(out,s,'abilityReady',{id});
 else if(out&&copies(previous).level!==copies(previous+1).level)
  emit(out,s,'abilityLevel',{id,...copies(previous+1)});
}
function fill(s){
 for(const a of abilities)if(s.cards[a.id]&&!s.slots.includes(a.id)){
  const i=s.slots.indexOf(null);
  if(i>=0&&i<openSlots(s))s.slots[i]=a.id;
 }
}
function claim(s,r,out){
 s.foundAt[r.id]=s.play;
 s.team[r.id]=Math.max(1,Math.ceil(level(s)*.8));
 const i=s.crew.indexOf(null);
 if(i>=0)s.crew[i]=r.id;
 if(!s.cards[r.ability])unlock(s,r.ability,out);
 fill(s);
 emit(out,s,'recruit',{id:r.id,line:r.line});
 if(s.pin===r.id)s.pin=recruits.find(x=>!s.team[x.id])?.id||null;
}
function search(s,out){
 if(!s.pin)return;
 const r=recruits.find(x=>x.id===s.pin),was=s.search[r.id];
 const t=s.search[r.id]=Math.min(r.search,was+Math.ceil(r.search/4));
 const clues=Math.floor(4*t/r.search);
 if(clues===Math.floor(4*was/r.search))return;
 emit(out,s,'clue',{id:r.id,index:clues-1});
 if(clues===3)emit(out,s,'yardItem',{id:r.prop});
 if(clues===4){
  emit(out,s,'searchComplete',{id:r.id});
  // Auto-claim so a long absence never stalls the next search.
  claim(s,r,out);
 }
}
const size=s=>s.step<WAVES-1?CROWD:1;
function spawn(s,out){
 // Rebase already-running turrets and other lingering attacks too.
 const newUnit=combatExp(stage(s));
 if(newUnit!==(s.attackExp||0)){
  for(const key of ['turret','wreckHit','sting'])if(s.effects[key])s.effects[key]=Math.min(1e210,shift(s.effects[key],(s.attackExp||0)-newUnit));
  s.attackExp=newUnit;
 }
 const n=stage(s),big=s.step===WAVES-1;
 if(big)s.originalHealth=goal(n)*bigOne(n);
 s.boss=big&&isBoss(n);s.wave++;s.waveAt=s.play;s.down=[];
 const unit=goal(n)*1.1/(1+(value(s.kit[1])+value(s.kit[2]))/100);
 const max=big?unit/1.1*bigOne(n):unit;
 s.targets=Array.from({length:size(s)},()=>({id:++s.serial,hp:max,max,boss:s.boss,big}));
 // Only the first fight for a new rank is staged: your crew fall, you finish it.
 s.drama=s.boss&&n>s.cleared&&ranks.some(r=>r.stage===n&&r.id>Math.max(s.rank,s.grandfather));
 if(big&&n>s.cleared){s.tries++;s.falls=[]}
 if(s.boss)emit(out,s,'bossStart',{stage:n});
}
function go(s,farm,out){
 s.farm=farm;s.step=0;s.progress=0;s.targets=[];s.health=1;s.stand=0;s.saved=0;spawn(s,out);
}
// Pushing is the default. Losing only sends you back until you have a real chance.
function route(s,out,cache){
 if(!s.farm||s.hold)return;
 const n=s.cleared+1,b=s.block;
 if(!b||b.stage!==n||might(s,n,cache)>=retryAt(b)){
  go(s,0,out);emit(out,s,'stage',{stage:n});
 }
}
const retryAt=b=>b.power*(b.need?Math.max(1.05,.9*b.need):1.1);
function beaten(s,out){
 const n=stage(s),alive=s.targets.reduce((a,t)=>a+t.hp/t.max,0)/size(s);
 const first=n>s.cleared,step=s.step;
 // Against the big one, being stronger helps twice: you hit harder, and arrive with more health.
 // In a crowd, compare how far you got with how far that strength gets on paper.
 const need=step===3?Math.max(1.04,Math.pow(1/Math.max(.02,1-alive),.6)):
  Math.max(1.06,strengthFor(n,TOTAL+bigOne(n)-1e-6,mend(s))/strengthFor(n,Math.max(.05,WORK*(step+1-alive)),mend(s)));
 if(first)s.block={stage:n,power:might(s,n),left:Math.min(1,alive),need,step};
 emit(out,s,'failed',{stage:n,step,left:alive,zombies:s.targets.length,need,first});
 let farm=first?s.cleared:Math.max(1,n-1);
 // Highest cleared fight estimated to take about 12 seconds, including the big zombie.
 while(farm>1&&goal(farm)*(26.4+bigOne(farm))>12*stats(s,farm).power)farm--;
 go(s,farm,out);
}
function finish(s,out){
 const n=stage(s),first=n>s.cleared;
 s.progress=0;
 if(++s.step<WAVES){s.health+=(1-s.health)*mend(s);emit(out,s,'wave',{stage:n,step:s.step});spawn(s,out);return}
 s.step=0;s.health=1;s.stand=0;s.saved=0;
 if(first){
  const cents=Math.round(100*wage(n))*(s.away?1:2);
  deposit(s,cents,0,out,cashBand(n));if(!s.cashExp)s.displayCash-=cents;
  emit(out,s,'coins',{unit:cashBand(n),cents,xpHundredths:0,first:true});
  photograph(s,n,out);
  s.tries=0;
 }
 fill(s);
 for(const id of Object.keys(s.team)){
  s.team[id]=Math.max(s.team[id],Math.ceil(level(s)*.8));
  if(s.crew.includes(id)&&s.team[id]<level(s))s.team[id]++;
 }
 if(first){
  const delta=combatExp(n)-combatExp(n+1);
  if(delta){
   for(const table of [s.damage,s.freezeCredit])for(const id of Object.keys(table))table[id]=shift(table[id],delta);
   s.assist=shift(s.assist||0,delta);
  }
  s.cleared=n;s.block=null;
  emit(out,s,'stage',{stage:s.cleared+1,cleared:n});
  for(const y of yard)if(y.stage===n)emit(out,s,'yardItem',{id:y.id});
 }else emit(out,s,'patrol',{stage:n});
 if(first&&s.farm)s.farm=0;
 spawn(s,out);
}
// Discrete combat ticks make short updates and overnight runs identical.
const toughest=s=>s.targets.reduce((a,t)=>!a||t.hp>a.hp?t:a,null);
// Account for Dot without changing attack order, crew budget or actual HP.
// Never award prevented overkill. Damage transfers in the report sum to zero.
// One small, immutable portrait per milestone or memorable first victory.
// Stored health is before the player's armour mitigation, even after future retunes.
const albumLimit=20;
function outfit(o){
 let left=256;
 function valid(x,d){
  if(--left<0||d>6)return false;
  if(x===null||typeof x==='boolean'||Number.isFinite(x))return true;
  if(typeof x==='string')return x.length<=256;
  if(Array.isArray(x))return x.length<=64&&x.every(v=>valid(v,d+1));
  return x&&typeof x==='object'&&[null,Object.prototype].includes(Object.getPrototypeOf(x))&&
   Object.keys(x).every(k=>/^[a-zA-Z0-9_-]{1,48}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&valid(x[k],d+1));
 }
 if(!o||typeof o!=='object'||Array.isArray(o)||!valid(o,0))return false;
 let bytes=0;
 for(const c of JSON.stringify(o)){
  const n=c.codePointAt(0);
  bytes+=n<128?1:n<2048?2:n<65536?3:4;
 }
 return bytes<=2048;
}
function photograph(s,n,out){
 const time=Math.min(BOSS_TIME,Math.max(500,s.play-s.waveAt)),tries=Math.max(1,s.tries);
 const promotion=ranks.find(x=>x.stage===n&&x.id>Math.max(s.rank,s.grandfather));
 if(!promotion&&n!==3&&time<20000&&tries===1)return;
 const record={id:n,stage:n,time,tries,level:level(s),rank:s.rank,weapon:gear(s.kit[0]),
  crew:s.crew.slice(),look:null,best:time,hp:s.originalHealth||goal(n)*bigOne(n),promotion:promotion?.id||0};
 s.records.unshift(record);
 if(s.records.length>albumLimit){
  let i=s.records.length-1;
  while(i>0&&s.records[i].promotion)i--;
  s.records.splice(i,1);
 }
 // Milestone photographs remain in the album independently of catalysts.
 if(out)emit(out,s,'record',{id:n,record:copy(record)});
}
function rematch(state,id){
 const photo=state.records.find(x=>x.id===id);
 if(!photo||state.replay)throw Error('Unknown photograph');
 const s=copy(state);
 s.replay={id,time:0,done:false,won:false};
 s.started=true;s.farm=photo.stage;s.step=3;s.hold=true;s.block=null;s.progress=0;
 s.down=[];s.drama=false;s.boss=isBoss(photo.stage);s.wave++;s.waveAt=s.play;
 s.effects={};s.cool={};s.boost=s.ready=s.followReady=s.rounds=s.shotNo=s.rem=0;
 s.damage={hero:0};s.freezeCredit={};s.assist=0;s.seed=photo.stage;
 const max=photo.hp/(1+(value(s.kit[1])+value(s.kit[2]))/100);
 s.targets=[{id:++s.serial,hp:max,max,boss:s.boss,big:true}];
 return s;
}
function endReplay(s,won,out){
 if(s.replay.done)return;
 Object.assign(s.replay,{time:Math.max(500,s.play-s.waveAt),won,done:true});
 emit(out,s,'rematchOver',{...s.replay});
}

function credited(s){
 const result={...s.damage};
 for(const [id,credit] of Object.entries(s.freezeCredit)){
  result[id]-=credit;result.dot=(result.dot||0)+credit;
 }
 return result;
}
function hit(s,t,raw,source,out,kind='shot'){
 let amount=raw;
 if(!t||t.hp<=0||!s.targets.includes(t))return 0;
 const f=s.effects,hero=source==='hero';
 const frozen=f.freeze>s.play;
 const multiplier=frozen?(f.chill||1.5):1;
 if(!hero&&s.kit[2].r>=4&&t===toughest(s))amount*=1.4;
 if(!hero&&has(s,3,1))amount*=1.3;
 if(hero&&has(s,3,0)&&t.hp<t.max*.3)amount*=1.25;
 if(hero&&s.kit[0].r>=5&&s.kit[0].w===3)amount*=1+Math.min(.4,.02*(f.sickOn===t.id?f.sick||0:0));
 if(f.stamp===t.id&&s.play<f.until)amount*=2;
 amount*=multiplier;
 if(f.mark===t.id&&f.flare>s.play)amount*=f.markBonus||2;
 // Including the bonus portion of acts, crew together get at most 1/3
 // of real damage. Excess goes unused, never displayed as overkill.
 const plain=amount/multiplier;
 // Damage totals stay in frontier units, including trips back to old chapters.
 const delta=s.farm?combatExp(s.farm)-combatExp(s.cleared+1):0;
 if(!hero)amount=Math.min(amount,shift(Math.max(0,s.damage.hero*.5-(s.assist||0)),-delta));
 // At each third of a promotion boss, give the crew a beat to fall back.
 let floor=0;
 if(t.boss){
  if(t.wait>s.play)return 0;
  if(s.drama)for(let i=0;i<2;i++)if(s.crew[i]&&!s.down.includes(s.crew[i])){
   floor=t.max*(2-i)/3;break;
  }
  if(!hero)floor=Math.max(floor,Math.min(t.hp,1));
 }
 const dealt=Math.min(t.hp-floor,amount);
 if(!(dealt>0))return 0;
 t.hp-=dealt;
 s.damage[source]=(s.damage[source]||0)+shift(dealt,delta);
 if(!hero)s.assist=(s.assist||0)+shift(dealt,delta);
 let supported=0;
 if(frozen&&f.dot&&source!=='dot'&&dealt>plain){
  supported=dealt-plain;
  // A support transfer can never make the crew overtake their survivor.
  if(hero)supported=Math.min(supported,shift(Math.max(0,s.damage.hero*.249-(s.freezeCredit.hero||0)),-delta));
  if(supported)s.freezeCredit[source]=(s.freezeCredit[source]||0)+shift(supported,delta);
 }
 emit(out,s,'damage',{unit:combatExp(stage(s)),source,target:t.id,amount:dealt,worth:amount,kind,supported});
 if(s.drama){
  for(let i=0;i<2;i++){
   const id=s.crew[i];
   if(id&&!s.down.includes(id)&&t.hp<=t.max*(2-i)/3+1e-7){
    s.down.push(id);
    (s.falls??=[]).push({id,time:Math.min(BOSS_TIME,s.play-s.waveAt)});
    t.wait=s.play+1000;emit(out,s,'crewDown',{id,target:t.id});break;
   }
  }
 }
if(t.hp>0)return 0;
 // How much of the shot is still going, before freezing and marking
 const spare=(amount-dealt)/(amount/raw);
 const m=size(s),k=m-s.targets.length;
 s.targets.splice(s.targets.indexOf(t),1);
 emit(out,s,'kill',{source,target:t.id,kind,boss:t.boss,big:t.big});
 if(s.replay){endReplay(s,true,out);return 0}
 if(hero){
  const gun=s.kit[0];s.files[fileId(gun)].kills++;
  if(gun.r>=4&&gun.w===0&&kind!=='Overdue')f.parcel=true;
  if(gun.r>=5&&gun.w===0)f.scar=s.play+1500;
  if(has(s,5,0))f.blood=s.play+1500;
 }
 if(s.fastTrack)for(const id of s.slots)if(id&&s.cool[id]>s.at)s.cool[id]=Math.max(s.at,s.cool[id]-100*s.fastTrack);
 credit(s,t,out);
 if(f.freeze>s.play&&f.scoop){f.scoop=false;f.freeze=s.play+3000;emit(out,s,'chill',{source:'dot'})}
 if(k+1===m)finish(s,out);
 else s.progress=(k+1)/m;
 if(t.id===f.mark&&f.follow&&f.flare>s.play)f.mark=toughest(s)?.id;
 return spare;
}
// Overkill. What one zombie does not need goes into the next, to the end of this crowd.
function volley(s,amount,source,out,kind){
 const wave=s.wave;let fallen=0;
 while(amount>0&&s.wave===wave&&s.targets.length){
  const before=s.targets.length;
  amount=hit(s,s.targets[0],amount,source,out,kind);
  if(s.wave!==wave||s.targets.length<before){
   if(!fallen&&source==='hero'&&amount>0)amount*=1+.6*s.training.spill/(180+s.training.spill);
   fallen++;
  }
 }
 if(fallen>1)emit(out,s,'multi',{kills:fallen,source});
}
function cast(s,id,st,out,repeat=false){
 const i=abilities.findIndex(a=>a.id===id),a=abilities[i];
 if(!s.targets.length||!a||!s.cards[id]||(!repeat&&(!s.slots.includes(id)||s.cool[id]>s.at)))return false;
 if(!repeat)s.cool[id]=s.at+Math.round(a.cooldown*haste(s)/500)*500;
 const r=recruits[i],pair=s.crew.includes(r.id),f=s.effects,t=s.targets.slice();
 const lv=copies(s.cards[id]).level;
 const strength=Math.max(s.cardFloor[id]||0,lv*(lv+1)/2);
 if(!repeat)s.castCount=(s.castCount||0)+1;
 const echo=!repeat&&s.kit[1].r>=4&&s.castCount%5===0;
 const charged=!repeat&&s.rank>=3&&s.castCount%10===0;
 const base=st.dps*(1+Math.log2(strength)*.16)*(charged?2:1),target=toughest(s);
 if(charged){emit(out,s,'signature',{id:'Arc charge'});if(['freeze','flare','stamp'].includes(id))volley(s,base,'hero',out,'arc')}
 if(echo){emit(out,s,'signature',{id:'Thinking Cap'});f.echo={at:s.play+500,id};}
 emit(out,s,'cast',{id,target:target.id,targets:t.map(x=>x.id)});
 if(pair){
  if(!s.discovered.includes(r.act))s.discovered.push(r.act);
  s.firstAct??=s.play;
  const first=!s.seen.includes(r.act);
  emit(out,s,'doubleAct',{id:r.act,source:r.id,target:target.id,first});
  if(first&&out){s.seen.push(r.act);emit(out,s,'firstDoubleAct',{id:r.act,source:r.id,target:target.id})}
 }
 switch(id){
 case 'bell':
  t.forEach((z,j)=>hit(s,z,base*(j<3?1.4:.7),'hero',out,id));
  if(pair)f.encore=s.play+2000;
  break;
 case 'stamp':
  Object.assign(f,{stamp:target.id,until:s.play+4000,bill:pair});
  hit(s,target,base,'hero',out,id);break;
 case 'grenade':
  for(const z of t.slice(0,5))hit(s,z,base*.7,'hero',out,id);
  if(pair)for(let j=0;j<3;j++)hit(s,s.targets[(j*3)%s.targets.length],base*.65,'alf',out,r.act);
  break;
 case 'freeze':Object.assign(f,{freeze:s.play+3000,scoop:pair,dot:pair,chill:1.5+.12*Math.log2(strength)});break;
 case 'sentry':Object.assign(f,{sentry:s.play+6000,wire:pair,turret:base*.36});break;
 case 'car':
  for(const z of t)hit(s,z,base*1.15,'hero',out,id);
  if(pair)Object.assign(f,{wreck:s.play+4000,wreckHit:base*.37});
  break;
 case 'flare':Object.assign(f,{flare:s.play+5000+500*Math.floor(Math.log2(strength)),markBonus:2+.02*(lv-1),mark:target.id,follow:pair});break;
 case 'geoffrey':
  for(const z of t)hit(s,z,base*1.4,'hero',out,id);
  if(pair)Object.assign(f,{bees:s.play+4000,sting:base*.6});
 }
 return true;
}
const crewIndex=Object.fromEntries(recruits.map((r,i)=>[r.id,i]));
// Purchases/equips can only occur between advance calls. Within a single call
// the only changes to weapon output are level, boost expiry and formation.
function tickStats(s,n,cache){
 if(!cache)return stats(s,n);
 const l=Math.min(101,level(s)),active=s.at<s.boost;
 if(cache.n!==n||cache.l!==l||cache.active!==active||cache.g!==s.gearAt){
  cache.g=s.gearAt;cache.n=n;cache.l=l;cache.active=active;cache.value=stats(s,n);
 }
 return cache.value;
}
function tick(s,out,away,cache){
 s.away=away;s.play+=500;
 if(s.play%1000===0)route(s,out,cache?.front);
 const st=tickStats(s,stage(s),cache),f=s.effects;
 const d=st.dps/2*(s.stand>1?1.25:1)*(f.scar>s.play?1.35:1)*(f.blood>s.play?1.2:1);
 s.fastTrack=st.mods[2];
 function extra(id,mult,src='hero'){
  if(!s.targets.length||s.replay?.done)return;
  emit(out,s,'signature',{id});
  volley(s,st.dps*mult,src,out,id);
 }
 if(f.echo?.at<=s.play){const id=f.echo.id;delete f.echo;cast(s,id,st,out,true)}
 if(f.encore<=s.play){delete f.encore;extra('Second Sitting',1.6,'pip')}
 if(f.parcel){delete f.parcel;extra('Overdue',.25)}
 if(s.rank>=5&&s.play%12000<3000)extra('Afterimage',s.rank>=6?.78:.26);
 if(s.rank>=4&&s.boost>s.at&&f.rush!==s.boost){f.rush=s.boost;extra('Gold rush',2)}
 if(s.kit[3].r>=4&&s.play%4000===0)extra('Helping Hands',s.kit[3].r>=5?.98:.65);
 if(s.kit[3].r===6&&s.play%4000===2000)extra('Helping Hands',.98);
 if(has(s,6,0)&&s.play%2500===0)extra('Echo',.5);
 const gun=s.kit[0],legend=gun.r>=4?gun.w:-1,uber=gun.r>=5?gun.w:-1,myth=gun.r===6?gun.w:-1;
 const all=(id,mult,list=s.targets.slice())=>{if(!list.length||s.replay?.done)return;emit(out,s,'signature',{id});for(const z of list)hit(s,z,st.dps*mult,'hero',out,id)};
 if(uber===2&&s.play%3000===0)all('Noise Complaint',.45);
 if(myth===0&&s.play%3000===0)all('Permanent Damage',.9,s.targets.slice(0,3));
 if(myth===1&&s.play%2500===0)all('Conference Call',.6);
 if(myth===2&&s.play-s.waveAt===500)all('The Eviction',1.2);
 if(myth===4&&s.play%4000===0)all('Final Delivery',.95);
 if(legend===1&&s.play%8000===0)f.relief=s.play+2000;
 if(legend===1&&f.relief>s.play)extra('Wrong Number',.35);
 if(legend===4&&s.play%6000===0){
  emit(out,s,'signature',{id:'Special Delivery'});
  for(const z of s.targets.slice())hit(s,z,st.dps*.75,'hero',out,'crate');
 }
 // Aggregate fire within a tick. The display interpolates shot timing.
 s.rounds=(s.rounds||0)+st.shots/2;
 const rounds=Math.floor(s.rounds);
 s.rounds-=rounds;
 if(rounds){
  const critical=rand(s)<st.crit;
  const burst=Math.floor(((s.shotNo||0)%10+rounds)/10)*(s.training.rate>=25?1:0);
  s.shotNo=(s.shotNo||0)+rounds;
  let tier=critical?1:0;
  if(critical&&st.double&&rand(s)<st.double){
   tier=2;if(st.triple&&rand(s)<st.triple){tier=3;if(st.purple&&rand(s)<st.purple)tier=4}
  }
  const weight=(1+[0,1,2,4,8][tier]*st.critExtra)/st.critMean;
  const burstLevels=Math.floor(s.training.rate/25);
  const [blast,cold,,big,hot,crowd]=st.mods;
  const bonus=s.rank>=2?Math.floor(s.shotNo/8)-Math.floor((s.shotNo-rounds)/8):0;
  if(bonus)emit(out,s,'signature',{id:'Power shot'});
  const amount=d*2/st.shots*weight*(rounds+burst*burstLevels+bonus)/(1+burstLevels*.1)*
    (1+(f.freeze>s.play?.25*cold:0)+(s.step===3?.1*big:0)+(s.at<s.boost?.12*hot:0)+(s.targets.length>=4?.08*crowd:0));
  if(critical&&blast)hit(s,s.targets[1],amount*.35*blast,'hero',out,'blast');
  if(f.bill&&f.until>s.play&&s.targets[0]?.id===f.stamp)for(const z of s.targets.slice(1,3))hit(s,z,amount*.5,'sid',out,'invoice');
  if(legend===2&&Math.floor(s.shotNo/6)>Math.floor((s.shotNo-rounds)/6)){
   emit(out,s,'signature',{id:'Last Orders'});
   for(const z of s.targets.slice())hit(s,z,st.dps*.55,'hero',out,'salvo');
  }
  if(uber===3&&s.targets[0]){if(f.sickOn!==s.targets[0].id){f.sickOn=s.targets[0].id;f.sick=0}f.sick+=rounds}
  if(critical&&has(s,4,0))for(const z of s.targets.slice(1,3))hit(s,z,amount*.3,'hero',out,'blast');
  if(critical&&myth===3)hit(s,toughest(s),amount*.6,'hero',out,'sniper');
  if(uber===1)hit(s,s.targets[1]||s.targets[0],amount*.25,'hero',out,'follow');
  if(uber===4)for(const z of s.targets.slice(1,3))hit(s,z,amount*.3,'hero',out,'blast');
  if(legend===3&&critical){emit(out,s,'signature',{id:'Annual Leave'});hit(s,toughest(s),amount*.65,'hero',out,'sniper')}
  const next=s.targets[1];
  const kind=critical?['','critical','double','triple','mega'][tier]:burst?'burst':s.training.damage>=25?'shove':'shot';
  // Feed the same finite volley into separate lanes. Rejoin unused
  // projectiles to the main shot on a lone boss.
  const lanes=Math.min(4,st.projectiles,s.targets.length);
  const side=lanes>1?amount*.36/(lanes-1):0;
  let centre=lanes>1?amount*.64:amount;
  for(let i=lanes-1;i>=1;i--)centre+=hit(s,s.targets[i],side,'hero',out,kind);
  volley(s,centre,'hero',out,kind);
  // A matched family earns a follow-up on the next target. No chaining.
  if(st.follow&&next&&s.play>=(s.followReady||0)){
   s.followReady=s.play+1000;
   hit(s,next,amount*st.follow,'hero',out,'follow');
  }
 }
 for(const id of s.crew)if(id&&!s.down.includes(id)){
  const i=crewIndex[id];
  volley(s,d*(.105+.01*i)*Math.min(1,s.team[id]/level(s)),id,out,'shot');
 }
 if(f.sentry>s.play){
  hit(s,s.targets[0],f.turret,'hero',out,'sentry');
  if(f.wire&&(f.sentry-s.play)%1500===0)for(const t of s.targets.slice(1,3))hit(s,t,f.turret,'kit',out,'arc');
 }
 if(f.wreck>s.play)hit(s,s.targets[0],f.wreckHit,'mo',out,'wreck');
 if(f.bees>s.play)hit(s,toughest(s),f.sting,'bea',out,'bees');
 for(const id of s.slots)if(id){
  if(s.cool[id]>s.at-500&&s.cool[id]<=s.at)emit(out,s,'abilityReady',{id});
  if((s.casting||away)&&!(s.cool[id]>s.at))cast(s,id,st,out);
 }
 // Everybody still standing has a go at the squad. They need a second to walk in first.
 if(!s.replay&&s.targets.length&&!(f.freeze>s.play)&&s.play-s.waveAt>(s.kit[0].r===6&&s.kit[0].w===2?2500:1000)){
  s.health-=.5*HURT*fierce(stage(s))*(s.step===WAVES-1?1:EACH*s.targets.length)/toughness(s);
  // Last Stand, once a stage. What is left of it waits for the next wave.
  if(s.stand>1)s.stand-=500;
  if(s.health<=LAST&&!s.stand){s.stand=3001;emit(out,s,'lastStand')}
  if(s.health<=0&&has(s,4,1)&&!(s.saved&1)){s.saved|=1;s.health=.1;emit(out,s,'spared',{id:'Unbreakable'})}
  if(s.health<=0&&has(s,6,1)&&!(s.saved&2)){s.saved|=2;s.health=.25;emit(out,s,'spared',{id:'Immortal'})}
  // Nobody loses before they have won once
  if(!s.cleared)s.health=Math.max(.05,s.health);
  else if(s.health<=0)beaten(s,out);
 }
}
// Three arguments make presence explicit. Legacy short calls stay compatible.
function advance(s,now,open,quiet=false){
 if(!integer(now))throw Error('Invalid timestamp');
 if(now<=s.at)return [];
 if(s.replay){
  const out=[];
  while(now-s.at>=500&&!s.replay.done){
   s.at+=500;tick(s,out,false);
   s.replay.time=Math.max(s.replay.time,s.play-s.waveAt);
   if(s.replay.time>=BOSS_TIME)endReplay(s,false,out);
  }
  return out;
 }
 if(!s.started){s.at=now;return []}
 const delta=now-s.at,most=awayHours(s)*3600000,elapsed=Math.min(delta,most);
 const live=open===true?Math.min(delta,300000):open===false||delta>130000?0:delta;
 const summary=delta>130000||open===false,out=summary||quiet?null:[];
 const beforeUnit=s.cashExp;
 const before=summary?[100*s.coins+s.cents,s.total,s.drops,s.scrap,s.cleared,Object.keys(s.team)]:null;
 const budget=s.rem+elapsed;
 s.at-=s.rem;
 const start=s.at+s.rem,cache=budget>=1000?{front:{}}:null;
 for(let i=0;i<Math.floor(budget/500);i++){s.at+=500;tick(s,out,s.at-start>live,cache)}
 s.rem=budget%500;s.at=now;s.away=false;
 if(!summary)return out||[];
 s.displayCash=s.displayXp=0;
 return [{type:'returned',at:now,source:'hero',target:null,elapsed,full:delta>=most,live,unit:s.cashExp,cents:s.coins*100+s.cents-shift(before[0],beforeUnit-s.cashExp),kills:s.total-before[1],drops:s.drops-before[2],scrap:s.scrap-before[3],stages:s.cleared-before[4],recruits:Object.keys(s.team).filter(id=>!before[5].includes(id))}];
}
function act(s,name,details={},now=s.at){
 const events=advance(s,now),{id,index,on,ids,w,wave}=details;
 const result=reason=>({ok:!reason,reason:reason||null,events});
 const pos=s.bag.findIndex(o=>o.id===id),equipped=s.kit.find(o=>o.id===id);
 if(s.replay&&(s.replay.done||!['cast','auto','overdrive'].includes(name)))return result('Practice only');
 switch(name){
  case 'look':case 'bestTime':{
   const p=s.records.find(x=>x.id===id);
   if(!p)return result('Missing photograph');
   if(name==='look'){
    if(p.look!==null||!outfit(details.look))return result('Invalid or existing outfit');
    p.look=copy(details.look);
   }else{
    if(!integer(details.time,BOSS_TIME)||!details.time||details.time%500)return result('Invalid time');
    p.best=Math.min(p.best,details.time);
   }
   break;
  }
  case 'ackPromotion':{
   if(id>s.rank||!s.promotions.some(p=>p.id===id))return result('Claim the promotion first');
   s.promotions=s.promotions.filter(p=>p.id!==id);break;
  }
 case 'visual':
  if(!integer(index,4))return result('Unknown effect');
  s.visual^=1<<index;break;
 case 'reroll':{
  const o=s.kit.concat(s.bag).find(x=>x.id===id);
  if(!o||o.lock||!integer(index,1)||index>=o.traits.length)return result('Choose an unprotected trait');
  const price=gear(o).reroll;
  if(s.scrap<price)return result('More scrap needed');
  s.scrap-=price;o.reworks=(o.reworks||0)+1;o.traits[index]=rollTrait(o,index);break;
 }
 case 'caseBest':
  if(s.cleared<100||!integer(index,2)||!integer(details.time,BOSS_TIME)||!details.time||details.time%500)return result('Invalid result');
  s.cases[index]=Math.min(s.cases[index]||BOSS_TIME,details.time);break;
 case 'start':s.started=true;break;
 case 'auto':case 'sound':case 'autoScrap':
  if(typeof on!=='boolean')return result('Choose on or off');
  s[{auto:'casting',sound:'sound',autoScrap:'auto'}[name]]=on;break;
 case 'cast':if(!cast(s,id,stats(s),events))return result('Ability unavailable');break;
 case 'slot':case 'crew':{
  const card=name==='slot',list=card?s.slots:s.crew;
  if(!integer(index,(card?openSlots(s):2)-1))return result('Slot locked');
  if(id!==null&&!(card?abilities:recruits).some(a=>a.id===id&&(card?s.cards:s.team)[id]))return result('Still missing');
  const prev=list.indexOf(id);
  if(id!==null&&prev>=0)list[prev]=list[index];
  list[index]=id;break;
 }
 case 'pin':case 'claim':{
  const r=recruits.find(x=>x.id===id);
  if(!r||s.team[id])return result('Already found or unknown');
  if(name==='pin'){
   if(!s.team.alf&&id!=='alf')return result('Find Alf first');
   s.pin=id;
  }else{
   if(s.search[id]<r.search)return result('Still searching');
   claim(s,r,events);
  }
  break;
 }
 case 'promote':{
  const r=ranks[s.rank+1];
  if(!r?.available||!eligible(s,r))return result('Finish the three jobs first');
  s.rank++;
  if(!s.promotions.some(p=>p.id===s.rank))s.promotions.push({id:s.rank,stage:s.cleared,record:null,falls:[]});
  fill(s);emit(events,s,'rankUp',{rank:s.rank});emit(events,s,'promoted',{rank:s.rank});break;
 }
 case 'mutate':{
  if(!integer(details.rank,s.rank)||!details.rank||(details.pick!==0&&details.pick!==1))return result('Not yet');
  s.mut[details.rank]=details.pick;break;
 }
 case 'fuse':{
  const p=recipe(s,id);
  if(!p)return result('Nothing above this');
  if(!p.open)return result('Clear stage '+p.stage+' first');
  if(!p.ok)return result('Not enough spares');
  fuse(s,s.kit.concat(s.bag).find(x=>x.id===id),p.times,events);break;
 }
 case 'fuseAll':{
  let any=false;
  // From the bottom up, so what you make can go straight into the next one
  for(let r=0;r<6;r++)for(const o of s.kit.concat(s.bag))if(o.r===r&&recipe(s,o.id).ok){fuse(s,o,recipe(s,o.id).times,events);any=true}
  if(!any)return result('Not enough spares');
  break;
 }
 case 'calibrate':{
  if(!integer(w,4)||s.cleared<25)return result('Clear stage 25 first');
  const scrap=price(s.tuning[w]);
  if(!scrap||s.scrap<scrap)return result('Calibration unavailable');
  s.scrap-=scrap;s.tuning[w]++;
  emit(events,s,'calibrated',{w,level:s.tuning[w]});break;
 }
 case 'buy':{
  if(milestones.some(x=>x.id===id)){
   if((milestones.find(m=>m.id===id).unlock||0)>s.cleared)return result('Clear more stages');
   const most=integer(details.n,1e5)?Math.max(1,details.n):1;
   let bought=0;
   for(;bought<most;bought++){
    const price=cost(id,s.training[id],s.cashExp);
    if(s.coins<price||s.training[id]>=2e6)break;
    s.coins-=price;
    if(++s.training[id]%25===0)emit(events,s,'milestone',{id,level:s.training[id]});
   }
   if(!bought)return result('More cash needed');
  }else{
   const price=equipped&&gear(equipped).cost;
   if(!price||s.coins<shift(price.coins,-s.cashExp)||s.scrap<price.scrap)return result('Upgrade unavailable');
   s.coins-=shift(price.coins,-s.cashExp);s.scrap-=price.scrap;equipped.u++;
  }
  break;
 }
 case 'keep':{
  const o=equipped||s.bag[pos];if(!o)return result('Item missing');
  if(!o.lock&&s.bag.filter(x=>x.lock).length>=60)return result('Safe full');
  o.lock=!o.lock;break;
 }
 case 'equip':{
  if(pos<0)return result('Item missing');
  const o=s.bag[pos];s.bag[pos]=s.kit[o.s];s.kit[o.s]=o;break;
 }
 case 'best':{
  // Pick for the blocked stage when farming automatically.
  const score=st=>st.power*(1+st.follow);
  const wanted=s.farm&&!s.hold?s.cleared+1:stage(s);
   let high=score(stats(s,wanted));
  for(let i=0;i<s.bag.length;i++){
   const o=s.bag[i],old=s.kit[o.s];
   if(o.lock||old.lock)continue;
   const k=s.kit.slice();k[o.s]=o;
   const candidate=score(stats(s,wanted,k));
    if(candidate>high){high=candidate;s.kit=k;s.bag[i]=old}
  }
  break;
 }
 case 'scrap':{
  if(!Array.isArray(ids)||!ids.length)return result('Select gear');
  const set=new Set(ids),items=s.bag.filter(o=>set.has(o.id)&&!o.lock);
  if(items.length!==set.size)return result('Missing or protected gear');
  s.scrap+=items.reduce((a,o)=>a+salvage(o),0);
  s.bag=s.bag.filter(o=>!set.has(o.id));break;
 }
 case 'push':
  s.hold=false;
  if(s.farm)go(s,0,events);break;
 case 'farm':
  if(!integer(details.stage,s.cleared)||!details.stage)return result('Clear that stage first');
  if(details.stage!==stage(s))go(s,details.stage,events);
  s.hold=true;break;
 case 'overdrive':
  if(s.ready>s.at)return result('Recharging');
  s.boost=s.at+15000;s.ready=s.at+60000;break;
 case 'trial':
  if(!integer(w,4)||!integer(wave,100000))return result('Invalid trial');
  s.best=Math.max(s.best,wave);
  if(wave>=5&&!s.cert.includes(w))s.cert.push(w);
  break;
 default:return result('Unknown action');
 }
 route(s,events);
 return result();
}
function examples(){
 const s=load(null,0,42),brandNew=view(s);
 for(let t=10000;t<=600000;t+=10000){
  act(s,'best',{},t);
  act(s,'buy',{id:'damage'},t);
 }
 const old={v:1,cleared:14,farm:0,progress:.3,step:0,at:600000,xp:2160,coins:1324,scrap:46,cents:8,parts:0,total:1500,best:6,seed:7,boost:0,ready:0,drops:19,seq:4,eggs:[],cert:[2],kit:fresh(0).kit,bag:[],started:true};
 Object.assign(old.kit[0],{l:12,u:4,w:2,r:3});
 return {brandNew,tenMinutes:view(s),converted:view(load(JSON.stringify(old),600000))};
}
// What n more levels would cost. Pass Infinity for as many as the cash allows.
function quote(s,id,n){
 const level=s.training[id];
 let left=s.coins,total=0,count=0;
 const limit=Math.min(n,1e5,2e6-level);
 for(;count<limit;count++){
  const c=cost(id,level+count,s.cashExp);
  if(c>left)break;
  left-=c;total+=c;
 }
 return count?{n:count,cost:total}:{n:1,cost:cost(id,level,s.cashExp)};
}
// Throwaway fights with equalised boss health. No earnings, gear wear or loot.
function overtime(state,index){
 if(state.cleared<100||!integer(index,2))throw Error('Clear stage 100 first');
 const s=copy(state);
 const stageNo=Math.max(100,Math.floor(s.cleared/10)*10);
 const hp=stats({...s,boost:0},stageNo).dps*[14,21,26][index];
 s.records=[{id:stageNo,stage:stageNo,hp:hp*(1+stats(s).shield/100)}];
 const trial=rematch(s,stageNo);
 if(index===0)trial.crew=[null,null];
 if(index===1)trial.slots=[null,null,null];
 if(index===2)trial.ready=trial.at+60000;
 return trial;
}
// You against the version of you that did not make it. A throwaway fight, like Overtime.
function breakthrough(state){
 const s=copy(state),stageNo=Math.max(1,s.cleared);
 // Find the health that makes it last about seven seconds with everything you have
 let best=null,hp=stats({...s,boost:0},stageNo).dps*12*(1+stats(s).shield/100);
 for(let i=0;i<7;i++){
  s.records=[{id:stageNo,stage:stageNo,hp}];
  const go=rematch(s,stageNo);best=copy(go);go.casting=true;
  for(let t=500;t<=30000&&!go.replay.done;t+=500)advance(go,s.at+t);
  if(go.replay.won&&go.replay.time>=6000&&go.replay.time<=9000)break;
  hp*=go.replay.won?Math.min(4,7500/go.replay.time):.4;
 }
 return best;
}
const api={recipe,breakthrough,shift,chapter,combatExp,cashBand,goal,fileId,overtime,rematch,content,view,examples,load,save,advance,act,quote};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.NSCore=api;
})(globalThis);

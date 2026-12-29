// Night Shift 0.05 | pure browser and CommonJS contract. All times in ms.
// Storage belongs to the page. Read v2 first, only try v1 if v2 is absent.
// load(null,now) creates a running game. On error preserve both originals.
// advance(state,now) returns events. act(state,name,details,now) settles time
// first, even on failure. Consume {ok,reason,events} before the next view.
// Actions: buy {id:damage|rate|crit|gearId}, auto {on}, cast {id},
// slot/crew {index,id} (zero based, null removes), pin/claim/equip {id},
// promote {}, scrap {ids}, keep {id}, farm {stage}, push {}, overdrive {},
// autoScrap/sound {on}, best {}, trial {w,wave}, start {}.
// Events have type, at, source, target (numeric enemy id or null), plus payload.
// Use view().targets for interpolation. Never derive walk speed from DPS.
// NSCore.examples() returns three independent view snapshots for layout.
(function(root){
'use strict';
const key='corpsecontrol.nightshift.v2';
const abilities=[
 ['grenade','Grenade',0,8,'Blast the densest group.'],
 ['freeze','Deep Freeze',1,14,'Freeze the crowd for three seconds. Frozen targets take extra damage.'],
 ['sentry','Pocket Sentry',2,18,'A tiny turret fires for six seconds.'],
 ['car','Runaway Car',2,20,'Plough through every zombie in sight.'],
 ['flare','Signal Flare',3,15,'Mark the toughest target for guaranteed critical hits.'],
 ['geoffrey','Call Geoffrey',4,24,'Geoffrey walks the line with his clipboard.']
].map(([id,name,rarity,seconds,description])=>({id,name,rarity,cooldown:seconds*1000,description}));
const acts=[
 ['recorded_delivery','Recorded Delivery','Deliver three explosive parcels to separate groups.'],
 ['hard_scoop','Hard Scoop','The first frozen kill sends out a second chill.'],
 ['live_wire','Live Wire','Every third turret shot arcs to nearby enemies.'],
 ['roadside_assistance','Roadside Assistance','The wreck opens fire for four seconds.'],
 ['opening_night','Opening Night','The spotlight moves to a new target after a kill.'],
 ['industrial_relations','Industrial Relations','Bees pursue the toughest zombie left standing.']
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
 ['A jar labelled STAFF ONLY.','A tiny union card.','A hive with a visitors’ book.','Geoffrey has ordered a veil.']]
].map(([id,name,job,gun,prop,item,seconds,line,clues],i)=>{
 acts[i].crew=id;
 return {id,name,job,gun,prop,item,search:seconds*1000,line,clues,rarity:abilities[i].rarity,ability:abilities[i].id,act:acts[i].id};
});
const ranks=['Common','Uncommon','Rare','Epic','Legendary','Undying'].map((name,id)=>({id,name,stage:[0,10,25,45,70,100][id],available:id<3}));
const yard=['Sandbags','Noticeboard','Fence','Floodlight','Watchtower'].map((name,i)=>({id:name.toLowerCase(),name,stage:[0,1,3,10,25][i]}))
 .concat(recruits.map(r=>({id:r.prop,name:r.item,crew:r.id})));
const milestones=[
 {id:'damage',name:'Damage',effect:'Heavy hits shove the front zombie back.'},
 {id:'rate',name:'Fire rate',effect:'Every tenth shot fires a burst.'},
 {id:'crit',name:'Critical hits',effect:'Critical kills pop the goggles off.'}
].map(m=>({...m,every:25}));
const weapons=['Staple Diet','Switchboard','Bell Ringer','Long Weekend','Parcel Post'];
const legends=['Overdue','Wrong Number','Last Orders','Annual Leave','Special Delivery'];
const types=['Runners','Single file','Crowd','Boss','Groups'];
const content={key,legacyKey:'corpsecontrol.nightshift.v1',abilities,acts,recruits,ranks,yard,milestones,weapons,legends,types,
 slots:['Weapon','Helmet','Chest','Gloves'],rarities:ranks.slice(0,5).map(r=>r.name)};
const copy=x=>JSON.parse(JSON.stringify(x));
const stage=s=>s.farm||Math.min(100,s.cleared+1);
const formation=n=>n%10===0?3:[0,1,2,4][(n-1)%4];
const level=s=>1+Math.floor(Math.sqrt(s.xp/60));
const salvage=o=>2+3*o.r+o.u+Math.ceil((o.l-1)/3);
function value(o){
 const mod=(1+.18*o.r)*(1+.1*o.u)*(1+o.b/100);
 return o.s?Math.round((5+.36*o.l)*mod*(o.r===4?2:1)*10)/10:
 Math.round(48*1.045**(o.l-1)*[1,1.04,1.07,1.1,1.08][o.w]*mod);
}
function gear(o){
 const name=o.s?(o.r===4?['','Thinking Cap','High Vis','Helping Hands']:['','Hard Hat','Work Vest','Gauntlets'])[o.s]:(o.r===4?legends:weapons)[o.w];
 return {...o,name,level:o.l+o.u,value:value(o),salvage:salvage(o),cost:o.u>=10?null:{coins:(35+9*o.l)*(o.u+1),scrap:2+2*o.u}};
}
function stats(s,n=stage(s),kit=s.kit){
 const [w,h,c,g]=kit,u=s.training,rate=value(g),shield=Math.round((value(h)+value(c))*10)/10;
 const factor=w.w===formation(n)?(w.r===4?1.85:1.5):1;
 const shots=Math.min(24,[4,12,1.65,.98,1.6][w.w]*(1+.04*w.u+.06*w.r+.004*(w.l-1))*(1+rate/100)*(1+u.rate*.012));
 const crit=Math.min(.65,.003*u.crit),burst=Math.floor(u.rate/25);
 const base=value(w)*(1+rate/100)*(1+.018*Math.min(100,level(s)-1))*(w.r===4?1.25:1)*(1+.025*u.damage)*(1+.16*s.rank);
 const hit=base*factor*(s.at<s.boost?1.6:1)/shots*(1+.012*u.rate)*(1+.1*burst)*(1+crit*(1+.25*Math.floor(u.crit/25)));
 const dps=hit*shots;
 return {shots,hit,dps,crit,rate,shield,factor,power:Math.round(dps*(1+shield/100))};
}
const cost=(id,n)=>Math.ceil(({damage:15,crit:9,rate:12})[id]*1.065**n);
const goal=n=>Math.round(39*1.078**(n-1)*(n%10?1:1.2));
const duration=n=>n<=10?[0,14,24,40,55,72,88,110,145,175,220][n]:n<=20?220+(n-10)**2*35:n<=30?9000:n<=50?18000:n<=75?27000:42000;
const packs=n=>Math.ceil(duration(n)/300);
const count=n=>Math.max(n%10?8+n%5:12,Math.ceil(duration(n)/packs(n)/2));
const openSlots=s=>1+(s.play>=300000)+(s.rank>0);
function view(s){
 const n=stage(s),next=ranks[s.rank+1],st=stats(s);
 const posters=recruits.map(r=>({id:r.id,progress:s.search[r.id]/r.search,clues:Math.floor(4*s.search[r.id]/r.search),found:!!s.team[r.id],level:s.team[r.id]||0,pinned:s.pin===r.id,ready:s.search[r.id]>=r.search&&!s.team[r.id]}));
 const cards=abilities.map((a,i)=>({id:a.id,level:s.cards[a.id]||0,remaining:Math.max(0,(s.cool[a.id]||0)-s.at),act:s.crew.includes(recruits[i].id)?acts[i].id:null}));
 return copy({at:s.at,started:s.started,play:s.play,stage:n,cleared:s.cleared,farm:s.farm,hold:s.hold,step:s.step,patrols:packs(n),progress:s.progress,
 type:types[formation(n)],match:formation(n),goal:goal(n),stats:st,targets:s.targets,walkSpeed:1,boss:s.boss,down:s.down,
 level:level(s),xp:s.xp,rank:s.rank,promotion:next?.available&&s.cleared>=next.stage?next.id:null,
 coins:s.coins,cents:s.cents,scrap:s.scrap,total:s.total,drops:s.drops,kit:s.kit.map(gear),bag:s.bag.map(gear),
 autoScrap:s.auto,sound:s.sound,cert:s.cert,best:s.best,eggs:s.eggs,boost:Math.max(0,s.boost-s.at),ready:Math.max(0,s.ready-s.at),
 auto:s.casting,abilities:cards,slots:s.slots,slotCount:openSlots(s),crew:s.crew,posters,pin:s.pin,
 yard:yard.filter(y=>y.crew?posters.some(p=>p.id===y.crew&&p.clues>=3):s.cleared>=y.stage).map(y=>y.id),
 training:milestones.map(m=>({id:m.id,level:s.training[m.id],cost:cost(m.id,s.training[m.id]),next:25*(1+Math.floor(s.training[m.id]/25))})),
 trial:{item:s.kit[0],stats:stats(s,0,[...s.kit])},effects:s.effects,damage:s.damage});
}
function fresh(now,seed=1){
 const kit=[0,1,2,3].map(s=>({id:s+1,s,w:0,r:0,l:1,u:0,b:0}));
 return {v:2,at:now,started:true,seed,step:0,progress:0,cert:[],seq:4,coins:100,cents:0,parts:0,scrap:4,cleared:0,farm:0,hold:false,xp:0,total:0,best:0,rare:false,auto:false,bag:[],kit,boost:0,ready:0,sound:false,eggs:[],drops:0,
 play:0,rank:0,training:{damage:0,rate:0,crit:0},casting:true,crew:[null,null],slots:[null,null,null],cards:{},team:{},cool:{},pin:'alf',search:Object.fromEntries(recruits.map(r=>[r.id,0])),
 targets:[],boss:false,down:[],effects:{},damage:{hero:0},seen:[],serial:0};
}
function examples(){
 const s=fresh(0),brandNew=view(s);
 Object.assign(s,{at:600000,play:600000,cleared:9,coins:260,scrap:12,xp:145,total:430,crew:['alf',null],team:{alf:2},pin:'dot',cards:{grenade:2,freeze:1},slots:['grenade','freeze',null]});
 s.search.alf=150000;s.search.dot=450000;
 const tenMinutes=view(s),old=fresh(0);
 Object.assign(old,{cleared:14,xp:2160,coins:1324,scrap:46});
 Object.assign(old.kit[0],{l:12,u:4,w:2,r:3});
 return {brandNew,tenMinutes,converted:view(old)};
}
const api={content,view,examples};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.NSCore=api;
})(globalThis);

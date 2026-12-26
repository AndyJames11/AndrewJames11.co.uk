'use strict';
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
// key, name, rarity (none = free), rank reward
const wardrobe={
  skin:['Head',['sun','Sun-kissed'],['porcelain','Porcelain'],['honey','Honey'],['umber','Umber'],['espresso','Espresso'],['ghoul','Undead',L]],
  hair:['Hair',['brown','Chestnut'],['black','Jet black'],['gold','Blond'],['silver','Silver fox',U],['pink','Bubblegum',R],['bald','Bald']],
  hat:['Hat',['cap','Red cap'],['none','Bare head'],['duck','Duck hat',E],['top','Top hat',R],['helmet','Army helmet',R],['cat','Kitty ears',E]],
  face:['Expression',['focus','Focused'],['smile','Cheeky'],['panic','Panic',C],['grit','Gritted teeth',C],['sleep','Half asleep',U],['wink','Wink',C]],
  eyes:['Glasses',['none','No glasses'],['specs','Readers',C],['sun','Shades',U],['goggles','Swim goggles',R],['mono','Cyber eye',L],['star','Star specs',E]],
  beard:['Facial hair',['none','Clean shave'],['tache','Fake moustache',C],['goatee','Goatee',C],['beard','Lumberjack',U],['whiskers','Silver whiskers','',2]],
  top:['Tops',['coat','Blue coat'],['hood','Hoodie',C],['tee','Striped tee',C],['vest','Army vest',R],['bare','Shirtless',U],['suit','Dinner jacket',E]],
  chest:['Neckwear',['scarf','Scarf'],['none','No accessory'],['tie','Silk tie',C],['ammo','Bandolier',R],['tags','Dog tags',U],['bow','Bow tie',U]],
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
  return true
}
function payout(run){
  const waves=run.done*8,bosses=(run.bosses||0)*25,kills=Math.round(run.kills*.75),base=waves+kills+bosses,percent=Math.min(50,run.best);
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

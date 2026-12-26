'use strict';
const profileKey='corpsecontrol.career.v1',legacyKey='corpsecontrol.checkpoint.v1';
let localOnly=false;
function loadCareer(){
  let data;
  try{
    const stored=localStorage.getItem(profileKey);
    data=stored?JSON.parse(stored):{checkpoint:JSON.parse(localStorage.getItem(legacyKey))};
  }catch{localOnly=true}
  return readProfile(data)
}
let career=loadCareer(),runNumber=career.runs,receipt=null,retired=false;
function syncCareer(){
  if(localOnly)return;
  const latest=loadCareer();if(!localOnly)career=latest;
}
function persist(){
  if(localOnly)return;
  try{
    localStorage.setItem(profileKey,JSON.stringify(career));
    localStorage.removeItem(legacyKey);
  }catch{localOnly=true}
}
// Counts gathered since the last save. They join the saved totals in the same write
// as the checkpoint, so replaying a wave never counts anything twice.
const tracker=new Tracker();
const stat=k=>isMax(k)?Math.max(career.stats[k]||0,tracker.log[k]||0):(career.stats[k]||0)+(tracker.log[k]||0);
tracker.total=stat;
function commitLog(){mergeStats(career.stats,tracker.log);tracker.log={}}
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
    '<div>Waves cleared × 8<b>+'+r.waves+'</b></div><div>Zombies killed × 0.75<b>+'+r.kills+'</b></div>'+
    (r.bosses?'<div>Bosses killed × 25<b>+'+r.bosses+'</b></div>':'')+
    '<div>Best combo bonus (+'+r.percent+'%)<b>+'+r.bonus+'</b></div></section>':
    '<p>This run was already banked in another tab.</p>')+
    promotion+'<div class="endBalance">'+(localOnly?'Session only · Storage unavailable':'New balance')+bits(career.bits)+'</div>'+
    '<div class="row">'+button('Main menu','home')+button('Play again','again','green')+'</div>'
}
let storeTab='perks',storeSlot='hat',storeGun=0,previewItem='',notice='';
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
function fittingRoom(){
  const gun=storeTab==='paint',slot=gun?'paint':storeSlot;
  const items=catalog[slot],current=selection(career,slot,storeGun);
  const item=items.find(i=>i.key===previewItem)||items[0];
  const owned=owns(career,slot,item,storeGun),active=current===item.key,heads=stat('g'+storeGun+'.headkills');
  const action=active?'Equipped':owned?'Equip':item.need?fmt(heads)+' / '+fmt(item.need[storeGun])+' kills':item.rank?'Free at rank '+item.rank:career.bits<item.cost?'Need '+bits(item.cost-career.bits)+' more':'Buy &amp; equip '+bits(item.cost);
  const preview='<section class="fitting"><div class="tryout">'+(gun?guns[storeGun].name:wardrobe[slot][0])+'</div>'+
    '<div class="showcase"><canvas id="tryArt"></canvas></div><h2>'+item.name+'</h2>'+(item.rarity?'<div class="rarity '+item.rarity+'">'+rarities[item.rarity][0]+'</div>':'')+(item.need?'<div class="needs">Get '+fmt(item.need[storeGun])+' headshot kills with the '+gunNames[storeGun]+'<div class="recTrack"><i style="width:'+Math.min(100,100*heads/item.need[storeGun])+'%"></i></div></div>':'')+
    button(action,'buy-'+item.key,'act '+(owned?'green':'pink'),active||!owned&&(item.rank||item.need||career.bits<item.cost))+'</section>';
  const categories=gun?guns.map(g=>button(g.name,'model-'+g.id,g.id===storeGun?'gold':'')).join(''):
    Object.entries(wardrobe).map(([s,[name]])=>button(name,'slot-'+s,s===slot?'gold':'')).join('');
  const cells=items.map(i=>{
    const active=i.key===current;
    return button('<canvas data-item="'+i.key+'"></canvas><span class="'+i.rarity+'">'+i.name+'</span>'+
      (active?'<b>Equipped</b>':owns(career,slot,i,storeGun)?'<b>Owned</b>':i.need?'<b class="rankLock">'+Math.floor(Math.min(99,100*heads/i.need[storeGun]))+'%</b>':i.rank?'<b class="rankLock">Rank '+i.rank+'</b>':bits(i.cost)),'try-'+i.key,
      'sample '+(i.key===item.key?'selected ':'')+(active?'worn':''))
  }).join('');
  return '<div class="fittingRoom '+(gun?'armory':'')+'">'+preview+'<div class="categories">'+categories+'</div><div class="samples'+(items.length>6?' many':'')+'">'+cells+'</div></div>'
}
function lockerHTML(){
  const rank=rankFor(career.lifetime),pct=100*(career.lifetime-rank.start)/(rank.next-rank.start);
  const tabs=[['perks','Perks'],['style','Wardrobe'],['paint','Gun skins']].map(([id,name])=>button(name,'tab-'+id,storeTab===id?'pink':'')).join('');
  const upcoming=rewards.find(i=>i.rank>rank.level);
  const prize=upcoming?'Free at rank '+upcoming.rank+' · '+upcoming.name+' ('+wardrobe[upcoming.slot][0]+')':'All rank rewards unlocked';
  const hints={
    perks:'Permanent perks stack with weapon upgrades and stay active in every run.',
    style:'Try on a piece, then buy or equip it. Outfits never affect your stats.',
    paint:'Buy a finish once for all nine guns. Headhunter is earned gun by gun, with headshot kills.'
  };
  return '<div class="notes"><h1 id="panelTitle">Locker</h1><div class="tabs">'+tabs+'</div>'+wallet()+'</div>'+closeButton+
    '<div class="storeHint" role="status">'+(localOnly?'Storage unavailable. Purchases will only last until you close this page.':notice||hints[storeTab])+'</div>'+
    (storeTab==='perks'?perkHTML():fittingRoom())+
    '<div class="career"><strong>Rank '+rank.level+' · '+rank.title+'</strong><div class="rankTrack"><i style="width:'+pct+'%"></i></div>'+
    '<span>'+fmt(rank.next-career.lifetime)+' to rank '+(rank.level+1)+'</span><span>Runs <b>'+fmt(stat('games'))+'</b></span><span>Kills <b>'+fmt(stat('kills'))+'</b></span><span>Best combo <b>×'+fmt(stat('max.combo'))+'</b></span></div>'+
    '<div class="earningNote"><span>Run payout · 8 per wave, 0.75 per kill, 25 per boss. Best combo adds 1% each, up to 50%.</span><b>'+prize+'</b></div>'
}
function paintPreviews(){
  if(storeTab==='perks')return;
  const painting=storeTab==='paint';
  const draw=(el,key,small)=>{
    if(painting){gunArt(el,{...game.arsenal[storeGun],paint:key});return}
    const prev=c,outfit={...career.outfit,[storeSlot]:key};
    // Crop each thumbnail to the body part being edited. Show the entire
    // equipped outfit in the main preview, even when two items overlap.
    const thumb=small?{
      hat:[1.08,15,109],hair:[1.14,18,103],skin:[1.18,0,88],face:[1.25,-4,85],
      beard:[1.4,-6,77],eyes:[1.44,-5,87],top:[1.67,0,45],chest:[1.83,0,47],
      arms:[1.51,12,55],legs:[2.03,0,19],knees:[2.12,0,15],shoes:[2.06,0,9]
    }[storeSlot]:null;
    if(thumb){
      if(storeSlot==='hair')outfit.hat='none';
      if(['top','chest'].includes(storeSlot))outfit.arms='none';
      if(storeSlot==='face')outfit.beard=outfit.eyes='none';
      if(storeSlot==='legs')outfit.knees='none';
      if(storeSlot==='beard')outfit.eyes='none';
      if(storeSlot==='top')outfit.chest='none'
    }
    const [scale,dx,dy]=thumb||[1.95,0,71];
    const [w,h]=small?[156,84]:[300,320];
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

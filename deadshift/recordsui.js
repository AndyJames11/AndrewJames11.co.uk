'use strict';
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
  if(Object.keys(wardrobe).every(slot=>{const i=catalog[slot].find(i=>i.key===career.outfit[slot]);return i&&(i.cost||i.rank)})&&!stat('feat.dressed'))tracker.feat('dressed')
}
function checkRecords(){
  if(!tracker.dirty)return;
  wearCheck();tracker.dirty=false;
  const now=snapshot();
  if(levels){
    const had=tokensNow;
    for(const f of feats)if(now['feat.'+f.id]>levels['feat.'+f.id])toast('Feat unlocked',f.name,'+'+f.cred+' Cred');
    for(const ch of challengeList)for(let n=levels[ch.id]+1;n<=now[ch.id];n++)toast((ch.group==='Skill'?'Skill ':'Challenge ')+roman[n],ch.name,'+'+ch.cred[n-1]+' Cred');
    gunNames.forEach((n,i)=>{if(now['hunt'+i]>levels['hunt'+i])toast('Camo unlocked','Headhunter · '+n,'In Locker')});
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
  el.innerHTML='<div class="top"><b>'+g.name+'</b><em>'+g.pct+'%</em></div><div class="recTrack"><i style="width:'+100*g.v/g.goal+'%"></i></div><small><span>'+g.unit.replace('$#','cash').replace('# ','').replace('#','')+'</span><span>'+fmt(Math.round(g.v))+' / '+fmt(g.goal)+'</span></small>';
  el.className=settings.progress;el.hidden=false;placeNotice();
  el.style.animation='none';void el.offsetWidth;el.style.animation='';
  setTimeout(nextNotice,2700)
}
function placeNotice(){
  const el=$('progressNote');if(el.hidden)return;
  if(settings.progress==='player'){
    const p=game.player,S=game.scale;
    el.style.left=clamp(p.x,190,game.W-190)+'rem';el.style.top=Math.max(150,p.y-168*S)+'rem'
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
      if(a==='locker')return (catalog[b]?.find(i=>i.key===c)?.name||c)+' (Locker)';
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

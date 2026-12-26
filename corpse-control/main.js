'use strict';
const $=id=>document.getElementById(id), field=$('field'), stage=$('stage'), panel=$('panel');
let screenCtx,background=document.createElement('canvas'),foreground=document.createElement('canvas');
let touch=wantsTouch(), rotated=false, overlay='', tab='guns',overButton=false;
let viewDpr=1,rightPointer=null,leftPointer=null,aimTouch=null,fireHeld=false,queued=false,move={x:0,y:0},keys=new Set();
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
    if(ac.state==='suspended')ac.resume()
  }catch{}
}
function fx(freq,end,level,duration,type='sine',delay=0){
  level*=settings.volume/100;
  if(!ac||muted||!level)return;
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
      setOverlay(kind);break
  }
}
let game=new Run(eventFX);
game.resume(career.checkpoint);game.applyProfile(career,buffOf(career));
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
    $('actions').hidden=g.mode!=='ready';$('hints').hidden=g.mode!=='fight'||settings.hints==='off';
    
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
  if(overlay==='help')html=closeButton+splash+'<h1 id="panelTitle">How to play</h1><div class="helptext"><p><b>Hold the line.</b> Stop every zombie before it reaches the left edge. Buy repairs, guns and upgrades in the shop between waves.</p><p><b>Aim high.</b> Headshots do 2.5× damage. Each headshot kill adds 1 to your combo and 5% to your cash, with no limit. Only a kill that isn\'t a headshot resets it.</p><p><b>Pick your gun.</b> Pistols pay the most per kill, big guns the least. Huntsman and M700 rounds punch through every zombie they kill.</p><p><b>Know your enemy.</b> Leg shots slow them down. Shoot Bloaters near a crowd. Bosses come every fifth wave.</p><p><b>Fire in bursts.</b> Moving and rapid fire widen your aim. Pause between shots to steady it.</p>'+(touch?
      '<p><b>Move</b> with the left stick. <b>Tap or hold</b> a target to shoot, or drag the fire button to aim. Tap your weapon to reload.</p>':
      '<div class="keys"><span><kbd>Arrows / WASD</kbd>Move</span><span><kbd>Mouse</kbd>Aim &amp; fire</span><span><kbd>R</kbd>Reload</span><span><kbd>B</kbd>Shop</span><span><kbd>Wheel / 1–9</kbd>Switch gun</span><span><kbd>Esc</kbd>Pause</span></div>')+'</div><div class="row">'+button('Got it','close','green')+'</div>';
  if(overlay==='restart')html=splash+'<h1 id="panelTitle">End this run?</h1><p>Collect '+bits(payout(g).total)+' Brain Bits now. Your cash, weapons and barricade will reset. All Locker purchases stay.</p><div class="row">'+button('Cancel','close')+button('End &amp; bank','bank','pink')+'</div>';
  if(overlay==='clear')html=splash+'<h1 id="panelTitle">Wave '+g.wave+' <em>cleared!</em></h1>'+stats([['Kills',g.waveKills],['Earned',CASH(g.waveMoney)],['Combo','×'+g.combo],['Score',fmt(g.score)]])+'<p>'+(g.damage?g.wall.filter(n=>n<g.wallMax).length+' of 7 sections damaged.':'All seven sections are intact.')+' You have <b>'+CASH(g.cash)+'</b>.</p><div class="row">'+button('$ Shop','shop','gold')+button('Main menu','home')+button('Start wave '+(g.wave+1),'start','green')+'</div><button class="padOption bank" data-op="restart">End run &amp; bank '+bits(payout(g).total)+'</button>';
  if(overlay==='over')html=overHTML(g);
  if(overlay==='summary')html=summaryHTML(g);
  if(overlay==='records')html=recordsHTML();
  panel.innerHTML=html;
  if(overlay==='locker')paintPreviews();
  for(const canvas of panel.querySelectorAll('canvas[data-gun]'))gunArt(canvas,g.arsenal[+canvas.dataset.gun]);
}
function release(){
  fireHeld=queued=false;move={x:0,y:0};keys.clear();rightPointer=leftPointer=aimTouch=null;
  $('joystick').firstElementChild.style.transform=''
}
// Panels that open on top of another screen and go back to it when closed.
const subPanels=new Set(['shop','locker','restart','records','settings','help']);
function setOverlay(next,back=false){
  if(!back){if(!subPanels.has(next))trail=[];else if(next!==overlay)trail.push(overlay)}
  if(next==='menu')home=true;else if(!subPanels.has(next))home=false;
  frozen=false;overlay=next;release();$('shade').hidden=!next;$('hud').inert=!!next;field.inert=!!next;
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
  const el=e.target.closest('[data-op]');if(!el||el.disabled)return;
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
    retired=overlay==='restart';game.mode='over';bankRun();setOverlay('summary');return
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
  viewDpr=dpr;game.size(W,H);screenCtx=setup(field,W,H,dpr);
  makeScenery(game,background,foreground,dpr);frozen=false;wallCache.length=0;
  release();hud()
}
function point(e){
  const r=stage.getBoundingClientRect();
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  return {x:game.W*(rotated?v:u),y:game.H*(rotated?1-u:v)}
}
function jumpStick(e){
  let r=$('joystick').getBoundingClientRect(),p=point(e),center=point({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
  let dx=p.x-center.x,dy=p.y-center.y,l=Math.max(48,Math.hypot(dx,dy));
  move={x:dx/l,y:dy/l};
  $('joystick').firstElementChild.style.transform='translate('+move.x*46+'rem,'+move.y*46+'rem)'
}
function pointAim(p){
  game.aim={x:clamp(p.x,0,game.W),y:clamp(p.y,0,game.H)}
}
function updateRight(e){
  const p=point(e);
  if(aimTouch){
    // A relative thumb drag keeps the target visible above the fire button.
    pointAim({x:aimTouch.x+thumbSpeed()*(p.x-aimTouch.p.x),y:aimTouch.y+thumbSpeed()*(p.y-aimTouch.p.y)});
  }else pointAim(p)
}
window.addEventListener('pointerdown',e=>{
  audioInit();
  if(e.pointerType==='touch'&&!touch&&settings.touch==='auto'){touch=true;resize()}
  if(overlay||e.button!==0)return;
  let onShot=!!e.target.closest('#shoot');
  if(!onShot&&e.target!==field&&!e.target.closest('#joystick'))return;
  const pt=point(e);
  if(touch&&pt.x<250&&pt.y>game.H-244&&game.mode==='fight'){
    leftPointer=e.pointerId;jumpStick(e);field.setPointerCapture(e.pointerId);return
  }
  if(game.mode==='ready'){
    if(!onShot)pointAim(pt);
    return
  }
  if(game.mode!=='fight'||rightPointer!==null)return;
  e.preventDefault();overButton=false;field.setPointerCapture(e.pointerId);rightPointer=e.pointerId;
  if(onShot)aimTouch={x:game.aim.x,y:game.aim.y,p:pt};else aimTouch=null;
  updateRight(e);fireHeld=queued=true;
},{capture:true});
window.addEventListener('pointermove',e=>{
  if(overlay)return;
  if(e.pointerId===leftPointer)jumpStick(e);
  else if(e.pointerId===rightPointer)updateRight(e);
  else if(e.pointerType!=='touch'){
    overButton=e.target!==field;
    if(!overButton)pointAim(point(e));
  }
});
function pointerUp(e){
  if(leftPointer===e.pointerId){leftPointer=null;move={x:0,y:0};$('joystick').firstElementChild.style.transform=''}
  if(rightPointer===e.pointerId){rightPointer=aimTouch=null;fireHeld=false}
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
window.addEventListener('keyup',e=>keys.delete(e.code));
function away(){release();if(settings.blur==='on'&&!overlay&&game.mode==='fight')setOverlay('pause')}
window.addEventListener('blur',away);
document.addEventListener('visibilitychange',()=>{if(document.hidden)away()});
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
    while(bank>=TICK&&!overlay){game.tick(TICK,{x,y,fire:fireHeld||queued});queued=false;bank-=TICK}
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

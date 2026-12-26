'use strict';
// The main menu, the settings screen and the living title picture behind them.
const version='0.5';
let askReset=false;
function menuHTML(){
  const g=game,live=g.mode!=='ready'||g.done||g.continues,free=freeTokens(),rank=rankFor(career.lifetime);
  const deepest=Math.max(savedBest,stat('max.wave')),top=career.boards.score?.[0]?.v;
  const line=[deepest?'Best wave '+deepest:'',top?'High score '+big(top):'','Rank '+rank.level+' · '+rank.title].filter(Boolean);
  const wave=g.mode==='clear'?g.wave+1:g.wave;
  return '<div class="masthead"><h1 id="panelTitle">Corpse<br><em>Control</em></h1><p>'+line.join('<i></i>')+'</p></div>'+
    '<div class="menuList">'+button(live?'<span>Continue run<small>'+(g.mode==='over'?'Wave '+g.wave+' lost':'Wave '+wave+' · '+CASH(g.cash))+'</small></span>':'Start run','play','green play')+
    button(icon('brain')+'<span>Locker</span>'+bits(career.bits),'locker','pink wide')+
    button(icon('trophy')+'<span>Records</span>'+(free?'<span class="dotCount">'+free+' to spend</span>':'<em>'+fmt(credOf(stat))+' Cred</em>'),'records','blue wide')+
    '<div class="two">'+button('Settings','settings')+button('How to play','help')+'</div>'+
    (live&&g.mode!=='over'?button('End run &amp; bank '+bits(payout(g).total),'restart','padOption'):'')+'</div>'+
    '<div class="corner"><div class="version">Version '+version+'</div></div>'
}
function settingsHTML(){
  const value=key=>key==='sound'?(muted?'off':'on'):settings[key];
  const row=([key,name,choices])=>{
    let control;
    if(key==='volume')control=button('−','set-volume-down','step',settings.volume<=0)+'<b>'+settings.volume+'%</b>'+button('+','set-volume-up','step',settings.volume>=100);
    else if(key==='screen')control=button(document.fullscreenElement?'Leave':'Enter','set-screen-go','',!document.fullscreenEnabled);
    else control=choices.map(([v,label])=>button((key==='colour'?'<i class="swatch" style="background:'+crossColours[v]+'"></i>':'')+(key==='colour'?'<span class="sr">'+label+'</span>':label),'set-'+key+'-'+v,value(key)===v?'gold':'')).join('');
    return '<div class="setting"><span>'+name+'</span><div>'+control+'</div></div>'
  };
  return closeButton+'<h1 id="panelTitle">Settings</h1><div class="settingGrid">'+settingList.map(row).join('')+'</div><div class="wipe">'+
    (askReset?'<span>Erase all Bits, unlocks, stats and records? This cannot be undone.</span>'+button('Keep them','keep','act green')+button('Erase','wipe','act red'):button('Reset all progress','reset','padOption'))+'</div>'
}
function settingAction(op){
  const [action,key,v]=op.split('-');
  if(action==='reset')askReset=true;
  if(action==='keep')askReset=false;
  if(action==='wipe'&&askReset){askReset=false;wipeCareer({});return}
  if(action==='set'){
    if(key==='sound'){if((v==='off')!==muted)toggleAudio()}
    else if(key==='volume')settings.volume=clamp(settings.volume+(v==='up'?10:-10),0,100);
    else if(key==='screen'){toggleScreen();return}
    else if(settingList.some(s=>s[0]===key&&s[2]?.some(c=>c[0]===v)))settings[key]=v;
    saveSettings();
    if(key==='touch'){touch=wantsTouch();resize()}
    if(key==='progress'&&v!=='off'){$('progressNote').className=v}
    if(key!=='sound'&&key!=='volume')fx(600,700,.05,.1);else fx(780,1100,.12,.16);
    priorMode=''
  }
  renderPanel();hud()
}
// Replace the saved career outright. The higher run number stops another open tab
// from saving the old progress back.
function wipeCareer(data){
  const runs=Math.max(career.runs,Number(data.runs)||0)+1;
  career=readProfile({...data,runs});tracker.log={};persist();
  savedBest=stat('max.wave');try{localStorage.setItem('corpsecontrol.best',savedBest)}catch{}
  levels=null;reset();if(career.checkpoint&&game.resume(career.checkpoint))game.applyProfile(career,buffOf(career));
  setOverlay('menu')
}
// ---------- Title picture ----------
// The same graveyard painter with a lower horizon, the player up close, and a queue of zombies.
const menuBack=document.createElement('canvas'),menuFront=document.createElement('canvas');
let menuSize='',menuTime=0,parade=[],hero=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const paradeKinds=[0,2,1,8,6,3,7,10,9,4,5];
function paradeZombie(i,x){
  const type=paradeKinds[i%paradeKinds.length],z=game.makeZombie(0,type,x);
  return Object.assign(z,{x,row:[.0,.62,.3,.9][i%4],speed:20+Math.random()*16,down:0,order:i,look:i%4,hp:z.hpMax})
}
function drawMenu(dt){
  const W=game.W,H=game.H,S=Math.min(H/790,W/1440*1.12);c=screenCtx;
  if(menuSize!==[W,H,viewDpr].join()){
    menuSize=[W,H,viewDpr].join();
    makeScenery({W,H,line:-600,top:Math.round(H*.6),end:Math.round(H*.97),row:H*.054,trees:[[.02,1,0],[.2,.62,1],[.43,.74,0],[.995,.98,1]]},menuBack,menuFront,viewDpr);
    parade=[0,1,2,3,4,5].map(i=>paradeZombie(i,W*(.76+i*.075)))
  }
  if(calm.matches)dt=0;
  menuTime+=dt;
  c.drawImage(menuBack,0,0,W,H);
  for(let i=0;i<22;i++){
    const x=((i*331)%W)+Math.cos(menuTime*.5+i)*22,y=H*(.55+.4*((i*.37)%1))+Math.sin(i*25+menuTime*.65)*20;
    c.globalAlpha=.45+.45*Math.sin(i*43+menuTime*1.8);dot(x,y,2.4,'#eefa82');glow(x,y,10,'#dcff5080')
  }
  c.globalAlpha=1;
  const zs=1.72*S,floor=z=>H*(.80+.125*z.row);
  // A stand-in that borrows the real run, so outfit and gun paint always match.
  const crowdView=Object.create(game,{scale:{value:zs},mode:{value:'fight'}});
  const heroX=W*.585,heroY=H*.955;
  hero=Object.create(game,{scale:{value:2.75*S},time:{value:menuTime},reload:{value:0},walk:{value:0},kick:{value:hero?Math.max(0,hero.kick-dt):0,writable:true},
    player:{value:{x:heroX,y:heroY,step:0,walk:0}},aim:{value:hero?hero.aim:{x:W,y:H*.6}},mode:{value:'ready'}});
  // Aim at whoever is closest and drop them before they arrive.
  const next=parade.filter(z=>!z.down).sort((a,b)=>a.x-b.x)[0];
  if(next){
    const tx=next.x-8*zs,ty=floor(next)-76*zs,k=Math.min(1,dt*7);
    hero.aim.x+=(tx-hero.aim.x)*k;hero.aim.y+=(ty-hero.aim.y)*k;
    if(next.x<W*.765&&dt){next.down=.42;hero.kick=.115;next.shot=.07}
  }
  for(const z of parade){
    if(z.down){z.down-=dt;if(z.down<=0)Object.assign(z,paradeZombie(z.order+6,Math.max(W*1.06,...parade.map(o=>o.x+W*.075))))}
    else{z.x-=z.speed*S*dt*1.5;z.phase+=dt*3.4}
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
  player(hero);
  const flash=parade.find(z=>z.down>.35);
  if(flash){
    const b=hero.barrel(0);
    local(b.mx,b.my,2.3*S,b.angle,()=>{glow(5,0,63,'#ffda3299');flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')})
  }
  c.drawImage(menuFront,0,H-150*S,W,205*S)
}

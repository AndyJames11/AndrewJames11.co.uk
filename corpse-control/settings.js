'use strict';
// The game used to have another name. Bring saves from then across, once.
try{
  for(const key of Object.keys(localStorage)){
    if(!key.startsWith('deadshift.'))continue;
    const now='corpsecontrol.'+key.slice(10);
    if(localStorage.getItem(now)===null)localStorage.setItem(now,localStorage.getItem(key));
    localStorage.removeItem(key)
  }
}catch{}
// Player settings. Every row on the settings screen comes from this list.
const settingList=[
  ['sound','Sound',[['on','On'],['off','Off']]],
  ['volume','Volume',null],
  ['shake','Screen shake',[['full','Full'],['low','Low'],['off','Off']]],
  ['numbers','Hit numbers',[['on','On'],['off','Off']]],
  ['progress','Challenge progress',[['corner','Bottom left'],['player','Above player'],['off','Off']]],
  ['toasts','Unlock pop-ups',[['on','On'],['off','Off']]],
  ['hints','Key hints',[['on','On'],['off','Off']]],
  ['cross','Crosshair size',[['small','Small'],['medium','Medium'],['large','Large']]],
  ['colour','Crosshair colour',[['cream','Cream'],['green','Green'],['pink','Pink'],['cyan','Cyan']]],
  ['touch','Touch controls',[['auto','Auto'],['on','On'],['off','Off']]],
  ['thumb','Touch aim speed',[['slow','Slow'],['normal','Normal'],['fast','Fast']]],
  ['blur','Pause when you click away',[['on','On'],['off','Off']]],
  ['fps','Show FPS',[['on','On'],['off','Off']]],
  ['screen','Fullscreen',null]
];
const crossColours={cream:'#fffde7',green:'#a6ff4d',pink:'#ff7fb8',cyan:'#6ff2ff'};
const settings={volume:100,shake:'full',numbers:'on',progress:'corner',toasts:'on',hints:'on',cross:'medium',colour:'cream',touch:'auto',thumb:'normal',blur:'on',fps:'off'};
try{
  const saved=JSON.parse(localStorage.getItem('corpsecontrol.settings.v1'))||{};
  for(const [key,,choices] of settingList){
    if(choices?.some(c=>c[0]===saved[key]))settings[key]=saved[key];
  }
  if(Number.isInteger(saved.volume))settings.volume=Math.max(0,Math.min(100,saved.volume));
}catch{}
function saveSettings(){try{localStorage.setItem('corpsecontrol.settings.v1',JSON.stringify(settings))}catch{}}
const thumbSpeed=()=>({slow:2.8,normal:4.1,fast:5.8})[settings.thumb];
function wantsTouch(){
  if(settings.touch!=='auto')return settings.touch==='on';
  return matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
}
let fpsFrames=0,fpsSince=0;
function showFps(){
  const el=$('perf'),now=performance.now();fpsFrames++;
  if(el.hidden===(settings.fps==='on'))el.hidden=settings.fps!=='on';
  if(now-fpsSince<400)return;
  if(settings.fps==='on')el.textContent=Math.round(fpsFrames*1000/(now-fpsSince))+' FPS';
  fpsFrames=0;fpsSince=now
}

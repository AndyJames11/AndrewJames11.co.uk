'use strict';
// node nightshift-050-sim.js [seeds=5]. No external dependencies.
// A visit equips the strongest available kit, claims promotions and
// spends on cheap training and gear. No player uses manual casts or boosts.
const C=require('./nightshift-050-core.js');
const H=3600000,D=24*H;
function simulate(style,seed){
 const s=C.load(null,0,seed),times={},stages=[];
 const interval=style==='twice'?12*H:30000;
 function visit(){
  C.act(s,'promote',{});
  C.act(s,'best',{});
  if(style==='never')return;
  for(const o of s.kit)C.act(s,'buy',{id:o.id});
  if(s.cleared>=25){
   // Buy the cheapest family upgrades, keeping scrap for four gear slots.
   for(;;){
    const w=s.tuning.indexOf(Math.min(...s.tuning)),cost=100*2**s.tuning[w];
    if(s.scrap<cost+120||!C.act(s,'calibrate',{w}).ok)break;
   }
  }
  for(;;){
   const id=['damage','rate','crit'].sort((a,b)=>s.training[a]-s.training[b])[0];
   if(!C.act(s,'buy',{id}).ok)break;
  }
 }
 visit();
 for(const stop of [H,D,7*D]){
  while(s.at<stop){
   const next=Math.min(stop,s.at+(interval-s.at%interval));
   for(const e of C.advance(s,next)){
    if(e.type==='recruit')times[e.id]??=e.at;
    if(e.type==='firstDoubleAct')times.act??=e.at;
   }
   if(next%interval===0){
    visit();
    if(s.rank)times.promotion??=s.at;
   }
  }
  stages.push(Math.min(100,s.cleared+1));
 }
 Object.assign(times,s.foundAt,{act:s.firstAct});
 return {style,seed,minutes:['alf','act','dot','promotion'].map(k=>times[k]?+(times[k]/60000).toFixed(2):null),stages,farm:s.farm,cash:s.coins,levels:s.training,scrap:s.scrap,tuning:s.tuning,cards:C.view(s).abilities.map(a=>a.level),damage:C.view(s).damage};
}
if(require.main===module){
 const count=Number(process.argv[2]||5);
 // times in minutes are Alf, first simulated act, Dot, promotion accepted.
 // Stages show highest reached, even while temporarily farming.
 const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
 for(const style of ['active','twice','never']){
  const runs=Array.from({length:count},(_,i)=>simulate(style,i+Number(process.argv[3]||1)));
  const med=field=>runs[0][field].map((_,i)=>median(runs.map(r=>r[field][i])));
  console.log(JSON.stringify({style,minutes:med('minutes'),stages:med('stages'),runs}));
 }
}
module.exports=simulate;

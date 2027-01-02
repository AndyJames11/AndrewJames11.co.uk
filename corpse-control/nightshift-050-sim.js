'use strict';
// node nightshift-050-sim.js [seeds=30] [first=1] [workers=6] [optional style, e.g. active]
// No UI, manual casts or Overdrive. Same seed list, Auto and purchase policy.
const C=require('./nightshift-050-core.js');
const H=3600000,D=24*H,stops=[600000,H,D,7*D,30*D];
const intervals={active:30000,casual:4*H,twice:12*H,spectator:30000,idle:Infinity};
// Repeat a visit only when a purchase or equipment choice could change.
// A full bag can otherwise cause millions of identical comparisons.
function visit(s,style,last){
 if(style==='idle')return;
 while(C.act(s,'promote').ok)C.act(s,'mutate',{rank:s.rank,pick:s.rank%2});
 // Fuse the best of each kind, as soon as it can be done
 for(let go=true;go;){go=false;for(const o of s.kit.concat(s.bag))if(o.r>=4&&o.r<6&&C.recipe(s,o.id)?.ok&&C.act(s,'fuse',{id:o.id}).ok){go=true;break}}
 const signature=[s.cleared,s.drops,s.rank,Math.min(101,1+Math.floor(Math.sqrt(s.xp/60))),
  ...Object.values(s.training),...s.tuning,...s.kit.map(o=>o.id+':'+o.u)].join(',');
 if(signature!==last.signature){C.act(s,'best');last.signature=signature}
 if(style==='spectator')return;
 for(const o of s.kit)while(C.act(s,'buy',{id:o.id}).ok){}
 if(s.cleared>=25){
  while(true){
   const w=s.tuning.indexOf(Math.min(...s.tuning));
   if(s.scrap<100*2**s.tuning[w]+120||!C.act(s,'calibrate',{w}).ok)break;
  }
 }
 const ids=C.content.milestones.filter(m=>!m.unlock||s.cleared>=m.unlock).map(m=>m.id);
 while(true){
  ids.sort((a,b)=>s.training[a]-s.training[b]);
  if(!ids.some(id=>C.act(s,'buy',{id}).ok))break;
 }
}
function simulate(style,seed){
 const last={},s=C.load(null,0,seed),stages=[],ranks=[],times=[];
 const interval=intervals[style],online=interval===30000;
 visit(s,style,last);
 for(const stop of stops){
  // Idle never reopens. A single unopened gap only banks a day.
  if(style==='idle'&&s.at>=D){stages.push(s.cleared+1);ranks.push(s.rank);continue}
  while(s.at<stop){
   const next=Math.min(stop,interval===Infinity?D:s.at+interval-s.at%interval);
   C.advance(s,next,online,true);
   if(next%interval===0){
    const before=s.rank;
    visit(s,style,last);
    for(let i=before;i<s.rank;i++)times[i]=next/60000;
   }
  }
  stages.push(s.cleared+1);ranks.push(s.rank);
 }
 return {style,seed,stages,ranks,times,coins:s.coins,levels:s.training};
}
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
if(require.main===module&&!isMainThread)parentPort.on('message',args=>parentPort.postMessage(simulate(...args)));
else if(require.main===module){
 const count=Number(process.argv[2]||30),first=Number(process.argv[3]||1),jobs=[],results={};
 const styles=process.argv[5]?[process.argv[5]]:Object.keys(intervals);
 if(!Object.hasOwn(intervals,styles[0]))throw Error('Unknown play style');
 for(let i=0;i<count;i++)for(const style of styles)jobs.push([style,i+first]);
 for(let i=0,n=Math.min(jobs.length,Number(process.argv[4]||6));i<n;i++){
  const worker=new Worker(__filename);
  worker.on('message',run=>{
   console.log(JSON.stringify(run));
   const r=results[run.style]??=[];r.push(run);
   if(r.length===count){
    const med=stops.map((_,k)=>{
     const a=r.map(x=>x.stages[k]).sort((a,b)=>a-b);
     return (a[Math.floor(count/2)]+a[Math.floor((count-1)/2)])/2;
    });
    // Unfinished runs belong above day 30, not outside the sample.
    const days=[3,4].map(i=>{
     const a=r.map(x=>x.times[i]??Infinity).sort((a,b)=>a-b);
     const d=(a[Math.floor(count/2)]+a[Math.floor((count-1)/2)])/2880;
     return Number.isFinite(d)?d.toFixed(2):'>30';
    });
    console.error(run.style,count,med,'Legendary / Undying median days',days,'Undying by day 30',r.filter(x=>x.ranks[4]===5).length);
   }
   if(jobs.length)worker.postMessage(jobs.shift());else worker.terminate();
  });
  worker.postMessage(jobs.shift());
 }
}
module.exports=simulate;

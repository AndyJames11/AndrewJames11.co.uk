'use strict';
const skins=[
  ['#9ed659','#639842','#497343','#c6ec77'],
  ['#88d595','#50a277','#307566','#b8f6ac'],
  ['#a5cf67','#65a052','#406747','#ceed80'],
  ['#82c870','#529552','#346847','#c1ed87']
];
const shirts=[['#a267ac','#674884'],['#d6664d','#923c44'],['#5a98c9','#336285'],['#e0a847','#a25532'],['#3a6492','#263854'],['#859753','#4d603b']];
function star(x,y,r,col,edge=INK){
  c.beginPath();for(let i=0;i<10;i++){let a=PI*i/5,t=r*(i%2?.53:1);c.lineTo(x+Math.sin(a)*t,y-Math.cos(a)*t)}c.closePath();paint(col,edge,1.2)
}
function helmet(type){
  const army=type===4;
  path('M-33 -6 Q-34 -33 -2 -35 Q30 -37 33 -10 L35 1 L22 5 L19 -4 L-30 0Z',army?'#859955':'#416492',INK,4);
  flat('M-31 -13Q-23 -37 4 -32Q-16 -30 -20 -15Z',army?'#cbdb75':'#80c0e9');
  flat('M3 -33Q27 -31 30 -11L32 -2L24 1L19 -8Q18 -24 3 -33',army?'#465339':'#273a5e');
  path('M-38 -6Q-25 -12 20 -11L24 -4Q-7 -5 -33 1Q-40 1 -38 -6Z',army?'#68744b':'#1d2d4c',INK,3);
  line('M-33 -5L-14 -8','#93adae',2);
  if(army){flat('M-4 -33L2 -22L-7 -19L-9 -12L-19 -12L-19 -18L-12 -24L-13 -31ZM14 -28L22 -24L28 -13L16 -13L18 -19L12 -22Z','#495938')}
  else{path('M-15 -25L-8 -28L0 -25Q0 -15 -8 -12Q-16 -15 -15 -25Z','#ffd352',INK,2);star(-8,-21,4,'#fff5ad',null)}
}
// Only the pose changes each frame, so keep the head artwork ready to reuse.
const heads=new Map();
function zombieHead(z){
  const boss=z.k.boss,key=z.type*20+z.look*4+Number(z.helmet)*2+Number(z.armour>0);
  const [w,h,ox,oy]=boss?[150,160,75,108]:z.type<7?[86,86,43,43]:[104,104,52,56];
  if(!heads.has(key)){
    const tile=document.createElement('canvas'),prev=c;
    c=setup(tile,w,h,boss?4.6:2.5);c.translate(ox,oy);paintHead(z);c=prev;
    heads.set(key,tile)
  }
  c.drawImage(heads.get(key),-ox,-oy,w,h)
}
// Skin sets for the zombies that do not share the usual greens.
const skinOf={
  5:['#92adb7','#5c7788','#49516c','#c2d6d9'],7:['#d4e04f','#94a42f','#5d6a25','#f3f79b'],
  8:['#c79bd0','#8a5f9c','#5a3d72','#ebcdf0'],10:['#d9e6e0','#94aba9','#566a72','#ffffff'],
  11:['#b9cf6a','#7c9443','#4f6236','#dfee9c'],12:['#d7a6cf','#9b6a9c','#61416c','#f6d5ee'],
  13:['#93a9a4','#5f7672','#41504f','#c5d6cd'],14:['#7fd0c4','#46938f','#2b5a63','#c6fff0']
};
function paintHead(z){
  const type=z.type,[skin,shadow,deep,hi]=skinOf[type]||skins[z.look],big=type===5||type===13;
  const hair=z.look;
  if(type===10)path('M-27 -4Q-40 -34 -6 -37Q32 -39 37 -4Q41 22 33 40L26 27L22 38L15 20L-14 -20Z','#2b2f4a',INK,3.6);
  if(!z.helmet&&!big&&type<8){
    if(hair===1)flat('M-18 -22L-19 -33L-9 -28L-4 -37L3 -29L17 -32L16 -22Z',INK);
    else if(hair===3)path('M-19 -20L-26 -32L-8 -29L-6 -37L7 -30L20 -32L16 -18Z','#79475e');
    else line('M-10 -25Q-10 -34 -18 -34M-5 -23Q-2 -36 3 -35M2 -24Q7 -31 11 -30',INK,2.7)
  }
  path('M-25 10Q-34 3 -30 -11Q-28 -27 -10 -29Q8 -33 22 -23Q31 -16 29 -3L26 0L29 4Q25 16 14 20L11 25Q6 32 -13 28Q-25 28 -24 20Z',skin,INK,4);
  flat('M-28 -9Q-25 -30 -2 -27Q7 -27 11 -24Q-9 -25 -14 -19Q-23 -18 -28 -9Z',hi);
  flat('M13 -25Q31 -16 27 -5L23 0L26 5Q21 13 10 16L7 24Q3 29 -11 27L-12 21L-23 18L-24 12Q1 17 10 7Q22 -2 13 -25Z',shadow);
  path('M20 3Q26 -5 31 0Q35 5 29 11L22 12',shadow,INK,2.8);
  line('M24 7Q27 1 29 5',deep,2);
  for(let [x,y,r]of [[12,-15,3.1],[17,-10,1.7],[-7,-21,1.7],[15,10,1.7],[12,13,1.1],[-1,22,1.5]])dot(x,y,r,shadow);
  // Overbite, tongue and uneven teeth
  path('M-24 12Q-13 6 -3 10L6 13Q10 21 0 23L-17 25Q-27 27 -24 12Z','#3c2431',INK,2.8);
  flat('M-17 22Q-11 14 -3 20L1 21L-7 23Z','#e27273');
  path('M-23 12L-17 10L-16 16L-21 17ZM-14 10L-8 10L-8 14L-13 15ZM-4 23L-5 18L1 17L2 22Z','#fff2b7',INK,1.5);
  oval(-21,-1,10.7,12,deep);oval(1,0,13.6,13,deep);
  oval(-22,-3,9.4,10.5,'#fff7c0',INK,2.8);
  oval(-.5,-2.5,11.6,11.4,'#fff8c7',INK,3);
  const pupil=big||type===1||type===6||type===11?'#e04b2b':type===14?'#1ec9d8':type===8?'#7a2a86':INK;
  dot(-25,-2,3.25,pupil);dot(-5,-1,3.7,pupil);dot(-6.2,-2.2,1,'white');
  flat('M-13 3Q-18 6 -17 8L-12 7ZM-10 4L-10 8L-7 7Z',INK);
  if(z.look===2||big||type===1||type===11){line('M-30 -14L-16 -9M-9 -8L9 -15',INK,big?6:3.3)}
  if(z.look===0||z.look===2)line('M7 -23L14 -16L20 -17M10 -17L14 -21M17 -14L18 -18',deep,1.7);
  if(big){line('M-22 27L-20 31L-4 31L6 27',INK,5);path('M-20 23L-23 14L-14 23ZM-6 22L2 12L0 23Z','#fff5c8',INK,1.7)}
  if(z.helmet)helmet(z.type);
  if(type===7){
    // Cheeks full of acid
    path('M-2 9Q16 2 20 13Q22 27 6 27Q-6 27 -2 9Z','#b7e02e',INK,2.6);flat('M2 13Q9 8 14 13Q7 13 4 19Z','#eaff8c');
    path('M-22 21L-19 34Q-16 40 -13 33L-12 24L-9 31Q-7 35 -5 30L-4 23Z','#a7ee2c',INK,2);
    dot(13,-22,4,'#b7e02e',INK,2);dot(21,-14,2.6,'#b7e02e',INK,1.6)
  }
  if(type===8){
    for(const [x,y,r] of [[16,-19,6.5],[24,-6,4.6],[-15,-25,4.4],[18,14,5]]){dot(x,y,r,'#ff9b3d',INK,2.2);dot(x-r*.3,y-r*.3,r*.32,'#fff0a8')}
  }
  if(type===9){
    path('M-34 -7Q-34 -35 -1 -36Q32 -37 33 -8L34 6L24 8L19 -5L-30 -2Z','#39465f',INK,4);
    flat('M-30 -14Q-22 -36 6 -32Q-15 -30 -20 -16Z','#8094b8');
    path('M-37 -13Q-30 -18 15 -17L18 -11Q-9 -12 -33 -7Z','#a9dcff99',INK,2.6)
  }
  if(type===10){
    // The scream itself
    path('M-25 6Q-14 1 -1 6Q10 25 -3 36Q-15 43 -24 32Q-31 18 -25 6Z','#3c2431',INK,3);
    flat('M-20 28Q-12 20 -3 27Q-8 37 -16 34Z','#e2566d');flat('M-22 9L-17 8L-18 14ZM-13 7L-7 7L-9 13ZM-4 8L1 10L-3 14Z','#fff2b7');
    path('M-26 -13Q-14 -33 6 -29L22 -20Q4 -24 -8 -12L-14 -20L-20 -8Z','#3d4266',INK,2.6)
  }
  if(type===11){
    path('M-30 16Q-20 7 -10 15Q0 8 12 17Q4 25 -9 20Q-22 27 -30 16Z','#3d2b35',INK,2.4);
    path('M-29 -21L-34 -50Q-48 -62 -31 -72Q-24 -86 -7 -79Q10 -91 22 -76Q41 -71 31 -53L26 -20Q0 -30 -29 -21Z','#fffaf0',INK,4);
    flat('M20 -74Q36 -68 27 -53L23 -23L13 -26Q22 -50 20 -74Z','#cdc8c4');line('M-19 -52L-16 -31M-3 -56L-2 -31M12 -52L10 -30','#b9b3b3',2.6);
    path('M-31 -30Q0 -39 28 -29L27 -18Q0 -28 -30 -18Z','#ff6a4a',INK,3)
  }
  if(type===12){
    for(const [x,y,a] of [[-23,-27,-.5],[-6,-36,-.12],[13,-34,.22],[28,-21,.6],[33,-3,1.1]])local(x,y,1,a,()=>{rect(-10,-9,20,17,'#ff7db1',INK,3,6);line('M-5 -6V5M0 -6V5M5 -6V5','#c9427f',2);seg(-13,0,13,0,'#ffe27a',2.4)});
    path('M-19 23Q-9 17 0 23Q-9 30 -19 23Z','#e22f5c',INK,2);line('M-30 -14L-34 -19M-24 -16L-26 -22M6 -14L11 -19M0 -15L2 -21',INK,2.6);
    dot(24,18,5,'#ffd84f',INK,2.2)
  }
  if(type===13){
    if(z.armour>0){
      path('M-36 -8L-33 -33Q-2 -52 33 -31L36 6L31 30L-26 32L-33 22Z','#8ea0b3',INK,4.4);
      flat('M-32 -30Q-6 -47 16 -38Q-14 -36 -22 -20L-24 24L-30 20Z','#cbd8e2');flat('M23 -34L32 -28L34 6L29 27L16 28Q29 0 23 -34Z','#5d7085');
      path('M-35 -9L20 -13L22 -2L-33 4Z','#1a2233',INK,3);dot(-23,-4,4,'#ff4a35');dot(1,-6,4.4,'#ff4a35');dot(-24,-5,1.4,'#fff');dot(0,-7,1.5,'#fff');
      line('M-27 13V27M-19 13V28M-11 13V28M-3 13V28M5 13V28',INK,3.4);
      for(const [x,y] of [[-27,-24],[-8,-36],[14,-35],[27,-21],[28,20]])dot(x,y,3.2,'#e6eef2',INK,1.8);
      path('M-6 -41L-2 -66L9 -43Z','#c7d3dc',INK,3.4)
    }else{path('M-31 -15Q-2 -27 30 -14L30 -5Q0 -17 -30 -6Z','#8ea0b3',INK,3);line('M9 -24L4 -10L12 -4',INK,2.4)}
  }
  if(type===14){
    path('M-23 -18Q-32 -40 -8 -53Q30 -60 43 -22Q51 12 36 38L18 30Q34 6 20 -15Q8 -30 -8 -25Q-17 -24 -23 -18Z','#4a3f78',INK,4.2);
    flat('M-14 -44Q18 -52 33 -20Q20 -40 -9 -36Q-17 -36 -14 -44Z','#7a6cb4');flat('M36 -18Q45 10 34 32L25 28Q38 6 36 -18Z','#2d264f')
  }
}
function leg(x,y,phase,back,col,boot,flip=false){
  local(x,y,1,0,()=>{
    if(flip)c.scale(-1,1);
    const foot=phase*8,lift=-Math.max(0,phase)*4;
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(foot*.6-2,10+lift);c.lineTo(foot,19+lift);paint(null,i?col:INK,i?10:16)
    }
    local(foot,19+lift,1,.08*phase,()=>{
      path('M-7 -2Q-15 -2 -14 5L-13 7H7L6 -3L0 -4Z',boot,INK,3.2);
      line('M-11 4H5',back?'#5a4a50':'#a58060',1.9);
      if(!back)line('M-10 0L-5 -1','#ce9763',1.8);
    });
  })
}
function claw(x,y,a,skin,shadow,color,far,size){
  local(x,y,size,a,()=>{
    path('M-12 -5L-25 -7L-34 -9L-41 -7L-42 -2L-36 -3L-41 1L-40 5L-34 3L-37 7Q-36 10 -32 8L-25 3L-11 5Z',skin,INK,3);
    flat('M-27 -1L-13 -3L-12 3L-25 2L-33 6Z',shadow);
    path('M3 -8Q-4 -13 -17 -8L-16 -4L-21 -2L-17 3L-19 7L-5 9Q7 8 7 0',color,INK,3);
    if(!far)line('M-12 -5L-6 -6','#ffffff64',2.5)
  })
}
// Everything that differs between bodies: cloth, shade, trousers, boots.
const outfits={7:['#6f8f3f','#4b642f'],8:['#7c5a9c','#573c77'],9:['#33415e','#222c44'],10:['#eef0ea','#a9b3bd'],11:['#fbf7ec','#cdc3b2'],12:['#e36ba3','#a63f79'],13:['#5b6d80','#3d4a5c'],14:['#4a3f78','#2d264f']};
function crawling(g,z){
  const {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,armour=z.type===2||z.type===4;
  const [skin,shadow,deep]=skinOf[z.type]||skins[z.look],[cloth,shade]=outfits[z.type]||shirts[armour?(z.type===2?4:5):z.type===1?1:z.type===6?(z.look+2)%4:z.look];
  const reach=z.biting?.7*Math.sin(z.swing*TAU):Math.sin(t)*.32;
  local(x,y,s,0,()=>{
    // Dragged legs, then arms and a low torso
    for(const [yy,w] of [[-9,-1],[-4,1]]){
      const kick=Math.sin(t+w)*3;
      c.beginPath();c.moveTo(24,yy-4);c.lineTo(40,yy+kick*.5);c.lineTo(55,yy+kick);paint(null,INK,15);paint(null,w<0?'#303852':'#4a5471',9);
      local(0,yy+kick,1,0,()=>path('M52 -7L64 -9L64 4L52 4Z',z.type===6?skin:'#6d4e42',INK,3))
    }
    claw(-8,-15,.05-reach,shadow,deep,shade,true,.92);
    path('M-12 -26Q8 -35 28 -20L30 -6Q8 1 -11 -5Z',cloth,INK,3.7);
    flat('M-10 -12Q8 -5 28 -12L28 -7Q8 -1 -10 -6Z',shade);
    if(z.type===6)line('M3 -26L6 -17M13 -25L15 -16',shade,2.4);
    if(armour)rect(-3,-26,20,9,'#536373',INK,2,2);
    claw(2,-9,-.12+reach,skin,shadow,cloth,false,.96);
  });
  local(hx,hy,s*.86,.12*Math.sin(t)-.1,()=>zombieHead(z));
}
function bossGear(z,near){
  // Held in the hand, so it swings with the arm.
  if(z.type===11&&near)local(-38,-2,1,-.25,()=>{
    rect(-5,-7,18,8,'#8b4d2f',INK,3,3);path('M-6 -36L-10 -4L-42 -2L-44 -34Q-26 -42 -6 -36Z','#c8d6e2',INK,3.6);
    flat('M-42 -32Q-26 -39 -9 -34L-10 -27Q-27 -32 -42 -25Z','#f7fcff');line('M-41 -7L-13 -9','#8ba0b4',2.4);dot(-14,-29,3,INK);
    flat('M-44 -14L-38 -20L-34 -12L-28 -16L-27 -4L-42 -2Z','#d9434d')
  });
  if(z.type===14&&near)local(-38,0,1,-.42,()=>{
    seg(-2,34,-2,-46,INK,9);seg(-2,33,-2,-45,'#a9713f',4.6);
    path('M-13 -44H9L10 -66Q-2 -82 -14 -66Z','#a9b9c9',INK,3.4);flat('M-9 -48V-64Q-6 -71 -2 -72V-48Z','#eaf3f8')
  })
}
function zombie(g,z){
  if(z.fade>0){c.save();c.globalAlpha*=Math.abs(z.fade-.3)/.3;glow(z.x,g.foot(z.lane)-70*g.scale,130*g.scale,'#59efff66')}
  if(z.rise>0){
    // Climb out of the ground
    const y=g.foot(z.lane),s=g.scale;
    oval(z.x,y,36*s,10*s,'#3d3a2b',INK,2.5);
    c.save();c.beginPath();c.rect(z.x-90*s,y-190*s,180*s,190*s);c.clip();c.translate(0,z.rise*120*s)
  }
  if(z.rally){const y=g.foot(z.lane);oval(z.x,y,40*z.k.size*g.scale,11*z.k.size*g.scale,'#ff3d5a55','#ff7a6b',2.4)}
  if(z.crawl)crawling(g,z);else standing(g,z);
  if(z.rise>0){c.restore();for(let i=-2;i<3;i++)pebble(z.x+i*13*g.scale,g.foot(z.lane)+4,.7*g.scale,true)}
  if(z.fade>0)c.restore();
  const {hx,hy,s}=g.pose(z);
  if(z.flash>0){local(hx,hy,s,0,()=>{dot(0,0,28,'#fffbe956')})}
  if(!z.k.boss&&(z.hp<z.hpMax||z.type===5)){
    const w=(z.type===5?74:49)*s,up=z.type===10?50:44;
    rect(hx-w/2,hy-up*s,w,7*s,INK,null,0,3);rect(hx-w/2+1.7,hy-up*s+1.6,Math.max(0,(w-3.4)*z.hp/z.hpMax),7*s-3.2,z.type===5?'#ff7c39':'#ff5a50',null,0,2)
  }
  if(z.windup>0)local(hx,hy-104*s,1,0,()=>label('!',0,0,64,'#ff5a3c',INK,10));
}
function standing(g,z){
  let {x,y,s,b,hx,hy}=g.pose(z),t=z.phase,type=z.type,fast=type===1,boss=z.k.boss,big=type===5||type===13,wide=type===3||type===8||type===5||type===11||type===12||type===13,armour=type===2||type===4||type===9;
  let [skin,shadow,deep]=skinOf[type]||skins[z.look],[cloth,shade]=outfits[type]||shirts[armour?(type===2?4:5):fast?1:z.look];
  if(type===3){cloth='#ede2c4';shade='#ae9474'}
  if(type===5){cloth='#995752';shade='#673c49'}
  const step=g.mode==='ready'?.55*Math.cos(z.lane*2):z.biting||z.parked||z.windup>0?0:Math.sin(t),swing=z.windup>0?1.1:z.biting?.9*Math.sin(z.swing*TAU):.15*Math.cos(t);
  local(x,y,s,0,()=>{
    if(z.windup>0)c.translate(Math.sin(z.windup*70)*1.6,0);
    leg(-7,-27,-step,true,type===10||type===12?shadow:'#303852','#48363a');
    leg(10,-25,step,false,armour?'#37485a':type===11?'#5b6072':type===10||type===12?skin:'#4a5471',type===12?'#e0457f':'#6d4e42');
    c.translate(0,b*.66);
    claw(-13,-44,.2+swing,shadow,deep,shade,true,big?1.25:1);
    c.save();if(wide)c.scale(type===5?1.72:boss?1.62:1.53,1.1);
    if(type===14)path('M-8 -61Q17 -66 21 -40L27 -3L18 -8L12 0L4 -7L-4 0L-11 -7L-19 -2L-17 -48Z',cloth,INK,3.7);
    else if(type===10)path('M-7 -61Q15 -64 17 -42L24 -10L15 -15L9 -7L1 -14L-8 -8L-17 -14L-15 -48Z',cloth,INK,3.7);
    else path('M-7 -61Q16 -66 19 -41L19 -23L13 -26L6 -20L1 -25L-9 -23L-18 -29L-17 -48Z',cloth,INK,3.7);
    flat('M-16 -45L-8 -51L1 -43L3 -31L15 -26L7 -23L1 -27L-7 -25L-16 -29Z',shade);
    if(armour){
      path('M-17 -48H10L12 -27H-16Z','#283648',INK,2.2);
      rect(-15,-38,24,5,'#536373',INK,1,1);
      if(type===2)star(-8,-44,5,'#ffda5c');
      if(type===9)rect(-14,-46,22,6,'#dfe8f4',INK,1.2,1);
    }else if(type===3){
      path('M-17 -54Q-32 -45 -24 -26Q-14 -14 10 -21Q26 -25 19 -44L14 -54Z',cloth,INK,2.6);
      path('M-26 -34Q-17 -36 -11 -32L-8 -35L-3 -31L10 -33L17 -29Q13 -16 -10 -17Q-27 -18 -26 -34Z',skin,INK,2);
      flat('M-23 -25Q-6 -17 15 -29Q12 -19 -7 -18Q-22 -20 -23 -25Z',shadow);
      line('M-17 -28Q-16 -24 -13 -27',deep,2);
      line('M-22 -39L-13 -38M-18 -44L-13 -42',shade,2.5);
    }else if(type===8){
      path('M-15 -55Q-33 -44 -26 -25Q-15 -11 11 -17Q28 -23 20 -45L13 -55Z',skin,INK,2.8);
      flat('M-24 -27Q-7 -15 18 -30Q14 -18 -6 -16Q-21 -18 -24 -27Z',shadow);
      path('M-15 -55L-19 -47L-6 -42L6 -48L18 -42L13 -56Z',cloth,INK,2.2);
      const swell=1+.1*Math.sin(t*2);
      for(const [px,py,r] of [[-15,-33,5],[-3,-26,6],[9,-34,5.4],[1,-38,3.4],[14,-25,3.4]]){dot(px,py,r*swell,'#ff9b3d',INK,1.8);dot(px-r*.3,py-r*.3,r*.34,'#fff3b0')}
    }else if(type===11){
      path('M-16 -57Q-29 -46 -23 -25Q-14 -15 10 -20Q26 -25 19 -46L13 -57Z',cloth,INK,2.8);
      path('M-20 -40L8 -41L10 -19Q-9 -13 -20 -21Z','#e9eef2',INK,2.2);line('M-19 -40L-8 -57M7 -41L3 -58','#c9d2da',2.4);
      flat('M-14 -34L-8 -37L-4 -31L2 -35L4 -25L-3 -21L-7 -26L-12 -22Z','#d9434d');dot(-15,-26,1.6,'#d9434d');
      for(const yy of [-50,-44])dot(13,yy,1.8,INK)
    }else if(type===12){
      path('M-15 -56Q-30 -44 -25 -24Q-13 -13 12 -18Q28 -24 20 -45L13 -57Z',cloth,INK,2.8);
      for(const [px,py] of [[-16,-40],[-4,-47],[8,-40],[-10,-27],[4,-28],[15,-30]]){dot(px,py,3.2,'#ffe27a');dot(px,py,1.3,'#ff5b55')}
      for(let i=0;i<4;i++){const wig=Math.sin(t*2+i*1.9)*1.5;local(-18+i*11,-57+wig,1,.5*Math.sin(t+i),()=>{rect(-3,-7,6,12,'#fff3cf',INK,1.8,3);dot(-.8,-4,.8,INK)})}
    }else if(type===13){
      const on=z.armour>0;
      path('M-17 -57Q-28 -46 -22 -26L-14 -20L12 -20L22 -28L20 -46L13 -57Z',on?'#8ea0b3':'#6b5a55',INK,2.8);
      if(on){
        flat('M-20 -44L-14 -54L2 -55L-8 -44L-14 -28L-20 -29Z','#cbd8e2');line('M-18 -38H18M-17 -29H17',INK,2);
        for(const px of [-14,-4,6,15])for(const yy of [-49,-33,-24])dot(px,yy,1.5,'#e8f0f4',INK,.9)
      }else{line('M-15 -44L-6 -38L-10 -30M8 -48L12 -38L6 -30',shadow,2.4);path('M-19 -34L-8 -36L-10 -24L-18 -26Z','#8ea0b3',INK,2)}
    }else if(type===14){
      line('M-10 -40L-14 -8M2 -36L4 -10M13 -40L18 -12',shade,2.6);
      rect(-17,-37,35,6,'#c9a24a',INK,2,1);dot(-6,-34,4,'#59efff',INK,1.8)
    }else if(type===10){
      line('M-9 -44L-11 -18M2 -40L3 -18M11 -44L15 -18',shade,2.4);
    }else if(wide){
      path('M-19 -39Q-12 -45 6 -38L9 -29L12 -25Q3 -19 -15 -24Z',skin,INK,2);
      line('M-10 -30H-6',deep,2);
    }else if(type===7){
      flat('M-14 -52L-9 -34L-1 -50Z','#dff27a');
      flat('M-16 -38L-10 -42L-8 -30L-4 -36L-2 -25L-8 -23L-16 -29Z','#a7ee2c')
    }else{
      flat('M-13 -53L-7 -32L0 -49Z','#f9e6b8');
      path('M-13 -48L-8 -47L-11 -34L-15 -31L-16 -35Z','#e94338',INK,1.6);
      line('M-1 -38L2 -28',shade,2)
    }
    c.restore();
    const ax=wide?16:10,aa=(fast?.43:type===14?.1:-.19)-(z.windup>0?-1.1:swing),as=big?1.2:1;
    const hand=()=>{if(boss)local(ax,-43,as,aa,()=>bossGear(z,true));claw(ax,-43,aa,skin,shadow,cloth,false,as)};
    if(!(boss&&(z.windup>0||type===14)))hand();
    c.save();c.translate(-8,-78+b*.34);c.rotate(.055*Math.sin(t)-.057+(type===10&&z.swing>0?.12*Math.sin(z.swing*30):0));
    if(type===7&&z.parked&&z.special<.35)c.scale(1.08,1.08);
    zombieHead(z);c.restore();
    if(boss&&(z.windup>0||type===14))hand();
    if(z.shield>0){
      // Riot shield, cracking as it takes hits
      const f=z.shield/z.shieldMax;
      path('M-42 -68Q-33 -73 -25 -68L-23 -4Q-32 2 -41 -4Z','#5f7fb4d9',INK,3.6);flat('M-39 -64L-33 -67L-32 -3L-38 -5Z','#cfe3ff88');
      rect(-40,-60,14,13,'#dff3ffb0',INK,2,2);rect(-40,-34,15,8,'#f4f7fb',INK,1.6,1);
      if(f<.7)line('M-36 -45L-31 -38L-35 -30',INK,1.8);if(f<.35)line('M-28 -24L-34 -17L-29 -9M-31 -38L-26 -43',INK,2)
    }
  });
}
// A fixed muzzle height lets the same weapon drawings work on the player and in the shop.
function drawGun(id,finish){
  let metal='#465573',light='#98acc3',dark='#293649',wood='#c2703d';
  const palette=finish?.palette;
  if(palette?.length)[metal,light,dark,wood]=palette;
  const box=(x,y,w,h,f,r=1)=>rect(x,y,w,h,f,INK,2.5,r);
  if(id<2||id===2){
    let l=[32,44,38][id];
    path('M-9 0H6L3 18H-11Z',dark,INK,3);
    rect(-9,3,8,10,'#596578',null,1,1);
    box(4,-1,13,11,dark,4);rect(6,1,8,6,'#7d99a2',null,1,2);
    if(id===1){
      box(-24,-5,19,7,metal);box(-31,-6,9,19,dark);
      box(17,2,9,20,metal);box(34,-4,11,8,metal);box(-4,-14,12,7,metal)
    }
    box(l-6,-10,4,6,dark);box(-8,-10,5,5,dark);
    box(-12,-7,l+10,12,id===2&&!palette?.length?'#a4b5cc':metal,2.5);
    rect(-9,-5,l+5,3,id===2&&!palette?.length?'#e9faff':light,null,1,1);
    rect(4,-4,8,4,dark);
    for(let i=-8;i<1;i+=3)seg(i,-3,i-1,2,INK,1.3);
    box(l-3,-5,4,8,dark);
    if(id===2)line('M14 2L31 2','#f7bc4a',2);
    return
  }
  const long=id===3||id===6,mini=id===8,ak=id===4;
  let l=[0,0,0,65,58,62,74,68,72][id],trim=ak||id===3?wood:id===6&&!palette?.length?'#899759':metal;
  path('M-38 -5H-6L-2 4L-26 6L-39 14Z',trim,INK,3);
  box(-42,-6,6,21,dark);
  if(!long&&!mini){
    if(id===7){box(7,1,21,21,'#697659');rect(9,5,17,3,'#adac75')}
    else path('M6 2H18L24 20L12 23Z',metal);
  }
  path('M-9 1H3L-2 17H-14Z',dark);
  box(10,-3,l-10,7,dark);
  box(l-8,-5,10,10,metal);
  box(-14,-7,36,14,metal);rect(-12,-5,30,3,light);
  box(16,-6,(mini?l-19:l-31),12,trim);rect(18,-4,l-35,2,'#ffffff66');
  for(let i=20;i<l-19;i+=5)rect(i,0,2,4,dark);
  if(long){
    box(-5,-14,15,7,dark);box(-15,-19,34,8,metal);box(-18,-20,7,11,dark);box(15,-22,9,14,metal);rect(21,-19,2,7,'#64e2f2');
  }else if(mini){
    box(-10,-20,23,9,dark,3);box(-12,-9,31,19,metal);box(-7,6,22,18,dark,6);
    for(let i=-1;i<=1;i++)box(17,i*8-4,l-17,8,i<1?metal:dark);
    for(let i of [19,44,65])box(i,-14,7,28,metal);rect(19,-12,5,22,'#ffb522')
  }else if(!ak){
    box(-5,-16,13,9,metal);rect(0,-14,5,4,'#77dbdb');box(l-18,-11,4,9,dark)
  }
}
function fittedGun(gun){
  const id=gun.id,has=key=>gun.mods.includes(key),tip=gun.length-19;
  const smg=id===1,pistol=id===0||id===2,heavy=id>6;
  const magX=pistol?-5:smg?22:id===8?4:14;
  const trim=has('fmj')?'#ffc344':'#778faa';
  if(has('dual')){
    local(magX-6,pistol?12:16,1,.10,()=>{
      rect(-7,-8,12,17,'#43526a',INK,2.5,2);
      rect(-6,-2,10,5,'#ceb377',INK,1,1);
      rect(-6,5,11,3,trim,INK,1,1);
    })
  }
  const finish=finishes.find(f=>f.key===gun.paint);
  drawGun(id,finish);
  if(finish?.palette.length)paintDetail(gun,finish);
  if(has('extended')){
    rect(magX-7,pistol?13:16,15,10,'#384461',INK,2.4,2);
    rect(magX-7,pistol?19:22,15,4,trim,INK,1.5,1);
  }
  if(has('fmj'))line('M-8 -3L1 -3','#ffcb4e',3);
  if(has('laser')){
    const x=tip-(pistol?8:12),y=heavy&&id===8?15:8;
    rect(x-9,y-4,15,8,'#293147',INK,2,2);rect(x-6,y-2,8,2,'#bd5961');
    dot(x+5,y,3.5,'#ff4e3d',INK,1.6);dot(x+5,y,1.7,'#ffd7ab')
  }
  if(has('scope')){
    local(pistol?6:0,id===8?-22:id===3||id===6?-16:-14,pistol?.79:1,0,()=>{
      rect(-6,1,14,7,'#293549',INK,2,1);rect(-16,-5,31,10,'#50647d',INK,2.6,2);
      rect(-19,-7,8,14,'#425275',INK,2.5,2);rect(9,-8,12,16,'#394c64',INK,2.5,2);
      rect(-5,-9,8,5,'#a8c1ce',INK,2,1);
      rect(-9,-3,17,2,'#bad1e0');rect(11,-6,3,12,'#ffbd43');
      oval(20,0,3.8,7,'#52e5ff',INK,2);oval(19,-2,1.2,2.5,'#e7ffff');
    });
  }
  if(has('brake'))rect(tip-9,-6,12,12,'#b37436',INK,2,2);
  if(has('cooling'))for(let x=29;x<43;x+=6)rect(x,-12,4,24,'#55b8ce',INK,1,1);
  if(has('bipod'))line('M37 6L34 17L44 17L40 7','#141d2c',4);
  if(has('stock'))rect(-37,-7,8,25,'#9d704b',INK,2.5,2);
  if(has('bolt')){seg(1,0,-7,6,INK,3);dot(-7,6,3.5,'#ffa740',INK,2)}
  if(has('trigger'))rect(2,2,4,7,'#ffc44b',INK,1,2)
}
function gunArt(canvas,gun){
  let prev=c;
  c=setup(canvas,160,66,3);
  const id=gun.id,pistol=id===0||id===2;
  const scale=gun.pair?1.02:pistol?(gun.mods.length?1.32:2):id===1?1.35:1.1;
  if(gun.pair)local(87,22,scale,-.09,()=>fittedGun(gun));
  local(gun.pair?40:pistol?61:id===1?73:64,gun.pair?39:pistol&&!gun.mods.length?25:33,scale,-.10,()=>fittedGun(gun));c=prev
}
function player(g){
  const o=g.outfit,skin=complexions[o.skin],cloth=clothes[o.top]||skin;
  let p=g.player,a=g.angle(),s=g.scale,t=p.step;
  let face=Math.cos(a)>=0?1:-1,aim=Math.atan2(Math.sin(a),Math.abs(Math.cos(a))),kick=g.kick/.115;
  let bob=p.walk*Math.sin(2*t)*2.4+Math.sin(g.time*3.5)*.9;
  let load=g.reload?Math.sin(PI*g.reload/g.gun.reload):0;
  local(p.x,p.y,s,0,()=>{
    c.scale(face,1);
    survivorLeg(10,-p.walk*Math.sin(t),true,o,skin);
    survivorLeg(-11,p.walk*Math.sin(t),false,o,skin);
    torso(o,cloth,skin,bob);
    if(o.top==='coat')local(-20,-50+bob,.98,-.09,()=>{
      rect(-12,-13,22,36,'#945539',INK,3.5,6);rect(-16,-3,16,21,'#c97b38',INK,3,4);
      rect(-17,-4,17,9,'#f6ab47',INK,2.4,2);rect(-11,2,6,6,'#f9d77a',INK,1.5,1)
    });
    if(o.chest==='scarf'){
      local(-14,-62+bob,1,Math.sin(g.time*4)*.07,()=>{
        path('M5 0Q-4 -1 -17 6L-33 4L-27 12L-34 16Q-13 21 5 7Z','#f35228',INK,3);
        flat('M-29 15Q-18 17 0 4L-13 16Z','#c32d25')
      });
      path('M-16 -58L12 -64L18 -51L6 -43L-15 -51Z','#ff6a2e',INK,3);
      line('M-12 -56L6 -51','#ffbe48',3.6);
    }else neckwear(o.chest,bob);
    // Head
    local(0,-86+bob,1,aim*.22,()=>{
      path('M-26 -6 Q-27 -27 -4 -28Q26 -29 28 -9L27 2L30 9L25 12Q24 26 9 27H-7Q-27 25 -26 -6Z',skin[0],INK,4);
      flat('M-20 -10L-7 -6L-7 14L0 22L20 22Q17 26 6 25H-7L-22 16Z',skin[1]);
      survivorHair(o);
      oval(-15,8,6.8,8.2,skin[0],INK,2.6,-.45);
      line('M-18 8Q-15 4 -12 11',skin[1],2.2);
      expression(o,aim);
      headwear(o,skin);
    });
    if(g.portrait){
      // A relaxed pose leaves the front of the jacket visible in the fitting room.
      local(-13,-52+bob,1,1.85,()=>{
        rect(1,-6,21,13,skin[0],INK,3,5);rect(-5,-9,17,18,cloth[0],INK,3,6);
        line('M-1 4L6 4',cloth[2],2.3);armwear(o.arms,1.85)
      });
      return
    }
    // The same shoulder offsets are used by the renderer and the projectiles.
    c.translate(0,-53);c.rotate(aim);
    for(let hand=0;hand<(g.gun.pair?2:1);hand++){
      const barrel=g.barrel(hand),far=g.gun.pair&&hand===0;
      const recoil=hand===g.lastHand?kick:0;
      const extra=far?9:0,turn=(barrel.angle-a)*face;
      local(0,barrel.side,1,turn+.48*load,()=>{
        c.translate(-4*recoil,0);
        if(!g.gun.pair)oval(g.gun.id<=2?22:32,7,8,8,skin[1],INK,2.8);
        if(far)seg(-7,4,9,5,INK,15);
        c.translate(extra,0);
        path('M-9 -5Q-19 -3 -15 9Q-8 18 8 13L10 2Z',far?cloth[1]:cloth[0],INK,3.5);
        line('M-10 0L-5 -1',cloth[2],3);
        local(19,0,1,0,()=>fittedGun(g.gun));
        path('M2 4L14 3Q20 1 21 5L24 6Q26 13 20 16L2 16Z',far?skin[1]:skin[0],INK,3.1);
        flat('M4 11L21 12L20 15H4Z',skin[1]);
        if(!['bare','vest'].includes(o.top))rect(0,2,7,15,cloth[1],INK,2.1,1.6);
        if(!far||o.arms!=='parrot')local(-10,5,1,0,()=>armwear(o.arms,aim+turn+.48*load))
      })
    }
  })
}

'use strict';
const complexions={
  sun:['#ffbd78','#e58246','#ffda99'],porcelain:['#ffe1bc','#db9d86','#fff4cf'],
  honey:['#dc8e52','#aa5034','#ffbb75'],umber:['#a5603b','#72322b','#d7804a'],
  espresso:['#744437','#462029','#ae6b4e'],ghoul:['#9acc57','#5a893e','#dff58b']
};
const hairColors={brown:['#63342a','#a65b34'],black:['#252334','#4f4c6c'],gold:['#e5932b','#ffea61'],silver:['#97a1b3','#f8fbff'],pink:['#d62e79','#ff83c4']};
const clothes={
  coat:['#489ed6','#255685','#86e2fb'],hood:['#984bc8','#5c3193','#e8adff'],
  tee:['#f6e8ca','#b5333d','#fff'],vest:['#778343','#475136','#bbcc72'],
  suit:['#32394c','#191e2f','#78829a']
};
function survivorHair(o){
  if(o.hair==='bald')return;
  const [base,light]=hairColors[o.hair];
  path('M-26 10L-32 14L-31 0L-36 3L-31 -17L-23 -23L-5 -15L-9 -1L-15 -4L-13 12L-18 10L-16 20L-26 17Z',base,INK,3.5);
  flat('M-27 -5L-28 -14L-12 -13L-20 -7L-19 -1Z',light);
  if(o.hair==='gold'){
    path('M-26 -14Q-39 -14 -41 -2Q-41 15 -49 19Q-24 24 -26 -7Z',base,INK,2.9);
    line('M-34 0Q-35 11 -39 15',light,2.8);dot(-32,-7,4,'#f15365',INK,1.8)
  }
  if(o.hair==='silver')path('M-27 -10L-34 8L-31 7L-34 26L-22 18L-17 22L-20 4Z',base,INK,2.6);
  if(o.hat!=='none')return;
  if(o.hair==='pink'){
    path('M-25 -9L-39 -34L-27 -31L-30 -49L-18 -40L-14 -56L-3 -45L6 -55L10 -37L21 -43L20 -26L29 -18L4 -20L0 -14Z',base,INK,3);
    flat('M-28 -27L-19 -23L-21 -34L-11 -25L-12 -42L-6 -32L0 -39L-1 -24L-10 -22Z',light);
    return
  }
  if(o.hair==='black'){
    for(const [x,y] of [[-24,-18],[-15,-25],[-2,-29],[11,-27],[21,-23]]){
      dot(x,y,12,base,INK,2.6);dot(x-2,y-4,4,light)
    }
    return
  }
  path('M-28 -8Q-35 -14 -34 -24L-27 -21L-29 -31L-15 -28Q-12 -41 9 -39L6 -35L23 -37L21 -31Q31 -30 31 -18L18 -21L21 -14L5 -19L-5 -11L-4 -18L-20 -8Z',base,INK,3);
  flat('M-25 -24L-12 -25L-4 -33L1 -34L-2 -30L15 -32L7 -27L19 -24L-2 -25L-15 -18Z',light)
}
function headwear(o,skin){
  switch(o.hat){
    case 'cap':
      // Backwards cap, snap strap and stitched panels
      path('M-28 -14Q-50 -13 -49 -5Q-47 1 -24 -2L-13 -12Z','#ee4223',INK,3.5);
      path('M-32 -11Q-35 -38 -9 -41Q20 -46 28 -21L29 -12Q14 -16 -3 -13L-29 -6Z','#f04a25',INK,4);
      flat('M-30 -13Q-32 -33 -12 -38Q-24 -29 -19 -11Z','#b92629');
      flat('M-16 -32Q-4 -46 15 -33L20 -28Q1 -35 -16 -25Z','#ff8535');
      line('M-13 -14Q-16 -29 -6 -39','#ad2c26',2.1);dot(-7,-41,4,'#ef4a26',INK,2.5);
      path('M4 -15Q5 -29 15 -27Q23 -26 23 -15Z',o.hair==='bald'?skin[1]:hairColors[o.hair][0],INK,2.4);
      rect(1,-18,25,6,'#ff9930',INK,2,2);
      for(let i=6;i<22;i+=5)dot(i,-15,1.1,'#813626');
      line('M-27 -9L-7 -14','#ff852c',2.3);
      break;
    case 'top':
      path('M-24 -17L-31 -55Q0 -64 24 -55L20 -18Z','#31304a',INK,4);
      flat('M-26 -54L-16 -55L-11 -25L-20 -22Z','#575973');
      path('M-25 -29Q-3 -35 22 -30L20 -18H-23Z','#ce3551',INK,2.4);
      rect(5,-30,11,10,'#ffbf32',INK,2,2);rect(8,-27,5,4,INK);
      path('M-40 -10Q-38 -19 -5 -21Q35 -25 39 -18Q42 -9 -11 -9Q-37 -4 -40 -10Z','#4c5065',INK,3.3);
      line('M-32 -13Q-11 -19 15 -18','#8a95a7',2);break;
    case 'helmet':
      local(0,-11,.99,-.04,()=>{c.scale(-1,1);helmet(4)});
      rect(-31,-21,12,19,'#515c3a',INK,2.7,4);star(5,-32,7,'#fff7ac');break;
    case 'duck':
      path('M-31 -9Q-38 -29 -20 -40L-23 -48L-11 -45Q-7 -57 0 -54L-3 -45Q26 -46 31 -23L30 -12L-6 -12Z','#ffda31',INK,4);
      flat('M-30 -18Q-32 -35 -11 -39L-21 -30L-20 -19Z','#fff489');
      oval(21,-29,4,6,INK);dot(22,-31,1.5,'white');
      path('M22 -21Q26 -26 38 -24Q51 -24 45 -19Q44 -13 31 -13L23 -16Z','#ff8c28',INK,3);
      line('M31 -19L44 -20','#ac4922',2);
      path('M-7 -25Q-12 -13 -29 -16L-36 -23Q-26 -20 -22 -25Q-13 -33 -7 -25Z','#ffb827',INK,2.2);
      path('M-33 -14Q-3 -21 31 -15L30 -9Q0 -12 -31 -5Z','#ffe35c',INK,2.8);break;
    case 'cat':
      path('M-32 -5L-37 -48L-17 -36Q-3 -41 9 -37L29 -49L30 -14L13 -15L-9 -11Z','#594974',INK,3.8);
      flat('M-31 -42L-20 -32L-30 -27ZM14 -32L25 -41L24 -28Z','#ff98bd');
      line('M-19 -23L-31 -26M-19 -20L-31 -19M9 -24L21 -29M10 -21L24 -21','#e1cffa',2);
      path('M-9 -24L-3 -25L-6 -21Z','#ffafc7',INK,1.5);
      line('M-13 -19Q-10 -16 -6 -21Q-3 -16 2 -20',INK,1.8);break;
  }
}
function expression(o,aim){
  const sleepy=o.face==='sleep',panic=o.face==='panic',wink=o.face==='wink';
  oval(8,1,8.2,10,'#fff8db',INK,2.5);
  oval(11,2+aim*3.2,panic?2.5:4.5,panic?3:6.6,INK);dot(12,aim*3.2,1.45,'#fff');
  if(!wink){
    oval(23,0,5,8.4,'#fff3d2',INK,2.3);oval(25,1+aim*2.6,panic?1.6:3,panic?2:5.5,INK)
  }else line('M27 -4L20 0L28 2',INK,2.6);
  if(sleepy)path('M0 2Q0 -15 15 -6L16 2ZM18 1Q22 -14 28 -5V1Z',complexions[o.skin][1],INK,2);
  line(o.face==='focus'||o.face==='grit'?'M-1 -9Q5 -9 15 -4M20 -5L27 -11':panic?'M0 -8L11 -13M20 -12L27 -8':'M0 -8Q6 -14 14 -9M20 -9L26 -10',INK,3.8);
  line('M-1 11L3 13M-3 14L1 16',complexions[o.skin][1],1.9);
  if(panic)oval(15,18,5,5.5,'#71283a',INK,2.3);
  else if(o.face==='grit'){
    path('M6 16Q19 12 23 15L22 21H8Z','#fff6cb',INK,2.3);
    line('M12 16V20M18 16V20M7 18H21',INK,1.1)
  }else if(wink||o.face==='smile')path('M6 12Q14 16 23 13Q17 30 6 12Z','#fffce3',INK,2.2);
  else line('M12 17Q17 14 22 16',INK,2.4);
  if(o.eyes!=='none'){
    line('M-15 2L6 -1M12 0H23',INK,o.eyes==='goggles'?6:3);
    switch(o.eyes){
      case 'mono':
        dot(8,0,12,'#79869e',INK,2.5);dot(8,0,8,'#a3163e',INK,2);dot(9,0,5,'#ff372c');dot(10,-1,2.7,'#ffe9b2');break;
      case 'star':
        star(8,0,14,'#ffe02e');star(25,-1,10,'#ffcf39');dot(8,0,4,'#cb2871');dot(25,-1,3,'#cb2871');break;
      case 'specs':
        dot(7,0,10,'#92caff46',INK,2.6);oval(25,-1,7,9,'#92caff44',INK,2.6);line('M1 0L6 -6M21 -2L24 -6','#fff',1.8);break;
      case 'sun':
        path('M-5 -6L33 -7L30 4Q20 13 18 -1H15Q14 13 0 7Z','#1d283d',INK,2.7);
        flat('M1 4L7 -5H11L4 5ZM22 3L26 -5H29L24 3Z','#81a6c5');break;
      case 'goggles':
        for(const [x,w] of [[-5,22],[18,15]]){
          rect(x,-10,w,19,'#37ebda',INK,2.6,7);rect(x+3,-7,w-6,13,'#2b89c8bb','#176584',1.6,5);
          seg(x+5,0,x+10,-6,'#e7ffff',2.1)
        }
    }
  }
  if(o.beard==='tache')path('M15 14Q7 9 3 15L-3 14Q2 25 15 17Q22 23 31 15Q25 17 22 13Q18 11 15 14Z','#502834',INK,2.2);
  if(o.beard==='whiskers'){
    path('M14 14Q6 8 2 15Q-4 20 -8 11Q-8 31 14 19Q34 29 36 11Q31 19 26 15Q21 10 14 14Z','#cadde8',INK,2.5);
    line('M1 18L8 15M20 15L26 18','#fff',2)
  }
  if(o.beard==='goatee')path('M6 22L15 24L22 21L18 32L14 29L10 32Z','#60332b',INK,2.2);
  if(o.beard==='beard'){
    path('M-9 4L1 16L8 13Q22 9 25 16L28 12L26 30L21 27L11 39L7 34L-3 36L-13 15Z','#9a472a',INK,3);
    line('M9 18L20 17',INK,2.5);line('M-5 19L1 28M5 24L11 29','#f08d45',2)
  }
}
function torso(o,cloth,skin,bob){
  const [light,dark,trim]=cloth;
  if(o.top==='hood'){
    oval(-13,-57+bob,15,18,dark,INK,3);line('M-21 -47Q-28 -54 -20 -64',light,4)
  }
  path('M-16 -31L-17 -54L6 -63L18 -57L19 -30L-5 -24Z',light,INK,3.5);
  flat('M-16 -49L-3 -44L15 -40L16 -33H-15Z',dark);
  switch(o.top){
    case 'hood':
      line('M2 -54L2 -45M12 -54L12 -45','#fff5d8',2);line('M-2 -37L2 -41L12 -41L16 -37',trim,2);break;
    case 'vest':
      rect(-5,-55,22,18,dark,INK,2,2);
      for(let x of [-3,5,13])rect(x,-50,6,11,trim,INK,1.4,1);
      rect(0,-56,12,4,'#f5ce41',INK,1);break;
    case 'tee':
      for(let y=-54;y<=-38;y+=8)rect(-8,y,25,4,dark);break;
    case 'bare':
      line('M0 -50Q5 -46 9 -49Q12 -46 16 -50M9 -49V-53',skin[1],2);break;
    case 'suit':
      path('M-4 -58L8 -36L16 -58Z','#f6f5df',INK,1.5);
      path('M-2 -59L-10 -51L-4 -48L-8 -46L6 -36ZM16 -59L21 -51L18 -48L21 -46L10 -36Z','#66708e',INK,1.5);break;
    default:line('M8 -50L9 -38',trim,2);
  }
  path('M-19 -36L17 -38L17 -28L-17 -26Z',o.top==='suit'?INK:'#644439',INK,3);
  rect(6,-36,9,7,'#ffc14c',INK,1.6,1)
}
function neckwear(kind,bob){
  local(6,-55+bob,1,0,()=>{
    if(kind==='tie'){
      path('M-5 -3L6 -3L3 3L6 15L2 21L-3 16L-1 3Z','#ec3456',INK,2);
      line('M-1 3H3',INK,1.5)
    }else if(kind==='bow'){
      path('M1 2L-10 -3L-10 9L1 6L11 10L11 -4Z','#f72656',INK,2.1);
      dot(1,3,4,'#fc6a58',INK,1.6)
    }else if(kind==='ammo'){
      local(-3,10,1,-.61,()=>{
        rect(-18,-5,36,11,'#483733',INK,2.1,2);
        for(let x=-14;x<=15;x+=6){
          rect(x,-7,4,13,'#ffbb3e',INK,1.5,1);rect(x,-4,4,3,'#fff78c')
        }
      })
    }else if(kind==='tags'){
      line('M-10 -4L2 11L10 -4',INK,3);line('M-10 -4L2 11L10 -4','#fff6e2',1.3);
      rect(-2,8,6,9,'#c2dedf',INK,1.6,2);rect(3,10,6,9,'#8ba1bb',INK,1.6,2)
    }
  })
}
function armwear(kind,rotation){
  if(kind==='parrot'){
    local(-6,-2,1,-rotation,()=>{
      path('M-7 -4L-18 10L-7 8L0 4Z','#2cbbd3',INK,2);
      oval(-4,-5,8,11,'#52c253',INK,2.6);
      oval(-9,-4,5,8,'#24a5ca',INK,1.6,.55);
      dot(-1,-15,8,'#aee642',INK,2.4);dot(1,-16,3,'#fff',INK,1.3);dot(2,-16,1.5,INK);
      path('M6 -17Q15 -16 9 -8L5 -11Z','#ffac29',INK,1.8);
      line('M-8 6H-5M-2 6H1','#ffc03d',2.8)
    })
  }else if(kind==='flame'){
    local(-1,0,1,-rotation,()=>{
      glow(-4,-4,27,'#59efffa6');
      path('M6 9Q-16 15 -15 -5L-13 -15L-10 -9Q-11 -19 -4 -27Q-4 -18 2 -16L4 -20Q17 1 6 9Z','#794ee5',INK,2.5);
      flat('M-6 7Q-12 2 -9 -5L-5 -2L-3 -16Q9 -3 5 5Z','#4bf9ff');
      dot(-2,2,4,'#fffce7')
    })
  }

  if(kind==='float'){
    rect(-10,-10,19,22,'#ff8122',INK,2.8,6);rect(-7,-9,6,20,'#ffcc25',null,0,3);
    line('M-6 -6L-6 -1M3 -6L5 -4','#fff3a6',2.5)
  }else if(kind==='armor'){
    path('M-9 8Q-16 -12 3 -13L11 -6L6 5Z','#51627b',INK,3);
    line('M-8 -5L0 -10L5 -7','#adc5c9',2);star(-1,-3,5,'#ffb433')
  }else if(kind==='captain'){
    rect(-4,-8,11,19,'#fae245',INK,2,1);line('M3 -2Q-2 -5 -2 1Q-2 6 3 4',INK,1.9)
  }
}
const pants={jeans:['#485e81','#324667'],shorts:['#f34859','#be3744'],sweats:['#9097ad','#545c6f'],army:['#77864b','#4b583b'],smart:['#34354a','#25263b'],disco:['#f75ed9','#a0309e']};
function survivorLeg(x,phase,back,o,skin){
  const col=pants[o.legs][+back],short=o.legs==='shorts';
  local(x,-26,1,0,()=>{
    c.scale(-1,1);
    const foot=phase*8,lift=-Math.max(0,phase)*4,k=foot*.6-2,h=10+lift;
    for(let i=0;i<2;i++){
      c.beginPath();c.moveTo(0,0);c.lineTo(k,h);c.lineTo(foot,19+lift);paint(null,i?(short?skin[+back]:col):INK,i?10:16)
    }
    if(short){rect(k-7,-3,14,h+4,col,INK,2,2);rect(k-6,h-4,12,2,'#ffd444')}
    if(o.legs==='army'){seg(1,2,k-2,h-4,'#474c30',4);seg(k+3,h+1,k-1,h+4,'#b2bf73',4)}
    if(o.legs==='sweats')seg(2,1,foot+3,18+lift,'#e1e3e5',2.4);
    if(o.legs==='disco')star(k,h,5,'#fff78e',null);
    local(foot,19+lift,1,.08*phase,()=>{
      const shoe=o.shoes;
      if(shoe==='heels'){
        path('M-14 6L-10 3L-4 2L3 -4L7 -3L6 7L3 7L2 1L-4 7H-14Z','#ff3158',INK,2.2);return
      }
      const color={boots:back?'#493a37':'#79513a',wellies:'#f9c22e',smart:'#292633',kicks:'#e53039',skates:'#49d4e4'}[shoe];
      if(shoe==='wellies')rect(-6,-11,13,13,color,INK,2.5,2);
      const y=shoe==='skates'?-4:0;
      local(0,y,1,0,()=>{
        path('M-7 -2Q-15 -2 -14 5L-13 7H7L6 -3L0 -4Z',color,INK,3.2);
        line('M-11 4H5',shoe==='boots'?'#a58060':shoe==='smart'?'#695553':'#fff4bb',2);
        line('M-10 0L-5 -1',shoe==='boots'?'#ce9763':'#fffbdb',1.8);
        if(shoe==='skates')for(const n of [-9,3])dot(n,9.5,3.5,'#ff5684',INK,1.8);
        if(shoe==='kicks')line('M-2 1L3 -1','#fff',2)
      })
    });
    if(o.knees!=='none'){
      const riot=o.knees==='riot',col=o.knees==='neon'?'#79ff5c':riot?'#768495':'#887150';
      rect(k-7,h-6,14,riot?15:11,col,INK,2.5,4);seg(k-3,h-3,k+3,h-3,'#ffefbf',1.7);
      if(riot)seg(k-3,h+2,k+3,h+2,INK,2)
    }
  })
}
function paintDetail(gun,finish){
  const tip=gun.length-19,end=gun.id<3?tip-4:tip-13;
  const [,light,dark,accent]=finish.palette;
  if(finish.key==='diamond'){
    // Cut facets with a few travelling glints
    for(let x=-8,i=0;x<end;x+=8,i++){
      flat('M'+x+' -5L'+(x+4)+' 5L'+(x+8)+' -5Z',i%2?'#ffffffb8':'#d9f6ffa0');
      flat('M'+x+' 5L'+(x+4)+' -5L'+(x+4)+' 5Z',i%2?accent:'#7fcdf0b0')
    }
    const t=game.mode==='fight'&&!overlay?game.time:.45;
    for(let i=0;i<3;i++){
      const turn=t*.9+i*.37,x=4+((i*23+Math.floor(turn)*17)%Math.max(10,end-4)),k=Math.sin((turn%1)*PI)*8;
      if(k>1)local(x,-2,k/8,0,()=>path('M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z','#fff','#5fb6e8',1))
    }
    return
  }
  if(finish.key==='headhunter'){
    // Little skulls along the barrel, with eyes that smoulder
    const glowing=game.mode==='fight'&&!overlay?.6+.4*Math.sin(game.time*5):1;
    for(let x=gun.id<3?1:12;x+10<=end+(gun.id<3?3:0);x+=13){
      path('M'+x+' -5Q'+(x+5)+' -9 '+(x+9)+' -4Q'+(x+10)+' 0 '+(x+7)+' 1L'+(x+7)+' 4L'+(x+2)+' 4L'+(x+2)+' 1Q'+(x-1)+' 0 '+x+' -5Z','#f3ead2','#171b27',1.4);
      c.save();c.globalAlpha*=glowing;dot(x+3,-1.6,1.5,'#ff3b30');dot(x+6.6,-1.6,1.5,'#ff3b30');c.restore()
    }
    seg(end-1,-4,end-1,5,light,2.4);
    return
  }
  if(finish.key==='royal'){
    star(5,-1,5,light,dark);star(end-6,-1,4,light,dark);return
  }
  for(let x=15;x<end;x+=10){
    if(finish.key==='slime'){rect(x,-4,4,9,accent,null,0,2);dot(x+3,-3,2,light)}
    else if(finish.key==='ember')local(x,-1,1,0,()=>flat('M-3 5L-1 -4L1 1L5 -2L3 5Z',light));
    else if(finish.key==='pop'){dot(x,-2,3,accent);dot(x+4,2,1.7,light)}
    else seg(x+3,-4,x-2,3,light,3)
  }
}

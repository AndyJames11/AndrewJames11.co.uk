'use strict';
let c;
const INK='#101926', PI=Math.PI, TAU=2*PI;
function paint(fill,stroke,width){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
const pathCache=new Map();
function path(d,fill,stroke=INK,width=3){
  let a=pathCache.get(d);
  if(!a){a=new Path2D(d);if(pathCache.size<1300)pathCache.set(d,a)}
  if(fill){c.fillStyle=fill;c.fill(a)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(a)}
}
function flat(d,f){path(d,f,null)}
function line(d,s=INK,w=2){path(d,null,s,w)}
function oval(x,y,w,h,f,s=null,t=3,r=0){
  c.beginPath();c.ellipse(x,y,w,h,r,0,TAU);paint(f,s,t)
}
function dot(x,y,r,f,s=null,w=2){oval(x,y,r,r,f,s,w)}
function rect(x,y,w,h,f,s=null,t=2,r=0){
  c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);paint(f,s,t)
}
function seg(x,y,X,Y,col,w=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);paint(null,col,w)
}
function local(x,y,scale,a,fn){
  c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);fn();c.restore()
}
function grad(y,Y,colors){
  const g=c.createLinearGradient(0,y,0,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');
  rect(x-r,y-r,r*2,r*2,g)
}
function seeded(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
function setup(canvas,w,h,dpr){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const cx=canvas.getContext('2d');cx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);cx.lineJoin='round';cx.lineCap='round';return cx
}
function pine(x,y,s,col){
  local(x,y,s,0,()=>flat('M-6 0 L-6 -28 L-42 -19 Q-23 -34 -17 -55 L-32 -50 Q-17 -66 -11 -86 L-22 -80 Q-6 -105 0 -133 Q5 -104 21 -79 L10 -84 Q18 -62 34 -49 L16 -54 Q26 -35 41 -22 L6 -27 L6 0Z',col))
}
function tree(x,y,s,reverse,col){
  local(x,y,s,0,()=>{
    if(reverse)c.scale(-1,1);
    flat('M-28 4 Q-3 -12 -14 -59 L-29 -95 L-68 -111 L-93 -141 L-63 -119 L-34 -112 L-48 -158 L-34 -136 L-18 -170 L-29 -126 L-8 -94 L14 -122 L24 -158 L50 -194 L34 -154 L27 -122 L55 -139 L62 -165 L63 -143 L95 -154 L135 -151 L100 -148 L67 -133 L102 -127 L73 -126 L51 -127 L16 -101 L9 -77 L0 -63 L29 -71 L57 -99 L68 -121 L64 -99 L100 -105 L124 -119 L115 -105 L132 -97 L108 -100 L87 -94 L95 -82 L84 -91 L60 -88 L36 -59 L8 -41 L15 -12 L35 1Z',col)
    flat('M-10 -8 L-3 -29 L-4 -75 L-18 -101 L-10 -75 L-7 -42 L-16 -12Z','#6ca1ae21');
  })
}
function grave(x,y,s,a,style,front=false){
  const dk=front?'#0d212e':'#192d46',sh=front?'#263d51':'#344863',hi=front?'#446277':'#516181';
  local(x,y,s,a,()=>{
    if(style===1){
      path('M-7 0L-7 -39H-21V-52H-7V-69H7V-52H22V-39H7V0Z',sh,dk,4);
      flat('M-6 -68H6L-3 -64V-44L-6 -40ZM-20 -50H-7V-47H-20ZM8 -50H20V-47H8Z',hi)
    }else{
      path('M-22 0L-22 -40Q-22 -61 0 -61Q22 -61 22 -40L22 0Z',sh,dk,4);
      flat('M-20 -8V-43Q-16 -65 10 -57Q-12 -58 -14 -41L-16 -13Z',hi);
      line('M1 -45V-25M-6 -39H8M-10 -17H12M-6 -12H7',dk,3);
      flat('M16 -55L7 -50L13 -48L10 -41L19 -48L13 -50L19 -53Z',dk);
    }
  })
}
function lantern(x,y,s=1){
  local(x,y,s,0,()=>{
    rect(-4,0,8,8,INK);rect(-13,-3,26,6,'#4e4955',INK,3,2);
    path('M-10 -4L-13 -27H13L10 -4Z','#ff9f28',INK,3.5);
    flat('M-6 -6L-9 -24H6L4 -6Z','#ffe277');oval(-2,-12,4,7,'#fffbc2');
    path('M-17 -27L-9 -35H8L17 -27Z','#405268');dot(0,-38,4,'#778496',INK,3);
    line('M-9 -32L-13 -29H-4','#83a0ac',2.5);
    glow(0,-16,64,'#ff9d3288');glow(0,-15,22,'#ffdd5477');
  })
}
function shrub(x,y,s,base,mid,light){
  local(x,y,s,0,()=>{
    flat('M-65 18Q-82 -5 -58 -10Q-61 -34 -38 -29Q-32 -58 -5 -46Q15 -63 29 -36Q56 -41 55 -17Q83 -17 68 15Z',base);
    flat('M-63 -1Q-62 -16 -46 -10Q-55 -32 -32 -25Q-23 -55 -2 -41Q19 -55 25 -29Q47 -37 49 -16Q37 -23 29 -16Q16 -32 5 -16Q-9 -23 -13 -13Q-32 -25 -40 -5Z',mid);
    flat('M-30 -27Q-23 -49 -5 -39Q-19 -38 -22 -30ZM0 -39Q19 -55 24 -31Q12 -43 0 -39M28 -27Q42 -34 47 -20Q38 -28 28 -27Z',light);
    flat('M-15 -8Q-13 -21 -5 -17Q-6 -9 -15 -8M-12 -6Q-3 -13 0 -9Q-1 -3 -12 -6M14 -30Q20 -19 12 -20Z',light);
  })
}
function turf(x,y,s,dark,light){
  local(x,y,s,0,()=>{
    flat('M-12 0L-17 -6L-9 -4L-8 -12L-2 -4L3 -17L5 -5L15 -11L11 -2L18 -3L12 1Z',dark);
    flat('M-8 -3L-9 -11L-4 -4ZM0 -6L3 -16L4 -8ZM8 -6L15 -10L12 -6Z',light)
  })
}
function pebble(x,y,s,shade=false){
  local(x,y,s,0,()=>{
    oval(1,2,10,3,'#0b413c4d');
    path('M-9 0L-5 -6L3 -8L8 -3L8 1L0 3Z',shade?'#39555c':'#739381',shade?'#122f38':'#305c50',1.6);
    flat('M-8 -1L-4 -6L3 -7L5 -4L-3 -2Z',shade?'#638178':'#abc49a')
  })
}
function makeScenery(game,bg,fg,dpr){
  const backup=c,W=game.W,H=game.H,L=game.line,T=game.top,B=game.end,R=game.row;
  let rand=seeded(8133),pick=arr=>arr[Math.floor(rand()*arr.length)];
  c=setup(bg,W,H,dpr);
  rect(0,0,W,T+25,grad(0,T,['#101734','#343777','#7371a4','#a7a4c0']));
  for(let i=0;i<130;i++){
    const x=rand()*W,y=rand()*T*.68;
    dot(x,y,.35+rand()*1.1,'#d0eaff99');
    if(i%15===0){seg(x-3,y,x+3,y,'#d8edffd0',1);seg(x,y-3,x,y+3,'#d8edffb0',1)}
  }
  let mx=W*.69,my=T*.365,mr=T*.272;
  glow(mx,my,mr*3.4,'#aadaff9e');glow(mx,my,mr*1.58,'#c8fcffd0');
  dot(mx,my,mr,'#a9dbea');dot(mx+1,my-2,mr-2,'#e7faff');
  for(const [x,y,r]of [[.46,-.37,.16],[.57,-.07,.09],[-.55,.23,.18],[-.33,.4,.08],[-.53,-.53,.09],[.01,-.71,.08]])dot(mx+x*mr,my+y*mr,r*mr,'#c7e6f0');
  for(let i=0;i<11;i++)local(rand()*W,T*(.18+rand()*.54),rand()+.65,0,()=>flat('M-105 0Q-41 -3 -36 -9Q-28 -14 -9 -12Q11 -31 40 -11Q64 -11 74 -5L137 -1L60 1L104 4L-75 5L-40 2Z','#c2ccf529'));
  for(const [x,y,s,r]of [[-.93,.2,.91,.22],[-1.63,-.26,.7,-.22],[.83,-.48,.58,.1],[1.53,-.8,.84,-.1],[-11,.14,.82,-.1],[-10.2,-.32,.5,.13]]){
    local(mx+x*mr,my+y*mr,s,r,()=>flat('M-20 -8Q-7 -8 -3 -1L-3 -6L0 -2L4 -5L3 0Q10 -7 21 -4Q13 -2 14 3Q8 0 7 5Q1 3 0 9Q-4 3 -9 4Q-9 -1 -14 0Q-13 -5 -20 -8Z','#152039'));
  }
  for(let j=0;j<2;j++){
    const col=j?'#263459':'#434d78';
    for(let x=-20;x<W+80;x+=8+rand()*20)pine(x,T+6,(.22+rand()*.42+.19*Math.cos(x*.02+j*2))*(1-j*.17)*T/155,col);
  }
  // Crooked chapel on the far hill
  local(W*.217,T*.86,T/156,-.04,()=>{
    flat('M-70 12V-17L-45 -27L-40 -64L-50 -64L-15 -90L17 -64L9 -64V-51H23V-83H15L34 -121L53 -83H47V-30L68 -16V12Z','#1b2749');
    line('M34 -117V-134M28 -129H40','#1b2749',3);
    flat('M-28 -43V-60Q-23 -74 -18 -60V-43ZM-11 -43V-60Q-6 -74 -1 -60V-43ZM31 -63V-75Q35 -84 39 -75V-63Z','#f7bb69');
    seg(-32,-53,0,-53,'#1b2749',2)
  });
  for(let x=-10;x<W+80;x+=40+rand()*90)grave(x,T+3,.5+rand()*.74,(rand()-.5)*.68,rand()<.45?1:0);
  for(const [x,s,d]of game.trees||[[.01,1,0],[.117,.58,1],[.329,.95,0],[.56,.72,1],[.81,.88,1],[.993,1.2,1]])tree(W*x,T+2,s*T/154,d,'#131f38');
  for(let x=-20;x<W+70;x+=43+rand()*49)shrub(x,T-3,.5+rand()*.4,'#112736','#163442','#235061');
  // Lawn
  rect(0,T-1,W,H-T+2,grad(T,H,['#38735b','#629c5f','#6da658','#72a653','#599353','#427953']));
  for(let i=0;i<7;i++){
    const y=T+R*i;
    rect(0,y,W,R,i%2?'#143b3712':'#cdd84e07');
    for(let j=0;j<23;j++){
      let x=rand()*W;
      rect(x,y-rand()*3,4+rand()*45,5+rand()*3,i%2?'#294b2f12':'#ccdb5616',null,1,3)
    }
  }
  for(let i=0;i<165;i++){
    let x=rand()*W,y=T+rand()*(H-T),s=.28+rand()*1.34;
    local(x,y,s,0,()=>flat('M-32 4L-21 0L-22 -3L-6 -5L5 -9L18 -8L27 -4L21 -1L43 1L29 6L4 5L-4 9L-17 6Z',i%3?'#17493712':'#cbdb541c'));
  }
  for(let i=0;i<1300;i++){
    let x=rand()*W,y=T+rand()*(H-T);
    rect(x,y,1.5+rand()*6,1.2+rand()*2,pick(['#d5eb6636','#183c3433','#22552a37','#d6e47035']),null,1,2)
  }
  for(let i=0;i<105;i++){
    let x=rand()*W,y=T+rand()*(H-T);
    if(i%7===1){pebble(x,y,.65+rand()*.27);pebble(x+13,y+3,.37)}
    else turf(x,y,.35+rand()*.5,'#28593880','#c3d953a0');
    if(i%9===0){
      for(let j=0;j<3;j++){
        let xx=x+rand()*27,yy=y+rand()*13;
        seg(xx,yy,xx+1,yy-5,'#367043',2.4);
        for(let a=0;a<TAU;a+=PI/2)dot(xx+1+Math.sin(a)*2,yy-5+Math.cos(a)*2,1.8,'#e6e9ae');
        dot(xx+1,yy-5,1.6,'#ffc139')
      }
    }
  }
  for(let j=0;j<2;j++){
    let g=c.createLinearGradient(W*j,0,W*j+(j?-1:1)*W*.22,0);
    g.addColorStop(0,'#09273555');g.addColorStop(1,'#09273500');
    rect(0,T,W,H-T,g);
  }
  rect(0,T-2,W,60,grad(T,T+58,['#132c32bd','#112f351c','#112f3500']));
  // Spear-top iron rail and stone posts
  let posts=6,pitch=W/posts;
  for(let i=0;i<posts;i++){
    const x=i*pitch;
    for(let j=0;j<=12;j++){
      let tx=x+pitch*j/12,ty=T-47-Math.cos(j*PI/6)*9;
      seg(tx,T+1,tx,ty,'#0e1b2c',4.6);
      local(tx,ty,1,0,()=>{flat('M-5 2L0 -10L5 2L0 6Z','#0e1b2c');flat('M-3 1L0 -6V0Z','#506578')})
    }
    for(let h of [9,32]){
      c.beginPath();c.moveTo(x,T-h-12);c.quadraticCurveTo(x+pitch/2,T-h+16,x+pitch,T-h-12);paint(null,'#0a192a',5);
    }
  }
  for(let x=-20;x<W+20;x+=28+rand()*37)shrub(x,T+6,rand()*.28+.4,'#112e32','#194036','#285845');
  for(let i=0;i<=posts;i++){
    local(i*pitch,T,1,0,()=>{
      rect(-15,-53,30,56,'#46556a',INK,3,2);
      rect(3,-52,10,51,'#2b3c54');
      for(let k=-34;k<0;k+=16)seg(-14,k,14,k,'#172b40',2);
      rect(-19,-59,38,10,'#60717f',INK,3,2);rect(-17,-57,31,2.5,'#93a19c');
      if(i%2===1)lantern(0,-65,.83);
    });
  }
  for(let x=0;x<W+20;x+=5+rand()*27)turf(x,T+rand()*10,.7+rand()*.67,'#204938','#49763d');
  for(let x=0;x<W;x+=28+rand()*60)pebble(x,T+10+rand()*4,.54+rand()*.75,true);
  for(let i=1;i<posts;i+=2)glow(i*pitch,T-56,103,'#ffac391d');
  // Trampled earth beneath the line
  for(let i=0;i<7;i++){
    const y=T+(i+.5)*R;
    oval(L+1,y,43,R*.78,'#59432d49');
    for(let j=0;j<16;j++){
      const dx=(rand()>.5?1:-1)*(27+rand()*21);
      oval(L+dx,y+(rand()-.5)*R,rand()*6+2,rand()*2+1,'#5d51397a')
    }
  }
  c=setup(fg,W,205,dpr);c.translate(0,205-H);
  rect(0,B-12,W,H-B+12,grad(B-12,H,['#0d282f00','#112c3299','#0b182ad9']));
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(W,0);c.scale(-1,1)}
    for(let j=0;j<31;j++)turf(rand()*W/2,H-14-rand()*60,.65+rand()*.7,'#184138','#416b3f');
    for(let j=0;j<8;j++)pebble(rand()*W/2,H-27-rand()*29,1+rand(),true);
    grave(40,H-53,1.45,i?-.24:.21,i);
    grave(W*.29,H-13,1.25,i?.19:-.22,1-i);
    for(let x=-21;x<W/2+60;x+=48+rand()*47){
      let scale=.68+rand()*.63+.78*Math.pow(1-2*x/W,6);
      shrub(x,H-23,scale,'#081c2a','#133836','#296050')
    }
    for(let x=-25;x<W/2+80;x+=47+rand()*45)shrub(x,H+18,.8+rand()*.72,'#081929','#0b252c','#153938');
    for(let j=0;j<19;j++)turf(rand()*W/2,H-rand()*29,1+rand()*1.77,'#071926','#173233');
    c.restore();
  }
  c=backup
}

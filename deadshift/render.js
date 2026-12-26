'use strict';
function bag(x,y,a,s,variant,hurt){
  local(x,y,s,a,()=>{
    const main=['#dcaa61','#c99050','#e9ba6a'][variant],deep='#94532f',edge='#382328';
    path('M-23 -6Q-28 -14 -18 -10Q-11 -15 6 -13L19 -11Q27 -15 22 -6Q27 -1 22 7Q25 15 17 11Q0 17 -19 11Q-29 14 -23 6Q-27 1 -23 -6Z',main,edge,3.1);
    flat('M-22 4Q-14 9 2 6Q15 6 22 1L19 6L21 10L17 9Q3 14 -18 10L-23 11L-20 6Z',deep);
    flat('M-22 -6L-17 -8Q-4 -14 17 -9L20 -6Q1 -9 -14 -4L-18 -2Z','#ffda87');
    line('M-22 -9L-16 -5M-19 8L-16 5M21 -8L17 -5M19 8L14 4',deep,1.6);
    line('M-13 3L-10 4M-6 4L-3 4M2 4L5 4M9 3L11 2','#935436',1.3);
    if(hurt){path('M-10 -6L-5 -1L0 -3L2 4L-1 8L-5 2L-8 3Z','#744329',edge,1.2)}
  })
}
const wallCache=[];
function barricade(g,i){
  const hp=g.wall[i],R=g.row,L=g.line,F=hp/g.wallMax,Y=g.top+R*i;
  const key=[g.tier,hp,g.wallMax,g.H,g.W].join('-');
  if(wallCache[i]?.key!==key){
    const layer=document.createElement('canvas'),prev=c;
    c=setup(layer,116,R*1.65,Math.min(2,prev.getTransform().a*1.4));
    c.translate(58-L,R*.38-Y);sandbags(g,i);c=prev;
    wallCache[i]={key,layer};
  }
  c.drawImage(wallCache[i].layer,L-58-g.dent[i]*19,Y-R*.38,116,R*1.65);
  if(hp&&(F<1||g.mode==='fight'&&Math.abs(g.aim.x-L)<46)){
    const color=F>.6?'#a8eb46':F>.27?'#ffbb38':'#ff5640';
    rect(L-47,Y+R*.15,10,R*.7,INK,null,0,5);
    rect(L-44.5,Y+R*(.15+.7*(1-F))+2.5,5,Math.max(1,R*.7*F-5),color,null,0,3);
  }
}
function sandbags(g,i){
  const hp=g.wall[i],R=g.row,L=g.line,F=hp/g.wallMax,Y=g.top+R*i,rand=seeded(13+i*20);
  if(!hp){
    local(L,Y+R/2,1,0,()=>{
      for(let j=0;j<12;j++)pebble((rand()-.5)*57,(rand()-.5)*R,.33+rand()*.43,true);
      for(let j=0;j<4;j++)bag((rand()-.5)*54,(rand()>.5?1:-1)*R*.37,rand()-.5,.34,j%3,true);
      line('M-1 -12L-8 -5L-1 2M16 -12L9 -5L16 2','#ffb039',5);
    });return;
  }
  c.save();c.translate(L,Y+R*.46);c.scale(1,R/80);
  rect(-33,-37,73,85,'#33242b73',null,0,13);
  for(let n=0;n<3;n++){
    let y=-24+n*26;
    bag(-15+rand()*3,y+5,1.53+rand()*.2,.85+rand()*.1,(n+i)%3,F<.48);
    bag(13+rand()*3,y,1.54-rand()*.13,.88,(n+i+1)%3,F<.36);
  }
  for(let j=0;j<3;j++){
    if(F<.48&&j===1)continue;
    bag(-2+rand()*4,-31+j*26,rand()*.28-.14,1+rand()*.07,(j+i+1)%3,F<.74&&j!==0);
  }
  for(let side of [-1,1]){
    local(23*side,30,1,side*.06,()=>{
      const steel=g.tier>1;
      rect(-6,-15,12,27,steel?'#527590':'#955631','#36222a',2.5,1.7);
      rect(-5,-14,4,24,steel?'#92c1d2':'#d08643');
      rect(-7,-17,14,7,steel?'#bedbe6':'#ffc86b','#382228',2,2);
      if(g.tier>=1)rect(-7,-5,14,6,'#71899a',INK,1.8,1)
    })
  }
  if(g.tier>0){
    rect(-27,-3,54,9,g.tier>3?'#a8b7bd':'#966039',INK,2.3,2);
    for(let x of [-20,19])dot(x,1,2.8,'#c1d6d6',INK,1.2);
    if(g.tier>2)star(0,1,9,g.tier===5?'#f7942d':'#ffdb53')
  }
  c.restore();

}
function label(str,x,y,size,color='#fff',stroke=INK,weight=5){
  c.font='italic 700 '+size+'px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=weight;
  if(stroke){c.strokeStyle=stroke;c.strokeText(str,x,y+1)}
  c.fillStyle=color;c.fillText(str,x,y)
}
function aimGuide(g){
  const gun=g.gun,laser=gun.mods.includes('laser');
  for(let i=0;i<(gun.pair?2:1);i++){
    const {mx,my,angle}=g.barrel(i);
    const length=gun.guide*g.W/1440;
    local(mx,my,1,angle,()=>{
      c.globalAlpha=g.reload?.23:gun.pair?.84:1;
      const beam=c.createLinearGradient(0,0,length,0);
      beam.addColorStop(0,laser?'#ff403c':'#fff8b8');
      beam.addColorStop(1,laser?'#ff7369':'#ffdf67');
      seg(0,0,length,0,laser?'#5f112eb5':'#43352087',5.2);
      seg(0,0,length,0,beam,2.6);
      dot(length,0,3.8,laser?'#ff4938':'#ffe47e',INK,1.6);
      dot(length,0,1.5,'white');
      if(laser)glow(length,0,10,'#ff403fac');
    });
  }
}
function spreadMarks(g){
  // These two arcs bracket the largest possible deviation at cursor range.
  const b=g.barrel(g.hand),dx=g.aim.x-b.mx,dy=g.aim.y-b.my;
  const distance=dx*Math.cos(b.angle)+dy*Math.sin(b.angle);
  const r=distance*Math.tan(g.spread());
  if(r<21)return;
  local(g.aim.x,g.aim.y,1,b.angle,()=>{
    for(const side of [-1,1]){
      const a=side*PI/2,w=Math.min(.4,12/r);
      c.beginPath();c.arc(0,0,r,a-w,a+w);
      paint(null,'#151929ae',5);paint(null,'#ffe370',2.5)
    }
  })
}
function cross(x,y,r,color){
  for(let j=0;j<2;j++){
    const ink=j?color:INK;
    dot(x,y,r,null,ink,j?2.7:5.6);
    for(let i=0;i<4;i++)local(x,y,1,i*PI/2,()=>seg(r-5,0,r+7,0,ink,j?3:6));
  }
  dot(x,y,2.6,color,INK,1.5)
}
const particles=[],words=[],fallen=[],rings=[];
function ring(x,y,r,col,life=.45,width=9){rings.push({x,y,r,col,life,t:life,width})}
let shake=0,hitmark=0,markColor='',flares=[];
function burst(x,y,n,col,spd=135,kind='chip'){
  for(let i=0;i<n;i++){
    let a=Math.random()*TAU,v=spd*(.24+Math.random());
    particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,a,r:Math.random()*3.5+1.9,t:.2+Math.random()*.32,kind,col:col[i%col.length]})
  }
}
function pop(x,y,str,col,size=28,life=.8){
  words.push({x,y,str,col,size,t:life,life})
}
function flashShot({x,y,a,g}){
  flares.push({x,y,a,t:.065});
  if(g.id>=5)shake=Math.max(shake,g.id===6?3:1);
  particles.push({x:x-Math.cos(a)*g.length*.56,y:y-Math.sin(a)*g.length*.56,a:0,t:.3,kind:'case',vx:-Math.sign(Math.cos(a))*120,vy:-120});
}
// A zombie that dies to a blast still needs its tumble.
function drop(g,z){fallen.push({x:z.x,y:g.foot(z.lane),z:{...z,hp:z.hpMax,flash:0,fade:0,rise:0,windup:0,rally:false},life:.32})}
function hitEffect(g,{x,y,head,helmet:hat,plate,shield,zone,dmg,kill,z}){
  const {hx,hy,s}=g.pose(z);
  if(shield||plate){
    hitmark=.15;markColor='#a8d4ff';burst(x,y,6,['#fff','#cfe3ff','#8fb4e8'],190);
    pop(x,y-26*s,shield?'BLOCKED':'ARMOUR',markColor,20,.4);return
  }
  hitmark=.15;markColor=hat?'#9ddeff':head?'#ffca2a':'white';
  if(hat)particles.push({x:hx,y:hy-16,vx:140,vy:-290,t:.68,kind:'cap',a:0,type:z.type});
  burst(x,y,kill?14:5,hat?['#fff','#99bcff']:head?['#ffe05b','#daff81','#fff']:['#7db745','#b4cf43','#caef83']);
  if(kill){
    drop(g,z);
    if(head)shake=Math.max(shake,1.65)
  }
  if(settings.numbers==='on'&&(!kill||head))pop(hx,hy-49*s,hat?'HELMET!':head?(kill?'HEADSHOT!':String(Math.round(dmg))):String(Math.round(dmg)),markColor,head||hat?26:22,.53);
}
function effects(dt){
  shake=Math.max(0,shake-dt*24);hitmark=Math.max(0,hitmark-dt);
  for(let i=fallen.length-1;i>=0;i--){
    const f=fallen[i];f.life-=dt;
    if(f.life<0){fallen.splice(i,1);continue}
    const t=1-f.life/.32;
    c.save();c.globalAlpha=1-t*t;c.translate(f.x,f.y);c.rotate(t*1.55);c.scale(1-t*.35,1-t*.35);c.translate(-f.x,-f.y);zombie(game,f.z);c.restore()
  }
  for(let i=rings.length-1;i>=0;i--){
    const o=rings[i];o.t-=dt;if(o.t<0){rings.splice(i,1);continue}
    const p=1-o.t/o.life;c.globalAlpha=1-p*p;dot(o.x,o.y,o.r*(.25+.75*Math.sqrt(p)),null,o.col,o.width*(1-p)+1);c.globalAlpha=1
  }
  for(let i=flares.length-1;i>=0;i--){
    const f=flares[i];f.t-=dt;
    if(f.t<0){flares.splice(i,1);continue}
    local(f.x,f.y,.8+f.t*4,f.a,()=>{
      glow(5,0,63,'#ffda3299');
      flat('M-3 0L6 -16L11 -6L36 -1L15 5L8 16Z','#ff8528');
      flat('M-2 0L6 -9L9 -3L27 -1L10 3L7 10Z','#fffbb8')
    })
  }
  for(let i=particles.length-1;i>=0;i--){
    let p=particles[i];p.t-=dt;
    if(p.t<0){particles.splice(i,1);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*700;p.a+=dt*8;
    local(p.x,p.y,Math.min(1,p.t*6),p.a,()=>{
      if(p.kind==='cap')helmet(p.type);
      else if(p.kind==='case')rect(-5,-2,10,4,'#ffd95f','#873900',1,1);
      else rect(-p.r/2,-p.r/2,p.r*1.45,p.r,p.col,INK,.8,1)
    })
  }
  for(let i=words.length-1;i>=0;i--){
    let o=words[i];o.t-=dt;
    if(o.t<0){words.splice(i,1);continue}
    let t=1-o.t/o.life;
    local(clamp(o.x,58,game.W-58),o.y-t*48,1+.17*Math.sin(Math.min(1,t*5)*PI),-.085,()=>{
      c.globalAlpha=Math.min(1,o.t*4);label(o.str,0,0,o.size,o.col)
    })
  }
}
function bossBar(g){
  const list=g.enemies.filter(z=>z.k.boss&&z.hp>0);
  list.forEach((z,i)=>{
    const w=Math.min(520,g.W*.36),x=g.W/2-w/2,y=g.top+16+i*46;
    rect(x-5,y-5,w+10,26,INK,null,0,9);rect(x,y,w,16,'#4a1f2c',null,0,5);
    rect(x,y,Math.max(0,w*z.hp/z.hpMax),16,'#ff5545',null,0,5);rect(x+3,y+2,Math.max(0,w*z.hp/z.hpMax-6),4,'#ffa08c',null,0,2);
    if(z.armour>0)rect(x,y,w*z.armour/z.armourMax,16,'#a9c3dc',null,0,5);
    label(z.k.name.toUpperCase(),g.W/2,y+8,25,'#fff7da',INK,6)
  })
}
function drawScene(g,dt){
  const W=g.W,H=g.H;c=screenCtx;
  const jolt=shake*({full:1,low:.4,off:0})[settings.shake];
  c.save();if(jolt)c.translate((Math.random()*2-1)*jolt,(Math.random()*2-1)*jolt);
  c.drawImage(background,0,0,W,H);
  const p=g.player,S=g.scale;
  for(let i=0;i<26;i++){
    let x=((i*331)%W)+Math.cos(g.time*.5+i)*19,y=(i%2?g.end:g.top)+Math.sin(i*25+g.time*.65)*23;
    c.globalAlpha=.5+.45*Math.sin(i*43+g.time*1.8);
    dot(x,y,2,'#eefa82');glow(x,y,8,'#dcff5080')
  }
  c.globalAlpha=1;
  for(let i=0;i<LANES;i++)barricade(g,i);
  const actors=[...g.enemies,p].sort((a,b)=>(a===p?p.y:g.foot(a.lane))-(b===p?p.y:g.foot(b.lane)));
  oval(p.x,p.y,44*S,13*S,'#09292b80','#96fffa',3);
  oval(p.x,p.y,41*S,10*S,null,'#27ccca',2.2);
  for(let z of actors)if(z!==p&&z.x<W+90){
    const s=z.k.size*S;oval(z.x+2,g.foot(z.lane),34*s,9*s,'#0d2d3091');
    if(z.x<g.line){
      const y=g.foot(z.lane);
      rect(0,y-g.row*.86,12,g.row,'#ff433dc3');glow(0,y-g.row*.42,130,'#fa482d99');
    }
  }
  if(g.mode==='fight'||g.mode==='ready')aimGuide(g);
  for(let z of actors){
    if(z===p)player(g);
    else if(z.x<W+90)zombie(g,z)
  }
  if(g.mode==='ready'){
    local(p.x,p.y-(['top','duck','cat'].includes(g.outfit?.hat)||g.outfit?.hair==='pink'?174:154)*S+Math.sin(g.time*3)*3,S,0,()=>{
      label('YOU',0,-5,23,'#a3ffff',INK,4.5);
      path('M-9 11L9 11L0 21Z','#7efffb',INK,2.6)
    })
  }
  if(g.reload&&g.mode==='fight'){
    rect(p.x-36,p.y+17*S,72,11,INK,null,0,5);
    rect(p.x-33,p.y+17*S+3,66*(1-g.reload/g.gun.reload),5,'#ffd158',null,0,3)
  }
  for(const b of g.bullets){
    let length=clamp(b.life*b.speed,7,Math.min(69,b.speed*.026));
    local(b.x,b.y,1,Math.atan2(b.dy,b.dx),()=>{
      let trail=c.createLinearGradient(-length,0,0,0);trail.addColorStop(0,'#ffc72a00');trail.addColorStop(1,b.color);
      const r=b.id===6?4.5:b.id===1?2.7:3.7;
      seg(-length,0,0,0,trail,r*2);seg(-length*.72,0,0,0,'#fffaaf',r);oval(-2,0,6,r,'#fffee2',b.color,1.3)
    })
  }
  for(const b of g.globs){
    const S2=S*(1+.12*Math.sin(b.t*30));
    oval(b.x,g.foot(b.lane),15*S,4*S,'#0d2d3066');glow(b.x,b.y,34*S,'#c9ff4a88');
    dot(b.x+12*S,b.y-4*S,5*S,'#8fd42a',INK,2);dot(b.x,b.y,11*S2,'#b9ef36',INK,3);dot(b.x-3*S,b.y-4*S,3.4*S,'#f5ffb8')
  }
  effects(dt);
  c.drawImage(foreground,0,H-205,W,205);
  bossBar(g);
  c.restore();
  if(!overlay&&(g.mode==='ready'||g.mode==='fight')&&(!touch||g.mode==='ready'||rightPointer!==null)&&!overButton){
    let {x,y}=g.aim;
    spreadMarks(g);
    cross(x,y,15*({small:.72,medium:1,large:1.4})[settings.cross]+Math.min(11,g.bloom*1.8+g.player.walk*g.gun.moving),hitmark>0?markColor:crossColours[settings.colour]);
    if(hitmark>0)for(let i=0;i<4;i++)local(x,y,1,i*PI/2+PI/4,()=>seg(6,0,12,0,markColor,3.6))
  }
}

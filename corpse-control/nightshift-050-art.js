// Night Shift 0.05: the look of each recruit and the things they leave in the yard.
// Everything is drawn with the shared art kit. This file adds clothes the main game does not have.
'use strict';

// ---------- New clothes: [light, shade, trim] ----------
Object.assign(clothes, {
  pip: ['#28b7a1','#147877','#f4f8ff'],sid:['#793650','#50243a','#fed773'],
  alf: ['#d8413a', '#9b2430', '#ff8d7a'],
  dot: ['#fff6e6', '#d9c7ab', '#ffffff'],
  kit: ['#f7c531', '#c98a17', '#ffe98a'],
  mo: ['#4f79ad', '#33517b', '#8db4e2'],
  nell: ['#2b2a3c', '#191826', '#5d5b7d'],
  bea: ['#f7f4ea', '#cfc8b2', '#ffffff']
});
Object.assign(pants, {
  pip:['#263357','#182238'],sid:['#362b44','#211a32'],
  alf: ['#2f3f63', '#202c48'],
  dot: ['#58c9ae', '#2f9079'],
  kit: ['#f7c531', '#c98a17'],
  mo: ['#4f79ad', '#33517b'],
  nell: ['#25243a', '#181726'],
  bea: ['#f7f4ea', '#cfc8b2']
});

const recruitHat = {
  pip() {
    path('M-26 -11Q-46 -35 -23 -38Q-16 -56 1 -44Q21 -54 26 -36Q44 -30 24 -12Z','#fffdf4',INK,4);
    path('M-25 -20Q0 -14 25 -20L26 -10H-25Z','#51d5bd',INK,3);
    line('M-12 -32L-9 -21M10 -34L8 -20', '#b7bdcf',3);
  },
  sid() {
    path('M-26 -14L-21 -41L-2 -37L18 -41L26 -13Z','#462f49',INK,4);
    rect(-26,-23,51,10,'#ffb348',INK,2,2);
    oval(0,-12,38,6,'#854061',INK,3);
  },
  // A postman's peaked cap with a horn badge
  alf() {
    path('M-28 -11Q-31 -38 0 -39Q29 -39 29 -13Z', '#2f3f63', INK, 4);
    flat('M-23 -14Q-24 -33 -4 -35Q-15 -28 -14 -14Z', '#4a6193');
    path('M-28 -18Q0 -10 30 -18L30 -9Q0 -3 -28 -9Z', '#d8413a', INK, 3);
    path('M8 -11Q34 -14 43 -4Q30 -3 12 -4Z', '#1c2743', INK, 3.2);
    dot(8, -25, 7, '#ffd257', INK, 2.4);
    path('M4 -25Q8 -30 12 -26M5 -23H11', null, '#8a5a12', 2);
  },
  // A tall paper ice cream cap in stripes
  dot() {
    path('M-24 -18L-20 -43Q2 -51 25 -42L28 -19Q2 -11 -24 -18Z', '#fff6e6', INK, 4);
    for (const x of [-15, -2, 11]) flat(`M${x} -45L${x + 7} -46L${x + 8} -16L${x - 1} -16Z`, '#ff8fb4');
    path('M-26 -21Q2 -13 30 -22L30 -13Q2 -5 -26 -12Z', '#58c9ae', INK, 3);
    dot(2, -48, 6, '#ff4d6d', INK, 2.6);
    line('M2 -53Q5 -59 10 -59', INK, 2.4);
  },
  // Welding goggles pushed up on frazzled hair
  kit() {
    path('M-27 -18Q0 -30 29 -19L29 -11Q0 -21 -27 -10Z', '#4b3a2c', INK, 3);
    for (const x of [5, 22]) {
      dot(x, -20, 10, '#98acc3', INK, 3.4);
      dot(x, -20, 5.8, '#37ebda', INK, 2);
      line(`M${x - 3} -22L${x} -24`, '#e6fffb', 2);
    }
  },
  // A flat cap, worn backwards
  mo() {
    path('M-29 -8Q-32 -36 0 -37Q30 -36 29 -14Q0 -6 -29 -8Z', '#33517b', INK, 4);
    flat('M-22 -13Q-22 -30 -3 -32Q-13 -25 -13 -12Z', '#5d86bd');
    path('M-24 -15Q-44 -16 -45 -6Q-34 -4 -24 -7Z', '#263c5e', INK, 3.2);
    dot(0, -37, 3.4, '#8db4e2', INK, 2);
  },
  // A headset with a microphone
  nell() {
    path('M-22 -6Q-22 -37 2 -37Q14 -37 20 -30', null, INK, 8);
    path('M-22 -6Q-22 -37 2 -37Q14 -37 20 -30', null, '#6d6b92', 3.6);
    rect(-24, -5, 15, 21, '#3b394f', INK, 3.2, 6);
    rect(-20, -1, 7, 13, '#ff5f7a', null, 0, 3);
    path('M-16 14Q-8 27 14 19', null, INK, 5.4);
    path('M-16 14Q-8 27 14 19', null, '#6d6b92', 2.2);
    dot(16, 18, 4.6, '#232233', INK, 2.4);
  },
  // A wide hat with a golden veil down to the shoulders
  bea() {
    c.save();
    c.globalAlpha *= 0.42;
    path('M-33 -20Q-38 12 -27 33Q2 43 31 32Q40 10 35 -21Z', '#ffcf4d', INK, 3);
    c.restore();
    for (const d of ['M-18 -14Q-21 12 -15 35', 'M0 -13V38', 'M18 -14Q22 12 17 35', 'M-34 4Q2 12 37 3', 'M-31 20Q2 29 35 19'])
      line(d, '#c98a1777', 1.6);
    path('M-33 -20Q-38 12 -27 33Q2 43 31 32Q40 10 35 -21', null, '#d99a24', 3);
    path('M-46 -17Q-24 -29 2 -29Q30 -29 49 -18Q30 -8 2 -8Q-26 -8 -46 -17Z', '#f7f4ea', INK, 4);
    path('M-24 -22Q-24 -45 2 -45Q28 -45 27 -22Q2 -14 -24 -22Z', '#fffdf5', INK, 4);
    path('M-24 -27Q2 -19 27 -27L27 -20Q2 -12 -24 -20Z', '#ffbc33', INK, 2.8);
  }
};
const recruitTop = {
  pip(){rect(-11,-52,24,23,'#fffbdf',INK,2,3);dot(2,-39,5,'#ec6961',INK,2)},
  sid(){path('M-8 -57H12L4 -46L10 -34L3 -28L-2 -34L1 -46Z','#ffcd56',INK,2)},
  alf() {
    line('M8 -52V-32', INK, 2.4);
    for (const y of [-48, -40]) dot(12, y, 2, '#ffd257', INK, 1.3);
    path('M-16 -56L-3 -60L6 -50L-6 -45Z', '#9b2430', INK, 2.4);
  },
  dot() {
    path('M-9 -50L15 -51L17 -30L-10 -27Z', '#58c9ae', INK, 2.8);
    path('M-7 -50Q-9 -58 -3 -61M13 -51Q15 -57 11 -60', null, '#58c9ae', 4);
    path('M-5 -41L11 -42L10 -33L-4 -32Z', '#7fe3cb', INK, 2);
    path('M1 -44L4 -37L7 -44Z', '#e8a75c', INK, 1.8);
    dot(4, -46, 4, '#ff8fb4', INK, 1.8);
  },
  kit() {
    path('M-8 -55L14 -56L16 -31L-10 -28Z', '#f7c531', INK, 2.8);
    path('M-9 -52L-13 -61M14 -53L17 -60', null, '#f7c531', 5);
    for (const [x, y] of [[-7, -51], [13, -52]]) dot(x, y, 2.4, '#98acc3', INK, 1.6);
    path('M5 -50L-1 -41H4L0 -33L10 -43H5L9 -50Z', '#fff7da', INK, 2);
  },
  mo() {
    path('M-8 -55L14 -56L16 -31L-10 -28Z', '#4f79ad', INK, 2.8);
    path('M-9 -52L-13 -61M14 -53L17 -60', null, '#4f79ad', 5);
    rect(-3, -48, 13, 10, '#33517b', INK, 2, 2);
    line('M0 -52V-44M5 -53V-44', '#d5e2ef', 2.6);
    for (const [x, y, r] of [[-6, -36, 3.4], [12, -37, 2.6], [9, -31, 2]]) dot(x, y, r, '#1b2436aa');
  },
  nell() {
    path('M-4 -60L6 -36L17 -58Z', '#fffdf2', INK, 2);
    path('M1 -56L6 -52L11 -56L11 -48L6 -51L1 -48Z', '#ff5f7a', INK, 1.8);
    path('M-4 -61L-13 -52L-6 -48L5 -33ZM16 -60L22 -52L17 -48L9 -33Z', '#3b394f', INK, 2.2);
    for (const y of [-41, -36]) dot(8, y, 1.5, '#ffd257', INK, 1);
  },
  bea() {
    line('M6 -58V-28', '#c98a17', 2.6);
    path('M-12 -39L16 -41L16 -35L-12 -33Z', '#ffbc33', INK, 2.2);
    for (const [x, y] of [[-6, -50], [11, -48]]) {
      oval(x, y, 4.2, 3, '#ffce3a', INK, 1.6);
      line(`M${x} ${y - 3}V${y + 3}`, INK, 1.6);
    }
  }
};
// Worn on the back. (0, 0) is between the feet.
Object.assign(backArt, {
  satchel() {
    path('M-40 -57Q-26 -65 -12 -57L-9 -24Q-26 -16 -44 -24Z', '#8a5a32', INK, 4);
    path('M-42 -57Q-26 -67 -10 -57L-12 -39Q-26 -31 -42 -40Z', '#b57a45', INK, 3.4);
    rect(-31, -44, 9, 10, '#ffd257', INK, 2.4, 2);
    path('M-38 -60L-33 -77L-20 -73L-21 -60Z', '#fff6e6', INK, 2.6);
    path('M-25 -60L-20 -72L-10 -67L-13 -58Z', '#bfe6ff', INK, 2.6);
    dot(-28, -69, 2.6, '#d8413a');
  },
  spanner() {
    local(-22, -52, 1, -0.55, () => {
      rect(-5, -24, 10, 52, '#98acc3', INK, 3.6, 3);
      path('M-13 -26Q-17 -45 -5 -48V-36H5V-48Q17 -45 13 -26Q0 -17 -13 -26Z', '#d5e2ef', INK, 3.6);
      rect(-5, 2, 10, 18, '#d8413a', INK, 2.6, 2);
    });
  },
  cable(t) {
    for (const r of [19, 13, 7]) dot(-27, -46, r, null, INK, 6);
    for (const r of [19, 13, 7]) dot(-27, -46, r, null, r === 13 ? '#ff8a3c' : '#e9582b', 2.8);
    if (Math.sin((t || 0) * 9) > 0.2) path('M-46 -38L-53 -31L-48 -30L-55 -22', null, '#8fe9ff', 3);
  },
  clipboard() {
    local(-24, -44, 1, 0.12, () => {
      rect(-13, -20, 26, 36, '#8a5a32', INK, 3.4, 3);
      rect(-9, -15, 18, 28, '#fffdf2', INK, 2, 1);
      rect(-6, -24, 12, 8, '#d5e2ef', INK, 2.6, 2);
      line('M-5 -8H5M-5 -2H5M-5 4H1', '#8b8aa8', 2);
    });
  },
  cooler() {
    rect(-43, -58, 32, 32, '#58c9ae', INK, 4, 5);
    rect(-46, -65, 38, 11, '#fff6e6', INK, 3.6, 4);
    path('M-33 -46L-27 -33L-21 -46Z', '#e8a75c', INK, 2.4);
    dot(-27, -48, 6, '#ff8fb4', INK, 2.4);
  },
  smoker(t) {
    rect(-40, -56, 26, 31, '#98acc3', INK, 4, 5);
    path('M-40 -56Q-27 -78 -14 -56Z', '#d5e2ef', INK, 3.6);
    rect(-40, -45, 26, 6, '#ffbc33', INK, 2.2);
    for (let i = 0; i < 3; i++) {
      const a = ((t || 0) * 0.5 + i / 3) % 1;
      c.save();
      c.globalAlpha *= 0.55 * (1 - a);
      dot(-27 - a * 12, -74 - a * 26, 4 + a * 7, '#eef3fa');
      c.restore();
    }
  }
});

// The art kit draws the plain body. These add what a recruit wears on top of it.
const plainTorso = torso;
torso = function (o, cloth, skin, bob) {
  plainTorso(o, cloth, skin, bob);
  recruitTop[o.recruit]?.();
};
const plainHat = hatArt;
hatArt = function (o, skin) {
  if (o.recruit) recruitHat[o.recruit]();
  else plainHat(o, skin);
};

const wear = (recruit, more) => ({
  survivor: 'james', skin: 'sun', style: 'own', hair: 'brown', hat: 'cap', eyes: 'none', beard: 'none',
  top: recruit, chest: 'none', arms: 'none', legs: recruit, knees: 'none', shoes: 'boots', back: 'none',
  recruit, dyes: {}, ...more
});
// gun is [number in the main game, finish]
const recruitLook = {
  pip:{gun:[9,'frost'],outfit:wear('pip',{survivor:'lottie',skin:'umber',hair:'silver',style:'ponytail'})},
  sid:{gun:[2,'royal'],outfit:wear('sid',{hair:'black',beard:'whiskers',shoes:'smart'})},
  alf: { gun: [0, 'stock'], outfit: wear('alf', { skin: 'porcelain', hair: 'ginger', beard: 'whiskers', shoes: 'smart', back: 'satchel' }) },
  dot: { gun: [9, 'stock'], outfit: wear('dot', { survivor: 'lottie', skin: 'espresso', hair: 'black', style: 'bunches', shoes: 'white', back: 'cooler' }) },
  kit: { gun: [1, 'frost'], outfit: wear('kit', { survivor: 'lottie', hair: 'gold', style: 'messy', hat: 'none', back: 'cable' }) },
  mo: { gun: [4, 'ember'], outfit: wear('mo', { skin: 'honey', hair: 'black', beard: 'beard', back: 'spanner' }) },
  nell: { gun: [6, 'diamond'], outfit: wear('nell', { survivor: 'lottie', skin: 'umber', hair: 'silver', style: 'bob', hat: 'none', shoes: 'smart', back: 'clipboard' }) },
  bea: { gun: [12, 'royal'], outfit: wear('bea', { survivor: 'lottie', hair: 'pink', style: 'plait', shoes: 'wellies', back: 'smoker' }) }
};
const recruitGuns = {};
function drawRecruit(id, x, y, more = {}) {
  const look = recruitLook[id];
  recruitGuns[id] ||= NS.gun(look.gun[0], { paint: look.gun[1], mods: 'all' });
  NS.survivor(x, y, { gun: recruitGuns[id], outfit: look.outfit, ...more });
}
// The same drawing with every colour turned to one, for someone nobody has found yet
const shapes = new Map();
function silhouette(id, w, h, scale, col = '#0b1020') {
  const key = [id, w, h, scale, col].join();
  if (shapes.has(key)) return shapes.get(key);
  const el = document.createElement('canvas');
  const old = c;
  try {
    c = setup(el, w, h, 2);
    drawRecruit(id, w * 0.42, h - 10, { scale, aim: [w * 3, h * 0.55] });
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = col;
    c.fillRect(0, 0, w, h);
  } finally {
    c = old;
  }
  shapes.set(key, el);
  return el;
}

// ---------- What the searches bring home. (0, 0) is the ground in the middle. ----------
const yardArt = {
  pip(){
    for(const x of [-32,32])dot(x,-6,8,'#7892a4',INK,3);
    rect(-45,-45,90,33,'#3ab59e',INK,4,5);
    rect(-50,-52,100,8,'#ffe7ae',INK,3,3);
    path('M-30 -53Q-28 -91 30 -53Z','#ccdeef',INK,3);dot(0,-72,5,'#ffd467',INK,2);
  },
  sid(){
    rect(-28,-88,56,88,'#543b61',INK,4,4);
    for(const y of [-82,-56,-30]){rect(-23,y,46,23,'#a76775',INK,3,3);rect(-9,y+8,18,6,'#ffe2a1',INK,2,1)}
  },
  // An overstuffed postbox
  alf() {
    oval(0, 2, 32, 8, '#0d1b2c88');
    rect(-21, -78, 42, 80, '#d8413a', INK, 4, 5);
    rect(-17, -74, 9, 70, '#ff7a6a', null, 0, 3);
    path('M-25 -76Q-24 -99 0 -99Q24 -99 25 -76Z', '#d8413a', INK, 4);
    rect(-25, -80, 50, 8, '#9b2430', INK, 3, 2);
    for (const [x, y, a, col] of [[-10, -62, -0.3, '#fffdf2'], [3, -66, 0.12, '#bfe6ff'], [13, -61, 0.42, '#fff0b8']])
      local(x, y, 1, a, () => {
        rect(-10, -9, 20, 14, col, INK, 2.4, 1);
        line('M-9 -8L0 -1L9 -8', INK, 1.8);
      });
    rect(-15, -60, 30, 8, INK, null, 0, 3);
    rect(-12, -42, 24, 18, '#fffdf2', INK, 2.6, 2);
    line('M-8 -36H8M-8 -31H4', '#8b8aa8', 2);
    local(28, -2, 1, 0.2, () => rect(-10, -8, 20, 13, '#fffdf2', INK, 2.4, 1));
  },
  // An ice cream van
  dot(t) {
    oval(0, 3, 96, 12, '#0d1b2c88');
    path('M-90 -8V-84Q-90 -94 -80 -94H50Q62 -94 70 -78L86 -46Q92 -40 92 -30V-8Z', '#fff6e6', INK, 4.6);
    path('M-90 -34H91Q92 -32 92 -30V-8H-90Z', '#ff8fb4', INK, 3.6);
    path('M54 -84Q62 -82 66 -74L78 -48H46V-84Z', '#bfe6ff', INK, 3.4);
    rect(-72, -76, 74, 34, '#33517b', INK, 3.6, 3);
    for (let i = 0; i < 6; i++) path(`M${-78 + i * 14} -82H${-64 + i * 14}V-68Q${-71 + i * 14} -60 ${-78 + i * 14} -68Z`, i % 2 ? '#fffdf5' : '#58c9ae', INK, 2.6);
    rect(-76, -44, 82, 7, '#d5e2ef', INK, 2.8, 2);
    local(-34, -98, 1, Math.sin((t || 0) * 2) * 0.03, () => {
      path('M-13 -18L0 14L13 -18Z', '#e8a75c', INK, 3.6);
      line('M-8 -10L4 4M8 -10L-4 4', '#b06f2c', 2);
      dot(0, -26, 15, '#ffd0e0', INK, 3.6);
      dot(5, -39, 5, '#ff4d6d', INK, 2.6);
    });
    dot(88, -28, 5, '#fff3a8', INK, 2.6);
    for (const x of [-52, 54]) {
      dot(x, -6, 17, '#232c3d', INK, 4);
      dot(x, -6, 8, '#dfe8f4', INK, 2.6);
    }
  },
  // A generator that should not be sparking
  kit(t) {
    oval(0, 2, 44, 9, '#0d1b2c88');
    rect(-36, -46, 72, 46, '#f7c531', INK, 4.4, 6);
    rect(-31, -41, 62, 9, '#ffe98a', null, 0, 3);
    rect(-28, -28, 26, 20, '#33415c', INK, 3, 3);
    for (const y of [-23, -18, -13]) line(`M-24 ${y}H-6`, '#98acc3', 2.2);
    dot(17, -19, 11, '#d5e2ef', INK, 3);
    seg(17, -19, 23, -25, '#d8413a', 3);
    path('M-40 -48Q-40 -62 -28 -62H28Q40 -62 40 -48', null, INK, 8);
    path('M-40 -48Q-40 -62 -28 -62H28Q40 -62 40 -48', null, '#98acc3', 3.6);
    if (Math.sin((t || 0) * 7) > -0.2) {
      glow(38, -44, 26, '#8fe9ff88');
      path('M36 -46L46 -55L45 -47L58 -56', null, '#e6fbff', 4);
    }
  },
  // A hatchback with its bonnet up
  mo() {
    oval(0, 3, 86, 11, '#0d1b2c88');
    path('M-80 -8L-78 -36L-52 -42L-28 -68H16L38 -42L76 -36L80 -8Z', '#5fae8d', INK, 4.6);
    flat('M-73 -33L-48 -39L-25 -64H-12L-34 -36Z', '#8fd6b6');
    path('M-38 -42L-22 -62H-4V-42ZM4 -42V-62H13L28 -42Z', '#bfe6ff', INK, 3.2);
    local(36, -42, 1, -0.9, () => path('M0 -4H42V5H0Z', '#5fae8d', INK, 3.6));
    rect(44, -48, 22, 12, '#58677f', INK, 3, 2);
    path('M50 -50Q48 -60 54 -66M60 -50Q60 -58 66 -62', null, '#eef3fa88', 4);
    rect(-20, -30, 26, 15, '#c97a3a', INK, 2.6, 2);
    dot(-48, -6, 16, '#232c3d', INK, 3.8);
    dot(-48, -6, 8, '#dfe8f4', INK, 2.4);
    rect(38, -14, 20, 15, '#b57a45', INK, 3.2, 2);
    rect(42, -20, 12, 7, '#98acc3', INK, 2.6, 1);
  },
  // A theatre spotlight
  nell(t) {
    oval(0, 2, 34, 8, '#0d1b2c88');
    for (const x of [-24, 24, 2]) {
      seg(0, -52, x, 0, INK, 8);
      seg(0, -52, x, 0, '#6d6b92', 3.6);
    }
    local(0, -66, 1, -0.32 + Math.sin((t || 0) * 0.8) * 0.06, () => {
      c.save();
      c.globalAlpha *= 0.2;
      path('M30 -13L190 -62V62L30 13Z', '#fff3b0', null);
      c.restore();
      rect(-27, -18, 50, 36, '#3b394f', INK, 4.4, 8);
      rect(-22, -13, 38, 7, '#6d6b92', null, 0, 3);
      path('M22 -20L38 -26V26L22 20Z', '#ffbc48', INK, 4);
      oval(38, 0, 6, 24, '#fff3b0', INK, 3);
    });
  },
  // A suspiciously large beehive
  bea(t) {
    oval(0, 2, 48, 10, '#0d1b2c88');
    for (const x of [-26, 26]) rect(x - 5, -14, 10, 16, '#8a5a32', INK, 3.4, 1);
    for (const [y, w, col] of [[-26, 42, '#e8a93a'], [-46, 39, '#ffce5a'], [-66, 33, '#e8a93a'], [-85, 23, '#ffce5a']]) rect(-w, y, w * 2, 22, col, INK, 4, 10);
    oval(0, -26, 11, 9, '#4b2f14', INK, 3);
    for (let i = 0; i < 5; i++) {
      const a = (t || 0) * (1.3 + i * 0.2) + i * 1.3;
      const x = Math.cos(a) * (44 + i * 5);
      const y = -58 + Math.sin(a * 1.6) * 34;
      oval(x, y - 4, 4, 2.4, '#ffffffbb');
      oval(x, y, 5, 3.6, '#ffce3a', INK, 1.8);
      line(`M${x} ${y - 3}V${y + 3}`, INK, 1.8);
    }
  }
};

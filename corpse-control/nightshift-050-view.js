// Night Shift 0.08: everything you see and touch. The rules live in nightshift-050-core.js (NSCore),
// the recruits' looks in nightshift-050-art.js, and the shared art in art-kit.js.
// This file never changes the state itself. It sends NSCore.act() and draws what NSCore reports.
'use strict';
(() => {
// The installed Survival app prefers landscape. Night Shift supports either axis.
function allowRotation() {
  try {
    if (matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || document.referrer.startsWith('android-app://')) {
      screen.orientation.lock('any').catch(() => {});
    }
  } catch { /* This device may not support orientation locking. */ }
}
allowRotation();
addEventListener('pageshow', e => { if (e.persisted) allowRotation(); });
const el = (id) => document.getElementById(id);
const C = NSCore.content;
const now = () => Date.now();
const modal = el('modal');
const outfit = NS.look();
const tones = ['#98accb', '#88ea8a', '#57caff', '#c895ff', '#ffbc48', '#ff4059', '#dffaff'];
const byId = (list, id) => list.find((x) => x.id === id);
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
// Presentation only. Each suffix is exactly 1,000 of the last.
const units=['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc'];
let scientific=false;
function suffix(i){
 if(i<units.length)return units[i];
 let n=i-units.length+27,name='';
 do{--n;name=String.fromCharCode(65+n%26)+name;n=Math.floor(n/26)}while(n);
 return name;
}
function fmt(n,unit=0){
 if(!n)return '0';
 const log=Math.log10(n)+unit;
 if(log<5)return Math.floor(n*10**unit).toLocaleString('en-GB');
 let k=Math.floor(log/(scientific?1:3));
 let value=+(10**(log-k*(scientific?1:3))).toPrecision(3);
 if(value>=(scientific?10:1000)){k++;value=1}
 return String(value)+(scientific?'e'+k:suffix(k));
}
const small=(n,unit=0)=>!unit&&n<20?n.toFixed(1):fmt(n,unit);
const stronger=(o,p)=>Math.log10(o.value)+o.exp>Math.log10(p.value)+p.exp;
const sky=['#a7d6ff','#fe966f','#a4ee65','#ff637f','#ffb338','#ae81ff','#63e3fa','#fc7cbe','#62ffc7','#ff503b'];
const span = (s) => (s < 60 ? Math.ceil(s) + 's' : s < 5400 ? Math.ceil(s / 60) + 'm' : s < 172800 ? (s / 3600).toFixed(1) + 'h' : (s / 86400).toFixed(1) + ' days');
const txt = (id, s) => {
  const n = el(id);
  if (n.textContent !== s) n.textContent = s;
};
const make = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};
const button = (parent, text, fn, cls = '') => {
  const b = make('button', cls);
  b.textContent = text;
  b.onclick = fn;
  parent.append(b);
  return b;
};

// ---------- Saving ----------
// v1 is never written. Recovery writes only to the current slot.
const KEY = C.key;
let lastText = null;
let stale = false;
const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
function write(k, text) {
  try {
    localStorage.setItem(k, text);
    return true;
  } catch {
    return false;
  }
}
function save() {
  if (stale || !S) return;
  if (read(KEY) !== lastText) {
    outdated();
    return;
  }
  const text = NSCore.save(S);
  if (write(KEY, text)) {
    lastText = text;
    txt('save', 'Saved on this device');
  } else txt('save', 'Can’t save here. Progress lasts until you close this page.');
}
function outdated() {
  if (stale) return;
  stale = true;
  txt('save', 'Changed in another tab. Reload this one before playing.');
  open('Open in another tab', '<p>Night Shift is running in another tab, so this one has stopped. Nothing is lost.</p>')('Use this tab instead', () => location.reload(), 'green');
}
addEventListener('storage', (e) => {
  if (e.key === KEY && read(KEY) !== lastText) {
    outdated();
  }
});
let S = null;
let V = null;
let moved = false;
function begin() {
  const text = read(KEY);
  if (text !== null) {
    try {
      S = NSCore.load(text, now());
      // Keep a recovery copy before writing new traits to an existing 0.06 save.
      if (!JSON.parse(text).files && !keepCopy(KEY, text)) return cannotKeep();
      lastText = text;
      return true;
    } catch {
      return rescue(text);
    }
  }
  return older();
}
function older() {
  const sources=[C.previousKey,C.legacyKey].map(k=>[k,read(k)]);
  const unchanged=()=>read(KEY)===lastText && sources.every(([k,t])=>read(k)===t);
  const [from,text]=sources.find(([,t])=>t!==null)||[null,null];
  try {
    S=NSCore.load(text,now());
    moved=text!==null;
    return true;
  } catch {
    let fallback;
    for(const [,old] of sources.slice(sources.findIndex(([k])=>k===from)+1)){
      if(old===null)continue;
      try {fallback=NSCore.load(old,now());break} catch { /* Try the next generation. */ }
    }
    if (fallback) {
      const act = open('An earlier shift is safe', '<p>Your more recent save could not be read. The earlier one reached stage ' + (fallback.cleared + 1) + '. All original saves will stay on this device.</p>');
      act('Recover earlier shift', () => {
        if (!unchanged()) return outdated();
        S = fallback;
        moved = true;
        modal.close();
        start();
      }, 'green');
      return false;
    }
    const act = open('Your save needs checking', '<p>Nothing has been overwritten. You can start a fresh shift and keep the old save for recovery, or leave this page as it is.</p>');
    act('Start fresh', () => {
      if (!unchanged()) return outdated();
      if (!keepCopy(from, text)) return cannotKeep();
      S = NSCore.load(null, now());
      modal.close();
      start();
    });
    return false;
  }
}
// A copy only counts once it has been read back. Copies never replace each other.
function keepCopy(key, text) {
  if (text === null) return true;
  let k = key + '.kept';
  for (let i = 2; read(k) !== null && read(k) !== text; i++) k = key + '.kept' + i;
  return write(k, text) && read(k) === text;
}
function cannotKeep() {
  open('Can’t keep a copy', '<p>This browser would not store a copy of your old save, so nothing has been changed. Free up some space or allow storage for this site, then reload.</p>')('Reload', () => location.reload(), 'green');
}
function rescue(text) {
  const has = read(C.previousKey) !== null || read(C.legacyKey) !== null;
  const act = open('Your save needs checking', '<p>Something is wrong with your newest Night Shift save. A copy will be kept, whatever you choose.</p>');
  act(has ? 'Go back to my older save' : 'Start fresh', () => {
    if (!keepCopy(KEY, text)) return cannotKeep();
    lastText = text;
    if (older()) {
      modal.close();
      start();
    }
  }, 'green');
  return false;
}

// ---------- Sound ----------
let audio = null;
function beep(f = 440, len = 0.09, vol = 0.06, type = 'triangle', wait = 0, to = 0.4) {
  if (!V?.sound || !audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  const t = audio.currentTime + wait;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f * to), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + len);
}
const tune = (notes, gap = 0.08) => notes.forEach((f, i) => beep(f, 0.22, 0.05, 'triangle', i * gap, 0.98));
const boom = () => {
  beep(150, 0.35, 0.09, 'sawtooth', 0, 0.2);
  beep(70, 0.4, 0.09, 'sine', 0, 0.4);
};
function wakeSound() {
  if (V?.sound && !audio && window.AudioContext) audio = new AudioContext();
  audio?.resume();
}
document.addEventListener('pointerdown', wakeSound);
// Quick taps on the upgrades must never zoom the page on an iPhone. Safari asks in three different ways
for (const kind of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(kind, (e) => e.preventDefault(), { passive: false });
let lastTap = 0;
document.addEventListener('touchend', (e) => {
  const quick = e.timeStamp - lastTap < 350;
  lastTap = e.timeStamp;
  // Live buttons look after themselves. It is the gaps and the greyed out ones that zoom
  if (quick && e.cancelable && !e.target.closest('button:not(:disabled),a,select,input,canvas')) e.preventDefault();
}, { passive: false });

// ---------- Small pictures ----------
const original = fittedGun;
const accents = ['#ffd455', '#47efdd', '#ff8169', '#cc9cff', '#88ee69'];
const guise = [0, 1, 5, 8, 4];
const mags = [14, 44, 9, 6, 8];
const paints = NS.paint();
const tools = new Map();
function tool(o) {
  const key = o.w + ':' + (o.art ?? '');
  if (!tools.has(key)) {
    const id = guise[o.w];
    const drawn = typeof o.art === 'number';
    const gun = NS.gun(drawn ? o.art : id, { paint: paints[drawn ? o.art : id] });
    tools.set(key, drawn ? gun : { ...gun, shift: o.w, art: o.art || null, length: o.art ? muzzleAt[o.art] : [64, 72, 86, 104, 78][o.w], reload: 1.3 });
  }
  return tools.get(key);
}
function drawOn(node, w, h, fn) {
  const old = c;
  try {
    c = setup(node, w, h, 2);
    fn();
  } finally {
    c = old;
  }
  return node;
}
const abilityArt = {
  bell(){dot(0,-21,6,'#ffd64b',INK,3);dot(0,19,8,'#f48b3e',INK,4);path('M-25 15Q-16 9 -16 -6Q0 -35 16 -6Q16 9 25 15Z','#ffca3b',INK,4);line('M-8 -5L-10 5','#fff4b4',4)},
  stamp(){path('M-17 6L-8 -2Q-22 -25 0 -25Q22 -25 8 -2L17 6Z','#ed5982',INK,4);rect(-23,6,46,15,'#ffebc4',INK,4,4);seg(-18,16,18,16,'#cd344c',4)},
  grenade() {
    dot(0, 6, 20, '#5c8f4a', INK, 4);
    oval(-7, 0, 5, 8, '#8ac06f');
    rect(-7, -24, 14, 12, '#8491ae', INK, 3, 3);
    path('M6 -21L21 -8', null, INK, 7);
    path('M6 -21L21 -8', null, '#d5e7f3', 3);
  },
  freeze() {
    for (let i = 0; i < 3; i++)
      local(0, 0, 1, (i * PI) / 3, () => {
        seg(0, -27, 0, 27, INK, 10);
        path('M-9 -23L0 -14L9 -23M-9 23L0 14L9 23', null, INK, 9);
      });
    for (let i = 0; i < 3; i++)
      local(0, 0, 1, (i * PI) / 3, () => {
        seg(0, -27, 0, 27, '#9be9ff', 5);
        path('M-9 -23L0 -14L9 -23M-9 23L0 14L9 23', null, '#9be9ff', 4);
      });
  },
  sentry() {
    for (const x of [-17, 17]) {
      seg(0, 2, x, 26, INK, 8);
      seg(0, 2, x, 26, '#58677f', 3.6);
    }
    rect(-22, -20, 36, 26, '#57caff', INK, 4, 6);
    rect(-17, -15, 26, 6, '#c9f0ff', null, 0, 2);
    rect(12, -14, 22, 6, '#d5e2ef', INK, 2.6, 2);
    rect(12, -4, 22, 6, '#d5e2ef', INK, 2.6, 2);
  },
  car() {
    path('M-32 10V-2L-20 -6L-11 -22H12L22 -6L33 -2V10Z', '#e8534f', INK, 4);
    path('M-13 -6L-7 -17H-1V-6ZM4 -6V-17H10L16 -6Z', '#bfe6ff', INK, 2.4);
    for (const x of [-17, 17]) {
      dot(x, 11, 9, '#2b3350', INK, 3);
      dot(x, 11, 3.6, '#dfe8f4');
    }
    for (const y of [-14, -4, 6]) line(`M-46 ${y}H-37`, '#ffffff99', 3);
  },
  flare() {
    glow(4, -14, 30, '#ff5a3c99');
    rect(-22, 4, 30, 13, '#d8413a', INK, 3.6, 4);
    path('M-18 16L-12 30H-2L-4 16Z', '#9b2430', INK, 3.2);
    rect(5, 2, 14, 16, '#ffbc48', INK, 3.2, 3);
    path('M10 -6L14 -28L20 -12L32 -20L24 -6Z', '#ffe570', INK, 3);
  },
  geoffrey() {
    palSprite('ceo', 2, 30, 1.15, 0);
  }
};
const icons = new Map();
function abilityIcon(id, dim = false) {
  const n = document.createElement('canvas');
  drawOn(n, 84, 84, () => {
    c.translate(42, 42);
    abilityArt[id]();
    if (dim) {
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#4a5677';
      c.fillRect(-42, -42, 84, 84);
    }
  });
  return n;
}
function gearIcon(o) {
  // Guns and gear with a drawing of their own
  if (o.art !== null && o.art !== undefined && (o.s ? shiftWardrobe[o.art] : true))
    return drawOn(document.createElement('canvas'), 130, 64, () => {
      if (o.r > 4) glow(65, 32, 62, tones[o.r] + '66');
      if (o.s) return local(65, 32, 1, 0, () => shiftWardrobe[o.art](1.2, tones[o.r]));
      const long = typeof o.art === 'number' ? tool(o).length : muzzleAt[o.art];
      const size = Math.min(1.05, 118 / (long + 40));
      local(65 - ((long - 38) / 2) * size, 31, size, -0.1, () => fittedGun(tool(o)));
    });
  return drawOn(document.createElement('canvas'), 130, 64, () =>
    local(o.s ? 65 : [44, 43, 48, 34, 42][o.w], 31, 1.05, -0.12, () => {
      const a = tones[o.r];
      if (!o.s) drawTool(o.w, paints[guise[o.w]]);
      if (o.s === 1) {
        path('M-26 6Q-27 -21 -3 -21Q21 -22 22 4L32 10L32 15H-25Z', a, INK, 4);
        path('M-11 -20L-5 -23L1 -22L4 3H-6Z', '#ffffff80');
        seg(-25, 6, 23, 6, INK, 4);
        rect(-19, 10, 36, 9, '#50597a', INK, 3, 4);
      }
      if (o.s === 2) {
        path('M-23 -18L-10 -23Q0 0 10 -23L23 -18L19 -5L25 20H-25L-19 -5Z', a, INK, 4);
        rect(-20, 3, 40, 13, '#344766', INK, 3, 2);
        seg(0, 3, 0, 16, INK, 3);
        seg(-13, -6, 13, -6, '#fff8', 4);
      }
      if (o.s === 3)
        for (const x of [-23, 4]) {
          rect(x, -18, 23, 30, a, INK, 4, 7);
          rect(x + 14, -9, 11, 18, a, INK, 3, 5);
          rect(x, 8, 21, 11, '#545e82', INK, 4, 2);
          seg(x + 6, -11, x + 13, -11, '#fff9', 3);
        }
    })
  );
}
// Night Shift's own five weapons, in the finish chosen for them in Survival
function drawTool(i, key) {
  const f = finishes.find((k) => k.key === key);
  const m = f?.palette?.[0] || '#8491ae';
  const h = f?.palette?.[1] || '#d5e7f3';
  const a = accents[i];
  const box = (x, y, w, z, b, r = 3) => rect(x, y, w, z, b, INK, 3, r);
  finishOn({ paint: key }, f, () => {
    box(-5, 0, 12, 20, '#424861');
    box(-12, -10, 44, 18, m);
    rect(-9, -7, 36, 4, h);
    if (i === 0) {
      box(29, -10, 16, 19, a);
      box(16, -3, 30, 6, INK);
      box(-8, -15, 39, 8, a);
    }
    if (i === 1) {
      box(28, -6, 25, 12, m);
      box(15, 5, 11, 17, a);
      box(4, -16, 16, 7, INK);
      for (let j = 0; j < 3; j++) seg(5 + j * 7, -6, 2 + j * 7, 3, a, 3);
    }
    if (i === 2) {
      box(-25, -5, 20, 12, m);
      box(25, -9, 42, 15, m);
      box(35, 0, 18, 10, a);
      box(58, -11, 9, 19, a);
    }
    if (i === 3) {
      box(-32, -7, 24, 15, m);
      box(30, -4, 55, 7, h);
      box(0, -20, 37, 10, INK);
      box(29, -22, 9, 14, a);
      box(78, -6, 7, 11, a);
    }
    if (i === 4) {
      box(15, -14, 40, 26, m);
      box(48, -17, 11, 32, a);
      dot(16, 4, 13, a, INK, 3);
      rect(10, 1, 12, 5, INK);
    }
  });
}
fittedGun = (g) => (g.shift === undefined ? original(g) : g.art ? armoury[g.art](performance.now() / 1000) : drawTool(g.shift, g.paint));

// ---------- The field ----------
const field = el('field');
let H = 760;
let W = 1280;
const bg = document.createElement('canvas');
const fg = document.createElement('canvas');
const HERO = { x: 207, y: 450, s: 1.3 };
const MATES = [[111, 299], [98, 602]];
const WALL = 345; // Only the photographs still have a wall
// Nobody gets past this line, so there is always open ground in front of him
const NEAR = () => HERO.x + Math.max(250, W * 0.33);
// The squad walks on with every new crowd. The world slides, they do not.
let scroll = 0;
let toWalk = 0;
let stride = 0;
function walkOn(dt) {
  const go = Math.min(toWalk, (90 + toWalk * 3.2) * dt);
  toWalk -= go;
  scroll += go;
  for (const z of line2) z.x -= go;
  const want = toWalk > 4 ? 1 : 0;
  stride += (want - stride) * Math.min(1, dt * 9);
}
let ctx2 = null;
function scene() {
  if (run) {
    W = 1280;
    ctx2 = NS.canvas(field, W, 720);
    const at = run.bout ? placeOf(run.bout.q.stage) : 0;
    if (at) makePlace(places[at][0], run, bg, fg, 1.25);
    else makeScenery(run, bg, fg, 1.25);
    return;
  }
  const wide = (el('arena').clientWidth || innerWidth) > 760;
  // Match the canvas to the available portrait space without stretching the art.
  const phone = matchMedia('(max-width:950px) and (orientation:portrait)').matches;
  // The same size of people on every phone. A shorter one sees less grass, not smaller zombies.
  H = phone && field.clientHeight ? clamp(Math.round((800 * field.clientHeight) / field.clientWidth), 500, 780) : 620;
  W = phone ? 800 : wide ? 1280 : 1000;
  const ratio = Math.min(2, ((field.clientWidth || W) / W) * (devicePixelRatio || 1));
  ctx2 = setup(field, W, H, Math.max(0.6, Math.min(1.5, ratio)));
  makeField(Math.max(0.6, Math.min(1.5, ratio)), W, H, places[placeOf(V.stage)][0]);
  HERO.y = fieldY(0.55);
  // The top one stays clear of the stage box, however short the screen is
  MATES[0][1] = Math.max(fieldY(0.3), 288);
  MATES[1][1] = Math.min(fieldY(0.79), H - 104);
  aim = [W * 0.9, HERO.y - 60];
  dress();
  line2 = [];
}
// Every ten stages the shift moves somewhere else, then comes round again
const places = [['graveyard', 'the graveyard'], ['beach', 'the beach'], ['camp', 'the camp'], ['disco', 'the Dead Disco'], ['pond', 'the pond'], ['ball', 'the ballroom']];
const placeOf = (n) => (Math.floor((n - 1) / 10)+Math.floor((n-1)/100)) % places.length;
let dressed = -1;
const oldBg = document.createElement('canvas');
let fade = 0;
function dress() {
  dressed = placeOf(V.stage);
  const ratio = Math.min(2, ((field.clientWidth || W) / W) * (devicePixelRatio || 1));
  makeField(Math.max(0.6, Math.min(1.5, ratio)), W, H, places[dressed][0]);
}
function moveOn(dt) {
  if (placeOf(V.stage) !== dressed) {
    fade = 1; // A blink of darkness on the way there
    dress();
  }
  fade = Math.max(0, fade - dt * 1.8);
}

function backdrop(h, t) {
  c = ctx2;
  if (!run) return drawField(scroll, t);
  c.drawImage(bg, 0, 0, W, h);
  if (fade > 0 && !run) {
    c.save();
    c.globalAlpha = fade;
    c.drawImage(oldBg, 0, 0, W, h);
    c.restore();
  }
  for (let j = 0; j < 26; j++) dot((j * 971 + t * 7) % W, h * 0.45 + ((j * 17) % (h * 0.43)) + Math.sin(j + t) * 11, 1.8, '#fbf197a1');
}
function tracer(x, y, X, Y, col, f, w = 3) {
  if (f <= 0) return;
  c.save();
  c.globalAlpha = Math.min(1, f);
  seg(x, y, X, Y, col, w);
  dot(X, Y, 6, '#fff9c4');
  dot(x, y, 7, col);
  c.restore();
}

// ---------- The crowd ----------
// Eight climb out of the ground at a time, then one big one. The core says who is alive and how hurt they are.
// Everyone walks at one steady speed, whatever you upgrade. Being strong means they never get far.
const crowds = [
  { y: (i) => 338 + Math.sin(i * 4) * 34, k: () => 1, step: 9, speed: 62 },
  { y: () => 342, k: (i, n) => (n % 2 ? 4 : 2), step: 5, speed: 40, inStep: true },
  { y: (i) => 338 + [-40, 26, -8, 46, -30, 12, 40, -18][i % 8], k: () => 0, step: 5, speed: 44 },
  { y: (i) => 338 + Math.sin(i * 4) * 41, k: (i) => [2, 3, 4, 2, 0][i % 5], step: 5, speed: 42 },
  { y: (i) => 338 + [-40, 34, -4][i % 3], x: (i) => [0.4, 0, 0.7][i % 3] + Math.floor(i / 3) * 3, k: (i, n) => [0, 3, 2, 4][(Math.floor(i / 3) + n) % 4], step: 5, speed: 44 }
];
// The big ones all have names. Somebody on nights keeps a list.
const bigOnes = [
  [16, ['Scaffold Gary', 'Big Baz', 'Health and Safety Keith', 'Concrete Colin']],
  [8, ['Uncle Derek', 'Buffet Brian', 'Auntie Maureen', 'Second Helpings Sue']],
  [10, ['Shouty Sandra', 'Karaoke Kath', 'The Alto', 'Loud Linda']],
  [9, ['Doorman Des', 'Not Tonight Nigel', 'Clipboard Clive', 'Members Only Mick']],
  [17, ['Digger Doug', 'Mind Your Head Maurice', 'Deep Down Denise', 'Pothole Pete']],
  [15, ['Year Nine Liam', 'Detention Dean', 'Wheelie Wayne', 'Bus Stop Brenda']],
  [7, ['Drippy Dennis', 'Damp Pam', 'Off Sick Scott', 'Nigel’s Lunch']]
];
const bosses = [[11, 'The Night Cook'], [12, 'Somebody’s Nan'], [13, 'Sir Clanks'], [14, 'The Night Manager']];
function bigOne(n) {
  if (n === 3) return { k: 5, name: 'The New Starter', scale: 1.6 };
  if (n % 10 === 0) {
    const [k, name] = bosses[(n / 10 - 1) % 4];
    const again = Math.floor((n / 10 - 1) / 4);
    return { k, name: name + (again ? ' ' + 'I'.repeat(Math.min(3, again + 1)) + (again > 2 ? '+' : '') : ''), scale: 1.12, boss: true };
  }
  const [k, names] = bigOnes[n % bigOnes.length];
  return { k, name: names[Math.floor(n / bigOnes.length) % 4], scale: n % 5 === 0 ? 2.5 : 2.05 };
}
let line2 = [];
let waveNow = -1;
let firstId = 0;
const calm = () => (V.boost > 0 ? 1.6 : 1);
function newcomer(t, i, held) {
  const w = crowds[V.match];
  const n = V.stage;
  const from = held ? 0 : toWalk;
  if (t.big) {
    const who = bigOne(n);
    return { id: t.id, x: W * 0.8 + from, y: fieldY(0.6), k: who.k, name: who.name, size: who.scale * 0.82, tall: (who.boss ? 300 : 116 * who.scale) * 0.82, look: n % 4, step: 3.6, speed: 24, phase: 0, hp: t.hp / t.max, flash: 0, push: 0, b: true, boss: !!who.boss, rise: held ? 1 : 0, wait: 0 };
  }
  const front = NEAR() + W * 0.06;
  const gap = (W * 0.96 - front) / 7;
  const at = w.x ? w.x(i) / 7.7 * 7 : i;
  return { id: t.id, x: front + at * gap + from, y: fieldY(0.24 + 0.58 * clamp((w.y(i) - 297) / 87, 0, 1)), k: w.k(i, n), look: (i + n + V.chapter.number-1) % 4, size: 1.1, tall: 92, step: w.step, speed: w.speed, phase: w.inStep ? 0 : i * 1.7, hp: t.hp / t.max, flash: 0, push: 0, b: false, rise: held ? 1 : 0, wait: held ? 0 : i * 0.022 };
}
function lineUp(dt) {
  const ts = V.targets;
  if (V.wave !== waveNow) {
    // Joining a crowd half way through: the missing ones are already down
    const held = waveNow < 0;
    waveNow = V.wave;
    firstId = ts[0].id - (held ? V.size - ts.length : 0);
    // A strong squad hurries. It never falls behind its own fight
    if (!held) toWalk = Math.min(420, toWalk + 190);
  }
  const alive = new Map(ts.map((t) => [t.id, t]));
  line2 = line2.filter((z) => alive.has(z.id) || z.doomed);
  for (const t of ts) if (!inLine(t.id)) line2.push(newcomer(t, clamp(t.id - firstId, 0, 7), false));
  const frozen = V.effects.freeze > V.play;
  let spot = 0;
  for (const z of line2) {
    const t = alive.get(z.id);
    if (t) z.hp += (t.hp / t.max - z.hp) * Math.min(1, dt * 14);
    z.flash = Math.max(0, z.flash - dt);
    if (z.wait > 0) {
      z.wait -= dt;
      continue;
    }
    if (z.rise < 1) {
      if (!z.rise) dirt(z);
      z.rise = Math.min(1, z.rise + dt / (z.b ? 0.5 : 0.26));
    }
    if (z.push > 0.5) {
      const p = z.push * Math.min(1, dt * 9);
      z.x += p;
      z.push -= p;
    }
    z.cold = frozen && !!t;
    const stop = NEAR() + (z.b ? 70 : 0) + toWalk + Math.min(spot, 7) * 9 + (z.b ? 0 : (spot % 2) * 46);
    spot++;
    z.bite = z.x <= stop + 1;
    // They lean on each other sideways instead of standing in one spot
    if (!z.b) for (const o of line2) if (o !== z && !o.b && !o.gone) {
      const ex = z.x - o.x, ey = (z.y - o.y) * 1.5, e = Math.hypot(ex, ey);
      if (e < 82 && (ex > 0 || (!ex && z.id > o.id))) z.x = Math.min(W - 30 + toWalk, z.x + (82 - e) * Math.min(1, dt * 5));
    }
    if (!z.cold && z.rise >= 1) {
      if (!z.bite) z.x = Math.max(stop, z.x - z.speed * dt);
      z.phase += z.step * dt * (z.bite ? 0.4 : 1);
    }
  }
}
// ---------- Trouble from a distance ----------
// They stop at the line, and throw things, spit, or leap across it. The core decides how much it hurts.
// What lands here only decides when you see it.
let nextTrouble = 1;
const jolts = [-9, -9, -9]; // him, then the two crew: when something last landed in front of them
const jolt = (i) => {
  const k = (clock - jolts[i]) / 0.34;
  return k >= 0 && k < 1 ? -9 * Math.sin(k * PI) * (1 - k * 0.4) : 0;
};
const standing = (i) => (i ? MATES[i - 1] : [HERO.x, HERO.y]);
const junk = [
  () => { path('M-9 5L-7 -6L2 -9L10 -2L7 7L-3 9Z', '#8792a8', INK, 3.4); line('M-4 -2L2 -5', '#c8d2e0', 2.4); },
  () => { seg(-9, 0, 9, 0, INK, 10); for (const x of [-10, 10]) for (const y of [-3.5, 3.5]) dot(x, y, 4.6, '#f4ecd6', INK, 2.4); seg(-9, 0, 9, 0, '#f4ecd6', 5.4); },
  () => { rect(-5, -7, 10, 17, '#5f9d5b', INK, 3.2, 3); rect(-2.6, -14, 5.2, 8, '#5f9d5b', INK, 2.6, 1); },
  () => { path('M-11 6Q-12 -6 0 -7Q11 -6 13 6Z', '#8d5a3a', INK, 3.4); seg(-12, 7, 14, 7, '#e9dcc0', 3.4); }
];
// They are all after him. The crew help, and are never touched
const aimFor = () => 0;
function hurl(z, slime) {
  const i = aimFor();
  const [X, Y] = standing(i);
  const s = z.size * depth(z.y);
  const from = [z.x - 26 * s, z.y - 62 * s];
  const to = [X + 14 + Math.random() * 14, Y - 44 - Math.random() * 16];
  const art = junk[Math.floor(Math.random() * junk.length)];
  const time = 0.62;
  add(time, (r) => {
    const x = from[0] + (to[0] - from[0]) * r;
    const y = from[1] + (to[1] - from[1]) * r - 96 * Math.sin(r * PI);
    oval(to[0], Y + 3, 4 + 13 * r, 2 + 4 * r, '#0a182955');
    if (slime) {
      for (let j = 1; j < 4; j++) dot(x + j * 11, y - j * 5 * Math.cos(r * PI), 6 - j * 1.4, '#9fd94d');
      dot(x, y, 9, '#a9e455', INK, 3);
      dot(x - 2.6, y - 2.8, 2.8, '#e5ffab');
    } else local(x, y, 1.05, r * 11, art);
  });
  after(time, () => {
    struck(i);
    add(0.42, (r) => {
      c.save();
      c.globalAlpha = 1 - r;
      if (slime) oval(to[0], to[1], 16 + 12 * r, 5 + 3 * r, '#9fd94d99', '#4f7d2c', 2);
      for (let j = 0; j < 5; j++) dot(to[0] + (j - 2) * 13 * r, to[1] - 24 * Math.sin(r * PI) * (1 - Math.abs(j - 2) * 0.28), (slime ? 4.6 : 6) * (1 - r * 0.6), slime ? '#a9e455' : '#d6c9a8aa');
      c.restore();
    }, false);
  });
}
function trouble(dt) {
  nextTrouble -= dt;
  for (const z of line2) {
    if (!z.act) continue;
    z.act.t += dt;
    if (z.act.t >= z.act.at && !z.act.done) {
      z.act.done = true;
      z.act.land?.();
    }
    if (z.act.t >= z.act.life || z.cold || z.gone || z.doomed) z.act = null;
  }
  if (nextTrouble > 0 || toWalk > 60 || cheer > clock || V.effects.freeze > V.play) return;
  const ready = line2.filter((z) => z.rise >= 1 && !z.act && !z.gone && !z.doomed && z.x < NEAR() + W * 0.34);
  if (!ready.length) return void (nextTrouble = 0.25);
  const big = ready.find((z) => z.b);
  if (big) {
      // The less health you have left, the harder and the more often
    const rage = clamp(1 - V.health, 0, 1);
    nextTrouble = 3.2 - 1.9 * rage;
    big.act = { k: 'slam', t: 0, at: 0.62, life: 1.05, rage, land: () => {
      shake = Math.max(shake, 3 + 5 * rage);
      beep(70, 0.3, 0.05 + 0.03 * rage, 'sawtooth', 0, 0.6);
      const [x, y] = [big.x - 30, big.y];
      add(0.55, (r) => {
        c.save();
        c.globalAlpha = (1 - r) * 0.9;
        const reach = (x - HERO.x - 60) * r;
        for (let j = 0; j < 9; j++) {
          const Y = y + (j - 4) * (12 + 26 * r) * (0.7 + rage * 0.5);
          dot(x - reach + (j - 4) ** 2 * 5 * r, Y - 16 * Math.sin(r * PI) - (j % 2) * 7, (15 + 9 * rage) * (1 - r * 0.5), j % 2 ? '#d9c9a2' : '#b7a37c', '#3c3026aa', 3);
        }
        c.restore();
      }, false);
      after(0.5, () => {
        struck(0, true);
      });
    } };
    return;
  }
  const z = ready[Math.floor(Math.random() * ready.length)];
  nextTrouble = (0.55 + Math.random() * 0.6) * (ready.length > 4 ? 0.75 : 1);
  const slime = z.k === 3 || z.k === 4;
  if (z.bite && Math.random() < 0.55) {
    // A leap right up to somebody, a swipe, and back to the line
    const i = aimFor();
    const [X, Y] = standing(i);
    z.act = { k: 'lunge', t: 0, at: 0.34, life: 0.78, reach: clamp(z.x - X - 92, 74, 330), fall: Y + 4 - z.y, land: () => {
      claws(i);
      struck(i);
    } };
  }
  else z.act = { k: 'throw', t: 0, at: 0.34, life: 0.6, land: () => hurl(z, slime) };
}
// How far somebody is out of place while they are at it: across, up, and how far they lean
function antics(z) {
  const a = z.act;
  if (!a) return [0, 0, 0];
  const t = a.t;
  if (a.k === 'lunge') {
    const k = Math.min(1, t / 0.34);
    const back = t > 0.34 ? 1 - Math.min(1, (t - 0.34) / 0.38) : 1;
    return [-a.reach * (k * k) * back, a.fall * k * k * back - 46 * Math.sin(k * PI) * (t > 0.34 ? 0 : 1), t > 0.34 ? 0.24 * back : -0.24 * k];
  }
  if (a.k === 'throw') return t < 0.34 ? [7 * (t / 0.34), 0, 0.17 * (t / 0.34)] : [-10 * (1 - (t - 0.34) / 0.26), 0, -0.2 * (1 - (t - 0.34) / 0.26)];
  const k = t / 0.62;
  return t < 0.62 ? [16 * k, -(38 + 34 * a.rage) * Math.sin(Math.min(1, k * 1.15) * PI * 0.5) * (k > 0.86 ? (1 - k) / 0.14 : 1), 0.13 * k] : [-16 * (1 - (t - 0.62) / 0.43), 0, -0.1 * (1 - (t - 0.62) / 0.43)];
}
// Whoever is being fought goes first, however they are standing
const leader = () => line2.find((z) => !z.gone && !z.doomed) || line2.find((z) => !z.gone);
function dirt(z) {
  const { x, y } = z;
  const s = z.b ? 1.9 : 1;
  add(0.5, (r) => {
    c.save();
    c.globalAlpha = 1 - r;
    oval(x, y + 4, 36 * s, 9 * s, '#2a2119aa');
    for (let i = 0; i < 6; i++) {
      const a = -0.5 - i * 0.42;
      dot(x + Math.cos(a) * 64 * s * r, y + Math.sin(a) * 74 * s * r + 90 * s * r * r, 6 * s * (1 - r * 0.6), '#6b4c33', INK, 2);
    }
    c.restore();
  });
}
const inLine = (id) => line2.find((z) => z.id === id);
const chest = (z) => [z.x, z.y - z.tall * (z.boss ? 0.42 : 0.62)];
// Walking poses are drawn once and reused. Only hurt, frozen or special zombies are drawn live.
const walks = new Map();
function marcher(z) {
  const frame = Math.floor((z.phase * 16) / (2 * PI)) % 16;
  const key = (z.k * 4 + z.look) * 16 + frame;
  let n = walks.get(key);
  if (!n) {
    if (walks.size > 260) walks.clear();
    n = drawOn(document.createElement('canvas'), 220, 280, () => NS.zombie(z.k, 110, 250, { scale: 1.4, phase: (frame * PI) / 8, look: z.look }));
    walks.set(key, n);
  }
  const s = (z.size * depth(z.y)) / 1.4;
  c.drawImage(n, z.x - 110 * s, z.y - 250 * s, 220 * s, 280 * s);
}
function drawZombie(z, t) {
  if (z.wait > 0) return;
  const live = z.b || z.flash > 0.05 || !!z.act || (z.bite && z.x < NEAR() + 12);
  const up = z.rise < 1;
  const [ox, oy, lean] = antics(z);
  if (up) {
    // Climbing out: only what is above the ground shows
    c.save();
    c.beginPath();
    c.rect(z.x - 260, z.y - z.tall * 1.6, 520, z.tall * 1.6 + 6);
    c.clip();
  }
  const y = z.y + (1 - z.rise) ** 2 * z.tall * 1.1;
  if (z.rise >= 1) castShade(z.x + ox, z.y, z.size * depth(z.y));
  oval(z.x + ox, z.y + 2, 34 * z.size, 10 * z.size, '#0a182975');
  const acting = ox || oy || lean;
  if (acting) {
    c.save();
    c.translate(z.x + ox, z.y + oy);
    c.rotate(lean);
    c.translate(-z.x, -z.y);
  }
  if (live) NS.zombie(z.k, z.x, y, { time: t, scale: z.size * depth(z.y), phase: z.phase, look: z.look, hp: z.b ? 1 : Math.max(0, z.hp), flash: z.flash, biting: z.act ? 1 : z.bite && !z.cold ? 0.25 + 0.25 * Math.sin(t * 7 + z.id) : 0 });
  else {
    c.save();
    c.translate(0, y - z.y);
    marcher(z);
    c.restore();
    if (z.hp < 0.985 && !up) {
      c.fillStyle = INK;
      c.fillRect(z.x - 26, z.y - 110, 52, 9);
      c.fillStyle = '#ff6a6a';
      c.fillRect(z.x - 24, z.y - 108, 48 * Math.max(0, z.hp), 5);
    }
  }
  if (acting) c.restore();
  if (up) c.restore();
  if (z.cold) {
    c.save();
    c.globalAlpha = 0.55;
    path(`M${z.x - 28} ${z.y + 5}L${z.x - 34} ${z.y - 50}L${z.x - 15} ${z.y - 94}L${z.x + 20} ${z.y - 91}L${z.x + 33} ${z.y - 44}L${z.x + 26} ${z.y + 5}Z`, '#9be9ff', '#e6fbff', 3.4);
    c.restore();
    line(`M${z.x - 16} ${z.y - 75}L${z.x - 6} ${z.y - 85}M${z.x - 21} ${z.y - 49}L${z.x - 3} ${z.y - 67}`, '#ffffffdd', 4);
  }
}

function namePlate(z) {
  if (!V.farm) return; // the two bars at the top have it
  const wide = z.boss ? 300 : 220;
  const x = clamp(z.x, wide / 2 + 20, W - wide / 2 - 20);
  const y = Math.max(skyLine() + 64, z.y - z.tall - 40);
  c.save();
  c.globalAlpha = Math.min(1, z.rise * 1.5);
  label(z.name, x, y, 25, z.boss ? '#ff9c8a' : '#fff7da', INK, 6);
  rect(x - wide / 2, y + 10, wide, 15, '#101830', INK, 4, 7);
  const w = (wide - 6) * clamp(z.hp, 0, 1);
  if (w > 3) rect(x - wide / 2 + 3, y + 13, w, 9, z.hp > 0.5 ? '#ff8a5c' : z.hp > 0.2 ? '#ffb347' : '#ff5f7a', null, 0, 4);
  c.restore();
}
// ---------- Your health against theirs ----------
// The core wears the squad down a little at a time. Here it is saved up and comes off when something lands,
// so nobody ever loses health without seeing what did it.
const squad = { wave: -1, stage: 0, hp: 1, slow: 1, foe: 1, hit: -9, heal: -9, from: 1, start: 1 };
function followSquad() {
  if (squad.wave !== V.wave) {
    const same = squad.stage === V.stage && V.step > 0 && squad.wave >= 0;
    const gained = same ? Math.round((V.health - squad.hp) * V.maxHealth) : 0;
    squad.from = same ? Math.min(squad.hp, V.health) : V.health;
    if (gained >= 1) {
      squad.heal = clock;
      float(HERO.x, HERO.y - 172, '+' + fmt(gained), 32, '#8dff9a', 1.1);
    }
    Object.assign(squad, { wave: V.wave, stage: V.stage, hp: V.health, slow: V.health, foe: 1, start: V.health, hit: clock - 1 });
  }
  // Everybody was busy. Somebody gets a hit in anyway
  if (squad.hp - V.health > 0.07 && clock - squad.hit > 1.5) struck(0);
  if (clock - squad.hit > 0.35) squad.slow = Math.max(squad.hp, squad.slow - 0.012);
}
function struck(i, heavy = false) {
  jolts[i] = clock;
  const [x, y] = standing(i);
  add(0.16, (r) => {
    c.save();
    c.globalAlpha = 0.85 * (1 - r);
    dot(x + 6, y - 58, (heavy ? 62 : 44) * (0.6 + r * 0.6), '#ffffff');
    c.restore();
  });
  beep(heavy ? 62 : 120, heavy ? 0.34 : 0.13, heavy ? 0.1 : 0.05, 'sawtooth', 0, 0.5);
  if (squad.wave !== V.wave) return;
  const lost = Math.round((squad.hp - V.health) * V.maxHealth);
  squad.hit = clock;
  if (lost < 1) return;
  squad.hp = V.health;
  float(x + 16, y - (i ? 122 : 172), '-' + fmt(lost), heavy ? 48 : 34, '#ff5f7a', 0.95);
}
function claws(i) {
  const [x, y] = standing(i);
  add(0.3, (r) => {
    c.save();
    c.globalAlpha = 1 - r * r;
    const k = Math.min(1, r * 3);
    for (const j of [-1, 0, 1]) {
      const X = x + 30 + j * 19, Y = y - 96 + Math.abs(j) * 7;
      line(`M${X} ${Y}Q${X - 6 - 20 * k} ${Y + 34 * k} ${X - 40 * k} ${Y + 72 * k}`, INK, 11);
      line(`M${X} ${Y}Q${X - 6 - 20 * k} ${Y + 34 * k} ${X - 40 * k} ${Y + 72 * k}`, '#ff8a92', 5);
    }
    c.restore();
  });
}
function versus() {
  followSquad();
  c.save();
  if (squad.hp <= 0.2) {
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, '#ff203000');
    g.addColorStop(1, '#ff203050');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  // His own health stays with him, under his feet
  const wide = 176;
  const x = HERO.x - 58 + (clock - squad.hit < 0.25 ? Math.sin(clock * 90) * 4 : 0);
  const y = HERO.y + 22;
  const fill = (v, colour) => {
    const w = clamp(v, 0, 1) * (wide - 8);
    if (w > 4) rect(x + 4, y + 4, w, 22, colour, null, 0, 6);
  };
  const col = V.standing ? '#ffb52e' : squad.hp > 0.5 ? '#43b85c' : squad.hp > 0.2 ? '#e8a12d' : '#e8505f';
  rect(x, y, wide, 30, '#101830', INK, 4, 9);
  fill(squad.slow, '#ffffff');
  fill(squad.hp, col);
  // What came back between waves runs along the bar in light green
  const since = (clock - squad.heal) / 0.9;
  if (since < 1) {
    fill(squad.hp, '#b8ffb0');
    fill(squad.from + (squad.hp - squad.from) * since * since, col);
  }
  label(fmt(Math.max(1, Math.round(squad.hp * V.maxHealth))), x + wide / 2, y + 16, 24, '#ffffff', INK, 5);

  const mid = W * 0.535;
  if (V.step === 3 && !V.farm) {
    // The big one gets the top of the picture
    const k = V.targets[0] ? clamp(V.targets[0].hp / V.targets[0].max, 0, 1) : 0;
    squad.foe = Math.max(k, squad.foe - 0.01);
    label(bigOne(V.stage).name, mid, 30, 32, '#ffb3a6', INK, 6);
    rect(mid - 190, 50, 380, 36, '#101830', INK, 4, 10);
    for (const [v, colour] of [[squad.foe, '#ffffff'], [k, '#d8455a']]) if (v * 372 > 4) rect(mid - 186, 54, v * 372, 28, colour, null, 0, 7);
    label(Math.max(1, Math.ceil(k * 100)) + '%', mid, 69, 27, '#ffffff', INK, 5);
  } else {
    // How far through the stage you are, with the big one waiting at the end
    const long = 300;
    const x0 = mid - long / 2;
    const left = V.targets.reduce((a, t) => a + t.hp / t.max, 0) / V.size;
    const done = V.step === 3 ? 1 : clamp((V.step + 1 - left) / 3, 0, 1);
    rect(x0, 34, long, 20, '#101830', INK, 4, 9);
    if (done * (long - 8) > 4) rect(x0 + 4, 38, done * (long - 8), 12, '#ffcd51', null, 0, 5);
    for (let i = 1; i < 3; i++) dot(x0 + (long * i) / 3, 44, 9, done >= i / 3 ? '#ffcd51' : '#33436e', INK, 4);
    const X = x0 + long + 6;
    dot(X, 44, 24, V.step === 3 ? '#e8505f' : '#7c3550', INK, 5);
    // A skull: it says who is waiting without a word
    oval(X, 40, 13, 11, '#fff3dc');
    rect(X - 7, 46, 14, 9, '#fff3dc', null, 0, 3);
    for (const d of [-5, 5]) dot(X + d, 41, 3.6, '#3a1626');
  }
  c.restore();
}

// ---------- Effects ----------
let clock = 0; // seconds of visible time. It slows for a first Double Act.
let slow = 0;
let fx = [];
let later = [];
let shake = 0;
const add = (life, draw, front2 = true) => fx.push({ at: clock, life, draw, front: front2 });
const after = (s, fn) => later.push({ at: clock + s, fn });
const banners = [];
function float(x, y, text, size, col, life = 0.75) {
  const n = fx.filter((f) => f.word).length;
  if (n > 16) return;
  add(life, (r) => {
    c.save();
    c.globalAlpha = Math.min(1, 3 * (1 - r));
    label(text, x, y - 46 * r, size * (r < 0.12 ? 0.7 + r * 3 : 1.06), col, INK, size / 5);
    c.restore();
  });
  fx.at(-1).word = true;
}
function burst(x, y, r, col = '#ffb347') {
  shake = Math.max(shake, 5);
  add(0.42, (k) => {
    c.save();
    c.globalAlpha = 1 - k;
    glow(x, y, r * (1.1 + k), col + 'cc');
    dot(x, y, r * (0.35 + 0.65 * k), null, '#fff3b0', 9 * (1 - k) + 1);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + x;
      dot(x + Math.cos(a) * r * k * 1.1, y + Math.sin(a) * r * k * 0.8, 9 * (1 - k), i % 2 ? '#ff7a2c' : '#ffd257', INK, 2);
    }
    c.restore();
  });
}
// Coins and scrap leap out of a zombie, then fly up to the counters
function loot(x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    const vx = (Math.random() - 0.35) * 260;
    const vy = -190 - Math.random() * 170;
    const wait = 0.36 + Math.random() * 0.2 + i * 0.03;
    const goal = counterAt(kind);
    const f = (k, life) => {
      const s = k * life;
      let X = x + vx * Math.min(s, wait);
      let Y = Math.min(y + 40, y - 40 + vy * Math.min(s, wait) + 520 * Math.min(s, wait) ** 2);
      if (s > wait) {
        const q = ((s - wait) / (life - wait)) ** 2;
        X += (goal[0] - X) * q;
        Y += (goal[1] - Y) * q;
      }
      if (kind === 'money') {
        dot(X, Y, 10, '#ffcd44', INK, 3);
        dot(X - 2, Y - 2, 4.4, '#fff394');
      } else {
        path(`M${X - 9} ${Y - 5}L${X} ${Y - 10}L${X + 9} ${Y - 5}V${Y + 5}L${X} ${Y + 10}L${X - 9} ${Y + 5}Z`, '#73dfcc', INK, 3);
        dot(X, Y, 3.4, '#14524d');
      }
    };
    const life = wait + 0.42;
    add(life, (k) => f(k, life));
    after(life, () => bump(kind));
  }
}
function counterAt(kind) {
  const a = field.getBoundingClientRect();
  const b = el(kind).getBoundingClientRect();
  return [((b.left + b.width / 2 - a.left) / a.width) * W, -20];
}
function bump(id) {
  const n = el(id);
  n.classList.remove('bump');
  void n.offsetWidth;
  n.classList.add('bump');
}
function gearDrop(item, x, y) {
  const col = tones[item.r];
  const pic = gearIcon(item);
  const big = item.r >= 3;
  add(big ? 2.4 : 1.3, (k) => {
    const hop = Math.abs(Math.sin(Math.min(1, k * 2.4) * PI)) * 60;
    c.save();
    c.globalAlpha = Math.min(1, 6 * (1 - k));
    if (big) {
      const w = 34 + Math.sin(clock * 9) * 5;
      const g = c.createLinearGradient(0, 0, 0, y);
      g.addColorStop(0, col + '00');
      g.addColorStop(1, col + 'dd');
      c.fillStyle = g;
      c.fillRect(x - w, 0, w * 2, y);
      c.fillStyle = '#ffffff66';
      c.fillRect(x - w * 0.3, 0, w * 0.6, y);
      oval(x, y, 62, 14, col + '66', col, 4);
    }
    c.drawImage(pic, x - 58, y - 64 - hop, 116, 57);
    label(big ? C.rarities[item.r].toUpperCase() + '!' : item.name, x, y - 78 - hop, big ? 34 : 22, col, INK, 6);
    c.restore();
  });
  if (big) {
    slow = Math.max(slow, 0.35);
    tune(item.r >= 4 ? [523, 659, 784, 1047, 1319] : [523, 659, 784]);
  } else beep(620, 0.08, 0.03);
}
function topple(z, sideways) {
  const spin = sideways ? 3.4 : 1.5;
  const fly = sideways ? 260 : 24;
  const goggles = V.training[2].level >= 25 && z.crit;
  add(0.5, (r) => {
    if (r >= 1) return;
    c.save();
    c.globalAlpha = 1 - r * r;
    c.translate(z.x + fly * r, z.y + 9 * r - (sideways ? 150 * Math.sin(r * PI) : 0));
    c.rotate(spin * r);
    NS.zombie(z.k, 0, 0, { time: clock, scale: z.size, phase: 0, hp: z.b ? 1 : 0, flash: 0, look: z.look });
    c.restore();
  }, false);
  if (goggles)
    add(0.7, (r) => local(z.x + 90 * r, z.y - 110 - 130 * r + 210 * r * r, 1.1, 7 * r, () => {
      for (const x of [-9, 9]) dot(x, 0, 9, '#37ebda', INK, 3.4);
    }));
}
function banner(text, sub, col, life = 1.5, who = null) {
  banners.length = 0;
  banners.push({ text, sub, col, life, who, at: clock });
}
function drawBanner() {
  const b = banners[0];
  if (!b) return;
  const r = (clock - b.at) / b.life;
  if (r >= 1) return banners.pop();
  const k = Math.min(1, r * 9) * Math.min(1, (1 - r) * 7);
  // Along the bottom, where nobody stands and nothing has to be read
  const y = run ? 118 : H - 50;
  c.save();
  c.globalAlpha = k;
  const mid = W / 2 + (1 - Math.min(1, r * 7)) * 90;
  const wide = Math.min(W * 0.46, 330);
  path(`M${mid - wide} ${y - 38}L${mid + wide + 26} ${y - 44}L${mid + wide} ${y + 34}L${mid - wide - 26} ${y + 40}Z`, '#101830ee', b.col, 4);
  if (b.who) {
    c.save();
    c.beginPath();
    c.rect(mid - wide - 26, y - 62, 160, 98);
    c.clip();
    drawRecruit(b.who, mid - wide + 40, y + 66, { scale: 1.08, aim: [mid + 900, y], time: clock });
    c.restore();
  }
  const x = b.who ? mid + 52 : mid;
  label(b.sub, x, y - 14, 21, '#cfd9f5', INK, 4);
  label(b.text, x, y + 20, 37, b.col, INK, 7);
  c.restore();
}

// ---------- What each ability looks like ----------
const spots = (ids) => ids.map(inLine).filter(Boolean);
function lob(x, y, z, art, land, time = 0.4) {
  const [X, Y] = [z.x, z.y - 40];
  add(time, (r) => local(x + (X - x) * r, y + (Y - y) * r - 150 * Math.sin(r * PI), 0.8, r * 9, art));
  after(time, () => land(X, Y));
}
const parcel = () => {
  rect(-20, -15, 40, 30, '#b57a45', INK, 4, 3);
  line('M-18 0H18M0 -13V13', '#ffe98a', 4);
  rect(5, -11, 10, 9, '#d8413a', INK, 2);
};
function walkBy(draw, time, from = -140, to = W + 160) {
  add(time, (r) => draw(from + (to - from) * r));
}
const passes = { car: 1.0, geoffrey: 2.0 };
const passDelay = (id, x) => ((x + 140) / (W + 300)) * passes[id];
const casts = {
  bell(){tune([740,990],.12);add(.8,k=>{for(let j=0;j<3;j++)oval(W*(.42+k*.48)-40*j,HERO.y-50,12+20*k,25+125*k,'#ffffee12','#ffdc68',5)})},
  stamp(){boom();add(.75,k=>local(W*.72,HERO.y-170+110*Math.min(1,k*5),1.8-k,-.2,()=>{rect(-62,-18,124,36,'#fff0c4','#ce355c',4,4);label('DUE NOW',0,7,24,'#ce355c')}))}
  ,
  grenade(e) {
    beep(300, 0.15, 0.04);
    for (const z of spots(e.targets).slice(0, 1)) lob(HERO.x + 46, HERO.y - 90, z, abilityArt.grenade, (x, y) => (burst(x + 30, y, 120), boom()));
  },
  freeze() {
    tune([1568, 1319, 1047], 0.05);
    iceRing(HERO.x + 80);
  },
  sentry() {
    beep(520, 0.12, 0.05, 'square');
  },
  car() {
    beep(110, 0.9, 0.08, 'sawtooth', 0, 1.7);
    walkBy((x) => carArt({ foot: () => HERO.y + 34, scale: 0.95, time: clock }, { x, lane: 0 }), passes.car);
    after(0.5, () => (shake = 7));
  },
  flare(e) {
    beep(500, 0.4, 0.05, 'triangle', 0, 2.6);
    const z = inLine(e.target);
    if (z) lob(HERO.x + 46, HERO.y - 90, z, () => (glow(0, 0, 40, '#ff5a3c'), dot(0, 0, 9, '#fff3b0', '#ff5a3c', 5)), () => {}, 0.3);
  },
  geoffrey(e) {
    tune([392, 330, 392], 0.12);
    const veil = pairOn('geoffrey');
    walkBy((x) => {
      const y = HERO.y + 30;
      palSprite('ceo', x, y, 1.9, clock);
      if (veil) {
        c.save();
        c.globalAlpha = 0.45;
        path(`M${x + 4} ${y - 76}Q${x + 31} ${y - 87} ${x + 56} ${y - 74}L${x + 60} ${y - 34}H${x + 2}Z`, '#ffcf4d', INK, 3);
        c.restore();
        path(`M${x - 8} ${y - 72}Q${x + 29} ${y - 90} ${x + 67} ${y - 72}Q${x + 29} ${y - 61} ${x - 8} ${y - 72}Z`, '#f7f4ea', INK, 3.6);
        swarm(x - 70, y - 84, 12);
      }
    }, passes.geoffrey);
  }
};
let lastRing = -9;
function iceRing(x) {
  if (clock - lastRing < 0.8) return;
  lastRing = clock;
  add(0.7, (r) => {
    c.save();
    c.globalAlpha = 0.75 * (1 - r);
    oval(x + 260 * r, HERO.y - 10, 80 + 520 * r, 26 + 90 * r, '#9be9ff22', '#c9f4ff', 5 * (1 - r) + 1);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 - 0.9;
      dot(x + 260 * r + Math.cos(a) * (80 + 520 * r), HERO.y - 20 + Math.sin(a) * (26 + 90 * r), 6, '#ffffff');
    }
    c.restore();
  });
}
function swarm(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = clock * (5 + (i % 4)) + i * 2.1;
    const X = x + Math.cos(a) * (20 + (i % 5) * 9);
    const Y = y + Math.sin(a * 1.3) * (16 + (i % 3) * 10);
    oval(X, Y - 4, 4, 2.6, '#ffffffcc');
    oval(X, Y, 5.4, 3.8, '#ffce3a', INK, 1.8);
  }
}
const actArt = {
  encore(){after(2,()=>casts.bell())},
  arrears(){for(let i=0;i<5;i++)add(1.2,k=>local(W*(.55+i*.08),HERO.y-250+k*300,1,i+k*4,()=>{rect(-12,-18,24,36,'#ffffed',INK,2,1);seg(-8,-7,8,-7,'#b73559',3)}))},
  recorded_delivery(e) {
    const from = mateAt('alf');
    const zs = line2.filter((z) => !z.gone && z.x < W);
    [0, 2, 4].forEach((n, i) => {
      const z = zs[Math.min(n, zs.length - 1)];
      if (z) after(i * 0.12, () => lob(from[0] + 30, from[1] - 70, z, parcel, (x, y) => (burst(x, y, 92, '#ff6f61'), boom()), 0.45));
    });
  },
  hard_scoop() {},
  live_wire() {},
  roadside_assistance() {
    after(0.9, () => {
      burst(wreckX(), HERO.y - 20, 90);
      boom();
    });
  },
  opening_night() {},
  industrial_relations() {}
};
const wreckX = () => W * 0.62;
const pairOn = (id) => !!byId(V.abilities, id)?.act;
const mateAt = (id) => MATES[Math.max(0, V.crew.indexOf(id))];
// Things that last a few seconds are drawn from the core's own timers
function lasting(t) {
  const f = V.effects;
  const left = (k) => (f[k] || 0) - V.play;
  const z = line2.find((q) => !q.gone);
  if (left('sentry') > 0) {
    turretArt({ scale: 0.8, time: t }, { x: HERO.x + 96, y: HERO.y + 62, aim: z ? Math.atan2(z.y - 80 - HERO.y - 25, z.x - HERO.x - 96) : 0, cool: t % 0.2 < 0.08 ? 0.2 : 0, left: 30 });
    if (z && t % 0.2 < 0.09) tracer(HERO.x + 130, HERO.y + 22, ...chest(z), '#57caff', 0.9);
    if (f.wire) {
      const [x, y] = mateAt('kit');
      path(`M${x + 26} ${y - 22}Q${x + 80} ${(y + HERO.y) / 2 + 50} ${HERO.x + 88} ${HERO.y + 50}`, null, INK, 7);
      path(`M${x + 26} ${y - 22}Q${x + 80} ${(y + HERO.y) / 2 + 50} ${HERO.x + 88} ${HERO.y + 50}`, null, '#ff8a3c', 3);
    }
  }
  if (left('wreck') > 0 && left('wreck') < 3300) {
    const x = wreckX();
    const y = HERO.y + 34;
    local(x, y, 1, 0.05, () => yardArt.mo());
    turretArt({ scale: 0.8, time: t }, { x: x + 30, y: y - 50, aim: z ? Math.atan2(z.y - 80 - y + 82, z.x - x - 30) : 0, cool: t % 0.16 < 0.06 ? 0.2 : 0, left: 30 });
    if (z && t % 0.16 < 0.08) tracer(x + 62, y - 84, ...chest(z), '#ff8a5c', 0.9);
  }
  const marked = left('flare') > 0 && inLine(f.mark);
  if (marked && !marked.gone) {
    const [x, y] = chest(marked);
    if (f.follow) {
      c.save();
      c.globalAlpha = 0.3;
      path(`M${x - 30} -10H${x + 30}L${x + 78} ${marked.y + 12}H${x - 78}Z`, '#fff3b0', null);
      c.restore();
      oval(x, marked.y + 8, 78, 16, '#fff3b055', '#ffe570', 3);
    }
    local(x, y - 74 + Math.sin(t * 7) * 5, 1, 0, () => path('M-15 -15H15L0 12Z', '#ff5a3c', INK, 4));
  }
  if (left('bees') > 0) {
    const b = [...line2].filter((q) => !q.gone).sort((p, q) => (q.b ? 1 : 0) - (p.b ? 1 : 0) || q.hp - p.hp)[0];
    if (b) swarm(b.x, b.y - 90, 18);
  }
}

// ---------- What happened, told as pictures ----------
const crewShots = {};
const critTiers={critical:1,double:2,triple:3,mega:4};
const heroKinds = new Set(['double','triple','mega','shot', 'burst', 'shove', 'critical']);
const reveals = []; // cards that wait their turn
const unseen = new Set(); // first Double Acts that happened while you could not see them
let gain = null;
let lastNumber = 0;
let lastClear = -9;
let row = 0; // place in a run of kills from the same shot, so they fall one after another
const news = new Set(['catalyst', 'record', 'recruit', 'abilityReady', 'abilityLevel', 'promoted', 'drop', 'yardItem', 'clue']);
// Everything the core reports comes through here once, whoever asked for it
function tell(events) {
  const covered = document.hidden || modal.open || !!run;
  if (events.some((e) => e.type === 'firstDoubleAct')) for (const e of events) if (e.type === 'doubleAct') e.first = true;
  // One label per attack. Each hit still flashes and animates independently.
  if (!covered && settings.numbers === 'on') {
    const labels = new Map();
    for (const e of events) if (e.type === 'damage') {
      const key = [e.at, e.source, e.kind, e.unit].join('/');
      const first = labels.get(key);
      if (!first) labels.set(key, e);
      else {
        first.totalHit = (first.totalHit ?? first.amount) + e.amount;
        e.hideLabel = true;
      }
    }
  }
  row = 0;
  for (const e of events) {
    if (!covered) {
      if (e.type === 'doubleAct' && !e.first && unseen.delete(e.id)) {
        e.first = true;
        show({ ...e, type: 'firstDoubleAct' });
      }
      happen(e);
      continue;
    }
    if (e.type === 'firstDoubleAct') unseen.add(e.id);
    else if (e.type === 'drop') continue;
    else if (news.has(e.type)) show(e);
  }
}
function happen(e) {
  const pass = passes[e.kind];
  const z = e.target === null ? null : inLine(e.target);
  const hurt = e.type === 'damage' || e.type === 'kill';
  const wait = !hurt ? 0 : pass ? passDelay(e.kind, z?.x ?? W / 2) : e.kind === 'grenade' ? 0.4 : e.kind === 'recorded_delivery' ? 0.55 : Math.min(row, 9) * 0.042;
  if (e.type === 'kill' && !pass) row++;
  if (wait) {
    if (z && e.type === 'kill') z.doomed = true;
    return after(wait, () => show(e));
  }
  show(e);
}
function show(e) {
  const z = e.target === null ? null : inLine(e.target);
  switch (e.type) {
    case 'damage': {
      if (!z || z.x > W + 30) break;
      z.flash = 0.09;
      const [x, y] = chest(z);
      const y0 = y - (z.b ? 60 : 34);
      if (e.source === 'hero' && heroKinds.has(e.kind)) {
        const tier=critTiers[e.kind]||0;z.crit = tier>0;
        if (e.kind === 'shove' || (V.training[0].level >= 25 && e.kind !== 'shot')) if (!z.b) z.push = Math.min(26, z.push + 14);
        if (e.kind === 'burst') for (const a of [-14, 14]) add(0.14, (r) => tracer(...muzzle(), x, y + a, '#ffe570', 1 - r, 4));
        // What the shots were worth, not only the health that was left to take
        if (!e.hideLabel && settings.numbers === 'on' && clock - lastNumber > (z.crit ? 0.14 : 0.22)) {
          lastNumber = clock;
          float(Math.min(W - 72, x + (Math.random() - 0.3) * 40), y0, small(e.totalHit ?? e.worth,e.unit)+['','!','!!','!!!',' ✦'][tier],25+4*tier,['#f1f6ff','#ffd448','#ff932a','#ff4966','#ce7dff'][tier]);
        }
      } else if (e.source === 'hero' || e.kind !== 'shot') {
        const who = { grenade: '#ffb347', car: '#ff8a78', geoffrey: '#fff7da', sentry: '#8fd8ff', recorded_delivery: '#ff8d7a', arc: '#ffe98a', wreck: '#ff8a5c', bees: '#ffce3a' }[e.kind] || '#fff7da';
        if (e.kind === 'arc') {
          const lead = leader();
          if (lead) add(0.18, () => zap(chest(lead), [x, y]));
        }
        if (!e.hideLabel && settings.numbers === 'on' && (!['sentry', 'wreck', 'bees'].includes(e.kind) || Math.random() < 0.5)) float(Math.min(W - 72, x + 16), y0 - 35, small(e.totalHit ?? e.amount,e.unit), ['sentry', 'wreck', 'bees', 'arc'].includes(e.kind) ? 23 : 36, who);
      } else crewShots[e.source] = { at: clock, x, y };
      break;
    }
    case 'kill': {
      if (!z || z.gone) break;
      z.gone = true;
      line2.splice(line2.indexOf(z), 1);
      if (z.x < W + 60) {
        topple(z, e.kind === 'car' || e.kind === 'geoffrey');
        // How each gun shows off when it is far too strong for them
        if (V.stats.power > V.goal * 6 && fx.length < 90) overkill(z);

      }
      if (z.b) {
        burst(z.x, z.y - z.tall / 2, z.boss ? 170 : 110);
        if (clock - lastClear > 3) boom();
        shake = z.boss ? 12 : 6;
        if (z.boss) {
          if (newFace) banner('SHIFT SAVED', z.name.toUpperCase() + ' IS DOWN', '#ffe570', 1.8);
          cheer = clock + 2.2;
        }
      }
      break;
    }
    case 'signature': signature(e.id); break;
    case 'cast':
      casts[e.id]?.(e);
      break;
    case 'doubleAct': {
      const r = byId(C.recruits, e.source);
      actArt[e.id]?.(e);
      if (S.seen.includes(e.id) && !e.first) float(mateAt(r.id)[0] + 60, mateAt(r.id)[1] - 128, byId(C.acts, e.id).name.toUpperCase() + '!', 24, tones[r.rarity], 1.3);
      break;
    }
    case 'firstDoubleAct': {
      const r = byId(C.recruits, e.source);
      slow = 2.2;
      banner(byId(C.acts, e.id).name.toUpperCase(), 'FIRST DOUBLE ACT • ' + r.name.toUpperCase(), tones[r.rarity], 2.1, r.id);
      tune([392, 523, 659, 784, 1047], 0.09);
      break;
    }
    case 'chill': {
      iceRing(inLineFront());
      break;
    }
    case 'catalyst':
      if (!modal.open && !document.hidden && !run) {
        banner('BREAKTHROUGH READY', 'ALL THREE JOBS DONE FOR ' + C.ranks[e.rank].name.toUpperCase(), tones[e.rank], 3);
        tune([440, 659, 880, 1319, 1760], .12);
        toast('Breakthrough ready', 'Fight to become ' + C.ranks[e.rank].name, tones[e.rank], inspectVial);
      }
      break;
    case 'coins':
    case 'salvage':
      if (fx.length < 70) loot(Math.min(W - 70, z?.x || inLineFront()), (z?.y || HERO.y) - 40, e.type === 'coins' ? 'money' : 'scrap', e.first ? 9 : z?.b ? 5 : 1);
      break;
    case 'drop':
      gearDrop(e.item, Math.min(W - 130, inLineFront() + 40), HERO.y + 30);

      break;
    case 'multi':
      if (e.kills >= 4 && e.source === 'hero' && clock - lastMulti > 1.6) {
        lastMulti = clock;
        after(0.16, () => float(W * 0.72, HERO.y - 190, e.kills + ' IN ONE GO!', 34, '#ffe570', 0.9));
      }
      break;
    case 'patrol':

      break;
    case 'failed': {
      const who = bigOne(e.stage).name;
      const left = Math.max(1, Math.ceil(e.left * 100));
      const many = e.zombies === 1 ? '1 ZOMBIE' : e.zombies + ' ZOMBIES';
      banner(e.step < 3 ? 'OVERRUN' : left <= 25 ? 'SO CLOSE!' : 'YOU WENT DOWN', e.step < 3 ? 'WAVE ' + (e.step + 1) + ' • ' + many + ' LEFT' : who.toUpperCase() + ' HAD ' + left + '% LEFT', '#ffb347', 3.4);
      // Once the banner has gone, so they never sit on top of each other
      const need = Math.max(1, Math.ceil((e.need - 1) * 100));
      after(3.5, () => say(e.first ? 'You ran out of health. About ' + need + '% stronger would have won it. Nothing is lost.' : 'That stage was too much. Back to an easier one. Nothing is lost.'));
      tune([392, 330, 262], 0.12);
      break;
    }
    case 'spared':
      float(HERO.x + 60, HERO.y - 190, e.id.toUpperCase() + '!', 40, '#ffe570', 1.8);
      tune([523, 784, 1047], 0.08);
      break;
    case 'lastStand':
      float(HERO.x + 110, HERO.y - 185, 'LAST STAND!', 40, '#ffe570', 1.8);
      beep(140, 0.5, 0.07, 'sawtooth', 0, 1.8);
      break;
    case 'stage':
      if (e.cleared) {

        // Racing through easy stages should feel like racing, not like reading
        if(e.cleared%100===0){
          const ch=NSCore.chapter(e.stage);
          banner(ch.name.toUpperCase(),'CHAPTER '+ch.number+' • STAGE '+e.stage,sky[(ch.number-1)%10],3);
          tune([392,523,659,784,1047],.12);
        }else if (e.cleared % 10 === 0) after(1.2, () => banner('OFF TO ' + places[placeOf(e.stage)][1].toUpperCase(), 'STAGE ' + e.stage, '#81f2da', 1.6));
        else if (clock - lastClear > 6) banner('STAGE ' + e.cleared + ' CLEARED', 'KEEP PUSHING', '#a8f060', 1.2);
        else bump('location');
        if (clock - lastClear > 1) tune([523, 659, 784], 0.08);
        lastClear = clock;
      } else {
        const who = bigOne(e.stage).name;
        say('Stronger now. Back to stage ' + e.stage + ' for ' + who + '.');
      }
      break;
    case 'levelUp':
      float(HERO.x + 20, HERO.y - 170, 'LEVEL ' + e.level, 38, '#81f2da', 1.4);
      tune([659, 880], 0.08);
      break;
    case 'milestone': {
      const m = byId(C.milestones, e.id);
      banner(m.name.toUpperCase() + ' ' + e.level, e.level === 25 ? 'NEW: ' + m.effect.toUpperCase() : 'EVEN STRONGER', '#ffe570', 2.4);
      tune([523, 659, 784, 1047]);
      break;
    }
    case 'bossStart':
      // Only somebody new gets an introduction
      newFace = e.stage > V.cleared;
      if (!newFace || (clock - lastClear < 5 && e.stage % 10)) break;
      banner(bigOne(e.stage).name.toUpperCase(), e.stage % 10 ? 'SOMEBODY BIG IS COMING' : 'BOSS • STAGE ' + e.stage, '#ff5f7a', 1.7);
      beep(90, 0.9, 0.1, 'sawtooth', 0, 0.6);
      break;
    case 'crewDown':
      float(mateAt(e.id)[0] + 40, mateAt(e.id)[1] - 110, byId(C.recruits, e.id).name.toUpperCase() + ' IS DOWN!', 26, '#ff8d7a', 1.6);
      beep(240, 0.4, 0.06, 'sawtooth', 0, 0.4);
      break;
    case 'clue': {
      const r = byId(C.recruits, e.id);
      if (e.index < 3) toast('Search update', r.clues[e.index], '#ffe570', () => openPoster(r.id));
      break;
    }
    case 'yardItem': {
      const y = byId(C.yard, e.id);
      newYard = { id: e.id, at: clock };
      if (y && e.id !== 'noticeboard') toast('New in the yard', y.name, '#a8f060');
      if (e.id === 'noticeboard') toast('Missing Persons', 'A noticeboard has gone up. Somebody is out there.', '#ffe570', () => tab('board'));
      break;
    }
    case 'recruit':
      reveals.push(() => meet(e.id));
      break;
    case 'abilityReady':
      if (!known.has(e.id)) reveals.push(() => learn(e.id));
      break;
    case 'record':
      after(document.hidden || modal.open || run ? 0 : 0.5, () => snapped(e.id));
      break;
    case 'abilityLevel':
      toast(byId(C.abilities, e.id).name, 'Now level ' + e.level, tones[byId(C.abilities, e.id).rarity], () => tab('abilities'));
      break;
    case 'promoted':
      cheer = clock + 5;
      reveals.push(() => rankCard(e.rank));
      break;
    case 'returned':
      returned = e;
      break;
  }
}
let newFace = false;
let lastMulti = -9;
function overkill(z) {
  const [x, y] = chest(z);
  const w = V.kit[0].w;
  const col = accents[w];
  if (w === 4) burst(x, y, 70, '#a7ff6a');
  else if (w === 3) add(0.22, (r) => tracer(x - 120, y, W, y, col, 1 - r, 9 * (1 - r)));
  else if (w === 2) for (const a of [-0.5, 0, 0.5]) add(0.2, (r) => tracer(x, y, x + Math.cos(a) * 150, y + Math.sin(a) * 150, col, 1 - r, 5));
  else
    add(0.35, (r) => {
      c.save();
      c.globalAlpha = 1 - r;
      dot(x, y, 24 + 62 * r, null, col, 8 * (1 - r) + 1);
      c.restore();
    });
}
let newYard = null;
let cheer = 0;
let returned = null;

const known = new Set();
const inLineFront = () => Math.min(W - 60, leader()?.x ?? W * 0.6);
function zap(a, b) {
  const pts = [a];
  for (let i = 1; i < 6; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / 6 + (Math.random() - 0.5) * 26, a[1] + ((b[1] - a[1]) * i) / 6 + (Math.random() - 0.5) * 30]);
  pts.push(b);
  const d = 'M' + pts.map((p) => p.map(Math.round).join(' ')).join('L');
  c.save();
  c.lineJoin = 'round';
  for (const [col, w] of [['#ffb033', 9], ['#fffbe0', 4]]) {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  c.restore();
}

// ---------- The yard behind you ----------
const yardSpots = { pip:[485,249,.69],sid:[550,236,.62], alf: [298, 246, 0.6], dot: [198, 232, 0.6], kit: [30, 232, 0.55], mo: [100, 226, 0.6], nell: [338, 232, 0.62], bea: [262, 244, 0.52] };
const buildArt = {
  watchtower(t) {
    for (const x of [-22, 22]) rect(x - 4, -96, 8, 98, '#8a5a32', INK, 3.4);
    path('M-20 -10L20 -48M20 -10L-20 -48', null, INK, 8);
    path('M-20 -10L20 -48M20 -10L-20 -48', null, '#b57a45', 3.6);
    rect(-32, -122, 64, 30, '#b57a45', INK, 4, 2);
    path('M-40 -148L0 -172L40 -148Z', '#d8413a', INK, 4);
    for (const x of [-26, 26]) seg(x, -146, x, -122, INK, 5);
  },
  floodlight(t) {
    seg(0, 0, 0, -120, INK, 10);
    seg(0, 0, 0, -120, '#8491ae', 5);
    local(0, -122, 1, 0.4, () => {
      c.save();
      c.globalAlpha *= 0.13;
      path('M14 -10L420 -70V170L14 14Z', '#fff7c0', null);
      c.restore();
      rect(-16, -15, 32, 30, '#58677f', INK, 4, 4);
      rect(12, -12, 8, 24, '#fff3b0', INK, 3, 2);
    });
  },
  noticeboard() {
    for (const x of [-34, 34]) rect(x - 4, -40, 8, 42, '#8a5a32', INK, 3.2);
    rect(-46, -92, 92, 58, '#c79a5e', INK, 4.4, 3);
    C.recruits.forEach((r, i) => {
      const p = byId(V.posters, r.id);
      const x = -29 + (i % 3) * 29;
      const y = -77 + Math.floor(i / 3) * 27;
      local(x, y, 1, [-0.08, 0.05, -0.03, 0.06, -0.05, 0.08][i], () => {
        rect(-10, -11, 20, 22, p.found ? '#fffdf5' : '#e9dcb8', INK, 2, 1);
        rect(-6.5, -8, 13, 11, p.found ? '#7fb2e8' : '#a89a72');
        dot(0, -11, 2.4, p.pinned ? '#ff3b3b' : '#8f8465', INK, 1.2);
      });
    });
  }
};
function drawYard(t) {
  const have = new Set(V.yard);
  const pop = (id) => (newYard?.id === id ? Math.min(1, (clock - newYard.at) * 2.4) : 1);
  const put = (id, x, y, s, fn) => {
    if (!have.has(id)) return;
    const k = pop(id);
    local(x, y, s * (k < 1 ? 0.4 + 0.75 * k : 1), 0, () => fn(t));
  };
  put('watchtower', 36, 236, 0.86, buildArt.watchtower);
  put('floodlight', 330, 232, 0.92, buildArt.floodlight);
  for (const r of [...C.recruits].sort((a, b) => yardSpots[a.id][1] - yardSpots[b.id][1])) put(r.prop, ...yardSpots[r.id], yardArt[r.id]);
  put('noticeboard', 392, 250, 0.72, buildArt.noticeboard);
}
// The yard hardly moves, so it is drawn a few times a second onto its own layer
const yardLayer = document.createElement('canvas');
let yardAt = -1;
let yardFor = '';
function yardView(t) {
  const key = W + V.yard.join() + V.posters.map((p) => [p.found, p.pinned]).join();
  const popping = newYard && t - newYard.at < 0.5;
  if (key !== yardFor || popping || t - yardAt > 0.3 || t < yardAt) {
    const fresh = key !== yardFor;
    yardFor = key;
    yardAt = t;
    const old = c;
    try {
      if (fresh) c = setup(yardLayer, 800, 270, 1.5);
      else {
        c = yardLayer.getContext('2d');
        c.clearRect(0, 0, 800, 270);
      }
      drawYard(t);
    } finally {
      c = old;
    }
  }
  c.drawImage(yardLayer, 0, 0, 800, 270);
}
function fenceFront() {
  if (!V.yard.includes('fence')) return;
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 38;
    rect(x, 398, 11, 44, '#b57a45', INK, 3.4, 2);
    path(`M${x} 399L${x + 5.5} 389L${x + 11} 399Z`, '#d9a866', INK, 3);
  }
  rect(0, 412, 336, 8, '#d9a866', INK, 3);
}

// ---------- Drawing one frame of the shift ----------
let shot = 0;
let aim = [900, 260];
const muzzle = () => {
  const g = tool(V.kit[0]);
  const a = Math.atan2(aim[1] - HERO.y + 54 * HERO.s, aim[0] - HERO.x);
  return [HERO.x + g.length * HERO.s * Math.cos(a), HERO.y - 53 * HERO.s + g.length * HERO.s * Math.sin(a)];
};
function sand(x, y, s) {
  for (let i = 0; i < 3; i++)
    local(x, y + i * 56, s, 0, () => {
      bag(0, 6, 0.03, 1.15, i);
      bag(0, -11, -0.04, 1.12, (i + 1) % 3);
    });
}
function draw(dt) {
  const t = clock;
  c = ctx2;
  c.save();
  if (shake > 0.3 && settings.shake !== 'off') c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6);
  shake *= Math.max(0, 1 - dt * 9);
  backdrop(H, t);
  const season=(V.chapter.number-1)%10;
  if(season){
    c.save();
    const hue=sky[season];
    const haze=c.createLinearGradient(0,0,0,H);
    haze.addColorStop(0,hue+'52');haze.addColorStop(.7,hue+'08');haze.addColorStop(1,hue+'21');
    c.fillStyle=haze;c.fillRect(0,0,W,H);
    for(let j=0;j<14;j++){
      const x=(j*83+t*(season%2?13:23))%W,y=(H*50+43*j+t*(season%2?-25:34))%H;
      dot(x,y,1+j%3,hue+'9a');
    }
    c.restore();
  }
  // The yard is their camp. They pass it again and again
  const camp = ((((60 - scroll) % 1920) + 1920 + 900) % 1920) - 900;
  if (camp < W) local(camp, skyLine() - 96, 0.72, 0, () => yardView(t));
  const gunOf = tool(V.kit[0]);
  const lead = leader();
  if (lead) {
    const [x, y] = chest(lead);
    aim = [aim[0] + (Math.min(W + 40, x) - aim[0]) * Math.min(1, dt * 14), aim[1] + (y - aim[1]) * Math.min(1, dt * 14)];
  }
  const before = Math.floor(shot);
  // Faster than ten shots a second reads as a flicker, not as shooting
  shot += dt * Math.min(10, V.stats.shots);
  const f = shot % 1;
  if (Math.floor(shot) !== before) beep([460, 300, 125, 195, 100][V.kit[0].w], 0.06, 0.018);
  const hot = V.boost > 0;
  const glowCol = tones[V.rank];
  const list = line2.filter((z) => z.x < W + 100).map((z) => ({ y: z.y, f: () => drawZombie(z, t) }));
  for (const e of fx) if (!e.front) list.push({ y: HERO.y + 1, f: () => e.draw(clamp((t - e.at) / e.life, 0, 1)) });
  V.crew.forEach((id, i) => {
    if (!id) return;
    const [x, y] = MATES[i];
    const r = byId(C.recruits, id);
    const s = crewShots[id];
    const kick = s ? Math.max(0, 0.1 - (t - s.at)) : 0;
    list.push({
      y,
      f: () => {
        const size = 0.92 * depth(y);
        castShade(x, y, size);
        oval(x, y + 3, 36, 9, '#12203a88', tones[r.rarity], 4);
        if (V.down.includes(id)) {
          c.save();
          c.translate(x + 40, y - 6);
          c.rotate(-1.45);
          drawRecruit(id, 0, 0, { scale: size, aim: [600, 0], time: t });
          c.restore();
          for (let k = 0; k < 3; k++) label('★', x - 40 + Math.cos(t * 4 + k * 2.1) * 26, y - 46 + Math.sin(t * 4 + k * 2.1) * 9, 17, '#ffe570', INK, 3);
          return;
        }
        const hop = cheer > t ? Math.abs(Math.sin(t * 9 + i)) * 16 : 0;
        drawRecruit(id, x + jolt(i + 1), y - hop, { scale: size, aim: cheer > t ? [x + 200, y - 500] : aim, time: t + i, kick, step: t * 10 + i * 2, walk: stride });
      }
    });
    if (s && t - s.at < 0.12 && !V.down.includes(id)) add(0.05, () => tracer(x + 54, y - 50, s.x, s.y, tones[r.rarity], 0.55, 2.4));
  });
  const hop = cheer > t ? Math.abs(Math.sin(t * 8)) * 14 : 0;
  list.push({
    y: HERO.y,
    f: () => {
      // A light of his own, so the eye always finds him
      castShade(HERO.x, HERO.y, HERO.s);
      glow(HERO.x, HERO.y - 61, 128, '#53ffe966');
      if (V.rank) glow(HERO.x, HERO.y - 60, 96 + Math.sin(t * 2) * 7, glowCol + '55');
      if (V.rank > 1)
        for (let i = 0; i < 7; i++) {
          const k = (t * 0.45 + i / 7) % 1;
          c.save();
          c.globalAlpha = 1 - k;
          dot(HERO.x + Math.sin(i * 2.4 + t) * 62, HERO.y + 8 - k * 160, 3.6, glowCol);
          c.restore();
        }
      if (V.rank >= 5 && V.visual & 16) rankAura(HERO.x, HERO.y + 4, V.rank, t);
      const pulse = V.rank && V.visual & 1 ? 4 * Math.sin(t * 4) : 0;
      oval(HERO.x + jolt(0), HERO.y + 3, 55 + pulse, 15 + pulse * 0.3, '#12203a88', hot ? '#ffcd51' : V.rank ? glowCol : '#76e4da', 4);
      rankFX(t, hot);
      NS.survivor(HERO.x + jolt(0), HERO.y - hop, { scale: HERO.s, time: t, gun: gunOf, aim: cheer > t ? [HERO.x + 300, -300] : aim, kick: cheer > t ? 0 : 0.09 * (1 - f), step: t * 10, walk: stride, outfit });
    }
  });
  list.sort((a, b) => a.y - b.y).forEach((x) => x.f());
  const big = line2.find((z) => z.b && !z.gone);
  if (big) namePlate(big);
  versus();
  if (outfit.pal && outfit.pal !== 'none') palSprite(outfit.pal, HERO.x - 92, HERO.y + 40, 0.95, t);
  if (lead && lead.x < W + 40 && cheer <= t) {
    const col = accents[V.kit[0].w];
    tracer(...muzzle(), ...aim, col, 1 - 3 * f, 4);
    if(V.stats.projectiles>1&&f<.34){
      for(let j=1;j<=Math.min(1,V.stats.projectiles-1);j++){
       const q=line2[j];const end=q?chest(q):[aim[0],aim[1]+(j%2?1:-1)*12*j];
       tracer(...muzzle(),...end,'#7efce5',.75-f*2,3);
      }
    }
    if (V.kit[0].w === 2) for (const a of [-20, 20]) tracer(...muzzle(), aim[0] + 10, aim[1] + a, col, 0.8 - 3 * f);
    if (V.kit[0].w === 3) tracer(...aim, Math.min(W, aim[0] + 220), aim[1], col, 1 - 3 * f);
    if (V.kit[0].w === 4 && f < 0.5) {
      c.save();
      c.globalAlpha = 1 - f * 2;
      dot(aim[0], aim[1], 20 + 100 * f, '#a7ff6a33', col, 6);
      c.restore();
    }
  }
  lasting(t);
  drawNear(scroll);
  if (fade > 0) rect(0, 0, W, H, 'rgba(8,16,32,' + fade.toFixed(2) + ')');
  for (const e of fx) if (e.front) e.draw(clamp((t - e.at) / e.life, 0, 1));
  c.restore();
  drawBanner();
  fx = fx.filter((e) => t - e.at < e.life);
}

// ---------- Messages over the field ----------
let sayTimer = 0;
function say(text) {
  txt('log', text);
  el('log').hidden = false;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => (el('log').hidden = true), 5000);
}
const toasts = [];
function toast(title, text, col, fn) {
  toasts.push([title, text, col, fn]);
  if (toasts.length === 1) nextToast();
}
function nextToast() {
  const n = el('toast');
  const t = toasts[0];
  if (!t) return void (n.hidden = true);
  n.innerHTML = '';
  n.style.setProperty('--tone', t[2]);
  n.append(make('small', '', t[0]), make('span', '', t[1]));
  n.onclick = () => {
    t[3]?.();
  };
  n.hidden = false;
  beep(880, 0.12, 0.03);
  setTimeout(() => {
    toasts.shift();
    nextToast();
  }, 4600);
}

// ---------- Windows ----------
function open(title, html, wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = '<button class="close" aria-label="Close">✕</button><h2>' + title + '</h2>' + html + '<div class="row" id="actions"></div>';
  modal.querySelector('.close').onclick = shut;
  if (!S) modal.querySelector('.close').remove(); // Closing before start would leave a frozen screen.
  if (!modal.open) modal.showModal();
  modal.focus();
  modal.scrollTop = 0;
  return (text, fn, cls) => button(el('actions'), text, fn, cls);
}
function shut() {
  picked = null;
  if (run) return run.lost ? switchMode(false) : modal.close();
  modal.close();
  lastFrame = performance.now();
}
modal.oncancel = (e) => {
  e.preventDefault();
  if (S) shut();
};
modal.onclick = (e) => {
  if (e.target === modal && S && !run) shut();
};
// Every change goes through here, so the power gained can always be shown
function act(name, details = {}) {
  if (stale) return { ok: false, events: [] };
  const was = V.panel.power / calm(),previousUnit=V.panel.unit;
  const r = NSCore.act(S, name, details, now());
  refresh();
  tell(r.events);
  const diff = V.panel.power / calm() - was;
  if(r.ok&&diff>0&&was>0&&Math.floor((Math.log10(was)+previousUnit)/3)<Math.floor((Math.log10(V.panel.power/calm())+V.panel.unit)/3)){
    tune([523,784,1047,1568],.075);bump('power');
  }
  if (r.ok && ['buy', 'equip', 'best', 'promote'].includes(name) && Math.abs(diff) >= 1) {
    gain = { by: Math.round(diff + (gain && clock - gain.at < 0.9 ? gain.by : 0)), at: clock };
    const n = el('gain');
    n.textContent = (gain.by > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(gain.by),V.panel.unit);
    n.className = gain.by > 0 ? 'more' : 'less';
    clearTimeout(gain.timer);
    clearTimeout(gainTimer);
    gainTimer = setTimeout(() => (n.className = ''), 1600);
    bump('power');
  }
  if (!r.ok) {
    say(r.reason);
    beep(170, 0.12, 0.05, 'square');
  }
  paintPanels(true);
  return r;
}
let gainTimer = 0;
function refresh() {
  V = NSCore.view(S);
}
const portrait = (id, scale = 1.35, w = 170, h = 176) => drawOn(document.createElement('canvas'), w, h, () => drawRecruit(id, w * 0.42, h - 12, { scale, aim: [w * 4, h * 0.6], time: 1.2 }));
function photo(id, w = 300, h = 200) {
  const n = document.createElement('canvas');
  return drawOn(n, w, h, () => {
    c.fillStyle = '#3f5689';
    c.fillRect(0, 0, w, h);
    dot(w * 0.8, h * 0.22, 22, '#fff6d6');
    c.fillStyle = '#3f7a52';
    c.fillRect(0, h * 0.72, w, h);
    const s = h / 168;
    local(w * 0.84, h * 0.86, s * 0.62, 0, () => yardArt[id](1.2));
    NS.survivor(w * 0.24, h - 12, { scale: s * 1.08, gun: tool(V.kit[0]), aim: [w * 4, h * 0.4], time: 1.2, outfit });
    drawRecruit(id, w * 0.53, h - 10, { scale: s, aim: [w * 4, h * 0.4], time: 1.2 });
  });
}
// The most useful thing you could do about a boss who keeps winning
function advice() {
  const cheap = Math.min(...V.training.filter(t=>!t.locked).map((t) => t.cost));
  if (V.promotion) return 'You are ready for a breakthrough.';
  if (better()) return 'There is better gear in your bag.';
  if (V.coins >= cheap * 3) return 'You can afford upgrades right now.';
  const m = V.frontier.match;
  if (V.kit[0].w !== m && V.bag.some((o) => !o.s && o.w === m)) return 'A ' + C.families[m].toLowerCase() + ' does 50% more there, and you have one.';
  if (V.slots.slice(0, V.slotCount).some((x) => !x) && V.abilities.some((a) => a.level && !V.slots.includes(a.id))) return 'You have an empty ability slot.';
  if (V.crew.length < 2 && V.posters.some((q) => q.found && !V.crew.includes(q.id))) return 'Somebody is waiting to join your crew.';
  if (!V.auto) return 'Save your abilities for him.';
  return 'You are earning towards it now.';
}
// Cards wait until your hands are still, so nothing jumps in front of a tap
let touched = -9999;
addEventListener('pointerdown', () => (touched = performance.now()), true);
function nextReveal() {
  if (performance.now() - touched < 2200 || holding) return;
  if (reveals.length && !modal.open && !run && !document.hidden && banners.length === 0) reveals.shift()();
}
function meet(id) {
  const r = byId(C.recruits, id);
  const a = byId(C.acts, r.act);
  const go = open('You found ' + r.name + '!', '<div class="polaroid" id="shot"><span class="stamp">FOUND</span></div><p class="quote">“' + r.line + '”</p><p class="centre"><b style="color:' + tones[r.rarity] + '">' + C.rarities[r.rarity] + '</b> · ' + r.job + ' · ' + r.gun + '</p><div class="info pair"><span id="pic"></span><div><small>Double Act with ' + byId(C.abilities, r.ability).name + '</small><b>' + a.name + '</b><br>' + a.description + '</div></div>');
  el('shot').prepend(photo(id));
  el('shot').append(make('em', '', 'Me and ' + r.name));
  el('pic').append(abilityIcon(r.ability));
  tune([523, 659, 784, 1047, 1319], 0.1);
  go('Welcome aboard', shut, 'green');
}
function learn(id) {
  known.add(id);
  const a = byId(C.abilities, id);
  const go = open('New ability', '<div class="big" id="pic"></div><h2 class="centre" style="color:' + tones[a.rarity] + '">' + a.name + '</h2><p class="centre">' + C.rarities[a.rarity] + ' · every ' + a.cooldown / 1000 + 's</p><p class="centre">' + a.description + '</p><p class="centre">' + (!V.slots.includes(id) ? 'You need a free slot to use it. ' + (V.slotCount < 2 ? 'Find a second ability to unlock a slot.' : 'Swap it in from Abilities.') : V.auto ? 'Auto is on, so it fires by itself as soon as it is ready.' : 'Auto is off. Tap it under the fight when it lights up.') + '</p>');
  el('pic').append(abilityIcon(id));
  tune([659, 784, 1047]);
  go('Nice', shut, 'green');
}
function rankCard(rank) {
  const go = open(C.ranks[rank].name + ' survivor', '<div class="big hero" id="pic"></div><p class="centre">You are now <b style="color:' + tones[rank] + '">' + C.ranks[rank].name + '</b> for good. All your damage goes up by 35%' + (rank === 1 ? ', and your third ability slot is open.' : '.') + '</p>');
  const n = drawOn(document.createElement('canvas'), 260, 230, () => {
    local(20, 0, 1, 0, () => rankFrame(220, 230, rank, 1.3));
    if (rank >= 5) rankAura(126, 210, rank, 1.3);
    NS.survivor(118, 212, { scale: 1.45, gun: tool(V.kit[0]), aim: [900, 90], time: 1.2, outfit });
  });
  el('pic').append(n);
  tune([392, 523, 659, 784, 1047, 1319], 0.1);
  const q = (V.records || []).find((x) => x.id === V.promotions?.find(p => p.id === rank)?.record);
  if (V.promotions) act('ackPromotion', { id: rank });
  if (q) go('See the photograph', () => compare(q.id));
  go('Back to work', shut, 'gold');
}
function report(e, before) {
  const posters = V.posters.flatMap((p) => {
    const r = byId(C.recruits, p.id);
    const from = byId(before.posters, p.id).clues;
    return r.clues.slice(from, p.clues).map((q) => '<li>' + q + '</li>');
  });
  const pinned = byId(C.recruits, V.pin);
  const bestFind = V.bag.filter(o => o.id > Math.max(4,...before.bag.concat(before.kit).map(x=>x.id))).sort((a,b)=>b.r-a.r || b.value-a.value)[0];
  const highlight = bestFind ? '<div class="info"><small>Best find</small><b style="color:' + tones[bestFind.r] + '">' + C.rarities[bestFind.r] + ' ' + bestFind.name + '</b> · Lv ' + bestFind.level + '</div>' : '';
  const go = open('Shift report', '<small>While you were away · ' + span(e.elapsed / 1000) + '</small>' + (e.full ? '<p class="centre">That is a full shift. ' + (V.awayHours < 12 ? 'Each new rank lets him work longer, up to 12 hours.' : 'He clocked off after 12 hours.') + '</p>' : '') + '<div class="tallies"><div><b>' + fmt(e.kills) + '</b>zombies</div><div><b>$' + fmt(e.cents / 100,e.unit) + '</b>earned</div><div><b>' + e.drops + '</b>found</div><div><b>' + e.stages + '</b>' + (e.stages === 1 ? 'stage' : 'stages') + '</div></div>' + (posters.length ? '<div class="info"><small>Search update</small><ul>' + posters.join('') + '</ul>' + (pinned && !e.recruits.length ? '<p>Still looking for ' + pinned.name + '.</p>' : '') + '</div>' : pinned ? '<p>The search goes on for ' + pinned.name + '.</p>' : '') + highlight + (V.promotion ? '<p class="centre">A sealed catalyst is waiting.</p>' : ''));
  if (V.promotion) go('Breakthrough', breakthrough, 'gold');
  if (bestFind) go('See find', () => detail(bestFind.id));
  go('Continue', shut, 'green');
  for (const id of e.recruits) reveals.push(() => meet(id));
}

// ---------- Before and After ----------
// Geoffrey's camera takes a picture of every boss worth remembering. Fight him again and see how far you have come.
const seconds = (ms) => (ms < 9950 ? (ms / 1000).toFixed(1) : Math.round(ms / 1000)) + 's';
const sets = new Map();
function setting(stage) {
  const i = placeOf(stage);
  if (!sets.has(i)) {
    const a = document.createElement('canvas');
    const view = { W: 800, H: 470, line: WALL, top: 225, end: 402, row: 26 };
    if (i) makePlace(places[i][0], view, a, document.createElement('canvas'), 1);
    else makeScenery(view, a, document.createElement('canvas'), 1);
    sets.set(i, a);
  }
  return sets.get(i);
}
// One picture, 480 by 330. b is the big one: {hp, rise, flash, fall}
function snapshot(o, b, t = 1.2) {
  const who = bigOne(o.stage);
  c.drawImage(setting(o.stage), 0, 0, 800, 470, 0, -8, 480, 345);
  for (let i = 0; i < 6; i++) oval(20 + i * 5, 314 - i * 1.5, 34, 7, '#0a102055');
  const top = who.boss ? 0.86 : 0.78;
  const bx = 366;
  const by = 304;
  o.crew.forEach((id, i) => drawRecruit(id, 40, 244 + i * 62, { scale: 0.82, aim: [bx, by - 90], time: t + i, kick: b.kick ? 0.05 : 0 }));
  if (b.rise > 0 && b.fall < 1) {
    c.save();
    c.beginPath();
    c.rect(180, -60, 300, 60 + by + 5);
    c.clip();
    c.globalAlpha = 1 - b.fall;
    c.translate(bx, by + (1 - b.rise) ** 2 * 300);
    c.rotate(b.fall * 1.2);
    NS.zombie(who.k, 0, 0, { time: t, scale: who.scale * top, phase: 0, look: o.stage % 4, hp: 1, flash: b.flash });
    c.restore();
  }
  NS.survivor(124, 306, { scale: 1.36, gun: tool(o.art === undefined ? { w: o.w } : o), aim: b.fall > 0.4 ? [300, -300] : [bx, by - 100], time: t, kick: b.kick || 0, outfit: o.look ? { ...outfit, ...o.look } : outfit });
}
function picture(node, o, b = { hp: 1, rise: 1, flash: 0, fall: 0 }) {
  return drawOn(node, 480, 330, () => snapshot(o, b));
}
// What the core remembers, in the shape the pictures want
const then = (q) => ({ stage: q.stage, w: q.weapon?.w ?? 0, r: q.weapon?.r ?? 0, crew: (q.crew || []).filter(Boolean), look: q.look });
const today = (stage) => ({ stage, w: V.kit[0].w, r: V.kit[0].r, crew: V.crew.filter(Boolean), look: outfit });
const mini = (q, scale = 0.42) => {
  const big = picture(document.createElement('canvas'), then(q));
  const n = document.createElement('canvas');
  n.width = 480 * scale * 2;
  n.height = 330 * scale * 2;
  n.getContext('2d').drawImage(big, 0, 0, n.width, n.height);
  return n;
};
function develop() {
  for (const q of V.records || []) if (!q.look) act('look', { id: q.id, look: outfit });
  for (const p of V.promotions || []) if (p.id <= V.rank) reveals.push(() => rankCard(p.id));
}
let wallKey = '';
function paintWall() {
  const list = V.records || [];
  el('wall').hidden = !list.length;
  const key = JSON.stringify(list.map((q) => [q.id, q.best, !!q.look]));
  if (key === wallKey) return;
  wallKey = key;
  const box = el('photos');
  box.innerHTML = '';
  for (const q of list) {
    const b = make('button', 'polaroid');
    b.append(mini(q), make('strong', '', bigOne(q.stage).name), make('small', '', 'Stage ' + q.stage + ' · ' + seconds(q.time)));
    b.onclick = () => compare(q.id);
    box.append(b);
  }
}
function shutter() {
  beep(1900, 0.05, 0.05, 'square');
  beep(1200, 0.06, 0.05, 'square', 0.08);
}
function snapped(id) {
  act('look', { id, look: outfit });
  const q = (V.records || []).find((x) => x.id === id);
  if (!q) return;
  shutter();
  add(0.35, (x) => {
    c.save();
    c.globalAlpha = 0.7 * (1 - x);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    c.restore();
  });
  toast('Picture taken', bigOne(q.stage).name + ' is on your photo wall', '#ffe570', () => compare(id));
}
const verdicts = [
  [100, ['Right. I’ll amend the report.', 'I hadn’t finished reading out the last one.', 'I blinked. Was that it?', 'We won’t be needing the second page, then.']],
  [15, ['He looked taller in the first picture.', 'I almost feel sorry for him. Almost.', 'That used to be a whole evening.']],
  [3, ['Tidier. I’m putting that in your file.', 'You’ve been practising.', 'Same boss. Different you.']],
  [1.15, ['A bit quicker. I’ll allow it.', 'Progress. Write that down.']],
  [0, ['About the same. The haircut’s nicer.', 'Come back stronger. He’s not going anywhere.']]
];
let rolling = 0;
function compare(id) {
  const q = V.records.find((x) => x.id === id);
  if (!q) return;
  const who = bigOne(q.stage);
  const facts = (lv, rank, gear, extra) => '<li>Level ' + lv + ' · <b style="color:' + tones[rank] + '">' + C.ranks[rank].name + '</b></li><li>' + gear + '</li>' + extra;
  const old = q.weapon || {};
  const go = open(who.name, '<p class="centre">Stage ' + q.stage + ' · ' + places[placeOf(q.stage)][1].replace('the ', '') + '</p><div class="thennow"><figure><figcaption>Then</figcaption><canvas id="was"></canvas><b class="time">' + seconds(q.time) + '</b><ul>' + facts(q.level, q.rank, C.rarities[old.r || 0] + ' ' + C.weapons[old.w || 0], '<li>' + (q.tries > 1 ? plural(q.tries, 'attempt').replace('attempts', 'attempts') : 'First attempt') + '</li>') + '</ul></figure><figure><figcaption>Now</figcaption><canvas id="is"></canvas><b class="time" id="clock">0.0s</b><ul>' + facts(V.level, V.rank, C.rarities[V.kit[0].r] + ' ' + C.weapons[V.kit[0].w], '<li id="ratio">&nbsp;</li>') + '</ul></figure></div><p class="centre quote" id="quote">&nbsp;</p>', true);
  const a = el('was');
  const b = el('is');
  picture(a, then(q));
  const me = today(q.stage);
  const fight = NSCore.rematch(S, id);
  const boss = fight.targets[0];
  const full = boss.max;
  let hp = 1;
  let shown = 0; // time on the clock
  let over = null;
  let fall = 0;
  let flash = 0;
  let last = performance.now();
  let intro = 0;
  let due = 0;
  let bullets = 0;
  const from = fight.at;
  const mine = ++rolling;
  const finish = () => {
    if (over.won && over.time < q.best) act('bestTime', { id, time: over.time });
    el('clock').textContent = over.won ? seconds(over.time) : 'Not today';
    el('clock').classList.add('done');
    const times = over.won ? q.time / Math.max(1, over.time) : 0;
    el('ratio').innerHTML = !over.won ? 'He won this one' : times >= 1.05 ? '<b>' + (times < 10 ? times.toFixed(1) : fmt(Math.round(times))) + '× faster</b>' : 'About as fast';
    const lines = verdicts.find(([n]) => times >= n)[1];
    el('quote').textContent = 'Geoffrey: “' + lines[q.stage % lines.length] + '”';
    shutter();
    el('is').classList.add('snap');
    save4.disabled = false;
  };
  const roll = (n) => {
    if (mine !== rolling || !modal.open || !document.contains(b)) return;
    const dt = Math.min(0.1, (n - last) / 1000);
    last = n;
    intro += dt;
    flash = Math.max(0, flash - dt);
    if (intro > 1 && !over) {
      // Slow fights are sped up on screen. The clock is always the true time.
      shown += dt * (shown > 4 ? 4 : 1);
      for (const e of NSCore.advance(fight, from + Math.floor(shown * 1000))) if (e.type === 'rematchOver') over = e;
      const z = fight.targets.find((x) => x.id === boss.id);
      hp = over?.won ? 0 : z ? z.hp / full : hp;
      if ((due -= dt) <= 0) {
        due = Math.max(0.08, 1 / V.stats.shots);
        flash = 0.08;
        bullets = 0.08;
        beep([460, 300, 125, 195, 100][me.w], 0.06, 0.025);
      }
      if (over) {
        shown = Math.min(shown, over.time / 1000);
        if (over.won) boom();
        setTimeout(() => mine === rolling && modal.open && finish(), over.won ? 650 : 100);
      } else el('clock').textContent = seconds(shown * 1000);
    }
    if (over?.won) fall = Math.min(1, fall + dt * 2.2);
    bullets = Math.max(0, bullets - dt);
    drawOn(b, 480, 330, () => {
      snapshot(me, { rise: clamp(intro / 0.6, 0, 1), fall, flash, kick: bullets }, n / 1000);
      if (bullets) tracer(190, 236, 366 + Math.sin(n) * 20, 200 + Math.cos(n) * 26, accents[me.w], 0.9, 4);
      if (!over) {
        rect(276, 14, 184, 13, '#101830', INK, 4, 6);
        if (hp > 0.02) rect(279, 17, 178 * hp, 7, '#ff8a5c', null, 0, 3);
      }
      if (fall > 0 && fall < 1)
        for (let i = 0; i < 12; i++) {
          const g = i * 0.52;
          dot(366 + Math.cos(g) * 130 * fall, 210 + Math.sin(g) * 130 * fall, 9 * (1 - fall), ['#ffe570', '#ff8a5c', '#a8f060'][i % 3], INK, 2);
        }
    });
    requestAnimationFrame(roll);
  };
  requestAnimationFrame(roll);
  go('Play it myself', () => bout(q, full), 'green');
  const save4 = go('Save photograph', () => keepsake(q, me, over));
  save4.disabled = true;
  go('Again', () => compare(id));
}
// Both pictures on one card, to keep or show somebody
function keepsake(q, me, over) {
  const card = drawOn(document.createElement('canvas'), 1080, 600, () => {
    rect(0, 0, 1080, 600, '#1a2140');
    label('NIGHT SHIFT', 540, 58, 46, '#fff7da', INK, 8);
    label(bigOne(q.stage).name + ' · Stage ' + q.stage, 540, 94, 25, '#c9bdfb', INK, 4);
    [[then(q), 'THEN', seconds(q.time), 'Level ' + q.level, 40, -0.012], [me, 'NOW', over.won ? seconds(over.time) : 'Not today', 'Level ' + V.level, 560, 0.012]].forEach(([o, tag, time, lv, x, turn], i) => {
      const pic = picture(document.createElement('canvas'), o, { hp: 1, rise: 1, flash: 0, fall: 0 });
      c.save();
      c.translate(x + 240, 330);
      c.rotate(turn);
      rect(-250, -205, 500, 430, '#f7f2e4', INK, 6, 6);
      c.drawImage(pic, -232, -188, 464, 319);
      label(tag, -180, 172, 34, i ? '#7c46dc' : '#5b6480', '#f7f2e4', 2);
      label(time, 150, 180, 52, i ? '#2f9e57' : '#c2543c', '#f7f2e4', 2);
      label(lv, -170, 202, 20, '#5b6480', '#f7f2e4', 1);
      c.restore();
    });
    label('andrewjames11.co.uk', 540, 584, 19, '#8d9ac2', INK, 3);
  });
  card.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Night Shift stage ' + q.stage + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  });
}
// The same boss, but you do the shooting
function bout(q, hp) {
  switchMode(true, { q, hp });
}

// ---------- The panels under the fight ----------
let current = 'you';

function tab(id) {
  current = id;
  el('desk').scrollTop = 0;
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.id === id));
  if (modal.open) shut();
  paintPanels(true);
}
let lastPaint = '';
function paintPanels(force) {
  const key = JSON.stringify([current, V.coins, V.scrap, V.kit, V.bag[0]?.id, V.bag.length, V.crew, V.slots, V.training, V.promotion, V.rank, V.cleared, V.level, V.posters.map((p) => [p.clues, p.found, p.pinned, Math.floor(p.progress * 200)]), V.abilities.map((a) => a.level)]);
  if (!force && key === lastPaint) return;
  if (!force && holding) return;
  lastPaint = key;
  paintYou();
  const open2 = current;
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('side', p.id === open2));
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('side', b.dataset.tab === open2));
  ({ abilities: paintAbilities, crew: paintCrew, board: paintBoard, gear: paintGear })[open2]?.();
}
// Upgrades. Hold a button to keep buying.
let holding = 0;
const rows = {};
function buildYou() {
  const [first, ...rest] = C.milestones;
  const body = ['tough', 'mend'].map((id) => byId(C.milestones, id));
  for (const m of [first, ...body, ...rest.filter((m) => !body.includes(m))]) {
    const row = make('div', 'up', '<span class="dot" style="--tone:' + { damage: '#ff8a5c', rate: '#ffe570', crit: '#c895ff', impact:'#ff647a', multi:'#6df7dc', spill:'#5bbcff',luck:'#86ea68', tough:'#43b85c', mend:'#8dff9a' }[m.id] + '"></span><div class="what"><strong>' + m.name + '</strong><span class="lvl"></span><span class="track"><i></i></span><span class="goal"></span></div><b class="val"></b>');
    const b = button(row, '', null, 'green buy');
    const buy = () => {
      const { ok } = act('buy', { id: m.id, n: many === Infinity ? 100000 : many });
      if (ok) beep(700, 0.06, 0.04, 'triangle', 0, 1.4);
      return ok;
    };
    let timer = 0;
    const stop = () => {
      clearTimeout(timer);
      holding = 0;
    };
    b.onpointerdown = (e) => {
      if (e.button) return;
      holding = 1;
      buy();
      let gap = 420;
      const again = () => {
        gap = Math.max(60, gap * 0.8);
        if (b.disabled || !buy()) return stop();
        timer = setTimeout(again, gap);
      };
      timer = setTimeout(again, gap);
    };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
    b.oncontextmenu = (e) => e.preventDefault();
    b.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), buy());
    el('upgrades').append(row);
    rows[m.id] = row;
  }
}
let advanced=false;
el('focus').onclick=()=>{
 advanced=!advanced;
 el('focus').textContent=advanced?'‹ Basic':'Advanced ›';
 el('focus').setAttribute('aria-pressed',String(advanced));
 paintPanels(true);
};
let many = 1;
document.querySelectorAll('#many button[data-n]').forEach((b) => {
  b.onclick = () => {
    many = +b.dataset.n || Infinity;
    document.querySelectorAll('#many button[data-n]').forEach((x) => x.classList.toggle('on', x === b));
    paintPanels(true);
  };
});
// What buying these levels would do, worked out on a throwaway copy
let promise = { key: '' };
function promised(id, n) {
  const key = JSON.stringify([V.training.map((t) => t.level), V.kit, V.rank, V.level, V.stage, V.crew, V.boost > 0]);
  if (promise.key !== key) promise = { key };
  const k = id + n;
  if (!promise[k]) {
    const twin = structuredClone(S);
    twin.training[id] += n;
    const then = NSCore.view(twin);
    const v = then.panel;
    promise[k] = { ...v, tough: then.toughness, maxHealth: then.maxHealth, recovery: then.recovery, last: then.toughness / V.toughness - 1, gain: (v.dps * (1 + v.shield / 100)) / (V.panel.dps * (1 + V.panel.shield / 100)) - 1 };
  }
  return promise[k];
}
const percent = (x) => (x < 0.0995 ? (x * 100).toFixed(1) : Math.round(x * 100).toLocaleString('en-GB')) + '%';
function paintYou() {

  const names=['+40% hit power','+20% fire power','Stronger criticals','Double • triple • mega','Extra projectiles','Carry spare damage','More Legendary rolls','Take more hits','Heals after each wave'];
  const val=(id,x)=>({
   damage:small(x.hit,x.unit),rate:x.shots.toFixed(1)+'/s',
   crit:x.crit<.65?(100*x.crit).toFixed(1)+'%':'×'+(1+x.critExtra).toFixed(2),
   impact:'×'+(1+x.critExtra).toFixed(2),multi:'×'+x.projectiles,
   spill:(100*x.carry).toFixed(1)+'%',luck:(100*x.luck).toFixed(1)+'%',tough:fmt(x.maxHealth??V.maxHealth),mend:(100*(x.recovery??V.recovery)).toFixed(1)+'%'
  })[id];
  for (const [i,t] of V.training.entries()) {
    const row=rows[t.id],m=C.milestones[i];
    row.hidden=(i>=3&&t.id!=='tough'&&t.id!=='mend')!==advanced;
    if(row.hidden)continue;
    const b=row.querySelector('.buy'),info=row.querySelector('.val');
    row.classList.toggle('sealed',t.locked);
    row.querySelector('.lvl').textContent=t.locked?'':'Lv '+t.level;
    row.querySelector('i').style.width=((t.level%25)/25)*100+'%';
    if(t.locked){
      row.querySelector('.goal').textContent=m.effect;
      info.textContent='';b.disabled=true;b.textContent='Stage '+m.unlock;continue;
    }
    let next='Lv '+t.next+' • '+(t.next===25?m.effect:names[i]);
    if(i===3)next=t.level<25?'Lv 25 • Double criticals':t.level<100?'Lv 100 • Triple criticals':t.level<200?'Lv 200 • Mega criticals':'Mega on '+percent(V.stats.purple)+' of triples';
    if(i===2&&t.level>=217)next='65% chance • stronger criticals';
    if(i===5)next='Extra damage past the first kill';
    if(i===6)next='Bonus to Legendary gear rolls';
    row.querySelector('.goal').textContent=next;
    const q=many===1?{n:1,cost:t.cost}:NSCore.quote(S,t.id,many);
    const display=q.n===1&&V.cashExp&&t.priceLog<V.cashExp-180?fmt(10**(t.priceLog%1),Math.floor(t.priceLog)):fmt(q.cost,V.cashExp);
    b.innerHTML='$'+display+(many===1?'':'<small>+'+q.n+'</small>');
    const v=promised(t.id,q.n);
    let from=val(t.id,V.panel),to=val(t.id,v);
    // Show the smallest useful precision for small fractional changes.
    const a=V.panel;
    const pair={
      rate:[a.shots,v.shots,'','/s'],
      crit:a.crit<.65?[a.crit*100,v.crit*100,'','%']:[1+a.critExtra,1+v.critExtra,'×',''],
      impact:[1+a.critExtra,1+v.critExtra,'×',''],
      spill:[a.carry*100,v.carry*100,'','%'],
      luck:[a.luck*100,v.luck*100,'','%']
    }[t.id];
    if(pair && (t.id==='rate' || from===to || (t.id==='crit' && a.crit<.65 && v.crit===.65))){
      const [before,after,prefix,suffix]=pair;
      for(let digits=t.id==='rate' && after-before<.1?2:1;digits<=3;digits++){
        const l=before.toFixed(digits), r=after.toFixed(digits);
        if(l!==r){from=prefix+l+suffix;to=prefix+r+suffix;break}
      }
      if(from===to && after>before){
        // Express the actual gain even where both values round identically.
        from=prefix+before.toFixed(2)+suffix;
        to='+'+Number((after-before).toPrecision(2))+(suffix==='%'?' pp':suffix);
      }
    }
    if(t.id==='mend'&&from===to){from=(100*V.recovery).toFixed(2)+'%';to=(100*v.recovery).toFixed(2)+'%'}
    info.innerHTML=(from===to?from:from+(to.startsWith('+')?' ':' → ')+to)+'<em>'+(t.id==='tough'?'+'+percent(v.last)+' health':t.id==='mend'?'After each wave':i===6?'Loot only':i===5?'Carry':(v.gain<.0005?'&lt;0.1%': '+'+percent(v.gain))+' DPS')+'</em>';
    b.disabled=V.coins<t.cost;
  }
  const next = C.ranks[V.rank + 1];
  const r = el('rankbox');
  const done = V.tasks.filter((t) => t.have >= t.need).length;
  r.style.setProperty('--tone', tones[V.rank]);
  txt('rankname', C.ranks[V.rank].name + ' survivor');
  txt('ranknext', !next ? 'As far as it goes. For now.' : V.promotion ? 'Ready to become ' + next.name : done + ' of 3 jobs done for ' + next.name);
  r.classList.toggle('ready', !!V.promotion);
  r.style.setProperty('--next', tones[V.promotion || V.rank]);
  if (el('sample').dataset.rank !== String(V.rank)) {
    el('sample').dataset.rank = V.rank;
    el('sample').innerHTML = '';
    el('sample').append(drawOn(document.createElement('canvas'), 50, 66, () => {
      rankFrame(50, 66, V.rank, 1);
      NS.survivor(23, 62, { scale: 0.42, gun: tool(V.kit[0]), aim: [400, 30], time: 1.2, outfit });
    }));
  }
  el('promote').hidden = false;
  el('promote').className = V.promotion || unpicked() ? 'gold' : '';
  txt('promote', V.promotion ? 'Breakthrough' : unpicked() ? 'Choose' : 'See how');
  paintWall();
}
const unpicked = () => [1, 2, 3, 4, 5, 6].find((i) => i <= V.rank && V.mutations[i] === undefined) || 0;
const jobText = (t) => ({ stage: 'Clear stage ' + fmt(t.need), kills: 'Take down ' + fmt(t.need) + ' zombies', found: 'Find ' + (t.need === 1 ? 'a missing person' : t.need + ' missing people'), worn: 'Wear four pieces that are ' + C.rarities[t.rarity] + ' or better' })[t.id];
const jobHelp = { stage: 'Keep pushing. Damage, Health and Recovery all help.', kills: 'Every zombie counts, also while you are away.', found: 'Pin a poster under Missing. Zombies drop the clues.', worn: 'One in each slot, under Gear. You can fuse them there too.' };
// The card: who you are, what the next one asks for, and what you get for it
function survivorCard() {
  const next = C.ranks[V.rank + 1];
  const go = open(C.ranks[V.rank].name + ' survivor', '<div class="ranks" aria-hidden="true">' + C.ranks.map((r, i) => '<i class="' + (i < V.rank ? 'past' : i === V.rank ? 'now' : '') + '" style="--tone:' + tones[i] + '"></i>').join('') + '</div><div class="rankcard"><canvas id="portrait"></canvas></div><div id="jobs"></div>');
  const box = el('jobs');
  const node = el('portrait');
  const loop = (t) => {
    if (!node.isConnected || !modal.open) return;
    drawOn(node, 220, 290, () => {
      rankFrame(220, 290, V.rank, t / 1000);
      if (V.rank >= 5) rankAura(100, 262, V.rank, t / 1000);
      NS.survivor(88, 262, { scale: 1.55, gun: tool(V.kit[0]), aim: [1200, 120], time: t / 1000, outfit });
    });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (next) {
    box.append(make('h3', '', 'To become <b style="color:' + tones[next.id] + '">' + next.name + '</b>'));
    for (const t of V.tasks) {
      const ok = t.have >= t.need;
      box.append(make('div', 'job' + (ok ? ' got' : ''), '<b>' + (ok ? '✓ ' : '') + jobText(t) + '</b><span>' + fmt(Math.floor(t.have)) + ' / ' + fmt(t.need) + '</span><span class="track"><i style="width:' + Math.min(100, (100 * t.have) / t.need) + '%;background:' + tones[next.id] + '"></i></span>' + (ok ? '' : '<small>' + jobHelp[t.id] + '</small>')));
    }
    box.append(make('p', '', 'Then beat the version of you that did not make it. You get <b>35% more damage</b>, ' + C.perks[next.id].split(' • ')[1].replace(/^./, (x) => x.toLowerCase()) + ', and one of these:'));
    const pair = make('div', 'pair2');
    C.mutations[next.id].forEach((m) => pair.append(make('div', 'mutation', '<b>' + m.name + '</b>' + m.description)));
    box.append(pair);
  }
  if (V.rank) {
    box.append(make('h3', '', 'Your mutations'), make('p', '', 'Pick one for each rank. Swap whenever you like.'));
    for (let i = V.rank; i > 0; i--) {
      const pair = make('div', 'pair2');
      pair.style.setProperty('--tone', tones[i]);
      C.mutations[i].forEach((m, pick) => {
        const b = make('button', 'mutation' + (V.mutations[i] === pick ? ' on' : ''), '<b>' + m.name + '</b>' + m.description);
        b.onclick = () => {
          const top = modal.scrollTop;
          act('mutate', { rank: i, pick });
          survivorCard();
          modal.scrollTop = top;
        };
        pair.append(b);
      });
      box.append(pair);
    }
  }
  if (V.promotion) go('Breakthrough', breakthrough, 'gold');
  go('Done', shut);
}
// One short fight against the one who stayed down
function breakthrough() {
  const rank = V.promotion;
  if (!rank) return survivorCard();
  const s = NSCore.breakthrough(S);
  const max = s.targets[0].max;
  const at = s.at;
  const start = performance.now();
  s.casting = true;
  const go = open('Breakthrough', '<p class="centre">He had the same start as you. Put him down.</p><canvas id="double" style="width:100%;border-radius:12px"></canvas>');
  const node = el('double');
  const gunOf = tool(V.kit[0]);
  let over = 0;
  go('Not yet', survivorCard);
  const step = (t) => {
    if (!node.isConnected || !modal.open) return;
    NSCore.advance(s, at + Math.max(0, Math.floor(t - start)));
    const { won, done } = s.replay;
    if (done && !over) {
      over = t;
      tune(won ? [392, 523, 659, 784, 1047] : [392, 330, 262], 0.1);
    }
    const hp = won ? 0 : (s.targets[0]?.hp || 0) / max;
    const fall = won ? Math.min(1, (t - over) / 600) : 0;
    const k = t / 1000;
    drawOn(node, 480, 300, () => {
      const g = c.createLinearGradient(0, 0, 0, 300);
      g.addColorStop(0, '#10162e');
      g.addColorStop(0.62, '#2a2350');
      g.addColorStop(0.63, '#3b3150');
      g.addColorStop(1, '#1b1730');
      c.fillStyle = g;
      c.fillRect(0, 0, 480, 300);
      glow(345, 190, 170, tones[rank] + '55');
      const leap = Math.max(0, Math.sin(k * 2.3)) ** 6;
      oval(112, 262, 58, 12, '#0008');
      oval(352 - leap * 90, 262, 58, 12, '#0008');
      local(352 - leap * 90 + fall * 40, 260 - leap * 26, 1, fall * 1.45, () => zombieSelf(0, 0, 1.12, k, rank));
      NS.survivor(112, 258, { scale: 1.45, gun: gunOf, aim: [330, 170], time: k, kick: done ? 0 : 0.09 * (1 - ((k * 7) % 1)), outfit });
      if (!done && (k * 7) % 1 < 0.35) line('M' + (118 + gunOf.length * 1.3) + ' 186L330 176', accents[V.kit[0].w], 5);
      rect(110, 20, 260, 26, '#101830', INK, 4, 9);
      if (hp > 0.01) rect(114, 24, 252 * hp, 18, tones[rank], null, 0, 6);
      if (done && !won) label('He is still standing', 240, 150, 30, '#ffffff', INK, 6);
    });
    if (won && t - over > 1100) return pickMutation(rank);
    if (done && !won) return void go('Again', breakthrough, 'gold');
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function pickMutation(rank) {
  const go = open('Choose your mutation', '<p class="centre">You are about to be <b style="color:' + tones[rank] + '">' + C.ranks[rank].name + '</b>. You can swap this later.</p><div class="pair2" id="two" style="--tone:' + tones[rank] + '"></div>');
  C.mutations[rank].forEach((m, pick) => {
    const b = make('button', 'mutation big', '<b>' + m.name + '</b>' + m.description);
    b.onclick = () => {
      shut();
      if (act('promote').ok) act('mutate', { rank, pick });
    };
    el('two').append(b);
  });
}
const inspectVial = () => survivorCard();
el('promote').onclick = () => (V.promotion ? breakthrough() : survivorCard());
el('sample').onclick = survivorCard;
const cardButton = (cls, tone) => {
  const b = make('button', 'card ' + cls);
  b.style.setProperty('--tone', tone);
  return b;
};
function paintAbilities() {
  const box = el('abilitylist');
  box.innerHTML = '';
  for (const a of C.abilities) {
    const v = byId(V.abilities, a.id);
    const on = V.slots.includes(a.id);
    const r = C.recruits.find((x) => x.ability === a.id);
    const found = byId(V.posters, r.id).found;
    const b = cardButton((on ? 'equipped ' : '') + (v.level ? '' : 'missing'), tones[a.rarity]);
    b.append(abilityIcon(a.id, !v.level));
    b.append(make('div', '', '<strong>' + (v.level ? a.name : '???') + '</strong><small>' + C.rarities[a.rarity] + (v.level ? ' · Lv ' + v.level + ' · ' + v.copies + '/' + v.needed + ' cards' : '') + '</small><span>' + (v.level ? a.description : 'Not found yet. Find this card on a zombie or recruit its partner.') + '</span>' + (v.level ? '<span class="act">' + (v.act ? '★ ' + byId(C.acts, v.act).name + ' with ' + r.name : found ? 'Put ' + r.name + ' in your crew for a Double Act' : 'Somebody out there would love this') + '</span>' : '')));
    if (on) b.append(make('em', 'tag', 'In use'));
    b.disabled = !v.level;
    b.onclick = () => chooseSlot(a);
    box.append(b);
  }
}
function chooseSlot(a) {
  const v = byId(V.abilities, a.id);
  const go = open(a.name, '<div class="big" id="pic"></div><p class="centre">' + C.rarities[a.rarity] + ' · Lv ' + v.level + ' · every ' + a.cooldown / 1000 + 's</p><p class="centre">' + a.description + '</p><p class="centre">' + plural(v.needed - v.copies, 'more card') + ' to level ' + (v.level + 1) + '.</p>');
  el('pic').append(abilityIcon(a.id));
  const at = V.slots.indexOf(a.id);
  for (let i = 0; i < V.slotCount; i++) {
    if (i === at) continue;
    const other = V.slots[i] && byId(C.abilities, V.slots[i]).name;
    go(other ? 'Swap with ' + other : 'Use in slot ' + (i + 1), () => (act('slot', { index: i, id: a.id }), shut()), other ? '' : 'green');
  }
  if (at >= 0) go('Take off', () => (act('slot', { index: at, id: null }), shut()));
}
function paintCrew() {
  const box = el('crewlist');
  box.innerHTML = '';
  const total = Object.values(V.damage).reduce((a, b) => a + b, 0) || 1;
  const list = C.recruits.filter((r) => byId(V.posters, r.id).found);
  if (!list.length) box.append(make('p', 'centre', 'Nobody yet. The search is on for ' + (byId(C.recruits, V.pin)?.name || 'someone') + '.'));
  for (const r of list) {
    const p = byId(V.posters, r.id);
    const on = V.crew.includes(r.id);
    const ready = V.slots.includes(r.ability);
    const b = cardButton('tall ' + (on ? 'equipped' : ''), tones[r.rarity]);
    b.append(portrait(r.id));
    b.append(make('div', '', '<strong>' + r.name + '</strong><small>' + C.rarities[r.rarity] + ' · Lv ' + p.level + '</small><span>' + r.job + ', ' + r.gun.toLowerCase() + '</span><span class="act">' + (on && ready ? '★ ' : '') + byId(C.acts, r.act).name + (ready && on ? ' · Active' : ready ? ' · Ready to pair' : ' · needs ' + byId(C.abilities, r.ability).name) + '</span>' + (V.damage[r.id] ? '<span>' + ((V.damage[r.id] / total) * 100).toFixed(0) + '% of all damage</span>' : '')));
    if (on) b.append(make('em', 'tag', 'On shift'));
    b.onclick = () => chooseMate(r);
    box.append(b);
  }
}
function chooseMate(r) {
  const a = byId(C.acts, r.act);
  const go = open(r.name, '<div class="big" id="pic"></div><p class="quote">“' + r.line + '”</p><div class="info"><small>Double Act with ' + byId(C.abilities, r.ability).name + '</small><b>' + a.name + '</b><br>' + a.description + '</div>');
  el('pic').append(portrait(r.id, 1.5, 210, 200));
  const at = V.crew.indexOf(r.id);
  for (let i = 0; i < 2; i++) {
    if (i === at) continue;
    const other = V.crew[i] && byId(C.recruits, V.crew[i]).name;
    if (at >= 0 && other) continue;
    go(other ? 'Swap with ' + other : at >= 0 ? 'Move to spot ' + (i + 1) : 'Bring on shift', () => (act('crew', { index: i, id: r.id }), shut()), other ? '' : 'green');
  }
  if (at >= 0) go('Send home', () => (act('crew', { index: at, id: null }), shut()));
}
function paintBoard() {
  const box = el('posters');
  box.innerHTML = '';
  V.posters.forEach((p, i) => {
    const r = byId(C.recruits, p.id);
    const b = make('button', 'poster' + (p.found ? ' found' : '') + (p.pinned ? ' pinned' : ''));
    b.style.setProperty('--turn', [-1.4, 1, -0.6, 1.3, -1, 0.7, 1, -0.9][i] + 'deg');
    if (p.found) {
      b.append(photo(p.id, 210, 150), make('em', '', 'Me and ' + r.name));
      b.append(make('span', 'stamp', 'FOUND'));
    } else {
      const pic = silhouette(p.id, 150, 150, 0.95, '#2a2733').cloneNode();
      pic.getContext('2d').drawImage(silhouette(p.id, 150, 150, 0.95, '#2a2733'), 0, 0);
      b.append(make('strong', '', 'Missing'), pic, make('span', 'track', '<i style="width:' + p.progress * 100 + '%"></i>'), make('span', '', p.pinned ? 'Pinned · ' + p.clues + '/4 clues' : p.clues ? plural(p.clues, 'clue') + ' found' : 'No clues yet'));
    }
    b.onclick = () => openPoster(p.id);
    box.append(b);
  });
}
function openPoster(id) {
  const r = byId(C.recruits, id);
  const p = byId(V.posters, id);
  if (p.found) return chooseMate(r);
  const clues = r.clues.map((q, i) => '<li class="' + (i < p.clues ? '' : 'off') + '">' + (i < p.clues ? q : 'Still looking…') + '</li>').join('');
  const go = open('Missing person', '<div class="big" id="pic"></div><p class="centre" style="color:' + tones[r.rarity] + '">' + C.rarities[r.rarity] + '</p><div class="info"><small>Clues</small><ul>' + clues + '</ul></div><p>' + (p.pinned ? 'Any zombie can drop the next clue. Find all four to bring them home.' : 'Pin this poster and the search goes on while you fight, and while you are away. You never lose a clue.') + '</p>');
  const pic = silhouette(id, 190, 180, 1.2, '#0b1020').cloneNode();
  pic.getContext('2d').drawImage(silhouette(id, 190, 180, 1.2, '#0b1020'), 0, 0);
  el('pic').append(pic);
  if (!p.pinned) {
    const alf = byId(V.posters, 'alf').found || id === 'alf';
    go(alf ? 'Search for them' : 'Find the first one first', () => (act('pin', { id }), shut()), 'green').disabled = !alf;
  }
  go('Done', shut);
}

// ---------- Gear ----------
function gearCard(parent, o, bag) {
  const b = make('button', 'item r' + o.r);
  b.style.setProperty('--tone', tones[o.r]);
  const old = V.kit[o.s];
  b.append(gearIcon(o), make('span', '', o.name), make('small', '', (o.lock ? 'Safe · ' : '') + 'Lv ' + o.level + (bag && stronger(o,old) ? ' ▲' : '')));
  b.onclick = () => detail(o.id);
  parent.append(b);
  return b;
}
let bestTag='', bestItems=null;
function better(){
  const tag=JSON.stringify([V.match,V.frontier.match,V.farm,V.hold,V.kit,V.bag.map(o=>[o.id,o.lock]),V.tuning]);
  if(bestTag!==tag){
    bestTag=tag;
    const twin=structuredClone(S);
    NSCore.act(twin,'best');
    bestItems=twin.kit.some((o,i)=>V.kit[i].id!==o.id)?NSCore.view(twin).kit:null;
  }
  return !!bestItems;
}
function paintGear() {
  const kit = el('kit');
  kit.innerHTML = '';
  V.kit.forEach((o) => gearCard(kit, o));
  const list = el('finds');
  list.innerHTML = '';
  V.bag.slice(0, 4).forEach((o) => gearCard(list, o, true));
  for (let i = V.bag.length; i < 4; i++) list.append(make('div', 'empty', '?'));
  txt('all', 'Inventory (' + V.bag.length + ')');
  el('best').disabled = !better();
  const ready = fusable().filter((x) => x.p.ok).length;
  txt('fuse', ready ? 'Fuse • ready' : 'Fuse');
  el('fuse').classList.toggle('gold', !!ready);
}
el('best').onclick = previewBest;
el('all').onclick = () => inventory();
const attr = ['damage', '% protection', '% protection', '% faster firing'];
function detail(id) {
  const eq = V.kit.find((o) => o.id === id);
  const o = eq || V.bag.find((x) => x.id === id);
  if (!o) return shut();
  const old = V.kit[o.s];
  const w = o.w;
  const go = open(o.name, '<div class="heroitem" id="pic"></div><p class="centre"><b style="color:' + tones[o.r] + '">' + C.rarities[o.r] + '</b> · ' + (o.s ? C.slots[o.s] : C.families[o.w]) + ' · Lv ' + o.level + '</p><div class="info"><b>' + (o.s ? '+' + o.value + attr[o.s] : fmt(o.value,o.exp) + ' damage a second') + '</b>' + (eq ? '' : '<br>You have on: ' + (old.s ? '+' + old.value + attr[old.s] : fmt(old.value,old.exp))) + '<br>Upgrades ' + o.u + ' / 10 · Quality +' + o.b + '%' + (o.bonus ? '<br><b style="color:#ffe570">Exceptional roll • +' + o.bonus + '% included</b>' : '') + (o.s ? '' : '<br>' + (o.r >= 4 ? 85 : 50) + '% more damage to ' + ['runners', 'zombies in single file', 'crowds', 'bosses', 'groups'][w]) + '</div>' + (eq && o.cost ? '<p>Upgrade costs $' + fmt(o.cost.coins) + ' and ' + o.cost.scrap + ' scrap.</p>' : ''));
  el('pic').append(gearIcon(o));
  showTraits(o,old);
  if (eq) {
    if (o.cost) go('Upgrade to Lv ' + (o.level + 1), () => (act('buy', { id }), detail(id)), 'green').disabled = (!V.cashExp && V.coins < o.cost.coins) || V.scrap < o.cost.scrap;
    else go('Fully upgraded', () => {}).disabled = true;
  } else {
    go('Put on', () => (act('equip', { id }), shut()), 'green');
    go('Scrap for ' + o.salvage, () => (act('scrap', { ids: [id] }), inventory())).disabled = !!o.lock;
  }
  if (!o.s) {
    const k = V.tuning[w];
    if (!k.unlocked) el('modal').querySelector('.info').append(make('div', '', 'Calibration opens after stage 25.'));
    else {
      el('modal').querySelector('.info').append(make('div', '', '<br><b>Calibration ' + k.level + ' / 10</b> · every ' + C.families[w].toLowerCase() + ' you own<br>' + (k.level ? 'Extra shot at the next zombie worth ' + Math.round(k.follow * 100) + '% on stages that suit it.' : 'Adds an extra shot at the next zombie on stages that suit it.')));
      if (k.cost) go('Calibrate for ' + fmt(k.cost) + ' scrap', () => (act('calibrate', { w }), detail(id))).disabled = V.scrap < k.cost;
    }
  }
  if (o.r === 4 || o.r === 5) go('Fuse into ' + C.rarities[o.r + 1], () => fuseCard(id), NSCore.recipe(S, id).ok ? 'gold' : '');
  go(o.lock ? 'Stop keeping safe' : 'Keep safe', () => (act('keep', { id }), detail(id)));
}
// Fusing: what goes in, how much of it you have, and what comes out
const plain = (o) => (o.s ? C.slots[o.s].toLowerCase() : C.families[o.w].toLowerCase());
const fusable = () => V.kit.concat(V.bag).filter((o) => o.r === 4 || o.r === 5).map((o) => ({ o, p: NSCore.recipe(S, o.id) }));
function fuseCard(id) {
  const p = NSCore.recipe(S, id);
  const o = V.kit.concat(V.bag).find((x) => x.id === id);
  if (!p || !o) return fuseList();
  const sort = plain(o);
  const go = open('Fuse', '<div class="fuse"><div id="from"></div><b>→</b><div id="into"></div></div><p class="centre"><b style="color:' + tones[p.to] + '">' + C.rarities[p.to] + ' ' + p.result.name + '</b></p><div class="info" id="parts"></div>');
  el('from').append(gearIcon(o));
  el('into').append(gearIcon(p.result));
  const box = el('parts');
  box.append(make('p', '', '1 ' + C.rarities[o.r] + ' ' + sort + ' • ' + o.name + ' ✓'));
  for (const q of p.parts) box.append(make('p', q.have >= q.need ? 'got' : 'short', 'Plus ' + q.need + ' more ' + C.rarities[q.r] + ' • you have ' + q.have));
  if (!p.open) box.append(make('p', 'short', 'Opens when you clear stage ' + p.stage));
  box.append(make('p', '', '<b>You gain</b><br>' + p.result.signs.at(-1)));
  box.append(make('p', '', 'The weakest are used first. Anything you are wearing or keeping safe is never used.'));
  const b = go('Fuse', () => {
    if (!act('fuse', { id }).ok) return fuseCard(id);
    const made = V.kit.concat(V.bag).find((x) => x.id === id);
    const done = open(made.name, '<div class="heroitem made r' + made.r + '" id="pic"></div><p class="centre"><b style="color:' + tones[made.r] + '">' + C.rarities[made.r] + '</b></p><div class="info">' + made.signs.map((t) => '<p>' + t + '</p>').join('') + '</div>');
    el('pic').append(gearIcon(made));
    tune([392, 523, 659, 784, 1047, 1319, 1568], 0.09);
    done('Look closer', () => detail(id));
    done('Back to work', shut, 'gold');
  }, 'gold');
  b.disabled = !p.ok;
  go('All fusing', fuseList);
  go('Done', shut);
}
function fuseList() {
  // One line for each sort of thing, the nearest to ready first
  const best = new Map();
  for (const x of fusable()) {
    const key = x.o.r + ':' + x.o.s + ':' + (x.o.s ? 0 : x.o.w);
    const near = x.p.parts.reduce((a, q) => a + Math.min(q.have, q.need) / q.need, 0) / x.p.parts.length + (V.kit.some((k) => k.id === x.o.id) ? 0.01 : 0);
    if (!best.has(key) || near > best.get(key).near) best.set(key, { ...x, near });
  }
  const go = open('Fusing', '<p>Three Legendaries and two Epics of the same sort make an <b style="color:' + tones[5] + '">Uber Rare</b>, from stage 150. Four Uber Rares make a <b style="color:' + tones[6] + '">Mythic</b>, from stage 300.</p>');
  const rows = [...best.values()].sort((a, b) => b.p.ok - a.p.ok || b.near - a.near);
  for (const { o, p } of rows) {
    const row = make('div', 'traitline');
    row.append(gearIcon(o), make('div', '', '<b style="color:' + tones[p.to] + '">' + p.result.name + '</b><br>' + (o.s ? C.slots[o.s] : C.families[o.w]) + ' • ' + p.parts.map((q) => Math.min(q.have, q.need) + '/' + q.need + ' ' + C.rarities[q.r]).join(', ')));
    button(row, p.ok ? 'Fuse' : 'See', () => fuseCard(o.id), p.ok ? 'gold' : '');
    el('modal').insertBefore(row, el('actions'));
  }
  if (!rows.length) el('modal').insertBefore(make('div', 'info', 'Find a Legendary first. Zombies drop them, and the last one of a stage is the most likely to.'), el('actions'));
  go('Done', shut);
}
el('fuse').onclick = fuseList;
let filter = -1;
let picked = null;
function inventory() {
  const list = V.bag.filter((o) => filter < 0 || o.s === filter);
  const go = open(picked ? 'Scrap several' : 'Inventory', '<div class="row top"><select id="filter"><option value="-1">All gear</option>' + C.slots.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('') + '</select><span>' + V.bag.length + ' / 80</span></div><p>' + (picked ? 'Tap everything you want to scrap. Items kept safe can’t be picked.' : 'Newest first. When it is full, the weakest item turns into scrap.') + '</p><div id="bag" class="cards"></div>', true);
  el('filter').value = filter;
  el('filter').onchange = (e) => {
    filter = +e.target.value;
    inventory();
  };
  if (!list.length) el('bag').textContent = 'Nothing here yet.';
  if (!picked) {
    list.forEach((o) => gearCard(el('bag'), o, true));
    go('Select multiple', () => ((picked = new Set()), inventory())).disabled = !list.some((o) => !o.lock);
    go('Auto-scrap Common: ' + (V.autoScrap ? 'on' : 'off'), () => (act('autoScrap', { on: !V.autoScrap }), inventory()));
    go('Done', shut, 'green');
    return;
  }
  const free = list.filter((o) => !o.lock);
  const tiles = new Map();
  go('Cancel', () => ((picked = null), inventory()));
  const all = go('', () => {
    const on = !free.every((o) => picked.has(o.id));
    for (const o of free) on ? picked.add(o.id) : picked.delete(o.id);
    paintPicks();
  });
  const yes = go('', confirmScrap, 'gold');
  for (const o of list) {
    const b = gearCard(el('bag'), o, true);
    b.disabled = !!o.lock;
    b.onclick = () => {
      picked.has(o.id) ? picked.delete(o.id) : picked.add(o.id);
      paintPicks();
    };
    tiles.set(o.id, b);
  }
  const paintPicks = () => {
    for (const [id, b] of tiles) {
      b.classList.toggle('picked', picked.has(id));
      b.ariaPressed = picked.has(id);
    }
    all.textContent = free.length && free.every((o) => picked.has(o.id)) ? 'Clear all' : 'Select all';
    all.disabled = !free.length;
    yes.textContent = picked.size ? 'Scrap ' + picked.size + ' • Get ' + worth() : 'Scrap';
    yes.disabled = !picked.size;
  };
  paintPicks();
}
const chosen = () => V.bag.filter((o) => picked.has(o.id) && !o.lock);
const worth = () => chosen().reduce((n, o) => n + o.salvage, 0);
function confirmScrap() {
  const list = chosen();
  const good = list.filter((o) => o.r >= 3).length;
  const strong = list.filter((o) => stronger(o,V.kit[o.s])).length;
  const warn = [good ? plural(good, 'item that is Epic or better') : '', strong ? plural(strong, 'item') + ' stronger than what you have on' : ''].filter(Boolean).join(' and ');
  const get = worth();
  const keep = picked;
  const go = open('Scrap ' + plural(list.length, 'item') + '?', '<p>You get <b>' + get + ' scrap</b>. ' + (list.length === 1 ? 'It' : 'They') + ' will be gone for good.</p>' + (warn ? '<div class="info">This includes <b>' + warn + '</b>.</div>' : ''));
  go('Go back', () => ((picked = keep), inventory()));
  go('Scrap ' + list.length, () => {
    act('scrap', { ids: list.map((o) => o.id) });
    picked = null;
    inventory();
  }, 'gold');
}

// ---------- Stages, help ----------
el('trynow').onclick = () => act('push');
el('route').onclick = () => {
  const n = V.frontier.stage;

  const go = open('Stages', '<div class="chapterLine">Chapter '+V.chapter.number+' • '+V.chapter.name+'</div><p>Next at stage '+V.chapter.next+' • '+NSCore.chapter(V.chapter.next).name+'</p><div class="info"><b>Stage ' + n + ' • ' + C.types[V.frontier.match] + '</b><br>A ' + C.families[V.frontier.match].toLowerCase() + ' does 50% more damage here.<br>Power needed ' + fmt(V.frontier.goal,V.frontier.unit) + ' · You have ' + fmt(V.frontier.power,V.frontier.unit) + '</div><p>You push on by yourself. If a big zombie beats you, you fight easier zombies until you are stronger. Manual farming far below your best stage reduces drops.</p>' + (V.cleared ? '<p>Or stay on a cleared stage: <input id="farm" type="number" min="1" max="'+V.cleared+'" value="'+(V.farm||V.cleared)+'"></p>' : ''));
  if (V.cleared) go('Farm', () => {if(el('farm').reportValidity()&&act('farm',{stage:+el('farm').value}).ok)shut()});
  if (V.farm) go('Push • ' + n, () => (act('push'), shut()), 'green');
  else go('Done', shut, 'green');
};
el('help').onclick = () => {
  const go = open('How Night Shift works', '<p>Tap Advanced for four more upgrades. Critical damage unlocks double, triple and mega hits at levels 25, 100 and 200. Their colours are orange, red and purple. Loot luck improves Legendary gear rolls.</p><p>Each chapter lasts 100 stages. After trillions come Qa, Qi and larger units. Change notation in Effects.</p><ul class="guide"><li><b>Your survivor fights by himself,</b> also while you are away, for up to ' + V.awayHours + ' hours. Each rank adds more, up to 12.</li><li><b>Spend cash under the fight.</b> Hold a button to keep buying. Every 25 levels is a big jump, and there is no last level.</li><li><b>Every stage</b> is three crowds and one big zombie. Every zombie still standing is after you, and any wave can beat you. Kill them quickly, or freeze them so they cannot hit you. If your health hits zero you lose nothing. You earn on an easier stage until you are ready, or tap Try now.</li><li><b>Health</b> is how much you can take, and better hats and vests add to it. <b>Recovery</b> is how much of it comes back after each wave. It never works during one.</li><li><b>Every kill rolls for loot.</b> Even your first zombie can drop Legendary gear. Long dry spells improve your odds. Much earlier stages have worse odds. Automatic retreats protect your drops.</li><li><b>Photo wall:</b> every big win gets a photograph. Open one to fight him again and see how far you have come.</li><li><b>Pin a missing person</b> on the noticeboard. You find clues, then things of theirs, then them.</li><li><b>Double Acts:</b> each recruit changes how one of your abilities works. Have both in use and it happens by itself.</li><li><b>Your own rarity</b> goes up by doing three jobs, then winning a breakthrough fight. Tap your survivor under You to see them, and to choose your mutations.</li><li><b>Fusing</b> turns Legendary gear into Uber Rare, and Uber Rare into Mythic. Look under Gear.</li><li><b>Better gear</b> puts on the best things you have found for this stage.</li></ul>');
  go('Got it', shut, 'green');
};
el('levelbar').onclick = () => {
  const l = V.level;
  open('Level ' + l, '<p>Your first 100 level-ups each add 1.8% to base weapon damage. Kills give XP, and higher stages give more.</p><div class="info">Your bonus now <b>+' + (1.8 * Math.min(100, l - 1)).toFixed(1) + '% damage</b><br>' + fmt(l * l * 60 - V.xp) + ' XP to level ' + (l + 1) + '</div>')('Done', shut, 'green');
};
function soundIcon() {
  el('sound').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M2 9H6L12 4V20L6 15H2Z ' + (V.sound ? 'M15 8Q20 12 15 16M18 4Q27 12 18 20' : 'M15 9L22 16M22 9L15 16') + '"/></svg>';
  el('sound').ariaLabel = V.sound ? 'Turn sound off' : 'Turn sound on';
}
el('sound').onclick = () => {
  act('sound', { on: !V.sound });
  wakeSound();
  soundIcon();
  beep();
};

// ---------- The ability row ----------
const slotEls = [0, 1, 2].map((i) => {
  const b = make('button', 'slot');
  b.innerHTML = '<span class="pic"></span><span class="cool"></span><span class="name"></span>';
  b.onclick = () => {
    const id = V.slots[i];
    if (i >= V.slotCount) return say(i === 1 ? 'Find a second ability to open this slot' : 'Opens when you reach Uncommon');
    if (!id) return tab('abilities');
    if (byId(V.abilities, id).remaining > 0) return say(byId(C.abilities, id).name + ' is recharging');
    act('cast', { id });
  };
  el('slots').append(b);
  return b;
});
function paintSlots() {
  slotEls.forEach((b, i) => {
    const id = V.slots[i] || (i >= V.slotCount ? 'locked' : 'empty');
    const key = id + (V.abilities.find((a) => a.id === id)?.act || '');
    if (b.dataset.key !== key) {
      b.dataset.key = key;
      const a = byId(C.abilities, id);
      const pic = b.querySelector('.pic');
      pic.innerHTML = '';
      b.className = 'slot ' + (a ? '' : id) + (byId(V.abilities, id)?.act ? ' duo' : '');
      if (a) pic.append(abilityIcon(id));
      else pic.textContent = id === 'locked' ? '🔒' : '+';
      b.style.setProperty('--tone', a ? tones[a.rarity] : '#46527a');
      b.querySelector('.name').textContent = a ? a.name : id === 'locked' ? (i === 1 ? '2 cards' : 'Uncommon') : 'Empty';
      b.ariaLabel = a ? a.name : id === 'locked' ? 'Locked slot' : 'Empty slot';
    }
    const v = byId(V.abilities, id);
    const left = v ? v.remaining / byId(C.abilities, id).cooldown : 0;
    b.style.setProperty('--left', left * 360 + 'deg');
    b.classList.toggle('ready', !!v && left <= 0);
  });
  const auto = el('auto');
  auto.classList.toggle('on', V.auto);
  auto.ariaPressed = V.auto;
  txt('autostate', V.auto ? 'On' : 'Off');
  const b = el('boost');
  b.disabled = V.ready > 0;
  txt('boost', V.boost > 0 ? 'Overdrive ' + Math.ceil(V.boost / 1000) + 's' : V.ready > 0 ? 'Ready in ' + Math.ceil(V.ready / 1000) + 's' : 'Overdrive');
}
el('auto').onclick = () => {
  act('auto', { on: !V.auto });
  say(V.auto ? 'Auto on. Abilities fire as soon as they are ready.' : 'Auto off. Tap an ability when it lights up. Auto still works while you are away.');
};
el('boost').onclick = () => {
  if (act('overdrive').ok) {
    say('Overdrive: 60% more damage for 15 seconds');
    tune([330, 440, 660], 0.05);
  }
};
function paintTop() {
  const p=V.posters.find(p=>p.pinned);
  txt('briefTitle',p?'Looking for '+byId(C.recruits,p.id).name:'Crew register');
  txt('briefInfo',p?p.clues+' / 4 clues  ·  View poster':V.posters.filter(x=>x.found).length+' / '+V.posters.length+' found  ·  Open board');
  el('briefBar').style.width=100*(p?p.progress:V.posters.filter(x=>x.found).length/V.posters.length)+'%';
  txt('money', fmt(V.coins,V.cashExp));
  txt('scrap', fmt(V.scrap));
  txt('place', 'Stage ' + V.stage);
  txt('chapter',V.chapter.name);
  el('chapter').style.color=sky[(V.chapter.number-1)%10];
  el('chapter').title='Chapter '+V.chapter.number+' • Next chapter at '+V.chapter.next;
  txt('wage', '×2 cash');
  txt('status', V.farm ? (V.hold ? 'Farming' : 'Earning') + ' · Wave ' + (V.step + 1) + '/4' : 'Wave ' + (V.step + 1) + '/4');
  el('progress').style.width = V.progress * 100 + '%';
  txt('power', fmt(V.panel.power / calm(),V.panel.unit));
  txt('lvl', 'Lv ' + V.level);
  const base = (V.level - 1) ** 2 * 60;
  el('xpbar').style.width = Math.min(100, ((V.xp - base) / (V.level ** 2 * 60 - base)) * 100) + '%';
  txt('tally', fmt(V.total) + ' kills');
  const w = V.kit[0];
  const b = V.block;
  const tip = b && V.farm && !V.hold ? ' ' + advice() : '';
  const enough = b ? Math.max(1, Math.ceil(((b.power * (b.need || 1.1)) / V.might - 1) * 100)) : 0;
  const waiting = !!b && !!V.farm && !V.hold;
  el('trynow').hidden = !waiting;
  // Say why you are back on an easier stage, where you are looking
  if (waiting) txt('chapter', 'Stage ' + b.stage + ': ' + Math.min(99, Math.floor((100 * V.might) / V.retryAt)) + '% ready');
  if (waiting) txt('match', (b.step === undefined || b.step === 3 ? bigOne(b.stage).name + ' beat you' : 'Wave ' + (b.step + 1) + ' beat you') + ' on stage ' + b.stage + '. You need to be about ' + enough + '% stronger. Damage, Health and Recovery all count.' + tip);
  else txt('match', w.w === V.match ? C.types[V.match] + ': your ' + w.name + ' does ' + (w.r >= 4 ? 85 : 50) + '% more damage' : C.types[V.match] + ': a ' + C.families[V.match].toLowerCase() + ' does 50% more damage');
  document.querySelector('[data-tab=gear]').classList.toggle('news', better());
  document.querySelector('[data-tab=you]').classList.toggle('news', !!V.promotion || !!unpicked());
}

// ---------- Testing Grounds ----------
let run = null;
const keys = new Set();
let held = false;
let moveY = 0;
let moving = null;
let shooting = null;
const trialKind = (n) => 11 + ((Math.floor(n / 10) - 1 + 4) % 4);
class Trial extends Run {
  constructor(bout) {
    super();
    this.bout = bout;
    this.size(1280, 720);
    this.enemies = [];
    this.outfit = outfit;
    this.item = V.kit[0];
    this.gun = tool(this.item);
    this.s = V.trial.stats;
    if(this.bout)this.s={...this.s,hit:NSCore.shift(this.s.hit,this.s.unit-NSCore.combatExp(this.bout.q.stage))};
    this.mag = mags[this.item.w];
    Object.defineProperty(this, 'wallMax', { value: 320 + this.s.shield * 4 });
    this.wall.fill(this.wallMax);
    Object.assign(this, { round: 1, delay: 0.3, sent: 0, left: this.mag, ult: 0, traces: [], mode: 'fight', lost: false, kills: 0 });
    // A faster gun empties sooner, so it reloads sooner too
    this.reloadTime = Math.min(1.3, (1.3 * [4, 12, 1.65, 0.98, 1.6][this.item.w] * (1 + this.s.rate / 100)) / this.s.shots);
    this.player.x = 228;
  }
  get number() {
    if (this.bout) return 1;
    return Math.min(48, 8 + this.round * 2);
  }
  step(dt) {
    this.time += dt;
    this.cool -= dt;
    this.kick = Math.max(0, this.kick - dt);
    if (this.reload > 0) {
      this.reload = Math.max(0, this.reload - dt);
      if (!this.reload) this.left = this.mag;
    }
    const p = this.player;
    let dy = +(keys.has('s') || keys.has('arrowdown')) - +(keys.has('w') || keys.has('arrowup'));
    if (moveY) dy = clamp((moveY - p.y) / 10, -1, 1);
    p.y = clamp(p.y + dy * dt * 385, this.foot(0), this.foot(6));
    p.walk = Math.abs(dy);
    p.step += dt * 10 * p.walk;
    if (this.bout && (this.delay -= dt) <= 0 && !this.sent) {
      this.sent = 1;
      const who = bigOne(this.bout.q.stage);
      const z = this.makeZombie(3, who.k, 1180);
      z.hp = z.hpMax = this.bout.hp;
      z.pace = 40;
      z.stop = 0;
      this.enemies.push(z);
      this.began = this.time;
    } else if (!this.bout && (this.delay -= dt) <= 0 && this.sent < this.number) {
      const last = ++this.sent === this.number && this.round % 5 === 0;
      const k = last ? trialKind(this.round * 2) : [0, 0, 1, 2, 3, 4, 5][Math.floor(Math.random() * Math.min(7, 2 + this.round / 2))];
      const z = this.makeZombie(Math.floor(Math.random() * 7), k, 1310);
      z.hp = z.hpMax = (last ? 700 : [85, 65, 125, 220, 170, 340][k]) * Math.exp(Math.max(-460,Math.min(470,(this.round-1)*Math.log(1.135)-this.s.unit*Math.LN10)));
      z.pace = (last ? 37 : k === 1 ? 121 : k === 3 || k === 5 ? 45 : 72) * Math.min(1.8, 1 + this.round * 0.025);
      z.stop = 0;
      this.enemies.push(z);
      this.delay = Math.max(0.22, 0.95 - this.round * 0.045);
    }
    if (held && !this.reload && this.cool <= 0) this.shoot();
    this.enemies = this.enemies.filter((z) => z.hp > 0);
    for (const z of this.enemies) {
      z.flash = Math.max(0, z.flash - dt);
      if (z.stop > this.time) continue;
      z.phase += dt * 6;
      if (z.x > this.line + 35 || !this.wall[z.lane]) z.x -= z.pace * dt;
      else this.wall[z.lane] = Math.max(0, this.wall[z.lane] - dt * (z.k.boss ? 110 : 35 + this.round * 3));
      if (z.x < 24) this.lost = true;
    }
    if (this.bout && this.sent && !this.enemies.length && !this.ended) {
      this.ended = true;
      const { q } = this.bout;
      const took = (this.time - this.began) * 1000;
      boom();
      setTimeout(() => {
        if (!run?.ended) return;
        const go = open(bigOne(q.stage).name + ' is down', '<div class="tallies"><div><b>' + seconds(q.time) + '</b>your shift, back then</div><div><b>' + seconds(took) + '</b>you, just now</div></div>');
        go('Again', () => bout(q, this.bout.hp), 'green');
        go('Back to shift', () => switchMode(false));
      }, 700);
    } else if (!this.bout && !this.enemies.length && this.sent >= this.number) {
      if (this.round === 5 && !V.cert.includes(this.item.w)) this.stamped = this.time;
      NSCore.act(S, 'trial', { w: this.item.w, wave: this.round }, now());
      refresh();
      this.round++;
      this.sent = 0;
      this.delay = 1.1;
      this.wall = this.wall.map((x) => Math.min(this.wallMax, x + 45));
      save();
    }
    this.traces = this.traces.filter((l) => l.end > this.time);
  }
  hit(z, dmg) {
    if (z.hp <= 0) return;
    z.hp -= dmg;
    z.flash = 0.08;
    if (z.hp <= 0) this.kills++;
  }
  trace(x, y, X, Y, a) {
    this.traces.push({ x, y, X, Y, a, end: this.time + 0.105 });
  }
  shoot() {
    const i = this.item.w;
    const l = this.item.r >= 4;
    const power = this.time < this.ult ? 1.65 : 1;
    this.shots++;
    this.kick = 0.115;
    this.cool = 1 / this.s.shots;
    if (!--this.left) this.reload = this.reloadTime;
    beep([460, 300, 125, 195, 100][i], 0.1, 0.04);
    const { x, y } = this.pivot();
    const a = this.angle();
    const num = i === 2 ? (l ? 10 : 5) : 1;
    for (let j = 0; j < num; j++) {
      const ang = a + (j - (num - 1) / 2) * 0.036;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let end = 1540;
      let pierce = i === 3 ? (l ? 100 : 2) : 1;
      const cand = [];
      for (const z of this.enemies) {
        const s = z.k.size * this.scale;
        const rx = z.x - x;
        const ry = this.foot(z.lane) - y - 50 * s;
        const t = rx * dx + ry * dy;
        if (z.hp > 0 && t > 0 && ((t * dx - rx) / (33 * s)) ** 2 + ((t * dy - ry) / (57 * s)) ** 2 < 1) cand.push({ z, t, head: t * dy - ry < -12 * s });
      }
      for (const { z, t, head } of cand.sort((p, q) => p.t - q.t)) {
        const dmg = (this.s.hit * power) / (i === 2 ? 5 : 1) / (l ? 1.45 : 1);
        if (i === 0 && this.shots % 4 === 0) z.stop = this.time + 1.5;
        this.hit(z, dmg * (head ? (i === 3 && l ? 4 : 2) : 1) * (i === 0 && l && z.stop > this.time ? 3 : 1));
        if (i === 1 && this.shots % (l ? 3 : 6) === 0)
          for (const v of this.enemies.filter((v) => v !== z && v.hp > 0).sort((p, q) => Math.abs(p.x - z.x) - Math.abs(q.x - z.x)).slice(0, l ? 2 : 1)) {
            this.hit(v, dmg * 2);
            this.trace(z.x, this.foot(z.lane) - 50, v.x, this.foot(v.lane) - 50, '#79fbfb');
          }
        if (i === 4)
          for (const v of this.enemies)
            if (v !== z && Math.hypot(v.x - z.x, (v.lane - z.lane) * this.row) < (l ? 260 : 130)) {
              this.hit(v, dmg * (l ? 1 : 0.6));
              this.trace(z.x, this.foot(z.lane) - 50, v.x, this.foot(v.lane) - 50, accents[i]);
            }
        if (!--pierce) {
          end = t;
          break;
        }
      }
      const from = Math.min(this.gun.length, end);
      this.trace(x + dx * from, y + dy * from, x + dx * end, y + dy * end, accents[i]);
    }
  }
  draw() {
    backdrop(720, this.time);
    for (let i = 0; i < 7; i++) barricade(this, i);
    for (const z of this.enemies) {
      const y = this.foot(z.lane);
      NS.zombie(z.type, z.x, y, { phase: z.phase, hp: z.hp / z.hpMax, flash: z.flash, time: this.time, scale: this.scale, biting: z.x <= this.line + 35 && this.wall[z.lane] ? 1 : 0 });
    }
    const p = this.player;
    NS.survivor(p.x, p.y, { ...p, gun: this.gun, time: this.time, aim: [this.aim.x, this.aim.y], scale: this.scale, reload: this.reload, kick: this.kick, outfit });
    for (const l of this.traces) tracer(l.x, l.y, l.X, l.Y, l.a, (l.end - this.time) * 10);
    c.drawImage(fg, 0, 515, 1280, 205);
    const { x, y } = this.aim;
    dot(x, y, 13, null, INK, 5);
    dot(x, y, 13, null, 'white', 2);
    dot(x, y, 3, '#ffbf35', INK);
    txt('wave', this.bout ? bigOne(this.bout.q.stage).name + ' • ' + (this.sent ? ((this.ended ? this.done ?? (this.done = this.time) : this.time) - this.began).toFixed(1) : '0.0') + 's' : this.stamped && this.time - this.stamped < 4 ? 'GDS • Certified!' : 'Test ' + this.round + ' • ' + this.kills + ' kills');
    txt('ammo', this.reload ? 'Reloading…' : this.item.name + '  ' + this.left + ' / ' + this.mag);
    txt('ult', this.ult > this.time ? 'Boosted' : this.ult && this.ult + 14 > this.time ? 'Ready in ' + Math.ceil(this.ult + 14 - this.time) + 's' : 'Overdrive');
  }
}
function letGo() {
  held = false;
  moveY = 0;
  moving = shooting = null;
  keys.clear();
}
function switchMode(on, bout = null) {
  letGo();
  run = on ? new Trial(bout) : null;
  el('stage').classList.toggle('active', on);
  el('manual').hidden = !on;
  el('idle').hidden = on;
  modal.close();
  scene();
  lastFrame = performance.now();
  if (!on) paintPanels(true);
}
function pauseTest() {
  letGo();
  const go = open(run.lost ? 'Line overrun' : 'Test paused', '<p>' + run.item.name + ' · ' + plural(run.kills, 'kill') + ' · ' + plural(run.round - 1, 'wave') + ' cleared</p><p>Your best is ' + plural(V.best, 'wave') + '. Your shift is still running.</p>');
  if (run.lost) go('Try again', () => switchMode(true, run.bout), 'green');
  else go('Resume', () => modal.close(), 'green');
  go('Back to shift', () => switchMode(false));
}
el('test').onclick = () => {
  const touchy = matchMedia('(pointer: coarse)').matches;
  const go = open('Testing Grounds', '<small>' + V.kit[0].name + ' • best wave ' + V.best + '</small><p>Take over and shoot for yourself. Stop zombies reaching the left edge. Clear wave 5 to earn this weapon’s certificate.</p><p>' + (touchy ? 'Best with your phone on its side. Drag behind the wall to move. Hold on a target to fire.' : 'W and S to move. Aim and hold to shoot. R reloads. Space is Overdrive.') + '</p><p>There are no rewards here, and your shift carries on.</p>');
  go('Start', () => switchMode(true), 'green');
  go('Not now', shut);
};
el('pause').onclick = pauseTest;
el('ult').onclick = () => {
  if (run && (!run.ult || run.time >= run.ult + 14)) {
    run.ult = run.time + 5;
    beep(940);
  }
};
addEventListener('keydown', (e) => {
  if (!run || modal.open) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  if (k === 'escape') {
    e.preventDefault();
    pauseTest();
  }
  if (k === 'r' && !run.reload && run.left < run.mag) run.reload = run.reloadTime;
  if (k === ' ') el('ult').click();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', letGo);
function pos(e) {
  const r = field.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * (run ? 720 : H)) / r.height };
}
field.onpointerdown = (e) => {
  const { x, y } = pos(e);
  if (!run) {
    // The noticeboard in the yard opens the posters
    if (V.yard.includes('noticeboard') && x > 352 && x < 432 && y > 178 && y < 255) tab('board');
    return;
  }
  field.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'mouse' && x < run.line && !run.enemies.some((z) => Math.abs(x - z.x) < 50 && Math.abs(y - run.foot(z.lane) + 50) < 65)) {
    moving = e.pointerId;
    moveY = y;
    return;
  }
  shooting = e.pointerId;
  held = true;
  run.aim = { x, y };
};
field.onpointermove = (e) => {
  if (!run) return;
  if (e.pointerId === moving) moveY = pos(e).y;
  else if (e.pointerType === 'mouse' || e.pointerId === shooting) run.aim = pos(e);
};
field.onpointerup = field.onpointercancel = (e) => {
  if (e.pointerId === moving) {
    moving = null;
    moveY = 0;
  }
  if (e.pointerId === shooting) held = false;
};

// ---------- The clock ----------
let lastFrame = 0;
let lastTop = 0;
let here = false; // false for the first look after opening the page
function forward() {
  const before = V;
  if (stale) return;
  // Being here is a fact the page knows, so it tells the core
  const events = NSCore.advance(S, now(), here);
  here = true;
  refresh();
  if (events[0]?.type === 'returned') {
    line2 = [];
    waveNow = -1;
    fx = [];
    later = [];
    if (events[0].elapsed > 120000 && !run) reveals.unshift(() => report(events[0], before));
    else for (const id of events[0].recruits) reveals.push(() => meet(id));
    for (const a of V.abilities) if (a.level) known.add(a.id);
    return;
  }
  tell(events);
}
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  // A slow start can put the last frame after this one. Time never runs backwards
  const dt = clamp((t - lastFrame) / 1000, 0, 0.08);
  lastFrame = t;
  forward();
  if (run) {
    if (modal.open) return;
    for (let left = dt; left > 0 && !run.lost; left -= 0.016) run.step(Math.min(0.016, left));
    if (run.lost) pauseTest();
    run.draw();
    return;
  }
  if (t - lastTop > 100) {
    lastTop = t;
    paintTop();
    paintSlots();
    paintPanels(false);
    nextReveal();
  }
  if (modal.open) return;
  renderShift(dt);
  drawMonitor(t);
}
function renderShift(dt){
  const speed = slow > 0 ? 0.35 : 1;
  slow = Math.max(0, slow - dt);
  clock += dt * speed;
  for (const l of later.filter((l) => l.at <= clock)) {
    later.splice(later.indexOf(l), 1);
    l.fn();
  }
  moveOn(dt);
  walkOn(dt * speed);
  lineUp(dt * speed);
  trouble(dt * speed);
  draw(dt * speed);
}
function checkpoint() {
  if (!S) return;
  forward();
  save();
}
document.addEventListener('visibilitychange', () => {
  if (!S) return;
  if (document.hidden) {
    checkpoint();
    if (run && !modal.open) pauseTest();
  } else {
    lastFrame = performance.now();
    forward();
    line2 = [];
    waveNow = -1;
  }
});
// A tab in the background is still on shift, so it keeps earning double
let quiet = 0;
setInterval(() => {
  if (!S || !V || !document.hidden) return;
  forward();
  if (now() - quiet > 20000) {
    quiet = now();
    save();
  }
}, 1000);
addEventListener('pagehide', () => !document.hidden && checkpoint());
let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!S || run) return;
    scene();
    paintPanels(true);
  }, 150);
});
document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
function start() {
  scientific=read(KEY+'.notation')==='sci';
  if (!S.started) NSCore.act(S, 'start', {}, now());
  refresh();
  for (const a of V.abilities) if (a.level) known.add(a.id);
  buildYou();
  scene();
  soundIcon();
  forward();
  develop();
  tab('you');
  paintTop();
  save();
  if (moved)
    reveals.unshift(() => open('Welcome back', '<p>Your earlier Night Shift progress is here. The original save is still on this device.</p><p>Search fallen zombies for gear, clues and sealed catalysts. Even the first one could be carrying a Legendary.</p>')('Let’s go', shut, 'green'));
  setInterval(() => !document.hidden && checkpoint(), 4000);
  document.fonts?.load('italic 700 30px Barlow').catch(() => {}); // Navigation can cancel the optional preload.
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
// Night Shift 0.08 • desk and archive
const strokes = [
 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21v-2a8 6 0 0 1 16 0v2Z',
 'M14 2L4 14h7l-1 8 10-13h-7Z',
 'M3 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M1 20q5-14 10 0ZM13 20q5-14 10 0Z',
 'M4 4h16v17H4ZM9 2h6v5H9ZM8 13h8M8 17h5',
 'M8 7V3h8v4M5 7h14l2 14H3ZM7 14h10v5H7Z',
 'M3 3h18v18H3ZM3 12h18M10 7h4M10 16h4',
 'M3 6h5l2-3h4l2 3h5v14H3ZM8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
 'M3 4h18v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6ZM12 8v8M8 12h8',
 'M2 4h20v14H2ZM8 21h8M12 18v3M6 8h3',
 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z'
];
document.querySelectorAll('nav button,#tools button').forEach((b,i)=>{
 const k=b.dataset.tab?i-5:i+5;
 b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="'+['#91dbff','#ffdc63','#87f1aa','#ffc594','#e5b2ff','#fff','#ffd779','#a8f2d2','#8ce5ff','#e4aaff'][k]+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="'+strokes[k]+'"/></svg>');
});
function fold(on){
 el('beta').classList.toggle('fold',on);
 write(KEY+'.fold',on?'1':'0');
}
el('fold').onclick=()=>fold(true);
const badge=el('beta').querySelector('b');
badge.tabIndex=0;badge.role='button';badge.onclick=()=>fold(!el('beta').classList.contains('fold'));
badge.onkeydown=e=>{if(['Enter',' '].includes(e.key))badge.click()};
if(read(KEY+'.fold')==='1')el('beta').classList.add('fold');

function previewBest(){
 if(!better())return say('Your current gear already wins here.');
 const next=structuredClone(S);
 NSCore.act(next,'best');
 const v=NSCore.view(next);
 const plan=V.farm&&!V.hold?'frontier':'stats';
 const rows=v.kit.map((o,i)=>o.id===V.kit[i].id?'':'<p>'+C.slots[i]+' • '+V.kit[i].name+' → <b>'+o.name+'</b><br>'+[o.signature,...o.traits.map(k=>C.traits[k][0])].filter(Boolean).join(' · ')+'</p>').join('');
 const go=open('Better gear','<div class="info">Stage '+(plan==='frontier'?V.frontier.stage:V.stage)+' • Power '+fmt(V[plan].power,V[plan].unit)+' → '+fmt(v[plan].power,v[plan].unit)+'</div>'+rows+'<p>Double Acts stay active. Power excludes situational traits. Your old kit stays in your bag.</p>');
 const ids=v.kit.map(o=>o.id);
 go('Equip these',()=>{
  const check=structuredClone(S);NSCore.act(check,'best');
  if(check.kit.some((o,i)=>o.id!==ids[i])){shut();return previewBest()}
  act('best');shut();
 },'green');go('Cancel',shut);
}
function showTraits(o,old){
 const box=el('modal').querySelector('.info');
 for(const text of o.signs||[])box.append(make('p','ledgerStatus',text));
 if(old.id!==o.id&&old.traits.length)box.append(make('p','','Current • '+old.traits.map(k=>C.traits[k][0]).join(' / ')));
 o.traits.forEach((k,index)=>{
  const row=make('div','traitline','<div><b>'+C.traits[k][0]+'</b><br>'+C.traits[k][1]+'</div>');
  const btn=button(row,o.lock?'Protected':'Reroll · '+o.reroll,()=>{
   const go=open('Change '+C.traits[k][0]+'?', '<p>Spend '+o.reroll+' scrap to replace just this trait on '+o.name+'. The replacement is random and always different.</p>');
   go('Spend '+o.reroll+' scrap',()=>{act('reroll',{id:o.id,index});detail(o.id)},'gold');go('Cancel',()=>detail(o.id));
  });
  btn.disabled=o.lock||V.scrap<o.reroll;box.append(row);
 });
}
function indexGrid(title){
 const root=el('modal'),grid=make('div','index');
 root.insertBefore(make('h3','',title),el('actions'));root.insertBefore(grid,el('actions'));
 return (name,art,desc,on,col,click)=>{
  const b=make('button',on?'':'unknown');if(on)b.style.setProperty('--edge',col||'#85dbe9');
  if(art)b.append(art);
  b.append(document.createTextNode(on?name:'???'),make('small','',desc));
  if(click)b.onclick=click;else b.disabled=true;
  grid.append(b);
 };
}
function album(){
 const go=open('Photo wall',V.records.length?'<p>Pick a photograph to face that boss again.</p>':'<p>Your first big win goes here. Try the same fight later and see how much faster you are.</p>',true);
 const card=indexGrid('Then & now');
 for(const q of V.records)card(bigOne(q.stage).name,mini(q),'Stage '+q.stage+' · '+seconds(q.time)+' → '+seconds(q.best),true,'#ffd779',()=>compare(q.id));
 go('Back to shift',shut);
}
el('album').onclick=album;
function locker(){
 const go=open('Evidence locker','<p>Filed for good, even after scrapping. Earlier finds use the equipment still on your save.</p>',true);
 const item=indexGrid('Equipment • '+Object.keys(V.files).length+' / 32');
 for(const prefix of ['G','L','U','M'])for(let i=0;i<8;i++){
  const f=V.files[prefix+i],tier=' LUM'.indexOf(prefix),gold=tier>0,slot=Math.max(0,i-4);
  const top=C.finest[3+Math.max(0,tier)],made=top&&(slot?top.wear[slot]:top.arms[i]);
  const o={s:slot,w:slot?0:i,r:tier>1?3+tier:f?.rarity||0,art:made?made[1]:null};
  const name=made?made[0]:slot?(gold?['','Thinking Cap','High Vis','Helping Hands']:['','Helmet','Chest','Gloves'])[slot]:(gold?C.legends:C.families)[i];
  item(name,gearIcon(o),f?C.rarities[o.r]+' • '+f.count+' found':(gold?C.rarities[3+tier]+' ':'')+C.slots[slot],!!f,tones[o.r],f?()=>{
   const back=open(name,'<div class="heroitem" id="filePic"></div><p class="centre">'+(f.stage?'First found at stage '+f.stage:'Already in your kit')+' · '+f.count+' found</p><p class="centre">'+(slot?'Best rarity • '+C.rarities[o.r]:fmt(f.kills)+' kills credited to your survivor with this weapon')+'</p><div class="info">'+(gold?C.signatures[i]:slot?'“Uniform allowance declined.”':'Strong against '+C.types[i].toLowerCase()+'.')+'</div>');
   el('filePic').append(gearIcon(o));back('Back to locker',locker);
  }:null);
 }
 const team=indexGrid('Missing persons • '+V.posters.filter(p=>p.found).length+' / '+C.recruits.length);
 for(const p of V.posters){const r=byId(C.recruits,p.id);team(r.name,portrait(r.id),p.found?r.job:p.clues+' / 4 clues',p.found,tones[r.rarity],()=>openPoster(r.id))}
 const cards=indexGrid('Abilities');
 for(const a of V.abilities){const info=byId(C.abilities,a.id);cards(info.name,abilityIcon(a.id),a.level?'Level '+a.level:C.rarities[info.rarity],!!a.level,tones[info.rarity],()=>tab('abilities'))}
 const acts=indexGrid('Double Acts');
 for(const a of C.acts){const on=V.discovered.includes(a.id);acts(a.name,null,on?a.description:'Pair '+byId(C.recruits,a.crew).name+' with '+byId(C.abilities,a.ability).name,on,'#ffdb77')}
 const bossesGrid=indexGrid('Boss files');
 for(let n=3;n<=Math.min(1000,Math.max(40,V.cleared+5));n=n===3?5:n+5){
  const who=bigOne(n);bossesGrid(who.name,null,'Stage '+n,V.cleared>=n);
 }
 go('Photo wall',album);go('Close',shut);
}
el('locker').onclick=locker;
function options(){
 const go=open('Effects & numbers','<p>Switch off any visual effect. All earned abilities stay active.</p>');
 const format=make('div','traitline','<div><b>Large numbers</b><br>'+(scientific?'1.25e18':'1.25Qi')+'</div>');
 button(format,scientific?'Scientific':'Short',()=>{scientific=!scientific;write(KEY+'.notation',scientific?'sci':'short');paintPanels(true);options()});
 el('modal').insertBefore(format,el('actions'));
 for(let i=1;i<6;i++){
  const row=make('div','traitline','<div><b style="color:'+tones[i]+'">'+C.ranks[i].name+'</b><br>'+C.perks[i]+'</div>');
  button(row,V.visual&(1<<(i-1))?'On':'Off',()=>{act('visual',{index:i-1});options()});
  el('modal').insertBefore(row,el('actions'));
 }
 go('Done',shut);
}
el('effects').onclick=options;
function rankFX(t,hot){
 const lead=leader(),gunOf=tool(V.kit[0]);
 const x=HERO.x,y=HERO.y;
 if(V.rank>=2&&(V.visual&2)&&lead&&cheer<=t){
  const u=(t*2)%1;
  seg(x+70+u*(lead.x-x-70),y-70+u*(lead.y-50-y+70),x+70+(u+.1)*(lead.x-x-70),y-70+(u+.1)*(lead.y-50-y+70),'#72dfff',4);
 }
 if(V.rank>=3&&(V.visual&4)){
  for(let i=0;i<3;i++){
   const a=t*2+i*2.1,r=58;
   const u=x+Math.cos(a)*r,v=y-58+Math.sin(a)*60;
   seg(u,v,u+6,v-12,'#de99ff',3);seg(u+6,v-12,u-4,v-8,'#f5dfff',3);
  }
 }
 if(hot&&V.rank>=4&&(V.visual&8))glow(x,y-66,112,'#ffbb4477');
 if(V.rank>=5&&(V.visual&16)&&V.play%6000<420){
  const k=V.play%6000/420;
  c.save();c.globalAlpha=.5*(1-k);
  NS.survivor(x-14-30*k,y-4,{scale:HERO.s,time:t,gun:gunOf,aim,kick:.05,outfit});
  c.restore();
 }
}
let lastSignature=-10;
function signature(id){
 const gunOf=tool(V.kit[0]);
 const bit={'Power shot':2,'Arc charge':4,'Gold rush':8,Afterimage:16}[id];
 if(bit&&!(V.visual&bit))return;
 const x=inLineFront(),y=HERO.y-40;
 if(id==='Special Delivery'||id==='Overdue'){
  const parcel=id==='Overdue';
  add(.55,k=>local(x,Math.min(1,k*2)*y,parcel?.67:1,k-.45,()=>{
   rect(-31,-26,62,52,parcel?'#eea06a':'#73edbd',INK,5,5);rect(-6,-26,12,52,'#ffe997');seg(-31,0,31,0,INK,3);
  }));after(.26,()=>burst(x,y,80));
 }else if(['Wrong Number','Annual Leave','Helping Hands'].includes(id)){
  add(.45,k=>{c.save();c.globalAlpha=.85*(1-k);
   if(id==='Helping Hands'){for(let j=0;j<2;j++){dot(275,HERO.y-150+j*44,15,'#ffce9d',INK,3);rect(280,HERO.y-162+j*44,43,16,'#97d9ff',INK,3,4)}}
   else NS.survivor(HERO.x+70,HERO.y-50,{scale:1,gun:gunOf,time:clock,aim,outfit});
   seg(HERO.x+90,HERO.y-106,x,y,'#ffe878',5);c.restore()});
 }else if(id==='Gold rush'||id==='Last Orders'){
  for(let i=0;i<3;i++)after(.09*i,()=>burst(x+i*50,y,100));
 }else if(id==='Arc charge')add(.55,k=>seg(HERO.x+60,HERO.y-70,x,y-100*k,'#ce75ff',6));
 if(clock-lastSignature>2.2){lastSignature=clock;float(HERO.x+40,HERO.y-165,id.toUpperCase(),22,'#ffe195')}
}

const caseNames=['Lone worker','Power cut','No overtime authorised'];
const limits=['Crew stay home.','Abilities disabled.','Overdrive disabled.'];
function cases(){
 const unlocked=V.cleared>=100;
 const go=open('Overtime','<p>'+(unlocked?'Three thirty-second tests. The boss scales with your weapon. Set a personal best. Your regular shift keeps running.':'Clear stage 100 for three challenge fights. Nothing expires.')+'</p>');
 caseNames.forEach((name,i)=>{
  const row=make('div','traitline','<div><b>'+name+'</b><br>'+limits[i]+'<br>'+(V.cases[i]?'Best • '+seconds(V.cases[i]):'No time yet')+'</div>');
  button(row,unlocked?'Fight':'Locked',()=>caseFight(i),'gold').disabled=!unlocked;
  el('modal').insertBefore(row,el('actions'));
 });
 go('Done',shut);
}
function caseFight(i){
 const s=NSCore.overtime(S,i),hero={...today(s.farm),crew:s.crew.filter(Boolean)},max=s.targets[0].max;
 s.casting=true;
 const go=open(caseNames[i],'<p class="centre">'+limits[i]+' Auto is on.</p><canvas id="arenaCase" style="width:100%;border-radius:12px"></canvas><h2 class="centre" id="caseTime"></h2>');
 const node=el('arenaCase'),start=performance.now(),at=s.at;
 const boost=go(i===2?'No Overdrive':'Overdrive',()=>{NSCore.act(s,'overdrive');boost.disabled=true},'gold');
 boost.disabled=i===2;
 go('Back',cases);
 function step(t){
  if(!node.isConnected||!modal.open)return;
  NSCore.advance(s,at+Math.max(0,Math.floor(t-start)));
  const {won,done,time}=s.replay;
  drawOn(node,480,330,()=>snapshot(hero,{rise:1,fall:won?1:0,kick:Math.sin(t/50)*.08,flash:0,hp:(s.targets[0]?.hp||0)/max},t/1000));
  txt('caseTime',done?(won?'Cleared in '+seconds(time):'Time up • Try a different pairing'):seconds(30000-time)+' left • '+Math.ceil(100*(s.targets[0]?.hp||0)/max)+'% health');
  if(!done)return requestAnimationFrame(step);
  boost.disabled=true;
  if(won){act('caseBest',{index:i,time});save();shutter()}
  go('Again',()=>caseFight(i));
 }
 requestAnimationFrame(step);
}
el('cases').onclick=cases;

// A single save owner. The monitor receives frames only.
let monitorWindow=null,monitorCanvas=null,monitorAt=0;
function drawMonitor(t){
 if(!monitorWindow||monitorWindow.closed||t-monitorAt<65)return;
 monitorAt=t;
 const g=monitorCanvas.getContext('2d');
 g.fillStyle='#0c1226';g.fillRect(0,0,640,270);
 const k=Math.min(640/field.width,230/field.height);
 g.drawImage(field,(640-field.width*k)/2,0,field.width*k,field.height*k);
 g.font='bold 18px sans-serif';g.fillStyle='#87ffd8';
 g.fillText('●  CAM 01    /    STAGE '+V.stage+'    ·    '+fmt(V.total)+' KILLS',14,256);
 g.fillStyle='#ffe178';g.textAlign='right';g.fillText('$'+fmt(V.coins,V.cashExp),624,256);g.textAlign='left';
}
el('camera').onclick=async()=>{
 if(monitorWindow&&!monitorWindow.closed){monitorWindow.close();return}
 let win;
 try{
  win=window.documentPictureInPicture?await window.documentPictureInPicture.requestWindow({width:480,height:204}):window.open('','_blank','popup,width=480,height=205');
 }catch{win=null}
 if(!win)return say('Allow popups to open the camera.');
 monitorWindow=win;
 const doc=win.document;doc.title='Night Shift • CAM 01';
 monitorCanvas=doc.createElement('canvas');monitorCanvas.width=640;monitorCanvas.height=270;
 monitorCanvas.style.cssText='width:100%;height:100%;object-fit:contain';
 doc.body.style.cssText='margin:0;background:#0c1226;height:100vh';doc.body.append(monitorCanvas);
 const watch=t=>{
  if(win.closed||win!==monitorWindow)return;
  if(document.hidden&&!run&&!stale&&V){forward();renderShift(.1)}
  drawMonitor(performance.now());win.setTimeout(watch,100);
 };
 win.addEventListener('pagehide',()=>{if(monitorWindow===win)monitorWindow=null});
 watch();
};
addEventListener('pagehide',()=>monitorWindow?.close());

el('brief').onclick=()=>{const p=V.posters.find(p=>p.pinned);if(p)openPoster(p.id);else tab('board')};
if (begin()) start();
})();

'use strict';
// Night Shift equipment and Breakthrough portraits. Use the caller's c.
// t is in seconds. No canvas, timer or game state belongs to this file.
const muzzleAt = {
  scar: 77,
  hold: 58,
  noise: 71,
  sick: 88,
  returned: 70,
  permanent: 78,
  conference: 66,
  eviction: 76,
  retirement: 88,
  final: 78,
  aug: 72,
  ninety: 55,
  single: 66,
  tube: 59,
  overdue: 79,
  wrong: 83,
  orders: 70,
  leave: 87,
  special: 72,
};
const shiftInk = {
  gold: '#ffc444',
  steel: '#434b66',
  silver: '#a7b8ce',
  ice: '#eeffff',
  ruby: '#ef2546',
  blood: '#8d1536',
  dark: '#232339',
  cyan: '#4af5f7',
  violet: '#9568f5',
  box(x, y, w, h, f, r = 2) {
    rect(x, y, w, h, f, INK, 3, r);
  },
  grip() {
    path('M-5 2L7 3L3 21L-10 20Z', '#353449');
    line('M6 14H13L16 5', INK, 3);
    seg(-5, 15, 1, 15, '#8890a7', 2);
  },
  hinge() {
    path('M-33 -10L-12 -10L-5 -6V4L-20 3L-29 10H-34Z', '#343245');
    seg(-33, -10, -34, 10, INK, 5);
    seg(-28, -6, -15, -6, '#727c99', 3);
  },
  lens(x, y, r, t, color = '#52faff') {
    dot(x, y, r, INK);
    dot(x, y, r * 0.7, color);
    dot(x - 1, y - 1, r * (0.31 + 0.1 * Math.sin(t * 4)), '#fff');
    glow(x, y, r * 1.7, color + '44');
  },
  // Common silhouette ties the two rifle ranks together.
  rifle(t, up) {
    const { box, grip, steel, ruby, ice, silver } = shiftInk,
      body = up ? ice : '#d6a05c',
      shade = up ? silver : '#935a37';
    grip();
    path('M-35 -12H-16L-7 -7V4L-21 3L-32 13H-36Z', body);
    line('M-32 7L-22 0H-13', shade, 4);
    seg(-36, -11, -36, 12, INK, 5);
    box(-16, -10, 7, 15, steel);
    path('M16 3L32 4L36 24L20 25Z', steel);
    seg(21, 18, 33, 16, ruby, 4);
    box(50, -5, 24, 7, steel);
    box(68, -8, up ? 10 : 9, 12, up ? ice : steel);
    path('M-10 -12H58V3H34L31 10H14L10 5H-9Z', body);
    line('M-7 1H14L18 6H28', shade, 4);
    line('M-8 -12H57M52 -13V-18', INK, 4);
    box(4, -20, 15, 8, steel);
    seg(15, -17, 16, -17, ruby, 4);
    if (up) {
      path('M-9 -9H34L25 0H-8Z', '#292343');
      seg(-4, -5, 24, -5, ruby, 5);
      shiftInk.lens(12 + 10 * Math.sin(t * 3), -5, 4, t, '#ff6370');
      for (let i = 0; i < 3; i++) seg(35 + 7 * i, -1, 40 + 7 * i, -8, '#506686', 3);
      seg(71, -5, 71, 1, ruby, 3);
    } else {
      seg(-4, -6, 17, -6, INK, 3);
      seg(-2, -7, 4, -7, '#fff0b0', 2);
      for (let i = 0; i < 4; i++) seg(28 + i * 7, -6, 30 + i * 7, -6, '#543223', 3);
      rect(48, 0, 8, 3, ruby);
    }
  },
};
const armoury = {
  tube(t = 0) {
    const { box, grip, steel } = shiftInk;
    grip();
    box(21, 4, 10, 16, steel);
    line('M3 -10V-22H15V-10M38 -12V-19', INK, 4);
    box(-35, -13, 89, 22, '#627343', 4);
    path('M-30 -12L-42 -19V15L-30 8Z', steel);
    box(-21, -14, 14, 24, '#373c4b');
    box(45, -17, 14, 30, steel, 3);
    seg(51, -12, 51, 8, '#c599ff', 4);
    seg(0, -8, 36, -8, '#b8ca7a', 3);
    line('M3 4L8 -3M13 4L18 -3', '#323a29', 4);
  },
  overdue(t = 0) {
    const { box, grip, steel, gold } = shiftInk;
    grip();
    path('M-37 -9H-11L-5 -4V3L-21 5L-35 14Z', '#824327');
    line('M-33 7L-23 0H-12', gold, 4);
    path('M14 4L30 3L34 23L17 24Z', steel);
    seg(20, 19, 30, 18, gold, 4);
    box(46, -5, 29, 6, steel);
    box(69, -7, 10, 10, gold);
    path('M-13 -11H28L37 -8H55V4H29L26 9H13L9 4H-13Z', gold);
    box(29, -9, 24, 13, '#914923');
    line('M-6 -11V-16H1M52 -9V-18L57 -10', INK, 4);
    seg(-6, -5, 16, -5, INK, 4);
    seg(-6, -6, 0, -6, '#fff7bf', 2);
    for (let i = 0; i < 3; i++) seg(34 + i * 6, 0, 36 + i * 6, -5, '#ffcc63', 3);
  },
  wrong(t = 0) {
    const { box, grip, hinge, gold, steel } = shiftInk;
    hinge();
    grip();
    box(37, -6, 44, 8, steel);
    box(71, -9, 12, 13, gold);
    line('M28 -12L33 -22H49L53 -11M53 3L69 16M53 4L61 19', INK, 4);
    box(12, 3, 25, 21, '#615134', 4);
    box(-12, -13, 48, 20, gold);
    box(30, -11, 29, 17, steel);
    for (let x = 35; x < 58; x += 7) seg(x, -6, x, -1, gold, 3);
    seg(-6, -7, 22, -7, '#fff0a2', 3);
    for (let i = 0; i < 5; i++)
      local(7 + i * 5, 3 + i * i * 0.88, 1, -0.64 + i * 0.45, () => {
        box(-3, -6, 6, 13, '#ed8f2e', 1);
        seg(0, -4, 0, 0, '#fff398', 3);
      });
  },
  orders(t = 0) {
    const { box, gold } = shiftInk;
    path('M-39 -6L-20 -8L3 -4L7 4L-3 17L-12 13L-10 7L-36 16Z', '#89422c');
    line('M-35 -3L-34 10', gold, 4);
    line('M0 9Q10 20 17 5', INK, 3);
    box(4, -13, 66, 11, gold);
    box(4, -2, 66, 10, '#df8b26');
    seg(22, -9, 64, -9, '#fff2a7', 3);
    box(-7, -11, 25, 19, gold);
    dot(4, -2, 4, '#b35f19', INK, 2);
    box(22, 6, 22, 7, '#884524');
    local(49, 7, 1, 0.14 * Math.sin(3 * t), () => {
      dot(0, 17, 4, gold, INK, 2);
      path('M-12 15Q-7 12 -7 6Q0 -5 7 6Q7 12 12 15Z', gold, INK, 2.5);
      seg(-3, 7, -4, 11, '#fff8bf', 3);
    });
  },
  leave(t = 0) {
    const { box, gold, steel } = shiftInk;
    path('M-33 -7H-13L-3 -3H49L44 4H12L5 7L-4 17L-12 13L-8 5L-31 12Z', '#83432a');
    line('M-29 5L-14 0M-2 9Q7 16 14 4', INK, 3);
    box(20, -5, 67, 6, gold);
    box(-9, -9, 41, 12, gold);
    line('M0 -10V-16M20 -10V-16', INK, 5);
    box(-11, -23, 43, 9, steel);
    box(-13, -25, 9, 13, gold);
    path('M24 -23L39 -28V-9L24 -14Z', gold);
    seg(34, -22, 34, -15, '#fff3be', 3);
    seg(-5, -4, -12, 4, INK, 4);
    dot(-13, 5, 4, gold, INK, 2);
    seg(82, -6, 82, -10, INK, 3);
  },
  special(t = 0) {
    const { box, grip, gold, steel } = shiftInk;
    shiftInk.hinge();
    grip();
    box(-10, -13, 65, 21, steel);
    box(34, -16, 33, 28, gold, 5);
    box(60, -19, 12, 34, steel);
    seg(65, -14, 65, 10, gold, 4);
    box(8, -23, 26, 10, gold);
    box(9, -4, 35, 28, '#a65d26', 3);
    line('M14 0L39 19M39 0L14 19', gold, 4);
    for (const x of [10, 39]) rect(x, -2, 4, 24, '#ffdf78');
    seg(-4, -8, 24, -8, gold, 3);
  },
  scar(t = 0) {
    shiftInk.rifle(t, false);
  },
  permanent(t = 0) {
    shiftInk.rifle(t, true);
  },
  hold(t = 0) {
    const { box, grip, steel, ruby } = shiftInk;
    grip();
    path('M-29 -7L-8 -5V1L-29 4L-34 12V-10Z', steel);
    box(14, 6, 11, 21, steel);
    for (const y of [-11, 0]) {
      box(27, y, 31, 9, steel);
      box(47, y - 1, 8, 11, ruby);
    }
    path('M-12 -14H34L39 -8L31 12H12L6 4H-12Z', ruby);
    line('M-6 -14V-18H4M27 -15V-18', INK, 4);
    box(-7, -10, 26, 11, '#2d132e');
    for (let i = 0; i < 4; i++)
      rect(-4 + 5 * i, -7, 3, 5, i < 4 - (Math.floor(t * 4) % 4) ? '#ffdf70' : '#78334d');
    seg(25, 6, 31, -8, '#ff9982', 3);
  },
  conference(t = 0) {
    const { box, grip, ice, steel, cyan } = shiftInk;
    grip();
    path('M-32 -9H-8V3H-21L-31 13Z', ice);
    box(13, 2, 14, 20, steel);
    seg(17, 16, 22, 16, cyan, 3);
    box(13, -14, 43, 24, steel, 7);
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + (i * Math.PI * 2) / 3,
        y = -2 + 9 * Math.sin(a);
      box(30, y - 4, 36, 8, Math.cos(a) > 0 ? ice : '#91accd');
      seg(41, y, 59, y, cyan, 2);
    }
    box(49, -17, 8, 30, '#79869e');
    path('M-12 -11L6 -18H24L33 -9L28 12H8L2 5H-12Z', ice);
    shiftInk.lens(15, -4, 10, t);
    seg(-7, -5, 0, -5, steel, 3);
  },
  noise(t = 0) {
    const { box, grip, ruby, steel } = shiftInk;
    shiftInk.hinge();
    grip();
    box(6, 1, 38, 9, steel);
    path('M-10 -12H26L36 -7L29 6H-10Z', ruby);
    box(21, -12, 42, 12, steel);
    box(19, 1, 24, 12, ruby);
    for (let i = 0; i < 3; i++) seg(25 + i * 6, 5, 23 + i * 6, 9, INK, 2);
    path('M48 -13L71 -20V15L48 9Z', ruby);
    for (let i = 0; i < 4; i++) seg(62, -13 + i * 7, 67, -13 + i * 7, INK, 4);
    seg(-5, -7, 14, -7, '#ffb06a', 3);
    seg(52, -9, 52, 6, '#ffcb65', 3);
  },
  sick(t = 0) {
    const { box, grip, steel, ruby } = shiftInk;
    shiftInk.hinge();
    grip();
    box(13, 0, 13, 17, steel);
    box(26, -5, 59, 7, steel);
    box(73, -9, 15, 14, steel);
    for (let x of [78, 84]) seg(x, -5, x, 1, INK, 3);
    path('M-16 -10H47L42 5H-15Z', '#444059');
    seg(-10, -6, 39, -6, ruby, 4);
    seg(43, 5, 54, 16, INK, 4);
    seg(44, 6, 62, 10, steel, 3);
    box(5, -17, 18, 8, INK);
    box(-6, -23, 42, 10, steel);
    box(-9, -25, 9, 14, ruby);
    box(27, -27, 12, 17, ruby);
    seg(33, -23, 33, -15, '#ffab80', 3);
  },
  returned(t = 0) {
    const { box, grip, ruby, steel } = shiftInk;
    shiftInk.hinge();
    grip();
    box(-10, -10, 51, 15, steel);
    box(37, -12, 33, 20, steel);
    box(60, -14, 8, 24, ruby);
    line('M6 -10V-18H35V-10', INK, 5);
    box(42, 6, 10, 15, steel);
    seg(47, 10, 47, 16, '#8191a8', 2);
    dot(20, 3, 19, ruby, INK, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      dot(20 + 11 * Math.cos(a), 3 + 11 * Math.sin(a), 4, INK);
    }
    dot(20, 3, 4, '#ffd18c', INK, 2);
  },
  eviction(t = 0) {
    const { box, grip, ice, steel, violet } = shiftInk;
    shiftInk.hinge();
    grip();
    box(0, -10, 61, 16, steel);
    path('M-13 -12H32L40 2H8L1 8H-12Z', ice);
    dot(22, 0, 18, steel, INK, 4);
    shiftInk.lens(22, 0, 13, t, '#c278ff');
    for (const d of [-1, 1])
      local(45, -2, 1, 0, () => {
        c.scale(1, d);
        path('M-7 7L1 17H16L30 23V11L17 6Z', ice);
        seg(6, 12, 18, 12, violet, 3);
      });
    seg(48, -2, 73, -2, violet, 6);
    shiftInk.lens(60 + 5 * Math.sin(4 * t), -2, 6, t, '#da88ff');
  },
  retirement(t = 0) {
    const { box, grip, ice, cyan, steel } = shiftInk;
    grip();
    path('M-30 -16L-9 -9H32L45 0L31 6H-14L-29 13Z', ice);
    seg(-23, -6, -12, -1, steel, 4);
    box(13, 4, 12, 12, steel);
    box(-4, -21, 33, 10, steel);
    box(23, -24, 9, 16, ice);
    seg(8, -2, 84, -2, INK, 8);
    seg(8, -2, 86, -2, cyan, 4);
    for (let i = 0; i < 3; i++) {
      const x = 37 + i * 18,
        gap = 7 + Math.sin(t * 3 + i);
      for (const d of [-1, 1]) box(x, -6 + d * gap, 13, 8, ice);
    }
    shiftInk.lens(14, -2, 7, t);
  },
  final(t = 0) {
    const { box, grip, steel, ice, violet } = shiftInk;
    grip();
    shiftInk.hinge();
    box(-11, -11, 21, 16, ice);
    seg(-6, -6, 4, -6, violet, 3);
    box(48, -12, 30, 21, steel);
    box(63, -16, 11, 29, ice);
    seg(4, -2, 57, -2, violet, 7);
    local(29, -2 + 2 * Math.sin(t * 3), 1, 0, () => {
      box(-13, -21, 26, 42, ice, 8);
      box(-17, -11, 34, 22, steel, 6);
      for (let i = -1; i < 2; i++) seg(i * 9, -6, i * 9, 6, '#bf83ff', 4);
      shiftInk.lens(0, 0, 8, t, '#ef94ff');
    });
  },
  aug(t = 0) {
    const { box, steel } = shiftInk;
    path('M-23 1L-12 3L-9 21L-22 20Z', steel);
    box(23, -5, 49, 7, steel);
    box(63, -7, 8, 11, steel);
    path('M-36 -9H34L24 4L8 5L4 21H-9L-5 4L-29 12L-36 13Z', '#899455');
    line('M-7 -10L3 -19H17L24 -10M7 17L16 11V4', INK, 4);
    box(-6, -22, 30, 7, steel);
    box(28, 0, 8, 17, '#454935');
    seg(-30, -5, -8, -5, '#c1c97c', 3);
  },
  ninety(t = 0) {
    const { box, steel } = shiftInk;
    path('M-38 -9H34L43 3L27 13L15 8L5 18H-30L-38 13Z', '#53687b');
    oval(-18, 6, 11, 7, INK);
    oval(14, 3, 8, 5, INK);
    box(-29, -15, 61, 9, '#ac8146');
    seg(-23, -11, 20, -11, '#f3bd6e', 2);
    box(9, -22, 18, 7, steel);
    box(38, -6, 17, 9, steel);
  },
  single(t = 0) {
    const { box, steel } = shiftInk;
    path('M-35 -6L-8 -9L13 -7L14 5L-1 7L-7 17L-14 13L-11 6L-34 14Z', '#a05b37');
    line('M-33 8L-18 1M-5 7Q5 17 13 5', INK, 3);
    box(3, -11, 63, 17, '#63718c');
    box(5, -11, 12, 18, '#727d8b');
    box(22, 0, 31, 10, '#bc7241');
    dot(11, 1, 3, INK);
    line('M20 -11V-24H30V-12M59 -12V-16', INK, 3);
    seg(35, -7, 61, -7, '#afbed2', 3);
    seg(21, -22, 29, -22, '#eea84e', 2);
  },
};

// Gear icons use a single bold silhouette so the accent survives at 30 px.
function shiftVest(base, panel) {
  path('M-19 -24L-8 -25Q0 -10 8 -25L19 -24L20 -11L27 -3L23 22L0 26L-23 22L-27 -3L-20 -11Z', base, INK, 4);
  path('M-20 -6L-9 -12H9L20 -6L17 17L0 21L-17 17Z', panel);
  line('M-15 -19V-14M15 -19V-14', '#c6dbf6', 4);
}
function shiftFist(base, edge) {
  path(
    'M-14 23L-18 12L-30 0Q-31 -10 -23 -8L-17 -4L-19 -14L-14 -22L16 -24Q26 -21 24 -12L22 4L16 14L17 23Z',
    base,
    INK,
    4,
  );
  for (let i = 0; i < 4; i++) rect(-18 + 10 * i, -21 - i, 10, 14, edge, INK, 2.5, 4);
  rect(-16, 12, 35, 12, edge, INK, 3, 3);
}
// art-kit.js already declares wardrobe for the survivor customiser.
const shiftWardrobe = {
  sunday(t = 0, tone = '#57caff') {
    line('M-22 3L-3 23L14 3M-2 22H8', INK, 4);
    path('M-30 -3Q-25 -25 1 -23Q23 -21 27 -4L31 3L14 1L-14 11L-26 9Z', '#e2e7ef', INK, 4);
    path('M-28 -2L-11 0L13 -7L25 -4L29 1L14 0L-14 10L-25 9Z', tone, INK, 2);
    line('M-20 -8L-9 -14M-5 -9L5 -16M10 -10L15 -13', INK, 5);
    rect(-7, 18, 10, 7, tone, INK, 2, 2);
  },
  puffer(t = 0, tone = '#88ea8a') {
    path('M-17 -14L-20 -21Q0 -30 20 -21L17 -14L11 -8L-11 -8Z', tone);
    for (const d of [-1, 1])
      local(0, 0, 1, 0, () => {
        c.scale(d, 1);
        path('M1 -10L13 -21L20 -17Q14 -7 24 -2L25 22H1Z', '#324564');
        for (let i = 0; i < 3; i++) {
          rect(1, -5 + i * 10, 24, 11, i === 0 ? tone : '#436489', INK, 2.4, 5);
          seg(6, -2 + i * 10, 17, -2 + i * 10, '#ffffff66', 2);
        }
      });
    seg(0, -9, 0, 23, '#c7dfed', 2);
    rect(-2, -6, 5, 7, INK);
  },
  oven(t = 0, tone = '#ffbc48') {
    for (const d of [1, -1])
      local(d * 13, d * 2, 0.91, d * 0.17, () => {
        c.scale(d, 1);
        path(
          'M-12 18L-20 3Q-23 -9 -12 -5L-12 -15Q-10 -31 6 -25Q15 -23 14 -7L11 18Z',
          d === 1 ? '#a42d39' : '#e34c42',
          INK,
          3.5,
        );
        line('M-9 -13L10 6M-8 -1L4 11M8 -17L-10 1M9 -5L-5 9', '#ffb886', 2.4);
        rect(-14, 12, 28, 13, tone, INK, 3.5, 3);
      });
  },
  cap(t = 0) {
    const { gold } = shiftInk;
    path('M-25 13Q-25 -9 0 -10Q24 -10 24 11L30 16L28 20H-24Z', gold, INK, 4);
    path('M-23 14H6L-4 24H-24Z', '#794729');
    seg(-18, 8, 17, 8, '#fff0a3', 3);
    glow(0, -14, 23 + 2 * Math.sin(t * 4), '#ffe560aa');
    path('M-6 0Q-6 -4 -11 -9A14 14 0 1 1 11 -9Q6 -4 6 0Z', '#fff384', INK, 3);
    line('M-3 -2L-6 -14L0 -10L6 -14L3 -2', '#e79719', 2.5);
    seg(-8, -18, -5, -22, '#fff', 4);
    rect(-8, -3, 16, 7, '#8c8195', INK, 2.5, 2);
    for (const d of [-1, 1]) seg(d * 20, -15, d * 26, -19, gold, 3.5);
  },
  vis(t = 0) {
    const { gold } = shiftInk;
    path('M-26 20L-23 -6L-28 -12L-11 -24L0 -10L11 -24L28 -12L23 -6L26 20L0 25Z', gold, INK, 4);
    for (const d of [-1, 1]) {
      seg(d * 15, -15, d * 10, 6, '#866339', 9);
      seg(d * 15, -15, d * 10, 6, '#efffff', 6);
    }
    for (const y of [4, 14]) {
      seg(-21, y, 21, y, '#946433', 8);
      seg(-21, y, 21, y, '#efffff', 5);
    }
    line('M-9 -20L0 -7L9 -20M0 -7V23', INK, 3);
  },
  helping(t = 0) {
    const { gold } = shiftInk;
    shiftFist('#b2681d', gold);
    for (let i = 0; i < 4; i++) seg(-15 + i * 10, -17 - i, -12 + i * 10, -17 - i, '#fff8ba', 3);
    rect(-23, -3, 47, 13, '#73431e', INK, 3, 3);
    for (const d of [-1, 1])
      local(d * 17, 4, 0.78, d * 0.53, () => {
        c.scale(d, 1);
        path('M-10 10L-16 0Q-18 -6 -10 -4V-12Q-8 -16 -3 -13Q1 -17 5 -13Q13 -15 12 -7L10 10Z', gold, INK, 3.5);
        line('M-3 -12V-6M5 -12V-6', '#9c5315', 2);
        rect(-11, 7, 22, 7, '#fff1a0', INK, 3, 2);
      });
    seg(-8, 18, 8, 18, '#fff6bc', 3);
  },
  night(t = 0, tone = '#ffbc48') {
    path('M-26 4Q-29 -25 -2 -25Q25 -26 26 0L18 14H-13L-23 21Z', '#273955', INK, 4);
    line('M-19 -9Q-14 -20 4 -19', '#597395', 4);
    rect(-27, -4, 52, 10, tone, INK, 3, 3);
    path('M-12 -5H29L25 11L13 13L8 9L1 13L-10 10Z', '#ff9f22', INK, 4);
    line('M-6 6L-1 -1M3 5L7 -1', '#fff8ae', 3);
    rect(-25, 0, 12, 21, '#52627f', INK, 3, 4);
  },
  learner(t = 0, tone = '#77cfed') {
    path('M-22 15Q-35 -19 -6 -25Q15 -29 24 -9L17 7L28 9L26 22L9 25Z', '#eeeade', INK, 4);
    path('M-5 -11L23 -10L21 4L7 6L-5 0Z', '#364960');
    line('M3 -6H16', '#aadffe', 3);
    line('M-16 -18L-10 -6L-13 6L-4 14', tone, 6);
    line('M-22 -5L-18 -1M-22 2L-19 5M13 14L21 13', '#74778a', 2);
  },
  graveyard(t = 0, tone = '#6ee5ff') {
    shiftVest('#26324a', '#435575');
    for (const x of [-15, -4, 7]) rect(x, 4, 10, 13, '#2c3953', INK, 2, 2);
    seg(-14, -3, 7, -3, tone, 4);
    seg(23, -12, 25, -25, INK, 4);
    rect(11, -15, 15, 18, '#ffc442', INK, 3, 3);
    line('M15 -9H22M15 -5H22', INK, 2);
  },
  sharp(t = 0, tone = '#cf95fa') {
    shiftVest('#76808d', '#2d3649');
    path('M-5 -17L0 -11L5 -17V10L0 17L-5 10Z', '#d6e6ed');
    for (const d of [-1, 1]) {
      seg(8 * d, -4, 17 * d, -8, tone, 4);
      seg(8 * d, 5, 15 * d, 2, '#8699ae', 3);
    }
  },
  double(t = 0, tone = '#ffba48') {
    shiftFist('#495872', '#adbed5');
    path('M-10 -2L13 -4L9 8H-5Z', '#8295b2');
    seg(-10, 18, 12, 18, tone, 4);
    for (let i = 0; i < 4; i++) dot(-13 + i * 10, -15 - i, 2, '#eefafd');
  },
  washing(t = 0, tone = '#9beeff') {
    path(
      'M-14 24L-11 10L-23 -2Q-29 -13 -19 -10L-12 -4L-16 -17Q-16 -24 -9 -21L-5 -10L-7 -22Q-5 -29 1 -24L3 -11L5 -21Q10 -26 13 -19L12 -7L16 -15Q23 -19 23 -10L15 8L19 23Z',
      '#ffdb42',
      INK,
      3.5,
    );
    path('M-12 9L15 8L21 24H-17Z', '#f7ad25');
    seg(-9, 15, 13, 14, tone, 4);
    dot(-25, -19, 4, '#d3ffff', INK, 2);
    dot(26, 2, 3, '#baf6ff', INK, 2);
  },
  alert(t = 0) {
    path('M-26 1Q-27 -25 0 -25Q28 -25 26 1L18 18L0 24L-18 18Z', '#35374b', INK, 4);
    path('M-24 -10L0 -5L24 -10L17 4L0 9L-17 4Z', '#0d0b1e');
    line('M-18 -5L0 0L18 -5', '#ff193f', 5);
    seg(-4, 0, 4, 0, '#ffb188', 2);
    path('M-10 21L-8 9L0 4L8 9L10 21L0 26Z', '#751933');
    for (const d of [-1, 1]) {
      dot(d * 18, 14, 9, '#ea2546', INK, 3);
      dot(d * 18, 14, 4, INK);
    }
    glow(0, -3, 19, '#ff193f66');
  },
  lockdown(t = 0) {
    shiftVest('#791d38', '#31394e');
    path('M-29 -8L-24 -21L-9 -23L-4 -11L-14 -3Z', '#e22441');
    path('M-17 0L-6 -6H15L21 0L0 18Z', '#4d5062');
    for (let i = 0; i < 3; i++) seg(-10 + i * 7, 0, -6 + i * 7, 5, '#ff4050', 3);
    line('M19 -19L26 -11L22 -7', '#ff3653', 4);
  },
  redhanded(t = 0) {
    shiftFist('#63152f', '#f12543');
    for (let i = 0; i < 4; i++) seg(-13 + 10 * i, -17 - i, -11 + 10 * i, -13 - i, '#ffae83', 2.5);
    path('M-11 -3L13 -5L8 9H-6Z', '#343042');
    line('M-5 1L2 5L8 0', '#ff3046', 3);
    dot(-11, 18, 3, INK);
  },
  horizon(t = 0) {
    path('M-21 6Q-23 -17 0 -17Q23 -17 21 6L12 21L0 25L-12 21Z', '#e3fcff', INK, 4);
    path('M-16 1L0 -7L16 1L9 15L0 20L-9 15Z', '#1b153a');
    line('M-10 3L0 8L10 3', '#60faff', 3);
    local(0, -17 + Math.sin(t * 3) * 2, 1, -0.13, () => {
      line('M-8 -7Q-40 -4 -23 6Q-13 11 4 9M12 8Q44 2 16 -7L1 -8', INK, 9);
      line('M-8 -7Q-40 -4 -23 6Q-13 11 4 9M12 8Q44 2 16 -7L1 -8', '#aafaff', 4);
    });
  },
  centre(t = 0) {
    shiftVest('#a9c7ec', '#29264a');
    for (const d of [-1, 1])
      local(0, 0, 1, 0, () => {
        c.scale(d, 1);
        path('M8 -8L27 -19L25 2L12 15Z', '#edffff');
      });
    shiftInk.lens(0, 1 + Math.sin(t * 3) * 2, 14, t);
    line('M-8 17L0 21L8 17', '#aa71ff', 3);
  },
  complex(t = 0) {
    path('M-19 -2L14 -4L22 6L12 17L13 24L-14 24L-15 13L-27 6L-28 -2Z', '#e3fcff', INK, 4);
    for (let i = 0; i < 4; i++) {
      const y = -22 + Math.sin(t * 4 + i) * 2;
      seg(-15 + 11 * i, y, -15 + 10 * i, -3, '#72fcff', 3);
      rect(-20 + 11 * i, y, 10, 13, '#eaffff', INK, 3, 3);
    }
    shiftInk.lens(-1, 7, 9, t, '#b284ff');
  },
};

// Frame uses the full rectangle with its origin at top left.
// Keep the centre quiet and the lower edge clear of a survivor's feet.
const shiftRankColors = ['#98accb', '#88ea8a', '#57caff', '#c895ff', '#ffbc48', '#ff294c', '#a3f9ff'];
function rankFrame(w, h, rank, t = 0) {
  const color = shiftRankColors[rank],
    s = Math.min(w / 180, h / 219);
  const myth = rank === 6,
    uber = rank === 5;
  const plate = myth ? '#f3ffff' : uber ? '#191023' : color;
  const bg = ['#293951', '#203e35', '#143963', '#392354', '#50321e', '#840d2e', '#232759'][rank];
  c.save();
  c.beginPath();
  c.roundRect(0, 0, w, h, 15 * s);
  c.clip();
  rect(0, 0, w, h, grad(0, h, [bg, '#10172b', bg]));
  glow(w / 2, h * 0.4, Math.min(w, h) * 0.72, color + (uber ? 'ac' : '49'));
  if (rank >= 2) {
    for (let i = -3; i <= 3; i++) {
      c.fillStyle = rank < 4 ? '#ffffff08' : '#ffffff0d';
      c.beginPath();
      c.moveTo(w * 0.5, h * 0.69);
      c.lineTo(w * (0.45 + i * 0.22), 0);
      c.lineTo(w * (0.54 + i * 0.22), 0);
      c.fill();
    }
  }
  if (myth) {
    local(w * 0.5, h * 0.39, s, t * 0.2, () => {
      dot(0, 0, 57, null, '#9eeaff66', 2);
      for (let i = 0; i < 8; i++)
        local(0, 0, 1, (i * Math.PI) / 4, () => {
          line('M-17 -60Q0 -65 17 -60', i % 2 ? '#d293ff' : '#98fbff', 3);
          path('M0 -68L4 -61L0 -54L-4 -61Z', '#efffff', null);
        });
    });
  }
  oval(w * 0.5, h * 0.89, w * 0.36, 10 * s, '#080d2288', color + 'aa', 2 * s);
  rect(3 * s, 3 * s, w - 6 * s, h - 6 * s, null, INK, 6 * s, 13 * s);
  rect(6 * s, 6 * s, w - 12 * s, h - 12 * s, null, plate, (rank >= 4 ? 7 : 3) * s, 10 * s);
  if (rank >= 3) rect(12 * s, 12 * s, w - 24 * s, h - 24 * s, null, myth ? '#9986ff' : color, 2 * s, 7 * s);
  for (const side of [-1, 1]) {
    const x = side === 1 ? 0 : w;
    if (rank >= 1)
      for (const v of [-1, 1])
        local(x, v === 1 ? 0 : h, s, 0, () => {
          c.scale(side, v);
          if (uber) {
            path('M0 0H61L42 13H25L11 53L0 67Z', '#191326');
            path('M4 4H41L17 15L5 40Z', '#ed193e');
            line('M12 8L7 25', '#ffac84', 3);
            path('M10 57L29 26L20 59L8 77Z', '#ff2848');
          } else if (myth) {
            path('M0 0H62L34 17L17 19L16 38L0 66Z', '#7a84bc');
            path('M3 3H51L14 14L4 53Z', '#f6ffff', null);
            path('M11 10L32 16L17 34Z', '#67ffff', '#342d68', 2);
            flat('M11 10L23 19L17 34Z', '#ad7cff');
          } else {
            path('M4 5H31L20 12L12 20L5 31Z', plate, INK, 2);
            if (rank === 2) path('M8 9L20 9L9 20Z', '#e6ffff', null);
            if (rank >= 3) dot(13, 13, 5, rank === 4 ? '#fff3a6' : '#f3deff', INK, 2);
          }
        });
    if (rank >= 4)
      local(x, h / 2, s, 0, () => {
        c.scale(side, 1);
        if (uber) {
          path('M4 -56L22 -25L14 -16L27 4L10 33L16 45L3 60Z', '#170f22');
          line('M7 -45L16 -25L9 -14L20 2L6 29', '#ff3344', 4);
          glow(14, 0, 25 + 4 * Math.sin(t * 3), '#ff1d55aa');
        } else {
          path('M3 -42L21 0L3 42Z', plate);
          path('M9 -15L22 0L9 15L4 0Z', myth ? '#97f8ff' : '#e45129', INK, 2);
          seg(10, -7, 14, -1, '#fff', 2);
        }
      });
    if (rank >= 5)
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.19 + i / 6 + (side + 1) * 0.033) % 1;
        local(x + side * s * (19 + 10 * Math.sin(i * 19 + t)), h * (1 - k), s, 0, () => {
          c.globalAlpha = Math.sin(k * Math.PI);
          if (uber) flat('M-2 5L-3 -1L2 -9L2 2Z', '#ffbd72');
          else flat('M0 -7L2 -2L6 0L2 2L0 7L-2 2L-6 0L-2 -2Z', '#fff');
        });
      }
  }
  if (rank >= 3)
    local(w / 2, 6 * s, s, 0, () => {
      path('M-34 -5L-18 8L0 15L18 8L34 -5Z', plate);
      path('M-10 0L0 -5L10 0L0 11Z', myth ? '#7c7eff' : rank === 4 ? '#ffe478' : color, INK, 2);
    });
  c.restore();
}

// One glow, two rails and six shards at most. No timers or particles to retain.
function rankAura(x, y, rank, t = 0) {
  if (rank !== 5 && rank !== 6) return;
  local(x, y, 1, 0, () => {
    const myth = rank === 6;
    glow(0, -66, 103, myth ? '#72eaff7f' : '#ff193c94');
    if (myth)
      local(0, -74, 1, t * 0.32, () => {
        dot(0, 0, 62, null, '#caffff96', 2);
        for (let i = 0; i < 6; i++)
          local(0, 0, 1, (i * Math.PI) / 3, () => {
            path('M0 -77L5 -62L0 -56L-5 -62Z', i % 2 ? '#8cffff' : '#e8d9ff', '#514483', 1.8);
          });
      });
    else
      for (const d of [-1, 1])
        local(0, 0, 1, 0, () => {
          c.scale(d, 1);
          line('M31 -7L58 -42L46 -49L70 -91', '#ff3254bb', 4);
          for (let i = 0; i < 3; i++) {
            const k = (i / 3 + t * 0.55) % 1;
            c.globalAlpha = Math.sin(k * Math.PI);
            local(39 + 14 * Math.sin(i + t), -16 - k * 122, 1, 0.3, () =>
              flat('M-3 6L-2 -4L3 -10L3 2Z', '#ff9361'),
            );
          }
        });
  });
}

function zombieSelf(x, y, scale, t = 0, rank = 0) {
  const color = shiftRankColors[rank] || shiftRankColors[0],
    skin = '#94c76b',
    shade = '#568750',
    hair = '#59352c',
    blue = '#538bc3';
  local(x, y, scale, 0, () => {
    // The rear sleeve and dragging leg sit behind the torn shirt.
    path('M-7 -41L15 -40L27 -13L12 -7L-2 -23Z', '#37445b');
    path('M10 -14L26 -15L30 -4L29 0H-1Q-3 -10 10 -14Z', '#b1bac4');
    path('M-19 -42L3 -38L-8 -10L-26 -11Z', '#4c6179');
    path('M-26 -15L-9 -12L-8 -1H-43Q-45 -12 -26 -15Z', '#e8e4cb');
    line('M-39 -4H-13M4 -4H25', '#77778b', 3);
    local(0, Math.sin(t * 3) * 2, 1, 0.035 * Math.sin(t * 3), () => {
      local(-17, -69, 1, 0.09 * Math.sin(t * 3 + 0.9), () => {
        path('M0 -6L-27 -4L-47 -13L-57 -11L-49 -5L-60 -5L-61 0L-48 3L-52 9L-42 10L-32 5L1 9Z', shade);
      });
      path('M-21 -79L10 -82L22 -68L18 -48L24 -32L9 -36L5 -29L-8 -36L-20 -31L-17 -39L-28 -37Z', blue, INK, 4);
      flat('M-24 -46L-4 -43L18 -54L20 -38L5 -36L-2 -40L-22 -38Z', '#365c88');
      path('M-13 -52L-7 -58L-8 -51L2 -53L-5 -46Z', shade, INK, 2);
      local(-7, -92, 1, -0.1 + 0.05 * Math.sin(t * 2), () => {
        path('M-39 -29Q-20 -53 12 -40Q39 -36 35 -3Q34 21 5 26L-34 23Q-51 12 -39 -29Z', skin, INK, 4);
        flat('M-19 -31L13 -39L28 -17L18 2L5 9L0 -17L-13 -22Z', shade);
        path(
          'M-43 -18L-48 -34L-33 -48L-34 -57L-16 -52L3 -60L26 -47L38 -48L33 -38Q48 -21 31 2L19 5L15 -17L6 -28L-5 -23L-17 -32L-33 -29Z',
          hair,
          INK,
          4,
        );
        line('M-36 -37L-22 -44L-17 -39L1 -49L15 -41', '#a36b43', 4);
        path('M22 -6Q40 -14 35 4L25 11L20 9Z', skin);
        line('M26 2L30 -1', shade, 3);
        path(
          'M-43 2L-28 5L-18 2L-7 10L9 5L16 -9L24 -1L23 16L9 25L2 33L-3 28L-17 36L-33 31L-35 26L-43 27L-48 14Z',
          hair,
          INK,
          4,
        );
        path('M-42 11Q-25 6 -10 16L-15 24L-37 20Z', '#31162b');
        flat('M-37 12L-31 12L-32 17L-37 16ZM-23 13L-18 15L-21 20L-25 18Z', '#fff5bf');
        line('M4 11L6 18M-6 20L-9 25', '#996041', 3);
        for (const [u, v, r] of [
          [-37, -11, 7],
          [-14, -10, 11],
        ]) {
          dot(u, v, r + 3, '#1b1824');
          glow(u, v, 2 * r, color + 'bd');
          dot(u, v, r * 0.77, color);
          dot(u - 2, v, 2.8, '#fff');
        }
        line('M-25 -16L-5 -23M-43 -19L-34 -15', INK, 4);
        path('M-29 -5L-35 3L-25 4', shade, INK, 2);
        line('M2 -12L9 -4M3 -6L8 -11', '#47633a', 2);
      });
      local(9, -59, 1, 0.12 * Math.sin(t * 3), () => {
        path(
          'M-8 -4L-29 4L-47 -1L-59 3L-56 8L-47 6L-50 13L-44 16L-41 11L-38 18L-32 16L-26 18L1 10Z',
          skin,
          INK,
          4,
        );
        line('M-24 12L-7 7', shade, 3);
        path('M12 -7Q5 -19 -8 -11L-17 -3L-13 0L-16 6L-10 5L-6 15L10 10Z', blue);
        seg(2, -8, 6, -3, '#9dcaf1', 3);
      });
    });
  });
}

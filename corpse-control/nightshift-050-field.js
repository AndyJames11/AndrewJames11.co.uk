'use strict';
// The graveyard from above, drawn by ChatGPT for the high camera. It repeats every 960 as the squad walks on.
// The floor and everything standing at its edges are drawn once, so a phone only has to slide the pictures along.
const LONG = 960;
const ground = { floor: document.createElement('canvas'), near: document.createElement('canvas'), sky: document.createElement('canvas'), key: '', top: 128, wide: 800, high: 760 };
// How high up the picture the sky ends, and how big somebody standing there looks
const skyLine = () => ground.top;
const depth = (y) => 0.88 + 0.24 * ((y - ground.top) / (ground.high - ground.top));
const fieldY = (f) => ground.top + (ground.high - ground.top) * f;
function castShade(x, y, s) {
  local(x - 21 * s, y + 13 * s, s, -0.47, () => {
    oval(0, 0, 41, 13, '#0915305c');
    oval(-30, 0, 21, 12, '#09153044');
  });
}
function makeField(scale, W, H, place = 'graveyard') {
  ground.wide = W;
  ground.high = H;
  const top = (ground.top = Math.round(Math.min(128, H * 0.17)));
  if (!Object.hasOwn(patrolArt, place)) place = 'graveyard';
  const key = [W, H, scale, place].join();
  if (ground.key === key) return;
  ground.place = place;
  ground.key = key;
  if (place !== 'graveyard') return makePatrol(scale, H, place);
  const rnd = seeded(82);
  const grass = Array.from({ length: 380 }, () => [rnd() * LONG, top + 12 + rnd() * (H - top), rnd()]);
  const mid = fieldY(0.49);
  const bend = (x) => mid + 39 * Math.sin(((x + 60) * Math.PI) / 480);
  const old = c;
  // Anything that crosses an end is drawn at both, so the join never shows
  const all = (X, fn) => {
    for (const x of [X - LONG, X, X + LONG]) if (x > -160 && x < LONG + 160) fn(x);
  };
  try {
    if (!ground.sky.width || ground.sky.width < 1000) makeScenery({ W: 1600, H: 600, line: -400, top: 260, end: 560, row: 60 }, ground.sky, document.createElement('canvas'), 1);
    c = setup(ground.floor, LONG, H, scale);
    rect(0, 0, LONG, H, grad(top, H, ['#14334a', '#296653', '#427b53', '#336846', '#142e39']));
    for (const [X, y, r] of grass)
      all(X, (x) => {
        oval(x, y, 9 + 41 * r, 1 + 9 * r, r > 0.52 ? '#91cd6726' : '#112b382c');
        if (r < 0.16) turf(x, y, 0.4 + r, '#184836', '#78b758');
        if (r > 0.95) pebble(x, y, 0.55);
      });
    // The path: flat, dark slabs sunk into the grass, so that it cannot be taken for a wall
    for (let i = 0; i < 24; i++) all(i * 40, (x) => oval(x, bend(i * 40), 56, 62, '#1d41403d'));
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 12; i++) {
        const k = (i * 7 + j * 13) % 11;
        if (k === 0 || k === 3 || k === 8) continue;
        const X = i * 80 + (j % 2) * 40 + ((i * 29 + j * 17) % 15) - 7;
        const y = bend(X) + (j - 1.5) * 29 + ((i * 13 + j * 7) % 9) - 4;
        all(X, (x) =>
          local(x, y, 1, 0.15 * Math.cos(((X + 60) * Math.PI) / 480), () => {
            const w = 27 + (k % 4) * 3;
            oval(0, 3, w + 2, 11, '#16363b99');
            oval(0, 0, w, 9.5, ['#456a66', '#4d7169', '#416460', '#4a6c62'][k % 4]);
            oval(-5, -3, w * 0.62, 3.4, '#8fb5a230');
          })
        );
      }
    for (const [X, y, r] of grass) if (r < 0.27 && Math.abs(y - bend(X)) < 83) all(X, (x) => turf(x, y, 0.44, '#2b5a43', '#7eab55'));
    const mark = ([X, y]) =>
      all(X, (x) => {
        const s = depth(y);
        castShade(x, y, s);
        grave(x, y, s * 1.04, Math.sin(X) * 0.16, X % 2);
        shrub(x - 22 * s, y + 6, 0.51 * s, '#12372f', '#256045', '#548843');
        turf(x + 18, y, 0.7, '#275c42', '#9ac154');
      });
    const lamp = ([X, y]) =>
      all(X, (x) => {
        const s = depth(y);
        oval(x, y, 75 * s, 28 * s, '#ffc94b1f');
        glow(x, y, 130 * s, '#ffbd4244');
        local(x, y, s, 0, () => {
          rect(-12, -9, 24, 13, '#354357', INK, 4, 4);
          seg(0, -9, 0, -48, INK, 8);
          rect(-13, -80, 26, 34, '#ffbd46', INK, 5, 5);
          rect(-7, -76, 14, 26, '#fff6ad', null, 0, 3);
          path('M-17 -80L0 -97L17 -80Z', '#3b5060', INK, 4);
          dot(0, -97, 4, '#ffca65', INK, 2);
          glow(0, -61, 62, '#ffb51a99');
        });
      });
    const far = [[12, 187], [242, 207], [286, 193], [570, 171], [737, 203], [861, 188]].map(([x, y]) => [x, y - 128 + top]);
    const farLamps = [[333, 222], [677, 208]].map(([x, y]) => [x, y - 128 + top]);
    far.sort((a, b) => a[1] - b[1]).forEach(mark);
    farLamps.forEach(lamp);
    // In front of everybody, along the bottom
    c = setup(ground.near, LONG, 190, scale);
    c.translate(0, 190 - H);
    const close = [[36, 699], [308, 706], [359, 702], [685, 701], [760, 704], [899, 715]].map(([x, y]) => [x, y - 760 + H]);
    close.forEach(mark);
    [[255, 721], [613, 736], [922, 731]].map(([x, y]) => [x, y - 760 + H]).forEach(lamp);
    rect(0, H - 82, LONG, 82, grad(H - 82, H, ['#08143200', '#08143299']));
    for (let j = 0; j < 16; j++) all(j * 60, (x) => shrub(x, H + 19, 1.45 + 0.4 * Math.cos(j * 1.7), '#09182b', '#113239', '#245550'));
  } finally {
    c = old;
  }
}
const slide = (pic, scroll, y, h) => {
  for (let x = -(((scroll % LONG) + LONG) % LONG); x < ground.wide; x += LONG) c.drawImage(pic, x, y, LONG + 0.6, h);
};
function drawField(scroll, t) {
  const { wide: W, high: H } = ground;
  const top = ground.top;
  if (ground.place !== 'graveyard' && ground.horizon) c.drawImage(ground.horizon, 0, 0, W, 170 * H / 760);
  slide(ground.floor, scroll, 0, H);
  if (ground.place !== 'graveyard') return patrolLights(scroll, t);
  const k = ground.sky.width / 1600;
  c.drawImage(ground.sky, (40 + ((scroll * 0.012) % 80)) * k, 5 * k, 1480 * k, 263 * k, 0, -5, W, top + 12);
  rect(0, top + 5, W, 45, grad(top, top + 50, ['#091d36', '#12263700']));
  // A cool shaft of moonlight across the grass
  const light = c.createLinearGradient(0, 0, 640, 280);
  ['#08153738', '#7ddafe00', '#a3eeff40', '#74cdfe24', '#16335a00', '#0a173139'].forEach((col, i) => light.addColorStop(i / 5, col));
  c.fillStyle = light;
  c.fillRect(0, top + 7, W, H);
  for (let i = 0; i < 12; i++) {
    const x = ((((i * 83 - scroll) % LONG) + LONG) % LONG) * (W / LONG);
    const y = (i % 2 ? H - 70 : top + 68) + 27 * Math.sin(i * 8 + t);
    dot(x, y, 5, '#ffe27333');
    dot(x, y, 2, '#fff39c');
  }
}
const drawNear = (scroll) => slide(ground.near, scroll, ground.high - 190, 190);
// The five patrols share a 960 by 760 design grid. The horizon and the
// walkable area scale together. Only the lowest 110 units cover actors.
const patrolArt = { beach: tideLine, camp: pineCamp, disco: deadDisco, pond: lilyPond, ball: midnightBall };
function makePatrol(scale, H, place) {
  const previous = c;
  const rnd = seeded(513);
  const repeat = (X, paint) => {
    const x = ((X % LONG) + LONG) % LONG;
    paint(x);
    if (x < 240) paint(x + LONG);
    if (x > LONG - 240) paint(x - LONG);
  };
  try {
    ground.horizon = null;
    c = setup(ground.floor, LONG, H, scale);
    c.scale(1, H / 760);
    const foreground = patrolArt[place](repeat, rnd);
    c = setup(ground.near, LONG, 190, scale);
    c.translate(0, 190 - H);
    c.scale(1, H / 760);
    foreground();
    rect(0, 676, LONG, 84, grad(676, 760, ['#060d2300', '#060d2377']));
  } finally {
    c = previous;
  }
}
function wash(y, bottom, ...colors) {
  rect(0, y, LONG, bottom - y, grad(y, bottom, colors));
}
// Keep the moon and its reflection fixed even on screens wider than one tile.
function stars(rnd, colors) {
  const floor = c, w = ground.wide;
  ground.horizon = document.createElement('canvas');
  c = setup(ground.horizon, w, 170 * ground.high / 760, ground.floor.width / LONG);
  c.scale(1, ground.high / 760);
  rect(0, 0, w, 170, grad(0, 170, colors));
  for (let i = 0; i < 72; i++) {
    const y = rnd() * 105,
      r = 0.6 + rnd() * 1.5;
    dot(rnd() * w, y, r, '#faf9ffbe');
  }
  glow(520, 56, 120, '#a3eeff99');
  const r = Math.min(31, ground.high * 0.042);
  local(520, 56, 1, 0, () => {
    c.scale(1, 760 / ground.high);
    dot(0, 0, r, '#fff6d6');
    dot(-r * 0.4, r * 0.15, r * 0.24, '#f0debc99');
    dot(-r * 0.1, r * 0.53, r * 0.1, '#f0debc99');
  });
  if (ground.place === 'beach') {
    rect(0, 85, w, 85, grad(85, 170, ['#28628b', '#168da4', '#52cabb']));
    for (let i = 0; i < 21; i++) oval(520 + Math.sin(i * 5) * 18, 86 + i * 3, 5 + rnd() * 52, 1.6, '#ffe4b386');
  }
  c = floor;
}
function flecks(repeat, rnd, y, h, tint) {
  for (let i = 0; i < 220; i++) {
    const q = y + h * rnd(),
      w = 3 + 20 * rnd();
    repeat(rnd() * LONG, (x) => oval(x, q, w, w * 0.18, tint));
  }
}
function tideLine(repeat, rnd) {
  stars(rnd, ['#191346', '#693568', '#ef796d']);
  boatArt(357, 96, 0.89, -0.07);
  // Three scalloped breakers on wet sand.
  wash(148, 760, '#826574', '#b58971', '#cc9e77', '#a87967', '#583e59');
  for (const [y, col] of [
    [177, '#905e5a66'],
    [167, '#b3eee0'],
    [159, '#4bbbbb'],
    [139, '#268ca6'],
  ]) {
    for (let i = 0; i < 32; i++) {
      const v = y + 10 * Math.cos((i * Math.PI) / 4);
      repeat(i * 30, (x) => oval(x, v, 39, 15, col));
    }
  }
  flecks(repeat, rnd, 214, 532, '#ffdc9c2b');
  flecks(repeat, rnd, 210, 500, '#69374b1c');
  for (let i = 0; i < 34; i++) {
    const y = 185 + rnd() * 38;
    repeat(rnd() * LONG, (x) => oval(x, y, 6, 2, '#ffdfb581'));
  }
  for (const [X, lean] of [
    [37, 33],
    [230, -28],
    [750, 32],
    [809, 28],
  ])
    repeat(X, (x) => {
      oval(x, 188, 72, 12, '#3a264b55');
      palm(x, 189, 0.96, lean, '#653939', '#19515a');
    });
  return () => {
    for (let i = 0; i < 16; i++) repeat(i * 60, (x) => shrub(x, 786, 1.55, '#121837', '#184851', '#31716b'));
    for (const X of [178, 648])
      repeat(X, (x) =>
        local(x, 717, 0.9, -0.34, () => {
          oval(0, 0, 39, 38, '#e55b46', INK, 5);
          for (let i = 0; i < 4; i++)
            local(0, 0, 1, (i * Math.PI) / 2, () => flat('M-10 -36H10L6 -16H-6Z', '#fff3d5'));
          dot(0, 0, 17, '#22344b', INK, 4);
        }),
      );
    for (const X of [310, 798])
      repeat(X, (x) =>
        local(x, 715, 0.7, -0.17, () => {
          path('M-26 -22Q0 -30 26 -22L19 13Q0 21 -19 13Z', '#e85e51', INK, 4);
          oval(0, -22, 26, 7, '#ffd283', INK, 4);
          line('M-22 -12Q0 23 22 -12', '#fff1c6', 4);
          seg(8, -23, 18, -55, INK, 7);
          seg(11, -56, 24, -53, '#ffcb43', 7);
        }),
      );
    for (const X of [33, 402, 865])
      repeat(X, (x) =>
        local(x, 707, 0.79, 0.23, () =>
          path('M0 -30L8 -8L32 -9L14 6L21 29L0 15L-21 29L-14 6L-32 -9L-8 -8Z', '#ff9560', '#663443', 4),
        ),
      );
  };
}
function pineCamp(repeat, rnd) {
  stars(rnd, ['#0f2039', '#415280', '#d07c68']);
  wash(130, 760, '#192c37', '#524a3b', '#866042', '#654636', '#271e2e');
  for (let i = 0; i < 28; i++) {
    const s = 0.38 + rnd() * (Math.abs(i * 35 - 520) < 53 ? 0.12 : 0.8);
    repeat(35 * i, (x) => pine(x, 156, s, i % 2 ? '#162638' : '#223844'));
  }
  flecks(repeat, rnd, 200, 516, '#ffb95617');
  flecks(repeat, rnd, 208, 500, '#2a131924');
  // A worn track through the middle, two faint ruts, and pine needles blown across it
  for (let i = 0; i < 24; i++) repeat(i * 40, (x) => oval(x, 424 + 20 * Math.sin((i * Math.PI) / 6), 62, 74, '#a8784a1c'));
  for (const d of [-46, 46])
    for (let i = 0; i < 32; i++) {
      const v = 424 + d + 20 * Math.sin((i * Math.PI) / 8);
      repeat(i * 30, (x) => oval(x, v, 21, 8, '#2c171d2b'));
      if (i % 2) repeat(i * 30, (x) => oval(x, v + 7, 15, 2.4, '#e0a66a1f'));
    }
  for (let i = 0; i < 90; i++) {
    const [X, v, a] = [rnd() * LONG, 220 + rnd() * 440, rnd() * 3.1];
    repeat(X, (x) => seg(x, v, x + 11 * Math.cos(a), v + 5 * Math.sin(a), i % 3 ? '#3b2420a0' : '#b0703f90', 2));
  }
  for (const X of [245, 608, 915]) repeat(X, (x) => glow(x, 250, 190, '#ff8c2230'));
  for (const X of [116, 385, 783])
    repeat(X, (x) =>
      local(x, 187, 1, 0, () => {
        oval(0, 0, 111, 15, '#17192599');
        path('M-94 0L-46 -94L50 -82L94 0Z', '#905133', INK, 5);
        path('M-94 0L-46 -94L15 0Z', '#ef963a', INK, 5);
        path('M-72 0L-44 -64L-12 0Z', '#472033', INK, 4);
        flat('M-63 -2L-44 -50L-24 -2Z', '#ffd569');
        line('M-22 -77L22 -10M43 -70L77 -9', '#b8723c', 4);
        glow(-44, -16, 85, '#ff9c2788');
      }),
    );
  for (const X of [245, 608, 915])
    repeat(X, (x) => {
      oval(x, 198, 85, 22, '#e8772744');
      for (let i = -1; i <= 1; i++)
        local(x + i * 16, 195, 0.75, i * 0.32, () => {
          path('M0 0Q-31 -10 -9 -44L-4 -27L5 -70Q40 -13 0 0Z', '#fc6230', '#4c2823', 4);
          flat('M0 0Q-12 -5 2 -35Q18 -9 0 0Z', '#ffef78');
        });
      glow(x, 174, 112, '#ff8c22a8');
      seg(x - 32, 198, x + 30, 191, INK, 11);
      seg(x - 28, 196, x + 26, 190, '#ad6043', 5);
    });
  return () => {
    for (let i = 0; i < 14; i++) repeat(i * 69, (x) => shrub(x, 781, 1.6, '#151425', '#34283a', '#6e4836'));
    for (const X of [50, 554, 900]) repeat(X, (x) => pine(x, 798, 1, '#101825'));
    for (const X of [165, 440, 811])
      repeat(X, (x) =>
        local(x, 713, 0.87, -0.08, () => {
          for (const [u, v] of [
            [-23, 12],
            [14, 12],
            [-4, -12],
          ]) {
            rect(u - 40, v - 14, 66, 28, '#6c3429', INK, 4, 7);
            seg(u - 32, v - 6, u + 6, v - 6, '#ae6744', 4);
            dot(u + 19, v, 15, '#d2894a', INK, 4);
            dot(u + 19, v, 8, '#a25b3c', '#7e4230', 2);
          }
        }),
      );
    for (const X of [287, 708])
      repeat(X, (x) => {
        glow(x, 702, 78, '#ffa93099');
        lantern(x, 727, 1.6);
      });
  };
}
function deadDisco(repeat, rnd) {
  wash(0, 760, '#110c2f', '#301b55', '#12132d');
  const neon = ['#ff539d', '#57e9ff', '#c284ff'];
  for (let i = 0; i < 48; i++) {
    const h = 2 + Math.floor(6 * rnd());
    for (let k = 0; k < h; k++) rect(i * 20 + 2, 139 - 15 * k, 15, 10, neon[Math.floor(i / 6) % 3] + '87');
  }
  for (const X of [112, 320, 644, 856])
    repeat(X, (x) => {
      rect(x - 35, 24, 70, 136, '#252344', INK, 5, 7);
      for (const [y, r] of [
        [61, 19],
        [116, 28],
      ]) {
        dot(x, y, r, '#0b0a20', '#b84aa7', 3);
        dot(x, y, r * 0.64, '#44326b');
        dot(x, y, r * 0.32, '#1c1236', '#e65fa7', 2);
      }
    });
  for (let j = 0; j < 13; j++)
    for (let i = 0; i < 12; i++) {
      const color = ['#292850', '#282447', '#222044', '#342851'][Math.floor(rnd() * 4)];
      rect(i * 80 + 1, 168 + j * 46, 78, 44, color);
      rect(i * 80 + 4, 171 + j * 46, 72, 3, '#af85ff25');
    }
  for (const X of [200, 760])
    repeat(X, (x) =>
      local(x, 0, 1, 0, () => {
        flat('M-10 0L-102 450H106L10 0Z', '#50bbff0d');
        glow(0, 163, 156, '#8b3af583');
      }),
    );
  rect(0, 158, LONG, 6, '#ff62bc');
  rect(0, 168, LONG, 4, '#76f6ff');
  local(480, 77, 1, 0, () => {
    c.scale(1, 760 / ground.high);
    const y = (77 * ground.high) / 760;
    c.translate(0, -y);
    mirrorBall(0, y, Math.min(55, y * 0.82), 0, true);
  });
  return () => {
    rect(0, 701, LONG, 59, '#101025');
    rect(0, 701, LONG, 6, '#5bfaff');
    rect(0, 713, LONG, 5, '#ff6ad5');
    for (let i = 0; i < 32; i++) rect(30 * i + 3, 728, 24, 28, neon[i % 3], INK, 3, 5);
  };
}
function lilyPond(repeat, rnd) {
  stars(rnd, ['#0b2037', '#287278', '#5baba0']);
  wash(119, 760, '#105462', '#369497', '#29626c', '#145462', '#0c3547');
  for (let i = 0; i < 20; i++) repeat(i * 48, (x) => shrub(x, 126, 0.85, '#0b343d', '#1c5550', '#33836a'));
  flecks(repeat, rnd, 128, 625, '#8af1ca2e');
  // A broad timber crossing, with shallow stepping stones on either side.
  for (const y of [264, 612])
    for (let i = 0; i < 11; i++) {
      const v = y + Math.cos(i * 4) * 9;
      repeat(i * 87, (x) => {
        oval(x, v + 8, 41, 30, '#143740');
        oval(x, v, 41, 29, '#638987', '#274d56', 4);
        oval(x - 6, v - 9, 28, 13, '#7fa09b');
      });
    }
  // The boards lie along the way they walk, wider the nearer they are, so it can only be a floor.
  // Boards are missing along both edges, and the water shows between the rest.
  const rows = [26, 29, 32, 36, 40, 44, 49, 54];
  let y = 284;
  rows.forEach((h, j) => {
    const edge = j === 0 || j === rows.length - 1;
    for (let i = 0; i < 3; i++) {
      const X = i * 320 + ((j * 131) % 320);
      const tone = ['#665347', '#6d5a49', '#745f4b', '#60504a'][(i * 5 + j * 3) % 4];
      const short = edge ? (i * 2 + j) % 3 : 9;
      const marks = [rnd(), rnd(), rnd()];
      const w = short === 0 ? 214 : short === 1 ? 262 : 317;
      const v = y;
      repeat(X, (x) => {
        rect(x + 3, v + 5, w, h - 3, '#0f2a36aa', null, 0, 4);
        rect(x, v, w, h - 4, tone, null, 0, 4);
        seg(x + 5, v + 3, x + w - 6, v + 3, '#b9986d38', 2.4);
        seg(x + 4, v + h - 6, x + w - 5, v + h - 6, '#2a222f55', 3);
        marks.forEach((m, k) => {
          const u = x + 14 + m * (w - 120);
          seg(u, v + h * (0.3 + k * 0.18), u + 50 + m * 46, v + h * (0.3 + k * 0.18), '#30253730', 2);
        });
        for (const u of [9, w - 9]) dot(x + u, v + h / 2 - 2, 2.4, '#37343b88');
      });
    }
    y += h;
  });
  const lily = (x, y, flower) =>
    local(x, y, 1, Math.sin((x * Math.PI) / 120) * 0.32, () => {
      path('M0 0L35 -6C21 -29 -44 -22 -39 2C-35 25 25 26 35 5Z', '#389658', '#123940', 3);
      if (flower)
        for (let i = -2; i <= 2; i++)
          local(0, -3, 0.9, i * 0.59, () =>
            path('M0 0Q-16 -13 0 -27Q16 -13 0 0Z', i % 2 ? '#f885bf' : '#ffd7e7', '#903571', 2),
          );
      if (flower) dot(0, -3, 5, '#ffdf6e');
    });
  for (const X of [50, 224, 269, 618, 804, 883]) repeat(X, (x) => lily(x, 165 + 15 * Math.cos(X), X % 2 === 0));
  duckling(424, 174, 1.3);
  duckling(355, 181, 0.74);
  return () => {
    for (let i = 0; i < 12; i++) repeat(i * 80, (x) => lily(x, 709 + (i % 3) * 14, i % 3 === 1));
    for (const X of [50, 285, 620, 882])
      repeat(X, (x) =>
        local(x, 760, 1, 0, () => {
          for (let i = -3; i <= 3; i++) {
            const y = -54 - 26 * Math.cos(i * 4);
            seg(i * 8, 0, i * 16, y, '#367f50', 6);
            if (i % 2) seg(i * 16, y, i * 17, y - 18, '#b57543', 10);
          }
        }),
      );
  };
}
function midnightBall(repeat, rnd) {
  wash(0, 760, '#290f30', '#8d3140', '#4b1c32');
  for (let i = 0; i < 6; i++)
    local(80 + i * 160, 13, 1, 0, () => {
      path('M-47 134V56A47 47 0 0 1 47 56V134Z', '#41619b', '#e8ac5e', 5);
      line('M0 10V134M-45 70H45', '#1c1833', 6);
      for (let j = 0; j < 9; j++) dot(rnd() * 74 - 37, 44 + rnd() * 76, 1.6, '#c5e6ff');
      for (const d of [-1, 1])
        local(d * 61, 0, 1, 0, () => {
          path('M-20 -15H20Q9 61 7 85L24 135H-24L-9 85Z', '#981842', '#50102e', 4);
          seg(-9, 85, 8, 85, '#ffbc58', 7);
        });
    });
  rect(0, 151, LONG, 9, '#f6bf73');
  // Inlaid parquet border around a wine-coloured runner.
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 10; j++) {
      const x = 60 * i,
        y = 164 + 60 * j;
      local(x + 30, y + 30, 1, (((i + j) % 2) * Math.PI) / 2, () => {
        for (let k = 0; k < 3; k++)
          rect(-30, -30 + 20 * k, 60, 20, ['#744039', '#884843', '#9b5846'][Math.floor(rnd() * 3)], '#512a32', 2);
      });
    }
  wash(278, 607, '#591531', '#872b45', '#64162f');
  for (const y of [278, 577]) {
    rect(0, y, LONG, 30, '#511831');
    rect(0, y, LONG, 4, '#d49653');
    rect(0, y + 26, LONG, 4, '#d49653');
    for (let i = 0; i < 32; i++) local(i * 30 + 15, y + 15, 1, 0.785, () => rect(-6, -6, 12, 12, '#cf8753'));
  }
  for (const x of [225, 560, 847]) {
    local(x - 30, 395, 1, 0, () => {
      c.scale(1, 0.55);
      for (let i = 0; i < 8; i++)
        local(0, 0, 1, (i * Math.PI) / 4, () => {
          seg(0, 0, 0, 94, '#240d2b2b', 10);
          dot(0, 101, 15, '#20082738');
        });
      oval(0, 0, 69, 69, '#00000000', '#20082736', 10);
    });
    glow(x, 75, 121, '#ffbd5866');
    chandelier(x, 1.52);
  }
  return () => {
    rect(0, 722, LONG, 38, '#2d1428');
    for (let i = 0; i < 8; i++)
      repeat(i * 120, (x) =>
        local(x, 692, 1, 0, () => {
          line('M0 0Q60 73 120 0', '#351326', 16);
          line('M0 0Q60 73 120 0', '#bd274d', 9);
          rect(-6, 0, 12, 69, '#ca8c39', INK, 4);
          dot(0, 0, 14, '#ffbd51', INK, 4);
          dot(-4, -5, 5, '#fff0b4');
        }),
      );
  };
}
// Only a handful of small marks change while the squad is stationary.
function patrolLights(scroll, t) {
  const { place, wide, high } = ground;
  const offset = ((scroll % LONG) + LONG) % LONG;
  c.save();
  c.scale(1, high / 760);
  for (let start = -offset; start < wide + 100; start += LONG) {
    for (let i = 0; i < 8; i++) {
      const x = start + 60 + i * 120,
        phase = t * 1.8 + i * 4,
        k = 0.5 + 0.5 * Math.sin(phase);
      if (place === 'beach') seg(x - 19, 133 + 8 * k, x + 19, 133 + 8 * k, '#d5ffff8a', 3);
      if (place === 'camp' && i < 3) {
        const u = (t * 0.75 + i / 3) % 1;
        for (const j of [245, 608, 915])
          dot(start + j + 12 * Math.sin(phase), 148 - 67 * u, 3 * (1 - u), '#ffcf70');
      }
      if (place === 'pond') {
        const y = i % 2 ? 217 : 665;
        oval(x, y, 18 + k * 20, 5 + k * 4, '#00000000', '#c8fff171', 2);
        dot(x + 8, y - 28 * k, 2 + k, '#fffa8c');
      }
      if (place === 'disco') {
        c.globalAlpha = 0.04 + 0.14 * k;
        rect(start + 80 * ((i * 5) % 12) + 2, 170 + 46 * ((i * 3) % 11), 76, 42, i % 2 ? '#72efff' : '#ff4db4');
      }
      if (place === 'ball') dot(x, 76 + 48 * k, 1 + k, '#ffdf88');
    }
  }
  c.restore();
}

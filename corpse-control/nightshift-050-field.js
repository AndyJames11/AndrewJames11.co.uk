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
function makeField(scale, W, H) {
  ground.wide = W;
  ground.high = H;
  const top = (ground.top = Math.round(Math.min(128, H * 0.17)));
  const key = [W, H, scale].join();
  if (ground.key === key) return;
  ground.key = key;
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
  slide(ground.floor, scroll, 0, H);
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

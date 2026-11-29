/* Piekour — a pie-powered puzzle platformer by blueberrypie. Canvas + WebAudio, no network. */
"use strict";
const T = 36, COLS = 26, ROWS = 15, VW = 960, VH = 540, OX = (VW - COLS * T) / 2;
// The canvas takes keyboard input only while it has focus (tabindex="0"), so the
// surrounding page keeps working with the keyboard. Click or Tab to the game to play.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const FONT = "'Arial Black','Trebuchet MS',sans-serif";
const cam = -OX; // rooms are single screens; everything is drawn at x - cam

/* ---------------- Rooms ----------------
  #  crust wall (wall-jumpable)     =  lattice brick (wall-jumpable)
  ^  spikes      o  blueberry       r  rat         c  crate        P  start
  a  pressure plate -> opens every A gate in the room while something sits on it
  l  lever -> flips the room switch: B blocks are solid when ON, b blocks when OFF
  k  key         L  locked door (touch with a key)         F  chapter exit door (finish)
  s  spring (bounces Pip ~7 tiles; a crate on it jams it)
  x  crumbling block (falls away shortly after being stood on, regrows later)
  j  fire vent on a rhythm   J  vent that always burns
  v  vent that burns while the switch is ON    V  vent that burns while the switch is OFF
  Walk off the left/right edge of a room to go to the previous/next room.
*/
const SKIES = [
  { sky: ['#6ec6f5', '#d4f1ff'], hills: ['#a8dc7c', '#78bf55'] },
  { sky: ['#f29a6b', '#ffe6bd'], hills: ['#d79a68', '#b07447'] },
  { sky: ['#2a2f5e', '#8a93d6'], hills: ['#46507f', '#2f3763'] },
  { sky: ['#3b1d3f', '#d0603e'], hills: ['#6a3040', '#46202e'] },
  { sky: ['#13211b', '#3d5a4a'], hills: ['#24382d', '#182a21'] },
  { sky: ['#240c0c', '#a3341f'], hills: ['#4a1a16', '#300f0d'] },
];
const THEMES = [
  { base: '#a8652f', speck: '#8f522a', top: '#f2c06a', lip: '#f7d48e', shine: '#ffe7b3' },
  { base: '#56635a', speck: '#46524a', top: '#7fa08a', lip: '#93b59d', shine: '#b9d6c1' },
  { base: '#7a2e24', speck: '#5e221b', top: '#c4593d', lip: '#d8724f', shine: '#f0a07a' },
];
const CH1_ROOMS = [
  { name: 'Crust Hollow', pal: 0, hint: 'Arrows / A D to move, Space to jump. Head right!', touchHint: 'Push the joystick to move and tap the big button to jump. Head right!', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#.................ooo....#',
    '#................=====...#',
    '#........................#',
    '#..........ooo...........#',
    '#.........=====..........#',
    '#.........................',
    '#.P.................r.....',
    '######...#################',
    '######^^^#################',
  ] },
  { name: 'Crate Cellar', pal: 0, hint: 'Walk into a crate to push it. Too high? Stand on something.', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#..................ooo...#',
    '#.........................',
    '#.........................',
    '#.........................',
    '#...................######',
    '#...................######',
    '#...................######',
    '....................######',
    '..........c.........######',
    '##########################',
    '##########################',
  ] },
  { name: 'Plate Pantry', pal: 1, hint: 'Pressure plates only stay down while something sits on them.', map: [
    '##########################',
    '#....................A...#',
    '#....................A...#',
    '#....................A...#',
    '#....................A...#',
    '.....................A...#',
    '.....................A...#',
    '.....................A...#',
    '#####................A...#',
    '#....................A...#',
    '#.......c............A....',
    '#......====..........A....',
    '#..ooo........a......A....',
    '##########################',
    '##########################',
  ] },
  { name: 'Lever Loft', pal: 1, hint: 'Press Down (or E) at a lever to flip it.', touchHint: 'Stand at a lever and tap the small down button to flip it.', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#......................###',
    '...........oooo.......B...',
    '......................B...',
    '....l..............l.rB...',
    '#######BBBBBBBBBBB########',
    '#######^^^^^^^^^^^########',
  ] },
  { name: 'Wall Well', pal: 2, hint: 'Slide down a wall, then jump to kick off it.', map: [
    '##########################',
    '#.............#..........#',
    '#.............#...........',
    '#.............#...........',
    '#.............#...........',
    '#.............#...########',
    '#.............#...########',
    '#.............#.o.########',
    '#.............#.o.########',
    '#.............#.o.########',
    '..................########',
    '..................########',
    '........r.........########',
    '##########################',
    '##########################',
  ] },
  { name: 'Key Kitchen', pal: 2, hint: 'Keys open locked doors. Crates fall when pushed off ledges.', map: [
    '##########################',
    '#...........#..........L##',
    '............#..........L##',
    '............#..........L##',
    '....c.......#..........L##',
    '#######.....#..........L##',
    '#...........#..........L##',
    '#...............k......L##',
    '#..............===.....L##',
    '#......................L##',
    '#......................L..',
    '#......................L..',
    '#........o.o.o.........L..',
    '##########################',
    '##########################',
  ] },
  { name: 'Hollow Gate', pal: 3, hint: 'Everything you have learned, all at once.', map: [
    '##########################',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L..#',
    '#.....................L.F#',
    '....................######',
    '....................A....#',
    '..l..c............a.A..k.#',
    '######BBBBBBBBBBB#########',
    '######^^^^^^^^^^^#########',
  ] },
];

const CH2_ROOMS = [
  { name: 'Drain Entry', pal: 4, hint: 'Step on a spring to bounce way up high.', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#.............ooo........#',
    '#........................#',
    '#........................#',
    '#.............###........#',
    '#.............###........#',
    '#.............###........#',
    '#.............###........#',
    '#.............###.........',
    '#.P.........s.###.....r...',
    '##########################',
    '##########################',
  ] },
  { name: 'Crumble Crossing', pal: 4, hint: 'Cracked floors crumble soon after you step on them. Keep moving!', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#..........ooo...........#',
    '..........................',
    '..........................',
    '####xxxxxxx...xxxxxxxx####',
    '####^^^^^^^^^^^^^^^^^^####',
  ] },
  { name: 'Spring Shelf', pal: 4, hint: 'Bounce up to the shelf and send that crate down.', map: [
    '##########################',
    '#....................A...#',
    '#....................A...#',
    '#....................A...#',
    '#....................A...#',
    '#....................A...#',
    '#........c...........A...#',
    '#....=======.........A...#',
    '#....................A...#',
    '#............ooo.....A...#',
    '#....................A...#',
    '.....................A....',
    '...s...........a.....A....',
    '##########################',
    '##########################',
  ] },
  { name: 'Bounce Bridge', pal: 4, on: true, hint: 'The bridge sits right over the spring. Use both levers.', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#.........................',
    '#.........................',
    '#...l.......ooo...........',
    '#..###BBBBBBBBBBBBBBBBB###',
    '#........................#',
    '#........................#',
    '#........................#',
    '.........................#',
    '.l....s..................#',
    '#########^^^^^^^^^^^^^####',
    '##########################',
  ] },
  { name: 'Sewer Gate', pal: 4, hint: 'Grab the key, then work the plate.', map: [
    '##########################',
    '#.................#...####',
    '#.................#...####',
    '#.................#...####',
    '..................#...####',
    '..................#...####',
    '.......o.o....k...#...####',
    '#####xxxxxxxx##...#...####',
    '#............##...#...####',
    '#............##...A...L###',
    '#............##...A...L..#',
    '#............##...A...L..#',
    '#............##.caA...L.F#',
    '#^^^^^^^^^^^^#############',
    '##########################',
  ] },
];

const CH3_ROOMS = [
  { name: 'Vent Hall', pal: 5, hint: 'Vents breathe fire in turns. Watch the rhythm.', map: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#.....o...o...o...o......#',
    '#........................#',
    '#.........................',
    '#.P.......................',
    '######j###j###j###j#######',
    '##########################',
  ] },
  { name: 'Plug the Vent', pal: 5, hint: 'Some vents never stop. Put something heavy on top.', map: [
    '##########################',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........#############...#',
    '#........................#',
    '..........................',
    '......c............ooo....',
    '###############J##########',
    '##########################',
  ] },
  { name: 'Flame Stairs', pal: 5, hint: 'Climb fast between the flames.', map: [
    '##########################',
    '#........................#',
    '#.........................',
    '#.........................',
    '#.........................',
    '#....................#j###',
    '#....................#####',
    '#...............#j##.#####',
    '#...............####.#####',
    '#..........#j##.####.#####',
    '#......o...####.####.#####',
    '......#j##.####.####.#####',
    '......####.####.####.#####',
    '##########################',
    '##########################',
  ] },
  { name: 'Heat Switch', pal: 5, hint: 'The lever swaps which vent burns. A crate can smother one.', map: [
    '##########################',
    '#......################..#',
    '.......################..#',
    '.......################..#',
    '.......################..#',
    '#......################..#',
    '#......################..#',
    '#......################..#',
    '#......################..#',
    '#......################..#',
    '#...........ooo..........#',
    '#.........................',
    '#..l.........c............',
    '#########V#######v########',
    '##########################',
  ] },
  { name: 'Bakery Door', pal: 5, hint: 'The bakery is right there. One last climb!', map: [
    '##########################',
    '#................A..L....#',
    '#................A..L....#',
    '#................A..L....#',
    '#................A..L....#',
    '#................A..L....#',
    '#...........c.k..A..L....#',
    '#..........####..A..L....#',
    '#................A..L....#',
    '#................A..L....#',
    '#................A..L....#',
    '.................A..L....#',
    '..........s....a.A.rL..F.#',
    '####j##j##################',
    '##########################',
  ] },
];

const CHAPTERS = [
  { title: 'Chapter 1', name: 'The Crust Hollows', sign: 'EXIT', rooms: CH1_ROOMS,
    story: 'Pip has rolled far, far away from the bakery. First, find a way out of the hollows.' },
  { title: 'Chapter 2', name: 'The Rat Sewers', sign: 'EXIT', rooms: CH2_ROOMS,
    story: 'Under the hollows lie the rat sewers. Springs bounce, and some floors crumble.' },
  { title: 'Chapter 3', name: 'The Oven Tower', sign: 'PIES', rooms: CH3_ROOMS,
    story: 'The bakery sits on top of the Oven Tower. Watch out for the vents!' },
];
CHAPTERS.forEach((ch, c) => ch.rooms.forEach((r, i) => {
  if (r.map.length !== ROWS) console.error(`Ch${c + 1} room ${i} has ${r.map.length} rows`);
  r.map.forEach((row, y) => { if (row.length !== COLS) console.error(`Ch${c + 1} room ${i} row ${y} has ${row.length} cols`); });
}));
const berriesIn = ch => ch.rooms.reduce((n, r) => n + r.map.join('').split('o').length - 1, 0);
let chap = 0, ROOMS = CH1_ROOMS, TOTAL_BERRIES = berriesIn(CHAPTERS[0]);

/* ---------------- Audio ---------------- */
let AC = null, muted = false;
function initAudio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ } } }
function snd(f, d = 0.1, type = 'square', f2 = null, vol = 0.06, delay = 0) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
}
const SFX = {
  jump: () => snd(330, 0.15, 'square', 660, 0.05),
  wall: () => snd(440, 0.12, 'square', 880, 0.05),
  coin: () => { snd(988, 0.06, 'square', null, 0.05); snd(1319, 0.18, 'square', null, 0.05, 0.06); },
  stomp: () => snd(220, 0.12, 'triangle', 80, 0.12),
  bump: () => snd(160, 0.08, 'square', 120, 0.06),
  die: () => { [523, 494, 466, 440, 330].forEach((f, i) => snd(f, 0.12, 'square', null, 0.06, i * 0.1)); },
  lever: () => { snd(700, 0.04, 'square', null, 0.06); snd(350, 0.08, 'square', null, 0.05, 0.05); },
  plate: () => snd(260, 0.07, 'square', 200, 0.05),
  key: () => { [880, 1175, 1568].forEach((f, i) => snd(f, 0.1, 'triangle', null, 0.07, i * 0.06)); },
  unlock: () => { snd(180, 0.2, 'sawtooth', 360, 0.04); snd(900, 0.15, 'square', null, 0.04, 0.18); },
  door: () => snd(500, 0.18, 'triangle', 250, 0.05),
  reset: () => snd(420, 0.25, 'triangle', 160, 0.06),
  spring: () => snd(260, 0.25, 'sine', 900, 0.08),
  crumble: () => snd(140, 0.18, 'sawtooth', 50, 0.04),
  select: () => snd(660, 0.05, 'square', null, 0.04),
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => snd(f, 0.16, 'square', null, 0.06, i * 0.1)); },
};

/* ---------------- Input ---------------- */
const keys = {};
const JUMP = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'];
const USE = ['ArrowDown', 'KeyS', 'KeyE'];
const held = (...c) => c.some(k => keys[k]);
cv.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  initAudio();
  if (!keys[e.code]) onPress(e.code);
  keys[e.code] = true;
});
cv.addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('blur', () => { for (const k in keys) keys[k] = false; pointers.clear(); joy.id = null; joy.dx = 0; joy.dy = 0; if (state === 'play') state = 'pause'; });

function onPress(code) {
  if (code === 'KeyM') { muted = !muted; return; }
  if (code === 'KeyF') { toggleFullscreen(); return; }
  if (code === 'Escape' && cv.classList.contains(FS_CLASS)) fillWindow(false);
  const ok = code === 'Enter' || code === 'Space';
  if (state === 'title') {
    if (code === 'ArrowLeft' || code === 'KeyA') { titleSel = (titleSel + CHAPTERS.length - 1) % CHAPTERS.length; SFX.select(); }
    else if (code === 'ArrowRight' || code === 'KeyD') { titleSel = (titleSel + 1) % CHAPTERS.length; SFX.select(); }
    else if (ok) { if (titleSel < unlocked) startChapter(titleSel); else SFX.bump(); }
    return;
  }
  if (state === 'intro') { if (ok && stateT > 20) beginChapterPlay(); return; }
  if (state === 'clear') {
    if (ok && stateT > 40) { if (chap < CHAPTERS.length - 1) startChapter(chap + 1); else { state = 'title'; titleSel = 0; } }
    return;
  }
  if (state === 'pause' && code === 'KeyQ') { state = 'title'; titleSel = chap; return; }
  if (code === 'Escape' || code === 'KeyP') { if (state === 'play') state = 'pause'; else if (state === 'pause') state = 'play'; return; }
  if (state !== 'play') return;
  if (JUMP.includes(code)) player.jumpBuf = 8;
  if (USE.includes(code)) interact();
  if (code === 'KeyR') resetRoom();
}

/* ---------------- Touch, pointer and fullscreen ----------------
  On a touch screen the game draws its own buttons on the canvas (shown after
  the first touch). Menus also take taps and mouse clicks. Fullscreen uses the
  browser API where it exists and otherwise the class `game-fullscreen`, which
  the host page styles to fill the window (iPhone Safari has no element
  fullscreen). A host can switch fullscreen off with data-fullscreen="off".
*/
const FS_CLASS = 'game-fullscreen';
let touchMode = false;
const fullscreenAllowed = () => !(cv.dataset && cv.dataset.fullscreen === 'off');
const inPlay = () => state === 'play' && touchMode;
// hold: the key stays down while the finger is on the button.
const TOUCH_BUTTONS = [
  { id: 'use', x: 760, y: 488, r: 34, key: 'ArrowDown', hold: true, visible: inPlay },
  { id: 'jump', x: 874, y: 456, r: 54, key: 'Space', hold: true, visible: inPlay },
  { id: 'reset', x: 820, y: 64, r: 20, key: 'KeyR', visible: inPlay },
  { id: 'pause', x: 870, y: 64, r: 20, key: 'KeyP', visible: inPlay },
  { id: 'fullscreen', x: 920, y: 64, r: 20, action: () => toggleFullscreen(), visible: fullscreenAllowed },
];
const PAUSE_TITLE_BUTTON = { x: VW / 2 - 90, y: VH / 2 + 86, w: 180, h: 44 };
const pointers = new Map(); // pointerId -> held key (or null)

// The joystick: a fixed base bottom left. Pushing the knob sideways walks,
// pushing it to the edge runs; up and down do nothing (jump and levers have
// their own buttons). A touch anywhere in the lower left corner grabs it.
const JOYSTICK = { x: 130, y: 432, r: 72 };
const JOY_DEAD = 0.25, JOY_RUN = 0.8;
const joy = { id: null, dx: 0, dy: 0 };
const inJoystickZone = p => inPlay() && (Math.hypot(p.x - JOYSTICK.x, p.y - JOYSTICK.y) <= JOYSTICK.r * 1.4 || (p.x < 330 && p.y > 280));
function setKey(code, on) { if (on && !keys[code]) onPress(code); keys[code] = on; }
function steer(p) {
  let dx = p.x - JOYSTICK.x, dy = p.y - JOYSTICK.y;
  const d = Math.hypot(dx, dy);
  if (d > JOYSTICK.r) { dx *= JOYSTICK.r / d; dy *= JOYSTICK.r / d; }
  joy.dx = dx; joy.dy = dy;
  const v = dx / JOYSTICK.r;
  setKey('ArrowLeft', v < -JOY_DEAD);
  setKey('ArrowRight', v > JOY_DEAD);
  setKey('ShiftLeft', Math.abs(v) >= JOY_RUN);
}
function releaseJoystick() {
  joy.id = null; joy.dx = 0; joy.dy = 0;
  keys.ArrowLeft = false; keys.ArrowRight = false; keys.ShiftLeft = false;
}

// Without the Fullscreen API (iPhone) the canvas fills the window instead
// (.game-fullscreen) and the page under it stops scrolling (.game-fullscreen-open
// on <html>). The screen orientation cannot be locked there, so while the phone
// is held upright the game is turned sideways (.game-rotated) to use the whole
// screen; turning the phone turns it back.
const ROT_CLASS = 'game-rotated', OPEN_CLASS = 'game-fullscreen-open';
function syncFullscreenLayout() {
  const filling = cv.classList.contains(FS_CLASS);
  const rotate = filling && window.innerHeight > window.innerWidth;
  if (cv.classList.contains(ROT_CLASS) !== rotate) cv.classList.toggle(ROT_CLASS, rotate);
  const root = document.documentElement;
  if (root && root.classList.contains(OPEN_CLASS) !== filling) root.classList.toggle(OPEN_CLASS, filling);
}
function fillWindow(on) { cv.classList.toggle(FS_CLASS, on); syncFullscreenLayout(); }
function isFullscreen() { return document.fullscreenElement === cv || cv.classList.contains(FS_CLASS); }
function toggleFullscreen() {
  if (!fullscreenAllowed()) return;
  if (isFullscreen()) {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    fillWindow(false);
  } else if (cv.requestFullscreen && document.fullscreenEnabled) {
    cv.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      // Phones play best sideways; ignored where the browser does not allow it.
      try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch { /* no orientation lock */ }
    }).catch(() => fillWindow(true));
  } else fillWindow(true);
  cv.focus();
}
for (const b of document.querySelectorAll('[data-game-fullscreen]')) b.addEventListener('click', toggleFullscreen);

// Client coordinates to canvas coordinates, allowing for scaling and for the
// letterbox bars of object-fit: contain in fullscreen.
// Turned sideways (rotate(90deg) about its centre), the bounding box is the
// rotated one: undo the turn first.
function toGame(e) {
  const r = cv.getBoundingClientRect();
  let x = e.clientX - r.left, y = e.clientY - r.top, w = r.width, h = r.height;
  if (cv.classList.contains(ROT_CLASS)) {
    const sx = x - w / 2, sy = y - h / 2;
    [w, h] = [h, w];
    x = sy + w / 2; y = -sx + h / 2;
  }
  const s = Math.min(w / VW, h / VH) || 1;
  return { x: (x - (w - VW * s) / 2) / s, y: (y - (h - VH * s) / 2) / s };
}
const buttonAt = (p, holdOnly) => TOUCH_BUTTONS.find(b => (!holdOnly || b.hold) && b.visible() && Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.25);
const inRect = (p, q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h;
function keyDown(code) { if (!keys[code]) onPress(code); keys[code] = true; }
function keyUp(code) { if (code) keys[code] = false; }

function chapterCard(i) {
  const cw = 250, gap = 18, x0 = VW / 2 - (cw * 3 + gap * 2) / 2;
  return { x: x0 + i * (cw + gap), y: 300, w: cw, h: 84 };
}

function onTap(p) {
  if (state === 'title') {
    for (let i = 0; i < CHAPTERS.length; i++) {
      if (!inRect(p, chapterCard(i))) continue;
      titleSel = i;
      if (i < unlocked) startChapter(i); else SFX.bump();
      return;
    }
  } else if (state === 'pause') {
    if (inRect(p, PAUSE_TITLE_BUTTON)) { state = 'title'; titleSel = chap; } else state = 'play';
  } else if (state === 'intro' || state === 'clear') onPress('Enter');
}

cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.pointerType === 'pen') touchMode = true;
  e.preventDefault();
  initAudio();
  cv.focus();
  try { cv.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  const p = toGame(e), b = buttonAt(p, false);
  if (b && b.action) { b.action(); return; }
  if (b) { if (b.hold) { pointers.set(e.pointerId, b.key); keyDown(b.key); } else onPress(b.key); return; }
  if (joy.id === null && inJoystickZone(p)) { joy.id = e.pointerId; steer(p); return; }
  pointers.set(e.pointerId, null);
  onTap(p);
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) { steer(toGame(e)); return; }
  if (!pointers.has(e.pointerId)) return;
  const b = buttonAt(toGame(e), true), held = pointers.get(e.pointerId), next = b ? b.key : null;
  if (next === held) return;
  keyUp(held); pointers.set(e.pointerId, next);
  if (next) keyDown(next);
});
function pointerEnd(e) {
  if (e.pointerId === joy.id) { releaseJoystick(); return; }
  keyUp(pointers.get(e.pointerId)); pointers.delete(e.pointerId);
}
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);
cv.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- State ---------------- */
let state = 'title', stateT = 0, frame = 0;
let roomIdx = 0, room = null, roomStates = [], player = null;
let keysHeld = 0, collected = new Set(), deaths = 0, timer = 0;
let entry = null, parts = [], floats = [], nameT = 0, hintT = 0, msg = null, pending = null;
let titleSel = 0, clearInfo = null, springAnim = {};

const clone = o => JSON.parse(JSON.stringify(o));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const fmtTime = f => { const s = f / 60; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };
// stored values are untrusted: anything that is not a finite number falls back to the default
function loadNum(k, d) {
 try {
 const v = localStorage.getItem(k);
 if (v === null || v.trim() === '') return d;
 const n = Number(v);
 return Number.isFinite(n) ? n : d;
 } catch { return d; }
}
function saveNum(k, v) { try { localStorage.setItem(k, String(v)); } catch { /* storage unavailable */ } }
const bestKey = c => 'piekour-ch' + (c + 1) + '-best';
const getBest = c => { const v = loadNum(bestKey(c), -1); return v < 0 ? null : v; };
let unlocked = Math.max(1, Math.min(CHAPTERS.length, Math.floor(loadNum('piekour-unlocked', 1))));

function startChapter(c) {
  chap = c; ROOMS = CHAPTERS[c].rooms; TOTAL_BERRIES = berriesIn(CHAPTERS[c]);
  keysHeld = 0; collected = new Set(); deaths = 0; timer = 0; roomStates = [];
  goRoom(0, 'start'); state = 'intro'; stateT = 0;
}
function beginChapterPlay() { state = 'fade'; stateT = 15; pending = null; nameT = 180; hintT = 480; }
function chapterComplete() {
  state = 'clear'; stateT = 0;
  const b = getBest(chap), isBest = b === null || timer < b;
  if (isBest) saveNum(bestKey(chap), timer);
  clearInfo = { time: timer, isBest, best: isBest ? timer : b };
  if (chap + 2 > unlocked && chap + 2 <= CHAPTERS.length) { unlocked = chap + 2; saveNum('piekour-unlocked', unlocked); }
}

function makeRoomState(i) {
  const g = ROOMS[i].map.map(r => r.split(''));
  const st = { g, crates: [], rats: [], on: !!ROOMS[i].on, gateOpen: false, plates: [], gates: [], start: { x: 2, y: 12 },
    t: 0, springs: [], vents: [], crumbles: {} };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const c = g[y][x];
    if (c === 'c') { st.crates.push({ x: x * T, y: y * T, w: T, h: T, vx: 0, vy: 0, crate: true, onGround: false }); g[y][x] = '.'; }
    else if (c === 'r') { st.rats.push({ x: x * T + 4, y: y * T + T - 26, w: 28, h: 26, vy: 0, dir: -1, alive: true, dead: 0 }); g[y][x] = '.'; }
    else if (c === 'P') { st.start = { x, y }; g[y][x] = '.'; }
    else if (c === 'o' && collected.has(i + ':' + x + ':' + y)) g[y][x] = '.';
    else if (c === 'a') st.plates.push([x, y]);
    else if (c === 'A') st.gates.push([x, y]);
    else if (c === 's') st.springs.push([x, y]);
    else if ('jJvV'.includes(c)) st.vents.push([x, y]);
  }
  return st;
}
function newPlayer(x, y) {
  return { x, y, w: 24, h: 30, vx: 0, vy: 0, player: true, onGround: false, face: 1, coyote: 0, jumpBuf: 0,
    wall: 0, wallLock: 0, anim: 0, sx: 1, sy: 1, pushing: false, hidden: false };
}
function goRoom(i, side, y) {
  roomIdx = i;
  if (!roomStates[i]) roomStates[i] = makeRoomState(i);
  room = roomStates[i];
  let x;
  if (side === 'start') { x = room.start.x * T + 6; y = room.start.y * T + T - 30; }
  else if (side === 'left') x = 2;
  else x = COLS * T - 26;
  player = newPlayer(x, y);
  if (side === 'right') player.face = -1;
  entry = { i, x, y, face: player.face, keys: keysHeld, collected: [...collected], snap: clone(room) };
  parts = []; floats = []; nameT = 180; hintT = 480; msg = null; springAnim = {};
}
function restoreEntry(pristine) {
  keysHeld = entry.keys; collected = new Set(entry.collected);
  roomStates[entry.i] = pristine ? makeRoomState(entry.i) : clone(entry.snap);
  room = roomStates[entry.i]; roomIdx = entry.i;
  if (pristine) entry.snap = clone(room);
  player = newPlayer(entry.x, entry.y); player.face = entry.face;
  parts = []; msg = null;
}
function startFade(i, side, y) { state = 'fade'; stateT = 0; pending = { i, side, y }; }
function resetRoom() { restoreEntry(true); SFX.reset(); state = 'fade'; stateT = 15; pending = null; }
function killPlayer() {
  if (state !== 'play') return;
  state = 'dying'; stateT = 0; player.vy = -9; player.vx = 0; SFX.die();
}

/* ---------------- Collision ---------------- */
function cell(tx, ty, o) {
  if (o && o.player) tx = Math.max(0, Math.min(COLS - 1, tx)); // player can leave through edge openings
  else if (tx < 0 || tx >= COLS) return '#';
  if (ty < 0) return '#';
  if (ty >= ROWS) return '.';
  return room.g[ty][tx];
}
function solidTile(c) {
  return c === '#' || c === '=' || c === 'L' || c === 'x' || c === 'j' || c === 'J' || c === 'v' || c === 'V' ||
    (c === 'A' && !room.gateOpen) || (c === 'B' && room.on) || (c === 'b' && !room.on);
}
const wallable = c => c === '#' || c === '=';
function hitAt(o, x, y) {
  const x0 = Math.floor(x / T), x1 = Math.floor((x + o.w - 0.001) / T);
  const y0 = Math.floor(y / T), y1 = Math.floor((y + o.h - 0.001) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidTile(cell(tx, ty, o))) return { tile: true };
  const r = { x, y, w: o.w, h: o.h };
  for (const c of room.crates) if (c !== o && overlap(r, c)) return c;
  if (o.crate && state === 'play' && overlap(r, player)) return player;
  return null;
}
function tryPush(c, sx) {
  if (hitAt(c, c.x + sx, c.y)) return false;
  const riders = room.crates.filter(d => d !== c && Math.abs(d.y + d.h - c.y) < 1.5 && d.x < c.x + c.w && d.x + d.w > c.x);
  c.x += sx;
  for (const d of riders) if (!hitAt(d, d.x + sx, d.y)) d.x += sx;
  player.pushing = true;
  return true;
}
function move(o, dx, dy) {
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  if (!steps) return null;
  const sx = dx / steps, sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx) {
      const h = hitAt(o, o.x + sx, o.y);
      if (h) { if (o.player && h.crate && o.onGround && tryPush(h, sx)) o.x += sx; else return h; }
      else o.x += sx;
    }
    if (sy) { const h = hitAt(o, o.x, o.y + sy); if (h) return h; o.y += sy; }
  }
  return null;
}
function touchingWall(o, side) {
  const tx = Math.floor((side > 0 ? o.x + o.w + 1 : o.x - 1) / T);
  return wallable(cell(tx, Math.floor((o.y + 4) / T), o)) || wallable(cell(tx, Math.floor((o.y + o.h - 6) / T), o));
}
function tilesUnder(o, fn) {
  const x0 = Math.max(0, Math.floor(o.x / T)), x1 = Math.min(COLS - 1, Math.floor((o.x + o.w - 0.001) / T));
  const y0 = Math.max(0, Math.floor(o.y / T)), y1 = Math.min(ROWS - 1, Math.floor((o.y + o.h - 0.001) / T));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (fn(room.g[ty][tx], tx, ty) === false) return;
}

function dust(x, y, n, col = '#fff6e0') {
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, life: 20 + Math.random() * 10, col, g: 0.1, r: 2 + Math.random() * 2 });
}
function float(text, x, y, col = '#fff') { floats.push({ text, x, y, t: 0, col }); }

/* ---------------- Update ---------------- */
function interact() {
  let done = false;
  tilesUnder(player, (c, tx, ty) => {
    if (c === 'l') {
      room.on = !room.on; SFX.lever(); dust(tx * T + T / 2, ty * T + T / 2, 6, '#ffd25a');
      done = true; return false;
    }
  });
  return done;
}

function updateSwitches() {
  const os = [...room.crates, ...room.rats.filter(r => r.alive), player];
  let pressed = room.plates.some(([x, y]) => { const r = { x: x * T + 3, y: y * T + T - 10, w: T - 6, h: 10 }; return os.some(o => overlap(o, r)); });
  // a gate never slams shut on something standing inside it
  if (!pressed && room.gateOpen) pressed = room.gates.some(([x, y]) => { const r = { x: x * T, y: y * T, w: T, h: T }; return os.some(o => overlap(o, r)); });
  if (pressed !== room.gateOpen) { room.gateOpen = pressed; SFX.plate(); }
}

function updatePlayer() {
  const p = player;
  const left = held('ArrowLeft', 'KeyA'), right = held('ArrowRight', 'KeyD');
  const run = held('ShiftLeft', 'ShiftRight', 'KeyX');
  const jumpHeld = held(...JUMP);
  let dir = (right ? 1 : 0) - (left ? 1 : 0);
  if (p.wallLock > 0) { p.wallLock--; dir = 0; }

  const maxS = run ? 6.2 : 4.2, acc = p.onGround ? 0.55 : 0.4;
  if (dir) {
    const prev = Math.abs(p.vx);
    p.vx += dir * acc; p.face = dir;
    if (Math.abs(p.vx) > maxS) p.vx = Math.sign(p.vx) * Math.max(maxS, prev - 0.3);
  } else {
    p.vx *= p.onGround ? 0.78 : 0.97;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
  }
  if (p.pushing && Math.abs(p.vx) > 2.2) p.vx = Math.sign(p.vx) * 2.2;

  p.vy += ((jumpHeld || p.bounce) && p.vy < 0) ? 0.45 : 0.8;
  if (p.vy >= 0) p.bounce = false;
  p.wall = 0;
  if (!p.onGround) { if (touchingWall(p, 1)) p.wall = 1; else if (touchingWall(p, -1)) p.wall = -1; }
  if (p.wall && dir === p.wall && p.vy > 2.2) {
    p.vy = 2.2;
    if (frame % 4 === 0) dust(p.wall > 0 ? p.x + p.w : p.x, p.y + p.h - 4, 1);
  }
  if (p.vy > 13) p.vy = 13;

  if (p.onGround) p.coyote = 6; else if (p.coyote > 0) p.coyote--;
  if (p.jumpBuf > 0) {
    if (p.coyote > 0) {
      p.vy = -11.2 - Math.abs(p.vx) * 0.12; p.coyote = 0; p.jumpBuf = 0;
      p.sx = 0.75; p.sy = 1.3; SFX.jump(); dust(p.x + p.w / 2, p.y + p.h, 5);
    } else if (p.wall) {
      p.vy = -10.5; p.vx = -p.wall * 5.6; p.face = -p.wall; p.wallLock = 10; p.jumpBuf = 0;
      p.sx = 0.75; p.sy = 1.3; SFX.wall(); dust(p.wall > 0 ? p.x + p.w : p.x, p.y + p.h / 2, 6);
    } else p.jumpBuf--;
  }

  p.pushing = false;
  if (move(p, p.vx, 0)) p.vx = 0;
  const wasGround = p.onGround, fallV = p.vy;
  const hy = move(p, 0, p.vy);
  if (hy) { if (p.vy > 0) p.onGround = true; else SFX.bump(); p.vy = 0; } else p.onGround = false;
  if (p.onGround && !wasGround && fallV > 4) { p.sx = 1.3; p.sy = 0.72; dust(p.x + p.w / 2, p.y + p.h, 6); }
  p.sx += (1 - p.sx) * 0.2; p.sy += (1 - p.sy) * 0.2;
  if (p.onGround && Math.abs(p.vx) > 0.3) p.anim += Math.abs(p.vx) * 0.08;

  let dead = false, won = false;
  tilesUnder(p, (c, tx, ty) => {
    if (c === 'o') {
      room.g[ty][tx] = '.'; collected.add(roomIdx + ':' + tx + ':' + ty); SFX.coin();
      dust(tx * T + T / 2, ty * T + T / 2, 6, '#6f86ff');
    } else if (c === 'k') {
      room.g[ty][tx] = '.'; keysHeld++; SFX.key(); float('KEY!', tx * T + T / 2, ty * T, '#ffd25a');
    } else if (c === '^' && overlap({ x: p.x + 3, y: p.y + 3, w: p.w - 6, h: p.h - 3 }, { x: tx * T + 5, y: ty * T + 14, w: T - 10, h: T - 14 })) dead = true;
    else if (c === 'F') won = true;
  });
  if (dead || p.y > ROWS * T + 40) { killPlayer(); return; }
  if (won) { state = 'won'; stateT = 0; SFX.win(); p.hidden = true; dust(p.x + p.w / 2, p.y + p.h / 2, 30, '#ffd25a'); return; }

  // locked doors: bump into one while holding a key
  if (keysHeld > 0) {
    let touch = false;
    tilesUnder({ x: p.x - 3, y: p.y - 3, w: p.w + 6, h: p.h + 6 }, c => { if (c === 'L') { touch = true; return false; } });
    if (touch) {
      keysHeld--; SFX.unlock();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (room.g[y][x] === 'L') { room.g[y][x] = '.'; dust(x * T + T / 2, y * T + T / 2, 4, '#c58a52'); }
    }
  }

  // room exits
  const cx = p.x + p.w / 2;
  if (cx > COLS * T && roomIdx + 1 < ROOMS.length) startFade(roomIdx + 1, 'left', p.y);
  else if (cx < 0 && roomIdx > 0) startFade(roomIdx - 1, 'right', p.y);
}

function updateCrates() {
  for (const c of room.crates) {
    c.vy = Math.min(c.vy + 0.8, 13);
    const fall = c.vy;
    if (move(c, 0, c.vy)) { c.onGround = c.vy > 0; c.vy = 0; } else c.onGround = false;
    if (fall > 3) for (const e of room.rats) if (e.alive && overlap(c, e)) { e.alive = false; e.dead = 0; SFX.stomp(); }
    if (c.y > ROWS * T + 40) c.lost = true;
  }
  if (room.crates.some(c => c.lost)) {
    room.crates = room.crates.filter(c => !c.lost);
    msg = { text: touchMode ? 'A crate fell away! Tap the reset button to try again.' : 'A crate fell away! Press R to reset this room.', t: 360 };
  }
}

function updateRats() {
  const p = player;
  for (const e of room.rats) {
    if (!e.alive) { e.dead++; continue; }
    e.vy = Math.min(e.vy + 0.6, 12);
    if (move(e, e.dir * 1.1, 0)) e.dir *= -1;
    const hy = move(e, 0, e.vy);
    e.onGround = !!hy && e.vy > 0; if (hy) e.vy = 0;
    if (e.onGround) {
      const ax = e.dir > 0 ? e.x + e.w + 1 : e.x - 5;
      if (!hitAt({ w: 4, h: 4 }, ax, e.y + e.h + 1)) e.dir *= -1;
    }
    if (e.y > ROWS * T + 40) { e.alive = false; e.dead = 99; continue; }
    if (state === 'play' && overlap(p, e)) {
      if (p.vy > 0 && p.y + p.h - p.vy <= e.y + e.h * 0.6) {
        e.alive = false; e.dead = 0; SFX.stomp();
        p.vy = held(...JUMP) ? -11 : -7; p.sx = 1.3; p.sy = 0.75;
        dust(e.x + e.w / 2, e.y + e.h, 8, '#a29da8');
      } else killPlayer();
    }
  }
  room.rats = room.rats.filter(e => e.alive || e.dead < 60);
}

/* ---- Chapter 2/3 hazards: springs, crumbling blocks, fire vents ---- */
function ventOn(c, tx) {
  if (c === 'J') return true;
  if (c === 'v') return room.on;
  if (c === 'V') return !room.on;
  return (room.t + tx * 25) % 150 < 60;
}
const ventWarn = (c, tx) => c === 'j' && (room.t + tx * 25) % 150 >= 125;
function flameRect(tx, ty) {
  let h = 0;
  for (let k = 1; k <= 3; k++) {
    const r = { x: tx * T + 6, y: (ty - k) * T, w: T - 12, h: T };
    if (solidTile(cell(tx, ty - k)) || room.crates.some(c => overlap(c, r))) break;
    h = k * T;
  }
  return { x: tx * T + 6, y: ty * T - h, w: T - 12, h };
}
function updateHazards() {
  room.t++;
  const p = player;
  for (const [tx, ty] of room.vents) {
    const c = room.g[ty][tx];
    if (!ventOn(c, tx)) continue;
    const f = flameRect(tx, ty);
    if (!f.h) continue;
    if (state === 'play' && overlap({ x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 }, f)) killPlayer();
    for (const e of room.rats) if (e.alive && overlap(e, f)) { e.alive = false; e.dead = 0; }
  }
  for (const [tx, ty] of room.springs) {
    const r = { x: tx * T + 4, y: ty * T + T - 12, w: T - 8, h: 12 };
    if (room.crates.some(c => overlap(c, { x: tx * T, y: ty * T, w: T, h: T }))) continue; // jammed
    if (state === 'play' && p.vy >= 0 && overlap(p, r)) {
      p.vy = -15; p.bounce = true; p.onGround = false; p.coyote = 0; p.jumpBuf = 0;
      p.sx = 0.7; p.sy = 1.4; SFX.spring(); springAnim[tx + ',' + ty] = frame;
    }
    for (const e of room.rats) if (e.alive && e.vy >= 0 && overlap(e, r)) { e.vy = -9; springAnim[tx + ',' + ty] = frame; }
  }
  for (const o of [p, ...room.crates]) {
    if (!o.onGround) continue;
    const ty = Math.floor((o.y + o.h + 2) / T);
    for (let tx = Math.floor(o.x / T); tx <= Math.floor((o.x + o.w - 0.001) / T); tx++) {
      if (cell(tx, ty) === 'x' && !room.crumbles[tx + ',' + ty]) room.crumbles[tx + ',' + ty] = { t: 0 };
    }
  }
  for (const k in room.crumbles) {
    const cr = room.crumbles[k], [tx, ty] = k.split(',').map(Number);
    cr.t++;
    if (cr.t === 30) { room.g[ty][tx] = 'X'; SFX.crumble(); dust(tx * T + T / 2, ty * T + T / 2, 8, '#b99a78'); }
    if (cr.t >= 210) {
      const r = { x: tx * T, y: ty * T, w: T, h: T };
      // room state is JSON-cloned on room entry, so crumbles stays a plain keyed object
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      if (![p, ...room.crates, ...room.rats].some(o => overlap(o, r))) { room.g[ty][tx] = 'x'; delete room.crumbles[k]; }
    }
  }
}

function updateFx() {
  for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.life--; }
  parts = parts.filter(q => q.life > 0);
  for (const f of floats) f.t++;
  floats = floats.filter(f => f.t < 60);
  if (msg && --msg.t <= 0) msg = null;
}

function update() {
  frame++;
  if (state === 'title' || state === 'clear') { stateT++; return; }
  if (state === 'intro') { if (++stateT > 330) beginChapterPlay(); return; }
  if (state === 'pause') return;
  stateT++;
  if (state === 'fade') {
    if (stateT === 15 && pending) { goRoom(pending.i, pending.side, pending.y); pending = null; SFX.door(); }
    if (stateT >= 30) state = 'play';
    return;
  }
  if (nameT > 0) nameT--;
  if (hintT > 0) hintT--;
  if (state === 'play') {
    timer++;
    updateSwitches();
    updatePlayer();
    updateCrates();
    updateRats();
    if (state === 'play') updateHazards();
  } else if (state === 'dying') {
    player.vy += 0.5; player.y += player.vy;
    if (stateT > 60) { deaths++; restoreEntry(false); state = 'fade'; stateT = 15; }
  } else if (state === 'won') {
    if (stateT > 100) chapterComplete();
  }
  updateFx();
}

/* ---------------- Drawing ---------------- */
function rrect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

function drawHills(off, base, amp, col, freq) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, VH);
  for (let x = 0; x <= VW + 16; x += 16) {
    const wx = x + off;
    ctx.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(wx * freq)) * (0.7 + 0.3 * Math.sin(wx * freq * 2.7 + 1.3)));
  }
  ctx.lineTo(VW, VH); ctx.fill();
}
function drawBG() {
  const d = SKIES[ROOMS[roomIdx].pal];
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, d.sky[0]); g.addColorStop(1, d.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = ROOMS[roomIdx].pal >= 2 ? '#ffe2a8' : '#fff3b0';
  ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(780, 110, 46, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = ROOMS[roomIdx].pal >= 2 ? 'rgba(255,210,200,0.25)' : 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 290 + frame * 0.15 + roomIdx * 97) % (VW + 300)) - 150, y = 60 + (i * 53) % 140;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.arc(x + 26, y - 10, 28, 0, 7); ctx.arc(x + 56, y, 22, 0, 7); ctx.fill();
  }
  drawHills(roomIdx * 400, 400, 140, d.hills[0], 0.006);
  drawHills(roomIdx * 650 + 300, 470, 110, d.hills[1], 0.009);
}

function drawTile(c, tx, ty) {
  const x = tx * T - cam, y = ty * T;
  switch (c) {
    case '#': {
      const th = THEMES[chap];
      ctx.fillStyle = th.base; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = th.speck;
      for (let i = 0; i < 3; i++) ctx.fillRect(x + hash(tx, ty * 7 + i) * 30, y + hash(ty, tx * 3 + i) * 30, 4, 3);
      if (ty > 0 && room.g[ty - 1][tx] !== '#') {
        ctx.fillStyle = th.top; ctx.fillRect(x, y, T, 10);
        ctx.fillStyle = th.lip;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 6 + i * 12, y + 10, 6, 0, Math.PI); ctx.fill(); }
        ctx.fillStyle = th.shine; ctx.fillRect(x, y, T, 3);
      }
      break;
    }
    case 's': { // spring
      const sq = springAnim[tx + ',' + ty] !== undefined && frame - springAnim[tx + ',' + ty] < 8 ? -6 : 0;
      ctx.fillStyle = '#4a4552'; ctx.fillRect(x + 6, y + T - 4, T - 12, 4);
      ctx.strokeStyle = '#a9afbd'; ctx.lineWidth = 2.5; ctx.beginPath();
      const top = y + T - 16 + sq;
      for (let i = 0; i <= 4; i++) ctx.lineTo(x + (i % 2 ? T - 10 : 10), y + T - 4 - (i / 4) * (y + T - 4 - top));
      ctx.stroke();
      ctx.fillStyle = '#ff7fb0'; rrect(x + 3, top - 5, T - 6, 7, 3); ctx.fill();
      ctx.fillStyle = '#ffd1e4'; ctx.fillRect(x + 7, top - 4, T - 14, 2);
      break;
    }
    case 'x': { // crumbling block
      const cr = room.crumbles[tx + ',' + ty];
      const sh = cr ? Math.sin(frame * 1.7 + tx) * Math.min(3, cr.t / 8) : 0;
      ctx.fillStyle = '#b99a78'; ctx.fillRect(x + sh, y, T, T);
      ctx.fillStyle = '#d6bb98'; ctx.fillRect(x + sh, y, T, 5);
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 1.8; ctx.beginPath();
      ctx.moveTo(x + sh + 8, y + 5); ctx.lineTo(x + sh + 15, y + 17); ctx.lineTo(x + sh + 11, y + 28);
      ctx.moveTo(x + sh + 15, y + 17); ctx.lineTo(x + sh + 27, y + 21); ctx.lineTo(x + sh + 30, y + 33);
      ctx.stroke();
      break;
    }
    case 'X': {
      ctx.globalAlpha = 0.25; ctx.strokeStyle = '#b99a78'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.strokeRect(x + 2, y + 2, T - 4, T - 4); ctx.setLineDash([]); ctx.globalAlpha = 1;
      break;
    }
    case 'j': case 'J': case 'v': case 'V': { // fire vent
      ctx.fillStyle = '#34343e'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = { j: '#8a8f9c', J: '#e04848', v: '#ff9f1c', V: '#2ec4b6' }[c];
      ctx.fillRect(x, y, T, 5);
      ctx.fillStyle = '#16161c';
      for (let i = 0; i < 3; i++) ctx.fillRect(x + 7 + i * 8, y + 8, 5, 12);
      const hot = ventOn(c, tx);
      ctx.fillStyle = hot ? 'rgba(255,120,40,0.55)' : 'rgba(255,120,40,0.12)';
      ctx.fillRect(x + 4, y + 24, T - 8, 6);
      break;
    }
    case '=': {
      ctx.fillStyle = '#5a1f8c'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = '#eeb55c';
      ctx.fillRect(x + 4, y, 8, T); ctx.fillRect(x + 22, y, 8, T);
      ctx.fillRect(x, y + 4, T, 8); ctx.fillRect(x, y + 22, T, 8);
      ctx.strokeStyle = '#8a4a1c'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
      break;
    }
    case '^': {
      ctx.fillStyle = '#cfd6de'; ctx.strokeStyle = '#7c8794'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 12, y + T); ctx.lineTo(x + i * 12 + 6, y + 12); ctx.lineTo(x + i * 12 + 12, y + T); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'o': drawBerry(x + T / 2, y + T / 2 + Math.sin(frame * 0.08 + tx * 0.7) * 3, 1); break;
    case 'A': { // iron gate
      if (room.gateOpen) {
        ctx.globalAlpha = 0.25; ctx.strokeStyle = '#3a3d4a'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.strokeRect(x + 3, y + 1, T - 6, T - 2); ctx.setLineDash([]); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(40,40,55,0.35)'; ctx.fillRect(x + 3, y, T - 6, T);
        ctx.fillStyle = '#5c6070';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 5 + i * 8, y, 4, T);
        ctx.fillStyle = '#7d8294'; ctx.fillRect(x + 2, y + 14, T - 4, 5);
        ctx.fillStyle = '#e04848'; ctx.beginPath(); ctx.arc(x + T / 2, y + 16.5, 3, 0, 7); ctx.fill();
      }
      break;
    }
    case 'a': { // pressure plate
      ctx.fillStyle = '#4a4552'; ctx.fillRect(x + 2, y + T - 4, T - 4, 4);
      if (room.gateOpen) { ctx.fillStyle = '#5ee07a'; rrect(x + 5, y + T - 7, T - 10, 4, 2); ctx.fill(); }
      else { ctx.fillStyle = '#e04848'; rrect(x + 5, y + T - 11, T - 10, 8, 3); ctx.fill(); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(x + 8, y + T - 10, T - 16, 2); }
      break;
    }
    case 'B': case 'b': {
      const solidNow = (c === 'B') === room.on;
      const col = c === 'B' ? '#ff9f1c' : '#2ec4b6';
      if (solidNow) {
        ctx.fillStyle = col; rrect(x + 1, y + 1, T - 2, T - 2, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x + 6, y + 6, T - 12, 4);
      } else {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        rrect(x + 3, y + 3, T - 6, T - 6, 5); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      break;
    }
    case 'l': { // lever
      ctx.fillStyle = '#5b4636'; rrect(x + 8, y + T - 10, T - 16, 10, 3); ctx.fill();
      const a = room.on ? 0.6 : -0.6;
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + T / 2, y + T - 8); ctx.lineTo(x + T / 2 + Math.sin(a) * 18, y + T - 8 - Math.cos(a) * 18); ctx.stroke();
      ctx.fillStyle = room.on ? '#ff9f1c' : '#2ec4b6';
      ctx.beginPath(); ctx.arc(x + T / 2 + Math.sin(a) * 18, y + T - 8 - Math.cos(a) * 18, 5, 0, 7); ctx.fill();
      break;
    }
    case 'k': drawKey(x + T / 2, y + T / 2 + Math.sin(frame * 0.08) * 3, 1); break;
    case 'L': { // locked door
      ctx.fillStyle = '#8a5530'; ctx.fillRect(x + 2, y, T - 4, T);
      ctx.fillStyle = '#6e4224'; ctx.fillRect(x + 12, y, 2, T); ctx.fillRect(x + 23, y, 2, T);
      ctx.fillStyle = '#c9a03a'; ctx.fillRect(x + 2, y + 4, T - 4, 3); ctx.fillRect(x + 2, y + T - 7, T - 4, 3);
      if (room.g[ty + 1] && room.g[ty + 1][tx] !== 'L') {
        ctx.fillStyle = '#ffd25a'; rrect(x + 10, y + 8, 16, 18, 4); ctx.fill();
        ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(x + 18, y + 14, 3, 0, 7); ctx.fill(); ctx.fillRect(x + 16.5, y + 15, 3, 7);
      }
      break;
    }
    case 'F': { // bakery door
      const glow = 0.5 + Math.sin(frame * 0.08) * 0.2;
      ctx.fillStyle = `rgba(255,210,90,${glow})`; ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * 0.75, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3d6'; rrect(x - 8, y - 24, T + 16, 18, 5); ctx.fill();
      ctx.fillStyle = '#b5303c'; ctx.font = `14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(CHAPTERS[chap].sign, x + T / 2, y - 14);
      ctx.fillStyle = '#7a4122'; ctx.beginPath(); ctx.moveTo(x + 4, y + T); ctx.lineTo(x + 4, y + 12); ctx.arc(x + T / 2, y + 12, T / 2 - 4, Math.PI, 0); ctx.lineTo(x + T - 4, y + T); ctx.fill();
      ctx.fillStyle = '#ffd25a'; ctx.beginPath(); ctx.arc(x + T - 10, y + T / 2 + 6, 2.5, 0, 7); ctx.fill();
      break;
    }
  }
}
function drawBerry(x, y, s) {
  ctx.fillStyle = '#4caf50';
  ctx.beginPath(); ctx.ellipse(x + 5 * s, y - 9 * s, 5 * s, 2.5 * s, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b3a9e'; ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#4359d1'; ctx.beginPath(); ctx.arc(x - 1 * s, y - 1 * s, 7.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(200,215,255,0.75)'; ctx.beginPath(); ctx.arc(x - 3.5 * s, y - 3.5 * s, 2.6 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#1a2160'; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 1.3 : 3.2) * s;
    ctx.lineTo(x + 1 * s + Math.cos(a) * r, y - 6 * s + Math.sin(a) * r);
  }
  ctx.fill();
}
function drawKey(x, y, s) {
  ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#a87a12'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x - 7 * s, y, 6 * s, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a87a12'; ctx.beginPath(); ctx.arc(x - 7 * s, y, 2.2 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd25a';
  ctx.fillRect(x - 2 * s, y - 2 * s, 14 * s, 4 * s); ctx.fillRect(x + 8 * s, y, 3 * s, 6 * s); ctx.fillRect(x + 3 * s, y, 3 * s, 5 * s);
}
function drawCrate(c) {
  const x = c.x - cam, y = c.y;
  ctx.fillStyle = '#b07a3c'; ctx.fillRect(x, y, c.w, c.h);
  ctx.strokeStyle = '#6e4620'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, c.w - 3, c.h - 3);
  ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + c.w - 4, y + c.h - 4); ctx.moveTo(x + c.w - 4, y + 4); ctx.lineTo(x + 4, y + c.h - 4); ctx.stroke();
  ctx.fillStyle = 'rgba(255,230,180,0.25)'; ctx.fillRect(x + 3, y + 3, c.w - 6, 3);
}

function drawRoom() {
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const c = room.g[ty][tx]; if (c !== '.') drawTile(c, tx, ty); }
  // flames + warning sparks
  for (const [tx, ty] of room.vents) {
    const c = room.g[ty][tx];
    if (ventOn(c, tx)) {
      const f = flameRect(tx, ty);
      if (!f.h) continue;
      const fx = f.x - cam, w = f.w;
      const g = ctx.createLinearGradient(0, f.y + f.h, 0, f.y);
      g.addColorStop(0, '#fff6b0'); g.addColorStop(0.35, '#ffb02e'); g.addColorStop(0.8, '#ff4a1c'); g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 3, f.y + f.h);
      for (let yy = f.h; yy >= 0; yy -= 6) {
        const wob = Math.sin(frame * 0.6 + yy * 0.25 + tx) * 4 * (1 - yy / (f.h + 1));
        ctx.lineTo(fx - 3 + wob + (1 - yy / f.h) * 6, f.y + yy);
      }
      for (let yy = 0; yy <= f.h; yy += 6) {
        const wob = Math.sin(frame * 0.6 + yy * 0.25 + tx + 2) * 4 * (1 - yy / (f.h + 1));
        ctx.lineTo(fx + w + 3 + wob - (1 - yy / f.h) * 6, f.y + yy);
      }
      ctx.fill();
    } else if (ventWarn(c, tx)) {
      ctx.fillStyle = '#ffb02e';
      for (let i = 0; i < 3; i++) {
        const sx = tx * T - cam + 8 + hash(tx, i + (frame >> 2)) * (T - 16), sy = ty * T - 4 - hash(i, frame >> 2) * 14;
        ctx.beginPath(); ctx.arc(sx, sy, 2, 0, 7); ctx.fill();
      }
    }
  }
  for (const c of room.crates) drawCrate(c);
  for (const e of room.rats) drawEnemy(e);
  if (player && !player.hidden) drawPlayer(player);
  // lever prompt
  if (state === 'play') tilesUnder(player, (c, tx, ty) => {
    if (c === 'l') {
      const x = tx * T + T / 2 - cam, y = ty * T - 22 + Math.sin(frame * 0.15) * 2;
      ctx.fillStyle = '#fff'; rrect(x - 11, y - 11, 22, 22, 6); ctx.fill();
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.moveTo(x - 5, y - 3); ctx.lineTo(x + 5, y - 3); ctx.lineTo(x, y + 5); ctx.fill();
      return false;
    }
  });
  for (const q of parts) { ctx.globalAlpha = Math.min(1, q.life / 15); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x - cam, q.y, q.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (const f of floats) { ctx.globalAlpha = 1 - f.t / 60; txt(f.text, f.x - cam, f.y - f.t * 0.8, 16, 'center', f.col); }
  ctx.globalAlpha = 1;
  // side gutters (dark, so open edges read as doorways)
  ctx.fillStyle = '#1b1020'; ctx.fillRect(0, 0, OX, VH); ctx.fillRect(VW - OX, 0, OX, VH);
}

function drawEnemy(e) {
  const x = e.x + e.w / 2 - cam, by = e.y + e.h;
  ctx.save(); ctx.translate(x, by);
  ctx.scale(e.dir, 1);
  ctx.lineCap = 'round';
  if (!e.alive) {
    ctx.strokeStyle = '#e59aa6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, -3); ctx.quadraticCurveTo(-24, -2, -28, -6); ctx.stroke();
    ctx.fillStyle = '#7d7884'; ctx.beginPath(); ctx.ellipse(0, -4, 17, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.font = `bold 9px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('x', 9, -3);
    ctx.restore(); return;
  }
  const step = Math.sin(frame * 0.35 + e.x) * 3, wag = Math.sin(frame * 0.15 + e.x) * 4;
  ctx.strokeStyle = '#e59aa6'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-13, -9); ctx.bezierCurveTo(-24, -6, -26, -18 + wag, -32, -16 + wag); ctx.stroke();
  ctx.fillStyle = '#e59aa6';
  ctx.beginPath(); ctx.ellipse(-7 + step, -2, 4, 2.5, 0, 0, 7); ctx.ellipse(6 - step, -2, 4, 2.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7d7884'; ctx.beginPath(); ctx.ellipse(-2, -11, 15, 9.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#a7a1ad'; ctx.beginPath(); ctx.ellipse(0, -6, 10, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7d7884';
  ctx.beginPath(); ctx.ellipse(10, -14, 8, 7.5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -19); ctx.lineTo(23, -12); ctx.lineTo(13, -8); ctx.fill();
  ctx.fillStyle = '#ff7f95'; ctx.beginPath(); ctx.arc(23, -12, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#fffbe8'; ctx.fillRect(18, -9.5, 2, 3); ctx.fillRect(20.3, -10, 2, 3);
  ctx.fillStyle = '#7d7884'; ctx.beginPath(); ctx.arc(7, -22, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#e59aa6'; ctx.beginPath(); ctx.arc(7, -22, 3.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(13, -16, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff4a4a'; ctx.fillRect(13.3, -16.8, 1, 1);
  ctx.strokeStyle = '#3a3640'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(10, -20.5); ctx.lineTo(16, -18); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,40,40,0.7)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(27, -15); ctx.moveTo(20, -11); ctx.lineTo(28, -11); ctx.moveTo(20, -10); ctx.lineTo(27, -7); ctx.stroke();
  ctx.restore();
}

function drawPlayer(p) {
  const cx = p.x + p.w / 2 - cam, by = p.y + p.h, dead = state === 'dying';
  ctx.save(); ctx.translate(cx, by); ctx.scale(p.sx, p.sy);
  const moving = p.onGround && Math.abs(p.vx) > 0.3;
  const run = moving ? Math.sin(p.anim) * 4 : 0;
  const air = !p.onGround && !dead;
  const f = p.face;
  ctx.strokeStyle = '#231520'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -14); ctx.lineTo(-6 + run, -5); ctx.moveTo(5, -14); ctx.lineTo(6 - run, -5); ctx.stroke();
  for (const sx of [-6 + run, 6 - run]) {
    ctx.fillStyle = '#7a4122'; rrect(sx - 5 + f * 1.5, -6, 10, 6, 2); ctx.fill();
    ctx.fillStyle = '#a8653c'; ctx.fillRect(sx - 2 + f * 2.5, -5, 3, 2);
  }
  // arms: pushing = both forward, airborne = raised, running = swinging
  let h1, h2, hx1 = -21, hx2 = 21;
  if (p.pushing) { h1 = h2 = -18; hx1 = f * 18; hx2 = f * 22; }
  else if (air) { h1 = h2 = -34; }
  else { h1 = -15 - (moving ? Math.sin(p.anim) * 3 : 0); h2 = -15 + (moving ? Math.sin(p.anim) * 3 : 0); }
  ctx.strokeStyle = '#231520';
  ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(hx1, h1); ctx.moveTo(14, -20); ctx.lineTo(hx2, h2); ctx.stroke();
  for (const [hx, hy] of [[hx1, h1], [hx2, h2]]) {
    ctx.fillStyle = '#f6f1f6'; rrect(hx - 4, hy - 4, 8, 8, 2); ctx.fill();
    ctx.strokeStyle = '#b9aebd'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = '#e39a35'; ctx.strokeStyle = '#b8711f'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-17, -25); ctx.lineTo(17, -25); ctx.lineTo(12, -12); ctx.lineTo(-12, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); for (let i = -10; i <= 10; i += 5) { ctx.moveTo(i * 1.4, -24); ctx.lineTo(i, -13); } ctx.stroke();
  ctx.fillStyle = '#f2ac40';
  ctx.beginPath(); ctx.ellipse(0, -29, 19, 12, 0, 0, 7); ctx.fill();
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 7) { ctx.beginPath(); ctx.arc(Math.cos(a) * 18, -29 + Math.sin(a) * 11, 4, 0, 7); ctx.fill(); }
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -30, 14, 8.5, 0, 0, 7);
  ctx.fillStyle = '#5a1f8c'; ctx.fill(); ctx.clip();
  ctx.fillStyle = '#7a35b0'; ctx.fillRect(-14, -38, 28, 3);
  ctx.strokeStyle = '#f7b649'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  for (let i = -24; i <= 24; i += 8) { ctx.moveTo(i, -40); ctx.lineTo(i + 12, -20); ctx.moveTo(i, -40); ctx.lineTo(i - 12, -20); }
  ctx.stroke();
  ctx.restore();
  const fx = f * 3;
  if (dead) {
    ctx.strokeStyle = '#1a0d12'; ctx.lineWidth = 2; ctx.beginPath();
    for (const ex of [-5 + fx, 5 + fx]) { ctx.moveTo(ex - 2.5, -32); ctx.lineTo(ex + 2.5, -26); ctx.moveTo(ex + 2.5, -32); ctx.lineTo(ex - 2.5, -26); }
    ctx.stroke();
  } else {
    for (const ex of [-5 + fx, 5 + fx]) {
      ctx.fillStyle = '#1a0d12'; rrect(ex - 2.5, -33, 5, 8, 2.5); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(ex - 1.2, -31.5, 1.6, 2.8);
    }
  }
  ctx.fillStyle = '#2a0c14';
  ctx.beginPath(); ctx.moveTo(fx - 4, -23); ctx.lineTo(fx + 4, -23); ctx.quadraticCurveTo(fx + 4, -16, fx, -16); ctx.quadraticCurveTo(fx - 4, -16, fx - 4, -23); ctx.fill();
  ctx.fillStyle = '#e8686a'; ctx.beginPath(); ctx.ellipse(fx, -18, 2.6, 1.8, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function txt(s, x, y, size, align = 'left', col = '#fff') {
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(40,15,20,0.8)'; ctx.fillText(s, x + size * 0.08, y + size * 0.1);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

function drawHUD() {
  ctx.fillStyle = 'rgba(30,10,20,0.55)'; rrect(OX + 6, 5, VW - OX * 2 - 12, 27, 8); ctx.fill();
  txt(`Ch${chap + 1} · ${roomIdx + 1}/${ROOMS.length}  ${ROOMS[roomIdx].name}`, OX + 18, 19, 15, 'left', '#ffe7a8');
  drawBerry(VW / 2 - 40, 21, 0.75); txt(`${collected.size}/${TOTAL_BERRIES}`, VW / 2 - 26, 19, 15);
  if (keysHeld > 0) { drawKey(VW / 2 + 60, 19, 0.8); txt('x' + keysHeld, VW / 2 + 74, 19, 15, 'left', '#ffd25a'); }
  txt(`Deaths ${deaths}`, VW - OX - 120, 19, 15, 'right', '#ffb3b3');
  txt(fmtTime(timer), VW - OX - 18, 19, 15, 'right', '#bff3ff');
  if (muted) txt('MUTED', VW - OX - 18, touchMode ? 96 : 44, 11, 'right', '#ddd');
}

function overlay(a) { ctx.fillStyle = `rgba(10,4,10,${a})`; ctx.fillRect(0, 0, VW, VH); }

function drawTitle() {
  overlay(0.35);
  const bob = Math.sin(frame * 0.05) * 6;
  txt('PIEKOUR', VW / 2, 105 + bob, 92, 'center', '#ffd25a');
  txt('a pie-powered puzzle platformer', VW / 2, 172, 20, 'center', '#fff3d6');
  txt('DEMO · 3 levels · the full game is coming soon', VW / 2, 202, 14, 'center', '#ffd25a');
  ctx.save(); ctx.translate(VW / 2 - 36 * 2, 285); ctx.scale(2, 2);
  drawPlayer({ x: cam + 12, y: -30, w: 24, h: 30, vx: 0, onGround: true, face: Math.sin(frame * 0.02) > 0 ? 1 : -1, anim: 0, sx: 1, sy: 1 + Math.sin(frame * 0.1) * 0.04 });
  ctx.restore();
  // chapter select cards
  const cw = 250, gap = 18, x0 = VW / 2 - (cw * 3 + gap * 2) / 2;
  CHAPTERS.forEach((ch, i) => {
    const x = x0 + i * (cw + gap), y = 300, sel = i === titleSel, open = i < unlocked;
    ctx.fillStyle = sel ? 'rgba(255,210,90,0.25)' : 'rgba(20,8,16,0.55)'; rrect(x, y, cw, 84, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd25a' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
    txt(ch.title, x + cw / 2, y + 20, 15, 'center', open ? '#ffe7a8' : '#8a8090');
    txt(open ? ch.name : 'Locked', x + cw / 2, y + 44, 18, 'center', open ? '#fff' : '#8a8090');
    const b = getBest(i);
    txt(open ? (b !== null ? 'Best ' + fmtTime(b) : 'Not cleared yet') : `Clear Chapter ${i} first`, x + cw / 2, y + 67, 12, 'center', open ? '#bff3ff' : '#8a8090');
  });
  if (touchMode) {
    if (Math.floor(frame / 30) % 2 === 0) txt('Tap a chapter to play', VW / 2, 412, 18, 'center');
    txt('Push the joystick to move (all the way to run), tap the big button to jump.', VW / 2, 450, 14, 'center', '#ffe7c4');
    txt('Turn your phone sideways. The corner button switches fullscreen.', VW / 2, 472, 14, 'center', '#ffe7c4');
    return;
  }
  if (Math.floor(frame / 30) % 2 === 0) txt('← → choose a chapter, SPACE / ENTER to play', VW / 2, 412, 18, 'center');
  txt('Move: Arrows / A D    Jump: Space / W / Z    Run: Shift / X', VW / 2, 450, 14, 'center', '#ffe7c4');
  txt('Use lever: Down / S / E    Reset room: R    Pause: P (Q in pause = title)    Mute: M', VW / 2, 472, 14, 'center', '#ffe7c4');
}

function drawIntro() {
  const a = Math.min(1, stateT / 20, (330 - stateT) / 20 + 0.6);
  ctx.fillStyle = '#0c0509'; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = Math.max(0, a);
  const ch = CHAPTERS[chap];
  txt(ch.title.toUpperCase(), VW / 2, 190, 26, 'center', '#ffd25a');
  txt(ch.name, VW / 2, 245, 50, 'center', '#fff3d6');
  txt(ch.story, VW / 2, 310, 17, 'center', '#d8c8e0');
  ctx.save(); ctx.translate(VW / 2 - 36 * 1.4, 420); ctx.scale(1.4, 1.4);
  drawPlayer({ x: cam + 12, y: -30, w: 24, h: 30, vx: 2, onGround: true, face: 1, anim: frame * 0.25, sx: 1, sy: 1 });
  ctx.restore();
  if (stateT > 60 && Math.floor(frame / 30) % 2 === 0) txt(touchMode ? 'Tap to begin' : 'Press SPACE to begin', VW / 2, 470, 16, 'center', '#aaa');
  ctx.globalAlpha = 1;
}

function drawClear() {
  overlay(0.78);
  const last = chap === CHAPTERS.length - 1;
  if (last) {
    txt('THE END', VW / 2, 130, 30, 'center', '#ffd25a');
    txt('Pip made it home to the bakery!', VW / 2, 185, 40, 'center', '#fff3d6');
  } else {
    txt(`${CHAPTERS[chap].title.toUpperCase()} COMPLETE`, VW / 2, 150, 46, 'center', '#ffd25a');
    txt(CHAPTERS[chap].name, VW / 2, 200, 22, 'center', '#fff3d6');
  }
  const ci = clearInfo || { time: timer, isBest: false, best: null };
  txt(`Time ${fmtTime(ci.time)}     Deaths ${deaths}     Blueberries ${collected.size}/${TOTAL_BERRIES}`, VW / 2, 265, 20, 'center');
  txt(ci.isBest ? 'New best time!' : 'Best ' + fmtTime(ci.best), VW / 2, 300, 16, 'center', ci.isBest ? '#9effa8' : '#bff3ff');
  if (stateT > 40 && Math.floor(frame / 30) % 2 === 0)
    txt(touchMode ? (last ? 'Tap to return to the title' : `Tap to start ${CHAPTERS[chap + 1].title}`) : (last ? 'Press ENTER to return to the title' : `Press ENTER to start ${CHAPTERS[chap + 1].title}`), VW / 2, 380, 20, 'center');
}

function render() {
  renderScene();
  drawControls();
}

function renderScene() {
  drawBG();
  drawRoom();
  if (state === 'title') { drawTitle(); return; }
  if (state === 'intro') { drawIntro(); return; }
  drawHUD();
  if (state === 'clear') { drawClear(); return; }
  if (nameT > 0) {
    ctx.globalAlpha = Math.min(1, nameT / 30, (180 - nameT) / 15 + 0.01);
    txt(ROOMS[roomIdx].name, VW / 2, 92, 40, 'center', '#fff3d6');
    ctx.globalAlpha = 1;
  }
  if (hintT > 0) {
    ctx.globalAlpha = Math.min(1, hintT / 60);
    // on a touch screen the bottom edge belongs to the buttons, so hints sit higher
    const hy = touchMode ? 132 : VH - 29;
    ctx.fillStyle = 'rgba(20,8,16,0.6)'; rrect(VW / 2 - 330, hy - 15, 660, 30, 10); ctx.fill();
    txt((touchMode && ROOMS[roomIdx].touchHint) || ROOMS[roomIdx].hint, VW / 2, hy, 15, 'center', '#fff');
    ctx.globalAlpha = 1;
  }
  if (msg) {
    ctx.globalAlpha = Math.min(1, msg.t / 30);
    const my = touchMode ? 170 : VH - 67;
    ctx.fillStyle = 'rgba(80,10,20,0.75)'; rrect(VW / 2 - 300, my - 15, 600, 30, 10); ctx.fill();
    txt(msg.text, VW / 2, my, 15, 'center', '#ffd0d0');
    ctx.globalAlpha = 1;
  }
  if (state === 'fade') overlay(stateT < 15 ? stateT / 15 : (30 - stateT) / 15);
  if (state === 'dying' && stateT > 40) overlay((stateT - 40) / 20);
  if (state === 'pause') {
    overlay(0.55); txt('PAUSED', VW / 2, VH / 2, 56, 'center');
    txt(touchMode ? 'Tap to resume' : 'P to resume    Q to quit to title', VW / 2, VH / 2 + 50, 18, 'center');
    const q = PAUSE_TITLE_BUTTON;
    ctx.fillStyle = 'rgba(255,210,90,0.2)'; rrect(q.x, q.y, q.w, q.h, 10); ctx.fill();
    ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 2; ctx.stroke();
    txt('Title screen', VW / 2, q.y + q.h / 2, 18, 'center', '#ffe7a8');
  }
  if (state === 'won') {
    overlay(Math.min(0.6, stateT / 100));
    txt(chap === CHAPTERS.length - 1 ? 'The pie made it home!' : 'Chapter complete!', VW / 2, VH / 2, 40, 'center', '#ffd25a');
  }
}

function drawJoystick() {
  const { x, y, r } = JOYSTICK, active = joy.id !== null;
  ctx.globalAlpha = active ? 0.55 : 0.4;
  ctx.fillStyle = '#1b1020'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.8; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.5; ctx.stroke();
  // faint run ring and side arrows
  ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x, y, r * JOY_RUN, 0, 7); ctx.stroke();
  ctx.globalAlpha = 0.7; ctx.fillStyle = '#fff3d6';
  for (const sx of [-1, 1]) {
    const ax = x + sx * (r - 12);
    ctx.beginPath(); ctx.moveTo(ax + sx * 7, y); ctx.lineTo(ax - sx * 4, y - 9); ctx.lineTo(ax - sx * 4, y + 9); ctx.fill();
  }
  ctx.globalAlpha = active ? 1 : 0.85;
  ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x + joy.dx, y + joy.dy, 30, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b8711f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawControls() {
  if (inPlay()) drawJoystick();
  for (const b of TOUCH_BUTTONS) {
    if (!b.visible()) continue;
    const down = b.key && keys[b.key];
    ctx.globalAlpha = down ? 0.75 : 0.45;
    ctx.fillStyle = '#1b1020'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.globalAlpha = down ? 1 : 0.8;
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const { x, y } = b, u = b.r * 0.42;
    ctx.beginPath();
    if (b.id === 'jump') { ctx.moveTo(x - u, y + u * 0.7); ctx.lineTo(x, y - u); ctx.lineTo(x + u, y + u * 0.7); ctx.fill(); }
    else if (b.id === 'use') { ctx.moveTo(x - u, y - u * 0.6); ctx.lineTo(x + u, y - u * 0.6); ctx.lineTo(x, y + u); ctx.fill(); }
    else if (b.id === 'pause') { ctx.fillRect(x - u * 0.8, y - u, u * 0.55, u * 2); ctx.fillRect(x + u * 0.25, y - u, u * 0.55, u * 2); }
    else if (b.id === 'reset') { ctx.arc(x, y, u, -0.4, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y - u - 4); ctx.lineTo(x + 6, y - u); ctx.lineTo(x, y - u + 4); ctx.fill(); }
    else if (b.id === 'fullscreen') {
      const k = u * 0.5, out = isFullscreen() ? -1 : 1;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = x + sx * u, cy = y + sy * u;
        ctx.moveTo(cx - sx * k * (out > 0 ? 1 : 0), cy - sy * k * (out > 0 ? 0 : 1));
        ctx.lineTo(cx, cy); ctx.lineTo(cx - sx * k * (out > 0 ? 0 : 1), cy - sy * k * (out > 0 ? 1 : 0));
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- Loop ---------------- */
roomStates = []; goRoom(0, 'start'); state = 'title';
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  render();
  syncFullscreenLayout(); // follows the phone when it is turned
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

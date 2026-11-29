import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gameSource, loadGame } from './harness.mjs';

const BAD_VALUES = ['abc', 'NaN', 'Infinity', '-Infinity', '', '   ', '1e400', '{}'];

describe('saved progress', () => {
  it('loadNum falls back to the default for stored values that are not finite numbers', () => {
    for (const bad of BAD_VALUES) {
      assert.equal(loadGame({ k: bad }).eval("loadNum('k', 7)"), 7, JSON.stringify(bad));
    }
  });

  it('loadNum still reads valid numbers', () => {
    const g = loadGame({ a: '2', b: '1234', c: '-1' });
    assert.equal(g.eval("loadNum('a', 1)"), 2);
    assert.equal(g.eval("loadNum('b', 1)"), 1234);
    assert.equal(g.eval("loadNum('c', 5)"), -1);
    assert.equal(g.eval("loadNum('missing', 5)"), 5);
  });

  it('a corrupt piekour-unlocked never locks chapter 1', () => {
    for (const bad of BAD_VALUES) {
      assert.equal(loadGame({ 'piekour-unlocked': bad }).eval('unlocked'), 1, JSON.stringify(bad));
    }
  });

  it('clamps piekour-unlocked to a whole chapter count', () => {
    assert.equal(loadGame({ 'piekour-unlocked': '2.7' }).eval('unlocked'), 2);
    assert.equal(loadGame({ 'piekour-unlocked': '99' }).eval('unlocked'), 3);
    assert.equal(loadGame({ 'piekour-unlocked': '-4' }).eval('unlocked'), 1);
  });

  it('reads a corrupt best time as "no best time" and can save a new one', () => {
    const g = loadGame({ 'piekour-ch1-best': 'abc' });
    assert.equal(g.eval('getBest(0)'), null);
    g.eval('chap = 0; timer = 600; chapterComplete();');
    assert.equal(g.store.get('piekour-ch1-best'), '600');
    assert.equal(g.eval('clearInfo.isBest'), true);
  });
});

describe('levels', () => {
  it('has 26x15 rooms and the map check logs no errors', () => {
    const g = loadGame();
    assert.deepEqual(g.errors, []);
    const rooms = g.eval('CHAPTERS.flatMap(c => c.rooms.map(r => r.map))');
    assert.ok(rooms.length > 0);
    for (const map of rooms) {
      assert.equal(map.length, 15);
      for (const row of map) assert.equal(row.length, 26);
    }
  });

  it('gives each chapter a start in room 1, an exit in its last room and berries', () => {
    const chapters = loadGame().eval('CHAPTERS.map(c => c.rooms.map(r => r.map.join("")))');
    for (const [i, rooms] of chapters.entries()) {
      assert.equal(rooms[0].split('P').length - 1, 1, `chapter ${i + 1} start`);
      assert.ok(rooms.at(-1).includes('F'), `chapter ${i + 1} exit`);
      assert.ok(rooms.join('').includes('o'), `chapter ${i + 1} berries`);
    }
  });
});

describe('embedding', () => {
  it('listens on its canvas only, never on the window', () => {
    const { listeners } = loadGame();
    assert.deepEqual(
      listeners.filter((l) => l.target === 'window'),
      [],
    );
    for (const type of ['keydown', 'keyup', 'blur', 'pointerdown', 'pointerup']) {
      assert.ok(
        listeners.some((l) => l.type === type),
        type,
      );
    }
  });

  it('has no dynamic-code, DOM-injection or network sinks (strict CSP, Trusted Types)', () => {
    for (const sink of [
      /\beval\s*\(/,
      /new Function/,
      /innerHTML|outerHTML|insertAdjacentHTML/,
      /document\.write/,
      /\bfetch\s*\(/,
      /XMLHttpRequest/,
      /WebSocket/,
      /EventSource/,
      /sendBeacon/,
      /import\s*\(/,
      /\bsetTimeout\s*\(\s*['"`]/,
    ]) {
      assert.doesNotMatch(gameSource, sink);
    }
  });
});

// Button centres in canvas coordinates; see TOUCH_BUTTONS in game.js.
const at = (g, id) => g.eval(`TOUCH_BUTTONS.find(b => b.id === '${id}')`);
const play = (g) => g.eval("startChapter(0); beginChapterPlay(); state = 'play'; stateT = 30;");

describe('touch controls', () => {
  it('shows the on-screen buttons only after a touch, not for a mouse', () => {
    const g = loadGame();
    play(g);
    g.pointer('pointerdown', 10, 10, 1, 'mouse');
    assert.equal(g.eval('touchMode'), false);
    g.pointer('pointerdown', 10, 10, 2, 'touch');
    assert.equal(g.eval('touchMode'), true);
  });

  // The joystick: a fixed base bottom left (JOYSTICK in game.js). Pushing the
  // knob sideways walks; pushing it far runs.
  const joy = (g) => g.eval('JOYSTICK');
  // JSON round trip: arrays from the vm context are from another realm.
  const keysNow = (g) =>
    JSON.parse(
      g.eval("JSON.stringify([!!keys['ArrowLeft'], !!keys['ArrowRight'], !!keys['ShiftLeft']])"),
    );

  it('replaces the arrow buttons with a joystick', () => {
    const g = loadGame();
    assert.equal(at(g, 'left'), undefined);
    assert.equal(at(g, 'right'), undefined);
    assert.ok(joy(g).r > 0);
  });

  it('walks while the knob is pushed sideways and stops when released', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', j.x + j.r * 0.5, j.y, 1);
    assert.deepEqual(keysNow(g), [false, true, false]);
    g.pointer('pointerup', j.x + j.r * 0.5, j.y, 1);
    assert.deepEqual(keysNow(g), [false, false, false]);
  });

  it('has a dead zone in the middle and ignores up and down', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', j.x + j.r * 0.1, j.y, 1);
    assert.deepEqual(keysNow(g), [false, false, false]);
    g.pointer('pointermove', j.x + j.r * 0.1, j.y - j.r, 1);
    assert.deepEqual(keysNow(g), [false, false, false]);
  });

  it('runs when pushed to the edge, and turns without lifting the finger', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', j.x + j.r * 0.5, j.y, 4);
    g.pointer('pointermove', j.x + j.r * 0.95, j.y, 4);
    assert.deepEqual(keysNow(g), [false, true, true]);
    g.pointer('pointermove', j.x - j.r * 0.5, j.y, 4);
    assert.deepEqual(keysNow(g), [true, false, false]);
    g.pointer('pointercancel', j.x - j.r * 0.5, j.y, 4);
    assert.deepEqual(keysNow(g), [false, false, false]);
  });

  it('keeps steering when the finger slides outside the base', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', j.x, j.y, 2);
    g.pointer('pointermove', j.x + j.r * 3, j.y + j.r, 2);
    assert.deepEqual(keysNow(g), [false, true, true]);
    assert.ok(g.eval('Math.hypot(joy.dx, joy.dy)') <= j.r + 0.001, 'knob stays on the base');
  });

  it('grabs the joystick from anywhere in the lower left corner', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', j.x - j.r * 1.2, j.y + 10, 1);
    assert.deepEqual(keysNow(g), [true, false, true]);
  });

  it('hides the joystick outside play and for mouse users', () => {
    const g = loadGame();
    const j = joy(g);
    g.pointer('pointerdown', j.x + j.r * 0.5, j.y, 1);
    assert.deepEqual(keysNow(g), [false, false, false]);
  });

  it('moves and jumps at the same time with two fingers', () => {
    const g = loadGame();
    play(g);
    const j = joy(g);
    const jump = at(g, 'jump');
    g.pointer('pointerdown', j.x + j.r * 0.5, j.y, 1);
    g.pointer('pointerdown', jump.x, jump.y, 2);
    assert.equal(g.eval("keys['ArrowRight']"), true);
    assert.equal(g.eval('player.jumpBuf'), 8);
  });

  it('pulls a lever and pauses from its buttons', () => {
    const g = loadGame();
    play(g);
    g.eval('player.x = 4 * T; player.y = 12 * T + T - 30; room.g[12][4] = "l";');
    const use = at(g, 'use');
    const on = g.eval('room.on');
    g.pointer('pointerdown', use.x, use.y, 1);
    assert.equal(g.eval('room.on'), !on);
    const pause = at(g, 'pause');
    g.pointer('pointerup', use.x, use.y, 1);
    g.pointer('pointerdown', pause.x, pause.y, 2);
    assert.equal(g.eval('state'), 'pause');
  });

  it('maps touches correctly when the canvas is scaled and letterboxed', () => {
    // A 1920x1200 fullscreen box: the 16:9 picture is 1920x1080, 60 px bars.
    const g = loadGame({}, { rect: { left: 0, top: 0, width: 1920, height: 1200 } });
    play(g);
    const j = joy(g);
    g.pointer('pointerdown', (j.x + j.r * 0.5) * 2, j.y * 2 + 60, 1);
    assert.equal(g.eval("keys['ArrowRight']"), true);
  });
});

describe('menus by tap', () => {
  it('starts an unlocked chapter by tapping its card, and ignores a locked one', () => {
    const g = loadGame({ 'piekour-unlocked': '1' });
    const card = (i) => g.eval(`chapterCard(${i})`);
    const locked = card(1);
    g.pointer('pointerdown', locked.x + 20, locked.y + 20, 1);
    assert.equal(g.eval('state'), 'title');
    const first = card(0);
    g.pointer('pointerdown', first.x + 20, first.y + 20, 2);
    assert.equal(g.eval('state'), 'intro');
  });

  it('continues from the chapter intro and resumes from pause with a tap', () => {
    const g = loadGame();
    g.eval('startChapter(0); stateT = 30;');
    g.pointer('pointerdown', 480, 270, 1);
    assert.notEqual(g.eval('state'), 'intro');
    g.eval("state = 'pause'");
    g.pointer('pointerdown', 480, 200, 2);
    assert.equal(g.eval('state'), 'play');
  });

  it('quits to the title from the pause screen title button', () => {
    const g = loadGame();
    play(g);
    g.eval("state = 'pause'");
    const quit = g.eval('PAUSE_TITLE_BUTTON');
    g.pointer('pointerdown', quit.x + 5, quit.y + 5, 1);
    assert.equal(g.eval('state'), 'title');
  });
});

describe('fullscreen', () => {
  it('goes fullscreen with the browser API from the F key and the on-screen button', () => {
    const g = loadGame();
    g.fire('keydown', { code: 'KeyF' });
    assert.deepEqual(g.calls, ['requestFullscreen']);
    const fs = at(g, 'fullscreen');
    g.pointer('pointerdown', fs.x, fs.y, 1, 'mouse');
    assert.deepEqual(g.calls, ['requestFullscreen', 'exitFullscreen']);
  });

  it('falls back to filling the window where element fullscreen is missing (iPhone)', () => {
    const g = loadGame({}, { fullscreenApi: false });
    g.fire('keydown', { code: 'KeyF' });
    assert.equal(g.classes.has('game-fullscreen'), true);
    g.fire('keydown', { code: 'Escape' });
    assert.equal(g.classes.has('game-fullscreen'), false);
  });

  it('wires every page button marked data-game-fullscreen', () => {
    const g = loadGame({}, { pageButtons: [1] });
    g.pageButtons[0].handlers.click();
    assert.deepEqual(g.calls, ['requestFullscreen']);
  });

  it('can be switched off by the host page (the desktop app fills its window)', () => {
    const g = loadGame({}, { dataset: { fullscreen: 'off' } });
    g.fire('keydown', { code: 'KeyF' });
    assert.deepEqual(g.calls, []);
    assert.equal(g.eval("TOUCH_BUTTONS.some(b => b.id === 'fullscreen' && b.visible())"), false);
  });
});

describe('fullscreen on a phone without the Fullscreen API (iPhone)', () => {
  const phone = (w, h) => loadGame({}, { fullscreenApi: false, viewport: { w, h } });

  it('fills the screen sideways when the phone is held upright, and locks page scrolling', () => {
    const g = phone(390, 844);
    g.fire('keydown', { code: 'KeyF' });
    assert.equal(g.classes.has('game-fullscreen'), true);
    assert.equal(g.classes.has('game-rotated'), true);
    assert.equal(g.htmlClasses.has('game-fullscreen-open'), true);
  });

  it('does not rotate when the phone is already sideways', () => {
    const g = phone(844, 390);
    g.fire('keydown', { code: 'KeyF' });
    assert.equal(g.classes.has('game-rotated'), false);
    assert.equal(g.htmlClasses.has('game-fullscreen-open'), true);
  });

  it('follows the phone when it is turned', () => {
    const g = phone(390, 844);
    g.fire('keydown', { code: 'KeyF' });
    g.eval('window.innerWidth = 844; window.innerHeight = 390; syncFullscreenLayout();');
    assert.equal(g.classes.has('game-rotated'), false);
  });

  it('restores the page when leaving fullscreen', () => {
    const g = phone(390, 844);
    g.fire('keydown', { code: 'KeyF' });
    g.fire('keyup', { code: 'KeyF' });
    g.fire('keydown', { code: 'KeyF' });
    assert.equal(g.classes.has('game-fullscreen'), false);
    assert.equal(g.classes.has('game-rotated'), false);
    assert.equal(g.htmlClasses.has('game-fullscreen-open'), false);
  });

  it('never rotates when the real Fullscreen API is used (Android locks landscape instead)', () => {
    const g = loadGame({}, { viewport: { w: 390, h: 844 } });
    g.fire('keydown', { code: 'KeyF' });
    assert.equal(g.classes.has('game-rotated'), false);
  });

  it('maps touches on the rotated game to the right place', () => {
    // The rotated canvas's bounding box is the whole upright screen.
    const rect = { left: 0, top: 0, width: 390, height: 844 };
    const g = loadGame({}, { fullscreenApi: false, viewport: { w: 390, h: 844 }, rect });
    g.eval("startChapter(0); beginChapterPlay(); state = 'play'; stateT = 30;");
    g.fire('keydown', { code: 'KeyF' });
    // Where a game point appears on screen after rotate(90deg) about the centre.
    const w = rect.height, h = rect.width, s = Math.min(w / 960, h / 540);
    const client = (px, py) => {
      const lx = (w - 960 * s) / 2 + px * s - w / 2;
      const ly = (h - 540 * s) / 2 + py * s - h / 2;
      return { x: rect.width / 2 - ly, y: rect.height / 2 + lx };
    };
    const j = g.eval('JOYSTICK');
    const c = client(j.x + j.r * 0.5, j.y);
    g.pointer('pointerdown', c.x, c.y, 1);
    assert.equal(g.eval("keys['ArrowRight']"), true);
    assert.equal(g.eval("!!keys['ArrowLeft']"), false);
  });
});

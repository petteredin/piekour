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

  it('holds a direction while the finger is on its button, and releases it', () => {
    const g = loadGame();
    play(g);
    const right = at(g, 'right');
    g.pointer('pointerdown', right.x, right.y, 7);
    assert.equal(g.eval("keys['ArrowRight']"), true);
    g.pointer('pointerup', right.x, right.y, 7);
    assert.equal(g.eval("keys['ArrowRight']"), false);
  });

  it('slides from one direction to the other without lifting the finger', () => {
    const g = loadGame();
    play(g);
    const left = at(g, 'left');
    const right = at(g, 'right');
    g.pointer('pointerdown', left.x, left.y, 3);
    g.pointer('pointermove', right.x, right.y, 3);
    assert.equal(g.eval("keys['ArrowLeft']"), false);
    assert.equal(g.eval("keys['ArrowRight']"), true);
    g.pointer('pointercancel', right.x, right.y, 3);
    assert.equal(g.eval("keys['ArrowRight']"), false);
  });

  it('runs after a double-tap on a direction', () => {
    const g = loadGame();
    play(g);
    const right = at(g, 'right');
    g.pointer('pointerdown', right.x, right.y, 1);
    assert.equal(g.eval("!!keys['ShiftLeft']"), false);
    g.pointer('pointerup', right.x, right.y, 1);
    g.pointer('pointerdown', right.x, right.y, 2);
    assert.equal(g.eval("keys['ShiftLeft']"), true);
    g.pointer('pointerup', right.x, right.y, 2);
    assert.equal(g.eval("keys['ShiftLeft']"), false);
  });

  it('moves and jumps at the same time with two fingers', () => {
    const g = loadGame();
    play(g);
    const right = at(g, 'right');
    const jump = at(g, 'jump');
    g.pointer('pointerdown', right.x, right.y, 1);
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
    const right = at(g, 'right');
    g.pointer('pointerdown', right.x * 2, right.y * 2 + 60, 1);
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

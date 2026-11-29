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
  it('takes keyboard input only while its canvas has focus', () => {
    const { listeners } = loadGame();
    assert.deepEqual(
      listeners.filter((l) => l.target === 'window'),
      [],
    );
    assert.deepEqual(listeners.map((l) => l.type).sort(), ['blur', 'keydown', 'keyup']);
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

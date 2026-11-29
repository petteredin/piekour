// Loads game/game.js into an isolated vm context with stubbed browser APIs, so
// the game logic can be tested in Node without a browser.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const root = fileURLToPath(new URL('..', import.meta.url));
export const gameSource = readFileSync(new URL('../game/game.js', import.meta.url), 'utf8');

function noopCtx() {
  const fn = () => proxy;
  const proxy = new Proxy(fn, {
    get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : proxy),
    apply: () => proxy,
    set: () => true,
  });
  return proxy;
}

/**
 * Options: `storage` (local storage contents), `fullscreenApi` (whether the
 * browser supports element fullscreen; iPhone Safari does not), `rect` (the
 * canvas's on-screen box), `pageButtons` (elements with data-game-fullscreen),
 * `dataset` (the canvas's data attributes).
 */
export function loadGame(storage = {}, opts = {}) {
  const store = new Map(Object.entries(storage));
  const errors = [];
  const listeners = [];
  const handlers = {};
  const classes = new Set();
  const htmlClasses = new Set();
  const classList = (set) => ({
    add: (c) => set.add(c),
    remove: (c) => set.delete(c),
    contains: (c) => set.has(c),
    toggle: (c, on) => ((on ?? !set.has(c)) ? set.add(c) : set.delete(c)),
  });
  const calls = [];
  const rect = opts.rect ?? { left: 0, top: 0, width: 960, height: 540 };
  const doc = {
    fullscreenElement: null,
    fullscreenEnabled: opts.fullscreenApi ?? true,
    exitFullscreen: () => {
      calls.push('exitFullscreen');
      doc.fullscreenElement = null;
      return Promise.resolve();
    },
  };
  const canvas = {
    getContext: () => noopCtx(),
    addEventListener: (type, fn) => {
      listeners.push({ target: 'canvas', type });
      (handlers[type] ??= []).push(fn);
    },
    focus() {},
    getBoundingClientRect: () => rect,
    classList: classList(classes),
    dataset: opts.dataset ?? {},
    setPointerCapture() {},
  };
  if (opts.fullscreenApi ?? true) {
    canvas.requestFullscreen = () => {
      calls.push('requestFullscreen');
      doc.fullscreenElement = canvas;
      return Promise.resolve();
    };
  }
  const pageButtons = (opts.pageButtons ?? []).map(() => {
    const b = { handlers: {} };
    b.addEventListener = (type, fn) => (b.handlers[type] = fn);
    return b;
  });
  doc.getElementById = (id) => (id === 'game' ? canvas : null);
  doc.querySelectorAll = (sel) => (sel === '[data-game-fullscreen]' ? pageButtons : []);
  doc.addEventListener = () => {};
  doc.documentElement = { classList: classList(htmlClasses) };
  const sandbox = {
    console: { log() {}, warn() {}, error: (...a) => errors.push(a.join(' ')) },
    document: doc,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    addEventListener: (type) => listeners.push({ target: 'window', type }),
    requestAnimationFrame() {},
    performance: { now: () => 0 },
    innerWidth: opts.viewport?.w ?? 1280,
    innerHeight: opts.viewport?.h ?? 720,
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(gameSource, ctx, { filename: 'game.js' });
  const fire = (type, e) => {
    for (const fn of handlers[type] ?? []) fn({ preventDefault() {}, ...e });
  };
  /** Pointer helpers in canvas coordinates (960x540), for the default rect. */
  const pointer = (type, x, y, id = 1, pointerType = 'touch') =>
    fire(type, { clientX: x, clientY: y, pointerId: id, pointerType });
  return {
    eval: (src) => vm.runInContext(src, ctx),
    store,
    errors,
    listeners,
    fire,
    pointer,
    canvas,
    classes,
    htmlClasses,
    calls,
    doc,
    pageButtons,
  };
}

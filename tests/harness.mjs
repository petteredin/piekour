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

export function loadGame(storage = {}) {
  const store = new Map(Object.entries(storage));
  const errors = [];
  const listeners = [];
  const canvas = {
    getContext: () => noopCtx(),
    addEventListener: (type) => listeners.push({ target: 'canvas', type }),
    focus() {},
  };
  const sandbox = {
    console: { log() {}, warn() {}, error: (...a) => errors.push(a.join(' ')) },
    document: { getElementById: (id) => (id === 'game' ? canvas : null) },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    addEventListener: (type) => listeners.push({ target: 'window', type }),
    requestAnimationFrame() {},
    performance: { now: () => 0 },
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(gameSource, ctx, { filename: 'game.js' });
  return { eval: (src) => vm.runInContext(src, ctx), store, errors, listeners };
}

// Pins the desktop shell's hardening: strict CSP, no capabilities or plugins,
// no remote content, a navigation guard, and a release workflow with
// SHA-pinned actions and least-privilege permissions.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { prepare } from '../scripts/prepare.mjs';
import { root } from './harness.mjs';

const read = (path) => readFileSync(join(root, path), 'utf8');
const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
const csp = conf.app.security.csp;

describe('Tauri configuration', () => {
  it('denies everything by default and allows only the app itself', () => {
    assert.equal(csp['default-src'], "'none'");
    for (const d of ['script-src', 'style-src', 'img-src', 'font-src'])
      assert.equal(csp[d], "'self'", d);
    for (const d of [
      'base-uri',
      'form-action',
      'object-src',
      'frame-src',
      'worker-src',
      'media-src',
    ]) {
      assert.equal(csp[d], "'none'", d);
    }
  });

  it('has no unsafe sources, wildcards or remote hosts; connects only to local IPC', () => {
    const all = Object.values(csp).join(' ');
    assert.doesNotMatch(all, /unsafe-|\*|data:|blob:/);
    assert.equal(csp['connect-src'], 'ipc: http://ipc.localhost');
    for (const source of all.split(/\s+/)) {
      if (/^https?:/.test(source)) assert.equal(source, 'http://ipc.localhost');
    }
  });

  it('keeps Tauri’s CSP handling on, the same CSP in development, and a frozen prototype', () => {
    assert.equal(conf.app.security.devCsp, undefined);
    assert.equal(conf.app.security.dangerousDisableAssetCspModification, undefined);
    assert.equal(conf.app.security.freezePrototype, true);
  });

  it('grants no capabilities, plugins, asset protocol or global Tauri API', () => {
    assert.deepEqual(conf.app.security.capabilities, []);
    assert.equal(existsSync(join(root, 'src-tauri/capabilities')), false);
    assert.deepEqual(conf.plugins ?? {}, {});
    assert.equal(conf.app.security.assetProtocol?.enable ?? false, false);
    assert.equal(conf.app.withGlobalTauri, false);
  });

  it('bundles only the local dist folder and loads no dev server', () => {
    assert.equal(conf.build.frontendDist, '../dist');
    assert.equal('devUrl' in conf.build, false);
  });

  it('creates its window in code, behind the navigation guard', () => {
    assert.deepEqual(conf.app.windows, []);
    const main = read('src-tauri/src/main.rs');
    assert.ok(main.includes('.on_navigation('));
    assert.match(main, /WebviewUrl::App\("index\.html"/);
  });

  it('is a blueberrypie. app, unsigned (ad-hoc on macOS) in this first version', () => {
    assert.equal(conf.productName, 'Piekour');
    assert.equal(conf.identifier, 'nu.blueberrypie.piekour');
    assert.equal(conf.bundle.publisher, 'blueberrypie.');
    assert.equal(conf.bundle.macOS.signingIdentity, '-');
    assert.deepEqual(conf.bundle.targets, ['nsis', 'dmg']);
  });

  it('keeps the app, Cargo and npm versions in step', () => {
    const cargo = read('src-tauri/Cargo.toml');
    assert.match(cargo, new RegExp(`^version = "${conf.version.replaceAll('.', '\\.')}"$`, 'm'));
    assert.equal(JSON.parse(read('package.json')).version, conf.version);
  });
});

describe('Rust crate', () => {
  const cargo = read('src-tauri/Cargo.toml');
  const deps = (section) => {
    const m = new RegExp(`^\\[${section}\\]\\n([\\s\\S]*?)(?:^\\[|(?![\\s\\S]))`, 'm').exec(cargo);
    return (m?.[1] ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
      .map((l) => l.split(/\s*=/)[0]);
  };

  it('depends on tauri only, with no plugins or extra features', () => {
    assert.deepEqual(deps('dependencies'), ['tauri']);
    assert.deepEqual(deps('build-dependencies'), ['tauri-build']);
    assert.doesNotMatch(cargo, /tauri-plugin/);
    assert.match(cargo, /^tauri = \{ version = "[^"]+", features = \[\] \}$/m);
  });
});

describe('frontend', () => {
  const html = read('src/index.html');

  it('has no inline script, style or event handler', () => {
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
    assert.doesNotMatch(html, /<style[\s>]/);
    assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=/);
  });

  it('loads the game on a focusable canvas', () => {
    assert.ok(html.includes('<script src="game.js" defer></script>'));
    assert.match(html, /<canvas\s+id="game"[^>]*tabindex="0"/);
  });

  it('switches the game’s fullscreen off (the app window is the game)', () => {
    assert.match(html, /<canvas\s+id="game"[^>]*data-fullscreen="off"/);
  });

  it('bundles exactly the frontend and the game', () => {
    const out = prepare(mkdtempSync(join(tmpdir(), 'piekour-')));
    assert.deepEqual(readdirSync(out).sort(), ['boot.js', 'game.js', 'index.html', 'style.css']);
    assert.equal(readFileSync(join(out, 'game.js'), 'utf8'), read('game/game.js'));
  });
});

describe('workflows', () => {
  const dir = join(root, '.github/workflows');
  const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  const release = read('.github/workflows/release.yml');

  it('pin every action to a commit SHA and never persist checkout credentials', () => {
    for (const f of files) {
      const text = read(`.github/workflows/${f}`);
      for (const [, uses] of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) {
        assert.match(uses, /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/, `${f}: ${uses}`);
      }
      const checkouts = text.match(/uses: actions\/checkout@/g)?.length ?? 0;
      const noCreds = text.match(/persist-credentials: false/g)?.length ?? 0;
      assert.equal(noCreds, checkouts, f);
      assert.doesNotMatch(text, /^\s+run:.*\$\{\{/m, `${f}: expressions go through env`);
    }
  });

  it('read only at the top, with write access only for the release job', () => {
    assert.match(release, /^permissions:\n {2}contents: read$/m);
    const writes = [...release.matchAll(/contents: write/g)];
    assert.equal(writes.length, 1);
    const releaseJob = release.slice(release.indexOf('\n  release:'));
    assert.ok(releaseJob.includes('contents: write'));
  });

  it('build on Windows and macOS and release only from a piekour-v tag as a draft', () => {
    assert.ok(release.includes('os: windows-latest'));
    assert.ok(release.includes('os: macos-latest'));
    assert.match(release, /tags: \['piekour-v\*'\]/);
    assert.ok(release.includes('sha256sum'));
    assert.ok(release.includes('SHA256SUMS.txt'));
    assert.match(release, /gh release create[\s\S]*--draft/);
  });
});

# Piekour

A pie-powered puzzle platformer by [blueberrypie.](https://blueberrypie.nu)

Pip, a pie, jumps, climbs and pushes crates through three chapters to find the way home to the
bakery. The game is a single JavaScript file that draws on a canvas and makes its sounds with Web
Audio. It has no dependencies, no sign-in and no network requests. Best times and unlocked
chapters are kept only in local storage.

Status: **prototype**. This is a **demo with three levels**; the full game is coming soon. The desktop apps are **not code-signed** yet.

## Play

- In the browser: on blueberrypie.nu (once published).
- On the desktop: download the installer for Windows or macOS from
  [Releases](../../releases) and check it against `SHA256SUMS.txt` first:
  - Windows (PowerShell): `Get-FileHash Piekour_<version>_x64-setup.exe`
  - macOS: `shasum -a 256 Piekour_<version>_universal.dmg`

Because the apps are unsigned, the operating system warns the first time:

- **Windows:** SmartScreen says "Windows protected your PC". Choose **More info**, then **Run
  anyway**.
- **macOS:** Gatekeeper says the developer cannot be verified. Right-click (or Control-click) the
  app and choose **Open**. If macOS shows no Open button, go to **System Settings → Privacy &
  Security** and choose **Open Anyway**.

Controls: arrow keys or A/D to move, Space/W/Z/Up to jump, Shift/X to run, Down/S/E for levers,
R to reset the room, P or Esc to pause (Q while paused returns to the title), M to mute, F for
fullscreen.

On a phone or tablet the game draws its own controls after the first touch: a joystick bottom
left to move (push it all the way to run), a big jump button, a lever button, and reset, pause and fullscreen in the
top corner. Menus take taps. Play with the phone sideways.

## Repository

| Path                  | What                                                                      |
| --------------------- | ------------------------------------------------------------------------- |
| `game/game.js`        | The whole game. The same file is served on blueberrypie.nu.               |
| `src/`                | The desktop page: `index.html`, `style.css`, `boot.js` (keeps focus).     |
| `src-tauri/`          | The Tauri 2 shell (Rust).                                                 |
| `scripts/prepare.mjs` | Copies `src/` and `game/game.js` into `dist/`, the only folder bundled.   |
| `tests/`              | `npm test` (Node's built-in test runner, no dependencies).                |
| `.github/workflows/`  | Tests, Windows + macOS builds and draft releases.                         |
| `icon-source/`        | App icon source; `npx tauri icon icon-source/icon.png` regenerates icons. |

The game draws into `<canvas id="game" tabindex="0">` and takes keys only while that canvas has
focus, so it can sit inside a normal web page. Host page contract:

- Give the canvas `touch-action: none` so touches play instead of scrolling.
- Fullscreen uses the browser API where it exists. Elsewhere (iPhone Safari) the game adds the
  class `game-fullscreen` to the canvas; style it to fill the viewport. While the phone is held
  upright it also adds `game-rotated` (turn the canvas 90° about its centre so it uses the whole
  screen; touches are mapped back), and it adds `game-fullscreen-open` to `<html>` so the page
  can stop scrolling underneath.
- Any element with `data-game-fullscreen` toggles fullscreen on click.
- `data-fullscreen="off"` on the canvas hides the fullscreen button (the desktop app uses this).

## Security

- **Local only.** The window is created in `src-tauri/src/main.rs` with a navigation guard: it
  only ever shows the bundled app.
- **Strict CSP** (`src-tauri/tauri.conf.json`): `default-src 'none'`, scripts, styles and images
  only from the app itself, `connect-src` only Tauri's local IPC channel, no `unsafe-*` and no
  remote hosts. On the website the game runs under a CSP with Trusted Types.
- **No capabilities, plugins or global API.** The page cannot call any Rust command.
  `freezePrototype` is on; release builds strip symbols and open no devtools.
- **CI:** actions are pinned to commit SHAs, workflows read only, and only the release job can
  write (to create the draft release). `tests/desktop.test.mjs` pins all of this.

## Build

Needs Node 22+ (see `.nvmrc`), Rust stable via rustup, and on macOS the Xcode command line tools.

```bash
npm ci && npm test
```

```bash
npx tauri build --bundles dmg
```

Universal macOS build:

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

```bash
npx tauri build --target universal-apple-darwin --bundles dmg
```

## Release

1. Bump `version` in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and `package.json`
   (a test keeps them equal).
2. Tag `piekour-v<version>` and push the tag. CI builds both installers and creates a **draft**
   release with `SHA256SUMS.txt`.
3. Review the draft and publish it.

`src-tauri/Cargo.lock` is committed, so CI builds against the same crate versions every time.

// Electron host for Toast Flipper.
// The game in ../src is served unchanged through the privileged app:// scheme,
// so dev and packaged builds run the same files with no build step, and
// fetch(), media and localStorage behave like on a normal https origin.
const { app, BrowserWindow, protocol, net, ipcMain, shell, screen, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { watchForChanges } = require('./dev-watch.cjs');
const { createModManager } = require('./mods.cjs');

// ── MOD COPY SETTINGS ──────────────────────────────────────────────────────
// Save folder in %APPDATA% for OFFLINE runs, so cheats and mods played
// offline never touch the real save or its Steam Cloud file. ONLINE runs use
// the normal game's save ('Toast Flipper'), the same as the Steam game.
const MOD_SAVE_NAME = 'Toast Flipper Mod';
const MOD_DEMO_SAVE_NAME = 'Toast Flipper Demo Mod';
// Steam in this copy. true (the default): logged in with Steam like the
// original, so the online servers work (leaderboards, community levels, races,
// achievements) - only while MOD_OFFLINE (below) is false. false: no Steam
// login, so the game sends nothing online with your account.
const MOD_STEAM = true;
// Offline. true (the default): the game starts without Steam login and the
// game window can't reach the internet (no online servers). false: online like
// the original, unless a mod that is on has "offline": true in its mod.json.
// Only the start value: the Online switch in the mods menu overrides it and
// is saved in <game folder>\.modloader-settings.json.
const MOD_OFFLINE = true;
// Community levels while offline. true: an offline run still logs in with
// Steam and may load community levels from the game's server, but nothing else
// goes out: no times, no ghosts, no likes, no cloud save, no achievements.
// Only the start value: the "Community levels" switch in the mods menu
// overrides it (saved in .modloader-settings.json). false (the default): offline
// is fully offline.
const MOD_OFFLINE_COMMUNITY = false;
// F12 opens the developer tools (to read errors when something breaks).
const MOD_DEVTOOLS = true;
// The game version the mods menu shows and checks mods' "gameVersion" against.
// '' = the version in package.json. Set by hand when an update keeps the old
// number there (update 1.0.1 still says 1.0.0) - and again after each update.
const MOD_GAME_VERSION = '1.0.3.1';
// The key that opens and closes the mods menu (anywhere in the game, but not
// while typing in a text field).
const MOD_MENU_KEY = 'M';
// The mod loader's own version (shown in the mods menu; a loader update zip
// is recognized by it).
const MOD_LOADER_VERSION = '1.0.3';
// Where the mods menu looks for a newer mod loader: the https address of a
// version.json like a mod's: { "version": "1.3", "gameVersion": "1.0.3",
// "download": "https://.../loader.zip", "notes": "..." }. The mods menu shows an
// update bar only when that names a newer version. Is it made for another
// game version, the bar asks to update the game in Steam first and then copies
// the new game files from there (MOD_STEAM_FOLDER). '' = no check.
const MOD_LOADER_UPDATE_URL = 'https://mano-craft.github.io/Mano-Loader/version.json';
// The game's Steam folder (…\steamapps\common\Toast Flipper), where
// "Update game & Mano-Loader" copies the new game files from. '' = find it
// (Steam's library folders). Example: 'E:\\Games\\Steam\\steamapps\\common\\Toast Flipper'
const MOD_STEAM_FOLDER = '';

// Dev switches only work from source (`npm run dev`): a packaged release
// ignores --dev, --unlock-all, --local-server and --playtest on its command
// line, so players can't turn them on through Steam launch options.
const fromSource = !app.isPackaged;
const isDev = fromSource && process.argv.includes('--dev');
const GAME_ROOT = path.join(__dirname, '..', 'src');
const GAME_URL = 'app://game/index.html';

// Full game or demo. Packaged demo builds get "edition": "demo" written into
// their package.json (electron-builder.demo.cjs); `npm run dev:demo` passes --demo.
const PACKAGE = require('../package.json');
const EDITION = process.argv.includes('--demo') ? 'demo' : (PACKAGE.edition || 'full');
// Steam Playtest: the full game, launched as its own Steam app. Playtest builds
// get "steamAppId": 5444820 stamped in by electron-builder.playtest.cjs;
// `npm run dev -- --playtest` does the same for testing.
const PLAYTEST_APP_ID = 5444820;
const IS_PLAYTEST = EDITION === 'full' && ((fromSource && process.argv.includes('--playtest')) || PACKAGE.steamAppId === PLAYTEST_APP_ID);
const FULL_NAME = 'Toast Flipper';
const DEMO_NAME = 'Toast Flipper Demo';

// Each edition keeps its own save folder in %APPDATA%; the full game also reads
// the demo's save.json to carry demo progress over on first launch.
// Dev only: --save-root=<folder> runs with saves outside %APPDATA%, e.g. to test
// a fresh player without touching your own progress.
const saveRootArg = isDev && process.argv.find((arg) => arg.startsWith('--save-root='));
const appDataDir = saveRootArg ? path.resolve(saveRootArg.slice('--save-root='.length)) : app.getPath('appData');
// MOD: the save folder depends on Online / Offline and is set below, once
// OFFLINE is known (fullSaveDir, demoSaveDir, SAVE_FILE).

// Dev only: forwarded to the page as window.toastHost flags (src/dev-flags.js).
// --unlock-all opens every level and skin; --local-server talks to `wrangler dev`.
const DEV_FLAGS = isDev ? [
  '--toast-dev',
  ...(process.argv.includes('--unlock-all') ? ['--toast-unlock-all'] : []),
  ...(process.argv.includes('--local-server') ? ['--toast-local-server'] : []),
] : [];

// The demo gets its own App ID once it has one; until then it runs without Steam.
const STEAM_APP_ID = !MOD_STEAM || EDITION === 'demo' ? 0 : IS_PLAYTEST ? PLAYTEST_APP_ID : 5404590;

// Must match the API names configured in Steamworks for that app (see
// docs/STEAM_ACHIEVEMENTS.md), i.e. every steamId in src/achievements.js. A new
// achievement needs its name added here after it is created in Steamworks.
// Achievements are per app in Steamworks: the playtest (App 5444820) needs them
// created there too, and also has "Playtester", granted on launch. An
// achievement missing from an app just fails to grant (the crumbs are paid).
const PLAYTEST_ACHIEVEMENT = 'Playtester';
const GAME_ACHIEVEMENTS = [
  'TestAchievement', // First Flip (FIRST_FLIP in the code)
  'LEVEL_100_CLEAR',
  'HARD_MODE_CLEAR',
  'BOSS_BRIOCHE_BARON',
  'BOSS_BAGUETTE_BANDIT',
  'BOSS_GRAUBROT_GOLEM',
  'BOSS_SAUERTEIG_SCHAMANE',
  'BOSS_PUMPERNICKEL_PANZER',
  'ONE_FLIP_CLEAR',
  'BURNT_TOAST',
  'TOAST_SIMULATOR',
  'ONLINE_DEBUT',
  'FIRST_CURSOR',
  'FIRST_RACE',
  'FIRST_RACE_WIN',
  'FIRST_PUBLISH',
  'FIRST_LIKE',
  'COMMUNITY_CLEAR',
  'FIRST_PACK',
];
const ALLOWED_ACHIEVEMENTS = new Set(GAME_ACHIEVEMENTS);
// The leaderboard server only accepts tickets made for it (leaderboard-server/src/index.js).
const STEAM_TICKET_IDENTITY = 'toast-flipper-server';
const STEAM_TICKET_LIFETIME_MS = 60 * 1000;
const ACHIEVEMENT_ATTEMPTS = 5; // Steam may still be loading the player's stats.
const ACHIEVEMENT_RETRY_MS = 1000;

// Must run before the app is ready, or the overlay (and with it the achievement
// popup) never draws over the game.
const steamworks = STEAM_APP_ID ? require('steamworks.js') : null;
steamworks?.electronEnableSteamOverlay();
let steamClient = null;

function initSteam() {
  if (!steamworks) return;
  // MOD MANAGER: the Online switch (OFFLINE_SWITCH), or a turned-on mod with "offline": true, keeps
  // this run offline.
  // With the Community levels switch on, Steam logs in anyway (the server only
  // sends community levels to verified Steam owners); the network filter in
  // app.whenReady lets only the level loading through.
  if (OFFLINE && !OFFLINE_COMMUNITY) {
    console.log(`[mods] offline (no Steam login) because of: ${OFFLINE_SWITCH ? 'the Online switch' : OFFLINE_BECAUSE.join(', ')}`);
    return;
  }
  if (OFFLINE) console.log('[mods] offline with community levels: Steam login only for loading community levels');
  try {
    steamClient = steamworks.init(STEAM_APP_ID);
    if (IS_PLAYTEST && !OFFLINE) grantAchievement(PLAYTEST_ACHIEVEMENT);
  } catch (error) {
    // Steam not running, or the game opened without it: everything else still works.
    console.warn('[steam] not available:', error.message);
  }
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

// MOD MANAGER: the Challenge Run while offline, whatever mods are on. The run
// stays on this device like the Community Levels: POST /challenge is blocked
// (communityRequestAllowed), so lives, beaten levels, recordings and
// highscores are never sent. The levels come from the server with the
// Community levels switch on, otherwise from the levels published on this
// device (Developer Tools' local publishing; without it there are none).
// Served as app://game/__mods/offline-challenge.js and added to the game page
// only while offline; online the game's own Challenge Run is used.
function offlineChallengeModule() {
  return `const SERVER_LEVELS = ${JSON.stringify(Boolean(OFFLINE_COMMUNITY))};
` + String.raw`const STORE_KEY = 'toast_toss_offline_challenge';
const LOCAL_LEVELS_KEY = 'toast_toss_local_levels';
const BEST_KEY = 'toast_toss_challenge_best';

const readJson = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};

try {
  const [{ ChallengeRun }, { LIVES, LIVES_PER_LEVEL }, { LEVEL_TAGS }, { serverPost, serverRequest }] = await Promise.all([
    import('../challenge-run.js'), import('../challenge-rules.js'), import('../community-rules.js'), import('../online-leaderboard.js'),
  ]);
  const proto = ChallengeRun.prototype;
  const gameAdopt = proto._adopt;
  const BOSS = Number(LEVEL_TAGS?.boss) || 0;

  // { state: the run as the worker would keep it, run: the game's copy of it,
  //   best: highscores per difficulty, seen: level ids per difficulty }
  const loadStore = () => {
    const value = readJson(STORE_KEY, {});
    return { state: null, run: null, best: {}, seen: {}, ...(value && typeof value === 'object' ? value : {}) };
  };
  let store = loadStore();
  const saveStore = () => localStorage.setItem(STORE_KEY, JSON.stringify(store));

  // The game's run and highscores (from the server) are put aside, not changed.
  const takeOver = (challenge) => {
    if (challenge.__offline) return;
    challenge.__offline = true;
    const run = store.run;
    challenge.run = run?.id && LIVES[run.difficulty] && store.state?.id === run.id ? run : null;
    challenge.best = { ...store.best };
  };
  proto._save = function () {
    store.run = this.run || null;
    saveStore();
  };
  proto._adopt = function (answer) {
    const serverBest = localStorage.getItem(BEST_KEY);
    try {
      return gameAdopt.call(this, answer);
    } finally {
      if (serverBest === null) localStorage.removeItem(BEST_KEY);
      else localStorage.setItem(BEST_KEY, serverBest);
    }
  };

  // challenge-run.js open() without its login check: a run on this device needs
  // no login (levels from the server show their own error).
  proto.open = async function (notice = '', isError = false) {
    takeOver(this);
    const { community } = this;
    const body = this._panel();
    body.appendChild(community._notice('Loading…'));
    body.appendChild(community._backButton('Back', () => community.close()));
    const here = () => community.screen === 'challenge' && body.isConnected;
    this.ended = null;
    this.playing = null;
    try {
      await this.sending;
      if (this.run?.pending) await this._sendWin();
      else await this._send('state');
    } catch (error) {
      if (!here()) return;
      if (this.run) this._showRun(error.message, true);
      else this._showStart(error.message, true);
      return;
    }
    if (!here()) return;
    if (this.run) this._showRun(notice, isError);
    else if (this.ended) this._finish(this.ended);
    else this._showStart(notice, isError);
  };

  const localLevels = () => {
    const list = readJson(LOCAL_LEVELS_KEY, []);
    return Array.isArray(list) ? list.filter((level) => level && typeof level.id === 'string' && level.code) : [];
  };
  const draw = async (difficulty) => {
    const seen = new Set(store.seen[difficulty] || []);
    let pool = [];
    if (SERVER_LEVELS) {
      for (let attempt = 0; attempt < 3 && !pool.some((level) => !seen.has(level.id)); attempt += 1) {
        const page = attempt < 2 ? Math.floor(Math.random() * 10) : 0;
        const data = await serverRequest('/levels?sort=random&difficulty=' + encodeURIComponent(difficulty) + '&without=' + BOSS + '&page=' + page);
        pool = (data?.levels || []).filter((level) => typeof level?.id === 'string' && level.id && !(level.tags & BOSS));
      }
    } else {
      pool = localLevels();
    }
    if (!pool.length) return { level: null };
    let fresh = pool.filter((level) => !seen.has(level.id));
    let restarted = false;
    if (!fresh.length) {
      // Local levels: all played, they start over. Server levels: only this
      // random page was played, so one of them comes again.
      fresh = pool;
      if (!SERVER_LEVELS) {
        seen.clear();
        restarted = true;
      }
    }
    const pick = fresh[Math.floor(Math.random() * fresh.length)];
    const details = pick.code ? pick : await serverPost('/levels/get', { id: pick.id });
    seen.add(pick.id);
    store.seen[difficulty] = [...seen].slice(-500);
    return { level: { ...details, id: pick.id, name: details.name || pick.name }, restarted };
  };

  // What the worker does for POST /challenge, on this device.
  proto._send = function (action, extra = {}) {
    takeOver(this);
    const request = this.sending.then(async () => {
      const lost = this.run?.lost || 0;
      const state = store.state;
      const answer = (more = {}) => ({
        run: store.state ? { ...store.state, level: store.state.level ? { id: store.state.level.id, name: store.state.level.name } : null } : null,
        best: { ...store.best },
        ...more,
      });
      const finish = () => {
        if (store.state && store.state.cleared > (store.best[store.state.difficulty] || 0)) store.best[store.state.difficulty] = store.state.cleared;
        store.state = null;
      };
      const livesLeft = () => state.lives - Math.max(state.lost, Number(lost) || 0);
      let result;
      if (action === 'start') {
        const difficulty = LIVES[extra.difficulty] ? extra.difficulty : 'easy';
        store.state = { id: 'local-' + Date.now().toString(36), difficulty, lives: LIVES[difficulty], lost: 0, cleared: 0, step: 0, level: null };
        result = answer();
      } else if (!state) {
        result = answer();
      } else if (action === 'lost') {
        state.lost = Math.max(state.lost, lost);
        if (livesLeft() <= 0) finish();
        result = answer();
      } else if (action === 'next') {
        if (livesLeft() <= 0) {
          finish();
          result = answer();
        } else if (state.level) {
          result = answer({ level: state.level });
        } else {
          const { level, restarted } = await draw(state.difficulty);
          if (level) {
            state.step += 1;
            state.lost = 0;
            state.level = level;
          }
          result = answer({ level, restarted });
        }
      } else if (action === 'clear') {
        const gained = LIVES_PER_LEVEL[state.difficulty] || 0;
        state.lives = livesLeft() + gained;
        state.lost = 0;
        state.cleared += 1;
        state.step += 1;
        state.level = null;
        if (state.cleared > (store.best[state.difficulty] || 0)) store.best[state.difficulty] = state.cleared;
        result = answer({ gained });
      } else if (action === 'skip') {
        state.lives = livesLeft() - (LIVES_PER_LEVEL[state.difficulty] || 0);
        state.lost = 0;
        state.step += 1;
        state.level = null;
        if (state.lives <= 0) finish();
        result = answer();
      } else if (action === 'end') {
        finish();
        result = answer();
      } else {
        result = answer(); // 'state'
      }
      saveStore();
      this._adopt(result);
      return result;
    });
    this.sending = request.catch(() => {});
    return request;
  };
} catch (error) {
  console.warn('[mods] offline Challenge Run not available:', error?.message || error);
}
`;
}

function registerGameProtocol() {
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    // MOD MANAGER: the game page with every mod script added (mods.cjs).
    if (pathname === '/' || pathname === '/index.html') {
      const html = fs.readFileSync(path.join(GAME_ROOT, 'index.html'), 'utf8');
      let page = modManager.injectModScripts(html);
      // Offline: the Challenge Run on this device (offlineChallengeModule).
      if (OFFLINE) {
        const tag = '<script type="module" src="__mods/offline-challenge.js"></script>';
        const end = page.lastIndexOf('</body>');
        page = end >= 0 ? `${page.slice(0, end)}${tag}\n${page.slice(end)}` : `${page}\n${tag}\n`;
      }
      return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    if (pathname === '/__mods/offline-challenge.js' && OFFLINE) {
      return new Response(offlineChallengeModule(), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    // MOD MANAGER: the story levels that mods replace right now (mods.cjs).
    if (pathname === '/story-levels/index.js') {
      return new Response(modManager.storyLevelsModule(), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    // MOD MANAGER: "Replace story level" in the Level Builder creates a mod
    // and turns it on (community-levels.js posts here).
    if (pathname === '/__mods/story-level' && request.method === 'POST') {
      let result;
      try {
        result = { ok: true, ...modManager.createStoryLevelMod(await request.json()) };
      } catch (error) {
        result = { ok: false, error: error.message };
      }
      return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
    }
    // MOD MANAGER: "Save" in the Dev Level Builder puts the level into the
    // mod the player picked, or into a new one (Developer Tools posts here).
    if (pathname === '/__mods/save-story-level' && request.method === 'POST') {
      let result;
      try {
        result = { ok: true, ...modManager.saveStoryLevel(await request.json()) };
      } catch (error) {
        result = { ok: false, error: error.message };
      }
      return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
    }
    // MOD MANAGER: the mods menu (src/mods.html, shown inside the game
    // window) talks to the mod manager through these routes.
    if (pathname.startsWith('/__mods/')) {
      const reply = (result) => new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
      try {
        const body = request.method === 'POST' ? await request.json() : {};
        const query = new URL(request.url).searchParams;
        if (pathname === '/__mods/list') {
          return reply({ ok: true, value: { ...modManager.list(query.get('kind')), offlineNow: OFFLINE_BECAUSE, offlineNext: modManager.offlineMods(), offlineSwitch: OFFLINE_SWITCH, offlineSwitchNext: offlineChoice(), communityNow: OFFLINE_COMMUNITY, communitySwitch: COMMUNITY_SWITCH, communitySwitchNext: communityChoice(), loader: modManager.loaderInfo() } });
        }
        if (pathname === '/__mods/set-active') return reply({ ok: true, value: modManager.setActive(body.kind, body.id, Boolean(body.active)) });
        if (pathname === '/__mods/set-order') return reply({ ok: true, value: modManager.setOrder(body.kind, body.order) });
        // Updates: mod.json "updateUrl" -> version.json -> zip (mods.cjs).
        if (pathname === '/__mods/check-update') return reply({ ok: true, value: await modManager.checkUpdate(body.kind, body.id, { force: Boolean(body.force) }) });
        if (pathname === '/__mods/update') return reply({ ok: true, value: await modManager.update(body.kind, body.id) });
        // The mod loader itself: updates from MOD_LOADER_UPDATE_URL.
        if (pathname === '/__mods/loader-check') return reply({ ok: true, value: await modManager.checkLoaderUpdate({ force: Boolean(body.force) }) });
        if (pathname === '/__mods/loader-update' && request.method === 'POST') return reply({ ok: true, value: await modManager.updateLoader() });
        // A loader for a newer game version: new game files from Steam + the loader.
        if (pathname === '/__mods/game-update' && request.method === 'POST') {
          const result = await modManager.updateGameAndLoader();
          if (result.locked.length) finishCopyAfterExit(result.locked);
          return reply({ ok: true, value: { message: result.message, restarting: result.locked.length > 0 } });
        }
        // The Online switch: saved now, used from the next start.
        if (pathname === '/__mods/set-offline' && request.method === 'POST') {
          fs.writeFileSync(LOADER_SETTINGS_FILE, JSON.stringify({ ...loaderSettings(), offline: Boolean(body.offline) }, null, 2));
          return reply({ ok: true, value: offlineChoice() });
        }
        // The Community levels switch (only used offline): saved now, used from the next start.
        if (pathname === '/__mods/set-community' && request.method === 'POST') {
          fs.writeFileSync(LOADER_SETTINGS_FILE, JSON.stringify({ ...loaderSettings(), offlineCommunity: Boolean(body.community) }, null, 2));
          return reply({ ok: true, value: communityChoice() });
        }
        if (pathname === '/__mods/open-folder') {
          const message = await shell.openPath(modManager.folder(body.kind));
          return reply(message ? { ok: false, error: message } : { ok: true, value: true });
        }
        if (pathname === '/__mods/restart' && request.method === 'POST') {
          setTimeout(() => { app.relaunch(); app.exit(0); }, 150);
          return reply({ ok: true, value: true });
        }
      } catch (error) {
        return reply({ ok: false, error: error.message });
      }
      return reply({ ok: false, error: 'Unknown request.' });
    }
    const filePath = path.normalize(path.join(GAME_ROOT, decodeURIComponent(pathname)));
    // Never serve anything outside the game folder.
    if (filePath !== GAME_ROOT && !filePath.startsWith(GAME_ROOT + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!fs.existsSync(filePath)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(filePath).toString(), { headers: request.headers });
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    backgroundColor: '#050505',
    autoHideMenuBar: true,
    show: false,
    icon: path.join(GAME_ROOT, 'assets', 'toastflippericon.png'),
    title: EDITION === 'demo' ? DEMO_NAME : FULL_NAME,
    webPreferences: {
      // Controller players never click, and that would keep the game silent.
      autoplayPolicy: 'no-user-gesture-required',
      preload: path.join(__dirname, 'preload.cjs'),
      additionalArguments: [`--toast-edition=${EDITION}`, ...(IS_PLAYTEST ? ['--toast-playtest'] : []), ...DEV_FLAGS],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);
  // Keep "Toast Flipper Demo" in the title bar instead of the page's <title>.
  win.on('page-title-updated', (event) => event.preventDefault());
  win.once('ready-to-show', () => win.show());

  // Links to the outside world open in the user's browser, never in the game window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    // MOD MANAGER: the main menu's Mods / Texture Packs buttons open the
    // mods menu inside the game window.
    if (url.startsWith('app://game/mods.html')) {
      showModsMenu(win, url);
      return { action: 'deny' };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    // MOD MANAGER: MOD_MENU_KEY (M) opens and closes the mods menu from
    // anywhere, also when a mod has changed the main menu (only main.cjs and
    // the mods menu are protected from mods, see mods.cjs). The key still
    // reaches the page, so typing an M in a text field works: the menu
    // script leaves it alone then.
    if (String(input.key).toLowerCase() === MOD_MENU_KEY.toLowerCase() && !input.control && !input.alt && !input.meta && !input.isAutoRepeat) {
      showModsMenu(win, undefined, { toggle: true, fromKey: true });
      return;
    }
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if ((isDev || MOD_DEVTOOLS) && input.key === 'F12') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    } else if (isDev && input.key === 'F5') {
      win.webContents.reloadIgnoringCache();
      event.preventDefault();
    }
  });

  // Keeps the Settings button's label right, also after F11 and a reload.
  const sendFullscreen = () => win.webContents.send('window:fullscreen', win.isFullScreen());
  win.on('enter-full-screen', sendFullscreen);
  win.on('leave-full-screen', sendFullscreen);
  win.webContents.on('did-finish-load', sendFullscreen);

  win.loadURL(GAME_URL);
  if (isDev) watchForReload(win);
  return win;
}

// Dev only: reload the window whenever a file in src/ changes.
function watchForReload(win) {
  let timer = null;
  const watcher = watchForChanges(GAME_ROOT, (filename) => {
    console.log(`[dev reload] change: ${filename}`);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!win.isDestroyed()) win.webContents.reloadIgnoringCache();
    }, 150);
  });
  win.on('closed', () => watcher.close());
}

// Save file. Written via a temp file + rename so a crash never leaves half a save.
function readSaveFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeSaveFile(json) {
  if (typeof json !== 'string' || json.length > 5_000_000) return false;
  JSON.parse(json); // reject anything that is not valid JSON
  fs.mkdirSync(path.dirname(SAVE_FILE), { recursive: true });
  fs.writeFileSync(`${SAVE_FILE}.tmp`, json, 'utf8');
  fs.renameSync(`${SAVE_FILE}.tmp`, SAVE_FILE);
  return true;
}

// MOD MANAGER: game files the running game holds open (the .exe and its
// DLLs) can't be replaced while it runs. A small batch file waits until the
// game has closed, copies them and starts the game again.
function finishCopyAfterExit(locked) {
  if (process.platform !== 'win32') return;
  const quote = (value) => `"${String(value).replace(/%/g, '%%')}"`;
  const helper = path.join(path.dirname(process.execPath), '.modloader-copy.cmd');
  const lines = [
    '@echo off',
    'rem Mano-Loader: copies the game files that were in use, then starts the game again.',
    ':wait',
    `tasklist /FI "PID eq ${process.pid}" 2>nul | find "${process.pid}" >nul`,
    'if not errorlevel 1 (',
    '  timeout /t 1 /nobreak >nul',
    '  goto wait',
    ')',
    ...locked.map(({ from, to }) => `copy /Y ${quote(from)} ${quote(to)} >nul`),
    `start "" ${quote(process.execPath)}`,
    'del "%~f0"',
  ];
  fs.writeFileSync(helper, `${lines.join('\r\n')}\r\n`, 'utf8');
  setTimeout(() => {
    const child = require('node:child_process').spawn('cmd.exe', ['/c', helper], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
    app.exit(0);
  }, 1500);
}

// MOD MANAGER: mods and texture packs (electron/mods.cjs).
const modManager = createModManager({
  appRoot: path.join(__dirname, '..'),
  gameVersion: MOD_GAME_VERSION || String(PACKAGE.version || ''),
  loaderVersion: MOD_LOADER_VERSION,
  loaderUpdateUrl: MOD_LOADER_UPDATE_URL,
  steamFolder: MOD_STEAM_FOLDER,
  steamAppId: String(PACKAGE.steamAppId || ''),
});
// Turned-on mods whose mod.json says "offline": true (cheat mods): with one of
// them the game runs without Steam login and without any internet access
// from the game window, so nothing can reach the online servers. Decided at
// start: turning such a mod on or off takes effect with the next restart.
const OFFLINE_BECAUSE = modManager.offlineMods();
// The Online switch in the mods menu (saved), else MOD_OFFLINE.
const LOADER_SETTINGS_FILE = path.join(__dirname, '..', '..', '..', '.modloader-settings.json');
function loaderSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(LOADER_SETTINGS_FILE, 'utf8'));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}
function offlineChoice() {
  const saved = loaderSettings().offline;
  return typeof saved === 'boolean' ? saved : MOD_OFFLINE;
}
const OFFLINE_SWITCH = offlineChoice(); // this run
const OFFLINE = OFFLINE_SWITCH || OFFLINE_BECAUSE.length > 0;
// The Community levels switch in the mods menu (saved), else MOD_OFFLINE_COMMUNITY.
function communityChoice() {
  const saved = loaderSettings().offlineCommunity;
  return typeof saved === 'boolean' ? saved : MOD_OFFLINE_COMMUNITY;
}
const COMMUNITY_SWITCH = communityChoice(); // this run
// Offline, but community levels may be loaded (needs Steam: MOD_STEAM).
const OFFLINE_COMMUNITY = OFFLINE && COMMUNITY_SWITCH && MOD_STEAM;

// Save: online = the normal game's save folder ('Toast Flipper', also what
// Steam Cloud syncs), offline = this copy's own one (MOD_SAVE_NAME). Also the
// browser storage of the game window lives there, so both are kept apart.
const fullSaveDir = path.join(appDataDir, OFFLINE ? MOD_SAVE_NAME : FULL_NAME);
const demoSaveDir = path.join(appDataDir, OFFLINE ? MOD_DEMO_SAVE_NAME : DEMO_NAME);
app.setPath('userData', EDITION === 'demo' ? demoSaveDir : fullSaveDir);
const SAVE_FILE = path.join(app.getPath('userData'), 'save.json');
console.log(`[mods] save: ${OFFLINE ? 'offline' : 'online'} -> ${app.getPath('userData')}`);

// MOD MANAGER: offline with community levels. The game's server (from
// src/online-leaderboard-config.js) answers only these requests; everything
// else - times, ghosts, likes, reports, races, the cloud save, the account,
// other servers - stays blocked, so nothing from an offline run is sent.
const COMMUNITY_ROUTES = {
  // the level list, a level's times, a ghost to race against, a creator profile,
  // the Challenge Run leaderboard
  GET: ['/levels', '/levels/leaderboard', '/ghost', '/creator', '/challenge/leaderboard'],
  // the Steam login, one level, the levels a player holds the record on (read
  // only). The Challenge Run itself (POST /challenge) stays blocked: it sends
  // results; the loader runs it on the device instead (offlineChallengeModule).
  POST: ['/auth/steam', '/levels/get', '/levels/records'],
};
function gameServerOrigin() {
  try {
    const config = fs.readFileSync(path.join(GAME_ROOT, 'online-leaderboard-config.js'), 'utf8');
    const url = /\burl:\s*'(https:\/\/[^']+)'/.exec(config)?.[1];
    if (url) return new URL(url).origin;
  } catch { /* file missing: the default below */ }
  return 'https://api.lonosgames.com';
}
const GAME_SERVER_ORIGIN = gameServerOrigin();
function communityRequestAllowed(method, url) {
  let parsed;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.origin !== GAME_SERVER_ORIGIN) return false;
  const route = parsed.pathname.replace(/\/+$/, '') || '/';
  if (method === 'OPTIONS') return COMMUNITY_ROUTES.POST.includes(route) || COMMUNITY_ROUTES.GET.includes(route); // CORS check before a POST
  return (COMMUNITY_ROUTES[method] || []).includes(route);
}

// Puts the mods menu (src/mods.html) over the game, inside the game window:
// an iframe added to the game page, so it needs nothing from the game's own
// files (a mod may have changed them). The menu closes itself by posting
// 'toast-mods-close' to the page (Close button, Esc); the menu key toggles it.
function modsMenuScript(url, toggle, fromKey) {
  const id = 'toast-mods-menu';
  let frame = document.getElementById(id);
  if (fromKey) {
    // Typing in a text field (also inside the menu or another frame): no menu.
    let active = document.activeElement;
    while (active && active.tagName === 'IFRAME') {
      try { active = active.contentDocument.activeElement; } catch { break; }
    }
    const textInput = active && active.tagName === 'INPUT'
      && !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file', 'image'].includes(active.type);
    if (active && (active.isContentEditable || textInput || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return 'typing';
  }
  if (frame && toggle) {
    frame.remove();
    return 'closed';
  }
  if (!window.__toastModsMenu) {
    window.__toastModsMenu = true;
    window.addEventListener('message', (event) => {
      if (event.origin === location.origin && event.data === 'toast-mods-close') document.getElementById(id)?.remove();
    });
  }
  if (!frame) {
    frame = document.createElement('iframe');
    frame.id = id;
    frame.title = 'Mods';
    frame.style.cssText = 'position:fixed; inset:0; width:100vw; height:100vh; border:0; margin:0; padding:0; z-index:2147483647; background:transparent;';
    document.body.appendChild(frame);
  }
  frame.src = url;
  frame.focus();
  return 'open';
}

function showModsMenu(win, url = 'app://game/mods.html?kind=mods', { toggle = false, fromKey = false } = {}) {
  if (!win || win.isDestroyed()) return;
  const menuUrl = new URL(url);
  menuUrl.searchParams.set('embedded', '1');
  menuUrl.searchParams.set('key', MOD_MENU_KEY);
  const code = `(${modsMenuScript.toString()})(${JSON.stringify(menuUrl.toString())}, ${toggle ? 'true' : 'false'}, ${fromKey ? 'true' : 'false'})`;
  win.webContents.executeJavaScript(code).catch((error) => console.warn('[mods] menu:', error.message));
}

ipcMain.handle('save:read', () => ({
  own: readSaveFile(SAVE_FILE),
  demo: EDITION === 'full' ? readSaveFile(path.join(demoSaveDir, 'save.json')) : null,
}));
ipcMain.handle('save:write', (_event, json) => writeSaveFile(json));
ipcMain.on('save:writeSync', (event, json) => {
  try {
    event.returnValue = writeSaveFile(json);
  } catch {
    event.returnValue = false;
  }
});

ipcMain.on('window:toggleFullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.setFullScreen(!win.isFullScreen());
});

// Settings → Graphics → Resolution. Fullscreen and maximized windows keep their
// size (the game scales the picture itself); a normal window takes the chosen
// size, kept inside the screen's work area.
ipcMain.handle('window:setSize', (event, width, height) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isFullScreen() || win.isMaximized()) return;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return;
  const area = screen.getDisplayMatching(win.getBounds()).workAreaSize;
  win.setContentSize(
    Math.round(Math.max(640, Math.min(width, area.width))),
    Math.round(Math.max(360, Math.min(height, area.height))),
  );
  win.center();
});

// Wishlist button: open the full game's store page in the Steam client, or in
// the browser when Steam is not available.
ipcMain.handle('store:open', async (_event, appId) => {
  const id = /^\d+$/.test(String(appId)) ? String(appId) : '';
  const webUrl = id
    ? `https://store.steampowered.com/app/${id}/`
    : 'https://store.steampowered.com/search/?term=Toast%20Flipper';
  if (id) {
    try {
      await shell.openExternal(`steam://store/${id}`);
      return;
    } catch { /* Steam client not installed */ }
  }
  await shell.openExternal(webUrl);
});

// A login ticket for the leaderboard server, as hex; null without Steam.
ipcMain.handle('steam:getAuthTicket', async () => {
  if (!steamClient) return null;
  try {
    const ticket = await steamClient.auth.getAuthTicketForWebApi(STEAM_TICKET_IDENTITY);
    setTimeout(() => ticket.cancel(), STEAM_TICKET_LIFETIME_MS);
    return ticket.getBytes().toString('hex');
  } catch (error) {
    console.warn('[steam] no login ticket:', error.message);
    return null;
  }
});

// Grants an achievement; false if it could not be granted.
async function grantAchievement(id) {
  if (!steamClient) return false;
  for (let attempt = 0; attempt < ACHIEVEMENT_ATTEMPTS; attempt++) {
    try {
      if (steamClient.achievement.activate(id)) return true;
    } catch (error) {
      console.warn(`[steam] could not grant ${id}:`, error.message);
    }
    await new Promise((resolve) => setTimeout(resolve, ACHIEVEMENT_RETRY_MS));
  }
  return false;
}

// Steam bridge for the game's own achievement triggers.
ipcMain.handle('steam:unlockAchievement', async (_event, id) => {
  if (!ALLOWED_ACHIEVEMENTS.has(id)) return false;
  // MOD MANAGER: no achievements from an offline run (cheat mods), also not
  // while Steam is logged in for community levels.
  if (OFFLINE) return false;
  return grantAchievement(id);
});

app.whenReady().then(() => {
  // MOD MANAGER: offline run (see OFFLINE): the game window may not
  // reach the internet at all. The game's own files come over app:// and keep
  // working; links still open in the browser; mod update checks run here in
  // the main process and are not affected.
  if (OFFLINE) {
    // With the Community levels switch on, only the requests that load
    // community levels may reach the game's server (communityRequestAllowed).
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
      (details, callback) => {
        const allowed = OFFLINE_COMMUNITY && communityRequestAllowed(details.method, details.url);
        if (!allowed && OFFLINE_COMMUNITY) console.log(`[mods] offline: blocked ${details.method} ${details.url.split('?')[0]}`);
        callback({ cancel: !allowed });
      },
    );
  }
  initSteam();
  registerGameProtocol();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());

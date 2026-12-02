// MOD MANAGER (main process). Mods and texture packs are folders whose files
// get swapped with the game's own files:
//
//   <game folder>\mods\<Mod name>\...              paths relative to resources\app
//   <game folder>\texturepacks\<Pack name>\...     paths relative to resources\app\src\assets
//
// Turning one on moves each of its files into the game and the game's
// original into the mod folder in its place (a file the game doesn't have yet
// is just moved in). Turning it off swaps everything back. Which files were
// swapped is written to .toastmod-state.json in the mod folder after every
// single file, so a crash halfway can still be undone.
//
// Optional mod.json in a mod folder: { "name", "description", "author", "updateUrl",
// "offline" (true: while the mod is on, the game runs without internet),
// "version" (of the mod), "gameVersion" (the game version it was made for:
// "1.0.1", or a list like ["1.0.0", "1.0.1"]) }.
// The files the mod loader itself needs (PROTECTED) are never swapped.
//
// Two mods may not change the same file - except translation files
// (isTranslationFile: i18n.js, *-translations.js, files in a locales/ folder,
// ...): those both mods may bring, and the mod higher in the list wins.
// Texture packs may all share files; the higher pack wins.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const vm = require('node:vm');

const STATE_FILE = '.toastmod-state.json';
const INFO_FILE = 'mod.json';
const SWAP_SUFFIX = '.toastmod-swap';
// The order the player put the mods / texture packs in (mods menu ▲ ▼):
// <kind folder>\.order.json = ["Mod A", "Mod B", ...]. Mods not in it come
// after, by name.
const ORDER_FILE = '.order.json';

// Translation files: the game's src/i18n.js, files named like
// "mod-translations.js", "lang.json" or "de-translation.json", and everything in a
// folder named i18n, locales, lang, languages or translations.
const TRANSLATION_FOLDER = /(^|\/)(i18n|locales?|lang|languages?|translations?)\//i;
const TRANSLATION_NAME = /^(.*[-_.])?(i18n|locales?|lang|languages?|translations?)\.(js|mjs|cjs|json)$/i;
function isTranslationFile(relative) {
  const name = String(relative).replace(/\\/g, '/');
  return TRANSLATION_FOLDER.test(name) || TRANSLATION_NAME.test(name.split('/').pop());
}
// Icon: icon.png (or .jpg/.jpeg/.webp/.gif) directly in the mod folder, or
// another file there named in mod.json as "icon". Never swapped into the game.
const ICON_NAMES = ['icon.png', 'icon.jpg', 'icon.jpeg', 'icon.webp', 'icon.gif'];
const ICON_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
const MAX_ICON_BYTES = 512 * 1024;

// Relative to resources\app. Mods that contain one of these can't be turned on.
// Only what the mod loader needs to start and to turn mods off again; every
// other game file, the mod's own extras included, can be swapped by a mod.
// (The menu key M opens the mods menu from electron/main.cjs, so even a mod that
// changes the main menu can still be turned off.)
const PROTECTED = [
  'package.json', // starts electron/main.cjs
  'electron/main.cjs', // game window, mods menu, menu key, offline mode, mod routes
  'electron/dev-watch.cjs', // loaded by main.cjs at startup
  'electron/mods.cjs', // the mod manager
  'src/mods.html', // the mods menu
  'src/mods-ui.js',
];

const slash = (value) => value.split(path.sep).join('/');
// Windows paths ignore case.
const key = (value) => slash(value).toLowerCase();

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

// Moves a file, also across drives.
function move(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try {
    fs.renameSync(from, to);
  } catch (error) {
    if (error.code !== 'EXDEV') throw error;
    fs.copyFileSync(from, to);
    fs.unlinkSync(from);
  }
}

// The mod.json "icon" entry, if it names a picture file directly in the folder.
function namedIcon(info) {
  const name = typeof info?.icon === 'string' ? info.icon.trim() : '';
  if (!name || name !== path.basename(name) || name.startsWith('.')) return '';
  return ICON_TYPES[path.extname(name).toLowerCase()] ? name : '';
}

// The mod's icon as a data: URL for the mods window, or '' without one.
function iconOf(folder, info) {
  for (const name of [namedIcon(info), ...ICON_NAMES].filter(Boolean)) {
    const file = path.join(folder, name);
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > MAX_ICON_BYTES) continue;
      return `data:${ICON_TYPES[path.extname(name).toLowerCase()]};base64,${fs.readFileSync(file).toString('base64')}`;
    } catch {
      // not there: try the next name
    }
  }
  return '';
}

// Files directly in the mod folder that belong to the mod itself.
function ownFiles(info) {
  return new Set([INFO_FILE, STATE_FILE, ...ICON_NAMES, namedIcon(info)].filter(Boolean).map((name) => name.toLowerCase()));
}

// Every file in a mod folder as a path relative to it (forward slashes),
// without mod.json, the icon, the state file and leftovers of an interrupted swap.
function listFiles(folder) {
  const own = ownFiles(readJson(path.join(folder, INFO_FILE), {}));
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const relative = slash(path.relative(folder, full));
        if ((!relative.includes('/') && own.has(relative.toLowerCase())) || relative.endsWith(SWAP_SUFFIX) || relative.endsWith('.tmp')) continue;
        out.push(relative);
      }
    }
  };
  walk(folder);
  return out.sort();
}

// mod.json "gameVersion": a version string or a list of them → list.
function gameVersionsOf(info) {
  const value = info?.gameVersion;
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.map((entry) => String(entry).trim()).filter(Boolean).slice(0, 10);
}

// gameVersion: the version of the installed game (electron/main.cjs), shown
// in the mods menu and compared with each mod's "gameVersion".
function createModManager({ appRoot, gameVersion = '', loaderVersion = '', loaderUpdateUrl = '' }) {
  const gameRoot = path.resolve(appRoot, '..', '..');
  const protectedKeys = new Set(PROTECTED.map(key));
  const KINDS = {
    mods: { dir: path.join(gameRoot, 'mods'), targetRoot: path.resolve(appRoot), label: 'mod' },
    textures: { dir: path.join(gameRoot, 'texturepacks'), targetRoot: path.resolve(appRoot, 'src', 'assets'), label: 'texture pack' },
  };

  const kindOf = (kind) => {
    const entry = KINDS[kind];
    if (!entry) throw new Error('Unknown kind.');
    fs.mkdirSync(entry.dir, { recursive: true });
    return entry;
  };

  const folderOf = (entry, id) => {
    if (typeof id !== 'string' || !id || id !== path.basename(id) || id.startsWith('.')) throw new Error('Invalid name.');
    const folder = path.join(entry.dir, id);
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new Error(`"${id}" was not found.`);
    return folder;
  };

  // Where a mod file goes, or why it can't.
  const targetOf = (entry, relative) => {
    const target = path.resolve(entry.targetRoot, relative);
    if (!isInside(entry.targetRoot, target)) return { problem: `${relative}: outside the allowed folder` };
    const appRelative = path.relative(appRoot, target);
    if (protectedKeys.has(key(appRelative))) return { problem: `${relative}: protected file (Mano-Loader)` };
    return { target };
  };

  const stateOf = (folder) => {
    const state = readJson(path.join(folder, STATE_FILE), null);
    return state && state.active && Array.isArray(state.files) ? state : null;
  };

  // Every file an active mod or pack holds: target key → "kind/id".
  const activeTargets = () => {
    const owners = new Map();
    for (const [kind, entry] of Object.entries(KINDS)) {
      if (!fs.existsSync(entry.dir)) continue;
      for (const dirent of fs.readdirSync(entry.dir, { withFileTypes: true })) {
        if (!dirent.isDirectory() || dirent.name.startsWith('.')) continue;
        const state = stateOf(path.join(entry.dir, dirent.name));
        if (!state) continue;
        for (const file of state.files) owners.set(key(path.resolve(entry.targetRoot, file.rel)), `${kind}/${dirent.name}`);
      }
    }
    return owners;
  };

  const readOrder = (entry) => {
    const order = readJson(path.join(entry.dir, ORDER_FILE), []);
    return Array.isArray(order) ? order.filter((id) => typeof id === 'string') : [];
  };

  // Sorts by the saved order, the rest by name.
  const byOrder = (entry) => {
    const rank = new Map(readOrder(entry).map((id, index) => [id, index]));
    return (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || a.name.localeCompare(b.name);
  };

  // Saves a new order (ids of mod folders, top first).
  function setOrder(kind, ids) {
    const entry = kindOf(kind);
    if (!Array.isArray(ids)) throw new Error('Invalid order.');
    const existing = new Set(fs.readdirSync(entry.dir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory() && !dirent.name.startsWith('.')).map((dirent) => dirent.name));
    const order = [...new Set(ids.filter((id) => typeof id === 'string' && existing.has(id)))];
    const before = orderedIds(entry).filter((id) => stateOf(path.join(entry.dir, id)));
    writeJson(path.join(entry.dir, ORDER_FILE), order);
    const after = orderedIds(entry).filter((id) => stateOf(path.join(entry.dir, id)));
    // Ones that are on, share files and changed places: put them in again in
    // the new order (the higher one's files go on top).
    const errors = [];
    let restacked = false;
    const done = new Set();
    for (const id of after) {
      if (done.has(id)) continue;
      const group = shareGroup(entry, id, after);
      group.forEach((member) => done.add(member));
      if (group.size < 2) continue;
      const inGroup = (list) => list.filter((member) => group.has(member)).join('\n');
      if (inGroup(before) === inGroup(after)) continue;
      errors.push(...restack(kind, group, group).errors);
      restacked = true;
    }
    if (errors.length) throw new Error(errors.join(' '));
    return { order, restacked };
  }

  // Mod scripts (src/mod-scripts) load in the order of the mods that brought
  // them: name -> rank. Scripts that no turned-on mod owns come last.
  function scriptRanks() {
    const entry = kindOf('mods');
    const ranks = new Map();
    const mods = fs.readdirSync(entry.dir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory() && !dirent.name.startsWith('.'))
      .map((dirent) => ({ id: dirent.name, name: dirent.name }))
      .sort(byOrder(entry));
    mods.forEach(({ id }, index) => {
      const state = stateOf(path.join(entry.dir, id));
      for (const file of state?.files || []) {
        const match = /^src\/mod-scripts\/([^/]+\.js)$/.exec(file.rel);
        if (match && !ranks.has(match[1])) ranks.set(match[1], index);
      }
    });
    return ranks;
  }

  function list(kind) {
    const entry = kindOf(kind);
    const owners = activeTargets();
    const items = [];
    for (const dirent of fs.readdirSync(entry.dir, { withFileTypes: true })) {
      if (!dirent.isDirectory() || dirent.name.startsWith('.')) continue;
      const id = dirent.name;
      const folder = path.join(entry.dir, id);
      const info = readJson(path.join(folder, INFO_FILE), {});
      const state = stateOf(folder);
      const files = state ? state.files.map((file) => file.rel) : listFiles(folder);
      const problems = [];
      if (!state) {
        if (!files.length) problems.push('The folder has no files.');
        for (const relative of files) {
          const { target, problem } = targetOf(entry, relative);
          if (problem) problems.push(problem);
          else if (owners.has(key(target)) && !(owners.get(key(target)).startsWith(`${kind}/`) && mayShare(kind, relative))) problems.push(`${relative}: already changed by ${owners.get(key(target))}`);
        }
      }
      items.push({
        id,
        name: String(info.name || id),
        description: String(info.description || ''),
        author: String(info.author || ''),
        version: String(info.version || ''),
        gameVersions: gameVersionsOf(info),
        offline: info.offline === true,
        // mod.json "updateUrl": the https address of the mod's version.json
        updateHost: updateUrlOf(info) ? new URL(updateUrlOf(info)).host : '',
        // false: made for other game versions (a hint, it can still be turned on)
        gameVersionMatch: !gameVersion || !gameVersionsOf(info).length || gameVersionsOf(info).includes(gameVersion),
        active: Boolean(state),
        icon: iconOf(folder, info),
        fileCount: files.length,
        files,
        problems,
      });
    }
    return { folder: entry.dir, gameVersion, items: items.sort(byOrder(entry)) };
  }

  const folderIds = (entry) => (fs.existsSync(entry.dir) ? fs.readdirSync(entry.dir, { withFileTypes: true }) : [])
    .filter((dirent) => dirent.isDirectory() && !dirent.name.startsWith('.')).map((dirent) => dirent.name);
  const activeIds = (entry) => folderIds(entry).filter((id) => stateOf(path.join(entry.dir, id)));
  const layerOf = (folder) => {
    const state = stateOf(folder);
    return Number.isFinite(state?.layer) ? state.layer : 0;
  };
  // Top of the list first (the order the menu shows).
  const orderedIds = (entry) => folderIds(entry)
    .map((id) => ({ id, name: String(readJson(path.join(entry.dir, id, INFO_FILE), {}).name || id) }))
    .sort(byOrder(entry)).map(({ id }) => id);

  // Files two of a kind may both change: texture packs all their files, mods
  // only translation files. Then the one higher in the list wins.
  const mayShare = (kind, relative) => kind === 'textures' || isTranslationFile(relative);
  const filesOf = (entry, id) => {
    const folder = path.join(entry.dir, id);
    const state = stateOf(folder);
    return state ? state.files.map((file) => file.rel) : listFiles(folder);
  };

  // Mods that share files hang together: the group of `id` among `ids`
  // (everything that shares a file with it, or with one that does).
  function shareGroup(entry, id, ids) {
    const byFile = new Map(); // file -> ids
    for (const other of new Set([...ids, id])) {
      for (const relative of filesOf(entry, other)) {
        const fileKey = relative.toLowerCase();
        if (!byFile.has(fileKey)) byFile.set(fileKey, new Set());
        byFile.get(fileKey).add(other);
      }
    }
    const group = new Set([id]);
    const queue = [id];
    while (queue.length) {
      const current = queue.pop();
      for (const relative of filesOf(entry, current)) {
        for (const other of byFile.get(relative.toLowerCase()) || []) {
          if (!group.has(other)) { group.add(other); queue.push(other); }
        }
      }
    }
    return group;
  }

  // Puts a group that shares files in again: the ones that are on are turned
  // off (newest first, so every original comes back to the right place), then
  // the wanted ones are turned on from the bottom of the list up, each one
  // over the ones below it - so the highest one's files end up in the game.
  function restack(kind, group, wanted) {
    const entry = kindOf(kind);
    const errors = [];
    const on = activeIds(entry).filter((id) => group.has(id))
      .sort((a, b) => layerOf(path.join(entry.dir, b)) - layerOf(path.join(entry.dir, a)));
    for (const id of on) {
      const message = deactivate(kind, id);
      if (message.includes(' is off, but: ')) errors.push(message);
    }
    const results = new Map();
    for (const id of orderedIds(entry).filter((other) => group.has(other) && wanted.has(other)).reverse()) {
      try {
        results.set(id, activate(kind, id, { stackOver: true }));
      } catch (error) {
        errors.push(error.message);
      }
    }
    return { errors, results };
  }

  function setActive(kind, id, active) {
    const entry = kindOf(kind);
    const folder = folderOf(entry, id); // checks the name
    const on = new Set(activeIds(entry));
    if (active === on.has(id)) return active ? `"${id}" is already on.` : `"${id}" is already off.`;
    let shares = false;
    if (active) {
      const owners = activeTargets();
      for (const relative of listFiles(folder)) {
        const { target, problem } = targetOf(entry, relative);
        if (problem) throw new Error(problem);
        const owner = owners.get(key(target));
        if (!owner) continue;
        if (owner.startsWith(`${kind}/`) && mayShare(kind, relative)) shares = true;
        else throw new Error(`${relative} is already changed by ${owner}. Turn that one off first.`);
      }
    } else {
      shares = shareGroup(entry, id, on).size > 1;
    }
    if (!shares) return active ? activate(kind, id) : deactivate(kind, id);
    const group = shareGroup(entry, id, on);
    const wanted = new Set([...group].filter((other) => on.has(other)));
    if (active) wanted.add(id); else wanted.delete(id);
    const { errors, results } = restack(kind, group, wanted);
    if (errors.length) throw new Error(errors.join(' '));
    return active ? results.get(id) : `"${id}" is off. The original files are back.`;
  }

  // Swaps one file (or moves a new one in) and records it.
  function activate(kind, id, { stackOver = false } = {}) {
    const entry = kindOf(kind);
    const folder = folderOf(entry, id);
    if (stateOf(folder)) return `"${id}" is already on.`;
    const files = listFiles(folder);
    if (!files.length) throw new Error(`"${id}" has no files.`);
    const owners = activeTargets();
    const plan = [];
    for (const relative of files) {
      const { target, problem } = targetOf(entry, relative);
      if (problem) throw new Error(problem);
      const owner = owners.get(key(target));
      if (owner && !(stackOver && owner.startsWith(`${kind}/`) && mayShare(kind, relative))) throw new Error(`${relative} is already changed by ${owner}. Turn that one off first.`);
      plan.push({ relative, target, source: path.join(folder, ...relative.split('/')) });
    }
    const statePath = path.join(folder, STATE_FILE);
    // layer: packs that share files must be turned off newest first.
    const layer = Math.max(0, ...activeIds(entry).map((other) => layerOf(path.join(entry.dir, other)))) + 1;
    const state = { active: true, kind, activatedAt: new Date().toISOString(), layer, files: [] };
    writeJson(statePath, state);
    try {
      for (const { relative, target, source } of plan) {
        const existed = fs.existsSync(target);
        if (existed) {
          const parked = `${target}${SWAP_SUFFIX}`;
          move(target, parked); // original out of the way
          move(source, target); // mod file in
          move(parked, source); // original into the mod folder
        } else {
          move(source, target);
        }
        state.files.push({ rel: relative, existed });
        writeJson(statePath, state);
      }
    } catch (error) {
      // Put back what was already swapped.
      try { deactivate(kind, id); } catch { /* reported below */ }
      throw new Error(`Turning on "${id}" failed and was undone: ${error.message}`);
    }
    return `"${id}" is on (${plan.length} file${plan.length === 1 ? '' : 's'}).`;
  }

  function deactivate(kind, id) {
    const entry = kindOf(kind);
    const folder = folderOf(entry, id);
    const statePath = path.join(folder, STATE_FILE);
    const state = stateOf(folder);
    if (!state) return `"${id}" is already off.`;
    const missing = [];
    for (const file of [...state.files].reverse()) {
      const { target, problem } = targetOf(entry, file.rel);
      if (problem) { missing.push(problem); continue; }
      const stored = path.join(folder, ...file.rel.split('/'));
      if (!fs.existsSync(target)) { missing.push(`${file.rel}: missing in the game`); continue; }
      if (file.existed) {
        if (!fs.existsSync(stored)) { missing.push(`${file.rel}: original missing in the mod folder`); continue; }
        const parked = `${target}${SWAP_SUFFIX}`;
        move(target, parked); // mod file out of the way
        move(stored, target); // original back
        move(parked, stored); // mod file back into the mod folder
      } else {
        move(target, stored);
      }
    }
    fs.rmSync(statePath, { force: true });
    if (missing.length) return `"${id}" is off, but: ${missing.join('; ')}`;
    return `"${id}" is off. The original files are back.`;
  }

  // A story level replaced from the Level Builder becomes a mod of its own:
  //   mods\Level 23 - <name>\src\story-levels\level-023.json   (+ mod.json)
  // On, the file is in the game and levels.js uses it for Level 23 (see
  // storyLevelsModule); off, the original level is back. Another mod for the
  // same level is turned off first, so the older versions stay in the mods
  // list to switch back to.
  function createStoryLevelMod({ index, packed, name, active = true }) {
    const levelIndex = Number(index);
    if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex > 9998) throw new Error('Invalid story level.');
    if (!packed || typeof packed !== 'object' || Array.isArray(packed)) throw new Error('Invalid level data.');
    const levelName = String(name || packed.n || 'Custom level').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Custom level';
    const data = JSON.stringify({ name: levelName, packed });
    if (data.length > 1024 * 1024) throw new Error('The level is too big.');
    const number = levelIndex + 1;
    const entry = kindOf('mods');
    const safeName = levelName.replace(/[<>:"/\\|?*\x00-\x1f]+/g, '').replace(/[. ]+$/, '').trim() || 'Custom level';
    let id = `Level ${number} - ${safeName}`;
    for (let copy = 2; fs.existsSync(path.join(entry.dir, id)); copy++) id = `Level ${number} - ${safeName} (${copy})`;
    const folder = path.join(entry.dir, id);
    const relative = storyLevelFile(levelIndex);
    fs.mkdirSync(path.join(folder, ...path.dirname(relative).split('/')), { recursive: true });
    fs.writeFileSync(path.join(folder, ...relative.split('/')), JSON.stringify({ name: levelName, mod: id, createdAt: new Date().toISOString(), packed }, null, 1), 'utf8');
    writeJson(path.join(folder, INFO_FILE), {
      name: `Level ${number}: ${levelName}`,
      // The game version it was made in (main.cjs MOD_GAME_VERSION), so the
      // mods menu can tell when a later update changed the story around it.
      ...(gameVersion ? { gameVersion } : {}),
      description: `Story level ${number} replaced by "${levelName}" from the Level Builder. Turn it off for the original level.`,
      author: 'Level Builder',
      storyLevel: number,
    });
    const turnedOff = [];
    if (active) {
      const target = key(path.resolve(entry.targetRoot, relative));
      const owner = activeTargets().get(target);
      if (owner) {
        const [ownerKind, ownerId] = owner.split('/');
        setActive(ownerKind, ownerId, false);
        turnedOff.push(ownerId);
      }
      activate('mods', id);
    }
    return { id, turnedOff };
  }

  // Names of the turned-on mods and packs whose mod.json says "offline": true.
  function offlineMods() {
    const names = [];
    for (const entry of Object.values(KINDS)) {
      if (!fs.existsSync(entry.dir)) continue;
      for (const dirent of fs.readdirSync(entry.dir, { withFileTypes: true })) {
        if (!dirent.isDirectory() || dirent.name.startsWith('.')) continue;
        const folder = path.join(entry.dir, dirent.name);
        if (!stateOf(folder)) continue;
        const info = readJson(path.join(folder, INFO_FILE), {});
        if (info.offline === true) names.push(String(info.name || dirent.name));
      }
    }
    return names.sort((a, b) => a.localeCompare(b));
  }

  // ---- updates (mod.json "updateUrl" -> version.json) ----------------------
  const updateChecks = new Map(); // "kind/id" -> { time, result }
  const updating = new Set();

  // Asks the mod's version.json whether there is a newer version.
  // → { current, latest, available, download, notes }
  async function checkUpdate(kind, id, { force = false } = {}) {
    const entry = kindOf(kind);
    const folder = folderOf(entry, id);
    const info = readJson(path.join(folder, INFO_FILE), {});
    const url = updateUrlOf(info);
    if (!url) throw new Error('This mod has no update link.');
    const key = `${kind}/${id}`;
    const cached = updateChecks.get(key);
    if (!force && cached && Date.now() - cached.time < UPDATE_CHECK_CACHE_MS && cached.url === url) return cached.result;
    const remote = parseVersionFile(await download(url, MAX_VERSION_FILE_BYTES));
    const current = String(info.version || '');
    const result = {
      current,
      latest: remote.version,
      available: compareVersions(remote.version, current) > 0,
      download: remote.download,
      downloadHost: new URL(remote.download).host,
      notes: remote.notes,
    };
    updateChecks.set(key, { time: Date.now(), url, result });
    return result;
  }

  // Downloads the newest version and puts it in place of the mod's files.
  // A mod that is on is turned off first (its originals go back into the
  // game) and on again afterwards. The old files are kept until the new
  // ones are in place, so a failed update leaves the mod as it was.
  async function update(kind, id) {
    const key = `${kind}/${id}`;
    if (updating.has(key)) throw new Error('This mod is already being updated.');
    updating.add(key);
    const entry = kindOf(kind);
    const folder = folderOf(entry, id);
    const staging = path.join(entry.dir, `.update-${id}`);
    const previous = path.join(entry.dir, `.previous-${id}`);
    try {
      const check = await checkUpdate(kind, id, { force: true });
      if (!check.available) return `"${id}" is already up to date (v${check.current || '?'}).`;
      const files = unpackModZip(await download(check.download, MAX_DOWNLOAD_BYTES));
      // Every file has to be allowed before anything is touched.
      for (const relative of Object.keys(files)) {
        if (!relative.includes('/') && ownFiles({}).has(relative.toLowerCase())) continue; // mod.json, icon
        const { problem } = targetOf(entry, relative);
        if (problem) throw new Error(`The new version can't be used: ${problem}`);
      }
      fs.rmSync(staging, { recursive: true, force: true });
      for (const [relative, data] of Object.entries(files)) {
        const target = path.join(staging, ...relative.split('/'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, data);
      }
      const wasOn = Boolean(stateOf(folder));
      if (wasOn) setActive(kind, id, false);
      fs.rmSync(previous, { recursive: true, force: true });
      fs.renameSync(folder, previous);
      try {
        fs.renameSync(staging, folder);
      } catch (error) {
        fs.renameSync(previous, folder); // back to the old files
        throw error;
      }
      fs.rmSync(previous, { recursive: true, force: true });
      updateChecks.delete(key);
      const version = readJson(path.join(folder, INFO_FILE), {}).version || check.latest;
      if (!wasOn) return `"${id}" was updated to v${version}.`;
      try {
        setActive(kind, id, true);
        return `"${id}" was updated to v${version} and turned on again.`;
      } catch (error) {
        return `"${id}" was updated to v${version}, but could not be turned on again: ${error.message}`;
      }
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
      updating.delete(key);
    }
  }

  // ---- the mod loader itself ------------------------------------------------
  // main.cjs MOD_LOADER_UPDATE_URL → a version.json like a mod's, whose
  // "download" is a loader zip.
  const loaderUrl = httpsUrl(loaderUpdateUrl);
  let loaderCheck = null; // { time, result }

  function loaderInfo() {
    return { version: loaderVersion, updateHost: loaderUrl ? new URL(loaderUrl).host : '' };
  }

  async function checkLoaderUpdate({ force = false } = {}) {
    if (!loaderUrl) throw new Error('Mano-Loader has no update link (MOD_LOADER_UPDATE_URL in electron/main.cjs).');
    if (!force && loaderCheck && Date.now() - loaderCheck.time < UPDATE_CHECK_CACHE_MS) return loaderCheck.result;
    const remote = parseVersionFile(await download(loaderUrl, MAX_VERSION_FILE_BYTES));
    const result = {
      current: loaderVersion,
      latest: remote.version,
      available: compareVersions(remote.version, loaderVersion) > 0,
      download: remote.download,
      downloadHost: new URL(remote.download).host,
      notes: remote.notes,
    };
    loaderCheck = { time: Date.now(), result };
    return result;
  }

  // Puts the new loader files in place. The current ones are copied to
  // <game folder>\.modloader-previous first; if writing fails halfway, they
  // are put back. Takes effect after a restart.
  function installLoader({ version, files }) {
    const backup = path.join(gameRoot, LOADER_BACKUP);
    fs.rmSync(backup, { recursive: true, force: true });
    for (const relative of Object.keys(files)) {
      const target = path.join(appRoot, ...relative.split('/'));
      if (!fs.existsSync(target)) continue;
      const saved = path.join(backup, ...relative.split('/'));
      fs.mkdirSync(path.dirname(saved), { recursive: true });
      fs.copyFileSync(target, saved);
    }
    const written = [];
    try {
      for (const [relative, data] of Object.entries(files)) {
        const target = path.join(appRoot, ...relative.split('/'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(`${target}.loader-new`, data);
      }
      for (const relative of Object.keys(files)) {
        const target = path.join(appRoot, ...relative.split('/'));
        fs.renameSync(`${target}.loader-new`, target);
        written.push(relative);
      }
    } catch (error) {
      for (const relative of Object.keys(files)) {
        const target = path.join(appRoot, ...relative.split('/'));
        fs.rmSync(`${target}.loader-new`, { force: true });
        const saved = path.join(backup, ...relative.split('/'));
        if (written.includes(relative) && fs.existsSync(saved)) fs.copyFileSync(saved, target);
      }
      throw new Error(`Installing Mano-Loader failed and was undone: ${error.message}`);
    }
    return `Mano-Loader v${version} is installed. Restart the game to use it.`;
  }

  async function updateLoader() {
    const check = await checkLoaderUpdate({ force: true });
    if (!check.available) return `Mano-Loader is up to date (v${loaderVersion}).`;
    const zip = readLoaderZip(await download(check.download, MAX_DOWNLOAD_BYTES));
    if (compareVersions(zip.version, check.latest) !== 0) throw new Error(`The download holds v${zip.version}, not v${check.latest}.`);
    loaderCheck = null;
    return installLoader(zip);
  }

  return {
    loaderInfo,
    checkLoaderUpdate,
    updateLoader,
    list,
    offlineMods,
    checkUpdate,
    update,
    setActive,
    folder: (kind) => kindOf(kind).dir,
    createStoryLevelMod,
    storyLevelsModule: () => storyLevelsModule(appRoot),
    setOrder,
    injectModScripts: (html) => injectModScripts(appRoot, html, scriptRanks()),
  };
}

// ---- updates: helpers -------------------------------------------------------
// mod.json   "updateUrl": "https://example.com/my-mod/version.json"
// version.json  { "version": "1.3.0", "download": "https://example.com/my-mod/my-mod-1.3.0.zip",
//                 "notes": "What changed (optional)" }
// The zip holds the mod folder's files: mod.json at its top, or inside one
// folder (also "mods/<Mod name>/..."); the shallowest mod.json marks the mod.
const UPDATE_TIMEOUT_MS = 20000;
const UPDATE_CHECK_CACHE_MS = 10 * 60 * 1000;
const MAX_VERSION_FILE_BYTES = 64 * 1024;
const MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 500 * 1024 * 1024;
const MAX_ZIP_FILES = 20000;

// Only https addresses (a mod update runs code in the game).
function httpsUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function updateUrlOf(info) {
  return httpsUrl(info?.updateUrl);
}

// "1.10.0" > "1.9.2"; numbers are compared part by part, a missing part is 0.
function compareVersions(a, b) {
  const parts = (value) => (String(value || '').match(/\d+/g) || []).map(Number);
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const difference = (x[i] || 0) - (y[i] || 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

// Fetches a file over https with a time and size limit. → Buffer
async function download(url, maxBytes) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPDATE_TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetch(url, { signal: controller.signal, redirect: 'follow', cache: 'no-store' });
    } catch (error) {
      throw new Error(error.name === 'AbortError' ? 'The update server did not answer in time.' : `The update server could not be reached (${new URL(url).host}).`);
    }
    if (!httpsUrl(response.url || url)) throw new Error('The update link must be an https address.');
    if (!response.ok) throw new Error(`The update server answered ${response.status}.`);
    const declared = Number(response.headers.get('content-length'));
    if (declared > maxBytes) throw new Error('The download is too big.');
    const chunks = [];
    let total = 0;
    for await (const chunk of response.body) {
      total += chunk.length;
      if (total > maxBytes) {
        controller.abort();
        throw new Error('The download is too big.');
      }
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } finally {
    clearTimeout(timer);
  }
}

function parseVersionFile(buffer) {
  let data;
  try {
    data = JSON.parse(buffer.toString('utf8').replace(/^﻿/, ''));
  } catch {
    throw new Error('The version file is not valid JSON.');
  }
  const version = typeof data?.version === 'string' || typeof data?.version === 'number' ? String(data.version).trim() : '';
  if (!version) throw new Error('The version file has no "version".');
  const downloadUrl = httpsUrl(data.download || data.url);
  if (!downloadUrl) throw new Error('The version file has no https "download" link.');
  return { version, download: downloadUrl, notes: typeof data.notes === 'string' ? data.notes.slice(0, 500) : '' };
}

// A small zip reader (stored and deflated entries, as Windows, 7-Zip and
// WinRAR write them). → { "relative/path": Buffer } of the mod's files.
function unpackModZip(buffer) {
  return unpackZip(buffer, (entries, fail) => {
    const modJsons = entries.filter((entry) => entry.name.split('/').pop().toLowerCase() === INFO_FILE)
      .sort((a, b) => a.name.split('/').length - b.name.split('/').length);
    if (!modJsons.length) fail('The download has no mod.json.');
    const root = modJsons[0].name.split('/').slice(0, -1).join('/');
    return root ? `${root}/` : '';
  });
}

// rootOf(entries, fail) → the folder prefix ('' or "folder/") the files are
// taken from, relative to it.
function unpackZip(buffer, rootOf) {
  const fail = (message) => { throw new Error(message); };
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) fail('The download is not a valid zip file.');
  const count = buffer.readUInt16LE(end + 10);
  let pointer = buffer.readUInt32LE(end + 16);
  if (count === 0xffff || pointer === 0xffffffff) fail('Unsupported zip file (zip64).');
  if (count > MAX_ZIP_FILES) fail('The zip file has too many files.');
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (pointer + 46 > buffer.length || buffer.readUInt32LE(pointer) !== 0x02014b50) fail('The download is not a valid zip file.');
    const flags = buffer.readUInt16LE(pointer + 8);
    const method = buffer.readUInt16LE(pointer + 10);
    const compressedSize = buffer.readUInt32LE(pointer + 20);
    const size = buffer.readUInt32LE(pointer + 24);
    const nameLength = buffer.readUInt16LE(pointer + 28);
    const extraLength = buffer.readUInt16LE(pointer + 30);
    const commentLength = buffer.readUInt16LE(pointer + 32);
    const localOffset = buffer.readUInt32LE(pointer + 42);
    const name = buffer.subarray(pointer + 46, pointer + 46 + nameLength).toString(flags & 0x800 ? 'utf8' : 'latin1').replace(/\\/g, '/');
    pointer += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue; // folder
    if (flags & 1) fail('Unsupported zip file (encrypted).');
    if (method !== 0 && method !== 8) fail('Unsupported zip file (unknown compression).');
    const parts = name.split('/');
    if (name.startsWith('/') || /^[a-zA-Z]:/.test(name) || parts.some((part) => part === '..' || part === '')) fail(`Unsafe path in the zip file: ${name}`);
    entries.push({ name, method, compressedSize, size, localOffset });
  }
  const prefix = rootOf(entries, fail);
  const files = {};
  let total = 0;
  for (const entry of entries) {
    if (!entry.name.startsWith(prefix)) continue;
    const relative = entry.name.slice(prefix.length);
    if (relative === STATE_FILE || relative.endsWith(SWAP_SUFFIX)) continue;
    total += entry.size;
    if (total > MAX_UNPACKED_BYTES) fail('The download is too big.');
    const local = entry.localOffset;
    if (local + 30 > buffer.length || buffer.readUInt32LE(local) !== 0x04034b50) fail('The download is not a valid zip file.');
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const raw = buffer.subarray(start, start + entry.compressedSize);
    const data = entry.method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, entry.size) });
    if (data.length !== entry.size) fail('The download is not a valid zip file.');
    files[relative] = data;
  }
  return files;
}

// ---- mod loader updates -------------------------------------------------------
// The mod loader's own files (relative to resources\app). A loader update zip
// holds them like the loader zip: resources/app/electron/main.cjs, ... (or
// electron/main.cjs, ... at its top, or inside one folder). Other files in
// the zip are ignored.
const LOADER_FILES = ['electron/main.cjs', 'electron/mods.cjs', 'src/mods.html', 'src/mods-ui.js'];
const LOADER_BACKUP = '.modloader-previous'; // in the game folder: the files before the last update

function loaderVersionOf(source) {
  const match = /const MOD_LOADER_VERSION = ['"]([^'"]+)['"]/.exec(source);
  return match ? match[1] : '';
}

// → { version, files: { "electron/main.cjs": Buffer, ... } }; checked: all
// four files there, a version in main.cjs, and no syntax error in the two
// .cjs files (a broken main.cjs would stop the game from starting).
function readLoaderZip(buffer) {
  const files = unpackZip(buffer, (entries, fail) => {
    const mains = entries.filter((entry) => entry.name === 'electron/main.cjs' || entry.name.endsWith('/electron/main.cjs'))
      .sort((a, b) => a.name.split('/').length - b.name.split('/').length);
    if (!mains.length) fail('This zip has no Mano-Loader (electron/main.cjs is missing).');
    return mains[0].name.slice(0, -'electron/main.cjs'.length);
  });
  const picked = {};
  for (const relative of LOADER_FILES) {
    if (!files[relative]) throw new Error(`This zip has no Mano-Loader (${relative} is missing).`);
    picked[relative] = files[relative];
  }
  const version = loaderVersionOf(picked['electron/main.cjs'].toString('utf8'));
  if (!version) throw new Error('Mano-Loader in this zip has no version (MOD_LOADER_VERSION).');
  for (const relative of ['electron/main.cjs', 'electron/mods.cjs']) {
    try {
      new vm.Script(`(function (exports, require, module, __filename, __dirname) {${picked[relative].toString('utf8')}\n})`, { filename: relative });
    } catch (error) {
      throw new Error(`${relative} in this zip is broken: ${error.message}`);
    }
  }
  return { version, files: picked };
}

// MOD SCRIPTS: a mod can bring its own script as src\mod-scripts\<name>.js
// instead of replacing a game file. The loader adds every such script to the
// game page (index.html), after the game's own scripts, so several mods can
// each add one without getting in each other's way.
function modScriptNames(appRoot) {
  try {
    return fs.readdirSync(path.join(appRoot, 'src', 'mod-scripts'))
      .filter((name) => /^[\w.-]+\.js$/.test(name))
      .sort();
  } catch {
    return [];
  }
}

function injectModScripts(appRoot, html, ranks = new Map()) {
  const rank = (name) => ranks.get(name) ?? Infinity;
  const tags = modScriptNames(appRoot)
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((name) => `<script type="module" src="mod-scripts/${name}"></script>`)
    .join('\n');
  if (!tags) return html;
  const end = html.lastIndexOf('</body>');
  return end >= 0 ? `${html.slice(0, end)}${tags}\n${html.slice(end)}` : `${html}\n${tags}\n`;
}

// Where a story level's replacement lives, relative to resources\app.
function storyLevelFile(levelIndex) {
  return `src/story-levels/level-${String(levelIndex + 1).padStart(3, '0')}.json`;
}

// The JS module the game imports as story-levels/index.js: every
// level-NNN.json that a mod has put into src\story-levels right now.
// (The file of that name on disk is an empty stand-in for a browser.)
function storyLevelsModule(appRoot) {
  const dir = path.join(appRoot, 'src', 'story-levels');
  const levels = {};
  let files = [];
  try {
    files = fs.readdirSync(dir);
  } catch {
    // no story levels replaced
  }
  for (const file of files) {
    const match = /^level-(\d{1,4})\.json$/i.exec(file);
    if (!match) continue;
    const data = readJson(path.join(dir, file), null);
    if (!data || !data.packed || typeof data.packed !== 'object') continue;
    levels[Number(match[1]) - 1] = { packed: data.packed, name: String(data.name || ''), mod: String(data.mod || '') };
  }
  return `// Generated by electron/mods.cjs from src/story-levels/level-NNN.json.\nexport const STORY_LEVEL_MODS = ${JSON.stringify(levels)};\n`;
}

// The IPC routes for the mod window (mods-preload.cjs). Only pages from the
// game's own mods.html may call them.
function registerModIpc(ipcMain, { manager, shell, app }) {
  const allowed = (event) => {
    try {
      return new URL(event.senderFrame?.url || event.sender.getURL()).pathname === '/mods.html';
    } catch {
      return false;
    }
  };
  const handle = (channel, run) => ipcMain.handle(channel, async (event, ...args) => {
    if (!allowed(event)) return { ok: false, error: 'Not allowed.' };
    try {
      return { ok: true, value: await run(...args) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });
  handle('mods:list', (kind) => manager.list(kind));
  handle('mods:setActive', (kind, id, active) => manager.setActive(kind, id, Boolean(active)));
  handle('mods:openFolder', async (kind) => {
    const message = await shell.openPath(manager.folder(kind));
    if (message) throw new Error(message);
    return true;
  });
  handle('mods:restart', () => {
    app.relaunch();
    app.exit(0);
    return true;
  });
}

module.exports = { createModManager, registerModIpc, PROTECTED, compareVersions, unpackModZip, readLoaderZip, isTranslationFile };

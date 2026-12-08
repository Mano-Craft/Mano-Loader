// MOD MANAGER menu. electron/main.cjs shows it inside the game window (an
// iframe over the game; main menu buttons, the menu key M) and answers its requests on
// app://game/__mods/... (list, set-active, open-folder, restart).
// Translated by the game's own i18n.js: same app:// origin, so it reads the
// language the player picked in the game.
// Loaded on the side: i18n.js is a normal game file a mod may change, and the
// mods window has to work even if that breaks it (then it stays in English).
try {
  const { initI18n } = await import('./i18n.js');
  initI18n();
} catch (error) {
  console.warn('Mods window: no translations.', error);
}
// The mod manager's routes in electron/main.cjs. → { ok, value | error }
async function request(path, body) {
  let response;
  try {
    response = await fetch(path, body === undefined ? { cache: 'no-store' } : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await response.json();
  } catch {
    return { ok: false, error: 'The mod manager only works in the desktop game.' };
  }
}
const host = {
  list: (kind) => request(`__mods/list?kind=${encodeURIComponent(kind)}`),
  setActive: (kind, id, active) => request('__mods/set-active', { kind, id, active }),
  setOrder: (kind, order) => request('__mods/set-order', { kind, order }),
  checkUpdate: (kind, id, force) => request('__mods/check-update', { kind, id, force }),
  update: (kind, id) => request('__mods/update', { kind, id }),
  openFolder: (kind) => request('__mods/open-folder', { kind }),
  restart: () => request('__mods/restart', {}),
  loaderCheck: (force) => request('__mods/loader-check', { force }),
  loaderUpdate: () => request('__mods/loader-update', {}),
  gameUpdate: () => request('__mods/game-update', {}),
  setOffline: (offline) => request('__mods/set-offline', { offline }),
  setCommunity: (community) => request('__mods/set-community', { community }),
};
const embedded = window.parent !== window;
const params = new URLSearchParams(location.search);
let kind = params.get('kind') === 'textures' ? 'textures' : 'mods';
// The key that opens the menu (electron/main.cjs MOD_MENU_KEY), for the help text.
const menuKey = (params.get('key') || 'M').toUpperCase().slice(0, 12);
let changed = false;
let currentGameVersion = '';
let reordering = false; // "Reorder" pressed: cards show a ≡ handle to drag them
const updateResults = new Map(); // "kind/id" -> result of the last update check
let loaderResult = null; // { result } or { error } of the mod loader's update check

const $ = (id) => document.getElementById(id);
const el = (tag, className = '', text = '') => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};
// Names, descriptions and paths from the mod folders stay as written.
const raw = (tag, className, text) => {
  const element = el(tag, className, text);
  element.setAttribute('translate', 'no');
  return element;
};

// The help text: each line its own element, so the game's translator sees
// whole sentences and labels (paths stay as they are in <code>).
const INFO = {
  mods: {
    mirror: 'resources\\app',
    example: 'MyMod\\src\\levels.js',
    sentences: [
      'Turning a mod on swaps its files with the game\'s (the originals wait in the mod folder); turning it off swaps them back.',
      'Mano-Loader\'s own files can\'t be swapped.',
      'Two mods can\'t change the same file, except translation files (like i18n.js): there the higher mod wins.',
      'Icon: icon.png in the folder (optional).',
      'mod.json: "version" is the mod\'s version, "gameVersion" the game version it was made for.',
      'Order: press "Reorder", then drag a mod by its ≡ handle; mod scripts load from top to bottom.',
      'Updates: "updateUrl" in mod.json points to a version.json with "version", "gameVersion" and "download" (a .zip); an update for another game version is not downloaded.',
      `${menuKey} opens this menu anywhere in the game (${menuKey} or Esc closes it).`,
    ],
  },
  textures: {
    mirror: 'resources\\app\\src\\assets',
    example: 'MyPack\\player\\toastsprite.png',
    sentences: [
      'Turning a pack on swaps its files with the game\'s (the originals wait in the pack folder); turning it off swaps them back.',
      'Icon: icon.png in the folder (optional).',
      'mod.json: "version" is the mod\'s version, "gameVersion" the game version it was made for.',
      'Order: press "Reorder", then drag a pack by its ≡ handle. If two packs change the same file, the higher one wins.',
      'Updates: "updateUrl" in mod.json points to a version.json with "version", "gameVersion" and "download" (a .zip); an update for another game version is not downloaded.',
      `${menuKey} opens this menu anywhere in the game (${menuKey} or Esc closes it).`,
    ],
  },
};

function renderInfo(folder) {
  const info = INFO[kind];
  const box = $('info');
  box.replaceChildren();
  const lines = [['Folder:', folder], ['Files mirror:', info.mirror], ['Example:', info.example]];
  if (currentGameVersion) lines.unshift(['Game version:', currentGameVersion]);
  for (const [label, value] of lines) {
    const line = el('div');
    line.append(el('span', '', label), ' ', raw('code', '', value));
    box.appendChild(line);
  }
  for (const sentence of info.sentences) box.appendChild(el('div', '', sentence));
}

// Online / offline. The Online switch (saved by electron/main.cjs) and mods
// with "offline": true in their mod.json (they keep the game offline while
// they are on). Decided when the game starts, so a change shows "after a
// restart".
function renderOffline(data) {
  const box = $('offline');
  box.replaceChildren();
  const now = data.offlineNow || [];
  const next = data.offlineNext || [];
  const switchNow = Boolean(data.offlineSwitch);
  const switchNext = Boolean(data.offlineSwitchNext);

  // A turned-on mod with "offline": true keeps the game offline anyway: the
  // Online switch is greyed out (off) until that mod is turned off.
  const locked = next.length > 0;
  const shownOff = switchNext || locked;
  const row = el('div', 'online-row');
  const toggle = el('button', `switch${shownOff ? '' : ' on'}`);
  toggle.type = 'button';
  toggle.disabled = locked;
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-checked', String(!shownOff));
  toggle.appendChild(el('span', 'knob'));
  toggle.onclick = async () => {
    toggle.disabled = true;
    try {
      await call('setOffline', !switchNext);
      changed = true;
      $('restart').hidden = false;
      render();
    } catch (error) {
      notice(error.message, true);
      toggle.disabled = locked;
    }
  };
  // A disabled button gets no mouse events (and no native tooltip), so the
  // reason shows in a tooltip of its own around it.
  let control = toggle;
  if (locked) {
    control = el('span', 'switch-wrap');
    control.tabIndex = 0;
    const tip = el('span', 'switch-tip', `Online can't be turned on: these mods keep the game offline: ${next.join(', ')}. Turn them off first.`);
    tip.setAttribute('role', 'tooltip');
    control.append(toggle, tip);
  }
  row.append(control, el('span', 'online-label', shownOff ? 'Online: off' : 'Online: on'), el('span', 'online-hint', 'Steam login, online servers and the normal save'));
  box.appendChild(row);
  // Community levels offline only matters for an offline run: hidden when the
  // game plays online (from the next start).
  if (shownOff) box.appendChild(communitySwitch(data));

  const offNow = switchNow || now.length > 0;
  const offNext = switchNext || next.length > 0;
  // Online runs use the normal game's save, offline runs the copy's own one (main.cjs).
  box.appendChild(el('div', 'save-now', offNow
    ? 'Save: the mod save (offline). Your normal save is not touched.'
    : 'Save: your normal Toast Flipper save (online).'));
  if (data.communityNow) box.appendChild(el('div', 'save-now', 'Community levels can be loaded now. Times, ghosts, likes and the cloud save stay blocked.'));
  if (offNow) {
    box.appendChild(el('div', 'offline-now', switchNow
      ? 'Online is off right now.'
      : `Online is off: these mods are on: ${now.join(', ')}.`));
  }
  if (!switchNext && next.length) {
    box.appendChild(el('div', 'offline-next', `After a restart, online will be off (because of: ${next.join(', ')}).`));
  } else if (offNext !== offNow) {
    box.appendChild(el('div', 'offline-next', offNext ? 'After a restart, online will be off.' : 'After a restart, online will be on again.'));
  }
}

// Offline, but community levels may be loaded (main.cjs OFFLINE_COMMUNITY):
// only the level loading reaches the server, no times or ghosts are sent.
function communitySwitch(data) {
  const next = Boolean(data.communitySwitchNext);
  const row = el('div', 'online-row');
  const toggle = el('button', `switch${next ? ' on' : ''}`);
  toggle.type = 'button';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-checked', String(next));
  toggle.appendChild(el('span', 'knob'));
  toggle.onclick = async () => {
    toggle.disabled = true;
    try {
      await call('setCommunity', !next);
      changed = true;
      $('restart').hidden = false;
      render();
    } catch (error) {
      notice(error.message, true);
      toggle.disabled = false;
    }
  };
  row.append(toggle, el('span', 'online-label', next ? 'Community levels offline: on' : 'Community levels offline: off'),
    el('span', 'online-hint', 'Offline: play community levels. No times, ghosts or likes are sent.'));
  if (Boolean(data.communitySwitch) !== next) row.appendChild(el('span', 'online-hint', 'After a restart.'));
  return row;
}

function notice(text, bad = false) {
  const box = $('notice');
  box.textContent = text;
  box.className = bad ? 'notice bad' : 'notice';
}

async function call(method, ...args) {
  const result = await host[method](...args);
  if (!result?.ok) throw new Error(result?.error || 'Something went wrong.');
  return result.value;
}

function card(item) {
  const box = el('div', `card${item.active ? ' active' : ''}${reordering ? ' reordering' : ''}`);
  box.dataset.id = item.id;
  // Icon from the mod folder (icon.png or mod.json "icon"), else a placeholder.
  const icon = el('div', 'icon');
  if (item.icon) {
    const image = el('img');
    image.src = item.icon;
    image.alt = '';
    icon.appendChild(image);
  } else {
    icon.textContent = kind === 'mods' ? '🧩' : '🎨';
  }
  box.appendChild(icon);
  const text = el('div');
  // Mods the Level Builder made for a replaced story level ("Level 23: <name>"):
  // "Level 23" and the description are the game's words and get translated,
  // the level's name doesn't. Every other mod is shown as its author wrote it.
  const generated = item.author === 'Level Builder';
  const storyName = generated ? /^Level (\d+): (.+)$/.exec(item.name) : null;
  if (storyName) {
    const name = el('div', 'name');
    name.append(el('span', '', `Level ${storyName[1]}`), raw('span', '', `: ${storyName[2]}`));
    text.appendChild(name);
  } else {
    text.appendChild(raw('div', 'name', item.name));
  }
  // mod.json "version" (the mod's own) and "gameVersion" (the game it was made for).
  const gameVersions = item.gameVersions || [];
  const details = [
    item.version && `v${item.version}`,
    gameVersions.length && `for game version ${gameVersions.join(', ')}`,
    item.author && `by ${item.author}`,
    `${item.fileCount} file${item.fileCount === 1 ? '' : 's'}`,
    item.active ? 'ON' : 'off',
    item.offline && 'turns online off',
  ].filter(Boolean).join(' · ');
  text.appendChild(el('div', 'meta', details));
  if (item.gameVersionMatch === false && currentGameVersion) {
    text.appendChild(el('div', 'warn', `Made for game version ${gameVersions.join(', ')}; this game is ${currentGameVersion}.`));
  }
  if (item.description) text.appendChild((generated ? el : raw)('div', 'meta', item.description));
  box.appendChild(text);

  const toggle = el('button', item.active ? 'off' : '', item.active ? 'Turn off' : 'Turn on');
  toggle.type = 'button';
  toggle.disabled = !item.active && item.problems.length > 0;
  toggle.onclick = async () => {
    toggle.disabled = true;
    try {
      notice(await call('setActive', kind, item.id, !item.active));
      changed = true;
      $('restart').hidden = false;
    } catch (error) {
      notice(error.message, true);
    }
    render();
  };
  // Update line under the details: filled in by checkUpdates() after the list is drawn.
  const updateLine = el('div', 'update');
  updateLine.dataset.id = item.id;
  if (item.updateHost) text.appendChild(updateLine);

  // Right column: the switch (and the update button), or in "Reorder" mode the ≡ handle.
  const side = el('div', 'side');
  if (reordering) {
    side.appendChild(dragHandle(box));
  } else {
    side.appendChild(toggle);
    if (item.updateHost) {
      const updateButton = el('button', 'update-button', 'Update');
      updateButton.type = 'button';
      updateButton.hidden = true;
      updateButton.dataset.id = item.id;
      updateButton.onclick = () => runUpdate(item, updateButton);
      side.appendChild(updateButton);
    }
  }
  box.appendChild(side);

  if (reordering) return box; // compact while sorting: no problems or file list
  if (item.problems.length) {
    const problems = el('ul', 'problems');
    for (const problem of item.problems.slice(0, 20)) problems.appendChild(el('li', '', problem));
    box.appendChild(problems);
  }
  if (item.files.length) {
    const fileList = el('details');
    fileList.appendChild(el('summary', '', 'Files'));
    const list = el('ul');
    for (const file of item.files) list.appendChild(raw('li', '', file));
    fileList.appendChild(list);
    box.appendChild(fileList);
  }
  return box;
}

async function render() {
  for (const tab of document.querySelectorAll('.tab')) tab.classList.toggle('on', tab.dataset.kind === kind);
  document.querySelector('h1').textContent = kind === 'mods' ? 'Mods' : 'Texture Packs';
  const list = $('list');
  let data;
  try {
    data = await call('list', kind);
  } catch (error) {
    $('info').replaceChildren();
    list.replaceChildren();
    notice(error.message, true);
    return;
  }
  currentGameVersion = data.gameVersion || '';
  renderInfo(data.folder);
  renderOffline(data);
  renderLoader(data.loader);
  list.replaceChildren();
  if (!data.items.length) {
    list.appendChild(el('div', 'empty', kind === 'mods'
      ? 'No mods yet. Press "Open folder" and put each mod in its own folder there.'
      : 'No texture packs yet. Press "Open folder" and put each pack in its own folder there.'));
  }
  for (const item of data.items) list.appendChild(card(item));
  $('reorder').textContent = reordering ? 'Done' : 'Reorder';
  $('reorder').classList.toggle('on', reordering);
  $('reorder').hidden = data.items.length < 2 && !reordering;
  if (!reordering) checkUpdates(data.items);
}

// ---- updates -----------------------------------------------------------------

// Shows the last known result of an update check in a card.
function showUpdate(id, result, error) {
  const line = document.querySelector(`.update[data-id="${CSS.escape(id)}"]`);
  const button = document.querySelector(`.update-button[data-id="${CSS.escape(id)}"]`);
  if (!line) return;
  line.className = 'update';
  if (error) {
    line.textContent = `Update check failed: ${error}`;
    line.classList.add('bad');
  } else if (!result) {
    line.textContent = 'Checking for updates…';
  } else if (result.needsGameUpdate) {
    // Made for another game version: not downloaded until the game is updated.
    line.textContent = `Update v${result.latest} needs a new game version (you have ${result.game}). Update the game first.`;
    line.classList.add('bad');
    if (result.notes) line.title = result.notes;
  } else if (result.available) {
    line.textContent = `Update available: v${result.latest}`;
    line.classList.add('new');
    if (result.notes) line.title = result.notes;
  } else {
    line.textContent = 'Up to date';
  }
  if (button) {
    button.hidden = !result?.available || Boolean(result?.needsGameUpdate);
    button.title = result?.available ? `${result.downloadHost}` : '';
  }
}

// Asks every mod with an update link, one after the other (results are
// cached here and in the mod manager, so reopening the menu is quick).
async function checkUpdates(items) {
  for (const item of items.filter((entry) => entry.updateHost)) {
    const key = `${kind}/${item.id}`;
    const known = updateResults.get(key);
    if (known && known.version === item.version) {
      showUpdate(item.id, known.result, known.error);
      continue;
    }
    showUpdate(item.id, null);
    try {
      const result = await call('checkUpdate', kind, item.id, false);
      updateResults.set(key, { version: item.version, result });
      showUpdate(item.id, result);
    } catch (error) {
      updateResults.set(key, { version: item.version, error: error.message });
      showUpdate(item.id, null, error.message);
    }
  }
}

async function runUpdate(item, button) {
  button.disabled = true;
  button.textContent = 'Updating…';
  try {
    notice(await call('update', kind, item.id));
    updateResults.delete(`${kind}/${item.id}`);
    // Only a mod that is on has new files in the game: a restart loads them.
    // One that was off just has them in its folder until it is turned on.
    if (item.active) {
      changed = true;
      $('restart').hidden = false;
    }
  } catch (error) {
    notice(error.message, true);
  }
  render();
}

// ---- the mod loader itself ------------------------------------------------------

// The bar "Mod loader v1.2 · Update available: v1.3 · Update": only shown
// when main.cjs MOD_LOADER_UPDATE_URL names a newer version.
function renderLoader(loader) {
  const box = $('loader');
  const show = () => {
    box.replaceChildren();
    const result = loaderResult?.result;
    box.hidden = !result?.available;
    if (box.hidden) return;
    box.appendChild(el('span', '', `Mano-Loader v${loader.version || '?'}`));
    const line = el('span', 'update new', `Update available: v${result.latest}`);
    line.title = result.notes || '';
    box.append(line, el('span', 'spacer'));
    if (result.needsGameUpdate) {
      showGameUpdate(box, result);
      return;
    }
    const update = el('button', 'update-button', 'Update');
    update.type = 'button';
    update.title = result.downloadHost || '';
    update.onclick = () => loaderAction(update, 'loaderUpdate');
    box.appendChild(update);
  };
  if (!loader?.updateHost) {
    box.hidden = true;
    return;
  }
  show();
  if (loaderResult) return;
  call('loaderCheck', false)
    .then((result) => { loaderResult = { result }; })
    .catch(() => { loaderResult = { error: true }; }) // no bar when the check fails
    .then(show);
}

// The new Mano-Loader is made for a newer game version: update the game in
// Steam, then one button copies the new game files here and installs it.
function showGameUpdate(box, result) {
  const steam = result.steam || {};
  const ready = steam.found && !steam.sameFolder;
  const update = el('button', 'update-button', 'Update game & Mano-Loader');
  update.type = 'button';
  update.disabled = !ready;
  update.onclick = () => gameUpdateAction(update);
  box.appendChild(update);
  const steps = el('div', 'steps');
  steps.appendChild(el('div', 'bad', `Mano-Loader v${result.latest} needs a new game version. This game is version ${result.game}.`));
  steps.appendChild(el('div', '', '1. Close the game and update Toast Flipper in Steam.'));
  steps.appendChild(el('div', '', `2. Start this game again and click "Update game & Mano-Loader": the new game files are copied from Steam and Mano-Loader v${result.latest} is installed.`));
  steps.appendChild(el('div', '', 'The mods are turned off for this and turned on again if they are made for the new game version.'));
  if (!steam.found) steps.appendChild(el('div', 'bad', 'Toast Flipper was not found in Steam. Set MOD_STEAM_FOLDER in electron/main.cjs to the game\'s Steam folder.'));
  else if (steam.sameFolder) steps.appendChild(el('div', 'bad', 'Mano-Loader runs in the Steam folder of the game itself: update the game in Steam, then install Mano-Loader again.'));
  else {
    const where = el('div', 'path', `Steam: ${steam.folder}${steam.version ? ` (package.json ${steam.version})` : ''}`);
    where.setAttribute('translate', 'no');
    steps.appendChild(where);
  }
  box.appendChild(steps);
}

async function gameUpdateAction(button) {
  button.disabled = true;
  button.textContent = 'Updating…';
  try {
    const { message, restarting } = await call('gameUpdate');
    notice(message);
    loaderResult = { result: { available: false } };
    renderLoader({});
    changed = true;
    if (!restarting) $('restart').hidden = false;
    render();
  } catch (error) {
    notice(error.message, true);
    button.disabled = false;
    button.textContent = 'Update game & Mano-Loader';
  }
}

async function loaderAction(button, method) {
  button.disabled = true;
  try {
    const message = await call(method);
    notice(message);
    loaderResult = { result: { available: false } }; // installed: the bar goes away
    renderLoader({});
    changed = true;
    $('restart').hidden = false;
  } catch (error) {
    notice(error.message, true);
  }
  button.disabled = false;
}

// ---- reordering ----------------------------------------------------------------

// The ≡ handle: hold it and the card sticks to the mouse. It follows the
// pointer smoothly while the other cards slide out of its way; letting go
// drops it into the free slot and saves the new order.
function dragHandle(cardElement) {
  const handle = el('div', 'handle');
  handle.title = 'Drag to move';
  handle.setAttribute('aria-label', 'Drag to move');
  handle.setAttribute('role', 'button');
  for (let i = 0; i < 3; i++) handle.appendChild(el('span'));
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const list = $('list');
    const scroller = document.querySelector('main');
    const cards = [...list.querySelectorAll(':scope > .card')];
    const from = cards.indexOf(cardElement);
    if (from < 0 || cards.length < 2) return;

    // Where every card sits now (relative to the list, so scrolling during
    // the drag doesn't matter), and the step one card takes up.
    const tops = cards.map((card) => card.offsetTop);
    const heights = cards.map((card) => card.offsetHeight);
    const gap = from + 1 < cards.length ? tops[from + 1] - tops[from] - heights[from] : tops[from] - tops[from - 1] - heights[from - 1];
    const step = heights[from] + gap;
    const listTop = () => list.getBoundingClientRect().top;
    const grab = event.clientY - listTop() - tops[from]; // where on the card it was grabbed
    const minTop = tops[0];
    const maxTop = tops[cards.length - 1] + heights[cards.length - 1] - heights[from];
    let lastY = event.clientY;
    let to = from;

    cardElement.classList.add('dragging');
    for (const card of cards) if (card !== cardElement) card.classList.add('sliding');
    document.body.classList.add('grabbing');

    const follow = () => {
      // The card's top follows the mouse exactly (kept inside the list).
      const top = Math.max(minTop, Math.min(maxTop, lastY - listTop() - grab));
      cardElement.style.transform = `translateY(${top - tops[from]}px)`;
      // Its new place: in front of every card whose middle it has passed.
      const middle = top + heights[from] / 2;
      to = 0;
      // (A card below counts as passed when the middles meet, one above only
      // once they have really crossed, so both ends of the list are reachable.)
      cards.forEach((card, index) => {
        const theirMiddle = tops[index] + heights[index] / 2;
        if (index > from ? theirMiddle <= middle : index < from && theirMiddle < middle) to += 1;
      });
      // The others make room: the ones between the old and the new place
      // slide one step towards the old place.
      cards.forEach((card, index) => {
        if (index === from) return;
        let shift = 0;
        if (from < to && index > from && index <= to) shift = -step;
        if (to < from && index >= to && index < from) shift = step;
        card.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };

    // Near the top or bottom edge of the menu the list scrolls along.
    const scrollTimer = setInterval(() => {
      const area = scroller.getBoundingClientRect();
      const speed = lastY < area.top + 60 ? -14 : lastY > area.bottom - 60 ? 14 : 0;
      if (speed) {
        scroller.scrollTop += speed;
        follow();
      }
    }, 16);

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      lastY = moveEvent.clientY;
      follow();
    };
    const drop = (upEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      clearInterval(scrollTimer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      document.body.classList.remove('grabbing');
      // Glide into the free slot, then put the cards in their new order.
      const slotTop = to > from ? tops[to] + heights[to] - heights[from] : tops[to];
      cardElement.classList.add('settling');
      cardElement.style.transform = `translateY(${slotTop - tops[from]}px)`;
      setTimeout(async () => {
        const order = cards.map((card) => card.dataset.id);
        const [moved] = order.splice(from, 1);
        order.splice(to, 0, moved);
        for (const card of cards) {
          card.classList.remove('sliding', 'dragging', 'settling');
          card.style.transform = '';
        }
        const byId = new Map(cards.map((card) => [card.dataset.id, card]));
        for (const id of order) list.appendChild(byId.get(id));
        if (to === from) return;
        try {
          const result = await call('setOrder', kind, order);
          if (result?.restacked) {
            // Texture packs that are on were put in again in the new order.
            notice(kind === 'mods' ? 'The mods that are on now follow the new order.' : 'The packs that are on now follow the new order.');
            changed = true;
            $('restart').hidden = false;
          }
        } catch (error) {
          notice(error.message, true);
          render();
        }
      }, 170);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  });
  return handle;
}

for (const tab of document.querySelectorAll('.tab')) {
  tab.onclick = () => {
    kind = tab.dataset.kind;
    reordering = false;
    notice('');
    render();
  };
}
$('open-folder').onclick = async () => {
  try {
    await call('openFolder', kind);
  } catch (error) {
    notice(error.message, true);
  }
};
$('restart').onclick = async () => {
  if (!changed) return;
  notice('Restarting…');
  try {
    await call('restart');
  } catch (error) {
    notice(error.message, true);
  }
};
$('reorder').onclick = () => {
  reordering = !reordering;
  render();
};

// Close: inside the game the page asks the game window to remove it
// (electron/main.cjs listens for this message); on its own it closes.
function close() {
  if (embedded) window.parent.postMessage('toast-mods-close', location.origin);
  else window.close();
}
$('close').onclick = close;
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  }
});
// A click next to the panel (on the dimmed game) closes it too.
document.body.addEventListener('mousedown', (event) => {
  if (embedded && event.target === document.body) close();
});

// The game's own font: its @font-face rules live in the game page, which this
// page (same app:// origin) can read.
if (embedded) {
  try {
    const rules = [];
    for (const sheet of window.parent.document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) if (rule.type === CSSRule.FONT_FACE_RULE) rules.push(rule.cssText);
      } catch { /* a sheet we may not read */ }
    }
    if (rules.length) {
      const style = document.createElement('style');
      style.textContent = rules.join('\n');
      document.head.appendChild(style);
    }
  } catch { /* keeps the fallback font */ }
}

window.addEventListener('focus', () => render());
render();
$('panel').focus?.();

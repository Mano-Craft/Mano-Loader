# Mano-Loader 1.0.4

Ein Mod-Loader für Toast Flipper · A mod loader for Toast Flipper

**[Deutsch](#deutsch) · [English](#english)**

Für Spielversion **1.0.4**.

---

## Deutsch

Mano-Loader fügt Toast Flipper ein Mods-Menü hinzu. Damit schaltest du Mods und Texture Packs mit einem Klick an und aus. Beim Einschalten werden die Dateien der Mod gegen die Spieldateien getauscht, beim Ausschalten kommen die Originale zurück.

### Funktionen

- **Mods-Menü im Spiel:** öffnen mit **M**, schließen mit **M** oder **Esc**. Die Taste lässt sich ändern.
- **Mods und Texture Packs:** je ein eigener Tab, jeweils mit Icon, Version, Autor und Dateiliste.
- **Reihenfolge:** Klicke auf **Reorder** und ziehe eine Mod am ☰-Griff an eine andere Stelle.
  - Mod-Skripte laden von oben nach unten.
  - Ändern zwei Texture Packs dieselbe Datei, gewinnt das obere.
  - Zwei Mods dürfen nicht dieselbe Datei ändern. Ausnahme sind Übersetzungsdateien, dort gewinnt die obere Mod.
- **Updates für Mods:** über einen Link in der `mod.json` der Mod. Heruntergeladen wird nur, wenn das Update zur installierten Spielversion passt.
- **Updates für Mano-Loader:** Eine Leiste erscheint nur, wenn ein Update bereitsteht. Braucht das Update eine neue Spielversion, führt **Update game & Mano-Loader** durch das Spiel-Update und kopiert die neuen Spieldateien aus Steam.
- **Online-Schalter:** schaltet Steam-Anmeldung und Online-Server an oder aus. Standard ist **aus**. Ist eine Mod mit `"offline": true` an, ist der Schalter ausgegraut, denn das Spiel bleibt dann ohnehin offline.
- **Community-Level offline:** Ein zweiter Schalter darunter erscheint nur, wenn das Spiel offline läuft, und erlaubt das Laden und Spielen von Community-Leveln (dazu Ersteller-Profile, Rekord-Listen, die Spielersuche, Spielerprofile und die Challenge-Run-Bestenliste ansehen, Bestenlisten lesen und Geister anderer Spieler laden). Dafür meldet sich das Spiel bei Steam an, aber alle Server bleiben blockiert, außer dem, der die Community-Level lädt. Es werden keine eigenen Zeiten, Geister, Likes oder Challenge-Run-Ergebnisse gesendet, der Cloud-Spielstand wird nicht berührt, und es gibt keine Achievements. Standard ist **aus**.
- **Challenge Run offline:** Offline läuft der Challenge Run lokal auf deinem PC, egal welche Mods an sind. Leben, Ergebnisse und Highscores werden nicht gesendet. Mit **Community-Level offline** kommen die Level vom Server, sonst nur aus deinen lokal veröffentlichten Leveln (z. B. mit Developer Tools).
- **Spielstand je nach Online-Schalter:** Online spielst du mit deinem normalen Toast-Flipper-Spielstand (wie im Steam-Spiel). Offline benutzt die Kopie einen eigenen Spielstand-Ordner (`Toast Flipper Mod`), dein normaler Spielstand und Steam Cloud bleiben dann unberührt. Das gilt auch, wenn eine Mod mit `"offline": true` an ist. Der Wechsel gilt ab dem nächsten Start.
- **Spielstand kopieren:** Ist der Mod-Spielstand beim Offline-Start noch leer, fragt ein Fenster nach der Sprachauswahl, ob dein normaler Spielstand hineinkopiert werden soll. Dein normaler Spielstand wird dabei nur gelesen. Die Frage kommt nur einmal, auch wenn du **Neu anfangen** wählst.
- **Schutz:** Die Dateien von Mano-Loader selbst können von keiner Mod ersetzt werden.

### Installieren und aktivieren

Mano-Loader gehört in eine **Kopie** des Spiels, nicht in den Steam-Ordner. Steam würde ihn sonst bei jedem Update überschreiben.

1. **Kopie anlegen:** Kopiere den ganzen Spielordner an einen eigenen Ort.
   - Von: dem Steam-Ordner des Spiels. In Steam: Rechtsklick auf Toast Flipper → **Verwalten** → **Lokale Dateien durchsuchen**.
   - Nach: einem eigenen Ordner, zum Beispiel `Dokumente\Toast Flipper Mod`.
2. **Spiel schließen.** Hast du schon Mods, schalte vorher im Spiel mit **M** alle aus.
3. **Mano-Loader entpacken:** Entpacke die ZIP in den Kopie-Ordner, also den Ordner, in dem `resources` liegt. Vorhandene Dateien ersetzen lassen.

   Die ZIP ersetzt nur diese 4 Dateien:
   - `resources\app\electron\main.cjs`
   - `resources\app\electron\mods.cjs`
   - `resources\app\src\mods.html`
   - `resources\app\src\mods-ui.js`
4. **Spiel starten:** Starte die Kopie über die `.exe` im Kopie-Ordner.
5. **Menü öffnen:** Drücke im Spiel **M**. Die Ordner `mods` und `texturepacks` legt der Loader beim ersten Öffnen selbst an. Mit **Open folder** öffnest du sie.

### Eine Mod einbauen

1. Lege die Mod als eigenen Ordner in `mods\` ab, ein Texture Pack in `texturepacks\`.
2. Drücke im Spiel **M**, klicke bei der Mod auf **Turn on** und dann auf **Restart game**.

Zum Ausschalten **Turn off** und wieder **Restart game**.

### Aufbau einer Mod

```
mods\Meine Mod\
  mod.json                 (optional) Infos zur Mod
  icon.png                 (optional) Icon, höchstens 512 KB
  src\levels.js            ersetzt resources\app\src\levels.js
  src\mod-scripts\x.js     zusätzliches Skript, ersetzt keine Spieldatei
```

- **Mods:** Die Pfade bilden `resources\app` nach.
- **Texture Packs:** Die Pfade bilden `resources\app\src\assets` nach, zum Beispiel `MeinPack\player\toastsprite.png`.
- **Mod-Skripte:** Eine Datei in `src\mod-scripts\` wird zusätzlich ins Spiel geladen. So vertragen sich viele Mods.

**mod.json:**

```json
{
  "name": "Meine Mod",
  "version": "1.0",
  "gameVersion": "1.0.2",
  "author": "Dein Name",
  "description": "Was die Mod macht.",
  "offline": false,
  "updateUrl": "https://example.com/meine-mod/version.json"
}
```

| Feld | Bedeutung |
|---|---|
| `name`, `version`, `author`, `description` | So zeigt das Menü die Mod an. |
| `gameVersion` | Die Spielversion, für die die Mod gemacht ist, z. B. `"1.0.2"` oder `["1.0.1", "1.0.2"]`. Passt sie nicht, zeigt das Menü einen Hinweis. Einschalten geht trotzdem. |
| `offline` | `true`: Solange die Mod an ist, startet das Spiel offline. |
| `updateUrl` | https-Adresse einer `version.json` (siehe unten). |
| `icon` | Name einer Bilddatei im Mod-Ordner, wenn sie nicht `icon.png` heißt. |

**Übersetzungsdateien:** Als Übersetzungsdatei zählen `i18n.js`, Dateien wie `mod-translations.js` oder `lang.json` und alles in Ordnern namens `locales`, `lang`, `languages`, `translations` oder `i18n`. Haben zwei Mods dieselbe Übersetzungsdatei, laufen beide zusammen, und die Datei der oberen Mod wird benutzt.

### Updates für Mods

`updateUrl` zeigt auf eine `version.json`:

```json
{ "version": "1.1", "gameVersion": "1.0.2", "download": "https://example.com/meine-mod/meine-mod-1.1.zip", "notes": "Was neu ist" }
```

- Ist `version` höher als die eingebaute Version, zeigt das Menü **Update available** und einen **Update**-Button.
- `gameVersion` ist die Spielversion, für die das Update gemacht ist (ein Text oder eine Liste wie `["1.0.2", "1.0.3"]`). **Das Update wird nur heruntergeladen, wenn die installierte Spielversion dabei ist.** Sonst zeigt das Menü „Update v… needs a new game version … Update the game first.“, und es gibt keinen **Update**-Button. Dann zuerst das Spiel aktualisieren.
- Fehlt `gameVersion` in der `version.json`, entscheidet die `gameVersion` in der `mod.json` der heruntergeladenen ZIP. Passt sie nicht, wird die Mod nicht verändert.
- Der Text aus `notes` erscheint, wenn du die Maus über diese Zeile hältst.
- Die ZIP enthält den Inhalt des Mod-Ordners, mit der `mod.json` ganz oben oder in einem Unterordner.
- Eine eingeschaltete Mod wird beim Update aus- und wieder eingeschaltet. Danach ist ein Neustart nötig.
- Nur https-Adressen werden akzeptiert.

### Updates für Mano-Loader

Mano-Loader sucht automatisch unter `https://mano-craft.github.io/Mano-Loader/version.json` nach Updates (Einstellung `MOD_LOADER_UPDATE_URL` in `electron\main.cjs`). Das Format ist dasselbe wie bei Mods, die ZIP enthält Mano-Loader.

- Gibt es eine neuere Version, erscheint oben im Menü eine Leiste mit **Update**.
- In der `version.json` steht mit `gameVersion` die Spielversion, für die diese Mano-Loader-Version gemacht ist, z. B. `{ "version": "1.0.4", "gameVersion": "1.0.4", "download": "…" }`.
- **Neue Spielversion:** Ist Mano-Loader für eine andere Spielversion gemacht als die installierte, erscheint statt **Update** der Knopf **Update game & Mano-Loader** mit einer Anleitung:
  1. Spiel schließen und Toast Flipper in Steam aktualisieren.
  2. Die Kopie wieder starten und **Update game & Mano-Loader** klicken. Alle Mods und Packs werden ausgeschaltet, die geänderten Spieldateien werden aus dem Steam-Ordner in die Kopie kopiert, und die neue Mano-Loader-Version wird installiert. Danach werden die Mods wieder eingeschaltet, die für die neue Spielversion gemacht sind (oder keine `gameVersion` haben). Die anderen bleiben aus, bis es ein Update für sie gibt.
  3. Das Spiel schließt sich, kopiert die letzten Dateien (z. B. die `.exe`, die während des Spiels gesperrt ist) und startet neu.
- Hat Steam das Spiel noch nicht aktualisiert, wird nichts verändert, und es kommt ein Hinweis.
- Den Steam-Ordner sucht Mano-Loader selbst (Steam-Bibliotheken). Findet er ihn nicht, trage ihn bei `MOD_STEAM_FOLDER` ein.
- **Prüfung vor dem Einspielen:** Die ZIP wird abgelehnt, wenn eine Datei von Mano-Loader fehlt, wenn sie keine Versionsnummer hat oder wenn `main.cjs` oder `mods.cjs` einen Syntaxfehler hat.
- Die alten Dateien landen in `.modloader-previous` im Spielordner.

### Einstellungen (oben in `electron\main.cjs`)

| Einstellung | Standard | Bedeutung |
|---|---|---|
| `MOD_SAVE_NAME` | `'Toast Flipper Mod'` | Spielstand-Ordner in `%APPDATA%` für Offline. Online wird der normale Spielstand (`Toast Flipper`) benutzt. |
| `MOD_STEAM` | `true` | Steam-Anmeldung (nur wenn online) |
| `MOD_OFFLINE` | `true` | Startwert für den Online-Schalter |
| `MOD_OFFLINE_COMMUNITY` | `false` | Startwert für den Schalter „Community-Level offline“ |
| `MOD_DEVTOOLS` | `true` | F12 öffnet die Entwicklerkonsole |
| `MOD_GAME_VERSION` | `'1.0.4'` | Spielversion, die das Menü anzeigt und mit `gameVersion` vergleicht |
| `MOD_MENU_KEY` | `'M'` | Taste für das Mods-Menü |
| `MOD_LOADER_UPDATE_URL` | `https://mano-craft.github.io/Mano-Loader/version.json` | Update-Link für Mano-Loader (leer = keine Prüfung) |
| `MOD_STEAM_FOLDER` | `''` | Steam-Ordner des Spiels, aus dem **Update game & Mano-Loader** kopiert (leer = selbst suchen), z. B. `'E:\\Games\\Steam\\steamapps\\common\\Toast Flipper'` |

Den Online-Schalter und den Community-Level-Schalter im Menü speichert der Loader in `.modloader-settings.json` im Spielordner. Beide gelten ab dem nächsten Start.

### Deinstallieren

1. Im Spiel alle Mods und Packs ausschalten (**Turn off**).
2. Das Spiel schließen.
3. Die 4 Dateien von Mano-Loader durch die Originale aus dem Steam-Ordner ersetzen oder die Kopie einfach löschen.

---

## English

Mano-Loader adds a mods menu to Toast Flipper. With it you turn mods and texture packs on and off with one click. Turning one on swaps its files with the game's files, turning it off puts the originals back.

### Features

- **Mods menu in the game:** open it with **M**, close it with **M** or **Esc**. The key can be changed.
- **Mods and texture packs:** each has its own tab, with icon, version, author and file list.
- **Order:** press **Reorder** and drag a mod by its ☰ handle to another place.
  - Mod scripts load from top to bottom.
  - If two texture packs change the same file, the higher one wins.
  - Two mods may not change the same file. Translation files are the exception: there the higher mod wins.
- **Mod updates:** through a link in the mod's `mod.json`. They are only downloaded if the update fits the installed game version.
- **Mano-Loader updates:** a bar shows up only when an update is available. If the update needs a new game version, **Update game & Mano-Loader** guides you through the game update and copies the new game files from Steam.
- **Online switch:** turns the Steam login and the online servers on or off. The default is **off**. While a mod with `"offline": true` is on, the switch is greyed out, because the game stays offline anyway.
- **Community levels offline:** a second switch below it, shown only while the game plays offline, allows loading and playing community levels (and viewing creator profiles, record lists, the player search, player profiles and the Challenge Run leaderboard, read leaderboards and load other players' ghosts). For this the game logs in with Steam, but all servers stay blocked except the one that loads the community levels. None of your own times, ghosts, likes or Challenge Run results are sent, the cloud save is not touched, and there are no achievements. The default is **off**.
- **Challenge Run offline:** offline, the Challenge Run runs locally on your PC, whatever mods are on. Lives, results and highscores are not sent. With **Community levels offline** the levels come from the server, otherwise only from your locally published levels (for example with Developer Tools).
- **Save depends on the Online switch:** online you play with your normal Toast Flipper save (like the Steam game). Offline the copy uses its own save folder (`Toast Flipper Mod`), so your normal save and Steam Cloud are not touched. This also applies while a mod with `"offline": true` is on. The change applies from the next start.
- **Copy your save:** if the mod save is still empty when the game starts offline, a window after the language picker asks whether to copy your normal save into it. Your normal save is only read. The question comes only once, also if you pick **Start fresh**.
- **Protection:** no mod can replace Mano-Loader's own files.

### Install and activate

Put Mano-Loader into a **copy** of the game, not into the Steam folder. Steam would overwrite it with every update.

1. **Make a copy:** copy the whole game folder to a place of its own.
   - From: the game's Steam folder. In Steam: right-click Toast Flipper → **Manage** → **Browse local files**.
   - To: a folder of your own, for example `Documents\Toast Flipper Mod`.
2. **Close the game.** If you already have mods, turn them all off first in the game with **M**.
3. **Unpack Mano-Loader:** unpack the zip into the copy, the folder that contains `resources`. Let it replace the existing files.

   The zip only replaces these 4 files:
   - `resources\app\electron\main.cjs`
   - `resources\app\electron\mods.cjs`
   - `resources\app\src\mods.html`
   - `resources\app\src\mods-ui.js`
4. **Start the game:** start the copy with the `.exe` in the copy folder.
5. **Open the menu:** press **M** in the game. The loader creates the `mods` and `texturepacks` folders itself the first time. **Open folder** opens them.

### Adding a mod

1. Put the mod in a folder of its own in `mods\`, a texture pack in `texturepacks\`.
2. Press **M** in the game, click **Turn on** next to the mod, then **Restart game**.

To turn it off: **Turn off**, then **Restart game** again.

### How a mod is built

```
mods\My Mod\
  mod.json                 (optional) information about the mod
  icon.png                 (optional) icon, at most 512 KB
  src\levels.js            replaces resources\app\src\levels.js
  src\mod-scripts\x.js     extra script, replaces no game file
```

- **Mods:** the paths mirror `resources\app`.
- **Texture packs:** the paths mirror `resources\app\src\assets`, for example `MyPack\player\toastsprite.png`.
- **Mod scripts:** a file in `src\mod-scripts\` is loaded into the game in addition to the game's own scripts. This way many mods can work side by side.

**mod.json:** the same format as in the German part above.

| Field | Meaning |
|---|---|
| `name`, `version`, `author`, `description` | How the menu shows the mod. |
| `gameVersion` | The game version the mod was made for, e.g. `"1.0.2"` or `["1.0.1", "1.0.2"]`. If it doesn't match, the menu shows a hint. The mod can still be turned on. |
| `offline` | `true`: while the mod is on, the game starts offline. |
| `updateUrl` | https address of a `version.json` (see below). |
| `icon` | Name of a picture file in the mod folder, if it isn't called `icon.png`. |

**Translation files:** `i18n.js`, files like `mod-translations.js` or `lang.json`, and everything in folders named `locales`, `lang`, `languages`, `translations` or `i18n` count as translation files. If two mods bring the same translation file, both run together and the higher mod's file is used.

### Mod updates

`updateUrl` points to a `version.json`:

```json
{ "version": "1.1", "gameVersion": "1.0.2", "download": "https://example.com/my-mod/my-mod-1.1.zip", "notes": "What's new" }
```

- If `version` is higher than the installed version, the menu shows **Update available** and an **Update** button.
- `gameVersion` is the game version the update is made for (a text or a list like `["1.0.2", "1.0.3"]`). **The update is only downloaded if the installed game version is in it.** Otherwise the menu shows "Update v… needs a new game version … Update the game first." and there is no **Update** button. Update the game first.
- If `version.json` has no `gameVersion`, the `gameVersion` in the `mod.json` of the downloaded zip decides. If it doesn't match, the mod is not changed.
- The `notes` text shows when you hold the mouse over that line.
- The zip holds the mod folder's contents, with `mod.json` at the top or inside one folder.
- A mod that is on is turned off and on again during the update. A restart is needed afterwards.
- Only https addresses are accepted.

### Mano-Loader updates

Mano-Loader looks for updates at `https://mano-craft.github.io/Mano-Loader/version.json` by itself (setting `MOD_LOADER_UPDATE_URL` in `electron\main.cjs`). The format is the same as for mods, but the zip holds Mano-Loader.

- When a newer version exists, a bar with **Update** shows at the top of the menu.
- `gameVersion` in `version.json` is the game version this Mano-Loader version is made for, e.g. `{ "version": "1.0.4", "gameVersion": "1.0.4", "download": "…" }`.
- **New game version:** if Mano-Loader is made for another game version than the installed one, the bar shows the button **Update game & Mano-Loader** with instructions instead of **Update**:
  1. Close the game and update Toast Flipper in Steam.
  2. Start the copy again and click **Update game & Mano-Loader**. All mods and packs are turned off, the changed game files are copied from the Steam folder into the copy, and the new Mano-Loader version is installed. Then the mods made for the new game version (or without `gameVersion`) are turned on again. The others stay off until they have an update.
  3. The game closes, copies the last files (e.g. the `.exe`, which is locked while the game runs) and starts again.
- If Steam hasn't updated the game yet, nothing is changed and a hint shows.
- Mano-Loader finds the Steam folder by itself (Steam libraries). If it can't, enter it in `MOD_STEAM_FOLDER`.
- **Checks before installing:** the zip is refused if one of Mano-Loader's files is missing, if it has no version number, or if `main.cjs` or `mods.cjs` has a syntax error.
- The old files are kept in `.modloader-previous` in the game folder.

### Settings (top of `electron\main.cjs`)

| Setting | Default | Meaning |
|---|---|---|
| `MOD_SAVE_NAME` | `'Toast Flipper Mod'` | Save folder in `%APPDATA%` for offline. Online uses the normal save (`Toast Flipper`). |
| `MOD_STEAM` | `true` | Steam login (only while online) |
| `MOD_OFFLINE` | `true` | Start value of the Online switch |
| `MOD_OFFLINE_COMMUNITY` | `false` | Start value of the "Community levels offline" switch |
| `MOD_DEVTOOLS` | `true` | F12 opens the developer console |
| `MOD_GAME_VERSION` | `'1.0.4'` | Game version the menu shows and compares with `gameVersion` |
| `MOD_MENU_KEY` | `'M'` | Key for the mods menu |
| `MOD_LOADER_UPDATE_URL` | `https://mano-craft.github.io/Mano-Loader/version.json` | Update link for Mano-Loader (empty = no check) |
| `MOD_STEAM_FOLDER` | `''` | The game's Steam folder that **Update game & Mano-Loader** copies from (empty = find it), e.g. `'E:\\Games\\Steam\\steamapps\\common\\Toast Flipper'` |

The loader saves the menu's Online switch and Community levels switch in `.modloader-settings.json` in the game folder. Both apply from the next start.

### Uninstall

1. Turn off all mods and packs in the game (**Turn off**).
2. Close the game.
3. Replace Mano-Loader's 4 files with the originals from the Steam folder, or simply delete the copy.
